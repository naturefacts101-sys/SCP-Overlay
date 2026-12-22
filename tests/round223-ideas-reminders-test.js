'use strict';

/* Overlay 2.23 Good/Great ideas add-on: Reminders checks.
   Run: node tests/round223-ideas-reminders-test.js */

const fs = require('fs');
const vm = require('vm');

const ctx = { window: {}, console, Date, Math, JSON, Number, String, Array, Object, Set, Map, RegExp, Error, Promise, parseFloat, parseInt, isNaN, setTimeout, clearTimeout };
const store = {};
ctx.window.localStorage = {
  getItem: (k) => (Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null),
  setItem: (k, v) => { store[k] = String(v); },
  removeItem: (k) => { delete store[k]; },
  clear: () => { Object.keys(store).forEach((k) => delete store[k]); },
};
vm.createContext(ctx);
['app/shared.js', 'app/overhaul-core.js', 'app/ideas-kit.js', 'app/ideas-reminders.js'].forEach((file) => {
  vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, { filename: file });
});
const A = ctx.window.OverlayIdeasReminders;
const S = ctx.window.OverlayShared;
const OH = ctx.window.OverlayOverhaul;
const K = ctx.window.OverlayIdeasKit;

const results = [];
const check = (name, cond, detail) => results.push({ name, ok: Boolean(cond), detail: cond ? undefined : detail });
const D = (y, mo, d, h = 9, mi = 0) => new Date(y, mo - 1, d, h, mi, 0, 0);
const iso = (y, mo, d, h = 9, mi = 0) => D(y, mo, d, h, mi).toISOString();
const baseRem = (over) => Object.assign({ id: 'r1', text: 'Test', due: iso(2026, 1, 1, 9), repeat: { type: 'none', weekdays: [], monthDays: [] }, delivery: 'time' }, over || {});
const sameMs = (date, y, mo, d, h = 9, mi = 0) => Boolean(date) && date.getTime() === D(y, mo, d, h, mi).getTime();
const icsUtc = (date) => {
  const p = (n) => String(n).padStart(2, '0');
  return `${date.getUTCFullYear()}${p(date.getUTCMonth() + 1)}${p(date.getUTCDate())}T${p(date.getUTCHours())}${p(date.getUTCMinutes())}${p(date.getUTCSeconds())}Z`;
};

/* ---------- Tags, extra options, times ---------- */

check('hashtags become lower-case unique tags', JSON.stringify(A.hashtagsFromText('Pay #rent and #Money #rent now')) === JSON.stringify(['rent', 'money']));
check('hashtags ignore plain words and mid-word hashes', A.hashtagsFromText('no tags, email a#b here').length === 0 && A.hashtagsFromText('#a #b #c #d #e #f #g #h #i #j').length === 8);
check('extra options normalize', (() => {
  const ex = A.normalizeExtra({ pinned: true, quiet: true, showWhileAway: true, headsUp: false, snoozeMinutes: 15, tags: ['#Rent', 'rent', 5], repeatType: 'everyDays', everyDays: 999, until: '2027-01-31', skip: [iso(2026, 1, 2), 'bad', iso(2026, 1, 2)] });
  return ex.pinned === true && ex.quiet === true && ex.showWhileAway === true && ex.headsUp === false && ex.snoozeMinutes === 15 && ex.tags.length === 1 && ex.tags[0] === 'rent' && ex.repeatType === 'everyDays' && ex.everyDays === 365 && ex.until === '2027-01-31' && ex.skip.length === 1;
})());
check('extra options drop bad values', (() => {
  const ex = A.normalizeExtra({ repeatType: 'nope', everyDays: 'x', until: '2026-02-30', snoozeMinutes: 0, tags: 'x', skip: 'x' });
  return !ex.repeatType && !ex.until && !ex.snoozeMinutes && !ex.tags && !ex.skip && JSON.stringify(A.normalizeExtra(null)) === '{}';
})());
check('multi-time rule falls back to 09:00 when times are bad', JSON.stringify(A.normalizeExtra({ repeatType: 'multiTime', times: '99:99' }).times) === JSON.stringify(['09:00']));
check('parseTimes cleans, sorts and limits times', JSON.stringify(A.parseTimes('21:00, 9:05 09:00;bad 25:00')) === JSON.stringify(['09:00', '09:05', '21:00']) && A.parseTimes('09:00,10:00,11:00,12:00,13:00,14:00,15:00').length === 6);
check('localInput writes a datetime-local value', A.localInput(D(2026, 1, 5, 8, 7)) === '2026-01-05T08:07');
check('validDateKey accepts real dates only', A.validDateKey('2026-02-28') === true && A.validDateKey('2026-02-30') === false && A.validDateKey('x') === false);

/* ---------- Next due: base rules ---------- */

