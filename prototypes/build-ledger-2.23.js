'use strict';

/* Builds PROTOTYPE-LEDGER.md from the result JSON files in prototypes/round-2.23/
   and the overlap triage files in triage/output-*.json.

   Tracks all 976 prototypes of the 2.23 round and which ones were added:
   - 37 Brilliant ideas (added first) + 1 Brilliant lab module (Flashcards, already in the app).
   - 414 Great/Good ideas (added after the overlap double-check; overlap under 25%) + 7 lab modules.
   - 1 Good idea skipped after check ("Deferred tab rendering").
   - 321 Great/Good ideas and 12 lab modules at 25% overlap or more (not added).

   Run: node prototypes/build-ledger-2.23.js */

const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, 'round-2.23');
const read = (name) => JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'));
const readTriage = (letter) => JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'triage', `output-${letter}.json`), 'utf8'));

const VERDICTS = ['Brilliant', 'Great', 'Good', 'Meh/Ok', 'Worse'];
const MODULE_ORDER = ['Timer', 'Alarm', 'Stopwatch', 'Reminders', 'Calc', 'Checklist', 'Saved lists', 'Notes', 'Study', 'Sound', 'Tones', 'Alerts', 'UI', 'Update', 'Focus', 'Bar', 'Backups', 'Stats'];
const FILES = [
  'results-timer-alarm-stopwatch.json', 'results-reminders-calc-checklist.json', 'results-savedlists-notes-stats.json',
  'results-study-sound-tones.json', 'results-alerts-ui-update.json', 'results-focus-bar-backups.json', 'results-appwide.json',
];

const ideas = [];
FILES.forEach((f) => read(f).forEach((r, i) => ideas.push(Object.assign({ file: f, order: i }, r))));
const moduleRows = read('results-module-prototypes.json');

