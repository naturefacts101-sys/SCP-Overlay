'use strict';

/* GitHub release updates for the installed app.

   electron-updater is loaded late. A source run, a test and the portable exe
   never load it. The main process owns the download. The page asks for status
   and presses Check, Download or Restart. */

const STATUS_CHANNEL = 'overlay:update-status';
const STARTUP_CHECK_MS = 12000;
const PROGRESS_GAP_MS = 250;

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

  let updater = null;
  let wired = false;
  let startupTimer = null;
  let lastProgressAt = 0;
  let installRequested = false;
  const info = { state: 'idle', current, latest: '', percent: 0, message: '' };

  /* Why updates cannot run here: '' means they can. */
  function gate() {
    if (!isPackaged()) return 'dev';
    if (isPortable()) return 'portable';
    return '';
  }

  function snapshot() {
    return { state: info.state, current: info.current, latest: info.latest, percent: info.percent, message: info.message };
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
      setState('available', { latest: release && release.version, percent: 0, message: '' });
    });
    instance.on('update-not-available', (release) => {
      if (installRequested) return;
      setState('latest', { latest: (release && release.version) || info.current, percent: 0, message: '' });
    });
    instance.on('download-progress', (progress) => {
      if (installRequested) return;
      info.state = 'downloading';
      info.percent = Math.max(0, Math.min(100, Math.round(Number(progress && progress.percent) || 0)));
      const now = Date.now();
      if (now - lastProgressAt >= PROGRESS_GAP_MS) {
        lastProgressAt = now;
        publish();
      }
    });
    instance.on('update-downloaded', (release) => {
      lastProgressAt = 0;
      setState('downloaded', { latest: release && release.version, percent: 100, message: '' });
    });
    instance.on('error', (err) => {
      recordError('update', err);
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
     The answer goes back before the app quits. */
  function install() {
    const up = ensure();
    if (!up) return { ok: false, error: info.message || 'disabled', status: snapshot() };
    if (info.state !== 'downloaded') return { ok: false, error: 'not-ready', status: snapshot() };
    if (installRequested) return { ok: true, status: snapshot() };
    installRequested = true;
    setImmediate(() => {
      try {
        up.quitAndInstall(true, true);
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
  STATUS_CHANNEL,
  STARTUP_CHECK_MS,
};
