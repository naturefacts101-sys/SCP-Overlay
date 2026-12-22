'use strict';

/* Overlay 2.23 Good/Great ideas — Timer add-on checks (20 ideas, under 25% overlap).
   Run: node tests/round223-ideas-timer-test.js */

const fs = require('fs');
const vm = require('vm');

const store = new Map();
const localStorage = {
  getItem: (k) => (store.has(String(k)) ? store.get(String(k)) : null),
  setItem: (k, v) => { store.set(String(k), String(v)); },
  removeItem: (k) => { store.delete(String(k)); },
};
const ctx = { window: { localStorage }, localStorage, console, Date, Math, JSON, Number, String, Array, Object, Set, Map, RegExp, Error, Promise, parseFloat, parseInt, isNaN, setTimeout, clearTimeout };
vm.createContext(ctx);
['app/ideas-kit.js', 'app/ideas-timer.js'].forEach((file) => {
  vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, { filename: file });
});

const T = ctx.window.OverlayIdeasTimer;
const OI = ctx.window.OverlayIdeasKit;
const MIN = 60000;
let passed = 0;
const failed = [];
function check(name, cond) {
  if (cond) passed += 1;
  else failed.push(name);
}

/* 0. kit + export */
check('methods exported', Boolean(T && OI && typeof T.againPlan === 'function' && typeof T.scheduledDueSlot === 'function'));
check('side table stores JSON', (() => {
  OI.write('timer_test', { a: 1 });
  const back = OI.read('timer_test', null);
  OI.remove('timer_test');
  return back && back.a === 1 && OI.read('timer_test', null) === null;
})());

/* 1. Again button on a finished timer */
{
  const now = 1000000;
  const item = { id: 't1', duration: 25 * MIN, remaining: 0, running: false, endsAt: null, note: 'Study', urgency: 'alert', sound: 'chime', repeats: 2, repeatIndex: 2, phase: 'break', fadeArmed: true };
  const plan = T.againPlan(item, now);
  check('again plan starts the full duration', plan.running === true && plan.remaining === 25 * MIN && plan.endsAt === now + 25 * MIN);
  check('again plan resets rounds and clears fade', plan.phase === 'work' && plan.repeatIndex === 1 && plan.fadeArmed === false);
  check('again plan leaves note and options alone', item.note === 'Study' && item.urgency === 'alert' && item.sound === 'chime' && item.repeats === 2);
}

/* 2. Pause all / Resume all timers */
{
  const now = 5000000;
  const a = { id: 'a', running: true, duration: 25 * MIN, remaining: 1, endsAt: now + 12 * MIN, fadeArmed: true };
  const b = { id: 'b', running: true, duration: 5 * MIN, remaining: 1, endsAt: now + 45000, fadeArmed: false };
  const c = { id: 'c', running: false, duration: 5 * MIN, remaining: 45000, endsAt: null };
  const list = [a, b, c];
  const paused = T.pauseAll(list, now);
  check('pause all changes only the running timers', paused === 2);
  check('pause all keeps remaining time', a.remaining === 12 * MIN && b.remaining === 45000 && c.remaining === 45000);
  check('pause all stops every timer', list.every((t) => t.running === false && t.endsAt === null));
  const resumed = T.resumeAll(list, now + 1000);
  check('resume all starts all three again', resumed === 3 && list.every((t) => t.running === true));
  check('resume all uses remaining time', a.endsAt === now + 1000 + 12 * MIN && b.endsAt === now + 1000 + 45000 && c.endsAt === now + 1000 + 45000);
  const done = { id: 'd', running: false, duration: MIN, remaining: 0, endsAt: null };
  check('pause all ignores done timers', T.pauseAll([done], now) === 0);
  check('resume all ignores done timers', T.resumeAll([done], now) === 0 && done.running === false);
}

/* 3. Snooze 5 min from a finished timer row */
{
  const now = 8000000;
  const item = { id: 's1', duration: 25 * MIN, remaining: 0, running: false, note: 'Study', urgency: 'alert', sound: 'chime', repeats: 3, repeatIndex: 3, repeatBreak: 5, followUp: 10 };
  const plan = T.snoozePlan(item, 5, now);
  check('snooze plan runs for 5 minutes', plan.duration === 5 * MIN && plan.remaining === 5 * MIN && plan.endsAt === now + 5 * MIN && plan.running === true);
  check('snooze plan drops rounds and follow-up', plan.repeats === 1 && plan.repeatIndex === 1 && plan.repeatBreak === 0 && plan.followUp === 0);
  check('snooze plan leaves the note', item.note === 'Study');
}

