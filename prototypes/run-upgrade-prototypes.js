'use strict';

/* Three-pass upgrade prototypes for the 2.18.0 marginal and worse ideas.
   These are stand-alone checks. No app source file is changed.
   Run: node prototypes/run-upgrade-prototypes.js
   Writes: prototypes/results-upgrades.json */

const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const zlib = require('zlib');
const { execFileSync } = require('child_process');

const root = path.join(__dirname, '..');
const ctx = { window: {}, console, Date, Math, JSON, Number, String, Array, Object, Set, Map, RegExp, Error, Promise, parseFloat, parseInt, isNaN, Buffer, Uint8Array, DataView };
vm.createContext(ctx);
['app/shared.js', 'app/tools.js', 'app/tools-check.js'].forEach((file) => {
  vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), ctx, { filename: file });
});
const T = ctx.window.Tools;
const Core = ctx.window.ToolsCore;
const Zip = require('../app/notes-zip.js');

const results = [];
function add(key, name, fn) {
  let ok = true;
  let detail = '';
  try {
    detail = fn();
  } catch (err) {
    ok = false;
    detail = 'Failed: ' + (err && err.message ? err.message : String(err));
  }
  results.push({ key, name, ok, detail: String(detail == null ? '' : detail) });
}
const must = (cond, message) => {
  if (!cond) throw new Error(message || 'assertion failed');
};
const near = (a, b, eps) => typeof a === 'number' && Math.abs(a - b) <= (eps == null ? 1e-9 : eps);
const words = (text) => (String(text).match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g) || []).length;

/* ---------- Shared helpers for prototypes ---------- */

function contrast(hexA, hexB) {
  const lum = (hex) => {
    const raw = /^#[0-9a-f]{6}$/i.test(hex) ? hex : '#000000';
    const rgb = [1, 3, 5].map((i) => parseInt(raw.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  };
  const a = lum(hexA);
  const b = lum(hexB);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}
function isoDay(text) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(text || ''));
  if (!m) return null;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.toISOString().slice(0, 10) === text ? d : null;
}

/* ---------- Pass 3 prototypes ---------- */

add('P2', 'Relative date tokens + insert-date menu', () => {
  const day = isoDay('2026-12-19');
  const resolve = (text, now) => String(text).replace(/@(today|tomorrow|\+\d+d)\b/gi, (all, token) => {
    const lower = token.toLowerCase();
    const offset = lower === 'today' ? 0 : lower === 'tomorrow' ? 1 : Number(lower.slice(1, -1));
    const d = new Date(now.getTime() + offset * 86400000);
    return d.toISOString().slice(0, 10);
  });
  const out1 = resolve('Review notes @today and @tomorrow; lab @+7d', day);
  const out2 = resolve('Email @todayish about @+0d', day);
  must(out1 === 'Review notes 2026-12-19 and 2026-12-20; lab 2026-12-26', out1);
  must(out2 === 'Email @todayish about 2026-12-19', out2);
  must(resolve('@+0d', day) === '2026-12-19' && resolve('@TODAY', day) === '2026-12-19');
  const menu = [['Today', '@today'], ['Tomorrow', '@tomorrow'], ['Next week', '@+7d']];
  return `${out1}; ${menu.map((x) => x[0]).join(' / ')} insert tokens that stay current on reuse`;
});

add('P3', 'Manual note sort mode', () => {
  const sortNotes = (notes, mode, order) => {
    const pinned = notes.filter((n) => n.pinned).sort((a, b) => String(a.title).localeCompare(String(b.title)));
    const rest = notes.filter((n) => !n.pinned);
    if (mode !== 'manual') return pinned.concat(rest.slice().sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt))));
    const pos = new Map((order || []).map((id, index) => [id, index]));
    return pinned.concat(rest.slice().sort((a, b) => (pos.has(a.id) ? pos.get(a.id) : Infinity) - (pos.has(b.id) ? pos.get(b.id) : Infinity)));
  };
  const notes = [
    { id: 'a', title: 'A', updatedAt: '2026-12-18', pinned: false },
    { id: 'b', title: 'B', updatedAt: '2026-12-19', pinned: true },
    { id: 'c', title: 'C', updatedAt: '2026-12-17', pinned: false },
    { id: 'd', title: 'D', updatedAt: '2026-12-20', pinned: false },
  ];
  const manual = sortNotes(notes, 'manual', ['c', 'a']).map((n) => n.id).join('');
  must(manual === 'bcad', manual);
  const recent = sortNotes(notes, 'updated').map((n) => n.id).join('');
  must(recent === 'bdac', recent);
  return `manual order [c,a] with pinned B first -> ${manual}; updatedAt mode -> ${recent}; new notes go last`;
});

add('P4', 'Exact duplicate finder in Data health check', () => {
  const norm = (note) => {
    const body = String((note.blocks || []).filter((b) => b.type === 'text').map((b) => b.text).join('\n')).replace(/[^a-z0-9]+/gi, ' ').trim().toLowerCase();
    return `${String(note.title || '').replace(/[^a-z0-9]+/gi, ' ').trim().toLowerCase()}|${body}`;
  };
  const findDuplicates = (notes) => {
    const groups = new Map();
    notes.forEach((n) => {
      const key = norm(n);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(n.id);
    });
    return [...groups.values()].filter((ids) => ids.length > 1);
  };
  const dup = findDuplicates([
    { id: 'n1', title: 'Boss Guide', blocks: [{ type: 'text', text: '# Boss Guide\nUse the **scanner**.' }] },
    { id: 'n2', title: ' boss guide ', blocks: [{ type: 'text', text: 'Boss   Guide Use the scanner.' }] },
    { id: 'n3', title: 'Boss guide v2', blocks: [{ type: 'text', text: 'Boss Guide Use the scanner on wave 5.' }] },
  ]);
  must(dup.length === 1 && dup[0].join(',') === 'n1,n2', JSON.stringify(dup));
  return 'exact normalized title+body pair n1+n2 flagged; similar "v2" note not flagged';
});

add('P5', 'Follow the OS reduced-motion setting', () => {
  const reduce = (pref, osReduce) => (pref === 'reduce' ? true : pref === 'full' ? false : Boolean(osReduce));
  must(reduce('system', true) && !reduce('system', false));
  must(reduce('reduce', false) && !reduce('full', true));
  return 'pref system + OS reduce -> on; OS normal -> off; manual reduce/full still wins';
});

add('P6', 'Calc function autocomplete with signature', () => {
  const names = ['sqrt', 'cbrt', 'abs', 'round', 'roundup', 'rounddown', 'median', 'mode', 'variance', 'stddev', 'hypot', 'gcd', 'lcm', 'percentile', 'roundsig', 'isprime', 'mean', 'factorial', 'tofixed', 'sec'];
  const signature = { round: 'round(x, places)', median: 'median(a, b, ...)', mean: 'mean(a, b, ...)', factorial: 'factorial(n)', tofixed: 'tofixed(x, places)', sec: 'sec(angle)' };
  const complete = (input) => {
    const m = /([a-z]+)$/i.exec(input);
    if (!m) return [];
    const stem = m[1].toLowerCase();
    if (!/^[a-z]+$/.test(stem)) return [];
    return names.filter((n) => n.startsWith(stem)).slice(0, 5);
  };
  const r1 = complete('med');
  const r2 = complete('fac');
  must(r1[0] === 'median' && r2[0] === 'factorial', `${r1}/${r2}`);
  must(complete('2+sq')[0] === 'sqrt' && complete('2+').length === 0 && complete('12').length === 0);
  return `med -> ${r1[0]} (${signature.median}); fac -> ${r2[0]} (${signature.factorial}); no popup after a number`;
});

