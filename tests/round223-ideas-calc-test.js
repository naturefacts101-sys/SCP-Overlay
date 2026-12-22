'use strict';

/* Overlay 2.23 Good/Great ideas: Calc (30 ideas).
   Run: node tests/round223-ideas-calc-test.js */

const fs = require('fs');
const crypto = require('crypto');
const vm = require('vm');

const ctx = {
  window: {}, crypto, console, Date, Math, JSON, Number, String, Array, Object, Set, Map, RegExp, Error, Promise,
  parseFloat, parseInt, isNaN, setTimeout, clearTimeout,
};
ctx.window.crypto = crypto;
vm.createContext(ctx);
['app/shared.js', 'app/tools.js', 'app/tools-check.js', 'app/tools-calc-ui.js', 'app/ideas-kit.js', 'app/ideas-calc.js'].forEach((file) => {
  vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, { filename: file });
});
const T = ctx.window.Tools;
const C = ctx.window.ToolsCore;
const IC = ctx.window.OverlayIdeasCalc;

const results = [];
const check = (name, cond, detail) => results.push({ name, ok: Boolean(cond), detail: cond ? undefined : detail });
const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), { got, want });
const close = (got, want, eps = 1e-6) => Math.abs(Number(got) - Number(want)) <= eps;

/* ---------- Sheet fixture: three lines, two notes ---------- */

const sheet = T.blankCalc();
T.calcAction(sheet, { action: 'add', expr: 'wood = 2' });
T.calcAction(sheet, { action: 'add', expr: 'wood*2', label: 'Pipes' });
T.calcAction(sheet, { action: 'add', expr: '6*4', label: 'Pipes' });
T.calcAction(sheet, { action: 'add', expr: '9/3', label: 'Rope' });

/* 1. Search lines on the current sheet */
eq('line search matches the note', T.filterEntries(sheet.entries, 'pipes').map((e) => e.expr), ['6*4', 'wood*2']);
eq('line search matches the expression', T.filterEntries(sheet.entries, 'wood').map((e) => e.expr), ['wood*2']);
eq('line search finds nothing for zzz', T.filterEntries(sheet.entries, 'zzz').length, 0);
check('line search ignores case and finds values', T.lineMatches({ expr: '1+1', value: 2, label: '' }, '2') && T.filterEntries(sheet.entries, '').length === 3);

/* 2. Copy the sheet as CSV (expr, value, note) */
eq('sheet CSV has the header and rows in added order', T.sheetCsv(sheet).split('\n'), [
  'expr,value,note',
  'wood*2,4,Pipes',
  '6*4,24,Pipes',
  '9/3,3,Rope',
]);
{
  const quoted = T.blankCalc();
  T.calcAction(quoted, { action: 'add', expr: '2+2', label: 'A, "B"' });
  check('sheet CSV quotes commas and quotes', T.sheetCsv(quoted).split('\n')[1] === '2+2,4,"A, ""B"""');
}

/* 3. Send the sheet to Notes as a Markdown table */
{
  const md = T.sheetMarkdown(sheet);
  const lines = md.split('\n');
  check('sheet Markdown starts with the table header', lines[0] === '| Expression | Value | Note |' && lines[1] === '|---|---|---|');
  check('sheet Markdown keeps every line', lines[2] === '| wood*2 | 4 | Pipes |' && lines[4] === '| 9/3 | 3 | Rope |');
  check('sheet Markdown adds the totals line', lines[5] === '' && lines[6] === 'Totals: Pipes: 28, Rope: 3');
  check('sheet Markdown table has 4 lines for two rows', T.sheetMarkdown({ entries: sheet.entries.slice(1), display: sheet.display }).split('\n')[3] === '| 6*4 | 24 | Pipes |');
}

/* 4. Percent change */
check('pctchange 80 -> 100 is +25', T.evalExpr('pctchange(80, 100)') === 25);
check('pctchange 100 -> 80 is -20', T.evalExpr('pctchange(100, 80)') === -20);
check('pctchange from zero is null', T.evalExpr('pctchange(0, 5)') === null);
check('pctchange shows a sign and percent', T.formatAnswer('pctchange(80,100)', 25) === '+25%' && T.formatAnswer('pctchange(100,80)', -20) === '-20%');

