'use strict';

/* 2.23 Good/Great ideas add-on: Alerts (19 ideas, all under 25% overlap).
   - Smart urgency from note text
   - Night profile for urgency
   - Confirm before saving RED ALERT
   - Reset urgences to Mild button
   - Quiet-hours badge on the Settings hub card
   - Skip the fade card while the popup card is open (electron/alerts.js)
   - Pick where the popup card appears (electron/alerts.js)
   - Notification shows the kind and timer length
   - Snooze to the next full hour (alert card + ring dialog)
   - Show snooze countdown on the snoozed notice
   - Steady red screen option (no flashing)
   - 3-second pause before RED ALERT with Cancel
   - Click the alert card body to dismiss after the ring (alert.js)
   - Muted-kind badge on the bell button
   - Bigger clock on the alert card (fade.css + alert.js)
   - High-contrast RED ALERT check (red.css + alert.js)
   - Louder each RED repeat ring
   - Recent alerts history list
   - Replay sound button on the alert card (alert.js; handed over from Sound)
   ELECTRON NEEDS: none outside electron/alerts.js (owned here).
   Every new preference is kept in the localStorage side table
   overlay_ideas_v1_alerts_prefs; history in overlay_ideas_v1_alerts_history.
   The alert card window receives its options in the alert payload. */
