'use strict';

/* Search text for the list tabs. Empty means "show everything". */
const filters = { timers: '', alarms: '', reminders: '', savedcheck: '', notes: '' };

function matchesFilter(text, filter) {
  const query = String(filter || '').trim().toLowerCase();
  if (!query) return true;
  return String(text || '').toLowerCase().includes(query);
}

function setFilter(key, value) {
  if (!(key in filters)) return;
  filters[key] = String(value || '').slice(0, 60);
  if (key === 'timers') renderTimers();
  else if (key === 'alarms') renderAlarms();
  else if (key === 'reminders') renderReminders();
  else if (key === 'savedcheck' && typeof renderSavedCheck === 'function') renderSavedCheck();
  else if (key === 'notes' && typeof setNoteFilter === 'function') setNoteFilter(filters.notes);
}

function savedListSearch(list) {
  try {
    if (!list || typeof list !== 'object') return '';
    const data = isObject(list.list) ? list.list : list;
    const items = Array.isArray(data.items) ? data.items.map((item) => (item && item.text) || '').join(' ') : '';
    return `${data.title || ''} ${data.header || ''} ${data.note || ''} ${items}`;
  } catch (err) {
    return '';
  }
}

/* ---------- Shared undo bar and toast for tool actions (2.23) ---------- */

let toolUndo = null;

function clearToolUndo() {
  if (!toolUndo) return;
  clearTimeout(toolUndo.timer);
  if (toolUndo.el && toolUndo.el.remove) toolUndo.el.remove();
  toolUndo = null;
}

function showToolUndo(text, actionLabel, onUndo, ms = 9000) {
  clearToolUndo();
  const bar = document.createElement('div');
  bar.className = 'nt-undo-bar ov-tool-undo';
  bar.setAttribute('role', 'status');
  const label = document.createElement('span');
  label.className = 'nt-undo-text';
  label.textContent = text;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'btn slim';
  button.textContent = actionLabel;
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'nt-icon-btn';
  close.textContent = '×';
  close.title = 'Dismiss';
  close.setAttribute('aria-label', 'Dismiss undo');
  close.addEventListener('click', () => clearToolUndo());
  button.addEventListener('click', () => {
    const fn = onUndo;
    clearToolUndo();
    if (typeof fn === 'function') fn();
  });
  bar.append(label, button, close);
  (document.querySelector('.app') || document.body).append(bar);
  toolUndo = {
    el: bar,
    timer: setTimeout(() => {
      if (toolUndo && toolUndo.el === bar) clearToolUndo();
    }, ms),
  };
}

function toolToast(text, kind) {
  if (window.OverlayOverhaulUI && typeof OverlayOverhaulUI.toast === 'function') OverlayOverhaulUI.toast(text, kind || '');
}

/* ---------- Timers ---------- */

function followUpOptions(selected) {
  const oh = window.OverlayOverhaul;
  const choices = oh && Array.isArray(oh.FOLLOW_UP_CHOICES) ? oh.FOLLOW_UP_CHOICES.slice() : [[0, 'Nothing']];
  const current = clamp(Math.floor(Number(selected) || 0), 0, 240);
  if (!choices.some(([value]) => value === current)) choices.push([current, `${current} min follow-up`]);
  return choices.map(([value, label]) => `<option value="${value}"${value === current ? ' selected' : ''}>${esc(label)}</option>`).join('');
}

function syncTimerRepeatBreak() {
  const row = $('timerRepeatBreakRow');
  if (!row) return;
  const show = (Number(timer.repeats) || 1) > 1;
  row.hidden = !show;
}

function soundList() {
  return [
    ['default', 'Standard'],
    ['chime', 'Chime'],
    ['pulse', 'Pulse'],
    ['alarm', 'Alarm'],
    ...settings.sounds.custom.map((sound) => [sound.id, sound.name]),
  ];
}

function soundOptions(selected) {
  return [['', 'Default sound'], ...soundList()]
    .map(([value, label]) => `<option value="${esc(value)}"${value === selected ? ' selected' : ''}>${esc(label)}</option>`)
    .join('');
}

function urgencyOptions(selected) {
  return ITEM_URGENCIES.map(([value, label]) => `<option value="${value}"${value === selected ? ' selected' : ''}>${esc(label)}</option>`).join('');
}

function timerLeft(item, now = Date.now()) {
  if (!item) return 0;
  return item.running && item.endsAt ? Math.max(0, item.endsAt - now) : Math.max(0, item.remaining);
}

/* ---------- Row helpers: options toggle and focus restore ---------- */

/* Open "Options" toggles survive a re-render (keyed per row). */
const openRowOpts = new Set();

function optsKey(kind, id) {
  return `${kind}:${id}`;
}

function optsOpenAttr(kind, id) {
  return openRowOpts.has(optsKey(kind, id)) ? ' open' : '';
}

function bindRowOpts(row, kind, id) {
  const details = row.querySelector('details.row-opts');
  if (!details) return;
  details.addEventListener('toggle', () => {
    if (details.open) openRowOpts.add(optsKey(kind, id));
    else openRowOpts.delete(optsKey(kind, id));
  });
}

/* Remember the focused row control before a re-render, then focus it again. */
function captureRowFocus(root) {
  const active = document.activeElement;
  if (!root || !active || !root.contains(active)) return null;
  const row = active.closest('[data-timer], [data-alarm], [data-reminder]');
  if (!row) return null;
  return {
    root,
    id: row.dataset.timer || row.dataset.alarm || row.dataset.reminder || '',
    act: (active.dataset && active.dataset.act) || '',
    field: (active.dataset && active.dataset.field) || '',
    cls: active.classList.contains('switch') ? 'switch' : active.classList.contains('check') ? 'check' : '',
  };
}

function restoreRowFocus(saved) {
  if (!saved || !saved.root) return;
  const root = saved.root;
  const row = saved.id ? root.querySelector(`[data-timer="${saved.id}"], [data-alarm="${saved.id}"], [data-reminder="${saved.id}"]`) : null;
  let target = null;
  if (row) {
    if (saved.act) target = row.querySelector(`[data-act="${saved.act}"]`);
    if (!target && saved.field) target = row.querySelector(`[data-field="${saved.field}"]`);
    if (!target && saved.cls) target = row.querySelector(`.${saved.cls}`);
  }
  if (!target) target = root.querySelector('[data-timer] [data-act="toggle"], [data-alarm] .switch, [data-reminder] .check');
  if (!target) {
    target = root;
    if (!root.hasAttribute('tabindex')) root.setAttribute('tabindex', '-1');
  }
  if (target && typeof target.focus === 'function') {
    try {
      target.focus({ preventScroll: true });
    } catch (err) {
      target.focus();
    }
  }
}

function keepRowFocus(root, fn) {
  return (...args) => {
    const saved = captureRowFocus(root);
    fn(...args);
    restoreRowFocus(saved);
  };
}

/* A custom whole-minute duration becomes a preset chip, up to the cap. */
function rememberTimerPreset(ms) {
  const oh = window.OverlayOverhaul;
  if (!oh || typeof oh.addCustomPreset !== 'function') return;
  if (!Number.isFinite(ms) || ms < 60000 || ms % 60000 !== 0) return;
  const minutes = Math.round(ms / 60000);
  if (minutes < 1 || minutes > 1439) return;
  if (!Array.isArray(state.timerPresets)) state.timerPresets = [];
  if (state.timerPresets.some((preset) => preset && preset.minutes === minutes)) return;
  if (state.timerPresets.length >= MAX_TIMER_PRESETS) return;
  const next = oh.addCustomPreset(state.timerPresets, minutes);
  if (Array.isArray(next)) state.timerPresets = next;
}

function findTimer(id) {
  return state.timers.find((item) => item.id === id) || null;
}

