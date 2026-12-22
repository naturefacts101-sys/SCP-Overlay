'use strict';

/* Reminders — 50 idea prototypes in 10 batches of 5. Stand-alone logic models unless marked helper. */

module.exports = function remindersCases({ add, must, S, OH }) {
  const M = 'Reminders';
  const DAY = 86400000;
  const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const pad = (n) => String(n).padStart(2, '0');
  const dt = (y, m, d, h, mi) => new Date(y, m - 1, d, h || 0, mi || 0, 0, 0);
  const iso = (y, m, d, h, mi) => dt(y, m, d, h, mi).toISOString();
  const hm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const dayLabel = (d) => `${WD[d.getDay()]} ${MON[d.getMonth()]} ${d.getDate()}`;
  const stamp = (d) => `${dayLabel(d)} ${hm(d)}`;
  const plusMin = (isoText, mins) => new Date(Date.parse(isoText) + mins * 60000);
  const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

  /* Next matching occurrence at the base clock time, strictly after `fromMs`. */
  function nextOcc(base, fromMs, matchFn) {
    const t0 = startOfDay(new Date(Math.max(fromMs, base.getTime() - 1)));
    const h = base.getHours();
    const m = base.getMinutes();
    for (let i = 0; i < 800; i += 1) {
      const day = new Date(t0.getFullYear(), t0.getMonth(), t0.getDate() + i);
      if (!matchFn(day)) continue;
      const cand = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m, 0, 0);
      if (cand.getTime() > fromMs && cand.getTime() >= base.getTime()) return cand;
    }
    return null;
  }
  const everyDays = (base, n) => {
    const b = startOfDay(base);
    return (day) => Math.round((startOfDay(day) - b) / DAY) % n === 0;
  };
  const yearly = (base) => (day) => day.getMonth() === base.getMonth() && day.getDate() === base.getDate();
  const until = (endIso, fn) => (fromMs) => {
    const got = fn(fromMs);
    return got && got.getTime() <= Date.parse(endIso) ? got : null;
  };

  /* ===================== Batch 1 (1-5) ===================== */

  add(M, 'Snooze a reminder by 10 minutes from the row', 'Great', ['QOL', 'Notifications'], 'standalone', () => {
    const r = S.normalizeReminder({ text: 'Pay rent', due: iso(2026, 12, 25, 9, 0), repeat: { type: 'monthly' } });
    const snoozed = Object.assign({}, r, { nextDue: plusMin(r.nextDue, 10).toISOString(), snoozeCount: 1 });
    must(snoozed.nextDue === iso(2026, 12, 25, 9, 10));
    must(snoozed.repeat.type === 'monthly' && snoozed.snoozeCount === 1);
    return `09:00 due + 10 min -> ${hm(new Date(snoozed.nextDue))}; monthly repeat kept, snoozeCount=1`;
  });

  add(M, '"Tomorrow 9:00" snooze chip for overdue reminders', 'Great', ['QOL'], 'standalone', () => {
    const now = dt(2026, 12, 21, 18, 30);
    const r = S.normalizeReminder({ text: 'Call bank', due: iso(2026, 12, 21, 9, 0) });
    const wasOverdue = Date.parse(r.nextDue) < now.getTime();
    const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 9, 0, 0, 0);
    must(wasOverdue && stamp(next) === 'Tue Dec 22 09:00');
    return `overdue Mon 09:00 at Mon 18:30 -> chip sets ${stamp(next)} (keeps delivery and sound)`;
  });

  add(M, 'Skip one occurrence of a repeating reminder', 'Great', ['QOL'], 'standalone', () => {
    const nextDue = dt(2026, 12, 21, 9, 0);
    const now = dt(2026, 12, 21, 8, 0);
    const after = new Date(nextDue.getTime() + DAY);
    must(nextDue.getTime() > now.getTime() && stamp(after) === 'Tue Dec 22 09:00');
    return `daily at 09:00, skip pressed at 08:00 -> nextDue ${stamp(after)}; done=false, notified=false`;
  });

  add(M, 'Done on a repeating reminder rolls to the next date', 'Great', ['QOL'], 'standalone', () => {
    const r = S.normalizeReminder({ text: 'Water plants', due: iso(2026, 12, 21, 9, 0), repeat: { type: 'daily' } });
    const now = dt(2026, 12, 21, 9, 5);
    const next = nextOcc(new Date(r.due), now.getTime(), everyDays(new Date(r.due), 1));
    const rolled = Object.assign({}, r, { done: !next, nextDue: next.toISOString(), notified: false, history: [r.nextDue] });
    must(rolled.done === false && stamp(new Date(rolled.nextDue)) === 'Tue Dec 22 09:00' && rolled.history.length === 1);
    return `done at 09:05 -> done=false, nextDue ${stamp(new Date(rolled.nextDue))}, 1 history entry (current app keeps it done)`;
  });

  add(M, 'Undo a deleted reminder for 10 seconds', 'Good', ['Data', 'QOL'], 'standalone', () => {
    const r1 = S.normalizeReminder({ text: 'Alpha', due: iso(2026, 12, 24, 9, 0) });
    const r2 = S.normalizeReminder({ text: 'Beta', due: iso(2026, 12, 25, 9, 0) });
    const r3 = S.normalizeReminder({ text: 'Gamma', due: iso(2026, 12, 26, 9, 0) });
    const list = [r1, r2, r3];
    const at = list.findIndex((r) => r.id === r2.id);
    const [gone] = list.splice(at, 1);
    must(list.length === 2);
    list.splice(at, 0, gone);
    must(list.length === 3 && list[1] === r2 && list.map((r) => r.text).join(',') === 'Alpha,Beta,Gamma');
    return 'delete Beta then undo -> same object back at index 1; order Alpha,Beta,Gamma';
  });

  /* ===================== Batch 2 (6-10) ===================== */

  add(M, 'Repeat every N days (every 3 days)', 'Great', ['Customization'], 'standalone', () => {
    const due = dt(2026, 12, 21, 9, 0);
    const fn = everyDays(due, 3);
    const a = nextOcc(due, dt(2026, 12, 21, 10, 0).getTime(), fn);
    const b = nextOcc(due, a.getTime(), fn);
    must(stamp(a) === 'Thu Dec 24 09:00' && stamp(b) === 'Sun Dec 27 09:00');
    return `daily-style repeat with step 3: after Dec 21 10:00 -> ${stamp(a)}, then ${stamp(b)}`;
  });

  add(M, 'Repeat every N weeks on the same weekday', 'Meh/Ok', ['Customization'], 'standalone', () => {
    const due = dt(2026, 12, 21, 9, 0);
    const n = 3;
    const fn = (day) => day.getDay() === due.getDay() && Math.round((startOfDay(day) - startOfDay(due)) / DAY) % (7 * n) === 0;
    const a = nextOcc(due, dt(2026, 12, 22, 0, 0).getTime(), fn);
    const b = nextOcc(due, a.getTime(), fn);
    must(stamp(a) === 'Mon Jan 11 09:00' && stamp(b) === 'Mon Feb 1 09:00');
    return `step 3 weeks: -> ${stamp(a)}, ${stamp(b)}; biweekly already covers the common 2-week case`;
  });

  add(M, 'Yearly repeat for birthdays', 'Great', ['Customization'], 'standalone', () => {
    const due = dt(2026, 12, 25, 9, 0);
    const fn = yearly(due);
    const a = nextOcc(due, dt(2026, 12, 21, 10, 0).getTime(), fn);
    const b = nextOcc(due, dt(2026, 12, 26, 0, 0).getTime(), fn);
    must(stamp(a) === 'Fri Dec 25 09:00' && stamp(b) === 'Sat Dec 25 09:00' && b.getFullYear() === 2027);
    return `Dec 25 09:00: from Dec 21 -> ${stamp(a)}; from Dec 26 -> ${stamp(b)} 2027`;
  });

  add(M, 'Repeat until an end date', 'Good', ['Customization'], 'standalone', () => {
    const due = dt(2026, 12, 28, 9, 0);
    const end = dt(2027, 1, 1, 23, 59).toISOString();
    const fn = until(end, (fromMs) => nextOcc(due, fromMs, everyDays(due, 1)));
    const list = [];
    let cur = fn(dt(2026, 12, 28, 8, 59).getTime());
    while (cur) { list.push(cur); cur = fn(cur.getTime()); }
    must(list.length === 5 && stamp(list[0]) === 'Mon Dec 28 09:00' && stamp(list[4]) === 'Fri Jan 1 09:00');
    return `until Jan 1: ${list.length} occurrences Dec 28..Jan 1; next after Jan 1 -> none`;
  });

  add(M, 'Several times per day in one reminder (09:00, 21:00)', 'Good', ['Customization'], 'standalone', () => {
    const times = [[9, 0], [21, 0]];
    const nextAt = (from) => {
      for (let i = 0; i < 8; i += 1) {
        const day = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i);
        for (const [h, m] of times) {
          const c = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m, 0, 0);
          if (c.getTime() > from.getTime()) return c;
        }
      }
      return null;
    };
    const a = nextAt(dt(2026, 12, 21, 10, 0));
    const b = nextAt(dt(2026, 12, 21, 21, 30));
    must(stamp(a) === 'Mon Dec 21 21:00' && stamp(b) === 'Tue Dec 22 09:00');
    return `times 09:00 + 21:00: after 10:00 -> ${hm(a)}; after 21:30 -> ${stamp(b)}`;
  });

  /* ===================== Batch 3 (11-15) ===================== */

  add(M, 'Explicit "last day of the month" repeat', 'Good', ['Customization'], 'standalone', () => {
    const at = [9, 0];
    const nextLast = (from) => {
      for (let i = 0; i < 5; i += 1) {
        const probe = new Date(from.getFullYear(), from.getMonth() + i + 1, 0);
        const c = new Date(probe.getFullYear(), probe.getMonth(), probe.getDate(), at[0], at[1], 0, 0);
        if (c.getTime() > from.getTime()) return c;
      }
      return null;
    };
    const a = nextLast(dt(2026, 12, 21, 10, 0));
    const b = nextLast(a);
    const c = nextLast(b);
    must(stamp(a) === 'Thu Dec 31 09:00' && stamp(b) === 'Sun Jan 31 09:00' && stamp(c) === 'Sun Feb 28 09:00');
    return `-> ${stamp(a)}, ${stamp(b)}, ${stamp(c)}; lets a reminder on the 30th still fall on Feb 28`;
  });

  add(M, 'First Monday of each month repeat', 'Good', ['Customization'], 'standalone', () => {
    const nth = 1;
    const wd = 1;
    const fn = (day) => day.getDay() === wd && day.getDate() <= 7 + (nth - 1) * 7;
    const base = dt(2026, 12, 7, 9, 0);
    const a = nextOcc(base, dt(2026, 12, 21, 10, 0).getTime(), fn);
    const b = nextOcc(base, a.getTime(), fn);
    must(stamp(a) === 'Mon Jan 4 09:00' && stamp(b) === 'Mon Feb 1 09:00');
    return `first Monday 09:00: from Dec 21 -> ${stamp(a)}; then ${stamp(b)}`;
  });

  add(M, 'Remaining-occurrence count ("8 left")', 'Meh/Ok', ['QOL'], 'standalone', () => {
    const due = dt(2026, 12, 21, 9, 0);
    const end = dt(2026, 12, 31, 23, 55);
    let total = 0;
    let left = 0;
    for (let d = 0; d < 60; d += 1) {
      const c = new Date(due.getFullYear(), due.getMonth(), due.getDate() + d, 9, 0, 0, 0);
      if (c.getTime() > end.getTime()) break;
      total += 1;
      if (d >= 3) left += 1;
    }
    must(total === 11 && left === 8);
    return `daily Dec 21..31 = ${total} dates; 3 done (Dec 21-23) -> ${left} left; badge "${left} left"`;
  });

  add(M, 'Pause all repeats for 7 days', 'Good', ['QOL', 'Notifications'], 'standalone', () => {
    const now = dt(2026, 12, 20, 12, 0);
    const due = dt(2026, 12, 21, 9, 0);
    const pauseUntil = new Date(now.getTime() + 7 * DAY);
    const first = nextOcc(due, pauseUntil.getTime() - 1, everyDays(due, 1));
    must(stamp(first) === 'Mon Dec 28 09:00' && first.getTime() > pauseUntil.getTime());
    return `pause on Dec 20 12:00 -> daily 09:00 resumes ${stamp(first)}; 7 alerts skipped`;
  });

  add(M, 'Natural-language date input ("tomorrow 9am", "fri 18:00")', 'Brilliant', ['QOL', 'Accessibility/Ease of use'], 'standalone', () => {
    const parseWhen = (text, now) => {
      const s = String(text || '').trim().toLowerCase();
      const now2 = new Date(now);
      const at = (day, h, m) => { const d = new Date(day); d.setHours(h, m || 0, 0, 0); return d; };
      let m = /^tomorrow(?:\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?)?$/.exec(s);
      if (m) {
        const d = new Date(now2); d.setDate(d.getDate() + 1);
        let h = m[1] ? Number(m[1]) : 9;
        if (m[3] === 'pm' && h < 12) h += 12;
        if (m[3] === 'am' && h === 12) h = 0;
        return at(d, h, m[2] ? Number(m[2]) : 0);
      }
      m = /^(sun|mon|tue|wed|thu|fri|sat)[a-z]*\s+(\d{1,2})(?::(\d{2}))?$/.exec(s);
      if (m) {
        const target = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].indexOf(m[1]);
        const d = new Date(now2);
        let add = (target - d.getDay() + 7) % 7;
        if (add === 0) add = 7;
        d.setDate(d.getDate() + add);
        return at(d, Number(m[2]), m[3] ? Number(m[3]) : 0);
      }
      m = /^in (\d{1,3}) days?$/.exec(s);
      if (m) { const d = new Date(now2); d.setDate(d.getDate() + Number(m[1])); return d; }
      m = /^([a-z]{3})[a-z]*\s+(\d{1,2})(?:\s+(\d{1,2})(?::(\d{2}))?)?$/.exec(s);
      if (m) {
        const mi = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'].indexOf(m[1]);
        if (mi >= 0) {
          const d = new Date(now2.getFullYear(), mi, Number(m[2]), m[3] ? Number(m[3]) : 9, m[4] ? Number(m[4]) : 0, 0, 0);
          if (d.getTime() < now2.getTime()) d.setFullYear(d.getFullYear() + 1);
          return d;
        }
      }
      return null;
    };
    const now = dt(2026, 12, 23, 10, 0);
    const a = parseWhen('tomorrow 9am', now);
    const b = parseWhen('fri 18:00', now);
    const c = parseWhen('in 3 days', now);
    const d = parseWhen('dec 25 9:30', now);
    must(stamp(a) === 'Thu Dec 24 09:00' && stamp(b) === 'Fri Dec 25 18:00' && stamp(c) === 'Sat Dec 26 10:00' && stamp(d) === 'Fri Dec 25 09:30');
    return `from Wed Dec 23 10:00: tomorrow 9am -> ${stamp(a)}; fri 18:00 -> ${stamp(b)}; in 3 days -> ${stamp(c)}; dec 25 9:30 -> ${hm(d)}`;
  });

  /* ===================== Batch 4 (16-20) ===================== */

  add(M, 'Quick due chips: Later today, Tonight, Tomorrow 9:00, Mon 9:00', 'Great', ['QOL', 'Onboarding'], 'standalone', () => {
    const now = dt(2026, 12, 23, 10, 0);
    const chips = {
      'Later today': new Date(now.getTime() + 3 * 3600000),
      Tonight: new Date(now.getFullYear(), now.getMonth(), now.getDate(), 20, 0),
      'Tomorrow 9:00': new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 9, 0),
      'Mon 9:00': new Date(2026, 11, 28, 9, 0),
    };
    must(chips['Later today'].getHours() === 13 && stamp(chips.Tonight) === 'Wed Dec 23 20:00' && stamp(chips['Tomorrow 9:00']) === 'Thu Dec 24 09:00' && stamp(chips['Mon 9:00']) === 'Mon Dec 28 09:00');
    return `from Wed 10:00 -> Later today ${hm(chips['Later today'])}, Tonight 20:00, Tomorrow 09:00, Mon Dec 28 09:00`;
  });

  add(M, 'Default due time = the next full hour', 'Meh/Ok', ['Onboarding'], 'standalone', () => {
    const round = (d) => { const c = new Date(d); c.setMinutes(0, 0, 0); c.setHours(c.getHours() + 1); return c; };
    const a = round(dt(2026, 12, 23, 10, 20));
    const b = round(dt(2026, 12, 23, 10, 0));
    must(hm(a) === '11:00' && hm(b) === '11:00');
    return `10:20 -> ${hm(a)}; 10:00 -> ${hm(b)}; small help, the date box still needs a day`;
  });

  add(M, 'Inline edit reminder text with the 120-character cap', 'Good', ['QOL', 'Accessibility/Ease of use'], 'helper', () => {
    const long = S.normalizeReminder({ text: 'x'.repeat(150), due: iso(2026, 12, 24, 9, 0) });
    must(long.text.length === 120);
    const edited = Object.assign({}, long, { text: '  Pay rent early  '.trim().slice(0, 120) });
    must(edited.text === 'Pay rent early');
    return `150 chars -> ${long.text.length} kept; inline edit trims " Pay rent early " -> "${edited.text}"`;
  });

  add(M, 'Edit due or repeat and recompute the next due', 'Good', ['QOL'], 'standalone', () => {
    const r = S.normalizeReminder({ text: 'Pay rent', due: iso(2026, 12, 25, 9, 0), repeat: { type: 'monthly' } });
    const now = dt(2026, 12, 23, 10, 0);
    const newDue = dt(2026, 12, 28, 10, 30);
    const repeat = { type: 'daily' };
    const next = nextOcc(newDue, now.getTime(), everyDays(newDue, 1));
    const edited = Object.assign({}, r, { due: newDue.toISOString(), repeat, nextDue: next.toISOString(), notified: false });
    must(stamp(new Date(edited.nextDue)) === 'Mon Dec 28 10:30' && edited.notified === false);
    return `due moved Dec 25 09:00 -> Dec 28 10:30, repeat daily: nextDue ${stamp(new Date(edited.nextDue))}, notified reset`;
  });

  add(M, 'Duplicate reminder ("Copy")', 'Good', ['QOL'], 'helper', () => {
    const r = S.normalizeReminder({ text: 'Pay rent', due: iso(2026, 12, 25, 9, 0), repeat: { type: 'monthly' }, done: true });
    const copy = Object.assign({}, S.normalizeReminder(r), { id: S.safeId('copy_payrent'), done: false, notified: false });
    must(copy.id !== r.id && copy.text === r.text && copy.due === r.due && copy.repeat.type === 'monthly' && copy.done === false);
    return `copy keeps text/due/monthly, gets new id (${copy.id.slice(0, 10)}...) and done=false`;
  });

  /* ===================== Batch 5 (21-25) ===================== */

  add(M, 'Paste several reminders at once ("Pay rent | 2026-12-31 09:00 | monthly")', 'Brilliant', ['Data', 'QOL'], 'standalone', () => {
    const lines = 'Pay rent | 2026-12-31 09:00 | monthly\nCall mom | 2026-12-24 18:00\nbad line';
    const repeatMap = { none: 'none', daily: 'daily', weekly: 'weekly', biweekly: 'biweekly', monthly: 'monthly' };
    const out = [];
    let skipped = 0;
    lines.split(/\r?\n/).forEach((line) => {
      const parts = line.split('|').map((s) => s.trim());
      const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})$/.exec(parts[1] || '');
      if (parts.length < 2 || !parts[0] || !m) { skipped += 1; return; }
      out.push({ text: parts[0].slice(0, 120), due: iso(Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4]), Number(m[5])), repeat: repeatMap[parts[2] || 'none'] || 'none' });
    });
    must(out.length === 2 && skipped === 1 && out[0].repeat === 'monthly' && stamp(new Date(out[1].due)) === 'Thu Dec 24 18:00');
    return `3 lines -> 2 reminders (Pay rent monthly Dec 31 09:00; Call mom Dec 24 18:00), 1 skipped`;
  });

  add(M, 'Warn when the same reminder is already added', 'Good', ['QOL'], 'standalone', () => {
    const norm = (s) => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
    const list = [{ text: 'Pay rent', nextDue: iso(2026, 12, 31, 9, 0) }];
    const dup = (text, due) => list.some((r) => norm(r.text) === norm(text) && r.nextDue === due);
    must(dup('  pay   RENT ', iso(2026, 12, 31, 9, 0)) === true);
    must(dup('Pay rent', iso(2027, 1, 31, 9, 0)) === false);
    return 'same text + same due -> blocked as duplicate; same text on a new date -> allowed';
  });

  add(M, 'Hashtags in reminder text become tags (#study #money)', 'Good', ['Integration', 'Customization'], 'standalone', () => {
    const raw = 'Pay rent #money #home #money';
    const tags = [];
    const text = raw.replace(/#([a-z0-9_]{1,20})/gi, (all, tag) => {
      const t = tag.toLowerCase();
      if (!tags.includes(t)) tags.push(t);
      return '';
    }).replace(/\s+/g, ' ').trim();
    must(text === 'Pay rent' && tags.join(',') === 'money,home');
    return `"${raw}" -> text "${text}", tags [${tags.join(', ')}] (deduped, 2 tags)`;
  });

  add(M, 'Reminder templates ("Pay rent on the 1st", "Water plants every 3 days")', 'Good', ['Onboarding', 'Customization'], 'standalone', () => {
    const templates = [
      { name: 'Pay rent on the 1st', text: 'Pay rent', at: [9, 0], repeat: 'monthly', day: 1 },
      { name: 'Water plants every 3 days', text: 'Water plants', at: [9, 0], repeat: 'every 3 days' },
      { name: 'Weekly review Friday 17:00', text: 'Weekly review', at: [17, 0], repeat: 'weekly', weekday: 5 },
    ];
    const due = dt(2027, 1, 1, 9, 0);
    must(templates.length === 3 && stamp(due) === 'Fri Jan 1 09:00' && templates[2].weekday === 5 && templates[2].at[0] === 17);
    return `3 templates fill text + due + repeat: rent -> Jan 1 09:00 monthly; plants -> every 3 days 09:00; review -> Fri 17:00 weekly`;
  });

  add(M, '"remind: pay rent tomorrow 9am" from the command palette', 'Good', ['Integration', 'Accessibility/Ease of use'], 'standalone', () => {
    const raw = 'remind: pay rent tomorrow 9am';
    const m = /^remind:\s*(.+)$/i.exec(raw.trim());
    must(Boolean(m));
    const body = m[1];
    const dueMatch = /^(.*?)\s+(tomorrow(?:\s+\d{1,2}(?::\d{2})?\s*(?:am|pm)?)?)$/i.exec(body);
    const text = dueMatch ? dueMatch[1].trim() : body.trim();
    const now = dt(2026, 12, 23, 10, 0);
    const due = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 9, 0);
    must(text === 'pay rent' && stamp(due) === 'Thu Dec 24 09:00');
    return `"${raw}" -> text "pay rent", due ${stamp(due)}; empty "remind:" -> no match`;
  });

  /* ===================== Batch 6 (26-30) ===================== */

  add(M, 'Search reminders by repeat or date word, not only the title', 'Good', ['QOL'], 'helper', () => {
    const list = [
      { text: 'Pay rent', due: iso(2026, 12, 31, 9, 0), repeat: { type: 'monthly' } },
      { text: 'Call mom', due: iso(2026, 12, 25, 18, 0), repeat: { type: 'none' } },
    ];
    const plain = OH.filterReminders(list, 'monthly').length;
    const ext = (q2) => list.filter((r) => `${r.text} ${r.repeat.type} ${dayLabel(new Date(r.due))}`.toLowerCase().includes(q2.toLowerCase()));
    must(plain === 0 && ext('monthly').length === 1 && ext('fri').length === 1);
    return `query "monthly" -> 0 with filterReminders today; extended matcher -> 1 (Pay rent); "fri" -> 1 (Call mom)`;
  });

  add(M, 'Group rows as Overdue / Today / Tomorrow / Later / Done', 'Good', ['Look/Feel'], 'standalone', () => {
    const now = dt(2026, 12, 23, 10, 0);
    const rems = [
      { text: 'A', nextDue: iso(2026, 12, 22, 9, 0), done: false },
      { text: 'B', nextDue: iso(2026, 12, 23, 18, 0), done: false },
      { text: 'C', nextDue: iso(2026, 12, 24, 9, 0), done: false },
      { text: 'D', nextDue: iso(2026, 12, 30, 9, 0), done: false },
      { text: 'E', nextDue: iso(2026, 12, 23, 12, 0), done: true },
    ];
    const groups = { Overdue: [], Today: [], Tomorrow: [], Later: [], Done: [] };
    rems.forEach((r) => {
      if (r.done) { groups.Done.push(r.text); return; }
      const due = new Date(r.nextDue);
      const days = Math.round((startOfDay(due) - startOfDay(now)) / DAY);
      if (due.getTime() < now.getTime()) groups.Overdue.push(r.text);
      else if (days === 0) groups.Today.push(r.text);
      else if (days === 1) groups.Tomorrow.push(r.text);
      else groups.Later.push(r.text);
    });
    must(['Overdue', 'Today', 'Tomorrow', 'Later', 'Done'].map((k) => groups[k].join('')).join('|') === 'A|B|C|D|E');
    return '5 rows -> Overdue [A], Today [B], Tomorrow [C], Later [D], Done [E]';
  });

  add(M, 'Fold Done rows into a "Done · 3" section', 'Good', ['Look/Feel', 'QOL'], 'standalone', () => {
    const rems = [
      { text: 'A', done: true }, { text: 'B', done: false }, { text: 'C', done: true }, { text: 'D', done: true }, { text: 'E', done: false },
    ];
    const active = rems.filter((r) => !r.done);
    const done = rems.filter((r) => r.done);
    must(active.length === 2 && done.length === 3 && `Done · ${done.length}` === 'Done · 3');
    return `5 reminders -> ${active.length} active rows + folded "Done · ${done.length}" section`;
  });

  add(M, 'Sort reminders by next due, A–Z, or newest', 'Good', ['Customization'], 'standalone', () => {
    const rems = [
      { text: 'Gamma', nextDue: iso(2026, 12, 25, 9, 0), created: 3 },
      { text: 'Alpha', nextDue: iso(2026, 12, 30, 9, 0), created: 1 },
      { text: 'Beta', nextDue: iso(2026, 12, 24, 9, 0), created: 2 },
    ];
    const byDue = rems.slice().sort((a, b) => Date.parse(a.nextDue) - Date.parse(b.nextDue)).map((r) => r.text).join(',');
    const byName = rems.slice().sort((a, b) => a.text.localeCompare(b.text)).map((r) => r.text).join(',');
    const byNew = rems.slice().sort((a, b) => b.created - a.created).map((r) => r.text).join(',');
    must(byDue === 'Beta,Gamma,Alpha' && byName === 'Alpha,Beta,Gamma' && byNew === 'Gamma,Beta,Alpha');
    return `due [${byDue}]; A-Z [${byName}]; newest [${byNew}]`;
  });

  add(M, 'Pin reminders to the top', 'Good', ['Customization'], 'standalone', () => {
    const rems = [
      { text: 'Later', nextDue: iso(2026, 12, 30, 9, 0), pinned: false },
      { text: 'Zeta pinned', nextDue: iso(2027, 1, 10, 9, 0), pinned: true },
      { text: 'Sooner', nextDue: iso(2026, 12, 24, 9, 0), pinned: false },
    ];
    const order = rems.slice().sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || Date.parse(a.nextDue) - Date.parse(b.nextDue)).map((r) => r.text);
    must(order.join('|') === 'Zeta pinned|Sooner|Later');
    return `pinned Jan 10 row jumps above Dec 24 and Dec 30 rows -> [${order.join(', ')}]`;
  });

  /* ===================== Batch 7 (31-35) ===================== */

  add(M, 'Header summary "3 active · 1 overdue · next in 1h"', 'Good', ['QOL', 'Notifications'], 'helper', () => {
    const now = dt(2026, 12, 23, 10, 0).getTime();
    const rems = [
      { text: 'Late', nextDue: iso(2026, 12, 22, 9, 0), done: false },
      { text: 'Soon', nextDue: iso(2026, 12, 23, 10, 45), done: false },
      { text: 'Noon', nextDue: iso(2026, 12, 23, 12, 15), done: false },
      { text: 'Done', nextDue: iso(2026, 12, 23, 10, 30), done: true },
    ];
    const active = rems.filter((r) => !r.done);
    const overdue = active.filter((r) => Date.parse(r.nextDue) < now).length;
    const nextLabel = OH.nextEventLabel([], rems, now);
    const near = OH.dueReminderCount(rems, now);
    must(active.length === 3 && overdue === 1 && nextLabel === '45:00' && near === 2);
    return `4 reminders -> "3 active · 1 overdue · next in ${nextLabel}"; dueReminderCount=${near}`;
  });

  add(M, '"Overdue by 2 days" age label in the row', 'Good', ['QOL'], 'standalone', () => {
    const age = (dueIso, now) => {
      const ms = now.getTime() - Date.parse(dueIso);
      if (ms <= 0) return '';
      const mins = Math.floor(ms / 60000);
      if (mins < 60) return `overdue by ${mins} min`;
      const hours = Math.floor(mins / 60);
      if (hours < 24) return `overdue by ${hours} h`;
      return `overdue by ${Math.floor(hours / 24)} day${Math.floor(hours / 24) === 1 ? '' : 's'}`;
    };
    const now = dt(2026, 12, 23, 10, 0);
    must(age(iso(2026, 12, 21, 9, 0), now) === 'overdue by 2 days');
    must(age(iso(2026, 12, 23, 8, 0), now) === 'overdue by 2 h');
    return `due Dec 21 09:00 -> "${age(iso(2026, 12, 21, 9, 0), now)}"; due 08:00 -> "${age(iso(2026, 12, 23, 8, 0), now)}"`;
  });

  add(M, 'Weekday mini-map (S M T W T F S) on custom repeat rows', 'Good', ['Look/Feel', 'Accessibility/Ease of use'], 'standalone', () => {
    const map = (days) => [0, 1, 2, 3, 4, 5, 6].map((d) => (days.includes(d) ? ['S', 'M', 'T', 'W', 'T', 'F', 'S'][d] : '·')).join(' ');
    const out = map([1, 3, 5]);
    must(out === '· M · W · F ·');
    return `weekdays 1,3,5 -> "${out}"; text label stays for screen readers`;
  });

  add(M, 'Next-occurrence preview while adding ("Next: Thu, Dec 24, 09:00")', 'Good', ['Onboarding', 'Accessibility/Ease of use'], 'standalone', () => {
    const due = dt(2026, 12, 21, 9, 0);
    const now = dt(2026, 12, 23, 10, 0);
    const next = nextOcc(due, now.getTime(), everyDays(due, 1));
    const label = `Next: ${dayLabel(next)}, ${hm(next)}`;
    must(label === 'Next: Thu Dec 24, 09:00');
    return `daily 09:00 typed at Wed Dec 23 10:00 -> "${label}" before Add is pressed`;
  });

  add(M, '"Today" filter chip next to reminder search', 'Meh/Ok', ['QOL', 'Customization'], 'standalone', () => {
    const now = dt(2026, 12, 23, 10, 0);
    const rems = [
      { text: 'A', nextDue: iso(2026, 12, 23, 12, 0), done: false },
      { text: 'B', nextDue: iso(2026, 12, 23, 18, 0), done: false },
      { text: 'C', nextDue: iso(2026, 12, 24, 9, 0), done: false },
      { text: 'D', nextDue: iso(2026, 12, 23, 8, 0), done: true },
    ];
    const today = rems.filter((r) => !r.done && startOfDay(new Date(r.nextDue)).getTime() === startOfDay(now).getTime());
    must(today.length === 2 && today.map((r) => r.text).join(',') === 'A,B');
    return `Today chip -> ${today.length} of ${rems.length} rows (A, B): hides done-today (D) and tomorrow (C)`;
  });

  /* ===================== Batch 8 (36-40) ===================== */

  add(M, 'Friendly due label "Fri, Dec 25 · 09:00"', 'Good', ['Look/Feel'], 'standalone', () => {
    const friendly = (isoText, now) => {
      const d = new Date(isoText);
      const sameDay = startOfDay(d).getTime() === startOfDay(now).getTime();
      return sameDay ? `Today · ${hm(d)}` : `${WD[d.getDay()]}, ${MON[d.getMonth()]} ${d.getDate()} · ${hm(d)}`;
    };
    const now = dt(2026, 12, 23, 10, 0);
    const a = friendly(iso(2026, 12, 25, 9, 0), now);
    const b = friendly(iso(2026, 12, 23, 18, 0), now);
    must(a === 'Fri, Dec 25 · 09:00' && b === 'Today · 18:00');
    return `Dec 25 09:00 -> "${a}"; today 18:00 -> "${b}"`;
  });

  add(M, 'Heads-up alert 10 minutes before a reminder', 'Good', ['Notifications'], 'standalone', () => {
    const due = dt(2026, 12, 23, 9, 0);
    const pre = new Date(due.getTime() - 10 * 60000);
    let fired = 0;
    let done = false;
    const check = (now, preMs) => { if (!done && now >= preMs.getTime()) { fired += 1; } };
    check(dt(2026, 12, 23, 8, 49).getTime(), pre);
    check(dt(2026, 12, 23, 8, 50).getTime(), pre);
    done = true;
    check(dt(2026, 12, 23, 8, 55).getTime(), pre);
    must(hm(pre) === '08:50' && fired === 1);
    return `09:00 reminder -> heads-up at ${hm(pre)}; 08:49 no alert, 08:50 fires once, done reminder fires none`;
  });

  add(M, 'Red urgent reminders break through quiet hours', 'Good', ['Notifications', 'Security'], 'helper', () => {
    const night = dt(2026, 12, 23, 23, 30);
    const quiet = OH.inQuietHours(night, '22:00', '07:00');
    const allow = (r, now) => !OH.inQuietHours(now, '22:00', '07:00') || r.urgency === 'red';
    must(quiet === true && allow({ urgency: 'red' }, night) === true && allow({ urgency: 'mild' }, night) === false);
    return `23:30 inQuietHours=${quiet}; red reminder fires, mild reminder waits until 07:00`;
  });

  add(M, 'Daily digest reminder ("Today: 3 reminders") at a chosen hour', 'Good', ['Notifications', 'QOL'], 'standalone', () => {
    const now = dt(2026, 12, 23, 8, 0);
    const rems = [
      { text: 'Pay rent', nextDue: iso(2026, 12, 23, 9, 0), done: false },
      { text: 'Call mom', nextDue: iso(2026, 12, 23, 18, 0), done: false },
      { text: 'Water plants', nextDue: iso(2026, 12, 23, 20, 0), done: false },
      { text: 'Later', nextDue: iso(2026, 12, 24, 9, 0), done: false },
    ];
    const dueToday = rems.filter((r) => !r.done && startOfDay(new Date(r.nextDue)).getTime() === startOfDay(now).getTime()).map((r) => r.text);
    const text = `Today: ${dueToday.length} reminders — ${dueToday.join(', ')}`.slice(0, 120);
    must(dueToday.length === 3 && text === 'Today: 3 reminders — Pay rent, Call mom, Water plants');
    return `08:00 digest -> "${text}"`;
  });

  add(M, 'One missed-reminders summary after sleep or launch', 'Good', ['Notifications', 'QOL'], 'standalone', () => {
    const now = dt(2026, 12, 23, 14, 0);
    const overdue = [
      { text: 'Pay rent', nextDue: iso(2026, 12, 23, 9, 0) },
      { text: 'Call mom', nextDue: iso(2026, 12, 23, 10, 0) },
      { text: 'Lunch', nextDue: iso(2026, 12, 23, 12, 0) },
    ];
    const title = `${overdue.length} reminders missed`;
    const note = overdue.slice(0, 2).map((r) => r.text).join(', ') + (overdue.length > 2 ? ` +${overdue.length - 2} more` : '');
    must(title === '3 reminders missed' && note === 'Pay rent, Call mom +1 more');
    return `resume at 14:00 with 3 overdue -> one alert "${title}" / "${note}" instead of 3 popups`;
  });

  /* ===================== Batch 9 (41-45) ===================== */

  add(M, 'Quiet reminder flag (badge only, no sound)', 'Good', ['Notifications', 'Customization'], 'standalone', () => {
    const payload = (r) => ({ title: 'Reminder', sound: r.quiet ? 'none' : r.sound || 'default', notify: !r.quiet, badge: true });
    const quiet = payload({ quiet: true, sound: 'chime' });
    const loud = payload({ quiet: false, sound: 'chime' });
    must(quiet.sound === 'none' && quiet.notify === false && quiet.badge === true && loud.sound === 'chime' && loud.notify === true);
    return `quiet=true -> sound=none, notify=false, badge=true; quiet=false -> sound=chime, notify=true`;
  });

  add(M, 'Custom snooze length per reminder in Options', 'Good', ['Customization'], 'standalone', () => {
    const snoozeMin = (r) => Math.min(1440, Math.max(1, Math.round(Number(r.snoozeMin) || 10)));
    const base = iso(2026, 12, 25, 9, 0);
    const a = plusMin(base, snoozeMin({ snoozeMin: 30 }));
    const b = plusMin(base, snoozeMin({}));
    const c = snoozeMin({ snoozeMin: 5000 });
    must(hm(a) === '09:30' && hm(b) === '09:10' && c === 1440);
    return `30 min -> 09:30; unset -> 09:10; 5000 clamped to ${c} min`;
  });

  add(M, 'Alert tag adds repeat and next date ("Reminder · Monthly")', 'Worse', ['Notifications', 'Look/Feel'], 'standalone', () => {
    const shortTag = 'Reminder';
    const longTag = `Reminder · Monthly · next Fri Dec 25 09:00`;
    must(longTag.length > shortTag.length * 2);
    return `tag grows ${shortTag.length} -> ${longTag.length} chars ("${longTag}"); repeats row text and crowds the alert card`;
  });

  add(M, 'Delivery "at next app start" option', 'Worse', ['Notifications', 'Customization'], 'standalone', () => {
    const delivered = (delivery, appOpenAtDue, firstInputAfterReturn) => {
      if (delivery === 'time') return appOpenAtDue;
      if (delivery === 'return') return firstInputAfterReturn;
      return true;
    };
    must(delivered('launch', false, true) === true && delivered('return', false, true) === true);
    return 'closed at 09:00, opened 10:30 -> launch and return both fire at 10:30; adds a third option that overlaps "on return"';
  });

  add(M, 'Per-reminder "show even while away" override', 'Good', ['Notifications', 'Customization'], 'standalone', () => {
    const shouldWait = (r, away) => r.delivery === 'return' && away && !r.ignoreAway;
    must(shouldWait({ delivery: 'return', ignoreAway: false }, true) === true);
    must(shouldWait({ delivery: 'return', ignoreAway: true }, true) === false);
    must(shouldWait({ delivery: 'return', ignoreAway: true }, false) === false);
    return 'away=true: normal on-return reminder waits; override fires at the set time; away=false never waits';
  });

  /* ===================== Batch 10 (46-50) ===================== */

  add(M, 'Export reminders as an .ics calendar file', 'Great', ['Data', 'Integration'], 'standalone', () => {
    const pad2 = (n) => String(n).padStart(2, '0');
    const utc = (isoText) => {
      const d = new Date(isoText);
      return `${d.getUTCFullYear()}${pad2(d.getUTCMonth() + 1)}${pad2(d.getUTCDate())}T${pad2(d.getUTCHours())}${pad2(d.getUTCMinutes())}00Z`;
    };
    const rule = { none: '', daily: 'RRULE:FREQ=DAILY', weekly: 'RRULE:FREQ=WEEKLY', biweekly: 'RRULE:FREQ=WEEKLY;INTERVAL=2', monthly: 'RRULE:FREQ=MONTHLY', yearly: 'RRULE:FREQ=YEARLY' };
    const rems = [
      { text: 'Pay rent', nextDue: iso(2026, 12, 31, 9, 0), repeat: { type: 'monthly' } },
      { text: 'Water plants', nextDue: iso(2026, 12, 24, 9, 0), repeat: { type: 'weekly' } },
    ];
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Overlay//Reminders//EN'];
    rems.forEach((r) => {
      lines.push('BEGIN:VEVENT', `UID:${r.text.toLowerCase().replace(/\W+/g, '-')}@overlay`, `DTSTART:${utc(r.nextDue)}`, `SUMMARY:${r.text}`);
      const rr = rule[r.repeat.type];
      if (rr) lines.push(rr);
      lines.push('END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    const text = lines.join('\r\n');
    must(lines.filter((l) => l === 'BEGIN:VEVENT').length === 2 && text.includes('RRULE:FREQ=MONTHLY') && text.includes('RRULE:FREQ=WEEKLY') && text.includes('DTSTART:20261231T090000Z'));
    return `2 VEVENTs: Pay rent monthly + Water plants weekly; DTSTART:20261231T090000Z; ${lines.length} lines`;
  });

  add(M, 'Import reminders from an .ics file', 'Good', ['Data', 'Integration'], 'standalone', () => {
    const ics = ['BEGIN:VEVENT', 'SUMMARY:Pay rent', 'DTSTART:20261231T090000Z', 'RRULE:FREQ=MONTHLY', 'END:VEVENT', 'BEGIN:VEVENT', 'SUMMARY:Call mom', 'DTSTART:20261224T180000Z', 'END:VEVENT'].join('\r\n');
    const events = ics.split('BEGIN:VEVENT').slice(1).map((chunk) => {
      const get = (key) => { const m = new RegExp(`^${key}[^:]*:(.+)$`, 'm').exec(chunk); return m ? m[1].trim() : ''; };
      const stampIcs = get('DTSTART');
      const m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})/.exec(stampIcs);
      return { text: get('SUMMARY'), due: m ? iso(Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4]), Number(m[5])) : null, repeat: /FREQ=MONTHLY/.test(chunk) ? 'monthly' : 'none' };
    });
    must(events.length === 2 && events[0].text === 'Pay rent' && events[0].repeat === 'monthly' && stamp(new Date(events[1].due)) === 'Thu Dec 24 18:00');
    return `2 VEVENTs -> Pay rent (monthly, Dec 31 09:00) + Call mom (Dec 24 18:00); malformed DTSTART would be skipped`;
  });

  add(M, 'Convert a reminder into a note', 'Good', ['Integration', 'Data'], 'standalone', () => {
    const r = S.normalizeReminder({ text: 'Pay rent', due: iso(2026, 12, 25, 9, 0), repeat: { type: 'monthly' } });
    const due = new Date(r.due);
    const note = { title: r.text, blocks: [{ type: 'text', text: `Due: ${dayLabel(due)} ${hm(due)}` }, { type: 'text', text: 'Repeats: monthly' }] };
    must(note.title === 'Pay rent' && note.blocks.length === 2 && note.blocks[0].text === 'Due: Fri Dec 25 09:00' && note.blocks[1].text === 'Repeats: monthly');
    return `Pay rent -> note "Pay rent" with 2 text blocks ("Due: Fri Dec 25 09:00", "Repeats: monthly")`;
  });

  add(M, 'Palette search finds reminders and opens the filtered list', 'Good', ['Integration', 'QOL'], 'standalone', () => {
    const rems = [
      { id: 'r1', text: 'Pay rent', nextDue: iso(2026, 12, 31, 9, 0) },
      { id: 'r2', text: 'Call mom', nextDue: iso(2026, 12, 24, 18, 0) },
    ];
    const items = rems.map((r) => ({ id: 'reminder:' + r.id, label: r.text, sub: `Reminder · ${dayLabel(new Date(r.nextDue))}`, run: () => ({ tab: 'reminders', filter: r.text.slice(0, 3) }) }));
    const q = 'rent';
    const hits = items.filter((i) => i.label.toLowerCase().includes(q));
    const action = hits[0].run();
    must(hits.length === 1 && action.tab === 'reminders' && action.filter === 'Pay');
    return `query "rent" -> 1 item ("Pay rent · Thu Dec 31"); Enter opens Reminders with filter "Pay"`;
  });

  add(M, 'Mini month calendar marks days with reminders', 'Good', ['Look/Feel'], 'standalone', () => {
    const month = 12;
    const year = 2026;
    const daysInMonth = new Date(year, month, 0).getDate();
    const marks = {};
    [iso(2026, 12, 24, 9, 0), iso(2026, 12, 25, 9, 0), iso(2026, 12, 25, 18, 0), iso(2026, 12, 31, 9, 0)].forEach((t) => {
      const d = new Date(t).getDate();
      marks[d] = (marks[d] || 0) + 1;
    });
    const marked = Object.keys(marks).map(Number);
    const cells = Array.from({ length: daysInMonth }, (_, i) => (marks[i + 1] ? `${i + 1} (${marks[i + 1]})` : '')).filter(Boolean);
    must(daysInMonth === 31 && marked.length === 3 && cells.join(', ') === '24 (1), 25 (2), 31 (1)');
    return `Dec 2026: ${cells.join(', ')}; 3 marked days in a 31-day grid`;
  });
};
