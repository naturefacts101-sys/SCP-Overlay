'use strict';

/* Copy text from anywhere in the app. Uses the shared clipboard helper in tools.js. */
function copyNoteText(text) {
  const value = String(text == null ? '' : text);
  if (!value) return Promise.resolve(false);
  if (window.Tools && typeof window.Tools.copyText === 'function') return window.Tools.copyText(value);
  const bridge = window.overlay && window.overlay.copy;
  if (bridge) {
    try {
      return Promise.resolve(bridge(value)).then(() => true).catch(() => false);
    } catch (err) {
      return Promise.resolve(false);
    }
  }
  return Promise.resolve(false);
}

/* Core state, settings, colors and saving. Shared rules live in shared.js. */

const Shared = window.OverlayShared;
const {
  STORAGE_KEY,
  LEGACY_KEY,
  DEFAULT_TIMER,
  MAX_DURATION,
  MAX_TIMERS,
  MAX_REMINDERS,
  MAX_ALARMS,
  MAX_SNOOZES,
  MAX_LAPS,
  MAX_CUSTOM_SOUNDS,
  MAX_NOTES,
  MAX_NOTE_FOLDERS,
  MAX_TIMER_PRESETS,
  MAX_REPEATS,
  MAX_QUICK_MINUTES,
  DEFAULT_QUICK_HOTKEY,
  DEFAULT_TIMER_PRESETS,
  WEEKDAYS,
  REPEAT_TYPES,
  DELIVERY_TYPES,
  URGENCY_LEVELS,
  AUTO_ACTIONS,
  AUTO_LABELS,
  DETACHED_ACTIONS,
  DIM_MODES,
  HIDE_ANIMS,
  SCALE_MIN,
  SCALE_MAX,
  ALARM_TIME_RE,
  DEFAULT_THEME,
  pad,
  clamp,
  esc,
  uid,
  safeId,
  isoOrNull,
  safeHex,
  mergeKnown,
  isObject,
  hasOwn,
  normalizeRepeat,
  normalizeTimer,
  normalizeAlarm,
  normalizeReminder,
  normalizeSnooze,
  normalizeStopwatch,
  normalizeCustomSound,
  normalizeFocusProfile,
  normalizeBar,
  normalizeTimerPreset,
  normalizeNote,
  normalizeNoteFolders,
  normalizeNotesSettings,
  normalizeStats,
  normalizeQuiet,
  normalizeQuick,
  safeHotkey,
} = Shared;

const OVERLAY = window.overlay || null;
/* The overhaul UI layer checks this name. Keep one bridge object for both. */
window.OVERLAY = OVERLAY;
const $ = (id) => document.getElementById(id);

const NOTE_KEYS = ['rest', 'C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4', 'C5', 'D5', 'E5', 'G5', 'A5', 'C6'];
const NOTE_FREQ = {
  rest: 0,
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  F4: 349.23,
  G4: 392.0,
  A4: 440.0,
  B4: 493.88,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  G5: 783.99,
  A5: 880.0,
  C6: 1046.5,
};
const WAVES = ['sine', 'square', 'triangle', 'sawtooth'];
const TOOL_TABS = ['timer', 'alarm', 'stopwatch', 'reminders', 'calc', 'check', 'savedcheck', 'notes', 'study', 'stats'];
const SETTINGS_TABS = ['sound', 'tones', 'alerts', 'ui', 'update', 'focus', 'bar', 'backups'];
const TABS = [...TOOL_TABS, ...SETTINGS_TABS, 'hub'];
const TAB_ALIASES = {
  settings: 'hub',
  sounds: 'sound',
  melody: 'tones',
  tones: 'tones',
  appearance: 'ui',
  theme: 'ui',
  fade: 'alerts',
  alerts: 'alerts',
  auto: 'focus',
  hover: 'focus',
  modules: 'study',
  tools: 'study',
  studymodules: 'study',
  updates: 'update',
};
const MODULES = [
  { id: 'timer', label: 'Timer' },
  { id: 'alarm', label: 'Alarm' },
  { id: 'stopwatch', label: 'Stopwatch' },
  { id: 'reminders', label: 'Reminders' },
  { id: 'calc', label: 'Calc' },
  { id: 'check', label: 'Checklist' },
  { id: 'savedcheck', label: 'Saved lists' },
  { id: 'notes', label: 'Notes' },
];
const BAR_SHORT = { timer: 'Timer', alarm: 'Alarm', stopwatch: 'Watch', reminders: 'Remind', calc: 'Calc', check: 'Lists', savedcheck: 'Saved', notes: 'Notes' };
/* Modules that stay on the bar: they open in the card, not in a detached window. */
const BAR_FIXED_MODULES = ['notes'];
const SECTION_TITLES = { hub: 'Settings', sound: 'Sound', tones: 'Tones', alerts: 'Alerts', ui: 'UI', update: 'Update', focus: 'Focus', bar: 'Bar', backups: 'Backups', calc: 'Calc', check: 'Checklist', savedcheck: 'Saved lists', notes: 'Notes', study: 'Study' };
const AUTO_HOTKEY = 'Control+Alt+O';
const URGENCY_SOUND = {
  mild: { gain: 0.11, pace: 1, notifyMs: 25000 },
  alert: { gain: 0.17, pace: 0.85, notifyMs: 15000 },
  red: { gain: 0.26, pace: 0.62, notifyMs: 8000 },
};
const BUILTIN_MELODIES = {
  default: { name: 'Standard', speed: 0.22, wave: 'sine', notes: ['E5', 'A5', 'E5'] },
  chime: { name: 'Chime', speed: 0.3, wave: 'sine', notes: ['C5', 'E5', 'G5', 'C6'] },
  pulse: { name: 'Pulse', speed: 0.14, wave: 'square', notes: ['A4', 'rest', 'A4', 'rest', 'A4', 'rest'] },
  alarm: { name: 'Alarm', speed: 0.2, wave: 'square', notes: ['G5', 'C6', 'rest', 'G5', 'C6'] },
};
const ITEM_URGENCIES = [
  ['', 'Default urgency'],
  ['mild', 'Mild'],
  ['alert', 'Alert (red edge)'],
  ['red', 'RED ALERT (full screen)'],
];

