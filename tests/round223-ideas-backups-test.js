'use strict';

/* Round 2.23 Good/Great ideas: Backups checks.
   Run: node tests/round223-ideas-backups-test.js */

const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');

const results = [];
const check = (name, cond, detail) => results.push({ name, ok: Boolean(cond), detail: cond ? undefined : detail });
const eq = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  results.push({ name, ok, detail: ok ? undefined : { got, want } });
};

const {
  createBackups,
  prunePlan,
  trimLogByAge,
  FOLDER_WARN_BYTES,
  FOLDER_LIMIT_BYTES,
  LOG_MAX_AGE_DAYS,
} = require('../electron/backups.js');

/* ---------- renderer helpers (app/ideas-backups.js) ---------- */

const store = new Map();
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
  localStorage: {
    getItem: (key) => (store.has(String(key)) ? store.get(String(key)) : null),
    setItem: (key, value) => store.set(String(key), String(value)),
    removeItem: (key) => store.delete(String(key)),
  },
};
ctx.window.localStorage = ctx.localStorage;
vm.createContext(ctx);
['app/shared.js', 'app/ideas-kit.js', 'app/ideas-backups.js'].forEach((file) => {
  vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, { filename: file });
});
const IB = ctx.window.OverlayIdeasBackups;
check('ideas-backups helper object loads', Boolean(IB && typeof IB.prunePlan === 'function'));

const tempRoots = [];
function makeRoot(tag) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), `overlay-bk23-${tag}-`));
  tempRoots.push(root);
  return root;
}
function stampName(reason, ms) {
  return `${reason}-${new Date(ms).toISOString().replace(/[:.]/g, '-')}`;
}
function writeNamed(dir, reason, ms, text) {
  fs.mkdirSync(dir, { recursive: true });
  const name = `${stampName(reason, ms)}.json`;
  fs.writeFileSync(path.join(dir, name), text, 'utf8');
  return name;
}
const item = (name, reason, savedAt, extra) => Object.assign({ name, reason, savedAt, size: 100 }, extra || {});
const DAY = 86400000;

/* ---------- pure prune rules (shared by electron and renderer) ---------- */

const NOW = Date.parse('2026-12-21T12:00:00.000Z');
const sameMonth = [1, 2, 3, 4, 5].map((n) => item(`m${n}`, 'manual', `2026-12-2${n}T10:00:00.000Z`));
const plain = prunePlan(sameMonth, { keep: 3, now: NOW });
eq('same month, keep 3: keeps newest three', plain.keep.slice().sort(), ['m3', 'm4', 'm5']);
eq('same month, keep 3: removes the two oldest', plain.remove.slice().sort(), ['m1', 'm2']);

const pinned = prunePlan(sameMonth, { keep: 1, pins: { m1: true }, now: NOW });
eq('a pinned old backup is extra and never removed', pinned.keep.slice().sort(), ['m1', 'm5']);
eq('pins do not use up the keep count', pinned.remove.slice().sort(), ['m2', 'm3', 'm4']);

const kinds = [
  item('a1', 'auto', '2026-12-21T01:00:00.000Z'),
  item('a2', 'auto', '2026-12-21T02:00:00.000Z'),
  item('a3', 'auto', '2026-12-21T03:00:00.000Z'),
  item('a4', 'auto', '2026-12-21T04:00:00.000Z'),
  item('m1', 'manual', '2026-12-21T05:00:00.000Z'),
  item('m2', 'manual', '2026-12-21T06:00:00.000Z'),
];
const perKind = prunePlan(kinds, { keep: 1, keepByKind: { auto: 2, manual: 1 }, now: NOW });
eq('per-kind counts: 2 autos and 1 manual stay', perKind.keep.slice().sort(), ['a3', 'a4', 'm2']);
eq('per-kind counts: the rest go', perKind.remove.slice().sort(), ['a1', 'a2', 'm1']);

