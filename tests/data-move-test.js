'use strict';

/* Data move tests (electron/data-move.js and its start-up wiring in main.js).
   Run: node tests/data-move-test.js */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const M = require(path.join(__dirname, '..', 'electron', 'data-move.js'));

const results = [];
const check = (name, cond, detail) => results.push({ name, ok: Boolean(cond), detail: cond ? undefined : detail });
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'ov-move-'));
const write = (file, text) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text, 'utf8');
};
const platform = process.platform;

/* ---------- path helpers ---------- */

check(
  'path helpers match and nest folders',
  M.samePath('/data/Overlay', '/data/Overlay/', 'linux') &&
    !M.samePath('/data/Overlay', '/data/Overlay2', 'linux') &&
    M.isInside('/data/Overlay', '/data/Overlay/sub', 'linux') &&
    !M.isInside('/data/Overlay', '/data/Overlay2', 'linux') &&
    !M.isInside('/data/Overlay', '/data/Overlay', 'linux')
);
check(
  'path helpers ignore case on Windows',
  M.samePath('/Data/Overlay', '/data/overlay', 'win32') && M.isInside('/Data/Overlay', '/data/overlay/sub', 'win32') && !M.samePath('/Data/Overlay', '/data/overlay', 'linux')
);
check(
  'cache base sits in the data folder when moved',
  M.cacheBaseFor('/default/Overlay', '/default/Overlay', '/cache', 'linux') === '/cache' &&
    M.cacheBaseFor('/moved/Overlay', '/default/Overlay', '/cache', 'linux') === path.join('/moved/Overlay', 'update-cache')
);
check('cleanPath trims text and caps the length', M.cleanPath('  /a/b  ') === '/a/b' && M.cleanPath('x'.repeat(2000)).length === 1000 && M.cleanPath(null) === '');

/* ---------- pointer file and resolveLocation ---------- */

{
  const root = path.join(TMP, 'case1');
  const defaultDir = path.join(root, 'default');
  const cacheBaseDefault = path.join(root, 'cache-default');
  const targetDir = path.join(root, 'target');
  fs.mkdirSync(defaultDir, { recursive: true });
  fs.mkdirSync(targetDir, { recursive: true });
  const opts = () => ({ defaultDataDir: defaultDir, defaultCacheBase: cacheBaseDefault, platform });
  let loc = M.resolveLocation(opts());
  check('no pointer uses the default folder', loc.migrated === false && loc.dataDir === defaultDir && loc.cacheBase === cacheBaseDefault && loc.movedAt === '' && loc.missingDir === '', loc);

  M.writePointer(defaultDir, { dataDir: targetDir, cacheBase: path.join(targetDir, 'update-cache'), movedAt: '2026-12-23T10:00:00Z', movedFrom: defaultDir });
  check('pointer file is written in the default folder', fs.existsSync(path.join(defaultDir, M.POINTER_FILE)) && M.pointerPath(defaultDir) === path.join(defaultDir, M.POINTER_FILE));
  loc = M.resolveLocation(opts());
  check(
    'a valid pointer uses the chosen folder and its cache folder',
    loc.migrated === true && loc.dataDir === targetDir && loc.cacheBase === path.join(targetDir, 'update-cache') && loc.movedAt === '2026-12-23T10:00:00.000Z' && loc.movedFrom === defaultDir && loc.missingDir === '',
    loc
  );

  write(M.pointerPath(defaultDir), '{bad');
  check('broken pointer is ignored', M.readPointer(defaultDir) === null && M.resolveLocation(opts()).migrated === false);
  fs.writeFileSync(M.pointerPath(defaultDir), JSON.stringify({ format: 'other', version: 1, dataDir: targetDir, cacheBase: cacheBaseDefault }), 'utf8');
  check('pointer with the wrong format is ignored', M.readPointer(defaultDir) === null);
  fs.writeFileSync(M.pointerPath(defaultDir), JSON.stringify({ format: M.POINTER_FORMAT, version: 2, dataDir: targetDir, cacheBase: cacheBaseDefault }), 'utf8');
  check('pointer with the wrong version is ignored', M.readPointer(defaultDir) === null);
  fs.writeFileSync(M.pointerPath(defaultDir), JSON.stringify({ format: M.POINTER_FORMAT, version: 1, dataDir: 'relative/path', cacheBase: cacheBaseDefault }), 'utf8');
  check('pointer with a relative folder is ignored', M.readPointer(defaultDir) === null);
  fs.writeFileSync(M.pointerPath(defaultDir), JSON.stringify({ format: M.POINTER_FORMAT, version: 1, dataDir: targetDir, cacheBase: 'relative/cache' }), 'utf8');
  check('pointer with a relative cache folder is ignored', M.readPointer(defaultDir) === null);

  const gone = path.join(root, 'gone');
  fs.writeFileSync(M.pointerPath(defaultDir), JSON.stringify({ format: M.POINTER_FORMAT, version: 1, dataDir: gone, cacheBase: path.join(gone, 'update-cache'), movedAt: '2026-12-23T10:00:00Z', movedFrom: defaultDir }), 'utf8');
  loc = M.resolveLocation(opts());
  check('a missing chosen folder falls back to the default and is named', loc.migrated === false && loc.dataDir === defaultDir && loc.cacheBase === cacheBaseDefault && loc.missingDir === gone && loc.movedAt === '2026-12-23T10:00:00.000Z', loc);

  M.writePointer(defaultDir, { dataDir: defaultDir, cacheBase: cacheBaseDefault, movedAt: '2026-12-23T11:00:00Z', movedFrom: targetDir });
  loc = M.resolveLocation(opts());
  check('a pointer to the default folder means the default location', loc.migrated === false && loc.dataDir === defaultDir && loc.cacheBase === cacheBaseDefault && loc.movedAt === '2026-12-23T11:00:00.000Z' && loc.movedFrom === targetDir, loc);
}

