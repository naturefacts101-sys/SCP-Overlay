'use strict';

/* Prototype round 2.23 — Saved lists, Notes, Stats (50 tested ideas each = 150 rows).
   Stand-alone idea prototypes; no app source file is changed.
   Run: node prototypes/round-2.23/run-savedlists-notes-stats.js
   Writes: prototypes/round-2.23/results-savedlists-notes-stats.json */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

process.env.TZ = 'UTC';
const ROOT = path.join(__dirname, '..', '..');
const ctx = {
  window: {}, console, Date, Math, JSON, Number, String, Array, Object, Set, Map, RegExp, Error, Promise,
  parseFloat, parseInt, isNaN, Buffer,
};
vm.createContext(ctx);
['app/shared.js', 'app/tools.js', 'app/tools-check.js', 'app/overhaul-core.js'].forEach((file) => {
  vm.runInContext(fs.readFileSync(path.join(ROOT, file), 'utf8'), ctx, { filename: file });
});
const H = {
  S: ctx.window.OverlayShared,
  T: ctx.window.Tools,
  Core: ctx.window.ToolsCore,
  OH: ctx.window.OverlayOverhaul,
  Md: require(path.join(ROOT, 'app/notes-md.js')),
  Zip: require(path.join(ROOT, 'app/notes-zip.js')),
};
const MODULE_LABELS = ['Saved lists', 'Notes', 'Stats'];
const VERDICTS = ['Brilliant', 'Great', 'Good', 'Meh/Ok', 'Worse'];
const TAGS = ['QOL', 'Performance', 'Look/Feel', 'Accessibility/Ease of use', 'Customization', 'Integration', 'Onboarding', 'Notifications', 'Security', 'Data'];
const rows = [];

function add(module, name, verdict, tags, basis, fn) {
  if (!MODULE_LABELS.includes(module)) throw new Error('bad module ' + module);
  if (!VERDICTS.includes(verdict)) throw new Error('bad verdict ' + verdict + ' for ' + name);
  if (!Array.isArray(tags) || !tags.length) throw new Error('tags required for ' + name);
  tags.forEach((t) => { if (!TAGS.includes(t)) throw new Error('bad tag ' + t + ' for ' + name); });
  if (!['helper', 'standalone'].includes(basis)) throw new Error('bad basis for ' + name);
  let detail = '';
  try {
    detail = fn(H);
  } catch (err) {
    detail = 'Test failed: ' + (err && err.message ? err.message : String(err));
  }
  detail = String(detail == null ? '' : detail).replace(/\s+/g, ' ').trim().slice(0, 300);
  rows.push({ module, name, verdict, tags, basis, detail });
}
const must = (cond, msg) => {
  if (!cond) throw new Error(msg || 'assertion failed');
};

require('./savedlists-cases.js')(add, must, H);
require('./notes-cases.js')(add, must, H);
require('./stats-cases.js')(add, must, H);

/* ---------- Self-checks ---------- */
const errors = [];
MODULE_LABELS.forEach((mod) => {
  const list = rows.filter((r) => r.module === mod);
  if (list.length !== 50) errors.push(mod + ': ' + list.length + ' rows (need 50)');
});
const names = new Set();
rows.forEach((r, i) => {
  if (!r.name || !r.name.trim()) errors.push('row ' + i + ': empty name');
  if (names.has(r.name)) errors.push('duplicate name: ' + r.name);
  names.add(r.name);
  if (!VERDICTS.includes(r.verdict)) errors.push(r.name + ': bad verdict');
  if (!r.tags.length || r.tags.some((t) => !TAGS.includes(t))) errors.push(r.name + ': bad tags');
  if (!['helper', 'standalone'].includes(r.basis)) errors.push(r.name + ': bad basis');
  if (r.detail.length < 8) errors.push(r.name + ': detail too short');
  if (r.detail.length > 300) errors.push(r.name + ': detail too long (' + r.detail.length + ')');
  if (/^Test failed:/.test(r.detail)) errors.push(r.name + ': ' + r.detail);
});
if (errors.length) {
  console.log('SELF-CHECK FAILED (' + errors.length + ')');
  errors.slice(0, 40).forEach((e) => console.log(' - ' + e));
  process.exit(1);
}

const out = path.join(__dirname, 'results-savedlists-notes-stats.json');
fs.writeFileSync(out, JSON.stringify(rows, null, 2));
console.log('WROTE ' + path.basename(out) + ': ' + rows.length + ' prototypes');
MODULE_LABELS.forEach((mod) => {
  const list = rows.filter((r) => r.module === mod);
  console.log('  ' + mod + ': ' + list.length + ' — ' + VERDICTS.map((v) => v + ' ' + list.filter((r) => r.verdict === v).length).join(', '));
});
const helperCount = rows.filter((r) => r.basis === 'helper').length;
console.log('  basis: helper ' + helperCount + ', standalone ' + (rows.length - helperCount));
