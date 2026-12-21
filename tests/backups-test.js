'use strict';

/* Node test for electron/backups.js. Run: node tests/backups-test.js */

const fs = require('fs');
const os = require('os');
const path = require('path');
const Shared = require('../app/shared.js');
const { createBackups, fileChecksum, formatBackupSize, backupAgeLabel, summarizeBackup } = require('../electron/backups.js');

const results = [];
function check(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  results.push({ name, ok, got, want });
}

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'overlay-bk-'));
const dir = path.join(root, 'backups');
const logFile = path.join(root, 'errors.log');
const bk = createBackups({ dir, logFile });

/* Keep count and rotation. */
for (let i = 0; i < 5; i += 1) bk.save(JSON.stringify({ n: i }), { reason: 'manual', keep: 3 });
check('keeps only the newest three', bk.list().length, 3);
check('newest first', JSON.parse(bk.read(bk.list()[0].name).text).n, 4);
check('keep clamped high', bk.setKeep(999).keep, 20);
check('keep clamped low', bk.setKeep(0).keep, 1);
check('prune to one', bk.list().length, 1);
check('meta persists', createBackups({ dir, logFile }).loadMeta(), 1);

/* Bad names never reach the file system. */
check('read rejects traversal', bk.read('../meta.json').ok, false);
check('read rejects meta', bk.read('meta.json').ok, false);
check('read rejects junk', bk.read('auto-2026.json').ok, false);
check('remove rejects traversal', bk.remove('../meta.json').ok, false);
check('remove rejects empty', bk.remove('').ok, false);
check('read accepts a real name', bk.read(bk.list()[0].name).ok, true);

/* Size limits and bad input. */
check('empty text rejected', bk.save('', { reason: 'manual' }).ok, false);
check('non-string rejected', bk.save({ a: 1 }, { reason: 'manual' }).ok, false);
check('oversize rejected', bk.save('x'.repeat(Shared.BACKUP_LIMIT + 1), { reason: 'manual' }).error, 'too-big');
check('unknown reason becomes manual', bk.save('{"a":1}', { reason: 'evil' }).name.startsWith('manual-'), true);

/* Error log: one line per entry, newlines flattened, tail kept. */
bk.appendLog('app', { where: 'boot\nline', message: 'bad\r\nthing', stack: 'at x\nat y' });
const log = bk.readLog().text;
check('log has one line', log.trim().split('\n').length, 1);
check('log flattens newlines', log.includes('boot line: bad thing'), true);
bk.appendLog('app', { message: 'z'.repeat(70000) });
check('log stays bounded', bk.readLog().text.length <= 64 * 1024, true);
check('clear log empties it', [bk.clearLog().ok, bk.readLog().text], [true, '']);

/* Backup helpers: checksum, size, age and summary line. */
const checkFile = path.join(root, 'sample.json');
fs.writeFileSync(checkFile, '{"a":1}');
const sum1 = fileChecksum(checkFile);
fs.writeFileSync(checkFile, '{"a":2}');
const sum2 = fileChecksum(checkFile);
check('checksum is a sha256 hex string', /^[0-9a-f]{64}$/.test(sum1), true);
check('checksum changes when one byte changes', [sum1 !== sum2, sum1.length, sum2.length], [true, 64, 64]);
check('checksum missing file is empty', fileChecksum(path.join(root, 'missing.json')), '');
check('size formats bytes, KB and MB', [formatBackupSize(512), formatBackupSize(2048), formatBackupSize(1572864)], ['512 B', '2.0 KB', '1.5 MB']);
const nowMs = Date.parse('2026-12-21T12:00:00.000Z');
check(
  'age label reads just now, minutes, hours and days',
  [
    backupAgeLabel('2026-12-21T11:59:30.000Z', nowMs),
    backupAgeLabel('2026-12-21T11:58:00.000Z', nowMs),
    backupAgeLabel('2026-12-21T10:00:00.000Z', nowMs),
    backupAgeLabel('2026-12-19T12:00:00.000Z', nowMs),
    backupAgeLabel('not a date', nowMs),
  ],
  ['just now', '2 min ago', '2 h ago', '2 d ago', '']
);
check(
  'summary joins size, reason and age',
  summarizeBackup({ size: 2048, reason: 'before-import', savedAt: '2026-12-21T11:58:00.000Z' }, nowMs),
  '2.0 KB · before import · 2 min ago'
);

fs.rmSync(root, { recursive: true, force: true });

const failed = results.filter((r) => !r.ok);
console.log('BACKUPS TESTS: ' + (results.length - failed.length) + '/' + results.length + ' passed');
failed.forEach((r) => console.log('FAIL: ' + r.name + ' got ' + JSON.stringify(r.got) + ' want ' + JSON.stringify(r.want)));
process.exit(failed.length ? 1 : 0);