function readDurationInputs() {
  const hours = clamp(parseInt($('timerHours').value, 10) || 0, 0, 23);
  const minutes = clamp(parseInt($('timerMinutes').value, 10) || 0, 0, 59);
  const seconds = clamp(parseInt($('timerSeconds').value, 10) || 0, 0, 59);
  return (hours * 3600 + minutes * 60 + seconds) * 1000;
}

function timerStatus(text) {
  const el = $('timerStatus');
  if (!el) return;
  el.textContent = text || '';
  el.hidden = !text;
}

let presetEditing = false;

function renderPresets() {
  const bar = $('presetBar');
  if (!bar) return;
  const total = readDurationInputs();
  bar.innerHTML = '';
  state.timerPresets.forEach((preset) => {
    const btn = document.createElement('button');
    btn.className = 'preset';
    btn.type = 'button';
    btn.dataset.min = String(preset.minutes);
    btn.textContent = preset.name;
    btn.title = `Set ${preset.minutes} ${preset.minutes === 1 ? 'minute' : 'minutes'}`;
    btn.classList.toggle('on', preset.minutes * 60000 === total);
    btn.addEventListener('click', () => setDraftDuration(preset.minutes * 60000));
    bar.append(btn);
  });
  if (presetEditing) renderPresetEditor();
}

function renderPresetEditor() {
  const list = $('presetEditorList');
  if (!list) return;
  list.innerHTML = '';
  state.timerPresets.forEach((preset, index) => {
    const row = document.createElement('div');
    row.className = 'preset-row';
    row.innerHTML = `
      <input type="text" maxlength="20" value="${esc(preset.name)}" aria-label="Preset name" data-field="name" />
      <input type="number" min="1" max="1439" step="1" value="${preset.minutes}" aria-label="Preset minutes" data-field="minutes" />
      <span class="unit">min</span>
      <button class="icon-btn tiny" type="button" data-act="del" title="Delete preset" aria-label="Delete preset">×</button>`;
    row.querySelector('[data-field="name"]').addEventListener('change', (event) => {
      preset.name = event.target.value.trim().slice(0, 20) || `${preset.minutes} MIN`;
      save();
      renderPresets();
    });
    row.querySelector('[data-field="minutes"]').addEventListener('change', (event) => {
      preset.minutes = clamp(Math.round(Number(event.target.value) || preset.minutes), 1, 1439);
      save();
      renderPresets();
    });
    row.querySelector('[data-act="del"]').addEventListener('click', () => {
      state.timerPresets.splice(index, 1);
      save();
      renderPresets();
    });
    list.append(row);
  });
}

function togglePresetEditor(force) {
  presetEditing = typeof force === 'boolean' ? force : !presetEditing;
  const editor = $('presetEditor');
  const toggle = $('presetEditToggle');
  if (editor) editor.hidden = !presetEditing;
  if (toggle) toggle.textContent = presetEditing ? 'Done' : 'Edit presets';
  if (presetEditing) renderPresetEditor();
}

function addTimerPreset() {
  const status = $('presetStatus');
  const nameInput = $('presetNewName');
  const minInput = $('presetNewMin');
  const minutes = Math.round(Number(minInput.value));
  if (!Number.isFinite(minutes) || minutes < 1 || minutes > 1439) {
    if (status) status.textContent = 'Type a number of minutes from 1 to 1439.';
    return;
  }
  if (state.timerPresets.length >= MAX_TIMER_PRESETS) {
    if (status) status.textContent = `You can keep ${MAX_TIMER_PRESETS} presets. Delete one first.`;
    return;
  }
  const name = nameInput.value.trim().slice(0, 20) || `${minutes} MIN`;
  state.timerPresets.push({ name, minutes });
  nameInput.value = '';
  minInput.value = '';
  save();
  renderPresets();
  if (status) status.textContent = `Saved "${name}".`;
}

function setDraftDuration(ms, persist = true) {
  const maxDuration = (23 * 3600 + 59 * 60 + 59) * 1000;
  timer.duration = clamp(ms, 1000, maxDuration);
  const total = Math.round(timer.duration / 1000);
  $('timerHours').value = Math.floor(total / 3600);
  $('timerMinutes').value = Math.floor((total % 3600) / 60);
  $('timerSeconds').value = total % 60;
  renderPresets();
  if (persist) save();
}

function startTimer() {
  unlockAudio();
  askNotifications();
  const ms = readDurationInputs();
  if (ms < 1000) {
    timerStatus('Set at least 1 second.');
    return;
  }
  if (state.timers.length >= MAX_TIMERS) {
    timerStatus(`You can run ${MAX_TIMERS} timers at once. Remove one first.`);
    return;
  }
  const item = normalizeTimer({
    id: uid(),
    duration: ms,
    remaining: ms,
    endsAt: Date.now() + ms,
    running: true,
    note: $('timerNote').value.trim(),
    urgency: $('timerUrgency').value,
    sound: $('timerSound').value,
    repeats: timer.repeats || 1,
    repeatIndex: 1,
    repeatBreak: (Number(timer.repeats) || 1) > 1 ? timer.repeatBreak || 0 : 0,
  });
  if (!item) return;
  timer.duration = item.duration;
  timer.note = item.note;
  state.timers.push(item);
  rememberTimerPreset(ms);
  timerStatus('');
  renderPresets();
  renderTimers();
  save();
  syncModules(true);
  if (typeof quickStartMark === 'function') quickStartMark('timer');
}

/* Start a timer from a palette capture like "timer 10 min for tea". */
function startCapturedTimer(plan) {
  if (!plan || !plan.durationMs) return false;
  if (state.timers.length >= MAX_TIMERS) {
    setTab('timer');
    timerStatus(`You can run ${MAX_TIMERS} timers at once. Remove one first.`);
    return false;
  }
  unlockAudio();
  askNotifications();
  const item = normalizeTimer({
    id: uid(),
    duration: plan.durationMs,
    remaining: plan.durationMs,
    endsAt: Date.now() + plan.durationMs,
    running: true,
    note: plan.note || '',
    urgency: '',
    sound: '',
  });
  if (!item) return false;
  state.timers.push(item);
  lastToolTab = 'timer';
  setTab('timer');
  timerStatus('');
  renderTimers();
  save();
  syncModules(true);
  if (typeof quickStartMark === 'function') quickStartMark('timer');
  toolToast(`Timer started: ${fmtClock(item.duration)}${item.note ? ` — ${item.note}` : ''}.`, 'good');
  return true;
}

function addTimerFromModule(ms) {
  const maxDuration = (23 * 3600 + 59 * 60 + 59) * 1000;
  const value = Number(ms);
  if (!Number.isFinite(value) || value < 1000) return;
  if (state.timers.length >= MAX_TIMERS) return;
  const duration = clamp(Math.round(value), 1000, maxDuration);
  const item = normalizeTimer({
    id: uid(),
    duration,
    remaining: duration,
    endsAt: Date.now() + duration,
    running: true,
    note: '',
    urgency: '',
    sound: '',
  });
  if (!item) return;
  unlockAudio();
  askNotifications();
  state.timers.push(item);
  renderTimers();
  save();
  if (typeof quickStartMark === 'function') quickStartMark('timer');
}

function toggleTimerItem(id) {
  const item = findTimer(id);
  if (!item) return;
  unlockAudio();
  askNotifications();
  if (item.running) {
    item.remaining = timerLeft(item);
    item.running = false;
    item.endsAt = null;
    if (item.fadeArmed) {
      item.fadeArmed = false;
      cancelFade('timer', item.id);
    }
  } else {
    if (item.remaining <= 0) item.remaining = item.phase === 'break' && item.repeatBreak ? item.repeatBreak * 60000 : item.duration;
    item.endsAt = Date.now() + item.remaining;
    item.running = true;
    item.fadeArmed = false;
  }
  renderTimers();
  save();
  syncModules(true);
}

