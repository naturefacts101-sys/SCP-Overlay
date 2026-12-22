'use strict';

/* 2.23 Good/Great ideas: UI settings checks. Run: node tests/round223-ideas-ui-test.js */

const fs = require('fs');
const vm = require('vm');

const results = [];
const check = (name, cond, detail) => results.push({ name, ok: Boolean(cond), detail: cond ? undefined : detail });

const ctx = {
  window: {},
  console,
  Date,
  Math,
  JSON,
  Number,
  String,
  Array,
  Object,
  Set,
  Map,
  RegExp,
  Error,
  Promise,
  parseFloat,
  parseInt,
  isNaN,
  setTimeout,
  clearTimeout,
};
vm.createContext(ctx);
['app/ideas-kit.js', 'app/ideas-ui.js'].forEach((file) => {
  vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, { filename: file });
});
const I = ctx.window.OverlayIdeasUI;

/* ---------- exported surface ---------- */
check('add-on exports its API', Boolean(I) && typeof I.encodeThemeCode === 'function' && typeof I.snapRect === 'function');

/* ---------- hex and theme codes ---------- */
check('normalizeHex expands short hex', I.normalizeHex('#ABC') === '#aabbcc');
check('normalizeHex keeps full hex and lowercases', I.normalizeHex('E8ECF1') === '#e8ecf1');
check('normalizeHex rejects junk', I.normalizeHex('red') === '' && I.normalizeHex('#12345') === '' && I.normalizeHex(null) === '');
const day = { accent: '#e8ecf1', background: '#070809', text: '#e3e6ea' };
check('encodeThemeCode gives a short OVT1 code', I.encodeThemeCode(day) === 'OVT1-e8ecf1070809e3e6ea', I.encodeThemeCode(day));
check('encodeThemeCode rejects bad colors', I.encodeThemeCode({ accent: 'x', background: '#000', text: '#fff' }) === '');
const decoded = I.decodeThemeCode('OVT1-e8ecf1070809e3e6ea');
check('decodeThemeCode round-trips all three colors', Boolean(decoded) && decoded.accent === '#e8ecf1' && decoded.background === '#070809' && decoded.text === '#e3e6ea', decoded);
check('decodeThemeCode accepts uppercase, spaces and no prefix', (() => {
  const a = I.decodeThemeCode(' ovt1-E8ECF1 070809 E3E6EA ');
  const b = I.decodeThemeCode('e8ecf1070809e3e6ea');
  return a && b && a.accent === '#e8ecf1' && b.text === '#e3e6ea';
})());
check('decodeThemeCode rejects short and non-hex codes', I.decodeThemeCode('OVT1-1234') === null && I.decodeThemeCode('OVT1-zzzzzzzzzzzzzzzzzz') === null && I.decodeThemeCode('') === null);