/* 4. Overrun time on a missed timer */
check('overrun shows +02:15 late after 2 min 15 s', T.overrunLabel(1000000 - 135000, 1000000) === '+02:15 late');
check('overrun is hidden on a fresh done row', T.overrunLabel(1000000, 1000000) === '' && T.overrunLabel(1000000 - 30000, 1000000) === '');
check('overrun is hidden when the stamp is missing', T.overrunLabel(null, 1000000) === '' && T.overrunLabel('bad', 1000000) === '');

/* 5. Relative "ended 12 min ago" label */
{
  const base = 1800000000000;
  check('ended label for minutes', T.endedAgoLabel(base - 12 * MIN, base) === 'ended 12 min ago');
  check('ended label for hours', T.endedAgoLabel(base - 2 * 3600000, base) === 'ended 2 h ago');
  check('ended label for a fresh finish', T.endedAgoLabel(base - 20000, base) === 'just now');
  check('ended label for days', T.endedAgoLabel(base - 3 * 86400000, base) === 'ended 3 d ago');
  check('ended label ignores bad input', T.endedAgoLabel(0, base) === '' && T.endedAgoLabel(undefined, base) === '');
}

/* 6. Start a timer from a note line */
{
  const a = T.parseNoteTimerLine('25m: revise chapter 3');
  check('note line 25m gives a 25 minute timer', a && a.durationMs === 25 * MIN && a.note === 'revise chapter 3');
  check('plain note line gives null', T.parseNoteTimerLine('revise chapter 3 tomorrow') === null);
  const b = T.parseNoteTimerLine('1h 30m - write report');
  check('note line 1h 30m works', b && b.durationMs === 90 * MIN && b.note === 'write report');
  const c = T.parseNoteTimerLine('- [ ] 15 min: tea break');
  check('note line with a task box works', c && c.durationMs === 15 * MIN && c.note === 'tea break');
  check('note line needs a unit and a note', T.parseNoteTimerLine('25: no unit') === null && T.parseNoteTimerLine('10m:') === null && T.parseNoteTimerLine('0m: zero') === null);
  const list = T.parseNoteTimerLines('hello\n25m: revise\n1h: deep work\nplain');
  check('several note lines are found in order', list.length === 2 && list[0].durationMs === 25 * MIN && list[1].durationMs === 60 * MIN);
}

/* 7. Human duration preview under the H / M / S fields */
check('duration preview 1 h 30 min', T.formatDurationHuman(T.durationMsFromParts(1, 30, 0)) === '1 h 30 min');
check('duration preview 45 s', T.formatDurationHuman(T.durationMsFromParts(0, 0, 45)) === '45 s');
check('duration preview empty', T.formatDurationHuman(T.durationMsFromParts(0, 0, 0)) === 'Set a duration');
check('duration preview mirrors the 24 h cap', T.durationMsFromParts(25, 0, 0) === 23 * 3600000 && T.formatDurationHuman(T.durationMsFromParts(25, 0, 0)) === '23 h');
check('duration preview full cap', T.formatDurationHuman(T.durationMsFromParts(23, 59, 59)) === '23 h 59 min 59 s');
check('duration preview mixes minutes and seconds', T.formatDurationHuman(T.durationMsFromParts(0, 2, 5)) === '2 min 5 s');
check('duration parts ignore junk', T.durationMsFromParts('', null, undefined) === 0);

/* 8. Auto-remove finished timers after 30 minutes */
{
  const now = 9000000;
  const items = [
    { id: 'old', running: false, remaining: 0 },
    { id: 'new', running: false, remaining: 0 },
    { id: 'run', running: true, remaining: 5 * MIN },
  ];
  const meta = { old: { finishedAt: now - 40 * MIN }, new: { finishedAt: now - 10 * MIN } };
  const stale = T.staleFinishedIds(items, meta, now);
  check('only the timer done 40 min ago is removed', stale.length === 1 && stale[0] === 'old');
  check('a legacy done timer waits for its own 30 min', T.staleFinishedIds([{ id: 'x', running: false, remaining: 0 }], { x: { removalSince: now - 31 * MIN } }, now).join(',') === 'x');
  check('a done timer with no stamp is kept', T.staleFinishedIds([{ id: 'x', running: false, remaining: 0 }], {}, now).length === 0);
}