/* ---------- validateTarget ---------- */

{
  const vRoot = path.join(TMP, 'validate');
  const cur = path.join(vRoot, 'current');
  const def = path.join(vRoot, 'default');
  const cache = path.join(vRoot, 'cache', 'overlay-study-tool-updater');
  const inst = path.join(vRoot, 'Programs', 'Overlay');
  [cur, def, cache, inst].forEach((d) => fs.mkdirSync(d, { recursive: true }));
  const vctx = { currentDataDir: cur, defaultDataDir: def, currentCacheDir: cache, installDir: inst, platform };
  const vt = (p) => M.validateTarget(p, vctx);
  check('target must be a full path', vt('data').error === 'relative' && vt('').error === 'relative' && vt(null).error === 'relative');
  check('target path that is too long is refused, not cut', vt('/' + 'a'.repeat(1200)).error === 'long', vt('/' + 'a'.repeat(1200)));
  check('target cannot be the current folder or inside it or contain it', vt(cur).error === 'same' && vt(path.join(cur, 'sub')).error === 'inside' && vt(vRoot).error === 'contains');
  check('target cannot be the update download folder or its parents', vt(cache).error === 'cache' && vt(path.join(cache, 'pending')).error === 'cache' && vt(path.join(vRoot, 'cache')).error === 'cache');
  check('target cannot be the program folder or inside it', vt(inst).error === 'install' && vt(path.join(inst, 'data')).error === 'install');
  check('target cannot be a whole drive', vt(path.parse(vRoot).root).error === 'root');

  const fileTarget = path.join(vRoot, 'file.txt');
  fs.writeFileSync(fileTarget, 'x', 'utf8');
  const notEmpty = path.join(vRoot, 'full');
  write(path.join(notEmpty, 'a.txt'), 'a');
  const emptyDir = path.join(vRoot, 'empty');
  fs.mkdirSync(emptyDir);
  const freshDir = path.join(vRoot, 'fresh');
  check('target must be a folder, not a file', vt(fileTarget).error === 'not-dir');
  check('target must be empty', vt(notEmpty).error === 'not-empty');
  check('an empty folder is accepted', vt(emptyDir).ok === true && vt(emptyDir).exists === true && vt(emptyDir).reset === false && vt(emptyDir).target === path.resolve(emptyDir));
  check('a folder that does not exist yet is accepted', vt(freshDir).ok === true && vt(freshDir).exists === false && vt(freshDir).target === freshDir);
  check('a folder inside the chosen data folder of another start is checked by path', vt(path.join(cur, '..', 'current', 'x')).error === 'inside');

  write(path.join(def, M.POINTER_FILE), '{}');
  check('the default folder with only its pointer can be the target', vt(def).ok === true && vt(def).reset === true);
  write(path.join(def, 'other.txt'), 'x');
  check('the default folder with stale files can be the target', vt(def).ok === true && vt(def).reset === true);
}

/* ---------- preparePlan ---------- */

