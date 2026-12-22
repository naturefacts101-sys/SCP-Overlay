'use strict';

/* Overlay 2.23 Good/Great ideas: Stopwatch add-on checks.
   Run: node tests/round223-ideas-stopwatch-test.js */

const fs = require('fs');
const vm = require('vm');

const store = {};
const ctx = {
  window: {},
  console,
  Date,
  Math,
  JSON,
  Number,
  String,
  Array,
  Object,
  Set,
  Map,
  RegExp,
  Error,
  Promise,
  parseFloat,
  parseInt,
  isNaN,
  setTimeout,
  clearTimeout,
};
ctx.window.localStorage = {
  getItem: (key) => (Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null),
  setItem: (key, value) => {
    store[key] = String(value);
  },
  removeItem: (key) => {
    delete store[key];
  },
};
vm.createContext(ctx);
['app/ideas-kit.js', 'app/ideas-stopwatch.js'].forEach((file) => {
  vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, { filename: file });
});
const SW = ctx.window.OverlayIdeasStopwatch;
const OI = ctx.window.OverlayIdeasKit;

const results = [];
const check = (name, cond, detail) => results.push({ name, ok: Boolean(cond), detail: cond ? undefined : detail });
const SEC = 1000;
const MIN = 60000;

/* ---------- exports and formatting ---------- */

check('add-on exports its helpers on window', Boolean(SW && OI && typeof SW.formatStopwatch === 'function' && typeof SW.lapDeltas === 'function'));
check('default prefs seed two presets and turn centiseconds on', SW.DEFAULT_PREFS.showCentis === true && SW.DEFAULT_PREFS.presets.length === 2 && SW.DEFAULT_PREFS.presets[1].seconds === 300);
check('formatStopwatch shows centiseconds', SW.formatStopwatch(0, true) === '00:00.00' && SW.formatStopwatch(65230, true) === '01:05.23');
check('formatStopwatch can hide centiseconds', SW.formatStopwatch(65230, false) === '01:05' && SW.formatStopwatch(3661230, false) === '01:01:01');
check('formatStopwatch handles negative and junk values', SW.formatStopwatch(-50, true) === '00:00.00' && SW.formatStopwatch('x', false) === '00:00');
check('formatShort gives the compact readout for chips and title', SW.formatShort(0) === '00:00' && SW.formatShort(65230) === '01:05' && SW.formatShort(3661230) === '1:01:01');

/* ---------- preset durations ---------- */

check('plain preset number means minutes', SW.parseDurationSeconds('5') === 300 && SW.parseDurationSeconds('1.5') === 90);
check('preset seconds and colon forms parse', SW.parseDurationSeconds('90s') === 90 && SW.parseDurationSeconds('1:30') === 90 && SW.parseDurationSeconds('1:02:03') === 3723);
check('preset unit forms parse', SW.parseDurationSeconds('5m') === 300 && SW.parseDurationSeconds('1m30s') === 90 && SW.parseDurationSeconds('1h 30m') === 5400 && SW.parseDurationSeconds(' 5 min ') === 300);
check('preset parser rejects bad and empty text', SW.parseDurationSeconds('abc') === null && SW.parseDurationSeconds('') === null && SW.parseDurationSeconds(null) === null && SW.parseDurationSeconds('0') === null && SW.parseDurationSeconds('2:99') === null && SW.parseDurationSeconds('-5') === null);

/* ---------- laps: splits, deltas, consistency ---------- */

