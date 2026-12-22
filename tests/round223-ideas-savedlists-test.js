'use strict';

/* 2.23 Good/Great ideas: Saved lists add-on checks.
   Run: node tests/round223-ideas-savedlists-test.js */

const fs = require('fs');
const vm = require('vm');
const crypto = require('crypto');

const results = [];
const check = (name, cond, detail) => results.push({ name, ok: Boolean(cond), detail: cond ? undefined : detail });

const store = new Map();
const localStorage = {
  getItem: (key) => (store.has(String(key)) ? store.get(String(key)) : null),
  setItem: (key, value) => { store.set(String(key), String(value)); },
  removeItem: (key) => { store.delete(String(key)); },
};

const ctx = {
  window: { localStorage },
  localStorage,
  crypto,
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
ctx.window.crypto = crypto;
vm.createContext(ctx);
['app/shared.js', 'app/tools.js', 'app/tools-check.js', 'app/ideas-kit.js', 'app/ideas-savedlists.js'].forEach((file) => {
  vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, { filename: file });
});
const T = ctx.window.Tools;
const SL = ctx.window.OverlayIdeasSavedlists;
check('add-on exports its helper object', Boolean(SL) && typeof SL.savedDisplayPlan === 'function');

/* ---------- fixtures ---------- */

function makeCheck() {
  const chk = T.blankCheck();
  T.checkAction(chk, { action: 'patch', fields: { title: 'Groceries', header: 'Week', note: 'Shop' } });
  T.checkAction(chk, { action: 'add-zone', title: 'Fruit', color: 'green' });
  T.checkAction(chk, { action: 'add-zone', title: 'Home', color: 'blue' });
  const fruit = chk.lists[0].zones[0];
  const home = chk.lists[0].zones[1];
  ['Apples', 'Bananas', 'Bread', 'Soap'].forEach((text) => T.checkAction(chk, { action: 'add-item', text }));
  const list = chk.lists[0];
  list.items[0].zone = fruit.id;
  list.items[1].zone = fruit.id;
  list.items[2].zone = home.id;
  return { chk, fruit, home };
}

const fx = makeCheck();
const saveA = T.checkAction(fx.chk, { action: 'save-clean' });
const snapA = fx.chk.saved.find((s) => s.id === saveA.id);
T.checkAction(fx.chk, { action: 'clean-close' });
T.checkAction(fx.chk, { action: 'patch', fields: { title: 'Travel' } });
T.checkAction(fx.chk, { action: 'add-item', text: 'Ticket' });
const saveB = T.checkAction(fx.chk, { action: 'save-clean' });
const snapB = fx.chk.saved.find((s) => s.id === saveB.id);
T.checkAction(fx.chk, { action: 'clean-close' });

/* ---------- 19. target date and days-left chip ---------- */

const today = new Date(2026, 11, 21, 12, 0, 0);
check('valid day accepts a real date and rejects bad dates', SL.isValidDay('2026-12-21') && !SL.isValidDay('2026-02-30') && !SL.isValidDay('tomorrow') && !SL.isValidDay(''));
check('target days left counts days from today', SL.targetDaysLeft('2026-12-24', today) === 3 && SL.targetDaysLeft('2026-12-20', today) === -1 && SL.targetDaysLeft('bad', today) === null);
check('target labels cover today, left and overdue', SL.targetLabel('2026-12-21', today) === 'Due today' && SL.targetLabel('2026-12-22', today) === '1 day left' && SL.targetLabel('2026-12-24', today) === '3 days left' && SL.targetLabel('2026-12-19', today) === '2 days overdue', [SL.targetLabel('2026-12-21', today), SL.targetLabel('2026-12-22', today), SL.targetLabel('2026-12-19', today)]);
check('target chip kind changes with lateness', SL.targetKind('2026-12-24', today) === 'ok' && SL.targetKind('2026-12-21', today) === 'warn' && SL.targetKind('2026-12-19', today) === 'danger' && SL.targetKind('', today) === 'muted');

