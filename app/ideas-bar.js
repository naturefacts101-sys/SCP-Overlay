'use strict';

/* 2.23 Good ideas — Bar add-on (ideas with under 25% overlap).
   Loaded after app.js; adds live chip states, icons, progress, single-row
   overflow, drag snap/undo/Esc cancel, preset rename/duplicate/palette load,
   arrow-key chip focus, panel idle close, seal badge/tooltip, detached-window
   snap buttons and top-edge peek pref. Side data lives under overlay_ideas_v1_bar_*.

   ELECTRON NEEDS (electron/main.js + electron/preload.js — not edited here):
   - preload: setBarPeek: (on) => ipcRenderer.send('overlay:bar-peek', Boolean(on)).
     main: remember barPeekOn; when the main window is hidden/minimized by the
     focus auto action while in bar mode, poll screen.getCursorScreenPoint() and
     when it touches the top edge of its display (y <= workArea.y + 2) restore the
     bar window (same path as the tray "Bring back to full") and clear auto-hide.
   - preload: snapModuleWindow: (id, edge) => ipcRenderer.invoke('overlay:module-snap', id, edge).
     main: snap that detached module window inside its display work area to
     left / right / center / top / bottom with an 8 px margin; return new bounds.
   - Window snapping on the seal drag uses the existing setBarAnchor/barAnchor
     bridges, so it already works in Electron. */
