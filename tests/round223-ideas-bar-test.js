'use strict';

/* 2.23 Good ideas: Bar checks. Run: node tests/round223-ideas-bar-test.js */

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
['app/ideas-kit.js', 'app/ideas-bar.js'].forEach((file) => {
  vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, { filename: file });
});
const B = ctx.window.OverlayIdeasBar;
const OI = ctx.window.OverlayIdeasKit;
const MIN = 60000;

/* ---------- exported surface ---------- */
check('add-on exports its API', Boolean(B) && typeof B.liveChipState === 'function' && typeof B.overflowSplit === 'function' && typeof B.barIconSvg === 'function' && typeof B.snapAnchor === 'function');

/* ---------- prefs ---------- */
{
  const d = B.normalizePrefs(null);
  check('prefs defaults keep auto-close, peek and snap-drag on', d.autoClose === true && d.autoCloseSec === 15 && d.peekEdge === true && d.snapDrag === true && d.singleRow === false);
  const c = B.normalizePrefs({ singleRow: 'yes', autoClose: 'no', autoCloseSec: 2, peekEdge: 0, snapDrag: null });
  check('prefs reject a non-true single row and clamp seconds', c.singleRow === false && c.autoCloseSec === 5 && c.autoClose === true && c.peekEdge === true && c.snapDrag === true);
  check('prefs cap the idle seconds at 120', B.normalizePrefs({ autoCloseSec: 999 }).autoCloseSec === 120 && B.normalizePrefs({ autoCloseSec: 25 }).autoCloseSec === 25);
  check('prefs allow switching every toggle off', (() => { const p = B.normalizePrefs({ autoClose: false, peekEdge: false, snapDrag: false, singleRow: true }); return p.autoClose === false && p.peekEdge === false && p.snapDrag === false && p.singleRow === true; })());
}

/* ---------- number and time formats ---------- */
check('formatChipNumber keeps whole numbers and rounds decimals', B.formatChipNumber(42) === '42' && B.formatChipNumber(3.14159265) === '3.1416' && B.formatChipNumber(0) === '0' && B.formatChipNumber(-0.5) === '-0.5');
check('formatChipNumber uses short exponents for huge and tiny values', B.formatChipNumber(1e10) === '1e10' && B.formatChipNumber(0.00001) === '1e-5' && B.formatChipNumber(12345678901) === '1.2e10');
check('formatChipNumber hides junk', B.formatChipNumber(null) === '' && B.formatChipNumber(NaN) === '' && B.formatChipNumber('abc') === '');
check('clockText matches the app fmtClock shape', B.clockText(65000) === '01:05' && B.clockText(3725000) === '1:02:05' && B.clockText(0) === '00:00');
check('stopwatchClock floors to whole seconds', B.stopwatchClock(65000) === '01:05' && B.stopwatchClock(3725990) === '1:02:05' && B.stopwatchClock(-5) === '00:00');
check('formatUntil handles now, minutes, hours and days', B.formatUntil(0) === 'now' && B.formatUntil(-50) === 'now' && B.formatUntil(30000) === 'under 1m' && B.formatUntil(60000) === '1m' && B.formatUntil(120000) === '2m' && B.formatUntil(3900000) === '1h 5m' && B.formatUntil(7200000) === '2h' && B.formatUntil(90000000) === '1d 1h' && B.formatUntil(86400000) === '1d');

