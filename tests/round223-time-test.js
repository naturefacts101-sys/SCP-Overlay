'use strict';

/* Overlay 2.23 Brilliant round: time tools, recovery and quick start checks.
   Run: node tests/round223-time-test.js */

const fs = require('fs');
const crypto = require('crypto');
const vm = require('vm');

const ctx = { window: {}, crypto, console, Date, Math, JSON, Number, String, Array, Object, Set, Map, RegExp, Error, Promise, parseFloat, parseInt, isNaN, setTimeout, clearTimeout };
ctx.window.crypto = crypto;
vm.createContext(ctx);
['app/shared.js', 'app/tools.js', 'app/tools-check.js', 'app/overhaul-core.js'].forEach((file) => {
  vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, { filename: file });
});
const S = ctx.window.OverlayShared;
const OH = ctx.window.OverlayOverhaul;

const results = [];
const check = (name, cond, detail) => results.push({ name, ok: Boolean(cond), detail: cond ? undefined : detail });
const MIN = 60000;

/* ---------- 1. Corrupt state recovery ---------- */

check('parseSavedState accepts a state object', OH.parseSavedState('{"notes":[],"timers":[]}').ok === true && OH.parseSavedState('{"notes":[]}').value.notes.length === 0);
check('parseSavedState rejects unreadable JSON', OH.parseSavedState('{"notes":[{"id":"n1"').ok === false && OH.parseSavedState('{"notes":[').reason === 'unreadable JSON');
check('parseSavedState rejects array and plain values', OH.parseSavedState('[]').ok === false && OH.parseSavedState('"text"').ok === false && OH.parseSavedState('null').ok === false && OH.parseSavedState('[]').reason === 'not a state object');
check('parseSavedState treats empty text as blank', OH.parseSavedState('').empty === true && OH.parseSavedState(null).value === null);
check('corrupt copy name is dated', OH.corruptStateCopyName(new Date(2026, 11, 21, 10, 0)) === 'overlay-state-v3-corrupt-2026-12-21.json');
{
  const store = {};
  const storage = { setItem: (k, v) => { store[k] = v; } };
  const name = OH.corruptStateCopy('{"broken', storage, new Date(2026, 11, 21));
  check('corrupt copy writes the raw text under the dated name', name === 'overlay-state-v3-corrupt-2026-12-21.json' && store[name] === '{"broken');
  const full = {};
  const badStorage = { setItem: () => { throw new Error('full'); } };
  check('corrupt copy survives full storage', OH.corruptStateCopy('x', badStorage, new Date(2026, 11, 21)) === 'overlay-state-v3-corrupt-2026-12-21.json' && !full.x);
}

/* ---------- 2. Quick start ---------- */

check('quick start starts empty and visible', (() => { const p = OH.quickStartProgress(null); return p.done === 0 && p.total === 3 && p.left === 3 && p.visible === true && !p.steps.timer; })());
check('quick start counts one step', (() => { const p = OH.quickStartProgress({ timer: true }); return p.done === 1 && p.left === 2 && p.visible === true && p.steps.timer && !p.steps.note; })());
check('quick start hides at 3 of 3', (() => { const p = OH.quickStartProgress({ timer: true, note: true, palette: true }); return p.done === 3 && p.left === 0 && p.visible === false; })());
check('quick start skip hides it for good', OH.quickStartProgress({ timer: true, hidden: true }).visible === false && OH.normalizeQuickStart({ hidden: 1, timer: 'x' }).hidden === true);
check('quick start ignores junk input', (() => { const s = OH.normalizeQuickStart('oops'); return s.timer === false && s.note === false && s.palette === false && s.hidden === false; })());

/* ---------- Shared normalizers used by the new fields ---------- */