const months = [
  item('d2', 'manual', '2026-12-20T10:00:00.000Z'),
  item('d1', 'manual', '2026-12-19T10:00:00.000Z'),
  item('n2', 'manual', '2026-11-20T10:00:00.000Z'),
  item('n1', 'manual', '2026-11-19T10:00:00.000Z'),
  item('o2', 'manual', '2026-10-20T10:00:00.000Z'),
  item('o1', 'manual', '2026-10-19T10:00:00.000Z'),
];
const monthly = prunePlan(months, { keep: 2, now: NOW });
eq('monthly snapshots: one per month stays beyond the keep count', monthly.keep.slice().sort(), ['d1', 'd2', 'n2', 'o2']);
eq('monthly snapshots: older extras in each month go', monthly.remove.slice().sort(), ['n1', 'o1']);
const noMonthly = prunePlan(months, { keep: 2, options: { monthlySnapshots: false }, now: NOW });
eq('monthly snapshots off: only the newest two stay', noMonthly.keep.slice().sort(), ['d1', 'd2']);

const aged = [
  item('old', 'auto', '2026-12-10T12:00:00.000Z'),
  item('pinned-old', 'auto', '2026-11-01T12:00:00.000Z'),
  item('fresh', 'auto', '2026-12-20T12:00:00.000Z'),
  item('old-manual', 'manual', '2026-11-01T12:00:00.000Z'),
];
const agedPlan = prunePlan(aged, { keep: 5, pins: { 'pinned-old': true }, options: { autoMaxAgeDays: 7 }, now: NOW });
check('auto backups older than 7 days are removed', agedPlan.remove.includes('old'), agedPlan);
check('pinned old auto backups stay', agedPlan.keep.includes('pinned-old'), agedPlan);
check('recent auto backups stay', agedPlan.keep.includes('fresh'), agedPlan);
check('manual backups are not touched by the auto age rule', agedPlan.keep.includes('old-manual'), agedPlan);

const mirror = IB.prunePlan(kinds, { keep: 1, keepByKind: { auto: 2, manual: 1 }, now: NOW });
eq('renderer preview matches the electron prune rules', mirror, perKind);
eq('renderer preview returns removals', IB.previewRemovals(kinds, { keep: 1, keepByKind: { auto: 2, manual: 1 }, now: NOW }).slice().sort(), ['a1', 'a2', 'm1']);

/* ---------- renderer helper checks ---------- */

eq('total line with no backups', IB.totalLine([]), 'No backups yet.');
eq('total line counts size and pins', IB.totalLine([{ name: 'a', size: 1024, pinned: true }, { name: 'b', size: 2048 }]), '2 backups · 3 KB · 1 pinned');
eq('total line uses the singular for one', IB.totalLine([{ name: 'a', size: 512 }]), '1 backup · 512 B');

eq('kind keep map clamps and drops blanks', IB.normalizeKeepByKind({ auto: 0, manual: 99, 'before-import': '', 'before-restore': 'x', nope: 3 }), { auto: 1, manual: 20 });
const prefDefaults = IB.normalizeBackupPrefs(null);
check(
  'prefs default to monthly snapshots, redaction and grouping',
  prefDefaults.options.monthlySnapshots === true && prefDefaults.options.autoMaxAgeDays === 0 && prefDefaults.textOnly === false && prefDefaults.logRedact === true && prefDefaults.logGroup === true && prefDefaults.failure === null,
  prefDefaults
);
const prefCustom = IB.normalizeBackupPrefs({ keepByKind: { auto: 4 }, pins: ['one', 'two'], options: { monthlySnapshots: false, autoMaxAgeDays: 400 }, textOnly: true, logRedact: false, logGroup: false, failure: { error: 'write' } });
check('prefs keep custom values', prefCustom.keepByKind.auto === 4 && prefCustom.pins.one && prefCustom.pins.two && prefCustom.options.monthlySnapshots === false && prefCustom.options.autoMaxAgeDays === 365 && prefCustom.textOnly === true && prefCustom.logRedact === false && prefCustom.logGroup === false && prefCustom.failure.error === 'write', prefCustom);
const payload = IB.keepPayload(prefCustom, 0);
check('keep payload clamps the base count and carries kinds, pins and options', payload.keep === 1 && payload.keepByKind.auto === 4 && payload.pins.two && payload.options.monthlySnapshots === false, payload);

