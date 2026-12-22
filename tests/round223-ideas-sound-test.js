'use strict';

/* Overlay 2.23 Good/Great ideas: Sound + Tones pure-helper checks.
   Run: node tests/round223-ideas-sound-test.js */

const fs = require('fs');
const vm = require('vm');

const ctx = {
  window: {},
  Buffer,
  TextEncoder,
  TextDecoder,
  btoa,
  atob,
  console,
  Date,
  Math,
  JSON,
  Number,
  String,
  Array,
  Object,
  Set,
  Map,
  RegExp,
  Error,
  Promise,
  parseFloat,
  parseInt,
  isNaN,
  setTimeout,
  clearTimeout,
};
vm.createContext(ctx);
['app/ideas-kit.js', 'app/ideas-sound.js'].forEach((file) => {
  vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, { filename: file });
});
const S = ctx.window.OverlayIdeasSound;
const results = [];
const check = (name, cond, detail) => results.push({ name, ok: Boolean(cond), detail: cond ? undefined : detail });
const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

check('API exposes the sound and tone helpers', Boolean(S && S.normalizePrefs && S.encodeToneShare && S.waveformPath && S.leadPlan && S.buildSoundPack));

/* ---------- preferences and volume maths ---------- */
{
  const d = S.normalizePrefs(null);
  check('prefs default to full volume, fade and ramp on, same lead', d.master === 100 && d.volumes.timer === 100 && d.volumes.alarm === 100 && d.volumes.reminder === 100 && d.ticks.hover === 100 && d.ticks.click === 100 && d.fadeOut === true && d.rampUp === true && d.leadSound === '' && d.notifyHiddenOnly === true);
  const n = S.normalizePrefs({ master: 140, volumes: { timer: 37, alarm: -9, reminder: 0 }, ticks: { hover: 52, click: 300 }, fadeOut: false, rampUp: false, leadSound: '  soft  ', notifyHiddenOnly: false });
  check('prefs clamp to 5% steps and keep switches', n.master === 100 && n.volumes.timer === 35 && n.volumes.alarm === 0 && n.volumes.reminder === 0 && n.ticks.hover === 50 && n.ticks.click === 100 && n.fadeOut === false && n.rampUp === false && n.leadSound === 'soft' && n.notifyHiddenOnly === false);
  check('prefs survive junk values', S.normalizePrefs({ master: 'x', volumes: 'no', ticks: [] }).master === 100 && S.normalizePrefs('nope').volumes.alarm === 100);
}
{
  const p = { master: 50, volumes: { timer: 50, alarm: 100, reminder: 0 } };
  check('master and timer volume multiply', near(S.scaleFor(p, 'timer', 100), 0.25));
  check('preview scale uses master and loudness only', near(S.scaleFor(p, null, 120), 0.6));
  check('alarm volume with loud tone reaches 150% of base', near(S.scaleFor(p, 'alarm', 150), 0.75));
  check('a muted kind has zero scale', S.scaleFor(p, 'reminder', 100) === 0);
  check('zero master mutes alerts', S.scaleFor({ master: 0 }, 'timer', 100) === 0);
  check('loudness clamps to 50-150', near(S.scaleFor({ master: 100 }, null, 500), 1.5) && near(S.scaleFor({ master: 100 }, null, 1), 0.5));
  check('tick scale follows the hover and click sliders', near(S.tickScale({ ticks: { hover: 25, click: 60 } }, 'hover'), 0.25) && near(S.tickScale({ ticks: { hover: 25, click: 60 } }, 'click'), 0.6) && S.tickScale({}, 'other') === 1);
}
{
  const p = S.normalizePrefs(null);
  check('ramp starts at 35% and rises over 3 s', near(S.envelopeAt(1000, 1000, 20000, p), 0.35) && near(S.envelopeAt(2500, 1000, 20000, p), 0.675) && near(S.envelopeAt(4000, 1000, 20000, p), 1));
  check('fade lowers the last 2 s to zero', near(S.envelopeAt(19000, 1000, 20000, p), 0.5) && near(S.envelopeAt(20000, 1000, 20000, p), 0) && S.envelopeAt(21000, 1000, 20000, p) === 0);
  check('ramp and fade can be switched off', near(S.envelopeAt(1000, 1000, 20000, { rampUp: false }), 1) && near(S.envelopeAt(19000, 1000, 20000, { fadeOut: false }), 1));
  check('envelope combines ramp and fade at the end', near(S.envelopeAt(19500, 1000, 20000, p), 0.25) && near(S.envelopeAt(1000, 1000, 20000, { rampUp: true, fadeOut: true }), 0.35));
  check('envelope is 1 without an alert window', S.envelopeAt(5000, 0, 0, p) === 1);
}

