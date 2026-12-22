'use strict';

/* Node test for shared.js and the tools files. Run: node tests/tools-test.js */

const fs = require('fs');
const vm = require('vm');
const crypto = require('crypto');

const ctx = { window: {}, crypto, console, Date, Math, JSON, Number, String, Array, Object, Set, Map, RegExp, Error, Promise, parseFloat, parseInt, isNaN };
ctx.window.crypto = crypto;
vm.createContext(ctx);
['app/shared.js', 'app/tools.js', 'app/tools-check.js', 'app/tools-calc-ui.js', 'app/tools-check-ui.js'].forEach((file) => {
  vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, { filename: file });
});
const S = ctx.window.OverlayShared;
const T = ctx.window.Tools;
const results = [];
const check = (name, got, want) => results.push({ name, ok: JSON.stringify(got) === JSON.stringify(want), got, want });
const ok = (name, cond, detail) => results.push({ name, ok: Boolean(cond), got: cond ? undefined : detail, want: true });

/* ---------- Shared normalizers ---------- */
check('safeId rejects proto keys', [S.safeId('__proto__') === '__proto__', S.safeId('constructor') === 'constructor', S.safeId('ok_id-1') === 'ok_id-1'], [false, false, true]);
check('timer clamp', S.normalizeTimer({ duration: 1, endsAt: Date.now() + 1e12, running: true }).duration, 1000);
ok('timer endsAt clamped to now+duration', S.normalizeTimer({ duration: 5000, endsAt: Date.now() + 1e9, running: true }).endsAt <= Date.now() + 5000);
check('alarm rejects bad time', [S.normalizeAlarm({ time: '25:00' }), S.normalizeAlarm({ time: '08:00' }).time], [null, '08:00']);
check('reminder text required', S.normalizeReminder({ text: 5 }), null);
check('snooze requires iso at', S.normalizeSnooze({ at: 'nope', title: 'x' }), null);
check('snooze list capped', S.normalizeSnooze({ at: new Date().toISOString(), title: 'x'.repeat(500) }).title.length, 120);
check('stopwatch bad data', S.normalizeStopwatch({ elapsed: -5, running: true, startedAt: null, laps: [{ total: 'x' }, { total: 50 }], sessions: [{ total: 10, endedAt: 'bad' }] }).running, false);
check('focus profile legacy restoreHover', S.normalizeFocusProfile({ action: 'dim', restoreHover: false }).dimRestore, false);
check('focus profile clamps', S.normalizeFocusProfile({ action: 'hack', delayMs: 99999999, dimTo: 9 }).delayMs, 3600000);
ok('bar normalize drops proto detached', (() => {
  const bar = S.normalizeBar({ enabled: 1, modules: ['timer', 'timer', 'ghost'], detached: JSON.parse('{"__proto__":{"x":1},"timer":{"opacity":2}}'), open: 'timer' }, ['timer', 'alarm']);
  return Object.keys(bar.detached).join(',') === 'timer' && bar.detached.timer.opacity === 1 && bar.modules.length === 0 && bar.open === null;
})());
check('alert payload caps', (() => {
  const a = S.normalizeAlertPayload({ title: 't'.repeat(999), note: 'n'.repeat(9999), tag: 'g'.repeat(999), snoozeMinutes: 9999, urgency: 'evil', palette: { accent: '#fff', bad: 'url(x)' } });
  return [a.title.length, a.note.length, a.tag.length, a.snoozeMinutes, a.urgency, Object.keys(a.palette).join(',')];
})(), [120, 1200, 60, 120, 'mild', 'accent']);
check('backup count clamp', [S.normalizeBackupCount(0), S.normalizeBackupCount(3.6), S.normalizeBackupCount(999), S.normalizeBackupCount('x')], [1, 4, 20, 5]);
check('mergeKnown skips proto', (() => {
  const target = {};
  S.mergeKnown(target, JSON.parse('{"__proto__":{"polluted":1},"a":1}'));
  return [target.a, ({}).polluted, Object.getPrototypeOf(target) === Object.prototype];
})(), [1, undefined, true]);

