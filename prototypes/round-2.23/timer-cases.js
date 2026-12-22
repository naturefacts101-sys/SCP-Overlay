'use strict';

/* Timer — 50 prototype ideas in 10 batches of 5. */

module.exports = function (T) {
  const { add, must, S, OH, fs, path, root, setNow } = T;
  const MOD = 'Timer';
  const min = (m) => m * 60000;
  const now = new Date(2026, 11, 21, 14, 10, 0).getTime(); /* Mon 21 Dec 2026, 14:10 local */
  const hhmm = (ts) => { const d = new Date(ts); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  const mmss = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const timerOf = (raw) => S.normalizeTimer(Object.assign({ id: 't1', duration: min(25), remaining: min(25), note: '' }, raw));
  const left = (item, at) => (item.running && item.endsAt ? Math.max(0, item.endsAt - at) : Math.max(0, item.remaining));

  /* ---------- Batch 1 (1-5) ---------- */
  add(MOD, 'Chain a follow-up timer when one ends', 'Brilliant', ['QOL', 'Integration'], 'helper', () => {
    const study = { duration: min(25), note: 'Study', next: { duration: min(5), note: 'Break' } };
    const ends = now + study.duration;
    setNow(ends);
    const next = S.normalizeTimer({ id: 't2', duration: study.next.duration, remaining: study.next.duration, endsAt: ends + study.next.duration, running: true, note: study.next.note });
    setNow(now);
    must(next.running && next.duration === min(5) && next.endsAt === ends + min(5));
    return `Study 25:00 ends ${hhmm(ends)} -> auto-starts Break 05:00, ends ${hhmm(next.endsAt)}; saved as a running timer`;
  });
  add(MOD, 'Repeat rounds with a break between them', 'Brilliant', ['QOL', 'Customization', 'Notifications'], 'standalone', () => {
    const plan = (focus, brk, rounds) => {
      const rows = [];
      let t = now;
      for (let i = 1; i <= rounds; i += 1) {
        rows.push({ round: i, kind: 'Focus', from: t, to: t + focus });
        t += focus;
        if (i < rounds) { rows.push({ round: i, kind: 'Break', from: t, to: t + brk }); t += brk; }
      }
      return { rows, end: t };
    };
    const p = plan(min(25), min(5), 3);
    must(p.rows.length === 5 && p.end === now + min(85));
    return `3 rounds of 25:00 with 05:00 breaks -> 5 blocks, 85 min, ends ${hhmm(p.end)}; current repeat runs rounds back to back`;
  });
  add(MOD, 'Repeat until stopped (endless rounds)', 'Good', ['Notifications', 'Customization'], 'helper', () => {
    const zero = S.normalizeTimer({ id: 'e1', duration: min(5), remaining: min(5), running: true, endsAt: now + min(5), repeats: 0, repeatIndex: 1 });
    const many = S.normalizeTimer({ id: 'e2', duration: min(5), remaining: min(5), repeats: 999 });
    must(zero.repeats === 1 && many.repeats === S.MAX_REPEATS);
    return `repeats 0 -> ${zero.repeats} (stops after round 1); 999 -> ${many.repeats}; an endless mode needs its own flag`;
  });
  add(MOD, 'Again button on a finished timer', 'Great', ['QOL'], 'helper', () => {
    const done = timerOf({ remaining: 0, endsAt: null, running: false, note: 'Study' });
    must(done.running === false && done.remaining === 0);
    const again = S.normalizeTimer(Object.assign({}, done, { id: 't2', remaining: done.duration, endsAt: now + done.duration, running: true, repeatIndex: 1 }));
    must(again.running && again.endsAt === now + min(25));
    return `DONE "Study" 25:00 -> Again starts 25:00 running, ends ${hhmm(again.endsAt)}, same note and options`;
  });
  add(MOD, 'Undo a deleted timer', 'Brilliant', ['Data', 'QOL'], 'standalone', () => {
    const list = [timerOf({ id: 'a', note: 'A' }), timerOf({ id: 'b', note: 'B', remaining: min(10) }), timerOf({ id: 'c', note: 'C' })];
    const idx = list.findIndex((t) => t.id === 'b');
    const [gone] = list.splice(idx, 1);
    must(list.map((t) => t.id).join('') === 'ac');
    list.splice(idx, 0, gone);
    must(list.map((t) => t.id).join('') === 'abc' && list[1].remaining === min(10));
    return `delete middle timer [A,B,C] -> [A,C]; Undo -> [A,B,C], B keeps 10:00 remaining and its options`;
  });

  /* ---------- Batch 2 (6-10) ---------- */
  add(MOD, 'Pause all / Resume all timers', 'Great', ['QOL', 'Accessibility/Ease of use'], 'helper', () => {
    const items = [
      timerOf({ id: 'a', duration: min(25), remaining: min(25), endsAt: now + min(12), running: true, note: 'Study' }),
      timerOf({ id: 'b', duration: min(5), remaining: min(5), endsAt: now + 45000, running: true, note: 'Tea' }),
      timerOf({ id: 'c', duration: min(10), remaining: min(3), endsAt: null, running: false, note: 'Paused' }),
    ];
    items.forEach((t) => { if (t.running) { t.remaining = Math.max(0, t.endsAt - now); t.running = false; t.endsAt = null; } });
    must(items.filter((t) => t.running).length === 0 && items[0].remaining === min(12) && items[1].remaining === 45000);
    items.forEach((t) => { if (t.remaining > 0) { t.endsAt = now + t.remaining; t.running = true; } });
    must(items.filter((t) => t.running).length === 3);
    return `2 running + 1 paused -> Pause all: 3 paused (Study 12:00, Tea 0:45 kept); Resume all: 3 running again`;
  });
  add(MOD, 'Snooze 5 min from a finished timer row', 'Great', ['Notifications', 'QOL'], 'helper', () => {
    const done = timerOf({ id: 't1', remaining: 0, endsAt: null, running: false, note: 'Study' });
    const snoozed = S.normalizeTimer({ id: 't2', duration: min(5), remaining: min(5), endsAt: now + min(5), running: true, note: done.note });
    must(snoozed.running && snoozed.note === 'Study' && snoozed.duration === min(5));
    return `DONE "Study" -> Snooze 5: starts 05:00 running, keeps note, ends ${hhmm(snoozed.endsAt)}; no need to retype it`;
  });
  add(MOD, 'Show finish clock time on running timers ("ends 14:35")', 'Brilliant', ['QOL', 'Look/Feel'], 'helper', () => {
    const run = timerOf({ duration: min(25), endsAt: now + min(25), running: true, note: 'Study' });
    const paused = timerOf({ duration: min(25), remaining: min(25), endsAt: null, running: false });
    must(run.endsAt === now + min(25) && !paused.endsAt);
    return `25:00 started 14:10 -> "ends ${hhmm(run.endsAt)}"; paused timer has no endsAt -> shows no finish time`;
  });
  add(MOD, 'Overrun time on a missed timer ("+2:15 late")', 'Good', ['Notifications', 'QOL'], 'standalone', () => {
    const finishedAt = now - 135000;
    const over = Math.max(0, now - finishedAt);
    const label = `+${String(Math.floor(over / 60000)).padStart(2, '0')}:${String(Math.floor((over % 60000) / 1000)).padStart(2, '0')} late`;
    must(label === '+02:15 late');
    return `finished ${hhmm(finishedAt)}:45, now 14:10:00 -> "${label}"; a fresh DONE row shows no overrun`;
  });
  add(MOD, 'Relative "ended 12 min ago" label on old finished timers', 'Good', ['Notifications', 'QOL'], 'standalone', () => {
    const label = (ago) => (ago < 60000 ? 'just now' : ago < 3600000 ? `ended ${Math.round(ago / 60000)} min ago` : `ended ${Math.round(ago / 3600000)} h ago`);
    must(label(12 * 60000) === 'ended 12 min ago' && label(2 * 3600000) === 'ended 2 h ago' && label(20000) === 'just now');
    return `12 min -> "${label(12 * 60000)}"; 2 h -> "${label(2 * 3600000)}"; 20 s -> "${label(20000)}"`;
  });

  /* ---------- Batch 3 (11-15) ---------- */
  add(MOD, 'Natural-language timer capture ("timer 10 min for tea")', 'Brilliant', ['Integration', 'Accessibility/Ease of use', 'Onboarding'], 'standalone', () => {
    const parse = (raw) => {
      let s = String(raw || '').trim().replace(/^timer\s+/i, '');
      let minutes = 0;
      const h = /(\d+)\s*h(?:ours?|rs?)?\b/i.exec(s);
      if (h) { minutes += Number(h[1]) * 60; s = s.replace(h[0], ' '); }
      const m = /(\d+)\s*m(?:in(?:utes?)?)?\b/i.exec(s);
      if (m) { minutes += Number(m[1]); s = s.replace(m[0], ' '); }
      if (!minutes) return null;
      const note = s.replace(/^\s*for\s+/i, '').replace(/\s+/g, ' ').trim();
      return { minutes, note };
    };
    const a = parse('timer 10 min for tea');
    const b = parse('25m study');
    const c = parse('1h 30m write report');
    must(a.minutes === 10 && a.note === 'tea' && b.minutes === 25 && b.note === 'study' && c.minutes === 90 && c.note === 'write report');
    must(parse('hello') === null);
    return `"timer 10 min for tea" -> 10 min, note "tea"; "25m study" -> 25 min "study"; "1h 30m write report" -> 90 min; "hello" -> null`;
  });
  add(MOD, 'Start a timer from a note line ("25m: revise chapter 3")', 'Great', ['Integration', 'QOL'], 'helper', () => {
    const parseLine = (line) => { const m = /^(\d+)\s*m(?:in)?\s*:\s*(.+)$/.exec(String(line || '').trim()); return m ? { minutes: Number(m[1]), note: m[2].trim() } : null; };
    const hit = parseLine('25m: revise chapter 3');
    const item = S.normalizeTimer({ id: 'n1', duration: hit.minutes * 60000, remaining: hit.minutes * 60000, endsAt: now + hit.minutes * 60000, running: true, note: hit.note });
    must(hit.minutes === 25 && item.note === 'revise chapter 3' && item.running);
    must(parseLine('just a note') === null);
    return `"25m: revise chapter 3" -> timer 25:00 with note "revise chapter 3"; plain note line -> null`;
  });
  add(MOD, 'Flexible duration typing ("1h 30m", "90s", "1:30")', 'Great', ['Accessibility/Ease of use', 'QOL'], 'standalone', () => {
    const parse = (raw) => {
      const s = String(raw || '').trim().toLowerCase();
      if (!s) return null;
      if (/^\d+:\d{1,2}:\d{2}$/.test(s)) { const [h, m, sec] = s.split(':').map(Number); return (h * 3600 + m * 60 + sec) * 1000; }
      if (/^\d+:\d{1,2}$/.test(s)) { const [m, sec] = s.split(':').map(Number); return (m * 60 + sec) * 1000; }
      let ms = 0;
      const h = /(\d+)\s*h/.exec(s); const m = /(\d+)\s*m(?!s)/.exec(s); const sec = /(\d+)\s*s/.exec(s);
      if (!h && !m && !sec) return null;
      if (h) ms += Number(h[1]) * 3600000;
      if (m) ms += Number(m[1]) * 60000;
      if (sec) ms += Number(sec[1]) * 1000;
      return ms;
    };
    must(parse('1h 30m') === 5400000 && parse('90s') === 90000 && parse('1:30') === 90000 && parse('1:30:00') === 5400000 && parse('abc') === null);
    return `"1h 30m" -> 1:30:00; "90s" -> 0:01:30; "1:30" -> 0:01:30; "1:30:00" -> 1:30:00; "abc" -> null`;
  });
  add(MOD, 'Human duration preview under the H / M / S fields', 'Good', ['Onboarding', 'Accessibility/Ease of use'], 'standalone', () => {
    const label = (h, m, s) => {
      const ms = (h * 3600 + m * 60 + s) * 1000;
      if (!ms) return 'Set a duration';
      const parts = [];
      if (h) parts.push(`${h} h`);
      if (m) parts.push(`${m} min`);
      if (s) parts.push(`${s} s`);
      return parts.join(' ');
    };
    must(label(1, 30, 0) === '1 h 30 min' && label(0, 0, 45) === '45 s' && label(0, 0, 0) === 'Set a duration');
    return `H/M/S 1/30/0 -> "1 h 30 min"; 0/0/45 -> "45 s"; 0/0/0 -> "Set a duration"; mirrors the 24 h cap`;
  });
  add(MOD, 'One-tap start from a preset (double-click)', 'Great', ['QOL', 'Accessibility/Ease of use'], 'helper', () => {
    const preset = { name: '25 MIN', minutes: 25 };
    const singleClick = { draftMinutes: preset.minutes, started: false };
    const doubleClick = S.normalizeTimer({ id: 'p1', duration: preset.minutes * 60000, remaining: preset.minutes * 60000, endsAt: now + preset.minutes * 60000, running: true });
    must(doubleClick.running && doubleClick.duration === min(25));
    return `single click fills 25 min (started=${singleClick.started}); double-click -> starts 25:00 running, ends ${hhmm(doubleClick.endsAt)}`;
  });

  /* ---------- Batch 4 (16-20) ---------- */
  add(MOD, 'Custom "+N min" popover for a timer row', 'Good', ['Customization', 'QOL'], 'helper', () => {
    const extend = (item, minutes) => {
      const addMs = S.clamp(Math.round(Number(minutes) || 0), 1, 180) * 60000;
      const next = Object.assign({}, item);
      next.duration = Math.min(S.MAX_DURATION, next.duration + addMs);
      if (next.running) next.endsAt += addMs; else next.remaining = Math.max(0, next.remaining) + addMs;
      return next;
    };
    const base = timerOf({ duration: min(25), endsAt: now + min(12), running: true });
    must(extend(base, 12).endsAt === base.endsAt + min(12));
    must(extend(base, 0).endsAt === base.endsAt + 60000 && extend(base, 500).endsAt === base.endsAt + min(180));
    return `+12 -> endsAt +12 min; 0 clamped to +1 min; 500 clamped to +180 min; total duration stays under the 24 h cap`;
  });
  add(MOD, 'Press-and-hold +5 to keep adding minutes', 'Good', ['Accessibility/Ease of use'], 'standalone', () => {
    const press = (holdMs) => { let total = 5; let nextAt = 400; for (let t = 400; t <= holdMs; t += 400) { total += 5; nextAt = t; } return { total, repeats: total / 5 - 1, nextAt }; };
    const short = press(300);
    const long = press(1250);
    must(short.total === 5 && long.total === 20 && long.repeats === 3);
    return `tap 300 ms -> +5 once; hold 1.25 s -> +5 once + 3 repeats = +20 min; button shows "+5 (hold)" hint`;
  });
  add(MOD, 'Timer limit feedback ("12 / 12 timers", Start disabled)', 'Good', ['Accessibility/Ease of use', 'Look/Feel'], 'helper', () => {
    const full = Array.from({ length: S.MAX_TIMERS }, (_, i) => timerOf({ id: 'x' + i }));
    const state = (list) => ({ label: `${list.length} / ${S.MAX_TIMERS} timers`, disabled: list.length >= S.MAX_TIMERS });
    const before = state(full);
    const after = state(full.slice(0, -1));
    must(before.disabled && !after.disabled && before.label === '12 / 12 timers');
    return `full list -> "${before.label}", Start disabled; remove one -> "${after.label}", Start enabled`;
  });
  add(MOD, 'Remember the last used note, urgency, sound and repeat', 'Good', ['QOL', 'Customization'], 'standalone', () => {
    const last = { note: 'Study', urgency: 'alert', sound: 'chime', repeats: 3 };
    const nextForm = Object.assign({ note: '', urgency: '', sound: '', repeats: 1 }, last);
    const reset = Object.assign({}, nextForm, { note: '', urgency: '', sound: '', repeats: 1 });
    must(nextForm.note === 'Study' && nextForm.repeats === 3 && reset.repeats === 1);
    return `started "Study / alert / chime / 3×" -> next form reuses them; Reset button -> note "", urgency "", sound "", 1×`;
  });
  add(MOD, 'Esc clears the alert note field', 'Meh/Ok', ['Accessibility/Ease of use'], 'standalone', () => {
    let note = 'Pasta is ready';
    let started = 0;
    const key = (k) => { if (k === 'Escape') { note = ''; } else if (k === 'Enter') { started += 1; } };
    key('Escape');
    must(note === '' && started === 0);
    return `Esc in note field -> note cleared, Enter not fired (started=${started}); field stays focused for a new note`;
  });

  /* ---------- Batch 5 (21-25) ---------- */
  add(MOD, 'Clear finished count ("Clear finished (2)")', 'Good', ['QOL', 'Look/Feel'], 'standalone', () => {
    const list = [
      timerOf({ id: 'a', endsAt: now + 60000, running: true }),
      timerOf({ id: 'b', remaining: 0, running: false }),
      timerOf({ id: 'c', remaining: min(5), running: false }),
      timerOf({ id: 'd', remaining: 0, running: false }),
    ];
    const finished = list.filter((t) => !t.running && t.remaining <= 0);
    const label = finished.length ? `Clear finished (${finished.length})` : 'Clear finished';
    must(label === 'Clear finished (2)' && list.filter((t) => !t.running && t.remaining <= 0).length === 2);
    return `2 running, 2 done -> "${label}"; after clearing -> label "Clear finished" and button disabled (not "No finished timers")`;
  });
  add(MOD, 'Auto-remove finished timers after 30 minutes', 'Good', ['Customization', 'QOL'], 'standalone', () => {
    const items = [
      { id: 'old', running: false, remaining: 0, finishedAt: now - 40 * 60000 },
      { id: 'new', running: false, remaining: 0, finishedAt: now - 10 * 60000 },
      { id: 'run', running: true, remaining: min(5), finishedAt: null },
    ];
    const kept = items.filter((t) => t.running || !t.remaining && (!t.finishedAt || now - t.finishedAt < 30 * 60000) || t.remaining > 0);
    must(kept.map((t) => t.id).join(',') === 'new,run');
    return `done 40 min ago removed; done 10 min ago kept; running kept -> [new, run]; timer rows need a finishedAt stamp`;
  });
  add(MOD, 'Timer history log (last 10 finished, "Start again")', 'Good', ['Data', 'QOL'], 'helper', () => {
    let log = [];
    for (let i = 1; i <= 12; i += 1) log.unshift({ note: 'Run ' + i, duration: min(15), endedAt: now - i * 60000 });
    log = log.slice(0, 10);
    must(log.length === 10 && log[0].note === 'Run 12' && log[9].note === 'Run 3');
    const again = S.normalizeTimer({ id: 'h1', duration: log[0].duration, remaining: log[0].duration, endsAt: now + log[0].duration, running: true, note: log[0].note });
    must(again.running && again.duration === min(15));
    return `12 finishes -> last 10 kept, newest first ("Run 12"); Again -> 15:00 running "Run 12"; stored in state, not just a list`;
  });
  add(MOD, '"Copy summary" text for a timer', 'Good', ['Data', 'Integration'], 'helper', () => {
    const item = timerOf({ duration: min(25), remaining: min(25), running: true, endsAt: now + min(25), note: 'Study', urgency: 'alert', sound: 'chime', repeats: 2, repeatIndex: 1 });
    const label = (u) => (u === 'red' ? 'RED ALERT' : u === 'alert' ? 'Alert' : 'Mild');
    const summary = `${item.note || 'Timer'} · ${mmss(item.duration)} · ${label(item.urgency)} · ${item.sound || 'default'} · ${OH.timerRepeatLabel(item) || 'once'} · ends ${hhmm(item.endsAt)}`;
    must(summary === 'Study · 25:00 · Alert · chime · Round 1 of 2 · ends 14:35');
    return `"${summary}"; pastes cleanly into Notes or a message`;
  });
  add(MOD, 'Export / import timer presets as a share code', 'Good', ['Data', 'Integration'], 'helper', () => {
    const encode = (presets) => presets.map((p) => `${p.minutes} ${p.name}`).join(';');
    const decode = (code) => String(code || '').split(';').map((part) => {
      const m = /^(\d+)\s+(.+)$/.exec(part.trim());
      return m && Number(m[1]) >= 1 ? S.normalizeTimerPreset({ minutes: Number(m[1]), name: m[2] }) : null;
    }).filter(Boolean).slice(0, S.MAX_TIMER_PRESETS);
    const code = encode([{ name: 'Focus', minutes: 25 }, { name: 'Break', minutes: 5 }]);
    const back = decode(code + ';0 Bad');
    must(code === '25 Focus;5 Break' && back.length === 2 && back[0].name === 'Focus' && back[0].minutes === 25);
    return `presets -> code "${code}"; decode -> [25 Focus, 5 Break]; ";0 Bad" dropped; max ${S.MAX_TIMER_PRESETS} kept`;
  });

  /* ---------- Batch 6 (26-30) ---------- */
  add(MOD, 'Drag to reorder timer presets', 'Good', ['Customization', 'Look/Feel'], 'standalone', () => {
    const before = [{ name: '5', minutes: 5 }, { name: '25', minutes: 25 }, { name: '45', minutes: 45 }, { name: '60', minutes: 60 }];
    const drag = (list, from, to) => { const next = list.slice(); const [moved] = next.splice(from, 1); next.splice(to, 0, moved); return next; };
    const after = drag(before, 2, 0);
    must(after.map((p) => p.minutes).join(',') === '45,5,25,60');
    return `[5, 25, 45, 60] move 45 to front -> [${after.map((p) => p.minutes).join(', ')}]; saved order drives the preset bar`;
  });
  add(MOD, 'Preset profiles (Study / Cooking / Work)', 'Good', ['Customization', 'Onboarding'], 'standalone', () => {
    const profiles = { Study: [25, 5, 15], Cooking: [3, 10, 45], Work: [15, 25, 50] };
    const active = (name) => profiles[name] || profiles.Study;
    must(active('Cooking').join(',') === '3,10,45' && active('Study').join(',') === '25,5,15' && active('nope').join(',') === '25,5,15');
    return `2 extra profiles stored; switch Cooking -> [3, 10, 45] in the bar; unknown name falls back to Study [25, 5, 15]`;
  });
  add(MOD, 'Manual drag order for pinned timers', 'Good', ['Customization', 'Look/Feel'], 'standalone', () => {
    const pinned = [{ id: 's', note: 'Study', pinned: true, order: 0 }, { id: 't', note: 'Tea', pinned: true, order: 1 }];
    const rest = [{ id: 'r', note: 'Rest', pinned: false, left: 60000 }, { id: 'q', note: 'Quiz', pinned: false, left: 120000 }];
    const drag = (list, from, to) => { const next = list.slice(); const [m] = next.splice(from, 1); next.splice(to, 0, m); return next.map((item, i) => Object.assign({}, item, { order: i })); };
    const moved = drag(pinned, 1, 0).sort((a, b) => a.order - b.order);
    const all = moved.concat(rest.sort((a, b) => a.left - b.left)).map((t) => t.note);
    must(all.join(',') === 'Tea,Study,Rest,Quiz');
    return `pinned [Study, Tea] drag Tea first -> [Tea, Study]; unpinned stays by time left -> [Rest, Quiz]`;
  });
  add(MOD, 'Keep ringing until dismissed (per timer)', 'Good', ['Notifications', 'Customization'], 'standalone', () => {
    const run = (persist, dismissAtMs) => {
      let rings = 0; let stopped = false;
      for (let t = 0; t <= 60000; t += 10000) { if (dismissAtMs !== null && t > dismissAtMs) break; rings += 1; if (!persist) break; }
      stopped = dismissAtMs !== null && dismissAtMs <= 60000;
      return { rings, stopped };
    };
    const once = run(false, null);
    const repeat = run(true, 25000);
    must(once.rings === 1 && repeat.rings === 3 && repeat.stopped);
    return `default -> 1 alert; "keep ringing" -> rings at 0, 10, 20 s = 3 alerts, dismiss at 25 s stops it (max 6)`;
  });
  add(MOD, 'Sound preview button in the Options fold', 'Good', ['Onboarding', 'Notifications'], 'standalone', () => {
    const calls = [];
    const preview = (sound) => { if (!['chime', 'default', 'pulse', 'alarm'].includes(sound)) return false; calls.push({ sound }); return true; };
    must(preview('chime') === true && preview('nope') === false && calls.length === 1);
    return `Chime -> preview call {sound: "chime"}, row not re-rendered; unknown id ignored; needs one preview call to the alert window`;
  });

  /* ---------- Batch 7 (31-35) ---------- */
  add(MOD, 'Tab badge shows the next timer time ("1 · 12:30")', 'Good', ['Notifications', 'Look/Feel'], 'standalone', () => {
    const badge = (list, at) => {
      const running = list.filter((t) => t.running);
      if (!running.length) return '';
      const soonest = Math.min(...running.map((t) => t.endsAt - at));
      return `${running.length} · ${mmss(soonest)}`;
    };
    const two = badge([{ running: true, endsAt: now + min(12) + 30000 }, { running: true, endsAt: now + min(20) }], now);
    const one = badge([{ running: true, endsAt: now + min(4) }], now);
    must(two === '2 · 12:30' && one === '1 · 4:00');
    return `2 running, soonest 12:30 -> badge "2 · 12:30"; 1 running -> "1 · 4:00"; no running timers -> badge hidden`;
  });
  add(MOD, 'Tray tooltip shows the next timer', 'Good', ['Notifications', 'Integration'], 'standalone', () => {
    const tooltip = (list, at) => {
      const running = (list || []).filter((t) => t.running);
      if (!running.length) return 'Overlay';
      const soonest = running.reduce((a, b) => (a.endsAt - at <= b.endsAt - at ? a : b));
      return `Overlay — ${soonest.note || 'Timer'} ${mmss(soonest.endsAt - at)}`;
    };
    must(tooltip([{ running: true, note: 'Study', endsAt: now + min(12) + 30000 }], now) === 'Overlay — Study 12:30');
    must(tooltip([], now) === 'Overlay');
    return `Study 12:30 left -> "${tooltip([{ running: true, note: 'Study', endsAt: now + 750000 }], now)}"; no timers -> "Overlay"`;
  });
  add(MOD, 'Timer row shows the original duration ("of 25:00")', 'Meh/Ok', ['Look/Feel'], 'helper', () => {
    const run = timerOf({ duration: min(25), endsAt: now + min(12) + 30000, running: true });
    const done = timerOf({ duration: min(25), remaining: 0, running: false });
    const meta = (t, at) => `of ${mmss(t.duration)}`;
    must(meta(run, now) === 'of 25:00' && meta(done, now) === 'of 25:00' && mmss(left(run, now)) === '12:30');
    return `left 12:30 shows "of 25:00"; done 0:00 shows "of 25:00"; adds 9 characters to every row for small value`;
  });
  add(MOD, 'Ending-soon highlight under one minute', 'Good', ['Look/Feel', 'Notifications'], 'standalone', () => {
    const cls = (ms, running) => (running && ms > 0 && ms < 60000 ? 'ending-soon' : '');
    must(cls(45000, true) === 'ending-soon' && cls(90000, true) === '' && cls(0, false) === '');
    return `45 s left running -> class "ending-soon"; 90 s left -> no class; 0 s DONE -> no pulse; uses the existing 250 ms tick`;
  });
  add(MOD, 'Timer category colour dots', 'Meh/Ok', ['Look/Feel', 'Customization'], 'standalone', () => {
    const palette = ['blue', 'amber', 'green', 'violet'];
    const colour = (note) => palette[[...String(note || '').trim().split(/\s+/)[0]].reduce((a, c) => a + c.charCodeAt(0), 0) % palette.length];
    const a = colour('Study'); const b = colour('Study plan'); const c = colour('Tea');
    must(colour('Study') === a && a === b && c !== a);
    return `"Study" and "Study plan" -> ${a}; "Tea" -> ${c}; only 4 fixed colours and rows already carry urgency tags and a progress bar`;
  });

  /* ---------- Batch 8 (36-40) ---------- */
  add(MOD, 'Bar chip shows the timer note ("Study · 12:30")', 'Good', ['Look/Feel', 'QOL'], 'standalone', () => {
    const chip = (list, at) => {
      const running = list.filter((t) => t.running);
      if (!running.length) return 'Timer';
      const soonest = running.reduce((a, b) => (a.endsAt - at <= b.endsAt - at ? a : b));
      const base = soonest.note ? soonest.note.slice(0, 12) : 'Timer';
      return `${running.length > 1 ? running.length + ' · ' : ''}${base} · ${mmss(soonest.endsAt - at)}`;
    };
    must(chip([{ running: true, note: 'Study', endsAt: now + min(12) + 30000 }], now) === 'Study · 12:30');
    must(chip([{ running: true, note: '', endsAt: now + min(4) }], now) === 'Timer · 4:00');
    must(chip([{ running: true, note: 'Study', endsAt: now + min(12) + 30000 }, { running: true, note: 'Tea', endsAt: now + min(20) }], now) === '2 · Study · 12:30');
    return `note "Study" 12:30 left -> "Study · 12:30"; no note -> "Timer · 4:00"; 2 running -> "2 · Study · 12:30"`;
  });
  add(MOD, 'Start button preview ("Start 25:00 · Study")', 'Meh/Ok', ['Look/Feel'], 'standalone', () => {
    const label = (minutes, note) => (minutes > 0 ? `Start ${mmss(minutes * 60000)}${note ? ' · ' + note.slice(0, 14) : ''}` : 'Start timer');
    must(label(25, 'Study') === 'Start 25:00 · Study' && label(0, 'Study') === 'Start timer');
    return `25 min + "Study" -> "${label(25, 'Study')}"; empty duration -> "${label(0, 'Study')}"; longer label changes width on each key press`;
  });
  add(MOD, 'Timer tab keyboard shortcuts (Enter starts, Esc clears)', 'Good', ['Accessibility/Ease of use'], 'standalone', () => {
    const handler = (key, field, state) => {
      if (key === 'Enter' && (field === 'note' || field === 'duration')) { state.starts += 1; return 'start'; }
      if (key === 'Escape' && field === 'note') { state.note = ''; return 'clear-note'; }
      return 'pass';
    };
    const st = { starts: 0, note: 'Tea' };
    const a = handler('Enter', 'note', st);
    const b = handler('Enter', 'search', st);
    const c = handler('Escape', 'note', st);
    must(a === 'start' && st.starts === 1 && b === 'pass' && c === 'clear-note' && st.note === '');
    return `Enter in note -> startTimer (${st.starts}); Enter in search box -> ignored; Esc in note -> cleared`;
  });
  add(MOD, 'Auto-pause running timers when you are away', 'Good', ['Integration', 'Data'], 'helper', () => {
    const awayAfter = 4 * 3600000;
    const pauseIfAway = (list, idleMs) => (idleMs >= awayAfter ? list.map((t) => (t.running ? S.normalizeTimer(Object.assign({}, t, { remaining: Math.max(0, t.endsAt - now), endsAt: null, running: false })) : t)) : list);
    const run = timerOf({ id: 'a', duration: min(25), endsAt: now + min(12) + 30000, running: true });
    const away = pauseIfAway([run], 4.2 * 3600000);
    const present = pauseIfAway([run], 0.5 * 3600000);
    must(away[0].running === false && away[0].remaining === min(12) + 30000 && present[0].running === true);
    return `idle 4.2 h with away=4 h -> paused, remaining kept 12:30; idle 0.5 h -> still running; uses the idle timer from Away mode`;
  });
  add(MOD, 'Daily scheduled timer ("weekdays at 09:00 start 25 min")', 'Good', ['Integration', 'Notifications'], 'standalone', () => {
    const nextRun = (schedule, base) => {
      const [hh, mm] = schedule.time.split(':').map(Number);
      for (let d = 0; d < 8; d += 1) {
        const at = new Date(base.getFullYear(), base.getMonth(), base.getDate() + d, hh, mm, 0, 0);
        if (!schedule.days.includes(at.getDay()) || at.getTime() <= base.getTime()) continue;
        return at;
      }
      return null;
    };
    const sched = { time: '09:00', days: [1, 2, 3, 4, 5], duration: min(25) };
    const a = nextRun(sched, new Date(2026, 11, 21, 8, 0, 0));
    const b = nextRun(sched, new Date(2026, 11, 21, 10, 0, 0));
    const c = nextRun(sched, new Date(2026, 11, 18, 10, 0, 0));
    const stamp = (d) => d.toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
    must(a.getDate() === 21 && b.getDate() === 22 && c.getDate() === 21);
    return `Mon 08:00 -> ${stamp(a)}; Mon 10:00 -> ${stamp(b)}; Fri 10:00 -> ${stamp(c)}; starts a 25:00 timer`;
  });

  /* ---------- Batch 9 (41-45) ---------- */
  add(MOD, 'Undo a timer reset', 'Good', ['Data', 'QOL'], 'standalone', () => {
    const item = { duration: min(25), remaining: min(12) + 30000, running: true, endsAt: now + min(12) + 30000 };
    const before = { remaining: item.remaining, running: item.running, endsAt: item.endsAt };
    item.running = false; item.endsAt = null; item.remaining = item.duration;
    must(item.remaining === min(25) && item.running === false);
    Object.assign(item, before);
    must(item.remaining === min(12) + 30000 && item.running === true);
    return `running 12:30 of 25:00 -> Reset 25:00 stopped -> Undo restores running 12:30 with the same endsAt`;
  });
  add(MOD, 'Stack identical running timers ("Study ×2")', 'Meh/Ok', ['Look/Feel'], 'standalone', () => {
    const list = [
      { id: 'a', note: 'Study', duration: min(25), running: true },
      { id: 'b', note: 'Study', duration: min(25), running: true },
      { id: 'c', note: 'Tea', duration: min(5), running: true },
    ];
    const groups = {};
    list.forEach((t) => { const k = `${t.note}|${t.duration}`; (groups[k] = groups[k] || []).push(t); });
    const view = Object.values(groups).map((g) => ({ label: `${g[0].note} ×${g.length}`, ids: g.map((t) => t.id) }));
    must(view.length === 2 && view[0].label === 'Study ×2');
    return `3 running timers -> ${view.length} rows: ${view.map((g) => g.label).join(', ')}; pausing the group pauses 2 timers, and notes must match exactly`;
  });
  add(MOD, 'Copy only the remaining time', 'Meh/Ok', ['QOL'], 'helper', () => {
    const run = timerOf({ duration: min(25), endsAt: now + min(12) + 30000, running: true, note: 'Study' });
    const rest = left(run, now);
    const copy = S.normalizeTimer({ id: 'c2', duration: rest, remaining: rest, endsAt: null, running: false, note: run.note });
    const full = S.normalizeTimer({ id: 'c3', duration: run.duration, remaining: run.duration, endsAt: null, running: false, note: run.note });
    must(copy.duration === min(12) + 30000 && copy.running === false && full.duration === min(25));
    return `25:00 timer with 12:30 left -> copy is 12:30 paused (current Copy gives 25:00); note and options are kept`;
  });
  add(MOD, 'Timer note suggestions from recent notes', 'Meh/Ok', ['Onboarding', 'QOL'], 'standalone', () => {
    const recent = ['Study', 'Study plan', 'Tea', 'Pasta', 'Workout'];
    const suggest = (text) => { const q = String(text || '').trim().toLowerCase(); if (!q) return recent.slice(0, 3); return recent.filter((n) => n.toLowerCase().includes(q)).slice(0, 3); };
    must(suggest('stu').join(',') === 'Study,Study plan' && suggest('').join(',') === 'Study,Study plan,Tea');
    return `typing "stu" -> [Study, Study plan] ("st" also matched Pasta); empty field -> recent [Study, Study plan, Tea]; needs a saved-recents store`;
  });
  add(MOD, 'Pinned group header ("Pinned (2)")', 'Meh/Ok', ['Look/Feel'], 'helper', () => {
    const list = [timerOf({ id: 'a', note: 'Study', pinned: true }), timerOf({ id: 'b', note: 'Tea', pinned: true }), timerOf({ id: 'c', note: 'Rest' })];
    const sorted = list.slice().sort((a, b) => (Boolean(a.pinned) !== Boolean(b.pinned) ? (a.pinned ? -1 : 1) : 0));
    const pinned = sorted.filter((t) => t.pinned);
    const header = pinned.length ? `Pinned (${pinned.length})` : 'Timers';
    must(header === 'Pinned (2)' && sorted[0].pinned && sorted[0].id === 'a' && !sorted[2].pinned);
    return `2 pinned + 1 normal -> header "Pinned (2)", pinned rows first; no pinned -> header "Timers"; mostly repeats the pin state already on each row`;
  });

  /* ---------- Batch 10 (46-50) ---------- */
  add(MOD, 'Progress percent label ("62% left") beside the bar', 'Good', ['Look/Feel', 'Accessibility/Ease of use'], 'helper', () => {
    const percent = (t, at) => S.clamp(Math.round((left(t, at) / t.duration) * 100), 0, 100);
    const run = timerOf({ duration: min(50), endsAt: now + min(31), running: true });
    const done = timerOf({ duration: min(25), remaining: 0, running: false });
    must(percent(run, now) === 62 && percent(done, now) === 0);
    return `31 of 50 min left -> "62% left"; DONE -> "0% left"; paused timer keeps its percent; width fits the timer line`;
  });
  add(MOD, 'Compact long-duration label ("~2 h")', 'Meh/Ok', ['Look/Feel'], 'standalone', () => {
    const label = (ms) => {
      const h = ms / 3600000;
      if (ms < 3600000) return mmss(ms);
      return h >= 5 ? `${Math.round(h)} h` : `~${Math.max(1, Math.round(h))} h`;
    };
    must(label(min(125)) === '~2 h' && label(min(110)) === '~2 h' && label(min(300)) === '5 h' && label(min(25)) === '25:00');
    return `2h 05m -> "~2 h"; 1h 50m -> "~2 h"; 5h -> "5 h"; 25m stays "25:00"; hides the seconds and exact minutes`;
  });
  add(MOD, 'Spoken timer name at finish (text-to-speech)', 'Worse', ['Notifications'], 'standalone', () => {
    const hits = ['app', 'electron'].flatMap((dir) => fs.readdirSync(path.join(root, dir)).filter((f) => f.endsWith('.js')).map((f) => fs.readFileSync(path.join(root, dir, f), 'utf8'))).join('\n').match(/speechSynthesis|text-to-speech|SpeechSynthesisUtterance/gi) || [];
    must(hits.length === 0);
    return `no speech engine in app/ or electron/ (${hits.length} matches); speaking "Study timer done" needs a new native dependency or cloud call`;
  });
  add(MOD, 'Confetti burst when a timer ends', 'Worse', ['Look/Feel'], 'standalone', () => {
    const burst = (reducedMotion) => ({ pieces: reducedMotion ? 0 : 24, seconds: 2.5 });
    const normal = burst(false); const calm = burst(true);
    must(normal.pieces === 24 && calm.pieces === 0);
    return `24 pieces for 2.5 s over the alert card; reduced motion -> 0 pieces; distracts during study and the alert card already carries the finish message`;
  });
  add(MOD, 'Hold-to-confirm delete on timer rows', 'Good', ['Accessibility/Ease of use', 'Security'], 'standalone', () => {
    const press = (holdMs) => { const armed = holdMs >= 600; return { armed, deleted: armed }; };
    must(press(650).deleted === true && press(400).armed === false && press(400).deleted === false);
    return `hold 650 ms -> delete armed and fires; release at 400 ms -> cancelled, timer stays; adds one 600 ms guard against a mis-click`;
  });
};