/* ---------- notes, doubles, transpose, chords ---------- */
{
  const src = ['C5', 'E5', 'rest', 'rest'];
  const out = S.trimTrailingRests(src);
  check('trailing rests are trimmed before saving', same(out, ['C5', 'E5']) && same(src, ['C5', 'E5', 'rest', 'rest']));
  check('inner rests stay', same(S.trimTrailingRests(['rest', 'C5', 'rest', 'E5', 'rest']), ['rest', 'C5', 'rest', 'E5']));
  check('an all-rest tone trims to nothing', same(S.trimTrailingRests(['rest', 'rest']), []));
  check('junk notes trim safely', same(S.trimTrailingRests(null), []) && same(S.trimTrailingRests('x'), []));
  check('allRests spots tones with no playable note', S.allRests(['rest', 'rest']) && S.allRests([]) && S.allRests(['rest', 'X9']) && !S.allRests(['rest', 'C5']) && !S.allRests(['E5']));
}
{
  const notes = ['C5', 'E5', 'G5'];
  const doubled = S.doubleStep(notes, 1);
  check('double step repeats a note right after itself', same(doubled, ['C5', 'E5', 'E5', 'G5']) && same(notes, ['C5', 'E5', 'G5']));
  check('double step respects the 64-note cap', S.doubleStep(['C5', 'E5'], 0, 2).length === 2 && S.doubleStep(new Array(64).fill('C5'), 0).length === 64);
  check('double step ignores a bad index', same(S.doubleStep(notes, 9), notes) && same(S.doubleStep(notes, -1), notes) && same(S.doubleStep(notes, 1.5), notes));
  check('chords shift and copy when a step is doubled', same(S.shiftChordsForInsert({ 0: 'E5', 2: 'G5' }, 0), { 0: 'E5', 1: 'E5', 3: 'G5' }) && same(S.shiftChordsForInsert({ 0: 'E5', 2: 'G5' }, 2), { 0: 'E5', 2: 'G5', 3: 'G5' }));
  check('chord shift survives junk', same(S.shiftChordsForInsert(null, 1), {}) && same(S.shiftChordsForInsert({ 1: 'E5' }, -1), {}));
}
{
  check('transpose note moves by the nearest playable octave', S.transposeNote('C4', 1) === 'C5' && S.transposeNote('G4', 1) === 'G5' && S.transposeNote('C5', 1) === 'C6' && S.transposeNote('C5', -1) === 'C4' && S.transposeNote('rest', 1) === 'rest');
  check('transpose stays inside the note range', S.transposeNote('C6', 1) === 'C6' && S.transposeNote('C4', -1) === 'C4' && S.transposeNote('A4', -1) === 'C4' && S.transposeNote('E5', -1) === 'E4');
  check('transpose notes moves a whole phrase', same(S.transposeNotes(['C5', 'E5', 'rest'], -1), ['C4', 'E4', 'rest']) && same(S.transposeNotes(['C5', 'E5', 'rest'], 1), ['C6', 'C6', 'rest']));
  check('transpose chords moves with the tone', same(S.transposeChords({ 0: 'E5' }, 1), { 0: 'C6' }) && same(S.transposeChords(null, 1), {}));
}
{
  const notes = ['C5', 'E5', 'G5'];
  check('clean chords keeps valid second notes only', same(S.cleanChords({ 0: 'E5', 1: 'rest', 2: 'A4', 9: 'C5', x: 'D5' }, notes), { 0: 'E5', 2: 'A4' }));
  check('clean chords drops a chord on a rest or the same note', same(S.cleanChords({ 0: 'C5' }, notes), {}) && same(S.cleanChords({ 0: 'E5' }, ['rest', 'E5']), {}));
  check('clean chords sorts steps in order', Object.keys(S.cleanChords({ 2: 'A4', 0: 'E5', 1: 'G5' }, notes)).join(',') === '0,1,2');
  check('withChord adds and removes a second note', same(S.withChord({}, 1, 'G5', notes), { 1: 'G5' }) && same(S.withChord({ 1: 'G5' }, 1, '', notes), {}) && same(S.withChord({}, 0, 'C5', notes), {}));
}
{
  const d = S.normalizeToneMeta(null, ['C5']);
  check('tone meta defaults to 100% with no extras', d.loudness === 100 && d.vibrato === false && same(d.chords, {}));
  const m = S.normalizeToneMeta({ loudness: 123, vibrato: true, chords: { 0: 'E5', 5: 'G5' } }, ['C5', 'E5']);
  check('tone meta rounds loudness and cleans chords', m.loudness === 125 && m.vibrato === true && same(m.chords, { 0: 'E5' }));
  check('tone loudness clamps to 50-150', S.normalizeToneMeta({ loudness: 10 }, []).loudness === 50 && S.normalizeToneMeta({ loudness: 999 }, []).loudness === 150 && S.normalizeToneMeta({ vibrato: 1 }, []).vibrato === false);
  check('plain meta is detected before storing', S.isPlainToneMeta(null) && S.isPlainToneMeta({ loudness: 100, vibrato: false, chords: {} }) && !S.isPlainToneMeta({ loudness: 110 }) && !S.isPlainToneMeta({ loudness: 100, vibrato: true }) && !S.isPlainToneMeta({ loudness: 100, chords: { 0: 'E5' } }));
}
{
  check('note keys accept playable names, rests and near numbers', S.noteKey('C5') === 'C5' && S.noteKey('rest') === 'rest' && S.noteKey(523) === 'C5' && S.noteKey(440) === 'A4');
  check('note keys reject unknown junk', S.noteKey('H9') === null && S.noteKey(999999) === null && S.noteKey(null) === null);
}

