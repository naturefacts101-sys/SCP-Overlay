'use strict';

/* ---------- Sound ---------- */

let audio = null;
let soundToken = 0;
let notifyInterval = null;
let notifyClearTimer = null;
let lastHoverAt = 0;
let redRepeat = null;
let redPauseTimer = null;
/* Renderer view of the popup card: while it is open a fade card waits. */
let popupCardOpen = false;
let popupOpenAt = 0;

function unlockAudio() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    if (!audio) audio = new Ctx();
    if (audio.state === 'suspended') audio.resume().catch(() => {});
  } catch (err) {
    /* no audio, no problem */
  }
}

function playNote(freq, duration = 0.15, gainValue = 0.1, wave = 'sine') {
  if (!freq || !audio) return;
  if (document.body && document.body.classList.contains('ov-dnd')) return;
  const at = audio.currentTime;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = WAVES.includes(wave) ? wave : 'sine';
  osc.frequency.setValueAtTime(freq, at);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(gainValue, at + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
  osc.connect(gain).connect(audio.destination);
  osc.start(at);
  osc.stop(at + duration + 0.02);
}

function playMelody(notes, speed, options = {}) {
  unlockAudio();
  const wave = WAVES.includes(options.wave) ? options.wave : 'sine';
  const untilMs = Number(options.untilMs) || 0;
  const gain = clamp(Number(options.gain) || 0.11, 0.01, 0.3);
  const pace = clamp(Number(options.pace) || 1, 0.4, 2);
  const token = ++soundToken;
  const step = clamp(Number(speed) || 0.2, 0.08, 1) * pace;
  const loop = () => {
    if (token !== soundToken) return;
    if (untilMs && Date.now() >= untilMs) return;
    notes.forEach((note, index) => {
      const freq = typeof note === 'number' ? note : NOTE_FREQ[note];
      if (!freq) return;
      setTimeout(() => {
        if (token === soundToken) playNote(freq, step * 0.85, gain, wave);
      }, index * step * 1000);
    });
    if (!untilMs) return;
    setTimeout(() => {
      if (token === soundToken && Date.now() < untilMs) loop();
    }, notes.length * step * 1000 + 250);
  };
  loop();
}

function stopAlert() {
  soundToken += 1;
  clearInterval(notifyInterval);
  clearTimeout(notifyClearTimer);
  notifyInterval = null;
  notifyClearTimer = null;
}

function resolvedMelody(kind, soundId) {
  const id = soundId || (kind === 'reminder' ? settings.sounds.reminder : settings.sounds.alert);
  if (Object.prototype.hasOwnProperty.call(BUILTIN_MELODIES, id)) return BUILTIN_MELODIES[id];
  const custom = settings.sounds.custom.find((sound) => sound.id === id);
  return custom
    ? { name: custom.name, speed: custom.speed, notes: custom.notes, wave: custom.wave || 'sine' }
    : BUILTIN_MELODIES.default;
}

function popupIsOpen() {
  if (!popupCardOpen) return false;
  /* Do not hold fades back forever if the popup window closed another way. */
  if (Date.now() - popupOpenAt > 10 * 60000) {
    popupCardOpen = false;
    return false;
  }
  return true;
}

/* Called by the alerts add-on when the overlay window gets a click or focus. */
window.oiAlertsPopupClosed = function () {
  popupCardOpen = false;
};

/* 2.23 alert extras: display options come from the alerts add-on side table. */
function alertIdeaPrefs() {
  try {
    if (typeof window.oiAlertsPrefs === 'function') return window.oiAlertsPrefs();
  } catch (err) {
    /* use the defaults below */
  }
  return { pauseBeforeRed: true, steadyRed: false, bigClock: false, highContrastRed: false, popupPosition: 'top-center' };
}

function alertDisplayExtras() {
  const prefs = alertIdeaPrefs();
  return {
    bigClock: prefs.bigClock === true,
    steadyRed: prefs.steadyRed === true,
    highContrastRed: prefs.highContrastRed === true,
    popupPosition: typeof prefs.popupPosition === 'string' ? prefs.popupPosition : 'top-center',
  };
}

/* Each RED repeat ring is a little louder: 0.26, 0.28, then 0.30. */
function redRingGain(index) {
  const gains = [0.26, 0.28, 0.3];
  return gains[Math.max(0, Math.min(2, Math.floor(Number(index) || 0)))];
}

function alertDetailText(kind, source, tag) {
  const key = alertKindKey(kind, source);
  const hint = String(tag || '').trim();
  if (key === 'timer') {
    const item = source && source.type === 'timer' && typeof state !== 'undefined' && state.timers
      ? state.timers.find((entry) => entry.id === source.id)
      : null;
    if (item && typeof fmtClock === 'function') return fmtClock(item.duration);
    if (/^\d+:\d+$/.test(hint)) return hint;
    return '';
  }
  if (key === 'alarm') {
    const alarm = source && source.type === 'alarm' && typeof state !== 'undefined' && state.alarms
      ? state.alarms.find((entry) => entry.id === source.id)
      : null;
    if (alarm && typeof prettyTime === 'function') return prettyTime(alarm.time);
    if (/^\d{2}:\d{2}$/.test(hint) && typeof prettyTime === 'function') return prettyTime(hint);
    return '';
  }
  return '';
}

/* The desktop notification heading says the kind and the timer length. */
function alertHeadingText(kind, source, tag) {
  if (source && source.type === 'test') return 'Alert';
  if (source && source.type === 'snooze') return kind === 'reminder' ? 'Reminder' : 'Alert';
  const key = alertKindKey(kind, source);
  const labels = { timer: 'Timer', alarm: 'Alarm', reminder: 'Reminder' };
  const label = labels[key] || 'Alert';
  const detail = key === 'reminder' ? '' : alertDetailText(kind, source, tag);
  return detail ? `${label} · ${detail}` : label;
}

/* Sound details sent to the alert card so its Replay button can play it. */
function replaySoundFor(kind, urgency, soundId) {
  const melody = resolvedMelody(kind === 'reminder' ? 'reminder' : 'alert', soundId);
  const tone = URGENCY_SOUND[urgency] || URGENCY_SOUND.mild;
  return {
    notes: melody.notes.slice(0, 64),
    speed: melody.speed,
    wave: melody.wave || 'sine',
    gain: tone.gain,
    pace: tone.pace,
  };
}

function markAlertHistory(status) {
  const id = window.__oiLastAlertHistoryId;
  window.__oiLastAlertHistoryId = '';
  if (!id || typeof window.oiAlertsHistoryStatus !== 'function') return;
  try {
    window.oiAlertsHistoryStatus(id, status);
  } catch (err) {
    /* optional */
  }
}

function notify(title, body) {
  try {
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(title, { body, silent: true });
    }
  } catch (err) {
    /* notifications are optional */
  }
}

