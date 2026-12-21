'use strict';

/* A small label window that follows the pointer while a bar module is
   dragged. It never covers the screen and never takes focus or clicks. */

const path = require('path');

const GHOST_HEIGHT = 34;

function createGhost(deps) {
  const { BrowserWindow } = deps;
  const preload = path.join(__dirname, 'preload-ghost.js');
  const page = path.join(__dirname, '..', 'app', 'ghost.html');

  let barGhost = null;
  let barGhostReady = false;
  let barGhostWanted = false;
  let barGhostLabel = 'Module';
  let barGhostPoint = { x: 0, y: 0 };

  function barGhostWidth(label) {
    return Math.min(220, Math.max(92, Math.round(36 + String(label).length * 7.2)));
  }

  function place(point) {
    if (!barGhost || barGhost.isDestroyed() || !barGhostReady) return;
    const x = Math.round(Number(point && point.x));
    const y = Math.round(Number(point && point.y));
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const width = barGhostWidth(barGhostLabel);
    try {
      barGhost.setBounds({
        x: Math.round(x - width / 2),
        y: Math.round(y - GHOST_HEIGHT / 2),
        width,
        height: GHOST_HEIGHT,
      });
    } catch (err) {
      /* the ghost is closing */
    }
  }

  function ensure() {
    if (barGhost && !barGhost.isDestroyed()) return barGhost;
    barGhost = new BrowserWindow({
      width: 120,
      height: GHOST_HEIGHT,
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
      focusable: false,
      hasShadow: false,
      webPreferences: {
        preload,
        contextIsolation: true,
        nodeIntegration: false,
        backgroundThrottling: false,
      },
    });
    barGhost.setAlwaysOnTop(true, 'screen-saver');
    barGhost.setIgnoreMouseEvents(true);
    barGhostReady = false;
    barGhost.loadFile(page);
    barGhost.webContents.on('did-finish-load', () => {
      if (!barGhost || barGhost.isDestroyed()) return;
      barGhostReady = true;
      barGhost.webContents.send('ghost:label', barGhostLabel);
      place(barGhostPoint);
      if (barGhostWanted && !barGhost.isVisible()) barGhost.showInactive();
    });
    barGhost.on('closed', () => {
      barGhost = null;
      barGhostReady = false;
    });
    return barGhost;
  }

  function show(label, point) {
    const clean = String(label == null ? '' : label).trim().slice(0, 40) || 'Module';
    const labelChanged = clean !== barGhostLabel;
    barGhostLabel = clean;
    barGhostWanted = true;
    barGhostPoint = point || barGhostPoint;
    const ghost = ensure();
    if (!ghost || ghost.isDestroyed()) return;
    place(barGhostPoint);
    if (barGhostReady) {
      if (labelChanged) ghost.webContents.send('ghost:label', clean);
      if (!ghost.isVisible()) ghost.showInactive();
    }
  }

  function move(point) {
    if (!barGhostWanted) return;
    barGhostPoint = point;
    place(point);
  }

  function hide() {
    barGhostWanted = false;
    if (!barGhost || barGhost.isDestroyed()) return;
    try {
      barGhost.hide();
    } catch (err) {
      /* the ghost is closing */
    }
  }

  function destroy() {
    barGhostWanted = false;
    if (!barGhost || barGhost.isDestroyed()) return;
    const ghost = barGhost;
    barGhost = null;
    barGhostReady = false;
    try {
      ghost.destroy();
    } catch (err) {
      /* the ghost is already gone */
    }
  }

  return { show, move, hide, destroy };
}

module.exports = { createGhost };
