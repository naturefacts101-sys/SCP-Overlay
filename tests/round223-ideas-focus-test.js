'use strict';

/* 2.23 Good/Great ideas: Focus checks. Run: node tests/round223-ideas-focus-test.js */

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
['app/ideas-kit.js', 'app/ideas-focus.js'].forEach((file) => {
  vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, { filename: file });
});
const F = ctx.window.OverlayIdeasFocus;

const at = (h, m) => new Date(2026, 11, 21, h, m, 0, 0);
const MIN = 60000;

/* ---------- exported helpers ---------- */
const expected = [
  'parseHM', 'fmtHM', 'inTimeWindow', 'quietActive', 'isChecklistTab', 'timerLeftMs', 'timerAboutToFinish',
  'anyTimerRunning', 'graceActive', 'fadePlan', 'previewOpacity', 'defaultProfile', 'copyProfile', 'resetProfile',
  'pauseUntil', 'timedPauseLeft', 'fmtCountdown', 'actionLabel', 'chipInfo', 'pauseState', 'pauseSummary',
  'firstToastText', 'shouldShowFirstToast', 'hasDragPayload', 'shouldPauseForBarPanel', 'shouldPauseForBarTimer',
  'validHotkey', 'normalizePrefs',
];
check('all pure helpers are exported', Boolean(F) && expected.every((key) => typeof F[key] === 'function'));

/* ---------- 1. Time window helpers ---------- */
check('parseHM reads HH:MM', F.parseHM('09:00') === 540 && F.parseHM('9:05') === 545 && F.parseHM('23:59') === 1439 && F.parseHM('00:00') === 0);
check('parseHM rejects bad times', F.parseHM('24:00') === null && F.parseHM('12:60') === null && F.parseHM('noon') === null && F.parseHM('') === null && F.parseHM(null) === null && F.parseHM('123:00') === null);
check('fmtHM pads and wraps', F.fmtHM(540) === '09:00' && F.fmtHM(0) === '00:00' && F.fmtHM(1440) === '00:00' && F.fmtHM(1439) === '23:59' && F.fmtHM(-30) === '23:30');
check('day window includes start and excludes end', F.inTimeWindow(at(9, 0), '09:00', '17:00') === true && F.inTimeWindow(at(16, 59), '09:00', '17:00') === true && F.inTimeWindow(at(17, 0), '09:00', '17:00') === false && F.inTimeWindow(at(8, 59), '09:00', '17:00') === false);
check('overnight window crosses midnight', F.inTimeWindow(at(23, 0), '22:00', '07:00') === true && F.inTimeWindow(at(6, 59), '22:00', '07:00') === true && F.inTimeWindow(at(7, 0), '22:00', '07:00') === false && F.inTimeWindow(at(12, 0), '22:00', '07:00') === false);
check('equal start and end means all day', F.inTimeWindow(at(3, 0), '09:00', '09:00') === true);
check('bad window times do not pause', F.inTimeWindow(at(10, 0), 'xx', '17:00') === true && F.inTimeWindow('not a date', '09:00', '17:00') === true);
check('inTimeWindow accepts a Date', F.inTimeWindow(at(10, 30), '09:00', '17:00') === true);

/* ---------- 2. Quiet hours ---------- */
check('quietActive needs an enabled quiet block', F.quietActive({ enabled: false, start: '22:00', end: '07:00' }, at(23, 0)) === false && F.quietActive(null, at(23, 0)) === false);
check('quietActive follows the quiet window', F.quietActive({ enabled: true, start: '22:00', end: '07:00' }, at(23, 0)) === true && F.quietActive({ enabled: true, start: '22:00', end: '07:00' }, at(12, 0)) === false);
check('quietActive ignores bad times', F.quietActive({ enabled: true, start: 'bad', end: '07:00' }, at(23, 0)) === false);