/* 5. Tip split */
{
  const split = T.tipSplit(42.5, 15, 3);
  check('tip split numbers are right', split && close(split.tip, 6.375) && close(split.total, 48.875) && close(split.each, 16.2916666667));
  check('tip split text', split.text === 'tip 6.38 · total 48.88 · each 16.29');
  check('tip() returns the tip amount', close(T.evalExpr('tip(42.50, 15, 3)'), 6.375));
  check('tip() formats the full split', T.formatAnswer('tip(42.50, 15, 3)', 6.375) === 'tip 6.38 · total 48.88 · each 16.29');
  check('tip handles one person and bad input', T.evalExpr('tip(20, 10)') === 2 && T.tipSplit(10, 10, 0) === null && T.tipSplit(-5, 10, 1) === null);
}

/* 6. Unit price compare */
{
  check('unitprice returns the cheaper unit price', T.evalExpr('unitprice(3, 5, 5, 8)') === 1.6);
  check('unitprice compare text', T.unitPriceCompare(3, 5, 5, 8).text === '1.667 vs 1.600 · B cheaper by 4%');
  check('unitprice compare picks A and tie', T.unitPriceCompare(5, 8, 3, 5).cheaper === 'A' && T.unitPriceCompare(2, 4, 4, 8).cheaper === 'tie');
  check('unitprice shows both prices', T.formatAnswer('unitprice(3,5,5,8)', 1.6) === '1.667 vs 1.600 · B cheaper by 4%');
  check('unitprice rejects a zero quantity', T.evalExpr('unitprice(0, 5, 5, 8)') === null);
}

/* 7. Days between two dates */
check('daysbetween Dec 21 -> Jan 1 is 11 days', T.evalExpr('daysbetween(2026-12-21, 2027-01-01)') === 11);
check('daysbetween reversed is still 11', T.evalExpr('daysbetween(2027-01-01, 2026-12-21)') === 11);
check('daysbetween text marks an earlier end', T.formatAnswer('daysbetween(2027-01-01, 2026-12-21)', 11) === '11 days (end is earlier)');
check('daysbetween text', T.formatAnswer('daysbetween(2026-12-21, 2027-01-01)', 11) === '11 days');
check('daysbetween rejects a bad date', T.evalExpr('daysbetween(2026-02-30, 2026-03-01)') === null && T.daysBetweenDates('2026-02-30', '2026-03-01').ok === false);
check('daysbetween quoted dates work', T.evalExpr('daysbetween("2026-12-21", "2027-01-01")') === 11);

/* 8. Time sum */
check('time sum 2h 30m + 45m is 195 min', T.evalExpr('2h 30m + 45m') === 11700 && T.timeSum('2h 30m + 45m').minutes === 195);
check('time sum text is 3h 15m', T.timeSum('2h 30m + 45m').text === '3h 15m' && T.formatAnswer('2h 30m + 45m', 11700) === '3h 15m');
check('1.5h is 90 min', T.evalExpr('1.5h') === 5400 && T.timeSum('1.5h').minutes === 90 && T.timeSum('1.5h').text === '1h 30m');
check('time sum works inside a longer sum', T.evalExpr('2h 30m * 2') === 18000 && T.evalExpr('10-2h') === -7190);
check('time sum rejects plain words', T.timeSum('hello').ok === false && T.formatDuration(45) === '45s' && T.formatDuration(5405) === '1h 30m 5s');

/* 9. Fraction display toggle */
check('fraction of 0.75 is 3/4', T.decimalToFraction(0.75).text === '3/4');
check('fraction of 0.3333333 is 1/3', T.decimalToFraction(0.3333333).text === '1/3');
check('fraction of 2 is 2', T.decimalToFraction(2).text === '2' && T.decimalToFraction(2).mixed === '2');
check('fraction mode is off by default', T.blankCalc().display.fraction === false && T.formatAnswer('x', 0.75) === '0.75');
check('fraction mode shows 3/4', T.formatAnswer('x', 0.75, { fraction: true }) === '3/4');
{
  const dc = T.blankCalc();
  T.calcAction(dc, { action: 'add', expr: '3/4' });
  const res = T.calcAction(dc, { action: 'display', fields: { fraction: true } });
  check('display action saves fraction mode', res.ok && dc.display.fraction === true);
  check('value in memory does not change', dc.entries[0].value === 0.75 && T.normalizeCalc(JSON.parse(JSON.stringify(dc))).display.fraction === true);
  check('calc HTML shows the fraction option', T.calcHtml(dc).includes('data-role="fracToggle" checked') && T.calcHtml(dc).includes('= 3/4'));
}

