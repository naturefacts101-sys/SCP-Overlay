'use strict';

/* Builds PROTOTYPES-2.23.md from the result JSON files in prototypes/round-2.23/.
   Run: node prototypes/build-report-2.23.js */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const dir = path.join(__dirname, 'round-2.23');
const read = (name) => JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'));

const VERDICTS = ['Brilliant', 'Great', 'Good', 'Meh/Ok', 'Worse'];
const TAGS = ['QOL', 'Performance', 'Look/Feel', 'Accessibility/Ease of use', 'Customization', 'Integration', 'Onboarding', 'Notifications', 'Security', 'Data'];
const VERDICT_DEF = {
  Brilliant: 'Standout idea. High value, clear fit, worth building early.',
  Great: 'Strong idea with clear value.',
  Good: 'Useful; worth adding when convenient.',
  'Meh/Ok': 'Works, but small value, overlaps an existing feature, or is uncertain.',
  Worse: 'Bad trade-off (clutter, risk, distraction) or needs a missing engine/feature.',
};
const TAG_DEF = {
  QOL: 'Small daily-use improvement',
  Performance: 'Speed, memory, size, responsiveness',
  'Look/Feel': 'Visual style, layout, motion',
  'Accessibility/Ease of use': 'Easier to use or easier to reach',
  Customization: 'User-choice settings',
  Integration: 'Links between modules or with outside tools',
  Onboarding: 'Helps a new user learn or start',
  Notifications: 'Alerts, reminders, badges, sounds',
  Security: 'Safety, permissions, validation',
  Data: 'Exports, backups, storage, sync, import',
};
const MODULE_ORDER = ['Timer', 'Alarm', 'Stopwatch', 'Reminders', 'Calc', 'Checklist', 'Saved lists', 'Notes', 'Study', 'Sound', 'Tones', 'Alerts', 'UI', 'Update', 'Focus', 'Bar', 'Backups', 'Stats'];
const NEW_MODULES = ['typingtest', 'datecalc', 'prioritymatrix', 'baseconv', 'routine', 'quadratic', 'bionic', 'textdiff', 'checklistextract', 'readability'];
const OLD_MODULE_VERDICT = {
  flashcards: 'Worked', pomodoro: 'Worked', unitconvert: 'Worked', grades: 'Worked', habits: 'Worked', timetracker: 'Worked',
  citations: 'Worked', budget: 'Worked', backupdoctor: 'Worked', countdown: 'Marginal', markdowntable: 'Marginal', texttools: 'Marginal',
  picker: 'Marginal', formulas: 'Marginal', ambient: 'Worse', kanban: 'Worse',
};
const FILES = [
  'results-timer-alarm-stopwatch.json', 'results-reminders-calc-checklist.json', 'results-savedlists-notes-stats.json',
  'results-study-sound-tones.json', 'results-alerts-ui-update.json', 'results-focus-bar-backups.json', 'results-appwide.json',
];

const ideas = [];
FILES.forEach((f) => read(f).forEach((r, i) => ideas.push(Object.assign({ file: f, order: i }, r))));
const moduleRows = read('results-module-prototypes.json');
const appwide = ideas.filter((r) => r.module === 'App-wide');
const perModule = ideas.filter((r) => r.module !== 'App-wide');

/* ---------- sanity checks ---------- */
const bad = [];
MODULE_ORDER.forEach((m) => { const n = perModule.filter((r) => r.module === m).length; if (n !== 50) bad.push(m + ' has ' + n + ' rows'); });
if (appwide.length !== 50) bad.push('App-wide has ' + appwide.length + ' rows');
if (moduleRows.length !== 26) bad.push('prototype modules has ' + moduleRows.length + ' rows');
ideas.concat(moduleRows).forEach((r) => {
  if (!VERDICTS.includes(r.verdict)) bad.push('bad verdict ' + r.name);
  if (!Array.isArray(r.tags) || !r.tags.length || r.tags.some((t) => !TAGS.includes(t))) bad.push('bad tags ' + r.name);
  if (typeof r.detail !== 'string' || r.detail.trim().length < 8) bad.push('detail too short ' + r.name);
  else if (r.detail.length > 240) bad.push('detail too long (' + r.detail.length + ') ' + r.name);
});
[ideas, moduleRows].forEach((list) => {
  const seen = new Set();
  list.forEach((r) => { if (seen.has(r.name)) bad.push('duplicate name ' + r.name); seen.add(r.name); });
});
if (bad.length) { console.log('BUILD FAILED: ' + bad.slice(0, 12).join('; ')); process.exit(1); }

