'use strict';

/* GitHub release updates for the installed app.

   electron-updater is loaded late. A source run, a test and the portable exe
   never load it. The main process owns the download. The page asks for status
   and presses Check, Download or Restart. */

const fs = require('fs');
const os = require('os');

const STATUS_CHANNEL = 'overlay:update-status';
const STARTUP_CHECK_MS = 12000;
const PROGRESS_GAP_MS = 250;
const RELEASE_NOTE_LIMIT = 4000;
const DISK_CACHE_MS = 10000;

function cleanVersion(value) {
  const text = String(value == null ? '' : value).trim();
  return /^[0-9A-Za-z][0-9A-Za-z.+-]{0,31}$/.test(text) ? text : '';
}

function cleanMessage(value) {
  return String(value == null ? '' : value)
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180);
}

function cleanIsoDate(value) {
  const text = String(value == null ? '' : value).trim();
  if (!text) return '';
  const time = Date.parse(text);
  return Number.isFinite(time) ? new Date(time).toISOString() : '';
}

/* Release notes come as a string or a list of { version, note }. Send plain text only. */
function plainReleaseNotes(raw) {
  const pick = (item) => {
    if (typeof item === 'string') return item;
    if (item && typeof item === 'object' && typeof item.note === 'string') return item.note;
    return '';
  };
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
    .slice(0, RELEASE_NOTE_LIMIT);
}

function releaseFileSize(release) {
  const files = release && Array.isArray(release.files) ? release.files : [];
  let best = 0;
  files.forEach((file) => {
    const size = Number(file && file.size);
    if (Number.isFinite(size) && size > best) best = size;
  });
  return best > 0 ? Math.round(best) : 0;
}

function releaseChannel(version) {
  return /-[0-9A-Za-z]/.test(String(version || '')) ? 'pre' : 'stable';
}

function diskSpace(dir) {
  try {
    if (!dir || typeof fs.statfsSync !== 'function') return null;
    const stat = fs.statfsSync(dir);
    const free = Number(stat.bavail) * Number(stat.bsize);
    return Number.isFinite(free) && free > 0 ? Math.round(free) : null;
  } catch (err) {
    return null;
  }
}

function loadElectronUpdater() {
  try {
    const mod = require('electron-updater');
    return mod && mod.autoUpdater ? mod.autoUpdater : null;
  } catch (err) {
    return null;
  }
}

