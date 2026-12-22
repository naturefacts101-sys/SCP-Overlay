'use strict';

let fullscreenStartupQuiet = false;

/* ---------- Tabs ---------- */

function isSettingsTab(tab) {
  return SETTINGS_TABS.includes(tab) || tab === 'hub';
}

function setTab(tab) {
  const name = TAB_ALIASES[tab] || tab;
  state.tab = TABS.includes(name) ? name : 'timer';
  const inSettings = isSettingsTab(state.tab);
  if (TOOL_TABS.includes(state.tab)) lastToolTab = state.tab;

  $('toolTabs').hidden = inSettings;
  $('settingsBar').hidden = !inSettings;
  $('settingsName').textContent = SECTION_TITLES[state.tab] || 'Settings';
  if (settings.bar.enabled && settings.bar.collapsed && settings.bar.open) {
    settings.bar.open = TOOL_TABS.includes(state.tab) ? state.tab : 'settings';
  }

  document.querySelectorAll('.tab').forEach((btn) => {
    const on = btn.dataset.tab === state.tab;
    btn.classList.toggle('active', on);
    btn.setAttribute('aria-selected', String(on));
  });
  document.querySelectorAll('.panel').forEach((panel) => {
    panel.hidden = panel.id !== `panel-${state.tab}`;
  });
  if (state.tab === 'savedcheck') renderSavedCheck();
  if (state.tab === 'backups' && typeof onBackupsTab === 'function') onBackupsTab();
  if (state.tab === 'stats' && typeof renderStats === 'function') renderStats();
  if (state.tab === 'study' && window.OverlayOverhaulUI && typeof window.OverlayOverhaulUI.renderStudy === 'function') window.OverlayOverhaulUI.renderStudy();
  if (state.tab !== 'notes' && typeof notesUi !== 'undefined' && notesUi.big) closeNotesBig();
  if (state.tab === 'notes' && typeof renderNotes === 'function') renderNotes();
  renderBar();
  save();
}

function openSettings() {
  if (settings.bar.enabled && barView() === 'bar') {
    settings.bar.open = 'settings';
  }
  setTab('hub');
  applyBarView();
}

function settingsBack() {
  if (state.tab === 'hub') setTab(lastToolTab || 'timer');
  else setTab('hub');
}

/* ---------- Settings helpers (UI reset, slider undo, tab shortcuts) ---------- */

const UI_SECTION_DEFAULTS = { scale: 1, opacity: 1, motion: true, followSystemMotion: true, hideAnim: 'suck', startFullscreen: false, highContrast: false, drawnIcons: true };
const sliderUndoState = new Map();

function resetSliderUndo(input) {
  const entry = input ? sliderUndoState.get(input) : null;
  if (!entry) return;
  entry.undo = window.OverlayOverhaul && typeof OverlayOverhaul.createSliderUndo === 'function' ? OverlayOverhaul.createSliderUndo(input.value) : null;
  entry.chip.hidden = true;
}

function initSliderUndo() {
  document.querySelectorAll('.range-row input[type="range"]').forEach((input) => {
    if (input.dataset.ovUndoBound === '1') return;
    const row = input.closest('.range-row');
    if (!row || !window.OverlayOverhaul || typeof OverlayOverhaul.createSliderUndo !== 'function') return;
    input.dataset.ovUndoBound = '1';
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'ov-undo-chip';
    chip.textContent = 'Undo';
    chip.title = 'Undo this slider change';
    chip.setAttribute('aria-label', 'Undo slider change');
    chip.hidden = true;
    row.append(chip);
    const entry = { undo: OverlayOverhaul.createSliderUndo(input.value), chip };
    sliderUndoState.set(input, entry);
    input.addEventListener('change', () => {
      entry.undo.set(input.value);
      chip.hidden = !entry.undo.canUndo();
    });
    chip.addEventListener('click', () => {
      if (!entry.undo.canUndo()) {
        chip.hidden = true;
        return;
      }
      const prev = entry.undo.undo();
      input.value = prev;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      chip.hidden = !entry.undo.canUndo();
    });
  });
}

function resetUiSection() {
  settings.ui = Object.assign({}, UI_SECTION_DEFAULTS);
  save();
  applyTheme();
  Array.from(sliderUndoState.keys()).forEach((input) => resetSliderUndo(input));
  if (window.OverlayOverhaulUI && typeof window.OverlayOverhaulUI.refreshIconSetting === 'function') window.OverlayOverhaulUI.refreshIconSetting();
  renderSettings();
  if (typeof syncModules === 'function') syncModules(true);
  if (window.OverlayOverhaulUI && typeof window.OverlayOverhaulUI.toast === 'function') window.OverlayOverhaulUI.toast('UI reset to defaults.', '');
}

function initTabShortcuts() {
  document.querySelectorAll('#toolTabs .tab').forEach((btn) => {
    const index = TOOL_TABS.indexOf(btn.dataset.tab);
    if (index < 0 || index > 9) return;
    const key = index === 9 ? '0' : String(index + 1);
    const label = SECTION_TITLES[btn.dataset.tab] || btn.textContent.replace(/\s+/g, ' ').trim();
    btn.title = `${label} (Alt+${key})`;
  });
  if (document.body.dataset.ovTabKeys === '1') return;
  document.body.dataset.ovTabKeys = '1';
  document.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || !event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (typeof captureTarget !== 'undefined' && captureTarget) return;
    if (typeof activeModal !== 'undefined' && activeModal) return;
    if (event.code === 'KeyB' || String(event.key).toLowerCase() === 'b') {
      if (event.repeat) return;
      event.preventDefault();
      if (typeof setBarEnabled !== 'function') return;
      const next = !settings.bar.enabled;
      setBarEnabled(next);
      if (window.OverlayOverhaulUI && typeof OverlayOverhaulUI.toast === 'function') {
        OverlayOverhaulUI.toast(next ? 'Bar mode on. Alt+B turns it off.' : 'Bar mode off.', '');
      }
      return;
    }
    if (!/^[0-9]$/.test(event.key)) return;
    const index = event.key === '0' ? 9 : Number(event.key) - 1;
    const tab = TOOL_TABS[index];
    if (!tab) return;
    event.preventDefault();
    setTab(tab);
  });
}