const threeLaps = [{ n: 1, total: 60 * SEC }, { n: 2, total: 140 * SEC }, { n: 3, total: 230 * SEC }];
{
  const rows = SW.lapDeltas(threeLaps);
  check('lapDeltas computes split times from totals', rows.length === 3 && rows[0].time === 60000 && rows[1].time === 80000 && rows[2].time === 90000);
  check('lapDeltas gives the change vs the previous lap', rows[0].delta === null && rows[1].delta === 20000 && rows[2].delta === 10000);
  check('lapDeltas handles an empty lap list', SW.lapDeltas([]).length === 0 && SW.lapDeltas(null).length === 0);
  check('lap numbers default to their position', SW.lapDeltas([{ total: 5000 }])[0].n === 1);
}
check('formatDelta prints plus, minus and zero changes', SW.formatDelta(1200) === '+1.2 s' && SW.formatDelta(-800) === '−0.8 s' && SW.formatDelta(0) === '0.0 s');
check('formatDelta hides tiny changes and missing values', SW.formatDelta(20) === '0.0 s' && SW.formatDelta(null) === '—' && SW.formatDelta(undefined) === '—');
{
  const none = SW.lapConsistency([{ n: 1, total: 10000 }]);
  check('consistency needs at least two laps', none.enough === false && none.label === '—' && none.steady === false);
  const equal = SW.lapConsistency([{ n: 1, total: 30000 }, { n: 2, total: 60000 }, { n: 3, total: 90000 }]);
  check('equal laps are steady with zero spread', equal.enough === true && equal.steady === true && equal.stdDev === 0 && equal.label === 'steady ±0.0 s');
  const even = SW.lapConsistency([{ n: 1, total: 10000 }, { n: 2, total: 20800 }, { n: 3, total: 31200 }]);
  check('close laps get a steady score with the spread in seconds', even.steady === true && /^steady ±0\.\d s$/.test(even.label));
  const uneven = SW.lapConsistency([{ n: 1, total: 10000 }, { n: 2, total: 40000 }, { n: 3, total: 100000 }]);
  check('uneven laps are flagged as uneven', uneven.steady === false && /^uneven ±\d+\.\d s$/.test(uneven.label) && uneven.stdDev > 20000);
}
check('rollingAverage uses the last three splits', Math.round(SW.rollingAverage([{ n: 1, total: 10000 }, { n: 2, total: 30000 }, { n: 3, total: 60000 }, { n: 4, total: 100000 }], 3)) === 30000);
check('rollingAverage uses all laps when there are fewer than three', Math.round(SW.rollingAverage([{ n: 1, total: 10000 }, { n: 2, total: 30000 }], 3)) === 15000 && SW.rollingAverage([], 3) === null);
{
  const sorted = SW.sortLapsFastest(threeLaps);
  check('sortLapsFastest orders by split time', sorted.map((r) => r.n).join(',') === '1,2,3' && sorted.every((r, i, a) => i === 0 || a[i - 1].time <= r.time));
  const mixed = SW.sortLapsFastest([{ n: 1, total: 30000 }, { n: 2, total: 40000 }, { n: 3, total: 60000 }]);
  check('sortLapsFastest puts the quickest split first', mixed.map((r) => r.time).join(',') === '10000,20000,30000' && mixed[0].n === 2 && mixed[2].n === 1);
  check('sortLapsFastest leaves the original list alone', threeLaps[0].total === 60000 && threeLaps.length === 3);
}

/* ---------- saved runs ---------- */

