'use strict';

/* Round 2.23 checks for Backups (undo restore, chosen sections) and Stats
   (focus goals, daily ring, snapshot history). Run: node tests/round223-backups-stats-test.js */

const fs = require('fs');
const vm = require('vm');
const crypto = require('crypto');

const results = [];
const check = (name, cond, detail) => results.push({ name, ok: Boolean(cond), detail: cond ? undefined : detail });
const eq = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  results.push({ name, ok, detail: ok ? undefined : { got, want } });
};

const store = new Map();
const ctx = {
  window: {},
  crypto,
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
  localStorage: {
    getItem: (key) => (store.has(String(key)) ? store.get(String(key)) : null),
    setItem: (key, value) => store.set(String(key), String(value)),
    removeItem: (key) => store.delete(String(key)),
  },
};
ctx.window.crypto = crypto;
vm.createContext(ctx);
['app/shared.js', 'app/overhaul-core.js', 'app/app-backups.js', 'app/app-stats.js'].forEach((file) => {
  vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, { filename: file });
});
const BT = ctx.window.OverlayBackupTools;
const ST = ctx.window.OverlayStats;
const OH = ctx.window.OverlayOverhaul;

check('backup tools load', Boolean(BT && typeof BT.mergeRestoreSections === 'function'));
check('stats tools load', Boolean(ST && typeof ST.goalProgress === 'function'));

/* ---------- Backups: chosen sections ---------- */

const current = {
  tab: 'timer',
  notes: ['n1', 'n2', 'n3'],
  noteFolders: ['f1'],
  check: { lists: ['l1'], saved: ['s1'] },
  timers: ['t1', 't2'],
  reminders: ['r1'],
  settings: { theme: { accent: '#111111' } },
};
const backup = {
  tab: 'notes',
  notes: ['n1', 'n2', 'n3', 'n4', 'n5'],
  noteFolders: ['f1', 'f2'],
  check: { lists: ['l1', 'l2', 'l3', 'l4', 'l5', 'l6', 'l7'], saved: ['s1', 's2'] },
  timers: ['x1', 'x2', 'x3'],
  reminders: ['r1', 'r2'],
  settings: { theme: { accent: '#222222' } },
};

const picked = BT.mergeRestoreSections(current, backup, ['notes', 'checklists']);
check('merge notes + checklists: notes 3 -> 5', picked && picked.notes.length === 5, picked && picked.notes);
check('merge notes + checklists: folders 1 -> 2', picked && picked.noteFolders.length === 2, picked && picked.noteFolders);
check('merge notes + checklists: checklists 1 -> 7', picked && picked.check.lists.length === 7, picked && picked.check.lists);
check('merge notes + checklists: timers stay 2', picked && picked.timers.length === 2 && picked.timers.join() === 't1,t2', picked && picked.timers);
check('merge notes + checklists: reminders stay 1', picked && picked.reminders.length === 1, picked && picked.reminders);
check('merge notes + checklists: settings stay current', picked && picked.settings.theme.accent === '#111111', picked && picked.settings);
check('merge does not change the current state', current.notes.length === 3 && current.check.lists.length === 1, current);
check('merge result is a copy', picked && (picked.notes !== backup.notes && picked.notes !== current.notes));
picked.notes.push('changed');
check('merge copy edit does not touch the backup', backup.notes.length === 5, backup.notes.length);

const timerOnly = BT.mergeRestoreSections(current, backup, ['timers']);
check('only timers picked: timers 2 -> 3', timerOnly.timers.length === 3 && timerOnly.timers.join() === 'x1,x2,x3', timerOnly.timers);
check('only timers picked: notes stay 3', timerOnly.notes.length === 3 && timerOnly.check.lists.length === 1, timerOnly.notes);

const emptyBackup = { notes: ['only note'] };
const missing = BT.mergeRestoreSections(current, emptyBackup, ['notes', 'timers']);
check('missing section in backup resets to default (key removed)', missing && missing.notes.length === 1 && !Object.prototype.hasOwnProperty.call(missing, 'timers'), missing);
check('missing section keeps unselected sections', missing && missing.reminders.length === 1 && missing.check.lists.length === 1, missing);

const allIds = BT.restoreSectionIds();
const all = BT.mergeRestoreSections(current, backup, allIds);
check('all sections picked copies every backup section', all && all.notes.length === 5 && all.timers.length === 3 && all.settings.theme.accent === '#222222' && all.reminders.length === 2, all);
check('settings restore keeps My themes from the backup', (() => {
  const cur = { settings: { theme: { accent: '#111111' }, myThemes: [] }, notes: ['n1'] };
  const bak = { settings: { theme: { accent: '#222222' }, myThemes: [{ id: 't1', name: 'Lab', accent: '#123456', background: '#070809', text: '#e3e6ea' }] }, notes: ['n1', 'n2'] };
  const merged = BT.mergeRestoreSections(cur, bak, ['settings']);
  return merged && merged.settings.myThemes.length === 1 && merged.settings.myThemes[0].name === 'Lab' && merged.notes.length === 1;
})());