check('near backup limit: ok, warn at 80%, over at 100%', [IB.nearLimit(1 * 1024 * 1024, 8 * 1024 * 1024).level, IB.nearLimit(6.4 * 1024 * 1024, 8 * 1024 * 1024).level, IB.nearLimit(8 * 1024 * 1024, 8 * 1024 * 1024).level].join(), 'ok,warn,over');
eq('limit text is readable', IB.nearLimit(0, 8 * 1024 * 1024).text, '8 MB');
check('backup folder level warns at 100 MB and stops at 200 MB', IB.folderLevel(50 * 1024 * 1024).level === 'ok' && IB.folderLevel(100 * 1024 * 1024).level === 'warn' && IB.folderLevel(200 * 1024 * 1024).level === 'over');
check('folder constants match the idea', FOLDER_WARN_BYTES === 100 * 1024 * 1024 && FOLDER_LIMIT_BYTES === 200 * 1024 * 1024, [FOLDER_WARN_BYTES, FOLDER_LIMIT_BYTES]);

const pinMap = IB.pinMapFromItems([{ name: 'a', pinned: true }, { name: 'b', pinned: false }, { name: 'c', pinned: true }]);
eq('pin map reads the pinned rows', pinMap, { a: true, c: true });
eq('checksum label shows the first 12 hex digits', IB.checksumLabel('0123456789abcdef0123456789abcdef'), '0123456789ab…');
eq('checksum label is empty without a sum', IB.checksumLabel(''), '');

eq('first launch just records the version', IB.versionBackupDecision('', '2.23.0'), 'first');
eq('same version makes no backup', IB.versionBackupDecision('2.23.0', '2.23.0'), 'none');
eq('changed version makes one backup', IB.versionBackupDecision('2.22.0', '2.23.0'), 'backup');
eq('missing version makes no backup', IB.versionBackupDecision('2.22.0', ''), 'none');

const envelope = JSON.parse(IB.textOnlyEnvelope({ notes: [{ id: 'n1' }] }, '2026-12-21T10:00:00.000Z'));
check('text-only envelope has the backup shape and no media', envelope.format === 'overlay-backup' && envelope.version === 1 && envelope.savedAt === '2026-12-21T10:00:00.000Z' && envelope.state.notes.length === 1 && !('media' in envelope), envelope);

const oldAuto = [
  { name: 'auto-old', reason: 'auto', savedAt: '2026-12-01T10:00:00.000Z' },
  { name: 'auto-old-pinned', reason: 'auto', savedAt: '2026-12-01T09:00:00.000Z', pinned: true },
  { name: 'auto-new', reason: 'auto', savedAt: '2026-12-20T10:00:00.000Z' },
  { name: 'manual-old', reason: 'manual', savedAt: '2026-12-01T10:00:00.000Z' },
];
eq('old auto backups list skips pinned and manual ones', IB.oldAutoNames(oldAuto, NOW, 7), ['auto-old']);
eq('drop key cleans a file name', IB.dropKey('../evil name.json'), 'dropped:.._evil_name.json');

const redacted = IB.redactLogText('[2026-12-21T00:00:00.000Z] [app] boot: C:\\Users\\Alice\\AppData\\Roaming\\Overlay\\error.log and /Users/alice/Library/x and /home/bob/.config');
check('log redaction hides Windows and macOS/Linux user names', redacted.includes('C:\\Users\\<user>\\AppData') && redacted.includes('/Users/<user>/Library/x') && redacted.includes('/home/<user>/.config') && !redacted.includes('Alice') && !redacted.includes('alice') && !redacted.includes('bob'), redacted);