function initSettingsExtras() {
  const reset = $('uiSectionReset');
  if (reset && reset.dataset.ovBound !== '1') {
    reset.dataset.ovBound = '1';
    reset.addEventListener('click', resetUiSection);
  }
  initSliderUndo();
  initTabShortcuts();
  initMyThemes();
  renderMyThemes();
}

window.resetSliderUndo = resetSliderUndo;

/* ---------- Focus (auto hide / dim / click-through) ---------- */

function loadFocusSettings(raw) {
  if (!raw || typeof raw !== 'object') return;
  const legacy = {
    action: raw.action,
    delayMs: raw.delayMs,
    dimMode: raw.dimMode,
    dimTo: raw.dimTo,
    dimBy: raw.dimBy,
    dimRestore: raw.dimRestore,
  };
  const hasLegacy = ['action', 'delayMs', 'dimMode', 'dimTo', 'dimBy', 'dimRestore'].some((key) => key in raw);
  settings.focus.card = normalizeFocusProfile(raw.card || (hasLegacy ? legacy : null));
  settings.focus.bar = normalizeFocusProfile(raw.bar || (hasLegacy ? legacy : null));
  if (raw.mode === 'bar' || raw.mode === 'card') settings.focus.mode = raw.mode;
  if (typeof raw.hotkey === 'string' && raw.hotkey) settings.focus.hotkey = raw.hotkey;
}

function focusProfile() {
  return settings.focus[settings.focus.mode === 'bar' ? 'bar' : 'card'];
}

function formatWait(ms) {
  const seconds = Math.max(0.5, Number(ms) / 1000);
  if (seconds < 60) return `${Math.round(seconds * 10) / 10} s`;
  if (seconds < 3600) return `${Math.round(seconds / 60)} min`;
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.round((seconds % 3600) / 60);
  return minutes ? `${hours} h ${minutes} min` : `${hours} h`;
}

function autoStatusText() {
  if (!OVERLAY || !OVERLAY.setAuto) return 'This works in the desktop app only.';
  const profile = focusProfile();
  const where = settings.focus.mode === 'bar' ? 'Bar mode' : 'Main overlay';
  if (profile.action === 'off') return `${where}: off. The window stays as it is.`;
  const label = AUTO_LABELS[profile.action] || 'Action';
  if (autoRuntime && autoRuntime.active) return `${label} now. Press ${settings.focus.hotkey} to bring it back.`;
  return `${where}: waits ${formatWait(profile.delayMs)} after the pointer leaves, then: ${label}.`;
}

function applyAutoRuntime(info) {
  if (!info || typeof info !== 'object') return;
  autoRuntime = info;
  if (document.getElementById('autoStatus')) renderFocus();
}

function renderFocus() {
  const profile = focusProfile();
  document.querySelectorAll('#focusMode button').forEach((btn) => {
    btn.classList.toggle('on', btn.dataset.focus === settings.focus.mode);
  });
  document.querySelectorAll('#autoAction button').forEach((btn) => {
    btn.classList.toggle('on', btn.dataset.action === profile.action);
  });
  if (document.activeElement !== $('autoDelay')) $('autoDelay').value = String(clamp(Math.round(profile.delayMs / 1000), 1, 60));
  $('autoDelayVal').textContent = formatWait(profile.delayMs);
  if ($('autoDelayExact') && document.activeElement !== $('autoDelayExact')) $('autoDelayExact').value = String(Math.round(profile.delayMs / 100) / 10);
  document.querySelectorAll('#dimMode button').forEach((btn) => {
    btn.classList.toggle('on', btn.dataset.dim === profile.dimMode);
  });
  if ($('dimTo') && document.activeElement !== $('dimTo')) $('dimTo').value = String(Math.round(profile.dimTo * 100));
  if ($('dimToVal')) $('dimToVal').textContent = `${Math.round(profile.dimTo * 100)}%`;
  if ($('dimBy') && document.activeElement !== $('dimBy')) $('dimBy').value = String(Math.round(profile.dimBy * 100));
  if ($('dimByVal')) $('dimByVal').textContent = `${Math.round(profile.dimBy * 100)}%`;
  if ($('dimRestoreToggle')) setSwitch($('dimRestoreToggle'), profile.dimRestore);
  if ($('fullscreenActToggle')) setSwitch($('fullscreenActToggle'), profile.fullscreenAct !== false);
  renderHotkeyButton('focus');
  $('autoStatus').textContent = autoStatusText();
  $('autoStatus').classList.remove('bad');
  $('autoStatus').classList.toggle('live', Boolean(autoRuntime && autoRuntime.active));
  if (captureTarget !== 'focus' && !$('focusHotkeyStatus').classList.contains('bad')) {
    $('focusHotkeyStatus').textContent = OVERLAY
      ? 'Brings the overlay back to full and lets you click it.'
      : 'Keybinds work in the desktop app only.';
  }
}