eq('no sections -> null', BT.mergeRestoreSections(current, backup, []), null);
eq('unknown sections only -> null', BT.mergeRestoreSections(current, backup, ['hack', 'nope']), null);
eq('sections are de-duplicated and ordered', BT.normalizeRestoreSections(['settings', 'notes', 'notes', 'bogus']), ['notes', 'settings']);
eq('proto keys are not copied', (() => {
  const dirty = JSON.parse('{"notes":["a"],"__proto__":{"polluted":true}}');
  const merged = BT.mergeRestoreSections({}, dirty, ['notes']);
  return Object.prototype.hasOwnProperty.call(merged, 'polluted') || Object.prototype.hasOwnProperty.call(merged, '__proto__');
})(), false);

/* ---------- Backups: summary and undo-restore marker ---------- */

const summary = BT.backupSummaryText(backup, 'manual-2026-12-21T05-12-30-123Z.json');
check('summary names the backup time', summary.includes('Backup from 2026-12-21 05:12'), summary);
check('summary lists the counts', summary.includes('5 notes') && summary.includes('2 folders') && summary.includes('7 checklists') && summary.includes('2 reminders') && summary.includes('3 timers'), summary);
check('summary falls back for unknown names', BT.backupSummaryText(backup, 'manual-mock-1.json').includes('unknown time'));

BT.clearRestoreUndo();
eq('no marker at first', BT.readRestoreUndo(), null);
const marker = BT.writeRestoreUndo({ name: 'before-restore-2026-12-21T05-12-30-123Z.json', at: '2026-12-21T05:13:00.000Z', from: 'auto-2026-12-21T04-00-00-000Z.json', sections: ['notes', 'checklists', 'hack'] });
check('marker is written', marker && marker.name.startsWith('before-restore-'), marker);
const readBack = BT.readRestoreUndo();
check('marker round-trips', readBack && readBack.name === marker.name && readBack.from === 'auto-2026-12-21T04-00-00-000Z.json', readBack);
eq('marker sections are cleaned', readBack.sections, ['notes', 'checklists']);
const items = [
  { name: 'auto-2026-12-21T04-00-00-000Z.json', reason: 'auto' },
  { name: 'before-restore-2026-12-21T05-12-30-123Z.json', reason: 'before-restore', savedAt: '2026-12-21T05:12:30.123Z' },
];
check('undo target finds the safety backup', BT.restoreUndoTarget(readBack, items) === items[1]);
eq('undo target is null when the file is gone', BT.restoreUndoTarget(readBack, [items[0]]), null);
eq('undo target is null without a marker', BT.restoreUndoTarget(null, items), null);
ctx.localStorage.setItem('overlay_restore_undo', '{bad json');
eq('bad marker JSON is ignored', BT.readRestoreUndo(), null);
ctx.localStorage.setItem('overlay_restore_undo', JSON.stringify({ name: '' }));
eq('empty marker name is ignored', BT.readRestoreUndo(), null);
BT.clearRestoreUndo();
eq('marker clears', BT.readRestoreUndo(), null);

/* ---------- Stats: focus goals and ring ---------- */

const daily = ST.goalProgress(1, 2);
check('daily goal 1 h of 2 h -> 50%', daily.pct === 50 && daily.fill === 50, daily);
const weekly = ST.goalProgress(6, 10);
check('weekly goal 6 h of 10 h -> 60%', weekly.pct === 60 && weekly.fill === 60, weekly);
const over = ST.goalProgress(12, 10);
check('over goal keeps 120% text and caps the bar at 100', over.pct === 120 && over.fill === 100, over);
const noGoal = ST.goalProgress(3, 0);
check('zero goal gives no percentage', noGoal.pct === 0 && noGoal.fill === 0 && noGoal.goal === 0, noGoal);
check('negative hours count as zero', ST.goalProgress(-4, 2).pct === 0);
check('goal text formatting trims trailing zeros', ST.statsHoursText(2) === '2' && ST.statsHoursText(1.5) === '1.5' && ST.statsHoursText(0.25) === '0.25', ST.statsHoursText(1.5));

const ring50 = ST.goalRingOffset(50, 26);
const circumference = 2 * Math.PI * 26;
check('ring circumference matches radius', Math.abs(ring50.circumference - circumference) < 0.01, ring50);
check('ring at 50% is half offset', Math.abs(ring50.offset - circumference / 2) < 0.01, ring50);
check('ring at 0% is a full offset', Math.abs(ST.goalRingOffset(0, 26).offset - circumference) < 0.01);
check('ring at 100% is zero offset', ST.goalRingOffset(100, 26).offset === 0);
check('ring over 100% stays empty', ST.goalRingOffset(140, 26).offset === 0);
check('ring under 0% stays full', Math.abs(ST.goalRingOffset(-20, 26).offset - circumference) < 0.01);

