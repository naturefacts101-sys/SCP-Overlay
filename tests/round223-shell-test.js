'use strict';

/* Overlay 2.23 shell/settings checks. Run: node tests/round223-shell-test.js */

const fs = require('fs');
const vm = require('vm');
const crypto = require('crypto');
const Shared = require('../app/shared.js');

const results = [];
const check = (name, cond, detail) => results.push({ name, ok: Boolean(cond), detail: cond ? undefined : detail });

const ctx = {
  window: {},
  crypto,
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
ctx.window.crypto = crypto;
vm.createContext(ctx);
['app/shared.js', 'app/tools.js', 'app/tools-check.js', 'app/overhaul-core.js'].forEach((file) => {
  vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, { filename: file });
});
const S = ctx.window.OverlayShared;
const OH = ctx.window.OverlayOverhaul;

/* ---------- Helpers exist ---------- */
check(
  'OH shell helpers exist',
  ['dndUntil', 'dndLeft', 'dndLabel', 'normalizeMyThemes', 'addMyTheme', 'removeMyTheme', 'normalizeSkipVersion', 'shouldSkipUpdate', 'focusAutoDecision', 'barPresetLayout', 'pomodoroTimerPlan', 'gradeTargetNeed', 'replaceToneInList'].every((key) => typeof OH[key] === 'function') && OH.MY_THEME_MAX === 8,
  Object.keys(OH).filter((key) => /MyTheme|dnd|Skip|focusAuto|barPreset|pomodoroTimer|gradeTarget|replaceTone/.test(key))
);

/* ---------- Timed Do Not Disturb ---------- */
const now = 2000000;
const until = OH.dndUntil(now, 30);
check('dndUntil adds 30 minutes', until === now + 30 * 60000, until);
check('dndLeft at 29 min is 1 min', OH.dndLeft(until, now + 29 * 60000) === 60000, OH.dndLeft(until, now + 29 * 60000));
check('dndLabel at 29 min', OH.dndLabel(until, now + 29 * 60000) === 'DND ends in 1 min', OH.dndLabel(until, now + 29 * 60000));
check('dndLeft after the end is 0', OH.dndLeft(until, now + 31 * 60000) === 0, OH.dndLeft(until, now + 31 * 60000));
check('dndLabel at the end is blank (auto-off)', OH.dndLabel(until, now + 30 * 60000) === '', OH.dndLabel(until, now + 30 * 60000));
check('dndLabel for 1 hour starts at 60 min', OH.dndLabel(OH.dndUntil(now, 60), now) === 'DND ends in 60 min', OH.dndLabel(OH.dndUntil(now, 60), now));
check('dndUntil clamps minutes 1..720', OH.dndUntil(now, 0) === now + 60000 && OH.dndUntil(now, 99999) === now + 720 * 60000, [OH.dndUntil(now, 0), OH.dndUntil(now, 99999)]);
check('dndLeft with no timer is 0', OH.dndLeft(0, now) === 0 && OH.dndLeft('', now) === 0 && OH.dndLabel(0, now) === '', [OH.dndLeft(0, now), OH.dndLabel(0, now)]);