/* ---------- Calculator ---------- */
check('sum args comma kept', T.evalExpr('sum(1,100,n)'), 5050);
check('max(1,100)', T.evalExpr('max(1,100)'), 100);
check('avg(1,200,3)', T.evalExpr('avg(1,200,3)'), 68);
check('thousands 1,000+5', T.evalExpr('1,000+5'), 1005);
check('thousands 1,000,000', T.evalExpr('1,000,000'), 1000000);
check('sum missing var', T.evalExpr('sum(x,3,n)'), null);
check('mod fn', T.evalExpr('mod(10,3)'), 1);
check('mod op', T.evalExpr('10 mod 3'), 1);
check('mod2+1 reserved', T.evalExpr('mod2+1', { mod2: 4 }), null);
check('pi(2) implicit', Math.round(T.evalExpr('pi(2)') * 1000) / 1000, 6.283);
check('a(2) implicit', T.evalExpr('a(2)', { a: 5 }), 10);
check('2(3)(4)', T.evalExpr('2(3)(4)'), 24);
check('200+10%', T.evalExpr('200+10%'), 220);
check('fact 5', T.evalExpr('5!'), 120);
check('__proto__ rejected in expr', T.evalExpr('__proto__ = 9'), null);
check('constructor rejected in expr', T.evalExpr('constructor + 1'), null);

let calc = T.normalizeCalc({ vars: [{ name: 'A', expr: '1', value: 1 }, { name: 'a', expr: '2', value: 2 }, { name: 'sin', expr: '3', value: 3 }, { name: 'mod1', expr: '4', value: 4 }, { name: 'pi', expr: '5', value: 5 }] });
check('vars dedupe+reserved', calc.vars.map((v) => v.name), ['a']);
check('parseAssign reserved mod1', T.parseAssign('mod1 = 4'), null);
check('parseAssign ok', T.parseAssign('x = 4'), { name: 'x', expr: '4' });

calc = T.blankCalc();
T.calcAction(calc, { action: 'add', expr: 'a=12' });
T.calcAction(calc, { action: 'add', expr: 'b=a*2' });
check('a,b vals', T.varScope(calc), { a: 12, b: 24 });
T.calcAction(calc, { action: 'patch-var', name: 'a', next: 'x', expr: '20' });
check('rename rewrites b', calc.vars.find((v) => v.name === 'b').expr, 'x*2');
check('rename scope', T.varScope(calc), { x: 20, b: 40 });
T.calcAction(calc, { action: 'delvar', name: 'x' });
check('delvar scope drops b', T.varScope(calc), {});
check('delvar b cached value gone', 'value' in calc.vars.find((v) => v.name === 'b'), false);

calc = T.blankCalc();
calc.mode = 'simple';
const simpleVar = T.calcAction(calc, { action: 'add', expr: 'a=12' });
check('simple rejects assign', simpleVar.ok, false);
check('simple no hidden var', calc.vars.length, 0);
const simpleOk = T.calcAction(calc, { action: 'add', expr: '2+3' });
check('simple add ok', [simpleOk.ok, calc.simple.entries.length, calc.entries.length], [true, 1, 0]);

calc = T.blankCalc();
const addLines = T.calcAction(calc, { action: 'add-lines', lines: [{ expr: 'c=5' }, { expr: 'c*2' }, { expr: '7+7' }], label: 'Pipes' });
check('add-lines reading order', calc.entries.map((e) => `${e.expr}=${e.value}`), ['c*2=10', '7+7=14']);
check('add-lines ok with var', [addLines.ok, addLines.vars, addLines.added, T.varScope(calc).c], [true, 1, 2, 5]);
const addBad = T.calcAction(calc, { action: 'add-lines', lines: [{ expr: 'nope+1' }, { expr: '1+1' }], label: 'Pipes' });
check('add-lines bad skipped', [calc.entries.length, addBad.ok, addBad.added, addBad.bad], [3, true, 1, 1]);