(function () {
  const OI = typeof window !== 'undefined' ? window.OverlayIdeasKit : null;
  const URGENCIES = ['mild', 'alert', 'red'];
  const URGENCY_ORDER = { mild: 0, alert: 1, red: 2 };
  const POPUP_POSITIONS = ['top-center', 'center', 'top-right', 'bottom-right', 'bottom-left', 'top-left'];
  const HIGH_CONTRAST_RED = '#b00000';
  const PREFS_KEY = 'alerts_prefs';
  const HISTORY_KEY = 'alerts_history';
  const HISTORY_MAX = 5;
  const DEFAULT_PREFS = {
    smartUrgency: true,
    nightProfile: false,
    confirmRed: true,
    pauseBeforeRed: true,
    steadyRed: false,
    bigClock: false,
    highContrastRed: false,
    popupPosition: 'top-center',
    nightStart: '22:00',
    nightEnd: '07:00',
  };
  const POS_LABELS = [
    ['top-center', 'Top centre (default)'],
    ['center', 'Centre'],
    ['top-right', 'Top right'],
    ['bottom-right', 'Bottom right'],
    ['bottom-left', 'Bottom left'],
    ['top-left', 'Top left'],
  ];

  /* ---------- pure helpers ---------- */

  function urgencyRank(value) {
    return Object.prototype.hasOwnProperty.call(URGENCY_ORDER, value) ? URGENCY_ORDER[value] : 0;
  }

  function classifyUrgency(text) {
    const s = String(text == null ? '' : text);
    if (/\bred\s+alert\b/i.test(s) || /!{3,}/.test(s)) return 'red';
    if (/\burgent\b/i.test(s)) return 'alert';
    return 'mild';
  }

  function maxUrgency(a, b) {
    const left = URGENCIES.includes(a) ? a : 'mild';
    const right = URGENCIES.includes(b) ? b : 'mild';
    return urgencyRank(right) > urgencyRank(left) ? right : left;
  }

  function smartUrgency(base, text) {
    return maxUrgency(URGENCIES.includes(base) ? base : 'mild', classifyUrgency(text));
  }

  function parseHm(text) {
    const match = /^(\d{1,2}):(\d{2})$/.exec(String(text == null ? '' : text).trim());
    if (!match) return -1;
    const h = Number(match[1]);
    const m = Number(match[2]);
    return h >= 0 && h < 24 && m >= 0 && m < 60 ? h * 60 + m : -1;
  }

  function minutesOfDay(date) {
    const d = date instanceof Date ? date : new Date(date);
    return d.getHours() * 60 + d.getMinutes();
  }

  function inTimeWindow(nowMin, startMin, endMin) {
    if (startMin < 0 || endMin < 0) return false;
    if (startMin === endMin) return true;
    return startMin < endMin ? nowMin >= startMin && nowMin < endMin : nowMin >= startMin || nowMin < endMin;
  }

  function isNightTime(now, start, end) {
    const s = parseHm(start === undefined ? '22:00' : start);
    const e = parseHm(end === undefined ? '07:00' : end);
    return inTimeWindow(minutesOfDay(now === undefined ? new Date() : now), s, e);
  }

  function quietHoursNow(now, quiet) {
    if (!quiet || !quiet.enabled) return false;
    const s = parseHm(quiet.start);
    const e = parseHm(quiet.end);
    return inTimeWindow(minutesOfDay(now === undefined ? new Date() : now), s, e);
  }

  function quietBadgeState(now, quiet) {
    return quietHoursNow(now, quiet) ? 'Quiet' : '';
  }

  /* Night profile: Alert becomes Mild, RED ALERT becomes Alert. */
  function nightUrgency(urgency) {
    const u = URGENCIES.includes(urgency) ? urgency : 'mild';
    if (u === 'red') return 'alert';
    return 'mild';
  }

  function nightAdjustedUrgency(urgency, now, prefs) {
    const p = prefs && typeof prefs === 'object' ? prefs : {};
    const base = URGENCIES.includes(urgency) ? urgency : 'mild';
    if (!p.nightProfile) return base;
    return isNightTime(now, p.nightStart, p.nightEnd) ? nightUrgency(base) : base;
  }

  function needsRedConfirm(prev, next) {
    return next === 'red' && prev !== 'red';
  }

  function urgencesAllMild(urgency) {
    const u = urgency && typeof urgency === 'object' ? urgency : {};
    return u.timer === 'mild' && u.alarm === 'mild' && u.reminder === 'mild';
  }

  function resetUrgences() {
    return { timer: 'mild', alarm: 'mild', reminder: 'mild' };
  }

  function nextHourInfo(now) {
    const d = now instanceof Date ? now : new Date(now === undefined ? Date.now() : now);
    const leftSec = 3600 - (d.getMinutes() * 60 + d.getSeconds() + d.getMilliseconds() / 1000);
    const minutes = Math.max(1, Math.ceil(leftSec / 60));
    const next = new Date(d.getTime());
    next.setHours(d.getHours() + 1, 0, 0, 0);
    const label = `${String(next.getHours()).padStart(2, '0')}:00`;
    return { minutes, label, at: next.getTime() };
  }

  function minutesToNextHour(now) {
    return nextHourInfo(now).minutes;
  }

  function snoozeCountdownText(msLeft) {
    const n = Number(msLeft) || 0;
    if (n <= 0) return 'Back now';
    const total = Math.ceil(n / 1000);
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `Back in ${m}:${String(s).padStart(2, '0')}`;
  }

  function cardClickDismisses(opts) {
    const o = opts && typeof opts === 'object' ? opts : {};
    return !o.red && !o.onButton && Number(o.now) >= Number(o.endsAt);
  }

  function redRepeatGain(index) {
    const gains = [0.26, 0.28, 0.3];
    const i = Math.max(0, Math.min(2, Math.floor(Number(index) || 0)));
    return gains[i];
  }

  function redPauseLabel(msLeft) {
    const seconds = Math.max(0, Math.ceil((Number(msLeft) || 0) / 1000));
    return `RED ALERT in ${seconds}…`;
  }

  function mutedBellInfo(alertSilence, now, kinds) {
    const time = now === undefined ? Date.now() : Number(now);
    const list = Array.isArray(kinds) && kinds.length
      ? kinds
      : [['timer', 'Timer'], ['alarm', 'Alarm'], ['reminder', 'Reminder']];
    const labels = [];
    list.forEach((pair) => {
      const key = Array.isArray(pair) ? pair[0] : pair;
      const label = Array.isArray(pair) ? pair[1] : key;
      const until = Number(alertSilence && alertSilence[key]);
      if (Number.isFinite(until) && until > time) {
        const mins = Math.max(1, Math.ceil((until - time) / 60000));
        labels.push(`${label} muted (${mins} min left)`);
      }
    });
    return { dot: labels.length > 0, count: labels.length, labels, title: labels.join(' · ') };
  }

  function notificationHeading(kindKey, detail) {
    const labels = { timer: 'Timer', alarm: 'Alarm', reminder: 'Reminder', alert: 'Alert' };
    const label = labels[kindKey] || 'Alert';
    const text = String(detail == null ? '' : detail).trim();
    return text ? `${label} · ${text}` : label;
  }

  function hexToRgb(hex) {
    const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(hex == null ? '' : hex).trim());
    if (!match) return null;
    let raw = match[1];
    if (raw.length === 3) raw = raw.split('').map((c) => c + c).join('');
    return {
      r: parseInt(raw.slice(0, 2), 16),
      g: parseInt(raw.slice(2, 4), 16),
      b: parseInt(raw.slice(4, 6), 16),
    };
  }

  function channelLuminance(value) {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  }

  function relativeLuminance(hex) {
    const rgb = hexToRgb(hex);
    if (!rgb) return null;
    return 0.2126 * channelLuminance(rgb.r) + 0.7152 * channelLuminance(rgb.g) + 0.0722 * channelLuminance(rgb.b);
  }

  function contrastRatio(a, b) {
    const la = relativeLuminance(a);
    const lb = relativeLuminance(b);
    if (la === null || lb === null) return 0;
    const hi = Math.max(la, lb);
    const lo = Math.min(la, lb);
    return (hi + 0.05) / (lo + 0.05);
  }

  function contrastCheck(fg, bg) {
    const ratio = contrastRatio(fg, bg);
    const rounded = Math.round(ratio * 10) / 10;
    const passAA = ratio >= 4.5;
    const passAAA = ratio >= 7;
    return { ratio, rounded, passAA, passAAA, grade: passAAA ? 'AAA' : passAA ? 'AA' : 'Fail', fg, bg };
  }

  const RED_CONTRAST = contrastCheck('#ffffff', HIGH_CONTRAST_RED);

  function pushAlertHistory(list, entry, max) {
    const cap = Math.max(1, Math.min(20, Number(max) || HISTORY_MAX));
    const src = entry && typeof entry === 'object' ? entry : {};
    const atMs = Date.parse(src.at || '');
    const id = String(src.id || '').slice(0, 64) || `al-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    const row = {
      id,
      title: String(src.title == null ? '' : src.title).slice(0, 120),
      message: String(src.message == null ? '' : src.message).slice(0, 240),
      kind: ['timer', 'alarm', 'reminder', 'alert'].includes(src.kind) ? src.kind : 'alert',
      urgency: URGENCIES.includes(src.urgency) ? src.urgency : 'mild',
      status: ['shown', 'dismissed', 'snoozed'].includes(src.status) ? src.status : 'shown',
      at: Number.isFinite(atMs) ? new Date(atMs).toISOString() : new Date().toISOString(),
    };
    return [row].concat((Array.isArray(list) ? list : []).filter((item) => item && item.id !== row.id)).slice(0, cap);
  }

  function updateAlertHistoryStatus(list, id, status) {
    const next = ['shown', 'dismissed', 'snoozed'].includes(status) ? status : '';
    return (Array.isArray(list) ? list : []).map((item) => (item && item.id === id && next ? Object.assign({}, item, { status: next }) : item));
  }

  function normalizeReplaySound(raw) {
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.notes)) return null;
    const notes = raw.notes.slice(0, 64).map((note) => {
      if (typeof note === 'number' && Number.isFinite(note)) return note;
      if (typeof note === 'string') return note.slice(0, 4);
      return null;
    }).filter((note) => note !== null);
    if (!notes.length) return null;
    const waves = ['sine', 'square', 'triangle', 'sawtooth'];
    return {
      notes,
      speed: Math.max(0.08, Math.min(1, Number(raw.speed) || 0.2)),
      wave: waves.includes(raw.wave) ? raw.wave : 'sine',
      gain: Math.max(0.01, Math.min(0.3, Number(raw.gain) || 0.11)),
      pace: Math.max(0.4, Math.min(2, Number(raw.pace) || 1)),
    };
  }

  function sanitizePrefs(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const out = {};
    Object.keys(DEFAULT_PREFS).forEach((key) => {
      if (key === 'popupPosition') out[key] = POPUP_POSITIONS.includes(src[key]) ? src[key] : DEFAULT_PREFS[key];
      else if (key === 'nightStart' || key === 'nightEnd') out[key] = parseHm(src[key]) >= 0 ? String(src[key]) : DEFAULT_PREFS[key];
      else out[key] = typeof src[key] === 'boolean' ? src[key] : DEFAULT_PREFS[key];
    });
    return out;
  }

  function applyUrgencyRules(base, source, now, prefs) {
    const p = sanitizePrefs(prefs);
    let out = URGENCIES.includes(base) ? base : 'mild';
    if (p.smartUrgency && source && typeof source === 'object') {
      const text = [source.text, source.label, source.note, source.title]
        .filter((value) => typeof value === 'string' && value)
        .join(' ');
      out = smartUrgency(out, text);
    }
    if (p.nightProfile) out = nightAdjustedUrgency(out, now === undefined ? new Date() : now, p);
    return out;
  }

  const API = {
    URGENCIES,
    POPUP_POSITIONS,
    DEFAULT_PREFS,
    HIGH_CONTRAST_RED,
    RED_CONTRAST,
    urgencyRank,
    classifyUrgency,
    maxUrgency,
    smartUrgency,
    parseHm,
    isNightTime,
    quietHoursNow,
    quietBadgeState,
    nightUrgency,
    nightAdjustedUrgency,
    needsRedConfirm,
    urgencesAllMild,
    resetUrgences,
    nextHourInfo,
    minutesToNextHour,
    snoozeCountdownText,
    cardClickDismisses,
    redRepeatGain,
    redPauseLabel,
    mutedBellInfo,
    notificationHeading,
    contrastRatio,
    contrastCheck,
    pushAlertHistory,
    updateAlertHistoryStatus,
    normalizeReplaySound,
    sanitizePrefs,
    applyUrgencyRules,
  };
  if (typeof window !== 'undefined') window.OverlayIdeasAlerts = API;

  /* Node tests load this file without a DOM; stop here in that case. */
  if (typeof document === 'undefined' || typeof document.getElementById !== 'function' || !OI) return;

  /* ---------- preferences and history stores ---------- */

  function getPrefs() {
    return sanitizePrefs(OI.read(PREFS_KEY, {}));
  }

  function savePrefs(patch) {
    const next = sanitizePrefs(Object.assign({}, getPrefs(), patch || {}));
    OI.write(PREFS_KEY, next);
    return next;
  }

  function historyList() {
    const raw = OI.read(HISTORY_KEY, []);
    return Array.isArray(raw) ? raw.filter((item) => item && typeof item === 'object').slice(0, HISTORY_MAX) : [];
  }

  function addHistory(entry) {
    const list = pushAlertHistory(historyList(), entry, HISTORY_MAX);
    OI.write(HISTORY_KEY, list);
    renderRecentAlerts();
    return list[0] ? list[0].id : '';
  }

  function setHistoryStatus(id, status) {
    if (!id) return;
    OI.write(HISTORY_KEY, updateAlertHistoryStatus(historyList(), id, status));
    renderRecentAlerts();
  }

  function adjustUrgencyForAlert(base, source) {
    return applyUrgencyRules(base, source, new Date(), getPrefs());
  }

  /* Hooks called by app-alerts.js (loaded before this file). */
  window.oiAlertsPrefs = getPrefs;
  window.oiAlertsAdjustUrgency = adjustUrgencyForAlert;
  window.oiAlertsRedGain = redRepeatGain;
  window.oiAlertsHistoryAdd = addHistory;
  window.oiAlertsHistoryStatus = setHistoryStatus;
  window.oiAlertsSyncMutedBell = function () { syncMutedBell(); };
  window.oiAlertsSnoozeNotice = function (untilAt, title) { showSnoozeNotice(untilAt, title); };
  window.oiAlertsSnoozeDue = function () { clearSnoozeNotice(); };

  /* ---------- settings panel extras ---------- */

  const SWITCHES = [
    ['oi-alerts-smart', 'smartUrgency', 'Smart urgency from note text', 'Words like URGENT raise an alert; RED ALERT or !!! make it red.'],
    ['oi-alerts-night', 'nightProfile', 'Night profile for urgency', 'From 22:00 to 07:00, Alert becomes Mild and RED ALERT becomes Alert.'],
    ['oi-alerts-confirm-red', 'confirmRed', 'Confirm before saving RED ALERT', 'Ask first when a picker changes to RED ALERT.'],
    ['oi-alerts-pause-red', 'pauseBeforeRed', 'Pause 3 seconds before RED ALERT', 'Show a Cancel button for 3 seconds before the red screen opens.'],
    ['oi-alerts-steady', 'steadyRed', 'Steady red screen (no flashing)', 'Keep the red screen still.'],
    ['oi-alerts-contrast', 'highContrastRed', 'High-contrast RED ALERT', 'Use dark red #b00000 with white text (7.4:1, AAA).'],
    ['oi-alerts-big-clock', 'bigClock', 'Bigger clock on the alert card', 'Clock text grows from 46 px to 64 px.'],
  ];
  const controlRefs = {};

  function makeSwitchRow(id, label, hint, onToggle) {
    const row = OI.el('div', 'setting-row');
    const grow = OI.el('div', 'grow');
    grow.append(OI.el('div', 'setting-name', label), OI.el('div', 'setting-hint', hint));
    const btn = OI.el('button', 'switch');
    btn.type = 'button';
    btn.id = id;
    btn.setAttribute('role', 'switch');
    btn.setAttribute('aria-label', label);
    btn.append(document.createElement('span'));
    btn.addEventListener('click', onToggle);
    row.append(grow, btn);
    return { row, btn };
  }

  function injectExtras() {
    const panel = OI.byId('panel-alerts');
    if (!panel || OI.byId('oi-alerts-extras')) return;
    const box = OI.el('div', 'group oi-box');
    box.id = 'oi-alerts-extras';
    box.append(OI.el('div', 'group-title', 'Alert extras'));
    SWITCHES.forEach(([id, key, label, hint]) => {
      const { row, btn } = makeSwitchRow(id, label, hint, () => {
        const prefs = getPrefs();
        savePrefs({ [key]: !prefs[key] });
        syncExtras();
      });
      controlRefs[key] = btn;
      box.append(row);
    });

    const posField = OI.el('label', 'field');
    posField.append(OI.el('span', 'mini-label', 'Popup card position'));
    const select = OI.el('select', 'oi-select');
    select.id = 'oi-alerts-popup-pos';
    select.setAttribute('aria-label', 'Popup card position');
    POS_LABELS.forEach(([value, label]) => {
      const option = OI.el('option', '', label);
      option.value = value;
      select.append(option);
    });
    select.addEventListener('change', () => {
      savePrefs({ popupPosition: select.value });
    });
    posField.append(select);
    box.append(posField);

    const check = OI.el('p', 'setting-hint');
    check.id = 'oi-alerts-contrast-line';
    check.textContent = `RED ALERT contrast check: white on ${HIGH_CONTRAST_RED} is ${RED_CONTRAST.rounded}:1 (${RED_CONTRAST.grade}).`;
    box.append(check);
    panel.append(box);

    const hist = OI.el('div', 'group');
    hist.id = 'oi-alerts-history-group';
    hist.append(OI.el('div', 'group-title', 'Recent alerts'));
    const list = OI.el('ul', 'list oi-alerts-history');
    list.id = 'oi-alerts-history-list';
    const empty = OI.el('p', 'empty', 'No alerts yet.');
    empty.id = 'oi-alerts-history-empty';
    const actions = OI.el('div', 'actions tight');
    const clear = OI.el('button', 'btn', 'Clear history');
    clear.type = 'button';
    clear.id = 'oi-alerts-history-clear';
    clear.addEventListener('click', () => {
      OI.write(HISTORY_KEY, []);
      renderRecentAlerts();
    });
    actions.append(clear);
    hist.append(list, empty, actions);
    panel.append(hist);
    renderRecentAlerts();
  }

  function syncExtras() {
    const prefs = getPrefs();
    SWITCHES.forEach(([, key]) => {
      const btn = controlRefs[key];
      if (!btn) return;
      btn.classList.toggle('on', prefs[key] === true);
      btn.setAttribute('aria-pressed', String(prefs[key] === true));
    });
    const select = OI.byId('oi-alerts-popup-pos');
    if (select && document.activeElement !== select) select.value = prefs.popupPosition;
    const reset = OI.byId('oi-alerts-reset-urgency');
    if (reset) reset.disabled = urgencesAllMild(settings.urgency);
    const line = OI.byId('oi-alerts-contrast-line');
    if (line) {
      const result = contrastCheck('#ffffff', prefs.highContrastRed ? HIGH_CONTRAST_RED : '#ff2e2e');
      line.textContent = `RED ALERT contrast check: white on ${prefs.highContrastRed ? HIGH_CONTRAST_RED : '#ff2e2e'} is ${result.rounded}:1 (${result.grade}). High contrast uses ${HIGH_CONTRAST_RED} (${RED_CONTRAST.rounded}:1, ${RED_CONTRAST.grade}).`;
    }
  }

  function renderRecentAlerts() {
    const list = OI.byId('oi-alerts-history-list');
    const empty = OI.byId('oi-alerts-history-empty');
    if (!list) return;
    const rows = historyList();
    list.textContent = '';
    rows.forEach((row) => {
      const item = OI.el('li', 'oi-alerts-history-item');
      const when = new Date(row.at);
      const time = Number.isFinite(when.getTime()) ? `${OI.pad2(when.getHours())}:${OI.pad2(when.getMinutes())}` : '';
      const head = OI.el('div', 'oi-alerts-history-head');
      head.append(
        OI.el('span', 'oi-badge', row.kind),
        OI.el('span', 'oi-alerts-history-status ' + row.status, row.status),
        OI.el('span', 'oi-muted', time)
      );
      item.append(head, OI.el('div', 'oi-alerts-history-title', row.title || 'Alert'));
      if (row.message) item.append(OI.el('div', 'oi-muted oi-alerts-history-msg', row.message));
      list.append(item);
    });
    if (empty) empty.hidden = rows.length > 0;
    const clear = OI.byId('oi-alerts-history-clear');
    if (clear) clear.disabled = rows.length === 0;
  }

  /* ---------- Reset urgences to Mild ---------- */

  function syncUrgencySelects() {
    const map = { timer: 'urgencyTimer', alarm: 'urgencyAlarm', reminder: 'urgencyReminder' };
    Object.keys(map).forEach((kind) => {
      const el = OI.byId(map[kind]);
      if (el) el.value = settings.urgency[kind];
    });
    RED_SELECTS.forEach((id) => {
      const el = OI.byId(id);
      if (el) redLast[id] = el.value || 'mild';
    });
  }

  function injectResetButton() {
    const test = OI.byId('urgencyTest');
    if (!test || OI.byId('oi-alerts-reset-urgency')) return;
    const btn = OI.el('button', 'btn', 'Reset urgences to Mild');
    btn.type = 'button';
    btn.id = 'oi-alerts-reset-urgency';
    btn.addEventListener('click', () => {
      Object.assign(settings.urgency, resetUrgences());
      save();
      syncUrgencySelects();
      syncExtras();
      OI.toast('Urgences set to Mild.', 'good');
    });
    if (test.parentNode) test.parentNode.insertBefore(btn, test.nextSibling);
    else test.closest('.group') && test.closest('.group').append(btn);
  }

  /* ---------- quiet-hours badge on the Settings hub card ---------- */

  function syncHubQuiet() {
    const card = document.querySelector('.hub-card[data-tab="alerts"]');
    if (!card) return;
    let badge = card.querySelector('.oi-alerts-quiet-badge');
    if (!badge) {
      badge = OI.el('span', 'oi-alerts-quiet-badge', 'Quiet');
      card.append(badge);
    }
    const text = quietBadgeState(new Date(), settings.alerts.quiet);
    badge.hidden = !text;
    badge.textContent = text;
    badge.title = text ? 'Quiet hours are on. Alerts stay silent and show in the app only.' : '';
  }

  /* ---------- muted-kind badge on the bell button ---------- */

  function syncMutedBell() {
    const bell = OI.byId('ovDndBtn');
    if (!bell) return;
    const stored = bell.getAttribute('data-oi-title-base');
    const current = bell.title || 'Do not disturb: mute app sounds';
    if (stored === null || (current !== stored && current.indexOf(' muted (') === -1)) {
      bell.setAttribute('data-oi-title-base', current);
    }
    const base = bell.getAttribute('data-oi-title-base') || 'Do not disturb: mute app sounds';
    let info = { dot: false, count: 0, labels: [], title: '' };
    try {
      if (typeof alertSilence !== 'undefined' && typeof SILENCE_KINDS !== 'undefined') {
        info = mutedBellInfo(alertSilence, Date.now(), SILENCE_KINDS);
      }
    } catch (err) {
      info = { dot: false, count: 0, labels: [], title: '' };
    }
    bell.classList.toggle('oi-alerts-has-muted', info.dot);
    bell.setAttribute('data-oi-muted', info.dot ? info.title : '');
    bell.title = info.dot ? `${base} ${info.title}.` : base;
  }

  /* ---------- snooze countdown notice ---------- */

  let snoozeState = null;
  let snoozeTicker = null;
  let snoozeHideTimer = null;

  function ensureSnoozeNotice() {
    if (OI.byId('oi-alerts-snooze')) return;
    const box = OI.el('div', 'oi-alerts-snooze');
    box.id = 'oi-alerts-snooze';
    box.setAttribute('role', 'status');
    box.setAttribute('aria-live', 'polite');
    box.hidden = true;
    const text = OI.el('span', '');
    text.id = 'oi-alerts-snooze-text';
    const hide = OI.el('button', 'oi-btn', 'Hide');
    hide.type = 'button';
    hide.id = 'oi-alerts-snooze-hide';
    hide.addEventListener('click', clearSnoozeNotice);
    box.append(text, hide);
    document.body.append(box);
  }

  function updateSnoozeNotice() {
    const box = OI.byId('oi-alerts-snooze');
    if (!box || !snoozeState) return;
    const text = OI.byId('oi-alerts-snooze-text');
    const left = snoozeState.untilAt - Date.now();
    if (text) {
      const when = new Date(snoozeState.untilAt);
      const prefix = snoozeState.title ? `${snoozeState.title} · ` : '';
      text.textContent = `${prefix}Snoozed to ${OI.pad2(when.getHours())}:${OI.pad2(when.getMinutes())}. ${snoozeCountdownText(left)}`;
    }
    if (left <= 0) {
      clearInterval(snoozeTicker);
      snoozeTicker = null;
      clearTimeout(snoozeHideTimer);
      snoozeHideTimer = setTimeout(() => {
        if (snoozeState && snoozeState.untilAt <= Date.now()) clearSnoozeNotice();
      }, 2500);
    }
  }

  function showSnoozeNotice(untilAt, title) {
    ensureSnoozeNotice();
    const box = OI.byId('oi-alerts-snooze');
    const until = Number(untilAt) || 0;
    if (!box || !until) return;
    clearTimeout(snoozeHideTimer);
    snoozeState = { untilAt: until, title: String(title || '').slice(0, 60) };
    box.hidden = false;
    updateSnoozeNotice();
    clearInterval(snoozeTicker);
    snoozeTicker = setInterval(updateSnoozeNotice, 500);
  }

  function clearSnoozeNotice() {
    const box = OI.byId('oi-alerts-snooze');
    if (box) box.hidden = true;
    snoozeState = null;
    clearInterval(snoozeTicker);
    snoozeTicker = null;
    clearTimeout(snoozeHideTimer);
    snoozeHideTimer = null;
  }

  /* ---------- snooze to the next full hour in the in-app ring dialog ---------- */

  function updateRingNextHour() {
    const btn = OI.byId('oi-alert-next-hour');
    if (!btn) return;
    const info = nextHourInfo();
    btn.textContent = `Snooze to ${info.label}`;
    btn.title = `Snooze until ${info.label} (${info.minutes} min).`;
    btn.dataset.minutes = String(info.minutes);
  }

  function injectRingNextHour() {
    const actions = document.querySelector('#ringing .ring-actions');
    if (!actions) return;
    let btn = OI.byId('oi-alert-next-hour');
    if (!btn) {
      btn = OI.el('button', 'btn', 'Snooze to next hour');
      btn.id = 'oi-alert-next-hour';
      btn.type = 'button';
      btn.addEventListener('click', () => {
        if (typeof snoozeCurrent === 'function') snoozeCurrent(nextHourInfo().minutes);
      });
      const stop = OI.byId('ringStopRepeat');
      if (stop && stop.parentNode === actions) actions.insertBefore(btn, stop);
      else actions.append(btn);
    }
    updateRingNextHour();
  }

  /* ---------- smart urgency and RED confirm hooks ---------- */

  const RED_SELECTS = ['urgencyTimer', 'urgencyAlarm', 'urgencyReminder', 'timerUrgency', 'alarmUrgency', 'reminderUrgency'];
  const redLast = {};
  const RED_CONFIRM_TEXT = 'Use RED ALERT? It flashes the full screen and rings up to three times.';

  function syncRedLast() {
    RED_SELECTS.forEach((id) => {
      const el = OI.byId(id);
      if (el) redLast[id] = el.value || 'mild';
    });
  }

  function confirmRedChange(prev, next) {
    if (!needsRedConfirm(prev, next)) return true;
    if (!getPrefs().confirmRed) return true;
    if (typeof window.confirm !== 'function') return true;
    try {
      return window.confirm(RED_CONFIRM_TEXT);
    } catch (err) {
      return true;
    }
  }

  function raiseUrgencySelect(id, text) {
    const el = OI.byId(id);
    if (!el) return;
    const prev = el.value || 'mild';
    const next = smartUrgency(prev, text);
    if (next === prev) return;
    if (next === 'red' && !confirmRedChange(prev, 'red')) return;
    el.value = next;
    redLast[id] = next;
  }

  function onCaptureChange(event) {
    const el = event.target;
    if (!el || !el.id || !RED_SELECTS.includes(el.id)) return;
    const prev = Object.prototype.hasOwnProperty.call(redLast, el.id) ? redLast[el.id] : 'mild';
    const next = el.value;
    if (needsRedConfirm(prev, next) && getPrefs().confirmRed) {
      let ok = true;
      try {
        ok = typeof window.confirm === 'function' ? window.confirm(RED_CONFIRM_TEXT) : true;
      } catch (err) {
        ok = true;
      }
      if (!ok) {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        el.value = prev;
        return;
      }
    }
    redLast[el.id] = next;
  }

  function onCaptureSubmit(event) {
    const form = event.target;
    if (!form || !form.id || !getPrefs().smartUrgency) return;
    if (form.id === 'alarmForm') {
      const label = OI.byId('alarmLabel');
      const note = OI.byId('alarmNote');
      const text = [label ? label.value : '', note ? note.value : ''].join(' ');
      raiseUrgencySelect('alarmUrgency', text);
    } else if (form.id === 'reminderForm') {
      const box = OI.byId('reminderText');
      raiseUrgencySelect('reminderUrgency', box ? box.value : '');
    }
  }

  function onCaptureClick(event) {
    const target = event.target && event.target.closest ? event.target : null;
    if (!target) return;
    if (target.closest('#timerStart')) {
      if (!getPrefs().smartUrgency) return;
      if (typeof timer === 'undefined' || typeof settings === 'undefined') return;
      const el = OI.byId('timerUrgency');
      const effective = (el && el.value) || timer.urgency || settings.urgency.timer || 'mild';
      const next = smartUrgency(effective, timer.note || '');
      if (next !== effective && !(next === 'red' && !confirmRedChange(effective, 'red'))) {
        timer.urgency = next;
        if (el) el.value = next;
        redLast.timerUrgency = next;
        save();
      }
    } else if (target.closest('#ovDndBtn')) {
      setTimeout(syncMutedBell, 0);
    }
  }

  /* ---------- init ---------- */

  function afterRenderSettings() {
    injectExtras();
    injectResetButton();
    syncExtras();
    syncHubQuiet();
    syncMutedBell();
    syncRedLast();
  }

  function init() {
    injectExtras();
    injectResetButton();
    ensureSnoozeNotice();
    injectRingNextHour();
    OI.wrap('renderSettings', afterRenderSettings);
    OI.wrap('openAlert', () => {
      updateRingNextHour();
      syncRedLast();
    });
    document.addEventListener('change', onCaptureChange, true);
    document.addEventListener('submit', onCaptureSubmit, true);
    document.addEventListener('click', onCaptureClick, true);
    document.addEventListener('pointerdown', () => {
      if (typeof window.oiAlertsPopupClosed === 'function') window.oiAlertsPopupClosed();
    }, true);
    window.addEventListener('focus', () => {
      if (typeof window.oiAlertsPopupClosed === 'function') window.oiAlertsPopupClosed();
    });
    afterRenderSettings();
    setInterval(updateRingNextHour, 10000);
    setInterval(syncMutedBell, 15000);
    setInterval(syncHubQuiet, 30000);
  }

  OI.ready(init);
})();
