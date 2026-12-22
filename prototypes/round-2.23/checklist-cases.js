'use strict';

/* Checklist — 50 idea prototypes in 10 batches of 5. Helpers use the real Tools/ToolsCore/OverlayOverhaul code. */

module.exports = function checklistCases({ add, must, fmt, S, T, Core, OH }) {
  const M = 'Checklist';
  const pad = (n) => String(n).padStart(2, '0');
  const dayStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const now = new Date(2026, 11, 21, 10, 0);

  function simple(title, texts) {
    const c = T.blankCheck();
    T.checkAction(c, { action: 'patch', fields: { title: title || 'List' } });
    (texts || []).forEach((text) => T.checkAction(c, { action: 'add-item', text }));
    return { c, list: T.activeList(c) };
  }
  function makeTree() {
    const c = T.blankCheck();
    T.checkAction(c, { action: 'new-tree' });
    const list = T.activeList(c);
    const root = T.checkAction(c, { action: 'add-node', name: 'Plank', qty: 1 });
    T.checkAction(c, { action: 'add-node', name: 'Wood', qty: 2, parentId: root.id });
    T.checkAction(c, { action: 'add-node', name: 'Glue', qty: 3, parentId: root.id });
    return { c, list, rootId: root.id };
  }
  function cloneBranch(node, makeId) {
    return Object.assign({}, node, { id: makeId(), kids: (node.kids || []).map((kid) => cloneBranch(kid, makeId)) });
  }

  /* ===================== Batch 1 (1-5) ===================== */

  add(M, 'High-priority flag on items, sorted High first', 'Good', ['Customization', 'QOL'], 'helper', () => {
    const { list } = simple('Jobs', ['Low task', 'Urgent task', 'Mid task']);
    list.items[1].high = true;
    const order = list.items.slice().sort((a, b) => Number(Boolean(b.high)) - Number(Boolean(a.high))).map((i) => i.text);
    must(order.join('|') === 'Urgent task|Low task|Mid task');
    return `1 of 3 flagged High -> [${order.join(', ')}]; flag needs an item field in normalizeCheck`;
  });

  add(M, 'Per-item note under an item (200 chars)', 'Good', ['QOL', 'Data'], 'helper', () => {
    const { c, list } = simple('Shop', ['Milk']);
    list.items[0].note = 'the ' + 'x'.repeat(260);
    list.items[0].note = list.items[0].note.slice(0, 200);
    const norm = T.normalizeCheck(c);
    must(list.items[0].note.length === 200 && norm.lists[0].items[0].note === undefined);
    return `item note held at 200 chars; normalizeCheck drops unknown fields, so it needs a shared-schema field (like due)`;
  });

  add(M, 'Quantity on simple items ("2x Milk")', 'Good', ['QOL'], 'standalone', () => {
    const parse = (text) => {
      let m = /^(\d+)\s*[x×]\s*(.+)$/i.exec(text);
      if (m) return { qty: Number(m[1]), name: m[2].trim() };
      m = /^(.+?)\s+[x×]\s*(\d+)$/i.exec(text);
      if (m) return { qty: Number(m[2]), name: m[1].trim() };
      return { qty: 1, name: text.trim() };
    };
    const rows = ['2x Milk', '3 × Planks', 'Rope'].map(parse);
    must(rows[0].qty === 2 && rows[0].name === 'Milk' && rows[1].qty === 3 && rows[1].name === 'Planks' && rows[2].qty === 1);
    return `3 inputs -> 2x Milk (qty 2), 3 × Planks (qty 3), Rope (qty 1); shows "Milk ×2"`;
  });

  add(M, 'Quick due chips: Today, Tomorrow, +1 week, Clear', 'Good', ['Accessibility/Ease of use', 'QOL'], 'helper', () => {
    const chip = (days) => dayStr(new Date(now.getFullYear(), now.getMonth(), now.getDate() + days));
    const vals = [0, 1, 7].map(chip);
    vals.forEach((v) => must(Core.validDue(v) === v));
    must(vals.join(',') === '2026-12-21,2026-12-22,2026-12-28' && Core.validDue('') === '');
    return `chips on Mon Dec 21 -> Today ${vals[0]}, Tomorrow ${vals[1]}, +1 week ${vals[2]}, Clear -> '' (all valid)`;
  });

  add(M, '"2 overdue" count in the header and tab badge', 'Good', ['Notifications', 'QOL'], 'helper', () => {
    const { c, list } = simple('Homework', ['A', 'B', 'C', 'D']);
    const set = (i, due) => T.checkAction(c, { action: 'set-due', id: list.items[i].id, due });
    set(0, '2026-12-20');
    set(1, '2026-12-21');
    set(2, '2026-12-22');
    set(3, '2026-12-19');
    T.checkAction(c, { action: 'toggle-item', id: list.items[3].id });
    const labels = list.items.map((i) => T.dueLabel(i.due, i.done, now));
    const overdue = labels.filter((l) => l === 'Overdue').length;
    const today = labels.filter((l) => l === 'Today').length;
    must(labels.join('|') === 'Overdue|Today|Tomorrow|' && overdue === 1 && today === 1);
    return `4 items -> ${overdue} overdue, ${today} due today; done past item hidden; badge text "Checklist · ${overdue} overdue"`;
  });

  /* ===================== Batch 2 (6-10) ===================== */

  add(M, 'Fold done items to the bottom ("Completed · 3")', 'Good', ['Look/Feel', 'QOL'], 'helper', () => {
    const { c, list } = simple('Jobs', ['A', 'B', 'C', 'D']);
    T.checkAction(c, { action: 'toggle-item', id: list.items[0].id });
    T.checkAction(c, { action: 'toggle-item', id: list.items[2].id });
    const open = list.items.filter((i) => !i.done).map((i) => i.text);
    const done = list.items.filter((i) => i.done).map((i) => i.text);
    must(open.join('') === 'BD' && done.join('') === 'AC');
    return `4 items, 2 ticked -> open [${open.join(', ')}] + folded "Completed · ${done.length}" [${done.join(', ')}]`;
  });

  add(M, 'Sort items by due date (undated last)', 'Good', ['QOL'], 'helper', () => {
    const { c, list } = simple('Tasks', ['No date', 'Dec 22', 'Dec 20']);
    T.checkAction(c, { action: 'set-due', id: list.items[1].id, due: '2026-12-22' });
    T.checkAction(c, { action: 'set-due', id: list.items[2].id, due: '2026-12-20' });
    const order = list.items.slice().sort((a, b) => (a.due || '9999-99-99').localeCompare(b.due || '9999-99-99')).map((i) => i.text);
    must(order.join('|') === 'Dec 20|Dec 22|No date');
    return `3 items -> [${order.join(', ')}]; undated items stay at the end`;
  });

  add(M, 'Move overdue items to the top', 'Good', ['QOL'], 'helper', () => {
    const { c, list } = simple('Tasks', ['Later', 'Late', 'Today']);
    T.checkAction(c, { action: 'set-due', id: list.items[1].id, due: '2026-12-19' });
    T.checkAction(c, { action: 'set-due', id: list.items[2].id, due: '2026-12-21' });
    const rank = (i) => (T.dueLabel(i.due, i.done, now) === 'Overdue' ? 0 : 1);
    const order = list.items.slice().sort((a, b) => rank(a) - rank(b)).map((i) => i.text);
    must(order.join('|') === 'Late|Later|Today');
    return `Dec 19 item moves ahead of Later and Today -> [${order.join(', ')}]`;
  });

  add(M, 'Search inside the open list (item filter)', 'Good', ['QOL', 'Accessibility/Ease of use'], 'helper', () => {
    const { c, list } = simple('Shopping', ['Milk', 'Eggs', 'Milk 2%', 'Bread']);
    c.lists[0].title = 'Shopping';
    const byList = T.filterCheckLists(c, 'milk').length;
    const byItem = list.items.filter((i) => i.text.toLowerCase().includes('milk'));
    must(byList === 0 && byItem.length === 2);
    return `query "milk" -> filterCheckLists finds 0 lists; item filter shows ${byItem.length} of 4 rows (Milk, Milk 2%)`;
  });

  add(M, '"Hide done" toggle in the open list', 'Good', ['QOL'], 'helper', () => {
    const { c, list } = simple('Jobs', ['A', 'B', 'C', 'D']);
    T.checkAction(c, { action: 'toggle-item', id: list.items[1].id });
    const shown = list.items.filter((i) => !i.done);
    must(shown.length === 3 && `Show done (${list.items.length - shown.length})` === 'Show done (1)');
    return `1 ticked of 4 -> 3 rows shown; toggle label switches to "Show done (1)"`;
  });

  /* ===================== Batch 3 (11-15) ===================== */

  add(M, 'One-level sub-items under a checklist item', 'Good', ['QOL'], 'standalone', () => {
    const items = [
      { id: 'a', text: 'Clean room', parentId: null },
      { id: 'b', text: 'Dust desk', parentId: 'a' },
      { id: 'c', text: 'Vacuum', parentId: null },
    ];
    const depth = (i) => (i.parentId ? 1 : 0);
    const rows = items.map((i) => `${'  '.repeat(depth(i))}${i.text}`);
    must(rows.join('|') === 'Clean room|  Dust desk|Vacuum' && items.filter((i) => depth(i) === 1).length === 1);
    return `3 items -> ${rows.map((r) => JSON.stringify(r)).join(', ')}; child indents 16 px under Clean room`;
  });

  add(M, 'Due date with a time ("Today 18:00")', 'Good', ['Notifications'], 'helper', () => {
    const due = Core.validDue('2026-12-21');
    const time = /^([01]\d|2[0-3]):[0-5]\d$/.test('18:00');
    const base = T.dueLabel(due, false, now);
    const label = `${base} ${time ? '18:00' : ''}`.trim();
    must(due === '2026-12-21' && time && base === 'Today' && label === 'Today 18:00');
    return `date 2026-12-21 + time 18:00 -> "${label}"; validDue takes a date only, so time needs a second field`;
  });

  add(M, 'Unlimited nested sub-items in simple checklists', 'Worse', ['Look/Feel', 'QOL'], 'standalone', () => {
    const depth = 5;
    const indent = depth * 18;
    const textLeft = 360 - indent;
    must(indent === 90 && textLeft === 270);
    return `5 levels -> ${indent} px indent, only ${textLeft} px for text at 360 px wide; crafting trees already cover deep hierarchies`;
  });

  add(M, 'Link a checklist item to a note', 'Good', ['Integration'], 'standalone', () => {
    const notes = { n1: { title: 'Boss guide' } };
    const item = { id: 'i1', text: 'Read chapter 3', noteId: 'n1' };
    const target = notes[item.noteId];
    must(target && target.title === 'Boss guide');
    return `item noteId n1 -> "${target.title}"; a small note chip opens the note and shows its title`;
  });

  add(M, 'Bulk select items (tick or delete several)', 'Good', ['Accessibility/Ease of use'], 'helper', () => {
    const { c, list } = simple('Jobs', ['A', 'B', 'C', 'D']);
    const sel = [list.items[0].id, list.items[2].id];
    sel.forEach((id) => T.checkAction(c, { action: 'toggle-item', id }));
    const ticked = list.items.filter((i) => i.done).map((i) => i.text).join(',');
    sel.forEach((id) => T.checkAction(c, { action: 'del-item', id }));
    must(ticked === 'A,C' && list.items.map((i) => i.text).join(',') === 'B,D');
    return `select A + C -> tick 2 at once (${ticked}); delete selected -> 2 rows left (B, D)`;
  });

  /* ===================== Batch 4 (16-20) ===================== */

  add(M, '"Remind me at due" turns a due item into a reminder', 'Great', ['Integration', 'Notifications'], 'helper', () => {
    const { c, list } = simple('Bills', ['Pay rent', 'Call bank', 'Later']);
    T.checkAction(c, { action: 'set-due', id: list.items[0].id, due: '2026-12-22' });
    T.checkAction(c, { action: 'set-due', id: list.items[1].id, due: '2026-12-22' });
    const dueItems = list.items.filter((i) => i.due);
    const rems = dueItems.map((i) => S.normalizeReminder({ text: i.text, due: new Date(2026, 11, 22, 9, 0).toISOString(), delivery: 'time' }));
    must(rems.length === 2 && rems[0].text === 'Pay rent' && new Date(rems[0].due).getHours() === 9 && S.normalizeReminder(rems[0]).text === 'Pay rent');
    return `2 items due Dec 22 -> 2 reminders at 09:00 ("Pay rent", "Call bank"); item without a due date is skipped`;
  });

  add(M, 'Save the current list as a custom template', 'Good', ['Customization'], 'helper', () => {
    const { list } = simple('Lab', ['Goggles', 'Gloves']);
    const builtIn = Object.keys(T.CHECK_TEMPLATES).length;
    const custom = { id: 'custom_lab', label: 'Lab', title: list.title, items: list.items.map((i) => i.text) };
    const all = Object.assign({}, T.CHECK_TEMPLATES, { custom_lab: custom });
    must(builtIn === 4 && !('custom_lab' in T.CHECK_TEMPLATES) && all.custom_lab.items.length === 2);
    return `4 built-in templates; saved "Lab" (2 items) in a separate custom map so reset/update keeps it`;
  });

  add(M, 'Template preview shows item counts before creating', 'Meh/Ok', ['Onboarding'], 'helper', () => {
    const rows = Object.keys(T.CHECK_TEMPLATES).map((key) => {
      const tpl = T.CHECK_TEMPLATES[key];
      const count = (tpl.items || []).length + (tpl.zones || []).reduce((n2, z) => n2 + (z.items || []).length, 0);
      return `${tpl.label} · ${count} items${tpl.zones ? ` · ${tpl.zones.length} zones` : ''}`;
    });
    must(rows.length === 4 && rows[0] === 'To-do · 3 items' && rows[3] === 'Cleaning · 4 items · 2 zones');
    return `4 templates -> "${rows.join('", "')}"; picker today shows names only`;
  });

  add(M, 'Import Markdown checkboxes (- [ ] / - [x]) into a new list', 'Great', ['Integration', 'Data'], 'helper', () => {
    const md = '- [ ] Milk\n- [x] Eggs\n- [X] Bread\n* [ ] Fruit\nplain line';
    const parsed = [];
    let skipped = 0;
    md.split(/\r?\n/).forEach((line) => {
      const m = /^\s*[-*+]\s+\[([ xX])\]\s+(.+?)\s*$/.exec(line);
      if (m) parsed.push({ text: m[2].slice(0, 120), done: m[1].toLowerCase() === 'x' });
      else if (line.trim()) skipped += 1;
    });
    const c = T.blankCheck();
    T.checkAction(c, { action: 'patch', fields: { title: 'Imported' } });
    parsed.forEach((p) => T.checkAction(c, { action: 'add-item', text: p.text }));
    const list = T.activeList(c);
    parsed.forEach((p, i) => { if (p.done) T.checkAction(c, { action: 'toggle-item', id: list.items[i].id }); });
    must(list.items.length === 4 && list.items.filter((i) => i.done).length === 2 && list.items[1].text === 'Eggs' && skipped === 1);
    return `5 lines -> 4 items, 2 ticked (Eggs, Bread), 1 plain line skipped; done state kept`;
  });

  add(M, '"Roll over unfinished items" into a new list', 'Brilliant', ['QOL', 'Integration'], 'helper', () => {
    const { c, list } = simple('Weekly', ['Mop', 'Dust', 'Trash', 'Windows']);
    T.checkAction(c, { action: 'toggle-item', id: list.items[0].id });
    T.checkAction(c, { action: 'toggle-item', id: list.items[2].id });
    const left = list.items.filter((i) => !i.done).map((i) => i.text);
    const made = T.checkAction(c, { action: 'new-simple' });
    T.checkAction(c, { action: 'patch', fields: { title: 'Weekly · next' } });
    left.forEach((text) => T.checkAction(c, { action: 'add-item', text }));
    const next = T.activeList(c);
    const orig = c.lists.find((l) => l.id === list.id);
    must(next.id === made.id && next.items.map((i) => i.text).join(',') === 'Dust,Windows' && next.items.every((i) => !i.done) && orig.items.length === 4 && orig.items.filter((i) => i.done).length === 2);
    return `4 items, 2 ticked -> new list "Weekly · next" gets Dust, Windows (unticked); old list keeps its 4 items`;
  });

  /* ===================== Batch 5 (21-25) ===================== */

  add(M, 'Merge another list into the open one (skip duplicates)', 'Good', ['Data', 'QOL'], 'helper', () => {
    const a = simple('Shopping', ['Milk', 'Eggs']);
    const b = simple('Other', ['Eggs', 'Bread']);
    const res = T.checkAction(a.c, { action: 'bulk-add', text: b.list.items.map((i) => i.text).join('\n') });
    must(res.ok && res.added === 1 && res.skipped === 1 && a.list.items.map((i) => i.text).join(',') === 'Milk,Eggs,Bread');
    return `merge [Eggs, Bread] into [Milk, Eggs] -> added 1 (Bread), skipped 1 duplicate; 3 items`;
  });

  add(M, 'Export the list as CSV (text, zone, done, due)', 'Good', ['Data'], 'helper', () => {
    const { c, list } = simple('Shop', ['']);
    list.items.pop();
    const z = T.checkAction(c, { action: 'add-zone', title: 'Cold', color: 'blue' });
    T.checkAction(c, { action: 'add-item', text: 'Milk', zone: z.id });
    T.checkAction(c, { action: 'add-item', text: 'Eggs', due: '2026-12-22' });
    const eggs = list.items[1];
    T.checkAction(c, { action: 'toggle-item', id: eggs.id });
    const zoneName = (i) => (list.zones.find((x) => x.id === i.zone) || {}).title || '';
    const csv = ['text,zone,done,due'].concat(list.items.map((i) => [i.text, zoneName(i), Boolean(i.done), i.due || ''].map((v) => OH.csvCell(v)).join(','))).join('\n');
    must(csv === 'text,zone,done,due\nMilk,Cold,false,\nEggs,,true,2026-12-22' || csv.includes('Milk,Cold,false,') && csv.includes('Eggs,,true,2026-12-22'));
    return `2 items -> "${csv.split('\n').slice(1).join(' | ')}"`;
  });

  add(M, 'Export as plain text with ☐ / ☑ boxes', 'Good', ['Data'], 'helper', () => {
    const { c, list } = simple('Camp', ['Tent', 'Rope', 'Stove']);
    T.checkAction(c, { action: 'toggle-item', id: list.items[0].id });
    const rows = list.items.map((i) => `${i.done ? '☑' : '☐'} ${i.text}`);
    must(rows.join(' | ') === '☑ Tent | ☐ Rope | ☐ Stove');
    return `3 items, 1 done -> "${rows.join(' / ')}" (${rows.join('\n').length} chars)`;
  });

  add(M, 'Export all lists as one Markdown document', 'Good', ['Data'], 'helper', () => {
    const c = T.blankCheck();
    T.checkAction(c, { action: 'patch', fields: { title: 'Alpha' } });
    T.checkAction(c, { action: 'add-item', text: 'One' });
    T.checkAction(c, { action: 'new-simple' });
    T.checkAction(c, { action: 'patch', fields: { title: 'Beta' } });
    T.checkAction(c, { action: 'add-item', text: 'Two' });
    const md = c.lists.slice().reverse().map((l) => T.checklistMarkdown(l)).join('\n\n---\n\n');
    must((md.match(/^# /gm) || []).length === 2 && md.includes('# Alpha') && md.includes('- [ ] Two') && md.includes('---'));
    return `2 lists -> ${md.split('\n').length} Markdown lines with 2 headings and one "---" divider`;
  });

  add(M, 'Archive a list instead of deleting it', 'Good', ['Data'], 'helper', () => {
    const { c, list } = simple('Old', ['A', 'B']);
    T.checkAction(c, { action: 'new-simple' });
    const only = T.activeList(c);
    const archived = [];
    const at = c.lists.findIndex((l) => l.id === only.id);
    archived.push(c.lists.splice(at, 1)[0]);
    if (c.active === only.id) c.active = c.lists[0] ? c.lists[0].id : null;
    must(c.lists.length === 1 && archived.length === 1 && archived[0].items.length === 0 && T.activeList(c).id === list.id);
    return `2 lists -> archive the active empty one: open lists 1, archived 1 (restorable), active falls back to old list`;
  });

  /* ===================== Batch 6 (26-30) ===================== */

  add(M, 'Trash and restore for a deleted list', 'Good', ['Data'], 'helper', () => {
    const { c, list } = simple('Camp', ['Tent', 'Rope']);
    const snapshot = JSON.parse(JSON.stringify(list));
    T.checkAction(c, { action: 'new-simple' });
    const at = c.lists.findIndex((l) => l.id === list.id);
    c.lists.splice(at, 1);
    must(c.lists.length === 1 && !c.lists.some((l) => l.id === list.id));
    c.lists.splice(at, 0, snapshot);
    c.active = snapshot.id;
    must(c.lists.length === 2 && T.activeList(c).title === 'Camp' && T.activeList(c).items.length === 2);
    return `delete Camp (2 items) -> undo puts the same id, title and items back at index 1`;
  });

  add(M, 'Progress bar in the Saved lists clean view', 'Good', ['Look/Feel', 'QOL'], 'helper', () => {
    const { c, list } = simple('Chores', ['A', 'B', 'C', 'D', 'E']);
    const saved = T.checkAction(c, { action: 'save-clean' });
    T.checkAction(c, { action: 'toggle-clean', savedId: saved.id, itemId: list.items[0].id });
    T.checkAction(c, { action: 'toggle-clean', savedId: saved.id, itemId: list.items[1].id });
    const snap = c.saved.find((s) => s.id === saved.id);
    const map = c.cleanDone[saved.id] || {};
    const done = snap.list.items.filter((i) => (Object.prototype.hasOwnProperty.call(map, i.id) ? map[i.id] : i.done)).length;
    const pct = Math.round((done / snap.list.items.length) * 100);
    must(done === 2 && pct === 40);
    return `2 of 5 clean ticks -> ${pct}% bar beside "2/5 done" (clean view has the text count only)`;
  });

  add(M, 'Hide ticked items in the Saved lists clean view', 'Good', ['QOL'], 'helper', () => {
    const { c, list } = simple('Chores', ['A', 'B', 'C', 'D', 'E']);
    const saved = T.checkAction(c, { action: 'save-clean' });
    T.checkAction(c, { action: 'toggle-clean', savedId: saved.id, itemId: list.items[0].id });
    T.checkAction(c, { action: 'toggle-clean', savedId: saved.id, itemId: list.items[2].id });
    const snap = c.saved.find((s) => s.id === saved.id);
    const map = c.cleanDone[saved.id] || {};
    const shown = snap.list.items.filter((i) => !(Object.prototype.hasOwnProperty.call(map, i.id) ? map[i.id] : i.done));
    must(shown.length === 3 && `Show ${5 - shown.length} ticked` === 'Show 2 ticked');
    return `2 ticked of 5 -> 3 rows shown; toggle reads "Show 2 ticked" and ticks stay saved`;
  });

  add(M, 'Rename a saved list', 'Good', ['QOL'], 'helper', () => {
    const { c } = simple('Chores', ['A', 'B']);
    const saved = T.checkAction(c, { action: 'save-clean' });
    const snap = c.saved.find((s) => s.id === saved.id);
    const old = snap.list.title;
    snap.list.title = 'Weekend chores';
    snap.name = snap.list.title;
    must(old === 'Chores' && c.saved[0].name === 'Weekend chores' && c.saved[0].list.title === 'Weekend chores');
    return `rename "Chores" -> "Weekend chores" updates the saved name and its title (the open list stays "Chores")`;
  });

  add(M, '"Update saved copy" from the open list', 'Good', ['Data', 'QOL'], 'helper', () => {
    const { c, list } = simple('Chores', ['A', 'B']);
    const saved = T.checkAction(c, { action: 'save-clean' });
    const snap = c.saved.find((s) => s.id === saved.id);
    T.checkAction(c, { action: 'toggle-clean', savedId: saved.id, itemId: list.items[0].id });
    T.checkAction(c, { action: 'add-item', text: 'Windows' });
    T.checkAction(c, { action: 'toggle-item', id: list.items[0].id });
    snap.list = JSON.parse(JSON.stringify(list));
    delete c.cleanDone[saved.id];
    must(snap.list.items.length === 3 && snap.list.items[2].text === 'Windows' && !c.cleanDone[saved.id]);
    return `open list gains "Windows" and 1 tick -> update stores 3 items and clears 2 old clean ticks; name/id kept`;
  });

  /* ===================== Batch 7 (31-35) ===================== */

  add(M, 'Compare a saved list with the open list', 'Good', ['Data'], 'helper', () => {
    const { c, list } = simple('Chores', ['A', 'B']);
    const saved = T.checkAction(c, { action: 'save-clean' });
    const snap = c.saved.find((s) => s.id === saved.id);
    T.checkAction(c, { action: 'toggle-item', id: list.items[0].id });
    T.checkAction(c, { action: 'add-item', text: 'Windows' });
    const savedTexts = snap.list.items.map((i) => i.text);
    const added = list.items.filter((i) => !savedTexts.includes(i.text)).map((i) => i.text);
    const savedById = {};
    snap.list.items.forEach((i) => { savedById[i.text] = Boolean(i.done); });
    const changed = list.items.filter((i) => Object.prototype.hasOwnProperty.call(savedById, i.text) && savedById[i.text] !== Boolean(i.done)).map((i) => i.text);
    must(added.join(',') === 'Windows' && changed.join(',') === 'A');
    return `open vs saved -> 1 new item (Windows), 1 now ticked (A); "Update saved copy" can sit beside the count`;
  });

  add(M, 'Star a saved list to keep it on top', 'Good', ['Customization'], 'standalone', () => {
    const saved = [
      { name: 'Alpha', starred: false },
      { name: 'Beta', starred: false },
      { name: 'Zeta', starred: true },
    ];
    const order = saved.slice().sort((a, b) => Number(Boolean(b.starred)) - Number(Boolean(a.starred))).map((s) => s.name);
    must(order.join(',') === 'Zeta,Alpha,Beta');
    return `Zeta starred -> [${order.join(', ')}]; other saved lists keep their order`;
  });

  add(M, 'Fold zones in the Saved lists clean view', 'Good', ['Look/Feel', 'QOL'], 'helper', () => {
    const { c, list } = simple('Chores', ['']);
    list.items.pop();
    const z = T.checkAction(c, { action: 'add-zone', title: 'Kitchen', color: 'yellow' });
    T.checkAction(c, { action: 'add-item', text: 'Wipe counters', zone: z.id });
    T.checkAction(c, { action: 'add-item', text: 'Trash', zone: z.id });
    T.checkAction(c, { action: 'add-item', text: 'Hall' });
    const saved = T.checkAction(c, { action: 'save-clean' });
    const cleanFold = { [saved.id + ':' + z.id]: true };
    const snap = c.saved.find((s) => s.id === saved.id);
    const folded = Boolean(cleanFold[saved.id + ':' + snap.list.zones[0].id]);
    const visibleInZone = folded ? 0 : snap.list.items.filter((i) => i.zone === z.id).length;
    must(folded && visibleInZone === 0 && snap.list.items.filter((i) => i.zone === z.id).length === 2);
    return `fold Kitchen in clean view -> 2 items hidden, "0/2" count stays; saved zone order untouched`;
  });

  add(M, 'Copy saved-list progress as text ("4 of 9 done")', 'Meh/Ok', ['Data', 'QOL'], 'helper', () => {
    const { c, list } = simple('Chores', ['1', '2', '3', '4', '5', '6', '7', '8', '9']);
    const saved = T.checkAction(c, { action: 'save-clean' });
    [0, 1, 2, 3].forEach((i) => T.checkAction(c, { action: 'toggle-clean', savedId: saved.id, itemId: list.items[i].id }));
    const snap = c.saved.find((s) => s.id === saved.id);
    const map = c.cleanDone[saved.id] || {};
    const done = snap.list.items.filter((i) => map[i.id] === true).length;
    const text = `${done} of ${snap.list.items.length} done`;
    must(text === '4 of 9 done');
    return `4 ticks of 9 -> copy text "${text}" (the view already shows "4/9 done")`;
  });

  add(M, 'Sort saved lists by name or by most complete', 'Meh/Ok', ['Customization'], 'standalone', () => {
    const saved = [
      { name: 'Camp', done: 4, total: 8, created: 2 },
      { name: 'Alpha', done: 1, total: 2, created: 3 },
      { name: 'Bills', done: 5, total: 5, created: 1 },
    ];
    const pct = (s) => s.done / s.total;
    const byName = saved.slice().sort((a, b) => a.name.localeCompare(b.name)).map((s) => s.name).join(',');
    const byDone = saved.slice().sort((a, b) => pct(b) - pct(a)).map((s) => s.name).join(',');
    const byNew = saved.slice().sort((a, b) => b.created - a.created).map((s) => s.name).join(',');
    must(byName === 'Alpha,Bills,Camp' && byDone === 'Bills,Camp,Alpha' && byNew === 'Alpha,Camp,Bills');
    return `name [${byName}]; most complete [${byDone}]; newest [${byNew}]; small list, search already helps`;
  });

  /* ===================== Batch 8 (36-40) ===================== */

  add(M, 'Tree: fold all / expand all nodes', 'Good', ['Accessibility/Ease of use', 'QOL'], 'helper', () => {
    const { c, list } = makeTree();
    const walk = (nodes, open) => { nodes.forEach((n2) => { n2.open = open; walk(n2.kids || [], open); }); return (function count(ns) { return ns.reduce((sum, n2) => sum + 1 + count(n2.kids || []), 0); })(nodes); };
    const rawBefore = T.rawMaterials(list.nodes).map((r) => `${r.name} ${r.total}`).join(', ');
    const count = walk(list.nodes, false);
    must(count === 3 && list.nodes[0].open === false && list.nodes[0].kids[0].open === false);
    walk(list.nodes, true);
    const rawAfter = T.rawMaterials(list.nodes).map((r) => `${r.name} ${r.total}`).join(', ');
    must(list.nodes[0].open === true && rawAfter === rawBefore && rawBefore === 'Wood 2, Glue 3');
    return `3 nodes -> fold all closes 3, expand all reopens 3; raw totals stay "Wood 2, Glue 3"`;
  });

  add(M, 'Tree: duplicate a branch with its ingredients', 'Good', ['QOL'], 'helper', () => {
    const { c, list } = makeTree();
    let seq = 0;
    const makeId = () => 'dup_' + (seq += 1);
    list.nodes.push(cloneBranch(list.nodes[0], makeId));
    const raw = T.rawMaterials(list.nodes).map((r) => `${r.name} ${r.total}`).join(', ');
    must(list.nodes.length === 2 && list.nodes[1].id !== list.nodes[0].id && list.nodes[1].kids[0].id !== list.nodes[0].kids[0].id && raw === 'Wood 4, Glue 6');
    return `duplicate Plank branch -> 2 roots with fresh ids; raw materials double to ${raw}`;
  });

  add(M, 'Tree: search nodes by name', 'Good', ['Accessibility/Ease of use'], 'helper', () => {
    const { list, c } = makeTree();
    const root2 = T.checkAction(c, { action: 'add-node', name: 'Table', qty: 1 });
    T.checkAction(c, { action: 'add-node', name: 'Wood', qty: 4, parentId: root2.id });
    const found = [];
    const walk = (nodes, path) => {
      (nodes || []).forEach((n2) => {
        const p = path.concat(n2.name);
        if (n2.name.toLowerCase().includes('wood')) found.push(p.join(' > '));
        walk(n2.kids, p);
      });
    };
    walk(list.nodes, []);
    must(found.join(' | ') === 'Plank > Wood | Table > Wood');
    return `query "wood" -> ${found.length} matches with paths: [${found.join(', ')}]`;
  });

  add(M, 'Tree: raw materials gathered progress ("1 of 2")', 'Good', ['QOL', 'Look/Feel'], 'helper', () => {
    const { c, list } = makeTree();
    T.checkAction(c, { action: 'toggle-raw', name: 'Wood' });
    const raw = T.rawMaterials(list.nodes);
    const gathered = raw.filter((r) => Core.rawDoneOn(list, r.name)).length;
    must(raw.length === 2 && gathered === 1 && Core.rawDoneOn(list, 'Wood') === true && Core.rawDoneOn(list, 'Glue') === false);
    return `${gathered} of ${raw.length} raw materials gathered (Wood ticked) -> header "1 of 2 gathered · 50%"`;
  });

  add(M, 'Tree: raw material prices and total cost', 'Good', ['QOL'], 'helper', () => {
    const { list } = makeTree();
    const prices = { Wood: 3, Glue: 2 };
    const raw = T.rawMaterials(list.nodes);
    const rows = raw.map((r) => ({ name: r.name, total: r.total, cost: r.total * (prices[r.name] || 0) }));
    const total = rows.reduce((n2, r) => n2 + r.cost, 0);
    must(rows[0].cost === 6 && rows[1].cost === 6 && total === 12);
    return `Wood 2×$3 + Glue 3×$2 = $${total.toFixed(2)}; prices kept in a small raw-name map`;
  });

  /* ===================== Batch 9 (41-45) ===================== */

  add(M, '"Send raw materials to a simple checklist"', 'Great', ['Integration', 'QOL'], 'helper', () => {
    const { c, list } = makeTree();
    const raw = T.rawMaterials(list.nodes);
    const made = T.checkAction(c, { action: 'new-simple' });
    T.checkAction(c, { action: 'patch', fields: { title: 'Plank materials' } });
    raw.forEach((r) => T.checkAction(c, { action: 'add-item', text: `${r.name} × ${Core.fmtNum(r.total, 2)}` }));
    const target = c.lists.find((l) => l.id === made.id);
    must(target.items.length === 2 && target.items.map((i) => i.text).join(', ') === 'Wood × 2, Glue × 3');
    return `Plank tree -> new list "Plank materials" with 2 items (Wood × 2, Glue × 3) to tick while gathering`;
  });

  add(M, '"Send the checklist to Notes as Markdown"', 'Great', ['Integration', 'Data'], 'helper', () => {
    const { c, list } = simple('Camp', ['Tent', 'Rope']);
    T.checkAction(c, { action: 'toggle-item', id: list.items[0].id });
    const md = T.checklistMarkdown(T.activeList(c));
    const note = S.normalizeNote({ title: 'Camp', blocks: [{ id: 't1', type: 'text', text: md }] });
    must(md === '# Camp\n- [x] Tent\n- [ ] Rope' && note.blocks[0].text.length > 20);
    return `list -> Markdown "${md.replace(/\n/g, ' | ')}" (${md.length} chars) fits one note block`;
  });

  add(M, 'Sum numbers in ticked items with Calc', 'Good', ['Integration'], 'standalone', () => {
    const items = [
      { text: '12 planks', done: true },
      { text: '8 nails', done: true },
      { text: '5 rope', done: false },
      { text: '2 paint', done: true },
      { text: 'no number', done: true },
    ];
    const nums = items.filter((i) => i.done).map((i) => { const m = /\d+(?:\.\d+)?/.exec(i.text); return m ? Number(m[0]) : null; }).filter((v) => v !== null);
    const total = nums.reduce((a, b) => a + b, 0);
    must(total === 22 && nums.length === 3);
    return `ticked items carry 12, 8, 2 -> total ${total}; unticked "5 rope" and text-only items ignored`;
  });

  add(M, 'Create reminders for items due today', 'Good', ['Integration', 'Notifications'], 'helper', () => {
    const { c, list } = simple('Errands', ['Post letter', 'Buy stamps', 'Call', 'Later']);
    T.checkAction(c, { action: 'set-due', id: list.items[0].id, due: '2026-12-21' });
    T.checkAction(c, { action: 'set-due', id: list.items[1].id, due: '2026-12-21' });
    T.checkAction(c, { action: 'set-due', id: list.items[2].id, due: '2026-12-21' });
    T.checkAction(c, { action: 'set-due', id: list.items[3].id, due: '2026-12-22' });
    T.checkAction(c, { action: 'toggle-item', id: list.items[2].id });
    const todayIso = dayStr(now);
    const due = list.items.filter((i) => !i.done && i.due === todayIso);
    const rems = due.map((i) => S.normalizeReminder({ text: i.text, due: new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0).toISOString(), delivery: 'time' }));
    must(rems.length === 2 && rems[0].text === 'Post letter' && rems[1].text === 'Buy stamps');
    return `4 due items (1 done, 1 tomorrow) -> ${rems.length} reminders today at 12:00; done and later items skipped`;
  });

  add(M, 'List tags (#camping) with filter chips', 'Good', ['Customization', 'Integration'], 'standalone', () => {
    const lists = [
      { title: 'Camping #trip #outdoor', note: 'Pack #trip' },
      { title: 'Bills', note: 'Rent' },
      { title: 'Study plan #outdoor', note: '' },
    ];
    const tagsOf = (l) => [...new Set((`${l.title} ${l.note}`.match(/#[a-z0-9_]+/gi) || []).map((t) => t.slice(1).toLowerCase()))];
    const all = [...new Set(lists.flatMap(tagsOf))];
    const trip = lists.filter((l) => tagsOf(l).includes('trip')).map((l) => l.title);
    must(all.sort().join(',') === 'outdoor,trip' && trip.length === 1 && trip[0].startsWith('Camping'));
    return `3 lists -> tags [${all.join(', ')}]; chip "#trip" -> 1 list (Camping), "#outdoor" -> 2`;
  });

  /* ===================== Batch 10 (46-50) ===================== */

  add(M, '"Mark all done" with one undo', 'Good', ['QOL'], 'helper', () => {
    const { c, list } = simple('Jobs', ['A', 'B', 'C']);
    T.checkAction(c, { action: 'toggle-item', id: list.items[0].id });
    const snapshot = JSON.parse(JSON.stringify(list.items));
    list.items.filter((i) => !i.done).forEach((i) => T.checkAction(c, { action: 'toggle-item', id: i.id }));
    must(list.items.filter((i) => i.done).length === 3);
    list.items = snapshot;
    must(list.items.filter((i) => i.done).length === 1);
    return `3 items (1 done) -> Mark all done = 3/3; undo restores 1/3 with a 1-slot snapshot`;
  });

  add(M, 'Ticking an item deletes it right away', 'Worse', ['Data', 'QOL'], 'helper', () => {
    const { c, list } = simple('Shop', ['Milk', 'Eggs', 'Bread']);
    T.checkAction(c, { action: 'toggle-item', id: list.items[0].id });
    T.checkAction(c, { action: 'del-item', id: list.items[0].id });
    const after = list.items.map((i) => i.text).join(',');
    must(after === 'Eggs,Bread' && !c.lists.some((l) => l.items && l.items.some((i) => i.text === 'Milk')));
    return `tick Milk -> list 3 -> 2 items, text gone; no undo copy kept; auto-clear-all or manual delete is safer`;
  });

  add(M, '"Delete all done items" button', 'Good', ['QOL'], 'helper', () => {
    const { c, list } = simple('Jobs', ['A', 'B', 'C', 'D']);
    T.checkAction(c, { action: 'toggle-item', id: list.items[0].id });
    T.checkAction(c, { action: 'toggle-item', id: list.items[2].id });
    list.items.filter((i) => i.done).slice().forEach((i) => T.checkAction(c, { action: 'del-item', id: i.id }));
    must(list.items.map((i) => i.text).join(',') === 'B,D');
    return `4 items, 2 done -> removed 2 done (A, C), 2 open left (B, D) in one click`;
  });

  add(M, 'Weekly auto-reset for a repeating list', 'Good', ['Customization', 'Notifications'], 'helper', () => {
    const { c, list } = simple('Cleaning', ['Mop', 'Dust', 'Trash']);
    T.checkAction(c, { action: 'toggle-item', id: list.items[0].id });
    T.checkAction(c, { action: 'toggle-item', id: list.items[2].id });
    list.lastReset = '2026-12-14';
    const due = now.getTime() - Date.parse(list.lastReset + 'T00:00:00') >= 7 * 86400000;
    let cleared = 0;
    if (due) {
      list.items.filter((i) => i.done).forEach((i) => { T.checkAction(c, { action: 'toggle-item', id: i.id }); cleared += 1; });
      list.lastReset = dayStr(now);
    }
    must(due && cleared === 2 && list.items.every((i) => !i.done) && list.items.length === 3 && list.lastReset === '2026-12-21');
    return `last reset Mon Dec 14 -> on Mon Dec 21 10:00: ${cleared} ticks cleared, 3 texts kept, lastReset 2026-12-21`;
  });

  add(M, 'Share a list as a link that carries its text', 'Worse', ['Security', 'Data'], 'standalone', () => {
    const items = Array.from({ length: 20 }, (_, i) => `Task number ${i + 1} with a short note`);
    const payload = Buffer.from(JSON.stringify({ title: 'Private list', items }), 'utf8').toString('base64');
    const link = 'overlay://list?d=' + payload;
    const decoded = JSON.parse(Buffer.from(payload, 'base64').toString('utf8'));
    must(link.length > 900 && decoded.items.length === 20 && decoded.items[0] === 'Task number 1 with a short note');
    return `20 items -> ${link.length}-char link; base64 decodes to plain text, so anyone with the link reads the list; rejected`;
  });
};
