'use strict';

const { app, BrowserWindow, ipcMain, screen, globalShortcut, powerMonitor, Tray, Menu, clipboard, dialog, shell, systemPreferences } = require('electron');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { spawn } = require('child_process');
const Shared = require('../app/shared.js');
const { createAlerts } = require('./alerts');
const { createBackups } = require('./backups');
const { createGhost } = require('./ghost');
const { createMedia } = require('./media');
const { createFullscreenWatcher } = require('./fullscreen');
const { createUpdater, STATUS_CHANNEL: UPDATE_CHANNEL, appCacheBase, readUpdaterCacheDirName, UPDATE_DIR_NAME } = require('./updater');
const DataMove = require('./data-move');

app.setName('Overlay');

/* Data folder. userData is the default. A folder chosen in Settings → Update →
   Migrate data is kept in data-location.json in the default folder. A pending
   move runs here, before Electron opens the window, so this start already
   uses the chosen folder. */
function safeAppPath(key) {
  try {
    return String(app.getPath(key) || '').trim();
  } catch (err) {
    return '';
  }
}
const defaultDataDir = DataMove.cleanPath(safeAppPath('userData'));
const defaultCacheBase = appCacheBase(process.platform, process.env);
const updaterCacheName = readUpdaterCacheDirName(process.resourcesPath) || UPDATE_DIR_NAME;
const appExeFull = safeAppPath('exe');
const appInstallDir = appExeFull ? path.dirname(appExeFull) : '';
const dataStart = DataMove.applyPendingMigration({
  platform: process.platform,
  defaultDataDir,
  defaultCacheBase,
  cacheName: updaterCacheName,
  installDir: appInstallDir,
});
const dataLocation = dataStart.location;
let migrationFailure = dataStart.failure;
if (dataLocation.dataDir && !DataMove.samePath(dataLocation.dataDir, defaultDataDir, process.platform)) {
  try {
    app.setPath('userData', dataLocation.dataDir);
    /* Chromium keeps localStorage and its caches in sessionData, which follows
       userData by default. Set it too, before app ready, so the moved folder
       holds all settings. */
    try {
      app.setPath('sessionData', dataLocation.dataDir);
    } catch (err) {
      /* older Electron: sessionData follows userData */
    }
  } catch (err) {
    console.warn('Could not use the moved data folder.', err);
  }
}

let win = null;
let splash = null;
let splashReady = false;
let splashFadeTimer = null;
let splashFallbackTimer = null;
let splashStartupTimer = null;
let splashFadeStarted = false;
let mainRevealReady = false;
let tray = null;
let quitting = false;
let movedTimer = null;
let lastDisplayIndex = null;

let stopwatchAccel = null;
let focusAccel = null;
let quickAccel = null;
let cardBounds = null;

const AUTO_ACTIONS = Shared.AUTO_ACTIONS;
let barAnchor = null;
let programmaticMoveUntil = 0;
let autoAction = 'off';
let autoDelayMs = 3000;
let autoDimMode = 'to';
let autoDimTo = 0.24;
let autoDimBy = 0.6;
let autoBaseOpacity = 1;
let autoActive = null;
let autoArmed = false;
let autoPaused = false;
let autoLeaveTimer = null;
let autoHideTimer = null;
let autoPoller = null;
let autoLocked = false;
let autoPreviewValue = null;
let autoPreviewTimer = null;
let barPeekOn = false;
let focusPauseAccel = null;
let moduleTimerRunning = false;

const moduleWins = new Map();
const moduleAuto = new Map();
const moduleBoundsTimers = new Map();

const alerts = createAlerts({ BrowserWindow, activeDisplay });
const ghost = createGhost({
  BrowserWindow,
  workAreaAt: (point) => {
    try {
      const display = typeof screen.getDisplayNearestPoint === 'function' ? screen.getDisplayNearestPoint(point) : screen.getPrimaryDisplay();
      return (display || screen.getPrimaryDisplay()).workArea;
    } catch (err) {
      return null;
    }
  },
});
let backups = null;
let media = null;
const updater = createUpdater({
  app,
  isPackaged: () => app.isPackaged === true,
  portable: () => Boolean(process.env.PORTABLE_EXECUTABLE_FILE),
  send: (status) => {
    if (win && !win.isDestroyed()) win.webContents.send(UPDATE_CHANNEL, status);
  },
  log: (entry) => {
    if (backups) backups.appendLog('updater', entry);
  },
  updateCacheBase: dataLocation.migrated ? dataLocation.cacheBase : '',
  dataLocation: {
    migrated: dataLocation.migrated,
    defaultDir: defaultDataDir,
    movedAt: dataLocation.movedAt,
    movedFrom: dataLocation.movedFrom,
    missingDir: dataLocation.missingDir,
  },
});
let lastAutoState = '';
let notesViewOpen = false;
let fullScreenOn = false;
let preFullscreenBounds = null;
let pinnedOnTop = true;
const BROWSER_KEYS = ['default', 'edge', 'brave', 'chrome', 'firefox'];
const EXPORT_LIMIT = 300 * 1024 * 1024;
/* Folder of the last saved export, used as the start folder for the next save dialog. */
let lastExportDir = '';

function exportDefaultPath(name) {
  const base = String(name || 'overlay-export');
  if (!lastExportDir) return base;
  try {
    if (fs.statSync(lastExportDir).isDirectory()) return path.join(lastExportDir, base);
  } catch (err) {
    lastExportDir = '';
  }
  return base;
}

/* Backup export names carry the app version: overlay-backup-2.25.0-2026-12-23.json. */
function backupExportName(requested) {
  const version = typeof app.getVersion === 'function' ? String(app.getVersion() || '').replace(/[^0-9A-Za-z.+-]/g, '') : '';
  const day = new Date().toISOString().slice(0, 10);
  const fallback = `overlay-backup-${version ? `${version}-` : ''}${day}.json`;
  let raw = String(requested == null ? '' : requested).trim();
  if (!raw) raw = fallback;
  else if (version && /^overlay-backup-\d{4}-\d{2}-\d{2}\.json$/i.test(raw)) raw = raw.replace(/^overlay-backup-/, `overlay-backup-${version}-`);
  const safe = raw.replace(/[^A-Za-z0-9._-]/g, '-').slice(0, 80) || fallback;
  return /\.json$/i.test(safe) ? safe : `${safe}.json`;
}

function rememberExportDir(filePath) {
  try {
    lastExportDir = path.dirname(String(filePath || ''));
  } catch (err) {
    lastExportDir = '';
  }
}

/* ---------- Displays ---------- */

function displayList() {
  return screen
    .getAllDisplays()
    .slice()
    .sort((a, b) => a.bounds.x - b.bounds.x || a.bounds.y - b.bounds.y);
}

function displayInfo() {
  if (!win || win.isDestroyed()) return null;
  const displays = displayList();
  const current = screen.getDisplayMatching(win.getBounds());
  let index = displays.findIndex((d) => d.id === current.id);
  if (index < 0) index = 0;
  return { index, count: displays.length, label: current.label || '' };
}

function activeDisplay() {
  if (win && !win.isDestroyed()) return screen.getDisplayMatching(win.getBounds());
  return screen.getPrimaryDisplay();
}

/* Keep a card window inside the visible work area, even on small displays. */
function clampCardToArea(area, target) {
  const maxW = Math.max(200, area.width - 20);
  const maxH = Math.max(220, area.height - 20);
  const want = target && typeof target === 'object' ? target : {};
  const width = Math.max(Math.min(340, maxW), Math.min(Number(want.width) || 380, maxW));
  const height = Math.max(Math.min(460, maxH), Math.min(Number(want.height) || 560, maxH));
  return {
    x: Math.round(area.x + (area.width - width) / 2),
    y: Math.round(area.y + (area.height - height) / 2),
    width,
    height,
  };
}

/* Keep a restored window on a display that is still connected. If the saved
   spot is on a monitor that is gone, move the window onto the active display. */
function clampBoundsToDisplays(bounds, displays) {
  const list = Array.isArray(displays) && displays.length ? displays : screen.getAllDisplays();
  const want = bounds && typeof bounds === 'object' ? bounds : {};
  const area = activeDisplay().workArea;
  const defW = Math.max(180, Math.min(Math.round(Number(want.width) || 380), area.width - 20));
  const defH = Math.max(110, Math.min(Math.round(Number(want.height) || 280), area.height - 20));
  if (!Number.isFinite(Number(want.x)) || !Number.isFinite(Number(want.y))) {
    return { x: Math.round(area.x + (area.width - defW) / 2), y: Math.round(area.y + (area.height - defH) / 2), width: defW, height: defH };
  }
  const x = Math.round(Number(want.x));
  const y = Math.round(Number(want.y));
  const rawW = Math.max(180, Math.round(Number(want.width) || 380));
  const rawH = Math.max(110, Math.round(Number(want.height) || 280));
  const cx = x + rawW / 2;
  const cy = y + rawH / 2;
  const seen = list.find((d) => {
    const w = (d && (d.workArea || d.bounds)) || null;
    return w && cx >= w.x && cx < w.x + w.width && cy >= w.y && cy < w.y + w.height;
  });
  const target = (seen && (seen.workArea || seen.bounds)) || area;
  const width = Math.max(180, Math.min(rawW, target.width - 20));
  const height = Math.max(110, Math.min(rawH, target.height - 20));
  return {
    x: Math.round(Math.max(target.x, Math.min(x, target.x + target.width - width))),
    y: Math.round(Math.max(target.y, Math.min(y, target.y + target.height - height))),
    width,
    height,
  };
}

function moveWindow(step) {
  if (!win || win.isDestroyed()) return null;
  const displays = displayList();
  if (displays.length < 2) return displayInfo();

  const bounds = win.getBounds();
  const current = screen.getDisplayMatching(bounds);
  let index = displays.findIndex((d) => d.id === current.id);
  if (index < 0) index = 0;

  const target = displays[(index + step + displays.length) % displays.length];
  if (fullScreenOn) {
    /* Fullscreen follows the window to the other monitor. */
    const area = target.bounds;
    win.setBounds({ x: area.x, y: area.y, width: area.width, height: area.height });
    lastDisplayIndex = displays.indexOf(target);
    return displayInfo();
  }
  if (windowMode !== 'card') {
    /* Bar modes keep their own size on the new monitor. */
    win.setBounds(barGeometry(windowMode, target.workArea));
    lastDisplayIndex = displays.indexOf(target);
    return displayInfo();
  }
  const area = target.workArea;
  win.setBounds(clampCardToArea(area, bounds));
  lastDisplayIndex = displays.indexOf(target);
  return displayInfo();
}

/* ---------- Main window ---------- */

/* Keep Cut, Copy, Paste and Select All in the app menu, but leave Ctrl+Z / Ctrl+Y
   to the page: the Notes editor and the draw pads keep their own undo history. */