/* ---------- the 37 Brilliant ideas that were added, with their overlap double-check ---------- */
const ADDED = [
  {
    name: 'Corrupt state recovery keeps a copy and starts fresh',
    overlap: 60,
    note: 'Existing load already reset bad JSON to defaults (about 60%). Extended: keep a dated copy of the bad file and show a warning bar.',
    where: '`app/overhaul-core.js` (recovery helpers), `app/app-core.js` (state load), `#ovStateWarning`',
    tests: 'time',
  },
  {
    name: 'First-run 3-step quick start card',
    overlap: 0,
    where: '`app/overhaul-core.js`, `app/app-core.js`, `app/index.html` (`#quickStart`, `[data-qs]`; key `overlay_quickstart_v1`)',
    tests: 'time',
  },
  {
    name: 'Chain a follow-up timer when one ends',
    overlap: 0,
    where: '`app/shared.js` (`followUp`), `app/overhaul-core.js` (`followUpPlan`), timer row `select[data-field="followUp"]`, `finishTimer`',
    tests: 'time',
  },
  {
    name: 'Repeat rounds with a break between them',
    overlap: 35,
    where: '`app/shared.js` (`repeatBreak`, `phase`), `app/overhaul-core.js` (`timerFinishStep`), `#timerRepeat`, `#timerRepeatBreak`',
    tests: 'time',
  },
  {
    name: 'Undo a deleted timer',
    overlap: 10,
    where: '`app/app-core.js` (delete timer + undo entry), `.ov-tool-undo`, `showToolUndo`',
    tests: 'time',
  },
  {
    name: 'Show finish clock time on running timers ("ends 14:35")',
    overlap: 15,
    where: '`app/overhaul-core.js` (`timerEndsLabel`), `app/app-core.js`, `.timer-end`',
    tests: 'time',
  },
  {
    name: 'Natural-language timer capture ("timer 10 min for tea")',
    overlap: 25,
    where: '`app/overhaul-core.js` (`parseNaturalTimer`), `app/app-palette.js`',
    tests: 'time',
  },
  {
    name: 'Catch-up window: ring up to 3 minutes late',
    overlap: 5,
    where: '`app/overhaul-core.js` (`alarmDueSlot`), `app/app.js` (alarm check loop)',
    tests: 'time',
  },
  {
    name: 'Edit an alarm time inline',
    overlap: 0,
    where: '`app/overhaul-core.js` (`applyAlarmTime`), `app/app-core.js` alarm row `input[data-field="time"]`',
    tests: 'time',
  },
  {
    name: 'Undo a stopwatch reset',
    overlap: 10,
    where: '`app/app-core.js` (reset undo entry), `.ov-tool-undo`, `showToolUndo`',
    tests: 'time',
  },
  {
    name: 'Target time with countdown ("2:15 left")',
    overlap: 0,
    where: '`app/shared.js` (`target`), `app/overhaul-core.js` (`stopwatchTargetLabel`), `#swTarget`, `#swTargetLabel`',
    tests: 'time',
  },
  {
    name: 'Natural-language date input ("tomorrow 9am", "fri 18:00")',
    overlap: 10,
    where: '`app/overhaul-core.js` (`parseNaturalDate`), `#reminderDueText`, `#reminderDueHint`',
    tests: 'time',
  },
  {
    name: 'Paste several reminders at once ("Pay rent | 2026-12-31 09:00 | monthly")',
    overlap: 0,
    where: '`app/overhaul-core.js` (`parseReminderLines`), `#reminderPasteText`, `#reminderPasteAdd`, `#reminderPasteStatus`',
    tests: 'time',
  },
  {
    name: 'Ans holds the last answer for chained sums',
    overlap: 0,
    where: '`app/tools.js` (`lastAnswer` / `ans`), `app/tools-calc-ui.js` (`.calc-ans`)',
    tests: 'tools',
  },
  {
    name: '"Roll over unfinished items" into a new list',
    overlap: 5,
    where: '`app/tools-check.js` (`rollover`), `app/tools-check-ui.js` (`[data-act="rollover"]`)',
    tests: 'tools',
  },
  {
    name: 'Tree saved lists: tick nodes and raw materials',
    overlap: 50,
    note: 'Clean copies already ticked plain checklist items only (about half). Double-checked and added only the missing half: node ticks and raw ticks (`raw:<name>` keys in `cleanDone`).',
    where: '`app/tools-check.js` (`rawDoneOn` / `setRawDone`), `app/tools-check-ui.js` (`toggle-clean` on tree nodes and raw rows)',
    tests: 'tools',
  },
  {
    name: 'Add unchecked saved items back to the checklist (restock)',
    overlap: 10,
    where: '`app/tools-check.js` (`restock`), `app/tools-check-ui.js` (`[data-act="restock"]`)',
    tests: 'tools',
  },
  {
    name: 'Search operator tag:boss',
    overlap: 20,
    where: '`app/notes-md.js` (`noteSearchQuery`), `app/notes-core.js` (`matchesNoteQuery`), `#filterNotes`',
    tests: 'notes',
  },
  {
    name: 'Heading outline panel in Big view',
    overlap: 20,
    where: '`app/notes-md.js` (`outlineFromBlocks`), `app/notes-ui.js` (`.nt-outline`), `app/notes.css`',
    tests: 'notes',
  },
  {
    name: 'Link checker lists broken wiki links',
    overlap: 30,
    where: '`app/notes-md.js` (`brokenWikiLinks`), `app/notes-tools.js` (`openLinkCheckerModal`), `#notesBig [data-side="links"]`',
    tests: 'notes',
  },
  {
    name: 'Create a reminder from the open note',
    overlap: 15,
    where: '`app/notes-core.js` (`noteRemind`), `app/notes-md.js` (`reminderDefaultsFromNote`), editor `[data-ed="remind"]`',
    tests: 'notes',
  },
  {
    name: 'Send note checklist lines to Checklist',
    overlap: 15,
    where: '`app/notes-core.js` (`noteSendTasks`), `app/notes-md.js` (`checklistLinesFromText`), editor `[data-ed="sendTasks"]`',
    tests: 'notes',
  },
  {
    name: 'Per-note version history (keep the last 5)',
    overlap: 35,
    where: '`app/shared.js` (`history`), `app/notes-core.js` (`addNoteVersionToHistory`, `restoreNoteVersion`), `app/notes-md.js` (`pushNoteVersion`), `app/notes-tools.js` (`openNoteHistory`), `[data-ed="history"]`',
    tests: 'notes',
  },
  {
    name: 'Turn a Pomodoro plan into timers',
    overlap: 40,
    where: '`app/overhaul-core.js` (`pomodoroTimerPlan`), `#ovPomodoroTimers` in the Study tab (`app/overhaul-ui.js`)',
    tests: 'shell',
  },
  {
    name: 'Weighted grade: "What do I need on the final?" calculator',
    overlap: 35,
    where: '`app/overhaul-core.js` (`gradeTargetNeed`), `#ovGradeTarget`, `#ovGradeAnswer` in the Study tab (`app/overhaul-ui.js`)',
    tests: 'shell',
  },
  {
    name: 'Timed Do Not Disturb (30 min or 1 hour) with auto-resume',
    overlap: 25,
    where: '`app/overhaul-core.js` (`dndUntil` / `dndLeft` / `dndLabel`), `#dndGroup`, `#dnd30Btn`, `#dnd60Btn`, `#dndOffBtn`, `#dndStatus` (`app/index.html`, `app/app-settings.js`, `app/overhaul-ui.js`)',
    tests: 'shell',
  },
  {
    name: 'Edit a saved tone back into the editor',
    overlap: 30,
    where: '`app/app-tools.js` (tone edit state), `#toneEditHint`, `#toneEditCancel`, `#melodySave` (`app/app.js`)',
    tests: 'shell',
  },
  {
    name: 'Save custom themes (My themes)',
    overlap: 30,
    where: '`app/overhaul-core.js` (my themes helpers), `settings.myThemes` (kept in state, so backups and restore include it), `#myThemeSave`, `#myThemeList` (`app/app-settings.js`); old key `overlay_my_themes_v1` moves over once',
    tests: 'shell',
  },
  {
    name: 'Skip this version button',
    overlap: 20,
    where: '`app/overhaul-core.js` (`shouldSkipUpdate`), `#ovUpdateSkip`, `#ovUpdateUnskip` (`app/overhaul-ui.js`, `app/app-settings.js`)',
    tests: 'shell',
  },
  {
    name: 'Act earlier when another app is fullscreen',
    overlap: 10,
    where: '`app/shared.js` (`fullscreenAct`), `app/overhaul-core.js` (`focusAutoDecision`), `electron/main.js` (Windows PowerShell detector), `#fullscreenActToggle`',
    tests: 'shell',
  },
  {
    name: 'Alt+B toggles bar mode',
    overlap: 5,
    where: '`app/overhaul-ui.js` (hotkey), `app/app-bar.js`',
    tests: 'shell',
  },
  {
    name: 'Bar presets also store detached windows',
    overlap: 40,
    where: '`app/shared.js` (`detached` in bar presets), `app/overhaul-core.js` (`barPresetLayout`), `app/app-bar.js` (`#barPresetSave`, `#barPresetList`, `#barTabPresets`)',
    tests: 'shell',
  },
  {
    name: 'Undo the last restore',
    overlap: 15,
    where: '`app/app-backups.js` (`readRestoreUndo`, `writeRestoreUndo`, `undoLastRestore`, `#ovRestoreUndo`, `#ovRestoreUndoBtn`; key `overlay_restore_undo`)',
    tests: 'backups-stats',
  },
  {
    name: 'Restore only chosen sections',
    overlap: 10,
    where: '`app/app-backups.js` (`mergeRestoreSections`, `#ovRestoreDialog`, `#ovRestoreGo`, `#ovRestoreCancel`), `app/shared.js`',
    tests: 'backups-stats',
  },
  {
    name: 'Weekly focus goal with a progress bar',
    overlap: 20,
    where: '`app/shared.js` (`focusGoalWeekly`), `app/overhaul-core.js` (`goalProgress`), `#ovFocusGoals`, `.ov-goal-bar` (`app/app-stats.js`)',
    tests: 'backups-stats',
  },
  {
    name: 'Daily focus goal ring',
    overlap: 10,
    where: '`app/shared.js` (`focusGoalDaily`), `.ov-goal-ring` (`app/app-stats.js`), `app/styles.css`',
    tests: 'backups-stats',
  },
  {
    name: 'Daily snapshot history with deltas',
    overlap: 5,
    where: '`app/shared.js` (`snapshots`), `app/overhaul-core.js` / `app/app-stats.js` (`recordDailySnapshot`, `snapshotDeltas`, `#ovDailyChange`)',
    tests: 'backups-stats',
  },
];