const count = (list) => {
  const out = {};
  VERDICTS.forEach((v) => { out[v] = list.filter((r) => r.verdict === v).length; });
  return out;
};
const byVerdict = (list) => list.slice().sort((a, b) => (VERDICTS.indexOf(a.verdict) - VERDICTS.indexOf(b.verdict)) || (a.order - b.order));
const esc = (s) => String(s == null ? '' : s).replace(/\|/g, '\\|').replace(/\r?\n/g, ' ').trim();
const tags = (list) => list.map((t) => '`' + t + '`').join(', ');
const verdictCell = (v) => '**' + v + '**';
const row = (cells) => '| ' + cells.join(' | ') + ' |';
const sep = (n) => '|' + Array(n).fill('---').join('|') + '|';
const tagCounts = (list) => TAGS.map((t) => [t, list.filter((r) => r.tags.includes(t)).length]);

/* Lab module definitions (for names, icons, summaries) */
const modCtx = { window: {}, console, Date, Math, JSON, Number, String, Array, Object, Set, Map, RegExp, Error };
vm.createContext(modCtx);
fs.readdirSync(path.join(__dirname, 'modules')).filter((f) => f.endsWith('.js')).sort().forEach((f) => vm.runInContext(fs.readFileSync(path.join(__dirname, 'modules', f), 'utf8'), modCtx, { filename: f }));
const defs = modCtx.window.OverlayProtoModules || [];
const defOf = (rowItem) => {
  const m = String(rowItem.module).match(/\(([^)]+)\)$/);
  const id = m ? m[1] : '';
  return Object.assign({ id }, defs.find((d) => d.id === id) || { icon: '', name: rowItem.name, summary: '' });
};
const newMods = moduleRows.filter((r) => NEW_MODULES.includes(defOf(r).id));
const oldMods = moduleRows.filter((r) => !NEW_MODULES.includes(defOf(r).id));

const out = [];
const push = (...lines) => lines.forEach((l) => out.push(l));
const total = count(ideas);
const moduleTotal = count(moduleRows);
const tagsAll = tagCounts(ideas);

push('# Overlay 2.23 prototype round — 50 ideas per module, 50 app-wide, 10 new modules');
push('');
push('Date: 2026-12-21. Base: Overlay 2.22.0. This is an idea prototype round like `PROTOTYPES-2.18.md`. No app source file changed. These are new ideas for the app after 2.22.0; some extend a feature that 2.22.0 already has, and the test result says when they do.');
push('');
push('## How the tests ran');
push('');
push('- **App-wide (50):** whole-app ideas (shell, navigation, shortcuts, cross-module links, data safety, updates, onboarding, notifications, security, performance, look and feel). Tested in Node.');
push('- **Per module (18 areas × 50 = 900):** the 7 bar modules (Timer, Alarm, Stopwatch, Reminders, Calc, Checklist, Saved lists), the 3 main tabs (Notes, Study, Stats) and the 8 Settings sections (Sound, Tones, Alerts, UI, Update, Focus, Bar, Backups). Each module has 50 ideas in 10 batches of 5.');
push('- **Prototype modules (26 in the lab):** 10 new stand-alone module ideas added to `prototypes/modules/`, plus the 16 existing lab modules re-graded to the new 5-level scale and given suffixes. Tested by `prototypes/run-module-prototypes.js`. Browser check of `prototypes/index.html`: all 26 modules opened and ran, every module showed its tag chips under the five verdict groups, editing an input and pressing Run gave a new result (typing test, bionic reading), zero page errors, and 360 px width had no horizontal scroll.');
push('- **Test basis:** `helper` rows call at least one real 2.22.0 helper (`OverlayShared`, `Tools`, `ToolsCheck`, `OverlayOverhaul`, `notes-md`, `notes-zip`, `electron/updater.js`, `electron/backups.js`, and helpers copied verbatim from app files). The new part of the idea is often a small local model next to that helper call, and the test result says what ran and what the app does not do yet. `standalone` rows call no app helper and run a small logic model of the idea. All tests are Node logic-level checks. No real Electron window, audio output, network feed or Windows install was run.');
push('- **Commands:** `node prototypes/round-2.23/run-*.js` (7 idea runners), `node prototypes/run-module-prototypes.js` (26 lab modules), `node prototypes/round-2.23/validate.js`, `node prototypes/build-report-2.23.js`.');
push('- **Not checked:** live UI look on every idea, real audio, real updater download/install, and the real Electron window. Ideas that overlap or extend a 2.22.0 feature say so in the test result. Some ideas touch two areas and are filed under the area they fit best.');
push('');
push('## Verdicts (5 levels)');
push('');
push('| Verdict | Meaning |');
push('|---|---|');
VERDICTS.forEach((v) => push(row([verdictCell(v), VERDICT_DEF[v]])));
push('');
push('## Suffixes (tags)');
push('');
push('A prototype can have as many suffixes as fit. Suffixes used: ' + tagsAll.map(([t, n]) => '`' + t + '` ' + n).join(', ') + ' (out of 950 idea prototypes).');
push('');
push('| Suffix | Meaning |');
push('|---|---|');
TAGS.forEach((t) => push(row(['`' + t + '`', TAG_DEF[t]])));
push('');
push('## Totals');
push('');
push('| Area | Prototypes | Brilliant | Great | Good | Meh/Ok | Worse | helper | standalone |');
push('|---|---:|---:|---:|---:|---:|---:|---:|---:|');
const basisCount = (list, b) => list.filter((r) => r.basis === b).length;
const totalRow = (label, list, isIdeas) => {
  const c = count(list);
  push(row([label, list.length, c.Brilliant, c.Great, c.Good, c['Meh/Ok'], c.Worse, isIdeas ? basisCount(list, 'helper') : '—', isIdeas ? basisCount(list, 'standalone') : '—']));
};
totalRow('App-wide', appwide, true);
totalRow('Per-module (18 areas)', perModule, true);
totalRow('Prototype modules (10 new + 16 regraded)', moduleRows, false);
const grand = {};
VERDICTS.forEach((v) => { grand[v] = total[v] + moduleTotal[v]; });
push(row(['**Total**', '**' + (ideas.length + moduleRows.length) + '**', '**' + grand.Brilliant + '**', '**' + grand.Great + '**', '**' + grand.Good + '**', '**' + grand['Meh/Ok'] + '**', '**' + grand.Worse + '**', '**' + basisCount(ideas, 'helper') + '**', '**' + basisCount(ideas, 'standalone') + '**']));
push('');
push('Per-area breakdown:');
push('');
push('| Module | Prototypes | Brilliant | Great | Good | Meh/Ok | Worse | helper | standalone |');
push('|---|---:|---:|---:|---:|---:|---:|---:|---:|');
MODULE_ORDER.forEach((m) => { const list = perModule.filter((r) => r.module === m); const c = count(list); push(row([m, list.length, c.Brilliant, c.Great, c.Good, c['Meh/Ok'], c.Worse, basisCount(list, 'helper'), basisCount(list, 'standalone')])); });
push('');