/* ---------- 3. Checklist tab ---------- */
check('isChecklistTab only matches check', F.isChecklistTab('check') === true && F.isChecklistTab('savedcheck') === false && F.isChecklistTab('notes') === false && F.isChecklistTab(undefined) === false);

/* ---------- 4. Timers ---------- */
check('timerLeftMs reads running and paused timers', F.timerLeftMs({ running: true, endsAt: 1000 + 5 * MIN }, 1000) === 5 * MIN && F.timerLeftMs({ running: false, remaining: MIN }, 1000) === MIN && F.timerLeftMs({ running: true, endsAt: 500 }, 1000) === 0 && F.timerLeftMs(null, 1000) === 0);
check('a running timer about to finish is caught', F.timerAboutToFinish([{ running: true, endsAt: 10000 + 10000 }], 10000, 15000) === true);
check('a timer with more time left is not caught', F.timerAboutToFinish([{ running: true, endsAt: 10000 + 20000 }], 10000, 15000) === false);
check('a paused timer is never about to finish', F.timerAboutToFinish([{ running: false, remaining: 5000 }], 10000, 15000) === false);
check('lead 0 turns the timer rule off', F.timerAboutToFinish([{ running: true, endsAt: 11000 }], 10000, 0) === false);
check('finish timer rule checks every timer', F.timerAboutToFinish([{ running: false, remaining: 1000 }, { running: true, endsAt: 10000 + 14000 }], 10000, 15000) === true && F.timerAboutToFinish([], 10000, 15000) === false);
check('anyTimerRunning sees running timers only', F.anyTimerRunning([{ running: false }, { running: true }]) === true && F.anyTimerRunning([{ running: false }]) === false && F.anyTimerRunning([]) === false && F.anyTimerRunning(null) === false);

/* ---------- 5. Key press grace ---------- */
check('graceActive is true inside the grace window', F.graceActive(1000, 2500, 3000) === true);
check('graceActive ends at the limit', F.graceActive(1000, 4000, 3000) === false && F.graceActive(1000, 3999, 3000) === true);
check('graceActive is off for 0 or missing keys', F.graceActive(1000, 1500, 0) === false && F.graceActive(0, 1500, 3000) === false && F.graceActive(5000, 4000, 3000) === false);

/* ---------- 6. Opacity fade and preview ---------- */
{
  const plan = F.fadePlan(0.24, 1, 200, 10);
  const back = F.fadePlan(1, 0.24, 200, 10);
  check('fadePlan covers 200 ms in 20 steps', plan.length === 21 && plan[0] === 0.24 && plan[20] === 1);
  check('fadePlan is linear and monotonic', plan.every((v, i) => i === 0 || v >= plan[i - 1]) && Math.abs(plan[10] - 0.62) < 0.001);
  check('fadePlan works downward', back.length === 21 && back[0] === 1 && back[20] === 0.24 && back.every((v, i) => i === 0 || v <= back[i - 1]));
  check('fadePlan handles no time and clamps values', F.fadePlan(0.24, 1, 0).length === 1 && F.fadePlan(0.24, 1, 0)[0] === 1 && F.fadePlan(5, -2, 100, 25).every((v) => v >= 0 && v <= 1) && F.fadePlan(0, 1, 100, 25).length === 5);
}
check('previewOpacity matches Dim to and Dim by', F.previewOpacity(0.24, 'to', 1) === 0.24 && F.previewOpacity(0.6, 'by', 1) === 0.4);
check('previewOpacity clamps to safe limits', F.previewOpacity(0.01, 'to', 1) === 0.05 && F.previewOpacity(1.5, 'to', 1) === 1 && F.previewOpacity(0.95, 'by', 0.5) === 0.02 && F.previewOpacity(0.6, 'by', 1.5) === 0.4);