/* 10. Rounding selector */
check('rounding 2 / 4 / 6 dp', [2, 4, 6].map((round) => T.formatAnswer('1/3', 1 / 3, { round })).join(' ') === '0.33 0.3333 0.333333');
check('fixed rounding keeps trailing zeros and commas', T.fmtFixed(1.5, 2) === '1.50' && T.fmtFixed(1234.5, 2) === '1,234.50');
{
  const rc = T.blankCalc();
  T.calcAction(rc, { action: 'add', expr: '1/3' });
  T.calcAction(rc, { action: 'display', fields: { round: 4 } });
  check('rounding action keeps the exact value', rc.display.round === 4 && close(rc.entries[0].value, 1 / 3));
  check('rounding HTML shows dp options', T.calcHtml(rc).includes('data-role="roundSel"') && T.calcHtml(rc).includes('value="4" selected') && T.calcHtml(rc).includes('= 0.3333'));
  check('bad rounding falls back to auto', T.normalizeCalc({ display: { round: 3 } }).display.round === 0 && T.calcAction(rc, { action: 'display', fields: { round: 3 } }).display.round === 0);
}

/* 11. Simplify a fraction */
check('simplify(12/18) is 2/3', close(T.evalExpr('simplify(12/18)'), 2 / 3) && T.formatAnswer('simplify(12/18)', T.evalExpr('simplify(12/18)')) === '2/3');
check('simplify(10/4) is 5/2', T.formatAnswer('simplify(10/4)', T.evalExpr('simplify(10/4)')) === '5/2');
check('simplify(1/3) stays 1/3', T.formatAnswer('simplify(1/3)', T.evalExpr('simplify(1/3)')) === '1/3');
check('simplify with two arguments and a decimal', T.formatAnswer('simplify(12,18)', T.evalExpr('simplify(12,18)')) === '2/3' && T.simplifyRatio(0.75, 1).text === '3/4' && T.simplifyRatio(5, 0) === null);

/* 12. Ratio simplifier */
check('ratio(10, 15) is 2:3', close(T.evalExpr('ratio(10, 15)'), 2 / 3) && T.formatAnswer('ratio(10, 15)', T.evalExpr('ratio(10, 15)')) === '2:3');
eq('ratio of decimals works', T.ratioParts([1.5, 2.5, 4]), [3, 5, 8]);
check('ratio text and bad values', T.ratioText([1.5, 2.5, 4]) === '3:5:8' && T.ratioText([0, 5]) === '0:1' && T.ratioParts([0, 0]) === null && T.ratioParts([1]) === null);
check('ratio format handles three parts', T.formatAnswer('ratio(1.5, 2.5, 4)', T.evalExpr('ratio(1.5, 2.5, 4)')) === '3:5:8');

/* 13. Prime factorization */
check('factor(360) is 2^3 × 3^2 × 5', T.formatAnswer('factor(360)', T.evalExpr('factor(360)')) === '2^3 × 3^2 × 5');
check('factor(97) is prime', T.formatAnswer('factor(97)', T.evalExpr('factor(97)')) === '97 (prime)');
check('factor(1) is 1', T.formatAnswer('factor(1)', T.evalExpr('factor(1)')) === '1');
check('primeFactors lists the primes', eq('', T.primeFactors(360).map((f) => [f.prime, f.count]), [[2, 3], [3, 2], [5, 1]]) && T.evalExpr('factor(12.5)') === null && T.evalExpr('factor(0)') === null);

/* 14. Round to a step */
check('nearest(25, 47) is 50', T.evalExpr('nearest(25, 47)') === 50);
check('nearest(10, 123) is 120', T.evalExpr('nearest(10, 123)') === 120);
check('nearest(25, 12) is 0', T.evalExpr('nearest(25, 12)') === 0);
check('nearest handles negatives, decimals and zero step', T.evalExpr('nearest(25, -47)') === -50 && T.evalExpr('nearest(0.5, 2.3)') === 2.5 && T.evalExpr('nearest(0, 5)') === null);