const defaultFocusProfile = () => ({ action: 'off', delayMs: 3000, dimMode: 'to', dimTo: 0.24, dimBy: 0.6, dimRestore: true });

const state = {
  tab: 'timer',
  pinned: true,
  timer: { duration: DEFAULT_TIMER, note: '', urgency: '', sound: '', repeats: 1, repeatBreak: 0 },
  timerPresets: DEFAULT_TIMER_PRESETS.map((preset) => ({ ...preset })),
  timers: [],
  alarms: [],
  notes: [],
  noteFolders: [],
  noteOrder: [],
  trash: [],
  stats: { timersDone: 0, alarmsFired: 0, remindersDone: 0, notesAdded: 0 },
  stopwatch: { elapsed: 0, startedAt: null, running: false, laps: [], sessions: [], target: 0 },
  reminders: [],
  snoozes: [],
  settings: {
    alerts: {
      popup: true,
      timer: { enabled: true, leadSeconds: 30 },
      alarm: { enabled: true, leadSeconds: 30 },
      quiet: normalizeQuiet(null),
    },
    stopwatch: { onStart: 'nothing', hotkey: 'Control+Alt+S' },
    quick: normalizeQuick(null),
    theme: { ...DEFAULT_THEME },
    myThemes: [],
    ui: { scale: 1, opacity: 1, motion: true, followSystemMotion: true, hideAnim: 'suck', startFullscreen: false, highContrast: false, drawnIcons: true },
    focus: { mode: 'card', card: defaultFocusProfile(), bar: defaultFocusProfile(), hotkey: AUTO_HOTKEY },
    bar: { enabled: false, collapsed: false, open: null, modules: MODULES.map((module) => module.id), detached: {}, locked: false, anchor: null, presets: [], hideIdle: true },
    urgency: { timer: 'mild', alarm: 'mild', reminder: 'mild' },
    newItem: { alarmUrgency: '', alarmSound: '', reminderUrgency: '', reminderSound: '' },
    sounds: { alert: 'default', reminder: 'default', custom: [], hover: true, click: true, alertSeconds: 60 },
    backups: { keep: Shared.DEFAULT_BACKUPS },
    notes: normalizeNotesSettings(null),
    awayHours: 4,
  },
  calc: Tools.blankCalc(),
  check: Tools.blankCheck(),
};

const timer = state.timer;
const sw = state.stopwatch;
const settings = state.settings;

const repeatDraft = { weekdays: [], monthDays: [] };
const pendingRings = [];
let currentAlert = null;
let ringOpen = false;
let fadeKind = null;
let fadeAlarmId = null;
let swPassthrough = false;
let swMinimized = false;
let captureTarget = null;
let autoRuntime = { action: 'off', delayMs: 3000, active: null };
let autoPauseSent = false;
let autoPushTimer = null;
let barWindowMode = 'card';
let barPage = 'layout';
let melodyDraft = ['C5', 'E5', 'G5', 'C6', 'rest', 'rest', 'rest', 'rest'];
let toneEditId = null;
let lastAlert = null;
let lastToolTab = 'timer';
let barDragSuppress = false;
let moduleSyncAt = 0;
let hideAnimTimer = null;
let newItemSelectsReady = false;

let idleSeconds = 0;
let idleChecked = false;
let away = false;

/* ---------- Errors and backups ---------- */

function reportError(where, err) {
  try {
    console.warn(`Overlay: ${where}`, err);
  } catch (warnErr) {
    /* logging must never stop the app */
  }
  if (!OVERLAY || typeof OVERLAY.logError !== 'function') return;
  try {
    OVERLAY.logError({
      where: String(where).slice(0, 60),
      message: String((err && err.message) || err || 'Unknown error').slice(0, 500),
      stack: err && err.stack ? String(err.stack).slice(0, 1200) : '',
    });
  } catch (logErr) {
    /* the log is optional */
  }
}

const AUTO_BACKUP_EVERY = 10 * 60 * 1000;
let lastAutoBackupAt = 0;

/* Automatic backups go to the main process. It keeps the newest N files. */
function autoBackup(text) {
  if (!OVERLAY || typeof OVERLAY.backupAuto !== 'function') return;
  const now = Date.now();
  if (now - lastAutoBackupAt < AUTO_BACKUP_EVERY) return;
  lastAutoBackupAt = now;
  try {
    OVERLAY.backupAuto({ text, reason: 'auto', keep: settings.backups.keep, media: backupMediaIds() });
  } catch (err) {
    /* the backup is optional */
  }
}

