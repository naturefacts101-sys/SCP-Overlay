'use strict';

/* 2.23 Good/Great ideas: App-wide checks. Run: node tests/round223-ideas-appwide-test.js */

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
['app/ideas-kit.js', 'app/ideas-appwide.js'].forEach((file) => {
  vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, { filename: file });
});
const A = ctx.window.OverlayIdeasAppwide;

/* ---------- exported surface ---------- */

check('add-on exports its API', Boolean(A) && typeof A.createTabHistory === 'function' && typeof A.traySummary === 'function' && typeof A.createToastDedupe === 'function');
check('constants are exported', A.MAX_TAB_HISTORY === 20 && A.TOAST_WINDOW_MS === 5000 && A.TIMER_FROM_ITEM_MS === 1500000);

/* ---------- time text helpers ---------- */

check('clockText shows minutes and seconds', A.clockText(25 * 60000) === '25:00' && A.clockText(90000) === '01:30' && A.clockText(0) === '00:00');
check('clockText adds hours for long timers', A.clockText(3661000) === '1:01:01');
check('shortLeft shows m:ss and h mm', A.shortLeft(90000) === '1:30' && A.shortLeft(59000) === '0:59' && A.shortLeft(3900000) === '1h 05m');

/* ---------- 1. tab history ---------- */

{
  const h = A.createTabHistory(20);
  A.historyVisit(h, 'hub');
  A.historyVisit(h, 'timer');
  A.historyVisit(h, 'notes');
  A.historyVisit(h, 'stats');
  check('history records the visit chain', h.current === 'stats' && h.past.join(',') === 'hub,timer,notes' && h.future.length === 0);
  check('back goes to notes', A.historyBack(h) === 'notes' && h.current === 'notes' && h.future.join(',') === 'stats');
  check('back again goes to timer', A.historyBack(h) === 'timer' && h.current === 'timer' && h.future.join(',') === 'notes,stats');
  check('forward goes to notes', A.historyForward(h) === 'notes' && h.current === 'notes' && h.past.join(',') === 'hub,timer');
  check('forward again goes to stats', A.historyForward(h) === 'stats' && h.current === 'stats');
  check('forward at the end returns null', A.historyForward(h) === null && h.current === 'stats');
}
{
  const h = A.createTabHistory(20);
  ['hub', 'timer', 'notes', 'stats'].forEach((tab) => A.historyVisit(h, tab));
  A.historyBack(h);
  A.historyBack(h);
  A.historyVisit(h, 'calc');
  check('a new visit clears forward history', h.current === 'calc' && h.future.length === 0 && A.historyForward(h) === null);
  check('after clearing forward the stack keeps the past', h.past.join(',') === 'hub,timer');
  check('back at the start returns null', (() => { const e = A.createTabHistory(20); return A.historyBack(e) === null && A.historyForward(e) === null; })());
  check('the same tab twice is not recorded twice', (() => { const e = A.createTabHistory(20); A.historyVisit(e, 'timer'); A.historyVisit(e, 'timer'); return e.past.length === 0 && e.current === 'timer'; })());
  check('empty tabs are ignored', (() => { const e = A.createTabHistory(20); A.historyVisit(e, ''); A.historyVisit(e, null); return e.current === null && e.past.length === 0; })());
  check('history stack is capped at 20', (() => {
    const e = A.createTabHistory(20);
    A.historyVisit(e, 't0');
    for (let i = 1; i <= 30; i += 1) A.historyVisit(e, 't' + i);
    return e.past.length === 20 && e.past[0] === 't10' && e.past[19] === 't29' && e.current === 't30';
  })());
  check('default cap is 20 when no limit is given', A.createTabHistory().cap === 20 && A.createTabHistory(5).cap === 5);
}

/* ---------- live-region tab announcement ---------- */

check('announcement names the tab', A.tabAnnouncement('stats', {}) === 'Stats tab');
check('announcement adds running timers', A.tabAnnouncement('timer', { runningTimers: 2 }) === 'Timer tab, 2 timers running');
check('announcement uses the singular for one timer', A.tabAnnouncement('timer', { runningTimers: 1 }) === 'Timer tab, 1 timer running');
check('announcement adds due reminders', A.tabAnnouncement('reminders', { dueReminders: 3 }) === 'Reminders tab, 3 due');
check('announcement leaves other tabs plain', A.tabAnnouncement('notes', { runningTimers: 4, dueReminders: 2 }) === 'Notes tab');
check('announcement handles Settings', A.tabAnnouncement('hub', {}) === 'Settings' && A.tabAnnouncement('sound', {}) === 'Settings: Sound tab');
check('announcement has a fallback name', A.tabAnnouncement('unknown', {}) === 'Tab');