/* ---------- alarms ---------- */
{
  const base = new Date(2026, 11, 21, 7, 0, 0, 0); // Mon 21 Dec 2026, 07:00 local
  const now = base.getTime();
  const alarm = { id: 'a1', time: '08:00', days: [], enabled: true };
  check('next alarm finds today\'s ring', B.nextStandardAlarmMs(alarm, now) === new Date(2026, 11, 21, 8, 0, 0, 0).getTime());
  check('next alarm skips a disabled alarm', B.nextStandardAlarmMs(Object.assign({}, alarm, { enabled: false }), now) === null);
  check('next alarm rolls a passed time to tomorrow', B.nextStandardAlarmMs({ time: '06:00', days: [], enabled: true }, now) === new Date(2026, 11, 22, 6, 0, 0, 0).getTime());
  const nextDay = (base.getDay() + 1) % 7;
  check('next alarm respects weekday days', B.nextStandardAlarmMs({ time: '08:00', days: [nextDay], enabled: true }, now) === new Date(2026, 11, 22, 8, 0, 0, 0).getTime());
  check('next alarm rejects a bad time', B.nextStandardAlarmMs({ time: '25:00', days: [], enabled: true }, now) === null);
  const alarms = [alarm, { id: 'a2', time: '07:30', days: [], enabled: true }, { id: 'a3', time: '07:10', days: [], enabled: false }];
  check('nextAlarmMs picks the earliest enabled ring', B.nextAlarmMs(alarms, now) === new Date(2026, 11, 21, 7, 30, 0, 0).getTime());
  check('nextAlarmMs returns null with no enabled alarms', B.nextAlarmMs([{ time: '08:00', days: [], enabled: false }], now) === null && B.nextAlarmMs([], now) === null);
  const api = { nextOccurrence: (a, side, t) => (a.id === 'a1' ? { ms: t + 3 * 3600000 } : null) };
  check('nextAlarmMs uses the Alarm add-on nextOccurrence when loaded', B.nextAlarmMs([alarm], now, api, { extra: {}, skip: {} }) === now + 3 * 3600000);
  const sideSeen = [];
  const api2 = { nextOccurrence: (a, side, t) => { sideSeen.push(side); return { ms: t + MIN }; } };
  B.nextAlarmMs([alarm], now, api2, { extra: { a1: { once: true } }, skip: {}, pause: null });
  check('nextAlarmMs passes the side tables to the Alarm add-on', sideSeen.length === 1 && sideSeen[0].extra && sideSeen[0].extra.a1.once === true);
  check('alarmChipText shows the time until the next ring', B.alarmChipText(alarms, now) === 'Alarm · 30m' && B.alarmChipText([], now) === 'Alarm');
}

/* ---------- stopwatch ---------- */
{
  const sw = { running: true, elapsed: 0, startedAt: 1000 };
  check('stopwatchElapsed adds the live time while running', B.stopwatchElapsed(sw, 61000) === 60000);
  check('stopwatchElapsed keeps the stored time while paused', B.stopwatchElapsed({ running: false, elapsed: 45000, startedAt: 1000 }, 91000) === 45000);
  const run = B.stopwatchChipState(sw, 65000);
  check('stopwatchChipState shows the running clock', run.active && run.running && run.elapsedMs === 64000 && run.text === 'Watch · 01:04');
  const idle = B.stopwatchChipState({ running: false, elapsed: 0 }, 0);
  check('stopwatchChipState stays plain when idle', idle.active === false && idle.text === 'Watch');
  check('stopwatchChipText shows a paused run too', B.stopwatchChipText({ running: false, elapsed: 125000 }, 0) === 'Watch · 02:05' && B.stopwatchChipText(null, 0, 'SW') === 'SW');
}

/* ---------- checklist / calc / saved lists ---------- */
{
  const checkState = {
    active: 'l2',
    lists: [
      { id: 'l1', title: 'Archived', archived: true, items: [{ text: 'x', done: true }] },
      { id: 'l2', title: 'Shopping', items: [{ text: 'Milk', done: true }, { text: 'Eggs', done: false }, { text: 'Bread', done: true }, { text: 'Jam', done: false }] },
      { id: 'l3', title: 'Tree', kind: 'tree', items: [], nodes: [] },
    ],
    saved: [{ id: 's1', name: 'Copy' }, { id: 's2', name: 'Copy 2' }],
  };
  const p = B.checklistProgress(checkState);
  check('checklistProgress reads the active open list', p && p.listId === 'l2' && p.title === 'Shopping' && p.done === 2 && p.total === 4);
  check('checklistChipText shows done over total', B.checklistChipText(checkState) === 'Lists · 2/4');
  check('checklistProgress falls back to the first open list', B.checklistProgress({ active: 'gone', lists: checkState.lists }).listId === 'l2');
  check('checklistChipText stays plain with no items', B.checklistChipText({ active: 'l3', lists: checkState.lists }) === 'Lists' && B.checklistChipText({}) === 'Lists');
  check('savedListsCount counts saved copies', B.savedListsCount(checkState) === 2 && B.savedListsChipText(checkState) === 'Saved · 2' && B.savedListsChipText({}) === 'Saved');

  const tools = { lastAnswer: (calc) => (calc && calc.answer != null && Number.isFinite(Number(calc.answer)) ? Number(calc.answer) : null) };
  check('calcChipText shows the last answer', B.calcChipText({ answer: 42 }, tools) === 'Calc · 42' && B.calcChipText({ answer: 0 }, tools) === 'Calc · 0');
  check('calcChipText stays plain with no answer', B.calcChipText({ answer: null }, tools) === 'Calc' && B.calcChipText({}, null) === 'Calc');
  check('calcChipText rounds a long answer', B.calcChipText({ answer: 3.14159265 }, tools) === 'Calc · 3.1416');
}

