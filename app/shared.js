'use strict';

/* Shared constants, limits and normalizers.
   The app pages and the main process load this same file, so one rule
   protects the data on both sides. */

(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.OverlayShared = api;
})(typeof window !== 'undefined' ? window : null, function () {
  const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
  const hasOwn = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
  const isObject = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value);

  const STORAGE_KEY = 'overlay-state-v3';
  const LEGACY_KEY = 'overlay-state-v2';
  const DEFAULT_TIMER = 25 * 60 * 1000;
  const MAX_DURATION = (23 * 3600 + 59 * 60 + 59) * 1000;
  const MAX_TIMERS = 12;
  const MAX_REMINDERS = 200;
  const MAX_ALARMS = 50;
  const MAX_SNOOZES = 50;
  const MAX_BAR_PRESETS = 12;
  const MAX_CUSTOM_SOUNDS = 20;
  const MAX_LAPS = 200;
  const MAX_SESSIONS = 30;
  const MAX_NOTES = 1000;
  const MAX_NOTE_FOLDERS = 500;
  const MAX_NOTE_BLOCKS = 300;
  const MAX_NOTE_DEPTH = 6;
  const MAX_NOTE_ROW_CONTENT_COLUMNS = 4;
  const MAX_NOTE_ROW_COLUMNS = 5;
  const MAX_NOTE_TEXT = 100000;
  const NOTE_IMAGE_WARN_BYTES = 10 * 1024 * 1024;
  const NOTE_HIGHLIGHTS = ['yellow', 'green', 'blue', 'pink', 'orange'];
  const NOTE_ZONE_COLORS = ['#f2e06e', '#8fd3f4', '#a8e6a1', '#f7b7c8', '#f7c98b', '#c9b6f5'];
  const NOTE_FOLDER_COLORS = ['#e8ecf1', '#f0b24a', '#7cc4f5', '#7fdfae', '#ff7070', '#b49bf7'];
  const NOTE_IMAGE_FORMATS = ['png', 'jpeg', 'webp'];
  const NOTE_CONTROL_SIZES = ['small', 'medium', 'large'];
  const NOTE_BROWSERS = [
    { id: 'edge', name: 'Microsoft Edge' },
    { id: 'brave', name: 'Brave' },
    { id: 'chrome', name: 'Google Chrome' },
    { id: 'firefox', name: 'Mozilla Firefox' },
  ];
  const NOTE_BLOCK_TYPES = ['text', 'image', 'drawing', 'divider', 'vsep', 'zone', 'row', 'marker', 'callout'];
  const NOTE_DIVIDER_TONES = ['accent', 'muted', 'success', 'warning', 'danger'];
  const NOTE_TEMPLATES = {
    meeting: {
      label: 'Meeting',
      title: 'Meeting notes',
      blocks: ['# Meeting notes\nDate: @today\nAttendees: ', '# Agenda\n- ', '# Decisions\n- ', '# Action items\n- [ ] '],
    },
    study: {
      label: 'Study guide',
      title: 'Study guide',
      blocks: ['# Study guide: Topic', '## Big idea\nWrite the main idea in two sentences.', '## Key terms\nTerm\n: definition', '## Recall questions\n- [ ] '],
    },
    bug: {
      label: 'Bug report',
      title: 'Bug report',
      blocks: ['# Bug report', '## What happened\n', '## Steps to reproduce\n1. ', '## Expected result\n', '## Notes\n'],
    },
  };
  const MAX_TIMER_PRESETS = 8;
  const MAX_REPEATS = 20;
  const MAX_QUICK_MINUTES = 180;
  const DEFAULT_QUICK_HOTKEY = 'Control+Alt+T';
  const DEFAULT_TIMER_PRESETS = [
    { name: '5 MIN', minutes: 5 },
    { name: '25 MIN', minutes: 25 },
    { name: '45 MIN', minutes: 45 },
    { name: '60 MIN', minutes: 60 },
  ];
  const TIME_HHMM_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
  const DEFAULT_BACKUPS = 5;
  const MIN_BACKUPS = 1;
  const MAX_BACKUPS = 20;
  const BACKUP_LIMIT = 8 * 1024 * 1024;
  const BACKUP_FORMAT = 'overlay-backup';
  const BACKUP_VERSION = 1;

  const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const REPEAT_TYPES = ['none', 'daily', 'weekly', 'biweekly', 'monthly', 'custom'];
  const DELIVERY_TYPES = ['time', 'return'];
  const URGENCY_LEVELS = ['mild', 'alert', 'red'];
  const AUTO_ACTIONS = ['off', 'dim', 'click', 'minimize', 'hide'];
  const AUTO_LABELS = { off: 'Off', dim: 'Dim', click: 'Click-through', minimize: 'Minimized', hide: 'Hidden' };
  const DETACHED_ACTIONS = ['off', 'dim', 'click'];
  const DIM_MODES = ['to', 'by'];
  const HIDE_ANIMS = ['suck', 'fade', 'shrink', 'none'];
  const SCALE_MIN = 0.8;
  const SCALE_MAX = 1.7;
  const ALARM_TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
  const MODULE_IDS = ['timer', 'alarm', 'stopwatch', 'reminders', 'calc', 'check', 'savedcheck', 'notes'];
  const DEFAULT_THEME = { accent: '#e8ecf1', background: '#070809', text: '#e3e6ea' };
  const ALERT_LIMITS = { title: 120, tag: 60, note: 1200, snoozeMin: 1, snoozeMax: 120 };
  const PALETTE_KEYS = ['accent', 'accent2', 'accentSoft', 'accentLine', 'accentStrong', 'accentGlow', 'contrast', 'bg', 'text', 'panel', 'panel2', 'line', 'lineSoft', 'muted', 'dim'];
  const COLOR_RE = /^(#[0-9a-fA-F]{3,8}|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(,\s*(0|1|0?\.\d+)\s*)?\))$/;

  const pad = (n) => String(Math.floor(Math.abs(n))).padStart(2, '0');
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const esc = (value) =>
    String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const uid = () =>
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const safeId = (value) =>
    typeof value === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(value) && !UNSAFE_KEYS.has(value) ? value : uid();
  const isoOrNull = (value) => {
    if (typeof value !== 'string') return null;
    const time = Date.parse(value);
    return Number.isFinite(time) ? new Date(time).toISOString() : null;
  };
  const safeHex = (value, fallback) => (/^#[0-9a-f]{6}$/i.test(String(value || '')) ? String(value) : fallback);

  /* Copy saved fields onto a known object, but never touch the prototype. */
  function mergeKnown(target, source) {
    if (!isObject(source)) return target;
    Object.keys(source).forEach((key) => {
      if (UNSAFE_KEYS.has(key)) return;
      target[key] = source[key];
    });
    return target;
  }

  function normalizeRepeat(repeat) {
    if (!isObject(repeat)) return { type: 'none', weekdays: [], monthDays: [] };
    return {
      type: REPEAT_TYPES.includes(repeat.type) ? repeat.type : 'none',
      weekdays: Array.isArray(repeat.weekdays) ? repeat.weekdays.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6) : [],
      monthDays: Array.isArray(repeat.monthDays) ? repeat.monthDays.filter((d) => Number.isInteger(d) && d >= 1 && d <= 31) : [],
    };
  }

  function normalizeTimer(raw) {
    if (!isObject(raw)) return null;
    const duration = clamp(Number(raw.duration) || DEFAULT_TIMER, 1000, MAX_DURATION);
    const repeats = clamp(Math.floor(Number(raw.repeats) || 1), 1, MAX_REPEATS);
    const repeatBreak = clamp(Math.floor(Number(raw.repeatBreak) || 0), 0, 60);
    const phase = raw.phase === 'break' && repeats > 1 && repeatBreak > 0 ? 'break' : 'work';
    const cap = phase === 'break' ? repeatBreak * 60000 : duration;
    const remaining = Number.isFinite(Number(raw.remaining)) ? clamp(Number(raw.remaining), 0, cap) : cap;
    let endsAt = Number.isFinite(Number(raw.endsAt)) && Number(raw.endsAt) > 0 ? Number(raw.endsAt) : null;
    if (endsAt) endsAt = Math.min(endsAt, Date.now() + cap);
    return {
      id: safeId(raw.id),
      duration,
      remaining,
      endsAt,
      running: Boolean(raw.running && endsAt),
      note: typeof raw.note === 'string' ? raw.note.slice(0, 80) : '',
      urgency: URGENCY_LEVELS.includes(raw.urgency) ? raw.urgency : '',
      sound: typeof raw.sound === 'string' ? raw.sound.slice(0, 64) : '',
      fadeArmed: false,
      repeats,
      repeatIndex: clamp(Math.floor(Number(raw.repeatIndex) || 1), 1, repeats),
      repeatBreak,
      phase,
      followUp: clamp(Math.floor(Number(raw.followUp) || 0), 0, 240),
      pinned: Boolean(raw.pinned),
    };
  }

  function normalizeAlarm(raw) {
    if (!isObject(raw) || typeof raw.time !== 'string' || !ALARM_TIME_RE.test(raw.time)) return null;
    return {
      id: safeId(raw.id),
      time: raw.time,
      label: typeof raw.label === 'string' ? raw.label.slice(0, 40) : '',
      note: typeof raw.note === 'string' ? raw.note.slice(0, 80) : '',
      enabled: raw.enabled !== false,
      lastFired: typeof raw.lastFired === 'string' ? raw.lastFired.slice(0, 40) : null,
      fadeSlot: typeof raw.fadeSlot === 'string' ? raw.fadeSlot.slice(0, 40) : null,
      urgency: URGENCY_LEVELS.includes(raw.urgency) ? raw.urgency : '',
      sound: typeof raw.sound === 'string' ? raw.sound.slice(0, 64) : '',
      days: Array.isArray(raw.days)
        ? [...new Set(raw.days.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort()
        : [],
    };
  }

  function normalizeReminder(raw) {
    if (!isObject(raw) || typeof raw.text !== 'string') return null;
    const due = isoOrNull(raw.due);
    return {
      id: safeId(raw.id),
      text: raw.text.slice(0, 120),
      due,
      repeat: normalizeRepeat(raw.repeat),
      delivery: DELIVERY_TYPES.includes(raw.delivery) ? raw.delivery : 'time',
      done: Boolean(raw.done),
      notified: Boolean(raw.notified),
      nextDue: isoOrNull(raw.nextDue) || due,
      lastFired: isoOrNull(raw.lastFired),
      urgency: URGENCY_LEVELS.includes(raw.urgency) ? raw.urgency : '',
      sound: typeof raw.sound === 'string' ? raw.sound.slice(0, 64) : '',
    };
  }

  function normalizeSnooze(raw) {
    if (!isObject(raw)) return null;
    const at = isoOrNull(raw.at);
    if (!at || typeof raw.title !== 'string') return null;
    return {
      id: safeId(raw.id),
      at,
      title: raw.title.slice(0, 120),
      message: String(raw.message || '').slice(0, 300),
      kind: raw.kind === 'reminder' ? 'reminder' : 'alert',
      tag: typeof raw.tag === 'string' ? raw.tag.slice(0, 40) : '',
      urgency: URGENCY_LEVELS.includes(raw.urgency) ? raw.urgency : '',
      sound: typeof raw.sound === 'string' ? raw.sound.slice(0, 64) : '',
    };
  }

  function normalizeStopwatch(raw) {
    const source = isObject(raw) ? raw : {};
    const elapsed = Math.max(0, Number(source.elapsed) || 0);
    const startedAt = Number.isFinite(Number(source.startedAt)) && Number(source.startedAt) > 0 ? Number(source.startedAt) : null;
    const laps = (Array.isArray(source.laps) ? source.laps : [])
      .filter((lap) => isObject(lap) && Number.isFinite(Number(lap.total)))
      .slice(0, MAX_LAPS)
      .map((lap, index) => ({
        n: Number.isFinite(Number(lap.n)) ? Number(lap.n) : index + 1,
        total: Math.max(0, Number(lap.total)),
      }));
    const sessions = (Array.isArray(source.sessions) ? source.sessions : [])
      .filter((s) => isObject(s) && Number.isFinite(Number(s.total)))
      .slice(0, MAX_SESSIONS)
      .map((s) => ({
        id: safeId(s.id),
        total: Math.max(0, Number(s.total)),
        endedAt: isoOrNull(s.endedAt) || new Date().toISOString(),
        laps: Math.max(0, Math.floor(Number(s.laps) || 0)),
      }));
    const target = clamp(Math.max(0, Number(source.target) || 0), 0, 86400000);
    return { elapsed, startedAt, running: Boolean(source.running && startedAt), laps, sessions, target };
  }

  function normalizeCustomSound(raw) {
    if (!isObject(raw) || !Array.isArray(raw.notes)) return null;
    return {
      id: safeId(raw.id),
      name: String(raw.name || 'Tone').slice(0, 24),
      notes: raw.notes
        .slice(0, 64)
        .map((n) => (typeof n === 'number' && Number.isFinite(n) ? clamp(n, 20, 20000) : typeof n === 'string' && n !== 'rest' && /^[A-G][4-6]$/.test(n) ? n : 'rest')),
      speed: clamp(Number(raw.speed) || 0.2, 0.08, 1),
      wave: ['sine', 'square', 'triangle', 'sawtooth'].includes(raw.wave) ? raw.wave : 'sine',
    };
  }

  function normalizeDetachedConfig(raw) {
    const source = isObject(raw) ? raw : {};
    const finite = (value) => (typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : null);
    const size = (value) => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? clamp(Math.round(value), 160, 4000) : null);
    return {
      x: finite(source.x),
      y: finite(source.y),
      w: size(source.w),
      h: size(source.h),
      opacity: clamp(Number(source.opacity) || 1, 0.3, 1),
      action: DETACHED_ACTIONS.includes(source.action) ? source.action : 'off',
      delayMs: clamp(Number(source.delayMs) || 2000, 500, 3600000),
      dimMode: DIM_MODES.includes(source.dimMode) ? source.dimMode : 'to',
      dimTo: clamp(Number(source.dimTo) || 0.3, 0.05, 1),
      dimBy: clamp(Number(source.dimBy) || 0.5, 0.05, 0.95),
    };
  }

  function defaultFocusProfile() {
    return { action: 'off', delayMs: 3000, dimMode: 'to', dimTo: 0.24, dimBy: 0.6, dimRestore: true, fullscreenAct: true };
  }

  function normalizeFocusProfile(raw, fallback) {
    const base = isObject(fallback) ? fallback : defaultFocusProfile();
    const source = isObject(raw) ? raw : {};
    return {
      action: AUTO_ACTIONS.includes(source.action) ? source.action : base.action,
      delayMs: clamp(Number(source.delayMs) || base.delayMs, 500, 3600000),
      dimMode: DIM_MODES.includes(source.dimMode) ? source.dimMode : base.dimMode,
      dimTo: clamp(Number(source.dimTo) || base.dimTo, 0.05, 1),
      dimBy: clamp(Number(source.dimBy) || base.dimBy, 0.05, 0.95),
      dimRestore: source.dimRestore !== false && source.restoreHover !== false,
      fullscreenAct: typeof source.fullscreenAct === 'boolean' ? source.fullscreenAct : base.fullscreenAct !== false,
    };
  }

  function normalizeBar(raw, moduleIds) {
    const ids = new Set(Array.isArray(moduleIds) ? moduleIds : MODULE_IDS);
    const source = isObject(raw) ? raw : {};
    const detached = {};
    if (isObject(source.detached)) {
      Object.keys(source.detached).forEach((id) => {
        if (!ids.has(id) || UNSAFE_KEYS.has(id)) return;
        detached[id] = normalizeDetachedConfig(source.detached[id]);
      });
    }
    const enabled = Boolean(source.enabled);
    const collapsed = Boolean(source.collapsed) && enabled;
    let open = source.open === 'settings' || ids.has(source.open) ? source.open : null;
    if (open && detached[open]) open = null;
    if (!collapsed) open = null;
    const list = Array.isArray(source.modules) ? source.modules : Array.from(ids);
    const modules = [...new Set(list.filter((id) => ids.has(id) && !detached[id] && !UNSAFE_KEYS.has(id)))];
    const anchor =
      isObject(source.anchor) && Number.isFinite(Number(source.anchor.x)) && Number.isFinite(Number(source.anchor.y))
        ? { x: Math.round(Number(source.anchor.x)), y: Math.round(Number(source.anchor.y)) }
        : null;
    const presets = (Array.isArray(source.presets) ? source.presets : [])
      .filter((preset) => isObject(preset) && Array.isArray(preset.modules))
      .slice(0, MAX_BAR_PRESETS)
      .map((preset) => {
        const presetDetached = {};
        if (isObject(preset.detached)) {
          Object.keys(preset.detached).forEach((id) => {
            if (!ids.has(id) || UNSAFE_KEYS.has(id)) return;
            presetDetached[id] = normalizeDetachedConfig(preset.detached[id]);
          });
        }
        return {
          id: safeId(preset.id),
          name: String(preset.name || 'Bar').slice(0, 40),
          modules: [...new Set(preset.modules.filter((id) => ids.has(id) && !UNSAFE_KEYS.has(id)))],
          detached: presetDetached,
        };
      });
    return { enabled, collapsed, open, modules, detached, locked: Boolean(source.locked), anchor, presets, hideIdle: source.hideIdle !== false };
  }

  function normalizePalette(raw) {
    if (!isObject(raw)) return null;
    const out = {};
    PALETTE_KEYS.forEach((key) => {
      const value = raw[key];
      if (typeof value === 'string' && COLOR_RE.test(value.trim())) out[key] = value.trim();
    });
    return Object.keys(out).length ? out : null;
  }

  function normalizeAlertPayload(raw) {
    const source = isObject(raw) ? raw : {};
    return {
      title: String(source.title || 'ALERT').slice(0, ALERT_LIMITS.title),
      tag: String(source.tag || '').slice(0, ALERT_LIMITS.tag),
      note: String(source.note || 'Time is up.').slice(0, ALERT_LIMITS.note),
      urgency: URGENCY_LEVELS.includes(source.urgency) ? source.urgency : 'mild',
      snoozeMinutes: clamp(Math.round(Number(source.snoozeMinutes) || 5), ALERT_LIMITS.snoozeMin, ALERT_LIMITS.snoozeMax),
      palette: normalizePalette(source.palette),
    };
  }

  function normalizeTimerPreset(raw) {
    if (!isObject(raw)) return null;
    const minutes = Math.round(Number(raw.minutes));
    if (!Number.isFinite(minutes)) return null;
    const clamped = clamp(minutes, 1, 1439);
    const name = typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 20) : `${clamped} MIN`;
    return { name, minutes: clamped };
  }

  /* ---------- Notes (blocks, folders, media ids) ---------- */

  const NOTE_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
  const safeNoteId = (value) => (typeof value === 'string' && NOTE_ID_RE.test(value) && !UNSAFE_KEYS.has(value) ? value : '');

  function cleanMarkdown(value) {
    return String(value == null ? '' : value)
      .replace(/\r\n?/g, '\n')
      .slice(0, MAX_NOTE_TEXT);
  }

  function normalizeCrop(raw) {
    if (!isObject(raw)) return null;
    const n = (v) => (Number.isFinite(Number(v)) ? Number(v) : NaN);
    let x = n(raw.x);
    let y = n(raw.y);
    let w = n(raw.w);
    let h = n(raw.h);
    if (![x, y, w, h].every(Number.isFinite)) return null;
    x = clamp(x, 0, 1);
    y = clamp(y, 0, 1);
    w = clamp(w, 0.05, 1);
    h = clamp(h, 0.05, 1);
    if (x + w > 1) x = Math.max(0, 1 - w);
    if (y + h > 1) y = Math.max(0, 1 - h);
    if (w > 0.995 && h > 0.995) return null;
    return { x: Math.round(x * 1000) / 1000, y: Math.round(y * 1000) / 1000, w: Math.round(w * 1000) / 1000, h: Math.round(h * 1000) / 1000 };
  }

  function normalizeBlockList(raw, depth) {
    if (!Array.isArray(raw)) return [];
    const out = [];
    raw.forEach((entry) => {
      if (out.length >= MAX_NOTE_BLOCKS) return;
      const block = normalizeNoteBlock(entry, depth);
      if (block) out.push(block);
    });
    return out;
  }

  function normalizeNoteBlock(raw, depth) {
    if (!isObject(raw)) return null;
    const level = Number(depth) || 0;
    const type = NOTE_BLOCK_TYPES.includes(raw.type) ? raw.type : '';
    if (!type) return null;
    const id = safeId(raw.id);
    if (type === 'text') {
      return { id, type: 'text', text: cleanMarkdown(raw.text), htmlOk: Boolean(raw.htmlOk), size: clamp(Math.round(Number(raw.size) || 0), -1, 2) };
    }
    if (type === 'image') {
      const mediaId = safeNoteId(raw.mediaId);
      if (!mediaId) return null;
      const drawId = safeNoteId(raw.drawId);
      return {
        id,
        type: 'image',
        mediaId,
        drawId: drawId || null,
        name: String(raw.name || 'Image').slice(0, 120),
        width: clamp(Math.round(Number(raw.width) || 100), 10, 100),
        crop: normalizeCrop(raw.crop),
        alt: String(raw.alt || '').slice(0, 200),
        caption: String(raw.caption || '').replace(/\s+/g, ' ').trim().slice(0, 200),
      };
    }
    if (type === 'drawing') {
      const mediaId = safeNoteId(raw.mediaId);
      if (!mediaId) return null;
      return { id, type: 'drawing', mediaId, width: clamp(Math.round(Number(raw.width) || 100), 10, 100) };
    }
    if (type === 'callout') {
      return {
        id,
        type: 'callout',
        tone: ['note', 'tip', 'warning', 'danger'].includes(raw.tone) ? raw.tone : 'note',
        text: cleanMarkdown(raw.text),
      };
    }
    if (type === 'divider' || type === 'vsep') {
      return {
        id,
        type,
        thickness: clamp(Math.round(Number(raw.thickness) || 2), 1, 32),
        tone: NOTE_DIVIDER_TONES.includes(raw.tone) ? raw.tone : 'accent',
      };
    }
    if (type === 'marker') return { id, type: 'marker', label: String(raw.label == null ? 'Marker' : raw.label).trim().slice(0, 80) || 'Marker' };
    if (type === 'zone') {
      if (level >= MAX_NOTE_DEPTH) return null;
      return {
        id,
        type: 'zone',
        color: safeHex(raw.color, NOTE_ZONE_COLORS[0]),
        blocks: normalizeBlockList(raw.blocks, level + 1),
      };
    }
    /* row */
    if (level >= MAX_NOTE_DEPTH) return null;
    const rawCols = Array.isArray(raw.columns) ? raw.columns : [];
    const columns = [];
    let contentCols = 0;
    let lineCols = 0;
    rawCols.filter((col) => isObject(col)).forEach((col) => {
      const blocks = normalizeBlockList(col.blocks, level + 1);
      const isLine = blocks.length > 0 && blocks.every((b) => b && b.type === 'vsep');
      if (isLine) {
        if (lineCols >= 1) return;
        lineCols += 1;
      } else {
        if (contentCols >= MAX_NOTE_ROW_CONTENT_COLUMNS) return;
        contentCols += 1;
      }
      if (columns.length >= MAX_NOTE_ROW_COLUMNS) return;
      columns.push({
        flex: clamp(Math.round((Number(col.flex) || 1) * 100) / 100, 0.2, 4),
        blocks,
      });
    });
    if (!columns.length) columns.push({ flex: 1, blocks: [] });
    return { id, type: 'row', columns };
  }

  /* Plain text of a note, from all its text blocks. */
  function notePlainText(blocks) {
    const parts = [];
    let total = 0;
    const walk = (list, depth) => {
      if (!Array.isArray(list) || depth > MAX_NOTE_DEPTH + 1) return;
      list.forEach((block) => {
        if (!isObject(block) || total >= MAX_NOTE_TEXT) return;
        if (block.type === 'text') {
          const text = String(block.text || '');
          parts.push(text);
          total += text.length;
        } else if (block.type === 'marker') {
          const label = String(block.label || 'Marker');
          parts.push(label);
          total += label.length;
        } else if (block.type === 'image' && block.name) {
          parts.push(block.name);
        } else if (block.type === 'callout') {
          const text = String(block.text || '');
          parts.push(text);
          total += text.length;
        } else if (block.type === 'zone') {
          walk(block.blocks, depth + 1);
        } else if (block.type === 'row' && Array.isArray(block.columns)) {
          block.columns.forEach((col) => walk(col && col.blocks, depth + 1));
        }
      });
    };
    walk(blocks, 0);
    return parts.join('\n').slice(0, MAX_NOTE_TEXT);
  }

  function normalizeNote(raw) {
    if (!isObject(raw)) return null;
    let blocks = normalizeBlockList(raw.blocks && raw.blocks.length ? raw.blocks : [], 0);
    if (!blocks.length) {
      let text = '';
      if (typeof raw.text === 'string') {
        try {
          text = raw.text.replace(/\r\n?/g, '\n').trim().slice(0, MAX_NOTE_TEXT);
        } catch (err) {
          text = '';
        }
      }
      if (text) blocks = [{ id: uid(), type: 'text', text, htmlOk: false }];
      else {
        /* A titled note with no blocks stays: it gets one empty text block. */
        const rawTitle = typeof raw.title === 'string' ? raw.title.trim() : '';
        if (!rawTitle) return null;
        blocks = [{ id: uid(), type: 'text', text: '', htmlOk: false }];
      }
    }
    const now = new Date().toISOString();
    const created = isoOrNull(raw.createdAt) || now;
    const title = typeof raw.title === 'string' ? raw.title.trim().slice(0, 120) : '';
    const folderId = safeNoteId(raw.folderId) || null;
    const targetWords = clamp(Math.floor(Number(raw.targetWords) || 0), 0, 100000);
    const history = (Array.isArray(raw.history) ? raw.history : [])
      .filter((entry) => isObject(entry))
      .map((entry) => ({
        savedAt: isoOrNull(entry.savedAt) || created,
        title: typeof entry.title === 'string' ? entry.title.trim().slice(0, 120) : '',
        blocks: normalizeBlockList(entry.blocks && entry.blocks.length ? entry.blocks : [], 0),
      }))
      .filter((entry) => entry.blocks.length > 0)
      .slice(-5);
    return {
      id: safeId(raw.id),
      title,
      folderId,
      blocks,
      text: notePlainText(blocks),
      pinned: Boolean(raw.pinned),
      locked: Boolean(raw.locked),
      createdAt: created,
      updatedAt: isoOrNull(raw.updatedAt) || created,
      targetWords,
      history,
    };
  }

  /* Folders are a flat list with a parent id. Bad parents and cycles become root. */
  function normalizeNoteFolders(raw) {
    if (!Array.isArray(raw)) return [];
    const out = [];
    const seen = new Set();
    raw.forEach((entry) => {
      if (out.length >= MAX_NOTE_FOLDERS || !isObject(entry)) return;
      const id = safeNoteId(entry.id) || safeId(entry.id);
      if (!id || seen.has(id)) return;
      const parentId = safeNoteId(entry.parentId) || null;
      const created = isoOrNull(entry.createdAt) || new Date().toISOString();
      const color = String(entry.color || '').toLowerCase();
      seen.add(id);
      out.push({
        id,
        name: String(entry.name == null ? 'Folder' : entry.name).trim().slice(0, 60) || 'Folder',
        parentId: parentId && parentId !== id ? parentId : null,
        color: NOTE_FOLDER_COLORS.includes(color) ? color : '',
        createdAt: created,
        order: Number.isFinite(Number(entry.order)) ? Number(entry.order) : out.length,
      });
    });
    const byId = new Map(out.map((folder) => [folder.id, folder]));
    out.forEach((folder) => {
      if (folder.parentId && !byId.has(folder.parentId)) folder.parentId = null;
      const path = new Set([folder.id]);
      let cur = folder;
      let guard = 0;
      while (cur && cur.parentId && guard < MAX_NOTE_FOLDERS + 2) {
        if (path.has(cur.parentId)) {
          cur.parentId = null;
          break;
        }
        path.add(cur.parentId);
        cur = byId.get(cur.parentId) || null;
        guard += 1;
      }
    });
    return out;
  }

  function normalizeNotesSettings(raw) {
    const source = isObject(raw) ? raw : {};
    const browsersIn = isObject(source.browsers) ? source.browsers : {};
    const browsers = {};
    NOTE_BROWSERS.forEach((entry) => {
      const value = browsersIn[entry.id];
      browsers[entry.id] = typeof value === 'string' ? value.replace(/[\u0000-\u001f]/g, '').trim().slice(0, 500) : '';
    });
    const rawWidth = Math.round(Number(source.sidebarWidth) || 0);
    return {
      imageFormat: NOTE_IMAGE_FORMATS.includes(source.imageFormat) ? source.imageFormat : 'png',
      imageConvert: source.imageConvert === true,
      controlSize: NOTE_CONTROL_SIZES.includes(source.controlSize) ? source.controlSize : 'medium',
      sidebarWidth: rawWidth >= 200 && rawWidth <= 560 ? rawWidth : 0,
      sidebarHidden: source.sidebarHidden === true,
      cardDensity: source.cardDensity === 'compact' ? 'compact' : 'comfortable',
      cardReadOnly: source.cardReadOnly !== false,
      exportCountInName: source.exportCountInName === true,
      browsers,
    };
  }

  /* Counters for the Stats tab. Bad values become zero. */
  function normalizeStats(raw) {
    const source = isObject(raw) ? raw : {};
    const count = (value) => clamp(Math.floor(Number(value) || 0), 0, 1000000000);
    const goal = (value, fallback, max) => clamp(Number.isFinite(Number(value)) ? Number(value) : fallback, 0, max);
    return {
      timersDone: count(source.timersDone),
      alarmsFired: count(source.alarmsFired),
      remindersDone: count(source.remindersDone),
      notesAdded: count(source.notesAdded),
      focusGoalDaily: goal(source.focusGoalDaily, 2, 24),
      focusGoalWeekly: goal(source.focusGoalWeekly, 10, 168),
      snapshots: (Array.isArray(source.snapshots) ? source.snapshots : [])
        .filter((entry) => isObject(entry) && typeof entry.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(entry.day))
        .slice(-14)
        .map((entry) => ({
          day: entry.day,
          notes: count(entry.notes),
          timersDone: count(entry.timersDone),
          focusMin: count(entry.focusMin),
        })),
    };
  }

  function normalizeQuiet(raw) {
    const source = isObject(raw) ? raw : {};
    return {
      enabled: Boolean(source.enabled),
      start: typeof source.start === 'string' && TIME_HHMM_RE.test(source.start) ? source.start : '22:00',
      end: typeof source.end === 'string' && TIME_HHMM_RE.test(source.end) ? source.end : '07:00',
      muteSounds: source.muteSounds !== false,
    };
  }

  /* Hotkeys are Electron accelerator strings: letters, digits, + and - only. */
  function safeHotkey(value, fallback) {
    const text = typeof value === 'string' ? value.trim().slice(0, 40) : '';
    return /^[A-Za-z0-9+_-]{1,40}$/.test(text) ? text : fallback;
  }

  function normalizeQuick(raw) {
    const source = isObject(raw) ? raw : {};
    return {
      hotkey: safeHotkey(source.hotkey, DEFAULT_QUICK_HOTKEY),
      minutes: clamp(Math.round(Number(source.minutes) || 5), 1, MAX_QUICK_MINUTES),
    };
  }

  function normalizeTheme(raw) {
    const source = isObject(raw) ? raw : {};
    return {
      accent: safeHex(source.accent, DEFAULT_THEME.accent),
      background: safeHex(source.background, DEFAULT_THEME.background),
      text: safeHex(source.text, DEFAULT_THEME.text),
    };
  }

  function normalizeBackupCount(value) {
    const n = Math.round(Number(value));
    if (!Number.isFinite(n)) return DEFAULT_BACKUPS;
    return clamp(n, MIN_BACKUPS, MAX_BACKUPS);
  }

  /* ---------- Shared display and data helpers (2.19 overhaul) ---------- */

  const one = (n) => Number(n) === 1;
  function plural(count, singular, many) {
    const n = Math.abs(Math.trunc(Number(count) || 0));
    return `${n} ${n === 1 ? singular : many || `${singular}s`}`;
  }
  function wordCount(value) {
    const words = String(value == null ? '' : value).trim().match(/\S+/g);
    return words ? words.length : 0;
  }
  function readableTextColor(hex) {
    const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(hex || '').trim());
    if (!m) return undefined;
    let raw = m[1];
    if (raw.length === 3) raw = raw.split('').map((c) => c + c).join('');
    const channel = (i) => {
      const v = parseInt(raw.slice(i, i + 2), 16) / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    };
    const luminance = 0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4);
    return luminance > 0.179 ? '#070809' : '#ffffff';
  }
  function relativeDayLabel(value, now) {
    const time = typeof value === 'number' ? value : Date.parse(String(value || ''));
    if (!Number.isFinite(time)) return '';
    const current = now === undefined ? new Date() : new Date(now);
    if (Number.isNaN(current.getTime())) return '';
    const start = new Date(current.getFullYear(), current.getMonth(), current.getDate()).getTime();
    const then = new Date(time);
    const day = new Date(then.getFullYear(), then.getMonth(), then.getDate()).getTime();
    const diff = Math.round((start - day) / 86400000);
    if (diff === 0) return 'Today';
    if (diff === 1) return 'Yesterday';
    if (diff === -1) return 'Tomorrow';
    if (diff > 1) return `${diff} days ago`;
    return `in ${Math.abs(diff)} days`;
  }
  function mergeSafeCounts(base, extra, cap = 1000000000) {
    const out = {};
    [base, extra].forEach((source) => {
      if (!isObject(source)) return;
      Object.keys(source).forEach((key) => {
        if (UNSAFE_KEYS.has(key)) return;
        const value = Number(source[key]);
        if (!Number.isFinite(value)) return;
        out[key] = clamp(Math.floor((out[key] || 0) + Math.max(0, value)), 0, cap);
      });
    });
    return out;
  }
  function folderDepth(folders, id) {
    if (!Array.isArray(folders)) return 0;
    const byId = new Map(folders.filter(isObject).map((f) => [f.id, f]));
    let depth = 0;
    let cur = byId.get(id);
    const seen = new Set();
    while (cur && !seen.has(cur.id) && depth < 200) {
      seen.add(cur.id);
      depth += 1;
      cur = cur.parentId ? byId.get(cur.parentId) : null;
    }
    return depth;
  }
  function folderDepthWarning(folders, id, limit = 5) {
    const depth = folderDepth(folders, id);
    return depth > limit ? `Folders are ${depth} levels deep. Move the note or folder up for easier scanning.` : '';
  }
  function clockLabel(ms) {
    const total = Math.max(0, Math.round(Number(ms) || 0) / 1000);
    const seconds = Math.floor(total) % 60;
    const minutes = Math.floor(total / 60) % 60;
    const hours = Math.floor(total / 3600);
    return hours ? `${pad(hours)}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
  }
  function safeFolderId(value) {
    return typeof value === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(value) && !UNSAFE_KEYS.has(value) ? value : uid();
  }
  function normalizeTrash(raw, now) {
    const cutoff = (now === undefined ? Date.now() : Number(now)) - 30 * 86400000;
    const out = [];
    (Array.isArray(raw) ? raw : []).slice(0, 100).forEach((entry) => {
      if (!isObject(entry)) return;
      const deletedAt = isoOrNull(entry.deletedAt);
      const note = normalizeNote(entry.note);
      if (!deletedAt || !note) return;
      if (Date.parse(deletedAt) < cutoff) return;
      const media = Array.isArray(entry.media) ? entry.media.filter((pair) => Array.isArray(pair) && typeof pair[0] === 'string' && typeof pair[1] === 'string').slice(0, 60) : [];
      out.push({ note, deletedAt, index: Math.max(0, Math.floor(Number(entry.index) || 0)), media });
    });
    return out.sort((a, b) => String(b.deletedAt).localeCompare(String(a.deletedAt))).slice(0, 20);
  }
  function noteWordCount(note) {
    if (!isObject(note)) return 0;
    return wordCount(`${String(note.title || '').trim()} ${note.text || ''}`);
  }
  function noteProgress(note) {
    const target = clamp(Math.floor(Number(note && note.targetWords) || 0), 0, 100000);
    const words = noteWordCount(note);
    return { words, target, pct: target ? Math.min(100, Math.round((words / target) * 100)) : 0 };
  }

  /* Auto Check for Updates? minutes: 15 minutes to 7 days. A missing, zero or
     bad value uses the 6-hour default. The page and the main process share
     this rule. */
  const UPDATE_AUTO_CHECK_DEFAULT_MINUTES = 360;
  const UPDATE_AUTO_CHECK_MIN_MINUTES = 15;
  const UPDATE_AUTO_CHECK_MAX_MINUTES = 10080;

  function normalizeUpdateAutoCheckMinutes(value) {
    const n = Math.round(Number(value));
    if (!Number.isFinite(n) || n <= 0) return UPDATE_AUTO_CHECK_DEFAULT_MINUTES;
    return Math.min(UPDATE_AUTO_CHECK_MAX_MINUTES, Math.max(UPDATE_AUTO_CHECK_MIN_MINUTES, n));
  }

  return {
    UNSAFE_KEYS,
    hasOwn,
    isObject,
    STORAGE_KEY,
    LEGACY_KEY,
    DEFAULT_TIMER,
    MAX_DURATION,
    MAX_TIMERS,
    MAX_REMINDERS,
    MAX_ALARMS,
    MAX_SNOOZES,
    MAX_BAR_PRESETS,
    MAX_CUSTOM_SOUNDS,
    MAX_LAPS,
    MAX_SESSIONS,
    MAX_NOTES,
    MAX_NOTE_FOLDERS,
    MAX_NOTE_BLOCKS,
    MAX_NOTE_DEPTH,
    MAX_NOTE_ROW_CONTENT_COLUMNS,
    MAX_NOTE_ROW_COLUMNS,
    MAX_NOTE_TEXT,
    NOTE_IMAGE_WARN_BYTES,
    NOTE_HIGHLIGHTS,
    NOTE_ZONE_COLORS,
    NOTE_FOLDER_COLORS,
    NOTE_IMAGE_FORMATS,
    NOTE_CONTROL_SIZES,
    NOTE_BROWSERS,
    NOTE_BLOCK_TYPES,
    NOTE_DIVIDER_TONES,
    NOTE_TEMPLATES,
    MAX_TIMER_PRESETS,
    MAX_REPEATS,
    MAX_QUICK_MINUTES,
    DEFAULT_QUICK_HOTKEY,
    DEFAULT_TIMER_PRESETS,
    TIME_HHMM_RE,
    DEFAULT_BACKUPS,
    MIN_BACKUPS,
    MAX_BACKUPS,
    BACKUP_LIMIT,
    BACKUP_FORMAT,
    BACKUP_VERSION,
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
    MODULE_IDS,
    DEFAULT_THEME,
    ALERT_LIMITS,
    pad,
    clamp,
    esc,
    uid,
    safeId,
    isoOrNull,
    safeHex,
    mergeKnown,
    normalizeRepeat,
    normalizeTimer,
    normalizeAlarm,
    normalizeReminder,
    normalizeSnooze,
    normalizeStopwatch,
    normalizeCustomSound,
    normalizeDetachedConfig,
    defaultFocusProfile,
    normalizeFocusProfile,
    normalizeBar,
    normalizePalette,
    normalizeAlertPayload,
    normalizeBackupCount,
    normalizeTimerPreset,
    normalizeNote,
    normalizeNoteBlock,
    normalizeNoteFolders,
    normalizeNotesSettings,
    notePlainText,
    normalizeStats,
    normalizeQuiet,
    normalizeQuick,
    safeHotkey,
    normalizeTheme,
    plural,
    wordCount,
    readableTextColor,
    relativeDayLabel,
    mergeSafeCounts,
    folderDepth,
    folderDepthWarning,
    clockLabel,
    safeFolderId,
    normalizeTrash,
    noteWordCount,
    noteProgress,
    UPDATE_AUTO_CHECK_DEFAULT_MINUTES,
    UPDATE_AUTO_CHECK_MIN_MINUTES,
    UPDATE_AUTO_CHECK_MAX_MINUTES,
    normalizeUpdateAutoCheckMinutes,
  };
});