function pushAutoConfig(immediate) {
  clearTimeout(autoPushTimer);
  autoPushTimer = setTimeout(async () => {
    if (!OVERLAY || !OVERLAY.setAuto) return;
    try {
      applyAutoRuntime(
        await OVERLAY.setAuto({
          card: { ...settings.focus.card },
          bar: { ...settings.focus.bar },
          baseOpacity: 1,
        })
      );
    } catch (err) {
      /* the auto action is optional */
    }
  }, immediate ? 0 : 220);
}

const autoPauseReasons = new Set();

/* Typing and keybind capture both hold the pause. The last one out resumes. */
function pauseAuto(on, reason = 'manual') {
  if (on) autoPauseReasons.add(reason);
  else autoPauseReasons.delete(reason);
  const paused = autoPauseReasons.size > 0;
  if (!OVERLAY || !OVERLAY.setAutoPause) return;
  if (autoPauseSent === paused) return;
  autoPauseSent = paused;
  OVERLAY.setAutoPause(paused);
}

/* ---------- Settings ---------- */

function setSwitch(el, on) {
  el.classList.toggle('on', on);
  el.setAttribute('aria-pressed', String(on));
}

function renderThemePresets() {
  const host = $('themePresets');
  if (!host) return;
  host.innerHTML = '';
  THEME_PRESETS.forEach((preset) => {
    const on =
      settings.theme.accent.toLowerCase() === preset.accent &&
      settings.theme.background.toLowerCase() === preset.background &&
      settings.theme.text.toLowerCase() === preset.text;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `theme-preset${on ? ' on' : ''}`;
    btn.title = `Use the ${preset.name} colors`;
    btn.setAttribute('aria-pressed', String(on));
    const dot = document.createElement('span');
    dot.className = 'theme-dot';
    dot.style.background = preset.accent;
    dot.style.boxShadow = `inset 0 0 0 3px ${preset.background}`;
    const name = document.createElement('span');
    name.textContent = preset.name;
    btn.append(dot, name);
    btn.addEventListener('click', () => {
      settings.theme = { accent: preset.accent, background: preset.background, text: preset.text };
      applyTheme();
      save();
      renderSettings();
      syncModules(true);
    });
    host.append(btn);
  });
}

/* ---------- My themes ---------- */

const MY_THEMES_KEY = 'overlay_my_themes_v1';

function normalizeMyThemeList(list) {
  return typeof OverlayOverhaul !== 'undefined' && typeof OverlayOverhaul.normalizeMyThemes === 'function'
    ? OverlayOverhaul.normalizeMyThemes(list)
    : [];
}

/* My themes live in state.settings so backups, export and section restore keep them. */
function readMyThemes() {
  return normalizeMyThemeList(settings.myThemes);
}

function writeMyThemes(list) {
  settings.myThemes = normalizeMyThemeList(list);
  save();
}

/* One-time move of themes saved in the old browser key before 2.23. */
function migrateMyThemes() {
  let old = [];
  try {
    old = normalizeMyThemeList(JSON.parse(localStorage.getItem(MY_THEMES_KEY) || '[]'));
  } catch (err) {
    old = [];
  }
  if (old.length && !readMyThemes().length) {
    settings.myThemes = old;
    save();
  }
  try {
    localStorage.removeItem(MY_THEMES_KEY);
  } catch (err) {
    /* storage may be blocked */
  }
}

function setMyThemeStatus(text) {
  const el = $('myThemeStatus');
  if (el) el.textContent = text;
}

function applyMyTheme(theme) {
  if (!theme) return;
  settings.theme = { accent: theme.accent, background: theme.background, text: theme.text };
  applyTheme();
  save();
  renderSettings();
  if (typeof syncModules === 'function') syncModules(true);
  setMyThemeStatus(`Applied "${theme.name}".`);
}

function renderMyThemes() {
  const host = $('myThemeList');
  if (!host) return;
  const list = readMyThemes();
  host.innerHTML = '';
  if (!list.length) {
    const empty = document.createElement('p');
    empty.className = 'setting-hint ov-my-theme-empty';
    empty.textContent = 'No saved themes yet.';
    host.append(empty);
    return;
  }
  list.forEach((theme) => {
    const wrap = document.createElement('span');
    wrap.className = 'ov-my-theme';
    const on =
      settings.theme.accent.toLowerCase() === theme.accent &&
      settings.theme.background.toLowerCase() === theme.background &&
      settings.theme.text.toLowerCase() === theme.text;
    const apply = document.createElement('button');
    apply.type = 'button';
    apply.className = `theme-preset${on ? ' on' : ''}`;
    apply.title = `Use the ${theme.name} colors`;
    apply.setAttribute('aria-pressed', String(on));
    const dot = document.createElement('span');
    dot.className = 'theme-dot';
    dot.style.background = theme.accent;
    dot.style.boxShadow = `inset 0 0 0 3px ${theme.background}`;
    const name = document.createElement('span');
    name.textContent = theme.name;
    apply.append(dot, name);
    apply.addEventListener('click', () => applyMyTheme(theme));
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'icon-btn tiny ov-my-theme-del';
    del.textContent = '×';
    del.title = `Delete theme "${theme.name}"`;
    del.setAttribute('aria-label', `Delete theme ${theme.name}`);
    del.addEventListener('click', () => {
      const next = typeof OverlayOverhaul !== 'undefined' && typeof OverlayOverhaul.removeMyTheme === 'function'
        ? OverlayOverhaul.removeMyTheme(readMyThemes(), theme.id)
        : readMyThemes().filter((item) => item.id !== theme.id);
      writeMyThemes(next);
      renderMyThemes();
      setMyThemeStatus(`Deleted "${theme.name}".`);
    });
    wrap.append(apply, del);
    host.append(wrap);
  });
}