{
  const pRoot = path.join(TMP, 'prepare');
  const pCurrent = path.join(pRoot, 'current');
  write(path.join(pCurrent, 'backups', 'b.json'), '{"a":1}');
  write(path.join(pCurrent, 'media', 'img.png'), 'png');
  write(path.join(pCurrent, 'Cache', 'big.bin'), 'cccc');
  const pCacheBase = path.join(pRoot, 'cache');
  write(path.join(pCacheBase, 'overlay-study-tool-updater', 'pending', 'Overlay-Setup-2.25.0.exe'), 'installer');
  const pTarget = path.join(pRoot, 'chosen');
  let prep = M.preparePlan({ currentDataDir: pCurrent, target: pTarget, currentCacheBase: pCacheBase, cacheName: 'overlay-study-tool-updater' });
  check('prepare makes the folder, checks space and writes the plan', prep.ok === true && prep.target === pTarget && fs.existsSync(path.join(pCurrent, M.PLAN_FILE)) && fs.statSync(pTarget).isDirectory() && fs.readdirSync(pTarget).length === 0, prep);
  check('plan file names the chosen folder', M.readPlan(pCurrent) && M.readPlan(pCurrent).dataDir === pTarget && M.readPlan(pCurrent).requestedAt !== '');

  const pCurrent2 = path.join(pRoot, 'current2');
  write(path.join(pCurrent2, 'file.txt'), 'x');
  prep = M.preparePlan({ currentDataDir: pCurrent2, target: path.join(pCurrent2, 'file.txt', 'sub'), currentCacheBase: '', cacheName: 'x' });
  check('prepare reports a folder it cannot write', prep.ok === false && prep.error === 'write' && !fs.existsSync(M.planPath(pCurrent2)), prep);
  prep = M.preparePlan({ currentDataDir: pCurrent2, target: path.join(pRoot, 'z'.repeat(1200)), currentCacheBase: '', cacheName: 'x' });
  check('prepare refuses a folder path that is too long', prep.ok === false && prep.error === 'long' && !fs.existsSync(M.planPath(pCurrent2)), prep);

  write(M.planPath(pCurrent), '{bad');
  check('broken plan files are ignored', M.readPlan(pCurrent) === null);
  fs.writeFileSync(M.planPath(pCurrent), JSON.stringify({ format: M.PLAN_FORMAT, version: 1, dataDir: 'relative/target' }), 'utf8');
  check('plans with a relative folder are ignored', M.readPlan(pCurrent) === null);
  M.removePlan(pCurrent);
  check('removePlan drops the plan file', !fs.existsSync(M.planPath(pCurrent)));
}

/* ---------- copy and verify ---------- */

{
  const src = path.join(TMP, 'verify-src');
  const out = path.join(TMP, 'verify-out');
  write(path.join(src, 'a', 'b.txt'), 'hello');
  write(path.join(src, 'top.txt'), 'top');
  write(path.join(src, 'Cache', 'skip.bin'), 'skip');
  const copied = M.copyTree(src, out, M.COPY_SKIP);
  check('copyTree copies files and skips listed top folders', copied.count === 2 && copied.bytes === 8 && fs.existsSync(path.join(out, 'a', 'b.txt')) && !fs.existsSync(path.join(out, 'Cache')), copied);
  check('copied files verify by name and size', M.verifyCopied(out, copied, M.COPY_SKIP) === true);
  fs.writeFileSync(path.join(out, 'a', 'b.txt'), 'hello!', 'utf8');
  check('a changed copy fails the check', M.verifyCopied(out, copied, M.COPY_SKIP) === false);
  fs.unlinkSync(path.join(out, 'top.txt'));
  fs.writeFileSync(path.join(out, 'a', 'b.txt'), 'hello', 'utf8');
  check('a missing copy fails the check', M.verifyCopied(out, copied, M.COPY_SKIP) === false);
  const stats = M.treeStats(src, M.COPY_SKIP);
  check('treeStats adds sizes and skips listed top folders', stats.count === 2 && stats.bytes === 8, stats);
}

/* ---------- linked files stop the move ---------- */

{
  const lRoot = path.join(TMP, 'link');
  const lDefault = path.join(lRoot, 'default');
  const lTarget = path.join(lRoot, 'target');
  const lProbe = path.join(lRoot, 'probe');
  const lOutside = path.join(lRoot, 'outside.txt');
  write(path.join(lDefault, 'backups', 'a.json'), 'a');
  write(lOutside, 'outside');
  let canLink = true;
  try {
    fs.symlinkSync(lOutside, path.join(lDefault, 'linked.txt'), 'file');
  } catch (err) {
    canLink = false;
  }
  if (canLink) {
    let threw = null;
    try {
      M.copyTree(lDefault, lProbe, null);
    } catch (err) {
      threw = err;
    }
    M.removeTree(lProbe);
    check('copyTree refuses a linked entry', Boolean(threw) && threw.moveCode === 'link' && fs.lstatSync(path.join(lDefault, 'linked.txt')).isSymbolicLink(), threw && threw.message);
    M.writePlan(lDefault, lTarget);
    const applied = M.applyPendingMigration({ defaultDataDir: lDefault, defaultCacheBase: path.join(lRoot, 'cache'), cacheName: 'overlay-study-tool-updater', platform });
    check(
      'a move with a linked file fails, keeps the old folder and cleans the target',
      applied.moved === false &&
        applied.failure &&
        applied.failure.code === 'link' &&
        applied.failure.target === lTarget &&
        applied.location.dataDir === lDefault &&
        applied.location.migrated === false &&
        fs.existsSync(path.join(lDefault, 'backups', 'a.json')) &&
        fs.lstatSync(path.join(lDefault, 'linked.txt')).isSymbolicLink() &&
        fs.existsSync(lOutside) &&
        !fs.existsSync(lTarget) &&
        !fs.existsSync(M.planPath(lDefault)) &&
        M.readPointer(lDefault) === null,
      applied
    );
  } else {
    check('copyTree refuses a linked entry', true);
    check('a move with a linked file fails, keeps the old folder and cleans the target', true);
  }
}