function askNotifications() {
  if (!('Notification' in window)) return;
  if (Notification.permission === 'default') {
    try {
      const asked = Notification.requestPermission();
      if (asked && typeof asked.then === 'function') asked.then(refreshNotifyStatus).catch(() => {});
    } catch (err) {
      /* notifications are optional */
    }
  }
  refreshNotifyStatus();
}

/* ---------- Silence one alert kind for an hour, and notification status ---------- */

const ALERT_SILENCE_KEY = 'overlay_alert_silence';
const ALERT_SILENCE_MS = 3600000;
const SILENCE_KINDS = [
  ['timer', 'Timer'],
  ['alarm', 'Alarm'],
  ['reminder', 'Reminder'],
];
let alertSilence = {};
let silenceTimer = null;

function loadAlertSilence() {
  alertSilence = {};
  try {
    const parsed = JSON.parse(localStorage.getItem(ALERT_SILENCE_KEY) || '{}');
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      SILENCE_KINDS.forEach(([key]) => {
        const until = Number(parsed[key]);
        if (Number.isFinite(until) && until > Date.now()) alertSilence[key] = until;
      });
    }
  } catch (err) {
    alertSilence = {};
  }
}

function saveAlertSilence() {
  try {
    localStorage.setItem(ALERT_SILENCE_KEY, JSON.stringify(alertSilence));
  } catch (err) {
    /* storage may be full */
  }
}