/* ---------- 15. saved date and source ---------- */

const filled = SL.fillMeta([snapA, snapB], { [snapA.id]: { savedAt: '2026-12-20T09:00:00.000Z', source: 'Old source', pinned: true }, ghost: { savedAt: 'x' } }, '2026-12-21T10:00:00.000Z');
check('fillMeta keeps existing fields and adds missing saved date and source', filled[snapA.id].savedAt === '2026-12-20T09:00:00.000Z' && filled[snapA.id].source === 'Old source' && filled[snapA.id].pinned === true);
check('fillMeta fills a new snapshot and its source title', filled[snapB.id].savedAt === '2026-12-21T10:00:00.000Z' && filled[snapB.id].source === 'Travel', filled[snapB.id]);
check('fillMeta prunes deleted snapshot records', !filled.ghost && Object.keys(filled).length === 2);
const stamp = new Date(2026, 11, 21, 9, 5, 0);
check('saved meta line shows date and source', SL.formatSavedMeta({ savedAt: stamp.toISOString(), source: 'Groceries' }).includes('Saved 2026-12-21 09:05') && SL.formatSavedMeta({ savedAt: stamp.toISOString(), source: 'Groceries' }).includes('from "Groceries"'), SL.formatSavedMeta({ savedAt: stamp.toISOString(), source: 'Groceries' }));
check('saved meta line has a fallback', SL.formatSavedMeta({}, 'List name') === 'Saved list "List name"');

/* ---------- 1, 2. pin to top and folders/groups ---------- */

const meta = {
  a: { pinned: true, group: 'Camping' },
  b: { group: 'Home' },
  c: { group: 'Camping' },
  d: { pinned: true },
  e: {},
};
const plan = SL.savedDisplayPlan(['a', 'b', 'c', 'd', 'e'], meta, '');
const planHeads = plan.filter((row) => row.heading).map((row) => row.heading);
const planIds = plan.filter((row) => row.id).map((row) => row.id);
check('display plan shows pinned rows first under a Pinned heading', planIds[0] === 'a' && planIds[1] === 'd' && planHeads[0] === 'Pinned', plan);
check('display plan groups the rest by group name, then ungrouped', planIds.join(',') === 'a,d,c,b,e' && planHeads.join(',') === 'Pinned,Camping,Home', [planIds, planHeads]);
check('groups are listed once and sorted', SL.groupNames([{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'e' }], meta).join(',') === 'Camping,Home');
const campPlan = SL.savedDisplayPlan(['a', 'b', 'c', 'd', 'e'], meta, 'Camping');
check('group filter shows only that group', campPlan.filter((row) => row.id).map((row) => row.id).join(',') === 'a,c' && campPlan.filter((row) => row.heading).map((row) => row.heading).join(',') === 'Pinned,Camping', campPlan);
const loosePlan = SL.savedDisplayPlan(['a', 'b', 'c', 'd', 'e'], meta, '__none__');
check('ungrouped filter shows only rows without a group', loosePlan.filter((row) => row.id).map((row) => row.id).join(',') === 'd,e' && loosePlan.filter((row) => row.heading).map((row) => row.heading).join(',') === 'Pinned', loosePlan);

/* ---------- 4. recently opened saved lists ---------- */

const valid = new Set(['a', 'b', 'c']);
check('recent list moves an opened list to the front once', SL.updateRecentList(['b', 'a', 'gone'], 'a', valid).join(',') === 'a,b');
check('recent list drops deleted lists and caps at 8', (() => {
  const many = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'];
  const out = SL.updateRecentList(many, 'j', new Set(many.concat('j')));
  return out.length === 8 && out[0] === 'j';
})());

/* ---------- 5, 7, 6, 10, 18. zone ticks, hide ticked, undo tick, confirm ---------- */

