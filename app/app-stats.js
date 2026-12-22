'use strict';

/* Stats tab: a live summary of the data and counters on this device. */

let statsLastHtml = '';

function fmtStatDuration(ms) {
  const total = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
  return `${pad(Math.floor(total / 3600))}:${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
}

function statToast(text, kind) {
  if (window.OverlayOverhaulUI && typeof OverlayOverhaulUI.toast === 'function') OverlayOverhaulUI.toast(text, kind || '');
}

function statCard(title, rows) {
  const body = rows.map(([label, value]) => `<li><span>${esc(label)}</span><b>${esc(String(value))}</b></li>`).join('');
  return `<section class="group stats-card"><div class="group-title">${esc(title)}</div><ul class="stats-list">${body}</ul></section>`;
}

function statNoteWords(notes) {
  let total = 0;
  (notes || []).forEach((note) => {
    if (!note) return;
    if (window.OverlayOverhaul && typeof window.OverlayOverhaul.noteWordProgress === 'function') {
      const words = Number(window.OverlayOverhaul.noteWordProgress(note).words) || 0;
      total += words;
    } else if (typeof noteWordCount === 'function') {
      total += Number(noteWordCount(note)) || 0;
    }
  });
  return total;
}

function statsDayStreak(sessions) {
  if (window.OverlayOverhaul && typeof OverlayOverhaul.dayStreak === 'function') {
    try {
      return OverlayOverhaul.dayStreak(sessions, Date.now());
    } catch (err) {
      return 0;
    }
  }
  return 0;
}

function statsSparkline(sessions) {
  const days = window.OverlayOverhaul && typeof OverlayOverhaul.activitySparkline === 'function' ? OverlayOverhaul.activitySparkline(sessions, Date.now()) : [];
  if (!days.length) return '';
  const max = Math.max(1, ...days.map((day) => Number(day.hours) || 0));
  const barW = 16;
  const gap = 8;
  const height = 44;
  const width = days.length * barW + (days.length - 1) * gap;
  const bars = days
    .map((day, index) => {
      const hours = Number(day.hours) || 0;
      const h = hours > 0 ? Math.max(3, Math.round((hours / max) * (height - 3))) : 1;
      const x = index * (barW + gap);
      return `<rect x="${x}" y="${height - h}" width="${barW}" height="${h}" rx="2" fill="currentColor" opacity="${hours > 0 ? '0.85' : '0.25'}"><title>${esc(day.day)}: ${esc(String(hours))} h</title></rect>`;
    })
    .join('');
  const total = Math.round(days.reduce((sum, day) => sum + (Number(day.hours) || 0), 0) * 10) / 10;
  return `<div class="ov-stats-spark"><svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="Saved stopwatch hours in the last 7 days: ${esc(String(total))} hours total">${bars}</svg><span class="item-meta">Last 7 days: ${esc(String(total))} h in saved runs</span></div>`;
}

function statsFolderRows(notes, folders) {
  if (window.OverlayOverhaul && typeof OverlayOverhaul.notesPerFolder === 'function') {
    try {
      return OverlayOverhaul.notesPerFolder(notes, folders || [])
        .filter((row) => row.count > 0)
        .sort((a, b) => b.count - a.count)
        .slice(0, 8)
        .map((row) => [row.name, String(row.count)]);
    } catch (err) {
      return [];
    }
  }
  return [];
}

/* ---------- v2.23: focus goals, daily ring and snapshot history ---------- */

function statsHoursText(hours) {
  const n = Math.round((Number(hours) || 0) * 100) / 100;
  return String(n);
}

function goalProgress(value, goal) {
  const v = Math.max(0, Number(value) || 0);
  const g = Number(goal) || 0;
  if (g <= 0) return { pct: 0, fill: 0, value: v, goal: 0 };
  const pct = Math.round((v / g) * 100);
  return { pct, fill: Math.max(0, Math.min(100, pct)), value: v, goal: g };
}

function goalRingOffset(pct, radius) {
  const r = Math.max(1, Number(radius) || 26);
  const circumference = 2 * Math.PI * r;
  const fill = Math.max(0, Math.min(100, Number(pct) || 0));
  return {
    circumference: Math.round(circumference * 100) / 100,
    offset: Math.round(circumference * (1 - fill / 100) * 100) / 100,
  };
}

function statsFocusDays(sessions, now) {
  const api = typeof window !== 'undefined' ? window.OverlayOverhaul : null;
  if (api && typeof api.activitySparkline === 'function') {
    try {
      const days = api.activitySparkline(sessions, now);
      if (Array.isArray(days) && days.length) return days;
    } catch (err) {
      /* fall through to an empty list */
    }
  }
  return [];
}

function statsFocusSummary(sessions, now) {
  const days = statsFocusDays(sessions, now);
  const total = Math.round(days.reduce((sum, day) => sum + (Number(day.hours) || 0), 0) * 10) / 10;
  const today = days.length ? Number(days[days.length - 1].hours) || 0 : 0;
  return { days, total, today };
}

function normalizeSnapshotList(list) {
  const out = [];
  (Array.isArray(list) ? list : []).forEach((entry) => {
    if (!entry || typeof entry !== 'object') return;
    if (typeof entry.day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(entry.day)) return;
    const num = (value) => Math.max(0, Math.floor(Number(value) || 0));
    const next = { day: entry.day, notes: num(entry.notes), timersDone: num(entry.timersDone), focusMin: num(entry.focusMin) };
    const at = out.findIndex((row) => row.day === next.day);
    if (at >= 0) out[at] = next;
    else out.push(next);
  });
  out.sort((a, b) => a.day.localeCompare(b.day));
  return out.slice(-14);
}

/* Put today's snapshot in the history: replace today's row or add a new day. */
function recordDailySnapshot(snapshots, snapshot) {
  const list = normalizeSnapshotList(snapshots);
  if (!snapshot || typeof snapshot !== 'object' || typeof snapshot.day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(snapshot.day)) return list;
  return normalizeSnapshotList(list.concat([snapshot]));
}

function snapshotDeltas(previous, current) {
  if (!previous || !current || typeof previous !== 'object' || typeof current !== 'object') return null;
  const num = (value) => Math.max(0, Math.floor(Number(value) || 0));
  return {
    notes: num(current.notes) - num(previous.notes),
    timersDone: num(current.timersDone) - num(previous.timersDone),
    focusMin: num(current.focusMin) - num(previous.focusMin),
  };
}

function deltaLabel(value, one, many) {
  const n = Math.round(Number(value) || 0);
  if (n === 0) return 'same';
  const label = Math.abs(n) === 1 ? one : many || `${one}s`;
  return `${n > 0 ? '+' : ''}${n} ${label}`;
}

function statsTodaySnapshot(sessions, now) {
  const base = now === undefined ? new Date() : new Date(now);
  const two = (value) => (value < 10 ? `0${value}` : String(value));
  const day = `${base.getFullYear()}-${two(base.getMonth() + 1)}-${two(base.getDate())}`;
  const focus = statsFocusSummary(sessions, base);
  return {
    day,
    notes: typeof state !== 'undefined' && state.notes && Array.isArray(state.notes) ? state.notes.length : 0,
    timersDone: typeof state !== 'undefined' && state.stats ? Math.max(0, Math.floor(Number(state.stats.timersDone) || 0)) : 0,
    focusMin: Math.round(focus.today * 60),
  };
}

/* Keep today's row up to date in state.stats.snapshots. Saves only on a change. */
function syncDailySnapshots() {
  if (typeof state === 'undefined' || !state) return [];
  const stats = state.stats && typeof state.stats === 'object' ? state.stats : {};
  const before = normalizeSnapshotList(stats.snapshots);
  const sessions = typeof sw !== 'undefined' && sw && Array.isArray(sw.sessions) ? sw.sessions : [];
  const next = recordDailySnapshot(before, statsTodaySnapshot(sessions, Date.now()));
  if (JSON.stringify(next) !== JSON.stringify(before) || !Array.isArray(stats.snapshots)) {
    state.stats = Object.assign({}, stats, { snapshots: next });
    if (typeof save === 'function') save();
  }
  return next;
}

function statsSummaryText() {
  const sessions = Array.isArray(sw.sessions) ? sw.sessions : [];
  const savedMs = sessions.reduce((sum, run) => sum + Math.max(0, Number(run.total) || 0), 0);
  const notes = Array.isArray(state.notes) ? state.notes : [];
  const folders = Array.isArray(state.noteFolders) ? state.noteFolders : [];
  const lists = state.check && Array.isArray(state.check.lists) ? state.check.lists : [];
  const listItems = lists.reduce((sum, list) => sum + (Array.isArray(list.items) ? list.items.length : 0), 0);
  const doneItems = lists.reduce((sum, list) => sum + (Array.isArray(list.items) ? list.items.filter((item) => item.done).length : 0), 0);
  const timers = Array.isArray(state.timers) ? state.timers : [];
  const running = timers.filter((item) => item && item.running).length;
  const reminders = Array.isArray(state.reminders) ? state.reminders : [];
  const pending = reminders.filter((item) => item && !item.done).length;
  const streak = statsDayStreak(sessions);
  return [
    'Overlay stats',
    `Notes: ${notes.length} (${statNoteWords(notes)} words)`,
    `Folders: ${folders.length}`,
    `Checklists: ${lists.length} (${doneItems} of ${listItems} items done)`,
    `Timers: ${timers.length} (${running} running)`,
    `Reminders pending: ${pending}`,
    `Stopwatch saved time: ${fmtStatDuration(savedMs)} (${sessions.length} ${sessions.length === 1 ? 'run' : 'runs'})`,
    `Day streak: ${streak} ${streak === 1 ? 'day' : 'days'}`,
  ].join('\n');
}

async function exportStatsCsv() {
  const csv = window.OverlayOverhaul && typeof OverlayOverhaul.statsCsv === 'function' ? OverlayOverhaul.statsCsv(state) : '';
  if (!csv) {
    statToast('No stats to export.', 'bad');
    return;
  }
  const day = new Date().toISOString().slice(0, 10);
  const name = `overlay-stats-${day}.csv`;
  try {
    if (typeof Blob === 'function' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = name;
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      statToast(`Exported ${name}.`, 'good');
      return;
    }
  } catch (err) {
    /* fall back to the clipboard below */
  }
  const ok = typeof copyNoteText === 'function' ? await copyNoteText(csv) : false;
  statToast(ok ? 'Stats copied as CSV.' : 'Could not export the CSV.', ok ? 'good' : 'bad');
}

async function copyStatsSummary() {
  const text = statsSummaryText();
  const ok = typeof copyNoteText === 'function' ? await copyNoteText(text) : false;
  statToast(ok ? 'Stats copied.' : 'Could not copy the stats.', ok ? 'good' : 'bad');
}

function onStatsGridChange(event) {
  const target = event.target;
  if (!target || !target.id) return;
  if (target.id !== 'ovGoalDaily' && target.id !== 'ovGoalWeekly') return;
  const daily = target.id === 'ovGoalDaily';
  const key = daily ? 'focusGoalDaily' : 'focusGoalWeekly';
  const max = daily ? 24 : 168;
  const step = daily ? 0.25 : 0.5;
  const fallback = daily ? 2 : 10;
  const raw = Number(target.value);
  const value = Number.isFinite(raw) && String(target.value).trim() !== '' ? Math.max(0, Math.min(max, Math.round(raw / step) * step)) : fallback;
  const base = state.stats && typeof state.stats === 'object' ? state.stats : {};
  state.stats = Object.assign({}, base, { [key]: value });
  if (typeof save === 'function') save();
  renderStats();
  statToast(daily ? 'Daily focus goal saved.' : 'Weekly focus goal saved.', 'good');
}

function initStatsExtras() {
  const panel = $('panel-stats');
  const grid = $('statsBody');
  if (!panel || !grid || !grid.parentNode) return;
  if (!grid.dataset.goalBound) {
    grid.dataset.goalBound = '1';
    grid.addEventListener('change', onStatsGridChange);
  }
  if ($('ovStatsActions')) return;
  const bar = document.createElement('div');
  bar.className = 'actions tight ov-stats-actions';
  bar.id = 'ovStatsActions';
  const csvBtn = document.createElement('button');
  csvBtn.type = 'button';
  csvBtn.className = 'btn';
  csvBtn.id = 'ovStatsCsv';
  csvBtn.textContent = 'Export CSV';
  const copyBtn = document.createElement('button');
  copyBtn.type = 'button';
  copyBtn.className = 'btn';
  copyBtn.id = 'ovStatsCopy';
  copyBtn.textContent = 'Copy summary';
  bar.append(csvBtn, copyBtn);
  grid.parentNode.insertBefore(bar, grid);
  csvBtn.addEventListener('click', exportStatsCsv);
  copyBtn.addEventListener('click', copyStatsSummary);
}

/* ---------- v2.23 Good/Great ideas: planner, notes health, checklist deadlines, milestones ---------- */

const STAT_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const STAT_MILESTONES = [5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000];

function statsPad2(value) {
  const n = Math.max(0, Math.floor(Number(value) || 0));
  return n < 10 ? `0${n}` : String(n);
}

function statsDayKey(date) {
  const d = date instanceof Date ? date : new Date(date == null ? Date.now() : date);
  return `${d.getFullYear()}-${statsPad2(d.getMonth() + 1)}-${statsPad2(d.getDate())}`;
}

function statsShort(text, max) {
  const value = String(text == null ? '' : text).replace(/\s+/g, ' ').trim();
  const cap = Math.max(4, Math.floor(Number(max) || 26));
  return value.length > cap ? `${value.slice(0, cap - 1)}…` : value;
}

function statsNoteSource(note) {
  if (!note || typeof note !== 'object') return '';
  return `${note.title || ''} ${note.text || ''}`;
}

function statsWalkBlocks(list, fn, depth) {
  const level = Number(depth) || 0;
  if (!Array.isArray(list) || level > 12) return;
  list.forEach((block) => {
    if (!block || typeof block !== 'object') return;
    fn(block);
    if (Array.isArray(block.blocks)) statsWalkBlocks(block.blocks, fn, level + 1);
    if (Array.isArray(block.columns)) {
      block.columns.forEach((col) => {
        if (col && Array.isArray(col.blocks)) statsWalkBlocks(col.blocks, fn, level + 1);
      });
    }
  });
}

function statsMinutesLabel(ms) {
  const total = Math.max(0, Math.round((Number(ms) || 0) / 1000));
  if (total < 60) return `${total} s`;
  const minutes = Math.round(total / 60);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${minutes} min`;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}

