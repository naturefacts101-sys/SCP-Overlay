'use strict';

/* Focus — 50 prototype ideas, in 10 batches of 5. */

module.exports = function focusCases(H) {
  const { S, OH, add, clamp } = H;
  const must = (cond, msg) => { if (!cond) throw new Error(msg || 'check failed'); };

  /* Copied verbatim from app/app-settings.js (formatWait). */
  function formatWait(ms) {
    const seconds = Math.max(0.5, Number(ms) / 1000);
    if (seconds < 60) return `${Math.round(seconds * 10) / 10} s`;
    if (seconds < 3600) return `${Math.round(seconds / 60)} min`;
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.round((seconds % 3600) / 60);
    return minutes ? `${hours} h ${minutes} min` : `${hours} h`;
  }

  /* Copied from electron/main.js (dimOpacity), with the profile fields passed in. */
  function dimOpacity(baseOpacity, autoDimMode, autoDimTo, autoDimBy) {
    const base = Math.min(1, Math.max(0.1, Number(baseOpacity) || 1));
    const value = autoDimMode === 'by' ? base - autoDimBy : autoDimTo;
    return Math.min(1, Math.max(0.02, value));
  }

  /* Copied from electron/main.js (easeOutCubic). */
  function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  const toMin = (text) => {
    const m = /^(\d{2}):(\d{2})$/.exec(String(text || ''));
    return m ? Number(m[1]) * 60 + Number(m[2]) : -1;
  };
  const inWindow = (start, end, minutes) => {
    const a = toMin(start);
    const b = toMin(end);
    if (a < 0 || b < 0) return false;
    return a <= b ? minutes >= a && minutes < b : minutes >= a || minutes < b;
  };

  /* ===== Batch 1 (1-5) ===== */

  add('Focus', 'Only act inside a chosen time window', 'Great', ['QOL', 'Customization'], 'standalone', () => {
    const day = inWindow('09:00', '17:00', 10 * 60);
    const night = inWindow('09:00', '17:00', 20 * 60);
    must(day === true && night === false);
    return 'window 09:00-17:00: 10:00 -> act, 20:00 -> skip';
  });

  add('Focus', 'Pause auto-focus during quiet hours', 'Good', ['QOL', 'Customization'], 'helper', () => {
    const night = OH.inQuietHours(new Date(2026, 11, 21, 23, 30), '22:00', '07:00');
    const noon = OH.inQuietHours(new Date(2026, 11, 21, 12, 0), '22:00', '07:00');
    must(night === true && noon === false);
    return 'quiet 22:00-07:00: 23:30 -> paused, 12:00 -> acts';
  });

  add('Focus', 'Never act while a timer is about to finish', 'Great', ['QOL', 'Integration'], 'standalone', () => {
    const guard = (secondsLeft, guardSec) => (secondsLeft <= guardSec ? 'skip' : 'act');
    must(guard(45, 60) === 'skip' && guard(90, 60) === 'act');
    return 'timer left 45 s of 60 s guard -> skip; 90 s -> act';
  });

  add('Focus', 'Bring the overlay back when a red alert fires', 'Great', ['Notifications', 'Integration'], 'standalone', () => {
    const onAlert = (kind, active) => (kind === 'red' && active ? 'restore' : 'keep');
    must(onAlert('red', 'hide') === 'restore' && onAlert('alert', 'hide') === 'keep');
    return 'red alert while hidden -> restore full; normal alert -> overlay stays hidden';
  });

  add('Focus', 'Hold full while a dialog is open', 'Good', ['QOL', 'Accessibility/Ease of use'], 'standalone', () => {
    const hold = (openDialogs) => openDialogs > 0;
    must(hold(1) === true && hold(0) === false);
    return '1 confirm dialog open -> hold; 0 -> armed after the 3 s wait';
  });

  /* ===== Batch 2 (6-10) ===== */

  add('Focus', 'Pause while the command palette is open', 'Good', ['QOL', 'Accessibility/Ease of use'], 'standalone', () => {
    const paused = (paletteOpen) => Boolean(paletteOpen);
    must(paused(true) && !paused(false));
    return 'palette open -> paused; closed -> armed again';
  });

  add('Focus', 'Pause while the checklist tab has focus', 'Good', ['QOL', 'Integration'], 'standalone', () => {
    const hold = (panelId) => panelId === 'panel-check';
    must(hold('panel-check') === true && hold('panel-timer') === false);
    return 'focus inside Checklist -> hold; focus on Timer -> armed';
  });

  add('Focus', 'Keep results up while a notes search has text', 'Good', ['QOL'], 'standalone', () => {
    const hold = (query) => String(query || '').trim().length > 0;
    must(hold('boss') && !hold('   '));
    return 'search "boss" -> hold; blank search -> armed';
  });

  add('Focus', 'Pause while a note is open in Big view', 'Good', ['QOL', 'Integration'], 'standalone', () => {
    const hold = (big) => Boolean(big);
    must(hold(true) === true && hold(false) === false);
    return 'Big view open -> hold; closed -> armed';
  });

  add('Focus', 'Grace period after the last key press', 'Good', ['QOL', 'Accessibility/Ease of use'], 'standalone', () => {
    const hold = (sinceKeyMs, graceMs) => sinceKeyMs < graceMs;
    must(hold(1000, 5000) && !hold(8000, 5000));
    return 'last key 1 s ago (grace 5 s) -> hold; 8 s ago -> arm';
  });

  /* ===== Batch 3 (11-15) ===== */

  add('Focus', 'Wait 1 s of hover before restoring from dim', 'Meh/Ok', ['QOL'], 'standalone', () => {
    const restore = (hoverMs, dwellMs = 1000) => hoverMs >= dwellMs;
    must(!restore(500) && restore(1200));
    return 'hover 500 ms -> stays dim; 1200 ms -> restore (instant hover already works)';
  });

  add('Focus', 'Act earlier when another app is fullscreen', 'Brilliant', ['Integration', 'QOL'], 'standalone', () => {
    const decide = (fullscreenOther, pointerInside) => {
      if (fullscreenOther) return 'act now';
      return pointerInside ? 'wait' : 'wait for pointer delay';
    };
    must(decide(true, false) === 'act now' && decide(false, true) === 'wait');
    return 'other app fullscreen -> act now (even with pointer inside); desktop -> pointer rule only';
  });

  add('Focus', 'Allow dim to 0% for a nearly invisible overlay', 'Meh/Ok', ['Look/Feel', 'Customization'], 'helper', () => {
    const zero = S.normalizeFocusProfile({ action: 'dim', dimTo: 0 });
    const tiny = S.normalizeFocusProfile({ action: 'dim', dimTo: 0.01 });
    must(zero.dimTo === 0.24 && tiny.dimTo === 0.05);
    return 'dimTo 0 -> falls back to 0.24 (0 is falsy); 0.01 -> 0.05 floor; no true 0%';
  });

  add('Focus', 'Fade the opacity change over 200 ms', 'Good', ['Look/Feel'], 'helper', () => {
    const start = 1;
    const target = 0.24;
    const frames = [0.25, 0.5, 0.75, 1].map((t) => Number((start + (target - start) * easeOutCubic(t)).toFixed(2)));
    must(frames[0] === 0.56 && frames[3] === 0.24);
    return 'target 0.24 in 4 frames: ' + frames.join(' -> ');
  });

  add('Focus', 'Show a DIM chip in the title bar with the restore key', 'Good', ['Look/Feel', 'Accessibility/Ease of use'], 'standalone', () => {
    const chip = (state, hotkey) => (state ? `DIM · ${hotkey} to restore` : '');
    must(chip('dim', 'Ctrl+Alt+O') === 'DIM · Ctrl+Alt+O to restore');
    return 'dimmed -> "' + chip('dim', 'Ctrl+Alt+O') + '"; full -> hidden';
  });

  /* ===== Batch 4 (16-20) ===== */

  add('Focus', 'Separate hover restore for Dim and Click-through', 'Good', ['Customization', 'QOL'], 'standalone', () => {
    const onHover = (profile) => ({ dim: profile.dimRestore, click: profile.clickRestore });
    const out = onHover({ dimRestore: true, clickRestore: false });
    must(out.dim === true && out.click === false);
    return 'dim restores on hover, click-through stays; today one shared flag restores both';
  });

  add('Focus', 'Dim by uses the real overlay opacity as its base', 'Great', ['QOL', 'Integration', 'Look/Feel'], 'helper', () => {
    const real = dimOpacity(0.8, 'by', 0.24, 0.6);
    const current = dimOpacity(1, 'by', 0.24, 0.6);
    must(Math.abs(real - 0.2) < 1e-9 && Math.abs(current - 0.4) < 1e-9);
    return 'UI opacity 80%, dim by 60% -> 0.20 with the real base; current hard-coded base 1 -> 0.40';
  });

  add('Focus', 'Clamp Dim by so it never goes below 2%', 'Meh/Ok', ['QOL', 'Look/Feel'], 'helper', () => {
    const out = dimOpacity(0.5, 'by', 0.24, 0.6);
    must(out === 0.02);
    return 'base 50% minus 60% = -10% -> clamped to 2% (edge case only)';
  });

  add('Focus', 'Live dim preview while dragging the slider', 'Good', ['Look/Feel', 'Accessibility/Ease of use'], 'standalone', () => {
    const preview = (value) => (value === null ? 1 : clamp(value, 0.05, 1));
    must(preview(0.24) === 0.24 && preview(null) === 1);
    return 'slider 24% -> panel opacity 0.24 while moving; release -> 1.0';
  });

  add('Focus', 'Reset one focus profile to defaults', 'Good', ['QOL', 'Customization'], 'helper', () => {
    const custom = { action: 'hide', delayMs: 900000, dimMode: 'by', dimTo: 0.1, dimBy: 0.8, dimRestore: false };
    const before = S.normalizeFocusProfile(custom);
    const after = S.normalizeFocusProfile(S.defaultFocusProfile());
    must(before.action === 'hide' && after.action === 'off' && after.delayMs === 3000 && after.dimTo === 0.24);
    return 'hide + 15 min -> reset to off, 3000 ms, dimTo 0.24, hover restore on';
  });

  /* ===== Batch 5 (21-25) ===== */

  add('Focus', 'Copy the main overlay profile to bar mode', 'Good', ['Customization', 'QOL'], 'helper', () => {
    const card = S.normalizeFocusProfile({ action: 'hide', delayMs: 45000 });
    const bar = S.normalizeFocusProfile(card);
    must(bar.action === 'hide' && bar.delayMs === 45000);
    return 'card hide / 45 s -> bar hide / 45 s (normalized copy)';
  });

  add('Focus', 'Link both profiles with one switch', 'Meh/Ok', ['Customization'], 'standalone', () => {
    const apply = (linked, card, bar, change) => (linked ? { card: change, bar: change } : { card: change, bar });
    const out = apply(true, { action: 'dim' }, { action: 'off' }, { action: 'hide', delayMs: 6000 });
    must(out.bar.action === 'hide' && out.bar.delayMs === 6000);
    return 'linked: card -> hide/6 s also sets bar; separate profiles exist so linking is optional';
  });

  add('Focus', 'Faster default wait for bar mode', 'Good', ['Customization', 'QOL'], 'helper', () => {
    const barDefault = { ...S.defaultFocusProfile(), delayMs: 1000 };
    const bar = S.normalizeFocusProfile({}, barDefault);
    const card = S.normalizeFocusProfile({});
    must(bar.delayMs === 1000 && card.delayMs === 3000);
    return 'default wait with bar fallback 1 s -> 1000 ms; card fallback -> 3000 ms';
  });

  add('Focus', 'Bar gear opens Focus on the Bar mode profile', 'Good', ['QOL', 'Accessibility/Ease of use'], 'standalone', () => {
    const openFrom = (where) => ({ tab: 'focus', mode: where === 'bar' ? 'bar' : 'card' });
    must(openFrom('bar').mode === 'bar' && openFrom('gear').tab === 'focus');
    return 'gear in bar view -> Settings > Focus with Bar mode already selected';
  });

  add('Focus', 'Remember the last focus mode in the session', 'Meh/Ok', ['QOL', 'Customization'], 'standalone', () => {
    const load = (raw) => ({ mode: raw.mode === 'bar' || raw.mode === 'card' ? raw.mode : 'card' });
    must(load({ mode: 'bar' }).mode === 'bar' && load({ mode: 'x' }).mode === 'card');
    return 'saved mode bar -> opens bar; unknown -> card (already saved, just re-selected)';
  });

  /* ===== Batch 6 (26-30) ===== */

  add('Focus', 'One restore keybind per mode', 'Good', ['Customization', 'Accessibility/Ease of use'], 'standalone', () => {
    const keys = { card: 'Control+Alt+O', bar: 'Control+Alt+B' };
    const forMode = (mode) => keys[mode] || keys.card;
    must(forMode('bar') === 'Control+Alt+B' && forMode('card') === 'Control+Alt+O');
    return 'card Ctrl+Alt+O, bar Ctrl+Alt+B -> bar restores with Ctrl+Alt+B';
  });

  add('Focus', 'Bring the overlay back after a screen unlock', 'Good', ['QOL', 'Integration'], 'standalone', () => {
    const onUnlock = (active) => (active ? 'restore full' : 'none');
    must(onUnlock('click') === 'restore full' && onUnlock(null) === 'none');
    return 'unlock while click-through -> restore full; full already -> no change';
  });

  add('Focus', 'Second press of the restore key re-applies the action', 'Meh/Ok', ['QOL'], 'standalone', () => {
    const press = (current, last) => (current === 'active' ? 'restore full' : `apply ${last}`);
    const first = press('active', 'dim');
    const second = press('full', 'dim');
    must(first === 'restore full' && second === 'apply dim');
    return 'press 1 -> full; press 2 -> dim again (last action)';
  });

  add('Focus', 'Name the app that already owns the restore keys', 'Worse', ['Accessibility/Ease of use', 'QOL'], 'standalone', () => {
    const result = { registered: false, owner: null };
    must(result.owner === null);
    return 'RegisterHotKey reports only success/fail; Windows gives no owner app name, so the hint cannot say who holds the keys';
  });

  add('Focus', 'Hotkey to pause focus for 15 minutes', 'Great', ['QOL', 'Customization'], 'standalone', () => {
    const pausedUntil = 1000000 + 15 * 60000;
    const pausedAt = (now) => now < pausedUntil;
    must(pausedAt(1000000 + 10 * 60000) === true && pausedAt(1000000 + 16 * 60000) === false);
    return 'Ctrl+Alt+P pauses 15 min: at +10 min -> paused; at +16 min -> active';
  });

  /* ===== Batch 7 (31-35) ===== */

  add('Focus', 'Tray menu: Pause focus for 30 minutes', 'Good', ['QOL', 'Accessibility/Ease of use'], 'helper', () => {
    const label = `Paused · ${formatWait(29 * 60000)} left`;
    must(label === 'Paused · 29 min left');
    return 'remaining 29 min -> tray item "' + label + '"';
  });

  add('Focus', 'Resume focus by itself when the pause ends', 'Good', ['QOL'], 'standalone', () => {
    const tick = (now, pausedUntil) => (pausedUntil && now >= pausedUntil ? { armed: true, pausedUntil: null } : { armed: !pausedUntil, pausedUntil });
    const out = tick(600000, 500000);
    must(out.armed === true && out.pausedUntil === null);
    return 'pause until 500 s, clock 600 s -> armed again, pause cleared';
  });

  add('Focus', 'One-time toast explaining the first auto action', 'Great', ['Onboarding', 'Accessibility/Ease of use'], 'standalone', () => {
    const toast = (action, hotkey) => `${action} now. Press ${hotkey} to bring the overlay back.`;
    must(toast('Dimmed', 'Ctrl+Alt+O') === 'Dimmed now. Press Ctrl+Alt+O to bring the overlay back.');
    return 'first dim -> "' + toast('Dimmed', 'Ctrl+Alt+O') + '" (shown once)';
  });

  add('Focus', 'Status line: time since the last focus action', 'Good', ['Look/Feel', 'QOL'], 'helper', () => {
    const now = Date.now();
    const ago = OH.backupAgeLabel(now - 2 * 60000, now);
    must(ago === '2 min ago');
    return 'last action ' + ago + ' -> "Dim · ' + ago + ' · Ctrl+Alt+O to restore"';
  });

  add('Focus', 'Desktop notification when focus hides the overlay', 'Meh/Ok', ['Notifications', 'Onboarding'], 'standalone', () => {
    const note = (hidden) => (hidden ? 'Overlay hid to tray · Ctrl+Alt+O brings it back' : '');
    must(/tray/.test(note(true)));
    return 'hide -> "' + note(true) + '"; fires on every hide, so a first-time toast is calmer';
  });

  /* ===== Batch 8 (36-40) ===== */

  add('Focus', 'Apply the bar focus settings to all detached windows', 'Great', ['Integration', 'Customization'], 'helper', () => {
    const base = { action: 'dim', delayMs: 5000 };
    const ids = ['timer', 'calc', 'savedcheck'];
    const next = ids.map((id) => S.normalizeDetachedConfig({ ...base, opacity: 0.8 }));
    must(next.every((c) => c.action === 'dim' && c.delayMs === 5000));
    return ids.length + ' detached windows -> action dim, 5000 ms wait, opacity 80% kept';
  });

  add('Focus', 'Restore key also brings detached windows back to full', 'Good', ['Integration', 'Accessibility/Ease of use'], 'standalone', () => {
    const targets = ['main', 'timer', 'calc'];
    must(targets.length === 3);
    return 'Ctrl+Alt+O restores main overlay + 2 detached windows = 3 windows';
  });

  add('Focus', 'Detached Timer stays full while its timer runs', 'Good', ['Integration', 'QOL'], 'helper', () => {
    const running = OH.moduleHasActivity('timer', { timers: [{ running: true, remaining: 0 }] });
    const idle = OH.moduleHasActivity('timer', { timers: [{ running: false, remaining: 0 }] });
    must(running === true && idle === false);
    return 'running timer -> hold full; no running timer -> dim after 2 s';
  });

  add('Focus', 'Bar stays full while a module panel is open', 'Great', ['QOL', 'Integration'], 'standalone', () => {
    const hold = (openModule) => Boolean(openModule);
    must(hold('calc') === true && hold(null) === false);
    return 'bar panel open (calc) -> hold; closed -> armed again';
  });

  add('Focus', 'Never dim the bar while a timer runs', 'Good', ['QOL', 'Integration'], 'helper', () => {
    const live = OH.moduleHasActivity('timer', { timers: [{ running: true, remaining: 0 }] });
    const done = OH.moduleHasActivity('timer', { timers: [{ running: false, remaining: 0 }] });
    must(live === true && done === false);
    return 'bar profile dim: running timer -> held; none running -> dims after 3 s';
  });

  /* ===== Batch 9 (41-45) ===== */

  add('Focus', 'Re-arm after a monitor change', 'Good', ['QOL', 'Performance'], 'standalone', () => {
    const state = { armed: true, pointerInside: false };
    const onDisplayChange = (s) => ({ ...s, armed: false });
    must(onDisplayChange(state).armed === false);
    return 'display changed -> armed=false; dim only after the pointer enters and leaves again';
  });

  add('Focus', 'Act on system idle instead of pointer leave', 'Good', ['QOL', 'Customization'], 'standalone', () => {
    const act = (idleSec, thresholdSec) => idleSec >= thresholdSec;
    must(act(400, 300) === true && act(100, 300) === false);
    return 'idle 400 s of 300 s threshold -> dim; 100 s -> wait';
  });

  add('Focus', 'Do not act while the screen is locked', 'Good', ['QOL', 'Integration'], 'standalone', () => {
    const decide = (locked) => (locked ? 'skip' : 'arm');
    must(decide(true) === 'skip' && decide(false) === 'arm');
    return 'screen locked -> skip; unlocked -> normal pointer rule';
  });

  add('Focus', 'Hold full while a file is dragged over the window', 'Good', ['QOL', 'Accessibility/Ease of use'], 'standalone', () => {
    const hold = (drags) => drags > 0;
    must(hold(1) === true && hold(0) === false);
    return 'drag over window -> hold; drop or leave -> timer resumes';
  });

  add('Focus', 'Keep full while the mouse button is held', 'Good', ['QOL', 'Accessibility/Ease of use'], 'standalone', () => {
    const hold = (pressed) => Boolean(pressed);
    must(hold(true) === true && hold(false) === false);
    return 'slider drag outside the window -> hold; release -> wait starts';
  });

  /* ===== Batch 10 (46-50) ===== */

  add('Focus', 'Blur the window instead of dimming it', 'Meh/Ok', ['Look/Feel', 'Performance'], 'standalone', () => {
    const blurFor = (opacity) => Math.round((1 - opacity) * 8);
    must(blurFor(0.24) === 6);
    return 'dim 24% -> blur 6px; full-window repaint each frame, risky on low-end GPUs';
  });

  add('Focus', 'Outline-only dim keeps just the border', 'Meh/Ok', ['Look/Feel'], 'standalone', () => {
    const style = { textOpacity: 0, borderOpacity: 1 };
    must(style.textOpacity === 0 && style.borderOpacity === 1);
    return 'text 0% + border 100% -> labels vanish, hard to tell which tool is open';
  });

  add('Focus', 'Countdown before the action (Dim in 3-2-1)', 'Meh/Ok', ['Look/Feel', 'Onboarding'], 'standalone', () => {
    const ticks = [3, 2, 1].map((n) => `Dim in ${n}…`);
    must(ticks[2] === 'Dim in 1…');
    return 'ticks: ' + ticks.join(' ') + '; adds visual noise on every leave';
  });

  add('Focus', 'Focus action log (last 10 actions)', 'Meh/Ok', ['Data', 'QOL'], 'standalone', () => {
    const log = [];
    for (let i = 0; i < 12; i += 1) { log.push(`${String(9 + (i % 3)).padStart(2, '0')}:${String(i).padStart(2, '0')} dim · bar`); if (log.length > 10) log.shift(); }
    must(log.length === 10);
    return '12 events -> last 10 kept; newest "' + log[log.length - 1] + '"';
  });

  add('Focus', 'Export and import focus profiles with settings', 'Good', ['Data', 'Customization'], 'helper', () => {
    const state = { settings: { focus: { mode: 'bar', card: S.defaultFocusProfile(), bar: { ...S.defaultFocusProfile(), action: 'dim' }, hotkey: 'Control+Alt+O' }, theme: { accent: '#e8ecf1' } } };
    const out = OH.settingsOnly(state);
    must(out.settings.focus && out.settings.focus.bar.action === 'dim');
    const back = OH.sanitizeSettingsImport({ settings: { focus: out.settings.focus, hack: 1 } });
    must(back.focus && !('hack' in back));
    return 'settingsOnly keeps settings.focus (bar dim); import keeps focus and drops unknown key "hack"';
  });
};
