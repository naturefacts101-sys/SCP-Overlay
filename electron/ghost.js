'use strict';

/* A small label window that follows the pointer while a bar module is
   dragged. It never covers the screen and never takes focus or clicks. */

const path = require('path');

const GHOST_HEIGHT = 34;

/* Label width grows with the text and stays between 92 and 220 px. */
function ghostWidth(label) {
  return Math.min(220, Math.max(92, Math.round(36 + String(label == null ? '' : label).length * 7.2)));
}

/* Keep the ghost label inside a work area, even on monitors with negative coordinates. */
function clampGhostRect(x, y, width, height, workArea) {
  const area = workArea && typeof workArea === 'object' ? workArea : null;
  const w = Math.max(1, Math.round(Number(width) || 0));
  const h = Math.max(1, Math.round(Number(height) || 0));
  const px = Math.round(Number(x) || 0);
  const py = Math.round(Number(y) || 0);
  if (!area || !(Number(area.width) > 0) || !(Number(area.height) > 0)) return { x: px, y: py, width: w, height: h };
  const ax = Math.round(Number(area.x) || 0);
  const ay = Math.round(Number(area.y) || 0);
  const aw = Math.round(Number(area.width));
  const ah = Math.round(Number(area.height));
  const finalW = Math.min(w, aw);
  const finalH = Math.min(h, ah);
  const minX = ax;
  const minY = ay;
  const maxX = ax + aw - finalW;
  const maxY = ay + ah - finalH;
  return {
    x: Math.min(maxX, Math.max(minX, px)),
    y: Math.min(maxY, Math.max(minY, py)),
    width: finalW,
    height: finalH,
  };
}

function createGhost(deps) {
  const { BrowserWindow } = deps;
  const workAreaAt = typeof deps.workAreaAt === 'function' ? deps.workAreaAt : () => null;
  const preload = path.join(__dirname, 'preload-ghost.js');
  const page = path.join(__dirname, '..', 'app', 'ghost.html');

  let barGhost = null;
  let barGhostReady = false;
  let barGhostWanted = false;
  let barGhostLabel = 'Module';
  let barGhostPoint = { x: 0, y: 0 };

  function barGhostWidth(label) {
    return ghostWidth(label);
  }

  function place(point) {
    if (!barGhost || barGhost.isDestroyed() || !barGhostReady) return;
    const x = Math.round(Number(point && point.x));
    const y = Math.round(Number(point && point.y));
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const width = barGhostWidth(barGhostLabel);
    let area = null;
    try {
      area = workAreaAt({ x, y });
    } catch (err) {
      area = null;
    }
    const rect = clampGhostRect(x - width / 2, y - GHOST_HEIGHT / 2, width, GHOST_HEIGHT, area);
    try {
      barGhost.setBounds(rect);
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

module.exports = { createGhost, ghostWidth, clampGhostRect, GHOST_HEIGHT };
