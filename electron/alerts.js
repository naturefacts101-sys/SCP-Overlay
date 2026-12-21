'use strict';

/* One alert window for every alert look: the fade-in card before time is
   up, the finished card, and the full-screen RED ALERT. */

const path = require('path');
const Shared = require('../app/shared.js');

function clamp01(value) {
  return Math.min(1, Math.max(0, value));
}

function createAlerts(deps) {
  const { BrowserWindow, activeDisplay } = deps;
  const preload = path.join(__dirname, 'preload-alert.js');
  const page = path.join(__dirname, '..', 'app', 'alert.html');

  let alertWin = null;
  let alertState = null;
  let alertPayload = null;
  let alertTimer = null;

  function cardBounds() {
    const area = activeDisplay().workArea;
    const width = Math.min(480, Math.max(320, area.width - 40));
    const height = 252;
    return {
      x: Math.round(area.x + (area.width - width) / 2),
      y: Math.round(area.y + Math.max(24, Math.round(area.height * 0.14))),
      width,
      height,
    };
  }

  function stopTimer() {
    clearInterval(alertTimer);
    alertTimer = null;
  }

  function ensureWindow() {
    if (alertWin && !alertWin.isDestroyed()) return alertWin;
    alertWin = new BrowserWindow({
      width: 460,
      height: 252,
      show: false,
      frame: false,
      transparent: true,
      backgroundColor: '#00000000',
      resizable: false,
      movable: true,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      hasShadow: false,
      focusable: true,
      webPreferences: {
        preload,
        contextIsolation: true,
        nodeIntegration: false,
        backgroundThrottling: false,
      },
    });
    alertWin.setAlwaysOnTop(true, 'screen-saver');
    alertWin.setIgnoreMouseEvents(true);
    alertWin.loadFile(page);
    alertWin.webContents.on('did-finish-load', () => sendContent());
    alertWin.on('closed', () => {
      alertWin = null;
      alertState = null;
      alertPayload = null;
      stopTimer();
    });
    return alertWin;
  }

  function sendContent() {
    if (!alertWin || alertWin.isDestroyed() || !alertPayload || !alertState) return;
    if (alertWin.webContents.isLoading()) return;
    try {
      alertWin.webContents.send('alert:content', {
        ...alertPayload,
        mode: alertState.red ? 'red' : alertState.mode,
        endsAt: alertState.endsAt,
        leadMs: alertState.leadMs,
      });
    } catch (err) {
      /* the window is closing */
    }
  }

  /* Hide the alert window, whatever it shows now. */
  function hide() {
    stopTimer();
    alertState = null;
    alertPayload = null;
    if (alertWin && !alertWin.isDestroyed()) {
      alertWin.setIgnoreMouseEvents(true);
      alertWin.setOpacity(0);
      alertWin.hide();
    }
  }

  /* Stop only the fade card or only the red screen, so the other one stays. */
  function hideCard() {
    if (alertState && !alertState.red) hide();
  }

  function hideRed() {
    if (alertState && alertState.red) hide();
  }

  function show(payload, options) {
    const raw = payload && typeof payload === 'object' ? payload : {};
    const opts = options && typeof options === 'object' ? options : {};
    const info = Shared.normalizeAlertPayload(raw);
    const red = info.urgency === 'red';
    const leadMs = red || opts.done ? 0 : Math.max(0, Math.min(600000, Number(raw.leadMs) || 0));
    const fadeMs = Math.max(400, Math.min(20000, Number(raw.fadeMs) || (opts.done || opts.preview ? 1500 : 1400)));
    const startedAt = Date.now();
    const endsAt = Number(raw.endsAt) || startedAt;

    alertPayload = info;
    alertState = {
      red,
      mode: red ? 'red' : leadMs > 0 ? 'lead' : 'done',
      startedAt,
      endsAt,
      leadMs,
      revealAt: leadMs > 0 ? Math.max(endsAt, startedAt + fadeMs) : startedAt + fadeMs,
    };

    const winRef = ensureWindow();
    stopTimer();

    if (red) {
      const area = activeDisplay().bounds;
      winRef.setBounds({ x: area.x, y: area.y, width: area.width, height: area.height });
      winRef.setOpacity(1);
      winRef.setIgnoreMouseEvents(false);
      sendContent();
      if (!winRef.isVisible()) winRef.show();
      winRef.moveTop();
      winRef.focus();
      return true;
    }

    winRef.setBounds(cardBounds());
    winRef.setOpacity(0);
    winRef.setIgnoreMouseEvents(true);
    if (!winRef.isVisible()) winRef.showInactive();
    sendContent();

    alertTimer = setInterval(() => {
      if (!alertWin || alertWin.isDestroyed() || !alertState || alertState.red) {
        stopTimer();
        return;
      }
      const now = Date.now();
      const span = Math.max(1, alertState.revealAt - alertState.startedAt);
      const progress = clamp01((now - alertState.startedAt) / span);
      const top = alertState.leadMs > 0 ? 0.96 : 1;
      alertWin.setOpacity(progress * top);
      if (now >= alertState.revealAt) {
        alertWin.setOpacity(top);
        alertWin.setIgnoreMouseEvents(false);
        stopTimer();
      }
    }, 60);
    return true;
  }

  function showRed(payload) {
    const raw = payload && typeof payload === 'object' ? payload : {};
    return show({ ...raw, urgency: 'red' }, { done: true });
  }

  function destroy() {
    hide();
    if (alertWin && !alertWin.isDestroyed()) {
      try {
        alertWin.destroy();
      } catch (err) {
        /* the window is already gone */
      }
    }
    alertWin = null;
  }

  return {
    show,
    showRed,
    hide,
    hideCard,
    hideRed,
    destroy,
    isOpen: () => Boolean(alertWin && !alertWin.isDestroyed() && alertWin.isVisible()),
  };
}

module.exports = { createAlerts };