function resetTimerItem(id) {
  const item = findTimer(id);
  if (!item) return;
  item.running = false;
  item.endsAt = null;
  item.remaining = item.duration;
  item.phase = 'work';
  item.repeatIndex = 1;
  item.fadeArmed = false;
  cancelFade('timer', id);
  renderTimers();
  save();
  syncModules(true);
}

function undoDeleteTimer(snapshot) {
  const oh = window.OverlayOverhaul;
  const next = oh && typeof oh.restoreTimerSnapshot === 'function' ? oh.restoreTimerSnapshot(state.timers, snapshot, Date.now(), MAX_TIMERS) : null;
  if (!next) {
    toolToast(`You can run ${MAX_TIMERS} timers at once. Undo needs one free slot.`, 'bad');
    return;
  }
  state.timers = next.map(normalizeTimer).filter(Boolean);
  renderTimers();
  save();
  syncModules(true);
  toolToast('Timer restored.', 'good');
}

function deleteTimerItem(id) {
  if (!findTimer(id)) return;
  const oh = window.OverlayOverhaul;
  const snapshot = oh && typeof oh.snapshotTimerForUndo === 'function' ? oh.snapshotTimerForUndo(state.timers, id, Date.now()) : null;
  state.timers = state.timers.filter((item) => item.id !== id);
  cancelFade('timer', id);
  renderTimers();
  save();
  syncModules(true);
  if (snapshot) {
    const note = snapshot.item.note ? `: ${snapshot.item.note}` : '';
    showToolUndo(`Timer deleted${note}.`, 'Undo delete', () => undoDeleteTimer(snapshot));
  }
}

function clearFinishedTimers() {
  const before = state.timers.length;
  state.timers = state.timers.filter((item) => item.running || timerLeft(item) > 0);
  timerStatus(before === state.timers.length ? 'No finished timers to clear.' : '');
  renderTimers();
  save();
  syncModules(true);
}

function finishTimer(item) {
  const usingFade = fadeKind === 'timer' && fadeAlarmId === item.id;
  if (usingFade) {
    fadeKind = null;
    fadeAlarmId = null;
  }
  const oh = window.OverlayOverhaul;
  const now = Date.now();
  const total = item.repeats || 1;
  const index = item.repeatIndex || 1;
  const wasBreak = item.phase === 'break';
  const note = item.note || (item.duration >= 60000 ? `Your ${fmtClock(item.duration)} timer is done.` : 'Your timer is done.');
  const step = oh && typeof oh.timerFinishStep === 'function' ? oh.timerFinishStep(item, now) : { action: 'done', followUp: null };
  /* A break between rounds starts now. */
  if (step.action === 'break') {
    if (usingFade && OVERLAY && OVERLAY.stopFade) OVERLAY.stopFade();
    item.phase = 'break';
    item.running = true;
    item.remaining = step.breakMs;
    item.endsAt = now + step.breakMs;
    item.fadeArmed = false;
    renderTimers();
    save();
    raiseAlert(
      'Break time',
      `${note} (round ${index} of ${total} done)`,
      false,
      'alert',
      { type: 'timer', id: item.id, urgency: item.urgency, sound: item.sound },
      `BREAK · ${index}/${total}`
    );
    return;
  }
  /* The next work round starts now: after a break, or back to back with no break. */
  if (step.action === 'round') {
    if (usingFade && OVERLAY && OVERLAY.stopFade) OVERLAY.stopFade();
    item.phase = 'work';
    item.repeatIndex = step.round;
    item.running = true;
    item.remaining = step.durationMs || item.duration;
    item.endsAt = now + item.remaining;
    item.fadeArmed = false;
    renderTimers();
    save();
    if (step.fromBreak || wasBreak) {
      raiseAlert(
        `Round ${step.round} of ${total} started`,
        note || 'Timer started',
        false,
        'alert',
        { type: 'timer', id: item.id, urgency: item.urgency, sound: item.sound },
        `TIMER · ${step.round}/${total}`
      );
    } else {
      raiseAlert(
        'Timer finished',
        `${note} (repeat ${step.round} of ${total})`,
        false,
        'alert',
        { type: 'timer', id: item.id, urgency: item.urgency, sound: item.sound },
        `TIMER · ${step.round}/${total}`
      );
    }
    return;
  }
  item.phase = 'work';
  item.running = false;
  item.endsAt = null;
  item.remaining = 0;
  item.fadeArmed = false;
  bumpStat('timersDone');
  const follow = step.followUp || null;
  if (follow && state.timers.length < MAX_TIMERS) {
    const next = normalizeTimer({
      id: uid(),
      duration: follow.durationMs,
      remaining: follow.durationMs,
      endsAt: now + follow.durationMs,
      running: true,
      note: follow.note,
      urgency: item.urgency,
      sound: item.sound,
    });
    if (next) state.timers.push(next);
  }
  renderTimers();
  save();
  syncModules(true);
  raiseAlert('Timer finished', total > 1 ? `${note} (last repeat done)` : note, usingFade, 'alert', { type: 'timer', id: item.id, urgency: item.urgency, sound: item.sound }, 'TIMER');
}

