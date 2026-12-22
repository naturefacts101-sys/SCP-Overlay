'use strict';

/* 2.23 Good/Great ideas add-on: Alarm (26 ideas, overlap under 25%).
   Loaded after app.js. Side data lives in OverlayIdeasKit storage keys
   (alarm_extra, alarm_skip, alarm_pause, alarm_rings, alarm_streak,
   alarm_last_seen, alarm_clock) because shared.normalizeAlarm strips
   unknown fields from alarm objects.
   ELECTRON NEEDS: none required. "Volume ramp" scales the main-window
   WebAudio notes; the alert window is not changed. */
(function () {
  const OI = typeof window !== 'undefined' ? window.OverlayIdeasKit : null;
  const MIN = 60000;
  const DAY = 86400000;
  const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const URGENCIES = ['mild', 'alert', 'red'];
  const PRESETS = [
    { label: 'Wake', time: '07:00' },
    { label: 'Work', time: '09:00' },
    { label: 'Lunch', time: '12:30' },
    { label: 'Workout', time: '18:00' },
    { label: 'Bedtime', time: '22:30' },
  ];

  /* ---------- small pure helpers ---------- */

  function pad2(n) {
    return OI && OI.pad2 ? OI.pad2(n) : String(Math.max(0, Math.floor(Number(n) || 0))).padStart(2, '0');
  }
  function clampNum(value, lo, hi) {
    const n = Number(value);
    if (!Number.isFinite(n)) return lo;
    return Math.min(hi, Math.max(lo, n));
  }
  function parseHHMM(value) {
    const m = /^(\d{1,2}):(\d{2})$/.exec(String(value == null ? '' : value).trim());
    if (!m) return null;
    const hh = Number(m[1]);
    const mm = Number(m[2]);
    if (!Number.isInteger(hh) || !Number.isInteger(mm) || hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
    return hh * 60 + mm;
  }
  function minutesToHHMM(mins) {
    const total = clampNum(Math.round(Number(mins) || 0), 0, 1439);
    return `${pad2(Math.floor(total / 60))}:${pad2(total % 60)}`;
  }
  function normHHMM(value) {
    const mins = parseHHMM(value);
    return mins == null ? '' : minutesToHHMM(mins);
  }
  function dateKey(date) {
    const d = date instanceof Date ? date : new Date(date == null ? Date.now() : date);
    if (Number.isNaN(d.getTime())) return '';
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }
  function parseDateKey(value) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value == null ? '' : value));
    if (!m) return null;
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 0, 0, 0, 0);
    if (Number.isNaN(d.getTime()) || d.getFullYear() !== Number(m[1]) || d.getMonth() !== Number(m[2]) - 1 || d.getDate() !== Number(m[3])) return null;
    return d;
  }
  /* Slot keys follow the app's alarm convention (0-based month): 2026-11-21 08:00 = 21 Dec 2026. */
  function slotKey(date, hhmm) {
    return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()} ${hhmm}`;
  }
  function dateLabelShort(key) {
    const d = parseDateKey(key);
    if (!d) return key || '';
    return d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
  }
  function formatDateTime(value) {
    const d = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(d.getTime())) return '';
    return `${d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })} ${d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
  }
  function formatAlarmTime(hhmm, use12) {
    const mins = parseHHMM(hhmm);
    if (mins == null) return String(hhmm == null ? '' : hhmm);
    if (!use12) return minutesToHHMM(mins);
    const h24 = Math.floor(mins / 60);
    const suffix = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${h12}:${pad2(mins % 60)} ${suffix}`;
  }
  function alarmDaysBase(days) {
    const list = Array.isArray(days) ? days.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6) : [];
    return list.length ? list.slice().sort((a, b) => a - b).map((d) => WEEKDAY_NAMES[d]).join(' ') : 'every day';
  }
  function parseDaysList(text) {
    const value = String(text == null ? '' : text).trim().toLowerCase();
    if (!value || ['all', 'daily', 'every day', 'everyday', 'every-day', 'none'].includes(value)) return [];
    if (value === 'weekdays') return [1, 2, 3, 4, 5];
    if (value === 'weekends') return [0, 6];
    const map = {
      sun: 0, sunday: 0, mon: 1, monday: 1, tue: 2, tues: 2, tuesday: 2, wed: 3, weds: 3, wednesday: 3,
      thu: 4, thur: 4, thurs: 4, thursday: 4, fri: 5, friday: 5, sat: 6, saturday: 6,
    };
    const out = new Set();
    value.split(/[|/\s,+;]+/).forEach((token) => {
      if (!token) return;
      if (/^[0-7]$/.test(token)) {
        out.add(Number(token) % 7);
        return;
      }
      if (Object.prototype.hasOwnProperty.call(map, token)) out.add(map[token]);
    });
    const list = [...out].sort((a, b) => a - b);
    return list.length === 7 ? [] : list;
  }

  function normalizeExtra(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const out = {};
    if (typeof raw.once === 'string' && parseDateKey(raw.once)) out.once = raw.once;
    if (raw.interval && typeof raw.interval === 'object') {
      const start = normHHMM(raw.interval.start);
      const end = normHHMM(raw.interval.end);
      const gapMin = clampNum(Math.round(Number(raw.interval.gapMin) || 0), 5, 720);
      if (start && end && start <= end) out.interval = { start, end, gapMin };
    }
    if (typeof raw.altWeek === 'string' && parseDateKey(raw.altWeek)) out.altWeek = raw.altWeek;
    if (typeof raw.endDate === 'string' && parseDateKey(raw.endDate)) out.endDate = raw.endDate;
    if (Array.isArray(raw.offDates)) {
      const dates = [...new Set(raw.offDates.filter((d) => typeof d === 'string' && parseDateKey(d)))].sort().slice(0, 60);
      if (dates.length) out.offDates = dates;
    }
    if (raw.quietBypass === true) out.quietBypass = true;
    if (raw.ramp === true) out.ramp = true;
    return Object.keys(out).length ? out : null;
  }
  function extraFor(side, id) {
    if (!side || !side.extra || !id) return {};
    return normalizeExtra(side.extra[id]) || {};
  }
  function isPausedAt(pause, nowMs) {
    return Boolean(pause && Number(pause.until) > Number(nowMs));
  }
  function intervalTimes(interval) {
    if (!interval || typeof interval !== 'object') return [];
    const start = parseHHMM(interval.start);
    const end = parseHHMM(interval.end);
    if (start == null || end == null || start > end) return [];
    const step = clampNum(Math.round(Number(interval.gapMin) || 0), 5, 720);
    const out = [];
    for (let m = start; m <= end && out.length < 200; m += step) out.push(minutesToHHMM(m));
    return out;
  }
  function alarmDayAllowed(alarm, extra, date) {
    if (!alarm || !(date instanceof Date) || Number.isNaN(date.getTime())) return false;
    const e = normalizeExtra(extra) || {};
    const key = dateKey(date);
    if (e.once && key !== e.once) return false;
    if (e.endDate && key > e.endDate) return false;
    if (Array.isArray(e.offDates) && e.offDates.includes(key)) return false;
    if (Array.isArray(alarm.days) && alarm.days.length && !alarm.days.includes(date.getDay())) return false;
    if (e.altWeek) {
      const anchor = parseDateKey(e.altWeek);
      if (anchor) {
        const au = Date.UTC(anchor.getFullYear(), anchor.getMonth(), anchor.getDate());
        const du = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
        const weeks = Math.floor((du - au) / (7 * DAY));
        if (Math.abs(weeks % 2) === 1) return false;
      }
    }
    return true;
  }
  function alarmOccurrencesOnDay(alarm, extra, date) {
    if (!alarm) return [];
    const e = normalizeExtra(extra) || {};
    if (!alarmDayAllowed(alarm, e, date)) return [];
    if (e.interval) return intervalTimes(e.interval);
    const time = normHHMM(alarm.time);
    return time ? [time] : [];
  }
  function alarmDueInfo(alarm, side, nowDate, windowMs) {
    if (!alarm || alarm.enabled === false || !alarm.time) return null;
    const base = nowDate instanceof Date ? nowDate : new Date(nowDate == null ? Date.now() : nowDate);
    if (Number.isNaN(base.getTime())) return null;
    const win = clampNum(windowMs == null ? 180000 : windowMs, 0, 3600000);
    const extra = extraFor(side, alarm.id);
    if (isPausedAt(side && side.pause, base.getTime())) return null;
    const skipMs = side && side.skip ? Number(side.skip[alarm.id]) || 0 : 0;
    const found = [];
    for (let offset = 0; offset >= -1; offset -= 1) {
      const day = new Date(base.getFullYear(), base.getMonth(), base.getDate() + offset);
      alarmOccurrencesOnDay(alarm, extra, day).forEach((time) => {
        const mins = parseHHMM(time);
        if (mins == null) return;
        const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(mins / 60), mins % 60, 0, 0).getTime();
        const late = base.getTime() - at;
        if (late < 0 || late > win) return;
        const slot = slotKey(day, time);
        if (slot === alarm.lastFired) return;
        if (skipMs && Math.abs(skipMs - at) < 1500) return;
        found.push({ slot, at, time });
      });
    }
    if (!found.length) return null;
    found.sort((a, b) => b.at - a.at);
    return found[0];
  }
  function alarmDueSlot(alarm, side, nowDate, windowMs) {
    const info = alarmDueInfo(alarm, side, nowDate, windowMs);
    return info ? info.slot : null;
  }
  function nextOccurrence(alarm, side, nowMs, opts) {
    if (!alarm || !alarm.time) return null;
    const options = opts || {};
    if (alarm.enabled === false && !options.ignoreEnabled) return null;
    const now = Number(nowMs == null ? Date.now() : nowMs);
    if (!Number.isFinite(now)) return null;
    const extra = extraFor(side, alarm.id);
    const pause = side && side.pause;
    let start = now;
    if (!options.ignorePause && isPausedAt(pause, now)) start = Number(pause.until);
    const skipMs = side && side.skip ? Number(side.skip[alarm.id]) || 0 : 0;
    const maxDays = clampNum(options.maxDays == null ? 400 : options.maxDays, 1, 4000);
    const startDay = new Date(start);
    if (Number.isNaN(startDay.getTime())) return null;
    for (let offset = 0; offset <= maxDays; offset += 1) {
      const day = new Date(startDay.getFullYear(), startDay.getMonth(), startDay.getDate() + offset);
      if (!alarmDayAllowed(alarm, extra, day)) continue;
      const times = alarmOccurrencesOnDay(alarm, extra, day).slice().sort();
      for (const time of times) {
        const mins = parseHHMM(time);
        if (mins == null) continue;
        const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(mins / 60), mins % 60, 0, 0).getTime();
        if (at <= now || at < start) continue;
        if (skipMs && Math.abs(skipMs - at) < 1500) continue;
        return { ms: at, slot: slotKey(day, time), time, dayKey: dateKey(day) };
      }
    }
    return null;
  }
  function missedBetween(alarm, side, fromMs, toMs, limit) {
    const out = [];
    if (!alarm || alarm.enabled === false || !alarm.time) return out;
    const from = Number(fromMs);
    const to = Number(toMs);
    if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from) return out;
    const cap = clampNum(limit == null ? 20 : limit, 1, 200);
    const extra = extraFor(side, alarm.id);
    const pauseUntil = side && isPausedAt(side.pause, from) ? Number(side.pause.until) || 0 : 0;
    const skipMs = side && side.skip ? Number(side.skip[alarm.id]) || 0 : 0;
    const startDay = new Date(from);
    const maxDays = Math.min(60, Math.ceil((to - from) / DAY) + 1);
    for (let offset = 0; offset <= maxDays && out.length < cap; offset += 1) {
      const day = new Date(startDay.getFullYear(), startDay.getMonth(), startDay.getDate() + offset);
      const dayStart = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, 0, 0, 0).getTime();
      if (dayStart > to) break;
      if (!alarmDayAllowed(alarm, extra, day)) continue;
      alarmOccurrencesOnDay(alarm, extra, day).forEach((time) => {
        if (out.length >= cap) return;
        const mins = parseHHMM(time);
        if (mins == null) return;
        const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(mins / 60), mins % 60, 0, 0).getTime();
        if (at <= from || at > to) return;
        if (pauseUntil && at < pauseUntil) return;
        const slot = slotKey(day, time);
        if (slot === alarm.lastFired) return;
        if (skipMs && Math.abs(skipMs - at) < 1500) return;
        out.push({ ms: at, slot, time, alarmId: alarm.id });
      });
    }
    return out;
  }
  function nextAlarmText(alarm, side, nowDate, use12) {
    const base = nowDate instanceof Date ? nowDate : new Date(nowDate == null ? Date.now() : nowDate);
    const occ = nextOccurrence(alarm, side, base.getTime());
    if (!occ) return '';
    const d = new Date(occ.ms);
    const totalMin = Math.max(1, Math.ceil((occ.ms - base.getTime()) / MIN));
    const hours = Math.floor(totalMin / 60);
    const mins = totalMin % 60;
    const when = hours ? `${hours}h ${mins}m` : `${mins}m`;
    return `${WEEKDAY_NAMES[d.getDay()]} ${formatAlarmTime(occ.time, use12)} · in ${when}`;
  }
  function alarmDaysTextWith(alarm, extra) {
    const e = normalizeExtra(extra) || {};
    if (e.interval) {
      const gap = e.interval.gapMin;
      const gapLabel = gap % 60 === 0 ? `${gap / 60} h` : `${gap} min`;
      return `every ${gapLabel} from ${formatAlarmTime(e.interval.start, false)} to ${formatAlarmTime(e.interval.end, false)}`;
    }
    if (e.once) return `once on ${dateLabelShort(e.once)}`;
    let text = alarmDaysBase(alarm && alarm.days);
    if (e.altWeek) text += ' · every 2 weeks';
    if (e.endDate) text += ` · until ${dateLabelShort(e.endDate)}`;
    if (e.offDates && e.offDates.length) text += ` · ${e.offDates.length} day${e.offDates.length === 1 ? '' : 's'} off`;
    return text;
  }
  function alarmMetaText(alarm, side, nowDate, use12) {
    if (!alarm) return '';
    const base = nowDate instanceof Date ? nowDate : new Date(nowDate == null ? Date.now() : nowDate);
    const extra = extraFor(side, alarm.id);
    const pausedAll = isPausedAt(side && side.pause, base.getTime());
    const parts = [formatAlarmTime(alarm.time, use12), alarmDaysTextWith(alarm, extra)];
    if (alarm.enabled === false) parts.unshift('Paused');
    else if (pausedAll) parts.unshift('Paused (all alarms)');
    const next = alarm.enabled === false ? '' : nextAlarmText(alarm, side, base, use12);
    let text = parts.join(' · ');
    if (next) text += ` · Next: ${next}`;
    return text;
  }
  function daySig(days) {
    const list = Array.isArray(days) ? [...new Set(days.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort((a, b) => a - b) : [];
    return list.length === 0 || list.length === 7 ? 'all' : list.join(',');
  }
  function extraSig(extra) {
    const e = normalizeExtra(extra) || {};
    if (e.interval) return `interval:${e.interval.start}-${e.interval.end}/${e.interval.gapMin}`;
    if (e.once) return `once:${e.once}`;
    return 'normal';
  }
  function findDuplicateAlarm(alarms, side, time, days, extra) {
    const list = Array.isArray(alarms) ? alarms : [];
    const sig = daySig(days);
    const kind = extraSig(extra);
    return list.find((a) => a && a.time === time && daySig(a.days) === sig && extraSig(extraFor(side, a.id)) === kind) || null;
  }
  function splitCsvLine(line) {
    const out = [];
    let cur = '';
    let quoted = false;
    const text = String(line == null ? '' : line);
    for (let i = 0; i < text.length; i += 1) {
      const ch = text[i];
      if (quoted) {
        if (ch === '"') {
          if (text[i + 1] === '"') { cur += '"'; i += 1; } else quoted = false;
        } else cur += ch;
      } else if (ch === '"') quoted = true;
      else if (ch === ',') { out.push(cur); cur = ''; } else cur += ch;
    }
    out.push(cur);
    return out.map((c) => c.trim());
  }
  function parseAlarmBatch(text) {
    const rows = [];
    const skipped = [];
    const looksLikeEntry = (piece) => /^\d{1,2}:\d{2}(\s|$|[-\u2013\u2014|:,])/.test(piece);
    String(text == null ? '' : text).split(/\r?\n|;/).forEach((rawLine) => {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) return;
      const pieces = line.split(',').map((p) => p.trim()).filter(Boolean);
      /* "07:00, 12:30" or "07:00 Wake, 12:30 Gym" are several alarms; a label with a comma stays one alarm. */
      const parts = pieces.length > 1 && pieces.every(looksLikeEntry) ? pieces : [line];
      parts.forEach((part) => {
        const m = /^(\d{1,2}):(\d{2})(?:\s*(?:[-\u2013\u2014|:,]\s*)?(.*))?$/.exec(part);
        const mins = m ? parseHHMM(`${m[1]}:${m[2]}`) : null;
        if (mins == null) { skipped.push(part.slice(0, 40)); return; }
        const label = String(m[3] || '').replace(/^[-\u2013\u2014|:,\s]+/, '').trim().slice(0, 40);
        if (rows.length < 100) rows.push({ time: minutesToHHMM(mins), label });
      });
    });
    return { rows, skipped };
  }
  function parseAlarmCsv(text) {
    const rows = [];
    const errors = [];
    let headerSkipped = false;
    String(text == null ? '' : text).split(/\r?\n/).forEach((raw, index) => {
      const line = raw.trim();
      if (!line || line.startsWith('#')) return;
      const cells = splitCsvLine(line);
      const mins = parseHHMM(cells[0] || '');
      if (mins == null) {
        if (!headerSkipped && rows.length === 0 && /time/i.test(cells[0] || '')) { headerSkipped = true; return; }
        errors.push({ line: index + 1, reason: 'bad time' });
        return;
      }
      const urgencyRaw = String(cells[4] || '').toLowerCase();
      if (rows.length < 100) {
        rows.push({
          time: minutesToHHMM(mins),
          label: String(cells[1] || '').slice(0, 40),
          note: String(cells[2] || '').slice(0, 80),
          days: parseDaysList(cells[3] || ''),
          urgency: URGENCIES.includes(urgencyRaw) ? urgencyRaw : '',
          sound: String(cells[5] || '').slice(0, 64),
        });
      }
    });
    return { rows, errors };
  }
  function alarmExportJson(alarms, side, nowDate) {
    const list = (Array.isArray(alarms) ? alarms : []).map((a) => {
      if (!a || typeof a !== 'object') return null;
      const out = Object.assign({}, a);
      const extra = extraFor(side, a.id);
      if (Object.keys(extra).length) out.extra = extra;
      return out;
    }).filter(Boolean);
    return JSON.stringify({ format: 'overlay-alarms', version: 1, exportedAt: new Date(nowDate == null ? Date.now() : nowDate).toISOString(), alarms: list }, null, 2);
  }
  function alarmShareText(alarms, side, nowDate, use12) {
    const list = (Array.isArray(alarms) ? alarms : []).filter((a) => a && typeof a === 'object');
    const lines = [`Overlay alarm schedule (${list.length})`];
    list.slice().sort((a, b) => String(a.time).localeCompare(String(b.time))).forEach((a) => {
      const extra = extraFor(side, a.id);
      const bits = [alarmDaysTextWith(a, extra)];
      if (a.note) bits.push(a.note);
      if (a.urgency) bits.push(a.urgency);
      if (a.enabled === false) bits.push('paused');
      lines.push(`- ${formatAlarmTime(a.time, use12)} ${a.label || 'Alarm'} — ${bits.join(' · ')}`);
    });
    return lines.join('\n');
  }
  function buildReminderFromAlarm(alarm, side, nowDate) {
    if (!alarm) return null;
    const base = nowDate instanceof Date ? nowDate : new Date(nowDate == null ? Date.now() : nowDate);
    const extra = extraFor(side, alarm.id);
    const occ = nextOccurrence(alarm, side, base.getTime(), { ignoreEnabled: true, ignorePause: true, maxDays: 500 });
    let dueMs = occ ? occ.ms : null;
    if (!dueMs) {
      const mins = parseHHMM(alarm.time);
      if (mins == null) return null;
      dueMs = new Date(base.getFullYear(), base.getMonth(), base.getDate() + 1, Math.floor(mins / 60), mins % 60, 0, 0).getTime();
    }
    const days = Array.isArray(alarm.days) ? [...new Set(alarm.days)].sort((a, b) => a - b) : [];
    let repeat = { type: 'none', weekdays: [], monthDays: [] };
    if (!extra.once && !extra.interval) {
      repeat = !days.length || days.length === 7
        ? { type: 'daily', weekdays: [], monthDays: [] }
        : { type: 'custom', weekdays: days, monthDays: [] };
    }
    const iso = new Date(dueMs).toISOString();
    const reminder = {
      id: `r-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      text: String(alarm.label || `Alarm ${formatAlarmTime(alarm.time, false)}`).slice(0, 120),
      due: iso,
      repeat,
      delivery: 'time',
      done: false,
      notified: false,
      nextDue: iso,
      lastFired: null,
      urgency: URGENCIES.includes(alarm.urgency) ? alarm.urgency : '',
      sound: typeof alarm.sound === 'string' ? alarm.sound.slice(0, 64) : '',
    };
    if (typeof window !== 'undefined' && window.OverlayShared && typeof window.OverlayShared.normalizeReminder === 'function') {
      return window.OverlayShared.normalizeReminder(reminder);
    }
    return reminder;
  }
  function ringFactor(elapsedMs, windowMs) {
    const win = Number(windowMs);
    if (!Number.isFinite(win) || win <= 0) return 1;
    const t = Math.min(1, Math.max(0, (Number(elapsedMs) || 0) / win));
    return Math.round((0.35 + 0.65 * t) * 1000) / 1000;
  }
  function alarmBadgeCount(alarms, side, nowMs) {
    const now = nowMs == null ? Date.now() : Number(nowMs);
    if (isPausedAt(side && side.pause, now)) return 0;
    return (Array.isArray(alarms) ? alarms : []).filter((a) => a && a.enabled !== false).length;
  }
  function pushRing(list, entry, max) {
    const out = Array.isArray(list) ? list.slice() : [];
    if (!entry || typeof entry !== 'object') return out.slice(0, max || 10);
    out.unshift(entry);
    return out.slice(0, clampNum(max == null ? 10 : max, 1, 100));
  }
  function nextStreak(prev, todayKey, yesterdayKey) {
    if (prev && prev.lastDay === todayKey) return { count: Math.max(1, Math.floor(Number(prev.count) || 1)), lastDay: todayKey };
    if (prev && prev.lastDay === yesterdayKey) return { count: Math.max(1, Math.floor(Number(prev.count) || 0)) + 1, lastDay: todayKey };
    return { count: 1, lastDay: todayKey };
  }
  /* ---------- browser state and storage side tables ---------- */

  const KEY_EXTRA = 'alarm_extra';
  const KEY_SKIP = 'alarm_skip';
  const KEY_PAUSE = 'alarm_pause';
  const KEY_RINGS = 'alarm_rings';
  const KEY_STREAK = 'alarm_streak';
  const KEY_LAST_SEEN = 'alarm_last_seen';
  const KEY_CLOCK = 'alarm_clock';
  const HOLD_MS = 750;
  const SLEEP_GAP_MS = 5 * MIN;
  const STARTUP_GAP_MS = 65000;

  let missed = [];
  let dupPending = null;
  let rampStart = 0;
  let rampUntil = 0;
  let lastTickAt = 0;
  let lastSeenWrite = 0;
  let hold = null;
  let suppressClickUntil = 0;

  function readMap(key) {
    const value = OI.read(key, {});
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  }
  function is12() {
    return OI.read(KEY_CLOCK, '24') === '12';
  }
  function snapshotSide() {
    const extraRaw = readMap(KEY_EXTRA);
    const extra = {};
    Object.keys(extraRaw).forEach((id) => {
      const clean = normalizeExtra(extraRaw[id]);
      if (clean) extra[id] = clean;
    });
    const skipRaw = readMap(KEY_SKIP);
    const skip = {};
    Object.keys(skipRaw).forEach((id) => {
      const ms = Number(skipRaw[id]);
      if (Number.isFinite(ms) && ms > 0) skip[id] = ms;
    });
    const pauseRaw = OI.read(KEY_PAUSE, null);
    const until = pauseRaw && Number(pauseRaw.until);
    const rings = OI.read(KEY_RINGS, []);
    const streaks = readMap(KEY_STREAK);
    return {
      extra,
      skip,
      pause: Number.isFinite(until) && until > 0 ? { until } : null,
      rings: Array.isArray(rings) ? rings.filter((e) => e && typeof e === 'object').slice(0, 10) : [],
      streaks,
      clock: is12() ? '12' : '24',
    };
  }
  function getExtra(id) {
    return normalizeExtra(readMap(KEY_EXTRA)[id]);
  }
  function saveExtra(id, extra) {
    if (!id) return;
    const map = readMap(KEY_EXTRA);
    const clean = normalizeExtra(extra);
    if (clean) map[id] = clean;
    else delete map[id];
    OI.write(KEY_EXTRA, map);
  }
  function patchExtra(id, patch) {
    const next = Object.assign({}, getExtra(id) || {}, patch || {});
    ['once', 'altWeek', 'endDate'].forEach((key) => { if (next[key] === '') delete next[key]; });
    if (patch && patch.interval === null) delete next.interval;
    if (patch && patch.quietBypass === false) delete next.quietBypass;
    if (patch && patch.ramp === false) delete next.ramp;
    saveExtra(id, next);
    return getExtra(id);
  }
  function defaultIntervalEnd(start) {
    const mins = parseHHMM(start);
    if (mins == null) return '21:00';
    return minutesToHHMM(Math.min(23 * 60 + 59, mins + 12 * 60));
  }
  function dueSlotFor(alarm, now, windowMs) {
    return alarmDueSlot(alarm, snapshotSide(), now, windowMs);
  }
  function clearStaleSkips(now) {
    const skip = readMap(KEY_SKIP);
    let changed = false;
    Object.keys(skip).forEach((id) => {
      const ms = Number(skip[id]);
      if (!Number.isFinite(ms) || now > ms + 180000) { delete skip[id]; changed = true; }
    });
    if (changed) OI.write(KEY_SKIP, skip);
  }
  function recordRing(alarm, at) {
    if (!alarm) return;
    const when = Number(at) || Date.now();
    const entry = { id: alarm.id, label: alarm.label || 'Alarm', time: alarm.time, at: when, day: dateKey(new Date(when)) };
    OI.write(KEY_RINGS, pushRing(OI.read(KEY_RINGS, []), entry, 10));
    const streaks = readMap(KEY_STREAK);
    streaks[alarm.id] = nextStreak(streaks[alarm.id], dateKey(new Date(when)), dateKey(new Date(when - DAY)));
    OI.write(KEY_STREAK, streaks);
  }

  /* ---------- existing alarm engine overrides ---------- */

  function installOverhaulOverrides() {
    const oh = window.OverlayOverhaul;
    if (!oh) return;
    oh.alarmDueSlot = function (alarm, now, windowMs) {
      try {
        return dueSlotFor(alarm, now, windowMs);
      } catch (err) {
        return null;
      }
    };
    oh.nextAlarmLabel = function (alarm, now) {
      try {
        const base = now === undefined ? new Date() : new Date(now);
        if (!alarm || alarm.enabled === false) return '';
        return nextAlarmText(alarm, snapshotSide(), base, is12());
      } catch (err) {
        return '';
      }
    };
  }
  function installNextAlarmMs() {
    const orig = window.nextAlarmMs;
    if (typeof orig !== 'function') return;
    window.nextAlarmMs = function (alarm) {
      try {
        if (!alarm || !alarm.time) return Infinity;
        const occ = nextOccurrence(alarm, snapshotSide(), Date.now());
        return occ ? occ.ms : Infinity;
      } catch (err) {
        return orig.apply(this, arguments);
      }
    };
  }
  function installRaiseAlert() {
    const origRaise = window.raiseAlert;
    if (typeof origRaise === 'function') {
      window.raiseAlert = function (title, message, usingFade, kind, source) {
        let bypass = false;
        try {
          if (kind === 'Alarm' && source && source.id) {
            const extra = getExtra(source.id);
            bypass = Boolean(extra && extra.quietBypass);
          }
        } catch (err) {
          bypass = false;
        }
        const prev = window.__oiAlarmQuietBypass;
        if (bypass) window.__oiAlarmQuietBypass = true;
        try {
          return origRaise.apply(this, arguments);
        } finally {
          window.__oiAlarmQuietBypass = prev;
        }
      };
    }
    const origQuiet = window.inQuietHours;
    if (typeof origQuiet === 'function') {
      window.inQuietHours = function () {
        if (window.__oiAlarmQuietBypass) return false;
        return origQuiet.apply(this, arguments);
      };
    }
    const origPlay = window.playNote;
    if (typeof origPlay === 'function') {
      window.playNote = function (freq, duration, gainValue, wave) {
        let gain = Number(gainValue);
        if (rampStart && rampUntil && Date.now() < rampUntil) {
          const factor = ringFactor(Date.now() - rampStart, rampUntil - rampStart);
          gain = Math.min(0.3, Math.max(0.005, (Number.isFinite(gain) ? gain : 0.11) * factor));
        }
        const args = Array.prototype.slice.call(arguments);
        args[2] = gain;
        return origPlay.apply(this, args);
      };
    }
  }
  function installCheckAlarms() {
    const orig = window.checkAlarms;
    if (typeof orig !== 'function') return;
    window.checkAlarms = function () {
      const now = Date.now();
      const before = {};
      try {
        const sideBefore = snapshotSide();
        let ramp = false;
        state.alarms.forEach((alarm) => {
          before[alarm.id] = alarm.lastFired;
          const extra = sideBefore.extra[alarm.id];
          if (extra && extra.ramp && !ramp && alarmDueInfo(alarm, sideBefore, new Date(now), 3 * MIN)) ramp = true;
        });
        if (ramp) {
          rampStart = now;
          rampUntil = now + Math.max(5, Number(settings.sounds && settings.sounds.alertSeconds) || 60) * 1000;
        }
      } catch (err) {
        /* keep the original alarm check working */
      }
      const out = orig.apply(this, arguments);
      try {
        const side = snapshotSide();
        let changed = false;
        state.alarms.forEach((alarm) => {
          if (alarm.lastFired && alarm.lastFired !== before[alarm.id]) {
            recordRing(alarm, now);
            changed = true;
            const extra = side.extra[alarm.id];
            if (extra && extra.once && alarm.enabled) alarm.enabled = false;
          }
        });
        if (changed) {
          if (typeof save === 'function') save();
          if (typeof renderAlarms === 'function') renderAlarms();
        }
        clearStaleSkips(now);
      } catch (err) {
        /* ignore side-table errors */
      }
      return out;
    };
  }
  /* ---------- alarm panel UI ---------- */

  function ensureUi() {
    const panel = OI.byId('panel-alarm');
    if (!panel || panel.dataset.oiAlarmUi === '1') return;
    panel.dataset.oiAlarmUi = '1';
    if (!OI.byId('oi-alarm-notices')) {
      const notices = OI.html('<div id="oi-alarm-notices"></div>');
      const formEl = OI.byId('alarmForm');
      if (formEl) formEl.insertAdjacentElement('beforebegin', notices); else panel.prepend(notices);
    }
    const form = OI.byId('alarmForm');
    if (form && !OI.byId('oi-alarm-setup')) {
      const setup = OI.html(`
        <div class="oi-alarm-setup" id="oi-alarm-setup">
          <div class="oi-row oi-alarm-inline">
            <span class="oi-muted">Repeat</span>
            <select id="oi-alarm-mode" class="oi-select" aria-label="Repeat type for the new alarm">
              <option value="normal">As set above</option>
              <option value="once">Once on a date</option>
              <option value="altweek">Every 2 weeks</option>
              <option value="interval">Interval (every N minutes)</option>
            </select>
            <span id="oi-alarm-once-wrap" class="oi-alarm-inline" hidden>
              <span class="oi-muted">Date</span>
              <input id="oi-alarm-once" class="oi-input" type="date" aria-label="One-time alarm date" />
            </span>
            <span id="oi-alarm-alt-wrap" class="oi-alarm-inline" hidden>
              <span class="oi-muted">Starts</span>
              <input id="oi-alarm-alt-anchor" class="oi-input" type="date" aria-label="Every-other-week starting date" />
            </span>
          </div>
          <div class="oi-row oi-alarm-inline" id="oi-alarm-interval-wrap" hidden>
            <span class="oi-muted">Every</span>
            <input id="oi-alarm-int-gap" class="oi-input oi-alarm-num" type="number" min="5" max="720" step="5" value="120" aria-label="Interval gap in minutes" />
            <span class="oi-muted">min from</span>
            <input id="oi-alarm-int-start" class="oi-input" type="time" value="09:00" aria-label="Interval start time" />
            <span class="oi-muted">to</span>
            <input id="oi-alarm-int-end" class="oi-input" type="time" value="21:00" aria-label="Interval end time" />
          </div>
          <div class="oi-row oi-alarm-inline">
            <span class="oi-muted">Quick start:</span>
            <span id="oi-alarm-presets" class="oi-row oi-tight"></span>
          </div>
        </div>`);
      const submit = form.querySelector('button[type="submit"]');
      if (submit) submit.insertAdjacentElement('beforebegin', setup); else form.append(setup);
      setup.querySelectorAll('.oi-input').forEach((input) => {
        input.addEventListener('keydown', (event) => {
          if (event.key === 'Enter') event.preventDefault();
        });
      });
    }
    const formNow = OI.byId('alarmForm');
    if (formNow && !OI.byId('oi-alarm-dup')) {
      const dup = OI.html('<div id="oi-alarm-dup" hidden></div>');
      formNow.insertAdjacentElement('afterend', dup);
    }
    const dupNow = OI.byId('oi-alarm-dup');
    if (dupNow && OI.byId('alarmForm') && !OI.byId('oi-alarm-tools')) {
      const tools = OI.html(`
        <div class="oi-box oi-alarm-tools" id="oi-alarm-tools">
          <div class="oi-row">
            <button type="button" class="oi-btn" data-oi="pause-tomorrow">Pause all until tomorrow</button>
            <span class="oi-row oi-tight">
              <input type="date" id="oi-alarm-vacation-date" class="oi-input" aria-label="Pause alarms until date" />
              <button type="button" class="oi-btn" data-oi="pause-vacation">Pause until date</button>
            </span>
            <button type="button" class="oi-btn" id="oi-alarm-clock-btn" data-oi="clock-toggle" aria-pressed="false" title="Switch alarm times between 24 h and 12 h">Clock: 24 h</button>
          </div>
          <div class="oi-row">
            <button type="button" class="oi-btn" data-oi="export-json">Export JSON</button>
            <button type="button" class="oi-btn" data-oi="share-text">Copy schedule</button>
            <button type="button" class="oi-btn" data-oi="toggle-batch" aria-expanded="false">Batch add</button>
            <button type="button" class="oi-btn" data-oi="toggle-csv" aria-expanded="false">Import CSV</button>
          </div>
          <div id="oi-alarm-batch" hidden>
            <label class="oi-title" for="oi-alarm-batch-text">Add several alarms</label>
            <textarea id="oi-alarm-batch-text" class="oi-textarea" rows="3" placeholder="07:00 Wake&#10;12:30 Lunch&#10;18:00 Gym"></textarea>
            <div class="oi-row"><button type="button" class="oi-btn primary" data-oi="add-batch">Add these alarms</button><span class="oi-muted" id="oi-alarm-batch-status"></span></div>
          </div>
          <div id="oi-alarm-csv" hidden>
            <label class="oi-title" for="oi-alarm-csv-text">Import alarms from CSV lines</label>
            <p class="oi-note">One alarm per line: time, name, note, days, urgency, sound. Days look like Mon|Wed; leave empty for every day.</p>
            <textarea id="oi-alarm-csv-text" class="oi-textarea" rows="3" placeholder="06:45, Wake up, Time to get up, Mon|Tue|Wed|Thu|Fri, alert, chime"></textarea>
            <div class="oi-row"><button type="button" class="oi-btn primary" data-oi="add-csv">Import lines</button><span class="oi-muted" id="oi-alarm-csv-status"></span></div>
          </div>
        </div>`);
      dupNow.insertAdjacentElement('afterend', tools);
    }
    const anchor = OI.byId('alarmEmpty') || OI.byId('alarmList');
    if (anchor && !OI.byId('oi-alarm-paused')) {
      const paused = OI.html('<div class="group oi-alarm-paused" id="oi-alarm-paused" hidden><div class="group-title" id="oi-alarm-paused-title">Paused (0)</div><ul class="list" id="oi-alarm-paused-list"></ul></div>');
      anchor.insertAdjacentElement('afterend', paused);
    }
    const pausedNow = OI.byId('oi-alarm-paused');
    if (pausedNow && !OI.byId('oi-alarm-history')) {
      const history = OI.html('<div class="group oi-alarm-history" id="oi-alarm-history"><details class="row-opts"><summary id="oi-alarm-history-sum">Ring history (0)</summary><div id="oi-alarm-history-list" class="oi-alarm-history-list"></div></details></div>');
      pausedNow.insertAdjacentElement('afterend', history);
    }
    const presetsHost = OI.byId('oi-alarm-presets');
    if (presetsHost && !presetsHost.childElementCount) {
      PRESETS.forEach((preset) => {
        const btn = OI.el('button', 'oi-chip', `${preset.label} ${preset.time}`);
        btn.type = 'button';
        btn.dataset.oiPreset = preset.time;
        btn.dataset.oiLabel = preset.label;
        btn.title = `Fill ${preset.time} ${preset.label}`;
        presetsHost.append(btn);
      });
    }
    const modeSel = OI.byId('oi-alarm-mode');
    if (modeSel) modeSel.addEventListener('change', updateSetupVisibility);
    const timeInput = OI.byId('alarmTime');
    if (timeInput) timeInput.addEventListener('change', syncSetupTimes);
    if (formNow) formNow.addEventListener('submit', onSubmitCapture, true);
    panel.addEventListener('click', onPanelClick);
    panel.addEventListener('click', onPanelClickCapture, true);
    panel.addEventListener('keydown', onPanelKeydownCapture, true);
    panel.addEventListener('pointerdown', onPanelPointerDown, true);
    window.addEventListener('pointerup', () => clearHold(true), true);
    window.addEventListener('pointercancel', () => clearHold(false), true);
    updateSetupVisibility();
  }
  function syncSetupTimes() {
    const modeSel = OI.byId('oi-alarm-mode');
    const time = OI.byId('alarmTime');
    const start = OI.byId('oi-alarm-int-start');
    if (modeSel && modeSel.value === 'interval' && start && time && parseHHMM(time.value) != null) start.value = time.value;
  }
  function updateSetupVisibility() {
    const modeSel = OI.byId('oi-alarm-mode');
    const mode = modeSel ? modeSel.value : 'normal';
    const onceWrap = OI.byId('oi-alarm-once-wrap');
    const altWrap = OI.byId('oi-alarm-alt-wrap');
    const intWrap = OI.byId('oi-alarm-interval-wrap');
    if (onceWrap) onceWrap.hidden = mode !== 'once';
    if (altWrap) altWrap.hidden = mode !== 'altweek';
    if (intWrap) intWrap.hidden = mode !== 'interval';
    const once = OI.byId('oi-alarm-once');
    if (once && !once.min) once.min = dateKey(new Date());
    const alt = OI.byId('oi-alarm-alt-anchor');
    if (alt && !alt.value) alt.value = dateKey(new Date());
    if (mode === 'interval') {
      const time = OI.byId('alarmTime');
      const start = OI.byId('oi-alarm-int-start');
      const end = OI.byId('oi-alarm-int-end');
      if (start && time && parseHHMM(time.value) != null && !start.dataset.touched) start.value = time.value;
      if (end && start && (!end.dataset.touched || parseHHMM(end.value) == null || parseHHMM(end.value) < parseHHMM(start.value))) end.value = defaultIntervalEnd(start.value);
    }
  }
  function resetSetupMode() {
    const modeSel = OI.byId('oi-alarm-mode');
    if (modeSel) modeSel.value = 'normal';
    ['oi-alarm-once', 'oi-alarm-alt-anchor'].forEach((id) => { const el = OI.byId(id); if (el && id === 'oi-alarm-once') el.value = ''; });
    const start = OI.byId('oi-alarm-int-start');
    const end = OI.byId('oi-alarm-int-end');
    if (start) { start.value = '09:00'; delete start.dataset.touched; }
    if (end) { end.value = '21:00'; delete end.dataset.touched; }
    updateSetupVisibility();
  }
  function onSubmitCapture(event) {
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    addFromForm();
  }

  /* Hold-to-confirm delete: the original X listens on click, so stop that click
     in the capture phase and delete only after a short hold (or Enter/Space). */
  function onPanelPointerDown(event) {
    const btn = event.target && event.target.closest ? event.target.closest('li[data-alarm] .icon-btn.tiny') : null;
    if (!btn || (event.button != null && event.button !== 0)) return;
    const li = btn.closest('li[data-alarm]');
    if (!li) return;
    clearHold(false);
    btn.classList.add('oi-alarm-holding');
    hold = {
      id: li.dataset.alarm,
      btn,
      done: false,
      timer: setTimeout(() => {
        if (!hold) return;
        hold.done = true;
        suppressClickUntil = Date.now() + 700;
        const id = hold.id;
        btn.classList.remove('oi-alarm-holding');
        hold = null;
        deleteAlarmWithUndo(id);
      }, HOLD_MS),
    };
  }
  function clearHold(hint) {
    if (!hold) return;
    clearTimeout(hold.timer);
    if (hold.btn) hold.btn.classList.remove('oi-alarm-holding');
    const wasDone = hold.done;
    hold = null;
    if (hint && !wasDone) OI.toast('Hold Delete to remove this alarm.', '');
  }
  function onPanelClickCapture(event) {
    const btn = event.target && event.target.closest ? event.target.closest('li[data-alarm] .icon-btn.tiny') : null;
    if (!btn) return;
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    if (Date.now() < suppressClickUntil) return;
    if (event.detail === 0) {
      const li = btn.closest('li[data-alarm]');
      if (li) deleteAlarmWithUndo(li.dataset.alarm);
    }
  }
  function onPanelKeydownCapture(event) {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const btn = event.target && event.target.closest ? event.target.closest('li[data-alarm] .icon-btn.tiny') : null;
    if (!btn) return;
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    const li = btn.closest('li[data-alarm]');
    if (li) deleteAlarmWithUndo(li.dataset.alarm);
  }
  function onPanelClick(event) {
    const target = event.target;
    if (!target || !target.closest) return;
    const presetBtn = target.closest('[data-oi-preset]');
    if (presetBtn) {
      const time = OI.byId('alarmTime');
      const label = OI.byId('alarmLabel');
      if (time) time.value = presetBtn.dataset.oiPreset;
      if (label && !label.value.trim()) label.value = presetBtn.dataset.oiLabel || '';
      syncSetupTimes();
      if (time) time.focus();
      return;
    }
    const actBtn = target.closest('[data-oi-act]');
    if (actBtn) {
      const li = actBtn.closest('li[data-alarm]');
      if (li) handleRowAction(actBtn.dataset.oiAct, li, actBtn);
      return;
    }
    const toolBtn = target.closest('[data-oi]');
    if (toolBtn) handlePanelAction(toolBtn.dataset.oi, toolBtn);
  }
  function handlePanelAction(act, btn) {
    if (act === 'pause-tomorrow') { pauseUntilTomorrow(); return; }
    if (act === 'pause-vacation') { pauseUntilDateInput(); return; }
    if (act === 'resume-pause') { clearPauseAndRender(); return; }
    if (act === 'clock-toggle') { OI.write(KEY_CLOCK, is12() ? '24' : '12'); renderAlarms(); return; }
    if (act === 'export-json') { exportAlarmsJson(); return; }
    if (act === 'share-text') { shareAlarms(); return; }
    if (act === 'toggle-batch') { toggleFold('oi-alarm-batch', btn); return; }
    if (act === 'toggle-csv') { toggleFold('oi-alarm-csv', btn); return; }
    if (act === 'add-batch') { addBatch(); return; }
    if (act === 'add-csv') { addCsv(); return; }
    if (act === 'dup-add') { const payload = dupPending; dupPending = null; renderDupWarning(); if (payload) pushAlarm(payload); return; }
    if (act === 'dup-cancel') { dupPending = null; renderDupWarning(); return; }
    if (act === 'ring-missed') { ringMissed(Number(btn.dataset.missed)); return; }
    if (act === 'dismiss-missed') { missed = []; renderNotices(); return; }
  }
  function toggleFold(id, btn) {
    const box = OI.byId(id);
    if (!box) return;
    box.hidden = !box.hidden;
    if (btn) btn.setAttribute('aria-expanded', String(!box.hidden));
    if (!box.hidden) { const area = box.querySelector('textarea'); if (area) area.focus(); }
  }
  function readFormUrgency() {
    const el = OI.byId('alarmUrgency');
    return el && URGENCIES.includes(el.value) ? el.value : '';
  }
  function readFormSound() {
    const el = OI.byId('alarmSound');
    return el ? String(el.value || '').slice(0, 64) : '';
  }
  function formStatus(text) {
    const el = OI.byId('alarmStatus');
    if (el) { el.textContent = text || ''; el.hidden = !text; }
    if (text) OI.toast(text, 'bad');
  }
  function addFromForm() {
    const timeInput = OI.byId('alarmTime');
    const rawTime = timeInput ? timeInput.value : '';
    const baseTime = normHHMM(rawTime);
    if (!baseTime) { formStatus('Pick an alarm time first.'); return; }
    const limit = typeof MAX_ALARMS === 'number' ? MAX_ALARMS : 50;
    if (state.alarms.length >= limit) { formStatus(`You can keep ${limit} alarms. Delete one first.`); return; }
    const modeSel = OI.byId('oi-alarm-mode');
    const mode = modeSel ? modeSel.value : 'normal';
    const label = OI.byId('alarmLabel') ? OI.byId('alarmLabel').value.trim().slice(0, 40) : '';
    const note = OI.byId('alarmNote') ? OI.byId('alarmNote').value.trim().slice(0, 80) : '';
    const urgency = readFormUrgency();
    const sound = readFormSound();
    const days = typeof readAlarmDays === 'function' ? readAlarmDays() : [];
    let time = baseTime;
    let extra = null;
    if (mode === 'once') {
      const dateInput = OI.byId('oi-alarm-once');
      const d = dateInput ? parseDateKey(dateInput.value) : null;
      if (!d) { formStatus('Pick the date for the one-time alarm.'); return; }
      const mins = parseHHMM(baseTime);
      const at = new Date(d.getFullYear(), d.getMonth(), d.getDate(), Math.floor(mins / 60), mins % 60, 0, 0).getTime();
      if (at <= Date.now()) { formStatus('Pick a future date and time for the one-time alarm.'); return; }
      extra = { once: dateKey(d) };
    } else if (mode === 'altweek') {
      const anchorInput = OI.byId('oi-alarm-alt-anchor');
      const anchor = anchorInput && parseDateKey(anchorInput.value) ? anchorInput.value : dateKey(new Date());
      extra = { altWeek: anchor };
    } else if (mode === 'interval') {
      const startVal = normHHMM(OI.byId('oi-alarm-int-start') ? OI.byId('oi-alarm-int-start').value : '');
      const endVal = normHHMM(OI.byId('oi-alarm-int-end') ? OI.byId('oi-alarm-int-end').value : '');
      const gapVal = Math.round(Number(OI.byId('oi-alarm-int-gap') ? OI.byId('oi-alarm-int-gap').value : 0));
      if (!startVal || !endVal) { formStatus('Interval needs a start and an end time.'); return; }
      if (parseHHMM(startVal) > parseHHMM(endVal)) { formStatus('Interval start must be before its end time.'); return; }
      if (!Number.isFinite(gapVal) || gapVal < 5 || gapVal > 720) { formStatus('Interval gap must be from 5 to 720 minutes.'); return; }
      time = startVal;
      extra = { interval: { start: startVal, end: endVal, gapMin: gapVal } };
    }
    if (!extra) extra = null;
    const payload = { time, label, note, urgency, sound, days, extra };
    const side = snapshotSide();
    if (findDuplicateAlarm(state.alarms, side, time, days, extra)) {
      formStatus('');
      dupPending = payload;
      renderDupWarning();
      return;
    }
    if (pushAlarm(payload)) {
      formStatus('');
      const labelEl = OI.byId('alarmLabel');
      const noteEl = OI.byId('alarmNote');
      if (labelEl) labelEl.value = '';
      if (noteEl) noteEl.value = '';
      if (typeof resetAlarmDays === 'function') resetAlarmDays();
      if (settings && settings.newItem) { settings.newItem.alarmUrgency = urgency; settings.newItem.alarmSound = sound; }
      resetSetupMode();
    }
  }
  function pushAlarm(payload, defer) {
    if (!payload) return false;
    const limit = typeof MAX_ALARMS === 'number' ? MAX_ALARMS : 50;
    if (state.alarms.length >= limit) { OI.toast(`You can keep ${limit} alarms. Delete one first.`, 'bad'); return false; }
    const alarm = {
      id: typeof uid === 'function' ? uid() : OI.uid('a'),
      time: normHHMM(payload.time),
      label: String(payload.label || '').slice(0, 40),
      note: String(payload.note || '').slice(0, 80),
      enabled: true,
      lastFired: null,
      fadeSlot: null,
      urgency: URGENCIES.includes(payload.urgency) ? payload.urgency : '',
      sound: String(payload.sound || '').slice(0, 64),
      days: Array.isArray(payload.days) ? [...new Set(payload.days)].sort((a, b) => a - b) : [],
    };
    if (!alarm.time) return false;
    state.alarms.push(alarm);
    const extra = normalizeExtra(payload.extra);
    if (extra) saveExtra(alarm.id, extra);
    if (!defer) {
      if (typeof askNotifications === 'function') { try { askNotifications(); } catch (err) { /* ignore */ } }
      if (typeof unlockAudio === 'function') { try { unlockAudio(); } catch (err) { /* ignore */ } }
      save();
      renderAlarms();
    }
    return true;
  }
  function renderDupWarning() {
    const box = OI.byId('oi-alarm-dup');
    if (!box) return;
    if (!dupPending) { box.hidden = true; box.innerHTML = ''; return; }
    const fmt = formatAlarmTime(dupPending.time, is12());
    box.hidden = false;
    box.innerHTML = `<div class="oi-box oi-alarm-dup" role="alert"><div class="oi-note">An alarm at ${OI.esc(fmt)} with the same days is already in the list.</div><div class="oi-row"><button type="button" class="oi-btn primary" data-oi="dup-add">Add anyway</button><button type="button" class="oi-btn" data-oi="dup-cancel">Cancel</button></div></div>`;
  }
  function duplicateAlarm(id) {
    const src = state.alarms.find((a) => a.id === id);
    if (!src) return;
    const limit = typeof MAX_ALARMS === 'number' ? MAX_ALARMS : 50;
    if (state.alarms.length >= limit) { OI.toast('Alarm list is full. Delete one first.', 'bad'); return; }
    const extra = getExtra(id);
    const copy = Object.assign({}, src, {
      id: typeof uid === 'function' ? uid() : OI.uid('a'),
      enabled: true,
      lastFired: null,
      fadeSlot: null,
      days: Array.isArray(src.days) ? src.days.slice() : [],
    });
    state.alarms.push(copy);
    if (extra) saveExtra(copy.id, extra);
    save();
    renderAlarms();
    OI.toast(`Copied "${src.label || 'Alarm'}".`, 'good');
  }
  function toggleSkip(id) {
    const alarm = state.alarms.find((a) => a.id === id);
    if (!alarm) return;
    const skip = readMap(KEY_SKIP);
    const now = Date.now();
    const cur = Number(skip[id]) || 0;
    if (cur && cur > now - 60000) {
      delete skip[id];
      OI.write(KEY_SKIP, skip);
      OI.toast('Next ring is no longer skipped.', '');
      renderAlarms();
      return;
    }
    const occ = nextOccurrence(alarm, snapshotSide(), now, { ignoreEnabled: true });
    if (!occ) { OI.toast('No next ring to skip.', 'bad'); return; }
    skip[id] = occ.ms;
    OI.write(KEY_SKIP, skip);
    OI.toast(`Skipped ${formatAlarmTime(occ.time, is12())} on ${WEEKDAY_NAMES[new Date(occ.ms).getDay()]}.`, '');
    renderAlarms();
  }
  function convertAlarmToReminder(id) {
    const alarm = state.alarms.find((a) => a.id === id);
    if (!alarm) return;
    const limit = typeof MAX_REMINDERS === 'number' ? MAX_REMINDERS : 200;
    if (state.reminders.length >= limit) { OI.toast(`You can keep ${limit} reminders. Delete one first.`, 'bad'); return; }
    const reminder = buildReminderFromAlarm(alarm, snapshotSide(), new Date());
    if (!reminder) { OI.toast('Could not convert this alarm.', 'bad'); return; }
    state.reminders.push(reminder);
    save();
    if (typeof renderReminders === 'function') renderReminders();
    OI.toast(`Reminder added: ${reminder.text}.`, 'good');
  }
  function deleteAlarmWithUndo(id) {
    const alarm = state.alarms.find((a) => a.id === id);
    if (!alarm) return;
    const snapshot = {
      alarm: JSON.parse(JSON.stringify(alarm)),
      index: state.alarms.indexOf(alarm),
      extra: getExtra(id),
      skip: readMap(KEY_SKIP)[id] || 0,
      streak: readMap(KEY_STREAK)[id] || null,
    };
    if (typeof cancelFade === 'function') { try { cancelFade('alarm', id); } catch (err) { /* ignore */ } }
    state.alarms = state.alarms.filter((a) => a.id !== id);
    const extraMap = readMap(KEY_EXTRA); delete extraMap[id]; OI.write(KEY_EXTRA, extraMap);
    const skipMap = readMap(KEY_SKIP); delete skipMap[id]; OI.write(KEY_SKIP, skipMap);
    const streakMap = readMap(KEY_STREAK); delete streakMap[id]; OI.write(KEY_STREAK, streakMap);
    missed = missed.filter((m) => m.alarmId !== id);
    save();
    renderAlarms();
    const label = snapshot.alarm.label || 'Alarm';
    if (typeof showToolUndo === 'function') {
      showToolUndo(`Deleted "${label}".`, 'Undo', () => {
        const limit = typeof MAX_ALARMS === 'number' ? MAX_ALARMS : 50;
        if (state.alarms.length >= limit) { OI.toast('Alarm list is full.', 'bad'); return; }
        if (snapshot.extra) saveExtra(id, snapshot.extra);
        if (snapshot.skip) { const map = readMap(KEY_SKIP); map[id] = snapshot.skip; OI.write(KEY_SKIP, map); }
        if (snapshot.streak) { const map = readMap(KEY_STREAK); map[id] = snapshot.streak; OI.write(KEY_STREAK, map); }
        state.alarms.splice(Math.min(snapshot.index, state.alarms.length), 0, snapshot.alarm);
        save();
        renderAlarms();
        OI.toast('Alarm restored.', 'good');
      });
    } else {
      OI.toast(`Deleted "${label}".`, '');
    }
  }
  function handleRowAction(act, li, btn) {
    const id = li.dataset.alarm;
    const alarm = state.alarms.find((a) => a.id === id);
    if (!alarm) return;
    if (act === 'dup') { duplicateAlarm(id); return; }
    if (act === 'skip') { toggleSkip(id); return; }
    if (act === 'reminder') { convertAlarmToReminder(id); return; }
    if (act === 'share') {
      OI.copy(alarmShareText([alarm], snapshotSide(), new Date(), is12())).then((ok) => OI.toast(ok ? `Copied "${alarm.label || 'Alarm'}".` : 'Could not copy the alarm.', ok ? 'good' : 'bad'));
      return;
    }
    if (act === 'add-off') {
      const block = btn.closest('.oi-alarm-opt-block') || li;
      const input = block.querySelector('[data-oi-field="off-date"]');
      const d = input ? parseDateKey(input.value) : null;
      if (!d) { OI.toast('Pick a date to skip.', 'bad'); return; }
      const cur = getExtra(id) || {};
      const offDates = [...new Set([...(cur.offDates || []), dateKey(d)])].sort();
      patchExtra(id, { offDates });
      renderAlarms();
      OI.toast(`Alarm will not ring on ${dateLabelShort(dateKey(d))}.`, '');
      return;
    }
    if (act === 'remove-off') {
      const cur = getExtra(id) || {};
      const date = btn.dataset.date || '';
      patchExtra(id, { offDates: (cur.offDates || []).filter((x) => x !== date) });
      renderAlarms();
    }
  }
  function addBatch() {
    const box = OI.byId('oi-alarm-batch-text');
    const status = OI.byId('oi-alarm-batch-status');
    if (!box || !status) return;
    const parsed = parseAlarmBatch(box.value);
    if (!parsed.rows.length) {
      status.textContent = parsed.skipped.length ? 'No valid alarm lines. Use HH:MM Name.' : 'Type at least one time, like 07:00 Wake.';
      return;
    }
    const urgency = readFormUrgency();
    const sound = readFormSound();
    const days = typeof readAlarmDays === 'function' ? readAlarmDays() : [];
    let added = 0;
    let skipped = parsed.skipped.length;
    parsed.rows.forEach((row) => {
      if (findDuplicateAlarm(state.alarms, snapshotSide(), row.time, days, null)) { skipped += 1; return; }
      if (pushAlarm({ time: row.time, label: row.label, note: '', urgency, sound, days }, true)) added += 1;
      else skipped += 1;
    });
    status.textContent = `${added} added${skipped ? `, ${skipped} skipped` : ''}.`;
    if (added) {
      box.value = '';
      save();
      renderAlarms();
      OI.toast(`${added} alarm${added === 1 ? '' : 's'} added.`, 'good');
    }
  }
  function addCsv() {
    const box = OI.byId('oi-alarm-csv-text');
    const status = OI.byId('oi-alarm-csv-status');
    if (!box || !status) return;
    const parsed = parseAlarmCsv(box.value);
    if (!parsed.rows.length) {
      status.textContent = parsed.errors.length ? 'No valid CSV rows. Check the time column.' : 'Paste CSV lines first.';
      return;
    }
    let added = 0;
    let skipped = parsed.errors.length;
    parsed.rows.forEach((row) => {
      if (findDuplicateAlarm(state.alarms, snapshotSide(), row.time, row.days, null)) { skipped += 1; return; }
      if (pushAlarm({ time: row.time, label: row.label, note: row.note, urgency: row.urgency, sound: row.sound, days: row.days }, true)) added += 1;
      else skipped += 1;
    });
    status.textContent = `${added} added${skipped ? `, ${skipped} skipped` : ''}.`;
    if (added) {
      box.value = '';
      save();
      renderAlarms();
      OI.toast(`${added} alarm${added === 1 ? '' : 's'} imported.`, 'good');
    }
  }
  function downloadFile(name, text, mime) {
    try {
      if (typeof Blob !== 'function' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return false;
      const blob = new Blob([text], { type: mime || 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      a.style.display = 'none';
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => { try { URL.revokeObjectURL(url); } catch (err) { /* ignore */ } }, 2000);
      return true;
    } catch (err) {
      return false;
    }
  }
  function exportAlarmsJson() {
    const text = alarmExportJson(state.alarms, snapshotSide(), new Date());
    const name = `overlay-alarms-${dateKey(new Date())}.json`;
    if (downloadFile(name, text, 'application/json')) { OI.toast(`Saved ${name}.`, 'good'); return; }
    OI.copy(text).then((ok) => OI.toast(ok ? 'Alarm JSON copied.' : 'Could not save or copy the alarm JSON.', ok ? 'good' : 'bad'));
  }
  function shareAlarms() {
    if (!state.alarms.length) { OI.toast('No alarms to share yet.', ''); return; }
    const text = alarmShareText(state.alarms, snapshotSide(), new Date(), is12());
    OI.copy(text).then((ok) => OI.toast(ok ? 'Alarm schedule copied.' : 'Could not copy the schedule.', ok ? 'good' : 'bad'));
  }
  function pauseUntilTomorrow() {
    const now = new Date();
    const until = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0).getTime();
    OI.write(KEY_PAUSE, { until });
    renderAlarms();
    OI.toast(`All alarms paused until ${formatDateTime(new Date(until))}.`, '');
  }
  function pauseUntilDateInput() {
    const input = OI.byId('oi-alarm-vacation-date');
    const d = input ? parseDateKey(input.value) : null;
    if (!d) { OI.toast('Pick a date first.', 'bad'); return; }
    const until = d.getTime();
    if (until <= Date.now()) { OI.toast('Pick a future date.', 'bad'); return; }
    OI.write(KEY_PAUSE, { until });
    renderAlarms();
    OI.toast(`All alarms paused until ${formatDateTime(new Date(until))}.`, '');
  }
  function clearPauseAndRender() {
    OI.remove(KEY_PAUSE);
    renderAlarms();
    OI.toast('Alarms are active again.', '');
  }
  function ringMissed(index) {
    const entry = missed[index];
    if (!entry) return;
    missed.splice(index, 1);
    const alarm = state.alarms.find((a) => a.id === entry.alarmId);
    if (!alarm) { renderNotices(); return; }
    const extra = getExtra(alarm.id) || {};
    alarm.lastFired = entry.slot || alarm.lastFired;
    if (extra.once) alarm.enabled = false;
    const now = Date.now();
    if (extra.ramp) {
      rampStart = now;
      rampUntil = now + Math.max(5, Number(settings.sounds && settings.sounds.alertSeconds) || 60) * 1000;
    }
    recordRing(alarm, now);
    if (typeof bumpStat === 'function') { try { bumpStat('alarmsFired'); } catch (err) { /* ignore */ } }
    save();
    renderAlarms();
    const message = alarm.note || alarm.label || `It is ${formatAlarmTime(alarm.time, is12())}`;
    if (typeof raiseAlert === 'function') {
      raiseAlert('Alarm', message, false, 'alert', { type: 'alarm', id: alarm.id, urgency: alarm.urgency, sound: alarm.sound }, formatAlarmTime(alarm.time, is12()));
    }
  }
  /* ---------- rendering extras ---------- */

  function enhanceAlarms() {
    const list = OI.byId('alarmList');
    if (!list) return;
    const side = snapshotSide();
    const use12 = side.clock === '12';
    const now = new Date();
    const pausedGlobal = isPausedAt(side.pause, now.getTime());
    list.querySelectorAll('li[data-alarm]').forEach((li) => {
      const alarm = state.alarms.find((a) => a.id === li.dataset.alarm);
      if (alarm) enhanceRow(li, alarm, side, use12, pausedGlobal, now);
    });
    foldPaused();
    renderNotices(side);
    renderHistory(side, use12);
    updateAlarmBadge(side, pausedGlobal);
    const clockBtn = OI.byId('oi-alarm-clock-btn');
    if (clockBtn) {
      clockBtn.textContent = use12 ? 'Clock: 12 h' : 'Clock: 24 h';
      clockBtn.setAttribute('aria-pressed', String(use12));
    }
    const vac = OI.byId('oi-alarm-vacation-date');
    if (vac && !vac.min) vac.min = dateKey(new Date(Date.now() + DAY));
  }
  function enhanceRow(li, alarm, side, use12, pausedGlobal, now) {
    const extra = side.extra[alarm.id] || {};
    const paused = alarm.enabled === false || pausedGlobal;
    li.classList.toggle('off', paused);
    const meta = li.querySelector('.item-meta');
    const metaText = alarmMetaText(alarm, side, now, use12);
    if (meta) { meta.textContent = metaText; meta.title = metaText; }
    const grow = li.querySelector('.grow');
    if (!grow) return;
    grow.querySelectorAll('.oi-alarm-chips, .oi-alarm-quick').forEach((node) => node.remove());
    const chips = [];
    const streak = side.streaks[alarm.id];
    if (streak && Number(streak.count) > 0) chips.push(`<span class="oi-badge ok">Kept ${Number(streak.count)} day${Number(streak.count) === 1 ? '' : 's'}</span>`);
    if (extra.once) chips.push('<span class="oi-badge">Once</span>');
    if (extra.interval) chips.push('<span class="oi-badge">Interval</span>');
    if (extra.altWeek) chips.push('<span class="oi-badge">Every 2 weeks</span>');
    if (extra.quietBypass) chips.push('<span class="oi-badge warn">Quiet bypass</span>');
    if (extra.ramp) chips.push('<span class="oi-badge">Ramp</span>');
    if (extra.endDate) chips.push(`<span class="oi-badge">Ends ${OI.esc(dateLabelShort(extra.endDate))}</span>`);
    const skipMs = Number(side.skip[alarm.id]) || 0;
    const skipActive = Boolean(skipMs && skipMs > now.getTime() - 60000);
    if (skipActive) chips.push('<span class="oi-badge warn">Next skipped</span>');
    if (paused) chips.push(`<span class="oi-badge">${pausedGlobal && alarm.enabled !== false ? 'Paused (all)' : 'Paused'}</span>`);
    const chipsDiv = document.createElement('div');
    chipsDiv.className = 'oi-alarm-chips';
    chipsDiv.innerHTML = chips.join('');
    const quick = document.createElement('div');
    quick.className = 'oi-alarm-quick';
    quick.innerHTML = `<button type="button" class="oi-btn" data-oi-act="dup">Copy</button><button type="button" class="oi-btn" data-oi-act="skip">${skipActive ? 'Unskip' : 'Skip next'}</button><button type="button" class="oi-btn" data-oi-act="reminder">To reminder</button>`;
    const opts = grow.querySelector('.row-opts');
    if (opts) {
      opts.insertAdjacentElement('beforebegin', chipsDiv);
      chipsDiv.insertAdjacentElement('afterend', quick);
    } else {
      grow.append(chipsDiv, quick);
    }
    const config = li.querySelector('.item-config');
    if (!config) return;
    const oldBlock = config.querySelector('.oi-alarm-opt-block');
    if (oldBlock) oldBlock.remove();
    const offChips = (extra.offDates || []).map((d) => `<button type="button" class="oi-chip on" data-oi-act="remove-off" data-date="${OI.esc(d)}" title="Remove day off">${OI.esc(dateLabelShort(d))} ×</button>`).join('');
    const int = extra.interval || null;
    const off = int ? '' : ' disabled';
    const block = document.createElement('div');
    block.className = 'oi-alarm-opt-block';
    block.innerHTML = `
      <div class="oi-row oi-alarm-inline">
        <span class="oi-muted">Once on</span>
        <input type="date" class="oi-input" data-oi-field="once" value="${OI.esc(extra.once || '')}" aria-label="One-time date for this alarm" />
        <label class="oi-alarm-inline"><input type="checkbox" data-oi-field="altweek"${extra.altWeek ? ' checked' : ''} /> <span class="oi-muted">Every 2 weeks</span></label>
        <span class="oi-muted">Ends</span>
        <input type="date" class="oi-input" data-oi-field="endDate" value="${OI.esc(extra.endDate || '')}" aria-label="End date for this alarm" />
      </div>
      <div class="oi-row oi-alarm-inline">
        <label class="oi-alarm-inline"><input type="checkbox" data-oi-field="interval-on"${int ? ' checked' : ''} /> <span class="oi-muted">Interval</span></label>
        <span class="oi-muted">from</span>
        <input type="time" class="oi-input" data-oi-field="int-start" value="${OI.esc(int ? int.start : alarm.time)}" aria-label="Interval start time"${off} />
        <span class="oi-muted">to</span>
        <input type="time" class="oi-input" data-oi-field="int-end" value="${OI.esc(int ? int.end : '21:00')}" aria-label="Interval end time"${off} />
        <span class="oi-muted">every</span>
        <input type="number" class="oi-input oi-alarm-num" data-oi-field="int-gap" min="5" max="720" step="5" value="${int ? int.gapMin : 120}" aria-label="Interval gap in minutes"${off} />
        <span class="oi-muted">min</span>
      </div>
      <div class="oi-row oi-alarm-inline">
        <span class="oi-muted">Day off</span>
        <input type="date" class="oi-input" data-oi-field="off-date" aria-label="Day off date for this alarm" />
        <button type="button" class="oi-btn" data-oi-act="add-off">Skip this day</button>
        ${offChips}
      </div>
      <div class="oi-row oi-alarm-inline">
        <label class="oi-alarm-inline"><input type="checkbox" data-oi-field="quietBypass"${extra.quietBypass ? ' checked' : ''} /> <span class="oi-muted">Ring through quiet hours</span></label>
        <label class="oi-alarm-inline"><input type="checkbox" data-oi-field="ramp"${extra.ramp ? ' checked' : ''} /> <span class="oi-muted">Start soft, get louder</span></label>
        <button type="button" class="oi-btn" data-oi-act="share">Share</button>
      </div>`;
    config.append(block);
    block.querySelectorAll('[data-oi-field]').forEach((input) => {
      input.addEventListener('change', () => onFieldChange(alarm, input));
    });
    const timeField = config.querySelector('[data-field="time"]');
    if (timeField && timeField.dataset.oiTimeBound !== '1') {
      timeField.dataset.oiTimeBound = '1';
      timeField.addEventListener('change', () => {
        const e = getExtra(alarm.id);
        if (e && e.interval) {
          const start = normHHMM(alarm.time);
          if (start) patchExtra(alarm.id, { interval: Object.assign({}, e.interval, { start }) });
          save();
        }
        renderAlarms();
      });
    }
  }
  function onFieldChange(alarm, input) {
    const field = input.dataset.oiField;
    const id = alarm.id;
    const e = getExtra(id) || {};
    if (field === 'once') {
      if (input.value && !parseDateKey(input.value)) { OI.toast('Pick a valid date.', 'bad'); return; }
      patchExtra(id, { once: input.value || '' });
      renderAlarms();
    } else if (field === 'altweek') {
      patchExtra(id, { altWeek: input.checked ? (e.altWeek || dateKey(new Date())) : '' });
      renderAlarms();
    } else if (field === 'interval-on') {
      if (input.checked) {
        const start = parseHHMM(alarm.time) != null ? normHHMM(alarm.time) : '09:00';
        patchExtra(id, { interval: { start, end: defaultIntervalEnd(start), gapMin: 120 } });
      } else {
        patchExtra(id, { interval: null });
      }
      renderAlarms();
    } else if (field === 'int-start' || field === 'int-end' || field === 'int-gap') {
      if (!e.interval) return;
      const next = Object.assign({}, e.interval);
      if (field === 'int-start') next.start = normHHMM(input.value);
      if (field === 'int-end') next.end = normHHMM(input.value);
      if (field === 'int-gap') next.gapMin = Math.round(Number(input.value) || 0);
      if (!next.start || !next.end || parseHHMM(next.start) > parseHHMM(next.end) || next.gapMin < 5 || next.gapMin > 720) {
        OI.toast('Interval needs a start before the end and a gap from 5 to 720 minutes.', 'bad');
        renderAlarms();
        return;
      }
      if (field === 'int-start') alarm.time = next.start;
      patchExtra(id, { interval: next });
      save();
      renderAlarms();
    } else if (field === 'endDate') {
      patchExtra(id, { endDate: input.value || '' });
      renderAlarms();
    } else if (field === 'quietBypass') {
      patchExtra(id, { quietBypass: Boolean(input.checked) });
      renderAlarms();
    } else if (field === 'ramp') {
      patchExtra(id, { ramp: Boolean(input.checked) });
      renderAlarms();
    }
  }
  function foldPaused() {
    const list = OI.byId('alarmList');
    const host = OI.byId('oi-alarm-paused');
    const ul = OI.byId('oi-alarm-paused-list');
    const title = OI.byId('oi-alarm-paused-title');
    if (!list || !host || !ul) return;
    ul.innerHTML = '';
    const paused = [...list.querySelectorAll('li[data-alarm]')].filter((li) => li.classList.contains('off'));
    paused.forEach((li) => ul.append(li));
    host.hidden = paused.length === 0;
    if (title) title.textContent = `Paused (${paused.length})`;
  }
  function renderNotices(side) {
    const host = OI.byId('oi-alarm-notices');
    if (!host) return;
    const s = side || snapshotSide();
    const now = Date.now();
    const paused = isPausedAt(s.pause, now);
    const use12 = s.clock === '12';
    let html = '';
    if (missed.length) {
      const n = missed.length;
      html += `<div class="oi-box oi-alarm-missed" role="status"><div class="oi-title">${n} alarm${n === 1 ? ' was' : 's were'} missed while you were away</div>`;
      missed.map((m, i) => ({ m, i })).slice(-4).forEach(({ m, i }) => {
        html += `<div class="oi-kv"><span>${OI.esc(formatAlarmTime(m.time, use12))} ${OI.esc(m.label || 'Alarm')} · ${OI.esc(dateLabelShort(m.day || dateKey(new Date(m.ms))))}</span><button type="button" class="oi-btn" data-oi="ring-missed" data-missed="${i}">Ring now</button></div>`;
      });
      html += '<div class="oi-row"><button type="button" class="oi-btn" data-oi="dismiss-missed">Dismiss</button></div></div>';
    }
    if (paused) {
      html += `<div class="oi-box oi-alarm-paused-banner" role="status"><div class="oi-row"><span>All alarms are paused until <strong>${OI.esc(formatDateTime(new Date(s.pause.until)))}</strong>.</span><button type="button" class="oi-btn primary" data-oi="resume-pause">Resume now</button></div></div>`;
    }
    host.innerHTML = html;
  }
  function renderHistory(side, use12) {
    const host = OI.byId('oi-alarm-history-list');
    const sum = OI.byId('oi-alarm-history-sum');
    if (!host || !sum) return;
    const rings = side.rings || [];
    sum.textContent = `Ring history (${rings.length})`;
    if (!rings.length) { host.innerHTML = '<p class="oi-note oi-tight">No alarm rings yet.</p>'; return; }
    host.innerHTML = rings.map((r) => `<div class="oi-kv"><span>${OI.esc(r.label || 'Alarm')} · ${OI.esc(formatAlarmTime(r.time || '00:00', use12))}</span><span>${OI.esc(formatDateTime(new Date(r.at)))}</span></div>`).join('');
  }
  function updateAlarmBadge(side, pausedGlobal) {
    const tab = OI.byId('tab-alarm');
    if (!tab) return;
    let badge = OI.byId('oi-alarm-badge');
    if (!badge) {
      badge = OI.el('span', 'ov-tab-badge');
      badge.id = 'oi-alarm-badge';
      badge.hidden = true;
      tab.append(badge);
    }
    const s = side || snapshotSide();
    const paused = pausedGlobal === undefined ? isPausedAt(s.pause, Date.now()) : pausedGlobal;
    const count = paused ? 0 : (state.alarms || []).filter((a) => a && a.enabled !== false).length;
    badge.textContent = count ? String(count) : '';
    badge.hidden = !count;
    badge.title = count ? `${count} active alarm${count === 1 ? '' : 's'}` : '';
  }
  /* ---------- missed alarms, ticks and startup ---------- */

  function detectMissed(fromMs, toMs) {
    const to = Number(toMs) || Date.now();
    const from = Math.max(Number(fromMs) || 0, to - 7 * DAY);
    if (!(to > from) || !Array.isArray(state.alarms) || !state.alarms.length) return 0;
    const side = snapshotSide();
    const found = [];
    state.alarms.forEach((alarm) => {
      missedBetween(alarm, side, from, to, 20).forEach((m) => {
        found.push({ alarmId: alarm.id, label: alarm.label || 'Alarm', ms: m.ms, slot: m.slot, time: m.time, day: dateKey(new Date(m.ms)) });
      });
    });
    found.sort((a, b) => a.ms - b.ms);
    if (!found.length) return 0;
    missed = found.slice(-10);
    renderNotices(side);
    OI.toast(`${missed.length} alarm${missed.length === 1 ? '' : 's'} missed while you were away.`, '');
    return missed.length;
  }
  function onTick() {
    try {
      const now = Date.now();
      const side = snapshotSide();
      if (side.pause && now >= side.pause.until) {
        OI.remove(KEY_PAUSE);
        OI.toast('Alarm pause ended.', '');
        renderAlarms();
      }
      clearStaleSkips(now);
      if (lastTickAt && now - lastTickAt > SLEEP_GAP_MS) detectMissed(lastTickAt, now);
      lastTickAt = now;
      if (now - lastSeenWrite > 10000) {
        OI.write(KEY_LAST_SEEN, now);
        lastSeenWrite = now;
      }
    } catch (err) {
      /* keep the timer alive */
    }
  }
  function processStartup() {
    const stored = Number(OI.read(KEY_LAST_SEEN, 0)) || 0;
    const now = Date.now();
    if (stored > 0 && now - stored > STARTUP_GAP_MS) detectMissed(stored, now);
    lastTickAt = now;
    lastSeenWrite = now;
    OI.write(KEY_LAST_SEEN, now);
  }
  function init() {
    if (!OI || window.__oiAlarmInited) return;
    window.__oiAlarmInited = true;
    installOverhaulOverrides();
    installNextAlarmMs();
    installRaiseAlert();
    installCheckAlarms();
    OI.wrap('renderAlarms', function () { enhanceAlarms(); });
    ensureUi();
    enhanceAlarms();
    processStartup();
    setInterval(onTick, 1000);
    window.addEventListener('pagehide', () => {
      try {
        OI.write(KEY_LAST_SEEN, Date.now());
      } catch (err) {
        /* ignore */
      }
    });
  }

  window.OverlayIdeasAlarm = {
    PRESETS: PRESETS.slice(),
    parseHHMM,
    minutesToHHMM,
    normHHMM,
    dateKey,
    parseDateKey,
    slotKey,
    formatAlarmTime,
    alarmDaysBase,
    parseDaysList,
    normalizeExtra,
    extraFor,
    isPausedAt,
    intervalTimes,
    alarmDayAllowed,
    alarmOccurrencesOnDay,
    alarmDueInfo,
    alarmDueSlot,
    nextOccurrence,
    missedBetween,
    nextAlarmText,
    alarmDaysTextWith,
    alarmMetaText,
    daySig,
    extraSig,
    findDuplicateAlarm,
    parseAlarmBatch,
    parseAlarmCsv,
    splitCsvLine,
    alarmExportJson,
    alarmShareText,
    buildReminderFromAlarm,
    ringFactor,
    alarmBadgeCount,
    pushRing,
    nextStreak,
  };
  if (typeof document !== 'undefined' && document.getElementById && OI && typeof OI.ready === 'function') OI.ready(init);
})();