/* ---------- 2. palette shortcut cheat sheet ---------- */

{
  const rows = A.cheatRows();
  const keys = rows.map((row) => row.keys);
  const wanted = ['Alt+1', 'Alt+2', 'Alt+3', 'Alt+4', 'Alt+5', 'Alt+6', 'Alt+7', 'Alt+8', 'Alt+9', 'Alt+0', 'Ctrl+K', 'Ctrl+Shift+F', 'Ctrl+F', 'F9', 'F11', 'Ctrl+Alt+M', 'Esc'];
  check('cheat sheet has 17 rows', rows.length === 17 && rows.every((row) => row.keys && row.what));
  check('cheat sheet lists every shortcut once', wanted.every((key) => keys.filter((k) => k === key).length === 1) && new Set(keys).size === 17);
  check('cheat sheet starts with the ten tab keys', rows.slice(0, 10).map((row) => row.keys).join(',') === 'Alt+1,Alt+2,Alt+3,Alt+4,Alt+5,Alt+6,Alt+7,Alt+8,Alt+9,Alt+0');
  check('cheat sheet names the tabs in order', rows[0].what === 'Timer tab' && rows[6].what === 'Saved lists tab' && rows[9].what === 'Stats tab');
  check('cheat sheet ends with Esc', rows[16].keys === 'Esc' && /close/i.test(rows[16].what));
  check('cheat sheet rows are copies', (() => { const a = A.cheatRows(); a[0].keys = 'x'; return A.cheatRows()[0].keys === 'Alt+1'; })());
  check('isCheatsheetQuery accepts only a question mark', A.isCheatsheetQuery('?') && A.isCheatsheetQuery(' ? ') && !A.isCheatsheetQuery('??') && !A.isCheatsheetQuery('help') && !A.isCheatsheetQuery('') && !A.isCheatsheetQuery(null));
  let copied = '';
  ctx.window.copyNoteText = (text) => { copied = text; return true; };
  const item = A.cheatItem({ keys: 'Ctrl+K', what: 'Open the command palette' });
  item.run();
  check('cheat item is a transient palette row', item.group === 'Shortcut' && item.label === 'Ctrl+K' && item.hint === 'Open the command palette' && item.transient === true && item.oiShortcut === true);
  check('cheat item copies its shortcut', copied === 'Ctrl+K');
}

/* ---------- 3. What's new card decision ---------- */

check('whats new shows after a version change', (() => { const d = A.whatsNewDecision({ stored: '2.21.1', current: '2.22.0', wasSaved: true }); return d.show === true && d.store === '2.22.0'; })());
check('whats new hides for the same version', (() => { const d = A.whatsNewDecision({ stored: '2.22.0', current: '2.22.0', wasSaved: true }); return d.show === false && d.store === '2.22.0'; })());
check('whats new hides on a first install', (() => { const d = A.whatsNewDecision({ stored: '', current: '2.22.0', wasSaved: false }); return d.show === false && d.store === '2.22.0'; })());
check('whats new shows for an existing install with no version yet', (() => { const d = A.whatsNewDecision({ stored: '', current: '2.22.0', wasSaved: true }); return d.show === true && d.store === '2.22.0'; })());
check('whats new defaults to the 2.25.0 fallback', (() => { const d = A.whatsNewDecision(); return d.show === false && d.store === '2.25.0'; })());
check('whats new stays hidden for a patch release', (() => { const d = A.whatsNewDecision({ stored: '2.25.0', current: '2.25.1', wasSaved: true }); return d.show === false && d.store === '2.25.1'; })());
check('whats new shows across minor releases with a patch bump', (() => { const d = A.whatsNewDecision({ stored: '2.24.1', current: '2.25.0', wasSaved: true }); return d.show === true && d.store === '2.25.0'; })());
check('whats new shows again for junk or missing stored versions', (() => { const a = A.whatsNewDecision({ stored: 'v2.24.0', current: '2.25.0', wasSaved: true }); const b = A.whatsNewDecision({ stored: '2.24', current: '2.25.0', wasSaved: true }); return a.show === true && b.show === true; })());
check('whats new card has at most 4 bullets', Array.isArray(A.WHATS_NEW) && A.WHATS_NEW.length === 4 && A.WHATS_NEW.every((line) => typeof line === 'string' && line.trim().length > 10));