/* ---------- timer chip ---------- */
{
  const now = 1000000;
  const timers = [
    { running: true, duration: 10 * MIN, endsAt: now + 5 * MIN, note: 'Tea' },
    { running: true, duration: 20 * MIN, endsAt: now + 2 * MIN, note: 'Study' },
    { running: false, duration: 25 * MIN, remaining: 25 * MIN, note: 'Paused' },
  ];
  const t = B.timerChipState(timers, now);
  check('timerChipState picks the soonest running timer', t && t.count === 2 && t.note === 'Study' && t.leftMs === 2 * MIN);
  check('timerChipState computes done progress', Math.abs(t.progress - 0.9) < 1e-9);
  check('timerChipState shows the count in the text', t.text === 'Timer 2 · 02:00' && B.timerChipText([timers[0]], now) === 'Timer · 05:00');
  check('timerChipState ignores paused timers', B.timerChipState([timers[2]], now) === null && B.timerChipText([], now) === 'Timer');
  const soon = B.timerChipState([{ running: true, duration: 2 * MIN, endsAt: now + 60000 }], now);
  check('endingSoon starts at 60 s left', soon.endingSoon === true && B.timerChipState([{ running: true, duration: 2 * MIN, endsAt: now + 60001 }], now).endingSoon === false && B.timerChipState([{ running: true, duration: 2 * MIN, endsAt: now }], now).endingSoon === false);
  check('timerChipState clamps progress to 0..1', B.timerChipState([{ running: true, duration: 0, endsAt: now + MIN }], now).progress === 0);
  check('timer chip text uses the short label', B.timerChipText([{ running: true, duration: MIN, endsAt: now + 30000 }], now, 'T') === 'T · 00:30');
}