/* Saved stopwatch runs: today 1 h, two days ago 2 h, four days ago 3 h -> 6 h in 7 days. */
const NOW = new Date(2026, 11, 21, 12, 0, 0, 0);
const runAt = (daysAgo, hours) => {
  const when = new Date(2026, 11, 21 - daysAgo, 10, 0, 0, 0);
  return { id: `r${daysAgo}`, total: Math.round(hours * 3600000), endedAt: when.toISOString(), laps: 0 };
};
const runs = [runAt(0, 1), runAt(2, 2), runAt(4, 3), runAt(9, 5)];
const focus = ST.statsFocusSummary(runs, NOW);
check('weekly focus total is 6 h from the last 7 days', focus.total === 6, focus.total);
check('today focus is 1 h', focus.today === 1, focus.today);
check('seven day rows come back', Array.isArray(focus.days) && focus.days.length === 7, focus.days);
check('no runs gives zero focus', ST.statsFocusSummary([], NOW).total === 0 && ST.statsFocusSummary([], NOW).today === 0);
check('activitySparkline helper is available for the check', Boolean(OH && typeof OH.activitySparkline === 'function'));

/* ---------- Stats: daily snapshot history and deltas ---------- */

const yesterday = { day: '2026-12-20', notes: 2, timersDone: 3, focusMin: 45 };
const today = { day: '2026-12-21', notes: 5, timersDone: 4, focusMin: 70 };
eq('deltas: +3 notes, +1 timer, +25 min focus', ST.snapshotDeltas(yesterday, today), { notes: 3, timersDone: 1, focusMin: 25 });
eq('negative deltas work', ST.snapshotDeltas(today, yesterday), { notes: -3, timersDone: -1, focusMin: -25 });
eq('no previous snapshot -> null', ST.snapshotDeltas(null, today), null);
eq('no current snapshot -> null', ST.snapshotDeltas(yesterday, null), null);
eq('delta labels', [ST.deltaLabel(3, 'note', 'notes'), ST.deltaLabel(1, 'note', 'notes'), ST.deltaLabel(-2, 'note', 'notes'), ST.deltaLabel(0, 'note', 'notes'), ST.deltaLabel(25, 'min', 'min')], ['+3 notes', '+1 note', '-2 notes', 'same', '+25 min']);

let snaps = ST.recordDailySnapshot([], yesterday);
eq('first snapshot is added', snaps, [yesterday]);
snaps = ST.recordDailySnapshot(snaps, today);
eq('a new day is appended in order', snaps.map((row) => row.day), ['2026-12-20', '2026-12-21']);
snaps = ST.recordDailySnapshot(snaps, { day: '2026-12-21', notes: 6, timersDone: 5, focusMin: 80 });
check('same day replaces its row', snaps.length === 2 && snaps[1].notes === 6 && snaps[1].focusMin === 80, snaps);
const inputBefore = JSON.stringify(snaps);
ST.recordDailySnapshot(snaps, { day: 'bad', notes: 1 });
ST.recordDailySnapshot(snaps, null);
check('bad snapshots are ignored', JSON.stringify(ST.recordDailySnapshot(snaps, { day: 'bad' })) === inputBefore && JSON.stringify(snaps) === inputBefore);
snaps = ST.recordDailySnapshot(snaps, { day: '2026-12-19', notes: 1, timersDone: 1, focusMin: 10 });
eq('out-of-order day is sorted into place', snaps.map((row) => row.day), ['2026-12-19', '2026-12-20', '2026-12-21']);

let many = [];
for (let i = 1; i <= 16; i += 1) {
  const day = `2026-12-${String(i).padStart(2, '0')}`;
  many = ST.recordDailySnapshot(many, { day, notes: i, timersDone: i, focusMin: i * 5 });
}
check('history keeps only the last 14 days', many.length === 14, many.length);
check('oldest days are dropped first', many[0].day === '2026-12-03' && many[13].day === '2026-12-16', [many[0].day, many[13].day]);
check('negative and junk counts clamp to zero', (() => {
  const list = ST.recordDailySnapshot([], { day: '2026-12-21', notes: -4, timersDone: 'x', focusMin: 3.9 });
  return list[0].notes === 0 && list[0].timersDone === 0 && list[0].focusMin === 3;
})());

let pass = 0;
results.forEach((row) => {
  if (row.ok) pass += 1;
  else console.log('FAIL:', row.name, row.detail === undefined ? '' : JSON.stringify(row.detail));
});
console.log(`ROUND 2.23 BACKUPS/STATS TESTS: ${pass}/${results.length} passed`);
process.exit(pass === results.length ? 0 : 1);