/* Most-used timer duration across finished-timer history and the timer list. */
function statsMostUsedDuration(timers, history) {
  const buckets = new Map();
  const add = (ms) => {
    const value = Math.max(0, Number(ms) || 0);
    if (value < 1000) return;
    const minutes = Math.max(1, Math.round(value / 60000));
    buckets.set(minutes, (buckets.get(minutes) || 0) + 1);
  };
  (Array.isArray(history) ? history : []).forEach((entry) => add(entry && entry.duration));
  (Array.isArray(timers) ? timers : []).forEach((item) => add(item && item.duration));
  let best = null;
  buckets.forEach((count, minutes) => {
    if (!best || count > best.count || (count === best.count && minutes > best.minutes)) best = { minutes, count };
  });
  if (!best) return null;
  return { minutes: best.minutes, ms: best.minutes * 60000, count: best.count, label: statsMinutesLabel(best.minutes * 60000) };
}

const STAT_TAG_RE = /(^|\s)#([a-zA-Z][a-zA-Z0-9_-]{0,30})/g;

function statsNoteTags(note) {
  const text = statsNoteSource(note);
  const seen = new Set();
  const out = [];
  let m;
  STAT_TAG_RE.lastIndex = 0;
  while ((m = STAT_TAG_RE.exec(text))) {
    const tag = m[2].toLowerCase();
    if (!seen.has(tag)) {
      seen.add(tag);
      out.push(tag);
    }
  }
  return out;
}

