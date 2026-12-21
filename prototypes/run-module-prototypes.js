'use strict';

/* Tests all stand-alone prototype modules and writes results-module-prototypes.json.
   Run: node prototypes/run-module-prototypes.js */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ctx = { window: {}, console, Date, Math, JSON, Number, String, Array, Object, Set, Map, RegExp, Error };
vm.createContext(ctx);
const dir = path.join(__dirname, 'modules');
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.js')).sort();
files.forEach((file) => vm.runInContext(fs.readFileSync(path.join(dir, file), 'utf8'), ctx, { filename: file }));
const mods = ctx.window.OverlayProtoModules || [];
const results = [];

function must(cond, msg) {
  if (!cond) throw new Error(msg || 'assertion failed');
}
function defaults(mod) {
  const v = {};
  mod.inputs.forEach((f) => { v[f.key] = f.type === 'number' ? Number(f.value) : f.value; });
  return v;
}
function check(id, fn) {
  const mod = mods.find((m) => m.id === id);
  if (!mod) throw new Error('missing prototype module ' + id);
  let detail = '';
  try {
    detail = fn(mod);
    must(typeof detail === 'string' && detail.length > 0, 'empty detail');
  } catch (err) {
    detail = 'Error: ' + (err && err.message ? err.message : String(err));
    results.push({ module: 'Prototype module: ' + mod.name + ' (' + mod.id + ')', name: mod.name + ' — ' + mod.summary, verdict: 'Worse', detail });
    return;
  }
  results.push({ module: 'Prototype module: ' + mod.name + ' (' + mod.id + ')', name: mod.name + ' [' + mod.icon + ']', verdict: mod.verdict, detail });
}

must(mods.length === 16, 'expected 16 modules, got ' + mods.length);
must(new Set(mods.map((m) => m.id)).size === mods.length, 'duplicate module ids');
mods.forEach((m) => {
  must(m.name && typeof m.run === 'function' && Array.isArray(m.inputs) && m.inputs.length, 'bad module shape ' + m.id);
  const r = m.run(defaults(m));
  must(r && typeof r.headline === 'string' && r.headline.length > 0, 'default run failed for ' + m.id);
});