check('daily next due', sameMs(A.baseNextOccurrence(baseRem({ repeat: { type: 'daily', weekdays: [], monthDays: [] } }), D(2026, 1, 1, 10).getTime()), 2026, 1, 2, 9));
check('weekly next due', sameMs(A.baseNextOccurrence(baseRem({ repeat: { type: 'weekly', weekdays: [], monthDays: [] } }), D(2026, 1, 1, 10).getTime()), 2026, 1, 8, 9));
check('biweekly next due', sameMs(A.baseNextOccurrence(baseRem({ repeat: { type: 'biweekly', weekdays: [], monthDays: [] } }), D(2026, 1, 1, 10).getTime()), 2026, 1, 15, 9));
check('monthly next due clamps the day', sameMs(A.baseNextOccurrence(baseRem({ due: iso(2026, 1, 31, 9), repeat: { type: 'monthly', weekdays: [], monthDays: [] } }), D(2026, 1, 31, 10).getTime()), 2026, 2, 28, 9));
check('custom weekdays next due', sameMs(A.baseNextOccurrence(baseRem({ repeat: { type: 'custom', weekdays: [1, 3], monthDays: [] } }), D(2026, 1, 1, 10).getTime()), 2026, 1, 5, 9));
check('custom month days next due', sameMs(A.baseNextOccurrence(baseRem({ repeat: { type: 'custom', weekdays: [], monthDays: [15] } }), D(2026, 1, 1, 10).getTime()), 2026, 1, 15, 9));
check('no repeat returns the base due', sameMs(A.baseNextOccurrence(baseRem({}), D(2026, 1, 1, 10).getTime()), 2026, 1, 1, 9));

/* ---------- Next due: extra rules, end date, skips ---------- */

check('every 3 days from the same morning', sameMs(A.computeNextWithRules(baseRem({}), D(2026, 1, 1, 10).getTime(), { repeatType: 'everyDays', everyDays: 3 }), 2026, 1, 4, 9));
check('every 3 days is strictly after the given time', sameMs(A.computeNextWithRules(baseRem({}), D(2026, 1, 4, 9).getTime(), { repeatType: 'everyDays', everyDays: 3 }), 2026, 1, 7, 9));
check('every 1 day equals daily', sameMs(A.computeNextWithRules(baseRem({}), D(2026, 1, 1, 10).getTime(), { repeatType: 'everyDays', everyDays: 1 }), 2026, 1, 2, 9));
check('yearly repeats on the same month and day', sameMs(A.computeNextWithRules(baseRem({ due: iso(2026, 12, 21, 9) }), D(2026, 12, 21, 10).getTime(), { repeatType: 'yearly' }), 2027, 12, 21, 9));
check('yearly from 29 Feb falls on 28 Feb', sameMs(A.computeNextWithRules(baseRem({ due: iso(2024, 2, 29, 9) }), D(2024, 3, 1, 0).getTime(), { repeatType: 'yearly' }), 2025, 2, 28, 9) && sameMs(A.computeNextWithRules(baseRem({ due: iso(2024, 2, 29, 9) }), D(2025, 2, 28, 10).getTime(), { repeatType: 'yearly' }), 2026, 2, 28, 9));
check('first Monday of the month', sameMs(A.computeNextWithRules(baseRem({}), D(2026, 1, 1, 8).getTime(), { repeatType: 'firstMonday' }), 2026, 1, 5, 9) && sameMs(A.computeNextWithRules(baseRem({}), D(2026, 1, 5, 10).getTime(), { repeatType: 'firstMonday' }), 2026, 2, 2, 9));
check('first Monday never lands before the start date', sameMs(A.computeNextWithRules(baseRem({ due: iso(2026, 1, 10, 9) }), D(2026, 1, 10, 8).getTime(), { repeatType: 'firstMonday' }), 2026, 2, 2, 9));
check('several times a day: next time slot', sameMs(A.computeNextWithRules(baseRem({ due: iso(2026, 1, 1, 8) }), D(2026, 1, 1, 8).getTime(), { repeatType: 'multiTime', times: ['09:00', '21:00'] }), 2026, 1, 1, 9));
check('several times a day: after the first slot comes the second', sameMs(A.computeNextWithRules(baseRem({ due: iso(2026, 1, 1, 8) }), D(2026, 1, 1, 9, 30).getTime(), { repeatType: 'multiTime', times: ['09:00', '21:00'] }), 2026, 1, 1, 21));
check('several times a day: after the last slot comes tomorrow', sameMs(A.computeNextWithRules(baseRem({ due: iso(2026, 1, 1, 8) }), D(2026, 1, 1, 21, 30).getTime(), { repeatType: 'multiTime', times: ['09:00', '21:00'] }), 2026, 1, 2, 9));
check('repeat end date includes the whole last day', sameMs(A.computeNextWithRules(baseRem({}), D(2026, 1, 7, 10).getTime(), { repeatType: 'everyDays', everyDays: 3, until: '2026-01-10' }), 2026, 1, 10, 9) && A.computeNextWithRules(baseRem({}), D(2026, 1, 10, 10).getTime(), { repeatType: 'everyDays', everyDays: 3, until: '2026-01-10' }) === null);
check('repeat end date applies to the built-in repeats too', A.computeNextWithRules(baseRem({ repeat: { type: 'daily', weekdays: [], monthDays: [] } }), D(2026, 1, 5, 10).getTime(), { until: '2026-01-05' }) === null);
check('skipping one occurrence moves to the next', sameMs(A.computeNextWithRules(baseRem({ repeat: { type: 'daily', weekdays: [], monthDays: [] } }), D(2026, 1, 1, 10).getTime(), { skip: [iso(2026, 1, 2)] }), 2026, 1, 3, 9));
check('skipping every remaining occurrence returns null', A.computeNextWithRules(baseRem({ repeat: { type: 'daily', weekdays: [], monthDays: [] } }), D(2026, 1, 1, 10).getTime(), { skip: [iso(2026, 1, 2), iso(2026, 1, 3)], until: '2026-01-03' }) === null);
check('scheduling extras are detected', A.hasSchedulingExtra({ pinned: true }) === false && A.hasSchedulingExtra({ everyDays: 3 }) === false && A.hasSchedulingExtra({ repeatType: 'yearly' }) === true && A.hasSchedulingExtra({ until: '2026-02-01' }) === true && A.hasSchedulingExtra({ skip: [iso(2026, 1, 2)] }) === true);
check('isRepeating covers base and extra rules', A.isRepeating({ repeat: { type: 'daily' } }, {}) === true && A.isRepeating({ repeat: { type: 'none' } }, { repeatType: 'yearly' }) === true && A.isRepeating({ repeat: { type: 'none' } }, { pinned: true }) === false);