function statsTopTags(notes, limit) {
  const counts = new Map();
  (Array.isArray(notes) ? notes : []).forEach((note) => {
    statsNoteTags(note).forEach((tag) => counts.set(tag, (counts.get(tag) || 0) + 1));
  });
  const cap = Math.max(1, Math.floor(Number(limit) || 5));
  return Array.from(counts.entries())
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag))
    .slice(0, cap);
}

function statsLargestNotes(notes, limit) {
  const cap = Math.max(1, Math.floor(Number(limit) || 3));
  return (Array.isArray(notes) ? notes : [])
    .filter((note) => note && typeof note === 'object')
    .map((note) => ({ id: note.id, title: note.title || 'Untitled note', words: statNoteWords([note]) }))
    .filter((row) => row.words > 0)
    .sort((a, b) => b.words - a.words || a.title.localeCompare(b.title))
    .slice(0, cap);
}

/* Notes not edited or created in the last N days. */
function statsStaleNotes(notes, now, days) {
  const current = now === undefined ? Date.now() : new Date(now).getTime();
  const limitDays = Math.max(1, Math.floor(Number(days) || 30));
  const cutoff = current - limitDays * 86400000;
  const out = [];
  (Array.isArray(notes) ? notes : []).forEach((note) => {
    if (!note || typeof note !== 'object') return;
    const times = [Date.parse(note.updatedAt || ''), Date.parse(note.createdAt || '')].filter((n) => Number.isFinite(n));
    if (!times.length) return;
    const last = Math.max.apply(null, times);
    if (last < cutoff) out.push({ id: note.id, title: note.title || 'Untitled note', lastAt: last, days: Math.floor((current - last) / 86400000) });
  });
  return out.sort((a, b) => a.lastAt - b.lastAt);
}