check('timer keeps follow-up, break and phase', (() => { const t = S.normalizeTimer({ id: 't1', duration: 25 * MIN, repeats: 3, repeatIndex: 2, repeatBreak: 5, phase: 'break', followUp: 10 }); return t.repeatBreak === 5 && t.followUp === 10 && t.phase === 'break' && t.repeatIndex === 2; })());
check('timer break fields clamp', (() => { const t = S.normalizeTimer({ id: 't2', duration: MIN, repeatBreak: 500, followUp: 9999, repeats: 1, phase: 'break' }); return t.repeatBreak === 60 && t.followUp === 240 && t.phase === 'work'; })());
check('timer break endsAt is capped by the break length', (() => { const t = S.normalizeTimer({ id: 't3', duration: 25 * MIN, repeats: 2, repeatBreak: 5, phase: 'break', running: true, endsAt: Date.now() + 10 * 60 * 1000 }); return t.endsAt <= Date.now() + 5 * MIN + 50; })());
check('stopwatch keeps a target', S.normalizeStopwatch({ elapsed: 0, target: 10 * MIN }).target === 10 * MIN && S.normalizeStopwatch({ elapsed: 0, target: -5 }).target === 0 && S.normalizeStopwatch({ elapsed: 0, target: 'x' }).target === 0);
{
  const history = [];
  for (let i = 1; i <= 7; i += 1) history.push({ savedAt: new Date(2026, 11, 1, 9, i).toISOString(), title: 'v' + i, blocks: [{ id: 'b' + i, type: 'text', text: 'v' + i }] });
  const note = S.normalizeNote({ id: 'n1', title: 'Note', blocks: [{ id: 'b0', type: 'text', text: 'now' }], history });
  check('note history keeps the last 5 versions', note.history.length === 5 && note.history[0].blocks[0].text === 'v3' && note.history[4].blocks[0].text === 'v7');
  check('note history drops empty and junk entries', S.normalizeNote({ id: 'n2', title: 'N', blocks: [{ id: 'b0', type: 'text', text: 'x' }], history: [{ savedAt: 'bad' }, null, 'x', { blocks: [] }] }).history.length === 0);
}
check('bar presets keep detached windows', (() => {
  const bar = S.normalizeBar({ modules: ['timer'], detached: {}, presets: [{ id: 'p1', name: 'Study', modules: ['timer', 'reminders'], detached: { reminders: { opacity: 0.5 }, ghost: { opacity: 0.2 } } }] }, ['timer', 'reminders', 'alarm']);
  const p = bar.presets[0];
  return p.name === 'Study' && p.detached && Object.keys(p.detached).join(',') === 'reminders' && p.detached.reminders.opacity === 0.5;
})());

/* ---------- 3-7. Timers ---------- */

check('follow-up names follow the minutes', OH.followUpNote(5) === 'Break' && OH.followUpNote(15) === 'Break' && OH.followUpNote(25) === 'Focus' && OH.followUpNote(45) === 'Follow-up');
check('follow-up plan is empty for 0', OH.followUpPlan({ followUp: 0 }) === null && OH.followUpPlan({}) === null);
check('follow-up plan builds a 5 min break', (() => { const p = OH.followUpPlan({ followUp: 5 }); return p && p.minutes === 5 && p.durationMs === 5 * MIN && p.note === 'Break'; })());

{
  const study = { duration: 25 * MIN, repeats: 1, repeatIndex: 1, repeatBreak: 0, followUp: 5, phase: 'work' };
  const step = OH.timerFinishStep(study, 1000);
  check('finishing a timer with a follow-up returns the plan', step.action === 'done' && step.followUp && step.followUp.durationMs === 5 * MIN && step.followUp.note === 'Break');
  const plain = OH.timerFinishStep({ duration: 25 * MIN, repeats: 1, followUp: 0 }, 1000);
  check('finishing a timer without a follow-up returns none', plain.action === 'done' && plain.followUp === null);
}
{
  const t = { duration: 25 * MIN, repeats: 3, repeatIndex: 1, repeatBreak: 5, phase: 'work', running: true };
  const s1 = OH.timerFinishStep(t, 1000);
  check('work round 1 of 3 starts a 5 min break', s1.action === 'break' && s1.breakMs === 5 * MIN && s1.round === 1 && s1.total === 3);
  const breakTimer = Object.assign({}, t, { phase: 'break' });
  const s2 = OH.timerFinishStep(breakTimer, 2000);
  check('break end starts round 2 of 3 at full length', s2.action === 'round' && s2.round === 2 && s2.total === 3 && s2.durationMs === 25 * MIN && s2.fromBreak === true);
  const last = OH.timerFinishStep(Object.assign({}, t, { repeatIndex: 3 }), 3000);
  check('last round finishes with no extra break', last.action === 'done');
  const noBreak = Object.assign({}, t, { repeatBreak: 0 });
  const backToBack = OH.timerFinishStep(noBreak, 4000);
  check('no break keeps back-to-back rounds', backToBack.action === 'round' && backToBack.round === 2 && backToBack.fromBreak === false && !backToBack.breakMs);
  check('repeat label names the break', OH.timerRepeatLabel(Object.assign({}, t, { phase: 'break' })) === 'Break before round 2 of 3' && OH.timerRepeatLabel(t) === 'Round 1 of 3');
  check('repeat label stays empty for a single run', OH.timerRepeatLabel({ repeats: 1 }) === '');
}