/* 9. Timer history log */
{
  const now = 12000000;
  let history = [];
  for (let i = 1; i <= 12; i += 1) history = T.recordHistory(history, { key: 'k' + i, note: 'Run ' + i, duration: 15 * MIN, finishedAt: now - i * MIN }, 10);
  check('history keeps the last 10, newest first', history.length === 10 && history[0].note === 'Run 12' && history[9].note === 'Run 3');
  check('history drops a duplicate key', T.recordHistory(history, { key: 'k12', note: 'Run 12', duration: 15 * MIN, finishedAt: now }, 10).length === 10);
  const plan = T.historyPlan(history[0], now);
  check('start again makes a 15 minute running timer', plan.running === true && plan.duration === 15 * MIN && plan.endsAt === now + 15 * MIN && plan.note === 'Run 12');
  const entry = T.historyEntry({ id: 't9', duration: 10 * MIN, note: 'Study', urgency: 'alert', sound: 'chime', repeats: 2, repeatBreak: 3, followUp: 5 }, now);
  check('history entry keeps the timer options', entry.timerId === 't9' && entry.note === 'Study' && entry.urgency === 'alert' && entry.sound === 'chime' && entry.repeats === 2 && entry.finishedAt === now);
}

/* 10. Copy summary text */
{
  const at = new Date(2026, 11, 21, 14, 35, 0, 0).getTime();
  const item = { duration: 25 * MIN, remaining: 25 * MIN, running: true, endsAt: at, note: 'Study', urgency: 'alert', sound: 'chime', repeats: 2, repeatIndex: 1 };
  const sum = T.timerSummary(item, at, {});
  check('summary matches the example line', sum === 'Study · 25:00 · Alert · chime · Round 1 of 2 · ends 14:35');
  const plain = T.timerSummary({ duration: 5 * MIN, remaining: 5 * MIN, running: false }, at, { defaultUrgency: 'mild', defaultSound: 'default' });
  check('summary for a paused simple timer', plain === 'Timer · 05:00 · Mild · default · once');
  const red = T.timerSummary({ duration: MIN, remaining: MIN, running: false, note: 'Fire', urgency: 'red' }, at, {});
  check('summary names RED ALERT', red.indexOf('RED ALERT') >= 0 && red.indexOf('once') >= 0 && red.indexOf('ends ') < 0);
}

/* 11. Export / import timer presets as a share code */
{
  const code = T.encodePresetCode([{ name: 'Focus', minutes: 25 }, { name: 'Break', minutes: 5 }]);
  check('preset code format', code === '25 Focus;5 Break');
  const back = T.decodePresetCode(code + ';0 Bad');
  check('preset code decodes and drops bad parts', back.length === 2 && back[0].name === 'Focus' && back[0].minutes === 25 && back[1].minutes === 5);
  const many = T.decodePresetCode(Array.from({ length: 10 }, (_, i) => `${i + 1} P${i + 1}`).join(';'));
  check('preset import keeps at most 8', many.length === 8 && many[7].minutes === 8);
  check('preset import without a name uses minutes', T.decodePresetCode('15').length === 1 && T.decodePresetCode('15')[0].name === '15 MIN');
  check('preset import cuts long names', T.decodePresetCode('20 ' + 'x'.repeat(40))[0].name.length === 20);
  check('preset import rejects bad minutes', T.decodePresetCode('0 Bad;1440 Too big;-5 Minus;abc Nope').length === 0);
  check('preset encode cleans semicolons in names', T.encodePresetCode([{ name: 'A;B', minutes: 5 }]) === '5 A B');
}

/* 12. Preset profiles */
{
  const base = T.defaultProfiles();
  check('Study profile minutes', base.lists.Study.map((p) => p.minutes).join(',') === '25,5,15');
  check('Cooking profile minutes', base.lists.Cooking.map((p) => p.minutes).join(',') === '3,10,45');
  check('Work profile minutes', base.lists.Work.map((p) => p.minutes).join(',') === '15,25,50');
  check('unknown profile falls back to Study', T.profileList(base, 'nope').map((p) => p.minutes).join(',') === '25,5,15');
  const custom = [{ name: 'Deep', minutes: 50 }];
  const res = T.switchProfile(base, 'Study', custom, 'Cooking');
  check('switch saves the old list and loads Cooking', res.profiles.lists.Study.length === 1 && res.profiles.lists.Study[0].minutes === 50 && res.profiles.active === 'Cooking' && res.presets.map((p) => p.minutes).join(',') === '3,10,45');
  const norm = T.normalizeProfiles({ active: 'Nope', lists: { Study: [{ name: 'A', minutes: 7 }] } });
  check('bad profile name falls back to Study', norm.active === 'Study' && norm.lists.Study[0].minutes === 7 && norm.lists.Cooking.length === 3);
  const empty = T.normalizeProfiles({ active: 'Work', lists: { Work: [] } });
  check('an empty profile list stays empty', empty.lists.Work.length === 0 && empty.active === 'Work');
}

