'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('alertBridge', {
  onContent: (callback) => {
    ipcRenderer.on('alert:content', (_event, payload) => callback(payload));
  },
  action: (type, minutes) => {
    const action = type === 'snooze' || type === 'show' ? type : 'dismiss';
    ipcRenderer.send('alert:action', action, Math.max(1, Math.min(120, Number(minutes) || 5)));
  },
});