/* ---------- App-wide ---------- */
push('## 1. App-wide prototypes (50)');
push('');
push('Rows are sorted best first. Each row shows its suffixes, what the prototype did, and the verdict.');
push('');
push(row(['#', 'Prototype', 'Suffixes', 'Test result', 'Verdict']));
push(sep(5));
byVerdict(appwide).forEach((r, i) => push(row([i + 1, esc(r.name), tags(r.tags), esc(r.detail), verdictCell(r.verdict)])));
push('');

/* ---------- Per module ---------- */
push('## 2. Per-module prototypes (18 areas × 50 = 900)');
push('');
push('Every area has 50 tested ideas: the 7 bar modules, 3 main tabs and 8 Settings sections. Rows are sorted best first.');
push('');
MODULE_ORDER.forEach((m, idx) => {
  const list = byVerdict(perModule.filter((r) => r.module === m));
  const c = count(list);
  push('### ' + (idx + 1) + '. ' + m + ' — 50 prototypes (' + c.Brilliant + ' Brilliant, ' + c.Great + ' Great, ' + c.Good + ' Good, ' + c['Meh/Ok'] + ' Meh/Ok, ' + c.Worse + ' Worse)');
  push('');
  push(row(['#', 'Prototype', 'Suffixes', 'Test result', 'Verdict']));
  push(sep(5));
  list.forEach((r, i) => push(row([i + 1, esc(r.name), tags(r.tags), esc(r.detail), verdictCell(r.verdict)])));
  push('');
});