/* ---------- live chip states ---------- */
{
  const now = 65000;
  const ctxAll = {
    nowMs: now,
    timers: [{ running: true, duration: 4 * MIN, endsAt: now + 2 * MIN, note: 'Study' }],
    alarms: [{ time: '08:00', days: [], enabled: true }],
    stopwatch: { running: true, elapsed: 0, startedAt: 1000 },
    dueCount: 3,
    calc: { answer: 12 },
    tools: { lastAnswer: (c) => (c && c.answer != null && Number.isFinite(Number(c.answer)) ? Number(c.answer) : null) },
    check: { active: 'l1', lists: [{ id: 'l1', title: 'Shop', items: [{ text: 'a', done: true }, { text: 'b', done: false }] }], saved: [{ id: 's1' }] },
  };
  const idle = { nowMs: now, timers: [], alarms: [], stopwatch: { running: false, elapsed: 0 }, dueCount: 0, calc: {}, tools: ctxAll.tools, check: {} };
  const tRun = B.liveChipState('timer', ctxAll);
  check('timer chip carries text, full tooltip, aria, progress and ending', tRun.text === 'Timer · 02:00' && /Study/.test(tRun.full) && /50% done/.test(tRun.full) && tRun.progress === 0.5 && tRun.endingSoon === false && /ends in 02:00/.test(tRun.aria));
  check('timer chip idle state is plain', B.liveChipState('timer', idle).text === 'Timer' && B.liveChipState('timer', idle).full === 'Timer: no running timers.');
  check('stopwatch chip live state', B.liveChipState('stopwatch', ctxAll).text === 'Watch · 01:04' && /running, 01:04/.test(B.liveChipState('stopwatch', ctxAll).full) && B.liveChipState('stopwatch', idle).text === 'Watch');
  check('paused stopwatch chip says paused', /paused at 00:09/.test(B.liveChipState('stopwatch', Object.assign({}, ctxAll, { stopwatch: { running: false, elapsed: 9000 } })).full));
  const aRun = B.liveChipState('alarm', ctxAll);
  check('alarm chip live state shows the wait', /^Alarm · /.test(aRun.text) && /next ring in /.test(aRun.full) && /no enabled alarms/.test(B.liveChipState('alarm', idle).full));
  check('reminders chip live state', B.liveChipState('reminders', ctxAll).text === 'Remind · 3' && /3 due in the next 24 hours/.test(B.liveChipState('reminders', ctxAll).full) && B.liveChipState('reminders', idle).text === 'Remind');
  check('calc chip live state', B.liveChipState('calc', ctxAll).text === 'Calc · 12' && B.liveChipState('calc', ctxAll).full === 'Calc: last result 12.' && B.liveChipState('calc', idle).full === 'Calc: no result yet.');
  check('checklist chip live state', B.liveChipState('check', ctxAll).text === 'Lists · 1/2' && /"Shop" 1 of 2 done/.test(B.liveChipState('check', ctxAll).full) && B.liveChipState('check', idle).full === 'Checklist: no active list.');
  check('saved lists chip live state', B.liveChipState('savedcheck', ctxAll).text === 'Saved · 1' && B.liveChipState('savedcheck', ctxAll).full === 'Saved lists: 1 saved.' && B.liveChipState('savedcheck', idle).text === 'Saved');
  check('notes chip live state counts notes', B.liveChipState('notes', { notes: [{}, {}] }).text === 'Notes · 2' && B.liveChipState('notes', { notes: [{}] }).full === 'Notes: 1 note.' && B.liveChipState('notes', { notes: [] }).full === 'Notes: no notes yet.' && B.notesChipText([{}, {}, {}]) === 'Notes · 3');
  check('unknown module id falls back to a plain chip', B.liveChipState('nope', ctxAll).text === 'nope' && B.liveChipState('nope', ctxAll).full === 'nope');
}

/* ---------- chip text helpers ---------- */
{
  const st = { id: 'timer', text: 'Timer · 02:00', full: 'Timer: "Study" ends in 02:00, 50% done.' };
  const aria = B.chipAriaLabel(st);
  const tip = B.chipTooltip(st);
  check('chipAriaLabel adds the action hint', aria.indexOf('Timer: "Study" ends in 02:00, 50% done. Click to open.') === 0 && /drag off the bar to detach/.test(aria));
  check('chipTooltip carries the full label and actions', tip.indexOf('Timer: "Study" ends in 02:00, 50% done — click to open') === 0 && /drag to reorder/.test(tip));
  const notesLive = B.liveChipState('notes', { notes: [{}] });
  check('Notes chip hints do not offer detach', B.chipTooltip(notesLive).indexOf('detach') === -1 && B.chipAriaLabel(notesLive).indexOf('detach') === -1 && /Notes: 1 note\. Click to open\. Drag to reorder\.$/.test(B.chipAriaLabel(notesLive)));
  check('chipAriaLabel handles a missing full text', B.chipAriaLabel({ text: 'Calc' }).indexOf('Calc. Click to open.') === 0 && B.chipTooltip(null).indexOf('Bar module') === 0);
  check('truncateChip leaves short labels alone', B.truncateChip('Timer · 02:00', 18).truncated === false && B.truncateChip('Timer · 02:00', 18).text === 'Timer · 02:00');
  const cut = B.truncateChip('Timer 3 · Study session · 02:00', 16);
  check('truncateChip cuts long labels with an ellipsis', cut.truncated === true && cut.text.length <= 16 && cut.text.endsWith('…'));
  check('isCancelKey recognises Escape only', B.isCancelKey('Escape') === true && B.isCancelKey('Esc') === true && B.isCancelKey('Enter') === false && B.isCancelKey('') === false);
}