/* ---------- times and schedule ---------- */
check('parseTimeMinutes reads HH:MM', I.parseTimeMinutes('07:00') === 420 && I.parseTimeMinutes('19:30') === 1170 && I.parseTimeMinutes('23:59') === 1439 && I.parseTimeMinutes('7:05') === 425);
check('parseTimeMinutes rejects out-of-range and bad shapes', I.parseTimeMinutes('24:00') === null && I.parseTimeMinutes('12:60') === null && I.parseTimeMinutes('7:5') === null && I.parseTimeMinutes('noon') === null);
check('formatTime pads and falls back', I.formatTime(420) === '07:00' && I.formatTime(1170) === '19:30' && I.formatTime(null, '09:15') === '09:15');
check('scheduleMode day window picks day and night', I.scheduleMode(420, 420, 1140) === 'day' && I.scheduleMode(719, 420, 1140) === 'day' && I.scheduleMode(1140, 420, 1140) === 'night' && I.scheduleMode(60, 420, 1140) === 'night');
check('scheduleMode wraps across midnight', I.scheduleMode(1380, 1320, 360) === 'day' && I.scheduleMode(30, 1320, 360) === 'day' && I.scheduleMode(360, 1320, 360) === 'night' && I.scheduleMode(720, 1320, 360) === 'night');
check('scheduleMode with equal times is always day', I.scheduleMode(1, 600, 600) === 'day' && I.scheduleMode(1439, 600, 600) === 'day');
const disabled = I.scheduleState({ enabled: false, dayStart: '07:00', nightStart: '19:00' }, new Date(2026, 11, 21, 12, 0));
check('disabled schedule is inactive', disabled.active === false && disabled.mode === null && disabled.theme === null);
const sched = {
  enabled: true,
  dayStart: '07:00',
  nightStart: '19:00',
  dayTheme: { accent: '#112233', background: '#010203', text: '#f0f0f0' },
  nightTheme: { accent: '#abcdef', background: '#101010', text: '#dddddd' },
};
const noon = I.scheduleState(sched, new Date(2026, 11, 21, 12, 0));
const evening = I.scheduleState(sched, new Date(2026, 11, 21, 20, 30));
check('scheduleState uses the day theme at noon', noon.active && noon.mode === 'day' && noon.theme.accent === '#112233' && noon.theme.background === '#010203', noon);
check('scheduleState uses the night theme at 20:30', evening.active && evening.mode === 'night' && evening.theme.accent === '#abcdef', evening);
check('scheduleState falls back on bad stored times', I.scheduleState({ enabled: true, dayStart: 'bad', nightStart: '99:99' }, new Date(2026, 11, 21, 12, 0)).mode === 'day');
check('scheduleState guards invalid dates', I.scheduleState(sched, new Date('bad')).active === false);
check('scheduleStatusText says off and shows the next change', I.scheduleStatusText({ enabled: false }, new Date()) === 'Schedule is off.' && I.scheduleStatusText(sched, new Date(2026, 11, 21, 12, 0)).includes('Night theme starts at 19:00') && I.scheduleStatusText(sched, new Date(2026, 11, 21, 20, 30)).includes('Day theme starts at 07:00'));

/* ---------- fonts, density, scales, opacity ---------- */
check('fontStack gives system, serif and mono choices', I.fontStack('system').includes('system-ui') && I.fontStack('serif').includes('Georgia') && I.fontStack('mono').includes('monospace'));
check('fontStack falls back to system', I.fontStack('comic') === I.FONT_STACKS.system);
check('normalizeDensity keeps known values and falls back', I.normalizeDensity('compact') === 'compact' && I.normalizeDensity('spacious') === 'spacious' && I.normalizeDensity('huge') === 'comfortable');
check('densityMetrics returns a fresh copy', (() => {
  const a = I.densityMetrics('compact');
  a.gap = 999;
  return I.densityMetrics('compact').gap === 6 && I.densityMetrics('nope').pad === 11;
})());
check('normalizeSectionScales defaults to 1 for each section', (() => {
  const s = I.normalizeSectionScales(null);
  return s.tabs === 1 && s.notes === 1 && s.settings === 1;
})());
check('normalizeSectionScales clamps to 0.8-1.5 and rounds to 0.05', (() => {
  const s = I.normalizeSectionScales({ tabs: 0.2, notes: 9, settings: 1.03 });
  return s.tabs === 0.8 && s.notes === 1.5 && s.settings === 1.05;
})());
check('normalizeSectionScales accepts numeric strings', I.normalizeSectionScales({ tabs: '1.2' }).tabs === 1.2 && I.normalizeSectionScales({ tabs: 'bad' }).tabs === 1);
check('normalizeOpacityPct clamps to 40-100 and rounds', I.normalizeOpacityPct(30) === 40 && I.normalizeOpacityPct(120) === 100 && I.normalizeOpacityPct(73.6) === 74 && I.normalizeOpacityPct('x') === 100);
check('opacity presets are 100, 90, 75 and 50', I.OPACITY_PRESETS.join(',') === '100,90,75,50');
check('normalizeBarOpacity clamps to 0.4-1 and rounds to 0.01', I.normalizeBarOpacity(0.2) === 0.4 && I.normalizeBarOpacity(0.754) === 0.75 && I.normalizeBarOpacity(1.7) === 1 && I.normalizeBarOpacity('x') === 1);

