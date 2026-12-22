'use strict';

/* 2.23 Good/Great ideas: Stats checks. Run: node tests/round223-ideas-stats-test.js */

const fs = require('fs');
const vm = require('vm');
const crypto = require('crypto');

const results = [];
const check = (name, cond, detail) => results.push({ name, ok: Boolean(cond), detail: cond ? undefined : detail });
const eq = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  results.push({ name, ok, detail: ok ? undefined : { got, want } });
};

const store = new Map();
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
  localStorage: {
    getItem: (key) => (store.has(String(key)) ? store.get(String(key)) : null),
    setItem: (key, value) => store.set(String(key), String(value)),
    removeItem: (key) => store.delete(String(key)),
  },
};
ctx.window.crypto = crypto;
vm.createContext(ctx);
['app/shared.js', 'app/overhaul-core.js', 'app/tools.js', 'app/tools-check.js', 'app/app-stats.js', 'app/ideas-kit.js', 'app/ideas-stats.js'].forEach((file) => {
  vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, { filename: file });
});
const ST = ctx.window.OverlayStats;
const I = ctx.window.OverlayIdeasStats;
const NOW = new Date(2026, 11, 21, 12, 0, 0, 0);
const iso = (y, m, d, h, mi) => new Date(y, m - 1, d, h || 0, mi || 0, 0, 0).toISOString();
const DAY = 86400000;

/* ---------- exported surface ---------- */
check('stats extras are exported', Boolean(ST && typeof ST.statsMostUsedDuration === 'function' && typeof ST.statsPlannerBuckets === 'function'));
check('existing stats helpers stay exported', Boolean(ST && typeof ST.goalProgress === 'function' && typeof ST.snapshotDeltas === 'function'));
check('stats add-on exports its helpers', Boolean(I && typeof I.cardKey === 'function' && typeof I.normalizeOrder === 'function' && typeof I.tableHtml === 'function'));

/* ---------- 1. Most-used timer duration ---------- */
const hist = [
  { duration: 25 * 60000 },
  { duration: 25 * 60000 },
  { duration: 5 * 60000 },
];
const timers = [
  { duration: 25 * 60000 },
  { duration: 10 * 60000 },
  { duration: 500 },
];
const used = ST.statsMostUsedDuration(timers, hist);
check('most-used duration picks 25 min with 3 uses', used && used.minutes === 25 && used.count === 3 && used.label === '25 min', used);
check('most-used duration is null with no timers', ST.statsMostUsedDuration([], []) === null && ST.statsMostUsedDuration(null, null) === null);
check('most-used duration breaks ties toward the longer timer', (() => {
  const pick = ST.statsMostUsedDuration([{ duration: 5 * 60000 }, { duration: 30 * 60000 }], []);
  return pick && pick.minutes === 30 && pick.count === 1;
})());
check('minute labels read well', ST.statsMinutesLabel(30 * 1000) === '30 s' && ST.statsMinutesLabel(25 * 60000) === '25 min' && ST.statsMinutesLabel(90 * 60000) === '1 h 30 min' && ST.statsMinutesLabel(120 * 60000) === '2 h');