function createUpdater(options) {
  const opts = options && typeof options === 'object' ? options : {};
  const app = opts.app || null;
  const isPackaged = typeof opts.isPackaged === 'function' ? opts.isPackaged : () => Boolean(app && app.isPackaged);
  const isPortable = typeof opts.portable === 'function' ? opts.portable : () => false;
  const send = typeof opts.send === 'function' ? opts.send : () => {};
  const log = typeof opts.log === 'function' ? opts.log : () => {};
  const load = typeof opts.loadAutoUpdater === 'function' ? opts.loadAutoUpdater : loadElectronUpdater;
  const current = cleanVersion(app && typeof app.getVersion === 'function' ? app.getVersion() : '') || '0.0.0';

  let dataDir = '';
  try {
    if (app && typeof app.getPath === 'function') dataDir = String(app.getPath('userData') || '').slice(0, 260);
  } catch (err) {
    dataDir = '';
  }
  let diskCache = { at: 0, freeBytes: null };
  function freeBytesNow() {
    if (diskCache.freeBytes != null && Date.now() - diskCache.at < DISK_CACHE_MS) return diskCache.freeBytes;
    let free = diskSpace(dataDir);
    if (free == null) {
      try {
        free = diskSpace(os.tmpdir());
      } catch (err) {
        free = null;
      }
    }
    diskCache = { at: Date.now(), freeBytes: free };
    return free;
  }

  let updater = null;
  let wired = false;
  let startupTimer = null;
  let lastProgressAt = 0;
  let installRequested = false;
  const info = {
    state: 'idle',
    current,
    latest: '',
    percent: 0,
    message: '',
    size: 0,
    total: 0,
    transferred: 0,
    speed: 0,
    etaSeconds: 0,
    releaseDate: '',
    releaseNotes: '',
    channel: '',
  };

  /* Why updates cannot run here: '' means they can. */
  function gate() {
    if (!isPackaged()) return 'dev';
    if (isPortable()) return 'portable';
    return '';
  }

  function snapshot() {
    return {
      state: info.state,
      current: info.current,
      latest: info.latest,
      percent: info.percent,
      message: info.message,
      size: info.size,
      total: info.total,
      transferred: info.transferred,
      speed: info.speed,
      etaSeconds: info.etaSeconds,
      releaseDate: info.releaseDate,
      releaseNotes: info.releaseNotes,
      channel: info.channel || releaseChannel(info.latest || info.current),
      dataDir,
      freeBytes: info.state === 'disabled' ? null : freeBytesNow(),
      build: {
        version: info.current,
        electron: (process.versions && process.versions.electron) || '',
        chrome: (process.versions && process.versions.chrome) || '',
        platform: process.platform || '',
        arch: process.arch || '',
      },
    };
  }

  function publish() {
    const data = snapshot();
    try {
      send(data);
    } catch (err) {
      /* the page may be closed */
    }
    return data;
  }

  function setState(state, extra) {
    info.state = state;
    if (extra && typeof extra === 'object') {
      if (extra.latest !== undefined) info.latest = cleanVersion(extra.latest);
      if (extra.percent !== undefined) info.percent = Math.max(0, Math.min(100, Math.round(Number(extra.percent) || 0)));
      if (extra.message !== undefined) info.message = cleanMessage(extra.message);
    }
    return publish();
  }

  function disable(reason, quiet) {
    info.state = 'disabled';
    info.latest = '';
    info.percent = 0;
    info.message = reason;
    return quiet ? snapshot() : publish();
  }

  function recordError(where, err) {
    const message = cleanMessage(err && err.message ? err.message : err) || 'Update error';
    try {
      log({ where, message });
    } catch (logErr) {
      /* logging must never stop an update */
    }
  }

  function wire(instance) {
    if (wired) return;
    wired = true;
    instance.autoDownload = false;
    instance.autoInstallOnAppQuit = true;
    instance.allowPrerelease = false;
    instance.on('checking-for-update', () => {
      if (installRequested) return;
      setState('checking', { percent: 0, message: '' });
    });
    instance.on('update-available', (release) => {
      if (installRequested) return;
      lastProgressAt = 0;
      const r = release && typeof release === 'object' ? release : {};
      const version = cleanVersion(r.version);
      info.size = releaseFileSize(r);
      info.total = info.size;
      info.transferred = 0;
      info.speed = 0;
      info.etaSeconds = 0;
      info.releaseDate = cleanIsoDate(r.releaseDate);
      info.releaseNotes = plainReleaseNotes(r.releaseNotes);
      info.channel = releaseChannel(version || info.current);
      setState('available', { latest: version, percent: 0, message: '' });
    });
    instance.on('update-not-available', (release) => {
      if (installRequested) return;
      const version = cleanVersion(release && release.version) || info.current;
      info.size = 0;
      info.total = 0;
      info.transferred = 0;
      info.speed = 0;
      info.etaSeconds = 0;
      info.releaseDate = '';
      info.releaseNotes = '';
      info.channel = releaseChannel(version);
      setState('latest', { latest: version, percent: 0, message: '' });
    });
    instance.on('download-progress', (progress) => {
      if (installRequested) return;
      info.state = 'downloading';
      info.percent = Math.max(0, Math.min(100, Math.round(Number(progress && progress.percent) || 0)));
      info.speed = Math.max(0, Math.round(Number(progress && progress.bytesPerSecond) || 0));
      info.total = Math.max(0, Math.round(Number(progress && progress.total) || 0)) || info.total;
      info.transferred = Math.max(0, Math.round(Number(progress && progress.transferred) || 0));
      if (info.size <= 0 && info.total > 0) info.size = info.total;
      const leftBytes = info.total > info.transferred ? info.total - info.transferred : 0;
      info.etaSeconds = info.speed > 0 && leftBytes > 0 ? Math.ceil(leftBytes / info.speed) : 0;
      const now = Date.now();
      if (now - lastProgressAt >= PROGRESS_GAP_MS) {
        lastProgressAt = now;
        publish();
      }
    });
    instance.on('update-downloaded', (release) => {
      lastProgressAt = 0;
      info.speed = 0;
      info.etaSeconds = 0;
      info.transferred = info.size || info.total || 0;
      if (release && Number.isFinite(Number(release.size)) && Number(release.size) > 0 && info.size <= 0) info.size = Math.round(Number(release.size));
      setState('downloaded', { latest: release && release.version, percent: 100, message: '' });
    });
    instance.on('error', (err) => {
      recordError('update', err);
      info.speed = 0;
      info.etaSeconds = 0;
      setState('error', { message: cleanMessage(err && err.message ? err.message : err) });
    });
  }

  function ensure() {
    const reason = gate();
    if (reason) {
      if (info.state === 'idle' || info.state === 'disabled') disable(reason, true);
      return null;
    }
    if (info.state === 'disabled') {
      info.state = 'idle';
      info.message = '';
    }
    if (updater) return updater;
    const found = load();
    if (!found || typeof found.checkForUpdates !== 'function') {
      disable('missing', true);
      return null;
    }
    updater = found;
    try {
      wire(updater);
    } catch (err) {
      recordError('update-setup', err);
      updater = null;
      disable('missing', true);
      return null;
    }
    return updater;
  }

  function status() {
    const reason = gate();
    if (reason) return disable(reason, true);
    ensure();
    return snapshot();
  }

  async function check() {
    const up = ensure();
    if (!up) return { ok: false, error: info.message || 'disabled', status: snapshot() };
    if (info.state === 'checking' || info.state === 'downloading' || info.state === 'downloaded') {
      return { ok: true, status: snapshot() };
    }
    setState('checking', { percent: 0, message: '' });
    try {
      await up.checkForUpdates();
      /* The events normally set the state. Never leave it on checking. */
      if (info.state === 'checking') setState('latest', { latest: info.current, percent: 0, message: '' });
      return { ok: true, status: snapshot() };
    } catch (err) {
      recordError('update-check', err);
      if (info.state === 'checking') setState('error', { message: cleanMessage(err && err.message ? err.message : err) });
      return { ok: false, error: 'check', status: snapshot() };
    }
  }

  async function download() {
    const up = ensure();
    if (!up) return { ok: false, error: info.message || 'disabled', status: snapshot() };
    if (info.state === 'downloaded' || info.state === 'downloading') return { ok: true, status: snapshot() };
    if (info.state !== 'available') return { ok: false, error: 'not-ready', status: snapshot() };
    lastProgressAt = 0;
    setState('downloading', { percent: 0, message: '' });
    try {
      await up.downloadUpdate();
      if (info.state === 'downloading') setState('downloaded', { percent: 100, message: '' });
      return { ok: true, status: snapshot() };
    } catch (err) {
      recordError('update-download', err);
      if (info.state === 'downloading') setState('error', { message: cleanMessage(err && err.message ? err.message : err) });
      return { ok: false, error: 'download', status: snapshot() };
    }
  }

  /* Start the downloaded installer silently and open the new app after it.
     With { quiet: true } the app stays closed after the update.
     The answer goes back before the app quits. */
  function install(options) {
    const quiet = Boolean(options && typeof options === 'object' && options.quiet === true);
    const up = ensure();
    if (!up) return { ok: false, error: info.message || 'disabled', status: snapshot() };
    if (info.state !== 'downloaded') return { ok: false, error: 'not-ready', status: snapshot() };
    if (installRequested) return { ok: true, status: snapshot() };
    installRequested = true;
    setImmediate(() => {
      try {
        up.quitAndInstall(true, !quiet);
      } catch (err) {
        installRequested = false;
        recordError('update-install', err);
        setState('error', { message: cleanMessage(err && err.message ? err.message : err) });
      }
    });
    return { ok: true, status: snapshot() };
  }

  function scheduleStartupCheck(delayMs) {
    clearTimeout(startupTimer);
    const wait = Number.isFinite(Number(delayMs)) ? Math.max(0, Number(delayMs)) : STARTUP_CHECK_MS;
    startupTimer = setTimeout(() => {
      startupTimer = null;
      check();
    }, wait);
    if (startupTimer && typeof startupTimer.unref === 'function') startupTimer.unref();
  }

  function destroy() {
    clearTimeout(startupTimer);
    startupTimer = null;
  }

  return { status, check, download, install, scheduleStartupCheck, destroy, snapshot };
}

module.exports = {
  createUpdater,
  loadElectronUpdater,
  cleanVersion,
  cleanMessage,
  cleanIsoDate,
  plainReleaseNotes,
  releaseFileSize,
  releaseChannel,
  diskSpace,
  STATUS_CHANNEL,
  STARTUP_CHECK_MS,
};
