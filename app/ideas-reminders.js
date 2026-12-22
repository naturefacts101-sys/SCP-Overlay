'use strict';

/* 2.23 Good/Great ideas add-on: Reminders.
   ELECTRON NEEDS (optional):
   - overlay.saveIcs({ text, name }): native save dialog for .ics export (browser download is the fallback).
   - The separate popup alert card asks `OverlayIdeasReminders.snoozeMinutesFor(id)` through
     app/app-alerts.js, so the card, the in-app ring and the row Snooze button all use the
     reminder's custom snooze minutes. */

(function () {
  const OI = window.OverlayIdeasKit;
  const EXTRA_KEY = 'reminders';
  const GLOBAL_KEY = 'reminders_global';
  const HEADS_UP_KEY = 'reminders_headsup';
  const HEADS_UP_MS = 10 * 60000;
  const MISSED_GAP_MS = 120000;
  const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const WEEKDAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  const RULE_TYPES = ['everyDays', 'yearly', 'firstMonday', 'multiTime'];
  const API = {};
  const pad2 = (n) => String(Math.max(0, Math.floor(Number(n) || 0))).padStart(2, '0');
  const clampNum = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

  /* ================= Pure helpers ================= */

  API.parseTimes = function (value) {
    const parts = Array.isArray(value) ? value : String(value == null ? '' : value).split(/[,\s;]+/);
    const out = [];
    parts.forEach((part) => {
      const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(String(part || '').trim());
      if (!m) return;
      const t = `${pad2(m[1])}:${m[2]}`;
      if (!out.includes(t)) out.push(t);
    });
    return out.sort().slice(0, 6);
  };

  function validDateKey(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return d.getFullYear() === Number(m[1]) && d.getMonth() === Number(m[2]) - 1 && d.getDate() === Number(m[3]);
  }
  API.validDateKey = validDateKey;

  API.endOfDayMs = function (key) {
    if (!validDateKey(key)) return null;
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 23, 59, 59, 999).getTime();
  };

  API.hashtagsFromText = function (text) {
    const out = [];
    const src = String(text == null ? '' : text);
    const re = /(?:^|[^A-Za-z0-9_])#([A-Za-z0-9_-]{1,24})/g;
    let m = re.exec(src);
    while (m) {
      const tag = m[1].toLowerCase();
      if (!out.includes(tag)) out.push(tag);
      m = re.exec(src);
    }
    return out.slice(0, 8);
  };

  API.normalizeBaseRepeat = function (repeat) {
    if (!repeat || typeof repeat !== 'object' || Array.isArray(repeat)) return { type: 'none', weekdays: [], monthDays: [] };
    const types = ['none', 'daily', 'weekly', 'biweekly', 'monthly', 'custom'];
    return {
      type: types.includes(repeat.type) ? repeat.type : 'none',
      weekdays: Array.isArray(repeat.weekdays) ? repeat.weekdays.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6) : [],
      monthDays: Array.isArray(repeat.monthDays) ? repeat.monthDays.filter((d) => Number.isInteger(d) && d >= 1 && d <= 31) : [],
    };
  };

  API.normalizeExtra = function (raw) {
    const ex = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return ex;
    if (raw.pinned === true) ex.pinned = true;
    if (raw.quiet === true) ex.quiet = true;
    if (raw.showWhileAway === true) ex.showWhileAway = true;
    if (raw.headsUp === false) ex.headsUp = false;
    const sn = Math.round(Number(raw.snoozeMinutes));
    if (Number.isFinite(sn) && sn >= 1 && sn <= 120) ex.snoozeMinutes = sn;
    if (Array.isArray(raw.tags)) {
      const tags = [];
      raw.tags.forEach((t) => {
        if (typeof t !== 'string') return;
        const s = t.replace(/^#/, '').toLowerCase().slice(0, 24);
        if (s && !tags.includes(s)) tags.push(s);
      });
      if (tags.length) ex.tags = tags.slice(0, 8);
    }
    if (RULE_TYPES.includes(raw.repeatType)) {
      ex.repeatType = raw.repeatType;
      if (ex.repeatType === 'everyDays') {
        const n = Math.round(Number(raw.everyDays));
        ex.everyDays = Number.isFinite(n) ? clampNum(n, 1, 365) : 3;
      }
      if (ex.repeatType === 'multiTime') {
        const times = API.parseTimes(raw.times);
        ex.times = times.length ? times : ['09:00'];
      }
    }
    if (validDateKey(raw.until)) ex.until = raw.until;
    if (Array.isArray(raw.skip)) {
      const skip = [];
      raw.skip.forEach((v) => {
        if (typeof v === 'string' && Number.isFinite(Date.parse(v)) && !skip.includes(v)) skip.push(v);
      });
      if (skip.length) ex.skip = skip.slice(0, 30);
    }
    return ex;
  };

  API.hasSchedulingExtra = function (rawExtra) {
    const ex = API.normalizeExtra(rawExtra);
    return Boolean(ex.repeatType) || Boolean(ex.until) || Boolean(ex.skip && ex.skip.length);
  };

  API.isRepeating = function (reminder, rawExtra) {
    const ex = API.normalizeExtra(rawExtra);
    return Boolean((reminder && reminder.repeat && reminder.repeat.type !== 'none') || ex.repeatType);
  };

  API.localInput = function (date) {
    const d = date instanceof Date ? date : new Date(date);
    if (Number.isNaN(d.getTime())) return '';
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  };

  /* The 2.22 next-due rules (daily, weekly, biweekly, monthly, custom). */
  API.baseNextOccurrence = function (reminder, fromMs) {
    const base = reminder && reminder.due ? new Date(reminder.due) : null;
    if (!base || Number.isNaN(base.getTime())) return null;
    const repeat = API.normalizeBaseRepeat(reminder.repeat);
    if (repeat.type === 'none') return base;
    const from = Number.isFinite(Number(fromMs)) ? Number(fromMs) : Date.now();
    const baseDay = new Date(base.getFullYear(), base.getMonth(), base.getDate());
    const startDay = new Date(Math.max(from, base.getTime()));
    startDay.setHours(0, 0, 0, 0);
    const hours = base.getHours();
    const minutes = base.getMinutes();
    for (let i = 0; i < 400; i += 1) {
      const day = new Date(startDay);
      day.setDate(startDay.getDate() + i);
      const diffDays = Math.round((day - baseDay) / 86400000);
      if (diffDays < 0) continue;
      let match = false;
      if (repeat.type === 'daily') match = true;
      else if (repeat.type === 'weekly') match = day.getDay() === base.getDay();
      else if (repeat.type === 'biweekly') match = day.getDay() === base.getDay() && diffDays % 14 === 0;
      else if (repeat.type === 'monthly') {
        const lastDay = new Date(day.getFullYear(), day.getMonth() + 1, 0).getDate();
        match = day.getDate() === Math.min(base.getDate(), lastDay);
      } else if (repeat.type === 'custom') {
        const weekdayOk = repeat.weekdays.length > 0 && repeat.weekdays.includes(day.getDay());
        const monthOk = repeat.monthDays.length > 0 && repeat.monthDays.includes(day.getDate());
        match = weekdayOk || monthOk;
      }
      if (!match) continue;
      const candidate = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hours, minutes, 0, 0);
      if (candidate.getTime() > from && candidate.getTime() >= base.getTime()) return candidate;
    }
    return null;
  };

  /* Next date for the extra repeat rules (every N days, yearly, first Monday, several times a day). */
  API.enhancedNext = function (reminder, fromMs, rawExtra) {
    const ex = API.normalizeExtra(rawExtra);
    const base = reminder && reminder.due ? new Date(reminder.due) : null;
    if (!base || Number.isNaN(base.getTime()) || !ex.repeatType) return null;
    const from = Number.isFinite(Number(fromMs)) ? Number(fromMs) : Date.now();
    const baseMs = base.getTime();
    const h = base.getHours();
    const mi = base.getMinutes();
    if (ex.repeatType === 'yearly') {
      const startYear = Math.max(base.getFullYear(), new Date(Math.max(from + 1, baseMs)).getFullYear() - 1);
      for (let y = startYear; y <= startYear + 14; y += 1) {
        const last = new Date(y, base.getMonth() + 1, 0).getDate();
        const cand = new Date(y, base.getMonth(), Math.min(base.getDate(), last), h, mi, 0, 0);
        if (cand.getTime() >= baseMs && cand.getTime() > from) return cand;
      }
      return null;
    }
    if (ex.repeatType === 'everyDays') {
      const n = Math.max(1, Math.round(Number(ex.everyDays) || 1));
      let step = 0;
      if (from >= baseMs) step = Math.ceil((from - baseMs) / 86400000);
      let k = Math.max(0, Math.ceil(step / n) * n);
      for (let i = 0; i < 500; i += 1) {
        const cand = new Date(base.getFullYear(), base.getMonth(), base.getDate() + k, h, mi, 0, 0);
        if (cand.getTime() >= baseMs && cand.getTime() > from) return cand;
        k += n;
      }
      return null;
    }
    if (ex.repeatType === 'firstMonday') {
      const start = new Date(Math.max(from + 1, baseMs));
      const y0 = start.getFullYear();
      const m0 = start.getMonth();
      for (let i = 0; i < 240; i += 1) {
        const first = new Date(y0, m0 + i, 1);
        const day = 1 + ((8 - first.getDay()) % 7);
        const cand = new Date(y0, m0 + i, day, h, mi, 0, 0);
        if (cand.getTime() >= baseMs && cand.getTime() > from) return cand;
      }
      return null;
    }
    if (ex.repeatType === 'multiTime') {
      const list = ex.times && ex.times.length ? ex.times : [`${pad2(h)}:${pad2(mi)}`];
      const fromDay = new Date(Math.max(from, baseMs));
      fromDay.setHours(0, 0, 0, 0);
      const baseDay = new Date(base.getFullYear(), base.getMonth(), base.getDate());
      const diff0 = Math.max(0, Math.round((fromDay - baseDay) / 86400000));
      for (let i = 0; i < 800; i += 1) {
        const day = new Date(base.getFullYear(), base.getMonth(), base.getDate() + diff0 + i);
        for (let j = 0; j < list.length; j += 1) {
          const parts = list[j].split(':').map(Number);
          const cand = new Date(day.getFullYear(), day.getMonth(), day.getDate(), parts[0], parts[1], 0, 0);
          if (cand.getTime() >= baseMs && cand.getTime() > from) return cand;
        }
      }
      return null;
    }
    return null;
  };

  /* Next due date with the extra rules, end date and skipped occurrences applied. */
  API.computeNextWithRules = function (reminder, fromMs, rawExtra) {
    if (!reminder || typeof reminder !== 'object') return null;
    const ex = API.normalizeExtra(rawExtra);
    const from = Number.isFinite(Number(fromMs)) ? Number(fromMs) : Date.now();
    const untilMs = ex.until ? API.endOfDayMs(ex.until) : null;
    const skip = Array.isArray(ex.skip) ? ex.skip : [];
    let cursor = from;
    for (let i = 0; i < 25; i += 1) {
      const cand = ex.repeatType ? API.enhancedNext(reminder, cursor, ex) : API.baseNextOccurrence(reminder, cursor);
      if (!cand || Number.isNaN(cand.getTime())) return null;
      if (untilMs !== null && cand.getTime() > untilMs) return null;
      if (skip.includes(cand.toISOString())) {
        cursor = cand.getTime();
        continue;
      }
      return cand;
    }
    return null;
  };

  API.repeatLabel = function (repeat, rawExtra) {
    const ex = API.normalizeExtra(rawExtra);
    const rep = API.normalizeBaseRepeat(repeat);
    let text = '';
    if (ex.repeatType === 'everyDays') text = ex.everyDays === 1 ? 'Every day' : `Every ${ex.everyDays} days`;
    else if (ex.repeatType === 'yearly') text = 'Yearly';
    else if (ex.repeatType === 'firstMonday') text = 'First Monday each month';
    else if (ex.repeatType === 'multiTime') text = `Daily at ${ex.times.join(', ')}`;
    else if (rep.type === 'daily') text = 'Daily';
    else if (rep.type === 'weekly') text = 'Weekly';
    else if (rep.type === 'biweekly') text = 'Every 2 weeks';
    else if (rep.type === 'monthly') text = 'Monthly';
    else if (rep.type === 'custom') {
      const parts = [];
      if (rep.weekdays.length) parts.push(`Every ${rep.weekdays.slice().sort((a, b) => a - b).map((d) => WEEKDAYS[d]).join(' + ')}`);
      if (rep.monthDays.length) parts.push(`days ${rep.monthDays.slice().sort((a, b) => a - b).join(', ')} of each month`);
      text = parts.join(' · ') || 'Custom';
    }
    if (text && ex.until) text += ` · until ${ex.until}`;
    return text;
  };

  API.weekdayMap = function (repeat, rawExtra) {
    const ex = API.normalizeExtra(rawExtra);
    const rep = API.normalizeBaseRepeat(repeat);
    let on = null;
    let label = '';
    if (ex.repeatType === 'firstMonday') {
      on = [1];
      label = 'First Monday each month';
    } else if (rep.type === 'custom' && rep.weekdays.length) {
      on = rep.weekdays.slice();
      label = `Repeats on ${on.slice().sort((a, b) => a - b).map((d) => WEEKDAYS[d]).join(', ')}`;
    }
    if (!on) return null;
    return {
      label,
      days: WEEKDAY_LETTERS.map((letter, d) => ({ d, letter, full: WEEKDAYS[d], on: on.includes(d) })),
    };
  };

  /* ---------- Quick due times, snooze and duplicate checks ---------- */

  API.quickDue = function (kind, now) {
    const base = new Date(now === undefined ? Date.now() : now);
    if (Number.isNaN(base.getTime())) return null;
    const y = base.getFullYear();
    const mo = base.getMonth();
    const d = base.getDate();
    const soon = new Date(Math.ceil((base.getTime() + 2 * 3600000) / 300000) * 300000);
    if (kind === 'later') {
      const six = new Date(y, mo, d, 18, 0, 0, 0);
      return six.getTime() > base.getTime() + 60000 ? six : soon;
    }
    if (kind === 'tonight') {
      const nine = new Date(y, mo, d, 21, 0, 0, 0);
      return nine.getTime() > base.getTime() + 60000 ? nine : soon;
    }
    if (kind === 'tomorrow') return new Date(y, mo, d + 1, 9, 0, 0, 0);
    if (kind === 'monday') {
      const delta = (1 - base.getDay() + 7) % 7;
      let cand = new Date(y, mo, d + delta, 9, 0, 0, 0);
      if (cand.getTime() <= base.getTime()) cand = new Date(y, mo, d + delta + 7, 9, 0, 0, 0);
      return cand;
    }
    return null;
  };

  API.tomorrowAt = function (now, hour, minute) {
    const base = new Date(now === undefined ? Date.now() : now);
    return new Date(base.getFullYear(), base.getMonth(), base.getDate() + 1, Number(hour) || 0, Number(minute) || 0, 0, 0);
  };

  API.findDuplicate = function (reminders, text, dueIso) {
    const norm = (v) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().toLowerCase();
    const want = norm(text);
    if (!want) return null;
    const dueMs = dueIso ? Date.parse(dueIso) : NaN;
    const due = Number.isFinite(dueMs) ? new Date(dueMs).toISOString() : null;
    const list = Array.isArray(reminders) ? reminders : [];
    for (let i = 0; i < list.length; i += 1) {
      const r = list[i];
      if (!r || norm(r.text) !== want) continue;
      if (due === null) {
        if (!r.due) return r;
      } else if (r.due && Date.parse(r.due) === Date.parse(due)) {
        return r;
      }
    }
    return null;
  };

  API.headsupPlan = function (reminder, rawExtra, now, sentSlot) {
    const ex = API.normalizeExtra(rawExtra);
    if (!reminder || reminder.done || !reminder.nextDue) return null;
    if (ex.quiet || ex.headsUp === false) return null;
    const nowMs = now === undefined ? Date.now() : Number(now);
    const dueMs = Date.parse(reminder.nextDue);
    if (!Number.isFinite(dueMs)) return null;
    const left = dueMs - nowMs;
    if (left <= 0 || left > HEADS_UP_MS) return null;
    const slot = reminder.nextDue;
    if (sentSlot && sentSlot === slot) return null;
    return { slot, minutes: Math.max(1, Math.ceil(left / 60000)), dueMs };
  };

  API.dueReminders = function (reminders, extrasById, now, context) {
    const nowMs = Number(now);
    const ctx = context || {};
    const out = [];
    (Array.isArray(reminders) ? reminders : []).forEach((r) => {
      if (!r || r.done || r.notified || !r.nextDue) return;
      const dueMs = Date.parse(r.nextDue);
      if (!Number.isFinite(dueMs) || dueMs > nowMs) return;
      const ex = API.normalizeExtra(extrasById && extrasById[r.id]);
      if (r.delivery === 'return' && !ex.showWhileAway && (ctx.away === true || ctx.idleChecked === false)) return;
      out.push(r);
    });
    return out;
  };

  API.shouldSummarizeMissed = function (count, opts) {
    const o = opts || {};
    return Number(count) >= 2 && (o.first === true || Number(o.gapMs || 0) > MISSED_GAP_MS);
  };

  API.remindersOnDay = function (reminders, dayKey, extrasById) {
    const wanted = String(dayKey || '');
    const out = [];
    (Array.isArray(reminders) ? reminders : []).forEach((r) => {
      if (!r || r.done || !r.nextDue) return;
      const d = new Date(r.nextDue);
      if (Number.isNaN(d.getTime())) return;
      if (OI.dayKey(d) !== wanted) return;
      out.push(r);
    });
    return out.sort((a, b) => Date.parse(a.nextDue) - Date.parse(b.nextDue));
  };

  API.digestDue = function (globalObj, now) {
    const g = globalObj || {};
    if (g.digestEnabled !== true) return false;
    const nowMs = now === undefined ? Date.now() : Number(now);
    if (g.digestLast === OI.dayKey(nowMs)) return false;
    const rawHour = Number(g.digestHour);
    const hour = Number.isFinite(rawHour) ? clampNum(Math.floor(rawHour), 0, 23) : 9;
    return new Date(nowMs).getHours() >= hour;
  };

  /* ---------- New reminder builder ---------- */

  API.buildReminder = function (raw, rawExtra, now, Shared) {
    const S = Shared || (typeof window !== 'undefined' ? window.OverlayShared : null);
    if (!S || !raw) return null;
    const ex = API.normalizeExtra(rawExtra);
    let repeat = S.normalizeRepeat(raw.repeat || { type: 'none' });
    if (ex.repeatType) repeat = S.normalizeRepeat({ type: 'daily', weekdays: [], monthDays: [] });
    const reminder = S.normalizeReminder({
      id: raw.id || (typeof S.uid === 'function' ? S.uid() : `r-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`),
      text: raw.text,
      due: raw.due || null,
      repeat,
      delivery: raw.delivery === 'return' ? 'return' : 'time',
      done: false,
      notified: false,
      nextDue: null,
      urgency: raw.urgency || '',
      sound: raw.sound || '',
    });
    if (!reminder) return null;
    const repeats = API.isRepeating(reminder, ex);
    if (reminder.due && repeats) {
      const first = API.computeNextWithRules(reminder, now === undefined ? Date.now() : now, ex);
      reminder.nextDue = first ? first.toISOString() : null;
      reminder.notified = !first;
    } else {
      reminder.nextDue = reminder.due;
    }
    return reminder;
  };

  /* ---------- Templates ---------- */

  API.TEMPLATES = [
    { id: 'rent', label: 'Pay rent on the 1st' },
    { id: 'plants', label: 'Water plants every 3 days' },
    { id: 'medicine', label: 'Take medicine daily at 08:00' },
    { id: 'bins', label: 'Take out bins every Tuesday 19:00' },
  ];

  API.templatePlan = function (id, now) {
    const base = new Date(now === undefined ? Date.now() : now);
    if (Number.isNaN(base.getTime())) return null;
    const y = base.getFullYear();
    const mo = base.getMonth();
    const d = base.getDate();
    const make = (text, cand, selectRepeat, extra) => ({
      text,
      due: cand.toISOString(),
      dueLocal: API.localInput(cand),
      selectRepeat,
      extra: extra || {},
    });
    if (id === 'rent') {
      let cand = new Date(y, mo, 1, 9, 0, 0, 0);
      if (cand.getTime() <= base.getTime()) cand = new Date(y, mo + 1, 1, 9, 0, 0, 0);
      return make('Pay rent', cand, 'monthly', {});
    }
    if (id === 'plants') {
      let cand = new Date(y, mo, d, 9, 0, 0, 0);
      if (cand.getTime() <= base.getTime()) cand = new Date(y, mo, d + 1, 9, 0, 0, 0);
      return make('Water plants', cand, 'daily', { repeatType: 'everyDays', everyDays: 3 });
    }
    if (id === 'medicine') {
      let cand = new Date(y, mo, d, 8, 0, 0, 0);
      if (cand.getTime() <= base.getTime()) cand = new Date(y, mo, d + 1, 8, 0, 0, 0);
      return make('Take medicine', cand, 'daily', {});
    }
    if (id === 'bins') {
      const delta = (2 - base.getDay() + 7) % 7;
      let cand = new Date(y, mo, d + delta, 19, 0, 0, 0);
      if (cand.getTime() <= base.getTime()) cand = new Date(y, mo, d + delta + 7, 19, 0, 0, 0);
      return make('Take out bins', cand, 'weekly', {});
    }
    return null;
  };

  /* ---------- Command palette capture: "remind: pay rent tomorrow 9am" ---------- */

  API.parseRemindCapture = function (text, now, parseDate) {
    const m = /^remind:\s*(.*)$/i.exec(String(text == null ? '' : text).trim());
    if (!m) return null;
    const body = m[1].replace(/\s+/g, ' ').trim();
    if (!body) return { kind: 'remind', text: '', error: 'Type the reminder after "remind:".' };
    let task = body;
    let due = null;
    const parse = typeof parseDate === 'function' ? parseDate : null;
    if (parse) {
      const at = body.lastIndexOf('@');
      if (at > 0) {
        const cand = parse(body.slice(at + 1).trim(), now);
        if (cand && !Number.isNaN(cand.getTime())) {
          due = cand;
          task = body.slice(0, at).trim();
        }
      }
      if (!due) {
        const words = body.split(' ');
        for (let k = Math.min(4, words.length - 1); k >= 1; k -= 1) {
          const tail = words.slice(-k).join(' ');
          const cand = parse(tail, now);
          if (cand && !Number.isNaN(cand.getTime())) {
            due = cand;
            task = words.slice(0, -k).join(' ').trim();
            break;
          }
        }
      }
    }
    task = task.replace(/\s+/g, ' ').trim().slice(0, 120);
    if (!task) return { kind: 'remind', text: '', error: 'Type what to remember after "remind:".' };
    return { kind: 'remind', text: task, due: due ? due.toISOString() : null };
  };

  API.paletteReminderMatches = function (reminders, query, extrasById) {
    const q = String(query == null ? '' : query).trim().toLowerCase();
    if (!q || /^remind:/i.test(q)) return [];
    const words = q.split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    const out = [];
    (Array.isArray(reminders) ? reminders : []).forEach((r) => {
      if (!r || r.done) return;
      const ex = API.normalizeExtra(extrasById && extrasById[r.id]);
      const hay = `${r.text || ''} ${API.repeatLabel(r.repeat, ex)} ${(r.tags || []).join(' ')}` .toLowerCase();
      if (!words.every((w) => hay.includes(w))) return;
      out.push({ id: r.id, text: r.text, label: r.text, due: r.nextDue || r.due || null });
    });
    return out.sort((a, b) => Date.parse(a.due || 0) - Date.parse(b.due || 0)).slice(0, 8);
  };

  /* ---------- Reminder to note ---------- */

  API.reminderNote = function (reminder, rawExtra) {
    const ex = API.normalizeExtra(rawExtra);
    const lines = [];
    const due = reminder && (reminder.nextDue || reminder.due);
    if (due) {
      const d = new Date(due);
      if (!Number.isNaN(d.getTime())) {
        lines.push(`Due: ${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`);
      }
    }
    const rep = API.repeatLabel(reminder && reminder.repeat, ex);
    if (rep) lines.push(`Repeat: ${rep}`);
    const tags = API.hashtagsFromText(reminder && reminder.text);
    if (tags.length) lines.push(`Tags: ${tags.map((t) => `#${t}`).join(' ')}`);
    return { title: String((reminder && reminder.text) || 'Reminder').slice(0, 80), body: lines.join('\n') };
  };

  /* ---------- .ics export and import ---------- */

  API.icsFor = function (reminders, extrasById, now) {
    const nowMs = now === undefined ? Date.now() : now instanceof Date ? now.getTime() : Number(now);
    const CRLF = '\r\n';
    const icsDate = (ms) => {
      const d = new Date(ms);
      return `${d.getUTCFullYear()}${pad2(d.getUTCMonth() + 1)}${pad2(d.getUTCDate())}T${pad2(d.getUTCHours())}${pad2(d.getUTCMinutes())}${pad2(d.getUTCSeconds())}Z`;
    };
    const esc = (v) => String(v == null ? '' : v).replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
    const fold = (line) => {
      if (line.length <= 74) return line;
      const parts = [];
      let s = line;
      while (s.length > 74) {
        parts.push(s.slice(0, 74));
        s = ' ' + s.slice(74);
      }
      parts.push(s);
      return parts.join(CRLF);
    };
    const list = (Array.isArray(reminders) ? reminders.slice() : []).filter((r) => r && !r.done && (Number.isFinite(Date.parse(r.due || '')) || Number.isFinite(Date.parse(r.nextDue || ''))));
    list.sort((a, b) => Date.parse(a.nextDue || a.due || 0) - Date.parse(b.nextDue || b.due || 0));
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Overlay//Reminders 2.23//EN', 'CALSCALE:GREGORIAN'];
    const pushEvent = (r, startMs, uidSuffix, rrule, archive) => {
      lines.push('BEGIN:VEVENT');
      lines.push(`UID:${esc(String(r.id || 'reminder'))}${uidSuffix}@overlay.local`);
      lines.push(`DTSTAMP:${icsDate(nowMs)}`);
      lines.push(`DTSTART:${icsDate(startMs)}`);
      lines.push(`SUMMARY:${esc(r.text || 'Reminder')}`);
      if (rrule) lines.push(`RRULE:${rrule}`);
      if (archive && archive.length) lines.push(`EXDATE:${archive.join(',')}`);
      lines.push('END:VEVENT');
    };
    list.forEach((r) => {
      const ex = API.normalizeExtra(extrasById && extrasById[r.id]);
      const dueMs = Date.parse(r.due || '');
      const anchorMs = Number.isFinite(dueMs) ? dueMs : Date.parse(r.nextDue || '');
      const repeats = API.isRepeating(r, ex);
      const nextMs = Date.parse(r.nextDue || '');
      const startMs = repeats ? anchorMs : Number.isFinite(nextMs) ? nextMs : anchorMs;
      const base = new Date(startMs);
      let rrule = '';
      if (ex.repeatType === 'everyDays') rrule = `FREQ=DAILY;INTERVAL=${ex.everyDays || 1}`;
      else if (ex.repeatType === 'yearly') rrule = 'FREQ=YEARLY';
      else if (ex.repeatType === 'firstMonday') rrule = 'FREQ=MONTHLY;BYDAY=1MO';
      else if (ex.repeatType === 'multiTime') rrule = '';
      else if (r.repeat && r.repeat.type === 'daily') rrule = 'FREQ=DAILY';
      else if (r.repeat && r.repeat.type === 'weekly') rrule = 'FREQ=WEEKLY';
      else if (r.repeat && r.repeat.type === 'biweekly') rrule = 'FREQ=WEEKLY;INTERVAL=2';
      else if (r.repeat && r.repeat.type === 'monthly') rrule = 'FREQ=MONTHLY';
      else if (r.repeat && r.repeat.type === 'custom') {
        if (r.repeat.weekdays && r.repeat.weekdays.length) {
          const codes = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
          rrule = `FREQ=WEEKLY;BYDAY=${r.repeat.weekdays.slice().sort((a, b) => a - b).map((d) => codes[d]).join(',')}`;
        } else if (r.repeat.monthDays && r.repeat.monthDays.length) {
          rrule = `FREQ=MONTHLY;BYMONTHDAY=${r.repeat.monthDays.slice().sort((a, b) => a - b).join(',')}`;
        }
      }
      const untilSuffix = ex.until ? `;UNTIL=${ex.until.replace(/-/g, '')}T235959Z` : '';
      if (rrule) rrule += untilSuffix;
      const archive = (ex.skip || []).filter((v) => Number.isFinite(Date.parse(v))).map((v) => icsDate(Date.parse(v)));
      if (ex.repeatType === 'multiTime') {
        const rule = 'FREQ=DAILY' + untilSuffix;
        (ex.times || []).forEach((t, idx) => {
          const parts = t.split(':').map(Number);
          const d = new Date(base.getFullYear(), base.getMonth(), base.getDate(), parts[0], parts[1], 0, 0);
          pushEvent(r, d.getTime(), `-t${idx}`, rule, archive);
        });
      } else {
        pushEvent(r, startMs, '', rrule, archive);
      }
    });
    lines.push('END:VCALENDAR');
    return lines.map((line) => fold(line)).join(CRLF) + CRLF;
  };

  function parseIcsDateValue(raw) {
    const s = String(raw == null ? '' : raw).trim();
    let m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?$/i.exec(s);
    if (m) {
      const y = Number(m[1]);
      const mo = Number(m[2]);
      const d = Number(m[3]);
      const h = Number(m[4]);
      const mi = Number(m[5]);
      const se = m[6] ? Number(m[6]) : 0;
      if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || mi > 59 || se > 59) return null;
      const dt = m[7] ? new Date(Date.UTC(y, mo - 1, d, h, mi, se)) : new Date(y, mo - 1, d, h, mi, se);
      const same = m[7]
        ? dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d
        : dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d;
      return same ? dt : null;
    }
    m = /^(\d{4})(\d{2})(\d{2})$/i.exec(s);
    if (m) {
      const y = Number(m[1]);
      const mo = Number(m[2]);
      const d = Number(m[3]);
      if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
      const dt = new Date(y, mo - 1, d, 9, 0, 0, 0);
      return dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d ? dt : null;
    }
    return null;
  }
  API.parseIcsDateValue = parseIcsDateValue;

  API.parseIcs = function (text) {
    const src = String(text == null ? '' : text).replace(/\r\n/g, '\n').replace(/\r/g, '\n').replace(/\n[ \t]/g, '');
    const events = [];
    let cur = null;
    const unesc = (v) => String(v == null ? '' : v).replace(/\\n/gi, '\n').replace(/\\,/g, ',').replace(/\\;/g, ';').replace(/\\\\/g, '\\');
    src.split('\n').forEach((rawLine) => {
      const line = rawLine.trim();
      if (!line) return;
      const m = /^([A-Za-z0-9-]+)((?:;[^:]*)?):(.*)$/.exec(line);
      if (!m) return;
      const name = m[1].toUpperCase();
      const value = m[3] || '';
      if (name === 'BEGIN' && value.trim().toUpperCase() === 'VEVENT') {
        cur = { summary: '', dtstart: null, badDate: false, rrule: '', exdates: [] };
        return;
      }
      if (name === 'END' && value.trim().toUpperCase() === 'VEVENT') {
        if (cur) events.push(cur);
        cur = null;
        return;
      }
      if (!cur) return;
      if (name === 'SUMMARY') cur.summary = value;
      else if (name === 'DTSTART') {
        const parsed = parseIcsDateValue(value);
        if (parsed) cur.dtstart = parsed;
        else cur.badDate = true;
      } else if (name === 'RRULE') cur.rrule = value;
      else if (name === 'EXDATE') {
        value.split(',').forEach((part) => {
          const parsed = parseIcsDateValue(part);
          if (parsed) cur.exdates.push(parsed);
        });
      }
    });
    const rows = [];
    let skipped = 0;
    events.slice(0, 300).forEach((ev) => {
      const title = unesc(ev.summary).replace(/\s+/g, ' ').trim().slice(0, 120);
      if (!title || !ev.dtstart || ev.badDate) {
        skipped += 1;
        return;
      }
      const start = ev.dtstart;
      const repeat = { type: 'none', weekdays: [], monthDays: [] };
      const extra = {};
      if (ev.rrule) {
        const rr = {};
        ev.rrule.split(';').forEach((pair) => {
          const i = pair.indexOf('=');
          if (i > 0) rr[pair.slice(0, i).trim().toUpperCase()] = pair.slice(i + 1).trim();
        });
        const freq = String(rr.FREQ || '').toUpperCase();
        const interval = Math.max(1, Math.floor(Number(rr.INTERVAL) || 1));
        const byday = String(rr.BYDAY || '').split(',').map((s) => s.trim().toUpperCase()).filter(Boolean);
        const bymonthday = String(rr.BYMONTHDAY || '').split(',').map((s) => Number(s.trim())).filter((n) => Number.isInteger(n) && n >= 1 && n <= 31);
        if (freq === 'YEARLY') {
          repeat.type = 'daily';
          extra.repeatType = 'yearly';
        } else if (freq === 'DAILY') {
          repeat.type = 'daily';
          if (interval > 1) {
            extra.repeatType = 'everyDays';
            extra.everyDays = Math.min(365, interval);
          }
        } else if (freq === 'WEEKLY') {
          const codes = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };
          const days = byday.map((d) => codes[d.replace(/^[+-]?\d+/, '')]).filter((n) => n !== undefined);
          const uniq = days.filter((v, i, a) => a.indexOf(v) === i);
          if (uniq.length > 1) {
            repeat.type = 'custom';
            repeat.weekdays = uniq;
          } else if (uniq.length === 1) {
            if (uniq[0] === start.getDay()) repeat.type = interval === 2 ? 'biweekly' : 'weekly';
            else {
              repeat.type = 'custom';
              repeat.weekdays = uniq;
            }
          } else {
            repeat.type = interval === 2 ? 'biweekly' : 'weekly';
          }
        } else if (freq === 'MONTHLY') {
          const nth = byday.find((d) => /^[+-]?\d/.test(d));
          if (nth && /^(\+?1)MO$/.test(nth)) {
            repeat.type = 'daily';
            extra.repeatType = 'firstMonday';
          } else if (bymonthday.length) {
            repeat.type = 'custom';
            repeat.monthDays = bymonthday.filter((v, i, a) => a.indexOf(v) === i);
          } else {
            repeat.type = 'monthly';
          }
        }
        if (rr.UNTIL) {
          const until = parseIcsDateValue(rr.UNTIL);
          if (until) extra.until = OI.dayKey(until);
        }
      }
      if (ev.exdates.length) {
        const skip = [];
        ev.exdates.forEach((d) => {
          const iso = d.toISOString();
          if (!skip.includes(iso)) skip.push(iso);
        });
        if (skip.length) extra.skip = skip.slice(0, 30);
      }
      rows.push({ text: title, due: start.toISOString(), repeat, extra });
    });
    return { rows, skipped };
  };

  /* Custom snooze minutes for a reminder (1-120), or 5 when it is not set. */
  API.snoozeMinutesFor = function (id) {
    const ex = getExtra(id);
    const n = Math.round(Number(ex.snoozeMinutes));
    return Number.isFinite(n) && n >= 1 && n <= 120 ? n : 5;
  };

  window.OverlayIdeasReminders = API;

  /* ================= Browser add-on ================= */

  if (typeof document === 'undefined' || typeof document.getElementById !== 'function' || !OI) return;

  let origRaise = null;
  let origOpenAlert = null;
  let bypassQuiet = false;
  let suppressIds = null;
  let lastCheckAt = 0;
  let firstCheckDone = false;
  let missedItems = [];
  let pendingForm = null;
  let openEditorId = null;
  let focusEditorId = null;
  let highlightId = null;
  let highlightTimer = null;

  /* ---------- Side-table storage ---------- */

  function readExtras() {
    const raw = OI.read(EXTRA_KEY, {});
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  }
  function writeExtras(map) {
    OI.write(EXTRA_KEY, map);
  }
  function getExtra(id) {
    return API.normalizeExtra(readExtras()[id]);
  }
  function setExtra(id, rawEx) {
    const map = readExtras();
    const ex = API.normalizeExtra(rawEx);
    if (Object.keys(ex).length) map[id] = ex;
    else delete map[id];
    writeExtras(map);
    return ex;
  }
  function allExtras() {
    const raw = readExtras();
    const out = {};
    Object.keys(raw).forEach((id) => {
      out[id] = API.normalizeExtra(raw[id]);
    });
    return out;
  }
  function getGlobal() {
    const raw = OI.read(GLOBAL_KEY, {});
    const g = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const hour = Number(g.digestHour);
    return {
      pauseUntil: typeof g.pauseUntil === 'string' && Number.isFinite(Date.parse(g.pauseUntil)) ? g.pauseUntil : null,
      headsUp: g.headsUp !== false,
      digestEnabled: g.digestEnabled === true,
      digestHour: Number.isFinite(hour) ? clampNum(Math.floor(hour), 0, 23) : 9,
      digestLast: typeof g.digestLast === 'string' ? g.digestLast : '',
      digestDay: typeof g.digestDay === 'string' ? g.digestDay : '',
      quietDue: Array.isArray(g.quietDue)
        ? g.quietDue.filter((q) => q && typeof q.id === 'string' && typeof q.text === 'string').map((q) => ({ id: q.id, text: q.text.slice(0, 120), at: typeof q.at === 'string' ? q.at : '' })).slice(-20)
        : [],
    };
  }
  function writeGlobal(patch) {
    const next = Object.assign(getGlobal(), patch || {});
    OI.write(GLOBAL_KEY, next);
    return next;
  }
  function newId() {
    try {
      if (window.OverlayShared && typeof window.OverlayShared.uid === 'function') return window.OverlayShared.uid();
    } catch (err) {
      /* fall through */
    }
    return OI.uid('r');
  }
  function normalizeRepeatSafe(raw) {
    try {
      if (window.OverlayShared && typeof window.OverlayShared.normalizeRepeat === 'function') return window.OverlayShared.normalizeRepeat(raw);
    } catch (err) {
      /* fall through */
    }
    return API.normalizeBaseRepeat(raw);
  }
  function maxReminders() {
    return typeof MAX_REMINDERS !== 'undefined' ? MAX_REMINDERS : 200;
  }
  function reminderById(id) {
    return (Array.isArray(state.reminders) ? state.reminders : []).find((r) => r && r.id === id) || null;
  }

  /* ---------- Form extras: quick due chips, templates, more repeat rules ---------- */

  function buildFormUi() {
    const form = OI.byId('reminderForm');
    if (!form) return;
    if (!OI.byId('oi-reminders-quick')) {
      const dueWords = form.querySelector('.due-words');
      const quick = OI.el('div', 'oi-row oi-reminders-quick');
      quick.id = 'oi-reminders-quick';
      quick.setAttribute('role', 'group');
      quick.setAttribute('aria-label', 'Quick due times');
      quick.append(OI.el('span', 'oi-note', 'Quick due:'));
      [['later', 'Later today'], ['tonight', 'Tonight'], ['tomorrow', 'Tomorrow 9:00'], ['monday', 'Mon 9:00']].forEach(([kind, text]) => {
        const btn = OI.el('button', 'oi-chip', text);
        btn.type = 'button';
        btn.dataset.oiQuick = kind;
        btn.addEventListener('click', () => applyQuickDue(kind, btn));
        quick.append(btn);
      });
      if (dueWords && dueWords.parentNode) dueWords.parentNode.insertBefore(quick, dueWords.nextSibling);
      else form.prepend(quick);
    }
    if (!OI.byId('oi-reminders-more')) {
      const more = OI.html(`<div class="oi-reminders-more" id="oi-reminders-more">
        <div class="oi-row">
          <label class="oi-reminders-field"><span class="mini-label">Template</span>
            <select id="oi-reminders-template" class="oi-select" aria-label="Reminder template">
              <option value="">Pick a template…</option>
              <option value="rent">Pay rent on the 1st</option>
              <option value="plants">Water plants every 3 days</option>
              <option value="medicine">Take medicine daily at 08:00</option>
              <option value="bins">Take out bins every Tuesday 19:00</option>
            </select>
          </label>
          <label class="oi-reminders-field"><span class="mini-label">More repeat rules</span>
            <select id="oi-reminders-rule" class="oi-select" aria-label="Extra repeat rule">
              <option value="none">None</option>
              <option value="everyDays">Every N days</option>
              <option value="yearly">Yearly (birthdays and more)</option>
              <option value="firstMonday">First Monday of each month</option>
              <option value="multiTime">Several times a day</option>
            </select>
          </label>
        </div>
        <div class="oi-row">
          <label class="oi-reminders-field" id="oi-reminders-every-row" hidden><span class="mini-label">Every</span>
            <input id="oi-reminders-everydays" class="oi-input oi-input-num" type="number" min="1" max="365" step="1" value="3" aria-label="Days between repeats">
            <span class="oi-note">days</span>
          </label>
          <label class="oi-reminders-field" id="oi-reminders-times-row" hidden><span class="mini-label">Times</span>
            <input id="oi-reminders-times" class="oi-input" type="text" maxlength="60" placeholder="09:00, 21:00" aria-label="Times each day">
          </label>
          <label class="oi-reminders-field"><span class="mini-label">Repeat ends (optional)</span>
            <input id="oi-reminders-until" class="oi-input" type="date" aria-label="Repeat end date">
          </label>
        </div>
        <div class="oi-row oi-reminders-checks">
          <label><input id="oi-reminders-quiet" type="checkbox"> Quiet (badge only, no sound)</label>
          <label><input id="oi-reminders-away" type="checkbox"> Show even while away</label>
        </div>
      </div>`);
      const row2 = form.querySelector('.row2');
      const err = OI.byId('reminderError');
      if (row2 && row2.parentNode) row2.parentNode.insertBefore(more, row2.nextSibling);
      else if (err && err.parentNode) err.parentNode.insertBefore(more, err);
      else form.append(more);
      const tpl = OI.byId('oi-reminders-template');
      if (tpl) tpl.addEventListener('change', () => applyTemplate(tpl.value));
      const rule = OI.byId('oi-reminders-rule');
      if (rule) rule.addEventListener('change', updateMoreVisibility);
      updateMoreVisibility();
    }
    if (!OI.byId('oi-reminders-dup')) {
      const dup = OI.el('p', 'field-error oi-reminders-dup');
      dup.id = 'oi-reminders-dup';
      dup.hidden = true;
      dup.setAttribute('role', 'alert');
      const span = OI.el('span', '');
      span.id = 'oi-reminders-dup-text';
      const anyway = OI.el('button', 'oi-btn', 'Add anyway');
      anyway.type = 'button';
      anyway.id = 'oi-reminders-dup-anyway';
      anyway.addEventListener('click', () => {
        const formEl = OI.byId('reminderForm');
        if (!formEl) return;
        formEl.dataset.oiBypass = '1';
        dup.hidden = true;
        if (typeof formEl.requestSubmit === 'function') formEl.requestSubmit();
        else formEl.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      });
      dup.append(span, ' ', anyway);
      const err = OI.byId('reminderError');
      const submit = form.querySelector('button[type="submit"]');
      if (err && err.parentNode) err.parentNode.insertBefore(dup, err.nextSibling);
      else if (submit) form.insertBefore(dup, submit);
      else form.append(dup);
    }
    if (!form.dataset.oiWired) {
      form.dataset.oiWired = '1';
      const clearQuick = () => {
        form.querySelectorAll('[data-oi-quick]').forEach((c) => c.classList.remove('on'));
        const d = OI.byId('oi-reminders-dup');
        if (d) d.hidden = true;
      };
      ['reminderText', 'reminderDue', 'reminderDueText'].forEach((id) => {
        const input = OI.byId(id);
        if (input) input.addEventListener('input', clearQuick);
      });
      const rep = OI.byId('reminderRepeat');
      if (rep) rep.addEventListener('change', () => { clearQuick(); updateMoreVisibility(); });
    }
  }

  function updateMoreVisibility() {
    const rule = OI.byId('oi-reminders-rule');
    const val = rule ? rule.value : 'none';
    const everyRow = OI.byId('oi-reminders-every-row');
    const timesRow = OI.byId('oi-reminders-times-row');
    if (everyRow) everyRow.hidden = val !== 'everyDays';
    if (timesRow) timesRow.hidden = val !== 'multiTime';
  }

  function applyQuickDue(kind, btn) {
    const form = OI.byId('reminderForm');
    const input = OI.byId('reminderDue');
    if (!input) return;
    const date = API.quickDue(kind, new Date());
    if (!date) return;
    input.value = API.localInput(date);
    const words = OI.byId('reminderDueText');
    if (words) words.value = '';
    const hint = OI.byId('reminderDueHint');
    if (hint) {
      hint.hidden = false;
      hint.textContent = `Due ${dueLabel(date)}.`;
    }
    if (form) {
      form.querySelectorAll('[data-oi-quick]').forEach((c) => c.classList.toggle('on', c === btn));
      const dup = OI.byId('oi-reminders-dup');
      if (dup) dup.hidden = true;
    }
  }

  function applyTemplate(value) {
    if (!value) return;
    const plan = API.templatePlan(value, new Date());
    if (!plan) return;
    const setVal = (id, v) => {
      const el = OI.byId(id);
      if (el) el.value = v;
    };
    setVal('reminderText', plan.text);
    setVal('reminderDue', plan.dueLocal);
    setVal('reminderDueText', '');
    const hint = OI.byId('reminderDueHint');
    if (hint) {
      hint.hidden = false;
      hint.textContent = `Due ${dueLabel(new Date(plan.due))}.`;
    }
    setVal('reminderRepeat', plan.selectRepeat);
    const custom = OI.byId('customRepeat');
    if (custom) custom.hidden = true;
    setVal('oi-reminders-rule', plan.extra && plan.extra.repeatType ? plan.extra.repeatType : 'none');
    if (plan.extra && plan.extra.repeatType === 'everyDays') setVal('oi-reminders-everydays', String(plan.extra.everyDays || 3));
    setVal('oi-reminders-until', '');
    setVal('oi-reminders-template', '');
    updateMoreVisibility();
    const dup = OI.byId('oi-reminders-dup');
    if (dup) dup.hidden = true;
  }

  function readFormExtra() {
    const rule = OI.byId('oi-reminders-rule') ? OI.byId('oi-reminders-rule').value : 'none';
    const base = OI.byId('reminderRepeat') ? OI.byId('reminderRepeat').value : 'none';
    const ex = {};
    if (rule === 'everyDays') {
      ex.repeatType = 'everyDays';
      const n = Math.round(Number(OI.byId('oi-reminders-everydays') && OI.byId('oi-reminders-everydays').value));
      ex.everyDays = Number.isFinite(n) ? clampNum(n, 1, 365) : 3;
    } else if (rule === 'yearly') ex.repeatType = 'yearly';
    else if (rule === 'firstMonday') ex.repeatType = 'firstMonday';
    else if (rule === 'multiTime') {
      const times = API.parseTimes(OI.byId('oi-reminders-times') ? OI.byId('oi-reminders-times').value : '');
      if (times.length) {
        ex.repeatType = 'multiTime';
        ex.times = times;
      }
    }
    const until = OI.byId('oi-reminders-until') ? OI.byId('oi-reminders-until').value : '';
    if (validDateKey(until) && (rule !== 'none' || base !== 'none')) ex.until = until;
    if (OI.byId('oi-reminders-quiet') && OI.byId('oi-reminders-quiet').checked) ex.quiet = true;
    if (OI.byId('oi-reminders-away') && OI.byId('oi-reminders-away').checked) ex.showWhileAway = true;
    return ex;
  }

  function resetFormExtra() {
    const setVal = (id, v) => {
      const el = OI.byId(id);
      if (el) el.value = v;
    };
    setVal('oi-reminders-rule', 'none');
    setVal('oi-reminders-everydays', '3');
    setVal('oi-reminders-times', '');
    setVal('oi-reminders-until', '');
    setVal('oi-reminders-template', '');
    const quiet = OI.byId('oi-reminders-quiet');
    if (quiet) quiet.checked = false;
    const awayBox = OI.byId('oi-reminders-away');
    if (awayBox) awayBox.checked = false;
    const dup = OI.byId('oi-reminders-dup');
    if (dup) dup.hidden = true;
    updateMoreVisibility();
  }

  function preparePending() {
    const extra = readFormExtra();
    const beforeIds = new Set((state.reminders || []).map((r) => r.id));
    const pending = { beforeIds, extra };
    pendingForm = pending;
    setTimeout(() => {
      if (pendingForm === pending) pendingForm = null;
    }, 80);
    /* The app's repeat select only knows its own types. Extra rules use daily as the base. */
    if (extra.repeatType) {
      const rep = OI.byId('reminderRepeat');
      if (rep) rep.value = 'daily';
      const custom = OI.byId('customRepeat');
      if (custom) custom.hidden = true;
    }
  }

  function applyPendingForm() {
    if (!pendingForm) return;
    const p = pendingForm;
    pendingForm = null;
    const added = (state.reminders || []).filter((r) => !p.beforeIds.has(r.id));
    if (!added.length) return;
    const map = readExtras();
    const now = Date.now();
    added.forEach((r) => {
      const ex = API.normalizeExtra(p.extra);
      const tags = API.hashtagsFromText(r.text);
      if (tags.length) ex.tags = tags;
      if (Object.keys(ex).length) map[r.id] = ex;
      if (r.due) {
        if (API.isRepeating(r, ex)) {
          const next = API.computeNextWithRules(r, now, ex);
          r.nextDue = next ? next.toISOString() : null;
          r.notified = !next;
        } else {
          r.nextDue = r.due;
          r.notified = false;
        }
      }
    });
    writeExtras(map);
    save();
    resetFormExtra();
  }

  function showDupWarning(text) {
    const dup = OI.byId('oi-reminders-dup');
    const span = OI.byId('oi-reminders-dup-text');
    if (!dup || !span) return;
    span.textContent = text + ' ';
    dup.hidden = false;
    if (dup.scrollIntoView) dup.scrollIntoView({ block: 'nearest' });
  }

  function onFormSubmitCapture(event) {
    const form = event.target;
    if (!form || form.id !== 'reminderForm') return;
    const textInput = OI.byId('reminderText');
    const text = textInput ? textInput.value.replace(/\s+/g, ' ').trim() : '';
    if (!text) return;
    if (form.dataset.oiBypass === '1') {
      form.dataset.oiBypass = '';
      preparePending();
      return;
    }
    const dueInput = OI.byId('reminderDue');
    let dueIso = null;
    if (dueInput && dueInput.value) {
      const d = new Date(dueInput.value);
      if (!Number.isNaN(d.getTime())) dueIso = d.toISOString();
    }
    const dup = API.findDuplicate(state.reminders || [], text, dueIso);
    if (dup) {
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      showDupWarning('"' + text + '" with the same due time is already added.');
      return;
    }
    preparePending();
  }

  /* ---------- Extras box (pause repeats, heads-up, digest, .ics) ---------- */

  function clampHour(value) {
    const n = Math.round(Number(value));
    return Number.isFinite(n) ? clampNum(n, 0, 23) : 9;
  }

  function buildExtrasUi() {
    const panel = OI.byId('panel-reminders');
    const list = OI.byId('reminderList');
    if (!panel || !list) return;
    if (!OI.byId('oi-reminders-banners')) {
      const banners = OI.el('div', 'oi-reminders-banners');
      banners.id = 'oi-reminders-banners';
      list.parentNode.insertBefore(banners, list);
    }
    if (!OI.byId('oi-reminders-extras')) {
      const extras = OI.html(`<div class="group oi-box" id="oi-reminders-extras">
        <div class="group-title">Reminder extras</div>
        <div class="oi-row">
          <button class="oi-btn" id="oi-reminders-pause" type="button">Pause repeats for 7 days</button>
          <span class="oi-note" id="oi-reminders-pause-status">Repeats are on.</span>
        </div>
        <div class="oi-row oi-reminders-checkrow">
          <label><input id="oi-reminders-headsup" type="checkbox"> Heads-up 10 min before reminders</label>
        </div>
        <div class="oi-row oi-reminders-checkrow">
          <label><input id="oi-reminders-digest" type="checkbox"> Daily digest at</label>
          <input class="oi-input oi-input-num" id="oi-reminders-digest-hour" type="number" min="0" max="23" step="1" value="9" aria-label="Digest hour (0 to 23)">
          <span class="oi-note">:00</span>
          <span class="oi-note" id="oi-reminders-digest-status"></span>
        </div>
        <div class="oi-row">
          <button class="oi-btn" id="oi-reminders-ics-export" type="button">Export .ics</button>
          <button class="oi-btn" id="oi-reminders-ics-import" type="button">Import .ics</button>
          <input type="file" id="oi-reminders-ics-file" accept=".ics,text/calendar" hidden>
        </div>
      </div>`);
      const empty = OI.byId('reminderEmpty');
      if (empty && empty.parentNode) empty.parentNode.insertBefore(extras, empty.nextSibling);
      else list.parentNode.insertBefore(extras, list.nextSibling);
      const pauseBtn = OI.byId('oi-reminders-pause');
      if (pauseBtn) pauseBtn.addEventListener('click', () => {
        const g = getGlobal();
        if (g.pauseUntil && Date.parse(g.pauseUntil) > Date.now()) resumeRepeats();
        else pauseRepeats(7);
      });
      const headsUpBox = OI.byId('oi-reminders-headsup');
      if (headsUpBox) headsUpBox.addEventListener('change', () => { writeGlobal({ headsUp: headsUpBox.checked }); });
      const digestBox = OI.byId('oi-reminders-digest');
      const digestHour = OI.byId('oi-reminders-digest-hour');
      if (digestBox) digestBox.addEventListener('change', () => {
        const g = getGlobal();
        writeGlobal({ digestEnabled: digestBox.checked, digestHour: clampHour(digestHour ? digestHour.value : 9), digestLast: digestBox.checked ? g.digestLast : '' });
        renderExtrasStatus();
        if (digestBox.checked) runDigest(Date.now());
        renderBanners();
      });
      if (digestHour) digestHour.addEventListener('change', () => { writeGlobal({ digestHour: clampHour(digestHour.value) }); digestHour.value = String(getGlobal().digestHour); renderExtrasStatus(); });
      const exportBtn = OI.byId('oi-reminders-ics-export');
      if (exportBtn) exportBtn.addEventListener('click', exportIcs);
      const importBtn = OI.byId('oi-reminders-ics-import');
      const fileInput = OI.byId('oi-reminders-ics-file');
      if (importBtn && fileInput) importBtn.addEventListener('click', () => fileInput.click());
      if (fileInput) fileInput.addEventListener('change', () => {
        const file = fileInput.files && fileInput.files[0];
        if (!file) return;
        readFileText(file, (text) => {
          fileInput.value = '';
          if (!text) { OI.toast('Could not read that file.', 'bad'); return; }
          importIcsText(text);
        });
      });
    }
    renderExtrasStatus();
  }

  function renderExtrasStatus() {
    const g = getGlobal();
    const pauseBtn = OI.byId('oi-reminders-pause');
    const status = OI.byId('oi-reminders-pause-status');
    const active = Boolean(g.pauseUntil && Date.parse(g.pauseUntil) > Date.now());
    if (pauseBtn) pauseBtn.textContent = active ? 'Resume repeats' : 'Pause repeats for 7 days';
    if (status) {
      status.textContent = active
        ? `Repeats paused until ${new Date(g.pauseUntil).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}.`
        : 'Repeats are on.';
    }
    const headsUpBox = OI.byId('oi-reminders-headsup');
    if (headsUpBox) headsUpBox.checked = g.headsUp !== false;
    const digestBox = OI.byId('oi-reminders-digest');
    if (digestBox) digestBox.checked = g.digestEnabled;
    const hourInput = OI.byId('oi-reminders-digest-hour');
    if (hourInput) hourInput.value = String(g.digestHour);
    const digestStatus = OI.byId('oi-reminders-digest-status');
    if (digestStatus) {
      const today = OI.dayKey(new Date());
      digestStatus.textContent = !g.digestEnabled ? 'Off.' : g.digestLast === today ? 'Sent today.' : `Shows at ${g.digestHour}:00 each day.`;
    }
  }

  function readFileText(file, done) {
    try {
      if (file && typeof file.text === 'function') {
        file.text().then((text) => done(String(text || ''))).catch(() => done(''));
        return;
      }
    } catch (err) {
      /* fall through */
    }
    try {
      const reader = new FileReader();
      reader.onload = () => done(String(reader.result || ''));
      reader.onerror = () => done('');
      reader.readAsText(file);
    } catch (err) {
      done('');
    }
  }

  /* ---------- Wrappers around the app globals ---------- */

  function installWrappers() {
    const origComputeNext = window.computeNext;
    if (typeof origComputeNext === 'function') {
      window.computeNext = function (reminder, fromMs) {
        try {
          if (reminder && typeof reminder === 'object' && reminder.id) {
            const ex = getExtra(reminder.id);
            if (API.hasSchedulingExtra(ex)) {
              return API.computeNextWithRules(reminder, fromMs === undefined ? Date.now() : fromMs, ex);
            }
          }
        } catch (err) {
          if (typeof console !== 'undefined' && console.error) console.error('[ideas-reminders] computeNext', err);
        }
        return origComputeNext.apply(this, arguments);
      };
    }
    const origInQuiet = window.inQuietHours;
    if (typeof origInQuiet === 'function') {
      window.inQuietHours = function (now) {
        if (bypassQuiet) return false;
        return origInQuiet.apply(this, arguments);
      };
    }
    origRaise = window.raiseAlert;
    if (typeof origRaise === 'function') {
      window.raiseAlert = function (title, message, usingFade, kind, source, tag) {
        try {
          if (kind === 'reminder' && source && source.type === 'reminder' && source.id) {
            if (suppressIds && suppressIds.has(source.id)) return;
            const ex = getExtra(source.id);
            if (ex.quiet) {
              recordQuietDue(source.id, message);
              return;
            }
            let red = false;
            try {
              red = typeof alertUrgency === 'function' && alertUrgency('alert', source) === 'red';
            } catch (err) {
              red = false;
            }
            if (red && typeof inQuietHours === 'function' && inQuietHours()) {
              bypassQuiet = true;
              try {
                return origRaise.apply(this, arguments);
              } finally {
                bypassQuiet = false;
              }
            }
          }
        } catch (err) {
          if (typeof console !== 'undefined' && console.error) console.error('[ideas-reminders] raiseAlert', err);
        }
        return origRaise.apply(this, arguments);
      };
    }
    origOpenAlert = window.openAlert;
    if (typeof origOpenAlert === 'function') {
      window.openAlert = function (title, message, kind, source) {
        const out = origOpenAlert.apply(this, arguments);
        try {
          injectRingSnooze(source);
        } catch (err) {
          /* the ring stays usable without the extra button */
        }
        return out;
      };
    }
    OI.wrap('renderReminders', enhanceReminders);
    const origCheck = window.checkReminders;
    if (typeof origCheck === 'function') {
      window.checkReminders = function () {
        const now = Date.now();
        const gapMs = lastCheckAt ? now - lastCheckAt : Infinity;
        lastCheckAt = now;
        try {
          runPauseGuard(now);
        } catch (err) {
          if (typeof console !== 'undefined' && console.error) console.error('[ideas-reminders] pause', err);
        }
        const ctx = {
          away: typeof away !== 'undefined' ? away === true : false,
          idleChecked: typeof idleChecked !== 'undefined' ? idleChecked !== false : true,
        };
        let due = [];
        try {
          due = API.dueReminders(state.reminders || [], allExtras(), now, ctx);
        } catch (err) {
          due = [];
        }
        const summarize = API.shouldSummarizeMissed(due.length, { first: !firstCheckDone, gapMs });
        firstCheckDone = true;
        let out;
        if (summarize) suppressIds = new Set(due.map((r) => r.id));
        /* "Show even while away": let the app ring these return reminders now. */
        const forced = [];
        (state.reminders || []).forEach((r) => {
          if (!r || r.delivery !== 'return') return;
          if (getExtra(r.id).showWhileAway) {
            forced.push({ r, notified: r.notified });
            r.delivery = 'time';
          }
        });
        try {
          out = origCheck.apply(this, arguments);
        } finally {
          suppressIds = null;
          let firedOne = false;
          forced.forEach((item) => {
            if (item.r.notified !== item.notified) firedOne = true;
            item.r.delivery = 'return';
          });
          if (firedOne) renderReminders();
        }
        if (summarize) {
          missedItems = due.map((r) => ({ id: r.id, text: r.text, due: r.nextDue || r.due || null }));
          renderBanners();
          OI.toast(`${due.length} reminders were missed while you were away.`, '');
        }
        try {
          runHeadsUp(now);
        } catch (err) {
          if (typeof console !== 'undefined' && console.error) console.error('[ideas-reminders] heads-up', err);
        }
        try {
          runDigest(now);
        } catch (err) {
          if (typeof console !== 'undefined' && console.error) console.error('[ideas-reminders] digest', err);
        }
        return out;
      };
    }
    /* Command palette: "remind: ..." capture and reminder search results. */
    const origCapture = window.paletteCaptureItem;
    if (typeof origCapture === 'function') {
      window.paletteCaptureItem = function (query) {
        try {
          const text = String(query == null ? '' : query).trim();
          if (/^remind:/i.test(text)) {
            const parseDate = window.OverlayOverhaul && typeof window.OverlayOverhaul.parseNaturalDate === 'function' ? window.OverlayOverhaul.parseNaturalDate : null;
            const parsed = API.parseRemindCapture(text, new Date(), parseDate);
            if (parsed) {
              if (parsed.error) {
                return { id: 'capture:remind', transient: true, group: 'Reminder', label: parsed.error, hint: '', run: () => {} };
              }
              return {
                id: 'capture:remind',
                transient: true,
                group: 'Reminder',
                label: `New reminder: ${parsed.text}${parsed.due ? ` — ${dueLabel(new Date(parsed.due))}` : ''}`,
                hint: 'Enter',
                run: () => addReminderFromCapture(parsed),
              };
            }
          }
        } catch (err) {
          /* fall back to the app capture items */
        }
        return origCapture.apply(this, arguments);
      };
    }
    const origResults = window.paletteResults;
    if (typeof origResults === 'function') {
      window.paletteResults = function () {
        const results = origResults.apply(this, arguments) || [];
        try {
          const input = OI.byId('cmdInput');
          const raw = String((input && input.value) || '').trim();
          if (!raw || /^remind:/i.test(raw)) return results;
          const matches = API.paletteReminderMatches(state.reminders || [], raw, allExtras());
          if (!matches.length) return results;
          const items = matches.map((m) => ({
            id: `reminder:${m.id}`,
            transient: true,
            group: 'Reminder',
            label: m.label,
            hint: m.due ? dueLabel(new Date(m.due)) : 'No due time',
            run: () => openReminderInList(m),
          }));
          const front = results.filter((it) => it && it.transient);
          const rest = results.filter((it) => !(it && it.transient));
          return front.concat(items, rest).slice(0, 40);
        } catch (err) {
          return results;
        }
      };
    }
    document.addEventListener('submit', onFormSubmitCapture, true);
    const list = OI.byId('reminderList');
    if (list) list.addEventListener('click', onListClickCapture, true);
    document.addEventListener('click', onDocClick);
    document.addEventListener('change', onDocChange);
  }

  function recordQuietDue(id, message) {
    const g = getGlobal();
    const rem = reminderById(id);
    const at = rem && rem.nextDue ? rem.nextDue : new Date().toISOString();
    if (g.quietDue.some((q) => q.id === id && q.at === at)) return;
    g.quietDue = g.quietDue.concat([{ id, text: String(message || (rem && rem.text) || 'Reminder').slice(0, 120), at }]).slice(-20);
    writeGlobal({ quietDue: g.quietDue });
    renderBanners();
  }

  function injectRingSnooze(source) {
    const actions = document.querySelector('#ringing .ring-actions');
    if (!actions) return;
    const old = OI.byId('oi-reminders-ring-snooze');
    if (old) old.remove();
    if (!source || source.type !== 'reminder' || !source.id) return;
    const ex = getExtra(source.id);
    const mins = ex.snoozeMinutes || 5;
    if (mins === 5 || mins === 15) return;
    const btn = OI.el('button', 'btn', `Snooze ${mins}m`);
    btn.type = 'button';
    btn.id = 'oi-reminders-ring-snooze';
    btn.addEventListener('click', () => {
      if (typeof snoozeCurrent === 'function') snoozeCurrent(mins);
    });
    actions.appendChild(btn);
  }

  /* ---------- Row enhancement ---------- */

  function metaText(reminder, ex, paused) {
    const next = reminder.nextDue ? new Date(reminder.nextDue) : null;
    const overdue = Boolean(!reminder.done && next && !Number.isNaN(next.getTime()) && next.getTime() < Date.now());
    const repeatText = API.repeatLabel(reminder.repeat, ex);
    let meta = 'No due time';
    if (next && !Number.isNaN(next.getTime())) {
      if (overdue) meta = `Overdue · ${dueLabel(next)}`;
      else if (repeatText) meta = `${repeatText} · next ${dueLabel(next)}`;
      else meta = `Due ${dueLabel(next)}`;
    } else if (repeatText) meta = repeatText;
    if (reminder.delivery === 'return') meta += ' · on return';
    if (ex.showWhileAway) meta += ' · always show';
    if (paused && repeatText) meta += ' · repeats paused';
    return meta;
  }

  function buildEditor(reminder, ex) {
    const box = OI.el('div', 'oi-reminders-editor');
    const field = (labelText, control) => {
      const lab = OI.el('label', 'oi-reminders-editfield');
      lab.append(OI.el('span', 'mini-label', labelText), control);
      return lab;
    };
    const text = OI.el('input', 'oi-input');
    text.type = 'text';
    text.maxLength = 120;
    text.value = reminder.text || '';
    text.dataset.oiEdit = 'text';
    text.setAttribute('aria-label', 'Reminder text');
    const due = OI.el('input', 'oi-input');
    due.type = 'datetime-local';
    due.dataset.oiEdit = 'due';
    const dueDate = reminder.due ? new Date(reminder.due) : null;
    due.value = dueDate && !Number.isNaN(dueDate.getTime()) ? API.localInput(dueDate) : '';
    box.append(field('Text', text), field('Due', due));
    if (ex.repeatType) {
      box.append(OI.el('p', 'oi-note', `Repeat rule: ${API.repeatLabel(reminder.repeat, ex)}. It stays the same.`));
    } else {
      const rep = OI.el('select', 'oi-select');
      rep.dataset.oiEdit = 'repeat';
      const cur = reminder.repeat && reminder.repeat.type ? reminder.repeat.type : 'none';
      const opts = [['none', 'Does not repeat'], ['daily', 'Daily'], ['weekly', 'Weekly'], ['biweekly', 'Every 2 weeks'], ['monthly', 'Monthly']];
      if (cur === 'custom') opts.push(['custom', 'Custom days (keep the same days)']);
      opts.forEach(([val, label]) => {
        const o = document.createElement('option');
        o.value = val;
        o.textContent = label;
        rep.append(o);
      });
      rep.value = opts.some((o) => o[0] === cur) ? cur : 'none';
      box.append(field('Repeat', rep));
    }
    const row = OI.el('div', 'oi-row');
    const saveBtn = OI.el('button', 'oi-btn primary', 'Save');
    saveBtn.type = 'button';
    saveBtn.dataset.oiAct = 'save-edit';
    const cancelBtn = OI.el('button', 'oi-btn', 'Cancel');
    cancelBtn.type = 'button';
    cancelBtn.dataset.oiAct = 'cancel-edit';
    row.append(saveBtn, cancelBtn);
    const err = OI.el('p', 'field-error oi-reminders-edit-error', '');
    err.hidden = true;
    box.append(row, err);
    return box;
  }

  function enhanceReminders() {
    const list = OI.byId('reminderList');
    if (!list) return;
    applyPendingForm();
    const reminders = Array.isArray(state.reminders) ? state.reminders : [];
    const byId = new Map(reminders.map((r) => [r.id, r]));
    const rawMap = readExtras();
    let mapDirty = false;
    Object.keys(rawMap).forEach((id) => {
      if (!byId.has(id)) {
        delete rawMap[id];
        mapDirty = true;
      }
    });
    if (openEditorId && !byId.has(openEditorId)) openEditorId = null;
    const now = Date.now();
    const g = getGlobal();
    const paused = Boolean(g.pauseUntil && Date.parse(g.pauseUntil) > now);
    list.querySelectorAll('li[data-reminder]').forEach((li) => {
      const r = byId.get(li.dataset.reminder);
      if (!r) return;
      const hadExtra = Object.prototype.hasOwnProperty.call(rawMap, r.id);
      const ex = API.normalizeExtra(rawMap[r.id]);
      const tags = API.hashtagsFromText(r.text);
      if (JSON.stringify(tags) !== JSON.stringify(ex.tags || [])) {
        if (tags.length) ex.tags = tags;
        else delete ex.tags;
        mapDirty = true;
      }
      if (Object.keys(ex).length) {
        rawMap[r.id] = ex;
      } else if (hadExtra) {
        delete rawMap[r.id];
        mapDirty = true;
      }
      const grow = li.querySelector('.grow');
      if (!grow) return;
      grow.querySelectorAll('.oi-reminders-tags, .oi-reminders-weekmap, .oi-reminders-actions, .oi-reminders-more, .oi-reminders-editor').forEach((n) => n.remove());
      const metaEl = li.querySelector('.item-meta');
      if (metaEl) {
        const meta = metaText(r, ex, paused);
        metaEl.textContent = meta;
        metaEl.title = meta;
      }
      const weekmap = API.weekdayMap(r.repeat, ex);
      if (weekmap) {
        const span = OI.el('span', 'oi-reminders-weekmap');
        span.setAttribute('role', 'img');
        span.setAttribute('aria-label', weekmap.label);
        weekmap.days.forEach((d) => {
          const s = OI.el('span', 'oi-reminders-wd' + (d.on ? ' on' : ''), d.letter);
          s.title = d.full;
          span.append(s);
        });
        if (metaEl && metaEl.parentNode) metaEl.insertAdjacentElement('afterend', span);
      }
      if (ex.tags && ex.tags.length) {
        const tagsEl = OI.el('span', 'oi-reminders-tags');
        ex.tags.forEach((t) => tagsEl.append(OI.el('span', 'oi-reminders-tag', `#${t}`)));
        const anchor = grow.querySelector('.oi-reminders-weekmap') || metaEl;
        if (anchor && anchor.parentNode) anchor.insertAdjacentElement('afterend', tagsEl);
      }
      const titleEl = li.querySelector('.item-title');
      if (titleEl) {
        if (ex.quiet) {
          const badge = OI.el('span', 'oi-badge oi-reminders-quiet-badge', 'Quiet');
          badge.title = 'Quiet: badge only, no sound';
          titleEl.append(document.createTextNode(' '), badge);
        }
        if (ex.pinned) {
          const badge = OI.el('span', 'oi-badge oi-reminders-pin-badge', 'Pinned');
          badge.title = 'Kept at the top';
          titleEl.append(document.createTextNode(' '), badge);
        }
      }
      const overdue = Boolean(!r.done && r.nextDue && Date.parse(r.nextDue) < now);
      const repeats = API.isRepeating(r, ex);
      const snoozeMins = ex.snoozeMinutes || 5;
      const actions = OI.el('div', 'oi-reminders-actions');
      actions.dataset.for = r.id;
      const addBtn = (act, label, cls, title) => {
        const b = OI.el('button', 'row-btn oi-reminders-btn' + (cls ? ` ${cls}` : ''), label);
        b.type = 'button';
        b.dataset.oiAct = act;
        if (title) b.title = title;
        actions.append(b);
        return b;
      };
      if (overdue) {
        addBtn('snooze', `Snooze ${snoozeMins}m`, '', `Snooze for ${snoozeMins} minutes`);
        addBtn('snooze9', 'Snooze → Tomorrow 9:00', '', 'Snooze until tomorrow at 9:00');
      }
      addBtn('copy', 'Copy', '', 'Add a copy of this reminder');
      addBtn('edit', 'Edit', '', 'Edit the text, due time or repeat');
      const pinBtn = addBtn('pin', ex.pinned ? 'Unpin' : 'Pin', ex.pinned ? 'on' : '', ex.pinned ? 'Remove from the top' : 'Keep at the top');
      pinBtn.setAttribute('aria-pressed', String(Boolean(ex.pinned)));
      if (repeats && !r.done) addBtn('skip', 'Skip next', '', 'Skip the next time this reminder rings');
      addBtn('to-note', 'To note', '', 'Make a new note from this reminder');
      const details = grow.querySelector('details.row-opts');
      if (details && details.parentNode) details.insertAdjacentElement('afterend', actions);
      else grow.append(actions);
      const more = OI.html(`<details class="row-opts oi-reminders-more">
        <summary>More options</summary>
        <div class="oi-reminders-opts">
          <label class="oi-reminders-opt"><span>Snooze (min)</span><input class="oi-input oi-input-num" type="number" min="1" max="120" step="1" value="${snoozeMins}" data-oi-field="snoozeMinutes" aria-label="Snooze minutes for this reminder"></label>
          <label class="oi-reminders-opt"><input type="checkbox" data-oi-field="quiet"${ex.quiet ? ' checked' : ''}> Quiet (no sound, badge only)</label>
          <label class="oi-reminders-opt"><input type="checkbox" data-oi-field="showWhileAway"${ex.showWhileAway ? ' checked' : ''}> Show even while away</label>
          <label class="oi-reminders-opt"><input type="checkbox" data-oi-field="headsUp"${ex.headsUp === false ? '' : ' checked'}> Heads-up 10 min before</label>
        </div>
      </details>`);
      actions.insertAdjacentElement('afterend', more);
      if (highlightId === r.id) li.classList.add('oi-reminders-flash');
      if (openEditorId === r.id) {
        grow.append(buildEditor(r, ex));
        if (focusEditorId === r.id) {
          focusEditorId = null;
          setTimeout(() => {
            const inp = li.querySelector('.oi-reminders-editor [data-oi-edit="text"]');
            if (inp) inp.focus();
          }, 0);
        }
      }
    });
    if (mapDirty) writeExtras(rawMap);
    const arr = Array.from(list.children)
      .filter((li) => li.dataset && li.dataset.reminder && byId.has(li.dataset.reminder))
      .map((li, idx) => ({ li, idx, r: byId.get(li.dataset.reminder) }));
    arr.sort((a, b) => {
      const da = a.r.done ? 1 : 0;
      const db = b.r.done ? 1 : 0;
      if (da !== db) return da - db;
      const pa = API.normalizeExtra(rawMap[a.r.id]).pinned ? 0 : 1;
      const pb = API.normalizeExtra(rawMap[b.r.id]).pinned ? 0 : 1;
      if (pa !== pb) return pa - pb;
      return a.idx - b.idx;
    });
    arr.forEach((x) => list.appendChild(x.li));
    renderBanners();
    renderExtrasStatus();
    if (highlightId) {
      const hid = highlightId;
      if (highlightTimer) clearTimeout(highlightTimer);
      highlightTimer = setTimeout(() => {
        if (highlightId !== hid) return;
        highlightId = null;
        const row = Array.from(list.querySelectorAll('li[data-reminder]')).find((li) => li.dataset.reminder === hid);
        if (row) row.classList.remove('oi-reminders-flash');
      }, 2400);
    }
  }

  /* ---------- Banners: missed summary, quiet due, daily digest ---------- */

  function renderBanners() {
    const host = OI.byId('oi-reminders-banners');
    if (!host) return;
    host.innerHTML = '';
    const reminders = Array.isArray(state.reminders) ? state.reminders : [];
    const g = getGlobal();
    if (missedItems.length) {
      const box = OI.el('div', 'oi-reminders-banner');
      box.id = 'oi-reminders-missed-banner';
      box.setAttribute('role', 'status');
      const head = OI.el('div', 'oi-reminders-banner-head');
      head.append(OI.el('strong', '', `${missedItems.length} reminders were missed while you were away.`));
      const dismiss = OI.el('button', 'oi-btn', 'Dismiss');
      dismiss.type = 'button';
      dismiss.dataset.oiAct = 'dismiss-missed';
      head.append(dismiss);
      box.append(head);
      const ul = OI.el('ul', 'oi-reminders-banner-list');
      missedItems.slice(0, 8).forEach((item) => {
        ul.append(OI.el('li', '', `${item.text} · ${item.due ? dueLabel(new Date(item.due)) : 'No due time'}`));
      });
      box.append(ul);
      host.append(box);
    }
    const quiet = (g.quietDue || []).filter((q) => reminders.some((r) => r.id === q.id && !r.done));
    if (quiet.length) {
      const box = OI.el('div', 'oi-reminders-banner');
      box.id = 'oi-reminders-quiet-banner';
      box.setAttribute('role', 'status');
      box.append(OI.el('div', 'oi-reminders-banner-head', `${quiet.length} quiet ${quiet.length === 1 ? 'reminder is' : 'reminders are'} due.`));
      const ul = OI.el('ul', 'oi-reminders-banner-list');
      quiet.slice(0, 8).forEach((q) => {
        const li = OI.el('li', '');
        li.append(OI.el('span', '', q.text));
        const ok = OI.el('button', 'oi-btn', 'OK');
        ok.type = 'button';
        ok.dataset.oiAct = 'quiet-done';
        ok.dataset.id = q.id;
        ok.setAttribute('aria-label', `Clear quiet reminder: ${q.text}`);
        li.append(ok);
        ul.append(li);
      });
      box.append(ul);
      host.append(box);
    }
    const today = OI.dayKey(new Date());
    if (g.digestEnabled && g.digestLast === today) {
      const items = API.remindersOnDay(reminders, today, allExtras());
      const box = OI.el('div', 'oi-reminders-banner');
      box.id = 'oi-reminders-digest-banner';
      box.setAttribute('role', 'status');
      box.append(OI.el('div', 'oi-reminders-banner-head', `Today: ${items.length} ${items.length === 1 ? 'reminder' : 'reminders'}.`));
      if (items.length) {
        const ul = OI.el('ul', 'oi-reminders-banner-list');
        items.slice(0, 8).forEach((r) => ul.append(OI.el('li', '', `${r.text} · ${dueLabel(new Date(r.nextDue))}`)));
        box.append(ul);
      }
      host.append(box);
    }
  }

  /* ---------- Pause repeats, heads-up, digest ---------- */

  function pauseRepeats(days) {
    const untilMs = Date.now() + (Number(days) || 7) * 86400000;
    writeGlobal({ pauseUntil: new Date(untilMs).toISOString() });
    const rawMap = readExtras();
    (state.reminders || []).forEach((r) => {
      if (!r || r.done) return;
      const ex = API.normalizeExtra(rawMap[r.id]);
      if (!API.isRepeating(r, ex)) return;
      const next = API.computeNextWithRules(r, untilMs, ex);
      r.nextDue = next ? next.toISOString() : null;
      r.notified = !next;
    });
    save();
    renderReminders();
    renderExtrasStatus();
    OI.toast(`Repeats paused for ${Number(days) || 7} days.`, 'good');
  }

  function resumeRepeats() {
    const now = Date.now();
    writeGlobal({ pauseUntil: null });
    const rawMap = readExtras();
    (state.reminders || []).forEach((r) => {
      if (!r || r.done) return;
      const ex = API.normalizeExtra(rawMap[r.id]);
      if (!API.isRepeating(r, ex)) return;
      const next = API.computeNextWithRules(r, now, ex);
      r.nextDue = next ? next.toISOString() : null;
      r.notified = !next;
    });
    save();
    renderReminders();
    renderExtrasStatus();
    OI.toast('Repeats are on again.', 'good');
  }

  function runPauseGuard(now) {
    const g = getGlobal();
    if (!g.pauseUntil) return;
    const untilMs = Date.parse(g.pauseUntil);
    if (!Number.isFinite(untilMs)) return;
    if (untilMs <= now) {
      writeGlobal({ pauseUntil: null });
      renderExtrasStatus();
      return;
    }
    let changed = false;
    const rawMap = readExtras();
    (state.reminders || []).forEach((r) => {
      if (!r || r.done || !r.nextDue) return;
      const ex = API.normalizeExtra(rawMap[r.id]);
      if (!API.isRepeating(r, ex)) return;
      if (Date.parse(r.nextDue) <= now) {
        const next = API.computeNextWithRules(r, untilMs, ex);
        r.nextDue = next ? next.toISOString() : null;
        r.notified = !next;
        changed = true;
      }
    });
    if (changed) {
      save();
      renderReminders();
    }
  }

  function runHeadsUp(now) {
    const g = getGlobal();
    if (g.headsUp === false) return;
    const map = OI.read(HEADS_UP_KEY, {});
    const sent = map && typeof map === 'object' && !Array.isArray(map) ? map : {};
    let changed = false;
    const reminders = state.reminders || [];
    reminders.forEach((r) => {
      if (!r || !r.id) return;
      const ex = getExtra(r.id);
      const plan = API.headsupPlan(r, ex, now, sent[r.id]);
      if (!plan) {
        if (sent[r.id] && r.nextDue && sent[r.id] !== r.nextDue) {
          delete sent[r.id];
          changed = true;
        }
        return;
      }
      sent[r.id] = plan.slot;
      changed = true;
      if (typeof origRaise === 'function') {
        origRaise('Reminder soon', `${r.text} · in ${plan.minutes} min`, false, 'reminder', { type: 'reminder-headsup', id: r.id, urgency: 'mild', sound: r.sound || '' }, 'HEADS-UP');
      }
    });
    Object.keys(sent).forEach((id) => {
      if (!reminders.some((r) => r.id === id)) {
        delete sent[id];
        changed = true;
      }
    });
    if (changed) OI.write(HEADS_UP_KEY, sent);
  }

  function runDigest(now) {
    const g = getGlobal();
    if (!API.digestDue(g, now)) return;
    const today = OI.dayKey(now);
    const items = API.remindersOnDay(state.reminders || [], today, allExtras());
    writeGlobal({ digestLast: today, digestDay: today });
    renderBanners();
    renderExtrasStatus();
    OI.toast(`Today: ${items.length} ${items.length === 1 ? 'reminder' : 'reminders'}.`, '');
  }

  /* ---------- Row actions ---------- */

  function onListClickCapture(event) {
    const btn = event.target && event.target.closest ? event.target.closest('[data-act="delete"]') : null;
    if (!btn) return;
    const li = btn.closest('li[data-reminder]');
    if (!li) return;
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    const id = li.dataset.reminder;
    const idx = (state.reminders || []).findIndex((r) => r.id === id);
    if (idx < 0) return;
    const snapshotReminder = JSON.parse(JSON.stringify(state.reminders[idx]));
    const snapshotExtra = getExtra(id);
    state.reminders.splice(idx, 1);
    const map = readExtras();
    delete map[id];
    writeExtras(map);
    if (openEditorId === id) openEditorId = null;
    save();
    renderReminders();
    if (typeof showToolUndo === 'function') {
      showToolUndo(`Deleted "${snapshotReminder.text}".`, 'Undo', () => {
        if (!reminderById(snapshotReminder.id)) {
          const restored = window.OverlayShared && typeof window.OverlayShared.normalizeReminder === 'function'
            ? window.OverlayShared.normalizeReminder(snapshotReminder)
            : snapshotReminder;
          if (restored) state.reminders.splice(Math.min(idx, state.reminders.length), 0, restored);
        }
        if (Object.keys(snapshotExtra).length) setExtra(snapshotReminder.id, snapshotExtra);
        save();
        renderReminders();
        OI.toast('Reminder restored.', 'good');
      }, 10000);
    }
  }

  function copyReminder(reminder) {
    if ((state.reminders || []).length >= maxReminders()) {
      OI.toast(`You can keep ${maxReminders()} reminders. Delete one first.`, 'bad');
      return;
    }
    const ex = getExtra(reminder.id);
    const clone = JSON.parse(JSON.stringify(reminder));
    clone.id = newId();
    clone.done = false;
    clone.notified = false;
    clone.lastFired = null;
    const copyEx = API.normalizeExtra(ex);
    delete copyEx.pinned;
    delete copyEx.skip;
    if (clone.due && API.isRepeating(clone, copyEx)) {
      const next = API.computeNextWithRules(clone, Date.now(), copyEx);
      clone.nextDue = next ? next.toISOString() : null;
      clone.notified = !next;
    } else if (clone.due) clone.nextDue = clone.due;
    else clone.nextDue = null;
    state.reminders.push(clone);
    if (Object.keys(copyEx).length) setExtra(clone.id, copyEx);
    save();
    renderReminders();
    OI.toast('Reminder copied.', 'good');
  }

  function skipReminder(reminder) {
    const ex = getExtra(reminder.id);
    if (reminder.nextDue) {
      ex.skip = (Array.isArray(ex.skip) ? ex.skip : []).concat([reminder.nextDue]);
      ex.skip = ex.skip.filter((v, i, a) => a.indexOf(v) === i).slice(-30);
    }
    setExtra(reminder.id, ex);
    const next = API.computeNextWithRules(reminder, Date.now(), ex);
    reminder.nextDue = next ? next.toISOString() : null;
    reminder.notified = !next;
    save();
    renderReminders();
    OI.toast(next ? 'Skipped this one.' : 'No more repeats.', '');
  }

  function handleSaveEdit(li, reminder) {
    const editor = li.querySelector('.oi-reminders-editor');
    if (!editor) return;
    const textEl = editor.querySelector('[data-oi-edit="text"]');
    const dueEl = editor.querySelector('[data-oi-edit="due"]');
    const repEl = editor.querySelector('[data-oi-edit="repeat"]');
    const errEl = editor.querySelector('.oi-reminders-edit-error');
    const fail = (msg) => {
      if (errEl) {
        errEl.textContent = msg;
        errEl.hidden = false;
      }
    };
    const text = textEl ? textEl.value.replace(/\s+/g, ' ').trim().slice(0, 120) : '';
    if (!text) {
      fail('Type the reminder text first.');
      return;
    }
    const ex = getExtra(reminder.id);
    let dueIso = null;
    if (dueEl && dueEl.value) {
      const d = new Date(dueEl.value);
      if (!Number.isNaN(d.getTime())) dueIso = d.toISOString();
    }
    const oldRepeat = reminder.repeat || { type: 'none', weekdays: [], monthDays: [] };
    const repVal = repEl ? repEl.value : oldRepeat.type || 'none';
    let nextRepeat;
    if (ex.repeatType) nextRepeat = normalizeRepeatSafe({ type: 'daily', weekdays: [], monthDays: [] });
    else if (repVal === 'custom') nextRepeat = normalizeRepeatSafe(oldRepeat);
    else nextRepeat = normalizeRepeatSafe({ type: repVal, weekdays: [], monthDays: [] });
    const repeats = nextRepeat.type !== 'none' || Boolean(ex.repeatType);
    if (repeats && !dueIso) {
      fail('Repeating reminders need a start date and time.');
      return;
    }
    reminder.text = text;
    reminder.due = dueIso;
    reminder.repeat = nextRepeat;
    reminder.lastFired = null;
    if (Array.isArray(ex.skip) && ex.skip.length) {
      delete ex.skip;
      setExtra(reminder.id, ex);
    }
    if (dueIso && repeats) {
      const next = API.computeNextWithRules(reminder, Date.now(), ex);
      reminder.nextDue = next ? next.toISOString() : null;
      reminder.notified = !next;
    } else {
      reminder.nextDue = dueIso;
      reminder.notified = false;
    }
    openEditorId = null;
    focusEditorId = null;
    save();
    renderReminders();
    OI.toast('Reminder saved.', 'good');
  }

  function convertToNote(reminder) {
    if (typeof createNote !== 'function') {
      OI.toast('Notes are not ready.', 'bad');
      return;
    }
    if (typeof MAX_NOTES !== 'undefined' && state.notes && state.notes.length >= MAX_NOTES) {
      OI.toast(`You can keep ${MAX_NOTES} notes. Delete one first.`, 'bad');
      return;
    }
    const noteData = API.reminderNote(reminder, getExtra(reminder.id));
    let note = null;
    try {
      note = createNote(null);
    } catch (err) {
      note = null;
    }
    if (!note) {
      OI.toast('Could not make a note.', 'bad');
      return;
    }
    note.title = noteData.title;
    const first = note.blocks && note.blocks[0];
    if (first) {
      first.text = noteData.body;
      first.size = noteData.body.length;
    }
    note.text = noteData.body;
    note.updatedAt = new Date().toISOString();
    save();
    if (typeof renderNotes === 'function') renderNotes();
    if (typeof setTab === 'function') setTab('notes');
    OI.toast('Reminder copied to a new note.', 'good');
  }

  function onDocClick(event) {
    const target = event.target;
    const btn = target && target.closest ? target.closest('[data-oi-act]') : null;
    if (!btn) return;
    const act = btn.dataset.oiAct;
    if (act === 'dismiss-missed') {
      missedItems = [];
      renderBanners();
      return;
    }
    if (act === 'quiet-done') {
      const id = btn.dataset.id || '';
      const g = getGlobal();
      g.quietDue = g.quietDue.filter((q) => q.id !== id);
      writeGlobal({ quietDue: g.quietDue });
      renderBanners();
      return;
    }
    const li = btn.closest('li[data-reminder]');
    if (!li) return;
    const reminder = reminderById(li.dataset.reminder);
    if (!reminder) return;
    event.preventDefault();
    if (act === 'copy') copyReminder(reminder);
    else if (act === 'pin') {
      const ex = getExtra(reminder.id);
      if (ex.pinned) delete ex.pinned;
      else ex.pinned = true;
      setExtra(reminder.id, ex);
      renderReminders();
    } else if (act === 'skip') skipReminder(reminder);
    else if (act === 'snooze') {
      const ex = getExtra(reminder.id);
      const mins = ex.snoozeMinutes || 5;
      reminder.nextDue = new Date(Date.now() + mins * 60000).toISOString();
      reminder.notified = false;
      save();
      renderReminders();
      OI.toast(`Snoozed ${mins} min.`, '');
    } else if (act === 'snooze9') {
      reminder.nextDue = API.tomorrowAt(new Date(), 9, 0).toISOString();
      reminder.notified = false;
      save();
      renderReminders();
      OI.toast('Snoozed to tomorrow 9:00.', '');
    } else if (act === 'edit') {
      openEditorId = reminder.id;
      focusEditorId = reminder.id;
      renderReminders();
    } else if (act === 'cancel-edit') {
      openEditorId = null;
      focusEditorId = null;
      renderReminders();
    } else if (act === 'save-edit') handleSaveEdit(li, reminder);
    else if (act === 'to-note') convertToNote(reminder);
  }

  function onDocChange(event) {
    const el = event.target;
    if (!el || !el.dataset || !el.dataset.oiField) return;
    if (!el.closest || !el.closest('#reminderList')) return;
    const li = el.closest('li[data-reminder]');
    if (!li) return;
    const id = li.dataset.reminder;
    const reminder = reminderById(id);
    if (!reminder) return;
    const ex = getExtra(id);
    const field = el.dataset.oiField;
    if (field === 'snoozeMinutes') {
      const n = Math.round(Number(el.value));
      if (Number.isFinite(n) && n >= 1 && n <= 120) ex.snoozeMinutes = n;
      else delete ex.snoozeMinutes;
      el.value = String(ex.snoozeMinutes || 5);
      setExtra(id, ex);
    } else if (field === 'quiet') {
      if (el.checked) ex.quiet = true;
      else delete ex.quiet;
      setExtra(id, ex);
      renderReminders();
    } else if (field === 'showWhileAway') {
      if (el.checked) ex.showWhileAway = true;
      else delete ex.showWhileAway;
      setExtra(id, ex);
      renderReminders();
    } else if (field === 'headsUp') {
      if (el.checked) delete ex.headsUp;
      else ex.headsUp = false;
      setExtra(id, ex);
    }
  }

  /* ---------- Palette helpers, .ics export and import ---------- */

  function addReminderFromCapture(parsed) {
    if (!parsed || !parsed.text) return;
    if ((state.reminders || []).length >= maxReminders()) {
      OI.toast(`You can keep ${maxReminders()} reminders. Delete one first.`, 'bad');
      return;
    }
    const ex = {};
    const tags = API.hashtagsFromText(parsed.text);
    if (tags.length) ex.tags = tags;
    const urgency = typeof settings !== 'undefined' && settings.urgency && settings.urgency.reminder ? settings.urgency.reminder : '';
    const reminder = API.buildReminder({ text: parsed.text, due: parsed.due || null, repeat: { type: 'none', weekdays: [], monthDays: [] }, delivery: 'time', urgency, sound: '' }, ex, Date.now(), window.OverlayShared);
    if (!reminder) {
      OI.toast('Could not add that reminder.', 'bad');
      return;
    }
    state.reminders.push(reminder);
    if (Object.keys(ex).length) setExtra(reminder.id, ex);
    save();
    if (typeof setTab === 'function') setTab('reminders');
    renderReminders();
    OI.toast(`Reminder added${reminder.nextDue ? ` · ${dueLabel(new Date(reminder.nextDue))}` : ''}.`, 'good');
    try {
      if (typeof askNotifications === 'function') askNotifications();
      if (typeof unlockAudio === 'function') unlockAudio();
    } catch (err) {
      /* optional */
    }
  }

  function openReminderInList(m) {
    if (typeof setTab === 'function') setTab('reminders');
    const input = OI.byId('filterReminders');
    const q = String(m.text || '').slice(0, 60);
    if (input) input.value = q;
    highlightId = m.id;
    if (typeof setFilter === 'function') setFilter('reminders', q);
    renderReminders();
    const li = Array.from(document.querySelectorAll('#reminderList li[data-reminder]')).find((row) => row.dataset.reminder === m.id);
    if (li && li.scrollIntoView) li.scrollIntoView({ block: 'nearest' });
  }

  function downloadIcs(name, text) {
    try {
      const blob = new Blob([text], { type: 'text/calendar;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      a.style.display = 'none';
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => {
        try {
          URL.revokeObjectURL(url);
        } catch (err) {
          /* optional */
        }
      }, 1000);
      return true;
    } catch (err) {
      return false;
    }
  }

  function exportIcs() {
    const reminders = Array.isArray(state.reminders) ? state.reminders : [];
    const withDue = reminders.filter((r) => r && !r.done && (Number.isFinite(Date.parse(r.due || '')) || Number.isFinite(Date.parse(r.nextDue || ''))));
    if (!withDue.length) {
      OI.toast('No reminders with a due time to export.', 'bad');
      return;
    }
    const text = API.icsFor(withDue, allExtras(), new Date());
    const name = `overlay-reminders-${OI.dayKey(new Date())}.ics`;
    if (window.overlay && typeof window.overlay.saveIcs === 'function') {
      Promise.resolve(window.overlay.saveIcs({ text, name })).then((reply) => {
        if (reply && reply.ok) OI.toast(`Exported ${withDue.length} reminders.`, 'good');
        else if (reply && reply.canceled) return;
        else if (downloadIcs(name, text)) OI.toast(`Exported ${withDue.length} reminders to ${name}.`, 'good');
      }).catch(() => {
        if (downloadIcs(name, text)) OI.toast(`Exported ${withDue.length} reminders to ${name}.`, 'good');
      });
      return;
    }
    if (downloadIcs(name, text)) OI.toast(`Exported ${withDue.length} reminders to ${name}.`, 'good');
    else OI.toast('Could not save the .ics file.', 'bad');
  }

  function importIcsText(text) {
    const parsed = API.parseIcs(text);
    const room = Math.max(0, maxReminders() - (state.reminders || []).length);
    const accept = parsed.rows.slice(0, room);
    let added = 0;
    accept.forEach((row) => {
      if ((state.reminders || []).length >= maxReminders()) return;
      const ex = API.normalizeExtra(row.extra);
      const tags = API.hashtagsFromText(row.text);
      if (tags.length) ex.tags = tags;
      const reminder = API.buildReminder({ text: row.text, due: row.due, repeat: row.repeat, delivery: 'time', urgency: '', sound: '' }, ex, Date.now(), window.OverlayShared);
      if (!reminder) return;
      state.reminders.push(reminder);
      if (Object.keys(ex).length) setExtra(reminder.id, ex);
      added += 1;
    });
    const skipped = parsed.skipped + (parsed.rows.length - accept.length);
    save();
    renderReminders();
    OI.toast(`${added} ${added === 1 ? 'reminder' : 'reminders'} imported${skipped ? `, ${skipped} skipped` : ''}.`, added ? 'good' : 'bad');
    return added;
  }

  /* ---------- Start ---------- */

  function init() {
    if (typeof state === 'undefined' || !OI.byId('panel-reminders')) return;
    buildFormUi();
    buildExtrasUi();
    installWrappers();
    enhanceReminders();
    renderBanners();
  }

  OI.ready(init);
})();
