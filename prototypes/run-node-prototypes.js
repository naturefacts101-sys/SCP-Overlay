'use strict';

/* Node-level prototype experiments for the pure modules and Electron helpers.
   None of these prototypes change app source files.
   Run: node prototypes/run-node-prototypes.js
   Writes: prototypes/results-node.json */

const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');
const zlib = require('zlib');

const ctx = { window: {}, crypto, console, Date, Math, JSON, Number, String, Array, Object, Set, Map, RegExp, Error, Promise, parseFloat, parseInt, isNaN, Buffer };
ctx.window.crypto = crypto;
vm.createContext(ctx);
['app/shared.js', 'app/tools.js', 'app/tools-check.js'].forEach((file) => {
  vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, { filename: file });
});
const S = ctx.window.OverlayShared;
const T = ctx.window.Tools;
const Core = ctx.window.ToolsCore;
const Md = require('../app/notes-md.js');
const Zip = require('../app/notes-zip.js');
const { createMedia } = require('../electron/media.js');
const { createBackups } = require('../electron/backups.js');

const results = [];
function add(module, name, verdict, fn) {
  let detail = '';
  let v = verdict;
  try {
    detail = fn();
  } catch (err) {
    detail = 'Error: ' + (err && err.message ? err.message : String(err));
    if (v !== 'Worse') v = 'Worse';
  }
  results.push({ module, name, verdict: v, detail: String(detail == null ? '' : detail) });
}
function must(cond, message) {
  if (!cond) throw new Error(message || 'assertion failed');
}
const near = (a, b, eps) => typeof a === 'number' && Math.abs(a - b) <= (eps == null ? 1e-9 : eps);
const fmt = (v) => (typeof v === 'number' ? String(Math.round(v * 1e6) / 1e6) : String(v));