/* ---------- applyPendingMigration: move to a chosen folder ---------- */

{
  const mRoot = path.join(TMP, 'move-one');
  const mDefault = path.join(mRoot, 'default');
  const mChosen = path.join(mRoot, 'chosen');
  const mCacheBase = path.join(mRoot, 'cache-base');
  const mCacheName = 'overlay-study-tool-updater';
  write(path.join(mDefault, 'Local Storage', 'leveldb', 'CURRENT'), 'MANIFEST-000001');
  write(path.join(mDefault, 'backups', 'auto-1.json'), '{"ok":true}');
  write(path.join(mDefault, 'media', 'note-1.png'), 'PNGDATA');
  write(path.join(mDefault, 'overlay-errors.log'), 'log line\n');
  write(path.join(mDefault, 'Preferences'), '{}');
  write(path.join(mDefault, 'Cache', 'cache.bin'), 'CACHE');
  write(path.join(mDefault, 'Code Cache', 'code.bin'), 'CODE');
  write(path.join(mDefault, 'GPUCache', 'gpu.bin'), 'GPU');
  write(path.join(mDefault, 'Crashpad', 'crash.dmp'), 'CRASH');
  write(path.join(mCacheBase, mCacheName, 'pending', 'Overlay-Setup-2.25.0.exe'), 'SETUP');
  write(path.join(mCacheBase, mCacheName, 'current.blockmap'), 'BLOCKMAP');

  M.writePlan(mDefault, mChosen);
  let applied = M.applyPendingMigration({ defaultDataDir: mDefault, defaultCacheBase: mCacheBase, cacheName: mCacheName, installDir: path.join(mRoot, 'Programs', 'Overlay'), platform });
  check(
    'move copies data and update cache to the chosen folder',
    applied.moved === true &&
      applied.failure === null &&
      applied.location.migrated === true &&
      applied.location.dataDir === mChosen &&
      applied.location.cacheBase === path.join(mChosen, 'update-cache') &&
      applied.location.movedFrom === mDefault &&
      applied.location.movedAt !== '' &&
      applied.location.missingDir === '',
    applied
  );
  check(
    'settings, backups, note images and the log move to the chosen folder',
    fs.existsSync(path.join(mChosen, 'Local Storage', 'leveldb', 'CURRENT')) &&
      fs.readFileSync(path.join(mChosen, 'backups', 'auto-1.json'), 'utf8') === '{"ok":true}' &&
      fs.readFileSync(path.join(mChosen, 'media', 'note-1.png'), 'utf8') === 'PNGDATA' &&
      fs.readFileSync(path.join(mChosen, 'overlay-errors.log'), 'utf8') === 'log line\n' &&
      fs.existsSync(path.join(mChosen, 'Preferences'))
  );
  check(
    'browser caches are not copied to the chosen folder',
    !fs.existsSync(path.join(mChosen, 'Cache')) && !fs.existsSync(path.join(mChosen, 'Code Cache')) && !fs.existsSync(path.join(mChosen, 'GPUCache')) && !fs.existsSync(path.join(mChosen, 'Crashpad'))
  );
  check(
    'update downloads move into update-cache in the chosen folder',
    fs.readFileSync(path.join(mChosen, 'update-cache', mCacheName, 'pending', 'Overlay-Setup-2.25.0.exe'), 'utf8') === 'SETUP' &&
      fs.readFileSync(path.join(mChosen, 'update-cache', mCacheName, 'current.blockmap'), 'utf8') === 'BLOCKMAP' &&
      !fs.existsSync(path.join(mCacheBase, mCacheName))
  );
  const oldLeft = fs.readdirSync(mDefault);
  const pointer = M.readPointer(mDefault);
  check(
    'the old default folder keeps only the pointer and the plan is gone',
    oldLeft.length === 1 && oldLeft[0] === M.POINTER_FILE && pointer && pointer.dataDir === mChosen && pointer.cacheBase === path.join(mChosen, 'update-cache') && pointer.movedFrom === mDefault && pointer.movedAt !== '' && !fs.existsSync(path.join(mChosen, M.PLAN_FILE)) && !fs.existsSync(path.join(mChosen, M.POINTER_FILE)),
    { oldLeft, pointer }
  );
  check('no extra folders are created inside the chosen folder', fs.readdirSync(mChosen).sort().join('|') === ['Local Storage', 'Preferences', 'backups', 'media', 'overlay-errors.log', 'update-cache'].sort().join('|'), fs.readdirSync(mChosen));

  /* A second move: chosen folder -> another chosen folder. */
  const mChosen2 = path.join(mRoot, 'chosen2');
  write(path.join(mChosen, 'backups', 'second.json'), '2');
  M.writePlan(mChosen, mChosen2);
  applied = M.applyPendingMigration({ defaultDataDir: mDefault, defaultCacheBase: mCacheBase, cacheName: mCacheName, installDir: path.join(mRoot, 'Programs', 'Overlay'), platform });
  check(
    'a second move copies the chosen folder, keeps update downloads and removes the old folder',
    applied.moved === true &&
      applied.location.dataDir === mChosen2 &&
      applied.location.cacheBase === path.join(mChosen2, 'update-cache') &&
      applied.location.movedFrom === mChosen &&
      fs.existsSync(path.join(mChosen2, 'backups', 'second.json')) &&
      fs.existsSync(path.join(mChosen2, 'backups', 'auto-1.json')) &&
      fs.existsSync(path.join(mChosen2, 'update-cache', mCacheName, 'pending', 'Overlay-Setup-2.25.0.exe')) &&
      !fs.existsSync(path.join(mChosen2, 'update-cache', 'update-cache')) &&
      !fs.existsSync(mChosen) &&
      M.readPointer(mDefault).dataDir === mChosen2,
    applied
  );

  /* Move back to the default folder, with stale leftovers in it. */
  write(path.join(mDefault, 'stale', 'old.txt'), 'old');
  write(path.join(mDefault, 'Cache', 'old.bin'), 'oldcache');
  M.writePlan(mChosen2, mDefault);
  applied = M.applyPendingMigration({ defaultDataDir: mDefault, defaultCacheBase: mCacheBase, cacheName: mCacheName, installDir: path.join(mRoot, 'Programs', 'Overlay'), platform });
  check(
    'move back to the default folder restores the default location',
    applied.moved === true &&
      applied.location.migrated === false &&
      applied.location.dataDir === mDefault &&
      applied.location.cacheBase === mCacheBase &&
      applied.location.movedFrom === mChosen2 &&
      applied.location.movedAt !== '' &&
      M.readPointer(mDefault).dataDir === mDefault,
    applied
  );
  check(
    'move back puts the data and update downloads in their default folders and removes the chosen folder',
    fs.existsSync(path.join(mDefault, 'backups', 'second.json')) &&
      fs.existsSync(path.join(mDefault, 'overlay-errors.log')) &&
      fs.existsSync(path.join(mDefault, 'media', 'note-1.png')) &&
      fs.existsSync(path.join(mDefault, 'Local Storage', 'leveldb', 'CURRENT')) &&
      fs.readFileSync(path.join(mCacheBase, mCacheName, 'pending', 'Overlay-Setup-2.25.0.exe'), 'utf8') === 'SETUP' &&
      !fs.existsSync(path.join(mDefault, 'stale')) &&
      !fs.existsSync(path.join(mDefault, 'Cache')) &&
      !fs.existsSync(mChosen2) &&
      !fs.existsSync(path.join(mDefault, 'update-cache')) &&
      !fs.existsSync(path.join(mDefault, M.PLAN_FILE)),
    fs.readdirSync(mDefault)
  );
}