const runSession = { id: 'run1', total: 230000, endedAt: new Date(2026, 11, 21, 9, 5).toISOString(), laps: 3 };
const runMeta = { name: 'Math practice', subject: 'Math practice', noteId: '', noteTitle: '', lapsData: threeLaps };
check('averageLap uses saved lap splits', Math.round(SW.averageLap(runSession, runMeta)) === 76667);
check('averageLap falls back to total over lap count', SW.averageLap({ total: 90000, laps: 3 }, {}) === 30000 && SW.averageLap({ total: 90000, laps: 0 }, {}) === null);
check('runTitle prefers name, then subject, then note title', SW.runTitle(runSession, runMeta) === 'Math practice' && SW.runTitle(runSession, { subject: 'Bio' }) === 'Bio' && SW.runTitle(runSession, { noteTitle: 'Cells' }) === 'Cells' && SW.runTitle(runSession, {}) === 'Run');
check('dateLabel prints a local date and time', SW.dateLabel(new Date(2026, 11, 21, 9, 5).toISOString()) === '2026-12-21 09:05' && SW.dateLabel('nope') === '');
{
  const text = SW.runSummaryText(runSession, runMeta, true);
  check('runSummaryText includes name, total, average and laps', text.includes('Math practice — 03:50.00') && text.includes('3 laps') && text.includes('avg lap 01:16.66') && text.includes('LAP 2  02:20.00  (split 01:20.00)'));
  const noLaps = SW.runSummaryText({ id: 'r2', total: 90000, endedAt: runSession.endedAt, laps: 3 }, {}, false);
  check('runSummaryText works without saved lap details', noLaps.includes('Run — 01:30') && noLaps.includes('avg lap 00:30') && !noLaps.includes('LAP 1'));
}
{
  const md = SW.runMarkdown(runSession, runMeta, true);
  check('runMarkdown starts with a title and summary lines', md.startsWith('# Stopwatch run — Math practice') && md.includes('- Total: **03:50.00**') && md.includes('- Laps: 3') && md.includes('- Average lap: 01:16.66'));
  check('runMarkdown has a Markdown table with each lap', md.includes('| Lap | Split | Total |') && md.includes('| --- | --- | --- |') && md.includes('| 1 | 01:00.00 | 01:00.00 |') && md.includes('| 2 | 01:20.00 | 02:20.00 |') && md.includes('| 3 | 01:30.00 | 03:50.00 |'));
  const noLaps = SW.runMarkdown({ id: 'r3', total: 45000, endedAt: runSession.endedAt, laps: 0 }, {}, false);
  check('runMarkdown skips the table when there are no laps', !noLaps.includes('| Lap | Split | Total |') && noLaps.includes('- Total: **00:45**'));
}

/* ---------- CSV export ---------- */

check('csvCell quotes commas, quotes and newlines', SW.csvCell('a,b') === '"a,b"' && SW.csvCell('say "hi"') === '"say ""hi"""' && SW.csvCell('plain') === 'plain' && SW.csvCell(12) === '12');
{
  const runs = {
    run1: { name: 'Math, "hard"', lapsData: threeLaps },
    run2: { name: '', noteTitle: 'Cells' },
  };
  const sessions = [runSession, { id: 'run2', total: 90000, endedAt: new Date(2026, 11, 20, 18, 0).toISOString(), laps: 0 }];
  const csv = SW.historyCsv(sessions, runs, true);
  const lines = csv.split('\n');
  check('historyCsv starts with the column header', lines[0] === 'run,ended,total_ms,total,laps,average_lap_ms,average_lap');
  check('historyCsv escapes names and writes totals', lines[1] === '"Math, ""hard""",2026-12-21 09:05,230000,03:50.00,3,76667,01:16.66', lines[1]);
  check('historyCsv uses the note title and leaves a missing average blank', lines[2] === 'Cells,2026-12-20 18:00,90000,01:30.00,0,,', lines[2]);
  check('historyCsv returns only the header for no runs', SW.historyCsv([], {}, true).split('\n').length === 1);
}

/* ---------- search ---------- */

{
  const runs = { run1: { name: 'Math practice' }, run2: { name: '', noteTitle: 'Biology cells' } };
  const sessions = [runSession, { id: 'run2', total: 90000, endedAt: new Date(2026, 11, 20, 18, 0).toISOString(), laps: 0 }];
  check('filterRuns returns every run for an empty query', SW.filterRuns(sessions, runs, '').length === 2 && SW.filterRuns(sessions, runs, null).length === 2);
  check('filterRuns finds runs by name', SW.filterRuns(sessions, runs, 'math').map((s) => s.id).join(',') === 'run1');
  check('filterRuns finds runs by note title and date', SW.filterRuns(sessions, runs, 'biology').map((s) => s.id).join(',') === 'run2' && SW.filterRuns(sessions, runs, '2026-12-21').map((s) => s.id).join(',') === 'run1');
  check('filterRuns matches total and lap words', SW.filterRuns(sessions, runs, '03:50').map((s) => s.id).join(',') === 'run1' && SW.filterRuns(sessions, runs, '3 laps').map((s) => s.id).join(',') === 'run1' && SW.filterRuns(sessions, runs, '0 laps').map((s) => s.id).join(',') === 'run2');
  check('filterRuns gives nothing for a miss and survives junk', SW.filterRuns(sessions, runs, 'zzz').length === 0 && SW.filterRuns(null, null, 'x').length === 0);
}