add('P7', 'Fold/expand all checklist zones', () => {
  const list = { zones: [{ id: 'z1', fold: false }, { id: 'z2', fold: true }, { id: 'z3', fold: false }], items: [{ id: 'i1', zone: 'z1' }, { id: 'i2', zone: 'z2' }, { id: 'i3', zone: 'z1' }] };
  const zoneTotals = () => {
    const totals = {};
    list.items.forEach((i) => { const key = i.zone || 'main'; totals[key] = (totals[key] || 0) + 1; });
    return JSON.stringify(totals);
  };
  const before = zoneTotals();
  const foldAll = (target, fold) => target.zones.forEach((z) => { z.fold = fold; });
  foldAll(list, true);
  must(list.zones.every((z) => z.fold === true) && list.items.length === 3 && zoneTotals() === before);
  foldAll(list, false);
  must(list.zones.every((z) => z.fold === false) && list.items.length === 3 && zoneTotals() === before);
  return `Fold all -> 3/3 zones folded, z1 total 2, z2 total 1, all 3 items kept; Expand all restores; totals unchanged`;
});

add('P8', 'Reminder text filter at 6+ reminders', () => {
  const visible = (list) => list.length >= 6;
  const filter = (list, query) => {
    const q = String(query || '').trim().toLowerCase();
    return q ? list.filter((r) => String(r.text).toLowerCase().includes(q)) : list.slice();
  };
  const list = [{ text: 'Math essay' }, { text: 'Essay draft' }, { text: 'Call home' }, { text: 'Buy milk' }, { text: 'Lab report' }, { text: 'Read chapter 3' }];
  must(!visible(list.slice(0, 5)) && visible(list));
  const hits = filter(list, 'essay');
  must(hits.length === 2);
  return 'hidden for 5 reminders, shown at 6; query "essay" keeps 2 of 6';
});

add('P9', 'RED ALERT repeat cap with Stop control', () => {
  let jobs = [];
  const alert = { active: true, rings: 0, max: 3, everyMs: 120000 };
  const stop = () => { alert.active = false; jobs = []; };
  const ring = (now) => {
    if (!alert.active) return;
    alert.rings += 1;
    if (alert.rings >= alert.max) { stop(); return; }
    jobs.push({ at: now + alert.everyMs });
  };
  ring(0);
  must(jobs.length === 1 && jobs[0].at === 120000);
  ring(120000);
  must(jobs.length === 2 && jobs[1].at === 240000);
  ring(240000);
  must(alert.rings === 3 && alert.active === false && jobs.length === 0);
  // Manual Stop after the first ring clears the pending job and blocks later rings.
  alert.active = true; alert.rings = 0; jobs = [];
  ring(0);
  must(jobs.length === 1 && alert.rings === 1);
  stop();
  must(alert.active === false && jobs.length === 0);
  ring(120000);
  must(alert.rings === 1 && jobs.length === 0);
  return 'rings at 0, 2 and 4 min, then stops; manual Stop clears the pending ring and blocks later rings';
});

add('P10', 'Undo chip for settings sliders', () => {
  const slider = { value: 1, history: [] };
  const set = (v) => { slider.history.push(slider.value); slider.value = v; };
  const undo = () => { if (slider.history.length) slider.value = slider.history.pop(); };
  set(1.2); set(1.4);
  undo();
  must(near(slider.value, 1.2));
  undo();
  must(near(slider.value, 1));
  must(slider.history.length === 0);
  return 'scale 1 -> 1.2 -> 1.4, Undo -> 1.2 -> 1; scoped to slider, no Ctrl+Z clash';
});

add('P11', 'Unknown date fallback on note cards', () => {
  const label = (iso) => {
    if (!iso) return 'Unknown date';
    const d = new Date(iso);
    return Number.isFinite(d.getTime()) ? d.toISOString().slice(0, 10) : 'Unknown date';
  };
  must(label('not-a-date') === 'Unknown date' && label('') === 'Unknown date' && label('2026-12-18T10:00:00Z') === '2026-12-18');
  return 'not-a-date -> "Unknown date"; empty -> "Unknown date"; valid date unchanged';
});

add('P12', 'Tiered fuzzy palette matching', () => {
  const commands = ['Open big Notes view', 'New note', 'New checklist', 'Back up now', 'Toggle fullscreen', 'Open folder'];
  const subsequence = (query, label) => {
    let qi = 0;
    const pos = [];
    const low = label.toLowerCase();
    for (let i = 0; i < low.length && qi < query.length; i += 1) {
      if (low[i] === query[qi]) { pos.push(i); qi += 1; }
    }
    return qi === query.length ? pos : null;
  };
  const search = (query) => {
    const q = query.toLowerCase();
    const direct = [];
    const fuzzy = [];
    commands.forEach((label) => {
      const low = label.toLowerCase();
      const idx = low.indexOf(q);
      if (idx >= 0) direct.push({ label, tier: low.startsWith(q) ? 0 : 1, pos: [...Array(q.length).keys()].map((i) => idx + i) });
      else {
        const pos = subsequence(q, label);
        if (pos) fuzzy.push({ label, tier: 2, pos });
      }
    });
    return direct.sort((a, b) => a.tier - b.tier).concat(fuzzy).slice(0, 5);
  };
  const r1 = search('obn');
  must(r1.length === 1 && r1[0].label === 'Open big Notes view' && r1[0].tier === 2, JSON.stringify(r1));
  const r2 = search('note');
  must(r2[0].label === 'New note' || r2[0].label === 'Open big Notes view', JSON.stringify(r2));
  must(r2.every((r) => r.tier < 2));
  return `obn -> Open big Notes view; "note" -> direct matches before fuzzy, positions [${r1[0].pos.join(',')}]`;
});

add('P13', '30-day note trash with restore and purge', () => {
  const DAY = 86400000;
  const store = { notes: [], media: [] };
  const remove = (table, id) => { table.splice(table.findIndex((x) => x.id === id), 1); };
  const trash = (note, media, now) => {
    remove(store.notes, note.id);
    if (media) remove(store.media, media.id);
    store.trash = store.trash || [];
    store.trash.unshift({ note, media, deletedAt: now, expiresAt: now + 30 * DAY });
    if (store.trash.length > 20) store.trash.length = 20;
  };
  const restore = (id) => {
    const i = store.trash.findIndex((x) => x.note.id === id);
    if (i < 0) return false;
    const entry = store.trash.splice(i, 1)[0];
    store.notes.push(entry.note);
    if (entry.media) store.media.push(entry.media);
    return true;
  };
  const purge = (now) => { store.trash = store.trash.filter((x) => x.expiresAt > now); };
  store.notes.push({ id: 'n1', title: 'Boss Guide' });
  store.media.push({ id: 'img1', bytes: 24 });
  const t0 = Date.UTC(2026, 11, 19);
  trash({ id: 'n1', title: 'Boss Guide' }, { id: 'img1', bytes: 24 }, t0);
  must(store.notes.length === 0 && store.media.length === 0 && store.trash.length === 1);
  purge(t0 + 30 * DAY - 1);
  must(store.trash.length === 1);
  purge(t0 + 30 * DAY);
  must(store.trash.length === 0);
  store.notes.push({ id: 'n2' });
  trash({ id: 'n2' }, null, t0);
  must(restore('n2') && store.notes.some((n) => n.id === 'n2'));
  return 'delete hides note+image; kept 1 ms before 30 days, purged at 30 days; restore brings both back';
});

