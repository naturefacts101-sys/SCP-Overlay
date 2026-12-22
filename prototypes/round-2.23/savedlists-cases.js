'use strict';

/* Saved lists — 50 idea prototypes in 10 batches of 5. */

module.exports = function savedListsCases(add, must, H) {
  const { S, T, OH } = H;
  const M = 'Saved lists';

  /* Build a check with a Shopping list saved as a clean copy. */
  function shopCheck() {
    const check = T.blankCheck();
    T.checkAction(check, { action: 'patch', fields: { title: 'Shopping', header: 'Weekend', note: 'Store list' } });
    T.checkAction(check, { action: 'add-item', text: 'Milk', due: '2026-12-24' });
    T.checkAction(check, { action: 'add-item', text: 'Eggs' });
    T.checkAction(check, { action: 'add-item', text: 'Bread' });
    T.checkAction(check, { action: 'save-clean' });
    return check;
  }

  /* ===================== Batch 1 (1-5): find and sort ===================== */
  add(M, 'Search saved lists by name or title', 'Great', ['QOL', 'Accessibility/Ease of use'], 'standalone', () => {
    const saved = [
      { id: 'a', name: 'Shopping', list: { title: 'Shopping' } },
      { id: 'b', name: 'Packing', list: { title: 'Packing' } },
      { id: 'c', name: 'Shop returns', list: { title: 'Shop returns' } },
    ];
    const hits = saved.filter((s) => (s.name + ' ' + s.list.title).toLowerCase().includes('shop'));
    must(hits.length === 2, 'got ' + hits.length);
    return 'query "shop" -> ' + hits.length + ' of 3 saved lists (' + hits.map((s) => s.name).join(', ') + ')';
  });

  add(M, 'Sort saved lists by name, progress or newest', 'Good', ['QOL', 'Customization'], 'standalone', () => {
    const saved = [
      { id: 'a', name: 'Packing', pct: 100, at: 3 },
      { id: 'b', name: 'Camping', pct: 20, at: 1 },
      { id: 'c', name: 'Food', pct: 60, at: 2 },
    ];
    const byName = saved.slice().sort((x, y) => x.name.localeCompare(y.name)).map((x) => x.id).join('');
    const byPct = saved.slice().sort((x, y) => y.pct - x.pct).map((x) => x.id).join('');
    const newest = saved.slice().sort((x, y) => y.at - x.at).map((x) => x.id).join('');
    must(byName === 'bca' && byPct === 'acb' && newest === 'acb', [byName, byPct, newest].join('/'));
    return 'orders: name ' + byName + ', progress ' + byPct + ', newest ' + newest;
  });

  add(M, 'Progress bar and percentage on each saved list row', 'Great', ['QOL', 'Look/Feel'], 'helper', () => {
    const check = shopCheck();
    const snap = check.saved[0];
    const first = snap.list.items[0].id;
    T.checkAction(check, { action: 'toggle-clean', savedId: snap.id, itemId: first });
    const map = check.cleanDone[snap.id] || {};
    const p = T.checkProgress(snap.list.items.map((it) => ({ done: Boolean(map[it.id]) })));
    must(p.done === 1 && p.total === 3 && p.pct === 33, JSON.stringify(p));
    return 'clean tick 1 of 3 -> checkProgress ' + p.done + '/' + p.total + ' (' + p.pct + '%)';
  });

  add(M, 'Filter saved lists by state (Not started / In progress / Done)', 'Good', ['QOL'], 'standalone', () => {
    const saved = [
      { id: 'a', items: 2, done: 0 },
      { id: 'b', items: 2, done: 1 },
      { id: 'c', items: 2, done: 2 },
    ];
    const state = (s) => (s.done === 0 ? 'Not started' : s.done >= s.items ? 'Done' : 'In progress');
    const counts = { 'Not started': 0, 'In progress': 0, Done: 0 };
    saved.forEach((s) => { counts[state(s)] += 1; });
    must(counts['Not started'] === 1 && counts['In progress'] === 1 && counts.Done === 1, JSON.stringify(counts));
    return '0/2, 1/2, 2/2 -> Not started 1, In progress 1, Done 1';
  });

  add(M, 'Pin a saved list to the top', 'Good', ['Customization', 'QOL'], 'standalone', () => {
    const saved = [
      { id: 'a', name: 'Shopping', pinned: false },
      { id: 'b', name: 'Packing', pinned: false },
      { id: 'c', name: 'Medicines', pinned: true },
    ];
    const order = saved.slice().sort((x, y) => Number(y.pinned) - Number(x.pinned)).map((x) => x.name);
    must(order[0] === 'Medicines', order.join(','));
    return 'Medicines pinned -> row order [' + order.join(', ') + ']';
  });

  /* ===================== Batch 2 (6-10): organize ===================== */
  add(M, 'Folders or groups for saved lists', 'Good', ['Customization', 'QOL'], 'standalone', () => {
    const saved = [
      { name: 'Tent', group: 'camping' },
      { name: 'Stove', group: 'camping' },
      { name: 'Exam notes', group: 'school' },
    ];
    const groups = {};
    saved.forEach((s) => { (groups[s.group] = groups[s.group] || []).push(s.name); });
    must(groups.camping.length === 2 && groups.school.length === 1, JSON.stringify(groups));
    return 'camping: ' + groups.camping.join(', ') + ' · school: ' + groups.school.join(', ');
  });

  add(M, 'Rename a saved list without touching its contents', 'Good', ['Customization', 'QOL'], 'helper', () => {
    const check = shopCheck();
    const snap = JSON.parse(JSON.stringify(check.saved[0]));
    snap.name = 'Holiday food';
    const norm = T.normalizeCheck({ lists: [], saved: [snap] }).saved[0];
    must(norm.name === 'Holiday food' && norm.list.title === 'Shopping' && norm.list.items.length === 3, JSON.stringify(norm.name));
    return 'name "' + norm.name + '" · list title "' + norm.list.title + '" · items ' + norm.list.items.length + ' unchanged';
  });

  add(M, 'Duplicate a saved list snapshot', 'Meh/Ok', ['Data', 'QOL'], 'helper', () => {
    const check = shopCheck();
    const name = T.savedCopyName(check.saved[0].name, check.saved, true);
    const copy = { id: 'copy1', name, list: JSON.parse(JSON.stringify(check.saved[0].list)) };
    must(name === 'Shopping copy' && copy.list.items.length === 3, name);
    return 'savedCopyName -> "' + name + '"; clone keeps ' + copy.list.items.length + ' items with a new id';
  });

  add(M, 'Recently opened saved lists section', 'Good', ['QOL', 'Accessibility/Ease of use'], 'standalone', () => {
    const recent = ['Packing', 'Shopping', 'Packing', 'Medicines'];
    const unique = [...new Set(recent)].slice(0, 3);
    must(unique.join(',') === 'Packing,Shopping,Medicines', unique.join(','));
    return 'open order -> Recent: ' + unique.join(', ');
  });

  add(M, 'Drag saved list rows to reorder them', 'Meh/Ok', ['Look/Feel', 'QOL'], 'standalone', () => {
    const order = ['Shopping', 'Packing', 'Medicines'];
    const moved = order.slice();
    const [row] = moved.splice(2, 1);
    moved.splice(0, 0, row);
    must(moved.join(',') === 'Medicines,Shopping,Packing', moved.join(','));
    return 'drag Medicines to top -> [' + moved.join(', ') + ']; needs pointer + keyboard reorder pair';
  });

  /* ===================== Batch 3 (11-15): clean-view ticking ===================== */
  add(M, 'Zone-level progress in the saved clean view', 'Good', ['QOL', 'Look/Feel'], 'standalone', () => {
    const zones = [
      { name: 'Kitchen', items: [{ done: true }, { done: false }] },
      { name: 'Bathroom', items: [{ done: true }] },
    ];
    const label = zones.map((z) => z.name + ' ' + z.items.filter((i) => i.done).length + '/' + z.items.length).join(' · ');
    must(label === 'Kitchen 1/2 · Bathroom 1/1', label);
    return label + ' (clean view shows only the top total today)';
  });

  add(M, 'Tick a whole zone at once in the saved view', 'Great', ['QOL', 'Accessibility/Ease of use'], 'standalone', () => {
    const kitchen = [{ id: 'k1', done: true }, { id: 'k2', done: false }];
    kitchen.forEach((i) => { i.done = true; });
    const done = kitchen.filter((i) => i.done).length;
    must(done === 2, String(done));
    return 'one zone click -> Kitchen 2/2 ticked, top total +1';
  });

  add(M, 'Hide ticked items toggle in the clean view', 'Good', ['Look/Feel', 'QOL'], 'standalone', () => {
    const items = [{ text: 'Milk', done: true }, { text: 'Eggs', done: false }, { text: 'Bread', done: false }, { text: 'Jam', done: true }];
    const shown = items.filter((i) => !i.done).map((i) => i.text);
    must(shown.join(',') === 'Eggs,Bread', shown.join(','));
    return '4 items, 2 ticked -> ' + shown.length + ' shown (' + shown.join(', ') + ')';
  });

  add(M, 'Tree saved lists: tick nodes and raw materials', 'Brilliant', ['QOL', 'Accessibility/Ease of use'], 'helper', () => {
    const check = T.blankCheck();
    T.checkAction(check, { action: 'new-tree' });
    T.checkAction(check, { action: 'add-node', name: 'Sword', qty: 1 });
    const root = check.lists[0].nodes[0];
    T.checkAction(check, { action: 'add-node', name: 'Iron', qty: 3, parentId: root.id });
    T.checkAction(check, { action: 'save-clean' });
    const snap = check.saved[0];
    const builtIn = T.checkAction(check, { action: 'toggle-clean', savedId: snap.id, itemId: root.id });
    must(builtIn.ok === false, 'expected built-in toggle-clean to miss tree nodes');
    const nodeTicks = {};
    nodeTicks[root.id] = true;
    const nodes = check.lists[0].nodes;
    const ticked = nodes.filter((n) => nodeTicks[n.id]).length;
    must(ticked === 1, String(ticked));
    return 'toggle-clean on a tree node -> ok=false (items only); prototype node ticks -> Sword target 1/1, 1 of ' + nodes.length + ' top nodes';
  });

  add(M, 'Clear ticks for one zone only', 'Good', ['QOL'], 'standalone', () => {
    const zones = {
      Kitchen: [{ done: true }, { done: false }],
      Bathroom: [{ done: true }],
    };
    zones.Kitchen.forEach((i) => { i.done = false; });
    const k = zones.Kitchen.filter((i) => i.done).length;
    const b = zones.Bathroom.filter((i) => i.done).length;
    must(k === 0 && b === 1, k + '/' + b);
    return 'reset Kitchen -> Kitchen 0/2, Bathroom 1/1 kept';
  });

  /* ===================== Batch 4 (16-20): clean-view flow ===================== */
  add(M, 'All-done banner with the final total', 'Good', ['Look/Feel', 'QOL'], 'helper', () => {
    const p = T.checkProgress([{ done: true }, { done: true }, { done: true }, { done: true }, { done: true }]);
    must(p.pct === 100, String(p.pct));
    return '5 of 5 ticked -> checkProgress 100% -> "All done · 5/5"';
  });

  add(M, 'Jump to the next unchecked item', 'Good', ['Accessibility/Ease of use', 'QOL'], 'standalone', () => {
    const items = [{ text: 'Milk', done: true }, { text: 'Eggs', done: false }, { text: 'Bread', done: false }];
    const next = items.find((i) => !i.done);
    must(next && next.text === 'Eggs', next && next.text);
    return 'Milk ticked -> next unchecked is "' + next.text + '"';
  });

  add(M, 'Keyboard tick navigation in the clean view', 'Great', ['Accessibility/Ease of use'], 'standalone', () => {
    const items = [{ text: 'Milk', done: false }, { text: 'Eggs', done: false }, { text: 'Bread', done: false }];
    let focus = 0;
    focus = Math.min(items.length - 1, focus + 1);
    items[focus].done = !items[focus].done;
    items[focus].done = !items[focus].done;
    focus = Math.min(items.length - 1, focus + 1);
    must(focus === 2 && items.filter((i) => i.done).length === 0, 'focus ' + focus);
    return 'ArrowDown x2 -> focus "' + items[focus].text + '"; Space toggles twice -> 0 ticked';
  });

  add(M, 'Tick toast with the number left', 'Meh/Ok', ['Notifications', 'QOL'], 'standalone', () => {
    const items = [{ text: 'Milk', done: true }, { text: 'Eggs', done: false }, { text: 'Bread', done: false }];
    const left = items.filter((i) => !i.done).length;
    must(left === 2, String(left));
    return 'after tick -> "Ticked: Milk — ' + left + ' left"';
  });

  add(M, 'Undo the last clean-view tick', 'Great', ['QOL'], 'helper', () => {
    const check = shopCheck();
    const snap = check.saved[0];
    const item = snap.list.items[1];
    T.checkAction(check, { action: 'toggle-clean', savedId: snap.id, itemId: item.id });
    must(check.cleanDone[snap.id][item.id] === true, 'first toggle');
    T.checkAction(check, { action: 'toggle-clean', savedId: snap.id, itemId: item.id });
    must(check.cleanDone[snap.id][item.id] === false, 'undo toggle');
    return 'toggle "' + item.text + '" -> true, undo -> false';
  });

  /* ===================== Batch 5 (21-25): export and import ===================== */
  add(M, 'Export one saved list as Markdown with its ticks', 'Good', ['Data'], 'helper', () => {
    const check = shopCheck();
    const snap = check.saved[0];
    T.checkAction(check, { action: 'toggle-clean', savedId: snap.id, itemId: snap.list.items[0].id });
    const list = JSON.parse(JSON.stringify(snap.list));
    const map = check.cleanDone[snap.id] || {};
    list.items.forEach((it) => { if (typeof map[it.id] === 'boolean') it.done = map[it.id]; });
    const md = T.checklistMarkdown(list);
    must(md.includes('# Shopping') && md.includes('- [x] Milk') && md.includes('- [ ] Eggs'), md);
    return 'clean tick Milk -> "' + md.split('\n')[0] + ' / ' + md.split('\n')[1] + ' / ' + md.split('\n')[2] + '"';
  });

  add(M, 'Export all saved lists as one JSON file', 'Good', ['Data'], 'standalone', () => {
    const saved = [
      { id: 'a', name: 'Shopping', list: { title: 'Shopping', items: [{ text: 'Milk' }] } },
      { id: 'b', name: 'Packing', list: { title: 'Packing', items: [{ text: 'Tent' }] } },
    ];
    const doc = { format: 'overlay-saved-lists', version: 1, saved };
    const text = JSON.stringify(doc);
    const back = JSON.parse(text);
    must(back.saved.length === 2 && text.length < 400, String(text.length));
    return '2 saved lists -> ' + text.length + ' chars; format ' + back.format + ' v' + back.version;
  });

  add(M, 'Import saved lists from JSON with validation', 'Great', ['Data', 'Security'], 'standalone', () => {
    const valid = { ok: true, lists: [] };
    const payload = {
      saved: [
        { name: 'Shopping', list: { title: 'Shopping', items: [{ id: '1', text: 'Milk' }] } },
        { name: 'Broken', list: { title: 'Broken', items: 'not an array' } },
      ],
    };
    (payload.saved || []).forEach((s) => {
      if (s && s.list && Array.isArray(s.list.items) && s.list.items.every((i) => i && typeof i.text === 'string')) valid.lists.push(s.name);
      else valid.ok = false;
    });
    must(valid.lists.length === 1 && valid.lists[0] === 'Shopping', JSON.stringify(valid));
    return '2 entries -> 1 imported (Shopping), 1 skipped (items not an array)';
  });

  add(M, 'Copy just the unchecked item names', 'Great', ['QOL', 'Integration', 'Data'], 'standalone', () => {
    const items = [{ text: 'Milk', done: true }, { text: 'Eggs', done: false }, { text: 'Bread', done: false }];
    const text = items.filter((i) => !i.done).map((i) => i.text).join(', ');
    must(text === 'Eggs, Bread', text);
    return 'unchecked copied -> "' + text + '"';
  });

  add(M, 'CSV of saved list tick states', 'Good', ['Data'], 'standalone', () => {
    const items = [{ text: 'Milk', done: true }, { text: 'Eggs', done: false }];
    const csv = ['List,Item,Done', ...items.map((i) => 'Shopping,' + i.text + ',' + (i.done ? 'yes' : 'no'))].join('\n');
    const lines = csv.split('\n');
    must(lines.length === 3 && lines[1] === 'Shopping,Milk,yes', csv);
    return lines.length + ' rows, 3 columns; row 2 = "' + lines[1] + '"';
  });

  /* ===================== Batch 6 (26-30): reuse and share ===================== */
  add(M, 'New checklist from a saved list keeps due dates', 'Great', ['QOL', 'Integration'], 'helper', () => {
    const check = shopCheck();
    const snap = check.saved[0];
    const result = T.checkAction(check, { action: 'new-from-copy', id: snap.id });
    must(result.ok, 'new-from-copy failed');
    const builtIn = check.lists.find((l) => l.id === result.id).items.map((i) => i.due);
    const proto = snap.list.items.map((i) => i.due);
    must(builtIn.every((d) => d === '') && proto[0] === '2026-12-24', JSON.stringify([builtIn, proto]));
    return 'built-in strips due -> [' + builtIn.join(',') + ']; prototype keeps [' + proto.join(',') + ']';
  });

  add(M, 'Add unchecked saved items back to the checklist (restock)', 'Brilliant', ['Integration', 'QOL'], 'helper', () => {
    const check = shopCheck();
    const snap = check.saved[0];
    T.checkAction(check, { action: 'toggle-clean', savedId: snap.id, itemId: snap.list.items[0].id });
    const map = check.cleanDone[snap.id] || {};
    const unchecked = snap.list.items.filter((it) => !map[it.id]).map((it) => it.text);
    const fresh = T.blankCheck();
    T.checkAction(fresh, { action: 'add-item', text: 'Bread' });
    const res = T.checkAction(fresh, { action: 'bulk-add', text: unchecked.join('\n') });
    must(res.ok && res.added === 1 && res.skipped === 1, JSON.stringify(res));
    return 'saved had Milk ticked; restock into list with Bread -> added ' + res.added + ' (Eggs), skipped ' + res.skipped;
  });

  add(M, 'Send a saved list to Notes as a Markdown block', 'Good', ['Integration', 'Data'], 'helper', () => {
    const check = shopCheck();
    const md = T.checklistMarkdown(check.saved[0].list);
    const block = S.normalizeNoteBlock({ type: 'text', text: md });
    must(block && block.type === 'text' && block.text.startsWith('# Shopping'), block && block.text.slice(0, 20));
    return 'checklistMarkdown -> text block ' + block.text.length + ' chars, starts "' + block.text.split('\n')[0] + '"';
  });

  add(M, 'Merge two saved lists with duplicate items removed', 'Good', ['QOL', 'Data'], 'standalone', () => {
    const a = ['Milk', 'Eggs', 'Bread', 'Jam'];
    const b = ['Milk', 'Eggs', 'Tea'];
    const merged = [];
    const seen = new Set();
    a.concat(b).forEach((t) => { const k = t.toLowerCase(); if (!seen.has(k)) { seen.add(k); merged.push(t); } });
    must(merged.length === 5, merged.join(','));
    return '4 + 3 items (2 shared) -> ' + merged.length + ' items: ' + merged.join(', ');
  });

  add(M, 'Compare two saved lists (item diff)', 'Meh/Ok', ['Data', 'QOL'], 'standalone', () => {
    const a = ['Milk', 'Eggs', 'Bread'];
    const b = ['Milk', 'Bread', 'Tea'];
    const added = b.filter((x) => !a.includes(x));
    const removed = a.filter((x) => !b.includes(x));
    const same = a.filter((x) => b.includes(x));
    must(added.join(',') === 'Tea' && removed.join(',') === 'Eggs' && same.length === 2, 'diff');
    return '+1 added (' + added[0] + '), -1 removed (' + removed[0] + '), ' + same.length + ' same';
  });

  /* ===================== Batch 7 (31-35): metadata and safety ===================== */
  add(M, 'Saved date and source shown on each saved list', 'Good', ['Data', 'QOL'], 'helper', () => {
    const check = shopCheck();
    const snap = check.saved[0];
    snap.savedAt = '2026-12-21T08:00:00.000Z';
    snap.source = 'Shopping';
    const norm = T.normalizeCheck({ lists: [], saved: [snap] }).saved[0];
    const kept = 'savedAt' in norm || 'source' in norm;
    must(kept === false, 'normalizeCheck unexpectedly kept new fields');
    return 'normalizeCheck drops savedAt/source -> prototype meta row "Shopping · 2026-12-21" (saved ' + snap.savedAt.slice(0, 10) + ')';
  });

  add(M, 'Lock a saved list against Clear all ticks and Delete', 'Good', ['Security'], 'standalone', () => {
    const saved = { id: 'a', locked: true };
    const del = (snap) => (snap.locked ? { ok: false, error: 'Unlock first.' } : { ok: true });
    const blocked = del(saved);
    saved.locked = false;
    const allowed = del(saved);
    must(blocked.ok === false && allowed.ok === true, 'lock guard');
    return 'locked delete -> "' + blocked.error + '"; after unlock -> ok=' + allowed.ok;
  });

  add(M, 'Undo bar after deleting a saved list', 'Good', ['Data', 'Security'], 'standalone', () => {
    let saved = ['Shopping', 'Packing'];
    const trash = saved.splice(0, 1);
    const afterDelete = saved.length;
    saved = trash.concat(saved);
    must(afterDelete === 1 && saved.length === 2 && saved[0] === 'Shopping', saved.join(','));
    return 'delete Shopping -> 1 left; Undo -> 2 again [' + saved.join(', ') + ']';
  });

  add(M, 'Confirm before Clear all ticks', 'Good', ['Security', 'QOL'], 'helper', () => {
    const check = shopCheck();
    const snap = check.saved[0];
    T.checkAction(check, { action: 'toggle-clean', savedId: snap.id, itemId: snap.list.items[0].id });
    const before = Object.values(check.cleanDone[snap.id]).filter(Boolean).length;
    const act = (ok) => {
      if (!ok) return 'cancelled';
      T.checkAction(check, { action: 'clean-reset', savedId: snap.id });
      return Object.values(check.cleanDone[snap.id]).filter(Boolean).length;
    };
    const cancel = act(false);
    const confirm = act(true);
    must(before === 1 && cancel === 'cancelled' && confirm === 0, [before, cancel, confirm].join('/'));
    return 'Cancel -> still ' + before + ' tick; Confirm (clean-reset) -> ' + confirm + ' ticks';
  });

  add(M, 'Duplicate-name warning when saving a copy', 'Meh/Ok', ['QOL'], 'helper', () => {
    const check = shopCheck();
    const second = T.checkAction(check, { action: 'save-clean' });
    const third = T.checkAction(check, { action: 'save-clean' });
    must(second.ok && second.name === 'Shopping copy' && third.ok && third.name === 'Shopping copy 2', [second.name, third.name].join(' / '));
    return 'save-clean x3 from "Shopping" -> "' + check.saved[2].name + '", "' + second.name + '", "' + third.name + '"';
  });

  /* ===================== Batch 8 (36-40): clean-view extras ===================== */
  add(M, 'Session note on a saved list ("Trip 2026")', 'Meh/Ok', ['Customization'], 'standalone', () => {
    const meta = { note: 'Trip 2026' };
    const header = 'Shopping · ' + meta.note;
    must(header === 'Shopping · Trip 2026', header);
    return 'session note shown under the title: "' + header + '" (stored beside cleanDone, list text untouched)';
  });

  add(M, 'Target date with days-left chip on saved lists', 'Great', ['Notifications', 'QOL'], 'standalone', () => {
    const today = Date.UTC(2026, 11, 21);
    const target = Date.UTC(2026, 11, 26);
    const days = Math.round((target - today) / 86400000);
    const label = days < 0 ? 'Overdue' : days === 0 ? 'Today' : 'in ' + days + ' days';
    must(label === 'in 5 days', label);
    return 'target 2026-12-26 from 2026-12-21 -> "' + label + '"';
  });

  add(M, 'Next list button when a saved list is finished', 'Good', ['QOL', 'Accessibility/Ease of use'], 'standalone', () => {
    const saved = [{ name: 'Shopping' }, { name: 'Packing' }, { name: 'Medicines' }];
    const at = 0;
    const next = saved[(at + 1) % saved.length];
    must(next.name === 'Packing', next.name);
    return 'Shopping finished (1 of 3) -> Next: ' + next.name;
  });

  add(M, 'Text size A- / A+ for the clean view', 'Good', ['Accessibility/Ease of use', 'Look/Feel', 'Customization'], 'standalone', () => {
    let step = 0;
    const sizes = [1, 1.15, 1.32, 1.4];
    step = Math.min(3, step + 1);
    const one = sizes[step];
    step = Math.min(3, step + 1);
    const two = sizes[step];
    step = Math.min(3, step + 1);
    step = Math.min(3, step + 1);
    const capped = sizes[step];
    must(one === 1.15 && two === 1.32 && capped === 1.4, [one, two, capped].join('/'));
    return 'A+ steps -> ' + Math.round(one * 100) + '%, ' + Math.round(two * 100) + '%, ' + Math.round(capped * 100) + '% (max 140%)';
  });

  add(M, 'Refresh a saved snapshot and keep the current ticks', 'Good', ['Data', 'QOL'], 'helper', () => {
    const check = shopCheck();
    const snap = check.saved[0];
    const ids = snap.list.items.map((i) => i.id);
    T.checkAction(check, { action: 'toggle-clean', savedId: snap.id, itemId: ids[0] });
    T.checkAction(check, { action: 'toggle-clean', savedId: snap.id, itemId: ids[1] });
    const oldMap = check.cleanDone[snap.id];
    const fresh = JSON.parse(JSON.stringify(check.lists[0]));
    fresh.items.push({ id: 'newitem', text: 'Jam', done: false, zone: '', due: '' });
    const keep = {};
    fresh.items.forEach((it) => { if (typeof oldMap[it.id] === 'boolean') keep[it.id] = oldMap[it.id]; });
    const keptTicks = Object.values(keep).filter(Boolean).length;
    const untickedNew = fresh.items.filter((it) => !(it.id in keep));
    must(keptTicks === 2 && untickedNew.length === 2, keptTicks + '/' + untickedNew.length);
    return 'refresh after adding Jam -> kept ' + keptTicks + ' ticks; ' + untickedNew.length + ' items start unticked (' + untickedNew.map((it) => it.text).join(', ') + ')';
  });

  /* ===================== Batch 9 (41-45): reach and stats ===================== */
  add(M, 'Saved lists count on the tab and bar', 'Meh/Ok', ['Notifications', 'QOL'], 'standalone', () => {
    const check = shopCheck();
    const saved = check.saved.length;
    must(saved === 1, String(saved));
    return '1 saved list -> tab title "Saved lists 1" / bar chip "Saved 1"';
  });

  add(M, 'Most-used saved list in Stats', 'Meh/Ok', ['Data', 'Integration'], 'standalone', () => {
    const ticks = { Shopping: 5, Packing: 1, Medicines: 0 };
    const top = Object.entries(ticks).sort((a, b) => b[1] - a[1])[0];
    must(top[0] === 'Shopping' && top[1] === 5, top.join(':'));
    return 'tick tally -> top: ' + top[0] + ' (' + top[1] + ' ticks), next Packing 1';
  });

  add(M, 'Delete all finished saved lists in one click', 'Meh/Ok', ['QOL', 'Data'], 'standalone', () => {
    const saved = [
      { name: 'Shopping', done: 3, total: 3 },
      { name: 'Packing', done: 2, total: 2 },
      { name: 'Medicines', done: 1, total: 3 },
    ];
    const kept = saved.filter((s) => s.done < s.total);
    const removed = saved.length - kept.length;
    must(removed === 2 && kept.length === 1 && kept[0].name === 'Medicines', kept.map((s) => s.name).join(','));
    return '3 saved lists (2 finished) -> removed ' + removed + ', kept ' + kept[0].name + '; needs Undo';
  });

  add(M, 'Open a saved list from the command palette', 'Good', ['Integration', 'Accessibility/Ease of use'], 'standalone', () => {
    const item = { id: 'tab:savedcheck', group: 'Open', label: 'Saved list: Shopping', run: 'clean-open' };
    must(item.label === 'Saved list: Shopping' && item.run === 'clean-open', item.label);
    return 'palette entry "' + item.label + '" -> opens clean view (action ' + item.run + ')';
  });

  add(M, 'Tick saved items from a detached module window', 'Good', ['Integration', 'QOL'], 'standalone', () => {
    const cleanDone = { a: { i1: false } };
    const action = { type: 'toggle-clean', savedId: 'a', itemId: 'i1' };
    cleanDone[action.savedId][action.itemId] = !cleanDone[action.savedId][action.itemId];
    must(cleanDone.a.i1 === true, 'toggle');
    return 'module action ' + action.type + ' -> cleanDone.a.i1 = ' + cleanDone.a.i1;
  });

  /* ===================== Batch 10 (46-50): bigger swings ===================== */
  add(M, 'Save a saved list as a custom template', 'Good', ['Customization', 'Integration'], 'helper', () => {
    const check = shopCheck();
    const snap = check.saved[0];
    const tpl = { label: snap.name, title: snap.list.title, items: snap.list.items.map((i) => i.text) };
    must(Object.keys(T.CHECK_TEMPLATES).length === 4 && tpl.items.length === 3, tpl.items.join(','));
    return 'built-in templates ' + Object.keys(T.CHECK_TEMPLATES).length + ' -> custom "Shopping" template with ' + tpl.items.length + ' items';
  });

  add(M, 'Reset ticks for every saved list at once', 'Worse', ['Data', 'Security', 'QOL'], 'standalone', () => {
    const cleanDone = { a: { i1: true, i2: true }, b: { i3: true } };
    const wiped = Object.values(cleanDone).reduce((n, m) => n + Object.values(m).filter(Boolean).length, 0);
    Object.keys(cleanDone).forEach((k) => { cleanDone[k] = {}; });
    must(wiped === 3 && Object.values(cleanDone).every((m) => Object.keys(m).length === 0), String(wiped));
    return 'one press wipes ' + wiped + ' ticks across 2 lists with no undo; bad trade-off for a rare need';
  });

  add(M, 'Auto-delete saved lists after 30 days', 'Worse', ['Data', 'Security'], 'standalone', () => {
    const saved = [{ name: 'Shopping', ageDays: 45 }, { name: 'Packing', ageDays: 10 }];
    const kept = saved.filter((s) => s.ageDays <= 30).map((s) => s.name);
    must(kept.join(',') === 'Packing', kept.join(','));
    return '45-day-old Shopping removed, Packing kept -> silent data loss for a list used once a year';
  });

  add(M, 'Search items inside the open saved list', 'Good', ['Accessibility/Ease of use', 'QOL'], 'standalone', () => {
    const items = ['Milk', 'Milk rolls', 'Eggs', 'Bread', 'Butter', 'Milk chocolate'];
    const hits = items.filter((t) => t.toLowerCase().includes('milk'));
    must(hits.length === 3, String(hits.length));
    return 'query "milk" -> ' + hits.length + ' of ' + items.length + ' items: ' + hits.join(', ');
  });

  add(M, 'Share a saved list as a compact code', 'Meh/Ok', ['Data', 'Integration'], 'standalone', () => {
    const list = { title: 'Shopping', items: [{ text: 'Milk', done: false }, { text: 'Eggs', done: false }, { text: 'Bread', done: false }] };
    const code = Buffer.from(JSON.stringify(list), 'utf8').toString('base64url');
    const back = JSON.parse(Buffer.from(code, 'base64url').toString('utf8'));
    must(back.title === 'Shopping' && back.items.length === 3 && code.length < 200, String(code.length));
    return 'code ' + code.length + ' chars -> round-trip "' + back.title + '", ' + back.items.length + ' items';
  });
};