/* Media files used by notes, for backups (folder backups include them). */
function backupMediaIds() {
  try {
    if (typeof collectNoteMediaIds === 'function') return [...collectNoteMediaIds()];
  } catch (err) {
    /* the notes module may not be ready */
  }
  return [];
}

/* Make a named backup now (manual button, before import, before restore). */
async function backupNow(reason = 'manual') {
  if (!OVERLAY || typeof OVERLAY.backupSave !== 'function') return { ok: false, error: 'offline' };
  try {
    let text = JSON.stringify(state);
    if (window.OverlayIdeasPack && typeof window.OverlayIdeasPack.attachText === 'function') text = window.OverlayIdeasPack.attachText(text);
    return await OVERLAY.backupSave({ text, reason, keep: settings.backups.keep, media: backupMediaIds() });
  } catch (err) {
    reportError('backup', err);
    return { ok: false, error: 'write' };
  }
}

/* Add to a saved counter. Unknown keys are ignored. */
function bumpStat(key, by = 1) {
  const base = normalizeStats(state.stats);
  if (!hasOwn(base, key)) return;
  base[key] = clamp(Math.round((Number(base[key]) || 0) + (Number(by) || 1)), 0, 1000000000);
  state.stats = base;
}

/* Ready-made color sets for the theme picks. */
const THEME_PRESETS = [
  { name: 'Foundation', accent: '#e8ecf1', background: '#070809', text: '#e3e6ea' },
  { name: 'Amber', accent: '#f0b24a', background: '#0c0904', text: '#f1e5cf' },
  { name: 'Ice', accent: '#7cc4f5', background: '#050a10', text: '#dbe8f4' },
  { name: 'Mint', accent: '#7fdfae', background: '#05100b', text: '#dcefe4' },
  { name: 'Crimson', accent: '#ff7070', background: '#0f0607', text: '#f3dcdc' },
  { name: 'Violet', accent: '#b49bf7', background: '#0a0714', text: '#e5def6' },
];

/* Merge a backup into the current data: add items that are not there yet.
   Settings, the open timer draft, the stopwatch and the active tab stay. */
function mergeStates(current, incoming) {
  const cur = isObject(current) ? JSON.parse(JSON.stringify(current)) : {};
  const inc = isObject(incoming) ? incoming : {};
  const textKey = (value) => String(value == null ? '' : value).trim().toLowerCase();
  const union = (a, b, keys, cap) => {
    const out = Array.isArray(a) ? a.slice() : [];
    const seen = new Set();
    const add = (item) => {
      keys.forEach((fn) => {
        try {
          const key = fn(item);
          if (key) seen.add(key);
        } catch (err) {
          /* a broken key only means less de-duplication */
        }
      });
    };
    out.forEach(add);
    (Array.isArray(b) ? b : []).forEach((item) => {
      if (!isObject(item)) return;
      let duplicate = false;
      keys.forEach((fn) => {
        try {
          const key = fn(item);
          if (key && seen.has(key)) duplicate = true;
        } catch (err) {
          /* ignore */
        }
      });
      if (duplicate) return;
      out.push(item);
      add(item);
    });
    return cap ? out.slice(0, cap) : out;
  };
  const idKey = (item) => (item && typeof item.id === 'string' && item.id ? `id:${item.id}` : '');
  cur.timers = union(cur.timers, inc.timers, [idKey, (t) => `t:${t.duration}|${textKey(t.note)}|${t.urgency || ''}`], MAX_TIMERS);
  cur.alarms = union(
    cur.alarms,
    inc.alarms,
    [idKey, (a) => `a:${a.time}|${textKey(a.label)}|${textKey(a.note)}|${(Array.isArray(a.days) ? a.days : []).join(',')}`],
    MAX_ALARMS
  );
  cur.reminders = union(
    cur.reminders,
    inc.reminders,
    [idKey, (r) => `r:${textKey(r.text)}|${r.nextDue || r.due || ''}|${(r.repeat && r.repeat.type) || 'none'}`],
    MAX_REMINDERS
  );
  cur.snoozes = union(cur.snoozes, inc.snoozes, [idKey], MAX_SNOOZES);
  cur.notes = union(cur.notes, inc.notes, [idKey, (n) => `n:${textKey(n.text)}`], MAX_NOTES);
  cur.noteFolders = union(cur.noteFolders, inc.noteFolders, [idKey], MAX_NOTE_FOLDERS);
  cur.timerPresets = union(cur.timerPresets, inc.timerPresets, [(p) => `p:${p.minutes}|${textKey(p.name)}`], MAX_TIMER_PRESETS);
  const curCheck = isObject(cur.check) ? cur.check : {};
  const incCheck = isObject(inc.check) ? inc.check : {};
  curCheck.lists = union(
    curCheck.lists,
    incCheck.lists,
    [idKey, (l) => `l:${textKey(l.title)}|${(l.items || []).length}|${(l.nodes || []).length}`],
    40
  );
  curCheck.saved = union(curCheck.saved, incCheck.saved, [idKey], 20);
  if (!isObject(curCheck.cleanDone)) curCheck.cleanDone = {};
  if (isObject(incCheck.cleanDone)) {
    Object.keys(incCheck.cleanDone).forEach((id) => {
      if (id === '__proto__' || id === 'constructor' || id === 'prototype') return;
      if (!hasOwn(curCheck.cleanDone, id)) curCheck.cleanDone[id] = incCheck.cleanDone[id];
    });
  }
  cur.check = curCheck;
  const curCalc = isObject(cur.calc) ? cur.calc : {};
  const incCalc = isObject(inc.calc) ? inc.calc : {};
  if (isObject(curCalc.simple) || isObject(incCalc.simple)) {
    const curSimple = isObject(curCalc.simple) ? curCalc.simple : { entries: [], undo: null };
    const incSimple = isObject(incCalc.simple) ? incCalc.simple : {};
    curSimple.entries = union(curSimple.entries, incSimple.entries, [idKey, (e) => `e:${textKey(e.expr)}`], 200);
    curCalc.simple = curSimple;
  }
  curCalc.entries = union(curCalc.entries, incCalc.entries, [idKey, (e) => `e:${textKey(e.expr)}`], 200);
  curCalc.vars = union(curCalc.vars, incCalc.vars, [(v) => (v && typeof v.name === 'string' ? `v:${v.name.toLowerCase()}` : '')], 100);
  curCalc.sheets = union(curCalc.sheets, incCalc.sheets, [idKey], 50);
  cur.calc = curCalc;
  /* Counters are summed with safe keys only, so a backup cannot touch a prototype. */
  cur.stats = Shared.mergeSafeCounts(cur.stats, inc.stats);
  return cur;
}

