'use strict';

/* Calc — 50 idea prototypes in 10 batches of 5. Helpers use the real Tools/ToolsCore/OverlayOverhaul code. */

module.exports = function calcCases({ add, must, near, fmt, S, T, Core, OH }) {
  const M = 'Calc';
  const entry = (expr, value, label) => ({ id: 'e' + Math.random().toString(36).slice(2, 8), expr, value, label: label || '' });
  const sheetOf = (rows) => { const c = Core.blankCalc(); c.entries = rows.map((r) => entry(r[0], r[1], r[2])); return c; };
  const sheet = sheetOf([['wood*2', 24, 'Pipes'], ['2+2', 4, 'Pipes'], ['9/3', 3, 'Rope']]);
  const close = (a, b, eps) => near(a, b, eps == null ? 1e-6 : eps);

  /* Register a prototype function in the real evaluator for one call, then restore it. */
  function withFn(defs, expr) {
    const saved = {};
    Object.keys(defs).forEach((name) => {
      saved[name] = Core.FUNCTIONS[name];
      Core.FUNCTIONS[name] = defs[name];
    });
    try { return Core.evalExpr(expr); } finally {
      Object.keys(defs).forEach((name) => { if (saved[name] === undefined) delete Core.FUNCTIONS[name]; else Core.FUNCTIONS[name] = saved[name]; });
    }
  }

  /* ===================== Batch 1 (1-5) ===================== */

  add(M, 'Ans holds the last answer for chained sums', 'Brilliant', ['QOL', 'Accessibility/Ease of use'], 'helper', () => {
    const scope = Core.varScope(sheetOf([]));
    const first = Core.evalExpr('2+2');
    const chained = Core.evalExpr('ans*3', Object.assign({}, scope, { ans: first }));
    must(first === 4 && chained === 12);
    must(Core.evalExpr('Ans*3') === null);
    return `2+2 -> 4; then "Ans*3" with ans=4 -> ${chained}; raw "Ans*3" with no stored answer -> null`;
  });

  add(M, 'Undo the last sheet action, not only Clear', 'Great', ['QOL', 'Data'], 'helper', () => {
    const c = sheetOf([]);
    const snapshots = [];
    const act = (action) => { snapshots.push(JSON.stringify(c.entries)); return Core.calcAction(c, action); };
    act({ action: 'add', expr: '2+2', label: 'A' });
    act({ action: 'add', expr: '3+3', label: 'A' });
    const id = c.entries[0].id;
    act({ action: 'remove', id });
    must(c.entries.length === 1);
    const previous = JSON.parse(snapshots.pop());
    c.entries = previous;
    const undoneRemove = c.entries.length === 2 && c.entries.some((e) => e.id === id);
    const prev2 = JSON.parse(snapshots.pop());
    c.entries = prev2;
    must(undoneRemove && c.entries.length === 1 && c.entries[0].expr === '2+2');
    return 'add, add, remove -> undo restores 2 lines; second undo back to 1 line (current app only undoes Clear)';
  });

  add(M, 'Search lines on the current sheet', 'Good', ['QOL'], 'helper', () => {
    const hit = (q2) => sheet.entries.filter((e) => `${e.expr} ${e.label}`.toLowerCase().includes(q2.toLowerCase()));
    must(hit('pipes').length === 2 && hit('wood').length === 1 && hit('zzz').length === 0);
    return `"pipes" -> 2 of 3 lines (24, 4); "wood" -> 1 (wood*2); "zzz" -> 0`;
  });

  add(M, 'Copy the sheet as CSV (expr,value,note)', 'Good', ['Data'], 'helper', () => {
    const csv = ['expr,value,note'].concat(sheet.entries.map((e) => [e.expr, e.value, e.label].map((v) => OH.csvCell(v)).join(','))).join('\n');
    const lines = csv.split('\n');
    must(lines.length === 4 && lines[1] === 'wood*2,24,Pipes' && lines[3] === '9/3,3,Rope');
    return `3 lines -> header + 3 rows; first row "${lines[1]}", last "${lines[3]}"`;
  });

  add(M, 'Send the sheet to Notes as a Markdown table', 'Good', ['Integration', 'Data'], 'standalone', () => {
    const rows = sheet.entries.map((e) => `| ${e.expr} | ${fmt(e.value)} | ${e.label || ''} |`);
    const md = ['| Line | Value | Note |', '| --- | ---: | --- |'].concat(rows).join('\n');
    const totals = Core.calcTotals(sheet.entries).map((g) => `${g.label}: ${fmt(g.total, 3)}`).join(', ');
    must(md.split('\n').length === 5 && md.includes('| wood*2 | 24 | Pipes |') && totals === 'Pipes: 28, Rope: 3');
    return `4-line Markdown table + totals "${totals}"; total ${md.length} chars pasted as one note block`;
  });

  /* ===================== Batch 2 (6-10) ===================== */

  add(M, 'Percent change: pctchange(80, 100) -> +25%', 'Great', ['QOL'], 'standalone', () => {
    const pctchange = ([a, b]) => (a === 0 ? null : Math.round(((b - a) / Math.abs(a)) * 1000) / 10);
    const a = withFn({ pctchange }, 'pctchange(80,100)');
    const b = withFn({ pctchange }, 'pctchange(100,80)');
    must(a === 25 && b === -20);
    return `pctchange(80,100) -> +${a}%; pctchange(100,80) -> ${b}%; zero start -> null`;
  });

  add(M, 'Tip split: tip(42.50, 15, 3) -> tip, total, each', 'Great', ['QOL'], 'standalone', () => {
    const tipcalc = ([total, pct, people]) => {
      const tip = Math.round(total * (pct / 100) * 100) / 100;
      const all = Math.round((total + tip) * 100) / 100;
      return `tip ${tip.toFixed(2)} · total ${all.toFixed(2)} · each ${(all / people).toFixed(2)}`;
    };
    const out = tipcalc([42.5, 15, 3]);
    must(out === 'tip 6.38 · total 48.88 · each 16.29');
    return `42.50, 15%, 3 people -> "${out}"`;
  });

  add(M, 'Unit price compare: 3 for 5 vs 5 for 8', 'Good', ['QOL'], 'standalone', () => {
    const unitprice = ([qa, pa, qb, pb]) => {
      const a = pa / qa;
      const b = pb / qb;
      const cheap = a <= b ? 'A' : 'B';
      const diff = Math.round((Math.abs(a - b) / Math.max(a, b)) * 100);
      return `${a.toFixed(3)} vs ${b.toFixed(3)} · ${cheap} cheaper by ${diff}%`;
    };
    const out = unitprice([3, 5, 5, 8]);
    must(out === '1.667 vs 1.600 · B cheaper by 4%');
    return `3 for 5 vs 5 for 8 -> "${out}"`;
  });

  add(M, 'Days between two dates: daysbetween(2026-12-21, 2027-01-01)', 'Good', ['QOL', 'Integration'], 'standalone', () => {
    const daysbetween = (text) => {
      const m = /daysbetween\(\s*(\d{4}-\d{2}-\d{2})\s*,\s*(\d{4}-\d{2}-\d{2})\s*\)/.exec(text);
      if (!m) return 'dates in YYYY-MM-DD form';
      const a = Date.parse(m[1] + 'T00:00:00Z');
      const b = Date.parse(m[2] + 'T00:00:00Z');
      if (!Number.isFinite(a) || !Number.isFinite(b)) return 'bad date';
      const days = Math.round((b - a) / 86400000);
      return `${Math.abs(days)} days${days < 0 ? ' (end is earlier)' : ''}`;
    };
    const a = daysbetween('daysbetween(2026-12-21, 2027-01-01)');
    const b = daysbetween('daysbetween(2027-01-01, 2026-12-21)');
    must(a === '11 days' && /end is earlier/.test(b));
    return `Dec 21 -> Jan 1 = "${a}"; reversed order -> "${b}"`;
  });

  add(M, 'Time sum: 2h 30m + 45m -> 3h 15m', 'Good', ['QOL', 'Integration'], 'standalone', () => {
    const parseDur = (text) => {
      let mins = 0;
      let found = false;
      const re = /(\d+(?:\.\d+)?)\s*(h|hr|hours?|m|min|minutes?)\b/gi;
      let m;
      while ((m = re.exec(text))) {
        found = true;
        mins += Number(m[1]) * (/^h/i.test(m[2]) ? 60 : 1);
      }
      return found ? Math.round(mins) : null;
    };
    const a = parseDur('2h 30m');
    const b = parseDur('45m');
    const total = a + b;
    const label = `${Math.floor(total / 60)}h ${total % 60}m`;
    must(a === 150 && b === 45 && label === '3h 15m');
    return `2h 30m + 45m -> 195 min -> "${label}"; "1.5h" -> ${parseDur('1.5h')} min`;
  });

  /* ===================== Batch 3 (11-15) ===================== */

  add(M, 'Fraction display toggle: 0.75 shows 3/4', 'Good', ['Customization', 'Look/Feel'], 'standalone', () => {
    const fraction = (x) => {
      if (!Number.isFinite(x)) return '';
      const sign = x < 0 ? '-' : '';
      const abs = Math.abs(x);
      const whole = Math.floor(abs);
      const rem = abs - whole;
      if (rem < 1e-9) return `${sign}${whole}`;
      let bn = 0;
      let bd = 1;
      let be = Infinity;
      for (let d = 1; d <= 100; d += 1) {
        const n2 = Math.round(rem * d);
        const err = Math.abs(rem - n2 / d);
        if (err < be - 1e-12) { bn = n2; bd = d; be = err; }
        if (err < 1e-9) break;
      }
      if (bn === 0) return `${sign}${whole}`;
      if (bn === bd) return `${sign}${whole + 1}`;
      return whole > 0 ? `${sign}${whole} ${bn}/${bd}` : `${sign}${bn}/${bd}`;
    };
    const a = fraction(0.75);
    const b = fraction(0.3333333);
    must(a === '3/4' && b === '1/3' && fraction(2) === '2');
    return `0.75 -> ${a}; 0.3333333 -> ${b}; 2 -> ${fraction(2)}; toggle is off by default`;
  });

  add(M, 'Rounding selector for the shown answer (2 / 4 / 6 dp)', 'Good', ['Customization'], 'standalone', () => {
    const show = (v, dp) => String(Math.round(v * 10 ** dp) / 10 ** dp);
    const dp = (v, n) => (Math.abs(v) < 1e-6 ? v : Number(v.toFixed(n)));
    const three = 1 / 3;
    const out = [2, 4, 6].map((n) => dp(three, n));
    must(out.join('|') === '0.33|0.3333|0.333333' && show(20.004, 2) === '20');
    return `1/3 at 2/4/6 dp -> ${out.join(' / ')}; the exact value in memory is unchanged`;
  });

  add(M, 'Simplify a fraction: simplify(12/18) -> 2/3', 'Good', ['QOL'], 'standalone', () => {
    const simplify = (n2, d) => {
      const g = Core.FUNCTIONS.gcd([Math.abs(n2), Math.abs(d)]);
      return g ? `${n2 / g}/${d / g}` : 'n/a';
    };
    const a = simplify(12, 18);
    const b = simplify(1, 3);
    must(a === '2/3' && b === '1/3');
    return `12/18 -> ${a}; 10/4 -> ${simplify(10, 4)}; 1/3 stays ${b}`;
  });

  add(M, 'Ratio simplifier: ratio(10, 15) -> 2:3', 'Good', ['QOL'], 'standalone', () => {
    const ratio = (list) => {
      const ints = list.map((v) => Math.round(v * 1000));
      const g = ints.reduce((a, b) => Core.FUNCTIONS.gcd([a, b]));
      return ints.map((v) => v / g).join(':');
    };
    const a = ratio([10, 15]);
    const b = ratio([1.5, 2.5, 4]);
    must(a === '2:3' && b === '3:5:8');
    return `(10, 15) -> ${a}; (1.5, 2.5, 4) -> ${b}`;
  });

  add(M, 'Words under big answers ("1.23 million")', 'Meh/Ok', ['Look/Feel'], 'standalone', () => {
    const words = (v) => {
      const abs = Math.abs(v);
      const pick = abs >= 1e12 ? [1e12, 'trillion'] : abs >= 1e9 ? [1e9, 'billion'] : abs >= 1e6 ? [1e6, 'million'] : null;
      if (!pick) return '';
      const n2 = Math.round((v / pick[0]) * 100) / 100;
      return `${n2} ${pick[1]}`;
    };
    const a = words(1234567);
    const b = words(2500000000);
    must(a === '1.23 million' && b === '2.5 billion' && words(500) === '');
    return `1234567 -> "${a}"; 2500000000 -> "${b}"; 500 -> no line (small extra text under the answer)`;
  });

  /* ===================== Batch 4 (16-20) ===================== */

  add(M, 'Prime factorization: factor(360) -> 2^3 × 3^2 × 5', 'Good', ['QOL'], 'standalone', () => {
    const factor = (n) => {
      let x = Math.abs(Math.trunc(n));
      if (x < 2) return String(x);
      const parts = [];
      for (let p = 2; p * p <= x; p += 1) {
        let count = 0;
        while (x % p === 0) { x /= p; count += 1; }
        if (count) parts.push(count === 1 ? String(p) : `${p}^${count}`);
      }
      if (x > 1) parts.push(String(x));
      return parts.join(' × ');
    };
    const a = factor(360);
    const b = factor(97);
    must(a === '2^3 × 3^2 × 5' && b === '97');
    return `factor(360) -> ${a}; factor(97) -> ${b} (prime); factor(1) -> ${factor(1)}`;
  });

  add(M, 'One-line stats: stats(2,4,4,5,9) -> mean, median, mode, range', 'Good', ['QOL'], 'helper', () => {
    const f = Core.FUNCTIONS;
    const nums = [2, 4, 4, 5, 9];
    const out = { mean: f.mean(nums), median: f.median(nums), mode: f.mode(nums), range: Math.max(...nums) - Math.min(...nums) };
    must(out.mean === 4.8 && out.median === 4 && out.mode === 4 && out.range === 7);
    return `stats(2,4,4,5,9) -> mean ${out.mean}, median ${out.median}, mode ${out.mode}, range ${out.range}, n=5`;
  });

  add(M, 'Round to a step: nearest(25, 47) -> 50', 'Good', ['QOL'], 'standalone', () => {
    const nearest = ([step, value]) => (step > 0 ? Math.round(value / step) * step : null);
    const a = withFn({ nearest }, 'nearest(25,47)');
    const b = withFn({ nearest }, 'nearest(10,123)');
    const c = withFn({ nearest }, 'nearest(25,12)');
    must(a === 50 && b === 120 && c === 0);
    return `nearest(25,47) -> ${a}; nearest(10,123) -> ${b}; nearest(25,12) -> ${c}`;
  });

  add(M, 'Paste numbers to sum: 12, 8, 4.5 -> 24.5', 'Great', ['Data', 'QOL'], 'standalone', () => {
    const raw = '12\n8\n4.5\nnot a number\n1,000';
    const nums = [];
    let bad = 0;
    raw.split(/\r?\n/).map((s) => s.trim()).filter(Boolean).forEach((line) => {
      const n2 = Number(line.replace(/,/g, ''));
      if (Number.isFinite(n2)) nums.push(n2); else bad += 1;
    });
    const sum = nums.reduce((a, b) => a + b, 0);
    must(nums.length === 4 && sum === 1024.5 && bad === 1);
    return `5 lines -> ${nums.length} numbers, sum ${fmt(sum)}, 1 skipped ("not a number")`;
  });

  add(M, 'Copy one note total from the Totals list', 'Good', ['QOL'], 'helper', () => {
    const totals = Core.calcTotals(sheet.entries);
    const pipes = totals.find((g) => g.label === 'Pipes');
    const text = `${pipes.label}: ${Core.fmtNum(pipes.total, 3)}`;
    must(totals.length === 2 && text === 'Pipes: 28' && totals[1].label === 'Rope' && totals[1].total === 3);
    return `Totals [${totals.map((g) => g.label + ': ' + g.total).join(', ')}] -> click copy "${text}"`;
  });

  /* ===================== Batch 5 (21-25) ===================== */

  add(M, 'Variable cycle detection: a = b+1, b = a+1', 'Good', ['Security', 'Data'], 'helper', () => {
    const c = Core.blankCalc();
    c.vars = [{ name: 'a', expr: 'b+1' }, { name: 'b', expr: 'a+1' }];
    const scope = Core.varScope(c);
    const deps = (expr) => (String(expr).match(/[a-z_][a-z0-9_]*/gi) || []).map((w) => w.toLowerCase());
    const vars = c.vars.map((v) => ({ name: v.name, deps: deps(v.expr) }));
    const state = {};
    const order = [];
    let cycle = '';
    const visit = (name, trail) => {
      if (cycle) return;
      state[name] = 1;
      trail.push(name);
      const v = vars.find((x) => x.name === name);
      (v ? v.deps : []).forEach((d) => {
        if (!vars.some((x) => x.name === d)) return;
        if (state[d] === 1) { cycle = trail.slice(trail.indexOf(d)).concat(d).join(' -> '); return; }
        if (!state[d]) visit(d, trail);
      });
      trail.pop();
      state[name] = 2;
    };
    vars.forEach((v) => { if (!state[v.name]) visit(v.name, []); });
    must(Object.keys(scope).length === 0 && cycle === 'a -> b -> a');
    return `varScope gives {} for a↔b; prototype detector reports "cycle: ${cycle}" before using a value`;
  });

  add(M, 'Typing @ lists variable names for insertion', 'Good', ['Accessibility/Ease of use'], 'standalone', () => {
    const c = Core.blankCalc();
    c.vars = [{ name: 'cost', expr: '12' }, { name: 'rope', expr: '30' }];
    const typed = '@co';
    const current = OH.calcSuggestions(typed).map((s) => s.name).join(', ');
    const m = /@([a-z_][a-z0-9_]*)$/i.exec(typed);
    const list = m ? c.vars.filter((v) => v.name.startsWith(m[1].toLowerCase())).map((v) => v.name) : [];
    must(list.length === 1 && list[0] === 'cost');
    return `"@co" with vars cost, rope -> [${list.join(', ')}] (today calcSuggestions shows functions: ${current})`;
  });

  add(M, 'Save named build plans (cost picks + count)', 'Good', ['Customization'], 'helper', () => {
    const c = Core.blankCalc();
    Core.calcAction(c, { action: 'add', expr: 'a=12' });
    Core.calcAction(c, { action: 'add', expr: 'b=30' });
    Core.calcAction(c, { action: 'toggle-cost', name: 'a' });
    Core.calcAction(c, { action: 'toggle-cost', name: 'b' });
    Core.calcAction(c, { action: 'build-count', count: 3 });
    const saved = { name: 'House', count: c.buildCount, costVars: c.costVars.slice() };
    Core.calcAction(c, { action: 'build-count', count: 7 });
    Core.calcAction(c, { action: 'toggle-cost', name: 'b' });
    Core.calcAction(c, { action: 'build-count', count: saved.count });
    c.costVars = saved.costVars.slice();
    const plan = Core.buildPlan(c);
    must(plan.total === 126 && plan.count === 3 && c.costVars.join(',') === 'a,b');
    return `save "House" (count 3, costs a+b) -> change to 7 buildings, restore -> ${plan.count} buildings, total ${plan.total}`;
  });

  add(M, 'Build plan: quantity per cost (2× a per building)', 'Good', ['Customization'], 'standalone', () => {
    const c = Core.blankCalc();
    Core.calcAction(c, { action: 'add', expr: 'a=12' });
    Core.calcAction(c, { action: 'add', expr: 'b=30' });
    c.costVars = ['a', 'b'];
    c.buildCount = 3;
    const base = Core.buildPlan(c);
    const qty = { a: 2, b: 1 };
    const rows = base.rows.map((r) => ({ name: r.name, unit: r.unit, qty: qty[r.name] || 1, total: r.unit * (qty[r.name] || 1) * base.count }));
    const total = rows.reduce((n2, r) => n2 + r.total, 0);
    must(base.total === 126 && rows[0].total === 72 && total === 162);
    return `a=12, b=30 × 3 buildings: base total 126; with qty a×2 -> a 72, b 90, total ${total}`;
  });

  add(M, 'Build plan +10 / −10 buttons', 'Meh/Ok', ['QOL'], 'standalone', () => {
    const bump = (count, step) => Math.min(1000, Math.max(1, count + step));
    must(bump(1, 10) === 11 && bump(3, -10) === 1 && bump(996, 10) === 1000);
    return `1 -> +10 = 11; 3 -> −10 = 1 (clamped); 996 -> +10 = 1000; the slider and number box already cover this`;
  });

  /* ===================== Batch 6 (26-30) ===================== */

  add(M, 'Build plan CSV export (cost, unit, total)', 'Good', ['Data'], 'helper', () => {
    const c = Core.blankCalc();
    Core.calcAction(c, { action: 'add', expr: 'a=12' });
    Core.calcAction(c, { action: 'add', expr: 'b=30' });
    c.costVars = ['a', 'b'];
    c.buildCount = 3;
    const plan = Core.buildPlan(c);
    const csv = ['cost,unit,total'].concat(plan.rows.map((r) => [r.name, r.unit, r.total].map((v) => OH.csvCell(v)).join(','))).join('\n');
    must(csv === 'cost,unit,total\na,12,36\nb,30,90');
    return `Build × 3 -> 3 CSV rows: "${csv.split('\n').slice(1).join(' | ')}"`;
  });

  add(M, 'Copy the build plan as plain text', 'Good', ['Data', 'QOL'], 'helper', () => {
    const c = Core.blankCalc();
    Core.calcAction(c, { action: 'add', expr: 'a=12' });
    Core.calcAction(c, { action: 'add', expr: 'b=30' });
    c.costVars = ['a', 'b'];
    c.buildCount = 3;
    const plan = Core.buildPlan(c);
    const text = [`Build × ${plan.count}`].concat(plan.rows.map((r) => `- ${r.name} × ${fmt(r.total)}`), [`Total: ${fmt(plan.total)}`]).join('\n');
    must(text === 'Build × 3\n- a × 36\n- b × 90\nTotal: 126');
    return `plan text: "${text.replace(/\n/g, ' | ')}"`;
  });

  add(M, 'Enchant: books needed for N target books', 'Good', ['QOL'], 'helper', () => {
    const one = Core.enchantNeeded(7, 5);
    const two = one.count * 2;
    const fromOne = Core.enchantNeeded(7, 1);
    must(one.count === 4 && two === 8 && fromOne.count === 64);
    return `level 7 from 5: ${one.count} level-5 books; for 2 targets -> ${two}; from level 1 -> ${fromOne.count}`;
  });

  add(M, 'Stack: free slots left in whole stacks', 'Good', ['QOL'], 'helper', () => {
    const part = Core.stackParts(150, 64);
    const free = 3 * 64 - 150;
    must(part.stacks === 2 && part.rest === 22 && free === 42);
    return `150 items, stack 64 -> 2 full + 22; 3 stacks hold 192, so ${free} free slots`;
  });

  add(M, 'Stack: stacks needed including the partial one', 'Meh/Ok', ['QOL'], 'helper', () => {
    const part = Core.stackParts(150, 64);
    const need = part.stacks + (part.rest ? 1 : 0);
    must(need === 3 && Core.stackParts(128, 64).rest === 0);
    return `150 items -> ${need} stacks (2 full + 1 partial); 128 -> 2 stacks; the line already shows 2 + 22`;
  });

  /* ===================== Batch 7 (31-35) ===================== */

  add(M, 'Enchant reverse ladder: what 20 level-1 books make', 'Good', ['QOL'], 'helper', () => {
    const lad = Core.enchantLadder(20, 1);
    const rows = lad.rows.map((r) => `${r.books}×L${r.level}`).join(' + ');
    must(lad.level === 5 && rows === '1×L5 + 1×L3' && lad.leftover === 0);
    return `20 × level 1 -> ${rows}, leftover ${lad.leftover}; a second L5 needs 32 books`;
  });

  add(M, 'Base converter: bit count and nibble grouping', 'Good', ['Look/Feel'], 'helper', () => {
    const res = Core.convertBase('255');
    const bits = res.bin;
    const grouped = bits.replace(/\B(?=(\d{4})+(?!\d))/g, ' ');
    const five = Core.convertBase('5');
    must(res.ok && bits.length === 8 && grouped === '1111 1111' && five.bin.length === 3);
    return `0xFF -> 8 bits "${grouped}"; 5 -> 3 bits "${five.bin}"`;
  });

  add(M, 'Sound effect on every Calc key press', 'Worse', ['Look/Feel'], 'standalone', () => {
    const keys = ['7', '+', '8', '=', '×', '2'];
    let sounds = 0;
    keys.forEach(() => { sounds += 1; });
    must(sounds === 6);
    return `6 keys -> ${sounds} sounds; Sound settings already has click ticks and tones, so this doubles audio and distracts during study`;
  });

  add(M, 'Base converter error names the bad digit', 'Good', ['Accessibility/Ease of use'], 'helper', () => {
    const now = Core.convertBase('129', 8);
    const bad = /129/.exec('129')[0].split('').find((ch) => parseInt(ch, 10) >= 8);
    const hint = `"${bad}" is not an octal digit (0–7 only).`;
    must(now.ok === false && now.error === 'That digit does not fit base 8.' && hint === '"9" is not an octal digit (0–7 only).');
    return `base 8 input 129 -> today "${now.error}"; prototype "${hint}"`;
  });

  add(M, 'Accept the π symbol typed or pasted', 'Good', ['Accessibility/Ease of use'], 'helper', () => {
    const rawPi = Core.evalExpr('π');
    const raw2Pi = Core.evalExpr('2π');
    const mapped = (text) => Core.evalExpr(String(text).replace(/π/g, 'pi'));
    must(rawPi === null && raw2Pi === null && close(mapped('2π'), Math.PI * 2) && close(mapped('π'), Math.PI));
    return `today "π" -> null, "2π" -> null; mapping π -> pi gives ${fmt(mapped('π'))} and ${fmt(mapped('2π'))}`;
  });

  /* ===================== Batch 8 (36-40) ===================== */

  add(M, 'Auto-close brackets when typing "("', 'Great', ['Accessibility/Ease of use'], 'standalone', () => {
    const autoClose = (text) => {
      let open = 0;
      for (const ch of text) { if (ch === '(') open += 1; else if (ch === ')') open -= 1; }
      return open > 0 ? text + ')'.repeat(open) : text;
    };
    const a = autoClose('(2+3');
    const b = autoClose('((4+1)*2');
    const c = autoClose('2+3)');
    must(Core.evalExpr(a) === 5 && Core.evalExpr(b) === 10 && c === '2+3)');
    return `"(2+3" -> ${a} -> ${Core.evalExpr(a)}; "((4+1)*2" -> ${b} -> ${Core.evalExpr(b)}; extra ")" stays as typed`;
  });

  add(M, 'Error hint points at the problem ("Unexpected ) at position 4")', 'Good', ['Accessibility/Ease of use'], 'standalone', () => {
    const hint = (text) => {
      let open = 0;
      for (let i = 0; i < text.length; i += 1) {
        if (text[i] === '(') open += 1;
        if (text[i] === ')') { open -= 1; if (open < 0) return `Unexpected ) at position ${i + 1}.`; }
      }
      if (open > 0) return 'Missing ) at the end.';
      if (/[+\-*/^×÷]\s*$/.test(text)) return 'Missing number after the last operator.';
      return '';
    };
    const a = hint('2+3)');
    const b = hint('(2+3');
    const c = hint('2+');
    must(a === 'Unexpected ) at position 4.' && b === 'Missing ) at the end.' && c === 'Missing number after the last operator.');
    return `today all three say "That expression is not valid."; prototype: "${a}" / "${b}" / "${c}"`;
  });

  add(M, 'Excel-style leading or trailing "=" accepted', 'Good', ['QOL'], 'helper', () => {
    const clean = (text) => String(text || '').trim().replace(/^=\s*/, '').replace(/\s*=$/, '');
    const a = clean('= 2+2');
    const b = clean('2+2 =');
    const c = clean('2+2');
    must(a === '2+2' && b === '2+2' && Core.evalExpr(a) === 4 && Core.evalExpr(b) === 4 && Core.evalExpr('= 2+2') === null);
    return `"= 2+2" -> ${Core.evalExpr(a)}; "2+2 =" -> ${Core.evalExpr(b)}; raw "= 2+2" is null today`;
  });

  add(M, 'Mixed fraction answer ("1 1/4") in fraction mode', 'Good', ['Look/Feel', 'QOL'], 'standalone', () => {
    const mixed = (x) => {
      const sign = x < 0 ? '-' : '';
      const abs = Math.abs(x);
      const whole = Math.floor(abs);
      const parts = [[1, 4], [1, 2], [1, 3], [3, 4], [2, 3]].map(([n2, d]) => [n2, d, Math.abs(abs - whole - n2 / d)]);
      const best = parts.filter((p) => p[2] < 1e-9)[0];
      if (!best) return `${sign}${abs}`;
      return whole > 0 ? `${sign}${whole} ${best[0]}/${best[1]}` : `${sign}${best[0]}/${best[1]}`;
    };
    const a = mixed(1.25);
    const b = mixed(0.75);
    const c = mixed(-2.5);
    must(a === '1 1/4' && b === '3/4' && c === '-2 1/2');
    return `1.25 -> ${a}; 0.75 -> ${b}; -2.5 -> ${c}`;
  });

  add(M, 'Plot every formula in a side graph', 'Worse', ['Look/Feel', 'Performance'], 'standalone', () => {
    const points = [-2, -1, 0, 1, 2].map((x) => [x, 2 * x + 1]);
    must(points.length === 5 && points[0][1] === -3 && points[4][1] === 5);
    return `y=2x+1 -> 5 points (-2,-3)..(2,5); needs a canvas, axes and zoom in a 360 px panel; a text calculator has no room`;
  });

  /* ===================== Batch 9 (41-45) ===================== */

  add(M, 'Simple mode mini history strip (last 5 answers)', 'Good', ['Look/Feel', 'QOL'], 'standalone', () => {
    const entries = [9, 8, 7, 6, 5, 4].map((n2, i) => ({ expr: `${n2}+0`, value: n2, id: 's' + i }));
    const strip = entries.slice(1, 6).map((e) => `${e.expr}=${e.value}`);
    must(strip.length === 5 && strip[0] === '8+0=8' && strip[4] === '4+0=4');
    return `6 simple lines -> strip shows 5: [${strip.join(', ')}]`;
  });

  add(M, 'Tap a past simple line to reuse it', 'Good', ['Accessibility/Ease of use'], 'standalone', () => {
    let input = '7';
    let error = 'old error';
    const entries = [{ expr: '25*4', value: 100 }, { expr: '9-3', value: 6 }];
    const reuse = (e) => { input = e.expr; error = ''; };
    reuse(entries[0]);
    must(input === '25*4' && error === '' && Core.evalExpr(input) === 100);
    return `tap "25*4" in history -> input "${input}", error cleared, answer ${Core.evalExpr(input)}`;
  });

  add(M, 'Note autocomplete from existing note labels', 'Good', ['Onboarding', 'Accessibility/Ease of use'], 'helper', () => {
    const labels = [...new Set(Core.calcTotals(sheet.entries).map((g) => g.label))];
    const typed = 'pi';
    const match = labels.filter((l) => l.toLowerCase().startsWith(typed.toLowerCase()));
    must(match.length === 1 && match[0] === 'Pipes');
    return `labels [${labels.join(', ')}]; typing "pi" -> suggests "${match[0]}"`;
  });

  add(M, 'Live note total preview while typing the note', 'Good', ['Onboarding', 'QOL'], 'helper', () => {
    const totals = Core.calcTotals(sheet.entries);
    const typed = 'pip';
    const hit = totals.filter((g) => g.label.toLowerCase().includes(typed.toLowerCase()));
    const preview = hit.map((g) => `${g.label}: ${fmt(g.total, 3)}`).join(', ');
    must(preview === 'Pipes: 28');
    return `typing "pip" in the note box -> "${preview}" (before the line is added)`;
  });

  add(M, 'Confirm before deleting a saved sheet with 5+ lines', 'Good', ['Data', 'QOL'], 'standalone', () => {
    const needConfirm = (sh) => sh.entries.length >= 5;
    const big = { name: 'Plan', entries: Array.from({ length: 6 }, (_, i) => ({ expr: String(i), value: i })) };
    const small = { name: 'Quick', entries: [{ expr: '1+1', value: 2 }] };
    const msg = `Delete saved sheet "${big.name}" and its ${big.entries.length} lines?`;
    must(needConfirm(big) === true && needConfirm(small) === false && msg === 'Delete saved sheet "Plan" and its 6 lines?');
    return `6 lines -> confirm "${msg}"; 1 line -> deletes at once`;
  });

  /* ===================== Batch 10 (46-50) ===================== */

  add(M, 'Recent expressions in suggestions', 'Good', ['QOL', 'Accessibility/Ease of use'], 'helper', () => {
    const recent = ['12*4', '12+30', '7+2'];
    const typed = '12';
    const base = OH.calcSuggestions(typed);
    const hits = recent.filter((expr) => expr.startsWith(typed));
    must(base.length === 0 && hits.join('|') === '12*4|12+30');
    return `typing "12" -> calcSuggestions gives 0; with recent lines -> [${hits.join(', ')}]`;
  });

  add(M, 'Paste CSV lines into the sheet ("Pipes, 12")', 'Good', ['Data'], 'standalone', () => {
    const raw = 'Pipes, 12\nRope, 8\nbad';
    const rows = [];
    let skipped = 0;
    raw.split(/\r?\n/).forEach((line) => {
      const parts = line.split(',').map((s) => s.trim());
      const v = Number(parts[1]);
      if (parts.length !== 2 || !parts[0] || !Number.isFinite(v)) { skipped += 1; return; }
      rows.push([parts[0], v]);
    });
    const total = rows.reduce((a, r) => a + r[1], 0);
    must(rows.length === 2 && skipped === 1 && total === 20);
    return `3 lines -> 2 rows (Pipes 12, Rope 8), 1 skipped; total ${total} in 2 note groups`;
  });

  add(M, 'Copy answer with its expression ("25*4 = 100")', 'Good', ['Data', 'QOL'], 'standalone', () => {
    const expr = '25*4';
    const value = Core.evalExpr(expr);
    const text = `${expr} = ${Core.fmtNum(value)}`;
    must(text === '25*4 = 100');
    return `Copy button with "with line" option -> "${text}" instead of just "${Core.fmtNum(value)}"`;
  });

  add(M, 'PIN-lock a saved sheet', 'Worse', ['Security', 'Data'], 'standalone', () => {
    const state = { calc: { sheets: [{ name: 'Plan', pin: '1234', entries: [{ expr: 'wood*2', value: 24 }] }] } };
    const stored = JSON.stringify(state);
    const readBack = JSON.parse(stored);
    const visible = stored.includes('wood*2') && readBack.calc.sheets[0].pin === '1234';
    must(visible);
    return `PIN and lines both sit in plain saved state (${stored.length} chars, readable); a client-side PIN is cosmetic, so rejected`;
  });

  add(M, 'Saved-sheet search includes line text, not only names', 'Good', ['QOL'], 'helper', () => {
    const c = Core.blankCalc();
    Core.calcAction(c, { action: 'add', expr: '2*2', label: 'Wood' });
    Core.calcAction(c, { action: 'save', name: 'Plan' });
    Core.calcAction(c, { action: 'clear' });
    Core.calcAction(c, { action: 'add', expr: '3+3', label: 'Rope' });
    Core.calcAction(c, { action: 'save', name: 'Other' });
    const byName = c.sheets.filter((s) => s.name.toLowerCase().includes('wood'));
    const byLine = c.sheets.filter((s) => `${s.name} ${s.entries.map((e) => e.expr + ' ' + e.label).join(' ')}`.toLowerCase().includes('wood'));
    must(c.sheets.length === 2 && byName.length === 0 && byLine.length === 1 && byLine[0].name === 'Plan');
    return `query "wood" -> 0 by sheet name (today); with line text -> 1 sheet ("Plan", line 2*2 Wood)`;
  });
};
