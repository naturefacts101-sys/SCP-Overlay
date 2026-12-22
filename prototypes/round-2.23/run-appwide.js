'use strict';

/* App-wide prototype ideas for the Overlay 2.23 prototype round.
   Runs 50 small prototypes against real 2.22.0 helpers and stand-alone logic models.
   No app source file is changed.
   Run: node prototypes/round-2.23/run-appwide.js
   Writes: prototypes/round-2.23/results-appwide.json */

const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..', '..');
const VERDICTS = ['Brilliant', 'Great', 'Good', 'Meh/Ok', 'Worse'];
const TAGS = ['QOL', 'Performance', 'Look/Feel', 'Accessibility/Ease of use', 'Customization', 'Integration', 'Onboarding', 'Notifications', 'Security', 'Data'];

const ctx = { window: {}, console, Date, Math, JSON, Number, String, Array, Object, Set, Map, RegExp, Error, Promise, Buffer, parseInt, parseFloat, isNaN };
vm.createContext(ctx);
['app/shared.js', 'app/tools.js', 'app/tools-check.js', 'app/overhaul-core.js'].forEach((file) => {
  vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), ctx, { filename: file });
});
const S = ctx.window.OverlayShared;
const T = ctx.window.Tools;
const ToolsCore = ctx.window.ToolsCore;
const OH = ctx.window.OverlayOverhaul;

const results = [];
function add(name, verdict, tags, basis, fn) {
  let detail = '';
  try {
    detail = fn();
  } catch (err) {
    detail = 'Error: ' + (err && err.message ? err.message : String(err));
  }
  results.push({
    module: 'App-wide',
    name,
    verdict,
    tags,
    basis,
    detail: String(detail == null ? '' : detail),
  });
}
function must(cond, message) {
  if (!cond) throw new Error(message || 'assertion failed');
}
const src = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const env = { fs, os, path, root, S, T, ToolsCore, OH, must, src };

require('./appwide-cases-a.js')(env, add);
require('./appwide-cases-b.js')(env, add);

/* ---------- Self-checks ---------- */
const errors = [];
if (results.length !== 50) errors.push('expected 50 rows, got ' + results.length);
const names = new Set();
results.forEach((r, i) => {
  const where = 'row ' + (i + 1) + ' (' + r.name + ')';
  if (r.module !== 'App-wide') errors.push(where + ': bad module ' + r.module);
  if (!names.has(r.name)) names.add(r.name); else errors.push(where + ': duplicate name');
  if (!VERDICTS.includes(r.verdict)) errors.push(where + ': bad verdict ' + r.verdict);
  if (!Array.isArray(r.tags) || !r.tags.length) errors.push(where + ': needs a tag');
  else {
    if (new Set(r.tags).size !== r.tags.length) errors.push(where + ': duplicate tags');
    r.tags.forEach((t) => { if (!TAGS.includes(t)) errors.push(where + ': bad tag ' + t); });
  }
  if (!['helper', 'standalone'].includes(r.basis)) errors.push(where + ': bad basis ' + r.basis);
  if (!r.detail || r.detail.length < 8) errors.push(where + ': detail too short');
  if (r.detail.length > 320) errors.push(where + ': detail too long (' + r.detail.length + ')');
  if (/^Error:/.test(r.detail)) errors.push(where + ': ' + r.detail);
});

if (errors.length) {
  console.error('APP-WIDE SELF-CHECK FAILED (' + errors.length + '):');
  errors.forEach((e) => console.error(' - ' + e));
  fs.writeFileSync(path.join(__dirname, 'results-appwide.json'), JSON.stringify(results, null, 2));
  process.exit(1);
}

fs.writeFileSync(path.join(__dirname, 'results-appwide.json'), JSON.stringify(results, null, 2));
const counts = VERDICTS.map((v) => v + ' ' + results.filter((r) => r.verdict === v).length).join(', ');
const basisCounts = ['helper', 'standalone'].map((b) => b + ' ' + results.filter((r) => r.basis === b).length).join(', ');
const tagCounts = {};
results.forEach((r) => r.tags.forEach((t) => { tagCounts[t] = (tagCounts[t] || 0) + 1; }));
console.log('APP-WIDE: ' + results.length + ' tested — ' + counts);
console.log('Basis: ' + basisCounts);
console.log('Tags: ' + TAGS.map((t) => t + ' ' + (tagCounts[t] || 0)).join(', '));
console.log('Longest detail: ' + Math.max(...results.map((r) => r.detail.length)) + ' chars');
