'use strict';

/* ---------- 2.23 helpers: warning, quick start, reminder inputs ---------- */

function showStateWarning() {
  const info = window.__overlayLoadRecovery;
  const box = $('ovStateWarning');
  if (!box) return;
  if (!info) {
    box.hidden = true;
    return;
  }
  const text = $('ovStateWarningText');
  if (text) text.textContent = `Saved data was damaged. A copy was kept as ${info.key}. Overlay started with fresh data.`;
  box.hidden = false;
}

const QUICK_START_KEY = 'overlay_quickstart_v1';
let quickStart = { timer: false, note: false, palette: false, hidden: false };
let quickStartNotesBase = 0;

function readQuickStart() {
  try {
    const raw = localStorage.getItem(QUICK_START_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (err) {
    return null;
  }
}

function writeQuickStart() {
  try {
    localStorage.setItem(QUICK_START_KEY, JSON.stringify(quickStart));
  } catch (err) {
    /* storage may be full */
  }
}

function renderQuickStart() {
  const card = $('quickStart');
  if (!card) return;
  const oh = window.OverlayOverhaul;
  const prog = oh && typeof oh.quickStartProgress === 'function' ? oh.quickStartProgress(quickStart) : { done: 0, total: 3, left: 3, visible: false, steps: {} };
  card.hidden = !prog.visible;
  const count = $('quickStartCount');
  if (count) count.textContent = `${prog.done}/${prog.total}`;
  card.querySelectorAll('[data-qs]').forEach((btn) => {
    const done = Boolean(prog.steps && prog.steps[btn.dataset.qs]);
    btn.classList.toggle('done', done);
    btn.setAttribute('aria-pressed', String(done));
    const tick = btn.querySelector('.quickstart-tick');
    if (tick) tick.textContent = done ? '✓' : '';
  });
}

function quickStartMark(step) {
  if (!step || step === 'hidden' || !Object.prototype.hasOwnProperty.call(quickStart, step)) return;
  if (quickStart[step]) return;
  quickStart[step] = true;
  writeQuickStart();
  renderQuickStart();
}

function quickStartSync() {
  if (!quickStart.note && state.stats && Number(state.stats.notesAdded) > quickStartNotesBase) quickStartMark('note');
}

function initQuickStart() {
  const card = $('quickStart');
  if (!card) return;
  const oh = window.OverlayOverhaul;
  const norm = oh && typeof oh.normalizeQuickStart === 'function' ? oh.normalizeQuickStart : (raw) => raw || { timer: false, note: false, palette: false, hidden: false };
  const stored = readQuickStart();
  if (stored) quickStart = norm(stored);
  else if (window.__overlayStateWasSaved) quickStart = Object.assign(norm(null), { hidden: true });
  else quickStart = norm(null);
  writeQuickStart();
  quickStartNotesBase = Number(state.stats && state.stats.notesAdded) || 0;
  const skip = $('quickStartSkip');
  if (skip) {
    skip.addEventListener('click', () => {
      quickStart.hidden = true;
      writeQuickStart();
      renderQuickStart();
    });
  }
  card.querySelectorAll('[data-qs]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const step = btn.dataset.qs;
      if (step === 'timer') {
        setTab('timer');
        if ($('timerStart')) $('timerStart').focus();
      } else if (step === 'note') {
        setTab('notes');
        if (typeof createNote === 'function') createNote(null);
        quickStartMark('note');
      } else if (step === 'palette') {
        if (typeof openPalette === 'function') openPalette();
        quickStartMark('palette');
      }
    });
  });
  renderQuickStart();
}