const rawLog = [
  '[2026-12-21T10:00:00.000Z] [app] boot: bad thing | stack a',
  '[2026-12-21T10:01:00.000Z] [renderer] save: bad thing | stack a',
  '[2026-12-21T10:02:00.000Z] [renderer] save: bad thing | stack a',
  '[2026-12-21T10:03:00.000Z] [main] uncaught: other error',
  'plain line without a tag',
].join('\n');
const entries = IB.parseLogEntries(rawLog);
eq('log parser reads every line', entries.length, 5);
eq('log parser splits source and body', [entries[1].source, entries[1].body], ['renderer', 'save: bad thing | stack a']);
eq('log parser keeps untagged lines under other', entries[4].source, 'other');
eq('log sources come back in order, once each', IB.logSources(entries), ['app', 'renderer', 'main', 'other']);
eq('log filter by source', IB.filterLogEntries(entries, { source: 'renderer' }).length, 2);
eq('log filter by search text', IB.filterLogEntries(entries, { query: 'UNCAUGHT' }).length, 1);
eq('log filter by source and search together', IB.filterLogEntries(entries, { source: 'app', query: 'bad' }).length, 1);
const groups = IB.groupLogEntries(IB.filterLogEntries(entries, { source: 'renderer' }));
eq('same errors group with a count', [groups.length, groups[0].count, groups[0].lastAt], [1, 2, '2026-12-21T10:02:00.000Z']);
check('grouped view text shows the repeat count', IB.logViewText(entries, true).includes('×2 [renderer] save: bad thing'), IB.logViewText(entries, true));
check('raw log lines keep timestamps', IB.logLines(entries).startsWith('[2026-12-21T10:00:00.000Z] [app]'), IB.logLines(entries).slice(0, 60));

/* ---------- electron: stamps, pins, per-kind keep, monthly, age ---------- */

const rootA = makeRoot('a');
const dirA = path.join(rootA, 'backups');
const logA = path.join(rootA, 'errors.log');
const bkA = createBackups({ dir: dirA, logFile: logA });
bkA.loadMeta();
for (let i = 0; i < 4; i += 1) bkA.save(JSON.stringify({ n: i }), { reason: 'manual', keep: 2 });
eq('keep count still keeps the newest two', bkA.list().length, 2);
const kindReply = bkA.setKeep({ keep: 2, keepByKind: { auto: 3, manual: 1 } });
check('setKeep accepts an object and reports the counts', kindReply.ok && kindReply.keep === 2 && kindReply.keepByKind.auto === 3 && kindReply.keepByKind.manual === 1, kindReply);
for (let i = 0; i < 5; i += 1) bkA.save(JSON.stringify({ auto: i }), { reason: 'auto' });
const listA = bkA.list();
eq('per-kind keep: one manual stays', listA.filter((row) => row.reason === 'manual').length, 1);
eq('per-kind keep: three auto stay', listA.filter((row) => row.reason === 'auto').length, 3);
const configA = createBackups({ dir: dirA, logFile: logA });
configA.loadMeta();
check('per-kind keep persists in meta.json', configA.getConfig().keepByKind.auto === 3 && configA.getConfig().keepByKind.manual === 1, configA.getConfig());
check('base keep persists too', configA.getKeep() === 2, configA.getKeep());

const oldestAuto = listA.filter((row) => row.reason === 'auto').slice(-1)[0];
check('new backups start unpinned', oldestAuto.pinned === false, oldestAuto);
const pinReply = bkA.setPinned(oldestAuto.name, true);
check('setPinned accepts a real name', pinReply.ok && pinReply.pinned === true, pinReply);
check('setPinned rejects a bad name', bkA.setPinned('../evil.json', true).ok === false);
bkA.setKeep({ keep: 1, keepByKind: { auto: 1, manual: 1 } });
let afterPin = bkA.list();
check('pinned old auto backup survives a lower keep count', afterPin.some((row) => row.name === oldestAuto.name && row.pinned === true), afterPin.map((row) => [row.name, row.pinned]));
eq('keep 1 still keeps the newest auto plus the pinned one', afterPin.filter((row) => row.reason === 'auto').length, 2);
bkA.setKeep({ pins: {} });
afterPin = bkA.list();
check('unpinning lets the old backup go on the next prune', !afterPin.some((row) => row.name === oldestAuto.name) && afterPin.filter((row) => row.reason === 'auto').length === 1, afterPin.map((row) => row.name));