function initMyThemes() {
  migrateMyThemes();
  const saveBtn = $('myThemeSave');
  if (!saveBtn || saveBtn.dataset.ovBound === '1') return;
  saveBtn.dataset.ovBound = '1';
  saveBtn.addEventListener('click', () => {
    const nameInput = $('myThemeName');
    const before = readMyThemes();
    const next = typeof OverlayOverhaul !== 'undefined' && typeof OverlayOverhaul.addMyTheme === 'function'
      ? OverlayOverhaul.addMyTheme(before, settings.theme, nameInput ? nameInput.value : '')
      : before;
    const max = typeof OverlayOverhaul !== 'undefined' && OverlayOverhaul.MY_THEME_MAX ? OverlayOverhaul.MY_THEME_MAX : 8;
    if (!next.length || (next.length === before.length && before.length < max)) {
      setMyThemeStatus('Could not save that theme.');
      return;
    }
    const saved = next[next.length - 1];
    writeMyThemes(next);
    renderMyThemes();
    if (nameInput) nameInput.value = '';
    setMyThemeStatus(`Saved "${saved.name}".`);
  });
  const nameInput = $('myThemeName');
  if (nameInput) {
    nameInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        saveBtn.click();
      }
    });
  }
}

function renderSettings() {
  if (document.activeElement !== $('colorAccent')) $('colorAccent').value = settings.theme.accent;
  if (document.activeElement !== $('colorBackground')) $('colorBackground').value = settings.theme.background;
  if (document.activeElement !== $('colorText')) $('colorText').value = settings.theme.text;
  renderThemePresets();
  renderMyThemes();

  setSwitch($('popupToggle'), settings.alerts.popup);
  setSwitch($('fadeTimerToggle'), settings.alerts.timer.enabled);
  setSwitch($('fadeAlarmToggle'), settings.alerts.alarm.enabled);
  if (document.activeElement !== $('fadeTimerLead')) $('fadeTimerLead').value = settings.alerts.timer.leadSeconds;
  if (document.activeElement !== $('fadeAlarmLead')) $('fadeAlarmLead').value = settings.alerts.alarm.leadSeconds;

  if (document.activeElement !== $('fontScale')) $('fontScale').value = String(Math.round(settings.ui.scale * 100));
  $('fontScaleVal').textContent = `${Math.round(settings.ui.scale * 100)}%`;
  setSwitch($('motionToggle'), settings.ui.motion);
  if ($('followMotionToggle')) setSwitch($('followMotionToggle'), settings.ui.followSystemMotion !== false);
  if ($('motionSystemHint')) {
    const os = typeof prefersReducedMotion === 'function' ? prefersReducedMotion() : false;
    const on = settings.ui.followSystemMotion !== false;
    $('motionSystemHint').textContent = on && os
      ? 'Your system asks for less motion, so bar and hide animations are off now.'
      : on
      ? 'Bar and hide animations turn off when your system asks for less motion.'
      : 'Your own Animate the bar setting decides. The system setting is ignored.';
  }
  if ($('startFsToggle')) setSwitch($('startFsToggle'), settings.ui.startFullscreen === true);
  if ($('hideAnim')) $('hideAnim').value = settings.ui.hideAnim;
  if (document.activeElement !== $('uiOpacity')) $('uiOpacity').value = Math.round(settings.ui.opacity * 100);
  $('uiOpacityVal').textContent = `${Math.round(settings.ui.opacity * 100)}%`;

  renderUrgencySelects();
  $('urgencyTimer').value = settings.urgency.timer;
  $('urgencyAlarm').value = settings.urgency.alarm;
  $('urgencyReminder').value = settings.urgency.reminder;
  if ($('timerUrgency')) $('timerUrgency').value = timer.urgency;
  if ($('timerSound')) $('timerSound').value = timer.sound;

  setSwitch($('barModeToggle'), settings.bar.enabled);
  renderBarEditor();
  renderBar();

  if (document.activeElement !== $('alertSeconds')) $('alertSeconds').value = settings.sounds.alertSeconds;
  setSwitch($('hoverSounds'), settings.sounds.hover);
  setSwitch($('clickSounds'), settings.sounds.click);
  renderSoundSelects();
  renderCustomSounds();
  /* The new-alarm and new-reminder picks are filled once, so a settings
     redraw does not overwrite what the user picked in those forms. */
  if (!newItemSelectsReady) {
    if ($('alarmUrgency')) $('alarmUrgency').value = settings.newItem.alarmUrgency;
    if ($('alarmSound')) $('alarmSound').value = settings.newItem.alarmSound;
    if ($('reminderUrgency')) $('reminderUrgency').value = settings.newItem.reminderUrgency;
    if ($('reminderSound')) $('reminderSound').value = settings.newItem.reminderSound;
    newItemSelectsReady = true;
  }

  if (document.activeElement !== $('awayHours')) $('awayHours').value = settings.awayHours;
  renderIdleStatus();

  $('swOnStart').value = settings.stopwatch.onStart;
  if ($('quietToggle')) setSwitch($('quietToggle'), settings.alerts.quiet.enabled);
  if ($('quietStart') && document.activeElement !== $('quietStart')) $('quietStart').value = settings.alerts.quiet.start;
  if ($('quietEnd') && document.activeElement !== $('quietEnd')) $('quietEnd').value = settings.alerts.quiet.end;
  if ($('quietStatus')) $('quietStatus').textContent = quietStatusText();
  if (window.OverlayOverhaulUI && typeof window.OverlayOverhaulUI.refreshQuietChip === 'function') window.OverlayOverhaulUI.refreshQuietChip();
  if ($('timerRepeat')) $('timerRepeat').value = String(timer.repeats || 1);
  if ($('quickMinutes') && document.activeElement !== $('quickMinutes')) $('quickMinutes').value = String(settings.quick.minutes);
  if ($('backupKeep') && document.activeElement !== $('backupKeep')) $('backupKeep').value = String(settings.backups.keep);
  renderHotkeyButton('stopwatch');
  renderHotkeyButton('quick');
  renderFocus();
  if (!OVERLAY) {
    $('hotkeyStatus').textContent = 'Keybinds work in the desktop app only.';
    $('hotkeyStatus').classList.remove('bad');
  }
}