/* ---------- Brilliant prototypes marked and listed, but NOT added ---------- */
const SKIPPED = [
  {
    name: 'Flashcards [🃏]',
    overlap: 100,
    note: 'Already in the app. The Study tab runs the real Flashcards module (`OH.MODULES`): card parsing and scheduling in `app/overhaul-core.js` (`parseFlashcards`, `flashcardSchedule`), UI in `app/overhaul-ui.js` (`buildFlashcards`). Adding the prototype would duplicate an existing module.',
  },
];

/* ---------- Good/Great idea skipped after the <25% check ---------- */
const SKIPPED_IDEAS = [
  {
    name: 'Deferred tab rendering (paint a tab on first open)',
    reason: 'Skipped after check. `init()` runs before the add-on scripts load, and each tab already paints when it first opens. Deferring the first paint would need a core `app.js` change for no visible gain.',
  },
];

/* ---------- tests for the 37 Brilliant additions ---------- */
const TEST_COUNTS = { time: 77, tools: 41, notes: 44, shell: 53, 'backups-stats': 64 };
const TEST_FILES = {
  time: '`tests/round223-time-test.js`',
  tools: '`tests/round223-tools-test.js`',
  notes: '`tests/round223-notes-test.js`',
  shell: '`tests/round223-shell-test.js`',
  'backups-stats': '`tests/round223-backups-stats-test.js`',
};

/* ---------- tests for the Good/Great additions (<25% overlap) ---------- */
const IDEA_TEST_COUNTS = {
  timer: 101, stopwatch: 54, alarm: 51, reminders: 79, calc: 142, checklist: 187, savedlists: 67, notes: 82, study: 84,
  sound: 87, alerts: 87, ui: 65, update: 67, focus: 66, bar: 101, backups: 87, stats: 69, appwide: 79, pack: 31,
};
const AREA_KEY = {
  Timer: 'timer', Alarm: 'alarm', Stopwatch: 'stopwatch', Reminders: 'reminders', Calc: 'calc', Checklist: 'checklist',
  'Saved lists': 'savedlists', Notes: 'notes', Study: 'study', Sound: 'sound', Tones: 'sound', Alerts: 'alerts', UI: 'ui',
  Update: 'update', Focus: 'focus', Bar: 'bar', Backups: 'backups', Stats: 'stats', 'App-wide': 'appwide',
};
const AREA_HOME = {
  Timer: '`app/ideas-timer.js`, `app/ideas-timer.css`',
  Stopwatch: '`app/ideas-stopwatch.js`, `app/ideas-stopwatch.css`',
  Alarm: '`app/ideas-alarm.js`, `app/ideas-alarm.css`',
  Reminders: '`app/ideas-reminders.js`, `app/ideas-reminders.css`',
  Calc: '`app/tools.js`, `app/tools-calc-ui.js`, `app/ideas-calc.js`',
  Checklist: '`app/tools-check.js`, `app/tools-check-ui.js`, `app/ideas-checklist.js`',
  'Saved lists': '`app/ideas-savedlists.js`, `app/ideas-savedlists.css`',
  Notes: '`app/notes-md.js`, `app/notes-core.js`, `app/notes-ui.js`, `app/notes-tools.js`, `app/notes-text.js`, `app/notes-blocks.js`, `app/ideas-notes.js`',
  Study: '`app/ideas-study.js`, `app/ideas-study.css`',
  Sound: '`app/ideas-sound.js`, `app/ideas-sound.css`',
  Tones: '`app/ideas-sound.js`, `app/ideas-sound.css`',
  Alerts: '`app/app-alerts.js`, `app/alert.js`, `app/red.css`, `app/fade.css`, `electron/alerts.js`, `app/ideas-alerts.js`',
  UI: '`app/ideas-ui.js`, `app/ideas-ui.css`',
  Update: '`app/ideas-update.js`, `app/ideas-update.css`, `electron/updater.js`',
  Focus: '`app/ideas-focus.js`, `app/ideas-focus.css`',
  Bar: '`app/ideas-bar.js`, `app/ideas-bar.css`',
  Backups: '`app/app-backups.js`, `electron/backups.js`, `app/ideas-backups.js`, `app/ideas-backups.css`',
  Stats: '`app/app-stats.js`, `app/ideas-stats.js`, `app/ideas-stats.css`',
  'App-wide': '`app/ideas-appwide.js`, `app/ideas-appwide.css`',
};
/* A few prototypes were built by the add-on that owns the code they change, not by
   the add-on named after their idea area. The "Where it lives" and "Tests" cells
   must point at the files that really hold the working code. */
const NAME_HOME_OVERRIDE = {
  'Replay sound button on the alert card': 'Alerts',
  'Backup checksum stamp verified on restore': 'Backups',
  'Preview which backups are removed when lowering "Backups to keep"': 'Backups',
  'Automatic backup once after a version change': 'Backups',
  'Small "text only" backup option (no images)': 'Backups',
};
const MODULE_HOME = '`app/ideas-study.js`, `app/ideas-study.css` (ported from the lab prototype)';
const testFileFor = (key) => `\`tests/round223-ideas-${key}-test.js\``;
const testCell = (key, count) => `${testFileFor(key)} (${count})`;
const NEW_IDEA_TEST_FILES = Object.keys(IDEA_TEST_COUNTS).length;
const NEW_IDEA_TEST_CHECKS = Object.values(IDEA_TEST_COUNTS).reduce((a, b) => a + b, 0);
const TOTAL_TEST_CHECKS = 845 + NEW_IDEA_TEST_CHECKS;
const comma = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/* ---------- load the overlap triage ---------- */
const triageIdeas = [];
const triageModules = [];
['A', 'B', 'C', 'D', 'E', 'M'].forEach((letter) => {
  readTriage(letter).forEach((row) => {
    if (String(row.module || '').startsWith('Prototype module:')) triageModules.push(row);
    else triageIdeas.push(row);
  });
});

/* ---------- sanity checks ---------- */
const bad = [];
MODULE_ORDER.forEach((m) => { const n = ideas.filter((r) => r.module === m).length; if (n !== 50) bad.push(m + ' has ' + n + ' rows'); });
if (ideas.filter((r) => r.module === 'App-wide').length !== 50) bad.push('App-wide has ' + ideas.filter((r) => r.module === 'App-wide').length + ' rows');
if (ideas.length !== 950) bad.push('expected 950 idea prototypes, got ' + ideas.length);
if (moduleRows.length !== 26) bad.push('expected 26 module prototypes, got ' + moduleRows.length);

