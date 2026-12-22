'use strict';

/* Shared arithmetic and checklist core. Loaded first; the UI files and the
   detached module windows all use these same rules. */

(function () {
  const uid = () =>
    window.crypto && crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
  const safeId = (value) => (typeof value === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(value) && !UNSAFE_KEYS.has(value) ? value : uid());

  const esc = (value) =>
    String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));

  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const num = (value, fallback = 0) => {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  };

  /* ---------- Expression parser ---------- */

  function factorial(n) {
    if (!Number.isInteger(n) || n < 0 || n > 170) return null;
    let total = 1;
    for (let i = 2; i <= n; i += 1) total *= i;
    return total;
  }

  const one = (fn) => (args) => (args.length === 1 ? fn(args[0]) : null);
  const allInts = (args) => args.length > 0 && args.every((n) => Number.isInteger(n));
  const clean = (value) => (Number.isFinite(value) ? Math.round(value * 1e12) / 1e12 : null);
  const gcdTwo = (a, b) => {
    let x = Math.abs(a);
    let y = Math.abs(b);
    while (y) {
      const next = x % y;
      x = y;
      y = next;
    }
    return x;
  };
  const fibValue = (n) => {
    if (!Number.isInteger(n) || n < 0 || n > 78) return null;
    let a = 0;
    let b = 1;
    for (let i = 0; i < n; i += 1) {
      const next = a + b;
      a = b;
      b = next;
    }
    return a;
  };
  const isPrime = (n) => {
    if (!Number.isInteger(n) || n < 2) return 0;
    if (n % 2 === 0) return n === 2 ? 1 : 0;
    for (let i = 3; i * i <= n; i += 2) if (n % i === 0) return 0;
    return 1;
  };
  const trig = (fn, degrees) => clean(fn((degrees * Math.PI) / 180));

  /* ---------- 2.23 Calc helpers: duration, dates, fractions, money ---------- */

  const DURATION_RE_SOURCE = '(\\d+(?:\\.\\d+)?)\\s*(ms|hours?|hrs?|h|minutes?|mins?|m|seconds?|secs?|s)\\b';
  function durationUnit(text) {
    const key = String(text || '').toLowerCase();
    if (key === 'ms') return 0.001;
    if (key === 'h' || key === 'hr' || key === 'hrs' || key === 'hour' || key === 'hours') return 3600;
    if (key === 'm' || key === 'min' || key === 'mins' || key === 'minute' || key === 'minutes') return 60;
    if (key === 's' || key === 'sec' || key === 'secs' || key === 'second' || key === 'seconds') return 1;
    return null;
  }
  function formatDuration(seconds) {
    const n = Number(seconds);
    if (!Number.isFinite(n)) return '—';
    const neg = n < 0;
    let total = Math.round(Math.abs(n));
    const h = Math.floor(total / 3600);
    total -= h * 3600;
    const m = Math.floor(total / 60);
    const s = total - m * 60;
    const parts = [];
    if (h) parts.push(`${h}h`);
    if (m) parts.push(`${m}m`);
    if (s || !parts.length) parts.push(`${s}s`);
    return `${neg ? '-' : ''}${parts.join(' ')}`;
  }
  /* Sum durations such as "2h 30m + 45m". Returns seconds and a short label. */
  function timeSum(source) {
    const text = String(source == null ? '' : source).trim().toLowerCase();
    if (!text || !/\d/.test(text) || !/[a-z]/.test(text)) return { ok: false };
    const re = new RegExp(`([+-])?\\s*${DURATION_RE_SOURCE}`, 'g');
    let i = 0;
    let total = 0;
    let count = 0;
    let match;
    while ((match = re.exec(text))) {
      if (text.slice(i, match.index).trim() !== '') return { ok: false };
      const unit = durationUnit(match[3]);
      if (unit === null) return { ok: false };
      total += (match[1] === '-' ? -1 : 1) * Number(match[2]) * unit;
      count += 1;
      i = re.lastIndex;
    }
    if (!count || text.slice(i).trim() !== '') return { ok: false };
    total = clean(total);
    return { ok: true, seconds: total, minutes: total / 60, text: formatDuration(total) };
  }

  /* "= 2+2" and "2+2 =" are both fine, like a spreadsheet. */
  function stripOuterEquals(text) {
    let value = String(text == null ? '' : text).trim();
    if (value.length > 1 && value[0] === '=' && value[1] !== '=') value = value.slice(1).trim();
    if (value.length > 1 && value[value.length - 1] === '=' && value[value.length - 2] !== '=') value = value.slice(0, -1).trim();
    return value;
  }

  function ymdSerial(year, month, day) {
    const y = Number(year);
    const m = Number(month);
    const d = Number(day);
    if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) return null;
    if (y < 1000 || y > 9999 || m < 1 || m > 12 || d < 1 || d > 31) return null;
    const ms = Date.UTC(y, m - 1, d);
    const back = new Date(ms);
    if (back.getUTCFullYear() !== y || back.getUTCMonth() !== m - 1 || back.getUTCDate() !== d) return null;
    return Math.round(ms / 86400000);
  }
  function dateSerialFromText(text) {
    if (typeof text === 'number' && Number.isFinite(text)) return text;
    const m = /^["']?(\d{4})[-/](\d{1,2})[-/](\d{1,2})["']?$/.exec(String(text == null ? '' : text).trim());
    return m ? ymdSerial(m[1], m[2], m[3]) : null;
  }
  /* Whole days from one date to another. Says when the end is earlier. */
  function daysBetweenDates(start, end) {
    const a = typeof start === 'number' ? start : dateSerialFromText(start);
    const b = typeof end === 'number' ? end : dateSerialFromText(end);
    if (a === null || b === null) return { ok: false, error: 'Use two dates like 2026-12-21 and 2027-01-01.' };
    const days = Math.abs(b - a);
    const earlier = b < a;
    return { ok: true, days, earlier, text: `${days} day${days === 1 ? '' : 's'}${earlier ? ' (end is earlier)' : ''}` };
  }

  function fmtFixed(value, places = 2) {
    const n = Number(value);
    if (!Number.isFinite(n)) return '—';
    const p = clamp(Math.floor(num(places, 2)), 0, 12);
    if (Math.abs(n) >= 1e12 || (n !== 0 && Math.abs(n) < 1e-9)) return n.toExponential(Math.min(4, p));
    const parts = n.toFixed(p).split('.');
    const neg = parts[0].startsWith('-');
    parts[0] = (neg ? parts[0].slice(1) : parts[0]).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return `${neg ? '-' : ''}${parts.join('.')}`;
  }

  /* Turn a number into a reduced fraction. Returns null when nothing neat fits. */
  function decimalToFraction(value, maxDen = 10000) {
    const x = Number(value);
    if (!Number.isFinite(x)) return null;
    if (Number.isInteger(x)) return { num: x, den: 1, text: String(x), mixed: String(x) };
    const sign = x < 0 ? -1 : 1;
    const ax = Math.abs(x);
    const cap = clamp(Math.floor(num(maxDen, 10000)), 1, 1000000);
    let bestNum = 0;
    let bestDen = 1;
    let bestErr = Infinity;
    let n = ax;
    let d = 1;
    let p0 = 0;
    let q0 = 1;
    let p1 = 1;
    let q1 = 0;
    const tol = 1e-6 * Math.max(1, ax);
    for (let i = 0; i < 60; i += 1) {
      const a = Math.floor(n / d);
      const p2 = a * p1 + p0;
      const q2 = a * q1 + q0;
      if (q2 > cap) break;
      p0 = p1;
      q0 = q1;
      p1 = p2;
      q1 = q2;
      const err = Math.abs(ax - p1 / q1);
      if (err < bestErr) {
        bestErr = err;
        bestNum = p1;
        bestDen = q1;
      }
      if (err <= tol) break;
      const rem = n - a * d;
      if (Math.abs(rem) < 1e-12) break;
      n = d;
      d = rem;
    }
    if (!bestDen || bestErr > tol * 10) return null;
    const g = gcdTwo(bestNum, bestDen) || 1;
    bestNum = (sign * bestNum) / g;
    bestDen /= g;
    if (bestDen === 1) return { num: bestNum, den: 1, text: String(bestNum), mixed: String(bestNum) };
    const text = `${bestNum}/${bestDen}`;
    if (Math.abs(bestNum) > bestDen) {
      const whole = Math.trunc(Math.abs(bestNum) / bestDen);
      const remNum = Math.abs(bestNum) % bestDen;
      const signText = bestNum < 0 ? '-' : '';
      const mixed = remNum ? `${signText}${whole} ${remNum}/${bestDen}` : `${signText}${whole}`;
      return { num: bestNum, den: bestDen, text, mixed };
    }
    return { num: bestNum, den: bestDen, text, mixed: text };
  }

  /* simplify(12, 18) -> 2/3 and simplify(10, 4) -> 5/2. */
  function simplifyRatio(a, b) {
    const x = Number(a);
    const y = Number(b);
    if (!Number.isFinite(x) || !Number.isFinite(y) || y === 0) return null;
    const f = decimalToFraction(x / y, 100000);
    if (!f) return null;
    return { ok: true, num: f.num, den: f.den, value: x / y, text: f.text };
  }

  function ratioParts(values) {
    const list = Array.isArray(values) ? values.map(Number) : [];
    if (list.length < 2 || list.some((v) => !Number.isFinite(v))) return null;
    let places = 0;
    list.forEach((v) => {
      const text = String(v);
      const dot = text.indexOf('.');
      if (dot >= 0 && !/e/i.test(text)) places = Math.max(places, text.length - dot - 1);
    });
    if (places > 6) places = 6;
    const scale = 10 ** places;
    const ints = list.map((v) => Math.round(v * scale));
    if (ints.some((n) => Math.abs(n) > 1e9)) return null;
    let g = 0;
    ints.forEach((n) => {
      g = gcdTwo(g, Math.abs(n));
    });
    if (!g) return null;
    return ints.map((n) => n / g);
  }
  function ratioText(values) {
    const parts = ratioParts(values);
    return parts ? parts.join(':') : '';
  }

  function primeFactors(value) {
    let n = Number(value);
    if (!Number.isInteger(n) || n < 2 || n > 1e12) return null;
    const out = [];
    for (let p = 2; p * p <= n; p += p === 2 ? 1 : 2) {
      if (n % p !== 0) continue;
      let count = 0;
      while (n % p === 0) {
        n /= p;
        count += 1;
      }
      out.push({ prime: p, count });
    }
    if (n > 1) out.push({ prime: n, count: 1 });
    return out;
  }
  function factorText(value) {
    const n = Number(value);
    if (!Number.isInteger(n) || n < 1) return '';
    if (n === 1) return '1';
    const factors = primeFactors(n);
    if (!factors) return '';
    if (factors.length === 1 && factors[0].count === 1) return `${factors[0].prime} (prime)`;
    return factors.map((f) => (f.count === 1 ? String(f.prime) : `${f.prime}^${f.count}`)).join(' × ');
  }

  /* nearest(step, value): nearest(25, 47) -> 50. */
  function nearestStep(step, value) {
    const s = Math.abs(Number(step));
    const v = Number(value);
    if (!Number.isFinite(s) || !Number.isFinite(v) || s === 0) return null;
    const sign = v < 0 ? -1 : 1;
    return clean(sign * Math.round(Math.abs(v) / s) * s);
  }

  function tipSplit(amount, percent, people) {
    const a = Number(amount);
    const p = Number(percent);
    const rawPeople = people === undefined || people === null || people === '' ? 1 : Number(people);
    if (!Number.isFinite(a) || a < 0 || !Number.isFinite(p) || p < 0 || !Number.isFinite(rawPeople) || rawPeople < 1) return null;
    const count = Math.max(1, Math.min(1000, Math.floor(rawPeople)));
    const tip = a * (p / 100);
    const total = a + tip;
    return {
      amount: a,
      percent: p,
      people: count,
      tip: clean(tip),
      total: clean(total),
      each: clean(total / count),
      text: `tip ${fmtFixed(tip, 2)} · total ${fmtFixed(total, 2)} · each ${fmtFixed(total / count, 2)}`,
    };
  }

  /* Compare two offers: 3 for 5 vs 5 for 8. */
  function unitPriceCompare(qtyA, priceA, qtyB, priceB) {
    const qa = Number(qtyA);
    const pa = Number(priceA);
    const qb = Number(qtyB);
    const pb = Number(priceB);
    if (![qa, pa, qb, pb].every(Number.isFinite) || qa <= 0 || qb <= 0 || pa < 0 || pb < 0) return null;
    const unitA = pa / qa;
    const unitB = pb / qb;
    const hi = Math.max(unitA, unitB);
    const savingPct = hi > 0 ? Math.round((Math.abs(unitA - unitB) / hi) * 100) : 0;
    const cheaper = Math.abs(unitA - unitB) < 1e-12 ? 'tie' : unitB < unitA ? 'B' : 'A';
    const text =
      cheaper === 'tie'
        ? `${fmtFixed(unitA, 3)} vs ${fmtFixed(unitB, 3)} · same price per unit`
        : `${fmtFixed(unitA, 3)} vs ${fmtFixed(unitB, 3)} · ${cheaper} cheaper by ${savingPct}%`;
    return { unitA, unitB, cheaper, savingPct, value: clean(Math.min(unitA, unitB)), text };
  }

  function percentChange(from, to) {
    const a = Number(from);
    const b = Number(to);
    if (!Number.isFinite(a) || !Number.isFinite(b) || a === 0) return null;
    return clean(((b - a) / Math.abs(a)) * 100);
  }

  /* Bit count and 4-bit groups for the base converter. */
  function bitInfo(value) {
    const n = Math.abs(Math.trunc(Number(value)));
    if (!Number.isFinite(n)) return null;
    const bin = n.toString(2);
    return { bits: bin.replace(/\B(?=(\d{4})+(?!\d))/g, ' '), bitCount: bin.length };
  }

  /* The text shown for an answer when it is a special form (percent, tip, etc). */
  function callArgs(expr, name) {
    const m = new RegExp(`^\\s*${name}\\s*\\(([^()]*)\\)\\s*$`, 'i').exec(String(expr || ''));
    if (!m) return null;
    const nums = m[1].split(',').map((part) => (part.trim() === '' ? NaN : Number(part.trim())));
    return nums.length && nums.every(Number.isFinite) ? nums : null;
  }
  function specialAnswer(expr, value) {
    const text = String(expr == null ? '' : expr).trim();
    const lower = text.toLowerCase();
    const v = Number(value);
    if (!Number.isFinite(v)) return null;
    const timed = timeSum(text);
    if (timed.ok) return timed.text;
    if (/^pctchange\s*\(/.test(lower)) {
      const rounded = Math.round(v * 100) / 100;
      return `${rounded > 0 ? '+' : ''}${fmtNum(rounded)}%`;
    }
    if (/^tip\s*\(/.test(lower)) {
      const args = callArgs(text, 'tip');
      const split = args && args.length >= 2 && args.length <= 3 ? tipSplit(args[0], args[1], args[2]) : null;
      if (split) return split.text;
    }
    if (/^unitprice\s*\(/.test(lower)) {
      const args = callArgs(text, 'unitprice');
      if (args && args.length === 4) {
        const cmp = unitPriceCompare(args[0], args[1], args[2], args[3]);
        if (cmp) return cmp.text;
      }
    }
    const dates = /^daysbetween\s*\(\s*["']?([^,()"']+)["']?\s*,\s*["']?([^,()"']+)["']?\s*\)\s*$/i.exec(text);
    if (dates) {
      const res = daysBetweenDates(dates[1].trim(), dates[2].trim());
      if (res.ok) return res.text;
    }
    if (/^simplify\s*\(/.test(lower)) {
      const inner = /^simplify\s*\(([^()]*)\)\s*$/i.exec(text);
      if (inner) {
        const slash = /^(-?\d+(?:\.\d+)?)\s*\/\s*(-?\d+(?:\.\d+)?)$/.exec(inner[1].trim());
        if (slash) {
          const f = simplifyRatio(slash[1], slash[2]);
          if (f) return f.text;
        }
        const args = callArgs(text, 'simplify');
        if (args && args.length === 2) {
          const f = simplifyRatio(args[0], args[1]);
          if (f) return f.text;
        }
        if (args && args.length === 1) {
          const f = decimalToFraction(args[0]);
          if (f) return f.text;
        }
      }
    }
    if (/^ratio\s*\(/.test(lower)) {
      const args = callArgs(text, 'ratio');
      if (args) {
        const parts = ratioParts(args);
        if (parts) return parts.join(':');
      }
    }
    if (/^factor\s*\(/.test(lower)) {
      const args = callArgs(text, 'factor');
      if (args && args.length === 1) {
        const label = factorText(args[0]);
        if (label) return label;
      }
    }
    return null;
  }
  /* Answer text: special forms first, then fraction mode, then rounding. */
  function formatAnswer(expr, value, display) {
    if (value === null || value === undefined) return '—';
    const v = Number(value);
    if (!Number.isFinite(v)) return '—';
    const special = specialAnswer(expr, v);
    if (special) return special;
    const d = display && typeof display === 'object' ? display : {};
    if (d.fraction) {
      const f = decimalToFraction(v);
      if (f) return f.mixed;
    }
    const places = [2, 4, 6].includes(Number(d.round)) ? Number(d.round) : 0;
    if (places) return fmtFixed(v, places);
    return fmtNum(v);
  }

  /* A hint that names the problem in a sum, with the 1-based position. */
  function explainCalcError(source, scope) {
    const original = String(source == null ? '' : source).trim();
    const text = stripOuterEquals(original);
    if (!text) return 'Type an expression first.';
    const offset = original.indexOf(text) >= 0 ? original.indexOf(text) : 0;
    if (text.includes('=')) {
      const cleanEq = text.replace(/\s+/g, '');
      if ((cleanEq.match(/=/g) || []).length > 1) return 'Use one = sign for an equation, for example 2x+3=11.';
      if (/^=/.test(cleanEq) || /=$/.test(cleanEq)) return 'Put a value on both sides of the = sign.';
    }
    const open = [];
    for (let i = 0; i < text.length; i += 1) {
      if (text[i] === '(') open.push(i);
      else if (text[i] === ')') {
        if (!open.length) return `Unexpected ) at position ${offset + i + 1}.`;
        open.pop();
      }
    }
    if (open.length) return 'Missing ) at the end.';
    const allowed = /[0-9a-zA-Z_+\-*/^%(),.!\s×÷−–πΣσ]/;
    for (let i = 0; i < text.length; i += 1) {
      if (!allowed.test(text[i])) return `Unexpected character "${text[i]}" at position ${offset + i + 1}.`;
    }
    if (/(?:[+\-*/^]|\bmod)\s*$/.test(text)) return 'Missing number after the last operator.';
    const tight = text.replace(/\s+/g, '');
    if (/^[*/^]/.test(tight)) return `Missing number before "${tight[0]}".`;
    if (text.includes('=')) return 'Check the equation, then try again.';
    const processed = preprocessExpression(text);
    if (/^\s*daysbetween\s*\(/i.test(text) && /\/\s*0(?![\d.])/.test(processed)) return 'Use two real dates like 2026-12-21 and 2027-01-01.';
    if (/\/\s*0(?![\d.])/.test(processed)) return 'Cannot divide by 0.';
    const fnRe = /([a-zA-Z_][a-zA-Z0-9_]*)\s*\(/g;
    let m;
    while ((m = fnRe.exec(processed))) {
      const name = m[1].toLowerCase();
      if (name === 'sum' || name === 'sigma' || name === 'mod') continue;
      if (!Object.prototype.hasOwnProperty.call(FUNCTIONS, name)) return `Unknown function "${m[1]}".`;
    }
    const vars = scope && typeof scope === 'object' ? scope : {};
    const words = processed.match(/[a-zA-Z_][a-zA-Z0-9_]*/g) || [];
    for (const word of words) {
      const name = word.toLowerCase();
      if (Object.prototype.hasOwnProperty.call(FUNCTIONS, name) || Object.prototype.hasOwnProperty.call(CONSTANTS, name)) continue;
      if (name === 'ans' || name === 'n' || name === 'mod' || name === 'sum' || name === 'sigma') continue;
      if (Object.prototype.hasOwnProperty.call(vars, name)) continue;
      if (new RegExp(`\\b${name}\\s*\\(`).test(processed)) continue;
      return `Unknown name "${word}".`;
    }
    return 'That expression is not valid. Check the numbers and brackets.';
  }

  /* Put () at the caret when the user types (. Extra ) stays as typed. */
  function insertParenAt(text, start, end) {
    const value = String(text == null ? '' : text);
    const rawStart = Number(start);
    const rawEnd = Number(end);
    const from = clamp(Number.isFinite(rawStart) ? rawStart : value.length, 0, value.length);
    const to = clamp(Number.isFinite(rawEnd) ? rawEnd : from, from, value.length);
    return { value: `${value.slice(0, from)}()${value.slice(to)}`, caret: from + 1 };
  }
  /* Keyboard rule for ( and ): ( inserts a pair, ) steps over an auto pair. */
  function parenKey(text, start, end, key) {
    const value = String(text == null ? '' : text);
    const rawStart = Number(start);
    const rawEnd = Number(end);
    const from = clamp(Number.isFinite(rawStart) ? rawStart : value.length, 0, value.length);
    const to = clamp(Number.isFinite(rawEnd) ? rawEnd : from, from, value.length);
    if (key === '(') {
      const ins = insertParenAt(value, from, to);
      return { handled: true, value: ins.value, caret: ins.caret };
    }
    if (key === ')' && from === to && value[from] === ')') return { handled: true, value, caret: from + 1 };
    return { handled: false, value, caret: from };
  }

  const FUNCTIONS = {
    sqrt: one(Math.sqrt),
    cbrt: one(Math.cbrt),
    abs: one(Math.abs),
    exp: one(Math.exp),
    round: (args) => (args.length >= 1 && args.length <= 2 ? Math.round(args[0] * 10 ** (args[1] || 0)) / 10 ** (args[1] || 0) : null),
    floor: one(Math.floor),
    ceil: one(Math.ceil),
    trunc: one(Math.trunc),
    sign: one(Math.sign),
    min: (args) => (args.length ? Math.min(...args) : null),
    max: (args) => (args.length ? Math.max(...args) : null),
    avg: (args) => (args.length ? args.reduce((a, b) => a + b, 0) / args.length : null),
    log: (args) => (args.length === 1 ? Math.log10(args[0]) : args.length === 2 ? Math.log(args[0]) / Math.log(args[1]) : null),
    log2: one(Math.log2),
    ln: one(Math.log),
    sin: one(Math.sin),
    cos: one(Math.cos),
    tan: one(Math.tan),
    asin: one(Math.asin),
    acos: one(Math.acos),
    atan: one(Math.atan),
    sinh: one(Math.sinh),
    cosh: one(Math.cosh),
    tanh: one(Math.tanh),
    fact: (args) => (args.length === 1 ? factorial(args[0]) : null),
    mod: (args) => (args.length === 2 && args[1] !== 0 ? args[0] % args[1] : null),
    ncr: (args) => {
      if (args.length !== 2 || args[0] < 0 || args[1] < 0 || args[1] > args[0]) return null;
      return factorial(args[0]) !== null && factorial(args[1]) !== null && factorial(args[0] - args[1]) !== null
        ? factorial(args[0]) / (factorial(args[1]) * factorial(args[0] - args[1]))
        : null;
    },
    npr: (args) => {
      if (args.length !== 2 || args[0] < 0 || args[1] < 0 || args[1] > args[0]) return null;
      return factorial(args[0]) !== null && factorial(args[0] - args[1]) !== null ? factorial(args[0]) / factorial(args[0] - args[1]) : null;
    },
    gcd: (args) => (args.length === 2 && allInts(args) ? gcdTwo(args[0], args[1]) : null),
    lcm: (args) => {
      if (args.length !== 2 || !allInts(args)) return null;
      const a = Math.abs(args[0]);
      const b = Math.abs(args[1]);
      if (!a || !b) return 0;
      const value = (a / gcdTwo(a, b)) * b;
      return Number.isSafeInteger(value) ? value : null;
    },
    median: (args) => {
      if (!args.length) return null;
      const sorted = [...args].sort((a, b) => a - b);
      const mid = Math.floor(sorted.length / 2);
      return clean(sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2);
    },
    mode: (args) => {
      if (!args.length) return null;
      const counts = new Map();
      args.forEach((value) => counts.set(value, (counts.get(value) || 0) + 1));
      let best = args[0];
      let top = 0;
      counts.forEach((count, value) => {
        if (count > top) {
          best = value;
          top = count;
        }
      });
      return best;
    },
    variance: (args) => {
      if (!args.length) return null;
      const mean = args.reduce((sum, value) => sum + value, 0) / args.length;
      return clean(args.reduce((sum, value) => sum + (value - mean) ** 2, 0) / args.length);
    },
    stddev: (args) => {
      if (!args.length) return null;
      const mean = args.reduce((sum, value) => sum + value, 0) / args.length;
      return clean(Math.sqrt(args.reduce((sum, value) => sum + (value - mean) ** 2, 0) / args.length));
    },
    hypot: (args) => (args.length ? clean(Math.hypot(...args)) : null),
    root: (args) => {
      if (args.length !== 2 || args[1] === 0) return null;
      const value = args[0];
      const degree = args[1];
      if (value < 0 && Number.isInteger(degree) && Math.abs(degree) % 2 === 0) return null;
      const result = value < 0 ? -(Math.abs(value) ** (1 / degree)) : value ** (1 / degree);
      return clean(result);
    },
    deg: one((value) => clean((value * 180) / Math.PI)),
    rad: one((value) => clean((value * Math.PI) / 180)),
    clamp: (args) => {
      if (args.length !== 3) return null;
      const lo = Math.min(args[1], args[2]);
      const hi = Math.max(args[1], args[2]);
      return Math.min(hi, Math.max(lo, args[0]));
    },
    roundup: (args) => {
      if (args.length < 1 || args.length > 2) return null;
      const places = Math.max(0, Math.min(12, Math.trunc(args[1] || 0)));
      const factor = 10 ** places;
      return Math.round(Math.ceil(Math.abs(args[0]) * factor)) / factor * Math.sign(args[0]);
    },
    rounddown: (args) => {
      if (args.length < 1 || args.length > 2) return null;
      const places = Math.max(0, Math.min(12, Math.trunc(args[1] || 0)));
      const factor = 10 ** places;
      return Math.round(Math.floor(Math.abs(args[0]) * factor)) / factor * Math.sign(args[0]);
    },
    frac: one((value) => clean(value - Math.trunc(value))),
    isprime: one(isPrime),
    fib: one(fibValue),
    sq: one((value) => clean(value * value)),
    cube: one((value) => clean(value * value * value)),
    sind: one((value) => trig(Math.sin, value)),
    cosd: one((value) => trig(Math.cos, value)),
    tand: one((value) => trig(Math.tan, value)),
    log1p: one((value) => (value > -1 ? clean(Math.log1p(value)) : null)),
    recip: one((value) => (value === 0 ? null : clean(1 / value))),
    bitand: (args) => (args.length === 2 && allInts(args) ? args[0] & args[1] : null),
    bitor: (args) => (args.length === 2 && allInts(args) ? args[0] | args[1] : null),
    bitxor: (args) => (args.length === 2 && allInts(args) ? args[0] ^ args[1] : null),
    shl: (args) => (args.length === 2 && allInts(args) && args[1] >= 0 && args[1] <= 31 ? args[0] << args[1] : null),
    shr: (args) => (args.length === 2 && allInts(args) && args[1] >= 0 && args[1] <= 31 ? args[0] >> args[1] : null),
    percentile: (args) => {
      if (args.length < 2 || args[0] < 0 || args[0] > 100) return null;
      const values = args.slice(1).sort((a, b) => a - b);
      const at = (args[0] / 100) * (values.length - 1);
      const lo = Math.floor(at);
      const hi = Math.ceil(at);
      return clean(values[lo] + (values[hi] - values[lo]) * (at - lo));
    },
    sumrange: (args) => {
      if (args.length !== 2 || !allInts(args)) return null;
      const from = Math.abs(args[0]) <= Math.abs(args[1]) ? args[0] : args[1];
      const to = Math.abs(args[0]) <= Math.abs(args[1]) ? args[1] : args[0];
      if (Math.abs(to - from) > 1000000) return null;
      const count = to - from + 1;
      return ((from + to) * count) / 2;
    },
    roundsig: (args) => {
      if (args.length !== 2 || args[0] === 0) return args.length === 2 && args[0] === 0 && Number.isFinite(args[1]) ? 0 : null;
      const sig = Math.trunc(args[1]);
      if (!Number.isFinite(args[0]) || sig < 1 || sig > 15) return null;
      const factor = 10 ** (sig - 1 - Math.floor(Math.log10(Math.abs(args[0]))));
      return clean(Math.round(args[0] * factor) / factor);
    },
    mean: (args) => (args.length ? args.reduce((sum, value) => sum + value, 0) / args.length : null),
    factorial: (args) => (args.length === 1 ? factorial(args[0]) : null),
    tofixed: (args) => (args.length >= 1 && args.length <= 2 ? FUNCTIONS.round(args) : null),
    sec: one((d) => (Math.abs(Math.cos((d * Math.PI) / 180)) < 1e-10 ? null : clean(1 / Math.cos((d * Math.PI) / 180)))),
    csc: one((d) => (Math.abs(Math.sin((d * Math.PI) / 180)) < 1e-10 ? null : clean(1 / Math.sin((d * Math.PI) / 180)))),
    cot: one((d) => {
      const tan = Math.tan((d * Math.PI) / 180);
      return Math.abs(tan) < 1e-10 ? null : clean(1 / tan);
    }),
    pctchange: (args) => (args.length === 2 ? percentChange(args[0], args[1]) : null),
    tip: (args) => {
      if (args.length < 2 || args.length > 3) return null;
      const split = tipSplit(args[0], args[1], args.length === 3 ? args[2] : 1);
      return split ? split.tip : null;
    },
    unitprice: (args) => {
      if (args.length === 2) {
        const q = Number(args[0]);
        const p = Number(args[1]);
        return q > 0 && Number.isFinite(p) && p >= 0 ? clean(p / q) : null;
      }
      if (args.length === 4) {
        const cmp = unitPriceCompare(args[0], args[1], args[2], args[3]);
        return cmp ? cmp.value : null;
      }
      return null;
    },
    daysbetween: (args) => {
      if (args.length !== 2 || !Number.isFinite(args[0]) || !Number.isFinite(args[1])) return null;
      return Math.abs(Math.round(args[1]) - Math.round(args[0]));
    },
    simplify: (args) => {
      if (args.length === 1) {
        const f = decimalToFraction(args[0]);
        return f ? clean(f.num / f.den) : null;
      }
      if (args.length === 2) {
        const f = simplifyRatio(args[0], args[1]);
        return f ? clean(f.value) : null;
      }
      return null;
    },
    ratio: (args) => {
      if (args.length < 2) return null;
      const parts = ratioParts(args);
      return parts ? clean(parts[0] / parts[1]) : null;
    },
    factor: (args) => (args.length === 1 && Number.isInteger(args[0]) && args[0] >= 1 && args[0] <= 1e12 ? args[0] : null),
    nearest: (args) => (args.length === 2 ? nearestStep(args[0], args[1]) : null),
  };

  const CONSTANTS = { pi: Math.PI, e: Math.E };
  /* Words that plain-language sums understand. They cannot be variable names. */
  const NUMBER_UNITS = [
    'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
    'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen',
  ];
  const NUMBER_TENS = ['twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
  const NUMBER_SCALES = { hundred: 100, thousand: 1000, million: 1000000, billion: 1000000000, trillion: 1000000000000 };
  const FRACTION_WORDS = {
    half: 2, halves: 2, third: 3, thirds: 3, quarter: 4, quarters: 4, fourth: 4, fourths: 4,
    fifth: 5, fifths: 5, sixth: 6, sixths: 6, seventh: 7, sevenths: 7, eighth: 8, eighths: 8,
    ninth: 9, ninths: 9, tenth: 10, tenths: 10,
  };
  const SPOKEN_MATH_WORDS = [
    ...NUMBER_UNITS,
    ...NUMBER_TENS,
    ...Object.keys(NUMBER_SCALES),
    ...Object.keys(FRACTION_WORDS),
    'percent', 'plus', 'minus', 'times', 'over', 'double', 'triple', 'quadruple', 'twice', 'negative', 'point', 'squared', 'cubed',
  ];
  const NUMBER_VALUES = {};
  NUMBER_UNITS.forEach((word, index) => {
    NUMBER_VALUES[word] = index;
  });
  NUMBER_TENS.forEach((word, index) => {
    NUMBER_VALUES[word] = (index + 2) * 10;
  });
  const RESERVED = new Set([
    ...Object.keys(FUNCTIONS),
    ...Object.keys(CONSTANTS),
    ...SPOKEN_MATH_WORDS,
    'sum',
    'sigma',
    'mod',
    'n',
    'ans',
    '__proto__',
    'constructor',
    'prototype',
  ]);
  const isReserved = (name) => RESERVED.has(name) || /^mod\d/.test(name);

  /* Drop thousands separators like 1,000 only outside brackets, so a
     function call such as max(1,100) keeps its argument comma. */
  function stripThousands(text) {
    let depth = 0;
    let out = '';
    for (let i = 0; i < text.length; i += 1) {
      const char = text[i];
      if (char === '(') depth += 1;
      else if (char === ')') depth = Math.max(0, depth - 1);
      if (char === ',' && depth === 0 && /^\d{3}(\D|$)/.test(text.slice(i + 1, i + 5))) continue;
      out += char;
    }
    return out;
  }

  function tokenize(source) {
    const text = stripThousands(
      String(source)
        .replace(/\*\*/g, '^')
        .replace(/×/g, '*')
        .replace(/[÷]/g, '/')
        .replace(/[−–]/g, '-')
        .replace(/[Σσ]/g, 'sum')
        .replace(/π/g, 'pi')
    );
    const tokens = [];
    let i = 0;
    while (i < text.length) {
      const char = text[i];
      if (/\s/.test(char)) {
        i += 1;
        continue;
      }
      if (/[0-9.]/.test(char)) {
        let j = i;
        while (j < text.length && /[0-9.]/.test(text[j])) j += 1;
        const raw = text.slice(i, j);
        if (!/^\d*\.?\d+$/.test(raw)) return null;
        tokens.push({ type: 'num', value: Number(raw) });
        i = j;
        continue;
      }
      if (/[a-zA-Z_]/.test(char)) {
        let j = i;
        while (j < text.length && /[a-zA-Z0-9_]/.test(text[j])) j += 1;
        const name = text.slice(i, j).toLowerCase();
        if (name === 'sum' || name === 'sigma') tokens.push({ type: 'sum' });
        else if (name === 'mod') {
          let k = j;
          while (k < text.length && /\s/.test(text[k])) k += 1;
          tokens.push(text[k] === '(' ? { type: 'name', value: 'mod' } : { type: 'mod' });
        } else if (/^mod\d/.test(name)) {
          tokens.push({ type: 'mod' });
          i += 3;
          continue;
        } else tokens.push({ type: 'name', value: name });
        i = j;
        continue;
      }
      if ('+-*/^%(),!'.includes(char)) {
        tokens.push({ type: char === '%' ? 'pct' : char });
        i += 1;
        continue;
      }
      return null;
    }
    return tokens;
  }

  function parse(tokens) {
    let pos = 0;
    const peek = () => tokens[pos];
    const take = () => tokens[pos++];

    function expression() {
      return additive();
    }
    function additive() {
      let node = multiplicative();
      while (peek() && (peek().type === '+' || peek().type === '-')) {
        const op = take().type;
        node = { type: 'bin', op, left: node, right: multiplicative() };
      }
      return node;
    }
    function multiplicative() {
      let node = unary();
      for (;;) {
        const token = peek();
        if (!token) break;
        if (token.type === '*' || token.type === '/' || token.type === 'mod') {
          const op = take().type;
          node = { type: 'bin', op, left: node, right: unary() };
        } else if (token.type === 'num' || token.type === '(' || token.type === 'name' || token.type === 'sum') {
          node = { type: 'bin', op: '*', left: node, right: unary() };
        } else break;
      }
      return node;
    }
    function unary() {
      if (peek() && (peek().type === '-' || peek().type === '+')) {
        const op = take().type;
        const value = unary();
        return op === '-' ? { type: 'unary', node: value } : value;
      }
      return power();
    }
    function power() {
      const base = postfix();
      if (peek() && peek().type === '^') {
        take();
        return { type: 'bin', op: '^', left: base, right: unary() };
      }
      return base;
    }
    function postfix() {
      let node = primary();
      while (peek() && (peek().type === '!' || peek().type === 'pct')) {
        const type = take().type;
        node = type === '!' ? { type: 'fact', node } : { type: 'pct', node };
      }
      return node;
    }
    function primary() {
      const token = take();
      if (!token) throw new Error('end');
      if (token.type === 'num') return { type: 'num', value: token.value };
      if (token.type === '(') {
        const node = expression();
        if (!peek() || peek().type !== ')') throw new Error('paren');
        take();
        return node;
      }
      if (token.type === 'name') {
        if (peek() && peek().type === '(' && Object.prototype.hasOwnProperty.call(FUNCTIONS, token.value)) {
          take();
          const args = [];
          if (peek() && peek().type !== ')') {
            for (;;) {
              args.push(expression());
              if (peek() && peek().type === ',') {
                take();
                continue;
              }
              break;
            }
          }
          if (!peek() || peek().type !== ')') throw new Error('paren');
          take();
          return { type: 'call', name: token.value, args };
        }
        return { type: 'var', name: token.value };
      }
      if (token.type === 'sum') {
        if (!peek() || peek().type !== '(') throw new Error('sum');
        take();
        const args = [];
        for (;;) {
          args.push(expression());
          if (peek() && peek().type === ',') {
            take();
            continue;
          }
          break;
        }
        if (!peek() || peek().type !== ')') throw new Error('sum');
        take();
        return { type: 'sum', args };
      }
      throw new Error('token');
    }

    const tree = expression();
    if (pos !== tokens.length) throw new Error('trailing');
    return tree;
  }

  function evaluateNode(node, scope) {
    if (!node) return null;
    if (node.type === 'num') return node.value;
    if (node.type === 'var') {
      if (Object.prototype.hasOwnProperty.call(scope, node.name)) return scope[node.name];
      if (Object.prototype.hasOwnProperty.call(CONSTANTS, node.name)) return CONSTANTS[node.name];
      return null;
    }
    if (node.type === 'unary') {
      const value = evaluateNode(node.node, scope);
      return value === null ? null : -value;
    }
    if (node.type === 'fact') {
      return factorial(evaluateNode(node.node, scope));
    }
    if (node.type === 'pct') {
      const value = evaluateNode(node.node, scope);
      return value === null ? null : value / 100;
    }
    if (node.type === 'bin') {
      const a = evaluateNode(node.left, scope);
      const b = evaluateNode(node.right, scope);
      if (a === null || b === null) return null;
      const percent = node.right && node.right.type === 'pct';
      if (node.op === '+') return a + (percent ? a * b : b);
      if (node.op === '-') return a - (percent ? a * b : b);
      if (node.op === '*') return a * b;
      if (node.op === '/') return b === 0 ? null : a / b;
      if (node.op === 'mod') return b === 0 ? null : a % b;
      if (node.op === '^') return a ** b;
      return null;
    }
    if (node.type === 'call') {
      const fn = FUNCTIONS[node.name];
      if (!fn) return null;
      const args = node.args.map((arg) => evaluateNode(arg, scope));
      if (args.some((value) => value === null)) return null;
      return fn(args);
    }
    if (node.type === 'sum') {
      if (node.args.length !== 3) return null;
      const start = evaluateNode(node.args[0], scope);
      const end = evaluateNode(node.args[1], scope);
      if (start === null || end === null) return null;
      const from = Math.round(start);
      const to = Math.round(end);
      if (!Number.isFinite(from) || !Number.isFinite(to)) return null;
      if (Math.abs(to - from) > 10000) return null;
      const step = to >= from ? 1 : -1;
      let total = 0;
      for (let i = from; step > 0 ? i <= to : i >= to; i += step) {
        const value = evaluateNode(node.args[2], { ...scope, n: i });
        if (value === null) return null;
        total += value;
      }
      return total;
    }
    return null;
  }

  /* ---------- Spoken math ---------- */

  /* Read a run of number words ("twenty-five", "one hundred and five",
     "three point five") from words[start]. Returns null when none start there. */
  function parseNumberWords(words, start) {
    const isSmall = (word) => Object.prototype.hasOwnProperty.call(NUMBER_VALUES, word);
    const isScale = (word) => Object.prototype.hasOwnProperty.call(NUMBER_SCALES, word);
    let i = start;
    let total = 0;
    let current = 0;
    let any = false;
    while (i < words.length) {
      const word = words[i];
      if ((word === 'a' || word === 'an') && !any && (words[i + 1] === 'hundred' || isScale(words[i + 1]))) {
        current += 1;
        any = true;
        i += 1;
        continue;
      }
      if (isSmall(word) && word !== 'hundred') {
        current += NUMBER_VALUES[word];
        any = true;
        i += 1;
        continue;
      }
      if (word === 'hundred') {
        current = (any && current === 0 ? 0 : current || 1) * 100;
        any = true;
        i += 1;
        continue;
      }
      if (isScale(word)) {
        total += (any && current === 0 ? 0 : current || 1) * NUMBER_SCALES[word];
        current = 0;
        any = true;
        i += 1;
        continue;
      }
      if (word === 'and' && any && words[i + 1] && (isSmall(words[i + 1]) || isScale(words[i + 1]))) {
        i += 1;
        continue;
      }
      break;
    }
    if (!any) return null;
    let value = total + current;
    if (words[i] === 'point' && i + 1 < words.length && isSmall(words[i + 1]) && NUMBER_VALUES[words[i + 1]] < 10) {
      let digits = '';
      let k = i + 1;
      while (k < words.length && isSmall(words[k]) && NUMBER_VALUES[words[k]] < 10) {
        digits += String(NUMBER_VALUES[words[k]]);
        k += 1;
      }
      value += Number(`0.${digits}`);
      i = k;
    }
    return { value, end: i };
  }

  /* Replace number words with digits inside a run of words. Other words stay. */
  function replaceNumberWords(source) {
    return source.replace(/\b[a-z]+(?:[ -]+[a-z]+)*\b/g, (chunk) => {
      const parts = chunk.split(/([ -]+)/);
      const words = parts.filter((_, index) => index % 2 === 0);
      const hasNumber = words.some(
        (word) =>
          word === 'hundred' ||
          word === 'point' ||
          Object.prototype.hasOwnProperty.call(NUMBER_VALUES, word) ||
          Object.prototype.hasOwnProperty.call(NUMBER_SCALES, word)
      );
      if (!hasNumber) return chunk;
      const out = [];
      let i = 0;
      while (i < words.length) {
        const got = parseNumberWords(words, i);
        if (got) {
          out.push(String(got.value));
          i = got.end;
        } else {
          out.push(words[i]);
          i += 1;
        }
        if (i < words.length) out.push(' ');
      }
      return out.join('');
    });
  }

  /* Rewrite plain-language arithmetic into normal expressions. */
  function preprocessExpression(source) {
    let text = stripOuterEquals(String(source || '').trim().toLowerCase());
    if (!text) return text;
    text = text.replace(/\?+\s*$/, '').trim();
    text = stripOuterEquals(text);
    if (!text) return text;
    text = text.replace(/π/g, ' pi ');
    /* Whole duration sums such as 2h 30m + 45m become seconds. */
    const timed = timeSum(text);
    if (timed.ok) return String(timed.seconds);
    /* Duration runs inside a longer sum: 2h 30m * 2 -> (9000) * 2. */
    const durRun = new RegExp(`${DURATION_RE_SOURCE}(?:\\s*(?:[+-]\\s*)?${DURATION_RE_SOURCE})*`, 'gi');
    text = text.replace(durRun, (all) => {
      const sum = timeSum(all);
      return sum.ok ? `(${sum.seconds})` : all;
    });
    /* Dates inside daysbetween(...) become day numbers so the parser can add them. */
    text = text.replace(
      /daysbetween\(\s*["']?(\d{4})[-/](\d{1,2})[-/](\d{1,2})["']?\s*,\s*["']?(\d{4})[-/](\d{1,2})[-/](\d{1,2})["']?\s*\)/g,
      (all, y1, m1, d1, y2, m2, d2) => {
        const a = ymdSerial(y1, m1, d1);
        const b = ymdSerial(y2, m2, d2);
        return a === null || b === null ? '(0/0)' : `daysbetween(${a},${b})`;
      }
    );
    /* simplify(12/18) is the same as simplify(12,18). */
    text = text.replace(/\bsimplify\(\s*(-?\d+(?:\.\d+)?)\s*\/\s*(-?\d+(?:\.\d+)?)\s*\)/g, 'simplify($1,$2)');
    text = text.replace(/^(?:please\s+)?(?:what\s+is|what's|whats|how\s+much\s+is|how\s+many\s+is|calculate|compute|tell\s+me)\s+/, '');
    if (!text) return text;
    text = replaceNumberWords(text);
    text = text.replace(/\bper\s*cent\b|\bpercent\b/g, '%');
    text = text
      .replace(/\bmultiplied\s+by\b/g, '*')
      .replace(/\bdivided\s+by\b/g, '/')
      .replace(/\bto\s+the\s+power\s+of\b/g, '^')
      .replace(/\btimes\b/g, '*')
      .replace(/\bplus\b/g, '+')
      .replace(/\bminus\b/g, '-')
      .replace(/\bnegative\b/g, '-')
      .replace(/(\d|\))\s+squared\b/g, '$1^2')
      .replace(/(\d|\))\s+cubed\b/g, '$1^3')
      .replace(/(\d|\))\s+over\s+(?=[\d(.-])/g, '$1/')
      .replace(/\s+/g, ' ')
      .trim();
    let m = /^(?:a\s+)?square\s+root\s+of\s+(.+)$/.exec(text);
    if (m) return `sqrt(${preprocessExpression(m[1])})`;
    m = /^(?:a\s+)?cube\s+root\s+of\s+(.+)$/.exec(text);
    if (m) return `cbrt(${preprocessExpression(m[1])})`;
    m = /^([+-]?\d+(?:\.\d+)?)\s*%\s*(of|off|on)\s+(?:of\s+)?(.+)$/.exec(text);
    if (m) {
      const pct = `(${m[1]}/100)`;
      const rest = preprocessExpression(m[3]);
      if (m[2] === 'of') return `(${pct}*(${rest}))`;
      if (m[2] === 'off') return `((${rest})*(1-${pct}))`;
      return `((${rest})*(1+${pct}))`;
    }
    m = /^(?:(?:a|an)\s+)?(?:(\d+)\s+)?(half|halves|third|thirds|quarter|quarters|fourth|fourths|fifth|fifths|sixth|sixths|seventh|sevenths|eighth|eighths|ninth|ninths|tenth|tenths)\s+(?:of\s+)?(.+)$/.exec(text);
    if (m) {
      const den = FRACTION_WORDS[m[2]];
      const num = m[1] ? Number(m[1]) : 1;
      const rest = preprocessExpression(m[3]);
      return `((${rest})*${num}/${den})`;
    }
    m = /^(double|triple|quadruple|twice)\s+(?:of\s+)?(-?\d+(?:\.\d+)?)\s*(.*)$/.exec(text);
    if (m) {
      const mult = m[1] === 'triple' ? 3 : m[1] === 'quadruple' ? 4 : 2;
      return `((${m[2]})*${mult})${m[3] || ''}`;
    }
    m = /^sqrt\s+(-?\d+(?:\.\d+)?)\s*(.*)$/.exec(text);
    if (m) return `sqrt(${m[1]})${m[2] || ''}`;
    /* A phrase later in the line works on the number, bracket or name beside it.
       10 + half of 50 = 35, 10 + 15% of 200 = 40. */
    let mid = text.replace(/\b(\d+(?:\.\d+)?)\s*%\s*of\s+(?:\(([^()]+)\)|(-?\d+(?:\.\d+)?)|([a-z]\w*))/g, (all, pct, inner, num, name) => {
      const rest = inner !== undefined ? `(${inner})` : num !== undefined ? num : name;
      return `((${pct}/100)*(${rest}))`;
    });
    mid = mid.replace(/(?:\b(?:a|an)\s+)?(?:\b(\d+)\s+)?\b(half|halves|third|thirds|quarter|quarters|fourth|fourths|fifth|fifths|sixth|sixths|seventh|sevenths|eighth|eighths|ninth|ninths|tenth|tenths)\s+of\s+(?:\(([^()]+)\)|(-?\d+(?:\.\d+)?)|([a-z]\w*))/g, (all, count, word, inner, num, name) => {
      const rest = inner !== undefined ? `(${inner})` : num !== undefined ? num : name;
      return `((${rest})*${count ? Number(count) : 1}/${FRACTION_WORDS[word]})`;
    });
    return mid;
  }

  /* Solve a one-variable linear equation such as 2x+3=11. */
  function solveLinear(source) {
    const text = String(source || '').trim();
    if (!text.includes('=') || (text.match(/=/g) || []).length !== 1) return { ok: false, error: 'Use one = sign.' };
    const sides = text.split('=');
    const left = preprocessExpression(sides[0].trim());
    const right = preprocessExpression(sides[1].trim());
    if (!left || !right) return { ok: false, error: 'Put a value on both sides.' };
    const plain = `${left}=${right}`;
    if (/[\^!%]/.test(plain) || /\b(sin|cos|tan|sqrt|cbrt|log|ln|sum|avg|median)\s*\(/i.test(plain) || /[a-wyz]/i.test(plain)) {
      return { ok: false, error: 'Use x and plain arithmetic only.' };
    }
    const at = (x) => {
      const a = evalExpr(left, { x });
      const b = evalExpr(right, { x });
      return a === null || b === null ? null : a - b;
    };
    const d0 = at(0);
    const d1 = at(1);
    const d2 = at(2);
    if (d0 === null || d1 === null || d2 === null) return { ok: false, error: 'That equation is not valid.' };
    if (Math.abs((d2 - d1) - (d1 - d0)) > 1e-9) return { ok: false, error: 'Only linear equations with x are supported.' };
    const slope = d1 - d0;
    if (Math.abs(slope) < 1e-12) return { ok: false, error: d0 === 0 ? 'Every x works (identity).' : 'No solution.' };
    const x = clean(-d0 / slope);
    if (x === null || !Number.isFinite(x)) return { ok: false, error: 'No solution.' };
    return { ok: true, x };
  }

  function evalExpr(source, scope) {
    const raw = stripOuterEquals(String(source || '').trim());
    if (!raw) return null;
    if (raw.includes('=')) {
      const solved = solveLinear(raw);
      return solved.ok ? solved.x : null;
    }
    const text = preprocessExpression(raw);
    try {
      const tokens = tokenize(text);
      if (!tokens || !tokens.length) return null;
      const tree = parse(tokens);
      const value = evaluateNode(tree, scope || {});
      if (value === null || !Number.isFinite(value)) return null;
      return value;
    } catch (err) {
      return null;
    }
  }

  /* Convert between decimal, binary, octal and hex. Accepts 0b/0o/0x prefixes. */
  function convertBase(input, fromBase) {
    let text = String(input == null ? '' : input).trim().replace(/[_\s]/g, '');
    if (!text) return { ok: false, error: 'Type a number.' };
    let negative = false;
    if (text[0] === '-') {
      negative = true;
      text = text.slice(1);
    } else if (text[0] === '+') text = text.slice(1);
    let base = Math.trunc(Number(fromBase)) || 10;
    if (/^0b/i.test(text)) {
      base = 2;
      text = text.slice(2);
    } else if (/^0o/i.test(text)) {
      base = 8;
      text = text.slice(2);
    } else if (/^0x/i.test(text)) {
      base = 16;
      text = text.slice(2);
    }
    if (![2, 8, 10, 16].includes(base)) return { ok: false, error: 'Pick base 2, 8, 10 or 16.' };
    if (!text) return { ok: false, error: 'Type a number.' };
    const digits = '0123456789abcdef';
    let value = 0;
    for (let i = 0; i < text.length; i += 1) {
      const char = text[i].toLowerCase();
      const digit = digits.indexOf(char);
      if (digit < 0 || digit >= base) {
        const range = base === 16 ? '0-9 and A-F' : base === 10 ? '0-9' : base === 8 ? '0-7' : '0 and 1';
        return { ok: false, error: `Digit "${String(text[i]).toUpperCase()}" at position ${i + 1} does not fit base ${base}. Use ${range}.` };
      }
      value = value * base + digit;
      if (!Number.isSafeInteger(value)) return { ok: false, error: 'That number is too big.' };
    }
    if (negative && value !== 0) value = -value;
    const render = (radix) => (value < 0 ? '-' : '') + Math.abs(value).toString(radix).toUpperCase();
    const info = bitInfo(value);
    return { ok: true, value, bin: render(2), oct: render(8), dec: render(10), hex: render(16), bits: value < 0 ? `-${info.bits}` : info.bits, bitCount: info.bitCount };
  }

  function fmtNum(value, digits = 6) {
    const n = Number(value);
    if (!Number.isFinite(n)) return '—';
    const rounded = Math.round(n * 10 ** digits) / 10 ** digits;
    if (Math.abs(rounded) >= 1e12 || (rounded !== 0 && Math.abs(rounded) < 1e-6)) return rounded.toExponential(4);
    const text = String(rounded);
    const split = text.split('.');
    split[0] = split[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return split.join('.');
  }

  function sheetText(calc, display) {
    const lines = ((calc && calc.entries) || []).map(
      (entry) => `${entry.expr} = ${formatAnswer(entry.expr, entry.value, display || (calc && calc.display))}${entry.label ? `  (${entry.label})` : ''}`
    );
    const totals = calcTotals((calc && calc.entries) || []).map((group) => `${group.label}: ${fmtNum(group.total, 3)}`);
    if (totals.length) lines.push('', 'Totals', ...totals);
    return lines.join('\n');
  }

  function copyText(text) {
    const value = String(text == null ? '' : text);
    if (!value) return Promise.resolve(false);
    const fallback = () => {
      try {
        const area = document.createElement('textarea');
        area.value = value;
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(area);
        return ok;
      } catch (err) {
        return false;
      }
    };
    const bridge = (window.overlay && window.overlay.copy) || (window.overlayModule && window.overlayModule.copy);
    if (bridge) {
      try {
        return Promise.resolve(bridge(value)).then(() => true).catch(fallback);
      } catch (err) {
        return Promise.resolve(fallback());
      }
    }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        return navigator.clipboard.writeText(value).then(() => true).catch(fallback);
      }
    } catch (err) {
      return Promise.resolve(fallback());
    }
    return Promise.resolve(fallback());
  }

  function stackParts(amount, size) {
    const total = Math.max(0, Math.floor(num(amount)));
    const stack = Math.floor(num(size));
    if (stack < 1) return null;
    return { stacks: Math.floor(total / stack), rest: total % stack, size: stack, total };
  }

  /* Enchant levels have no game limit here. 200 keeps every sum finite. */
  const ENCHANT_MAX = 200;

  function enchantCombine(a, b) {
    const left = clamp(Math.floor(num(a, 1)), 1, ENCHANT_MAX);
    const right = clamp(Math.floor(num(b, 1)), 1, ENCHANT_MAX);
    return {
      level: left === right ? Math.min(ENCHANT_MAX, left + 1) : Math.max(left, right),
      left,
      right,
    };
  }

  /* Two books of level N make one book of level N+1. */
  function enchantNeeded(level, from) {
    const target = clamp(Math.floor(num(level, 1)), 1, ENCHANT_MAX);
    const base = clamp(Math.floor(num(from, 1)), 1, ENCHANT_MAX);
    const steps = Math.max(0, target - base);
    return { level: target, from: base, steps, count: target >= base ? 2 ** steps : 0 };
  }

  /* Break a count of level `from` books into the highest levels you can build.
     Greedy on powers of two, highest first: 13 level 1s → 1×L4, 1×L3, 1×L1. */
  function enchantLadder(count, from) {
    const base = clamp(Math.floor(num(from, 1)), 1, ENCHANT_MAX);
    const total = Math.max(0, Math.floor(num(count, 0)));
    const rows = [];
    let rest = total;
    if (rest > 0) {
      const highest = Math.floor(Math.log2(rest));
      for (let bit = highest; bit >= 0; bit -= 1) {
        const size = 2 ** bit;
        const books = Math.floor(rest / size);
        if (!books) continue;
        rest -= books * size;
        rows.push({ books, level: base + bit, size });
      }
    }
    return { level: rows.length ? rows[0].level : 0, rows, count: total, leftover: rest, from: base };
  }

  function enchantFromCount(count, from) {
    const ladder = enchantLadder(count, from);
    return { level: ladder.level, count: ladder.count, leftover: ladder.count - (ladder.rows[0] ? ladder.rows[0].size : 0) };
  }

  function parseAssign(source) {
    const match = /^\s*([a-zA-Z_][a-zA-Z0-9_]{0,15})\s*=(?!=)\s*(.+)$/.exec(String(source || ''));
    if (!match) return null;
    const name = match[1].toLowerCase();
    if (isReserved(name)) return null;
    return { name, expr: match[2].trim() };
  }

  /* The newest saved answer on the active tape. The word Ans reads this value.
     When a saved line is edited, the answer before that line is used. */
  function lastAnswer(calc, skipId) {
    if (!calc || typeof calc !== 'object') return null;
    const store = calc.mode === 'simple' ? calc.simple : calc;
    const entries = store && Array.isArray(store.entries) ? store.entries : [];
    let top = null;
    if (skipId) {
      const at = entries.findIndex((entry) => entry && entry.id === skipId);
      top = at >= 0 ? entries[at + 1] : entries[0];
    } else {
      top = entries[0];
    }
    return top && Number.isFinite(Number(top.value)) ? Number(top.value) : null;
  }

  /* Names a formula points at, so a loop such as a = b+1, b = a+1 is caught. */
  function varNamesIn(expr) {
    const out = [];
    const text = String(expr || '').toLowerCase();
    const re = /[a-z_][a-z0-9_]*/g;
    let m;
    while ((m = re.exec(text))) {
      const name = m[0];
      if (isReserved(name)) continue;
      if (/^\s*\(/.test(text.slice(re.lastIndex))) continue;
      if (!out.includes(name)) out.push(name);
    }
    return out;
  }
  /* Returns the names of the first cycle (a -> b -> a) or null. */
  function varCycle(vars) {
    const list = (Array.isArray(vars) ? vars : []).filter((item) => item && typeof item.name === 'string');
    const names = new Set(list.map((item) => item.name));
    const deps = new Map();
    list.forEach((item) => deps.set(item.name, varNamesIn(item.expr).filter((name) => names.has(name))));
    const state = new Map();
    const stack = [];
    const visit = (name) => {
      state.set(name, 1);
      stack.push(name);
      for (const next of deps.get(name) || []) {
        if (state.get(next) === 1) {
          const at = stack.indexOf(next);
          return [...stack.slice(at), next];
        }
        if (!state.get(next)) {
          const found = visit(next);
          if (found) return found;
        }
      }
      stack.pop();
      state.set(name, 2);
      return null;
    };
    for (const item of list) {
      if (state.get(item.name)) continue;
      const found = visit(item.name);
      if (found) return found;
    }
    return null;
  }
  function cycleText(cycle) {
    return cycle && cycle.length ? `Cycle: ${cycle.join(' -> ')}. Change one formula.` : '';
  }

  function varScope(calc, skipId) {
    const scope = Object.create(null);
    const last = lastAnswer(calc, skipId);
    if (last !== null) scope.ans = last;
    const list = (calc && calc.vars) || [];
    const loop = varCycle(list);
    const blocked = new Set(loop || []);
    list.forEach((item) => {
      if (isReserved(item.name) || blocked.has(item.name)) return;
      const live = evalExpr(item.expr, scope);
      const kept = Number.isFinite(Number(item.value)) ? Number(item.value) : null;
      const value = live === null ? kept : live;
      if (value !== null) scope[item.name] = value;
    });
    return scope;
  }

  function patchVar(calc, action) {
    const item = calc.vars.find((entry) => entry.name === String(action.name || '').toLowerCase());
    if (!item) return { ok: false, error: 'That variable is gone.' };
    const next = String(action.next || item.name).trim().toLowerCase();
    if (!/^[a-zA-Z_][a-zA-Z0-9_]{0,15}$/.test(next)) return { ok: false, error: 'Use letters and numbers only.' };
    if (isReserved(next)) return { ok: false, error: `"${next}" is a math word. Pick another name.` };
    if (next !== item.name && calc.vars.some((entry) => entry.name === next)) {
      return { ok: false, error: `"${next}" is already used.` };
    }
    const text = String(action.expr != null ? action.expr : item.expr).trim().slice(0, 120);
    if (!text) return { ok: false, error: 'Type a value first.' };
    const value = evalExpr(text, varScope(calc));
    if (value === null) return { ok: false, error: `"${text}" is not a number.` };
    const renameWord = next !== item.name ? new RegExp(`\\b${item.name}\\b`, 'g') : null;
    const candidate = calc.vars.map((entry) => {
      if (entry === item) return { name: next, expr: text };
      return { name: entry.name, expr: renameWord ? entry.expr.replace(renameWord, next) : entry.expr };
    });
    const loop = varCycle(candidate);
    if (loop) return { ok: false, error: cycleText(loop) };
    if (next !== item.name) {
      const oldName = item.name;
      calc.costVars = (calc.costVars || []).map((name) => (name === oldName ? next : name));
      /* Keep other variables that point at the old name working. */
      const word = new RegExp(`\\b${oldName}\\b`, 'g');
      calc.vars.forEach((entry) => {
        if (entry !== item) entry.expr = entry.expr.replace(word, next);
      });
    }
    item.name = next;
    item.expr = text;
    item.value = value;
    return { ok: true, value };
  }

  function setVar(calc, name, expr) {
    const key = String(name || '').toLowerCase();
    const text = String(expr || '').trim().slice(0, 120);
    if (!key) return { ok: false, error: 'Type a name first.' };
    if (!text) return { ok: false, error: 'Type a value first.' };
    if (parseAssign(text)) return { ok: false, error: 'Put one name on the left only.' };
    const value = evalExpr(text, varScope(calc));
    if (value === null) return { ok: false, error: `"${text}" is not a number yet.` };
    const candidate = calc.vars.map((item) => ({ name: item.name, expr: item.expr }));
    const at = candidate.findIndex((item) => item.name === key);
    if (at >= 0) candidate[at].expr = text;
    else candidate.push({ name: key, expr: text });
    const loop = varCycle(candidate);
    if (loop) return { ok: false, error: cycleText(loop) };
    const record = { name: key, expr: text, value };
    const existing = calc.vars.find((item) => item.name === key);
    if (existing) Object.assign(existing, record);
    else calc.vars.push(record);
    if (calc.vars.length > 40) calc.vars.shift();
    return { ok: true, value, variable: key };
  }

  function calcTotals(entries) {
    const groups = new Map();
    (entries || []).forEach((entry) => {
      const label = String(entry.label || '').trim() || 'No note';
      groups.set(label, (groups.get(label) || 0) + num(entry.value));
    });
    return Array.from(groups, ([label, total]) => ({ label, total }));
  }

  /* ---------- Sheet export, search and note totals ---------- */

  function csvField(value) {
    const text = String(value == null ? '' : value);
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  }
  function csvNum(value) {
    const n = Number(value);
    if (!Number.isFinite(n)) return '';
    return String(Math.round(n * 1e6) / 1e6);
  }
  /* Sheet lines as CSV: expr,value,note, in the order they were added. */
  function sheetCsv(calc) {
    const entries = ((calc && calc.entries) || []).slice().reverse();
    const rows = ['expr,value,note'];
    entries.forEach((entry) => rows.push(`${csvField(entry.expr)},${csvNum(entry.value)},${csvField(entry.label || '')}`));
    return rows.join('\n');
  }
  /* Sheet lines as a Markdown table, with a totals line under it. */
  function sheetMarkdown(calc) {
    const entries = ((calc && calc.entries) || []).slice().reverse();
    const cell = (value) => String(value == null ? '' : value).replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
    const display = calc && calc.display;
    const lines = ['| Expression | Value | Note |', '|---|---|---|'];
    entries.forEach((entry) => {
      lines.push(`| ${cell(entry.expr)} | ${cell(formatAnswer(entry.expr, entry.value, display))} | ${cell(entry.label || '')} |`);
    });
    const totals = calcTotals(entries).map((group) => `${group.label}: ${fmtNum(group.total, 3)}`);
    if (totals.length) lines.push('', `Totals: ${totals.join(', ')}`);
    return lines.join('\n');
  }

  /* A saved sheet with 5 or more lines asks before it is deleted. */
  function needsDeleteConfirm(sheet) {
    return Boolean(sheet && Array.isArray(sheet.entries) && sheet.entries.length >= 5);
  }
  function deleteConfirmText(sheet) {
    const count = sheet && Array.isArray(sheet.entries) ? sheet.entries.length : 0;
    return `Delete saved sheet "${String((sheet && sheet.name) || 'Sheet')}" and its ${count} lines?`;
  }

  function lineMatches(entry, query) {
    const q = String(query == null ? '' : query).trim().toLowerCase();
    if (!q) return true;
    if (!entry) return false;
    return [entry.expr, entry.label, fmtNum(entry.value)].some((part) => String(part == null ? '' : part).toLowerCase().includes(q));
  }
  function filterEntries(entries, query) {
    return (Array.isArray(entries) ? entries : []).filter((entry) => lineMatches(entry, query));
  }
  /* Saved-sheet search checks the name and every line (expression, note, value). */
  function sheetMatches(sheet, query) {
    const q = String(query == null ? '' : query).trim().toLowerCase();
    if (!q) return true;
    if (!sheet) return false;
    if (String(sheet.name || '').toLowerCase().includes(q)) return true;
    return (Array.isArray(sheet.entries) ? sheet.entries : []).some((entry) => lineMatches(entry, q));
  }

  /* Note labels in use on the open sheet, its note box and saved sheets. */
  function noteLabels(calc) {
    const out = [];
    const push = (value) => {
      const label = String(value || '').trim();
      if (label && !out.some((item) => item.toLowerCase() === label.toLowerCase())) out.push(label);
    };
    if (calc && calc.note) push(calc.note);
    ((calc && calc.entries) || []).forEach((entry) => push(entry.label));
    ((calc && calc.sheets) || []).forEach((sheet) => (sheet.entries || []).forEach((entry) => push(entry.label)));
    return out.sort((a, b) => a.localeCompare(b)).slice(0, 60);
  }
  function noteLabelSuggestions(labels, prefix) {
    const q = String(prefix || '').trim().toLowerCase();
    const list = (Array.isArray(labels) ? labels : []).filter((label) => typeof label === 'string' && label.trim());
    if (!q) return [];
    const starts = list.filter((label) => label.toLowerCase().startsWith(q));
    const has = list.filter((label) => !label.toLowerCase().startsWith(q) && label.toLowerCase().includes(q));
    const out = [];
    [...starts, ...has].forEach((label) => {
      if (!out.some((item) => item.toLowerCase() === label.toLowerCase())) out.push(label);
    });
    return out.slice(0, 6);
  }
  /* Live preview: what the note total will be with the draft line added. */
  function notePreview(entries, typedLabel, draftValue) {
    const list = Array.isArray(entries) ? entries : [];
    const q = String(typedLabel == null ? '' : typedLabel).trim();
    if (!q) return { label: '', total: 0, count: 0, existing: 0, matched: false, added: false, text: '' };
    const labels = [];
    list.forEach((entry) => {
      const label = String((entry && entry.label) || '').trim();
      if (label && !labels.some((item) => item.toLowerCase() === label.toLowerCase())) labels.push(label);
    });
    const low = q.toLowerCase();
    const pick =
      labels.find((label) => label.toLowerCase() === low) ||
      labels.find((label) => label.toLowerCase().startsWith(low)) ||
      labels.find((label) => label.toLowerCase().includes(low)) ||
      q;
    const existing = list.filter((entry) => String((entry && entry.label) || '').trim().toLowerCase() === pick.toLowerCase());
    const hasDraft = draftValue !== null && draftValue !== undefined && Number.isFinite(Number(draftValue));
    const total = Math.round((existing.reduce((sum, entry) => sum + num(entry.value), 0) + (hasDraft ? Number(draftValue) : 0)) * 1e6) / 1e6;
    const count = existing.length + (hasDraft ? 1 : 0);
    const text = count ? `${pick}: ${fmtNum(total, 3)}${hasDraft ? ' (with this line)' : ''}` : `New note "${q}".`;
    return { label: pick, total, count, existing: existing.length, matched: existing.length > 0, added: hasDraft, text };
  }

  /* ---------- Build plan: cost per building x number of buildings ---------- */

  function buildPlan(calc) {
    const count = clamp(Math.floor(num(calc && calc.buildCount, 1)), 1, 1000);
    const scope = varScope(calc);
    const picks = calc && Array.isArray(calc.costVars) ? calc.costVars : [];
    const rows = picks
      .map((name) => ({ name, unit: scope[name] }))
      .filter((row) => Number.isFinite(row.unit))
      .map((row) => ({ name: row.name, unit: row.unit, total: row.unit * count }));
    return {
      count,
      rows,
      unit: rows.reduce((sum, row) => sum + row.unit, 0),
      total: rows.reduce((sum, row) => sum + row.total, 0),
    };
  }

  /* Build plan rows as CSV (cost, unit, total) and as plain text. */
  function planCsv(plan) {
    const p = plan && typeof plan === 'object' ? plan : { rows: [] };
    const rows = ['cost,unit,total'];
    (p.rows || []).forEach((row) => rows.push(`${csvField(row.name)},${csvNum(row.unit)},${csvNum(row.total)}`));
    return rows.join('\n');
  }
  function planText(plan) {
    const p = plan && typeof plan === 'object' ? plan : { rows: [], count: 1, total: 0 };
    const lines = [`Build × ${p.count}`];
    (p.rows || []).forEach((row) => lines.push(`- ${row.name} × ${fmtNum(row.total, 3)}`));
    lines.push(`Total: ${fmtNum(p.total, 3)}`);
    return lines.join('\n');
  }

  function planToList(check, plan) {
    const rows = plan && Array.isArray(plan.rows) ? plan.rows : [];
    if (!rows.length) return { ok: false, error: 'Pick at least one cost first.' };
    /* Checklist rules live in tools-check.js, which loads after this file. */
    const runCheck = window.Tools && typeof window.Tools.checkAction === 'function' ? window.Tools.checkAction : null;
    if (!runCheck) return { ok: false, error: 'The Checklist tool is not ready yet.' };
    const made = runCheck(check, { action: 'new-simple' });
    if (!made.ok) return made;
    const list = check && Array.isArray(check.lists) ? check.lists.find((item) => item && item.id === made.id) : null;
    if (list) list.title = `Build × ${plan.count}`.slice(0, 60);
    rows.forEach((row) => {
      runCheck(check, { action: 'add-item', listId: made.id, text: `${row.name} × ${fmtNum(row.total, 3)}`.slice(0, 120) });
    });
    return { ok: true, id: made.id, name: list ? list.title : '' };
  }

  /* ---------- Calculator state ---------- */

  function blankCalc() {
    return {
      entries: [],
      simple: { entries: [], undo: null },
      sheets: [],
      stackSize: 64,
      stackAmount: 0,
      enchantA: 1,
      enchantB: 1,
      enchantLevel: 3,
      enchantFrom: 1,
      enchantHave: 0,
      mode: 'depth',
      gameOpen: true,
      vars: [],
      note: '',
      undo: null,
      buildCount: 1,
      costVars: [],
      display: { fraction: false, round: 0, copyMode: 'line' },
      plans: [],
    };
  }

  function normalizeEntries(list) {
    return (Array.isArray(list) ? list : [])
      .filter((entry) => entry && typeof entry.expr === 'string' && Number.isFinite(Number(entry.value)))
      .slice(0, 200)
      .map((entry) => ({
        id: safeId(entry.id),
        expr: entry.expr.slice(0, 120),
        value: Number(entry.value),
        label: typeof entry.label === 'string' ? entry.label.slice(0, 40) : '',
      }));
  }

  function normalizeCalc(raw) {
    const calc = blankCalc();
    if (!raw || typeof raw !== 'object') return calc;
    if (Array.isArray(raw.entries)) calc.entries = normalizeEntries(raw.entries);
    if (Array.isArray(raw.undo)) {
      const undo = normalizeEntries(raw.undo);
      calc.undo = undo.length ? undo : null;
    }
    if (raw.simple && typeof raw.simple === 'object') {
      if (Array.isArray(raw.simple.entries)) calc.simple.entries = normalizeEntries(raw.simple.entries);
      if (Array.isArray(raw.simple.undo)) {
        const undo = normalizeEntries(raw.simple.undo);
        calc.simple.undo = undo.length ? undo : null;
      }
    }
    calc.note = typeof raw.note === 'string' ? raw.note.slice(0, 40) : '';
    if (Array.isArray(raw.sheets)) {
      calc.sheets = raw.sheets
        .filter((sheet) => sheet && Array.isArray(sheet.entries))
        .slice(0, 40)
        .map((sheet) => ({
          id: safeId(sheet.id),
          name: String(sheet.name || 'Sheet').slice(0, 40),
          entries: sheet.entries
            .filter((entry) => entry && typeof entry.expr === 'string' && Number.isFinite(Number(entry.value)))
            .slice(0, 200)
            .map((entry) => ({ id: uid(), expr: String(entry.expr).slice(0, 120), value: Number(entry.value), label: String(entry.label || '').slice(0, 40) })),
        }));
    }
    calc.stackSize = clamp(Math.floor(num(raw.stackSize, 64)), 1, 9999);
    calc.stackAmount = clamp(Math.floor(num(raw.stackAmount, 0)), 0, 1e12);
    calc.enchantA = clamp(Math.floor(num(raw.enchantA, 1)), 1, ENCHANT_MAX);
    calc.enchantB = clamp(Math.floor(num(raw.enchantB, 1)), 1, ENCHANT_MAX);
    calc.enchantLevel = clamp(Math.floor(num(raw.enchantLevel, 3)), 1, ENCHANT_MAX);
    calc.enchantFrom = clamp(Math.floor(num(raw.enchantFrom, 1)), 1, ENCHANT_MAX);
    calc.enchantHave = clamp(Math.floor(num(raw.enchantHave, 0)), 0, 1e15);
    calc.mode = raw.mode === 'simple' ? 'simple' : 'depth';
    calc.gameOpen = raw.gameOpen !== false;
    if (Array.isArray(raw.vars)) {
      const seen = new Set();
      calc.vars = raw.vars
        .slice(0, 400)
        .filter((item) => item && typeof item.expr === 'string' && /^[a-zA-Z_][a-zA-Z0-9_]{0,15}$/.test(String(item.name || '')))
        .map((item) => {
          const vars = { name: String(item.name).toLowerCase(), expr: String(item.expr).slice(0, 120) };
          if (Number.isFinite(Number(item.value))) vars.value = Number(item.value);
          return vars;
        })
        .filter((item) => {
          if (isReserved(item.name) || seen.has(item.name)) return false;
          seen.add(item.name);
          return true;
        })
        .slice(0, 40);
    }
    calc.buildCount = clamp(Math.floor(num(raw.buildCount, 1)), 1, 1000);
    if (Array.isArray(raw.costVars)) {
      const names = calc.vars.map((item) => item.name);
      calc.costVars = raw.costVars
        .filter((name) => typeof name === 'string' && names.includes(name))
        .filter((name, index, all) => all.indexOf(name) === index)
        .slice(0, 12);
    }
    const disp = raw.display && typeof raw.display === 'object' ? raw.display : {};
    calc.display = {
      fraction: disp.fraction === true,
      round: [2, 4, 6].includes(Number(disp.round)) ? Number(disp.round) : 0,
      copyMode: disp.copyMode === 'answer' ? 'answer' : 'line',
    };
    if (Array.isArray(raw.plans)) {
      calc.plans = raw.plans
        .filter((plan) => plan && typeof plan === 'object')
        .slice(0, 20)
        .map((plan) => ({
          id: safeId(plan.id),
          name: String(plan.name || 'Plan').trim().slice(0, 40) || 'Plan',
          count: clamp(Math.floor(num(plan.count, 1)), 1, 1000),
          costs: (Array.isArray(plan.costs) ? plan.costs : [])
            .filter((name) => typeof name === 'string' && /^[a-z_][a-z0-9_]{0,15}$/.test(name))
            .filter((name, index, all) => all.indexOf(name) === index)
            .slice(0, 12),
        }));
    }
    return calc;
  }

  /* Simple mode is its own calculator. It keeps a separate line list. */
  function calcStore(calc) {
    if (calc && calc.mode === 'simple') {
      if (!calc.simple || typeof calc.simple !== 'object') calc.simple = { entries: [], undo: null };
      return calc.simple;
    }
    return calc;
  }

  function calcAction(calc, action) {
    const a = action || {};
    if (!calc || typeof calc !== 'object') return { ok: false, error: 'No calculator.' };
    if (a.action === 'add') {
      const expr = String(a.expr || '').trim().slice(0, 120);
      if (!expr) return { ok: false, error: 'Type an expression first.' };
      /* Simple mode has no variables, so a = 12 is not a valid line there. */
      const assign = calc.mode === 'simple' ? null : parseAssign(expr);
      if (assign) return setVar(calc, assign.name, assign.expr);
      if (calc.mode === 'simple' && /^[a-zA-Z_][a-zA-Z0-9_]{0,15}\s*=(?!=)/.test(expr)) {
        return { ok: false, error: 'Simple mode has no variables. Switch to In depth to save a = 12.' };
      }
      const scope = varScope(calc);
      const value = evalExpr(expr, scope);
      if (value === null) return { ok: false, error: explainCalcError(expr, scope) };
      const store = calcStore(calc);
      const label = calc.mode === 'simple' ? '' : String(a.label || '').trim().slice(0, 40);
      store.entries.unshift({ id: uid(), expr, value, label });
      store.entries = store.entries.slice(0, 200);
      if (calc.mode !== 'simple') calc.note = label;
      return { ok: true, value };
    }
    if (a.action === 'add-lines') {
      /* Add a pasted block in reading order, so later lines can use
         variables from earlier lines, then keep that order on the sheet. */
      const lines = Array.isArray(a.lines) ? a.lines.slice(0, 80) : [];
      const label = calc.mode === 'simple' ? '' : String(a.label || '').trim().slice(0, 40);
      const store = calcStore(calc);
      const fresh = [];
      let bad = 0;
      let vars = 0;
      let answer = lastAnswer(calc);
      lines.forEach((line) => {
        const expr = String((line && line.expr) || '').trim().slice(0, 120);
        if (!expr) {
          bad += 1;
          return;
        }
        const assign = calc.mode === 'simple' ? null : parseAssign(expr);
        if (assign) {
          if (setVar(calc, assign.name, assign.expr).ok) vars += 1;
          else bad += 1;
          return;
        }
        const scope = varScope(calc);
        if (answer === null) delete scope.ans;
        else scope.ans = answer;
        const value = evalExpr(expr, scope);
        if (value === null) {
          bad += 1;
          return;
        }
        answer = value;
        fresh.push({ id: uid(), expr, value, label });
      });
      const added = fresh.length;
      if (added) {
        store.entries = [...fresh, ...store.entries].slice(0, 200);
        if (calc.mode !== 'simple') calc.note = label;
      }
      if (!added && !vars) return { ok: false, error: bad ? `${bad} line(s) could not be read.` : 'Type an expression first.' };
      return { ok: true, added, bad, vars };
    }
    if (a.action === 'patch-var') return patchVar(calc, a);
    if (a.action === 'delvar') {
      const gone = String(a.name || '').toLowerCase();
      if (/^[a-z_][a-z0-9_]*$/i.test(gone)) {
        /* A variable that used this name loses its old cached value. */
        const word = new RegExp(`\\b${gone}\\b`, 'i');
        calc.vars.forEach((item) => {
          if (item.name !== gone && word.test(item.expr)) delete item.value;
        });
      }
      calc.vars = calc.vars.filter((item) => item.name !== gone);
      calc.costVars = (calc.costVars || []).filter((name) => name !== gone);
      return { ok: true };
    }
    if (a.action === 'build-count') {
      calc.buildCount = clamp(Math.floor(num(a.count, calc.buildCount)), 1, 1000);
      return { ok: true, count: calc.buildCount };
    }
    if (a.action === 'toggle-cost') {
      const name = String(a.name || '').toLowerCase();
      if (!calc.vars.some((item) => item.name === name)) return { ok: false, error: 'That variable is gone.' };
      const on = calc.costVars.includes(name);
      if (on) calc.costVars = calc.costVars.filter((item) => item !== name);
      else {
        if (calc.costVars.length >= 12) return { ok: false, error: 'The build plan holds 12 costs.' };
        calc.costVars.push(name);
      }
      return { ok: true, on: !on };
    }
    if (a.action === 'edit') {
      const store = calcStore(calc);
      const entry = store.entries.find((item) => item.id === a.id);
      if (!entry) return { ok: false, error: 'That line is gone.' };
      const expr = String(a.expr || '').trim().slice(0, 120);
      if (!expr) return { ok: false, error: 'Type an expression first.' };
      if (calc.mode !== 'simple' && parseAssign(expr)) return { ok: false, error: 'Use Add to save a new variable.' };
      const editScope = varScope(calc, entry.id);
      const value = evalExpr(expr, editScope);
      if (value === null) return { ok: false, error: explainCalcError(expr, editScope) };
      entry.expr = expr;
      entry.value = value;
      if (a.label !== undefined) entry.label = calc.mode === 'simple' ? '' : String(a.label || '').trim().slice(0, 40);
      return { ok: true, value };
    }
    if (a.action === 'remove') {
      const store = calcStore(calc);
      store.entries = store.entries.filter((entry) => entry.id !== a.id);
      return { ok: true };
    }
    if (a.action === 'clear') {
      const store = calcStore(calc);
      if (store.entries.length) {
        store.undo = store.entries.slice();
        store.entries = [];
      }
      return { ok: true };
    }
    if (a.action === 'undo') {
      const store = calcStore(calc);
      if (!store.undo || !store.undo.length) return { ok: false, error: 'Nothing to undo.' };
      store.entries = store.undo;
      store.undo = null;
      return { ok: true };
    }
    if (a.action === 'save') {
      if (calc.mode === 'simple') return { ok: false, error: 'Sheets are in In depth mode.' };
      if (!calc.entries.length) return { ok: false, error: 'The sheet is empty.' };
      const name = (String(a.name || '').trim() || `Sheet ${calc.sheets.length + 1}`).slice(0, 40);
      calc.sheets.unshift({ id: uid(), name, entries: calc.entries.map((entry) => ({ ...entry })) });
      calc.sheets = calc.sheets.slice(0, 40);
      return { ok: true, name };
    }
    if (a.action === 'load') {
      const sheet = calc.sheets.find((item) => item.id === a.id);
      if (!sheet) return { ok: false, error: 'That sheet is gone.' };
      calc.entries = sheet.entries.map((entry) => ({ ...entry, id: uid() }));
      return { ok: true, name: sheet.name };
    }
    if (a.action === 'delete-saved') {
      calc.sheets = calc.sheets.filter((sheet) => sheet.id !== a.id);
      return { ok: true };
    }
    if (a.action === 'display') {
      const fields = a.fields && typeof a.fields === 'object' ? a.fields : {};
      const d = calc.display && typeof calc.display === 'object' ? calc.display : (calc.display = { fraction: false, round: 0, copyMode: 'line' });
      if ('fraction' in fields) d.fraction = fields.fraction === true || fields.fraction === 'true' || fields.fraction === 1;
      if ('round' in fields) d.round = [2, 4, 6].includes(Number(fields.round)) ? Number(fields.round) : 0;
      if ('copyMode' in fields) d.copyMode = fields.copyMode === 'answer' ? 'answer' : 'line';
      return { ok: true, display: { ...d } };
    }
    if (a.action === 'save-plan') {
      if (!Array.isArray(calc.costVars) || !calc.costVars.length) return { ok: false, error: 'Pick at least one cost first.' };
      const name = (String(a.name || '').trim() || `Plan ${(calc.plans || []).length + 1}`).slice(0, 40);
      if (!Array.isArray(calc.plans)) calc.plans = [];
      const existing = calc.plans.find((plan) => plan.name.toLowerCase() === name.toLowerCase());
      const record = {
        id: existing ? existing.id : uid(),
        name,
        count: clamp(Math.floor(num(calc.buildCount, 1)), 1, 1000),
        costs: calc.costVars.slice(0, 12),
      };
      if (existing) Object.assign(existing, record);
      else calc.plans.unshift(record);
      calc.plans = calc.plans.slice(0, 20);
      return { ok: true, id: record.id, name: record.name, plan: { ...record, costs: record.costs.slice() } };
    }
    if (a.action === 'load-plan') {
      const plan = (Array.isArray(calc.plans) ? calc.plans : []).find((item) => item.id === a.id);
      if (!plan) return { ok: false, error: 'That plan is gone.' };
      const names = new Set((calc.vars || []).map((item) => item.name));
      calc.costVars = (plan.costs || []).filter((name) => names.has(name)).slice(0, 12);
      calc.buildCount = clamp(Math.floor(num(plan.count, 1)), 1, 1000);
      return { ok: true, name: plan.name, count: calc.buildCount, costs: calc.costVars.slice() };
    }
    if (a.action === 'delete-plan') {
      calc.plans = (Array.isArray(calc.plans) ? calc.plans : []).filter((plan) => plan.id !== a.id);
      return { ok: true };
    }
    if (a.action === 'patch') {
      const fields = a.fields && typeof a.fields === 'object' ? a.fields : {};
      if ('stackSize' in fields) calc.stackSize = clamp(Math.floor(num(fields.stackSize, calc.stackSize)), 1, 9999);
      if ('stackAmount' in fields) calc.stackAmount = clamp(Math.floor(num(fields.stackAmount, calc.stackAmount)), 0, 1e12);
      if ('enchantA' in fields) calc.enchantA = clamp(Math.floor(num(fields.enchantA, calc.enchantA)), 1, ENCHANT_MAX);
      if ('enchantB' in fields) calc.enchantB = clamp(Math.floor(num(fields.enchantB, calc.enchantB)), 1, ENCHANT_MAX);
      if ('enchantLevel' in fields) calc.enchantLevel = clamp(Math.floor(num(fields.enchantLevel, calc.enchantLevel)), 1, ENCHANT_MAX);
      if ('enchantFrom' in fields) calc.enchantFrom = clamp(Math.floor(num(fields.enchantFrom, calc.enchantFrom)), 1, ENCHANT_MAX);
      if ('enchantHave' in fields) calc.enchantHave = clamp(Math.floor(num(fields.enchantHave, calc.enchantHave)), 0, 1e15);
      return { ok: true };
    }
    if (a.action === 'calc-mode') {
      calc.mode = a.mode === 'simple' ? 'simple' : 'depth';
      return { ok: true, mode: calc.mode };
    }
    if (a.action === 'game-open') {
      calc.gameOpen = Boolean(a.open);
      return { ok: true, open: calc.gameOpen };
    }
    return { ok: false, error: 'Unknown action.' };
  }

  /* New 2.23 functions for the Calc suggestion row. */
  const EXTRA_CALC_SIGS = {
    pctchange: 'pctchange(from, to)',
    tip: 'tip(amount, percent, people)',
    unitprice: 'unitprice(qtyA, priceA, qtyB, priceB)',
    daysbetween: 'daysbetween(2026-12-21, 2027-01-01)',
    simplify: 'simplify(12/18)',
    ratio: 'ratio(a, b, ...)',
    factor: 'factor(n)',
    nearest: 'nearest(step, value)',
  };
  function calcExtraSuggestions(input) {
    const text = String(input || '');
    const m = /([a-zA-Z][a-zA-Z0-9_]*)$/.exec(text);
    if (!m) return [];
    const prefix = m[1].toLowerCase();
    return Object.keys(EXTRA_CALC_SIGS)
      .filter((name) => name.startsWith(prefix))
      .sort((a, b) => a.length - b.length || a.localeCompare(b))
      .slice(0, 6)
      .map((name) => ({ name, signature: EXTRA_CALC_SIGS[name], insert: `${name}()` }));
  }

  window.ToolsCore = {
    uid,
    UNSAFE_KEYS,
    safeId,
    esc,
    clamp,
    num,
    factorial,
    one,
    FUNCTIONS,
    CONSTANTS,
    RESERVED,
    isReserved,
    stripThousands,
    tokenize,
    parse,
    evaluateNode,
    preprocessExpression,
    solveLinear,
    evalExpr,
    convertBase,
    fmtNum,
    sheetText,
    copyText,
    stackParts,
    ENCHANT_MAX,
    enchantCombine,
    enchantNeeded,
    enchantLadder,
    enchantFromCount,
    parseAssign,
    lastAnswer,
    varScope,
    patchVar,
    setVar,
    calcTotals,
    buildPlan,
    planToList,
    blankCalc,
    normalizeEntries,
    normalizeCalc,
    calcStore,
    calcAction,
    stripOuterEquals,
    timeSum,
    formatDuration,
    ymdSerial,
    dateSerialFromText,
    daysBetweenDates,
    decimalToFraction,
    simplifyRatio,
    ratioParts,
    ratioText,
    primeFactors,
    factorText,
    nearestStep,
    tipSplit,
    unitPriceCompare,
    percentChange,
    fmtFixed,
    specialAnswer,
    formatAnswer,
    explainCalcError,
    insertParenAt,
    parenKey,
    bitInfo,
    varNamesIn,
    varCycle,
    cycleText,
    csvField,
    csvNum,
    sheetCsv,
    sheetMarkdown,
    needsDeleteConfirm,
    deleteConfirmText,
    lineMatches,
    filterEntries,
    sheetMatches,
    noteLabels,
    noteLabelSuggestions,
    notePreview,
    planCsv,
    planText,
    calcExtraSuggestions,
  };

  window.Tools = {
    evalExpr,
    solveLinear,
    convertBase,
    preprocessExpression,
    fmtNum,
    stackParts,
    sheetText,
    copyText,
    enchantCombine,
    enchantNeeded,
    enchantFromCount,
    enchantLadder,
    ENCHANT_MAX,
    parseAssign,
    lastAnswer,
    varScope,
    calcTotals,
    buildPlan,
    planToList,
    blankCalc,
    normalizeCalc,
    calcAction,
    stripOuterEquals,
    timeSum,
    formatDuration,
    daysBetweenDates,
    decimalToFraction,
    simplifyRatio,
    ratioParts,
    ratioText,
    factorText,
    primeFactors,
    nearestStep,
    tipSplit,
    unitPriceCompare,
    percentChange,
    fmtFixed,
    formatAnswer,
    specialAnswer,
    explainCalcError,
    insertParenAt,
    parenKey,
    varCycle,
    cycleText,
    sheetCsv,
    sheetMarkdown,
    needsDeleteConfirm,
    deleteConfirmText,
    sheetMatches,
    lineMatches,
    filterEntries,
    noteLabels,
    noteLabelSuggestions,
    notePreview,
    planCsv,
    planText,
    calcExtraSuggestions,
  };
})();
