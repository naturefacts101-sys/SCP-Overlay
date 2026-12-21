'use strict';

const { contextBridge, ipcRenderer } = require('electron');

const argument = process.argv.find((value) => value.startsWith('--overlay-module='));
const moduleId = argument ? argument.split('=')[1] : '';

function listen(channel, callback) {
  const listener = (_event, data) => callback(data);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}

contextBridge.exposeInMainWorld('overlayModule', {
  id: moduleId,
  onData: (callback) => listen('module:data', callback),
  onDrag: (callback) => listen('module:drag', callback),
  action: (payload) => ipcRenderer.send('module:action', payload),
  close: () => ipcRenderer.send('module:close', moduleId),
  copy: (text) => ipcRenderer.invoke('overlay:copy', text),
});
