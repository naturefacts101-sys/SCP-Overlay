'use strict';

/* Prototype round 2.23 — Focus, Bar and Backups (50 ideas each).
   All checks are stand-alone logic prototypes or calls into real app helpers.
   No app source file is changed.
   Run: node prototypes/round-2.23/run-focus-bar-backups.js
   Writes: prototypes/round-2.23/results-focus-bar-backups.json */

const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..', '..');
const ctx = { window: {}, console, Date, Math, JSON, Number, String, Array, Object, Set, Map, RegExp, Error, Promise, parseFloat, parseInt, isNaN, Buffer };
vm.createContext(ctx);
['app/shared.js', 'app/overhaul-core.js'].forEach((file) => {
  vm.runInContext(fs.readFileSync(path.join(ROOT, file), 'utf8'), ctx, { filename: file });
});
const S = ctx.window.OverlayShared;
const OH = ctx.window.OverlayOverhaul;
const B = require(path.join(ROOT, 'electron/backups.js'));

const MODULE_IDS = ['timer', 'alarm', 'stopwatch', 'reminders', 'calc', 'check', 'savedcheck'];
const MODULES = ['Focus', 'Bar', 'Backups'];
const VERDICTS = ['Brilliant', 'Great', 'Good', 'Meh/Ok', 'Worse'];
const TAGS = ['QOL', 'Performance', 'Look/Feel', 'Accessibility/Ease of use', 'Customization', 'Integration', 'Onboarding', 'Notifications', 'Security', 'Data'];

const clamp = (value, lo, hi) => Math.min(hi, Math.max(lo, value));
const results = [];
const seen = new Set();

function add(module, name, verdict, tags, basis, fn) {
  if (!MODULES.includes(module)) throw new Error('bad module: ' + module);
  if (!VERDICTS.includes(verdict)) throw new Error('bad verdict "' + verdict + '" for ' + name);
  if (!Array.isArray(tags) || !tags.length || new Set(tags).size !== tags.length || tags.some((t) => !TAGS.includes(t))) {
    throw new Error('bad tags for ' + name + ': ' + JSON.stringify(tags));
  }
  if (!['helper', 'standalone'].includes(basis)) throw new Error('bad basis for ' + name);
  if (seen.has(name)) throw new Error('duplicate name: ' + name);
  seen.add(name);
  let detail = '';
  let finalVerdict = verdict;
  try {
    detail = fn();
  } catch (err) {
    finalVerdict = 'Worse';
    detail = 'Threw ' + (err && err.message ? err.message : String(err));
  }
  detail = String(detail == null ? '' : detail).replace(/\s+/g, ' ').trim();
  if (detail.length > 300) throw new Error('detail too long (' + detail.length + ') for ' + name);
  results.push({ module, name, verdict: finalVerdict, tags, basis, detail });
}

/* Real electron/backups.js instance in a throw-away folder. The callback must be synchronous. */
function withBackups(fn, extra) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ov-proto-'));
  const logFile = path.join(dir, 'error.log');
  try {
    const b = B.createBackups({ dir, logFile, ...(extra || {}) });
    return fn(b, dir, logFile);
  } finally {
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch (err) { /* temp folder */ }
  }
}

const H = { S, OH, B, MODULE_IDS, MODULES, VERDICTS, TAGS, clamp, add, withBackups };

require('./focus-cases.js')(H);
require('./bar-cases.js')(H);
require('./backups-cases.js')(H);

/* ---------- Self-checks ---------- */
const problems = [];
MODULES.forEach((mod) => {
  const list = results.filter((r) => r.module === mod);
  if (list.length !== 50) problems.push(mod + ' has ' + list.length + ' rows (need 50)');
});
if (new Set(results.map((r) => r.name)).size !== results.length) problems.push('duplicate names');
results.forEach((r) => {
  if (!VERDICTS.includes(r.verdict)) problems.push('bad verdict on ' + r.name);
  if (!r.tags.length || r.tags.some((t) => !TAGS.includes(t))) problems.push('bad tags on ' + r.name);
  if (r.detail.length < 8) problems.push('short detail on ' + r.name);
  if (/^Error:|assertion failed/i.test(r.detail)) problems.push('test error in detail on ' + r.name);
});
if (results.length !== 150) problems.push('total rows ' + results.length + ' (need 150)');

fs.writeFileSync(path.join(__dirname, 'results-focus-bar-backups.json'), JSON.stringify(results, null, 2));

if (problems.length) {
  console.error('SELF-CHECK FAILED');
  problems.forEach((p) => console.error(' - ' + p));
  process.exit(1);
}
const counts = (list) => VERDICTS.map((v) => v + ' ' + list.filter((r) => r.verdict === v).length).join(', ');
MODULES.forEach((mod) => {
  const list = results.filter((r) => r.module === mod);
  console.log(mod + ': ' + list.length + ' — ' + counts(list));
});
console.log('FOCUS/BAR/BACKUPS: ' + results.length + ' prototypes written to results-focus-bar-backups.json');