function silenceLeftMs(key) {
  const until = Number(alertSilence[key]) || 0;
  if (until && until <= Date.now()) {
    delete alertSilence[key];
    saveAlertSilence();
    return 0;
  }
  return Math.max(0, until - Date.now());
}

function alertKindKey(kind, source) {
  if (source && source.type === 'alarm') return 'alarm';
  if ((source && source.type === 'reminder') || kind === 'reminder') return 'reminder';
  if (kind === 'alarm') return 'alarm';
  return 'timer';
}

function isAlertKindSilenced(kind, source) {
  return silenceLeftMs(alertKindKey(kind, source)) > 0;
}

function setAlertSilence(key, minutes) {
  if (!SILENCE_KINDS.some(([name]) => name === key)) return;
  if (minutes > 0) alertSilence[key] = Date.now() + Math.max(1, Number(minutes) || 60) * 60000;
  else delete alertSilence[key];
  saveAlertSilence();
  if (typeof ringOpen !== 'undefined' && ringOpen && currentAlert && alertKindKey(currentAlert.kind, currentAlert.source) === key && minutes > 0) stopAlert();
  renderSilenceUi();
}

function silenceMinutesText(ms) {
  const mins = Math.max(1, Math.ceil(ms / 60000));
  return mins >= 60 ? '60 min' : `${mins} min`;
}

function renderSilenceUi() {
  if (typeof document === 'undefined' || typeof $ !== 'function' || !$('ovSoundExtras')) return;
  const muted = [];
  SILENCE_KINDS.forEach(([key, label]) => {
    const btn = document.querySelector(`#ovSoundExtras [data-silence="${key}"]`);
    if (!btn) return;
    const left = silenceLeftMs(key);
    if (left > 0) {
      const span = silenceMinutesText(left);
      btn.textContent = `Unmute ${label.toLowerCase()} (${span})`;
      btn.classList.add('primary');
      btn.setAttribute('aria-pressed', 'true');
      muted.push(`${label.toLowerCase()} (${span} left)`);
    } else {
      btn.textContent = `Silence ${label.toLowerCase()}`;
      btn.classList.remove('primary');
      btn.setAttribute('aria-pressed', 'false');
    }
  });
  const status = $('ovSilenceStatus');
  if (status) {
    status.textContent = muted.length
      ? `Muted: ${muted.join(', ')}. Other alert kinds still ring.`
      : 'Mute one alert kind for an hour. Other kinds still ring.';
  }
  if (typeof window.oiAlertsSyncMutedBell === 'function') {
    try { window.oiAlertsSyncMutedBell(); } catch (err) { /* optional */ }
  }
}

function notificationStatusText() {
  if (!('Notification' in window)) return 'Desktop notifications are not supported here.';
  if (Notification.permission === 'granted') return 'Desktop notifications: Allowed.';
  if (Notification.permission === 'denied') return 'Desktop notifications: Blocked. Allow them in your system settings.';
  return 'Desktop notifications: Not asked yet.';
}

function refreshNotifyStatus() {
  if (typeof document === 'undefined' || typeof $ !== 'function' || !$('ovNotifyStatus')) return;
  $('ovNotifyStatus').textContent = notificationStatusText();
  const supported = 'Notification' in window;
  const showAsk = supported && Notification.permission === 'default';
  if ($('ovNotifyAsk')) $('ovNotifyAsk').hidden = !showAsk;
  if ($('ovNotifyActions')) $('ovNotifyActions').hidden = !showAsk;
}

