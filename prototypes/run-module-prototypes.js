'use strict';

/* Tests all stand-alone prototype modules and writes
   prototypes/round-2.23/results-module-prototypes.json.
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

const VERDICTS = ['Brilliant', 'Great', 'Good', 'Meh/Ok', 'Worse'];
const TAGS = ['QOL', 'Performance', 'Look/Feel', 'Accessibility/Ease of use', 'Customization', 'Integration', 'Onboarding', 'Notifications', 'Security', 'Data'];
const NEW_IDS = ['typingtest', 'datecalc', 'prioritymatrix', 'baseconv', 'routine', 'quadratic', 'bionic', 'textdiff', 'checklistextract', 'readability'];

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
    results.push({ module: 'Prototype module: ' + mod.name + ' (' + mod.id + ')', name: mod.name + ' [' + mod.icon + ']', verdict: 'Worse', tags: (mod.tags || []).slice(), detail });
    return;
  }
  results.push({ module: 'Prototype module: ' + mod.name + ' (' + mod.id + ')', name: mod.name + ' [' + mod.icon + ']', verdict: mod.verdict, tags: mod.tags.slice(), detail });
}

must(mods.length === 26, 'expected 26 modules, got ' + mods.length);
must(new Set(mods.map((m) => m.id)).size === mods.length, 'duplicate module ids');
NEW_IDS.forEach((id) => must(mods.some((m) => m.id === id), 'missing new module ' + id));
mods.forEach((m) => {
  must(m.name && typeof m.run === 'function' && Array.isArray(m.inputs) && m.inputs.length, 'bad module shape ' + m.id);
  must(VERDICTS.includes(m.verdict), 'bad verdict for ' + m.id + ': ' + m.verdict);
  must(Array.isArray(m.tags) && m.tags.length > 0 && m.tags.every((t) => TAGS.includes(t)), 'bad tags for ' + m.id + ': ' + JSON.stringify(m.tags));
  must(new Set(m.tags).size === m.tags.length, 'duplicate tags for ' + m.id);
  must(typeof m.summary === 'string' && m.summary.length > 8, 'bad summary for ' + m.id);
  const r = m.run(defaults(m));
  must(r && typeof r.headline === 'string' && r.headline.length > 0, 'default run failed for ' + m.id);
});

/* ---------- Earlier 16 modules (re-graded, logic unchanged) ---------- */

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

/* ---------- 10 new modules ---------- */

