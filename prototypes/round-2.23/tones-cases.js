'use strict';

/* Tones module — 50 tested idea prototypes for the 2.23 round. */

module.exports = function (H) {
  const { S, OH, add, must, round, clamp, NOTE_KEYS, NOTE_FREQ, URGENCY_SOUND, BUILTIN_MELODIES } = H;

  /* ===================== Batch 1 (1-5) — Note editing ===================== */

  add('Tones', 'Change the tone length (4 / 8 / 12 steps)', 'Great', ['Customization', 'QOL'], 'standalone', () => {
    const draft = ['C5', 'E5', 'G5', 'C6', 'rest', 'rest', 'rest', 'rest'];
    const setLength = (notes, n) => {
      const out = notes.slice(0, n);
      while (out.length < n) out.push('rest');
      return out;
    };
    const four = setLength(draft, 4);
    const twelve = setLength(draft, 12);
    must(four.length === 4 && twelve.length === 12 && twelve.filter((n) => n === 'rest').length === 8 && setLength(draft, 8).join() === draft.join());
    return `4 -> [${four.join(', ')}]; 8 -> unchanged; 12 -> adds 4 rests (current editor is fixed at 8 note boxes)`;
  });

  add('Tones', 'Trim trailing rests before saving', 'Good', ['QOL', 'Accessibility/Ease of use'], 'standalone', () => {
    const trim = (notes) => {
      const out = notes.slice();
      while (out.length > 1 && out[out.length - 1] === 'rest') out.pop();
      return out;
    };
    const a = trim(['C5', 'E5', 'G5', 'C6', 'rest', 'rest', 'rest', 'rest']);
    const b = trim(['rest', 'rest', 'rest']);
    const c = trim(['C5', 'rest', 'E5', 'rest']);
    must(a.length === 4 && b.length === 1 && c.length === 3);
    return `8 steps with 4 trailing rests -> 4 notes, loop 1.85 s -> 1.05 s at 0.2 s/step; all-rest -> 1 rest; middle rest kept [${c.join(', ')}]`;
  });

  add('Tones', 'Insert a rest in the middle of a tone', 'Good', ['QOL'], 'standalone', () => {
    const insertRest = (notes, at) => {
      const out = notes.slice();
      out.splice(at, 0, 'rest');
      return out;
    };
    const out = insertRest(['C5', 'E5', 'G5'], 1);
    must(out.join() === 'C5,rest,E5,G5' && out.length === 4);
    return `[C5, E5, G5] insert after step 1 -> [${out.join(', ')}]; 3 -> 4 steps with a pause between notes`;
  });

  add('Tones', 'Move a note up or down inside the tone', 'Good', ['Accessibility/Ease of use', 'QOL'], 'standalone', () => {
    const move = (notes, from, to) => {
      const out = notes.slice();
      const [n] = out.splice(from, 1);
      out.splice(to, 0, n);
      return out;
    };
    const out = move(['C5', 'E5', 'G5'], 2, 0);
    must(out.join() === 'G5,C5,E5');
    return `[C5, E5, G5] move step 3 to first -> [${out.join(', ')}]; same 3 notes, new order, 2 arrow-button clicks`;
  });

  add('Tones', 'Double a step to repeat a note', 'Good', ['QOL', 'Customization'], 'standalone', () => {
    const doubleStep = (notes, i) => {
      const out = notes.slice();
      out.splice(i + 1, 0, out[i]);
      return out;
    };
    const out = doubleStep(['C5', 'E5'], 0);
    must(out.join() === 'C5,C5,E5' && out.length === 3);
    return `[C5, E5] double step 1 -> [${out.join(', ')}]; loop grows 0.65 s -> 0.85 s at 0.2 s per step (with the 0.25 s gap)`;
  });

  /* ===================== Batch 2 (6-10) — Loop length, preview, presets ===================== */

  add('Tones', 'Show the loop length and step count under the editor', 'Good', ['Onboarding', 'Look/Feel'], 'standalone', () => {
    const loop = (steps, speed) => round(steps * speed + 0.25, 2);
    must(loop(8, 0.2) === 1.85 && loop(5, 0.2) === 1.25 && loop(3, 0.22) === 0.91);
    return `8 steps @0.2 s -> 1.85 s (1.6 s notes + 0.25 s gap); 5 notes -> 1.25 s; Standard 3 notes @0.22 s -> 0.91 s`;
  });

  add('Tones', 'Preview a tone with the real alert volume and speed', 'Good', ['QOL', 'Notifications'], 'standalone', () => {
    const preview = (steps, speed, urgency) => {
      const tone = URGENCY_SOUND[urgency];
      const step = round(speed * tone.pace, 3);
      return { step, gain: tone.gain, loop: round(steps * step, 3) };
    };
    const red = preview(8, 0.2, 'red');
    const mild = preview(3, 0.22, 'mild');
    must(red.step === 0.124 && red.gain === 0.26 && red.loop === 0.992 && mild.loop === 0.66);
    return `8-step 0.2 s tone as a RED timer -> step 0.124 s, gain 0.26, loop 0.992 s; Standard as mild -> loop 0.66 s`;
  });

  add('Tones', 'Stop button for a playing preview', 'Good', ['Accessibility/Ease of use', 'QOL'], 'standalone', () => {
    let token = 1;
    const queued = Array.from({ length: 8 }, () => ({ token }));
    token += 1;
    const played = queued.filter((q) => q.token === token).length;
    must(played === 0 && token === 2);
    return '8 queued notes -> Stop bumps the sound token 1 -> 2; all 8 pending notes are skipped (0 play); playMelody already has this token guard';
  });

  add('Tones', 'Preset starting points in the tone editor', 'Good', ['Onboarding', 'Customization'], 'standalone', () => {
    const presets = { Chime: ['C5', 'E5', 'G5', 'C6'], Beep: ['E5', 'rest', 'E5'], Siren: ['A5', 'C6', 'A5', 'C6'] };
    const load = (notes) => {
      const out = notes.slice(0, 8);
      while (out.length < 8) out.push('rest');
      return out;
    };
    const c = load(presets.Chime);
    const s = load(presets.Siren);
    must(c.length === 8 && c.indexOf('rest') === 4 && s.filter((n) => n === 'rest').length === 4);
    return `Chime -> [${c.join(', ')}]; Siren -> [${s.join(', ')}]; 3 starting points, all padded to the 8-step editor`;
  });

  add('Tones', 'Save a tone and set it as the timer sound in one click', 'Great', ['Integration', 'QOL'], 'standalone', () => {
    let seq = 1;
    const sounds = { alert: 'default', reminder: 'default', custom: [] };
    const saveAndUse = (name, notes) => {
      seq += 1;
      const id = `c${seq}`;
      sounds.custom.unshift({ id, name, notes });
      sounds.alert = id;
      return id;
    };
    const id = saveAndUse('Ping', ['C5', 'G5']);
    must(id === 'c2' && sounds.alert === 'c2' && sounds.reminder === 'default' && sounds.custom.length === 1);
    return 'saved "Ping" -> timer sound = c2, reminder stays "default", 1 tone stored; 1 click instead of Save then pick it in Sound';
  });

  /* ===================== Batch 3 (11-15) — Names and the saved-tone list ===================== */

  add('Tones', 'Duplicate-name check when saving a tone', 'Good', ['Accessibility/Ease of use'], 'standalone', () => {
    const existing = ['Standard', 'Chime', 'Pulse', 'Alarm', 'Beep'];
    const suggest = (name) => {
      const base = String(name || '').trim().slice(0, 20);
      if (!existing.includes(base)) return base;
      for (let i = 2; i < 100; i += 1) {
        const cand = `${base} ${i}`.slice(0, 24);
        if (!existing.includes(cand)) return cand;
      }
      return base;
    };
    must(suggest('Beep') === 'Beep 2' && suggest('Beep 2') === 'Beep 2' && suggest('My tone') === 'My tone');
    return '"Beep" is taken -> suggest "Beep 2"; "Beep 2" is free -> kept; "My tone" -> unchanged; built-ins count as taken';
  });

  add('Tones', 'Rename a saved tone with name checks', 'Good', ['Customization', 'QOL'], 'standalone', () => {
    const rename = (name) => {
      const clean = String(name || '').trim().slice(0, 24);
      return clean ? { ok: true, name: clean } : { ok: false, error: 'Add a name.' };
    };
    const a = rename('  My Beep  ');
    const b = rename('x'.repeat(30));
    const c = rename('   ');
    must(a.ok && a.name === 'My Beep' && b.ok && b.name.length === 24 && !c.ok && c.error === 'Add a name.');
    return `"  My Beep  " -> "${a.name}"; 30 chars -> cut to ${b.name.length}; blank -> "${c.error}"`;
  });

  add('Tones', 'Edit a saved tone back into the editor', 'Brilliant', ['Customization', 'QOL'], 'standalone', () => {
    const list = [
      { id: 'c1', name: 'Beep', notes: ['C5', 'E5', 'G5', 'C6', 'rest', 'rest', 'rest', 'rest'], speed: 0.32, wave: 'square' },
      { id: 'c2', name: 'Ping', notes: ['E5'], speed: 0.2, wave: 'sine' },
    ];
    const loadEditor = (id) => {
      const s = list.find((x) => x.id === id);
      return s ? { editId: s.id, name: s.name, notes: s.notes.length, speed: s.speed, wave: s.wave } : { editId: null, name: '', speed: 0.2, wave: 'sine' };
    };
    const draft = loadEditor('c1');
    const saved = list.map((x) => (x.id === 'c1' ? { ...x, name: draft.name, wave: 'triangle' } : x));
    must(draft.editId === 'c1' && draft.name === 'Beep' && draft.notes === 8 && draft.speed === 0.32 && draft.wave === 'square' && saved.length === 2);
    return 'load "Beep" -> editor shows 8 notes, 0.32 s, square; Save updates id c1 in place, list stays 2 tones (today tones can only be played or deleted)';
  });

  add('Tones', 'Duplicate a saved tone (Tones list)', 'Good', ['QOL', 'Customization'], 'standalone', () => {
    let seq = 2;
    const uid = () => { seq += 1; return `c${seq}`; };
    let list = [{ id: 'c1', name: 'Beep' }, { id: 'c2', name: 'Ping' }];
    const dup = (lid, id) => {
      const src = lid.find((x) => x.id === id);
      return src ? [{ ...src, id: uid(), name: `${src.name} copy`.slice(0, 24) }, ...lid] : lid;
    };
    const out = dup(list, 'c1');
    must(out.length === 3 && out[0].name === 'Beep copy' && out[0].id === 'c3');
    return '2 tones, duplicate "Beep" -> "Beep copy" at top with id c3; list 2 -> 3; original untouched';
  });

  add('Tones', 'Search box for the saved-tone list', 'Meh/Ok', ['Accessibility/Ease of use'], 'standalone', () => {
    const list = [{ name: 'Alarm' }, { name: 'Alarm soft' }, { name: 'Beep' }, { name: 'Chime' }, { name: 'Pulse' }, { name: 'Zap' }];
    const filter = (q) => {
      const s = String(q || '').trim().toLowerCase();
      return s ? list.filter((x) => x.name.toLowerCase().includes(s)) : list;
    };
    must(filter('alarm').length === 2 && filter('zz').length === 0 && filter('').length === 6);
    return '6 tones: "alarm" -> 2 (Alarm, Alarm soft); "zz" -> 0; empty -> 6; the saved list is capped at 20 tones, so the box is a small win';
  });

  /* ===================== Batch 4 (16-20) — Share codes and JSON import/export ===================== */

  add('Tones', 'Export a tone as a share code', 'Good', ['Data', 'Integration'], 'standalone', () => {
    const tone = { name: 'Beep', notes: ['C5', 'E5', 'G5', 'C6', 'rest', 'rest', 'rest', 'rest'], speed: 0.2, wave: 'square' };
    const code = Buffer.from(JSON.stringify({ v: 1, ...tone })).toString('base64url');
    const back = JSON.parse(Buffer.from(code, 'base64url').toString('utf8'));
    must(back.v === 1 && back.name === 'Beep' && back.notes.length === 8 && code.length < 160);
    return `"Beep" -> share code ${code.length} chars ("${code.slice(0, 28)}…"); decode gives the same 8 notes, 0.2 s, square`;
  });

  add('Tones', 'Import a tone from a share code', 'Good', ['Data', 'Integration'], 'helper', () => {
    const tone = { v: 1, name: 'Beep', notes: ['C5', 'E5'], speed: 0.2, wave: 'square' };
    const code = Buffer.from(JSON.stringify(tone)).toString('base64url');
    const decode = (text) => {
      try {
        const d = JSON.parse(Buffer.from(String(text), 'base64url').toString('utf8'));
        const norm = S.normalizeCustomSound({ id: 'c_import', ...d });
        return norm ? { ok: true, tone: norm } : { ok: false, error: 'Not a tone code.' };
      } catch (err) {
        return { ok: false, error: 'Not a tone code.' };
      }
    };
    const ok = decode(code);
    const bad = decode('not-a-code');
    must(ok.ok && ok.tone.name === 'Beep' && ok.tone.notes.length === 2 && !bad.ok && bad.error === 'Not a tone code.');
    return `valid code -> tone "${ok.tone.name}" with ${ok.tone.notes.length} notes, ${ok.tone.speed} s, ${ok.tone.wave}; garbage -> "${bad.error}" (no crash)`;
  });

  add('Tones', 'Export all saved tones as one JSON file', 'Good', ['Data', 'Integration'], 'standalone', () => {
    const custom = [
      { id: 'c1', name: 'Beep', notes: ['C5', 'E5'], speed: 0.2, wave: 'square' },
      { id: 'c2', name: 'Ping', notes: ['G5'], speed: 0.3, wave: 'sine' },
      { id: 'c3', name: 'Zap', notes: ['A5'], speed: 0.12, wave: 'sawtooth' },
      { id: 'c4', name: 'Soft', notes: ['C4'], speed: 0.32, wave: 'triangle' },
    ];
    const json = JSON.stringify({ format: 'overlay-tones', version: 1, tones: custom });
    const back = JSON.parse(json);
    must(back.tones.length === 4 && json.length > 200 && back.format === 'overlay-tones');
    return `4 saved tones -> ${json.length} chars JSON with format "overlay-tones", version 1, names [${back.tones.map((t) => t.name).join(', ')}]`;
  });

  add('Tones', 'Import tones from JSON with the 20-tone cap', 'Good', ['Data', 'Security'], 'helper', () => {
    const raw = {
      format: 'overlay-tones', version: 1,
      tones: Array.from({ length: 25 }, (_, i) => ({ id: `x${i}`, name: `Tone ${i}`, notes: ['C5'], speed: 0.2, wave: 'sine' }))
        .concat([{ id: 'b1', name: 'Bad', notes: 'nope' }, { id: 'b2' }, { id: 'b3', name: 'No notes' }]),
    };
    const imported = (Array.isArray(raw.tones) ? raw.tones : []).map(S.normalizeCustomSound).filter(Boolean);
    const kept = imported.slice(0, S.MAX_CUSTOM_SOUNDS);
    must(imported.length === 25 && kept.length === 20);
    return `28 entries (25 valid, 3 bad) -> ${imported.length} valid, kept ${kept.length} (cap ${S.MAX_CUSTOM_SOUNDS}), 3 skipped, 5 dropped by the cap; no throw`;
  });

  add('Tones', 'Reject an unsafe tone payload', 'Good', ['Security', 'Data'], 'helper', () => {
    const norm = S.normalizeCustomSound({ id: '../../etc/passwd', name: '<img src=x onerror=1>', notes: ['C5', null, 'Z9', -5, 999999], speed: 100, wave: 'evil' });
    const safeId = /^[a-z0-9-]+$/i.test(norm.id) && norm.id.length >= 8;
    must(norm.id !== '../../etc/passwd' && safeId && norm.name.length <= 24 && norm.notes.join(',') === 'C5,rest,rest,20,20000' && norm.speed === 1 && norm.wave === 'sine');
    return `bad id -> new safe id (${norm.id.length} chars, no slashes); name cut to ${norm.name.length} chars -> "${norm.name}"; notes [C5, null, Z9, -5, 999999] -> [${norm.notes.join(', ')}]; speed 100 -> ${norm.speed}; wave "evil" -> ${norm.wave}`;
  });

  /* ===================== Batch 5 (21-25) — Notes, octaves, tempo, loudness ===================== */

  add('Tones', 'Transpose a tone up or down an octave', 'Good', ['Customization', 'QOL'], 'standalone', () => {
    const transpose = (notes, dir) => notes.map((n) => {
      if (n === 'rest' || !NOTE_KEYS.includes(n)) return n;
      const letter = n.slice(0, -1);
      const oct = Number(n.slice(-1)) + dir;
      const cand = letter + oct;
      return NOTE_KEYS.includes(cand) ? cand : n;
    });
    const up = transpose(['C5', 'E4', 'rest', 'C6'], 1);
    const down = transpose(['C5', 'E4', 'rest', 'C6'], -1);
    must(up.join() === 'C6,E5,rest,C6' && down.join() === 'C4,E4,rest,C5');
    return `up: C5→C6, E4→E5, C6 stays C6 (no C7 in NOTE_KEYS), rest stays -> [${up.join(', ')}]; down: C5→C4, C6→C5, E4 stays E4 -> [${down.join(', ')}]`;
  });

  add('Tones', 'Allow sharp and flat notes (C#5, Bb4)', 'Good', ['Customization'], 'helper', () => {
    const accepts = (n) => /^[A-G](#|b)?[4-6]$/.test(n);
    const f = round(NOTE_FREQ.C5 * Math.pow(2, 1 / 12), 2);
    const cur = S.normalizeCustomSound({ id: 'c1', name: 'Sharp', notes: ['C#5'], speed: 0.2, wave: 'sine' });
    must(accepts('C#5') && accepts('Bb4') && !accepts('C#7') && f === 554.36 && cur.notes[0] === 'rest');
    return `C#5 accepted -> ${f} Hz (+1 semitone from 523.25); current normalizeCustomSound turns "C#5" into "${cur.notes[0]}" (naturals C4–C6 only)`;
  });

  add('Tones', 'Chord step (two notes at once)', 'Good', ['Customization', 'Look/Feel'], 'standalone', () => {
    const stepFreqs = (step) => (Array.isArray(step) ? step : [step]).map((n) => NOTE_FREQ[n] || 0).filter(Boolean);
    const chord = stepFreqs(['C5', 'E5']);
    const total = round(chord.reduce((s, f) => s + f, 0), 2);
    must(chord.join(',') === '523.25,659.25' && total === 1182.5);
    return `step [C5, E5] -> ${chord[0]} Hz + ${chord[1]} Hz at the same offset (sum ${total}); 8 steps still fit; playMelody would call playNote twice at one index`;
  });

  add('Tones', 'Tempo slider (80–500 ms per note)', 'Great', ['Customization', 'QOL'], 'standalone', () => {
    const ms = [80, 200, 500];
    const loops = ms.map((v) => round((v / 1000) * 8, 2));
    must(loops.join(',') === '0.64,1.6,4' && ms.every((v) => v >= 80 && v <= 500));
    return `8-note loop at 80 / 200 / 500 ms -> ${loops.join(' / ')} s (no loop gap); current picker has only Fast 120 ms, Med 200 ms, Slow 320 ms`;
  });

  add('Tones', 'Loudness slider per saved tone', 'Good', ['Customization'], 'standalone', () => {
    const gainFor = (urgency, toneGain) => round(clamp(URGENCY_SOUND[urgency].gain * toneGain, 0.01, 0.3), 3);
    const mild = gainFor('mild', 1.5);
    const red = gainFor('red', 1.5);
    const normal = gainFor('mild', 1);
    must(mild === 0.165 && red === 0.3 && normal === 0.11);
    return `tone gain 1.5 -> mild 0.165, RED 0.39 clamped to 0.3; gain 1 -> mild 0.11; 1 stored number per custom tone`;
  });

  /* ===================== Batch 6 (26-30) — Sound shaping ===================== */

  add('Tones', 'Soft attack and release on each note', 'Good', ['Look/Feel', 'QOL'], 'standalone', () => {
    const env = (t, dur, attack = 0.03, release = 0.05) => {
      if (t <= 0 || t >= dur) return 0;
      if (t < attack) return round(t / attack, 2);
      if (t > dur - release) return round((dur - t) / release, 2);
      return 1;
    };
    const d = 0.2;
    must(env(0.015, d) === 0.5 && env(0.1, d) === 1 && env(0.175, d) === 0.5 && env(0, d) === 0 && env(d, d) === 0);
    return 'note 0.2 s with 30 ms attack / 50 ms release: gain 0 at 0, 0.5 at 15 ms, 1 at 100 ms, 0.5 at 175 ms, 0 at 200 ms; playNote now ramps in 15 ms and fades at the end';
  });

  add('Tones', 'Vibrato option for warm tones', 'Good', ['Customization', 'Look/Feel'], 'standalone', () => {
    const t = 0.05;
    const cents = 8 * Math.sin(2 * Math.PI * 5.5 * t);
    const f = round(NOTE_FREQ.C5 * Math.pow(2, cents / 1200), 2);
    must(f === 525.64);
    return `C5 523.25 Hz + 8-cent vibrato at 5.5 Hz: at 50 ms -> ${f} Hz (+${round(f - 523.25, 2)} Hz); peak +${round(523.25 * (Math.pow(2, 8 / 1200) - 1), 2)} Hz`;
  });

  add('Tones', 'Small waveform preview beside the type picker', 'Good', ['Look/Feel', 'Onboarding'], 'standalone', () => {
    const sample = (wave, p) => {
      if (wave === 'sine') return round(Math.sin(2 * Math.PI * p), 3);
      if (wave === 'square') return p < 0.5 ? 1 : -1;
      if (wave === 'triangle') return round(p < 0.25 ? p * 4 : p < 0.75 ? 2 - p * 4 : p * 4 - 4, 3);
      return round(2 * p - 1, 3);
    };
    const waves = ['sine', 'square', 'triangle', 'sawtooth'];
    const shapes = waves.map((w) => [0.125, 0.375, 0.625, 0.875].map((p) => sample(w, p)).join(','));
    must(new Set(shapes).size === 4 && shapes[0] === '0.707,0.707,-0.707,-0.707' && shapes[1] === '1,1,-1,-1');
    return `4 samples per shape -> sine ${shapes[0]} · square ${shapes[1]} · triangle ${shapes[2]} · saw ${shapes[3]}; 16-point polyline = 1 tiny SVG`;
  });

  add('Tones', 'Noise burst as a tone layer', 'Meh/Ok', ['Customization', 'Look/Feel'], 'standalone', () => {
    const level = (t, decay = 0.06) => round(Math.exp(-t / decay), 3);
    must(level(0) === 1 && level(0.06) === 0.368 && level(0.2) === 0.036);
    return 'noise burst envelope (60 ms decay): 1.00 at 0 ms -> 0.368 at 60 ms -> 0.036 at 200 ms; needs a Web Audio noise buffer, no extra storage';
  });

  add('Tones', 'Stereo pan for saved tones', 'Meh/Ok', ['Look/Feel'], 'standalone', () => {
    const pan = 0.5;
    const angle = ((pan + 1) * Math.PI) / 4;
    const left = round(Math.cos(angle), 2);
    const right = round(Math.sin(angle), 2);
    const mid = (1 * Math.PI) / 4;
    const ml = round(Math.cos(mid), 2);
    const mr = round(Math.sin(mid), 2);
    must(left === 0.38 && right === 0.92 && ml === 0.71 && mr === 0.71);
    return `pan +0.5 -> left ${left}, right ${right}; pan 0 -> ${ml} / ${mr} (equal); Web Audio StereoPannerNode takes -1..1; playNote is mono today`;
  });

  /* ===================== Batch 7 (31-35) — Limits and safety ===================== */

  add('Tones', 'Warn when the 21st tone pushes one out', 'Great', ['Accessibility/Ease of use', 'Data'], 'standalone', () => {
    const custom = Array.from({ length: 20 }, (_, i) => ({ id: `c${i}`, name: `Tone ${i + 1}`, notes: ['C5'], speed: 0.2, wave: 'sine' }));
    const save = (list, tone) => {
      const next = [tone, ...list];
      const dropped = next.length > S.MAX_CUSTOM_SOUNDS ? next[next.length - 1] : null;
      return { list: next.slice(0, S.MAX_CUSTOM_SOUNDS), dropped, notice: dropped ? `Tone limit ${S.MAX_CUSTOM_SOUNDS} reached. "${dropped.name}" was removed.` : '' };
    };
    const out = save(custom, { id: 'c99', name: 'New', notes: ['G5'], speed: 0.2, wave: 'sine' });
    must(out.list.length === 20 && out.dropped.name === 'Tone 20' && /Tone 20/.test(out.notice));
    return `20 saved tones + 1 new -> kept 20; dropped "Tone 20"; notice "${out.notice}" (current code slices 0..20 with no message)`;
  });

  add('Tones', 'List built-in tones beside custom ones with a label', 'Good', ['Onboarding', 'Look/Feel'], 'standalone', () => {
    const rows = Object.keys(BUILTIN_MELODIES).map((id) => ({ name: BUILTIN_MELODIES[id].name, kind: 'Built-in' }))
      .concat([{ name: 'Beep', kind: 'Custom' }, { name: 'Ping', kind: 'Custom' }]);
    must(rows.length === 6 && rows.filter((r) => r.kind === 'Built-in').length === 4 && rows[4].kind === 'Custom');
    return `list = 4 built-in (Standard, Chime, Pulse, Alarm) + 2 custom -> 6 rows with a "Built-in" / "Custom" label; current Saved tones lists custom only`;
  });

  add('Tones', 'Confirm before deleting a tone that is in use', 'Great', ['Data', 'QOL'], 'standalone', () => {
    const data = {
      timers: [{ sound: 'c1' }, { sound: 'c1' }],
      alarms: [{ sound: 'c1' }],
      reminders: [{ sound: 'c1' }],
      sounds: { alert: 'c1', reminder: 'default' },
    };
    const uses = {
      timers: data.timers.filter((x) => x.sound === 'c1').length,
      alarms: data.alarms.filter((x) => x.sound === 'c1').length,
      reminders: data.reminders.filter((x) => x.sound === 'c1').length,
      timerSound: data.sounds.alert === 'c1',
    };
    const parts = [`${uses.timers} timers`, `${uses.alarms} alarm`, `${uses.reminders} reminder`];
    if (uses.timerSound) parts.push('the timer sound');
    must(parts.join(', ') === '2 timers, 1 alarm, 1 reminder, the timer sound');
    return `prompt "Beep is used by ${parts.join(', ')}. Delete it?" -> confirm first; 0 uses -> delete at once`;
  });

  add('Tones', 'Undo a deleted tone for 10 seconds', 'Good', ['QOL', 'Data'], 'standalone', () => {
    let list = [{ id: 'c1', name: 'Beep' }, { id: 'c2', name: 'Ping' }];
    let lastDeleted = null;
    const del = (id) => {
      const idx = list.findIndex((x) => x.id === id);
      if (idx < 0) return;
      lastDeleted = { tone: list[idx], idx, at: 1000 };
      list = list.filter((x) => x.id !== id);
    };
    const undo = (now) => {
      if (!lastDeleted || now - lastDeleted.at > 10000) return false;
      list = [...list.slice(0, lastDeleted.idx), lastDeleted.tone, ...list.slice(lastDeleted.idx)];
      lastDeleted = null;
      return true;
    };
    del('c1');
    const ok = undo(5000);
    must(list.length === 2 && ok && list.map((x) => x.name).join(',') === 'Beep,Ping');
    del('c1');
    must(undo(20000) === false && list.length === 1);
    return 'delete "Beep" -> Undo at 5 s restores it at index 0 ([Beep, Ping]); Undo at 20 s (past 10 s) -> refused, list stays 1';
  });

  add('Tones', 'Refuse to save a tone that is all rests', 'Great', ['Accessibility/Ease of use', 'Security'], 'standalone', () => {
    const validate = (notes) => (notes.some((n) => n !== 'rest') ? { ok: true } : { ok: false, error: 'Add at least one note; the tone is silent.' });
    const bad = validate(['rest', 'rest', 'rest', 'rest', 'rest', 'rest', 'rest', 'rest']);
    const good = validate(['rest', 'rest', 'C5', 'rest']);
    must(!bad.ok && good.ok && bad.error === 'Add at least one note; the tone is silent.');
    return `8 rests -> "${bad.error}"; 1 note + 7 rests -> ok; the editor saves a silent tone today without a warning`;
  });

  /* ===================== Batch 8 (36-40) — Links to Sound and the editor ===================== */

  add('Tones', 'Saved-tone badges show where a tone is used', 'Good', ['Onboarding', 'Accessibility/Ease of use'], 'standalone', () => {
    const settings = { sounds: { alert: 'c1', reminder: 'c2' } };
    const badges = (id) => [settings.sounds.alert === id ? 'Timer sound' : '', settings.sounds.reminder === id ? 'Reminder sound' : ''].filter(Boolean);
    must(badges('c1').join() === 'Timer sound' && badges('c2').join() === 'Reminder sound' && badges('c3').length === 0);
    return '"Beep" c1 -> "Timer sound"; "Ping" c2 -> "Reminder sound"; unused tone -> no badge; the list shows notes, ms and wave only today';
  });

  add('Tones', 'Edit link on custom tones in the Sound picker', 'Good', ['Integration', 'Accessibility/Ease of use'], 'standalone', () => {
    const state = { tab: 'sound', editId: null };
    const openEditor = (id) => { state.tab = 'tones'; state.editId = id; };
    openEditor('c2');
    must(state.tab === 'tones' && state.editId === 'c2');
    return 'click Edit on a custom tone in Sound -> tab "tones", editor opens that tone (editId c2); 1 click, no hunting in the Saved tones list';
  });

  add('Tones', 'Clone a built-in tone into the editor', 'Good', ['Customization', 'Onboarding'], 'standalone', () => {
    const load = (id) => {
      const m = BUILTIN_MELODIES[id];
      const notes = m.notes.slice(0, 8);
      while (notes.length < 8) notes.push('rest');
      return { name: `${m.name} copy`, notes, speed: m.speed, wave: m.wave };
    };
    const d = load('chime');
    must(d.notes.length === 8 && d.notes.join() === 'C5,E5,G5,C6,rest,rest,rest,rest' && d.name === 'Chime copy' && d.speed === 0.3);
    return `Chime -> editor "Chime copy" with [${d.notes.join(', ')}], 0.3 s, sine; 4 built-ins become editable starting points`;
  });

  add('Tones', 'Randomize all notes with a dice button', 'Meh/Ok', ['Look/Feel', 'QOL'], 'standalone', () => {
    const keys = NOTE_KEYS.filter((k) => k !== 'rest');
    const pick = (seed) => {
      let s = seed;
      const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
      return Array.from({ length: 8 }, () => keys[Math.floor(rnd() * keys.length)]);
    };
    const a = pick(7);
    const b = pick(7);
    must(a.join() === b.join() && a.every((k) => keys.includes(k)) && a.length === 8);
    return `seed 7 -> [${a.join(', ')}]; same seed repeats; 8 real notes from ${keys.length} keys (no rests); novelty button, little study value`;
  });

  add('Tones', 'Warn when a tone is cut at the 64-note storage cap', 'Good', ['Data', 'Performance'], 'helper', () => {
    const raw = Array.from({ length: 70 }, (_, i) => (i % 2 ? 'C5' : 'rest'));
    const norm = S.normalizeCustomSound({ id: 'c1', name: 'Long', notes: raw, speed: 0.1, wave: 'sine' });
    const dropped = raw.length - norm.notes.length;
    must(norm.notes.length === 64 && dropped === 6);
    return `70 notes -> normalizeCustomSound keeps 64, drops ${dropped}; message "Tone cut to 64 notes (6 dropped)"; the editor only makes 8 notes today`;
  });

  /* ===================== Batch 9 (41-45) — Defaults, labels, clean-up ===================== */

  add('Tones', 'Tick "Use as timer/reminder default" at save time', 'Good', ['Customization', 'Notifications'], 'standalone', () => {
    const settings = { sounds: { alert: 'default', reminder: 'default', custom: [] } };
    const saveTone = (name, opts) => {
      const id = `c${settings.sounds.custom.length + 1}`;
      settings.sounds.custom.unshift({ id, name, notes: ['C5'] });
      if (opts.timer) settings.sounds.alert = id;
      if (opts.reminder) settings.sounds.reminder = id;
      return id;
    };
    const id = saveTone('Ping', { timer: true, reminder: true });
    must(id === 'c1' && settings.sounds.alert === 'c1' && settings.sounds.reminder === 'c1');
    return 'save "Ping" with "Timer default" + "Reminder default" ticked -> both pickers become c1; unticked -> pickers unchanged';
  });

  add('Tones', 'Sound picker shows the notes of a tone', 'Good', ['Onboarding', 'Accessibility/Ease of use'], 'standalone', () => {
    const label = (id) => {
      const m = BUILTIN_MELODIES[id];
      return `${m.name} (${m.notes.filter((n) => n !== 'rest').join(' ')})`;
    };
    must(label('chime') === 'Chime (C5 E5 G5 C6)' && label('alarm') === 'Alarm (G5 C6 G5 C6)' && label('pulse') === 'Pulse (A4 A4 A4)');
    return `picker labels -> "${label('chime')}" · "${label('alarm')}" · "${label('pulse')}"; rests hidden so the option stays short`;
  });

  add('Tones', 'Mute the tone preview while an alert is ringing', 'Meh/Ok', ['QOL', 'Notifications'], 'standalone', () => {
    const preview = (ringOpen) => (ringOpen ? { played: false, message: 'Alert is ringing; preview muted.' } : { played: true, message: '' });
    const a = preview(true);
    const b = preview(false);
    must(!a.played && /muted/.test(a.message) && b.played);
    return `alert ringing -> preview skipped: "${a.message}"; no alert -> preview plays; stops two tones fighting each other`;
  });

  add('Tones', 'Auto-name an empty tone from its notes', 'Good', ['Accessibility/Ease of use', 'Onboarding'], 'standalone', () => {
    const autoName = (notes, count) => {
      const real = notes.filter((n) => n !== 'rest');
      return real.length ? real.slice(0, 4).join(' ').slice(0, 24) : `Tone ${count}`;
    };
    must(autoName(['C5', 'E5', 'G5', 'rest'], 3) === 'C5 E5 G5' && autoName(['rest', 'rest'], 3) === 'Tone 3');
    return 'blank name + [C5, E5, G5, rest] -> "C5 E5 G5"; all rests -> "Tone 3"; the current fallback is always "Tone 3"';
  });

  add('Tones', 'Reorder saved tones with up / down buttons', 'Good', ['Customization', 'QOL'], 'standalone', () => {
    const move = (list, id, dir) => {
      const i = list.findIndex((x) => x.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= list.length) return list.slice();
      const out = list.slice();
      const [item] = out.splice(i, 1);
      out.splice(j, 0, item);
      return out;
    };
    const list = [{ id: 'c1', name: 'Beep' }, { id: 'c2', name: 'Ping' }];
    const up = move(list, 'c2', -1);
    const edge = move(list, 'c1', -1);
    must(up.map((x) => x.name).join(',') === 'Ping,Beep' && edge.map((x) => x.name).join(',') === 'Beep,Ping');
    return `[Beep, Ping], move Ping up -> [${up.map((x) => x.name).join(', ')}]; move Beep up at the top edge -> [${edge.map((x) => x.name).join(', ')}] (unchanged); the order would drive the Sound picker`;
  });

  /* ===================== Batch 10 (46-50) — Rejected ideas ===================== */

  add('Tones', 'Record a tone by humming into the mic', 'Worse', ['Accessibility/Ease of use', 'Security'], 'standalone', () => {
    const nav = typeof globalThis.navigator !== 'undefined' ? globalThis.navigator : null;
    const hasMic = Boolean(nav && nav.mediaDevices && typeof nav.mediaDevices.getUserMedia === 'function');
    must(!hasMic);
    return 'no mic capture or pitch detector in the runtime (navigator.mediaDevices absent); needs a microphone permission, pitch tracking and privacy text; rejected for now';
  });

  add('Tones', 'Import MP3 or WAV files as alert sounds', 'Worse', ['Data', 'Performance'], 'standalone', () => {
    const mb = 3 * 1024 * 1024;
    const quota = 5 * 1024 * 1024;
    const pct = Math.round((mb / quota) * 100);
    must(pct === 60);
    return `one 3 MB MP3 in the state JSON = ${pct}% of a 5 MB localStorage quota; needs disk storage, an audio decoder and media cleanup; rejected`;
  });

  add('Tones', 'Random tone on each loop', 'Worse', ['Notifications', 'Look/Feel'], 'standalone', () => {
    const pool = Object.keys(BUILTIN_MELODIES);
    const picks = [pool[0], pool[1], pool[2]];
    must(new Set(picks).size === 3);
    return `3 loops -> [${picks.join(', ')}] (3 different tones); the same alert changes tone every loop, so it stops being recognisable; rejected`;
  });

  add('Tones', 'A synthesized voice that shouts "TIME\'S UP"', 'Worse', ['Notifications', 'Accessibility/Ease of use'], 'standalone', () => {
    const hasTts = typeof globalThis.speechSynthesis !== 'undefined';
    must(!hasTts);
    return 'no speechSynthesis in the test runtime; needs an offline voice, a voice/language pick and a rule for private notes; rejected for now';
  });

  add('Tones', '60-second song tones', 'Worse', ['Notifications', 'Performance'], 'helper', () => {
    const need = Math.round(60 / 0.2);
    const norm = S.normalizeCustomSound({ id: 'c1', name: 'Song', notes: Array.from({ length: need }, () => 'C5'), speed: 0.2, wave: 'sine' });
    const secs = round(norm.notes.length * norm.speed, 1);
    must(need === 300 && norm.notes.length === 64 && secs === 12.8);
    return `60 s at 0.2 s/note -> ${need} notes; normalizeCustomSound keeps ${norm.notes.length} (${secs} s max); alert loops are capped on purpose; rejected`;
  });
};
