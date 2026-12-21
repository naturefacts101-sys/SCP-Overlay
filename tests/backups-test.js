'use strict';

/* Node test for electron/backups.js. Run: node tests/backups-test.js */

const fs = require('fs');
const os = require('os');
const path = require('path');
const Shared = require('../app/shared.js');
const { createBackups } = require('../electron/backups.js');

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

fs.rmSync(root, { recursive: true, force: true });

const failed = results.filter((r) => !r.ok);
console.log('BACKUPS TESTS: ' + (results.length - failed.length) + '/' + results.length + ' passed');
failed.forEach((r) => console.log('FAIL: ' + r.name + ' got ' + JSON.stringify(r.got) + ' want ' + JSON.stringify(r.want)));
process.exit(failed.length ? 1 : 0);
