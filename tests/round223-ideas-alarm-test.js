'use strict';

/* Overlay 2.23 Good/Great round: Alarm add-on checks (26 ideas).
   Run: node tests/round223-ideas-alarm-test.js */

const fs = require('fs');
const vm = require('vm');

const ctx = { window: {}, console, Date, Math, JSON, Number, String, Array, Object, Set, Map, RegExp, Error, parseInt, parseFloat, isNaN, setTimeout, clearTimeout };
vm.createContext(ctx);
['app/shared.js', 'app/tools.js', 'app/overhaul-core.js', 'app/ideas-kit.js', 'app/ideas-alarm.js'].forEach((file) => {
  vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, { filename: file });
});
const A = ctx.window.OverlayIdeasAlarm;
const S = ctx.window.OverlayShared;

const results = [];
const check = (name, cond, detail) => results.push({ name, ok: Boolean(cond), detail: cond ? undefined : detail });
const DAY = 86400000;
const alarm = (over) => Object.assign({ id: 'a1', time: '08:00', label: 'Wake', note: '', enabled: true, lastFired: null, days: [], urgency: '', sound: '' }, over || {});
const at = (y, m, d, h, mi, s) => new Date(y, m - 1, d, h || 0, mi || 0, s || 0);
const side = (over) => Object.assign({ extra: {}, skip: {}, pause: null, rings: [], streaks: {}, clock: '24' }, over || {});

/* ---------- 25. Clock formatting and 12/24 h toggle helper ---------- */

check('parseHHMM reads valid times', A.parseHHMM('08:00') === 480 && A.parseHHMM('8:05') === 485 && A.parseHHMM('23:59') === 1439);
check('parseHHMM rejects bad times', A.parseHHMM('24:00') === null && A.parseHHMM('12:60') === null && A.parseHHMM('abc') === null && A.parseHHMM('') === null);
check('minutesToHHMM and normHHMM pad times', A.minutesToHHMM(485) === '08:05' && A.normHHMM('7:05') === '07:05' && A.normHHMM('bad') === '');
check('formatAlarmTime keeps 24 h', A.formatAlarmTime('08:00', false) === '08:00' && A.formatAlarmTime('20:05', false) === '20:05');
check('formatAlarmTime shows 12 h with AM/PM', A.formatAlarmTime('20:05', true) === '8:05 PM' && A.formatAlarmTime('00:30', true) === '12:30 AM' && A.formatAlarmTime('12:00', true) === '12:00 PM');

/* ---------- Dates, days and slot keys ---------- */

check('dateKey and parseDateKey round trip', A.dateKey(at(2026, 12, 21, 10, 0)) === '2026-12-21' && A.dateKey(A.parseDateKey('2026-12-21')) === '2026-12-21');
check('parseDateKey rejects impossible dates', A.parseDateKey('2026-02-30') === null && A.parseDateKey('2026-13-01') === null && A.parseDateKey('x') === null);
check('slotKey uses the app alarm month convention (0-based)', A.slotKey(at(2026, 12, 21), '08:00') === '2026-11-21 08:00');
check('alarmDaysBase labels every day and chosen days', A.alarmDaysBase([]) === 'every day' && A.alarmDaysBase([3, 1]) === 'Mon Wed');
check('parseDaysList reads names, numbers and ranges', A.parseDaysList('Mon|Wed').join() === '1,3' && A.parseDaysList('weekdays').join() === '1,2,3,4,5' && A.parseDaysList('weekends').join() === '0,6' && A.parseDaysList('Sun 7').join() === '0' && A.parseDaysList('daily').length === 0 && A.parseDaysList('Mon Tue Wed Thu Fri Sat Sun').length === 0);

/* ---------- Side data normalization ---------- */

check('normalizeExtra cleans bad fields and clamps the gap', (() => {
  const e = A.normalizeExtra({ once: '2026-12-25', interval: { start: '9:00', end: '21:00', gapMin: 2 }, offDates: ['2026-12-25', 'bad', '2026-12-25'], quietBypass: true, junk: 1 });
  return e && e.once === '2026-12-25' && e.interval.start === '09:00' && e.interval.gapMin === 5 && e.offDates.length === 1 && e.quietBypass === true && !('junk' in e);
})());
check('normalizeExtra drops empty and reversed intervals', A.normalizeExtra({}) === null && A.normalizeExtra(null) === null && A.normalizeExtra({ interval: { start: '21:00', end: '09:00', gapMin: 60 } }) === null);
check('intervalTimes builds the 09:00-21:00 every 2 h ladder', A.intervalTimes({ start: '09:00', end: '21:00', gapMin: 120 }).join(',') === '09:00,11:00,13:00,15:00,17:00,19:00,21:00');
check('intervalTimes includes the end time and skips bad ranges', A.intervalTimes({ start: '09:00', end: '12:00', gapMin: 90 }).join(',') === '09:00,10:30,12:00' && A.intervalTimes({ start: '12:00', end: '09:00', gapMin: 30 }).length === 0);