function renderTimers() {
  const list = $('timerList');
  if (!list) return;
  list.innerHTML = '';
  const sorted = state.timers.slice().sort((a, b) => {
    if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
    if (a.running !== b.running) return a.running ? -1 : 1;
    return timerLeft(a) - timerLeft(b);
  });
  const visible = sorted.filter((item) => matchesFilter(`${item.note || ''} ${fmtClock(item.duration)} ${item.running ? 'running' : 'paused'}`, filters.timers));
  if ($('timerEmpty')) {
    $('timerEmpty').hidden = visible.length > 0;
    $('timerEmpty').textContent = state.timers.length ? 'No timers match your search.' : 'No timers yet. Set a duration and start one.';
  }
  if ($('timerCount')) $('timerCount').textContent = String(state.timers.length);

  visible.forEach((item) => {
    const li = document.createElement('li');
    li.className = `item timer-row${item.running ? ' running' : ''}${item.pinned ? ' pinned' : ''}`;
    li.dataset.timer = item.id;
    const left = timerLeft(item);
    const oh = window.OverlayOverhaul;
    const isBreak = item.phase === 'break';
    const phaseTotal = isBreak && item.repeatBreak ? item.repeatBreak * 60000 : item.duration;
    const percent = phaseTotal ? clamp((left / phaseTotal) * 100, 0, 100) : 0;
    const urgency = alertUrgency('alert', item);
    const repeatText = oh && typeof oh.timerRepeatLabel === 'function' ? oh.timerRepeatLabel(item) : '';
    const endsText = oh && typeof oh.timerEndsLabel === 'function' ? oh.timerEndsLabel(item) : '';
    const followText = item.followUp > 0 && (item.running || left > 0) ? `then ${oh && typeof oh.followUpNote === 'function' ? oh.followUpNote(item.followUp) : 'Follow-up'} ${fmtClock(item.followUp * 60000)}` : '';
    const stateText = isBreak ? (item.running ? 'BREAK' : left > 0 ? 'BREAK PAUSED' : 'DONE') : item.running ? 'RUNNING' : left > 0 ? 'PAUSED' : 'DONE';
    const keep = (fn) => keepRowFocus(list, fn);
    li.innerHTML = `
      <div class="grow timer-main">
        <div class="timer-line">
          <span class="timer-time">${fmtClock(left)}</span>
          <span class="timer-state">${stateText}</span>
          ${endsText ? `<span class="timer-end">${esc(endsText)}</span>` : ''}
          ${urgency !== 'mild' ? `<span class="timer-tag" data-urgency="${urgency}">${urgency === 'red' ? 'RED ALERT' : 'ALERT'}</span>` : ''}
          ${repeatText ? `<span class="timer-rep" title="${isBreak ? 'Break between rounds' : `Repeat round ${item.repeatIndex || 1} of ${item.repeats}`}">${esc(repeatText)}</span>` : ''}
          ${followText ? `<span class="timer-rep" title="Follow-up timer starts when this timer ends">${esc(followText)}</span>` : ''}
        </div>
        ${item.note ? `<div class="item-note" title="${esc(item.note)}">${esc(item.note)}</div>` : ''}
        <div class="timer-progress" aria-hidden="true"><span style="width:${percent}%"></span></div>
        <details class="row-opts"${optsOpenAttr('timer', item.id)}>
          <summary>Options</summary>
          <div class="item-config">
            <select data-field="urgency" aria-label="Urgency for this timer">${urgencyOptions(item.urgency)}</select>
            <select data-field="sound" aria-label="Sound for this timer">${soundOptions(item.sound)}</select>
            <select data-field="followUp" aria-label="Follow-up timer after this one" title="Follow-up timer">${followUpOptions(item.followUp)}</select>
          </div>
        </details>
      </div>
      <div class="timer-actions" role="group" aria-label="Timer actions">
        <button class="row-btn" type="button" data-act="toggle" title="${item.running ? 'Pause' : 'Resume'}" aria-label="${item.running ? 'Pause timer' : 'Resume timer'}">${item.running ? 'Pause' : 'Resume'}</button>
        <button class="row-btn" type="button" data-act="add1" title="Add 1 minute" aria-label="Add 1 minute to this timer">+1</button>
        <button class="row-btn" type="button" data-act="add5" title="Add 5 minutes" aria-label="Add 5 minutes to this timer">+5</button>
        <button class="row-btn" type="button" data-act="duplicate" title="Duplicate timer" aria-label="Duplicate timer">Copy</button>
        <button class="row-btn" type="button" data-act="pin" title="${item.pinned ? 'Unpin' : 'Pin to top'}" aria-label="${item.pinned ? 'Unpin timer' : 'Pin timer'}" aria-pressed="${Boolean(item.pinned)}">${item.pinned ? 'Unpin' : 'Pin'}</button>
        <button class="row-btn" type="button" data-act="reset" title="Reset timer" aria-label="Reset timer">Reset</button>
        <button class="row-btn danger" type="button" data-act="delete" title="Delete timer" aria-label="Delete timer">Delete</button>
      </div>`;

    li.querySelector('[data-field="urgency"]').value = item.urgency;
    li.querySelector('[data-field="sound"]').value = item.sound;
    li.querySelector('[data-field="followUp"]').value = String(item.followUp || 0);
    bindRowOpts(li, 'timer', item.id);
    li.querySelector('[data-field="urgency"]').addEventListener('change', keep((event) => {
      item.urgency = URGENCY_LEVELS.includes(event.target.value) ? event.target.value : '';
      save();
      renderTimers();
    }));
    li.querySelector('[data-field="sound"]').addEventListener('change', (event) => {
      item.sound = event.target.value;
      save();
    });
    li.querySelector('[data-field="followUp"]').addEventListener('change', keep((event) => {
      item.followUp = clamp(Math.floor(Number(event.target.value) || 0), 0, 240);
      save();
      renderTimers();
    }));
    li.querySelector('[data-act="toggle"]').addEventListener('click', keep(() => toggleTimerItem(item.id)));
    li.querySelector('[data-act="add1"]').addEventListener('click', keep(() => extendTimerItem(item.id, 1)));
    li.querySelector('[data-act="add5"]').addEventListener('click', keep(() => extendTimerItem(item.id, 5)));
    li.querySelector('[data-act="duplicate"]').addEventListener('click', keep(() => duplicateTimerItem(item.id)));
    li.querySelector('[data-act="reset"]').addEventListener('click', keep(() => resetTimerItem(item.id)));
    li.querySelector('[data-act="delete"]').addEventListener('click', keep(() => deleteTimerItem(item.id)));
    li.querySelector('[data-act="pin"]').addEventListener('click', keep(() => {
      item.pinned = !item.pinned;
      save();
      renderTimers();
    }));
    list.append(li);
  });
  renderBar();
  if (window.OverlayOverhaulUI && typeof window.OverlayOverhaulUI.refreshTimerStatus === 'function') window.OverlayOverhaulUI.refreshTimerStatus();
}

function extendTimerItem(id, minutes) {
  const item = state.timers.find((t) => t.id === id);
  if (!item) return;
  const mins = clamp(Math.round(Number(minutes) || 0), 1, 180);
  const add = mins * 60000;
  if (item.phase === 'break') {
    if (item.running && item.endsAt) item.endsAt += add;
    else item.remaining = timerLeft(item) + add;
    item.repeatBreak = clamp((item.repeatBreak || 1) + mins, 1, 60);
  } else {
    item.duration = Math.min(24 * 3600000, item.duration + add);
    if (item.running) {
      item.endsAt += add;
      item.remaining = Math.max(0, item.endsAt - Date.now());
    } else {
      item.remaining = timerLeft(item) + add;
    }
  }
  save();
  renderTimers();
  updateBarLabels();
}

function duplicateTimerItem(id) {
  const item = state.timers.find((t) => t.id === id);
  if (!item || state.timers.length >= MAX_TIMERS) return;
  const copy = {
    id: uid(),
    duration: item.duration,
    remaining: item.duration,
    running: false,
    endsAt: null,
    note: item.note,
    urgency: item.urgency,
    sound: item.sound,
    repeats: item.repeats,
    repeatIndex: 1,
    repeatBreak: item.repeatBreak,
    phase: 'work',
    followUp: item.followUp,
    pinned: false,
    fadeArmed: false,
  };
  state.timers.push(copy);
  save();
  renderTimers();
  updateBarLabels();
}

function updateTimerRows() {
  const now = Date.now();
  state.timers.forEach((item) => {
    if (!item.running) return;
    const row = document.querySelector(`[data-timer="${item.id}"]`);
    if (!row) return;
    const left = timerLeft(item, now);
    const timeEl = row.querySelector('.timer-time');
    if (timeEl) timeEl.textContent = fmtClock(left);
    const fill = row.querySelector('.timer-progress span');
    const phaseTotal = item.phase === 'break' && item.repeatBreak ? item.repeatBreak * 60000 : item.duration;
    if (fill) fill.style.width = `${phaseTotal ? clamp((left / phaseTotal) * 100, 0, 100) : 0}%`;
  });
}

function tickTimers() {
  let finished = false;
  let running = false;
  state.timers.forEach((item) => {
    if (!item.running || !item.endsAt) return;
    running = true;
    const left = item.endsAt - Date.now();
    if (left <= 0) {
      finishTimer(item);
      finished = true;
    } else {
      item.remaining = left;
    }
  });
  if (!finished) updateTimerRows();
  if (running || finished) updateBarLabels();
  maybeFadeTimer();
}

/* ---------- Alarms ---------- */

function addAlarmFromModule(time) {
  const value = String(time || '');
  if (!ALARM_TIME_RE.test(value) || state.alarms.length >= MAX_ALARMS) return;
  state.alarms.push({
    id: uid(),
    time: value,
    label: '',
    note: '',
    enabled: true,
    lastFired: null,
    fadeSlot: null,
    urgency: '',
    sound: '',
    days: [],
  });
  unlockAudio();
  askNotifications();
  save();
  renderAlarms();
}