/* Quiet hours: a window that can cross midnight. Start equal to end means all day. */
function inQuietHours(now = new Date()) {
  const quiet = settings.alerts.quiet;
  if (!quiet || !quiet.enabled) return false;
  const toMin = (text) => {
    const match = /^(\d{2}):(\d{2})$/.exec(text || '');
    return match ? Number(match[1]) * 60 + Number(match[2]) : -1;
  };
  const start = toMin(quiet.start);
  const end = toMin(quiet.end);
  if (start < 0 || end < 0) return false;
  const nowMin = now.getHours() * 60 + now.getMinutes();
  if (start === end) return true;
  return start < end ? nowMin >= start && nowMin < end : nowMin >= start || nowMin < end;
}

window.addEventListener('error', (event) => reportError('window', event.error || event.message));
window.addEventListener('unhandledrejection', (event) => reportError('promise', event.reason));

/* ---------- Color helpers ---------- */

function hexToRgb(hex) {
  const clean = String(hex || '').replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return { r: 255, g: 255, b: 255 };
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

function rgbToHex({ r, g, b }) {
  const part = (n) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
  return `#${part(r)}${part(g)}${part(b)}`;
}

function mixHex(a, b, t) {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  return rgbToHex({ r: A.r + (B.r - A.r) * t, g: A.g + (B.g - A.g) * t, b: A.b + (B.b - A.b) * t });
}

function alphaHex(hex, alpha) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function luminance(hex) {
  const { r, g, b } = hexToRgb(hex);
  const channel = (value) => {
    const v = value / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function currentPalette() {
  const accent = safeHex(settings.theme.accent, DEFAULT_THEME.accent);
  const bg = safeHex(settings.theme.background, DEFAULT_THEME.background);
  const text = safeHex(settings.theme.text, DEFAULT_THEME.text);
  return {
    accent,
    accent2: mixHex(accent, '#ffffff', 0.35),
    accentSoft: alphaHex(accent, 0.14),
    accentLine: alphaHex(accent, 0.42),
    accentStrong: alphaHex(accent, 0.62),
    accentGlow: alphaHex(accent, 0.2),
    contrast: luminance(accent) > 0.55 ? '#0a0b0d' : '#ffffff',
    bg,
    text,
    panel: mixHex(bg, text, 0.07),
    panel2: mixHex(bg, text, 0.1),
    line: mixHex(bg, text, 0.17),
    lineSoft: mixHex(bg, text, 0.1),
    muted: mixHex(bg, text, 0.56),
    dim: mixHex(bg, text, 0.35),
  };
}

function prefersReducedMotion() {
  try {
    return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  } catch (err) {
    return false;
  }
}

/* "Animate the bar" off wins. Otherwise the system reduced-motion setting decides when followed. */
function motionEnabled() {
  const ui = settings.ui || {};
  const pref = ui.motion === false ? 'reduce' : ui.followSystemMotion === false ? 'full' : 'system';
  if (window.OverlayOverhaul && typeof OverlayOverhaul.resolveReducedMotion === 'function') {
    return !OverlayOverhaul.resolveReducedMotion(pref, prefersReducedMotion());
  }
  return ui.motion !== false && !(ui.followSystemMotion !== false && prefersReducedMotion());
}

function applyTheme() {
  const palette = currentPalette();
  const root = document.documentElement.style;
  root.setProperty('--accent', palette.accent);
  root.setProperty('--accent-2', palette.accent2);
  root.setProperty('--accent-soft', palette.accentSoft);
  root.setProperty('--accent-line', palette.accentLine);
  root.setProperty('--accent-strong', palette.accentStrong);
  root.setProperty('--accent-glow', palette.accentGlow);
  root.setProperty('--accent-contrast', palette.contrast);
  root.setProperty('--bg', palette.bg);
  root.setProperty('--panel', palette.panel);
  root.setProperty('--panel-2', palette.panel2);
  root.setProperty('--line', palette.line);
  root.setProperty('--line-soft', palette.lineSoft);
  root.setProperty('--text', palette.text);
  root.setProperty('--muted', palette.muted);
  root.setProperty('--dim', palette.dim);

  const bg = hexToRgb(palette.bg);
  const scale = clamp(Number(settings.ui.scale) || 1, SCALE_MIN, SCALE_MAX);
  root.setProperty('--bg-rgb', `${bg.r}, ${bg.g}, ${bg.b}`);
  root.setProperty('--fs', String(scale));
  root.setProperty('--app-alpha', String(clamp(Number(settings.ui.opacity) || 1, 0.4, 1)));
  const noteSize = settings.notes && ['small', 'medium', 'large'].includes(settings.notes.controlSize) ? settings.notes.controlSize : 'medium';
  document.documentElement.setAttribute('data-nt-size', noteSize);
  document.documentElement.classList.toggle('nt-motion-off', !motionEnabled());
  document.documentElement.dataset.motion = motionEnabled() ? 'on' : 'off';
  if (window.OverlayOverhaul && typeof OverlayOverhaul.themeContrast === 'function') {
    const contrast = OverlayOverhaul.themeContrast({ background: palette.bg, text: palette.text, accent: palette.accent });
    document.documentElement.dataset.contrast = contrast.passesAA ? 'aa' : 'low';
    if (window.OverlayOverhaulUI && typeof window.OverlayOverhaulUI.refreshContrast === 'function') {
      window.OverlayOverhaulUI.refreshContrast(contrast);
    }
  }
}

/* ---------- Format helpers ---------- */

function fmtClock(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
}

function fmtStopwatch(ms) {
  const total = Math.max(0, ms);
  const centis = Math.floor((total % 1000) / 10);
  const seconds = Math.floor((total % 60000) / 1000);
  const minutes = Math.floor(total / 60000);
  const hours = Math.floor(minutes / 60);
  const head = hours > 0 ? `${pad(hours)}:${pad(minutes % 60)}` : pad(minutes);
  return `${head}:${pad(seconds)}.${pad(centis)}`;
}

function prettyTime(hhmm) {
  const parts = String(hhmm).split(':').map(Number);
  if (parts.length < 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) return hhmm;
  const date = new Date();
  date.setHours(parts[0], parts[1], 0, 0);
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function dueLabel(date) {
  const now = new Date();
  const time = date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  if (date.toDateString() === now.toDateString()) return `today ${time}`;
  if (date.toDateString() === tomorrow.toDateString()) return `tomorrow ${time}`;
  return `${date.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}, ${time}`;
}

function historyDate(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

function repeatDescription(repeat) {
  if (!repeat || repeat.type === 'none') return '';
  if (repeat.type === 'daily') return 'Daily';
  if (repeat.type === 'weekly') return 'Weekly';
  if (repeat.type === 'biweekly') return 'Every 2 weeks';
  if (repeat.type === 'monthly') return 'Monthly';
  const parts = [];
  if (repeat.weekdays.length) {
    parts.push(`Every ${repeat.weekdays.slice().sort((a, b) => a - b).map((d) => WEEKDAYS[d]).join(' + ')}`);
  }
  if (repeat.monthDays.length) {
    parts.push(`days ${repeat.monthDays.slice().sort((a, b) => a - b).join(', ')} of each month`);
  }
  return parts.join(' · ') || 'Custom';
}

function computeNext(reminder, fromMs = Date.now()) {
  const base = reminder.due ? new Date(reminder.due) : null;
  if (!base || Number.isNaN(base.getTime())) return null;
  const repeat = normalizeRepeat(reminder.repeat);
  if (repeat.type === 'none') return base;

  const baseDay = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  const startDay = new Date(Math.max(fromMs, base.getTime()));
  startDay.setHours(0, 0, 0, 0);
  const hours = base.getHours();
  const minutes = base.getMinutes();

  for (let i = 0; i < 400; i += 1) {
    const day = new Date(startDay);
    day.setDate(startDay.getDate() + i);
    const diffDays = Math.round((day - baseDay) / 86400000);
    if (diffDays < 0) continue;

    let match = false;
    if (repeat.type === 'daily') match = true;
    else if (repeat.type === 'weekly') match = day.getDay() === base.getDay();
    else if (repeat.type === 'biweekly') match = day.getDay() === base.getDay() && diffDays % 14 === 0;
    else if (repeat.type === 'monthly') {
      const lastDay = new Date(day.getFullYear(), day.getMonth() + 1, 0).getDate();
      match = day.getDate() === Math.min(base.getDate(), lastDay);
    } else if (repeat.type === 'custom') {
      const weekdayOk = repeat.weekdays.length > 0 && repeat.weekdays.includes(day.getDay());
      const monthOk = repeat.monthDays.length > 0 && repeat.monthDays.includes(day.getDate());
      match = weekdayOk || monthOk;
    }
    if (!match) continue;

    const candidate = new Date(day);
    candidate.setHours(hours, minutes, 0, 0);
    if (candidate.getTime() > fromMs && candidate.getTime() >= base.getTime()) return candidate;
  }
  return null;
}

/* ---------- Storage ---------- */

/* One loader per saved key. A bad key never stops the other keys. */
const LOADERS = {
  tab: (value) => {
    if (typeof value === 'string') state.tab = value;
  },
  pinned: (value) => {
    if (typeof value === 'boolean') state.pinned = value;
  },
  timer: (value) => {
    if (!isObject(value)) return;
    timer.duration = Number(value.duration) || timer.duration;
    timer.note = typeof value.note === 'string' ? value.note.slice(0, 80) : '';
    timer.urgency = URGENCY_LEVELS.includes(value.urgency) ? value.urgency : '';
    timer.sound = typeof value.sound === 'string' ? value.sound.slice(0, 64) : '';
    timer.repeats = clamp(Math.floor(Number(value.repeats) || 1), 1, MAX_REPEATS);
    timer.repeatBreak = clamp(Math.floor(Number(value.repeatBreak) || 0), 0, 60);
  },
  timers: (value, saved) => {
    if (Array.isArray(value)) {
      state.timers = value.map(normalizeTimer).filter(Boolean);
    } else if (isObject(saved.timer) && (saved.timer.running || saved.timer.endsAt)) {
      /* A saved draft timer from before the multi-timer list. */
      const legacy = normalizeTimer({ ...saved.timer });
      if (legacy) state.timers = [legacy];
    }
  },
  stopwatch: (value) => {
    if (isObject(value)) mergeKnown(sw, value);
  },
  alarms: (value) => {
    if (Array.isArray(value)) {
      state.alarms = value
        .filter((item) => isObject(item) && typeof item.time === 'string' && ALARM_TIME_RE.test(item.time))
        .slice(0, MAX_ALARMS)
        .map(normalizeAlarm);
    }
  },
  reminders: (value) => {
    if (Array.isArray(value)) {
      state.reminders = value
        .filter((item) => isObject(item) && typeof item.text === 'string')
        .slice(0, MAX_REMINDERS)
        .map(normalizeReminder);
    }
  },
  snoozes: (value) => {
    if (Array.isArray(value)) {
      state.snoozes = value
        .filter((item) => isObject(item) && isoOrNull(item.at) && typeof item.title === 'string')
        .slice(0, MAX_SNOOZES)
        .map(normalizeSnooze);
    }
  },
  timerPresets: (value) => {
    if (Array.isArray(value)) {
      state.timerPresets = value.slice(0, MAX_TIMER_PRESETS * 2).map(normalizeTimerPreset).filter(Boolean).slice(0, MAX_TIMER_PRESETS);
    }
  },
  notes: (value) => {
    if (Array.isArray(value)) {
      state.notes = value
        .filter((item) => isObject(item))
        .slice(0, MAX_NOTES)
        .map(normalizeNote)
        .filter(Boolean);
    }
  },
  noteFolders: (value) => {
    if (Array.isArray(value)) state.noteFolders = normalizeNoteFolders(value);
  },
  noteOrder: (value) => {
    if (Array.isArray(value)) state.noteOrder = value.filter((id) => typeof id === 'string' && id).slice(0, MAX_NOTES);
  },
  trash: (value) => {
    if (Array.isArray(value)) {
      const normalize = window.OverlayOverhaul && typeof OverlayOverhaul.normalizeTrash === 'function' ? OverlayOverhaul.normalizeTrash : (raw) => (Array.isArray(raw) ? raw : []);
      state.trash = normalize(value).filter((entry) => entry && entry.note && typeof entry.note.id === 'string').map((entry) => ({ note: normalizeNote(entry.note), deletedAt: entry.deletedAt, index: entry.index || 0, media: Array.isArray(entry.media) ? entry.media : [] })).filter((entry) => entry.note);
      const kept = new Set();
      state.trash.forEach((entry) => entry.media.forEach((pair) => {
        const id = Array.isArray(pair) ? pair[0] : pair;
        if (id) kept.add(String(id));
      }));
      const dropped = [];
      value.forEach((entry) => {
        if (!entry || !Array.isArray(entry.media)) return;
        entry.media.forEach((pair) => {
          const id = Array.isArray(pair) ? pair[0] : pair;
          if (id && !kept.has(String(id))) dropped.push(String(id));
        });
      });
      if (dropped.length) setTimeout(() => { if (typeof deleteUnusedMedia === 'function') deleteUnusedMedia(new Set(dropped)).catch(() => {}); }, 0);
    }
  },
  stats: (value) => {
    if (isObject(value)) state.stats = normalizeStats(value);
  },
  calc: (value) => {
    if (isObject(value)) state.calc = value;
  },
  check: (value) => {
    if (isObject(value)) state.check = value;
  },
};

function applySettings(raw) {
  if (!isObject(raw)) return;
  const source = isObject(raw.alerts) ? raw.alerts : raw.fade;
  if (isObject(source)) {
    if ('enabled' in source) {
      const pair = { enabled: Boolean(source.enabled), leadSeconds: clamp(Number(source.leadSeconds) || 30, 5, 600) };
      settings.alerts.timer = { ...pair };
      settings.alerts.alarm = { ...pair };
    } else {
      if (isObject(source.timer)) mergeKnown(settings.alerts.timer, source.timer);
      if (isObject(source.alarm)) mergeKnown(settings.alerts.alarm, source.alarm);
    }
    if ('popup' in source) settings.alerts.popup = source.popup !== false;
    if (isObject(source.quiet)) mergeKnown(settings.alerts.quiet, source.quiet);
  }
  ['stopwatch', 'quick', 'theme', 'ui', 'urgency', 'newItem', 'sounds', 'backups'].forEach((key) => {
    if (isObject(raw[key])) mergeKnown(settings[key], raw[key]);
  });
  if (isObject(raw.notes)) settings.notes = normalizeNotesSettings(raw.notes);
  if (Array.isArray(raw.myThemes)) settings.myThemes = raw.myThemes;
  if (isObject(raw.focus)) loadFocusSettings(raw.focus);
  if (isObject(raw.bar)) mergeKnown(settings.bar, raw.bar);
  if (raw.awayHours !== undefined) settings.awayHours = raw.awayHours;
}

/* Clamp and clean everything after the saved data is applied. */
function finalizeState() {
  timer.duration = clamp(Number(timer.duration) || DEFAULT_TIMER, 1000, MAX_DURATION);
  timer.note = typeof timer.note === 'string' ? timer.note.slice(0, 80) : '';
  timer.urgency = URGENCY_LEVELS.includes(timer.urgency) ? timer.urgency : '';
  timer.sound = typeof timer.sound === 'string' ? timer.sound.slice(0, 64) : '';
  timer.repeats = clamp(Math.floor(Number(timer.repeats) || 1), 1, MAX_REPEATS);
  timer.repeatBreak = clamp(Math.floor(Number(timer.repeatBreak) || 0), 0, 60);
  state.timers = state.timers.map(normalizeTimer).filter(Boolean).slice(0, MAX_TIMERS);
  state.timerPresets = (Array.isArray(state.timerPresets) ? state.timerPresets : DEFAULT_TIMER_PRESETS.map((preset) => ({ ...preset })))
    .map(normalizeTimerPreset)
    .filter(Boolean)
    .slice(0, MAX_TIMER_PRESETS);
  state.notes = (Array.isArray(state.notes) ? state.notes : []).map(normalizeNote).filter(Boolean).slice(0, MAX_NOTES);
  state.noteFolders = normalizeNoteFolders(state.noteFolders);
  const folderIds = new Set(state.noteFolders.map((folder) => folder.id));
  state.notes.forEach((note) => {
    if (note.folderId && !folderIds.has(note.folderId)) note.folderId = null;
  });
  settings.notes = normalizeNotesSettings(settings.notes);
  if (!isObject(settings.ui)) settings.ui = {};
  settings.ui.highContrast = Boolean(settings.ui.highContrast);
  state.stats = normalizeStats(state.stats);

  Object.assign(sw, normalizeStopwatch(sw));

  settings.alerts.popup = settings.alerts.popup !== false;
  settings.alerts.quiet = normalizeQuiet(settings.alerts.quiet);
  settings.quick = normalizeQuick(settings.quick);
  ['timer', 'alarm'].forEach((kind) => {
    const pair = settings.alerts[kind];
    pair.enabled = Boolean(pair.enabled);
    pair.leadSeconds = clamp(Number(pair.leadSeconds) || 30, 5, 600);
  });

  settings.ui.scale = clamp(Number(settings.ui.scale) || 1, SCALE_MIN, SCALE_MAX);
  settings.ui.opacity = clamp(Number(settings.ui.opacity) || 1, 0.4, 1);
  settings.ui.motion = settings.ui.motion !== false;
  settings.ui.followSystemMotion = settings.ui.followSystemMotion !== false;
  settings.ui.hideAnim = HIDE_ANIMS.includes(settings.ui.hideAnim) ? settings.ui.hideAnim : 'suck';
  settings.ui.startFullscreen = settings.ui.startFullscreen === true;
  settings.ui.drawnIcons = settings.ui.drawnIcons !== false;

  settings.focus.mode = settings.focus.mode === 'bar' ? 'bar' : 'card';
  settings.focus.card = normalizeFocusProfile(settings.focus.card);
  settings.focus.bar = normalizeFocusProfile(settings.focus.bar);
  settings.focus.hotkey = safeHotkey(settings.focus.hotkey, AUTO_HOTKEY);

  settings.bar = normalizeBar(settings.bar, MODULES.map((module) => module.id));
  settings.bar.hideIdle = settings.bar.hideIdle !== false;

  settings.newItem = {
    alarmUrgency: URGENCY_LEVELS.includes(settings.newItem.alarmUrgency) ? settings.newItem.alarmUrgency : '',
    alarmSound: typeof settings.newItem.alarmSound === 'string' ? settings.newItem.alarmSound : '',
    reminderUrgency: URGENCY_LEVELS.includes(settings.newItem.reminderUrgency) ? settings.newItem.reminderUrgency : '',
    reminderSound: typeof settings.newItem.reminderSound === 'string' ? settings.newItem.reminderSound : '',
  };
  ['timer', 'alarm', 'reminder'].forEach((kind) => {
    if (!URGENCY_LEVELS.includes(settings.urgency[kind])) settings.urgency[kind] = 'mild';
  });
  if (!['nothing', 'minimize', 'passthrough'].includes(settings.stopwatch.onStart)) settings.stopwatch.onStart = 'nothing';
  settings.stopwatch.hotkey = safeHotkey(settings.stopwatch.hotkey, 'Control+Alt+S');

  settings.theme.accent = safeHex(settings.theme.accent, DEFAULT_THEME.accent);
  settings.theme.background = safeHex(settings.theme.background, DEFAULT_THEME.background);
  settings.theme.text = safeHex(settings.theme.text, DEFAULT_THEME.text);
  settings.myThemes = window.OverlayOverhaul && typeof window.OverlayOverhaul.normalizeMyThemes === 'function'
    ? window.OverlayOverhaul.normalizeMyThemes(settings.myThemes)
    : [];

  if (typeof settings.sounds.alert !== 'string') settings.sounds.alert = 'default';
  if (typeof settings.sounds.reminder !== 'string') settings.sounds.reminder = 'default';
  settings.sounds.custom = (Array.isArray(settings.sounds.custom) ? settings.sounds.custom : [])
    .map(normalizeCustomSound)
    .filter(Boolean)
    .slice(0, MAX_CUSTOM_SOUNDS);
  /* The old single switch is split into hover and click. An old save that
     still has the one switch sets both of the new ones. */
  if ('interface' in settings.sounds) {
    const legacyInterface = settings.sounds.interface !== false;
    settings.sounds.hover = legacyInterface;
    settings.sounds.click = legacyInterface;
    delete settings.sounds.interface;
  }
  settings.sounds.hover = settings.sounds.hover !== false;
  settings.sounds.click = settings.sounds.click !== false;
  settings.sounds.alertSeconds = clamp(Number(settings.sounds.alertSeconds) || 60, 5, 600);
  settings.backups.keep = Shared.normalizeBackupCount(settings.backups.keep);
  settings.awayHours = clamp(Number(settings.awayHours) || 4, 1, 24);
  state.calc = Tools.normalizeCalc(state.calc);
  state.check = Tools.normalizeCheck(state.check);
}

function load() {
  let saved = null;
  let raw = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_KEY);
  } catch (err) {
    raw = null;
    reportError('load', err);
  }
  if (raw) window.__overlayStateWasSaved = true;
  const oh = window.OverlayOverhaul;
  let parsed = null;
  if (raw && oh && typeof oh.parseSavedState === 'function') parsed = oh.parseSavedState(raw);
  if (parsed && parsed.ok) {
    saved = parsed.value;
  } else if (parsed && !parsed.ok) {
    /* Keep a dated copy of the damaged text before the next save replaces it. */
    let copyKey = `${STORAGE_KEY}:damaged`;
    try {
      if (typeof oh.corruptStateCopy === 'function') copyKey = oh.corruptStateCopy(raw, localStorage, new Date());
      localStorage.setItem(`${STORAGE_KEY}:damaged`, raw.slice(0, 200000));
    } catch (copyErr) {
      /* storage may be full */
    }
    window.__overlayLoadRecovery = { key: copyKey, reason: parsed.reason || 'unreadable JSON' };
    reportError('load', new Error(`Saved data was damaged (${parsed.reason || 'unreadable JSON'}). A copy was kept as ${copyKey}.`));
  } else if (raw) {
    /* Fallback for pages without the shared parser. */
    try {
      const value = JSON.parse(raw);
      if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('not a state object');
      saved = value;
    } catch (err) {
      let copyKey = `${STORAGE_KEY}:damaged`;
      try {
        if (oh && typeof oh.corruptStateCopy === 'function') copyKey = oh.corruptStateCopy(raw, localStorage, new Date());
        localStorage.setItem(`${STORAGE_KEY}:damaged`, raw.slice(0, 200000));
      } catch (copyErr) {
        /* storage may be full */
      }
      window.__overlayLoadRecovery = { key: copyKey, reason: 'unreadable JSON' };
      reportError('load', err);
    }
  }
  if (isObject(saved)) {
    Object.keys(LOADERS).forEach((key) => {
      if (!hasOwn(saved, key)) return;
      try {
        LOADERS[key](saved[key], saved);
      } catch (err) {
        reportError(`load ${key}`, err);
      }
    });
    applySettings(saved.settings);
  }
  finalizeState();
}

/* Saves are batched for one short moment. Sliders and typing call save()
   fast; a hard close still flushes the last change. */
let saveTimer = null;
let saveDirty = false;
let saveFailed = false;

/* Import, merge and restore write new data to storage and reload. A pending
   save of the old state must not overwrite it on pagehide. */
function cancelPendingSave() {
  clearTimeout(saveTimer);
  saveTimer = null;
  saveDirty = false;
}

function markSaveState() {
  const mark = document.querySelector('[data-role="saveState"]');
  if (!mark) return;
  mark.classList.toggle('bad', saveFailed);
  mark.textContent = saveFailed ? 'Not saved — storage full' : 'Autosaved';
}

function flushSave() {
  clearTimeout(saveTimer);
  saveTimer = null;
  if (!saveDirty) return;
  let text = '';
  try {
    text = JSON.stringify(state);
    /* Add-on side tables travel with the saved state and its backups. */
    if (window.OverlayIdeasPack && typeof window.OverlayIdeasPack.attachText === 'function') text = window.OverlayIdeasPack.attachText(text);
    localStorage.setItem(STORAGE_KEY, text);
  } catch (err) {
    /* One immediate retry helps when the storage quota was briefly busy. Keep any damaged copy. */
    let retried = false;
    try {
      localStorage.setItem(STORAGE_KEY, text);
      retried = true;
    } catch (retryErr) {
      retried = false;
    }
    if (!retried) {
      /* Keep saveDirty so the next save or page hide tries again. */
      saveFailed = true;
      reportError('save', err);
      markSaveState();
      return;
    }
  }
  saveDirty = false;
  const wasFailed = saveFailed;
  saveFailed = false;
  if (wasFailed) markSaveState();
  autoBackup(text);
}

function save() {
  saveDirty = true;
  syncModules();
  /* Keep the bar in step when a module starts or stops having activity. */
  if (typeof updateBarLabels === 'function') updateBarLabels();
  if (saveTimer) return;
  saveTimer = setTimeout(flushSave, 180);
}

window.addEventListener('pagehide', flushSave);
window.addEventListener('beforeunload', flushSave);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') flushSave();
});
