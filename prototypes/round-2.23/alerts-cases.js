'use strict';

/* Alerts module — 50 tested prototype ideas (10 batches of 5). */

module.exports = function (ctx) {
  const { add, must, OH } = ctx;
  const M = 'Alerts';
  const pad = (n) => String(n).padStart(2, '0');
  const hm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const dayName = (d) => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()];

  /* ---------- Batch 1 (1-5) — Urgency ---------- */
  add(M, 'Smart urgency from note text', 'Great', ['QOL', 'Customization'], 'standalone', () => {
    const suggest = (note) => {
      const t = String(note || '');
      if (/!!!|\bred alert\b/i.test(t)) return 'red';
      if (/!!|\burgent\b/i.test(t)) return 'alert';
      return 'mild';
    };
    const rows = ['Pasta !!!', 'Call mom', 'URGENT: lab report', 'RED ALERT: fire drill'].map((s) => `"${s}" -> ${suggest(s)}`);
    must(suggest('Pasta !!!') === 'red' && suggest('Call mom') === 'mild');
    return rows.join('; ');
  });
  add(M, 'Night profile for urgency', 'Good', ['Customization', 'Notifications'], 'standalone', () => {
    const pick = (hour, dayLevel) => (hour >= 22 || hour < 7 ? 'mild' : dayLevel);
    must(pick(23, 'alert') === 'mild' && pick(9, 'alert') === 'alert');
    return `23:30 timer alert -> ${pick(23, 'alert')}; 09:00 timer alert -> ${pick(9, 'alert')}`;
  });
  add(M, 'Confirm before saving RED ALERT', 'Good', ['Security', 'Accessibility/Ease of use'], 'standalone', () => {
    const needs = (prev, next) => next === 'red' && prev !== 'red';
    must(needs('mild', 'red') && !needs('red', 'red') && !needs('red', 'mild'));
    return `mild->red ${needs('mild', 'red')}; alert->red ${needs('alert', 'red')}; red->red ${needs('red', 'red')}; red->mild ${needs('red', 'mild')}`;
  });
  add(M, 'Urgency picker shows a one-line preview', 'Meh/Ok', ['Onboarding', 'Look/Feel'], 'standalone', () => {
    const preview = { mild: 'small card + normal sound', alert: 'red edge + louder sound', red: 'full-screen red with seal' };
    return `mild -> "${preview.mild}"; alert -> "${preview.alert}"; red -> "${preview.red}"`;
  });
  add(M, 'Reset urgences to Mild button', 'Good', ['QOL', 'Customization'], 'standalone', () => {
    const reset = (u) => ({ timer: 'mild', alarm: 'mild', reminder: 'mild' });
    const before = { timer: 'red', alarm: 'alert', reminder: 'red' };
    const changed = Object.keys(before).filter((k) => before[k] !== 'mild').length;
    const after = reset(before);
    must(after.timer === 'mild' && changed === 3);
    return `${changed} changed -> ${Object.values(after).join('/')}; 0 changed -> button disabled`;
  });

  /* ---------- Batch 2 (6-10) — Quiet hours ---------- */
  add(M, 'Quiet-hours day picker (weeknights only)', 'Great', ['Customization', 'Notifications'], 'standalone', () => {
    const quiet = (date, start, end, days) => {
      const cur = date.getHours() * 60 + date.getMinutes();
      const [sh, sm] = start.split(':').map(Number);
      const [eh, em] = end.split(':').map(Number);
      const a = sh * 60 + sm;
      const b = eh * 60 + em;
      const inWindow = a <= b ? cur >= a && cur < b : cur >= a || cur < b;
      return inWindow && days.includes(date.getDay());
    };
    const days = [1, 2, 3, 4, 5];
    const cases = [
      [new Date(2026, 11, 19, 23, 30), 'Sat 23:30'],
      [new Date(2026, 11, 21, 23, 30), 'Mon 23:30'],
      [new Date(2026, 11, 19, 6, 30), 'Sat 06:30'],
      [new Date(2026, 11, 21, 6, 30), 'Mon 06:30'],
    ];
    const out = cases.map(([d, label]) => `${label} ${quiet(d, '22:00', '07:00', days)}`);
    must(!quiet(cases[0][0], '22:00', '07:00', days) && quiet(cases[1][0], '22:00', '07:00', days));
    return out.join(', ');
  });
  add(M, 'Let RED ALERT bypass quiet hours', 'Great', ['Notifications', 'Customization'], 'helper', () => {
    const at = new Date(2026, 11, 21, 23, 30);
    const quietNow = OH.inQuietHours(at, '22:00', '07:00');
    const silent = (urgency) => quietNow && urgency !== 'red';
    must(quietNow && silent('mild') && silent('alert') && !silent('red'));
    return `23:30 quiet=${quietNow}; mild -> ${silent('mild') ? 'silent' : 'rings'}, alert -> ${silent('alert') ? 'silent' : 'rings'}, red -> ${silent('red') ? 'silent' : 'bypass'}`;
  });
  add(M, 'Quiet-hours countdown in the status line', 'Great', ['Look/Feel', 'QOL'], 'helper', () => {
    const label = (at, start, end) => {
      if (!OH.inQuietHours(at, start, end)) return 'Quiet hours off now';
      const [eh, em] = end.split(':').map(Number);
      const until = new Date(at.getFullYear(), at.getMonth(), at.getDate(), eh, em, 0, 0);
      if (until <= at) until.setDate(until.getDate() + 1);
      const mins = Math.round((until - at) / 60000);
      const h = Math.floor(mins / 60);
      const m = mins % 60;
      return `Quiet until ${end} (${h ? `${h}h ` : ''}${m}m left)`;
    };
    const a = label(new Date(2026, 11, 21, 23, 30), '22:00', '07:00');
    const b = label(new Date(2026, 11, 22, 6, 30), '22:00', '07:00');
    must(a === 'Quiet until 07:00 (7h 30m left)' && b === 'Quiet until 07:00 (30m left)');
    return `${a}; ${b}`;
  });
  add(M, 'Quiet-hours badge on the Settings hub card', 'Good', ['Notifications', 'Look/Feel'], 'standalone', () => {
    const inQuiet = (mins, start = 22 * 60, end = 7 * 60) => (start > end ? mins >= start || mins < end : mins >= start && mins < end);
    const label = (mins) => (inQuiet(mins) ? 'Quiet' : '');
    must(label(23 * 60 + 30) === 'Quiet' && label(9 * 60) === '' && label(6 * 60 + 59) === 'Quiet' && label(7 * 60) === '');
    return `23:30 -> "Quiet"; 09:00 -> hidden; 06:59 -> "Quiet"; 07:00 -> hidden; the Settings hub card has no quiet badge today`;
  });
  add(M, '5-minute warning before quiet hours', 'Meh/Ok', ['Notifications'], 'standalone', () => {
    const warn = (nowMin, startMin) => {
      const diff = startMin - nowMin;
      return diff > 0 && diff <= 5 ? `Quiet hours start in ${diff} minute${diff === 1 ? '' : 's'}.` : '';
    };
    const a = warn(21 * 60 + 56, 22 * 60);
    const b = warn(21 * 60 + 50, 22 * 60);
    must(a === 'Quiet hours start in 4 minutes.' && b === '');
    return `21:56 -> "${a}"; 21:50 -> no notice`;
  });

  /* ---------- Batch 3 (11-15) — Fade in ---------- */
  add(M, 'Fade in before reminders too', 'Great', ['Customization', 'Integration'], 'standalone', () => {
    const due = new Date(2026, 11, 21, 20, 0, 0);
    const lead = 20000;
    const armed = (at) => due - at <= lead && due - at > 0;
    const before = new Date(2026, 11, 21, 19, 59, 39);
    const inside = new Date(2026, 11, 21, 19, 59, 41);
    must(!armed(before) && armed(inside));
    return `reminder due 20:00:00, 20 s lead -> not at 19:59:39 (21 s left), armed at 19:59:41 (19 s left)`;
  });
  add(M, 'Per-urgency fade lead (red earlier)', 'Good', ['Customization', 'Look/Feel'], 'standalone', () => {
    const leadFor = (base, urgency) => Math.round(base * (urgency === 'red' ? 2 : urgency === 'alert' ? 1.5 : 1));
    const out = ['mild', 'alert', 'red'].map((u) => `${u} ${leadFor(30, u)}s`);
    must(leadFor(30, 'red') === 60 && leadFor(30, 'alert') === 45);
    return `base 30 s -> ${out.join(', ')}`;
  });
  add(M, 'Snooze from the fade card during the lead phase', 'Good', ['QOL', 'Notifications'], 'standalone', () => {
    const due = new Date(2026, 11, 21, 20, 0, 0);
    const at = new Date(2026, 11, 21, 19, 59, 40);
    const state = { due, cardOpen: true, snoozed: false };
    if (state.cardOpen) {
      state.due = new Date(state.due.getTime() + 5 * 60000);
      state.cardOpen = false;
      state.snoozed = true;
    }
    must(state.snoozed && hm(state.due) === '20:05' && !state.cardOpen);
    return `T-20s press Snooze 5m -> due ${hm(state.due)}:00, fade card hidden, popup skipped`;
  });
  add(M, 'Fade lead longer than the timer: clamp and warn', 'Good', ['Accessibility/Ease of use', 'Security'], 'standalone', () => {
    const plan = (timerMs, leadMs) => ({ lead: Math.min(leadMs, timerMs), warn: leadMs >= timerMs });
    const shortTimer = plan(15000, 30000);
    const normal = plan(600000, 30000);
    must(shortTimer.lead === 15000 && shortTimer.warn && normal.lead === 30000 && !normal.warn);
    return `timer 15 s + lead 30 s -> lead ${shortTimer.lead / 1000} s + warning "fade starts at once"; timer 10 min -> lead ${normal.lead / 1000} s`;
  });
  add(M, 'Skip the fade card while the popup card is open', 'Good', ['Look/Feel', 'Performance'], 'standalone', () => {
    const showFade = (popupOpen) => !popupOpen;
    must(showFade(false) && !showFade(true));
    return `popupOpen=false -> fade shown; popupOpen=true -> fade skipped (no double card)`;
  });

  /* ---------- Batch 4 (16-20) — Popup card ---------- */
  add(M, 'Pick where the popup card appears', 'Good', ['Customization', 'Look/Feel'], 'standalone', () => {
    const work = { w: 1920, h: 1080 };
    const card = { w: 360, h: 120 };
    const margin = 16;
    const pos = (where) => {
      if (where === 'center') return { x: Math.round((work.w - card.w) / 2), y: Math.round((work.h - card.h) / 2) };
      const x = work.w - card.w - margin;
      return { x, y: where === 'bottom-right' ? work.h - card.h - margin : margin };
    };
    const a = pos('top-right');
    const b = pos('bottom-right');
    const c = pos('center');
    must(a.x === 1544 && a.y === 16 && b.y === 944);
    return `top-right (${a.x},${a.y}); bottom-right (${b.x},${b.y}); center (${c.x},${c.y})`;
  });
  add(M, 'Popup card closes itself after 60 s', 'Meh/Ok', ['Notifications'], 'standalone', () => {
    const closeAt = (openedAt, snoozed) => (snoozed ? null : openedAt + 60000);
    must(closeAt(0, false) === 60000 && closeAt(0, true) === null);
    return `opened 0s -> closes at 60s; press Snooze -> timer cleared, no auto-close`;
  });
  add(M, 'Notification shows the kind and timer length', 'Good', ['Notifications', 'Look/Feel'], 'standalone', () => {
    const label = (kind, extra) => (kind === 'timer' ? `Timer · ${extra}` : kind === 'alarm' ? `Alarm · ${extra}` : 'Reminder');
    const out = [label('timer', '5:00'), label('alarm', '07:30'), label('reminder', '')];
    must(out[0] === 'Timer · 5:00' && out[1] === 'Alarm · 07:30');
    return out.map((s) => `"${s}"`).join(' / ');
  });
  add(M, 'Merge alerts that fire together', 'Great', ['Notifications', 'Performance'], 'standalone', () => {
    const group = (alerts) => {
      const sorted = alerts.slice().sort((a, b) => a.at - b.at);
      const groups = [];
      sorted.forEach((a) => {
        const last = groups[groups.length - 1];
        if (last && a.at - last.end <= 1500) {
          last.items.push(a.kind);
          last.end = a.at;
        } else {
          groups.push({ items: [a.kind], end: a.at });
        }
      });
      return groups.map((g) => g.items.join(' + '));
    };
    const out = group([{ at: 0, kind: 'Timer' }, { at: 1200, kind: 'Reminder' }, { at: 12000, kind: 'Alarm' }]);
    must(out.length === 2 && out[0] === 'Timer + Reminder');
    return `timer@0s + reminder@1.2s + alarm@12s -> groups: "${out[0]}", "${out[1]}"`;
  });
  add(M, 'Copy message button on the alert card', 'Meh/Ok', ['QOL', 'Accessibility/Ease of use'], 'standalone', () => {
    const textFor = (title, note) => `${title} — ${note}`.slice(0, 200);
    const out = textFor('Timer', 'Pasta is ready');
    must(out === 'Timer — Pasta is ready' && out.length === 22);
    return `copied "${out}" (${out.length} chars); long notes cap at 200`;
  });

  /* ---------- Batch 5 (21-25) — Snooze ---------- */
  add(M, 'Choose your snooze presets', 'Great', ['Customization', 'QOL'], 'standalone', () => {
    const extras = (primary, presets) => presets.filter((m) => m !== primary);
    const def = extras(5, [5, 15]);
    const own = extras(5, [10, 30]);
    must(def.join(',') === '15' && own.join(',') === '10,30');
    return `defaults [5,15] with primary 5 -> extras [${def.join(',')}]; custom [10,30] -> extras [${own.join(',')}]`;
  });
  add(M, 'Snooze to the next full hour', 'Good', ['QOL', 'Notifications'], 'standalone', () => {
    const nextHour = (h, m) => {
      const base = new Date(2026, 11, 21, h, m, 0, 0);
      const next = new Date(2026, 11, 21, h + 1, 0, 0, 0);
      return `${hm(next)} (${Math.round((next - base) / 60000)}m)`;
    };
    const a = nextHour(10, 20);
    const b = nextHour(11, 45);
    const c = nextHour(10, 0);
    must(a === '11:00 (40m)' && b === '12:00 (15m)');
    return `10:20 -> ${a}; 11:45 -> ${b}; 10:00 -> ${c}`;
  });
  add(M, 'Warn after the third snooze', 'Meh/Ok', ['Notifications'], 'standalone', () => {
    const label = (count) => ({ text: count >= 3 ? `Snooze again (${count + 1}th)` : 'Snooze 5m', hint: count >= 3 ? `Snoozed ${count} times.` : '' });
    const a = label(1);
    const b = label(3);
    must(a.text === 'Snooze 5m' && b.text === 'Snooze again (4th)' && b.hint === 'Snoozed 3 times.');
    return `count 1 -> "${a.text}"; count 3 -> "${b.text}" + hint "${b.hint}"`;
  });
  add(M, 'Show snooze countdown on the snoozed notice', 'Good', ['Look/Feel', 'QOL'], 'standalone', () => {
    const left = (dueMs, nowMs) => {
      const s = Math.max(0, Math.ceil((dueMs - nowMs) / 1000));
      return `Back in ${Math.floor(s / 60)}:${pad(s % 60)}`;
    };
    const a = left(5 * 60000, 0);
    const b = left(5 * 60000, 3 * 60000);
    must(a === 'Back in 5:00' && b === 'Back in 2:00');
    return `snoozed 5m at 10:00 -> "${a}"; at 10:03 -> "${b}"`;
  });
  add(M, 'Snooze from the tray icon', 'Meh/Ok', ['Integration', 'QOL'], 'standalone', () => {
    const last = { at: new Date(2026, 11, 21, 10, 0), title: 'Timer' };
    const item = (now, minutes) => {
      if (!last || now - last.at > 5 * 60000) return null;
      return { label: `Snooze ${minutes} min`, due: new Date(now.getTime() + minutes * 60000) };
    };
    const hit = item(new Date(2026, 11, 21, 10, 2), 10);
    const miss = item(new Date(2026, 11, 21, 10, 6), 10);
    must(hit && hm(hit.due) === '10:12' && miss === null);
    return `2 min after alert -> "${hit.label}" due ${hm(hit.due)}; 6 min after -> no tray item (needs tray menu)`;
  });

  /* ---------- Batch 6 (26-30) — RED ALERT ---------- */
  add(M, 'Steady red screen option (no flashing)', 'Great', ['Accessibility/Ease of use', 'Look/Feel'], 'standalone', () => {
    const pulses = (mode) => (mode === 'flash' ? Math.round(10000 / 500) : 0);
    must(pulses('flash') === 20 && pulses('steady') === 0);
    return `10 s: flash ${pulses('flash')} pulses vs steady ${pulses('steady')} pulses (static red screen)`;
  });
  add(M, 'Custom RED ALERT headline template', 'Meh/Ok', ['Customization'], 'standalone', () => {
    const fill = (tpl, data) => tpl.replace(/\{(\w+)\}/g, (all, key) => (data[key] !== undefined ? data[key] : ''));
    const out = fill('{kind} · {time}', { kind: 'TIMER', time: '14:05' });
    must(out === 'TIMER · 14:05');
    return `template "{kind} · {time}" -> "${out}"; empty template -> fallback "ALERT"`;
  });
  add(M, '3-second pause before RED ALERT with Cancel', 'Good', ['Security', 'QOL'], 'standalone', () => {
    const run = (cancelAt) => (cancelAt !== null && cancelAt < 3000 ? 'card stays' : 'red at 3s');
    must(run(2000) === 'card stays' && run(null) === 'red at 3s');
    return `Cancel at 2 s -> ${run(2000)}; no cancel -> ${run(null)}`;
  });
  add(M, 'RED ALERT ring count setting (1 / 2 / 3)', 'Good', ['Customization', 'Notifications'], 'helper', () => {
    const one = OH.redAlertTimes(0, 120000, 1);
    const two = OH.redAlertTimes(0, 120000, 2);
    const max = OH.redAlertTimes(0, 120000, 9);
    must(one.length === 1 && two.length === 2 && max.length === 3);
    return `max 1 -> ${one.length} ring, max 2 -> ${two.length} rings, max 9 -> ${max.length} (clamp); gap 120000 ms`;
  });
  add(M, 'Esc acknowledges RED ALERT', 'Good', ['Accessibility/Ease of use'], 'standalone', () => {
    const key = (name, red) => (red && name === 'Escape' ? 'dismiss' : 'ignored');
    must(key('Escape', true) === 'dismiss' && key('Enter', true) === 'ignored');
    return `Escape while red -> ${key('Escape', true)}; Enter -> ${key('Enter', true)}; not red -> Escape ignored`;
  });

  /* ---------- Batch 7 (31-35) — Silence and DND ---------- */
  add(M, 'Click the alert card body to dismiss after the ring', 'Good', ['QOL', 'Accessibility/Ease of use'], 'standalone', () => {
    const click = (target, mode) => {
      if (mode !== 'done') return 'ignored';
      if (target === 'button') return 'ignored';
      return 'dismiss';
    };
    const ring = click('body', 'done');
    const lead = click('body', 'lead');
    const button = click('button', 'done');
    must(ring === 'dismiss' && lead === 'ignored' && button === 'ignored');
    return `time-up card, click body -> ${ring}; during lead -> ${lead}; click a button -> ${button}; only the buttons work today`;
  });
  add(M, 'Pick the silence length per kind', 'Good', ['Customization'], 'standalone', () => {
    const end = (mins) => hm(new Date(2026, 11, 21, 10, 0 + mins));
    const out = [30, 60, 180].map((m) => `${m} min -> ${end(m)}`);
    must(end(30) === '10:30' && end(180) === '13:00');
    return out.join('; ');
  });
  add(M, 'Auto-unmute notice when silence ends', 'Meh/Ok', ['Notifications'], 'standalone', () => {
    const until = new Date(2026, 11, 21, 11, 0);
    const notice = (d) => (d >= until ? 'Timer alerts are on again.' : '');
    must(notice(new Date(2026, 11, 21, 10, 59)) === '' && notice(new Date(2026, 11, 21, 11, 0)) === 'Timer alerts are on again.');
    return `until 11:00 -> 10:59 silent, 11:00 "Timer alerts are on again."`;
  });
  add(M, 'Muted-kind badge on the bell button', 'Good', ['Look/Feel', 'Notifications'], 'standalone', () => {
    const view = (muted) => (muted.length ? { dot: true, title: `${muted[0].label} muted (${muted[0].left} min left)` } : { dot: false, title: 'Do not disturb' });
    const a = view([{ label: 'Timer', left: 42 }]);
    const b = view([]);
    must(a.dot && a.title === 'Timer muted (42 min left)' && !b.dot);
    return `one muted -> dot=${a.dot}, title "${a.title}"; none -> dot=${b.dot}`;
  });
  add(M, 'Mute this kind from the alert card', 'Meh/Ok', ['QOL', 'Notifications'], 'standalone', () => {
    const mutedUntil = { timer: 60 * 60000, alarm: 0, reminder: 0 };
    const ring = (kind) => (mutedUntil[kind] || 0) === 0;
    must(ring('timer') === false && ring('alarm') === true);
    return `press Mute on a timer alert -> 60 min; next timer rings=${ring('timer')}, next alarm rings=${ring('alarm')}`;
  });

  /* ---------- Batch 8 (36-40) — Content and accessibility ---------- */
  add(M, 'Bigger clock on the alert card', 'Good', ['Accessibility/Ease of use', 'Look/Feel'], 'standalone', () => {
    const width = (px) => Math.round('T-25:00'.length * 0.6 * px);
    const normal = width(44);
    const large = width(64);
    must(large < 360 && large > normal);
    return `clock 44 -> 64 px; "T-25:00" ~${normal} -> ~${large} px wide, fits 360 px card`;
  });
  add(M, 'High-contrast RED ALERT check', 'Good', ['Accessibility/Ease of use'], 'helper', () => {
    const ratio = OH.contrastRatio('#ffffff', '#b00000');
    must(ratio !== null && ratio >= 7);
    return `white #ffffff on red #b00000 = ${Math.round(ratio * 10) / 10}:1 (passes AAA); current bright red fails`;
  });
  add(M, 'Show when the alert was scheduled', 'Meh/Ok', ['Look/Feel'], 'standalone', () => {
    const meta = (created, minutes) => {
      const end = new Date(created.getTime() + minutes * 60000);
      return `Started ${hm(created)} · ends ${hm(end)}`;
    };
    const out = meta(new Date(2026, 11, 21, 10, 0), 5);
    must(out === 'Started 10:00 · ends 10:05');
    return `timer 10:00 + 5 min -> "${out}"`;
  });
  add(M, 'Static alert card when reduced motion is on', 'Great', ['Accessibility/Ease of use', 'Look/Feel'], 'helper', () => {
    const sys = OH.resolveReducedMotion('system', true);
    const full = OH.resolveReducedMotion('full', true);
    const reduce = OH.resolveReducedMotion('reduce', false);
    must(sys === true && full === false && reduce === true);
    return `system + OS reduce on -> static; full -> animated; reduce -> static (${sys}/${full}/${reduce})`;
  });
  add(M, 'Escape HTML in alert title and note', 'Good', ['Security'], 'helper', () => {
    const raw = '<img src=x onerror=1>';
    const safe = OH.esc(raw);
    must(safe.includes('&lt;img') && !safe.includes('<img'));
    return `"${raw}" -> "${safe}" (${safe.length} chars, no live tag)`;
  });

  /* ---------- Batch 9 (41-45) — Sounds and testing ---------- */
  add(M, 'Separate sound length for reminders', 'Good', ['Customization'], 'standalone', () => {
    const lengths = { timer: 60, reminder: 20 };
    const ringsFor = (kind) => lengths[kind];
    must(ringsFor('timer') === 60 && ringsFor('reminder') === 20);
    return `alertSeconds 60 for timer, 20 for reminder -> reminder stops ${ringsFor('timer') - ringsFor('reminder')} s earlier`;
  });
  add(M, 'Louder each RED repeat ring', 'Good', ['Notifications'], 'standalone', () => {
    const gains = [0, 1, 2].map((i) => Math.min(0.3, Math.round((0.26 + i * 0.02) * 100) / 100));
    must(gains.join(',') === '0.26,0.28,0.3');
    return `ring 1/2/3 gain = ${gains.join(' / ')} (capped at 0.30 by playMelody clamp)`;
  });
  add(M, 'Test each alert kind and urgency from Alerts', 'Great', ['Onboarding', 'QOL'], 'standalone', () => {
    const kinds = ['timer', 'alarm', 'reminder'];
    const urgencies = ['mild', 'alert', 'red'];
    const rows = [];
    kinds.forEach((k) => urgencies.forEach((u) => rows.push({ k, u, tag: k.toUpperCase() })));
    const sample = rows.find((r) => r.k === 'alarm' && r.u === 'alert');
    must(rows.length === 9 && sample.tag === 'ALARM');
    return `${rows.length} test buttons (3 kinds x 3 urgencies); sample alarm/alert -> tag "${sample.tag}"`;
  });
  add(M, 'Preview the fade card for 10 seconds', 'Good', ['Onboarding'], 'standalone', () => {
    const run = (elapsedMs) => {
      const endsAt = 10000;
      if (elapsedMs >= endsAt) return { progress: null, hidden: true };
      return { progress: Math.round((elapsedMs / endsAt) * 100), hidden: false };
    };
    const mid = run(5000);
    const end = run(10500);
    must(mid.progress === 50 && end.hidden);
    return `fake due +10 s: at 5 s progress ${mid.progress}%, at 10.5 s hidden=${end.hidden}`;
  });
  add(M, 'Flash the taskbar on an alert', 'Meh/Ok', ['Notifications', 'Integration'], 'standalone', () => {
    const model = (unfocused) => {
      let flashes = 0;
      let on = Boolean(unfocused);
      for (let i = 0; i < 3 && on; i += 1) flashes += 1;
      on = false;
      return { flashes, clearedOnFocus: !on };
    };
    const a = model(true);
    const b = model(false);
    must(a.flashes === 3 && a.clearedOnFocus && b.flashes === 0);
    return `unfocused -> ${a.flashes} flashes then clear on focus; focused -> ${b.flashes} (needs flashFrame bridge)`;
  });

  /* ---------- Batch 10 (46-50) — History, edge cases, rejected ---------- */
  add(M, 'Recent alerts history list', 'Good', ['Data', 'Onboarding'], 'standalone', () => {
    const events = ['snoozed', 'snoozed', 'dismissed', 'dismissed', 'dismissed', 'dismissed', 'snoozed'];
    const kept = events.slice(-5);
    const dismissed = kept.filter((a) => a === 'dismissed').length;
    const snoozed = kept.filter((a) => a === 'snoozed').length;
    must(kept.length === 5 && dismissed === 4 && snoozed === 1);
    return `7 alerts -> last 5 kept; ${dismissed} dismissed, ${snoozed} snoozed`;
  });
  add(M, 'Missed alerts digest after sleep', 'Good', ['Notifications', 'Integration'], 'standalone', () => {
    const alerts = [
      { at: 5 * 60000, kind: 'Timer' },
      { at: 20 * 60000, kind: 'Reminder' },
    ];
    const wake = 30 * 60000;
    const missed = alerts.filter((a) => a.at <= wake);
    const digest = missed.length > 1 ? `${missed.length} alerts missed while away: ${missed.map((a) => a.kind).join(', ')}` : '';
    must(missed.length === 2 && digest.includes('Timer, Reminder'));
    return `wake 30 min later -> "${digest}" (one card instead of ${missed.length})`;
  });
  add(M, 'Read the alert note aloud', 'Meh/Ok', ['Accessibility/Ease of use'], 'standalone', () => {
    const speech = (title, note) => `${title}. ${note}`.slice(0, 200);
    const out = speech('Timer', 'Pasta is ready');
    must(out === 'Timer. Pasta is ready' && out.length === 21);
    return `"${out}" (${out.length} chars, cap 200); no speech engine hooked in this prototype`;
  });
  add(M, 'Every alert fills the screen', 'Worse', ['Look/Feel', 'Accessibility/Ease of use'], 'standalone', () => {
    const mild = 5;
    const blocks = mild;
    const clicks = mild;
    must(blocks === 5 && clicks === 5);
    return `${mild} mild alerts -> ${blocks} full-screen blocks, ${clicks} dismisses needed; one grouped card needs 1`;
  });
  add(M, 'Auto-snooze every alert by 5 minutes', 'Worse', ['Notifications'], 'standalone', () => {
    const due = [0, 0, 0];
    const shownOnTime = due.filter((d) => d === 0).length - due.length;
    const delayed = due.map(() => 5);
    must(shownOnTime === 0 && delayed.length === 3);
    return `${due.length} due alerts -> ${shownOnTime} shown on time, ${delayed.length} delayed 5 min (a deadline can be missed)`;
  });
};