/* ---------- 2. Next 7 days planner ---------- */
const plan = ST.statsPlannerBuckets(
  {
    reminders: [
      { text: 'Overdue thing', nextDue: iso(2026, 12, 20, 9, 0), done: false },
      { text: 'Today thing', nextDue: iso(2026, 12, 21, 18, 0), done: false },
      { text: 'Tomorrow thing', nextDue: iso(2026, 12, 22, 9, 0), done: false },
      { text: 'Done thing', nextDue: iso(2026, 12, 21, 15, 0), done: true },
      { text: 'Far thing', nextDue: iso(2026, 12, 29, 9, 0), done: false },
    ],
    alarms: [
      { time: '13:00', days: [1], enabled: true, label: 'Lunch alarm' },
      { time: '08:00', days: [1], enabled: true, label: 'Past Monday' },
      { time: '07:00', days: [], enabled: false, label: 'Off alarm' },
    ],
    schedule: [
      { time: '09:00', days: [1, 2], minutes: 25, note: 'Study block', enabled: true },
      { time: '14:00', days: [], minutes: 10, note: 'Daily drill', enabled: true },
    ],
    checks: {
      lists: [
        {
          title: 'List',
          items: [
            { text: 'Due tomorrow', due: '2026-12-22', dueTime: '18:00', done: false },
            { text: 'Due done', due: '2026-12-22', done: true },
            { text: 'Due far', due: '2026-12-30', done: false },
          ],
        },
      ],
    },
  },
  NOW
);
eq('planner makes seven day buckets', plan.map((b) => b.label), ['Today', 'Tomorrow', 'Wed 23', 'Thu 24', 'Fri 25', 'Sat 26', 'Sun 27']);
const todayItems = plan[0].items;
const todayMap = todayItems.map((it) => `${it.kind}:${it.label}:${it.time}`);
check('planner today has the overdue reminder first', todayItems[0].kind === 'Reminder' && todayItems[0].label === 'Overdue thing' && todayItems[0].time === 'Overdue', todayItems[0]);
check('planner today has the 18:00 reminder, 13:00 alarm and 14:00 daily timer', todayMap.includes('Reminder:Today thing:18:00') && todayMap.includes('Alarm:Lunch alarm:13:00') && todayMap.includes('Timer:Daily drill:14:00'), todayMap);
check('planner skips done, disabled and past-today items', !todayMap.some((row) => row.includes('Done thing') || row.includes('Off alarm') || row.includes('Past Monday') || row.includes('Study block')), todayMap);
const tomorrowMap = plan[1].items.map((it) => `${it.kind}:${it.label}:${it.time}`);
check('planner tomorrow has reminder, study timer, daily timer and checklist item', tomorrowMap.includes('Reminder:Tomorrow thing:09:00') && tomorrowMap.includes('Timer:Study block:09:00') && tomorrowMap.includes('Timer:Daily drill:14:00') && tomorrowMap.includes('Checklist:Due tomorrow:18:00'), tomorrowMap);
check('planner shows only the daily timer on later days', plan[3].items.length === 1 && plan[3].items[0].label === 'Daily drill' && plan[6].items.length === 1, plan[3].items);
const emptyPlan = ST.statsPlannerBuckets({}, NOW);
check('planner with no data has seven empty days', emptyPlan.length === 7 && emptyPlan.every((bucket) => bucket.items.length === 0));
check('planner rows for an empty plan show dashes', ST.statsPlannerRows(emptyPlan).every((row) => row[1] === '—') && ST.statsPlannerRows(emptyPlan).length === 7);
check('planner ignores items beyond seven days', plan.every((bucket) => !bucket.items.some((it) => it.label.includes('Far thing') || it.label.includes('Due far'))));
const planRows = ST.statsPlannerRows(plan);
eq('planner rows start with the overdue item and count the rest', planRows[0], ['Today', 'Overdue · Reminder: Overdue thing +3']);
check('planner row for a single daily timer shows its time and kind', planRows[3][1] === '14:00 Timer: Daily drill', planRows[3]);
check('planner rows show tomorrow time and kind', /^09:00 Reminder: Tomorrow thing \+3$/.test(planRows[1][1]), planRows[1]);

/* ---------- 3. Top tags across notes ---------- */
const notes = [
  { id: 'n1', title: 'Alpha [[Beta]]', text: 'Biology notes #Bio #math #bio' },
  { id: 'n2', title: 'Beta', text: 'More #math and #Study' },
  { id: 'n3', title: 'Gamma', text: 'Self link only [[Gamma]] #study' },
  { id: 'n4', title: 'Delta', text: 'Broken link [[Missing]] #math #exam' },
  { id: 'n5', title: 'Epsilon', text: 'Links to [[BETA|the beta note]] and #bio' },
  { id: 'n6', title: 'Zeta', text: 'Plain note with no tags' },
];
const tags = ST.statsTopTags(notes, 3);
eq('top tags count once per note and sort by count', tags, [
  { tag: 'math', count: 3 },
  { tag: 'bio', count: 2 },
  { tag: 'study', count: 2 },
]);