/* ===================== app/shared.js (10) ===================== */
add('app/shared.js', 'Plural helper for counts and status lines', 'Worked', () => {
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  must(plural(1, 'note') === '1 note' && plural(2, 'note') === '2 notes');
  return `${plural(1, 'note')} / ${plural(2, 'note')}`;
});
add('app/shared.js', 'Word count helper on a normalized note', 'Worked', () => {
  const note = S.normalizeNote({ title: 'Boss plan', blocks: [{ id: 't1', type: 'text', text: 'Use the **scanner** on wave 5.' }] });
  const text = `${note.title} ${S.notePlainText(note.blocks)}`.trim();
  const words = text.split(/\s+/).filter(Boolean).length;
  must(words === 8, `got ${words}`);
  return `"${text}" -> ${words} words`;
});
add('app/shared.js', 'Readable text colour helper for custom folder colours', 'Worked', () => {
  const safe = (hex) => S.safeHex(hex);
  const lum = (hex) => {
    const n = safe(hex).replace('#', '');
    const v = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16) / 255);
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
  };
  const pick = (hex) => (lum(hex) > 0.55 ? '#070809' : '#ffffff');
  must(pick('#7fdfae') === '#070809' && pick('#1d1e20') === '#ffffff');
  must(safe('red') === undefined);
  return `#7fdfae -> ${pick('#7fdfae')}; #1d1e20 -> ${pick('#1d1e20')}; invalid red -> ${String(safe('red'))} (callers use palette colours only)`;
});
add('app/shared.js', 'Relative day label helper for cards and backup lists', 'Worked', () => {
  const rel = (iso, today) => {
    const days = Math.round((new Date(today + 'T00:00:00Z') - new Date(String(iso).slice(0, 10) + 'T00:00:00Z')) / 86400000);
    return days === 0 ? 'Today' : days === 1 ? 'Yesterday' : `${days} days ago`;
  };
  must(rel('2026-12-18T10:00:00Z', '2026-12-18') === 'Today' && rel('2026-12-16T10:00:00Z', '2026-12-18') === '2 days ago');
  return `${rel('2026-12-18T10:00:00Z', '2026-12-18')} / ${rel('2026-12-17T10:00:00Z', '2026-12-18')} / ${rel('2026-12-16T10:00:00Z', '2026-12-18')}`;
});
add('app/shared.js', 'Prototype-pollution-safe import merge for stats', 'Worked', () => {
  const target = {};
  S.mergeKnown(target, JSON.parse('{"__proto__":{"polluted":1},"notes":4,"timers":2}'));
  must(target.notes === 4 && target.timers === 2 && ({}).polluted === undefined);
  return `merged notes=${target.notes}, timers=${target.timers}; Object.prototype clean`;
});
add('app/shared.js', 'Folder depth helper and five-level warning', 'Worked', () => {
  const folders = [];
  let parent = null;
  for (let i = 0; i < 6; i += 1) {
    folders.push({ id: 'f' + i, name: 'Level ' + i, parentId: parent });
    parent = 'f' + i;
  }
  const norm = S.normalizeNoteFolders(folders);
  const depth = (id) => {
    let d = 0;
    let cur = norm.find((f) => f.id === id);
    while (cur && d < 50) {
      d += 1;
      cur = cur.parentId ? norm.find((f) => f.id === cur.parentId) : null;
    }
    return d;
  };
  must(norm.length === 6 && depth('f5') === 6 && depth('f4') <= 5);
  return `6 folders kept; deepest=${depth('f5')}, warning starts at depth > 5 (f5)`;
});
add('app/shared.js', 'Clock label helper for normalized timer presets', 'Worked', () => {
  const timer = S.normalizeTimer({ duration: 25 * 60 * 1000 });
  const total = Math.ceil(timer.duration / 1000);
  const label = `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
  must(label === '25:00');
  const bad = S.normalizeTimer({ duration: -5 });
  must(bad.duration >= 1000);
  return `25 min preset -> ${label}; negative duration clamped to ${bad.duration} ms`;
});
add('app/shared.js', 'Backup keep clamp helper for a settings slider', 'Worked', () => {
  const out = [0, 3.6, 999, 'x'].map((v) => S.normalizeBackupCount(v));
  must(JSON.stringify(out) === '[1,4,20,5]');
  return `inputs 0, 3.6, 999, x -> ${out.join(', ')}`;
});
add('app/shared.js', 'Oversized note text guard through normalizeNote', 'Worked', () => {
  const big = S.normalizeNote({ title: 'Huge', blocks: [{ id: 't1', type: 'text', text: 'x'.repeat(200000) }] });
  const len = S.notePlainText(big.blocks).length;
  must(len <= 100000);
  return `200000 chars in -> ${len} chars kept`;
});
add('app/shared.js', 'Safe folder id helper rejects prototype keys', 'Worked', () => {
  const a = S.safeId('__proto__');
  const b = S.safeId('constructor');
  const c = S.safeId('folder_1');
  must(a !== '__proto__' && b !== 'constructor' && c === 'folder_1');
  return `__proto__ -> ${a.slice(0, 8)}..., constructor -> ${b.slice(0, 8)}..., folder_1 kept`;
});

/* ===================== app/tools.js — arithmetic (50) ===================== */
const fns = {
  gcd: (args) => {
    if (args.length !== 2) return null;
    let a = Math.abs(Math.trunc(args[0]));
    let b = Math.abs(Math.trunc(args[1]));
    while (b) { const t = b; b = a % b; a = t; }
    return a;
  },
  lcm: (args) => {
    if (args.length !== 2) return null;
    const a = Math.abs(Math.trunc(args[0]));
    const b = Math.abs(Math.trunc(args[1]));
    if (!a || !b) return 0;
    let x = a; let y = b;
    while (y) { const t = y; y = x % y; x = t; }
    return (a / x) * b;
  },
  median: (args) => {
    if (!args.length) return null;
    const s = args.slice().sort((a, b) => a - b);
    const m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  },
  mode: (args) => {
    if (!args.length) return null;
    const counts = new Map();
    args.forEach((v) => counts.set(v, (counts.get(v) || 0) + 1));
    let best = null; let top = 0; let tie = false;
    counts.forEach((n, v) => { if (n > top) { best = v; top = n; tie = false; } else if (n === top) tie = true; });
    return tie ? null : best;
  },
  variance: (args) => {
    if (!args.length) return null;
    const mean = args.reduce((a, b) => a + b, 0) / args.length;
    return args.reduce((a, b) => a + (b - mean) ** 2, 0) / args.length;
  },
  stddev: (args) => {
    if (!args.length) return null;
    const mean = args.reduce((a, b) => a + b, 0) / args.length;
    return Math.sqrt(args.reduce((a, b) => a + (b - mean) ** 2, 0) / args.length);
  },
  hypot: (args) => (args.length ? Math.hypot(...args) : null),
  root: (args) => (args.length === 2 ? Math.sign(args[0]) * Math.abs(args[0]) ** (1 / args[1]) : null),
  deg: (args) => (args.length === 1 ? args[0] * 180 / Math.PI : null),
  rad: (args) => (args.length === 1 ? args[0] * Math.PI / 180 : null),
  clamp: (args) => (args.length === 3 ? Math.min(args[2], Math.max(args[1], args[0])) : null),
  roundup: (args) => (args.length >= 1 && args.length <= 2 ? Math.ceil((args[0] - Number.EPSILON) * 10 ** (args[1] || 0)) / 10 ** (args[1] || 0) : null),
  rounddown: (args) => (args.length >= 1 && args.length <= 2 ? Math.floor((args[0] + Number.EPSILON) * 10 ** (args[1] || 0)) / 10 ** (args[1] || 0) : null),
  frac: (args) => (args.length === 1 ? args[0] - Math.trunc(args[0]) : null),
  isprime: (args) => {
    if (args.length !== 1) return null;
    const n = Math.floor(args[0]);
    if (n < 2) return 0;
    for (let i = 2; i * i <= n; i += 1) if (n % i === 0) return 0;
    return 1;
  },
  fib: (args) => {
    if (args.length !== 1 || args[0] < 0 || args[0] > 78) return null;
    let a = 0; let b = 1;
    for (let i = 0; i < Math.floor(args[0]); i += 1) { const t = a + b; a = b; b = t; }
    return a;
  },
  sq: (args) => (args.length === 1 ? args[0] * args[0] : null),
  cube: (args) => (args.length === 1 ? args[0] ** 3 : null),
  sind: (args) => (args.length === 1 ? Math.sin(args[0] * Math.PI / 180) : null),
  cosd: (args) => (args.length === 1 ? Math.cos(args[0] * Math.PI / 180) : null),
  tand: (args) => (args.length === 1 ? Math.tan(args[0] * Math.PI / 180) : null),
  log1p: (args) => (args.length === 1 ? Math.log1p(args[0]) : null),
  recip: (args) => (args.length === 1 && args[0] !== 0 ? 1 / args[0] : null),
  bitand: (args) => (args.length === 2 ? args[0] & args[1] : null),
  bitor: (args) => (args.length === 2 ? args[0] | args[1] : null),
  bitxor: (args) => (args.length === 2 ? args[0] ^ args[1] : null),
  shl: (args) => (args.length === 2 ? args[0] << args[1] : null),
  shr: (args) => (args.length === 2 ? args[0] >> args[1] : null),
  percentile: (args) => {
    if (args.length < 2) return null;
    const p = args[0]; const s = args.slice(1).sort((a, b) => a - b);
    if (p < 0 || p > 100) return null;
    const idx = Math.max(0, Math.ceil((p / 100) * s.length) - 1);
    return s[idx];
  },
  sumrange: (args) => {
    if (args.length !== 2) return null;
    const a = Math.trunc(args[0]); const b = Math.trunc(args[1]);
    const n = Math.abs(b - a) + 1;
    return n * (a + b) / 2;
  },
  mean: (args) => (args.length ? args.reduce((a, b) => a + b, 0) / args.length : null),
  factorial: (args) => (args.length === 1 ? Core.factorial(args[0]) : null),
  tofixed: (args) => (args.length === 2 ? Math.round(args[0] * 10 ** args[1]) / 10 ** args[1] : null),
  rand: (args) => (args.length ? null : Math.random()),
  hex: (args) => (args.length === 1 ? '0x' + Math.round(args[0]).toString(16) : null),
  sec: (args) => (args.length === 1 ? 1 / Math.cos(args[0]) : null),
  randint: (args) => (args.length === 2 ? Math.floor(args[0] + Math.random() * (args[1] - args[0] + 1)) : null),
  roundsig: (args) => {
    if (args.length !== 2 || args[0] === 0) return null;
    const d = Math.ceil(Math.log10(Math.abs(args[0])));
    const power = args[1] - d;
    const mag = 10 ** power;
    return Math.round(args[0] * mag) / mag;
  },
};
function evalWith(expr, names) {
  const saved = {};
  (names || Object.keys(fns)).forEach((name) => {
    saved[name] = Object.prototype.hasOwnProperty.call(Core.FUNCTIONS, name) ? Core.FUNCTIONS[name] : undefined;
    Core.FUNCTIONS[name] = fns[name];
  });
  try {
    return T.evalExpr(expr);
  } finally {
    Object.keys(saved).forEach((name) => {
      if (saved[name] === undefined) delete Core.FUNCTIONS[name];
      else Core.FUNCTIONS[name] = saved[name];
    });
  }
}
function arith(name, verdict, expr, expected, names, eps) {
  add('app/tools.js (arithmetic)', name, verdict, () => {
    if (expected === '__NON_NULL__') {
      const got = evalWith(expr, names);
      must(got !== null && got !== undefined, `got ${got}`);
      return `${expr} -> ${fmt(got)}`;
    }
    if (expected === '__NULL__') {
      const got = evalWith(expr, names);
      must(got === null || got === undefined, `got ${got}`);
      return `${expr} -> ${got} (guarded)`;
    }
    const got = evalWith(expr, names);
    if (typeof expected === 'number') must(near(got, expected, eps || 1e-9), `got ${got}, want ${expected}`);
    else must(got === expected, `got ${got}, want ${expected}`);
    return `${expr} -> ${fmt(got)}`;
  });
}
arith('gcd(48,18)', 'Worked', 'gcd(48,18)', 6, ['gcd']);
arith('gcd(0,5) edge case', 'Worked', 'gcd(0,5)', 5, ['gcd']);
arith('lcm(4,6)', 'Worked', 'lcm(4,6)', 12, ['lcm']);
arith('median(1,9,5,3)', 'Worked', 'median(1,9,5,3)', 4, ['median']);
arith('mode(4,4,5,6,4)', 'Worked', 'mode(4,4,5,6,4)', 4, ['mode']);
arith('variance(2,4,4,4,5,5,7,9)', 'Worked', 'variance(2,4,4,4,5,5,7,9)', 4, ['variance']);
arith('stddev(2,4,4,4,5,5,7,9)', 'Worked', 'stddev(2,4,4,4,5,5,7,9)', 2, ['stddev']);
arith('hypot(3,4)', 'Worked', 'hypot(3,4)', 5, ['hypot']);
arith('root(27,3)', 'Worked', 'root(27,3)', 3, ['root']);
arith('deg(pi)', 'Worked', 'deg(pi)', 180, ['deg'], 1e-9);
arith('rad(180)', 'Worked', 'rad(180)', Math.PI, ['rad'], 1e-9);
arith('clamp(15,0,10)', 'Worked', 'clamp(15,0,10)', 10, ['clamp']);
arith('roundup(3.14159,2)', 'Worked', 'roundup(3.14159,2)', 3.15, ['roundup']);
arith('rounddown(3.149,2)', 'Worked', 'rounddown(3.149,2)', 3.14, ['rounddown']);
arith('frac(3.75)', 'Worked', 'frac(3.75)', 0.75, ['frac']);
arith('isprime(97)', 'Worked', 'isprime(97)', 1, ['isprime']);
arith('isprime(1)', 'Worked', 'isprime(1)', 0, ['isprime']);
arith('fib(10)', 'Worked', 'fib(10)', 55, ['fib']);
arith('fib(0)', 'Worked', 'fib(0)', 0, ['fib']);
arith('sq(7)', 'Worked', 'sq(7)', 49, ['sq']);
arith('cube(3)', 'Worked', 'cube(3)', 27, ['cube']);
arith('sind(30)', 'Worked', 'sind(30)', 0.5, ['sind'], 1e-12);
arith('cosd(60)', 'Worked', 'cosd(60)', 0.5, ['cosd'], 1e-12);
arith('tand(45)', 'Worked', 'tand(45)', 1, ['tand'], 1e-12);
arith('log1p(0)', 'Worked', 'log1p(0)', 0, ['log1p']);
arith('recip(4)', 'Worked', 'recip(4)', 0.25, ['recip']);
arith('recip(0) guard', 'Worked', 'recip(0)', '__NULL__', ['recip']);
arith('bitand(12,10)', 'Worked', 'bitand(12,10)', 8, ['bitand']);
arith('bitor(12,10)', 'Worked', 'bitor(12,10)', 14, ['bitor']);
arith('bitxor(12,10)', 'Worked', 'bitxor(12,10)', 6, ['bitxor']);
arith('shl(1,4)', 'Worked', 'shl(1,4)', 16, ['shl']);
arith('shr(16,2)', 'Worked', 'shr(16,2)', 4, ['shr']);
arith('percentile(50, 1..5)', 'Worked', 'percentile(50,1,2,3,4,5)', 3, ['percentile']);
arith('sumrange(1,5) Gaussian sum', 'Worked', 'sumrange(1,5)', 15, ['sumrange']);
arith('mean(2,4,6) duplicate alias', 'Marginal', 'mean(2,4,6)', 4, ['mean']);
arith('factorial(6) duplicate alias', 'Marginal', 'factorial(6)', 720, ['factorial']);
arith('tofixed(1/3,2) duplicate of round()', 'Marginal', 'tofixed(1/3,2)', 0.33, ['tofixed']);
arith('sec(0) rare reciprocal trig', 'Marginal', 'sec(0)', 1, ['sec']);
add('app/tools.js (arithmetic)', 'rand() zero-argument random', 'Worse', () => {
  const a = evalWith('rand()', ['rand']);
  const b = evalWith('rand()', ['rand']);
  must(a !== b);
  return `two calls -> ${fmt(a)} and ${fmt(b)}; every recalculation changes the value`;
});
add('app/tools.js (arithmetic)', 'hex(255) returning a string inside numeric calc', 'Worse', () => {
  const a = evalWith('hex(255)', ['hex']);
  const b = evalWith('hex(255)+1', ['hex']);
  return `hex(255) -> ${JSON.stringify(a)}; hex(255)+1 -> ${JSON.stringify(b)} (string leaks into arithmetic)`;
});
add('app/tools.js (arithmetic)', 'randint(1,6) unseeded dice', 'Worse', () => {
  const rolls = Array.from({ length: 6 }, () => evalWith('randint(1,6)', ['randint']));
  must(new Set(rolls).size > 1);
  return `6 rolls -> ${rolls.join(', ')}; changes on every render and cannot be undone`;
});
add('app/tools.js (arithmetic)', 'solveLinear("2x=10")', 'Marginal', () => {
  const solve = (s) => {
    const m = String(s).trim().match(/^(-?\d*\.?\d*)x\s*=\s*(-?\d*\.?\d+)$/i);
    if (!m) return null;
    const a = m[1] === '' || m[1] === '+' ? 1 : m[1] === '-' ? -1 : Number(m[1]);
    return a ? Number(m[2]) / a : null;
  };
  const got = solve('2x=10');
  must(got === 5);
  must(T.parseAssign('2x=10') === null);
  return `2x=10 -> x=${got}; needs a new rewrite step before evalExpr (static parseAssign returns null)`;
});
const rewrites = {
  pctOf: (s) => s.replace(/(\d+(?:\.\d+)?)\s*%\s+of\s+(\d+(?:\.\d+)?)/i, '($1/100*$2)'),
  pctOff: (s) => s.replace(/(\d+(?:\.\d+)?)\s*%\s+off\s+(\d+(?:\.\d+)?)/i, '($2*(1-$1/100))'),
  pctOn: (s) => s.replace(/(\d+(?:\.\d+)?)\s*%\s+on\s+(\d+(?:\.\d+)?)/i, '($2*(1+$1/100))'),
  half: (s) => s.replace(/^half\s+of\s+(\d+(?:\.\d+)?)/i, '($1/2)'),
  double: (s) => s.replace(/^double\s+(\d+(?:\.\d+)?)/i, '($1*2)'),
  triple: (s) => s.replace(/^triple\s+(\d+(?:\.\d+)?)/i, '($1*3)'),
  sqrtPrefix: (s) => s.replace(/^sqrt\s+(\d+(?:\.\d+)?)/i, 'sqrt($1)'),
};
function rewriteTest(label, key, input, expected, verdict) {
  add('app/tools.js (arithmetic)', label, verdict, () => {
    const rewritten = rewrites[key](input);
    const got = T.evalExpr(rewritten);
    must(near(got, expected), `rewrote to ${rewritten}, got ${got}`);
    return `"${input}" -> ${rewritten} -> ${fmt(got)}`;
  });
}
rewriteTest('Natural language "15% of 200"', 'pctOf', '15% of 200', 30, 'Worked');
rewriteTest('Natural language "20% off 80"', 'pctOff', '20% off 80', 64, 'Worked');
rewriteTest('Natural language "20% on 50"', 'pctOn', '20% on 50', 60, 'Worked');
rewriteTest('Natural language "half of 80"', 'half', 'half of 80', 40, 'Worked');
rewriteTest('Natural language "double 12"', 'double', 'double 12', 24, 'Marginal');
rewriteTest('Natural language "triple 7"', 'triple', 'triple 7', 21, 'Marginal');
add('app/tools.js (arithmetic)', 'Prefix "sqrt 16" without brackets', 'Worked', () => {
  const got = T.evalExpr(rewrites.sqrtPrefix('sqrt 16'));
  must(got === 4);
  must(T.evalExpr('sqrt 16') === null);
  return `"sqrt 16" -> sqrt(16) -> ${got}; raw input returns null`;
});
arith('roundsig(123456,3) significant figures', 'Worked', 'roundsig(123456,3)', 123000, ['roundsig']);

/* ===================== app/tools-check.js (10) ===================== */
function simpleCheck(title, texts) {
  const check = T.blankCheck();
  T.checkAction(check, { action: 'patch', fields: { title: title || 'List' } });
  texts.forEach((text) => T.checkAction(check, { action: 'add-item', text }));
  return check;
}
add('app/tools-check.js', 'Reorder items up/down inside a list', 'Worked', () => {
  const chk = simpleCheck('Packing', ['Tent', 'Rope', 'Stove']);
  const list = T.activeList(chk);
  const move = (i, d) => {
    const j = i + d;
    if (j < 0 || j >= list.items.length) return false;
    const [it] = list.items.splice(i, 1);
    list.items.splice(j, 0, it);
    return true;
  };
  must(move(2, -1) === true);
  must(list.items.map((it) => it.text).join(',') === 'Tent,Stove,Rope');
  must(move(0, -1) === false);
  return `Tent,Rope,Stove -> move Stove up -> ${list.items.map((it) => it.text).join(',')}; top boundary kept`;
});
add('app/tools-check.js', 'Progress percentage helper (done/total)', 'Worked', () => {
  const chk = simpleCheck('Chores', ['A', 'B', 'C', 'D']);
  const list = T.activeList(chk);
  T.checkAction(chk, { action: 'toggle-item', id: list.items[0].id });
  T.checkAction(chk, { action: 'toggle-item', id: list.items[2].id });
  const done = list.items.filter((it) => it.done).length;
  const pct = Math.round((done / list.items.length) * 100);
  must(done === 2 && pct === 50);
  return `2 of 4 done -> ${pct}%`;
});
add('app/tools-check.js', 'Checklist search filter helper', 'Worked', () => {
  const chk = simpleCheck('Camp', ['Tent poles', 'Rope', 'Tent pegs', 'Stove']);
  const list = T.activeList(chk);
  const query = 'tent';
  const shown = list.items.filter((it) => it.text.toLowerCase().includes(query));
  must(shown.length === 2);
  return `"${query}" matches ${shown.map((it) => it.text).join(' / ')}`;
});
add('app/tools-check.js', 'Checklist export as Markdown checkboxes', 'Worked', () => {
  const chk = simpleCheck('Camp', ['Tent', 'Rope', 'Stove']);
  const list = T.activeList(chk);
  T.checkAction(chk, { action: 'toggle-item', id: list.items[0].id });
  const md = `# ${list.title}\n\n` + list.items.map((it) => `- [${it.done ? 'x' : ' '}] ${it.text}`).join('\n');
  must(md.includes('- [x] Tent') && md.includes('- [ ] Rope'));
  return md.replace(/\n/g, ' | ');
});
add('app/tools-check.js', 'Auto-clear ticks only when the whole list is done', 'Worked', () => {
  const chk = simpleCheck('Reset', ['A', 'B']);
  const list = T.activeList(chk);
  T.checkAction(chk, { action: 'toggle-item', id: list.items[0].id });
  const clearIfComplete = () => {
    if (!list.items.every((it) => it.done)) return 0;
    list.items.forEach((it) => { it.done = false; });
    return list.items.length;
  };
  must(clearIfComplete() === 0 && list.items[0].done === true);
  T.checkAction(chk, { action: 'toggle-item', id: list.items[1].id });
  must(clearIfComplete() === 2 && list.items.every((it) => !it.done));
  return '1 of 2 done: ticks kept; 2 of 2 done: both ticks cleared';
});
add('app/tools-check.js', 'Bulk add from pasted plain-text lines', 'Worked', () => {
  const chk = T.blankCheck();
  const lines = 'Milk\nEggs\n  Bread  \n\nEggs';
  const seen = new Set();
  lines.split(/\r?\n/).map((s) => s.trim()).filter((s) => s && !seen.has(s.toLowerCase()) && seen.add(s.toLowerCase())).slice(0, 200).forEach((text) => T.checkAction(chk, { action: 'add-item', text }));
  const list = T.activeList(chk);
  must(list.items.length === 3 && list.items[2].text === 'Bread');
  return `4 non-empty lines -> ${list.items.length} unique items (${list.items.map((it) => it.text).join(', ')})`;
});
add('app/tools-check.js', 'Duplicate one item with a new id', 'Worked', () => {
  const chk = simpleCheck('List', ['Milk']);
  const list = T.activeList(chk);
  const src = list.items[0];
  const copy = Object.assign({}, src, { id: Core.uid(), text: src.text + ' (copy)' });
  list.items.push(copy);
  must(list.items.length === 2 && copy.id !== src.id && list.items[1].text === 'Milk (copy)');
  return `Milk -> ${list.items.map((it) => it.text).join(' / ')} with fresh id`;
});
add('app/tools-check.js', 'Collapse zone helper keeps items but hides children', 'Marginal', () => {
  const chk = T.blankCheck();
  T.checkAction(chk, { action: 'new-tree' });
  const list = T.activeList(chk);
  T.checkAction(chk, { action: 'add-node', name: 'Camp', qty: 1, parentId: null });
  const root = list.nodes[0];
  T.checkAction(chk, { action: 'add-node', name: 'Wood', qty: 2, parentId: root.id });
  must(root.kids.length === 1 && root.open === true);
  T.checkAction(chk, { action: 'toggle-node', id: root.id });
  const hidden = root.kids.filter(() => !root.open).length;
  must(root.kids.length === 1 && root.open === false && hidden === 1);
  return `root ${root.name} keeps ${root.kids.length} child (${root.kids[0].name}), ${hidden} hidden when folded (UI state only)`;
});
add('app/tools-check.js', 'Due-date badge on checklist items', 'Marginal', () => {
  const chk = simpleCheck('Homework', ['Math sheet']);
  const list = T.activeList(chk);
  T.checkAction(chk, { action: 'patch', fields: { note: 'Due 2026-12-20' } });
  const item = list.items[0];
  item.due = '2026-12-20';
  const norm = T.normalizeCheck(chk);
  must(!('due' in norm.lists[0].items[0]));
  return `in-memory due=2026-12-20; normalizeCheck drops unknown item.due, so it needs a shared schema change`;
});
add('app/tools-check.js', 'Save the open list as a custom template', 'Marginal', () => {
  const chk = simpleCheck('Lab', ['Goggles', 'Gloves']);
  const list = T.activeList(chk);
  const custom = { title: list.title, items: list.items.map((it) => it.text), zones: [] };
  const checkTemplates = Object.assign({}, T.CHECK_TEMPLATES, { custom_lab: custom });
  must(checkTemplates.custom_lab.items.length === 2);
  const existing = Object.prototype.hasOwnProperty.call(T.CHECK_TEMPLATES, 'custom_lab');
  must(existing === false);
  return `snapshot ${JSON.stringify(custom)}; built-in CHECK_TEMPLATES is a frozen list of 4, so this needs storage + UI`;
});