/* ---------- 1-4, 10, 12, 13. Due slots ---------- */

check('plain alarm is due within 3 minutes after its time', A.alarmDueInfo(alarm(), side(), at(2026, 12, 21, 8, 0, 30), 180000).slot === '2026-11-21 08:00');
check('plain alarm is not due before or after the window', A.alarmDueInfo(alarm(), side(), at(2026, 12, 21, 7, 59, 59), 180000) === null && A.alarmDueInfo(alarm(), side(), at(2026, 12, 21, 8, 4, 0), 180000) === null);
check('fired slot does not ring again', A.alarmDueInfo(alarm({ lastFired: '2026-11-21 08:00' }), side(), at(2026, 12, 21, 8, 0, 30), 180000) === null);
check('disabled alarm is never due', A.alarmDueInfo(alarm({ enabled: false }), side(), at(2026, 12, 21, 8, 0, 30), 180000) === null);
check('one-time alarm rings only on its date', (() => {
  const s = side({ extra: { a1: { once: '2026-12-25' } } });
  return A.alarmDueInfo(alarm(), s, at(2026, 12, 24, 8, 0, 30), 180000) === null && A.alarmDueInfo(alarm(), s, at(2026, 12, 25, 8, 0, 30), 180000).slot === '2026-11-25 08:00';
})());
check('interval alarm rings at each step, not between them', (() => {
  const s = side({ extra: { a1: { interval: { start: '09:00', end: '21:00', gapMin: 120 } } } });
  return A.alarmDueInfo(alarm({ time: '09:00' }), s, at(2026, 12, 21, 11, 0, 20), 180000).time === '11:00' && A.alarmDueInfo(alarm({ time: '09:00' }), s, at(2026, 12, 21, 10, 0, 20), 180000) === null;
})());
check('every-other-week alarm skips the week between', (() => {
  const s = side({ extra: { a1: { altWeek: '2026-12-21' } } });
  return A.alarmDueInfo(alarm(), s, at(2026, 12, 21, 8, 0, 30), 180000) !== null && A.alarmDueInfo(alarm(), s, at(2026, 12, 28, 8, 0, 30), 180000) === null && A.alarmDueInfo(alarm(), s, at(2027, 1, 4, 8, 0, 30), 180000) !== null;
})());
check('end date stops the alarm after that day', (() => {
  const s = side({ extra: { a1: { endDate: '2026-12-21' } } });
  return A.alarmDueInfo(alarm(), s, at(2026, 12, 21, 8, 0, 30), 180000) !== null && A.alarmDueInfo(alarm(), s, at(2026, 12, 22, 8, 0, 30), 180000) === null;
})());
check('day-off exception skips only that date', (() => {
  const s = side({ extra: { a1: { offDates: ['2026-12-21'] } } });
  return A.alarmDueInfo(alarm(), s, at(2026, 12, 21, 8, 0, 30), 180000) === null && A.alarmDueInfo(alarm(), s, at(2026, 12, 22, 8, 0, 30), 180000) !== null;
})());
check('alarmDayAllowed rejects bad dates', A.alarmDayAllowed(alarm(), {}, null) === false && A.alarmDayAllowed(alarm(), {}, new Date('x')) === false);
check('chosen weekdays limit interval occurrences too', (() => {
  const s = side({ extra: { a1: { interval: { start: '09:00', end: '21:00', gapMin: 120 } } } });
  return A.alarmOccurrencesOnDay(alarm({ days: [2] }), s.extra.a1, at(2026, 12, 21, 0, 0)).length === 0 && A.alarmOccurrencesOnDay(alarm({ days: [2] }), s.extra.a1, at(2026, 12, 22, 0, 0)).length === 7;
})());

/* ---------- 4, 8-9. Skip next and pause ---------- */