function injectSoundExtras() {
  if (typeof document === 'undefined' || typeof $ !== 'function') return;
  const panel = $('panel-sound');
  if (!panel || $('ovSoundExtras')) return;
  const make = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  };
  const box = make('div', 'group');
  box.id = 'ovSoundExtras';
  box.append(make('div', 'group-title', 'Silence for 1 hour'));
  const row = make('div', 'ov-row-actions');
  SILENCE_KINDS.forEach(([key, label]) => {
    const btn = make('button', 'btn', `Silence ${label.toLowerCase()}`);
    btn.type = 'button';
    btn.dataset.silence = key;
    btn.addEventListener('click', () => {
      if (silenceLeftMs(key) > 0) setAlertSilence(key, 0);
      else setAlertSilence(key, 60);
    });
    row.append(btn);
  });
  const status = make('p', 'setting-hint', '');
  status.id = 'ovSilenceStatus';
  box.append(row, status);

  const notify = make('div', 'group');
  notify.id = 'ovNotifyGroup';
  notify.append(make('div', 'group-title', 'Notifications'));
  const line = make('p', 'setting-hint', '');
  line.id = 'ovNotifyStatus';
  const actions = make('div', 'actions tight');
  actions.id = 'ovNotifyActions';
  const ask = make('button', 'btn', 'Allow notifications');
  ask.type = 'button';
  ask.id = 'ovNotifyAsk';
  ask.addEventListener('click', askNotifications);
  actions.append(ask);
  notify.append(line, actions);
  panel.append(box, notify);
  renderSilenceUi();
  refreshNotifyStatus();
  if (!silenceTimer) silenceTimer = setInterval(renderSilenceUi, 30000);
}

function startAlertSound(kind, title, message, urgency = 'mild', soundId = '', source = null, ringIndex = 0, tag = '') {
  if (inQuietHours()) {
    stopAlert();
    return;
  }
  stopAlert();
  const melody = resolvedMelody(kind, soundId);
  const tone = URGENCY_SOUND[urgency] || URGENCY_SOUND.mild;
  const gain = urgency === 'red' && ringIndex > 0 ? redRingGain(ringIndex) : tone.gain;
  const lengthMs = clamp(Number(settings.sounds.alertSeconds) || 60, 5, 600) * 1000;
  playMelody(melody.notes, melody.speed, {
    wave: melody.wave,
    untilMs: Date.now() + lengthMs,
    gain,
    pace: tone.pace,
  });
  const heading = alertHeadingText(kind, source, tag);
  notify(heading, message);
  notifyInterval = setInterval(() => notify(heading, message), tone.notifyMs);
  notifyClearTimer = setTimeout(stopAlert, lengthMs);
}

function hoverSound() {
  if (inQuietHours()) return;
  if (!settings.sounds.hover) return;
  if (autoRuntime && autoRuntime.active) return;
  if (swPassthrough) return;
  const now = performance.now();
  if (now - lastHoverAt < 55) return;
  lastHoverAt = now;
  unlockAudio();
  /* A small random shift keeps the tick from sounding like one flat beep. */
  const pitch = 1160 + Math.random() * 300;
  const gain = 0.014 + Math.random() * 0.012;
  const long = Math.random() < 0.25;
  playNote(pitch, long ? 0.048 : 0.03, gain, Math.random() < 0.2 ? 'triangle' : 'sine');
}

function clickSound() {
  if (inQuietHours()) return;
  if (!settings.sounds.click) return;
  unlockAudio();
  playNote(610 + Math.random() * 150, 0.045 + Math.random() * 0.015, 0.028 + Math.random() * 0.014, Math.random() < 0.5 ? 'triangle' : 'sine');
}

/* ---------- Ring dialog ---------- */

function alertUrgency(kind, source) {
  let value;
  if (source && URGENCY_LEVELS.includes(source.urgency)) value = source.urgency;
  else if (kind === 'reminder') value = settings.urgency.reminder;
  else if (source && source.type === 'alarm') value = settings.urgency.alarm;
  else value = settings.urgency.timer;
  if (typeof window.oiAlertsAdjustUrgency === 'function') {
    try {
      value = window.oiAlertsAdjustUrgency(value, source);
    } catch (err) {
      /* keep the chosen urgency */
    }
  }
  return value;
}

function alertTag(kind, tag) {
  if (tag) return tag;
  if (kind === 'reminder') return 'REMINDER';
  if (kind === 'alarm') return 'ALARM';
  return 'TIMER';
}

/* Snooze minutes for the popup cards: a reminder's own value when the Reminders
   add-on sets one, else 5. */
