'use strict';
const path = require('path');
const fs = require('fs');
const os = require('os');
const Module = require('module');
const vm = require('vm');
const { EventEmitter } = require('events');
const { capAlertNote, clampSnooze, snoozePresets, joinAlertTags } = require('../electron/alerts.js');
const { ghostWidth, clampGhostRect } = require('../electron/ghost.js');
const { sniffImage, createMedia } = require('../electron/media.js');

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'ov-backup-'));
const results = [];
const check = (name, cond, detail) => {
  results.push({ name, ok: Boolean(cond), detail: cond ? undefined : detail });
};

/* ---------- Fake electron ---------- */
const displays = [
  { id: 1, label: 'Left', bounds: { x: 0, y: 0, width: 1920, height: 1080 }, workArea: { x: 0, y: 0, width: 1920, height: 1040 } },
  { id: 2, label: 'Right', bounds: { x: 1920, y: 0, width: 1280, height: 1024 }, workArea: { x: 1920, y: 0, width: 1280, height: 984 } },
];
const cursor = { x: 960, y: 520 };
const settings = { idle: 0, saveDialog: null, openDialog: null, messageBox: null, lastMessageBox: null, lastOpenOptions: null, openCalls: 0, relaunched: 0, reducedMotion: false };
/* A real 1x1 transparent PNG, so media saves pass the magic-byte check. */
const PNG_B64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const PNG_URL = `data:image/png;base64,${PNG_B64}`;

class FakeWC extends EventEmitter {
  constructor(win) { super(); this.win = win; this.sent = []; this.destroyed = false; }
  send(channel, payload) { this.sent.push({ channel, payload: payload === undefined ? undefined : JSON.parse(JSON.stringify(payload)) }); }
  isDestroyed() { return this.destroyed; }
  isLoading() { return false; }
  setWindowOpenHandler() {}
  executeJavaScript(code) { this.lastScript = String(code || ''); return Promise.resolve(); }
}
class FakeWindow extends EventEmitter {
  constructor(opts = {}) {
    super();
    this.opts = opts;
    this.bounds = { x: opts.x || 0, y: opts.y || 0, width: opts.width || 800, height: opts.height || 600 };
    this.visible = Boolean(opts.show);
    this.destroyed = false;
    this.minimized = false;
    this.opacity = 1;
    this.ignoreMouse = false;
    this.alwaysOnTop = false;
    this.resizable = opts.resizable !== false;
    this.minSize = [opts.minWidth || 0, opts.minHeight || 0];
    this.focused = false;
    this.webContents = new FakeWC(this);
    this.loaded = null;
    FakeWindow.all.push(this);
  }
  static getAllWindows() { return FakeWindow.all.filter((w) => !w.destroyed); }
  loadFile(file, extra) { this.loaded = { file, extra }; }
  loadURL(url) { this.loaded = { url }; }
  once(ev, cb) { return super.once(ev, cb); }
  on(ev, cb) { return super.on(ev, cb); }
  setAlwaysOnTop(v) { this.alwaysOnTop = Boolean(v); }
  setIgnoreMouseEvents(v) { this.ignoreMouse = Boolean(v); }
  setOpacity(v) { this.opacity = v; }
  getBounds() { return { ...this.bounds }; }
  setBounds(b) { this._apply(b); this.emit('move'); }
  setPosition(x, y) { this._apply({ x, y }); this.emit('move'); }
  _apply(b) {
    const prev = this.bounds;
    this.bounds = { x: b.x !== undefined ? b.x : prev.x, y: b.y !== undefined ? b.y : prev.y, width: b.width !== undefined ? b.width : prev.width, height: b.height !== undefined ? b.height : prev.height };
  }
  setMinimumSize(w, h) { this.minSize = [w, h]; }
  setResizable(v) { this.resizable = Boolean(v); }
  isResizable() { return this.resizable; }
  show() { this.visible = true; }
  showInactive() { this.visible = true; }
  hide() { this.visible = false; }
  focus() { this.focused = true; this.emit('focus'); }
  moveTop() {}
  minimize() { this.minimized = true; this.emit('minimize'); }
  restore() { this.minimized = false; this.emit('restore'); }
  isMinimized() { return this.minimized; }
  isVisible() { return this.visible; }
  isFocused() { return this.focused; }
  isDestroyed() { return this.destroyed; }
  destroy() { if (this.destroyed) return; this.destroyed = true; this.visible = false; this.emit('closed'); }
  close() {
    const ev = { defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } };
    this.emit('close', ev);
    if (!ev.defaultPrevented) this.destroy();
  }
}
FakeWindow.all = [];

let trayMenu = null;
class FakeTray extends EventEmitter {
  constructor() { super(); this.destroyed = false; }
  setToolTip() {}
  setContextMenu(menu) { trayMenu = menu; }
  isDestroyed() { return this.destroyed; }
  destroy() { this.destroyed = true; }
}

const ipcHandlers = new Map();
const ipcOn = new Map();
const registeredShortcuts = new Map();
let quitCalled = false;
const appEvents = new EventEmitter();
const fakeElectron = {
  app: {
    whenReady: () => Promise.resolve(),
    on: (ev, cb) => appEvents.on(ev, cb),
    quit: () => { quitCalled = true; },
    relaunch: () => { settings.relaunched += 1; },
    setName: () => {},
    getPath: (key) => (key === 'exe' ? path.join(TMP, 'Programs', 'Overlay', 'Overlay.exe') : path.join(TMP, 'userData')),
    setPath: () => {},
    getVersion: () => '2.8.0',
    isPackaged: true,
    requestSingleInstanceLock: () => true,
  },
  BrowserWindow: FakeWindow,
  ipcMain: {
    handle: (ch, fn) => ipcHandlers.set(ch, fn),
    on: (ch, fn) => { if (!ipcOn.has(ch)) ipcOn.set(ch, []); ipcOn.get(ch).push(fn); },
  },
  screen: {
    getAllDisplays: () => displays.map((d) => ({ ...d })),
    getPrimaryDisplay: () => displays[0],
    getDisplayMatching: (b) => {
      const cx = b.x + b.width / 2;
      const cy = b.y + b.height / 2;
      return displays.find((d) => cx >= d.bounds.x && cx < d.bounds.x + d.bounds.width && cy >= d.bounds.y && cy < d.bounds.y + d.bounds.height) || displays[0];
    },
    getDisplayNearestPoint: (p) => {
      const pt = p || { x: 0, y: 0 };
      return displays.find((d) => pt.x >= d.bounds.x && pt.x < d.bounds.x + d.bounds.width && pt.y >= d.bounds.y && pt.y < d.bounds.y + d.bounds.height) || displays[0];
    },
    getCursorScreenPoint: () => ({ ...cursor }),
  },
  globalShortcut: {
    register: (accel, fn) => { registeredShortcuts.set(accel, fn); return true; },
    isRegistered: (accel) => registeredShortcuts.has(accel),
    unregister: (accel) => { registeredShortcuts.delete(accel); },
    unregisterAll: () => registeredShortcuts.clear(),
  },
  powerMonitor: { getSystemIdleTime: () => settings.idle },
  systemPreferences: { getAnimationSettings: () => ({ prefersReducedMotion: Boolean(settings.reducedMotion) }) },
  Tray: FakeTray,
  Menu: { buildFromTemplate: (template) => ({ template }) },
  clipboard: { last: '', writeText(t) { this.last = t; } },
  dialog: {
    showSaveDialog: async (owner, options) => {
      settings.lastSaveOptions = options || owner;
      return settings.saveDialog;
    },
    showOpenDialog: async (owner, options) => {
      settings.lastOpenOptions = options || owner;
      settings.openCalls += 1;
      return settings.openDialog;
    },
    showMessageBox: async (owner, options) => {
      settings.lastMessageBox = options || owner;
      return settings.messageBox || { response: 1 };
    },
  },
  shell: {
    openPath: async () => '',
    openExternal: async (url) => {
      if (!Array.isArray(settings.opened)) settings.opened = [];
      settings.opened.push(String(url));
      return '';
    },
  },
};

/* ---------- Fake electron-updater ---------- */
const updateCalls = { checks: 0, downloads: 0, installs: [], nextVersion: '9.9.9', checkError: null, downloadError: null, installError: null, progress: 42.4 };
class FakeAutoUpdater extends EventEmitter {
  checkForUpdates() {
    updateCalls.checks += 1;
    this.emit('checking-for-update');
    if (updateCalls.checkError) {
      const err = new Error(updateCalls.checkError);
      this.emit('error', err);
      return Promise.reject(err);
    }
    if (updateCalls.nextVersion) this.emit('update-available', { version: updateCalls.nextVersion });
    else this.emit('update-not-available', { version: '2.8.0' });
    return Promise.resolve(null);
  }
  downloadUpdate() {
    updateCalls.downloads += 1;
    if (updateCalls.downloadError) {
      const err = new Error(updateCalls.downloadError);
      this.emit('error', err);
      return Promise.reject(err);
    }
    this.emit('download-progress', { percent: updateCalls.progress });
    this.emit('update-downloaded', { version: updateCalls.nextVersion });
    return Promise.resolve([]);
  }
  quitAndInstall(isSilent, isForceRunAfter) {
    if (updateCalls.installError) throw new Error(updateCalls.installError);
    updateCalls.installs.push([isSilent, isForceRunAfter]);
  }
}
const fakeAutoUpdater = new FakeAutoUpdater();

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'electron') return fakeElectron;
  if (request === 'electron-updater') return { autoUpdater: fakeAutoUpdater };
  return origLoad.apply(this, arguments);
};

const mainPath = path.join(process.cwd(), 'electron', 'main.js');
require(mainPath);

const invoke = (ch, ...args) => {
  const fn = ipcHandlers.get(ch);
  if (!fn) throw new Error('No handler ' + ch);
  return fn({}, ...args);
};
const send = (ch, ...args) => {
  const list = ipcOn.get(ch) || [];
  list.forEach((fn) => fn({}, ...args));
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const lastSent = (win, channel) => {
  const list = win.webContents.sent.filter((m) => m.channel === channel);
  return list.length ? list[list.length - 1].payload : undefined;
};
const sentCount = (win, channel) => win.webContents.sent.filter((m) => m.channel === channel).length;
const center = (b) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });

(async () => {
  await sleep(30);
  const win = FakeWindow.all[0];
  const splashWin = FakeWindow.all[1];
  check('main window created', win && win.opts.width === 380 && win.opts.frame === false, win && win.opts);
  check(
    'splash window created after main with splash.html',
    splashWin && splashWin.opts.width === 380 && splashWin.opts.height === 230 && splashWin.opts.frame === false && splashWin.loaded && /app[\\/]splash\.html$/.test(splashWin.loaded.file),
    splashWin && splashWin.loaded
  );
  check('main and splash start hidden', win.visible === false && splashWin.visible === false, { main: win.visible, splash: splashWin && splashWin.visible });
  splashWin.emit('ready-to-show');
  check('splash shows while main loads', splashWin.visible === true && win.visible === false, { main: win.visible, splash: splashWin.visible });
  win.emit('ready-to-show');
  check('fade starts with main shown', win.visible === true && win.opacity < 1, { visible: win.visible, opacity: win.opacity });
  check('main loads index.html', win.loaded && /app[\\/]index\.html$/.test(win.loaded.file), win.loaded);
  await sleep(380);
  check(
    'fade ends with main at full opacity and splash finished and closed',
    win.opacity === 1 && splashWin.isDestroyed() === true && splashWin.opacity < 0.05 && /splashFinish/.test(splashWin.webContents.lastScript || ''),
    { opacity: win.opacity, destroyed: splashWin.isDestroyed(), splashOpacity: splashWin.opacity, script: splashWin.webContents.lastScript }
  );

  await invoke('overlay:copy', 'x'.repeat(250000));
  check('copy capped at 200000', fakeElectron.clipboard.last.length === 200000, fakeElectron.clipboard.last.length);
  await invoke('overlay:copy', { a: 1 });
  check('copy ignores non-string input', fakeElectron.clipboard.last === '', fakeElectron.clipboard.last);

  /* ---- Preload guards: clipboard text, drag points, channel audit ---- */
  const preloadCalls = [];
  let preloadApi = null;
  const preloadCtx = {
    require: (name) =>
      name === 'electron'
        ? {
            contextBridge: { exposeInMainWorld: (key, api) => { if (key === 'overlay') preloadApi = api; } },
            ipcRenderer: {
              invoke: (channel, ...args) => { preloadCalls.push({ channel, args }); return Promise.resolve(null); },
              send: (channel, ...args) => { preloadCalls.push({ channel, args }); },
              on: () => {},
              removeListener: () => {},
            },
          }
        : origLoad.call(Module, name),
    window: {},
    document: {},
  };
  vm.runInNewContext(fs.readFileSync(path.join(process.cwd(), 'electron', 'preload.js'), 'utf8'), preloadCtx, { filename: 'preload.js' });
  const lastCall = () => preloadCalls[preloadCalls.length - 1];
  preloadApi.copy({ a: 1 });
  check('preload copy drops non-strings', lastCall().channel === 'overlay:copy' && lastCall().args[0] === '', lastCall());
  preloadApi.copy('x'.repeat(2500000));
  check('preload copy caps strings at 200000', lastCall().args[0].length === 200000, lastCall().args[0].length);
  preloadApi.dragStart({ x: NaN, y: 5 });
  check('preload rejects NaN drag points', lastCall().channel === 'overlay:drag-start' && lastCall().args[0] === null, lastCall());
  preloadApi.barDragStart('Timer', { x: null, y: 1 });
  check('preload rejects null drag points on bar drag', lastCall().channel === 'overlay:bar-drag-start' && lastCall().args[0].label === 'Timer' && lastCall().args[0].point === null, lastCall());
  preloadApi.barDragMove({ x: '10', y: '20' });
  check('preload passes finite drag points', JSON.stringify(lastCall().args[0]) === JSON.stringify({ x: 10, y: 20 }), lastCall());
  preloadApi.updates.setAutoCheck({ enabled: true, intervalMinutes: 30 });
  check('preload passes the auto check setting to main', lastCall().channel === 'overlay:update-auto' && lastCall().args[0].enabled === true && lastCall().args[0].intervalMinutes === 30, lastCall());
  preloadApi.updates.setAutoCheck({ enabled: false, intervalMinutes: 'bad' });
  check('preload cleans the auto check payload', lastCall().args[0].enabled === false && lastCall().args[0].intervalMinutes === null, lastCall());
  preloadApi.updates.setAutoCheck({ enabled: true });
  check('preload leaves a missing auto check interval empty', lastCall().args[0].enabled === true && lastCall().args[0].intervalMinutes === null, lastCall());
  preloadApi.updates.migrate();
  check('preload asks main to migrate the data', lastCall().channel === 'overlay:update-migrate' && lastCall().args.length === 1 && lastCall().args[0].toDefault === false, lastCall());
  preloadApi.updates.migrate({ toDefault: true });
  check('preload can ask main to move the data back', lastCall().channel === 'overlay:update-migrate' && lastCall().args.length === 1 && lastCall().args[0].toDefault === true, lastCall());
  const exposedKeys = new Set(Object.keys(preloadApi));
  const missingKeys = new Set();
  fs.readdirSync(path.join(process.cwd(), 'app')).filter((f) => f.endsWith('.js')).forEach((file) => {
    const text = fs.readFileSync(path.join(process.cwd(), 'app', file), 'utf8');
    for (const match of text.matchAll(/\bOVERLAY\.([A-Za-z_][A-Za-z0-9_]*)/g)) {
      if (!exposedKeys.has(match[1])) missingKeys.add(`${file}:${match[1]}`);
    }
    for (const match of text.matchAll(/\bOVERLAY\.updates\.([A-Za-z_][A-Za-z0-9_]*)/g)) {
      if (!['status', 'check', 'download', 'install', 'migrate', 'setAutoCheck', 'onStatus'].includes(match[1])) missingKeys.add(`${file}:updates.${match[1]}`);
    }
  });
  check('every OVERLAY method used by the app exists in preload', missingKeys.size === 0, Array.from(missingKeys));
  const preloadChannels = new Set();
  fs.readdirSync(path.join(process.cwd(), 'electron')).filter((f) => /^preload.*\.js$/.test(f)).forEach((file) => {
    const text = fs.readFileSync(path.join(process.cwd(), 'electron', file), 'utf8');
    for (const match of text.matchAll(/'((?:overlay|alert|module):[a-z-]+)'/g)) preloadChannels.add(match[1]);
  });
  const mainText = fs
    .readdirSync(path.join(process.cwd(), 'electron'))
    .filter((f) => f.endsWith('.js') && !/^preload/.test(f))
    .map((f) => fs.readFileSync(path.join(process.cwd(), 'electron', f), 'utf8'))
    .join('\n');
  const unhandled = Array.from(preloadChannels).filter((ch) => !mainText.includes(`'${ch}'`));
  check('every preload channel is known to the main process', unhandled.length === 0, unhandled);

  // Card move to next monitor
  invoke('overlay:mode', 'card', false);
  win.setBounds({ x: 770, y: 240, width: 380, height: 560 });
  cursor.x = center(win.bounds).x; cursor.y = center(win.bounds).y;
  let info = await invoke('overlay:move', 1);
  check('card move next monitor', info.index === 1 && win.bounds.x === 1920 + (1280 - 380) / 2 && win.bounds.width === 380 && win.bounds.height === 560, { info, b: win.bounds });

  // Bar mode on display B
  invoke('overlay:mode', 'bar', false);
  check('bar geometry on B', win.bounds.width === 660 && win.bounds.height === 74 && win.bounds.x === 1920 + (1280 - 660) / 2 && win.bounds.y === 8, win.bounds);
  info = await invoke('overlay:move', 1);
  check('bar move next monitor keeps bar geometry', win.bounds.width === 660 && win.bounds.height === 74 && win.bounds.x === (1920 - 660) / 2 && win.bounds.y === 8 && info.index === 0, { info, b: win.bounds });
  invoke('overlay:mode', 'bar-open', false);
  check('bar-open geometry', win.bounds.width === 660 && win.bounds.height === 480 && win.bounds.y === 8, win.bounds);
  invoke('overlay:mode', 'bar-mini', false);
  check('mini geometry 96x96', win.bounds.width === 96 && win.bounds.height === 96 && win.bounds.x === 912 && win.bounds.y === 8, win.bounds);
  const moveItem = trayMenu.template.find((i) => i.label === 'Move to next monitor');
  moveItem.click();
  check('tray move in mini keeps 96x96 on B', win.bounds.width === 96 && win.bounds.height === 96 && win.bounds.x === 1920 + (1280 - 96) / 2, win.bounds);
  invoke('overlay:mode', 'bar', false);
  await invoke('overlay:move', 1);
  check('bar moved back to display A', win.bounds.x === (1920 - 660) / 2 && win.bounds.y === 8, win.bounds);
  await invoke('overlay:bar-anchor', { x: 50, y: 30 });
  check('bar anchor applied', win.bounds.x === 50 && win.bounds.y === 30 && win.bounds.width === 660 && win.bounds.height === 74, win.bounds);
  await invoke('overlay:bar-anchor', null);
  check('bar anchor cleared centers', win.bounds.x === (1920 - 660) / 2 && win.bounds.y === 8, win.bounds);

  // Bar strip height from the renderer: wrapped chips grow the bar window.
  await invoke('overlay:bar-height', 116);
  check('bar height grows for wrapped chips', win.bounds.width === 660 && win.bounds.height === 116 && win.bounds.y === 8, win.bounds);
  await invoke('overlay:bar-height', 20);
  check('bar height never drops below one row', win.bounds.height === 74, win.bounds);
  await invoke('overlay:bar-height', 'abc');
  check('bad bar height is ignored', win.bounds.height === 74, win.bounds);
  await invoke('overlay:bar-anchor', { x: 50, y: 1000 });
  await invoke('overlay:bar-height', 120);
  check('taller bar keeps its anchor inside the work area', win.bounds.x === 50 && win.bounds.height === 120 && win.bounds.y === 1040 - 120, win.bounds);
  await invoke('overlay:bar-anchor', null);
  await invoke('overlay:bar-height', 5000);
  check('bar height is capped to the work area', win.bounds.height === 1040 - 16, win.bounds);
  await invoke('overlay:bar-height', 116);
  invoke('overlay:mode', 'bar-open', false);
  await invoke('overlay:bar-height', 120);
  check('bar-open keeps its height while the bar grows', win.bounds.height === 480, win.bounds);
  invoke('overlay:mode', 'bar-mini', false);
  check('mini ignores the wrapped bar height', win.bounds.width === 96 && win.bounds.height === 96, win.bounds);
  invoke('overlay:mode', 'bar', false);
  check('bar uses the wrapped height after bar-open and mini', win.bounds.width === 660 && win.bounds.height === 120, win.bounds);
  await invoke('overlay:move', 1);
  check('wrapped bar height carries to the next monitor', win.bounds.width === 660 && win.bounds.height === 120 && win.bounds.x === 1920 + (1280 - 660) / 2, win.bounds);
  await invoke('overlay:move', 1);
  await invoke('overlay:bar-height', 74);
  check('bar height returns to one row', win.bounds.height === 74 && win.bounds.y === 8, win.bounds);

  invoke('overlay:mode', 'card', false);
  check('back to card restores card size', win.bounds.width === 380 && win.bounds.height === 560 && win.isResizable(), win.bounds);

  // A bar-height report during the card-to-bar slide retargets the slide
  // instead of snapping the window to the end size.
  invoke('overlay:mode', 'bar', true);
  await sleep(50);
  const midSlide = { ...win.bounds };
  await invoke('overlay:bar-height', 116);
  check(
    'height report mid-slide keeps the animation going',
    win.bounds.width === midSlide.width && win.bounds.height === midSlide.height && midSlide.width < 660 && midSlide.width > 380,
    { midSlide, now: win.bounds }
  );
  await sleep(240);
  check(
    'slide lands on the retargeted bar bounds',
    win.bounds.width === 660 && win.bounds.height === 116 && win.bounds.x === (1920 - 660) / 2 && win.bounds.y === 8,
    win.bounds
  );
  await invoke('overlay:bar-height', 74);
  invoke('overlay:mode', 'card', false);
  check('card size returns after the slide test', win.bounds.width === 380 && win.bounds.height === 560, win.bounds);

  // ---- Auto / focus ----
  win.setBounds({ x: 400, y: 200, width: 400, height: 400 });
  cursor.x = 600; cursor.y = 400;
  const autoPayload = await invoke('overlay:auto', {
    card: { action: 'dim', delayMs: 500, dimMode: 'to', dimTo: 0.3, dimBy: 0.5, dimRestore: false },
    bar: { action: 'off', delayMs: 500, dimMode: 'to', dimTo: 0.3, dimBy: 0.5, dimRestore: true },
    baseOpacity: 1,
  });
  check('auto config card dim', autoPayload.action === 'dim' && autoPayload.delayMs === 500, autoPayload);
  let testAuto = await invoke('overlay:auto-test');
  check('auto test dims window', testAuto.ok === true && testAuto.active === 'dim' && win.opacity === 0.3 && win.ignoreMouse === true, { testAuto, op: win.opacity, im: win.ignoreMouse });
  await sleep(1200);
  check('hover does not restore when dimRestore false', win.opacity === 0.3 && win.ignoreMouse === true, { op: win.opacity, im: win.ignoreMouse });
  await invoke('overlay:auto', {
    card: { action: 'dim', delayMs: 500, dimMode: 'to', dimTo: 0.3, dimBy: 0.5, dimRestore: true },
    bar: { action: 'off', delayMs: 500, dimMode: 'to', dimTo: 0.3, dimBy: 0.5, dimRestore: true },
    baseOpacity: 1,
  });
  testAuto = await invoke('overlay:auto-test');
  check('auto test dims again after config', win.opacity === 0.3 && testAuto.active === 'dim', { op: win.opacity, testAuto });
  await sleep(1200);
  check('hover restores when dimRestore true', win.opacity === 1 && win.ignoreMouse === false, { op: win.opacity, im: win.ignoreMouse });
  const stateAfter = lastSent(win, 'overlay:auto-state');
  check('auto-state reports active null after hover restore', stateAfter && stateAfter.active === null, stateAfter);
  cursor.x = 600; cursor.y = 400;
  await sleep(600);
  cursor.x = 1500; cursor.y = 900;
  await sleep(1400);
  check('leave dims after delay', win.opacity === 0.3 && win.ignoreMouse === true, { op: win.opacity, im: win.ignoreMouse });
  const focusFn = registeredShortcuts.get('Control+Alt+O');
  check('focus hotkey registered', typeof focusFn === 'function');
  if (typeof focusFn === 'function') focusFn();
  check('focus hotkey restores full', win.opacity === 1 && win.ignoreMouse === false, { op: win.opacity, im: win.ignoreMouse });
  invoke('overlay:mode', 'bar', false);
  const barTest = await invoke('overlay:auto-test');
  check('bar profile is off', barTest.ok === false && barTest.reason === 'off', barTest);
  invoke('overlay:mode', 'card', false);
  cursor.x = 600; cursor.y = 400;
  await sleep(600);
  send('overlay:auto-pause', true);
  cursor.x = 1500; cursor.y = 900;
  await sleep(1300);
  check('auto paused stays visible', win.opacity === 1 && win.ignoreMouse === false, { op: win.opacity, im: win.ignoreMouse });
  send('overlay:auto-pause', false);
  /* Hiding by hand stops focus, so a later fullscreen change cannot bring it back. */
  await invoke('overlay:auto', { card: { action: 'dim', delayMs: 500, dimMode: 'to', dimTo: 0.3, dimBy: 0.5, dimRestore: true }, bar: { action: 'off', delayMs: 500, dimMode: 'to', dimTo: 0.3, dimBy: 0.5, dimRestore: true }, baseOpacity: 1 });
  testAuto = await invoke('overlay:auto-test');
  send('overlay:hide');
  const hideState = lastSent(win, 'overlay:auto-state');
  check('hiding by hand stops focus, clears the dim look and reports idle', testAuto.active === 'dim' && win.visible === false && win.opacity === 1 && win.ignoreMouse === false && Boolean(hideState) && hideState.active === null, { testAuto, visible: win.visible, op: win.opacity, im: win.ignoreMouse, hideState });
  send('overlay:restore');
  check('a plain restore after hiding by hand shows the overlay full and clickable', win.visible === true && win.opacity === 1 && win.ignoreMouse === false, { visible: win.visible, op: win.opacity, im: win.ignoreMouse });
  await invoke('overlay:auto', { card: { action: 'off', delayMs: 500 }, bar: { action: 'off', delayMs: 500 } });

  // ---- Alert helpers ----
  check('capAlertNote keeps short notes and caps long ones with an ellipsis', capAlertNote('Time is up.') === 'Time is up.' && capAlertNote('x'.repeat(2000)) === `${'x'.repeat(1199)}…` && capAlertNote('x'.repeat(2000)).length === 1200);
  check('snooze presets skip the main interval', snoozePresets(10).join(',') === '5,15' && snoozePresets(5).join(',') === '15' && snoozePresets(15).join(',') === '5' && clampSnooze(999) === 120 && clampSnooze(-3) === 1);
  check('joinAlertTags removes duplicates', joinAlertTags(['timer', 'study', 'timer']) === 'timer + study' && joinAlertTags([' ', null]) === '' && joinAlertTags('alarm') === 'alarm');

  /* Alert card script in a small fake DOM: snooze chips and the progress bar. */
  const cardEls = {};
  const makeCardEl = (id) => {
    if (!cardEls[id]) {
      const node = {
        id,
        textContent: '',
        hidden: false,
        className: '',
        style: {},
        dataset: {},
        children: [],
        attrs: {},
        listeners: {},
        classList: { add() {}, remove() {}, toggle() {} },
        setAttribute(k, v) { this.attrs[k] = v; },
        addEventListener(t, f) { this.listeners[t] = f; },
        append(n) { n.parentNode = this; n.parentElement = this; this.children.push(n); },
        insertBefore(n, ref) { n.parentNode = this; n.parentElement = this; const i = this.children.indexOf(ref); this.children.splice(i < 0 ? this.children.length : i, 0, n); },
        contains() { return true; },
        remove() { const p = this.parentElement; if (p) p.children = p.children.filter((c) => c !== this); },
        querySelectorAll(sel) { return sel === '[data-extra-snooze]' ? this.children.filter((c) => c.dataset && c.dataset.extraSnooze) : []; },
        focus() {},
      };
      cardEls[id] = node;
    }
    return cardEls[id];
  };
  const fadeActions = makeCardEl('fadeActions');
  const redActions = makeCardEl('redActions');
  makeCardEl('fadeSnooze').parentElement = fadeActions;
  makeCardEl('redSnooze').parentElement = redActions;
  fadeActions.children = [makeCardEl('fadeDismiss'), makeCardEl('fadeSnooze'), makeCardEl('fadeShow')];
  redActions.children = [makeCardEl('redDismiss'), makeCardEl('redSnooze'), makeCardEl('redShow')];
  let cardOnContent = null;
  const cardSent = [];
  const newCardNode = () => ({ dataset: {}, style: {}, children: [], parentElement: null, className: '', textContent: '', listeners: {}, addEventListener(t, f) { this.listeners[t] = f; }, remove() { const p = this.parentElement; if (p) p.children = p.children.filter((c) => c !== this); } });
  vm.runInNewContext(
    fs.readFileSync(path.join(process.cwd(), 'app', 'alert.js'), 'utf8'),
    {
      document: {
        getElementById: makeCardEl,
        createElement: newCardNode,
        body: { classList: { toggle() {} }, dataset: {} },
        documentElement: { style: { setProperty() {} } },
        activeElement: null,
      },
      window: { alertBridge: { onContent: (cb) => { cardOnContent = cb; }, action: (type, minutes) => cardSent.push([type, minutes]) } },
      setInterval: () => 1,
      clearInterval: () => {},
    },
    { filename: 'alert.js' }
  );
  const cardExtras = () => fadeActions.children.filter((c) => c.dataset.extraSnooze).map((c) => c.textContent).join('|');
  cardOnContent({ title: 'Timer finished', note: 'Tea is ready', tag: 'TIMER', urgency: 'alert', snoozeMinutes: 10, mode: 'lead', endsAt: Date.now() + 9000, leadMs: 10000, palette: { accent: '#e8ecf1' } });
  check('alert card uses the payload snooze and adds 5m and 15m chips', cardEls.fadeSnooze.textContent === 'Snooze 10m' && cardEls.redSnooze.textContent === 'Snooze 10m' && cardExtras() === 'Snooze 5m|Snooze 15m', cardExtras());
  fadeActions.children.find((c) => c.dataset.extraSnooze === '15').listeners.click();
  redActions.children.find((c) => c.dataset.extraSnooze === '5').listeners.click();
  makeCardEl('fadeSnooze').listeners.click();
  check('alert card snooze clicks send their own minutes', JSON.stringify(cardSent) === JSON.stringify([['snooze', 15], ['snooze', 5], ['snooze', 10]]), cardSent);
  check('alert card progress bar shows during a timed fade', cardEls.fadeProgress.hidden === false && /%$/.test(cardEls.fadeProgressFill.style.width), cardEls.fadeProgressFill.style.width);
  cardOnContent({ title: 'Done', note: 'n', mode: 'done', leadMs: 0, endsAt: Date.now(), snoozeMinutes: 5 });
  check('alert card hides the progress bar on the done card and swaps presets', cardEls.fadeProgress.hidden === true && cardEls.fadeActions.hidden === false && cardExtras() === 'Snooze 15m', { hidden: cardEls.fadeProgress.hidden, extras: cardExtras() });
  cardOnContent({ title: 'RED', note: 'n', mode: 'red', urgency: 'red', snoozeMinutes: 5, endsAt: Date.now() + 5000, leadMs: 5000 });
  check('red alert hides the card progress bar and keeps extra snooze chips', cardEls.fadeProgress.hidden === true && redActions.children.filter((c) => c.dataset.extraSnooze).map((c) => c.textContent).join('|') === 'Snooze 15m', redActions.children.map((c) => c.textContent));

  // ---- Unified alert window: fade card, done card, RED ALERT ----
  await invoke('overlay:alert', { title: 'Ti'.repeat(300), tag: 'Ta'.repeat(100), note: 'No'.repeat(2000), urgency: 'alert', palette: { accent: '#e8ecf1' }, snoozeMinutes: 999, leadMs: 9999999, fadeMs: 1 });
  const alertWin = FakeWindow.all.find((w) => w.loaded && /alert\.html$/.test(w.loaded.file));
  check('alert window created and shown', alertWin && alertWin.visible && alertWin.ignoreMouse === true, alertWin && { vis: alertWin.visible, im: alertWin.ignoreMouse });
  const fadeContent = alertWin && lastSent(alertWin, 'alert:content');
  check('alert title/tag/note capped', fadeContent && fadeContent.title.length === 120 && fadeContent.tag.length === 60 && fadeContent.note.length === 1200, fadeContent && { t: fadeContent.title.length, g: fadeContent.tag.length, n: fadeContent.note.length });
  check('long alert note ends with an ellipsis', fadeContent && fadeContent.note.endsWith('…'), fadeContent && fadeContent.note.slice(-4));
  check('alert snooze minutes clamped 120', fadeContent && fadeContent.snoozeMinutes === 120, fadeContent && fadeContent.snoozeMinutes);
  check('alert lead clamped 600000', fadeContent && fadeContent.leadMs === 600000, fadeContent && fadeContent.leadMs);
  check('alert mode lead for a fade start', fadeContent && fadeContent.mode === 'lead');
  check('alert palette sanitized', fadeContent && fadeContent.palette && fadeContent.palette.accent === '#e8ecf1' && !('evil' in fadeContent.palette));
  await invoke('overlay:alert', { title: 'Tags', tag: 'ignored', tags: ['timer', 'study', 'Timer', ''], note: 'n', urgency: 'mild', leadMs: 0 });
  const tagContent = lastSent(alertWin, 'alert:content');
  check('alert tags array joins without duplicates', tagContent && tagContent.tag === 'timer + study', tagContent && tagContent.tag);
  check('alert bounds within display A', alertWin && alertWin.bounds.width <= 480 && alertWin.bounds.x >= 0 && alertWin.bounds.y >= 0, alertWin && alertWin.bounds);
  const alertCount = FakeWindow.all.filter((w) => w.loaded && /alert\.html$/.test(w.loaded.file)).length;
  send('alert:action', 'snooze', -10);
  const actionMsg = lastSent(win, 'overlay:alert-action');
  check('alert snooze forwards minutes clamp 1', actionMsg && actionMsg.action === 'snooze' && actionMsg.minutes === 1, actionMsg);
  check('alert hides after action', alertWin.visible === false);

  await invoke('overlay:alert-preview', { title: 'Preview', note: 'n', urgency: 'mild', leadMs: 5000, palette: { accent: 'red; background:url(x)', bg: '#070809' } });
  const previewContent = lastSent(alertWin, 'alert:content');
  check('preview is a done card', previewContent && previewContent.mode === 'done' && previewContent.leadMs === 0 && alertWin.visible === true, previewContent);
  check('bad palette color dropped', previewContent && previewContent.palette && previewContent.palette.accent === undefined && previewContent.palette.bg === '#070809', previewContent && previewContent.palette);
  send('overlay:fade-stop');
  check('fade-stop hides the card', alertWin.visible === false);

  await invoke('overlay:red-alert', { title: 'R'.repeat(400), note: 'N'.repeat(4000), tag: 'T'.repeat(200), snoozeMinutes: 0 });
  check('red alert reuses the one alert window', FakeWindow.all.filter((w) => w.loaded && /alert\.html$/.test(w.loaded.file)).length === alertCount, alertCount);
  const redContent = lastSent(alertWin, 'alert:content');
  check('red alert fills the display and takes focus', alertWin.visible && alertWin.bounds.width === 1920 && alertWin.bounds.height === 1080 && alertWin.focused, alertWin.bounds);
  check('red alert content capped and mode red', redContent && redContent.title.length === 120 && redContent.note.length === 1200 && redContent.note.endsWith('…') && redContent.tag.length === 60 && redContent.snoozeMinutes === 5 && redContent.mode === 'red', redContent && { t: redContent.title.length, n: redContent.note.length, g: redContent.tag.length, mode: redContent.mode });
  send('overlay:fade-stop');
  check('fade-stop does not hide a red alert', alertWin.visible === true);
  send('alert:action', 'dismiss', 5);
  check('red dismiss forwards dismiss', lastSent(win, 'overlay:alert-action').action === 'dismiss' && alertWin.visible === false);

  // ---- Export / import ----
  const backupPath = path.join(TMP, 'my backup.json');
  settings.saveDialog = { canceled: false, filePath: backupPath };
  const text = JSON.stringify({ format: 'overlay-backup', state: { tab: 'timer' } });
  let reply = await invoke('overlay:export-data', { text, name: 'overlay-backup-2026-12-17.json' });
  check('export writes file', reply.ok === true && reply.name === 'my backup.json' && fs.readFileSync(backupPath, 'utf8') === text, reply);
  check('backup export name adds the app version and date', settings.lastSaveOptions && settings.lastSaveOptions.defaultPath === 'overlay-backup-2.8.0-2026-12-17.json', settings.lastSaveOptions && settings.lastSaveOptions.defaultPath);
  settings.saveDialog = { canceled: true };
  reply = await invoke('overlay:export-data', { text: '{}' });
  const autoBackupName = settings.lastSaveOptions && settings.lastSaveOptions.defaultPath;
  check('backup export without a name uses version and today', reply.canceled === true && autoBackupName === path.join(TMP, `overlay-backup-2.8.0-${new Date().toISOString().slice(0, 10)}.json`), autoBackupName);
  reply = await invoke('overlay:export-data', { text: 'x' + 'y'.repeat(8 * 1024 * 1024), name: 'a.json' });
  check('export rejects too big', reply.ok === false && reply.error === 'too-big', reply);
  settings.saveDialog = { canceled: false, filePath: path.join(TMP, 'sanitized.json') };
  reply = await invoke('overlay:export-data', { text: '{}', name: 'bad/name with spaces?.json' });
  check('export writes to picked path', reply.ok === true && reply.name === 'sanitized.json' && fs.existsSync(path.join(TMP, 'sanitized.json')), reply);
  settings.saveDialog = { canceled: true };
  reply = await invoke('overlay:export-data', { text: '{}', name: 'a.json' });
  check('export canceled', reply.ok === false && reply.canceled === true, reply);
  settings.saveDialog = { canceled: false, filePath: path.join(TMP, 'no-such-dir', 'x.json') };
  reply = await invoke('overlay:export-data', { text: '{}', name: 'a.json' });
  check('export write error', reply.ok === false && reply.error === 'write', reply);

  settings.openDialog = { canceled: false, filePaths: [backupPath] };
  reply = await invoke('overlay:import-data');
  check('import reads file', reply.ok === true && reply.text === text && reply.name === 'my backup.json', reply);
  const bigPath = path.join(TMP, 'big.json');
  fs.writeFileSync(bigPath, 'z'.repeat(8 * 1024 * 1024 + 10));
  settings.openDialog = { canceled: false, filePaths: [bigPath] };
  reply = await invoke('overlay:import-data');
  check('import rejects too big', reply.ok === false && reply.error === 'too-big', reply);
  settings.openDialog = { canceled: false, filePaths: [path.join(TMP, 'missing.json')] };
  reply = await invoke('overlay:import-data');
  check('import read error', reply.ok === false && reply.error === 'read', reply);
  settings.openDialog = { canceled: false, filePaths: [TMP] };
  reply = await invoke('overlay:import-data');
  check('import rejects folder', reply.ok === false && reply.error === 'read', reply);
  settings.openDialog = { canceled: true };
  reply = await invoke('overlay:import-data');
  check('import canceled', reply.ok === false && reply.canceled === true, reply);

  // ---- Notes: media files, links, big view, export/import with media, backups with media ----
  const mediaDir = path.join(TMP, 'userData', 'media');
  check(
    'image magic bytes are sniffed',
    sniffImage(Buffer.from(PNG_B64, 'base64')) === 'png' &&
      sniffImage(Buffer.from([0xff, 0xd8, 0xff, 0xe0])) === 'jpg' &&
      sniffImage(Buffer.from('GIF89a', 'ascii')) === 'gif' &&
      sniffImage(Buffer.from('RIFF0000WEBP', 'ascii')) === 'webp' &&
      sniffImage(Buffer.from('AAAA', 'ascii')) === '',
    'sniff'
  );
  let mres = await invoke('overlay:media-save', 'img-1', PNG_URL);
  check('media save writes png file', mres.ok === true && mres.ext === 'png' && fs.existsSync(path.join(mediaDir, 'img-1.png')), mres);
  mres = await invoke('overlay:media-load', 'img-1');
  check('media load returns data url', mres.ok === true && mres.dataUrl === PNG_URL, mres);
  check('media save rejects bad id', (await invoke('overlay:media-save', '../x', PNG_URL)).ok === false);
  check('media save rejects bad type', (await invoke('overlay:media-save', 'img-bad', 'data:text/html;base64,AAAA')).ok === false);
  check('media save rejects bytes that are not an image', (await invoke('overlay:media-save', 'img-junk', 'data:image/png;base64,AAAA')).ok === false);
  check('media load missing file', (await invoke('overlay:media-load', 'nope')).ok === false);
  await invoke('overlay:media-save', 'draw-1', PNG_URL);
  check('media delete removes file', (await invoke('overlay:media-delete', 'draw-1')).ok === true && !fs.existsSync(path.join(mediaDir, 'draw-1.png')) && (await invoke('overlay:media-load', 'draw-1')).ok === false);
  await invoke('overlay:media-save', 'keep-1', PNG_URL);
  await invoke('overlay:media-save', 'orphan-1', PNG_URL);
  await invoke('overlay:media-save', 'orphan-2', PNG_URL);
  let cleanRes = await invoke('overlay:media-cleanup', ['keep-1', 'img-1']);
  check(
    'media-cleanup removes unused files and keeps used ones',
    cleanRes.ok === true && cleanRes.removed === 2 && cleanRes.orphans.slice().sort().join(',') === 'orphan-1,orphan-2' && fs.existsSync(path.join(mediaDir, 'keep-1.png')) && !fs.existsSync(path.join(mediaDir, 'orphan-1.png')) && !fs.existsSync(path.join(mediaDir, 'orphan-2.png')) && (await invoke('overlay:media-load', 'keep-1')).ok === true,
    cleanRes
  );
  cleanRes = await invoke('overlay:media-cleanup', ['keep-1', 'img-1']);
  check('media-cleanup with no orphans removes zero', cleanRes.ok === true && cleanRes.removed === 0 && cleanRes.orphans.length === 0, cleanRes);
  const mediaTotal = createMedia({ dir: mediaDir }).totalSize();
  check('media total size counts files and bytes', mediaTotal.ok === true && mediaTotal.files === 2 && mediaTotal.bytes > 0, mediaTotal);
  const jpgB64 = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]).toString('base64');
  const sniffSave = await invoke('overlay:media-save', 'sniff-jpg', `data:image/png;base64,${jpgB64}`);
  check('media save uses the bytes for the file type', sniffSave.ok === true && sniffSave.ext === 'jpg' && fs.existsSync(path.join(mediaDir, 'sniff-jpg.jpg')), sniffSave);
  await invoke('overlay:media-delete', 'sniff-jpg');

  settings.opened = [];
  let linkRes = await invoke('overlay:open-link', { url: 'https://example.com/a', browser: 'default' });
  check('open-link default opens system browser', linkRes.ok === true && linkRes.browser === 'default' && settings.opened.includes('https://example.com/a'), { linkRes, opened: settings.opened });
  check('open-link rejects bad url', (await invoke('overlay:open-link', { url: 'javascript:alert(1)' })).ok === false && (await invoke('overlay:open-link', { url: '' })).ok === false);
  linkRes = await invoke('overlay:open-link', { url: 'https://example.com/a', browser: 'brave', path: path.join(TMP, 'no-such-browser.exe') });
  check('open-link missing browser falls back', linkRes.ok === true && linkRes.fallback === true && linkRes.error === 'not-found' && linkRes.browser === 'default', linkRes);
  /* Windows cannot start a shell script, so use the running node.exe there. */
  const fakeBrowser = process.platform === 'win32' ? process.execPath : path.join(TMP, 'fake-browser.sh');
  if (process.platform !== 'win32') fs.writeFileSync(fakeBrowser, '#!/bin/sh\nexit 0\n', { mode: 0o755 });
  linkRes = await invoke('overlay:open-link', { url: 'https://example.com/b', browser: 'chrome', path: fakeBrowser });
  check('open-link launches picked browser', linkRes.ok === true && linkRes.launched === true && linkRes.fallback === false && linkRes.browser === 'chrome', linkRes);
  const detect = await invoke('overlay:detect-browsers');
  check('detect-browsers returns all keys', detect.ok === true && ['edge', 'brave', 'chrome', 'firefox'].every((k) => typeof detect.browsers[k] === 'string'), detect);
  settings.openDialog = { canceled: false, filePaths: [fakeBrowser] };
  check('browse-browser returns picked path', (await invoke('overlay:browse-browser', 'chrome')).path === fakeBrowser);
  settings.openDialog = { canceled: true };
  check('browse-browser canceled', (await invoke('overlay:browse-browser', 'chrome')).canceled === true);

  invoke('overlay:mode', 'card', false);
  win.setBounds({ x: 770, y: 240, width: 380, height: 560 });
  let view = await invoke('overlay:notes-view', true);
  check('big notes view grows the window', view.ok === true && win.bounds.width === 1120 && win.bounds.height === 760 && win.bounds.x === 400 && win.bounds.y === 140, { view, b: win.bounds });
  invoke('overlay:mode', 'bar', false);
  view = await invoke('overlay:notes-view', true);
  check('big notes view refused in bar mode', view.ok === false && view.error === 'mode', view);
  invoke('overlay:mode', 'card', false);
  await invoke('overlay:notes-view', true);
  view = await invoke('overlay:notes-view', false);
  check('closing big notes view restores card size', view.ok === true && win.bounds.width === 380 && win.bounds.height === 560, { view, b: win.bounds });

  // ---- Fullscreen ----
  invoke('overlay:mode', 'card', false);
  win.setBounds({ x: 770, y: 240, width: 380, height: 560 });
  win.webContents.sent.length = 0;
  let fsReply = await invoke('overlay:set-fullscreen', true);
  check(
    'fullscreen covers the whole display',
    fsReply.ok === true && fsReply.fullscreen === true && win.bounds.x === 0 && win.bounds.y === 0 && win.bounds.width === 1920 && win.bounds.height === 1080 && win.opts.fullscreenable === true,
    { fsReply, b: win.bounds, fullscreenable: win.opts.fullscreenable }
  );
  check('fullscreen change sent to renderer', lastSent(win, 'overlay:fullscreen-changed') && lastSent(win, 'overlay:fullscreen-changed').fullscreen === true, win.webContents.sent);
  let bigInFs = await invoke('overlay:notes-view', true);
  check('big notes view stays fullscreen', bigInFs.ok === true && win.bounds.width === 1920 && win.bounds.height === 1080, { bigInFs, b: win.bounds });
  const fsMove = await invoke('overlay:move', 1);
  check('fullscreen moves to the next monitor', fsMove.index === 1 && win.bounds.x === 1920 && win.bounds.y === 0 && win.bounds.width === 1280 && win.bounds.height === 1024, { fsMove, b: win.bounds });
  fsReply = await invoke('overlay:set-fullscreen', false);
  check(
    'leaving fullscreen restores the big notes view on that monitor',
    fsReply.ok === true && fsReply.fullscreen === false && win.bounds.width === 1120 && win.bounds.height === 760 && win.bounds.x === 1920 + (1280 - 1120) / 2 && win.bounds.y === (984 - 760) / 2,
    { fsReply, b: win.bounds }
  );
  await invoke('overlay:notes-view', false);
  check('closing big view after fullscreen returns to card size', win.bounds.width === 380 && win.bounds.height === 560, win.bounds);
  win.setBounds({ x: 1920 + 100, y: 120, width: 420, height: 600 });
  check('card on display B before fullscreen', win.bounds.x === 2020 && win.bounds.width === 420, win.bounds);
  fsReply = await invoke('overlay:set-fullscreen', true);
  check('fullscreen from card view covers display B', fsReply.ok === true && win.bounds.x === 1920 && win.bounds.y === 0 && win.bounds.width === 1280 && win.bounds.height === 1024, win.bounds);
  fsReply = await invoke('overlay:set-fullscreen', false);
  check('leaving fullscreen restores the card size', fsReply.ok === true && win.bounds.width === 420 && win.bounds.height === 600 && win.bounds.x === 1920 + (1280 - 420) / 2 && win.bounds.y === (984 - 600) / 2, win.bounds);
  win.setBounds({ x: 750, y: 220, width: 420, height: 600 });
  fsReply = await invoke('overlay:set-fullscreen', true);
  check('fullscreen from card covers display A', fsReply.ok === true && win.bounds.x === 0 && win.bounds.y === 0 && win.bounds.width === 1920 && win.bounds.height === 1080, win.bounds);
  invoke('overlay:mode', 'bar', false);
  check('bar mode leaves fullscreen', win.bounds.width === 660 && win.bounds.height === 74 && lastSent(win, 'overlay:fullscreen-changed').fullscreen === false, { b: win.bounds, sent: lastSent(win, 'overlay:fullscreen-changed') });
  fsReply = await invoke('overlay:set-fullscreen', true);
  check('fullscreen refused in bar mode', fsReply.ok === false && fsReply.error === 'mode', fsReply);
  check('leaving fullscreen for bar mode keeps the pinned state', win.alwaysOnTop === true, win.alwaysOnTop);
  invoke('overlay:mode', 'card', false);
  check(
    'card size survives fullscreen -> bar -> card',
    win.bounds.width === 420 && win.bounds.height === 600,
    win.bounds
  );
  await invoke('overlay:pin', false);
  check('unpin clears always on top', win.alwaysOnTop === false, win.alwaysOnTop);
  fsReply = await invoke('overlay:set-fullscreen', true);
  check('fullscreen forces always on top', fsReply.ok === true && win.alwaysOnTop === true, win.alwaysOnTop);
  fsReply = await invoke('overlay:set-fullscreen', false);
  check('leaving fullscreen restores the unpinned state', fsReply.ok === true && win.alwaysOnTop === false, win.alwaysOnTop);
  fsReply = await invoke('overlay:set-fullscreen', true);
  invoke('overlay:mode', 'bar', false);
  check('fullscreen to bar restores the unpinned state', win.alwaysOnTop === false, win.alwaysOnTop);
  invoke('overlay:mode', 'card', false);
  check('card size survives unpinned fullscreen -> bar -> card', win.bounds.width === 420 && win.bounds.height === 600, win.bounds);
  await invoke('overlay:pin', true);
  fsReply = await invoke('overlay:set-fullscreen', true);
  fsReply = await invoke('overlay:set-fullscreen', false);
  check('leaving fullscreen keeps the pinned state on top', fsReply.ok === true && win.alwaysOnTop === true, win.alwaysOnTop);

  // ---- Export a text / Markdown file ----
  const mdPath = path.join(TMP, 'my-note.md');
  settings.saveDialog = { canceled: false, filePath: mdPath };
  let fileReply = await invoke('overlay:export-file', { text: '# Note\n\nBody **here**', name: 'My Note-2026-12-18.md', format: 'md' });
  check('export-file writes markdown', fileReply.ok === true && fileReply.name === 'my-note.md' && fs.readFileSync(mdPath, 'utf8').includes('Body **here**'), fileReply);
  settings.saveDialog = { canceled: false, filePath: path.join(TMP, 'clean.txt') };
  fileReply = await invoke('overlay:export-file', { text: 'hello', name: 'bad/name with spaces?.txt', format: 'txt' });
  const suggested = settings.lastSaveOptions && settings.lastSaveOptions.defaultPath ? settings.lastSaveOptions.defaultPath : '';
  check(
    'export-file cleans the suggested name and keeps the extension',
    fileReply.ok === true && fileReply.name === 'clean.txt' && suggested === path.join(TMP, 'bad-name-with-spaces-.txt') && settings.lastSaveOptions.filters[0].extensions[0] === 'txt',
    { fileReply, suggested }
  );
  check('export dialog starts in the last export folder', settings.lastSaveOptions.defaultPath === path.join(TMP, 'bad-name-with-spaces-.txt'), settings.lastSaveOptions.defaultPath);
  const htmlPath = path.join(TMP, 'page.html');
  settings.saveDialog = { canceled: false, filePath: htmlPath };
  fileReply = await invoke('overlay:export-file', { text: '<!doctype html><p>Hello</p>', name: 'My Note-2026-12-20.html', format: 'html' });
  check(
    'export-file writes html and offers a web page filter',
    fileReply.ok === true && fileReply.name === 'page.html' && fs.readFileSync(htmlPath, 'utf8').includes('<p>Hello</p>') && settings.lastSaveOptions.defaultPath === path.join(TMP, 'My-Note-2026-12-20.html') && settings.lastSaveOptions.title === 'Export web page' && settings.lastSaveOptions.filters[0].extensions[0] === 'html',
    { fileReply, options: settings.lastSaveOptions }
  );
  settings.saveDialog = { canceled: true };
  fileReply = await invoke('overlay:export-file', { text: 'hello', name: 'a.md' });
  check('export-file canceled', fileReply.ok === false && fileReply.canceled === true, fileReply);
  check('export-file rejects empty text', (await invoke('overlay:export-file', { text: '', name: 'a.md' })).ok === false);
  /* ZIP export: exact bytes, .zip filter, and bad payload checks. */
  const zipPath = path.join(TMP, 'bundle.zip');
  const zipBytes = Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.alloc(40, 7)]);
  settings.saveDialog = { canceled: false, filePath: zipPath };
  fileReply = await invoke('overlay:export-file', { base64: zipBytes.toString('base64'), name: 'overlay-notes-2026-12-18.zip', format: 'zip' });
  check('export-file writes zip bytes', fileReply.ok === true && fileReply.name === 'bundle.zip' && Buffer.compare(fs.readFileSync(zipPath), zipBytes) === 0 && settings.lastSaveOptions.filters[0].extensions[0] === 'zip', fileReply);
  settings.saveDialog = { canceled: false, filePath: path.join(TMP, 'bad.zip') };
  fileReply = await invoke('overlay:export-file', { base64: Buffer.alloc(64, 1).toString('base64'), name: 'bad.zip', format: 'zip' });
  check('export-file rejects a payload that is not a zip', fileReply.ok === false && fileReply.error === 'bad-zip' && !fs.existsSync(path.join(TMP, 'bad.zip')), fileReply);
  fileReply = await invoke('overlay:export-file', { base64: 'not base64 !!', name: 'bad.zip', format: 'zip' });
  check('export-file rejects bad base64 for zip', fileReply.ok === false && fileReply.error === 'bad-zip', fileReply);
  fileReply = await invoke('overlay:export-file', { base64: '', name: 'bad.zip', format: 'zip' });
  check('export-file rejects an empty zip payload', fileReply.ok === false, fileReply);

  const mediaExportPath = path.join(TMP, 'notes-media-export.json');
  const notesText = JSON.stringify({ format: 'overlay-backup', version: 1, state: { tab: 'notes', notes: [], noteFolders: [] } });
  settings.saveDialog = { canceled: false, filePath: mediaExportPath };
  reply = await invoke('overlay:export-data', { text: notesText, name: 'overlay-backup.json', media: { 'img-1': PNG_URL } });
  const mediaEnv = JSON.parse(fs.readFileSync(mediaExportPath, 'utf8'));
  check('export merges media map into envelope', reply.ok === true && mediaEnv.media && mediaEnv.media['img-1'] === PNG_URL && mediaEnv.state.tab === 'notes', reply);
  settings.saveDialog = { canceled: false, filePath: path.join(TMP, 'notes-media-big.json') };
  reply = await invoke('overlay:export-data', { text: notesText, name: 'big.json', media: { 'img-1': 'data:image/png;base64,' + 'A'.repeat(8 * 1024 * 1024) } });
  check('export with media passes the old 8 MB limit', reply.ok === true && fs.existsSync(path.join(TMP, 'notes-media-big.json')), reply);
  const importMediaPath = path.join(TMP, 'notes-import-media.json');
  fs.writeFileSync(importMediaPath, JSON.stringify({ state: { notes: [] }, media: { 'img-1': 'data:image/png;base64,' + 'A'.repeat(8 * 1024 * 1024) } }));
  settings.openDialog = { canceled: false, filePaths: [importMediaPath] };
  reply = await invoke('overlay:import-data');
  check('import with media passes the old 8 MB limit', reply.ok === true && /"media"\s*:/.test(reply.text), reply.ok === true ? reply.name : reply);
  const bigPlainPath = path.join(TMP, 'big-plain.json');
  fs.writeFileSync(bigPlainPath, JSON.stringify({ state: { notes: [] } }) + ' '.repeat(8 * 1024 * 1024));
  settings.openDialog = { canceled: false, filePaths: [bigPlainPath] };
  reply = await invoke('overlay:import-data');
  check('import without media still rejects over 8 MB', reply.ok === false && reply.error === 'too-big', reply);

  // ---- Drag ghost window ----
  check('ghost label width clamps 92..220 px', ghostWidth('Timer') === 92 && ghostWidth('Checklist') === 101 && ghostWidth('T'.repeat(40)) === 220, [ghostWidth('Timer'), ghostWidth('Checklist'), ghostWidth('T'.repeat(40))]);
  check(
    'clampGhostRect keeps the label on screen, also on negative monitors',
    JSON.stringify(clampGhostRect(1900, 5, 120, 34, { x: 0, y: 0, width: 1920, height: 1040 })) === JSON.stringify({ x: 1800, y: 5, width: 120, height: 34 }) &&
      JSON.stringify(clampGhostRect(-1930, -20, 120, 34, { x: -1920, y: 0, width: 1920, height: 1040 })) === JSON.stringify({ x: -1920, y: 0, width: 120, height: 34 }) &&
      clampGhostRect(10, 10, 300, 34, { x: 0, y: 0, width: 200, height: 100 }).width === 200,
    'clamp'
  );
  send('overlay:bar-drag-start', { label: 'Timer', point: { x: 300, y: 20 } });
  const ghostWin = FakeWindow.all.find((w) => w.loaded && /ghost\.html$/.test(w.loaded.file));
  check('drag ghost window created on first drag', Boolean(ghostWin), FakeWindow.all.map((w) => w.loaded && w.loaded.file));
  if (ghostWin) {
    ghostWin.webContents.emit('did-finish-load');
    check('drag ghost shows with label', ghostWin.visible === true && lastSent(ghostWin, 'ghost:label') === 'Timer', { vis: ghostWin.visible, lbl: lastSent(ghostWin, 'ghost:label') });
    send('overlay:bar-drag-move', { x: 400, y: 30 });
    check('drag ghost follows the pointer', ghostWin.bounds.x === 400 - 46 && ghostWin.bounds.y === 30 - 17, ghostWin.bounds);
    send('overlay:bar-drag-end');
    check('drag ghost hides on drop', ghostWin.visible === false);
    send('overlay:bar-drag-move', { x: 500, y: 50 });
    check('drag ghost stays hidden after drop', ghostWin.bounds.x === 400 - 46, ghostWin.bounds);
    send('overlay:bar-drag-start', { label: 'Timer', point: { x: 1910, y: 20 } });
    check('drag ghost clamps inside the work area near the right edge', ghostWin.visible === true && ghostWin.bounds.x === 1920 - 92 && ghostWin.bounds.width === 92, ghostWin.bounds);
    send('overlay:bar-drag-move', { x: 1915, y: 1035 });
    check('drag ghost clamps at the bottom edge', ghostWin.bounds.y === 1040 - 34, ghostWin.bounds);
    send('overlay:bar-drag-end');
  }

  // ---- Automatic backups and error log ----
  const backupsDir = path.join(TMP, 'userData', 'backups');
  let blist = await invoke('overlay:backup-list');
  check('backup list starts empty', blist.ok === true && Array.isArray(blist.items) && blist.items.length === 0, blist);
  const stateText = JSON.stringify({ tab: 'timer', timers: [] });
  let saved = await invoke('overlay:backup-save', { text: stateText, reason: 'manual', keep: 3 });
  check('manual backup saved', saved.ok === true && saved.kept === 3 && saved.name.startsWith('manual-') && fs.existsSync(path.join(backupsDir, saved.name)), saved);
  let env = JSON.parse(fs.readFileSync(path.join(backupsDir, saved.name), 'utf8'));
  check('backup has envelope', env.format === 'overlay-backup' && env.version === 1 && env.reason === 'manual' && env.state.tab === 'timer', env);
  saved = await invoke('overlay:backup-save', { text: JSON.stringify({ tab: 'alarm' }), reason: 'manual', keep: 3 });
  saved = await invoke('overlay:backup-save', { text: JSON.stringify({ tab: 'calc' }), reason: 'manual', keep: 3 });
  blist = await invoke('overlay:backup-list');
  check('backup list newest first', blist.items.length === 3 && blist.items[0].savedAt >= blist.items[2].savedAt, blist.items.map((i) => i.name));
  const rotated = await invoke('overlay:backup-save', { text: JSON.stringify({ tab: 'check' }), reason: 'manual', keep: 3 });
  blist = await invoke('overlay:backup-list');
  check('backup rotation keeps 3', blist.items.length === 3 && rotated.ok === true && rotated.removed === 1, { n: blist.items.length, rotated });
  const newest = blist.items[0].name;
  let got = await invoke('overlay:backup-restore', newest);
  check('backup restore reads json', got.ok === true && JSON.parse(got.text).state.tab === 'check', got.ok);
  check('backup restore rejects path tricks', (await invoke('overlay:backup-restore', '../overlay-errors.log')).ok === false && (await invoke('overlay:backup-delete', '..\\x')).ok === false && (await invoke('overlay:backup-restore', 'meta.json')).ok === false);
  check('backup restore rejects missing', (await invoke('overlay:backup-restore', 'manual-2000-01-01T00-00-00-000Z.json')).ok === false);
  check('backup save rejects bad json', (await invoke('overlay:backup-save', { text: 'not json', reason: 'manual' })).ok === false);
  send('overlay:backup-auto', { text: JSON.stringify({ tab: 'timer', auto: 1 }), reason: 'auto', keep: 3 });
  await sleep(20);
  blist = await invoke('overlay:backup-list');
  const autoCount1 = blist.items.filter((i) => i.reason === 'auto').length;
  send('overlay:backup-auto', { text: JSON.stringify({ tab: 'timer', auto: 1 }), reason: 'auto', keep: 3 });
  await sleep(20);
  check('auto backup dedupes the same state', autoCount1 === 1 && (await invoke('overlay:backup-list')).items.filter((i) => i.reason === 'auto').length === 1, autoCount1);
  send('overlay:backup-auto', { text: JSON.stringify({ tab: 'timer', auto: 2 }), reason: 'auto', keep: 3 });
  await sleep(20);
  check('auto backup saves a changed state', (await invoke('overlay:backup-list')).items.filter((i) => i.reason === 'auto').length === 2);
  const conf = await invoke('overlay:backup-config', 500);
  check('backup keep clamped 1..20', conf.ok === true && conf.keep === 20, conf);
  check('backup keep lower bound', (await invoke('overlay:backup-config', -3)).keep === 1);
  check('backup keep default for junk', (await invoke('overlay:backup-config', 'abc')).keep === 5);
  got = await invoke('overlay:backup-delete', (await invoke('overlay:backup-list')).items[0].name);
  check('backup delete works', got.ok === true);
  send('overlay:log-error', { where: 'test', message: 'Boom ' + 'x'.repeat(2000), stack: 'Error: boom\n  at test' });
  send('overlay:log-error', { where: 'second', message: 'Second line' });
  let log = await invoke('overlay:error-log');
  check('error log keeps capped entries', log.ok === true && log.text.includes('[renderer]') && log.text.includes('Boom') && log.text.includes('xxxx') && log.text.length < 4000, log.text.length);
  check('error log caps message at 600', !log.text.includes('x'.repeat(700)));
  check('error log has startup line from app', (await invoke('overlay:error-log')).text.includes('[app] startup'), 'startup line');
  await invoke('overlay:error-log-clear');
  log = await invoke('overlay:error-log');
  check('error log clear', log.text === '');
  check('backup folder open reports ok', (await invoke('overlay:backup-open')).ok === true);

  // ---- Notes backups with media files ----
  await invoke('overlay:media-save', 'img-1', PNG_URL);
  const notesBackup = await invoke('overlay:backup-save', {
    text: JSON.stringify({ tab: 'notes', notes: [{ id: 'n1', title: 'T', blocks: [{ id: 'b1', type: 'image', mediaId: 'img-1' }] }] }),
    reason: 'manual',
    keep: 5,
    media: ['img-1'],
  });
  const notesBackupDir = path.join(backupsDir, notesBackup.name);
  check('backup with media saves a folder', notesBackup.ok === true && fs.existsSync(notesBackupDir) && fs.statSync(notesBackupDir).isDirectory() && fs.existsSync(path.join(notesBackupDir, 'state.json')) && fs.existsSync(path.join(notesBackupDir, 'media', 'img-1.png')), notesBackup);
  await invoke('overlay:media-delete', 'img-1');
  got = await invoke('overlay:backup-restore', notesBackup.name);
  mres = await invoke('overlay:media-load', 'img-1');
  check('backup read does not touch live media before confirm', got.ok === true && JSON.parse(got.text).state.notes[0].id === 'n1' && mres.ok === false, { got: got.ok, mres });
  const restoreMedia = await invoke('overlay:backup-restore-media', notesBackup.name);
  mres = await invoke('overlay:media-load', 'img-1');
  check('backup restore-media brings images back', restoreMedia.ok === true && restoreMedia.restored >= 1 && mres.ok === true && mres.dataUrl === PNG_URL, { restoreMedia, mres });
  const listed = await invoke('overlay:backup-list');
  check('backup list shows media folder', listed.items.some((item) => item.name === notesBackup.name && item.media === true), listed.items.map((i) => [i.name, i.media]));
  await invoke('overlay:backup-delete', notesBackup.name);
  check('backup delete removes media folder', (await invoke('overlay:backup-list')).items.every((item) => item.name !== notesBackup.name) && !fs.existsSync(notesBackupDir));

  // ---- Module detach: open animation must not drop ----
  invoke('overlay:mode', 'bar', false);
  const bar = win.getBounds();
  cursor.x = bar.x + bar.width / 2; cursor.y = bar.y + bar.height / 2;
  const before = FakeWindow.all.length;
  const detachResult = await invoke('overlay:module-detach', { module: 'timer', config: { x: 300, y: 300, w: 300, h: 300, opacity: 0.9 }, from: { x: 320, y: 40 } });
  const mw = FakeWindow.all[FakeWindow.all.length - 1];
  check('module window created after main', FakeWindow.all.length === before + 1 && detachResult && detachResult.width === 300 && detachResult.height === 300, { detachResult, n: FakeWindow.all.length - before });
  check('module loads module.html with m=timer', mw.loaded && /module\.html$/.test(mw.loaded.file) && mw.loaded.extra && mw.loaded.extra.query && mw.loaded.extra.query.m === 'timer', mw.loaded);
  check('module opens hidden', mw.visible === false);
  win.webContents.sent.length = 0;
  mw.emit('ready-to-show');
  await sleep(320);
  check('module survives open tween over bar', mw.isDestroyed() === false && mw.visible === true, { destroyed: mw.isDestroyed(), visible: mw.visible, sent: win.webContents.sent.map((m) => m.channel) });
  check('module-open sent to main', sentCount(win, 'overlay:module-open') === 1, win.webContents.sent);
  check('no module-closed during open', sentCount(win, 'overlay:module-closed') === 0, win.webContents.sent);
  send('overlay:module-sync', { timer: { theme: { accent: '#fff' }, timers: [] } });
  check('module sync delivered', lastSent(mw, 'module:data') && lastSent(mw, 'module:data').timers.length === 0, lastSent(mw, 'module:data'));
  send('module:action', { module: 'timer', action: 'toggle', id: 't1' });
  check('module action forwarded', lastSent(win, 'overlay:module-action').module === 'timer', lastSent(win, 'overlay:module-action'));
  cursor.x = center(bar).x; cursor.y = center(bar).y;
  await sleep(400);
  mw.setBounds({ x: bar.x + 20, y: bar.y + 6, width: 300, height: 300 });
  await sleep(420);
  check('module drops back to bar when over it', mw.isDestroyed() === true && sentCount(win, 'overlay:module-closed') === 1, { destroyed: mw.isDestroyed(), sent: win.webContents.sent.filter((m) => /module|bar-drop/.test(m.channel)) });
  check('bar-drop highlight cleared on drop', lastSent(win, 'overlay:bar-drop') && lastSent(win, 'overlay:bar-drop').active === false, win.webContents.sent.filter((m) => m.channel === 'overlay:bar-drop'));

  // ---- Hand-move near bar, pointer away -> pushed off ----
  win.webContents.sent.length = 0;
  cursor.x = 100; cursor.y = 600;
  await invoke('overlay:module-detach', { module: 'calc', config: { x: 200, y: 200, w: 400, h: 500 }, from: null });
  const mw2 = FakeWindow.all[FakeWindow.all.length - 1];
  mw2.emit('ready-to-show');
  check('module with no from uses opacity at once (no corner tween)', mw2.visible === true && mw2.opacity === 1 && mw2.bounds.x === 200 && mw2.bounds.y === 200, { op: mw2.opacity, b: mw2.bounds });
  await sleep(420);
  const rest2 = mw2.getBounds();
  check('module rest bounds set without tween', rest2.x === 200 && rest2.y === 200 && rest2.width === 400 && rest2.height === 500, rest2);
  mw2.setBounds({ x: bar.x + 30, y: bar.y + 10, width: 400, height: 500 });
  mw2.emit('moved');
  await sleep(80);
  const pushed = mw2.getBounds();
  check('pushed off bar when pointer is away', mw2.isDestroyed() === false && pushed.y >= bar.y + bar.height + 10 && pushed.x === bar.x + 30, { pushed, bar, destroyed: mw2.isDestroyed() });
  mw2.setBounds({ ...pushed, width: 420 });
  mw2.emit('resized');
  await sleep(200);
  check('module bounds reported to main', lastSent(win, 'overlay:module-bounds') && lastSent(win, 'overlay:module-bounds').module === 'calc' && lastSent(win, 'overlay:module-bounds').bounds.width === 420, lastSent(win, 'overlay:module-bounds'));
  await invoke('overlay:module-config', 'calc', { opacity: 0.5, action: 'click', delayMs: 1000 });
  check('module config applies opacity', mw2.opacity === 0.5, mw2.opacity);
  win.webContents.sent.length = 0;
  await invoke('overlay:module-attach', 'calc');
  check('module attach closes without notify', mw2.isDestroyed() === true && sentCount(win, 'overlay:module-closed') === 0, win.webContents.sent);
  await invoke('overlay:module-detach', { module: 'alarm', config: {}, from: null });
  const mw3 = FakeWindow.all[FakeWindow.all.length - 1];
  mw3.emit('ready-to-show');
  send('module:close', 'alarm');
  check('module close notifies main', mw3.isDestroyed() === true && lastSent(win, 'overlay:module-closed').module === 'alarm', win.webContents.sent.filter((m) => m.channel === 'overlay:module-closed'));

  // ---- Detach from settings (x/y null) must use default placement, not 0,0 ----
  const detachNull = await invoke('overlay:module-detach', { module: 'stopwatch', config: { x: null, y: null, w: null, h: null, opacity: 1, action: 'off', delayMs: 2000, dimMode: 'to', dimTo: 0.3, dimBy: 0.5 }, from: null });
  const mwNull = FakeWindow.all[FakeWindow.all.length - 1];
  mwNull.emit('ready-to-show');
  const bNull = mwNull.getBounds();
  check('detach with null x/y uses default placement', bNull.x > 0 && bNull.y >= 40 && bNull.width === 250 && bNull.height === 170, { bNull, detachNull });
  await invoke('overlay:module-attach', 'stopwatch');
  const detachBig = await invoke('overlay:module-detach', { module: 'stopwatch', config: { x: -50, y: -50, w: -5, h: 1000000000 }, from: null });
  const mwBig = FakeWindow.all[FakeWindow.all.length - 1];
  mwBig.emit('ready-to-show');
  const bBig = mwBig.getBounds();
  check('detach clamps bad size and keeps window on screen', bBig.x >= 0 && bBig.y >= 0 && bBig.width >= 180 && bBig.width <= 400 && bBig.height > 170 && bBig.height <= 2000, { bBig, detachBig });
  await invoke('overlay:module-attach', 'stopwatch');
  /* A restored window saved on a monitor that is no longer connected comes back on screen. */
  const detachOff = await invoke('overlay:module-detach', { module: 'stopwatch', config: { x: 9000, y: 5000, w: 300, h: 200, opacity: 1, action: 'off', delayMs: 2000, dimMode: 'to', dimTo: 0.3, dimBy: 0.5 }, from: null });
  const mwOff = FakeWindow.all[FakeWindow.all.length - 1];
  mwOff.emit('ready-to-show');
  const bOff = mwOff.getBounds();
  check(
    'off-screen module restore stays on a connected display',
    detachOff.ok !== false && bOff.width === 300 && bOff.height === 200 && bOff.x >= 0 && bOff.x + bOff.width <= 1920 && bOff.y >= 0 && bOff.y + bOff.height <= 1040,
    { bOff, detachOff }
  );
  await invoke('overlay:module-attach', 'stopwatch');

  // ---- Tray / window basics ----
  win.setBounds({ x: 100, y: 100, width: 380, height: 560 });
  trayMenu.template.find((i) => /overlay/i.test(i.label)).click();
  check('tray toggles hide', win.visible === false, win.visible);
  trayMenu.template.find((i) => /overlay/i.test(i.label)).click();
  check('tray toggles show', win.visible === true, win.visible);
  win.close();
  check('close hides to tray', win.isDestroyed() === false && win.visible === false, { d: win.isDestroyed(), v: win.visible });
  check('default hotkeys registered', registeredShortcuts.has('Control+Alt+M') && typeof registeredShortcuts.get('Control+Alt+O') === 'function', Array.from(registeredShortcuts.keys()));
  let hotkeyOk = await invoke('overlay:hotkey', 'Control+Alt+S');
  check('stopwatch hotkey register ok', hotkeyOk === true && typeof registeredShortcuts.get('Control+Alt+S') === 'function', hotkeyOk);
  hotkeyOk = await invoke('overlay:hotkey', '');
  check('stopwatch hotkey clear', hotkeyOk === true && !registeredShortcuts.has('Control+Alt+S'), hotkeyOk);

  // ---- Updates ----
  let up = await invoke('overlay:update-status');
  check('update status starts idle with the app version', up.ok === true && up.status.state === 'idle' && up.status.current === '2.8.0', up);
  check('updater downloads only when asked', fakeAutoUpdater.autoDownload === false && fakeAutoUpdater.autoInstallOnAppQuit === true && fakeAutoUpdater.allowPrerelease === false, { autoDownload: fakeAutoUpdater.autoDownload, autoInstall: fakeAutoUpdater.autoInstallOnAppQuit });
  updateCalls.checkError = 'offline';
  up = await invoke('overlay:update-check');
  check('update check error state', up.ok === false && up.error === 'check' && up.status.state === 'error', up);
  updateCalls.checkError = null;
  updateCalls.nextVersion = '';
  up = await invoke('overlay:update-check');
  check('update check up to date', up.ok === true && up.status.state === 'latest' && up.status.latest === '2.8.0', up);
  updateCalls.nextVersion = '9.9.9';
  up = await invoke('overlay:update-check');
  check('update check finds a newer version', up.ok === true && up.status.state === 'available' && up.status.latest === '9.9.9', up);
  check('update status sent to the page', lastSent(win, 'overlay:update-status') && lastSent(win, 'overlay:update-status').state === 'available', lastSent(win, 'overlay:update-status'));
  up = await invoke('overlay:update-install');
  check('install before download is refused', up.ok === false && up.error === 'not-ready' && updateCalls.installs.length === 0, up);
  updateCalls.downloadError = 'network';
  up = await invoke('overlay:update-download');
  check('download error state', up.ok === false && up.error === 'download' && up.status.state === 'error', up);
  updateCalls.downloadError = null;
  await invoke('overlay:update-check');
  up = await invoke('overlay:update-download');
  check('download reaches 100%', up.ok === true && up.status.state === 'downloaded' && up.status.percent === 100 && up.status.latest === '9.9.9' && updateCalls.downloads === 2, up);
  updateCalls.installError = 'installer failed';
  up = await invoke('overlay:update-install');
  await sleep(10);
  let upFailed = await invoke('overlay:update-status');
  check('failed install reports an error and allows a retry', up.ok === true && upFailed.status.state === 'error' && upFailed.status.message === 'installer failed' && updateCalls.installs.length === 0, { up, upFailed });
  updateCalls.installError = null;
  await invoke('overlay:update-check');
  await invoke('overlay:update-download');
  up = await invoke('overlay:update-install');
  await sleep(10);
  check('install runs the installer silently then reopens the app', up.ok === true && updateCalls.installs.length === 1 && updateCalls.installs[0][0] === true && updateCalls.installs[0][1] === true, { up, calls: updateCalls.installs });
  fakeElectron.app.isPackaged = false;
  up = await invoke('overlay:update-status');
  check('updates disabled in a source run', up.status.state === 'disabled' && up.status.message === 'dev', up);
  fakeElectron.app.isPackaged = true;
  process.env.PORTABLE_EXECUTABLE_FILE = 'X:\\Overlay.exe';
  up = await invoke('overlay:update-status');
  check('updates disabled for the portable exe', up.status.state === 'disabled' && up.status.message === 'portable', up);
  delete process.env.PORTABLE_EXECUTABLE_FILE;
  up = await invoke('overlay:update-status');
  check('update status returns to idle when the gate is off', up.status.state === 'idle', up);
  up = await invoke('overlay:update-auto', { enabled: true, intervalMinutes: 30 });
  check(
    'auto check setting reaches the updater and reports file paths',
    up && up.ok === true && up.status.backupsDir === path.join(TMP, 'userData', 'backups') && up.status.mediaDir === path.join(TMP, 'userData', 'media') && up.status.logFile === path.join(TMP, 'userData', 'overlay-errors.log') && up.status.exePath === path.join(TMP, 'Programs', 'Overlay', 'Overlay.exe') && up.status.installDir === path.join(TMP, 'Programs', 'Overlay') && /[\\/]pending$/.test(up.status.updateDir) && up.status.autoCheck.enabled === true && up.status.autoCheck.intervalMinutes === 30,
    up && up.status
  );
  up = await invoke('overlay:update-auto', { enabled: false });
  check('auto check can be turned off from the page', up && up.ok === true && up.status.state === 'idle', up && up.status);
  const locStatus = await invoke('overlay:update-status');
  check(
    'update status lists the default data location',
    locStatus && locStatus.status.dataLocation && locStatus.status.dataLocation.migrated === false && locStatus.status.dataLocation.defaultDir === path.join(TMP, 'userData') && locStatus.status.dataLocation.movedAt === '' && locStatus.status.dataLocation.movedFrom === '' && locStatus.status.dataLocation.missingDir === '',
    locStatus && locStatus.status.dataLocation
  );

  /* ---- Migrate data (Update panel) ---- */
  const migrateBase = path.join(TMP, 'migrate');
  fs.mkdirSync(migrateBase, { recursive: true });
  const dataDirNow = path.join(TMP, 'userData');
  const planFile = path.join(dataDirNow, 'migrate-plan.json');
  settings.messageBox = { response: 0 };

  settings.openDialog = { canceled: true, filePaths: [] };
  let mig = await invoke('overlay:update-migrate');
  check('migrate stops when the folder picker is canceled', mig.ok === false && mig.canceled === true && !fs.existsSync(planFile) && settings.lastOpenOptions && settings.lastOpenOptions.properties.includes('openDirectory'), { mig, opts: settings.lastOpenOptions });

  settings.openDialog = { canceled: false, filePaths: [dataDirNow] };
  mig = await invoke('overlay:update-migrate');
  check('migrate refuses the folder already in use', mig.ok === false && mig.error === 'same' && !fs.existsSync(planFile), mig);

  const insideDir = path.join(dataDirNow, 'inner');
  settings.openDialog = { canceled: false, filePaths: [insideDir] };
  mig = await invoke('overlay:update-migrate');
  check('migrate refuses a folder inside the data folder', mig.ok === false && mig.error === 'inside' && !fs.existsSync(insideDir), mig);

  const fullDir = path.join(migrateBase, 'full');
  fs.mkdirSync(fullDir, { recursive: true });
  fs.writeFileSync(path.join(fullDir, 'keep.txt'), 'x', 'utf8');
  settings.openDialog = { canceled: false, filePaths: [fullDir] };
  mig = await invoke('overlay:update-migrate');
  check('migrate refuses a folder that is not empty', mig.ok === false && mig.error === 'not-empty' && !fs.existsSync(planFile), mig);

  const cancelDir = path.join(migrateBase, 'cancel');
  fs.mkdirSync(cancelDir, { recursive: true });
  settings.openDialog = { canceled: false, filePaths: [cancelDir] };
  settings.messageBox = { response: 1 };
  mig = await invoke('overlay:update-migrate');
  check('migrate stops when the user cancels the confirm box', mig.ok === false && mig.canceled === true && !fs.existsSync(planFile) && settings.lastMessageBox && settings.lastMessageBox.buttons[0] === 'Migrate and restart' && settings.lastMessageBox.detail.includes(cancelDir) && settings.relaunched === 0, { mig, box: settings.lastMessageBox, relaunched: settings.relaunched });

  const goodDir = path.join(migrateBase, 'moved');
  settings.openDialog = { canceled: false, filePaths: [goodDir] };
  settings.messageBox = { response: 0 };
  const beforeRelaunch = settings.relaunched;
  mig = await invoke('overlay:update-migrate');
  const planNow = fs.existsSync(planFile) ? JSON.parse(fs.readFileSync(planFile, 'utf8')) : null;
  check('migrate writes the plan and restarts', mig.ok === true && mig.restarting === true && mig.target === goodDir && planNow && planNow.format === 'overlay-data-move-plan' && planNow.dataDir === goodDir && settings.lastMessageBox && settings.lastMessageBox.detail.includes(goodDir), { mig, planNow, box: settings.lastMessageBox });
  mig = await invoke('overlay:update-migrate');
  check('migrate refuses a second move while one is waiting', mig.ok === false && mig.error === 'pending', mig);
  await sleep(480);
  check('migrate relaunches the app after the plan is saved', settings.relaunched === beforeRelaunch + 1, settings.relaunched);
  fs.rmSync(planFile, { force: true });
  const openBeforeBack = settings.openCalls;
  mig = await invoke('overlay:update-migrate', { toDefault: true });
  check('migrate back is refused when the data is already in the default folder', mig.ok === false && mig.error === 'same' && !fs.existsSync(planFile) && settings.openCalls === openBeforeBack, mig);

  // ---- Splash fallback paths ----
  const clearWindows = () => FakeWindow.all.forEach((w) => { if (!w.destroyed) w.destroy(); });
  clearWindows();
  await sleep(20);
  settings.reducedMotion = false;
  appEvents.emit('activate');
  await sleep(20);
  const live2 = FakeWindow.all.filter((w) => !w.destroyed);
  const win2 = live2.find((w) => w.loaded && /app[\\/]index\.html$/.test(w.loaded.file));
  const splash2 = live2.find((w) => w.loaded && /app[\\/]splash\.html$/.test(w.loaded.file));
  check(
    'activate creates a new main window and splash',
    win2 && splash2 && /app[\\/]index\.html$/.test(win2.loaded.file) && /app[\\/]splash\.html$/.test(splash2.loaded.file),
    { win2: win2 && win2.loaded, splash2: splash2 && splash2.loaded }
  );
  win2.emit('ready-to-show');
  await sleep(1050);
  check(
    'main ready first: splash that never loads falls back to the overlay',
    win2.visible === true && win2.opacity === 1 && splash2.isDestroyed() === true,
    { visible: win2.visible, opacity: win2.opacity, destroyed: splash2.isDestroyed() }
  );
  clearWindows();
  await sleep(20);
  appEvents.emit('activate');
  await sleep(20);
  const live3 = FakeWindow.all.filter((w) => !w.destroyed);
  const win3 = live3.find((w) => w.loaded && /app[\\/]index\.html$/.test(w.loaded.file));
  const splash3 = live3.find((w) => w.loaded && /app[\\/]splash\.html$/.test(w.loaded.file));
  splash3.emit('ready-to-show');
  await sleep(2950);
  check(
    'main never ready: startup timeout still reveals the overlay and closes the splash',
    win3.visible === true && win3.opacity === 1 && splash3.isDestroyed() === true,
    { visible: win3.visible, opacity: win3.opacity, destroyed: splash3.isDestroyed() }
  );
  clearWindows();
  await sleep(20);
  settings.reducedMotion = true;
  appEvents.emit('activate');
  await sleep(20);
  const live4 = FakeWindow.all.filter((w) => !w.destroyed);
  const win4 = live4.find((w) => w.loaded && /app[\\/]index\.html$/.test(w.loaded.file));
  const splash4 = live4.find((w) => w.loaded && /app[\\/]splash\.html$/.test(w.loaded.file));
  splash4.emit('ready-to-show');
  win4.emit('ready-to-show');
  await sleep(30);
  check(
    'reduced motion skips the splash fade',
    win4.visible === true && win4.opacity === 1 && splash4.isDestroyed() === true,
    { visible: win4.visible, opacity: win4.opacity, destroyed: splash4.isDestroyed() }
  );
  settings.reducedMotion = false;

  const failed = results.filter((r) => !r.ok);
  console.log('MAIN STUB TESTS: ' + (results.length - failed.length) + '/' + results.length + ' passed');
  failed.forEach((r) => console.log('FAIL: ' + r.name + ' :: ' + JSON.stringify(r.detail)));
  process.exit(failed.length ? 1 : 0);
})().catch((err) => { console.error('HARNESS ERROR', err); process.exit(2); });
