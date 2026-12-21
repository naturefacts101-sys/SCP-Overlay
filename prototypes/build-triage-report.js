'use strict';

/* Builds TRIAGE-2.18.md from the prototype result JSON files and triage-data.js.
   Run: node prototypes/build-triage-report.js */

const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const data = require('./triage-data.js');
const upgrades = require('./results-upgrades.json');

/* Result order is pinned by anchor checks below. Do not reorder these files
   without regenerating the W/M/X indices in triage-data.js. */
const RESULT_FILES = [
  'results-appwide.json',
  'results-browser-modules-a.json',
  'results-browser-modules-b.json',
  'results-browser-modules-c.json',
  'results-node.json',
  'results-module-prototypes.json',
];
const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, name), 'utf8'));
const all = [];
RESULT_FILES.forEach((file) => {
  read(file).forEach((row) => all.push(Object.assign({}, row, { file })));
});
const worked = all.filter((r) => r.verdict === 'Worked');
const marginalRows = all.filter((r) => r.verdict === 'Marginal');
const worseRows = all.filter((r) => r.verdict === 'Worse');
const W = worked;
const M = marginalRows;
const X = worseRows;
if (W.length !== 208 || M.length !== 92 || X.length !== 19) throw new Error(`Unexpected totals: W=${W.length} M=${M.length} X=${X.length}`);

function must(cond, message) {
  if (!cond) throw new Error('Triage check failed: ' + message);
}

/* Anchor names make the implicit W/M/X numbering fail loudly if the source
   result order changes. */
const ANCHORS = {
  W1: [W[0], 'Running timer count badge on the Timer tab'],
  W67: [W[66], 'Flush pending state when the window hides'],
  W208: [W[207], 'Backup doctor [🩺]'],
  M1: [M[0], 'Alt+1…9 switches tabs from anywhere'],
  M8: [M[7], 'Date token @today inside checklists'],
  M39: [M[38], 'Insert current date button'],
  M92: [M[91], 'Formula sheet lookup [🧮]'],
  X1: [X[0], 'Let users reorder main tabs'],
  X19: [X[18], 'Mini task board [🗂️]'],
};
Object.entries(ANCHORS).forEach(([id, [row, expected]]) => must(row && row.name === expected, `anchor ${id} is "${row && row.name}", expected "${expected}"`));

const esc = (s) => String(s == null ? '' : s).replace(/\|/g, '\\|').replace(/\n/g, ' ').trim();
const areaLabel = (module) => (module === 'app/tools.js (arithmetic)' ? 'app/tools.js — arithmetic' : module);
const testMap = new Map(upgrades.map((r) => [r.key, r]));
const itemById = new Map(data.items.map((it) => [it.id, it]));

const idsInTiers = new Map();
Object.entries(data.tiers).forEach(([tier, list]) => list.forEach((id) => {
  must(!idsInTiers.has(id), `duplicate tier id ${id}`);
  idsInTiers.set(id, tier);
}));
W.forEach((_, i) => must(idsInTiers.has('W' + (i + 1)), `missing W${i + 1}`));
data.items.forEach((it) => must(idsInTiers.get(it.id) === it.tier, `tier mismatch ${it.id}`));
Object.entries(data.marginal).forEach(([k, v]) => {
  must(M[Number(k) - 1], `bad marginal key M${k}`);
  if (v.outcome === 'promoted') must(itemById.has(v.item), `bad item ${v.item}`);
  if (v.outcome === 'marginal') must(data.marginalTiers['M' + k], `missing marginal tier M${k}`);
  if (v.test) must(testMap.has(v.test) && testMap.get(v.test).ok, `marginal test ${v.test} missing or failed`);
});
Object.entries(data.worse).forEach(([k, v]) => {
  must(X[Number(k) - 1], `bad worse key X${k}`);
  if (v.outcome === 'promoted') must(itemById.has(v.item), `bad item ${v.item}`);
  if (v.outcome === 'marginal') must(data.marginalTiers['X' + k], `missing marginal tier X${k}`);
  if (v.test) must(testMap.has(v.test) && testMap.get(v.test).ok, `worse marginal test ${v.test} missing or failed`);
});
const tierKeys = ['T1', 'T2', 'T3', 'T4', 'T5'];
Object.entries(data.marginalTiers).forEach(([key, tier]) => {
  must(tierKeys.includes(tier), `bad marginal tier ${key}=${tier}`);
  const num = Number(key.slice(1));
  const v = key[0] === 'M' ? data.marginal[num] : data.worse[num];
  must(v && v.outcome === 'marginal', `marginalTiers has non-marginal key ${key}`);
});
data.items.forEach((it) => {
  if (it.test) {
    const t = testMap.get(it.test);
    must(t && t.ok, `upgrade test ${it.test} missing or failed`);
  }
});
const testsPassed = upgrades.filter((r) => r.ok).length;
must(testsPassed === upgrades.length, 'some upgrade tests failed');