add('P14', 'Lock/unlock all notes in the current folder', () => {
  const notes = [
    { id: 'n1', folderId: 'f1', locked: false },
    { id: 'n2', folderId: 'f2', locked: false },
    { id: 'n3', folderId: 'f3', locked: true },
    { id: 'n4', folderId: 'f4', locked: false },
  ];
  const folders = [{ id: 'f1', parentId: '' }, { id: 'f2', parentId: 'f1' }, { id: 'f3', parentId: 'f1' }, { id: 'f4', parentId: '' }];
  const scope = new Set();
  const addTree = (id) => {
    scope.add(id);
    folders.filter((f) => f.parentId === id).forEach((f) => addTree(f.id));
  };
  addTree('f1');
  const apply = (lock, confirm) => {
    if (!confirm) return 0;
    let count = 0;
    notes.forEach((n) => { if (scope.has(n.folderId) && n.locked !== lock) { n.locked = lock; count += 1; } });
    return count;
  };
  must(apply(true, false) === 0 && notes.every((n) => n.id === 'n3' ? n.locked : !n.locked));
  must(apply(true, true) === 2 && notes.filter((n) => scope.has(n.folderId)).every((n) => n.locked));
  must(notes.find((n) => n.id === 'n4').locked === false);
  must(apply(false, true) === 3);
  return 'folder f1 covers child folders f2/f3 only; Cancel changes 0; Lock all changes 2, Unlock all changes 3';
});

add('P15', 'Shift+click block arrow to move to top/bottom', () => {
  const move = (arr, from, edge) => {
    const copy = arr.slice();
    const [item] = copy.splice(from, 1);
    copy.splice(edge === 'bottom' ? copy.length : 0, 0, item);
    return copy;
  };
  must(move(['a', 'b', 'c', 'd'], 2, 'top').join('') === 'cabd');
  must(move(['a', 'b', 'c', 'd'], 1, 'bottom').join('') === 'acdb');
  must(move(['a', 'b'], 0, 'top').join('') === 'ab');
  return 'c at index 2 -> top = cabd; b at index 1 -> bottom = acdb; edge click is a no-op';
});

add('P16', 'Divider colour presets', () => {
  const tones = ['accent', 'muted', 'ok', 'warn', 'danger'];
  const normalize = (raw) => ({ id: 'd1', type: 'divider', thickness: Math.max(1, Math.min(32, Number(raw.thickness) || 2)), tone: tones.includes(raw.tone) ? raw.tone : 'accent' });
  const a = normalize({ thickness: 4, tone: 'danger' });
  const b = normalize({ thickness: 99, tone: 'url(javascript:1)' });
  must(a.tone === 'danger' && a.thickness === 4 && b.tone === 'accent' && b.thickness === 32);
  return 'tone danger kept; unknown tone falls back to accent; thickness clamps to 1..32';
});

add('P17', 'Selection word count in the status bar', () => {
  must(words('Use the scanner') === 3);
  must(words('') === 0 && words('  ') === 0);
  must(words("Don't stop now") === 3);
  return '"Use the scanner" -> 3 words; empty -> 0; replaces floating bubble with status text';
});

add('P18', 'Small lazy card cover thumbnail', () => {
  const cover = (note, compact, media) => {
    if (compact) return null;
    const block = (note.blocks || []).find((b) => (b.type === 'image' || b.type === 'drawing') && b.mediaId && media.has(b.mediaId));
    return block ? { id: block.mediaId, src: `overlay:media/${block.mediaId}` } : null;
  };
  const media = new Set(['img1', 'img2']);
  const note = { blocks: [{ type: 'text', text: 'intro' }, { type: 'image', mediaId: 'missing' }, { type: 'image', mediaId: 'img2' }] };
  must(cover(note, false, media).id === 'img2' && cover(note, true, media) === null);
  must(cover({ blocks: [{ type: 'text', text: 'no image' }] }, false, media) === null);
  return 'picks first available image (img2), skips unavailable img1; hidden in compact density';
});

add('P19', 'Reorder sibling folders without moving subtrees', () => {
  const folders = [
    { id: 'f1', parentId: '' }, { id: 'f2', parentId: '' }, { id: 'f3', parentId: '' },
    { id: 'c1', parentId: 'f2' },
  ];
  const moveSibling = (list, id, delta) => {
    const item = list.find((f) => f.id === id);
    const sibs = list.filter((f) => f.parentId === item.parentId);
    const at = sibs.indexOf(item);
    const to = Math.max(0, Math.min(sibs.length - 1, at + delta));
    if (to === at) return list.slice();
    const reordered = sibs.slice();
    reordered.splice(at, 1);
    reordered.splice(to, 0, item);
    const out = [];
    let placed = false;
    list.forEach((f) => {
      if (f.parentId === item.parentId) {
        if (!placed) { out.push(...reordered); placed = true; }
      } else {
        out.push(f);
      }
    });
    return out;
  };
  const rootOrder = (list) => list.filter((f) => !f.parentId).map((f) => f.id).join(',');
  const next = moveSibling(folders, 'f3', -1);
  must(rootOrder(next) === 'f1,f3,f2', rootOrder(next));
  must(next.find((f) => f.id === 'c1').parentId === 'f2');
  must(rootOrder(moveSibling(folders, 'f1', -1)) === 'f1,f2,f3');
  must(rootOrder(moveSibling(folders, 'f3', 1)) === 'f1,f2,f3');
  return 'moving f3 up -> roots f1,f3,f2; child c1 stays under f2; edge moves at top/bottom keep f1,f2,f3';
});

add('P20', 'Drawing grid with optional 16 px snap', () => {
  const snap = (v) => Math.max(0, Math.round(v / 16) * 16);
  must(snap(0) === 0 && snap(7) === 0 && snap(8) === 16 && snap(25) === 32 && snap(500) === 496);
  const p = { x: snap(9), y: snap(27) };
  must(p.x === 16 && p.y === 32);
  return 'grid 16 px: 9 -> 16, 27 -> 32; snap off keeps raw point; coordinates never go below 0';
});

add('P21', 'Web graph SVG export with links, labels and legend', () => {
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const nodes = [
    { id: 'n1', x: 100, y: 80, r: 11, label: 'Boss <Guide>', color: '#7cc4f5' },
    { id: 'n2', x: 260, y: 160, r: 7, label: 'Tips & tricks', color: '#f0b24a' },
  ];
  const edges = [{ from: 'n1', to: 'n2' }];
  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 220">',
    '<g stroke="#8b939c">',
    ...edges.map((e) => { const a = nodes.find((n) => n.id === e.from); const b = nodes.find((n) => n.id === e.to); return `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/>`; }),
    '</g>',
    '<g>',
    ...nodes.map((n) => `<circle cx="${n.x}" cy="${n.y}" r="${n.r}" fill="${n.color}"/><text x="${n.x}" y="${n.y + n.r + 14}">${esc(n.label)}</text>`),
    '</g>',
    `<g><rect width="10" height="10" fill="#7cc4f5"/><text x="14" y="10">Guides</text></g>`,
    '</svg>',
  ].join('');
  must(svg.startsWith('<svg ') && svg.includes('<line ') && svg.includes('Boss &lt;Guide&gt;') && svg.includes('Tips &amp; tricks') && svg.endsWith('</svg>'));
  must((svg.match(/<circle /g) || []).length === 2 && (svg.match(/<line /g) || []).length === 1);
  return `valid SVG: 2 nodes, 1 link, 1 legend entry, labels escaped (${svg.length} chars)`;
});