function renderAlarms() {
  const list = $('alarmList');
  list.innerHTML = '';
  const visibleAlarms = state.alarms
    .slice()
    .sort((a, b) => a.time.localeCompare(b.time))
    .filter((alarm) => matchesFilter(`${alarm.label || ''} ${alarm.note || ''} ${prettyTime(alarm.time)} ${alarmDaysText(alarm)}`, filters.alarms));
  $('alarmEmpty').hidden = visibleAlarms.length > 0;
  $('alarmEmpty').textContent = state.alarms.length ? 'No alarms match your search.' : 'No alarms. Add one above.';

  visibleAlarms.forEach((alarm) => {
      const li = document.createElement('li');
      li.className = `item${alarm.enabled ? '' : ' off'}`;
      li.dataset.alarm = alarm.id;
      const keep = (fn) => keepRowFocus(list, fn);
      const nextRing = alarm.enabled && window.OverlayOverhaul && typeof OverlayOverhaul.nextAlarmLabel === 'function' ? OverlayOverhaul.nextAlarmLabel(alarm, new Date()) : '';
      const metaText = `${prettyTime(alarm.time)} · ${alarmDaysText(alarm)}${nextRing ? ` · Next: ${nextRing}` : ''}`;
      li.innerHTML = `
        <div class="grow">
          <div class="item-title" title="${esc(alarm.label || 'Alarm')}">${esc(alarm.label || 'Alarm')}</div>
          <div class="item-meta" title="${esc(metaText)}">${esc(metaText)}</div>
          ${alarm.note ? `<div class="item-note" title="${esc(alarm.note)}">${esc(alarm.note)}</div>` : ''}
          <details class="row-opts"${optsOpenAttr('alarm', alarm.id)}>
            <summary>Options</summary>
            <div class="item-config">
              <label class="opt-time"><span>Time</span><input type="time" data-field="time" value="${esc(alarm.time)}" aria-label="Alarm time" /></label>
              <select data-field="urgency" aria-label="Urgency for this alarm">${urgencyOptions(alarm.urgency)}</select>
              <select data-field="sound" aria-label="Sound for this alarm">${soundOptions(alarm.sound)}</select>
            </div>
          </details>
        </div>
        <button class="switch${alarm.enabled ? ' on' : ''}" type="button" data-act="toggle" aria-pressed="${alarm.enabled}" aria-label="${alarm.enabled ? 'Turn off alarm' : 'Turn on alarm'}" title="${alarm.enabled ? 'Turn off alarm' : 'Turn on alarm'}"><span></span></button>
        <button class="icon-btn tiny" type="button" data-act="delete" aria-label="Delete alarm" title="Delete alarm">
          <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>
        </button>`;

      li.querySelector('[data-field="urgency"]').value = alarm.urgency;
      li.querySelector('[data-field="sound"]').value = alarm.sound;
      bindRowOpts(li, 'alarm', alarm.id);
      li.querySelector('[data-field="time"]').addEventListener('change', keep((event) => {
        const ohAlarm = window.OverlayOverhaul;
        const okTime = ohAlarm && typeof ohAlarm.applyAlarmTime === 'function' ? ohAlarm.applyAlarmTime(alarm, event.target.value) : false;
        if (!okTime) {
          event.target.value = alarm.time;
          return;
        }
        cancelFade('alarm', alarm.id);
        save();
        renderAlarms();
      }));
      li.querySelector('[data-field="urgency"]').addEventListener('change', (event) => {
        alarm.urgency = URGENCY_LEVELS.includes(event.target.value) ? event.target.value : '';
        save();
      });
      li.querySelector('[data-field="sound"]').addEventListener('change', (event) => {
        alarm.sound = event.target.value;
        save();
      });
      li.querySelector('.switch').addEventListener('click', keep(() => {
        alarm.enabled = !alarm.enabled;
        if (!alarm.enabled) cancelFade('alarm', alarm.id);
        save();
        renderAlarms();
      }));
      li.querySelector('.icon-btn').addEventListener('click', keep(() => {
        cancelFade('alarm', alarm.id);
        state.alarms = state.alarms.filter((item) => item.id !== alarm.id);
        save();
        renderAlarms();
      }));
      list.append(li);
    });
}

function alarmDaysText(alarm) {
  return Array.isArray(alarm.days) && alarm.days.length ? alarm.days.map((day) => WEEKDAYS[day] || '').filter(Boolean).join(' ') : 'every day';
}

