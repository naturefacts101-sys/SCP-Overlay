'use strict';

/* Move Overlay data to a folder the user picks.

   Two steps keep the move safe:
   1. "Migrate data" in the Update panel picks and checks the folder, asks for
      confirmation, writes migrate-plan.json in the current data folder and
      restarts Overlay.
   2. At the next start, before the app window opens, the plan runs: copy the
      data folder and the update download folder, verify the copies, write
      data-location.json in the default data folder and remove the old files.
      main.js then calls app.setPath('userData', ...) before app ready.

   data-location.json stays in the default data folder (%APPDATA%\Overlay on
   Windows) so every later start can find the folder the user chose. */

const fs = require('fs');
const path = require('path');

const POINTER_FILE = 'data-location.json';
const PLAN_FILE = 'migrate-plan.json';
const POINTER_FORMAT = 'overlay-data-location';
const PLAN_FORMAT = 'overlay-data-move-plan';
const CACHE_SUBDIR = 'update-cache';
const PATH_MAX = 1000;
const SPACE_MARGIN_BYTES = 5 * 1024 * 1024;
const DEFAULT_CACHE_NAME = 'overlay-study-tool-updater';

/* Top-level folders in the Electron data folder that Chromium rebuilds or
   that hold update downloads. They are not copied as app data. */
const COPY_SKIP = new Set([
  POINTER_FILE,
  PLAN_FILE,
  CACHE_SUBDIR,
  'Cache',
  'Code Cache',
  'GPUCache',
  'Crashpad',
  'DawnCache',
  'DawnGraphiteCache',
  'DawnWebGPUCache',
  'GraphiteDawnCache',
  'GrShaderCache',
  'ShaderCache',
]);

/* ---------- path helpers ---------- */

function cleanPath(value) {
  return String(value == null ? '' : value).trim().slice(0, PATH_MAX);
}

/* Trimmed text with no length cap, so a path that is too long is refused
   instead of being cut into a different folder. */
function rawPath(value) {
  return String(value == null ? '' : value).trim();
}

function cleanIso(value) {
  const time = Date.parse(String(value == null ? '' : value));
  return Number.isFinite(time) ? new Date(time).toISOString() : '';
}

function pathKey(value, platform) {
  const text = cleanPath(value);
  if (!text) return '';
  let resolved = text;
  try {
    resolved = path.resolve(text);
  } catch (err) {
    resolved = text;
  }
  return platform === 'win32' ? resolved.toLowerCase() : resolved;
}

function samePath(a, b, platform) {
  const x = pathKey(a, platform);
  return Boolean(x) && x === pathKey(b, platform);
}

function isInside(parent, child, platform) {
  const p = pathKey(parent, platform);
  const c = pathKey(child, platform);
  if (!p || !c || p === c) return false;
  const cut = p.endsWith(path.sep) ? p : p + path.sep;
  return c.startsWith(cut);
}

/* Cache base for a data folder: the default cache folder while the data is in
   the default data folder, else <data folder>\update-cache. */
function cacheBaseFor(dataDir, defaultDataDir, defaultCacheBase, platform) {
  if (samePath(dataDir, defaultDataDir, platform)) return cleanPath(defaultCacheBase);
  const dir = cleanPath(dataDir);
  return dir ? path.join(dir, CACHE_SUBDIR) : '';
}

/* ---------- small file helpers ---------- */

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (err) {
    return null;
  }
}