/* ---------- Checklist ---------- */
let chk = T.blankCheck();
T.checkAction(chk, { action: 'add-item', text: 'done item' });
T.checkAction(chk, { action: 'toggle-item', id: chk.lists[0].items[0].id });
T.checkAction(chk, { action: 'save-clean' });
const savedId = chk.saved[0].id;
check('clean fallback done', chk.cleanDone[savedId], undefined);
T.checkAction(chk, { action: 'toggle-clean', savedId, itemId: chk.saved[0].list.items[0].id });
check('toggle-clean makes false', chk.cleanDone[savedId][chk.saved[0].list.items[0].id], false);
T.checkAction(chk, { action: 'toggle-clean', savedId, itemId: chk.saved[0].list.items[0].id });
T.checkAction(chk, { action: 'clean-reset', savedId });
check('clean-reset false on done item', chk.cleanDone[savedId][chk.saved[0].list.items[0].id], false);
const reNorm = T.normalizeCheck(JSON.parse(JSON.stringify(chk)));
check('clean-reset survives reload', reNorm.cleanDone[savedId][chk.saved[0].list.items[0].id], false);

for (let i = 0; i < 39; i += 1) T.checkAction(chk, { action: 'new-simple' });
const capCopy = T.checkAction(chk, { action: 'load-copy', id: savedId });
check('load-copy capped at 40', [capCopy.ok, chk.lists.length], [false, 40]);

chk = T.blankCheck();
let parent = null;
let depthResult = null;
for (let d = 0; d <= 9; d += 1) {
  depthResult = T.checkAction(chk, { action: 'add-node', name: 'n' + d, qty: 1, parentId: parent });
  if (!depthResult.ok) break;
  const findLast = (nodes) => {
    let n = nodes[nodes.length - 1];
    while (n.kids && n.kids.length) n = n.kids[n.kids.length - 1];
    return n.id;
  };
  parent = findLast(chk.lists[0].nodes);
}
check('tree depth limit', depthResult.ok === false, true);
check('tree depth message', JSON.stringify(depthResult.error), JSON.stringify('That branch is too deep.'));

const rawChk = T.normalizeCheck({ lists: [{ kind: 'tree', nodes: [{ id: 'a', name: 'Wood', qty: 2, kids: [{ id: 'b', name: 'Plank', qty: 1 }] }], rawDone: { Wood: true, Plank: false, Nope: true, Bad: 'yes' } }] });
check('rawDone keeps leaf materials only', rawChk.lists[0].rawDone, { Plank: false });

/* Exports for the UI and module windows must exist after the split. */
const api = ['evalExpr', 'fmtNum', 'stackParts', 'sheetText', 'copyText', 'enchantCombine', 'enchantNeeded', 'enchantFromCount', 'enchantLadder', 'ENCHANT_MAX', 'parseAssign', 'varScope', 'calcTotals', 'buildPlan', 'planToList', 'rawMaterials', 'blankCalc', 'normalizeCalc', 'calcAction', 'blankCheck', 'normalizeCheck', 'checkAction', 'activeList', 'calcHtml', 'checklistHtml', 'renderCalc', 'renderChecklist', 'renderSavedCheck', 'savedCheckHtml'];
check('Tools API complete', api.filter((name) => T[name] === undefined), []);