/* 13. Keep ringing until dismissed */
{
  const now = 3000000;
  const slots = T.keepRingSlots(now);
  check('six ring slots, 10 s apart', slots.length === 6 && slots[0] === now && slots[1] === now + 10000 && slots[5] === now + 50000);
  check('dismiss at 25 s stops after 3 rings', T.keepRingCount(now, now + 25000) === 3);
  check('no dismiss runs to the 6 ring cap', T.keepRingCount(now, null) === 6 && T.keepRingCount(now, now + 60000) === 6);
  check('custom gap and cap', T.keepRingSlots(now, 5000, 3).join(',') === [now, now + 5000, now + 10000].join(','));
}

/* 14. Tray tooltip shows the next timer */
{
  const now = 4000000;
  check('tray tooltip for Study 12:30', T.trayTooltipText([{ running: true, note: 'Study', endsAt: now + 750000 }], now) === 'Overlay — Study 12:30');
  check('tray tooltip with no timers', T.trayTooltipText([], now) === 'Overlay' && T.trayTooltipText(null, now) === 'Overlay');
  const two = T.trayTooltipText([
    { running: true, note: 'Tea', endsAt: now + 20 * MIN },
    { running: true, note: 'Study', endsAt: now + 750000 },
    { running: false, note: 'Paused', remaining: MIN },
  ], now);
  check('tray tooltip picks the soonest running timer', two === 'Overlay — Study 12:30');
  check('tray tooltip without a note', T.trayTooltipText([{ running: true, endsAt: now + 5 * MIN }], now) === 'Overlay — 05:00');
}

/* 15. Ending-soon highlight under one minute */
check('ending soon at 45 s running', T.isEndingSoon({ running: true, endsAt: 1000000 + 45000 }, 1000000) === true);
check('not ending soon at 90 s', T.isEndingSoon({ running: true, endsAt: 1000000 + 90000 }, 1000000) === false);
check('not ending soon at exactly 60 s', T.isEndingSoon({ running: true, endsAt: 1000000 + 60000 }, 1000000) === false);
check('not ending soon on a done timer', T.isEndingSoon({ running: false, endsAt: null, remaining: 0 }, 1000000) === false);

/* 16. Timer tab keyboard shortcuts */
check('Enter in the note starts the timer', T.keyAction('Enter', 'note') === 'start' && T.keyAction('Enter', 'duration') === 'start');
check('Enter in the search box and elsewhere is ignored', T.keyAction('Enter', 'search') === 'pass' && T.keyAction('Enter', 'other') === 'pass');
check('Esc in the note clears it', T.keyAction('Escape', 'note') === 'clear-note');
check('Esc clears a duration field, the filter, and passes elsewhere', T.keyAction('Escape', 'duration') === 'clear-field' && T.keyAction('Escape', 'search') === 'clear-filter' && T.keyAction('Escape', 'other') === 'pass');

/* 17. Auto-pause running timers when away */
{
  const now = 6000000;
  const make = () => ({ id: 'a', running: true, duration: 25 * MIN, remaining: 1, endsAt: now + 12 * MIN + 30000, fadeArmed: false });
  const threshold = 4 * 3600;
  const awayList = [make()];
  const n = T.autoPauseAway(awayList, 4.2 * 3600, threshold, now);
  check('away 4.2 h with a 4 h limit pauses the timer', n === 1 && awayList[0].running === false && awayList[0].remaining === 12 * MIN + 30000);
  const hereList = [make()];
  check('idle 0.5 h keeps the timer running', T.autoPauseAway(hereList, 0.5 * 3600, threshold, now) === 0 && hereList[0].running === true);
  const doneList = [{ id: 'd', running: false, remaining: 0 }];
  check('away does not touch done timers', T.autoPauseAway(doneList, 9 * 3600, threshold, now) === 0);
  check('bad idle values change nothing', T.autoPauseAway([make()], NaN, threshold, now) === 0 && T.autoPauseAway([make()], 9 * 3600, 0, now) === 0);
}

