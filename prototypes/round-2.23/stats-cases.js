'use strict';

/* Stats — 50 idea prototypes in 10 batches of 5. */

module.exports = function statsCases(add, must, H) {
  const { S, T, OH, Md } = H;
  const M = 'Stats';
  const NOW = Date.UTC(2026, 11, 21, 12, 0, 0);
  const DAY = 86400000;
  const at = (day, hour) => new Date(Date.UTC(2026, 11, day, hour, 0, 0)).toISOString();
  const s = (day, hours) => ({ total: Math.round(hours * 3600000), endedAt: at(day, 10) });
  /* Last 7 days = 15..21 Dec: 2 + 0.5 + 1 + 1.5 + 1 = 6.0 h; 11..14 Dec = 4.0 h; current streak 4, best 5. */
  const SESSIONS = [s(21, 1), s(20, 1.5), s(19, 1), s(18, 0.5), s(15, 2), s(14, 1), s(13, 1), s(12, 1), s(11, 1)];

  function note(title, text, extra) {
    return S.normalizeNote(Object.assign({ id: '', title, blocks: [{ type: 'text', text }] }, extra || {}));
  }
  function plain(n) {
    return OH.noteMarkdownPlain(n.blocks);
  }
  function walkMedia(blocks) {
    let out = [];
    (blocks || []).forEach((b) => {
      out = out.concat(OH.blockMediaIds(b));
      if (b && b.type === 'zone') out = out.concat(walkMedia(b.blocks));
      if (b && b.type === 'row') (b.columns || []).forEach((c) => { out = out.concat(walkMedia(c.blocks)); });
    });
    return out;
  }

  /* ===================== Batch 1 (1-5): focus and stopwatch ===================== */
  add(M, 'Weekly focus goal with a progress bar', 'Brilliant', ['QOL', 'Customization'], 'helper', () => {
    const days = OH.activitySparkline(SESSIONS, NOW);
    const total = Math.round(days.reduce((sum, d) => sum + d.hours, 0) * 10) / 10;
    const goal = 10;
    const pct = Math.round((total / goal) * 100);
    must(total === 6 && pct === 60, total + '/' + pct);
    return 'last 7 days ' + total + ' h of a ' + goal + ' h goal -> ' + pct + '% bar';
  });

  add(M, 'This week vs last week change', 'Great', ['QOL'], 'standalone', () => {
    const bucket = (from, to) => SESSIONS.filter((r) => {
      const t = Date.parse(r.endedAt);
      return t >= NOW - from * DAY && t < NOW - to * DAY;
    }).reduce((sum, r) => sum + r.total / 3600000, 0);
    const last = bucket(7, 0);
    const prev = bucket(14, 7);
    const pct = Math.round(((last - prev) / prev) * 100);
    must(last === 6 && prev === 4 && pct === 50, [last, prev, pct].join('/'));
    return 'previous 7 days ' + prev.toFixed(1) + ' h, last 7 days ' + last.toFixed(1) + ' h -> +' + pct + '%';
  });

  add(M, 'Best day in the last 7 days', 'Good', ['QOL'], 'helper', () => {
    const days = OH.activitySparkline(SESSIONS, NOW);
    const best = days.slice().sort((a, b) => b.hours - a.hours)[0];
    must(best.day === '2026-12-15' && best.hours === 2, JSON.stringify(best));
    return 'peak ' + best.day + ' with ' + best.hours + ' h (next 2026-12-20 with 1.5 h)';
  });

  add(M, 'Daily average saved focus time (7 days)', 'Good', ['QOL'], 'helper', () => {
    const days = OH.activitySparkline(SESSIONS, NOW);
    const total = days.reduce((sum, d) => sum + d.hours, 0);
    const avg = Math.round((total / 7) * 60);
    must(avg === 51, String(avg));
    return total.toFixed(1) + ' h over 7 days -> ' + avg + ' min/day';
  });

  add(M, 'Current vs best day streak', 'Good', ['QOL', 'Notifications'], 'helper', () => {
    const current = OH.dayStreak(SESSIONS, NOW);
    const days = [...new Set(SESSIONS.map((r) => r.endedAt.slice(0, 10)))].sort();
    let best = 0;
    let run = 0;
    let prev = null;
    days.forEach((d) => {
      if (prev && (Date.parse(d) - Date.parse(prev)) === DAY) run += 1;
      else run = 1;
      best = Math.max(best, run);
      prev = d;
    });
    must(current === 4 && best === 5, current + '/' + best);
    return 'current streak ' + current + ' days, best ' + best + ' days (11-15 Dec)';
  });

  /* ===================== Batch 2 (6-10): timers and alarms ===================== */
  add(M, 'Most-used timer duration', 'Great', ['QOL'], 'standalone', () => {
    const timers = [{ duration: 25 * 60000 }, { duration: 25 * 60000 }, { duration: 10 * 60000 }, { duration: 25 * 60000 }];
    const tally = {};
    timers.forEach((t) => { const m = Math.round(t.duration / 60000); tally[m] = (tally[m] || 0) + 1; });
    const top = Object.entries(tally).sort((a, b) => b[1] - a[1])[0];
    must(top[0] === '25' && top[1] === 3, JSON.stringify(top));
    return '4 timers -> top duration ' + top[0] + ' min (' + top[1] + ' of ' + timers.length + ')';
  });

  add(M, 'Average timer length', 'Meh/Ok', ['QOL'], 'standalone', () => {
    const mins = [10, 20, 30, 20];
    const avg = Math.round(mins.reduce((a, b) => a + b, 0) / mins.length);
    must(avg === 20, String(avg));
    return '10, 20, 30, 20 min -> average ' + avg + ' min';
  });

  add(M, 'Timer completion rate', 'Good', ['QOL'], 'standalone', () => {
    const timers = [{ done: true }, { done: true }, { done: true }, { done: false }];
    const done = timers.filter((t) => t.done).length;
    const pct = Math.round((done / timers.length) * 100);
    must(done === 3 && pct === 75, done + '/' + pct);
    return done + ' of ' + timers.length + ' timers finished (' + pct + '%)';
  });

  add(M, 'Enabled alarms and the next ring', 'Good', ['QOL'], 'helper', () => {
    const alarms = [S.normalizeAlarm({ time: '07:00', enabled: true }), S.normalizeAlarm({ time: '08:00', enabled: false })];
    const enabled = alarms.filter((a) => a.enabled);
    const label = OH.nextAlarmLabel(enabled[0], NOW);
    must(enabled.length === 1 && label === 'Tue 07:00 · in 19h 0m', label);
    return enabled.length + ' of ' + alarms.length + ' enabled -> next ' + label;
  });

  add(M, 'Next 7 days planner card', 'Great', ['Integration', 'Notifications', 'QOL'], 'helper', () => {
    const dues = ['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-30'].map((d) => T.dueLabel(d, false, NOW));
    const counts = { Overdue: 0, Today: 0, Tomorrow: 0 };
    dues.forEach((l) => { if (l in counts) counts[l] += 1; });
    const reminders = [
      S.normalizeReminder({ text: 'A', due: '2026-12-21T15:00:00.000Z' }),
      S.normalizeReminder({ text: 'B', due: '2026-12-21T20:00:00.000Z' }),
      S.normalizeReminder({ text: 'C', due: '2026-12-24T09:00:00.000Z' }),
    ];
    const next24 = OH.dueReminderCount(reminders, NOW);
    must(counts.Overdue === 1 && counts.Today === 1 && counts.Tomorrow === 1 && next24 === 2, JSON.stringify([counts, next24]));
    return 'checklist: 1 overdue, 1 today, 1 tomorrow · reminders next 24 h: ' + next24 + ' · next alarm Tue 07:00';
  });

  /* ===================== Batch 3 (11-15): notes ===================== */
  add(M, 'Top tags across all notes', 'Great', ['QOL'], 'helper', () => {
    const notes = [note('Boss Guide', 'Wave 5 #boss #wave'), note('Wave list', 'Enemies #boss'), note('Loot', 'Rare #loot')];
    const tally = {};
    notes.forEach((n) => OH.noteHashtags(n).forEach((t) => { tally[t] = (tally[t] || 0) + 1; }));
    const top = Object.entries(tally).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    must(top[0][0] === 'boss' && top[0][1] === 2, JSON.stringify(top));
    return top.map(([t, c]) => '#' + t + ' ' + c).join(', ');
  });

  add(M, 'Largest notes (top 3 by words)', 'Good', ['QOL', 'Data'], 'helper', () => {
    const notes = [note('Boss Guide', 'one two three four five'), note('Loot', 'a b'), note('Wave list', 'x y z w'), note('Food', 'milk')];
    const ranked = notes.map((n) => ({ title: n.title, words: OH.noteWordProgress(n).words })).sort((a, b) => b.words - a.words).slice(0, 3);
    must(ranked[0].title === 'Boss Guide' && ranked[0].words === 7, JSON.stringify(ranked));
    return ranked.map((r) => r.title + ' ' + r.words + 'w').join(', ');
  });

  add(M, 'Stale notes (not opened or edited in 30 days)', 'Good', ['QOL'], 'standalone', () => {
    const notes = [
      { title: 'Old A', updatedAt: '2026-11-01T10:00:00.000Z' },
      { title: 'Old B', updatedAt: '2026-11-10T10:00:00.000Z' },
      { title: 'Fresh', updatedAt: '2026-12-18T10:00:00.000Z' },
    ];
    const stale = notes.filter((n) => (NOW - Date.parse(n.updatedAt)) / DAY > 30);
    must(stale.length === 2, stale.map((n) => n.title).join(','));
    return stale.length + ' of ' + notes.length + ' notes older than 30 days (' + stale.map((n) => n.title).join(', ') + ')';
  });

  add(M, 'Total reading time for all notes', 'Good', ['QOL'], 'helper', () => {
    const notes = [note('Boss', 'one two three four five'), note('Loot', 'six seven eight nine ten')];
    const words = notes.reduce((sum, n) => sum + OH.noteWordProgress(n).words, 0);
    const mins = OH.readingTime(words);
    must(words === 12 && mins === 1, words + '/' + mins);
    return words + ' words in 2 notes -> about ' + mins + ' min to read all notes';
  });

  add(M, 'Locked notes count in the Library card', 'Meh/Ok', ['QOL', 'Security'], 'helper', () => {
    const notes = [
      note('A', 'x', { pinned: true, locked: true }),
      note('B', 'y', { pinned: true }),
      note('C', 'z', { locked: true }),
      note('D', 'w'),
    ];
    const locked = notes.filter((n) => n.locked).length;
    must(locked === 2, String(locked));
    return '4 notes -> ' + locked + ' locked; Library already shows the pinned count, not locked';
  });

  /* ===================== Batch 4 (16-20): folders, links and images ===================== */
  add(M, 'Folder word-count ranking', 'Great', ['QOL'], 'helper', () => {
    const folders = [{ id: 'f1', name: 'Guides' }, { id: 'f2', name: 'Hidden' }];
    const notes = [note('Boss', 'one two three four five', { folderId: 'f1' }), note('Loot', 'a b c', { folderId: 'f1' }), note('Secret', 'x y', { folderId: 'f2' })];
    const rows = OH.notesPerFolder(notes, folders).filter((r) => r.count > 0).map((r) => {
      const words = notes.filter((n) => (n.folderId || null) === r.id).reduce((sum, n) => sum + OH.noteWordProgress(n).words, 0);
      return { name: r.name, words };
    }).sort((a, b) => b.words - a.words);
    must(rows[0].name === 'Guides' && rows[0].words === 10, JSON.stringify(rows));
    return rows.map((r) => r.name + ' ' + r.words + ' words').join(', ');
  });

  add(M, 'Notes share by folder (%)', 'Good', ['QOL', 'Look/Feel'], 'helper', () => {
    const folders = [{ id: 'f1', name: 'Guides' }, { id: 'f2', name: 'Hidden' }];
    const notes = [note('A', 'x', { folderId: 'f1' }), note('B', 'y', { folderId: 'f1' }), note('C', 'z', { folderId: 'f2' }), note('D', 'w')];
    const rows = OH.notesPerFolder(notes, folders);
    const guides = rows.find((r) => r.name === 'Guides');
    const pct = Math.round((guides.count / notes.length) * 100);
    must(guides.count === 2 && pct === 50, guides.count + '/' + pct);
    return 'Guides ' + guides.count + ' of ' + notes.length + ' notes (' + pct + '%); Hidden 25%; Unfiled 25%';
  });

  add(M, 'Broken wiki links count', 'Great', ['Data'], 'helper', () => {
    const notes = [note('Boss Guide', 'Info'), note('Links', 'See [[Boss Guide]] and [[Missing Page]].'), note('Loot', 'No links')];
    const titles = new Set(notes.map((n) => n.title));
    const broken = [];
    notes.forEach((n) => Md.linksInText(plain(n)).filter((l) => l.wiki).forEach((l) => { if (!titles.has(l.target)) broken.push(l.target); }));
    must(broken.length === 1 && broken[0] === 'Missing Page', broken.join(','));
    return notes.length + ' notes -> ' + broken.length + ' broken link (' + broken[0] + ')';
  });

  add(M, 'Orphan notes count', 'Good', ['QOL', 'Data'], 'helper', () => {
    const notes = [note('Boss', 'Info'), note('Links', 'See [[Boss]].'), note('Solo A', 'No links'), note('Solo B', 'Still none')];
    const inbound = new Set();
    notes.forEach((n) => Md.linksInText(plain(n)).filter((l) => l.wiki).forEach((l) => inbound.add(l.target)));
    const orphans = notes.filter((n) => !inbound.has(n.title) && !Md.linksInText(plain(n)).some((l) => l.wiki));
    must(orphans.length === 2, orphans.map((n) => n.title).join(','));
    return notes.length + ' notes -> ' + orphans.length + ' orphans (' + orphans.map((n) => n.title).join(', ') + ')';
  });

  add(M, 'Notes with images count', 'Good', ['QOL'], 'helper', () => {
    const notes = [
      S.normalizeNote({ title: 'A', blocks: [{ type: 'image', mediaId: 'img_1' }, { type: 'text', text: 'x' }] }),
      S.normalizeNote({ title: 'B', blocks: [{ type: 'text', text: 'y' }] }),
      S.normalizeNote({ title: 'C', blocks: [{ type: 'image', mediaId: 'img_2' }, { type: 'image', mediaId: 'img_3' }] }),
    ];
    const rows = notes.map((n) => walkMedia(n.blocks)).filter((ids) => ids.length > 0);
    const total = rows.reduce((sum, ids) => sum + ids.length, 0);
    must(rows.length === 2 && total === 3, rows.length + '/' + total);
    return rows.length + ' notes contain ' + total + ' images via blockMediaIds';
  });

  /* ===================== Batch 5 (21-25): checklists ===================== */
  add(M, 'Checklist completion by list', 'Great', ['QOL'], 'helper', () => {
    const check = T.blankCheck();
    T.checkAction(check, { action: 'patch', fields: { title: 'Groceries' } });
    ['Milk', 'Eggs', 'Bread', 'Jam'].forEach((t) => T.checkAction(check, { action: 'add-item', text: t }));
    const items = check.lists[0].items;
    [0, 1].forEach((i) => T.checkAction(check, { action: 'toggle-item', id: items[i].id }));
    const p = T.checkProgress(check.lists[0].items);
    must(p.done === 2 && p.total === 4 && p.pct === 50, JSON.stringify(p));
    return check.lists[0].title + ' ' + p.done + '/' + p.total + ' (' + p.pct + '%)';
  });

  add(M, 'Overdue checklist items count', 'Great', ['Notifications', 'QOL'], 'helper', () => {
    const dues = ['2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22'];
    const overdue = dues.filter((d) => T.dueLabel(d, false, NOW) === 'Overdue');
    must(overdue.length === 2, overdue.join(','));
    return '4 dated items -> ' + overdue.length + ' overdue (' + overdue.join(', ') + ') via dueLabel';
  });

  add(M, 'Checklist items due today and tomorrow', 'Good', ['Notifications'], 'helper', () => {
    const dues = ['2026-12-21', '2026-12-21', '2026-12-22', '2026-12-25'];
    const today = dues.filter((d) => T.dueLabel(d, false, NOW) === 'Today').length;
    const tomorrow = dues.filter((d) => T.dueLabel(d, false, NOW) === 'Tomorrow').length;
    must(today === 2 && tomorrow === 1, today + '/' + tomorrow);
    return '4 dated items -> today ' + today + ', tomorrow ' + tomorrow;
  });

  add(M, 'Zone completion across checklists', 'Good', ['QOL'], 'helper', () => {
    const list = {
      zones: [{ id: 'z1', title: 'Kitchen' }, { id: 'z2', title: 'Bathroom' }],
      items: [{ zone: 'z1', done: true }, { zone: 'z1', done: false }, { zone: 'z2', done: true }, { zone: 'z2', done: true }],
    };
    const rows = list.zones.map((z) => {
      const p = T.checkProgress(list.items.filter((i) => i.zone === z.id));
      return z.title + ' ' + p.done + '/' + p.total;
    });
    must(rows.join(' | ') === 'Kitchen 1/2 | Bathroom 2/2', rows.join(' | '));
    return rows.join(' · ');
  });

  add(M, 'Checklist template usage', 'Meh/Ok', ['QOL'], 'helper', () => {
    const tplTitles = new Set(Object.values(T.CHECK_TEMPLATES).map((t) => t.title));
    const lists = [{ title: 'Groceries' }, { title: 'To-do' }, { title: 'My custom list' }];
    const fromTpl = lists.filter((l) => tplTitles.has(l.title));
    must(fromTpl.length === 2 && Object.keys(T.CHECK_TEMPLATES).length === 4, String(fromTpl.length));
    return fromTpl.length + ' of ' + lists.length + ' lists match one of ' + Object.keys(T.CHECK_TEMPLATES).length + ' built-in templates';
  });

  /* ===================== Batch 6 (26-30): reminders and alerts ===================== */
  add(M, 'Reminder completion rate', 'Good', ['QOL'], 'standalone', () => {
    const reminders = [{ done: true }, { done: true }, { done: true }, { done: true }, { done: false }, { done: false }];
    const done = reminders.filter((r) => r.done).length;
    const pct = Math.round((done / reminders.length) * 100);
    must(done === 4 && pct === 67, done + '/' + pct);
    return done + ' of ' + reminders.length + ' reminders done (' + pct + '%)';
  });

  add(M, 'Reminders due in the next 7 days', 'Great', ['Notifications'], 'helper', () => {
    const reminders = [
      S.normalizeReminder({ text: 'A', due: '2026-12-21T15:00:00.000Z' }),
      S.normalizeReminder({ text: 'B', due: '2026-12-23T09:00:00.000Z' }),
      S.normalizeReminder({ text: 'C', due: '2026-12-27T09:00:00.000Z' }),
      S.normalizeReminder({ text: 'D', due: '2027-01-05T09:00:00.000Z' }),
      S.normalizeReminder({ text: 'E', due: '2026-12-22T09:00:00.000Z', done: true }),
    ];
    const soon = reminders.filter((r) => {
      if (!r || r.done) return false;
      const t = Date.parse(r.nextDue || r.due);
      return Number.isFinite(t) && t >= NOW && t <= NOW + 7 * DAY;
    });
    must(soon.length === 3 && reminders.length === 5, soon.length + '/' + reminders.length);
    return soon.length + ' of ' + reminders.length + ' reminders due in the next 7 days (1 later, 1 done)';
  });

  add(M, 'Next 3 reminders list', 'Great', ['QOL', 'Notifications'], 'helper', () => {
    const reminders = [
      S.normalizeReminder({ text: 'Boss review', due: '2026-12-24T09:00:00.000Z' }),
      S.normalizeReminder({ text: 'Lab report', due: '2026-12-21T15:00:00.000Z' }),
      S.normalizeReminder({ text: 'Read chapter', due: '2026-12-22T09:00:00.000Z' }),
      S.normalizeReminder({ text: 'Old task', due: '2026-12-20T09:00:00.000Z' }),
    ];
    const next = reminders.filter((r) => !r.done).sort((a, b) => Date.parse(a.nextDue) - Date.parse(b.nextDue)).slice(0, 3);
    must(next.map((r) => r.text).join(',') === 'Old task,Lab report,Read chapter', next.map((r) => r.text).join(','));
    return 'next 3: ' + next.map((r) => r.text + ' ' + r.nextDue.slice(5, 10)).join(' · ');
  });

  add(M, 'Repeating reminders count', 'Meh/Ok', ['QOL'], 'helper', () => {
    const reminders = [
      S.normalizeReminder({ text: 'Daily', due: '2026-12-22T09:00:00.000Z', repeat: { type: 'daily' } }),
      S.normalizeReminder({ text: 'Weekly', due: '2026-12-22T09:00:00.000Z', repeat: { type: 'weekly', weekdays: [2] } }),
      S.normalizeReminder({ text: 'Once', due: '2026-12-22T09:00:00.000Z' }),
    ];
    const repeating = reminders.filter((r) => r.repeat && r.repeat.type !== 'none');
    must(repeating.length === 2, repeating.map((r) => r.text).join(','));
    return repeating.length + ' of ' + reminders.length + ' repeat (' + repeating.map((r) => r.text + ':' + r.repeat.type).join(', ') + ')';
  });

  add(M, 'Alerts rung today from a daily snapshot', 'Meh/Ok', ['Notifications'], 'standalone', () => {
    const yesterday = { alarmsFired: 3 };
    const today = { alarmsFired: 5 };
    const delta = today.alarmsFired - yesterday.alarmsFired;
    must(delta === 2, String(delta));
    return 'cumulative alarmsFired 3 -> 5 -> +' + delta + ' today (needs one saved snapshot per day)';
  });

  /* ===================== Batch 7 (31-35): milestones and goals ===================== */
  add(M, 'Next milestone for timers finished', 'Good', ['QOL', 'Onboarding'], 'standalone', () => {
    const done = 37;
    const step = 25;
    const next = Math.ceil((done + 1) / step) * step;
    const pct = Math.round((done / next) * 100);
    must(next === 50 && pct === 74, next + '/' + pct);
    return done + ' finished -> next milestone ' + next + ' (' + pct + '%)';
  });

  add(M, 'Focus-hours milestone', 'Good', ['QOL'], 'helper', () => {
    const hours = 8.5;
    const next = 10;
    const pct = Math.round((hours / next) * 100);
    must(pct === 85, String(pct));
    return hours + ' h saved -> next milestone ' + next + ' h (' + pct + '%); then 20 h';
  });

  add(M, 'Daily focus goal ring', 'Brilliant', ['QOL', 'Notifications'], 'helper', () => {
    const days = OH.activitySparkline(SESSIONS, NOW);
    const today = days[days.length - 1];
    const goal = 2;
    const pct = Math.round((today.hours / goal) * 100);
    must(today.day === '2026-12-21' && today.hours === 1 && pct === 50, JSON.stringify(today) + '/' + pct);
    return 'today ' + today.hours + ' h of a ' + goal + ' h goal -> ' + pct + '% ring';
  });

  add(M, 'Reset today\'s counters in one tap', 'Worse', ['Data', 'Security', 'QOL'], 'standalone', () => {
    const counters = { timersDone: 5, alarmsFired: 2, remindersDone: 4, notesAdded: 3 };
    const before = counters.timersDone;
    counters.timersDone = 0;
    counters.alarmsFired = 0;
    counters.remindersDone = 0;
    counters.notesAdded = 0;
    must(before === 5 && Object.values(counters).every((v) => v === 0), JSON.stringify(counters));
    return 'one tap zeroes timersDone 5, alarmsFired 2, remindersDone 4, notesAdded 3 with no undo';
  });

  add(M, 'Notes added this week', 'Good', ['QOL', 'Data'], 'helper', () => {
    const notes = [
      note('A', 'x', { createdAt: '2026-12-20T10:00:00.000Z' }),
      note('B', 'y', { createdAt: '2026-12-17T10:00:00.000Z' }),
      note('C', 'z', { createdAt: '2026-12-15T10:00:00.000Z' }),
      note('D', 'w', { createdAt: '2026-12-01T10:00:00.000Z' }),
    ];
    const count = notes.filter((n) => NOW - Date.parse(n.createdAt) <= 7 * DAY).length;
    must(count === 3, String(count));
    return count + ' of ' + notes.length + ' notes created in the last 7 days (createdAt kept by normalizeNote)';
  });

  /* ===================== Batch 8 (36-40): data and export ===================== */
  add(M, 'Export a stats JSON snapshot', 'Good', ['Data'], 'standalone', () => {
    const doc = { format: 'overlay-stats', version: 1, savedAt: '2026-12-21T12:00:00.000Z', cards: { notes: 5, timersDone: 37, streak: 4 } };
    const text = JSON.stringify(doc);
    const back = JSON.parse(text);
    must(back.format === 'overlay-stats' && back.version === 1 && text.length < 200, String(text.length));
    return 'JSON snapshot ' + text.length + ' chars; keys ' + Object.keys(back).join(', ');
  });

  add(M, 'Export stats as a Markdown report', 'Great', ['Data'], 'standalone', () => {
    const rows = [['Notes', '5 (320 words)'], ['Folders', '2'], ['Checklists', '3 (8 of 12 done)'], ['Timers finished', '37'], ['Saved focus time', '10:00:00'], ['Day streak', '4 days']];
    const md = ['# Overlay stats', '', '| Metric | Value |', '| --- | --- |', ...rows.map(([k, v]) => '| ' + k + ' | ' + v + ' |')].join('\n');
    const lines = md.split('\n');
    must(lines.length === 10 && md.includes('| Day streak | 4 days |'), String(lines.length));
    return lines.length + ' lines, ' + md.length + ' chars, 6 metric rows';
  });

  add(M, 'Add the new stats to the CSV export', 'Great', ['Data', 'Integration'], 'helper', () => {
    const base = OH.statsCsv({}).trim().split('\n');
    must(base.length === 8, String(base.length));
    const extra = ['"Focus hours","6"', '"Day streak","4"', '"Note words","320"', '"Saved lists","2"'];
    const all = base.concat(extra);
    must(all.length === 12, String(all.length));
    return 'statsCsv ' + (base.length - 1) + ' rows -> ' + (all.length - 1) + ' rows after adding focus hours, streak, note words, saved lists';
  });

  add(M, 'Daily snapshot history with deltas', 'Brilliant', ['Data', 'QOL'], 'standalone', () => {
    const yesterday = { notes: 2, timersDone: 3, focusMin: 45 };
    const today = { notes: 5, timersDone: 4, focusMin: 70 };
    const delta = {};
    Object.keys(today).forEach((k) => { delta[k] = today[k] - yesterday[k]; });
    must(delta.notes === 3 && delta.timersDone === 1 && delta.focusMin === 25, JSON.stringify(delta));
    return 'yesterday -> today: +' + delta.notes + ' notes, +' + delta.timersDone + ' timer, +' + delta.focusMin + ' min focus';
  });

  add(M, 'Copy a single stat row', 'Meh/Ok', ['QOL', 'Accessibility/Ease of use'], 'standalone', () => {
    const row = { label: 'Notes', value: '5 (320 words)' };
    const text = row.label + ': ' + row.value;
    must(text === 'Notes: 5 (320 words)', text);
    return 'click row -> clipboard "' + text + '"';
  });

  /* ===================== Batch 9 (41-45): layout and access ===================== */
  add(M, 'Compact stats mode (one list, no cards)', 'Good', ['Customization', 'Look/Feel'], 'standalone', () => {
    const cards = [{ title: 'Today', rows: 4 }, { title: 'Counters', rows: 4 }, { title: 'Stopwatch', rows: 5 }, { title: 'Library', rows: 10 }, { title: 'Notes by folder', rows: 1 }];
    const rows = cards.reduce((sum, c) => sum + c.rows, 0);
    must(cards.length === 5 && rows === 24, cards.length + '/' + rows);
    return cards.length + ' cards, ' + rows + ' rows -> 1 flat list, ' + rows + ' rows';
  });

  add(M, 'Reorder stats cards and remember the order', 'Good', ['Customization'], 'standalone', () => {
    const order = ['Today', 'Counters', 'Stopwatch', 'Library'];
    const saved = ['Stopwatch', 'Library', 'Today', 'Counters'];
    const sorted = order.slice().sort((a, b) => saved.indexOf(a) - saved.indexOf(b));
    must(sorted[0] === 'Stopwatch' && sorted[3] === 'Counters', sorted.join(','));
    return 'saved order -> [' + sorted.join(', ') + ']';
  });

  add(M, 'Updated timestamp with a Refresh button', 'Meh/Ok', ['QOL', 'Performance'], 'standalone', () => {
    const fmt = (s) => (s < 5 ? 'Updated just now' : s < 60 ? 'Updated ' + s + ' s ago' : 'Updated ' + Math.floor(s / 60) + ' min ago');
    let label = fmt(42);
    const afterRefresh = fmt(0);
    must(label === 'Updated 42 s ago' && afterRefresh === 'Updated just now', label + '/' + afterRefresh);
    return label + ' -> Refresh -> "' + afterRefresh + '"';
  });

  add(M, 'Screen-reader table fallback for the cards', 'Great', ['Accessibility/Ease of use'], 'standalone', () => {
    const rows = [['Next alarm', '07:00'], ['Timers running', '1'], ['Notes', '5'], ['Folders', '2']];
    const html = '<table><tbody>' + rows.map((r) => '<tr><th>' + r[0] + '</th><td>' + r[1] + '</td></tr>').join('') + '</tbody></table>';
    must((html.match(/<tr>/g) || []).length === 4 && html.includes('<th>Notes</th><td>5</td>'), html);
    return rows.length + ' rows -> 1 <table>, 2 columns, header cells for each label';
  });

  add(M, 'Click a card to open its tab', 'Great', ['Integration', 'Accessibility/Ease of use'], 'standalone', () => {
    const map = { Today: 'timer', Stopwatch: 'stopwatch', Library: 'notes', 'Notes by folder': 'notes', Counters: 'timer' };
    must(map.Stopwatch === 'stopwatch' && map.Library === 'notes', JSON.stringify(map));
    return 'card -> tab: Stopwatch -> stopwatch, Library -> notes, Today -> timer (' + Object.keys(map).length + ' targets)';
  });

  /* ===================== Batch 10 (46-50): onboarding and bigger swings ===================== */
  add(M, 'Empty-state quick actions', 'Great', ['Onboarding', 'Integration'], 'standalone', () => {
    const actions = [
      { label: 'Start a 25 min timer', run: 'startQuickTimer(25)' },
      { label: 'New note', run: 'createNote()' },
      { label: 'New checklist', run: 'new-simple' },
    ];
    must(actions.length === 3 && actions[0].run === 'startQuickTimer(25)', JSON.stringify(actions));
    return 'no data yet -> ' + actions.map((a) => a.label).join(' · ') + ' (' + actions.length + ' actions)';
  });

  add(M, 'Storage breakdown by section', 'Meh/Ok', ['Data'], 'helper', () => {
    const notes = OH.humanSize(4300);
    const checklists = OH.humanSize(1126);
    const timers = OH.humanSize(512);
    must(notes === '4.2 KB' && checklists === '1.1 KB' && timers === '512 B', [notes, checklists, timers].join('/'));
    return 'JSON sizes -> notes ' + notes + ', checklists ' + checklists + ', timers ' + timers;
  });

  add(M, 'Focus score combining timers, tasks and streak', 'Meh/Ok', ['QOL'], 'standalone', () => {
    const focusMin = 90;
    const doneTasks = 6;
    const streak = 3;
    const score = Math.min(100, Math.round((focusMin / 120) * 50 + (doneTasks / 10) * 30 + (Math.min(streak, 5) / 5) * 20));
    must(score === 68, String(score));
    return '90 focus min + 6/10 tasks + 3-day streak -> score ' + score + '/100 (weights are arbitrary)';
  });

  add(M, 'Polling refresh every 30 seconds', 'Meh/Ok', ['Performance'], 'standalone', () => {
    const renders = 60 / 0.5;
    must(renders === 120, String(renders));
    return 'a 30 s poll forces up to 2 renders/min while the tab is open (120 over an hour); saves already re-render';
  });

  add(M, 'Animated count-up on every stats card', 'Worse', ['Look/Feel', 'Performance'], 'standalone', () => {
    const cards = 12;
    const frames = 30;
    const updates = cards * frames;
    must(updates === 360, String(updates));
    return cards + ' cards x ' + frames + ' frames = ' + updates + ' DOM updates per open; needs reduced-motion off-switch for no real gain';
  });
};