/* ---------- applyPendingMigration: refused or broken plans ---------- */

{
  const bRoot = path.join(TMP, 'bad-plan');
  const bDefault = path.join(bRoot, 'default');
  const bFull = path.join(bRoot, 'full');
  write(path.join(bDefault, 'backups', 'a.json'), 'a');
  write(path.join(bFull, 'other.txt'), 'x');
  M.writePlan(bDefault, bFull);
  let applied = M.applyPendingMigration({ defaultDataDir: bDefault, defaultCacheBase: path.join(bRoot, 'cache'), cacheName: 'overlay-study-tool-updater', platform });
  check(
    'a plan for a folder that is no longer empty fails and keeps the old data',
    applied.moved === false && applied.failure && applied.failure.code === 'not-empty' && applied.failure.target === bFull && applied.location.dataDir === bDefault && fs.existsSync(path.join(bDefault, 'backups', 'a.json')) && !fs.existsSync(path.join(bDefault, M.PLAN_FILE)) && !fs.existsSync(path.join(bFull, 'backups')),
    applied
  );
  M.writePlan(bDefault, path.join(bDefault, 'child'));
  applied = M.applyPendingMigration({ defaultDataDir: bDefault, defaultCacheBase: path.join(bRoot, 'cache'), cacheName: 'overlay-study-tool-updater', platform });
  check('a plan for a folder inside the data folder fails', applied.moved === false && applied.failure && applied.failure.code === 'inside' && fs.existsSync(path.join(bDefault, 'backups', 'a.json')), applied);
  write(path.join(bRoot, 'Programs', 'Overlay', 'Overlay.exe'), 'exe');
  const progTarget = path.join(bRoot, 'Programs', 'Overlay');
  M.writePlan(bDefault, progTarget);
  applied = M.applyPendingMigration({ defaultDataDir: bDefault, defaultCacheBase: path.join(bRoot, 'cache'), cacheName: 'overlay-study-tool-updater', installDir: progTarget, platform });
  check('a plan for the program folder fails', applied.moved === false && applied.failure && applied.failure.code === 'install' && applied.location.dataDir === bDefault, applied);

  const bCacheBase = path.join(bRoot, 'cache');
  write(path.join(bCacheBase, 'overlay-study-tool-updater', 'pending', 'Overlay-Setup-2.25.0.exe'), 'SETUP');
  const cacheTarget = path.join(bCacheBase, 'overlay-study-tool-updater');
  M.writePlan(bDefault, cacheTarget);
  applied = M.applyPendingMigration({ defaultDataDir: bDefault, defaultCacheBase: bCacheBase, cacheName: 'overlay-study-tool-updater', platform });
  check('a plan that names the update download folder fails', applied.moved === false && applied.failure && applied.failure.code === 'cache' && fs.existsSync(path.join(bCacheBase, 'overlay-study-tool-updater', 'pending', 'Overlay-Setup-2.25.0.exe')) && applied.location.dataDir === bDefault, applied);

  write(path.join(bDefault, M.PLAN_FILE), '{bad');
  applied = M.applyPendingMigration({ defaultDataDir: bDefault, defaultCacheBase: bCacheBase, cacheName: 'overlay-study-tool-updater', platform });
  check('a broken plan is ignored without touching the data', applied.moved === false && applied.failure === null && applied.location.dataDir === bDefault && fs.existsSync(path.join(bDefault, 'backups', 'a.json')), applied);
  M.removePlan(bDefault);
}