/* ---------- panel idle close ---------- */
{
  const prefs = B.normalizePrefs({ autoClose: true, autoCloseSec: 15 });
  check('panelIdleDue closes after 15 s with the pointer outside', B.panelIdleDue(1000, 16000, false, prefs) === true && B.panelIdleDue(1000, 15999, false, prefs) === false);
  check('panelIdleDue keeps the panel while the pointer is inside', B.panelIdleDue(1000, 999999, true, prefs) === false);
  check('panelIdleDue respects the off switch and custom seconds', B.panelIdleDue(1000, 999999, false, { autoClose: false }) === false && B.panelIdleDue(1000, 6000, false, { autoCloseSec: 5 }) === true);
  check('panelIdleDue rejects bad times', B.panelIdleDue(NaN, 1000, false, prefs) === false && B.panelIdleDue(1000, NaN, false, prefs) === false);
}

/* ---------- single-row overflow ---------- */
{
  const widths = [60, 60, 60, 60];
  check('overflowSplit keeps every chip when they fit', B.overflowSplit(widths, 300, 30, 4).hidden === 0 && B.overflowSplit(widths, 300, 30, 4).visible === 4);
  const tight = B.overflowSplit(widths, 220, 30, 4);
  check('overflowSplit leaves room for the +N button', tight.visible === 2 && tight.hidden === 2);
  const more = B.overflowSplit([50, 50, 50, 50, 50, 50], 200, 30, 4);
  check('overflowSplit hides all that do not fit', more.visible === 3 && more.hidden === 3);
  check('overflowSplit handles empty and tiny widths', B.overflowSplit([], 100, 30, 4).visible === 0 && B.overflowSplit([80, 80], 40, 30, 4).visible === 0 && B.overflowSplit([80, 80], 40, 30, 4).hidden === 2);
  check('overflowLabel writes +N or nothing', B.overflowLabel(3) === '+3' && B.overflowLabel(1) === '+1' && B.overflowLabel(0) === '' && B.overflowLabel(-2) === '');
}

/* ---------- keyboard focus ---------- */
check('arrow keys move chip focus and stop at the ends', B.nextChipIndex(0, 4, 'ArrowRight') === 1 && B.nextChipIndex(3, 4, 'ArrowRight') === 3 && B.nextChipIndex(2, 4, 'ArrowLeft') === 1 && B.nextChipIndex(0, 4, 'ArrowLeft') === 0);
check('Home and End jump to the first and last chip', B.nextChipIndex(2, 5, 'Home') === 0 && B.nextChipIndex(1, 5, 'End') === 4);
check('other keys keep the current chip', B.nextChipIndex(2, 5, 'Enter') === 2 && B.nextChipIndex(0, 0, 'ArrowRight') === -1);
check('arrow keys reach the ends at count 1', B.nextChipIndex(0, 1, 'ArrowRight') === 0 && B.nextChipIndex(0, 1, 'End') === 0);

/* ---------- bar snap anchor ---------- */
{
  const area = { x: 0, y: 0, width: 1920, height: 1040 };
  const size = { width: 380, height: 70 };
  const left = B.snapAnchor(Object.assign({ x: 12, y: 0 }, size), area, 28);
  const right = B.snapAnchor(Object.assign({ x: 1920 - 380 - 10, y: 4 }, size), area, 28);
  const centre = B.snapAnchor(Object.assign({ x: 770 + 9, y: 0 }, size), area, 28);
  check('snapAnchor snaps near the left edge', left.snap === 'left' && left.x === 0);
  check('snapAnchor snaps near the right edge', right.snap === 'right' && right.x === 1540);
  check('snapAnchor snaps near the centre', centre.snap === 'centre' && centre.x === 770);
  const free = B.snapAnchor(Object.assign({ x: 300, y: 0 }, size), area, 28);
  check('snapAnchor leaves a far anchor alone', free.snap === null && free.x === 300);
  const low = B.snapAnchor(Object.assign({ x: 0, y: 9000 }, size), area, 28);
  check('snapAnchor keeps the bar inside the work area', low.y === 970);
  check('snapAnchor handles a work area with an offset', (() => { const s = B.snapAnchor({ x: 110, y: 60, width: 300, height: 60 }, { x: 100, y: 50, width: 1000, height: 700 }, 20); return s.snap === 'left' && s.x === 100 && s.y === 60; })());
  check('snapAnchor rejects null input', B.snapAnchor(null, area, 20).snap === null && B.snapAnchor(size, null, 20).snap === null);
}

