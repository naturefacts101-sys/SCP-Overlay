/* Test mock for the window.overlay API. Injected before the app scripts. */
(() => {
  const calls = [];
  window.__calls = calls;
  const rec = (name, args) => {
    const list = args === undefined ? [] : Array.isArray(args) ? args : [args];
    calls.push({ name, args: JSON.parse(JSON.stringify(list)) });
  };
  const listeners = {};
  let backupItems = [];
  let errorText = '[2026-12-17T00:00:00.000Z] [app] startup: mock log';
  const mediaItems = {};

  const api = {
    info: async () => ({ index: 0, count: 1, label: 'Mock' }),
    move: async () => ({ index: 0, count: 1, label: 'Mock' }),
    dragStart: (p) => rec('dragStart', p),
    dragMove: (p) => rec('dragMove', p),
    dragEnd: () => rec('dragEnd'),
    barDragStart: (label, point) => rec('barDragStart', { label, point }),
    barDragMove: (point) => rec('barDragMove', point),
    barDragEnd: () => rec('barDragEnd'),
    setBarAnchor: async (a) => { rec('setBarAnchor', a); return null; },
    setBarHeight: async (h) => { rec('setBarHeight', Number(h)); return null; },
    barAnchor: async () => ({ x: 10, y: 20, width: 380, height: 70 }),
    copy: async (t) => { window.__copied = t; rec('copy', String(t).slice(0, 40)); return true; },
    exportData: async (p) => { window.__lastExport = p; rec('exportData', { name: p.name, len: String(p.text || '').length }); return { ok: true, name: p.name }; },
    importData: async () => (window.__importReply !== undefined ? window.__importReply : { ok: false, canceled: true }),
    backupSave: async (p) => {
      const env = { format: 'overlay-backup', version: 1, savedAt: new Date().toISOString(), reason: p.reason, state: JSON.parse(p.text) };
      const item = { name: `${p.reason || 'manual'}-mock-${backupItems.length + 1}.json`, reason: p.reason || 'manual', savedAt: env.savedAt, size: p.text.length, text: JSON.stringify(env) };
      backupItems.unshift(item);
      const keep = Math.max(1, Math.min(20, Number(p.keep) || 5));
      if (backupItems.length > keep) backupItems = backupItems.slice(0, keep);
      rec('backupSave', { reason: p.reason, keep: p.keep, len: p.text.length });
      return { ok: true, name: item.name, kept: keep, removed: 0 };
    },
    backupAuto: (p) => {
      rec('backupAuto', { reason: p.reason, keep: p.keep, len: String(p.text || '').length });
      window.__lastAutoBackup = p;
    },
    backupList: async () => ({ ok: true, keep: 5, dir: 'C:/mock/backups', items: backupItems.map(({ text, ...rest }) => rest) }),
    backupRestore: async (name) => {
      const item = backupItems.find((b) => b.name === name);
      rec('backupRestore', name);
      return item ? { ok: true, name, text: item.text } : { ok: false, error: 'read' };
    },
    backupRestoreMedia: async (name) => { rec('backupRestoreMedia', name); return { ok: true, restored: 0 }; },
    backupDelete: async (name) => { backupItems = backupItems.filter((b) => b.name !== name); rec('backupDelete', name); return { ok: true }; },
    backupOpen: async () => ({ ok: true }),
    backupConfig: async (keep) => { rec('backupConfig', keep); return { ok: true, keep }; },
    logError: (info) => { errorText += `\n[renderer] ${info.where}: ${info.message}`; rec('logError', info); },
    errorLog: async () => ({ ok: true, text: errorText }),
    errorLogClear: async () => { errorText = ''; rec('errorLogClear'); return { ok: true }; },
    setMode: async (mode, animate) => { rec('setMode', { mode, animate }); return true; },
    setPinned: async (on) => { rec('setPinned', on); return Boolean(on); },
    minimize: () => rec('minimize'),
    close: () => rec('close'),
    restore: () => rec('restore'),
    hide: () => rec('hide'),
    hideNow: () => rec('hideNow'),
    quit: () => rec('quit'),
    startFade: async (p) => { rec('startFade', { title: p.title, tag: p.tag, urgency: p.urgency, leadMs: p.leadMs }); return true; },
    stopFade: () => rec('stopFade'),
    showAlert: async (p) => { rec('showAlert', { title: p.title, tag: p.tag, note: p.note, urgency: p.urgency, snoozeMinutes: p.snoozeMinutes, hasPalette: Boolean(p.palette) }); return true; },
    previewAlert: async (p) => { rec('previewAlert', { title: p.title, tag: p.tag, urgency: p.urgency, leadMs: p.leadMs }); return true; },
    redAlert: async (p) => { rec('redAlert', { title: p.title, note: p.note, tag: p.tag }); return true; },
    stopRedAlert: () => rec('stopRedAlert'),
    setHotkey: async (a) => { rec('setHotkey', a); return a !== 'Control+Alt+M'; },
    setFocusHotkey: async (a) => { rec('setFocusHotkey', a); return true; },
    setQuickHotkey: async (a) => { rec('setQuickHotkey', a); return true; },
    setAuto: async (cfg) => { rec('setAuto', { card: cfg.card, bar: cfg.bar }); return { action: cfg.card ? cfg.card.action : 'off', delayMs: 3000, active: null }; },
    testAuto: async () => ({ ok: false, reason: 'off', action: 'off', delayMs: 3000, active: null }),
    setAutoPause: (on) => rec('setAutoPause', on),
    getIdleTime: async () => 0,
    setPassthrough: async (on) => { rec('setPassthrough', on); return Boolean(on); },
    detachModule: async (p) => { rec('detachModule', { module: p.module, config: p.config, from: p.from }); return { x: 100, y: 120, width: 300, height: 300 }; },
    attachModule: async (id) => { rec('attachModule', id); return true; },
    setModuleConfig: async (id, cfg) => { rec('setModuleConfig', { id, cfg }); return true; },
    moduleSync: (payload) => { window.__lastSync = payload; rec('moduleSync', Object.keys(payload)); },
    mediaSave: async (id, dataUrl) => {
      rec('mediaSave', { id: String(id), len: String(dataUrl || '').length });
      if (!/^[A-Za-z0-9_-]{1,64}$/.test(String(id || '')) || !/^data:image\//.test(String(dataUrl || ''))) return { ok: false, error: 'bad' };
      mediaItems[id] = dataUrl;
      return { ok: true, id };
    },
    mediaLoad: async (id) => {
      rec('mediaLoad', String(id));
      return Object.prototype.hasOwnProperty.call(mediaItems, id) ? { ok: true, dataUrl: mediaItems[id] } : { ok: false, error: 'missing' };
    },
    mediaDelete: async (id) => {
      rec('mediaDelete', String(id));
      delete mediaItems[id];
      return { ok: true };
    },
    openLink: async (payload) => {
      rec('openLink', payload);
      window.__lastOpenLink = payload;
      const fallback = Boolean(payload && payload.browser && payload.browser !== 'default' && !payload.path);
      return { ok: true, fallback };
    },
    detectBrowsers: async () => ({ ok: true, browsers: { edge: '', brave: '', chrome: 'C:/mock/chrome.exe', firefox: '' } }),
    browseBrowser: async (key) => ({ ok: true, path: `C:/mock/${key}.exe` }),
    setNotesView: async (open) => { rec('setNotesView', Boolean(open)); window.__notesView = Boolean(open); return { ok: true, open: Boolean(open) }; },
    setFullscreen: async (on) => {
      rec('setFullscreen', Boolean(on));
      if (document.body.classList.contains('bar')) return { ok: false, error: 'mode' };
      window.__fullscreen = Boolean(on);
      return { ok: true, fullscreen: Boolean(on) };
    },
    exportFile: async (p) => {
      window.__lastFileExport = p;
      rec('exportFile', { name: p.name, format: p.format || 'md', len: p.format === 'zip' ? String(p.base64 || '').length : String(p.text || '').length, base64: p.format === 'zip' ? String(p.base64 || '') : undefined });
      return window.__exportFileReply !== undefined ? window.__exportFileReply : { ok: true, name: p.name };
    },
  };
  const listen = (name) => (cb) => {
    listeners[name] = cb;
    return () => { delete listeners[name]; };
  };
  [
    'onDisplayChange', 'onFullscreenChange', 'onStopwatchHotkey', 'onAlertAction', 'onAutoState', 'onWillHide', 'onQuickTimer',
    'onModuleAction', 'onModuleClosed', 'onModuleMoved', 'onBarDrop',
  ].forEach((name) => { api[name] = listen(name); });
  window.__overlayEmit = (name, data) => { if (listeners[name]) listeners[name](data); };
  window.overlay = api;
})();
