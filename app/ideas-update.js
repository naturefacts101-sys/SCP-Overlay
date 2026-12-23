'use strict';

/* 2.23 Good/Great ideas for Update (overlap under 25%).
   Adds details, log tools, guards and preferences around the Update panel.
   Pure helpers are on window.OverlayIdeasUpdate for tests.
   The extra status fields (size, release notes/date, channel, speed/ETA, disk space,
   build, data folder) come from the updater snapshot in electron/updater.js.

   ELECTRON NEEDS (for the electron agent; not edited by this add-on):
   - electron/preload.js: updates.install: (options) => ipcRenderer.invoke('overlay:update-install', options || {})
   - electron/main.js: ipcMain.handle('overlay:update-install', (_event, options) => updater.install(options || {}))
   so the quiet-install choice reaches updater.install({ quiet: true }). Without this,
   the button still installs, Overlay just reopens as before. */
(function () {
  const OI = window.OverlayIdeasKit;
  if (!OI) return;
  const SH = window.OverlayShared || {};
  const U = {};

  const PREFS_KEY = 'update_prefs';
  const LOG_KEY = 'overlay_update_log';
  const SKIP_KEY = 'overlay_update_skip_version';
  const AUTO_RETRY_MS = 30000;
  const WEEK_MS = 7 * 86400000;
  const MB = 1024 * 1024;
  const AUTO_CHECK_INTERVALS = [15, 30, 60, 180, 360, 720, 1440, 10080];
  const AUTO_CHECK_DEFAULT_MINUTES = typeof SH.UPDATE_AUTO_CHECK_DEFAULT_MINUTES === 'number' ? SH.UPDATE_AUTO_CHECK_DEFAULT_MINUTES : 360;
  const AUTO_CHECK_MIN_MINUTES = typeof SH.UPDATE_AUTO_CHECK_MIN_MINUTES === 'number' ? SH.UPDATE_AUTO_CHECK_MIN_MINUTES : 15;
  const AUTO_CHECK_MAX_MINUTES = typeof SH.UPDATE_AUTO_CHECK_MAX_MINUTES === 'number' ? SH.UPDATE_AUTO_CHECK_MAX_MINUTES : 10080;
  const AUTO_CHECK_STARTUP_SECONDS = 12;
  const LOG_TYPES = ['all', 'check', 'available', 'latest', 'download', 'error', 'install', 'skipped', 'other'];
  const LOG_TYPE_LABELS = {
    all: 'All types',
    check: 'Checks',
    available: 'Available',
    latest: 'Up to date',
    download: 'Download',
    error: 'Errors',
    install: 'Install',
    skipped: 'Skipped',
    other: 'Other',
  };

  /* ---------- pure helpers ---------- */

  function cleanText(value, max) {
    return String(value == null ? '' : value).replace(/\s+/g, ' ').trim().slice(0, max || 200);
  }

  function formatBytes(n) {
    const v = Number(n);
    if (!Number.isFinite(v) || v <= 0) return '';
    if (v < 1024) return `${Math.round(v)} B`;
    if (v < MB) return `${(v / 1024).toFixed(v < 10 * 1024 ? 1 : 0)} KB`;
    if (v < 1024 * MB) return `${(v / MB).toFixed(1)} MB`;
    return `${(v / (1024 * MB)).toFixed(1)} GB`;
  }

  function formatSpeed(bytesPerSecond) {
    const v = Number(bytesPerSecond);
    if (!Number.isFinite(v) || v <= 0) return '';
    return `${formatBytes(v)}/s`;
  }

  function formatEta(seconds) {
    const s = Math.max(0, Math.round(Number(seconds) || 0));
    if (!s) return '';
    if (s < 60) return `about ${s} s left`;
    if (s < 3600) return `about ${Math.ceil(s / 60)} min left`;
    const h = Math.floor(s / 3600);
    const m = Math.ceil((s % 3600) / 60);
    return `about ${h} h${m ? ` ${m} min` : ''} left`;
  }

  function downloadNeedBytes(size) {
    const v = Number(size);
    return Number.isFinite(v) && v > 0 ? Math.ceil(v * 1.5) + 80 * MB : 250 * MB;
  }

  function lowDiskWarning(freeBytes, size) {
    const free = Number(freeBytes);
    if (!Number.isFinite(free) || free <= 0) return '';
    const need = downloadNeedBytes(size);
    if (free >= need) return '';
    return `Low disk space: ${formatBytes(free)} free, about ${formatBytes(need)} needed for the update.`;
  }

  /* Auto Check for Updates? setting: off, or every 15 minutes to 7 days.
     The page and the main process share the same rule in shared.js. */
  function normalizeAutoCheckMinutes(value) {
    if (typeof SH.normalizeUpdateAutoCheckMinutes === 'function') return SH.normalizeUpdateAutoCheckMinutes(value);
    const n = Math.round(Number(value));
    if (!Number.isFinite(n) || n <= 0) return AUTO_CHECK_DEFAULT_MINUTES;
    return Math.min(AUTO_CHECK_MAX_MINUTES, Math.max(AUTO_CHECK_MIN_MINUTES, n));
  }

  function autoCheckIntervalText(minutes) {
    const m = normalizeAutoCheckMinutes(minutes);
    if (m === 60) return 'hour';
    if (m === 1440) return 'day';
    if (m === 10080) return '7 days';
    if (m % 60 === 0) return `${m / 60} hours`;
    return `${m} minutes`;
  }

  function autoCheckIntervalLabel(minutes) {
    return `Every ${autoCheckIntervalText(minutes)}`;
  }

  function autoCheckHint(enabled, minutes, hasBridge) {
    if (!hasBridge) return 'Updates work in the installed desktop app only.';
    if (!enabled) return 'Overlay checks GitHub only when you press Check for updates.';
    return `Overlay checks GitHub ${AUTO_CHECK_STARTUP_SECONDS} seconds after it starts, then every ${autoCheckIntervalText(minutes)} while it is open.`;
  }

  function releaseChannel(version) {
    return /-[0-9A-Za-z]/.test(String(version || '')) ? 'pre' : 'stable';
  }

  function channelLabel(version) {
    return releaseChannel(version) === 'pre' ? 'Pre-release' : 'Stable';
  }

  function releaseAge(releaseDate, now) {
    const time = Date.parse(String(releaseDate || ''));
    if (!Number.isFinite(time)) return '';
    const diff = Math.max(0, (now === undefined ? Date.now() : Number(now)) - time);
    if (diff < 60000) return 'published just now';
    if (diff < 3600000) return `published ${Math.floor(diff / 60000)} min ago`;
    if (diff < 86400000) return `published ${Math.floor(diff / 3600000)} h ago`;
    if (diff < 30 * 86400000) return `published ${Math.floor(diff / 86400000)} d ago`;
    return `published ${new Date(time).toISOString().slice(0, 10)}`;
  }

  function normalizeReleaseNotes(raw) {
    const pick = (item) => (typeof item === 'string' ? item : item && typeof item === 'object' && typeof item.note === 'string' ? item.note : '');
    let text = Array.isArray(raw) ? raw.map(pick).filter(Boolean).join('\n\n') : pick(raw);
    text = text
      .replace(/<\s*(script|style)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, ' ')
      .replace(/<\s*br\s*\/?>/gi, '\n')
      .replace(/<\s*\/\s*(p|div|li|h[1-6]|tr)\s*>/gi, '\n')
      .replace(/<[^>]*>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;|&apos;/gi, "'")
      .replace(/&amp;/gi, '&');
    return text
      .split(/\r?\n/)
      .map((line) => line.replace(/[ \t]+/g, ' ').trim())
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
      .slice(0, 4000);
  }

  function notesPreview(notes, maxChars) {
    const text = normalizeReleaseNotes(notes);
    if (!text) return '';
    const limit = Math.max(20, Number(maxChars) || 280);
    const flat = text.replace(/\s+/g, ' ').trim();
    if (flat.length <= limit) return flat;
    const cut = flat.slice(0, limit);
    const at = cut.lastIndexOf(' ');
    return `${(at > limit * 0.6 ? cut.slice(0, at) : cut).replace(/[\s,.;:-]+$/, '')}…`;
  }

  function escNotes(notes) {
    return OI.esc(normalizeReleaseNotes(notes));
  }

  function versionParts(version) {
    return String(version || '')
      .replace(/^v/i, '')
      .split(/[.+-]/)
      .slice(0, 3)
      .map((part) => {
        const n = parseInt(part, 10);
        return Number.isFinite(n) ? n : 0;
      });
  }

  function compareVersions(a, b) {
    const x = versionParts(a);
    const y = versionParts(b);
    for (let i = 0; i < 3; i += 1) {
      if (x[i] !== y[i]) return x[i] > y[i] ? 1 : -1;
    }
    return 0;
  }

  function whatChanged(current, latest, notes) {
    const from = String(current || '').replace(/^v/i, '');
    const to = String(latest || '').replace(/^v/i, '');
    if (!to) return { visible: false, title: 'What changed since your version', gap: '', preview: '' };
    if (from && compareVersions(to, from) <= 0) {
      return { visible: true, title: `You are on the newest version${from ? ` (${from})` : ''}.`, gap: from ? `v${from}` : '', preview: '' };
    }
    const x = versionParts(from);
    const y = versionParts(to);
    let gap = '';
    if (x[0] !== y[0]) gap = `${y[0] - x[0]} major version${y[0] - x[0] === 1 ? '' : 's'} newer`;
    else if (x[1] !== y[1]) gap = `${y[1] - x[1]} minor version${y[1] - x[1] === 1 ? '' : 's'} newer`;
    else if (x[2] !== y[2]) gap = `${y[2] - x[2]} patch version${y[2] - x[2] === 1 ? '' : 's'} newer`;
    const preview = notesPreview(notes, 260) || 'The update feed has no release notes for this version.';
    return {
      visible: true,
      title: `What changed since v${from || 'your version'}`,
      gap: from ? `v${from} → v${to}${gap ? ` (${gap})` : ''}` : `v${to}`,
      preview,
    };
  }

  function logType(text) {
    const t = String(text || '').trim();
    if (!t) return 'other';
    if (/^checking/i.test(t)) return 'check';
    if (/^up to date/i.test(t)) return 'latest';
    if (/^download started|downloaded|ready to install/i.test(t)) return 'download';
    if (/failed|error|could not/i.test(t)) return 'error';
    if (/^installing/i.test(t)) return 'install';
    if (/skip/i.test(t)) return 'skipped';
    if (/available/i.test(t)) return 'available';
    return 'other';
  }

  function normalizeLogEntries(raw) {
    return (Array.isArray(raw) ? raw : [])
      .filter((e) => e && Number.isFinite(Number(e.at)) && typeof e.text === 'string' && e.text.trim())
      .map((e) => ({ at: Number(e.at), text: e.text.replace(/\s+/g, ' ').trim().slice(0, 160) }))
      .sort((a, b) => b.at - a.at)
      .slice(0, 40);
  }

  function visibleLog(entries, clearedAt) {
    const cut = Number(clearedAt) || 0;
    return normalizeLogEntries(entries).filter((e) => !cut || e.at > cut);
  }

  function filterLog(entries, type) {
    const kind = LOG_TYPES.includes(type) && type !== 'all' ? type : 'all';
    return entries.filter((e) => kind === 'all' || logType(e.text) === kind);
  }

  function logTimeText(at) {
    const d = new Date(Number(at) || 0);
    if (Number.isNaN(d.getTime())) return '';
    return `${d.getFullYear()}-${OI.pad2(d.getMonth() + 1)}-${OI.pad2(d.getDate())} ${OI.pad2(d.getHours())}:${OI.pad2(d.getMinutes())}`;
  }

  function logPlainText(entries) {
    return entries.map((e) => `[${logTimeText(e.at)}] ${e.text}`).join('\n');
  }

  function logJson(entries, meta) {
    const m = meta && typeof meta === 'object' ? meta : {};
    return JSON.stringify(
      {
        format: 'overlay-update-log',
        version: 1,
        exportedAt: new Date(m.now === undefined ? Date.now() : Number(m.now)).toISOString(),
        current: cleanText(m.current, 32),
        entries: entries.map((e) => ({ at: e.at, time: new Date(e.at).toISOString(), type: logType(e.text), text: e.text })),
      },
      null,
      2
    );
  }

  function sanitizeRawStatus(raw) {
    const s = raw && typeof raw === 'object' ? raw : {};
    const build = s.build && typeof s.build === 'object' ? s.build : {};
    const latest = cleanText(s.latest, 32).replace(/^v/i, '');
    return {
      state: cleanText(s.state, 20) || 'idle',
      current: cleanText(s.current, 32).replace(/^v/i, ''),
      latest,
      percent: OI.clamp(Math.round(Number(s.percent) || 0), 0, 100),
      message: cleanText(s.message, 180),
      size: Math.max(0, Math.round(Number(s.size) || 0)),
      total: Math.max(0, Math.round(Number(s.total) || 0)),
      transferred: Math.max(0, Math.round(Number(s.transferred) || 0)),
      speed: Math.max(0, Math.round(Number(s.speed) || 0)),
      etaSeconds: Math.max(0, Math.round(Number(s.etaSeconds) || 0)),
      releaseDate: cleanText(s.releaseDate, 40),
      releaseNotes: normalizeReleaseNotes(s.releaseNotes),
      channel: s.channel === 'pre' || releaseChannel(latest) === 'pre' ? 'pre' : 'stable',
      dataDir: cleanText(s.dataDir, 260),
      backupsDir: cleanText(s.backupsDir, 260),
      mediaDir: cleanText(s.mediaDir, 260),
      logFile: cleanText(s.logFile, 260),
      exePath: cleanText(s.exePath, 260),
      installDir: cleanText(s.installDir, 260),
      updateDir: cleanText(s.updateDir, 260),
      updateFile: cleanText(s.updateFile, 260),
      dataLocation: {
        migrated: Boolean(s.dataLocation && s.dataLocation.migrated === true),
        defaultDir: cleanText(s.dataLocation && s.dataLocation.defaultDir, 260),
        movedAt: cleanText(s.dataLocation && s.dataLocation.movedAt, 40),
        movedFrom: cleanText(s.dataLocation && s.dataLocation.movedFrom, 260),
        missingDir: cleanText(s.dataLocation && s.dataLocation.missingDir, 260),
      },
      freeBytes: Number.isFinite(Number(s.freeBytes)) && Number(s.freeBytes) > 0 ? Math.round(Number(s.freeBytes)) : null,
      build: {
        version: cleanText(build.version, 32).replace(/^v/i, ''),
        electron: cleanText(build.electron, 24),
        chrome: cleanText(build.chrome, 24),
        platform: cleanText(build.platform, 16),
        arch: cleanText(build.arch, 16),
      },
    };
  }

  /* File locations for the Update panel. Rows with the same path are merged,
     so anything stored in a different place gets its own row. */
  function storageLocations(rawInfo) {
    const s = sanitizeRawStatus(rawInfo);
    const items = [
      ['Settings and app data', s.dataDir, 'Settings, notes, timers, reminders and saved lists are kept here.'],
      ['Update download', s.updateFile || s.updateDir, s.updateFile ? 'The installer file is saved here when you press Download update.' : 'The installer is saved in this folder when you press Download update. Its file name shows when an update is found.'],
      ['Backups', s.backupsDir, 'Automatic and manual backups.'],
      ['Note images', s.mediaDir, 'Pictures kept with your notes.'],
      ['Error log', s.logFile, 'Errors and updater messages from this device.'],
      ['Overlay program', s.exePath, ''],
      ['Install folder', s.installDir, ''],
    ];
    const rows = [];
    const seen = new Map();
    items.forEach(([label, value, note]) => {
      const text = cleanText(value, 260);
      if (!text) return;
      if (seen.has(text)) {
        const row = seen.get(text);
        if (!row.labels.includes(label)) row.labels.push(label);
        return;
      }
      const row = { path: text, labels: [label], note: cleanText(note, 160) };
      seen.set(text, row);
      rows.push(row);
    });
    return rows;
  }

  function storageLocationsText(rawInfo) {
    return storageLocations(rawInfo)
      .map((row) => `${row.labels.join(' · ')}: ${row.path}${row.note ? ` (${row.note})` : ''}`)
      .join('\n');
  }

  /* Migrate data. The main process moves the data on the next start; these
     helpers name the state and the error text for the Update panel. */
  const MIGRATE_ERRORS = {
    relative: 'Pick a full folder path.',
    long: 'That folder path is too long. Pick a shorter folder path.',
    same: 'That is the folder Overlay uses now. Pick a different folder.',
    inside: 'Pick a folder that is not inside the folder Overlay uses now.',
    contains: 'Pick a folder that does not contain the folder Overlay uses now.',
    cache: 'Pick a folder that is not the Overlay update download folder.',
    install: 'Pick a folder that is not the Overlay program folder.',
    root: 'Pick a folder, not a whole drive.',
    'not-dir': 'That path is a file. Pick a folder.',
    'not-empty': 'Pick an empty folder, or make a new folder.',
    'no-space': 'There is not enough free space on that drive.',
    write: 'Overlay cannot write to that folder. Pick another folder.',
    pending: 'A move is already waiting for a restart.',
    missing: 'The moved data folder was not found. Reconnect the drive and restart Overlay.',
    link: 'Overlay cannot move a linked file or folder in the data folder. Remove the link and try again.',
    dialog: 'The folder picker did not open. Try again.',
    desktop: 'Migration works in the installed desktop app only.',
  };

  function migrateErrorText(code) {
    const key = String(code == null ? '' : code);
    return MIGRATE_ERRORS[key] || 'Overlay could not move the data. It still uses the old folder.';
  }

  function migrateDateText(iso) {
    const time = Date.parse(String(iso || ''));
    if (!Number.isFinite(time)) return '';
    const d = new Date(time);
    return `${d.getFullYear()}-${OI.pad2(d.getMonth() + 1)}-${OI.pad2(d.getDate())}`;
  }

  function migrateStatusText(rawInfo, hasBridge) {
    if (!hasBridge) return 'Migration works in the installed desktop app only.';
    const loc = sanitizeRawStatus(rawInfo).dataLocation;
    if (loc.missingDir) return 'Overlay is using the default folder.';
    if (loc.migrated) {
      const when = migrateDateText(loc.movedAt);
      const back = loc.defaultDir ? ` Default folder: ${loc.defaultDir}.` : '';
      return `${when ? `Data is in a folder you chose. Last moved ${when}.` : 'Data is in a folder you chose.'}${back}`;
    }
    return loc.defaultDir ? 'Data is in the default folder.' : '';
  }

  function migrateMissingText(rawInfo) {
    const loc = sanitizeRawStatus(rawInfo).dataLocation;
    if (!loc.missingDir) return '';
    return `The moved data folder was not found: ${loc.missingDir}. Overlay is using the default folder. Reconnect the drive, then restart Overlay to use your moved data. Changes made now stay in the default folder.`;
  }

  function progressLine(info) {
    const s = info && typeof info === 'object' ? info : {};
    if (s.state !== 'downloading') return '';
    const parts = [`Downloading ${OI.clamp(Math.round(Number(s.percent) || 0), 0, 100)}%`];
    const speed = formatSpeed(s.speed);
    if (speed) parts.push(speed);
    if (s.total > 0 && s.transferred > 0 && s.transferred <= s.total * 1.05) {
      parts.push(`${formatBytes(Math.min(s.transferred, s.total))} of ${formatBytes(s.total)}`);
    }
    const eta = formatEta(s.etaSeconds);
    if (eta) parts.push(eta);
    return parts.join(' · ');
  }

  function footerChip(info) {
    const s = info && typeof info === 'object' ? info : {};
    const state = s.state || 'idle';
    const latest = s.latest || '';
    if (state === 'available') return { show: true, text: latest ? `Update ${latest} available` : 'Update available', kind: 'available' };
    if (state === 'downloaded') return { show: true, text: 'Update ready to install', kind: 'ready' };
    if (state === 'downloading') return { show: true, text: `Downloading ${OI.clamp(Math.round(Number(s.percent) || 0), 0, 100)}%`, kind: 'busy' };
    if (state === 'checking') return { show: true, text: 'Checking for updates…', kind: 'busy' };
    if (state === 'error') return { show: true, text: 'Update failed', kind: 'error' };
    if (state === 'latest') return { show: true, text: 'Up to date', kind: 'ok' };
    return { show: false, text: '', kind: '' };
  }

  function hubBadge(info, skippedVersion) {
    const s = info && typeof info === 'object' ? info : {};
    const latest = s.latest || '';
    if ((s.state === 'available' || s.state === 'downloaded') && (!skippedVersion || skippedVersion !== latest)) return 'New';
    return '';
  }

  function busyKinds(ctx) {
    const c = ctx && typeof ctx === 'object' ? ctx : {};
    const out = [];
    if (Number(c.runningTimers) > 0) out.push(Number(c.runningTimers) === 1 ? '1 timer is running' : `${Number(c.runningTimers)} timers are running`);
    if (c.alertActive) out.push('an alert is open');
    return out;
  }

  function holdHintText(ctx) {
    const kinds = busyKinds(ctx);
    return kinds.length ? `Check held while ${kinds.join(' and ')}. It runs by itself when they finish.` : '';
  }

  function autoRetryPlan(ctx) {
    const c = ctx && typeof ctx === 'object' ? ctx : {};
    if (c.autoRetry === false) return { retry: false, reason: 'off' };
    if (c.alreadyRetried) return { retry: false, reason: 'used' };
    if (c.state !== 'error') return { retry: false, reason: 'state' };
    if (!/could not check/i.test(String(c.statusText || ''))) return { retry: false, reason: 'not-check' };
    return { retry: true, delayMs: AUTO_RETRY_MS };
  }

  function installBlockMessage(ctx) {
    const c = ctx && typeof ctx === 'object' ? ctx : {};
    return c.alertActive ? 'RED ALERT is active. Restart Overlay after you dismiss it.' : '';
  }

  function skipReminder(skipWatch, skippedVersion, now) {
    const w = skipWatch && typeof skipWatch === 'object' ? skipWatch : {};
    const version = cleanText(skippedVersion, 32).replace(/^v/i, '');
    if (!version || w.version !== version || !Number.isFinite(Number(w.at))) return { due: false, days: 0, text: '' };
    const days = Math.floor(Math.max(0, (now === undefined ? Date.now() : Number(now)) - Number(w.at)) / 86400000);
    if (days < 7) return { due: false, days, text: '' };
    return { due: true, days, text: `You skipped Overlay ${version} ${days} days ago. It is still available.` };
  }

  function buildLine(build, current) {
    const b = build && typeof build === 'object' ? build : {};
    const parts = [];
    const version = b.version || current || '';
    if (version) parts.push(`Overlay ${version}`);
    if (b.electron) parts.push(`Electron ${b.electron}`);
    if (b.chrome) parts.push(`Chromium ${b.chrome}`);
    if (b.platform || b.arch) parts.push([b.platform, b.arch].filter(Boolean).join(' '));
    return parts.join(' · ') || '—';
  }

  function aboutLines(info, fallbackVersion) {
    const s = sanitizeRawStatus(info);
    const current = s.current || cleanText(fallbackVersion, 32).replace(/^v/i, '');
    return [
      ['Build', buildLine(s.build, current)],
      ['Channel', channelLabel(s.latest || current)],
      ['Data folder', s.dataDir || 'Desktop app only'],
    ];
  }

  function defaultPrefs() {
    return { version: 1, logFilter: 'all', quietInstall: false, autoRetry: true, autoCheck: true, autoCheckMinutes: AUTO_CHECK_DEFAULT_MINUTES, logClearedAt: 0, skipWatch: {}, skipToastAt: 0 };
  }

  function sanitizePrefs(raw) {
    const base = defaultPrefs();
    const s = raw && typeof raw === 'object' ? raw : {};
    base.logFilter = LOG_TYPES.includes(s.logFilter) ? s.logFilter : 'all';
    base.quietInstall = s.quietInstall === true;
    base.autoRetry = !(s.autoRetry === false || s.autoRetry === 0 || s.autoRetry === 'false' || s.autoRetry === '0');
    base.autoCheck = !(s.autoCheck === false || s.autoCheck === 0 || s.autoCheck === 'false' || s.autoCheck === '0');
    base.autoCheckMinutes = normalizeAutoCheckMinutes(s.autoCheckMinutes);
    base.logClearedAt = Math.max(0, Math.round(Number(s.logClearedAt) || 0));
    if (s.skipWatch && typeof s.skipWatch === 'object' && cleanText(s.skipWatch.version, 32) && Number.isFinite(Number(s.skipWatch.at))) {
      base.skipWatch = { version: cleanText(s.skipWatch.version, 32).replace(/^v/i, ''), at: Math.max(0, Math.round(Number(s.skipWatch.at))) };
    }
    base.skipToastAt = Math.max(0, Math.round(Number(s.skipToastAt) || 0));
    return base;
  }

  function prefsPack(prefs) {
    const p = sanitizePrefs(prefs);
    return JSON.stringify(
      {
        format: 'overlay-update-prefs',
        version: 1,
        prefs: { logFilter: p.logFilter, quietInstall: p.quietInstall, autoRetry: p.autoRetry, autoCheck: p.autoCheck, autoCheckMinutes: p.autoCheckMinutes },
      },
      null,
      2
    );
  }

  function parsePrefsPack(text) {
    let value = null;
    try {
      value = typeof text === 'string' ? JSON.parse(text) : text;
    } catch (err) {
      return { ok: false, error: 'This file is not JSON.' };
    }
    if (!value || typeof value !== 'object' || value.format !== 'overlay-update-prefs') {
      return { ok: false, error: 'This is not an Overlay update-settings file.' };
    }
    if (Number(value.version) !== 1) return { ok: false, error: 'This update-settings file uses a newer format.' };
    const src = value.prefs && typeof value.prefs === 'object' ? value.prefs : {};
    return {
      ok: true,
      prefs: {
        logFilter: LOG_TYPES.includes(src.logFilter) ? src.logFilter : 'all',
        quietInstall: src.quietInstall === true,
        autoRetry: src.autoRetry !== false,
        autoCheck: src.autoCheck !== false,
        autoCheckMinutes: normalizeAutoCheckMinutes(src.autoCheckMinutes),
      },
    };
  }

  function cleanVersionValue(value) {
    const text = String(value == null ? '' : value).trim().replace(/^v/i, '').slice(0, 24);
    return /^\d{1,4}(\.\d{1,4}){0,3}([-+][A-Za-z0-9.-]{1,16})?$/.test(text) ? text : '';
  }

  /* The Update host observer calls syncAll, which writes text, hidden flags
     and rows inside the observed host. Same-value attribute writes still
     queue a mutation, so a callback that stays connected would call itself
     again in a microtask loop and freeze the page. Disconnect during syncAll
     and re-observe after it, even when syncAll throws. */
  function watchUpdateHost(host, syncAll, Observer) {
    const Ctor = Observer || (typeof MutationObserver === 'function' ? MutationObserver : null);
    if (!host || !Ctor) return null;
    const options = { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['data-update-state', 'hidden'] };
    let observer = null;
    observer = new Ctor(() => {
      if (!observer) return;
      observer.disconnect();
      try {
        syncAll();
      } finally {
        if (observer) observer.observe(host, options);
      }
    });
    observer.observe(host, options);
    return observer;
  }

  Object.assign(U, {
    AUTO_RETRY_MS,
    WEEK_MS,
    LOG_TYPES,
    LOG_TYPE_LABELS,
    formatBytes,
    formatSpeed,
    formatEta,
    downloadNeedBytes,
    lowDiskWarning,
    AUTO_CHECK_INTERVALS,
    AUTO_CHECK_DEFAULT_MINUTES,
    AUTO_CHECK_MIN_MINUTES,
    AUTO_CHECK_MAX_MINUTES,
    normalizeAutoCheckMinutes,
    autoCheckIntervalText,
    autoCheckIntervalLabel,
    autoCheckHint,
    storageLocations,
    storageLocationsText,
    migrateErrorText,
    migrateDateText,
    migrateStatusText,
    migrateMissingText,
    releaseChannel,
    channelLabel,
    releaseAge,
    normalizeReleaseNotes,
    notesPreview,
    escNotes,
    compareVersions,
    whatChanged,
    logType,
    normalizeLogEntries,
    visibleLog,
    filterLog,
    logTimeText,
    logPlainText,
    logJson,
    sanitizeRawStatus,
    progressLine,
    footerChip,
    hubBadge,
    busyKinds,
    holdHintText,
    autoRetryPlan,
    installBlockMessage,
    skipReminder,
    buildLine,
    aboutLines,
    defaultPrefs,
    sanitizePrefs,
    prefsPack,
    parsePrefsPack,
    cleanVersionValue,
    watchUpdateHost,
  });
  window.OverlayIdeasUpdate = U;

  /* ---------- browser add-on ---------- */

  if (typeof document === 'undefined' || !document.getElementById) return;

  function $(id) {
    return document.getElementById(id);
  }
  function readStore(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (err) {
      return null;
    }
  }
  function writeStore(key, value) {
    try {
      if (value == null) window.localStorage.removeItem(key);
      else window.localStorage.setItem(key, value);
    } catch (err) {
      /* storage may be full */
    }
  }

  let prefs = sanitizePrefs(OI.read(PREFS_KEY, {}));
  let autoCheckCustom = !AUTO_CHECK_INTERVALS.includes(prefs.autoCheckMinutes);
  let lastLocationsKey = '';
  function savePrefs() {
    OI.write(PREFS_KEY, prefs);
  }

  let rawInfo = sanitizeRawStatus(null);
  let lastDomState = '';
  let pendingCheck = false;
  let installBusy = false;
  let migrateBusy = false;
  let migrateMoving = false;
  let migrateNotice = '';
  let migrateNoticeBad = false;
  let retry = { used: false, running: false, timer: 0, dueAt: 0 };
  let lastStatusFetch = 0;
  let tickCount = 0;

  function updateBridge() {
    const ov = window.overlay;
    return ov && ov.updates && typeof ov.updates.status === 'function' ? ov.updates : null;
  }
  function hasBridge() {
    return Boolean(updateBridge());
  }
  function runningTimers() {
    try {
      if (typeof state !== 'undefined' && state && Array.isArray(state.timers)) {
        const now = Date.now();
        return state.timers.filter((t) => t && t.running && Number(t.endsAt) > now).length;
      }
    } catch (err) {
      /* ignore */
    }
    return 0;
  }
  function alertActive() {
    try {
      if (typeof ringOpen !== 'undefined' && ringOpen) return true;
      if (typeof redPauseTimer !== 'undefined' && redPauseTimer) return true;
    } catch (err) {
      /* ignore */
    }
    return false;
  }
  function busyContext() {
    return { runningTimers: runningTimers(), alertActive: alertActive() };
  }
  function currentVersion() {
    if (rawInfo.current) return rawInfo.current;
    const fromWindow = cleanVersionValue(window.OVERLAY_VERSION || window.APP_VERSION || '');
    if (fromWindow) return fromWindow;
    const shown = ($('ovUpdateCurrent') && $('ovUpdateCurrent').textContent) || '';
    const fromFact = cleanVersionValue(shown);
    if (fromFact) return fromFact;
    const foot = document.querySelector('.ov-foot-left');
    const m = foot ? /v([0-9A-Za-z.+-]+)/.exec(foot.textContent || '') : null;
    return m ? m[1] : '';
  }
  function domState() {
    const group = $('ovUpdateGroup');
    const state = group && group.dataset ? group.dataset.updateState : '';
    return state || rawInfo.state || 'idle';
  }
  function statusText() {
    const line = $('ovUpdateStatus');
    return line ? line.textContent || '' : '';
  }
  function skippedVersion() {
    return cleanVersionValue(readStore(SKIP_KEY) || '');
  }
  function currentLogEntries() {
    let raw = [];
    try {
      raw = JSON.parse(readStore(LOG_KEY) || '[]');
    } catch (err) {
      raw = [];
    }
    return visibleLog(raw, prefs.logClearedAt);
  }
  function setText(id, text) {
    const el = $(id);
    if (el && el.textContent !== text) el.textContent = text;
  }
  function setHidden(id, hidden) {
    const el = $(id);
    if (el && el.hidden !== Boolean(hidden)) el.hidden = Boolean(hidden);
  }

  /* ---------- auto check and file locations ---------- */

  function pushAutoCheck() {
    const b = updateBridge();
    if (!b || typeof b.setAutoCheck !== 'function') return;
    try {
      const reply = b.setAutoCheck({ enabled: prefs.autoCheck, intervalMinutes: prefs.autoCheckMinutes });
      if (reply && typeof reply.catch === 'function') reply.catch(() => {});
    } catch (err) {
      /* the page may be outside the desktop app */
    }
  }

  function syncAutoCheckUi() {
    const bridge = hasBridge();
    const check = $('oi-update-autocheck');
    if (check && check.checked !== prefs.autoCheck) check.checked = prefs.autoCheck;
    const row = $('oi-update-every-row');
    if (row && row.hidden !== !prefs.autoCheck) row.hidden = !prefs.autoCheck;
    const isPreset = AUTO_CHECK_INTERVALS.includes(prefs.autoCheckMinutes);
    const showingCustom = autoCheckCustom || !isPreset;
    const every = $('oi-update-every');
    if (every) {
      const value = showingCustom ? 'custom' : String(prefs.autoCheckMinutes);
      if (every.value !== value) every.value = value;
    }
    const custom = $('oi-update-every-custom');
    const unit = $('oi-update-every-unit');
    if (custom) {
      if (custom.hidden !== !showingCustom) custom.hidden = !showingCustom;
      if (showingCustom && document.activeElement !== custom && custom.value !== String(prefs.autoCheckMinutes)) {
        custom.value = String(prefs.autoCheckMinutes);
      }
    }
    if (unit && unit.hidden !== !showingCustom) unit.hidden = !showingCustom;
    setText('oi-update-autocheck-hint', autoCheckHint(prefs.autoCheck, prefs.autoCheckMinutes, bridge));
  }

  function renderStorageLocations() {
    const list = $('oi-update-pathlist');
    if (!list) return;
    const bridge = hasBridge();
    const rows = storageLocations(rawInfo);
    const key = `${bridge ? '1' : '0'}|${JSON.stringify(rows)}`;
    if (key === lastLocationsKey) return;
    lastLocationsKey = key;
    list.textContent = '';
    rows.forEach((row) => {
      const item = OI.el('div', 'oi-update-path');
      item.append(OI.el('div', 'oi-update-path-label', row.labels.join(' · ')));
      const value = OI.el('div', 'oi-update-path-value', row.path);
      value.title = row.path;
      item.append(value);
      if (row.note) item.append(OI.el('div', 'oi-note oi-update-path-note', row.note));
      list.append(item);
    });
    const note = $('oi-update-paths-note');
    if (note) note.textContent = !bridge ? 'File locations show in the installed desktop app only.' : rows.length ? 'Items with a different path get their own row. Exports (backups, CSV/JSON, reminders, update settings) go to the folder you pick in the save dialog.' : '';
    const copyBtn = $('oi-update-copypaths');
    if (copyBtn) copyBtn.disabled = !rows.length;
  }

  function syncMigrateUi() {
    const bridged = hasBridge();
    const api = updateBridge();
    const loc = sanitizeRawStatus(rawInfo).dataLocation;
    const missing = Boolean(loc.missingDir);
    const canMigrate = Boolean(bridged && api && typeof api.migrate === 'function') && !missing;
    const locked = !canMigrate || migrateBusy || migrateMoving;
    const btn = $('oi-update-migrate-btn');
    if (btn && btn.disabled !== locked) btn.disabled = locked;
    const backBtn = $('oi-update-migrate-back');
    if (backBtn) {
      /* Write hidden only when it changes. A same-value hidden write still
         sends a mutation record to the observer below, so writing it on every
         sync would loop in microtasks and freeze the page. */
      setHidden('oi-update-migrate-back', !bridged || !loc.migrated || missing);
      if (backBtn.disabled !== locked) backBtn.disabled = locked;
    }
    const status = $('oi-update-migrate-status');
    if (status) {
      const text = migrateBusy ? 'Choose a folder for Overlay data…' : migrateStatusText(rawInfo, bridged);
      if (status.textContent !== text) status.textContent = text;
    }
    const warn = $('oi-update-migrate-warn');
    if (warn) {
      const missing = migrateNotice ? '' : migrateMissingText(rawInfo);
      const text = migrateNotice || missing;
      const bad = migrateNotice ? migrateNoticeBad : Boolean(missing);
      if (warn.textContent !== text) warn.textContent = text;
      if (warn.hidden !== !text) warn.hidden = !text;
      if (warn.classList.contains('oi-update-warn') !== bad) warn.classList.toggle('oi-update-warn', bad);
    }
  }

  function startMigrate(toDefault) {
    const b = updateBridge();
    if (!b || typeof b.migrate !== 'function') {
      OI.toast(migrateErrorText('desktop'), '');
      return;
    }
    const back = toDefault === true;
    const loc = sanitizeRawStatus(rawInfo).dataLocation;
    if (loc.missingDir && !back) return;
    if (migrateBusy || migrateMoving) return;
    migrateBusy = true;
    migrateNotice = '';
    migrateNoticeBad = false;
    syncMigrateUi();
    let reply = null;
    try {
      reply = back ? b.migrate({ toDefault: true }) : b.migrate();
    } catch (err) {
      reply = null;
    }
    Promise.resolve(reply)
      .then((res) => {
        migrateBusy = false;
        if (res && res.ok === true) {
          migrateMoving = true;
          const where = cleanText(res.target, 260) || (back ? 'the default folder' : 'the new folder');
          migrateNotice = `${back ? 'Moving data back to' : 'Moving data to'} ${where}. Overlay will restart now.`;
          migrateNoticeBad = false;
          OI.toast(back ? 'Overlay will restart and move the data back.' : 'Overlay will restart and move the data.', 'good');
          syncAll();
          return;
        }
        if (res && res.canceled) {
          syncAll();
          return;
        }
        migrateNotice = migrateErrorText(res && res.error ? res.error : 'failed');
        migrateNoticeBad = true;
        OI.toast(migrateNotice, 'bad');
        syncAll();
      })
      .catch(() => {
        migrateBusy = false;
        migrateNotice = migrateErrorText('failed');
        migrateNoticeBad = true;
        OI.toast(migrateNotice, 'bad');
        syncAll();
      });
  }

  function downloadFile(name, text, mime) {
    try {
      const blob = new Blob([text], { type: mime || 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      a.rel = 'noopener';
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        try {
          a.remove();
          URL.revokeObjectURL(url);
        } catch (err) {
          /* ignore */
        }
      }, 1000);
      return true;
    } catch (err) {
      return false;
    }
  }

  /* ---------- UI ---------- */

  function buildBox() {
    const group = $('ovUpdateGroup');
    if (!group || $('oi-update-box')) return;
    const intervalOptions = `${AUTO_CHECK_INTERVALS.map((m) => `<option value="${m}">${OI.esc(autoCheckIntervalLabel(m))}</option>`).join('')}<option value="custom">Custom…</option>`;
    const box = OI.html(`<div class="oi-box" id="oi-update-box">
      <div class="oi-title">Update details</div>
      <div class="oi-update-autocheck">
        <label class="oi-row" for="oi-update-autocheck"><input type="checkbox" id="oi-update-autocheck" /> <span>Auto Check for Updates?</span></label>
        <div class="oi-row oi-update-every" id="oi-update-every-row">
          <label class="oi-note" for="oi-update-every">Check every</label>
          <select class="oi-select" id="oi-update-every" aria-label="How often Overlay checks for updates">${intervalOptions}</select>
          <input class="oi-input oi-update-custom" id="oi-update-every-custom" type="number" min="15" max="10080" step="1" inputmode="numeric" aria-label="Minutes between automatic update checks" hidden />
          <span class="oi-note" id="oi-update-every-unit" hidden>minutes (15 to 10080)</span>
        </div>
        <p class="oi-note" id="oi-update-autocheck-hint"></p>
      </div>
      <div class="oi-kv"><span>Channel</span><span id="oi-update-channel">—</span></div>
      <div class="oi-kv"><span>Download size</span><span id="oi-update-size">—</span></div>
      <div class="oi-kv"><span>Release age</span><span id="oi-update-age">—</span></div>
      <div class="oi-kv"><span>Free disk space</span><span id="oi-update-free">—</span></div>
      <p class="oi-note oi-update-line" id="oi-update-progress" hidden></p>
      <p class="oi-note oi-update-warn" id="oi-update-diskwarn" hidden></p>
      <p class="oi-note oi-update-warn" id="oi-update-hold" hidden></p>
      <p class="oi-note oi-update-warn" id="oi-update-retry" hidden></p>
      <p class="oi-note oi-update-warn" id="oi-update-alertnote" hidden></p>
      <details class="oi-update-notes" id="oi-update-notes">
        <summary id="oi-update-notes-summary">Release notes</summary>
        <pre class="oi-update-notes-text" id="oi-update-notes-text"></pre>
      </details>
      <div class="oi-update-since">
        <div class="oi-title" id="oi-update-since-title">What changed since your version</div>
        <p class="oi-note" id="oi-update-since-gap"></p>
        <p class="oi-note" id="oi-update-since-text"></p>
      </div>
      <div class="oi-update-opts">
        <label class="oi-row" for="oi-update-quiet"><input type="checkbox" id="oi-update-quiet" /> <span>Quiet install (do not reopen Overlay after the update)</span></label>
        <label class="oi-row" for="oi-update-autoretry"><input type="checkbox" id="oi-update-autoretry" /> <span>Retry a failed check once after 30 s</span></label>
      </div>
      <div class="oi-row">
        <button class="oi-btn" id="oi-update-prefs-export" type="button">Export update settings</button>
        <button class="oi-btn" id="oi-update-prefs-import" type="button">Import update settings</button>
        <input type="file" id="oi-update-prefs-file" accept="application/json,.json" hidden />
      </div>
      <div class="oi-update-paths" id="oi-update-paths">
        <div class="oi-title">Where files are stored</div>
        <div class="oi-update-pathlist" id="oi-update-pathlist"></div>
        <p class="oi-note" id="oi-update-paths-note"></p>
        <div class="oi-row"><button class="oi-btn" id="oi-update-copypaths" type="button">Copy file locations</button></div>
      </div>
      <div class="oi-update-migrate" id="oi-update-migrate">
        <div class="oi-title">Migrate data</div>
        <p class="oi-note">Moves settings and app data, backups, note images, error log and update downloads to a folder you choose. Overlay restarts to finish the move. The Overlay program stays where it is.</p>
        <div class="oi-row">
          <button class="oi-btn" id="oi-update-migrate-btn" type="button">Migrate data…</button>
          <button class="oi-btn" id="oi-update-migrate-back" type="button" hidden>Move back to default folder</button>
        </div>
        <p class="oi-note" id="oi-update-migrate-status" role="status"></p>
        <p class="oi-note" id="oi-update-migrate-warn" hidden></p>
      </div>
      <details class="oi-update-notes" id="oi-update-aboutbox">
        <summary>About Overlay</summary>
        <div class="oi-kv"><span>Build</span><span id="oi-update-build">—</span></div>
        <div class="oi-kv"><span>Channel</span><span id="oi-update-aboutchannel">—</span></div>
        <div class="oi-kv"><span>Data folder</span><span id="oi-update-datadir">—</span></div>
        <div class="oi-row"><button class="oi-btn" id="oi-update-copyabout" type="button">Copy about details</button></div>
      </details>
      <div class="oi-box oi-update-skiprem" id="oi-update-skiprem" hidden>
        <p class="oi-note" id="oi-update-skiprem-text"></p>
        <div class="oi-row"><button class="oi-btn" id="oi-update-skiprem-btn" type="button">Unskip this version</button></div>
      </div>
    </div>`);
    group.appendChild(box);
    wireBox();
  }

  function wireBox() {
    const autoCheck = $('oi-update-autocheck');
    if (autoCheck) {
      autoCheck.checked = prefs.autoCheck;
      autoCheck.addEventListener('change', () => {
        prefs.autoCheck = autoCheck.checked;
        savePrefs();
        pushAutoCheck();
        syncAutoCheckUi();
        syncDetails();
        OI.toast(prefs.autoCheck ? `Auto check on. Overlay checks GitHub every ${autoCheckIntervalText(prefs.autoCheckMinutes)}.` : 'Auto check off. Overlay checks GitHub only when you press Check for updates.', '');
      });
    }
    const every = $('oi-update-every');
    if (every) {
      every.addEventListener('change', () => {
        if (every.value === 'custom') {
          autoCheckCustom = true;
          syncAutoCheckUi();
          const customInput = $('oi-update-every-custom');
          if (customInput) customInput.focus();
          return;
        }
        autoCheckCustom = false;
        const minutes = normalizeAutoCheckMinutes(every.value);
        if (minutes !== prefs.autoCheckMinutes) {
          prefs.autoCheckMinutes = minutes;
          savePrefs();
          pushAutoCheck();
          OI.toast(`Auto check every ${autoCheckIntervalText(minutes)}.`, 'good');
        }
        syncAutoCheckUi();
        syncDetails();
      });
    }
    const customInput = $('oi-update-every-custom');
    if (customInput) {
      const commitCustom = () => {
        const n = Math.round(Number(String(customInput.value || '').trim()));
        const minutes = Number.isFinite(n) && n > 0 ? normalizeAutoCheckMinutes(n) : prefs.autoCheckMinutes;
        customInput.value = String(minutes);
        if (minutes !== prefs.autoCheckMinutes) {
          prefs.autoCheckMinutes = minutes;
          savePrefs();
          pushAutoCheck();
          OI.toast(`Auto check every ${autoCheckIntervalText(minutes)}.`, 'good');
        }
        syncAutoCheckUi();
        syncDetails();
      };
      customInput.addEventListener('change', commitCustom);
      customInput.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          commitCustom();
        }
      });
    }
    const copyPaths = $('oi-update-copypaths');
    if (copyPaths) {
      copyPaths.addEventListener('click', () => {
        const text = storageLocationsText(rawInfo);
        if (!text) {
          OI.toast(hasBridge() ? 'File locations are not ready yet.' : 'File locations show in the installed desktop app only.', '');
          return;
        }
        OI.copy(text).then((ok) => OI.toast(ok ? 'File locations copied.' : 'Could not copy the file locations.', ok ? 'good' : 'bad'));
      });
    }
    const migrateBtn = $('oi-update-migrate-btn');
    if (migrateBtn) migrateBtn.addEventListener('click', () => startMigrate(false));
    const migrateBackBtn = $('oi-update-migrate-back');
    if (migrateBackBtn) migrateBackBtn.addEventListener('click', () => startMigrate(true));
    const quiet = $('oi-update-quiet');
    if (quiet) {
      quiet.checked = prefs.quietInstall;
      quiet.addEventListener('change', () => {
        prefs.quietInstall = quiet.checked;
        savePrefs();
        OI.toast(prefs.quietInstall ? 'Quiet install on. Overlay will stay closed after the update.' : 'Quiet install off. Overlay reopens after the update.', '');
      });
    }
    const auto = $('oi-update-autoretry');
    if (auto) {
      auto.checked = prefs.autoRetry;
      auto.addEventListener('change', () => {
        prefs.autoRetry = auto.checked;
        savePrefs();
        if (!prefs.autoRetry) clearRetry();
        OI.toast(prefs.autoRetry ? 'Auto-retry on.' : 'Auto-retry off.', '');
        syncDetails();
      });
    }
    const exportBtn = $('oi-update-prefs-export');
    if (exportBtn) {
      exportBtn.addEventListener('click', () => {
        const text = prefsPack(prefs);
        if (downloadFile('overlay-update-prefs.json', text, 'application/json')) OI.toast('Exported overlay-update-prefs.json.', 'good');
        else OI.copy(text).then((ok) => OI.toast(ok ? 'Update settings copied as text.' : 'Could not export update settings.', ok ? 'good' : 'bad'));
      });
    }
    const importBtn = $('oi-update-prefs-import');
    const fileInput = $('oi-update-prefs-file');
    if (importBtn && fileInput) {
      importBtn.addEventListener('click', () => fileInput.click());
      fileInput.addEventListener('change', () => {
        const file = fileInput.files && fileInput.files[0];
        if (!file) return;
        if (file.size > 64 * 1024) {
          fileInput.value = '';
          OI.toast('That file is too large for update settings.', 'bad');
          return;
        }
        const reader = new FileReader();
        reader.onload = () => {
          const parsed = parsePrefsPack(String(reader.result || ''));
          fileInput.value = '';
          if (!parsed.ok) {
            OI.toast(parsed.error, 'bad');
            return;
          }
          prefs = sanitizePrefs({ ...prefs, ...parsed.prefs, skipWatch: prefs.skipWatch, skipToastAt: prefs.skipToastAt, logClearedAt: prefs.logClearedAt });
          autoCheckCustom = !AUTO_CHECK_INTERVALS.includes(prefs.autoCheckMinutes);
          savePrefs();
          clearRetry();
          pushAutoCheck();
          syncAll();
          OI.toast('Update settings restored.', 'good');
        };
        reader.onerror = () => {
          fileInput.value = '';
          OI.toast('Could not read that file.', 'bad');
        };
        reader.readAsText(file);
      });
    }
    const copyAbout = $('oi-update-copyabout');
    if (copyAbout) {
      copyAbout.addEventListener('click', () => {
        const text = aboutLines(rawInfo, currentVersion())
          .map(([label, value]) => `${label}: ${value}`)
          .join('\n');
        OI.copy(text).then((ok) => OI.toast(ok ? 'About details copied.' : 'Could not copy about details.', ok ? 'good' : 'bad'));
      });
    }
    const unskipBtn = $('oi-update-skiprem-btn');
    if (unskipBtn) unskipBtn.addEventListener('click', unskipFromReminder);
  }

  function buildLogBar() {
    const logGroup = $('ovUpdateLogGroup');
    const list = $('ovUpdateLog');
    if (!logGroup || !list || $('oi-update-logbar')) return;
    const options = LOG_TYPES.map((type) => `<option value="${type}">${OI.esc(LOG_TYPE_LABELS[type])}</option>`).join('');
    const bar = OI.html(`<div class="oi-row oi-update-logbar" id="oi-update-logbar">
      <label class="oi-note" for="oi-update-logfilter">Show</label>
      <select class="oi-select" id="oi-update-logfilter" aria-label="Filter the update log by type">${options}</select>
      <button class="oi-btn" id="oi-update-logcopy" type="button">Copy log</button>
      <button class="oi-btn" id="oi-update-logexport" type="button">Export JSON</button>
      <button class="oi-btn danger" id="oi-update-logclear" type="button">Clear log</button>
      <span class="oi-note" id="oi-update-logcount" role="status"></span>
    </div>`);
    list.insertAdjacentElement('afterend', bar);
    const sel = $('oi-update-logfilter');
    if (sel) {
      sel.value = prefs.logFilter;
      sel.addEventListener('change', () => {
        prefs.logFilter = LOG_TYPES.includes(sel.value) ? sel.value : 'all';
        savePrefs();
        applyLogView();
      });
    }
    const copyBtn = $('oi-update-logcopy');
    if (copyBtn) {
      copyBtn.addEventListener('click', async () => {
        const entries = currentLogEntries();
        if (!entries.length) {
          OI.toast('The update log is empty.', '');
          return;
        }
        const ok = await OI.copy(logPlainText(entries));
        OI.toast(ok ? 'Update log copied.' : 'Could not copy the update log.', ok ? 'good' : 'bad');
      });
    }
    const exportBtn = $('oi-update-logexport');
    if (exportBtn) {
      exportBtn.addEventListener('click', () => {
        const entries = currentLogEntries();
        if (!entries.length) {
          OI.toast('The update log is empty.', '');
          return;
        }
        const text = logJson(entries, { current: currentVersion() });
        const name = `overlay-update-log-${OI.dayKey(new Date())}.json`;
        if (downloadFile(name, text, 'application/json')) OI.toast(`Exported ${name}.`, 'good');
        else OI.copy(text).then((ok) => OI.toast(ok ? 'Update log copied instead.' : 'Could not export the update log.', ok ? 'good' : 'bad'));
      });
    }
    const clearBtn = $('oi-update-logclear');
    if (clearBtn) clearBtn.addEventListener('click', clearLog);
  }

  function ensureBadges() {
    const card = document.querySelector('.hub-card[data-tab="update"]');
    if (card && !$('oi-update-hubbadge')) {
      const badge = OI.el('span', 'oi-update-hubbadge');
      badge.id = 'oi-update-hubbadge';
      badge.hidden = true;
      const name = card.querySelector('.hub-name');
      if (name) name.append(' ', badge);
      else card.append(badge);
    }
    const foot = $('ovFooter');
    if (foot && !$('oi-update-footchip')) {
      const chip = OI.el('button', 'oi-update-footchip');
      chip.id = 'oi-update-footchip';
      chip.type = 'button';
      chip.hidden = true;
      chip.title = 'Open the Update panel';
      chip.addEventListener('click', () => {
        if (window.OverlayOverhaulUI && typeof window.OverlayOverhaulUI.openUpdatePanel === 'function') window.OverlayOverhaulUI.openUpdatePanel();
      });
      const copy = foot.querySelector('button');
      if (copy) foot.insertBefore(chip, copy);
      else foot.append(chip);
    }
  }

  /* ---------- log view and clearing ---------- */

  function applyLogView() {
    const list = $('ovUpdateLog');
    if (!list) return;
    const type = prefs.logFilter;
    const rows = Array.from(list.querySelectorAll('li.ov-update-log-row'));
    let visible = 0;
    rows.forEach((li) => {
      const textEl = li.querySelector('.ov-update-log-text');
      const timeEl = li.querySelector('time');
      const text = textEl ? textEl.textContent || '' : li.textContent || '';
      const at = timeEl && timeEl.dateTime ? Date.parse(timeEl.dateTime) : 0;
      const kind = logType(text);
      if (li.dataset.oiLogType !== kind) li.dataset.oiLogType = kind;
      const cleared = Boolean(prefs.logClearedAt && at && at <= prefs.logClearedAt);
      const match = type === 'all' || kind === type;
      const hide = cleared || !match;
      if (li.hidden !== hide) li.hidden = hide;
      if (!hide) visible += 1;
    });
    let empty = list.querySelector('li.oi-update-logempty');
    const needEmpty = rows.length > 0 && visible === 0;
    if (needEmpty && !empty) {
      empty = OI.el('li', 'tool-empty oi-update-logempty', prefs.logClearedAt && type === 'all' ? 'No update log entries.' : 'No update log entries of this type.');
      list.append(empty);
    } else if (!needEmpty && empty) {
      empty.remove();
    }
    setText('oi-update-logcount', rows.length ? `${visible} of ${rows.length} shown` : '');
  }

  function pruneLogStorage() {
    if (!prefs.logClearedAt) return;
    let raw = null;
    try {
      raw = JSON.parse(readStore(LOG_KEY) || '[]');
    } catch (err) {
      raw = null;
    }
    if (!Array.isArray(raw)) return;
    const kept = raw.filter((e) => e && Number(e.at) > prefs.logClearedAt);
    if (kept.length !== raw.length) writeStore(LOG_KEY, JSON.stringify(kept));
  }

  function appendLocalLog(text) {
    let raw = [];
    try {
      raw = JSON.parse(readStore(LOG_KEY) || '[]');
    } catch (err) {
      raw = [];
    }
    const entries = normalizeLogEntries(Array.isArray(raw) ? raw : []);
    entries.unshift({ at: Date.now(), text: cleanText(text, 160) });
    writeStore(LOG_KEY, JSON.stringify(entries.slice(0, 40)));
  }

  function clearLog() {
    prefs.logClearedAt = Date.now();
    savePrefs();
    writeStore(LOG_KEY, '[]');
    OI.toast('Update log cleared.', 'good');
    applyLogView();
    syncDetails();
  }

  /* ---------- details ---------- */

  function updateSkipReminder() {
    const skipped = skippedVersion();
    const watch = prefs.skipWatch;
    if (!skipped) {
      if (watch && watch.version) {
        prefs.skipWatch = {};
        savePrefs();
      }
    } else if (!watch || watch.version !== skipped) {
      prefs.skipWatch = { version: skipped, at: Date.now() };
      savePrefs();
    }
    const info = skipReminder(prefs.skipWatch, skipped, Date.now());
    setHidden('oi-update-skiprem', !info.due);
    setText('oi-update-skiprem-text', info.text);
    if (info.due && Date.now() - prefs.skipToastAt > WEEK_MS) {
      prefs.skipToastAt = Date.now();
      savePrefs();
      OI.toast(info.text, '');
    }
  }

  function unskipFromReminder() {
    const skipped = skippedVersion();
    writeStore(SKIP_KEY, null);
    prefs.skipWatch = {};
    prefs.skipToastAt = 0;
    savePrefs();
    const unskip = $('ovUpdateUnskip');
    if (unskip) {
      /* The app's own Unskip handler clears its skip UI and shows the notice again. */
      unskip.click();
    } else {
      fetchStatus();
    }
    OI.toast(skipped ? `Version ${skipped} is no longer skipped.` : 'Nothing is skipped.', 'good');
    syncAll();
  }

  function syncDetails() {
    const state = domState();
    const info = rawInfo;
    const current = currentVersion();
    const bridge = hasBridge();
    const latest = info.latest;

    setText('oi-update-channel', channelLabel(latest || current));
    setText('oi-update-size', !bridge ? '—' : info.size > 0 ? formatBytes(info.size) : 'Not listed in the update feed');
    const age = releaseAge(info.releaseDate, Date.now());
    setText('oi-update-age', !bridge ? '—' : age || 'Not listed in the update feed');
    setText('oi-update-free', info.freeBytes ? formatBytes(info.freeBytes) : '—');

    const progress = progressLine({ ...info, state });
    setText('oi-update-progress', progress);
    setHidden('oi-update-progress', !progress);

    const diskWarn = lowDiskWarning(info.freeBytes, info.size);
    setText('oi-update-diskwarn', diskWarn);
    setHidden('oi-update-diskwarn', !diskWarn);

    const holdText = pendingCheck ? holdHintText(busyContext()) || 'Held update check starts now.' : '';
    setText('oi-update-hold', holdText);
    setHidden('oi-update-hold', !holdText);

    let retryText = '';
    if (retry.timer && retry.dueAt) retryText = `Check failed. Retrying once in ${Math.max(1, Math.ceil((retry.dueAt - Date.now()) / 1000))} s…`;
    else if (retry.running) retryText = 'Retrying the update check now…';
    else if (retry.used && state === 'error' && /could not check/i.test(statusText())) retryText = 'Retried once and it still failed. Press Check for updates to try again later.';
    setText('oi-update-retry', retryText);
    setHidden('oi-update-retry', !retryText);

    const blocked = state === 'downloaded' ? installBlockMessage(busyContext()) : '';
    setText('oi-update-alertnote', blocked);
    setHidden('oi-update-alertnote', !blocked);

    const notes = bridge ? normalizeReleaseNotes(info.releaseNotes) : '';
    const summary = $('oi-update-notes-summary');
    if (summary) {
      const preview = notesPreview(notes, 80);
      const wanted = !bridge ? 'Release notes' : preview ? `Release notes: ${preview}` : 'Release notes (none in this update feed)';
      if (summary.textContent !== wanted) summary.textContent = wanted;
    }
    setText('oi-update-notes-text', !bridge ? 'Updates work in the installed desktop app only.' : notes || 'This update feed has no release notes.');

    const changed = bridge ? whatChanged(current, latest || (state === 'latest' ? current : ''), notes) : { visible: false, title: 'What changed since your version', gap: '', preview: '' };
    setText('oi-update-since-title', changed.title || 'What changed since your version');
    setText('oi-update-since-gap', changed.gap || '');
    setText('oi-update-since-text', changed.preview || '');
    setHidden('oi-update-since-gap', !changed.gap);
    setHidden('oi-update-since-text', !changed.preview);

    const about = aboutLines(info, current);
    setText('oi-update-build', about[0][1]);
    setText('oi-update-aboutchannel', about[1][1]);
    setText('oi-update-datadir', about[2][1]);
    const dirEl = $('oi-update-datadir');
    if (dirEl && dirEl.title !== about[2][1]) dirEl.title = about[2][1];

    const quiet = $('oi-update-quiet');
    if (quiet && quiet.checked !== prefs.quietInstall) quiet.checked = prefs.quietInstall;
    const auto = $('oi-update-autoretry');
    if (auto && auto.checked !== prefs.autoRetry) auto.checked = prefs.autoRetry;
    syncAutoCheckUi();
    renderStorageLocations();
    syncMigrateUi();

    updateSkipReminder();
  }

  /* ---------- status feed ---------- */

  function fetchStatus() {
    const b = updateBridge();
    if (!b) return;
    lastStatusFetch = Date.now();
    const apply = (reply) => {
      const status = reply && reply.status ? reply.status : reply && reply.state ? reply : null;
      if (status) {
        rawInfo = sanitizeRawStatus(status);
        syncAll();
      }
    };
    try {
      const reply = b.status();
      if (reply && typeof reply.then === 'function') reply.then(apply).catch(() => {});
      else apply(reply);
    } catch (err) {
      /* the page may be outside the desktop app */
    }
  }

  function bindBridge() {
    const b = updateBridge();
    if (!b) return;
    if (typeof b.onStatus === 'function') {
      try {
        b.onStatus((status) => {
          rawInfo = sanitizeRawStatus(status);
          syncAll();
        });
      } catch (err) {
        /* ignore */
      }
    }
    fetchStatus();
    pushAutoCheck();
  }

  /* ---------- checks: hold and auto-retry ---------- */

  function clearRetry() {
    retry.timer = 0;
    retry.dueAt = 0;
  }

  function scheduleRetryCheck() {
    if (retry.timer) return;
    retry.timer = 1;
    retry.dueAt = Date.now() + AUTO_RETRY_MS;
    syncDetails();
  }

  function fireRetryIfDue() {
    if (!retry.timer || !retry.dueAt) return;
    if (Date.now() < retry.dueAt) return;
    if (busyKinds(busyContext()).length) {
      retry.dueAt = Date.now() + 2000;
      return;
    }
    retry.timer = 0;
    retry.dueAt = 0;
    retry.used = true;
    retry.running = true;
    const b = updateBridge();
    if (!b) {
      retry.running = false;
      return;
    }
    try {
      const reply = b.check();
      if (reply && typeof reply.catch === 'function') reply.catch(() => {});
    } catch (err) {
      /* main owns the error status */
    }
    syncDetails();
  }

  function onDomState(next) {
    const prev = lastDomState;
    lastDomState = next;
    if (!next) return;
    if (next === 'error') {
      if (prev !== 'error') {
        const plan = autoRetryPlan({ autoRetry: prefs.autoRetry, alreadyRetried: retry.used, state: 'error', statusText: statusText() });
        if (plan.retry) scheduleRetryCheck();
        else clearRetry();
      }
    } else if (next === 'checking') {
      clearRetry();
      if (retry.running) retry.running = false;
    } else if (next === 'available' || next === 'latest' || next === 'downloaded') {
      clearRetry();
      retry.running = false;
      retry.used = false;
    } else if (next === 'disabled' || next === 'idle') {
      clearRetry();
      retry.running = false;
    }
  }

  function installQuiet() {
    const b = updateBridge();
    if (!b || typeof b.install !== 'function') {
      OI.toast('Updates work in the installed desktop app only.', 'bad');
      return;
    }
    if (installBusy) return;
    installBusy = true;
    let reply = null;
    try {
      reply = b.install({ quiet: true });
    } catch (err) {
      reply = null;
    }
    Promise.resolve(reply)
      .then((res) => {
        installBusy = false;
        if (res && res.status && res.status.state) rawInfo = sanitizeRawStatus(res.status);
        if (res && res.ok === false) {
          OI.toast('The update did not work. Try again later.', 'bad');
        } else {
          OI.toast('Install started. Overlay will close. Reopen it from the Start menu if it does not come back.', 'good');
          appendLocalLog(`Installing ${rawInfo.latest || 'the update'} quietly. Overlay will not reopen.`);
        }
        syncAll();
      })
      .catch(() => {
        installBusy = false;
        OI.toast('The update did not work. Try again later.', 'bad');
      });
  }

  /* Click capture runs before the app's own button handlers. */
  function onClickCapture(event) {
    const target = event.target && event.target.closest ? event.target.closest('#ovUpdateCheck, #ovUpdateDownload, #ovUpdateInstall, #ovUpdateNoticeGo') : null;
    if (!target) return;
    const b = updateBridge();
    if (!b) return;
    const id = target.id;
    const state = domState();
    let action = '';
    if (id === 'ovUpdateCheck') action = 'check';
    else if (id === 'ovUpdateDownload') action = 'download';
    else if (id === 'ovUpdateInstall') action = 'install';
    else if (id === 'ovUpdateNoticeGo') action = state === 'downloaded' ? 'install' : state === 'available' ? 'download' : '';
    if (!action) return;

    if (action === 'check') {
      retry.used = false;
      retry.running = false;
      clearRetry();
      if (pendingCheck) {
        pendingCheck = false;
        event.preventDefault();
        event.stopPropagation();
        OI.toast('Held update check cancelled.', '');
        syncDetails();
        return;
      }
      if (busyKinds(busyContext()).length) {
        pendingCheck = true;
        event.preventDefault();
        event.stopPropagation();
        OI.toast('Update check held while a timer or alert is active.', '');
        syncDetails();
        return;
      }
      return;
    }

    if (action === 'download') {
      const warn = lowDiskWarning(rawInfo.freeBytes, rawInfo.size);
      if (warn) {
        const ok = typeof window.confirm === 'function' ? window.confirm(`${warn} Download anyway?`) : true;
        if (!ok) {
          event.preventDefault();
          event.stopPropagation();
          OI.toast('Download cancelled. Free some disk space and try again.', 'bad');
          return;
        }
      }
      return;
    }

    if (action === 'install') {
      const block = installBlockMessage(busyContext());
      if (block) {
        event.preventDefault();
        event.stopPropagation();
        OI.toast(block, 'bad');
        return;
      }
      if (prefs.quietInstall) {
        event.preventDefault();
        event.stopPropagation();
        installQuiet();
      }
    }
  }

  /* ---------- tick and sync ---------- */

  function tick() {
    tickCount += 1;
    if (document.body) {
      const active = alertActive();
      if (document.body.classList.contains('oi-update-alerting') !== active) document.body.classList.toggle('oi-update-alerting', active);
    }
    if (pendingCheck && !busyKinds(busyContext()).length) {
      pendingCheck = false;
      const b = updateBridge();
      if (b) {
        try {
          const reply = b.check();
          if (reply && typeof reply.catch === 'function') reply.catch(() => {});
        } catch (err) {
          /* main owns the error status */
        }
      }
    }
    fireRetryIfDue();

    const badge = $('oi-update-hubbadge');
    if (badge) {
      const text = hubBadge(rawInfo, skippedVersion());
      if (badge.textContent !== text) badge.textContent = text;
      if (badge.hidden !== !text) badge.hidden = !text;
    }
    const chip = $('oi-update-footchip');
    if (chip) {
      const c = footerChip({ ...rawInfo, state: domState() });
      if (chip.textContent !== c.text) chip.textContent = c.text;
      if (chip.hidden !== !c.show) chip.hidden = !c.show;
      if (chip.dataset.kind !== c.kind) chip.dataset.kind = c.kind;
    }
    if (updateBridge() && Date.now() - lastStatusFetch > 15000) fetchStatus();
    if (tickCount % 5 === 0) pruneLogStorage();
    syncDetails();
    applyLogView();
  }

  function syncAll() {
    buildBox();
    buildLogBar();
    ensureBadges();
    const next = domState();
    if (next !== lastDomState) onDomState(next);
    tick();
  }

  function init() {
    if (!document.body) return;
    buildBox();
    buildLogBar();
    ensureBadges();
    bindBridge();
    document.addEventListener('click', onClickCapture, true);
    const host = $('ovUpdateHost') || $('panel-update');
    if (host && typeof MutationObserver === 'function') watchUpdateHost(host, syncAll);
    const panel = $('panel-update');
    if (panel && typeof MutationObserver === 'function') {
      const po = new MutationObserver(() => {
        if (!panel.hidden) {
          fetchStatus();
          syncAll();
        }
      });
      po.observe(panel, { attributes: true, attributeFilter: ['hidden'] });
    }
    lastDomState = domState();
    syncAll();
    setInterval(tick, 1000);
  }

  OI.ready(init);
})();