{
  const base = new Date(2026, 11, 21, 14, 10, 0, 0).getTime();
  const ends = new Date(2026, 11, 21, 14, 35, 0, 0).getTime();
  check('running timer shows the finish clock time', OH.timerEndsLabel({ running: true, endsAt: ends }, base) === 'ends 14:35');
  check('paused and done timers show no finish time', OH.timerEndsLabel({ running: false, endsAt: ends }, base) === '' && OH.timerEndsLabel({ running: true, endsAt: null }, base) === '');
}

{
  const list = [
    S.normalizeTimer({ id: 'a', duration: 25 * MIN, note: 'A' }),
    S.normalizeTimer({ id: 'b', duration: 25 * MIN, remaining: 10 * MIN, note: 'B', urgency: 'alert', sound: 'chime', followUp: 5, pinned: true }),
    S.normalizeTimer({ id: 'c', duration: 25 * MIN, note: 'C' }),
  ];
  const snap = OH.snapshotTimerForUndo(list, 'b', 1000);
  check('delete snapshot keeps the index, remaining time and options', snap.index === 1 && snap.item.remaining === 10 * MIN && snap.item.urgency === 'alert' && snap.item.sound === 'chime' && snap.item.followUp === 5 && snap.running === false);
  const afterDelete = list.filter((t) => t.id !== 'b');
  const restored = OH.restoreTimerSnapshot(afterDelete, snap, 5000, 12);
  check('undo puts the timer back in place', restored && restored.map((t) => t.id).join('') === 'abc' && restored[1].remaining === 10 * MIN && restored[1].urgency === 'alert' && restored[1].running === false && restored[1].endsAt === null);
  check('undo refuses when the timer list is full', OH.restoreTimerSnapshot(Array.from({ length: 12 }, (_, i) => ({ id: 'x' + i })), snap, 5000, 12) === null);
  const running = S.normalizeTimer({ id: 'r1', duration: 25 * MIN, remaining: 25 * MIN, endsAt: 1000 + 5 * MIN, running: true, note: 'Run', urgency: 'red' });
  const rSnap = OH.snapshotTimerForUndo([running], 'r1', 1000 + 1 * MIN);
  check('snapshot of a running timer keeps its time left', rSnap.running === true && rSnap.item.remaining === 4 * MIN && rSnap.item.endsAt === null);
  const rRestored = OH.restoreTimerSnapshot([], rSnap, 90000, 12);
  check('undo of a running timer resumes from its time left', rRestored && rRestored[0].running === true && rRestored[0].remaining === 4 * MIN && rRestored[0].endsAt === 90000 + 4 * MIN && rRestored[0].urgency === 'red');
  check('snapshot of an unknown timer is null', OH.snapshotTimerForUndo(list, 'zzz', 1000) === null);
}

/* ---------- 7. Natural-language timer capture ---------- */

{
  const a = OH.parseNaturalTimer('timer 10 min for tea');
  const b = OH.parseNaturalTimer('25m study');
  const c = OH.parseNaturalTimer('1h 30m write report');
  const d = OH.parseNaturalTimer('timer 1h');
  check('natural timer: "timer 10 min for tea"', a && a.minutes === 10 && a.durationMs === 10 * MIN && a.note === 'tea');
  check('natural timer: "25m study"', b && b.minutes === 25 && b.note === 'study');
  check('natural timer: "1h 30m write report"', c && c.minutes === 90 && c.durationMs === 90 * MIN && c.note === 'write report');
  check('natural timer: "timer 1h"', d && d.minutes === 60 && d.note === '');
  check('natural timer rejects junk, zero and too long', OH.parseNaturalTimer('hello') === null && OH.parseNaturalTimer('timer 0m') === null && OH.parseNaturalTimer('timer 2000m') === null && OH.parseNaturalTimer('') === null && OH.parseNaturalTimer('timer 10 months') === null);
}

