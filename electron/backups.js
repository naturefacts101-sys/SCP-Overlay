'use strict';

/* Automatic backups and the error log. Backups are plain JSON files in the
   user data folder, or a folder with state.json + media files when notes
   with images are included. The newest N entries stay; older ones are removed. */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const Shared = require('../app/shared.js');

const REASONS = ['auto', 'manual', 'before-import', 'before-restore'];
const NAME_RE = /^(auto|manual|before-import|before-restore)-(\d{4})-(\d{2})-(\d{2})T(\d{2})-(\d{2})-(\d{2})-(\d{3})Z\.json$/;
const DIR_RE = /^(auto|manual|before-import|before-restore)-(\d{4})-(\d{2})-(\d{2})T(\d{2})-(\d{2})-(\d{2})-(\d{3})Z$/;
const MEDIA_FILE_RE = /^[A-Za-z0-9_-]{1,64}\.(png|jpg|jpeg|webp|gif)$/;
const LOG_TAIL_CHARS = 20000;
const KINDS = REASONS;
const FOLDER_WARN_BYTES = 100 * 1024 * 1024;
const FOLDER_LIMIT_BYTES = 200 * 1024 * 1024;
const LOG_MAX_AGE_DAYS = 30;
const MAX_META_ENTRIES = 500;

function newestFirst(a, b) {
  return a.savedAt < b.savedAt ? 1 : a.savedAt > b.savedAt ? -1 : a.name < b.name ? 1 : -1;
}

/* Per-kind keep counts, 1 to 20. A blank value means "use the base count". */
function cleanKindMap(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  KINDS.forEach((kind) => {
    if (!Object.prototype.hasOwnProperty.call(raw, kind) || raw[kind] === '' || raw[kind] == null) return;
    const n = Number(raw[kind]);
    if (Number.isFinite(n)) out[kind] = Shared.normalizeBackupCount(n);
  });
  return out;
}

/* A name map (pins, checksums) holds only real backup names, with a cap. */
function cleanNameMap(raw, validValue) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  const names = Array.isArray(raw) ? raw : Object.keys(raw).filter((key) => raw[key]);
  names.forEach((name) => {
    const key = String(name || '');
    if (!NAME_RE.test(key) && !DIR_RE.test(key)) return;
    if (Object.keys(out).length >= MAX_META_ENTRIES) return;
    if (validValue) {
      const value = raw[key];
      if (!validValue(value)) return;
      out[key] = value;
    } else out[key] = true;
  });
  return out;
}

function cleanOptions(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const days = Number(src.autoMaxAgeDays);
  return {
    monthlySnapshots: src.monthlySnapshots !== false,
    autoMaxAgeDays: Number.isFinite(days) ? Math.min(365, Math.max(0, Math.floor(days))) : 0,
  };
}

/* Which backups stay and which go. Pins are kept and are extra. One snapshot
   per month is kept first and counts toward the kind's keep count. Auto backups
   past the age limit go unless they are pinned. Used by prune() and preview. */
function prunePlan(items, config) {
  const list = (Array.isArray(items) ? items : []).filter((item) => item && typeof item.name === 'string');
  const cfg = config && typeof config === 'object' ? config : {};
  const base = Shared.normalizeBackupCount(cfg.keep);
  const byKind = cfg.keepByKind && typeof cfg.keepByKind === 'object' ? cfg.keepByKind : {};
  const pins = cfg.pins && typeof cfg.pins === 'object' ? cfg.pins : {};
  const opts = cfg.options && typeof cfg.options === 'object' ? cfg.options : {};
  const monthly = opts.monthlySnapshots !== false;
  const maxAge = Math.max(0, Number(opts.autoMaxAgeDays) || 0);
  const now = Number.isFinite(Number(cfg.now)) ? Number(cfg.now) : Date.now();
  const keep = [];
  const remove = [];
  KINDS.forEach((kind) => {
    const rows = list.filter((item) => item.reason === kind).sort(newestFirst);
    if (!rows.length) return;
    const limit = Number.isFinite(Number(byKind[kind])) ? Shared.normalizeBackupCount(byKind[kind]) : base;
    const keepSet = new Set();
    const dropSet = new Set();
    const months = new Set();
    const newestMonth = String((rows[0] && rows[0].savedAt) || '').slice(0, 7);
    let counted = 0;
    rows.forEach((item) => {
      if (pins[item.name]) {
        /* Pins are extra: they stay and do not use up the keep count. */
        keepSet.add(item.name);
        return;
      }
      const at = Date.parse(String(item.savedAt || ''));
      if (kind === 'auto' && maxAge > 0 && Number.isFinite(at) && now - at > maxAge * 86400000) {
        dropSet.add(item.name);
        return;
      }
      if (monthly) {
        const month = String(item.savedAt || '').slice(0, 7);
        if (month && !months.has(month)) {
          months.add(month);
          keepSet.add(item.name);
          /* The newest month uses the keep count; older months are extra. */
          if (month === newestMonth) counted += 1;
        }
      }
    });
    rows.forEach((item) => {
      if (counted >= limit) return;
      if (dropSet.has(item.name) || keepSet.has(item.name)) return;
      keepSet.add(item.name);
      counted += 1;
    });
    rows.forEach((item) => {
      if (keepSet.has(item.name) && !dropSet.has(item.name)) keep.push(item.name);
      else remove.push(item.name);
    });
  });
  return { keep, remove };
}