const zoneCheck = makeCheck();
const zoneSave = T.checkAction(zoneCheck.chk, { action: 'save-clean' });
const zoneSnap = zoneCheck.chk.saved.find((s) => s.id === zoneSave.id);
const fruitId = zoneCheck.fruit.id;
const homeId = zoneCheck.home.id;
check('tick a whole zone at once', SL.setZoneTicks(zoneCheck.chk, zoneSnap.id, fruitId, true) === 2 && SL.zoneAllTicked(zoneCheck.chk, zoneSnap, fruitId) && !SL.zoneAllTicked(zoneCheck.chk, zoneSnap, homeId));
check('tick a zone does not tick other zones', SL.savedDoneCount(zoneCheck.chk, zoneSnap) === 2 && SL.tickedCount(zoneCheck.chk, zoneSnap) === 2);
check('clear ticks for one zone only', SL.setZoneTicks(zoneCheck.chk, zoneSnap.id, fruitId, false) === 2 && SL.savedDoneCount(zoneCheck.chk, zoneSnap) === 0 && Object.values(zoneCheck.chk.cleanDone[zoneSnap.id]).every((v) => v === false));
SL.setZoneTicks(zoneCheck.chk, zoneSnap.id, homeId, true);
check('clear one zone leaves other zones ticked', (() => {
  const before = SL.setZoneTicks(zoneCheck.chk, zoneSnap.id, fruitId, true);
  const cleared = SL.setZoneTicks(zoneCheck.chk, zoneSnap.id, fruitId, false);
  return before === 2 && cleared === 2 && SL.savedDoneCount(zoneCheck.chk, zoneSnap) === 1 && SL.zoneAnyTicked(zoneCheck.chk, zoneSnap, homeId);
})());
check('confirm before Clear all ticks only when something is ticked', SL.shouldConfirmReset(zoneCheck.chk, zoneSnap) && SL.zoneAnyTicked(zoneCheck.chk, zoneSnap, homeId));
check('hide ticked toggle flips cleanHide', (() => {
  const c = T.blankCheck();
  const first = SL.toggleCleanHide(c);
  const on = c.cleanHide === true && c.clean.hideTicked === true;
  const second = SL.toggleCleanHide(c);
  return first === true && on && second === false && c.cleanHide === false && c.clean.hideTicked === false;
})());

/* Undo last clean tick: after one tick, restoring the previous map wins. */
const undoCheck = makeCheck();
const undoSaved = T.checkAction(undoCheck.chk, { action: 'save-clean' });
const undoSnap = undoCheck.chk.saved.find((entry) => entry.id === undoSaved.id);
const undoId = undoSnap.id;
const firstItem = undoSnap.list.items[0].id;
const beforeTick = SL.captureTickUndo(undoCheck.chk, undoId);
T.checkAction(undoCheck.chk, { action: 'toggle-clean', savedId: undoId, itemId: firstItem });
const afterTickDone = SL.tickedCount(undoCheck.chk, undoSnap);
const undone = SL.applyTickUndo(undoCheck.chk, beforeTick);
check('undo the last clean-view tick restores the tick map', undone && afterTickDone === 1 && SL.tickedCount(undoCheck.chk, undoSnap) === 0 && !Object.prototype.hasOwnProperty.call(undoCheck.chk.cleanDone, undoId), [afterTickDone, undoCheck.chk.cleanDone]);
T.checkAction(undoCheck.chk, { action: 'toggle-clean', savedId: undoId, itemId: firstItem });
const hadMap = SL.captureTickUndo(undoCheck.chk, undoId);
T.checkAction(undoCheck.chk, { action: 'toggle-clean', savedId: undoId, itemId: firstItem });
SL.applyTickUndo(undoCheck.chk, hadMap);
check('undo keeps earlier ticks that were already there', hadMap.existed && SL.tickedCount(undoCheck.chk, undoSnap) === 1);

/* ---------- 8. jump to next unchecked ---------- */