check('typingtest', (m) => {
  const out = m.run({ target: 'one two three four five', typed: 'one two three four five', seconds: 30 });
  must(/^10 WPM · 100% accuracy · 0 errors$/.test(out.headline), out.headline);
  const off = m.run({ target: 'abcd', typed: 'abce', seconds: 60 });
  must(/^1 WPM · 75% accuracy · 1 error$/.test(off.headline), off.headline);
  const empty = m.run({ target: 'abc', typed: '', seconds: 30 });
  must(/Type the text first/.test(empty.headline), empty.headline);
  const bad = m.run({ target: 'abc', typed: 'abc', seconds: 0 });
  must(/more than 0/.test(bad.headline), bad.headline);
  return '5 words in 30 s -> "' + out.headline + '"; "abce" for "abcd" -> "' + off.headline + '"; empty typed / 0 s guarded';
});
check('datecalc', (m) => {
  const out = m.run({ start: '2026-12-21', end: '2027-01-10', addDays: 30 });
  must(/^20 days between · 14 weekdays · \+30 days = 2027-01-20 \(Wed\)$/.test(out.headline), out.headline);
  const leap = m.run({ start: '2028-02-28', end: '2028-03-01', addDays: 1 });
  must(/^2 days between · 2 weekdays · \+1 day = 2028-02-29 \(Tue\)$/.test(leap.headline), leap.headline);
  const back = m.run({ start: '2027-01-10', end: '2027-01-01', addDays: 0 });
  must(/^-9 days between · -6 weekdays · \+0 days = 2027-01-10 \(Sun\)$/.test(back.headline), back.headline);
  const bad = m.run({ start: '2026-02-30', end: '2027-01-10', addDays: 1 });
  must(/Start date needs YYYY-MM-DD/.test(bad.headline), bad.headline);
  const noEnd = m.run({ start: '2026-12-21', end: 'soon', addDays: -1 });
  must(/^Start Mon 2026-12-21 · -1 day = 2026-12-20 \(Sun\)$/.test(noEnd.headline), noEnd.headline);
  return '21 Dec → 10 Jan: "' + out.headline + '"; leap: "' + leap.headline + '"; reversed: "' + back.headline + '"; 30 Feb rejected';
});
check('prioritymatrix', (m) => {
  const out = m.run(defaults(m));
  must(/^4 tasks · Do first 1 · Schedule 1 · Delegate 1 · Drop 1$/.test(out.headline), out.headline);
  must(out.rows.length === 4 && out.code.includes('## Do first') && out.code.includes('- [ ] Submit lab report'), 'quadrant rows/code');
  const mixed = m.run({ rows: 'A | yes | yes\nBad line\nB | maybe | no\nC | no | yes' });
  must(/^2 tasks · Do first 1 · Schedule 1 · Delegate 0 · Drop 0$/.test(mixed.headline), mixed.headline);
  must(mixed.rows.some((r) => r[0] === 'Skipped' && r[1] === '2 bad lines'), JSON.stringify(mixed.rows));
  const none = m.run({ rows: 'Bad line' });
  must(/No valid tasks/.test(none.headline), none.headline);
  return 'default -> "' + out.headline + '"; 2 bad lines skipped -> "' + mixed.headline + '"; bad-only input -> "' + none.headline + '"';
});
check('baseconv', (m) => {
  const out = m.run({ value: '255', fromBase: '10', toBase: '16' });
  must(out.headline === '255 base 10 = FF base 16', out.headline);
  must(out.rows.some((r) => r[0] === 'Binary' && r[1] === '11111111') && out.rows.some((r) => r[0] === 'Octal' && r[1] === '377') && out.rows.some((r) => r[0] === 'Bit length' && r[1] === '8 bits'), JSON.stringify(out.rows));
  const neg = m.run({ value: '-255', fromBase: '10', toBase: '16' });
  must(neg.headline === '-255 base 10 = -FF base 16', neg.headline);
  const bad = m.run({ value: '102', fromBase: '2', toBase: '10' });
  must(bad.headline === 'Digit "2" does not fit base 2', bad.headline);
  const huge = m.run({ value: '99999999999999999999', fromBase: '10', toBase: '16' });
  must(/too big/.test(huge.headline), huge.headline);
  const pref = m.run({ value: '0xFF', fromBase: '16', toBase: '2' });
  must(pref.headline === '0XFF base 16 = 11111111 base 2', pref.headline);
  return '255 -> "' + out.headline + '"; -255 -> "' + neg.headline + '"; digit 2 in base 2 -> "' + bad.headline + '"; 20-digit input -> "' + huge.headline + '"';
});
check('routine', (m) => {
  const out = m.run(defaults(m));
  must(out.headline === '4 steps · 50m total · ends 08:20', out.headline);
  must(out.rows[0][0] === 'Shower' && /^07:30–07:40 · 10m$/.test(out.rows[0][1]), JSON.stringify(out.rows[0]));
  must(out.code.includes('- [ ] Shower (10m)') && out.code.split('\n').length === 4, out.code);
  const late = m.run({ start: '23:30', routine: 'A | 45\nBad line\nB | 10' });
  must(late.headline === '2 steps · 55m total · ends 00:25 (next day)', late.headline);
  must(late.rows.some((r) => r[0] === 'Skipped' && r[1] === '1 bad line'), JSON.stringify(late.rows));
  const bad = m.run({ start: '25:00', routine: 'A | 5' });
  must(/Start time needs HH:MM/.test(bad.headline), bad.headline);
  const none = m.run({ start: '09:00', routine: 'Bad' });
  must(/No routine steps/.test(none.headline), none.headline);
  return '07:30 + 4 steps -> "' + out.headline + '"; late routine -> "' + late.headline + '"; bad time / no steps guarded';
});
check('quadratic', (m) => {
  const out = m.run(defaults(m));
  must(out.headline === 'Two real roots: x = 1 and x = 2', out.headline);
  must(out.rows.some((r) => r[0] === 'Vertex' && r[1] === '(1.5, -0.25)') && out.rows.some((r) => r[0] === 'Discriminant (Δ)' && r[1] === '1'), JSON.stringify(out.rows));
  const cplx = m.run({ a: 1, b: -2, c: 5 });
  must(cplx.headline === 'Two complex roots: x = 1 ± 2i', cplx.headline);
  must(/Δ < 0/.test(cplx.code), cplx.code);
  const rep = m.run({ a: 1, b: -2, c: 1 });
  must(rep.headline === 'One repeated root: x = 1', rep.headline);
  const lin = m.run({ a: 0, b: 2, c: -4 });
  must(/^Not quadratic \(a = 0\) · linear root x = 2$/.test(lin.headline), lin.headline);
  const none = m.run({ a: 0, b: 0, c: 5 });
  must(none.headline === 'No solution', none.headline);
  const all = m.run({ a: 0, b: 0, c: 0 });
  must(all.headline === 'Every x works', all.headline);
  const bad = m.run({ a: 'x', b: 1, c: 2 });
  must(/Enter numbers/.test(bad.headline), bad.headline);
  return 'x²-3x+2 -> "' + out.headline + '" at vertex (1.5, -0.25); x²-2x+5 -> "' + cplx.headline + '"; Δ=0 -> "' + rep.headline + '"; a=0 cases and bad input handled';
});
check('bionic', (m) => {
  const out = m.run(defaults(m));
  must(/^23 of 25 words bolded/.test(out.headline), out.headline);
  must(out.code.includes('**T**he') && out.code.includes('**sca**nner') && out.code.includes(' on ') && !/\*\*on\*\*/.test(out.code), out.code.slice(0, 120));
  const short = m.run({ text: 'a b cd efg' });
  must(short.headline === '1 of 4 words bolded · Markdown ready', short.headline);
  const empty = m.run({ text: '   ' });
  must(/Paste some text first/.test(empty.headline), empty.headline);
  const noWords = m.run({ text: '123 !!!' });
  must(/No words found/.test(noWords.headline), noWords.headline);
  return 'default -> "' + out.headline + '" (The -> **T**he, scanner -> **sca**nner, "on" plain); short words -> "' + short.headline + '"; empty / no letters guarded';
});
check('textdiff', (m) => {
  const out = m.run(defaults(m));
  must(out.headline === '+3 added · -2 removed · 2 same', out.headline);
  must(out.code.split('\n')[0] === '  Wave 5 bug' && out.code.includes('- Use the scanner') && out.code.includes('+ Use the scanner early') && out.code.includes('+ Final phase: dodge left'), out.code);
  const same = m.run({ a: 'one\ntwo', b: 'one\ntwo' });
  must(same.headline === 'No differences · 2 lines same', same.headline);
  const spaces = m.run({ a: 'same ', b: 'same' });
  must(spaces.headline === 'No differences · 1 line same', spaces.headline);
  const added = m.run({ a: '', b: 'new line' });
  must(added.headline === '+1 added · -0 removed · 0 same', added.headline);
  const empty = m.run({ a: '  ', b: '' });
  must(/Paste two texts to compare/.test(empty.headline), empty.headline);
  return 'default -> "' + out.headline + '"; same text (trailing space ignored) -> "' + spaces.headline + '"; one empty side -> "' + added.headline + '"';
});
check('checklistextract', (m) => {
  const out = m.run(defaults(m));
  must(out.headline === '4 tasks extracted · 3 open, 1 done', out.headline);
  must(out.code === '- [ ] Read chapter 4\n- [x] Print lab sheet\n- [ ] Charge laptop\n- [ ] Pack bag', out.code);
  must(out.rows.some((r) => r[0] === 'Non-task lines skipped' && r[1] === '3'), JSON.stringify(out.rows));
  const mix = m.run({ text: 'TODO: One\n- [ ] Two\n- [X] Three\nJust text' });
  must(mix.headline === '3 tasks extracted · 2 open, 1 done', mix.headline);
  const none = m.run({ text: 'Just a heading\n- plain bullet' });
  must(/No checklist lines found/.test(none.headline), none.headline);
  const empty = m.run({ text: '   ' });
  must(/Paste a list first/.test(empty.headline), empty.headline);
  return 'default -> "' + out.headline + '" with state kept; TODO + [X] -> "' + mix.headline + '"; no task lines -> "' + none.headline + '"';
});
check('readability', (m) => {
  const simple = m.run({ text: 'The cat sat on the mat.' });
  must(simple.headline === 'Flesch 116.1 · Very easy (5th grade)', simple.headline);
  must(simple.rows.length === 6, 'rows ' + simple.rows.length);
  const out = m.run(defaults(m));
  must(/^Flesch \d+(\.\d)? · /.test(out.headline) && /Fairly easy|Easy|Plain English/.test(out.headline), out.headline);
  const noEnd = m.run({ text: 'one two three' });
  must(/No sentence end/.test(noEnd.note) && /Flesch /.test(noEnd.headline), noEnd.headline);
  const empty = m.run({ text: '...' });
  must(/Paste some text first/.test(empty.headline), empty.headline);
  return 'short sentence -> "' + simple.headline + '"; default paragraph -> "' + out.headline + '"; text without punctuation counted as 1 sentence';
});