/* ---------- Labels and weekday map ---------- */

check('repeatLabel names each rule', A.repeatLabel({ type: 'daily', weekdays: [], monthDays: [] }, {}) === 'Daily' && A.repeatLabel({ type: 'biweekly', weekdays: [], monthDays: [] }, {}) === 'Every 2 weeks' && A.repeatLabel({ type: 'custom', weekdays: [1, 3], monthDays: [] }, {}) === 'Every Mon + Wed' && A.repeatLabel({ type: 'none' }, {}) === '');
check('repeatLabel names extra rules and the end date', A.repeatLabel({ type: 'daily' }, { repeatType: 'everyDays', everyDays: 3, until: '2027-01-01' }) === 'Every 3 days · until 2027-01-01' && A.repeatLabel({ type: 'daily' }, { repeatType: 'yearly' }) === 'Yearly' && A.repeatLabel({ type: 'daily' }, { repeatType: 'firstMonday' }) === 'First Monday each month' && A.repeatLabel({ type: 'daily' }, { repeatType: 'multiTime', times: ['09:00', '21:00'] }) === 'Daily at 09:00, 21:00');
check('weekday map marks custom weekdays', (() => {
  const map = A.weekdayMap({ type: 'custom', weekdays: [1, 3], monthDays: [] }, {});
  return map && map.days.length === 7 && map.days.filter((d) => d.on).map((d) => d.d).join(',') === '1,3' && map.label.includes('Mon') && map.label.includes('Wed');
})());
check('weekday map marks first Monday; daily has no map', (() => {
  const map = A.weekdayMap({ type: 'daily' }, { repeatType: 'firstMonday' });
  return map && map.days.filter((d) => d.on).map((d) => d.d).join(',') === '1' && A.weekdayMap({ type: 'daily' }, {}) === null && A.weekdayMap({ type: 'custom', weekdays: [], monthDays: [15] }, {}) === null;
})());

/* ---------- Quick due, snooze, duplicates ---------- */