check('flashcards', (m) => {
  const out = m.run({ cards: 'A | 1\nB | 2\nbad line\nC | 3' });
  must(/3 cards ready/.test(out.headline) && out.rows.length === 3 && /1 line skipped/.test(out.headline), JSON.stringify(out.headline));
  const empty = m.run({ cards: 'no separator' });
  must(/No cards/.test(empty.headline));
  return '3 valid cards + 1 skipped line -> "' + out.headline + '"; bad-only input -> "' + empty.headline + '"';
});
check('pomodoro', (m) => {
  const out = m.run({ start: '09:00', focus: 25, short: 5, cycles: 4, long: 15 });
  must(/4 focus blocks/.test(out.headline) && /2h 10m/.test(out.headline) && /ends 11:10/.test(out.headline) && out.rows.length === 4, JSON.stringify(out.headline));
  return out.headline + '; timeline rows=' + out.rows.length + ' (first ' + out.rows[0][1].slice(0, 24) + '...)';
});
check('unitconvert', (m) => {
  const out = m.run({ category: 'length', value: 5, from: 'km', to: 'mi' });
  must(/3\.106856/.test(out.headline), out.headline);
  const temp = m.run({ category: 'temperature', value: 100, from: 'c', to: 'f' });
  must(/212/.test(temp.headline), temp.headline);
  const bad = m.run({ category: 'mass', value: 1, from: 'km', to: 'kg' });
  must(/match/.test(bad.headline));
  return '5 km -> "' + out.headline + '"; 100 C -> "' + temp.headline + '"; wrong-category units -> "' + bad.headline + '"';
});
check('grades', (m) => {
  const out = m.run({ rows: 'Homework | 80 | 50\nExam | 90 | 50' });
  must(/85% \(B\)/.test(out.headline), out.headline);
  const partial = m.run({ rows: 'Quiz | 70 | 30' });
  must(/70% \(C\)/.test(partial.headline) && /scaled by the total weight/.test(partial.note), partial.note);
  return '80/90 with 50/50 weights -> "' + out.headline + '"; 70 at weight 30 -> scaled, note warns about the missing weight';
});
check('habits', (m) => {
  const out = m.run({ dates: '2026-12-10, 2026-12-11\n2026-12-15, 2026-12-16, 2026-12-17, 2026-12-18', today: '2026-12-18', start: '2026-12-10' });
  must(/Current streak 4 days/.test(out.headline) && /best 4/.test(out.headline), out.headline);
  const gap = m.run({ dates: '2026-12-10, 2026-12-12, 2026-12-13', today: '2026-12-20', start: '2026-12-10' });
  must(/Current streak 0 days/.test(gap.headline) && /best 2/.test(gap.headline), gap.headline);
  return '4-day run -> "' + out.headline + '"; gap with no recent days -> "' + gap.headline + '"';
});
check('timetracker', (m) => {
  const out = m.run({ rows: 'Math | 30\nBiology | 90\nMath | 30' });
  must(/2h 30m total/.test(out.headline) && /top: Biology/.test(out.headline), out.headline);
  must(out.rows.some((r) => r[0] === 'Math' && /40%/.test(r[1])) && out.rows.some((r) => r[0] === 'Biology' && /60%/.test(r[1])));
  const bad = m.run({ rows: 'Math | -5\nNo pipe' });
  must(/No sessions/.test(bad.headline));
  return '60 + 90 min -> "' + out.headline + '"; Biology 60% and Math 40% rows shown; invalid lines -> "' + bad.headline + '"';
});
check('citations', (m) => {
  const apa = m.run({ style: 'APA', author: 'Doe, Jane', year: '2024', title: 'Study habits that stick', source: 'Overlay Press', url: 'https://example.com/study' });
  must(/Doe, J\. \(2024\)\. Study habits that stick\. Overlay Press\. https:\/\/example\.com\/study\./.test(apa.rows[0][1]), apa.rows[0][1]);
  const mla = m.run({ style: 'MLA', author: 'Doe, Jane', year: '2024', title: 'Study habits that stick', source: 'Overlay Press', url: '' });
  must(/Doe, J\. "Study habits that stick\." Overlay Press, 2024\./.test(mla.rows[0][1]), mla.rows[0][1]);
  return 'APA -> ' + apa.rows[0][1].slice(0, 72) + '...; MLA -> ' + mla.rows[0][1];
});
check('budget', (m) => {
  const out = m.run({ income: 1500, rows: 'Rent | 700\nFood | 350\nTransport | 100\nBooks | 80' });
  must(/Left to spend: 270\.00/.test(out.headline), out.headline);
  const over = m.run({ income: 1000, rows: 'Rent | 900\nFood | 300' });
  must(/Over budget by 200\.00/.test(over.headline), over.headline);
  return 'planned 1230 of 1500 -> "' + out.headline + '"; planned 1200 of 1000 -> "' + over.headline + '"';
});
check('backupdoctor', (m) => {
  const out = m.run(defaults(m));
  must(/overlay-backup v1/.test(out.headline) && /1 notes, 0 timers/.test(out.headline), out.headline);
  const bad = m.run({ json: '{not json' });
  must(/Not valid JSON/.test(bad.headline), bad.headline);
  const warn = m.run({ json: '{"format":"other","state":{"notes":[],"__proto__":{}}}' });
  must(/Warnings/.test(warn.rows.map((r) => r.join(': ')).join(' | ')) && warn.rows.some((r) => r[0] === 'Warnings' && /format|unsafe/.test(r[1])), JSON.stringify(warn.rows));
  return 'valid backup -> "' + out.headline + '"; bad JSON -> "' + bad.headline + '"; odd payload -> warnings "' + warn.rows.find((r) => r[0] === 'Warnings')[1].slice(0, 55) + '..."';
});
check('countdown', (m) => {
  const out = m.run({ events: 'Math exam | 2027-01-10\nBirthday | 2026-12-25\nPast event | 2026-12-01', today: '2026-12-18' });
  must(/2 upcoming events/.test(out.headline) && /Birthday in 7 days/.test(out.headline), out.headline);
  must(out.rows[0][0] === 'Birthday');
  return out.headline + '; past event filtered; order [' + out.rows.map((r) => r[0]).join(', ') + ']';
});
check('markdowntable', (m) => {
  const out = m.run({ data: 'Item, Qty, Note\nTent, 2, "4 person, green"\nRope, 1, 10 m' });
  must(/Table 3 rows × 3 columns/.test(out.headline), out.headline);
  must(out.code.includes('| Item | Qty | Note |') && out.code.includes('| --- | --- | --- |') && out.code.includes('"4 person, green"') === false && out.code.includes('4 person, green'), out.code);
  const tsv = m.run({ data: 'A\tB\n1\t2' });
  must(/Table 2 rows × 2 columns/.test(tsv.headline));
  return out.headline + '; quoted comma kept inside the cell; TSV -> "' + tsv.headline + '"';
});
check('texttools', (m) => {
  const out = m.run(defaults(m));
  must(/words/.test(out.headline) && /min read/.test(out.headline) && out.rows.length === 4, out.headline);
  const top = out.rows.find((r) => r[0] === 'Top words')[1];
  must(/scanner/.test(top), top);
  return out.headline + '; top words: ' + top;
});
check('picker', (m) => {
  const a = m.run({ items: 'A\nB\nC\nD\nE', count: 2, seed: 7 });
  const b = m.run({ items: 'A\nB\nC\nD\nE', count: 2, seed: 7 });
  const c = m.run({ items: 'A\nB\nC\nD\nE', count: 2, seed: 9 });
  must(a.rows.length === 2 && JSON.stringify(a.rows) === JSON.stringify(b.rows) && JSON.stringify(a.rows) !== JSON.stringify(c.rows), JSON.stringify([a.rows, c.rows]));
  must(new Set(a.rows.map((r) => r[1])).size === 2);
  return 'seed 7 -> [' + a.rows.map((r) => r[1]).join(', ') + '] both times; seed 9 -> [' + c.rows.map((r) => r[1]).join(', ') + ']';
});
check('formulas', (m) => {
  const hit = m.run({ query: 'area' });
  must(/1 formula found/.test(hit.headline) && /pi \* r\^2/.test(hit.rows[0][1]), hit.headline);
  const none = m.run({ query: 'zzz' });
  must(/No formula matches/.test(none.headline));
  return 'query "area" -> "' + hit.headline + '"; query "zzz" -> "' + none.headline + '"';
});
check('ambient', (m) => {
  const out = m.run({ rain: 60, noise: 25, cafe: 0 });
  must(/2 active channels \(state only\)/.test(out.headline), out.headline);
  const clamp = m.run({ rain: 500, noise: -3, cafe: 0 });
  must(clamp.rows[0][1] === '100%' && clamp.rows[1][1] === '0%');
  return out.headline + '; clamping: rain 500 -> ' + clamp.rows[0][1] + ', noise -3 -> ' + clamp.rows[1][1] + '; no sound engine connected';
});
check('kanban', (m) => {
  const out = m.run({ rows: 'A | done\nB | doing\nC | todo\nD | weird' });
  must(/4 tasks · 2 todo, 1 doing, 1 done/.test(out.headline), out.headline);
  must(out.code.includes('[x] A') && out.code.includes('[~] B') && out.code.includes('[ ] C'));
  return out.headline + '; unknown status "weird" fell into To do; board preview ' + out.code.split('\n').length + ' lines';
});

fs.writeFileSync(path.join(__dirname, 'results-module-prototypes.json'), JSON.stringify(results, null, 2));
const counts = results.reduce((m, r) => { m[r.verdict] = (m[r.verdict] || 0) + 1; return m; }, {});
console.log(`PROTOTYPE MODULES: ${results.length} tested — ` + Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(', '));
results.filter((r) => /^Error:/.test(r.detail)).forEach((r) => console.log('FAIL: ' + r.name + ' :: ' + r.detail));