/* ---------- 2.9.0 shared rules ---------- */
check('normalizeTimerPreset clamps minutes', S.normalizeTimerPreset({ name: '  Deep  ', minutes: 9999 }), { name: 'Deep', minutes: 1439 });
check('normalizeTimerPreset default name', S.normalizeTimerPreset({ minutes: 0 }), { name: '1 MIN', minutes: 1 });
check('normalizeTimerPreset rejects junk', S.normalizeTimerPreset('x'), null);
check(
  'normalizeNote cleans text and length',
  (() => {
    const n = S.normalizeNote({ id: '__proto__', text: '  hi\r\nthere  ', pinned: 1, createdAt: 'bad' });
    return [n.text, n.pinned, /^[A-Za-z0-9_-]+$/.test(n.id) && n.id !== '__proto__', n.createdAt === n.updatedAt];
  })(),
  ['hi\nthere', true, true, true]
);
check('normalizeNote drops empty', S.normalizeNote({ text: '   ' }), null);
check('normalizeQuiet validates times', S.normalizeQuiet({ enabled: 1, start: '99:99', end: '07:00' }), { enabled: true, start: '22:00', end: '07:00', muteSounds: true });
check('normalizeQuick clamps', S.normalizeQuick({ hotkey: '', minutes: 999 }), { hotkey: 'Control+Alt+T', minutes: 180 });
check('normalizeQuick rejects bad hotkey', S.normalizeQuick({ hotkey: '<img src=x>', minutes: 5 }).hotkey, 'Control+Alt+T');
check('safeHotkey keeps real keys', S.safeHotkey('CommandOrControl+Shift+K', 'X'), 'CommandOrControl+Shift+K');
check(
  'normalizeTimer repeats clamp',
  (() => {
    const t = S.normalizeTimer({ duration: 1000, repeats: 999, repeatIndex: 50 });
    return [t.repeats, t.repeatIndex];
  })(),
  [20, 20]
);
check('normalizeAlarm days filter', S.normalizeAlarm({ time: '08:00', days: [6, 1, 1, 9, 'x'] }).days, [1, 6]);

/* ---------- 2.10.0 tools ---------- */
const editCalc = T.blankCalc();
T.calcAction(editCalc, { action: 'add', expr: '2+2' });
const editId = editCalc.entries[0].id;
check('calc line edit value', T.calcAction(editCalc, { action: 'edit', id: editId, expr: '3*3' }).value, 9);
check('calc line edit stored', [editCalc.entries[0].expr, editCalc.entries[0].value], ['3*3', 9]);
check('calc line edit bad expr', T.calcAction(editCalc, { action: 'edit', id: editId, expr: '3+' }).ok, false);
check('calc line edit keeps old on error', editCalc.entries[0].value, 9);
editCalc.mode = 'simple';
T.calcAction(editCalc, { action: 'add', expr: '5+5' });
const simpleLine = editCalc.simple.entries[0];
check('calc simple edit', [T.calcAction(editCalc, { action: 'edit', id: simpleLine.id, expr: '10-1' }).value, simpleLine.value], [9, 9]);

let chk2 = T.blankCheck();
T.checkAction(chk2, { action: 'patch', fields: { title: 'Camp' } });
T.checkAction(chk2, { action: 'add-item', text: 'Tent' });
const dupRes = T.checkAction(chk2, { action: 'duplicate' });
const dupCopy = chk2.lists.find((l) => l.id === dupRes.id);
check('duplicate adds a list', [chk2.lists.length, chk2.active === dupRes.id, dupCopy.title], [2, true, 'Camp copy']);
check('duplicate has own item ids', [dupCopy.items[0].text, dupCopy.items[0].id !== chk2.lists[1].items[0].id], ['Tent', true]);

const tplRes = T.checkAction(chk2, { action: 'template', name: 'groceries' });
const tplList = chk2.lists.find((l) => l.id === tplRes.id);
check('template makes a list', [tplList.title, tplList.items.length, tplList.zones.length], ['Groceries', 4, 0]);
const cleanRes = T.checkAction(chk2, { action: 'template', name: 'cleaning' });
const cleanList = chk2.lists.find((l) => l.id === cleanRes.id);
check('cleaning template uses zones', [cleanList.zones.length, cleanList.items.length, cleanList.items.every((i) => cleanList.zones.some((z) => z.id === i.zone))], [2, 4, true]);
check('template rejects unknown', T.checkAction(chk2, { action: 'template', name: 'nope' }).ok, false);
check('template rejects proto key', T.checkAction(chk2, { action: 'template', name: '__proto__' }).ok, false);
check('template rejects constructor key', T.checkAction(chk2, { action: 'template', name: 'constructor' }).ok, false);

