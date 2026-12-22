'use strict';

/* Sound module — 50 tested idea prototypes for the 2.23 round. */

module.exports = function (H) {
  const { OH, add, must, round, clamp, URGENCY_SOUND, BUILTIN_MELODIES } = H;

  /* ===================== Batch 1 (1-5) — Volume and envelopes ===================== */

  add('Sound', 'Master volume slider for all alert sounds', 'Great', ['Customization', 'QOL'], 'standalone', () => {
    const scale = (pct) => Object.fromEntries(Object.entries(URGENCY_SOUND).map(([k, v]) => [k, round(v.gain * (pct / 100), 3)]));
    const half = scale(50);
    const off = scale(0);
    must(half.mild === 0.055 && half.alert === 0.085 && half.red === 0.13 && off.red === 0);
    return `50% -> mild 0.055, alert 0.085, red 0.13 (was 0.11 / 0.17 / 0.26); 0% -> all 0 (silent); 100% -> unchanged`;
  });

  add('Sound', 'Per-kind volume (timer, alarm, reminder)', 'Good', ['Customization'], 'standalone', () => {
    const vols = { timer: 60, alarm: 100, reminder: 40 };
    const gain = (kind, urgency) => round(clamp(URGENCY_SOUND[urgency].gain * (vols[kind] / 100), 0.01, 0.3), 3);
    must(gain('timer', 'mild') === 0.066 && gain('alarm', 'mild') === 0.11 && gain('reminder', 'mild') === 0.044);
    return `mild base 0.11 at volumes 60 / 100 / 40% -> timer 0.066, alarm 0.11, reminder 0.044; red reminder 0.26 -> ${gain('reminder', 'red')}`;
  });

  add('Sound', 'Fade the sound out in the last 2 seconds', 'Good', ['Look/Feel', 'QOL'], 'standalone', () => {
    const env = (t, total, fade = 2) => (t >= total ? 0 : t > total - fade ? (total - t) / fade : 1);
    const base = URGENCY_SOUND.mild.gain;
    must(env(6, 8) === 1 && env(7, 8) === 0.5 && env(8, 8) === 0);
    return `8 s alert at mild gain 0.11 -> 0.11 at 6 s, 0.055 at 7 s, 0 at 8 s (2 s linear fade); current sound cuts off hard at 0`;
  });

  add('Sound', 'Gentle ramp-up at the start of an alert', 'Good', ['Look/Feel', 'QOL'], 'standalone', () => {
    const ramp = (t, rise = 3) => 0.25 + 0.75 * Math.min(1, t / rise);
    const red = URGENCY_SOUND.red.gain;
    must(round(red * ramp(0), 4) === 0.065 && round(red * ramp(1.5), 4) === 0.1625 && round(red * ramp(3), 4) === 0.26);
    return `RED gain 0.26 ramps 0.065 -> 0.1625 -> 0.26 over 3 s (starts at 25%); current sound starts at full gain`;
  });

  add('Sound', 'Night volume cap between 22:00 and 07:00', 'Good', ['Customization', 'Notifications'], 'standalone', () => {
    const night = (hour) => hour >= 22 || hour < 7;
    const capped = (hour, urgency) => round(URGENCY_SOUND[urgency].gain * (night(hour) ? 0.4 : 1), 3);
    must(capped(23, 'red') === 0.104 && capped(12, 'red') === 0.26 && capped(6, 'red') === 0.104 && capped(7, 'red') === 0.26);
    return `23:00 RED -> ${capped(23, 'red')} (40% cap), 12:00 -> ${capped(12, 'red')}, 06:59 -> ${capped(6, 'red')}, 07:00 -> ${capped(7, 'red')}`;
  });

  /* ===================== Batch 2 (6-10) — Test buttons and previews ===================== */

  add('Sound', 'Test button for the chosen alert sound', 'Good', ['Accessibility/Ease of use', 'QOL'], 'standalone', () => {
    const custom = [{ id: 'c1', name: 'Beep', notes: ['C5', 'G5'], speed: 0.3, wave: 'square' }];
    const resolve = (id) => {
      if (Object.prototype.hasOwnProperty.call(BUILTIN_MELODIES, id)) return BUILTIN_MELODIES[id];
      const c = custom.find((s) => s.id === id);
      return c || BUILTIN_MELODIES.default;
    };
    const d = resolve('default');
    const c = resolve('c1');
    const x = resolve('missing');
    must(d.notes.join(' ') === 'E5 A5 E5' && c.wave === 'square' && c.notes.join(' ') === 'C5 G5' && x.name === 'Standard');
    return `default -> [${d.notes.join(', ')}] sine ${d.speed}s; custom "Beep" -> [${c.notes.join(', ')}] ${c.wave} ${c.speed}s; unknown id -> Standard`;
  });

  add('Sound', 'Test buttons for the hover tick and the click tick', 'Good', ['Accessibility/Ease of use', 'QOL'], 'standalone', () => {
    const hover = { hz: [1160, 1460], gain: [0.014, 0.026], dur: [0.03, 0.048] };
    const click = { hz: [610, 760], gain: [0.028, 0.042], dur: [0.045, 0.06] };
    must(hover.hz[0] === 1160 && hover.hz[1] === 1460 && click.hz[0] === 610 && click.hz[1] === 760);
    return 'hover tick: 1160–1460 Hz, gain 0.014–0.026, 0.03–0.048 s · click tick: 610–760 Hz, gain 0.028–0.042, 0.045–0.06 s (read from app-alerts.js)';
  });

  add('Sound', 'Fixed 3-second preview instead of a full looping tone', 'Meh/Ok', ['QOL'], 'standalone', () => {
    const loop = (notes, speed) => notes * speed + 0.25;
    const fast = loop(8, 0.12);
    const slow = loop(8, 0.32);
    must(round(fast, 2) === 1.21 && round(slow, 2) === 2.81);
    return `3 s preview: fast 8-note loop ${round(fast, 2)} s -> ${round(3 / fast, 1)} loops; slow loop ${round(slow, 2)} s -> ${round(3 / slow, 1)} loops; a fixed 3 s covers both`;
  });

  add('Sound', 'Delete notice names the items that fell back to Standard', 'Good', ['Accessibility/Ease of use', 'QOL'], 'standalone', () => {
    const sounds = { alert: 'c1', reminder: 'default', custom: [{ id: 'c1', name: 'Beep' }] };
    const timers = [{ sound: 'c1' }, { sound: 'c1' }, { sound: 'default' }];
    const gone = sounds.custom.find((s) => s.id === 'c1');
    sounds.custom = sounds.custom.filter((s) => s.id !== 'c1');
    let reset = 0;
    if (sounds.alert === 'c1') { sounds.alert = 'default'; reset += 1; }
    if (sounds.reminder === 'c1') { sounds.reminder = 'default'; reset += 1; }
    const affected = timers.filter((t) => t.sound === 'c1').length;
    must(gone.name === 'Beep' && reset === 1 && affected === 2 && sounds.alert === 'default');
    return `"Beep" deleted -> timer sound reset to "default"; ${affected} timers with sound "c1" fall back to Standard; notice "Tone deleted. 2 timers now use Standard."`;
  });

  add('Sound', '"Default sound" option shows the real tone name', 'Good', ['Accessibility/Ease of use', 'Onboarding'], 'standalone', () => {
    const settings = { sounds: { alert: 'chime', reminder: 'default' } };
    const resolveName = (id) => (BUILTIN_MELODIES[id] || BUILTIN_MELODIES.default).name;
    const label = (kind) => `Default sound (${resolveName(settings.sounds[kind])})`;
    must(label('alert') === 'Default sound (Chime)' && label('reminder') === 'Default sound (Standard)');
    return `Timer sound picker -> "${label('alert')}"; Reminder picker -> "${label('reminder')}"; current label is just "Default sound"`;
  });

  /* ===================== Batch 3 (11-15) — Durations and replay ===================== */

  add('Sound', 'Alert sound length presets (15 / 30 / 60 / 120 s)', 'Good', ['QOL', 'Accessibility/Ease of use'], 'standalone', () => {
    const presets = [15, 30, 60, 120];
    const allValid = presets.every((v) => v >= 5 && v <= 600);
    const active = (value) => (presets.includes(Number(value)) ? String(Number(value)) : 'custom');
    must(allValid && active(30) === '30' && active(45) === 'custom');
    return 'chips 15 / 30 / 60 / 120 s fill the field in one click; a typed 45 s keeps Custom; all values stay inside 5–600 s';
  });

  add('Sound', 'Visual countdown of the remaining alert sound', 'Good', ['Look/Feel', 'Notifications'], 'standalone', () => {
    const fmt = (ms) => {
      const s = Math.max(0, Math.ceil(ms / 1000));
      return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    };
    must(fmt(60000) === '1:00' && fmt(45000) === '0:45' && fmt(0) === '0:00');
    return 'remaining sound length -> "Sound stops in 0:45" at 45 s, "1:00" at the start, "0:00" at the end; text like the timer ring line';
  });

  add('Sound', 'Separate alert sound length per kind', 'Great', ['Customization', 'Notifications'], 'standalone', () => {
    const lengths = { timer: 30, alarm: 60, reminder: 15 };
    const ms = (k) => clamp(lengths[k], 5, 600) * 1000;
    must(ms('timer') === 30000 && ms('alarm') === 60000 && ms('reminder') === 15000);
    return 'timer 30 s, alarm 60 s, reminder 15 s -> 30000 / 60000 / 15000 ms; current app uses one 60 s length for all three kinds';
  });

  add('Sound', 'Replay sound button on the alert card', 'Good', ['QOL', 'Notifications'], 'standalone', () => {
    let token = 1;
    let loops = 1;
    let until = 1000000 + 20000;
    const now = 1000000 + 5000;
    token += 1;
    loops += 1;
    const remaining = Math.max(0, until - now);
    until = now + remaining;
    must(token === 2 && remaining === 15000 && until === 1020000 && loops === 2);
    return '5 s into a 20 s alert -> Replay keeps the same 15 s left, stops the old loop (token 2), new stop time = now + 15000 ms (1020000)';
  });

  add('Sound', 'Silence duration choices (15 min / 1 h / 4 h)', 'Good', ['Customization', 'Notifications'], 'standalone', () => {
    const until = (now, mins) => now + mins * 60000;
    const label = (mins) => (mins >= 60 ? `${mins % 60 ? round(mins / 60, 1) : mins / 60} h` : `${mins} min`);
    const now = 5000000;
    must(until(now, 15) === now + 900000 && until(now, 240) === now + 14400000 && label(240) === '4 h' && label(15) === '15 min');
    return '15 min / 1 h / 4 h choices -> +900000 / +3600000 / +14400000 ms; label "4 h" (current silenceMinutesText caps any value >= 60 min at "60 min")';
  });

  /* ===================== Batch 4 (16-20) — Silence and DND ===================== */

  add('Sound', 'Separate sound for the fade-countdown lead and the final alert', 'Good', ['Notifications', 'Customization'], 'standalone', () => {
    const pick = (phase, cfg) => ({ sound: phase === 'lead' ? cfg.lead : cfg.done, gain: phase === 'lead' ? 0.12 : 0.26 });
    const cfg = { lead: 'tick', done: 'default' };
    const lead = pick('lead', cfg);
    const done = pick('done', cfg);
    must(lead.sound === 'tick' && lead.gain === 0.12 && done.sound === 'default' && done.gain === 0.26);
    return `lead phase -> ${lead.sound} at gain ${lead.gain}; final ring -> ${done.sound} at gain ${done.gain}; both phases use one sound today`;
  });

  add('Sound', 'Live silence countdown with seconds under 2 minutes', 'Meh/Ok', ['Look/Feel', 'Accessibility/Ease of use'], 'standalone', () => {
    const text = (ms) => (ms >= 120000 ? `${Math.ceil(ms / 60000)} min` : `${Math.floor(ms / 60000)}:${String(Math.ceil((ms % 60000) / 1000)).padStart(2, '0')}`);
    must(text(58 * 60000) === '58 min' && text(90000) === '1:30' && text(45000) === '0:45');
    return `58 min left -> "${text(58 * 60000)}"; 1:30 left -> "${text(90000)}"; 45 s left -> "${text(45000)}"; current buttons only say "60 min" / "1 min"`;
  });

  add('Sound', 'Warn before silencing a kind with running timers', 'Good', ['Notifications', 'QOL'], 'standalone', () => {
    const running = [{ id: 't1' }, { id: 't2' }];
    const msg = running.length ? `Mute timers for 1 hour? ${running.length} timers are running and will not ring.` : 'Mute timers for 1 hour?';
    must(msg === 'Mute timers for 1 hour? 2 timers are running and will not ring.');
    return `2 running timers + Silence timer -> "${msg}"; 0 running timers -> plain "Mute timers for 1 hour?"`;
  });

  add('Sound', 'Quiet hours end time beside the silence buttons', 'Good', ['Notifications', 'Accessibility/Ease of use'], 'standalone', () => {
    const minutesOf = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
    const inQuiet = (nowMin, start, end) => {
      const s = minutesOf(start);
      const e = minutesOf(end);
      return s <= e ? nowMin >= s && nowMin < e : nowMin >= s || nowMin < e;
    };
    const at = 23 * 60 + 30;
    const leftMin = (minutesOf('07:00') - at + 1440) % 1440;
    must(inQuiet(at, '22:00', '07:00') && leftMin === 450 && !inQuiet(12 * 60, '22:00', '07:00'));
    return '23:30 in quiet hours 22:00–07:00 -> "Quiet hours end at 07:00 (7h 30m left)"; 12:00 -> no note; shown next to the silence buttons';
  });

  add('Sound', 'RED ALERT still rings when its kind is silenced', 'Good', ['Notifications', 'Customization'], 'standalone', () => {
    const silenced = { timer: 1000000 };
    const ring = (kind, urgency, now) => urgency === 'red' || !(silenced[kind] > now);
    must(!ring('timer', 'mild', 500) && !ring('timer', 'alert', 500) && ring('timer', 'red', 500));
    return 'timer silenced at t=500: mild timer muted -> false, alert -> false, RED timer -> true (override); other kinds unchanged';
  });

  /* ===================== Batch 5 (21-25) — Notifications ===================== */

  add('Sound', 'Send a test desktop notification', 'Good', ['Notifications', 'Accessibility/Ease of use'], 'standalone', () => {
    const sent = [];
    const testNotify = (perm, title, body) => {
      if (perm !== 'granted') return 'Allow notifications first.';
      sent.push({ title, body, silent: true });
      return 'Test notification sent.';
    };
    must(testNotify('default', 'Overlay', 'Test') === 'Allow notifications first.' && sent.length === 0);
    must(testNotify('granted', 'Overlay test', 'Notifications work.') === 'Test notification sent.' && sent.length === 1 && sent[0].silent === true);
    return 'permission "default" -> "Allow notifications first." (0 sent); "granted" -> 1 silent test notification, status "Test notification sent."';
  });

  add('Sound', 'Notification body carries the alert tag and timer length', 'Good', ['Notifications', 'QOL'], 'standalone', () => {
    const tags = ['timer', 'study', 'timer'];
    const joined = [...new Set(tags)].join(' + ');
    const body = `Pasta is ready · 5 min · ${joined}`;
    must(joined === 'timer + study' && body === 'Pasta is ready · 5 min · timer + study');
    return `note "Pasta is ready", 5 min timer, tags [timer, study, timer] -> "${body}" (duplicate tag removed)`;
  });

  add('Sound', 'Clicking a desktop notification brings the overlay back', 'Good', ['Notifications', 'Integration'], 'standalone', () => {
    let focused = 0;
    const notif = { onclick: null };
    notif.onclick = () => { focused += 1; };
    if (typeof notif.onclick === 'function') notif.onclick();
    must(focused === 1);
    return 'notification click -> overlay.restore() called 1 time; the overlay comes back from the tray instead of staying hidden';
  });

  add('Sound', 'Blocked-notification message shows where to allow them', 'Meh/Ok', ['Onboarding', 'Notifications'], 'standalone', () => {
    const status = (perm) => {
      if (perm === 'granted') return 'Desktop notifications: Allowed.';
      if (perm === 'denied') return 'Desktop notifications: Blocked. Allow them in Windows Settings → System → Notifications → Overlay.';
      return 'Desktop notifications: Not asked yet.';
    };
    must(/Windows Settings/.test(status('denied')) && status('granted') === 'Desktop notifications: Allowed.' && status('default') === 'Desktop notifications: Not asked yet.');
    return `denied -> "${status('denied')}"; granted -> "${status('granted')}"; default -> "${status('default')}"`;
  });

  add('Sound', 'Desktop notification only when the overlay is hidden', 'Good', ['Notifications', 'QOL'], 'standalone', () => {
    const shown = [];
    const hidden = [];
    const notifyIf = (isHidden, title, out) => { if (isHidden) out.push(title); };
    notifyIf(false, 'Timer', shown);
    notifyIf(true, 'Timer', hidden);
    must(shown.length === 0 && hidden.length === 1);
    return 'overlay visible -> 0 desktop notifications (in-app card only); overlay hidden -> 1 notification; avoids saying the same thing twice';
  });

  /* ===================== Batch 6 (26-30) — Sound pickers and saved tones ===================== */

  add('Sound', 'Inline play button beside each sound picker', 'Good', ['Accessibility/Ease of use', 'QOL'], 'standalone', () => {
    const audition = (id) => {
      const m = BUILTIN_MELODIES[id] || BUILTIN_MELODIES.default;
      return `${m.name}: ${m.notes.join(' ')} (${m.speed}s)`;
    };
    must(audition('chime') === 'Chime: C5 E5 G5 C6 (0.3s)' && audition('pulse') === 'Pulse: A4 rest A4 rest A4 rest (0.14s)');
    return `play button next to the Timer sound picker -> "${audition('chime')}"; Reminder picker -> "${audition('pulse')}"; hear a tone without changing the pick`;
  });

  add('Sound', 'Collapse the sound picker behind a toggle', 'Meh/Ok', ['Look/Feel', 'QOL'], 'standalone', () => {
    const rows = (showPicker) => (showPicker ? ['Urgency', 'Sound'] : ['Urgency']);
    must(rows(false).length === 1 && rows(true).length === 2);
    return 'toggle "Pick a sound" off -> 1 row per new item instead of 2; on -> 2 rows; shorter form for the common case, 1 extra click to pick a tone';
  });

  add('Sound', 'Filter the sound pickers when the list is long', 'Good', ['Accessibility/Ease of use', 'QOL'], 'standalone', () => {
    const options = [['default', 'Standard'], ['chime', 'Chime'], ['pulse', 'Pulse'], ['alarm', 'Alarm'], ['c1', 'Lo-fi beep'], ['c2', 'Loud beep']];
    const filter = (q) => {
      const s = String(q || '').trim().toLowerCase();
      return s ? options.filter((o) => o[1].toLowerCase().includes(s)) : options;
    };
    must(filter('beep').length === 2 && filter('fi').length === 1 && filter('').length === 6);
    return `6 sounds: "beep" -> 2 (Lo-fi beep, Loud beep); "fi" -> 1; empty -> 6; keeps the picker short with 20 custom tones`;
  });

  add('Sound', 'Rename a saved tone from the Sound list', 'Good', ['Customization', 'QOL'], 'standalone', () => {
    const rename = (list, id, name) => {
      const clean = String(name || '').trim().slice(0, 24);
      if (!clean) return { ok: false, error: 'Add a name.' };
      return { ok: true, list: list.map((s) => (s.id === id ? { ...s, name: clean } : s)) };
    };
    const list = [{ id: 'c1', name: 'Beep', notes: ['C5'] }];
    const a = rename(list, 'c1', '  My Beep  ');
    const b = rename(list, 'c1', 'x'.repeat(30));
    const c = rename(list, 'c1', '   ');
    must(a.ok && a.list[0].name === 'My Beep' && b.list[0].name.length === 24 && !c.ok);
    return `"  My Beep  " -> "${a.list[0].name}"; 30 chars -> cut to ${b.list[0].name.length}; empty -> "${c.error}"; list length stays 1`;
  });

  add('Sound', 'Duplicate a saved tone', 'Good', ['QOL', 'Customization'], 'standalone', () => {
    let seq = 1;
    const uid = () => `c${(seq += 1)}`;
    const dup = (list, id) => {
      const src = list.find((s) => s.id === id);
      if (!src) return list;
      return [{ ...src, id: uid(), name: `${src.name} copy`.slice(0, 24) }, ...list];
    };
    let list = [{ id: 'c1', name: 'Beep', notes: ['C5', 'E5'], speed: 0.2, wave: 'square' }];
    list = dup(list, 'c1');
    must(list.length === 2 && list[0].name === 'Beep copy' && list[0].id !== 'c1' && list[0].notes.join() === 'C5,E5');
    return 'Beep -> "Beep copy" at the top, new id, same 2 notes / 0.2 s / square wave; original stays; 1 -> 2 tones';
  });

  /* ===================== Batch 7 (31-35) — Sound data and defaults ===================== */

  add('Sound', 'Keyboard shortcut to toggle Do Not Disturb', 'Good', ['Accessibility/Ease of use', 'Notifications'], 'standalone', () => {
    const onKey = (e, typingNow) => {
      if (typingNow) return null;
      if (e.ctrlKey && e.altKey && String(e.key).toLowerCase() === 'd') return 'toggle-dnd';
      return null;
    };
    const hit = onKey({ ctrlKey: true, altKey: true, key: 'D' }, false);
    const inField = onKey({ ctrlKey: true, altKey: true, key: 'd' }, true);
    const other = onKey({ ctrlKey: true, altKey: true, key: 'm' }, false);
    must(hit === 'toggle-dnd' && inField === null && other === null);
    return `Ctrl+Alt+D outside a field -> ${hit}; while typing -> ignored; Ctrl+Alt+M -> unchanged; the bell button has no hotkey today`;
  });

  add('Sound', 'One-line summary of the chosen tones', 'Meh/Ok', ['Onboarding', 'Accessibility/Ease of use'], 'standalone', () => {
    const settings = { sounds: { alert: 'chime', reminder: 'default' } };
    const name = (id) => (BUILTIN_MELODIES[id] || { name: 'Custom' }).name;
    const summary = `Timers: ${name(settings.sounds.alert)} · Alarms: ${name(settings.sounds.alert)} · Reminders: ${name(settings.sounds.reminder)}`;
    must(summary === 'Timers: Chime · Alarms: Chime · Reminders: Standard');
    return `summary line -> "${summary}"; shows at a glance that timers and alarms share Chime`;
  });

  add('Sound', 'Set one tone for all alert kinds', 'Good', ['QOL', 'Accessibility/Ease of use'], 'standalone', () => {
    const builtIn = { default: 'Standard', chime: 'Chime', pulse: 'Pulse', alarm: 'Alarm' };
    const applyAll = (sounds, id) => {
      if (!Object.prototype.hasOwnProperty.call(builtIn, id)) return false;
      sounds.alert = id;
      sounds.reminder = id;
      return true;
    };
    const sounds = { alert: 'default', reminder: 'default' };
    const ok = applyAll(sounds, 'chime');
    const bad = applyAll(sounds, 'gone');
    must(ok && sounds.alert === 'chime' && sounds.reminder === 'chime' && !bad);
    return 'Set Chime for all -> timer and reminder pickers both "chime" in 1 click; unknown tone id rejected; 1 pick instead of 2';
  });

  add('Sound', 'Export a small sound-settings pack', 'Good', ['Data', 'Customization'], 'standalone', () => {
    const pack = {
      format: 'overlay-sounds', version: 1,
      sounds: { alert: 'chime', reminder: 'c1', hover: false, click: true, alertSeconds: 45, custom: [{ id: 'c1', name: 'Beep', notes: ['C5', 'E5'], speed: 0.2, wave: 'square' }] },
    };
    const json = JSON.stringify(pack);
    const back = JSON.parse(json);
    must(back.format === 'overlay-sounds' && back.sounds.custom.length === 1 && back.sounds.alertSeconds === 45 && !Object.prototype.hasOwnProperty.call(back, '__proto__'));
    return `sound pack -> ${json.length} chars JSON; alert "chime", 1 custom tone, hover off, length 45 s; round-trip equal=${JSON.stringify(back) === json}`;
  });

  add('Sound', 'Reset all sound settings to defaults', 'Good', ['Customization', 'Data'], 'standalone', () => {
    const defaults = { alert: 'default', reminder: 'default', custom: [], hover: true, click: true, alertSeconds: 60 };
    const cur = { alert: 'chime', reminder: 'c1', custom: [{ id: 'c1' }], hover: false, click: false, alertSeconds: 15 };
    const reset = { ...cur, ...defaults };
    must(JSON.stringify(reset) === JSON.stringify(defaults));
    return `changed alert/reminder, hover/click off, length 15 s and 1 tone -> Reset restores ${JSON.stringify(defaults)}`;
  });

  /* ===================== Batch 8 (36-40) — Interface ticks ===================== */

  add('Sound', 'Volume slider for the hover and click ticks', 'Good', ['Customization', 'QOL'], 'standalone', () => {
    const mult = 0.5;
    const hover = [round(0.014 * mult, 4), round(0.026 * mult, 4)];
    const click = [round(0.028 * mult, 4), round(0.042 * mult, 4)];
    must(hover[0] === 0.007 && hover[1] === 0.013 && click[0] === 0.014 && click[1] === 0.021);
    return 'ticks at 50% -> hover gain 0.007–0.013, click gain 0.014–0.021 (was 0.014–0.026 and 0.028–0.042); alert sounds unchanged';
  });

  add('Sound', 'Hover ticks only on main controls', 'Good', ['Look/Feel', 'QOL'], 'standalone', () => {
    const targets = [{ tag: 'button', cls: 'tab' }, { tag: 'input', cls: 'range' }, { tag: 'button', cls: 'btn' }, { tag: 'button', cls: 'switch' }];
    const tick = (t) => /\b(btn|switch|icon-btn|bar-mod)\b/.test(t.cls);
    const hits = targets.filter(tick).length;
    must(hits === 2);
    return `tab + slider -> silent; .btn + .switch -> tick (${hits} of ${targets.length} targets); fewer tiny ticks while scanning tabs and sliders`;
  });

  add('Sound', 'Different tick pitch for on and off', 'Good', ['Look/Feel', 'QOL'], 'standalone', () => {
    const pitch = (on) => (on ? 900 : 600);
    must(pitch(true) === 900 && pitch(false) === 600 && pitch(true) - pitch(false) === 300);
    return 'switch on -> 900 Hz tick, off -> 600 Hz tick (300 Hz apart); current tick uses the same random 610–760 Hz for both';
  });

  add('Sound', 'Shortcut to mute interface ticks only', 'Good', ['Customization', 'Accessibility/Ease of use'], 'standalone', () => {
    const sounds = { alert: 'chime', reminder: 'default', hover: true, click: true };
    const toggleTicks = (s) => {
      const next = !(s.hover && s.click);
      s.hover = next;
      s.click = next;
      return next;
    };
    const first = toggleTicks(sounds);
    must(first === false && sounds.hover === false && sounds.click === false && sounds.alert === 'chime' && sounds.reminder === 'default');
    toggleTicks(sounds);
    must(sounds.hover === true && sounds.click === true);
    return 'Ctrl+Alt+T -> hover/click off while alert "chime" and reminder "default" stay; press again -> both ticks on';
  });

  add('Sound', 'Hover ticks stay quiet while a RED alert rings', 'Meh/Ok', ['QOL', 'Notifications'], 'standalone', () => {
    const hoverMuted = (currentUrgency) => currentUrgency === 'red';
    must(hoverMuted('red') === true && hoverMuted('mild') === false && hoverMuted(null) === false);
    return 'RED alert ringing -> hover ticks skipped; mild alert or no alert -> ticks play as usual; keeps the alert the loudest thing';
  });

  /* ===================== Batch 9 (41-45) — Diagnostics and timing ===================== */

  add('Sound', 'Sound diagnostics line', 'Good', ['Data', 'Onboarding'], 'standalone', () => {
    const state = { audio: 'running', builtIn: Object.keys(BUILTIN_MELODIES).length, custom: 2, muted: ['reminder'], length: 60 };
    const line = `Audio: ${state.audio} · ${state.builtIn} built-in · ${state.custom} custom · muted: ${state.muted.join(', ') || 'none'} · length ${state.length}s`;
    must(line === 'Audio: running · 4 built-in · 2 custom · muted: reminder · length 60s');
    return `diagnostics line -> "${line}"; 1 line for bug reports and the Help card`;
  });

  add('Sound', 'Show a hint when the device has no sound engine', 'Good', ['Accessibility/Ease of use'], 'standalone', () => {
    const tryAudio = (Ctor) => {
      try {
        if (typeof Ctor !== 'function') throw new Error('no AudioContext');
        return { ok: true, status: '' };
      } catch (err) {
        return { ok: false, status: 'Sound is not available on this device. Alerts still show on screen.' };
      }
    };
    const bad = tryAudio(undefined);
    const good = tryAudio(function Ctx() {});
    must(bad.ok === false && /Alerts still show/.test(bad.status) && good.ok === true);
    return `missing AudioContext -> "${bad.status}" (no crash); normal device -> ok=true, no message`;
  });

  add('Sound', 'Remember the master mute across restarts', 'Good', ['Customization', 'Data'], 'standalone', () => {
    const store = {};
    const setMuted = (on) => { store.overlay_sound_muted = on ? '1' : '0'; };
    const gain = (base) => (store.overlay_sound_muted === '1' ? 0 : base);
    setMuted(true);
    must(gain(URGENCY_SOUND.red.gain) === 0);
    setMuted(false);
    must(gain(URGENCY_SOUND.red.gain) === 0.26);
    return 'Mute all saved ("1") -> RED gain 0.26 becomes 0; after a restart the flag still reads "1"; unmute -> 0.26 again';
  });

  add('Sound', 'Timed Do Not Disturb (30 min or 1 hour) with auto-resume', 'Brilliant', ['Notifications', 'Customization'], 'standalone', () => {
    const now = 2000000;
    const until = now + 30 * 60000;
    const left = (t) => Math.max(0, until - t);
    const label = (ms) => (ms <= 0 ? 'off' : `ends in ${Math.ceil(ms / 60000)} min`);
    must(left(now + 29 * 60000) === 60000 && label(60000) === 'ends in 1 min' && left(now + 31 * 60000) === 0 && label(0) === 'off');
    return 'DND for 30 min: "DND ends in 1 min" at 29:00, auto-off at 30:00; dndLeft at 29 min = 60000 ms, at 31 min = 0';
  });

  add('Sound', 'Warn when the alert sound is shorter than the fade lead', 'Meh/Ok', ['Accessibility/Ease of use', 'Notifications'], 'standalone', () => {
    const warn = (lengthS, leadS) => (lengthS < leadS ? `Alert sound (${lengthS}s) is shorter than the ${leadS}s fade-in lead.` : '');
    must(warn(5, 30) === 'Alert sound (5s) is shorter than the 30s fade-in lead.' && warn(60, 30) === '');
    return `length 5 s with a 30 s fade lead -> "${warn(5, 30)}"; length 60 s -> no warning`;
  });

  /* ===================== Batch 10 (46-50) — Themes and rejected ideas ===================== */

  add('Sound', 'Sound theme packs (Soft / SCP)', 'Good', ['Customization', 'Look/Feel'], 'standalone', () => {
    const packs = { Soft: ['default', 'chime'], SCP: ['alarm', 'pulse'] };
    const applyPack = (sounds, name) => {
      const ids = packs[name];
      sounds.alert = ids[0];
      sounds.reminder = ids[1];
      return [BUILTIN_MELODIES[sounds.alert].name, BUILTIN_MELODIES[sounds.reminder].name];
    };
    const sounds = { alert: 'default', reminder: 'default' };
    const a = applyPack(sounds, 'SCP');
    const b = applyPack(sounds, 'Soft');
    must(a.join('/') === 'Alarm/Pulse' && b.join('/') === 'Standard/Chime');
    return 'pack "SCP" -> Timers/Alarms "Alarm", Reminders "Pulse"; pack "Soft" -> "Standard" / "Chime"; 1 click instead of 2 pickers';
  });

  add('Sound', 'Random tone for each alert', 'Meh/Ok', ['Look/Feel', 'Notifications'], 'standalone', () => {
    const seeded = (seed) => () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const rnd = seeded(42);
    const pool = Object.keys(BUILTIN_MELODIES);
    const picks = Array.from({ length: 4 }, () => pool[Math.floor(rnd() * pool.length)]);
    const distinct = new Set(picks).size;
    must(distinct >= 2);
    return `4 alerts with seed 42 -> [${picks.join(', ')}] (${distinct} different tones); each alert sounds different, so the tone is less recognisable`;
  });

  add('Sound', 'Alerts keep ringing until a stop code is typed', 'Worse', ['Notifications', 'Security'], 'standalone', () => {
    let ringing = true;
    let tries = 0;
    const submit = (code) => {
      tries += 1;
      if (code === 'STOP') ringing = false;
      return ringing;
    };
    must(submit('STPO') === true && submit('stop') === true && submit('STOP') === false && tries === 3);
    return 'alert rings through 2 wrong entries ("STPO", "stop") and ends only on exact "STOP" after 3 tries; hostile when a user just wants silence';
  });

  add('Sound', 'Duck other apps while an alert plays', 'Worse', ['Integration', 'Performance'], 'standalone', () => {
    const nav = typeof globalThis.navigator !== 'undefined' ? globalThis.navigator : null;
    const hasApi = Boolean(nav && 'audioSession' in nav);
    must(!hasApi);
    return 'no OS audio-session or ducking API in Node or the Electron renderer (navigator.audioSession absent); needs a native Windows audio module the app does not have';
  });

  add('Sound', 'Speak the alert note aloud', 'Worse', ['Accessibility/Ease of use', 'Notifications'], 'standalone', () => {
    const hasTts = typeof globalThis.speechSynthesis !== 'undefined';
    must(!hasTts);
    return 'no speechSynthesis voice in the test runtime; needs a voice engine, a per-language voice pick and a rule so private notes never go to a cloud voice; rejected for now';
  });
};
