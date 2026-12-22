'use strict';

/* Overlay 2.23 Good/Great ideas — Timer add-on (20 ideas, all under 25% overlap).
   Loaded after app.js; renders are enhanced by wrapping the app's own functions.
   Side data lives in localStorage under overlay_ideas_v1_timer_*.

   ELECTRON NEEDS (electron/preload.js + electron/main.js):
   - preload: setTrayTooltip: (text) => ipcRenderer.send('overlay:tray-tooltip', String(text == null ? '' : text).slice(0, 80))
   - main: ipcMain.on('overlay:tray-tooltip', (_event, text) => { if (tray && !tray.isDestroyed()) tray.setToolTip(String(text || '').trim() || 'Overlay'); })
   The renderer calls window.overlay.setTrayTooltip(text) only when the bridge exists. */
(function () {
  const OI = typeof window !== 'undefined' ? window.OverlayIdeasKit : null;
  const MIN = 60000;
  const DAY = 86400000;
  const MAX_DURATION = (23 * 3600 + 59 * 60 + 59) * 1000;
  const URGENCY = ['mild', 'alert', 'red'];
  const PROFILE_NAMES = ['Study', 'Cooking', 'Work'];
  const KEEP_RING_GAP_MS = 10000;
  const KEEP_RING_MAX = 6;
  const HOLD_DELETE_MS = 600;
  const FINISHED_MAX_AGE_MS = 30 * 60000;
  const SCHEDULE_CATCHUP_MS = 3 * 60000;
  const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
  const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  /* ================= pure helpers ================= */

  function clampInt(value, lo, hi) {
    const n = Math.round(Number(value));
    if (!Number.isFinite(n)) return lo;
    return Math.min(hi, Math.max(lo, n));
  }
  function pad2(n) {
    return String(Math.max(0, Math.floor(Number(n) || 0))).padStart(2, '0');
  }
  function clock(ms) {
    const total = Math.max(0, Math.ceil((Number(ms) || 0) / 1000));
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = total % 60;
    return hours > 0 ? `${hours}:${pad2(minutes)}:${pad2(seconds)}` : `${pad2(minutes)}:${pad2(seconds)}`;
  }
  function leftOf(item, now) {
    if (!item) return 0;
    const at = Number.isFinite(Number(now)) ? Number(now) : Date.now();
    if (item.running && item.endsAt) return Math.max(0, Number(item.endsAt) - at);
    return Math.max(0, Number(item.remaining) || 0);
  }
  function isEndingSoon(item, now) {
    return Boolean(item && item.running && item.endsAt) && leftOf(item, now) > 0 && leftOf(item, now) < 60000;
  }

  /* 1. Again on a finished timer. */
  function againPlan(item, now) {
    const duration = Math.min(MAX_DURATION, Math.max(1000, Math.round(Number(item && item.duration) || MIN)));
    const at = Number.isFinite(Number(now)) ? Number(now) : Date.now();
    return { running: true, remaining: duration, endsAt: at + duration, phase: 'work', repeatIndex: 1, fadeArmed: false };
  }

  /* 2. Pause all / Resume all. Only timers with time left change; DONE rows stay DONE. */
  function pauseAll(timers, now) {
    let count = 0;
    (Array.isArray(timers) ? timers : []).forEach((item) => {
      if (!item || !item.running) return;
      const left = leftOf(item, now);
      if (!(left > 0)) return;
      item.remaining = left;
      item.running = false;
      item.endsAt = null;
      item.fadeArmed = false;
      count += 1;
    });
    return count;
  }
  function resumeAll(timers, now) {
    const at = Number.isFinite(Number(now)) ? Number(now) : Date.now();
    let count = 0;
    (Array.isArray(timers) ? timers : []).forEach((item) => {
      if (!item || item.running) return;
      const left = leftOf(item, at);
      if (!(left > 0)) return;
      item.remaining = left;
      item.endsAt = at + left;
      item.running = true;
      item.fadeArmed = false;
      count += 1;
    });
    return count;
  }

  /* 3. Snooze 5 min from a finished row. */
  function snoozePlan(item, minutes, now) {
    const mins = clampInt(minutes == null ? 5 : minutes, 1, 180);
    const duration = mins * MIN;
    const at = Number.isFinite(Number(now)) ? Number(now) : Date.now();
    return {
      duration,
      remaining: duration,
      endsAt: at + duration,
      running: true,
      phase: 'work',
      repeatIndex: 1,
      repeats: 1,
      repeatBreak: 0,
      followUp: 0,
      fadeArmed: false,
    };
  }

  /* 4. Overrun badge: time since a timer finished, shown from one minute on. */
  function overrunLabel(finishedAt, now) {
    const at = Number(finishedAt);
    const base = Number.isFinite(Number(now)) ? Number(now) : Date.now();
    if (!Number.isFinite(at) || at <= 0) return '';
    const elapsed = base - at;
    if (elapsed < MIN) return '';
    return `+${pad2(Math.floor(elapsed / MIN))}:${pad2(Math.floor((elapsed % MIN) / 1000))} late`;
  }

  /* 5. Relative "ended 12 min ago" label on finished timers. */
  function endedAgoLabel(finishedAt, now) {
    const at = Number(finishedAt);
    const base = Number.isFinite(Number(now)) ? Number(now) : Date.now();
    if (!Number.isFinite(at) || at <= 0) return '';
    const ago = Math.max(0, base - at);
    if (ago < MIN) return 'just now';
    if (ago < 3600000) return `ended ${Math.round(ago / MIN)} min ago`;
    if (ago < DAY) return `ended ${Math.round(ago / 3600000)} h ago`;
    return `ended ${Math.round(ago / DAY)} d ago`;
  }

  /* 6. Timer lines inside a note: "25m: revise chapter 3". */
  function parseDurationText(raw) {
    let s = String(raw == null ? '' : raw).trim().toLowerCase();
    if (!s) return 0;
    let total = 0;
    let found = false;
    s = s.replace(/(\d{1,3})\s*h(?:ours?|rs?)?\b/g, (_, n) => {
      total += Number(n) * 3600000;
      found = true;
      return ' ';
    });
    s = s.replace(/(\d{1,4})\s*m(?:in(?:ute)?s?)?\b/g, (_, n) => {
      total += Number(n) * MIN;
      found = true;
      return ' ';
    });
    s = s.replace(/(\d{1,4})\s*s(?:ec(?:ond)?s?)?\b/g, (_, n) => {
      total += Number(n) * 1000;
      found = true;
      return ' ';
    });
    return found ? total : 0;
  }
  function parseNoteTimerLine(line) {
    let s = String(line == null ? '' : line).trim();
    if (!s) return null;
    s = s.replace(/^[-*+]\s+/, '').replace(/^\[[ xX]\]\s+/, '').replace(/^timer\s+/i, '');
    const m = /^((?=\d)(?:\d{1,3}\s*h(?:ours?|rs?)?\s*)?(?:\d{1,4}\s*m(?:in(?:ute)?s?)?\s*)?(?:\d{1,4}\s*s(?:ec(?:ond)?s?)?\s*)?)\s*(?::|[–—]|-)\s*(.+)$/i.exec(s);
    if (!m) return null;
    if (!/[hms]/i.test(m[1])) return null;
    const durationMs = parseDurationText(m[1]);
    if (!(durationMs >= 1000) || durationMs > MAX_DURATION) return null;
    const note = m[2].replace(/\s+/g, ' ').trim().slice(0, 80);
    if (!note) return null;
    return { durationMs, note };
  }
  function parseNoteTimerLines(text) {
    return String(text == null ? '' : text)
      .split(/\r?\n/)
      .map(parseNoteTimerLine)
      .filter(Boolean)
      .slice(0, 20);
  }

  /* 7. Human duration preview under the H / M / S fields (mirrors the 24 h cap). */
  function durationMsFromParts(h, m, s) {
    const hh = clampInt(h == null || h === '' ? 0 : h, 0, 23);
    const mm = clampInt(m == null || m === '' ? 0 : m, 0, 59);
    const ss = clampInt(s == null || s === '' ? 0 : s, 0, 59);
    return (hh * 3600 + mm * 60 + ss) * 1000;
  }
  function formatDurationHuman(ms) {
    const total = Math.max(0, Math.round((Number(ms) || 0) / 1000));
    if (!total) return 'Set a duration';
    const capped = Math.min(total, 24 * 3600 - 1);
    const h = Math.floor(capped / 3600);
    const m = Math.floor((capped % 3600) / 60);
    const s = capped % 60;
    const parts = [];
    if (h) parts.push(`${h} h`);
    if (m) parts.push(`${m} min`);
    if (s) parts.push(`${s} s`);
    return parts.join(' ');
  }

  /* 8. Auto-remove finished timers 30 minutes after they end. */
  function staleFinishedIds(timers, meta, now, maxAgeMs) {
    const max = Number.isFinite(Number(maxAgeMs)) ? Number(maxAgeMs) : FINISHED_MAX_AGE_MS;
    const at = Number.isFinite(Number(now)) ? Number(now) : Date.now();
    return (Array.isArray(timers) ? timers : [])
      .filter((item) => {
        if (!item || item.running || leftOf(item, at) > 0) return false;
        const m = meta && meta[item.id];
        const stamp = m ? Number(m.finishedAt || m.removalSince) : NaN;
        return Number.isFinite(stamp) && stamp > 0 && at - stamp >= max;
      })
      .map((item) => item.id);
  }

  /* 9. Timer history log: last 10 finished timers, newest first. */
  function historyEntry(item, finishedAt) {
    const at = Number.isFinite(Number(finishedAt)) ? Number(finishedAt) : Date.now();
    return {
      key: `${item && item.id}:${at}`,
      timerId: item && item.id,
      note: String((item && item.note) || '').slice(0, 80),
      duration: Math.min(MAX_DURATION, Math.max(1000, Math.round(Number(item && item.duration) || MIN))),
      urgency: item && URGENCY.includes(item.urgency) ? item.urgency : '',
      sound: String((item && item.sound) || '').slice(0, 64),
      repeats: clampInt(item && item.repeats, 1, 20),
      repeatBreak: clampInt(item && item.repeatBreak, 0, 60),
      followUp: clampInt(item && item.followUp, 0, 240),
      finishedAt: at,
    };
  }
  function recordHistory(history, entry, max) {
    const cap = clampInt(max == null ? 10 : max, 1, 50);
    const list = (Array.isArray(history) ? history : []).filter((e) => e && typeof e === 'object');
    if (!entry || typeof entry !== 'object') return list.slice(0, cap);
    const key = entry.key || `${entry.timerId || entry.id || ''}:${entry.finishedAt || 0}`;
    const clean = Object.assign({}, entry, { key });
    const rest = list.filter((e) => (e.key || `${e.timerId || e.id || ''}:${e.finishedAt || 0}`) !== key);
    return [clean].concat(rest).slice(0, cap);
  }
  function historyPlan(entry, now) {
    const duration = Math.min(MAX_DURATION, Math.max(1000, Math.round(Number(entry && entry.duration) || MIN)));
    const at = Number.isFinite(Number(now)) ? Number(now) : Date.now();
    return {
      duration,
      remaining: duration,
      endsAt: at + duration,
      running: true,
      note: String((entry && entry.note) || '').slice(0, 80),
      urgency: entry && URGENCY.includes(entry.urgency) ? entry.urgency : '',
      sound: String((entry && entry.sound) || '').slice(0, 64),
      repeats: clampInt(entry && entry.repeats, 1, 20),
      repeatIndex: 1,
      repeatBreak: clampInt(entry && entry.repeatBreak, 0, 60),
      followUp: clampInt(entry && entry.followUp, 0, 240),
      pinned: false,
    };
  }

  /* 10. "Copy summary" text for a timer. */
  function timerSummary(item, now, opts) {
    const o = opts && typeof opts === 'object' ? opts : {};
    const it = item && typeof item === 'object' ? item : {};
    const duration = Math.max(0, Number(it.duration) || 0);
    const urgencyKey = URGENCY.includes(it.urgency) ? it.urgency : URGENCY.includes(o.defaultUrgency) ? o.defaultUrgency : 'mild';
    const urgencyLabel = urgencyKey === 'red' ? 'RED ALERT' : urgencyKey === 'alert' ? 'Alert' : 'Mild';
    const sound = it.sound ? String(it.sound) : o.defaultSound ? String(o.defaultSound) : 'default';
    const repeats = clampInt(it.repeats, 1, 20);
    const round = repeats > 1
      ? it.phase === 'break'
        ? `Break before round ${Math.min(repeats, clampInt(it.repeatIndex, 1, repeats) + 1)} of ${repeats}`
        : `Round ${clampInt(it.repeatIndex, 1, repeats)} of ${repeats}`
      : 'once';
    const parts = [it.note || 'Timer', clock(duration), urgencyLabel, sound, round];
    if (it.running && it.endsAt) {
      const d = new Date(Number(it.endsAt));
      if (!Number.isNaN(d.getTime())) parts.push(`ends ${pad2(d.getHours())}:${pad2(d.getMinutes())}`);
    }
    return parts.join(' · ');
  }

  /* 11. Preset share code: "25 Focus;5 Break". */
  function encodePresetCode(presets) {
    return (Array.isArray(presets) ? presets : [])
      .filter((p) => p && Number.isFinite(Number(p.minutes)))
      .slice(0, 8)
      .map((p) => {
        const mins = clampInt(p.minutes, 1, 1439);
        const name = String(p.name == null ? '' : p.name).replace(/[;\r\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 20) || `${mins} MIN`;
        return `${mins} ${name}`;
      })
      .join(';');
  }
  function decodePresetCode(code) {
    const out = [];
    String(code == null ? '' : code).slice(0, 2000).split(/[;\n]+/).forEach((part) => {
      if (out.length >= 8) return;
      const m = /^(\d{1,4})\s*[:,]?\s*(.*)$/.exec(part.trim());
      if (!m) return;
      const minutes = Number(m[1]);
      if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1439) return;
      const name = String(m[2] || '').replace(/[;\r\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 20) || `${minutes} MIN`;
      out.push({ name, minutes });
    });
    return out;
  }

  /* 12. Preset profiles: Study / Cooking / Work. */
  function normalizePreset(p) {
    if (!p || typeof p !== 'object') return null;
    const minutes = Math.round(Number(p.minutes));
    if (!Number.isFinite(minutes) || minutes < 1 || minutes > 1439) return null;
    const name = String(p.name == null ? '' : p.name).replace(/\s+/g, ' ').trim().slice(0, 20) || `${minutes} MIN`;
    return { name, minutes };
  }
  function defaultProfiles() {
    const mk = (mins) => mins.map((minutes) => ({ name: `${minutes} MIN`, minutes }));
    return { active: 'Study', lists: { Study: mk([25, 5, 15]), Cooking: mk([3, 10, 45]), Work: mk([15, 25, 50]) } };
  }
  function normalizeProfiles(raw) {
    const base = defaultProfiles();
    const src = raw && typeof raw === 'object' ? raw : {};
    const listsSrc = src.lists && typeof src.lists === 'object' ? src.lists : {};
    const out = { active: PROFILE_NAMES.includes(src.active) ? src.active : 'Study', lists: {} };
    PROFILE_NAMES.forEach((name) => {
      const list = Array.isArray(listsSrc[name]) ? listsSrc[name] : base.lists[name];
      out.lists[name] = list.slice(0, 8).map(normalizePreset).filter(Boolean);
    });
    return out;
  }
  function profileList(profiles, name) {
    const p = normalizeProfiles(profiles);
    const list = PROFILE_NAMES.includes(name) ? p.lists[name] : p.lists.Study;
    return list.map((x) => Object.assign({}, x));
  }
  function switchProfile(profiles, fromName, presets, toName) {
    const p = normalizeProfiles(profiles);
    const from = PROFILE_NAMES.includes(fromName) ? fromName : p.active;
    p.lists[from] = (Array.isArray(presets) ? presets : []).slice(0, 8).map(normalizePreset).filter(Boolean);
    const to = PROFILE_NAMES.includes(toName) ? toName : 'Study';
    p.active = to;
    return { profiles: p, presets: p.lists[to].map((x) => Object.assign({}, x)) };
  }

  /* 13. Keep ringing until dismissed: rings at 0, 10, 20 ... seconds, max 6. */
  function keepRingSlots(startedAt, gapMs, max) {
    const gap = clampInt(gapMs == null ? KEEP_RING_GAP_MS : gapMs, 1000, 600000);
    const count = clampInt(max == null ? KEEP_RING_MAX : max, 1, 20);
    const base = Number.isFinite(Number(startedAt)) ? Number(startedAt) : 0;
    return Array.from({ length: count }, (_, i) => base + i * gap);
  }
  function keepRingCount(startedAt, dismissAt, gapMs, max) {
    const slots = keepRingSlots(startedAt, gapMs, max);
    if (dismissAt == null) return slots.length;
    const end = Number(dismissAt);
    if (!Number.isFinite(end)) return slots.length;
    return slots.filter((t) => t <= end).length;
  }

  /* 14. Tray tooltip shows the next running timer. */
  function trayTooltipText(timers, now) {
    const at = Number.isFinite(Number(now)) ? Number(now) : Date.now();
    const running = (Array.isArray(timers) ? timers : [])
      .filter((t) => t && t.running && t.endsAt)
      .map((t) => ({ t, left: Math.max(0, Number(t.endsAt) - at) }));
    if (!running.length) return 'Overlay';
    running.sort((a, b) => a.left - b.left);
    const top = running[0];
    const note = String(top.t.note || '').trim().slice(0, 30);
    return note ? `Overlay — ${note} ${clock(top.left)}` : `Overlay — ${clock(top.left)}`;
  }

  /* 17. Auto-pause running timers when away (idle time from Away mode). */
  function autoPauseAway(timers, idleSeconds, thresholdSeconds, now) {
    const idle = Number(idleSeconds);
    const threshold = Number(thresholdSeconds);
    if (!Number.isFinite(idle) || !Number.isFinite(threshold) || threshold <= 0 || idle < threshold) return 0;
    return pauseAll(timers, now);
  }

  /* 18. Daily scheduled timers ("weekdays at 09:00 start 25 min"). */
  function normalizeScheduleEntry(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const time = TIME_RE.test(String(raw.time || '')) ? String(raw.time) : '';
    if (!time) return null;
    let minutes = Number(raw.minutes);
    if (!Number.isFinite(minutes) && Number.isFinite(Number(raw.duration))) minutes = Number(raw.duration) / MIN;
    minutes = clampInt(minutes, 1, 1439);
    const days = Array.isArray(raw.days)
      ? [...new Set(raw.days.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort((a, b) => a - b)
      : [];
    return {
      id: typeof raw.id === 'string' && raw.id ? raw.id.slice(0, 64) : '',
      time,
      days,
      minutes,
      note: typeof raw.note === 'string' ? raw.note.slice(0, 80) : '',
      enabled: raw.enabled !== false,
      lastSlot: typeof raw.lastSlot === 'string' ? raw.lastSlot.slice(0, 40) : null,
    };
  }
  function formatScheduleDays(days) {
    const list = Array.isArray(days)
      ? [...new Set(days.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort((a, b) => a - b)
      : [];
    if (!list.length || list.length === 7) return 'Every day';
    if (list.join(',') === '1,2,3,4,5') return 'Weekdays';
    if (list.join(',') === '0,6') return 'Weekends';
    return list.map((d) => WEEKDAY_NAMES[d]).join(', ');
  }
  function scheduleSlotFor(date, time) {
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())} ${time}`;
  }
  function nextScheduledAt(entry, now) {
    const e = normalizeScheduleEntry(entry);
    if (!e) return null;
    const base = new Date(Number.isFinite(Number(now)) ? Number(now) : Date.now());
    if (Number.isNaN(base.getTime())) return null;
    const [hh, mm] = e.time.split(':').map(Number);
    for (let i = 0; i < 15; i += 1) {
      const at = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i, hh, mm, 0, 0);
      if (e.days.length && !e.days.includes(at.getDay())) continue;
      if (at.getTime() > base.getTime()) return at.getTime();
    }
    return null;
  }
  function scheduledDueSlot(entry, now, catchupMs) {
    const e = normalizeScheduleEntry(entry);
    if (!e || !e.enabled) return null;
    const base = new Date(Number.isFinite(Number(now)) ? Number(now) : Date.now());
    if (Number.isNaN(base.getTime())) return null;
    const win = Number.isFinite(Number(catchupMs)) ? Math.max(0, Number(catchupMs)) : SCHEDULE_CATCHUP_MS;
    const [hh, mm] = e.time.split(':').map(Number);
    for (let off = 0; off >= -1; off -= 1) {
      const at = new Date(base.getFullYear(), base.getMonth(), base.getDate() + off, hh, mm, 0, 0);
      if (e.days.length && !e.days.includes(at.getDay())) continue;
      const late = base.getTime() - at.getTime();
      if (late < 0 || late > win) continue;
      const slot = scheduleSlotFor(at, e.time);
      if (e.lastSlot !== slot) return slot;
    }
    return null;
  }

  /* 19. Undo a timer reset. */
  function resetSnapshot(item, now) {
    if (!item) return null;
    const left = leftOf(item, now);
    const changed = Boolean(item.running) || left !== Number(item.duration) || (item.phase || 'work') !== 'work' || Number(item.repeatIndex || 1) !== 1;
    return {
      id: item.id,
      remaining: left,
      running: Boolean(item.running && item.endsAt),
      endsAt: item.endsAt || null,
      phase: item.phase === 'break' ? 'break' : 'work',
      repeatIndex: clampInt(item.repeatIndex, 1, 20),
      fadeArmed: Boolean(item.fadeArmed),
      changed,
    };
  }
  function resetUndoPlan(snapshot, now) {
    if (!snapshot || typeof snapshot !== 'object') return null;
    const at = Number.isFinite(Number(now)) ? Number(now) : Date.now();
    const running = Boolean(snapshot.running && Number(snapshot.endsAt) > at);
    return {
      running,
      remaining: running ? Math.max(0, Number(snapshot.endsAt) - at) : Math.max(0, Number(snapshot.remaining) || 0),
      endsAt: running ? Number(snapshot.endsAt) : null,
      phase: snapshot.phase === 'break' ? 'break' : 'work',
      repeatIndex: clampInt(snapshot.repeatIndex, 1, 20),
      fadeArmed: false,
    };
  }

  /* 20. Hold-to-confirm delete, and the Timer tab key rules. */
  function holdDecision(elapsedMs, holdMs) {
    const need = clampInt(holdMs == null ? HOLD_DELETE_MS : holdMs, 100, 5000);
    return Number(elapsedMs) >= need ? 'fire' : 'cancel';
  }
  function keyAction(key, field) {
    const f = String(field || '');
    if (key === 'Enter' && (f === 'note' || f === 'duration')) return 'start';
    if (key === 'Escape' && f === 'note') return 'clear-note';
    if (key === 'Escape' && f === 'duration') return 'clear-field';
    if (key === 'Escape' && f === 'search') return 'clear-filter';
    return 'pass';
  }

  const T = {
    MIN, FINISHED_MAX_AGE_MS, KEEP_RING_GAP_MS, KEEP_RING_MAX, HOLD_DELETE_MS, PROFILE_NAMES,
    clock, leftOf, isEndingSoon, againPlan, pauseAll, resumeAll, snoozePlan, overrunLabel, endedAgoLabel,
    parseDurationText, parseNoteTimerLine, parseNoteTimerLines, durationMsFromParts, formatDurationHuman,
    staleFinishedIds, historyEntry, recordHistory, historyPlan, timerSummary, encodePresetCode, decodePresetCode,
    defaultProfiles, normalizeProfiles, profileList, switchProfile, keepRingSlots, keepRingCount, trayTooltipText,
    autoPauseAway, normalizeScheduleEntry, formatScheduleDays, nextScheduledAt, scheduledDueSlot,
    resetSnapshot, resetUndoPlan, holdDecision, keyAction,
  };
  window.OverlayIdeasTimer = T;

  /* ================= browser add-on ================= */
  if (typeof document === 'undefined' || !document.getElementById || !OI) return;

  const KEYS = {
    meta: 'timer_meta',
    flags: 'timer_flags',
    history: 'timer_history',
    profiles: 'timer_profiles',
    schedule: 'timer_schedule',
    options: 'timer_options',
  };
  const DEFAULT_OPTIONS = { autoRemoveFinished: true, autoPauseAway: true };
  let keepRing = null;
  let keepRingFiring = false;
  let lastTrayText = '';
  let noteTimerPop = null;
  let holdState = null;

  const getState = () => (typeof state !== 'undefined' ? state : null);
  const getSettings = () => (typeof settings !== 'undefined' ? settings : null);
  const timers = () => {
    const s = getState();
    return s && Array.isArray(s.timers) ? s.timers : [];
  };
  const findTimerById = (id) => timers().find((item) => item && item.id === id) || null;
  const saveNow = () => {
    if (typeof save === 'function') save();
  };
  const renderList = () => {
    if (typeof renderTimers === 'function') renderTimers();
  };
  const syncNow = () => {
    if (typeof syncModules === 'function') {
      try {
        syncModules(true);
      } catch (err) {
        /* module sync is optional */
      }
    }
  };
  function audioUnlock() {
    if (typeof unlockAudio === 'function') {
      try { unlockAudio(); } catch (err) { /* audio is optional */ }
    }
    if (typeof askNotifications === 'function') {
      try { askNotifications(); } catch (err) { /* notifications are optional */ }
    }
  }

  function readMeta() {
    const v = OI.read(KEYS.meta, {});
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  }
  function writeMeta(v) {
    OI.write(KEYS.meta, v);
  }
  function readFlags() {
    const v = OI.read(KEYS.flags, {});
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  }
  function writeFlags(v) {
    OI.write(KEYS.flags, v);
  }
  function readOptions() {
    const v = OI.read(KEYS.options, null);
    return Object.assign({}, DEFAULT_OPTIONS, v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  }
  function writeOptions(v) {
    OI.write(KEYS.options, Object.assign({}, DEFAULT_OPTIONS, v && typeof v === 'object' ? v : {}));
  }
  function readSchedule() {
    const v = OI.read(KEYS.schedule, []);
    return (Array.isArray(v) ? v : []).map(T.normalizeScheduleEntry).filter(Boolean);
  }
  function writeSchedule(list) {
    OI.write(KEYS.schedule, (Array.isArray(list) ? list : []).map(T.normalizeScheduleEntry).filter(Boolean));
  }
  function stampFinished(item, finishedAt) {
    const meta = readMeta();
    const prev = meta[item.id] && typeof meta[item.id] === 'object' ? meta[item.id] : {};
    meta[item.id] = Object.assign({}, prev, { finishedAt });
    delete meta[item.id].removalSince;
    writeMeta(meta);
  }
  function clearFinishedMeta(id) {
    const meta = readMeta();
    if (!meta[id]) return;
    delete meta[id];
    writeMeta(meta);
  }

  /* ---------- wraps ---------- */

  function afterFinish(item) {
    if (!item || typeof item !== 'object') return;
    const now = Date.now();
    if (item.running || T.leftOf(item, now) > 0) return;
    stampFinished(item, now);
    OI.write(KEYS.history, T.recordHistory(OI.read(KEYS.history, []), T.historyEntry(item, now), 10));
    armKeepRing(item);
    enhanceRows();
    syncExtrasUi(now);
    updateTrayTooltip();
  }
  function installFinishWrap() {
    const orig = window.finishTimer;
    if (typeof orig !== 'function') return;
    window.finishTimer = function (item) {
      const out = orig.apply(this, arguments);
      try {
        afterFinish(item);
      } catch (err) {
        console.error('[ideas-timer] finishTimer', err);
      }
      return out;
    };
  }
  function installResetWrap() {
    const orig = window.resetTimerItem;
    if (typeof orig !== 'function') return;
    window.resetTimerItem = function (id) {
      const item = findTimerById(id);
      const snap = item ? T.resetSnapshot(item, Date.now()) : null;
      if (keepRing && keepRing.timerId === id) cancelKeepRing();
      const out = orig.apply(this, arguments);
      try {
        if (snap && snap.changed) {
          clearFinishedMeta(id);
          const label = item && item.note ? `: ${item.note}` : '';
          if (typeof showToolUndo === 'function') showToolUndo(`Timer reset${label}.`, 'Undo reset', () => undoTimerReset(snap));
        }
      } catch (err) {
        console.error('[ideas-timer] resetTimerItem', err);
      }
      return out;
    };
  }
  function installDeleteWrap() {
    const orig = window.deleteTimerItem;
    if (typeof orig !== 'function') return;
    window.deleteTimerItem = function (id) {
      if (keepRing && keepRing.timerId === id) cancelKeepRing();
      return orig.apply(this, arguments);
    };
  }
  function installKeepRingWraps() {
    ['dismissRing', 'closeRing', 'snoozeCurrent', 'stopAlert'].forEach((name) => {
      const orig = window[name];
      if (typeof orig !== 'function') return;
      window[name] = function () {
        const skip = name === 'stopAlert' && keepRingFiring;
        if (!skip && keepRing) cancelKeepRing();
        return orig.apply(this, arguments);
      };
    });
  }
  function installPollIdleWrap() {
    const orig = window.pollIdle;
    if (typeof orig !== 'function') return;
    window.pollIdle = function () {
      const out = orig.apply(this, arguments);
      try {
        const after = () => {
          try { checkAwayAutoPause(); } catch (err) { console.error('[ideas-timer] away', err); }
        };
        if (out && typeof out.then === 'function') out.then(after, () => {});
        else after();
      } catch (err) {
        /* keep the app flow */
      }
      return out;
    };
  }
  function afterRenderTimers() {
    try { enhanceRows(); } catch (err) { console.error('[ideas-timer] rows', err); }
    try { syncExtrasUi(); } catch (err) { console.error('[ideas-timer] extras', err); }
    try { updateDurationPreview(); } catch (err) { /* optional */ }
    try { renderPresetProfiles(); } catch (err) { /* optional */ }
    try { updateTrayTooltip(); } catch (err) { /* optional */ }
  }
  function afterRenderPresets() {
    try { syncActiveProfile(); } catch (err) { console.error('[ideas-timer] profiles', err); }
    try { updateDurationPreview(); } catch (err) { /* optional */ }
    try { renderPresetProfiles(); } catch (err) { /* optional */ }
    try { updateShareCode(); } catch (err) { /* optional */ }
  }

  /* ---------- row enhancement ---------- */

  function enhanceRows() {
    const list = OI.byId('timerList');
    if (!list) return;
    const now = Date.now();
    const meta = readMeta();
    const flags = readFlags();
    let metaDirty = false;
    timers().forEach((item) => {
      if (!item || !item.id) return;
      const row = list.querySelector(`[data-timer="${item.id}"]`);
      if (!row) return;
      const left = T.leftOf(item, now);
      const done = !item.running && left <= 0;
      row.classList.toggle('ending-soon', T.isEndingSoon(item, now));
      if (!done) {
        if (meta[item.id]) {
          delete meta[item.id];
          metaDirty = true;
        }
        if (keepRing && keepRing.timerId === item.id && item.running) cancelKeepRing();
      }
      const actions = row.querySelector('.timer-actions');
      if (actions) {
        if (done && !actions.querySelector('[data-oi-act="again"]')) {
          const again = OI.el('button', 'row-btn oi-timer-act primary', 'Again');
          again.type = 'button';
          again.dataset.oiAct = 'again';
          again.title = 'Start this timer again with the same note and options';
          again.setAttribute('aria-label', 'Start this timer again');
          again.addEventListener('click', () => againTimer(item.id));
          const snooze = OI.el('button', 'row-btn oi-timer-act', 'Snooze 5');
          snooze.type = 'button';
          snooze.dataset.oiAct = 'snooze';
          snooze.title = 'Snooze this timer for 5 minutes';
          snooze.setAttribute('aria-label', 'Snooze this timer for 5 minutes');
          snooze.addEventListener('click', () => snoozeTimer(item.id, 5));
          actions.insertBefore(snooze, actions.firstChild);
          actions.insertBefore(again, actions.firstChild);
        }
        if (!actions.querySelector('[data-oi-act="summary"]')) {
          const summary = OI.el('button', 'row-btn oi-timer-act', 'Summary');
          summary.type = 'button';
          summary.dataset.oiAct = 'summary';
          summary.title = 'Copy a text summary of this timer';
          summary.setAttribute('aria-label', 'Copy a text summary of this timer');
          summary.addEventListener('click', () => copyTimerSummary(item.id));
          actions.append(summary);
        }
        const del = actions.querySelector('[data-act="delete"]');
        if (del) {
          del.title = 'Hold to delete (600 ms), or press twice';
          del.setAttribute('aria-label', 'Hold to delete timer');
        }
      }
      const config = row.querySelector('.item-config');
      if (config && !config.querySelector('[data-oi-field="keepRinging"]')) {
        const label = OI.el('label', 'oi-timer-keep');
        label.title = 'Ring again every 10 seconds until you dismiss it (up to 6 rings)';
        const box = document.createElement('input');
        box.type = 'checkbox';
        box.dataset.oiField = 'keepRinging';
        box.checked = Boolean(flags[item.id] && flags[item.id].keepRinging);
        box.addEventListener('change', () => setKeepRinging(item.id, box.checked));
        label.append(box, document.createTextNode(' Keep ringing until dismissed'));
        config.append(label);
      }
      const main = row.querySelector('.timer-main');
      const progress = row.querySelector('.timer-progress');
      if (main && progress) {
        let info = main.querySelector('.oi-timer-meta');
        const m = meta[item.id] || {};
        const overrun = done ? T.overrunLabel(m.finishedAt, now) : '';
        const ended = done ? T.endedAgoLabel(m.finishedAt, now) : '';
        if (overrun || ended) {
          if (!info) {
            info = OI.el('div', 'oi-timer-meta');
            progress.insertAdjacentElement('afterend', info);
          }
          info.textContent = '';
          if (overrun) {
            const badge = OI.el('span', 'oi-badge danger oi-timer-overrun', overrun);
            badge.title = 'This timer finished a while ago';
            info.append(badge);
          }
          if (ended) info.append(OI.el('span', 'oi-timer-ended', ended));
        } else if (info) {
          info.remove();
        }
      }
    });
    if (metaDirty) writeMeta(meta);
  }

  function applyEndingSoonClasses() {
    const now = Date.now();
    timers().forEach((item) => {
      if (!item || !item.id) return;
      const row = document.querySelector(`#timerList [data-timer="${item.id}"]`);
      if (row) row.classList.toggle('ending-soon', T.isEndingSoon(item, now));
    });
  }

  function setKeepRinging(id, on) {
    const flags = readFlags();
    if (on) flags[id] = { keepRinging: true };
    else delete flags[id];
    writeFlags(flags);
    if (!on && keepRing && keepRing.timerId === id) cancelKeepRing();
    OI.toast(on ? 'This timer will keep ringing until you dismiss it.' : 'Keep ringing is off for this timer.', '');
  }

  function againTimer(id) {
    const item = findTimerById(id);
    if (!item) return;
    audioUnlock();
    if (keepRing && keepRing.timerId === id) cancelKeepRing();
    Object.assign(item, T.againPlan(item, Date.now()));
    clearFinishedMeta(id);
    saveNow();
    renderList();
    syncNow();
  }

  function snoozeTimer(id, minutes) {
    const item = findTimerById(id);
    if (!item) return;
    audioUnlock();
    if (keepRing && keepRing.timerId === id) cancelKeepRing();
    const plan = T.snoozePlan(item, minutes, Date.now());
    Object.assign(item, plan);
    clearFinishedMeta(id);
    saveNow();
    renderList();
    syncNow();
    OI.toast(`Snoozed for ${Math.round(plan.duration / MIN)} minutes.`, '');
  }

  function copyTimerSummary(id) {
    const item = findTimerById(id);
    if (!item) return;
    const s = getSettings();
    const text = T.timerSummary(item, Date.now(), {
      defaultUrgency: s && s.urgency ? s.urgency.timer : 'mild',
      defaultSound: s && s.sounds ? s.sounds.alert : 'default',
    });
    OI.copy(text).then((ok) => {
      OI.toast(ok ? 'Summary copied.' : 'Could not copy the summary.', ok ? 'good' : 'bad');
    });
  }

  function addTimerFromPlan(fields, successText) {
    if (typeof state === 'undefined' || typeof normalizeTimer !== 'function' || typeof uid !== 'function') return false;
    if (timers().length >= MAX_TIMERS) {
      OI.toast(`You can run ${MAX_TIMERS} timers at once. Remove one first.`, 'bad');
      return false;
    }
    audioUnlock();
    const item = normalizeTimer(Object.assign({ id: uid() }, fields));
    if (!item) return false;
    state.timers.push(item);
    if (typeof quickStartMark === 'function') quickStartMark('timer');
    saveNow();
    renderList();
    syncNow();
    if (successText) OI.toast(successText, 'good');
    return true;
  }

  function startFromHistory(index) {
    const history = OI.read(KEYS.history, []);
    const entry = Array.isArray(history) ? history[index] : null;
    if (!entry) return;
    const plan = T.historyPlan(entry, Date.now());
    addTimerFromPlan(plan, `Timer started: ${T.clock(plan.duration)}${plan.note ? ` — ${plan.note}` : ''}.`);
  }

  function undoTimerReset(snap) {
    const item = findTimerById(snap.id);
    if (!item) {
      OI.toast('That timer is gone.', 'bad');
      return;
    }
    const plan = T.resetUndoPlan(snap, Date.now());
    if (!plan) return;
    Object.assign(item, plan);
    if (plan.running || plan.remaining > 0) clearFinishedMeta(item.id);
    saveNow();
    renderList();
    syncNow();
    OI.toast('Timer reset undone.', 'good');
  }

  /* ---------- keep ringing until dismissed ---------- */

  function cancelKeepRing() {
    if (keepRing && keepRing.timer) clearTimeout(keepRing.timer);
    keepRing = null;
  }
  function scheduleKeepRing(stateObj) {
    if (!stateObj || stateObj.count >= T.KEEP_RING_MAX) return;
    stateObj.timer = setTimeout(() => fireKeepRing(stateObj), T.KEEP_RING_GAP_MS);
  }
  function fireKeepRing(stateObj) {
    if (keepRing !== stateObj) return;
    const item = findTimerById(stateObj.timerId);
    const flags = readFlags();
    if (!item || item.running || !(flags[item.id] && flags[item.id].keepRinging)) {
      cancelKeepRing();
      return;
    }
    stateObj.count += 1;
    keepRingFiring = true;
    try {
      if (typeof raiseAlert === 'function') {
        raiseAlert('Timer finished', stateObj.message, false, 'alert', { type: 'timer', id: stateObj.timerId, urgency: stateObj.urgency, sound: stateObj.sound }, 'TIMER');
      }
    } catch (err) {
      console.error('[ideas-timer] keep ringing', err);
    } finally {
      keepRingFiring = false;
    }
    if (stateObj.count >= T.KEEP_RING_MAX) {
      cancelKeepRing();
      return;
    }
    scheduleKeepRing(stateObj);
  }
  function armKeepRing(item) {
    const flags = readFlags();
    const flag = flags[item.id];
    if (!flag || !flag.keepRinging) return;
    if (typeof raiseAlert !== 'function') return;
    const s = getSettings();
    const urgency = URGENCY.includes(item.urgency) ? item.urgency : s && s.urgency && URGENCY.includes(s.urgency.timer) ? s.urgency.timer : 'mild';
    if (urgency === 'red') return;
    cancelKeepRing();
    const message = item.note || (item.duration >= MIN ? `Your ${T.clock(item.duration)} timer is done.` : 'Your timer is done.');
    keepRing = { timerId: item.id, count: 1, message, urgency: item.urgency || '', sound: item.sound || '', timer: null };
    scheduleKeepRing(keepRing);
  }

  /* ---------- tray tooltip (Electron bridge; skipped when missing) ---------- */

  function updateTrayTooltip() {
    /* The App-wide live summary owns the tray tooltip when that add-on is loaded. */
    if (window.OverlayIdeasAppwide) return;
    const text = T.trayTooltipText(timers(), Date.now());
    if (text === lastTrayText) return;
    lastTrayText = text;
    try {
      if (window.overlay && typeof window.overlay.setTrayTooltip === 'function') {
        const out = window.overlay.setTrayTooltip(text);
        if (out && typeof out.catch === 'function') out.catch(() => {});
      }
    } catch (err) {
      /* the bridge is optional */
    }
  }

  /* ---------- away auto-pause ---------- */

  function checkAwayAutoPause() {
    const options = readOptions();
    if (!options.autoPauseAway) return;
    const s = getSettings();
    const awayHours = s ? Math.max(1, Number(s.awayHours) || 4) : 4;
    const idle = typeof idleSeconds === 'number' ? idleSeconds : 0;
    const n = T.autoPauseAway(timers(), idle, awayHours * 3600, Date.now());
    if (!n) return;
    saveNow();
    renderList();
    syncNow();
    OI.toast(`Paused ${n} timer${n === 1 ? '' : 's'} while you were away.`, '');
  }

  /* ---------- duration preview, profiles, share code ---------- */

  function updateDurationPreview() {
    const el = OI.byId('oiTimerDurationPreview');
    if (!el) return;
    const h = OI.byId('timerHours');
    const m = OI.byId('timerMinutes');
    const s = OI.byId('timerSeconds');
    if (!h || !m || !s) return;
    const ms = T.durationMsFromParts(h.value, m.value, s.value);
    const text = T.formatDurationHuman(ms);
    if (el.textContent !== text) el.textContent = text;
    el.classList.toggle('set', ms > 0);
  }

  function syncActiveProfile() {
    const s = getState();
    if (!s) return;
    const profiles = T.normalizeProfiles(OI.read(KEYS.profiles, null));
    profiles.lists[profiles.active] = (Array.isArray(s.timerPresets) ? s.timerPresets : []).slice(0, 8).map((p) => {
      const minutes = Math.min(1439, Math.max(1, Math.round(Number(p && p.minutes) || 1)));
      const name = String((p && p.name) == null ? '' : p.name).replace(/\s+/g, ' ').trim().slice(0, 20) || `${minutes} MIN`;
      return { name, minutes };
    });
    OI.write(KEYS.profiles, profiles);
  }

  function renderPresetProfiles(profilesOpt) {
    const host = OI.byId('oiTimerProfiles');
    if (!host) return;
    const profiles = profilesOpt || T.normalizeProfiles(OI.read(KEYS.profiles, null));
    host.textContent = '';
    T.PROFILE_NAMES.forEach((name) => {
      const btn = OI.el('button', `oi-chip oi-timer-profile${profiles.active === name ? ' on' : ''}`, name);
      btn.type = 'button';
      btn.dataset.oiProfile = name;
      btn.setAttribute('aria-pressed', String(profiles.active === name));
      btn.title = `Use the ${name} preset profile`;
      host.append(btn);
    });
  }

  function switchPresetProfile(name) {
    const s = getState();
    if (!s || typeof renderPresets !== 'function') return;
    const profiles = T.normalizeProfiles(OI.read(KEYS.profiles, null));
    if (!T.PROFILE_NAMES.includes(name) || profiles.active === name) return;
    const result = T.switchProfile(profiles, profiles.active, s.timerPresets, name);
    OI.write(KEYS.profiles, result.profiles);
    s.timerPresets = result.presets.map((p) => Object.assign({}, p));
    saveNow();
    renderPresets();
    OI.toast(`${result.profiles.active} presets loaded.`, '');
  }

  function updateShareCode() {
    const input = OI.byId('oiPresetCode');
    const s = getState();
    if (!input || !s) return;
    const code = T.encodePresetCode(s.timerPresets || []);
    if (input.value !== code) input.value = code;
  }

  function copyShareCode() {
    const input = OI.byId('oiPresetCode');
    const status = OI.byId('oiPresetShareStatus');
    const code = input ? input.value : '';
    if (!code) {
      if (status) status.textContent = 'No presets to share yet.';
      return;
    }
    OI.copy(code).then((ok) => {
      if (status) status.textContent = ok ? 'Code copied.' : 'Select the code and copy it.';
      if (ok) OI.toast('Preset code copied.', 'good');
    });
  }

  function importShareCode() {
    const input = OI.byId('oiPresetImport');
    const status = OI.byId('oiPresetShareStatus');
    const s = getState();
    if (!input || !s) return;
    const list = T.decodePresetCode(input.value);
    if (!list.length) {
      if (status) status.textContent = 'No valid presets found. Try a code like 25 Focus;5 Break.';
      return;
    }
    s.timerPresets = list;
    input.value = '';
    saveNow();
    if (typeof renderPresets === 'function') renderPresets();
    if (status) status.textContent = `Imported ${list.length} preset${list.length === 1 ? '' : 's'}.`;
    OI.toast(`Imported ${list.length} preset${list.length === 1 ? '' : 's'}.`, 'good');
  }

  /* ---------- panel extras: bulk, options, schedule, history ---------- */

  function buildTimerExtras() {
    const panel = OI.byId('panel-timer');
    if (!panel) return;
    const duration = panel.querySelector('.duration');
    if (duration && !OI.byId('oiTimerDurationPreview')) {
      const preview = OI.el('div', 'oi-timer-duration');
      preview.id = 'oiTimerDurationPreview';
      preview.setAttribute('aria-live', 'polite');
      duration.insertAdjacentElement('afterend', preview);
    }
    const wrap = panel.querySelector('.preset-wrap');
    if (wrap && !OI.byId('oiTimerProfiles')) {
      const box = OI.el('div', 'oi-timer-profiles');
      box.id = 'oiTimerProfiles';
      box.setAttribute('role', 'group');
      box.setAttribute('aria-label', 'Timer preset profiles');
      const bar = OI.byId('presetBar');
      if (bar) bar.insertAdjacentElement('afterend', box);
      else wrap.append(box);
    }
    const editor = OI.byId('presetEditor');
    if (editor && !OI.byId('oiPresetShare')) {
      const share = OI.html(`<div class="oi-timer-share" id="oiPresetShare">
        <div class="oi-row"><span class="oi-note">Share code</span><input type="text" class="oi-input oi-timer-share-code" id="oiPresetCode" readonly aria-label="Timer presets share code" /><button type="button" class="oi-btn" id="oiPresetCopy">Copy code</button></div>
        <div class="oi-row"><input type="text" class="oi-input oi-timer-share-in" id="oiPresetImport" placeholder="Paste a code like 25 Focus;5 Break" aria-label="Paste a timer presets share code" maxlength="500" /><button type="button" class="oi-btn" id="oiPresetImportBtn">Import</button></div>
        <p class="oi-note" id="oiPresetShareStatus" role="status"></p>
      </div>`);
      editor.append(share);
    }
    if (!OI.byId('oiTimerExtras')) {
      const extras = OI.html(`<div class="oi-timer-extras" id="oiTimerExtras">
        <div class="oi-row oi-timer-bulk">
          <button type="button" class="oi-btn" id="oiTimerPauseAll">Pause all</button>
          <button type="button" class="oi-btn" id="oiTimerResumeAll">Resume all</button>
          <label class="oi-timer-check" title="Remove finished timers 30 minutes after they end"><input type="checkbox" id="oiTimerAutoRemove" /> Remove finished after 30 min</label>
          <label class="oi-timer-check" title="Pause running timers after the Away time with no input"><input type="checkbox" id="oiTimerAutoPause" /> Auto-pause when away</label>
        </div>
        <details class="oi-timer-schedule" id="oiTimerScheduleBox">
          <summary>Scheduled timers</summary>
          <div class="oi-row">
            <input type="time" class="oi-input" id="oiScheduleTime" aria-label="Scheduled timer time" />
            <input type="number" class="oi-input oi-schedule-min" id="oiScheduleMin" min="1" max="1439" step="1" value="25" aria-label="Scheduled timer minutes" />
            <span class="oi-muted">min</span>
            <input type="text" class="oi-input oi-schedule-note" id="oiScheduleNote" maxlength="80" placeholder="Note (optional)" aria-label="Scheduled timer note" />
            <button type="button" class="oi-btn primary" id="oiScheduleAdd">Add</button>
          </div>
          <div class="oi-row oi-schedule-days" id="oiScheduleDays" role="group" aria-label="Scheduled timer days"></div>
          <p class="oi-muted" id="oiScheduleStatus">Pick days, or leave them all off for every day.</p>
          <ul class="oi-schedule-list" id="oiScheduleList"></ul>
        </details>
        <details class="oi-timer-history" id="oiTimerHistoryBox">
          <summary id="oiTimerHistorySummary">History (0)</summary>
          <ul class="oi-history-list" id="oiTimerHistoryList"></ul>
        </details>
      </div>`);
      const empty = OI.byId('timerEmpty');
      if (empty) empty.insertAdjacentElement('afterend', extras);
      else panel.append(extras);
      const daysHost = OI.byId('oiScheduleDays');
      if (daysHost) {
        [[1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat'], [0, 'Sun']].forEach(([day, label]) => {
          const btn = OI.el('button', 'oi-chip oi-schedule-day', label);
          btn.type = 'button';
          btn.dataset.day = String(day);
          btn.setAttribute('aria-pressed', 'false');
          btn.title = label;
          daysHost.append(btn);
        });
      }
    }
  }

  function syncExtrasUi(now) {
    const at = Number.isFinite(Number(now)) ? Number(now) : Date.now();
    const options = readOptions();
    const autoRemove = OI.byId('oiTimerAutoRemove');
    if (autoRemove) autoRemove.checked = options.autoRemoveFinished !== false;
    const autoPause = OI.byId('oiTimerAutoPause');
    if (autoPause) autoPause.checked = options.autoPauseAway !== false;
    const list = timers();
    const pauseBtn = OI.byId('oiTimerPauseAll');
    if (pauseBtn) pauseBtn.disabled = !list.some((item) => item && item.running);
    const resumeBtn = OI.byId('oiTimerResumeAll');
    if (resumeBtn) resumeBtn.disabled = !list.some((item) => item && !item.running && T.leftOf(item, at) > 0);
    renderHistoryList(at);
    renderScheduleList(at);
  }

  function renderHistoryList(now) {
    const host = OI.byId('oiTimerHistoryList');
    if (!host) return;
    const at = Number.isFinite(Number(now)) ? Number(now) : Date.now();
    const history = OI.read(KEYS.history, []);
    const items = Array.isArray(history) ? history.filter((e) => e && typeof e === 'object').slice(0, 10) : [];
    const summary = OI.byId('oiTimerHistorySummary');
    if (summary) summary.textContent = `History (${items.length})`;
    host.textContent = '';
    if (!items.length) {
      host.append(OI.el('li', 'oi-muted', 'No finished timers yet.'));
      return;
    }
    items.forEach((entry, index) => {
      const li = OI.el('li', 'oi-history-item');
      li.append(OI.el('span', 'oi-history-main', `${entry.note || 'Timer'} · ${T.clock(entry.duration)}`));
      li.append(OI.el('span', 'oi-muted', T.endedAgoLabel(entry.finishedAt, at)));
      const btn = OI.el('button', 'oi-btn', 'Start again');
      btn.type = 'button';
      btn.dataset.oiHistory = String(index);
      btn.title = 'Start a new timer with these settings';
      li.append(btn);
      host.append(li);
    });
  }

  function formatNextRun(ts) {
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) return '';
    const day = WEEKDAY_NAMES[d.getDay()];
    const date = d.toLocaleDateString([], { month: 'short', day: 'numeric' });
    return `${day}, ${date} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  }

  function renderScheduleList(now) {
    const host = OI.byId('oiScheduleList');
    if (!host) return;
    const at = Number.isFinite(Number(now)) ? Number(now) : Date.now();
    const list = readSchedule();
    host.textContent = '';
    if (!list.length) {
      host.append(OI.el('li', 'oi-muted', 'No scheduled timers yet.'));
      return;
    }
    list.forEach((entry, index) => {
      const li = OI.el('li', 'oi-schedule-item');
      const main = `${entry.time} · ${T.formatScheduleDays(entry.days)} · ${entry.minutes} min${entry.note ? ` · ${entry.note}` : ''}`;
      li.append(OI.el('span', 'oi-schedule-text', main));
      const label = OI.el('label', 'oi-timer-check');
      const box = document.createElement('input');
      box.type = 'checkbox';
      box.checked = entry.enabled !== false;
      box.dataset.oiSchedOn = String(index);
      box.setAttribute('aria-label', `Enable scheduled timer at ${entry.time}`);
      label.append(box, document.createTextNode(' On'));
      li.append(label);
      const next = T.nextScheduledAt(entry, at);
      if (next != null) li.append(OI.el('span', 'oi-muted', `Next: ${formatNextRun(next)}`));
      const del = OI.el('button', 'oi-btn danger', 'Remove');
      del.type = 'button';
      del.dataset.oiSchedDel = String(index);
      del.setAttribute('aria-label', `Remove scheduled timer at ${entry.time}`);
      li.append(del);
      host.append(li);
    });
  }

  function addScheduleFromForm() {
    const timeEl = OI.byId('oiScheduleTime');
    const minEl = OI.byId('oiScheduleMin');
    const noteEl = OI.byId('oiScheduleNote');
    const status = OI.byId('oiScheduleStatus');
    if (!timeEl || !minEl) return;
    const time = String(timeEl.value || '').trim();
    const minutes = Math.round(Number(minEl.value));
    if (!TIME_RE.test(time)) {
      if (status) status.textContent = 'Pick a time first.';
      return;
    }
    if (!Number.isFinite(minutes) || minutes < 1 || minutes > 1439) {
      if (status) status.textContent = 'Type minutes from 1 to 1439.';
      return;
    }
    const days = [];
    document.querySelectorAll('#oiScheduleDays [data-day].on').forEach((btn) => days.push(Number(btn.dataset.day)));
    const entry = T.normalizeScheduleEntry({ id: OI.uid('sch'), time, minutes, days, note: noteEl ? noteEl.value : '', enabled: true });
    if (!entry) return;
    const list = readSchedule();
    if (list.length >= 20) {
      if (status) status.textContent = 'You can keep 20 scheduled timers.';
      return;
    }
    list.push(entry);
    writeSchedule(list);
    if (noteEl) noteEl.value = '';
    if (status) status.textContent = `Added ${time} timer (${minutes} min).`;
    renderScheduleList(Date.now());
    OI.toast(`Scheduled timer added for ${time}.`, 'good');
  }

  /* ---------- background sweeps ---------- */

  function sweepFinished() {
    const s = getState();
    if (!s || !Array.isArray(s.timers)) return;
    const now = Date.now();
    const options = readOptions();
    const meta = readMeta();
    let dirty = false;
    const ids = new Set(timers().map((item) => item && item.id));
    Object.keys(meta).forEach((id) => {
      if (!ids.has(id)) {
        delete meta[id];
        dirty = true;
      }
    });
    timers().forEach((item) => {
      if (!item || !item.id) return;
      if (item.running || T.leftOf(item, now) > 0) {
        if (meta[item.id]) {
          delete meta[item.id];
          dirty = true;
        }
        return;
      }
      const m = meta[item.id] || (meta[item.id] = {});
      if (!Number.isFinite(Number(m.finishedAt)) && !Number.isFinite(Number(m.removalSince)) && options.autoRemoveFinished !== false) {
        m.removalSince = now;
        dirty = true;
      }
    });
    if (options.autoRemoveFinished !== false) {
      const stale = T.staleFinishedIds(timers(), meta, now);
      if (stale.length) {
        const set = new Set(stale);
        state.timers = state.timers.filter((item) => !item || !set.has(item.id));
        const flags = readFlags();
        let flagsDirty = false;
        stale.forEach((id) => {
          delete meta[id];
          if (flags[id]) {
            delete flags[id];
            flagsDirty = true;
          }
          if (keepRing && keepRing.timerId === id) cancelKeepRing();
        });
        if (flagsDirty) writeFlags(flags);
        dirty = true;
        saveNow();
        renderList();
        syncNow();
      }
    }
    if (dirty) writeMeta(meta);
    refreshEndedLabels(now);
    syncExtrasUi(now);
  }

  function refreshEndedLabels(now) {
    const meta = readMeta();
    timers().forEach((item) => {
      if (!item || !item.id || item.running) return;
      const row = document.querySelector(`#timerList [data-timer="${item.id}"]`);
      if (!row) return;
      const m = meta[item.id];
      if (!m || !m.finishedAt || T.leftOf(item, now) > 0) return;
      const info = row.querySelector('.oi-timer-meta');
      if (!info) return;
      const ended = info.querySelector('.oi-timer-ended');
      const endedText = T.endedAgoLabel(m.finishedAt, now);
      if (ended && endedText) ended.textContent = endedText;
      const overrun = info.querySelector('.oi-timer-overrun');
      const overText = T.overrunLabel(m.finishedAt, now);
      if (overrun && overText) overrun.textContent = overText;
      else if (!overrun && overText) info.prepend(OI.el('span', 'oi-badge danger oi-timer-overrun', overText));
    });
  }

  function scheduledTick() {
    if (typeof state === 'undefined') return;
    const now = Date.now();
    const list = readSchedule();
    let changed = false;
    list.forEach((entry) => {
      const slot = T.scheduledDueSlot(entry, now);
      if (!slot) return;
      entry.lastSlot = slot;
      changed = true;
      const plan = { duration: entry.minutes * MIN, remaining: entry.minutes * MIN, endsAt: now + entry.minutes * MIN, running: true, note: entry.note, urgency: '', sound: '' };
      addTimerFromPlan(plan, `Scheduled timer started: ${entry.minutes} min${entry.note ? ` — ${entry.note}` : ''}.`);
    });
    if (changed) {
      writeSchedule(list);
      renderScheduleList(Date.now());
    }
  }

  /* ---------- start a timer from a note line ---------- */

  function noteText(note) {
    try {
      if (window.OverlayShared && typeof window.OverlayShared.notePlainText === 'function') return window.OverlayShared.notePlainText((note && note.blocks) || []);
      if (typeof Shared !== 'undefined' && Shared && typeof Shared.notePlainText === 'function') return Shared.notePlainText((note && note.blocks) || []);
    } catch (err) {
      /* fall back to a local walk */
    }
    const parts = [];
    const walk = (blocks) => {
      (Array.isArray(blocks) ? blocks : []).forEach((b) => {
        if (!b || typeof b !== 'object') return;
        if (typeof b.text === 'string') parts.push(b.text);
        if (Array.isArray(b.blocks)) walk(b.blocks);
        if (Array.isArray(b.columns)) b.columns.forEach((c) => walk(c && c.blocks));
      });
    };
    walk(note && note.blocks);
    return parts.join('\n');
  }

  function closeNoteTimerPop() {
    if (noteTimerPop && noteTimerPop.remove) noteTimerPop.remove();
    noteTimerPop = null;
  }

  function startPlan(plan) {
    if (!plan || !plan.durationMs) return;
    if (typeof startCapturedTimer === 'function') {
      const ok = startCapturedTimer({ durationMs: plan.durationMs, note: plan.note || '' });
      if (!ok) OI.toast('Could not start the timer. The timer list may be full.', 'bad');
      return;
    }
    addTimerFromPlan(
      { duration: plan.durationMs, remaining: plan.durationMs, endsAt: Date.now() + plan.durationMs, running: true, note: plan.note || '', urgency: '', sound: '' },
      `Timer started: ${T.clock(plan.durationMs)}${plan.note ? ` — ${plan.note}` : ''}.`
    );
  }

  function openNoteTimerPop(btn) {
    closeNoteTimerPop();
    const s = getState();
    const noteId = typeof notesUi !== 'undefined' && notesUi && notesUi.activeNoteId ? notesUi.activeNoteId : '';
    const note = s && noteId ? s.notes.find((n) => n && n.id === noteId) : null;
    if (!note) {
      OI.toast('Open a note first to start a timer from it.', '');
      return;
    }
    const plans = T.parseNoteTimerLines(noteText(note)).slice(0, 8);
    if (!plans.length) {
      OI.toast('No timer lines found. Add a line like 25m: revise chapter 3.', '');
      return;
    }
    const pop = OI.el('div', 'oi-timer-note-pop');
    pop.id = 'oiTimerNotePop';
    pop.setAttribute('role', 'group');
    pop.setAttribute('aria-label', 'Start a timer from a line in this note');
    const head = OI.el('div', 'oi-timer-note-pop-head');
    head.append(OI.el('span', 'oi-title', 'Start a timer from this note'));
    const close = OI.el('button', 'oi-btn', 'Close');
    close.type = 'button';
    close.dataset.oiNotepopClose = '1';
    close.setAttribute('aria-label', 'Close timer list');
    head.append(close);
    pop.append(head);
    plans.forEach((plan, index) => {
      const b = OI.el('button', 'oi-btn oi-timer-note-opt');
      b.type = 'button';
      b.dataset.oiNoteplan = String(index);
      b.append(OI.el('span', '', `${T.clock(plan.durationMs)} — ${plan.note}`));
      pop.append(b);
    });
    pop.__oiPlans = plans;
    const metaRow = btn.closest('.nt-ed-meta');
    if (metaRow) metaRow.insertAdjacentElement('afterend', pop);
    else btn.insertAdjacentElement('afterend', pop);
    noteTimerPop = pop;
  }

  function enhanceNoteEditors() {
    [OI.byId('notesCardHost'), OI.byId('notesBig')].forEach((host) => {
      if (!host) return;
      host.querySelectorAll('.nt-ed-meta-acts').forEach((acts) => {
        if (acts.querySelector('[data-oi-notetimer]')) return;
        const btn = OI.el('button', 'btn slim oi-timer-note-btn', 'Timer');
        btn.type = 'button';
        btn.dataset.oiNotetimer = '1';
        btn.title = 'Start a timer from a line like 25m: revise chapter 3';
        acts.insertBefore(btn, acts.firstChild);
      });
    });
  }

  function watchNotes() {
    enhanceNoteEditors();
    if (typeof MutationObserver !== 'function') return;
    let scheduled = false;
    const run = () => {
      scheduled = false;
      try { enhanceNoteEditors(); } catch (err) { console.error('[ideas-timer] notes', err); }
    };
    const observer = new MutationObserver(() => {
      if (scheduled) return;
      scheduled = true;
      setTimeout(run, 40);
    });
    [OI.byId('notesCardHost'), OI.byId('notesBig'), OI.byId('panel-notes')].forEach((host) => {
      if (host) observer.observe(host, { childList: true, subtree: true });
    });
  }

  /* ---------- hold-to-confirm delete ---------- */

  function cancelHold() {
    if (!holdState) return;
    const h = holdState;
    if (h.timer) clearTimeout(h.timer);
    h.timer = null;
    h.cancelled = true;
    if (h.btn && h.btn.isConnected) {
      h.btn.classList.remove('oi-holding');
      if (h.btn.dataset.oiLabel) h.btn.textContent = h.btn.dataset.oiLabel;
    }
  }

  function bindHoldDelete() {
    const deleteBtn = (event) => (event.target && event.target.closest ? event.target.closest('#timerList li[data-timer] [data-act="delete"]') : null);
    document.addEventListener('pointerdown', (event) => {
      const btn = deleteBtn(event);
      if (!btn) return;
      const row = btn.closest('li[data-timer]');
      if (!row) return;
      if (holdState && holdState.timer) clearTimeout(holdState.timer);
      const stateObj = { btn, id: row.dataset.timer, fired: false, cancelled: false, timer: null };
      holdState = stateObj;
      const original = btn.dataset.oiLabel || btn.textContent;
      btn.dataset.oiLabel = original;
      btn.classList.add('oi-holding');
      btn.textContent = 'Hold…';
      stateObj.timer = setTimeout(() => {
        if (holdState !== stateObj) return;
        stateObj.fired = true;
        stateObj.timer = null;
        if (btn.isConnected) {
          btn.classList.remove('oi-holding');
          btn.textContent = original;
        }
        if (typeof deleteTimerItem === 'function') deleteTimerItem(stateObj.id);
      }, T.HOLD_DELETE_MS);
    }, true);
    const release = () => {
      if (!holdState || holdState.fired) return;
      cancelHold();
    };
    document.addEventListener('pointerup', release, true);
    document.addEventListener('pointercancel', release, true);
    document.addEventListener('pointerleave', (event) => {
      if (holdState && event.target === holdState.btn) cancelHold();
    }, true);
    document.addEventListener('click', (event) => {
      const btn = deleteBtn(event);
      if (!btn) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.stopImmediatePropagation) event.stopImmediatePropagation();
      if (holdState && holdState.btn === btn) {
        const wasFired = holdState.fired;
        if (holdState.timer) clearTimeout(holdState.timer);
        holdState = null;
        if (wasFired) return;
        return;
      }
      /* Keyboard or programmatic activation: press twice within 2.5 s. */
      const now = Date.now();
      const armed = Number(btn.dataset.oiArmedAt || 0);
      if (armed && now - armed <= 2500) {
        delete btn.dataset.oiArmedAt;
        const row = btn.closest('li[data-timer]');
        if (row && typeof deleteTimerItem === 'function') deleteTimerItem(row.dataset.timer);
        return;
      }
      btn.dataset.oiArmedAt = String(now);
      const original = btn.dataset.oiLabel || btn.textContent;
      btn.dataset.oiLabel = original;
      btn.textContent = 'Confirm?';
      btn.classList.add('oi-armed');
      setTimeout(() => {
        if (!btn.isConnected) return;
        const stamp = Number(btn.dataset.oiArmedAt || 0);
        if (stamp && Date.now() - stamp >= 2400) {
          delete btn.dataset.oiArmedAt;
          btn.classList.remove('oi-armed');
          btn.textContent = original;
        }
      }, 2600);
    }, true);
  }

  /* ---------- Timer tab keyboard shortcuts ---------- */

  function keyFieldRole(target) {
    if (!target || !target.id) return 'other';
    if (target.id === 'timerNote') return 'note';
    if (target.id === 'timerHours' || target.id === 'timerMinutes' || target.id === 'timerSeconds') return 'duration';
    if (target.id === 'filterTimers') return 'search';
    return 'other';
  }
  function onTimerKeydown(event) {
    const s = getState();
    if (!s || s.tab !== 'timer') return;
    const target = event.target;
    if (!target || !target.closest || !target.closest('#panel-timer')) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const action = T.keyAction(event.key, keyFieldRole(target));
    if (action === 'start') {
      event.preventDefault();
      if (typeof startTimer === 'function') startTimer();
      return;
    }
    if (action === 'clear-note') {
      event.preventDefault();
      target.value = '';
      if (typeof timer !== 'undefined' && timer) {
        timer.note = '';
        saveNow();
      }
      if (typeof timerStatus === 'function') timerStatus('');
      return;
    }
    if (action === 'clear-field') {
      event.preventDefault();
      target.value = '';
      updateDurationPreview();
      return;
    }
    if (action === 'clear-filter') {
      if (!target.value) return;
      event.preventDefault();
      target.value = '';
      if (typeof setFilter === 'function') setFilter('timers', '');
    }
  }

  /* ---------- events ---------- */

  function bindStaticEvents() {
    const click = (id, fn) => {
      const el = OI.byId(id);
      if (el) el.addEventListener('click', fn);
    };
    click('oiTimerPauseAll', () => {
      const list = timers();
      list.forEach((item) => {
        if (item && item.running && item.fadeArmed && typeof cancelFade === 'function') {
          try { cancelFade('timer', item.id); } catch (err) { /* optional */ }
        }
      });
      const n = T.pauseAll(list, Date.now());
      if (!n) {
        OI.toast('No running timers to pause.', '');
        return;
      }
      saveNow();
      renderList();
      syncNow();
      OI.toast(`Paused ${n} timer${n === 1 ? '' : 's'}.`, '');
    });
    click('oiTimerResumeAll', () => {
      const n = T.resumeAll(timers(), Date.now());
      if (!n) {
        OI.toast('No paused timers to resume.', '');
        return;
      }
      saveNow();
      renderList();
      syncNow();
      OI.toast(`Resumed ${n} timer${n === 1 ? '' : 's'}.`, '');
    });
    const autoRemove = OI.byId('oiTimerAutoRemove');
    if (autoRemove) {
      autoRemove.addEventListener('change', () => {
        const o = readOptions();
        o.autoRemoveFinished = autoRemove.checked;
        writeOptions(o);
        OI.toast(autoRemove.checked ? 'Finished timers will be removed after 30 min.' : 'Finished timers will stay until you clear them.', '');
        if (autoRemove.checked) sweepFinished();
      });
    }
    const autoPause = OI.byId('oiTimerAutoPause');
    if (autoPause) {
      autoPause.addEventListener('change', () => {
        const o = readOptions();
        o.autoPauseAway = autoPause.checked;
        writeOptions(o);
        OI.toast(autoPause.checked ? 'Running timers will pause while you are away.' : 'Timers keep running while you are away.', '');
      });
    }
    click('oiScheduleAdd', addScheduleFromForm);
    click('oiPresetCopy', copyShareCode);
    click('oiPresetImportBtn', importShareCode);
    const importInput = OI.byId('oiPresetImport');
    if (importInput) {
      importInput.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          importShareCode();
        }
      });
    }
    ['timerHours', 'timerMinutes', 'timerSeconds'].forEach((id) => {
      const el = OI.byId(id);
      if (el) {
        el.addEventListener('input', updateDurationPreview);
        el.addEventListener('change', updateDurationPreview);
      }
    });
  }

  function bindDelegates() {
    document.addEventListener('click', (event) => {
      const t = event.target && event.target.closest ? event.target : null;
      if (!t || !t.closest) return;
      const day = t.closest('#oiScheduleDays [data-day]');
      if (day) {
        const on = !day.classList.contains('on');
        day.classList.toggle('on', on);
        day.setAttribute('aria-pressed', String(on));
        return;
      }
      const profile = t.closest('[data-oi-profile]');
      if (profile) {
        switchPresetProfile(profile.dataset.oiProfile);
        return;
      }
      const del = t.closest('[data-oi-sched-del]');
      if (del) {
        const list = readSchedule();
        const idx = Number(del.dataset.oiSchedDel);
        if (idx >= 0 && idx < list.length) {
          list.splice(idx, 1);
          writeSchedule(list);
          renderScheduleList(Date.now());
          OI.toast('Scheduled timer removed.', '');
        }
        return;
      }
      const hist = t.closest('[data-oi-history]');
      if (hist) {
        startFromHistory(Number(hist.dataset.oiHistory));
        return;
      }
      const notebtn = t.closest('[data-oi-notetimer]');
      if (notebtn) {
        openNoteTimerPop(notebtn);
        return;
      }
      const noteClose = t.closest('[data-oi-notepop-close]');
      if (noteClose) {
        closeNoteTimerPop();
        return;
      }
      const notePlan = t.closest('[data-oi-noteplan]');
      if (notePlan) {
        const pop = notePlan.closest('.oi-timer-note-pop');
        const plans = pop && pop.__oiPlans;
        const plan = plans && plans[Number(notePlan.dataset.oiNoteplan)];
        closeNoteTimerPop();
        if (plan) startPlan(plan);
        return;
      }
      if (noteTimerPop && !noteTimerPop.contains(t)) closeNoteTimerPop();
    });
    document.addEventListener('change', (event) => {
      const box = event.target && event.target.closest ? event.target.closest('[data-oi-sched-on]') : null;
      if (!box) return;
      const list = readSchedule();
      const idx = Number(box.dataset.oiSchedOn);
      if (idx >= 0 && idx < list.length) {
        list[idx].enabled = box.checked;
        writeSchedule(list);
        renderScheduleList(Date.now());
      }
    });
  }

  /* ---------- init ---------- */

  function init() {
    installFinishWrap();
    installResetWrap();
    installDeleteWrap();
    installKeepRingWraps();
    installPollIdleWrap();
    OI.wrap('renderTimers', afterRenderTimers);
    OI.wrap('updateTimerRows', applyEndingSoonClasses);
    OI.wrap('renderPresets', afterRenderPresets);
    OI.wrap('renderPresetEditor', updateShareCode);
    buildTimerExtras();
    bindStaticEvents();
    bindDelegates();
    bindHoldDelete();
    document.addEventListener('keydown', onTimerKeydown);
    watchNotes();
    syncActiveProfile();
    renderPresetProfiles();
    updateDurationPreview();
    updateShareCode();
    if (typeof renderTimers === 'function') renderTimers();
    else afterRenderTimers();
    setInterval(() => {
      try { sweepFinished(); } catch (err) { console.error('[ideas-timer] sweep', err); }
    }, 15000);
    setInterval(() => {
      try { scheduledTick(); } catch (err) { console.error('[ideas-timer] schedule', err); }
    }, 15000);
    setInterval(() => {
      try {
        applyEndingSoonClasses();
        updateTrayTooltip();
      } catch (err) { /* optional */ }
    }, 1000);
    setTimeout(() => {
      try { sweepFinished(); } catch (err) { /* optional */ }
      try { scheduledTick(); } catch (err) { /* optional */ }
    }, 80);
  }

  OI.ready(init);
})();