/* ---------- 7. Focus profiles ---------- */
{
  const a = F.defaultProfile();
  const b = F.defaultProfile();
  check('defaultProfile is the app default shape', a.action === 'off' && a.delayMs === 3000 && a.dimMode === 'to' && a.dimTo === 0.24 && a.dimBy === 0.6 && a.dimRestore === true && a.fullscreenAct === true);
  check('defaultProfile returns a fresh object', a !== b && (a.dimTo = 0.5) && b.dimTo === 0.24);
  const src = { action: 'dim', delayMs: 5000, dimMode: 'by', dimTo: 0.3, dimBy: 0.5, dimRestore: false, fullscreenAct: false };
  const copy = F.copyProfile(src);
  check('copyProfile keeps valid settings', copy.action === 'dim' && copy.delayMs === 5000 && copy.dimMode === 'by' && copy.dimTo === 0.3 && copy.dimBy === 0.5 && copy.dimRestore === false && copy.fullscreenAct === false);
  copy.dimTo = 0.9;
  check('copyProfile is a deep copy', src.dimTo === 0.3 && copy !== src);
  const fixed = F.copyProfile({ action: 'bogus', delayMs: 10, dimMode: 'x', dimTo: 9, dimBy: -1 });
  check('copyProfile fixes bad values', fixed.action === 'off' && fixed.delayMs === 500 && fixed.dimMode === 'to' && fixed.dimTo === 1 && fixed.dimBy === 0.05);
  const reset = F.resetProfile();
  check('resetProfile returns defaults', reset.action === 'off' && reset.delayMs === 3000 && reset.dimRestore === true && reset !== a);
}

/* ---------- 8. Timed pause ---------- */
check('pauseUntil adds minutes', F.pauseUntil(1000, 15) === 1000 + 15 * MIN && F.pauseUntil(1000, 30) === 1000 + 30 * MIN);
check('pauseUntil clamps minutes', F.pauseUntil(0, 0) === MIN && F.pauseUntil(0, 999) === 240 * MIN && F.pauseUntil(0, 1.4) === MIN);
check('timedPauseLeft counts down to zero', F.timedPauseLeft(61000, 1000) === 60000 && F.timedPauseLeft(61000, 61000) === 0 && F.timedPauseLeft(61000, 99000) === 0 && F.timedPauseLeft(0, 1000) === 0);
check('fmtCountdown shows m:ss', F.fmtCountdown(15 * MIN) === '15:00' && F.fmtCountdown(5000) === '0:05' && F.fmtCountdown(59000) === '0:59' && F.fmtCountdown(61000) === '1:01' && F.fmtCountdown(0) === '0:00' && F.fmtCountdown(-5) === '0:00');

/* ---------- 9. Title-bar chip ---------- */
check('actionLabel names each action', F.actionLabel('dim') === 'DIM' && F.actionLabel('click') === 'CLICK' && F.actionLabel('minimize') === 'MIN' && F.actionLabel('hide') === 'HIDDEN' && F.actionLabel('off') === 'FOCUS' && F.actionLabel('x') === 'FOCUS');
{
  const active = F.chipInfo({ active: true, action: 'dim', hotkey: 'Ctrl+Alt+O' });
  const custom = F.chipInfo({ active: true, action: 'click', hotkey: 'Ctrl+Shift+R' });
  const paused = F.chipInfo({ active: true, action: 'dim', hotkey: 'Ctrl+Alt+O', timedLeftMs: 95000 });
  const locked = F.chipInfo({ locked: true });
  const hold = F.chipInfo({ pauseWindow: true });
  const off = F.chipInfo({});
  check('chip shows DIM with the restore key', active.show === true && active.mode === 'active' && active.text === 'DIM · Ctrl+Alt+O' && active.title.includes('Ctrl+Alt+O'));
  check('chip uses the custom restore key and action', custom.text === 'CLICK · Ctrl+Shift+R');
  check('timed pause wins over the active chip', paused.mode === 'paused' && paused.text === 'PAUSED 1:35' && paused.show === true);
  check('chip shows LOCKED and HOLD states', locked.text === 'LOCKED' && locked.mode === 'hold' && hold.text === 'HOLD' && hold.mode === 'hold');
  check('chip is hidden when idle', off.show === false && off.text === '' && off.mode === 'off');
}