/* 15. Copy one note total from the Totals list */
{
  const html = T.calcHtml(sheet);
  check('totals list has a copy button per note', html.includes('data-act="copy-total" data-label="Pipes" data-total="28"') && html.includes('data-act="copy-total" data-label="Rope" data-total="3"'));
}

/* 16. Variable cycle detection */
{
  const cyc = T.blankCalc();
  T.calcAction(cyc, { action: 'add', expr: 'a = 1' });
  T.calcAction(cyc, { action: 'add', expr: 'b = a + 1' });
  const refused = T.calcAction(cyc, { action: 'patch-var', name: 'a', next: 'a', expr: 'b + 1' });
  eq('variable cycle is refused with the loop named', [refused.ok, refused.error], [false, 'Cycle: a -> b -> a. Change one formula.']);
  eq('cycle detector returns the loop', T.varCycle([{ name: 'a', expr: 'b+1' }, { name: 'b', expr: 'a+1' }]), ['a', 'b', 'a']);
  eq('varScope skips cyclic variables', (() => {
    const c = T.blankCalc();
    c.vars = [{ name: 'a', expr: 'b+1', value: 3 }, { name: 'b', expr: 'a+1', value: 4 }];
    return JSON.stringify(T.varScope(c));
  })(), '{}');
  const json = T.parseAssign('a = b+1');
  check('cycle text names both sides', json.name === 'a' && T.cycleText(['a', 'b', 'a']) === 'Cycle: a -> b -> a. Change one formula.');
  const loaded = T.blankCalc();
  loaded.vars = [{ name: 'a', expr: 'b+1' }, { name: 'b', expr: 'a+1' }];
  check('calc HTML warns about a cycle', T.calcHtml(loaded).includes('oi-calc-cycle') && T.calcHtml(loaded).includes('Cycle: a -&gt; b -&gt; a.'));
  const cyc2 = T.blankCalc();
  T.calcAction(cyc2, { action: 'add', expr: 'b = 1' });
  T.calcAction(cyc2, { action: 'add', expr: 'a = b + 1' });
  const setLoop = T.calcAction(cyc2, { action: 'add', expr: 'b = a + 1' });
  check('saving a cyclic formula is refused', setLoop.ok === false && setLoop.error === 'Cycle: b -> a -> b. Change one formula.');
}

/* 17-19. Build plans: save, load, CSV and plain text */
{
  const pc = T.blankCalc();
  T.calcAction(pc, { action: 'add', expr: 'a = 12' });
  T.calcAction(pc, { action: 'add', expr: 'b = 30' });
  T.calcAction(pc, { action: 'toggle-cost', name: 'a' });
  T.calcAction(pc, { action: 'toggle-cost', name: 'b' });
  T.calcAction(pc, { action: 'build-count', count: 3 });
  const saved = T.calcAction(pc, { action: 'save-plan', name: 'House' });
  eq('build plan saves its costs and count', [saved.ok, saved.name, pc.plans.length, pc.plans[0].count, pc.plans[0].costs], [true, 'House', 1, 3, ['a', 'b']]);
  T.calcAction(pc, { action: 'build-count', count: 7 });
  T.calcAction(pc, { action: 'toggle-cost', name: 'a' });
  const loaded = T.calcAction(pc, { action: 'load-plan', id: saved.id });
  eq('build plan restores the count and picks', [loaded.ok, T.buildPlan(pc).count, T.buildPlan(pc).total, pc.costVars], [true, 3, 126, ['a', 'b']]);
  const plan = T.buildPlan(pc);
  eq('build plan CSV is cost,unit,total', T.planCsv(plan).split('\n'), ['cost,unit,total', 'a,12,36', 'b,30,90']);
  eq('build plan plain text', T.planText(plan).split('\n'), ['Build × 3', '- a × 36', '- b × 90', 'Total: 126']);
  const rt = T.normalizeCalc(JSON.parse(JSON.stringify(pc)));
  eq('saved plans and display survive reload', [rt.plans.length, rt.plans[0].name, rt.plans[0].count, rt.plans[0].costs, rt.display.copyMode], [1, 'House', 3, ['a', 'b'], 'line']);
  const html = T.calcHtml(pc);
  check('build plan HTML has copy and saved plan buttons', html.includes('data-act="copy-plan"') && html.includes('data-act="plan-csv"') && html.includes('data-act="save-plan"') && html.includes('data-role="planName"') && html.includes('data-act="load-plan"') && html.includes('House'));
  const empty = T.calcAction(T.blankCalc(), { action: 'save-plan', name: 'Nothing' });
  check('saving a plan needs a cost', empty.ok === false && empty.error === 'Pick at least one cost first.');
  const gone = T.calcAction(pc, { action: 'delete-plan', id: saved.id });
  check('plan delete works', gone.ok && pc.plans.length === 0);
  const missing = T.calcAction(pc, { action: 'load-plan', id: 'nope' });
  check('loading a missing plan fails', missing.ok === false);
}

