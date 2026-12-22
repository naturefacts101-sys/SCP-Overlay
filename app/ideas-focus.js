'use strict';

/* 2.23 Good/Great ideas — Focus add-on (25 ideas with under 25% overlap).
   Loaded by index.html after app.js. Everything lives in this file; the core
   Focus code is wrapped, not edited. Side data: overlay_ideas_v1_focus_prefs.

   ELECTRON NEEDS (electron/main.js + electron/preload.js — the renderer side
   has graceful fallbacks until these exist):
   1. Restore bridge: preload `restoreFull: () => ipcRenderer.send('overlay:restore-full')`;
      main `ipcMain.on('overlay:restore-full', () => restoreFull())`. In restoreFull(),
      also call restoreModuleHover(id) for every moduleWins entry so the restore key
      brings detached windows back to full.
   2. 200 ms opacity fade: tween win opacity in applyAutoAction/restoreHover/restoreFull
      through the values from OverlayIdeasFocus.fadePlan(from, to, 200, 10).
   3. Screen lock: main powerMonitor 'lock-screen' clears the auto leave timer and sets
      locked; 'unlock-screen' clears locked and calls restoreFull(); sends
      'overlay:screen-lock' with { locked: true|false }; preload exposes
      `onScreenLock: (cb) => listen('overlay:screen-lock', cb)`. pollAuto waits while locked.
   4. Pause hotkey + tray: preload `setFocusPauseHotkey: (accel) =>
      ipcRenderer.invoke('overlay:focus-pause-hotkey', accel)` and
      `onFocusPause: (cb) => listen('overlay:focus-pause', cb)`. Main registers the
      accelerator with globalShortcut (an empty string unregisters it) to send
      { minutes: 15 }, and adds the tray item "Pause focus for 30 minutes" that sends
      { minutes: 30 } on 'overlay:focus-pause'.
   5. Live dim preview: preload `previewAutoOpacity: (value) =>
      ipcRenderer.send('overlay:auto-preview', value)`. Main sets the window opacity
      while value is a number and returns to the real focus opacity when value is null.
   6. Detached Timer hold: main pollModuleAuto() skips auto (and restores a dimmed or
      clicked-through window) for id === 'timer' while the module sync payload shows a
      running timer. The renderer also sends a temporary action:'off' config while a
      timer runs.
   7. Bar holds: main pollAuto() returns early while windowMode === 'bar-open', and
      while windowMode !== 'card' with a running timer. The renderer also sends
      setAutoPause(true) for these holds.
   8. Monitor change re-arm: main screen 'display-added' / 'display-removed' /
      'display-metrics-changed' reset autoArmed = false and clearAutoLeave(). The
      renderer also re-pushes setAuto.
*/