/* ---------- 4. Largest notes (top 3) ---------- */
const sized = [
  { id: 's1', title: 'Short', text: 'one two three' },
  { id: 's2', title: 'Long', text: 'one two three four five six seven eight nine ten' },
  { id: 's3', title: 'Medium', text: 'one two three four five six' },
  { id: 's4', title: 'Empty', text: '' },
];
const biggest = ST.statsLargestNotes(sized, 3);
eq('largest notes top 3 by words', biggest.map((n) => n.title), ['Long', 'Medium', 'Short']);
check('largest note word counts are included', biggest[0].words === 11 && biggest[1].words === 7 && biggest[2].words === 4, biggest);
check('largest notes drops empty notes', !biggest.some((n) => n.title === 'Empty'));

/* ---------- 5. Stale notes ---------- */
const nowMs = NOW.getTime();
const staleNotes = [
  { id: 'o1', title: 'Old edit', updatedAt: new Date(nowMs - 40 * DAY).toISOString(), createdAt: new Date(nowMs - 60 * DAY).toISOString() },
  { id: 'o2', title: 'Fresh', updatedAt: new Date(nowMs - 10 * DAY).toISOString(), createdAt: new Date(nowMs - 90 * DAY).toISOString() },
  { id: 'o3', title: 'Old created', createdAt: new Date(nowMs - 50 * DAY).toISOString() },
  { id: 'o4', title: 'No dates', text: 'x' },
  { id: 'o5', title: 'Edge', updatedAt: new Date(nowMs - 31 * DAY).toISOString() },
];
const stale = ST.statsStaleNotes(staleNotes, NOW, 30);
eq('stale notes lists notes older than 30 days, oldest first', stale.map((n) => n.title), ['Old created', 'Old edit', 'Edge']);
check('stale notes skips fresh and undated notes', !stale.some((n) => n.title === 'Fresh' || n.title === 'No dates'));
check('stale note keeps days count', stale[1].days === 40 && stale[0].days === 50, stale);

/* ---------- 6. Orphan notes ---------- */
const orphans = ST.statsOrphanNotes(notes);
eq('orphan notes are the ones with no links in or out', orphans.map((n) => n.title).sort(), ['Delta', 'Gamma', 'Zeta']);
check('linked notes are not orphans', !orphans.some((n) => n.title.startsWith('Alpha') || n.title === 'Beta' || n.title === 'Epsilon'));
eq('wiki link targets strip aliases and headings', ST.statsLinkTargets('[[Beta#Part|the beta note]] and [[Gamma]]'), ['beta', 'gamma']);

/* ---------- 7. Notes with images ---------- */
const withImages = [
  { id: 'i1', title: 'One', blocks: [{ type: 'text', text: 'x' }, { type: 'image', mediaId: 'm1' }] },
  { id: 'i2', title: 'Two', blocks: [{ type: 'row', columns: [{ blocks: [{ type: 'zone', blocks: [{ type: 'image', mediaId: 'm2' }, { type: 'image', mediaId: 'm3' }] }] }] }] },
  { id: 'i3', title: 'None', blocks: [{ type: 'text', text: 'no images' }] },
];
const images = ST.statsNotesWithImages(withImages);
check('notes with images counts notes and image blocks in nested rows', images.notes === 2 && images.images === 3, images);
check('note image count is zero for notes without images', ST.statsNotesWithImages(withImages.slice(2)).notes === 0);

/* ---------- 8-9. Checklist deadlines ---------- */
const checks = {
  lists: [
    {
      title: 'Home',
      items: [
        { text: 'Overdue 1', due: '2026-12-20', done: false },
        { text: 'Overdue done', due: '2026-12-19', done: true },
        { text: 'Today item', due: '2026-12-21', done: false },
        { text: 'Tomorrow item', due: '2026-12-22', done: false },
        { text: 'Later item', due: '2026-12-25', done: false },
        { text: 'No due', done: false },
      ],
    },
    { title: 'Archived', archived: true, items: [{ text: 'Old item', due: '2026-12-01', done: false }] },
  ],
};
const due = ST.statsChecklistDue(checks, NOW);
check('checklist due counts overdue, today and tomorrow', due.overdue === 1 && due.dueToday === 1 && due.dueTomorrow === 1, due);
check('checklist due returns today and tomorrow keys', due.today === '2026-12-21' && due.tomorrow === '2026-12-22', due);
check('overdue item carries its text, list and due date', due.overdueItems.length === 1 && due.overdueItems[0].text === 'Overdue 1' && due.overdueItems[0].list === 'Home' && due.overdueItems[0].due === '2026-12-20', due.overdueItems);
check('checklist due tolerates missing check state', ST.statsChecklistDue(null, NOW).overdue === 0);