/* ---------- My themes ---------- */
const lab = { accent: '#7FDFAE', background: '#05100B', text: '#DCEFE4' };
let themes = OH.addMyTheme([], lab, 'Lab');
check('addMyTheme saves Lab', themes.length === 1 && themes[0].name === 'Lab' && themes[0].accent === '#7fdfae' && themes[0].text === '#dcefe4', themes);
for (let i = 0; i < 10; i += 1) themes = OH.addMyTheme(themes, { accent: '#e8ecf1', background: '#070809', text: '#e3e6ea' }, `T${i}`);
check('11 saves keep newest 8 and drop oldest', themes.length === 8 && themes[0].name === 'T2' && themes[7].name === 'T9' && !themes.some((t) => t.name === 'Lab' || t.name === 'T0'), themes.map((t) => t.name));
const applied = { accent: themes[0].accent, background: themes[0].background, text: themes[0].text };
check('apply theme sets 3 colors', applied.accent === '#e8ecf1' && applied.background === '#070809' && applied.text === '#e3e6ea', applied);
check('bad hex colors are rejected', OH.addMyTheme(themes, { accent: 'red', background: '#070809', text: '#fff' }, 'Bad').length === 8);
themes = OH.addMyTheme(themes, lab, 'Lab2');
const lab2 = themes[themes.length - 1];
const afterRemove = OH.removeMyTheme(themes, lab2.id);
check('removeMyTheme removes one theme', afterRemove.length === 7 && !afterRemove.some((t) => t.id === lab2.id), afterRemove.length);
check('normalizeMyThemes drops junk and caps at 8', OH.normalizeMyThemes([null, { accent: '#abc' }].concat(Array.from({ length: 10 }, (_, i) => ({ id: `t${i}`, name: `N${i}`, accent: '#111111', background: '#222222', text: '#333333' })))).length === 8);
check('my themes get unique ids', afterRemove[0].id !== afterRemove[1].id, afterRemove.map((t) => t.id));
check('default theme name is Theme N', OH.addMyTheme([], lab, '')[0].name === 'Theme 1', OH.addMyTheme([], lab, '')[0].name);

/* ---------- Skip this version ---------- */
check(
  'normalizeSkipVersion strips v and rejects junk',
  [OH.normalizeSkipVersion('v2.22.0'), OH.normalizeSkipVersion('2.23.0-beta.1'), OH.normalizeSkipVersion('hello'), OH.normalizeSkipVersion('')].join('|') === '2.22.0|2.23.0-beta.1||',
  OH.normalizeSkipVersion('v2.22.0')
);
check('skip hides the notice for the same version only', OH.shouldSkipUpdate({ state: 'available', latest: '2.22.0' }, '2.22.0') === true && OH.shouldSkipUpdate({ state: 'available', latest: '2.23.0' }, '2.22.0') === false);
check('skip covers downloaded and not latest/idle', OH.shouldSkipUpdate({ state: 'downloaded', latest: '2.22.0' }, '2.22.0') === true && OH.shouldSkipUpdate({ state: 'latest', latest: '2.22.0' }, '2.22.0') === false && OH.shouldSkipUpdate({ state: 'idle', latest: '2.22.0' }, '2.22.0') === false);
check('nothing is skipped without a stored version', OH.shouldSkipUpdate({ state: 'available', latest: '2.22.0' }, '') === false && OH.shouldSkipUpdate({ state: 'available', latest: '' }, '2.22.0') === false);

/* ---------- Focus: act at once in fullscreen apps ---------- */
check('focus profile default acts in fullscreen', S.defaultFocusProfile().fullscreenAct === true);
check('normalizeFocusProfile keeps false', S.normalizeFocusProfile({ action: 'dim', fullscreenAct: false }).fullscreenAct === false);
check('normalizeFocusProfile defaults true for old saves', S.normalizeFocusProfile({ action: 'dim' }).fullscreenAct === true);
const dec = OH.focusAutoDecision;
check('fullscreen other acts at once even with pointer inside', dec({ action: 'dim', fullscreenOther: true, fullscreenAct: true, pointerInside: true }) === 'act');
check('desktop pointer inside waits', dec({ action: 'dim', fullscreenOther: false, fullscreenAct: true, pointerInside: true }) === 'wait');
check('desktop pointer outside waits for the delay', dec({ action: 'dim', fullscreenOther: false, fullscreenAct: true, pointerInside: false }) === 'delay');
check('fullscreen option off uses the pointer rule', dec({ action: 'hide', fullscreenOther: true, fullscreenAct: false, pointerInside: true }) === 'wait' && dec({ action: 'hide', fullscreenOther: true, fullscreenAct: false, pointerInside: false }) === 'delay');
check('focus action off stays off', dec({ action: 'off', fullscreenOther: true, fullscreenAct: true, pointerInside: false }) === 'off');
check('paused holds the action', dec({ action: 'dim', paused: true, fullscreenOther: true, pointerInside: false }) === 'wait');