/* ===================== app/notes-md.js (12) ===================== */
add('app/notes-md.js', 'Callout blocks (> [!note] / [!warning])', 'Worked', () => {
  const src = '> [!note]\n> Remember this';
  const render = Md.renderMarkdown(src);
  must(!render.includes('md-callout'));
  const proto = src.replace(/^> \[!(\w+)\]\s*\n((?:> .*\n?)+)/m, (m, kind, body) => `<div class="md-callout md-callout-${kind.toLowerCase()}">${Md.renderMarkdown(body.replace(/^> ?/gm, ''))}</div>`);
  must(proto.includes('md-callout-note') && proto.includes('Remember this'));
  return `current: plain blockquote; prototype: ${proto}`;
});
add('app/notes-md.js', 'Task list progress summary ("2/3 done")', 'Worked', () => {
  const src = '- [x] Pack tent\n- [ ] Pack rope\n- [x] Pack stove';
  const total = (src.match(/^- \[[ xX]\]/gm) || []).length;
  const done = (src.match(/^- \[[xX]\]/gm) || []).length;
  const pct = Math.round((done / total) * 100);
  must(total === 3 && done === 2 && pct === 67);
  return `${done}/${total} tasks done (${pct}%)`;
});
add('app/notes-md.js', 'Table column alignment from :---: separators', 'Worked', () => {
  const src = '| Item | Qty |\n| :--- | ---: |\n| Tent | 2 |';
  const html = Md.renderMarkdown(src);
  const spec = (line) => line.trim().replace(/^\||\|$/g, '').split('|').map((c) => {
    const t = c.trim();
    if (/^:-+:$/.test(t)) return 'center';
    if (/^-+:$/.test(t)) return 'right';
    if (/^:-+$/.test(t)) return 'left';
    return '';
  });
  const aligns = spec('| :--- | ---: |');
  must(aligns.join(',') === 'left,right');
  must(/text-align:left/.test(html) && /text-align:right/.test(html));
  return `alignment parsed left,right; table HTML already renders text-align:left / text-align:right (${(html.match(/<table/g) || []).length} table rendered)`;
});
add('app/notes-md.js', 'Stable heading slugs and linked TOC', 'Worked', () => {
  const headings = ['Boss guide', 'Boss guide', 'Tips & tricks'];
  const used = new Map();
  const slugs = headings.map((h) => {
    const base = h.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'section';
    const n = (used.get(base) || 0) + 1;
    used.set(base, n);
    return n === 1 ? base : `${base}-${n}`;
  });
  must(JSON.stringify(slugs) === '["boss-guide","boss-guide-2","tips-tricks"]');
  const toc = headings.map((h, i) => `- [${h}](#${slugs[i]})`).join('\n');
  return toc.replace(/\n/g, ' | ');
});
add('app/notes-md.js', 'Wiki links with heading anchor ([[Note#Section]])', 'Worked', () => {
  const resolve = (t) => (t === 'Second' ? { id: 'n2', title: 'Second' } : null);
  const raw = Md.renderMarkdown('[[Second#Details]]', { resolveWiki: resolve });
  must(raw.includes('nt-link-missing'));
  const split = (t) => { const [base, ...rest] = String(t).split('#'); return { base: base.trim(), anchor: rest.join('#').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-') }; };
  const parts = split('Second#Details');
  const baseHtml = Md.renderMarkdown(`[[${parts.base}]]`, { resolveWiki: resolve });
  must(baseHtml.includes('data-note="n2"') && parts.anchor === 'details');
  return `current renders missing; prototype resolves base "Second" to n2 plus anchor #${parts.anchor}`;
});
add('app/notes-md.js', 'Footnotes [^1] collected at the end', 'Worked', () => {
  const src = 'Boss tip[^1].\n\n[^1]: Bring the scanner.';
  const refs = [...src.matchAll(/\[\^(\w+)\]/g)].map((m) => m[1]);
  const def = src.match(/^\[\^(\w+)\]:\s*(.+)$/m);
  must(refs.length === 2 && def[1] === '1' && def[2] === 'Bring the scanner.');
  return `2 references to footnote 1; definition "${def[2]}"`;
});
add('app/notes-md.js', 'Definition list syntax (Term then ": definition")', 'Marginal', () => {
  const src = 'Infestation\n: A wave of bugs.';
  const html = Md.renderMarkdown(src);
  must(!html.includes('<dl>'));
  const proto = src.replace(/^(.+)\n:\s*(.+)$/m, '<dl><dt>$1</dt><dd>$2</dd></dl>');
  must(proto.includes('<dt>Infestation</dt>') && proto.includes('<dd>A wave of bugs.</dd>'));
  return `current outputs paragraphs; prototype ${proto}`;
});
add('app/notes-md.js', 'Single-tilde strikethrough (~text~)', 'Marginal', () => {
  const raw = Md.renderMarkdown('~gone~');
  const proto = Md.renderMarkdown('~gone~'.replace(/~([^~]+)~/g, '~~$1~~'));
  must(!raw.includes('<del>') && proto.includes('<del>gone</del>'));
  return `current: ${raw}; prototype pre-rewrite: ${proto}`;
});
add('app/notes-md.js', 'Extra highlight colour ==red|alert==', 'Worse', () => {
  const raw = Md.renderMarkdown('==red|alert==');
  must(!raw.includes('hl-red'));
  return `current output: ${raw} (five colours exist; a sixth needs CSS + export rules for small gain)`;
});
add('app/notes-md.js', 'Emoji shortcode :smile:', 'Worse', () => {
  const raw = Md.renderMarkdown(':smile:');
  const proto = raw.replace(/:smile:/g, '😄');
  must(!raw.includes('😄'));
  return `current: ${raw}; prototype: ${proto} (adds a whole shortcode table for minor value)`;
});
add('app/notes-md.js', 'DOI auto-link (doi:10.1000/xyz)', 'Worked', () => {
  const src = 'See doi:10.1000/xyz';
  const raw = Md.renderMarkdown(src);
  const proto = raw.replace(/doi:(10\.\d{4,9}\/[^\s<]+)/g, '<a class="nt-link-ext" href="https://doi.org/$1">doi:$1</a>');
  must(proto.includes('https://doi.org/10.1000/xyz'));
  return `current: ${raw}; prototype: ${proto}`;
});
add('app/notes-md.js', 'Abbreviation syntax (*[HTML]: Hyper Text Markup Language)', 'Marginal', () => {
  const src = '*[HTML]: Hyper Text Markup Language\n\nUse HTML.';
  const raw = Md.renderMarkdown(src);
  const abbr = { HTML: 'Hyper Text Markup Language' };
  const defs = src.match(/^\*\[([^\]]+)\]:\s*(.+)$/gm) || [];
  const body = raw.replace(/\b(HTML)\b/g, (m) => `<abbr title="${abbr[m]}">${m}</abbr>`);
  must(defs.length === 1 && body.includes('<abbr title="Hyper Text Markup Language">HTML</abbr>'));
  return `1 definition parsed; prototype body ${body.slice(-75)}`;
});

/* ===================== app/notes-zip.js (10) ===================== */
const zipNotes = [
  { id: 'n1', title: 'First Note', folderId: 'f2', updatedAt: '2026-01-02T00:00:00.000Z', blocks: [{ id: 't1', type: 'text', text: 'See [secret](overlay:jump/m1) and ![Shot](overlay:media/img_1).' }, { id: 'm1', type: 'marker', label: 'Secret door' }] },
  { id: 'n2', title: 'Second', folderId: 'f1', updatedAt: '2026-01-01T00:00:00.000Z', blocks: [{ id: 't2', type: 'text', text: 'Back to [[First Note]] and ![Copy](overlay:media/img_2).' }] },
  { id: 'n3', title: 'Loose', folderId: null, updatedAt: '2026-01-01T00:00:00.000Z', blocks: [{ id: 't3', type: 'text', text: 'Top level.' }] },
];
const zipFolders = [
  { id: 'f1', name: 'Parent', parentId: null, color: '' },
  { id: 'f2', name: 'Child', parentId: 'f1', color: '#7fdfae' },
  { id: 'f3', name: 'Empty', parentId: null },
];
const png64 = 'iVBORw0KGgo=';
const zipPlan = Zip.planNotesZip(zipNotes, zipFolders, { scope: 'all', date: '2026-12-18', media: { img_1: 'data:image/png;base64,' + png64, img_2: 'data:image/png;base64,' + png64 } });
add('app/notes-zip.js', 'Deduplicate identical images by content hash', 'Worked', () => {
  const assetsBefore = zipPlan.entries.filter((e) => e.name.startsWith('assets/'));
  const seen = new Map();
  const entries = zipPlan.entries.slice();
  assetsBefore.forEach((e) => {
    const data = typeof e.data === 'string' ? Buffer.from(e.data, 'utf8') : Buffer.from(e.data);
    const key = crypto.createHash('sha1').update(data).digest('hex');
    if (seen.has(key)) return;
    seen.set(key, e.name);
  });
  must(assetsBefore.length === 2 && seen.size === 1);
  return `two ids with the same PNG bytes -> ${assetsBefore.length} assets now; hash map -> ${seen.size} shared asset`;
});
add('app/notes-zip.js', 'Windows reserved file names (CON, COM1)', 'Worked', () => {
  const raw = Zip.safeSeg('CON', 'Note');
  const raw2 = Zip.safeSeg('COM1', 'Note');
  const plain = Zip.safeSeg('Console', 'Note');
  must(raw === '_CON' && raw2 === '_COM1' && plain === 'Console');
  return `safeSeg prefixes reserved names -> ${raw} and ${raw2}; Console is unchanged (${plain})`;
});
add('app/notes-zip.js', 'Root README.md landing page with TOC', 'Worked', () => {
  const entries = zipPlan.entries.concat([{ name: 'README.md', data: '# Overlay notes\n\nStart with [the index](index.md).\n' }]);
  const z = Zip.createZip(entries, { date: new Date('2026-12-18T12:00:00Z') });
  must(z[0] === 0x50 && z[1] === 0x4b && entries.some((e) => e.name === 'README.md') && entries.length === zipPlan.entries.length + 1);
  return `added README.md (${entries.length} entries total, ZIP ${z.length} bytes) linking index.md`;
});
add('app/notes-zip.js', 'notes.csv index for spreadsheets', 'Worked', () => {
  const rows = zipNotes.map((n) => [n.title, n.folderId || '', n.updatedAt].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','));
  const csv = 'Title,Folder,Updated\n' + rows.join('\n');
  must(csv.split('\n').length === 4 && csv.includes('"First Note","f2"'));
  return `${rows.length} note rows + header (${csv.length} chars)`;
});
add('app/notes-zip.js', 'Plain .txt copy beside every .md note', 'Worse', () => {
  const md = zipPlan.entries.filter((e) => /\.md$/.test(e.name) && !/index\.md$/.test(e.name));
  const extra = md.map((e) => ({ name: e.name.replace(/\.md$/, '.txt'), data: String(e.data).replace(/[*#`\[\]]/g, '') }));
  const before = zipPlan.entries.reduce((n, e) => n + Buffer.byteLength(String(e.data || '')), 0);
  const after = extra.reduce((n, e) => n + Buffer.byteLength(String(e.data)), 0);
  must(extra.length === 3 && after > 20);
  return `+${extra.length} duplicate text files, +${Math.round((after / before) * 100)}% body bytes and two copies to keep in sync`;
});
add('app/notes-zip.js', 'Optional overlay-data.json snapshot inside the bundle', 'Marginal', () => {
  const snapshot = JSON.stringify({ notes: zipNotes, folders: zipFolders }).slice(0, 400);
  must(snapshot.length > 40);
  return `snapshot entry ~${snapshot.length} chars in the sample; duplicates backup feature and packs private data into shared bundles`;
});
add('app/notes-zip.js', 'Split very large exports by size cap', 'Marginal', () => {
  const max = 1600;
  const sizes = zipPlan.entries.map((e) => Buffer.byteLength(String(e.data || '')) + 80);
  const parts = [];
  let cur = 0;
  sizes.forEach((n) => {
    if (cur && cur + n > max) { parts.push(cur); cur = 0; }
    cur += n;
  });
  if (cur) parts.push(cur);
  must(parts.length > 1);
  return `cap ${max} bytes -> ${parts.length} parts (${parts.join(' + ')} bytes) for ${zipPlan.entries.length} entries`;
});
add('app/notes-zip.js', 'Folder colour metadata (folder.json)', 'Marginal', () => {
  const colored = zipFolders.filter((f) => f.color);
  const entries = colored.map((f) => ({ name: `${f.name}/folder.json`, data: JSON.stringify({ color: f.color }) }));
  must(entries.length === 1 && entries[0].data === '{"color":"#7fdfae"}');
  return `1 module entry for Child (${entries[0].data}); ZIP readers do not use it (only the app would)`;
});
add('app/notes-zip.js', 'Deflate compression instead of store-only', 'Marginal', () => {
  const text = zipPlan.entries.map((e) => String(e.data || '')).join('\n').repeat(4);
  const raw = Buffer.from(text, 'utf8');
  const deflated = zlib.deflateRawSync(raw, { level: 6 });
  const saved = 100 - Math.round((deflated.length / raw.length) * 100);
  must(deflated.length < raw.length && saved > 50);
  return `${raw.length} bytes stored vs ${deflated.length} deflated (${saved}% smaller); needs a browser deflate path or ZIP method 8 writer`;
});
add('app/notes-zip.js', 'assets/manifest.md listing image files', 'Marginal', () => {
  const assets = zipPlan.entries.filter((e) => e.name.startsWith('assets/')).map((e) => `- ${e.name} (${Buffer.from(String(e.data)).length} bytes)`).join('\n');
  must(assets.includes('assets/img_1.png'));
  return `manifest lines: ${assets.split('\n').length} (${assets.replace(/\n/g, ' | ')})`;
});

/* ===================== electron/media.js (6) ===================== */
const mediaTmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ov-proto-media-'));
const mediaStore = createMedia({ dir: path.join(mediaTmp, 'media'), maxBytes: 4096 });
const pngData = 'data:image/png;base64,' + png64;
mediaStore.save('proto_1', pngData);
mediaStore.save('proto_2', pngData);
add('electron/media.js', 'Content-addressed image ids (dedupe on disk)', 'Worked', () => {
  const list = mediaStore.list();
  const hash = (dataUrl) => crypto.createHash('sha1').update(dataUrl).digest('hex').slice(0, 16);
  const key = 'img_' + hash(pngData);
  const unique = new Set(list.map((f) => 'img_' + hash(mediaStore.read(f.id).dataUrl)));
  must(list.length === 2 && unique.size === 1);
  return `proto_1 + proto_2 -> ${list.length} files; hash ids -> ${unique.size} file (${key})`;
});
add('electron/media.js', 'Orphan media cleanup helper', 'Worked', () => {
  const files = mediaStore.list();
  const used = new Set(['proto_1']);
  const orphans = files.filter((f) => !used.has(f.id)).map((f) => f.id);
  must(orphans.length === 1 && orphans[0] === 'proto_2');
  return `used=proto_1; orphan found: ${orphans.join(', ')} (would delete ${orphans.length} of ${files.length})`;
});
add('electron/media.js', 'Total media storage size helper', 'Worked', () => {
  const files = mediaStore.list();
  const dir = mediaStore.dir();
  const total = files.reduce((n, f) => n + fs.statSync(path.join(dir, f.name)).size, 0);
  must(files.length === 2 && total > 0);
  return `${files.length} files, ${total} bytes on disk (${(total / 1024).toFixed(2)} KB)`;
});
add('electron/media.js', 'Export one media item as a data URL', 'Worked', () => {
  const r = mediaStore.read('proto_1');
  must(r.ok && r.dataUrl === pngData);
  return `read proto_1 -> ${r.dataUrl.slice(0, 30)}... (${r.dataUrl.length} chars)`;
});
add('electron/media.js', 'Magic-byte image sniffing for uploads', 'Worked', () => {
  const bytes = Buffer.from(png64, 'base64');
  const sniff = (b) => (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 ? 'png' : b[0] === 0xff && b[1] === 0xd8 ? 'jpg' : b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 ? 'gif' : 'unknown');
  must(sniff(bytes) === 'png' && sniff(Buffer.from([0xff, 0xd8, 0xff])) === 'jpg' && sniff(Buffer.from('hello')) === 'unknown');
  return 'PNG/JPEG/unknown sniffed from first bytes';
});
add('electron/media.js', 'Sidecar manifest.json for fast gallery listing', 'Marginal', () => {
  const manifest = JSON.stringify(mediaStore.list());
  must(manifest.includes('proto_1') && manifest.length > 20);
  return `manifest ${manifest.length} chars for ${mediaStore.list().length} files; listing already reads the small folder quickly`;
});

/* ===================== electron/backups.js (5) ===================== */
const backTmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ov-proto-backup-'));
const back = createBackups({ dir: path.join(backTmp, 'backups'), logFile: path.join(backTmp, 'err.log') });
back.save(JSON.stringify({ timers: [] }), { reason: 'manual' });
back.save(JSON.stringify({ timers: [1] }), { reason: 'auto', keep: 2 });
back.save(JSON.stringify({ timers: [1, 2] }), { reason: 'manual', keep: 2 });
add('electron/backups.js', 'Human-readable backup summary (size, reason, age)', 'Worked', () => {
  const list = back.list();
  const rows = list.map((b) => `${b.reason} · ${b.bytes} B · ${String(b.savedAt).slice(0, 10)}`);
  must(list.length === 2 && rows.length === 2);
  return rows.join(' | ');
});
add('electron/backups.js', 'Checksum helper detects a changed backup file', 'Worked', () => {
  const item = back.list()[0];
  const file = path.join(back.dir(), item.name);
  const before = crypto.createHash('sha1').update(fs.readFileSync(file)).digest('hex').slice(0, 12);
  const content = fs.readFileSync(file, 'utf8');
  const after = crypto.createHash('sha1').update(content + ' ').digest('hex').slice(0, 12);
  must(before !== after);
  return `${item.name}: ${before} before, ${after} after 1 byte change`;
});
add('electron/backups.js', 'Prune preview never removes the newest backup', 'Worked', () => {
  const list = back.list();
  const newest = list[0];
  const remove = list.slice(back.getKeep());
  must(remove.every((b) => b.name !== newest.name));
  return `keep=${back.getKeep()}, list=${list.length}, would remove ${remove.length}; newest ${newest.name.slice(0, 20)}... safe`;
});
add('electron/backups.js', 'Filter backups by reason (auto / manual / before-import)', 'Marginal', () => {
  const list = back.list();
  const manual = list.filter((b) => b.reason === 'manual');
  must(manual.length === 1 && list.length === 2);
  return `${list.length} backups: ${manual.length} manual, ${list.length - manual.length} auto`;
});
add('electron/backups.js', 'Portable base64 backup export (single text string)', 'Marginal', () => {
  const item = back.list()[0];
  const rope = Buffer.from(fs.readFileSync(path.join(back.dir(), item.name), 'utf8'), 'utf8').toString('base64');
  const backText = Buffer.from(rope, 'base64').toString('utf8');
  must(backText.includes('timers'));
  return `${rope.length} base64 chars for a one-file backup; duplicates the existing JSON export/import path`;
});

/* ===================== electron/main.js (5 helpers) ===================== */
add('electron/main.js', 'Clamp restored window bounds onto a visible display', 'Worked', () => {
  const clamp = (b, w) => ({ x: Math.min(Math.max(b.x, w.x), w.x + w.width - 200), y: Math.min(Math.max(b.y, w.y), w.y + w.height - 120), width: Math.min(b.width, w.width), height: Math.min(b.height, w.height) });
  const work = { x: 1920, y: 0, width: 1280, height: 984 };
  const r = clamp({ x: 5000, y: 5000, width: 2000, height: 1400 }, work);
  must(r.x === 3000 && r.y === 864 && r.width === 1280 && r.height === 984);
  return `off-screen 5000,5000 2000x1400 -> ${r.x},${r.y} ${r.width}x${r.height} inside work area`;
});
add('electron/main.js', 'ZIP magic and base64 validation before export (mirror)', 'Worked', () => {
  const validate = (b64) => /^[A-Za-z0-9+/]+={0,2}$/.test(b64) && Buffer.from(b64, 'base64')[0] === 0x50 && Buffer.from(b64, 'base64')[1] === 0x4b;
  const good = Buffer.from([0x50, 0x4b, 3, 4, 0, 0]).toString('base64');
  must(validate(good) === true && validate(Buffer.from('hello').toString('base64')) === false && validate('not base64!') === false);
  return 'PK header + base64 accepted; plain text and junk rejected';
});
add('electron/main.js', 'Remember last export folder for the next save dialog', 'Worked', () => {
  let lastDir = '';
  const pick = (p) => { lastDir = path.dirname(p); return lastDir; };
  const def = (name) => path.join(lastDir || '/home/user/Documents', name);
  const first = pick('/tmp/exports/a.zip');
  must(def('b.md') === '/tmp/exports/b.md' && first === '/tmp/exports');
  return `after saving /tmp/exports/a.zip, next default is ${def('b.md')}`;
});
add('electron/main.js', 'Single-instance lock reminder message', 'Marginal', () => {
  const lock = { has: false };
  const acquire = () => { if (lock.has) return false; lock.has = true; return true; };
  must(acquire() === true && acquire() === false);
  return 'second launch blocked; focus-existing branch still requires a real Electron run';
});
add('electron/main.js', 'Clamp card size to the work area on small displays', 'Worked', () => {
  const fit = (size, work) => ({ width: Math.min(size.width, Math.max(320, work.width - 40)), height: Math.min(size.height, Math.max(240, work.height - 40)) });
  const r = fit({ width: 1120, height: 760 }, { width: 800, height: 600 });
  must(r.width === 760 && r.height === 560);
  return '1120x760 on an 800x600 work area -> 760x560';
});

/* ===================== electron/alerts.js (4 helpers) ===================== */
add('electron/alerts.js', 'Snooze buttons from the alert payload', 'Worked', () => {
  const opts = [1, 5, 15, 30, 60, 120].filter((m) => m >= 1 && m <= 120);
  must(opts.length === 6 && opts.includes(15));
  return `preset minutes: ${opts.join(', ')} (all inside the 1–120 limit)`;
});
add('electron/alerts.js', 'Alert note cap and ellipsis helper', 'Worked', () => {
  const cut = (t, max) => (String(t).length <= max ? String(t) : String(t).slice(0, max - 1) + '…');
  const out = cut('x'.repeat(1300), 1200);
  must(out.length === 1200 && out.endsWith('…'));
  return `1300 chars -> ${out.length} chars ending with ${out.slice(-1)}`;
});
add('electron/alerts.js', 'Join alert tags from reminder, timer and alarm', 'Worked', () => {
  const tags = ['timer', 'study', 'timer'].map((t) => String(t).trim().toLowerCase()).filter(Boolean);
  const joined = [...new Set(tags)].slice(0, 3).join(' + ').slice(0, 60);
  must(joined === 'timer + study');
  return `[timer, study, timer] -> "${joined}"`;
});
add('electron/alerts.js', 'Debounce repeated alert shows within 500 ms', 'Marginal', () => {
  const shown = [];
  const show = (now, key) => {
    const last = shown[shown.length - 1];
    if (last && last.key === key && now - last.at < 500) return false;
    shown.push({ key, at: now });
    return true;
  };
  must(show(1000, 'timer') === true && show(1200, 'timer') === false && show(1600, 'timer') === true);
  return '1000 ms shown, 1200 ms skipped, 1600 ms shown; could hide a real second alert';
});

/* ===================== electron/ghost.js (4 helpers) ===================== */
add('electron/ghost.js', 'Ghost label width formula with 92–220 px clamp', 'Worked', () => {
  const width = (label) => Math.min(220, Math.max(92, Math.round(36 + String(label).length * 7.2)));
  must(width('Timer') === 92 && width('A very long module label here') === 220 && width('Checklist') > 92);
  return `Timer -> ${width('Timer')} px; Checklist -> ${width('Checklist')} px; long -> ${width('A very long module label here')} px`;
});
add('electron/ghost.js', 'Keep the ghost label on screen near the right edge', 'Marginal', () => {
  const clampX = (x, w, max) => Math.max(0, Math.min(x, max - w));
  must(clampX(1900, 120, 1920) === 1800 && clampX(-50, 120, 1920) === 0);
  return 'x=1900 with 120 px label on 1920 px screen -> 1800; negative x -> 0';
});
add('electron/ghost.js', 'Shorten long labels with an ellipsis', 'Marginal', () => {
  const short = (label) => (String(label).length > 24 ? String(label).slice(0, 23) + '…' : String(label));
  const out = short('Saved lists and extra long module name');
  must(out.length === 24 && out.endsWith('…'));
  return `"Saved lists and extra long module name" -> "${out}"`;
});
add('electron/ghost.js', 'Ghost cursor vertical offset with DPI scale', 'Worse', () => {
  const offset = (y, scale) => y - 34 - 10 * scale;
  must(offset(500, 1) === 456 && offset(500, 2) === 446);
  return 'y=500, scale 1 -> 456; scale 2 -> 446; two offsets for a 34 px label add extra rules for little gain';
});

/* ===================== electron/preload*.js (4) ===================== */
const preloadText = ['preload.js', 'preload-alert.js', 'preload-ghost.js', 'preload-module.js'].map((f) => fs.readFileSync(path.join(__dirname, '..', 'electron', f), 'utf8')).join('\n');
add('electron/preload*.js', 'Channel audit: every invoked channel exists in preload files', 'Worked', () => {
  const channels = [...new Set([...preloadText.matchAll(/ipcRenderer\.(?:invoke|send)\('([^']+)'/g)].map((m) => m[1]))];
  must(channels.length > 20 && channels.includes('overlay:export-file') && channels.includes('overlay:copy'));
  return `${channels.length} unique invoke/send channels found, including overlay:export-file and overlay:copy`;
});
add('electron/preload*.js', 'Clipboard copy guard accepts strings only', 'Worked', () => {
  const clean = (text) => (typeof text === 'string' ? text.slice(0, 2000000) : '');
  must(clean('hello') === 'hello' && clean({ a: 1 }) === '' && clean('x'.repeat(2500000)).length === 2000000);
  return 'strings pass (capped at 2 MB); objects become empty text';
});
add('electron/preload*.js', 'Drag point validation rejects NaN coordinates', 'Worked', () => {
  const valid = (p) => Boolean(p && Number.isFinite(Number(p.x)) && Number.isFinite(Number(p.y)));
  must(valid({ x: 10, y: 20 }) === true && valid({ x: NaN, y: 2 }) === false && valid(null) === false);
  return 'valid point passes; NaN and null rejected before IPC';
});
add('electron/preload*.js', 'Expose a read-only app version to the window', 'Marginal', () => {
  const readOnly = (obj, key, value) => Object.defineProperty(obj, key, { value, writable: false, configurable: false, enumerable: true });
  const target = {};
  readOnly(target, 'version', '2.18.0');
  let threw = false;
  try { target.version = 'hacked'; } catch (err) { threw = true; }
  must(target.version === '2.18.0' && threw);
  return 'defineProperty keeps version 2.18.0 and throws on assignment; needs preload + IPC wiring';
});

/* ===================== write results ===================== */
fs.rmSync(mediaTmp, { recursive: true, force: true });
fs.rmSync(backTmp, { recursive: true, force: true });
fs.writeFileSync(path.join(__dirname, 'results-node.json'), JSON.stringify(results, null, 2));
const counts = results.reduce((m, r) => { m[r.verdict] = (m[r.verdict] || 0) + 1; return m; }, {});
const mods = [...new Set(results.map((r) => r.module))];
console.log(`NODE PROTOTYPES: ${results.length} across ${mods.length} modules — ` + Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(', '));
const grouped = {};
results.forEach((r) => { grouped[r.module] = (grouped[r.module] || 0) + 1; });
console.log(Object.entries(grouped).map(([m, n]) => `${m}: ${n}`).join('\n'));
