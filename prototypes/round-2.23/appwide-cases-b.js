'use strict';

/* App-wide prototype ideas, batches 6-10 (rows 26-50). See run-appwide.js. */

module.exports = function cases(env, add) {
  const { fs, path, root, S, T, OH, must, src } = env;

  /* ===================== Batch 6 (26-30) — notifications and global status ===================== */
  add('Click the footer next-event chip to open that module', 'Good', ['Notifications', 'Accessibility/Ease of use'], 'helper', () => {
    const now = new Date(2026, 11, 21, 14, 10).getTime();
    const timers = [{ running: true, endsAt: now + 90000 }];
    const reminders = [{ text: 'Lab report', done: false, due: new Date(now + 600000).toISOString() }];
    const pick = (ts, rs) => {
      const label = OH.nextEventLabel(ts, rs, now);
      if (!label) return { label, target: null };
      const tEnd = Math.min(...ts.filter((t) => t.running && t.endsAt > now).map((t) => t.endsAt));
      const rEnd = Math.min(...rs.filter((r) => !r.done && r.due).map((r) => Date.parse(r.due)).filter((n) => Number.isFinite(n) && n > now));
      return { label, target: tEnd <= rEnd ? 'timer' : 'reminders' };
    };
    const a = pick(timers, reminders);
    const b = pick([], reminders);
    const c = pick([], []);
    must(a.label === '1:30' && a.target === 'timer' && b.label === '10:00' && b.target === 'reminders' && c.label === null && c.target === null, JSON.stringify([a, b, c]));
    return 'timer 1:30 + reminder 10:00 -> chip "Next: 1:30", click opens Timer; reminder only -> "Next: 10:00", click opens Reminders; nothing -> no chip';
  });

  add('Pause all alerts for 15 minutes from the title bar', 'Great', ['Notifications', 'QOL'], 'helper', () => {
    const base = new Date(2026, 11, 21, 14, 10);
    const until = base.getTime() + 15 * 60000;
    const suppressed = (t) => t < until || OH.inQuietHours(new Date(t), '22:00', '07:00');
    const t0 = base.getTime();
    const t10 = base.getTime() + 10 * 60000;
    const t16 = base.getTime() + 16 * 60000;
    const night = new Date(2026, 11, 21, 23, 20).getTime();
    must(suppressed(t0) === true && suppressed(t10) === true && suppressed(t16) === false, 'pause window');
    must(OH.inQuietHours(new Date(night), '22:00', '07:00') === true && suppressed(night) === true, 'quiet hours still hold');
    return 'Pause 15 min at 14:10: muted at 14:10 and 14:20, alerts return at 14:26; at 23:20 quiet hours (22:00-07:00) still apply (true); button shows "Paused until 14:25"';
  });

  add('Tray tooltip shows a live summary', 'Good', ['Notifications', 'Integration'], 'helper', () => {
    const now = new Date(2026, 11, 21, 14, 10).getTime();
    const timers = [{ running: true, endsAt: now + 90000 }, { running: true, endsAt: now + 300000 }];
    const reminders = [
      { text: 'Lab report', done: false, nextDue: new Date(now + 3600000).toISOString() },
      { text: 'Math', done: false, nextDue: new Date(now + 7200000).toISOString() },
    ];
    const build = (ts, rs) => {
      const running = ts.filter((t) => t.running).length;
      const due = OH.dueReminderCount(rs, now);
      const next = OH.nextEventLabel(ts, rs, now);
      const parts = [];
      if (running) parts.push(running + ' timers running');
      if (next) parts.push('next ' + next);
      if (due) parts.push(due + ' reminders today');
      return parts.length ? 'Overlay — ' + parts.join(' · ') : 'Overlay';
    };
    const a = build(timers, reminders);
    const b = build([], []);
    must(a === 'Overlay — 2 timers running · next 1:30 · 2 reminders today' && b === 'Overlay', a);
    return '"' + a + '" (' + a.length + ' chars); idle -> "' + b + '"; uses nextEventLabel + dueReminderCount; Electron side is 1 tray.setToolTip call';
  });

  add('Timer tab badge tooltip lists running timers', 'Good', ['Notifications', 'Accessibility/Ease of use'], 'helper', () => {
    const now = new Date(2026, 11, 21, 14, 10).getTime();
    const mk = (note, ms) => { const t = S.normalizeTimer({ duration: ms, note }); t.running = true; t.endsAt = now + ms; return t; };
    const tip = (list) => {
      const run = list.filter((t) => t.running).sort((a, b) => a.endsAt - b.endsAt);
      if (!run.length) return 'Timer (Alt+1)';
      const shown = run.slice(0, 3).map((t) => (t.note || 'Timer') + ' ' + S.clockLabel(t.endsAt - now));
      return run.length + ' running: ' + shown.join(' · ') + (run.length > 3 ? ' · +' + (run.length - 3) + ' more' : '');
    };
    const two = tip([mk('Pasta', 25 * 60000), mk('Eggs', 5 * 60000)]);
    const four = tip([mk('A', 60000), mk('B', 120000), mk('C', 180000), mk('D', 240000)]);
    const none = tip([]);
    must(two === '2 running: Eggs 05:00 · Pasta 25:00', two);
    must(four === '4 running: A 01:00 · B 02:00 · C 03:00 · +1 more', four);
    must(none === 'Timer (Alt+1)', none);
    return '2 timers -> "' + two + '"; 4 timers -> "' + four + '"; 0 -> "' + none + '"; times use endsAt - now via Shared.clockLabel';
  });

  add('"While you were away" summary after the overlay was hidden', 'Meh/Ok', ['Notifications', 'QOL'], 'standalone', () => {
    const summary = (finishedTimers, dueReminders) => {
      if (!(finishedTimers + dueReminders)) return '';
      const t = finishedTimers + ' ' + (finishedTimers === 1 ? 'timer' : 'timers');
      const r = dueReminders + ' ' + (dueReminders === 1 ? 'reminder was' : 'reminders were');
      return 'While you were away: ' + t + ' finished, ' + r + ' due.';
    };
    const a = summary(2, 1);
    const b = summary(0, 0);
    const c = summary(1, 1);
    must(a === 'While you were away: 2 timers finished, 1 reminder was due.' && b === '' && c === 'While you were away: 1 timer finished, 1 reminder was due.', [a, b, c].join('|'));
    return '2 finished + 1 due -> "' + a + '"; nothing new -> no toast; counts track while hidden; can get noisy with auto-hide on a short delay -> Meh/Ok';
  });

  /* ===================== Batch 7 (31-35) — search everywhere ===================== */
  add('Global search also lists settings pages and commands', 'Great', ['Accessibility/Ease of use', 'Integration'], 'helper', () => {
    const state = { notes: [{ id: 'n1', title: 'Color guide', blocks: [{ id: 'b1', type: 'text', text: 'Use blue for links' }] }], check: { lists: [{ id: 'l1', title: 'Plans', items: [] }] }, noteFolders: [] };
    const paletteItems = [{ id: 'tab:ui', title: 'Settings: UI — colors, theme, accent' }, { id: 'action:quick', title: 'Start quick timer' }, { id: 'tab:notes', title: 'Notes' }];
    const merged = (q) => {
      const found = OH.searchAll(state, q);
      const cmds = OH.paletteSearch(paletteItems, q).map((x) => x.item);
      return { notes: found.notes.length, cmds: cmds.map((c) => c.title), total: found.notes.length + found.checklists.length + found.folders.length + cmds.length };
    };
    const color = merged('color');
    const quick = merged('quick');
    must(color.notes === 1 && color.cmds.length === 1 && /UI/.test(color.cmds[0]) && color.total === 2, JSON.stringify(color));
    must(quick.notes === 0 && quick.cmds.length === 1 && /quick timer/.test(quick.cmds[0]) && quick.total === 1, JSON.stringify(quick));
    return '"color" -> 1 note + "' + color.cmds[0] + '" (' + color.total + ' results); "quick" -> 0 notes + "' + quick.cmds[0] + '" (' + quick.total + '); one Ctrl+Shift+F list instead of two searches';
  });

  add('Typo-tolerant fuzzy search in the global search modal', 'Good', ['Accessibility/Ease of use'], 'helper', () => {
    const titles = ['Boss Guide', 'Wave 12 plan', 'Unfiled idea', 'Ice vs fire'];
    const hit = (q) => {
      const s = q.toLowerCase();
      const out = [];
      titles.forEach((t) => {
        const lower = t.toLowerCase();
        const pos = OH.fuzzyPositions(s, lower);
        if (lower.includes(s) || pos) out.push({ t, fuzzy: !lower.includes(s), pos: pos ? pos.length : 0 });
      });
      return out;
    };
    const a = hit('bos gide');
    const b = hit('wav12');
    const c = hit('zzz');
    must(a.length === 1 && a[0].t === 'Boss Guide' && a[0].fuzzy === true && a[0].pos === 7, JSON.stringify(a));
    must(b.length === 1 && b[0].t === 'Wave 12 plan' && c.length === 0, JSON.stringify([b, c]));
    return '"bos gide" -> fuzzy hit "Boss Guide" (' + a[0].pos + ' letters matched); "wav12" -> "Wave 12 plan"; "zzz" -> 0; substring hits stay ahead of fuzzy hits';
  });

  add('Scope chips (Notes / Checklists / Folders / Settings) in global search', 'Good', ['Accessibility/Ease of use', 'Look/Feel'], 'helper', () => {
    const state = { notes: [{ id: 'n1', title: 'Plan draft', blocks: [] }, { id: 'n2', title: 'Other', blocks: [] }], check: { lists: [{ id: 'l1', title: 'Plan list', items: [] }] }, noteFolders: [{ id: 'f1', name: 'Plan folder' }] };
    const found = OH.searchAll(state, 'plan');
    const counts = { All: found.notes.length + found.checklists.length + found.folders.length, Notes: found.notes.length, Checklists: found.checklists.length, Folders: found.folders.length, Settings: 0 };
    const view = (scope) => (scope === 'All' ? counts.All : counts[scope]);
    must(counts.All === 3 && counts.Notes === 1 && counts.Checklists === 1 && counts.Folders === 1 && view('Notes') === 1 && view('Settings') === 0, JSON.stringify(counts));
    return '"plan" -> All 3 · Notes 1 · Checklists 1 · Folders 1 · Settings 0; Notes chip -> 1 row; keyword suggestions "Settings" shown with 0; chips carry counts';
  });

  add('Palette query history (last 5 searches)', 'Meh/Ok', ['QOL', 'Accessibility/Ease of use'], 'standalone', () => {
    let hist = [];
    const record = (q) => {
      const s = String(q || '').trim();
      if (!s) return;
      hist = [s].concat(hist.filter((x) => x !== s)).slice(0, 5);
    };
    ['cal', 'calc', 'tim', 'cal'].forEach(record);
    const first = hist.slice();
    ['a', 'b', 'c', 'd', 'e'].forEach(record);
    must(first.join() === 'cal,tim,calc' && hist.length === 5 && hist[0] === 'e', JSON.stringify([first, hist]));
    return '"cal","calc","tim","cal" -> [' + first.join(', ') + '] (deduped, newest first); 6+ searches -> ' + hist.length + ' kept; shows under recent commands when the box is empty; overlaps existing recents';
  });

  add('Palette keyword jump to a settings row', 'Good', ['Onboarding', 'Accessibility/Ease of use'], 'standalone', () => {
    const index = [
      { words: ['quiet', 'quiet hours', 'dnd'], panel: 'alerts', row: 'quietHours' },
      { words: ['opacity', 'transparency', 'fade'], panel: 'ui', row: 'opacity' },
      { words: ['accent', 'colour', 'color', 'theme'], panel: 'ui', row: 'accent' },
      { words: ['reset', 'defaults'], panel: 'ui', row: 'uiSectionReset' },
    ];
    const jump = (q) => {
      const s = String(q || '').trim().toLowerCase();
      const hit = index.find((e) => e.words.some((w) => w === s || w.startsWith(s)));
      return hit ? hit.panel + ':' + hit.row : null;
    };
    must(jump('quiet') === 'alerts:quietHours' && jump('transparency') === 'ui:opacity' && jump('zzz') === null, [jump('quiet'), jump('transparency'), jump('zzz')].join('|'));
    const quietOn = OH.inQuietHours(new Date(2026, 11, 21, 23, 0), '22:00', '07:00');
    must(quietOn === true, 'quiet hours');
    return '"quiet" -> Settings: Alerts > Quiet hours (quiet on at 23:00: ' + quietOn + '); "transparency" -> UI > Background opacity; "zzz" -> no jump; ' + index.length + ' keywords mapped in the model';
  });

  /* ===================== Batch 8 (36-40) — cross-module actions ===================== */
  add('Start a timer from any checklist item', 'Great', ['Integration', 'QOL'], 'helper', () => {
    const check = T.blankCheck();
    if (!check.lists.length) T.checkAction(check, { action: 'new-simple' });
    T.checkAction(check, { action: 'add-item', text: 'Read chapter 3 on cellular respiration and write a one-page summary of every diagram' });
    const item = check.lists[0].items[0];
    const fromItem = (text, minutes) => S.normalizeTimer({ duration: minutes * 60000, note: String(text || '').slice(0, 80) });
    const timer = fromItem(item.text, 25);
    must(item.text.length > 80 && timer.duration === 1500000 && timer.note.length === 80 && timer.note.startsWith('Read chapter 3'), item.text.length + ' ' + timer.note.length);
    return 'item "' + item.text.slice(0, 26) + '…" (' + item.text.length + ' chars) -> 25:00 timer, note capped at ' + timer.note.length + ' chars; urgency and sound stay blank';
  });

  add('Send a finished timer\'s note to Notes as a new note', 'Good', ['Integration', 'QOL'], 'helper', () => {
    const timer = S.normalizeTimer({ duration: 25 * 60000, note: 'Revise chapter 3: cells' });
    const title = timer.note.slice(0, 80);
    const note = S.normalizeNote({ title, blocks: [{ id: 'b1', type: 'text', text: 'Timer ran for ' + S.clockLabel(timer.duration) + '.' }] });
    must(note.title === 'Revise chapter 3: cells' && note.blocks.length === 1 && S.clockLabel(timer.duration) === '25:00', JSON.stringify(note.title));
    return 'timer note "' + timer.note + '" -> new note "' + note.title + '" with 1 block ("Timer ran for 25:00."); empty timer note -> button hidden; a finished timer note is not saved to Notes today';
  });

  add('Send a calc result into a note', 'Good', ['Integration', 'QOL'], 'helper', () => {
    const expr = '(12+8)*3';
    const val = T.evalExpr(expr);
    const line = expr + ' = ' + T.fmtNum(val);
    const before = 'Budget Base cost';
    const after = before + ' ' + line;
    const wordsBefore = S.wordCount(before);
    const wordsAfter = S.wordCount(after);
    must(val === 60 && line === '(12+8)*3 = 60' && wordsBefore === 3 && wordsAfter === 6, val + ' ' + line + ' ' + wordsBefore + ' ' + wordsAfter);
    return '"' + expr + '" -> ' + val + '; line "' + line + '" appended to the open "Budget" note: ' + wordsBefore + ' -> ' + wordsAfter + ' words; fmtNum keeps whole numbers clean; no clipboard use';
  });

  add('Unified quick-add: "t ", "r ", "l ", "n " prefixes in one box', 'Great', ['Integration', 'QOL'], 'helper', () => {
    const now = new Date(2026, 11, 21, 14, 10);
    const route = (text) => {
      const s = String(text || '').trim();
      const m = /^([trl])\s+(.+)$/i.exec(s);
      if (m) {
        const kind = m[1].toLowerCase();
        const body = m[2].trim();
        if (kind === 't') {
          const mm = /^(\d{1,4})(?:\s+(.*))?$/.exec(body);
          if (!mm) return { error: 't needs minutes' };
          return { kind: 'timer', timer: S.normalizeTimer({ duration: Number(mm[1]) * 60000, note: (mm[2] || '').slice(0, 80) }) };
        }
        if (kind === 'r') {
          const due = /@(today|tomorrow|\+\d{1,4}d)\b/i.exec(body);
          const date = due ? OH.resolveDateTokens(due[0], now) : null;
          return { kind: 'reminder', date, reminder: S.normalizeReminder({ text: body, due: date ? date + 'T09:00:00' : '' }) };
        }
        return { kind: 'check', text: body.slice(0, 120) };
      }
      const note = OH.parseQuickCapture(s.replace(/^n\s+/i, 'note: '));
      if (note) return { kind: 'note', text: note.text };
      try { const value = T.evalExpr(s); return value == null ? null : { kind: 'calc', value }; } catch (err) { return null; }
    };
    const timer = route('t 10 pasta');
    const reminder = route('r Call Sam @tomorrow');
    const list = route('l milk');
    const note = route('n buy milk');
    const calc = route('12*3');
    const none = route('hello');
    must(timer.kind === 'timer' && timer.timer.duration === 600000 && timer.timer.note === 'pasta', JSON.stringify(timer));
    must(reminder.kind === 'reminder' && reminder.date === '2026-12-22' && reminder.reminder.text === 'Call Sam @tomorrow', JSON.stringify(reminder));
    must(list.kind === 'check' && list.text === 'milk' && note.kind === 'note' && note.text === 'buy milk' && calc.kind === 'calc' && calc.value === 36 && none === null, JSON.stringify([list, note, calc, none]));
    return '"t 10 pasta" -> 10:00 timer; "r Call Sam @tomorrow" -> reminder due ' + reminder.date + '; "l milk" -> list item; "n buy milk" -> note; "12*3" -> calc 36; plain words -> no match';
  });

  add('Global undo stack for the last 10 actions', 'Good', ['QOL', 'Data'], 'standalone', () => {
    const cap = 10;
    const stack = [];
    const perform = (label) => { stack.push(label); while (stack.length > cap) stack.shift(); };
    const undo = () => stack.pop() || null;
    perform('timer start'); perform('note edit'); perform('list tick');
    const u1 = undo();
    const u2 = undo();
    for (let i = 1; i <= 12; i += 1) perform('change ' + i);
    must(u1 === 'list tick' && u2 === 'note edit' && stack.length === 10 && stack[0] === 'change 3' && stack[9] === 'change 12', JSON.stringify([u1, u2, stack.length, stack[0], stack[9]]));
    return 'actions: timer start, note edit, list tick -> Ctrl+Z undoes "' + u1 + '", then "' + u2 + '"; 12 more actions cap the stack at ' + stack.length + ' (oldest kept: "' + stack[0] + '"); a new action clears redo';
  });

  /* ===================== Batch 9 (41-45) — security, performance and resilience ===================== */
  add('Reject unsafe backup file names before restore or delete', 'Great', ['Security', 'Data'], 'standalone', () => {
    const safe = (name) => typeof name === 'string' && /^[A-Za-z0-9][A-Za-z0-9._-]{0,80}\.json$/.test(name) && !name.includes('..') && !/[\\/]/.test(name);
    const cases = [
      ['manual-1.json', true], ['auto-2026-12-21.json', true], ['../evil.json', false],
      ['..\\evil.json', false], ['C:/temp/x.json', false], ['a/b.json', false], ['.json', false],
    ];
    const bad = cases.filter((c) => safe(c[0]) !== c[1]);
    must(bad.length === 0, JSON.stringify(bad));
    return 'accepted: manual-1.json, auto-2026-12-21.json; rejected: ../evil.json, ..\\evil.json, C:/temp/x.json, a/b.json, .json; ' + cases.length + ' cases, guard runs before restore/delete';
  });

  add('Error-toast dedupe (same message once per 5 s)', 'Good', ['QOL', 'Performance'], 'helper', () => {
    const gate = OH.createAlertDedupe(5000);
    const a = gate.shouldShow({ kind: 'toast', msg: 'Could not save.' }, 1000);
    const b = gate.shouldShow({ kind: 'toast', msg: 'Could not save.' }, 2000);
    const c = gate.shouldShow({ kind: 'toast', msg: 'Could not save.' }, 6500);
    const d = gate.shouldShow({ kind: 'toast', msg: 'Could not open file.' }, 2100);
    must(a === true && b === false && c === true && d === true, JSON.stringify([a, b, c, d]));
    return 'same error at 1.0 s -> show, 2.0 s -> dropped, 6.5 s -> show again; different error at 2.1 s -> show; reuses createAlertDedupe(5000) from alerts';
  });

  add('Deferred tab rendering (paint a tab on first open)', 'Good', ['Performance'], 'standalone', () => {
    const app = src('app/app.js');
    const a = app.indexOf('  initWindow();');
    const b = app.indexOf('  spawnDetachedModules();', a);
    const lines = app.slice(a, b).split('\n').filter((l) => /^  [A-Za-z][A-Za-z0-9_.]*\(/.test(l)).map((l) => l.trim());
    const renders = lines.filter((l) => /^(render|draw)/.test(l));
    const inits = lines.filter((l) => /^init/.test(l));
    const lazy = renders.filter((n) => ['renderUrgencySelects();', 'renderTimers();'].includes(n));
    const deferred = renders.length - lazy.length;
    must(renders.length === 16 && lazy.length === 2 && deferred === 14 && inits.length === 6, [renders.length, lazy.length, deferred, inits.length].join('/'));
    return 'init calls ' + renders.length + ' render/draw functions + ' + inits.length + ' init functions at startup; lazy tabs paint only Timer\'s ' + lazy.length + ' and defer ' + deferred + ' views (Notes, Stats, Calc, Checklist…) to first open';
  });

  add('PIN lock after 10 idle minutes', 'Worse', ['Security', 'Accessibility/Ease of use'], 'standalone', () => {
    let tries = 3;
    let lockedUntil = 0;
    const pin = '4821';
    const submit = (value, now) => {
      if (now < lockedUntil) return 'locked';
      if (value === pin) { tries = 3; return 'open'; }
      tries -= 1;
      if (tries <= 0) { lockedUntil = now + 60000; tries = 3; return 'locked 60 s'; }
      return 'wrong, ' + tries + ' left';
    };
    const a = submit('0000', 0);
    const b = submit('1234', 1);
    const c = submit('9999', 2);
    const d = submit('4821', 3);
    const e = submit('4821', 61000);
    must(a === 'wrong, 2 left' && b === 'wrong, 1 left' && c === 'locked 60 s' && d === 'locked' && e === 'open', JSON.stringify([a, b, c, d, e]));
    return '3 wrong tries -> 60 s lockout, then the correct PIN opens; no recovery path (state stays readable on disk), so a forgotten PIN locks the user out -> OS lock is safer; reject';
  });

  add('Anonymous usage telemetry with an opt-out', 'Worse', ['Data', 'Security', 'Performance'], 'standalone', () => {
    const events = ['app_start', 'tab_open', 'timer_start', 'timer_done', 'note_new', 'palette_open', 'search', 'alert_fired', 'settings_change', 'update_check', 'error', 'backup_done'];
    const queue = [];
    const track = (name) => { queue.push({ name, at: 1000 + queue.length }); return queue.length; };
    events.forEach(track);
    const body = JSON.stringify({ v: 1, events: queue });
    must(events.length === 12 && queue.length === 12 && body.length > 200, String(body.length));
    return '12 event types -> ' + queue.length + ' events queued (' + body.length + ' bytes); sending needs an endpoint, privacy text and an opt-out, adds offline failure paths, and breaks README "no telemetry" -> reject';
  });

  /* ===================== Batch 10 (46-50) — look, feel and accessibility ===================== */
  add('Compact density mode toggle', 'Good', ['Look/Feel', 'Customization'], 'standalone', () => {
    const base = 111;
    const rows = [1, 0.9, 0.8].map((d) => Math.round(base * d));
    const gain = Math.round(700 / rows[1]) - Math.round(700 / rows[0]);
    must(rows.join() === '111,100,89' && gain === 1, rows.join() + ' ' + gain);
    return 'timer row ' + rows[0] + ' px at 1.0 -> ' + rows[1] + ' px at 0.9 -> ' + rows[2] + ' px at 0.8; about ' + gain + ' extra row on a 700 px list; 2 padding/gap vars, no layout logic; 10 tabs keep their structure';
  });

  add('"Terminal" monospace font option for the whole shell', 'Good', ['Look/Feel', 'Customization'], 'standalone', () => {
    const sans = 'system-ui, "Segoe UI", sans-serif';
    const mono = 'ui-monospace, "Cascadia Mono", "SF Mono", Menlo, Consolas, monospace';
    const apply = (on) => ({ cls: on ? 'ov-mono' : '', body: on ? mono : sans });
    const off = apply(false);
    const on = apply(true);
    const width = (s, size) => s.length * size;
    must(off.body === sans && on.body === mono && on.cls === 'ov-mono' && width('Fullscreen', 8.4) > width('Fullscreen', 7.6), JSON.stringify([off, on]));
    return 'html.ov-mono switches the body stack to Cascadia Mono/Consolas; "Fullscreen" label ~' + Math.round(width('Fullscreen', 7.6)) + ' -> ' + Math.round(width('Fullscreen', 8.4)) + ' px; notes and inputs already use the mono var, so the change is 1 CSS rule + 1 setting';
  });

  add('Icons on the 10 tool tabs', 'Good', ['Look/Feel', 'Accessibility/Ease of use'], 'helper', () => {
    const core = src('app/app-core.js');
    const tabs = core.match(/const TOOL_TABS = \[([^\]]+)\]/)[1].match(/'([a-z]+)'/g).map((s) => s.slice(1, -1));
    const existing = { check: 'checklist', savedcheck: 'tree' };
    const icons = { timer: 'timer', alarm: 'alarm', stopwatch: 'stopwatch', reminders: 'reminder', calc: 'calc', check: 'checklist', savedcheck: 'tree', notes: 'note', study: 'study', stats: 'stats' };
    const svg = OH.iconHtml('checklist', true);
    const emoji = OH.iconHtml('checklist', false);
    must(tabs.length === 10 && tabs.every((t) => icons[t]) && Object.keys(existing).length === 2 && svg.includes('<svg class="ov-ico"') && emoji === '☑', svg.slice(0, 40));
    return '10 tab icons mapped; 2 already drawn (checklist, tree via iconHtml -> SVG), 8 new line icons needed; drawn off -> emoji (' + emoji + '); adds ~18 px per tab, so 10 tabs risk a second row at 660 px';
  });

  add('Larger focus ring option (2 px -> 3 px) with contrast check', 'Good', ['Accessibility/Ease of use', 'Customization'], 'helper', () => {
    const bg = '#0b0c0e';
    const weak = OH.contrastRatio('#5c5c5c', bg);
    const strong = OH.contrastRatio('#e8ecf1', bg);
    const accent = OH.contrastRatio('#7fdfae', bg);
    must(weak < 3 && strong >= 3 && accent >= 3, JSON.stringify({ weak, strong, accent }));
    const pick = (hex) => (OH.contrastRatio(hex, bg) >= 3 ? hex : '#e8ecf1');
    const ring = { width: 3, offset: 1, color: pick('#5c5c5c') };
    must(ring.width === 3 && ring.offset === 1 && ring.color === '#e8ecf1', JSON.stringify(ring));
    return 'ring 2 -> 3 px + 1 px offset; contrast on ' + bg + ': accent ' + accent.toFixed(1) + ':1 and #e8ecf1 ' + strong.toFixed(1) + ':1 pass 3:1; weak #5c5c5c ' + weak.toFixed(1) + ':1 is bumped to ' + ring.color;
  });

  add('"Skip to panel" link and a polite live-region tab announcement', 'Good', ['Accessibility/Ease of use', 'Onboarding'], 'standalone', () => {
    const focusOrder = ['#ovSkip', 'help button', 'settings gear', 'tabs', 'panel controls'];
    const pressTab = () => focusOrder[0];
    const pressEnter = (tab) => '#panel-' + tab;
    const announce = (tab, running) => {
      const names = { timer: 'Timer', notes: 'Notes', stats: 'Stats' };
      const label = names[tab] || tab;
      if (!running) return label + ' tab';
      return label + ' tab, ' + running + ' ' + (running === 1 ? 'timer' : 'timers') + ' running';
    };
    must(pressTab() === '#ovSkip' && pressEnter('timer') === '#panel-timer', 'skip link');
    must(announce('timer', 2) === 'Timer tab, 2 timers running' && announce('stats', 0) === 'Stats tab', [announce('timer', 2), announce('stats', 0)].join('|'));
    return 'first Tab -> "Skip to panel" link, Enter jumps to #panel-timer; polite live region says "' + announce('timer', 2) + '" and "' + announce('stats', 0) + '"; 1 hidden link + 1 aria-live node, no visual change';
  });
};