function quietStatusText() {
  const quiet = settings.alerts.quiet;
  if (!quiet.enabled) return 'Off. Alerts play at full volume at any hour.';
  if (inQuietHours()) return `Active now (${quiet.start}–${quiet.end}). Alerts stay silent and show in the app.`;
  return `From ${quiet.start} to ${quiet.end}. Alerts stay silent and show in the app.`;
}

function hotkeyUi(target = 'stopwatch') {
  if (target === 'focus') return { btn: $('focusHotkeyBtn'), status: $('focusHotkeyStatus') };
  if (target === 'quick') return { btn: $('quickHotkeyBtn'), status: $('quickHotkeyStatus') };
  return { btn: $('hotkeyBtn'), status: $('hotkeyStatus') };
}

function hotkeyHolder(target = 'stopwatch') {
  if (target === 'focus') return settings.focus;
  if (target === 'quick') return settings.quick;
  return settings.stopwatch;
}

function renderHotkeyButton(target = 'stopwatch') {
  const { btn } = hotkeyUi(target);
  if (!btn) return;
  const accel = hotkeyHolder(target).hotkey;
  if (captureTarget === target) {
    btn.textContent = 'Press keys…';
    btn.classList.add('capturing');
    return;
  }
  btn.textContent = accel || 'Not set';
  btn.classList.remove('capturing');
}

function toAccelerator(event) {
  const mods = [];
  if (event.ctrlKey) mods.push('Control');
  if (event.altKey) mods.push('Alt');
  if (event.shiftKey) mods.push('Shift');
  if (event.metaKey) mods.push('Super');

  const key = event.key;
  if (['Control', 'Alt', 'Shift', 'Meta', 'CapsLock', 'Dead'].includes(key)) return null;

  let name = null;
  if (/^[a-z]$/i.test(key)) name = key.toUpperCase();
  else if (/^[0-9]$/.test(key)) name = key;
  else if (/^F\d{1,2}$/.test(key)) name = key;
  else if (key === ' ') name = 'Space';
  else if (['Enter', 'Tab', 'Escape', 'Home', 'End', 'PageUp', 'PageDown', 'Insert', 'Delete'].includes(key)) name = key;
  else if (key === 'ArrowUp') name = 'Up';
  else if (key === 'ArrowDown') name = 'Down';
  else if (key === 'ArrowLeft') name = 'Left';
  else if (key === 'ArrowRight') name = 'Right';
  else return null;

  if (!mods.length) return null;
  return mods.concat(name).join('+');
}

function startHotkeyCapture(target = 'stopwatch') {
  captureTarget = target === 'focus' ? 'focus' : target === 'quick' ? 'quick' : 'stopwatch';
  pauseAuto(true);
  const { btn, status } = hotkeyUi(captureTarget);
  btn.textContent = 'Press keys…';
  btn.classList.add('capturing');
  status.textContent = 'Press Ctrl, Alt or Shift plus a key. Esc cancels.';
  status.classList.remove('bad');
}

async function applyHotkey(accel, target = 'stopwatch', announce = true) {
  const focus = target === 'focus';
  const holder = hotkeyHolder(target);
  const { status } = hotkeyUi(target);
  const previous = holder.hotkey;
  holder.hotkey = accel;
  save();
  renderHotkeyButton(target);
  if (!OVERLAY) {
    if (announce) status.textContent = 'Saved. Keybinds work in the desktop app only.';
    return;
  }
  const setter = focus ? OVERLAY.setFocusHotkey : target === 'quick' ? OVERLAY.setQuickHotkey : OVERLAY.setHotkey;
  if (!setter) return;
  try {
    const ok = await setter(accel);
    if (!ok) {
      holder.hotkey = previous;
      save();
      renderHotkeyButton(target);
      status.textContent = `That keybind is already used. Kept ${previous}.`;
      status.classList.add('bad');
      return;
    }
    status.textContent = 'Keybind is active.';
    status.classList.remove('bad');
  } catch (err) {
    holder.hotkey = previous;
    save();
    renderHotkeyButton(target);
    status.textContent = 'Could not set this keybind.';
    status.classList.add('bad');
  }
}

/* ---------- Detached module windows ---------- */

/* Each detached window gets only the data it shows. When no module is
   detached, nothing is built or sent. */
function moduleEntry(id, theme, now) {
  const config = settings.bar.detached[id] || null;
  if (id === 'timer') {
    return {
      theme,
      config,
      timers: state.timers.map((item) => ({
        id: item.id,
        left: timerLeft(item, now),
        duration: item.duration,
        running: item.running,
        note: item.note,
        urgency: alertUrgency('alert', item),
      })),
    };
  }
  if (id === 'alarm') {
    return {
      theme,
      config,
      alarms: state.alarms.map((alarm) => ({
        id: alarm.id,
        label: alarm.label || 'Alarm',
        pretty: prettyTime(alarm.time),
        enabled: alarm.enabled,
        note: alarm.note || '',
      })),
    };
  }
  if (id === 'stopwatch') {
    return { theme, config, elapsed: swElapsed(now), running: sw.running, laps: sw.laps.length, ready: sw.elapsed > 0 };
  }
  if (id === 'reminders') {
    return {
      theme,
      config,
      reminders: state.reminders.slice(0, 12).map((reminder) => ({
        id: reminder.id,
        text: reminder.text,
        done: reminder.done,
        due: reminder.nextDue ? dueLabel(new Date(reminder.nextDue)) : 'No due time',
        overdue: Boolean(!reminder.done && reminder.nextDue && new Date(reminder.nextDue).getTime() < now),
      })),
    };
  }
  if (id === 'calc') return { theme, config, state: state.calc };
  if (id === 'check' || id === 'savedcheck') return { theme, config, state: state.check };
  return null;
}

