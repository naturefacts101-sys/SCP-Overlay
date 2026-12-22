'use strict';

/* 2.23 Brilliant prototype round: study tools checks.
   Run: node tests/round223-tools-test.js */

const fs = require('fs');
const vm = require('vm');
const crypto = require('crypto');

const ctx = { window: {}, crypto, console, Date, Math, JSON, Number, String, Array, Object, Set, Map, RegExp, Error, Promise, parseFloat, parseInt, isNaN };
ctx.window.crypto = crypto;
vm.createContext(ctx);
['app/shared.js', 'app/tools.js', 'app/tools-check.js', 'app/tools-calc-ui.js', 'app/tools-check-ui.js'].forEach((file) => {
  vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, { filename: file });
});
const T = ctx.window.Tools;

const results = [];
const check = (name, cond, detail) => results.push({ name, ok: Boolean(cond), detail: cond ? undefined : detail });

/* ---------- 1. Calc: Ans holds the last answer ---------- */

check('Ans is not a raw value without a stored answer', T.evalExpr('Ans*3') === null && T.evalExpr('ans+1') === null);
check('Ans cannot be used as a variable name', T.parseAssign('ans = 5') === null && T.calcAction(T.blankCalc(), { action: 'add', expr: 'ans = 5' }).ok === false);

const ansCalc = T.blankCalc();
const firstSum = T.calcAction(ansCalc, { action: 'add', expr: '2+2' });
const chainedSum = T.calcAction(ansCalc, { action: 'add', expr: 'Ans*3' });
check('Ans chain in depth mode', firstSum.ok && firstSum.value === 4 && chainedSum.ok && chainedSum.value === 12, [firstSum, chainedSum]);
check('Ans scope reads the newest tape answer', T.varScope(ansCalc).ans === 12, T.varScope(ansCalc));
const ansHtml = T.calcHtml(ansCalc);
check('Calc shows the Ans readout', ansHtml.includes('data-role="ansHint"') && ansHtml.includes('Ans = 12'), ansHtml.slice(0, 300));
check('Calc shows no Ans readout when empty', !T.calcHtml(T.blankCalc()).includes('data-role="ansHint"'));

const simpleAns = T.blankCalc();
simpleAns.mode = 'simple';
T.calcAction(simpleAns, { action: 'add', expr: '10+5' });
const simpleChain = T.calcAction(simpleAns, { action: 'add', expr: 'ans*2' });
check('Ans chain in simple mode', simpleChain.ok && simpleChain.value === 30 && simpleAns.simple.entries.map((e) => e.value).join(',') === '30,15', [simpleChain, simpleAns.simple.entries]);

const pasteAns = T.blankCalc();
const pasteRes = T.calcAction(pasteAns, { action: 'add-lines', lines: [{ expr: '6*7' }, { expr: 'ans+1' }, { expr: 'ans*2' }] });
check('Ans chain inside one pasted block', pasteRes.ok && pasteAns.entries[0].value === 42 && pasteAns.entries[1].value === 43 && pasteAns.entries[2].value === 86, [pasteRes, pasteAns.entries.map((e) => e.value)]);

const editAns = T.blankCalc();
T.calcAction(editAns, { action: 'add', expr: '2+2' });
T.calcAction(editAns, { action: 'add', expr: 'ans*3' });
const editTop = T.calcAction(editAns, { action: 'edit', id: editAns.entries[0].id, expr: 'ans*4' });
check('Editing the top line uses the answer before it', editTop.ok && editTop.value === 16, editTop);
T.calcAction(editAns, { action: 'clear' });
check('Ans clears with the tape', T.evalExpr('ans+1', T.varScope(editAns)) === null && T.varScope(editAns).ans === undefined);

const userAns = T.blankCalc();
T.calcAction(userAns, { action: 'add', expr: 'a=5' });
T.calcAction(userAns, { action: 'add', expr: 'a*2' });
check('User variables still work beside Ans', T.varScope(userAns).a === 5 && T.varScope(userAns).ans === 10, T.varScope(userAns));