writeNamed(dirA, 'manual', Date.now() - 40 * DAY, JSON.stringify({ old: 'nov' }));
writeNamed(dirA, 'manual', Date.now() - 70 * DAY, JSON.stringify({ old: 'oct' }));
bkA.setKeep({ keep: 1, keepByKind: { auto: 1, manual: 1 } });
check('monthly snapshots keep old months beyond the keep count', bkA.list().filter((row) => row.reason === 'manual').length === 3, bkA.list().map((row) => [row.name, row.reason]));
const legacyPrune = bkA.prune(2);
check('plain prune(limit) still works and returns removed names', Array.isArray(legacyPrune) && bkA.list().some((row) => row.reason === 'auto'), legacyPrune);

/* checksum stamp, tamper block, legacy stamp, zero-byte flag */
const rootB = makeRoot('b');
const dirB = path.join(rootB, 'backups');
const logB = path.join(rootB, 'errors.log');
const bkB = createBackups({ dir: dirB, logFile: logB });
bkB.loadMeta();
const savedB = bkB.save('{"hello":"world"}', { reason: 'manual' });
const rowB = bkB.list().find((row) => row.name === savedB.name);
check('new backup carries a sha256 stamp', /^[0-9a-f]{64}$/.test(rowB.checksum) && rowB.checksumOk === true && rowB.checksumShort === rowB.checksum.slice(0, 12), rowB);
eq('zero-byte flag is off for a real file', rowB.zero, false);
const readB = bkB.read(savedB.name);
check('read returns the checksum when the stamp matches', readB.ok === true && readB.checksum === rowB.checksum, readB);
fs.appendFileSync(path.join(dirB, savedB.name), ' ', 'utf8');
const tamperedRow = bkB.list().find((row) => row.name === savedB.name);
check('list flags a changed file', tamperedRow.checksumOk === false, tamperedRow);
const tamperedRead = bkB.read(savedB.name);
check('restore read is blocked when the file changed', tamperedRead.ok === false && tamperedRead.error === 'checksum', tamperedRead);
fs.unlinkSync(path.join(dirB, savedB.name));

const legacyName = writeNamed(dirB, 'manual', Date.now() - 3600000, '{"legacy":true}');
const legacyList = bkB.list().find((row) => row.name === legacyName);
check('a backup without a stamp gets one on first list', legacyList.checksumOk === true && /^[0-9a-f]{64}$/.test(legacyList.checksum), legacyList);
const metaB = JSON.parse(fs.readFileSync(path.join(dirB, 'meta.json'), 'utf8'));
check('the stamp is saved in meta.json', metaB.checksums[legacyName] === legacyList.checksum, metaB.checksums);
const zeroName = writeNamed(dirB, 'manual', Date.now() - 7200000, '');
const zeroRow = bkB.list().find((row) => row.name === zeroName);
check('zero-byte backups are flagged', zeroRow.zero === true && zeroRow.size === 0, zeroRow);
const emptyRead = bkB.read(zeroName);
check('a zero-byte backup is not accepted as state by the renderer helper', Boolean(emptyRead.ok) && emptyRead.text === '', emptyRead);

/* old auto cleanup through meta options */
const rootC = makeRoot('c');
const dirC = path.join(rootC, 'backups');
const logC = path.join(rootC, 'errors.log');
const bkC = createBackups({ dir: dirC, logFile: logC });
bkC.loadMeta();
const oldAutoName = writeNamed(dirC, 'auto', Date.now() - 10 * DAY, '{"old":1}');
const oldPinnedName = writeNamed(dirC, 'auto', Date.now() - 12 * DAY, '{"old":2}');
const freshAutoName = writeNamed(dirC, 'auto', Date.now() - 1 * DAY, '{"new":1}');
const oldManualName = writeNamed(dirC, 'manual', Date.now() - 20 * DAY, '{"old":3}');
bkC.setPinned(oldPinnedName, true);
bkC.setKeep({ keep: 10, options: { monthlySnapshots: false, autoMaxAgeDays: 7 } });
const namesC = bkC.list().map((row) => row.name);
check('auto backups older than 7 days are removed by the option', !namesC.includes(oldAutoName) && !fs.existsSync(path.join(dirC, oldAutoName)), namesC);
check('pinned old auto backups stay', namesC.includes(oldPinnedName), namesC);
check('fresh auto and old manual backups stay', namesC.includes(freshAutoName) && namesC.includes(oldManualName), namesC);
const statsC = bkC.folderStats();
check('folderStats reports size, limits and level', statsC.size > 0 && statsC.limitBytes === FOLDER_LIMIT_BYTES && statsC.warnBytes === FOLDER_WARN_BYTES && statsC.level === 'ok', statsC);

