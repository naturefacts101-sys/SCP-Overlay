'use strict';

/* Validates every result file of the 2.23 prototype round.
   Run: node prototypes/round-2.23/validate.js */

const fs = require('fs');
const path = require('path');

const DIR = __dirname;
const VERDICTS = ['Brilliant', 'Great', 'Good', 'Meh/Ok', 'Worse'];
const TAGS = ['QOL', 'Performance', 'Look/Feel', 'Accessibility/Ease of use', 'Customization', 'Integration', 'Onboarding', 'Notifications', 'Security', 'Data'];
const GROUPS = {
  'results-timer-alarm-stopwatch.json': ['Timer', 'Alarm', 'Stopwatch'],
  'results-reminders-calc-checklist.json': ['Reminders', 'Calc', 'Checklist'],
  'results-savedlists-notes-stats.json': ['Saved lists', 'Notes', 'Stats'],
  'results-study-sound-tones.json': ['Study', 'Sound', 'Tones'],
  'results-alerts-ui-update.json': ['Alerts', 'UI', 'Update'],
  'results-focus-bar-backups.json': ['Focus', 'Bar', 'Backups'],
  'results-appwide.json': ['App-wide'],
};
const NEW_MODULE_IDS = ['typingtest', 'datecalc', 'prioritymatrix', 'baseconv', 'routine', 'quadratic', 'bionic', 'textdiff', 'checklistextract', 'readability'];
const errors = [];
const rows = [];
const fail = (msg) => errors.push(msg);

Object.keys(GROUPS).forEach((file) => {
  const full = path.join(DIR, file);
  if (!fs.existsSync(full)) { fail('missing file ' + file); return; }
  let data;
  try { data = JSON.parse(fs.readFileSync(full, 'utf8')); } catch (err) { fail(file + ': bad JSON ' + err.message); return; }
  if (!Array.isArray(data)) { fail(file + ': not an array'); return; }
  const names = new Set();
  data.forEach((r, i) => {
    const where = file + '[' + i + ']';
    if (!r || typeof r !== 'object') { fail(where + ': not an object'); return; }
    if (!GROUPS[file].includes(r.module)) fail(where + ': unknown module ' + JSON.stringify(r.module));
    if (typeof r.name !== 'string' || !r.name.trim()) fail(where + ': empty name');
    if (names.has(r.name)) fail(where + ': duplicate name ' + JSON.stringify(r.name));
    names.add(r.name);
    if (!VERDICTS.includes(r.verdict)) fail(where + ': bad verdict ' + JSON.stringify(r.verdict));
    if (!Array.isArray(r.tags) || !r.tags.length) fail(where + ': needs at least 1 tag');
    else {
      if (new Set(r.tags).size !== r.tags.length) fail(where + ': duplicate tags');
      r.tags.forEach((t) => { if (!TAGS.includes(t)) fail(where + ': bad tag ' + JSON.stringify(t)); });
    }
    if (!['helper', 'standalone'].includes(r.basis)) fail(where + ': basis must be helper or standalone');
    if (typeof r.detail !== 'string' || r.detail.trim().length < 8) fail(where + ': detail too short');
    if (typeof r.detail === 'string' && r.detail.length > 240) fail(where + ': detail too long (' + r.detail.length + ')');
    if (r.detail && /^Error:|assertion failed/i.test(r.detail)) fail(where + ': test error in detail: ' + r.detail.slice(0, 80));
    rows.push({ file, r });
  });
  GROUPS[file].forEach((mod) => {
    const list = data.filter((r) => r && r.module === mod);
    if (list.length !== 50) fail(file + ': module ' + mod + ' has ' + list.length + ' rows (need 50)');
  });
  if (data.length !== GROUPS[file].length * 50) fail(file + ': has ' + data.length + ' rows (need ' + (GROUPS[file].length * 50) + ')');
});

const modFile = path.join(DIR, 'results-module-prototypes.json');
if (!fs.existsSync(modFile)) fail('missing file results-module-prototypes.json');
else {
  let data;
  try { data = JSON.parse(fs.readFileSync(modFile, 'utf8')); } catch (err) { fail('results-module-prototypes.json: bad JSON ' + err.message); data = null; }
  if (data) {
    if (!Array.isArray(data) || data.length !== 26) fail('results-module-prototypes.json: need 26 modules, got ' + (Array.isArray(data) ? data.length : typeof data));
    const ids = new Set();
    const names = new Set();
    data.forEach((r, i) => {
      const where = 'results-module-prototypes.json[' + i + ']';
      if (!r || typeof r !== 'object') { fail(where + ': not an object'); return; }
      if (typeof r.module !== 'string' || !/^Prototype module: .+ \(.+\)$/.test(r.module)) fail(where + ': bad module label ' + JSON.stringify(r.module));
      const m = String(r.module).match(/\(([^)]+)\)$/);
      if (m) ids.add(m[1]);
      if (typeof r.name !== 'string' || !r.name.trim()) fail(where + ': empty name');
      if (names.has(r.name)) fail(where + ': duplicate name');
      names.add(r.name);
      if (!VERDICTS.includes(r.verdict)) fail(where + ': bad verdict ' + JSON.stringify(r.verdict));
      if (!Array.isArray(r.tags) || !r.tags.length) fail(where + ': needs at least 1 tag');
      else r.tags.forEach((t) => { if (!TAGS.includes(t)) fail(where + ': bad tag ' + JSON.stringify(t)); });
      if (typeof r.detail !== 'string' || r.detail.trim().length < 8) fail(where + ': detail too short');
      if (typeof r.detail === 'string' && r.detail.length > 240) fail(where + ': detail too long (' + r.detail.length + ')');
      if (r.detail && /^Error:|assertion failed/i.test(r.detail)) fail(where + ': test error in detail');
    });
    NEW_MODULE_IDS.forEach((id) => { if (!ids.has(id)) fail('missing new prototype module ' + id); });
    rows.push(...data.map((r) => ({ file: 'results-module-prototypes.json', r })));
  }
}

const counts = (list) => VERDICTS.map((v) => v + ' ' + list.filter((x) => x.r.verdict === v).length).join(', ');
if (errors.length) {
  console.log('VALIDATION FAILED: ' + errors.length + ' problem(s)');
  errors.slice(0, 60).forEach((e) => console.log(' - ' + e));
  if (errors.length > 60) console.log(' ... and ' + (errors.length - 60) + ' more');
  process.exit(1);
}
const byMod = {};
rows.forEach((x) => { (byMod[x.r.module] = byMod[x.r.module] || []).push(x); });
console.log('OK: ' + rows.length + ' prototypes validated.');
Object.keys(byMod).forEach((mod) => console.log('  ' + mod + ': ' + byMod[mod].length + ' — ' + counts(byMod[mod])));
const tagCounts = {};
rows.forEach((x) => x.r.tags.forEach((t) => { tagCounts[t] = (tagCounts[t] || 0) + 1; }));
console.log('Tags: ' + TAGS.map((t) => t + ' ' + (tagCounts[t] || 0)).join(', '));