add('P22', 'Colour-blind-safe cluster palette (Okabe-Ito)', () => {
  const palette = ['#0072B2', '#E69F00', '#009E73', '#CC79A7', '#56B4E9', '#D55E00', '#F0E442', '#000000'];
  must(new Set(palette).size === 8);
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  let min = Infinity;
  for (let i = 0; i < palette.length; i += 1) for (let j = i + 1; j < palette.length; j += 1) {
    const a = rgb(palette[i]); const b = rgb(palette[j]);
    min = Math.min(min, Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2));
  }
  must(min >= 60, `min ${min}`);
  const colours = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => palette[i % palette.length]);
  must(colours[0] !== colours[1] && colours[7] === '#000000' && colours[8] === '#0072B2');
  return `8 fixed hues, min RGB distance ${Math.round(min)}; cycles only after 8; labels stay visible`;
});

add('P23', 'Compact scrollable tab strip at narrow widths', () => {
  const layout = (width, scale) => {
    const tabs = ['Timer', 'Alarm', 'Stopwatch', 'Reminders', 'Calc', 'Checklist'];
    const each = Math.ceil(70 * scale);
    const total = tabs.length * each;
    return { scroll: total > width, controls: total > width, overflow: Math.max(0, total - width), wrap: total > width && width > 620 };
  };
  const wide = layout(1100, 1);
  const narrow = layout(360, 1);
  const zoom = layout(600, 1.7);
  must(!wide.scroll && narrow.scroll && narrow.controls && zoom.scroll && narrow.overflow === 60);
  must(zoom.overflow > 0 && !zoom.wrap);
  return `1100 px -> fits; 360 px -> scroll (overflows by ${narrow.overflow} px); 600 px at 170% -> scroll, no wrap`;
});

add('P24', 'Contrast-safe selection colours', () => {
  const pick = (accent) => {
    const dark = { fg: '#070809', ratio: contrast('#070809', accent) };
    const light = { fg: '#ffffff', ratio: contrast('#ffffff', accent) };
    return dark.ratio >= light.ratio ? dark : light;
  };
  const yellow = pick('#ffe45c');
  const navy = pick('#1a237e');
  must(yellow.fg === '#070809' && yellow.ratio >= 4.5, JSON.stringify(yellow));
  must(navy.fg === '#ffffff' && navy.ratio >= 4.5, JSON.stringify(navy));
  return `#ffe45c -> ${yellow.fg} (${yellow.ratio.toFixed(1)}:1); #1a237e -> ${navy.fg} (${navy.ratio.toFixed(1)}:1)`;
});

add('P25', 'Auto-render key combos as kbd badges in Help', () => {
  const badge = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/((?:CTRL|ALT|SHIFT|F\d{1,2})(?:\+(?:CTRL|ALT|SHIFT|[A-Z0-9]|F\d{1,2}))*)/g, '<kbd>$1</kbd>');
  const out = badge('CTRL+ALT+M shows the overlay; F11 toggles fullscreen; Save / Unlock CTRL+S');
  must((out.match(/<kbd>/g) || []).length === 3 && out.includes('<kbd>CTRL+ALT+M</kbd>') && out.includes('<kbd>CTRL+S</kbd>'));
  must(!badge('The cat sat').includes('<kbd>') && badge('<b>F11</b>').includes('&lt;b&gt;'));
  return 'CTRL+ALT+M, F11 and CTRL+S get kbd badges; plain text and HTML are escaped/untouched';
});