check('pause until tomorrow blocks today and resumes on the next day', (() => {
  const s = side({ pause: { until: at(2026, 12, 22, 0, 0).getTime() } });
  return A.alarmDueInfo(alarm(), s, at(2026, 12, 21, 8, 0, 30), 180000) === null && A.alarmDueSlot(alarm(), s, at(2026, 12, 22, 8, 0, 30), 180000) === '2026-11-22 08:00';
})());
check('nextOccurrence starts after the pause ends', (() => {
  const s = side({ pause: { until: at(2026, 12, 21, 9, 0).getTime() } });
  const occ = A.nextOccurrence(alarm(), s, at(2026, 12, 21, 7, 0).getTime());
  return occ && occ.ms === at(2026, 12, 22, 8, 0).getTime();
})());
check('skip next ignores one ring and shows the one after', (() => {
  const s = side({ skip: { a1: at(2026, 12, 22, 8, 0).getTime() } });
  const occ = A.nextOccurrence(alarm(), s, at(2026, 12, 21, 9, 0).getTime());
  return A.alarmDueInfo(alarm(), s, at(2026, 12, 22, 8, 0, 20), 180000) === null && occ && occ.ms === at(2026, 12, 23, 8, 0).getTime();
})());
check('nextOccurrence returns null for disabled or past one-time alarms', A.nextOccurrence(alarm({ enabled: false }), side(), at(2026, 12, 21, 7, 0).getTime()) === null && A.nextOccurrence(alarm(), side({ extra: { a1: { once: '2026-12-20' } } }), at(2026, 12, 21, 7, 0).getTime()) === null);

/* ---------- 2. Missed alarms ---------- */

check('missedBetween finds the 08:00 alarm when back at 09:00', (() => {
  const list = A.missedBetween(alarm(), side(), at(2026, 12, 21, 7, 30).getTime(), at(2026, 12, 21, 9, 0).getTime());
  return list.length === 1 && list[0].time === '08:00' && list[0].slot === '2026-11-21 08:00';
})());
check('missedBetween finds nothing when the alarm was not reached yet', A.missedBetween(alarm(), side(), at(2026, 12, 21, 7, 30).getTime(), at(2026, 12, 21, 7, 59).getTime()).length === 0);
check('missedBetween skips fired, skipped, disabled and off-day slots', (() => {
  const from = at(2026, 12, 21, 7, 0).getTime();
  const to = at(2026, 12, 21, 9, 0).getTime();
  return A.missedBetween(alarm({ lastFired: '2026-11-21 08:00' }), side(), from, to).length === 0
    && A.missedBetween(alarm({ enabled: false }), side(), from, to).length === 0
    && A.missedBetween(alarm(), side({ skip: { a1: at(2026, 12, 21, 8, 0).getTime() } }), from, to).length === 0
    && A.missedBetween(alarm(), side({ extra: { a1: { offDates: ['2026-12-21'] } } }), from, to).length === 0;
})());
check('missedBetween collects several days and stops at the limit', (() => {
  const list = A.missedBetween(alarm(), side(), at(2026, 12, 20, 7, 0).getTime(), at(2026, 12, 22, 9, 0).getTime());
  return list.length === 3 && A.missedBetween(alarm(), side(), at(2026, 12, 20, 7, 0).getTime(), at(2026, 12, 22, 9, 0).getTime(), 2).length === 2;
})());

/* ---------- Next ring label ---------- */

check('nextAlarmText shows weekday, time and wait', A.nextAlarmText(alarm(), side(), at(2026, 12, 21, 7, 0), false) === 'Mon 08:00 · in 1h 0m');
check('nextAlarmText follows the 12 h toggle', A.nextAlarmText(alarm(), side(), at(2026, 12, 21, 7, 0), true) === 'Mon 8:00 AM · in 1h 0m');
check('alarmDaysTextWith describes interval, one-time and limits', (() => {
  const interval = A.alarmDaysTextWith(alarm(), { interval: { start: '09:00', end: '21:00', gapMin: 120 } });
  const once = A.alarmDaysTextWith(alarm(), { once: '2026-12-25' });
  const extra = A.alarmDaysTextWith(alarm({ days: [1, 3] }), { altWeek: '2026-12-21', endDate: '2026-12-31', offDates: ['2026-12-23'] });
  return interval === 'every 2 h from 09:00 to 21:00' && once === 'once on Fri, Dec 25' && extra === 'Mon Wed · every 2 weeks · until Thu, Dec 31 · 1 day off';
})());
check('alarmMetaText shows paused states and the next ring', (() => {
  const paused = A.alarmMetaText(alarm({ enabled: false }), side(), at(2026, 12, 21, 7, 0), false);
  const all = A.alarmMetaText(alarm(), side({ pause: { until: at(2026, 12, 22, 0, 0).getTime() } }), at(2026, 12, 21, 7, 0), false);
  const normal = A.alarmMetaText(alarm(), side(), at(2026, 12, 21, 7, 0), false);
  return paused.indexOf('Paused · 08:00') === 0 && all.indexOf('Paused (all alarms)') === 0 && normal.indexOf('Next: Mon 08:00 · in 1h 0m') > 0;
})());