const itemSources = new Map();
Object.entries(data.marginal).forEach(([k, v]) => {
  if (v.outcome === 'promoted') {
    if (!itemSources.has(v.item)) itemSources.set(v.item, []);
    itemSources.get(v.item).push({ label: `Marginal #${k}`, row: M[Number(k) - 1] });
  }
});
Object.entries(data.worse).forEach(([k, v]) => {
  if (v.outcome === 'promoted') {
    if (!itemSources.has(v.item)) itemSources.set(v.item, []);
    itemSources.get(v.item).push({ label: `Worse #${k}`, row: X[Number(k) - 1] });
  }
});
data.items.forEach((it) => must((itemSources.get(it.id) || []).length > 0, `no source for ${it.id}`));

const mergeGroups = data.items.map((it) => ({ id: it.id, sources: itemSources.get(it.id) || [] })).filter((g) => g.sources.length > 1);
const mergedIdeas = mergeGroups.reduce((n, g) => n + g.sources.length, 0);
const mergeReduction = mergedIdeas - mergeGroups.length;
const mergeDesc = mergeGroups.map((g) => g.sources.map((s) => '#' + s.label.split('#')[1]).join(' + ')).join('; ');
const promotedMarginalEntries = data.items.filter((it) => it.id.startsWith('P')).length;
const promotedMarginalIdeas = Object.values(data.marginal).filter((v) => v.outcome === 'promoted').length;
const promotedWorseIdeas = Object.values(data.worse).filter((v) => v.outcome === 'promoted').length;
const worseMarginalKeys = Object.entries(data.worse).filter(([, v]) => v.outcome === 'marginal').map(([k]) => 'X' + k);
const remainingMarginal = Object.values(data.marginal).filter((v) => v.outcome === 'marginal').length + worseMarginalKeys.length;
must(Object.keys(data.marginalTiers).length === remainingMarginal, `marginalTiers count ${Object.keys(data.marginalTiers).length} != ${remainingMarginal}`);
const rejectedWorse = Object.values(data.worse).filter((v) => v.outcome === 'rejected').length;
const finalWorkedIdeas = W.length + promotedMarginalIdeas + promotedWorseIdeas;
const buildEntries = W.length + data.items.length;
must(mergeReduction === finalWorkedIdeas - buildEntries, `merge arithmetic ${mergeReduction} != ${finalWorkedIdeas - buildEntries}`);
const nonRejectedIdeas = finalWorkedIdeas + remainingMarginal;
const masterEntries = buildEntries + remainingMarginal;
const promotedItemsWithTest = data.items.filter((it) => it.test).length;
const upgradeTestsForPromoted = promotedItemsWithTest;
const upgradeTestsForMarginal = upgrades.length - upgradeTestsForPromoted;
const appBacked = upgrades.filter((r) => /^Calls app module/.test(r.basis || ''));
const standaloneTests = upgrades.length - appBacked.length;
must(upgradeTestsForMarginal === 2, `unexpected marginal upgrade test count ${upgradeTestsForMarginal}`);
must(worseMarginalKeys.length === 3, `expected 3 worse-marginal ideas, got ${worseMarginalKeys.length}`);

const out = [];
const push = (...lines) => lines.forEach((line) => out.push(line));