const brilliantIdeas = ideas.filter((r) => r.verdict === 'Brilliant');
const brilliantModules = moduleRows.filter((r) => r.verdict === 'Brilliant');
if (brilliantIdeas.length !== 37) bad.push('expected 37 brilliant ideas, got ' + brilliantIdeas.length);
if (brilliantModules.length !== 1) bad.push('expected 1 brilliant module, got ' + brilliantModules.length);

const ideaByName = new Map(ideas.map((r) => [r.name, r]));
const moduleByName = new Map(moduleRows.map((r) => [r.name, r]));
const addedNames = new Set(ADDED.map((a) => a.name));
if (addedNames.size !== ADDED.length) bad.push('duplicate name in ADDED');
ADDED.forEach((a) => {
  const row = ideaByName.get(a.name);
  if (!row) bad.push('ADDED name not in idea results: ' + a.name);
  else if (row.verdict !== 'Brilliant') bad.push('ADDED row is not Brilliant: ' + a.name);
  if (typeof a.overlap !== 'number' || a.overlap < 0 || a.overlap >= 75) bad.push('ADDED overlap out of range: ' + a.name);
  if (!a.where || !TEST_FILES[a.tests]) bad.push('ADDED missing where/tests: ' + a.name);
});
brilliantIdeas.forEach((r) => { if (!addedNames.has(r.name)) bad.push('Brilliant idea not tracked in ADDED: ' + r.name); });
SKIPPED.forEach((s) => {
  const row = moduleByName.get(s.name);
  if (!row) bad.push('SKIPPED name not in module results: ' + s.name);
  else if (row.verdict !== 'Brilliant') bad.push('SKIPPED row is not Brilliant: ' + s.name);
  if (s.overlap < 75) bad.push('SKIPPED overlap must be 75+ : ' + s.name);
});
brilliantModules.forEach((r) => { if (!SKIPPED.some((s) => s.name === r.name)) bad.push('Brilliant module not tracked in SKIPPED: ' + r.name); });

/* Triage rows must match the idea and module results one-to-one. */
const goodGreatIdeas = ideas.filter((r) => r.verdict === 'Good' || r.verdict === 'Great');
const goodGreatModules = moduleRows.filter((r) => r.verdict === 'Good' || r.verdict === 'Great');
if (triageIdeas.length !== goodGreatIdeas.length) bad.push(`triage has ${triageIdeas.length} idea rows, expected ${goodGreatIdeas.length}`);
if (triageModules.length !== goodGreatModules.length) bad.push(`triage has ${triageModules.length} module rows, expected ${goodGreatModules.length}`);
const triageByName = new Map();
const triageModuleByName = new Map();
const expectedBand = (n) => (n < 25 ? '<25' : n < 50 ? '25-49' : n < 75 ? '50-74' : '75+');
triageIdeas.forEach((t) => {
  if (triageByName.has(t.name)) bad.push('duplicate triage idea: ' + t.name);
  triageByName.set(t.name, t);
  const row = ideaByName.get(t.name);
  if (!row) bad.push('triage idea not in results: ' + t.name);
  else {
    if (row.verdict !== t.verdict) bad.push('triage verdict mismatch: ' + t.name);
    if (row.module !== t.module) bad.push('triage module mismatch: ' + t.name);
  }
  if (typeof t.overlap !== 'number' || t.overlap < 0 || t.overlap > 100) bad.push('bad overlap for ' + t.name);
  if (t.band !== expectedBand(t.overlap)) bad.push('band does not match overlap for ' + t.name);
  if (!t.reason || !t.where) bad.push('triage row missing reason/where: ' + t.name);
});
triageModules.forEach((t) => {
  if (triageModuleByName.has(t.name)) bad.push('duplicate triage module: ' + t.name);
  triageModuleByName.set(t.name, t);
  const row = moduleByName.get(t.name);
  if (!row) bad.push('triage module not in results: ' + t.name);
  else if (row.verdict !== t.verdict) bad.push('triage module verdict mismatch: ' + t.name);
  if (typeof t.overlap !== 'number' || t.overlap < 0 || t.overlap > 100) bad.push('bad module overlap for ' + t.name);
  if (t.band !== expectedBand(t.overlap)) bad.push('module band does not match overlap for ' + t.name);
  if (!t.reason || !t.where) bad.push('triage module row missing reason/where: ' + t.name);
});
goodGreatIdeas.forEach((r) => { if (!triageByName.has(r.name)) bad.push('Great/Good idea missing from triage: ' + r.name); });
goodGreatModules.forEach((r) => { if (!triageModuleByName.has(r.name)) bad.push('Great/Good module missing from triage: ' + r.name); });
if (triageIdeas.length !== 736) bad.push('expected 736 triaged Great/Good ideas, got ' + triageIdeas.length);
if (triageModules.length !== 19) bad.push('expected 19 triaged Great/Good modules, got ' + triageModules.length);

/* Every under-25% idea must be added, except the listed skips. Nothing at 25%+ may be added. */
const skippedIdeaNames = new Set(SKIPPED_IDEAS.map((s) => s.name));
const lowIdeas = triageIdeas.filter((t) => t.band === '<25');
const addedLowIdeas = lowIdeas.filter((t) => !skippedIdeaNames.has(t.name));
const addedLowModules = triageModules.filter((t) => t.band === '<25');
const notAddedHighIdeas = triageIdeas.filter((t) => t.band !== '<25');
const notAddedHighModules = triageModules.filter((t) => t.band !== '<25');
lowIdeas.forEach((t) => {
  const row = ideaByName.get(t.name);
  if (!AREA_KEY[t.module] || !AREA_HOME[t.module] || !IDEA_TEST_COUNTS[AREA_KEY[t.module]]) bad.push('missing area mapping for ' + t.name);
  if (!row) bad.push('missing result row for ' + t.name);
});
SKIPPED_IDEAS.forEach((s) => {
  const t = triageByName.get(s.name);
  if (!t) bad.push('skipped idea not in triage: ' + s.name);
  else if (t.band !== '<25') bad.push('skipped idea is not under 25%: ' + s.name);
  if (!triageByName.has(s.name)) bad.push('skipped idea unknown: ' + s.name);
});
addedLowModules.forEach((t) => {
  if (moduleByName.get(t.name).verdict === 'Brilliant') bad.push('low module is Brilliant: ' + t.name);
});
if (bad.length) { console.log('LEDGER BUILD FAILED: ' + bad.slice(0, 12).join('; ')); process.exit(1); }