/* Drop log lines that carry a timestamp older than the age limit. Lines with
   no readable timestamp stay. */
function trimLogByAge(text, now, days) {
  const maxDays = days === undefined ? LOG_MAX_AGE_DAYS : Math.max(0, Number(days) || 0);
  const cut = (Number.isFinite(Number(now)) ? Number(now) : Date.now()) - maxDays * 86400000;
  const kept = String(text || '')
    .split(/\r?\n/)
    .filter((line) => line.trim() !== '')
    .filter((line) => {
      const m = /^\[([^\]]+)\]/.exec(line);
      if (!m) return true;
      const at = Date.parse(m[1]);
      return !Number.isFinite(at) || at >= cut;
    });
  return kept.length ? `${kept.join('\n')}\n` : '';
}

function createBackups(options) {
  const opts = options && typeof options === 'object' ? options : {};
  const dir = opts.dir;
  const logFile = opts.logFile;
  const mediaDir = opts.mediaDir || null;
  let media = opts.media || null;
  const meta = {
    keep: Shared.DEFAULT_BACKUPS,
    keepByKind: {},
    pins: {},
    checksums: {},
    options: cleanOptions(null),
  };

  function ensureDir() {
    try {
      fs.mkdirSync(dir, { recursive: true });
    } catch (err) {
      /* the folder may already exist */
    }
  }

  function metaPath() {
    return path.join(dir, 'meta.json');
  }

  function loadMeta() {
    try {
      const raw = JSON.parse(fs.readFileSync(metaPath(), 'utf8'));
      meta.keep = Shared.normalizeBackupCount(raw && raw.keep);
      meta.keepByKind = cleanKindMap(raw && raw.keepByKind);
      meta.pins = cleanNameMap(raw && raw.pins);
      meta.checksums = cleanNameMap(raw && raw.checksums, (value) => /^[0-9a-f]{64}$/.test(String(value || '')));
      meta.options = cleanOptions(raw && raw.options);
    } catch (err) {
      meta.keep = Shared.DEFAULT_BACKUPS;
      meta.keepByKind = {};
      meta.pins = {};
      meta.checksums = {};
      meta.options = cleanOptions(null);
    }
    return meta.keep;
  }

  function saveMeta() {
    ensureDir();
    try {
      fs.writeFileSync(
        metaPath(),
        JSON.stringify({ keep: meta.keep, keepByKind: meta.keepByKind, pins: meta.pins, checksums: meta.checksums, options: meta.options }),
        'utf8'
      );
    } catch (err) {
      /* the count is still kept in memory */
    }
  }

  /* Accept a number (base keep count) or an object with keep, keepByKind,
     pins and options. A plain number never clears the per-kind counts. */
  function applyKeep(value, persist) {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      if (value.keep !== undefined) meta.keep = Shared.normalizeBackupCount(value.keep);
      if (value.keepByKind !== undefined) meta.keepByKind = cleanKindMap(value.keepByKind);
      if (value.pins !== undefined) meta.pins = cleanNameMap(value.pins);
      if (value.options !== undefined) meta.options = cleanOptions(Object.assign({}, meta.options, value.options));
    } else if (value !== undefined) {
      meta.keep = Shared.normalizeBackupCount(value);
    }
    if (persist !== false) saveMeta();
    return meta.keep;
  }

  function checksumOf(name) {
    if (DIR_RE.test(name)) return fileChecksum(path.join(dir, name, 'state.json'));
    return fileChecksum(path.join(dir, name));
  }

  /* Verify a backup's stored stamp before it is read. A file with no stamp
     (made before this check existed) gets a stamp on first use. */
  function verifyChecksum(name) {
    const actual = checksumOf(name);
    const expected = meta.checksums[name] || '';
    if (expected && actual && expected !== actual) return { ok: false, error: 'checksum', expected, actual };
    if (!expected && actual) {
      meta.checksums[name] = actual;
      saveMeta();
    }
    return null;
  }

  function folderStats() {
    const size = dirSize(dir);
    return { size, warnBytes: FOLDER_WARN_BYTES, limitBytes: FOLDER_LIMIT_BYTES, level: size >= FOLDER_LIMIT_BYTES ? 'over' : size >= FOLDER_WARN_BYTES ? 'warn' : 'ok' };
  }

  function dirSize(folder) {
    let total = 0;
    try {
      fs.readdirSync(folder).forEach((name) => {
        try {
          const stat = fs.statSync(path.join(folder, name));
          if (stat.isFile()) total += stat.size;
          else if (stat.isDirectory()) total += dirSize(path.join(folder, name));
        } catch (err) {
          /* skip unreadable files */
        }
      });
    } catch (err) {
      /* skip unreadable folders */
    }
    return total;
  }

  function describe(name) {
    const idMatch = DIR_RE.exec(name);
    if (idMatch) {
      const folder = path.join(dir, name);
      try {
        if (!fs.statSync(folder).isDirectory()) return null;
        if (!fs.existsSync(path.join(folder, 'state.json'))) return null;
      } catch (err) {
        return null;
      }
      const savedAt = `${idMatch[2]}-${idMatch[3]}-${idMatch[4]}T${idMatch[5]}:${idMatch[6]}:${idMatch[7]}.${idMatch[8]}Z`;
      return { name, reason: idMatch[1], savedAt, size: dirSize(folder), media: true };
    }
    const match = NAME_RE.exec(name);
    if (!match) return null;
    const savedAt = `${match[2]}-${match[3]}-${match[4]}T${match[5]}:${match[6]}:${match[7]}.${match[8]}Z`;
    let size = 0;
    try {
      size = fs.statSync(path.join(dir, name)).size;
    } catch (err) {
      return null;
    }
    return { name, reason: match[1], savedAt, size };
  }

  /* Newest first. Every row carries its pin, checksum stamp and zero-byte flag. */
  function list() {
    ensureDir();
    let files = [];
    try {
      files = fs.readdirSync(dir);
    } catch (err) {
      return [];
    }
    let dirty = false;
    const rows = files
      .map(describe)
      .filter(Boolean)
      .sort(newestFirst)
      .map((item) => {
        const actual = checksumOf(item.name);
        let stamp = meta.checksums[item.name] || '';
        if (!stamp && actual) {
          stamp = actual;
          meta.checksums[item.name] = actual;
          dirty = true;
        }
        return Object.assign({}, item, {
          pinned: Boolean(meta.pins[item.name]),
          zero: !(item.size > 0),
          checksum: stamp,
          checksumShort: stamp ? stamp.slice(0, 12) : '',
          checksumOk: !stamp || stamp === actual,
        });
      });
    if (dirty) saveMeta();
    return rows;
  }

  function removeEntry(name) {
    const target = path.join(dir, name);
    try {
      let stat = null;
      try {
        stat = fs.lstatSync(target);
      } catch (err) {
        stat = null;
      }
      if (!stat) return;
      if (stat.isDirectory()) fs.rmSync(target, { recursive: true, force: true });
      else fs.unlinkSync(target);
    } catch (err) {
      /* it may be open in another program */
    }
  }

  function prune(limit) {
    const removed = [];
    const items = list();
    let cfg;
    if (typeof limit === 'number') {
      cfg = { keep: Shared.normalizeBackupCount(limit), pins: meta.pins, options: { monthlySnapshots: false, autoMaxAgeDays: 0 }, now: Date.now() };
    } else if (limit && typeof limit === 'object') {
      cfg = Object.assign({ pins: meta.pins, options: meta.options, now: Date.now() }, limit);
    } else {
      cfg = { keep: meta.keep, keepByKind: meta.keepByKind, pins: meta.pins, options: meta.options, now: Date.now() };
    }
    const plan = prunePlan(items, cfg);
    let metaChanged = false;
    plan.remove.forEach((name) => {
      removeEntry(name);
      if (!fs.existsSync(path.join(dir, name))) {
        removed.push(name);
        if (meta.pins[name] || meta.checksums[name]) metaChanged = true;
        delete meta.pins[name];
        delete meta.checksums[name];
      }
    });
    if (metaChanged) saveMeta();
    return removed;
  }

  let lastStampMs = 0;

  function stampName(reason, ms) {
    const safeReason = REASONS.includes(reason) ? reason : 'manual';
    return `${safeReason}-${new Date(ms).toISOString().replace(/[:.]/g, '-')}`;
  }

  /* Save the given text as a backup. opts: { reason, keep, media: [ids] }.
     With media ids the backup is a folder: state.json + media files. */
  function save(text, saveOptions) {
    if (typeof text !== 'string' || !text || text.length > Shared.BACKUP_LIMIT) return { ok: false, error: 'too-big' };
    const settings = saveOptions && typeof saveOptions === 'object' ? saveOptions : {};
    const reason = REASONS.includes(settings.reason) ? settings.reason : 'manual';
    const mediaIds = Array.isArray(settings.media)
      ? settings.media.filter((id) => typeof id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(id)).slice(0, 5000)
      : [];
    if (settings.keep !== undefined) applyKeep(settings.keep, true);
    ensureDir();
    /* Automatic backups stop when the folder passes the size limit. */
    if (reason === 'auto' && dirSize(dir) >= FOLDER_LIMIT_BYTES) return { ok: false, error: 'folder-full' };
    /* Saves in the same millisecond get the next millisecond, so every name
       is unique and still sorts by time. */
    let ms = Math.max(Date.now(), lastStampMs + 1);
    let base = stampName(reason, ms);
    const withMedia = mediaIds.length > 0;
    const exists = (name) => fs.existsSync(path.join(dir, withMedia ? name : `${name}.json`));
    while (exists(base)) {
      ms += 1;
      base = stampName(reason, ms);
    }
    lastStampMs = ms;
    if (withMedia) {
      const folder = path.join(dir, base);
      try {
        fs.mkdirSync(folder, { recursive: true });
        fs.writeFileSync(path.join(folder, 'state.json'), text, 'utf8');
        const mediaFolder = path.join(folder, 'media');
        if (media && typeof media.copyFiles === 'function') media.copyFiles(mediaIds, mediaFolder);
        else if (mediaDir) {
          fs.mkdirSync(mediaFolder, { recursive: true });
          mediaIds.forEach((id) => {
            ['png', 'jpg', 'jpeg', 'webp', 'gif'].forEach((ext) => {
              const from = path.join(mediaDir, `${id}.${ext}`);
              try {
                if (fs.statSync(from).isFile()) fs.copyFileSync(from, path.join(mediaFolder, `${id}.${ext}`));
              } catch (err) {
                /* that file is not there */
              }
            });
          });
        }
      } catch (err) {
        try {
          fs.rmSync(folder, { recursive: true, force: true });
        } catch (cleanErr) {
          /* nothing else to clean */
        }
        return { ok: false, error: 'write' };
      }
      const sum = checksumOf(base);
      if (sum) {
        meta.checksums[base] = sum;
        saveMeta();
      }
      const removed = prune();
      return { ok: true, name: base, kept: meta.keep, removed: removed.length, removedNames: removed, media: true };
    }
    const name = `${base}.json`;
    try {
      fs.writeFileSync(path.join(dir, name), text, 'utf8');
    } catch (err) {
      return { ok: false, error: 'write' };
    }
    const sum = checksumOf(name);
    if (sum) {
      meta.checksums[name] = sum;
      saveMeta();
    }
    const removed = prune();
    return { ok: true, name, kept: meta.keep, removed: removed.length, removedNames: removed };
  }

  function read(name) {
    const key = String(name || '');
    if (DIR_RE.test(key)) {
      const folder = path.join(dir, key);
      try {
        const stat = fs.statSync(folder);
        if (!stat.isDirectory()) return { ok: false, error: 'read' };
        const stateFile = path.join(folder, 'state.json');
        const stateStat = fs.statSync(stateFile);
        if (!stateStat.isFile() || stateStat.size > Shared.BACKUP_LIMIT) return { ok: false, error: 'too-big' };
        const bad = verifyChecksum(key);
        if (bad) return bad;
        const text = fs.readFileSync(stateFile, 'utf8');
        if (text.length > Shared.BACKUP_LIMIT) return { ok: false, error: 'too-big' };
        /* Images are restored by restoreMedia only after the user confirms. */
        return { ok: true, name: key, text, media: true, checksum: meta.checksums[key] || '' };
      } catch (err) {
        return { ok: false, error: 'read' };
      }
    }
    if (!NAME_RE.test(key)) return { ok: false, error: 'name' };
    try {
      const file = path.join(dir, key);
      const stat = fs.statSync(file);
      if (!stat.isFile() || stat.size > Shared.BACKUP_LIMIT) return { ok: false, error: 'too-big' };
      const bad = verifyChecksum(key);
      if (bad) return bad;
      const text = fs.readFileSync(file, 'utf8');
      if (text.length > Shared.BACKUP_LIMIT) return { ok: false, error: 'too-big' };
      return { ok: true, name: key, text, checksum: meta.checksums[key] || '' };
    } catch (err) {
      return { ok: false, error: 'read' };
    }
  }

  /* Put the backup's images back. Called only after the user confirms a restore. */
  function restoreMedia(name) {
    const key = String(name || '');
    if (!DIR_RE.test(key)) return { ok: true, restored: 0 };
    const folder = path.join(dir, key);
    try {
      if (!fs.statSync(folder).isDirectory()) return { ok: false, error: 'read' };
    } catch (err) {
      return { ok: false, error: 'read' };
    }
    const mediaFolder = path.join(folder, 'media');
    if (media && typeof media.restoreFrom === 'function') {
      return { ok: true, restored: media.restoreFrom(mediaFolder) };
    }
    let restored = 0;
    if (mediaDir) {
      let names = [];
      try {
        names = fs.readdirSync(mediaFolder);
      } catch (err) {
        names = [];
      }
      names.forEach((file) => {
        if (!MEDIA_FILE_RE.test(file)) return;
        try {
          fs.mkdirSync(mediaDir, { recursive: true });
          fs.copyFileSync(path.join(mediaFolder, file), path.join(mediaDir, file));
          restored += 1;
        } catch (err) {
          /* keep restoring the rest */
        }
      });
    }
    return { ok: true, restored };
  }

  function remove(name) {
    const key = String(name || '');
    if (!NAME_RE.test(key) && !DIR_RE.test(key)) return { ok: false, error: 'name' };
    try {
      if (DIR_RE.test(key)) fs.rmSync(path.join(dir, key), { recursive: true, force: true });
      else fs.unlinkSync(path.join(dir, key));
      delete meta.pins[key];
      delete meta.checksums[key];
      saveMeta();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: 'delete' };
    }
  }

  /* Keep count, per-kind counts, pins and options. A number sets the base
     count; an object merges any of them. The result is always pruned. */
  function setKeep(value) {
    applyKeep(value, true);
    const removed = prune();
    return {
      ok: true,
      keep: meta.keep,
      keepByKind: Object.assign({}, meta.keepByKind),
      pins: Object.keys(meta.pins),
      options: Object.assign({}, meta.options),
      removed: removed.length,
      removedNames: removed,
    };
  }

  function setPinned(name, on) {
    const key = String(name || '');
    if (!NAME_RE.test(key) && !DIR_RE.test(key)) return { ok: false, error: 'name' };
    if (on) meta.pins[key] = true;
    else delete meta.pins[key];
    saveMeta();
    return { ok: true, name: key, pinned: Boolean(on) };
  }

  function getConfig() {
    return {
      keep: meta.keep,
      keepByKind: Object.assign({}, meta.keepByKind),
      pins: Object.assign({}, meta.pins),
      options: Object.assign({}, meta.options),
    };
  }

  /* ---------- Error log ---------- */

  function appendLog(source, info) {
    if (!logFile) return { ok: false };
    const data = info && typeof info === 'object' ? info : { message: String(info == null ? '' : info) };
    const where = String(data.where || source || 'app').slice(0, 80).replace(/\s+/g, ' ');
    const message = String(data.message || '').slice(0, 600).replace(/\s+/g, ' ');
    const stack = String(data.stack || '').slice(0, 1500).replace(/\s+/g, ' ');
    const line = `[${new Date().toISOString()}] [${String(source || 'app').slice(0, 20)}] ${where}: ${message}${stack ? ` | ${stack}` : ''}\n`;
    try {
      fs.mkdirSync(path.dirname(logFile), { recursive: true });
      let current = '';
      try {
        current = fs.readFileSync(logFile, 'utf8');
      } catch (err) {
        /* the first log line makes the file */
      }
      /* Keep the newest part when the log grows too big. Drop old lines too. */
      current = trimLogByAge(current);
      const max = 64 * 1024;
      let next = current + line;
      if (next.length > max) next = next.slice(next.length - Math.floor(max * 0.75));
      fs.writeFileSync(logFile, next, 'utf8');
    } catch (err) {
      return { ok: false };
    }
    return { ok: true };
  }

  function readLog() {
    try {
      return { ok: true, text: trimLogByAge(fs.readFileSync(logFile, 'utf8')).slice(-LOG_TAIL_CHARS) };
    } catch (err) {
      return { ok: true, text: '' };
    }
  }

  /* Clearing the log keeps one copy beside it: overlay-errors.log.bak. */
  function clearLog() {
    try {
      let current = '';
      try {
        current = fs.readFileSync(logFile, 'utf8');
      } catch (err) {
        current = '';
      }
      const hadText = current.trim() !== '';
      if (hadText) {
        try {
          fs.writeFileSync(`${logFile}.bak`, current.slice(-LOG_TAIL_CHARS), 'utf8');
        } catch (backupErr) {
          /* the copy is a best effort; still clear the log */
        }
      }
      fs.writeFileSync(logFile, '', 'utf8');
      return { ok: true, copyKept: hadText };
    } catch (err) {
      return { ok: false };
    }
  }

  return {
    dir: () => dir,
    logFile: () => logFile,
    setMedia: (store) => {
      media = store || null;
    },
    loadMeta,
    list,
    save,
    read,
    restoreMedia,
    remove,
    prune,
    setKeep,
    setPinned,
    getConfig,
    folderStats,
    getKeep: () => meta.keep,
    appendLog,
    readLog,
    clearLog,
  };
}

