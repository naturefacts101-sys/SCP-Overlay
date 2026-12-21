'use strict';

/* Stats tab: a live summary of the data and counters on this device. */

let statsLastHtml = '';

function fmtStatDuration(ms) {
  const total = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
  return `${pad(Math.floor(total / 3600))}:${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
}

function statCard(title, rows) {
  const body = rows.map(([label, value]) => `<li><span>${esc(label)}</span><b>${esc(String(value))}</b></li>`).join('');
  return `<section class="group stats-card"><div class="group-title">${esc(title)}</div><ul class="stats-list">${body}</ul></section>`;
}

function statsHtml() {
  const sessions = Array.isArray(sw.sessions) ? sw.sessions : [];
  const savedMs = sessions.reduce((sum, run) => sum + Math.max(0, Number(run.total) || 0), 0);
  const bestMs = sessions.reduce((best, run) => Math.max(best, Math.max(0, Number(run.total) || 0)), 0);
  const avgMs = sessions.length ? savedMs / sessions.length : 0;
  const historyLaps = sessions.reduce((sum, run) => sum + Math.max(0, Number(run.laps) || 0), 0);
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
    ]),
    statCard('Library', [
      ['Notes', `${notes.length}${pinnedNotes ? ` (${pinnedNotes} pinned)` : ''}`],
      ['Timer presets', String((state.timerPresets || []).length)],
      ['Checklists', String(lists.length)],
      ['Saved lists', String(savedCopies)],
      ['Calc lines', String(depthLines + simpleLines)],
      ['Saved sheets', String(sheets)],
      ['Timers on the list', `${timers.length}${pausedTimers ? ` (${pausedTimers} paused)` : ''}${doneTimers ? ` (${doneTimers} done)` : ''}`],
      ['Reminders pending', String(pendingReminders)],
    ]),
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