function syncModules(force = false) {
  if (!OVERLAY || !OVERLAY.moduleSync) return;
  const ids = detachedIds().filter((id) => MODULES.some((module) => module.id === id));
  if (!ids.length) return;
  const now = performance.now();
  if (!force && now - moduleSyncAt < 250) return;
  moduleSyncAt = now;
  const theme = {
    accent: settings.theme.accent,
    bg: settings.theme.background,
    text: settings.theme.text,
    scale: settings.ui.scale,
  };
  const stamp = Date.now();
  const payload = {};
  ids.forEach((id) => {
    const entry = moduleEntry(id, theme, stamp);
    if (entry) payload[id] = entry;
  });
  try {
    OVERLAY.moduleSync(payload);
  } catch (err) {
    /* detached windows are optional */
  }
}

function handleModuleAction(info) {
  if (!info || typeof info !== 'object') return;
  const id = info.id;
  if (info.action === 'reattach' && isDetached(info.module)) {
    reattachModule(info.module);
    return;
  }
  if (info.action === 'config' && isDetached(info.module)) {
    const cfg = settings.bar.detached[info.module];
    const next = info.config && typeof info.config === 'object' ? info.config : {};
    if ('opacity' in next) cfg.opacity = clamp(Number(next.opacity) || 1, 0.3, 1);
    if ('action' in next) cfg.action = DETACHED_ACTIONS.includes(next.action) ? next.action : 'off';
    if ('delayMs' in next) cfg.delayMs = clamp(Number(next.delayMs) || 2000, 500, 3600000);
    if ('dimMode' in next) cfg.dimMode = DIM_MODES.includes(next.dimMode) ? next.dimMode : 'to';
    if ('dimTo' in next) cfg.dimTo = clamp(Number(next.dimTo) || 0.3, 0.05, 1);
    if ('dimBy' in next) cfg.dimBy = clamp(Number(next.dimBy) || 0.5, 0.05, 0.95);
    save();
    pushModuleConfig(info.module);
    renderDetachedSettings();
    return;
  }
  if (info.module === 'timer') {
    if (info.action === 'toggle') toggleTimerItem(id);
    else if (info.action === 'reset') resetTimerItem(id);
    else if (info.action === 'delete') deleteTimerItem(id);
    else if (info.action === 'clear') clearFinishedTimers();
    else if (info.action === 'add5') extendTimerItem(id, 5);
    else if (info.action === 'add1') extendTimerItem(id, 1);
    else if (info.action === 'add') addTimerFromModule(Number(info.duration));
  } else if (info.module === 'stopwatch') {
    if (info.action === 'toggle') toggleStopwatch();
    else if (info.action === 'lap') lapStopwatch();
    else if (info.action === 'reset') resetStopwatch();
  } else if (info.module === 'alarm') {
    if (info.action === 'add') addAlarmFromModule(info.time);
    const alarm = state.alarms.find((item) => item.id === id);
    if (alarm && info.action === 'toggle') {
      alarm.enabled = !alarm.enabled;
      if (!alarm.enabled) cancelFade('alarm', alarm.id);
      save();
      renderAlarms();
    }
  } else if (info.module === 'reminders') {
    const reminder = state.reminders.find((item) => item.id === id);
    if (reminder && info.action === 'toggle') {
      reminder.done = !reminder.done;
      reminder.notified = reminder.done;
      if (reminder.done) bumpStat('remindersDone');
      save();
      renderReminders();
    }
  } else if (info.module === 'calc') {
    const result = Tools.calcAction(state.calc, info);
    if (result.ok) {
      save();
      renderCalc();
    }
  } else if (info.module === 'check') {
    const result = Tools.checkAction(state.check, info);
    if (result.ok) {
      save();
      renderChecklist();
    }
  } else if (info.module === 'savedcheck') {
    const result = Tools.checkAction(state.check, info);
    if (result.ok) {
      save();
      renderSavedCheck(true);
      renderChecklist();
    }
  }
  syncModules(true);
}

function renderCalc() {
  const host = $('calcBody');
  if (!host) return;
  Tools.renderCalc(host, state.calc, {
    action: (action) => {
      const result = Tools.calcAction(state.calc, action);
      if (result.ok) save();
      return result;
    },
    rerender: () => {
      renderCalc();
      syncModules(true);
    },
    toList: (plan) => {
      const result = Tools.planToList(state.check, plan);
      if (result.ok) {
        save();
        renderChecklist();
        syncModules(true);
      }
      return result;
    },
  });
}

function renderChecklist() {
  const host = $('checkBody');
  if (!host) return;
  Tools.renderChecklist(host, state.check, {
    action: (action) => {
      const result = Tools.checkAction(state.check, action);
      if (result.ok) save();
      return result;
    },
    rerender: () => {
      renderChecklist();
      syncModules(true);
    },
    openSaved: (id) => {
      Tools.checkAction(state.check, { action: 'clean-open', id });
      save();
      setTab('savedcheck');
      renderSavedCheck(true);
      syncModules(true);
    },
  });
}