const categoryOrder = [
  ['Little gain', 'Works, but the benefit is too small to earn UI space.'],
  ['Overlaps slightly', 'Already mostly covered by another feature, so a second control adds little or duplicates a source of truth.'],
  ['Non practical', 'Needs fragile input handling, OS/native plumbing, a new engine or a big schema change for the gain.'],
  ['Safe to skip', 'No real loss if it never ships; the existing workflow already handles it.'],
];
const categoryCounts = {};
const marginalByCategory = new Map(categoryOrder.map(([name]) => [name, []]));
Object.entries(data.marginal).forEach(([k, v]) => {
  if (v.outcome !== 'marginal') return;
  categoryCounts[v.category] = (categoryCounts[v.category] || 0) + 1;
  marginalByCategory.get(v.category).push({ key: 'M' + k, num: Number(k), row: M[Number(k) - 1], v });
});
Object.entries(data.worse).forEach(([k, v]) => {
  if (v.outcome !== 'marginal') return;
  categoryCounts[v.category] = (categoryCounts[v.category] || 0) + 1;
  marginalByCategory.get(v.category).push({ key: 'X' + k, num: Number(k), row: X[Number(k) - 1], v, fromWorse: true });
});
Object.keys(categoryCounts).forEach((name) => must(categoryOrder.some(([n]) => n === name), `uncategorised marginal: ${name}`));
const marginalTotalShown = Object.values(categoryCounts).reduce((a, b) => a + b, 0);
must(marginalTotalShown === remainingMarginal, `marginal count ${marginalTotalShown} != ${remainingMarginal}`);

const WORSE_MARGINAL_TITLES = {
  X11: 'One-shot random roll (redesign of rand())',
  X13: 'One-shot Roll range (redesign of randint)',
  X19: 'Checklist board view reusing checklist data (redesign of Mini task board)',
};

const tierDefs = [
  ['T1', "Should've been added earlier", 'Basic gaps, daily-use wins and data-safety basics. Do these first.'],
  ['T2', 'Great addition', 'Strong improvements that deserve a planned release slot.'],
  ['T3', 'Good addition', 'Solid improvements; build them when working in that area.'],
  ['T4', 'Neutral / QOL addition', 'Small comfort, polish or safeguards. Batch them in a cleanup release.'],
  ['T5', 'Meh', 'Still good to add, but nobody would miss them if they never shipped.'],
];

const BUILT_NOTES = {
  W67: 'Check first: app-core.js already debounces saves for 180 ms and flushes on pagehide, beforeunload and hidden visibility.',
  W172: 'Check first: the prototype parsed alignment and table HTML already renders text-align. Confirm parser support before building.',
  W178: 'Already fixed in v2.18.0 after the audit: safeSeg prefixes Windows reserved names. Keep as a regression check.',
};

/* ---------- Header and totals ---------- */

