'use strict';

const { ipcRenderer } = require('electron');

let pending = '';
let ready = false;

function paint() {
  const el = document.getElementById('ghostLabel');
  if (el) el.textContent = pending;
}

ipcRenderer.on('ghost:label', (_event, label) => {
  pending = String(label == null ? '' : label);
  if (ready) paint();
});

window.addEventListener('DOMContentLoaded', () => {
  ready = true;
  paint();
});
