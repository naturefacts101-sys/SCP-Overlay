'use strict';

/* Overlay 2.23 Good/Great ideas: UI settings.
   Loaded after app.js; adds controls to Settings -> UI through the add-on layer
   (app/ideas-kit.js + app/ideas-ui.css).

   ELECTRON NEEDS (main process; handled by the electron agent):
   - window.overlay.snapWindow(zone) where zone is one of left, right, top-left,
     top-right, bottom-left, bottom-right. Preload: snapWindow: (zone) =>
     ipcRenderer.invoke('overlay:snap-window', zone). Main: snap the main window
     to snapRect(display.workArea, zone) from this file (same rules). The add-on
     works without the bridge and shows "Window snapping works in the desktop app only." */

(function () {
  const OI = window.OverlayIdeasKit || null;

  /* ---------- constants ---------- */
  const DEFAULT_THEME_DAY = { accent: '#e8ecf1', background: '#070809', text: '#e3e6ea' };
  const DEFAULT_THEME_NIGHT = { accent: '#f0b24a', background: '#0c0904', text: '#f1e5cf' };
  const FONT_STACKS = {
    system: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
    serif: 'Georgia, "Times New Roman", Times, serif',
    mono: 'ui-monospace, "Cascadia Mono", "SF Mono", Menlo, Consolas, monospace',
  };
  const DENSITIES = ['compact', 'comfortable', 'spacious'];
  const DENSITY_METRICS = {
    compact: { gap: 6, pad: 8 },
    comfortable: { gap: 9, pad: 11 },
    spacious: { gap: 14, pad: 14 },
  };
  const ICON_STROKES = { thin: 1.2, normal: 1.7, bold: 2.4 };
  const DEFAULT_OKABE_ITO = ['#0072B2', '#E69F00', '#CC79A7', '#F0E442', '#56B4E9', '#009E73', '#D55E00', '#000000'];
  const OPACITY_PRESETS = [100, 90, 75, 50];
  const SECTION_SCALE_MIN = 0.8;
  const SECTION_SCALE_MAX = 1.5;
  const SNAP_LABELS = [
    ['left', 'Left half'],
    ['right', 'Right half'],
    ['top-left', 'Top left'],
    ['top-right', 'Top right'],
    ['bottom-left', 'Bottom left'],
    ['bottom-right', 'Bottom right'],
  ];
  const SNAP_ZONES = SNAP_LABELS.map((pair) => pair[0]);
  const THEME_CODE_PREFIX = 'OVT1-';
  const MAX_DROPPED_BYTES = 25 * 1024 * 1024;
  const UI_KEYS = ['scale', 'opacity', 'motion', 'followSystemMotion', 'hideAnim', 'startFullscreen', 'highContrast', 'drawnIcons'];
  const UI_DEFAULTS = { scale: 1, opacity: 1, motion: true, followSystemMotion: true, hideAnim: 'suck', startFullscreen: false, highContrast: false, drawnIcons: true };

  /* ---------- pure helpers ---------- */

  function normalizeHex(value) {
    const raw = String(value == null ? '' : value).trim().replace(/^#/, '');
    if (/^[0-9a-fA-F]{3}$/.test(raw)) {
      return '#' + raw.split('').map((c) => c + c).join('').toLowerCase();
    }
    if (/^[0-9a-fA-F]{6}$/.test(raw)) return '#' + raw.toLowerCase();
    return '';
  }

  function encodeThemeCode(theme) {
    const t = theme && typeof theme === 'object' ? theme : {};
    const accent = normalizeHex(t.accent);
    const background = normalizeHex(t.background);
    const text = normalizeHex(t.text);
    if (!accent || !background || !text) return '';
    return THEME_CODE_PREFIX + accent.slice(1) + background.slice(1) + text.slice(1);
  }

  function decodeThemeCode(code) {
    const raw = String(code == null ? '' : code).trim().toLowerCase();
    const body = raw.replace(/^ovt1[-:\s]*/, '').replace(/[\s-]/g, '');
    if (!/^[0-9a-f]{18}$/.test(body)) return null;
    return {
      accent: '#' + body.slice(0, 6),
      background: '#' + body.slice(6, 12),
      text: '#' + body.slice(12, 18),
    };
  }

  function formatTime(minutes, fallback) {
    if (minutes == null || !Number.isFinite(Number(minutes))) return fallback || '00:00';
    const total = Math.max(0, Math.min(1439, Math.round(Number(minutes))));
    return String(Math.floor(total / 60)).padStart(2, '0') + ':' + String(total % 60).padStart(2, '0');
  }

  function parseTimeMinutes(text) {
    const m = /^(\d{1,2}):(\d{2})$/.exec(String(text == null ? '' : text).trim());
    if (!m) return null;
    const h = Number(m[1]);
    const min = Number(m[2]);
    if (h < 0 || h > 23 || min < 0 || min > 59) return null;
    return h * 60 + min;
  }

  function scheduleMode(nowMin, dayStartMin, nightStartMin) {
    const now = ((Math.round(Number(nowMin) || 0) % 1440) + 1440) % 1440;
    const day = ((Math.round(Number(dayStartMin) || 0) % 1440) + 1440) % 1440;
    const night = ((Math.round(Number(nightStartMin) || 0) % 1440) + 1440) % 1440;
    if (day === night) return 'day';
    if (day < night) return now >= day && now < night ? 'day' : 'night';
    return now >= day || now < night ? 'day' : 'night';
  }

  function normalizeThemeChoice(raw, fallback) {
    const source = raw && typeof raw === 'object' ? raw : {};
    const fb = fallback && typeof fallback === 'object' ? fallback : DEFAULT_THEME_DAY;
    return {
      accent: normalizeHex(source.accent) || fb.accent,
      background: normalizeHex(source.background) || fb.background,
      text: normalizeHex(source.text) || fb.text,
    };
  }

  function scheduleState(schedule, now) {
    const s = schedule && typeof schedule === 'object' ? schedule : {};
    if (s.enabled !== true) return { active: false, mode: null, theme: null };
    const dayStart = parseTimeMinutes(s.dayStart);
    const nightStart = parseTimeMinutes(s.nightStart);
    const d = now instanceof Date ? now : new Date(now == null ? Date.now() : now);
    if (Number.isNaN(d.getTime())) return { active: false, mode: null, theme: null };
    const nowMin = d.getHours() * 60 + d.getMinutes();
    const mode = scheduleMode(nowMin, dayStart == null ? 7 * 60 : dayStart, nightStart == null ? 19 * 60 : nightStart);
    const theme = mode === 'day' ? normalizeThemeChoice(s.dayTheme, DEFAULT_THEME_DAY) : normalizeThemeChoice(s.nightTheme, DEFAULT_THEME_NIGHT);
    return { active: true, mode, theme };
  }

  function scheduleStatusText(schedule, now) {
    const s = schedule && typeof schedule === 'object' ? schedule : {};
    if (s.enabled !== true) return 'Schedule is off.';
    const dayStart = formatTime(parseTimeMinutes(s.dayStart), '07:00');
    const nightStart = formatTime(parseTimeMinutes(s.nightStart), '19:00');
    const state = scheduleState(s, now);
    if (!state.active) return 'Schedule is off.';
    return state.mode === 'day'
      ? 'Day theme now. Night theme starts at ' + nightStart + '.'
      : 'Night theme now. Day theme starts at ' + dayStart + '.';
  }

  function fontStack(choice) {
    return Object.prototype.hasOwnProperty.call(FONT_STACKS, choice) ? FONT_STACKS[choice] : FONT_STACKS.system;
  }

  function normalizeDensity(value) {
    return DENSITIES.includes(value) ? value : 'comfortable';
  }

  function densityMetrics(value) {
    return Object.assign({}, DENSITY_METRICS[normalizeDensity(value)]);
  }

  function roundScale(value) {
    const n = Number(value);
    if (!Number.isFinite(n)) return 1;
    const clamped = Math.min(SECTION_SCALE_MAX, Math.max(SECTION_SCALE_MIN, n));
    return Math.round(clamped * 20) / 20;
  }

  function normalizeSectionScales(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    return {
      tabs: src.tabs === undefined ? 1 : roundScale(src.tabs),
      notes: src.notes === undefined ? 1 : roundScale(src.notes),
      settings: src.settings === undefined ? 1 : roundScale(src.settings),
    };
  }

  function normalizeOpacityPct(value) {
    const n = Number(value);
    if (!Number.isFinite(n)) return 100;
    return Math.min(100, Math.max(40, Math.round(n)));
  }

  function normalizeBarOpacity(value) {
    const n = Number(value);
    if (!Number.isFinite(n)) return 1;
    return Math.round(Math.min(1, Math.max(0.4, n)) * 100) / 100;
  }

  function iconStrokeWidth(level) {
    return Object.prototype.hasOwnProperty.call(ICON_STROKES, level) ? ICON_STROKES[level] : ICON_STROKES.normal;
  }

  function okabeIto() {
    const oh = window.OverlayOverhaul;
    const list = oh && Array.isArray(oh.OKABE_ITO) ? oh.OKABE_ITO : DEFAULT_OKABE_ITO;
    const out = list.map(normalizeHex).filter(Boolean);
    return out.length ? out : DEFAULT_OKABE_ITO.slice();
  }

  function hexRgb(hex) {
    const h = normalizeHex(hex);
    if (!h) return null;
    const n = parseInt(h.slice(1), 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function mixHex(a, b, t) {
    const A = hexRgb(a) || { r: 0, g: 0, b: 0 };
    const B = hexRgb(b) || { r: 255, g: 255, b: 255 };
    const k = Math.min(1, Math.max(0, Number(t) || 0));
    const to = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
    return '#' + to(A.r + (B.r - A.r) * k) + to(A.g + (B.g - A.g) * k) + to(A.b + (B.b - A.b) * k);
  }

  function channelLum(value) {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  }

  function relLum(hex) {
    const rgb = hexRgb(hex);
    if (!rgb) return null;
    return 0.2126 * channelLum(rgb.r) + 0.7152 * channelLum(rgb.g) + 0.0722 * channelLum(rgb.b);
  }

  function contrastRatio(a, b) {
    const l1 = relLum(a);
    const l2 = relLum(b);
    if (l1 == null || l2 == null) return 0;
    const hi = Math.max(l1, l2);
    const lo = Math.min(l1, l2);
    return (hi + 0.05) / (lo + 0.05);
  }

  function panelForTheme(theme) {
    const t = theme && typeof theme === 'object' ? theme : {};
    const bg = normalizeHex(t.background) || DEFAULT_THEME_DAY.background;
    const text = normalizeHex(t.text) || DEFAULT_THEME_DAY.text;
    return mixHex(bg, text, 0.07);
  }

  function panelContrastReport(theme) {
    const t = theme && typeof theme === 'object' ? theme : {};
    const bg = normalizeHex(t.background) || DEFAULT_THEME_DAY.background;
    const text = normalizeHex(t.text) || DEFAULT_THEME_DAY.text;
    const accent = normalizeHex(t.accent) || DEFAULT_THEME_DAY.accent;
    const panel = mixHex(bg, text, 0.07);
    const textRaw = contrastRatio(text, bg);
    const accentRaw = contrastRatio(accent, bg);
    const panelRaw = contrastRatio(panel, bg);
    const round = (n) => Math.round(n * 10) / 10;
    const panelOk = panelRaw >= 1.1;
    return {
      background: bg,
      text,
      accent,
      panel,
      textRatio: round(textRaw),
      accentRatio: round(accentRaw),
      panelRatio: round(panelRaw),
      passesAA: textRaw >= 4.5 && accentRaw >= 3,
      passesAAA: textRaw >= 7 && accentRaw >= 7,
      panelOk,
      passesAll: textRaw >= 4.5 && accentRaw >= 3 && panelOk,
    };
  }

  function sliderDefault(id, map) {
    const defaults = map && typeof map === 'object' ? map : {};
    if (!Object.prototype.hasOwnProperty.call(defaults, id)) return null;
    const n = Number(defaults[id]);
    return Number.isFinite(n) ? n : null;
  }

  function pinnedKey(value) {
    return String(value == null ? '' : value).replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 80);
  }

  function defaultPrefs() {
    return {
      version: 1,
      themeSchedule: {
        enabled: false,
        dayStart: '07:00',
        nightStart: '19:00',
        dayTheme: Object.assign({}, DEFAULT_THEME_DAY),
        nightTheme: Object.assign({}, DEFAULT_THEME_NIGHT),
      },
      themeScheduleLast: '',
      fontFamily: 'system',
      density: 'comfortable',
      hitTargets: false,
      sectionScales: { tabs: 1, notes: 1, settings: 1 },
      barOpacity: 1,
      iconStroke: 'normal',
      boldHints: false,
      pinnedUi: [],
    };
  }

  function normalizePrefs(raw) {
    const out = defaultPrefs();
    if (!raw || typeof raw !== 'object') return out;
    const sched = raw.themeSchedule && typeof raw.themeSchedule === 'object' ? raw.themeSchedule : {};
    out.themeSchedule.enabled = sched.enabled === true;
    out.themeSchedule.dayStart = formatTime(parseTimeMinutes(sched.dayStart), '07:00');
    out.themeSchedule.nightStart = formatTime(parseTimeMinutes(sched.nightStart), '19:00');
    out.themeSchedule.dayTheme = normalizeThemeChoice(sched.dayTheme, DEFAULT_THEME_DAY);
    out.themeSchedule.nightTheme = normalizeThemeChoice(sched.nightTheme, DEFAULT_THEME_NIGHT);
    out.themeScheduleLast = raw.themeScheduleLast === 'day' || raw.themeScheduleLast === 'night' ? raw.themeScheduleLast : '';
    out.fontFamily = Object.prototype.hasOwnProperty.call(FONT_STACKS, raw.fontFamily) ? raw.fontFamily : 'system';
    out.density = normalizeDensity(raw.density);
    out.hitTargets = raw.hitTargets === true;
    out.sectionScales = normalizeSectionScales(raw.sectionScales);
    out.barOpacity = normalizeBarOpacity(raw.barOpacity);
    out.iconStroke = Object.prototype.hasOwnProperty.call(ICON_STROKES, raw.iconStroke) ? raw.iconStroke : 'normal';
    out.boldHints = raw.boldHints === true;
    out.pinnedUi = Array.isArray(raw.pinnedUi)
      ? Array.from(new Set(raw.pinnedUi.map(pinnedKey).filter(Boolean))).slice(0, 40)
      : [];
    return out;
  }

  function prefsDirty(raw) {
    const strip = (value) => {
      const copy = JSON.parse(JSON.stringify(normalizePrefs(value)));
      delete copy.themeScheduleLast;
      return JSON.stringify(copy);
    };
    return strip(raw) !== strip(null);
  }

  function uiChangedCount(ui, prefs, defaults) {
    const base = Object.assign({}, UI_DEFAULTS, defaults && typeof defaults === 'object' ? defaults : {});
    const cur = ui && typeof ui === 'object' ? ui : {};
    let count = 0;
    UI_KEYS.forEach((key) => {
      const want = base[key];
      let have = cur[key];
      if (have === undefined || have === null) have = want;
      if (typeof want === 'number') {
        if (!Number.isFinite(Number(have)) || Math.abs(Number(have) - want) > 1e-9) count += 1;
      } else if (typeof want === 'boolean') {
        if (Boolean(have) !== want) count += 1;
      } else if (String(have) !== String(want)) {
        count += 1;
      }
    });
    if (prefsDirty(prefs)) count += 1;
    return count;
  }

  function uiHasChanges(ui, prefs, defaults) {
    return uiChangedCount(ui, prefs, defaults) > 0;
  }

  function stripImportedHtml(next) {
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
  }

  function parseDroppedBackup(text) {
    const raw = String(text == null ? '' : text);
    if (!raw.trim()) return { ok: false, error: 'That file is empty.' };
    if (raw.length > MAX_DROPPED_BYTES) return { ok: false, error: 'That file is too large to import.' };
    let parsed = null;
    try {
      parsed = JSON.parse(raw);
    } catch (err) {
      return { ok: false, error: 'That file is not valid JSON.' };
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { ok: false, error: 'That file is not an Overlay backup.' };
    if (parsed.format === 'overlay-settings') return { ok: false, error: 'That is a settings-only file. Import settings in Backups instead.' };
    const next = parsed.state && typeof parsed.state === 'object' && !Array.isArray(parsed.state) ? parsed.state : parsed;
    const known = ['tab', 'timers', 'timer', 'alarms', 'reminders', 'snoozes', 'settings', 'calc', 'check', 'stopwatch', 'pinned', 'notes', 'noteFolders', 'timerPresets'];
    if (!next || typeof next !== 'object' || Array.isArray(next) || !known.some((key) => key in next)) {
      return { ok: false, error: 'That file is not an Overlay backup.' };
    }
    const media = parsed.media && typeof parsed.media === 'object' && !Array.isArray(parsed.media) ? parsed.media : null;
    return { ok: true, state: stripImportedHtml(next), media };
  }

  function snapRect(workArea, zone) {
    if (!workArea || typeof workArea !== 'object') return null;
    const x = Math.round(Number(workArea.x) || 0);
    const y = Math.round(Number(workArea.y) || 0);
    const w = Math.round(Number(workArea.width) || 0);
    const h = Math.round(Number(workArea.height) || 0);
    if (w <= 0 || h <= 0) return null;
    const halfW = Math.floor(w / 2);
    const halfH = Math.floor(h / 2);
    switch (String(zone || '')) {
      case 'left':
        return { x, y, width: halfW, height: h };
      case 'right':
        return { x: x + halfW, y, width: w - halfW, height: h };
      case 'top-left':
        return { x, y, width: halfW, height: halfH };
      case 'top-right':
        return { x: x + halfW, y, width: w - halfW, height: halfH };
      case 'bottom-left':
        return { x, y: y + halfH, width: halfW, height: h - halfH };
      case 'bottom-right':
        return { x: x + halfW, y: y + halfH, width: w - halfW, height: h - halfH };
      default:
        return null;
    }
  }

  /* ---------- exported API ---------- */
  const API = {
    THEME_CODE_PREFIX,
    DEFAULT_THEME_DAY,
    DEFAULT_THEME_NIGHT,
    FONT_STACKS,
    DENSITIES,
    DENSITY_METRICS,
    ICON_STROKES,
    OPACITY_PRESETS,
    SNAP_ZONES,
    SNAP_LABELS,
    MAX_DROPPED_BYTES,
    normalizeHex,
    encodeThemeCode,
    decodeThemeCode,
    formatTime,
    parseTimeMinutes,
    scheduleMode,
    scheduleState,
    scheduleStatusText,
    normalizeThemeChoice,
    fontStack,
    normalizeDensity,
    densityMetrics,
    roundScale,
    normalizeSectionScales,
    normalizeOpacityPct,
    normalizeBarOpacity,
    iconStrokeWidth,
    okabeIto,
    mixHex,
    contrastRatio,
    panelForTheme,
    panelContrastReport,
    sliderDefault,
    pinnedKey,
    defaultPrefs,
    normalizePrefs,
    prefsDirty,
    uiChangedCount,
    uiHasChanges,
    parseDroppedBackup,
    snapRect,
  };
  window.OverlayIdeasUI = API;

  /* ---------- browser only ---------- */
  if (typeof document === 'undefined' || typeof document.getElementById !== 'function' || !OI) return;

  let prefs = defaultPrefs();
  let previewBackup = null;
  const pinOrigins = new Map();
  const SLIDER_DEFAULTS = { fontScale: 100, uiOpacity: 100, 'oi-ui-bar-opacity': 100 };

  const el = (tag, cls, text) => OI.el(tag, cls, text);

  function savePrefs() {
    OI.write('ui_prefs', prefs);
  }

  function clampPct(value, lo, hi) {
    const n = Math.round(Number(value));
    if (!Number.isFinite(n)) return lo;
    return Math.min(hi, Math.max(lo, n));
  }

  function setSwitchState(btn, on) {
    if (!btn) return;
    btn.classList.toggle('on', Boolean(on));
    btn.setAttribute('aria-pressed', String(Boolean(on)));
  }

  function makeSelectRow(opts) {
    const row = el('div', opts.rowClass || 'setting-row');
    const grow = el('div', 'grow');
    grow.append(el('div', 'setting-name', opts.name), el('div', 'setting-hint', opts.hint));
    const select = document.createElement('select');
    select.id = opts.id;
    select.className = 'oi-select';
    select.setAttribute('aria-label', opts.name);
    opts.options.forEach(([value, text]) => {
      const opt = document.createElement('option');
      opt.value = value;
      opt.textContent = text;
      select.append(opt);
    });
    select.value = opts.value;
    select.addEventListener('change', () => opts.onChange(select.value));
    row.append(grow, select);
    return row;
  }

  function makeSwitchRow(opts) {
    const row = el('div', opts.rowClass || 'setting-row');
    const grow = el('div', 'grow');
    grow.append(el('div', 'setting-name', opts.name), el('div', 'setting-hint', opts.hint));
    const sw = el('button', 'switch' + (opts.checked ? ' on' : ''));
    sw.id = opts.id;
    sw.type = 'button';
    sw.setAttribute('role', 'switch');
    sw.setAttribute('aria-pressed', String(Boolean(opts.checked)));
    sw.setAttribute('aria-label', opts.name);
    sw.append(el('span'));
    sw.addEventListener('click', () => {
      const next = sw.getAttribute('aria-pressed') !== 'true';
      setSwitchState(sw, next);
      opts.onChange(next);
    });
    row.append(grow, sw);
    return row;
  }

  function makeSub(title) {
    const box = el('div', 'oi-ui-sub');
    box.append(el('div', 'mini-label', title));
    return box;
  }

  /* ---------- build UI controls ---------- */

  function buildUi(panel) {
    if (OI.byId('oi-ui-text-group')) return;

    /* Text and layout */
    const textGroup = el('div', 'group oi-ui-group');
    textGroup.id = 'oi-ui-text-group';
    textGroup.append(el('div', 'group-title', 'Text and layout'));
    textGroup.append(
      makeSelectRow({
        id: 'oi-ui-font-family',
        rowClass: 'oi-ui-setting',
        name: 'Font family',
        hint: 'Typeface for the whole app.',
        options: [['system', 'System'], ['serif', 'Serif'], ['mono', 'Mono']],
        value: prefs.fontFamily,
        onChange: (value) => {
          prefs.fontFamily = Object.prototype.hasOwnProperty.call(FONT_STACKS, value) ? value : 'system';
          savePrefs();
          applyVisuals();
          syncControls();
        },
      })
    );
    textGroup.append(
      makeSelectRow({
        id: 'oi-ui-density',
        rowClass: 'oi-ui-setting',
        name: 'Line density',
        hint: 'How tightly rows and groups sit together.',
        options: [['compact', 'Compact'], ['comfortable', 'Comfortable'], ['spacious', 'Spacious']],
        value: prefs.density,
        onChange: (value) => {
          prefs.density = normalizeDensity(value);
          savePrefs();
          applyVisuals();
          syncControls();
        },
      })
    );
    textGroup.append(
      makeSwitchRow({
        id: 'oi-ui-hit-targets',
        rowClass: 'oi-ui-setting',
        name: 'Large hit targets',
        hint: 'Make buttons, tabs and switches bigger to click.',
        checked: prefs.hitTargets,
        onChange: (value) => {
          prefs.hitTargets = value === true;
          savePrefs();
          applyVisuals();
          syncControls();
        },
      })
    );
    textGroup.append(
      makeSwitchRow({
        id: 'oi-ui-bold-hints',
        rowClass: 'oi-ui-setting',
        name: 'Bold hint text',
        hint: 'Show hint lines in heavier text for easier reading.',
        checked: prefs.boldHints,
        onChange: (value) => {
          prefs.boldHints = value === true;
          savePrefs();
          applyVisuals();
          syncControls();
        },
      })
    );
    const scaleBox = makeSub('Separate text size');
    ['tabs', 'notes', 'settings'].forEach((key) => {
      const name = key === 'tabs' ? 'Tabs' : key === 'notes' ? 'Notes' : 'Settings';
      const row = el('div', 'oi-row oi-ui-scale-row');
      row.append(el('span', 'oi-ui-scale-label', name));
      const range = document.createElement('input');
      range.type = 'range';
      range.className = 'oi-ui-range';
      range.id = 'oi-ui-scale-' + key;
      range.min = '80';
      range.max = '140';
      range.step = '5';
      range.dataset.oiDefault = '100';
      range.dataset.oiScaleKey = key;
      range.value = String(Math.round(prefs.sectionScales[key] * 100));
      range.setAttribute('aria-label', name + ' text size in percent');
      const out = el('span', 'range-val', range.value + '%');
      out.id = 'oi-ui-scale-' + key + '-val';
      range.addEventListener('input', () => {
        const pct = clampPct(range.value, 80, 140);
        prefs.sectionScales[key] = roundScale(pct / 100);
        out.textContent = pct + '%';
        savePrefs();
        applyVisuals();
      });
      row.append(range, out);
      scaleBox.append(row);
    });
    scaleBox.append(el('p', 'setting-hint', 'Keys: Ctrl+= bigger, Ctrl+- smaller, Ctrl+0 reset the main text size.'));
    textGroup.append(scaleBox);
    panel.append(textGroup);

    /* Transparency: preset chips + separate bar opacity */
    const opacityInput = OI.byId('uiOpacity');
    const opacityGroup = opacityInput ? opacityInput.closest('.group') : null;
    if (opacityGroup && !OI.byId('oi-ui-opacity-presets')) {
      const row = el('div', 'oi-row oi-ui-opacity-presets');
      row.id = 'oi-ui-opacity-presets';
      row.append(el('span', 'mini-label', 'Presets'));
      OPACITY_PRESETS.forEach((pct) => {
        const btn = el('button', 'oi-chip', pct + '%');
        btn.type = 'button';
        btn.dataset.oiOpacity = String(pct);
        btn.setAttribute('aria-label', 'Set background opacity to ' + pct + ' percent');
        btn.addEventListener('click', () => setOpacityPct(pct));
        row.append(btn);
      });
      opacityGroup.append(row);
      const barBox = makeSub('Bar mode');
      const rangeRow = el('div', 'range-row');
      const barRange = document.createElement('input');
      barRange.type = 'range';
      barRange.id = 'oi-ui-bar-opacity';
      barRange.min = '40';
      barRange.max = '100';
      barRange.step = '2';
      barRange.value = String(Math.round(prefs.barOpacity * 100));
      barRange.dataset.oiDefault = '100';
      barRange.setAttribute('aria-label', 'Bar mode opacity in percent');
      const barOut = el('span', 'range-val', barRange.value + '%');
      barOut.id = 'oi-ui-bar-opacity-val';
      barRange.addEventListener('input', () => {
        const pct = clampPct(barRange.value, 40, 100);
        prefs.barOpacity = normalizeBarOpacity(pct / 100);
        barOut.textContent = Math.round(prefs.barOpacity * 100) + '%';
        savePrefs();
        applyVisuals();
      });
      rangeRow.append(barRange, barOut);
      barBox.append(el('span', 'mini-label', 'Bar opacity'), rangeRow, el('p', 'setting-hint', 'Used while the bar is closed. The slider above sets the open card.'));
      opacityGroup.append(barBox);
    }

    /* Window: snap halves and corners */
    const startFs = OI.byId('startFsToggle');
    const winGroup = startFs ? startFs.closest('.group') : null;
    if (winGroup && !OI.byId('oi-ui-snap-grid')) {
      const box = makeSub('Snap window');
      const grid = el('div', 'oi-ui-snap-grid');
      grid.id = 'oi-ui-snap-grid';
      SNAP_LABELS.forEach(([zone, label]) => {
        const btn = el('button', 'oi-btn', label);
        btn.type = 'button';
        btn.dataset.oiSnap = zone;
        btn.title = 'Snap the window: ' + label.toLowerCase();
        btn.addEventListener('click', () => snapWindow(zone));
        grid.append(btn);
      });
      box.append(grid, el('p', 'setting-hint', 'Put the window in a half or a corner of the screen.'));
      winGroup.append(box);
    }

    /* Icons: stroke weight + gallery */
    const drawnBtn = OI.byId('drawnIconsToggle');
    const iconGroup = drawnBtn ? drawnBtn.closest('.group') : null;
    if (iconGroup && !OI.byId('oi-ui-icon-extra')) {
      const box = el('div', 'oi-ui-sub');
      box.id = 'oi-ui-icon-extra';
      box.append(
        makeSelectRow({
          id: 'oi-ui-icon-stroke',
          name: 'Icon stroke weight',
          hint: 'Line thickness of the drawn icons.',
          options: [['thin', 'Thin'], ['normal', 'Normal'], ['bold', 'Bold']],
          value: prefs.iconStroke,
          onChange: (value) => {
            prefs.iconStroke = Object.prototype.hasOwnProperty.call(ICON_STROKES, value) ? value : 'normal';
            savePrefs();
            applyVisuals();
            syncControls();
          },
        })
      );
      box.append(el('div', 'mini-label', 'Icon gallery'));
      const grid = el('div', 'oi-ui-icon-grid');
      grid.id = 'oi-ui-icon-gallery';
      const oh = window.OverlayOverhaul;
      const ids = oh && oh.ICON_SVG && typeof oh.ICON_SVG === 'object' ? Object.keys(oh.ICON_SVG) : [];
      if (ids.length && typeof oh.iconHtml === 'function') {
        ids.forEach((id) => {
          const cell = el('div', 'oi-ui-icon-cell');
          cell.title = id;
          const art = el('span', 'oi-ui-icon-art');
          art.innerHTML = oh.iconHtml(id, true, '');
          cell.append(art, el('span', 'oi-ui-icon-name', id));
          grid.append(cell);
        });
      } else {
        grid.append(el('span', 'setting-hint', 'Icon previews show in the desktop app.'));
      }
      box.append(grid, el('p', 'setting-hint', 'The drawn icons used in Study, Checklist and the bell.'));
      iconGroup.append(box);
    }

    /* Colors: share code, schedule, Okabe-Ito swatches, panel contrast */
    const presetsHost = OI.byId('themePresets');
    const colorsGroup = presetsHost ? presetsHost.closest('.group') : null;
    if (colorsGroup && !OI.byId('oi-ui-theme-share')) {
      const share = makeSub('Share a theme');
      share.id = 'oi-ui-theme-share';
      const codeRow = el('div', 'oi-ui-code-row');
      const codeField = document.createElement('input');
      codeField.type = 'text';
      codeField.id = 'oi-ui-theme-code';
      codeField.className = 'oi-input';
      codeField.readOnly = true;
      codeField.placeholder = 'Theme code';
      codeField.setAttribute('aria-label', 'Current theme code');
      const copyBtn = el('button', 'oi-btn', 'Copy code');
      copyBtn.type = 'button';
      copyBtn.id = 'oi-ui-theme-copy';
      copyBtn.addEventListener('click', () => {
        const code = encodeThemeCode(settings.theme || {});
        if (!code) return;
        OI.copy(code).then((ok) => OI.toast(ok ? 'Theme code copied.' : code, ok ? 'good' : ''));
      });
      codeRow.append(codeField, copyBtn);
      const inRow = el('div', 'oi-ui-code-row');
      const codeIn = document.createElement('input');
      codeIn.type = 'text';
      codeIn.id = 'oi-ui-theme-code-in';
      codeIn.className = 'oi-input';
      codeIn.placeholder = 'Paste a theme code (OVT1-…)';
      codeIn.setAttribute('aria-label', 'Theme code to apply');
      codeIn.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          applyThemeCodeInput(false);
        }
      });
      const applyBtn = el('button', 'oi-btn', 'Apply code');
      applyBtn.type = 'button';
      applyBtn.id = 'oi-ui-theme-apply';
      applyBtn.addEventListener('click', () => applyThemeCodeInput(false));
      inRow.append(codeIn, applyBtn);
      const saveRow = el('div', 'oi-ui-code-row');
      const nameIn = document.createElement('input');
      nameIn.type = 'text';
      nameIn.id = 'oi-ui-theme-code-name';
      nameIn.className = 'oi-input';
      nameIn.maxLength = 24;
      nameIn.placeholder = 'Theme name (optional)';
      nameIn.setAttribute('aria-label', 'Name for the shared theme');
      const saveBtn = el('button', 'oi-btn', 'Save to My themes');
      saveBtn.type = 'button';
      saveBtn.id = 'oi-ui-theme-save';
      saveBtn.addEventListener('click', () => applyThemeCodeInput(true));
      saveRow.append(nameIn, saveBtn);
      const codeStatus = el('p', 'setting-hint', 'A code holds the accent, background and text colors.');
      codeStatus.id = 'oi-ui-theme-code-status';
      codeStatus.setAttribute('role', 'status');
      share.append(codeRow, inRow, saveRow, codeStatus);
      colorsGroup.append(share);

      const sched = makeSub('Day and night schedule');
      sched.id = 'oi-ui-theme-schedule';
      sched.append(
        makeSwitchRow({
          id: 'oi-ui-sched-toggle',
          rowClass: 'oi-ui-setting',
          name: 'Switch theme on a schedule',
          hint: 'Use one theme by day and another at night.',
          checked: prefs.themeSchedule.enabled,
          onChange: (value) => setScheduleEnabled(value),
        })
      );
      const grid = el('div', 'oi-ui-sched-grid');
      const dayField = el('label', 'oi-ui-sched-field');
      dayField.append(el('span', '', 'Day starts'));
      const dayTime = document.createElement('input');
      dayTime.type = 'time';
      dayTime.id = 'oi-ui-sched-day';
      dayTime.className = 'oi-input';
      dayTime.value = prefs.themeSchedule.dayStart;
      dayTime.setAttribute('aria-label', 'Day theme start time');
      dayField.append(dayTime);
      grid.append(dayField);
      const nightField = el('label', 'oi-ui-sched-field');
      nightField.append(el('span', '', 'Night starts'));
      const nightTime = document.createElement('input');
      nightTime.type = 'time';
      nightTime.id = 'oi-ui-sched-night';
      nightTime.className = 'oi-input';
      nightTime.value = prefs.themeSchedule.nightStart;
      nightTime.setAttribute('aria-label', 'Night theme start time');
      nightField.append(nightTime);
      grid.append(nightField);
      const daySelField = el('label', 'oi-ui-sched-field');
      daySelField.append(el('span', '', 'Day theme'));
      const daySel = document.createElement('select');
      daySel.id = 'oi-ui-sched-day-theme';
      daySel.className = 'oi-select';
      daySel.setAttribute('aria-label', 'Day theme');
      daySelField.append(daySel);
      grid.append(daySelField);
      const nightSelField = el('label', 'oi-ui-sched-field');
      nightSelField.append(el('span', '', 'Night theme'));
      const nightSel = document.createElement('select');
      nightSel.id = 'oi-ui-sched-night-theme';
      nightSel.className = 'oi-select';
      nightSel.setAttribute('aria-label', 'Night theme');
      nightSelField.append(nightSel);
      grid.append(nightSelField);
      sched.append(grid);
      const schedStatus = el('p', 'setting-hint', '');
      schedStatus.id = 'oi-ui-sched-status';
      schedStatus.setAttribute('role', 'status');
      sched.append(schedStatus);
      const onTime = (which, input) => {
        const parsed = parseTimeMinutes(input.value);
        if (parsed == null) {
          input.value = prefs.themeSchedule[which];
          return;
        }
        prefs.themeSchedule[which] = formatTime(parsed, prefs.themeSchedule[which]);
        prefs.themeScheduleLast = '';
        savePrefs();
        if (prefs.themeSchedule.enabled) syncSchedule(false);
        else updateScheduleStatus();
      };
      dayTime.addEventListener('change', () => onTime('dayStart', dayTime));
      nightTime.addEventListener('change', () => onTime('nightStart', nightTime));
      daySel.addEventListener('change', () => onThemeChoice('day', daySel.value));
      nightSel.addEventListener('change', () => onThemeChoice('night', nightSel.value));
      colorsGroup.append(sched);

      const a11y = makeSub('Color-blind safe accents');
      a11y.id = 'oi-ui-theme-a11y';
      const swatches = el('div', 'oi-ui-swatches');
      okabeIto().forEach((hex) => {
        const sw = el('button', 'oi-ui-swatch');
        sw.type = 'button';
        sw.style.background = hex;
        sw.title = 'Use ' + hex + ' as the accent';
        sw.setAttribute('aria-label', 'Use ' + hex + ' as the accent color');
        sw.addEventListener('click', () => {
          settings.theme.accent = hex;
          if (typeof applyTheme === 'function') applyTheme();
          if (typeof save === 'function') save();
          if (typeof renderSettings === 'function') renderSettings();
          if (typeof syncModules === 'function') syncModules(true);
        });
        swatches.append(sw);
      });
      a11y.append(swatches, el('p', 'setting-hint', 'Okabe-Ito palette. Each dot sets the accent color.'));
      const contrastLine = el('p', 'setting-hint', '');
      contrastLine.id = 'oi-ui-contrast-line';
      contrastLine.setAttribute('role', 'status');
      a11y.append(contrastLine);
      colorsGroup.append(a11y);
    }

    /* Backup drop import */
    if (!OI.byId('oi-ui-drop-group')) {
      const dropGroup = el('div', 'group oi-ui-group');
      dropGroup.id = 'oi-ui-drop-group';
      dropGroup.append(el('div', 'group-title', 'Import from a file'));
      const dropBox = el('div', 'oi-ui-drop');
      dropBox.id = 'oi-ui-drop';
      dropBox.append(
        el('div', 'oi-ui-drop-title', 'Drop an Overlay backup here'),
        el('p', 'setting-hint', 'A .json backup file. This replaces the current data, like Import backup.')
      );
      const pick = el('button', 'oi-btn', 'Choose a backup file');
      pick.type = 'button';
      pick.id = 'oi-ui-drop-pick';
      const fileInput = document.createElement('input');
      fileInput.type = 'file';
      fileInput.id = 'oi-ui-drop-file';
      fileInput.className = 'oi-hidden';
      fileInput.accept = '.json,application/json';
      pick.addEventListener('click', () => fileInput.click());
      fileInput.addEventListener('change', () => {
        const file = fileInput.files && fileInput.files[0];
        if (file) handleDroppedFile(file);
        fileInput.value = '';
      });
      const actions = el('div', 'oi-row oi-ui-drop-actions');
      actions.append(pick, fileInput);
      const dropStatus = el('p', 'setting-hint', '');
      dropStatus.id = 'oi-ui-drop-status';
      dropStatus.setAttribute('role', 'status');
      dropGroup.append(dropBox, actions, dropStatus);
      panel.append(dropGroup);
    }
  }

  function buildPinnedGroup(panel) {
    if (!panel || OI.byId('oi-ui-pinned-group')) return;
    const group = el('div', 'group oi-ui-pinned');
    group.id = 'oi-ui-pinned-group';
    group.append(el('div', 'group-title', 'Pinned settings'));
    const empty = el('p', 'setting-hint', 'No pinned settings yet. Press Pin on a setting row to keep it here.');
    empty.id = 'oi-ui-pinned-empty';
    const list = el('div', 'oi-ui-pinned-list');
    list.id = 'oi-ui-pinned-list';
    group.append(empty, list);
    const search = panel.querySelector('.ov-settings-search');
    if (search && search.nextSibling) panel.insertBefore(group, search.nextSibling);
    else if (search) panel.appendChild(group);
    else panel.insertBefore(group, panel.firstChild);
  }

  /* ---------- actions ---------- */

  function setOpacityPct(value) {
    const pct = normalizeOpacityPct(value);
    if (typeof settings !== 'undefined' && settings.ui) settings.ui.opacity = Math.min(1, Math.max(0.4, pct / 100));
    if (typeof applyTheme === 'function') applyTheme();
    if (typeof save === 'function') save();
    const input = OI.byId('uiOpacity');
    if (input && document.activeElement !== input) input.value = String(pct);
    const out = OI.byId('uiOpacityVal');
    if (out) out.textContent = pct + '%';
    syncControls();
  }

  function currentMyThemes() {
    try {
      if (typeof readMyThemes === 'function') {
        const list = readMyThemes();
        if (Array.isArray(list)) return list;
      }
    } catch (err) {
      /* fall back to the raw settings list */
    }
    const raw = typeof settings !== 'undefined' && settings && Array.isArray(settings.myThemes) ? settings.myThemes : [];
    return raw
      .filter((t) => t && normalizeHex(t.accent) && normalizeHex(t.background) && normalizeHex(t.text))
      .map((t) => ({
        id: String(t.id || OI.uid('theme')),
        name: String(t.name || 'Theme').slice(0, 24),
        accent: normalizeHex(t.accent),
        background: normalizeHex(t.background),
        text: normalizeHex(t.text),
      }));
  }

  function applyThemeCodeInput(saveAsMyTheme) {
    const input = OI.byId('oi-ui-theme-code-in');
    const status = OI.byId('oi-ui-theme-code-status');
    const say = (text, bad) => {
      if (status) {
        status.textContent = text;
        status.classList.toggle('bad', Boolean(bad));
      }
    };
    const theme = decodeThemeCode(input ? input.value : '');
    if (!theme) {
      say('That theme code is not valid. A code looks like OVT1-e8ecf1070809e3e6ea.', true);
      return;
    }
    if (saveAsMyTheme) {
      const nameInput = OI.byId('oi-ui-theme-code-name');
      const name = nameInput && nameInput.value.trim() ? nameInput.value.trim().slice(0, 24) : 'Shared theme';
      const before = currentMyThemes();
      const oh = window.OverlayOverhaul;
      let next = before;
      if (oh && typeof oh.addMyTheme === 'function') next = oh.addMyTheme(before, theme, name);
      else if (before.length < 8) next = before.concat([Object.assign({ id: OI.uid('theme'), name }, theme)]);
      if (Array.isArray(next) && typeof settings !== 'undefined') settings.myThemes = next;
      if (typeof save === 'function') save();
      if (typeof renderMyThemes === 'function') renderMyThemes();
    }
    if (typeof settings !== 'undefined') settings.theme = { accent: theme.accent, background: theme.background, text: theme.text };
    if (typeof applyTheme === 'function') applyTheme();
    if (typeof save === 'function') save();
    if (typeof renderSettings === 'function') renderSettings();
    if (typeof syncModules === 'function') syncModules(true);
    if (input) input.value = '';
    say(saveAsMyTheme ? 'Saved to My themes and applied.' : 'Theme applied.', false);
    OI.toast(saveAsMyTheme ? 'Theme saved and applied.' : 'Theme applied.', 'good');
  }

  function setScheduleEnabled(value) {
    prefs.themeSchedule.enabled = value === true;
    prefs.themeScheduleLast = '';
    savePrefs();
    syncControls();
    if (prefs.themeSchedule.enabled) {
      syncSchedule(false);
    } else {
      updateScheduleStatus();
      OI.toast('Theme schedule off.', '');
    }
  }

  function onThemeChoice(which, code) {
    const theme = decodeThemeCode(code);
    if (!theme) return;
    if (which === 'day') prefs.themeSchedule.dayTheme = theme;
    else prefs.themeSchedule.nightTheme = theme;
    prefs.themeScheduleLast = '';
    savePrefs();
    if (prefs.themeSchedule.enabled) syncSchedule(false);
    else updateScheduleStatus();
  }

  function snapWindow(zone) {
    const pair = SNAP_LABELS.find((item) => item[0] === zone);
    const label = pair ? pair[1] : zone;
    const api = window.OVERLAY || window.overlay || null;
    if (!api || typeof api.snapWindow !== 'function') {
      OI.toast('Window snapping works in the desktop app only.', 'bad');
      return;
    }
    try {
      Promise.resolve(api.snapWindow(zone))
        .then(() => OI.toast('Snapped: ' + label + '.', ''))
        .catch(() => OI.toast('Could not snap the window.', 'bad'));
    } catch (err) {
      OI.toast('Could not snap the window.', 'bad');
    }
  }

  function startPreview(theme) {
    if (!theme || typeof settings === 'undefined') return;
    if (!previewBackup) {
      previewBackup = { accent: settings.theme.accent, background: settings.theme.background, text: settings.theme.text };
    }
    settings.theme = { accent: theme.accent, background: theme.background, text: theme.text };
    if (typeof applyTheme === 'function') applyTheme();
  }

  function endPreview() {
    if (!previewBackup) return;
    const backup = previewBackup;
    previewBackup = null;
    if (typeof settings === 'undefined') return;
    settings.theme = backup;
    if (typeof applyTheme === 'function') applyTheme();
  }

  /* ---------- theme presets and My themes extras ---------- */

  function enhancePresets() {
    const host = OI.byId('themePresets');
    if (!host) return;
    const presets = typeof THEME_PRESETS !== 'undefined' && Array.isArray(THEME_PRESETS) ? THEME_PRESETS : [];
    Array.from(host.querySelectorAll('.theme-preset')).forEach((btn, index) => {
      const preset = presets[index];
      if (!preset) return;
      btn.dataset.oiPreset = preset.name;
      if (btn.dataset.oiPreviewBound === '1') return;
      btn.dataset.oiPreviewBound = '1';
      btn.addEventListener('mouseenter', () => startPreview(preset));
      btn.addEventListener('mouseleave', () => endPreview());
      btn.addEventListener('focus', () => startPreview(preset));
      btn.addEventListener('blur', () => endPreview());
    });
    if (host.dataset.oiClickBound !== '1') {
      host.dataset.oiClickBound = '1';
      host.addEventListener(
        'click',
        () => {
          previewBackup = null;
        },
        true
      );
    }
  }

  function enhanceMyThemes() {
    const host = OI.byId('myThemeList');
    if (!host) return;
    const themes = currentMyThemes();
    Array.from(host.querySelectorAll('.ov-my-theme')).forEach((wrapEl, index) => {
      const theme = themes[index];
      if (!theme || wrapEl.querySelector('.oi-ui-theme-code-btn')) return;
      const btn = el('button', 'oi-btn oi-ui-theme-code-btn', 'Code');
      btn.type = 'button';
      btn.title = 'Copy the share code for "' + theme.name + '"';
      btn.setAttribute('aria-label', 'Copy theme share code for ' + theme.name);
      btn.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        const code = encodeThemeCode(theme);
        if (!code) return;
        OI.copy(code).then((ok) => OI.toast(ok ? 'Theme code copied.' : code, ok ? 'good' : ''));
      });
      wrapEl.append(btn);
    });
  }

  /* ---------- schedule and panels sync ---------- */

  function themeChoices() {
    const out = [];
    const presets = typeof THEME_PRESETS !== 'undefined' && Array.isArray(THEME_PRESETS) ? THEME_PRESETS : [];
    presets.forEach((t) => {
      const accent = normalizeHex(t.accent);
      const background = normalizeHex(t.background);
      const text = normalizeHex(t.text);
      if (accent && background && text) out.push({ name: String(t.name || 'Preset'), accent, background, text });
    });
    currentMyThemes().forEach((t) => out.push({ name: t.name || 'My theme', accent: t.accent, background: t.background, text: t.text }));
    return out;
  }

  function fillThemeSelect(select, current) {
    if (!select) return;
    const choices = themeChoices();
    const currentCode = encodeThemeCode(current);
    select.textContent = '';
    const seen = new Set();
    let found = false;
    choices.forEach((t) => {
      const code = encodeThemeCode(t);
      if (!code || seen.has(code)) return;
      seen.add(code);
      const opt = document.createElement('option');
      opt.value = code;
      opt.textContent = t.name;
      if (code === currentCode) found = true;
      select.append(opt);
    });
    if (!found && currentCode) {
      const opt = document.createElement('option');
      opt.value = currentCode;
      opt.textContent = 'Custom theme';
      select.append(opt);
    }
    select.value = currentCode || '';
  }

  function refreshScheduleOptions() {
    fillThemeSelect(OI.byId('oi-ui-sched-day-theme'), prefs.themeSchedule.dayTheme);
    fillThemeSelect(OI.byId('oi-ui-sched-night-theme'), prefs.themeSchedule.nightTheme);
  }

  function updateThemeCodeField() {
    const field = OI.byId('oi-ui-theme-code');
    if (!field || typeof settings === 'undefined') return;
    field.value = encodeThemeCode(settings.theme || {});
  }

  function updateContrastLine() {
    const line = OI.byId('oi-ui-contrast-line');
    if (!line) return;
    const theme = typeof settings !== 'undefined' && settings.theme ? settings.theme : {};
    const report = panelContrastReport(theme);
    line.textContent =
      'Contrast: text ' + report.textRatio + ':1, accent ' + report.accentRatio + ':1, panel vs background ' + report.panelRatio + ':1. ' +
      (report.passesAA ? 'Text and accent pass AA.' : 'Text or accent is below AA.') +
      ' ' +
      (report.panelOk ? 'Panels stand out from the background.' : 'Panels are too close to the background color.');
    line.classList.toggle('bad', !report.passesAA || !report.panelOk);
    line.classList.toggle('live', report.passesAA && report.panelOk);
  }

  function updateScheduleStatus(state) {
    const box = OI.byId('oi-ui-sched-status');
    if (!box) return;
    const now = new Date();
    let current = state;
    if (!current) current = prefs.themeSchedule.enabled ? scheduleState(prefs.themeSchedule, now) : { active: false, mode: null };
    box.textContent = scheduleStatusText(prefs.themeSchedule, now);
    box.classList.toggle('live', Boolean(prefs.themeSchedule.enabled && current.active));
  }

  function syncControls() {
    if (typeof document === 'undefined' || !document.documentElement) return;
    const setSelect = (id, value) => {
      const select = OI.byId(id);
      if (select && document.activeElement !== select) select.value = value;
    };
    setSelect('oi-ui-font-family', prefs.fontFamily);
    setSelect('oi-ui-density', prefs.density);
    setSelect('oi-ui-icon-stroke', prefs.iconStroke);
    setSwitchState(OI.byId('oi-ui-hit-targets'), prefs.hitTargets);
    setSwitchState(OI.byId('oi-ui-bold-hints'), prefs.boldHints);
    setSwitchState(OI.byId('oi-ui-sched-toggle'), prefs.themeSchedule.enabled);
    ['tabs', 'notes', 'settings'].forEach((key) => {
      const range = OI.byId('oi-ui-scale-' + key);
      const out = OI.byId('oi-ui-scale-' + key + '-val');
      const pct = Math.round(prefs.sectionScales[key] * 100);
      if (range && document.activeElement !== range) range.value = String(pct);
      if (out) out.textContent = pct + '%';
    });
    const barRange = OI.byId('oi-ui-bar-opacity');
    const barOut = OI.byId('oi-ui-bar-opacity-val');
    const barPct = Math.round(prefs.barOpacity * 100);
    if (barRange && document.activeElement !== barRange) barRange.value = String(barPct);
    if (barOut) barOut.textContent = barPct + '%';
    const dayTime = OI.byId('oi-ui-sched-day');
    if (dayTime && document.activeElement !== dayTime) dayTime.value = prefs.themeSchedule.dayStart;
    const nightTime = OI.byId('oi-ui-sched-night');
    if (nightTime && document.activeElement !== nightTime) nightTime.value = prefs.themeSchedule.nightStart;
    const daySel = OI.byId('oi-ui-sched-day-theme');
    const nightSel = OI.byId('oi-ui-sched-night-theme');
    if (daySel && document.activeElement !== daySel) fillThemeSelect(daySel, prefs.themeSchedule.dayTheme);
    if (nightSel && document.activeElement !== nightSel) fillThemeSelect(nightSel, prefs.themeSchedule.nightTheme);
    const curPct = typeof settings !== 'undefined' && settings.ui ? Math.round((Number(settings.ui.opacity) || 1) * 100) : 100;
    Array.from(document.querySelectorAll('[data-oi-opacity]')).forEach((btn) => {
      const on = Number(btn.dataset.oiOpacity) === curPct;
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-pressed', String(on));
    });
    updateThemeCodeField();
    updateContrastLine();
    updateScheduleStatus();
  }

  function applyVisuals() {
    if (typeof document === 'undefined' || !document.documentElement) return;
    const root = document.documentElement;
    let uiScale = 1;
    try {
      if (typeof settings !== 'undefined' && settings.ui) uiScale = Math.max(0.5, Math.min(2, Number(settings.ui.scale) || 1));
    } catch (err) {
      uiScale = 1;
    }
    root.style.setProperty('--oi-base-fs', String(uiScale));
    root.style.setProperty('--oi-fs-tabs', String(prefs.sectionScales.tabs));
    root.style.setProperty('--oi-fs-notes', String(prefs.sectionScales.notes));
    root.style.setProperty('--oi-fs-settings', String(prefs.sectionScales.settings));
    root.style.setProperty('--sans', fontStack(prefs.fontFamily));
    root.style.setProperty('--oi-icon-stroke', String(iconStrokeWidth(prefs.iconStroke)));
    root.style.setProperty('--oi-bar-alpha', String(prefs.barOpacity));
    root.dataset.oiDensity = prefs.density;
    root.classList.toggle('oi-large-targets', prefs.hitTargets === true);
    root.classList.toggle('oi-bold-hints', prefs.boldHints === true);
  }

  function applyAllPrefs() {
    if (typeof document === 'undefined') return;
    applyVisuals();
    updateThemeCodeField();
    updateContrastLine();
    updateScheduleStatus();
  }

  function syncSchedule(initial) {
    if (typeof settings === 'undefined') return;
    if (!prefs.themeSchedule.enabled) {
      updateScheduleStatus();
      return;
    }
    const now = new Date();
    const state = scheduleState(prefs.themeSchedule, now);
    if (!state.active) {
      updateScheduleStatus();
      return;
    }
    updateScheduleStatus(state);
    if (prefs.themeScheduleLast === state.mode) return;
    const target = encodeThemeCode(state.theme);
    const current = encodeThemeCode(settings.theme || {});
    prefs.themeScheduleLast = state.mode;
    savePrefs();
    if (target === current) return;
    settings.theme = { accent: state.theme.accent, background: state.theme.background, text: state.theme.text };
    if (typeof applyTheme === 'function') applyTheme();
    if (typeof save === 'function') save();
    if (typeof renderSettings === 'function') renderSettings();
    if (typeof syncModules === 'function') syncModules(true);
    if (!initial) OI.toast('Theme switched to the ' + state.mode + ' theme.', '');
  }

  /* ---------- pinned settings ---------- */

  function rowKeyText(row) {
    const name = row ? row.querySelector('.setting-name') : null;
    return name ? name.textContent : '';
  }

  function updatePinBtn(row, pinned) {
    const btn = row ? row.querySelector(':scope > .oi-ui-pin-btn') : null;
    if (!btn) return;
    btn.textContent = pinned ? 'Unpin' : 'Pin';
    btn.title = pinned ? 'Unpin this setting' : 'Pin this setting to the top';
    btn.setAttribute('aria-label', pinned ? 'Unpin this setting' : 'Pin this setting to the top');
    btn.setAttribute('aria-pressed', String(Boolean(pinned)));
  }

  function attachPin(row) {
    if (!row || row.querySelector(':scope > .oi-ui-pin-btn')) return;
    const key = pinnedKey(rowKeyText(row));
    if (!key) return;
    const btn = el('button', 'oi-ui-pin-btn', 'Pin');
    btn.type = 'button';
    btn.dataset.oiPin = key;
    btn.title = 'Pin this setting to the top';
    btn.setAttribute('aria-label', 'Pin this setting to the top');
    btn.setAttribute('aria-pressed', 'false');
    btn.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      togglePin(pinnedKey(rowKeyText(row)));
    });
    row.append(btn);
  }

  function togglePin(key) {
    if (!key) return;
    const index = prefs.pinnedUi.indexOf(key);
    if (index >= 0) prefs.pinnedUi.splice(index, 1);
    else {
      prefs.pinnedUi.push(key);
      if (prefs.pinnedUi.length > 40) prefs.pinnedUi = prefs.pinnedUi.slice(-40);
    }
    savePrefs();
    syncPins();
    OI.toast(index >= 0 ? 'Setting unpinned.' : 'Setting pinned.', '');
  }

  function syncPins() {
    const panel = OI.byId('panel-ui');
    const list = OI.byId('oi-ui-pinned-list');
    const empty = OI.byId('oi-ui-pinned-empty');
    if (!panel || !list) return;
    const pinned = prefs.pinnedUi.slice();
    const rows = Array.from(panel.querySelectorAll('.setting-row, .oi-ui-setting')).filter((row) => !row.closest('#oi-ui-pinned-group'));
    rows.forEach((row) => {
      const key = pinnedKey(rowKeyText(row));
      if (!key) return;
      attachPin(row);
      if (!pinOrigins.has(key)) pinOrigins.set(key, { parent: row.parentNode, next: row.nextSibling });
    });
    pinned.forEach((key) => {
      const row = rows.find((item) => pinnedKey(rowKeyText(item)) === key);
      if (!row) return;
      if (row.parentNode !== list) list.appendChild(row);
      row.classList.add('oi-ui-pinned-row');
      updatePinBtn(row, true);
    });
    Array.from(list.children).forEach((row) => {
      const key = pinnedKey(rowKeyText(row));
      if (pinned.includes(key)) return;
      const origin = pinOrigins.get(key);
      if (origin && origin.parent && origin.parent.isConnected) {
        if (origin.next && origin.next.parentNode === origin.parent) origin.parent.insertBefore(row, origin.next);
        else origin.parent.appendChild(row);
      } else {
        const fallback = panel.querySelector('.group');
        if (fallback) fallback.appendChild(row);
      }
      row.classList.remove('oi-ui-pinned-row');
      updatePinBtn(row, false);
    });
    if (empty) empty.hidden = list.children.length > 0;
  }

  /* ---------- shortcuts, sliders, reset guard, drop import ---------- */

  function changeFontScale(action) {
    const input = OI.byId('fontScale');
    if (!input) return;
    const min = Number(input.min) || 80;
    const max = Number(input.max) || 170;
    const step = Number(input.step) || 5;
    const current = Number(input.value) || 100;
    let next = action === 'reset' ? 100 : action === 'in' ? current + step : current - step;
    next = Math.max(min, Math.min(max, next));
    if (next === current) {
      OI.toast(action === 'in' ? 'Text size is at its largest.' : action === 'out' ? 'Text size is at its smallest.' : 'Text size reset.', '');
      return;
    }
    input.value = String(next);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    OI.toast('Text size ' + next + '%.', '');
  }

  function installShortcuts() {
    document.addEventListener('keydown', (event) => {
      if (event.defaultPrevented) return;
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      if (typeof captureTarget !== 'undefined' && captureTarget) return;
      if (typeof activeModal !== 'undefined' && activeModal) return;
      const key = event.key;
      let action = '';
      if (key === '=' || key === '+') action = 'in';
      else if (key === '-' || key === '_') action = 'out';
      else if (key === '0') action = 'reset';
      if (!action) return;
      event.preventDefault();
      changeFontScale(action);
    });
  }

  function installSliderReset() {
    document.addEventListener(
      'dblclick',
      (event) => {
        const input = event.target && event.target.closest ? event.target.closest('input[type="range"]') : null;
        if (!input) return;
        if (!input.closest('#panel-ui')) return;
        const own = Number(input.dataset.oiDefault);
        const hasOwn = input.dataset.oiDefault !== undefined && Number.isFinite(own);
        const def = hasOwn ? own : sliderDefault(input.id, SLIDER_DEFAULTS);
        if (def == null) return;
        event.preventDefault();
        if (Number(input.value) === def) return;
        input.value = String(def);
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
        if (typeof window.resetSliderUndo === 'function') window.resetSliderUndo(input);
        OI.toast('Slider reset.', '');
      },
      true
    );
  }

  function resetExtraPrefs() {
    prefs = defaultPrefs();
    savePrefs();
    applyAllPrefs();
    syncControls();
    syncPins();
    refreshScheduleOptions();
  }

  function installResetGuard() {
    document.addEventListener(
      'click',
      (event) => {
        const btn = event.target && event.target.closest ? event.target.closest('#uiSectionReset') : null;
        if (!btn) return;
        const defaults = typeof UI_SECTION_DEFAULTS !== 'undefined' ? UI_SECTION_DEFAULTS : UI_DEFAULTS;
        const ui = typeof settings !== 'undefined' && settings.ui ? settings.ui : {};
        if (!uiHasChanges(ui, prefs, defaults)) {
          event.preventDefault();
          event.stopImmediatePropagation();
          OI.toast('UI settings are already at their defaults.', '');
        }
      },
      true
    );
    /* The Reset UI button registered its handler before this add-on loaded, so
       clear the extra prefs after that handler in the bubble phase as well. */
    document.addEventListener('click', (event) => {
      const btn = event.target && event.target.closest ? event.target.closest('#uiSectionReset') : null;
      if (!btn) return;
      resetExtraPrefs();
    });
  }

  async function handleDroppedFile(file) {
    const status = OI.byId('oi-ui-drop-status');
    const say = (text, bad) => {
      if (status) {
        status.textContent = text;
        status.classList.toggle('bad', Boolean(bad));
      }
      OI.toast(text, bad ? 'bad' : '');
    };
    if (!file) return;
    if (Number(file.size) > MAX_DROPPED_BYTES) {
      say('That file is too large to import.', true);
      return;
    }
    let text = '';
    try {
      text = await file.text();
    } catch (err) {
      say('Could not read that file.', true);
      return;
    }
    const parsed = parseDroppedBackup(text);
    if (!parsed.ok) {
      say(parsed.error || 'That file is not an Overlay backup.', true);
      return;
    }
    const next = parsed.state;
    if (next.settings && typeof next.settings === 'object' && window.OverlayOverhaul && typeof window.OverlayOverhaul.sanitizeSettingsImport === 'function') {
      next.settings = window.OverlayOverhaul.sanitizeSettingsImport(next.settings);
    }
    const count = (value) => (Array.isArray(value) ? value.length : 0);
    const preview =
      'Replace all current data with "' + (file.name || 'this backup') + '"?\n\n' +
      'Backup has ' + count(next.notes) + ' notes, ' + count(next.check && next.check.lists) + ' checklists, ' +
      count(next.reminders) + ' reminders, ' + count(next.timers) + ' timers, ' + count(next.alarms) + ' alarms.';
    if (typeof window.confirm === 'function' && !window.confirm(preview)) {
      say('Import canceled.', false);
      return;
    }
    try {
      if (typeof backupNow === 'function') {
        const safety = await backupNow('before-import');
        if (safety && safety.ok === false && safety.error !== 'offline') {
          say('Could not make a safety backup. Import canceled.', true);
          return;
        }
      }
      if (parsed.media && typeof saveNoteMedia === 'function') {
        for (const [id, url] of Object.entries(parsed.media)) {
          if (/^[A-Za-z0-9_-]{1,64}$/.test(id) && typeof url === 'string' && /^data:image\//.test(url)) await saveNoteMedia(id, url);
        }
      }
      if (typeof cancelPendingSave === 'function') cancelPendingSave();
      const key = typeof STORAGE_KEY !== 'undefined' ? STORAGE_KEY : 'overlay-state-v3';
      localStorage.setItem(key, JSON.stringify(next));
      say('Backup loaded. Reloading…', false);
      if (typeof location !== 'undefined' && typeof location.reload === 'function') location.reload();
    } catch (err) {
      say('Could not load the backup.', true);
    }
  }

  function installDropImport(panel) {
    if (!panel) return;
    const hasFiles = (event) => {
      const dt = event.dataTransfer;
      return Boolean(dt && dt.types && Array.from(dt.types).includes('Files'));
    };
    panel.addEventListener('dragenter', (event) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      panel.classList.add('oi-ui-dropping');
    });
    panel.addEventListener('dragover', (event) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
      panel.classList.add('oi-ui-dropping');
    });
    panel.addEventListener('dragleave', (event) => {
      if (event.target === panel || !panel.contains(event.relatedTarget)) panel.classList.remove('oi-ui-dropping');
    });
    panel.addEventListener('drop', (event) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      panel.classList.remove('oi-ui-dropping');
      const file = event.dataTransfer.files && event.dataTransfer.files[0];
      if (file) handleDroppedFile(file);
    });
    window.addEventListener('dragover', (event) => {
      if (hasFiles(event)) event.preventDefault();
    });
    window.addEventListener('drop', (event) => {
      if (hasFiles(event)) event.preventDefault();
    });
  }

  function installScheduleTimer() {
    setInterval(() => syncSchedule(false), 30000);
  }

  /* ---------- init ---------- */

  function init() {
    if (window.__oiUiReady) return;
    window.__oiUiReady = true;
    prefs = normalizePrefs(OI.read('ui_prefs', null));
    const panel = OI.byId('panel-ui');
    if (panel) {
      buildUi(panel);
      buildPinnedGroup(panel);
    }
    applyAllPrefs();
    syncControls();
    syncPins();
    installShortcuts();
    installSliderReset();
    installResetGuard();
    installDropImport(panel);
    installScheduleTimer();
    OI.wrap('applyTheme', applyAllPrefs);
    OI.wrap('renderSettings', () => {
      applyAllPrefs();
      syncControls();
      syncPins();
    });
    OI.wrap('renderThemePresets', enhancePresets);
    OI.wrap('renderMyThemes', () => {
      enhanceMyThemes();
      refreshScheduleOptions();
    });
    OI.wrap('resetUiSection', resetExtraPrefs);
    enhancePresets();
    enhanceMyThemes();
    refreshScheduleOptions();
    setTimeout(() => syncSchedule(true), 250);
  }

  OI.ready(init);
})();