/* ---------- waveform preview ---------- */
{
  const path = S.waveformPath('sine', 56, 20, 2);
  check('waveform path draws a full-width line', path.startsWith('M0.0 ') && path.endsWith('L56.0 10.0') && path.includes(' L'));
  const ys = [];
  String(path).replace(/[ML]([0-9.]+) ([0-9.]+)/g, (m, x, y) => { ys.push(Number(y)); return m; });
  check('waveform path stays inside the preview box', ys.length > 8 && ys.every((y) => y >= 1.4 && y <= 18.6));
  const paths = S.WAVE_TYPES.map((w) => S.waveformPath(w, 56, 20, 2));
  check('each wave type has its own shape', new Set(paths).size === 4);
  check('the same wave gives the same path', S.waveformPath('square') === S.waveformPath('square') && S.waveformPath('bogus') === S.waveformPath('sine'));
  check('waveform path honours a custom size', S.waveformPath('sine', 100, 30, 3).endsWith('L100.0 15.0'));
}

/* ---------- share codes ---------- */
{
  const tone = { name: 'Ñandú chime', notes: ['C5', 'E5', 'G5', 'rest'], speed: 0.25, wave: 'triangle' };
  const meta = { loudness: 120, vibrato: true, chords: { 1: 'C5' } };
  const code = S.encodeToneShare(tone, meta);
  check('share code starts with the tone prefix', code.startsWith('OVTONE1.') && code.length > 20 && !/[+/=]/.test(code));
  const back = S.decodeToneShare(code);
  check('share code round-trips name, notes, speed and wave', back.ok && back.tone.name === 'Ñandú chime' && same(back.tone.notes, tone.notes) && back.tone.speed === 0.25 && back.tone.wave === 'triangle');
  check('share code round-trips loudness, vibrato and chords', back.meta.loudness === 120 && back.meta.vibrato === true && same(back.meta.chords, { 1: 'C5' }));
  check('plain tone share code leaves meta at defaults', (() => {
    const plain = S.decodeToneShare(S.encodeToneShare({ name: 'Plain', notes: ['C5'], speed: 0.2, wave: 'sine' }, null));
    return plain.ok && plain.meta.loudness === 100 && plain.meta.vibrato === false && same(plain.meta.chords, {});
  })());
  check('all-rest tones can not be shared', S.encodeToneShare({ name: 'None', notes: ['rest', 'rest'] }, null) === '');
  check('share decode rejects wrong or damaged codes', !S.decodeToneShare('hello').ok && !S.decodeToneShare('').ok && S.decodeToneShare('hello').error.includes('share code') && !S.decodeToneShare('OVTONE1.@@@').ok);
  const rests = 'OVTONE1.' + Buffer.from(JSON.stringify({ n: 'R', o: ['rest', 'rest'] })).toString('base64url');
  check('share decode rejects a code with no notes', !S.decodeToneShare(rests).ok && S.decodeToneShare(rests).error === 'The tone has no notes.');
  const longCode = 'OVTONE1.' + Buffer.from(JSON.stringify({ n: 'Long', o: new Array(80).fill('C5'), s: 9, w: 'bad' })).toString('base64url');
  const longBack = S.decodeToneShare(longCode);
  check('share decode caps 64 notes and clamps speed and wave', longBack.ok && longBack.tone.notes.length === 64 && longBack.tone.speed === 1 && longBack.tone.wave === 'sine');
}