function writeJsonAtomic(file, data) {
  const temp = `${file}.tmp`;
  fs.writeFileSync(temp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(temp, file);
}

function isDirectory(dir) {
  try {
    return fs.statSync(dir).isDirectory();
  } catch (err) {
    return false;
  }
}

function freeSpace(dir) {
  try {
    if (!dir || typeof fs.statfsSync !== 'function') return null;
    const stat = fs.statfsSync(dir);
    const free = Number(stat.bavail) * Number(stat.bsize);
    return Number.isFinite(free) && free > 0 ? free : null;
  } catch (err) {
    return null;
  }
}

/* ---------- pointer file (default folder -> chosen folder) ---------- */

function pointerPath(defaultDataDir) {
  const base = cleanPath(defaultDataDir);
  return base ? path.join(base, POINTER_FILE) : '';
}

function readPointer(defaultDataDir) {
  const file = pointerPath(defaultDataDir);
  if (!file) return null;
  const raw = readJson(file);
  if (!raw || typeof raw !== 'object' || raw.format !== POINTER_FORMAT || Number(raw.version) !== 1) return null;
  const dataDir = cleanPath(raw.dataDir);
  const cacheBase = cleanPath(raw.cacheBase);
  if (!dataDir || !path.isAbsolute(dataDir) || !cacheBase || !path.isAbsolute(cacheBase)) return null;
  return {
    dataDir,
    cacheBase,
    movedAt: cleanIso(raw.movedAt),
    movedFrom: cleanPath(raw.movedFrom),
  };
}

function writePointer(defaultDataDir, entry) {
  const base = cleanPath(defaultDataDir);
  const file = pointerPath(base);
  if (!file) throw new Error('no-default-folder');
  const source = entry && typeof entry === 'object' ? entry : {};
  fs.mkdirSync(base, { recursive: true });
  writeJsonAtomic(file, {
    format: POINTER_FORMAT,
    version: 1,
    dataDir: cleanPath(source.dataDir),
    cacheBase: cleanPath(source.cacheBase),
    movedAt: cleanIso(source.movedAt) || new Date().toISOString(),
    movedFrom: cleanPath(source.movedFrom),
  });
  return file;
}

/* ---------- plan file (current folder -> next start) ---------- */

function planPath(dataDir) {
  const base = cleanPath(dataDir);
  return base ? path.join(base, PLAN_FILE) : '';
}

function readPlan(dataDir) {
  const file = planPath(dataDir);
  if (!file) return null;
  const raw = readJson(file);
  if (!raw || typeof raw !== 'object' || raw.format !== PLAN_FORMAT || Number(raw.version) !== 1) return null;
  const target = cleanPath(raw.dataDir);
  if (!target || !path.isAbsolute(target)) return null;
  return { dataDir: target, requestedAt: cleanIso(raw.requestedAt) };
}

function writePlan(currentDataDir, target) {
  const file = planPath(currentDataDir);
  if (!file) throw new Error('no-data-folder');
  writeJsonAtomic(file, {
    format: PLAN_FORMAT,
    version: 1,
    dataDir: cleanPath(target),
    requestedAt: new Date().toISOString(),
  });
  return file;
}

function removePlan(dataDir) {
  const file = planPath(dataDir);
  if (!file) return;
  try {
    fs.unlinkSync(file);
  } catch (err) {
    /* no plan file */
  }
}

/* ---------- location ---------- */

/* Where the data is on this start: the default folder, or the folder named in
   data-location.json. A missing chosen folder falls back to the default. */
function resolveLocation(options) {
  const o = options && typeof options === 'object' ? options : {};
  const platform = o.platform || process.platform;
  const defaultDataDir = cleanPath(o.defaultDataDir);
  const defaultCacheBase = cleanPath(o.defaultCacheBase);
  const base = {
    defaultDataDir,
    defaultCacheBase,
    dataDir: defaultDataDir,
    cacheBase: defaultCacheBase,
    migrated: false,
    movedAt: '',
    movedFrom: '',
    missingDir: '',
  };
  const pointer = readPointer(defaultDataDir);
  if (!pointer) return base;
  if (samePath(pointer.dataDir, defaultDataDir, platform)) {
    return { ...base, movedAt: pointer.movedAt, movedFrom: pointer.movedFrom };
  }
  if (!isDirectory(pointer.dataDir)) {
    return { ...base, movedAt: pointer.movedAt, movedFrom: pointer.movedFrom, missingDir: pointer.dataDir };
  }
  return {
    ...base,
    dataDir: pointer.dataDir,
    cacheBase: pointer.cacheBase || defaultCacheBase,
    migrated: true,
    movedAt: pointer.movedAt,
    movedFrom: pointer.movedFrom,
  };
}

/* ---------- target folder checks ---------- */

/* Checks a folder picked in the dialog. No files are changed here.
   Returns { ok: true, target, exists, reset } or { ok: false, error }. */
function validateTarget(target, context) {
  const c = context && typeof context === 'object' ? context : {};
  const platform = c.platform || process.platform;
  const raw = rawPath(target);
  if (raw.length > PATH_MAX) return { ok: false, error: 'long' };
  if (!raw || !path.isAbsolute(raw)) return { ok: false, error: 'relative' };
  const resolved = path.resolve(raw);
  if (path.dirname(resolved) === resolved) return { ok: false, error: 'root' };
  const current = cleanPath(c.currentDataDir);
  const def = cleanPath(c.defaultDataDir);
  const install = cleanPath(c.installDir);
  const cacheDir = cleanPath(c.currentCacheDir);
  if (current && samePath(resolved, current, platform)) return { ok: false, error: 'same' };
  if (current && isInside(current, resolved, platform)) return { ok: false, error: 'inside' };
  if (current && isInside(resolved, current, platform)) return { ok: false, error: 'contains' };
  if (cacheDir && (samePath(resolved, cacheDir, platform) || isInside(cacheDir, resolved, platform) || isInside(resolved, cacheDir, platform))) {
    return { ok: false, error: 'cache' };
  }
  if (install && (samePath(resolved, install, platform) || isInside(install, resolved, platform))) {
    return { ok: false, error: 'install' };
  }
  const isDefault = Boolean(def) && samePath(resolved, def, platform);
  let exists = false;
  try {
    const stat = fs.statSync(resolved);
    exists = true;
    if (!stat.isDirectory()) return { ok: false, error: 'not-dir' };
    /* Moving back to the default folder is allowed with old leftovers in it:
       while another folder is in use, anything in the default folder is stale.
       The move replaces those leftovers with the current data. */
    if (!isDefault && fs.readdirSync(resolved).length) return { ok: false, error: 'not-empty' };
  } catch (err) {
    if (err && err.code !== 'ENOENT') return { ok: false, error: 'write' };
  }
  return { ok: true, target: resolved, exists, reset: isDefault };
}

/* ---------- copy, verify and remove ---------- */

function treeStats(dir, skipTop) {
  const skip = skipTop instanceof Set ? skipTop : new Set();
  const files = [];
  let bytes = 0;
  const walk = (folder, depth, rel) => {
    let entries = [];
    try {
      entries = fs.readdirSync(folder, { withFileTypes: true });
    } catch (err) {
      return;
    }
    entries.forEach((entry) => {
      if (depth === 0 && skip.has(entry.name)) return;
      const from = path.join(folder, entry.name);
      const relPath = rel ? `${rel}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        walk(from, depth + 1, relPath);
      } else if (entry.isFile()) {
        try {
          const size = fs.statSync(from).size;
          files.push({ rel: relPath, size });
          bytes += size;
        } catch (err) {
          /* skip unreadable files in the size estimate */
        }
      }
    });
  };
  if (dir) walk(dir, 0, '');
  return { count: files.length, bytes, files };
}

function copyTree(src, dest, skipTop) {
  const skip = skipTop instanceof Set ? skipTop : new Set();
  const files = [];
  let bytes = 0;
  const walk = (from, to, depth, rel) => {
    fs.mkdirSync(to, { recursive: true });
    const entries = fs.readdirSync(from, { withFileTypes: true });
    entries.forEach((entry) => {
      if (depth === 0 && skip.has(entry.name)) return;
      const s = path.join(from, entry.name);
      const d = path.join(to, entry.name);
      const relPath = rel ? `${rel}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        walk(s, d, depth + 1, relPath);
      } else if (entry.isFile()) {
        fs.copyFileSync(s, d);
        const size = fs.statSync(s).size;
        files.push({ rel: relPath, size });
        bytes += size;
      } else {
        /* A link, junction or special file is not copied. Stop the move so
           the old folder and the link stay in place. */
        const linkErr = new Error('link');
        linkErr.moveCode = 'link';
        throw linkErr;
      }
    });
  };
  walk(src, dest, 0, '');
  return { count: files.length, bytes, files };
}

