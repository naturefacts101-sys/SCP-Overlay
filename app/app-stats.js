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
    if (window.OverlayOverhaul && typeof OverlayOverhaul.noteWordProgress === 'function') {
      const words = Number(OverlayOverhaul.noteWordProgress(note).words) || 0;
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

function initStatsExtras() {
  const panel = $('panel-stats');
  const grid = $('statsBody');
  if (!panel || !grid || !grid.parentNode || $('ovStatsActions')) return;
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

  if ($('statsTotal')) $('statsTotal').textContent = fmtStatDuration(savedMs);
  if ($('statsSub')) {
    $('statsSub').textContent = sessions.length
      ? `${sessions.length} saved ${sessions.length === 1 ? 'run' : 'runs'} · best ${fmtStopwatch(bestMs)} · average ${fmtStopwatch(avgMs)}`
      : 'No saved runs yet';
  }

  return [
    statCard('Today', [
      ['Next alarm', nextAlarm ? prettyTime(nextAlarm.alarm.time) : 'None'],
      ['Timers running', String(activeTimers)],
      ['Reminders due today', String(dueToday)],
      ['Checklist items done', `${doneItems} of ${listItems}`],
    ]),
    statCard('Counters', [
      ['Timers finished', String(stats.timersDone || 0)],
      ['Alarms rung', String(stats.alarmsFired || 0)],
      ['Reminders completed', String(stats.remindersDone || 0)],
      ['Notes added', String(stats.notesAdded || 0)],
    ]),
    statCard('Stopwatch', [
      ['Saved runs', String(sessions.length)],
      ['Total time', fmtStatDuration(savedMs)],
      ['Best run', fmtStopwatch(bestMs)],
      ['Laps in saved runs', String(historyLaps)],
      ['Day streak', `${streak} ${streak === 1 ? 'day' : 'days'}`],
    ]),
    `<section class="group stats-card"><div class="group-title">Last 7 days</div>${spark || '<p class="setting-hint">No saved runs yet.</p>'}</section>`,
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
  const html = statsHtml();
  if (html === statsLastHtml) return;
  statsLastHtml = html;
  $('statsBody').innerHTML = html;
}