/* ---------- Bar presets store detached windows ---------- */
const ids = ['timer', 'alarm', 'stopwatch', 'reminders', 'calc', 'check', 'savedcheck'];
const preset = { id: 'p1', name: 'Study', modules: ['timer', 'calc'], detached: { reminders: { action: 'dim', opacity: 0.8, x: 10, y: 20 } } };
const norm = S.normalizeBar({ modules: ids.slice(), detached: {}, presets: [preset] }, ids);
check('normalizeBar preset keeps detached', norm.presets.length === 1 && norm.presets[0].modules.join(',') === 'timer,calc' && norm.presets[0].detached.reminders.action === 'dim' && norm.presets[0].detached.reminders.opacity === 0.8, norm.presets[0]);
const layout = OH.barPresetLayout({}, norm.presets[0], ids);
check('barPresetLayout opens detached and sets modules', layout.modules.join(',') === 'timer,calc' && layout.detached.reminders.action === 'dim' && layout.open.join(',') === 'reminders' && layout.close.length === 0 && layout.update.length === 0, layout);
const prevDetached = { alarm: { action: 'off', opacity: 1, x: null, y: null, w: null, h: null, delayMs: 2000, dimMode: 'to', dimTo: 0.3, dimBy: 0.5 } };
const layout2 = OH.barPresetLayout(prevDetached, norm.presets[0], ids);
check('barPresetLayout closes old detached windows', layout2.close.join(',') === 'alarm' && layout2.open.join(',') === 'reminders', { close: layout2.close, open: layout2.open });
const layout3 = OH.barPresetLayout({ reminders: { action: 'off' } }, norm.presets[0], ids);
check('barPresetLayout updates the same detached window', layout3.update.join(',') === 'reminders' && layout3.open.length === 0 && layout3.close.length === 0, layout3);
const badPreset = S.normalizeBar({ modules: ids, presets: [{ id: 'p2', name: 'Bad', modules: ['timer', 'nope'], detached: JSON.parse('{"__proto__":{"x":1},"nope":{"opacity":2},"alarm":{"action":"dim"}}') }] }, ids);
check('bar preset detached filters unsafe ids', Boolean(badPreset.presets[0].detached.alarm) && badPreset.presets[0].detached.alarm.action === 'dim' && Object.keys(badPreset.presets[0].detached).length === 1 && badPreset.presets[0].modules.join(',') === 'timer', badPreset.presets[0]);
check('legacy presets get an empty detached map', S.normalizeBar({ presets: [{ id: 'old', name: 'Old', modules: ['timer'] }] }, ids).presets[0].detached && Object.keys(S.normalizeBar({ presets: [{ id: 'old', name: 'Old', modules: ['timer'] }] }, ids).presets[0].detached).length === 0);

/* ---------- Pomodoro plan -> timers ---------- */
const plan = OH.pomodoroTimerPlan({ start: '09:00', focus: 25, brk: 5, cycles: 4 });
check('pomodoro plan makes 4 focus timers', plan.length === 4 && plan[0].duration === 1500000 && plan[0].note === 'Focus 1/4' && plan[3].note === 'Focus 4/4' && plan.every((t) => t.duration === 1500000), plan);
check('pomodoro plan keeps breaks out of the timers', plan.every((t) => /^Focus /.test(t.note)) && plan.length === 4, plan.map((t) => t.note));
const plan2 = OH.pomodoroTimerPlan({ focus: 50, brk: 10, cycles: 2 });
check('pomodoro plan follows custom focus minutes', plan2.length === 2 && plan2[0].duration === 3000000 && plan2[1].note === 'Focus 2/2', plan2);