let treeChk = T.blankCheck();
T.checkAction(treeChk, { action: 'new-tree' });
const treeList = treeChk.lists[0];
const nodeRes = T.checkAction(treeChk, { action: 'add-node', name: 'Wood', qty: 2, parentId: null });
const treeDupRes = T.checkAction(treeChk, { action: 'duplicate' });
const treeDup = treeChk.lists.find((l) => l.id === treeDupRes.id);
check('tree duplicate copies nodes', [treeDup.kind, treeDup.nodes.length, treeDup.nodes[0].name, treeDup.nodes[0].id !== nodeRes.id], ['tree', 1, 'Wood', true]);
check('templates exported', Object.keys(T.CHECK_TEMPLATES).sort().join(','), 'cleaning,groceries,packing,todo');

/* ---------- 2.11.0 shared rules ---------- */
check('normalizeStats clamps counters', S.normalizeStats({ timersDone: -5, alarmsFired: '7', remindersDone: 2.9, notesAdded: 'x' }), { timersDone: 0, alarmsFired: 7, remindersDone: 2, notesAdded: 0, focusGoalDaily: 2, focusGoalWeekly: 10, snapshots: [] });
check('normalizeStats handles junk', S.normalizeStats(null), { timersDone: 0, alarmsFired: 0, remindersDone: 0, notesAdded: 0, focusGoalDaily: 2, focusGoalWeekly: 10, snapshots: [] });

/* ---------- 2.21.0 spoken math ---------- */
check('number words: half of fifty', T.evalExpr('Half of fifty'), 25);
check('number words: quarter of 80', T.evalExpr('quarter of 80'), 20);
check('number words: fractions', [T.evalExpr('a third of 90'), T.evalExpr('three quarters of 80'), T.evalExpr('two thirds of 90')], [30, 60, 60]);
check(
  'number words: tens, units, scales and decimals',
  [T.evalExpr('twenty-five'), T.evalExpr('one hundred and five'), T.evalExpr('two thousand and twenty six'), T.evalExpr('a hundred'), T.evalExpr('three point five'), T.evalExpr('zero point two five')],
  [25, 105, 2026, 100, 3.5, 0.25]
);
check(
  'number words: word operators',
  [T.evalExpr('fifty plus fifty'), T.evalExpr('50 minus 10'), T.evalExpr('5 times 3'), T.evalExpr('50 multiplied by 2'), T.evalExpr('50 divided by 2'), T.evalExpr('50 over 2')],
  [100, 40, 15, 100, 25, 25]
);
check('number words: percent phrases', [T.evalExpr('fifteen percent of 200'), T.evalExpr('20% off of 80'), T.evalExpr('fifty percent of 200')], [30, 64, 100]);
check(
  'number words: double, roots and powers',
  [T.evalExpr('double twelve'), T.evalExpr('triple of 7'), T.evalExpr('quadruple 5'), T.evalExpr('square root of nine plus seven'), T.evalExpr('cube root of 27'), T.evalExpr('five squared'), T.evalExpr('two to the power of five')],
  [24, 21, 20, 4, 3, 25, 32]
);
check('number words: question forms', [T.evalExpr('What is half of fifty?'), T.evalExpr('calculate 5 plus 5'), T.evalExpr('how much is fifteen percent of 200')], [25, 10, 30]);
check(
  'number words: phrases after an operator',
  [T.evalExpr('10 + half of 50'), T.evalExpr('10 + 15% of 200'), T.evalExpr('10 plus half of fifty'), T.evalExpr('2 times half of 50'), T.evalExpr('half of 50 + 10')],
  [35, 40, 35, 50, 30]
);
check('number words: variables and equations', [T.evalExpr('half of x', { x: 4 }), T.evalExpr('x + half of x = 9'), T.evalExpr('two times x', { x: 4 })], [2, 6, 8]);
check('number words: reserved variable names', [T.parseAssign('half = 5'), T.parseAssign('ten = 2'), T.parseAssign('one = 3'), T.parseAssign('a = 3')], [null, null, null, { name: 'a', expr: '3' }]);
check('number words: plain text stays invalid', [T.evalExpr('hello'), T.evalExpr('someone + 1'), T.evalExpr('clock'), T.evalExpr('10 + behalf of 50')], [null, null, null, null]);