/* ---------- 2. Checklist: roll over unfinished items ---------- */

let chk = T.blankCheck();
T.checkAction(chk, { action: 'patch', fields: { title: 'Weekly', header: 'Home', note: 'Chores' } });
T.checkAction(chk, { action: 'add-zone', title: 'Inside', color: 'blue' });
const inside = chk.lists[0].zones[0];
['Mop', 'Dust', 'Trash', 'Windows'].forEach((text) => T.checkAction(chk, { action: 'add-item', text }));
chk.lists[0].items[1].zone = inside.id;
chk.lists[0].items[1].due = '2026-12-24';
const weekly = T.activeList(chk);
T.checkAction(chk, { action: 'toggle-item', id: weekly.items[0].id });
T.checkAction(chk, { action: 'toggle-item', id: weekly.items[2].id });
const roll = T.checkAction(chk, { action: 'rollover' });
const rolled = T.activeList(chk);
check('Roll over creates "Weekly · next"', roll.ok && roll.name === 'Weekly · next' && rolled.id === roll.id && chk.lists[0].id === rolled.id, roll);
check('Roll over copies only unfinished items, unticked', rolled.items.map((i) => i.text).join(',') === 'Dust,Windows' && rolled.items.every((i) => !i.done), rolled.items);
check('Old list keeps all 4 items and its ticks', weekly.items.length === 4 && weekly.items.filter((i) => i.done).length === 2, weekly.items);
check('Roll over gives new ids and keeps zones', rolled.items.every((item) => !weekly.items.some((old) => old.id === item.id)) && rolled.zones.length === 1 && rolled.zones[0].title === 'Inside' && rolled.items[0].zone === rolled.zones[0].id && rolled.items[0].due === '2026-12-24' && rolled.header === 'Home', [rolled.zones, rolled.items]);
check('Roll over names do not repeat', (() => {
  const second = T.checkAction(chk, { action: 'rollover', listId: weekly.id });
  return second.ok && second.name === 'Weekly · next 2';
})(), chk.lists.map((l) => l.title));
check('Roll over skips a list where every item is done', (() => {
  const done = T.blankCheck();
  T.checkAction(done, { action: 'add-item', text: 'Only' });
  T.checkAction(done, { action: 'toggle-item', id: done.lists[0].items[0].id });
  const res = T.checkAction(done, { action: 'rollover' });
  return res.ok === false && res.error === 'Every item is done.' && done.lists.length === 1;
})());
check('Roll over refuses a tree list', (() => {
  const tree = T.blankCheck();
  T.checkAction(tree, { action: 'new-tree' });
  const res = T.checkAction(tree, { action: 'rollover' });
  return res.ok === false && tree.lists.length === 2 && /not trees/.test(res.error);
})());

const rollHtml = T.checklistHtml((() => {
  const fresh = T.blankCheck();
  T.checkAction(fresh, { action: 'add-item', text: 'One' });
  return fresh;
})());
check('Checklist UI shows the roll over button', rollHtml.includes('data-act="rollover"') && rollHtml.includes('Roll over unfinished'));
check('Roll over button is disabled when all items are done', (() => {
  const done = T.blankCheck();
  T.checkAction(done, { action: 'add-item', text: 'Only' });
  T.checkAction(done, { action: 'toggle-item', id: done.lists[0].items[0].id });
  return /data-act="rollover" disabled/.test(T.checklistHtml(done));
})());
check('Tree lists hide the roll over button', (() => {
  const tree = T.blankCheck();
  T.checkAction(tree, { action: 'new-tree' });
  return !T.checklistHtml(tree).includes('data-act="rollover"');
})());

/* ---------- 3. Saved lists: tick tree nodes and raw materials ---------- */

const treeChk = T.blankCheck();
T.checkAction(treeChk, { action: 'new-tree' });
const sword = T.checkAction(treeChk, { action: 'add-node', name: 'Sword', qty: 1 });
T.checkAction(treeChk, { action: 'add-node', name: 'Iron', qty: 3, parentId: sword.id });
const treeList = T.activeList(treeChk);
const ironNode = treeList.nodes[0].kids[0];
T.checkAction(treeChk, { action: 'save-clean' });
const treeSnap = treeChk.saved[0];
T.checkAction(treeChk, { action: 'clean-close' });