/* folder over 200 MB stops auto backups, manual backups still work */
const rootD = makeRoot('d');
const dirD = path.join(rootD, 'backups');
const logD = path.join(rootD, 'errors.log');
const bkD = createBackups({ dir: dirD, logFile: logD });
bkD.loadMeta();
fs.mkdirSync(dirD, { recursive: true });
fs.writeFileSync(path.join(dirD, 'big.bin'), '');
fs.truncateSync(path.join(dirD, 'big.bin'), FOLDER_LIMIT_BYTES);
check('folderStats sees a folder at the limit', bkD.folderStats().level === 'over', bkD.folderStats());
const autoFull = bkD.save('{"auto":1}', { reason: 'auto' });
check('auto backup is skipped when the folder is over 200 MB', autoFull.ok === false && autoFull.error === 'folder-full', autoFull);
const manualStill = bkD.save('{"manual":1}', { reason: 'manual' });
check('manual backup still works in a large folder', manualStill.ok === true && /^manual-/.test(manualStill.name), manualStill);

/* ---------- electron: error log age, backups of clears ---------- */

const oldLine = `[${new Date(Date.now() - 40 * DAY).toISOString()}] [app] old: gone soon\n`;
const midLine = `[${new Date(Date.now() - 2 * DAY).toISOString()}] [app] mid: kept\n`;
eq('log age trim drops lines older than 30 days', trimLogByAge(oldLine + midLine, Date.now(), 30), midLine);
eq('log age trim keeps lines without a timestamp', trimLogByAge('plain line\n', Date.now(), 30), 'plain line\n');
check('the log age constant is 30 days', LOG_MAX_AGE_DAYS === 30);

const rootE = makeRoot('e');
const dirE = path.join(rootE, 'backups');
const logE = path.join(rootE, 'errors.log');
const bkE = createBackups({ dir: dirE, logFile: logE });
bkE.loadMeta();
fs.writeFileSync(logE, oldLine + midLine, 'utf8');
const readE = bkE.readLog().text;
check('readLog drops old lines from an old log file', !readE.includes('gone soon') && readE.includes('mid: kept'), readE);
bkE.appendLog('renderer', { where: 'save', message: 'new error' });
const afterAppend = bkE.readLog().text;
check('appendLog keeps new lines and drops old ones', !afterAppend.includes('gone soon') && afterAppend.includes('new error'), afterAppend);
const cleared = bkE.clearLog();
const bakPath = `${logE}.bak`;
check('clearLog reports that a copy was kept', cleared.ok === true && cleared.copyKept === true, cleared);
check('clearLog keeps a copy beside the log', fs.existsSync(bakPath) && fs.readFileSync(bakPath, 'utf8').includes('new error'), fs.existsSync(bakPath));
eq('clearLog empties the live log', bkE.readLog().text, '');
const clearedAgain = bkE.clearLog();
check('clearing an empty log does not report a copy', clearedAgain.ok === true && clearedAgain.copyKept === false, clearedAgain);

/* ---------- summary ---------- */

tempRoots.forEach((root) => {
  try {
    fs.rmSync(root, { recursive: true, force: true });
  } catch (err) {
    /* temp cleanup is best effort */
  }
});

let pass = 0;
results.forEach((row) => {
  if (row.ok) pass += 1;
  else console.log('FAIL:', row.name, row.detail === undefined ? '' : JSON.stringify(row.detail));
});
console.log(`OK: ${pass} checks passed (backups).`);
process.exit(pass === results.length ? 0 : 1);