/* 20. Base converter: bit count, nibble grouping, named bad digit */
{
  const ff = T.convertBase('0xFF');
  check('0xFF is 8 bits in two nibbles', ff.ok && ff.bitCount === 8 && ff.bits === '1111 1111' && ff.bin === '11111111');
  const five = T.convertBase('5');
  check('5 is 3 bits 101', five.bitCount === 3 && five.bits === '101');
  const badBin = T.convertBase('102', 2);
  check('base 2 error names the bad digit', badBin.ok === false && badBin.error === 'Digit "2" at position 3 does not fit base 2. Use 0 and 1.');
  const badHex = T.convertBase('1G', 16);
  check('base 16 error names the bad digit', badHex.ok === false && badHex.error.includes('Digit "G" at position 2 does not fit base 16. Use 0-9 and A-F.'));
  check('zero shows one bit', T.convertBase('0').bitCount === 1 && T.convertBase('0').bits === '0');
}

/* 21. Accept the π symbol typed or pasted */
check('π alone works', close(T.evalExpr('π'), Math.PI));
check('2π multiplies', close(T.evalExpr('2π'), Math.PI * 2) && close(T.evalExpr('2 * π'), Math.PI * 2));
check('π inside a longer sum', close(T.evalExpr('π(2)'), Math.PI * 2) && T.preprocessExpression('π+1').includes('pi'));

/* 22. Auto-close brackets when typing "(" */
{
  const typeText = (source) => {
    let text = '';
    let caret = 0;
    for (const ch of source) {
      const res = T.parenKey(text, caret, caret, ch);
      if (res.handled) {
        text = res.value;
        caret = res.caret;
      } else {
        text = text.slice(0, caret) + ch + text.slice(caret);
        caret += 1;
      }
    }
    return text;
  };
  eq('typing (2+3 auto-closes to (2+3)', typeText('(2+3'), '(2+3)');
  check('auto-closed (2+3 evaluates to 5', T.evalExpr(typeText('(2+3')) === 5);
  eq('typing ((4+1)*2 auto-closes correctly', typeText('((4+1)*2'), '((4+1)*2)');
  check('auto-closed ((4+1)*2 evaluates to 10', T.evalExpr(typeText('((4+1)*2')) === 10);
  const extra = typeText('2+3)');
  eq('an extra ) stays as typed', extra, '2+3)');
  check('extra ) gets a position hint', T.explainCalcError(extra) === 'Unexpected ) at position 4.');
  eq('insertParenAt puts the caret inside', T.insertParenAt('2+', 2, 2), { value: '2+()', caret: 3 });
}

/* 23. Error hint points at the problem */
check('unexpected ) has a position', T.explainCalcError('1+2)') === 'Unexpected ) at position 4.');
check('missing ) hint', T.explainCalcError('(2+3') === 'Missing ) at the end.');
check('missing number hint', T.explainCalcError('2+') === 'Missing number after the last operator.' && T.explainCalcError('*3') === 'Missing number before "*".');
check('bad character hint', T.explainCalcError('3 @ 4') === 'Unexpected character "@" at position 3.');
check('unknown function and name hints', T.explainCalcError('foo(2)') === 'Unknown function "foo".' && T.explainCalcError('bar+1') === 'Unknown name "bar".');
check('divide by zero hint', T.explainCalcError('1/0') === 'Cannot divide by 0.');
{
  const badCalc = T.blankCalc();
  const res = T.calcAction(badCalc, { action: 'add', expr: '1+2)' });
  check('adding a bad expression returns the position hint', res.ok === false && res.error === 'Unexpected ) at position 4.');
  const simple = T.blankCalc();
  simple.mode = 'simple';
  const simpleVar = T.calcAction(simple, { action: 'add', expr: 'a=12' });
  check('simple mode explains that variables need In depth', simpleVar.ok === false && simpleVar.error.includes('In depth'));
}