/* ---------- 14, 15, 19. Adding: batch, CSV, duplicates ---------- */

check('parseAlarmBatch reads one-per-line, comma lists and names', (() => {
  const p = A.parseAlarmBatch('07:00 Wake\n12:30, Gym\n18:00, 19:30\n08:00 - Tea\n19:00 Dinner with Sam, Alex\nbad\n25:00 nope');
  return p.rows.length === 6 && p.rows[0].time === '07:00' && p.rows[0].label === 'Wake'
    && p.rows[1].time === '12:30' && p.rows[1].label === 'Gym'
    && p.rows[2].time === '18:00' && p.rows[3].time === '19:30'
    && p.rows[4].time === '08:00' && p.rows[4].label === 'Tea'
    && p.rows[5].label === 'Dinner with Sam, Alex' && p.skipped.length === 2;
})());
check('presets include five ready alarm times', A.PRESETS.length === 5 && A.PRESETS.every((p) => A.parseHHMM(p.time) != null && p.label));
check('parseAlarmCsv reads quoted notes, days, urgency and sound', (() => {
  const p = A.parseAlarmCsv('time,label,note,days,urgency,sound\n06:45, Wake up, "Time, now", Mon|Wed, alert, chime\n07:00, Tea, "", daily, loud, x\nxx, bad');
  return p.rows.length === 2 && p.rows[0].note === 'Time, now' && p.rows[0].days.join() === '1,3' && p.rows[0].urgency === 'alert' && p.rows[0].sound === 'chime'
    && p.rows[1].days.length === 0 && p.rows[1].urgency === '' && p.errors.length === 1 && p.errors[0].line === 4;
})());
check('findDuplicateAlarm matches time and days, ignoring day order and every-day style', (() => {
  const list = [alarm({ id: 'x', time: '08:00', days: [1, 3] }), alarm({ id: 'y', time: '09:00', days: [] })];
  return A.findDuplicateAlarm(list, side(), '08:00', [3, 1], null).id === 'x'
    && A.findDuplicateAlarm(list, side(), '09:00', [0, 1, 2, 3, 4, 5, 6], null).id === 'y'
    && A.findDuplicateAlarm(list, side(), '08:00', [1], null) === null
    && A.findDuplicateAlarm(list, side(), '10:00', [], null) === null;
})());
check('duplicate check separates one-time dates and interval alarms', (() => {
  const only = alarm({ id: 'o1', time: '08:00' });
  const s = side({ extra: { o1: { once: '2026-12-25' } } });
  return A.findDuplicateAlarm([only], s, '08:00', [], { once: '2026-12-25' }) !== null
    && A.findDuplicateAlarm([only], s, '08:00', [], { once: '2026-12-26' }) === null
    && A.findDuplicateAlarm([only], s, '08:00', [], { interval: { start: '08:00', end: '12:00', gapMin: 60 } }) === null;
})());

/* ---------- 20-22. Export, share text ---------- */

check('alarmExportJson writes format, version and side extras', (() => {
  const s = side({ extra: { a1: { once: '2026-12-25', quietBypass: true } } });
  const text = A.alarmExportJson([alarm()], s, at(2026, 12, 21, 7, 0));
  const data = JSON.parse(text);
  return data.format === 'overlay-alarms' && data.version === 1 && data.alarms.length === 1 && data.alarms[0].extra.once === '2026-12-25' && data.alarms[0].extra.quietBypass === true && data.exportedAt === at(2026, 12, 21, 7, 0).toISOString();
})());
check('alarmShareText lists sorted alarms with days and paused state', (() => {
  const text = A.alarmShareText([alarm({ time: '08:00', label: 'Wake' }), alarm({ id: 'b', time: '06:30', label: 'Run', enabled: false, days: [1, 3] })], side(), at(2026, 12, 21), false);
  const lines = text.split('\n');
  return lines[0] === 'Overlay alarm schedule (2)' && lines[1].indexOf('- 06:30 Run — Mon Wed') === 0 && lines[1].indexOf('paused') > 0 && lines[2].indexOf('- 08:00 Wake — every day') === 0;
})());