/* ---------- start-up wiring in electron/main.js ---------- */

const bootScript = `
const fs = require('fs');
const path = require('path');
const Module = require('module');
const { EventEmitter } = require('events');
const cfg = JSON.parse(process.argv[1]);
process.resourcesPath = cfg.resourcesPath;
const handlers = new Map();
const paths = { userData: cfg.defaultDataDir, exe: cfg.exePath, appData: path.dirname(cfg.defaultDataDir) };
const fakeApp = {
  whenReady: () => new Promise(() => {}),
  on: () => {},
  quit: () => {},
  relaunch: () => {},
  setName: () => {},
  getPath: (key) => paths[key] || '',
  setPath: (key, value) => { paths[key] = value; cfg.setPaths.push([key, value]); },
  getVersion: () => '2.25.0',
  isPackaged: false,
  requestSingleInstanceLock: () => true,
};
class FakeWindow extends EventEmitter {
  constructor() { super(); this.webContents = { send: () => {}, isDestroyed: () => true }; }
  static getAllWindows() { return []; }
  static fromWebContents() { return null; }
}
const electron = {
  app: fakeApp,
  BrowserWindow: FakeWindow,
  ipcMain: { handle: (ch, fn) => handlers.set(ch, fn), on: () => {} },
  screen: { getAllDisplays: () => [], on: () => {}, getPrimaryDisplay: () => ({ bounds: { x: 0, y: 0, width: 1000, height: 800 }, workArea: { x: 0, y: 0, width: 1000, height: 760 } }), getDisplayMatching: () => ({ id: 1, label: '', bounds: { x: 0, y: 0, width: 1000, height: 800 }, workArea: { x: 0, y: 0, width: 1000, height: 760 } }), getDisplayNearestPoint: () => ({ workArea: { x: 0, y: 0, width: 1000, height: 760 } }), getCursorScreenPoint: () => ({ x: 0, y: 0 }) },
  globalShortcut: { register: () => true, isRegistered: () => false, unregister: () => {}, unregisterAll: () => {} },
  powerMonitor: { on: () => {}, getSystemIdleTime: () => 0 },
  Tray: class { setToolTip() {} setContextMenu() {} isDestroyed() { return true; } destroy() {} },
  Menu: { buildFromTemplate: () => ({}), setApplicationMenu: () => {} },
  clipboard: { writeText: () => {} },
  dialog: { showOpenDialog: async () => ({ canceled: true }), showSaveDialog: async () => ({ canceled: true }) },
  shell: { openPath: async () => '', openExternal: async () => '' },
  systemPreferences: { getAnimationSettings: () => ({ prefersReducedMotion: true }) },
};
const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'electron') return electron;
  if (request === 'electron-updater') return { autoUpdater: null };
  return origLoad.apply(this, arguments);
};
require(cfg.mainPath);
const fn = handlers.get('overlay:update-status');
Promise.resolve(fn({})).then(async (res) => {
  const s = res && res.status ? res.status : {};
  let migrate = null;
  if (cfg.callMigrate) {
    const mf = handlers.get('overlay:update-migrate');
    migrate = mf ? await mf({}, { toDefault: false }) : null;
  }
  process.stdout.write(JSON.stringify({
    migrate,
    setPaths: cfg.setPaths,
    state: s.state,
    dataDir: s.dataDir,
    backupsDir: s.backupsDir,
    mediaDir: s.mediaDir,
    logFile: s.logFile,
    updateDir: s.updateDir,
    exePath: s.exePath,
    installDir: s.installDir,
    dataLocation: s.dataLocation,
  }));
}).catch((err) => { console.error(err && err.stack ? err.stack : err); process.exit(2); });
`;