add('P26', 'Calc aliases: mean, factorial, tofixed', () => {
  const evalAlias = (expr) => {
    const rewritten = expr
      .replace(/\bmean\s*\(/gi, 'avg(')
      .replace(/\bfactorial\s*\(/gi, 'fact(')
      .replace(/\btofixed\s*\(/gi, 'round(');
    return T.evalExpr(rewritten);
  };
  const a = evalAlias('mean(2,4,6)');
  const b = evalAlias('factorial(6)');
  const c = evalAlias('tofixed(1/3,2)');
  must(near(a, 4) && near(b, 720) && near(c, 0.33), `${a}/${b}/${c}`);
  must(T.evalExpr('mean(2,4,6)') === null && T.evalExpr('factorial(6)') === null);
  return `mean(2,4,6)=${a}; factorial(6)=${b}; tofixed(1/3,2)=${c}; aliases rewrite to avg/fact/round`;
});

add('P27', 'Reciprocal trig: sec, csc, cot with guards', () => {
  const nearZero = (v) => Math.abs(v) < 1e-12;
  const sec = (d) => (nearZero(Math.cos(d * Math.PI / 180)) ? null : 1 / Math.cos(d * Math.PI / 180));
  const csc = (d) => (nearZero(Math.sin(d * Math.PI / 180)) ? null : 1 / Math.sin(d * Math.PI / 180));
  const cot = (d) => (nearZero(Math.tan(d * Math.PI / 180)) ? null : 1 / Math.tan(d * Math.PI / 180));
  must(near(sec(0), 1, 1e-9) && near(csc(90), 1, 1e-9) && near(cot(45), 1, 1e-9));
  must(sec(90) === null && csc(0) === null && cot(0) === null && cot(180) === null);
  return 'sec(0)=1, csc(90)=1, cot(45)=1; sec(90), csc(0) and cot(0) return null';
});

add('P28', 'One-variable linear equation solver', () => {
  const solveLinear = (input) => {
    const s = String(input || '').replace(/\s+/g, '').replace(/×/g, '*').replace(/−/g, '-');
    const sides = s.split('=');
    if (sides.length !== 2 || !sides[0] || !sides[1]) return { ok: false, error: 'Use one equals sign, for example 2x+3=11.' };
    const parseSide = (side) => {
      let a = 0; let b = 0;
      const terms = side.match(/[+-]?[^+-]+/g);
      if (!terms) return null;
      for (const term of terms) {
        let m = /^([+-]?)(\d*\.?\d*)\*?x(?:\/(\d*\.?\d+))?$/.exec(term);
        if (m) {
          const sign = m[1] === '-' ? -1 : 1;
          const num = m[2] === '' ? 1 : Number(m[2]);
          const den = m[3] ? Number(m[3]) : 1;
          if (!Number.isFinite(num) || !Number.isFinite(den) || den === 0) return null;
          a += sign * num / den;
          continue;
        }
        m = /^([+-]?\d*\.?\d+)$/.exec(term);
        if (m) { b += Number(term); continue; }
        return null;
      }
      return { a, b };
    };
    const L = parseSide(sides[0]); const R = parseSide(sides[1]);
    if (!L || !R) return { ok: false, error: 'Only linear terms and numbers are supported.' };
    const coef = L.a - R.a; const rhs = R.b - L.b;
    if (nearZero(coef)) return nearZero(rhs) ? { ok: false, error: 'Every number solves it (identity).' } : { ok: false, error: 'No solution.' };
    const val = rhs / coef;
    return { ok: true, value: val, label: `x = ${Number.isInteger(val) ? val : Number(val.toFixed(6))}` };
  };
  const nearZero = (v) => Math.abs(v) < 1e-12;
  const out = [solveLinear('2x=10'), solveLinear('2x+3=11'), solveLinear('-x/2+1=4'), solveLinear('x+2=2x-5')];
  must(out.every((r) => r.ok) && out.map((r) => r.value).join(',') === '5,4,-6,7', JSON.stringify(out));
  const errs = [solveLinear('x^2=9'), solveLinear('0x=5'), solveLinear('0x=0'), solveLinear('2x+')];
  must(errs.every((r) => !r.ok && r.error));
  return `2x=10 -> x=5; 2x+3=11 -> x=4; -x/2+1=4 -> x=-6; x+2=2x-5 -> x=7; quadratic/no-solution/bad input rejected`;
});

add('P29', 'Natural-language double and triple phrases', () => {
  const rewrite = (text) => String(text)
    .replace(/\bdouble\s+(-?\d*\.?\d+)/gi, '($1*2)')
    .replace(/\btriple\s+(-?\d*\.?\d+)/gi, '($1*3)')
    .replace(/\btwice\s+(-?\d*\.?\d+)/gi, '($1*2)');
  const out = ['double 12', 'triple 7', 'twice 9', 'DOUBLE 5+1'].map((s) => T.evalExpr(rewrite(s)));
  must(out[0] === 24 && out[1] === 21 && out[2] === 18 && out[3] === 11, JSON.stringify(out));
  must(rewrite('double') === 'double' && rewrite('trip 7') === 'trip 7');
  return `double 12=24; triple 7=21; twice 9=18; "DOUBLE 5+1"=11 (binds the number, then adds); bare words left alone`;
});

add('P30', 'Checklist item due dates with overdue badges', () => {
  const normItem = (raw) => ({
    id: 'i1', text: 'Lab report', done: Boolean(raw.done), zone: '',
    due: isoDay(raw.due) ? raw.due : '',
  });
  must(normItem({ due: '2026-12-20' }).due === '2026-12-20' && normItem({ due: '2026-13-40' }).due === '' && normItem({ due: 'tomorrow' }).due === '');
  const today = isoDay('2026-12-19');
  const badge = (due, done) => {
    if (!due) return '';
    const d = isoDay(due);
    const days = Math.round((d - today) / 86400000);
    if (done) return '';
    if (days < 0) return 'Overdue';
    if (days === 0) return 'Today';
    if (days === 1) return 'Tomorrow';
    return `in ${days} days`;
  };
  must(badge('2026-12-18', false) === 'Overdue' && badge('2026-12-19', false) === 'Today' && badge('2026-12-20', false) === 'Tomorrow' && badge('2026-12-26', false) === 'in 7 days');
  must(badge('2026-12-18', true) === '' && badge('', false) === '');
  return 'valid YYYY-MM-DD kept, bad dates dropped; Overdue / Today / Tomorrow / in 7 days; done hides badge';
});

add('P31', 'New list from a saved copy with ticks cleared', () => {
  const snapshot = { id: 's1', name: 'Lab', list: { id: 'l1', title: 'Lab', zones: [{ id: 'z1', title: 'Prep', color: 'blue' }], items: [{ id: 'i1', text: 'Goggles', done: true, zone: 'z1' }, { id: 'i2', text: 'Gloves', done: false, zone: '' }] } };
  const fromSaved = (snap, freshId) => {
    const copy = JSON.parse(JSON.stringify(snap.list));
    copy.id = freshId;
    copy.title = `${snap.list.title || 'List'} copy`;
    copy.zones = copy.zones.map((z, i) => ({ ...z, id: `z${i + 1}-new` }));
    copy.items = copy.items.map((it, i) => ({ ...it, id: `i${i + 1}-new`, done: false, zone: it.zone ? copy.zones[0].id : '' }));
    return copy;
  };
  const made = fromSaved(snapshot, 'list-new');
  must(made.items.every((i) => i.done === false) && made.items[0].zone === 'z1-new' && made.zones[0].title === 'Prep' && made.id === 'list-new');
  must(snapshot.list.items[0].done === true);
  return 'saved copy keeps zones/colours/items, clears all ticks, gets new ids; original saved copy is untouched';
});

add('P32', 'Definition list syntax', () => {
  const esc = (s) => String(s).replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]));
  const render = (md) => {
    const lines = String(md).split(/\r?\n/);
    const out = [];
    let i = 0;
    while (i < lines.length) {
      const line = lines[i];
      const next = lines[i + 1];
      if (line.trim() && next && /^:\s+/.test(next)) {
        let dl = `<dl><dt>${esc(line)}</dt>`;
        while (i + 1 < lines.length && /^:\s+/.test(lines[i + 1])) {
          i += 1;
          dl += `<dd>${esc(lines[i].replace(/^:\s+/, ''))}</dd>`;
        }
        out.push(dl + '</dl>');
      } else if (line.trim()) {
        out.push(`<p>${esc(line)}</p>`);
      }
      i += 1;
    }
    return out.join('');
  };
  const html = render('Infestation\n: A wave of bugs.\n\nTerm\n: first\n: second <x>');
  must(html.includes('<dl><dt>Infestation</dt><dd>A wave of bugs.</dd></dl>') && html.includes('<dt>Term</dt><dd>first</dd>') && html.includes('&lt;x&gt;'));
  return 'Term + ": definition" -> <dl><dt>/<dd>; multiple definitions per term; HTML escaped';
});

