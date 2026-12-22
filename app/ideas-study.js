'use strict';

/* Overlay 2.23 Good/Great ideas add-on: Study tab.
   Implements the 10 Study ideas and the 7 qualifying lab modules (typing speed
   test, date calculator, priority matrix, quadratic solver, bionic reading
   converter, text diff checker, readability scorer) from the 2.23 prototype
   round. Loaded after app.js; adds UI without editing overhaul-core.js or
   overhaul-ui.js. Side data lives in localStorage under overlay_ideas_v1_study_*.
   ELECTRON NEEDS: none. */

(function () {
  const OI = typeof window !== 'undefined' ? window.OverlayIdeasKit : null;
  const API = {};

  /* =====================================================================
     Pure helpers (tested in Node)
     ===================================================================== */

  function collapse(text, max) {
    return String(text == null ? '' : text).replace(/\s+/g, ' ').trim().slice(0, max || 100000);
  }

  /* ---------- CSV flashcards ---------- */

  function parseCsvRowsRaw(text) {
    const src = String(text == null ? '' : text).replace(/^\uFEFF/, '');
    const rows = [];
    let cells = [];
    let field = '';
    let inQuotes = false;
    let raw = '';
    const pushRow = () => {
      cells.push(field);
      if (raw.trim() !== '' || cells.some((c) => c.trim() !== '')) rows.push({ raw, cells });
      cells = [];
      field = '';
      raw = '';
    };
    for (let i = 0; i < src.length; i += 1) {
      const ch = src[i];
      if (inQuotes) {
        raw += ch;
        if (ch === '"') {
          if (src[i + 1] === '"') {
            field += '"';
            raw += '"';
            i += 1;
          } else {
            inQuotes = false;
          }
        } else {
          field += ch;
        }
        continue;
      }
      if (ch === '"' && field === '') {
        inQuotes = true;
        raw += ch;
        continue;
      }
      if (ch === ',') {
        cells.push(field);
        field = '';
        raw += ch;
        continue;
      }
      if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && src[i + 1] === '\n') i += 1;
        pushRow();
        continue;
      }
      field += ch;
      raw += ch;
    }
    if (raw !== '' || field !== '' || cells.length) pushRow();
    return rows;
  }

  function csvFlashcards(text) {
    const rows = parseCsvRowsRaw(text);
    const cards = [];
    const skipped = [];
    rows.forEach((row) => {
      const raw = row.raw;
      const cells = row.cells.map((c) => String(c == null ? '' : c).trim());
      const firstPipe = raw.indexOf('|');
      const firstComma = raw.indexOf(',');
      const pipeMode = !raw.trim().startsWith('"') && firstPipe >= 0 && (firstComma === -1 || firstPipe < firstComma);
      let front = '';
      let back = '';
      if (pipeMode) {
        const parts = raw.split('|').map((s) => s.trim());
        if (parts.length >= 2 && parts[0] && parts[1]) {
          front = parts[0];
          back = parts.slice(1).join(' | ');
        }
      } else {
        if (!cards.length && cells.length >= 2 && /^front$/i.test(cells[0]) && /^(back|answer)$/i.test(cells[1])) return;
        if (cells.length >= 2 && cells[0] && cells[1]) {
          front = cells[0];
          back = cells.slice(1).filter(Boolean).join(' / ');
        } else if (cells.length === 1 && cells[0]) {
          skipped.push(collapse(cells[0], 80));
          return;
        }
      }
      if (front && back) {
        cards.push({ front: collapse(front, 200), back: collapse(back, 400) });
      } else {
        const label = collapse(front || back || cells.join(' ') || raw, 80);
        if (label) skipped.push(label);
      }
    });
    return { cards: cards.slice(0, 300), skipped: skipped.slice(0, 80) };
  }

  function deckSafe(text) {
    return String(text == null ? '' : text).replace(/\|/g, '/').replace(/\s+/g, ' ').trim();
  }

  function cardsToDeckText(cards) {
    return (Array.isArray(cards) ? cards : [])
      .filter((c) => c && c.front && c.back)
      .map((c) => `${deckSafe(c.front)} | ${deckSafe(c.back)}`)
      .join('\n');
  }

  function flashcardMarkdown(cards) {
    return (Array.isArray(cards) ? cards : [])
      .filter((c) => c && c.front && c.back)
      .map((c) => `- **${collapse(c.front, 200)}** — ${collapse(c.back, 400)}`)
      .join('\n');
  }

  /* ---------- Deck order: reverse and repeatable shuffle ---------- */

  function hashSeed(text) {
    const s = String(text == null ? '' : text);
    let h = 2166136261 >>> 0;
    for (let i = 0; i < s.length; i += 1) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

  function seededShuffle(list, seed) {
    const arr = (Array.isArray(list) ? list : []).slice();
    let state = typeof seed === 'number' && Number.isFinite(seed) ? seed >>> 0 : hashSeed(seed);
    const next = () => {
      state = (state + 0x6d2b79f5) | 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(next() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function orderCards(cards, opts) {
    const o = opts || {};
    const source = (Array.isArray(cards) ? cards : []).filter((c) => c && typeof c.front === 'string' && typeof c.back === 'string');
    let out = source.map((c) => (o.reverse ? { front: c.back, back: c.front } : { front: c.front, back: c.back }));
    if (o.shuffle) {
      const seed = `${String(o.seed == null || o.seed === '' ? 'study' : o.seed)}|${String(o.text == null ? '' : o.text)}`;
      out = seededShuffle(out, seed);
    }
    return out;
  }

  function toolMatches(query, name, summary) {
    const q = String(query == null ? '' : query).trim().toLowerCase();
    if (!q) return true;
    return `${String(name || '')} ${String(summary || '')}`.toLowerCase().includes(q);
  }

  /* ---------- Study time log: stopwatch import and daily goal ---------- */

  function parseLogMinutes(text) {
    let total = 0;
    let count = 0;
    let bad = 0;
    String(text == null ? '' : text).split(/\r?\n/).forEach((line) => {
      const s = line.trim();
      if (!s) return;
      const parts = s.split('|');
      if (parts.length < 2 || !parts[0].trim()) {
        bad += 1;
        return;
      }
      const mins = Number(parts[1].split('|')[0].trim());
      if (!Number.isFinite(mins) || mins <= 0) {
        bad += 1;
        return;
      }
      total += mins;
      count += 1;
    });
    return { total: Math.round(total * 100) / 100, count, bad };
  }

  function importStopwatchLines(sessions, runs, importedIds, defaultSubject, maxLines) {
    const seen = importedIds instanceof Set ? importedIds : new Set(Array.isArray(importedIds) ? importedIds : []);
    const metaMap = runs && typeof runs === 'object' ? runs : {};
    const limit = Math.max(1, Math.min(200, Math.floor(Number(maxLines) || 100)));
    const fallback = deckSafe(defaultSubject || '').slice(0, 40) || 'Stopwatch';
    const out = { lines: [], ids: [], imported: 0, skipped: 0, minutes: 0 };
    (Array.isArray(sessions) ? sessions : []).forEach((session) => {
      if (!session || typeof session !== 'object') return;
      const total = Number(session.total);
      if (!Number.isFinite(total) || total <= 0) return;
      const key = session.id ? String(session.id) : `${session.endedAt || ''}@${total}`;
      if (seen.has(key)) {
        out.skipped += 1;
        return;
      }
      if (out.lines.length >= limit) return;
      const meta = metaMap[session.id] || {};
      const named = deckSafe(meta.name || meta.subject || meta.noteTitle || '').slice(0, 40);
      const subject = (named || fallback).slice(0, 40) || 'Stopwatch';
      const mins = Math.max(1, Math.round(total / 60000));
      out.lines.push(`${subject} | ${mins}`);
      out.ids.push(key);
      out.imported += 1;
      out.minutes += mins;
      seen.add(key);
    });
    return out;
  }

  function studyGoalProgress(totalMinutes, goalMinutes) {
    const total = Math.max(0, Math.round(Number(totalMinutes) || 0));
    const goal = Math.max(0, Math.round(Number(goalMinutes) || 0));
    if (!goal) {
      return { ok: false, total, goal: 0, pct: 0, rawPct: 0, left: 0, over: 0, done: false, label: `${total} min logged · daily goal off` };
    }
    const rawPct = Math.round((total / goal) * 100);
    const pct = Math.max(0, Math.min(100, rawPct));
    const left = Math.max(0, goal - total);
    const over = Math.max(0, total - goal);
    const done = total >= goal;
    return {
      ok: true,
      total,
      goal,
      pct,
      rawPct,
      left,
      over,
      done,
      label: done ? `${total} of ${goal} min (${rawPct}%) · daily goal met` : `${total} of ${goal} min (${rawPct}%) · ${left} min left`,
    };
  }

  /* ---------- Ambient noise sleep timer ---------- */

  function sleepLeft(until, now) {
    const end = Number(until) || 0;
    const base = now === undefined ? Date.now() : Number(now);
    const ms = Math.max(0, end - base);
    const secs = Math.ceil(ms / 1000);
    const text = `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;
    return { ms, secs, text, done: ms <= 0 };
  }

  function sleepLabel(until, now) {
    const left = sleepLeft(until, now);
    return left.done ? 'Sleep timer ended' : `Stops in ${left.text}`;
  }

  const SLEEP_CHOICES = [[0, 'Off'], [5, '5 min'], [15, '15 min'], [30, '30 min'], [45, '45 min'], [60, '60 min']];

  /* ---------- Tool 1: typing speed test ---------- */

  function typingScore(target, typed, seconds) {
    const t = String(target == null ? '' : target).slice(0, 20000);
    const y = String(typed == null ? '' : typed).slice(0, 20000);
    if (!t.trim()) return { ok: false, headline: 'Add a text to type', rows: [], note: 'Paste a short paragraph into the first box.' };
    if (!y.trim()) return { ok: false, headline: 'Type the text first', rows: [], note: 'Words per minute starts at 0 until you type something.' };
    const raw = Number(seconds);
    if (!Number.isFinite(raw) || raw <= 0) return { ok: false, headline: 'Time must be more than 0 seconds', rows: [], note: 'Use the stopwatch, then enter its seconds here.' };
    const secs = Math.min(3600, Math.max(1, raw));
    const typedWords = y.trim().split(/\s+/).filter(Boolean).length;
    const targetWords = t.trim().split(/\s+/).filter(Boolean).length;
    const wpm = Math.round(typedWords / (secs / 60));
    const maxLen = Math.max(t.length, y.length);
    let matches = 0;
    for (let i = 0; i < maxLen; i += 1) {
      if (t[i] === y[i]) matches += 1;
    }
    const errors = maxLen - matches;
    const accuracy = maxLen ? Math.max(0, Math.round((matches / maxLen) * 100)) : 0;
    return {
      ok: true,
      wpm,
      accuracy,
      errors,
      typedWords,
      targetWords,
      seconds: secs,
      headline: `${wpm} WPM · ${accuracy}% accuracy · ${errors} error${errors === 1 ? '' : 's'}`,
      rows: [
        ['Words per minute', String(wpm)],
        ['Accuracy', `${accuracy}%`],
        ['Errors', `${errors} character${errors === 1 ? '' : 's'} wrong or missing`],
        ['Typed words', `${typedWords} of ${targetWords} target words`],
        ['Time', `${Math.round(secs * 10) / 10} s`],
      ],
      note: 'WPM counts typed words over the time. Accuracy compares characters by position, so one missing letter shifts every letter after it.',
    };
  }

  /* ---------- Tool 2: date calculator ---------- */

  const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const DAY_MS = 86400000;

  function parseIsoDayUtc(text) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(text == null ? '' : text).trim());
    if (!m) return null;
    const y = Number(m[1]);
    const mo = Number(m[2]);
    const d = Number(m[3]);
    if (y < 1900 || y > 2200 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    const ms = Date.UTC(y, mo - 1, d);
    const dt = new Date(ms);
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
    return ms;
  }

  function utcIso(ms) {
    return new Date(ms).toISOString().slice(0, 10);
  }

  function weekdayName(ms) {
    return WEEKDAYS_SHORT[new Date(ms).getUTCDay()];
  }

  function weekdaysBetween(a, b) {
    let count = 0;
    const step = b >= a ? 1 : -1;
    for (let t = a + step * DAY_MS; step > 0 ? t <= b : t >= b; t += step * DAY_MS) {
      const day = new Date(t).getUTCDay();
      if (day !== 0 && day !== 6) count += step;
    }
    return count;
  }

  function dateCalc(startText, endText, addDays) {
    const start = parseIsoDayUtc(startText);
    if (start === null) {
      return { ok: false, headline: 'Start date needs YYYY-MM-DD', rows: [], note: 'Use a real date from 1900 to 2200, for example 2026-12-21.', days: null, weekdays: null };
    }
    const end = parseIsoDayUtc(endText);
    const addRaw = Number(addDays);
    const add = Number.isFinite(addRaw) ? Math.min(36500, Math.max(-36500, Math.trunc(addRaw))) : 0;
    const addMs = start + add * DAY_MS;
    const sign = add >= 0 ? '+' : '';
    const addWord = `${sign}${add} ${Math.abs(add) === 1 ? 'day' : 'days'}`;
    const rows = [['Start', `${weekdayName(start)} ${utcIso(start)}`]];
    let headline;
    let days = null;
    let weekdays = null;
    if (end === null) {
      headline = `Start ${weekdayName(start)} ${utcIso(start)} · ${addWord} = ${utcIso(addMs)} (${weekdayName(addMs)})`;
      rows.push(['End', 'not a valid date']);
    } else {
      days = Math.round((end - start) / DAY_MS);
      weekdays = weekdaysBetween(start, end);
      const weeks = Math.round((days / 7) * 10) / 10;
      headline = `${days} day${Math.abs(days) === 1 ? '' : 's'} between · ${weekdays} weekday${Math.abs(weekdays) === 1 ? '' : 's'} · ${addWord} = ${utcIso(addMs)} (${weekdayName(addMs)})`;
      rows.push(['End', `${weekdayName(end)} ${utcIso(end)}`]);
      rows.push(['Days between', `${days}${days < 0 ? ' (end is before start)' : ''}`]);
      rows.push(['Weeks', String(weeks)]);
      rows.push(['Weekdays (Mon–Fri)', `${weekdays}${days < 0 ? ' (negative)' : ''}`]);
    }
    rows.push([addWord, `${utcIso(addMs)} (${weekdayName(addMs)})`]);
    return {
      ok: true,
      days,
      weekdays,
      addMs,
      headline,
      rows,
      note: 'Weekdays count Monday to Friday after the start date up to the end date. Dates use UTC, so daylight saving never shifts a day; leap years use the real calendar.'
        + (end === null ? ' The end date is not valid, so the between counts are skipped.' : ''),
    };
  }

  /* ---------- Tool 3: priority matrix ---------- */

  const PRIORITY_NAMES = ['Do first', 'Schedule', 'Delegate', 'Drop'];
  const PRIORITY_HINTS = ['Urgent + important', 'Important, not urgent', 'Urgent, not important', 'Neither'];

  function priorityFlag(text) {
    const t = String(text == null ? '' : text).trim();
    if (/^(y|yes|1|true|urgent|important|u|i)$/i.test(t)) return true;
    if (/^(n|no|0|false|-)$/i.test(t)) return false;
    return null;
  }

  function priorityMatrix(rowsText) {
    const lines = String(rowsText == null ? '' : rowsText).split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    const extra = Math.max(0, lines.length - 200);
    const buckets = [[], [], [], []];
    let bad = 0;
    lines.slice(0, 200).forEach((line) => {
      const parts = line.split('|').map((s) => s.trim());
      if (parts.length < 3 || !parts[0]) {
        bad += 1;
        return;
      }
      const urgent = priorityFlag(parts[1]);
      const important = priorityFlag(parts[2]);
      if (urgent === null || important === null) {
        bad += 1;
        return;
      }
      const idx = urgent && important ? 0 : !urgent && important ? 1 : urgent && !important ? 2 : 3;
      buckets[idx].push(parts[0]);
    });
    bad += extra;
    const total = buckets.reduce((sum, b) => sum + b.length, 0);
    if (!total) {
      return {
        ok: false,
        total: 0,
        buckets,
        rows: [],
        markdown: '',
        headline: 'No valid tasks',
        note: 'Use "Task | urgent? | important?" with yes or no, for example "Submit lab report | yes | yes".',
        bad,
      };
    }
    const rows = buckets.map((b, i) => [`${PRIORITY_NAMES[i]} (${PRIORITY_HINTS[i]})`, b.length ? b.join(' · ') : '—']);
    if (bad) rows.push(['Skipped', `${bad} bad line${bad === 1 ? '' : 's'}`]);
    rows.push(['Total', `${total} task${total === 1 ? '' : 's'}`]);
    const markdown = buckets
      .map((b, i) => `## ${PRIORITY_NAMES[i]}\n${b.length ? b.map((t) => `- [ ] ${t}`).join('\n') : '- (none)'}`)
      .join('\n\n');
    return {
      ok: true,
      total,
      buckets,
      rows,
      markdown,
      headline: `${total} task${total === 1 ? '' : 's'} · ${PRIORITY_NAMES.map((n, i) => `${n} ${buckets[i].length}`).join(' · ')}`,
      note: 'Urgent means it needs doing today; important means it moves a goal forward. The "Do first" list is ready to paste into a checklist.'
        + (bad ? ` ${bad} line${bad === 1 ? '' : 's'} skipped.` : ''),
      bad,
    };
  }

  /* ---------- Tool 4: quadratic solver ---------- */

  function quadNum(value) {
    if (value === '' || value == null) return NaN;
    const n = Number(value);
    return Number.isFinite(n) ? n : NaN;
  }

  function r4(value) {
    return String(Math.round(value * 10000) / 10000);
  }

  function solveQuadratic(aRaw, bRaw, cRaw) {
    const a = quadNum(aRaw);
    const b = quadNum(bRaw);
    const c = quadNum(cRaw);
    if ([a, b, c].some((v) => Number.isNaN(v))) {
      return { ok: false, kind: 'invalid', headline: 'Enter numbers for a, b and c', rows: [], steps: '', note: 'Example: a = 1, b = -3, c = 2 gives x = 1 and x = 2.' };
    }
    if (Math.abs(a) > 1e12 || Math.abs(b) > 1e12 || Math.abs(c) > 1e12) {
      return { ok: false, kind: 'invalid', headline: 'Numbers are too large', rows: [], steps: '', note: 'Keep a, b and c under 1,000,000,000,000.' };
    }
    if (a === 0) {
      if (b === 0) {
        return {
          ok: true,
          kind: c === 0 ? 'all' : 'none',
          headline: c === 0 ? 'Every x works' : 'No solution',
          rows: [['Equation', `0·x + ${r4(c)} = 0`]],
          steps: '',
          note: 'a and b are both 0, so this is not a quadratic and there is no single root to find.',
        };
      }
      const lin = -c / b;
      return {
        ok: true,
        kind: 'linear',
        headline: `Not quadratic (a = 0) · linear root x = ${r4(lin)}`,
        rows: [['Equation', `${r4(b)}x + ${r4(c)} = 0`], ['Root', `x = ${r4(lin)}`]],
        steps: `a = 0, so the equation is linear\n${r4(b)}x + ${r4(c)} = 0\nx = -c / b = ${r4(lin)}`,
        note: 'a = 0 turns the curve into a straight line, so the quadratic formula cannot run.',
      };
    }
    const disc = b * b - 4 * a * c;
    const h = -b / (2 * a);
    const k = a * h * h + b * h + c;
    const rows = [
      ['Discriminant (Δ)', r4(disc)],
      ['Vertex', `(${r4(h)}, ${r4(k)})`],
      ['Axis of symmetry', `x = ${r4(h)}`],
    ];
    const steps = [
      `a = ${r4(a)}, b = ${r4(b)}, c = ${r4(c)}`,
      `Δ = b² − 4ac = ${r4(b)}² − 4·${r4(a)}·${r4(c)} = ${r4(disc)}`,
    ];
    let headline;
    let kind;
    let roots = null;
    if (disc > 0) {
      const s = Math.sqrt(disc);
      roots = [(-b - s) / (2 * a), (-b + s) / (2 * a)].sort((x, y) => x - y);
      rows.unshift(['Root 1', `x = ${r4(roots[0])}`], ['Root 2', `x = ${r4(roots[1])}`]);
      steps.push(`x = (-b ± √Δ) / 2a = (${r4(-b)} ± ${r4(s)}) / ${r4(2 * a)}`, `x₁ = ${r4(roots[0])}, x₂ = ${r4(roots[1])}`);
      headline = `Two real roots: x = ${r4(roots[0])} and x = ${r4(roots[1])}`;
      kind = 'two';
    } else if (disc === 0) {
      const root = -b / (2 * a);
      roots = [root];
      rows.unshift(['Repeated root', `x = ${r4(root)}`]);
      steps.push(`Δ = 0, so there is one repeated root: x = -b / 2a = ${r4(root)}`);
      headline = `One repeated root: x = ${r4(root)}`;
      kind = 'one';
    } else {
      const re = h;
      const im = Math.sqrt(-disc) / (2 * Math.abs(a));
      rows.unshift(['Complex roots', `x = ${r4(re)} ± ${r4(im)}i`]);
      steps.push(`Δ < 0, so the roots are complex: x = ${r4(re)} ± ${r4(im)}i`);
      headline = `Two complex roots: x = ${r4(re)} ± ${r4(im)}i`;
      kind = 'complex';
    }
    steps.push(`Vertex: x = -b / 2a = ${r4(h)}, y = ${r4(k)}`);
    return {
      ok: true,
      kind,
      headline,
      rows,
      steps: steps.join('\n'),
      disc,
      vertex: { x: h, y: k },
      roots,
      note: 'Results are rounded to 4 decimals. When Δ < 0 the roots come as a real part plus or minus an imaginary part i.'
        + (disc === 0 ? ' Δ = 0 means the curve touches the x-axis once.' : ''),
    };
  }

  /* ---------- Tool 5: bionic reading converter ---------- */

  function bionicConvert(text) {
    const raw = String(text == null ? '' : text);
    const src = raw.slice(0, 20000);
    if (!src.trim()) return { ok: false, out: '', changed: 0, short: 0, words: 0, cut: false, headline: 'Paste some text first', rows: [], note: 'Bionic reading bolds the first part of each word.' };
    let changed = 0;
    let short = 0;
    let words = 0;
    const out = src.split(/([A-Za-z]+(?:['’][A-Za-z]+)?)/).map((part) => {
      if (!/^[A-Za-z]/.test(part)) return part;
      words += 1;
      const letters = part.replace(/[^A-Za-z]/g, '').length;
      if (letters <= 2) {
        short += 1;
        return part;
      }
      const n = Math.max(1, Math.round(letters * 0.4));
      changed += 1;
      return `**${part.slice(0, n)}**${part.slice(n)}`;
    }).join('');
    if (!words) return { ok: false, out: '', changed: 0, short: 0, words: 0, cut: false, headline: 'No words found', rows: [], note: 'Add text with letters to bold.' };
    return {
      ok: true,
      out,
      changed,
      short,
      words,
      cut: raw.length > 20000,
      headline: `${changed} of ${words} words bolded · Markdown ready`,
      rows: [
        ['Words', String(words)],
        ['Bolded words', String(changed)],
        ['Short words left plain', String(short)],
        ['Rule', 'bold round(letters × 0.4) letters, at least 1, for words of 3+ letters'],
        ['Input cut', raw.length > 20000 ? 'yes, at 20,000 characters' : 'no'],
      ],
      note: 'Roughly 40% of each word is bolded, a common bionic-reading pattern. The output uses **bold** Markdown, so it can go straight into a note. One- and two-letter words stay plain.',
    };
  }

  function bionicPreviewHtml(markdown) {
    return String(markdown == null ? '' : markdown)
      .replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]))
      .replace(/\*\*([^*<>&]+)\*\*/g, '<strong>$1</strong>');
  }

  /* ---------- Tool 6: text diff checker ---------- */

  const DIFF_MAX_LINES = 300;
  const DIFF_MAX_CHARS = 40000;

  function diffLinesOf(text) {
    const clean = String(text == null ? '' : text).replace(/\r\n?/g, '\n').replace(/\n+$/, '');
    if (!clean) return [];
    return clean.split('\n').map((l) => l.replace(/\s+$/, ''));
  }

  function lineDiffOps(a, b) {
    const n = a.length;
    const m = b.length;
    const dp = [];
    for (let i = 0; i <= n; i += 1) dp.push(new Array(m + 1).fill(0));
    for (let x = n - 1; x >= 0; x -= 1) {
      for (let y = m - 1; y >= 0; y -= 1) {
        dp[x][y] = a[x] === b[y] ? dp[x + 1][y + 1] + 1 : Math.max(dp[x + 1][y], dp[x][y + 1]);
      }
    }
    const ops = [];
    let p = 0;
    let q = 0;
    while (p < n && q < m) {
      if (a[p] === b[q]) {
        ops.push(['same', a[p]]);
        p += 1;
        q += 1;
      } else if (dp[p + 1][q] >= dp[p][q + 1]) {
        ops.push(['removed', a[p]]);
        p += 1;
      } else {
        ops.push(['added', b[q]]);
        q += 1;
      }
    }
    while (p < n) {
      ops.push(['removed', a[p]]);
      p += 1;
    }
    while (q < m) {
      ops.push(['added', b[q]]);
      q += 1;
    }
    return ops;
  }

  function textDiff(aText, bText) {
    const aRawAll = String(aText == null ? '' : aText);
    const bRawAll = String(bText == null ? '' : bText);
    if (!aRawAll.trim() && !bRawAll.trim()) {
      return { ok: false, headline: 'Paste two texts to compare', rows: [], ops: [], code: '', added: 0, removed: 0, same: 0, identical: true, note: 'Put the old text in the first box and the new text in the second.' };
    }
    let cut = '';
    if (aRawAll.length > DIFF_MAX_CHARS || bRawAll.length > DIFF_MAX_CHARS) cut += ` Text was cut at ${DIFF_MAX_CHARS} characters per side.`;
    let aLines = diffLinesOf(aRawAll.slice(0, DIFF_MAX_CHARS));
    let bLines = diffLinesOf(bRawAll.slice(0, DIFF_MAX_CHARS));
    if (aLines.length > DIFF_MAX_LINES) {
      aLines = aLines.slice(0, DIFF_MAX_LINES);
      cut += ` Old text capped at ${DIFF_MAX_LINES} lines.`;
    }
    if (bLines.length > DIFF_MAX_LINES) {
      bLines = bLines.slice(0, DIFF_MAX_LINES);
      cut += ` New text capped at ${DIFF_MAX_LINES} lines.`;
    }
    const ops = lineDiffOps(aLines, bLines);
    let added = 0;
    let removed = 0;
    let same = 0;
    ops.forEach((o) => {
      if (o[0] === 'added') added += 1;
      else if (o[0] === 'removed') removed += 1;
      else same += 1;
    });
    let preview = ops.slice(0, 40).map((o) => `${o[0] === 'same' ? '  ' : o[0] === 'removed' ? '- ' : '+ '}${o[1]}`).join('\n');
    if (ops.length > 40) preview += `\n… ${ops.length - 40} more lines`;
    const identical = added === 0 && removed === 0;
    const headline = identical ? `No differences · ${same} line${same === 1 ? '' : 's'} same` : `+${added} added · -${removed} removed · ${same} same`;
    return {
      ok: true,
      headline,
      rows: [
        ['Added', String(added)],
        ['Removed', String(removed)],
        ['Unchanged', String(same)],
        ['Lines in old text', String(aLines.length)],
        ['Lines in new text', String(bLines.length)],
      ],
      ops,
      code: preview,
      added,
      removed,
      same,
      identical,
      note: (identical ? 'Both texts have the same lines. ' : '') + 'Line-by-line comparison; trailing spaces are ignored. A changed line shows as one removed line and one added line.' + cut,
    };
  }

  /* ---------- Tool 7: readability scorer ---------- */

  function syllableCount(word) {
    const w = String(word == null ? '' : word).toLowerCase().replace(/[^a-z]/g, '');
    if (!w) return 0;
    if (w.length <= 3) return 1;
    const groups = w.match(/[aeiouy]+/g);
    let n = groups ? groups.length : 1;
    if (/e$/.test(w) && !/[^aeiouy]le$/.test(w) && n > 1) n -= 1;
    return Math.max(1, n);
  }

  function readingGradeLabel(score) {
    if (score >= 90) return 'Very easy (5th grade)';
    if (score >= 80) return 'Easy (6th grade)';
    if (score >= 70) return 'Fairly easy (7th grade)';
    if (score >= 60) return 'Plain English (8th–9th grade)';
    if (score >= 50) return 'Fairly hard (10th–12th grade)';
    if (score >= 30) return 'Hard (college)';
    return 'Very hard (college graduate)';
  }

  function r1(value) {
    return Math.round(value * 10) / 10;
  }

  function readabilityScore(text) {
    const raw = String(text == null ? '' : text);
    const src = raw.slice(0, 50000);
    const words = src.match(/[A-Za-z]+(?:['’][A-Za-z]+)*/g) || [];
    if (!words.length) return { ok: false, headline: 'Paste some text first', rows: [], score: 0, label: '', note: 'The scorer needs at least one word.' };
    let sentences = (src.match(/[.!?]+(?:\s|$)/g) || []).length;
    const noEnd = sentences === 0;
    if (noEnd) sentences = 1;
    const syl = words.reduce((sum, w) => sum + syllableCount(w), 0);
    const wps = words.length / sentences;
    const spw = syl / words.length;
    const score = r1(206.835 - 1.015 * wps - 84.6 * spw);
    const label = readingGradeLabel(score);
    return {
      ok: true,
      score,
      label,
      words: words.length,
      sentences,
      syllables: syl,
      wps,
      spw,
      cut: raw.length > 50000,
      headline: `Flesch ${r1(score)} · ${label}`,
      rows: [
        ['Flesch reading ease', `${r1(score)} (higher is easier)`],
        ['Reading level', label],
        ['Words', String(words.length)],
        ['Sentences', String(sentences)],
        ['Avg words / sentence', r1(wps).toFixed(1)],
        ['Syllables / word', (Math.round(spw * 100) / 100).toFixed(2)],
      ],
      note: (noEnd ? 'No sentence end (. ! ?) found, so the whole text counted as one sentence. ' : '')
        + 'Syllables come from a vowel-group rule, so the score is an estimate. Flesch 60–70 is plain English.'
        + (raw.length > 50000 ? ' Text was cut at 50,000 characters.' : ''),
    };
  }

  /* ---------- exports ---------- */

  Object.assign(API, {
    csvFlashcards,
    cardsToDeckText,
    flashcardMarkdown,
    hashSeed,
    seededShuffle,
    orderCards,
    toolMatches,
    parseLogMinutes,
    importStopwatchLines,
    studyGoalProgress,
    sleepLeft,
    sleepLabel,
    SLEEP_CHOICES,
    typingScore,
    parseIsoDayUtc,
    weekdaysBetween,
    dateCalc,
    PRIORITY_NAMES,
    PRIORITY_HINTS,
    priorityMatrix,
    solveQuadratic,
    bionicConvert,
    bionicPreviewHtml,
    lineDiffOps,
    textDiff,
    syllableCount,
    readingGradeLabel,
    readabilityScore,
  });
  if (typeof window !== 'undefined') window.OverlayIdeasStudy = API;

  /* =====================================================================
     Browser UI (runs only when a document and the shared kit exist)
     ===================================================================== */

  if (!OI || typeof document === 'undefined' || !document.getElementById) return;

  const OH = window.OverlayOverhaul || null;
  if (!OH || typeof OH.parseFlashcards !== 'function') return;

  const FLASH_KEY = 'study_flash';
  const TT_KEY = 'study_timetracker';
  const SW_IMPORTED_KEY = 'study_sw_imported';
  const NOISE_KEY = 'study_noise';
  const TOOL_KEY = 'study_tools';

  const DEFAULT_TYPING_TEXT = 'The scanner finds weak points on wave five. Use the scanner early, then save heavy attacks for the second phase.';
  const DEFAULT_PRIORITY_ROWS = 'Submit lab report | yes | yes\nRead chapter 4 | no | yes\nReply to club chat | yes | no\nTidy desk | no | no';
  const DEFAULT_BIONIC_TEXT = 'The scanner finds weak points on wave five. Use the scanner early, then save the heavy attacks for the second phase of the boss fight.';
  const DEFAULT_DIFF_A = 'Wave 5 bug\nUse the scanner\nSave heavy attacks\nBoss enrages at 30%';
  const DEFAULT_DIFF_B = 'Wave 5 bug\nUse the scanner early\nSave heavy attacks\nBoss enrages at 25%\nFinal phase: dodge left';
  const DEFAULT_READABILITY_TEXT = 'The scanner finds weak points on wave five. Use the scanner early, then save the heavy attacks for the second phase of the boss fight. Timing matters more than damage here, so watch the tell before you dodge.';

  let flashSettings = OI.read(FLASH_KEY, {});
  if (!flashSettings || typeof flashSettings !== 'object' || Array.isArray(flashSettings)) flashSettings = {};
  const flash = {
    reverse: flashSettings.reverse === true,
    shuffle: flashSettings.shuffle === true,
    seed: typeof flashSettings.seed === 'string' && flashSettings.seed.trim() ? flashSettings.seed.trim().slice(0, 24) : 'study',
    deck: typeof flashSettings.deck === 'string' ? flashSettings.deck : '',
  };
  let deckRestored = false;

  function saveFlash() {
    OI.write(FLASH_KEY, flash);
  }

  let toolValues = OI.read(TOOL_KEY, {});
  if (!toolValues || typeof toolValues !== 'object' || Array.isArray(toolValues)) toolValues = {};
  let moreSection = null;
  let filterBox = null;
  let filterQuery = '';

  let ttPrefs = OI.read(TT_KEY, {});
  if (!ttPrefs || typeof ttPrefs !== 'object' || Array.isArray(ttPrefs)) ttPrefs = {};
  if (!Number.isFinite(Number(ttPrefs.goal))) ttPrefs.goal = 60;
  if (typeof ttPrefs.subject !== 'string') ttPrefs.subject = '';

  let noiseSleepMins = Number((OI.read(NOISE_KEY, {}) || {}).mins) || 0;
  let noiseKind = null;
  let noiseUntil = 0;
  let noiseTickHandle = null;

  function studyHost() {
    return OI.byId('studyBody');
  }

  function flashTextarea() {
    return OI.byId('ovStudy_flashcards_cards');
  }

  function timetrackerRows() {
    return OI.byId('ovStudy_timetracker_rows');
  }

  function makeBtn(text, cls) {
    const b = OI.el('button', cls || 'btn', text);
    b.type = 'button';
    return b;
  }

  function resultTable(rows) {
    const table = OI.el('table', 'ov-table');
    (rows || []).forEach((row) => {
      const tr = OI.el('tr', '');
      (Array.isArray(row) ? row : [row]).forEach((cell) => {
        tr.append(OI.el('td', '', String(cell == null ? '' : cell)));
      });
      table.append(tr);
    });
    return table;
  }

  function resultText(res) {
    if (!res) return '';
    return [res.headline || '']
      .concat((res.rows || []).map((r) => (Array.isArray(r) ? r.join(' | ') : String(r))))
      .concat(res.note ? [res.note] : [])
      .join('\n');
  }

  function copyWithToast(text, what) {
    OI.copy(text).then((ok) => OI.toast(ok ? `${what || 'Result'} copied.` : 'Could not copy.', ok ? 'good' : 'bad'));
  }

  function renderResultData(out, res, opts) {
    out.textContent = '';
    out.append(OI.el('div', 'ov-study-headline', res.headline || 'Result'));
    if (res.rows && res.rows.length) out.append(resultTable(res.rows));
    if (opts && typeof opts.afterRows === 'function') opts.afterRows(out, res);
    if (res.note) out.append(OI.el('p', 'nt-modal-sub', res.note));
  }

  function addMarkdownNote(title, markdown) {
    const shared = window.OverlayShared || null;
    const max = shared && shared.MAX_NOTES ? shared.MAX_NOTES : 500;
    if (typeof state === 'undefined' || !state || !Array.isArray(state.notes) || typeof window.createNote !== 'function') {
      OI.toast('Notes are not ready yet. Open the Notes tab once and try again.', 'bad');
      return null;
    }
    if (state.notes.length >= max) {
      OI.toast(`You can keep ${max} notes. Delete one first.`, 'bad');
      return null;
    }
    const note = window.createNote(null);
    if (!note) return null;
    const text = String(markdown || '');
    const id = typeof uid === 'function' ? uid() : OI.uid('b');
    note.title = String(title || 'Study notes').slice(0, 120);
    note.blocks = [{ id, type: 'text', text, htmlOk: false, size: text.length }];
    if (typeof noteTouch === 'function') noteTouch(note);
    if (typeof save === 'function') save();
    if (typeof renderNotes === 'function') renderNotes();
    return note;
  }

  /* ---------- Wrapping the flashcard parser for reverse and seeded shuffle ---------- */

  function installParserWrap() {
    if (typeof OH.parseFlashcards !== 'function' || OH.parseFlashcards.__oiStudyWrapped) return;
    const orig = OH.parseFlashcards;
    const wrapped = function (text) {
      const parsed = orig.apply(this, arguments);
      if (!flash.reverse && !flash.shuffle) return parsed;
      return {
        cards: orderCards(parsed.cards, { reverse: flash.reverse, shuffle: flash.shuffle, seed: flash.seed, text: String(text == null ? '' : text) }),
        skipped: parsed.skipped,
      };
    };
    wrapped.__oiStudyWrapped = true;
    OH.parseFlashcards = wrapped;
  }

  function clickRun() {
    const host = studyHost();
    if (!host) return;
    const btn = host.querySelector('.ov-study-form > .ov-row-actions .btn.primary');
    if (btn) btn.click();
  }

  /* ---------- Study tab filter ---------- */

  function buildFilterBox() {
    const box = OI.el('div', 'oi-study-filter');
    box.id = 'oi-study-filter-box';
    const input = OI.el('input', 'oi-input');
    input.type = 'search';
    input.id = 'oi-study-filter';
    input.placeholder = 'Filter study tools by name or summary…';
    input.setAttribute('aria-label', 'Filter study tools');
    input.value = filterQuery;
    input.addEventListener('input', () => {
      filterQuery = input.value;
      applyFilter();
    });
    const count = OI.el('span', 'oi-note');
    count.id = 'oi-study-filter-count';
    count.setAttribute('role', 'status');
    box.append(input, count);
    return box;
  }

  function applyFilter() {
    const host = studyHost();
    if (!host) return;
    const q = filterQuery.trim().toLowerCase();
    let visible = 0;
    let total = 0;
    const layout = host.querySelector('.ov-study-layout');
    if (layout) {
      const mods = Array.isArray(OH.MODULES) ? OH.MODULES : [];
      Array.from(layout.querySelectorAll('.ov-study-tab')).forEach((btn, i) => {
        const mod = mods[i] || {};
        const on = toolMatches(q, btn.textContent || mod.name || '', mod.summary || '');
        btn.classList.toggle('oi-hidden', !on);
        total += 1;
        if (on) visible += 1;
      });
    }
    if (moreSection) {
      Array.from(moreSection.querySelectorAll('[data-oi-tool]')).forEach((card) => {
        const on = toolMatches(q, card.dataset.oiName || '', card.dataset.oiSummary || '');
        card.classList.toggle('oi-hidden', !on);
        total += 1;
        if (on) visible += 1;
      });
    }
    const countEl = OI.byId('oi-study-filter-count');
    if (countEl) countEl.textContent = q ? (visible ? `${visible} of ${total} tools` : 'No tools match') : '';
    const more = OI.byId('oi-study-more');
    if (more) more.classList.toggle('oi-hidden', Boolean(q) && !Array.from(more.querySelectorAll('[data-oi-tool]')).some((c) => !c.classList.contains('oi-hidden')));
  }

  /* ---------- Flashcards extras: order, CSV import, save to Notes, restore ---------- */

  function syncFlashOpts() {
    const box = OI.byId('oi-study-flash-opts');
    if (!box) return;
    const rev = box.querySelector('[data-oi-act="reverse"]');
    if (rev) {
      rev.classList.toggle('on', flash.reverse);
      rev.setAttribute('aria-pressed', String(flash.reverse));
    }
    const shuf = box.querySelector('[data-oi-act="shuffle"]');
    if (shuf) {
      shuf.classList.toggle('on', flash.shuffle);
      shuf.setAttribute('aria-pressed', String(flash.shuffle));
    }
    const seed = box.querySelector('#oi-study-seed');
    if (seed && document.activeElement !== seed) seed.value = flash.seed;
  }

  function setCsvStatus(text, bad) {
    const status = OI.byId('oi-study-csv-status');
    if (!status) return;
    status.textContent = text || '';
    status.classList.toggle('oi-bad', Boolean(bad));
  }

  function readFileText(file) {
    if (file && typeof file.text === 'function') return file.text();
    return new Promise((resolve, reject) => {
      try {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(reader.error || new Error('read failed'));
        reader.readAsText(file);
      } catch (err) {
        reject(err);
      }
    });
  }

  function applyCsvText(text) {
    const parsed = csvFlashcards(text);
    if (!parsed.cards.length) {
      setCsvStatus('No flashcard rows found. Use front,back on each line.', true);
      return;
    }
    const ta = flashTextarea();
    if (!ta) return;
    const next = cardsToDeckText(parsed.cards);
    ta.value = next;
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    flash.deck = next;
    saveFlash();
    setCsvStatus(`Imported ${parsed.cards.length} card${parsed.cards.length === 1 ? '' : 's'}${parsed.skipped.length ? ` · ${parsed.skipped.length} row${parsed.skipped.length === 1 ? '' : 's'} skipped` : ''}.`, false);
    OI.toast(`Imported ${parsed.cards.length} flashcard${parsed.cards.length === 1 ? '' : 's'}.`, 'good');
    clickRun();
  }

  function buildFlashOpts() {
    const box = OI.el('div', 'oi-box oi-study-flash-opts');
    box.id = 'oi-study-flash-opts';
    box.append(OI.el('div', 'oi-title', 'Flashcard deck options'));

    const row1 = OI.el('div', 'oi-row');
    const rev = makeBtn('Reverse: back → front', 'oi-btn');
    rev.dataset.oiAct = 'reverse';
    rev.addEventListener('click', () => {
      flash.reverse = !flash.reverse;
      saveFlash();
      syncFlashOpts();
      clickRun();
    });
    const shuf = makeBtn('Shuffle', 'oi-btn');
    shuf.dataset.oiAct = 'shuffle';
    shuf.addEventListener('click', () => {
      flash.shuffle = !flash.shuffle;
      saveFlash();
      syncFlashOpts();
      clickRun();
    });
    const seedLab = OI.el('label', 'oi-note', 'Seed');
    seedLab.htmlFor = 'oi-study-seed';
    const seed = OI.el('input', 'oi-input oi-study-seed');
    seed.id = 'oi-study-seed';
    seed.type = 'text';
    seed.maxLength = 24;
    seed.value = flash.seed;
    seed.setAttribute('aria-label', 'Shuffle seed');
    seed.title = 'Same seed and same deck give the same order.';
    seed.addEventListener('change', () => {
      flash.seed = seed.value.trim().slice(0, 24) || 'study';
      seed.value = flash.seed;
      saveFlash();
      if (flash.shuffle) clickRun();
    });
    seed.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        seed.blur();
      }
    });
    row1.append(rev, shuf, seedLab, seed);
    box.append(row1);

    const row2 = OI.el('div', 'oi-row');
    const file = OI.el('input', 'oi-hidden');
    file.type = 'file';
    file.accept = '.csv,text/csv,.txt';
    file.id = 'oi-study-csv-file';
    const fileBtn = makeBtn('Import CSV file', 'oi-btn');
    fileBtn.title = 'Use rows like front,back. Quoted fields may contain commas.';
    fileBtn.addEventListener('click', () => file.click());
    file.addEventListener('change', () => {
      const picked = file.files && file.files[0];
      if (!picked) return;
      readFileText(picked).then((text) => {
        file.value = '';
        applyCsvText(text);
      }).catch(() => setCsvStatus('Could not read that file.', true));
    });
    const pasteBtn = makeBtn('Paste CSV', 'oi-btn');
    pasteBtn.setAttribute('aria-expanded', 'false');
    pasteBtn.setAttribute('aria-controls', 'oi-study-csv-paste-box');
    const saveBtn = makeBtn('Save deck to Notes', 'oi-btn');
    saveBtn.addEventListener('click', () => {
      const ta = flashTextarea();
      const text = ta ? ta.value : flash.deck;
      const parsed = OH.parseFlashcards(text || '');
      if (!parsed.cards.length) {
        OI.toast('Add at least one flashcard first.', 'bad');
        return;
      }
      const md = flashcardMarkdown(parsed.cards);
      const note = addMarkdownNote(`Flashcards (${parsed.cards.length} cards)`, md);
      if (note) OI.toast(`Saved ${parsed.cards.length} card${parsed.cards.length === 1 ? '' : 's'} to Notes.`, 'good');
    });
    row2.append(file, fileBtn, pasteBtn, saveBtn);
    box.append(row2);

    const pasteBox = OI.el('div', 'oi-study-csv oi-hidden');
    pasteBox.id = 'oi-study-csv-paste-box';
    const paste = OI.el('textarea', 'oi-textarea');
    paste.id = 'oi-study-csv-paste';
    paste.rows = 2;
    paste.placeholder = 'front,back\n"Capital of France","Paris"';
    paste.setAttribute('aria-label', 'CSV flashcards to import');
    const applyPaste = makeBtn('Import pasted CSV', 'oi-btn primary');
    applyPaste.addEventListener('click', () => applyCsvText(paste.value));
    pasteBox.append(paste, applyPaste);
    pasteBtn.addEventListener('click', () => {
      const open = pasteBox.classList.toggle('oi-hidden') === false;
      pasteBtn.setAttribute('aria-expanded', String(open));
      if (open) paste.focus();
    });
    box.append(pasteBox);

    const statusRow = OI.el('div', 'oi-row');
    const status = OI.el('span', 'oi-note');
    status.id = 'oi-study-csv-status';
    status.setAttribute('role', 'status');
    statusRow.append(status);
    box.append(statusRow);
    box.append(OI.el('p', 'oi-note', 'Space shows the answer. Keys 1–4 rate Again, Hard, Good and Easy. The deck is kept on this PC and restored on the next launch.'));
    return box;
  }

  function ensureFlashOpts(layout) {
    const pane = layout.querySelector('.ov-study-pane');
    if (!pane) return;
    let box = OI.byId('oi-study-flash-opts');
    if (!box) {
      box = buildFlashOpts();
      const out = pane.querySelector('.ov-study-out');
      if (out) pane.insertBefore(box, out);
      else pane.append(box);
    }
    syncFlashOpts();
    if (!deckRestored) {
      const ta = flashTextarea();
      if (ta) {
        if (flash.deck && ta.value !== flash.deck) {
          ta.value = flash.deck;
          ta.dispatchEvent(new Event('input', { bubbles: true }));
          clickRun();
        } else if (!flash.deck) {
          flash.deck = ta.value;
          saveFlash();
        }
        deckRestored = true;
      }
    } else {
      const ta = flashTextarea();
      if (ta && document.activeElement !== ta && ta.value !== flash.deck) {
        flash.deck = ta.value;
        saveFlash();
      }
    }
  }

  /* ---------- Study time log extras: stopwatch import and daily goal ---------- */

  function updateTTBox() {
    const ta = timetrackerRows();
    const label = OI.byId('oi-study-tt-goal-label');
    const meter = OI.byId('oi-study-tt-meter');
    const goalInput = OI.byId('oi-study-tt-goal');
    if (!ta || !label) return;
    const goalValue = goalInput ? Number(goalInput.value) : ttPrefs.goal;
    const parsed = parseLogMinutes(ta.value);
    const res = studyGoalProgress(parsed.total, goalValue);
    label.textContent = res.label + (parsed.bad ? ` · ${parsed.bad} line${parsed.bad === 1 ? '' : 's'} skipped` : '');
    if (meter) {
      const fill = meter.firstElementChild;
      if (fill) fill.style.width = `${res.ok ? res.pct : 0}%`;
      meter.setAttribute('aria-valuenow', String(res.ok ? res.pct : 0));
      meter.setAttribute('aria-valuetext', res.label);
    }
  }

  function importStopwatchIntoTracker() {
    const ta = timetrackerRows();
    if (!ta) return;
    const sessions = typeof state !== 'undefined' && state && state.stopwatch && Array.isArray(state.stopwatch.sessions) ? state.stopwatch.sessions : [];
    const runs = OI.read('stopwatch_runs', {});
    const imported = OI.read(SW_IMPORTED_KEY, []);
    const subjInput = OI.byId('oi-study-tt-subject');
    const fallback = subjInput ? subjInput.value.trim().slice(0, 40) : '';
    ttPrefs.subject = fallback;
    OI.write(TT_KEY, ttPrefs);
    const plan = importStopwatchLines(sessions, runs, imported, fallback || 'Stopwatch');
    const status = OI.byId('oi-study-tt-status');
    if (!plan.imported) {
      if (status) status.textContent = sessions.length ? 'No new stopwatch runs to import.' : 'No saved stopwatch runs yet.';
      return;
    }
    const base = ta.value.replace(/\s+$/, '');
    ta.value = base ? `${base}\n${plan.lines.join('\n')}` : plan.lines.join('\n');
    const nextIds = Array.from(new Set(imported.concat(plan.ids))).slice(-300);
    OI.write(SW_IMPORTED_KEY, nextIds);
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    updateTTBox();
    clickRun();
    if (status) status.textContent = `Imported ${plan.imported} run${plan.imported === 1 ? '' : 's'} (${plan.minutes} min)${plan.skipped ? ` · ${plan.skipped} already imported` : ''}.`;
    OI.toast(`Imported ${plan.imported} stopwatch run${plan.imported === 1 ? '' : 's'}.`, 'good');
  }

  function buildTimetrackerBox() {
    const box = OI.el('div', 'oi-box oi-study-tt');
    box.id = 'oi-study-timetracker-box';
    box.append(OI.el('div', 'oi-title', 'Study time log tools'));

    const goalRow = OI.el('div', 'oi-row');
    const goalLab = OI.el('label', 'oi-note', 'Daily goal (minutes)');
    goalLab.htmlFor = 'oi-study-tt-goal';
    const goal = OI.el('input', 'oi-input');
    goal.id = 'oi-study-tt-goal';
    goal.type = 'number';
    goal.min = '0';
    goal.max = '1440';
    goal.step = '5';
    goal.style.width = '84px';
    goal.value = String(ttPrefs.goal);
    goal.setAttribute('aria-label', 'Daily study goal in minutes');
    const saveGoal = () => {
      const v = Math.max(0, Math.min(1440, Math.round(Number(goal.value) || 0)));
      ttPrefs.goal = v;
      OI.write(TT_KEY, ttPrefs);
      updateTTBox();
    };
    goal.addEventListener('input', saveGoal);
    goal.addEventListener('change', saveGoal);
    goalRow.append(goalLab, goal);
    box.append(goalRow);

    const progRow = OI.el('div', 'oi-kv');
    const goalLabel = OI.el('span', '');
    goalLabel.id = 'oi-study-tt-goal-label';
    goalLabel.setAttribute('role', 'status');
    progRow.append(goalLabel);
    box.append(progRow);
    const meter = OI.el('div', 'oi-study-meter');
    meter.id = 'oi-study-tt-meter';
    meter.setAttribute('role', 'progressbar');
    meter.setAttribute('aria-valuemin', '0');
    meter.setAttribute('aria-valuemax', '100');
    meter.setAttribute('aria-valuenow', '0');
    meter.append(OI.el('span', ''));
    box.append(meter);

    const impRow = OI.el('div', 'oi-row');
    const subjLab = OI.el('label', 'oi-note', 'Subject for unnamed runs');
    subjLab.htmlFor = 'oi-study-tt-subject';
    const subj = OI.el('input', 'oi-input');
    subj.id = 'oi-study-tt-subject';
    subj.type = 'text';
    subj.maxLength = 40;
    subj.placeholder = 'Stopwatch';
    subj.value = ttPrefs.subject || '';
    subj.style.maxWidth = '150px';
    subj.setAttribute('aria-label', 'Subject for unnamed stopwatch runs');
    subj.addEventListener('change', () => {
      ttPrefs.subject = subj.value.trim().slice(0, 40);
      OI.write(TT_KEY, ttPrefs);
    });
    const impBtn = makeBtn('Import Stopwatch sessions', 'oi-btn');
    impBtn.id = 'oi-study-tt-import';
    impBtn.addEventListener('click', importStopwatchIntoTracker);
    impRow.append(subjLab, subj, impBtn);
    box.append(impRow);

    const status = OI.el('span', 'oi-note');
    status.id = 'oi-study-tt-status';
    status.setAttribute('role', 'status');
    box.append(status);
    return box;
  }

  function ensureTimetrackerBox(layout) {
    const pane = layout.querySelector('.ov-study-pane');
    if (!pane) return;
    if (!OI.byId('oi-study-timetracker-box')) {
      const box = buildTimetrackerBox();
      const out = pane.querySelector('.ov-study-out');
      if (out) pane.insertBefore(box, out);
      else pane.append(box);
    }
    updateTTBox();
  }

  /* ---------- Ambient focus noise: sleep timer ---------- */

  function noiseBox() {
    const host = studyHost();
    return host ? host.querySelector('.ov-noise') : null;
  }

  function setNoiseStatus(text) {
    const status = OI.byId('oi-study-noise-status');
    if (status) status.textContent = text || '';
  }

  function refreshNoiseStatus() {
    if (noiseUntil && noiseUntil > Date.now()) setNoiseStatus(sleepLabel(noiseUntil, Date.now()));
    else if (noiseUntil) setNoiseStatus('Sleep timer ended.');
    else if (noiseSleepMins) setNoiseStatus(noiseKind ? `Stops ${noiseSleepMins} min after noise starts.` : 'Starts when you turn noise on.');
    else setNoiseStatus('');
  }

  function tickNoiseSleep() {
    if (!noiseUntil) return;
    const left = sleepLeft(noiseUntil, Date.now());
    if (!left.done) {
      setNoiseStatus(`Stops in ${left.text}`);
      return;
    }
    noiseUntil = 0;
    if (noiseTickHandle) {
      clearInterval(noiseTickHandle);
      noiseTickHandle = null;
    }
    noiseKind = null;
    const box = noiseBox();
    const stop = box ? Array.from(box.querySelectorAll('button')).find((b) => b.textContent.trim().toLowerCase() === 'stop') : null;
    if (stop) stop.click();
    setNoiseStatus('Sleep timer ended. Noise stopped.');
    OI.toast('Sleep timer ended. Ambient noise stopped.', 'good');
  }

  function startNoiseSleep() {
    if (!noiseSleepMins) return;
    noiseUntil = Date.now() + noiseSleepMins * 60000;
    if (noiseTickHandle) clearInterval(noiseTickHandle);
    noiseTickHandle = setInterval(tickNoiseSleep, 500);
    refreshNoiseStatus();
  }

  function cancelNoiseSleep(text) {
    noiseUntil = 0;
    if (noiseTickHandle) {
      clearInterval(noiseTickHandle);
      noiseTickHandle = null;
    }
    setNoiseStatus(text || '');
  }

  function ensureNoiseBox() {
    const box = noiseBox();
    if (!box) return;
    if (!OI.byId('oi-study-noise-sleep')) {
      const wrap = OI.el('div', 'oi-row oi-study-noise-sleep');
      wrap.id = 'oi-study-noise-sleep';
      const lab = OI.el('label', 'oi-note', 'Sleep timer');
      lab.htmlFor = 'oi-study-noise-mins';
      const sel = OI.el('select', 'oi-select');
      sel.id = 'oi-study-noise-mins';
      sel.setAttribute('aria-label', 'Ambient noise sleep timer');
      SLEEP_CHOICES.forEach(([value, text]) => {
        const opt = document.createElement('option');
        opt.value = String(value);
        opt.textContent = text;
        sel.append(opt);
      });
      sel.value = String(noiseSleepMins || 0);
      sel.addEventListener('change', () => {
        noiseSleepMins = Math.max(0, Number(sel.value) || 0);
        OI.write(NOISE_KEY, { mins: noiseSleepMins });
        if (!noiseSleepMins) cancelNoiseSleep('Sleep timer off.');
        else if (noiseKind) startNoiseSleep();
        else refreshNoiseStatus();
      });
      const status = OI.el('span', 'oi-note');
      status.id = 'oi-study-noise-status';
      status.setAttribute('role', 'status');
      wrap.append(lab, sel, status);
      box.append(wrap);
    } else {
      const sel = OI.byId('oi-study-noise-mins');
      if (sel && document.activeElement !== sel) sel.value = String(noiseSleepMins || 0);
    }
    refreshNoiseStatus();
  }

  /* ---------- The seven extra Study tools ---------- */

  function readToolVals(id, defaults) {
    const stored = toolValues[id] && typeof toolValues[id] === 'object' ? toolValues[id] : {};
    return Object.assign({}, defaults, stored);
  }

  function saveToolVals(id, vals) {
    toolValues[id] = Object.assign({}, vals);
    OI.write(TOOL_KEY, toolValues);
  }

  function addField(body, labelText, control, id) {
    const row = OI.el('div', 'ov-field');
    const label = OI.el('label', '', labelText);
    label.htmlFor = id;
    control.id = id;
    row.append(label, control);
    body.append(row);
    return control;
  }

  function makeTextarea(value, rows, ariaLabel) {
    const ta = OI.el('textarea', 'oi-textarea');
    ta.rows = rows || 3;
    ta.maxLength = 50000;
    ta.value = value == null ? '' : value;
    if (ariaLabel) ta.setAttribute('aria-label', ariaLabel);
    return ta;
  }

  function makeNumberInput(value, min, max, step) {
    const input = OI.el('input', 'oi-input');
    input.type = 'number';
    if (min != null) input.min = String(min);
    if (max != null) input.max = String(max);
    if (step != null) input.step = String(step);
    input.value = value == null ? '' : String(value);
    input.style.maxWidth = '130px';
    return input;
  }

  function localIso(date) {
    const d = date instanceof Date ? date : new Date(date == null ? Date.now() : date);
    return `${d.getFullYear()}-${OI.pad2(d.getMonth() + 1)}-${OI.pad2(d.getDate())}`;
  }

  function buildTypingTest(ctx) {
    const id = 'typingtest';
    const vals = readToolVals(id, { target: DEFAULT_TYPING_TEXT, typed: '', seconds: '30' });
    let clock = null;
    let run = null;
    let last = null;

    const target = makeTextarea(vals.target, 3, 'Text to type');
    addField(ctx.body, 'Text to type', target, 'oi-study-tool-typingtest-target');
    const typed = makeTextarea(vals.typed, 3, 'What you typed');
    typed.placeholder = 'Press Start test, then type here.';
    addField(ctx.body, 'What you typed', typed, 'oi-study-tool-typingtest-typed');
    const secs = makeNumberInput(vals.seconds, 1, 600, 5);
    addField(ctx.body, 'Time (seconds)', secs, 'oi-study-tool-typingtest-seconds');

    const status = OI.el('p', 'oi-note oi-study-status');
    status.id = 'oi-study-tool-typingtest-status';
    status.setAttribute('role', 'status');

    const startBtn = makeBtn('Start test', 'btn primary');
    const scoreBtn = makeBtn('Score now', 'btn');
    const copyBtn = makeBtn('Copy result', 'btn slim');

    function saveVals() {
      saveToolVals(id, { target: target.value, typed: typed.value, seconds: String(secs.value || '30') });
    }
    function stopClock() {
      if (clock) {
        clearInterval(clock);
        clock = null;
      }
      run = null;
    }
    function calc(seconds) {
      last = typingScore(target.value, typed.value, seconds);
      renderResultData(ctx.out, last);
      copyBtn.disabled = !last.ok;
      return last;
    }
    function finish(seconds) {
      stopClock();
      startBtn.disabled = false;
      typed.disabled = false;
      status.textContent = '';
      saveVals();
      return calc(seconds);
    }
    startBtn.addEventListener('click', () => {
      stopClock();
      const raw = Number(secs.value);
      const total = Number.isFinite(raw) && raw > 0 ? Math.min(600, Math.max(1, raw)) : 30;
      secs.value = String(total);
      typed.disabled = false;
      typed.value = '';
      typed.focus();
      const startedAt = Date.now();
      run = { startedAt, endAt: startedAt + total * 1000, total };
      startBtn.disabled = true;
      status.textContent = `Typing… ${total} s left.`;
      clock = setInterval(() => {
        if (!run) return;
        const leftMs = run.endAt - Date.now();
        if (leftMs <= 0) {
          finish(run.total);
          return;
        }
        status.textContent = `Typing… ${Math.ceil(leftMs / 1000)} s left.`;
      }, 200);
    });
    scoreBtn.addEventListener('click', () => {
      const raw = Number(secs.value);
      const fallback = Number.isFinite(raw) && raw > 0 ? Math.min(600, Math.max(1, raw)) : 30;
      const seconds = run ? Math.max(1, (Date.now() - run.startedAt) / 1000) : fallback;
      finish(seconds);
    });
    copyBtn.addEventListener('click', () => {
      if (last && last.ok) copyWithToast(resultText(last), 'Result');
    });
    ctx.actions.append(startBtn, scoreBtn, copyBtn, status);
    saveVals();
    calc(vals.seconds);
  }

  function buildDateCalc(ctx) {
    const id = 'datecalc';
    const today = new Date();
    const end = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 14);
    const vals = readToolVals(id, { start: localIso(today), end: localIso(end), addDays: '30' });
    let last = null;

    const start = OI.el('input', 'oi-input');
    start.type = 'text';
    start.placeholder = 'YYYY-MM-DD';
    start.value = vals.start;
    addField(ctx.body, 'Start date (YYYY-MM-DD)', start, 'oi-study-tool-datecalc-start');
    const endInput = OI.el('input', 'oi-input');
    endInput.type = 'text';
    endInput.placeholder = 'YYYY-MM-DD';
    endInput.value = vals.end;
    addField(ctx.body, 'End date (YYYY-MM-DD)', endInput, 'oi-study-tool-datecalc-end');
    const addInput = makeNumberInput(vals.addDays, -36500, 36500, 1);
    addField(ctx.body, 'Add days to start (+ or -)', addInput, 'oi-study-tool-datecalc-add');

    const runBtn = makeBtn('Calculate', 'btn primary');
    const copyBtn = makeBtn('Copy result', 'btn slim');
    function calc() {
      last = dateCalc(start.value, endInput.value, addInput.value);
      renderResultData(ctx.out, last);
      copyBtn.disabled = !last.ok;
      saveToolVals(id, { start: start.value, end: endInput.value, addDays: String(addInput.value) });
      return last;
    }
    runBtn.addEventListener('click', calc);
    [start, endInput, addInput].forEach((el) => el.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        calc();
      }
    }));
    copyBtn.addEventListener('click', () => {
      if (last && last.ok) copyWithToast(resultText(last), 'Result');
    });
    ctx.actions.append(runBtn, copyBtn);
    calc();
  }

  function buildPriorityMatrix(ctx) {
    const id = 'prioritymatrix';
    const vals = readToolVals(id, { rows: DEFAULT_PRIORITY_ROWS });
    let last = null;
    const rows = makeTextarea(vals.rows, 5, 'Tasks with urgent and important flags');
    addField(ctx.body, 'Tasks (task | urgent? | important?)', rows, 'oi-study-tool-prioritymatrix-rows');

    const sortBtn = makeBtn('Sort tasks', 'btn primary');
    const copyBtn = makeBtn('Copy Markdown', 'btn slim');
    const noteBtn = makeBtn('Save to Notes', 'btn slim');

    function render(out, res) {
      out.textContent = '';
      out.append(OI.el('div', 'ov-study-headline', res.headline));
      if (!res.ok) {
        if (res.note) out.append(OI.el('p', 'nt-modal-sub', res.note));
        return;
      }
      out.append(resultTable(res.rows));
      const grid = OI.el('div', 'oi-study-quads');
      res.buckets.forEach((bucket, i) => {
        const cell = OI.el('div', 'oi-study-quad oi-study-quad-' + i);
        cell.append(OI.el('h5', '', `${PRIORITY_NAMES[i]} · ${PRIORITY_HINTS[i]}`));
        if (bucket.length) {
          const ul = OI.el('ul', '');
          bucket.forEach((task) => ul.append(OI.el('li', '', task)));
          cell.append(ul);
        } else {
          cell.append(OI.el('p', 'oi-note', '—'));
        }
        grid.append(cell);
      });
      out.append(grid);
      if (res.note) out.append(OI.el('p', 'nt-modal-sub', res.note));
    }

    function calc() {
      last = priorityMatrix(rows.value);
      render(ctx.out, last);
      copyBtn.disabled = !last.ok;
      noteBtn.disabled = !last.ok;
      saveToolVals(id, { rows: rows.value });
      return last;
    }
    sortBtn.addEventListener('click', calc);
    copyBtn.addEventListener('click', () => {
      if (last && last.ok) copyWithToast(last.markdown, 'Markdown');
    });
    noteBtn.addEventListener('click', () => {
      if (!last || !last.ok) return;
      const note = addMarkdownNote('Priority matrix', last.markdown);
      if (note) OI.toast('Priority matrix saved to Notes.', 'good');
    });
    ctx.actions.append(sortBtn, copyBtn, noteBtn);
    calc();
  }

  function buildQuadratic(ctx) {
    const id = 'quadratic';
    const vals = readToolVals(id, { a: '1', b: '-3', c: '2' });
    let last = null;
    const aIn = makeNumberInput(vals.a, null, null, 'any');
    addField(ctx.body, 'a (x² term)', aIn, 'oi-study-tool-quadratic-a');
    const bIn = makeNumberInput(vals.b, null, null, 'any');
    addField(ctx.body, 'b (x term)', bIn, 'oi-study-tool-quadratic-b');
    const cIn = makeNumberInput(vals.c, null, null, 'any');
    addField(ctx.body, 'c (constant)', cIn, 'oi-study-tool-quadratic-c');

    const runBtn = makeBtn('Solve', 'btn primary');
    const copyBtn = makeBtn('Copy steps', 'btn slim');

    function calc() {
      last = solveQuadratic(aIn.value, bIn.value, cIn.value);
      renderResultData(ctx.out, last, {
        afterRows(out, res) {
          if (res.steps) out.append(OI.el('div', 'oi-study-steps', res.steps));
        },
      });
      copyBtn.disabled = !last.ok || !last.steps;
      saveToolVals(id, { a: String(aIn.value), b: String(bIn.value), c: String(cIn.value) });
      return last;
    }
    runBtn.addEventListener('click', calc);
    [aIn, bIn, cIn].forEach((el) => el.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        calc();
      }
    }));
    copyBtn.addEventListener('click', () => {
      if (last && last.steps) copyWithToast(`${last.headline}\n${last.steps}`, 'Steps');
    });
    ctx.actions.append(runBtn, copyBtn);
    calc();
  }

  function buildBionic(ctx) {
    const id = 'bionic';
    const vals = readToolVals(id, { text: DEFAULT_BIONIC_TEXT });
    let last = null;
    const text = makeTextarea(vals.text, 4, 'Text for bionic reading');
    addField(ctx.body, 'Paste text', text, 'oi-study-tool-bionic-text');

    const runBtn = makeBtn('Convert', 'btn primary');
    const copyBtn = makeBtn('Copy Markdown', 'btn slim');
    const noteBtn = makeBtn('Save to Notes', 'btn slim');

    function calc() {
      last = bionicConvert(text.value);
      renderResultData(ctx.out, last, {
        afterRows(out, res) {
          if (!res.out) return;
          const preview = OI.el('div', 'oi-study-bionic');
          preview.innerHTML = bionicPreviewHtml(res.out);
          out.append(preview);
        },
      });
      copyBtn.disabled = !last.ok;
      noteBtn.disabled = !last.ok;
      saveToolVals(id, { text: text.value });
      return last;
    }
    runBtn.addEventListener('click', calc);
    copyBtn.addEventListener('click', () => {
      if (last && last.ok) copyWithToast(last.out, 'Markdown');
    });
    noteBtn.addEventListener('click', () => {
      if (!last || !last.ok) return;
      const note = addMarkdownNote('Bionic reading', last.out);
      if (note) OI.toast('Bionic text saved to Notes.', 'good');
    });
    ctx.actions.append(runBtn, copyBtn, noteBtn);
    calc();
  }

  function buildTextDiff(ctx) {
    const id = 'textdiff';
    const vals = readToolVals(id, { a: DEFAULT_DIFF_A, b: DEFAULT_DIFF_B });
    let last = null;
    const oldText = makeTextarea(vals.a, 4, 'Old text');
    addField(ctx.body, 'Old text', oldText, 'oi-study-tool-textdiff-a');
    const newText = makeTextarea(vals.b, 4, 'New text');
    addField(ctx.body, 'New text', newText, 'oi-study-tool-textdiff-b');

    const runBtn = makeBtn('Compare', 'btn primary');
    const copyBtn = makeBtn('Copy diff', 'btn slim');

    function calc() {
      last = textDiff(oldText.value, newText.value);
      renderResultData(ctx.out, last, {
        afterRows(out, res) {
          if (!res.ok || !res.ops || !res.ops.length) return;
          const box = OI.el('div', 'oi-study-diff');
          const shown = res.ops.slice(0, 120);
          shown.forEach((op) => {
            const cls = op[0] === 'added' ? 'oi-study-diff-add' : op[0] === 'removed' ? 'oi-study-diff-rem' : 'oi-study-diff-same';
            const prefix = op[0] === 'added' ? '+ ' : op[0] === 'removed' ? '- ' : '  ';
            box.append(OI.el('div', cls, prefix + op[1]));
          });
          if (res.ops.length > shown.length) box.append(OI.el('div', 'oi-study-diff-same', `… ${res.ops.length - shown.length} more lines`));
          out.append(box);
        },
      });
      copyBtn.disabled = !last.ok;
      saveToolVals(id, { a: oldText.value, b: newText.value });
      return last;
    }
    runBtn.addEventListener('click', calc);
    copyBtn.addEventListener('click', () => {
      if (last && last.ok) copyWithToast(`${last.headline}\n${last.code}`, 'Diff');
    });
    ctx.actions.append(runBtn, copyBtn);
    calc();
  }

  function buildReadability(ctx) {
    const id = 'readability';
    const vals = readToolVals(id, { text: DEFAULT_READABILITY_TEXT });
    let last = null;
    const text = makeTextarea(vals.text, 4, 'Text to score');
    addField(ctx.body, 'Paste text', text, 'oi-study-tool-readability-text');

    const runBtn = makeBtn('Score text', 'btn primary');
    const copyBtn = makeBtn('Copy result', 'btn slim');

    function calc() {
      last = readabilityScore(text.value);
      renderResultData(ctx.out, last, {
        afterRows(out, res) {
          if (!res.ok) return;
          const meter = OI.el('div', 'oi-study-meter oi-study-read-meter');
          meter.setAttribute('role', 'progressbar');
          meter.setAttribute('aria-valuemin', '0');
          meter.setAttribute('aria-valuemax', '100');
          meter.setAttribute('aria-valuenow', String(Math.max(0, Math.min(100, res.score))));
          meter.setAttribute('aria-valuetext', `Flesch ${res.score}, ${res.label}`);
          const fill = OI.el('span', '');
          fill.style.width = `${Math.max(0, Math.min(100, res.score))}%`;
          meter.append(fill);
          out.insertBefore(meter, out.children[1] || null);
        },
      });
      copyBtn.disabled = !last.ok;
      saveToolVals(id, { text: text.value });
      return last;
    }
    runBtn.addEventListener('click', calc);
    copyBtn.addEventListener('click', () => {
      if (last && last.ok) copyWithToast(resultText(last), 'Result');
    });
    ctx.actions.append(runBtn, copyBtn);
    calc();
  }

  const EXTRA_TOOLS = [
    { id: 'typingtest', name: 'Typing speed test', icon: '⌨️', summary: 'Compare typed text with a target line and report words per minute, accuracy and errors.', build: buildTypingTest },
    { id: 'datecalc', name: 'Date calculator', icon: '📅', summary: 'Count days, weeks and weekdays between two dates, and add or subtract days from a start date.', build: buildDateCalc },
    { id: 'prioritymatrix', name: 'Priority matrix', icon: '🎯', summary: 'Sort tasks into four quadrants by urgent and important flags. Do first, schedule, delegate or drop.', build: buildPriorityMatrix },
    { id: 'quadratic', name: 'Quadratic solver', icon: '📈', summary: 'Solve ax² + bx + c = 0 with real or complex roots, the vertex and the working steps.', build: buildQuadratic },
    { id: 'bionic', name: 'Bionic reading converter', icon: '👓', summary: 'Bold the first part of each word in pasted text. The output is Markdown that fits in a note.', build: buildBionic },
    { id: 'textdiff', name: 'Text diff checker', icon: '🔍', summary: 'Compare two blocks of text line by line and list what was added, removed or kept.', build: buildTextDiff },
    { id: 'readability', name: 'Readability scorer', icon: '📖', summary: 'Score pasted text with Flesch reading ease and a grade label to check how easy it is to read.', build: buildReadability },
  ];

  function buildMoreTools() {
    const section = OI.el('section', 'group oi-study-more');
    section.id = 'oi-study-more';
    section.append(OI.el('div', 'group-title', 'More study tools'));
    section.append(OI.el('p', 'hint', 'Seven extra tools from the 2.23 prototype round: typing, dates, priorities, quadratics, reading, text checks and readability.'));
    const grid = OI.el('div', 'oi-study-tools');
    EXTRA_TOOLS.forEach((def) => {
      const card = OI.el('article', 'oi-study-tool');
      card.id = 'oi-study-tool-' + def.id;
      card.dataset.oiTool = def.id;
      card.dataset.oiName = def.name;
      card.dataset.oiSummary = def.summary;
      const head = OI.el('div', 'oi-study-tool-head');
      const ico = OI.el('span', 'oi-study-tool-ico', def.icon);
      ico.setAttribute('aria-hidden', 'true');
      const title = OI.el('h4', 'oi-study-tool-title', def.name);
      head.append(ico, title);
      card.append(head);
      card.append(OI.el('p', 'oi-note', def.summary));
      const body = OI.el('div', 'oi-study-fields');
      const actions = OI.el('div', 'ov-row-actions oi-study-actions');
      const out = OI.el('div', 'ov-study-out oi-study-result');
      out.setAttribute('role', 'status');
      out.setAttribute('aria-live', 'polite');
      card.append(body, actions, out);
      try {
        def.build({ card, body, actions, out });
      } catch (err) {
        if (typeof console !== 'undefined' && console.error) console.error('[ideas-study] tool ' + def.id, err);
        out.append(OI.el('p', 'nt-modal-sub', 'This tool could not start. Reload the app and try again.'));
      }
      grid.append(card);
    });
    section.append(grid);
    return section;
  }

  function ensureMoreTools(host) {
    if (!moreSection) moreSection = buildMoreTools();
    if (moreSection.parentNode !== host) host.append(moreSection);
  }

  /* ---------- Main enhance loop ---------- */

  function enhance() {
    const host = studyHost();
    if (!host) return;
    const layout = host.querySelector('.ov-study-layout');
    if (!layout) return;
    if (!filterBox) filterBox = buildFilterBox();
    if (filterBox.nextElementSibling !== layout) host.insertBefore(filterBox, layout);
    ensureMoreTools(host);
    if (flashTextarea()) ensureFlashOpts(layout);
    if (timetrackerRows()) ensureTimetrackerBox(layout);
    ensureNoiseBox();
    applyFilter();
  }

  /* ---------- Event listeners (installed once) ---------- */

  function onFlashcardShortcutKey(event) {
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    const panel = OI.byId('panel-study');
    if (!panel || panel.hidden) return;
    if (document.querySelector('.nt-back')) return;
    if (!flashTextarea()) return;
    const target = event.target;
    if (target && target.closest && target.closest('input, textarea, select, [contenteditable="true"]')) return;
    if (event.key === ' ' && target && target.closest && target.closest('button, a, [role="button"]')) return;
    const host = studyHost();
    const out = host ? host.querySelector('.ov-study-out') : null;
    if (!out) return;
    const buttons = Array.from(out.querySelectorAll('.btn'));
    const findBtn = (label) => buttons.find((b) => b.textContent.trim().toLowerCase() === label.toLowerCase());
    if (event.key === ' ' || event.code === 'Space') {
      const show = findBtn('Show answer');
      const restart = findBtn('Restart deck');
      if (show) {
        event.preventDefault();
        show.click();
      } else if (restart) {
        event.preventDefault();
        restart.click();
      }
      return;
    }
    if (/^[1-4]$/.test(event.key)) {
      const labels = ['Again', 'Hard', 'Good', 'Easy'];
      const btn = findBtn(labels[Number(event.key) - 1]);
      if (btn) {
        event.preventDefault();
        btn.click();
      }
    }
  }

  function installListeners() {
    /* Persist the flashcard deck while the user types. */
    OI.on('#ovStudy_flashcards_cards', 'input', () => {
      const ta = flashTextarea();
      if (!ta) return;
      flash.deck = ta.value;
      saveFlash();
    });
    /* Keep the study goal progress in step with the rows. */
    OI.on('#ovStudy_timetracker_rows', 'input', () => {
      updateTTBox();
    });
    document.addEventListener('keydown', onFlashcardShortcutKey);

    /* Track ambient noise state for the sleep timer. */
    document.addEventListener('click', (event) => {
      const target = event.target && event.target.closest ? event.target.closest('.ov-noise button') : null;
      if (!target) return;
      const text = target.textContent.trim().toLowerCase();
      if (text === 'stop') {
        noiseKind = null;
        cancelNoiseSleep('');
        return;
      }
      if (text === 'white' || text === 'pink' || text === 'brown') {
        if (noiseKind === text) {
          noiseKind = null;
          cancelNoiseSleep('');
          return;
        }
        noiseKind = text;
        if (noiseSleepMins) startNoiseSleep();
        else refreshNoiseStatus();
      }
    });
  }

  function init() {
    if (!OH || typeof OH.parseFlashcards !== 'function') return;
    installParserWrap();
    installListeners();
    const host = studyHost();
    if (!host) return;
    enhance();
    if (typeof MutationObserver === 'function') {
      const observer = new MutationObserver(() => {
        enhance();
      });
      observer.observe(host, { childList: true });
    }
  }

  OI.ready(init);
})();