function verifyCopied(dest, expected, skipTop) {
  const skip = skipTop instanceof Set ? skipTop : new Set();
  const found = new Map();
  const walk = (folder, depth, rel) => {
    const entries = fs.readdirSync(folder, { withFileTypes: true });
    entries.forEach((entry) => {
      if (depth === 0 && skip.has(entry.name)) return;
      const p = path.join(folder, entry.name);
      const relPath = rel ? `${rel}/${entry.name}` : entry.name;
      if (entry.isDirectory()) walk(p, depth + 1, relPath);
      else if (entry.isFile()) found.set(relPath, fs.statSync(p).size);
    });
  };
  walk(dest, 0, '');
  const list = expected && Array.isArray(expected.files) ? expected.files : [];
  if (found.size !== list.length) return false;
  for (const file of list) {
    if (found.get(file.rel) !== file.size) return false;
  }
  return true;
}

function removeTree(dir) {
  if (!dir) return;
  try {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 2 });
  } catch (err) {
    /* a locked file may stay; the old folder is no longer used */
  }
}

function removeChildren(dir, keepNames) {
  const keep = keepNames instanceof Set ? keepNames : new Set();
  let entries = [];
  try {
    entries = fs.readdirSync(dir);
  } catch (err) {
    return;
  }
  entries.forEach((name) => {
    if (keep.has(name)) return;
    removeTree(path.join(dir, name));
  });
}