(function () {
  const OI = window.OverlayIdeasKit;
  if (!OI) return;

  const PREF_KEY = 'bar_prefs';
  const UNDO_KEY = 'bar_order_undo';
  const UNDO_TTL = 20000;
  const DEFAULT_PREFS = { singleRow: false, autoClose: true, autoCloseSec: 15, peekEdge: true, snapDrag: true };
  const SHORT = { timer: 'Timer', alarm: 'Alarm', stopwatch: 'Watch', reminders: 'Remind', calc: 'Calc', check: 'Lists', savedcheck: 'Saved', notes: 'Notes' };

  /* ---------- small pure helpers ---------- */

  function normalizePrefs(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const secs = Math.round(Number(src.autoCloseSec));
    return {
      singleRow: src.singleRow === true,
      autoClose: src.autoClose !== false,
      autoCloseSec: Math.min(120, Math.max(5, Number.isFinite(secs) && secs ? secs : 15)),
      peekEdge: src.peekEdge !== false,
      snapDrag: src.snapDrag !== false,
    };
  }

  function formatChipNumber(value) {
    if (value == null || value === '' || typeof value === 'boolean') return '';
    const n = Number(value);
    if (!Number.isFinite(n)) return '';
    const abs = Math.abs(n);
    if (abs >= 1e9 || (abs > 0 && abs < 0.001)) {
      return n.toExponential(1).replace('e+', 'e').replace(/\.0e/, 'e');
    }
    return String(Math.round(n * 10000) / 10000);
  }

  function clockText(ms) {
    const total = Math.max(0, Math.ceil((Number(ms) || 0) / 1000));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    return h > 0 ? `${h}:${OI.pad2(m)}:${OI.pad2(s)}` : `${OI.pad2(m)}:${OI.pad2(s)}`;
  }

  function stopwatchClock(ms) {
    const total = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    return h > 0 ? `${h}:${OI.pad2(m)}:${OI.pad2(s)}` : `${OI.pad2(m)}:${OI.pad2(s)}`;
  }

  /* Time left, in the short form a chip has room for: 12m, 2h 10m, 1d 4h. */
  function formatUntil(ms) {
    const n = Number(ms);
    if (!Number.isFinite(n) || n <= 0) return 'now';
    if (n < 60000) return 'under 1m';
    const totalMin = Math.ceil(n / 60000);
    const days = Math.floor(totalMin / 1440);
    const hours = Math.floor((totalMin % 1440) / 60);
    const mins = totalMin % 60;
    if (days > 0) return hours > 0 ? `${days}d ${hours}h` : `${days}d`;
    if (hours > 0) return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
    return `${mins}m`;
  }

  function parseHHMM(value) {
    const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(value || ''));
    return m ? { h: Number(m[1]), m: Number(m[2]) } : null;
  }

  function nextStandardAlarmMs(alarm, nowMs) {
    if (!alarm || alarm.enabled === false) return null;
    const t = parseHHMM(alarm.time);
    if (!t) return null;
    const now = Number(nowMs);
    const base = new Date(Number.isFinite(now) ? now : Date.now());
    if (Number.isNaN(base.getTime())) return null;
    const days = Array.isArray(alarm.days) && alarm.days.length ? alarm.days.map(Number) : [0, 1, 2, 3, 4, 5, 6];
    for (let offset = 0; offset <= 7; offset += 1) {
      const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + offset, t.h, t.m, 0, 0);
      if (!days.includes(d.getDay())) continue;
      if (d.getTime() <= base.getTime()) continue;
      return d.getTime();
    }
    return null;
  }

  /* Next ring across enabled alarms. Uses the Alarm add-on (one-time, interval,
     end date, day off, skip next, pause) when it is loaded, else the plain days. */
  function nextAlarmMs(alarms, nowMs, alarmApi, side) {
    let best = null;
    (Array.isArray(alarms) ? alarms : []).forEach((alarm) => {
      if (!alarm || alarm.enabled === false) return;
      let at = null;
      if (alarmApi && typeof alarmApi.nextOccurrence === 'function') {
        try {
          const found = alarmApi.nextOccurrence(alarm, side || null, nowMs);
          at = found && Number.isFinite(Number(found.ms)) ? Number(found.ms) : null;
        } catch (err) {
          at = null;
        }
      }
      if (at == null) at = nextStandardAlarmMs(alarm, nowMs);
      if (at != null && (best == null || at < best)) best = at;
    });
    return best;
  }

  function alarmChipText(alarms, nowMs, short, alarmApi, side) {
    const label = short || SHORT.alarm;
    const at = nextAlarmMs(alarms, nowMs, alarmApi, side);
    return at == null ? label : `${label} · ${formatUntil(at - Number(nowMs))}`;
  }

  function stopwatchElapsed(sw, nowMs) {
    const s = sw && typeof sw === 'object' ? sw : {};
    const base = Math.max(0, Number(s.elapsed) || 0);
    if (s.running && Number.isFinite(Number(s.startedAt))) {
      return base + Math.max(0, Number(nowMs) - Number(s.startedAt));
    }
    return base;
  }

  function stopwatchChipState(sw, nowMs) {
    const elapsedMs = stopwatchElapsed(sw, nowMs);
    const running = Boolean(sw && sw.running);
    const active = running || elapsedMs > 0;
    return {
      active,
      running,
      elapsedMs,
      text: active ? `${SHORT.stopwatch} · ${stopwatchClock(elapsedMs)}` : SHORT.stopwatch,
    };
  }

  function stopwatchChipText(sw, nowMs, short) {
    const st = stopwatchChipState(sw, nowMs);
    if (!st.active) return short || SHORT.stopwatch;
    return `${short || SHORT.stopwatch} · ${stopwatchClock(st.elapsedMs)}`;
  }

  function checklistProgress(check) {
    const c = check && typeof check === 'object' ? check : {};
    const lists = Array.isArray(c.lists) ? c.lists.filter((l) => l && !l.archived) : [];
    if (!lists.length) return null;
    const list = lists.find((l) => l.id === c.active) || lists[0];
    const items = Array.isArray(list.items) ? list.items.filter((it) => it && typeof it.text === 'string') : [];
    const done = items.filter((it) => it.done === true).length;
    return { listId: list.id, title: String(list.title || 'List'), done, total: items.length };
  }

  function checklistChipText(check, short) {
    const label = short || SHORT.check;
    const p = checklistProgress(check);
    return p && p.total > 0 ? `${label} · ${p.done}/${p.total}` : label;
  }

  function calcChipText(calc, tools, short) {
    const label = short || SHORT.calc;
    let last = null;
    try {
      last = tools && typeof tools.lastAnswer === 'function' ? tools.lastAnswer(calc) : null;
    } catch (err) {
      last = null;
    }
    const shown = formatChipNumber(last);
    return shown ? `${label} · ${shown}` : label;
  }

  function savedListsCount(check) {
    return check && Array.isArray(check.saved) ? check.saved.length : 0;
  }

  function savedListsChipText(check, short) {
    const label = short || SHORT.savedcheck;
    const n = savedListsCount(check);
    return n > 0 ? `${label} · ${n}` : label;
  }

  function notesCount(notes) {
    return Array.isArray(notes) ? notes.length : 0;
  }

  function notesChipText(notes, short) {
    const label = short || SHORT.notes;
    const n = notesCount(notes);
    return n > 0 ? `${label} · ${n}` : label;
  }

  function timerChipState(timers, nowMs) {
    const now = Number(nowMs);
    const running = (Array.isArray(timers) ? timers : []).filter((t) => t && t.running);
    if (!running.length) return null;
    const leftOf = (t) => (t.endsAt ? Math.max(0, Number(t.endsAt) - now) : Math.max(0, Number(t.remaining) || 0));
    const soonest = running.reduce((a, b) => (leftOf(a) <= leftOf(b) ? a : b));
    const leftMs = leftOf(soonest);
    const duration = Math.max(0, Number(soonest.duration) || 0);
    const progress = duration > 0 ? Math.min(1, Math.max(0, 1 - leftMs / duration)) : 0;
    return {
      count: running.length,
      note: String(soonest.note || '').trim(),
      leftMs,
      durationMs: duration,
      progress,
      endingSoon: leftMs > 0 && leftMs <= 60000,
      text: running.length > 1 ? `${SHORT.timer} ${running.length} · ${clockText(leftMs)}` : `${SHORT.timer} · ${clockText(leftMs)}`,
    };
  }

  function timerChipText(timers, nowMs, short) {
    const st = timerChipState(timers, nowMs);
    const label = short || SHORT.timer;
    if (!st) return label;
    return st.count > 1 ? `${label} ${st.count} · ${clockText(st.leftMs)}` : `${label} · ${clockText(st.leftMs)}`;
  }

  function dueReminderFallback(reminders, nowMs) {
    const now = Number(nowMs);
    return (Array.isArray(reminders) ? reminders : []).filter((r) => {
      if (!r || r.done) return false;
      const due = r.nextDue || r.due;
      const at = Date.parse(due);
      return Number.isFinite(at) && at >= now && at <= now + 86400000;
    }).length;
  }

  /* Full chip state for one module: short text, full tooltip text, screen
     reader text, timer progress (0-1) and the under-one-minute flag. */
  function liveChipState(id, ctx) {
    const c = ctx && typeof ctx === 'object' ? ctx : {};
    const now = Number.isFinite(Number(c.nowMs)) ? Number(c.nowMs) : Date.now();
    const short = SHORT[id] || String(id || '');
    const base = { id, text: short, full: short, aria: short, progress: null, endingSoon: false };

    if (id === 'timer') {
      const t = timerChipState(c.timers, now);
      if (!t) return Object.assign(base, { full: 'Timer: no running timers.', aria: 'Timer, idle.' });
      const note = t.note ? ` "${t.note}"` : '';
      const full = t.count > 1
        ? `Timer: ${t.count} running, next${note || ' timer'} ends in ${clockText(t.leftMs)}.`
        : `Timer:${note || ' timer'} ends in ${clockText(t.leftMs)}, ${Math.round(t.progress * 100)}% done.`;
      return Object.assign(base, {
        text: t.text,
        full,
        aria: `Timer: ${t.count} running, next ends in ${clockText(t.leftMs)}.`,
        progress: t.progress,
        endingSoon: t.endingSoon,
      });
    }

    if (id === 'stopwatch') {
      const sw = stopwatchChipState(c.stopwatch, now);
      if (!sw.active) return Object.assign(base, { full: 'Stopwatch: not running.', aria: 'Stopwatch, idle.' });
      const full = sw.running ? `Stopwatch: running, ${stopwatchClock(sw.elapsedMs)}.` : `Stopwatch: paused at ${stopwatchClock(sw.elapsedMs)}.`;
      return Object.assign(base, { text: `${short} · ${stopwatchClock(sw.elapsedMs)}`, full, aria: full });
    }

    if (id === 'alarm') {
      const at = nextAlarmMs(c.alarms, now, c.alarmApi, c.alarmSide);
      if (at == null) return Object.assign(base, { full: 'Alarm: no enabled alarms.', aria: 'Alarm, no enabled alarms.' });
      const full = `Alarm: next ring in ${formatUntil(at - now)}.`;
      return Object.assign(base, { text: `${short} · ${formatUntil(at - now)}`, full, aria: full });
    }

    if (id === 'reminders') {
      const due = Number.isFinite(Number(c.dueCount)) ? Math.max(0, Math.floor(Number(c.dueCount))) : 0;
      if (!due) return Object.assign(base, { full: 'Reminders: none due in the next 24 hours.', aria: 'Reminders, none due today.' });
      return Object.assign(base, {
        text: `${short} · ${due}`,
        full: `Reminders: ${due} due in the next 24 hours.`,
        aria: `Reminders: ${due} due today.`,
      });
    }

    if (id === 'calc') {
      let last = null;
      try {
        last = c.tools && typeof c.tools.lastAnswer === 'function' ? c.tools.lastAnswer(c.calc) : null;
      } catch (err) {
        last = null;
      }
      const shown = formatChipNumber(last);
      if (!shown) return Object.assign(base, { full: 'Calc: no result yet.', aria: 'Calc, no result yet.' });
      return Object.assign(base, { text: `${short} · ${shown}`, full: `Calc: last result ${shown}.`, aria: `Calc: last result ${shown}.` });
    }

    if (id === 'check') {
      const p = checklistProgress(c.check);
      if (!p || !p.total) return Object.assign(base, { full: 'Checklist: no active list.', aria: 'Checklist, no active list.' });
      const full = `Checklist: "${p.title}" ${p.done} of ${p.total} done.`;
      return Object.assign(base, { text: `${short} · ${p.done}/${p.total}`, full, aria: full });
    }

    if (id === 'savedcheck') {
      const n = savedListsCount(c.check);
      if (!n) return Object.assign(base, { full: 'Saved lists: none saved.', aria: 'Saved lists, none saved.' });
      return Object.assign(base, { text: `${short} · ${n}`, full: `Saved lists: ${n} saved.`, aria: `Saved lists: ${n} saved.` });
    }

    if (id === 'notes') {
      const text = notesChipText(c.notes, short);
      const n = notesCount(c.notes);
      if (!n) return Object.assign(base, { text, full: 'Notes: no notes yet.', aria: 'Notes, no notes yet.' });
      const noun = n === 1 ? 'note' : 'notes';
      const full = `Notes: ${n} ${noun}.`;
      return Object.assign(base, { text, full, aria: full });
    }

    return base;
  }

  function chipAriaLabel(state) {
    const st = state || {};
    const full = String(st.full || st.text || 'Bar module').replace(/\.?$/, '.');
    const tail = st.id === 'notes' ? 'Click to open. Drag to reorder.' : 'Click to open. Drag to reorder, or drag off the bar to detach.';
    return `${full} ${tail}`;
  }

  function chipTooltip(state) {
    const st = state || {};
    const full = String(st.full || st.text || 'Bar module').replace(/\.?$/, '');
    const tail = st.id === 'notes' ? ' — click to open, drag to reorder' : ' — click to open, drag to reorder, drag off the bar to detach';
    return `${full}${tail}`;
  }

  function truncateChip(label, max) {
    const text = String(label == null ? '' : label);
    const limit = Math.max(1, Math.floor(Number(max) || 18));
    if (text.length <= limit) return { text, truncated: false };
    return { text: `${text.slice(0, Math.max(1, limit - 1)).replace(/\s+$/, '')}…`, truncated: true };
  }

  function isCancelKey(key) {
    const k = String(key || '');
    return k === 'Escape' || k === 'Esc';
  }

  function panelIdleDue(lastActivityAt, nowMs, pointerInside, prefs) {
    const p = normalizePrefs(prefs);
    if (!p.autoClose || pointerInside) return false;
    const last = Number(lastActivityAt);
    const now = Number(nowMs);
    if (!Number.isFinite(last) || !Number.isFinite(now)) return false;
    return now - last >= p.autoCloseSec * 1000;
  }

  /* Single-row mode: how many chips fit, leaving room for the +N button. */
  function overflowSplit(widths, available, overflowWidth, gap) {
    const list = (Array.isArray(widths) ? widths : []).map((w) => Math.max(0, Number(w) || 0));
    const n = list.length;
    const g = Math.max(0, Number(gap) || 0);
    const avail = Math.max(0, Number(available) || 0);
    const over = Math.max(0, Number(overflowWidth) || 0);
    if (!n) return { visible: 0, hidden: 0 };
    const total = list.reduce((a, b) => a + b, 0) + g * (n - 1);
    if (total <= avail) return { visible: n, hidden: 0 };
    let used = 0;
    let visible = 0;
    for (let i = 0; i < n; i += 1) {
      const nextUsed = used + (i > 0 ? g : 0) + list[i];
      if (nextUsed + g + over <= avail) {
        used = nextUsed;
        visible = i + 1;
      } else break;
    }
    return { visible, hidden: n - visible };
  }

  function overflowLabel(hidden) {
    const n = Math.max(0, Math.floor(Number(hidden) || 0));
    return n > 0 ? `+${n}` : '';
  }

  function nextChipIndex(current, count, key) {
    const n = Math.max(0, Math.floor(Number(count) || 0));
    if (!n) return -1;
    const cur = Math.min(n - 1, Math.max(0, Math.floor(Number(current) || 0)));
    const k = String(key || '');
    if (k === 'ArrowRight' || k === 'ArrowDown') return Math.min(n - 1, cur + 1);
    if (k === 'ArrowLeft' || k === 'ArrowUp') return Math.max(0, cur - 1);
    if (k === 'Home') return 0;
    if (k === 'End') return n - 1;
    return cur;
  }

  /* Seal drag: snap the bar window anchor to the left edge, centre or right. */
  function snapAnchor(bounds, area, threshold) {
    if (!bounds || !area) return { x: null, y: null, snap: null };
    const b = { x: Number(bounds.x), y: Number(bounds.y), width: Math.max(0, Number(bounds.width) || 0), height: Math.max(0, Number(bounds.height) || 0) };
    const a = { x: Number(area.x), y: Number(area.y), width: Math.max(0, Number(area.width) || 0), height: Math.max(0, Number(area.height) || 0) };
    if (![b.x, b.y, a.x, a.y, a.width, a.height].every(Number.isFinite)) return { x: null, y: null, snap: null };
    const th = Math.max(0, Number(threshold) || 0);
    const options = [
      ['left', a.x],
      ['centre', a.x + Math.round((a.width - b.width) / 2)],
      ['right', a.x + a.width - b.width],
    ];
    let best = null;
    options.forEach(([name, x]) => {
      const d = Math.abs(b.x - x);
      if (d <= th && (!best || d < best.d)) best = { snap: name, x, d };
    });
    const y = Math.min(a.y + Math.max(0, a.height - b.height), Math.max(a.y, b.y));
    if (!best) return { x: Math.round(b.x), y: Math.round(y), snap: null };
    return { x: Math.round(best.x), y: Math.round(y), snap: best.snap };
  }

  /* Detached module windows: bounds snapped inside the display work area. */
  function snapDetachedRect(bounds, workArea, edge, margin) {
    if (!bounds || !workArea) return null;
    const b = { x: Number(bounds.x), y: Number(bounds.y), width: Math.max(0, Number(bounds.width) || 0), height: Math.max(0, Number(bounds.height) || 0) };
    const a = { x: Number(workArea.x), y: Number(workArea.y), width: Math.max(0, Number(workArea.width) || 0), height: Math.max(0, Number(workArea.height) || 0) };
    if (![b.x, b.y, a.x, a.y, a.width, a.height].every(Number.isFinite) || a.width <= 0 || a.height <= 0) return null;
    const e = String(edge || '').toLowerCase();
    const m = Math.max(0, Number(margin) || 0);
    const width = Math.min(Math.max(160, b.width), a.width);
    const height = Math.min(Math.max(160, b.height), a.height);
    let x = Math.min(a.x + a.width - width, Math.max(a.x, b.x));
    let y = Math.min(a.y + a.height - height, Math.max(a.y, b.y));
    if (e === 'left') x = a.x + m;
    else if (e === 'right') x = a.x + a.width - width - m;
    else if (e === 'center' || e === 'centre') x = a.x + Math.round((a.width - width) / 2);
    else if (e === 'top') y = a.y + m;
    else if (e === 'bottom') y = a.y + a.height - height - m;
    else return null;
    x = Math.min(a.x + a.width - width, Math.max(a.x, x));
    y = Math.min(a.y + a.height - height, Math.max(a.y, y));
    return { x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) };
  }

  function sealBadgeCount(timers) {
    return (Array.isArray(timers) ? timers : []).filter((t) => t && t.running).length;
  }

  function sealSummary(data) {
    const d = data && typeof data === 'object' ? data : {};
    const now = Number.isFinite(Number(d.nowMs)) ? Number(d.nowMs) : Date.now();
    const parts = [];
    const timers = Math.max(0, Math.floor(Number(d.timersRunning) || 0));
    if (timers) parts.push(`${timers} timer${timers === 1 ? '' : 's'} running`);
    if (d.stopwatchRunning) parts.push('stopwatch running');
    const due = Math.max(0, Math.floor(Number(d.remindersDue) || 0));
    if (due) parts.push(`${due} reminder${due === 1 ? '' : 's'} due`);
    if (d.nextAlarmAt != null && Number.isFinite(Number(d.nextAlarmAt))) {
      parts.push(`next alarm in ${formatUntil(Number(d.nextAlarmAt) - now)}`);
    }
    if (d.check && Number(d.check.total) > 0) {
      parts.push(`list ${Math.max(0, Number(d.check.done) || 0)}/${Number(d.check.total)} done`);
    }
    return parts.length ? parts.join(' · ') : 'Nothing active right now';
  }

  function sanitizePresetName(raw, fallback) {
    const text = String(raw == null ? '' : raw).replace(/\s+/g, ' ').trim().slice(0, 40);
    return text || String(fallback == null ? '' : fallback).slice(0, 40) || 'Bar preset';
  }

  function presetCopyName(base, existing) {
    const names = new Set((Array.isArray(existing) ? existing : []).map((n) => String(n || '').toLowerCase()));
    const root = sanitizePresetName(base, 'Bar preset');
    let candidate = `${root.slice(0, 35)} copy`.trim();
    let n = 2;
    while (names.has(candidate.toLowerCase()) && n < 100) {
      const suffix = ` copy ${n}`;
      candidate = `${root.slice(0, Math.max(1, 40 - suffix.length))}${suffix}`.trim();
      n += 1;
    }
    return candidate.slice(0, 40);
  }

  function duplicatePreset(presets, id, makeId, max) {
    const list = Array.isArray(presets) ? presets : [];
    const cap = Math.max(1, Math.floor(Number(max) || 12));
    const src = list.find((p) => p && p.id === id);
    if (!src) return { ok: false, error: 'missing' };
    if (list.length >= cap) return { ok: false, error: 'cap' };
    const clone = JSON.parse(JSON.stringify(src));
    clone.id = typeof makeId === 'function' ? String(makeId()) : OI.uid('bar');
    clone.name = presetCopyName(src.name, list.map((p) => p && p.name));
    if (Array.isArray(clone.modules)) clone.modules = clone.modules.slice();
    return { ok: true, presets: [clone].concat(list), preset: clone };
  }

  function palettePresetItems(presets, apply) {
    return (Array.isArray(presets) ? presets : []).filter((p) => p && p.id).map((preset) => {
      const n = Array.isArray(preset.modules) ? preset.modules.length : 0;
      const d = preset.detached && typeof preset.detached === 'object' ? Object.keys(preset.detached).length : 0;
      return {
        id: `bar-preset:${preset.id}`,
        group: 'Bar preset',
        label: `Load bar preset: ${String(preset.name || 'Bar preset')}`,
        hint: `${n} module${n === 1 ? '' : 's'}${d ? ` · ${d} detached` : ''}`,
        keywords: 'bar preset layout load apply',
        run: () => {
          if (typeof apply === 'function') apply(preset.id);
        },
      };
    });
  }

  function orderChanged(a, b) {
    const x = Array.isArray(a) ? a : [];
    const y = Array.isArray(b) ? b : [];
    return x.length !== y.length || x.some((id, i) => id !== y[i]);
  }

  /* Undo snapshot: keep the old order for modules that still exist, and keep
     any newly added modules at the end so nothing disappears. */
  function restoreOrder(prev, currentIds) {
    const cur = (Array.isArray(currentIds) ? currentIds : []).slice();
    const allowed = new Set(cur);
    const out = (Array.isArray(prev) ? prev : []).filter((id) => allowed.has(id));
    cur.forEach((id) => {
      if (!out.includes(id)) out.push(id);
    });
    return out;
  }

  function edgePeekHit(pointerY, displayTop, threshold) {
    const y = Number(pointerY);
    const top = Number(displayTop) || 0;
    const th = Math.max(0, Number(threshold) == null ? 4 : Number(threshold));
    return Number.isFinite(y) && y >= top && y <= top + th;
  }

  const ICONS = {
    timer: '<circle cx="12" cy="13" r="7.2"/><path d="M12 9.2V13l2.6 1.7M9.6 3.4h4.8"/>',
    alarm: '<circle cx="12" cy="13" r="6.8"/><path d="M12 9.4V13l2.2 1.4M5 4.6L2.8 6.8M19 4.6l2.2 2.2M7.4 19.6L6 21.2M16.6 19.6L18 21.2"/>',
    stopwatch: '<circle cx="12" cy="13.4" r="6.8"/><path d="M12 9.8v3.6l2.4 1.5M9.8 3.2h4.4M12 3.2v3.2M17.6 6.8l1.4-1.4"/>',
    reminders: '<path d="M6 16.4V11a6 6 0 0 1 12 0v5.4l1.6 1.9H4.4zM10 20.4a2.2 2.2 0 0 0 4 0M12 3.2v1.8"/>',
    calc: '<rect x="5" y="3.4" width="14" height="17.2" rx="1.8"/><path d="M8 7.4h8M8.4 11.6h.2M12 11.6h.2M15.6 11.6h.6M8.4 15.2h.2M12 15.2h.2M15.6 15.2h.6M8.4 18.4h.2M12 18.4h.2M15.6 18.4h.6"/>',
    check: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M7.8 12.2l2.8 2.8 5.6-6.2"/>',
    savedcheck: '<path d="M8.2 6.4h11M8.2 12h11M8.2 17.6h11M4.2 6.4h.2M4.2 12h.2M4.2 17.6h.2"/>',
    notes: '<path d="M6 3.8h8.6l3.4 3.4v13H6z"/><path d="M14.6 3.8v3.4H18M9 11h6M9 14.4h6M9 17.8h4"/>',
  };

  function barIconSvg(id) {
    const inner = ICONS[id] || ICONS.timer;
    return `<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${inner}</svg>`;
  }

  window.OverlayIdeasBar = {
    DEFAULT_PREFS,
    UNDO_TTL,
    SHORT,
    ICONS,
    normalizePrefs,
    formatChipNumber,
    clockText,
    stopwatchClock,
    formatUntil,
    nextStandardAlarmMs,
    nextAlarmMs,
    alarmChipText,
    stopwatchElapsed,
    stopwatchChipState,
    stopwatchChipText,
    checklistProgress,
    checklistChipText,
    calcChipText,
    savedListsCount,
    savedListsChipText,
    notesCount,
    notesChipText,
    timerChipState,
    timerChipText,
    dueReminderFallback,
    liveChipState,
    chipAriaLabel,
    chipTooltip,
    truncateChip,
    isCancelKey,
    panelIdleDue,
    overflowSplit,
    overflowLabel,
    nextChipIndex,
    snapAnchor,
    snapDetachedRect,
    sealBadgeCount,
    sealSummary,
    sanitizePresetName,
    presetCopyName,
    duplicatePreset,
    palettePresetItems,
    orderChanged,
    restoreOrder,
    edgePeekHit,
    barIconSvg,
  };

  /* ---------- runtime ---------- */

  let prefs = normalizePrefs(OI.read(PREF_KEY, null));
  let lastActivityAt = Date.now();
  let pointerInside = false;
  let dragInfo = null;
  let sealInfo = null;
  let overflowOpen = false;
  let overflowHidden = [];
  let orderUndo = null;
  let undoTimer = null;
  let ticker = null;

  function barSettings() {
    try {
      return typeof settings !== 'undefined' && settings && settings.bar ? settings.bar : null;
    } catch (err) {
      return null;
    }
  }

  function barEnabled() {
    const b = barSettings();
    return Boolean(b && b.enabled);
  }

  function drawnIconsOn() {
    try {
      return !(typeof settings !== 'undefined' && settings && settings.ui && settings.ui.drawnIcons === false);
    } catch (err) {
      return true;
    }
  }

  function setSwitchOn(el, on) {
    if (!el) return;
    el.classList.toggle('on', Boolean(on));
    el.setAttribute('aria-pressed', String(Boolean(on)));
  }

  function pushBarHeightSafe() {
    try {
      if (typeof window.pushBarHeight === 'function') window.pushBarHeight();
    } catch (err) {
      /* the bar height is optional */
    }
  }

  function liveContext(now) {
    const t = Number.isFinite(Number(now)) ? Number(now) : Date.now();
    const st = typeof state !== 'undefined' && state ? state : {};
    const oh = window.OverlayOverhaul || {};
    const sw = st.stopwatch && typeof st.stopwatch === 'object' ? st.stopwatch : {};
    let dueCount = 0;
    try {
      dueCount = oh && typeof oh.dueReminderCount === 'function'
        ? Number(oh.dueReminderCount(st.reminders, t)) || 0
        : dueReminderFallback(st.reminders, t);
    } catch (err) {
      dueCount = dueReminderFallback(st.reminders, t);
    }
    const alarmApi = window.OverlayIdeasAlarm || null;
    const alarmSide = alarmApi
      ? { extra: OI.read('alarm_extra', {}), skip: OI.read('alarm_skip', {}), pause: OI.read('alarm_pause', null) }
      : null;
    return {
      nowMs: t,
      timers: st.timers || [],
      alarms: st.alarms || [],
      stopwatch: sw,
      reminders: st.reminders || [],
      dueCount,
      calc: st.calc,
      check: st.check || {},
      notes: st.notes || [],
      tools: window.Tools || null,
      alarmApi,
      alarmSide,
      drawnIcons: drawnIconsOn(),
    };
  }

  /* ---------- chips ---------- */

  function installBarModuleText() {
    const orig = window.barModuleText;
    if (typeof orig !== 'function') return;
    window.barModuleText = function (id) {
      try {
        const live = liveChipState(id, liveContext(Date.now()));
        if (live && live.text) return live.text;
      } catch (err) {
        /* fall back to the app text */
      }
      return orig(id);
    };
  }

  function ensureChipParts(btn, st, ctx) {
    if (!btn || !st) return;
    if (!btn.classList.contains('oi-bar-ready')) {
      btn.textContent = '';
      const ico = OI.el('span', 'oi-bar-ico');
      ico.setAttribute('aria-hidden', 'true');
      const label = OI.el('span', 'oi-bar-label');
      const prog = OI.el('span', 'oi-bar-progress');
      prog.setAttribute('aria-hidden', 'true');
      prog.append(OI.el('i'));
      btn.append(ico, label, prog);
      btn.classList.add('oi-bar-ready');
    }
    const ico = btn.querySelector('.oi-bar-ico');
    const label = btn.querySelector('.oi-bar-label');
    const prog = btn.querySelector('.oi-bar-progress');
    const bar = prog ? prog.querySelector('i') : null;
    const iconOn = ctx.drawnIcons !== false && Boolean(ICONS[st.id]);
    if (ico) {
      const key = iconOn ? st.id : 'off';
      if (ico.dataset.icon !== key) {
        ico.dataset.icon = key;
        ico.innerHTML = iconOn ? barIconSvg(st.id) : '';
      }
      ico.hidden = !iconOn;
      ico.classList.toggle('oi-hidden', !iconOn);
    }
    if (label) label.textContent = st.text;
    if (prog) {
      const has = st.progress != null && Number.isFinite(Number(st.progress));
      prog.classList.toggle('on', has);
      prog.hidden = !has;
      if (bar && has) bar.style.width = `${Math.max(0, Math.min(100, Math.round(Number(st.progress) * 100)))}%`;
    }
    btn.classList.toggle('oi-bar-ending', Boolean(st.endingSoon));
    btn.setAttribute('aria-label', chipAriaLabel(st));
    btn.title = chipTooltip(st);
    btn.dataset.oiFull = st.full || st.text || '';
  }

  const OVERFLOW_W = 30;
  const CHIP_GAP = 4;

  function applySingleRow(host, chips) {
    host.classList.add('oi-bar-single');
    const available = Math.floor(host.clientWidth || 0);
    chips.forEach((c) => c.classList.remove('oi-bar-overflowed'));
    if (!chips.length || available <= 0) {
      overflowHidden = [];
      overflowOpen = false;
      return;
    }
    const widths = chips.map((c) => Math.ceil(c.getBoundingClientRect().width || 0));
    const split = overflowSplit(widths, available, OVERFLOW_W, CHIP_GAP);
    overflowHidden = chips.slice(split.visible).map((c) => c.dataset.module);
    chips.forEach((c, i) => {
      if (i >= split.visible) c.classList.add('oi-bar-overflowed');
    });
    if (!overflowHidden.length) overflowOpen = false;
  }

  function renderOverflow(host, chips, ctx) {
    const hiddenIds = overflowHidden.filter((id) => chips.some((c) => c.dataset.module === id));
    let toggle = host.querySelector('.oi-bar-overflow');
    let menu = host.querySelector('.oi-bar-more');
    if (!hiddenIds.length) {
      if (toggle) toggle.remove();
      if (menu) menu.remove();
      overflowOpen = false;
      return;
    }
    if (!toggle) {
      toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.className = 'bar-mod oi-bar-overflow';
      toggle.dataset.oiOverflow = '1';
      toggle.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        overflowOpen = !overflowOpen;
        renderOverflow(host, Array.from(host.querySelectorAll('.bar-mod[data-module]')), liveContext(Date.now()));
        pushBarHeightSafe();
      });
    }
    if (menu) {
      if (toggle.nextSibling !== menu) host.insertBefore(toggle, menu);
    } else {
      host.append(toggle);
    }
    toggle.textContent = overflowLabel(hiddenIds.length);
    toggle.title = `${hiddenIds.length} more bar module${hiddenIds.length === 1 ? '' : 's'} — click to list them`;
    toggle.setAttribute('aria-label', `Show ${hiddenIds.length} more bar modules`);
    toggle.setAttribute('aria-haspopup', 'menu');
    toggle.setAttribute('aria-expanded', String(overflowOpen));
    if (!overflowOpen) {
      if (menu) menu.remove();
      return;
    }
    const states = hiddenIds.map((id) => liveChipState(id, ctx));
    const sig = states.map((s) => `${s.id}:${s.text}`).join('|');
    if (!menu) {
      menu = document.createElement('div');
      menu.className = 'oi-bar-more';
      menu.setAttribute('role', 'menu');
      menu.setAttribute('aria-label', 'Hidden bar modules');
      host.append(menu);
    }
    if (menu.dataset.sig !== sig) {
      menu.dataset.sig = sig;
      menu.textContent = '';
      states.forEach((st) => {
        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'bar-mod oi-bar-more-item';
        item.dataset.oiMore = st.id;
        item.setAttribute('role', 'menuitem');
        item.title = st.full || st.text;
        item.setAttribute('aria-label', `${st.full || st.text} Open this module.`);
        const ico = document.createElement('span');
        ico.className = 'oi-bar-ico';
        ico.setAttribute('aria-hidden', 'true');
        if (ctx.drawnIcons !== false) ico.innerHTML = barIconSvg(st.id);
        const label = document.createElement('span');
        label.className = 'oi-bar-label';
        label.textContent = st.text;
        item.append(ico, label);
        menu.append(item);
      });
    }
  }

  function setOrderUndo(prev) {
    orderUndo = { prev: prev.slice(), at: Date.now() };
    OI.write(UNDO_KEY, orderUndo);
    if (undoTimer) clearTimeout(undoTimer);
    undoTimer = setTimeout(() => {
      if (orderUndo && Date.now() - orderUndo.at >= UNDO_TTL - 50) {
        orderUndo = null;
        OI.remove(UNDO_KEY);
        applyBarEnhancements();
      }
    }, UNDO_TTL + 60);
  }

  function renderUndo(host) {
    const old = host.querySelector('.oi-bar-undo');
    if (old) old.remove();
    if (!orderUndo || !Array.isArray(orderUndo.prev)) return;
    if (Date.now() - (Number(orderUndo.at) || 0) > UNDO_TTL) {
      orderUndo = null;
      OI.remove(UNDO_KEY);
      return;
    }
    if (!barEnabled()) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'bar-mod oi-bar-undo';
    btn.textContent = 'Undo order';
    btn.title = 'Put the bar modules back in the previous order';
    btn.setAttribute('aria-label', 'Undo bar module reorder');
    btn.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      const b = barSettings();
      if (!b) return;
      b.modules = restoreOrder(orderUndo.prev, b.modules || []);
      orderUndo = null;
      OI.remove(UNDO_KEY);
      save();
      if (typeof renderBarEditor === 'function') renderBarEditor();
      if (typeof window.renderBar === 'function') window.renderBar();
      if (typeof barHint === 'function') barHint('Bar order restored.');
    });
    host.append(btn);
  }

  function enhanceChips(ctx) {
    const host = OI.byId('barMods');
    if (!host) return;
    const chips = Array.from(host.querySelectorAll('.bar-mod[data-module]'));
    chips.forEach((btn) => {
      if (btn.dataset.module) ensureChipParts(btn, liveChipState(btn.dataset.module, ctx), ctx);
    });
    if (prefs.singleRow) {
      applySingleRow(host, chips);
    } else {
      host.classList.remove('oi-bar-single');
      overflowHidden = [];
      overflowOpen = false;
      chips.forEach((c) => c.classList.remove('oi-bar-overflowed'));
    }
    renderOverflow(host, chips, ctx);
    renderUndo(host);
  }

  function updateSeal(ctx) {
    const seal = OI.byId('barSeal');
    if (!seal) return;
    const count = sealBadgeCount(ctx.timers);
    let badge = seal.querySelector('.oi-bar-seal-badge');
    if (!badge) {
      badge = document.createElement('span');
      badge.className = 'oi-bar-seal-badge';
      badge.setAttribute('aria-hidden', 'true');
      seal.append(badge);
    }
    badge.textContent = count > 99 ? '99+' : String(count);
    badge.classList.toggle('on', count > 0);
    badge.hidden = count === 0;
    let nextAt = null;
    try {
      nextAt = nextAlarmMs(ctx.alarms, ctx.nowMs, ctx.alarmApi, ctx.alarmSide);
    } catch (err) {
      nextAt = null;
    }
    const summary = sealSummary({
      nowMs: ctx.nowMs,
      timersRunning: count,
      stopwatchRunning: Boolean(ctx.stopwatch && ctx.stopwatch.running),
      remindersDue: ctx.dueCount,
      nextAlarmAt: nextAt,
      check: checklistProgress(ctx.check),
    });
    seal.title = `Bar — ${summary}. Click for Bar settings.`;
    seal.setAttribute('aria-label', `Open the bar settings. ${summary}.`);
    seal.dataset.oiSummary = summary;
  }

  function applyPrefsToBody() {
    if (typeof document === 'undefined' || !document.body) return;
    document.body.classList.toggle('oi-bar-single', Boolean(prefs.singleRow));
  }

  function applyPrefsToShell() {
    applyPrefsToBody();
    try {
      const ov = window.OVERLAY;
      if (ov && typeof ov.setBarPeek === 'function') ov.setBarPeek(Boolean(prefs.peekEdge));
    } catch (err) {
      /* bridge optional */
    }
  }

  function applyBarEnhancements() {
    const ctx = liveContext(Date.now());
    enhanceChips(ctx);
    updateSeal(ctx);
    applyPrefsToBody();
    pushBarHeightSafe();
  }

  function refreshLive() {
    if (typeof settings === 'undefined' || !settings || !settings.bar) return;
    const host = OI.byId('barMods');
    if (host) {
      let want = '';
      try {
        want = (typeof visibleBarModules === 'function' ? visibleBarModules() : []).join('|');
      } catch (err) {
        want = '';
      }
      const have = Array.from(host.querySelectorAll('.bar-mod[data-module]')).map((n) => n.dataset.module).join('|');
      if (want !== have && typeof window.updateBarLabels === 'function') {
        window.updateBarLabels();
        return;
      }
    }
    applyBarEnhancements();
  }

  function markActivity(event) {
    lastActivityAt = Date.now();
    if (event && typeof event.type === 'string' && event.type.indexOf('pointer') === 0) pointerInside = true;
  }

  function maybeAutoClose() {
    if (typeof document === 'undefined') return;
    const b = barSettings();
    if (!b || !b.enabled || !b.collapsed || !b.open) return;
    const now = Date.now();
    const active = document.activeElement;
    const typing = Boolean(active && active.closest && active.closest('input, textarea, select, [contenteditable="true"]'));
    if (typing) {
      lastActivityAt = now;
      return;
    }
    const palette = OI.byId('cmdPalette');
    if (palette && !palette.hidden) {
      lastActivityAt = now;
      return;
    }
    if (!panelIdleDue(lastActivityAt, now, pointerInside, prefs)) return;
    b.open = null;
    lastActivityAt = now;
    if (typeof applyBarView === 'function') applyBarView();
    if (typeof barHint === 'function') barHint(`Panel closed after ${prefs.autoCloseSec} seconds without the pointer.`);
  }

  function tickBar() {
    try {
      if (orderUndo && Date.now() - (Number(orderUndo.at) || 0) > UNDO_TTL) {
        orderUndo = null;
        OI.remove(UNDO_KEY);
      }
      refreshLive();
      maybeAutoClose();
    } catch (err) {
      /* never break the bar */
    }
  }

  /* ---------- Bar settings extras ---------- */

  const PREF_HINTS = {
    singleRow: ['Single-row bar is on. Extra chips go under +N.', 'Bar chips wrap onto rows again.'],
    autoClose: ['Open bar panels close after 15 seconds without the pointer.', 'Open bar panels stay open until clicked.'],
    peekEdge: ['Peek at the top screen edge is on.', 'Peek at the top screen edge is off.'],
    snapDrag: ['The bar snaps to the left edge, centre or right edge while dragging.', 'Free bar dragging again.'],
  };

  function savePrefs() {
    OI.write(PREF_KEY, prefs);
  }

  function togglePref(key) {
    prefs = normalizePrefs(Object.assign({}, prefs, { [key]: !prefs[key] }));
    savePrefs();
    syncSettingsBox();
    applyPrefsToShell();
    applyBarEnhancements();
    const pair = PREF_HINTS[key];
    if (pair && typeof barHint === 'function') barHint(prefs[key] ? pair[0] : pair[1]);
  }

  function syncSettingsBox() {
    setSwitchOn(OI.byId('oi-bar-single-toggle'), prefs.singleRow);
    setSwitchOn(OI.byId('oi-bar-autoclose-toggle'), prefs.autoClose);
    setSwitchOn(OI.byId('oi-bar-peek-toggle'), prefs.peekEdge);
    setSwitchOn(OI.byId('oi-bar-snapdrag-toggle'), prefs.snapDrag);
  }

  function ensureSettingsBox() {
    const page = OI.byId('barPageLayout');
    if (!page) return;
    let box = OI.byId('oi-bar-extra');
    if (!box) {
      box = document.createElement('div');
      box.className = 'group oi-bar-extra';
      box.id = 'oi-bar-extra';
      box.innerHTML = `
        <div class="group-title">Bar extras</div>
        <div class="setting-row">
          <div class="grow"><div class="setting-name">Single-row bar</div><div class="setting-hint">Keep chips on one row. Modules that do not fit open from a +N button.</div></div>
          <button class="switch" id="oi-bar-single-toggle" type="button" role="switch" aria-pressed="false" aria-label="Single-row bar"><span></span></button>
        </div>
        <div class="setting-row">
          <div class="grow"><div class="setting-name">Close a panel after ${prefs.autoCloseSec} s</div><div class="setting-hint">Closes an open bar panel ${prefs.autoCloseSec} seconds after the pointer leaves it.</div></div>
          <button class="switch" id="oi-bar-autoclose-toggle" type="button" role="switch" aria-pressed="true" aria-label="Close an open bar panel after 15 seconds"><span></span></button>
        </div>
        <div class="setting-row">
          <div class="grow"><div class="setting-name">Peek at the top screen edge</div><div class="setting-hint">Shows the bar again when the pointer touches the top edge of the screen.</div></div>
          <button class="switch" id="oi-bar-peek-toggle" type="button" role="switch" aria-pressed="true" aria-label="Peek at the top screen edge"><span></span></button>
        </div>
        <div class="setting-row">
          <div class="grow"><div class="setting-name">Snap while dragging</div><div class="setting-hint">Snaps the bar to the left edge, centre or right edge when it is dropped near one.</div></div>
          <button class="switch" id="oi-bar-snapdrag-toggle" type="button" role="switch" aria-pressed="true" aria-label="Snap the bar while dragging"><span></span></button>
        </div>`;
      page.append(box);
      const bind = (id, key) => {
        const btn = box.querySelector(`#${id}`);
        if (btn) btn.addEventListener('click', () => togglePref(key));
      };
      bind('oi-bar-single-toggle', 'singleRow');
      bind('oi-bar-autoclose-toggle', 'autoClose');
      bind('oi-bar-peek-toggle', 'peekEdge');
      bind('oi-bar-snapdrag-toggle', 'snapDrag');
    }
    syncSettingsBox();
  }

  function screenArea() {
    const scr = window.screen || {};
    const width = Number(scr.availWidth) || Number(window.innerWidth) || 1280;
    const height = Number(scr.availHeight) || Number(window.innerHeight) || 720;
    const left = Number.isFinite(Number(scr.availLeft)) ? Number(scr.availLeft) : 0;
    const top = Number.isFinite(Number(scr.availTop)) ? Number(scr.availTop) : 0;
    return { x: left, y: top, width, height };
  }

  async function currentBarBounds() {
    const b = barSettings();
    const ov = window.OVERLAY;
    try {
      if (ov && typeof ov.barAnchor === 'function') {
        const bounds = await ov.barAnchor();
        if (bounds && Number.isFinite(Number(bounds.x)) && Number.isFinite(Number(bounds.y))) {
          return {
            x: Number(bounds.x),
            y: Number(bounds.y),
            width: Number(bounds.width) || Number(window.innerWidth) || 380,
            height: Number(bounds.height) || Number(window.innerHeight) || 80,
          };
        }
      }
    } catch (err) {
      /* fall through to the saved anchor */
    }
    const anchor = b && b.anchor && Number.isFinite(Number(b.anchor.x)) && Number.isFinite(Number(b.anchor.y)) ? b.anchor : null;
    if (!anchor) return null;
    return {
      x: Number(anchor.x),
      y: Number(anchor.y),
      width: Number(window.innerWidth) || 380,
      height: Number(window.innerHeight) || 80,
    };
  }

  async function snapBarTo(edge) {
    const b = barSettings();
    if (!b) return;
    const area = screenArea();
    const width = Number(window.innerWidth) || 380;
    const height = Number(window.innerHeight) || 80;
    const bounds = await currentBarBounds();
    const base = bounds || { x: area.x, y: area.y, width, height };
    let x = area.x + Math.round((area.width - base.width) / 2);
    if (edge === 'left') x = area.x;
    else if (edge === 'right') x = area.x + area.width - base.width;
    const snapped = snapAnchor({ x, y: base.y, width: base.width, height: base.height }, area, 0.5);
    b.anchor = { x: Math.round(snapped.x == null ? x : snapped.x), y: Math.round(snapped.y == null ? base.y : snapped.y) };
    save();
    if (typeof pushBarAnchor === 'function') pushBarAnchor();
    if (typeof renderBarPosition === 'function') renderBarPosition();
    if (typeof barHint === 'function') {
      barHint(edge === 'left' ? 'The bar snapped to the left edge.' : edge === 'right' ? 'The bar snapped to the right edge.' : 'The bar snapped to the centre.');
    }
  }

  function ensureSnapButtons() {
    const pos = document.querySelector('#barPageLayout .bar-pos .actions');
    if (!pos || OI.byId('oi-bar-pos-left')) return;
    const make = (id, label, edge, title) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn';
      btn.id = id;
      btn.textContent = label;
      btn.title = title;
      btn.addEventListener('click', () => snapBarTo(edge));
      return btn;
    };
    pos.append(
      make('oi-bar-pos-left', 'Left', 'left', 'Snap the bar to the left edge'),
      make('oi-bar-pos-right', 'Right', 'right', 'Snap the bar to the right edge')
    );
  }

  function afterSealDrop(info) {
    if (!info || !info.moved || !prefs.snapDrag) return;
    const b = barSettings();
    if (!b || b.locked) return;
    setTimeout(async () => {
      try {
        const bounds = await currentBarBounds();
        if (!bounds) return;
        const area = screenArea();
        const snapped = snapAnchor(bounds, area, 28);
        if (!snapped.snap) return;
        const current = barSettings();
        if (!current) return;
        current.anchor = { x: snapped.x, y: snapped.y };
        save();
        if (window.OVERLAY && typeof window.OVERLAY.setBarAnchor === 'function') {
          const result = window.OVERLAY.setBarAnchor(current.anchor);
          if (result && typeof result.catch === 'function') result.catch(() => {});
        }
        if (typeof renderBarPosition === 'function') renderBarPosition();
        if (typeof barHint === 'function') {
          barHint(`The bar snapped to the ${snapped.snap === 'centre' ? 'centre' : `${snapped.snap} edge`}.`);
        }
      } catch (err) {
        /* snapping is optional */
      }
    }, 140);
  }

  /* ---------- Presets ---------- */

  function renderBarPresetsSafe() {
    if (typeof window.renderBarPresets === 'function') window.renderBarPresets();
  }

  function startPresetRename(row, presetId) {
    const b = barSettings();
    if (!b) return;
    const preset = (Array.isArray(b.presets) ? b.presets : []).find((p) => p && p.id === presetId);
    const name = row && row.querySelector('.saved-name');
    if (!preset || !name) return;
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'oi-bar-preset-input';
    input.maxLength = 40;
    input.value = preset.name || '';
    input.setAttribute('aria-label', `Rename preset ${preset.name}`);
    name.replaceWith(input);
    input.focus();
    input.select();
    let done = false;
    const finish = (keep) => {
      if (done) return;
      done = true;
      if (!keep) {
        renderBarPresetsSafe();
        return;
      }
      const next = sanitizePresetName(input.value, preset.name);
      if (next === preset.name) {
        renderBarPresetsSafe();
        return;
      }
      preset.name = next;
      save();
      renderBarPresetsSafe();
      if (typeof barHint === 'function') barHint(`Preset renamed to "${next}".`);
    };
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        finish(true);
      } else if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        finish(false);
      }
    });
    input.addEventListener('blur', () => finish(true));
    input.addEventListener('click', (event) => event.stopPropagation());
  }

  function enhancePresets() {
    const host = OI.byId('barPresetList');
    const b = barSettings();
    if (!host || !b) return;
    const presets = Array.isArray(b.presets) ? b.presets : [];
    Array.from(host.querySelectorAll('li.saved-row')).forEach((row, index) => {
      const preset = presets[index];
      if (!preset || row.dataset.oiPreset === '1') return;
      const name = row.querySelector('.saved-name');
      const loadBtn = row.querySelector('[data-load]');
      if (!name || !loadBtn) return;
      row.dataset.oiPreset = '1';
      const renameBtn = document.createElement('button');
      renameBtn.type = 'button';
      renameBtn.className = 'mini-btn';
      renameBtn.dataset.oiRename = preset.id;
      renameBtn.textContent = 'Rename';
      renameBtn.title = `Rename preset ${preset.name}`;
      renameBtn.setAttribute('aria-label', `Rename preset ${preset.name}`);
      const dupBtn = document.createElement('button');
      dupBtn.type = 'button';
      dupBtn.className = 'mini-btn';
      dupBtn.dataset.oiDup = preset.id;
      dupBtn.textContent = 'Copy';
      dupBtn.title = `Duplicate preset ${preset.name}`;
      dupBtn.setAttribute('aria-label', `Duplicate preset ${preset.name}`);
      row.insertBefore(renameBtn, loadBtn);
      row.insertBefore(dupBtn, loadBtn);
      name.title = 'Double-click to rename';
      name.addEventListener('dblclick', () => startPresetRename(row, preset.id));
    });
  }

  function duplicatePresetById(id) {
    const b = barSettings();
    if (!b) return;
    const shared = window.OverlayShared || {};
    const max = Number(shared.MAX_BAR_PRESETS) || 12;
    const result = duplicatePreset(b.presets, id, () => OI.uid('bar'), max);
    if (!result.ok) {
      if (typeof barHint === 'function') {
        barHint(result.error === 'cap' ? `You can keep ${max} bar presets. Delete one first.` : 'That preset is gone.');
      }
      return;
    }
    b.presets = result.presets;
    save();
    renderBarPresetsSafe();
    if (typeof barHint === 'function') barHint(`Saved a copy: "${result.preset.name}".`);
  }

  /* ---------- Detached windows ---------- */

  function ensureDetachedHint() {
    const group = OI.byId('detachedSettings');
    const host = group ? group.parentNode : null;
    if (!host || OI.byId('oi-bar-detach-hint')) return;
    const hint = OI.el('p', 'setting-hint', 'Use Left / Right / Center to snap a detached window to the screen edge.');
    hint.id = 'oi-bar-detach-hint';
    host.insertBefore(hint, group);
  }

  function enhanceDetachedSettings() {
    const host = OI.byId('detachedSettings');
    if (!host) return;
    ensureDetachedHint();
    host.querySelectorAll('[data-bring]').forEach((bring) => {
      const row = bring.closest('.setting-row');
      const actions = row ? row.querySelector('.actions') : null;
      const id = bring.dataset.bring;
      if (!actions || !id || actions.querySelector('[data-oi-snap]')) return;
      const make = (edge, text, title) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn slim';
        btn.dataset.oiSnap = edge;
        btn.dataset.oiSnapId = id;
        btn.textContent = text;
        btn.title = title;
        return btn;
      };
      actions.append(
        make('left', 'Left', 'Snap this window to the left edge'),
        make('center', 'Center', 'Centre this window on the screen'),
        make('right', 'Right', 'Snap this window to the right edge')
      );
    });
  }

  function snapDetachedModule(id, edge) {
    const ov = window.OVERLAY;
    if (!ov || typeof ov.snapModuleWindow !== 'function') {
      OI.toast('Snapping detached windows works in the desktop app only.', '');
      return;
    }
    try {
      const result = ov.snapModuleWindow(id, edge);
      if (result && typeof result.then === 'function') {
        result.then((bounds) => {
          if (bounds && typeof applyModuleBounds === 'function') {
            applyModuleBounds(id, bounds, true);
            renderDetachedSettingsSafe();
          }
          if (typeof barHint === 'function') barHint('Detached window snapped.');
        }).catch(() => OI.toast('Could not snap that window.', 'bad'));
      }
    } catch (err) {
      OI.toast('Could not snap that window.', 'bad');
    }
  }

  function renderDetachedSettingsSafe() {
    if (typeof window.renderDetachedSettings === 'function') window.renderDetachedSettings();
  }

  /* ---------- Events ---------- */

  function afterChipDrop(info) {
    if (!info || !info.moved) return;
    const b = barSettings();
    if (!b) return;
    const cur = Array.isArray(b.modules) ? b.modules.slice() : [];
    if (!orderChanged(info.before, cur)) return;
    setOrderUndo(info.before);
    applyBarEnhancements();
  }

  function bindEvents() {
    document.addEventListener('pointerdown', (event) => {
      const target = event.target;
      if (!target || !target.closest) return;
      markActivity(event);
      if (target.closest('#barMods')) {
        const chip = target.closest('.bar-mod[data-module]');
        const b = barSettings();
        if (chip && b && b.enabled) {
          dragInfo = {
            id: chip.dataset.module,
            before: Array.isArray(b.modules) ? b.modules.slice() : [],
            x: event.screenX,
            y: event.screenY,
            moved: false,
          };
        }
      } else if (overflowOpen && !target.closest('.oi-bar-more') && !target.closest('.oi-bar-overflow')) {
        overflowOpen = false;
        applyBarEnhancements();
      }
      if (target.closest('#barSeal') && event.button === 0) {
        const b = barSettings();
        if (b && !b.locked) sealInfo = { x: event.screenX, y: event.screenY, moved: false };
      }
    }, true);

    window.addEventListener('pointermove', (event) => {
      if (dragInfo && !dragInfo.moved && Math.hypot(event.screenX - dragInfo.x, event.screenY - dragInfo.y) > 8) dragInfo.moved = true;
      if (sealInfo && !sealInfo.moved && Math.hypot(event.screenX - sealInfo.x, event.screenY - sealInfo.y) > 4) sealInfo.moved = true;
    }, true);

    window.addEventListener('pointerup', () => {
      if (dragInfo) {
        const info = dragInfo;
        dragInfo = null;
        setTimeout(() => afterChipDrop(info), 0);
      }
      if (sealInfo) {
        const info = sealInfo;
        sealInfo = null;
        setTimeout(() => afterSealDrop(info), 0);
      }
    }, true);

    window.addEventListener('pointercancel', () => {
      dragInfo = null;
      sealInfo = null;
    }, true);

    window.addEventListener('blur', () => {
      dragInfo = null;
      sealInfo = null;
      pointerInside = false;
      lastActivityAt = Date.now();
    });

    document.addEventListener('pointerleave', () => {
      pointerInside = false;
      lastActivityAt = Date.now();
    });
    document.addEventListener('mouseleave', () => {
      pointerInside = false;
      lastActivityAt = Date.now();
    });
    if (document.documentElement) {
      document.documentElement.addEventListener('pointerleave', () => {
        pointerInside = false;
        lastActivityAt = Date.now();
      });
      document.documentElement.addEventListener('mouseleave', () => {
        pointerInside = false;
        lastActivityAt = Date.now();
      });
    }
    document.addEventListener('mouseout', (event) => {
      if (!event.relatedTarget) {
        pointerInside = false;
        lastActivityAt = Date.now();
      }
    });
    ['pointermove', 'pointerenter', 'pointerdown', 'wheel', 'focusin'].forEach((type) => {
      document.addEventListener(type, markActivity, true);
    });

    document.addEventListener('keydown', (event) => {
      lastActivityAt = Date.now();
      if (isCancelKey(event.key)) {
        if (dragInfo || sealInfo) {
          event.preventDefault();
          dragInfo = null;
          sealInfo = null;
          try {
            window.dispatchEvent(new Event('blur'));
          } catch (err) {
            /* ignore */
          }
          if (typeof barHint === 'function') barHint('Drag cancelled.');
          return;
        }
        if (overflowOpen) {
          overflowOpen = false;
          applyBarEnhancements();
        }
        return;
      }
      const active = document.activeElement;
      const inBar = active && active.closest && active.closest('#barMods');
      if (inBar && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) {
        const host = OI.byId('barMods');
        if (!host) return;
        const chips = Array.from(host.querySelectorAll('.bar-mod[data-module]:not(.oi-bar-overflowed)'));
        const cur = chips.indexOf(active.closest('.bar-mod[data-module]'));
        if (cur < 0) return;
        event.preventDefault();
        const next = nextChipIndex(cur, chips.length, event.key);
        if (next >= 0 && chips[next]) chips[next].focus();
      }
    }, true);

    document.addEventListener('click', (event) => {
      const target = event.target && event.target.closest ? event.target : null;
      if (!target) return;
      const rename = target.closest('[data-oi-rename]');
      if (rename) {
        event.preventDefault();
        const row = rename.closest('li.saved-row');
        if (row) startPresetRename(row, rename.dataset.oiRename);
        return;
      }
      const dup = target.closest('[data-oi-dup]');
      if (dup) {
        event.preventDefault();
        duplicatePresetById(dup.dataset.oiDup);
        return;
      }
      const more = target.closest('[data-oi-more]');
      if (more) {
        event.preventDefault();
        const id = more.dataset.oiMore;
        overflowOpen = false;
        if (barEnabled()) {
          if (typeof openModule === 'function') openModule(id);
        } else if (typeof setTab === 'function') {
          setTab(id);
        }
        applyBarEnhancements();
        return;
      }
      const snap = target.closest('[data-oi-snap]');
      if (snap) {
        event.preventDefault();
        snapDetachedModule(snap.dataset.oiSnapId, snap.dataset.oiSnap);
      }
    });

    window.addEventListener('resize', () => {
      if (prefs.singleRow) applyBarEnhancements();
    });
  }

  /* ---------- Wrap the app functions ---------- */

  function installWraps() {
    OI.wrap('renderBar', () => {
      applyBarEnhancements();
    });
    OI.wrap('updateBarLabels', () => {
      applyBarEnhancements();
    });
    OI.wrap('applyBarView', () => {
      applyBarEnhancements();
      maybeAutoClose();
    });
    OI.wrap('renderBarEditor', () => {
      ensureSettingsBox();
      ensureSnapButtons();
    });
    OI.wrap('renderBarPosition', () => {
      ensureSnapButtons();
    });
    OI.wrap('renderBarPresets', () => {
      enhancePresets();
    });
    OI.wrap('renderDetachedSettings', () => {
      enhanceDetachedSettings();
    });

    const origPalette = window.paletteCommands;
    if (typeof origPalette === 'function') {
      window.paletteCommands = function () {
        const base = origPalette.apply(this, arguments) || [];
        try {
          const b = barSettings();
          const extra = palettePresetItems(b && b.presets, (id) => {
            if (typeof loadBarPreset === 'function') loadBarPreset(id);
          });
          return base.concat(extra);
        } catch (err) {
          return base;
        }
      };
    }
  }

  /* ---------- Start ---------- */

  function init() {
    orderUndo = OI.read(UNDO_KEY, null);
    if (!orderUndo || !Array.isArray(orderUndo.prev) || Date.now() - (Number(orderUndo.at) || 0) > UNDO_TTL) {
      orderUndo = null;
      OI.remove(UNDO_KEY);
    }
    installBarModuleText();
    installWraps();
    bindEvents();
    ensureSettingsBox();
    ensureSnapButtons();
    applyPrefsToShell();
    applyBarEnhancements();
    enhancePresets();
    enhanceDetachedSettings();
    if (ticker) clearInterval(ticker);
    ticker = setInterval(tickBar, 1000);
  }

  if (typeof document !== 'undefined' && document.getElementById && typeof OI.ready === 'function') OI.ready(init);
})();