/* ---------- 26. Convert to reminder ---------- */

check('buildReminderFromAlarm makes a daily reminder at the next ring', (() => {
  const r = A.buildReminderFromAlarm(alarm(), side(), at(2026, 12, 21, 7, 0));
  return r && r.text === 'Wake' && r.repeat.type === 'daily' && r.nextDue === at(2026, 12, 21, 8, 0).toISOString() && r.urgency === '' && S.normalizeReminder(r).text === 'Wake';
})());
check('buildReminderFromAlarm keeps chosen weekdays as a custom repeat', (() => {
  const r = A.buildReminderFromAlarm(alarm({ days: [1, 3] }), side(), at(2026, 12, 21, 7, 0));
  return r && r.repeat.type === 'custom' && r.repeat.weekdays.join() === '1,3';
})());
check('buildReminderFromAlarm uses no repeat for one-time and interval alarms', (() => {
  const once = A.buildReminderFromAlarm(alarm(), side({ extra: { a1: { once: '2026-12-25' } } }), at(2026, 12, 21, 7, 0));
  const interval = A.buildReminderFromAlarm(alarm(), side({ extra: { a1: { interval: { start: '09:00', end: '21:00', gapMin: 120 } } } }), at(2026, 12, 21, 7, 0));
  return once.repeat.type === 'none' && once.nextDue === at(2026, 12, 25, 8, 0).toISOString() && interval.repeat.type === 'none';
})());

/* ---------- 18. Ring history and dismiss streak ---------- */

check('pushRing keeps the newest 10 rings without touching the input', (() => {
  const input = [];
  let out = [];
  for (let i = 1; i <= 12; i += 1) out = A.pushRing(out, { at: i }, 10);
  const first = A.pushRing(input, { at: 1 }, 10);
  return out.length === 10 && out[0].at === 12 && out[9].at === 3 && input.length === 0 && first.length === 1;
})());
check('nextStreak counts consecutive days and resets after a gap', (() => {
  const day1 = { count: 1, lastDay: '2026-12-20' };
  return A.nextStreak(null, '2026-12-20', '2026-12-19').count === 1
    && A.nextStreak(day1, '2026-12-21', '2026-12-20').count === 2
    && A.nextStreak({ count: 2, lastDay: '2026-12-21' }, '2026-12-21', '2026-12-20').count === 2
    && A.nextStreak({ count: 5, lastDay: '2026-12-19' }, '2026-12-21', '2026-12-20').count === 1;
})());

/* ---------- 16. Alarm tab badge count ---------- */

check('alarmBadgeCount counts enabled alarms and hides during a pause', (() => {
  const list = [alarm({ id: 'a' }), alarm({ id: 'b' }), alarm({ id: 'c', enabled: false })];
  return A.alarmBadgeCount(list, side(), at(2026, 12, 21, 7, 0).getTime()) === 2
    && A.alarmBadgeCount(list, side({ pause: { until: at(2026, 12, 22, 0, 0).getTime() } }), at(2026, 12, 21, 7, 0).getTime()) === 0
    && A.alarmBadgeCount([], side(), Date.now()) === 0;
})());

/* ---------- 24. Volume ramp ---------- */

check('ringFactor ramps from soft to full and clamps', A.ringFactor(0, 2000) === 0.35 && A.ringFactor(1000, 2000) === 0.675 && A.ringFactor(5000, 2000) === 1 && A.ringFactor(500, 0) === 1);

/* ---------- Report ---------- */

let failed = 0;
results.forEach((r) => {
  if (!r.ok) failed += 1;
});
if (failed) {
  results.filter((r) => !r.ok).forEach((r) => console.log('FAIL: ' + r.name + (r.detail !== undefined ? ' — ' + JSON.stringify(r.detail) : '')));
}
console.log(`OK: ${results.length - failed}/${results.length} checks passed (alarm).`);
process.exit(failed ? 1 : 0);
