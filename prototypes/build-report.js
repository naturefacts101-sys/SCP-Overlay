'use strict';

/* Builds PROTOTYPES-2.18.md from the result JSON files. Run: node prototypes/build-report.js */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, name), 'utf8'));
const appwide = read('results-appwide.json');
const nodeRes = read('results-node.json');
const modA = read('results-browser-modules-a.json');
const modB = read('results-browser-modules-b.json');
const modC = read('results-browser-modules-c.json');
const protoMods = read('results-module-prototypes.json');
const allModuleRes = [].concat(nodeRes, modA, modB, modC);

const ORDER = { Worked: 0, Marginal: 1, Worse: 2 };
/* These browser batches mostly exercise helpers/constructed data around the module than its live UI. */
const HELPER_LEVEL = new Set(['app/app-core.js', 'app/app-bar.js', 'app/app-settings.js', 'app/app-tools.js', 'app/app-alerts.js', 'app/app-backups.js', 'app/app-stats.js']);
const verdictCount = (list) => list.reduce((m, r) => { m[r.verdict] = (m[r.verdict] || 0) + 1; return m; }, { Worked: 0, Marginal: 0, Worse: 0 });
const esc = (s) => String(s == null ? '' : s).replace(/\|/g, '\\|').replace(/\n/g, ' ').trim();
const groupLabel = (module) => (module === 'app/tools.js (arithmetic)' ? 'app/tools.js — arithmetic' : module);

/* Every JS source file in app/ and electron/ mapped to a result group. */
const FILE_MAP = [
  ['app/app.js', 'app/app.js'], ['app/app-alerts.js', 'app/app-alerts.js'], ['app/app-backups.js', 'app/app-backups.js'],
  ['app/app-bar.js', 'app/app-bar.js'], ['app/app-core.js', 'app/app-core.js'], ['app/app-notes.js', 'app/app-notes.js'],
  ['app/app-palette.js', 'app/app-palette.js'], ['app/app-settings.js', 'app/app-settings.js'], ['app/app-stats.js', 'app/app-stats.js'],
  ['app/app-tools.js', 'app/app-tools.js'], ['app/shared.js', 'app/shared.js'], ['app/tools.js', 'app/tools.js (arithmetic)'],
  ['app/tools-calc-ui.js', 'app/tools-calc-ui.js'], ['app/tools-check.js', 'app/tools-check.js'], ['app/tools-check-ui.js', 'app/tools-check-ui.js'],
  ['app/notes-md.js', 'app/notes-md.js'], ['app/notes-zip.js', 'app/notes-zip.js'], ['app/notes-core.js', 'app/notes-core.js'],
  ['app/notes-blocks.js', 'app/notes-blocks.js'], ['app/notes-text.js', 'app/notes-text.js'], ['app/notes-tools.js', 'app/notes-tools.js'],
  ['app/notes-ui.js', 'app/notes-ui.js'], ['app/notes-media-ui.js', 'app/notes-media-ui.js'], ['app/notes-web.js', 'app/notes-web.js'],
  ['app/notes-lab.js', 'app/notes-lab.js'], ['app/help.js', 'app/help.js'], ['app/module.js', 'app/module.js'],
  ['app/alert.js', 'app/alert.js + alert.html'], ['app/splash.js', 'app/splash.js + splash.html'],
  ['electron/main.js', 'electron/main.js'], ['electron/alerts.js', 'electron/alerts.js'], ['electron/backups.js', 'electron/backups.js'],
  ['electron/ghost.js', 'electron/ghost.js'], ['electron/media.js', 'electron/media.js'], ['electron/preload.js', 'electron/preload*.js'],
  ['electron/preload-alert.js', 'electron/preload*.js'], ['electron/preload-ghost.js', 'electron/preload*.js'], ['electron/preload-module.js', 'electron/preload*.js'],
];

/* Verify every app/electron JS file exists and has prototype results. */
const actualJs = [];
['app', 'electron'].forEach((dir) => {
  fs.readdirSync(path.join(root, dir)).filter((f) => f.endsWith('.js')).forEach((f) => actualJs.push(dir + '/' + f));
});
const missingFromMap = actualJs.filter((f) => !FILE_MAP.some(([file]) => file === f));
if (missingFromMap.length) throw new Error('JS files missing from coverage map: ' + missingFromMap.join(', '));
const mappedGroups = new Set(FILE_MAP.map(([, g]) => g));
const missingResults = [...mappedGroups].filter((g) => !allModuleRes.some((r) => r.module === g));
if (missingResults.length) throw new Error('coverage groups without results: ' + missingResults.join(', '));

const out = [];
const push = (line) => out.push(line);
const totals = verdictCount(allModuleRes.concat(appwide, protoMods));