check('Later today before 18:00 is today at 18:00', sameMs(A.quickDue('later', D(2026, 12, 21, 10)), 2026, 12, 21, 18));
check('Later today after 18:00 is two hours from now', sameMs(A.quickDue('later', D(2026, 12, 21, 18, 31)), 2026, 12, 21, 20, 35));
check('Tonight before 21:00 is today at 21:00', sameMs(A.quickDue('tonight', D(2026, 12, 21, 10)), 2026, 12, 21, 21));
check('Tonight after 21:00 is two hours from now', sameMs(A.quickDue('tonight', D(2026, 12, 21, 21, 31)), 2026, 12, 21, 23, 35));
check('Tomorrow 9:00 chip', sameMs(A.quickDue('tomorrow', D(2026, 12, 21, 23)), 2026, 12, 22, 9));
check('Mon 9:00 chip picks the next Monday', sameMs(A.quickDue('monday', D(2026, 12, 20, 10)), 2026, 12, 21, 9) && sameMs(A.quickDue('monday', D(2026, 12, 21, 8)), 2026, 12, 21, 9) && sameMs(A.quickDue('monday', D(2026, 12, 21, 10)), 2026, 12, 28, 9));
check('tomorrowAt sets tomorrow at the chosen time', sameMs(A.tomorrowAt(D(2026, 12, 21, 23), 9, 0), 2026, 12, 22, 9));
check('duplicate check matches text and due', (() => {
  const list = [baseRem({ id: 'a', text: 'Pay rent', due: iso(2026, 1, 1, 9) }), baseRem({ id: 'b', text: 'Call mom', due: null })];
  return Boolean(A.findDuplicate(list, '  pay   RENT ', iso(2026, 1, 1, 9))) && A.findDuplicate(list, 'Pay rent', iso(2026, 1, 2, 9)) === null && Boolean(A.findDuplicate(list, 'call mom', null)) && A.findDuplicate(list, 'other', null) === null && A.findDuplicate(list, '', null) === null;
})());

/* ---------- Heads-up, due list, missed summary, digest ---------- */

check('heads-up fires inside ten minutes', (() => {
  const now = D(2026, 1, 1, 8, 51).getTime();
  const rem = baseRem({ nextDue: D(2026, 1, 1, 9, 0).toISOString() });
  const plan = A.headsupPlan(rem, {}, now, null);
  return plan && plan.minutes === 9 && plan.slot === rem.nextDue;
})());
check('heads-up stays quiet outside the window', (() => {
  const rem = baseRem({ nextDue: D(2026, 1, 1, 9, 0).toISOString() });
  return A.headsupPlan(rem, {}, D(2026, 1, 1, 8, 48).getTime(), null) === null && A.headsupPlan(rem, {}, D(2026, 1, 1, 9, 1).getTime(), null) === null;
})());
check('heads-up skips sent slots, quiet, disabled and done reminders', (() => {
  const rem = baseRem({ nextDue: D(2026, 1, 1, 9, 0).toISOString() });
  const now = D(2026, 1, 1, 8, 55).getTime();
  return A.headsupPlan(rem, {}, now, rem.nextDue) === null && A.headsupPlan(rem, { quiet: true }, now, null) === null && A.headsupPlan(rem, { headsUp: false }, now, null) === null && A.headsupPlan(baseRem({ done: true, nextDue: rem.nextDue }), {}, now, null) === null;
})());
check('dueReminders lists overdue reminders and skips handled ones', (() => {
  const now = D(2026, 1, 1, 10).getTime();
  const list = [
    baseRem({ id: 'due', nextDue: iso(2026, 1, 1, 9) }),
    baseRem({ id: 'future', nextDue: iso(2026, 1, 1, 11) }),
    baseRem({ id: 'notified', nextDue: iso(2026, 1, 1, 9), notified: true }),
    baseRem({ id: 'done', nextDue: iso(2026, 1, 1, 9), done: true }),
    baseRem({ id: 'none', nextDue: null }),
  ];
  const ids = A.dueReminders(list, {}, now, { away: false, idleChecked: true }).map((r) => r.id);
  return ids.join(',') === 'due';
})());
check('return delivery waits while away unless it is always-shown', (() => {
  const now = D(2026, 1, 1, 10).getTime();
  const list = [baseRem({ id: 'ret', delivery: 'return', nextDue: iso(2026, 1, 1, 9) })];
  return A.dueReminders(list, {}, now, { away: true, idleChecked: true }).length === 0 && A.dueReminders(list, {}, now, { away: false, idleChecked: true }).length === 1 && A.dueReminders(list, {}, now, { away: false, idleChecked: false }).length === 0 && A.dueReminders(list, { ret: { showWhileAway: true } }, now, { away: true, idleChecked: true }).length === 1;
})());
check('missed summary groups two or more after a gap', A.shouldSummarizeMissed(2, { first: true }) === true && A.shouldSummarizeMissed(1, { first: true }) === false && A.shouldSummarizeMissed(2, { first: false, gapMs: 500 }) === false && A.shouldSummarizeMissed(2, { first: false, gapMs: 180000 }) === true && A.shouldSummarizeMissed(3, { gapMs: 120001 }) === true && A.shouldSummarizeMissed(3, { gapMs: 120000 }) === false);
check('digest fires once a day at the chosen hour', (() => {
  const at9 = D(2026, 12, 21, 9, 0).getTime();
  const at859 = D(2026, 12, 21, 8, 59).getTime();
  return A.digestDue({ digestEnabled: false, digestHour: 9 }, at9) === false && A.digestDue({ digestEnabled: true, digestHour: 9 }, at859) === false && A.digestDue({ digestEnabled: true, digestHour: 9 }, at9) === true && A.digestDue({ digestEnabled: true, digestHour: 9, digestLast: K.dayKey(at9) }, at9) === false && A.digestDue({ digestEnabled: true, digestHour: 9, digestLast: '2026-12-20' }, at9) === true && A.digestDue({ digestEnabled: true }, at859) === false;
})());
check('remindersOnDay lists active reminders for the day in time order', (() => {
  const list = [
    baseRem({ id: 'late', nextDue: iso(2026, 12, 21, 18) }),
    baseRem({ id: 'early', nextDue: iso(2026, 12, 21, 8) }),
    baseRem({ id: 'done', nextDue: iso(2026, 12, 21, 9), done: true }),
    baseRem({ id: 'other', nextDue: iso(2026, 12, 22, 9) }),
  ];
  return A.remindersOnDay(list, '2026-12-21', {}).map((r) => r.id).join(',') === 'early,late';
})());