function alertSnoozeMinutes(kind, source) {
  try {
    if (kind === 'reminder' && source && source.type === 'reminder' && source.id) {
      const api = window.OverlayIdeasReminders;
      if (api && typeof api.snoozeMinutesFor === 'function') {
        const n = Math.round(Number(api.snoozeMinutesFor(source.id)));
        if (Number.isFinite(n) && n >= 1 && n <= 120) return n;
      }
    }
  } catch (err) {
    /* keep the default */
  }
  return 5;
}

function startRedScreen(info) {
  const extras = alertDisplayExtras();
  if ($('redTitle')) $('redTitle').textContent = info.title || 'ALERT';
  if ($('redNote')) $('redNote').textContent = info.message || 'Time is up.';
  document.body.classList.add('red-alert');
  document.body.classList.toggle('oi-red-steady', extras.steadyRed);
  document.body.classList.toggle('oi-red-contrast', extras.highContrastRed);
  if (OVERLAY && OVERLAY.redAlert) {
    OVERLAY.redAlert({
      title: info.title || 'ALERT',
      note: info.message || 'Time is up.',
      tag: info.tag || 'SCP FOUNDATION · CONTAINMENT ALERT',
      snoozeMinutes: alertSnoozeMinutes('reminder', info.source),
      ...extras,
      sound: info.sound || null,
    }).catch(() => {});
  }
}

function stopRedScreen() {
  document.body.classList.remove('red-alert');
  document.body.classList.remove('oi-red-steady');
  document.body.classList.remove('oi-red-contrast');
  if (OVERLAY && OVERLAY.stopRedAlert) OVERLAY.stopRedAlert();
}

/* 3-second pause before the RED ALERT screen opens, with a Cancel button. */
function cancelRedPause() {
  if (redPauseTimer) {
    clearInterval(redPauseTimer.tick);
    clearTimeout(redPauseTimer.end);
  }
  redPauseTimer = null;
  const box = $('oi-alerts-red-pause');
  if (box) box.remove();
}

function startRedPause(onGo) {
  cancelRedPause();
  const card = document.querySelector('#ringing .ring-card');
  if (!card) {
    onGo();
    return;
  }
  const box = document.createElement('div');
  box.id = 'oi-alerts-red-pause';
  box.className = 'oi-alerts-red-pause';
  box.setAttribute('role', 'status');
  const text = document.createElement('span');
  text.id = 'oi-alerts-red-pause-text';
  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.className = 'btn';
  cancel.id = 'oi-alerts-red-cancel';
  cancel.textContent = 'Cancel RED ALERT';
  box.append(text, cancel);
  const msg = $('ringMsg');
  if (msg && msg.parentNode === card) msg.insertAdjacentElement('afterend', box);
  else card.append(box);
  const endsAt = Date.now() + 3000;
  const paint = () => {
    const left = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
    text.textContent = `RED ALERT in ${left}…`;
  };
  paint();
  const slot = { tick: null, end: null };
  redPauseTimer = slot;
  cancel.addEventListener('click', () => {
    if (redPauseTimer !== slot) return;
    cancelRedPause();
  });
  slot.tick = setInterval(paint, 200);
  slot.end = setTimeout(() => {
    if (redPauseTimer !== slot) return;
    redPauseTimer = null;
    if (box.parentNode) box.remove();
    onGo();
  }, 3000);
}

/* ---------- RED ALERT repeat (up to 3 rings, 2 minutes apart) ---------- */

function stopRedRepeat() {
  if (redRepeat && redRepeat.timer) clearTimeout(redRepeat.timer);
  redRepeat = null;
  const btn = $('ringStopRepeat');
  if (btn) btn.hidden = true;
}