/* ---------- tone files ---------- */
{
  const tones = [
    { id: 't1', name: 'Warm up', notes: ['C5', 'E5', 'G5'], speed: 0.32, wave: 'triangle' },
    { id: 't2', name: 'Plain', notes: ['A4', 'rest'], speed: 0.2, wave: 'sine' },
  ];
  const meta = { t1: { loudness: 130, vibrato: true, chords: { 1: 'C5' } } };
  const text = S.buildTonesFile(tones, meta);
  const obj = JSON.parse(text);
  check('tone export file has a format, version and both tones', obj.format === 'overlay-tones' && obj.version === 1 && obj.tones.length === 2 && typeof obj.savedAt === 'string');
  check('tone export keeps extra meta only when set', obj.tones[0].meta && obj.tones[0].meta.loudness === 130 && obj.tones[0].meta.vibrato === true && obj.tones[1].meta === undefined);
  const parsed = S.parseTonesFile(text);
  check('tone file import round-trips tones and meta', parsed.ok && parsed.tones.length === 2 && parsed.skipped === 0 && parsed.tones[0].tone.name === 'Warm up' && parsed.tones[0].meta.loudness === 130 && same(parsed.tones[0].meta.chords, { 1: 'C5' }) && parsed.tones[1].meta.loudness === 100);
  check('tone file import rejects bad JSON and other formats', !S.parseTonesFile('{bad').ok && S.parseTonesFile('{bad').error === 'That file is not valid JSON.' && !S.parseTonesFile('{"format":"other","tones":[]}').ok && S.parseTonesFile('[]').error === 'That file is not an Overlay tone export.');
  const mixed = JSON.stringify({ format: 'overlay-tones', tones: [{ name: 'Good', notes: ['C5'], speed: 0.2, wave: 'sine' }, { name: 'Bad', notes: ['rest', 'rest'] }, { name: 'Missing notes' }] });
  const mixedBack = S.parseTonesFile(mixed);
  check('tone file import skips invalid entries', mixedBack.ok && mixedBack.tones.length === 1 && mixedBack.skipped === 2 && mixedBack.tones[0].tone.name === 'Good');
}

