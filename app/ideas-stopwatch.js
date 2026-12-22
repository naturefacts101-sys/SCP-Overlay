'use strict';

/* Overlay 2.23 Good/Great ideas add-on: Stopwatch.
   Implements the 28 Stopwatch ideas rated Great or Good with under 25% overlap:
   auto-lap, undo lap, run names/subjects, delete one run, expand run laps, average lap,
   copy run summary, export history CSV, hide centiseconds, target alert, tab shortcuts,
   3-2-1 countdown, first-use click-through hint, auto-stop, auto-pause when away,
   search runs, start from a note, Study time log entries, title-bar chip, window title,
   sort laps fastest, consistency score, rolling average, delta vs previous lap, presets,
   big distraction-free view, minute beeps, send run to Notes.

   Side data is stored under overlay_ideas_v1_stopwatch_prefs / _runs / _study_log.

   ELECTRON NEEDS:
   - None required. Window title and the title-bar chip use the renderer DOM.
   - Optional: overlay:export-file in electron/main.js accepts only md/txt/html/zip, so
     CSV export uses a renderer Blob download (works in Chromium). If the main process
     later blocks downloads, add a "csv" format there. */

(function () {
  const OI = typeof window !== 'undefined' ? window.OverlayIdeasKit : null;
  const API = {};
  const PREF_KEY = 'stopwatch_prefs';
  const RUNS_KEY = 'stopwatch_runs';
  const STUDY_KEY = 'stopwatch_study_log';

  const DEFAULT_PREFS = {
    showCentis: true,
    countdown: false,
    autoLapSec: 0,
    autoStopMin: 0,
    beepMinute: false,
    autoPauseAway: false,
    sortMode: 'newest',
    targetAlert: true,
    passthroughHintSeen: false,
    presets: [
      { id: 'p1', name: '1-min drill', seconds: 60 },
      { id: 'p5', name: '5-min drill', seconds: 300 },
    ],
  };

  /* ---------- pure helpers (Node-testable) ---------- */

  function pad(value, len) {
    return String(Math.max(0, Math.floor(Number(value) || 0))).padStart(len || 2, '0');
  }

  function formatStopwatch(ms, showCentis) {
    const total = Math.max(0, Number(ms) || 0);
    const centis = Math.floor((total % 1000) / 10);
    const seconds = Math.floor((total % 60000) / 1000);
    const minutes = Math.floor(total / 60000);
    const hours = Math.floor(minutes / 60);
    const head = hours > 0 ? `${pad(hours)}:${pad(minutes % 60)}` : pad(minutes);
    return showCentis === false ? `${head}:${pad(seconds)}` : `${head}:${pad(seconds)}.${pad(centis)}`;
  }

  function formatShort(ms) {
    const total = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
    const seconds = total % 60;
    const minutes = Math.floor(total / 60) % 60;
    const hours = Math.floor(total / 3600);
    return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
  }

  function formatDelta(ms) {
    if (ms == null || !Number.isFinite(Number(ms))) return '—';
    const sec = Number(ms) / 1000;
    if (Math.abs(sec) < 0.05) return '0.0 s';
    return `${sec > 0 ? '+' : '−'}${Math.abs(sec).toFixed(1)} s`;
  }

  /* Plain numbers are minutes; 1:30 is mm:ss; 5m, 90s and 1h 30m also work. */
  function parseDurationSeconds(text) {
    const raw = String(text == null ? '' : text).trim().toLowerCase();
    if (!raw) return null;
    if (/^\d+(\.\d+)?$/.test(raw)) {
      const minutes = Number(raw);
      if (!Number.isFinite(minutes) || minutes <= 0 || minutes > 1440) return null;
      return Math.round(minutes * 60);
    }
    const colon = /^(?:(\d+):)?(\d+):([0-5]?\d)$/.exec(raw);
    if (colon) {
      const a = Number(colon[1] || 0);
      const b = Number(colon[2]);
      const c = Number(colon[3]);
      const seconds = colon[1] != null ? a * 3600 + b * 60 + c : b * 60 + c;
      return seconds > 0 && seconds <= 86400 ? seconds : null;
    }
    const cleaned = raw.replace(/\s+/g, '');
    const re = /(\d+(?:\.\d+)?)(hours?|hrs?|h|minutes?|mins?|m|seconds?|secs?|s)/g;
    let total = 0;
    let consumed = '';
    let m;
    while ((m = re.exec(cleaned))) {
      consumed += m[0];
      const v = Number(m[1]);
      const unit = m[2][0];
      total += unit === 'h' ? v * 3600 : unit === 'm' ? v * 60 : v;
    }
    if (!consumed || consumed !== cleaned) return null;
    const seconds = Math.round(total);
    return seconds > 0 && seconds <= 86400 ? seconds : null;
  }

  function lapDeltas(laps) {
    let prev = 0;
    let prevTime = null;
    return (Array.isArray(laps) ? laps : []).map((lap, index) => {
      const total = Math.max(0, Number(lap && lap.total) || 0);
      const time = Math.max(0, total - prev);
      prev = Math.max(prev, total);
      const delta = prevTime == null ? null : time - prevTime;
      prevTime = time;
      return { n: lap && lap.n != null ? lap.n : index + 1, total, time, delta };
    });
  }

  function sortLapsFastest(laps) {
    return lapDeltas(laps)
      .slice()
      .sort((a, b) => a.time - b.time || a.n - b.n);
  }

  function lapConsistency(laps) {
    const rows = lapDeltas(laps);
    if (rows.length < 2) return { enough: false, stdDev: 0, steady: false, label: '—' };
    const times = rows.map((r) => r.time);
    const avg = times.reduce((a, b) => a + b, 0) / times.length;
    const variance = times.reduce((sum, t) => sum + (t - avg) * (t - avg), 0) / times.length;
    const stdDev = Math.sqrt(variance);
    const steady = stdDev <= Math.max(500, avg * 0.15);
    return { enough: true, stdDev, steady, label: `${steady ? 'steady' : 'uneven'} ±${(stdDev / 1000).toFixed(1)} s` };
  }

  function rollingAverage(laps, count) {
    const rows = lapDeltas(laps);
    if (!rows.length) return null;
    const n = Math.max(1, Math.floor(Number(count) || 3));
    const tail = rows.slice(-n).map((r) => r.time);
    return tail.reduce((a, b) => a + b, 0) / tail.length;
  }

  function averageLap(session, meta) {
    const laps = meta && Array.isArray(meta.lapsData) ? meta.lapsData : null;
    if (laps && laps.length) {
      const rows = lapDeltas(laps);
      return rows.reduce((sum, r) => sum + r.time, 0) / rows.length;
    }
    const count = Number(session && session.laps) || 0;
    if (count <= 0 || !session) return null;
    return Math.max(0, Number(session.total) || 0) / count;
  }

  function dateLabel(iso) {
    const time = Date.parse(String(iso || ''));
    if (!Number.isFinite(time)) return '';
    const d = new Date(time);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function runTitle(session, meta) {
    const name = meta && typeof meta.name === 'string' ? meta.name.trim() : '';
    if (name) return name;
    const subject = meta && typeof meta.subject === 'string' ? meta.subject.trim() : '';
    if (subject) return subject;
    const noteTitle = meta && typeof meta.noteTitle === 'string' ? meta.noteTitle.trim() : '';
    if (noteTitle) return noteTitle;
    return 'Run';
  }

  function runSummaryText(session, meta, showCentis) {
    const fmt = (v) => formatStopwatch(v, showCentis);
    const rows = lapDeltas(meta && meta.lapsData ? meta.lapsData : []);
    const lines = [];
    lines.push(`${runTitle(session, meta)} — ${fmt(session.total)}`);
    const parts = [dateLabel(session.endedAt), `${Number(session.laps) || 0} ${(Number(session.laps) || 0) === 1 ? 'lap' : 'laps'}`];
    const avg = averageLap(session, meta);
    if (avg != null) parts.push(`avg lap ${fmt(avg)}`);
    lines.push(parts.filter(Boolean).join(' · '));
    rows.forEach((r) => lines.push(`LAP ${r.n}  ${fmt(r.total)}  (split ${fmt(r.time)})`));
    return lines.join('\n');
  }

  function csvCell(value) {
    const s = String(value == null ? '' : value);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }

  function historyCsv(sessions, runs, showCentis) {
    const lines = [['run', 'ended', 'total_ms', 'total', 'laps', 'average_lap_ms', 'average_lap'].join(',')];
    (Array.isArray(sessions) ? sessions : []).forEach((session) => {
      if (!session) return;
      const meta = (runs && runs[session.id]) || {};
      const avg = averageLap(session, meta);
      lines.push(
        [
          runTitle(session, meta),
          dateLabel(session.endedAt),
          Math.round(Number(session.total) || 0),
          formatStopwatch(session.total, showCentis),
          Number(session.laps) || 0,
          avg == null ? '' : Math.round(avg),
          avg == null ? '' : formatStopwatch(avg, showCentis),
        ]
          .map(csvCell)
          .join(',')
      );
    });
    return lines.join('\n');
  }

  function runMarkdown(session, meta, showCentis) {
    const fmt = (v) => formatStopwatch(v, showCentis);
    const out = [`# Stopwatch run — ${runTitle(session, meta)}`, ''];
    out.push(`- Total: **${fmt(session.total)}**`);
    const ended = dateLabel(session.endedAt);
    if (ended) out.push(`- Ended: ${ended}`);
    out.push(`- Laps: ${Number(session.laps) || 0}`);
    const avg = averageLap(session, meta);
    if (avg != null) out.push(`- Average lap: ${fmt(avg)}`);
    const rows = lapDeltas(meta && meta.lapsData ? meta.lapsData : []);
    if (rows.length) {
      out.push('', '| Lap | Split | Total |', '| --- | --- | --- |');
      rows.forEach((r) => out.push(`| ${r.n} | ${fmt(r.time)} | ${fmt(r.total)} |`));
    }
    return out.join('\n');
  }

  function filterRuns(sessions, runs, query) {
    const list = (Array.isArray(sessions) ? sessions : []).filter(Boolean);
    const q = String(query || '').trim().toLowerCase();
    if (!q) return list.slice();
    const lapQuery = /^(\d+)\s+laps?$/.exec(q);
    if (lapQuery) return list.filter((session) => (Number(session.laps) || 0) === Number(lapQuery[1]));
    const parts = q.split(/\s+/).filter(Boolean);
    return list.filter((session) => {
      const meta = (runs && runs[session.id]) || {};
      const laps = Number(session.laps) || 0;
      const hay = [
        runTitle(session, meta),
        dateLabel(session.endedAt),
        formatStopwatch(session.total, true),
        formatStopwatch(session.total, false),
        formatShort(session.total),
        `${laps} ${laps === 1 ? 'lap' : 'laps'}`,
      ]
        .join(' ')
        .toLowerCase();
      return parts.every((part) => hay.includes(part));
    });
  }

  function autoLapDue(elapsedMs, lastAutoLapMs, intervalSec) {
    const interval = Number(intervalSec);
    if (!Number.isFinite(interval) || interval <= 0) return false;
    return Math.max(0, Number(elapsedMs) || 0) - Math.max(0, Number(lastAutoLapMs) || 0) >= interval * 1000;
  }

  function targetReached(elapsedMs, targetMs) {
    const target = Number(targetMs);
    if (!Number.isFinite(target) || target <= 0) return false;
    return Math.max(0, Number(elapsedMs) || 0) >= target;
  }

  function firstUseHintNeeded(onStart, prefs) {
    return onStart === 'passthrough' && !(prefs && prefs.passthroughHintSeen);
  }

  function studyLogFromRuns(sessions, runs) {
    const out = [];
    (Array.isArray(sessions) ? sessions : []).forEach((session) => {
      if (!session) return;
      const meta = (runs && runs[session.id]) || {};
      const subject = String(meta.name || meta.subject || meta.noteTitle || '').trim();
      if (!subject) return;
      out.push({
        id: session.id,
        subject: subject.slice(0, 40),
        total: Math.max(0, Number(session.total) || 0),
        endedAt: session.endedAt,
        laps: Number(session.laps) || 0,
      });
    });
    return out;
  }

  API.DEFAULT_PREFS = DEFAULT_PREFS;
  API.formatStopwatch = formatStopwatch;
  API.formatShort = formatShort;
  API.formatDelta = formatDelta;
  API.parseDurationSeconds = parseDurationSeconds;
  API.lapDeltas = lapDeltas;
  API.sortLapsFastest = sortLapsFastest;
  API.lapConsistency = lapConsistency;
  API.rollingAverage = rollingAverage;
  API.averageLap = averageLap;
  API.dateLabel = dateLabel;
  API.runTitle = runTitle;
  API.runSummaryText = runSummaryText;
  API.csvCell = csvCell;
  API.historyCsv = historyCsv;
  API.runMarkdown = runMarkdown;
  API.filterRuns = filterRuns;
  API.autoLapDue = autoLapDue;
  API.targetReached = targetReached;
  API.firstUseHintNeeded = firstUseHintNeeded;
  API.studyLogFromRuns = studyLogFromRuns;

  if (typeof window !== 'undefined') window.OverlayIdeasStopwatch = API;
  if (!OI || typeof document === 'undefined' || !document.getElementById) return;

  /* ---------- browser state ---------- */

  let prefs = loadPrefs();
  let linkedNote = null;
  let historyQuery = '';
  let expandedRuns = new Set();
  let knownSessions = new Set();
  let observedLapCount = 0;
  let prevRawLaps = [];
  let lastNonEmptyLaps = [];
  let lapUndoStack = [];
  let applyingLapUndo = false;
  let targetAlerted = false;
  let lastTargetSeen = null;
  let autoStopped = false;
  let lastAutoStopPref = null;
  let lastAutoLapMs = 0;
  let lastBeepMinute = 0;
  let lastObservedMs = 0;
  let wasRunning = false;
  let countdownTimer = null;
  let countdownLeft = 0;
  let bigModal = null;
  let lastChipAt = 0;

  function loadPrefs() {
    const raw = OI.read(PREF_KEY, {});
    const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const out = Object.assign({}, DEFAULT_PREFS, { presets: DEFAULT_PREFS.presets.map((p) => ({ id: p.id, name: p.name, seconds: p.seconds })) });
    ['showCentis', 'countdown', 'beepMinute', 'autoPauseAway', 'targetAlert', 'passthroughHintSeen'].forEach((key) => {
      if (typeof src[key] === 'boolean') out[key] = src[key];
    });
    out.autoLapSec = OI.clamp(Math.round(Number(src.autoLapSec) || 0), 0, 3600);
    out.autoStopMin = OI.clamp(Math.round(Number(src.autoStopMin) || 0), 0, 1440);
    out.sortMode = src.sortMode === 'fastest' ? 'fastest' : 'newest';
    if (Array.isArray(src.presets)) {
      out.presets = src.presets
        .filter((p) => p && typeof p.name === 'string' && Number(p.seconds) > 0 && Number(p.seconds) <= 86400)
        .slice(0, 12)
        .map((p) => ({
          id: String(p.id || OI.uid('preset')).slice(0, 40),
          name: p.name.trim().slice(0, 24) || 'Preset',
          seconds: Math.round(Number(p.seconds)),
        }));
    }
    return out;
  }

  function savePrefs() {
    OI.write(PREF_KEY, prefs);
  }

  function blankMeta() {
    return { name: '', subject: '', noteId: '', noteTitle: '', lapsData: [], createdAt: new Date().toISOString() };
  }

  function readRuns() {
    const raw = OI.read(RUNS_KEY, {});
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  }

  function writeRuns(runs) {
    OI.write(RUNS_KEY, runs);
  }

  function syncStudyLog() {
    const runs = readRuns();
    OI.write(STUDY_KEY, API.studyLogFromRuns(sw.sessions, runs));
  }

  function playToneSafe(freq, duration) {
    try {
      if (typeof window.playNote === 'function') window.playNote(freq, duration, 0.08, 'sine');
    } catch (err) {
      /* audio is optional */
    }
  }

  function playMelodySafe(notes, speed, opts) {
    try {
      if (typeof window.playMelody === 'function') window.playMelody(notes, speed, opts);
    } catch (err) {
      /* audio is optional */
    }
  }

  function unlockAudioSafe() {
    try {
      if (typeof window.unlockAudio === 'function') window.unlockAudio();
    } catch (err) {
      /* audio is optional */
    }
  }

  /* ---------- init ---------- */

  function init() {
    if (OI.byId('oi-stopwatch-extras')) return;
    prefs = loadPrefs();
    historyQuery = '';
    expandedRuns = new Set();
    knownSessions = new Set();
    lapUndoStack = [];
    applyingLapUndo = false;
    countdownTimer = null;
    countdownLeft = 0;
    bigModal = null;
    targetAlerted = false;
    autoStopped = false;
    lastAutoLapMs = 0;
    lastBeepMinute = 0;

    observedLapCount = sw.laps.length;
    prevRawLaps = sw.laps.map((l) => ({ n: l.n, total: l.total }));
    lastNonEmptyLaps = [];
    bootstrapRuns();
    lastNonEmptyLaps = lapTimes().map((l) => ({ n: l.n, total: l.total, time: l.time }));
    lastTargetSeen = sw.target;
    lastObservedMs = swElapsed();
    lastAutoStopPref = prefs.autoStopMin;
    wasRunning = Boolean(sw.running);

    buildExtras();
    buildHistoryTools();
    ensureChip();
    bindStartButton();
    bindEvents();
    wrapRenders();
    injectNoteButtons();
    refreshExtras();
    renderPresetChips();
    enhanceStopwatch();
    enhanceLaps();
    enhanceHistory();
    updateNoteLabel();
    updateChip();
    if (typeof window.updateWindowTitle === 'function') window.updateWindowTitle();
    setInterval(heartbeat, 500);
  }

  function bootstrapRuns() {
    const runs = readRuns();
    const ids = new Set(sw.sessions.map((s) => s.id));
    let changed = false;
    Object.keys(runs).forEach((id) => {
      if (!ids.has(id)) {
        delete runs[id];
        changed = true;
      }
    });
    sw.sessions.forEach((session) => {
      knownSessions.add(session.id);
      if (!runs[session.id] || typeof runs[session.id] !== 'object') {
        runs[session.id] = blankMeta();
        changed = true;
      }
    });
    if (changed) writeRuns(runs);
    syncStudyLog();
  }

  function registerNewRuns() {
    const runs = readRuns();
    const ids = new Set(sw.sessions.map((s) => s.id));
    let changed = false;
    Object.keys(runs).forEach((id) => {
      if (!ids.has(id)) {
        delete runs[id];
        changed = true;
      }
    });
    sw.sessions.forEach((session) => {
      if (knownSessions.has(session.id)) return;
      knownSessions.add(session.id);
      const lapsData = session.laps > 0 && lastNonEmptyLaps.length === session.laps
        ? lastNonEmptyLaps.map((l) => ({ n: l.n, total: l.total, time: l.time }))
        : [];
      if (lapsData.length) lastNonEmptyLaps = [];
      const meta = blankMeta();
      meta.lapsData = lapsData;
      if (linkedNote) {
        meta.name = linkedNote.title.slice(0, 40);
        meta.subject = linkedNote.title.slice(0, 40);
        meta.noteId = linkedNote.id;
        meta.noteTitle = linkedNote.title.slice(0, 80);
        linkedNote = null;
        updateNoteLabel();
      }
      runs[session.id] = meta;
      changed = true;
    });
    if (changed) {
      writeRuns(runs);
      syncStudyLog();
    }
  }

  /* ---------- render wrappers ---------- */

  function wrapRenders() {
    OI.wrap('renderStopwatch', enhanceStopwatch);
    OI.wrap('renderLaps', enhanceLaps);
    OI.wrap('renderHistory', enhanceHistory);
    OI.wrap('renderNotes', injectNoteButtons);
    OI.wrap('renderBigMain', injectNoteButtons);
    OI.wrap('renderBigNotes', injectNoteButtons);
    OI.wrap('renderCardNotes', injectNoteButtons);
    OI.wrap('buildNoteEditor', injectNoteButtons);
    OI.wrap('updateWindowTitle', applyStopwatchTitle);
  }

  function resetRunFlags() {
    targetAlerted = false;
    autoStopped = false;
    lastAutoLapMs = 0;
    lastBeepMinute = 0;
  }

  function enhanceStopwatch() {
    const ms = swElapsed();
    if (countdownTimer) {
      showCountdown(countdownLeft);
      return;
    }
    const textEl = OI.byId('swText');
    const fmt = (v) => API.formatStopwatch(v, prefs.showCentis);
    if (textEl) {
      if (!prefs.showCentis) textEl.textContent = fmt(ms);
      textEl.classList.toggle('oi-stopwatch-over', sw.target > 0 && ms >= sw.target);
    }
    if (ms + 500 < lastObservedMs) resetRunFlags();
    lastObservedMs = ms;
    if (sw.target !== lastTargetSeen) {
      lastTargetSeen = sw.target;
      targetAlerted = false;
    }
    if (prefs.autoStopMin !== lastAutoStopPref) {
      lastAutoStopPref = prefs.autoStopMin;
      autoStopped = false;
    }
    const running = Boolean(sw.running);

    if (sw.target > 0 && ms < sw.target) targetAlerted = false;
    if (running && prefs.targetAlert && !targetAlerted && API.targetReached(ms, sw.target)) {
      targetAlerted = true;
      OI.toast('Target time reached.', 'good');
      playMelodySafe(['E5', 'A5', 'C6'], 0.18, { wave: 'sine', gain: 0.12, pace: 1 });
      if (textEl) textEl.classList.add('oi-stopwatch-flash');
    }
    if (textEl && !(sw.target > 0 && ms >= sw.target)) textEl.classList.remove('oi-stopwatch-flash');

    /* Auto-lap every N seconds while running. */
    if (running && prefs.autoLapSec > 0) {
      if (ms < lastAutoLapMs) lastAutoLapMs = 0;
      const maxLaps = typeof MAX_LAPS === 'number' ? MAX_LAPS : 500;
      if (API.autoLapDue(ms, lastAutoLapMs, prefs.autoLapSec) && sw.laps.length < maxLaps) {
        lastAutoLapMs = ms;
        try {
          if (typeof window.lapStopwatch === 'function') window.lapStopwatch();
        } catch (err) {
          /* ignore */
        }
      }
    }

    /* Beep at each whole minute. */
    if (running && prefs.beepMinute) {
      if (ms < 60000) lastBeepMinute = 0;
      const minute = Math.floor(ms / 60000);
      if (minute > lastBeepMinute && minute >= 1) {
        lastBeepMinute = minute;
        playToneSafe(880, 0.09);
      }
    }

    /* Auto-stop after the set number of minutes. */
    if (running && prefs.autoStopMin > 0 && !autoStopped && ms >= prefs.autoStopMin * 60000) {
      autoStopped = true;
      try {
        if (typeof window.toggleStopwatch === 'function') window.toggleStopwatch();
      } catch (err) {
        /* ignore */
      }
      OI.toast(`Stopwatch auto-stopped at ${prefs.autoStopMin} min.`, 'good');
    }

    /* Auto-pause when the user is away (desktop idle bridge). */
    if (running && prefs.autoPauseAway && typeof away !== 'undefined' && away) {
      try {
        if (typeof window.toggleStopwatch === 'function') window.toggleStopwatch();
      } catch (err) {
        /* ignore */
      }
      OI.toast('Stopwatch paused while you were away.');
    }

    if (wasRunning && !sw.running) {
      try {
        if (typeof window.updateWindowTitle === 'function') window.updateWindowTitle();
      } catch (err) {
        /* ignore */
      }
    }
    wasRunning = Boolean(sw.running);
    if (bigModal) syncBigModal();
    const now = Date.now();
    if (now - lastChipAt > 200) {
      lastChipAt = now;
      updateChip();
      applyStopwatchTitle();
    }
    const undoBtn = document.querySelector('[data-oi-sw="undo-lap"]');
    if (undoBtn) undoBtn.disabled = lapUndoStack.length === 0;
  }

  function enhanceLaps() {
    const list = OI.byId('lapList');
    if (!list) return;
    const raw = sw.laps.map((l) => ({ n: l.n, total: l.total }));
    if (applyingLapUndo) {
      applyingLapUndo = false;
    } else if (raw.length > observedLapCount) {
      lapUndoStack.push(prevRawLaps.map((l) => ({ n: l.n, total: l.total })));
      if (lapUndoStack.length > 60) lapUndoStack.shift();
    } else if (raw.length < observedLapCount) {
      lapUndoStack = [];
    }
    prevRawLaps = raw;
    observedLapCount = raw.length;
    const rows = API.lapDeltas(raw);
    if (rows.length) lastNonEmptyLaps = rows.map((r) => ({ n: r.n, total: r.total, time: r.time }));
    const fmt = (v) => API.formatStopwatch(v, prefs.showCentis);
    const shown = prefs.sortMode === 'fastest' ? rows.slice().sort((a, b) => a.time - b.time || a.n - b.n) : rows.slice().reverse();
    list.innerHTML = '';
    shown.forEach((r) => {
      const li = document.createElement('li');
      li.className = 'item lap oi-stopwatch-lap';
      const deltaClass = r.delta != null && r.delta > 0 ? ' up' : r.delta != null && r.delta < 0 ? ' down' : '';
      li.innerHTML = `<span class="lap-no">LAP ${OI.esc(r.n)}</span><span class="oi-stopwatch-lap-detail"><span class="lap-time">${fmt(r.total)}</span><span class="oi-stopwatch-split">split ${fmt(r.time)}</span></span><span class="oi-stopwatch-delta${deltaClass}" title="Change vs previous lap">${API.formatDelta(r.delta)}</span>`;
      list.append(li);
    });
    const lapEmpty = OI.byId('lapEmpty');
    if (lapEmpty) lapEmpty.hidden = rows.length > 0;
    const stats = OI.byId('lapStats');
    if (stats) {
      if (!rows.length) {
        stats.innerHTML = '';
        stats.hidden = true;
      } else {
        const times = rows.map((r) => r.time);
        const fast = Math.min(...times);
        const slow = Math.max(...times);
        const avg = times.reduce((a, b) => a + b, 0) / times.length;
        const cons = API.lapConsistency(raw);
        const roll = API.rollingAverage(raw, 3);
        stats.innerHTML = `<span>Fastest <b>${fmt(fast)}</b></span><span>Slowest <b>${fmt(slow)}</b></span><span>Average <b>${fmt(avg)}</b></span><span title="How even the lap splits are">Consistency <b class="${cons.steady ? 'ok' : ''}">${OI.esc(cons.label)}</b></span>${roll != null ? `<span>Last 3 <b>${fmt(roll)}</b></span>` : ''}`;
        stats.hidden = false;
      }
    }
    const copyBtn = OI.byId('copyLaps');
    if (copyBtn) copyBtn.hidden = rows.length === 0;
    const undoBtn = document.querySelector('[data-oi-sw="undo-lap"]');
    if (undoBtn) undoBtn.disabled = lapUndoStack.length === 0;
    const sortBtn = document.querySelector('[data-oi-sw="sort-laps"]');
    if (sortBtn) {
      sortBtn.textContent = `Sort laps: ${prefs.sortMode === 'fastest' ? 'Fastest' : 'Newest'}`;
      sortBtn.setAttribute('aria-pressed', String(prefs.sortMode === 'fastest'));
    }
  }

  function enhanceHistory() {
    const list = OI.byId('historyList');
    if (!list) return;
    registerNewRuns();
    const runs = readRuns();
    const fmt = (v) => API.formatStopwatch(v, prefs.showCentis);
    const filtered = API.filterRuns(sw.sessions, runs, historyQuery);
    list.innerHTML = '';
    filtered.forEach((session) => {
      const meta = runs[session.id] || blankMeta();
      const li = document.createElement('li');
      li.className = 'item oi-stopwatch-run';
      const title = API.runTitle(session, meta);
      const avg = API.averageLap(session, meta);
      const laps = Number(session.laps) || 0;
      const parts = [API.dateLabel(session.endedAt), `${laps} ${laps === 1 ? 'lap' : 'laps'}`];
      if (avg != null) parts.push(`avg ${fmt(avg)}`);
      const expanded = expandedRuns.has(session.id);
      let lapsHtml = '';
      if (expanded) {
        const rows = API.lapDeltas(meta.lapsData || []);
        if (rows.length) {
          lapsHtml = rows.map((r) => `<div class="oi-kv"><span>LAP ${OI.esc(r.n)}</span><span>split ${fmt(r.time)} · total ${fmt(r.total)}</span></div>`).join('');
        } else {
          lapsHtml = `<div class="oi-muted">${laps ? 'Lap details were not saved for this run.' : 'No laps in this run.'}</div>`;
        }
      }
      li.innerHTML = `
        <div class="grow oi-stopwatch-run-main">
          <div class="item-title">${OI.esc(title)} <span class="oi-stopwatch-run-total">${fmt(session.total)}</span></div>
          <div class="item-meta">${OI.esc(parts.filter(Boolean).join(' · '))}</div>
          <div class="oi-row oi-tight">
            <input class="oi-input oi-stopwatch-run-name" data-run-name="${OI.esc(session.id)}" maxlength="40" placeholder="Name or subject" aria-label="Name this run or give it a subject" value="${OI.esc(meta.name || '')}">
            <button class="oi-btn" type="button" data-run-act="copy" data-run="${OI.esc(session.id)}" title="Copy this run as text">Copy</button>
            <button class="oi-btn" type="button" data-run-act="note" data-run="${OI.esc(session.id)}" title="Send this run to Notes as a Markdown table">To note</button>
            <button class="oi-btn" type="button" data-run-act="laps" data-run="${OI.esc(session.id)}" aria-expanded="${expanded}" title="Show the laps of this run">${expanded ? 'Hide laps' : 'Laps'}</button>
            <button class="oi-btn danger" type="button" data-run-act="delete" data-run="${OI.esc(session.id)}" title="Delete this run">Delete</button>
          </div>
          ${expanded ? `<div class="oi-stopwatch-run-laps">${lapsHtml}</div>` : ''}
        </div>`;
      list.append(li);
    });
    const empty = OI.byId('historyEmpty');
    if (empty) {
      if (sw.sessions.length === 0) {
        empty.hidden = false;
        empty.textContent = 'No saved runs.';
      } else if (filtered.length === 0) {
        empty.hidden = false;
        empty.textContent = 'No runs match.';
      } else {
        empty.hidden = true;
      }
    }
    const clearBtn = OI.byId('clearHistory');
    if (clearBtn) clearBtn.hidden = sw.sessions.length === 0;
    const tools = OI.byId('oi-stopwatch-history-tools');
    if (tools) tools.hidden = sw.sessions.length === 0;
  }

  /* ---------- title bar chip + window title ---------- */

  function ensureChip() {
    if (OI.byId('oi-stopwatch-chip')) return;
    const controls = document.querySelector('.win-controls');
    if (!controls) return;
    const chip = OI.el('button', 'oi-stopwatch-chip');
    chip.id = 'oi-stopwatch-chip';
    chip.type = 'button';
    chip.hidden = true;
    chip.title = 'Stopwatch is running. Click to open it.';
    chip.setAttribute('aria-label', 'Stopwatch is running. Open Stopwatch');
    chip.addEventListener('click', () => {
      try {
        if (typeof window.setTab === 'function') window.setTab('stopwatch');
      } catch (err) {
        /* ignore */
      }
    });
    controls.insertBefore(chip, controls.firstChild);
  }

  function updateChip() {
    const chip = OI.byId('oi-stopwatch-chip');
    if (!chip) return;
    const on = Boolean(sw.running);
    chip.hidden = !on;
    if (!on) return;
    const ms = swElapsed();
    const label = '⏱ ' + API.formatShort(ms);
    if (chip.textContent !== label) {
      chip.textContent = label;
      chip.setAttribute('aria-label', `Stopwatch running: ${API.formatShort(ms)}. Open Stopwatch.`);
    }
  }

  function applyStopwatchTitle() {
    if (!sw.running) return;
    const base = document.title || 'Overlay';
    if (base.indexOf('▶ ') >= 0) return;
    const suffix = API.formatShort(swElapsed());
    if (base === 'Overlay') document.title = `▶ ${suffix} · Overlay`;
    else if (/ Overlay$/.test(base)) document.title = `${base.slice(0, -' Overlay'.length)} ▶ ${suffix} · Overlay`;
    else document.title = `▶ ${suffix} · ${base}`;
  }

  /* ---------- extras UI ---------- */

  function buildExtras() {
    const panel = OI.byId('panel-stopwatch');
    if (!panel || OI.byId('oi-stopwatch-extras')) return;
    const box = OI.el('div', 'oi-box oi-stopwatch-extras');
    box.id = 'oi-stopwatch-extras';
    box.innerHTML = `
      <div class="oi-bar">
        <span class="mini-label">Presets</span>
        <span id="oi-stopwatch-preset-list" class="oi-bar"></span>
        <button class="oi-btn" type="button" data-oi-sw="preset-add">+ Preset</button>
      </div>
      <form id="oi-stopwatch-preset-form" class="oi-row" hidden>
        <input class="oi-input" id="oi-stopwatch-preset-name" maxlength="24" placeholder="Name (5-min drill)" aria-label="Preset name">
        <input class="oi-input" id="oi-stopwatch-preset-time" maxlength="12" placeholder="5m, 90s or 1:30" aria-label="Preset time">
        <button class="oi-btn primary" type="button" data-oi-sw="preset-save">Save preset</button>
        <button class="oi-btn" type="button" data-oi-sw="preset-cancel">Cancel</button>
      </form>
      <div class="oi-grid oi-stopwatch-settings">
        <label class="oi-stopwatch-field">Auto-lap every <input class="oi-input" id="oi-stopwatch-autolap" type="number" min="0" max="3600" step="1" inputmode="numeric"> s <span class="oi-muted">(0 = off)</span></label>
        <label class="oi-stopwatch-field">Auto-stop after <input class="oi-input" id="oi-stopwatch-autostop" type="number" min="0" max="1440" step="1" inputmode="numeric"> min</label>
      </div>
      <div class="oi-row oi-stopwatch-checks">
        <label><input type="checkbox" id="oi-stopwatch-centis"> Centiseconds</label>
        <label><input type="checkbox" id="oi-stopwatch-countdown"> 3-2-1 countdown</label>
        <label><input type="checkbox" id="oi-stopwatch-beep"> Beep each minute</label>
        <label><input type="checkbox" id="oi-stopwatch-away"> Pause when away</label>
        <label><input type="checkbox" id="oi-stopwatch-targetalert"> Alert at target</label>
      </div>
      <div class="oi-row">
        <button class="oi-btn" type="button" data-oi-sw="undo-lap">Undo lap</button>
        <button class="oi-btn" type="button" data-oi-sw="sort-laps" aria-pressed="false">Sort laps: Newest</button>
        <button class="oi-btn" type="button" data-oi-sw="big-view">Big view</button>
      </div>
      <div class="oi-row">
        <select class="oi-select" id="oi-stopwatch-note-pick" aria-label="Pick a note for the stopwatch"></select>
        <button class="oi-btn" type="button" data-oi-sw="note-pick-go">Start from note</button>
        <span class="oi-badge" id="oi-stopwatch-note-label" hidden></span>
      </div>
      <p class="oi-muted oi-tight">Keys on this tab: Space start or pause · L lap · R reset saves the run.</p>
      <div class="oi-box oi-stopwatch-passthrough-hint" id="oi-stopwatch-passthrough-hint" hidden role="status"></div>`;
    const targetField = OI.byId('swTarget') ? OI.byId('swTarget').closest('.field') : null;
    if (targetField && targetField.parentNode) targetField.after(box);
    else {
      const actions = panel.querySelector('.actions');
      if (actions) actions.after(box);
      else panel.append(box);
    }

    const bindNum = (id, key, max) => {
      const input = OI.byId(id);
      if (!input) return;
      input.addEventListener('change', () => {
        const value = OI.clamp(Math.round(Number(input.value) || 0), 0, max);
        input.value = String(value);
        prefs[key] = value;
        savePrefs();
        if (key === 'autoStopMin') autoStopped = false;
      });
    };
    bindNum('oi-stopwatch-autolap', 'autoLapSec', 3600);
    bindNum('oi-stopwatch-autostop', 'autoStopMin', 1440);
    const bindCheck = (id, key, after) => {
      const input = OI.byId(id);
      if (!input) return;
      input.addEventListener('change', () => {
        prefs[key] = Boolean(input.checked);
        savePrefs();
        if (after) after();
      });
    };
    bindCheck('oi-stopwatch-centis', 'showCentis', () => {
      if (typeof window.drawStopwatch === 'function') window.drawStopwatch();
      if (typeof window.renderLaps === 'function') window.renderLaps();
    });
    bindCheck('oi-stopwatch-countdown', 'countdown');
    bindCheck('oi-stopwatch-beep', 'beepMinute');
    bindCheck('oi-stopwatch-away', 'autoPauseAway');
    bindCheck('oi-stopwatch-targetalert', 'targetAlert');

    const notePick = OI.byId('oi-stopwatch-note-pick');
    if (notePick) notePick.addEventListener('focus', () => populateNotePicker(notePick));
    ['oi-stopwatch-preset-name', 'oi-stopwatch-preset-time'].forEach((id) => {
      const input = OI.byId(id);
      if (!input) return;
      input.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          savePresetFromForm();
        } else if (event.key === 'Escape') {
          event.preventDefault();
          const form = OI.byId('oi-stopwatch-preset-form');
          if (form) form.hidden = true;
        }
      });
    });
  }

  function refreshExtras() {
    const setValue = (id, value) => {
      const input = OI.byId(id);
      if (input && document.activeElement !== input) input.value = String(value);
    };
    setValue('oi-stopwatch-autolap', prefs.autoLapSec);
    setValue('oi-stopwatch-autostop', prefs.autoStopMin);
    const setChecked = (id, value) => {
      const input = OI.byId(id);
      if (input) input.checked = Boolean(value);
    };
    setChecked('oi-stopwatch-centis', prefs.showCentis);
    setChecked('oi-stopwatch-countdown', prefs.countdown);
    setChecked('oi-stopwatch-beep', prefs.beepMinute);
    setChecked('oi-stopwatch-away', prefs.autoPauseAway);
    setChecked('oi-stopwatch-targetalert', prefs.targetAlert);
    const undo = document.querySelector('[data-oi-sw="undo-lap"]');
    if (undo) undo.disabled = lapUndoStack.length === 0;
    const sortBtn = document.querySelector('[data-oi-sw="sort-laps"]');
    if (sortBtn) {
      sortBtn.textContent = `Sort laps: ${prefs.sortMode === 'fastest' ? 'Fastest' : 'Newest'}`;
      sortBtn.setAttribute('aria-pressed', String(prefs.sortMode === 'fastest'));
    }
  }

  function renderPresetChips() {
    const host = OI.byId('oi-stopwatch-preset-list');
    if (!host) return;
    host.innerHTML = '';
    if (!prefs.presets.length) {
      host.append(OI.el('span', 'oi-muted', 'No presets yet.'));
      return;
    }
    prefs.presets.forEach((preset) => {
      const wrap = OI.el('span', 'oi-chip oi-stopwatch-preset');
      const use = OI.el('button', 'oi-stopwatch-chip-btn', `${preset.name} · ${API.formatShort(preset.seconds * 1000)}`);
      use.type = 'button';
      use.dataset.oiSw = 'preset-use';
      use.dataset.presetId = preset.id;
      use.title = `Set the target to ${preset.name}`;
      const del = OI.el('button', 'oi-stopwatch-chip-x', '×');
      del.type = 'button';
      del.dataset.oiSw = 'preset-del';
      del.dataset.presetId = preset.id;
      del.title = `Remove preset ${preset.name}`;
      del.setAttribute('aria-label', `Remove preset ${preset.name}`);
      wrap.append(use, del);
      host.append(wrap);
    });
  }

  function savePresetFromForm() {
    const nameEl = OI.byId('oi-stopwatch-preset-name');
    const timeEl = OI.byId('oi-stopwatch-preset-time');
    const seconds = API.parseDurationSeconds(timeEl ? timeEl.value : '');
    if (seconds == null) {
      OI.toast('Enter a time like 5m, 90s or 1:30.', 'bad');
      if (timeEl) timeEl.focus();
      return;
    }
    if (prefs.presets.length >= 12) {
      OI.toast('You can keep 12 presets.', 'bad');
      return;
    }
    const name = String((nameEl && nameEl.value) || '').trim().slice(0, 24) || `${API.formatShort(seconds * 1000)} drill`;
    prefs.presets.push({ id: OI.uid('preset'), name, seconds });
    savePrefs();
    renderPresetChips();
    if (nameEl) nameEl.value = '';
    if (timeEl) timeEl.value = '';
    const form = OI.byId('oi-stopwatch-preset-form');
    if (form) form.hidden = true;
    OI.toast(`Preset saved: ${name}.`, 'good');
  }

  function usePreset(id) {
    const preset = prefs.presets.find((p) => p.id === id);
    if (!preset) return;
    sw.target = preset.seconds * 1000;
    const input = OI.byId('swTarget');
    if (input) input.value = preset.seconds % 60 === 0 ? String(preset.seconds / 60) : '';
    if (typeof window.save === 'function') window.save();
    if (typeof window.drawStopwatch === 'function') window.drawStopwatch();
    OI.toast(`Target set to ${API.formatShort(preset.seconds * 1000)} (${preset.name}).`, 'good');
  }

  function deletePreset(id) {
    const preset = prefs.presets.find((p) => p.id === id);
    if (!preset) return;
    prefs.presets = prefs.presets.filter((p) => p.id !== id);
    savePrefs();
    renderPresetChips();
    OI.toast(`Preset removed: ${preset.name}.`, 'good');
  }

  function populateNotePicker(select) {
    if (!select) return;
    const notes = Array.isArray(state.notes) ? state.notes : [];
    const previous = select.value;
    select.innerHTML = '';
    if (!notes.length) {
      const option = document.createElement('option');
      option.value = '';
      option.textContent = 'No notes yet';
      select.append(option);
      select.disabled = true;
      return;
    }
    select.disabled = false;
    notes.forEach((note) => {
      const option = document.createElement('option');
      option.value = note.id;
      option.textContent = String(note.title || 'Untitled note').slice(0, 60);
      select.append(option);
    });
    if (previous && notes.some((n) => n.id === previous)) select.value = previous;
    else if (linkedNote && notes.some((n) => n.id === linkedNote.id)) select.value = linkedNote.id;
  }

  /* ---------- history tools ---------- */

  function buildHistoryTools() {
    const clearBtn = OI.byId('clearHistory');
    if (!clearBtn || OI.byId('oi-stopwatch-history-tools')) return;
    const head = clearBtn.closest('.list-head');
    const box = OI.el('div', 'oi-row oi-stopwatch-history-tools');
    box.id = 'oi-stopwatch-history-tools';
    box.innerHTML = '<input class="oi-input" id="oi-stopwatch-history-search" type="search" maxlength="60" placeholder="Search runs by name or date…" aria-label="Search saved stopwatch runs"><button class="oi-btn" type="button" data-oi-sw="history-export" title="Download all saved runs as a CSV file">Export CSV</button>';
    if (head && head.parentNode) head.after(box);
    else {
      const list = OI.byId('historyList');
      if (list && list.parentNode) list.parentNode.insertBefore(box, list);
    }
    const search = OI.byId('oi-stopwatch-history-search');
    if (search) {
      search.addEventListener('input', () => {
        historyQuery = search.value;
        if (typeof window.renderHistory === 'function') window.renderHistory();
      });
    }
  }

  /* ---------- start flow: countdown, click-through hint ---------- */

  function bindStartButton() {
    const button = OI.byId('swStart');
    if (!button || button.dataset.oiSwBound === '1') return;
    const clone = button.cloneNode(true);
    clone.dataset.oiSwBound = '1';
    button.replaceWith(clone);
    clone.addEventListener('click', requestStart);
  }

  function requestStart() {
    if (typeof sw === 'undefined' || !sw) return;
    if (sw.running) {
      if (typeof window.toggleStopwatch === 'function') window.toggleStopwatch();
      return;
    }
    if (countdownTimer) {
      cancelCountdown(true);
      return;
    }
    if (API.firstUseHintNeeded(settings.stopwatch.onStart, prefs)) {
      showPassthroughHint();
      return;
    }
    const fresh = sw.elapsed === 0 && sw.laps.length === 0;
    if (prefs.countdown && fresh) {
      startCountdown();
      return;
    }
    if (typeof window.toggleStopwatch === 'function') window.toggleStopwatch();
  }

  function showCountdown(n) {
    const text = OI.byId('swText');
    if (text) text.textContent = String(n);
    const sub = OI.byId('swSub');
    if (sub) sub.textContent = `STARTING IN ${n}…`;
    syncBigModal();
  }

  function startCountdown() {
    if (countdownTimer) return;
    unlockAudioSafe();
    let n = 3;
    countdownLeft = n;
    showCountdown(n);
    playToneSafe(660, 0.07);
    countdownTimer = setInterval(() => {
      n -= 1;
      if (n <= 0) {
        clearInterval(countdownTimer);
        countdownTimer = null;
        countdownLeft = 0;
        try {
          if (typeof window.toggleStopwatch === 'function') window.toggleStopwatch();
        } catch (err) {
          /* ignore */
        }
        return;
      }
      countdownLeft = n;
      showCountdown(n);
      playToneSafe(660, 0.07);
    }, 1000);
  }

  function cancelCountdown(announce) {
    clearInterval(countdownTimer);
    countdownTimer = null;
    countdownLeft = 0;
    try {
      if (typeof window.drawStopwatch === 'function') window.drawStopwatch();
    } catch (err) {
      /* ignore */
    }
    if (announce) OI.toast('Countdown cancelled.');
  }

  function showPassthroughHint() {
    const box = OI.byId('oi-stopwatch-passthrough-hint');
    if (!box) return;
    const hotkey = settings && settings.stopwatch && settings.stopwatch.hotkey ? String(settings.stopwatch.hotkey).replace(/\+/g, ' + ') : 'Ctrl + Alt + S';
    box.innerHTML = `<div class="oi-title">Click-through starts with the stopwatch</div><p class="oi-note">The overlay will become click-through when timing starts. Press ${OI.esc(hotkey)} to pause and get it back.</p><div class="oi-row"><button class="oi-btn primary" type="button" data-oi-sw="passthrough-go">Start anyway</button><button class="oi-btn" type="button" data-oi-sw="passthrough-cancel">Not now</button></div>`;
    box.hidden = false;
    const go = box.querySelector('[data-oi-sw="passthrough-go"]');
    if (go) go.focus();
  }

  function hidePassthroughHint() {
    const box = OI.byId('oi-stopwatch-passthrough-hint');
    if (box) box.hidden = true;
  }

  /* ---------- laps: undo + sort ---------- */

  function undoLastLap() {
    if (!lapUndoStack.length) {
      OI.toast('No lap to undo.');
      return;
    }
    const snap = lapUndoStack.pop();
    applyingLapUndo = true;
    try {
      sw.laps = snap.map((l) => ({ n: l.n, total: l.total }));
      if (typeof window.save === 'function') window.save();
      if (typeof window.renderLaps === 'function') window.renderLaps();
    } finally {
      if (applyingLapUndo) applyingLapUndo = false;
    }
    OI.toast('Last lap undone.', 'good');
  }

  function toggleSortLaps() {
    prefs.sortMode = prefs.sortMode === 'fastest' ? 'newest' : 'fastest';
    savePrefs();
    refreshExtras();
    if (typeof window.renderLaps === 'function') window.renderLaps();
  }

  /* ---------- history actions ---------- */

  function handleRunAction(act, id) {
    const session = sw.sessions.find((s) => s.id === id);
    if (!session) return;
    const runs = readRuns();
    const meta = runs[id] || blankMeta();
    if (act === 'copy') {
      OI.copy(API.runSummaryText(session, meta, prefs.showCentis)).then((ok) => OI.toast(ok ? 'Run copied.' : 'Could not copy.', ok ? 'good' : 'bad'));
    } else if (act === 'note') {
      sendRunToNotes(session, meta);
    } else if (act === 'laps') {
      if (expandedRuns.has(id)) expandedRuns.delete(id);
      else expandedRuns.add(id);
      if (typeof window.renderHistory === 'function') window.renderHistory();
    } else if (act === 'delete') {
      deleteRun(id);
    }
  }

  function renameRun(id, value) {
    const runs = readRuns();
    const meta = runs[id] || blankMeta();
    const name = String(value || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    meta.name = name;
    meta.subject = name || meta.noteTitle || '';
    runs[id] = meta;
    writeRuns(runs);
    syncStudyLog();
    if (typeof window.renderHistory === 'function') window.renderHistory();
    OI.toast(name ? `Run named "${name}".` : 'Run name cleared.', 'good');
  }

  function deleteRun(id) {
    const index = sw.sessions.findIndex((s) => s.id === id);
    if (index < 0) return;
    const removed = sw.sessions.splice(index, 1)[0];
    const runs = readRuns();
    const meta = runs[id] || null;
    expandedRuns.delete(id);
    if (typeof window.save === 'function') window.save();
    if (typeof window.renderHistory === 'function') window.renderHistory();
    if (typeof window.showToolUndo === 'function') {
      window.showToolUndo(`Deleted run ${API.formatShort(removed.total)}.`, 'Undo', () => {
        sw.sessions.splice(Math.min(index, sw.sessions.length), 0, removed);
        if (meta) {
          const nextRuns = readRuns();
          nextRuns[id] = meta;
          writeRuns(nextRuns);
        }
        knownSessions.add(id);
        syncStudyLog();
        if (typeof window.save === 'function') window.save();
        if (typeof window.renderHistory === 'function') window.renderHistory();
      });
    } else {
      OI.toast('Run deleted.', 'good');
    }
  }

  function sendRunToNotes(session, meta) {
    const m = meta || blankMeta();
    const md = API.runMarkdown(session, m, prefs.showCentis);
    const ended = API.dateLabel(session.endedAt);
    const title = `Stopwatch — ${API.runTitle(session, m)}${ended ? ` · ${ended}` : ''}`.slice(0, 100);
    try {
      let note = null;
      if (typeof window.createNote === 'function') note = window.createNote(null);
      if (note) {
        note.title = title;
        const block = note.blocks && note.blocks[0];
        if (block && block.type === 'text') block.text = md;
        note.updatedAt = new Date().toISOString();
      } else if (state && Array.isArray(state.notes) && window.OverlayShared && typeof window.OverlayShared.normalizeNote === 'function') {
        note = window.OverlayShared.normalizeNote({ title, blocks: [{ id: OI.uid('b'), type: 'text', text: md }] });
        if (note) state.notes.unshift(note);
      }
      if (!note) {
        OI.toast('Could not create a note.', 'bad');
        return;
      }
      if (typeof window.save === 'function') window.save();
      if (typeof window.renderNotes === 'function') window.renderNotes();
      OI.toast('Run sent to Notes.', 'good');
    } catch (err) {
      OI.toast('Could not send the run to Notes.', 'bad');
    }
  }

  function exportHistoryCsv() {
    const csv = API.historyCsv(sw.sessions, readRuns(), prefs.showCentis);
    const name = `overlay-stopwatch-history-${OI.dayKey(new Date())}.csv`;
    let ok = false;
    try {
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = name;
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      setTimeout(() => {
        try {
          link.remove();
          URL.revokeObjectURL(url);
        } catch (err) {
          /* ignore */
        }
      }, 800);
      ok = true;
    } catch (err) {
      ok = false;
    }
    if (!ok) {
      OI.copy(csv).then((done) => OI.toast(done ? 'CSV copied to the clipboard.' : 'Could not export the history.', done ? 'good' : 'bad'));
      return;
    }
    OI.toast(`${sw.sessions.length} runs exported as CSV.`, 'good');
  }

  /* ---------- start from a note ---------- */

  function activeNote() {
    let id = null;
    try {
      if (typeof notesUi !== 'undefined' && notesUi && notesUi.activeNoteId) id = notesUi.activeNoteId;
    } catch (err) {
      id = null;
    }
    return (Array.isArray(state.notes) ? state.notes : []).find((n) => n.id === id) || null;
  }

  function startWithNote(note) {
    if (!note) {
      OI.toast('Pick or open a note first.', 'bad');
      return;
    }
    linkedNote = { id: note.id, title: String(note.title || 'Untitled note').slice(0, 80) };
    updateNoteLabel();
    if (!sw.running) {
      try {
        if (typeof window.setTab === 'function') window.setTab('stopwatch');
      } catch (err) {
        /* ignore */
      }
      requestStart();
      if (!countdownTimer && sw.running) OI.toast(`Stopwatch started for ${linkedNote.title}.`, 'good');
    } else {
      OI.toast(`Linked current run to ${linkedNote.title}.`, 'good');
    }
  }

  function startFromActiveNote() {
    startWithNote(activeNote());
  }

  function startFromPickedNote() {
    const pick = OI.byId('oi-stopwatch-note-pick');
    const id = pick ? pick.value : '';
    const note = (Array.isArray(state.notes) ? state.notes : []).find((n) => n.id === id) || null;
    if (!note) {
      OI.toast('Pick a note first.', 'bad');
      return;
    }
    startWithNote(note);
  }

  function updateNoteLabel() {
    const label = OI.byId('oi-stopwatch-note-label');
    if (!label) return;
    if (linkedNote) {
      label.hidden = false;
      label.textContent = `Run for: ${linkedNote.title}`;
    } else {
      label.hidden = true;
      label.textContent = '';
    }
  }

  function injectNoteButtons() {
    const buttons = document.querySelectorAll('[data-ed="sendTasks"]');
    buttons.forEach((btn) => {
      const parent = btn.parentElement;
      if (!parent) return;
      if (parent.querySelector('.oi-stopwatch-note-btn')) return;
      const extra = OI.el('button', 'btn slim oi-stopwatch-note-btn', 'Start stopwatch');
      extra.type = 'button';
      extra.dataset.oiSw = 'note-start';
      extra.title = 'Start the stopwatch for this note';
      btn.after(extra);
    });
  }

  /* ---------- big distraction-free view ---------- */

  function openBigView() {
    if (bigModal) return;
    const wrap = OI.el('div', 'oi-stopwatch-modal');
    wrap.id = 'oi-stopwatch-modal';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');
    wrap.setAttribute('aria-label', 'Stopwatch big view');
    wrap.innerHTML = `<div class="oi-stopwatch-modal-card"><div class="oi-stopwatch-modal-time" id="oi-stopwatch-modal-time">00:00.00</div><div class="oi-stopwatch-modal-sub" id="oi-stopwatch-modal-sub">READY</div><div class="oi-stopwatch-modal-actions"><button class="oi-btn primary" type="button" data-oi-sw="modal-start" id="oi-stopwatch-modal-start">Start</button><button class="oi-btn" type="button" data-oi-sw="modal-lap" id="oi-stopwatch-modal-lap">Lap</button><button class="oi-btn" type="button" data-oi-sw="modal-reset">Reset</button><button class="oi-btn" type="button" data-oi-sw="modal-close">Close</button></div><p class="oi-muted oi-tight">Space start or pause · L lap · R reset · Esc close</p></div>`;
    wrap.addEventListener('click', (event) => {
      if (event.target === wrap) closeBigView();
    });
    document.body.appendChild(wrap);
    bigModal = wrap;
    syncBigModal();
    const closeBtn = wrap.querySelector('[data-oi-sw="modal-close"]');
    if (closeBtn) closeBtn.focus();
  }

  function closeBigView() {
    if (!bigModal) return;
    bigModal.remove();
    bigModal = null;
  }

  function syncBigModal() {
    if (!bigModal) return;
    const ms = swElapsed();
    const time = OI.byId('oi-stopwatch-modal-time');
    const sub = OI.byId('oi-stopwatch-modal-sub');
    const start = OI.byId('oi-stopwatch-modal-start');
    const lap = OI.byId('oi-stopwatch-modal-lap');
    if (time) time.textContent = countdownTimer ? String(countdownLeft) : API.formatStopwatch(ms, prefs.showCentis);
    if (sub) sub.textContent = countdownTimer ? `STARTING IN ${countdownLeft}…` : sw.running ? 'RUNNING' : ms > 0 ? 'PAUSED' : 'READY';
    if (start) start.textContent = sw.running ? 'Pause' : countdownTimer ? 'Cancel countdown' : ms > 0 || sw.laps.length ? 'Resume' : 'Start';
    if (lap) lap.disabled = !sw.running;
  }

  /* ---------- actions and events ---------- */

  function handleAction(action, el) {
    switch (action) {
      case 'preset-add': {
        const form = OI.byId('oi-stopwatch-preset-form');
        if (form) {
          form.hidden = !form.hidden;
          if (!form.hidden) {
            const input = OI.byId('oi-stopwatch-preset-name');
            if (input) input.focus();
          }
        }
        break;
      }
      case 'preset-cancel': {
        const form = OI.byId('oi-stopwatch-preset-form');
        if (form) form.hidden = true;
        break;
      }
      case 'preset-save':
        savePresetFromForm();
        break;
      case 'preset-use':
        usePreset(el.dataset.presetId);
        break;
      case 'preset-del':
        deletePreset(el.dataset.presetId);
        break;
      case 'undo-lap':
        undoLastLap();
        break;
      case 'sort-laps':
        toggleSortLaps();
        break;
      case 'big-view':
        openBigView();
        break;
      case 'note-pick-go':
        startFromPickedNote();
        break;
      case 'note-start':
        startFromActiveNote();
        break;
      case 'history-export':
        exportHistoryCsv();
        break;
      case 'passthrough-go':
        hidePassthroughHint();
        prefs.passthroughHintSeen = true;
        savePrefs();
        if (prefs.countdown && sw.elapsed === 0 && sw.laps.length === 0) startCountdown();
        else if (typeof window.toggleStopwatch === 'function') window.toggleStopwatch();
        break;
      case 'passthrough-cancel':
        hidePassthroughHint();
        break;
      case 'modal-close':
        closeBigView();
        break;
      case 'modal-start':
        requestStart();
        break;
      case 'modal-lap':
        if (sw.running && typeof window.lapStopwatch === 'function') window.lapStopwatch();
        break;
      case 'modal-reset':
        if (typeof window.resetStopwatch === 'function') window.resetStopwatch();
        break;
      default:
        break;
    }
  }

  function onKeydown(event) {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === 'Escape' && bigModal) {
      event.preventDefault();
      closeBigView();
      return;
    }
    try {
      if (typeof captureTarget !== 'undefined' && captureTarget) return;
      if (typeof ringOpen !== 'undefined' && ringOpen) return;
    } catch (err) {
      /* ignore */
    }
    const modalOn = Boolean(bigModal);
    const panel = OI.byId('panel-stopwatch');
    if (!modalOn) {
      if (!panel || panel.hidden) return;
      try {
        if (state.tab !== 'stopwatch') return;
      } catch (err) {
        /* ignore */
      }
    }
    const target = event.target && event.target.closest ? event.target : null;
    if (target && target.closest && target.closest('input, textarea, select, [contenteditable="true"]')) return;
    const key = event.key;
    if (key === ' ' || key === 'Spacebar') {
      if (!modalOn && target && target.closest && target.closest('button, a')) return;
      event.preventDefault();
      requestStart();
    } else if (key === 'l' || key === 'L') {
      event.preventDefault();
      if (sw.running && typeof window.lapStopwatch === 'function') window.lapStopwatch();
    } else if (key === 'r' || key === 'R') {
      event.preventDefault();
      if ((sw.running || swElapsed() > 0 || sw.laps.length > 0) && typeof window.resetStopwatch === 'function') window.resetStopwatch();
    }
  }

  function bindEvents() {
    document.addEventListener('click', (event) => {
      const actEl = event.target && event.target.closest ? event.target.closest('[data-oi-sw]') : null;
      if (actEl) {
        event.preventDefault();
        handleAction(actEl.dataset.oiSw, actEl);
        return;
      }
      const runEl = event.target && event.target.closest ? event.target.closest('#historyList [data-run-act]') : null;
      if (runEl) {
        event.preventDefault();
        handleRunAction(runEl.dataset.runAct, runEl.dataset.run);
      }
    });
    document.addEventListener('change', (event) => {
      const input = event.target && event.target.closest ? event.target.closest('#historyList input[data-run-name]') : null;
      if (input) renameRun(input.dataset.runName, input.value);
    });
    document.addEventListener('keydown', onKeydown);
  }

  function heartbeat() {
    try {
      updateChip();
      applyStopwatchTitle();
      syncBigModal();
      updateNoteLabel();
    } catch (err) {
      /* ignore */
    }
  }

  OI.ready(init);
})();