const overview = T.savedCheckHtml(treeChk);
check('Saved tree row shows real tick progress', overview.includes('0/3'), overview.slice(0, 500));
T.checkAction(treeChk, { action: 'clean-open', id: treeSnap.id });
const treeOpen = T.savedCheckHtml(treeChk);
check('Saved tree clean view renders node and raw ticks', (treeOpen.match(/data-act="toggle-clean"/g) || []).length === 3 && treeOpen.includes(`data-id="${sword.id}"`) && treeOpen.includes('data-raw="Iron"') && treeOpen.includes('aria-label="Mark Sword done"') && treeOpen.includes('aria-label="Mark Iron done"'), treeOpen.slice(-1200));
check('Saved tree clean view has no restock button', !treeOpen.includes('data-act="restock"'));
check('Saved tree clean view has a status line', treeOpen.includes('data-role="savedStatus"'));

const nodeTick = T.checkAction(treeChk, { action: 'toggle-clean', savedId: treeSnap.id, itemId: sword.id });
check('clean toggle ticks a tree node', nodeTick.ok && nodeTick.done === true && treeChk.cleanDone[treeSnap.id][sword.id] === true, nodeTick);
check('Saved tree progress counts nodes and raw materials', T.savedCheckHtml(treeChk).includes('1/3 done') && !T.savedCheckHtml(treeChk).includes('0/3 done'), T.savedCheckHtml(treeChk).slice(-1500));
const rawTick = T.checkAction(treeChk, { action: 'toggle-clean', savedId: treeSnap.id, raw: 'Iron' });
check('clean toggle ticks a raw material', rawTick.ok && rawTick.done === true && treeChk.cleanDone[treeSnap.id]['raw:Iron'] === true, rawTick);
check('Tree raw tick and child tick are separate', treeChk.cleanDone[treeSnap.id][ironNode.id] === undefined && T.savedCheckHtml(treeChk).includes('2/3 done'));
check('Saved tree HTML marks ticked rows', /chk-read-node done/.test(T.savedCheckHtml(treeChk)) && /class="done">Iron</.test(T.savedCheckHtml(treeChk)), T.savedCheckHtml(treeChk).slice(-1500));
const untick = T.checkAction(treeChk, { action: 'toggle-clean', savedId: treeSnap.id, itemId: sword.id });
check('clean toggle unticks a node', untick.ok && untick.done === false && treeChk.cleanDone[treeSnap.id][sword.id] === false, untick);
check('clean toggle refuses unknown tree keys', T.checkAction(treeChk, { action: 'toggle-clean', savedId: treeSnap.id, itemId: 'nope' }).ok === false && T.checkAction(treeChk, { action: 'toggle-clean', savedId: treeSnap.id, raw: 'Gold' }).ok === false);
check('Tree clean ticks survive normalizeCheck', (() => {
  const again = T.normalizeCheck(JSON.parse(JSON.stringify(treeChk)));
  return again.cleanDone[treeSnap.id][sword.id] === false && again.cleanDone[treeSnap.id]['raw:Iron'] === true;
})());
const resetTree = T.checkAction(treeChk, { action: 'clean-reset', savedId: treeSnap.id });
check('clean-reset clears tree ticks and raw ticks', resetTree.ok && treeChk.cleanDone[treeSnap.id][sword.id] === false && treeChk.cleanDone[treeSnap.id][ironNode.id] === false && treeChk.cleanDone[treeSnap.id]['raw:Iron'] === false && T.savedCheckHtml(treeChk).includes('0/3 done'), treeChk.cleanDone[treeSnap.id]);