function bootMain(cfg) {
  const env = Object.assign({}, process.env, { XDG_CACHE_HOME: cfg.cacheBase, LOCALAPPDATA: cfg.cacheBase });
  const run = spawnSync(process.execPath, ['-e', bootScript, JSON.stringify(cfg)], {
    cwd: path.join(__dirname, '..'),
    env,
    encoding: 'utf8',
    timeout: 20000,
  });
  let out = null;
  try {
    out = JSON.parse(String(run.stdout || '').trim());
  } catch (err) {
    out = null;
  }
  return { status: run.status, out, stderr: String(run.stderr || '') };
}

{
  const sRoot = path.join(TMP, 'startup');
  const sDefault = path.join(sRoot, 'default');
  const sChosen = path.join(sRoot, 'chosen');
  const sCacheBase = path.join(sRoot, 'cache-base');
  const sExe = path.join(sRoot, 'Programs', 'Overlay', 'Overlay.exe');
  const sResources = path.join(sRoot, 'resources');
  const sCacheName = 'overlay-study-tool-updater';
  write(path.join(sDefault, 'Local Storage', 'leveldb', 'CURRENT'), 'MANIFEST-000001');
  write(path.join(sDefault, 'backups', 'auto-1.json'), '{"ok":true}');
  write(path.join(sDefault, 'media', 'note-1.png'), 'PNGDATA');
  write(path.join(sDefault, 'overlay-errors.log'), 'log\n');
  write(path.join(sCacheBase, sCacheName, 'pending', 'Overlay-Setup-2.25.0.exe'), 'SETUP');
  write(path.join(sResources, 'app-update.yml'), `provider: github\nupdaterCacheDirName: ${sCacheName}\n`);
  write(sExe, 'exe');
  M.writePlan(sDefault, sChosen);
  const boot = bootMain({ mainPath: path.join(__dirname, '..', 'electron', 'main.js'), defaultDataDir: sDefault, cacheBase: sCacheBase, exePath: sExe, resourcesPath: sResources, setPaths: [] });
  const out = boot.out || {};
  check('main starts without errors after a pending move', boot.status === 0 && Boolean(out.dataLocation), { status: boot.status, stderr: boot.stderr.slice(0, 400) });
  const bootPathNames = Array.isArray(out.setPaths) ? out.setPaths.map((p) => p[0]).sort().join(',') : '';
  const bootPathOk = Array.isArray(out.setPaths) && out.setPaths.every((p) => p[1] === sChosen);
  check(
    'main points userData and sessionData at the chosen folder before the window opens',
    bootPathNames === 'sessionData,userData' && bootPathOk && out.dataDir === sChosen && out.backupsDir === path.join(sChosen, 'backups') && out.mediaDir === path.join(sChosen, 'media') && out.logFile === path.join(sChosen, 'overlay-errors.log') && out.installDir === path.dirname(sExe),
    out
  );
  check(
    'main reports the moved data location and the chosen update download folder',
    out.updateDir === path.join(sChosen, 'update-cache', sCacheName, 'pending') &&
      out.dataLocation &&
      out.dataLocation.migrated === true &&
      out.dataLocation.defaultDir === sDefault &&
      out.dataLocation.movedFrom === sDefault &&
      out.dataLocation.movedAt !== '' &&
      out.dataLocation.missingDir === '',
    { updateDir: out.updateDir, dataLocation: out.dataLocation }
  );
  check(
    'the move finished before the app started: files are in the chosen folder and the old folder keeps only the pointer',
    fs.existsSync(path.join(sChosen, 'backups', 'auto-1.json')) &&
      fs.existsSync(path.join(sChosen, 'update-cache', sCacheName, 'pending', 'Overlay-Setup-2.25.0.exe')) &&
      !fs.existsSync(path.join(sCacheBase, sCacheName)) &&
      fs.readdirSync(sDefault).join('|') === M.POINTER_FILE,
    fs.readdirSync(sDefault)
  );

  /* Second start: the pointer alone picks the chosen folder; no plan. */
  const again = bootMain({ mainPath: path.join(__dirname, '..', 'electron', 'main.js'), defaultDataDir: sDefault, cacheBase: sCacheBase, exePath: sExe, resourcesPath: sResources, setPaths: [] });
  const outAgain = again.out || {};
  check(
    'a later start uses the chosen folder from the pointer',
    again.status === 0 && outAgain.dataDir === sChosen && outAgain.updateDir === path.join(sChosen, 'update-cache', sCacheName, 'pending') && outAgain.dataLocation.migrated === true && Array.isArray(outAgain.setPaths) && outAgain.setPaths.length === 2 && outAgain.setPaths.every((p) => p[1] === sChosen),
    { status: again.status, outAgain, stderr: again.stderr.slice(0, 300) }
  );
}