/* ---------- 8-9. Alarms ---------- */

{
  const alarm = { enabled: true, time: '08:00', days: [], lastFired: null };
  const at = (h, m, s = 0, day = 21) => new Date(2026, 11, day, h, m, s);
  check('alarm rings at the exact minute', OH.alarmDueSlot(alarm, at(8, 0, 0)) === '2026-11-21 08:00');
  check('alarm rings 90 s late (catch-up)', OH.alarmDueSlot(alarm, at(8, 1, 30)) === '2026-11-21 08:00');
  check('alarm rings 3 min late and not after', OH.alarmDueSlot(alarm, at(8, 3, 0)) === '2026-11-21 08:00' && OH.alarmDueSlot(alarm, at(8, 3, 1)) === null);
  check('alarm 5 min late is skipped', OH.alarmDueSlot(alarm, at(8, 5, 0)) === null && OH.alarmDueSlot(alarm, at(7, 59, 59)) === null);
  check('alarm does not ring twice for the same slot', OH.alarmDueSlot(Object.assign({}, alarm, { lastFired: '2026-11-21 08:00' }), at(8, 1, 0)) === null);
  check('alarm day filter uses the scheduled day', OH.alarmDueSlot(Object.assign({}, alarm, { days: [2] }), at(8, 1, 0)) === null && OH.alarmDueSlot(Object.assign({}, alarm, { days: [1] }), at(8, 1, 0)) === '2026-11-21 08:00');
  check('disabled alarm never rings', OH.alarmDueSlot(Object.assign({}, alarm, { enabled: false }), at(8, 0, 0)) === null);
  check('alarm can catch up across midnight', OH.alarmDueSlot({ enabled: true, time: '23:59', days: [], lastFired: null }, new Date(2026, 11, 22, 0, 1, 0)) === '2026-11-21 23:59' && OH.alarmDueSlot({ enabled: true, time: '23:59', days: [], lastFired: null }, new Date(2026, 11, 22, 0, 5, 0)) === null);
  check('bad alarm time never rings', OH.alarmDueSlot({ enabled: true, time: '25:00', days: [] }, at(8, 0, 0)) === null);
}
{
  const alarm = { time: '08:00', lastFired: '2026-11-21 08:00', fadeSlot: '2026-11-21 08:00' };
  check('alarm time edit accepts 07:30 and clears fired marks', OH.applyAlarmTime(alarm, '07:30') === true && alarm.time === '07:30' && alarm.lastFired === null && alarm.fadeSlot === null);
  const same = { time: '08:00', lastFired: '2026-11-21 08:00', fadeSlot: '2026-11-21 08:00' };
  check('saving the same alarm time keeps fired marks', OH.applyAlarmTime(same, '08:00') === false && same.time === '08:00' && same.lastFired === '2026-11-21 08:00' && same.fadeSlot === '2026-11-21 08:00');
  check('alarm time edit rejects 25:00 and 7:30', OH.applyAlarmTime(alarm, '25:00') === false && OH.applyAlarmTime(alarm, '7:30') === false && OH.applyAlarmTime(alarm, '') === false && alarm.time === '07:30');
  check('next alarm label follows the edited time', /07:30/.test(OH.nextAlarmLabel(S.normalizeAlarm(Object.assign({ id: 'a1', enabled: true }, alarm)), new Date(2026, 11, 21, 14, 10, 0))));
}

/* ---------- 10-11. Stopwatch ---------- */

{
  const target = 10 * MIN;
  check('stopwatch target shows time left', OH.stopwatchTargetLabel(7 * MIN + 45000, target) === '02:15 left');
  check('stopwatch target hits zero', OH.stopwatchTargetLabel(target, target) === '00:00 left');
  check('stopwatch target shows over time', OH.stopwatchTargetLabel(11 * MIN, target) === '+01:00 over');
  check('stopwatch target is blank without a target', OH.stopwatchTargetLabel(5 * MIN, 0) === '' && OH.stopwatchTargetLabel(5 * MIN, null) === '');
  check('stopwatch target at start shows the full time', OH.stopwatchTargetLabel(0, target) === '10:00 left');
}