/* Saved flat lists keep their old tick rules. */
const flatChk = T.blankCheck();
T.checkAction(flatChk, { action: 'add-item', text: 'Milk' });
T.checkAction(flatChk, { action: 'save-clean' });
const flatSnap = flatChk.saved[0];
T.checkAction(flatChk, { action: 'clean-open', id: flatSnap.id });
check('Flat saved list ticks still work', T.checkAction(flatChk, { action: 'toggle-clean', savedId: flatSnap.id, itemId: flatSnap.list.items[0].id }).done === true && T.savedCheckHtml(flatChk).includes('1/1 done'));

/* ---------- 4. Saved lists: restock unchecked items ---------- */

const shop = T.blankCheck();
T.checkAction(shop, { action: 'patch', fields: { title: 'Shopping', header: 'Weekend', note: 'Store list' } });
T.checkAction(shop, { action: 'add-item', text: 'Milk', due: '2026-12-24' });
T.checkAction(shop, { action: 'add-item', text: 'Eggs' });
T.checkAction(shop, { action: 'save-clean' });
const shopSnap = shop.saved[0];
T.checkAction(shop, { action: 'toggle-clean', savedId: shopSnap.id, itemId: shopSnap.list.items[0].id });

const target = T.blankCheck();
T.checkAction(target, { action: 'patch', fields: { title: 'Target list' } });
T.checkAction(target, { action: 'add-item', text: 'Bread' });
target.saved = shop.saved;
target.cleanDone = shop.cleanDone;
const restock = T.checkAction(target, { action: 'restock', savedId: shopSnap.id });
check('Restock adds unticked items and skips ticked ones', restock.ok && restock.added === 1 && restock.skipped === 1 && target.lists[0].items.map((i) => i.text).join(',') === 'Bread,Eggs' && restock.listTitle === 'Target list', [restock, target.lists[0].items]);
check('Restock makes new item ids and drops saved zone/due', (() => {
  const addedItem = target.lists[0].items[1];
  return !shopSnap.list.items.some((i) => i.id === addedItem.id) && addedItem.done === false && addedItem.zone === '' && addedItem.due === '';
})());
check('Restock skips duplicates by trimmed text', (() => {
  const dup = T.blankCheck();
  T.checkAction(dup, { action: 'add-item', text: '  eggs ' });
  dup.saved = shop.saved;
  dup.cleanDone = shop.cleanDone;
  const res = T.checkAction(dup, { action: 'restock', savedId: shopSnap.id });
  return res.ok === false && res.added === 0 && res.skipped === 2 && dup.lists[0].items.length === 1 && res.error === 'Nothing new to add.';
})());
check('Restock skips items ticked in the saved view', (() => {
  const both = T.blankCheck();
  both.saved = shop.saved;
  both.cleanDone = { [shopSnap.id]: { [shopSnap.list.items[0].id]: true, [shopSnap.list.items[1].id]: true } };
  const res = T.checkAction(both, { action: 'restock', savedId: shopSnap.id });
  return res.ok === false && res.added === 0 && res.skipped === 2;
})());
check('Restock refuses a tree target and missing saved list', (() => {
  const treeTarget = T.blankCheck();
  T.checkAction(treeTarget, { action: 'new-tree' });
  treeTarget.saved = shop.saved;
  const a = T.checkAction(treeTarget, { action: 'restock', savedId: shopSnap.id });
  const b = T.checkAction(target, { action: 'restock', savedId: 'gone' });
  return a.ok === false && b.ok === false && /checklist/.test(a.error) && /gone/.test(b.error);
})());

const shopView = T.savedCheckHtml((() => {
  shop.cleanOpen = shopSnap.id;
  return shop;
})());
check('Saved list view offers restock for flat lists', shopView.includes('data-act="restock"') && shopView.includes('Add unchecked to checklist') && shopView.includes('data-role="savedStatus"'), shopView.slice(-900));

const failed = results.filter((r) => !r.ok);
console.log('ROUND 2.23 TOOLS TESTS: ' + (results.length - failed.length) + '/' + results.length + ' passed');
failed.forEach((r) => console.log('FAIL: ' + r.name + (r.detail === undefined ? '' : ' :: ' + JSON.stringify(r.detail))));
process.exit(failed.length ? 1 : 0);