push('# Overlay 2.18.0 — three-pass prototype triage and ranked build list');
push('');
push('This report follows the 2.18.0 prototype round (319 ideas: 208 Worked, 92 Marginal, 19 Worse). Every Marginal and Worse idea got three redesign passes. Nothing in `app/`, `electron/`, `archive/v2.18.0/` or the release ZIP was changed.');
push('');
push('## Result in one look');
push('');
push('| Stage | Ideas | Worked | Marginal | Rejected (Worse) |');
push('|-------|------:|-------:|---------:|-----------------:|');
push('| Original prototype round | 319 | 208 | 92 | 19 |');
push(`| After 3 passes | 319 | **${finalWorkedIdeas}** (${buildEntries} build entries) | **${remainingMarginal}** | **${rejectedWorse}** |`);
push(`| Master 5-level list (Worked + Marginal) | ${nonRejectedIdeas} | ${finalWorkedIdeas} | ${remainingMarginal} | 0 (excluded) |`);
push('');
push(`- **${promotedMarginalIdeas} of 92 Marginal ideas were upgraded to Worked** (${promotedMarginalEntries} new build entries). ${mergeGroups.length} entries merge ${mergedIdeas} ideas (${mergeDesc}), so ${mergedIdeas} ideas become ${mergeGroups.length} entries (${mergeReduction} fewer entries).`);
push(`- **${promotedWorseIdeas} of 19 Worse ideas were upgraded to Worked** after redesign. **${worseMarginalKeys.length} more Worse ideas were upgraded to Marginal** (Worse ${worseMarginalKeys.map((k) => '#' + k.slice(1)).join(', ')}) and then got the full marginal pass.`);
push(`- **${rejectedWorse} Worse ideas stay fully rejected.** Each has a stated condition for a later look, or is marked as final rejection.`);
push(`- **${remainingMarginal} Marginal ideas stay Marginal:** ${categoryOrder.map(([n]) => `${n} ${categoryCounts[n] || 0}`).join(', ')}. They are included in the 5-level master list under **on hold** and in full pass tables below.`);
push(`- **${upgrades.length} upgrade prototypes ran in Node and all ${upgrades.length} passed** (` + '`node prototypes/run-upgrade-prototypes.js`' + `). ${upgradeTestsForPromoted} cover promoted build items; ${upgradeTestsForMarginal} tests (X6, X7) cover the ${worseMarginalKeys.length} Worse ideas that stay Marginal (Worse #11, #13, #19). P1 (focus mode) is UI-only and has no Node test.`);
push(`- **Evidence type:** ${appBacked.length} tests call a real app module (${appBacked.map((r) => r.key).join(', ')}); ${standaloneTests} are standalone logic prototypes that reimplement the candidate rule. The table below labels each one.`);
push(`- The master list has **${masterEntries} entries** in 5 levels: **${buildEntries} queued build entries** plus **${remainingMarginal} Marginal entries on hold**. It covers all **${nonRejectedIdeas} non-rejected ideas** (${finalWorkedIdeas} worked + ${remainingMarginal} marginal). The ${finalWorkedIdeas} worked ideas fit in ${buildEntries} entries because ${mergeGroups.length} entries merge ${mergedIdeas} ideas (${mergeReduction} fewer entries).`);
push('');
push('How the three passes worked:');
push('1. **Pass 1 — remove the objection.** Cut scope, move the trigger to an existing surface, or fix the safety gap named in the first round.');
push('2. **Pass 2 — redesign the behaviour.** Change defaults, combine with an existing feature or pair it with the missing control.');
push('3. **Pass 3 — test the smallest useful version.** Run a stand-alone prototype check. If it still loses to an existing feature or needs too much machinery, keep it Marginal and put it in one of the four buckets.');
push('');
push('### Pass-3 collision checks (already shipped or duplicated)');
push('');
push('These turned up while checking the existing app against the prototypes. They need no new feature work:');
push('');
push('- **M34 — Debounce saves for rapid slider input:** already in `app/app-core.js` (`save()` batches for 180 ms and flushes on pagehide, beforeunload and hidden visibility).');
push('- **W67 — Flush pending state when the window hides:** also already in `app/app-core.js`; keep it in the ranked list as a regression check.');
push('- **M23 — Preview a custom melody when picked:** **Tones → Preview** already plays the tone without saving.');
push('- **M44 — Clickable card folder path:** v2.18.0 already ships the card path click, leaf folder label and full-path tooltip.');
push('- **M69 — Collapse zone helper:** checklist zones already fold and keep their `fold` state; only Fold all (P7) was new.');
push('- **M83 — Single-instance reminder:** `electron/main.js` already restores, shows and focuses the existing window on a second launch.');
push('- **M16 — Auto-dismiss notices:** v2.18.0 already clears transient status messages after 6 seconds.');
push('- **W178 — Windows reserved ZIP file names:** already fixed in v2.18.0 after the audit.');
push('- **W172 — Table column alignment:** alignment parsing worked and table HTML already supports `text-align`; confirm before adding parser work.');
push('');
push('## New build items and their test evidence');
push('');
push(`${data.items.length} build entries were promoted from Marginal or Worse. P1 is a UI-only design. The other ${promotedItemsWithTest} have a passing Node prototype; the ${upgradeTestsForMarginal} tests for Worse ideas that stay Marginal (X6, X7) are shown in the Marginal tables.`);
push('');
push('| ID | Build item | Tier | Source ideas | Evidence type | Pass-3 result |');
push('|----|------------|------|--------------|---------------|---------------|');
data.items.forEach((it) => {
  const src = (itemSources.get(it.id) || []).map((s) => s.label).join(', ');
  const t = it.test ? testMap.get(it.test) : null;
  const evidence = t ? `**PASS** — ${t.detail}` : 'UI-only design: hide chrome, keep drag bar, floating Exit focus (F9) chip and Esc/F9 restore; no Node test.';
  const basis = t ? (t.basis || 'Standalone logic prototype') : 'UI-only design (no Node test)';
  push(`| ${it.id} | ${esc(it.title)} | ${it.tier} | ${esc(src)} | ${esc(basis)} | ${esc(evidence)} |`);
});
push('');