/* 24. Excel-style leading or trailing "=" accepted */
check('leading = is accepted', T.evalExpr('= 2+2') === 4 && T.evalExpr('=2+2') === 4);
check('trailing = is accepted', T.evalExpr('2+2 =') === 4 && T.evalExpr('2+2=') === 4);
check('stripOuterEquals leaves equations alone', T.stripOuterEquals('= 2+2') === '2+2' && T.stripOuterEquals('2+2 =') === '2+2' && T.stripOuterEquals('2x+3=11') === '2x+3=11');
check('equations still solve', T.evalExpr('2x+3=11') === 4);
{
  const eqCalc = T.blankCalc();
  const a = T.calcAction(eqCalc, { action: 'add', expr: '= 2+2' });
  const b = T.calcAction(eqCalc, { action: 'add', expr: '2+2 =' });
  check('Calc adds both Excel-style lines', a.ok && a.value === 4 && b.ok && b.value === 4 && eqCalc.entries.length === 2);
}

/* 25. Mixed fraction answer in fraction mode */
check('1.25 shows as 1 1/4', T.formatAnswer('x', 1.25, { fraction: true }) === '1 1/4');
check('0.75 stays 3/4 in mixed mode', T.formatAnswer('x', 0.75, { fraction: true }) === '3/4');
check('-2.5 shows as -2 1/2', T.formatAnswer('x', -2.5, { fraction: true }) === '-2 1/2');
check('whole numbers stay whole', T.formatAnswer('x', 3, { fraction: true }) === '3');

/* 26. Note autocomplete from existing note labels */
eq('note labels come from the open sheet', T.noteLabels(sheet), ['Pipes', 'Rope']);
eq('typing pi suggests Pipes', T.noteLabelSuggestions(T.noteLabels(sheet), 'pi'), ['Pipes']);
eq('label suggestions ignore case and empty text', T.noteLabelSuggestions(['Pipes', 'Rope', 'Pies'], 'PI').slice(0, 2), ['Pipes', 'Pies']);
check('empty prefix has no suggestions', T.noteLabelSuggestions(['Pipes'], '').length === 0);
check('saved sheet labels are included', T.noteLabels({ entries: [], sheets: [{ name: 'Old', entries: [{ expr: '1', value: 1, label: 'Books' }] }] }).includes('Books'));
check('calc HTML has the label datalist', T.calcHtml(sheet).includes('list="oiCalcNoteList"') && T.calcHtml(sheet).includes('<option value="Pipes"></option>'));

/* 27. Live note total preview while typing the note */
{
  const preview = T.notePreview(sheet.entries, 'pip', null);
  check('typing pip previews Pipes: 28', preview.label === 'Pipes' && preview.total === 28 && preview.count === 2 && preview.text === 'Pipes: 28');
  const withLine = T.notePreview(sheet.entries, 'pip', 6);
  check('draft value joins the preview', withLine.total === 34 && withLine.count === 3 && withLine.text === 'Pipes: 34 (with this line)');
  const fresh = T.notePreview(sheet.entries, 'Books', null);
  check('a new note has a preview too', fresh.count === 0 && fresh.text === 'New note "Books".');
  check('calc HTML has the preview and chips', T.calcHtml(sheet).includes('data-role="notePreview"') && T.calcHtml(sheet).includes('data-role="noteChips"'));
}

/* 28. Confirm before deleting a saved sheet with 5+ lines */
{
  check('5 or more lines needs a confirm', T.needsDeleteConfirm({ entries: [1, 2, 3, 4, 5] }) === true && T.needsDeleteConfirm({ entries: [1, 2, 3, 4] }) === false);
  check('confirm text names the sheet and count', T.deleteConfirmText({ name: 'Plan', entries: [1, 2, 3, 4, 5, 6] }) === 'Delete saved sheet "Plan" and its 6 lines?');
  check('missing sheet never confirms', T.needsDeleteConfirm(null) === false && T.needsDeleteConfirm({}) === false);
}