/* ---------- prepare a move (after the user confirms) ---------- */

/* Makes the folder, checks that it can be written and has room for the copy,
   then writes the plan file. The move itself runs on the next start. */
function preparePlan(options) {
  const o = options && typeof options === 'object' ? options : {};
  const currentDataDir = cleanPath(o.currentDataDir);
  const target = rawPath(o.target);
  const cacheName = cleanPath(o.cacheName) || DEFAULT_CACHE_NAME;
  const currentCacheBase = cleanPath(o.currentCacheBase);
  const currentCacheDir = currentCacheBase ? path.join(currentCacheBase, cacheName) : '';
  if (target.length > PATH_MAX) return { ok: false, error: 'long' };
  if (!currentDataDir || !target || !path.isAbsolute(target)) return { ok: false, error: 'relative' };
  let createdDir = false;
  try {
    createdDir = Boolean(fs.mkdirSync(target, { recursive: true }));
    const probe = path.join(target, `.overlay-write-test-${process.pid}`);
    fs.writeFileSync(probe, 'ok', 'utf8');
    fs.unlinkSync(probe);
  } catch (err) {
    if (createdDir) removeTree(target);
    return { ok: false, error: 'write' };
  }
  let need = 0;
  try {
    need = treeStats(currentDataDir, COPY_SKIP).bytes;
    if (currentCacheDir && isDirectory(currentCacheDir)) need += treeStats(currentCacheDir).bytes;
  } catch (err) {
    need = 0;
  }
  const free = freeSpace(target);
  if (free != null && free < need + SPACE_MARGIN_BYTES) {
    if (createdDir) removeTree(target);
    return { ok: false, error: 'no-space' };
  }
  try {
    writePlan(currentDataDir, target);
  } catch (err) {
    if (createdDir) removeTree(target);
    return { ok: false, error: 'write' };
  }
  return { ok: true, target };
}

/* ---------- run a pending move at startup ---------- */

/* Runs migrate-plan.json in the current data folder, if there is one.
   Returns { moved, location, failure }. location is always the folder to use
   for this start. A failure leaves the old data and folder in place. */