/* ---------- 10. Zone completion across checklists ---------- */
const zones = ST.statsZoneCompletion({
  lists: [
    {
      title: 'Camp',
      zones: [{ id: 'z1', title: 'Gear' }, { id: 'z2', title: 'Food' }, { id: 'z3', title: 'Empty' }],
      items: [
        { text: 'a', zone: 'z1', done: true },
        { text: 'b', zone: 'z1', done: true },
        { text: 'c', zone: 'z2', done: true },
        { text: 'd', zone: 'z2', done: false },
        { text: 'e', zone: '', done: false },
      ],
    },
    { title: 'NoZones', zones: [], items: [{ text: 'x', done: false }] },
    { title: 'Old', archived: true, zones: [{ id: 'z9', title: 'Z' }], items: [{ text: 'y', zone: 'z9', done: false }] },
  ],
});
check('zone completion counts only zones with items', zones.zones === 2 && zones.completed === 1 && zones.items === 4 && zones.done === 3, zones);
check('zone completion gives zone and item percentages', zones.pct === 50 && zones.itemPct === 75, zones);
eq('zone completion rows list each checklist with zones', zones.rows, [{ title: 'Camp', zones: 2, completed: 1, pct: 50 }]);

/* ---------- 11. Next timer milestone ---------- */
check('milestone at 0 is 5 with 5 to go', (() => { const m = ST.statsNextMilestone(0); return m.next === 5 && m.left === 5 && m.pct === 0; })());
check('milestone at 4 is 5 with 1 to go and 80%', (() => { const m = ST.statsNextMilestone(4); return m.next === 5 && m.left === 1 && m.pct === 80; })());
check('milestone at 5 moves to 10', (() => { const m = ST.statsNextMilestone(5); return m.next === 10 && m.left === 5 && m.pct === 0; })());
check('milestone at 7 is 10 with 3 to go and 40%', (() => { const m = ST.statsNextMilestone(7); return m.next === 10 && m.left === 3 && m.pct === 40; })());
check('milestone at 100 is 250', ST.statsNextMilestone(100).next === 250);
check('milestone beyond 10000 steps by 5000', (() => { const m = ST.statsNextMilestone(12345); return m.next === 15000 && m.left === 2655 && m.prev === 10000 && m.pct === 47; })());
check('milestone tolerates junk input', ST.statsNextMilestone('abc').next === 5 && ST.statsNextMilestone(-3).next === 5);

/* ---------- planner alarm helper ---------- */
const at1300 = ST.statsNextAlarmAt({ time: '13:00', days: [1] }, NOW);
check('next alarm today when the time is still ahead', at1300 === new Date(2026, 11, 21, 13, 0, 0, 0).getTime(), at1300);
const at0800 = ST.statsNextAlarmAt({ time: '08:00', days: [1] }, NOW);
check('next alarm rolls to next week for a passed weekday', at0800 === new Date(2026, 11, 28, 8, 0, 0, 0).getTime(), at0800);
const dailyAlarm = ST.statsNextAlarmAt({ time: '08:00', days: [] }, NOW);
check('next daily alarm after the time is tomorrow', dailyAlarm === new Date(2026, 11, 22, 8, 0, 0, 0).getTime(), dailyAlarm);
check('next alarm with a bad time is Infinity', ST.statsNextAlarmAt({ time: 'nope' }, NOW) === Infinity && ST.statsNextAlarmAt(null, NOW) === Infinity);