const entries = [
  { key: 'a', done: true },
  { key: 'b', done: false },
  { key: 'c', done: true },
  { key: 'd', done: false },
];
check('next unchecked finds the first open item', SL.nextUncheckedKey(entries, null) === 'b');
check('next unchecked moves forward from the cursor', SL.nextUncheckedKey(entries, 'b') === 'd');
check('next unchecked wraps to the top at the end', SL.nextUncheckedKey(entries, 'd') === 'b' && SL.nextUncheckedKey(entries, 'c') === 'd');
check('next unchecked returns null when all items are done', SL.nextUncheckedKey([{ key: 'a', done: true }], null) === null && SL.nextUncheckedKey([], null) === null);

/* ---------- 9. keyboard tick navigation ---------- */

check('arrow down and up wrap through tick boxes', SL.navTickIndex(0, 3, 'ArrowDown') === 1 && SL.navTickIndex(2, 3, 'ArrowDown') === 0 && SL.navTickIndex(0, 3, 'ArrowUp') === 2);
check('Home and End jump to the first and last tick box', SL.navTickIndex(1, 4, 'Home') === 0 && SL.navTickIndex(1, 4, 'End') === 3);
check('arrow keys enter the tick row from no focus', SL.navTickIndex(-1, 4, 'ArrowDown') === 0 && SL.navTickIndex(-1, 4, 'ArrowUp') === 3 && SL.navTickIndex(-1, 4, 'a') === -1);
check('other keys leave the tick focus alone', SL.navTickIndex(2, 4, 'a') === 2 && SL.navTickIndex(0, 0, 'ArrowDown') === -1);

/* ---------- 12, 13. unchecked names and ticks CSV ---------- */

const namesCheck = makeCheck();
const namesSave = T.checkAction(namesCheck.chk, { action: 'save-clean' });
const namesSnap = namesCheck.chk.saved.find((s) => s.id === namesSave.id);
SL.setZoneTicks(namesCheck.chk, namesSnap.id, namesCheck.fruit.id, true);
check('copy just the unchecked item names', SL.uncheckedNamesForList(namesSnap.list, SL.cleanMapFor(namesCheck.chk, namesSnap.id)).join(' | ') === 'Bread | Soap');
check('unchecked names skip done items saved in the snapshot', (() => {
  const snap = { id: 's', list: { kind: 'simple', items: [{ id: '1', text: 'One', done: true }, { id: '2', text: 'Two', done: false }] } };
  return SL.uncheckedNamesForList(snap.list, null).join(',') === 'Two';
})());
check('unchecked names for a tree list use raw materials', (() => {
  const list = { kind: 'tree', nodes: [{ id: 'n1', name: 'Tool', qty: 1, done: false, kids: [{ id: 'k1', name: 'Wood', qty: 2, done: false, kids: [] }, { id: 'k2', name: 'Iron', qty: 1, done: false, kids: [] }] }], rawDone: {} };
  const names = SL.uncheckedNamesForList(list, { 'raw:Wood': true });
  return names.join(',') === 'Iron';
})());
const treeCsv = SL.ticksCsv({ saved: [{ id: 't1', name: 'Tree', list: { kind: 'tree', nodes: [{ id: 'n1', name: 'Tool', qty: 2, done: false, kids: [{ id: 'k1', name: 'Wood', qty: 1, done: false, kids: [] }, { id: 'k2', name: 'Iron', qty: 1, done: false, kids: [] }] }], rawDone: {} } }], cleanDone: { t1: { n1: true, 'raw:Iron': true } } });
const treeLines = treeCsv.split('\n');
check('ticks CSV writes tree nodes and raw materials with tick state', treeLines[0] === 'saved,kind,zone,item,done' && treeCsv.includes('Tree,tree,,Tool x2,yes') && treeCsv.includes('Tree,tree,,Wood x1,no') && treeCsv.includes('Tree,raw,,Iron,yes'), treeLines);
check('ticks CSV writes simple items with zone names and quotes', (() => {
  const c = makeCheck();
  c.chk.lists[0].items[0].text = 'Apples, "red"';
  const s = T.checkAction(c.chk, { action: 'save-clean' });
  const csv = SL.ticksCsv(c.chk, [s.id]);
  const lines = csv.split('\n');
  return lines.length === 5 && lines.some((line) => line.includes('Groceries,simple,Fruit,"Apples, ""red""",no'));
})());
check('CSV cell quotes commas and quotes', SL.csvCell('a,b') === '"a,b"' && SL.csvCell('he said "hi"') === '"he said ""hi"""' && SL.csvCell('plain') === 'plain');

