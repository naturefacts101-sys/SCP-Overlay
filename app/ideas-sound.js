'use strict';

/* Overlay 2.23 Good/Great ideas add-on: Sound + Tones.
   Runs after app.js. Ports the 31 ideas from the 2.23 prototype round that
   scored under 25% overlap with the app (Sound 16, Tones 15; the "Replay sound
   button on the alert card" Sound idea is handled by the Alerts add-on).

   ELECTRON NEEDS: none. Desktop notifications use the existing renderer
   Notification API and window.overlay.restore; sound packs and tone files use
   window.overlay.exportData with a Blob download fallback. The alert card and
   fade card windows keep their own look and playback; volumes, fade-out and
   ramp-up apply to the main-window alert sound engine (app/app-alerts.js).

   Pure helpers are on window.OverlayIdeasSound. UI and audio hooks run only in
   the browser, so Node tests can load this file with a window stub. Side data
   lives under overlay_ideas_v1_sound_prefs and overlay_ideas_v1_sound_tone_meta. */
(function () {
  const HAS_DOM = typeof document !== 'undefined';
  const OI = typeof window !== 'undefined' ? window.OverlayIdeasKit : null;

  /* The app's exact playable note set (NOTE_KEYS in app-core.js). */
  const NOTE_NAMES = ['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4', 'C5', 'D5', 'E5', 'G5', 'A5', 'C6'];
  const NOTE_HZ = { C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392, A4: 440, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880, C6: 1046.5 };
  const WAVE_TYPES = ['sine', 'square', 'triangle', 'sawtooth'];
  const MAX_TONES = 20;
  const MAX_NOTES = 64;
  const SHARE_PREFIX = 'OVTONE1.';
  const PREF_KEY = 'sound_prefs';
  const TONE_META_KEY = 'sound_tone_meta';
  const DEFAULT_PREFS = {
    master: 100,
    volumes: { timer: 100, alarm: 100, reminder: 100 },
    ticks: { hover: 100, click: 100 },
    fadeOut: true,
    rampUp: true,
    leadSound: '',
    notifyHiddenOnly: true,
  };
  const DEFAULT_SOUND_SETTINGS = { alert: 'default', reminder: 'default', alertSeconds: 60, hover: true, click: true };

  function clamp(n, lo, hi) {
    const v = Number(n);
    if (!Number.isFinite(v)) return lo;
    return Math.min(hi, Math.max(lo, v));
  }
  function isObj(v) {
    return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
  }
  function copyObj(v) {
    return JSON.parse(JSON.stringify(v));
  }
  function pct5(value, fallback) {
    const n = Number(value);
    if (!Number.isFinite(n)) return fallback;
    return clamp(Math.round(n / 5) * 5, 0, 100);
  }

  /* ---------- preferences ---------- */
  function normalizePrefs(raw) {
    const src = isObj(raw) ? raw : {};
    const volumes = isObj(src.volumes) ? src.volumes : {};
    const ticks = isObj(src.ticks) ? src.ticks : {};
    return {
      master: pct5(src.master, 100),
      volumes: { timer: pct5(volumes.timer, 100), alarm: pct5(volumes.alarm, 100), reminder: pct5(volumes.reminder, 100) },
      ticks: { hover: pct5(ticks.hover, 100), click: pct5(ticks.click, 100) },
      fadeOut: src.fadeOut !== false,
      rampUp: src.rampUp !== false,
      leadSound: typeof src.leadSound === 'string' ? src.leadSound.trim().slice(0, 64) : '',
      notifyHiddenOnly: src.notifyHiddenOnly !== false,
    };
  }

  /* How loud one alert note should be: master x per-kind x saved-tone loudness. */
  function scaleFor(prefs, kind, loudness) {
    const p = normalizePrefs(prefs);
    const loud = clamp(Number.isFinite(Number(loudness)) ? Number(loudness) : 100, 50, 150) / 100;
    let scale = (p.master / 100) * loud;
    if (kind && Object.prototype.hasOwnProperty.call(p.volumes, kind)) scale *= p.volumes[kind] / 100;
    return clamp(scale, 0, 1.5);
  }
  function tickScale(prefs, which) {
    const p = normalizePrefs(prefs);
    if (which !== 'hover' && which !== 'click') return 1;
    return clamp(p.ticks[which] / 100, 0, 1);
  }

  /* Gentle start over the first 3 s, optional fade in the last 2 s of an alert. */
  function envelopeAt(now, start, until, prefs) {
    const p = normalizePrefs(prefs);
    const t = Number(now);
    let k = 1;
    if (p.rampUp && Number.isFinite(Number(start)) && Number.isFinite(Number(until)) && Number(until) > Number(start)) {
      const elapsed = t - Number(start);
      if (elapsed < 3000) k *= 0.35 + 0.65 * clamp(elapsed / 3000, 0, 1);
    }
    if (p.fadeOut && Number.isFinite(Number(until)) && Number(until) > 0) {
      const left = Number(until) - t;
      if (left < 2000) k *= clamp(left / 2000, 0, 1);
    }
    return clamp(k, 0, 1);
  }

  /* ---------- notes, chords, transpose ---------- */
  function noteKey(value) {
    if (value === 'rest') return 'rest';
    if (typeof value === 'string' && Object.prototype.hasOwnProperty.call(NOTE_HZ, value)) return value;
    if (typeof value === 'number' && Number.isFinite(value) && value >= 20 && value <= 20000) {
      let best = 'rest';
      let diff = Infinity;
      NOTE_NAMES.forEach((name) => {
        const d = Math.abs(NOTE_HZ[name] - value);
        if (d < diff) {
          diff = d;
          best = name;
        }
      });
      return best;
    }
    return null;
  }
  function trimTrailingRests(notes) {
    const out = Array.isArray(notes) ? notes.slice() : [];
    while (out.length && out[out.length - 1] === 'rest') out.pop();
    return out;
  }
  function allRests(notes) {
    if (!Array.isArray(notes) || !notes.length) return true;
    return notes.every((note) => note === 'rest' || !Object.prototype.hasOwnProperty.call(NOTE_HZ, note));
  }
  function doubleStep(notes, index, maxLen = 64) {
    const out = Array.isArray(notes) ? notes.slice() : [];
    if (!Number.isInteger(index) || index < 0 || index >= out.length || out.length >= maxLen) return out;
    out.splice(index + 1, 0, out[index]);
    return out;
  }
  function shiftChordsForInsert(chords, index) {
    const out = {};
    if (!isObj(chords) || !Number.isInteger(index) || index < 0) return out;
    Object.keys(chords).forEach((key) => {
      const at = Number(key);
      if (!Number.isInteger(at) || at < 0) return;
      if (at > index) out[String(at + 1)] = chords[key];
      else if (at === index) {
        out[String(at)] = chords[key];
        out[String(at + 1)] = chords[key];
      } else out[String(at)] = chords[key];
    });
    return out;
  }
  function transposeNote(note, dir) {
    const key = noteKey(note);
    if (!key || key === 'rest') return note;
    const target = NOTE_HZ[key] * (Number(dir) < 0 ? 0.5 : 2);
    let best = key;
    let diff = Infinity;
    NOTE_NAMES.forEach((name) => {
      const d = Math.abs(NOTE_HZ[name] - target);
      if (d < diff) {
        diff = d;
        best = name;
      }
    });
    return best;
  }
  function transposeNotes(notes, dir) {
    return (Array.isArray(notes) ? notes : []).map((note) => (note === 'rest' ? 'rest' : transposeNote(note, dir)));
  }
  function transposeChords(chords, dir) {
    const out = {};
    if (!isObj(chords)) return out;
    Object.keys(chords).forEach((key) => {
      const next = transposeNote(chords[key], dir);
      if (Object.prototype.hasOwnProperty.call(NOTE_HZ, next)) out[key] = next;
    });
    return out;
  }
  function cleanChords(chords, notes) {
    const out = {};
    const list = Array.isArray(notes) ? notes : [];
    if (!isObj(chords)) return out;
    Object.keys(chords).forEach((key) => {
      const at = Number(key);
      const val = chords[key];
      if (!Number.isInteger(at) || at < 0 || at >= list.length) return;
      const main = list[at];
      if (main === 'rest' || !Object.prototype.hasOwnProperty.call(NOTE_HZ, main)) return;
      if (val === 'rest' || !Object.prototype.hasOwnProperty.call(NOTE_HZ, val) || val === main) return;
      out[String(at)] = val;
    });
    const sorted = {};
    Object.keys(out)
      .map(Number)
      .sort((a, b) => a - b)
      .forEach((at) => {
        sorted[String(at)] = out[String(at)];
      });
    return sorted;
  }
  function withChord(chords, index, note, notes) {
    const next = isObj(chords) ? Object.assign({}, chords) : {};
    const list = Array.isArray(notes) ? notes : [];
    if (!Number.isInteger(index) || index < 0 || index >= list.length) return cleanChords(next, list);
    if (!note) delete next[String(index)];
    else next[String(index)] = note;
    return cleanChords(next, list);
  }

  /* ---------- tone metadata (loudness, vibrato, chords) ---------- */
  function normalizeToneMeta(raw, notes) {
    const src = isObj(raw) ? raw : {};
    const n = Number(src.loudness);
    const loudness = Number.isFinite(n) ? clamp(Math.round(n / 5) * 5, 50, 150) : 100;
    return { loudness, vibrato: src.vibrato === true, chords: cleanChords(src.chords, Array.isArray(notes) ? notes : []) };
  }
  function isPlainToneMeta(meta) {
    const m = isObj(meta) ? meta : {};
    const n = Number(m.loudness);
    const loudness = Number.isFinite(n) ? clamp(Math.round(n / 5) * 5, 50, 150) : 100;
    return loudness === 100 && m.vibrato !== true && !(isObj(m.chords) && Object.keys(m.chords).length);
  }

  /* ---------- waveform preview ---------- */
  function waveSample(wave, phase) {
    const p = phase - Math.floor(phase);
    if (wave === 'square') return p < 0.5 ? 1 : -1;
    if (wave === 'triangle') return p < 0.25 ? p * 4 : p < 0.75 ? 2 - p * 4 : p * 4 - 4;
    if (wave === 'sawtooth') return p * 2 - 1;
    return Math.sin(p * Math.PI * 2);
  }
  function waveformPath(wave, width = 56, height = 20, cycles = 2, samples = 48) {
    const w = WAVE_TYPES.includes(wave) ? wave : 'sine';
    const W = Number(width) > 0 ? Number(width) : 56;
    const H = Number(height) > 0 ? Number(height) : 20;
    const C = Math.max(1, Number(cycles) || 2);
    const N = clamp(Math.floor(Number(samples) || 48), 8, 200);
    const mid = H / 2;
    const amp = Math.max(1, H / 2 - 1.5);
    const parts = [];
    for (let i = 0; i <= N; i += 1) {
      const x = (i / N) * W;
      const y = mid - waveSample(w, (i / N) * C) * amp;
      parts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    return parts.join(' ');
  }

  /* ---------- tone data checks, names, imports ---------- */
  function validToneData(raw) {
    if (!isObj(raw) || !Array.isArray(raw.notes)) return null;
    const notes = raw.notes.slice(0, MAX_NOTES).map((note) => noteKey(note) || 'rest');
    if (!notes.length || allRests(notes)) return null;
    const name = String(raw.name == null ? '' : raw.name).trim().slice(0, 24) || 'Tone';
    const speed = clamp(Number(raw.speed) || 0.2, 0.08, 1);
    const wave = WAVE_TYPES.includes(raw.wave) ? raw.wave : 'sine';
    return { name, notes, speed, wave };
  }
  function uniqueToneName(base, names, max = 24) {
    const list = (Array.isArray(names) ? names : []).map((n) => String(n || '').toLowerCase());
    const root = (String(base == null ? '' : base).trim() || 'Tone').slice(0, max);
    if (!list.includes(root.toLowerCase())) return root;
    for (let n = 2; n < 1000; n += 1) {
      const suffix = ` ${n}`;
      const cut = root.slice(0, Math.max(1, max - suffix.length)).trimEnd() + suffix;
      if (!list.includes(cut.toLowerCase())) return cut;
    }
    return root.slice(0, max);
  }
  function duplicateToneData(src, existing, newId) {
    const data = validToneData(src);
    if (!data) return null;
    const names = (Array.isArray(existing) ? existing : []).map((tone) => tone && tone.name);
    return {
      id: newId || `tone-${Date.now().toString(36)}`,
      name: uniqueToneName(`${data.name} copy`, names),
      notes: data.notes.slice(),
      speed: data.speed,
      wave: data.wave,
    };
  }
  function reorderTones(list, id, dir) {
    const out = (Array.isArray(list) ? list : []).slice();
    const from = out.findIndex((tone) => tone && tone.id === id);
    const to = from + (Number(dir) < 0 ? -1 : 1);
    if (from < 0 || to < 0 || to >= out.length) return out;
    const tmp = out[from];
    out[from] = out[to];
    out[to] = tmp;
    return out;
  }
  function importToneList(existingNames, incoming, max = MAX_TONES) {
    const taken = (Array.isArray(existingNames) ? existingNames : []).map((n) => String(n || ''));
    const room = Math.max(0, max - taken.length);
    const accepted = [];
    let skipped = 0;
    (Array.isArray(incoming) ? incoming : []).forEach((item) => {
      const rawTone = item && item.tone ? item.tone : item;
      const data = validToneData(rawTone);
      if (!data || accepted.length >= room) {
        skipped += 1;
        return;
      }
      const name = uniqueToneName(data.name, taken);
      taken.push(name);
      accepted.push({ name, notes: data.notes, speed: data.speed, wave: data.wave, meta: normalizeToneMeta(item && item.meta, data.notes) });
    });
    return { accepted, skipped, full: accepted.length < (Array.isArray(incoming) ? incoming.length : 0) && taken.length >= max };
  }

  /* ---------- base64url for share codes ---------- */
  function toBase64Url(text) {
    const str = String(text == null ? '' : text);
    let b64 = '';
    if (typeof Buffer !== 'undefined' && Buffer && typeof Buffer.from === 'function') {
      b64 = Buffer.from(str, 'utf8').toString('base64');
    } else {
      const bytes = new TextEncoder().encode(str);
      let bin = '';
      for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
      b64 = btoa(bin);
    }
    return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function fromBase64Url(code) {
    const clean = String(code == null ? '' : code).trim();
    const padded = clean.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (clean.length % 4)) % 4);
    if (typeof Buffer !== 'undefined' && Buffer && typeof Buffer.from === 'function') return Buffer.from(padded, 'base64').toString('utf8');
    const bin = atob(padded);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  function encodeToneShare(tone, meta) {
    const data = validToneData(tone);
    if (!data) return '';
    const payload = { n: data.name, o: data.notes, s: Math.round(data.speed * 1000) / 1000, w: data.wave };
    const m = normalizeToneMeta(meta, data.notes);
    if (m.loudness !== 100) payload.l = m.loudness;
    if (m.vibrato) payload.v = 1;
    if (Object.keys(m.chords).length) payload.c = m.chords;
    return SHARE_PREFIX + toBase64Url(JSON.stringify(payload));
  }
  function decodeToneShare(code) {
    const text = String(code == null ? '' : code).trim();
    if (!text) return { ok: false, error: 'Paste a tone share code first.' };
    if (!text.startsWith(SHARE_PREFIX)) return { ok: false, error: 'That is not an Overlay tone share code.' };
    let payload;
    try {
      payload = JSON.parse(fromBase64Url(text.slice(SHARE_PREFIX.length)));
    } catch (err) {
      return { ok: false, error: 'That share code is damaged.' };
    }
    if (!isObj(payload) || !Array.isArray(payload.o)) return { ok: false, error: 'That share code is damaged.' };
    const notes = payload.o.slice(0, MAX_NOTES).map((note) => noteKey(note) || 'rest');
    if (!notes.length || allRests(notes)) return { ok: false, error: 'The tone has no notes.' };
    const data = validToneData({ name: payload.n, notes, speed: payload.s, wave: payload.w });
    if (!data) return { ok: false, error: 'The tone has no notes.' };
    return { ok: true, tone: data, meta: normalizeToneMeta({ loudness: payload.l, vibrato: payload.v === 1 || payload.v === true, chords: payload.c }, data.notes) };
  }

  /* ---------- tone files ---------- */
  function buildTonesFile(tones, meta) {
    const list = (Array.isArray(tones) ? tones : []).map((tone) => {
      const data = validToneData(tone);
      if (!data) return null;
      const entry = { name: data.name, notes: data.notes, speed: data.speed, wave: data.wave };
      const m = normalizeToneMeta(meta && tone && tone.id ? meta[tone.id] : null, data.notes);
      if (m.loudness !== 100 || m.vibrato || Object.keys(m.chords).length) entry.meta = m;
      return entry;
    }).filter(Boolean);
    return JSON.stringify({ format: 'overlay-tones', version: 1, savedAt: new Date().toISOString(), tones: list }, null, 2);
  }
  function parseTonesFile(input) {
    let obj = input;
    if (typeof input === 'string') {
      try {
        obj = JSON.parse(input);
      } catch (err) {
        return { ok: false, tones: [], skipped: 0, error: 'That file is not valid JSON.' };
      }
    }
    if (!isObj(obj) || obj.format !== 'overlay-tones' || !Array.isArray(obj.tones)) {
      return { ok: false, tones: [], skipped: 0, error: 'That file is not an Overlay tone export.' };
    }
    const tones = [];
    let skipped = 0;
    obj.tones.slice(0, 200).forEach((entry) => {
      const data = validToneData(entry);
      if (!data) {
        skipped += 1;
        return;
      }
      tones.push({ tone: data, meta: normalizeToneMeta(entry.meta, data.notes) });
    });
    return { ok: true, tones, skipped, error: '' };
  }

  /* ---------- sound pickers, pack, reset, diagnostics, notifications ---------- */
  function filterSoundOptions(options, query) {
    const list = Array.isArray(options) ? options : [];
    const q = String(query == null ? '' : query).trim().toLowerCase();
    if (!q) return list.slice();
    return list.filter((pair) => {
      const value = String(Array.isArray(pair) ? pair[0] : pair == null ? '' : pair).toLowerCase();
      const label = String(Array.isArray(pair) ? pair[1] : '').toLowerCase();
      return label.includes(q) || value.includes(q);
    });
  }
  function patchSoundOptions(html) {
    return String(html == null ? '' : html).replace(/>Default sound</g, '>Default sound · Standard<');
  }
  function defaultSoundSettings() {
    return Object.assign({}, DEFAULT_SOUND_SETTINGS);
  }
  function resetSoundState(sounds) {
    const custom = sounds && Array.isArray(sounds.custom) ? sounds.custom.slice() : [];
    return Object.assign({}, DEFAULT_SOUND_SETTINGS, { custom });
  }
  function buildSoundPack(sounds, prefs) {
    const s = isObj(sounds) ? sounds : {};
    return JSON.stringify({
      format: 'overlay-sound-pack',
      version: 1,
      savedAt: new Date().toISOString(),
      prefs: normalizePrefs(prefs),
      sounds: {
        alert: typeof s.alert === 'string' ? s.alert : 'default',
        reminder: typeof s.reminder === 'string' ? s.reminder : 'default',
        alertSeconds: clamp(Number(s.alertSeconds) || 60, 5, 600),
        hover: s.hover !== false,
        click: s.click !== false,
      },
    }, null, 2);
  }
  function hasSoundEngine(win) {
    const w = win || (typeof window !== 'undefined' ? window : null);
    return Boolean(w && (w.AudioContext || w.webkitAudioContext));
  }
  function shouldNotifyDesktop(prefs, info) {
    const p = normalizePrefs(prefs);
    const state = isObj(info) ? info : {};
    if (state.permission !== 'granted') return false;
    if (!p.notifyHiddenOnly) return true;
    if (state.visible && state.focused) return false;
    return true;
  }
  function diagnosticsText(info, prefs) {
    const p = normalizePrefs(prefs);
    const state = isObj(info) ? info : {};
    const engine = state.engine ? `available${state.state ? ` (${state.state})` : ''}` : 'not available';
    const count = Math.max(0, Math.floor(Number(state.customCount) || 0));
    const parts = [
      `Audio engine: ${engine}.`,
      `Master ${p.master}%. Timer ${p.volumes.timer}%, alarm ${p.volumes.alarm}%, reminder ${p.volumes.reminder}%.`,
      `Ticks: hover ${p.ticks.hover}%, click ${p.ticks.click}%.`,
      count ? `${count} custom ${count === 1 ? 'tone' : 'tones'}.` : 'No custom tones.',
      state.notifications ? `Notifications: ${state.notifications}.` : '',
    ];
    return parts.filter(Boolean).join(' ');
  }
  function leadPlan(prefs, sounds, tones, meta) {
    const p = normalizePrefs(prefs);
    const lead = p.leadSound;
    if (!lead || lead === 'same') return null;
    if (lead === 'soft') {
      return { notes: ['C5', 'E5', 'G5'], speed: 0.3, wave: 'sine', gain: 0.05, meta: null };
    }
    const list = Array.isArray(tones) ? tones : [];
    const tone = list.find((item) => item && item.id === lead);
    if (!tone) return null;
    const data = validToneData(tone);
    if (!data) return null;
    return { notes: data.notes, speed: data.speed, wave: data.wave, gain: 0.06, meta: normalizeToneMeta(meta && meta[tone.id], data.notes) };
  }

  window.OverlayIdeasSound = {
    DEFAULT_PREFS,
    NOTE_NAMES,
    WAVE_TYPES,
    MAX_TONES,
    SHARE_PREFIX,
    normalizePrefs,
    scaleFor,
    tickScale,
    envelopeAt,
    noteKey,
    trimTrailingRests,
    allRests,
    doubleStep,
    shiftChordsForInsert,
    transposeNote,
    transposeNotes,
    transposeChords,
    cleanChords,
    withChord,
    normalizeToneMeta,
    isPlainToneMeta,
    waveformPath,
    validToneData,
    uniqueToneName,
    duplicateToneData,
    reorderTones,
    importToneList,
    encodeToneShare,
    decodeToneShare,
    buildTonesFile,
    parseTonesFile,
    filterSoundOptions,
    patchSoundOptions,
    defaultSoundSettings,
    resetSoundState,
    buildSoundPack,
    hasSoundEngine,
    shouldNotifyDesktop,
    diagnosticsText,
    leadPlan,
  };

  if (!HAS_DOM || !OI || typeof document.getElementById !== 'function') return;

  /* =====================================================================
     Browser section
     ===================================================================== */

  function $(id) {
    return document.getElementById(id);
  }
  function readToneMeta() {
    const raw = OI.read(TONE_META_KEY, {});
    return isObj(raw) ? raw : {};
  }
  function writeToneMeta() {
    OI.write(TONE_META_KEY, toneMeta);
  }
  function savePrefs() {
    OI.write(PREF_KEY, prefs);
  }
  function currentWave() {
    const sel = $('melodyWave');
    return sel && WAVE_TYPES.includes(sel.value) ? sel.value : 'sine';
  }
  function readDraftNotes() {
    const host = $('melodySteps');
    if (!host) return [];
    return Array.from(host.querySelectorAll('select')).map((sel) => sel.value);
  }
  function setToneStatus(text) {
    const el = $('soundStatus');
    if (el) el.textContent = String(text || '');
  }
  function setTransferStatus(text) {
    const el = $('oi-tones-transfer-status');
    if (el) el.textContent = String(text || '');
  }
  function setSoundMsg(text) {
    const el = $('oi-sound-msg');
    if (el) el.textContent = String(text || '');
  }
  function setSwitchOn(btn, on) {
    if (!btn) return;
    btn.classList.toggle('on', Boolean(on));
    btn.setAttribute('aria-pressed', String(Boolean(on)));
  }

  let prefs = normalizePrefs(OI.read(PREF_KEY, null));
  let toneMeta = readToneMeta();
  let soundFilter = '';
  let draftChords = {};
  let editorMeta = { loudness: 100, vibrato: false };
  let pendingTick = null;
  let pendingAlertKind = null;
  let lastAlertKind = 'timer';
  let pendingMeta = null;
  let pendingMetaAt = 0;
  let tail = null;
  let origPlayNote = null;
  let origPlayMelody = null;

  function pruneToneMeta() {
    const live = new Set((settings.sounds.custom || []).map((tone) => tone.id));
    let changed = false;
    Object.keys(toneMeta).forEach((id) => {
      if (!live.has(id)) {
        delete toneMeta[id];
        changed = true;
      }
    });
    if (changed) writeToneMeta();
  }
  function storeToneMeta(id, meta, notes) {
    const norm = normalizeToneMeta(meta, notes);
    if (isPlainToneMeta(norm)) delete toneMeta[id];
    else toneMeta[id] = norm;
    writeToneMeta();
  }
  function metaForTone(id, notes) {
    return normalizeToneMeta(toneMeta[id], notes);
  }

  /* ---------- audio hooks (wrapping app/app-alerts.js globals) ---------- */

  function kindFromAlert(kind, source) {
    if (source && source.type === 'alarm') return 'alarm';
    if ((source && source.type === 'reminder') || kind === 'reminder') return 'reminder';
    if (kind === 'alarm') return 'alarm';
    return 'timer';
  }

  function playVibratoNote(freq, duration, gainValue, wave) {
    if (!freq || !audio) return;
    const body = typeof document !== 'undefined' ? document.body : null;
    if (body && body.classList.contains('ov-dnd')) return;
    const at = audio.currentTime;
    const osc = audio.createOscillator();
    const lfo = audio.createOscillator();
    const lfoGain = audio.createGain();
    const gain = audio.createGain();
    osc.type = WAVE_TYPES.includes(wave) ? wave : 'sine';
    osc.frequency.setValueAtTime(freq, at);
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(5.5, at);
    lfoGain.gain.setValueAtTime(Math.max(2, freq * 0.015), at);
    lfo.connect(lfoGain).connect(osc.frequency);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, gainValue), at + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    osc.connect(gain).connect(audio.destination);
    osc.start(at);
    lfo.start(at);
    osc.stop(at + duration + 0.02);
    lfo.stop(at + duration + 0.02);
  }

  /* Full loop for tones with vibrato, plus chords and the alert envelope. */
  function playVibratoMelody(notes, speed, options) {
    if (typeof unlockAudio !== 'function') return;
    unlockAudio();
    const wave = WAVE_TYPES.includes(options.wave) ? options.wave : 'sine';
    const untilMs = Number(options.untilMs) || 0;
    const gain = clamp(Number(options.gain) || 0.11, 0.0006, 0.45);
    const pace = clamp(Number(options.pace) || 1, 0.4, 2);
    const token = ++soundToken;
    const step = clamp(Number(speed) || 0.2, 0.08, 1) * pace;
    const chordMap = options.chords || {};
    if (untilMs && untilMs > Date.now()) tail = { start: Date.now(), until: untilMs };
    const loop = () => {
      if (token !== soundToken) return;
      if (untilMs && Date.now() >= untilMs) return;
      notes.forEach((note, index) => {
        const freq = typeof note === 'number' ? note : NOTE_HZ[note];
        if (!freq) return;
        setTimeout(() => {
          if (token !== soundToken) return;
          const now = Date.now();
          const env = tail && tail.until && now <= tail.until ? envelopeAt(now, tail.start, tail.until, prefs) : 1;
          const g = gain * env;
          if (g > 0.0004) playVibratoNote(freq, step * 0.85, clamp(g, 0.0005, 0.45), wave);
          const cf = NOTE_HZ[chordMap[index]];
          if (cf && g > 0.0004) playVibratoNote(cf, step * 0.85, clamp(g * 0.8, 0.0005, 0.45), wave);
        }, index * step * 1000);
      });
      if (!untilMs) return;
      setTimeout(() => {
        if (token === soundToken && Date.now() < untilMs) loop();
      }, notes.length * step * 1000 + 250);
    };
    loop();
  }

  /* Second notes for chords on the normal (non-vibrato) playback path. */
  function scheduleChords(notes, speed, options, chords, gain) {
    if (!origPlayNote || typeof unlockAudio !== 'function') return;
    unlockAudio();
    const wave = WAVE_TYPES.includes(options.wave) ? options.wave : 'sine';
    const untilMs = Number(options.untilMs) || 0;
    const pace = clamp(Number(options.pace) || 1, 0.4, 2);
    const step = clamp(Number(speed) || 0.2, 0.08, 1) * pace;
    const myToken = typeof soundToken === 'number' ? soundToken : 0;
    const loop = () => {
      if (myToken !== soundToken) return;
      if (untilMs && Date.now() >= untilMs) return;
      Object.keys(chords).forEach((key) => {
        const index = Number(key);
        const freq = NOTE_HZ[chords[key]];
        if (!Number.isInteger(index) || index < 0 || index >= notes.length || !freq) return;
        setTimeout(() => {
          if (myToken !== soundToken) return;
          const now = Date.now();
          const env = tail && tail.until && now <= tail.until ? envelopeAt(now, tail.start, tail.until, prefs) : 1;
          const g = gain * env * 0.8;
          if (g > 0.0004) origPlayNote(freq, step * 0.85, clamp(g, 0.0005, 0.45), wave);
        }, index * step * 1000);
      });
      if (!untilMs) return;
      setTimeout(() => {
        if (myToken === soundToken && Date.now() < untilMs) loop();
      }, notes.length * step * 1000 + 250);
    };
    loop();
  }

  function installAudioHooks() {
    if (typeof window.playNote === 'function') {
      origPlayNote = window.playNote;
      window.playNote = function (freq, duration = 0.15, gainValue = 0.1, wave = 'sine') {
        let g = Number(gainValue);
        if (!Number.isFinite(g)) g = 0.1;
        if (pendingTick) g *= tickScale(prefs, pendingTick);
        const now = Date.now();
        if (tail && tail.until) {
          if (now <= tail.until + 40) g *= envelopeAt(now, tail.start, tail.until, prefs);
          else tail = null;
        }
        if (!(g > 0.0004)) return undefined;
        return origPlayNote(freq, duration, clamp(g, 0.0005, 0.6), wave);
      };
    }

    if (typeof window.playMelody === 'function') {
      origPlayMelody = window.playMelody;
      window.playMelody = function (notes, speed, options) {
        if (!Array.isArray(notes)) return origPlayMelody.apply(this, arguments);
        const source = isObj(options) ? options : {};
        const opts = Object.assign({}, source);
        const meta = pendingMeta && Date.now() - pendingMetaAt < 250 ? pendingMeta : null;
        pendingMeta = null;
        const kind = pendingAlertKind;
        pendingAlertKind = null;
        const chords = source.chords !== undefined ? cleanChords(source.chords, notes) : meta ? meta.chords : {};
        const loudness = source.loudness !== undefined ? source.loudness : meta ? meta.loudness : 100;
        const vibrato = source.vibrato !== undefined ? Boolean(source.vibrato) : Boolean(meta && meta.vibrato);
        const scale = scaleFor(prefs, kind, loudness);
        if (!(scale > 0.0005)) return undefined;
        const baseGain = clamp(Number(source.gain) || 0.11, 0.01, 0.3);
        opts.gain = clamp(baseGain * scale, 0.0006, 0.45);
        const untilMs = Number(opts.untilMs) || 0;
        if (untilMs && untilMs > Date.now()) tail = { start: Date.now(), until: untilMs };
        else if (!untilMs && tail && tail.until && Date.now() > tail.until + 100) tail = null;
        if (vibrato) {
          playVibratoMelody(notes, speed, Object.assign({}, opts, { chords }));
          return undefined;
        }
        const out = origPlayMelody.call(this, notes, speed, opts);
        if (Object.keys(chords).length) scheduleChords(notes, speed, opts, chords, opts.gain);
        return out;
      };
    }

    if (typeof window.resolvedMelody === 'function') {
      const origResolved = window.resolvedMelody;
      window.resolvedMelody = function (kind, soundId) {
        const melody = origResolved.apply(this, arguments);
        try {
          const id = soundId || (kind === 'reminder' ? settings.sounds.reminder : settings.sounds.alert);
          const meta = toneMeta[id] ? metaForTone(id, melody && melody.notes) : null;
          if (meta && !isPlainToneMeta(meta)) {
            pendingMeta = meta;
            pendingMetaAt = Date.now();
          }
        } catch (err) {
          /* keep the original melody */
        }
        return melody;
      };
    }

    if (typeof window.startAlertSound === 'function') {
      const origStart = window.startAlertSound;
      window.startAlertSound = function (kind) {
        pendingAlertKind = pendingAlertKind || lastAlertKind || (kind === 'reminder' ? 'reminder' : 'timer');
        try {
          return origStart.apply(this, arguments);
        } finally {
          pendingAlertKind = null;
          pendingMeta = null;
        }
      };
    }

    if (typeof window.raiseAlert === 'function') {
      const origRaise = window.raiseAlert;
      window.raiseAlert = function (title, message, usingFade, kind, source) {
        const k = kindFromAlert(kind || 'alert', source || null);
        pendingAlertKind = k;
        lastAlertKind = k;
        try {
          return origRaise.apply(this, arguments);
        } finally {
          pendingAlertKind = null;
          pendingMeta = null;
        }
      };
    }

    if (typeof window.hoverSound === 'function') {
      const origHover = window.hoverSound;
      window.hoverSound = function () {
        pendingTick = 'hover';
        try {
          return origHover.apply(this, arguments);
        } finally {
          pendingTick = null;
        }
      };
    }
    if (typeof window.clickSound === 'function') {
      const origClick = window.clickSound;
      window.clickSound = function () {
        pendingTick = 'click';
        try {
          return origClick.apply(this, arguments);
        } finally {
          pendingTick = null;
        }
      };
    }

    /* Desktop notifications: click brings the overlay back, and the hidden-only
       rule keeps popups quiet while the overlay is already in front. */
    window.notify = function (title, body) {
      try {
        const permission = typeof Notification === 'undefined' ? 'unsupported' : Notification.permission;
        const visible = document.visibilityState === 'visible';
        const focused = typeof document.hasFocus === 'function' ? document.hasFocus() : false;
        if (!shouldNotifyDesktop(prefs, { permission, visible, focused })) return;
        const note = new Notification(title, { body, silent: true });
        note.onclick = function () {
          try {
            const bridge = window.OVERLAY || window.overlay;
            if (bridge && typeof bridge.restore === 'function') bridge.restore();
            if (typeof window.focus === 'function') window.focus();
            note.close();
          } catch (err) {
            /* ignore */
          }
        };
      } catch (err) {
        /* notifications are optional */
      }
    };

    if (typeof window.soundOptions === 'function') {
      const origOptions = window.soundOptions;
      window.soundOptions = function (selected) {
        return patchSoundOptions(origOptions.apply(this, arguments));
      };
    }
  }

  function playTickTest(which) {
    pendingTick = which === 'click' ? 'click' : 'hover';
    try {
      unlockAudio();
      if (which === 'click') window.playNote(610 + Math.random() * 150, 0.045 + Math.random() * 0.015, 0.028 + Math.random() * 0.014, 'sine');
      else window.playNote(1160 + Math.random() * 300, 0.04, 0.02, 'triangle');
    } catch (err) {
      /* ignore */
    } finally {
      pendingTick = null;
    }
  }

  /* Play the chosen fade-countdown lead sound once when a fade card opens.
     The final alert keeps its own sound. */
  function playLead() {
    try {
      if (document.body && document.body.classList.contains('ov-dnd')) return;
      if (typeof inQuietHours === 'function' && inQuietHours()) return;
      const plan = leadPlan(prefs, settings.sounds, settings.sounds.custom, toneMeta);
      if (!plan) return;
      const m = plan.meta;
      window.playMelody(plan.notes, plan.speed, {
        wave: plan.wave,
        gain: plan.gain,
        chords: m ? m.chords : {},
        vibrato: m ? m.vibrato : false,
        loudness: m ? m.loudness : 100,
      });
    } catch (err) {
      /* ignore */
    }
  }
  /* The app's window.overlay bridge can be read-only under Electron
     contextBridge, so watch the two fade starters instead. fadeKind is the
     app's own flag in app-core.js: it changes from empty to a kind exactly
     when a new fade card opens. */
  function wrapFadeStarts() {
    ['maybeFadeTimer', 'maybeFadeAlarms'].forEach((name) => {
      if (typeof window[name] !== 'function') return;
      const orig = window[name];
      window[name] = function () {
        const before = typeof fadeKind !== 'undefined' ? fadeKind : null;
        const out = orig.apply(this, arguments);
        try {
          const after = typeof fadeKind !== 'undefined' ? fadeKind : null;
          if (!before && after) playLead();
        } catch (err) {
          /* ignore */
        }
        return out;
      };
    });
  }

  /* ---------- Sound panel UI ---------- */

  function ensureSoundExtras() {
    const panel = $('panel-sound');
    if (!panel) return;
    if (!$('oi-sound-filter')) {
      const sel = $('alertSoundSelect');
      const group = sel && sel.closest ? sel.closest('.group') : null;
      if (group) {
        const wrap = OI.el('div', 'oi-sound-filter-row');
        const label = OI.el('label', 'mini-label', 'Filter sounds');
        label.setAttribute('for', 'oi-sound-filter');
        const input = OI.el('input', 'oi-input');
        input.id = 'oi-sound-filter';
        input.type = 'search';
        input.maxLength = 40;
        input.placeholder = 'Type a tone name…';
        input.setAttribute('aria-label', 'Filter sound pickers');
        input.value = soundFilter;
        const status = OI.el('span', 'oi-note');
        status.id = 'oi-sound-filter-status';
        wrap.append(label, input, status);
        group.append(wrap);
      }
    }
    if ($('oi-sound-extras')) return;
    const box = OI.el('div', 'group oi-sound-extras');
    box.id = 'oi-sound-extras';
    box.innerHTML = `
      <div class="group-title">Volume and playback</div>
      <p class="setting-hint oi-sound-hint" id="oi-sound-noengine" hidden>This window has no sound engine. Overlay cannot play sounds here.</p>
      <label class="field">
        <span class="mini-label">Master volume <span class="oi-sound-val" id="oi-sound-master-val">100%</span></span>
        <input class="oi-sound-range" id="oi-sound-master" data-oi-pref="master" type="range" min="0" max="100" step="5" value="100" aria-label="Master volume for alert sounds" />
      </label>
      <div class="oi-sound-grid">
        <label class="field"><span class="mini-label">Timer <span class="oi-sound-val" id="oi-sound-vol-timer-val">100%</span></span><input class="oi-sound-range" id="oi-sound-vol-timer" data-oi-pref="vol:timer" type="range" min="0" max="100" step="5" value="100" aria-label="Timer alert volume" /></label>
        <label class="field"><span class="mini-label">Alarm <span class="oi-sound-val" id="oi-sound-vol-alarm-val">100%</span></span><input class="oi-sound-range" id="oi-sound-vol-alarm" data-oi-pref="vol:alarm" type="range" min="0" max="100" step="5" value="100" aria-label="Alarm alert volume" /></label>
        <label class="field"><span class="mini-label">Reminder <span class="oi-sound-val" id="oi-sound-vol-reminder-val">100%</span></span><input class="oi-sound-range" id="oi-sound-vol-reminder" data-oi-pref="vol:reminder" type="range" min="0" max="100" step="5" value="100" aria-label="Reminder alert volume" /></label>
        <label class="field"><span class="mini-label">Hover tick <span class="oi-sound-val" id="oi-sound-tick-hover-val">100%</span></span><input class="oi-sound-range" id="oi-sound-tick-hover" data-oi-pref="tick:hover" type="range" min="0" max="100" step="5" value="100" aria-label="Hover tick volume" /></label>
        <label class="field"><span class="mini-label">Click tick <span class="oi-sound-val" id="oi-sound-tick-click-val">100%</span></span><input class="oi-sound-range" id="oi-sound-tick-click" data-oi-pref="tick:click" type="range" min="0" max="100" step="5" value="100" aria-label="Click tick volume" /></label>
      </div>
      <div class="setting-row">
        <div class="grow"><div class="setting-name">Fade out at the end</div><div class="setting-hint">Lower the alert sound in its last 2 seconds.</div></div>
        <button class="switch" id="oi-sound-fadeout" type="button" role="switch" aria-pressed="true" aria-label="Fade out in the last 2 seconds"><span></span></button>
      </div>
      <div class="setting-row">
        <div class="grow"><div class="setting-name">Gentle start</div><div class="setting-hint">Ramp the alert sound in over the first 3 seconds.</div></div>
        <button class="switch" id="oi-sound-ramp" type="button" role="switch" aria-pressed="true" aria-label="Gentle ramp-up at the start of an alert"><span></span></button>
      </div>
      <label class="field">
        <span class="mini-label">Fade countdown lead sound</span>
        <select id="oi-sound-lead" aria-label="Sound during the fade countdown"></select>
      </label>
      <p class="setting-hint">The lead plays once when a fade card opens. The final alert keeps its own sound.</p>
      <div class="setting-row">
        <div class="grow"><div class="setting-name">Desktop notifications only while hidden</div><div class="setting-hint">Skip the desktop popup while the overlay window is in front.</div></div>
        <button class="switch" id="oi-sound-hiddenonly" type="button" role="switch" aria-pressed="true" aria-label="Desktop notifications only while the overlay is hidden"><span></span></button>
      </div>
      <div class="actions tight oi-sound-actions">
        <button class="btn slim" id="oi-sound-test-hover" type="button">Test hover tick</button>
        <button class="btn slim" id="oi-sound-test-click" type="button">Test click tick</button>
        <button class="btn slim" id="oi-sound-export" type="button">Export sound pack</button>
        <button class="btn slim" id="oi-sound-reset" type="button">Reset sound settings</button>
      </div>
      <p class="setting-hint" id="oi-sound-msg" role="status"></p>
      <p class="setting-hint" id="oi-sound-diag" role="status"></p>`;
    panel.append(box);
  }

  function collectDiagInfo() {
    let engine = false;
    let stateText = '';
    try {
      engine = hasSoundEngine(window);
      if (typeof audio !== 'undefined' && audio) {
        engine = true;
        stateText = audio.state || '';
      }
    } catch (err) {
      /* ignore */
    }
    let notifications = '';
    try {
      if (typeof Notification !== 'undefined') notifications = Notification.permission;
    } catch (err) {
      /* ignore */
    }
    return {
      engine,
      state: stateText,
      customCount: Array.isArray(settings.sounds.custom) ? settings.sounds.custom.length : 0,
      notifications,
    };
  }
  function updateDiag() {
    const diag = $('oi-sound-diag');
    if (diag) diag.textContent = diagnosticsText(collectDiagInfo(), prefs);
  }
  function renderLeadSelect() {
    const sel = $('oi-sound-lead');
    if (!sel) return;
    const tones = Array.isArray(settings.sounds.custom) ? settings.sounds.custom : [];
    if (prefs.leadSound && prefs.leadSound !== 'soft' && !tones.some((tone) => tone.id === prefs.leadSound)) prefs.leadSound = '';
    const options = [['', 'Same as the alert sound'], ['soft', 'Soft lead (gentle chime)'], ...tones.map((tone) => [tone.id, `${tone.name} (saved tone)`])];
    const sig = options.map(([value, label]) => `${value}:${label}`).join('|');
    if (sel.dataset.oiSig !== sig) {
      sel.innerHTML = '';
      options.forEach(([value, label]) => {
        const opt = document.createElement('option');
        opt.value = value;
        opt.textContent = label;
        sel.append(opt);
      });
      sel.dataset.oiSig = sig;
    }
    sel.value = prefs.leadSound;
  }
  function setRangeValue(id, value) {
    const el = $(id);
    if (el && document.activeElement !== el) el.value = String(value);
  }
  function syncSoundPanel() {
    if (!$('oi-sound-extras')) return;
    setRangeValue('oi-sound-master', prefs.master);
    const mv = $('oi-sound-master-val');
    if (mv) mv.textContent = `${prefs.master}%`;
    ['timer', 'alarm', 'reminder'].forEach((k) => {
      setRangeValue(`oi-sound-vol-${k}`, prefs.volumes[k]);
      const el = $(`oi-sound-vol-${k}-val`);
      if (el) el.textContent = `${prefs.volumes[k]}%`;
    });
    ['hover', 'click'].forEach((k) => {
      setRangeValue(`oi-sound-tick-${k}`, prefs.ticks[k]);
      const el = $(`oi-sound-tick-${k}-val`);
      if (el) el.textContent = `${prefs.ticks[k]}%`;
    });
    setSwitchOn($('oi-sound-fadeout'), prefs.fadeOut);
    setSwitchOn($('oi-sound-ramp'), prefs.rampUp);
    setSwitchOn($('oi-sound-hiddenonly'), prefs.notifyHiddenOnly);
    renderLeadSelect();
    const noEngine = $('oi-sound-noengine');
    if (noEngine) noEngine.hidden = hasSoundEngine(window);
    updateDiag();
    const filter = $('oi-sound-filter');
    if (filter && document.activeElement !== filter) filter.value = soundFilter;
  }
  function enhanceSoundPanel() {
    ensureSoundExtras();
    syncSoundPanel();
  }
  function onPrefInput(input) {
    const key = input.dataset.oiPref || '';
    const val = clamp(Math.round(Number(input.value) / 5) * 5, 0, 100);
    if (key === 'master') {
      prefs.master = val;
      const el = $('oi-sound-master-val');
      if (el) el.textContent = `${val}%`;
    } else if (key.startsWith('vol:')) {
      const k = key.slice(4);
      if (Object.prototype.hasOwnProperty.call(prefs.volumes, k)) {
        prefs.volumes[k] = val;
        const el = $(`oi-sound-vol-${k}-val`);
        if (el) el.textContent = `${val}%`;
      }
    } else if (key.startsWith('tick:')) {
      const k = key.slice(5);
      if (Object.prototype.hasOwnProperty.call(prefs.ticks, k)) {
        prefs.ticks[k] = val;
        const el = $(`oi-sound-tick-${k}-val`);
        if (el) el.textContent = `${val}%`;
      }
    }
    savePrefs();
    updateDiag();
  }

  /* ---------- picker labels and filtering ---------- */
  const PICKER_IDS = ['alertSoundSelect', 'reminderSoundSelect', 'timerSound', 'alarmSound', 'reminderSound'];

  function applySoundOptionLabels() {
    PICKER_IDS.forEach((id) => {
      const sel = $(id);
      if (!sel) return;
      Array.from(sel.options).forEach((opt) => {
        if (opt.textContent === 'Default sound') opt.textContent = 'Default sound · Standard';
      });
    });
  }
  function capturePickerOptions() {
    PICKER_IDS.forEach((id) => {
      const sel = $(id);
      if (!sel) return;
      sel.__oiAllOptions = Array.from(sel.options).map((opt) => [opt.value, opt.textContent]);
    });
  }
  function applyPickerFilter() {
    const q = soundFilter.trim();
    let total = 0;
    let shown = 0;
    PICKER_IDS.forEach((id) => {
      const sel = $(id);
      if (!sel || !sel.__oiAllOptions) return;
      const all = sel.__oiAllOptions;
      const current = sel.value;
      const kept = filterSoundOptions(all, q);
      if (q && !kept.some(([value]) => value === current)) {
        const selected = all.find(([value]) => value === current);
        if (selected) kept.push(selected);
      }
      sel.innerHTML = '';
      kept.forEach(([value, label]) => {
        const opt = document.createElement('option');
        opt.value = value;
        opt.textContent = label;
        sel.append(opt);
      });
      sel.value = kept.some(([value]) => value === current) ? current : kept[0] ? kept[0][0] : '';
      if (id === 'alertSoundSelect') {
        total = all.length;
        shown = kept.length;
      }
    });
    const status = $('oi-sound-filter-status');
    if (status) {
      if (!q) status.textContent = '';
      else if (!shown) status.textContent = 'No sound names match.';
      else status.textContent = `${shown} of ${total} shown.`;
    }
  }

  function exportSoundPack() {
    const text = buildSoundPack(settings.sounds, prefs);
    const day = new Date().toISOString().slice(0, 10);
    const name = `overlay-sound-pack-${day}.json`;
    downloadJson(name, text).then((ok) => {
      const msg = ok ? `Sound pack saved as ${name}.` : 'Could not export the sound pack.';
      setSoundMsg(msg);
      OI.toast(msg, ok ? 'good' : 'bad');
    });
  }
  function resetAllSoundSettings() {
    const defaults = resetSoundState(settings.sounds);
    settings.sounds.alert = defaults.alert;
    settings.sounds.reminder = defaults.reminder;
    settings.sounds.alertSeconds = defaults.alertSeconds;
    settings.sounds.hover = defaults.hover;
    settings.sounds.click = defaults.click;
    prefs = normalizePrefs(null);
    savePrefs();
    if (typeof finishToneEdit === 'function') finishToneEdit();
    save();
    renderSettings();
    const msg = 'Sound settings reset to defaults. Saved tones are kept.';
    setSoundMsg(msg);
    OI.toast(msg, 'good');
  }
  function downloadJson(name, text) {
    try {
      const bridge = window.OVERLAY || window.overlay;
      if (bridge && typeof bridge.exportData === 'function') {
        return Promise.resolve(bridge.exportData({ text, name }))
          .then((reply) => Boolean(reply && reply.ok))
          .catch(() => false);
      }
    } catch (err) {
      /* fall back to a browser download */
    }
    try {
      const blob = new Blob([text], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      return Promise.resolve(true);
    } catch (err) {
      return Promise.resolve(false);
    }
  }

  /* ---------- Tones editor and list ---------- */

  function ensureToneTools() {
    const panel = $('panel-tones');
    if (!panel) return;
    if (!$('oi-tones-wave')) {
      const wave = $('melodyWave');
      const row = wave && wave.parentElement;
      if (row) {
        const span = OI.el('span', 'oi-tones-wave');
        span.id = 'oi-tones-wave';
        span.title = 'Wave shape';
        span.setAttribute('aria-hidden', 'true');
        span.innerHTML = '<svg viewBox="0 0 56 20" width="56" height="20" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" d=""></path></svg>';
        row.append(span);
      }
    }
    if (!$('oi-tones-tools') && $('melodySave') && $('melodySave').parentElement && $('melodySave').parentElement.parentElement) {
      const actions = $('melodySave').parentElement;
      const tools = OI.el('div', 'oi-tones-tools');
      tools.id = 'oi-tones-tools';
      tools.innerHTML = `
        <div class="oi-row">
          <label class="oi-note" for="oi-tones-step">Step</label>
          <select class="oi-select" id="oi-tones-step" aria-label="Step to edit"></select>
          <button class="oi-btn" id="oi-tones-double" type="button" title="Repeat this note right after itself">×2 Double</button>
        </div>
        <div class="oi-row">
          <label class="oi-note" for="oi-tones-chord">Second note (chord)</label>
          <select class="oi-select" id="oi-tones-chord" aria-label="Second note played with this step"></select>
        </div>
        <div class="oi-row">
          <button class="oi-btn" id="oi-tones-oct-down" type="button" aria-label="Move the tone down one octave">Octave −</button>
          <button class="oi-btn" id="oi-tones-oct-up" type="button" aria-label="Move the tone up one octave">Octave +</button>
          <label class="oi-note" for="oi-tones-loud">Loudness <span id="oi-tones-loud-val">100%</span></label>
          <input class="oi-sound-range" id="oi-tones-loud" type="range" min="50" max="150" step="5" value="100" aria-label="Saved tone loudness" />
          <button class="oi-btn" id="oi-tones-vibrato" type="button" aria-pressed="false" title="Add a warm wobble to each note">Vibrato</button>
        </div>
        <p class="oi-note">Chords, loudness and vibrato save with the tone.</p>`;
      actions.parentElement.insertBefore(tools, actions.nextSibling);
    }
    if (!$('oi-tones-transfer')) {
      const box = OI.el('div', 'group');
      box.id = 'oi-tones-transfer';
      box.innerHTML = `
        <div class="group-title">Share and move tones</div>
        <label class="field">
          <span class="mini-label">Paste a tone share code</span>
          <div class="oi-row">
            <input class="oi-input" id="oi-tones-code-input" type="text" maxlength="4000" placeholder="OVTONE1.…" aria-label="Tone share code" />
            <button class="oi-btn primary" id="oi-tones-code-import" type="button">Import code</button>
          </div>
        </label>
        <div class="actions tight">
          <button class="btn slim" id="oi-tones-export" type="button">Export all tones</button>
          <label class="btn slim oi-file-btn" for="oi-tones-file">Import tones file<input class="oi-hidden" id="oi-tones-file" type="file" accept=".json,application/json" /></label>
        </div>
        <p class="setting-hint" id="oi-tones-transfer-status" role="status">Tone files are .json files. Saved tones stay in your app data.</p>`;
      panel.append(box);
    }
  }

  function updateWaveform() {
    const host = $('oi-tones-wave');
    if (!host) return;
    const path = host.querySelector('path');
    if (path) path.setAttribute('d', waveformPath(currentWave(), 56, 20, 2));
  }

  function refreshEditorTools() {
    const stepSel = $('oi-tones-step');
    if (!stepSel) return;
    const notes = readDraftNotes();
    draftChords = cleanChords(draftChords, notes);
    const previous = stepSel.value;
    stepSel.innerHTML = '';
    notes.forEach((note, index) => {
      const opt = document.createElement('option');
      opt.value = String(index);
      const chord = draftChords[String(index)] ? ` + ${draftChords[String(index)]}` : '';
      opt.textContent = `Step ${index + 1} — ${note === 'rest' ? 'rest' : note}${chord}`;
      stepSel.append(opt);
    });
    if (notes.length) {
      const pick = Number(previous);
      stepSel.value = Number.isInteger(pick) && pick >= 0 && pick < notes.length ? String(pick) : '0';
    }
    const step = Number(stepSel.value);
    const chordSel = $('oi-tones-chord');
    if (chordSel) {
      const current = draftChords[String(step)] || '';
      const sig = `${NOTE_NAMES.join(',')}|${current}`;
      if (chordSel.dataset.oiSig !== sig) {
        chordSel.innerHTML = '';
        const none = document.createElement('option');
        none.value = '';
        none.textContent = 'No second note';
        chordSel.append(none);
        NOTE_NAMES.forEach((name) => {
          const opt = document.createElement('option');
          opt.value = name;
          opt.textContent = name;
          chordSel.append(opt);
        });
        chordSel.dataset.oiSig = sig;
      }
      chordSel.value = current;
    }
    const loud = $('oi-tones-loud');
    if (loud && document.activeElement !== loud) loud.value = String(editorMeta.loudness);
    const loudVal = $('oi-tones-loud-val');
    if (loudVal) loudVal.textContent = `${editorMeta.loudness}%`;
    setSwitchOn($('oi-tones-vibrato'), editorMeta.vibrato);
  }

  function enhanceMelodyEditor() {
    ensureToneTools();
    updateWaveform();
    refreshEditorTools();
  }

  function loadEditorMetaForTone(id) {
    const tone = (settings.sounds.custom || []).find((item) => item.id === id);
    const notes = tone && Array.isArray(tone.notes) ? tone.notes : readDraftNotes();
    const meta = normalizeToneMeta(toneMeta[id], notes);
    editorMeta = { loudness: meta.loudness, vibrato: meta.vibrato };
    draftChords = Object.assign({}, meta.chords);
  }

  function enhanceTonesList() {
    const list = $('customSoundList');
    if (!list) return;
    const tones = Array.isArray(settings.sounds.custom) ? settings.sounds.custom : [];
    const items = Array.from(list.children).filter((node) => node.classList && node.classList.contains('item'));
    items.forEach((li, index) => {
      const sound = tones[index];
      if (!sound) return;
      const metaEl = li.querySelector('.item-meta');
      if (metaEl && metaEl.dataset.oiEnhanced !== '1') {
        const m = metaForTone(sound.id, sound.notes);
        const bits = [];
        if (m.loudness !== 100) bits.push(`loud ${m.loudness}%`);
        if (m.vibrato) bits.push('vibrato');
        const chordCount = Object.keys(m.chords).length;
        if (chordCount) bits.push(`${chordCount} chord${chordCount === 1 ? '' : 's'}`);
        if (bits.length) metaEl.textContent += ` · ${bits.join(' · ')}`;
        metaEl.dataset.oiEnhanced = '1';
      }
      const iconBtns = Array.from(li.querySelectorAll('.icon-btn'));
      const playBtn = li.querySelector('.icon-btn[aria-label="Play tone"]') || iconBtns[0];
      const delBtn = li.querySelector('.icon-btn[aria-label="Delete tone"]') || iconBtns[1];
      if (playBtn) {
        playBtn.dataset.oiTonePlay = sound.id;
        playBtn.setAttribute('aria-label', `Play tone ${sound.name}`);
      }
      if (delBtn) {
        delBtn.dataset.oiToneDel = sound.id;
        delBtn.setAttribute('aria-label', `Delete tone ${sound.name}`);
      }
      li.querySelectorAll(':scope > .oi-tone-actions').forEach((node) => node.remove());
      const actions = OI.el('div', 'oi-tone-actions');
      const make = (label, title, dataKey, disabled) => {
        const b = OI.el('button', 'oi-btn', label);
        b.type = 'button';
        b.title = title;
        b.setAttribute('aria-label', title);
        b.dataset[dataKey] = sound.id;
        if (disabled) b.disabled = true;
        return b;
      };
      actions.append(
        make('Share', `Copy a share code for ${sound.name}`, 'oiToneShare', false),
        make('Duplicate', `Duplicate ${sound.name}`, 'oiToneDup', tones.length >= MAX_TONES),
        make('↑', `Move ${sound.name} up`, 'oiToneUp', index === 0),
        make('↓', `Move ${sound.name} down`, 'oiToneDown', index === tones.length - 1)
      );
      li.append(actions);
    });
  }

  function onDoubleStep() {
    const notes = readDraftNotes();
    const stepSel = $('oi-tones-step');
    const index = Number(stepSel ? stepSel.value : -1);
    if (!Number.isInteger(index) || index < 0 || index >= notes.length) return;
    if (notes.length >= MAX_NOTES) {
      setToneStatus(`A tone can hold ${MAX_NOTES} notes.`);
      OI.toast(`A tone can hold ${MAX_NOTES} notes.`, 'bad');
      return;
    }
    const next = doubleStep(notes, index, MAX_NOTES);
    const nextChords = shiftChordsForInsert(draftChords, index);
    melodyDraft = next;
    draftChords = cleanChords(nextChords, next);
    buildMelodyEditor();
    if (stepSel) stepSel.value = String(Math.min(index + 1, next.length - 1));
    refreshEditorTools();
    setToneStatus(`Doubled step ${index + 1}.`);
  }

  function onChordChange(value) {
    const notes = readDraftNotes();
    const stepSel = $('oi-tones-step');
    const step = Number(stepSel ? stepSel.value : -1);
    if (!Number.isInteger(step) || step < 0 || step >= notes.length) return;
    draftChords = withChord(draftChords, step, value, notes);
    refreshEditorTools();
    if (value && NOTE_HZ[value] && notes[step] !== 'rest') {
      window.playMelody([notes[step]], 0.22, {
        wave: currentWave(),
        gain: 0.05,
        chords: { 0: value },
        loudness: editorMeta.loudness,
        vibrato: editorMeta.vibrato,
      });
    }
  }

  function onTranspose(dir) {
    const notes = readDraftNotes();
    const next = transposeNotes(notes, dir);
    if (next.join('|') === notes.join('|')) {
      setToneStatus('The tone is already at the end of the note range.');
      return;
    }
    melodyDraft = next;
    draftChords = cleanChords(transposeChords(draftChords, dir), next);
    buildMelodyEditor();
    refreshEditorTools();
    setToneStatus(dir < 0 ? 'Moved the tone down one octave.' : 'Moved the tone up one octave.');
  }

  function previewDraft() {
    const draft = readMelodyDraft();
    const trimmed = trimTrailingRests(draft.notes);
    const notes = trimmed.length ? trimmed : draft.notes;
    if (!notes.length || allRests(notes)) {
      setToneStatus('Add a note to preview.');
      return;
    }
    const chords = cleanChords(draftChords, notes);
    window.playMelody(notes, draft.speed, {
      wave: draft.wave,
      gain: 0.06,
      chords,
      loudness: editorMeta.loudness,
      vibrato: editorMeta.vibrato,
    });
  }

  /* Our own save path: trims trailing rests, refuses all-rest tones, and keeps
     chords, loudness and vibrato beside the tone. Runs before the app's handler. */
  function saveToneFromEditor() {
    const draft = readMelodyDraft();
    const rawNotes = draft.notes.slice(0, MAX_NOTES);
    const notes = trimTrailingRests(rawNotes);
    const trimmed = notes.length !== rawNotes.length;
    if (!notes.length || allRests(notes)) {
      setToneStatus('Add at least one note before saving.');
      OI.toast('A tone needs at least one note.', 'bad');
      return;
    }
    const chords = cleanChords(draftChords, notes);
    const meta = normalizeToneMeta({ loudness: editorMeta.loudness, vibrato: editorMeta.vibrato, chords }, notes);
    const nameInput = $('melodyName');
    const editingId = typeof toneEditId !== 'undefined' && toneEditId ? toneEditId : null;
    if (editingId) {
      const existing = settings.sounds.custom.find((item) => item.id === editingId);
      if (existing) {
        const name = String((nameInput && nameInput.value.trim()) || existing.name || 'Tone').slice(0, 24);
        settings.sounds.custom = settings.sounds.custom.map((item) =>
          item.id === existing.id ? { id: item.id, name, notes, speed: draft.speed, wave: draft.wave } : item
        );
        storeToneMeta(existing.id, meta, notes);
        if (typeof finishToneEdit === 'function') finishToneEdit();
        save();
        renderSettings();
        setToneStatus(`Updated "${name}".${trimmed ? ' Trailing rests were trimmed.' : ''}`);
        window.playMelody(notes, draft.speed, { wave: draft.wave, gain: 0.06, chords: meta.chords, vibrato: meta.vibrato, loudness: meta.loudness });
        return;
      }
      toneEditId = null;
    }
    const name = String((nameInput && nameInput.value.trim()) || `Tone ${settings.sounds.custom.length + 1}`).slice(0, 24);
    const id = typeof uid === 'function' ? uid() : OI.uid('tone');
    settings.sounds.custom.unshift({ id, name, notes, speed: draft.speed, wave: draft.wave });
    settings.sounds.custom = settings.sounds.custom.slice(0, MAX_TONES);
    pruneToneMeta();
    storeToneMeta(id, meta, notes);
    if (nameInput) nameInput.value = '';
    save();
    renderSettings();
    setToneStatus(`Saved "${name}". Now pick it in the Sound tab.${trimmed ? ' Trailing rests were trimmed.' : ''}`);
    window.playMelody(notes, draft.speed, { wave: draft.wave, gain: 0.06, chords: meta.chords, vibrato: meta.vibrato, loudness: meta.loudness });
  }

  function playToneById(id) {
    const tone = (settings.sounds.custom || []).find((item) => item.id === id);
    if (!tone) return;
    const meta = metaForTone(id, tone.notes);
    window.playMelody(tone.notes, tone.speed, { wave: tone.wave, gain: 0.06, chords: meta.chords, vibrato: meta.vibrato, loudness: meta.loudness });
  }

  function shareTone(id) {
    const tone = (settings.sounds.custom || []).find((item) => item.id === id);
    if (!tone) return;
    const code = encodeToneShare(tone, toneMeta[id]);
    if (!code) {
      setTransferStatus('Could not make a share code for that tone.');
      return;
    }
    OI.copy(code).then((ok) => {
      const msg = ok ? `Share code for "${tone.name}" copied.` : 'Could not copy the share code.';
      setTransferStatus(msg);
      OI.toast(msg, ok ? 'good' : 'bad');
    });
  }

  function duplicateTone(id) {
    const src = (settings.sounds.custom || []).find((item) => item.id === id);
    if (!src) return;
    if (settings.sounds.custom.length >= MAX_TONES) {
      const msg = `You can keep ${MAX_TONES} tones. Delete one first.`;
      setToneStatus(msg);
      OI.toast(msg, 'bad');
      return;
    }
    const copy = duplicateToneData(src, settings.sounds.custom, typeof uid === 'function' ? uid() : OI.uid('tone'));
    if (!copy) return;
    settings.sounds.custom.unshift(copy);
    settings.sounds.custom = settings.sounds.custom.slice(0, MAX_TONES);
    pruneToneMeta();
    if (toneMeta[src.id]) storeToneMeta(copy.id, toneMeta[src.id], copy.notes);
    save();
    renderSettings();
    setToneStatus(`Duplicated "${src.name}" as "${copy.name}".`);
    OI.toast(`Duplicated as "${copy.name}".`, 'good');
  }

  function moveTone(id, dir) {
    const before = settings.sounds.custom.map((tone) => tone.id).join('|');
    settings.sounds.custom = reorderTones(settings.sounds.custom, id, dir);
    if (settings.sounds.custom.map((tone) => tone.id).join('|') === before) return;
    save();
    renderSettings();
  }

  function deleteToneWithUndo(id) {
    const idx = settings.sounds.custom.findIndex((tone) => tone.id === id);
    if (idx < 0) return;
    const tone = copyObj(settings.sounds.custom[idx]);
    const meta = toneMeta[id] ? copyObj(toneMeta[id]) : null;
    const prevAlert = settings.sounds.alert;
    const prevReminder = settings.sounds.reminder;
    const wasEditing = typeof toneEditId !== 'undefined' && toneEditId === id;
    settings.sounds.custom.splice(idx, 1);
    if (settings.sounds.alert === id) settings.sounds.alert = 'default';
    if (settings.sounds.reminder === id) settings.sounds.reminder = 'default';
    delete toneMeta[id];
    writeToneMeta();
    if (wasEditing && typeof finishToneEdit === 'function') finishToneEdit();
    save();
    renderSettings();
    setToneStatus(`Deleted "${tone.name}".`);
    const snap = { tone, idx, meta, prevAlert, prevReminder };
    const undo = () => {
      if (settings.sounds.custom.some((item) => item.id === snap.tone.id)) return;
      const at = Math.min(Math.max(0, snap.idx), settings.sounds.custom.length);
      settings.sounds.custom.splice(at, 0, snap.tone);
      if (settings.sounds.custom.length > MAX_TONES) settings.sounds.custom = settings.sounds.custom.slice(0, MAX_TONES);
      if (snap.meta) {
        toneMeta[snap.tone.id] = snap.meta;
        writeToneMeta();
      }
      if (snap.prevAlert === snap.tone.id) settings.sounds.alert = snap.tone.id;
      if (snap.prevReminder === snap.tone.id) settings.sounds.reminder = snap.tone.id;
      save();
      renderSettings();
      setToneStatus(`Restored "${snap.tone.name}".`);
      OI.toast(`Restored "${snap.tone.name}".`, 'good');
    };
    if (typeof showToolUndo === 'function') showToolUndo(`Deleted "${tone.name}".`, 'Undo', undo, 10000);
    else OI.toast(`Deleted "${tone.name}".`, '');
  }

  function addImportedTone(data, meta) {
    if (settings.sounds.custom.length >= MAX_TONES) return null;
    const id = typeof uid === 'function' ? uid() : OI.uid('tone');
    const tone = {
      id,
      name: uniqueToneName(data.name, settings.sounds.custom.map((item) => item.name)),
      notes: data.notes,
      speed: data.speed,
      wave: data.wave,
    };
    settings.sounds.custom.unshift(tone);
    settings.sounds.custom = settings.sounds.custom.slice(0, MAX_TONES);
    pruneToneMeta();
    const norm = normalizeToneMeta(meta, tone.notes);
    if (!isPlainToneMeta(norm)) {
      toneMeta[id] = norm;
      writeToneMeta();
    }
    return tone;
  }

  function importShareCode() {
    const input = $('oi-tones-code-input');
    if (!input) return;
    const result = decodeToneShare(input.value);
    if (!result.ok) {
      setTransferStatus(result.error);
      OI.toast(result.error, 'bad');
      return;
    }
    if (settings.sounds.custom.length >= MAX_TONES) {
      const msg = `You can keep ${MAX_TONES} tones. Delete one first.`;
      setTransferStatus(msg);
      OI.toast(msg, 'bad');
      return;
    }
    const tone = addImportedTone(result.tone, result.meta);
    if (!tone) return;
    save();
    renderSettings();
    input.value = '';
    const msg = `Imported "${tone.name}".`;
    setTransferStatus(msg);
    OI.toast(msg, 'good');
    setToneStatus(msg);
  }

  function readFileText(file, cb) {
    try {
      const reader = new FileReader();
      reader.onload = () => cb(String(reader.result || ''));
      reader.onerror = () => cb('');
      reader.readAsText(file);
    } catch (err) {
      cb('');
    }
  }

  function importTonesFromText(text) {
    const parsed = parseTonesFile(text);
    if (!parsed.ok) {
      setTransferStatus(parsed.error);
      OI.toast(parsed.error, 'bad');
      return;
    }
    if (!parsed.tones.length) {
      const msg = parsed.skipped ? 'No valid tones were found in that file.' : 'That file has no tones.';
      setTransferStatus(msg);
      OI.toast(msg, 'bad');
      return;
    }
    const check = importToneList(settings.sounds.custom.map((tone) => tone.name), parsed.tones, MAX_TONES);
    if (!check.accepted.length) {
      const msg = `You can keep ${MAX_TONES} tones. Delete one first.`;
      setTransferStatus(msg);
      OI.toast(msg, 'bad');
      return;
    }
    let added = 0;
    check.accepted.forEach((item) => {
      if (settings.sounds.custom.length >= MAX_TONES) return;
      const tone = addImportedTone(item, item.meta);
      if (tone) added += 1;
    });
    save();
    renderSettings();
    const skipped = check.skipped + (check.accepted.length - added);
    let msg = `Imported ${added} ${added === 1 ? 'tone' : 'tones'}`;
    if (skipped > 0) msg += `; skipped ${skipped}`;
    msg += '.';
    if (check.full) msg += ` The ${MAX_TONES}-tone limit was reached.`;
    setTransferStatus(msg);
    OI.toast(msg, 'good');
    setToneStatus(msg);
  }

  function exportTones() {
    if (!settings.sounds.custom.length) {
      const msg = 'Save a tone first, then export.';
      setTransferStatus(msg);
      return;
    }
    const text = buildTonesFile(settings.sounds.custom, toneMeta);
    const day = new Date().toISOString().slice(0, 10);
    const name = `overlay-tones-${day}.json`;
    downloadJson(name, text).then((ok) => {
      const msg = ok ? `Tones saved as ${name}.` : 'Could not export the tones.';
      setTransferStatus(msg);
      OI.toast(msg, ok ? 'good' : 'bad');
    });
  }

  /* ---------- events ---------- */

  function onDocClickCapture(event) {
    const target = event.target;
    if (!target || typeof target.closest !== 'function') return;
    if (target.closest('#melodySave')) {
      event.preventDefault();
      event.stopPropagation();
      saveToneFromEditor();
      return;
    }
    if (target.closest('#melodyPreview')) {
      event.preventDefault();
      event.stopPropagation();
      previewDraft();
      return;
    }
    const del = target.closest('[data-oi-tone-del]');
    if (del) {
      event.preventDefault();
      event.stopPropagation();
      deleteToneWithUndo(del.dataset.oiToneDel);
      return;
    }
    const play = target.closest('[data-oi-tone-play]');
    if (play) {
      event.preventDefault();
      event.stopPropagation();
      playToneById(play.dataset.oiTonePlay);
      return;
    }
    const share = target.closest('[data-oi-tone-share]');
    if (share) {
      event.preventDefault();
      event.stopPropagation();
      shareTone(share.dataset.oiToneShare);
      return;
    }
    const dup = target.closest('[data-oi-tone-dup]');
    if (dup) {
      event.preventDefault();
      event.stopPropagation();
      duplicateTone(dup.dataset.oiToneDup);
      return;
    }
    const up = target.closest('[data-oi-tone-up]');
    if (up) {
      event.preventDefault();
      event.stopPropagation();
      moveTone(up.dataset.oiToneUp, -1);
      return;
    }
    const down = target.closest('[data-oi-tone-down]');
    if (down) {
      event.preventDefault();
      event.stopPropagation();
      moveTone(down.dataset.oiToneDown, 1);
    }
  }

  function onDocClick(event) {
    const target = event.target;
    if (!target || typeof target.closest !== 'function') return;
    if (target.closest('#oi-sound-test-hover')) {
      playTickTest('hover');
      return;
    }
    if (target.closest('#oi-sound-test-click')) {
      playTickTest('click');
      return;
    }
    if (target.closest('#oi-sound-fadeout')) {
      prefs.fadeOut = !prefs.fadeOut;
      savePrefs();
      syncSoundPanel();
      return;
    }
    if (target.closest('#oi-sound-ramp')) {
      prefs.rampUp = !prefs.rampUp;
      savePrefs();
      syncSoundPanel();
      return;
    }
    if (target.closest('#oi-sound-hiddenonly')) {
      prefs.notifyHiddenOnly = !prefs.notifyHiddenOnly;
      savePrefs();
      syncSoundPanel();
      return;
    }
    if (target.closest('#oi-sound-export')) {
      exportSoundPack();
      return;
    }
    if (target.closest('#oi-sound-reset')) {
      resetAllSoundSettings();
      return;
    }
    if (target.closest('#oi-tones-double')) {
      onDoubleStep();
      return;
    }
    if (target.closest('#oi-tones-oct-down')) {
      onTranspose(-1);
      return;
    }
    if (target.closest('#oi-tones-oct-up')) {
      onTranspose(1);
      return;
    }
    if (target.closest('#oi-tones-vibrato')) {
      editorMeta.vibrato = !editorMeta.vibrato;
      refreshEditorTools();
      return;
    }
    if (target.closest('#oi-tones-export')) {
      exportTones();
      return;
    }
    if (target.closest('#oi-tones-code-import')) {
      importShareCode();
    }
  }

  function onDocChange(event) {
    const target = event.target;
    if (!target) return;
    if (target.id === 'melodyWave') {
      updateWaveform();
      return;
    }
    if (target.id === 'oi-sound-lead') {
      prefs.leadSound = String(target.value || '').slice(0, 64);
      savePrefs();
      updateDiag();
      return;
    }
    if (target.id === 'oi-tones-file') {
      const file = target.files && target.files[0];
      if (file) {
        readFileText(file, (text) => {
          importTonesFromText(text);
          target.value = '';
        });
      }
      return;
    }
    if (target.closest && target.closest('#melodySteps')) {
      refreshEditorTools();
      return;
    }
    if (target.id === 'oi-tones-step') {
      refreshEditorTools();
      return;
    }
    if (target.id === 'oi-tones-chord') {
      onChordChange(target.value);
    }
  }

  function onDocInput(event) {
    const target = event.target;
    if (!target) return;
    if (target.id === 'oi-tones-loud') {
      editorMeta.loudness = clamp(Math.round(Number(target.value) / 5) * 5, 50, 150);
      const el = $('oi-tones-loud-val');
      if (el) el.textContent = `${editorMeta.loudness}%`;
      return;
    }
    if (target.dataset && target.dataset.oiPref) {
      onPrefInput(target);
      return;
    }
    if (target.id === 'oi-sound-filter') {
      soundFilter = String(target.value || '').slice(0, 40);
      renderSoundSelects();
    }
  }

  function installToneHooks() {
    OI.wrap('renderSettings', () => {
      enhanceSoundPanel();
    });
    OI.wrap('renderSoundSelects', () => {
      capturePickerOptions();
      applyPickerFilter();
    });
    OI.wrap('renderCustomSounds', () => {
      enhanceTonesList();
    });
    OI.wrap('buildMelodyEditor', () => {
      enhanceMelodyEditor();
    });
    OI.wrap('finishToneEdit', () => {
      draftChords = {};
      editorMeta = { loudness: 100, vibrato: false };
      refreshEditorTools();
    });
    if (typeof window.startEditTone === 'function') {
      const orig = window.startEditTone;
      window.startEditTone = function (id) {
        draftChords = {};
        editorMeta = { loudness: 100, vibrato: false };
        const out = orig.apply(this, arguments);
        try {
          loadEditorMetaForTone(id);
          refreshEditorTools();
        } catch (err) {
          /* keep the editor usable */
        }
        return out;
      };
    }
  }

  function safely(fn) {
    try {
      fn();
    } catch (err) {
      if (typeof console !== 'undefined' && console.error) console.error('[ideas-sound]', err);
    }
  }

  function init() {
    safely(installAudioHooks);
    safely(wrapFadeStarts);
    safely(installToneHooks);
    safely(() => {
      document.addEventListener('click', onDocClickCapture, true);
      document.addEventListener('click', onDocClick);
      document.addEventListener('change', onDocChange);
      document.addEventListener('input', onDocInput);
    });
    safely(pruneToneMeta);
    safely(ensureSoundExtras);
    safely(ensureToneTools);
    safely(applySoundOptionLabels);
    safely(capturePickerOptions);
    safely(applyPickerFilter);
    safely(enhanceSoundPanel);
    safely(enhanceMelodyEditor);
    safely(enhanceTonesList);
  }

  OI.ready(init);
})();