/* ---------- Templates, palette capture, notes, builder ---------- */

check('rent template starts on the next 1st at 09:00', (() => {
  const plan = A.templatePlan('rent', D(2026, 12, 21, 10));
  const today = A.templatePlan('rent', D(2027, 1, 1, 8));
  return plan.text === 'Pay rent' && plan.dueLocal === '2027-01-01T09:00' && plan.selectRepeat === 'monthly' && Object.keys(plan.extra).length === 0 && today.dueLocal === '2027-01-01T09:00';
})());
check('plants template repeats every 3 days', (() => {
  const plan = A.templatePlan('plants', D(2026, 12, 21, 10));
  return plan.text === 'Water plants' && plan.dueLocal === '2026-12-22T09:00' && plan.selectRepeat === 'daily' && plan.extra.repeatType === 'everyDays' && plan.extra.everyDays === 3;
})());
check('medicine and bins templates set the right times', (() => {
  const med = A.templatePlan('medicine', D(2026, 12, 21, 10));
  const bins = A.templatePlan('bins', D(2026, 12, 21, 10));
  const binsLate = A.templatePlan('bins', D(2026, 12, 22, 20));
  return med.dueLocal === '2026-12-22T08:00' && med.selectRepeat === 'daily' && bins.dueLocal === '2026-12-22T19:00' && bins.selectRepeat === 'weekly' && binsLate.dueLocal === '2026-12-29T19:00' && A.templatePlan('nope', D(2026, 12, 21, 10)) === null;
})());
check('remind: capture reads the task and the date', (() => {
  const now = D(2026, 12, 21, 10);
  const one = A.parseRemindCapture('remind: pay rent tomorrow 9am', now, OH.parseNaturalDate);
  const two = A.parseRemindCapture('remind: call mom @fri 18:00', now, OH.parseNaturalDate);
  const three = A.parseRemindCapture('remind: buy milk', now, OH.parseNaturalDate);
  return one.kind === 'remind' && one.text === 'pay rent' && Date.parse(one.due) === D(2026, 12, 22, 9).getTime() && two.text === 'call mom' && Date.parse(two.due) === D(2026, 12, 25, 18).getTime() && three.text === 'buy milk' && three.due === null;
})());
check('remind: capture handles empty text and non-remind queries', (() => {
  const now = D(2026, 12, 21, 10);
  const empty = A.parseRemindCapture('remind:', now, OH.parseNaturalDate);
  const long = A.parseRemindCapture('remind: ' + 'a'.repeat(200), now, OH.parseNaturalDate);
  return empty.kind === 'remind' && Boolean(empty.error) && empty.text === '' && long.text.length === 120 && A.parseRemindCapture('note: hello', now, OH.parseNaturalDate) === null;
})());
check('palette reminder matches search text and repeat words', (() => {
  const list = [
    baseRem({ id: 'a', text: 'Pay rent', due: iso(2027, 1, 1, 9) }),
    baseRem({ id: 'b', text: 'Water plants', due: iso(2026, 12, 22, 9), repeat: { type: 'daily', weekdays: [], monthDays: [] } }),
    baseRem({ id: 'c', text: 'Old rent note', done: true, due: iso(2026, 12, 20, 9) }),
  ];
  const byRent = A.paletteReminderMatches(list, 'rent', {});
  const byRepeat = A.paletteReminderMatches(list, 'plants daily', {});
  return byRent.length === 1 && byRent[0].id === 'a' && byRepeat.length === 1 && byRepeat[0].id === 'b' && byRepeat[0].due === iso(2026, 12, 22, 9) && A.paletteReminderMatches(list, 'remind: rent', {}).length === 0 && A.paletteReminderMatches(list, '', {}).length === 0 && A.paletteReminderMatches(list, 'zzz', {}).length === 0;
})());
check('reminder note lists due, repeat and tags', (() => {
  const note = A.reminderNote(baseRem({ text: 'Pay #rent', repeat: { type: 'daily', weekdays: [], monthDays: [] }, nextDue: iso(2026, 1, 1, 9) }), {});
  return note.title === 'Pay #rent' && note.body.split('\n')[0] === 'Due: 2026-01-01 09:00' && note.body.includes('Repeat: Daily') && note.body.includes('Tags: #rent');
})());
check('buildReminder keeps a one-time due', (() => {
  const rem = A.buildReminder({ text: 'One', due: iso(2026, 1, 1, 9), repeat: { type: 'none' } }, {}, D(2026, 12, 21, 10).getTime(), S);
  return rem && rem.nextDue === iso(2026, 1, 1, 9) && rem.repeat.type === 'none' && rem.done === false && typeof rem.id === 'string' && rem.id.length > 0;
})());
check('buildReminder computes the next daily repeat', (() => {
  const rem = A.buildReminder({ text: 'Daily', due: iso(2026, 12, 20, 9), repeat: { type: 'daily' } }, {}, D(2026, 12, 21, 10).getTime(), S);
  return rem && rem.nextDue === iso(2026, 12, 22, 9);
})());
check('buildReminder uses the every-3-days rule and keeps the daily base', (() => {
  const rem = A.buildReminder({ text: 'Plants', due: iso(2026, 12, 20, 9), repeat: { type: 'none' } }, { repeatType: 'everyDays', everyDays: 3 }, D(2026, 12, 21, 10).getTime(), S);
  return rem && rem.repeat.type === 'daily' && rem.nextDue === iso(2026, 12, 23, 9);
})());
check('buildReminder handles several times a day and an ended repeat', (() => {
  const multi = A.buildReminder({ text: 'Dose', due: iso(2026, 12, 20, 8), repeat: { type: 'none' } }, { repeatType: 'multiTime', times: ['09:00', '21:00'] }, D(2026, 12, 21, 10).getTime(), S);
  const ended = A.buildReminder({ text: 'Old', due: iso(2026, 1, 1, 9), repeat: { type: 'daily' } }, { until: '2026-01-05' }, D(2026, 2, 1, 10).getTime(), S);
  const noDue = A.buildReminder({ text: 'Someday', due: null, repeat: { type: 'none' } }, {}, D(2026, 12, 21, 10).getTime(), S);
  return multi && multi.nextDue === iso(2026, 12, 21, 21) && ended && ended.nextDue === null && ended.notified === true && noDue && noDue.nextDue === null;
})());