/* ---------- 10. Pause reason aggregation ---------- */
{
  const empty = F.pauseState({});
  const one = F.pauseState({ outsideWindow: true });
  const two = F.pauseState({ mouse: true, quiet: true });
  const all = F.pauseState({ timed: true, locked: true, barTimer: true, barPanel: true, mouse: true, drag: true, grace: true, checklist: true, timerSoon: true, quiet: true, outsideWindow: true });
  check('no inputs means not paused', empty.paused === false && empty.reasons.length === 0);
  check('one input gives one reason', one.paused === true && one.reasons.join(',') === 'window');
  check('reasons keep a fixed order', two.reasons.join(',') === 'quiet,mouse');
  check('all inputs map to every reason key', all.reasons.join(',') === 'window,quiet,timer,checklist,grace,drag,mouse,barpanel,bartimer,locked,timed');
  check('pauseState ignores junk input', F.pauseState(null).paused === false && F.pauseState('x').paused === false);
}
check('pauseSummary turns reasons into words', F.pauseSummary(['quiet', 'mouse']) === 'quiet hours, mouse button held' && F.pauseSummary(['window']) === 'outside the time window' && F.pauseSummary(['nope']) === '' && F.pauseSummary(null) === '');

/* ---------- 11. First auto action toast ---------- */
check('firstToastText names the action and key', F.firstToastText('dim', 'Ctrl+Alt+O').includes('dim itself') && F.firstToastText('dim', 'Ctrl+Alt+O').includes('Ctrl+Alt+O'));
check('firstToastText covers every action and a fallback', F.firstToastText('click', 'K').includes('stop taking clicks') && F.firstToastText('minimize', 'K').includes('minimize') && F.firstToastText('hide', 'K').includes('hide') && F.firstToastText('?', 'K').includes('change'));
check('shouldShowFirstToast only fires once per install', F.shouldShowFirstToast({ firstToast: true, firstToastShown: false }, { active: true, action: 'dim' }) === true && F.shouldShowFirstToast({ firstToast: true, firstToastShown: true }, { active: true, action: 'dim' }) === false && F.shouldShowFirstToast({ firstToast: false, firstToastShown: false }, { active: true, action: 'dim' }) === false);
check('shouldShowFirstToast needs a real active action', F.shouldShowFirstToast({}, { active: false, action: 'dim' }) === false && F.shouldShowFirstToast({}, { active: true, action: 'off' }) === false && F.shouldShowFirstToast({}, null) === false);

/* ---------- 12. Drag, bar rules, hotkeys ---------- */
check('hasDragPayload looks for Files', F.hasDragPayload(['Files']) === true && F.hasDragPayload(['text/plain', 'Files']) === true && F.hasDragPayload(['text/plain']) === false && F.hasDragPayload(null) === false);
check('hasDragPayload accepts array-like lists', F.hasDragPayload({ 0: 'text/plain', 1: 'Files', length: 2 }) === true && F.hasDragPayload({ 0: 'text/plain', length: 1 }) === false && F.hasDragPayload('Files') === true);
check('shouldPauseForBarPanel holds only on an open bar panel', F.shouldPauseForBarPanel({ barPanelFull: true }, 'open') === true && F.shouldPauseForBarPanel({ barPanelFull: true }, 'bar') === false && F.shouldPauseForBarPanel({ barPanelFull: false }, 'open') === false);
check('shouldPauseForBarTimer holds in the bar while a timer runs', F.shouldPauseForBarTimer({ barTimerFull: true }, true, [{ running: true }]) === true && F.shouldPauseForBarTimer({ barTimerFull: true }, true, [{ running: false }]) === false && F.shouldPauseForBarTimer({ barTimerFull: true }, false, [{ running: true }]) === false && F.shouldPauseForBarTimer({ barTimerFull: false }, true, [{ running: true }]) === false);
check('validHotkey accepts Electron accelerators', F.validHotkey('Control+Alt+P') === true && F.validHotkey('Ctrl+Shift+F5') === true && F.validHotkey('Alt+Shift+P') === true && F.validHotkey('') === true && F.validHotkey(null) === true);
check('validHotkey rejects spaces and junk', F.validHotkey('bad key') === false && F.validHotkey('a;b') === false && F.validHotkey('x'.repeat(41)) === false && F.validHotkey('a+b') === true);