/* ---------- Master 5-level list ---------- */

push('## Master ranked list — all 5 levels (worked + marginal on hold)');
push('');
push('The level sets priority. Rows inside a level are ordered alphabetically by area, then title, so the rank number is a band position, not a fine-grained score. Queued entries are original **Worked** ideas (`W#`) and **NEW** promoted entries (`P#`, `X#`). **Marginal entries on hold** sit after the queued entries in the same level: they are listed so every non-rejected idea is in one priority list, but they are not in the build queue. Tags such as “Check first” point to the collision notes above.');
push('');

const queuedEntries = [];
W.forEach((row, i) => {
  const id = 'W' + (i + 1);
  queuedEntries.push({ id, tier: idsInTiers.get(id), area: areaLabel(row.module), title: row.name, isNew: false, note: BUILT_NOTES[id] || '' });
});
data.items.forEach((it) => {
  const sources = itemSources.get(it.id) || [];
  const areas = [...new Set(sources.map((s) => areaLabel(s.row.module)))];
  queuedEntries.push({ id: it.id, tier: it.tier, area: areas.join(' · '), title: it.title, isNew: true, note: it.note || '' });
});
const holdEntries = [];
Object.entries(data.marginal).forEach(([k, v]) => {
  if (v.outcome !== 'marginal') return;
  const row = M[Number(k) - 1];
  holdEntries.push({ id: 'M' + k, tier: data.marginalTiers['M' + k], area: areaLabel(row.module), title: row.name, source: `Marginal #${k}`, category: v.category });
});
Object.entries(data.worse).forEach(([k, v]) => {
  if (v.outcome !== 'marginal') return;
  const row = X[Number(k) - 1];
  const id = 'X' + k;
  holdEntries.push({ id, tier: data.marginalTiers[id], area: areaLabel(row.module), title: WORSE_MARGINAL_TITLES[id] || row.name, source: `Worse #${k}`, category: v.category });
});
must(queuedEntries.length === buildEntries, `queued entries ${queuedEntries.length} != ${buildEntries}`);
must(holdEntries.length === remainingMarginal, `hold entries ${holdEntries.length} != ${remainingMarginal}`);

let rank = 0;
tierDefs.forEach(([key, title, desc]) => {
  const queued = queuedEntries.filter((e) => e.tier === key).sort((a, b) => a.area.localeCompare(b.area) || a.title.localeCompare(b.title));
  const holds = holdEntries.filter((e) => e.tier === key).sort((a, b) => a.area.localeCompare(b.area) || a.title.localeCompare(b.title));
  push(`### ${title} — ${queued.length} queued${holds.length ? ` + ${holds.length} on hold` : ''}`);
  push('');
  push(desc);
  push('');
  push('| Rank | Idea | Area | Source / note |');
  push('|-----:|------|------|---------------|');
  queued.forEach((e) => {
    rank += 1;
    const notePart = e.note ? ` — ${e.note}` : '';
    const src = e.isNew ? `**NEW ${e.id}**${notePart}` : `${e.id}${notePart}`;
    push(`| ${rank} | ${esc(e.title)} | ${esc(e.area)} | ${esc(src)} |`);
  });
  push('');
  if (holds.length) {
    push(`#### Marginal entries in “${title}” — ${holds.length} on hold (not in the build queue)`);
    push('');
    push('| Hold | Idea | Area | Status / source |');
    push('|------|------|------|-----------------|');
    holds.forEach((e) => {
      push(`| — | ${esc(e.title)} | ${esc(e.area)} | **MARGINAL — ${esc(e.category)}** · ${esc(e.source)} |`);
    });
    push('');
  }
});
must(rank === buildEntries, `rank count ${rank} != ${buildEntries}`);