/* ---------- Prototype modules ---------- */
push('## 3. Prototype modules (10 new + 16 regraded)');
push('');
push('The lab (`prototypes/index.html`) now holds **26** stand-alone module ideas. Each has inputs, a Run button and a result card. The lab uses the new 5-level scale and shows the suffixes as chips. Open `prototypes/index.html` in any browser to try them; no network and no saved data.');
push('');
push('### New prototype modules (10)');
push('');
push('These 10 are new this round. They are ideas only and are not added to the app.');
push('');
push(row(['Module', 'What it does', 'Suffixes', 'Test result', 'Verdict']));
push(sep(5));
newMods.slice().sort((a, b) => VERDICTS.indexOf(a.verdict) - VERDICTS.indexOf(b.verdict)).forEach((r) => {
  const d = defOf(r);
  push(row([esc(d.icon + ' ' + d.name), esc(d.summary), tags(r.tags), esc(r.detail), verdictCell(r.verdict)]));
});
push('');
push('### Existing 16 modules — regraded to the new 5 levels and given suffixes');
push('');
push(row(['Module', '2.18 verdict → now', 'Suffixes', 'Test result']));
push(sep(4));
oldMods.slice().sort((a, b) => VERDICTS.indexOf(a.verdict) - VERDICTS.indexOf(b.verdict)).forEach((r) => {
  const d = defOf(r);
  const was = OLD_MODULE_VERDICT[d.id] || '?';
  push(row([esc(d.icon + ' ' + d.name), was + ' → ' + verdictCell(r.verdict), tags(r.tags), esc(r.detail)]));
});
push('');

/* ---------- Best picks ---------- */
const brilliant = ideas.concat(moduleRows.map((r) => Object.assign({ module: 'Prototype module: ' + defOf(r).name }, r))).filter((r) => r.verdict === 'Brilliant');
push('## 4. Best picks — all Brilliant prototypes (' + brilliant.length + ')');
push('');
push(row(['Area', 'Prototype', 'Suffixes', 'Test result']));
push(sep(4));
const areaOf = (r) => (MODULE_ORDER.includes(r.module) ? r.module : r.module === 'App-wide' ? 'App-wide' : 'Prototype module');
const areaOrder = ['App-wide'].concat(MODULE_ORDER);
brilliant.slice().sort((a, b) => { const ia = areaOrder.indexOf(areaOf(a)); const ib = areaOrder.indexOf(areaOf(b)); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib); }).forEach((r) => push(row([areaOf(r), esc(r.name), tags(r.tags), esc(r.detail)])));
push('');

/* ---------- Rejected ---------- */
const worse = ideas.concat(moduleRows.map((r) => Object.assign({ module: 'Prototype module: ' + defOf(r).name }, r))).filter((r) => r.verdict === 'Worse');
push('## 5. Rejected — all Worse prototypes (' + worse.length + ')');
push('');
push('Kept here so they are not proposed again by mistake.');
push('');
push(row(['Area', 'Prototype', 'Why / test result']));
push(sep(3));
worse.slice().sort((a, b) => { const ia = areaOrder.indexOf(areaOf(a)); const ib = areaOrder.indexOf(areaOf(b)); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib); }).forEach((r) => push(row([areaOf(r), esc(r.name), esc(r.detail)])));
push('');

/* ---------- Notes ---------- */
push('## 6. Notes on the round');
push('');
push('- **What was tested:** every row ran in Node. `helper` ideas call at least one real 2.22.0 helper and often add a small local model for the new part; `standalone` ideas run a small logic model only. The 26 prototype modules ran in the module runner and were opened in a browser: all 26 ran, tag chips rendered, zero page errors, and 360 px width had no horizontal scroll.');
push('- **What was not tested:** real Electron windows, real audio output, the live updater feed and download, and the Windows installer. No app source changed. Screenshots or live look checks per idea were not done, so look-and-feel ideas are judged from logic and measured values.');
push('- **Existing features:** a few rows show that part of an idea already exists (for example "percent text already exists, a visual bar is new"); those rows say so in the test result. The review removed rows that only described an existing 2.22.0 feature and replaced them with new ideas.');
push('- **Overlaps:** each idea is filed once, under the area it fits best. A few ideas are variants in different places (for example, a timed pause from the title bar vs a timed Do Not Disturb in Sound); the test result says where each one acts.');
push('- **How to re-run:** from the repo root, run each `node prototypes/round-2.23/run-*.js`, then `node prototypes/round-2.23/validate.js`, then `node prototypes/build-report-2.23.js`. The module lab runner is `node prototypes/run-module-prototypes.js`.');
push('- **Totals:** ' + ideas.length + ' idea prototypes (50 app-wide + 900 per module) and 26 prototype modules = ' + (ideas.length + moduleRows.length) + ' tested prototypes.');
push('');

fs.writeFileSync(path.join(root, 'PROTOTYPES-2.23.md'), out.join('\n'));
console.log('WROTE PROTOTYPES-2.23.md: ' + out.length + ' lines, ' + ideas.length + ' idea prototypes (' + VERDICTS.map((v) => v + ' ' + total[v]).join(', ') + ') + ' + moduleRows.length + ' prototype modules (' + VERDICTS.map((v) => v + ' ' + moduleTotal[v]).join(', ') + ')');