/* ---------- 11. export all saved lists as JSON ---------- */

const payload = SL.exportPayload([snapA, snapB], { [snapA.id]: { pinned: true } }, '2026-12-21T10:00:00.000Z');
check('saved-lists export payload has format, version, saved and meta', payload.format === 'overlay-saved-lists' && payload.version === 1 && payload.exportedAt === '2026-12-21T10:00:00.000Z' && payload.saved.length === 2 && payload.saved[0].list.items.length === 4 && payload.meta[snapA.id].pinned === true);
const parsed = JSON.parse(JSON.stringify(payload));
check('saved-lists export keeps item text and ticks', parsed.saved[0].name === snapA.name && parsed.saved[0].list.items[0].text === 'Apples');

/* ---------- 14. merge two saved lists ---------- */

const mergeA = { id: 'la', kind: 'simple', title: 'A', zones: [{ id: 'z1', title: 'Fruit', color: 'green' }], items: [{ id: 'i1', text: 'Milk', done: true, zone: '' }, { id: 'i2', text: 'Eggs', done: false, zone: 'z1' }], tags: ['one'] };
const mergeB = { id: 'lb', kind: 'simple', title: 'B', zones: [{ id: 'z2', title: 'Home', color: 'blue' }], items: [{ id: 'i3', text: ' eggs ', done: false, zone: '' }, { id: 'i4', text: 'Bread', done: false, zone: 'z2' }], tags: ['two'] };
let n = 0;
const mkUid = () => `u${++n}`;
const merged = SL.mergeLists(mergeA, mergeB, mkUid);
check('merge keeps each duplicate item once and keeps both lists in order', merged.ok && merged.list.items.map((i) => i.text).join(',') === 'Milk,Eggs,Bread', merged.list && merged.list.items);
check('merge preserves done state and copies zones', merged.list.items[0].done === true && merged.list.items[1].zone === 'z1' && merged.list.items[2].zone === 'z2' && merged.list.zones.length === 2 && merged.list.zones[1].title === 'Home', merged.list);
check('merge gives new ids to copied items and to the merged list', merged.list.id !== 'la' && merged.list.id !== 'lb' && merged.list.items[2].id !== 'i4' && new Set(merged.list.items.map((i) => i.id)).size === 3);
check('merge combines tags and titles', merged.list.title === 'A + B' && merged.list.tags.join(',') === 'one,two');
check('merge refuses mixed list kinds', SL.mergeLists(mergeA, { kind: 'tree', title: 'Tree', nodes: [] }, mkUid).ok === false);
const treeA = { id: 'ta', kind: 'tree', title: 'Tool', nodes: [{ id: 'r1', name: 'Tool', qty: 1, done: false, kids: [{ id: 'w1', name: 'Wood', qty: 2, done: false, kids: [] }] }], rawPrices: { Wood: 2 }, rawDone: { Wood: true } };
const treeB = { id: 'tb', kind: 'tree', title: 'Tool 2', nodes: [{ id: 'r2', name: 'tool', qty: 1, done: false, kids: [{ id: 'w2', name: 'Wood', qty: 2, done: false, kids: [] }, { id: 'i2', name: 'Iron', qty: 1, done: false, kids: [] }] }, { id: 'r3', name: 'Box', qty: 1, done: false, kids: [] }], rawPrices: { Iron: 5 }, rawDone: {} };
const treeMerged = SL.mergeLists(treeA, treeB, mkUid);
check('merge tree dedupes same-name nodes and adds missing branches', treeMerged.ok && treeMerged.list.nodes.length === 2 && treeMerged.list.nodes[0].kids.map((k) => k.name).join(',') === 'Wood,Iron' && treeMerged.list.nodes[1].name === 'Box', treeMerged.list && treeMerged.list.nodes);
check('merge tree keeps raw prices and done flags', treeMerged.list.rawPrices.Wood === 2 && treeMerged.list.rawPrices.Iron === 5 && treeMerged.list.rawDone.Wood === true);
check('merged saved names do not repeat', SL.uniqueSavedName('A + B', [{ name: 'A + B' }, { name: 'A + B 2' }]) === 'A + B 3' && SL.uniqueSavedName('Fresh', [{ name: 'Other' }]) === 'Fresh');