function applyPendingMigration(options) {
  const o = options && typeof options === 'object' ? options : {};
  const platform = o.platform || process.platform;
  const defaultDataDir = cleanPath(o.defaultDataDir);
  const defaultCacheBase = cleanPath(o.defaultCacheBase);
  const cacheName = cleanPath(o.cacheName) || DEFAULT_CACHE_NAME;
  const before = resolveLocation({ defaultDataDir, defaultCacheBase, platform });
  if (!before.dataDir) return { moved: false, location: before, failure: null };
  const plan = readPlan(before.dataDir);
  if (!plan) return { moved: false, location: before, failure: null };

  const fromDir = before.dataDir;
  const fromCacheBase = before.cacheBase;
  const fromCacheDir = fromCacheBase ? path.join(fromCacheBase, cacheName) : '';
  const fail = (code, message) => {
    removePlan(fromDir);
    return { moved: false, location: before, failure: { code, target: plan.dataDir, message: message || '' } };
  };

  const check = validateTarget(plan.dataDir, {
    currentDataDir: fromDir,
    defaultDataDir,
    currentCacheDir: fromCacheDir,
    installDir: o.installDir || '',
    platform,
  });
  if (!check.ok) return fail(check.error);

  const target = check.target;
  const reset = Boolean(check.reset) || samePath(target, defaultDataDir, platform);
  const targetCacheBase = cacheBaseFor(target, defaultDataDir, defaultCacheBase, platform);
  const targetCacheDir = targetCacheBase ? path.join(targetCacheBase, cacheName) : '';
  const copyCache = Boolean(fromCacheDir && targetCacheDir && !samePath(fromCacheDir, targetCacheDir, platform));
  const keepPointerInOld = samePath(fromDir, defaultDataDir, platform);
  let pointerWritten = false;

  try {
    /* Moving back to the default folder: clear stale leftovers first, but
       keep the pointer file until the new copy is complete. */
    if (reset) removeChildren(target, new Set([POINTER_FILE]));
    const copied = copyTree(fromDir, target, COPY_SKIP);
    if (!verifyCopied(target, copied, COPY_SKIP)) throw new Error('verify');
    if (copyCache && isDirectory(fromCacheDir)) {
      const copiedCache = copyTree(fromCacheDir, targetCacheDir, null);
      if (!verifyCopied(targetCacheDir, copiedCache, null)) throw new Error('verify-cache');
    }
    writePointer(defaultDataDir, {
      dataDir: target,
      cacheBase: reset ? defaultCacheBase : targetCacheBase,
      movedAt: new Date().toISOString(),
      movedFrom: fromDir,
    });
    pointerWritten = true;
  } catch (err) {
    if (!pointerWritten) {
      if (reset) removeChildren(target, new Set([POINTER_FILE]));
      else removeTree(target);
      if (copyCache) removeTree(targetCacheDir);
    }
    return fail(err && err.moveCode ? err.moveCode : 'copy', err && err.message ? err.message : String(err || ''));
  }

  /* The new copy and the pointer are in place. Remove the old files; a file
     that stays locked is harmless and can stay. */
  if (keepPointerInOld) removeChildren(fromDir, new Set([POINTER_FILE]));
  else removeTree(fromDir);
  if (copyCache) removeTree(fromCacheDir);
  if (keepPointerInOld) removePlan(fromDir);
  const location = resolveLocation({ defaultDataDir, defaultCacheBase, platform });
  return { moved: true, location, failure: null };
}

module.exports = {
  POINTER_FILE,
  PLAN_FILE,
  POINTER_FORMAT,
  PLAN_FORMAT,
  CACHE_SUBDIR,
  COPY_SKIP,
  DEFAULT_CACHE_NAME,
  SPACE_MARGIN_BYTES,
  cleanPath,
  rawPath,
  pathKey,
  samePath,
  isInside,
  cacheBaseFor,
  pointerPath,
  readPointer,
  writePointer,
  planPath,
  readPlan,
  writePlan,
  removePlan,
  resolveLocation,
  validateTarget,
  preparePlan,
  applyPendingMigration,
  treeStats,
  copyTree,
  verifyCopied,
  removeTree,
  removeChildren,
  freeSpace,
};