(function () {
  const OI = window.OverlayIdeasKit || null;
  const F = {};
  const PREFS_KEY = 'focus_prefs';
  const REASON_PREFIX = 'oi-focus-';
  const REASON_ORDER = ['window', 'quiet', 'timer', 'checklist', 'grace', 'drag', 'mouse', 'barpanel', 'bartimer', 'locked', 'timed'];
  const REASON_LABELS = {
    window: 'outside the time window',
    quiet: 'quiet hours',
    timer: 'a timer is about to finish',
    checklist: 'Checklist is open',
    grace: 'key press grace',
    drag: 'file drag',
    mouse: 'mouse button held',
    barpanel: 'bar panel open',
    bartimer: 'bar timer running',
    locked: 'screen locked',
    timed: 'paused for a while',
  };
  const BOOL_DEFAULTS = {
    windowOn: false,
    quietPause: true,
    timerPause: true,
    checklistPause: true,
    mouseHold: true,
    dragHold: true,
    barPanelFull: true,
    barTimerFull: true,
    dimChip: true,
    previewDim: true,
    firstToast: true,
    firstToastShown: false,
  };
  const HOTKEY_RE = /^[A-Za-z0-9+_-]{1,40}$/;
  const DEFAULT_HOTKEY = 'Control+Alt+P';
  const GRACE_OPTIONS = [0, 2, 3, 5, 10, 15];

  /* ======================================================================
     Pure helpers (exported on window.OverlayIdeasFocus for Node tests)
     ====================================================================== */

  function clampNum(value, lo, hi, fallback) {
    const n = Number(value);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(hi, Math.max(lo, n));
  }

  function parseHM(text) {
    const m = /^(\d{1,2}):(\d{2})$/.exec(String(text == null ? '' : text).trim());
    if (!m) return null;
    const h = Number(m[1]);
    const min = Number(m[2]);
    if (!Number.isFinite(h) || !Number.isFinite(min) || h < 0 || h > 23 || min < 0 || min > 59) return null;
    return h * 60 + min;
  }

  function fmtHM(minutes) {
    const total = ((Math.round(Number(minutes) || 0) % 1440) + 1440) % 1440;
    return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  }

  /* True when now is inside start..end. A window that ends before it starts
     crosses midnight. Start equal to end means all day. Bad times mean true. */
  function inTimeWindow(now, start, end) {
    const s = parseHM(start);
    const e = parseHM(end);
    if (s == null || e == null) return true;
    const d = now instanceof Date ? now : new Date(now == null ? Date.now() : now);
    if (Number.isNaN(d.getTime())) return true;
    const cur = d.getHours() * 60 + d.getMinutes();
    if (s === e) return true;
    return s < e ? cur >= s && cur < e : cur >= s || cur < e;
  }

  function quietActive(quiet, now) {
    const q = quiet && typeof quiet === 'object' ? quiet : null;
    if (!q || !q.enabled) return false;
    if (parseHM(q.start) == null || parseHM(q.end) == null) return false;
    return inTimeWindow(now, q.start, q.end);
  }

  function isChecklistTab(tab) {
    return String(tab == null ? '' : tab) === 'check';
  }

  function timerLeftMs(item, now) {
    if (!item || typeof item !== 'object') return 0;
    if (item.running && item.endsAt) return Math.max(0, Number(item.endsAt) - Number(now));
    return Math.max(0, Number(item.remaining) || 0);
  }

  /* Any running timer that will finish inside the next leadMs. */
  function timerAboutToFinish(timers, now, leadMs) {
    const lead = Number(leadMs);
    if (!Array.isArray(timers) || !Number.isFinite(lead) || lead <= 0) return false;
    return timers.some((t) => {
      if (!t || !t.running) return false;
      const left = timerLeftMs(t, now);
      return left > 0 && left <= lead;
    });
  }

  function anyTimerRunning(timers) {
    return Array.isArray(timers) && timers.some((t) => Boolean(t && t.running));
  }

  function graceActive(lastKeyAt, now, graceMs) {
    const g = Number(graceMs);
    const key = Number(lastKeyAt);
    const t = Number(now);
    if (!Number.isFinite(g) || g <= 0 || !Number.isFinite(key) || key <= 0 || !Number.isFinite(t)) return false;
    return t >= key && t - key < g;
  }

  /* Linear opacity steps for a fade. Starts at from and ends at to. */
  function fadePlan(from, to, ms, stepMs) {
    const a = clampNum(from, 0, 1, 1);
    const b = clampNum(to, 0, 1, 1);
    const total = Math.max(0, Number(ms) || 0);
    const step = Math.max(1, Number(stepMs) || 10);
    if (total <= 0) return [b];
    const n = Math.max(1, Math.round(total / step));
    const out = [];
    for (let i = 0; i <= n; i += 1) {
      const v = i === 0 ? a : i === n ? b : a + ((b - a) * i) / n;
      out.push(Math.round(v * 1000) / 1000);
    }
    return out;
  }

  /* Preview opacity while dragging the Dim to / Dim by sliders. */
  function previewOpacity(fraction, mode, base) {
    const f = clampNum(fraction, 0, 1, 0);
    const b = clampNum(base, 0.1, 1, 1);
    if (mode === 'by') {
      const v = clampNum(f, 0.05, 0.95, 0.05);
      return Math.round(clampNum(b - v, 0.02, 1, 0.02) * 1000) / 1000;
    }
    const target = clampNum(f, 0.05, 1, 0.05);
    return Math.round(clampNum(target, 0.02, 1, 0.02) * 1000) / 1000;
  }

  function defaultProfile() {
    return { action: 'off', delayMs: 3000, dimMode: 'to', dimTo: 0.24, dimBy: 0.6, dimRestore: true, fullscreenAct: true };
  }

  function copyProfile(profile) {
    const p = profile && typeof profile === 'object' ? profile : {};
    const d = defaultProfile();
    return {
      action: ['off', 'dim', 'click', 'minimize', 'hide'].includes(p.action) ? p.action : d.action,
      delayMs: Math.round(clampNum(p.delayMs, 500, 3600000, d.delayMs)),
      dimMode: ['to', 'by'].includes(p.dimMode) ? p.dimMode : d.dimMode,
      dimTo: clampNum(p.dimTo, 0.05, 1, d.dimTo),
      dimBy: clampNum(p.dimBy, 0.05, 0.95, d.dimBy),
      dimRestore: p.dimRestore !== false,
      fullscreenAct: p.fullscreenAct !== false,
    };
  }

  function resetProfile() {
    return defaultProfile();
  }

  function pauseUntil(now, minutes) {
    const m = Math.round(clampNum(minutes, 1, 240, 15));
    return Number(now) + m * 60000;
  }

  function timedPauseLeft(until, now) {
    const u = Number(until);
    const t = Number(now);
    if (!Number.isFinite(u) || !Number.isFinite(t) || u <= 0) return 0;
    return Math.max(0, u - t);
  }

  function fmtCountdown(ms) {
    const totalSec = Math.max(0, Math.ceil((Number(ms) || 0) / 1000));
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  function actionLabel(action) {
    return { dim: 'DIM', click: 'CLICK', minimize: 'MIN', hide: 'HIDDEN' }[action] || 'FOCUS';
  }

  /* Title-bar chip state: active focus action, timed pause, or a hold reason. */
  function chipInfo(input) {
    const s = input && typeof input === 'object' ? input : {};
    const hotkey = String(s.hotkey || 'Ctrl+Alt+O');
    const left = Math.max(0, Number(s.timedLeftMs) || 0);
    if (left > 0) {
      return { show: true, mode: 'paused', text: 'PAUSED ' + fmtCountdown(left), title: 'Focus is paused. Click to resume now.' };
    }
    if (s.locked) return { show: true, mode: 'hold', text: 'LOCKED', title: 'Focus waits while the screen is locked.' };
    if (s.active) {
      const label = actionLabel(s.action);
      return {
        show: true,
        mode: 'active',
        text: `${label} · ${hotkey}`,
        title: `Focus is on. Press ${hotkey} or click to bring the overlay back.`,
      };
    }
    if (s.pauseWindow) return { show: true, mode: 'hold', text: 'HOLD', title: 'Focus acts only inside the chosen time window.' };
    return { show: false, mode: 'off', text: '', title: '' };
  }

  /* Which pause rules are active, in a fixed order. */
  function pauseState(input) {
    const s = input && typeof input === 'object' ? input : {};
    const flags = {
      window: Boolean(s.outsideWindow),
      quiet: Boolean(s.quiet),
      timer: Boolean(s.timerSoon),
      checklist: Boolean(s.checklist),
      grace: Boolean(s.grace),
      drag: Boolean(s.drag),
      mouse: Boolean(s.mouse),
      barpanel: Boolean(s.barPanel),
      bartimer: Boolean(s.barTimer),
      locked: Boolean(s.locked),
      timed: Boolean(s.timed),
    };
    const reasonsList = REASON_ORDER.filter((k) => flags[k]);
    return { paused: reasonsList.length > 0, reasons: reasonsList };
  }

  function pauseSummary(list) {
    const arr = (Array.isArray(list) ? list : []).filter((k) => REASON_LABELS[k]);
    return arr.map((k) => REASON_LABELS[k]).join(', ');
  }

  function firstToastText(action, hotkey) {
    const verbs = { dim: 'dim itself', click: 'stop taking clicks', minimize: 'minimize', hide: 'hide' };
    const hk = String(hotkey || 'Ctrl+Alt+O');
    return `Focus is on: the overlay will ${verbs[action] || 'change'} when the pointer leaves. Move the pointer back or press ${hk} to bring it back.`;
  }

  function shouldShowFirstToast(currentPrefs, info) {
    const p = currentPrefs && typeof currentPrefs === 'object' ? currentPrefs : {};
    return Boolean(p.firstToast !== false && !p.firstToastShown && info && info.active && info.action && info.action !== 'off');
  }

  function hasDragPayload(types) {
    if (!types) return false;
    if (typeof types === 'string') return types === 'Files';
    try {
      if (typeof types.includes === 'function' && types.includes('Files')) return true;
    } catch (err) {
      /* fall through to the index loop */
    }
    try {
      for (let i = 0; i < types.length; i += 1) {
        if (String(types[i]) === 'Files') return true;
      }
    } catch (err) {
      /* not a list */
    }
    return false;
  }

  function shouldPauseForBarPanel(currentPrefs, view) {
    return Boolean(currentPrefs && currentPrefs.barPanelFull !== false && view === 'open');
  }

  function shouldPauseForBarTimer(currentPrefs, barIsActive, timers) {
    return Boolean(currentPrefs && currentPrefs.barTimerFull !== false && barIsActive && anyTimerRunning(timers));
  }

  function validHotkey(text) {
    const t = String(text == null ? '' : text).trim();
    return t === '' || HOTKEY_RE.test(t);
  }

  function normalizePrefs(raw) {
    const r = raw && typeof raw === 'object' ? raw : {};
    const out = {};
    Object.keys(BOOL_DEFAULTS).forEach((key) => {
      out[key] = typeof r[key] === 'boolean' ? r[key] : BOOL_DEFAULTS[key];
    });
    const start = parseHM(r.windowStart);
    const end = parseHM(r.windowEnd);
    out.windowStart = start == null ? '09:00' : fmtHM(start);
    out.windowEnd = end == null ? '17:00' : fmtHM(end);
    out.timerLeadSec = Math.round(clampNum(r.timerLeadSec, 5, 120, 15));
    const rawGrace = Math.round(clampNum(r.graceSec, 0, 60, 3));
    out.graceSec = GRACE_OPTIONS.reduce((best, v) => (Math.abs(v - rawGrace) < Math.abs(best - rawGrace) ? v : best), 3);
    const rawHotkey = typeof r.pauseHotkey === 'string' ? r.pauseHotkey.trim() : null;
    out.pauseHotkey = rawHotkey == null || !validHotkey(rawHotkey) ? DEFAULT_HOTKEY : rawHotkey;
    out.timedPauseMin = Math.round(clampNum(r.timedPauseMin, 1, 240, 15));
    return out;
  }

  F.parseHM = parseHM;
  F.fmtHM = fmtHM;
  F.inTimeWindow = inTimeWindow;
  F.quietActive = quietActive;
  F.isChecklistTab = isChecklistTab;
  F.timerLeftMs = timerLeftMs;
  F.timerAboutToFinish = timerAboutToFinish;
  F.anyTimerRunning = anyTimerRunning;
  F.graceActive = graceActive;
  F.fadePlan = fadePlan;
  F.previewOpacity = previewOpacity;
  F.defaultProfile = defaultProfile;
  F.copyProfile = copyProfile;
  F.resetProfile = resetProfile;
  F.pauseUntil = pauseUntil;
  F.timedPauseLeft = timedPauseLeft;
  F.fmtCountdown = fmtCountdown;
  F.actionLabel = actionLabel;
  F.chipInfo = chipInfo;
  F.pauseState = pauseState;
  F.pauseSummary = pauseSummary;
  F.firstToastText = firstToastText;
  F.shouldShowFirstToast = shouldShowFirstToast;
  F.hasDragPayload = hasDragPayload;
  F.shouldPauseForBarPanel = shouldPauseForBarPanel;
  F.shouldPauseForBarTimer = shouldPauseForBarTimer;
  F.validHotkey = validHotkey;
  F.normalizePrefs = normalizePrefs;

  /* ======================================================================
     Runtime state and rules
     ====================================================================== */

  function storeRead(key, fallback) {
    try {
      return OI && typeof OI.read === 'function' ? OI.read(key, fallback) : fallback;
    } catch (err) {
      return fallback;
    }
  }

  function storeWrite(key, value) {
    try {
      return OI && typeof OI.write === 'function' ? OI.write(key, value) : false;
    } catch (err) {
      return false;
    }
  }

  function toast(text, kind) {
    try {
      if (OI && typeof OI.toast === 'function') OI.toast(text, kind);
    } catch (err) {
      /* toasts are optional */
    }
  }

  function appSettings() {
    try {
      return typeof settings !== 'undefined' && settings ? settings : null;
    } catch (err) {
      return null;
    }
  }

  function appState() {
    try {
      return typeof state !== 'undefined' && state ? state : null;
    } catch (err) {
      return null;
    }
  }

  function currentRuntime() {
    try {
      return typeof autoRuntime !== 'undefined' && autoRuntime ? autoRuntime : null;
    } catch (err) {
      return null;
    }
  }

  function currentHotkey() {
    const s = appSettings();
    return (s && s.focus && s.focus.hotkey) || 'Ctrl+Alt+O';
  }

  function barViewName() {
    try {
      return typeof barView === 'function' ? barView() : '';
    } catch (err) {
      return '';
    }
  }

  function barActive() {
    try {
      if (typeof barView === 'function') return barView() !== 'card';
      return Boolean(typeof document !== 'undefined' && document.body && document.body.classList.contains('bar'));
    } catch (err) {
      return false;
    }
  }

  let prefs = normalizePrefs(storeRead(PREFS_KEY, null));
  let lastKeyAt = 0;
  let graceTimer = null;
  let pauseUntilMs = 0;
  let locked = false;
  let pointerHeld = 0;
  let dragLastAt = 0;
  let timerModuleHeld = false;
  let previewActive = false;
  let previewEndTimer = null;
  let rearmTimer = null;
  let evalTimer = null;
  const reasons = { window: false, quiet: false, timer: false, checklist: false, grace: false, drag: false, mouse: false, barpanel: false, bartimer: false, locked: false, timed: false };

  function savePrefs(reevaluate) {
    storeWrite(PREFS_KEY, prefs);
    if (reevaluate !== false) evaluate();
  }

  function restoreBridge() {
    const bridge = typeof window !== 'undefined' ? window.overlay || null : null;
    if (!bridge) return false;
    try {
      if (typeof bridge.restoreFull === 'function') {
        bridge.restoreFull();
        return true;
      }
      if (typeof bridge.restore === 'function') {
        bridge.restore();
        return true;
      }
    } catch (err) {
      /* the bridge may be absent in a browser preview */
    }
    return false;
  }

  function restoreIfActive() {
    const rt = currentRuntime();
    if (!rt || !rt.active) return false;
    return restoreBridge();
  }

  function setReason(name, on, opts) {
    const next = Boolean(on);
    if (!Object.prototype.hasOwnProperty.call(reasons, name)) return;
    if (reasons[name] === next) return;
    reasons[name] = next;
    try {
      if (typeof window.pauseAuto === 'function') window.pauseAuto(next, REASON_PREFIX + name);
    } catch (err) {
      /* pause is optional outside the app */
    }
    if (next && opts && opts.restore) restoreIfActive();
    updateChip();
    updatePauseStatus();
  }

  function holdActive() {
    return REASON_ORDER.some((k) => Boolean(reasons[k]));
  }

  function activeHoldReasons() {
    return REASON_ORDER.filter((k) => reasons[k] && k !== 'timed');
  }

  function evaluate(nowArg) {
    const now = Number.isFinite(Number(nowArg)) ? Number(nowArg) : Date.now();
    const s = appSettings();
    const st = appState();
    const quiet = s && s.alerts ? s.alerts.quiet : null;
    const timers = st && Array.isArray(st.timers) ? st.timers : [];
    const leadMs = Math.max(0, Number(prefs.timerLeadSec) || 0) * 1000;

    let expired = false;
    if (pauseUntilMs > 0 && timedPauseLeft(pauseUntilMs, now) <= 0) {
      pauseUntilMs = 0;
      expired = true;
    }
    const left = timedPauseLeft(pauseUntilMs, now);

    const input = {
      outsideWindow: Boolean(prefs.windowOn) && !inTimeWindow(now, prefs.windowStart, prefs.windowEnd),
      quiet: Boolean(prefs.quietPause) && quietActive(quiet, now),
      timerSoon: Boolean(prefs.timerPause) && timerAboutToFinish(timers, now, leadMs),
      checklist: Boolean(prefs.checklistPause) && isChecklistTab(st && st.tab),
      grace: prefs.graceSec > 0 && graceActive(lastKeyAt, now, prefs.graceSec * 1000),
      drag: Boolean(prefs.dragHold) && dragLastAt > 0 && now - dragLastAt <= 500,
      mouse: Boolean(prefs.mouseHold) && pointerHeld > 0,
      barPanel: shouldPauseForBarPanel(prefs, barViewName()),
      barTimer: shouldPauseForBarTimer(prefs, barActive(), timers),
      locked,
      timed: left > 0,
    };
    const want = pauseState(input);
    const on = (name) => want.reasons.includes(name);

    setReason('window', on('window'), { restore: true });
    setReason('quiet', on('quiet'));
    setReason('timer', on('timer'));
    setReason('checklist', on('checklist'), { restore: true });
    setReason('grace', on('grace'), { restore: true });
    setReason('drag', on('drag'), { restore: true });
    setReason('mouse', on('mouse'), { restore: true });
    setReason('barpanel', on('barpanel'), { restore: true });
    setReason('bartimer', on('bartimer'), { restore: true });
    setReason('locked', on('locked'));
    setReason('timed', on('timed'), { restore: true });

    if (expired) {
      updateChip();
      updatePauseStatus();
      toast('Focus resumed.', 'good');
    }
    syncDetachedTimerHold();
    updateChip();
    updatePauseStatus();
  }

  function pauseFocus(minutes) {
    const n = Math.round(clampNum(minutes, 1, 240, prefs.timedPauseMin || 15));
    pauseUntilMs = pauseUntil(Date.now(), n);
    setReason('timed', true, { restore: true });
    updateChip();
    updatePauseStatus();
    toast(`Focus paused for ${n === 1 ? '1 minute' : `${n} minutes`}. It resumes by itself.`, '');
  }

  function resumeFocus(silent) {
    const was = pauseUntilMs > 0 || reasons.timed;
    pauseUntilMs = 0;
    setReason('timed', false);
    updateChip();
    updatePauseStatus();
    if (was && !silent) toast('Focus resumed.', 'good');
  }

  function restoreAll() {
    if (pauseUntilMs > 0) resumeFocus(true);
    const ok = restoreBridge();
    if (!ok) toast('Bringing the overlay back works in the desktop app only.', 'bad');
    else toast('Overlay is back to full.', 'good');
    updateChip();
    return ok;
  }

  function handleRuntimeUpdate(info) {
    const m = info && typeof info === 'object' ? info : null;
    if (!m) return;
    if (shouldShowFirstToast(prefs, m)) {
      prefs.firstToastShown = true;
      storeWrite(PREFS_KEY, prefs);
      toast(firstToastText(m.action, currentHotkey()), '');
    }
    if (m.active && holdActive()) restoreBridge();
    updateChip();
  }

  function setLocked(on) {
    const next = Boolean(on);
    if (locked === next) return;
    locked = next;
    if (locked) {
      pointerHeld = 0;
      dragLastAt = 0;
    }
    setReason('locked', locked);
    if (!locked) {
      restoreBridge();
      try {
        if (typeof window.pushAutoConfig === 'function') window.pushAutoConfig(true);
      } catch (err) {
        /* focus config is optional in a preview */
      }
    }
    evaluate();
  }

  function onRedAlert() {
    restoreBridge();
    updateChip();
  }

  function rearmAfterDisplay() {
    clearTimeout(rearmTimer);
    rearmTimer = setTimeout(() => {
      rearmTimer = null;
      try {
        if (typeof window.pushAutoConfig === 'function') window.pushAutoConfig(true);
      } catch (err) {
        /* focus config is optional in a preview */
      }
      evaluate();
    }, 180);
  }

  /* A detached Timer window stays full while a timer runs: send a temporary
     action:'off' config to the main process, then put the user config back. */
  function syncDetachedTimerHold() {
    const bridge = typeof window !== 'undefined' ? window.overlay || null : null;
    if (!bridge || typeof bridge.setModuleConfig !== 'function') return;
    const s = appSettings();
    const detached = s && s.bar && s.bar.detached ? s.bar.detached : null;
    const cfg = detached && detached.timer ? detached.timer : null;
    if (!cfg) {
      timerModuleHeld = false;
      return;
    }
    const st = appState();
    const timers = st && Array.isArray(st.timers) ? st.timers : [];
    const running = anyTimerRunning(timers);
    try {
      if (running && !timerModuleHeld) {
        timerModuleHeld = true;
        const sent = bridge.setModuleConfig('timer', Object.assign({}, cfg, { action: 'off' }));
        /* If the window is not open yet, try again on the next beat. */
        if (sent && typeof sent.then === 'function') {
          sent.then((ok) => { if (ok === false) timerModuleHeld = false; }).catch(() => { timerModuleHeld = false; });
        }
      } else if (!running && timerModuleHeld) {
        timerModuleHeld = false;
        const sent = bridge.setModuleConfig('timer', cfg);
        if (sent && typeof sent.catch === 'function') sent.catch(() => {});
      }
    } catch (err) {
      timerModuleHeld = false;
    }
  }

  function markKeyPress() {
    lastKeyAt = Date.now();
    if (prefs.graceSec > 0) {
      setReason('grace', true, { restore: true });
      clearTimeout(graceTimer);
      graceTimer = setTimeout(() => {
        graceTimer = null;
        evaluate();
      }, prefs.graceSec * 1000 + 25);
    } else if (reasons.grace) {
      lastKeyAt = 0;
      setReason('grace', false);
    }
  }

  function isTypingTarget(target) {
    try {
      return Boolean(target && target.closest && target.closest('input, textarea, select, [contenteditable="true"]'));
    } catch (err) {
      return false;
    }
  }

  /* ======================================================================
     UI: panel controls, title-bar chip, pause hotkey, dim preview
     ====================================================================== */

  const PANEL_HTML = `
    <div class="group oi-focus-extra" id="oi-focus-extra">
      <div class="group-title">Pause rules</div>
      <p class="setting-hint">Extra rules that hold the overlay at full. The restore keybind and the tray menu still bring it back.</p>

      <div class="setting-row">
        <div class="grow">
          <div class="setting-name">Only act inside a time window</div>
          <div class="setting-hint">Outside these hours Focus stays paused. The window can cross midnight.</div>
        </div>
        <button class="switch" type="button" role="switch" aria-pressed="false" aria-label="Only act inside a time window" data-oi-focus-switch="windowOn"><span></span></button>
      </div>
      <div class="oi-focus-row oi-focus-times">
        <label class="oi-focus-time">From <input class="oi-input" id="oi-focus-window-start" type="time" value="09:00" aria-label="Time window start" /></label>
        <label class="oi-focus-time">To <input class="oi-input" id="oi-focus-window-end" type="time" value="17:00" aria-label="Time window end" /></label>
      </div>

      <div class="setting-row">
        <div class="grow">
          <div class="setting-name">Pause during quiet hours</div>
          <div class="setting-hint">Uses the same quiet hours as alerts. Focus does not start a new action inside them.</div>
        </div>
        <button class="switch" type="button" role="switch" aria-pressed="true" aria-label="Pause during quiet hours" data-oi-focus-switch="quietPause"><span></span></button>
      </div>

      <div class="setting-row">
        <div class="grow">
          <div class="setting-name">Hold full near a timer's end</div>
          <div class="setting-hint">No new action while a running timer has less than this much time left.</div>
        </div>
        <button class="switch" type="button" role="switch" aria-pressed="true" aria-label="Hold full near a timer's end" data-oi-focus-switch="timerPause"><span></span></button>
      </div>
      <label class="field oi-focus-inline">
        <span class="mini-label">Timer lead</span>
        <input class="oi-input oi-focus-num" id="oi-focus-timer-lead" type="number" min="5" max="120" step="5" value="15" aria-label="Timer lead in seconds" />
        <span class="mini-label">seconds before the end</span>
      </label>

      <div class="setting-row">
        <div class="grow">
          <div class="setting-name">Pause while Checklist is open</div>
          <div class="setting-hint">Holds the overlay at full while the Checklist tab is the open tab.</div>
        </div>
        <button class="switch" type="button" role="switch" aria-pressed="true" aria-label="Pause while Checklist is open" data-oi-focus-switch="checklistPause"><span></span></button>
      </div>

      <label class="field">
        <span class="mini-label">Grace period after a key press</span>
        <select class="oi-select" id="oi-focus-grace" aria-label="Grace period after a key press">
          <option value="0">Off</option>
          <option value="2">2 seconds</option>
          <option value="3">3 seconds</option>
          <option value="5">5 seconds</option>
          <option value="10">10 seconds</option>
          <option value="15">15 seconds</option>
        </select>
      </label>

      <div class="setting-row">
        <div class="grow">
          <div class="setting-name">Hold full while a mouse button is held</div>
          <div class="setting-hint">Stops the overlay from dimming or hiding while you drag a slider or select text.</div>
        </div>
        <button class="switch" type="button" role="switch" aria-pressed="true" aria-label="Hold full while a mouse button is held" data-oi-focus-switch="mouseHold"><span></span></button>
      </div>

      <div class="setting-row">
        <div class="grow">
          <div class="setting-name">Hold full while a file is dragged over the window</div>
          <div class="setting-hint">The overlay stays full until the file is dropped or the drag leaves.</div>
        </div>
        <button class="switch" type="button" role="switch" aria-pressed="true" aria-label="Hold full while a file is dragged over the window" data-oi-focus-switch="dragHold"><span></span></button>
      </div>

      <div class="setting-row">
        <div class="grow">
          <div class="setting-name">Bar stays full while a module panel is open</div>
          <div class="setting-hint">Bar mode only: no dim or hide while a bar panel or Settings is open.</div>
        </div>
        <button class="switch" type="button" role="switch" aria-pressed="true" aria-label="Bar stays full while a module panel is open" data-oi-focus-switch="barPanelFull"><span></span></button>
      </div>

      <div class="setting-row">
        <div class="grow">
          <div class="setting-name">Never dim the bar while a timer runs</div>
          <div class="setting-hint">Bar mode only: the bar stays full until every running timer stops.</div>
        </div>
        <button class="switch" type="button" role="switch" aria-pressed="true" aria-label="Never dim the bar while a timer runs" data-oi-focus-switch="barTimerFull"><span></span></button>
      </div>

      <div class="setting-row">
        <div class="grow">
          <div class="setting-name">Show the focus chip in the title bar</div>
          <div class="setting-hint">Shows DIM or PAUSED with the restore keybind (and a countdown for a timed pause).</div>
        </div>
        <button class="switch" type="button" role="switch" aria-pressed="true" aria-label="Show the focus chip in the title bar" data-oi-focus-switch="dimChip"><span></span></button>
      </div>

      <div class="setting-row">
        <div class="grow">
          <div class="setting-name">Live dim preview while dragging</div>
          <div class="setting-hint">Shows the Dim to and Dim by sliders on the window as you drag them.</div>
        </div>
        <button class="switch" type="button" role="switch" aria-pressed="true" aria-label="Live dim preview while dragging" data-oi-focus-switch="previewDim"><span></span></button>
      </div>

      <div class="oi-focus-block">
        <div class="mini-label">Pause focus for a while</div>
        <div class="actions tight">
          <button class="btn slim" id="oi-focus-pause-15" type="button">Pause 15 min</button>
          <button class="btn slim" id="oi-focus-pause-30" type="button">Pause 30 min</button>
          <button class="btn slim" id="oi-focus-pause-resume" type="button" hidden>Resume now</button>
        </div>
        <p class="setting-hint" id="oi-focus-pause-status">Focus is not paused.</p>
      </div>

      <div class="oi-focus-block">
        <label class="field">
          <span class="mini-label">Pause hotkey</span>
          <div class="oi-focus-row">
            <input class="oi-input oi-focus-hotkey" id="oi-focus-pause-hotkey" type="text" maxlength="40" spellcheck="false" placeholder="Control+Alt+P" aria-label="Pause focus hotkey" />
            <button class="btn slim" id="oi-focus-pause-hotkey-set" type="button">Set</button>
            <button class="btn slim" id="oi-focus-pause-hotkey-reset" type="button">Reset</button>
          </div>
        </label>
        <p class="setting-hint" id="oi-focus-pause-hotkey-status">Pauses focus for 15 minutes. Tray menu: Pause focus for 30 minutes.</p>
      </div>

      <div class="actions tight">
        <button class="btn slim" id="oi-focus-reset-profile" type="button">Reset this profile</button>
        <button class="btn slim" id="oi-focus-copy-to-bar" type="button">Copy main profile to Bar</button>
        <button class="btn slim" id="oi-focus-restore-all" type="button">Bring everything back</button>
      </div>
    </div>`;

  function setSwitchEl(el, on) {
    if (!el) return;
    el.classList.toggle('on', Boolean(on));
    el.setAttribute('aria-pressed', String(Boolean(on)));
  }

  function buildChip() {
    if (OI.byId('oi-focus-chip')) return;
    const controls = document.querySelector('.win-controls');
    if (!controls) return;
    const chip = OI.el('button', 'oi-focus-chip');
    chip.type = 'button';
    chip.id = 'oi-focus-chip';
    chip.hidden = true;
    chip.title = 'Focus';
    chip.setAttribute('aria-label', 'Focus');
    const label = OI.el('span', 'oi-focus-chip-label', 'DIM');
    const key = OI.el('span', 'oi-focus-chip-key', '');
    chip.append(label, key);
    const quiet = OI.byId('ovQuietChip');
    const clock = OI.byId('ovClock');
    let before = controls.firstChild;
    if (quiet && quiet.parentNode === controls) before = quiet;
    else if (clock && clock.parentNode === controls) before = clock;
    controls.insertBefore(chip, before || null);
    chip.addEventListener('click', () => {
      try {
        if (pauseUntilMs > 0) resumeFocus(false);
        else restoreAll();
      } catch (err) {
        /* the chip never throws */
      }
    });
  }

  function updateChip() {
    const chip = OI && OI.byId ? OI.byId('oi-focus-chip') : null;
    if (!chip) return;
    if (!prefs.dimChip) {
      chip.hidden = true;
      return;
    }
    const rt = currentRuntime();
    const info = chipInfo({
      active: Boolean(rt && rt.active),
      action: rt && rt.action,
      hotkey: currentHotkey(),
      timedLeftMs: timedPauseLeft(pauseUntilMs, Date.now()),
      locked,
      pauseWindow: Boolean(reasons.window && prefs.windowOn),
    });
    chip.hidden = !info.show;
    const parts = String(info.text || '').split(' · ');
    const labelText = parts[0] || '';
    const keyText = parts.length > 1 ? ` · ${parts.slice(1).join(' · ')}` : '';
    const label = chip.querySelector('.oi-focus-chip-label');
    const key = chip.querySelector('.oi-focus-chip-key');
    if (label && label.textContent !== labelText) label.textContent = labelText;
    if (key && key.textContent !== keyText) key.textContent = keyText;
    if (info.title !== chip.title) chip.title = info.title;
    chip.setAttribute('aria-label', info.title || info.text || 'Focus');
    chip.classList.toggle('active', info.mode === 'active');
    chip.classList.toggle('paused', info.mode === 'paused');
    chip.classList.toggle('hold', info.mode === 'hold');
  }

  function updatePauseStatus() {
    if (!OI || !OI.byId) return;
    const status = OI.byId('oi-focus-pause-status');
    const resumeBtn = OI.byId('oi-focus-pause-resume');
    const left = timedPauseLeft(pauseUntilMs, Date.now());
    if (resumeBtn) resumeBtn.hidden = !(left > 0);
    if (!status) return;
    let text = 'Focus is not paused.';
    const holds = activeHoldReasons();
    if (left > 0) text = `Paused for ${fmtCountdown(left)}. Focus resumes by itself when this ends.`;
    else if (holds.length) text = `Holding the overlay at full: ${pauseSummary(holds)}.`;
    if (status.textContent !== text) status.textContent = text;
  }

  function syncPanel() {
    if (!OI || !OI.byId) return;
    const box = OI.byId('oi-focus-extra');
    if (!box) return;
    box.querySelectorAll('[data-oi-focus-switch]').forEach((btn) => setSwitchEl(btn, Boolean(prefs[btn.dataset.oiFocusSwitch])));
    const start = OI.byId('oi-focus-window-start');
    if (start && document.activeElement !== start) start.value = prefs.windowStart;
    const end = OI.byId('oi-focus-window-end');
    if (end && document.activeElement !== end) end.value = prefs.windowEnd;
    const lead = OI.byId('oi-focus-timer-lead');
    if (lead && document.activeElement !== lead) lead.value = String(prefs.timerLeadSec);
    const grace = OI.byId('oi-focus-grace');
    if (grace) grace.value = String(prefs.graceSec);
    const hk = OI.byId('oi-focus-pause-hotkey');
    if (hk && document.activeElement !== hk) hk.value = prefs.pauseHotkey;
    updatePauseStatus();
    updateChip();
  }

  function readTimeInput(value) {
    const m = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(String(value || '').trim());
    return m ? parseHM(`${m[1]}:${m[2]}`) : null;
  }

  function resetCurrentProfile() {
    const s = appSettings();
    if (!s || !s.focus) return;
    const mode = s.focus.mode === 'bar' ? 'bar' : 'card';
    s.focus[mode] = resetProfile();
    try {
      if (typeof save === 'function') save();
      if (typeof renderSettings === 'function') renderSettings();
      if (typeof renderFocus === 'function') renderFocus();
      if (typeof window.pushAutoConfig === 'function') window.pushAutoConfig(true);
    } catch (err) {
      /* the app hooks are optional in a preview */
    }
    syncPanel();
    toast(`${mode === 'bar' ? 'Bar' : 'Main overlay'} focus profile reset to defaults.`, 'good');
  }

  function copyCardToBar() {
    const s = appSettings();
    if (!s || !s.focus) return;
    s.focus.bar = copyProfile(s.focus.card);
    try {
      if (typeof save === 'function') save();
      if (typeof renderSettings === 'function') renderSettings();
      if (typeof renderFocus === 'function') renderFocus();
      if (typeof window.pushAutoConfig === 'function') window.pushAutoConfig(true);
    } catch (err) {
      /* the app hooks are optional in a preview */
    }
    syncPanel();
    toast('Main overlay profile copied to Bar mode.', 'good');
  }

  function applyPauseHotkey(announce) {
    const status = OI && OI.byId ? OI.byId('oi-focus-pause-hotkey-status') : null;
    const say = (msg, bad) => {
      if (!status || (!announce && !bad)) return;
      status.textContent = msg;
      status.classList.toggle('bad', Boolean(bad));
    };
    const bridge = window.overlay || null;
    const fallback = prefs.pauseHotkey
      ? 'Saved. Global hotkeys work in the desktop app only. In this window, Alt+Shift+P pauses for 15 minutes.'
      : 'Pause hotkey is off. In this window, Alt+Shift+P pauses for 15 minutes.';
    if (!bridge || typeof bridge.setFocusPauseHotkey !== 'function') {
      say(fallback, false);
      return;
    }
    try {
      Promise.resolve(bridge.setFocusPauseHotkey(prefs.pauseHotkey))
        .then((ok) => {
          if (ok === false) {
            say('Could not set that keybind. Try another, or leave it empty to turn it off.', true);
          } else {
            say(
              prefs.pauseHotkey
                ? 'Pauses focus for 15 minutes. Tray menu: Pause focus for 30 minutes.'
                : 'Pause hotkey is off. Tray menu: Pause focus for 30 minutes.',
              false
            );
          }
        })
        .catch(() => say('Could not set that keybind.', true));
    } catch (err) {
      say('Could not set that keybind.', true);
    }
  }

  function setPauseHotkeyFromInput() {
    const input = OI && OI.byId ? OI.byId('oi-focus-pause-hotkey') : null;
    if (!input) return;
    const value = String(input.value || '').trim();
    if (!validHotkey(value)) {
      const status = OI.byId('oi-focus-pause-hotkey-status');
      if (status) {
        status.textContent = 'Use keys like Control+Alt+P, or leave it empty to turn it off.';
        status.classList.add('bad');
      }
      return;
    }
    prefs.pauseHotkey = value;
    savePrefs(false);
    syncPanel();
    applyPauseHotkey(true);
  }

  function bindPanel(box) {
    if (!box || box.dataset.oiFocusBound === '1') return;
    box.dataset.oiFocusBound = '1';
    box.addEventListener('click', (event) => {
      const target = event.target && event.target.closest ? event.target.closest('button') : null;
      if (!target || !box.contains(target)) return;
      const sw = target.dataset ? target.dataset.oiFocusSwitch : '';
      if (sw) {
        if (!Object.prototype.hasOwnProperty.call(BOOL_DEFAULTS, sw)) return;
        prefs[sw] = !prefs[sw];
        setSwitchEl(target, prefs[sw]);
        savePrefs();
        if (sw === 'previewDim' && !prefs.previewDim) endPreview();
        if (sw === 'dimChip') updateChip();
        return;
      }
      if (target.id === 'oi-focus-pause-15') { pauseFocus(15); return; }
      if (target.id === 'oi-focus-pause-30') { pauseFocus(30); return; }
      if (target.id === 'oi-focus-pause-resume') { resumeFocus(false); return; }
      if (target.id === 'oi-focus-reset-profile') { resetCurrentProfile(); return; }
      if (target.id === 'oi-focus-copy-to-bar') { copyCardToBar(); return; }
      if (target.id === 'oi-focus-restore-all') { restoreAll(); return; }
      if (target.id === 'oi-focus-pause-hotkey-set') { setPauseHotkeyFromInput(); return; }
      if (target.id === 'oi-focus-pause-hotkey-reset') {
        prefs.pauseHotkey = DEFAULT_HOTKEY;
        savePrefs(false);
        syncPanel();
        applyPauseHotkey(true);
      }
    });
    box.addEventListener('change', (event) => {
      const t = event.target;
      if (!t || !t.id) return;
      if (t.id === 'oi-focus-window-start' || t.id === 'oi-focus-window-end') {
        const mins = readTimeInput(t.value);
        if (mins == null) {
          toast('Use a time like 09:00 or 17:30.', 'bad');
          syncPanel();
          return;
        }
        if (t.id === 'oi-focus-window-start') prefs.windowStart = fmtHM(mins);
        else prefs.windowEnd = fmtHM(mins);
        t.value = fmtHM(mins);
        savePrefs();
        return;
      }
      if (t.id === 'oi-focus-timer-lead') {
        prefs.timerLeadSec = Math.round(clampNum(t.value, 5, 120, 15));
        t.value = String(prefs.timerLeadSec);
        savePrefs();
        return;
      }
      if (t.id === 'oi-focus-grace') {
        prefs.graceSec = Math.round(clampNum(t.value, 0, 60, 3));
        savePrefs();
      }
    });
    box.addEventListener('keydown', (event) => {
      if (event.target && event.target.id === 'oi-focus-pause-hotkey' && event.key === 'Enter') {
        event.preventDefault();
        setPauseHotkeyFromInput();
      }
    });
  }

  function ensurePanel() {
    if (!OI || !OI.byId) return;
    const panel = OI.byId('panel-focus');
    if (!panel) return;
    let box = OI.byId('oi-focus-extra');
    if (!box) {
      box = OI.html(PANEL_HTML);
      if (!box) return;
      panel.appendChild(box);
    }
    bindPanel(box);
    syncPanel();
  }

  function startPreview(opacity) {
    if (!prefs.previewDim) return;
    const app = document.querySelector('.app');
    if (app) {
      app.classList.add('oi-focus-previewing');
      app.style.opacity = String(opacity);
    }
    previewActive = true;
    const bridge = window.overlay || null;
    if (bridge && typeof bridge.previewAutoOpacity === 'function') {
      try { bridge.previewAutoOpacity(opacity); } catch (err) { /* preview only */ }
    }
  }

  function endPreview() {
    clearTimeout(previewEndTimer);
    previewEndTimer = null;
    if (!previewActive) return;
    previewActive = false;
    const app = document.querySelector('.app');
    if (app) {
      app.classList.remove('oi-focus-previewing');
      app.style.opacity = '';
    }
    const bridge = window.overlay || null;
    if (bridge && typeof bridge.previewAutoOpacity === 'function') {
      try { bridge.previewAutoOpacity(null); } catch (err) { /* preview only */ }
    }
  }

  function previewFromSlider(target) {
    if (!prefs.previewDim || !target || !target.id) return;
    const isTo = target.id === 'dimTo';
    const isBy = target.id === 'dimBy';
    if (!isTo && !isBy) return;
    const fraction = Number(target.value) / 100;
    const op = previewOpacity(fraction, isBy ? 'by' : 'to', 1);
    startPreview(op);
    clearTimeout(previewEndTimer);
    previewEndTimer = setTimeout(() => {
      previewEndTimer = null;
      endPreview();
    }, 900);
  }

  /* ======================================================================
     Browser listeners, Electron bridge hooks and boot
     ====================================================================== */

  function releasePointer() {
    if (pointerHeld === 0) return;
    pointerHeld = 0;
    setReason('mouse', false);
  }

  function onDrag(event) {
    if (!prefs.dragHold) return;
    const dt = event && event.dataTransfer;
    const types = dt ? dt.types : null;
    if (types && typeof types.length === 'number' && types.length > 0 && !hasDragPayload(types)) return;
    dragLastAt = Date.now();
    setReason('drag', true, { restore: true });
  }

  function onDragLeave(event) {
    if (!reasons.drag) return;
    if (event && event.relatedTarget) return;
    dragLastAt = Date.now() - 450;
    evaluate();
  }

  function onDrop() {
    dragLastAt = 0;
    setReason('drag', false);
  }

  function attachGlobalListeners() {
    document.addEventListener('keydown', (event) => {
      try {
        if (typeof captureTarget !== 'undefined' && captureTarget) return;
        if (
          event.altKey &&
          event.shiftKey &&
          !event.ctrlKey &&
          !event.metaKey &&
          (event.code === 'KeyP' || String(event.key).toLowerCase() === 'p')
        ) {
          if (!isTypingTarget(event.target)) {
            event.preventDefault();
            if (pauseUntilMs > 0) resumeFocus(false);
            else pauseFocus(prefs.timedPauseMin || 15);
          }
          return;
        }
        const key = String(event.key || '');
        if (key === 'Shift' || key === 'Control' || key === 'Alt' || key === 'Meta' || key === 'CapsLock') return;
        markKeyPress();
      } catch (err) {
        /* listeners never throw into the app */
      }
    }, true);

    window.addEventListener('pointerdown', () => {
      try {
        pointerHeld += 1;
        if (prefs.mouseHold) setReason('mouse', true, { restore: true });
      } catch (err) {
        /* ignore */
      }
    }, true);
    window.addEventListener('pointerup', releasePointer, true);
    window.addEventListener('pointercancel', releasePointer, true);
    window.addEventListener('blur', () => {
      try {
        pointerHeld = 0;
        setReason('mouse', false);
        if (dragLastAt > 0) {
          dragLastAt = 0;
          setReason('drag', false);
        }
      } catch (err) {
        /* ignore */
      }
    });

    window.addEventListener('dragenter', onDrag, true);
    window.addEventListener('dragover', onDrag, true);
    window.addEventListener('dragleave', onDragLeave, true);
    window.addEventListener('drop', onDrop, true);

    document.addEventListener('input', (event) => {
      try {
        const t = event.target;
        if (t && (t.id === 'dimTo' || t.id === 'dimBy')) previewFromSlider(t);
      } catch (err) {
        /* preview never throws */
      }
    });
    document.addEventListener('change', (event) => {
      try {
        const t = event.target;
        if (t && (t.id === 'dimTo' || t.id === 'dimBy')) endPreview();
      } catch (err) {
        /* preview never throws */
      }
    });

    /* The bar gear opens Focus on the Bar mode profile. */
    document.addEventListener('click', (event) => {
      try {
        const btn = event.target && event.target.closest ? event.target.closest('#barSettings') : null;
        if (!btn) return;
        const s = appSettings();
        if (s && s.focus) {
          s.focus.mode = 'bar';
          if (typeof save === 'function') save();
        }
        setTimeout(() => {
          try {
            if (typeof setTab === 'function') setTab('focus');
            if (typeof renderFocus === 'function') renderFocus();
            syncPanel();
          } catch (err) {
            /* focus tab is optional in a preview */
          }
        }, 0);
      } catch (err) {
        /* ignore */
      }
    }, true);
  }

  function subscribeBridges() {
    const bridge = typeof window !== 'undefined' ? window.overlay || null : null;
    if (!bridge) return;
    if (typeof bridge.onAutoState === 'function') {
      try {
        bridge.onAutoState((info) => {
          try { handleRuntimeUpdate(info); } catch (err) { /* ignore */ }
        });
      } catch (err) {
        /* optional */
      }
    }
    if (typeof bridge.onDisplayChange === 'function') {
      try {
        bridge.onDisplayChange(() => {
          try { rearmAfterDisplay(); } catch (err) { /* ignore */ }
        });
      } catch (err) {
        /* optional */
      }
    }
    if (typeof bridge.onFocusPause === 'function') {
      try {
        bridge.onFocusPause((info) => {
          try {
            const mins = Number(info && typeof info === 'object' ? info.minutes : info);
            pauseFocus(Number.isFinite(mins) && mins > 0 ? mins : prefs.timedPauseMin || 15);
          } catch (err) {
            /* ignore */
          }
        });
      } catch (err) {
        /* optional */
      }
    }
    if (typeof bridge.onScreenLock === 'function') {
      try {
        bridge.onScreenLock((info) => {
          try {
            const on = info && typeof info === 'object' ? Boolean(info.locked) : Boolean(info);
            setLocked(on);
          } catch (err) {
            /* ignore */
          }
        });
      } catch (err) {
        /* optional */
      }
    }
    if (typeof bridge.onScreenUnlock === 'function') {
      try {
        bridge.onScreenUnlock(() => {
          try { setLocked(false); } catch (err) { /* ignore */ }
        });
      } catch (err) {
        /* optional */
      }
    }
  }

  function wrapHooks() {
    OI.wrap('renderFocus', () => { ensurePanel(); syncPanel(); });
    OI.wrap('renderSettings', () => { ensurePanel(); syncPanel(); });
    OI.wrap('setTab', () => { evaluate(); });
    OI.wrap('applyBarView', () => { evaluate(); });
    OI.wrap('applyAutoRuntime', (info) => { handleRuntimeUpdate(info); });
    OI.wrap('startRedScreen', () => { onRedAlert(); });
    OI.wrap('syncModules', () => { syncDetachedTimerHold(); });
    OI.wrap('pushModuleConfig', (id) => {
      if (id === 'timer') {
        timerModuleHeld = false;
        syncDetachedTimerHold();
      }
    });
  }

  function init() {
    try {
      prefs = normalizePrefs(storeRead(PREFS_KEY, prefs));
      buildChip();
      ensurePanel();
      wrapHooks();
      subscribeBridges();
      attachGlobalListeners();
      applyPauseHotkey(true);
      evaluate();
      syncPanel();
      clearInterval(evalTimer);
      evalTimer = setInterval(() => {
        try { evaluate(); } catch (err) { /* ignore */ }
      }, 500);
    } catch (err) {
      if (typeof console !== 'undefined' && console.error) console.error('[ideas-focus] init', err);
    }
  }

  window.OverlayIdeasFocus = F;

  if (typeof document !== 'undefined' && document.getElementById && OI) {
    OI.ready(init);
  }
})();
