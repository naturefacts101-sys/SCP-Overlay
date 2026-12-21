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

function createBackups(options) {
  const opts = options && typeof options === 'object' ? options : {};
  const dir = opts.dir;
  const logFile = opts.logFile;
  const mediaDir = opts.mediaDir || null;
  let media = opts.media || null;
  let keep = Shared.DEFAULT_BACKUPS;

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
      keep = Shared.normalizeBackupCount(raw && raw.keep);
    } catch (err) {
      keep = Shared.DEFAULT_BACKUPS;
    }
    return keep;
  }

  function saveMeta() {
    ensureDir();
    try {
      fs.writeFileSync(metaPath(), JSON.stringify({ keep }), 'utf8');
    } catch (err) {
      /* the count is still kept in memory */
    }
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

  /* Newest first. */
  function list() {
    ensureDir();
    let files = [];
    try {
      files = fs.readdirSync(dir);
    } catch (err) {
      return [];
    }
    return files
      .map(describe)
      .filter(Boolean)
      .sort((a, b) => (a.savedAt < b.savedAt ? 1 : a.savedAt > b.savedAt ? -1 : a.name < b.name ? 1 : -1));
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
    const keepCount = Math.max(1, Shared.normalizeBackupCount(limit === undefined ? keep : limit));
    list()
      .slice(keepCount)
      .forEach((item) => {
        removeEntry(item.name);
        if (!fs.existsSync(path.join(dir, item.name))) removed.push(item.name);
      });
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
    if (settings.keep !== undefined) {
      const next = Shared.normalizeBackupCount(settings.keep);
      if (next !== keep) {
        keep = next;
        saveMeta();
      }
    }
    ensureDir();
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
      const removed = prune(keep);
      return { ok: true, name: base, kept: keep, removed: removed.length, media: true };
    }
    const name = `${base}.json`;
    try {
      fs.writeFileSync(path.join(dir, name), text, 'utf8');
    } catch (err) {
      return { ok: false, error: 'write' };
    }
    const removed = prune(keep);
    return { ok: true, name, kept: keep, removed: removed.length };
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
        const text = fs.readFileSync(stateFile, 'utf8');
        if (text.length > Shared.BACKUP_LIMIT) return { ok: false, error: 'too-big' };
        /* Images are restored by restoreMedia only after the user confirms. */
        return { ok: true, name: key, text, media: true };
      } catch (err) {
        return { ok: false, error: 'read' };
      }
    }
    if (!NAME_RE.test(key)) return { ok: false, error: 'name' };
    try {
      const file = path.join(dir, key);
      const stat = fs.statSync(file);
      if (!stat.isFile() || stat.size > Shared.BACKUP_LIMIT) return { ok: false, error: 'too-big' };
      const text = fs.readFileSync(file, 'utf8');
      if (text.length > Shared.BACKUP_LIMIT) return { ok: false, error: 'too-big' };
      return { ok: true, name: key, text };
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
      return { ok: true };
    } catch (err) {
      return { ok: false, error: 'delete' };
    }
  }

  function setKeep(value) {
    keep = Shared.normalizeBackupCount(value);
    saveMeta();
    prune(keep);
    return { ok: true, keep };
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
      /* Keep the newest part when the log grows too big. */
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
      return { ok: true, text: fs.readFileSync(logFile, 'utf8').slice(-LOG_TAIL_CHARS) };
    } catch (err) {
      return { ok: true, text: '' };
    }
  }

  function clearLog() {
    try {
      fs.writeFileSync(logFile, '', 'utf8');
      return { ok: true };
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
    getKeep: () => keep,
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

module.exports = { createBackups, fileChecksum, formatBackupSize, backupAgeLabel, summarizeBackup };