/* ---------- 2.22.0 fixes, timer helpers and UI text ---------- */
const planCalc = T.blankCalc();
T.calcAction(planCalc, { action: 'add', expr: 'a = 12' });
T.calcAction(planCalc, { action: 'add', expr: 'b = 30' });
T.calcAction(planCalc, { action: 'toggle-cost', name: 'a' });
T.calcAction(planCalc, { action: 'toggle-cost', name: 'b' });
T.calcAction(planCalc, { action: 'build-count', count: 3 });
const planState = T.blankCheck();
const planMade = T.planToList(planState, T.buildPlan(planCalc));
const planList = T.activeList(planState);
check('planToList sends to a checklist', [planMade.ok, planList.title, planList.items.map((i) => i.text)], [true, 'Build × 3', ['a × 36', 'b × 90']]);
check('planToList explains empty plan', T.planToList(planState, { count: 1, rows: [] }), { ok: false, error: 'Pick at least one cost first.' });

const copyChk = T.blankCheck();
T.checkAction(copyChk, { action: 'patch', fields: { title: 'Weekend errands' } });
const sc1 = T.checkAction(copyChk, { action: 'save-copy' });
const sc2 = T.checkAction(copyChk, { action: 'save-copy' });
const sc3 = T.checkAction(copyChk, { action: 'save-clean' });
const sc4 = T.checkAction(copyChk, { action: 'save-clean' });
check('saved copies get distinct names', [sc1.name, sc2.name, sc3.name, sc4.name], ['Weekend errands copy', 'Weekend errands copy 2', 'Weekend errands', 'Weekend errands copy 3']);
check('savedCopyName clamps long names', T.savedCopyName('x'.repeat(80), [{ name: `${'x'.repeat(52)} copy` }], true).length <= 60, true);

const emptyCalcHtml = T.calcHtml(T.blankCalc());
check('calc empty output is 0', /data-role="out">0</.test(emptyCalcHtml), true);
check('calc has no sample placeholder', emptyCalcHtml.includes('1+1+5'), false);
check('calc copy disabled when empty', /data-act="copy-result" disabled/.test(emptyCalcHtml), true);
const varCalc = T.blankCalc();
T.calcAction(varCalc, { action: 'add', expr: 'a = 12' });
const varHtml = T.calcHtml(varCalc);
check('calc variable CSV button', varHtml.includes('data-act="copy-vars"'), true);
T.calcAction(varCalc, { action: 'add', expr: 'a*2' });
T.calcAction(varCalc, { action: 'save', name: 'Enchant plan' });
const sheetHtml = T.calcHtml(varCalc);
check('calc saved sheet search input', sheetHtml.includes('data-role="sheetFilter"') && sheetHtml.includes('data-sheet="Enchant plan"'), true);

const treeHtmlChk = T.blankCheck();
T.checkAction(treeHtmlChk, { action: 'new-tree' });
const plankRes = T.checkAction(treeHtmlChk, { action: 'add-node', name: 'Plank', qty: 1, parentId: null });
T.checkAction(treeHtmlChk, { action: 'add-node', name: 'Wood', qty: 2, parentId: plankRes.id });
const treeHtml = T.checklistHtml(treeHtmlChk);
check('tree header shows raw totals', treeHtml.includes('chk-raw-totals') && treeHtml.includes('Wood ×2'), true);

const failed = results.filter((r) => !r.ok);
console.log('TOOLS TESTS: ' + (results.length - failed.length) + '/' + results.length + ' passed');
failed.forEach((r) => console.log('FAIL: ' + r.name + ' got ' + JSON.stringify(r.got) + ' want ' + JSON.stringify(r.want)));
process.exit(failed.length ? 1 : 0);
