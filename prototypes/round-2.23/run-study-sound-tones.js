'use strict';

/* Prototype round 2.23 — tested idea prototypes for Study, Sound and Tones.
   Stand-alone checks only: no app source file is changed.
   Run: node prototypes/round-2.23/run-study-sound-tones.js
   Writes: prototypes/round-2.23/results-study-sound-tones.json */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..', '..');
const ctx = { window: {}, console, Date, Math, JSON, Number, String, Array, Object, Set, Map, RegExp, Error, Promise, parseInt, parseFloat, isNaN };
vm.createContext(ctx);
['app/shared.js', 'app/overhaul-core.js'].forEach((file) => {
  vm.runInContext(fs.readFileSync(path.join(ROOT, file), 'utf8'), ctx, { filename: file });
});
const S = ctx.window.OverlayShared;
const OH = ctx.window.OverlayOverhaul;

const VERDICTS = ['Brilliant', 'Great', 'Good', 'Meh/Ok', 'Worse'];
const TAGS = ['QOL', 'Performance', 'Look/Feel', 'Accessibility/Ease of use', 'Customization', 'Integration', 'Onboarding', 'Notifications', 'Security', 'Data'];
const MODULES = ['Study', 'Sound', 'Tones'];

/* Constants copied verbatim from app/app-core.js and app/app-alerts.js
   (those files need a DOM and cannot be loaded in Node as they are). */
const NOTE_KEYS = ['rest', 'C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4', 'C5', 'D5', 'E5', 'G5', 'A5', 'C6'];
const NOTE_FREQ = { rest: 0, C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880.0, C6: 1046.5 };
const WAVES = ['sine', 'square', 'triangle', 'sawtooth'];
const URGENCY_SOUND = {
  mild: { gain: 0.11, pace: 1, notifyMs: 25000 },
  alert: { gain: 0.17, pace: 0.85, notifyMs: 15000 },
  red: { gain: 0.26, pace: 0.62, notifyMs: 8000 },
};
const BUILTIN_MELODIES = {
  default: { name: 'Standard', speed: 0.22, wave: 'sine', notes: ['E5', 'A5', 'E5'] },
  chime: { name: 'Chime', speed: 0.3, wave: 'sine', notes: ['C5', 'E5', 'G5', 'C6'] },
  pulse: { name: 'Pulse', speed: 0.14, wave: 'square', notes: ['A4', 'rest', 'A4', 'rest', 'A4', 'rest'] },
  alarm: { name: 'Alarm', speed: 0.2, wave: 'square', notes: ['G5', 'C6', 'rest', 'G5', 'C6'] },
};

const results = [];
function must(cond, message) { if (!cond) throw new Error(message || 'assertion failed'); }
const round = (n, d = 2) => { const p = 10 ** d; return Math.round(n * p) / p; };
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
function add(module, name, verdict, tags, basis, fn) {
  let detail = '';
  let v = verdict;
  try {
    detail = fn();
  } catch (err) {
    v = 'Worse';
    detail = 'Prototype failed: ' + (err && err.message ? err.message : String(err));
  }
  detail = String(detail == null ? '' : detail).replace(/\s+/g, ' ').trim();
  if (detail.length > 300) detail = detail.slice(0, 297) + '...';
  results.push({ module, name, verdict: v, tags, basis, detail });
}
const H = { S, OH, add, must, round, clamp, NOTE_KEYS, NOTE_FREQ, WAVES, URGENCY_SOUND, BUILTIN_MELODIES };
require('./study-cases.js')(H);
require('./sound-cases.js')(H);
require('./tones-cases.js')(H);

/* ---------- self checks ---------- */
const problems = [];
if (results.length !== 150) problems.push('expected 150 rows, got ' + results.length);
MODULES.forEach((mod) => {
  const list = results.filter((r) => r.module === mod);
  if (list.length !== 50) problems.push(mod + ' has ' + list.length + ' rows (need 50)');
});
const names = new Set();
results.forEach((r, i) => {
  const where = 'row ' + (i + 1) + ' (' + r.module + ': ' + r.name + ')';
  if (!MODULES.includes(r.module)) problems.push(where + ': bad module');
  if (!r.name || names.has(r.name)) problems.push(where + ': empty or duplicate name');
  names.add(r.name);
  if (!VERDICTS.includes(r.verdict)) problems.push(where + ': bad verdict ' + r.verdict);
  if (!Array.isArray(r.tags) || !r.tags.length) problems.push(where + ': no tags');
  else {
    if (new Set(r.tags).size !== r.tags.length) problems.push(where + ': duplicate tags');
    r.tags.forEach((t) => { if (!TAGS.includes(t)) problems.push(where + ': bad tag ' + t); });
  }
  if (!['helper', 'standalone'].includes(r.basis)) problems.push(where + ': bad basis');
  if (!r.detail || r.detail.length < 8) problems.push(where + ': detail too short');
  if (/^Error:|assertion failed|^Prototype failed:/i.test(r.detail)) problems.push(where + ': failed test: ' + r.detail.slice(0, 80));
});

if (problems.length) {
  console.error('SELF-CHECK FAILED (' + problems.length + ')');
  problems.slice(0, 40).forEach((p) => console.error(' - ' + p));
  process.exit(1);
}

const outFile = path.join(__dirname, 'results-study-sound-tones.json');
fs.writeFileSync(outFile, JSON.stringify(results, null, 2));
console.log('Study / Sound / Tones prototypes: ' + results.length + ' rows -> ' + path.basename(outFile));
MODULES.forEach((mod) => {
  const list = results.filter((r) => r.module === mod);
  const counts = VERDICTS.map((v) => v + ' ' + list.filter((r) => r.verdict === v).length).join(', ');
  console.log('  ' + mod + ' (' + list.length + '): ' + counts + ' | helper ' + list.filter((r) => r.basis === 'helper').length + ', standalone ' + list.filter((r) => r.basis === 'standalone').length);
});