function checkAlarms() {
  const now = new Date();
  const ohAlarm = window.OverlayOverhaul;
  const clock = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  const fallbackSlot = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()} ${clock}`;
  const weekday = now.getDay();
  state.alarms.forEach((alarm) => {
    let slot = null;
    if (ohAlarm && typeof ohAlarm.alarmDueSlot === 'function') {
      /* Ring up to 3 minutes late so a slow tick or a short sleep does not skip the alarm. */
      slot = ohAlarm.alarmDueSlot(alarm, now, 3 * 60000);
    } else if (alarm.enabled && alarm.time === clock && alarm.lastFired !== fallbackSlot && (!Array.isArray(alarm.days) || !alarm.days.length || alarm.days.includes(weekday))) {
      slot = fallbackSlot;
    }
    if (!slot) return;
    alarm.lastFired = slot;
    bumpStat('alarmsFired');
    save();
    const usingFade = fadeKind === 'alarm' && fadeAlarmId === alarm.id;
    if (usingFade) {
      fadeKind = null;
      fadeAlarmId = null;
    }
    const message = alarm.note || alarm.label || `It is ${prettyTime(alarm.time)}`;
    raiseAlert('Alarm', message, usingFade, 'alert', { type: 'alarm', id: alarm.id, urgency: alarm.urgency, sound: alarm.sound }, prettyTime(alarm.time));
  });
}

/* ---------- Stopwatch ---------- */

function startQuickTimer() {
  const minutes = clamp(Math.round(Number(settings.quick.minutes) || 5), 1, MAX_QUICK_MINUTES);
  if (state.timers.length >= MAX_TIMERS) {
    setTab('timer');
    timerStatus(`You can run ${MAX_TIMERS} timers at once. Remove one first.`);
    return;
  }
  unlockAudio();
  askNotifications();
  const duration = minutes * 60000;
  const item = normalizeTimer({
    id: uid(),
    duration,
    remaining: duration,
    endsAt: Date.now() + duration,
    running: true,
    note: 'Quick timer',
    urgency: '',
    sound: '',
  });
  if (!item) return;
  state.timers.push(item);
  lastToolTab = 'timer';
  setTab('timer');
  timerStatus('');
  renderTimers();
  save();
  syncModules(true);
  if (typeof quickStartMark === 'function') quickStartMark('timer');
}

function swElapsed(now = Date.now()) {
  return sw.elapsed + (sw.running && sw.startedAt ? Math.max(0, now - sw.startedAt) : 0);
}

let swFrameId = 0;
function stopwatchFrame() {
  swFrameId = 0;
  if (!sw.running) return;
  renderStopwatch();
  swFrameId = requestAnimationFrame(stopwatchFrame);
}
function drawStopwatch() {
  renderStopwatch();
  if (sw.running && !swFrameId) swFrameId = requestAnimationFrame(stopwatchFrame);
}

function toggleStopwatch() {
  unlockAudio();
  askNotifications();
  if (sw.running) {
    sw.elapsed = swElapsed();
    sw.running = false;
    sw.startedAt = null;
    if (swPassthrough && OVERLAY) {
      OVERLAY.setPassthrough(false);
      swPassthrough = false;
    }
    if (swMinimized && OVERLAY) {
      OVERLAY.restore();
      swMinimized = false;
    }
  } else {
    sw.startedAt = Date.now();
    sw.running = true;
    if (OVERLAY) {
      if (settings.stopwatch.onStart === 'minimize') {
        OVERLAY.minimize();
        swMinimized = true;
      } else if (settings.stopwatch.onStart === 'passthrough') {
        OVERLAY.setPassthrough(true);
        swPassthrough = true;
      }
    }
  }
  drawStopwatch();
  save();
}

function lapStopwatch() {
  if (!sw.running || sw.laps.length >= MAX_LAPS) return;
  sw.laps.push({ n: sw.laps.length + 1, total: swElapsed() });
  renderLaps();
  save();
}

let swResetUndo = null;

function undoStopwatchReset() {
  const snap = swResetUndo;
  swResetUndo = null;
  if (!snap) return;
  sw.elapsed = snap.elapsed;
  sw.running = Boolean(snap.running);
  sw.startedAt = sw.running ? Date.now() : null;
  sw.laps = snap.laps.map((lap) => ({ n: lap.n, total: lap.total }));
  sw.sessions = snap.sessions.slice();
  swPassthrough = Boolean(snap.passthrough);
  swMinimized = Boolean(snap.minimized);
  drawStopwatch();
  renderLaps();
  renderHistory();
  save();
  toolToast('Stopwatch reset undone.', 'good');
}

function resetStopwatch() {
  const total = swElapsed();
  const hadContent = total > 0 || sw.elapsed > 0 || sw.laps.length > 0;
  const snapshot = {
    elapsed: total,
    running: Boolean(sw.running),
    laps: sw.laps.map((lap) => ({ n: lap.n, total: lap.total })),
    sessions: sw.sessions.slice(),
    passthrough: swPassthrough,
    minimized: swMinimized,
  };
  if (total > 0) {
    sw.sessions.unshift({ id: uid(), total, endedAt: new Date().toISOString(), laps: sw.laps.length });
    sw.sessions = sw.sessions.slice(0, 30);
  }
  sw.running = false;
  sw.startedAt = null;
  sw.elapsed = 0;
  sw.laps = [];
  if (swPassthrough && OVERLAY) {
    OVERLAY.setPassthrough(false);
    swPassthrough = false;
  }
  if (swMinimized && OVERLAY) {
    OVERLAY.restore();
    swMinimized = false;
  }
  drawStopwatch();
  renderLaps();
  renderHistory();
  save();
  if (hadContent) {
    swResetUndo = snapshot;
    showToolUndo('Stopwatch reset.', 'Undo reset', () => undoStopwatchReset());
  }
}

function setStopwatchTarget(minutesValue) {
  const minutes = clamp(Math.round(Number(minutesValue) || 0), 0, 1440);
  sw.target = minutes * 60000;
  save();
  drawStopwatch();
}

function renderStopwatch() {
  const ms = swElapsed();
  $('swText').textContent = fmtStopwatch(ms);
  const start = $('swStart');
  start.textContent = sw.running ? 'Pause' : sw.elapsed > 0 || sw.laps.length > 0 ? 'Resume' : 'Start';
  start.classList.toggle('running', sw.running);
  $('swSub').textContent = sw.running ? 'RUNNING' : ms > 0 ? 'PAUSED' : 'READY';
  const targetLabel = $('swTargetLabel');
  if (targetLabel) {
    const ohTarget = window.OverlayOverhaul;
    const text = ohTarget && typeof ohTarget.stopwatchTargetLabel === 'function' ? ohTarget.stopwatchTargetLabel(ms, sw.target) : '';
    targetLabel.textContent = text;
    targetLabel.hidden = !text;
  }
  $('swLap').disabled = !sw.running;
  $('swReset').disabled = !sw.running && ms === 0 && sw.laps.length === 0;
}

function lapTimes() {
  let prev = 0;
  return sw.laps.map((lap) => {
    const total = Math.max(0, Number(lap.total) || 0);
    const time = Math.max(0, total - prev);
    prev = Math.max(prev, total);
    return { n: lap.n, total, time };
  });
}

function lapStatsHtml(laps) {
  if (!laps.length) return '';
  const times = laps.map((lap) => lap.time);
  const fast = Math.min(...times);
  const slow = Math.max(...times);
  const avg = times.reduce((sum, value) => sum + value, 0) / times.length;
  return `<span>Fastest <b>${fmtStopwatch(fast)}</b></span><span>Slowest <b>${fmtStopwatch(slow)}</b></span><span>Average <b>${fmtStopwatch(avg)}</b></span>`;
}

function renderLaps() {
  const list = $('lapList');
  list.innerHTML = '';
  $('lapEmpty').hidden = sw.laps.length > 0;
  const laps = lapTimes();
  const stats = $('lapStats');
  if (stats) {
    stats.innerHTML = lapStatsHtml(laps);
    stats.hidden = laps.length === 0;
  }
  if ($('copyLaps')) $('copyLaps').hidden = laps.length === 0;
  sw.laps
    .slice()
    .reverse()
    .forEach((lap) => {
      const li = document.createElement('li');
      li.className = 'item lap';
      li.innerHTML = `<span class="lap-no">LAP ${esc(lap.n)}</span><span class="lap-time">${fmtStopwatch(lap.total)}</span>`;
      list.append(li);
    });
}

function copyLapTimes() {
  const laps = lapTimes();
  if (!laps.length) return;
  const total = laps[laps.length - 1].total;
  const lines = [`Overlay laps - ${laps.length} ${laps.length === 1 ? 'lap' : 'laps'} - total ${fmtStopwatch(total)}`];
  laps.forEach((lap) => {
    lines.push(`LAP ${lap.n}  ${fmtStopwatch(lap.total)}  (lap ${fmtStopwatch(lap.time)})`);
  });
  copyNoteText(lines.join('\n'));
}

function renderHistory() {
  const list = $('historyList');
  list.innerHTML = '';
  $('historyEmpty').hidden = sw.sessions.length > 0;
  $('clearHistory').hidden = sw.sessions.length === 0;
  sw.sessions.forEach((session) => {
    const li = document.createElement('li');
    li.className = 'item';
    li.innerHTML = `
      <div class="grow">
        <div class="item-title">${fmtStopwatch(session.total)}</div>
        <div class="item-meta">${historyDate(session.endedAt)}${session.laps ? ` · ${session.laps} ${session.laps === 1 ? 'lap' : 'laps'}` : ''}</div>
      </div>`;
    list.append(li);
  });
}

/* ---------- Reminders ---------- */

function renderReminders() {
  const list = $('reminderList');
  list.innerHTML = '';
  $('reminderEmpty').hidden = state.reminders.length > 0;

  const sorted = state.reminders.slice().sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    if (a.nextDue && b.nextDue) return new Date(a.nextDue) - new Date(b.nextDue);
    if (a.nextDue) return -1;
    if (b.nextDue) return 1;
    return 0;
  });
  let shown = 0;
  const badges = window.OverlayOverhaul && typeof OverlayOverhaul.reminderDayBadges === 'function' ? OverlayOverhaul.reminderDayBadges(state.reminders) : [];
  const badgeById = new Map(badges.map((b) => [b.id, b.label]));

  sorted.forEach((reminder) => {
    const next = reminder.nextDue ? new Date(reminder.nextDue) : null;
    const overdue = Boolean(!reminder.done && next && next.getTime() < Date.now());
    const repeatText = repeatDescription(reminder.repeat);
    let meta = 'No due time';
    if (next) {
      if (overdue) meta = `Overdue · ${dueLabel(next)}`;
      else if (repeatText) meta = `${repeatText} · next ${dueLabel(next)}`;
      else meta = `Due ${dueLabel(next)}`;
    } else if (repeatText) {
      meta = repeatText;
    }
    if (reminder.delivery === 'return') meta += ' · on return';
    if (!matchesFilter(`${reminder.text} ${meta}`, filters.reminders)) return;
    shown += 1;

    const li = document.createElement('li');
    li.className = `item${reminder.done ? ' done' : ''}${overdue ? ' overdue' : ''}`;
    li.dataset.reminder = reminder.id;
    const keep = (fn) => keepRowFocus(list, fn);
    li.innerHTML = `
      <button class="check" type="button" data-act="toggle" aria-pressed="${reminder.done}" aria-label="${reminder.done ? 'Mark as not done' : 'Mark as done'}">${reminder.done ? '✓' : ''}</button>
      <div class="grow">
        <div class="item-title" title="${esc(reminder.text)}">${esc(reminder.text)}${!reminder.done && badgeById.has(reminder.id) ? ` <span class="item-badge">${esc(badgeById.get(reminder.id))}</span>` : ''}</div>
        <div class="item-meta" title="${esc(meta)}">${meta}</div>
        <details class="row-opts"${optsOpenAttr('reminder', reminder.id)}>
          <summary>Options</summary>
          <div class="item-config">
            <select data-field="urgency" aria-label="Urgency for this reminder">${urgencyOptions(reminder.urgency)}</select>
            <select data-field="sound" aria-label="Sound for this reminder">${soundOptions(reminder.sound)}</select>
          </div>
        </details>
      </div>
      <button class="icon-btn tiny" type="button" data-act="delete" aria-label="Delete reminder" title="Delete reminder">
        <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>
      </button>`;

    li.querySelector('[data-field="urgency"]').value = reminder.urgency;
    li.querySelector('[data-field="sound"]').value = reminder.sound;
    bindRowOpts(li, 'reminder', reminder.id);
    li.querySelector('[data-field="urgency"]').addEventListener('change', (event) => {
      reminder.urgency = URGENCY_LEVELS.includes(event.target.value) ? event.target.value : '';
      save();
    });
    li.querySelector('[data-field="sound"]').addEventListener('change', (event) => {
      reminder.sound = event.target.value;
      save();
    });
    li.querySelector('.check').addEventListener('click', keep(() => {
      reminder.done = !reminder.done;
      reminder.notified = reminder.done;
      if (reminder.done) bumpStat('remindersDone');
      save();
      renderReminders();
    }));
    li.querySelector('.icon-btn').addEventListener('click', keep(() => {
      state.reminders = state.reminders.filter((item) => item.id !== reminder.id);
      save();
      renderReminders();
    }));
    list.append(li);
  });
  $('reminderEmpty').hidden = shown > 0;
  $('reminderEmpty').textContent = state.reminders.length ? 'No reminders match your search.' : 'No reminders yet.';
}

function checkReminders() {
  const now = Date.now();
  let changed = false;
  state.reminders.forEach((reminder) => {
    if (reminder.done || !reminder.nextDue || reminder.notified) return;
    if (reminder.delivery === 'return' && (away || !idleChecked)) return;
    if (new Date(reminder.nextDue).getTime() > now) return;
    reminder.notified = true;
    reminder.lastFired = reminder.nextDue;
    changed = true;
    raiseAlert('Reminder', reminder.text, false, 'reminder', { type: 'reminder', id: reminder.id, urgency: reminder.urgency, sound: reminder.sound }, 'REMINDER');
    if (reminder.repeat && reminder.repeat.type !== 'none') {
      const next = computeNext(reminder, now);
      reminder.nextDue = next ? next.toISOString() : null;
      reminder.notified = !next;
    }
  });
  if (changed) {
    save();
    renderReminders();
  }
}

/* ---------- Idle detection ---------- */

async function pollIdle() {
  if (!OVERLAY || !OVERLAY.getIdleTime) return;
  try {
    const seconds = Number(await OVERLAY.getIdleTime());
    idleSeconds = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
    idleChecked = true;
    const threshold = clamp(Number(settings.awayHours) || 4, 1, 24) * 3600;
    const wasAway = away;
    away = idleSeconds >= threshold;
    renderIdleStatus();
    if (wasAway && !away) checkReminders();
  } catch (err) {
    /* idle time is optional */
  }
}

function renderIdleStatus() {
  const el = $('idleStatus');
  if (!el) return;
  if (!OVERLAY) {
    el.textContent = 'Idle detection works in the desktop app only.';
    el.classList.remove('bad');
    return;
  }
  if (!idleChecked) {
    el.textContent = 'Checking idle time…';
    return;
  }
  const minutes = Math.floor(idleSeconds / 60);
  const idleText = minutes < 1 ? 'less than a minute' : minutes < 60 ? `${minutes} minutes` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
  el.textContent = `${away ? 'Away' : 'Active'} · no input for ${idleText}.`;
  el.classList.toggle('bad', away);
}

/* ---------- Repeat picker ---------- */

function buildMonthPicker() {
  const host = $('monthPicker');
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const first = new Date(year, month, 1);
  const days = new Date(year, month + 1, 0).getDate();
  const labels = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

  let html = labels.map((label) => `<span class="cal-dow">${label}</span>`).join('');
  for (let i = 0; i < first.getDay(); i += 1) html += '<span class="cal-day blank"></span>';
  for (let day = 1; day <= days; day += 1) {
    html += `<button type="button" class="cal-day" data-day="${day}" aria-pressed="false">${day}</button>`;
  }
  host.innerHTML = html;

  $('monthCaption').textContent = `Days of the month · ${now.toLocaleDateString([], { month: 'long', year: 'numeric' })}`;
  host.querySelectorAll('button[data-day]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const day = Number(btn.dataset.day);
      const index = repeatDraft.monthDays.indexOf(day);
      if (index >= 0) repeatDraft.monthDays.splice(index, 1);
      else repeatDraft.monthDays.push(day);
      btn.classList.toggle('on');
      btn.setAttribute('aria-pressed', String(btn.classList.contains('on')));
    });
  });
}

function syncRepeatPicker() {
  document.querySelectorAll('#weekdayPicker button').forEach((btn) => {
    const on = repeatDraft.weekdays.includes(Number(btn.dataset.day));
    btn.classList.toggle('on', on);
    btn.setAttribute('aria-pressed', String(on));
  });
  document.querySelectorAll('#monthPicker button[data-day]').forEach((btn) => {
    const on = repeatDraft.monthDays.includes(Number(btn.dataset.day));
    btn.classList.toggle('on', on);
    btn.setAttribute('aria-pressed', String(on));
  });
}

/* Other scripts toggle the .on class on day chips; mirror it to aria-pressed. */
if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('click', (event) => {
    const btn = event.target && event.target.closest ? event.target.closest('#weekdayPicker button[data-day], #alarmDays button[data-day], #monthPicker button[data-day]') : null;
    if (!btn) return;
    btn.setAttribute('aria-pressed', String(btn.classList.contains('on')));
  });
}

function resetRepeatDraft() {
  repeatDraft.weekdays = [];
  repeatDraft.monthDays = [];
  $('reminderRepeat').value = 'none';
  $('customRepeat').hidden = true;
  syncRepeatPicker();
}

function readRepeatForm() {
  const type = $('reminderRepeat').value;
  const repeat = { type, weekdays: [], monthDays: [] };
  if (type === 'custom') {
    repeat.weekdays = repeatDraft.weekdays.slice().sort((a, b) => a - b);
    repeat.monthDays = repeatDraft.monthDays.slice().sort((a, b) => a - b);
  }
  return repeat;
}

/* ---------- Tone editor ---------- */

function buildMelodyEditor() {
  const host = $('melodySteps');
  host.innerHTML = '';
  melodyDraft.forEach((note, index) => {
    const select = document.createElement('select');
    select.setAttribute('aria-label', `Note ${index + 1}`);
    NOTE_KEYS.forEach((key) => {
      const option = document.createElement('option');
      option.value = key;
      option.textContent = key === 'rest' ? '—' : key;
      select.append(option);
    });
    select.value = note;
    select.addEventListener('change', () => {
      melodyDraft[index] = select.value;
      unlockAudio();
      const freq = NOTE_FREQ[select.value];
      if (freq) playNote(freq, 0.12, 0.06, $('melodyWave').value);
    });
    host.append(select);
  });
}

function readMelodyDraft() {
  const notes = Array.from($('melodySteps').querySelectorAll('select')).map((select) => select.value);
  const speed = Number($('melodySpeed').value) || 0.2;
  const wave = WAVES.includes($('melodyWave').value) ? $('melodyWave').value : 'sine';
  return { notes, speed, wave };
}

const TONE_EDITOR_DEFAULT = ['C5', 'E5', 'G5', 'C6', 'rest', 'rest', 'rest', 'rest'];
const TONE_SPEEDS = ['0.12', '0.2', '0.32'];

function finishToneEdit() {
  toneEditId = null;
  melodyDraft = TONE_EDITOR_DEFAULT.slice();
  buildMelodyEditor();
  if ($('melodyWave')) $('melodyWave').value = 'sine';
  if ($('melodySpeed')) {
    const speedSel = $('melodySpeed');
    Array.from(speedSel.options).forEach((opt) => {
      if (!TONE_SPEEDS.includes(opt.value)) opt.remove();
    });
    speedSel.value = '0.2';
  }
  if ($('melodyName')) $('melodyName').value = '';
  if ($('toneEditHint')) {
    $('toneEditHint').hidden = true;
    $('toneEditHint').textContent = '';
  }
  if ($('toneEditCancel')) $('toneEditCancel').hidden = true;
  if ($('melodySave')) $('melodySave').textContent = 'Save tone';
}

function toneEditKey(note) {
  const keys = NOTE_KEYS.filter((key) => key !== 'rest');
  if (keys.includes(note) || note === 'rest') return note;
  if (typeof note === 'number' && Number.isFinite(note)) {
    let best = 'rest';
    let diff = Infinity;
    keys.forEach((key) => {
      const d = Math.abs((NOTE_FREQ[key] || 0) - note);
      if (d < diff) {
        diff = d;
        best = key;
      }
    });
    if (diff <= 40) return best;
  }
  return 'rest';
}

function startEditTone(id) {
  const sound = settings.sounds.custom.find((item) => item.id === id);
  if (!sound) return;
  toneEditId = sound.id;
  melodyDraft = (Array.isArray(sound.notes) && sound.notes.length ? sound.notes : ['rest']).slice(0, 64).map(toneEditKey);
  while (melodyDraft.length < 8) melodyDraft.push('rest');
  buildMelodyEditor();
  if ($('melodyWave')) $('melodyWave').value = WAVES.includes(sound.wave) ? sound.wave : 'sine';
  if ($('melodySpeed')) {
    const speedSel = $('melodySpeed');
    const speed = Number(sound.speed) || 0.2;
    const exact = String(speed);
    if (!Array.from(speedSel.options).some((opt) => Number(opt.value) === speed)) {
      const opt = document.createElement('option');
      opt.value = exact;
      opt.textContent = `${Math.round(speed * 1000)} ms`;
      speedSel.append(opt);
    }
    speedSel.value = Array.from(speedSel.options).find((opt) => Number(opt.value) === speed).value;
  }
  if ($('melodyName')) $('melodyName').value = sound.name || '';
  if ($('toneEditHint')) {
    $('toneEditHint').hidden = false;
    $('toneEditHint').textContent = `Editing "${sound.name || 'Tone'}". Save tone updates it.`;
  }
  if ($('toneEditCancel')) $('toneEditCancel').hidden = false;
  if ($('melodySave')) $('melodySave').textContent = 'Update tone';
  if (state.tab !== 'tones') setTab('tones');
  $('soundStatus').textContent = `Editing "${sound.name || 'Tone'}". Change what you want, then press Update tone.`;
  if ($('melodyName')) $('melodyName').focus();
}

function renderCustomSounds() {
  const list = $('customSoundList');
  list.innerHTML = '';
  $('customSoundEmpty').hidden = settings.sounds.custom.length > 0;
  settings.sounds.custom.forEach((sound) => {
    const li = document.createElement('li');
    li.className = `item${toneEditId === sound.id ? ' editing' : ''}`;
    li.innerHTML = `
      <div class="grow">
        <div class="item-title" title="${esc(sound.name)}">${esc(sound.name)}</div>
        <div class="item-meta">${sound.notes.filter((n) => n !== 'rest').length} notes · ${Math.round(sound.speed * 1000)} ms · ${sound.wave || 'sine'}</div>
      </div>
      <button class="btn slim" type="button" data-act="edit" aria-label="Edit tone ${esc(sound.name)}">Edit</button>
      <button class="icon-btn tiny" type="button" aria-label="Play tone">
        <svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
      </button>
      <button class="icon-btn tiny" type="button" aria-label="Delete tone">
        <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>
      </button>`;

    const [playBtn, deleteBtn] = li.querySelectorAll('.icon-btn');
    const editBtn = li.querySelector('[data-act="edit"]');
    editBtn.addEventListener('click', () => startEditTone(sound.id));
    playBtn.addEventListener('click', () => playMelody(sound.notes, sound.speed, { wave: sound.wave }));
    deleteBtn.addEventListener('click', () => {
      settings.sounds.custom = settings.sounds.custom.filter((item) => item.id !== sound.id);
      if (settings.sounds.alert === sound.id) settings.sounds.alert = 'default';
      if (settings.sounds.reminder === sound.id) settings.sounds.reminder = 'default';
      if (toneEditId === sound.id) finishToneEdit();
      save();
      renderSettings();
      $('soundStatus').textContent = `Deleted "${sound.name}".`;
      if (state.tab !== 'tones') setTab('tones');
    });
    list.append(li);
  });
}

function renderUrgencySelects() {
  const defaults = [
    ['mild', 'Mild · popup and normal sound'],
    ['alert', 'Alert · red edge and louder sound'],
    ['red', 'RED ALERT · full screen'],
  ];
  [
    ['urgencyTimer', 'timer'],
    ['urgencyAlarm', 'alarm'],
    ['urgencyReminder', 'reminder'],
  ].forEach(([id, kind]) => {
    const select = $(id);
    if (!select) return;
    select.innerHTML = defaults.map(([value, label]) => `<option value="${value}">${label}</option>`).join('');
    select.value = settings.urgency[kind];
  });
  ['timerUrgency', 'alarmUrgency', 'reminderUrgency'].forEach((id) => {
    const select = $(id);
    if (!select) return;
    select.innerHTML = urgencyOptions(select.value);
  });
}

function renderSoundSelects() {
  const options = soundList();
  ['alertSoundSelect', 'reminderSoundSelect'].forEach((id) => {
    const select = $(id);
    if (!select) return;
    select.innerHTML = '';
    options.forEach(([value, label]) => {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = label;
      select.append(option);
    });
  });
  const ids = options.map(([value]) => value);
  if (!ids.includes(settings.sounds.alert)) settings.sounds.alert = 'default';
  if (!ids.includes(settings.sounds.reminder)) settings.sounds.reminder = 'default';
  $('alertSoundSelect').value = settings.sounds.alert;
  $('reminderSoundSelect').value = settings.sounds.reminder;

  ['timerSound', 'alarmSound', 'reminderSound'].forEach((id) => {
    const select = $(id);
    if (!select) return;
    select.innerHTML = soundOptions(select.value);
  });
}

/* Repeat day chips for new alarms. No chip means every day. */
function readAlarmDays() {
  const days = [];
  document.querySelectorAll('#alarmDays button.on').forEach((btn) => {
    const day = Number(btn.dataset.day);
    if (Number.isInteger(day) && day >= 0 && day <= 6 && !days.includes(day)) days.push(day);
  });
  return days.sort((a, b) => a - b);
}

function resetAlarmDays() {
  document.querySelectorAll('#alarmDays button').forEach((btn) => {
    btn.classList.remove('on');
    btn.setAttribute('aria-pressed', 'false');
  });
}