push('# Overlay 2.18.0 — prototype round (whole app, every module, new module ideas)');
push('');
push('This round ran after v2.18.0 was built and archived. Every idea here was a **runtime prototype or a stand-alone prototype file**. No app source file was changed by this round, and none of these ideas are in `archive/v2.18.0` / `Overlay-source-v2.18.0.zip`.');
push('');
push('How the tests ran:');
push('- **App-wide (50):** runtime prototypes in the preview browser (injected styles/listeners/helpers through `page.evaluate`) against the mock desktop bridge (`tests/overlay-mock.js`), fresh page, cache off.');
push('- **Per module (253):** pure logic prototypes through Node (`vm`) for `shared`, `tools` (arithmetic), `tools-check`, `notes-md`, `notes-zip`, and Electron helpers; browser prototypes for the other 24 JS files (including the module window `module.html`, alert window `alert.html` and splash `splash.html`) plus the shell markup/styles. Rows for `app/app-core.js`, `app/app-bar.js`, `app/app-settings.js`, `app/app-tools.js`, `app/app-alerts.js`, `app/app-backups.js` and `app/app-stats.js` are marked **(helper-level)**: they mostly test helpers or constructed data around the module, not every live module control.');
push('- **Prototype modules (16):** 16 new stand-alone module ideas in `prototypes/modules/`, loaded by `prototypes/index.html` and tested by `prototypes/run-module-prototypes.js` plus a browser run of the lab (all 16 opened, ran and rendered with zero page errors). Screenshot: `shots/v218-proto-modules-lab.png`.');
push('- Commands: `node prototypes/run-node-prototypes.js`, `node prototypes/run-module-prototypes.js`, `node prototypes/build-report.js`. The Node runners and prototype-module lab are saved and can be re-run. The app-wide and browser module rows were captured with ad-hoc `page.evaluate` scripts during the round; their scripts were not saved, but all results are kept in `prototypes/results-*.json`.');
push('');
push('Verdicts:');
push('- **Worked** — the prototype ran as intended and is worth adding later.');
push('- **Marginal** — it works, but the value is small, it overlaps an existing feature, or it needs more work before it earns a button.');
push('- **Worse** — the prototype shows a bad trade-off (clutter, risk, distraction) or needs a missing engine/feature, so it is rejected as done.');
push('');
push('## Totals');
push('');
push('| Area | Prototypes | Worked | Marginal | Worse |');
push('|------|-----------:|-------:|---------:|------:|');
const area = (label, list) => { const c = verdictCount(list); push(`| ${label} | ${list.length} | ${c.Worked} | ${c.Marginal} | ${c.Worse} |`); };
area('App-wide', appwide);
area('Per-module (all source modules)', allModuleRes);
area('Prototype modules', protoMods);
push(`| **Total** | **${appwide.length + allModuleRes.length + protoMods.length}** | **${totals.Worked}** | **${totals.Marginal}** | **${totals.Worse}** |`);
push('');

/* ---------- App-wide ---------- */
push('## 1. App-wide prototypes (50)');
push('');
push('Runtime prototypes on the whole app: shell, navigation, data safety, notes/tasks, settings, support and quality.');
push('');
['Worked', 'Marginal', 'Worse'].forEach((verdict) => {
  const list = appwide.filter((r) => r.verdict === verdict);
  push(`### App-wide — ${verdict} (${list.length})`);
  push('');
  push('| # | Prototype | Test result |');
  push('|---|-----------|-------------|');
  list.forEach((r, i) => push(`| ${i + 1} | ${esc(r.name)} | ${esc(r.detail)} |`));
  push('');
});

/* ---------- Per-module coverage ---------- */
push('## 2. Per-module prototypes (253)');
push('');
push(`Every JavaScript source file in \`app/\` and \`electron/\` (${actualJs.length}/${actualJs.length}) is covered, plus the shell markup/styles. CSS files are covered through their owning modules (\`tools.css\` → tools UI, \`module.css\` → module window, \`fade.css\`/\`red.css\` → alert window, \`splash.css\` → splash).`);
push('');
push('### Coverage map');
push('');
push('| Source file | Result group | Tested | Worked | Marginal | Worse |');
push('|-------------|--------------|-------:|-------:|---------:|------:|');
FILE_MAP.forEach(([file, group]) => {
  const list = allModuleRes.filter((r) => r.module === group);
  const c = verdictCount(list);
  push(`| \`${file}\` | ${esc(groupLabel(group))}${HELPER_LEVEL.has(group) ? ' (helper-level)' : ''} | ${list.length} | ${c.Worked} | ${c.Marginal} | ${c.Worse} |`);
});
const shell = allModuleRes.filter((r) => r.module.startsWith('app shell'));
if (shell.length) {
  const c = verdictCount(shell);
  push(`| \`app/index.html\`, \`app/styles.css\`, \`app/notes.css\` | app shell (markup/styles) | ${shell.length} | ${c.Worked} | ${c.Marginal} | ${c.Worse} |`);
}
push('');