/* ---------- Backup helpers ---------- */

/* SHA-256 of a backup file; a changed file gets a new checksum. */
function fileChecksum(file) {
  try {
    return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
  } catch (err) {
    return '';
  }
}

function formatBackupSize(bytes) {
  const n = Math.max(0, Number(bytes) || 0);
  if (n < 1024) return `${Math.round(n)} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  return `${(n / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

function backupAgeLabel(savedAt, now) {
  const then = Date.parse(String(savedAt || ''));
  if (!Number.isFinite(then)) return '';
  const at = Number.isFinite(Number(now)) ? Number(now) : Date.now();
  const seconds = Math.max(0, Math.floor((at - then) / 1000));
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return `${Math.floor(hours / 24)} d ago`;
}

const REASON_LABELS = { auto: 'auto', manual: 'manual', 'before-import': 'before import', 'before-restore': 'before restore' };

/* One line for a backup list row, for example "1.5 KB · manual · 2 h ago". */
function summarizeBackup(item, now) {
  const entry = item && typeof item === 'object' ? item : {};
  const parts = [formatBackupSize(entry.size), REASON_LABELS[entry.reason] || 'manual'];
  const age = backupAgeLabel(entry.savedAt, now);
  if (age) parts.push(age);
  return parts.join(' · ');
}

module.exports = {
  createBackups,
  fileChecksum,
  formatBackupSize,
  backupAgeLabel,
  summarizeBackup,
  prunePlan,
  trimLogByAge,
  cleanKindMap,
  cleanOptions,
  KINDS,
  FOLDER_WARN_BYTES,
  FOLDER_LIMIT_BYTES,
  LOG_MAX_AGE_DAYS,
};
