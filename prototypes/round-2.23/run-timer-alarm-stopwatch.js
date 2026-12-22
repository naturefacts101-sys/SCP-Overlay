'use strict';

/* Timer, Alarm and Stopwatch prototype ideas for the 2.23 round (50 each = 150).
   No app source file is changed by this runner.
   Run: node prototypes/round-2.23/run-timer-alarm-stopwatch.js
   Writes: prototypes/round-2.23/results-timer-alarm-stopwatch.json */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..', '..');
const ctx = { window: {}, console, Date, Math, JSON, Number, String, Array, Object, Set, Map, RegExp, Error, Promise, Buffer, parseInt, parseFloat, isNaN };
vm.createContext(ctx);
['app/shared.js', 'app/tools.js', 'app/tools-check.js', 'app/overhaul-core.js'].forEach((file) => {
  vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), ctx, { filename: file });
});
/* Keep helper clamps (normalizeTimer endsAt cap) on the fixed test clock. */
const FIXED_NOW = new Date(2026, 11, 21, 14, 10, 0).getTime();
let vmNow = FIXED_NOW;
ctx.Date.now = () => vmNow;
const S = ctx.window.OverlayShared;
const OH = ctx.window.OverlayOverhaul;

const VERDICTS = ['Brilliant', 'Great', 'Good', 'Meh/Ok', 'Worse'];
const TAGS = ['QOL', 'Performance', 'Look/Feel', 'Accessibility/Ease of use', 'Customization', 'Integration', 'Onboarding', 'Notifications', 'Security', 'Data'];
const MODULES = ['Timer', 'Alarm', 'Stopwatch'];
const results = [];

function must(cond, message) {
  if (!cond) throw new Error(message || 'assertion failed');
}
function add(module, name, verdict, tags, basis, fn) {
  let detail = '';
  let v = verdict;
  try {
    detail = String(fn() || '').trim();
    must(detail.length > 0, 'empty detail');
  } catch (err) {
    v = 'Worse';
    detail = 'Run failed: ' + (err && err.message ? err.message : String(err));
  }
  results.push({ module, name, verdict: v, tags: tags.slice(), basis, detail: detail.slice(0, 240) });
}

const T = { add, must, S, OH, fs, path, root, setNow: (t) => { vmNow = t; } };
require('./timer-cases.js')(T);
require('./alarm-cases.js')(T);
require('./stopwatch-cases.js')(T);

/* ---------- self checks ---------- */
const errors = [];
MODULES.forEach((mod) => {
  const list = results.filter((r) => r.module === mod);
  if (list.length !== 50) errors.push(`${mod}: ${list.length} rows (need 50)`);
  const names = new Set();
  list.forEach((r) => {
    if (!VERDICTS.includes(r.verdict)) errors.push(`${mod}: bad verdict ${r.verdict} (${r.name})`);
    if (names.has(r.name)) errors.push(`${mod}: duplicate name ${r.name}`);
    names.add(r.name);
    if (!r.tags.length) errors.push(`${mod}: no tags (${r.name})`);
    if (new Set(r.tags).size !== r.tags.length) errors.push(`${mod}: duplicate tags (${r.name})`);
    r.tags.forEach((t) => { if (!TAGS.includes(t)) errors.push(`${mod}: bad tag ${t} (${r.name})`); });
    if (!['helper', 'standalone'].includes(r.basis)) errors.push(`${mod}: bad basis ${r.basis} (${r.name})`);
    if (!r.detail || r.detail.length < 8) errors.push(`${mod}: short detail (${r.name})`);
    if (/^Run failed:|^Error:|assertion failed/i.test(r.detail)) errors.push(`${mod}: test failed (${r.name}): ${r.detail.slice(0, 90)}`);
  });
});
if (results.length !== 150) errors.push(`total ${results.length} rows (need 150)`);
if (errors.length) {
  console.log('SELF-CHECK FAILED (' + errors.length + ')');
  errors.slice(0, 40).forEach((e) => console.log(' - ' + e));
  process.exit(1);
}

const out = path.join(__dirname, 'results-timer-alarm-stopwatch.json');
fs.writeFileSync(out, JSON.stringify(results, null, 2) + '\n');
console.log(`WROTE ${path.relative(root, out)} (${results.length} rows)`);
MODULES.forEach((mod) => {
  const list = results.filter((r) => r.module === mod);
  console.log(`  ${mod}: ${list.length} — ` + VERDICTS.map((v) => `${v} ${list.filter((r) => r.verdict === v).length}`).join(', '));
});
const tagCounts = {};
results.forEach((r) => r.tags.forEach((t) => { tagCounts[t] = (tagCounts[t] || 0) + 1; }));
console.log('  tags: ' + TAGS.map((t) => `${t} ${tagCounts[t] || 0}`).join(', '));