/* ---------- 12-15. add-on helpers: compact, order, table, card tabs ---------- */
check('card keys are URL-safe slugs', I.cardKey('Focus goals') === 'focus-goals' && I.cardKey('Next 7 days') === 'next-7-days' && I.cardKey('') === 'card');
check('card tab map points to real tabs', I.cardTab('Library') === 'notes' && I.cardTab('Checklists') === 'check' && I.cardTab('Next 7 days') === 'reminders' && I.cardTab('Timers') === 'timer' && I.cardTab('Focus goals') === 'stopwatch' && I.cardTab('Daily change') === '' && I.cardTab('Unknown') === '');
check('card tab labels are readable', I.cardTabLabel('Library') === 'Notes' && I.cardTabLabel('Checklists') === 'Checklist' && I.cardTabLabel('Unknown') === '');
eq('prefs normalize junk and dedupe', I.normalizePrefs({ compact: 'yes', order: ['a', 'a', 'b', 3, ''] }), { compact: false, order: ['a', 'b'] });
eq('prefs normalize null', I.normalizePrefs(null), { compact: false, order: [] });
eq('order keeps saved cards first and appends new cards', I.normalizeOrder(['notes-health', 'gone', 'today'], ['focus-goals', 'today', 'next-7-days', 'notes-health']), ['notes-health', 'today', 'focus-goals', 'next-7-days']);
eq('order ignores duplicates in saved order', I.normalizeOrder(['b', 'b', 'a'], ['a', 'b', 'c']), ['b', 'a', 'c']);
eq('moveKey moves a card up', I.moveKey([], ['a', 'b', 'c'], 'b', 'up'), ['b', 'a', 'c']);
eq('moveKey moves a card down', I.moveKey([], ['a', 'b', 'c'], 'b', 'down'), ['a', 'c', 'b']);
eq('moveKey keeps the ends in place', I.moveKey([], ['a', 'b', 'c'], 'a', 'up'), ['a', 'b', 'c']);
eq('moveKey keeps the last card in place', I.moveKey(['a', 'b', 'c'], ['a', 'b', 'c'], 'c', 'down'), ['a', 'b', 'c']);
eq('moveKey ignores an unknown card', I.moveKey(['a', 'b'], ['a', 'b'], 'zz', 'up'), ['a', 'b']);

const sampleCards = [
  { title: 'Today', rows: [['Next alarm', 'None'], ['Timers running', '1']] },
  { title: 'Last 7 days', rows: [], summary: '2 h in saved runs' },
  { title: 'Notes health', rows: [['Top tags', '#bio (2)']] },
];
eq('compact rows flatten cards and keep summaries', I.compactRows(sampleCards), [
  ['Today', 'Next alarm', 'None'],
  ['Today', 'Timers running', '1'],
  ['Last 7 days', 'Summary', '2 h in saved runs'],
  ['Notes health', 'Top tags', '#bio (2)'],
]);
const tableRows = I.tableRows(sampleCards);
check('table rows make one row per measure', tableRows.length === 4 && tableRows[1].card === 'Today' && tableRows[1].measure === 'Timers running' && tableRows[1].value === '1', tableRows);
check('table fallback row uses summary for listless cards', tableRows[2].card === 'Last 7 days' && tableRows[2].measure === 'Summary' && tableRows[2].value === '2 h in saved runs', tableRows[2]);
const tableHtml = I.tableHtml(sampleCards);
check('table html has caption, headers and scope', tableHtml.includes('<caption>Stats summary table</caption>') && tableHtml.includes('<th scope="col">Card</th>') && tableHtml.includes('<th scope="row">Today</th>') && tableHtml.includes('<td>Timers running</td>'));
const risky = [{ title: 'A <b>', rows: [['x & y', '<script>alert(1)</script>']] }];
const safeTable = I.tableHtml(risky);
const safeCompact = I.compactHtml(risky);
check('table html escapes card text and values', safeTable.includes('A &lt;b&gt;') && safeTable.includes('x &amp; y') && safeTable.includes('&lt;script&gt;alert(1)&lt;/script&gt;') && !safeTable.includes('<script>'));
check('compact html escapes text and marks the compact card', safeCompact.includes('oi-stats-compact-card') && safeCompact.includes('A &lt;b&gt; · x &amp; y') && safeCompact.includes('&lt;script&gt;') && !safeCompact.includes('<script>'));
eq('compact rows handle empty input', I.compactRows(null), []);
eq('table rows handle empty input', I.tableRows([]), []);

/* ---------- summary ---------- */
const failed = results.filter((r) => !r.ok);
failed.forEach((r) => console.log('FAIL: ' + r.name + (r.detail === undefined ? '' : ' ' + JSON.stringify(r.detail))));
if (failed.length) {
  console.log('ROUND 2.23 IDEAS STATS TESTS: ' + (results.length - failed.length) + '/' + results.length + ' passed');
  process.exit(1);
}
console.log('OK: ' + results.length + ' checks passed (stats).');