/* ---------- 4. tray tooltip summary ---------- */

{
  const now = new Date(2026, 11, 21, 12, 0, 0).getTime();
  const due = (offsetMs, extra) => Object.assign({ due: new Date(now + offsetMs).toISOString(), done: false }, extra || {});
  const timers = [
    { running: true, endsAt: now + 300000 },
    { running: true, endsAt: now + 90000 },
    { running: false, endsAt: now + 10000, remaining: 10000 },
  ];
  const reminders = [
    due(3600000),
    Object.assign(due(5 * 3600000), { nextDue: new Date(now + 5 * 3600000).toISOString() }),
    Object.assign(due(60000), { done: true }),
    due(2 * 86400000),
    due(-3600000),
  ];
  check('tray summary lists timers, next time and reminders today', A.traySummary({ timers, reminders }, now) === 'Overlay — 2 timers running · next 1:30 · 2 reminders today');
  check('tray summary is quiet when idle', A.traySummary({ timers: [], reminders: [] }, now) === 'Overlay' && A.traySummary({}, now) === 'Overlay');
  check('tray summary uses singular words', A.traySummary({ timers: [{ running: true, endsAt: now + 61000 }], reminders: [due(60000)] }, now) === 'Overlay — 1 timer running · next 1:01 · 1 reminder today');
  check('tray summary skips running timers without a future end', A.traySummary({ timers: [{ running: true, endsAt: now - 5 }], reminders: [] }, now) === 'Overlay — 1 timer running');
  check('tray summary shows reminders even with no timers', A.traySummary({ timers: [], reminders: [due(60000)] }, now) === 'Overlay — 1 reminder today');
  check('tray summary formats long timers with hours', A.traySummary({ timers: [{ running: true, endsAt: now + 3900000 }], reminders: [] }, now) === 'Overlay — 1 timer running · next 1h 05m');
  check('tray summary text stays short', A.traySummary({ timers, reminders }, now).length <= 180);
}

/* ---------- 5. checklist item timer ---------- */

check('timer note comes from the item text and is capped at 80', (() => {
  const text = 'Read chapter 3 on cellular respiration and write down the three main steps of the process in your own words today';
  const note = A.timerNoteFromText(text, 80);
  return note.length === 80 && text.startsWith(note);
})());
check('timer note collapses whitespace and trims', A.timerNoteFromText('  Two\n lines   here  ') === 'Two lines here');
check('timer note handles empty text', A.timerNoteFromText('') === '' && A.timerNoteFromText(null) === '' && A.timerNoteFromText(undefined) === '');
check('timer note uses 80 as the default cap', A.timerNoteFromText('a'.repeat(200)).length === 80);
check('checklist timer plan is 25 minutes with blank urgency and sound', (() => {
  const plan = A.checklistTimerPlan('Read chapter 3 on cellular respiration');
  return plan.durationMs === 1500000 && plan.minutes === 25 && plan.note === 'Read chapter 3 on cellular respiration' && plan.urgency === '' && plan.sound === '';
})());
check('checklist timer plan caps a long item note', A.checklistTimerPlan('b'.repeat(84)).note.length === 80);
{
  const chk = {
    active: 'l2',
    lists: [
      { id: 'l1', items: [{ id: 'i1', text: 'Old list item' }] },
      { id: 'l2', items: [{ id: 'i2', text: 'Read chapter 3 on cellular respiration' }, { id: 'i3', text: 'Write notes' }] },
      { id: 'l3', archived: true, items: [{ id: 'i4', text: 'Archived item' }] },
    ],
  };
  check('checklist item text lookup reads the open list', A.checklistItemTextFrom(chk, 'i2') === 'Read chapter 3 on cellular respiration' && A.checklistItemTextFrom(chk, 'i3') === 'Write notes');
  check('checklist item text lookup skips archived lists and missing ids', A.checklistItemTextFrom(chk, 'i4') === '' && A.checklistItemTextFrom(chk, 'nope') === '' && A.checklistItemTextFrom(null, 'i2') === '');
  check('checklist item text lookup uses the first open list when none is active', A.checklistItemTextFrom({ active: 'gone', lists: chk.lists }, 'i1') === 'Old list item');
}

/* ---------- 6. finished timer note ---------- */

