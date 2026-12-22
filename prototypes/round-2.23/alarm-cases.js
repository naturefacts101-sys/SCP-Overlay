'use strict';

/* Alarm — 50 prototype ideas in 10 batches of 5. */

module.exports = function (T) {
  const { add, must, S, OH, fs, path, root } = T;
  const MOD = 'Alarm';
  const min = (m) => m * 60000;
  const now = new Date(2026, 11, 21, 14, 10, 0).getTime(); /* Mon 21 Dec 2026, 14:10 local */
  const stamp = (d) => d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  const minsOf = (label) => { const m = /in (?:(\d+)h )?(\d+)m/.exec(label || ''); return m ? Number(m[1] || 0) * 60 + Number(m[2]) : Infinity; };

  /* ---------- Batch 1 (1-5) ---------- */
  add(MOD, 'One-time alarm ("Once")', 'Great', ['QOL', 'Notifications'], 'helper', () => {
    const once = { id: 'o1', time: '08:00', date: '2026-12-22', label: 'Dentist', enabled: true };
    const at = new Date(2026, 11, 22, 8, 0, 0);
    const next = at.getTime() > now ? at : null;
    const norm = S.normalizeAlarm(once);
    const fired = Object.assign({}, norm, { enabled: false });
    must(next && next.getDate() === 22 && norm && !('date' in norm) && fired.enabled === false);
    return `Once Tue 08:00 -> next ring ${stamp(next)} 08:00; then enabled=false; normalizeAlarm drops "date", so the alarm schema needs the once/date fields`;
  });
  add(MOD, 'Catch-up window: ring up to 3 minutes late', 'Brilliant', ['Notifications', 'Performance'], 'standalone', () => {
    const scheduled = new Date(2026, 11, 21, 8, 0, 0).getTime();
    const inWindow = (s, checkedMs, win) => { const d = checkedMs - s; return d >= 0 && d <= win; };
    must(inWindow(scheduled, scheduled + 90000, 180000) === true);
    must(inWindow(scheduled, scheduled + 300000, 180000) === false);
    return `08:00 alarm checked 08:01:30 -> 90 s late, rings (window 3 min); checked 08:05 -> 300 s, skipped; today's exact-minute check misses the 08:01:30 case`;
  });
  add(MOD, 'Missed-alarm notice after sleep or shutdown', 'Great', ['Notifications', 'Data'], 'standalone', () => {
    const lastSeen = new Date(2026, 11, 21, 7, 30, 0).getTime();
    const wake = new Date(2026, 11, 21, 9, 0, 0).getTime();
    const alarms = [{ time: '08:00', label: 'Wake', days: [1] }, { time: '09:30', label: 'Later', days: [] }];
    const missed = alarms.filter((a) => {
      const [h, m] = a.time.split(':').map(Number);
      const at = new Date(2026, 11, 21, h, m, 0, 0).getTime();
      return at > lastSeen && at <= wake && (!a.days.length || a.days.includes(1));
    });
    must(missed.length === 1 && missed[0].label === 'Wake');
    return `last seen 07:30, back 09:00 -> missed [08:00 Wake]; 09:30 Later not missed yet; notice "1 alarm was missed while you were away" with a Ring now button`;
  });
  add(MOD, 'Interval alarm ("every 2 h between 09:00 and 21:00")', 'Great', ['QOL', 'Notifications'], 'standalone', () => {
    const times = [];
    for (let t = 9 * 60; t <= 21 * 60; t += 120) times.push(`${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`);
    const nowMin = 14 * 60 + 10;
    const next = times.find((s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m > nowMin; });
    must(times.length === 7 && times[0] === '09:00' && times[6] === '21:00' && next === '15:00');
    return `every 2 h from 09:00 to 21:00 -> 7 rings (09:00, 11:00 … 21:00, end included); from 14:10 next is 15:00; needs start, end and gap fields`;
  });
  add(MOD, 'Skip next ring', 'Great', ['QOL', 'Notifications'], 'helper', () => {
    const base = new Date(2026, 11, 21, 14, 10, 0);
    const label = OH.nextAlarmLabel({ time: '08:00' }, base);
    const afterSkip = OH.nextAlarmLabel({ time: '08:00' }, new Date(2026, 11, 22, 8, 1, 0));
    must(label === 'Tue 08:00 · in 17h 50m' && /Wed 08:00/.test(afterSkip));
    return `next ring "${label}"; Skip next -> "${afterSkip}"; the skip key is the next ring timestamp and clears after that ring`;
  });

  /* ---------- Batch 2 (6-10) ---------- */
  add(MOD, 'Edit an alarm time inline', 'Brilliant', ['QOL', 'Accessibility/Ease of use'], 'helper', () => {
    const ok = S.ALARM_TIME_RE.test('07:30') && !S.ALARM_TIME_RE.test('25:00') && !S.ALARM_TIME_RE.test('7:30');
    const edited = S.normalizeAlarm({ id: 'a1', time: S.ALARM_TIME_RE.test('07:30') ? '07:30' : '08:00', label: 'Wake', days: [] });
    const next = OH.nextAlarmLabel(edited, new Date(2026, 11, 21, 14, 10, 0));
    must(ok && edited.time === '07:30' && /Tue 07:30/.test(next));
    return `08:00 -> 07:30 accepted, next ring "${next}"; "25:00" and "7:30" rejected, alarm keeps 08:00; saves without re-adding it`;
  });
  add(MOD, 'Edit an alarm name and note inline', 'Great', ['QOL', 'Accessibility/Ease of use'], 'helper', () => {
    const a = S.normalizeAlarm({ id: 'a1', time: '08:00', label: 'L'.repeat(60), note: 'N'.repeat(120), enabled: true });
    const b = S.normalizeAlarm({ id: 'a2', time: '08:00', label: '  ', note: '', enabled: true });
    must(a.label.length === 40 && a.note.length === 80 && (b.label.trim() || 'Alarm') === 'Alarm');
    return `60-char label -> 40; 120-char note -> 80; blank label -> fallback "Alarm"; blur saves, next ring label updates at once`;
  });
  add(MOD, 'Duplicate an alarm', 'Great', ['QOL'], 'helper', () => {
    const orig = S.normalizeAlarm({ id: 'a1', time: '08:00', label: 'Wake', note: 'Up', days: [3, 1, 1], urgency: 'alert', sound: 'chime', enabled: false });
    const copy = Object.assign({}, orig, { id: 'a2', enabled: true });
    must(copy.id !== orig.id && copy.time === orig.time && copy.days.join(',') === '1,3' && copy.enabled === true && orig.enabled === false);
    return `copy 08:00 Wake (Mon, Wed; paused) -> new id a2, same time/days/options, switched on; original stays paused`;
  });
  add(MOD, 'Undo a deleted alarm', 'Great', ['Data', 'QOL'], 'standalone', () => {
    const list = [{ id: 'a', time: '07:00' }, { id: 'b', time: '08:00' }, { id: 'c', time: '09:00' }];
    const sorted = () => list.slice().sort((x, y) => x.time.localeCompare(y.time));
    const idx = sorted().findIndex((x) => x.id === 'b');
    const [gone] = list.slice().sort((x, y) => x.time.localeCompare(y.time)).splice(idx, 1);
    list.splice(list.findIndex((x) => x.id === 'b'), 1);
    must(list.map((x) => x.id).join('') === 'ac');
    list.push(gone);
    must(sorted().map((x) => x.id).join('') === 'abc');
    return `delete 08:00 -> [07:00, 09:00]; Undo -> [07:00, 08:00, 09:00] back in time order with the same id and options`;
  });
  add(MOD, 'Hold-to-confirm delete on alarm rows', 'Good', ['Accessibility/Ease of use', 'Security'], 'standalone', () => {
    const press = (holdMs) => { const armed = holdMs >= 600; return { armed, deleted: armed }; };
    must(press(650).deleted === true && press(400).armed === false && press(400).deleted === false);
    return `hold 650 ms -> delete armed and fires; release at 400 ms -> cancelled, alarm stays; the switch sits next to Delete on a slim row`;
  });

  /* ---------- Batch 3 (11-15) ---------- */
  add(MOD, 'Pause all alarms until tomorrow', 'Great', ['QOL', 'Notifications'], 'standalone', () => {
    const resumeAt = new Date(2026, 11, 22, 0, 0, 0);
    const active = (at) => at >= resumeAt.getTime();
    must(active(new Date(2026, 11, 21, 23, 0, 0).getTime()) === false);
    must(active(new Date(2026, 11, 22, 8, 0, 0).getTime()) === true);
    return `Pause until tomorrow -> resumeAt Tue 00:00; a Mon 23:00 ring is skipped, Tue 08:00 rings; one button sets pausedUntil on every alarm`;
  });
  add(MOD, 'Vacation pause: pause all alarms until a date', 'Good', ['Customization', 'Notifications'], 'standalone', () => {
    const resume = new Date(2026, 11, 28, 0, 0, 0);
    const days = Math.ceil((resume.getTime() - now) / 86400000);
    const active = (at) => at >= resume.getTime();
    must(days === 7 && active(new Date(2026, 11, 25, 8, 0, 0).getTime()) === false && active(new Date(2026, 11, 28, 8, 0, 0).getTime()) === true);
    return `until 28 Dec 00:00 (7 days) -> 3 alarms paused; 25 Dec ring skipped, 28 Dec 08:00 rings; list header shows "Paused until 28 Dec"`;
  });
  add(MOD, 'Day-off exceptions for an alarm', 'Good', ['Customization', 'Integration'], 'standalone', () => {
    const days = [1, 2, 3, 4, 5];
    const offs = ['2026-12-25'];
    const next = (base) => {
      for (let d = 0; d < 14; d += 1) {
        const at = new Date(base.getFullYear(), base.getMonth(), base.getDate() + d, 8, 0, 0);
        const key = `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, '0')}-${String(at.getDate()).padStart(2, '0')}`;
        if (!days.includes(at.getDay()) || offs.includes(key) || at.getTime() <= base.getTime()) continue;
        return at;
      }
      return null;
    };
    const n = next(new Date(2026, 11, 24, 9, 0, 0));
    must(n && n.getDate() === 28 && n.getDay() === 1);
    return `weekday 08:00 alarm with 25 Dec off: from Thu 24 Dec 09:00 next ring is ${stamp(n)} 08:00 (the helper would give Fri 25); needs a date list`;
  });
  add(MOD, 'Fold paused alarms into a "Paused (3)" section', 'Good', ['Look/Feel', 'Accessibility/Ease of use'], 'standalone', () => {
    const alarms = [{ enabled: true }, { enabled: false }, { enabled: false }, { enabled: true }, { enabled: false }];
    const paused = alarms.filter((a) => !a.enabled);
    const active = alarms.filter((a) => a.enabled);
    const label = paused.length ? `Paused (${paused.length})` : 'Paused';
    must(paused.length === 3 && active.length === 2 && label === 'Paused (3)');
    return `5 alarms, 2 on + 3 off -> 2 active rows and a fold "${label}"; opening it shows the 3 paused alarms; all on -> fold hidden`;
  });
  add(MOD, 'Sort alarms by next ring instead of time of day', 'Good', ['QOL', 'Look/Feel'], 'helper', () => {
    const base = new Date(2026, 11, 21, 14, 10, 0);
    const a = { id: 'a', time: '08:00', days: [6], enabled: true };
    const b = { id: 'b', time: '20:00', days: [], enabled: true };
    const la = OH.nextAlarmLabel(a, base);
    const lb = OH.nextAlarmLabel(b, base);
    must(minsOf(lb) < minsOf(la));
    const order = [a, b].sort((x, y) => minsOf(OH.nextAlarmLabel(x, base)) - minsOf(OH.nextAlarmLabel(y, base))).map((x) => x.id).join('');
    must(order === 'ba');
    return `helpers: Sat 08:00 "${la}" vs Mon 20:00 "${lb}" -> next-ring order [b, a]; the time-of-day sort kept [a, b]`;
  });

  /* ---------- Batch 4 (16-20) ---------- */
  add(MOD, 'Weekday shortcut buttons in the alarm form', 'Good', ['QOL', 'Accessibility/Ease of use'], 'helper', () => {
    const presets = { weekdays: [1, 2, 3, 4, 5], weekend: [0, 6] };
    const draft = { days: [] };
    draft.days = presets.weekdays.slice();
    must(draft.days.join(',') === '1,2,3,4,5');
    draft.days = presets.weekend.slice();
    const norm = S.normalizeAlarm({ id: 'a1', time: '08:00', days: draft.days });
    must(norm.days.join(',') === '0,6');
    return `"Mon–Fri" -> days [1,2,3,4,5]; "Weekend" -> normalizeAlarm sorts to [0,6]; tapping the active preset again clears to every day`;
  });
  add(MOD, 'Every-other-week alarm repeat', 'Good', ['Customization'], 'standalone', () => {
    const anchor = new Date(2026, 11, 21, 8, 0, 0);
    const everyOther = (base) => {
      for (let d = 0; d < 28; d += 1) {
        const t = new Date(base.getFullYear(), base.getMonth(), base.getDate() + d, 8, 0, 0);
        if (t.getDay() !== 1 || t.getTime() <= base.getTime()) continue;
        if (Math.floor((t.getTime() - anchor.getTime()) / (7 * 86400000)) % 2 === 0) return t;
      }
      return null;
    };
    const a = everyOther(new Date(2026, 11, 21, 9, 0, 0));
    const b = everyOther(new Date(2026, 11, 28, 9, 0, 0));
    must(a && a.getDate() === 4 && b && b.getDate() === 4);
    return `anchor Mon 21 Dec 08:00, every 2 weeks -> from Mon 21 09:00 next is ${stamp(a)}; from off-week Mon 28 09:00 also ${stamp(b)}; needs an anchor date`;
  });
  add(MOD, 'End date: stop an alarm after a date', 'Good', ['Customization', 'QOL'], 'standalone', () => {
    const alarm = { time: '08:00', days: [1, 2, 3, 4, 5], endDate: '2026-12-31' };
    const next = (from) => {
      for (let d = 0; d < 14; d += 1) {
        const t = new Date(from.getFullYear(), from.getMonth(), from.getDate() + d, 8, 0, 0);
        const key = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
        if (alarm.days.includes(t.getDay()) && t.getTime() > from.getTime() && key <= alarm.endDate) return t;
      }
      return null;
    };
    const a = next(new Date(2026, 11, 30, 9, 0, 0));
    must(a && a.getDate() === 31 && next(new Date(2026, 11, 31, 9, 0, 0)) === null);
    return `weekday 08:00 alarm ending 31 Dec: from Wed 30 09:00 next ring Thu 31 08:00; from Thu 31 09:00 no more rings; auto-pauses after the end date`;
  });
  add(MOD, 'Batch add several times at once', 'Good', ['QOL', 'Accessibility/Ease of use'], 'helper', () => {
    const parts = String('07:00, 07:30, 08:00, 25:99').split(/[,\s]+/).filter(Boolean);
    const good = parts.filter((s) => S.ALARM_TIME_RE.test(s));
    const items = good.map((time, i) => S.normalizeAlarm({ id: 'b' + i, time, label: 'Batch' }));
    must(parts.length === 4 && good.join(',') === '07:00,07:30,08:00' && items.length === 3);
    return `"07:00, 07:30, 08:00, 25:99" -> 3 alarms added (07:00, 07:30, 08:00) with label "Batch"; 25:99 skipped and counted`;
  });
  add(MOD, 'Alarm quick-start presets', 'Good', ['Onboarding', 'QOL'], 'helper', () => {
    const presets = [{ name: 'Wake up', time: '07:00', days: [1, 2, 3, 4, 5] }, { name: 'Lunch', time: '12:00', days: [] }, { name: 'Wind down', time: '22:30', days: [] }];
    const made = presets.map((p, i) => S.normalizeAlarm({ id: 'p' + i, time: p.time, label: p.name, days: p.days }));
    must(made.length === 3 && made[0].days.join(',') === '1,2,3,4,5' && made[1].time === '12:00' && made[2].label === 'Wind down');
    return `3 presets -> "Wake up" 07:00 Mon–Fri (${made[0].days.length} days), "Lunch" 12:00 daily, "Wind down" 22:30 daily; one tap fills time, name and days`;
  });

  /* ---------- Batch 5 (21-25) ---------- */
  add(MOD, 'Human weekday summary ("Weekdays", "Mon, Wed, Fri")', 'Good', ['Look/Feel', 'Accessibility/Ease of use'], 'helper', () => {
    const summary = (days) => {
      const d = [...new Set(days || [])].sort((a, b) => a - b);
      if (!d.length || d.length === 7) return 'Every day';
      if (d.join(',') === '1,2,3,4,5') return 'Weekdays';
      if (d.join(',') === '0,6') return 'Weekends';
      return d.map((x) => S.WEEKDAYS[x]).join(', ');
    };
    must(summary([]) === 'Every day' && summary([5, 1, 4, 2, 3]) === 'Weekdays' && summary([6, 0]) === 'Weekends' && summary([1, 3, 5]) === 'Mon, Wed, Fri');
    return `[] -> "Every day"; Mon–Fri -> "Weekdays"; Sat+Sun -> "Weekends"; [1,3,5] -> "Mon, Wed, Fri" (helper WEEKDAYS); shorter row meta`;
  });
  add(MOD, 'Weekday letter badges on each alarm row', 'Good', ['Look/Feel', 'Accessibility/Ease of use'], 'helper', () => {
    const order = [1, 2, 3, 4, 5, 6, 0];
    const badges = (days) => order.map((d) => ({ d, letter: S.WEEKDAYS[d][0], on: days.length ? days.includes(d) : true }));
    const every = badges([]);
    const monWed = badges([3, 1]);
    must(every.every((b) => b.on) && monWed.filter((b) => b.on).map((b) => b.letter).join('') === 'MW');
    return `days [] -> M T W T F S S all on (every day); days [1,3] -> only M and W on; 7 small letters replace the text day list`;
  });
  add(MOD, 'Alarm list summary header ("2 active · next Mon 20:00")', 'Good', ['Look/Feel', 'Notifications'], 'helper', () => {
    const base = new Date(2026, 11, 21, 14, 10, 0);
    const alarms = [S.normalizeAlarm({ id: 'a1', time: '08:00', enabled: true }), S.normalizeAlarm({ id: 'a2', time: '20:00', enabled: true }), S.normalizeAlarm({ id: 'a3', time: '06:00', enabled: false })];
    const active = alarms.filter((a) => a.enabled);
    const nextMin = active.map((a) => OH.nextAlarmLabel(a, base)).sort((x, y) => minsOf(x) - minsOf(y))[0];
    const header = `${active.length} active · next ${nextMin.replace(/ · in .*/, '')}`;
    must(header === '2 active · next Mon 20:00');
    return `3 alarms (2 on) -> header "${header}"; paused 06:00 is not counted; updates when a switch changes`;
  });
  add(MOD, 'Group alarms by Morning / Afternoon / Evening', 'Meh/Ok', ['Look/Feel'], 'standalone', () => {
    const part = (time) => { const h = Number(String(time).slice(0, 2)); return h < 12 ? 'Morning' : h < 17 ? 'Afternoon' : 'Evening'; };
    const alarms = [{ time: '07:00' }, { time: '12:30' }, { time: '20:00' }, { time: '08:15' }];
    const groups = {};
    alarms.forEach((a) => { (groups[part(a.time)] = groups[part(a.time)] || []).push(a.time); });
    must(Object.keys(groups).join(',') === 'Morning,Afternoon,Evening' && groups.Morning.length === 2 && groups.Evening[0] === '20:00');
    return `4 alarms -> Morning [07:00, 08:15], Afternoon [12:30], Evening [20:00]; adds 3 headings and can split a 2-alarm list`;
  });
  add(MOD, 'Alarm count badge on the Alarm tab', 'Good', ['Notifications', 'Look/Feel'], 'standalone', () => {
    const badge = (list) => { const n = list.filter((a) => a && a.enabled !== false).length; return n ? String(n) : ''; };
    must(badge([{ enabled: true }, { enabled: false }, { enabled: true }]) === '2' && badge([{ enabled: false }]) === '');
    return `3 alarms, 2 on -> badge "2"; all paused -> hidden; sits next to the Timer badge and says how many alarms will ring`;
  });

  /* ---------- Batch 6 (26-30) ---------- */
  add(MOD, 'Next alarm chip in the footer', 'Good', ['Notifications', 'Look/Feel'], 'helper', () => {
    const base = new Date(2026, 11, 21, 14, 10, 0);
    const alarms = [{ time: '08:00', days: [1], enabled: true }, { time: '20:00', days: [], enabled: true }, { time: '06:00', days: [], enabled: false }];
    const labels = alarms.filter((a) => a.enabled).map((a) => OH.nextAlarmLabel(a, base)).sort((x, y) => minsOf(x) - minsOf(y));
    const best = labels[0];
    const chip = `Next alarm: ${best.split(' · ')[0]} (${best.split(' · ')[1]})`;
    must(chip === 'Next alarm: Mon 20:00 (in 5h 50m)');
    return `helper labels: Mon 20:00 "in 5h 50m" beats Tue 08:00 "in 17h 50m" -> footer "${chip}"; paused 06:00 ignored`;
  });
  add(MOD, 'Test button on each alarm row', 'Great', ['Onboarding', 'Notifications'], 'helper', () => {
    const calls = [];
    const ring = (alarm) => calls.push({ title: 'Alarm', message: alarm.note || alarm.label || `It is ${alarm.time}`, urgency: alarm.urgency || '' });
    ring(S.normalizeAlarm({ id: 't1', time: '08:00', label: 'Wake', note: 'Time to get up', urgency: 'alert', sound: 'chime' }));
    must(calls.length === 1 && calls[0].message === 'Time to get up' && calls[0].urgency === 'alert');
    return `row "Test" -> alert card preview {message: "Time to get up", urgency: "alert"}; no lastFired or stat changed; uses the alarm's own urgency and sound`;
  });
  add(MOD, 'Last rang time in the alarm row', 'Good', ['Data', 'Look/Feel'], 'standalone', () => {
    const ago = (last, at) => {
      if (!last) return 'Not rung yet';
      const ms = at - last;
      return ms < 60000 ? 'Rang just now' : ms < 3600000 ? `Rang ${Math.round(ms / 60000)} min ago` : `Rang ${Math.round(ms / 3600000)} h ago`;
    };
    must(ago(null, now) === 'Not rung yet' && ago(now - 2 * 3600000, now) === 'Rang 2 h ago' && ago(now - 30000, now) === 'Rang just now');
    return `lastFired null -> "Not rung yet"; 2 h ago -> "Rang 2 h ago"; 30 s ago -> "Rang just now"; reuses the existing lastFired stamp`;
  });
  add(MOD, 'Ring history log (last 10 rings)', 'Good', ['Data', 'Notifications'], 'standalone', () => {
    let log = [];
    const record = (entry) => { log.unshift(entry); log = log.slice(0, 10); };
    for (let i = 1; i <= 12; i += 1) record({ time: '08:0' + (i % 10), label: 'Wake', action: i % 2 ? 'dismissed' : 'snoozed' });
    must(log.length === 10 && log[0].label === 'Wake' && log.filter((e) => e.action === 'snoozed').length === 5);
    return `12 rings -> last 10 kept, newest first; 5 dismissed / 5 snoozed; needs one new state array (lastFired keeps only the latest slot)`;
  });
  add(MOD, 'Dismiss streak per alarm ("kept 5 days")', 'Good', ['Data', 'Onboarding'], 'standalone', () => {
    const days = ['2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21'];
    const streak = (list, today) => {
      const set = new Set(list);
      let n = 0;
      const d = new Date(today + 'T00:00:00Z');
      if (!set.has(today)) d.setUTCDate(d.getUTCDate() - 1);
      while (set.has(d.toISOString().slice(0, 10))) { n += 1; d.setUTCDate(d.getUTCDate() - 1); }
      return n;
    };
    must(streak(days, '2026-12-21') === 5 && streak(days, '2026-12-22') === 5 && streak(days, '2026-12-24') === 0);
    return `ring dates 17–21 Dec -> "kept 5 days" on 21 Dec and 22 Dec; on 24 Dec -> 0; needs a per-alarm done-date list`;
  });

  /* ---------- Batch 7 (31-35) ---------- */
  add(MOD, 'Duplicate alarm warning with "Add anyway"', 'Good', ['QOL', 'Security'], 'helper', () => {
    const list = [S.normalizeAlarm({ id: 'a1', time: '08:00', days: [1, 2, 3, 4, 5], label: 'Wake' })];
    const draft = S.normalizeAlarm({ id: 'a2', time: '08:00', days: [5, 4, 3, 2, 1], label: 'Wake up' });
    const dup = list.find((a) => a.time === draft.time && a.days.join(',') === draft.days.join(','));
    must(Boolean(dup));
    return `adding 08:00 Mon–Fri again -> warning "An alarm already rings at 08:00 on these days"; "Add anyway" still saves; days compared after sorting`;
  });
  add(MOD, 'Alarm limit feedback ("50 / 50 alarms", Add disabled)', 'Good', ['Accessibility/Ease of use', 'Look/Feel'], 'helper', () => {
    const full = Array.from({ length: S.MAX_ALARMS }, (_, i) => S.normalizeAlarm({ id: 'a' + i, time: '08:00' }));
    const state = (n) => ({ label: `${n} / ${S.MAX_ALARMS} alarms`, disabled: n >= S.MAX_ALARMS });
    const a = state(full.length);
    const b = state(full.length - 1);
    must(S.MAX_ALARMS === 50 && a.disabled && !b.disabled && a.label === '50 / 50 alarms');
    return `full list -> "${a.label}", Add disabled; one less -> "${b.label}", Add enabled; field count stays visible above the form`;
  });
  add(MOD, 'Export alarms as JSON', 'Good', ['Data'], 'helper', () => {
    const src = [
      S.normalizeAlarm({ id: 'a1', time: '08:00', label: 'Wake', note: 'Up', days: [1, 3, 5], urgency: 'alert', sound: 'chime', enabled: true }),
      S.normalizeAlarm({ id: 'a2', time: '20:00', label: 'Wind', days: [], enabled: false }),
    ];
    const json = JSON.stringify({ format: 'overlay-alarms', version: 1, alarms: src });
    const back = JSON.parse(json).alarms.map((a) => S.normalizeAlarm(a));
    must(back.length === 2 && back[0].days.join(',') === '1,3,5' && back[0].urgency === 'alert' && back[1].enabled === false);
    return `2 alarms -> ${json.length} chars JSON; import -> 2 alarms with days [1,3,5], urgency alert and the paused state kept`;
  });
  add(MOD, 'Import alarms from CSV lines', 'Good', ['Data', 'Integration'], 'helper', () => {
    const parse = (line) => {
      const [time, label, when] = line.split(',').map((s) => s.trim());
      if (!S.ALARM_TIME_RE.test(time || '')) return null;
      const days = when === 'weekdays' ? [1, 2, 3, 4, 5] : when === 'weekend' ? [0, 6] : [];
      return S.normalizeAlarm({ id: 'i' + time, time, label: label || '', days });
    };
    const out = ['08:00, Wake up, weekdays', '20:00, Wind down', 'bad line'].map(parse).filter(Boolean);
    must(out.length === 2 && out[0].days.join(',') === '1,2,3,4,5' && out[1].days.length === 0);
    return `3 CSV lines -> 2 alarms: 08:00 "Wake up" Mon–Fri, 20:00 "Wind down" every day; "bad line" skipped`;
  });
  add(MOD, 'Share alarm schedule as plain text', 'Good', ['Data', 'Integration'], 'helper', () => {
    const text = (alarms) => alarms.map((a) => {
      const days = Array.isArray(a.days) && a.days.length ? a.days.map((x) => S.WEEKDAYS[x]).join(' ') : 'every day';
      return `${a.time} ${days}${a.label ? ' ' + a.label : ''}`;
    }).join('\n');
    const out = text([S.normalizeAlarm({ id: 'a1', time: '08:00', days: [1, 2, 3, 4, 5], label: 'Wake' }), S.normalizeAlarm({ id: 'a2', time: '20:00', label: 'Wind' })]);
    must(out === '08:00 Mon Tue Wed Thu Fri Wake\n20:00 every day Wind');
    return `2 alarms -> "${out.replace(/\n/g, ' | ')}"; pastes into a message or a note`;
  });

  /* ---------- Batch 8 (36-40) ---------- */
  add(MOD, 'Per-alarm fade-in lead override', 'Good', ['Customization', 'Notifications'], 'helper', () => {
    const leadFor = (alarm) => S.clamp(Number(alarm.fadeLeadMs) || 0, 0, 60000);
    const custom = S.normalizeAlarm({ id: 'a1', time: '08:00', fadeLeadMs: 15000 });
    must(leadFor({ fadeLeadMs: 15000 }) === 15000 && leadFor({}) === 0 && leadFor({ fadeLeadMs: 90000 }) === 60000 && !('fadeLeadMs' in custom));
    return `fadeLeadMs 15000 -> lead 15 s instead of the kind default 0 s; 90000 clamped to 60 s; normalizeAlarm drops the field until it is added`;
  });
  add(MOD, 'Per-alarm volume override', 'Good', ['Customization', 'Notifications'], 'helper', () => {
    const gain = (alarm, base) => { const v = Number(alarm.volume); return Number.isFinite(v) ? S.clamp(v, 0, 100) / 100 * base : base; };
    must(gain({ volume: 50 }, 0.17) === 0.085 && gain({}, 0.17) === 0.17 && gain({ volume: 500 }, 0.17) === 0.17);
    return `volume 50 with alert gain 0.17 -> 0.085 (−6 dB); no override -> 0.17; 500 clamped to 100% -> 0.17; one more slider in Options`;
  });
  add(MOD, 'Per-alarm ring length ("ring for 60 s")', 'Good', ['Customization', 'Notifications'], 'helper', () => {
    const length = (alarm) => S.clamp(Number(alarm.ringSeconds) || 30, 5, 300);
    must(length({ ringSeconds: 60 }) === 60 && length({}) === 30 && length({ ringSeconds: 1 }) === 5);
    return `ringSeconds 60 -> stops after 60 s; default -> 30 s; 1 clamped to 5 s; dismiss or snooze still ends it earlier`;
  });
  add(MOD, 'Per-alarm default snooze length', 'Good', ['Customization', 'Notifications'], 'helper', () => {
    const snooze = (alarm) => ([5, 10, 15, 30].includes(alarm.snoozeMinutes) ? alarm.snoozeMinutes : 10);
    must(snooze({ snoozeMinutes: 15 }) === 15 && snooze({}) === 10 && snooze({ snoozeMinutes: 99 }) === 10);
    return `per-alarm snooze 15 -> alert card preselects 15 min; unset -> 10 min; 99 falls back to 10; the alert payload already carries snoozeMinutes`;
  });
  add(MOD, 'Override quiet hours for this alarm', 'Good', ['Notifications', 'Customization', 'Security'], 'helper', () => {
    const quietAt = new Date(2026, 11, 21, 23, 30, 0);
    const noon = new Date(2026, 11, 21, 12, 0, 0);
    const allowed = (quiet, alarm) => !quiet || Boolean(alarm.overrideQuiet);
    const quiet = OH.inQuietHours(quietAt, '22:00', '07:00');
    must(quiet === true && allowed(quiet, { overrideQuiet: true }) === true && allowed(quiet, {}) === false && OH.inQuietHours(noon, '22:00', '07:00') === false);
    return `23:30 in quiet hours (helper true): alarm with "Ring in quiet hours" -> allowed; normal alarm -> muted; at 12:00 helper false -> both allowed`;
  });

  /* ---------- Batch 9 (41-45) ---------- */
  add(MOD, 'Volume ramp: start soft and get louder', 'Good', ['Notifications', 'Look/Feel'], 'standalone', () => {
    const ramp = (t, dur, base) => base * Math.min(1, Math.max(0.1, t / dur));
    const at = (s) => Number(ramp(s, 15, 0.17).toFixed(3));
    must(at(0) === 0.017 && at(7.5) === 0.085 && at(15) === 0.17);
    return `15 s ramp from 10% -> gain 0.017 at 0 s, 0.085 at 7.5 s, 0.17 at 15 s; softer start, same peak; needs stepped gain in the audio engine`;
  });
  add(MOD, '12 h / 24 h display toggle for alarm times', 'Good', ['Customization', 'Accessibility/Ease of use'], 'standalone', () => {
    const fmt = (time, h12) => {
      const [h, m] = time.split(':').map(Number);
      if (!h12) return time;
      return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
    };
    must(fmt('08:00', false) === '08:00' && fmt('08:00', true) === '8:00 AM' && fmt('00:05', true) === '12:05 AM' && fmt('20:30', true) === '8:30 PM');
    return `24 h "08:00", "20:30", "00:05" -> 12 h "8:00 AM", "8:30 PM", "12:05 AM"; stored time stays "HH:MM"; rows get 3 characters wider`;
  });
  add(MOD, 'Convert an alarm into a reminder', 'Good', ['Integration', 'Data'], 'helper', () => {
    const alarm = S.normalizeAlarm({ id: 'a1', time: '08:00', label: 'Wake', note: 'Up', days: [1, 2, 3, 4, 5], urgency: 'alert', sound: 'chime' });
    const due = new Date(2026, 11, 22, 8, 0, 0);
    const reminder = S.normalizeReminder({ id: 'r1', text: alarm.label || alarm.note || 'Alarm', due: due.toISOString(), repeat: { type: 'custom', weekdays: alarm.days }, urgency: alarm.urgency, sound: alarm.sound });
    const back = new Date(reminder.due);
    must(reminder && reminder.text === 'Wake' && reminder.repeat.weekdays.join(',') === '1,2,3,4,5' && back.getHours() === 8 && back.getDate() === 22);
    return `alarm 08:00 "Wake" Mon–Fri -> reminder text "Wake", due ${stamp(back)} 08:00, custom days [1–5], alert/chime kept; reminder adds note and delivery`;
  });
  add(MOD, 'Alarm colour tags (Work / Health / Home)', 'Meh/Ok', ['Look/Feel', 'Customization'], 'helper', () => {
    const colour = { Work: '#6ea8fe', Health: '#7fdfae', Home: '#f0b24a' };
    const names = Object.keys(colour);
    must(names.length === 3 && names.every((n) => ['#070809', '#ffffff'].includes(S.readableTextColor(colour[n]))));
    return `3 tags Work/Health/Home -> colours #6ea8fe, #7fdfae, #f0b24a; readableTextColor picks ${S.readableTextColor(colour.Work)} on Work; rows already show name and day badges`;
  });
  add(MOD, 'Snooze 5 on the row for 10 min after it rings', 'Meh/Ok', ['QOL', 'Notifications'], 'standalone', () => {
    const ring = { firedAt: now, snoozeUntil: null };
    ring.snoozeUntil = ring.firedAt + 5 * 60000;
    const dueAgain = (at) => at >= ring.snoozeUntil;
    must(ring.snoozeUntil === now + 5 * 60000 && dueAgain(now + 4 * 60000) === false && dueAgain(now + 5 * 60000) === true);
    return `row shows "Snooze 5" for 10 min after ringing -> rings again at 14:15; the alert card already has Snooze chips, so this is a second place for the same action`;
  });

  /* ---------- Batch 10 (46-50) ---------- */
  add(MOD, 'Manual drag order for alarms', 'Meh/Ok', ['Customization'], 'standalone', () => {
    const list = [{ id: 'a', time: '08:00' }, { id: 'b', time: '12:00' }, { id: 'c', time: '20:00' }];
    const drag = (l, from, to) => { const n = l.slice(); const [m] = n.splice(from, 1); n.splice(to, 0, m); return n.map((x) => x.id).join(''); };
    const order = drag(list, 2, 0);
    const byTime = list.slice().sort((x, y) => x.time.localeCompare(y.time)).map((x) => x.id).join('');
    must(order === 'cab' && byTime === 'abc');
    return `drag 20:00 to top -> [c, a, b]; the current time sort gives [a, b, c], so manual order needs a stored index per alarm`;
  });
  add(MOD, 'Sort enabled alarms before paused ones', 'Meh/Ok', ['Look/Feel'], 'standalone', () => {
    const sort = (list) => list.slice().sort((a, b) => (Number(b.enabled) - Number(a.enabled)) || a.time.localeCompare(b.time));
    const out = sort([{ time: '08:00', enabled: false }, { time: '20:00', enabled: true }, { time: '06:00', enabled: false }, { time: '12:00', enabled: true }]);
    must(out.map((a) => `${a.time}${a.enabled ? '+' : '-'}`).join(' ') === '12:00+ 20:00+ 06:00- 08:00-');
    return `2 on + 2 paused -> ${out.map((a) => `${a.time}${a.enabled ? '' : ' (paused)'}`).join(', ')}; time order breaks when paused alarms are mixed in`;
  });
  add(MOD, 'Spoken alarm name with text-to-speech', 'Worse', ['Notifications'], 'standalone', () => {
    const hits = ['app', 'electron'].flatMap((dir) => fs.readdirSync(path.join(root, dir)).filter((f) => f.endsWith('.js')).map((f) => fs.readFileSync(path.join(root, dir, f), 'utf8'))).join('\n').match(/speechSynthesis|text-to-speech|SpeechSynthesisUtterance/gi) || [];
    must(hits.length === 0);
    return `no speech engine in app/ or electron/ (${hits.length} matches); speaking "Wake, time to get up" needs a new native dependency or cloud call`;
  });
  add(MOD, 'Adaptive wake-up alarm (ring in light sleep)', 'Worse', ['Notifications'], 'standalone', () => {
    const sensors = ['accelerometer', 'heart-rate', 'sleep-stage'];
    const have = sensors.filter((s) => typeof globalThis[s] !== 'undefined');
    must(have.length === 0);
    return `needs sleep-stage or motion sensors (${sensors.join(', ')}): ${have.length} available in the desktop shell; a clock alarm cannot detect light sleep`;
  });
  add(MOD, 'Random alarm tone from a chosen set', 'Meh/Ok', ['Customization', 'Notifications'], 'standalone', () => {
    const pick = (tones, seed) => tones[seed % tones.length];
    const tones = ['chime', 'pulse', 'default'];
    const seq = [3, 4, 5, 6].map((s) => pick(tones, s));
    must(seq.join(',') === 'chime,pulse,default,chime');
    return `tones [chime, pulse, default] with seeds 3..6 -> ${seq.join(' → ')}; repeatable only in the test; real rings need Math.random and lose the "same sound every day" cue`;
  });
};