function statsNoteImageCount(note) {
  let count = 0;
  statsWalkBlocks(note && note.blocks, (block) => {
    if (block.type === 'image') count += 1;
  });
  return count;
}

function statsNotesWithImages(notes) {
  let noteCount = 0;
  let images = 0;
  (Array.isArray(notes) ? notes : []).forEach((note) => {
    const n = statsNoteImageCount(note);
    if (n > 0) {
      noteCount += 1;
      images += n;
    }
  });
  return { notes: noteCount, images };
}

const STAT_WIKI_RE = /\[\[([^\[\]]{1,160})\]\]/g;

function statsLinkTargets(text) {
  const out = [];
  let m;
  STAT_WIKI_RE.lastIndex = 0;
  while ((m = STAT_WIKI_RE.exec(String(text || '')))) {
    const target = m[1].split('|')[0].split('#')[0].trim().toLowerCase();
    if (target) out.push(target);
  }
  return out;
}

/* Notes with no wiki link to another note and no wiki link from another note. */
function statsOrphanNotes(notes) {
  const list = (Array.isArray(notes) ? notes : []).filter((note) => note && typeof note === 'object');
  const byTitle = new Map();
  list.forEach((note) => {
    const title = String(note.title || '').trim().toLowerCase();
    if (title && !byTitle.has(title)) byTitle.set(title, note.id);
  });
  const outgoing = new Map();
  const incoming = new Map();
  list.forEach((note) => {
    outgoing.set(note.id, new Set());
    incoming.set(note.id, new Set());
  });
  list.forEach((note) => {
    statsLinkTargets(statsNoteSource(note)).forEach((target) => {
      const id = byTitle.get(target);
      if (!id || id === note.id) return;
      outgoing.get(note.id).add(id);
      incoming.get(id).add(note.id);
    });
  });
  return list
    .filter((note) => outgoing.get(note.id).size === 0 && incoming.get(note.id).size === 0)
    .map((note) => ({ id: note.id, title: note.title || 'Untitled note' }));
}

function statsChecklistDue(checks, now) {
  const base = now === undefined ? new Date() : new Date(now);
  const today = statsDayKey(base);
  const tomorrow = statsDayKey(new Date(base.getFullYear(), base.getMonth(), base.getDate() + 1));
  const out = { today, tomorrow, overdue: 0, dueToday: 0, dueTomorrow: 0, overdueItems: [] };
  const lists = checks && Array.isArray(checks.lists) ? checks.lists : [];
  lists.forEach((list) => {
    if (!list || list.archived) return;
    (Array.isArray(list.items) ? list.items : []).forEach((item) => {
      if (!item || item.done) return;
      const due = /^\d{4}-\d{2}-\d{2}$/.test(String(item.due || '')) ? item.due : '';
      if (!due) return;
      if (due < today) {
        out.overdue += 1;
        out.overdueItems.push({ text: item.text || 'Item', list: list.title || '', due });
      } else if (due === today) out.dueToday += 1;
      else if (due === tomorrow) out.dueTomorrow += 1;
    });
  });
  return out;
}

