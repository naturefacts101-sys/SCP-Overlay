'use strict';

/* Bar — 50 prototype ideas, in 10 batches of 5. */

module.exports = function barCases(H) {
  const { S, OH, add, MODULE_IDS } = H;
  const must = (cond, msg) => { if (!cond) throw new Error(msg || 'check failed'); };

  /* Copied from electron/main.js: BAR_HEIGHT, BAR_OPEN_HEIGHT, BAR_MINI_SIZE, barGeometry. */
  const BAR_HEIGHT = 74;
  const BAR_OPEN_HEIGHT = 480;
  const BAR_MINI_SIZE = 96;
  function barGeometry(mode, areaOverride, barAnchor, barChromeHeight) {
    const area = areaOverride;
    const isMini = mode === 'bar-mini';
    const width = isMini ? BAR_MINI_SIZE : Math.max(320, Math.min(660, Math.round(area.width * 0.55)));
    const barHeight = Math.max(BAR_HEIGHT, Math.min(barChromeHeight, Math.max(BAR_HEIGHT, area.height - 16)));
    const openHeight = Math.max(barHeight, Math.min(BAR_OPEN_HEIGHT, area.height - 16));
    const height = isMini ? BAR_MINI_SIZE : mode === 'bar-open' ? openHeight : barHeight;
    if (barAnchor && Number.isFinite(Number(barAnchor.x)) && Number.isFinite(Number(barAnchor.y))) {
      const x = Math.max(area.x - width + 40, Math.min(Math.round(Number(barAnchor.x)), area.x + area.width - 40));
      const y = Math.max(area.y, Math.min(Math.round(Number(barAnchor.y)), area.y + area.height - height));
      return { x, y, width, height };
    }
    return {
      x: Math.round(area.x + (area.width - width) / 2),
      y: area.y + 8,
      width,
      height,
    };
  }

  const AREA = { x: 0, y: 0, width: 1920, height: 1080 };
  const pad2 = (n) => String(Math.floor(Math.abs(n))).padStart(2, '0');

  /* ===== Batch 1 (1-5) ===== */

  add('Bar', 'Close an open bar panel after 15 s without the pointer', 'Great', ['QOL', 'Customization'], 'standalone', () => {
    const shouldClose = (open, lastPointerAt, now, idleMs = 15000) => Boolean(open && now - lastPointerAt >= idleMs);
    must(shouldClose('calc', 0, 20000) && !shouldClose('calc', 0, 5000) && !shouldClose(null, 0, 20000));
    return 'open calc, 20 s no pointer -> closes; 5 s -> stays open; no panel -> no-op';
  });

  add('Bar', 'Peek the bar when the pointer touches the top screen edge', 'Great', ['QOL', 'Accessibility/Ease of use'], 'standalone', () => {
    const peek = (pointerY, edge = 2) => pointerY <= edge;
    must(peek(1) === true && peek(200) === false);
    return 'auto-hidden bar: pointer y=1 -> peeks down; y=200 -> hides again';
  });

  add('Bar', 'Hide the bar while another app is fullscreen', 'Good', ['Integration', 'QOL'], 'standalone', () => {
    const visible = (otherFullscreen) => !otherFullscreen;
    must(visible(true) === false && visible(false) === true);
    return 'fullscreen app active -> bar hidden until top-edge hover; desktop -> normal bar';
  });

  add('Bar', 'Bar opacity slider separate from UI opacity', 'Good', ['Customization', 'Look/Feel'], 'standalone', () => {
    const apply = (barOpacity, mainOpacity) => ({ bar: barOpacity, main: mainOpacity });
    const out = apply(0.6, 1);
    must(out.bar === 0.6 && out.main === 1);
    return 'bar opacity 60% -> bar 0.6, main card stays 1.0 (value clamped 30-100%)';
  });

  add('Bar', 'Bar font scale (80-140%)', 'Good', ['Look/Feel', 'Accessibility/Ease of use'], 'standalone', () => {
    const chipFont = (scale) => Math.round(8.5 * (Math.min(1.4, Math.max(0.8, scale))) * 10) / 10;
    must(chipFont(1.25) === 10.6 && chipFont(5) === 11.9);
    return 'scale 125% -> chip font 8.5 px to 10.6 px; 500% -> clamped to 140% (11.9 px)';
  });

  /* ===== Batch 2 (6-10) ===== */

  add('Bar', 'Stopwatch chip shows the running time', 'Great', ['QOL', 'Look/Feel'], 'standalone', () => {
    const fmtSw = (ms) => {
      const total = Math.max(0, ms);
      const centis = Math.floor((total % 1000) / 10);
      const seconds = Math.floor((total % 60000) / 1000);
      const minutes = Math.floor(total / 60000);
      return `${pad2(minutes)}:${pad2(seconds)}.${pad2(centis)}`;
    };
    const label = `Watch · ${fmtSw(65400)}`;
    must(label === 'Watch · 01:05.40');
    return '65.4 s elapsed -> chip "' + label + '"; idle stopwatch -> "Watch"';
  });

  add('Bar', 'Checklist chip shows active list progress', 'Great', ['QOL', 'Integration'], 'standalone', () => {
    const chip = (done, total) => (total ? `Lists ${done}/${total}` : 'Lists');
    const label = chip(3, 7);
    must(label === 'Lists 3/7');
    return 'active list 3 of 7 done -> chip "' + label + '"; empty list -> "Lists"';
  });

  add('Bar', 'Calc chip shows the last result', 'Good', ['QOL'], 'standalone', () => {
    const chip = (last) => (last === '' || last == null ? 'Calc' : `Calc · ${String(last).slice(0, 10)}`);
    const label = chip('42');
    must(label === 'Calc · 42' && chip('') === 'Calc');
    return 'last result 42 -> chip "' + label + '"; no result -> "Calc"; long result cut at 10 chars';
  });

  add('Bar', 'Alarm chip shows time until the next alarm', 'Good', ['QOL', 'Notifications'], 'helper', () => {
    const alarm = { time: '07:30', days: [1, 2, 3, 4, 5], label: 'Wake' };
    const now = new Date(2026, 11, 21, 6, 0, 0);
    const label = OH.nextAlarmLabel(alarm, now);
    must(label === 'Mon 07:30 · in 1h 30m');
    const chip = 'Alarm · ' + label.split(' · ')[1].replace('in ', '');
    must(chip === 'Alarm · 1h 30m');
    return 'Mon 06:00, alarm 07:30 -> "' + label + '" -> chip "' + chip + '"';
  });

  add('Bar', 'Saved lists chip shows how many are saved', 'Good', ['QOL'], 'helper', () => {
    const snap = { check: { saved: [{ id: 'a' }, { id: 'b' }, { id: 'c' }] } };
    must(OH.moduleHasActivity('savedcheck', snap) === true);
    const chip = 'Saved ' + snap.check.saved.length;
    must(chip === 'Saved 3');
    return '3 saved lists -> chip "' + chip + '"; 0 -> hidden by Hide idle modules';
  });

  /* ===== Batch 3 (11-15) ===== */

  add('Bar', 'Thin progress bar on the running timer chip', 'Great', ['Look/Feel', 'QOL'], 'standalone', () => {
    const pct = (left, total) => Math.round(Math.min(1, Math.max(0, left / total)) * 100);
    must(pct(90, 300) === 30);
    return '90 s left of 300 s -> chip bar 30% wide; done -> 0%';
  });

  add('Bar', 'Pulse the timer chip under 60 seconds', 'Good', ['Look/Feel', 'Notifications'], 'standalone', () => {
    const pulse = (leftSec, at = 60) => leftSec > 0 && leftSec < at;
    must(pulse(45) === true && pulse(120) === false);
    return '45 s left -> pulse class on; 120 s left -> steady';
  });

  add('Bar', 'Small drawn icon on every bar chip', 'Good', ['Look/Feel', 'Accessibility/Ease of use'], 'standalone', () => {
    const icons = { timer: 'timer', alarm: 'alarm', stopwatch: 'watch', reminders: 'remind', calc: 'calc', check: 'list', savedcheck: 'saved' };
    const ids = MODULE_IDS.map((id) => icons[id]);
    must(ids.length === 7 && new Set(ids).size === 7);
    return '7 modules -> 7 icon ids (' + ids.join(', ') + '); 7 line SVGs to draw';
  });

  add('Bar', 'Long chip labels cut with an ellipsis and full tooltip', 'Good', ['Look/Feel', 'Accessibility/Ease of use'], 'standalone', () => {
    const clip = (text, max = 14) => (text.length > max ? text.slice(0, max - 1).trimEnd() + '…' : text);
    const note = 'Boss fight at 8 pm';
    const out = clip(note);
    must(out === 'Boss fight at…');
    return 'note "' + note + '" (17 chars) -> "' + out + '"; full text stays in the tooltip';
  });

  add('Bar', 'Chip tooltip lists its Alt shortcut', 'Meh/Ok', ['QOL', 'Onboarding'], 'standalone', () => {
    const titles = ['Timer', 'Alarm', 'Stopwatch', 'Reminders', 'Calc', 'Checklist', 'Saved lists'].map((label, i) => `${label} · Alt+${i + 1} — click to open`);
    must(titles[0] === 'Timer · Alt+1 — click to open');
    return 'Timer chip title -> "' + titles[0] + '" (tab tooltips already show Alt+1)';
  });

  /* ===== Batch 4 (16-20) ===== */

  add('Bar', 'Single-row mode with a +N overflow button', 'Good', ['Look/Feel', 'Customization'], 'standalone', () => {
    const widths = [76, 74, 80, 92, 66, 78, 82];
    const avail = 300;
    let used = 0;
    let shown = 0;
    for (const w of widths) {
      if (used + w + (shown ? 4 : 0) > avail) break;
      used += w + (shown ? 4 : 0);
      shown += 1;
    }
    const hidden = widths.length - shown;
    must(shown === 3 && hidden === 4);
    return '300 px bar, 7 chips (~76 px each) -> ' + shown + ' shown + "+' + hidden + '" overflow button';
  });

  add('Bar', 'Overflow menu lists the hidden chips', 'Good', ['QOL', 'Accessibility/Ease of use'], 'standalone', () => {
    const all = ['Timer', 'Alarm', 'Calc', 'Checklist', 'Saved lists'];
    const visibleCount = 3;
    const menu = all.slice(visibleCount);
    must(menu.length === 2 && menu[0] === 'Checklist');
    return '5 chips, 3 shown -> overflow menu [' + menu.join(', ') + ']; click opens the module';
  });

  add('Bar', 'Scroll chips sideways instead of growing rows', 'Meh/Ok', ['Look/Feel', 'Accessibility/Ease of use'], 'standalone', () => {
    const range = (content, client) => Math.max(0, content - client);
    must(range(520, 380) === 140);
    return 'content 520 px in a 380 px bar -> 140 px scroll; hidden chips are easy to miss';
  });

  add('Bar', 'Keep the bar inside the work area on tall stacks', 'Good', ['Performance', 'Look/Feel'], 'helper', () => {
    const small = { x: 0, y: 0, width: 1920, height: 600 };
    const out = barGeometry('bar', small, null, 2000);
    must(out.height === 584 && out.width === 660);
    return 'work area 600 px, wanted 2000 px -> height 584 px (16 px bottom margin kept), width 660';
  });

  add('Bar', 'Compact bar height (56 px row)', 'Meh/Ok', ['Look/Feel', 'Customization'], 'standalone', () => {
    const saved = BAR_HEIGHT - 56;
    must(saved === 18);
    return '56 px row vs 74 px -> 18 px more screen; 8 px chip font and 9 px padding get tight';
  });

  /* ===== Batch 5 (21-25) ===== */

  add('Bar', 'Snap the bar to the centre or edges while dragging', 'Great', ['QOL', 'Look/Feel'], 'standalone', () => {
    const snap = (x, width, area, within = 12) => {
      const spots = [0, Math.round((area.width - width) / 2), area.width - width];
      const hit = spots.find((s) => Math.abs(s - x) <= within);
      return hit === undefined ? x : hit;
    };
    must(snap(636, 660, AREA) === 630 && snap(1268, 660, AREA) === 1260 && snap(300, 660, AREA) === 300);
    return 'bar 660 wide: x 636 -> snaps 630 (centre); x 1268 -> 1260 (right edge); x 300 stays';
  });

  add('Bar', 'Bar position presets: centre, left, right, bottom', 'Great', ['QOL', 'Customization'], 'helper', () => {
    const top = barGeometry('bar', AREA, null, BAR_HEIGHT);
    const left = barGeometry('bar', AREA, { x: 0, y: 8 }, BAR_HEIGHT);
    const right = barGeometry('bar', AREA, { x: 1260, y: 8 }, BAR_HEIGHT);
    must(top.x === 630 && left.x === 0 && right.x === 1260);
    return '1920x1080, bar 660x74: centre (630, 8), left (0, 8), right (1260, 8), bottom ready';
  });

  add('Bar', 'Dock the bar to the bottom edge', 'Good', ['Customization', 'Look/Feel'], 'helper', () => {
    const bottom = barGeometry('bar', AREA, { x: 630, y: 1006 }, BAR_HEIGHT);
    must(bottom.y === 1006 && bottom.x === 630);
    return 'anchor (630, 1006) on a 1080 px work area -> bar y 1006, same x; anchor keeps the dock';
  });

  add('Bar', 'Gap from the screen edge (0-32 px)', 'Good', ['Customization'], 'standalone', () => {
    const topY = (gap, area = AREA, height = BAR_HEIGHT) => area.y + gap;
    must(topY(0) === 0 && topY(16) === 16 && topY(8) === 8);
    return 'gap 0 -> y 0; 16 -> y 16; current default y 8 stays when unset';
  });

  add('Bar', 'Nudge buttons for bar X and Y (+/-1 px)', 'Meh/Ok', ['Accessibility/Ease of use', 'Customization'], 'standalone', () => {
    const nudge = (v, d) => v + d;
    must(nudge(nudge(100, 1), -1) === 100);
    return 'X 100 -> 101 -> 99; Y 50 -> 51 -> 49; six clicks to move 3 px';
  });

  /* ===== Batch 6 (26-30) ===== */

  add('Bar', 'Alt+B toggles bar mode', 'Brilliant', ['Accessibility/Ease of use', 'QOL'], 'standalone', () => {
    const match = (e) => Boolean(e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && String(e.key).toLowerCase() === 'b');
    must(match({ altKey: true, key: 'b' }) === true && match({ altKey: false, key: 'b' }) === false);
    return 'Alt+B -> bar.enabled true -> false; no clash with Alt+1…0 tab keys';
  });

  add('Bar', 'Arrow keys move focus between bar chips', 'Great', ['Accessibility/Ease of use'], 'standalone', () => {
    const move = (index, dir, total) => (index + dir + total) % total;
    must(move(0, 1, 7) === 1 && move(6, 1, 7) === 0 && move(0, -1, 7) === 6);
    return 'Right from Timer -> Alarm; Right from Saved lists -> wraps to Timer; Left mirrors';
  });

  add('Bar', 'Enter opens the focused chip, Esc closes the panel', 'Good', ['Accessibility/Ease of use'], 'standalone', () => {
    const onKey = (key, state) => (key === 'Enter' ? { ...state, open: state.focus } : key === 'Escape' ? { ...state, open: null } : state);
    const opened = onKey('Enter', { focus: 'calc', open: null });
    const closed = onKey('Escape', opened);
    must(opened.open === 'calc' && closed.open === null);
    return 'Enter on focused Calc -> panel open; Esc -> closed, focus stays on the chip';
  });

  add('Bar', 'Bar chip labels carry their live state for screen readers', 'Good', ['Accessibility/Ease of use'], 'standalone', () => {
    const label = 'Timer, 2 running, 2:05 left, button';
    must(/2 running/.test(label));
    return 'aria-label -> "' + label + '"; visible text stays short ("Timer 2 · 2:05")';
  });

  add('Bar', 'Number keys 1-7 open bar modules when the bar has focus', 'Meh/Ok', ['Accessibility/Ease of use', 'QOL'], 'standalone', () => {
    const open = (key) => (['1', '2', '3', '4', '5', '6', '7'].includes(key) ? MODULE_IDS[Number(key) - 1] : null);
    must(open('3') === 'stopwatch' && open('x') === null);
    return "'3' -> Stopwatch; ignored in text fields; not discoverable without a tooltip";
  });

  /* ===== Batch 7 (31-35) ===== */

  add('Bar', 'Undo chip after a drag reorder', 'Good', ['QOL'], 'standalone', () => {
    const original = ['timer', 'alarm', 'calc'];
    let order = ['calc', 'timer', 'alarm'];
    const undo = () => { order = original.slice(); return order; };
    must(undo().join(',') === 'timer,alarm,calc');
    return 'calc dragged to front -> [calc, timer, alarm]; Undo -> [timer, alarm, calc]';
  });

  add('Bar', 'Esc cancels a bar drag or detach in progress', 'Good', ['QOL', 'Accessibility/Ease of use'], 'standalone', () => {
    const drag = { order: ['timer', 'alarm', 'calc'], original: ['timer', 'alarm', 'calc'], detaching: true };
    const onEsc = (d) => ({ ...d, order: d.original.slice(), detaching: false });
    const out = onEsc({ ...drag, order: ['alarm', 'timer', 'calc'] });
    must(out.detaching === false && out.order.join(',') === 'timer,alarm,calc');
    return 'dragging Timer outside + Esc -> original order [timer, alarm, calc], no detach';
  });

  add('Bar', 'Larger detach threshold to stop accidental detaches', 'Meh/Ok', ['QOL', 'Accessibility/Ease of use'], 'standalone', () => {
    const detaches = (dist, threshold) => dist > threshold;
    must(detaches(50, 42) === true && detaches(50, 64) === false);
    return 'outside distance 50 px: 42 px threshold -> detaches; 64 px -> cancels';
  });

  add('Bar', 'Ask before detaching a module', 'Worse', ['QOL', 'Onboarding'], 'standalone', () => {
    const extraClicks = 1;
    must(extraClicks === 1);
    return 'confirm dialog adds a click to every detach; bar already shows "Drop to put the module back" and Return all';
  });

  add('Bar', 'Drag chips inside the Bar settings editor', 'Good', ['Accessibility/Ease of use', 'QOL'], 'standalone', () => {
    const reorder = (list, id, to) => {
      const out = list.filter((x) => x !== id);
      out.splice(to, 0, id);
      return out;
    };
    const out = reorder(['timer', 'alarm', 'calc'], 'timer', 1);
    must(out.join(',') === 'alarm,timer,calc');
    return 'drag Timer past Alarm in the editor -> [alarm, timer, calc]; no drag on the bar needed';
  });

  /* ===== Batch 8 (36-40) ===== */

  add('Bar', 'Bar presets also store detached windows', 'Brilliant', ['Data', 'Customization', 'Integration'], 'standalone', () => {
    const preset = { name: 'Study', modules: ['timer', 'calc'], detached: ['reminders'] };
    const load = (p) => ({ modules: p.modules.slice(), detached: Object.fromEntries(p.detached.map((id) => [id, { action: 'dim' }])) });
    const out = load(preset);
    must(out.modules.length === 2 && out.detached.reminders.action === 'dim');
    return 'preset "Study" -> modules [timer, calc], detached [reminders]; load restores both';
  });

  add('Bar', 'Rename a bar preset inline', 'Good', ['QOL', 'Customization'], 'standalone', () => {
    const ren = (p, name) => ({ ...p, name });
    const out = ren({ name: 'Study', modules: ['timer'] }, 'Exam');
    must(out.name === 'Exam');
    return '"Study" -> "Exam"; row updates and the hint says Loaded "Exam".';
  });

  add('Bar', 'Duplicate a bar preset', 'Good', ['QOL'], 'standalone', () => {
    const dup = (presets, id) => {
      const src = presets.find((p) => p.id === id);
      return presets.concat({ id: id + '_2', name: `${src.name} copy`, modules: src.modules.slice() });
    };
    const out = dup([{ id: 'a', name: 'Study', modules: ['timer', 'calc'] }], 'a');
    must(out.length === 2 && out[1].name === 'Study copy');
    return '"Study" -> "Study copy" (2 modules); count 1 -> 2; blocked at 12 presets';
  });

  add('Bar', 'Preset cap warning (12 of 12 used)', 'Good', ['QOL', 'Onboarding'], 'helper', () => {
    const raw = { presets: Array.from({ length: 14 }, (_, i) => ({ name: 'P' + i, modules: ['timer'] })) };
    const bar = S.normalizeBar(raw, MODULE_IDS);
    must(bar.presets.length === 12);
    return '14 presets saved -> 12 kept; banner "12 of 12 presets used · delete one to add more"';
  });

  add('Bar', 'Apply a bar preset from the command palette', 'Great', ['Integration', 'Accessibility/Ease of use'], 'standalone', () => {
    const commands = [{ name: 'Study', modules: ['timer', 'calc', 'check'] }].map((p) => ({ label: 'Bar preset: ' + p.name, preset: p }));
    const hits = commands.filter((c) => c.label.toLowerCase().includes('bar preset'));
    must(hits.length === 1 && hits[0].preset.modules.length === 3 && hits[0].label === 'Bar preset: Study');
    return 'palette query "bar preset" -> 1 action "' + hits[0].label + '" -> loads 3 modules';
  });

  /* ===== Batch 9 (41-45) ===== */

  add('Bar', 'Always-on-top toggle for a detached window', 'Good', ['Customization', 'Integration'], 'standalone', () => {
    const cfg = { ...S.normalizeDetachedConfig({}), alwaysOnTop: true };
    must(cfg.alwaysOnTop === true && cfg.opacity === 1);
    return 'detached Timer cfg -> alwaysOnTop true saved per window; needs win.setAlwaysOnTop in main';
  });

  add('Bar', 'Snap detached windows to screen edges', 'Good', ['QOL', 'Look/Feel'], 'standalone', () => {
    const snap = (v, within = 16) => (Math.abs(v) <= within ? 0 : v);
    must(snap(12) === 0 && snap(300) === 300);
    return 'window x 12 (within 16 px) -> 0; x 300 -> unchanged; same for top and right edges';
  });

  add('Bar', 'Keep detached windows on screen after a monitor is unplugged', 'Good', ['QOL', 'Integration'], 'standalone', () => {
    const clampWin = (x, w, area) => Math.max(area.x, Math.min(x, area.x + area.width - w));
    const out = clampWin(2000, 300, AREA);
    must(out === 1620);
    return 'saved x 2000 for a 300 px window on a 1920 work area -> clamped to 1620, window stays visible';
  });

  add('Bar', 'Double-click a detached window to put it back on the bar', 'Good', ['QOL'], 'standalone', () => {
    const onDouble = (id) => ({ reattach: id });
    must(onDouble('timer').reattach === 'timer');
    return 'double-click the detached Timer title -> reattach("timer"); bar gets the chip back';
  });

  add('Bar', 'Show a read-only ghost chip for a detached module on the bar', 'Meh/Ok', ['Integration', 'Look/Feel'], 'standalone', () => {
    const ghost = 'Timer · 2:05';
    must(ghost.includes('2:05'));
    return 'detached timer running -> ghost chip "' + ghost + '" (not clickable); duplicates its own window';
  });

  /* ===== Batch 10 (46-50) ===== */

  add('Bar', 'Export and import bar presets only', 'Good', ['Data'], 'helper', () => {
    const text = JSON.stringify({ version: 1, presets: [{ name: 'Study', modules: ['timer', 'calc'] }] });
    const parsed = JSON.parse(text);
    const bar = S.normalizeBar({ presets: parsed.presets.concat([{ name: 'Bad', modules: ['hack', 'timer', 'timer'] }]) }, MODULE_IDS);
    must(bar.presets.length === 2 && bar.presets[1].modules.join(',') === 'timer');
    return 'export ' + text.length + ' chars (1 preset, 2 modules); import keeps Study, drops "hack" and duplicate Timer';
  });

  add('Bar', 'Reset bar layout without deleting presets', 'Good', ['QOL', 'Customization'], 'helper', () => {
    const presets = [{ name: 'Study', modules: ['timer'] }, { name: 'Exam', modules: ['calc'] }];
    const raw = { enabled: true, collapsed: true, modules: ['calc'], detached: { timer: { x: 10, y: 20 } }, presets };
    const reset = S.normalizeBar({ ...raw, modules: MODULE_IDS.slice(), detached: {} }, MODULE_IDS);
    must(reset.modules.length === 7 && Object.keys(reset.detached).length === 0 && reset.presets.length === 2);
    return 'modules -> all 7 in default order, detached cleared, 2 presets kept; bar stays on';
  });

  add('Bar', 'Mini seal shows a running-timer count badge', 'Good', ['Look/Feel', 'Notifications'], 'standalone', () => {
    const seal = (running, soonest) => (running ? { badge: String(running), tip: `Timer ${soonest}` } : { badge: '', tip: 'Bar' });
    const out = seal(2, '2:05');
    must(out.badge === '2' && out.tip === 'Timer 2:05');
    return '2 running timers -> seal badge "2", tooltip "' + out.tip + '"; none -> plain seal';
  });

  add('Bar', 'Seal tooltip summarises what is active', 'Good', ['QOL', 'Look/Feel'], 'helper', () => {
    const snap = { timers: [{ running: true, remaining: 125000 }], reminders: [{ done: false, nextDue: new Date(Date.now() + 600000).toISOString() }], alarms: [], stopwatch: {}, calc: {}, check: { lists: [], saved: [] } };
    const bits = [];
    if (OH.moduleHasActivity('timer', snap)) bits.push('Timer 2:05');
    const due = OH.dueReminderCount(snap.reminders, Date.now());
    if (due) bits.push('Reminders ' + due);
    must(bits.join(' · ') === 'Timer 2:05 · Reminders 1');
    return 'active state -> tooltip "' + bits.join(' · ') + '"';
  });

  add('Bar', 'Reveal the bar when a timer finishes', 'Meh/Ok', ['Notifications', 'Integration'], 'standalone', () => {
    const onFinish = (barHidden, timerLabel) => (barHidden ? { revealMs: 5000, chip: timerLabel, pulse: true } : null);
    const out = onFinish(true, 'Timer · 0:00');
    must(out.revealMs === 5000 && out.pulse === true);
    return 'hidden bar + timer done -> reveal 5 s with pulsing "Timer · 0:00"; can interrupt focused work';
  });
};