/* 29. Copy answer with its expression ("25*4 = 100") */
{
  const cc = T.blankCalc();
  T.calcAction(cc, { action: 'add', expr: '25*4' });
  check('copy mode defaults to the whole line', cc.display.copyMode === 'line');
  const ans = T.calcAction(cc, { action: 'display', fields: { copyMode: 'answer' } });
  check('copy mode can switch to answer only', ans.display.copyMode === 'answer' && T.normalizeCalc({ display: { copyMode: 'answer' } }).display.copyMode === 'answer');
  check('copy mode falls back to line', T.normalizeCalc({ display: { copyMode: 'junk' } }).display.copyMode === 'line');
  const html = T.calcHtml(cc);
  check('copy options are in the Calc HTML', html.includes('data-role="copyModeSel"') && html.includes('>with line<') && html.includes('>answer only<'));
  check('formatAnswer feeds the copy text', T.formatAnswer('25*4', 100) === '100' && `${'25*4'} = ${T.formatAnswer('25*4', 100)}` === '25*4 = 100');
}

/* 30. Saved-sheet search includes line text, not only names */
{
  const savedPlan = { name: 'Plan', entries: [{ expr: '2*2', value: 4, label: 'Wood' }, { expr: '9/3', value: 3, label: 'Rope' }] };
  check('sheet search finds a line note', T.sheetMatches(savedPlan, 'wood') === true);
  check('sheet search finds an expression', T.sheetMatches(savedPlan, '9/3') === true);
  check('sheet search still finds the name', T.sheetMatches(savedPlan, 'plan') === true);
  check('sheet search rejects a miss', T.sheetMatches(savedPlan, 'zzz') === false);
  const fc = T.blankCalc();
  T.calcAction(fc, { action: 'add', expr: '2*2', label: 'Wood' });
  T.calcAction(fc, { action: 'save', name: 'Plan' });
  const filtered = fc.sheets.filter((s) => T.sheetMatches(s, 'wood'));
  check('saved sheets filter by line text', filtered.length === 1 && T.calcHtml(fc).includes('data-hay="plan 2*2 wood 4"'));
  const filteredHtml = T.calcHtml({ ...fc, sheets: [{ id: 's1', name: 'Plan', entries: [{ id: 'e1', expr: '2*2', value: 4, label: 'Wood' }] }] });
  check('saved sheet rows carry their search text', filteredHtml.includes('data-sheet="Plan"') && filteredHtml.includes('Wood'));
}

/* Extra wiring checks: markup and exported helper surface */
{
  const html = T.calcHtml(sheet);
  check('sheet toolbar has search, CSV and Notes buttons', html.includes('data-role="lineSearch"') && html.includes('data-act="copy-csv"') && html.includes('data-act="sheet-to-note"'));
  check('display options live in the Calc panel', html.includes('data-role="roundSel"') && html.includes('data-act="copy-result"'));
  check('ideas-calc exports the helpers', Boolean(IC && IC.percentChange && IC.tipSplit && IC.sheetCsv && IC.explainCalcError && IC.parenKey && IC.notePreview && IC.planCsv && IC.varCycle));
  check('extra suggestions cover the new functions', T.calcExtraSuggestions('pct').some((s) => s.name === 'pctchange') && T.calcExtraSuggestions('near').some((s) => s.name === 'nearest') && T.calcExtraSuggestions('tip').some((s) => s.name === 'tip'));
  check('ToolsCore still exposes the base helpers', typeof C.timeSum === 'function' && typeof C.formatAnswer === 'function' && typeof C.planCsv === 'function');
}

/* ---------- Report ---------- */

let failed = 0;
results.forEach((r) => {
  if (!r.ok) failed += 1;
});
if (failed) {
  results.filter((r) => !r.ok).forEach((r) => console.log('FAIL: ' + r.name + (r.detail !== undefined ? ' — ' + JSON.stringify(r.detail) : '')));
}
console.log(`ROUND 2.23 IDEAS CALC TESTS: ${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