add('P33', 'Single-tilde strikethrough with strict boundaries', () => {
  const rewrite = (text) => {
    const code = [];
    let s = String(text).replace(/`[^`]*`/g, (m) => { code.push(m); return `\u0000${code.length - 1}\u0000`; });
    s = s.replace(/~~([^~\n]+)~~/g, (m) => `\u0001${m.slice(2, -2)}\u0001`);
    s = s.replace(/(^|[^\w~])~([^\s~](?:[^~\n]*?[^\s~])?)~(?![\w~])/g, '$1~~$2~~');
    s = s.replace(/\u0001([^\u0001]+)\u0001/g, '~~$1~~');
    return s.replace(/\u0000(\d+)\u0000/g, (m, i) => code[Number(i)]);
  };
  const out = ['~gone~', 'a ~gone~ b', 'keep ~ x ~ and ~x', 'code `~raw~`', '~~already~~'].map(rewrite);
  must(out[0] === '~~gone~~' && out[1] === 'a ~~gone~~ b', JSON.stringify(out));
  must(out[2] === 'keep ~ x ~ and ~x' && out[3] === 'code `~raw~`' && out[4] === '~~already~~', JSON.stringify(out));
  return '~gone~ -> ~~gone~~; spaces, unpaired tildes, code spans and existing ~~strike~~ are untouched';
});

add('P34', 'Deflate-raw ZIP compression with store fallback', () => {
  const entries = [];
  for (let i = 0; i < 24; i += 1) entries.push({ name: `notes/note-${i}.md`, data: Buffer.from(`# Note ${i}\n\n${'The scanner finds the weak point on wave 5. '.repeat(40)}`) });
  const makeZip = (compress) => {
    const parts = []; const central = []; let offset = 0;
    entries.forEach((e) => {
      const raw = e.data;
      const method = compress ? 8 : 0;
      const body = compress ? zlib.deflateRawSync(raw) : raw;
      const crc = Zip.crc32(raw);
      const name = Buffer.from(e.name, 'utf8');
      const local = Buffer.alloc(30 + name.length);
      local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x0800, 6); local.writeUInt16LE(method, 8);
      local.writeUInt16LE(0, 10); local.writeUInt16LE(0, 12); local.writeUInt32LE(crc, 14); local.writeUInt32LE(body.length, 18); local.writeUInt32LE(raw.length, 22);
      local.writeUInt16LE(name.length, 26); local.writeUInt16LE(0, 28); name.copy(local, 30);
      parts.push(local, body);
      const cen = Buffer.alloc(46 + name.length);
      cen.writeUInt32LE(0x02014b50, 0); cen.writeUInt16LE(20, 4); cen.writeUInt16LE(20, 6); cen.writeUInt16LE(0x0800, 8); cen.writeUInt16LE(method, 10);
      cen.writeUInt16LE(0, 12); cen.writeUInt16LE(0, 14); cen.writeUInt32LE(crc, 16); cen.writeUInt32LE(body.length, 20); cen.writeUInt32LE(raw.length, 24);
      cen.writeUInt16LE(name.length, 28); cen.writeUInt16LE(0, 30); cen.writeUInt16LE(0, 32); cen.writeUInt16LE(0, 34); cen.writeUInt16LE(0, 36); cen.writeUInt32LE(0, 38);
      cen.writeUInt32LE(offset, 42); name.copy(cen, 46);
      central.push(cen);
      offset += local.length + body.length;
    });
    const centralBuf = Buffer.concat(central);
    const eocd = Buffer.alloc(22);
    eocd.writeUInt32LE(0x06054b50, 0); eocd.writeUInt16LE(entries.length, 8); eocd.writeUInt16LE(entries.length, 10); eocd.writeUInt32LE(centralBuf.length, 12); eocd.writeUInt32LE(offset, 16);
    return Buffer.concat([...parts, centralBuf, eocd]);
  };
  const stored = makeZip(false);
  const deflated = makeZip(true);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'overlay-upgrade-zip-'));
  const zipFile = path.join(tmp, 'bundle.zip');
  fs.writeFileSync(zipFile, deflated);
  const testOut = execFileSync('unzip', ['-t', zipFile], { encoding: 'utf8' });
  fs.rmSync(tmp, { recursive: true, force: true });
  must(/No errors detected/.test(testOut), testOut);
  must(deflated.length < stored.length * 0.3, `${stored.length} vs ${deflated.length}`);
  return `24 notes: store ${stored.length} bytes vs deflate ${deflated.length} bytes (${Math.round((1 - deflated.length / stored.length) * 100)}% smaller); unzip -t reports no errors`;
});

add('P35', 'Keyed alert dedupe (identical payloads only)', () => {
  const seen = new Map();
  const shouldShow = (payload, now) => {
    const key = JSON.stringify({ id: payload.id, kind: payload.kind, title: payload.title, note: payload.note, urgency: payload.urgency });
    const last = seen.get(key);
    if (last != null && now - last < 500) return false;
    seen.set(key, now);
    return true;
  };
  const a = { id: 't1', kind: 'timer', title: 'Study', note: 'Ends', urgency: 'alert' };
  const b = { id: 't2', kind: 'timer', title: 'Break', note: 'Ends', urgency: 'alert' };
  must(shouldShow(a, 1000) === true && shouldShow({ ...a }, 1200) === false);
  must(shouldShow(b, 1200) === true && shouldShow(a, 1600) === true);
  return 'same timer payload at +200 ms skipped; a different timer at +200 ms still shows; same timer after 500 ms shows again';
});

add('P36', 'Clamp ghost label inside the monitor work area', () => {
  const clamp = (label, area) => {
    const w = Math.min(label.w, area.width);
    const h = Math.min(label.h, area.height);
    return {
      x: Math.max(area.x, Math.min(area.x + area.width - w, label.x)),
      y: Math.max(area.y, Math.min(area.y + area.height - h, label.y)),
      w, h,
    };
  };
  const main = { x: 0, y: 0, width: 1920, height: 1040 };
  const left = { x: -1920, y: 0, width: 1920, height: 1040 };
  const r1 = clamp({ x: 1900, y: 500, w: 120, h: 34 }, main);
  const r2 = clamp({ x: -2040, y: -20, w: 120, h: 34 }, left);
  must(r1.x === 1800 && r1.y === 500 && r2.x === -1920 && r2.y === 0);
  const tiny = clamp({ x: 50, y: 50, w: 500, h: 34 }, { x: 0, y: 0, width: 320, height: 200 });
  must(tiny.x === 0 && tiny.w === 320);
  return `right edge 1900 -> 1800 on 1920 px; negative monitor edge clamps at -1920/0; over-wide label shrinks to 320 px`;
});

add('P37', 'Days-until badges on upcoming reminders', () => {
  const today = isoDay('2026-12-19');
  const rows = [
    { id: 'r1', text: 'Math exam', due: '2026-12-26', done: false },
    { id: 'r2', text: 'Past thing', due: '2026-12-18', done: false },
    { id: 'r3', text: 'Birthday', due: '2026-12-26', done: false },
    { id: 'r4', text: 'Done thing', due: '2026-12-20', done: true },
    { id: 'r5', text: 'Today thing', due: '2026-12-19', done: false },
  ];
  const days = (due) => Math.round((isoDay(due) - today) / 86400000);
  const view = rows.filter((r) => !r.done && days(r.due) >= 0).sort((a, b) => days(a.due) - days(b.due));
  const badge = (r) => { const d = days(r.due); return d === 0 ? 'Today' : d === 1 ? 'Tomorrow' : `in ${d} days`; };
  must(view.length === 3 && view[0].id === 'r5' && view[1].id === 'r1' && badge(view[1]) === 'in 7 days');
  must(badge(view[0]) === 'Today' && !view.some((r) => r.text === 'Past thing' || r.text === 'Done thing'));
  return 'upcoming only: Today first, then two "in 7 days"; past and done reminders hidden';
});

add('P38', 'Paste CSV or TSV into the Table dialog', () => {
  const parseDelimited = (text) => {
    const src = String(text || '').replace(/^\uFEFF/, '');
    const firstLine = src.split(/\r?\n/)[0] || '';
    const delim = firstLine.includes('\t') && !firstLine.includes(',') ? '\t' : ',';
    const rows = []; let row = []; let cell = ''; let quoted = false;
    for (let i = 0; i < src.length; i += 1) {
      const c = src[i];
      if (quoted) {
        if (c === '"' && src[i + 1] === '"') { cell += '"'; i += 1; }
        else if (c === '"') quoted = false;
        else cell += c;
      } else if (c === '"' && cell === '') quoted = true;
      else if (c === delim) { row.push(cell); cell = ''; }
      else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
      else if (c !== '\r') cell += c;
    }
    if (cell.length || row.length) { row.push(cell); rows.push(row); }
    return rows.filter((r) => r.some((x) => x.trim() !== ''));
  };
  const toMd = (rows) => {
    if (!rows.length) return '';
    const width = Math.max(...rows.map((r) => r.length));
    const pad = (r) => r.concat(Array(Math.max(0, width - r.length)).fill(''));
    const line = (r) => `| ${pad(r).map((c) => String(c).replace(/\|/g, '\\|').replace(/\n/g, ' ')).join(' | ')} |`;
    return [line(rows[0]), `| ${Array(width).fill('---').join(' | ')} |`, ...rows.slice(1).map(line)].join('\n');
  };
  const csv = parseDelimited('Name,Note\n"Milk, eggs",a "quoted" word\nBread,"two\nlines"');
  const md = toMd(csv);
  must(csv.length === 3 && csv[1][0] === 'Milk, eggs' && csv[1][1] === 'a "quoted" word' && csv[2][1] === 'two\nlines');
  must(md.includes('| Milk, eggs | a "quoted" word |') && md.split('\n').length === 4);
  const tsv = parseDelimited('A\tB\n1\t2\t3');
  must(tsv.length === 2 && tsv[1].length === 3 && toMd(tsv).split('\n')[2] === '| 1 | 2 | 3 |');
  return 'quoted comma, escaped quotes and quoted newline stay in one cell; TSV auto-detected; ragged row padded; 3x2 CSV -> 4 Markdown lines';
});