/* ---------- icons and color-blind accents ---------- */
check('iconStrokeWidth gives thin < normal < bold', I.iconStrokeWidth('thin') === 1.2 && I.iconStrokeWidth('normal') === 1.7 && I.iconStrokeWidth('bold') === 2.4);
check('iconStrokeWidth falls back to normal', I.iconStrokeWidth('huge') === 1.7);
const okabe = I.okabeIto();
check('okabeIto returns eight safe hex colors', okabe.length === 8 && okabe.includes('#0072b2') && okabe.every((hex) => /^#[0-9a-f]{6}$/.test(hex)), okabe);
check('okabeIto returns a copy', (() => {
  const a = I.okabeIto();
  a.push('#ffffff');
  return I.okabeIto().length === 8;
})());

/* ---------- contrast, including panel vs background ---------- */
check('mixHex blends two colors', I.mixHex('#000000', '#ffffff', 0.5) === '#808080' && I.mixHex('#000000', '#ffffff', 0) === '#000000' && I.mixHex('#000000', '#ffffff', 1) === '#ffffff');
check('contrastRatio black on white is 21', Math.round(I.contrastRatio('#ffffff', '#000000') * 10) / 10 === 21);
check('panelForTheme is the 7% panel mix', I.panelForTheme(day) === I.mixHex(day.background, day.text, 0.07));
const goodReport = I.panelContrastReport(day);
check('default theme passes AA and panel contrast', goodReport.passesAA && goodReport.passesAAA && goodReport.panelOk && goodReport.passesAll && goodReport.panelRatio >= 1.1 && goodReport.textRatio >= 7, goodReport);
const muddy = I.panelContrastReport({ accent: '#111213', background: '#070809', text: '#0a0b0c' });
check('dark-on-dark theme fails AA and panel contrast', muddy.passesAA === false && muddy.panelOk === false && muddy.passesAll === false, muddy);
check('panel contrast is reported for a flat theme', I.panelContrastReport({ accent: '#ffffff', background: '#808080', text: '#808080' }).panelRatio === 1);

/* ---------- defaults, reset guard helpers ---------- */
check('defaultPrefs are clean', (() => {
  const p = I.defaultPrefs();
  return p.fontFamily === 'system' && p.density === 'comfortable' && p.hitTargets === false && p.boldHints === false && p.barOpacity === 1 && p.iconStroke === 'normal' && p.themeSchedule.enabled === false && p.themeSchedule.dayStart === '07:00' && p.themeSchedule.nightStart === '19:00' && p.pinnedUi.length === 0;
})());
check('defaultPrefs are fresh objects', (() => {
  const a = I.defaultPrefs();
  a.sectionScales.tabs = 1.4;
  a.pinnedUi.push('x');
  a.themeSchedule.dayTheme.accent = '#000000';
  const b = I.defaultPrefs();
  return b.sectionScales.tabs === 1 && b.pinnedUi.length === 0 && b.themeSchedule.dayTheme.accent === '#e8ecf1';
})());
check('normalizePrefs sanitizes junk input', (() => {
  const p = I.normalizePrefs({ density: 'big', fontFamily: 'comic', iconStroke: 'fat', hitTargets: 'yes', barOpacity: 9, themeSchedule: { enabled: 'yes', dayStart: '25:00', nightStart: '7:30', dayTheme: { accent: 'red' } }, sectionScales: { tabs: 5 }, pinnedUi: 'x', themeScheduleLast: 'noon' });
  return p.density === 'comfortable' && p.fontFamily === 'system' && p.iconStroke === 'normal' && p.hitTargets === false && p.barOpacity === 1 && p.themeSchedule.enabled === false && p.themeSchedule.dayStart === '07:00' && p.themeSchedule.nightStart === '07:30' && p.themeSchedule.dayTheme.accent === '#e8ecf1' && p.sectionScales.tabs === 1.5 && Array.isArray(p.pinnedUi) && p.pinnedUi.length === 0 && p.themeScheduleLast === '';
})());
check('normalizePrefs keeps valid custom values', (() => {
  const p = I.normalizePrefs({ fontFamily: 'serif', density: 'spacious', hitTargets: true, boldHints: true, barOpacity: 0.6, iconStroke: 'bold', sectionScales: { tabs: 1.1, notes: 0.9, settings: 1.2 }, pinnedUi: ['Drawn icons', 'drawn  icons', ''], themeScheduleLast: 'night', themeSchedule: { enabled: true, dayStart: '06:30', nightStart: '21:15', dayTheme: { accent: '#123456', background: '#111111', text: '#eeeeee' }, nightTheme: { accent: '#654321', background: '#222222', text: '#dddddd' } } });
  return p.fontFamily === 'serif' && p.density === 'spacious' && p.hitTargets && p.boldHints && p.barOpacity === 0.6 && p.iconStroke === 'bold' && p.sectionScales.tabs === 1.1 && p.sectionScales.notes === 0.9 && p.sectionScales.settings === 1.2 && p.pinnedUi.length === 1 && p.pinnedUi[0] === 'drawn icons' && p.themeScheduleLast === 'night' && p.themeSchedule.enabled && p.themeSchedule.dayStart === '06:30' && p.themeSchedule.nightStart === '21:15' && p.themeSchedule.dayTheme.accent === '#123456' && p.themeSchedule.nightTheme.text === '#dddddd';
})());
check('prefsDirty ignores themeScheduleLast', I.prefsDirty(null) === false && I.prefsDirty({ themeScheduleLast: 'day' }) === false && I.prefsDirty({ density: 'compact' }) === true && I.prefsDirty({ pinnedUi: ['drawn icons'] }) === true);
check('uiChangedCount reports zero for defaults', I.uiChangedCount({ scale: 1, opacity: 1, motion: true, followSystemMotion: true, hideAnim: 'suck', startFullscreen: false, highContrast: false, drawnIcons: true }, null, null) === 0);
check('uiChangedCount counts changed UI fields and prefs', I.uiChangedCount({ scale: 1.2, opacity: 0.8, motion: false, followSystemMotion: false, hideAnim: 'fade', startFullscreen: true, highContrast: true, drawnIcons: false }, null, null) === 8 && I.uiChangedCount({ scale: 1, opacity: 1, motion: true, followSystemMotion: true, hideAnim: 'suck', startFullscreen: false, highContrast: false, drawnIcons: true }, { boldHints: true }, null) === 1);
check('uiChangedCount treats missing keys as defaults', I.uiChangedCount({}, null, null) === 0 && I.uiChangedCount({ customUnknown: 5 }, null, null) === 0);
check('uiHasChanges is false only when nothing differs', I.uiHasChanges({ scale: 1, opacity: 1, motion: true, followSystemMotion: true, hideAnim: 'suck', startFullscreen: false, highContrast: false, drawnIcons: true }, I.defaultPrefs(), null) === false);
check('uiHasChanges detects a moved slider', I.uiHasChanges({ scale: 1.05, opacity: 1, motion: true, followSystemMotion: true, hideAnim: 'suck', startFullscreen: false, highContrast: false, drawnIcons: true }, I.defaultPrefs(), null) === true);

/* ---------- slider defaults and pin keys ---------- */
check('sliderDefault reads only known ids', I.sliderDefault('fontScale', { fontScale: 100 }) === 100 && I.sliderDefault('uiOpacity', { uiOpacity: 100 }) === 100 && I.sliderDefault('nope', { fontScale: 100 }) === null && I.sliderDefault('x', { x: 'bad' }) === null);
check('pinnedKey normalizes spaces and case', I.pinnedKey('  Animate   the BAR ') === 'animate the bar' && I.pinnedKey('\nDrawn\t icons ') === 'drawn icons' && I.pinnedKey('') === '' && I.pinnedKey(null) === '');
check('pinnedKey caps long text', I.pinnedKey('a'.repeat(200)).length === 80);

/* ---------- dropped backup parsing ---------- */
const goodBackup = JSON.stringify({ format: 'overlay-backup', version: 1, savedAt: '2026-12-21T10:00:00.000Z', state: { notes: [{ id: 'n1', title: 'Hi', blocks: [{ id: 'b1', type: 'text', text: 'x', htmlOk: true }] }], timers: [], settings: { theme: { accent: '#ffffff' } } }, media: { img1: 'data:image/png;base64,AAAA' } });
const parsedGood = I.parseDroppedBackup(goodBackup);
check('parseDroppedBackup accepts an overlay backup envelope', parsedGood.ok && parsedGood.state && parsedGood.state.notes.length === 1 && parsedGood.media && parsedGood.media.img1.startsWith('data:image/'), parsedGood);
check('parseDroppedBackup clears imported HTML flags', parsedGood.ok && parsedGood.state.notes[0].blocks[0].htmlOk === false);
const rawState = I.parseDroppedBackup(JSON.stringify({ notes: [], reminders: [] }));
check('parseDroppedBackup accepts a raw state object', rawState.ok && Array.isArray(rawState.state.reminders) && rawState.media === null);
const settingsOnly = I.parseDroppedBackup(JSON.stringify({ format: 'overlay-settings', version: 1, settings: { theme: {} } }));
check('parseDroppedBackup rejects a settings-only file with a hint', settingsOnly.ok === false && /settings-only/i.test(settingsOnly.error), settingsOnly);
check('parseDroppedBackup rejects junk', (() => {
  const a = I.parseDroppedBackup('');
  const b = I.parseDroppedBackup('not json');
  const c = I.parseDroppedBackup('[1,2,3]');
  const d = I.parseDroppedBackup('{"hello":"world"}');
  return !a.ok && !b.ok && !c.ok && !d.ok;
})());
check('parseDroppedBackup rejects oversized text', I.parseDroppedBackup('{"notes":[]}' + ' '.repeat(I.MAX_DROPPED_BYTES)).ok === false);

/* ---------- window snap rectangles ---------- */
check('snapRect lists six zones', I.SNAP_ZONES.join(',') === 'left,right,top-left,top-right,bottom-left,bottom-right');
check('snapRect left and right halves', (() => {
  const area = { x: 0, y: 0, width: 1920, height: 1040 };
  const l = I.snapRect(area, 'left');
  const r = I.snapRect(area, 'right');
  return l.x === 0 && l.y === 0 && l.width === 960 && l.height === 1040 && r.x === 960 && r.width === 960 && r.height === 1040;
})());
check('snapRect handles odd widths without gaps', (() => {
  const area = { x: 100, y: 50, width: 1001, height: 801 };
  const l = I.snapRect(area, 'left');
  const r = I.snapRect(area, 'right');
  return l.x === 100 && l.width === 500 && r.x === 600 && r.width === 501 && l.width + r.width === area.width;
})());
check('snapRect corners use quadrants', (() => {
  const area = { x: 0, y: 0, width: 1000, height: 800 };
  const tl = I.snapRect(area, 'top-left');
  const tr = I.snapRect(area, 'top-right');
  const bl = I.snapRect(area, 'bottom-left');
  const br = I.snapRect(area, 'bottom-right');
  return tl.x === 0 && tl.y === 0 && tl.width === 500 && tl.height === 400 && tr.x === 500 && tr.y === 0 && bl.x === 0 && bl.y === 400 && br.x === 500 && br.y === 400 && br.width === 500 && br.height === 400;
})());
check('snapRect rejects bad zones and areas', I.snapRect({ x: 0, y: 0, width: 1000, height: 800 }, 'center') === null && I.snapRect(null, 'left') === null && I.snapRect({ x: 0, y: 0, width: 0, height: 800 }, 'left') === null);

const failed = results.filter((r) => !r.ok);
failed.forEach((r) => console.log('FAIL: ' + r.name + (r.detail === undefined ? '' : ' ' + JSON.stringify(r.detail))));
if (failed.length) {
  console.log('ROUND 2.23 IDEAS UI TESTS: ' + (results.length - failed.length) + '/' + results.length + ' passed');
  process.exit(1);
}
console.log('OK: ' + results.length + ' checks passed (ui).');