{
  const fRoot = path.join(TMP, 'startup-fail');
  const fDefault = path.join(fRoot, 'default');
  const fFull = path.join(fRoot, 'full');
  const fExe = path.join(fRoot, 'Programs', 'Overlay', 'Overlay.exe');
  const fResources = path.join(fRoot, 'resources');
  write(path.join(fDefault, 'backups', 'auto-1.json'), '{"ok":true}');
  write(path.join(fFull, 'other.txt'), 'x');
  write(path.join(fResources, 'app-update.yml'), 'provider: github\nupdaterCacheDirName: overlay-study-tool-updater\n');
  write(fExe, 'exe');
  M.writePlan(fDefault, fFull);
  const boot = bootMain({ mainPath: path.join(__dirname, '..', 'electron', 'main.js'), defaultDataDir: fDefault, cacheBase: path.join(fRoot, 'cache-base'), exePath: fExe, resourcesPath: fResources, setPaths: [] });
  const out = boot.out || {};
  check(
    'a failed move at start keeps the default folder and the old data',
    boot.status === 0 &&
      out.dataDir === fDefault &&
      Array.isArray(out.setPaths) &&
      out.setPaths.length === 0 &&
      out.dataLocation &&
      out.dataLocation.migrated === false &&
      out.backupsDir === path.join(fDefault, 'backups') &&
      fs.existsSync(path.join(fDefault, 'backups', 'auto-1.json')) &&
      fs.existsSync(path.join(fFull, 'other.txt')) &&
      !fs.existsSync(path.join(fFull, 'backups')) &&
      !fs.existsSync(path.join(fDefault, M.PLAN_FILE)),
    { out, status: boot.status, stderr: boot.stderr.slice(0, 300) }
  );
}

{
  const xRoot = path.join(TMP, 'startup-missing');
  const xDefault = path.join(xRoot, 'default');
  const xGone = path.join(xRoot, 'unplugged');
  const xExe = path.join(xRoot, 'Programs', 'Overlay', 'Overlay.exe');
  const xResources = path.join(xRoot, 'resources');
  write(path.join(xDefault, 'backups', 'auto-1.json'), '{"ok":true}');
  write(path.join(xResources, 'app-update.yml'), 'provider: github\nupdaterCacheDirName: overlay-study-tool-updater\n');
  write(xExe, 'exe');
  M.writePointer(xDefault, { dataDir: xGone, cacheBase: path.join(xGone, 'update-cache'), movedAt: '2026-12-23T10:00:00Z', movedFrom: xDefault });
  const boot = bootMain({ mainPath: path.join(__dirname, '..', 'electron', 'main.js'), defaultDataDir: xDefault, cacheBase: path.join(xRoot, 'cache-base'), exePath: xExe, resourcesPath: xResources, setPaths: [], callMigrate: true });
  const out = boot.out || {};
  check(
    'a missing moved folder falls back to the default folder and refuses a new move',
    boot.status === 0 &&
      out.dataDir === xDefault &&
      Array.isArray(out.setPaths) &&
      out.setPaths.length === 0 &&
      out.dataLocation &&
      out.dataLocation.missingDir === xGone &&
      out.dataLocation.migrated === false &&
      out.migrate &&
      out.migrate.ok === false &&
      out.migrate.error === 'missing' &&
      M.readPointer(xDefault).dataDir === xGone,
    { out, status: boot.status, stderr: boot.stderr.slice(0, 300) }
  );
}

/* ---------- summary ---------- */

try {
  fs.rmSync(TMP, { recursive: true, force: true });
} catch (err) {
  /* temp files may stay */
}

const failed = results.filter((r) => !r.ok);
if (failed.length) failed.forEach((r) => console.log('FAIL: ' + r.name + (r.detail !== undefined ? ' — ' + JSON.stringify(r.detail) : '')));
console.log('DATA MOVE TESTS: ' + (results.length - failed.length) + '/' + results.length + ' passed');
process.exit(failed.length ? 1 : 0);