/* ---------- Weighted grade: what do I need on the final? ---------- */
const doneRow = { score: 80, weight: 50 };
const finalRow = { score: 0, weight: 50 };
const g1 = OH.gradeTargetNeed([doneRow, finalRow], 85);
check('target 85 needs 90 on the final', g1.ok && g1.possible && g1.need === 90 && g1.label === 'Need 90 on the final to reach 85%.', g1);
const g2 = OH.gradeTargetNeed([doneRow, finalRow], 95);
check('target 95 needs 110 and is not possible', g2.ok && !g2.possible && g2.need === 110 && /Not possible/.test(g2.label) && /max is 100/.test(g2.label), g2);
const g3 = OH.gradeTargetNeed([doneRow, finalRow], 40);
check('low target needs 0 on the final', g3.ok && g3.possible && g3.need === 0 && /0 on the final still works/.test(g3.label), g3);
const g4 = OH.gradeTargetNeed([doneRow], 85);
check('target needs at least two rows', !g4.ok && /two rows/.test(g4.error), g4);
const g5 = OH.gradeTargetNeed([doneRow, finalRow], 150);
check('target rejects a value over 100', !g5.ok && /0 to 100/.test(g5.error), g5);
const g6 = OH.gradeTargetNeed([{ score: 72, weight: 30 }, { score: 88, weight: 40 }, { score: 0, weight: 20 }], 90);
check('target treats the last row as the final and uses real weights', g6.ok && Math.abs(g6.need - 121) < 0.05 && !g6.possible && g6.finalWeight === 20 && g6.totalWeight === 90, g6);
const g7 = OH.gradeTargetNeed([doneRow, finalRow], 85.5);
check('target allows a decimal target', g7.ok && g7.possible && g7.need === 91, g7);

/* ---------- Tones: edit a saved tone in place ---------- */
const tones = [
  { id: 'c1', name: 'Beep', notes: ['C5', 'E5', 'G5', 'C6'], speed: 0.32, wave: 'square' },
  { id: 'c2', name: 'Ping', notes: ['E5'], speed: 0.2, wave: 'sine' },
];
const edited = OH.replaceToneInList(tones, 'c1', { name: 'Beep 2', notes: ['C5', 'rest'], speed: 0.5, wave: 'triangle' });
check('replaceToneInList updates in place and keeps the count', edited.length === 2 && edited[0].id === 'c1' && edited[0].name === 'Beep 2' && edited[0].notes.join(',') === 'C5,rest' && edited[0].speed === 0.5 && edited[0].wave === 'triangle' && edited[1].name === 'Ping', edited);
const kept = OH.replaceToneInList(tones, 'c1', { name: 'Beep', notes: ['C5', 'E5', 'G5', 'C6'], speed: 0.32, wave: 'square' });
check('editing a tone keeps its draft values', kept[0].name === 'Beep' && kept[0].wave === 'square' && kept.length === 2, kept[0]);
const badTone = OH.replaceToneInList(tones, 'c1', { name: 'X', notes: ['bad', 5, 'E5', 'rest'], speed: 99, wave: 'evil' });
check('replaceToneInList sanitizes notes, speed and wave', badTone[0].notes.join(',') === 'rest,20,E5,rest' && badTone[0].speed === 1 && badTone[0].wave === 'square' && badTone.length === 2, badTone[0]);
check('replaceToneInList ignores an unknown id', OH.replaceToneInList(tones, 'nope', { name: 'X' }).length === 2);

/* ---------- Existing helpers stay intact ---------- */
check('normalizeUpdateInfo still cleans payloads', OH.normalizeUpdateInfo({ state: 'available', latest: '2.23.0', current: '2.22.0' }, '2.22.0').latest === '2.23.0');
check('normalizeFocusProfile keeps the old fields', (() => {
  const p = S.normalizeFocusProfile({ action: 'dim', delayMs: 1500, dimMode: 'by', dimTo: 0.3, dimBy: 0.4, dimRestore: false });
  return p.action === 'dim' && p.delayMs === 1500 && p.dimMode === 'by' && p.dimTo === 0.3 && p.dimBy === 0.4 && p.dimRestore === false && p.fullscreenAct === true;
})());
check('normalizeTimer still clamps', S.normalizeTimer({ duration: 1, endsAt: Date.now() + 1e12, running: true }).duration === 1000);

const failed = results.filter((r) => !r.ok);
failed.forEach((r) => console.log('FAIL: ' + r.name + (r.detail === undefined ? '' : ' ' + JSON.stringify(r.detail))));
console.log(`ROUND 2.23 SHELL TESTS: ${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