/* ---------- 20. next list button when finished ---------- */

check('next saved list follows the saved order and wraps', SL.nextSavedId(['a', 'b', 'c'], 'a') === 'b' && SL.nextSavedId(['a', 'b', 'c'], 'c') === 'a' && SL.nextSavedId(['a'], 'a') === null && SL.nextSavedId([], 'a') === null);
check('finished check counts all ticks', (() => {
  const c = makeCheck();
  const s = T.checkAction(c.chk, { action: 'save-clean' });
  const snap = c.chk.saved.find((x) => x.id === s.id);
  for (const item of snap.list.items) T.checkAction(c.chk, { action: 'toggle-clean', savedId: snap.id, itemId: item.id });
  return SL.savedDoneCount(c.chk, snap) === snap.list.items.length && SL.savedTotal(snap) === snap.list.items.length;
})());

/* ---------- 3, 16, 17. rename, lock, delete undo ---------- */

const renCheck = { saved: [{ id: 's1', name: 'Old', list: { title: 'Old', items: [] } }] };
const ren = SL.renameSavedSnapshot(renCheck, 's1', '  New   name  ');
check('rename a saved list changes only the name and title', ren.ok && ren.name === 'New name' && renCheck.saved[0].name === 'New name' && renCheck.saved[0].list.title === 'New name' && SL.renameSavedSnapshot(renCheck, 's1', '   ').ok === false && SL.renameSavedSnapshot(renCheck, 'missing', 'x').ok === false);
check('lock flag blocks from side meta', SL.isLocked({ s1: { lock: true } }, 's1') && !SL.isLocked({ s1: { lock: false } }, 's1') && !SL.isLocked({}, 's1'));

const delCheck = makeCheck();
const delA = T.checkAction(delCheck.chk, { action: 'save-clean' });
const delB = T.checkAction(delCheck.chk, { action: 'save-copy', id: undefined });
delCheck.chk.cleanDone = { [delA.id]: { x: true } };
delCheck.chk.cleanOpen = delA.id;
const delIndex = delCheck.chk.saved.findIndex((s) => s.id === delA.id);
const delUndo = SL.removeSavedSnapshot(delCheck.chk, delA.id);
check('remove saved snapshot takes it out and clears its ticks', delUndo && delCheck.chk.saved.length === 1 && delCheck.chk.cleanOpen === null && !delCheck.chk.cleanDone[delA.id]);
check('restore saved snapshot puts it back at the same place with ticks and open state', SL.restoreSavedSnapshot(delCheck.chk, delUndo) && delCheck.chk.saved.findIndex((s) => s.id === delA.id) === delIndex && delCheck.chk.saved.length === 2 && delCheck.chk.cleanOpen === delA.id && delCheck.chk.cleanDone[delA.id].x === true);
check('restoring twice does nothing', SL.restoreSavedSnapshot(delCheck.chk, delUndo) === false && delCheck.chk.saved.length === 2);
check('delete undo keeps the original saved order', Boolean(delB.ok) && delCheck.chk.saved[0].id === delB.id && delCheck.chk.saved[1].id === delA.id);

/* ---------- 21. command palette entries ---------- */