function scheduleRedRepeat(title, message, kind, source) {
  if (redRepeat && redRepeat.timer) clearTimeout(redRepeat.timer);
  const times = window.OverlayOverhaul && typeof OverlayOverhaul.redAlertTimes === 'function'
    ? OverlayOverhaul.redAlertTimes(Date.now(), 120000, 3)
    : [Date.now(), Date.now() + 120000, Date.now() + 240000];
  const slot = { times, index: 1, timer: null };
  const arm = () => {
    if (redRepeat !== slot || slot.index >= slot.times.length) return;
    if (isAlertKindSilenced(kind, source)) {
      stopRedRepeat();
      return;
    }
    const wait = Math.max(0, slot.times[slot.index] - Date.now());
    slot.timer = setTimeout(() => {
      if (redRepeat !== slot) return;
      slot.index += 1;
      if (!ringOpen || !currentAlert || currentAlert.urgency !== 'red') {
        stopRedRepeat();
        return;
      }
      startAlertSound(kind, title, message, 'red', source && source.sound, source, slot.index);
      startRedScreen({ title, message, tag: alertTag(kind), sound: replaySoundFor('red', 'red', source && source.sound), source: source || null });
      /* After the third ring there is nothing left to repeat. */
      if (slot.index >= slot.times.length) stopRedRepeat();
      else arm();
    }, wait);
  };
  redRepeat = slot;
  arm();
  const btn = $('ringStopRepeat');
  if (btn) btn.hidden = false;
}

function openAlert(title, message, kind, source) {
  if (isAlertKindSilenced(kind, source)) return;
  pauseAuto(true);
  popupCardOpen = false;
  ringOpen = true;
  const urgency = alertUrgency(kind, source);
  currentAlert = { title, message, kind, urgency, source: source || null };
  $('ringTitle').textContent = title;
  $('ringMsg').textContent = message;
  $('ringing').dataset.urgency = urgency;
  $('ringing').hidden = false;
  $('ringClose').focus();
  startAlertSound(kind, title, message, urgency, source && source.sound, source, 0, '');
  if (urgency === 'red' && !inQuietHours()) {
    const sound = replaySoundFor('red', 'red', source && source.sound);
    const goRed = () => {
      if (!ringOpen) return;
      startRedScreen({ title, message, tag: alertTag(kind), sound, source: source || null });
      scheduleRedRepeat(title, message, kind, source);
    };
    if (alertIdeaPrefs().pauseBeforeRed !== false) startRedPause(goRed);
    else goRed();
  } else {
    cancelRedPause();
    stopRedScreen();
    stopRedRepeat();
  }
}

function raiseAlert(title, message, usingFade, kind = 'alert', source = null, tag = '') {
  /* A kind muted for an hour stays silent: no sound, ring or popup. */
  if (isAlertKindSilenced(kind, source)) return;
  /* Keyed dedupe: the exact same alert within 500 ms is shown once. */
  if (window.OverlayOverhaul && typeof OverlayOverhaul.createAlertDedupe === 'function') {
    if (!window.__ovAlertDedupe) window.__ovAlertDedupe = OverlayOverhaul.createAlertDedupe(500);
    if (!window.__ovAlertDedupe.shouldShow({ title, message, kind, source: source || null, tag })) return;
  }
  const urgency = alertUrgency(kind, source);
  lastAlert = { title, message, kind, source: source || null, tag, urgency };
  if (typeof window.oiAlertsHistoryAdd === 'function') {
    try {
      const historyKind = source && source.type === 'test' ? 'alert' : alertKindKey(kind, source);
      window.__oiLastAlertHistoryId = window.oiAlertsHistoryAdd({
        title,
        message,
        kind: historyKind,
        urgency,
        status: 'shown',
        at: new Date().toISOString(),
      });
    } catch (err) {
      window.__oiLastAlertHistoryId = '';
    }
  }
  /* Quiet hours: no sound and no extra windows. The in-app ring holds the notice. */
  if (inQuietHours()) {
    if (ringOpen) {
      pendingRings.push({ title, message, kind, source });
      return;
    }
    openAlert(title, message, kind, source);
    return;
  }
  if (usingFade && urgency !== 'red') {
    startAlertSound(kind, title, message, urgency, source && source.sound, source, 0, tag);
    return;
  }
  if (urgency === 'red' && OVERLAY && OVERLAY.stopFade) OVERLAY.stopFade();
  if (urgency !== 'red' && settings.alerts.popup && OVERLAY && OVERLAY.showAlert) {
    startAlertSound(kind, title, message, urgency, source && source.sound, source, 0, tag);
    popupCardOpen = true;
    popupOpenAt = Date.now();
    OVERLAY.showAlert({
      title,
      tag: alertTag(kind, tag),
      note: message,
      urgency,
      snoozeMinutes: alertSnoozeMinutes(kind, source),
      palette: currentPalette(),
      ...alertDisplayExtras(),
      sound: replaySoundFor(kind, urgency, source && source.sound),
    }).then((ok) => {
      if (ok === false) popupCardOpen = false;
    }).catch(() => {
      popupCardOpen = false;
    });
    return;
  }
  if (ringOpen) {
    pendingRings.push({ title, message, kind, source });
    notify(alertHeadingText(kind, source, tag), message);
    return;
  }
  openAlert(title, message, kind, source);
}