/* ---------- detached window snap ---------- */
{
  const area = { x: 0, y: 0, width: 1920, height: 1040 };
  const win = { x: 500, y: 300, width: 300, height: 400 };
  const left = B.snapDetachedRect(win, area, 'left', 8);
  const right = B.snapDetachedRect(win, area, 'right', 8);
  const centre = B.snapDetachedRect(win, area, 'center', 8);
  const top = B.snapDetachedRect(win, area, 'top', 8);
  const bottom = B.snapDetachedRect(win, area, 'bottom', 8);
  check('snapDetachedRect snaps left and right with a margin', left.x === 8 && right.x === 1920 - 300 - 8 && left.y === 300 && right.width === 300);
  check('snapDetachedRect centres and snaps top and bottom', centre.x === 810 && top.y === 8 && bottom.y === 1040 - 400 - 8 && bottom.x === 500);
  check('snapDetachedRect fits an oversized window inside the work area', (() => { const r = B.snapDetachedRect({ x: 0, y: 0, width: 5000, height: 5000 }, area, 'left', 8); return r && r.width === 1920 && r.height === 1040 && r.x === 0 && r.y === 0; })());
  check('snapDetachedRect rejects a bad edge or area', B.snapDetachedRect(win, area, 'diagonal') === null && B.snapDetachedRect(null, area, 'left') === null && B.snapDetachedRect(win, { x: 0, y: 0, width: 0, height: 100 }, 'left') === null);
}

/* ---------- seal badge and summary ---------- */
{
  check('sealBadgeCount counts running timers only', B.sealBadgeCount([{ running: true }, { running: false }, { running: true }]) === 2 && B.sealBadgeCount([]) === 0);
  const sum = B.sealSummary({
    nowMs: 0,
    timersRunning: 2,
    stopwatchRunning: true,
    remindersDue: 1,
    nextAlarmAt: 3900000,
    check: { done: 2, total: 5 },
  });
  check('sealSummary lists what is active', sum === '2 timers running · stopwatch running · 1 reminder due · next alarm in 1h 5m · list 2/5 done');
  check('sealSummary uses singular forms', B.sealSummary({ nowMs: 0, timersRunning: 1, remindersDue: 1 }) === '1 timer running · 1 reminder due');
  check('sealSummary handles an idle bar', B.sealSummary({}) === 'Nothing active right now' && B.sealSummary({ timersRunning: 0, remindersDue: 0, stopwatchRunning: false, nextAlarmAt: null }) === 'Nothing active right now');
}

/* ---------- presets ---------- */
{
  check('sanitizePresetName trims, caps and falls back', B.sanitizePresetName('  Study   bar  ', 'X') === 'Study bar' && B.sanitizePresetName('', 'Fallback') === 'Fallback' && B.sanitizePresetName('a'.repeat(80), 'X').length === 40 && B.sanitizePresetName('   ', '') === 'Bar preset');
  check('presetCopyName picks the next free copy name', B.presetCopyName('Study', ['Study']) === 'Study copy' && B.presetCopyName('Study', ['Study', 'Study copy']) === 'Study copy 2' && B.presetCopyName('Study', ['Study', 'Study copy', 'Study copy 2']) === 'Study copy 3');
  check('presetCopyName never loops on a full-length name', (() => { const long = 'a'.repeat(40); const name = B.presetCopyName(long, [long, `${long.slice(0, 35)} copy`]); return name.length <= 40 && name.toLowerCase() !== long.toLowerCase(); })());
  const presets = [{ id: 'p1', name: 'Study', modules: ['timer', 'notes'], detached: { notes: { opacity: 0.5 } } }];
  const dup = B.duplicatePreset(presets, 'p1', () => 'p2', 12);
  check('duplicatePreset makes a deep copy with a new id and name', dup.ok && dup.preset.id === 'p2' && dup.preset.name === 'Study copy' && dup.presets.length === 2 && dup.presets[1] === presets[0]);
  check('duplicatePreset does not share arrays or nested objects', dup.preset.modules !== presets[0].modules && dup.preset.detached !== presets[0].detached && dup.preset.detached.notes !== presets[0].detached.notes);
  check('duplicatePreset refuses a missing preset and a full list', B.duplicatePreset(presets, 'zzz', () => 'x', 12).ok === false && B.duplicatePreset(presets, 'p1', () => 'x', 1).error === 'cap');
  const items = B.palettePresetItems(presets.concat([{ id: 'p2', name: 'Cooking', modules: ['timer'], detached: {} }]), (id) => { items.applied = id; });
  check('palettePresetItems builds one command per preset', items.length === 2 && items[0].id === 'bar-preset:p1' && items[0].group === 'Bar preset' && items[0].label === 'Load bar preset: Study' && items[0].hint === '2 modules · 1 detached' && items[1].hint === '1 module');
  items[1].run();
  check('palette preset command loads that preset', items.applied === 'p2');
  check('palettePresetItems copes with no presets', B.palettePresetItems(null, () => {}).length === 0 && B.palettePresetItems([], null).length === 0);
}