function statsZoneCompletion(checks) {
  const lists = checks && Array.isArray(checks.lists) ? checks.lists : [];
  let zones = 0;
  let completed = 0;
  let items = 0;
  let done = 0;
  const rows = [];
  lists.forEach((list) => {
    if (!list || list.archived || !Array.isArray(list.zones) || !list.zones.length) return;
    const byZone = new Map();
    list.zones.forEach((zone) => {
      if (zone && zone.id) byZone.set(zone.id, { title: zone.title || 'Zone', total: 0, done: 0 });
    });
    (Array.isArray(list.items) ? list.items : []).forEach((item) => {
      const zone = item && byZone.get(item.zone);
      if (!zone) return;
      zone.total += 1;
      if (item.done) zone.done += 1;
    });
    let listZones = 0;
    let listDone = 0;
    byZone.forEach((zone) => {
      if (!zone.total) return;
      listZones += 1;
      zones += 1;
      items += zone.total;
      done += zone.done;
      if (zone.done === zone.total) {
        completed += 1;
        listDone += 1;
      }
    });
    if (listZones) rows.push({ title: list.title || 'Checklist', zones: listZones, completed: listDone, pct: Math.round((listDone / listZones) * 100) });
  });
  return {
    zones,
    completed,
    items,
    done,
    pct: zones ? Math.round((completed / zones) * 100) : 0,
    itemPct: items ? Math.round((done / items) * 100) : 0,
    rows,
  };
}

function statsNextMilestone(count) {
  const n = Math.max(0, Math.floor(Number(count) || 0));
  let next = STAT_MILESTONES.find((m) => m > n);
  if (!next) next = (Math.floor(n / 5000) + 1) * 5000;
  let prev = 0;
  STAT_MILESTONES.forEach((m) => {
    if (m <= n) prev = m;
  });
  const span = Math.max(1, next - prev);
  return { next, left: next - n, prev, pct: Math.min(100, Math.max(0, Math.round(((n - prev) / span) * 100))) };
}

function statsNextAlarmAt(alarm, now) {
  const match = /^(\d{2}):(\d{2})$/.exec(String((alarm && alarm.time) || ''));
  if (!match) return Infinity;
  const base = now === undefined ? new Date() : new Date(now);
  const date = new Date(base.getFullYear(), base.getMonth(), base.getDate(), Number(match[1]), Number(match[2]), 0, 0);
  if (date.getTime() <= base.getTime()) date.setDate(date.getDate() + 1);
  const days = Array.isArray(alarm.days) ? alarm.days : [];
  if (days.length) {
    let guard = 0;
    while (!days.includes(date.getDay()) && guard < 8) {
      date.setDate(date.getDate() + 1);
      guard += 1;
    }
    if (guard >= 8) return Infinity;
  }
  return date.getTime();
}

/* Seven day buckets (today to today + 6) with reminders, alarms, scheduled timers and checklist due dates. */
function statsPlannerBuckets(data, now) {
  const source = data && typeof data === 'object' ? data : {};
  const base = now === undefined ? new Date() : new Date(now);
  const start = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  const buckets = [];
  const index = new Map();
  for (let i = 0; i < 7; i += 1) {
    const day = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    const key = statsDayKey(day);
    const label = i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : `${STAT_WEEKDAYS[day.getDay()]} ${day.getDate()}`;
    const bucket = { key, date: day, label, weekday: day.getDay(), items: [] };
    buckets.push(bucket);
    index.set(key, bucket);
  }
  const push = (at, kind, label, time) => {
    if (!Number.isFinite(at)) return;
    const d = new Date(at);
    const bucket = index.get(statsDayKey(d));
    if (!bucket) return;
    bucket.items.push({ kind, label: statsShort(label, 34), time: time || `${statsPad2(d.getHours())}:${statsPad2(d.getMinutes())}` });
  };
  (Array.isArray(source.reminders) ? source.reminders : []).forEach((reminder) => {
    if (!reminder || reminder.done || !reminder.nextDue) return;
    const at = Date.parse(reminder.nextDue);
    if (!Number.isFinite(at)) return;
    if (at < base.getTime()) buckets[0].items.push({ kind: 'Reminder', label: statsShort(reminder.text || 'Reminder', 34), time: 'Overdue' });
    else push(at, 'Reminder', reminder.text || 'Reminder', '');
  });
  (Array.isArray(source.alarms) ? source.alarms : []).forEach((alarm) => {
    if (!alarm || !alarm.enabled || alarm.paused) return;
    push(statsNextAlarmAt(alarm, base), 'Alarm', alarm.label || alarm.note || `Alarm ${alarm.time || ''}`, alarm.time || '');
  });
  (Array.isArray(source.schedule) ? source.schedule : []).forEach((entry) => {
    if (!entry || entry.enabled === false) return;
    const match = /^(\d{2}):(\d{2})$/.exec(String(entry.time || ''));
    if (!match) return;
    const days = Array.isArray(entry.days) ? entry.days.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6) : [];
    buckets.forEach((bucket) => {
      if (days.length && days.length < 7 && !days.includes(bucket.weekday)) return;
      const at = new Date(bucket.date.getFullYear(), bucket.date.getMonth(), bucket.date.getDate(), Number(match[1]), Number(match[2]), 0, 0).getTime();
      if (at < base.getTime()) return;
      bucket.items.push({ kind: 'Timer', label: statsShort(entry.note || `${Number(entry.minutes) || 0} min timer`, 34), time: `${match[1]}:${match[2]}` });
    });
  });
  const lists = source.checks && Array.isArray(source.checks.lists) ? source.checks.lists : [];
  lists.forEach((list) => {
    if (!list || list.archived) return;
    (Array.isArray(list.items) ? list.items : []).forEach((item) => {
      if (!item || item.done) return;
      const due = /^\d{4}-\d{2}-\d{2}$/.test(String(item.due || '')) ? item.due : '';
      const bucket = due ? index.get(due) : null;
      if (!bucket) return;
      bucket.items.push({
        kind: 'Checklist',
        label: statsShort(item.text || 'Item', 34),
        time: /^\d{2}:\d{2}$/.test(String(item.dueTime || '')) ? item.dueTime : '00:00',
      });
    });
  });
  buckets.forEach((bucket) => {
    const rank = (item) => (item.time === 'Overdue' ? '' : String(item.time || ''));
    bucket.items.sort((a, b) => rank(a).localeCompare(rank(b)) || a.kind.localeCompare(b.kind) || a.label.localeCompare(b.label));
  });
  return buckets;
}