/* Module detail sections in a readable order. */
const groups = [...new Set(allModuleRes.map((r) => r.module))];
const groupOrder = [
  'app/shared.js',
  'app/tools.js (arithmetic)',
  'app/tools-check.js',
  'app/app-core.js',
  'app/app.js',
  'app/tools-calc-ui.js',
  'app/tools-check-ui.js',
  'app/app-tools.js',
  'app/app-alerts.js',
  'app/app-bar.js',
  'app/app-settings.js',
  'app/app-notes.js',
  'app/app-backups.js',
  'app/app-stats.js',
  'app/app-palette.js',
  'app/notes-md.js',
  'app/notes-zip.js',
  'app/notes-core.js',
  'app/notes-blocks.js',
  'app/notes-text.js',
  'app/notes-tools.js',
  'app/notes-ui.js',
  'app/notes-media-ui.js',
  'app/notes-web.js',
  'app/notes-lab.js',
  'app/help.js',
  'app/module.js',
  'app/alert.js + alert.html',
  'app/splash.js + splash.html',
  'app shell (index.html + styles/notes.css)',
  'electron/main.js',
  'electron/alerts.js',
  'electron/backups.js',
  'electron/ghost.js',
  'electron/media.js',
  'electron/preload*.js',
];
groups.sort((a, b) => {
  const ia = groupOrder.indexOf(a); const ib = groupOrder.indexOf(b);
  return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib) || a.localeCompare(b);
});
groups.forEach((group) => {
  const list = allModuleRes.filter((r) => r.module === group).slice().sort((a, b) => ORDER[a.verdict] - ORDER[b.verdict]);
  const c = verdictCount(list);
  push(`### ${esc(groupLabel(group))}${HELPER_LEVEL.has(group) ? ' (helper-level)' : ''} — ${list.length} prototypes (${c.Worked} Worked, ${c.Marginal} Marginal, ${c.Worse} Worse)`);
  push('');
  push('| Prototype | Test result | Verdict |');
  push('|-----------|-------------|---------|');
  list.forEach((r) => push(`| ${esc(r.name)} | ${esc(r.detail)} | **${r.verdict}** |`));
  push('');
});

/* ---------- Prototype modules ---------- */
const modCtx = { window: {}, console, Date, Math, JSON, Number, String, Array, Object, Set, Map, RegExp, Error };
vm.createContext(modCtx);
fs.readdirSync(path.join(__dirname, 'modules')).filter((f) => f.endsWith('.js')).sort().forEach((f) => vm.runInContext(fs.readFileSync(path.join(__dirname, 'modules', f), 'utf8'), modCtx, { filename: f }));
const modDefs = modCtx.window.OverlayProtoModules || [];
const modInfo = (id) => modDefs.find((m) => m.id === id) || { icon: '', name: id, summary: '' };
const pm = protoMods.map((r) => {
  const m = String(r.module).match(/\(([^)]+)\)/);
  const id = m ? m[1] : '';
  return Object.assign({}, r, modInfo(id), { id });
});

push('## 3. Prototype modules (16 new module ideas)');
push('');
push('These are stand-alone prototype modules, not app code. Open `prototypes/index.html` in any browser to try them: each has inputs, a Run button and a result card. They are sorted Worked → Marginal → Worse. Suggested order to build later: the Worked study tools first, then review the Marginal ones against existing features.');
push('');
['Worked', 'Marginal', 'Worse'].forEach((verdict) => {
  const list = pm.filter((r) => r.verdict === verdict);
  push(`### Prototype modules — ${verdict} (${list.length})`);
  push('');
  push('| Module | What it does | Test result |');
  push('|--------|--------------|-------------|');
  list.forEach((r) => push(`| ${r.icon || ''} ${esc(r.name)} | ${esc(r.summary)} | ${esc(r.detail)} |`));
  push('');
});

push('## 4. Notes on the round');
push('');
push('- The strongest Worked ideas for a later version: the prototype round shows the biggest wins in the arithmetic module (gcd/lcm/median/statistics, significant figures, bit operations, natural-language percentages), the notes engine (callouts, task progress, heading anchors, DOIs), ZIP enhancements (content-hash image dedupe, Windows reserved names, README/CSV indexes), and the new study modules (Flashcards, Pomodoro planner, Unit converter, Weighted grade calculator, Habit streaks, Study time log, Citation formatter, Monthly budget, Backup doctor). ZIP reserved names and parentheses in relative links came out of the audit and are fixed in 2.18.0; content-hash image dedupe and README/CSV indexes remain ideas.');
push('- Most Marginal ideas were already covered elsewhere: History tape, search fields, quick toggles, count labels and extra clocks repeat existing settings, Help, Stats or export dialogs. They are safe to skip.');
push('- Worse items are kept in the report so they are not re-proposed by mistake: random/string results in the deterministic calculator, print/offline/update banners without desktop support, tab reordering, confetti, extra highlight colours and emoji, and duplicate modules (ambient mixer with no audio engine, task board duplicating Checklists).');
push('- Existing app tests after v2.18.0 still pass: tools 80/80, main stub 163/163, backups 20/20, notes 85/85, and `node --check` is clean.');
push('');

fs.writeFileSync(path.join(root, 'PROTOTYPES-2.18.md'), out.join('\n'));
console.log(`WROTE PROTOTYPES-2.18.md (${out.length} lines, ${allModuleRes.length} module prototypes, ${appwide.length} app-wide, ${protoMods.length} prototype modules)`);