/* ---------- drag order undo ---------- */
{
  check('orderChanged compares the module order', B.orderChanged(['a', 'b'], ['b', 'a']) === true && B.orderChanged(['a', 'b'], ['a', 'b']) === false && B.orderChanged(['a'], ['a', 'b']) === true && B.orderChanged(null, []) === false);
  check('restoreOrder keeps modules that still exist and appends new ones', B.restoreOrder(['a', 'b', 'c'], ['c', 'b', 'd']).join(',') === 'b,c,d' && B.restoreOrder(['c', 'a', 'b'], ['c', 'b', 'd']).join(',') === 'c,b,d' && B.restoreOrder(['a', 'b'], ['a', 'b']).join(',') === 'a,b' && B.restoreOrder(null, ['a']).join(',') === 'a');
}

/* ---------- edge peek ---------- */
check('edgePeekHit fires only at the display top edge', B.edgePeekHit(0, 0, 4) === true && B.edgePeekHit(2, 0, 4) === true && B.edgePeekHit(5, 0, 4) === false && B.edgePeekHit(-1, 0, 4) === false && B.edgePeekHit(101, 100, 4) === true && B.edgePeekHit(NaN, 0, 4) === false);

/* ---------- icons ---------- */
{
  const ids = ['timer', 'alarm', 'stopwatch', 'reminders', 'calc', 'check', 'savedcheck', 'notes'];
  check('every bar module has a drawn icon', ids.every((id) => typeof B.ICONS[id] === 'string' && B.ICONS[id].length > 10));
  check('barIconSvg wraps the icon in an aria-hidden SVG', (() => { const svg = B.barIconSvg('timer'); return svg.indexOf('<svg') === 0 && svg.indexOf('aria-hidden="true"') > 0 && svg.indexOf(B.ICONS.timer) > 0; })());
  check('barIconSvg falls back to the timer icon', B.barIconSvg('nope') === B.barIconSvg('timer'));
  const coreSrc = fs.readFileSync(require('path').join(__dirname, '..', 'app', 'app-core.js'), 'utf8');
  const barSrc = fs.readFileSync(require('path').join(__dirname, '..', 'app', 'app-bar.js'), 'utf8');
  check('notes is a bar module that cannot detach', coreSrc.includes("{ id: 'notes', label: 'Notes' }") && coreSrc.includes("notes: 'Notes'") && coreSrc.includes("BAR_FIXED_MODULES = ['notes']") && barSrc.includes('isBarFixedModule') && barSrc.includes('notes: state.notes') && barSrc.includes('Notes opens in the card, so it cannot detach into its own window.'));
}

/* ---------- small storage helper still works in tests ---------- */
check('ideas kit storage helper handles a missing localStorage', OI.read('bar_prefs', { ok: true }).ok === true && OI.write('bar_prefs', { a: 1 }) === false);

const failed = results.filter((r) => !r.ok);
failed.forEach((r) => console.log('FAIL: ' + r.name + (r.detail === undefined ? '' : ' ' + JSON.stringify(r.detail))));
if (failed.length) {
  console.log('ROUND 2.23 IDEAS BAR TESTS: ' + (results.length - failed.length) + '/' + results.length + ' passed');
  process.exit(1);
}
console.log('OK: ' + results.length + ' checks passed (bar).');