/* ---------- helpers ---------- */
const esc = (s) => String(s == null ? '' : s).replace(/\|/g, '\\|').replace(/\r?\n/g, ' ').trim();
const row = (cells) => '| ' + cells.join(' | ') + ' |';
const sep = (n) => '|' + Array(n).fill('---').join('|') + '|';
const pct = (n) => n + '%';
const overlapBand = (n) => (n < 25 ? 'under 25% (ok)' : n < 50 ? '25–49% (ok)' : '50–74% (double-checked)');
const verdictCounts = (list) => {
  const out = {};
  VERDICTS.forEach((v) => { out[v] = list.filter((r) => r.verdict === v).length; });
  return out;
};
const countBy = (list, fn) => list.reduce((acc, item) => { const k = fn(item); acc[k] = (acc[k] || 0) + 1; return acc; }, {});
const brilliantAdded = ADDED.length;
const skippedModules = SKIPPED.length;
const addedGoodGreat = addedLowIdeas.length + addedLowModules.length;
const totalAdded = brilliantAdded + addedGoodGreat;
const otherIdeas = ideas.filter((r) => r.verdict !== 'Brilliant');
const otherModules = moduleRows.filter((r) => r.verdict !== 'Brilliant');
const bandCounts = { under25: ADDED.filter((a) => a.overlap < 25).length, b25: ADDED.filter((a) => a.overlap >= 25 && a.overlap < 50).length, b50: ADDED.filter((a) => a.overlap >= 50).length };
const ideaVerdicts = verdictCounts(ideas);
const moduleVerdicts = verdictCounts(moduleRows);
const triageIdeaBands = countBy(triageIdeas, (t) => t.band);
const triageModuleBands = countBy(triageModules, (t) => t.band);
const ideaLowByArea = countBy(addedLowIdeas, (t) => t.module);
const skippedIdea = SKIPPED_IDEAS[0];
const notAddedBelowGood = ideas.filter((r) => r.verdict !== 'Brilliant' && r.verdict !== 'Good' && r.verdict !== 'Great').length + moduleRows.filter((r) => r.verdict !== 'Brilliant' && r.verdict !== 'Good' && r.verdict !== 'Great').length;
const totalTracked = ideas.length + moduleRows.length;
const totalAccounted = brilliantAdded + skippedModules + addedGoodGreat + SKIPPED_IDEAS.length + notAddedHighIdeas.length + notAddedHighModules.length + notAddedBelowGood;
if (totalAccounted !== totalTracked) console.log(`WARNING: account total ${totalAccounted} != tracked ${totalTracked}`);

/* ---------- status helpers for the full register ---------- */
function ideaStatus(r) {
  if (r.verdict === 'Brilliant') {
    const a = ADDED.find((x) => x.name === r.name);
    return { status: '**Added**', detail: a ? 'Section 1 #' + (ADDED.indexOf(a) + 1) + ' · tested in ' + TEST_FILES[a.tests] : '—' };
  }
  if (r.verdict === 'Good' || r.verdict === 'Great') {
    const t = triageByName.get(r.name);
    if (t.band === '<25') {
      if (skippedIdeaNames.has(r.name)) return { status: 'Skipped after check', detail: skippedIdea.reason };
      const homeKey = AREA_KEY[NAME_HOME_OVERRIDE[r.name] || r.module];
      return { status: '**Added**', detail: `Section 2 · overlap ${pct(t.overlap)} · tested in ${testFileFor(homeKey)} (${IDEA_TEST_COUNTS[homeKey]})` };
    }
    if (t.band === '75+') return { status: '**Marked, not added** (75%+)', detail: `Already in the app (${pct(t.overlap)} overlap): ${esc(t.reason)}` };
    if (t.band === '50-74') return { status: 'Not added (50–74%)', detail: `Double-checked, not added (${pct(t.overlap)} overlap): ${esc(t.reason)}` };
    return { status: 'Not added (25–49%)', detail: `Outside the under-25% add rule (${pct(t.overlap)} overlap): ${esc(t.reason)}` };
  }
  return { status: 'Not selected', detail: 'Verdict below Good.' };
}
function moduleStatus(r) {
  if (r.verdict === 'Brilliant') {
    const skip = SKIPPED.find((s) => s.name === r.name);
    return { status: skip ? '**Marked, not added**' : 'Not selected', detail: skip ? 'Already in the app (Study tab: flashcards). See section 3.' : '—' };
  }
  if (r.verdict === 'Good' || r.verdict === 'Great') {
    const t = triageModuleByName.get(r.name);
    if (t.band === '<25') return { status: '**Added**', detail: `Section 2b · overlap ${pct(t.overlap)} · tested in ${testFileFor('study')} (${IDEA_TEST_COUNTS.study})` };
    if (t.band === '75+') return { status: '**Marked, not added** (75%+)', detail: `Already in the app (${pct(t.overlap)} overlap): ${esc(t.reason)}` };
    if (t.band === '50-74') return { status: 'Not added (50–74%)', detail: `Double-checked, not added (${pct(t.overlap)} overlap): ${esc(t.reason)}` };
    return { status: 'Not added (25–49%)', detail: `Outside the under-25% add rule (${pct(t.overlap)} overlap): ${esc(t.reason)}` };
  }
  return { status: 'Not selected', detail: 'Verdict below Good.' };
}