function statsPlannerRows(buckets) {
  return (Array.isArray(buckets) ? buckets : []).map((bucket) => {
    const items = Array.isArray(bucket.items) ? bucket.items : [];
    if (!items.length) return [bucket.label, '—'];
    const first = items[0];
    const head = first.time === 'Overdue' ? 'Overdue · ' : first.time && first.time !== '00:00' ? `${first.time} ` : '';
    const more = items.length > 1 ? ` +${items.length - 1}` : '';
    return [bucket.label, `${head}${first.kind}: ${first.label}${more}`];
  });
}

function statsHtml() {
  const sessions = Array.isArray(sw.sessions) ? sw.sessions : [];
  const savedMs = sessions.reduce((sum, run) => sum + Math.max(0, Number(run.total) || 0), 0);
  const bestMs = sessions.reduce((best, run) => Math.max(best, Math.max(0, Number(run.total) || 0)), 0);
  const avgMs = sessions.length ? savedMs / sessions.length : 0;
  const historyLaps = sessions.reduce((sum, run) => sum + Math.max(0, Number(run.laps) || 0), 0);
  const streak = statsDayStreak(sessions);
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const todayEnd = todayStart + 86400000 - 1;
  const timers = Array.isArray(state.timers) ? state.timers : [];
  const activeTimers = timers.filter((item) => item.running).length;
  const pausedTimers = timers.filter((item) => !item.running && timerLeft(item) > 0).length;
  const doneTimers = timers.filter((item) => !item.running && timerLeft(item) <= 0).length;
  const alarms = Array.isArray(state.alarms) ? state.alarms : [];
  const nextAlarm = alarms
    .filter((alarm) => alarm.enabled)
    .map((alarm) => ({ alarm, at: nextAlarmMs(alarm) }))
    .filter((entry) => Number.isFinite(entry.at))
    .sort((a, b) => a.at - b.at)[0];
  const reminders = Array.isArray(state.reminders) ? state.reminders : [];
  const pendingReminders = reminders.filter((item) => !item.done).length;
  const dueToday = reminders.filter((item) => {
    if (item.done || !item.nextDue) return false;
    const at = new Date(item.nextDue).getTime();
    return at >= todayStart && at <= todayEnd;
  }).length;
  const lists = state.check && Array.isArray(state.check.lists) ? state.check.lists : [];
  const listItems = lists.reduce((sum, list) => sum + (Array.isArray(list.items) ? list.items.length : 0), 0);
  const doneItems = lists.reduce((sum, list) => sum + (Array.isArray(list.items) ? list.items.filter((item) => item.done).length : 0), 0);
  const savedCopies = state.check && Array.isArray(state.check.saved) ? state.check.saved.length : 0;
  const notes = Array.isArray(state.notes) ? state.notes : [];
  const pinnedNotes = notes.filter((note) => note.pinned).length;
  const noteWords = statNoteWords(notes);
  const folders = Array.isArray(state.noteFolders) ? state.noteFolders : [];
  const folderRows = statsFolderRows(notes, folders);
  const spark = statsSparkline(sessions);
  const calc = state.calc || {};
  const depthLines = Array.isArray(calc.entries) ? calc.entries.length : 0;
  const simpleLines = calc.simple && Array.isArray(calc.simple.entries) ? calc.simple.entries.length : 0;
  const sheets = Array.isArray(calc.sheets) ? calc.sheets.length : 0;
  const stats = state.stats || {};
  const snapshots = syncDailySnapshots();
  const focus = statsFocusSummary(sessions, now);
  const rawDaily = Number.isFinite(Number(stats.focusGoalDaily)) ? Number(stats.focusGoalDaily) : 2;
  const rawWeekly = Number.isFinite(Number(stats.focusGoalWeekly)) ? Number(stats.focusGoalWeekly) : 10;
  const dailyP = goalProgress(focus.today, rawDaily);
  const weeklyP = goalProgress(focus.total, rawWeekly);
  const dailyRing = goalRingOffset(dailyP.fill, 26);
  const goalText = (p) => (p.goal > 0 ? `${statsHoursText(p.value)} h of ${statsHoursText(p.goal)} h · ${p.pct}%` : `${statsHoursText(p.value)} h · no goal`);
  const ringLabel = dailyP.goal > 0 ? `Daily focus: ${statsHoursText(dailyP.value)} h of ${statsHoursText(dailyP.goal)} h, ${dailyP.pct}%` : `Daily focus: ${statsHoursText(dailyP.value)} h, no goal set`;
  const goalsCard = `<section class="group stats-card ov-focus-goals" id="ovFocusGoals">
      <div class="group-title">Focus goals</div>
      <div class="ov-goal-row">
        <svg class="ov-goal-ring" viewBox="0 0 64 64" width="60" height="60" role="img" aria-label="${esc(ringLabel)}">
          <circle class="ov-goal-track" cx="32" cy="32" r="26" />
          <circle class="ov-goal-fill" cx="32" cy="32" r="26" stroke-dasharray="${dailyRing.circumference}" stroke-dashoffset="${dailyRing.offset}" transform="rotate(-90 32 32)" />
        </svg>
        <div class="grow ov-goal-body">
          <div class="ov-goal-line"><b>Today</b> ${esc(goalText(dailyP))}</div>
          <label class="ov-goal-edit"><span>Daily goal</span><input id="ovGoalDaily" type="number" min="0" max="24" step="0.25" value="${esc(String(rawDaily))}" aria-label="Daily focus goal in hours" /> h</label>
        </div>
      </div>
      <div class="ov-goal-row ov-goal-week">
        <div class="grow ov-goal-body">
          <div class="ov-goal-line"><b>Last 7 days</b> ${esc(goalText(weeklyP))}</div>
          <div class="ov-goal-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${weeklyP.fill}" aria-label="Weekly focus goal progress"><span style="width:${weeklyP.fill}%"></span></div>
          <label class="ov-goal-edit"><span>Weekly goal</span><input id="ovGoalWeekly" type="number" min="0" max="168" step="0.5" value="${esc(String(rawWeekly))}" aria-label="Weekly focus goal in hours" /> h</label>
        </div>
      </div>
      <p class="setting-hint">Focus time comes from saved stopwatch runs.</p>
    </section>`;
  const lastSnap = snapshots.length ? snapshots[snapshots.length - 1] : null;
  let previousSnap = null;
  if (lastSnap) {
    for (let i = snapshots.length - 2; i >= 0; i -= 1) {
      if (snapshots[i].day < lastSnap.day) {
        previousSnap = snapshots[i];
        break;
      }
    }
  }
  const change = previousSnap && lastSnap ? snapshotDeltas(previousSnap, lastSnap) : null;
  const changeRows = change
    ? [
        ['Notes', deltaLabel(change.notes, 'note', 'notes')],
        ['Timers done', deltaLabel(change.timersDone, 'timer', 'timers')],
        ['Focus', change.focusMin === 0 ? 'same' : deltaLabel(change.focusMin, 'min', 'min')],
      ]
    : [];
  const changeCard = change
    ? `<section class="group stats-card ov-daily-change" id="ovDailyChange"><div class="group-title">Daily change</div><ul class="stats-list">${changeRows.map(([label, value]) => `<li><span>${esc(label)}</span><b>${esc(value)}</b></li>`).join('')}</ul><p class="setting-hint">Compared with ${esc(previousSnap.day)}.</p></section>`
    : `<section class="group stats-card ov-daily-change" id="ovDailyChange"><div class="group-title">Daily change</div><p class="setting-hint">No earlier snapshot yet. Deltas appear after a day.</p></section>`;

  /* v2.23 Good/Great ideas: timer duration, 7-day planner, notes health, checklist deadlines. */
  const readIdea = (key, fallback) => {
    try {
      return window.OverlayIdeasKit && typeof window.OverlayIdeasKit.read === 'function' ? window.OverlayIdeasKit.read(key, fallback) : fallback;
    } catch (err) {
      return fallback;
    }
  };
  const timerHistory = readIdea('timer_history', []);
  const mostUsed = statsMostUsedDuration(timers, timerHistory);
  const milestone = statsNextMilestone(stats.timersDone || 0);
  const timerRows = [
    ['Most-used duration', mostUsed ? `${mostUsed.label} · ${mostUsed.count}×` : 'No timers yet'],
    ['Next milestone', `${milestone.next} (${milestone.left} to go)`],
  ];
  const planner = statsPlannerBuckets({ reminders, alarms, checks: state.check, schedule: readIdea('timer_schedule', []) }, now);
  const plannerRows = statsPlannerRows(planner);
  const topTags = statsTopTags(notes, 3);
  const largestNotes = statsLargestNotes(notes, 3);
  const staleNotes = statsStaleNotes(notes, now.getTime(), 30);
  const orphanNotes = statsOrphanNotes(notes);
  const imageInfo = statsNotesWithImages(notes);
  const checkDue = statsChecklistDue(state.check, now);
  const zoneInfo = statsZoneCompletion(state.check);
  const checklistRows = [
    ['Overdue items', String(checkDue.overdue)],
    ['Due today', String(checkDue.dueToday)],
    ['Due tomorrow', String(checkDue.dueTomorrow)],
    ['Zones completed', zoneInfo.zones ? `${zoneInfo.completed} of ${zoneInfo.zones} (${zoneInfo.pct}%)` : 'No zones yet'],
    ['Zoned items done', zoneInfo.items ? `${zoneInfo.done} of ${zoneInfo.items} (${zoneInfo.itemPct}%)` : '—'],
  ];
  zoneInfo.rows.slice(0, 3).forEach((row) => checklistRows.push([`${statsShort(row.title, 18)} zones`, `${row.completed}/${row.zones}`]));
  const noteHealthRows = [['Top tags', topTags.length ? topTags.map((tag) => `#${tag.tag} (${tag.count})`).join(', ') : 'No tags']];
  for (let i = 0; i < 3; i += 1) {
    const row = largestNotes[i];
    noteHealthRows.push([`Largest #${i + 1}`, row ? `${statsShort(row.title, 22)} · ${row.words} w` : '—']);
  }
  noteHealthRows.push(
    ['Stale (30+ days)', String(staleNotes.length)],
    ['Orphan notes', String(orphanNotes.length)],
    ['Notes with images', `${imageInfo.notes} (${imageInfo.images} img)`]
  );

  if ($('statsTotal')) $('statsTotal').textContent = fmtStatDuration(savedMs);
  if ($('statsSub')) {
    $('statsSub').textContent = sessions.length
      ? `${sessions.length} saved ${sessions.length === 1 ? 'run' : 'runs'} · best ${fmtStopwatch(bestMs)} · average ${fmtStopwatch(avgMs)}`
      : 'No saved runs yet';
  }

  return [
    goalsCard,
    statCard('Today', [
      ['Next alarm', nextAlarm ? prettyTime(nextAlarm.alarm.time) : 'None'],
      ['Timers running', String(activeTimers)],
      ['Reminders due today', String(dueToday)],
      ['Checklist items done', `${doneItems} of ${listItems}`],
    ]),
    statCard('Next 7 days', plannerRows),
    changeCard,
    statCard('Counters', [
      ['Timers finished', String(stats.timersDone || 0)],
      ['Alarms rung', String(stats.alarmsFired || 0)],
      ['Reminders completed', String(stats.remindersDone || 0)],
      ['Notes added', String(stats.notesAdded || 0)],
    ]),
    statCard('Timers', timerRows),
    statCard('Stopwatch', [
      ['Saved runs', String(sessions.length)],
      ['Total time', fmtStatDuration(savedMs)],
      ['Best run', fmtStopwatch(bestMs)],
      ['Laps in saved runs', String(historyLaps)],
      ['Day streak', `${streak} ${streak === 1 ? 'day' : 'days'}`],
    ]),
    `<section class="group stats-card"><div class="group-title">Last 7 days</div>${spark || '<p class="setting-hint">No saved runs yet.</p>'}</section>`,
    statCard('Checklists', checklistRows),
    statCard('Library', [
      ['Notes', `${notes.length}${pinnedNotes ? ` (${pinnedNotes} pinned)` : ''}`],
      ['Words in notes', String(noteWords)],
      ['Folders', String(folders.length)],
      ['Timer presets', String((state.timerPresets || []).length)],
      ['Checklists', String(lists.length)],
      ['Saved lists', String(savedCopies)],
      ['Calc lines', String(depthLines + simpleLines)],
      ['Saved sheets', String(sheets)],
      ['Timers on the list', `${timers.length}${pausedTimers ? ` (${pausedTimers} paused)` : ''}${doneTimers ? ` (${doneTimers} done)` : ''}`],
      ['Reminders pending', String(pendingReminders)],
    ]),
    statCard('Notes health', noteHealthRows),
    statCard(
      'Notes by folder',
      folderRows.length ? folderRows : [['No filed notes yet', '0']]
    ),
  ].join('');
}