/* 18. Daily scheduled timer ("weekdays at 09:00 start 25 min") */
{
  const raw = { time: '09:00', days: [1, 2, 3, 4, 5], minutes: 25 };
  const e = T.normalizeScheduleEntry(raw);
  check('schedule entry normalizes', Boolean(e) && e.time === '09:00' && e.days.join(',') === '1,2,3,4,5' && e.minutes === 25 && e.enabled === true);
  check('bad schedule entries are rejected', T.normalizeScheduleEntry({ time: '25:00', minutes: 10 }) === null && T.normalizeScheduleEntry(null) === null);
  const mon8 = new Date(2026, 11, 21, 8, 0, 0).getTime();
  const mon10 = new Date(2026, 11, 21, 10, 0, 0).getTime();
  const fri10 = new Date(2026, 11, 18, 10, 0, 0).getTime();
  check('Mon 08:00 -> Mon 09:00', T.nextScheduledAt(e, mon8) === new Date(2026, 11, 21, 9, 0, 0).getTime());
  check('Mon 10:00 -> Tue 09:00', T.nextScheduledAt(e, mon10) === new Date(2026, 11, 22, 9, 0, 0).getTime());
  check('Fri 10:00 -> Mon 09:00', T.nextScheduledAt(e, fri10) === new Date(2026, 11, 21, 9, 0, 0).getTime());
  const at = new Date(2026, 11, 21, 9, 0, 30, 0).getTime();
  check('schedule fires at 09:00:30 with a slot key', T.scheduledDueSlot(e, at) === '2026-12-21 09:00');
  check('schedule does not fire twice for the same slot', T.scheduledDueSlot(Object.assign({}, e, { lastSlot: '2026-12-21 09:00' }), at) === null);
  check('schedule does not fire early or after the catch-up window', T.scheduledDueSlot(e, at - 60000) === null && T.scheduledDueSlot(e, at + 5 * MIN) === null);
  check('disabled schedule never fires', T.scheduledDueSlot(Object.assign({}, e, { enabled: false }), at) === null);
  check('weekend is skipped for weekdays', T.scheduledDueSlot(e, new Date(2026, 11, 19, 9, 0, 10, 0).getTime()) === null);
  check('empty days mean every day', T.scheduledDueSlot({ time: '09:00', days: [], minutes: 25 }, new Date(2026, 11, 19, 9, 0, 10, 0).getTime()) === '2026-12-19 09:00');
  check('day summaries read well', T.formatScheduleDays([1, 2, 3, 4, 5]) === 'Weekdays' && T.formatScheduleDays([]) === 'Every day' && T.formatScheduleDays([0, 6]) === 'Weekends' && T.formatScheduleDays([1, 3]) === 'Mon, Wed');
}

/* 19. Undo a timer reset */
{
  const now = 7000000;
  const item = { id: 'r1', duration: 25 * MIN, remaining: 12 * MIN + 30000, running: true, endsAt: now + 12 * MIN + 30000, phase: 'work', repeatIndex: 1, fadeArmed: false };
  const snap = T.resetSnapshot(item, now);
  check('reset snapshot keeps the live timer state', snap.changed === true && snap.running === true && snap.endsAt === now + 12 * MIN + 30000 && snap.remaining === 12 * MIN + 30000);
  item.running = false;
  item.endsAt = null;
  item.remaining = item.duration;
  const plan = T.resetUndoPlan(snap, now + 1000);
  check('undo reset restores a running timer with the same endsAt', plan.running === true && plan.endsAt === snap.endsAt && plan.remaining === 12 * MIN + 30000 - 1000);
  const past = T.resetUndoPlan(snap, now + 30 * 60000);
  check('undo reset past the end restores a paused timer', past.running === false && past.endsAt === null && past.remaining === 12 * MIN + 30000);
  const fresh = { id: 'r2', duration: 25 * MIN, remaining: 25 * MIN, running: false, endsAt: null, phase: 'work', repeatIndex: 1 };
  check('reset snapshot marks an unchanged timer', T.resetSnapshot(fresh, now).changed === false);
  check('reset snapshot handles a missing timer', T.resetSnapshot(null, now) === null);
}

/* 20. Hold-to-confirm delete */
check('hold 650 ms fires', T.holdDecision(650) === 'fire');
check('release at 400 ms cancels', T.holdDecision(400) === 'cancel');
check('hold at exactly 600 ms fires', T.holdDecision(600) === 'fire');
check('custom hold time is respected', T.holdDecision(500, 500) === 'fire' && T.holdDecision(499, 500) === 'cancel');

if (failed.length) {
  console.error('FAILED ' + failed.length + ' checks:');
  failed.forEach((name) => console.error(' - ' + name));
  console.error('passed ' + passed + ', failed ' + failed.length);
  process.exit(1);
}
console.log('OK: ' + passed + ' checks passed (timer).');