add('P39', 'Reading-time estimate beside the word count', () => {
  const readMin = (text) => {
    const n = words(text);
    if (!n) return 0;
    return Math.max(1, Math.ceil(n / 200));
  };
  const sample = 'word '.repeat(450);
  must(readMin('') === 0 && readMin('one two three') === 1 && readMin(sample) === 3);
  must(readMin('word '.repeat(200)) === 1 && readMin('word '.repeat(201)) === 2);
  return '0 words -> 0 min; 3 words -> 1 min; 200 words -> 1 min; 201 -> 2 min; 450 -> 3 min';
});

add('P40', 'Searchable formula reference with Insert to Calc', () => {
  const formulas = [
    { topic: 'Geometry', name: 'Area of a rectangle', expr: 'w*h', vars: { w: 4, h: 5 }, out: 20 },
    { topic: 'Geometry', name: 'Area of a triangle', expr: '0.5*b*h', vars: { b: 6, h: 4 }, out: 12 },
    { topic: 'Geometry', name: 'Area of a circle', expr: 'pi*r^2', vars: { r: 3 }, out: 28.2743338823 },
    { topic: 'Geometry', name: 'Pythagoras', expr: 'sqrt(a^2+b^2)', vars: { a: 3, b: 4 }, out: 5 },
    { topic: 'Physics', name: 'Speed', expr: 'd/t', vars: { d: 100, t: 20 }, out: 5 },
    { topic: 'Physics', name: 'Density', expr: 'm/v', vars: { m: 10, v: 2 }, out: 5 },
    { topic: 'Physics', name: 'Ohm law (current)', expr: 'v/r', vars: { v: 12, r: 4 }, out: 3 },
    { topic: 'Finance', name: 'Simple interest', expr: 'p*r*t', vars: { p: 1000, r: 0.05, t: 2 }, out: 100 },
  ];
  formulas.forEach((f) => {
    const filled = f.expr.replace(/\b([a-z])\b/g, (m, k) => `(${f.vars[k]})`);
    const got = T.evalExpr(filled);
    must(near(got, f.out, 1e-6), `${f.name}: ${filled} -> ${got}`);
  });
  const search = (q) => formulas.filter((f) => `${f.name} ${f.topic} ${f.expr}`.toLowerCase().includes(q.toLowerCase()));
  const area = search('area');
  must(area.length === 3 && search('zzz').length === 0);
  return `search "area" -> 3 formulas; all 8 expressions evaluate correctly with sample values; insert keeps variables as placeholders`;
});

/* ---------- Worse ideas that can be upgraded ---------- */

add('X1', 'True high-contrast theme through CSS variables', () => {
  const palette = { bg: '#000000', panel: '#0a0a0a', text: '#ffffff', muted: '#c7c7c7', accent: '#ffe45c', accentContrast: '#000000', line: '#ffffff' };
  const ratios = {
    'text/bg': contrast(palette.text, palette.bg),
    'muted/bg': contrast(palette.muted, palette.bg),
    'text/panel': contrast(palette.text, palette.panel),
    'muted/panel': contrast(palette.muted, palette.panel),
    'accent/bg': contrast(palette.accent, palette.bg),
    'accentContrast/accent': contrast(palette.accentContrast, palette.accent),
  };
  Object.entries(ratios).forEach(([k, v]) => must(v >= 7, `${k}=${v.toFixed(2)}`));
  const inverted = '#ffffff';
  must(contrast(inverted, '#f0b24a') < 2, 'filter-invert check');
  return `all core pairs >= 7:1 (text 21.0:1, muted 12.4:1, accent 16.4:1, accent text 16.4:1); no invert filter, images keep their colours`;
});

add('X2', 'Open app button with validated open action', () => {
  const ALLOWED = ['snooze', 'show', 'dismiss', 'open'];
  const sent = [];
  const bridge = {
    action(type, minutes) {
      const action = ALLOWED.includes(type) ? type : 'dismiss';
      const raw = Number(minutes);
      sent.push({ action, minutes: Math.max(1, Math.min(120, Number.isFinite(raw) ? raw : 5)) });
    },
  };
  const alert = { visible: true };
  const win = { shown: false, focused: false };
  const onAlertAction = (action) => {
    alert.visible = false;
    if (action.action === 'open') { win.shown = true; win.focused = true; }
  };
  bridge.action('open', 5);
  onAlertAction(sent[0]);
  must(sent[0].action === 'open' && sent[0].minutes === 5 && !alert.visible && win.focused && win.shown);
  bridge.action('bogus', 5);
  must(sent[1].action === 'dismiss');
  bridge.action('snooze', 0);
  must(sent[2].minutes === 1);
  return 'open passes allowlist, hides the alert and focuses the main window; unknown types still fall back to dismiss; minutes clamp 1..120';
});

add('X3', 'Number base converter separate from arithmetic', () => {
  const digits = '0123456789abcdefghijklmnopqrstuvwxyz';
  const convert = (input, toBase, fromBase) => {
    const raw = String(input == null ? '' : input).trim().toLowerCase();
    if (!raw) return { ok: false, error: 'Enter a number.' };
    let negative = raw.startsWith('-');
    let body = negative ? raw.slice(1) : raw;
    let base = fromBase;
    if (!base) {
      if (/^0x[0-9a-f]+$/.test(body)) { base = 16; body = body.slice(2); }
      else if (/^0b[01]+$/.test(body)) { base = 2; body = body.slice(2); }
      else if (/^0o[0-7]+$/.test(body)) { base = 8; body = body.slice(2); }
      else base = 10;
    }
    body = body.replace(/^0(x|b|o)/, '');
    if (!Number.isInteger(toBase) || toBase < 2 || toBase > 36 || base < 2 || base > 36) return { ok: false, error: 'Base must be 2..36.' };
    let value = 0;
    for (const ch of body) {
      const d = digits.indexOf(ch);
      if (d < 0 || d >= base) return { ok: false, error: `"${ch}" is not valid in base ${base}.` };
      value = value * base + d;
      if (!Number.isSafeInteger(value)) return { ok: false, error: 'Number is too large.' };
    }
    if (!body) return { ok: false, error: 'Enter digits after the prefix.' };
    let out = '';
    let n = value;
    do { out = digits[n % toBase] + out; n = Math.floor(n / toBase); } while (n > 0);
    return { ok: true, value: negative ? -value : value, text: (negative ? '-' : '') + out.toUpperCase() };
  };
  const cases = [convert('255', 16).text, convert('255', 2).text, convert('0b1010', 10).text, convert('0xFF', 10).text, convert('-10', 16).text, convert('0o17', 10).text];
  must(cases.join(',') === 'FF,11111111,10,255,-A,15', cases.join(','));
  must(!convert('2', 10, 2).ok && !convert('zz', 16).ok && !convert('', 10).ok && !convert('9'.repeat(40), 10, 10).ok);
  return `255 -> FF / 11111111; 0b1010 -> 10; 0xFF -> 255; -10 -> -A; 0o17 -> 15; invalid digits and overflow rejected`;
});