{
  const base = { id: 't1', duration: 1500000, remaining: 0, running: false, note: 'Revise chapter 3: cells' };
  const info = A.finishedTimerNote(base);
  check('finished timer note makes a title and body', Boolean(info) && info.title === 'Revise chapter 3: cells' && info.body === 'Timer ran for 25:00.');
  check('running timer note is not ready', A.finishedTimerNote(Object.assign({}, base, { running: true })) === null);
  check('paused timer note with time left is not ready', A.finishedTimerNote(Object.assign({}, base, { remaining: 5000 })) === null);
  check('finished timer without a note is skipped', A.finishedTimerNote(Object.assign({}, base, { note: '' })) === null && A.finishedTimerNote(Object.assign({}, base, { note: '   ' })) === null && A.finishedTimerNote(null) === null);
  check('finished timer note title is capped at 120', A.finishedTimerNote(Object.assign({}, base, { note: 'c'.repeat(200) })).title.length === 120);
  check('finished timer note body shows short durations', A.finishedTimerNote(Object.assign({}, base, { duration: 15000 })).body === 'Timer ran for 00:15.');
  check('finished timer note body shows hours', A.finishedTimerNote(Object.assign({}, base, { duration: 3600000 })).body === 'Timer ran for 1:00:00.');
}

/* ---------- 7. calc result to a note ---------- */

check('calc note builds a line and a title', (() => {
  const info = A.calcNoteFromResult('(12+8)*3', '60');
  return info && info.line === '(12+8)*3 = 60' && info.title === 'Calc: (12+8)*3';
})());
check('calc note trims input and keeps zero answers', (() => {
  const info = A.calcNoteFromResult('  5-5  ', ' 0 ');
  return info && info.line === '5-5 = 0' && info.title === 'Calc: 5-5';
})());
check('calc note rejects missing or bad answers', A.calcNoteFromResult('', '60') === null && A.calcNoteFromResult('2+2', '') === null && A.calcNoteFromResult('2+2', '—') === null && A.calcNoteFromResult(null, null) === null);
check('calc note title is capped at 120', A.calcNoteFromResult('9'.repeat(200), '1').title.length === 120);

/* ---------- 8. error-toast dedupe ---------- */

check('error toasts are detected by kind or wording', A.isErrorToast('Could not save.', 'bad') && A.isErrorToast('Could not save.', '') && A.isErrorToast('The download failed', undefined) && A.isErrorToast('Invalid name', 'warn'));
check('normal notices are not errors', !A.isErrorToast('Copied.', 'good') && !A.isErrorToast('Timer started: 25:00.', 'good') && !A.isErrorToast('Saved.', ''));
{
  const d = A.createToastDedupe(5000);
  check('first error toast shows', d.shouldShow('Could not save.', 'bad', 1000) === true);
  check('the same error 1 s later is dropped', d.shouldShow('Could not save.', 'bad', 2000) === false);
  check('a different error 1.1 s later still shows', d.shouldShow('Could not copy the answer.', 'bad', 2100) === true);
  check('the same error just inside 5 s is dropped', d.shouldShow('Could not save.', 'bad', 5999) === false);
  check('the same error after 5 s shows again', d.shouldShow('Could not save.', 'bad', 6000) === true);
  check('normal notices are never deduped', d.shouldShow('Copied.', 'good', 1000) === true && d.shouldShow('Copied.', 'good', 1100) === true);
  check('empty error text is not tracked', d.shouldShow('', 'bad', 1) === true && d.shouldShow('', 'bad', 2) === true);
  d.reset();
  check('reset clears the dedupe window', d.shouldShow('Could not save.', 'bad', 6100) === true);
  check('wording without kind still dedupes', d.shouldShow('Download failed', '', 7000) === true && d.shouldShow('Download failed', '', 7100) === false);
  check('dedupe uses the 5 s window when none is passed', (() => { const d2 = A.createToastDedupe(); return d2.shouldShow('Error one', 'bad', 100) === true && d2.shouldShow('Error one', 'bad', 200) === false && d2.shouldShow('Error one', 'bad', 5200) === true; })());
}

const failed = results.filter((r) => !r.ok);
failed.forEach((r) => console.log('FAIL: ' + r.name + (r.detail === undefined ? '' : ' ' + JSON.stringify(r.detail))));
if (failed.length) {
  console.log('ROUND 2.23 IDEAS APPWIDE TESTS: ' + (results.length - failed.length) + '/' + results.length + ' passed');
  process.exit(1);
}
console.log('OK: ' + results.length + ' checks passed (appwide).');