/* ---------- timers and alerts ---------- */

check('autoLapDue fires only after the interval has passed', SW.autoLapDue(60000, 0, 60) === true && SW.autoLapDue(59999, 0, 60) === false && SW.autoLapDue(120000, 60000, 60) === true);
check('autoLapDue is always false when auto-lap is off', SW.autoLapDue(900000, 0, 0) === false && SW.autoLapDue(900000, 0, -5) === false);
check('targetReached needs a real target and enough time', SW.targetReached(300000, 300000) === true && SW.targetReached(299999, 300000) === false && SW.targetReached(300000, 0) === false);
check('firstUseHintNeeded only warns for click-through before it is seen', SW.firstUseHintNeeded('passthrough', { passthroughHintSeen: false }) === true && SW.firstUseHintNeeded('passthrough', { passthroughHintSeen: true }) === false && SW.firstUseHintNeeded('nothing', {}) === false && SW.firstUseHintNeeded('minimize', {}) === false);

/* ---------- Study time log entries ---------- */

{
  const sessions = [
    runSession,
    { id: 'run2', total: 90000, endedAt: new Date(2026, 11, 20, 18, 0).toISOString(), laps: 0 },
    { id: 'run3', total: 30000, endedAt: new Date(2026, 11, 19, 8, 0).toISOString(), laps: 0 },
  ];
  const runs = {
    run1: { name: 'Math practice' },
    run2: { name: '', noteTitle: 'Cells' },
    run3: { name: '', subject: '', noteTitle: '' },
  };
  const log = SW.studyLogFromRuns(sessions, runs);
  check('study log keeps only named or note-linked runs', log.length === 2 && log[0].id === 'run1' && log[1].id === 'run2');
  check('study log entry carries the subject, time and lap count', log[0].subject === 'Math practice' && log[0].total === 230000 && log[0].laps === 3 && log[0].endedAt === runSession.endedAt);
  check('study log falls back to the note title as subject', log[1].subject === 'Cells' && log[1].total === 90000);
  check('study log survives empty input', SW.studyLogFromRuns(null, null).length === 0);
}

/* ---------- side-table round trip through the kit ---------- */

check('kit storage round-trips a side table under the ideas prefix', (() => {
  OI.write('stopwatch_test', { autoLapSec: 30 });
  return store[OI.PREFIX + 'stopwatch_test'] === JSON.stringify({ autoLapSec: 30 }) && OI.read('stopwatch_test', null).autoLapSec === 30;
})());
check('kit storage returns the fallback for missing keys and bad JSON', OI.read('stopwatch_missing', { ok: true }).ok === true && (() => {
  store[OI.PREFIX + 'stopwatch_bad'] = '{broken';
  return OI.read('stopwatch_bad', []).length === 0;
})());

/* ---------- Report ---------- */

let failed = 0;
results.forEach((r) => {
  if (!r.ok) failed += 1;
});
if (failed) {
  results.filter((r) => !r.ok).forEach((r) => console.log('FAIL: ' + r.name + (r.detail !== undefined ? ' — ' + JSON.stringify(r.detail) : '')));
}
console.log(`OK: ${results.length - failed} checks passed (stopwatch), ${results.length} total.`);
process.exit(failed ? 1 : 0);