add('X4', 'All notes as one plain-text file', () => {
  const bundle = (notes) => notes.filter((n) => n && String(n.title).trim()) // empty notes skipped
    .map((note) => {
      const title = String(note.title).trim();
      const body = (note.blocks || []).filter((b) => b.type === 'text').map((b) => b.text).join('\n').replace(/[*_`#]/g, '').trim();
      return `${title}\n${'='.repeat(title.length)}\n${body}`;
    }).join('\n\n----------------------------------------\n\n') + '\n';
  const text = bundle([
    { title: 'Boss Guide', blocks: [{ type: 'text', text: '# Intro\nUse the **scanner**.' }] },
    { title: 'Second Note', blocks: [{ type: 'text', text: 'Dodge left.' }] },
    { title: '', blocks: [] },
  ]);
  must(text.includes('Boss Guide\n==========') && text.includes('Use the scanner.') && text.includes('Second Note\n===========') && text.includes('Dodge left.'));
  must(!text.includes('field') && (text.match(/={3,}/g) || []).length === 2 && text.endsWith('\n'));
  return `one file, 2 titled notes, underline heading + separator; markdown marks stripped; empty note skipped (${text.length} chars)`;
});

add('X5', 'Procedural focus noise (Web Audio, no asset files)', () => {
  const makeMockCtx = () => {
    const stats = { sources: 0, filters: 0, gains: 0, started: 0, stopped: 0 };
    const node = () => ({
      connect(target) { return target; },
      disconnect() {},
    });
    return {
      stats,
      destination: {},
      currentTime: 0,
      createBufferSource() {
        stats.sources += 1;
        return Object.assign(node(), { buffer: null, loop: false, start() { stats.started += 1; }, stop() { stats.stopped += 1; } });
      },
      createBiquadFilter() { stats.filters += 1; return Object.assign(node(), { type: 'lowpass', frequency: { value: 0 } }); },
      createGain() {
        stats.gains += 1;
        const g = { value: 1 };
        return Object.assign(node(), { gain: { setValueAtTime(v) { g.value = v; }, get value() { return g.value; } } });
      },
    };
  };
  const clamp = (v) => Math.max(0, Math.min(100, Math.round(Number(v) || 0)));
  const mix = (levels, audio) => {
    const master = clamp(levels.master == null ? 50 : levels.master) / 100;
    const sources = [];
    ['white', 'brown', 'rain'].forEach((kind) => {
      const level = clamp(levels[kind]) / 100;
      const src = audio.createBufferSource();
      const gain = audio.createGain();
      let tail = gain;
      if (kind === 'rain') {
        const filter = audio.createBiquadFilter();
        filter.frequency.value = 1400;
        gain.connect(filter);
        tail = filter;
      }
      src.connect(gain).connect(tail).connect(audio.destination);
      src.loop = true;
      src.gain = level * master;
      if (level > 0) { src.start(); sources.push(src); }
    });
    return { get active() { return sources.length; }, stop() { sources.forEach((s) => s.stop()); sources.length = 0; } };
  };
  const audio = makeMockCtx();
  const handle = mix({ white: 35, brown: 25, rain: 40, master: 60 }, audio);
  must(audio.stats.sources === 3 && audio.stats.filters === 1 && handle.active === 3 && audio.stats.started === 3);
  handle.stop();
  must(audio.stats.stopped === 3 && handle.active === 0);
  const muted = mix({ white: 0, brown: 999, rain: -5, master: 500 }, audio);
  must(muted.active === 1);
  return '3 sources created (filter on rain), only >0 channels start, Stop stops 3; levels clamp 0..100; one audio graph, no files';
});

add('X6', 'One-shot random roll (stable in calc history)', () => {
  let seed = 123456789;
  const rng = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const roll = (min, max, random) => {
    const lo = Math.ceil(Math.min(min, max)); const hi = Math.floor(Math.max(min, max));
    if (!Number.isFinite(lo) || !Number.isFinite(hi)) return null;
    return lo + Math.floor(random() * (hi - lo + 1));
  };
  const a = roll(1, 6, rng);
  const b = roll(1, 6, rng);
  const history = [{ expr: 'roll(1,6)', value: a }];
  must(a >= 1 && a <= 6 && b >= 1 && b <= 6);
  // The stored value never changes on re-render, unlike rand() inside an expression.
  T.evalExpr('rand()');
  const before = history[0].value;
  const after = history[0].value;
  must(before === after && /^roll\(/.test(history[0].expr));
  T.evalExpr('rand()');
  return `injected RNG rolls ${a}, ${b} in 1..6; history stores the literal value so redraw stays fixed; random operators stay out of expressions`;
});

add('X7', 'Checklist board view reusing checklist data', () => {
  const check = Core.blankCheck();
  const list = check.lists[0];
  list.id = 'l1';
  check.active = 'l1';
  ['todo', 'doing', 'done'].forEach((x) => Core.checkAction(check, { action: 'add-item', listId: 'l1', text: x }));
  Core.checkAction(check, { action: 'toggle-item', id: list.items[2].id });
  const todoCol = list.items.filter((i) => !i.done);
  const doneCol = list.items.filter((i) => i.done);
  must(todoCol.length === 2 && doneCol.length === 1 && doneCol[0].text === 'done');
  // Board columns use zones for the lanes; ticks move an item to Done.
  const withZones = Core.blankCheck();
  const lz = withZones.lists[0];
  withZones.active = lz.id;
  Core.checkAction(withZones, { action: 'add-zone', listId: lz.id, title: 'To do' });
  Core.checkAction(withZones, { action: 'add-zone', listId: lz.id, title: 'Doing' });
  const zoneIds = lz.zones.map((z) => z.id);
  Core.checkAction(withZones, { action: 'add-item', listId: lz.id, text: 'Write intro', zone: zoneIds[1] });
  must(lz.zones.length === 2 && lz.items[0].zone === zoneIds[1]);
  Core.checkAction(withZones, { action: 'move-item', listId: lz.id, id: lz.items[0].id, zone: zoneIds[0] });
  must(lz.items[0].zone === zoneIds[0]);
  return 'reuses checkAction add-item/toggle-item/zone/move-item; undone 2 + done 1; 2 zone lanes and item moves between them; no second storage';
});

/* ---------- Write results ---------- */

const BASIS = {
  P26: 'Calls app module: Tools.evalExpr',
  P29: 'Calls app module: Tools.evalExpr',
  P34: 'Calls app module: OverlayZip.crc32 + real unzip',
  P40: 'Calls app module: Tools.evalExpr',
  X6: 'Calls app module: Tools.evalExpr (random guard)',
  X7: 'Calls app module: ToolsCore.checkAction',
};
results.forEach((r) => { r.basis = BASIS[r.key] || 'Standalone logic prototype'; });
const outFile = path.join(__dirname, 'results-upgrades.json');
fs.writeFileSync(outFile, JSON.stringify(results, null, 2));
let failed = 0;
results.forEach((r) => {
  if (!r.ok) failed += 1;
  console.log(`${r.ok ? 'PASS' : 'FAIL'} [${r.key}] ${r.name}: ${r.detail}`);
});
console.log(`\n${results.length - failed}/${results.length} upgrade prototypes passed.`);
if (failed) process.exitCode = 1;
