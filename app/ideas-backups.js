'use strict';

/* 2.23 Good/Great add-on: Backups.
   Works with app/app-backups.js (UI) and electron/backups.js (files, stamps,
   pruning, log). Renderer-side extras live under overlay_ideas_v1_backups_*.

   ELECTRON NEEDS (electron/main.js, not edited by this add-on):
   - A before-quit hook that calls the renderer or saves a backup when data
     changed. The renderer covers this with pagehide/beforeunload here.
   - A main-process notification when backupAuto fails. This add-on sends the
     same work through backupSave so failures return to the renderer, which
     shows the badge and a desktop Notification when allowed. */
(function () {
  const OI = window.OverlayIdeasKit || null;
  const B = {};
  const KINDS = ['auto', 'manual', 'before-import', 'before-restore'];
  const FOLDER_WARN = 100 * 1024 * 1024;
  const FOLDER_LIMIT = 200 * 1024 * 1024;
  const BACKUP_LIMIT = 8 * 1024 * 1024;
  const AUTO_BACKUP_EVERY = 10 * 60 * 1000;

  function clampKeep(value) {
    const n = Number(value);
    if (!Number.isFinite(n)) return 5;
    return Math.min(20, Math.max(1, Math.round(n)));
  }
  function formatBytes(bytes) {
    const n = Math.max(0, Number(bytes) || 0);
    if (n < 1024) return `${Math.round(n)} B`;
    if (n < 1024 * 1024) return `${Math.round(n / 102.4) / 10} KB`;
    return `${Math.round((n / (1024 * 1024)) * 10) / 10} MB`;
  }
  B.formatBytes = formatBytes;

  /* ---------- backup totals, limits and keep settings ---------- */

  B.totalLine = function (items) {
    const list = (Array.isArray(items) ? items : []).filter(Boolean);
    if (!list.length) return 'No backups yet.';
    const bytes = list.reduce((sum, item) => sum + (Number(item.size) || 0), 0);
    const pins = list.filter((item) => item.pinned).length;
    return `${list.length} backup${list.length === 1 ? '' : 's'} · ${formatBytes(bytes)}${pins ? ` · ${pins} pinned` : ''}`;
  };

  B.normalizeKeepByKind = function (raw) {
    const out = {};
    if (!raw || typeof raw !== 'object') return out;
    KINDS.forEach((kind) => {
      if (!Object.prototype.hasOwnProperty.call(raw, kind) || raw[kind] === '' || raw[kind] == null) return;
      const n = Number(raw[kind]);
      if (Number.isFinite(n)) out[kind] = clampKeep(n);
    });
    return out;
  };

  B.normalizeBackupPrefs = function (raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const opts = src.options && typeof src.options === 'object' ? src.options : {};
    const days = Number(opts.autoMaxAgeDays);
    const pins = {};
    if (src.pins && typeof src.pins === 'object') {
      const isList = Array.isArray(src.pins);
      (isList ? src.pins : Object.keys(src.pins)).forEach((name) => {
        if (typeof name !== 'string' || !name) return;
        if (isList || src.pins[name]) pins[name] = true;
      });
    }
    return {
      keepByKind: B.normalizeKeepByKind(src.keepByKind),
      pins,
      options: {
        monthlySnapshots: opts.monthlySnapshots !== false,
        autoMaxAgeDays: Number.isFinite(days) ? Math.min(365, Math.max(0, Math.floor(days))) : 0,
      },
      textOnly: src.textOnly === true,
      logRedact: src.logRedact !== false,
      logGroup: src.logGroup !== false,
      failure: src.failure && typeof src.failure === 'object' ? src.failure : null,
    };
  };

  B.keepPayload = function (prefs, baseKeep) {
    const p = B.normalizeBackupPrefs(prefs);
    return {
      keep: clampKeep(baseKeep),
      keepByKind: p.keepByKind,
      pins: p.pins,
      options: p.options,
    };
  };

  B.nearLimit = function (bytes, limit) {
    const cap = Number(limit) > 0 ? Number(limit) : BACKUP_LIMIT;
    const ratio = Math.max(0, Number(bytes) || 0) / cap;
    return { ratio, level: ratio >= 1 ? 'over' : ratio >= 0.8 ? 'warn' : 'ok', text: formatBytes(cap) };
  };

  B.folderLevel = function (bytes) {
    const n = Math.max(0, Number(bytes) || 0);
    return { level: n >= FOLDER_LIMIT ? 'over' : n >= FOLDER_WARN ? 'warn' : 'ok', text: formatBytes(n) };
  };

  /* Local copy of the prune rules in electron/backups.js (pins are extra; one
     snapshot per month counts toward the keep count), for the keep preview. */
  B.prunePlan = function (items, config) {
    const list = (Array.isArray(items) ? items : []).filter((item) => item && typeof item.name === 'string');
    const cfg = config && typeof config === 'object' ? config : {};
    const base = clampKeep(cfg.keep);
    const byKind = cfg.keepByKind && typeof cfg.keepByKind === 'object' ? cfg.keepByKind : {};
    const pins = cfg.pins && typeof cfg.pins === 'object' ? cfg.pins : {};
    const opts = cfg.options && typeof cfg.options === 'object' ? cfg.options : {};
    const monthly = opts.monthlySnapshots !== false;
    const maxAge = Math.max(0, Number(opts.autoMaxAgeDays) || 0);
    const now = Number.isFinite(Number(cfg.now)) ? Number(cfg.now) : Date.now();
    const keep = [];
    const remove = [];
    const sorted = list.slice().sort((a, b) => (a.savedAt < b.savedAt ? 1 : a.savedAt > b.savedAt ? -1 : a.name < b.name ? 1 : -1));
    KINDS.forEach((kind) => {
      const rows = sorted.filter((item) => item.reason === kind);
      if (!rows.length) return;
      const limit = Number.isFinite(Number(byKind[kind])) ? clampKeep(byKind[kind]) : base;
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
  };

  B.previewRemovals = function (items, config) {
    return B.prunePlan(items, config).remove;
  };

  B.pinMapFromItems = function (items) {
    const pins = {};
    (Array.isArray(items) ? items : []).forEach((item) => {
      if (item && item.name && item.pinned) pins[item.name] = true;
    });
    return pins;
  };

  B.checksumLabel = function (sum) {
    const text = String(sum || '');
    return text ? `${text.slice(0, 12)}…` : '';
  };

  /* ---------- version-change backup and text-only backup ---------- */

  B.versionBackupDecision = function (storedVersion, currentVersion) {
    const current = String(currentVersion || '').trim();
    const stored = String(storedVersion || '').trim();
    if (!current) return 'none';
    if (!stored) return 'first';
    if (stored === current) return 'none';
    return 'backup';
  };

  B.textOnlyEnvelope = function (stateObject, savedAt) {
    const pack = window.OverlayIdeasPack;
    const packed = pack && typeof pack.withIdeas === 'function' ? pack.withIdeas(stateObject) : stateObject;
    return JSON.stringify(
      { format: 'overlay-backup', version: 1, savedAt: savedAt || new Date().toISOString(), state: packed },
      null,
      2
    );
  };

  B.oldAutoNames = function (items, now, days) {
    const limitDays = days === undefined ? 7 : Math.max(0, Number(days) || 0);
    const at = Number.isFinite(Number(now)) ? Number(now) : Date.now();
    return (Array.isArray(items) ? items : [])
      .filter((item) => {
        if (!item || item.reason !== 'auto' || item.pinned) return false;
        const saved = Date.parse(String(item.savedAt || ''));
        return Number.isFinite(saved) && at - saved > limitDays * 86400000;
      })
      .map((item) => item.name);
  };

  B.dropKey = function (fileName) {
    const base = String(fileName || 'backup.json').replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 60) || 'backup.json';
    return `dropped:${base}`;
  };

  /* ---------- error log helpers ---------- */

  B.redactLogText = function (text) {
    return String(text == null ? '' : text)
      .replace(/([A-Za-z]:\\Users\\)[^\\\s"']+/g, '$1<user>')
      .replace(/\/(?:Users|home)\/[^/\s"'\\]+/g, (match) => (match.startsWith('/home/') ? '/home/<user>' : '/Users/<user>'));
  };

  B.parseLogEntries = function (text) {
    const entries = [];
    String(text || '')
      .split(/\r?\n/)
      .forEach((raw) => {
        const line = raw.trim();
        if (!line) return;
        const m = /^\[([^\]]+)\]\s*(?:\[([^\]]+)\]\s*)?(.*)$/.exec(line);
        if (m) {
          const at = m[1];
          const source = (m[2] || 'app').trim();
          const body = (m[3] || '').trim();
          entries.push({ at, source, body, raw: line, key: `${source}|${body}` });
        } else {
          entries.push({ at: '', source: 'other', body: line, raw: line, key: `other|${line}` });
        }
      });
    return entries;
  };

  B.filterLogEntries = function (entries, opts) {
    const options = opts && typeof opts === 'object' ? opts : {};
    const query = String(options.query || '').trim().toLowerCase();
    const source = String(options.source || 'all');
    return (Array.isArray(entries) ? entries : []).filter((entry) => {
      if (source && source !== 'all' && entry.source !== source) return false;
      if (query && !`${entry.source} ${entry.body}`.toLowerCase().includes(query)) return false;
      return true;
    });
  };

  B.groupLogEntries = function (entries) {
    const groups = [];
    const byKey = new Map();
    (Array.isArray(entries) ? entries : []).forEach((entry) => {
      if (byKey.has(entry.key)) {
        const group = byKey.get(entry.key);
        group.count += 1;
        group.lastAt = entry.at || group.lastAt;
        group.entries.push(entry);
      } else {
        const group = { key: entry.key, source: entry.source, body: entry.body, count: 1, firstAt: entry.at || '', lastAt: entry.at || '', entries: [entry] };
        byKey.set(entry.key, group);
        groups.push(group);
      }
    });
    return groups;
  };

  B.logLines = function (entries) {
    return (Array.isArray(entries) ? entries : []).map((entry) => entry.raw).join('\n');
  };

  B.logViewText = function (entries, grouped) {
    if (grouped) {
      return B.groupLogEntries(entries)
        .map((group) => `×${group.count} [${group.source}] ${group.body}${group.count > 1 && group.lastAt ? ` (last ${group.lastAt})` : ''}`)
        .join('\n');
    }
    return B.logLines(entries);
  };

  B.logSources = function (entries) {
    const seen = [];
    (Array.isArray(entries) ? entries : []).forEach((entry) => {
      if (entry.source && !seen.includes(entry.source)) seen.push(entry.source);
    });
    return seen;
  };

  window.OverlayIdeasBackups = B;

  /* ---------- browser wiring ---------- */

  if (typeof document === 'undefined' || !document.getElementById || !OI) return;

  function readPrefs() {
    return B.normalizeBackupPrefs(OI.read('backups_prefs', null));
  }
  function tools() {
    return window.OverlayBackupTools || {};
  }
  function reportFailure(error) {
    const t = tools();
    if (typeof t.setFailure === 'function') t.setFailure(error || null);
  }
  /* State text with the add-on side tables (overlay_ideas_v1_*) added as __ideas.
     Without the pack helper (old tests) the plain state text is returned. */
  function packedStateText() {
    let text = '';
    try {
      text = JSON.stringify(state);
    } catch (err) {
      return '';
    }
    const pack = window.OverlayIdeasPack;
    return pack && typeof pack.attachText === 'function' ? pack.attachText(text) : text;
  }
  function mediaList() {
    const prefs = readPrefs();
    if (prefs.textOnly) return [];
    try {
      if (typeof window.backupMediaIds === 'function') return window.backupMediaIds();
    } catch (err) {
      /* notes may not be ready */
    }
    return [];
  }

  /* Manual and safety backups go through the same call, so text-only and the
     per-kind keep counts apply there too. */
  const originalBackupNow = typeof window.backupNow === 'function' ? window.backupNow : null;
  window.backupNow = function (reason) {
    const why = reason || 'manual';
    if (!window.OVERLAY || typeof window.OVERLAY.backupSave !== 'function') {
      return originalBackupNow ? originalBackupNow(why) : Promise.resolve({ ok: false, error: 'offline' });
    }
    const text = packedStateText();
    if (!text) return { ok: false, error: 'write' };
    const prefs = readPrefs();
    const keep = B.keepPayload(prefs, typeof settings !== 'undefined' && settings.backups ? settings.backups.keep : 5);
    return Promise.resolve(window.OVERLAY.backupSave({ text, reason: why, keep, media: mediaList() }))
      .then((reply) => {
        if (reply && reply.ok === false) reportFailure(reply.error || 'write');
        else reportFailure(null);
        return reply;
      })
      .catch(() => {
        reportFailure('write');
        return { ok: false, error: 'write' };
      });
  };

  /* Automatic backups use backupSave instead of the fire-and-forget
     backupAuto, so a failure can raise the badge and a desktop notification. */
  window.autoBackup = function (text) {
    if (!window.OVERLAY || typeof window.OVERLAY.backupSave !== 'function') return;
    const now = Date.now();
    const last = Number(OI.read('backups_auto_at', 0)) || 0;
    if (now - last < AUTO_BACKUP_EVERY) return;
    OI.write('backups_auto_at', now);
    const prefs = readPrefs();
    const keep = B.keepPayload(prefs, typeof settings !== 'undefined' && settings.backups ? settings.backups.keep : 5);
    Promise.resolve(window.OVERLAY.backupSave({ text, reason: 'auto', keep, media: mediaList() }))
      .then((reply) => {
        if (reply && reply.ok === false) {
          reportFailure(reply.error || 'write');
          try {
            if (typeof window.notify === 'function') {
              window.notify(
                'Overlay backup failed',
                reply.error === 'folder-full'
                  ? 'Automatic backups are paused: the backup folder is over 200 MB.'
                  : 'The automatic backup did not save. Open Settings, then Backups.'
              );
            }
          } catch (err) {
            /* notifications are optional */
          }
          const t = tools();
          if (reply.error === 'folder-full' && typeof t.setStatus === 'function') t.setStatus('Automatic backup skipped: the backup folder is over 200 MB.', true);
        } else {
          reportFailure(null);
        }
        const t = tools();
        if (typeof t.refresh === 'function') t.refresh();
      })
      .catch(() => {
        reportFailure('write');
      });
  };

  /* Backup on quit: pagehide/beforeunload fire when the window closes. Main's
     auto skip keeps this from making a duplicate file. */
  let lastQuitSig = '';
  function backupOnQuit() {
    if (!window.OVERLAY || typeof window.OVERLAY.backupAuto !== 'function') return;
    const text = packedStateText();
    if (!text) return;
    const sig = `${text.length}:${text.slice(0, 64)}:${text.slice(-64)}`;
    if (sig === lastQuitSig || OI.read('backups_quit_sig', '') === sig) return;
    lastQuitSig = sig;
    OI.write('backups_quit_sig', sig);
    const prefs = readPrefs();
    const keep = B.keepPayload(prefs, typeof settings !== 'undefined' && settings.backups ? settings.backups.keep : 5);
    try {
      window.OVERLAY.backupAuto({ text, reason: 'auto', keep, media: mediaList() });
    } catch (err) {
      /* the app is closing; nothing else to do */
    }
  }
  window.addEventListener('pagehide', backupOnQuit);
  window.addEventListener('beforeunload', backupOnQuit);

  function currentVersion() {
    try {
      if (window.OVERLAY_VERSION) return String(window.OVERLAY_VERSION);
      if (window.APP_VERSION) return String(window.APP_VERSION);
      if (window.overlay && typeof window.overlay.appVersion === 'string') return window.overlay.appVersion;
    } catch (err) {
      /* fall through */
    }
    return '2.25.1';
  }

  function maybeVersionBackup() {
    if (!window.OVERLAY || typeof window.OVERLAY.backupSave !== 'function') return;
    const current = currentVersion();
    const stored = OI.read('backups_version', '');
    const decision = B.versionBackupDecision(stored, current);
    if (decision === 'none') return;
    OI.write('backups_version', current);
    if (decision !== 'backup') return;
    const text = packedStateText();
    if (!text) return;
    const prefs = readPrefs();
    const keep = B.keepPayload(prefs, typeof settings !== 'undefined' && settings.backups ? settings.backups.keep : 5);
    Promise.resolve(window.OVERLAY.backupSave({ text, reason: 'auto', keep, media: mediaList() }))
      .then((reply) => {
        const t = tools();
        if (reply && reply.ok === false) {
          if (reply.error !== 'folder-full') reportFailure(reply.error || 'write');
          OI.toast('Could not make the update backup.', 'bad');
        } else {
          reportFailure(null);
          OI.toast('Backup made after the app update.', 'good');
        }
        if (typeof t.refresh === 'function') t.refresh();
      })
      .catch(() => {
        reportFailure('write');
      });
  }

  if (typeof window.renderSettings === 'function') {
    OI.wrap('renderSettings', () => {
      const t = tools();
      if (typeof t.refreshHub === 'function') t.refreshHub();
      if (typeof t.syncUi === 'function') t.syncUi();
    });
  }

  OI.ready(() => {
    const t = tools();
    if (typeof t.syncUi === 'function') t.syncUi();
    if (typeof t.refreshHub === 'function') t.refreshHub();
    maybeVersionBackup();
  });
})();