/* ---------- Marginal ideas that stay Marginal ---------- */

push('## Marginal ideas after three passes (full pass detail)');
push('');
push('Each idea below is still Marginal after three real attempts. The category says why it should stay out of the build queue for now. All of them also appear on hold in the master list above.');
push('');
categoryOrder.forEach(([name, desc]) => {
  const list = marginalByCategory.get(name).slice().sort((a, b) => String(a.row.module).localeCompare(String(b.row.module)) || String(a.row.name).localeCompare(String(b.row.name)));
  push(`### ${name} — ${list.length}`);
  push('');
  push(desc);
  push('');
  push('| Idea | Area | Pass 1 | Pass 2 | Pass 3 (outcome) |');
  push('|------|------|--------|--------|------------------|');
  list.forEach(({ key, num, row, v, fromWorse }) => {
    let label;
    if (fromWorse) {
      const extra = v.test === 'X6' && num === 11 ? ' (redesigned as one-shot random roll)'
        : v.test === 'X6' && num === 13 ? ' (redesigned as one-shot Roll range)'
          : v.test === 'X7' ? ' (redesigned as checklist board view)' : '';
      label = `**Worse #${num} → Marginal** — ${esc(row.name)}${extra}`;
    } else {
      label = `**#${num}** — ${esc(row.name)}`;
    }
    push(`| ${label} | ${esc(areaLabel(row.module))} | ${esc(v.passes[0])} | ${esc(v.passes[1])} | ${esc(v.passes[2])} |`);
  });
  push('');
});

/* ---------- Worse ideas that stay rejected ---------- */

push('## Worse ideas after three passes (still Worse)');
push('');
push(`${rejectedWorse} ideas stayed Worse after Pass 3. They are rejected and are not in the 5-level list. “Revisit only if…” says what must change before anyone should look again; “No” means do not bring it back.`);
push('');
push('| Idea | Area | Pass 1 | Pass 2 | Pass 3 (why rejected) | Revisit only if… |');
push('|------|------|--------|--------|------------------------|------------------|');
Object.entries(data.worse).forEach(([k, v]) => {
  if (v.outcome !== 'rejected') return;
  const row = X[Number(k) - 1];
  push(`| **Worse #${k}** — ${esc(row.name)} | ${esc(areaLabel(row.module))} | ${esc(v.passes[0])} | ${esc(v.passes[1])} | ${esc(v.passes[2])} | ${esc(v.revisit)} |`);
});
push('');
push(`Worse ideas that did **not** stay rejected: ${promotedWorseIdeas} promoted to Worked (Worse #3, #9, #12, #16, #18) and ${worseMarginalKeys.length} moved to Marginal (Worse #11, #13, #19, shown in the tables above and on hold in the master list).`);
push('');
push('## Files and rerun commands');
push('');
push('- Triage rules, three-pass notes and marginal levels: `prototypes/triage-data.js`');
push('- Run the upgrade tests: `node prototypes/run-upgrade-prototypes.js` (writes `prototypes/results-upgrades.json`)');
push('- Rebuild this report: `node prototypes/build-triage-report.js`');
push('- Original round report (unchanged): `PROTOTYPES-2.18.md`');
push('');
push(`Evidence limits: ${standaloneTests} of ${upgrades.length} tests are standalone logic prototypes written in the test file, not app code. ${appBacked.length} call an existing app module (${appBacked.map((r) => r.key).join(', ')}). No real Electron window, OS dialog, audio output or browser layout was exercised. P1 focus mode (UI-only), P18 lazy thumbnails, P23 tab scrolling and P36 ghost placement need a browser or Electron check when built. X5 focus noise was checked with a mock Web Audio graph; no sound was heard in this VM.`);
push('');

fs.writeFileSync(path.join(root, 'TRIAGE-2.18.md'), out.join('\n'));
console.log(`WROTE TRIAGE-2.18.md (${out.length} lines; ${masterEntries} master entries = ${buildEntries} queued + ${remainingMarginal} on hold; ${rejectedWorse} rejected; ${upgrades.length}/${upgrades.length} tests pass)`);