/* ---------- names, duplicate, reorder, import cap ---------- */
{
  check('tone names stay unique and within 24 characters', S.uniqueToneName('Beep', []) === 'Beep' && S.uniqueToneName('Beep', ['beep']) === 'Beep 2' && S.uniqueToneName('Beep', ['Beep', 'Beep 2']) === 'Beep 3' && S.uniqueToneName('   ', []) === 'Tone');
  const longBase = 'A very long tone name that goes past the limit';
  const long = S.uniqueToneName(longBase, [longBase.slice(0, 24)]);
  check('unique long names stay inside 24 characters', long.length <= 24 && long.endsWith(' 2') && S.uniqueToneName(longBase, []).length === 24);
  const src = { name: 'Beep', notes: ['C5', 'E5'], speed: 0.2, wave: 'square' };
  const dup = S.duplicateToneData(src, [{ name: 'Beep copy' }], 'new-id');
  check('duplicate tone copies notes and picks a fresh id and name', dup.id === 'new-id' && dup.name === 'Beep copy 2' && dup.wave === 'square' && same(dup.notes, ['C5', 'E5']) && dup.notes !== src.notes);
  check('duplicate tone refuses a bad tone', S.duplicateToneData({ name: 'X', notes: ['rest'] }, [], 'id') === null && S.duplicateToneData(null, [], 'id') === null);
}
{
  const list = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  check('reorder tones moves one row up or down', same(S.reorderTones(list, 'c', -1).map((t) => t.id), ['a', 'c', 'b']) && same(S.reorderTones(list, 'a', 1).map((t) => t.id), ['b', 'a', 'c']));
  check('reorder stops at the ends and keeps the input', same(S.reorderTones(list, 'a', -1).map((t) => t.id), ['a', 'b', 'c']) && same(S.reorderTones(list, 'c', 1).map((t) => t.id), ['a', 'b', 'c']) && same(S.reorderTones(list, 'x', 1).map((t) => t.id), ['a', 'b', 'c']) && list[0].id === 'a');
}
{
  const incoming = [
    { tone: { name: 'Alpha', notes: ['C5'], speed: 0.2, wave: 'sine' }, meta: { loudness: 120 } },
    { tone: { name: 'Beta', notes: ['E5'], speed: 0.2, wave: 'sine' } },
    { tone: { name: 'Bad', notes: ['rest'] } },
  ];
  const res = S.importToneList(['Alpha'], incoming, 3);
  check('tone import renames collisions and skips bad entries', same(res.accepted.map((t) => t.name), ['Alpha 2', 'Beta']) && res.skipped === 1 && res.full === true && res.accepted[0].meta.loudness === 120);
  const full = S.importToneList(new Array(20).fill('x'), incoming, 20);
  check('tone import stops at the 20-tone cap', full.accepted.length === 0 && full.skipped === 3 && full.full === true);
  const room = S.importToneList([], incoming.slice(0, 2), 20);
  check('tone import keeps file order and reports no cap', same(room.accepted.map((t) => t.name), ['Alpha', 'Beta']) && room.skipped === 0 && room.full === false);
}