function installAppMenu() {
  if (typeof Menu.setApplicationMenu !== 'function') return;
  const template = [];
  if (process.platform === 'darwin') template.push({ role: 'appMenu' });
  template.push({
    label: 'Edit',
    submenu: [{ role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }],
  });
  if (process.platform === 'darwin') template.push({ role: 'windowMenu' });
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

/* ---------- Startup splash ---------- */

function destroySplash() {
  clearInterval(splashFadeTimer);
  splashFadeTimer = null;
  clearTimeout(splashFallbackTimer);
  splashFallbackTimer = null;
  clearTimeout(splashStartupTimer);
  splashStartupTimer = null;
  if (splash && !splash.isDestroyed()) {
    try {
      splash.destroy();
    } catch (err) {
      /* the window is already gone */
    }
  }
  splash = null;
  splashReady = false;
}

function createSplash() {
  if (splash && !splash.isDestroyed()) return splash;
  let area = screen.getPrimaryDisplay().workArea;
  if (!area) area = screen.getPrimaryDisplay().bounds;
  const width = 380;
  const height = 230;
  const sp = new BrowserWindow({
    x: Math.round(area.x + (area.width - width) / 2),
    y: Math.round(area.y + (area.height - height) / 2),
    width,
    height,
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    hasShadow: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });
  splash = sp;
  splashReady = false;
  sp.setAlwaysOnTop(true, 'screen-saver');
  sp.loadFile(path.join(__dirname, '..', 'app', 'splash.html'));
  sp.once('ready-to-show', () => {
    if (splash !== sp || sp.isDestroyed()) return;
    splashReady = true;
    if (mainRevealReady) startReveal();
    else sp.showInactive();
  });
  sp.on('closed', () => {
    if (splash === sp) {
      splash = null;
      splashReady = false;
    }
  });
  return sp;
}

function prefersReducedMotion() {
  try {
    if (systemPreferences && typeof systemPreferences.getAnimationSettings === 'function') {
      const anim = systemPreferences.getAnimationSettings();
      return Boolean(anim && anim.prefersReducedMotion);
    }
  } catch (err) {
    /* older Electron or a platform without the setting */
  }
  return false;
}

/* Cross-fade the splash into the overlay, then close the splash window. */
function startReveal() {
  if (splashFadeStarted || !win || win.isDestroyed()) return;
  splashFadeStarted = true;
  clearTimeout(splashFallbackTimer);
  splashFallbackTimer = null;
  clearTimeout(splashStartupTimer);
  splashStartupTimer = null;
  const sp = splash && !splash.isDestroyed() ? splash : null;
  if (!sp) {
    win.setOpacity(1);
    win.show();
    return;
  }
  if (prefersReducedMotion()) {
    try {
      win.setOpacity(1);
    } catch (err) {
      /* opacity is optional */
    }
    win.show();
    sp.destroy();
    if (splash === sp) {
      splash = null;
      splashReady = false;
    }
    return;
  }
  try {
    win.setOpacity(0);
  } catch (err) {
    /* opacity is optional */
  }
  win.show();
  try {
    const p = sp.webContents.executeJavaScript('window.splashFinish && window.splashFinish()');
    if (p && typeof p.catch === 'function') p.catch(() => {});
  } catch (err) {
    /* the splash still closes */
  }
  const startedAt = Date.now();
  const duration = 300;
  clearInterval(splashFadeTimer);
  splashFadeTimer = setInterval(() => {
    const t = Math.min(1, (Date.now() - startedAt) / duration);
    const e = easeOutCubic(t);
    if (win && !win.isDestroyed()) {
      try {
        win.setOpacity(Math.max(0.01, e));
      } catch (err) {
        /* optional */
      }
    }
    if (sp && !sp.isDestroyed()) {
      try {
        sp.setOpacity(Math.max(0, 1 - e));
      } catch (err) {
        /* optional */
      }
    }
    if (t >= 1) {
      clearInterval(splashFadeTimer);
      splashFadeTimer = null;
      if (win && !win.isDestroyed()) {
        try {
          win.setOpacity(1);
        } catch (err) {
          /* optional */
        }
      }
      if (sp && !sp.isDestroyed()) sp.destroy();
      if (splash === sp) {
        splash = null;
        splashReady = false;
      }
    }
  }, 16);
}

/* The overlay page is ready. Wait for the splash to show, then fade it out. */
function revealMainWindow() {
  if (!win || win.isDestroyed() || mainRevealReady) return;
  mainRevealReady = true;
  clearTimeout(splashStartupTimer);
  splashStartupTimer = null;
  const info = displayInfo();
  lastDisplayIndex = info ? info.index : null;
  if (!splash || splash.isDestroyed() || splashReady) {
    startReveal();
    return;
  }
  /* The splash page is still loading: wait a short moment, then show the overlay anyway. */
  splashFallbackTimer = setTimeout(() => {
    splashFallbackTimer = null;
    startReveal();
  }, 600);
  splash.once('ready-to-show', () => {
    if (mainRevealReady) startReveal();
  });
}

function createWindow() {
  mainRevealReady = false;
  splashFadeStarted = false;
  destroySplash();
  win = new BrowserWindow({
    width: 380,
    height: 560,
    minWidth: 340,
    minHeight: 460,
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    resizable: true,
    maximizable: false,
    fullscreenable: true,
    alwaysOnTop: true,
    icon: path.join(__dirname, '..', 'app', 'assets', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });

  win.setAlwaysOnTop(true, 'screen-saver');
  win.loadFile(path.join(__dirname, '..', 'app', 'index.html'));
  createSplash();

  win.once('ready-to-show', revealMainWindow);
  /* If the overlay page never reports ready, show it anyway after a short wait. */
  clearTimeout(splashStartupTimer);
  splashStartupTimer = setTimeout(() => {
    splashStartupTimer = null;
    if (!mainRevealReady) revealMainWindow();
  }, 2500);

  win.on('moved', () => {
    /* A bar position the user set by hand is kept for later bar modes. */
    if (
      win &&
      !win.isDestroyed() &&
      (windowMode === 'bar' || windowMode === 'bar-mini' || windowMode === 'bar-open') &&
      Date.now() > programmaticMoveUntil
    ) {
      const bounds = win.getBounds();
      barAnchor = { x: bounds.x, y: bounds.y };
    }
    autoArmed = false;
    clearTimeout(autoLeaveTimer);
    autoLeaveTimer = null;
    clearTimeout(movedTimer);
    movedTimer = setTimeout(() => {
      const info = displayInfo();
      if (!info || !win || win.isDestroyed()) return;
      if (info.index !== lastDisplayIndex) {
        lastDisplayIndex = info.index;
        win.webContents.send('overlay:display-changed', info);
      }
    }, 150);
  });

  win.on('restore', () => {
    autoArmed = false;
    clearAutoLeave();
    if (autoActive === 'minimize') {
      autoActive = null;
      win.setIgnoreMouseEvents(false);
      win.setOpacity(1);
      sendAutoState();
    }
  });

  win.on('closed', () => {
    win = null;
    mainRevealReady = false;
    splashFadeStarted = false;
    destroySplash();
    stopBoundsAnim();
    alerts.hide();
    ghost.destroy();
    closeAllModuleWindows();
  });

  win.on('blur', () => ghost.hide());
  win.on('hide', () => ghost.hide());

  win.on('close', (event) => {
    if (quitting || !tray) return;
    event.preventDefault();
    hideByUser();
  });

  ['show', 'hide', 'minimize', 'restore'].forEach((eventName) => {
    win.on(eventName, () => buildTrayMenu());
  });
}

/* ---------- Bar / card mode ---------- */

const BAR_HEIGHT = 74;
const BAR_OPEN_HEIGHT = 480;
/* Height the renderer needs for the bar strip: one row (74) or more when the
   module chips wrap. The renderer reports it through overlay:bar-height. */
let barChromeHeight = BAR_HEIGHT;
let boundsAnim = null;
let boundsTarget = null;

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function stopBoundsAnim() {
  clearInterval(boundsAnim);
  boundsAnim = null;
  boundsTarget = null;
}

function applyBounds(target, animate) {
  if (!win || win.isDestroyed()) return;
  stopBoundsAnim();
  programmaticMoveUntil = Date.now() + (animate ? 340 : 140);
  if (!animate) {
    win.setBounds(target);
    return;
  }
  const start = win.getBounds();
  const startedAt = Date.now();
  const duration = 170;
  boundsTarget = { ...target };
  boundsAnim = setInterval(() => {
    if (!win || win.isDestroyed()) {
      stopBoundsAnim();
      return;
    }
    const goal = boundsTarget || target;
    const t = Math.min(1, (Date.now() - startedAt) / duration);
    const e = easeOutCubic(t);
    win.setBounds({
      x: Math.round(start.x + (goal.x - start.x) * e),
      y: Math.round(start.y + (goal.y - start.y) * e),
      width: Math.max(48, Math.round(start.width + (goal.width - start.width) * e)),
      height: Math.max(48, Math.round(start.height + (goal.height - start.height) * e)),
    });
    if (t >= 1) stopBoundsAnim();
  }, 16);
}

/* A new target while the window is sliding only changes where it lands;
   the slide keeps going instead of snapping to the new bounds. */
function retargetBounds(target) {
  if (!win || win.isDestroyed() || !boundsAnim) return false;
  boundsTarget = { ...target };
  programmaticMoveUntil = Date.now() + 340;
  return true;
}

/* The mini window keeps a margin round the 54 px seal, so its glow and
   bottom edge are not cut off by the window edge. */
const BAR_MINI_SIZE = 96;

function barGeometry(mode, areaOverride) {
  const area = areaOverride || activeDisplay().workArea;
  const isMini = mode === 'bar-mini';
  const width = isMini ? BAR_MINI_SIZE : Math.max(320, Math.min(660, Math.round(area.width * 0.55)));
  const barHeight = Math.max(BAR_HEIGHT, Math.min(barChromeHeight, Math.max(BAR_HEIGHT, area.height - 16)));
  const openHeight = Math.max(barHeight, Math.min(BAR_OPEN_HEIGHT, area.height - 16));
  const height = isMini ? BAR_MINI_SIZE : mode === 'bar-open' ? openHeight : barHeight;
  if (barAnchor && Number.isFinite(Number(barAnchor.x)) && Number.isFinite(Number(barAnchor.y))) {
    const x = Math.max(area.x - width + 40, Math.min(Math.round(Number(barAnchor.x)), area.x + area.width - 40));
    const y = Math.max(area.y, Math.min(Math.round(Number(barAnchor.y)), area.y + area.height - height));
    return { x, y, width, height };
  }
  return {
    x: Math.round(area.x + (area.width - width) / 2),
    y: area.y + 8,
    width,
    height,
  };
}

function dragPoint(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const x = Number(source.x);
  const y = Number(source.y);
  return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
}

function barWindowBounds() {
  if (!win || win.isDestroyed()) return null;
  if (windowMode !== 'bar' && windowMode !== 'bar-mini' && windowMode !== 'bar-open') return null;
  return win.getBounds();
}

function setWindowMode(mode, animate = true) {
  if (!win || win.isDestroyed()) return false;
  const area = activeDisplay().workArea;
  const nextMode = mode === 'bar' || mode === 'bar-open' || mode === 'bar-mini' ? mode : 'card';
  const wasNotesView = notesViewOpen;
  const wasFullscreen = fullScreenOn;
  if (nextMode !== 'card') {
    notesViewOpen = false;
    if (fullScreenOn) {
      fullScreenOn = false;
      preFullscreenBounds = null;
      win.setAlwaysOnTop(pinnedOnTop, 'screen-saver');
      sendFullscreenState();
    }
  }
  const category = nextMode === 'card' ? 'card' : 'bar';
  const wasCategory = windowMode === 'card' ? 'card' : 'bar';
  windowMode = nextMode;
  if (category !== wasCategory) {
    if (autoActive) restoreFull();
    syncFocusGlobals();
  }

  if (mode === 'bar' || mode === 'bar-open' || mode === 'bar-mini') {
    /* The big Notes view and fullscreen must not overwrite the saved card size. */
    if (win.isResizable() && !wasNotesView && !wasFullscreen) cardBounds = win.getBounds();
    win.setMinimumSize(48, 48);
    win.setResizable(false);
    applyBounds(barGeometry(mode), animate);
    return true;
  }

  win.setResizable(true);
  win.setMinimumSize(320, 64);
  const target = cardBounds || { width: 380, height: 560 };
  applyBounds(clampCardToArea(area, target), animate);
  const restoreLimits = () => {
    if (!win || win.isDestroyed()) return;
    const nowArea = activeDisplay().workArea;
    win.setMinimumSize(Math.min(340, Math.max(200, nowArea.width - 20)), Math.min(460, Math.max(220, nowArea.height - 20)));
  };
  if (animate) setTimeout(restoreLimits, 260);
  else restoreLimits();
  return true;
}

/* ---------- Auto action when the pointer leaves ---------- */

function pointInside(bounds, point, pad = 2) {
  return (
    point.x >= bounds.x - pad &&
    point.x <= bounds.x + bounds.width + pad &&
    point.y >= bounds.y - pad &&
    point.y <= bounds.y + bounds.height + pad
  );
}

function autoStatePayload() {
  return { action: autoAction, delayMs: autoDelayMs, active: autoActive, paused: autoPaused };
}

function sendAutoState() {
  if (!win || win.isDestroyed()) return;
  win.webContents.send('overlay:auto-state', autoStatePayload());
}

function clearAutoLeave() {
  clearTimeout(autoLeaveTimer);
  autoLeaveTimer = null;
}

function sendFocusPause(minutes) {
  if (win && !win.isDestroyed()) win.webContents.send('overlay:focus-pause', { minutes: Number(minutes) === 30 ? 30 : 15 });
}

/* Live dim preview from the Focus settings slider: a number sets the opacity
   for the moment, null puts the real focus opacity back. */
function setAutoPreview(value) {
  clearTimeout(autoPreviewTimer);
  autoPreviewTimer = null;
  if (value === null || value === undefined || value === '') {
    autoPreviewValue = null;
    if (win && !win.isDestroyed()) {
      const base = Math.min(1, Math.max(0.1, Number(autoBaseOpacity) || 1));
      win.setOpacity(autoActive === 'dim' ? dimOpacity() : base);
    }
    return;
  }
  const next = Number(value);
  if (!Number.isFinite(next)) return;
  autoPreviewValue = Math.min(1, Math.max(0.1, next));
  if (win && !win.isDestroyed()) win.setOpacity(autoPreviewValue);
  /* Safety: a lost release event must not hold focus off for good. */
  autoPreviewTimer = setTimeout(() => setAutoPreview(null), 15000);
  if (autoPreviewTimer && typeof autoPreviewTimer.unref === 'function') autoPreviewTimer.unref();
}

/* Top-edge peek: a hidden or minimized bar comes back when the pointer touches
   the top edge of its display. */
function pollBarPeek() {
  if (!barPeekOn || !win || win.isDestroyed()) return;
  if (autoActive !== 'hide' && autoActive !== 'minimize') return;
  if (windowMode !== 'bar' && windowMode !== 'bar-open' && windowMode !== 'bar-mini') return;
  try {
    const point = screen.getCursorScreenPoint();
    const display = typeof screen.getDisplayNearestPoint === 'function' ? screen.getDisplayNearestPoint(point) : screen.getPrimaryDisplay();
    const area = display && display.workArea;
    if (area && point.y <= area.y + 2) restoreFull();
  } catch (err) {
    /* pointer peek is best effort */
  }
}

/* Same six-zone rules as snapRect in app/ideas-ui.js. */
function snapRectFor(workArea, zone) {
  if (!workArea || typeof workArea !== 'object') return null;
  const x = Math.round(Number(workArea.x) || 0);
  const y = Math.round(Number(workArea.y) || 0);
  const w = Math.round(Number(workArea.width) || 0);
  const h = Math.round(Number(workArea.height) || 0);
  if (w <= 0 || h <= 0) return null;
  const halfW = Math.floor(w / 2);
  const halfH = Math.floor(h / 2);
  switch (String(zone || '')) {
    case 'left':
      return { x, y, width: halfW, height: h };
    case 'right':
      return { x: x + halfW, y, width: w - halfW, height: h };
    case 'top-left':
      return { x, y, width: halfW, height: halfH };
    case 'top-right':
      return { x: x + halfW, y, width: w - halfW, height: halfH };
    case 'bottom-left':
      return { x, y: y + halfH, width: halfW, height: h - halfH };
    case 'bottom-right':
      return { x: x + halfW, y: y + halfH, width: w - halfW, height: h - halfH };
    default:
      return null;
  }
}

function snapMainWindow(zone) {
  if (!win || win.isDestroyed()) return null;
  let area = null;
  try {
    area = activeDisplay().workArea;
  } catch (err) {
    area = null;
  }
  const target = snapRectFor(area, zone);
  if (!target) return null;
  applyBounds(target, false);
  return win.getBounds();
}

let autoRestoreHover = true;
let windowMode = 'card';
let fullscreenAutoActive = false;
let fullscreenAutoSuppressed = false;
/* The watcher ignores our own windows, the shell and maximized windows, and
   needs two "not fullscreen" readings in a row before it reports the end, so
   a short menu or dialog over the fullscreen app does not bring the overlay
   back. */
const fullscreenWatcher = createFullscreenWatcher({
  spawn,
  platform: process.platform,
  appPid: process.pid,
  settleTicks: 2,
  onChange: (on) => {
    /* The fullscreen app ended: allow the action again and let pollAuto restore. */
    if (!on) fullscreenAutoSuppressed = false;
  },
});

/* ---------- Another app in fullscreen (Windows only, best effort) ---------- */

function stopFullscreenDetector() {
  fullscreenWatcher.stop();
  fullscreenAutoSuppressed = false;
}

function startFullscreenDetector() {
  fullscreenWatcher.start();
}

function syncFullscreenDetector() {
  const wanted =
    (focusProfiles.card.action !== 'off' && focusProfiles.card.fullscreenAct !== false) ||
    (focusProfiles.bar.action !== 'off' && focusProfiles.bar.fullscreenAct !== false);
  const ready = typeof app.isReady === 'function' ? app.isReady() : false;
  if (wanted && ready) startFullscreenDetector();
  else if (!wanted) stopFullscreenDetector();
}

const focusProfiles = { card: Shared.defaultFocusProfile(), bar: Shared.defaultFocusProfile() };

function normalizeFocusProfile(raw) {
  return Shared.normalizeFocusProfile(raw);
}

function activeFocusProfile() {
  return focusProfiles[windowMode === 'card' ? 'card' : 'bar'];
}

function syncFocusGlobals() {
  const profile = activeFocusProfile();
  autoAction = profile.action;
  autoDelayMs = profile.delayMs;
  autoDimMode = profile.dimMode;
  autoDimTo = profile.dimTo;
  autoDimBy = profile.dimBy;
  autoRestoreHover = profile.dimRestore !== false;
  syncFullscreenDetector();
}

function dimOpacity() {
  const base = Math.min(1, Math.max(0.1, Number(autoBaseOpacity) || 1));
  const value = autoDimMode === 'by' ? base - autoDimBy : autoDimTo;
  return Math.min(1, Math.max(0.02, value));
}

function applyAutoAction() {
  clearAutoLeave();
  if (!win || win.isDestroyed() || autoActive || autoAction === 'off') return false;
  if (!win.isVisible() || win.isMinimized()) return false;

  if (autoAction === 'dim') {
    win.setOpacity(dimOpacity());
    win.setIgnoreMouseEvents(true, { forward: true });
    autoActive = 'dim';
  } else if (autoAction === 'click') {
    win.setIgnoreMouseEvents(true, { forward: true });
    autoActive = 'click';
  } else if (autoAction === 'minimize') {
    win.minimize();
    autoActive = 'minimize';
  } else if (autoAction === 'hide') {
    autoActive = 'hide';
    autoArmed = false;
    sendAutoState();
    clearTimeout(autoHideTimer);
    if (win.webContents) win.webContents.send('overlay:will-hide');
    autoHideTimer = setTimeout(() => {
      if (win && !win.isDestroyed() && autoActive === 'hide') win.hide();
    }, 1400);
    return true;
  } else {
    return false;
  }
  autoArmed = false;
  sendAutoState();
  return true;
}

function restoreHover() {
  if (!win || win.isDestroyed()) return;
  if (fullscreenWatcher.isOther()) fullscreenAutoSuppressed = true;
  fullscreenAutoActive = false;
  autoActive = null;
  win.setOpacity(Math.min(1, Math.max(0.1, Number(autoBaseOpacity) || 1)));
  win.setIgnoreMouseEvents(false);
  sendAutoState();
}

function restoreFull() {
  if (!win || win.isDestroyed()) return false;
  clearTimeout(autoHideTimer);
  clearAutoLeave();
  autoArmed = false;
  if (fullscreenWatcher.isOther()) fullscreenAutoSuppressed = true;
  fullscreenAutoActive = false;
  const wasActive = Boolean(autoActive);
  autoActive = null;
  win.setOpacity(1);
  win.setIgnoreMouseEvents(false);
  if (win.isMinimized()) win.restore();
  if (!win.isVisible()) win.show();
  win.focus();
  clearTimeout(autoPreviewTimer);
  autoPreviewTimer = null;
  autoPreviewValue = null;
  /* The focus hotkey and tray item bring detached module windows back to full too. */
  moduleWins.forEach((entry, id) => {
    const state = moduleAuto.get(id);
    if (state && state.active) restoreModuleHover(id);
  });
  if (wasActive) sendAutoState();
  return true;
}

function pollAuto() {
  pollBarPeek();
  if (!win || win.isDestroyed() || autoAction === 'off' || autoPaused) {
    clearAutoLeave();
    return;
  }
  /* A locked screen, an open bar panel, a live dim preview or a running timer
     holds the overlay at full. */
  if (autoLocked || autoPreviewValue !== null || windowMode === 'bar-open' || (windowMode !== 'card' && moduleTimerRunning)) {
    clearAutoLeave();
    return;
  }
  const profile = activeFocusProfile();
  const point = screen.getCursorScreenPoint();
  const inside = pointInside(win.getBounds(), point);
  const fullscreenOn = fullscreenWatcher.isOther() && !fullScreenOn && profile.fullscreenAct !== false;
  if (!fullscreenOn && fullscreenAutoSuppressed) fullscreenAutoSuppressed = false;
  /* Another app is fullscreen: act at once, even if the pointer is over Overlay. */
  if (fullscreenOn && !fullscreenAutoSuppressed) {
    clearAutoLeave();
    if (!win.isVisible() || win.isMinimized()) return;
    if (!autoActive && applyAutoAction()) fullscreenAutoActive = true;
    return;
  }
  /* The fullscreen app ended: bring the overlay back as it was. */
  if (fullscreenAutoActive) {
    fullscreenAutoActive = false;
    restoreFull();
    if (!win || win.isDestroyed() || autoAction === 'off' || autoPaused) return;
  }
  if (autoActive === 'minimize' || autoActive === 'hide') return;
  if (!win.isVisible() || win.isMinimized()) return;

  if (inside) {
    autoArmed = true;
    clearAutoLeave();
    if (autoRestoreHover && (autoActive === 'dim' || autoActive === 'click')) restoreHover();
    return;
  }
  if (!autoArmed || autoLeaveTimer || autoActive) return;

  autoLeaveTimer = setTimeout(() => {
    autoLeaveTimer = null;
    if (!win || win.isDestroyed() || autoAction === 'off' || autoPaused || autoActive) return;
    if (!win.isVisible() || win.isMinimized()) return;
    if (pointInside(win.getBounds(), screen.getCursorScreenPoint())) return;
    applyAutoAction();
  }, autoDelayMs);
}

function setAutoConfig(config) {
  const source = config && typeof config === 'object' ? config : {};
  const previous = autoAction;
  if (source.card || source.bar) {
    if (source.card) focusProfiles.card = normalizeFocusProfile(source.card);
    if (source.bar) focusProfiles.bar = normalizeFocusProfile(source.bar);
  } else {
    const flat = normalizeFocusProfile(source);
    focusProfiles.card = { ...flat };
    focusProfiles.bar = { ...flat };
  }
  syncFocusGlobals();
  const base = Number(source.baseOpacity);
  autoBaseOpacity = Math.min(1, Math.max(0.1, Number.isFinite(base) ? base : 1));
  clearAutoLeave();
  autoArmed = false;
  if (autoActive && (autoAction === 'off' || previous !== autoAction)) restoreFull();
  if (previous !== autoAction) {
    fullscreenAutoSuppressed = false;
    fullscreenAutoActive = false;
  }
  sendAutoState();
  return autoStatePayload();
}

function autoPause(on) {
  autoPaused = Boolean(on);
  if (autoPaused) clearAutoLeave();
}

/* ---------- Tray ---------- */

/* Hide the overlay because the user asked for it (the × menu's Run in
   background, or the close path). A focus hide that is still waiting on its
   1.4 s timer stops here, so a later fullscreen change does not bring the
   hidden overlay back on its own. */
function hideByUser() {
  clearTimeout(autoHideTimer);
  ghost.hide();
  if (!win || win.isDestroyed()) return;
  const wasActive = Boolean(autoActive);
  autoActive = null;
  autoArmed = false;
  fullscreenAutoActive = false;
  if (fullscreenWatcher.isOther()) fullscreenAutoSuppressed = true;
  if (wasActive) {
    /* overlay:restore and second-instance show the window without restoreFull(),
       so put the look and the clicks back here. */
    win.setOpacity(1);
    win.setIgnoreMouseEvents(false);
  }
  win.hide();
  if (wasActive) sendAutoState();
}

function toggleWindow() {
  if (!win || win.isDestroyed()) return;
  if (win.isVisible() && !win.isMinimized() && !autoActive) {
    hideByUser();
  } else {
    restoreFull();
  }
}

function buildTrayMenu() {
  if (!tray || tray.isDestroyed()) return;
  const visible = Boolean(win && !win.isDestroyed() && win.isVisible() && !autoActive);
  const menu = Menu.buildFromTemplate([
    { label: visible ? 'Hide overlay' : 'Show overlay', click: toggleWindow },
    { label: 'Bring back to full', click: restoreFull },
    { label: 'Pause focus for 30 minutes', click: () => sendFocusPause(30) },
    {
      label: 'Move to next monitor',
      click: () => {
        moveWindow(1);
        if (win && !win.isDestroyed()) {
          win.show();
          win.focus();
        }
      },
    },
    { type: 'separator' },
    { label: 'Quit Overlay', click: () => app.quit() },
  ]);
  tray.setContextMenu(menu);
}

function createTray() {
  try {
    tray = new Tray(path.join(__dirname, '..', 'app', 'assets', 'tray.png'));
    tray.setToolTip('Overlay');
    tray.on('click', toggleWindow);
    buildTrayMenu();
  } catch (err) {
    console.warn('Could not create the tray icon.', err);
  }
}

/* ---------- Detached module windows ---------- */

const MODULE_WINDOW_SIZES = {
  timer: { width: 300, height: 300 },
  alarm: { width: 280, height: 240 },
  stopwatch: { width: 250, height: 170 },
  reminders: { width: 290, height: 250 },
  calc: { width: 400, height: 680 },
  check: { width: 380, height: 520 },
  savedcheck: { width: 360, height: 520 },
};

function moduleConfig(raw) {
  return Shared.normalizeDetachedConfig(raw);
}

function moduleDimOpacity(cfg) {
  const base = Math.min(1, Math.max(0.3, cfg.opacity));
  const value = cfg.dimMode === 'by' ? base - cfg.dimBy : cfg.dimTo;
  return Math.min(1, Math.max(0.02, value));
}

function applyModuleWindowConfig(id) {
  const entry = moduleWins.get(id);
  if (!entry || entry.win.isDestroyed()) return;
  entry.win.setOpacity(Math.min(1, Math.max(0.3, entry.config.opacity)));
  entry.win.setIgnoreMouseEvents(false);
  const state = moduleAuto.get(id);
  if (state) state.active = null;
}

/* ---------- Drag a module window back onto the bar ---------- */

function barIsVisible() {
  return Boolean(win && !win.isDestroyed() && win.isVisible() && windowMode !== 'card');
}

/* The pointer is the drop point: a tall window can sit over the bar with
   its middle far below it, so its centre is not a good test. */
function moduleOverBar(id) {
  const entry = moduleWins.get(id);
  if (!entry || entry.win.isDestroyed() || !barIsVisible()) return false;
  return pointInside(win.getBounds(), screen.getCursorScreenPoint(), 12);
}

/* Keep a dropped module window off the bar seal, so it cannot cover it. */
function pushModuleOffBar(entry) {
  if (!entry || !entry.win || entry.win.isDestroyed()) return;
  const bar = barWindowBounds();
  if (!bar) return;
  if (entry.lastPushAt && Date.now() - entry.lastPushAt < 300) return;
  const bounds = entry.win.getBounds();
  const pad = 6;
  const overlaps =
    bounds.x < bar.x + bar.width + pad &&
    bounds.x + bounds.width > bar.x - pad &&
    bounds.y < bar.y + bar.height + pad &&
    bounds.y + bounds.height > bar.y - pad;
  if (!overlaps) return;
  const area = activeDisplay().workArea;
  const y = Math.min(
    Math.max(area.y, bar.y + bar.height + 10),
    Math.max(area.y, area.y + area.height - bounds.height)
  );
  if (Math.abs(y - bounds.y) < 2) return;
  entry.lastPushAt = Date.now();
  entry.armAt = Date.now() + 220;
  programmaticMoveUntil = Date.now() + 160;
  try {
    entry.win.setPosition(bounds.x, Math.round(y));
    entry.restBounds = entry.win.getBounds();
  } catch (err) {
    /* the window is closing */
  }
}

function sendBarDrop(active, id) {
  if (!win || win.isDestroyed()) return;
  const wc = win.webContents;
  if (!wc || wc.isDestroyed()) return;
  try {
    wc.send('overlay:bar-drop', { active: Boolean(active), module: active ? id : null });
  } catch (err) {
    /* the card window is closing */
  }
}

/* Hide first, then close, and stop the drop watcher, so no late move event
   reaches a destroyed window. */
function dropModuleToBar(entry, id) {
  if (!entry || !entry.win || entry.win.isDestroyed()) return;
  entry.armAt = Number.MAX_SAFE_INTEGER;
  clearTimeout(entry.dropTimer);
  entry.dropTimer = null;
  entry.dragIdle = null;
  entry.overBar = false;
  sendBarDrop(false, id);
  try {
    entry.win.hide();
  } catch (err) {
    /* the window is already gone */
  }
  closeModuleWindow(id);
}

function clearModuleDrop(entry, id) {
  if (!entry) return;
  clearTimeout(entry.dropTimer);
  entry.dropTimer = null;
  clearTimeout(entry.dragIdle);
  entry.dragIdle = null;
  if (entry.overBar) {
    entry.overBar = false;
    sendBarDrop(false, id);
  }
}

function moduleMovedByHand(entry) {
  if (!entry.restBounds) return false;
  if (!entry.win || entry.win.isDestroyed()) return false;
  const now = entry.win.getBounds();
  return Math.abs(now.x - entry.restBounds.x) > 18 || Math.abs(now.y - entry.restBounds.y) > 18;
}

/* The bar shows a drop highlight while the window sits over it. When the
   window stops moving there, close it: the closed handler tells the card
   window, and the card window puts the module back on the bar. */
function watchModuleDrop(entry, id) {
  const mw = entry.win;
  const track = () => {
    if (mw.isDestroyed() || !entry.armAt || Date.now() < entry.armAt) return;
    if (!moduleMovedByHand(entry)) return;
    /* Lift the window header while it is on the move. */
    try {
      mw.webContents.send('module:drag', true);
    } catch (err) {
      /* the window is closing */
    }
    clearTimeout(entry.dragIdle);
    entry.dragIdle = setTimeout(() => {
      entry.dragIdle = null;
      if (mw.isDestroyed()) return;
      try {
        mw.webContents.send('module:drag', false);
      } catch (err) {
        /* the window is closing */
      }
    }, 240);
    const over = moduleOverBar(id);
    if (over !== entry.overBar) {
      entry.overBar = over;
      sendBarDrop(over, id);
    }
    clearTimeout(entry.dropTimer);
    entry.dropTimer = null;
    if (!over) return;
    entry.dropTimer = setTimeout(() => {
      entry.dropTimer = null;
      if (mw.isDestroyed() || moduleWins.get(id) !== entry || entry.armAt === Number.MAX_SAFE_INTEGER) return;
      if (Date.now() < entry.armAt) return;
      if (!moduleOverBar(id)) return;
      dropModuleToBar(entry, id);
    }, 220);
  };
  mw.on('move', track);
  /* Some systems only send one move at the end of a native drag. */
  mw.on('moved', () => {
    if (mw.isDestroyed() || !entry.armAt || Date.now() < entry.armAt) return;
    if (!moduleMovedByHand(entry)) return;
    if (moduleOverBar(id)) {
      clearTimeout(entry.dropTimer);
      entry.dropTimer = null;
      entry.overBar = false;
      sendBarDrop(false, id);
      /* Never destroy a window inside its own move event. */
      setTimeout(() => {
        if (moduleWins.get(id) !== entry || mw.isDestroyed()) return;
        dropModuleToBar(entry, id);
      }, 0);
      return;
    }
    pushModuleOffBar(entry);
  });
}

/* A new module window grows out of the chip it came from, so it does not
   jump to the pointer at full size. */
function animateModuleIn(entry, from, targetOpacity) {
  const mw = entry.win;
  if (!mw || mw.isDestroyed()) return;
  /* The open tween must never count as a hand drag or a bar drop. */
  entry.armAt = Date.now() + 900;
  entry.overBar = false;
  clearTimeout(entry.dropTimer);
  entry.dropTimer = null;
  const target = mw.getBounds();
  /* No chip point (detach from settings): appear in place, do not fly in
     from the top-left corner of the screen. */
  const grabX = from && from.x !== undefined && from.x !== null ? Number(from.x) : NaN;
  const grabY = from && from.y !== undefined && from.y !== null ? Number(from.y) : NaN;
  const opacity = Math.min(1, Math.max(0.3, targetOpacity));
  if (!Number.isFinite(grabX) || !Number.isFinite(grabY)) {
    mw.setOpacity(opacity);
    entry.armAt = Date.now() + 300;
    entry.restBounds = target;
    return;
  }
  const startWidth = Math.max(120, Math.round(target.width * 0.86));
  const startHeight = Math.max(80, Math.round(target.height * 0.86));
  const start = {
    x: Math.round(grabX - startWidth / 2),
    y: Math.round(grabY - startHeight / 2),
    width: startWidth,
    height: startHeight,
  };
  const fromOpacity = Math.min(1, Math.max(0.3, opacity * 0.35));
  mw.setBounds(start);
  mw.setOpacity(fromOpacity);
  const startedAt = Date.now();
  const duration = 190;
  const timer = setInterval(() => {
    if (mw.isDestroyed()) {
      clearInterval(timer);
      return;
    }
    const t = Math.min(1, (Date.now() - startedAt) / duration);
    const e = easeOutCubic(t);
    try {
      mw.setBounds({
        x: Math.round(start.x + (target.x - start.x) * e),
        y: Math.round(start.y + (target.y - start.y) * e),
        width: Math.max(120, Math.round(start.width + (target.width - start.width) * e)),
        height: Math.max(80, Math.round(start.height + (target.height - start.height) * e)),
      });
      mw.setOpacity(fromOpacity + (opacity - fromOpacity) * e);
    } catch (err) {
      clearInterval(timer);
      return;
    }
    if (t >= 1) {
      clearInterval(timer);
      if (mw.isDestroyed()) return;
      mw.setBounds(target);
      mw.setOpacity(opacity);
      entry.restBounds = target;
      entry.armAt = Date.now() + 260;
    }
  }, 16);
}

function openModuleWindow(id, rawConfig, from) {
  const size = MODULE_WINDOW_SIZES[id];
  if (!size) return null;
  const cfg = moduleConfig(rawConfig);
  const existing = moduleWins.get(id);
  if (existing && !existing.win.isDestroyed()) {
    existing.config = cfg;
    applyModuleWindowConfig(id);
    existing.win.showInactive();
    return existing.win.getBounds();
  }

  const area = activeDisplay().workArea;
  const width = Math.max(180, Math.min(cfg.w || size.width, area.width - 20));
  const height = Math.max(110, Math.min(cfg.h || size.height, area.height - 20));
  const wantedX = cfg.x == null ? area.x + area.width - width - 28 : cfg.x;
  const wantedY = cfg.y == null ? area.y + 110 + moduleWins.size * 34 : cfg.y;
  /* Restored module windows stay on a visible display even if a monitor was removed. */
  const placed = clampBoundsToDisplays({ x: wantedX, y: wantedY, width, height }, screen.getAllDisplays());
  const x = placed.x;
  const y = placed.y;

  const mw = new BrowserWindow({
    x,
    y,
    width,
    height,
    minWidth: 180,
    minHeight: 110,
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    resizable: true,
    maximizable: false,
    fullscreenable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    hasShadow: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload-module.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
      additionalArguments: [`--overlay-module=${id}`],
    },
  });

  const entry = {
    win: mw,
    config: cfg,
    armAt: Date.now() + 1200,
    restBounds: null,
    overBar: false,
    dropTimer: null,
    dragIdle: null,
    lastPushAt: 0,
    silent: false,
    closedNotified: false,
  };
  moduleWins.set(id, entry);
  moduleAuto.set(id, { armed: true, timer: null, active: null });

  mw.setAlwaysOnTop(true, 'screen-saver');
  mw.loadFile(path.join(__dirname, '..', 'app', 'module.html'), { query: { m: id } });

  mw.once('ready-to-show', () => {
    if (mw.isDestroyed() || moduleWins.get(id) !== entry) return;
    mw.setIgnoreMouseEvents(false);
    animateModuleIn(entry, from, cfg.opacity);
    mw.showInactive();
    if (win && !win.isDestroyed()) win.webContents.send('overlay:module-open', { module: id });
  });

  const report = () => {
    if (moduleWins.get(id) !== entry || mw.isDestroyed()) return;
    const wc = mw.webContents;
    if (!wc || wc.isDestroyed()) return;
    clearTimeout(moduleBoundsTimers.get(id));
    moduleBoundsTimers.set(
      id,
      setTimeout(() => {
        if (!mw.isDestroyed() && !wc.isDestroyed() && win && !win.isDestroyed()) {
          win.webContents.send('overlay:module-bounds', { module: id, bounds: mw.getBounds() });
        }
      }, 150)
    );
  };
  mw.on('moved', report);
  mw.on('resized', report);
  watchModuleDrop(entry, id);
  mw.on('closed', () => {
    if (moduleWins.get(id) === entry) moduleWins.delete(id);
    if (id === 'timer') moduleTimerRunning = false;
    try {
      clearModuleDrop(entry, id);
    } catch (err) {
      /* timers are already cleared */
    }
    entry.dropTimer = null;
    entry.dragIdle = null;
    const state = moduleAuto.get(id);
    if (state) clearTimeout(state.timer);
    moduleAuto.delete(id);
    clearTimeout(moduleBoundsTimers.get(id));
    moduleBoundsTimers.delete(id);
    if (!entry.closedNotified) {
      entry.closedNotified = true;
      if (!entry.silent) notifyModuleClosed(id);
    }
  });

  return mw.getBounds();
}

function notifyModuleClosed(id) {
  if (!win || win.isDestroyed()) return;
  const wc = win.webContents;
  if (!wc || wc.isDestroyed()) return;
  try {
    wc.send('overlay:module-closed', { module: id });
  } catch (err) {
    /* the card window is closing */
  }
}

function closeModuleWindow(id, options) {
  const key = String(id || '');
  const entry = moduleWins.get(key);
  if (!entry) return false;
  const opts = options && typeof options === 'object' ? options : {};
  moduleWins.delete(key);
  if (key === 'timer') moduleTimerRunning = false;
  clearTimeout(entry.dropTimer);
  clearTimeout(entry.dragIdle);
  entry.dropTimer = null;
  entry.dragIdle = null;
  try {
    clearModuleDrop(entry, key);
  } catch (err) {
    /* timers are already cleared */
  }
  const state = moduleAuto.get(key);
  if (state) clearTimeout(state.timer);
  moduleAuto.delete(key);
  clearTimeout(moduleBoundsTimers.get(key));
  moduleBoundsTimers.delete(key);
  entry.silent = opts.notify === false;
  if (!entry.win || entry.win.isDestroyed()) {
    if (!entry.closedNotified) {
      entry.closedNotified = true;
      if (!entry.silent) notifyModuleClosed(key);
    }
    return true;
  }
  try {
    entry.win.destroy();
  } catch (err) {
    try {
      entry.win.close();
    } catch (closeErr) {
      /* the window is already gone */
    }
  }
  return true;
}

function closeAllModuleWindows() {
  Array.from(moduleWins.keys()).forEach((id) => closeModuleWindow(id));
}

function restoreModuleHover(id) {
  const entry = moduleWins.get(id);
  const state = moduleAuto.get(id);
  if (!entry || !state) return;
  state.active = null;
  if (entry.win.isDestroyed()) return;
  entry.win.setOpacity(Math.min(1, Math.max(0.3, entry.config.opacity)));
  entry.win.setIgnoreMouseEvents(false);
}

/* Move a detached module window to an edge of its display work area. */
function snapModuleWindow(id, edge) {
  const entry = moduleWins.get(String(id || ''));
  if (!entry || !entry.win || entry.win.isDestroyed()) return null;
  const mw = entry.win;
  const bounds = mw.getBounds();
  let area = null;
  try {
    const display = typeof screen.getDisplayMatching === 'function' ? screen.getDisplayMatching(bounds) : activeDisplay();
    area = (display || activeDisplay()).workArea;
  } catch (err) {
    area = activeDisplay().workArea;
  }
  const gap = 8;
  const next = { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height };
  const key = String(edge || '');
  if (key === 'left') next.x = area.x + gap;
  else if (key === 'right') next.x = area.x + area.width - bounds.width - gap;
  else if (key === 'center') next.x = area.x + Math.round((area.width - bounds.width) / 2);
  else if (key === 'top') next.y = area.y + gap;
  else if (key === 'bottom') next.y = area.y + area.height - bounds.height - gap;
  else return null;
  const placed = clampBoundsToDisplays(next, screen.getAllDisplays());
  mw.setBounds(placed);
  entry.restBounds = placed;
  return mw.getBounds();
}

function pollModuleAuto() {
  if (!moduleWins.size) return;
  const point = screen.getCursorScreenPoint();
  moduleWins.forEach((entry, id) => {
    const state = moduleAuto.get(id);
    const mw = entry.win;
    if (!state || mw.isDestroyed() || !mw.isVisible()) return;
    const cfg = entry.config;

    /* A locked screen or a running timer in the detached Timer window keeps
       that window at full. */
    if (autoLocked || (id === 'timer' && moduleTimerRunning)) {
      state.armed = true;
      clearTimeout(state.timer);
      state.timer = null;
      if (state.active) restoreModuleHover(id);
      return;
    }

    /* A window the user is working in stays at full size. This also stops
       the dim while a text field inside it has focus. */
    if (mw.isFocused()) {
      state.armed = true;
      clearTimeout(state.timer);
      state.timer = null;
      if (state.active) restoreModuleHover(id);
      return;
    }

    if (cfg.action === 'off') {
      if (state.active) restoreModuleHover(id);
      return;
    }

    if (pointInside(mw.getBounds(), point)) {
      state.armed = true;
      clearTimeout(state.timer);
      state.timer = null;
      if (state.active) restoreModuleHover(id);
      return;
    }
    if (!state.armed || state.active || state.timer) return;

    state.timer = setTimeout(() => {
      state.timer = null;
      if (mw.isDestroyed()) return;
      if (pointInside(mw.getBounds(), screen.getCursorScreenPoint())) return;
      const live = moduleWins.get(id);
      if (!live) return;
      const action = live.config.action;
      if (action === 'dim') {
        mw.setOpacity(moduleDimOpacity(live.config));
        mw.setIgnoreMouseEvents(true, { forward: true });
        state.active = 'dim';
      } else if (action === 'click') {
        mw.setIgnoreMouseEvents(true, { forward: true });
        state.active = 'click';
      }
    }, cfg.delayMs);
  });
}

function broadcastModules(payload) {
  if (!payload || typeof payload !== 'object') return;
  if (payload.timer && Array.isArray(payload.timer.timers)) {
    moduleTimerRunning = payload.timer.timers.some((item) => Boolean(item && item.running));
  }
  moduleWins.forEach((entry, id) => {
    if (!entry || !entry.win || entry.win.isDestroyed()) return;
    const wc = entry.win.webContents;
    if (!wc || wc.isDestroyed()) return;
    const data = payload[id];
    if (!data) return;
    try {
      wc.send('module:data', data);
    } catch (err) {
      /* the window is closing */
    }
  });
}

function forwardAlertAction(action, minutes) {
  if (!win || win.isDestroyed()) return;
  if (action === 'show') restoreFull();
  win.webContents.send('overlay:alert-action', {
    action: action === 'snooze' ? 'snooze' : action === 'show' ? 'show' : 'dismiss',
    minutes: Math.max(1, Math.min(120, Number(minutes) || 5)),
  });
}

/* ---------- Stopwatch hotkey ---------- */

function registerStopwatchHotkey(accel) {
  if (accel === stopwatchAccel) return true;
  try {
    const handler = () => {
      if (win && !win.isDestroyed()) win.webContents.send('overlay:stopwatch-toggle');
    };
    const ok = accel ? globalShortcut.register(accel, handler) : true;
    if (!ok) return false;
    if (stopwatchAccel && globalShortcut.isRegistered(stopwatchAccel)) {
      globalShortcut.unregister(stopwatchAccel);
    }
    stopwatchAccel = accel || null;
    return true;
  } catch (err) {
    console.warn('Could not register the stopwatch hotkey.', err);
    return false;
  }
}

/* ---------- Focus hotkey ---------- */

function registerFocusHotkey(accel) {
  if (accel === focusAccel) return true;
  try {
    const ok = accel ? globalShortcut.register(accel, restoreFull) : true;
    if (!ok) return false;
    if (focusAccel && globalShortcut.isRegistered(focusAccel)) {
      globalShortcut.unregister(focusAccel);
    }
    focusAccel = accel || null;
    return true;
  } catch (err) {
    console.warn('Could not register the focus hotkey.', err);
    return false;
  }
}

function registerFocusPauseHotkey(accel) {
  if (accel === focusPauseAccel) return true;
  try {
    const handler = () => sendFocusPause(15);
    const ok = accel ? globalShortcut.register(accel, handler) : true;
    if (!ok) return false;
    if (focusPauseAccel && globalShortcut.isRegistered(focusPauseAccel)) {
      globalShortcut.unregister(focusPauseAccel);
    }
    focusPauseAccel = accel || null;
    return true;
  } catch (err) {
    console.warn('Could not register the focus pause hotkey.', err);
    return false;
  }
}

/* ---------- Quick timer hotkey ---------- */

function registerQuickHotkey(accel) {
  if (accel === quickAccel) return true;
  try {
    const handler = () => {
      if (win && !win.isDestroyed()) win.webContents.send('overlay:quick-timer');
    };
    const ok = accel ? globalShortcut.register(accel, handler) : true;
    if (!ok) return false;
    if (quickAccel && globalShortcut.isRegistered(quickAccel)) {
      globalShortcut.unregister(quickAccel);
    }
    quickAccel = accel || null;
    return true;
  } catch (err) {
    console.warn('Could not register the quick timer hotkey.', err);
    return false;
  }
}

/* ---------- Backups and the error log ---------- */

function saveBackup(payload, fallbackReason) {
  if (!backups) return { ok: false, error: 'not-ready' };
  const data = payload && typeof payload === 'object' ? payload : {};
  const stateText = typeof data.text === 'string' ? data.text : '';
  if (data.keep !== undefined) backups.setKeep(data.keep);
  const reason = ['auto', 'manual', 'before-import', 'before-restore'].includes(data.reason) ? data.reason : fallbackReason;
  if (!stateText || stateText.length > Shared.BACKUP_LIMIT) return { ok: false, error: 'too-big' };
  if (reason === 'auto' && stateText === lastAutoState) return { ok: true, skipped: true, keep: backups.getKeep(), name: null };
  let envelope = '';
  try {
    const state = JSON.parse(stateText);
    if (!Shared.isObject(state)) return { ok: false, error: 'bad-json' };
    envelope = JSON.stringify(
      { format: Shared.BACKUP_FORMAT, version: Shared.BACKUP_VERSION, savedAt: new Date().toISOString(), reason, state },
      null,
      2
    );
  } catch (err) {
    return { ok: false, error: 'bad-json' };
  }
  const mediaIds = Array.isArray(data.media)
    ? data.media.filter((id) => typeof id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(id)).slice(0, 5000)
    : [];
  const result = backups.save(envelope, { reason, keep: data.keep, media: mediaIds });
  if (result.ok && reason === 'auto') lastAutoState = stateText;
  return result;
}

ipcMain.handle('overlay:backup-save', (_event, payload) => saveBackup(payload, 'manual'));
ipcMain.on('overlay:backup-auto', (_event, payload) => {
  saveBackup(payload, 'auto');
});
ipcMain.handle('overlay:backup-list', () => {
  if (!backups) return { ok: false, error: 'not-ready' };
  return { ok: true, keep: backups.getKeep(), dir: backups.dir(), items: backups.list() };
});
ipcMain.handle('overlay:backup-restore', (_event, name) => (backups ? backups.read(name) : { ok: false, error: 'not-ready' }));
ipcMain.handle('overlay:backup-restore-media', (_event, name) => (backups ? backups.restoreMedia(name) : { ok: false, error: 'not-ready' }));
ipcMain.handle('overlay:backup-delete', (_event, name) => (backups ? backups.remove(name) : { ok: false, error: 'not-ready' }));
ipcMain.handle('overlay:backup-config', (_event, keep) => (backups ? backups.setKeep(keep) : { ok: false, error: 'not-ready' }));
ipcMain.handle('overlay:backup-open', async () => {
  if (!backups) return { ok: false, error: 'not-ready' };
  try {
    const error = await shell.openPath(backups.dir());
    return { ok: !error, error: error || '' };
  } catch (err) {
    return { ok: false, error: 'open' };
  }
});
ipcMain.on('overlay:log-error', (_event, info) => {
  if (backups) backups.appendLog('renderer', info);
});
ipcMain.handle('overlay:error-log', () => (backups ? backups.readLog() : { ok: false, text: '' }));
ipcMain.handle('overlay:error-log-clear', () => (backups ? backups.clearLog() : { ok: false }));

/* ---------- Updates ---------- */

ipcMain.handle('overlay:update-status', () => ({ ok: true, status: updater.status() }));
ipcMain.handle('overlay:update-check', () => updater.check());
ipcMain.handle('overlay:update-download', () => updater.download());
ipcMain.handle('overlay:update-install', (_event, options) => updater.install(options && typeof options === 'object' ? options : {}));
ipcMain.handle('overlay:update-auto', (_event, config) => ({ ok: true, status: updater.setAutoCheck(config && typeof config === 'object' ? config : {}) }));

/* ---------- Data move (Update panel) ---------- */

/* Close the app, then open it again. The next start runs the move before the
   window opens. app.quit() lets the page save its state first. */
function finishDataMove() {
  try {
    if (typeof app.relaunch === 'function') app.relaunch();
  } catch (err) {
    /* quit still runs */
  }
  app.quit();
}

function showMigrationFailure() {
  const failure = migrationFailure;
  migrationFailure = null;
  if (!failure) return;
  try {
    if (backups) backups.appendLog('data', { where: 'migration', message: `Data move failed (${failure.code}): ${failure.message || ''}`.slice(0, 300) });
  } catch (err) {
    /* logging must never stop the app */
  }
  if (typeof dialog.showMessageBox !== 'function') return;
  const owner = win && !win.isDestroyed() ? win : null;
  const options = {
    type: 'error',
    title: 'Overlay data move failed',
    message: 'Overlay could not move your data to the new folder.',
    detail: `Overlay still uses the old folder.${failure.target ? ` New folder: ${failure.target}` : ''}`,
    buttons: ['OK'],
    noLink: true,
  };
  try {
    const reply = owner ? dialog.showMessageBox(owner, options) : dialog.showMessageBox(options);
    if (reply && typeof reply.catch === 'function') reply.catch(() => {});
  } catch (err) {
    /* the window may have closed */
  }
}

ipcMain.handle('overlay:update-migrate', async (_event, options) => {
  const toDefault = Boolean(options && typeof options === 'object' && options.toDefault === true);
  const owner = win && !win.isDestroyed() ? win : null;
  const currentDataDir = dataLocation.dataDir || DataMove.cleanPath(safeAppPath('userData'));
  if (!currentDataDir) return { ok: false, error: 'write' };
  /* The moved folder is not there (for example, the drive is unplugged). Do not
     replace the pointer: the data on the drive must stay reachable. */
  if (dataLocation.missingDir) return { ok: false, error: 'missing' };
  if (DataMove.readPlan(currentDataDir)) return { ok: false, error: 'pending' };
  const currentCacheBase = dataLocation.cacheBase || defaultCacheBase;
  const currentCacheDir = currentCacheBase ? path.join(currentCacheBase, updaterCacheName) : '';
  let pickedTarget = '';
  if (toDefault) {
    if (!dataLocation.migrated) return { ok: false, error: 'same' };
    pickedTarget = defaultDataDir;
  } else {
    const pickOptions = {
      title: 'Choose a folder for Overlay data',
      defaultPath: path.dirname(currentDataDir),
      properties: ['openDirectory', 'createDirectory'],
    };
    let picked = null;
    try {
      picked = owner ? await dialog.showOpenDialog(owner, pickOptions) : await dialog.showOpenDialog(pickOptions);
    } catch (err) {
      return { ok: false, error: 'dialog' };
    }
    if (!picked || picked.canceled || !Array.isArray(picked.filePaths) || !picked.filePaths.length) return { ok: false, canceled: true };
    pickedTarget = picked.filePaths[0];
  }
  const check = DataMove.validateTarget(pickedTarget, {
    currentDataDir,
    defaultDataDir,
    installDir: appInstallDir,
    currentCacheDir,
    platform: process.platform,
  });
  if (!check.ok) return { ok: false, error: check.error };
  const target = check.target;
  if (typeof dialog.showMessageBox === 'function') {
    const back = toDefault || check.reset;
    const confirmOptions = back
      ? {
          type: 'question',
          title: 'Move Overlay data back',
          message: 'Move all Overlay data back to the default folder?',
          detail: `Overlay copies settings and app data, backups, note images, error log and update downloads back to:\n${target}\n\nOverlay restarts and then uses the default folder. The old files are removed after a full copy. Old leftovers in the default folder are replaced. The Overlay program stays where it is.`,
          buttons: ['Move back and restart', 'Cancel'],
          defaultId: 0,
          cancelId: 1,
          noLink: true,
        }
      : {
          type: 'question',
          title: 'Migrate Overlay data',
          message: 'Move all Overlay data to this folder?',
          detail: `Overlay copies settings and app data, backups, note images, error log and update downloads to:\n${target}\n\nOverlay restarts and then uses the new folder. The old files are removed after a full copy. The Overlay program stays where it is.`,
          buttons: ['Migrate and restart', 'Cancel'],
          defaultId: 0,
          cancelId: 1,
          noLink: true,
        };
    let answer = null;
    try {
      answer = owner ? await dialog.showMessageBox(owner, confirmOptions) : await dialog.showMessageBox(confirmOptions);
    } catch (err) {
      return { ok: false, error: 'dialog' };
    }
    if (!answer || Number(answer.response) !== 0) return { ok: false, canceled: true };
  }
  const ready = DataMove.preparePlan({
    currentDataDir,
    target,
    currentCacheBase,
    cacheName: updaterCacheName,
  });
  if (!ready.ok) return { ok: false, error: ready.error };
  setTimeout(finishDataMove, 400);
  return { ok: true, target, restarting: true };
});

/* ---------- 2.23 add-on bridges ---------- */

ipcMain.handle('overlay:snap-window', (_event, zone) => snapMainWindow(zone));
ipcMain.handle('overlay:module-snap', (_event, id, edge) => snapModuleWindow(id, edge));
ipcMain.handle('overlay:focus-pause-hotkey', (_event, accel) => registerFocusPauseHotkey(String(accel || '')));
ipcMain.on('overlay:tray-tooltip', (_event, text) => {
  if (tray && !tray.isDestroyed()) tray.setToolTip(String(text || '').trim().slice(0, 180) || 'Overlay');
});
ipcMain.on('overlay:bar-peek', (_event, on) => {
  barPeekOn = Boolean(on);
});
ipcMain.on('overlay:restore-full', () => restoreFull());
ipcMain.on('overlay:auto-preview', (_event, value) => setAutoPreview(value));

/* ---------- IPC ---------- */

ipcMain.handle('overlay:move', (_event, step) => moveWindow(step === -1 ? -1 : 1));

let dragStartPoint = null;
let dragStartBounds = null;
ipcMain.on('overlay:drag-start', (_event, point) => {
  if (!win || win.isDestroyed()) return;
  dragStartPoint = { x: Number(point && point.x) || 0, y: Number(point && point.y) || 0 };
  dragStartBounds = win.getBounds();
});
ipcMain.on('overlay:drag-move', (_event, point) => {
  if (!win || win.isDestroyed() || !dragStartPoint || !dragStartBounds) return;
  const dx = Math.round((Number(point && point.x) || 0) - dragStartPoint.x);
  const dy = Math.round((Number(point && point.y) || 0) - dragStartPoint.y);
  win.setPosition(dragStartBounds.x + dx, dragStartBounds.y + dy);
});
ipcMain.on('overlay:drag-end', () => {
  dragStartPoint = null;
  dragStartBounds = null;
});
ipcMain.handle('overlay:info', () => displayInfo());
ipcMain.handle('overlay:copy', (_event, text) => {
  clipboard.writeText(typeof text === 'string' ? text.slice(0, 200000) : '');
  return true;
});

/* Backups are plain JSON files. Notes with images make the export file larger;
   the text-only limit still keeps huge junk out. */
const BACKUP_LIMIT = Shared.BACKUP_LIMIT;
ipcMain.handle('overlay:export-data', async (_event, payload) => {
  const data = payload && typeof payload === 'object' ? payload : {};
  const text = typeof data.text === 'string' ? data.text : '';
  const mediaMap = data.media && typeof data.media === 'object' && !Array.isArray(data.media) ? data.media : null;
  const limit = mediaMap ? EXPORT_LIMIT : BACKUP_LIMIT;
  if (!text || text.length > limit) return { ok: false, error: 'too-big' };
  let body = text;
  if (mediaMap) {
    try {
      const envelope = JSON.parse(text);
      if (!envelope || typeof envelope !== 'object' || Array.isArray(envelope)) return { ok: false, error: 'bad-json' };
      envelope.media = mediaMap;
      body = JSON.stringify(envelope, null, 2);
    } catch (err) {
      return { ok: false, error: 'bad-json' };
    }
    if (body.length > EXPORT_LIMIT) return { ok: false, error: 'too-big' };
  }
  const name = backupExportName(data.name);
  const owner = win && !win.isDestroyed() ? win : null;
  const options = {
    title: 'Export backup',
    defaultPath: exportDefaultPath(name),
    filters: [{ name: 'JSON backup', extensions: ['json'] }],
  };
  try {
    const picked = owner ? await dialog.showSaveDialog(owner, options) : await dialog.showSaveDialog(options);
    if (!picked || picked.canceled || !picked.filePath) return { ok: false, canceled: true };
    fs.writeFileSync(picked.filePath, body, 'utf8');
    rememberExportDir(picked.filePath);
    return { ok: true, name: path.basename(picked.filePath) };
  } catch (err) {
    return { ok: false, error: 'write' };
  }
});
ipcMain.handle('overlay:import-data', async () => {
  const owner = win && !win.isDestroyed() ? win : null;
  const options = {
    title: 'Import backup',
    properties: ['openFile'],
    filters: [{ name: 'JSON backup', extensions: ['json'] }],
  };
  try {
    const picked = owner ? await dialog.showOpenDialog(owner, options) : await dialog.showOpenDialog(options);
    if (!picked || picked.canceled || !Array.isArray(picked.filePaths) || !picked.filePaths.length) return { ok: false, canceled: true };
    const file = picked.filePaths[0];
    const stat = fs.statSync(file);
    if (!stat.isFile()) return { ok: false, error: 'read' };
    if (stat.size > EXPORT_LIMIT) return { ok: false, error: 'too-big' };
    const text = fs.readFileSync(file, 'utf8');
    if (text.length > EXPORT_LIMIT) return { ok: false, error: 'too-big' };
    /* Files over the plain backup limit need a media map, not random junk. */
    if (text.length > BACKUP_LIMIT && !/"media"\s*:/.test(text)) return { ok: false, error: 'too-big' };
    return { ok: true, text, name: path.basename(file) };
  } catch (err) {
    return { ok: false, error: 'read' };
  }
});
ipcMain.handle('overlay:mode', (_event, mode, animate) => {
  const wanted = mode === 'bar' || mode === 'bar-open' || mode === 'bar-mini' ? mode : 'card';
  return setWindowMode(wanted, animate !== false);
});
ipcMain.handle('overlay:red-alert', (_event, payload) => alerts.showRed(payload || {}));
ipcMain.on('overlay:red-stop', () => alerts.hideRed());
ipcMain.handle('overlay:pin', (_event, on) => {
  if (!win || win.isDestroyed()) return false;
  pinnedOnTop = Boolean(on);
  win.setAlwaysOnTop(pinnedOnTop, 'screen-saver');
  return pinnedOnTop;
});
ipcMain.handle('overlay:fade-start', (_event, payload) => {
  alerts.show(payload || {});
  return true;
});
ipcMain.handle('overlay:alert', (_event, payload) => {
  alerts.show(payload || {});
  return true;
});
ipcMain.handle('overlay:alert-preview', (_event, payload) => {
  alerts.show({ ...(payload || {}), leadMs: 0, endsAt: Date.now(), fadeMs: 1500 }, { preview: true });
  return true;
});
ipcMain.on('alert:action', (_event, action, minutes) => {
  alerts.hide();
  forwardAlertAction(action, minutes);
});
ipcMain.handle('overlay:hotkey', (_event, accel) => registerStopwatchHotkey(String(accel || '')));
ipcMain.handle('overlay:focus-hotkey', (_event, accel) => registerFocusHotkey(String(accel || '')));
ipcMain.handle('overlay:quick-hotkey', (_event, accel) => registerQuickHotkey(String(accel || '')));
ipcMain.handle('overlay:auto', (_event, config) => setAutoConfig(config));
ipcMain.handle('overlay:auto-test', () => {
  if (autoAction === 'off') return { ok: false, reason: 'off', ...autoStatePayload() };
  if (autoActive) restoreFull();
  const ok = applyAutoAction();
  return { ok, reason: ok ? '' : 'unavailable', ...autoStatePayload() };
});
ipcMain.on('overlay:auto-pause', (_event, on) => autoPause(on));
ipcMain.handle('overlay:idle', () => {
  try {
    return powerMonitor.getSystemIdleTime();
  } catch (err) {
    console.warn('Could not read the system idle time.', err);
    return 0;
  }
});
ipcMain.handle('overlay:passthrough', (_event, on) => {
  if (win && !win.isDestroyed()) win.setIgnoreMouseEvents(Boolean(on), { forward: true });
  return Boolean(on);
});
ipcMain.on('overlay:fade-stop', () => alerts.hideCard());
ipcMain.on('overlay:restore', () => {
  if (!win || win.isDestroyed()) return;
  win.restore();
  win.show();
  win.focus();
});
ipcMain.on('overlay:minimize', () => {
  if (win && !win.isDestroyed()) win.minimize();
});
ipcMain.on('overlay:close', () => {
  if (win && !win.isDestroyed()) win.close();
});
ipcMain.on('overlay:quit', () => {
  quitting = true;
  app.quit();
});
ipcMain.on('overlay:hide', () => hideByUser());
ipcMain.on('overlay:hide-now', () => {
  clearTimeout(autoHideTimer);
  ghost.hide();
  if (win && !win.isDestroyed()) win.hide();
});
ipcMain.handle('overlay:module-detach', (_event, payload) => {
  const data = payload || {};
  return openModuleWindow(String(data.module || ''), data.config, data.from || null);
});
ipcMain.handle('overlay:module-attach', (_event, id) => closeModuleWindow(String(id || ''), { notify: false }));
ipcMain.on('overlay:bar-drag-start', (_event, payload) => {
  const data = payload && typeof payload === 'object' ? payload : {};
  const point = dragPoint(data.point);
  if (!point) return;
  ghost.show(data.label, point);
});
ipcMain.on('overlay:bar-drag-move', (_event, point) => {
  const next = dragPoint(point);
  if (next) ghost.move(next);
});
ipcMain.on('overlay:bar-drag-end', () => ghost.hide());
ipcMain.handle('overlay:bar-anchor', (_event, anchor) => {
  const source = anchor && typeof anchor === 'object' ? anchor : null;
  barAnchor =
    source && Number.isFinite(Number(source.x)) && Number.isFinite(Number(source.y))
      ? { x: Math.round(Number(source.x)), y: Math.round(Number(source.y)) }
      : null;
  if (
    win &&
    !win.isDestroyed() &&
    (windowMode === 'bar' || windowMode === 'bar-mini' || windowMode === 'bar-open')
  ) {
    applyBounds(barGeometry(windowMode), false);
  }
  return win && !win.isDestroyed() ? win.getBounds() : null;
});
ipcMain.handle('overlay:bar-anchor-get', () => (win && !win.isDestroyed() ? win.getBounds() : null));
ipcMain.handle('overlay:bar-height', (_event, height) => {
  const raw = Number(height);
  if (!Number.isFinite(raw) || raw <= 0) return barWindowBounds();
  const next = Math.max(BAR_HEIGHT, Math.min(Math.round(raw), 2000));
  if (next === barChromeHeight) return barWindowBounds();
  barChromeHeight = next;
  if (win && !win.isDestroyed() && windowMode === 'bar') {
    const target = barGeometry('bar');
    if (!retargetBounds(target)) applyBounds(target, false);
  }
  return barWindowBounds();
});
ipcMain.handle('overlay:module-config', (_event, id, config) => {
  const key = String(id || '');
  const entry = moduleWins.get(key);
  if (!entry) return false;
  entry.config = moduleConfig(config);
  applyModuleWindowConfig(key);
  return true;
});
ipcMain.on('overlay:module-sync', (_event, payload) => broadcastModules(payload));
ipcMain.on('module:action', (_event, payload) => {
  if (win && !win.isDestroyed()) win.webContents.send('overlay:module-action', payload);
});
ipcMain.on('module:close', (_event, id) => closeModuleWindow(String(id || '')));

/* ---------- Notes: media files, links, browsers, big view ---------- */

ipcMain.handle('overlay:media-save', (_event, id, dataUrl) => (media ? media.save(id, dataUrl) : { ok: false, error: 'not-ready' }));
ipcMain.handle('overlay:media-load', (_event, id) => (media ? media.read(id) : { ok: false, error: 'not-ready' }));
ipcMain.handle('overlay:media-delete', (_event, id) => (media ? media.remove(id) : { ok: false, error: 'not-ready' }));
ipcMain.handle('overlay:media-cleanup', (_event, usedIds) =>
  media ? media.cleanupOrphans(Array.isArray(usedIds) ? usedIds.slice(0, 20000) : []) : { ok: false, error: 'not-ready' }
);

/* Open a web link in the default browser or in the picked browser program. */
ipcMain.handle('overlay:open-link', async (_event, payload) => {
  const data = payload && typeof payload === 'object' ? payload : {};
  const url = String(data.url || '').trim();
  if (!url || url.length > 4096 || !/^https?:\/\/[^\s]+$/i.test(url)) return { ok: false, error: 'url' };
  const browser = BROWSER_KEYS.includes(data.browser) ? data.browser : 'default';
  let fallback = false;
  let launchError = '';
  if (browser !== 'default') {
    const exe = typeof data.path === 'string' ? data.path.trim() : '';
    let usable = false;
    if (exe && exe.length <= 500 && exe.indexOf('\u0000') < 0) {
      try {
        usable = fs.statSync(exe).isFile();
      } catch (err) {
        usable = false;
      }
    }
    if (usable) {
      try {
        const child = spawn(exe, [url], { detached: true, stdio: 'ignore' });
        if (child && typeof child.on === 'function') child.on('error', () => {});
        if (child && typeof child.unref === 'function') child.unref();
        return { ok: true, browser, launched: true, fallback: false };
      } catch (err) {
        launchError = 'launch';
      }
    } else {
      launchError = 'not-found';
    }
    fallback = true;
  }
  try {
    await shell.openExternal(url);
    return { ok: true, browser: 'default', fallback, error: launchError };
  } catch (err) {
    return { ok: false, error: 'open' };
  }
});

function browserCandidates() {
  const env = process.env || {};
  const list = (items) => items.filter((p) => typeof p === 'string' && p);
  if (process.platform === 'win32') {
    const pf = env.ProgramFiles || 'C:\\Program Files';
    const pf86 = env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';
    const local = env.LOCALAPPDATA || '';
    return {
      edge: list([path.join(pf86, 'Microsoft', 'Edge', 'Application', 'msedge.exe'), path.join(pf, 'Microsoft', 'Edge', 'Application', 'msedge.exe')]),
      brave: list([
        path.join(pf, 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'),
        path.join(pf86, 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'),
        local && path.join(local, 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'),
      ]),
      chrome: list([
        path.join(pf, 'Google', 'Chrome', 'Application', 'chrome.exe'),
        path.join(pf86, 'Google', 'Chrome', 'Application', 'chrome.exe'),
        local && path.join(local, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      ]),
      firefox: list([path.join(pf, 'Mozilla Firefox', 'firefox.exe'), path.join(pf86, 'Mozilla Firefox', 'firefox.exe')]),
    };
  }
  if (process.platform === 'darwin') {
    return {
      edge: ['/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'],
      brave: ['/Applications/Brave Browser.app/Contents/MacOS/Brave Browser'],
      chrome: ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'],
      firefox: ['/Applications/Firefox.app/Contents/MacOS/firefox'],
    };
  }
  return {
    edge: ['/usr/bin/microsoft-edge', '/usr/bin/microsoft-edge-stable'],
    brave: ['/usr/bin/brave-browser', '/usr/bin/brave'],
    chrome: ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser'],
    firefox: ['/usr/bin/firefox', '/snap/bin/firefox'],
  };
}

ipcMain.handle('overlay:detect-browsers', () => {
  const lists = browserCandidates();
  const found = {};
  Object.keys(lists).forEach((key) => {
    found[key] = lists[key].find((candidate) => {
      try {
        return fs.statSync(candidate).isFile();
      } catch (err) {
        return false;
      }
    }) || '';
  });
  return { ok: true, browsers: found };
});

ipcMain.handle('overlay:browse-browser', async () => {
  const owner = win && !win.isDestroyed() ? win : null;
  const options = { title: 'Pick the browser program', properties: ['openFile'] };
  if (process.platform === 'win32') options.filters = [{ name: 'Programs', extensions: ['exe'] }];
  try {
    const picked = owner ? await dialog.showOpenDialog(owner, options) : await dialog.showOpenDialog(options);
    if (!picked || picked.canceled || !Array.isArray(picked.filePaths) || !picked.filePaths.length) return { ok: false, canceled: true };
    return { ok: true, path: picked.filePaths[0] };
  } catch (err) {
    return { ok: false, error: 'dialog' };
  }
});

function notesBigBounds(area) {
  const width = Math.max(560, Math.min(area.width - 60, 1120));
  const height = Math.max(420, Math.min(area.height - 60, 760));
  return {
    x: Math.round(area.x + (area.width - width) / 2),
    y: Math.round(area.y + (area.height - height) / 2),
    width,
    height,
  };
}

function sendFullscreenState() {
  if (win && !win.isDestroyed()) win.webContents.send('overlay:fullscreen-changed', { fullscreen: fullScreenOn });
}

/* Fullscreen covers the whole monitor (including the taskbar) and restores the old size. */
function setFullScreen(open) {
  if (!win || win.isDestroyed()) return { ok: false, error: 'offline' };
  const want = open === true;
  if (want) {
    if (windowMode !== 'card') return { ok: false, error: 'mode' };
    if (fullScreenOn) return { ok: true, fullscreen: true };
    preFullscreenBounds = win.getBounds();
    if (!notesViewOpen) cardBounds = preFullscreenBounds;
    fullScreenOn = true;
    win.setResizable(true);
    win.setMinimumSize(340, 320);
    win.setAlwaysOnTop(true, 'screen-saver');
    const area = activeDisplay().bounds;
    applyBounds({ x: area.x, y: area.y, width: area.width, height: area.height }, false);
    sendFullscreenState();
    return { ok: true, fullscreen: true };
  }
  if (!fullScreenOn) return { ok: true, fullscreen: false };
  fullScreenOn = false;
  if (win && !win.isDestroyed()) {
    const area = activeDisplay().workArea;
    if (notesViewOpen) {
      const target = notesBigBounds(area);
      win.setResizable(true);
      win.setMinimumSize(Math.min(720, target.width), Math.min(460, target.height));
      applyBounds(target, false);
    } else {
      const saved = cardBounds || preFullscreenBounds || { width: 380, height: 560 };
      const nextCard = clampCardToArea(area, saved);
      win.setMinimumSize(Math.min(340, Math.max(200, area.width - 20)), Math.min(460, Math.max(220, area.height - 20)));
      applyBounds(nextCard, false);
    }
  }
  preFullscreenBounds = null;
  if (win && !win.isDestroyed()) win.setAlwaysOnTop(pinnedOnTop, 'screen-saver');
  sendFullscreenState();
  return { ok: true, fullscreen: false };
}

/* Grow the main window into the big Notes view, then put its size back. */
function setNotesView(open) {
  if (!win || win.isDestroyed()) return { ok: false, error: 'offline' };
  if (open) {
    if (windowMode !== 'card') return { ok: false, error: 'mode' };
    const area = activeDisplay().workArea;
    if (!notesViewOpen) {
      if (!fullScreenOn) cardBounds = win.getBounds();
      notesViewOpen = true;
    }
    if (fullScreenOn) return { ok: true, bounds: win.getBounds(), fullscreen: true };
    const target = notesBigBounds(area);
    win.setResizable(true);
    win.setMinimumSize(Math.min(720, target.width), Math.min(460, target.height));
    applyBounds(target, false);
    return { ok: true, bounds: win.getBounds() };
  }
  if (notesViewOpen) {
    notesViewOpen = false;
    win.setMinimumSize(340, 460);
    if (fullScreenOn) return { ok: true, fullscreen: true };
    const area = activeDisplay().workArea;
    const target = cardBounds || { width: 380, height: 560 };
    applyBounds(clampCardToArea(area, target), false);
  }
  return { ok: true };
}
ipcMain.handle('overlay:notes-view', (_event, open) => setNotesView(open === true));
ipcMain.handle('overlay:set-fullscreen', (_event, open) => setFullScreen(open === true));

/* Plain text / Markdown / ZIP export: save dialog plus the file. */
ipcMain.handle('overlay:export-file', async (_event, payload) => {
  const data = payload && typeof payload === 'object' ? payload : {};
  const format = String(data.format || 'md');
  const isZip = format === 'zip';
  const ext = isZip ? 'zip' : format === 'txt' ? 'txt' : format === 'html' ? 'html' : format === 'json' ? 'json' : format === 'csv' ? 'csv' : 'md';
  let text = '';
  let zipBytes = null;
  if (isZip) {
    const b64 = typeof data.base64 === 'string' ? data.base64 : '';
    if (!b64 || b64.length > Math.ceil(EXPORT_LIMIT * 1.4)) return { ok: false, error: 'too-big' };
    if (/[^A-Za-z0-9+/=]/.test(b64)) return { ok: false, error: 'bad-zip' };
    zipBytes = Buffer.from(b64, 'base64');
    if (zipBytes.length < 22 || zipBytes.length > EXPORT_LIMIT) return { ok: false, error: 'too-big' };
    /* ZIP local file header PK\x03\x04 or empty archive PK\x05\x06. */
    const sig = zipBytes[0] === 0x50 && zipBytes[1] === 0x4b && ((zipBytes[2] === 0x03 && zipBytes[3] === 0x04) || (zipBytes[2] === 0x05 && zipBytes[3] === 0x06));
    if (!sig) return { ok: false, error: 'bad-zip' };
  } else {
    text = typeof data.text === 'string' ? data.text : '';
    if (!text || text.length > EXPORT_LIMIT) return { ok: false, error: 'too-big' };
  }
  let name = String(data.name || `overlay-notes.${ext}`).replace(/[^A-Za-z0-9._-]/g, '-').slice(0, 80) || `overlay-notes.${ext}`;
  if (!new RegExp(`\\.${ext}$`, 'i').test(name)) name = `${name.replace(/\.(md|txt|zip|html|json|csv)$/i, '')}.${ext}`;
  const owner = win && !win.isDestroyed() ? win : null;
  const options = {
    title:
      ext === 'zip'
        ? 'Export notes ZIP'
        : ext === 'txt'
        ? 'Export text'
        : ext === 'html'
        ? 'Export web page'
        : ext === 'json'
        ? 'Export JSON'
        : ext === 'csv'
        ? 'Export CSV'
        : 'Export note',
    defaultPath: exportDefaultPath(name),
    filters: [
      ext === 'zip'
        ? { name: 'ZIP archive', extensions: ['zip'] }
        : ext === 'txt'
        ? { name: 'Text file', extensions: ['txt'] }
        : ext === 'html'
        ? { name: 'Web page', extensions: ['html'] }
        : ext === 'json'
        ? { name: 'JSON file', extensions: ['json'] }
        : ext === 'csv'
        ? { name: 'CSV file', extensions: ['csv'] }
        : { name: 'Markdown', extensions: ['md'] },
    ],
  };
  try {
    const picked = owner ? await dialog.showSaveDialog(owner, options) : await dialog.showSaveDialog(options);
    if (!picked || picked.canceled || !picked.filePath) return { ok: false, canceled: true };
    if (isZip) fs.writeFileSync(picked.filePath, zipBytes);
    else fs.writeFileSync(picked.filePath, text, 'utf8');
    rememberExportDir(picked.filePath);
    return { ok: true, name: path.basename(picked.filePath) };
  } catch (err) {
    return { ok: false, error: 'write' };
  }
});


/* iCalendar export from the Reminders add-on: save dialog plus the .ics file. */
ipcMain.handle('overlay:save-ics', async (_event, payload) => {
  const data = payload && typeof payload === 'object' ? payload : {};
  const text = typeof data.text === 'string' ? data.text : '';
  const limit = 2 * 1024 * 1024;
  if (!text || text.length > limit) return { ok: false, error: 'too-big' };
  let name = String(data.name || 'overlay-reminders.ics').replace(/[^A-Za-z0-9._-]/g, '-').slice(0, 80) || 'overlay-reminders.ics';
  if (!/\.ics$/i.test(name)) name = `${name.replace(/\.[A-Za-z0-9]+$/, '')}.ics`;
  const owner = win && !win.isDestroyed() ? win : null;
  const options = {
    title: 'Export reminders',
    defaultPath: exportDefaultPath(name),
    filters: [{ name: 'iCalendar', extensions: ['ics'] }],
  };
  try {
    const picked = owner ? await dialog.showSaveDialog(owner, options) : await dialog.showSaveDialog(options);
    if (!picked || picked.canceled || !picked.filePath) return { ok: false, canceled: true };
    fs.writeFileSync(picked.filePath, text, 'utf8');
    return { ok: true, name: path.basename(picked.filePath) };
  } catch (err) {
    return { ok: false, error: 'write' };
  }
});

/* ---------- App lifecycle ---------- */

/* No page may open a new window or leave the app's own files. */
app.on('web-contents-created', (_event, contents) => {
  contents.setWindowOpenHandler(() => ({ action: 'deny' }));
  contents.on('will-navigate', (event, url) => {
    const target = String(url || '');
    const type = typeof contents.getType === 'function' ? contents.getType() : 'window';
    if (type === 'window') {
      /* The main window may only stay on its own index page. */
      const appIndex = pathToFileURL(path.join(__dirname, '..', 'app', 'index.html')).href;
      if (target !== appIndex && !target.startsWith(`${appIndex}#`) && !target.startsWith(`${appIndex}?`)) event.preventDefault();
      return;
    }
    if (!/^file:\/\//i.test(target)) event.preventDefault();
  });
});

/* A second launch wakes the overlay that is already open. */
const singleInstance = typeof app.requestSingleInstanceLock === 'function' ? app.requestSingleInstanceLock() : true;
if (!singleInstance) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!win || win.isDestroyed()) return;
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
  });

  app.whenReady().then(() => {
    media = createMedia({ dir: path.join(app.getPath('userData'), 'media') });
    backups = createBackups({
      dir: path.join(app.getPath('userData'), 'backups'),
      logFile: path.join(app.getPath('userData'), 'overlay-errors.log'),
      mediaDir: path.join(app.getPath('userData'), 'media'),
      media,
    });
    backups.loadMeta();
    backups.appendLog('app', { where: 'startup', message: `Overlay ${typeof app.getVersion === 'function' ? app.getVersion() : ''} started.` });
    installAppMenu();
    createWindow();
    if (migrationFailure && win) win.once('ready-to-show', () => setTimeout(showMigrationFailure, 1100));
    createTray();
    updater.scheduleStartupCheck();
    registerStopwatchHotkey('Control+Alt+S');
    registerFocusHotkey('Control+Alt+O');
    registerQuickHotkey('Control+Alt+T');
    autoPoller = setInterval(() => {
      pollAuto();
      pollModuleAuto();
    }, 500);

    const onDisplayConfigChange = () => {
      autoArmed = false;
      clearAutoLeave();
      moduleAuto.forEach((state) => {
        state.armed = false;
        clearTimeout(state.timer);
        state.timer = null;
      });
      if (win && !win.isDestroyed()) {
        try {
          win.webContents.send('overlay:display-changed', displayInfo());
        } catch (err) {
          /* the card window is closing */
        }
      }
    };
    try {
      if (typeof screen.on === 'function') {
        screen.on('display-added', onDisplayConfigChange);
        screen.on('display-removed', onDisplayConfigChange);
        screen.on('display-metrics-changed', onDisplayConfigChange);
      }
    } catch (err) {
      console.warn('Could not watch display changes.', err);
    }
    try {
      if (typeof powerMonitor.on === 'function') {
        powerMonitor.on('lock-screen', () => {
          autoLocked = true;
          clearAutoLeave();
          if (win && !win.isDestroyed()) win.webContents.send('overlay:screen-lock', { locked: true });
        });
        powerMonitor.on('unlock-screen', () => {
          autoLocked = false;
          if (win && !win.isDestroyed()) {
            win.webContents.send('overlay:screen-unlock');
            win.webContents.send('overlay:screen-lock', { locked: false });
          }
          restoreFull();
        });
      }
    } catch (err) {
      console.warn('Could not watch the screen lock state.', err);
    }

    try {
      globalShortcut.register('Control+Alt+M', toggleWindow);
    } catch (err) {
      console.warn('Could not register the show / hide shortcut.', err);
    }

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });
}

app.on('before-quit', () => {
  quitting = true;
});

/* Errors go to the in-app log, so a user can copy them. */
process.on('uncaughtException', (err) => {
  try {
    if (backups) backups.appendLog('main', { where: 'uncaught', message: err && err.message, stack: err && err.stack });
  } catch (logErr) {
    /* logging must never stop the app */
  }
  console.error(err);
});
process.on('unhandledRejection', (reason) => {
  try {
    if (backups) {
      backups.appendLog('main', {
        where: 'rejection',
        message: reason && reason.message ? reason.message : String(reason),
        stack: reason && reason.stack,
      });
    }
  } catch (logErr) {
    /* logging must never stop the app */
  }
});

app.on('will-quit', () => {
  updater.destroy();
  destroySplash();
  globalShortcut.unregisterAll();
  clearInterval(autoPoller);
  autoPoller = null;
  clearAutoLeave();
  clearTimeout(autoHideTimer);
  stopFullscreenDetector();
  ghost.destroy();
  alerts.destroy();
  closeAllModuleWindows();
  if (tray && !tray.isDestroyed()) tray.destroy();
});

app.on('window-all-closed', () => {
  app.quit();
});