function renderStats() {
  if (!$('statsBody') || !$('statsTotal')) return;
  const html = statsHtml();
  statsLastHtml = html;
  $('statsBody').innerHTML = html;
}

function maybeRenderStats() {
  if (state.tab !== 'stats' || !$('statsBody') || !$('statsTotal')) return;
  const active = typeof document !== 'undefined' ? document.activeElement : null;
  if (active && (active.id === 'ovGoalDaily' || active.id === 'ovGoalWeekly')) return;
  const html = statsHtml();
  if (html === statsLastHtml) return;
  statsLastHtml = html;
  $('statsBody').innerHTML = html;
}

if (typeof window !== 'undefined') {
  window.OverlayStats = {
    statsHoursText,
    goalProgress,
    goalRingOffset,
    statsFocusSummary,
    normalizeSnapshotList,
    recordDailySnapshot,
    snapshotDeltas,
    deltaLabel,
    statsDayKey,
    statsShort,
    statsMinutesLabel,
    statsMostUsedDuration,
    statsTopTags,
    statsLargestNotes,
    statsStaleNotes,
    statsNotesWithImages,
    statsLinkTargets,
    statsOrphanNotes,
    statsChecklistDue,
    statsZoneCompletion,
    statsNextMilestone,
    statsNextAlarmAt,
    statsPlannerBuckets,
    statsPlannerRows,
  };
}
