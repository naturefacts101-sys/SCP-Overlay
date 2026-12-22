'use strict';

/* Reminders, Calc and Checklist prototype round (2.23).
   Run: node prototypes/round-2.23/run-reminders-calc-checklist.js
   Writes: prototypes/round-2.23/results-reminders-calc-checklist.json
   No app source file is changed. */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..', '..');
const ctx = { window: {}, console, Date, Math, JSON, Number, String, Array, Object, Set, Map, RegExp, Error, Promise, Buffer, parseInt, parseFloat, isNaN };
vm.createContext(ctx);
['app/shared.js', 'app/tools.js', 'app/tools-check.js', 'app/overhaul-core.js'].forEach((file) => {
  vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), ctx, { filename: file });
});
const S = ctx.window.OverlayShared;
const T = ctx.window.Tools;
const Core = ctx.window.ToolsCore;
const OH = ctx.window.OverlayOverhaul;

const VERDICTS = ['Brilliant', 'Great', 'Good', 'Meh/Ok', 'Worse'];
const TAGS = ['QOL', 'Performance', 'Look/Feel', 'Accessibility/Ease of use', 'Customization', 'Integration', 'Onboarding', 'Notifications', 'Security', 'Data'];
const MODULES = ['Reminders', 'Calc', 'Checklist'];
const results = [];

function add(module, name, verdict, tags, basis, fn) {
  let detail = '';
  let v = verdict;
  try {
    detail = fn();
  } catch (err) {
    v = 'Worse';
    detail = 'Prototype failed: ' + (err && err.message ? err.message : String(err));
  }
  results.push({ module, name, verdict: v, tags, basis, detail: String(detail == null ? '' : detail).slice(0, 240) });
}
const must = (cond, message) => { if (!cond) throw new Error(message || 'assertion failed'); };
const near = (a, b, eps) => typeof a === 'number' && Math.abs(a - b) <= (eps == null ? 1e-9 : eps);
const fmt = (v) => (typeof v === 'number' ? String(Math.round(v * 1e6) / 1e6) : String(v));

require('./reminders-cases.js')({ add, must, near, fmt, S, T, Core, OH });
require('./calc-cases.js')({ add, must, near, fmt, S, T, Core, OH });
require('./checklist-cases.js')({ add, must, near, fmt, S, T, Core, OH });

/* ---------- self checks ---------- */
const errors = [];
MODULES.forEach((mod) => {
  const list = results.filter((r) => r.module === mod);
  if (list.length !== 50) errors.push(`${mod}: ${list.length} rows (need 50)`);
  const names = new Set();
  list.forEach((r) => {
    if (names.has(r.name)) errors.push(`${mod}: duplicate name ${r.name}`);
    names.add(r.name);
    if (!VERDICTS.includes(r.verdict)) errors.push(`${mod}: bad verdict ${r.verdict}`);
    if (!Array.isArray(r.tags) || !r.tags.length) errors.push(`${mod}: no tags on ${r.name}`);
    else r.tags.forEach((t) => { if (!TAGS.includes(t)) errors.push(`${mod}: bad tag ${t} on ${r.name}`); });
    if (!['helper', 'standalone'].includes(r.basis)) errors.push(`${mod}: bad basis on ${r.name}`);
    if (r.detail.length < 8) errors.push(`${mod}: short detail on ${r.name}`);
    if (/^Prototype failed:|assertion failed/i.test(r.detail)) errors.push(`${mod}: test error on ${r.name}: ${r.detail.slice(0, 90)}`);
  });
});
if (results.length !== 150) errors.push(`total ${results.length} (need 150)`);
if (errors.length) {
  console.log('SELF-CHECK FAILED (' + errors.length + ')');
  errors.slice(0, 40).forEach((e) => console.log(' - ' + e));
  process.exit(1);
}

fs.writeFileSync(path.join(__dirname, 'results-reminders-calc-checklist.json'), JSON.stringify(results, null, 2));
console.log(`WROTE results-reminders-calc-checklist.json (${results.length} rows)`);
MODULES.forEach((mod) => {
  const list = results.filter((r) => r.module === mod);
  const counts = VERDICTS.map((v) => `${v} ${list.filter((r) => r.verdict === v).length}`).join(', ');
  const helper = list.filter((r) => r.basis === 'helper').length;
  console.log(`  ${mod}: ${list.length} — ${counts} — helper ${helper}, standalone ${list.length - helper}`);
});
