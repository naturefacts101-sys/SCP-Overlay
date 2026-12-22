'use strict';

/* Alerts, UI and Update prototype ideas — 150 tested rows.
   Run: node prototypes/round-2.23/run-alerts-ui-update.js
   Writes: prototypes/round-2.23/results-alerts-ui-update.json */

const fs = require('fs');
const path = require('path');
const { EventEmitter } = require('events');
const OH = require('../../app/overhaul-core.js');
const updaterMod = require('../../electron/updater.js');

const MODULES = ['Alerts', 'UI', 'Update'];
const VERDICTS = ['Brilliant', 'Great', 'Good', 'Meh/Ok', 'Worse'];
const TAGS = ['QOL', 'Performance', 'Look/Feel', 'Accessibility/Ease of use', 'Customization', 'Integration', 'Onboarding', 'Notifications', 'Security', 'Data'];
const results = [];
const pending = [];
const clean = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();

function add(module, name, verdict, tags, basis, fn) {
  if (!MODULES.includes(module)) throw new Error('bad module ' + module);
  const slot = { module, name, verdict, tags, basis, detail: '' };
  results.push(slot);
  let out;
  try {
    out = fn();
  } catch (err) {
    slot.verdict = 'Worse';
    slot.detail = clean('Threw: ' + (err && err.message ? err.message : String(err)));
    return;
  }
  if (out && typeof out.then === 'function') {
    pending.push(
      out.then(
        (detail) => { slot.detail = clean(detail); },
        (err) => { slot.verdict = 'Worse'; slot.detail = clean('Threw: ' + (err && err.message ? err.message : String(err))); }
      )
    );
  } else {
    slot.detail = clean(out);
  }
}
function must(cond, message) {
  if (!cond) throw new Error(message || 'check failed');
}

require('./alerts-cases.js')({ add, must, OH });
require('./ui-cases.js')({ add, must, OH });
require('./update-cases.js')({ add, must, OH, updaterMod, EventEmitter });

Promise.all(pending).then(() => {
  const errors = [];
  MODULES.forEach((mod) => {
    const list = results.filter((r) => r.module === mod);
    if (list.length !== 50) errors.push(`${mod}: ${list.length} rows, need 50`);
  });
  const names = new Set();
  results.forEach((r) => {
    if (names.has(r.name)) errors.push(`duplicate name: ${r.name}`);
    names.add(r.name);
    if (!VERDICTS.includes(r.verdict)) errors.push(`bad verdict for ${r.name}: ${r.verdict}`);
    if (!Array.isArray(r.tags) || !r.tags.length) errors.push(`no tags for ${r.name}`);
    else {
      if (new Set(r.tags).size !== r.tags.length) errors.push(`duplicate tags for ${r.name}`);
      r.tags.forEach((t) => { if (!TAGS.includes(t)) errors.push(`bad tag for ${r.name}: ${t}`); });
    }
    if (r.detail.length < 8) errors.push(`short detail for ${r.name}: "${r.detail}"`);
    if (r.detail.length > 300) errors.push(`long detail (${r.detail.length}) for ${r.name}`);
    if (/^Error:|assertion failed/i.test(r.detail)) errors.push(`error text in detail for ${r.name}`);
  });
  if (errors.length) {
    console.log('SELF-CHECK FAILED (' + errors.length + ')');
    errors.forEach((e) => console.log(' - ' + e));
    process.exit(1);
  }
  const out = path.join(__dirname, 'results-alerts-ui-update.json');
  fs.writeFileSync(out, JSON.stringify(results, null, 2));
  console.log(`WROTE ${path.basename(out)} (${results.length} rows)`);
  MODULES.forEach((mod) => {
    const list = results.filter((r) => r.module === mod);
    const counts = VERDICTS.map((v) => `${v} ${list.filter((r) => r.verdict === v).length}`).join(', ');
    const longest = Math.max(...list.map((r) => r.detail.length));
    console.log(`  ${mod}: ${list.length} — ${counts} (longest detail ${longest})`);
  });
}).catch((err) => {
  console.error('RUNNER FAILED:', err && err.stack ? err.stack : err);
  process.exit(1);
});