function closeRing() {
  pauseAuto(false);
  cancelRedPause();
  popupCardOpen = false;
  ringOpen = false;
  currentAlert = null;
  lastAlert = null;
  $('ringing').hidden = true;
  markAlertHistory('dismissed');
  stopRedRepeat();
  stopRedScreen();
  stopAlert();
  const next = pendingRings.shift();
  if (next) setTimeout(() => { if (!ringOpen) openAlert(next.title, next.message, next.kind, next.source); }, 250);
}

function dismissRing() {
  if (ringOpen) closeRing();
}

function snoozeCurrent(minutes) {
  const alert = currentAlert || lastAlert;
  if (!alert) return;
  popupCardOpen = false;
  if (alert.source && alert.source.type === 'test') {
    /* A test alert has no timer or reminder to snooze. */
    lastAlert = null;
    if (ringOpen) closeRing();
    return;
  }
  const at = Date.now() + minutes * 60000;
  if (typeof window.oiAlertsSnoozeNotice === 'function') {
    try { window.oiAlertsSnoozeNotice(at, alert.title || ''); } catch (err) { /* optional */ }
  }
  markAlertHistory('snoozed');
  if (alert.source && alert.source.type === 'reminder') {
    const reminder = state.reminders.find((item) => item.id === alert.source.id);
    if (reminder) {
      reminder.nextDue = new Date(at).toISOString();
      reminder.notified = false;
    }
    save();
    renderReminders();
  } else if (alert.source && alert.source.type === 'timer') {
    const item = findTimer(alert.source.id);
    if (item) {
      item.duration = minutes * 60000;
      item.remaining = item.duration;
      item.endsAt = at;
      item.running = true;
      item.fadeArmed = false;
    } else if (state.timers.length < MAX_TIMERS) {
      state.timers.push(
        normalizeTimer({ id: uid(), duration: minutes * 60000, endsAt: at, running: true, note: alert.message, urgency: '', sound: '' })
      );
    }
    save();
    renderTimers();
  } else {
    state.snoozes.push({
      id: uid(),
      at: new Date(at).toISOString(),
      title: alert.title,
      message: alert.message,
      kind: alert.kind,
      tag: alert.tag || '',
      urgency: alert.urgency || '',
      sound: alert.source && alert.source.sound ? alert.source.sound : '',
    });
    state.snoozes = state.snoozes.slice(-MAX_SNOOZES);
    save();
  }
  lastAlert = null;
  if (ringOpen) closeRing();
}

function checkSnoozes() {
  const now = Date.now();
  const due = state.snoozes.filter((snooze) => new Date(snooze.at).getTime() <= now);
  if (!due.length) return;
  if (typeof window.oiAlertsSnoozeDue === 'function') {
    try { window.oiAlertsSnoozeDue(); } catch (err) { /* optional */ }
  }
  state.snoozes = state.snoozes.filter((snooze) => new Date(snooze.at).getTime() > now);
  save();
  due.forEach((snooze) =>
    raiseAlert(
      snooze.title,
      snooze.message,
      false,
      snooze.kind === 'reminder' ? 'reminder' : 'alert',
      snooze.urgency ? { type: 'snooze', urgency: snooze.urgency, sound: snooze.sound || '' } : null,
      snooze.tag || ''
    )
  );
}

/* ---------- Fade alerts ---------- */