const paletteItems = SL.savedPaletteItems([snapA, snapB]);
check('palette lists every saved list with an open action id', paletteItems.length === 2 && paletteItems[0].id === `saved:${snapA.id}` && paletteItems[0].group === 'Saved list' && paletteItems[0].label.includes(snapA.name) && paletteItems[0].hint.includes('4'), paletteItems[0]);
check('palette items keep the saved id for opening', paletteItems[1].savedId === snapB.id);

/* ---------- 22. save a saved list as a custom template ---------- */

const tpl1 = SL.upsertTemplate([], 'Groceries', snapA.list, mkUid);
check('saved list becomes a custom template', tpl1.length === 1 && tpl1[0].name === 'Groceries' && tpl1[0].list.items.length === 4);
const tpl2 = SL.upsertTemplate(tpl1, 'groceries', snapB.list, mkUid);
check('same-name template is replaced, not doubled', tpl2.length === 1 && tpl2[0].list.items.length === 5 && tpl2[0].name === 'groceries');
const manyTemplates = [];
for (let i = 0; i < 12; i += 1) manyTemplates.push({ id: `tpl${i}`, name: `T${i}`, list: { kind: 'simple', title: `T${i}` } });
check('custom template list caps at 10 and delete removes one', (() => {
  const capped = SL.upsertTemplate(manyTemplates, 'Fresh', { kind: 'simple', title: 'Fresh' }, mkUid);
  const removed = SL.removeTemplate(capped, capped[0].id);
  return capped.length === 10 && capped[0].name === 'Fresh' && removed.length === 9 && !removed.some((t) => t.name === 'Fresh');
})());
check('new checklist from a template gets new ids, zones and unticked items', (() => {
  let seq = 0;
  const idFn = () => `new${++seq}`;
  const made = SL.cloneListForNew(snapA.list, 'From template', idFn);
  const zoneIds = new Set(made.zones.map((z) => z.id));
  const oldItemIds = new Set(snapA.list.items.map((i) => i.id));
  return made.id !== snapA.list.id && made.title === 'From template' && made.items.length === 4 && made.items.every((i) => !i.done && !oldItemIds.has(i.id)) && made.items.some((i) => i.zone) && made.items.every((i) => !i.zone || zoneIds.has(i.zone)) && made.zones.every((z) => !snapA.list.zones.some((old) => old.id === z.id));
})());
check('apply custom template adds a checklist and opens it', (() => {
  let seq = 0;
  const idFn = () => `ap${++seq}`;
  const c = T.blankCheck();
  const res = SL.applyCustomTemplate(c, { id: 'tpl', name: 'Tpl', list: snapA.list }, idFn);
  return res.ok && c.lists.length === 2 && c.lists[0].id === res.list.id && c.active === res.list.id && c.lists[0].title === 'Tpl' && c.lists[0].items.length === 4;
})());

/* ---------- template and meta storage round-trip ---------- */

SL.writeTemplates(tpl1);
check('custom templates survive a storage round-trip', SL.readTemplates().length === 1 && SL.readTemplates()[0].name === 'Groceries');
SL.writeMeta({ s1: { savedAt: 'x', pinned: true, targetDate: '2026-12-24', lock: true } });
check('saved-list side meta survives a storage round-trip', SL.readMeta().s1.pinned === true && SL.readMeta().s1.targetDate === '2026-12-24' && SL.isLocked(SL.readMeta(), 's1'));
check('bad template storage is ignored', (() => {
  ctx.window.localStorage.setItem('overlay_ideas_v1_savedlists_templates', '{"not":"a list"}');
  const out = SL.readTemplates();
  SL.writeTemplates([]);
  return Array.isArray(out) && out.length === 0;
})());

/* ---------- summary ---------- */

const failed = results.filter((r) => !r.ok);
if (failed.length) {
  failed.forEach((r) => console.log('FAIL: ' + r.name + (r.detail === undefined ? '' : ' :: ' + JSON.stringify(r.detail))));
  console.log(`${failed.length} of ${results.length} checks failed (savedlists).`);
  process.exit(1);
}
console.log(`OK: ${results.length} checks passed (savedlists).`);