/* ---------- .ics export ---------- */

const icsReminders = [
  baseRem({ id: 'daily1', text: 'Stand up', due: iso(2026, 12, 21, 9), repeat: { type: 'daily', weekdays: [], monthDays: [] } }),
  baseRem({ id: 'bi1', text: 'Bins', due: iso(2026, 12, 22, 19), repeat: { type: 'biweekly', weekdays: [], monthDays: [] } }),
  baseRem({ id: 'week1', text: 'Class', due: iso(2026, 12, 23, 10), repeat: { type: 'custom', weekdays: [1, 3], monthDays: [] } }),
  baseRem({ id: 'month1', text: 'Rent', due: iso(2027, 1, 1, 9), repeat: { type: 'monthly', weekdays: [], monthDays: [] } }),
  baseRem({ id: 'days3', text: 'Plants', due: iso(2026, 12, 22, 9), repeat: { type: 'daily', weekdays: [], monthDays: [] } }),
  baseRem({ id: 'year1', text: 'Birthday', due: iso(2026, 6, 5, 9), repeat: { type: 'daily', weekdays: [], monthDays: [] } }),
  baseRem({ id: 'mon1', text: 'Report', due: iso(2026, 12, 21, 9), repeat: { type: 'daily', weekdays: [], monthDays: [] } }),
  baseRem({ id: 'multi1', text: 'Dose', due: iso(2026, 12, 21, 8), repeat: { type: 'daily', weekdays: [], monthDays: [] } }),
];
const icsExtras = {
  days3: { repeatType: 'everyDays', everyDays: 3, until: '2027-01-15' },
  year1: { repeatType: 'yearly' },
  mon1: { repeatType: 'firstMonday', skip: [iso(2027, 1, 4, 9)] },
  multi1: { repeatType: 'multiTime', times: ['09:00', '21:00'] },
};
const icsText = A.icsFor(icsReminders, icsExtras, D(2026, 12, 21, 10));