function localDateTimeValue(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function applyReminderDueText(showError) {
  const input = $('reminderDueText');
  const hint = $('reminderDueHint');
  if (!input) return;
  const text = input.value.trim();
  if (!text) {
    if (hint) {
      hint.hidden = true;
      hint.textContent = '';
    }
    return;
  }
  const oh = window.OverlayOverhaul;
  const date = oh && typeof oh.parseNaturalDate === 'function' ? oh.parseNaturalDate(text, new Date()) : null;
  const due = $('reminderDue');
  if (date) {
    if (due) due.value = localDateTimeValue(date);
    if (hint) {
      hint.hidden = false;
      hint.textContent = `Due ${dueLabel(date)}.`;
    }
  } else if (showError && hint) {
    hint.hidden = false;
    hint.textContent = 'Could not read that date. Try: tomorrow 9am, fri 18:00, dec 25 9:30.';
  }
}

function addPastedReminders() {
  const box = $('reminderPasteText');
  const status = $('reminderPasteStatus');
  if (!box || !status) return;
  const oh = window.OverlayOverhaul;
  const parsed = oh && typeof oh.parseReminderLines === 'function' ? oh.parseReminderLines(box.value) : { rows: [], skipped: 0 };
  if (!parsed.rows.length && !parsed.skipped) {
    status.textContent = 'Paste at least one reminder line first.';
    return;
  }
  const room = Math.max(0, MAX_REMINDERS - state.reminders.length);
  const accept = parsed.rows.slice(0, room);
  const overCap = parsed.rows.length - accept.length;
  let added = 0;
  accept.forEach((row) => {
    const repeat = normalizeRepeat({ type: row.repeat, weekdays: [], monthDays: [] });
    const reminder = normalizeReminder({
      id: uid(),
      text: row.text,
      due: row.due,
      repeat,
      delivery: 'time',
      done: false,
      notified: false,
      nextDue: null,
      lastFired: null,
      urgency: '',
      sound: '',
    });
    if (!reminder) return;
    if (repeat.type !== 'none') {
      const first = computeNext(reminder, Date.now());
      reminder.nextDue = (first || new Date(row.due)).toISOString();
    } else {
      reminder.nextDue = row.due;
    }
    state.reminders.push(reminder);
    added += 1;
  });
  const skipped = parsed.skipped + overCap;
  status.textContent = `${added} ${added === 1 ? 'reminder' : 'reminders'} added${skipped ? `, ${skipped} ${skipped === 1 ? 'line' : 'lines'} skipped` : ''}.`;
  if (added) {
    box.value = '';
    save();
    renderReminders();
    askNotifications();
    unlockAudio();
  }
}

/* ---------- Boot ---------- */

/* The window title shows how many timers run: "(2) Overlay". */
function updateWindowTitle() {
  const timers = Array.isArray(state.timers) ? state.timers : [];
  const running = timers.filter((item) => item && item.running).length;
  const next = running ? `(${running}) Overlay` : 'Overlay';
  if (document.title !== next) document.title = next;
}

function tick() {
  tickTimers();
  syncModules();
  updateWindowTitle();
}

/* Checks that only need second-level timing run on a slower beat. */
function tickSlow() {
  maybeFadeAlarms();
  checkAlarms();
  checkReminders();
  checkSnoozes();
  if (typeof syncDailySnapshots === 'function') syncDailySnapshots();
  if (typeof maybeRenderStats === 'function') maybeRenderStats();
  quickStartSync();
}

function init() {
  load();
  showStateWarning();
  if ($('ovStateWarningDismiss')) {
    $('ovStateWarningDismiss').addEventListener('click', () => {
      $('ovStateWarning').hidden = true;
      window.__overlayLoadRecovery = null;
    });
  }
  state.tab = TAB_ALIASES[state.tab] || state.tab;
  if (!TABS.includes(state.tab)) state.tab = 'timer';
  if (!OVERLAY) idleChecked = true;

  if (sw.running && sw.startedAt) {
    sw.elapsed = swElapsed();
    sw.startedAt = Date.now();
  }

  applyTheme();
  if (window.matchMedia) {
    const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (reduceQuery && typeof reduceQuery.addEventListener === 'function') {
      reduceQuery.addEventListener('change', () => applyTheme());
    }
  }
  setTab(state.tab);
  setDraftDuration(timer.duration, false);
  $('timerNote').value = timer.note || '';
  buildMonthPicker();
  syncRepeatPicker();
  buildMelodyEditor();
  if ($('timerRepeat')) $('timerRepeat').value = String(timer.repeats || 1);
  if ($('timerRepeatBreak')) $('timerRepeatBreak').value = String(timer.repeatBreak || 0);
  syncTimerRepeatBreak();
  if ($('swTarget')) $('swTarget').value = sw.target ? String(Math.round(sw.target / 60000)) : '';

  $('timerStart').addEventListener('click', startTimer);
  $('timerReset').addEventListener('click', clearFinishedTimers);
  $('timerSet').addEventListener('click', () => setDraftDuration(readDurationInputs()));
  ['timerHours', 'timerMinutes', 'timerSeconds'].forEach((id) => {
    $(id).addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        setDraftDuration(readDurationInputs());
        event.target.blur();
      }
    });
    $(id).addEventListener('change', renderPresets);
  });
  $('timerNote').addEventListener('input', (event) => {
    timer.note = event.target.value.slice(0, 80);
    save();
  });
  $('timerUrgency').addEventListener('change', (event) => {
    timer.urgency = URGENCY_LEVELS.includes(event.target.value) ? event.target.value : '';
    save();
  });
  $('timerSound').addEventListener('change', (event) => {
    timer.sound = event.target.value;
    save();
  });
  if ($('quickMinutes')) {
    $('quickMinutes').addEventListener('change', (event) => {
      settings.quick.minutes = clamp(Math.round(Number(event.target.value) || 5), 1, 180);
      save();
      renderSettings();
    });
  }
  if ($('quickHotkeyBtn')) $('quickHotkeyBtn').addEventListener('click', () => startHotkeyCapture('quick'));
  if ($('quickHotkeyReset')) $('quickHotkeyReset').addEventListener('click', () => applyHotkey(DEFAULT_QUICK_HOTKEY, 'quick'));
  if ($('quietToggle')) {
    $('quietToggle').addEventListener('click', () => {
      settings.alerts.quiet.enabled = !settings.alerts.quiet.enabled;
      save();
      renderSettings();
    });
  }
  ['quietStart', 'quietEnd'].forEach((id) => {
    const input = $(id);
    if (!input) return;
    input.addEventListener('change', (event) => {
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(event.target.value)) {
        renderSettings();
        return;
      }
      if (id === 'quietStart') settings.alerts.quiet.start = event.target.value;
      else settings.alerts.quiet.end = event.target.value;
      save();
      renderSettings();
    });
  });
  if ($('presetEditToggle')) $('presetEditToggle').addEventListener('click', () => togglePresetEditor());
  if ($('presetAdd')) $('presetAdd').addEventListener('click', addTimerPreset);
  if ($('presetNewMin')) {
    $('presetNewMin').addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        addTimerPreset();
      }
    });
  }
  togglePresetEditor(false);
  if ($('timerRepeat')) {
    $('timerRepeat').addEventListener('change', (event) => {
      timer.repeats = clamp(Math.round(Number(event.target.value) || 1), 1, 20);
      syncTimerRepeatBreak();
      save();
    });
  }
  if ($('timerRepeatBreak')) {
    $('timerRepeatBreak').addEventListener('change', (event) => {
      timer.repeatBreak = clamp(Math.round(Number(event.target.value) || 0), 0, 60);
      event.target.value = String(timer.repeatBreak);
      save();
    });
  }
  [
    ['filterTimers', 'timers'],
    ['filterAlarms', 'alarms'],
    ['filterReminders', 'reminders'],
    ['filterSaved', 'savedcheck'],
    ['filterNotes', 'notes'],
  ].forEach(([id, key]) => {
    const input = $(id);
    if (input) input.addEventListener('input', () => setFilter(key, input.value));
  });

  document.querySelectorAll('#alarmDays button').forEach((btn) => {
    btn.addEventListener('click', () => {
      const on = !btn.classList.contains('on');
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-pressed', String(on));
    });
  });

  $('alarmForm').addEventListener('submit', (event) => {
    event.preventDefault();
    const time = $('alarmTime').value;
    if (!ALARM_TIME_RE.test(time)) return;
    if (state.alarms.length >= MAX_ALARMS) {
      $('alarmStatus').textContent = `You can keep ${MAX_ALARMS} alarms. Delete one first.`;
      $('alarmStatus').hidden = false;
      return;
    }
    $('alarmStatus').hidden = true;
    const urgency = URGENCY_LEVELS.includes($('alarmUrgency').value) ? $('alarmUrgency').value : '';
    const sound = $('alarmSound').value;
    state.alarms.push({
      id: uid(),
      time,
      label: $('alarmLabel').value.trim(),
      note: $('alarmNote').value.trim(),
      enabled: true,
      lastFired: null,
      fadeSlot: null,
      urgency,
      sound,
      days: readAlarmDays(),
    });
    settings.newItem.alarmUrgency = urgency;
    settings.newItem.alarmSound = sound;
    $('alarmLabel').value = '';
    $('alarmNote').value = '';
    resetAlarmDays();
    save();
    renderAlarms();
    askNotifications();
    unlockAudio();
  });

  $('swStart').addEventListener('click', toggleStopwatch);
  $('swLap').addEventListener('click', lapStopwatch);
  $('swReset').addEventListener('click', resetStopwatch);
  $('copyLaps').addEventListener('click', copyLapTimes);
  $('clearHistory').addEventListener('click', () => {
    sw.sessions = [];
    save();
    renderHistory();
  });

  $('reminderRepeat').addEventListener('change', (event) => {
    $('customRepeat').hidden = event.target.value !== 'custom';
    $('reminderError').hidden = true;
  });

  document.querySelectorAll('#weekdayPicker button').forEach((btn) => {
    btn.addEventListener('click', () => {
      const day = Number(btn.dataset.day);
      const index = repeatDraft.weekdays.indexOf(day);
      if (index >= 0) repeatDraft.weekdays.splice(index, 1);
      else repeatDraft.weekdays.push(day);
      btn.classList.toggle('on');
    });
  });

  document.querySelectorAll('.chips.tools button').forEach((btn) => {
    btn.addEventListener('click', () => {
      const preset = btn.dataset.preset;
      if (preset === 'friday') repeatDraft.weekdays = [5];
      else if (preset === 'wedthu') repeatDraft.weekdays = [3, 4];
      else if (preset === 'weekdays') repeatDraft.weekdays = [1, 2, 3, 4, 5];
      else if (preset === 'weekends') repeatDraft.weekdays = [0, 6];
      repeatDraft.monthDays = [];
      syncRepeatPicker();
    });
  });

  $('reminderForm').addEventListener('submit', (event) => {
    event.preventDefault();
    const text = $('reminderText').value.trim();
    if (!text) return;
    if (state.reminders.length >= MAX_REMINDERS) {
      $('reminderError').textContent = `You can keep ${MAX_REMINDERS} reminders. Delete one first.`;
      $('reminderError').hidden = false;
      return;
    }
    const repeat = readRepeatForm();
    const dueValue = $('reminderDue').value;

    if (repeat.type !== 'none' && !dueValue) {
      $('reminderError').textContent = 'Repeating reminders need a start date and time.';
      $('reminderError').hidden = false;
      return;
    }
    if (repeat.type === 'custom' && !repeat.weekdays.length && !repeat.monthDays.length) {
      $('reminderError').textContent = 'Pick at least one day for the custom repeat.';
      $('reminderError').hidden = false;
      return;
    }

    const due = dueValue ? new Date(dueValue) : null;
    const urgency = URGENCY_LEVELS.includes($('reminderUrgency').value) ? $('reminderUrgency').value : '';
    const sound = $('reminderSound').value;
    settings.newItem.reminderUrgency = urgency;
    settings.newItem.reminderSound = sound;
    const reminder = {
      id: uid(),
      text,
      due: due ? due.toISOString() : null,
      repeat,
      delivery: $('reminderDelivery').value === 'return' ? 'return' : 'time',
      done: false,
      notified: false,
      nextDue: null,
      lastFired: null,
      urgency,
      sound,
    };
    if (due) {
      const first = repeat.type === 'none' ? due : computeNext(reminder, Date.now());
      reminder.nextDue = (first || due).toISOString();
    }

    state.reminders.push(reminder);
    $('reminderText').value = '';
    $('reminderDue').value = '';
    if ($('reminderDueText')) $('reminderDueText').value = '';
    if ($('reminderDueHint')) $('reminderDueHint').hidden = true;
    $('reminderError').hidden = true;
    resetRepeatDraft();
    save();
    renderReminders();
    askNotifications();
    unlockAudio();
  });

  if ($('reminderDueText')) {
    $('reminderDueText').addEventListener('input', () => applyReminderDueText(false));
    $('reminderDueText').addEventListener('change', () => applyReminderDueText(true));
    $('reminderDueText').addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        applyReminderDueText(true);
      }
    });
  }
  if ($('reminderPasteAdd')) $('reminderPasteAdd').addEventListener('click', addPastedReminders);

  // Theme colors
  const themeInputs = [
    ['colorAccent', 'accent'],
    ['colorBackground', 'background'],
    ['colorText', 'text'],
  ];
  themeInputs.forEach(([id, key]) => {
    $(id).addEventListener('input', (event) => {
      if (!/^#[0-9a-f]{6}$/i.test(event.target.value)) return;
      settings.theme[key] = event.target.value;
      applyTheme();
      save();
      renderThemePresets();
      if (typeof renderMyThemes === 'function') renderMyThemes();
    });
  });
  $('colorReset').addEventListener('click', () => {
    settings.theme = { ...DEFAULT_THEME };
    applyTheme();
    save();
    renderSettings();
  });

  $('fadeTimerToggle').addEventListener('click', () => {
    settings.alerts.timer.enabled = !settings.alerts.timer.enabled;
    if (!settings.alerts.timer.enabled) cancelFade('timer');
    save();
    renderSettings();
  });
  $('fadeAlarmToggle').addEventListener('click', () => {
    settings.alerts.alarm.enabled = !settings.alerts.alarm.enabled;
    if (!settings.alerts.alarm.enabled) cancelFade('alarm');
    save();
    renderSettings();
  });
  $('fadeTimerLead').addEventListener('change', (event) => {
    settings.alerts.timer.leadSeconds = clamp(parseInt(event.target.value, 10) || 30, 5, 600);
    save();
    renderSettings();
  });
  $('fadeAlarmLead').addEventListener('change', (event) => {
    settings.alerts.alarm.leadSeconds = clamp(parseInt(event.target.value, 10) || 30, 5, 600);
    save();
    renderSettings();
  });

  $('popupToggle').addEventListener('click', () => {
    settings.alerts.popup = !settings.alerts.popup;
    save();
    renderSettings();
  });
  $('previewAlert').addEventListener('click', () => {
    stopAlert();
    lastAlert = null;
    const payload = {
      title: 'Timer finished',
      tag: 'PREVIEW',
      note: timer.note || 'Time is up.',
      urgency: settings.urgency.timer,
      palette: currentPalette(),
      snoozeMinutes: 5,
    };
    /* A snooze on the preview card must not start a timer. */
    lastAlert = { title: payload.title, message: payload.note, kind: 'alert', source: { type: 'test' }, tag: 'PREVIEW', urgency: payload.urgency };
    if (OVERLAY && OVERLAY.previewAlert) {
      OVERLAY.previewAlert(payload).catch(() => {});
    } else {
      openAlert('Preview', 'The popup card shows in the desktop app only.', 'alert', null);
    }
  });

  // Settings hub
  $('settingsBtn').addEventListener('click', openSettings);
  $('settingsBack').addEventListener('click', settingsBack);
  document.querySelectorAll('.hub-card').forEach((card) => {
    card.addEventListener('click', () => setTab(card.dataset.tab));
  });

  // UI
  $('fontScale').addEventListener('input', (event) => {
    settings.ui.scale = clamp((Number(event.target.value) || 100) / 100, SCALE_MIN, SCALE_MAX);
    applyTheme();
    $('fontScaleVal').textContent = `${Math.round(settings.ui.scale * 100)}%`;
    save();
  });
  $('fontReset').addEventListener('click', () => {
    settings.ui.scale = 1;
    applyTheme();
    save();
    renderSettings();
    if (typeof window.resetSliderUndo === 'function') window.resetSliderUndo($('fontScale'));
  });
  $('motionToggle').addEventListener('click', () => {
    settings.ui.motion = !settings.ui.motion;
    applyTheme();
    save();
    renderSettings();
  });
  if ($('followMotionToggle')) {
    $('followMotionToggle').addEventListener('click', () => {
      settings.ui.followSystemMotion = settings.ui.followSystemMotion === false;
      applyTheme();
      save();
      renderSettings();
    });
  }
  if ($('startFsToggle')) {
    $('startFsToggle').addEventListener('click', () => {
      settings.ui.startFullscreen = settings.ui.startFullscreen !== true;
      save();
      renderSettings();
    });
  }
  $('uiOpacity').addEventListener('input', (event) => {
    settings.ui.opacity = clamp((Number(event.target.value) || 100) / 100, 0.4, 1);
    applyTheme();
    $('uiOpacityVal').textContent = `${Math.round(settings.ui.opacity * 100)}%`;
    save();
  });
  $('hideAnim').addEventListener('change', (event) => {
    settings.ui.hideAnim = HIDE_ANIMS.includes(event.target.value) ? event.target.value : 'suck';
    save();
  });
  $('hideAnimTest').addEventListener('click', () => playHideAnimation(() => {}));

  // Your data: export and import a JSON backup
  const setDataStatus = (text, bad) => {
    const status = $('dataStatus');
    if (!status) return;
    status.textContent = text;
    status.classList.toggle('bad', Boolean(bad));
  };
  const parseBackupText = (text) => {
    let parsed = null;
    try {
      parsed = JSON.parse(text);
    } catch (err) {
      return null;
    }
    /* A settings-only export is not a full backup and must never replace notes. */
    if (parsed && typeof parsed === 'object' && parsed.format === 'overlay-settings') return null;
    const next =
      parsed && typeof parsed === 'object' && parsed.state && typeof parsed.state === 'object' && !Array.isArray(parsed.state)
        ? parsed.state
        : parsed;
    const known = ['tab', 'timers', 'timer', 'alarms', 'reminders', 'snoozes', 'settings', 'calc', 'check', 'stopwatch', 'pinned', 'notes', 'noteFolders', 'timerPresets'];
    if (!next || typeof next !== 'object' || Array.isArray(next) || !known.some((key) => key in next)) return null;
    return next;
  };
  const parseBackupMedia = (text) => {
    try {
      const parsed = JSON.parse(text);
      if (parsed && typeof parsed === 'object' && parsed.media && typeof parsed.media === 'object' && !Array.isArray(parsed.media)) return parsed.media;
    } catch (err) {
      /* no media map */
    }
    return null;
  };
  const saveBackupMedia = async (text) => {
    const media = parseBackupMedia(text);
    if (!media || typeof saveNoteMedia !== 'function') return;
    for (const [id, url] of Object.entries(media)) {
      if (/^[A-Za-z0-9_-]{1,64}$/.test(id) && typeof url === 'string' && /^data:image\//.test(url)) {
        await saveNoteMedia(id, url);
      }
    }
  };
  const importCounts = (data) => {
    const d = data && typeof data === 'object' ? data : {};
    const count = (v) => (Array.isArray(v) ? v.length : 0);
    return {
      notes: count(d.notes),
      folders: count(d.noteFolders),
      lists: count(d.check && d.check.lists),
      reminders: count(d.reminders),
      timers: count(d.timers),
      alarms: count(d.alarms),
    };
  };
  const importPreviewText = (next, mode) => {
    const a = importCounts(next);
    const b = importCounts(state);
    const parts = `${a.notes} notes, ${a.folders} folders, ${a.lists} checklists, ${a.reminders} reminders, ${a.timers} timers, ${a.alarms} alarms`;
    if (mode === 'replace') {
      return `Replace all current data with this backup?\n\nBackup has ${parts}.\nYour current data has ${b.notes} notes, ${b.folders} folders, ${b.lists} checklists, ${b.reminders} reminders, ${b.timers} timers, ${b.alarms} alarms.`;
    }
    return `Add the new items from this backup to your current data?\n\nBackup has ${parts}.\nYour current data has ${b.notes} notes, ${b.folders} folders, ${b.lists} checklists, ${b.reminders} reminders, ${b.timers} timers, ${b.alarms} alarms.\nSettings and running timers stay as they are.`;
  };
  /* Raw HTML from an import file is never trusted: it needs Allow HTML again. */
  const stripImportedHtml = (next) => {
    const clearBlocks = (blocks, depth) => {
      if (!Array.isArray(blocks) || depth > 8) return;
      blocks.forEach((block) => {
        if (!block || typeof block !== 'object') return;
        if (block.type === 'text') block.htmlOk = false;
        else if (block.type === 'zone') clearBlocks(block.blocks, depth + 1);
        else if (block.type === 'row' && Array.isArray(block.columns)) block.columns.forEach((col) => clearBlocks(col && col.blocks, depth + 1));
      });
    };
    if (next && Array.isArray(next.notes)) next.notes.forEach((note) => clearBlocks(note && note.blocks, 0));
    return next;
  };
  if ($('exportData')) {
    $('exportData').addEventListener('click', async () => {
      if (!OVERLAY || typeof OVERLAY.exportData !== 'function') {
        setDataStatus('Backups work in the desktop app only.', true);
        return;
      }
      const day = new Date().toISOString().slice(0, 10);
      const backup = {
        format: 'overlay-backup',
        version: 1,
        savedAt: new Date().toISOString(),
        state: window.OverlayIdeasPack && typeof window.OverlayIdeasPack.withIdeas === 'function' ? window.OverlayIdeasPack.withIdeas(state) : state,
      };
      const media = {};
      if (typeof collectNoteMediaIds === 'function' && typeof loadNoteMedia === 'function') {
        for (const id of collectNoteMediaIds(state.notes)) {
          const url = await loadNoteMedia(id);
          if (url) media[id] = url;
        }
      }
      const hasMedia = Object.keys(media).length > 0;
      let reply = null;
      try {
        reply = await OVERLAY.exportData({ text: JSON.stringify(backup, null, 2), name: `overlay-backup-${day}.json`, ...(hasMedia ? { media } : {}) });
      } catch (err) {
        reply = null;
      }
      if (reply && reply.ok) setDataStatus(`Saved a backup to ${reply.name}.`);
      else if (reply && reply.canceled) setDataStatus('Backup canceled.');
      else setDataStatus('Could not save the backup.', true);
    });
  }
  if ($('importData')) {
    $('importData').addEventListener('click', async () => {
      if (!OVERLAY || typeof OVERLAY.importData !== 'function') {
        setDataStatus('Backups work in the desktop app only.', true);
        return;
      }
      let reply = null;
      try {
        reply = await OVERLAY.importData();
      } catch (err) {
        reply = null;
      }
      if (reply && reply.canceled) {
        setDataStatus('Import canceled.');
        return;
      }
      if (!reply || !reply.ok || typeof reply.text !== 'string') {
        setDataStatus('Could not read that file.', true);
        return;
      }
      const next = stripImportedHtml(parseBackupText(reply.text));
      /* Settings from a file keep known keys only; unknown or prototype keys are dropped. */
      if (next && next.settings && typeof next.settings === 'object' && window.OverlayOverhaul && typeof OverlayOverhaul.sanitizeSettingsImport === 'function') {
        next.settings = OverlayOverhaul.sanitizeSettingsImport(next.settings);
      }
      if (!next) {
        setDataStatus('That file is not an Overlay backup.', true);
        return;
      }
      const preview = importPreviewText(next, 'replace');
      if (typeof window.confirm === 'function' && !window.confirm(preview)) {
        setDataStatus('Import canceled.');
        return;
      }
      const safety = await backupNow('before-import');
      if (safety && safety.ok === false && safety.error !== 'offline') {
        setDataStatus('Could not make a safety backup. Import canceled.', true);
        return;
      }
      try {
        await saveBackupMedia(reply.text);
        if (typeof cancelPendingSave === 'function') cancelPendingSave();
        /* Bring the add-on side tables from the file over; keep the current ones when it has none. */
        if (window.OverlayIdeasPack && typeof window.OverlayIdeasPack.applyFrom === 'function') {
          window.OverlayIdeasPack.applyFrom(next, 'replace');
          const ideas = window.OverlayIdeasPack.collect();
          if (Object.keys(ideas).length) next.__ideas = ideas;
          else delete next.__ideas;
        }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        location.reload();
      } catch (err) {
        setDataStatus('Could not load the backup.', true);
      }
    });
  }
  if ($('mergeData')) {
    $('mergeData').addEventListener('click', async () => {
      if (!OVERLAY || typeof OVERLAY.importData !== 'function') {
        setDataStatus('Backups work in the desktop app only.', true);
        return;
      }
      let reply = null;
      try {
        reply = await OVERLAY.importData();
      } catch (err) {
        reply = null;
      }
      if (reply && reply.canceled) {
        setDataStatus('Merge canceled.');
        return;
      }
      if (!reply || !reply.ok || typeof reply.text !== 'string') {
        setDataStatus('Could not read that file.', true);
        return;
      }
      const next = stripImportedHtml(parseBackupText(reply.text));
      if (!next) {
        setDataStatus('That file is not an Overlay backup.', true);
        return;
      }
      const preview = importPreviewText(next, 'merge');
      if (typeof window.confirm === 'function' && !window.confirm(preview)) {
        setDataStatus('Merge canceled.');
        return;
      }
      const safety = await backupNow('before-import');
      if (safety && safety.ok === false && safety.error !== 'offline') {
        setDataStatus('Could not make a safety backup. Merge canceled.', true);
        return;
      }
      try {
        const merged = mergeStates(state, next);
        await saveBackupMedia(reply.text);
        if (typeof cancelPendingSave === 'function') cancelPendingSave();
        /* Merge the add-on side tables from the file; keys it does not have stay. */
        if (window.OverlayIdeasPack && typeof window.OverlayIdeasPack.applyFrom === 'function') {
          window.OverlayIdeasPack.applyFrom(next, 'merge');
          const ideas = window.OverlayIdeasPack.collect();
          if (Object.keys(ideas).length) merged.__ideas = ideas;
          else delete merged.__ideas;
        }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
        location.reload();
      } catch (err) {
        setDataStatus('Could not merge the backup.', true);
      }
    });
  }

  // Bar mode
  $('barBtn').addEventListener('click', () => setBarCollapsed(true));
  $('barSettings').addEventListener('click', openSettings);
  let sealDragged = false;
  if (OVERLAY && OVERLAY.dragStart) {
    const seal = $('barSeal');
    let dragFrom = null;
    let moving = false;
    seal.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return;
      if (settings.bar.locked) {
        barHint('The bar is locked. Unlock the seal in Bar settings.');
        return;
      }
      sealDragged = false;
      dragFrom = { x: event.screenX, y: event.screenY };
      moving = false;
      seal.classList.add('grabbing');
      try {
        seal.setPointerCapture(event.pointerId);
      } catch (err) {
        /* pointer capture is optional */
      }
      OVERLAY.dragStart(dragFrom);
    });
    seal.addEventListener('pointermove', (event) => {
      if (!dragFrom) return;
      if (!moving && Math.hypot(event.screenX - dragFrom.x, event.screenY - dragFrom.y) < 4) return;
      moving = true;
      OVERLAY.dragMove({ x: event.screenX, y: event.screenY });
    });
    const endSealDrag = () => {
      if (!dragFrom) return;
      dragFrom = null;
      seal.classList.remove('grabbing');
      OVERLAY.dragEnd();
      sealDragged = moving;
      if (moving && OVERLAY.barAnchor) {
        try {
          const result = OVERLAY.barAnchor();
          if (result && result.then) {
            result
              .then((bounds) => {
                if (!bounds) return;
                settings.bar.anchor = { x: Math.round(bounds.x), y: Math.round(bounds.y) };
                save();
                renderBarPosition();
              })
              .catch(() => {});
          }
        } catch (err) {
          /* the position stays centred */
        }
      }
    };
    seal.addEventListener('pointerup', endSealDrag);
    seal.addEventListener('pointercancel', endSealDrag);
  }
  $('barSeal').addEventListener('click', (event) => {
    if (sealDragged) {
      event.preventDefault();
      sealDragged = false;
      return;
    }
    if (!settings.bar.enabled) {
      setTab('bar');
      applyBarView();
      return;
    }
    /* A second click on the seal closes the panel it opened. */
    if (settings.bar.collapsed && settings.bar.open === 'settings') {
      settings.bar.open = null;
      applyBarView();
      return;
    }
    settings.bar.collapsed = true;
    settings.bar.open = 'settings';
    setTab('bar');
    applyBarView();
  });
  if ($('barTabLayout')) $('barTabLayout').addEventListener('click', () => setBarPage('layout'));
  if ($('barTabPresets')) $('barTabPresets').addEventListener('click', () => setBarPage('presets'));
  setBarPage(barPage);
  if ($('barModeExit')) {
    $('barModeExit').addEventListener('click', (event) => {
      event.stopPropagation();
      setBarEnabled(false);
      barHint('Bar mode is off. The window is a card again.');
    });
  }
  $('returnAll').addEventListener('click', reattachAll);
  $('barModeToggle').addEventListener('click', () => setBarEnabled(!settings.bar.enabled));
  if ($('barHideIdleToggle')) {
    $('barHideIdleToggle').addEventListener('click', () => {
      settings.bar.hideIdle = settings.bar.hideIdle === false;
      save();
      renderBarEditor();
      renderBar();
      barHint(settings.bar.hideIdle ? 'Idle bar modules hide until they have something to show.' : 'Every module on the bar stays visible.');
    });
  }
  $('barShowNow').addEventListener('click', () => {
    if (!settings.bar.enabled) setBarEnabled(true);
    else setBarCollapsed(true);
  });
  if ($('barLockToggle')) {
    $('barLockToggle').addEventListener('click', () => {
      settings.bar.locked = !settings.bar.locked;
      save();
      renderBarPosition();
      barHint(settings.bar.locked ? 'The bar is locked in place.' : 'The seal can be dragged again.');
    });
  }
  if ($('barPosApply')) {
    $('barPosApply').addEventListener('click', () => {
      const xText = $('barPosX').value.trim();
      const yText = $('barPosY').value.trim();
      const x = Number(xText);
      const y = Number(yText);
      if (!xText || !yText || !Number.isFinite(x) || !Number.isFinite(y)) {
        barHint('Type a number for X and Y.');
        return;
      }
      settings.bar.anchor = { x: Math.round(x), y: Math.round(y) };
      save();
      pushBarAnchor();
      renderBarPosition();
      barHint('The bar moved.');
    });
  }
  if ($('barPosCenter')) {
    $('barPosCenter').addEventListener('click', () => {
      settings.bar.anchor = null;
      save();
      pushBarAnchor();
      renderBarPosition();
      barHint('The bar is centred at the top.');
    });
  }
  if ($('barPresetSave')) $('barPresetSave').addEventListener('click', saveBarPreset);
  if ($('barPresetName')) {
    $('barPresetName').addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        saveBarPreset();
      }
    });
  }

  ['timer', 'alarm', 'reminder'].forEach((kind) => {
    const id = `urgency${kind[0].toUpperCase()}${kind.slice(1)}`;
    $(id).addEventListener('change', (event) => {
      settings.urgency[kind] = URGENCY_LEVELS.includes(event.target.value) ? event.target.value : 'mild';
      save();
    });
  });
  $('urgencyTest').addEventListener('click', () => {
    raiseAlert('Test alert', 'This is how your timer alert looks and sounds.', false, 'alert', { type: 'test' }, 'TEST');
  });

  $('alertSeconds').addEventListener('change', (event) => {
    settings.sounds.alertSeconds = clamp(parseInt(event.target.value, 10) || 60, 5, 600);
    save();
    renderSettings();
  });
  $('hoverSounds').addEventListener('click', () => {
    settings.sounds.hover = !settings.sounds.hover;
    save();
    renderSettings();
    if (settings.sounds.hover) hoverSound();
  });
  $('clickSounds').addEventListener('click', () => {
    settings.sounds.click = !settings.sounds.click;
    save();
    renderSettings();
    if (settings.sounds.click) clickSound();
  });

  $('alertSoundSelect').addEventListener('change', (event) => {
    settings.sounds.alert = event.target.value;
    save();
    const melody = resolvedMelody('alert');
    playMelody(melody.notes, melody.speed, { wave: melody.wave });
  });
  $('reminderSoundSelect').addEventListener('change', (event) => {
    settings.sounds.reminder = event.target.value;
    save();
    const melody = resolvedMelody('reminder');
    playMelody(melody.notes, melody.speed, { wave: melody.wave });
  });

  $('melodyPreview').addEventListener('click', () => {
    const melody = readMelodyDraft();
    playMelody(melody.notes, melody.speed, { wave: melody.wave });
  });
  $('melodySave').addEventListener('click', () => {
    const melody = readMelodyDraft();
    if (toneEditId) {
      const existing = settings.sounds.custom.find((item) => item.id === toneEditId);
      if (existing) {
        const name = ($('melodyName').value.trim() || existing.name || 'Tone').slice(0, 24);
        const draft = { name, notes: melody.notes, speed: melody.speed, wave: melody.wave };
        settings.sounds.custom = window.OverlayOverhaul && typeof OverlayOverhaul.replaceToneInList === 'function'
          ? OverlayOverhaul.replaceToneInList(settings.sounds.custom, existing.id, draft)
          : settings.sounds.custom.map((item) => (item.id === existing.id ? Object.assign({}, item, draft) : item));
        finishToneEdit();
        save();
        renderSettings();
        $('soundStatus').textContent = `Updated "${name}".`;
        playMelody(melody.notes, melody.speed, { wave: melody.wave });
        return;
      }
      toneEditId = null;
    }
    const name = ($('melodyName').value.trim() || `Tone ${settings.sounds.custom.length + 1}`).slice(0, 24);
    settings.sounds.custom.unshift({ id: uid(), name, notes: melody.notes, speed: melody.speed, wave: melody.wave });
    settings.sounds.custom = settings.sounds.custom.slice(0, 20);
    $('melodyName').value = '';
    save();
    renderSettings();
    $('soundStatus').textContent = `Saved "${name}". Now pick it in the Sound tab.`;
    playMelody(melody.notes, melody.speed, { wave: melody.wave });
  });
  if ($('toneEditCancel')) {
    $('toneEditCancel').addEventListener('click', () => {
      finishToneEdit();
      renderSettings();
      $('soundStatus').textContent = 'Edit canceled.';
    });
  }

  $('awayHours').addEventListener('change', (event) => {
    settings.awayHours = clamp(parseInt(event.target.value, 10) || 4, 1, 24);
    save();
    renderSettings();
    pollIdle();
  });

  $('swOnStart').addEventListener('change', (event) => {
    settings.stopwatch.onStart = event.target.value;
    save();
  });
  if ($('swTarget')) {
    $('swTarget').addEventListener('change', (event) => {
      setStopwatchTarget(event.target.value);
      event.target.value = sw.target ? String(Math.round(sw.target / 60000)) : '';
    });
  }
  $('hotkeyBtn').addEventListener('click', () => startHotkeyCapture('stopwatch'));
  $('hotkeyReset').addEventListener('click', () => applyHotkey('Control+Alt+S', 'stopwatch'));

  // Focus
  document.querySelectorAll('#focusMode button').forEach((btn) => {
    btn.addEventListener('click', () => {
      settings.focus.mode = btn.dataset.focus === 'bar' ? 'bar' : 'card';
      save();
      renderFocus();
    });
  });
  document.querySelectorAll('#autoAction button').forEach((btn) => {
    btn.addEventListener('click', () => {
      const profile = focusProfile();
      profile.action = AUTO_ACTIONS.includes(btn.dataset.action) ? btn.dataset.action : 'off';
      save();
      renderSettings();
      pushAutoConfig(true);
    });
  });
  $('autoDelay').addEventListener('input', (event) => {
    const profile = focusProfile();
    const seconds = clamp(parseInt(event.target.value, 10) || 3, 1, 60);
    profile.delayMs = seconds * 1000;
    $('autoDelayVal').textContent = formatWait(profile.delayMs);
    if (document.activeElement !== $('autoDelayExact')) $('autoDelayExact').value = String(seconds);
    $('autoStatus').textContent = autoStatusText();
    save();
    pushAutoConfig(false);
  });
  $('autoDelayCustom').addEventListener('click', () => {
    const row = $('autoDelayCustomRow');
    row.hidden = !row.hidden;
    if (!row.hidden) $('autoDelayExact').focus();
  });
  $('autoDelayApply').addEventListener('click', () => {
    const profile = focusProfile();
    const seconds = clamp(Number($('autoDelayExact').value) || 3, 0.5, 3600);
    profile.delayMs = Math.round(seconds * 1000);
    $('autoDelay').value = String(clamp(Math.round(seconds), 1, 60));
    $('autoDelayVal').textContent = formatWait(profile.delayMs);
    $('autoStatus').textContent = autoStatusText();
    save();
    pushAutoConfig(true);
  });
  $('autoDelayExact').addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      $('autoDelayApply').click();
    }
  });
  document.querySelectorAll('#dimMode button').forEach((btn) => {
    btn.addEventListener('click', () => {
      const profile = focusProfile();
      profile.dimMode = DIM_MODES.includes(btn.dataset.dim) ? btn.dataset.dim : 'to';
      renderFocus();
      save();
      pushAutoConfig(true);
    });
  });
  $('dimTo').addEventListener('input', (event) => {
    const profile = focusProfile();
    profile.dimTo = clamp((Number(event.target.value) || 24) / 100, 0.05, 1);
    $('dimToVal').textContent = `${Math.round(profile.dimTo * 100)}%`;
    save();
    pushAutoConfig(false);
  });
  $('dimBy').addEventListener('input', (event) => {
    const profile = focusProfile();
    profile.dimBy = clamp((Number(event.target.value) || 60) / 100, 0.05, 0.95);
    $('dimByVal').textContent = `${Math.round(profile.dimBy * 100)}%`;
    save();
    pushAutoConfig(false);
  });
  if ($('dimRestoreToggle')) {
    $('dimRestoreToggle').addEventListener('click', () => {
      const profile = focusProfile();
      profile.dimRestore = !profile.dimRestore;
      renderFocus();
      save();
      pushAutoConfig(true);
    });
  }
  if ($('fullscreenActToggle')) {
    $('fullscreenActToggle').addEventListener('click', () => {
      const profile = focusProfile();
      profile.fullscreenAct = profile.fullscreenAct === false;
      renderFocus();
      save();
      pushAutoConfig(true);
    });
  }
  $('focusHotkeyBtn').addEventListener('click', () => startHotkeyCapture('focus'));
  $('focusHotkeyReset').addEventListener('click', () => applyHotkey(AUTO_HOTKEY, 'focus'));
  $('focusTest').addEventListener('click', async () => {
    if (focusProfile().action === 'off') {
      $('autoStatus').textContent = 'Pick an action first.';
      $('autoStatus').classList.add('bad');
      return;
    }
    if (!OVERLAY || !OVERLAY.testAuto) {
      $('autoStatus').textContent = 'This works in the desktop app only.';
      $('autoStatus').classList.add('bad');
      return;
    }
    try {
      applyAutoRuntime(await OVERLAY.testAuto());
    } catch (err) {
      /* the test action is optional */
    }
  });

  document.addEventListener('keydown', (event) => {
    if (!captureTarget) return;
    event.preventDefault();
    event.stopPropagation();
    const target = captureTarget;
    const { status } = hotkeyUi(target);
    if (event.key === 'Escape') {
      captureTarget = null;
      pauseAuto(false);
      renderHotkeyButton(target);
      status.textContent = 'Kept the old keybind.';
      return;
    }
    const accel = toAccelerator(event);
    if (!accel) {
      status.textContent = 'Use Ctrl, Alt or Shift plus a key.';
      status.classList.add('bad');
      return;
    }
    captureTarget = null;
    pauseAuto(false);
    applyHotkey(accel, target);
  });

  document.querySelectorAll('.tab').forEach((btn) => {
    btn.addEventListener('click', () => setTab(btn.dataset.tab));
  });

  $('ringClose').addEventListener('click', dismissRing);
  $('snooze5').addEventListener('click', () => snoozeCurrent(5));
  $('snooze15').addEventListener('click', () => snoozeCurrent(15));
  if ($('ringStopRepeat')) $('ringStopRepeat').addEventListener('click', () => { stopRedRepeat(); });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !captureTarget) dismissRing();
  });

  // Interface sounds
  document.addEventListener('pointerover', (event) => {
    const target = event.target.closest && event.target.closest('button, select, input[type="color"]');
    if (!target || target.disabled) return;
    if (event.relatedTarget && target.contains(event.relatedTarget)) return;
    hoverSound();
  });
  document.addEventListener(
    'pointerdown',
    (event) => {
      if (captureTarget) {
        const { btn: captureBtn } = hotkeyUi(captureTarget);
        if (!captureBtn.contains(event.target)) {
          const target = captureTarget;
          captureTarget = null;
          pauseAuto(false);
          renderHotkeyButton(target);
          hotkeyUi(target).status.textContent = 'Kept the old keybind.';
        }
      }
      if (event.target.closest && event.target.closest('button, .tab')) clickSound();
    },
    { capture: true }
  );
  document.addEventListener('pointerdown', unlockAudio, { once: true, capture: true });

  /* A short press pulse on every button, when motion is on. */
  document.addEventListener(
    'pointerdown',
    (event) => {
      const motion = typeof motionEnabled === 'function' ? motionEnabled() : settings.ui.motion !== false;
      if (!motion) return;
      const button = event.target.closest && event.target.closest('button');
      if (!button || button.disabled) return;
      button.classList.remove('tapping');
      void button.offsetWidth;
      button.classList.add('tapping');
      setTimeout(() => button.classList.remove('tapping'), 190);
    },
    { capture: true }
  );

  /* The dim waits while a field has focus. */
  const isTyping = (el) =>
    Boolean(el && el.closest && el.closest('input, textarea, select, [contenteditable="true"]'));
  const syncTypingPause = () => pauseAuto(isTyping(document.activeElement), 'typing');
  document.addEventListener('focusin', syncTypingPause);
  document.addEventListener('focusout', () => setTimeout(syncTypingPause, 0));

  initWindow();
  initCloseMenu();
  renderUrgencySelects();
  renderTimers();
  renderAlarms();
  drawStopwatch();
  renderLaps();
  renderHistory();
  renderReminders();
  renderNotes();
  renderStats();
  initStatsExtras();
  renderCalc();
  renderChecklist();
  renderSettings();
  if (typeof initSettingsExtras === 'function') initSettingsExtras();
  if (typeof initBarBulk === 'function') initBarBulk();
  initNotes();
  initBackups();
  initQuickStart();
  initPalette();
  if (window.OverlayOverhaulUI && typeof window.OverlayOverhaulUI.init === 'function') window.OverlayOverhaulUI.init();
  renderBarEditor();
  renderBar();
  applyBarView(false);
  watchBarHeight();
  renderBarPosition();
  renderBarPresets();
  applyHotkey(settings.stopwatch.hotkey, 'stopwatch', false);
  if (OVERLAY && OVERLAY.setFocusHotkey) applyHotkey(settings.focus.hotkey, 'focus', false);
  if (OVERLAY && OVERLAY.setQuickHotkey) applyHotkey(settings.quick.hotkey, 'quick', false);
  pushAutoConfig(true);

  if (OVERLAY) {
    if (OVERLAY.onWillHide) {
      OVERLAY.onWillHide(() =>
        playHideAnimation(() => {
          if (OVERLAY.hideNow) OVERLAY.hideNow();
        })
      );
    }
    if (OVERLAY.onQuickTimer) OVERLAY.onQuickTimer(startQuickTimer);
    if (OVERLAY.backupConfig) {
      try {
        const result = OVERLAY.backupConfig(settings.backups.keep);
        if (result && result.catch) result.catch(() => {});
      } catch (err) {
        /* the keep count is synced again on the next change */
      }
    }
    if (OVERLAY.onModuleAction) OVERLAY.onModuleAction(handleModuleAction);
    if (OVERLAY.onBarDrop) OVERLAY.onBarDrop((info) => barDropState(Boolean(info && info.active)));
    if (OVERLAY.onModuleClosed) {
      OVERLAY.onModuleClosed((info) => {
        barDropState(false);
        if (info && info.module) reattachModule(info.module);
      });
    }
    if (OVERLAY.onModuleMoved) {
      OVERLAY.onModuleMoved((info) => {
        if (info && info.module) applyModuleBounds(info.module, info.bounds);
      });
    }
  }
  spawnDetachedModules();

  pollIdle();
  setInterval(pollIdle, 15000);
  setInterval(tick, 100);
  setInterval(tickSlow, 500);
  tick();
  tickSlow();
  updateWindowTitle();
}

init();