/* ---------- pickers, pack, reset, diagnostics, notifications ---------- */
{
  const options = [['default', 'Standard'], ['chime', 'Chime'], ['custom-1', 'My Tone'], ['', 'Default sound · Standard']];
  check('sound filter matches labels and values', same(S.filterSoundOptions(options, '').map((o) => o[0]), ['default', 'chime', 'custom-1', '']) && same(S.filterSoundOptions(options, 'CHIME').map((o) => o[0]), ['chime']) && same(S.filterSoundOptions(options, 'my tone').map((o) => o[0]), ['custom-1']) && same(S.filterSoundOptions(options, 'custom-1').map((o) => o[0]), ['custom-1']) && same(S.filterSoundOptions(options, 'zzz'), []));
  check('sound filter survives junk', same(S.filterSoundOptions(null, 'x'), []) && S.filterSoundOptions(options, null).length === 4);
  const html = '<option value="">Default sound</option><option value="default">Standard</option><option value="">Default sound</option>';
  const patched = S.patchSoundOptions(html);
  check('default sound option shows the real Standard name', patched.split('Default sound · Standard').length - 1 === 2 && patched.includes('>Standard<') && !/>Default sound</.test(patched));
  check('default sound label patch survives junk', S.patchSoundOptions(null) === '' && S.patchSoundOptions('plain') === 'plain');
}
{
  check('default sound settings reset every switch and length', same(S.defaultSoundSettings(), { alert: 'default', reminder: 'default', alertSeconds: 60, hover: true, click: true }));
  const kept = S.resetSoundState({ alert: 'custom-1', reminder: 'chime', alertSeconds: 120, hover: false, click: false, custom: [{ id: 't1' }, { id: 't2' }] });
  check('sound reset keeps saved tones', kept.alert === 'default' && kept.reminder === 'default' && kept.alertSeconds === 60 && kept.hover === true && kept.click === true && kept.custom.length === 2);
  check('sound reset handles missing tones', same(S.resetSoundState(null).custom, []));
}
{
  const packText = S.buildSoundPack({ alert: 'chime', reminder: 'default', alertSeconds: 9999, hover: false, click: true, custom: [{ id: 't1', name: 'X', notes: ['C5'] }] }, { master: 80, volumes: { timer: 50 }, leadSound: 'soft' });
  const pack = JSON.parse(packText);
  check('sound pack is a small settings file', pack.format === 'overlay-sound-pack' && pack.version === 1 && pack.sounds.alert === 'chime' && pack.sounds.alertSeconds === 600 && pack.sounds.hover === false && pack.sounds.click === true && pack.tones === undefined && pack.sounds.custom === undefined);
  check('sound pack carries normalized prefs', pack.prefs.master === 80 && pack.prefs.volumes.timer === 50 && pack.prefs.volumes.alarm === 100 && pack.prefs.leadSound === 'soft' && pack.prefs.fadeOut === true);
}
{
  const info = { engine: true, state: 'running', customCount: 1, notifications: 'granted' };
  const text = S.diagnosticsText(info, { master: 80, volumes: { timer: 50, alarm: 100, reminder: 0 }, ticks: { hover: 90, click: 70 } });
  check('diagnostics names the engine, volumes and tone count', text.includes('Audio engine: available (running).') && text.includes('Master 80%. Timer 50%, alarm 100%, reminder 0%.') && text.includes('Ticks: hover 90%, click 70%.') && text.includes('1 custom tone.') && text.includes('Notifications: granted.'));
  const quiet = S.diagnosticsText({ engine: false, customCount: 0 }, null);
  check('diagnostics handles a missing engine and no tones', quiet.includes('Audio engine: not available.') && quiet.includes('No custom tones.') && quiet.includes('Master 100%') && !quiet.includes('Notifications:'));
  check('diagnostics counts tones in plural', S.diagnosticsText({ engine: true, customCount: 3 }, null).includes('3 custom tones.'));
}
{
  check('sound engine check looks for AudioContext', S.hasSoundEngine({ webkitAudioContext: function () {} }) === true && S.hasSoundEngine({ AudioContext: function () {} }) === true && S.hasSoundEngine({}) === false);
  check('sound engine check is false without a window engine', S.hasSoundEngine(null) === false);
  const p = S.normalizePrefs(null);
  check('desktop notifications need permission', S.shouldNotifyDesktop(p, { permission: 'denied', visible: false, focused: false }) === false && S.shouldNotifyDesktop(p, { permission: 'default', visible: false, focused: false }) === false && S.shouldNotifyDesktop(p, { permission: 'granted', visible: false, focused: false }) === true);
  check('desktop notifications wait while the overlay is in front', S.shouldNotifyDesktop(p, { permission: 'granted', visible: true, focused: true }) === false && S.shouldNotifyDesktop(p, { permission: 'granted', visible: true, focused: false }) === true && S.shouldNotifyDesktop({ notifyHiddenOnly: false }, { permission: 'granted', visible: true, focused: true }) === true);
}
{
  const tones = [{ id: 't1', name: 'Lead', notes: ['C5', 'E5'], speed: 0.2, wave: 'square' }];
  const meta = { t1: { loudness: 120, chords: { 0: 'E5' } } };
  check('fade lead is off when set to the same alert sound', S.leadPlan(null, {}, tones, meta) === null && S.leadPlan({ leadSound: 'same' }, {}, tones, meta) === null);
  const soft = S.leadPlan({ leadSound: 'soft' }, {}, tones, meta);
  check('soft fade lead is a gentle chime', soft && same(soft.notes, ['C5', 'E5', 'G5']) && soft.wave === 'sine' && soft.gain === 0.05 && soft.meta === null);
  const custom = S.leadPlan({ leadSound: 't1' }, {}, tones, meta);
  check('a saved tone can be the fade lead', custom && same(custom.notes, ['C5', 'E5']) && custom.wave === 'square' && custom.meta.loudness === 120 && same(custom.meta.chords, { 0: 'E5' }));
  check('a missing lead tone falls back to the alert sound', S.leadPlan({ leadSound: 'gone' }, {}, tones, meta) === null);
}

/* ---------- report ---------- */
const failed = results.filter((r) => !r.ok);
if (failed.length) {
  failed.forEach((r) => console.error('FAIL: ' + r.name + (r.detail !== undefined ? ' — ' + JSON.stringify(r.detail) : '')));
  console.error(`${failed.length} of ${results.length} checks failed (sound).`);
  process.exit(1);
}
console.log(`OK: ${results.length} checks passed (sound).`);
