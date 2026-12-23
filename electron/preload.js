'use strict';

const { contextBridge, ipcRenderer } = require('electron');

const COPY_LIMIT = 200000;

function listen(channel, callback) {
  const listener = (_event, data) => callback(data);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}

/* Clipboard text: strings only, capped at 2 MB. Anything else becomes ''. */
function cleanCopyText(text) {
  return typeof text === 'string' ? text.slice(0, COPY_LIMIT) : '';
}

/* Drag points: both numbers must be present and finite, or the point is dropped. */
function cleanPoint(point) {
  if (!point || typeof point !== 'object') return null;
  const blank = (value) => value === null || value === undefined || value === '';
  if (blank(point.x) || blank(point.y)) return null;
  const x = Number(point.x);
  const y = Number(point.y);
  return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
}

contextBridge.exposeInMainWorld('overlay', {
  move: (step) => ipcRenderer.invoke('overlay:move', step),
  dragStart: (point) => ipcRenderer.send('overlay:drag-start', cleanPoint(point)),
  dragMove: (point) => ipcRenderer.send('overlay:drag-move', cleanPoint(point)),
  dragEnd: () => ipcRenderer.send('overlay:drag-end'),
  barDragStart: (label, point) =>
    ipcRenderer.send('overlay:bar-drag-start', {
      label: String(label == null ? '' : label).slice(0, 40),
      point: cleanPoint(point),
    }),
  barDragMove: (point) => ipcRenderer.send('overlay:bar-drag-move', cleanPoint(point)),
  barDragEnd: () => ipcRenderer.send('overlay:bar-drag-end'),
  setBarAnchor: (anchor) => ipcRenderer.invoke('overlay:bar-anchor', anchor || null),
  setBarHeight: (height) => ipcRenderer.invoke('overlay:bar-height', Number(height) || 0),
  barAnchor: () => ipcRenderer.invoke('overlay:bar-anchor-get'),
  setBarPeek: (on) => ipcRenderer.send('overlay:bar-peek', Boolean(on)),
  snapModuleWindow: (id, edge) => ipcRenderer.invoke('overlay:module-snap', String(id || ''), String(edge || '')),
  info: () => ipcRenderer.invoke('overlay:info'),
  setTrayTooltip: (text) => ipcRenderer.send('overlay:tray-tooltip', String(text == null ? '' : text).slice(0, 180)),
  snapWindow: (zone) => ipcRenderer.invoke('overlay:snap-window', String(zone || '')),
  saveIcs: (payload) => ipcRenderer.invoke('overlay:save-ics', payload || {}),
  copy: (text) => ipcRenderer.invoke('overlay:copy', cleanCopyText(text)),
  exportData: (payload) => ipcRenderer.invoke('overlay:export-data', payload || {}),
  importData: () => ipcRenderer.invoke('overlay:import-data'),
  backupSave: (payload) => ipcRenderer.invoke('overlay:backup-save', payload || {}),
  backupAuto: (payload) => ipcRenderer.send('overlay:backup-auto', payload || {}),
  backupList: () => ipcRenderer.invoke('overlay:backup-list'),
  backupRestore: (name) => ipcRenderer.invoke('overlay:backup-restore', name),
  backupRestoreMedia: (name) => ipcRenderer.invoke('overlay:backup-restore-media', name),
  backupDelete: (name) => ipcRenderer.invoke('overlay:backup-delete', name),
  backupOpen: () => ipcRenderer.invoke('overlay:backup-open'),
  backupConfig: (keep) => ipcRenderer.invoke('overlay:backup-config', keep),
  logError: (info) => ipcRenderer.send('overlay:log-error', info || {}),
  errorLog: () => ipcRenderer.invoke('overlay:error-log'),
  errorLogClear: () => ipcRenderer.invoke('overlay:error-log-clear'),
  setMode: (mode, animate) => ipcRenderer.invoke('overlay:mode', mode, animate !== false),
  setFullscreen: (open) => ipcRenderer.invoke('overlay:set-fullscreen', Boolean(open)),
  exportFile: (payload) => ipcRenderer.invoke('overlay:export-file', payload || {}),
  setPinned: (on) => ipcRenderer.invoke('overlay:pin', on),
  minimize: () => ipcRenderer.send('overlay:minimize'),
  close: () => ipcRenderer.send('overlay:close'),
  restore: () => ipcRenderer.send('overlay:restore'),
  restoreFull: () => ipcRenderer.send('overlay:restore-full'),
  hide: () => ipcRenderer.send('overlay:hide'),
  hideNow: () => ipcRenderer.send('overlay:hide-now'),
  quit: () => ipcRenderer.send('overlay:quit'),
  startFade: (payload) => ipcRenderer.invoke('overlay:fade-start', payload),
  stopFade: () => ipcRenderer.send('overlay:fade-stop'),
  showAlert: (payload) => ipcRenderer.invoke('overlay:alert', payload),
  previewAlert: (payload) => ipcRenderer.invoke('overlay:alert-preview', payload),
  redAlert: (payload) => ipcRenderer.invoke('overlay:red-alert', payload),
  stopRedAlert: () => ipcRenderer.send('overlay:red-stop'),
  setHotkey: (accel) => ipcRenderer.invoke('overlay:hotkey', accel),
  setFocusHotkey: (accel) => ipcRenderer.invoke('overlay:focus-hotkey', accel),
  setFocusPauseHotkey: (accel) => ipcRenderer.invoke('overlay:focus-pause-hotkey', String(accel == null ? '' : accel)),
  setQuickHotkey: (accel) => ipcRenderer.invoke('overlay:quick-hotkey', accel),
  setAuto: (config) => ipcRenderer.invoke('overlay:auto', config),
  testAuto: () => ipcRenderer.invoke('overlay:auto-test'),
  setAutoPause: (on) => ipcRenderer.send('overlay:auto-pause', Boolean(on)),
  previewAutoOpacity: (value) =>
    ipcRenderer.send('overlay:auto-preview', value === null || value === undefined ? null : Number(value)),
  getIdleTime: () => ipcRenderer.invoke('overlay:idle'),
  setPassthrough: (on) => ipcRenderer.invoke('overlay:passthrough', on),
  detachModule: (payload) => ipcRenderer.invoke('overlay:module-detach', payload),
  attachModule: (id) => ipcRenderer.invoke('overlay:module-attach', id),
  setModuleConfig: (id, config) => ipcRenderer.invoke('overlay:module-config', id, config),
  moduleSync: (payload) => ipcRenderer.send('overlay:module-sync', payload),
  mediaSave: (id, dataUrl) => ipcRenderer.invoke('overlay:media-save', id, dataUrl),
  mediaLoad: (id) => ipcRenderer.invoke('overlay:media-load', id),
  mediaDelete: (id) => ipcRenderer.invoke('overlay:media-delete', id),
  mediaCleanup: (usedIds) => ipcRenderer.invoke('overlay:media-cleanup', Array.isArray(usedIds) ? usedIds : []),
  openLink: (payload) => ipcRenderer.invoke('overlay:open-link', payload || {}),
  detectBrowsers: () => ipcRenderer.invoke('overlay:detect-browsers'),
  browseBrowser: () => ipcRenderer.invoke('overlay:browse-browser'),
  setNotesView: (open) => ipcRenderer.invoke('overlay:notes-view', Boolean(open)),
  updates: {
    status: () => ipcRenderer.invoke('overlay:update-status'),
    check: () => ipcRenderer.invoke('overlay:update-check'),
    download: () => ipcRenderer.invoke('overlay:update-download'),
    install: (options) => ipcRenderer.invoke('overlay:update-install', options && typeof options === 'object' ? options : {}),
    migrate: (options) => ipcRenderer.invoke('overlay:update-migrate', { toDefault: Boolean(options && typeof options === 'object' && options.toDefault === true) }),
    setAutoCheck: (config) => {
      const c = config && typeof config === 'object' ? config : {};
      const raw = c.intervalMinutes;
      const n = raw === null || raw === undefined || raw === '' ? NaN : Number(raw);
      return ipcRenderer.invoke('overlay:update-auto', { enabled: c.enabled !== false, intervalMinutes: Number.isFinite(n) ? n : null });
    },
    onStatus: (callback) => listen('overlay:update-status', callback),
  },
  onDisplayChange: (callback) => listen('overlay:display-changed', callback),
  onFullscreenChange: (callback) => listen('overlay:fullscreen-changed', callback),
  onStopwatchHotkey: (callback) => {
    const listener = () => callback();
    ipcRenderer.on('overlay:stopwatch-toggle', listener);
    return () => ipcRenderer.removeListener('overlay:stopwatch-toggle', listener);
  },
  onQuickTimer: (callback) => listen('overlay:quick-timer', callback),
  onAlertAction: (callback) => listen('overlay:alert-action', callback),
  onAutoState: (callback) => listen('overlay:auto-state', callback),
  onFocusPause: (callback) => listen('overlay:focus-pause', callback),
  onScreenLock: (callback) => listen('overlay:screen-lock', callback),
  onScreenUnlock: (callback) => listen('overlay:screen-unlock', callback),
  onWillHide: (callback) => {
    const listener = () => callback();
    ipcRenderer.on('overlay:will-hide', listener);
    return () => ipcRenderer.removeListener('overlay:will-hide', listener);
  },
  onModuleAction: (callback) => listen('overlay:module-action', callback),
  onModuleClosed: (callback) => listen('overlay:module-closed', callback),
  onModuleMoved: (callback) => listen('overlay:module-bounds', callback),
  onBarDrop: (callback) => listen('overlay:bar-drop', callback),
});
