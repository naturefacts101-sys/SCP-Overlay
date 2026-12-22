'use strict';

/* Stopwatch — 50 prototype ideas in 10 batches of 5. */

module.exports = function (T) {
  const { add, must, S, OH, fs, path, root } = T;
  const MOD = 'Stopwatch';
  const min = (m) => m * 60000;
  const now = new Date(2026, 11, 21, 14, 10, 0).getTime(); /* Mon 21 Dec 2026, 14:10 local */
  const fmt = (ms) => {
    const t = Math.max(0, Math.round(ms / 10) * 10);
    const cs = Math.floor((t % 1000) / 10);
    const total = Math.floor(t / 1000);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    return `${h ? String(h).padStart(2, '0') + ':' : ''}${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
  };
  const lapTimes = (totals) => {
    let prev = 0;
    return totals.map((total, i) => {
      const t = Math.max(0, Number(total) || 0);
      const time = Math.max(0, t - prev);
      prev = Math.max(prev, t);
      return { n: i + 1, total: t, time };
    });
  };
  const localIso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:00`;

  /* ---------- Batch 1 (1-5) ---------- */
  add(MOD, 'Show the lap split time in each lap row', 'Great', ['Look/Feel', 'QOL'], 'helper', () => {
    const laps = lapTimes([60000, 140000, 230000]);
    const sum = OH.lapSummary(laps.map((l) => l.time));
    must(laps[1].time === 80000 && laps[2].time === 90000 && Math.round(sum.fastest) === 60000 && Math.round(sum.slowest) === 90000);
    return `totals 1:00.00, 2:20.00, 3:50.00 -> splits 1:00.00, 1:20.00, 1:30.00; the list shows only totals today (Copy already has splits)`;
  });
  add(MOD, 'Delta vs average on each lap ("+3.3 s")', 'Good', ['Look/Feel', 'Data'], 'helper', () => {
    const laps = lapTimes([60000, 140000, 230000]);
    const avg = OH.lapSummary(laps.map((l) => l.time)).avg;
    const delta = (ms) => { const d = (ms - avg) / 1000; return d === 0 ? '±0.0 s' : `${d > 0 ? '+' : '−'}${Math.abs(d).toFixed(1)} s`; };
    const out = laps.map((l) => delta(l.time)).join(', ');
    must(out === '−16.7 s, +3.3 s, +13.3 s');
    return `avg 1:16.67 (helper lapSummary) -> laps 1:00 ${delta(60000)}, 1:20 ${delta(80000)}, 1:30 ${delta(90000)}`;
  });
  add(MOD, 'Auto-lap every N minutes or seconds', 'Good', ['QOL', 'Customization'], 'standalone', () => {
    const autoLap = (every, elapsed, running) => {
      if (!running || every <= 0) return [];
      const out = [];
      for (let t = every; t <= elapsed; t += every) out.push(t);
      return out;
    };
    const laps = autoLap(60000, 190000, true);
    must(laps.join(',') === '60000,120000,180000' && autoLap(60000, 190000, false).length === 0);
    return `every 1:00, running 3:10 -> laps at 1:00, 2:00, 3:00 (next 4:00); paused -> no lap; needs an auto-lap interval per run`;
  });
  add(MOD, 'Undo the last lap', 'Good', ['QOL', 'Data'], 'standalone', () => {
    const sw = { elapsed: 150000, running: true, laps: [{ n: 1, total: 60000 }, { n: 2, total: 120000 }] };
    const removed = sw.laps.pop();
    sw.laps = sw.laps.map((l, i) => Object.assign({}, l, { n: i + 1 }));
    must(removed.total === 120000 && sw.laps.length === 1 && sw.laps[0].n === 1 && sw.elapsed === 150000);
    return `laps 1:00, 2:00 -> Undo removes lap 2; elapsed keeps counting at 2:30; number stays 1 and no history entry is touched`;
  });
  add(MOD, 'Flag laps with a star for review', 'Meh/Ok', ['QOL', 'Customization'], 'standalone', () => {
    const laps = lapTimes([60000, 140000, 230000]).map((l, i) => Object.assign({}, l, { flagged: i === 1 }));
    const flagged = laps.filter((l) => l.flagged);
    const copy = laps.map((l) => `LAP ${l.n}${l.flagged ? ' ★' : ''} ${fmt(l.total)}`).join(' | ');
    must(flagged.length === 1 && flagged[0].n === 2 && /★/.test(copy));
    return `flag lap 2 -> 1 flagged, Copy shows "LAP 2 ★ 02:20.00"; history stores only the lap count, so stars need full lap data saved too`;
  });

  /* ---------- Batch 2 (6-10) ---------- */
  add(MOD, 'Undo a stopwatch reset', 'Brilliant', ['Data', 'QOL'], 'standalone', () => {
    const sw = { elapsed: 750000, running: false, laps: [{ n: 1, total: 60000 }, { n: 2, total: 200000 }], sessions: [] };
    const before = { elapsed: sw.elapsed, laps: sw.laps.slice(), sessions: sw.sessions.slice() };
    sw.sessions.unshift({ id: 's1', total: sw.elapsed, endedAt: localIso(new Date(now)), laps: sw.laps.length });
    sw.elapsed = 0;
    sw.laps = [];
    must(sw.elapsed === 0 && sw.sessions.length === 1);
    Object.assign(sw, { elapsed: before.elapsed, laps: before.laps.slice(), sessions: before.sessions.slice() });
    must(sw.elapsed === 750000 && sw.laps.length === 2 && sw.sessions.length === 0);
    return `run 12:30 with 2 laps -> Reset saves s1 and clears; Undo -> 12:30 + 2 laps restored and s1 removed; avoids a second run in history`;
  });
  add(MOD, 'Name a history run with a subject', 'Great', ['Data', 'Integration'], 'standalone', () => {
    const sessions = [{ id: 's1', total: 900000, endedAt: localIso(new Date(now)), laps: 0, note: '' }];
    sessions[0].note = 'Math practice'.slice(0, 40);
    const grouped = sessions.filter((s) => s.note === 'Math practice');
    const total = grouped.reduce((sum, s) => sum + s.total, 0);
    sessions.push({ id: 's2', total: 900000, endedAt: localIso(new Date(now)), laps: 0, note: 'Math practice' });
    const total2 = sessions.filter((s) => s.note === 'Math practice').reduce((sum, s) => sum + s.total, 0);
    must(sessions[0].note === 'Math practice' && total === 900000 && total2 === 1800000);
    return `s1 15:00 -> named "Math practice"; 2 named runs -> group "Math practice ×2, 30:00"; note capped at 40 chars; feeds Study time log`;
  });
  add(MOD, 'Delete one saved run without clearing all history', 'Good', ['Data', 'QOL'], 'standalone', () => {
    let sessions = [{ id: 's1', total: 600000 }, { id: 's2', total: 900000 }, { id: 's3', total: 1200000 }];
    sessions = sessions.filter((s) => s.id !== 's2');
    const total = sessions.reduce((a, s) => a + s.total, 0);
    must(sessions.length === 2 && total === 1800000);
    return `3 runs 45:00 -> delete middle 15:00 run -> 2 runs, 30:00 total (Stats drops too); Clear still removes all with one confirm`;
  });
  add(MOD, 'Reopen a saved run in the stopwatch', 'Meh/Ok', ['Data', 'QOL'], 'standalone', () => {
    const saved = { id: 's1', total: 750000, laps: 2 };
    let sw = { elapsed: saved.total, running: false, laps: [{ n: 1, total: 240000 }, { n: 2, total: 480000 }], linked: saved.id };
    sw.laps = sw.laps.map((l) => Object.assign({}, l));
    const before = sw.laps.length;
    /* Reset saves the run again */
    const second = { id: 's2', total: sw.elapsed, endedAt: localIso(new Date(now)), laps: before };
    must(sw.elapsed === 750000 && second.total === 750000);
    return `load s1 12:30 -> paused at 12:30 with 2 laps; Reset then saves s2 12:30, so history would hold the run twice unless it replaces s1`;
  });
  add(MOD, 'Expand a saved run to see its laps', 'Good', ['Data', 'Look/Feel'], 'helper', () => {
    const norm = S.normalizeStopwatch({ sessions: [{ id: 's1', total: 240000, endedAt: localIso(new Date(now)), laps: 2, lapsData: [{ n: 1, total: 120000 }] }] });
    const stored = norm.sessions[0];
    const kept = 'lapsData' in stored;
    const prototype = { laps: [{ n: 1, total: 120000 }, { n: 2, total: 240000 }] };
    const splits = lapTimes(prototype.laps.map((l) => l.total));
    must(kept === false && stored.laps === 2 && splits[0].time === 120000 && splits[1].time === 120000);
    return `sessions store only laps:2 (normalizeStopwatch keeps lapsData: ${kept}); a prototype with 2 stored laps shows splits 2:00.00, 2:00.00; history needs the lap list`;
  });

  /* ---------- Batch 3 (11-15) ---------- */
  add(MOD, 'Weekly total in the History header', 'Good', ['Data', 'Look/Feel'], 'standalone', () => {
    const weekStart = new Date(2026, 11, 21, 0, 0, 0).getTime(); /* Monday 00:00 */
    const sessions = [
      { total: 360000, endedAt: new Date(2026, 11, 21, 10, 0, 0).toISOString() },
      { total: 540000, endedAt: new Date(2026, 11, 21, 12, 0, 0).toISOString() },
      { total: 1200000, endedAt: new Date(2026, 11, 20, 18, 0, 0).toISOString() },
    ];
    const week = sessions.filter((s) => new Date(s.endedAt).getTime() >= weekStart);
    const ms = week.reduce((a, s) => a + s.total, 0);
    must(week.length === 2 && ms === 900000);
    return `week starts Mon 00:00 -> 2 runs today = 15:00 ("2 runs · 15:00 this week"); Sun 20 Dec run (20:00) is not counted`;
  });
  add(MOD, 'Average lap per saved run in History', 'Good', ['Data'], 'standalone', () => {
    const avg = (s) => (s.laps > 0 ? s.total / s.laps : null);
    const a = avg({ total: 600000, laps: 2 });
    const b = avg({ total: 540000, laps: 0 });
    must(a === 300000 && b === null);
    return `10:00 run with 2 laps -> avg 5:00.00; 9:00 run with 0 laps -> "—"; uses the lap count history already saves`;
  });
  add(MOD, 'Copy a saved run summary as text', 'Good', ['Data', 'Integration'], 'standalone', () => {
    const s = { total: 750000, laps: 2, endedAt: new Date(2026, 11, 21, 10, 0, 0).toISOString() };
    const avg = s.laps ? s.total / s.laps : 0;
    const d = new Date(s.endedAt);
    const when = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    const line = `Overlay run — ${fmt(s.total).replace(/\.\d+$/, '')} · ${s.laps} laps · avg ${fmt(avg)} · ${when}`;
    must(line === 'Overlay run — 12:30 · 2 laps · avg 06:15.00 · 2026-12-21 10:00');
    return `"${line}"; pastes into Notes or a message; 0-lap runs drop the average part`;
  });
  add(MOD, 'Export stopwatch history as CSV', 'Good', ['Data', 'Integration'], 'helper', () => {
    const rows = [
      { total: 750000, laps: 2, endedAt: localIso(new Date(2026, 11, 21, 10, 0, 0)), note: 'Math, practice' },
      { total: 300000, laps: 0, endedAt: localIso(new Date(2026, 11, 20, 9, 30, 0)), note: '' },
    ];
    const csv = ['total_ms,laps,endedAt,note'].concat(rows.map((r) => [r.total, r.laps, r.endedAt, OH.csvCell(r.note)].join(','))).join('\n');
    const lines = csv.split('\n');
    must(lines.length === 3 && lines[1].includes('"Math, practice"') && lines[1].startsWith('750000,2,2026-12-21T10:00'));
    return `2 runs -> 3 CSV lines; note with a comma is quoted ("Math, practice") via helper csvCell; opens cleanly in a spreadsheet`;
  });
  add(MOD, 'Merge duplicate runs when importing history', 'Meh/Ok', ['Data'], 'helper', () => {
    const mine = [{ id: 's1', total: 600000 }, { id: 's2', total: 900000 }];
    const incoming = [{ id: 's2', total: 900000 }, { id: 's3', total: 300000 }];
    const merged = mine.slice();
    incoming.forEach((s) => { if (!merged.some((m) => m.id === s.id)) merged.push(s); });
    const capped = S.normalizeStopwatch({ sessions: Array.from({ length: 35 }, (_, i) => ({ id: 'x' + i, total: 1000 * (i + 1), endedAt: localIso(new Date(now)), laps: 0 })) }).sessions.length;
    must(merged.length === 3 && capped === S.MAX_SESSIONS);
    return `merge 2 + 2 with s2 in both -> 3 runs; same id keeps one copy; 35 imported runs -> capped at ${capped} (oldest dropped)`;
  });

  /* ---------- Batch 4 (16-20) ---------- */
  add(MOD, 'Current lap number and split on the readout', 'Good', ['Look/Feel', 'QOL'], 'standalone', () => {
    const sw = { elapsed: 155000, running: true, laps: [{ n: 1, total: 60000 }, { n: 2, total: 120000 }] };
    const last = sw.laps.length ? sw.laps[sw.laps.length - 1].total : 0;
    const label = sw.running ? `LAP ${sw.laps.length + 1} · ${fmt(sw.elapsed - last)}` : sw.elapsed > 0 ? 'PAUSED' : 'READY';
    must(label === 'LAP 3 · 00:35.00');
    return `2 laps done, elapsed 2:35 -> "${label}"; paused -> "PAUSED"; reset -> "READY"; one extra line under the big readout`;
  });
  add(MOD, 'Target time with countdown ("2:15 left")', 'Brilliant', ['QOL', 'Notifications', 'Customization'], 'standalone', () => {
    const target = min(10);
    const status = (elapsed) => (elapsed <= target ? `${fmt(target - elapsed).replace(/\.\d+$/, '')} left` : `+${fmt(elapsed - target).replace(/\.\d+$/, '')} over`);
    must(status(min(7) + 45000) === '02:15 left' && status(min(11)) === '+01:00 over' && status(min(10)) === '00:00 left');
    return `target 10:00, elapsed 7:45 -> "02:15 left"; 11:00 -> "+01:00 over"; 10:00 -> "00:00 left"; no target -> the readout stays plain`;
  });
  add(MOD, 'Pace per lap against the target', 'Good', ['QOL', 'Notifications'], 'standalone', () => {
    const targetLap = min(2);
    const pace = (laps, elapsed) => { const diff = elapsed - laps * targetLap; if (!diff) return 'on pace'; return `${fmt(Math.abs(diff)).replace(/\.\d+$/, '')} ${diff < 0 ? 'ahead' : 'behind'}`; };
    must(pace(2, min(3) + 45000) === '00:15 ahead' && pace(2, min(4) + 15000) === '00:15 behind' && pace(2, min(4)) === 'on pace');
    return `target lap 2:00: 2 laps in 3:45 -> "00:15 ahead"; in 4:15 -> "00:15 behind"; in 4:00 -> "on pace"; needs a target lap field`;
  });
  add(MOD, 'Show or hide centiseconds', 'Good', ['Accessibility/Ease of use', 'Customization'], 'standalone', () => {
    const plain = (ms) => fmt(ms).replace(/\.\d+$/, '');
    must(fmt(12300) === '00:12.30' && plain(12300) === '00:12' && plain(3723000) === '01:02:03' && fmt(3723000) === '01:02:03.00');
    return `with centiseconds "00:12.30"; toggle off "00:12"; 1 h 2 min 3 s -> "01:02:03" either way; calmer readout for long runs`;
  });
  add(MOD, 'Alert when the target time is reached', 'Good', ['Notifications', 'Customization'], 'standalone', () => {
    let fired = 0;
    const sw = { running: true, target: min(10), elapsed: 0, alerted: false };
    [min(9) + 50000, min(10), min(10) + 5000, min(11)].forEach((elapsed) => { sw.elapsed = elapsed; if (sw.running && sw.target && !sw.alerted && elapsed >= sw.target) { sw.alerted = true; fired += 1; } });
    must(fired === 1 && sw.alerted === true);
    return `target 10:00 crossed at 10:00 -> 1 alert titled "Stopwatch target"; later ticks and 11:00 -> no second alert; stays in the stopwatch tab`;
  });

  /* ---------- Batch 5 (21-25) ---------- */
  add(MOD, 'Keyboard shortcuts on the Stopwatch tab', 'Great', ['Accessibility/Ease of use'], 'standalone', () => {
    const sw = { running: false, elapsed: 0, laps: [], sessions: [] };
    const key = (k, typing) => {
      if (typing) return 'pass';
      if (k === ' ') { sw.running = !sw.running; return 'toggle'; }
      if (k === 'l' && sw.running) { sw.laps.push({ n: sw.laps.length + 1, total: 60000 }); return 'lap'; }
      if (k === 'r' && (sw.running || sw.elapsed > 0 || sw.laps.length)) { sw.sessions.unshift({ total: sw.elapsed }); sw.running = false; sw.elapsed = 0; sw.laps = []; return 'reset'; }
      return 'pass';
    };
    const a = key(' ', false);
    const b = key('l', false);
    const c = key(' ', false);
    const d = key('r', false);
    const e = key(' ', true);
    must(a === 'toggle' && b === 'lap' && c === 'toggle' && d === 'reset' && e === 'pass' && sw.laps.length === 0 && sw.sessions.length === 1);
    return `Space -> running; L -> lap 1; Space -> paused; R -> reset saves 1 run; Space while typing in another field -> ignored`;
  });
  add(MOD, 'Separate global hotkey for Lap', 'Great', ['Integration', 'QOL'], 'standalone', () => {
    const hotkeys = { 'Control+Alt+S': 'toggle', 'Control+Alt+L': 'lap' };
    const sw = { running: true, elapsed: 60000, laps: [] };
    const press = (accel) => { const act = hotkeys[accel]; if (act === 'lap' && sw.running) sw.laps.push({ n: sw.laps.length + 1, total: sw.elapsed }); return act || 'none'; };
    must(press('Control+Alt+L') === 'lap' && sw.laps.length === 1 && sw.running === true);
    sw.running = false;
    press('Control+Alt+L');
    must(sw.laps.length === 1);
    return `Ctrl+Alt+L while running -> lap 1 at 1:00; key while paused -> ignored; register in main with safeHotkey beside Ctrl+Alt+S`;
  });
  add(MOD, 'Long-press Reset to protect a run', 'Good', ['Accessibility/Ease of use', 'Security'], 'standalone', () => {
    const tap = (holdMs, state) => { if (holdMs >= 700) return { action: 'reset', saved: true }; return { action: 'hint', hint: 'Hold to reset · saves to history', saved: false }; };
    const a = tap(300, {});
    const b = tap(750, {});
    must(a.action === 'hint' && a.saved === false && b.action === 'reset' && b.saved === true);
    return `tap 300 ms -> hint "Hold to reset · saves to history", nothing lost; hold 750 ms -> reset and save; the button needs a progress ring`;
  });
  add(MOD, 'Lap button works when paused', 'Meh/Ok', ['Accessibility/Ease of use'], 'standalone', () => {
    const sw = { running: false, elapsed: 300000, laps: [] };
    const lap = () => { if (sw.elapsed <= 0) return false; sw.laps.push({ n: sw.laps.length + 1, total: sw.elapsed }); return true; };
    must(lap() === true && sw.laps.length === 1 && sw.laps[0].total === 300000 && sw.running === false);
    return `paused at 5:00 -> Lap adds lap 1 at 5:00.00 (button is disabled today); running state stays paused; would need a new "paused" lap rule`;
  });
  add(MOD, '3-2-1 countdown before the stopwatch starts', 'Good', ['QOL', 'Notifications'], 'standalone', () => {
    const sw = { phase: 'idle', count: 0, running: false, elapsed: 0 };
    const start = () => { sw.phase = 'count'; sw.count = 3; };
    const tick = (s) => { if (sw.phase !== 'count') return; sw.count -= s; if (sw.count <= 0) { sw.phase = 'run'; sw.running = true; sw.count = 0; } };
    start(); tick(1); tick(1);
    must(sw.count === 1 && sw.running === false && sw.elapsed === 0);
    tick(1);
    must(sw.running === true && sw.phase === 'run');
    return `Start -> 3, then 2, then 1 (1 s each) and only then running; elapsed stays 0:00.00 during the count; Ctrl+Alt+S cancels`;
  });

  /* ---------- Batch 6 (26-30) ---------- */
  add(MOD, 'New "hide the overlay" action when the stopwatch starts', 'Good', ['Customization', 'QOL'], 'standalone', () => {
    const actions = { nothing: 'noop', minimize: 'minimize', passthrough: 'setPassthrough(true)', hide: 'hideNow' };
    const run = (mode) => { const calls = []; calls.push(actions[mode]); calls.push('restore'); return calls.join(' → '); };
    must(actions.hide === 'hideNow' && run('hide') === 'hideNow → restore' && run('minimize') === 'minimize → restore');
    return `onStart "hide" -> hideNow, Pause -> restore: "${run('hide')}"; the other three actions are unchanged; returning from hide needs the hotkey or tray`;
  });
  add(MOD, 'First-use hint before click-through', 'Good', ['Onboarding', 'Security', 'Accessibility/Ease of use'], 'standalone', () => {
    const store = { seen: false };
    const choose = (mode) => { if (mode === 'passthrough' && !store.seen) { store.seen = true; return 'confirm: "The overlay will ignore clicks. Press Ctrl+Alt+S to pause the stopwatch and get it back."'; } return 'applied'; };
    const first = choose('passthrough');
    const second = choose('passthrough');
    must(/Ctrl\+Alt\+S/.test(first) && second === 'applied');
    return `first click-through choice -> confirm mentions Ctrl+Alt+S; second time no prompt (seen=${store.seen}); prevents a "stuck" overlay without a long help read`;
  });
  add(MOD, 'Auto-stop after a set time', 'Good', ['Customization', 'Notifications'], 'standalone', () => {
    const sw = { running: true, elapsed: 0, limit: min(45) };
    const tick = (elapsed) => { sw.elapsed = elapsed; if (sw.limit && sw.elapsed >= sw.limit) { sw.running = false; sw.elapsed = sw.limit; return 'auto-stopped'; } return 'running'; };
    must(tick(min(30)) === 'running' && tick(min(46)) === 'auto-stopped' && sw.elapsed === min(45));
    return `limit 45:00 -> still running at 30:00; at 46:00 auto-stopped and shown as 45:00; alert says "Stopwatch stopped at 45:00"; limit off by default`;
  });
  add(MOD, 'Auto-pause the stopwatch when you are away', 'Good', ['Integration', 'Data'], 'standalone', () => {
    const awayAfter = 4 * 3600000;
    const sw = { running: true, elapsed: min(10), startedAt: now - min(10) };
    const onIdle = (idleMs) => { if (sw.running && idleMs >= awayAfter) { sw.elapsed = sw.elapsed; sw.running = false; return 'paused'; } return 'running'; };
    must(onIdle(0.5 * 3600000) === 'running' && onIdle(4.2 * 3600000) === 'paused' && sw.elapsed === min(10));
    return `idle 4.2 h with away=4 h -> paused at 10:00; idle 0.5 h -> still running; reuses the idle reading from Away mode; user resumes by hand`;
  });
  add(MOD, 'Search saved runs', 'Good', ['Data', 'Accessibility/Ease of use'], 'standalone', () => {
    const sessions = [
      { id: 's1', total: 900000, note: 'Math practice', endedAt: '2026-12-21T10:00:00' },
      { id: 's2', total: 600000, note: 'Reading', endedAt: '2026-12-20T09:00:00' },
      { id: 's3', total: 300000, note: 'Math warm-up', endedAt: '2026-12-19T09:00:00' },
    ];
    const search = (q) => sessions.filter((s) => `${s.note} ${fmt(s.total)}`.toLowerCase().includes(String(q || '').toLowerCase()));
    must(search('math').length === 2 && search('12:30').length === 0 && search('10:00').length === 1 && search('').length === 3);
    return `query "math" -> 2 runs; "10:00" -> 1 run (15:00 total); "" -> 3; needs the run name from the rename idea before it is useful`;
  });

  /* ---------- Batch 7 (31-35) ---------- */
  add(MOD, 'Start a stopwatch from a note', 'Great', ['Integration', 'Data'], 'standalone', () => {
    const notes = [{ id: 'n1', title: 'Math practice' }];
    const runs = [];
    const startFor = (noteId) => { const note = notes.find((n) => n.id === noteId); if (!note) return false; runs.push({ id: 's1', note: note.title, noteId, total: 0, running: true }); return true; };
    must(startFor('n1') === true && startFor('missing') === false && runs.length === 1 && runs[0].note === 'Math practice');
    return `"Start on note" on n1 -> run linked to noteId n1 with label "Math practice"; Reset -> saved run carries noteId; needs one button in the note editor`;
  });
  add(MOD, 'Log a run to a subject for the Study time log', 'Great', ['Integration', 'Data'], 'standalone', () => {
    const sessions = [{ id: 's1', total: min(30), note: 'Biology', endedAt: localIso(new Date(now)) }];
    const totals = {};
    sessions.forEach((s) => { if (s.note) totals[s.note] = (totals[s.note] || 0) + s.total; });
    const rows = Object.keys(totals).map((k) => `${k} | ${Math.round(totals[k] / 60000)}`).join('\n');
    must(rows === 'Biology | 30' && sessions[0].note === 'Biology');
    return `named run "Biology" 30:00 -> Study time log row "Biology | 30"; runs without a name are skipped; no copy/paste needed`;
  });
  add(MOD, 'Turn elapsed time into a timer for the same duration', 'Meh/Ok', ['Integration'], 'helper', () => {
    const elapsed = min(12) + 30000;
    const rounded = Math.max(1, Math.round(elapsed / 60000));
    const timerItem = S.normalizeTimer({ id: 't1', duration: rounded * 60000, remaining: rounded * 60000, endsAt: now + rounded * 60000, running: true, note: 'From stopwatch' });
    must(rounded === 13 && timerItem.running && timerItem.duration === min(13));
    return `elapsed 12:30 -> "Start 13:00 timer" (rounded up); loses the 30 s and means two clocks for one job; handy when a break needs a countdown`;
  });
  add(MOD, 'Stopwatch chip in the title bar while running', 'Good', ['Look/Feel', 'Notifications'], 'standalone', () => {
    const chip = (sw) => (sw.running ? `⏱ ${fmt(sw.elapsed).replace(/\.\d+$/, '')}` : '');
    must(chip({ running: true, elapsed: 750000 }) === '⏱ 12:30' && chip({ running: false, elapsed: 750000 }) === '');
    return `running 12:30 -> chip "⏱ 12:30" in the title bar; paused -> chip hidden; sits next to the clock and quiet-hours chip and fits at 360 px`;
  });
  add(MOD, 'Window title shows the stopwatch while running', 'Good', ['Notifications', 'Look/Feel'], 'standalone', () => {
    const title = (sw, timers) => (sw.running ? `${fmt(sw.elapsed).replace(/\.\d+$/, '')} · Overlay` : timers ? `(${timers}) Overlay` : 'Overlay');
    must(title({ running: true, elapsed: 750000 }, 0) === '12:30 · Overlay' && title({ running: false }, 2) === '(2) Overlay');
    return `running 12:30 with no timers -> "12:30 · Overlay"; paused with 2 timers -> "(2) Overlay"; the existing timer count comes back on pause`;
  });

  /* ---------- Batch 8 (36-40) ---------- */
  add(MOD, 'Lap table sorted fastest first', 'Good', ['Data', 'Look/Feel'], 'standalone', () => {
    const laps = lapTimes([60000, 140000, 230000]);
    const fastFirst = laps.slice().sort((a, b) => a.time - b.time).map((l) => `LAP ${l.n} ${fmt(l.time)}`);
    must(fastFirst[0] === 'LAP 1 01:00.00' && fastFirst[2] === 'LAP 3 01:30.00');
    return `splits 1:00, 1:20, 1:30 -> sorted LAP 1 1:00.00, LAP 2 1:20.00, LAP 3 1:30.00 (keeps original lap numbers); a toggle beside "Copy" flips the order`;
  });
  add(MOD, 'Copy laps as CSV', 'Good', ['Data', 'Integration'], 'standalone', () => {
    const laps = lapTimes([60000, 140000, 230000]);
    const csv = ['lap,total_ms,split_ms'].concat(laps.map((l) => `${l.n},${l.total},${l.time}`)).join('\n');
    must(csv.split('\n').length === 4 && csv.split('\n')[2] === '2,140000,80000');
    return `3 laps -> 4 CSV lines (header + 1,60000,60000 · 2,140000,80000 · 3,230000,90000); the current Copy gives aligned text only`;
  });
  add(MOD, 'Lap consistency score ("steady ±0.8 s")', 'Good', ['Data', 'Look/Feel'], 'standalone', () => {
    const spread = (times) => { const avg = times.reduce((a, b) => a + b, 0) / times.length; return Math.sqrt(times.reduce((a, b) => a + (b - avg) ** 2, 0) / times.length); };
    const mixed = spread([60000, 80000, 90000]);
    const steady = spread([60000, 61000, 59000]);
    const label = (ms) => `±${(ms / 1000).toFixed(1)} s ${ms <= 2000 ? 'steady' : 'uneven'}`;
    must(label(mixed) === '±12.5 s uneven' && label(steady) === '±0.8 s steady');
    return `splits 60/80/90 s -> population SD 12.5 s "uneven"; 60/61/59 s -> ±0.8 s "steady"; one line beside the fastest/slowest average`;
  });
  add(MOD, 'Rolling average of the last 3 laps', 'Good', ['Data'], 'standalone', () => {
    const laps = lapTimes([60000, 140000, 230000, 300000]).map((l) => l.time);
    const last3 = laps.slice(-3);
    const avg = last3.reduce((a, b) => a + b, 0) / last3.length;
    must(avg === 80000 && laps.join(',') === '60000,80000,90000,70000');
    return `splits 60/80/90/70 s -> last-3 average 80.0 s ("Last 3: 01:20.00"); smooths a single slow lap better than the all-lap average (76.7 s)`;
  });
  add(MOD, 'Change vs previous lap ("−1.2 s")', 'Good', ['Look/Feel', 'Data'], 'standalone', () => {
    const laps = lapTimes([60000, 118800, 200800]);
    const delta = (i) => { if (i === 0) return ''; const d = (laps[i].time - laps[i - 1].time) / 1000; return `${d > 0 ? '+' : '−'}${Math.abs(d).toFixed(1)} s`; };
    must(laps.map((l) => l.time).join(',') === '60000,58800,82000' && delta(1) === '−1.2 s' && delta(2) === '+23.2 s');
    return `splits 1:00.0, 0:58.8, 1:22.0 -> lap 2 −1.2 s, lap 3 +23.2 s vs previous lap; lap 1 has no delta`;
  });

  /* ---------- Batch 9 (41-45) ---------- */
  add(MOD, 'Stopwatch presets ("5-min drill")', 'Good', ['Customization', 'Onboarding'], 'standalone', () => {
    const presets = [{ name: '5-min drill', target: min(5), autoLap: min(1) }, { name: 'Sprint 30 s', target: 30000, autoLap: 0 }];
    const pick = presets[0];
    const laps = [];
    for (let t = pick.autoLap; t <= pick.target; t += pick.autoLap) laps.push(t);
    must(presets.length === 2 && laps.length === 5 && pick.target === min(5));
    return `preset "5-min drill" -> target 5:00, auto-lap 1:00, 5 planned laps; "Sprint 30 s" -> target 0:30, no auto-lap; up to 5 presets on the tab`;
  });
  add(MOD, 'Save a run as a goal template', 'Meh/Ok', ['Customization', 'Data'], 'standalone', () => {
    const run = { total: min(10) + 24000, laps: 5 };
    const template = { name: 'Math drill', target: Math.round(run.total / 1000) * 1000, autoLap: Math.round(run.total / run.laps / 1000) * 1000 };
    must(template.target === 624000 && template.autoLap === 125000);
    return `finished 10:24 with 5 laps -> template {target: 10:24, autoLap: 2:05}; rounding shifts both values, and a one-off run rarely makes a useful goal`;
  });
  add(MOD, 'Readout colour theme (theme / accent / warm)', 'Meh/Ok', ['Look/Feel', 'Customization'], 'standalone', () => {
    const themes = { theme: '#e8ecf1', accent: '#f0b24a', warm: '#ff9b6a' };
    const pick = (name) => themes[name] || themes.theme;
    must(pick('accent') === '#f0b24a' && pick('warm') === '#ff9b6a' && pick('nope') === '#e8ecf1');
    return `3 readout colours: theme #e8ecf1, accent #f0b24a, warm #ff9b6a; unknown -> theme; the UI already has accent and contrast settings, so this is a third colour control`;
  });
  add(MOD, 'Bigger distraction-free stopwatch view', 'Good', ['Look/Feel', 'Accessibility/Ease of use'], 'standalone', () => {
    const view = (big) => (big ? { size: 72, show: ['time', 'start', 'lap'], hide: ['history', 'settings'] } : { size: 44, show: ['time', 'start', 'lap', 'reset'], hide: [] });
    const b = view(true);
    must(b.size === 72 && b.hide.length === 2 && view(false).size === 44);
    return `toggle -> readout 44 px to 72 px, history and settings hidden, Start and Lap kept; one Esc returns to the full tab; good for a second screen`;
  });
  add(MOD, 'Add a note to a lap ("lap 3: felt fast")', 'Meh/Ok', ['Data', 'QOL'], 'standalone', () => {
    const laps = lapTimes([60000, 140000, 230000]).map((l, i) => Object.assign({}, l, { note: i === 2 ? 'felt fast'.slice(0, 40) : '' }));
    must(laps[2].note === 'felt fast' && laps.filter((l) => l.note).length === 1);
    return `lap 3 gets note "felt fast" (cap 40 chars); Copy adds it in brackets; one more tap target per lap row for a rare need`;
  });

  /* ---------- Batch 10 (46-50) ---------- */
  add(MOD, 'Beep at each whole minute', 'Good', ['Notifications'], 'standalone', () => {
    const beeps = (elapsed) => { const out = []; for (let m = 1; m * 60000 <= elapsed; m += 1) out.push(m * 60000); return out; };
    const at310 = beeps(min(3) + 10000);
    must(at310.join(',') === '60000,120000,180000' && beeps(59000).length === 0);
    return `running 3:10 -> beeps at 1:00, 2:00, 3:00 (3 beeps); 0:59 -> none; soft click only, separate from the target alert; off by default`;
  });
  add(MOD, '12 h / 24 h time format for History', 'Meh/Ok', ['Customization', 'Accessibility/Ease of use'], 'standalone', () => {
    const stamp = (d, h12) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    const alt = (d) => `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')} ${d.getHours() < 12 ? 'AM' : 'PM'}`;
    const d = new Date(2026, 11, 21, 14, 5, 0);
    must(stamp(d, false) === '14:05' && alt(d) === '2:05 PM');
    return `history time 14:05 -> "2:05 PM" when the 12 h option is on; the setting already exists for alarms as a separate idea; keeps history in one format`;
  });
  add(MOD, 'Send a run to Notes as a Markdown table', 'Good', ['Integration', 'Data'], 'standalone', () => {
    const laps = lapTimes([60000, 140000, 230000]);
    const md = ['| Lap | Total | Split |', '| --- | --- | --- |'].concat(laps.map((l) => `| ${l.n} | ${fmt(l.total)} | ${fmt(l.time)} |`)).join('\n');
    const lines = md.split('\n');
    must(lines.length === 5 && lines[2] === '| 1 | 01:00.00 | 01:00.00 |' && lines[4] === '| 3 | 03:50.00 | 01:30.00 |');
    return `3 laps -> 5-line Markdown table ("| Lap | Total | Split |" + 3 rows); paste into a note as a new block; Copy CSV already covers spreadsheets`;
  });
  add(MOD, 'Spoken lap time at each Lap press', 'Worse', ['Notifications'], 'standalone', () => {
    const hits = ['app', 'electron'].flatMap((dir) => fs.readdirSync(path.join(root, dir)).filter((f) => f.endsWith('.js')).map((f) => fs.readFileSync(path.join(root, dir, f), 'utf8'))).join('\n').match(/speechSynthesis|text-to-speech|SpeechSynthesisUtterance/gi) || [];
    must(hits.length === 0);
    return `no speech engine in app/ or electron/ (${hits.length} matches); calling "lap 2, one minute twenty" needs a new native dependency or cloud call`;
  });
  add(MOD, 'Keep the stopwatch counting while the app is closed', 'Worse', ['Data', 'Performance'], 'standalone', () => {
    const saved = { elapsed: min(5), running: true, startedAt: now - min(15), closedAt: now };
    const reopened = saved.elapsed; /* elapsed only advances while the app runs */
    const wallClock = now - saved.closedAt + reopened;
    must(reopened === min(5) && wallClock === min(5));
    return `app closed for 10 min at 5:00 -> reopens at 5:00 (not 15:00); storing startedAt would add the closed time (15:00), which is wrong for a stopwatch; needs a background service`;
  });
};