function renderSavedCheck() {
  const host = $('savedCheckBody');
  if (!host || !Tools.renderSavedCheck) return;
  const query = String(filters.savedcheck || '').trim().toLowerCase();
  const view = query
    ? { ...state.check, saved: state.check.saved.filter((list) => savedListSearch(list).toLowerCase().includes(query)) }
    : state.check;
  Tools.renderSavedCheck(host, view, {
    action: (action) => {
      const result = Tools.checkAction(state.check, action);
      if (result.ok) save();
      return result;
    },
    rerender: () => {
      renderSavedCheck();
      syncModules(true);
    },
  });
  if (!host.querySelector('.chk-wrap') && query) {
    host.insertAdjacentHTML('beforeend', '<p class="empty">No saved lists match your search.</p>');
  }
}

/* ---------- Hide animation and close menu ---------- */

function playHideAnimation(done) {
  const app = document.querySelector('.app');
  const style = HIDE_ANIMS.includes(settings.ui.hideAnim) ? settings.ui.hideAnim : 'suck';
  const motion = typeof motionEnabled === 'function' ? motionEnabled() : settings.ui.motion !== false;
  if (!app || style === 'none' || !motion) {
    done();
    return;
  }
  clearTimeout(hideAnimTimer);
  app.classList.remove('hiding-suck', 'hiding-fade', 'hiding-shrink');
  void app.offsetWidth;
  app.classList.add(`hiding-${style}`);
  hideAnimTimer = setTimeout(() => {
    app.classList.remove(`hiding-${style}`);
    done();
  }, style === 'suck' ? 760 : 360);
}

function initCloseMenu() {
  const button = $('closeBtn');
  const menu = $('closeMenu');
  if (!button || !menu) return;

  const closeMenu = () => {
    menu.hidden = true;
    button.setAttribute('aria-expanded', 'false');
  };

  button.addEventListener('click', (event) => {
    event.stopPropagation();
    menu.hidden = !menu.hidden;
    button.setAttribute('aria-expanded', String(!menu.hidden));
  });
  menu.querySelector('[data-close="background"]').addEventListener('click', () => {
    closeMenu();
    if (OVERLAY && OVERLAY.hide) OVERLAY.hide();
  });
  menu.querySelector('[data-close="quit"]').addEventListener('click', () => {
    closeMenu();
    if (OVERLAY && OVERLAY.quit) OVERLAY.quit();
  });
  document.addEventListener(
    'pointerdown',
    (event) => {
      if (menu.hidden) return;
      if (menu.contains(event.target) || button.contains(event.target)) return;
      closeMenu();
    },
    true
  );
}

/* ---------- Window controls ---------- */

function setBadge(info) {
  const badge = $('displayBadge');
  if (!info) {
    badge.textContent = '1';
    badge.title = 'Monitor';
    return;
  }
  badge.textContent = info.count > 1 ? `${info.index + 1}/${info.count}` : '1';
  badge.title = info.count > 1 ? `Monitor ${info.index + 1} of ${info.count}` : 'The only monitor';
}

function setPinned(pinned) {
  state.pinned = Boolean(pinned);
  const btn = $('pinBtn');
  btn.classList.toggle('on', state.pinned);
  btn.setAttribute('aria-pressed', String(state.pinned));
  btn.title = state.pinned ? 'Pinned on top — click to unpin' : 'Click to keep on top';
}

async function moveWindow(step) {
  if (!OVERLAY) return;
  try {
    setBadge(await OVERLAY.move(step));
  } catch (err) {
    console.warn('Could not move the window.', err);
  }
}

function showFullscreenToast(text) {
  let toast = document.querySelector('.nt-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.className = 'nt-toast';
    toast.setAttribute('role', 'status');
    document.body.append(toast);
  }
  toast.textContent = text;
  clearTimeout(showFullscreenToast.timer);
  showFullscreenToast.timer = setTimeout(() => {
    if (toast.isConnected) toast.remove();
  }, 2800);
}

function setFullscreenUi(on, opts) {
  const was = document.body.classList.contains('nt-fullscreen');
  const now = Boolean(on);
  document.body.classList.toggle('nt-fullscreen', now);
  if (!now) document.body.classList.remove('nt-dragbar-show');
  document.querySelectorAll('#fullBtn, [data-side="fullscreen"]').forEach((btn) => {
    btn.classList.toggle('on', now);
    btn.setAttribute('aria-pressed', String(now));
    btn.title = now ? 'Leave fullscreen (F11)' : 'Fullscreen (F11)';
    btn.setAttribute('aria-label', now ? 'Leave fullscreen' : 'Fullscreen');
  });
  if (now && !was && !(opts && opts.silent) && !fullscreenStartupQuiet) {
    showFullscreenToast('Fullscreen is on. The title bar hides; move the pointer to the top edge to show it. Press F11 or Esc to leave.');
  }
}

async function toggleFullscreen(force, opts) {
  const want = typeof force === 'boolean' ? force : !document.body.classList.contains('nt-fullscreen');
  const options = opts && typeof opts === 'object' ? opts : {};
  if (OVERLAY && typeof OVERLAY.setFullscreen === 'function') {
    try {
      const reply = await OVERLAY.setFullscreen(want);
      if (reply && reply.ok) {
        setFullscreenUi(Boolean(reply.fullscreen), options);
      } else if (reply && reply.error === 'mode') {
        setFullscreenUi(false);
        setNotesStatus('Leave bar mode before you use fullscreen.', 'bad');
      }
    } catch (err) {
      /* fullscreen is optional */
    }
    return;
  }
  if (document.body.classList.contains('bar')) {
    setNotesStatus('Leave bar mode before you use fullscreen.', 'bad');
    return;
  }
  /* Browser preview: Fullscreen API on the page, with a CSS class either way. */
  try {
    if (want && document.documentElement.requestFullscreen && !document.fullscreenElement) {
      const p = document.documentElement.requestFullscreen();
      if (p && p.catch) p.catch(() => {});
    } else if (!want && document.fullscreenElement && document.exitFullscreen) {
      const p = document.exitFullscreen();
      if (p && p.catch) p.catch(() => {});
    }
  } catch (err) {
    /* the class still switches the layout */
  }
  setFullscreenUi(want, options);
}