function fadeLeadMs(kind) {
  if (!OVERLAY) return 0;
  const config = settings.alerts[kind];
  if (!config || !config.enabled) return 0;
  return clamp(Number(config.leadSeconds) || 30, 5, 600) * 1000;
}

function cancelFade(kind, id) {
  if (fadeKind !== kind) return;
  if (id && fadeAlarmId && fadeAlarmId !== id) return;
  fadeKind = null;
  fadeAlarmId = null;
  if (OVERLAY && OVERLAY.stopFade) OVERLAY.stopFade();
}

function maybeFadeTimer() {
  const lead = fadeLeadMs('timer');
  if (!lead || fadeKind || ringOpen || popupIsOpen() || inQuietHours() || isAlertKindSilenced('alert', { type: 'timer' })) return;
  const now = Date.now();
  const candidate = state.timers.find((item) => {
    if (!item.running || item.fadeArmed) return false;
    const left = item.endsAt - now;
    if (left <= 0 || left > lead) return false;
    return alertUrgency('alert', item) !== 'red';
  });
  if (!candidate) return;
  candidate.fadeArmed = true;
  fadeKind = 'timer';
  fadeAlarmId = candidate.id;
  const note = candidate.note || (candidate.duration >= 60000 ? `Your ${fmtClock(candidate.duration)} timer is done.` : 'Your timer is done.');
  OVERLAY.startFade({
    title: 'Timer',
    tag: fmtClock(candidate.duration),
    note,
    endsAt: candidate.endsAt,
    leadMs: candidate.endsAt - now,
    urgency: alertUrgency('alert', candidate),
    palette: currentPalette(),
    ...alertDisplayExtras(),
    sound: replaySoundFor('alert', alertUrgency('alert', candidate), candidate.sound),
  }).catch(() => {
    candidate.fadeArmed = false;
    fadeKind = null;
    fadeAlarmId = null;
  });
}

function nextAlarmMs(alarm) {
  const match = /^(\d{2}):(\d{2})$/.exec(alarm.time || '');
  if (!match) return Infinity;
  const date = new Date();
  date.setHours(Number(match[1]), Number(match[2]), 0, 0);
  if (date.getTime() <= Date.now()) date.setDate(date.getDate() + 1);
  if (Array.isArray(alarm.days) && alarm.days.length) {
    let guard = 0;
    while (!alarm.days.includes(date.getDay()) && guard < 8) {
      date.setDate(date.getDate() + 1);
      guard += 1;
    }
    if (guard >= 8) return Infinity;
  }
  return date.getTime();
}

function maybeFadeAlarms() {
  const lead = fadeLeadMs('alarm');
  if (!lead || fadeKind || ringOpen || popupIsOpen() || inQuietHours() || isAlertKindSilenced('alert', { type: 'alarm' })) return;
  const now = Date.now();
  state.alarms.forEach((alarm) => {
    if (!alarm.enabled) return;
    const at = nextAlarmMs(alarm);
    const left = at - now;
    if (left <= 0 || left > lead) return;
    if (alertUrgency('alert', { type: 'alarm', urgency: alarm.urgency }) === 'red') return;
    const key = new Date(at).toISOString();
    if (alarm.fadeSlot === key) return;
    alarm.fadeSlot = key;
    save();
    fadeKind = 'alarm';
    fadeAlarmId = alarm.id;
    const note = alarm.note || alarm.label || `It is ${prettyTime(alarm.time)}`;
    OVERLAY.startFade({
      title: 'Alarm',
      tag: prettyTime(alarm.time),
      note,
      endsAt: at,
      leadMs: left,
      urgency: alertUrgency('alert', { type: 'alarm', urgency: alarm.urgency }),
      palette: currentPalette(),
      ...alertDisplayExtras(),
      sound: replaySoundFor('alert', alertUrgency('alert', { type: 'alarm', urgency: alarm.urgency }), alarm.sound),
    }).catch(() => {
      alarm.fadeSlot = null;
      fadeKind = null;
      fadeAlarmId = null;
    });
  });
}

/* Sound settings extras: silence one alert kind for an hour, and notification status. */
loadAlertSilence();
injectSoundExtras();
if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('focus', refreshNotifyStatus);