/* ---------- 13. Preferences ---------- */
{
  const d = F.normalizePrefs(null);
  check('normalizePrefs has safe defaults', d.windowOn === false && d.windowStart === '09:00' && d.windowEnd === '17:00' && d.quietPause === true && d.timerPause === true && d.timerLeadSec === 15 && d.checklistPause === true && d.graceSec === 3 && d.mouseHold === true && d.dragHold === true && d.barPanelFull === true && d.barTimerFull === true && d.dimChip === true && d.previewDim === true && d.firstToast === true && d.firstToastShown === false && d.pauseHotkey === 'Control+Alt+P' && d.timedPauseMin === 15);
  const custom = F.normalizePrefs({ windowOn: true, windowStart: '7:30', windowEnd: '20:15', quietPause: false, timerPause: false, timerLeadSec: 45, checklistPause: false, graceSec: 0, mouseHold: false, dragHold: false, barPanelFull: false, barTimerFull: false, dimChip: false, previewDim: false, firstToast: false, firstToastShown: true, pauseHotkey: 'Alt+Shift+P', timedPauseMin: 30 });
  check('normalizePrefs keeps valid custom values', custom.windowOn === true && custom.windowStart === '07:30' && custom.windowEnd === '20:15' && custom.quietPause === false && custom.timerPause === false && custom.timerLeadSec === 45 && custom.checklistPause === false && custom.graceSec === 0 && custom.mouseHold === false && custom.dragHold === false && custom.barPanelFull === false && custom.barTimerFull === false && custom.dimChip === false && custom.previewDim === false && custom.firstToast === false && custom.firstToastShown === true && custom.pauseHotkey === 'Alt+Shift+P' && custom.timedPauseMin === 30);
  const bad = F.normalizePrefs({ windowStart: '25:00', windowEnd: 'nope', timerLeadSec: 1000, graceSec: 7, pauseHotkey: 'bad key', timedPauseMin: 0, windowOn: 'yes' });
  check('normalizePrefs repairs bad values', bad.windowStart === '09:00' && bad.windowEnd === '17:00' && bad.timerLeadSec === 120 && bad.graceSec === 5 && bad.pauseHotkey === 'Control+Alt+P' && bad.timedPauseMin === 1 && bad.windowOn === false);
  const low = F.normalizePrefs({ timerLeadSec: 1, timedPauseMin: 999, pauseHotkey: '  ' });
  check('normalizePrefs clamps both ends and allows an empty hotkey', low.timerLeadSec === 5 && low.timedPauseMin === 240 && low.pauseHotkey === '');
  const keep = F.normalizePrefs({ graceSec: 2 });
  check('normalizePrefs keeps an allowed grace value', keep.graceSec === 2);
}

const failed = results.filter((r) => !r.ok);
failed.forEach((r) => console.log('FAIL: ' + r.name + (r.detail === undefined ? '' : ' ' + JSON.stringify(r.detail))));
if (failed.length) {
  console.log('ROUND 2.23 IDEAS FOCUS TESTS: ' + (results.length - failed.length) + '/' + results.length + ' passed');
  process.exit(1);
}
console.log('OK: ' + results.length + ' checks passed (focus).');