/* ---------- markdown ---------- */
const L = [];
L.push('# Prototype ledger — round 2.23');
L.push('');
L.push('This ledger tracks **every prototype** from the 2.23 prototyping round and shows which ones were added to the app.');
L.push('It is built from the result files in `prototypes/round-2.23/` and the overlap checks in `triage/output-*.json`. Rebuild it with `node prototypes/build-ledger-2.23.js`.');
L.push('The full test notes for each prototype are in [PROTOTYPES-2.23.md](PROTOTYPES-2.23.md). Release notes are in [OVERHAUL-2.23.0.md](OVERHAUL-2.23.0.md).');
L.push('');
L.push('How the round ran:');
L.push('');
L.push('1. **Brilliant prototypes (38).** All 37 Brilliant ideas were added. The 1 Brilliant lab module (Flashcards) overlaps the app by about 100%, so it is marked and listed, not added.');
L.push('2. **Good and Great prototypes (755 = 736 ideas + 19 lab modules).** Each one was checked against the current app for overlap. Every idea and module with **under 25% overlap** was added (414 ideas + 7 lab modules). One under-25% idea was skipped after check (Deferred tab rendering).');
L.push('3. **Overlap rule.** Under 25%: add. 25% to 49%: not added in this follow-up. 50% to 74%: double-checked, not added here unless it was a Brilliant (37 Brilliant rule). 75% or more: marked and listed, not added.');
L.push('');
L.push('## Summary');
L.push('');
L.push('| Item | Count |');
L.push('|---|---|');
L.push('| Idea prototypes in this round | ' + ideas.length + ' (19 areas × 50) |');
L.push('| Lab module prototypes in this round | ' + moduleRows.length + ' (10 new + 16 old modules) |');
L.push('| **All prototypes tracked in this ledger** | **' + totalTracked + '** |');
L.push('| **Added to the app in round 2.23** | **' + totalAdded + '** (' + brilliantAdded + ' Brilliant + ' + addedGoodGreat + ' Good/Great under 25% overlap) |');
L.push('| Brilliant prototypes | ' + (brilliantIdeas.length + brilliantModules.length) + ' (37 ideas added; 1 module marked, not added: Flashcards) |');
L.push('| Good/Great prototypes with under 25% overlap | ' + (lowIdeas.length + addedLowModules.length) + ' (414 ideas + 7 modules added; 1 idea skipped after check) |');
L.push('| Good/Great prototypes at 25–49% overlap | ' + (triageIdeaBands['25-49'] || 0) + ' ideas + ' + (triageModuleBands['25-49'] || 0) + ' module (not added) |');
L.push('| Good/Great prototypes at 50–74% overlap | ' + (triageIdeaBands['50-74'] || 0) + ' ideas (double-checked, not added) |');
L.push('| Good/Great prototypes at 75% or more overlap | ' + (triageIdeaBands['75+'] || 0) + ' ideas + ' + (triageModuleBands['75+'] || 0) + ' modules (marked, not added) |');
L.push('| Not selected (verdict below Good: Meh/Ok, Worse) | ' + notAddedBelowGood + ' |');
L.push('');
L.push('Overlap bands for the ' + brilliantAdded + ' added Brilliant ideas: ' + bandCounts.under25 + ' under 25%, ' + bandCounts.b25 + ' at 25–49%, ' + bandCounts.b50 + ' at 50–74% (double-checked and added as extensions).');
L.push('');
L.push('Overlap bands for all ' + triageIdeas.length + ' Good/Great ideas: ' + lowIdeas.length + ' under 25%, ' + (triageIdeaBands['25-49'] || 0) + ' at 25–49%, ' + (triageIdeaBands['50-74'] || 0) + ' at 50–74%, ' + (triageIdeaBands['75+'] || 0) + ' at 75% or more. For the ' + triageModules.length + ' Good/Great lab modules: ' + addedLowModules.length + ' under 25%, ' + (triageModuleBands['25-49'] || 0) + ' at 25–49%, ' + (triageModuleBands['75+'] || 0) + ' at 75% or more.');
L.push('');
L.push('Verdict counts for all 976 prototypes:');
L.push('');
L.push('| Verdict | Idea prototypes (950) | Lab modules (26) | Total (976) |');
L.push('|---|---|---|---|');
VERDICTS.forEach((v) => L.push(row([v, ideaVerdicts[v], moduleVerdicts[v], ideaVerdicts[v] + moduleVerdicts[v]])));
L.push('');
L.push('## 1. Brilliant prototypes added (' + brilliantAdded + ')');
L.push('');
L.push('All 37 are tracked below. Tests live in the `tests/round223-*` files (see the count in the last column).');
L.push('');
L.push(row(['#', 'Area', 'Prototype', 'Overlap', 'Decision / check', 'Where it lives', 'Tests']));
L.push(sep(7));
ADDED.forEach((a, i) => {
  const r = ideaByName.get(a.name);
  const decision = (a.overlap >= 50 ? 'Double-checked, added. ' : 'Added. ') + (a.note || '');
  L.push(row([
    i + 1,
    r.module,
    '**' + esc(a.name) + '**',
    pct(a.overlap) + ' (' + overlapBand(a.overlap) + ')',
    esc(decision.trim()),
    a.where,
    TEST_FILES[a.tests] + ' (' + TEST_COUNTS[a.tests] + ')',
  ]));
});
L.push('');
L.push('### Test files for the Brilliant additions');
L.push('');
L.push('| Suite | File | Checks |');
L.push('|---|---|---|');
Object.keys(TEST_FILES).forEach((k) => L.push(row([k, TEST_FILES[k], TEST_COUNTS[k]])));
L.push('');
L.push('Existing tests also run unchanged (except `tests/tools-test.js`, which now expects the goal and snapshot fields on stats).');
L.push('');
L.push('## 2. Good and Great ideas added with under 25% overlap (' + addedLowIdeas.length + ')');
L.push('');
L.push('Every row below is a Great or Good idea prototype whose overlap check came in under 25%. The overlap %, the reason, and the existing-code evidence are in `triage/output-*.json`. The "Where it lives" column names the files that hold the working code; each area also has its own add-on script loaded after `app.js` through `app/ideas-kit.js`.');
L.push('');
L.push('Per-area rule: the new per-item and settings data is kept in `localStorage` side tables under `overlay_ideas_v1_*`, because the shared normalizers drop unknown fields from state items. New notes, lists, timers, alarms and reminders themselves still live in the main state and backups.');
L.push('');
const lowByArea = {};
lowIdeas.forEach((t) => { if (!skippedIdeaNames.has(t.name)) { lowByArea[t.module] = lowByArea[t.module] || []; lowByArea[t.module].push(t); } });
let addedIdeaNo = 0;
MODULE_ORDER.concat(['App-wide']).forEach((m) => {
  const list = lowByArea[m] || [];
  if (!list.length) return;
  L.push('### ' + m + ' (' + list.length + ')');
  L.push('');
  L.push(row(['#', 'Prototype', 'Verdict', 'Overlap', 'Why it is new', 'Where it lives', 'Tests']));
  L.push(sep(7));
  list.forEach((t) => {
    addedIdeaNo += 1;
    const home = NAME_HOME_OVERRIDE[t.name] || m;
    const key = AREA_KEY[home];
    L.push(row([
      addedIdeaNo,
      '**' + esc(t.name) + '**',
      t.verdict,
      pct(t.overlap) + ' (' + overlapBand(t.overlap) + ')',
      esc(t.reason),
      AREA_HOME[home],
      testCell(key, IDEA_TEST_COUNTS[key]),
    ]));
  });
  L.push('');
});
L.push('### 2b. Good and Great lab modules added with under 25% overlap (' + addedLowModules.length + ')');
L.push('');
L.push('These seven lab module prototypes were ported into the Study tab as real tools inside `app/ideas-study.js`. Each has working inputs and results (date calculator, quadratic solver, typing speed test, priority matrix, bionic reading, text diff, readability).');
L.push('');
L.push(row(['#', 'Module prototype', 'Verdict', 'Overlap', 'Why it is new', 'Where it lives', 'Tests']));
L.push(sep(7));
addedLowModules.forEach((t, i) => {
  L.push(row([
    i + 1,
    '**' + esc(t.name) + '**',
    t.verdict,
    pct(t.overlap) + ' (' + overlapBand(t.overlap) + ')',
    esc(t.reason),
    MODULE_HOME,
    testCell('study', IDEA_TEST_COUNTS.study),
  ]));
});
L.push('');
L.push('### Test files for the Good/Great additions');
L.push('');
L.push('| Area | File | Checks |');
L.push('|---|---|---|');
Object.keys(IDEA_TEST_COUNTS).forEach((k) => L.push(row([k, testFileFor(k), IDEA_TEST_COUNTS[k]])));
L.push('');
L.push('`package.json` now runs all ' + NEW_IDEA_TEST_FILES + ' new test files plus the 10 files that were already there. `npm test` runs ' + comma(TOTAL_TEST_CHECKS) + ' checks in total. The `pack` file checks the shared side-table pack used by every add-on.');
L.push('');
L.push('### Electron bridges added for these ideas');
L.push('');
L.push('`electron/preload.js` and `electron/main.js` gained the desktop bridges the add-ons ask for: tray tooltip text, window snap zones, bar top-edge peek, detached-module snap, quiet update install, save-text downloads (ics/json/csv), focus pause hotkey + tray item, screen lock/unlock holds, live dim preview, restore-full for detached windows, and a detached Timer hold while a timer runs. Not checked in this Linux VM: the real Electron window, tray menu, native snapping, the installer and Windows notifications.');
L.push('');
L.push('## 3. Marked and listed, not added');
L.push('');
L.push('| Area | Prototype | Verdict | Overlap | Status | Why and where it already lives |');
L.push('|---|---|---|---|---|---|');
SKIPPED.forEach((s) => {
  const r = moduleByName.get(s.name);
  L.push(row([r ? r.module : 'Prototype module', '**' + esc(s.name) + '**', 'Brilliant', '~' + pct(s.overlap) + ' (75% or more)', '**Marked, not added**', esc(s.note)]));
});
const skippedRow = triageByName.get(skippedIdea.name);
L.push(row([skippedRow ? skippedRow.module : 'App-wide', '**' + esc(skippedIdea.name) + '**', skippedRow ? skippedRow.verdict : 'Good', pct(skippedRow ? skippedRow.overlap : 15) + ' (under 25%)', '**Skipped after check**', esc(skippedIdea.reason)]));
L.push('');
L.push('No Brilliant idea was skipped for overlap. The other 37 Brilliant ideas were below 75%.');
L.push('');
L.push('### Good/Great prototypes not added because of overlap (25% or more)');
L.push('');
L.push('These were tracked and checked, but were not added: 268 ideas at 25–49%, 37 ideas at 50–74% (double-checked), and 16 ideas + 11 lab modules at 75% or more (already in the app). The full register below lists each one with its overlap number, status and reason.');
L.push('');
L.push('| Band | Ideas | Lab modules | Status |');
L.push('|---|---:|---:|---|');
L.push('| 25–49% | ' + (triageIdeaBands['25-49'] || 0) + ' | ' + (triageModuleBands['25-49'] || 0) + ' | Not added (outside the under-25% add rule) |');
L.push('| 50–74% | ' + (triageIdeaBands['50-74'] || 0) + ' | ' + (triageModuleBands['50-74'] || 0) + ' | Double-checked, not added |');
L.push('| 75% or more | ' + (triageIdeaBands['75+'] || 0) + ' | ' + (triageModuleBands['75+'] || 0) + ' | Marked and listed, not added |');
L.push('');
L.push('The 268 ideas at 25–49% are near-misses: the app already covers part of each idea. Examples: `Flexible duration typing` (25%), `One-tap start from a preset` (45%), `Snooze a reminder by 10 minutes from the row` (35%), and `Night volume cap` (25%). They stay listed in the full register so a later round can pick them up.');
L.push('');
L.push('## 4. Double-check notes (50% or more overlap, Brilliant additions)');
L.push('');
L.push('These items were checked twice before a decision:');
L.push('');
L.push('1. **Corrupt state recovery keeps a copy and starts fresh (App-wide, 60%).** The 2.22 app already caught unreadable state JSON and started with defaults. That is about 60% of the idea. It was extended, not rebuilt: a dated copy of the bad file is kept (`overlay-state-v3-corrupt-YYYY-MM-DD.json`) and a warning bar (`#ovStateWarning`) tells the user what happened.');
L.push('2. **Tree saved lists: tick nodes and raw materials (Saved lists, 50%).** The 2.22 clean-copy view already ticked plain checklist items. That is about half. The missing half was added: ticks for tree nodes and raw material rows (`raw:<name>` keys in `cleanDone`).');
L.push('3. **Flashcards (Prototype module, ~100%).** Already built into the Study tab, so it is marked and listed here, not added again.');
L.push('');
L.push('All other Brilliant ideas were 40% or lower. The highest were Pomodoro plan into timers (40%), bar presets with detached windows (40%), repeat rounds with breaks (35%), per-note history (35%), and the weighted-grade target calculator (35%).');
L.push('');
L.push('For the Good/Great follow-up, every one of the 755 prototypes was checked against the working tree (2.22.0 plus the 37 Brilliant additions) before deciding. The per-row overlap, reason and evidence are in `triage/output-A.json` (Timer, Alarm, Stopwatch, Reminders), `output-B.json` (Calc, Checklist, Saved lists), `output-C.json` (Notes, Study, Sound, Tones), `output-D.json` (Alerts, UI, Update, Focus), `output-E.json` (Bar, Backups, Stats, App-wide), and `output-M.json` (lab modules).');
L.push('');
L.push('## 5. Full register — every prototype in round 2.23');
L.push('');
L.push('Status legend: **Added** = built in round 2.23 (section 1 for Brilliant, section 2 for Good/Great under 25%). **Marked, not added** = 75% or more overlap, so it is listed only. **Skipped after check** = under 25% overlap but not built (one idea). **Not added (25–49%)** and **Not added (50–74%)** = outside the add rule for this follow-up. **Not selected** = verdict below Good. Overlap is shown for every Great/Good prototype; Meh/Ok and Worse prototypes were not overlap-scored.');
L.push('');
MODULE_ORDER.concat(['App-wide']).forEach((m) => {
  const list = ideas.filter((r) => r.module === m);
  L.push('### ' + m + ' (idea prototypes: ' + list.length + ')');
  L.push('');
  L.push(row(['#', 'Prototype', 'Verdict', 'Overlap', 'Status', 'Added details']));
  L.push(sep(6));
  list.forEach((r, i) => {
    const st = ideaStatus(r);
    const t = (r.verdict === 'Good' || r.verdict === 'Great') ? triageByName.get(r.name) : null;
    L.push(row([i + 1, esc(r.name), r.verdict, t ? pct(t.overlap) : '—', st.status, st.detail]));
  });
  L.push('');
});
L.push('### Prototype modules (' + moduleRows.length + ')');
L.push('');
L.push(row(['#', 'Module prototype', 'Verdict', 'Overlap', 'Status', 'Note']));
L.push(sep(6));
moduleRows.forEach((r, i) => {
  const st = moduleStatus(r);
  const t = (r.verdict === 'Good' || r.verdict === 'Great') ? triageModuleByName.get(r.name) : null;
  L.push(row([i + 1, esc(r.name), r.verdict, t ? pct(t.overlap) : (r.verdict === 'Brilliant' ? '~100%' : '—'), st.status, st.detail]));
});
L.push('');
L.push('## 6. Files touched for the added work');
L.push('');
L.push('- Add-on layer: `app/ideas-kit.js` (shared helpers: side-table storage, safe render wrappers, toasts, copy, DOM helpers), `app/ideas-pack.js` (shared pack: the side tables travel with the saved state, backups, export files, import and restore under the state key `__ideas`), `app/ideas.css`, and 18 area files `app/ideas-*.js` + `app/ideas-*.css` (timer, stopwatch, alarm, reminders, calc, checklist, savedlists, notes, study, sound, alerts, ui, update, focus, bar, backups, stats, appwide), loaded by `app/index.html` after `app.js`.');
L.push('- Shared files changed for the added ideas: `app/tools.js`, `app/tools-calc-ui.js` (Calc functions and UI), `app/tools-check.js`, `app/tools-check-ui.js` (checklist fields and views), `app/notes-md.js`, `app/notes-core.js`, `app/notes-ui.js`, `app/notes-tools.js`, `app/notes-text.js`, `app/notes-blocks.js` (Notes), `app/app-alerts.js`, `app/alert.js`, `app/red.css`, `app/fade.css`, `electron/alerts.js` (Alerts, incl. custom reminder snooze minutes on the popup cards), `app/app-backups.js`, `electron/backups.js` (Backups + side-table pack on restore), `app/app-stats.js` (Stats), `app/app-core.js`, `app/app.js` (state save, backup, import and export hooks for the side-table pack), `electron/updater.js` (Update), `electron/main.js` + `electron/preload.js` (desktop bridges), `app/overhaul-ui.js` (version fallback 2.23.0).');
L.push('- Brilliant additions (first pass): `app/shared.js`, `app/overhaul-core.js`, `app/app-core.js`, `app/app-tools.js`, `app/app-palette.js`, `app/app-settings.js`, `app/app-bar.js`, `app/app-backups.js`, `app/app-stats.js`, `app/app.js`, `app/overhaul-ui.js`, `app/overhaul.css`, `app/help.js`, `app/index.html`, `app/styles.css`, `app/notes.css`, `app/tools.css`, `electron/main.js`.');
L.push('- Tests: `tests/round223-ideas-*-test.js` (' + NEW_IDEA_TEST_FILES + ' new files, ' + comma(NEW_IDEA_TEST_CHECKS) + ' checks, including the shared side-table pack test) plus the 5 `tests/round223-*-test.js` files from the Brilliant pass; `tests/tools-test.js` updated for the new stats fields; `package.json` test script runs all of them. `npm test`: ' + comma(TOTAL_TEST_CHECKS) + ' checks pass.');
L.push('- Overlap checks: `triage/output-A.json` … `output-E.json`, `triage/output-M.json`; ledger builder and ledger: `prototypes/build-ledger-2.23.js`, `PROTOTYPE-LEDGER.md`; release notes: `OVERHAUL-2.23.0.md`.');
L.push('- Version: `package.json`, `package-lock.json` and `APP_VERSION_FALLBACK` set to 2.23.0.');
L.push('');
L.push('Not checked in this Linux VM: the real Electron window, the tray menu and tooltip, native window snap and bar peek, Windows notifications, the Windows PowerShell fullscreen detector, the real backup bridge on disk, and the installer.');
L.push('');

fs.writeFileSync(path.join(__dirname, '..', 'PROTOTYPE-LEDGER.md'), L.join('\n'));
console.log('OK: PROTOTYPE-LEDGER.md built. Tracked ' + totalTracked + ' prototypes; ' + totalAdded + ' added (' + brilliantAdded + ' Brilliant + ' + addedGoodGreat + ' Good/Great under 25%); ' + (skippedModules + SKIPPED_IDEAS.length) + ' skipped; ' + (notAddedHighIdeas.length + notAddedHighModules.length) + ' Good/Great at 25%+ overlap; ' + notAddedBelowGood + ' below Good.');