/* ---------- Validate and write ---------- */

const errors = [];
results.forEach((r, i) => {
  if (!VERDICTS.includes(r.verdict)) errors.push('row ' + i + ' bad verdict ' + r.verdict);
  if (!Array.isArray(r.tags) || !r.tags.length || r.tags.some((t) => !TAGS.includes(t))) errors.push('row ' + i + ' bad tags ' + JSON.stringify(r.tags));
  if (typeof r.detail !== 'string' || r.detail.length < 8) errors.push('row ' + i + ' empty detail');
  if (/^Error:/.test(r.detail)) errors.push('row ' + i + ' failed: ' + r.detail);
});
if (results.length !== mods.length) errors.push('result count ' + results.length + ' != module count ' + mods.length);
if (new Set(results.map((r) => r.name)).size !== results.length) errors.push('duplicate result names');
if (errors.length) {
  errors.forEach((e) => console.log('FAIL: ' + e));
  process.exit(1);
}

const outDir = path.join(__dirname, 'round-2.23');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'results-module-prototypes.json'), JSON.stringify(results, null, 2));
const counts = results.reduce((m, r) => { m[r.verdict] = (m[r.verdict] || 0) + 1; return m; }, {});
console.log(`PROTOTYPE MODULES: ${results.length} tested — ` + VERDICTS.filter((v) => counts[v]).map((v) => `${v} ${counts[v]}`).join(', '));
console.log('Wrote prototypes/round-2.23/results-module-prototypes.json');