function initWindow() {
  const fullBtn = $('fullBtn');
  if (fullBtn) fullBtn.addEventListener('click', () => toggleFullscreen());
  /* Double-click the top bar brand to switch fullscreen. The brand is no-drag in CSS. */
  const dragbar = document.querySelector('.dragbar');
  if (dragbar) {
    dragbar.addEventListener('dblclick', (event) => {
      if (event.target.closest('button, a, input, select, .win-controls, .close-menu')) return;
      event.preventDefault();
      toggleFullscreen();
    });
  }
  /* Auto-hide title bar in fullscreen: show it when the pointer reaches the top edge. */
  let dragbarHideTimer = 0;
  const revealDragbar = () => {
    if (!document.body.classList.contains('nt-fullscreen')) return;
    clearTimeout(dragbarHideTimer);
    document.body.classList.add('nt-dragbar-show');
  };
  const hideDragbarSoon = () => {
    if (!document.body.classList.contains('nt-fullscreen')) return;
    clearTimeout(dragbarHideTimer);
    dragbarHideTimer = setTimeout(() => {
      if (!document.body.classList.contains('nt-fullscreen')) return;
      if (dragbar && (dragbar.matches(':hover') || dragbar.contains(document.activeElement))) return;
      document.body.classList.remove('nt-dragbar-show');
    }, 160);
  };
  document.addEventListener('mousemove', (event) => {
    if (!document.body.classList.contains('nt-fullscreen')) return;
    if (event.clientY <= 12) revealDragbar();
    else if (event.clientY > 64) hideDragbarSoon();
  });
  if (dragbar) {
    dragbar.addEventListener('mouseenter', revealDragbar);
    dragbar.addEventListener('mouseleave', hideDragbarSoon);
    dragbar.addEventListener('focusin', revealDragbar);
    dragbar.addEventListener('focusout', hideDragbarSoon);
  }
  document.addEventListener('keydown', (event) => {
    if (event.defaultPrevented) return;
    if (event.key === 'F11' && !event.ctrlKey && !event.altKey && !event.metaKey && !event.shiftKey) {
      if (activeModal) return;
      event.preventDefault();
      toggleFullscreen();
      return;
    }
    if (event.key === 'Escape' && document.body.classList.contains('nt-fullscreen') && !activeModal) {
      event.preventDefault();
      toggleFullscreen(false);
    }
  });
  if (!OVERLAY) {
    document.body.classList.add('browser');
    ['monPrev', 'monNext', 'minBtn', 'closeBtn', 'pinBtn'].forEach((id) => {
      $(id).disabled = true;
    });
    const badge = $('displayBadge');
    badge.textContent = 'WEB';
    badge.title = 'Monitor moves need the desktop app';
    $('footHint').textContent = 'BROWSER PREVIEW';
    document.addEventListener('fullscreenchange', () => setFullscreenUi(Boolean(document.fullscreenElement)));
    setPinned(state.pinned);
    maybeStartFullscreen();
    return;
  }

  OVERLAY.info().then(setBadge).catch(() => {});
  $('monPrev').addEventListener('click', () => moveWindow(-1));
  $('monNext').addEventListener('click', () => moveWindow(1));
  $('minBtn').addEventListener('click', () => OVERLAY.minimize());
  if (OVERLAY.onFullscreenChange) OVERLAY.onFullscreenChange((info) => setFullscreenUi(Boolean(info && info.fullscreen)));
  $('pinBtn').addEventListener('click', () => {
    setPinned(!state.pinned);
    OVERLAY.setPinned(state.pinned).catch(() => {});
    save();
  });
  if (OVERLAY.onDisplayChange) OVERLAY.onDisplayChange(setBadge);
  if (OVERLAY.onAlertAction) {
    OVERLAY.onAlertAction((info) => {
      const action = info && info.action;
      fadeKind = null;
      fadeAlarmId = null;
      if (action === 'snooze') {
        stopAlert();
        stopRedScreen();
        snoozeCurrent(Number(info.minutes) || 5);
      } else {
        lastAlert = null;
        if (ringOpen) closeRing();
        else {
          stopAlert();
          stopRedScreen();
        }
      }
    });
  }
  if (OVERLAY.onStopwatchHotkey) OVERLAY.onStopwatchHotkey(toggleStopwatch);
  if (OVERLAY.onAutoState) OVERLAY.onAutoState(applyAutoRuntime);
  setPinned(state.pinned);
  OVERLAY.setPinned(state.pinned).catch(() => {});
  maybeStartFullscreen();
}

/* Opt-in setting: start the app in fullscreen (Settings → UI → Window). */
function maybeStartFullscreen() {
  if (!settings.ui || settings.ui.startFullscreen !== true) return;
  if (document.body.classList.contains('bar')) return;
  fullscreenStartupQuiet = true;
  Promise.resolve(toggleFullscreen(true, { silent: true }))
    .catch(() => {})
    .then(() => {
      setTimeout(() => {
        fullscreenStartupQuiet = false;
      }, 1400);
    });
}