check('icsFor writes a valid calendar shell with CRLF', icsText.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:') && icsText.includes('CALSCALE:GREGORIAN') && icsText.trim().endsWith('END:VCALENDAR') && icsText.includes('\r\n'));
check('icsFor makes one event per reminder (plus one per extra time)', (icsText.match(/BEGIN:VEVENT/g) || []).length === icsReminders.length + 1);
check('icsFor writes DTSTART in UTC', (() => {
  const event = icsText.split('BEGIN:VEVENT').find((block) => block.includes('SUMMARY:Stand up'));
  return Boolean(event) && event.includes('DTSTART:' + icsUtc(D(2026, 12, 21, 9))) && event.includes('RRULE:FREQ=DAILY\r\n');
})());
check('icsFor maps the repeat rules', icsText.includes('RRULE:FREQ=WEEKLY;INTERVAL=2') && icsText.includes('RRULE:FREQ=WEEKLY;BYDAY=MO,WE') && icsText.includes('RRULE:FREQ=MONTHLY\r\n') && icsText.includes('RRULE:FREQ=DAILY;INTERVAL=3;UNTIL=20270115T235959Z') && icsText.includes('RRULE:FREQ=YEARLY') && icsText.includes('RRULE:FREQ=MONTHLY;BYDAY=1MO') && icsText.includes('EXDATE:' + icsUtc(D(2027, 1, 4, 9))));
check('icsFor writes both times for a several-times-a-day reminder', (() => {
  const blocks = icsText.split('BEGIN:VEVENT').filter((block) => block.includes('SUMMARY:Dose'));
  return blocks.length === 2 && blocks[0].includes('DTSTART:' + icsUtc(D(2026, 12, 21, 9))) && blocks[1].includes('DTSTART:' + icsUtc(D(2026, 12, 21, 21))) && blocks[0].includes('RRULE:FREQ=DAILY') && blocks[1].includes('RRULE:FREQ=DAILY');
})());
check('icsFor escapes commas, semicolons and new lines in the title', (() => {
  const one = A.icsFor([baseRem({ id: 'x', text: 'Pay, rent; now\nplease', due: iso(2026, 12, 21, 9) })], {}, D(2026, 12, 21, 10));
  return one.includes('SUMMARY:Pay\\, rent\\; now\\nplease');
})());
check('icsFor folds long lines at 74 characters', (() => {
  const long = A.icsFor([baseRem({ id: 'long', text: 'A very long reminder title '.repeat(8), due: iso(2026, 12, 21, 9) })], {}, D(2026, 12, 21, 10));
  const physical = long.split('\r\n');
  return physical.every((line) => line.length <= 75) && physical.some((line) => line.startsWith(' ')) && long.includes('\r\n ');
})());
check('icsFor skips done and undated reminders', (() => {
  const one = A.icsFor([baseRem({ id: 'done', done: true }), baseRem({ id: 'nodue', due: null, nextDue: null })], {}, D(2026, 12, 21, 10));
  return (one.match(/BEGIN:VEVENT/g) || []).length === 0;
})());
check('icsFor uses nextDue for a snoozed one-time reminder', (() => {
  const one = A.icsFor([baseRem({ id: 'snz', due: iso(2026, 12, 20, 9), nextDue: iso(2026, 12, 22, 9) })], {}, D(2026, 12, 21, 10));
  return one.includes('DTSTART:' + icsUtc(D(2026, 12, 22, 9)));
})());

/* ---------- .ics import ---------- */

check('parseIcs reads a simple event', (() => {
  const text = ['BEGIN:VCALENDAR', 'BEGIN:VEVENT', 'SUMMARY:Dentist', 'DTSTART:20261224T140000Z', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const parsed = A.parseIcs(text);
  return parsed.rows.length === 1 && parsed.skipped === 0 && parsed.rows[0].text === 'Dentist' && parsed.rows[0].due === new Date(Date.UTC(2026, 11, 24, 14, 0, 0)).toISOString() && parsed.rows[0].repeat.type === 'none';
})());
check('parseIcs maps yearly, every-N-days, first Monday, custom days and end dates', (() => {
  const ev = (summary, start, rrule) => ['BEGIN:VEVENT', `SUMMARY:${summary}`, `DTSTART:${start}`, rrule ? `RRULE:${rrule}` : '', 'END:VEVENT'].join('\r\n');
  const text = ['BEGIN:VCALENDAR',
    ev('Birthday', '20260605T090000Z', 'FREQ=YEARLY;UNTIL=20301231'),
    ev('Plants', '20261220T090000Z', 'FREQ=DAILY;INTERVAL=3'),
    ev('Report', '20261221T090000Z', 'FREQ=MONTHLY;BYDAY=1MO'),
    ev('Class', '20261223T100000Z', 'FREQ=WEEKLY;BYDAY=MO,WE'),
    ev('Bins', '20261222T190000Z', 'FREQ=WEEKLY;INTERVAL=2'),
    ev('Dates', '20270105T090000Z', 'FREQ=MONTHLY;BYMONTHDAY=1,15'),
    'END:VCALENDAR'].join('\r\n');
  const rows = A.parseIcs(text).rows;
  const by = Object.fromEntries(rows.map((r) => [r.text, r]));
  return rows.length === 6 && by.Birthday.extra.repeatType === 'yearly' && by.Birthday.extra.until === '2030-12-31' && by.Plants.extra.repeatType === 'everyDays' && by.Plants.extra.everyDays === 3 && by.Report.extra.repeatType === 'firstMonday' && by.Class.repeat.type === 'custom' && by.Class.repeat.weekdays.join(',') === '1,3' && by.Bins.repeat.type === 'biweekly' && by.Dates.repeat.type === 'custom' && by.Dates.repeat.monthDays.join(',') === '1,15';
})());
check('parseIcs unfolds lines and unescapes the title', (() => {
  const text = ['BEGIN:VCALENDAR', 'BEGIN:VEVENT', 'SUMMARY:Pay\\, rent\\; now', '  and then', 'DTSTART;VALUE=DATE:20261221', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const parsed = A.parseIcs(text);
  return parsed.rows.length === 1 && parsed.rows[0].text === 'Pay, rent; now and then' && parsed.rows[0].due === D(2026, 12, 21, 9).toISOString();
})());
check('parseIcs reads EXDATE skips and local floating times', (() => {
  const text = ['BEGIN:VEVENT', 'SUMMARY:Stand', 'DTSTART;TZID=Europe/London:20261221T090000', 'RRULE:FREQ=DAILY', `EXDATE:${icsUtc(D(2026, 12, 22, 9))}`, 'END:VEVENT'].join('\r\n');
  const parsed = A.parseIcs(text);
  return parsed.rows.length === 1 && parsed.rows[0].due === D(2026, 12, 21, 9).toISOString() && parsed.rows[0].repeat.type === 'daily' && parsed.rows[0].extra.skip.length === 1 && parsed.rows[0].extra.skip[0] === icsUtc(D(2026, 12, 22, 9)).replace(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/, (m, y, mo, d, h, mi, s) => new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi, +s)).toISOString());
})());
check('parseIcs skips events without a title, start or valid date', (() => {
  const text = ['BEGIN:VEVENT', 'DTSTART:20261221T090000Z', 'END:VEVENT', 'BEGIN:VEVENT', 'SUMMARY:No date', 'END:VEVENT', 'BEGIN:VEVENT', 'SUMMARY:Bad date', 'DTSTART:20260230T090000Z', 'END:VEVENT', 'BEGIN:VEVENT', 'SUMMARY:Good', 'DTSTART:20261221T090000Z', 'END:VEVENT'].join('\r\n');
  const parsed = A.parseIcs(text);
  return parsed.rows.length === 1 && parsed.rows[0].text === 'Good' && parsed.skipped === 3;
})());
check('parseIcs round-trips the exported events', (() => {
  const parsed = A.parseIcs(icsText);
  const texts = parsed.rows.map((r) => r.text);
  return parsed.skipped === 0 && parsed.rows.length === icsReminders.length + 1 && ['Stand up', 'Bins', 'Class', 'Rent', 'Plants', 'Birthday', 'Report', 'Dose'].every((t) => texts.includes(t)) && parsed.rows.some((r) => r.text === 'Class' && r.repeat.type === 'custom' && r.repeat.weekdays.join(',') === '1,3') && parsed.rows.some((r) => r.text === 'Plants' && r.extra.repeatType === 'everyDays' && r.extra.everyDays === 3 && r.extra.until === '2027-01-15');
})());
check('parseIcs handles empty and junk text', A.parseIcs('').rows.length === 0 && A.parseIcs(null).rows.length === 0 && A.parseIcs('hello world').rows.length === 0 && A.parseIcs('BEGIN:VCALENDAR\r\nEND:VCALENDAR').skipped === 0);
check('parseIcsDateValue validates UTC, local, date-only and bad dates', (() => {
  const utc = A.parseIcsDateValue('20261221T090000Z');
  const local = A.parseIcsDateValue('20261221T090000');
  const day = A.parseIcsDateValue('20261221');
  return utc && utc.toISOString() === new Date(Date.UTC(2026, 11, 21, 9)).toISOString() && local && local.getTime() === D(2026, 12, 21, 9).getTime() && day && day.getTime() === D(2026, 12, 21, 9).getTime() && A.parseIcsDateValue('20260230T090000Z') === null && A.parseIcsDateValue('20261301') === null && A.parseIcsDateValue('nope') === null;
})());

/* ---------- Report ---------- */

let failed = 0;
results.forEach((r) => {
  if (!r.ok) failed += 1;
});
if (failed) {
  results.filter((r) => !r.ok).forEach((r) => console.log('FAIL: ' + r.name + (r.detail !== undefined ? ' — ' + JSON.stringify(r.detail) : '')));
}
console.log(`ROUND 2.23 IDEAS REMINDERS TESTS: ${results.length - failed}/${results.length} passed`);
if (!failed) console.log(`OK: ${results.length} checks passed (reminders).`);
process.exit(failed ? 1 : 0);