/* ---------- 12. Natural-language reminder date ---------- */

{
  const now = new Date(2026, 11, 23, 10, 0, 0);
  const fmt = (d) => (d ? `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}` : 'null');
  check('natural date: tomorrow 9am', fmt(OH.parseNaturalDate('tomorrow 9am', now)) === '2026-12-24 9:00');
  check('natural date: fri 18:00 goes to the next Friday', fmt(OH.parseNaturalDate('fri 18:00', now)) === '2026-12-25 18:00');
  check('natural date: full weekday and pm time', fmt(OH.parseNaturalDate('friday 6pm', now)) === '2026-12-25 18:00');
  check('natural date: in 3 days keeps the clock time', fmt(OH.parseNaturalDate('in 3 days', now)) === '2026-12-26 10:00');
  check('natural date: dec 25 9:30', fmt(OH.parseNaturalDate('dec 25 9:30', now)) === '2026-12-25 9:30');
  check('natural date: 25 dec 9:30', fmt(OH.parseNaturalDate('25 dec 9:30', now)) === '2026-12-25 9:30');
  check('natural date: today 18:00', fmt(OH.parseNaturalDate('today 18:00', now)) === '2026-12-23 18:00');
  check('natural date: ISO 2026-12-31 09:00', fmt(OH.parseNaturalDate('2026-12-31 09:00', now)) === '2026-12-31 9:00');
  check('natural date: words without a time default to 9am', fmt(OH.parseNaturalDate('tomorrow', now)) === '2026-12-24 9:00' && fmt(OH.parseNaturalDate('fri', now)) === '2026-12-25 9:00');
  check('natural date rejects junk and bad dates', OH.parseNaturalDate('next week', now) === null && OH.parseNaturalDate('tomorrow 25:00', now) === null && OH.parseNaturalDate('feb 30', now) === null && OH.parseNaturalDate('hello', now) === null && OH.parseNaturalDate('', now) === null);
  check('natural date rolls a past month day to next year', fmt(OH.parseNaturalDate('dec 20 9:00', now)) === '2027-12-20 9:00');
}

/* ---------- 13. Paste several reminders ---------- */

{
  const text = 'Pay rent | 2026-12-31 09:00 | monthly\nCall mom | 2026-12-24 18:00\nbad line';
  const parsed = OH.parseReminderLines(text);
  check('paste reminders: 3 lines -> 2 rows and 1 skipped', parsed.rows.length === 2 && parsed.skipped === 1);
  check('paste reminders: row 1 has text, monthly repeat and local due', parsed.rows[0].text === 'Pay rent' && parsed.rows[0].repeat === 'monthly' && parsed.rows[0].due === new Date(2026, 11, 31, 9, 0, 0).toISOString());
  check('paste reminders: row 2 defaults to no repeat', parsed.rows[1].text === 'Call mom' && parsed.rows[1].repeat === 'none' && parsed.rows[1].due === new Date(2026, 11, 24, 18, 0, 0).toISOString());
  const bad = OH.parseReminderLines('A | 2026-12-31 09:00 | yearly\nB | 2026-02-30 09:00\nC | 2026-12-31\n\nD | 2026-12-31 09:00 | none');
  check('paste reminders skips bad repeat, bad date, missing time and blank lines', bad.rows.length === 1 && bad.rows[0].text === 'D' && bad.skipped === 3);
  check('paste reminders handles empty text', OH.parseReminderLines('').rows.length === 0 && OH.parseReminderLines(null).skipped === 0);
}

/* ---------- Report ---------- */

let failed = 0;
results.forEach((r) => {
  if (!r.ok) failed += 1;
});
if (failed) {
  results.filter((r) => !r.ok).forEach((r) => console.log('FAIL: ' + r.name + (r.detail !== undefined ? ' — ' + JSON.stringify(r.detail) : '')));
}
console.log(`ROUND 2.23 TIME TESTS: ${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
