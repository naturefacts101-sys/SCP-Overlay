'use strict';

/* 2.23 Good/Great ideas round: Checklist checks.
   Run: node tests/round223-ideas-checklist-test.js */

const fs = require('fs');
const vm = require('vm');
const crypto = require('crypto');

const store = new Map();
const localStorageStub = {
  getItem: (key) => (store.has(key) ? store.get(key) : null),
  setItem: (key, value) => store.set(key, String(value)),
  removeItem: (key) => store.delete(key),
};

const ctx = {
  window: {},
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
  localStorage: localStorageStub,
};
ctx.window.crypto = crypto;
ctx.window.localStorage = localStorageStub;
vm.createContext(ctx);
['app/shared.js', 'app/tools.js', 'app/tools-check.js', 'app/tools-check-ui.js', 'app/ideas-kit.js', 'app/ideas-checklist.js'].forEach((file) => {
  vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, { filename: file });
});
const T = ctx.window.Tools;
const C = ctx.window.ToolsCore;
const Ideas = ctx.window.OverlayIdeasChecklist;

const results = [];
const check = (name, cond, detail) => results.push({ name, ok: Boolean(cond), detail: cond ? undefined : detail });
const clone = (value) => JSON.parse(JSON.stringify(value));
const fresh = () => T.blankCheck();
const add = (chk, text, extra) => T.checkAction(chk, Object.assign({ action: 'add-item', text }, extra || {}));
const active = (chk) => T.activeList(chk);
const byText = (list, text) => list.items.find((item) => item.text === text);

/* ---------- exports ---------- */

check('ideas add-on exposes the new helpers', ['quickDueDate', 'overdueCount', 'checklistCsv', 'markdownChecklistItems', 'rawCosts', 'compareLists', 'savedListsOrder', 'sumTickedNumbers'].every((name) => typeof Ideas[name] === 'function'));
check('Tools exposes the new checklist helpers', ['quickDueDate', 'overdueCount', 'checklistCsv', 'markdownChecklistItems', 'rawCosts', 'compareLists', 'savedListsOrder', 'sumTickedNumbers', 'filterTreeNodes', 'parseTags'].every((name) => typeof T[name] === 'function'));

/* ---------- 1. High-priority flag, sorted High first ---------- */

{
  const chk = fresh();
  add(chk, 'Normal');
  add(chk, 'Urgent', { priority: true });
  add(chk, 'Also normal');
  const list = active(chk);
  const urgent = byText(list, 'Urgent');
  check('priority flag is saved on the item', urgent.priority === true && byText(list, 'Normal').priority === false);
  const sorted = T.sortChecklistItems(list.items, 'manual');
  check('high-priority items sort first in manual order', sorted[0].text === 'Urgent' && sorted[1].text === 'Normal' && sorted[2].text === 'Also normal', sorted.map((i) => i.text));
  const html = T.checklistHtml(chk);
  check('high-priority item shows a flag in the list', html.indexOf('oi-check-priority') >= 0 && html.indexOf('Urgent') < html.indexOf('Normal'));
  const again = T.normalizeCheck(clone(chk));
  check('priority survives a reload', again.lists[0].items.find((i) => i.text === 'Urgent').priority === true && again.lists[0].items.find((i) => i.text === 'Normal').priority === false);
  check('normalized priority is always a boolean', again.lists[0].items.every((i) => typeof i.priority === 'boolean'));
  T.checkAction(chk, { action: 'patch-item', id: urgent.id, fields: { priority: false } });
  check('priority can be switched off', urgent.priority === false && T.sortChecklistItems(list.items, 'priority')[0].text === 'Normal');
}

/* ---------- 2. Per-item note (200 chars) ---------- */

{
  const chk = fresh();
  add(chk, 'Book room');
  const item = active(chk).items[0];
  const long = 'n'.repeat(260);
  T.checkAction(chk, { action: 'patch-item', id: item.id, fields: { note: long } });
  check('item note is capped at 200 characters', item.note.length === 200, item.note.length);
  T.checkAction(chk, { action: 'patch-item', id: item.id, fields: { note: 'Call after 5' } });
  check('item note is kept', item.note === 'Call after 5');
  const norm = T.normalizeCheck(clone(chk));
  check('item note survives a reload', norm.lists[0].items[0].note === 'Call after 5');
  check('item note shows under the item', /oi-check-item-note/.test(T.checklistHtml(chk)) && T.checklistHtml(chk).includes('Call after 5'));
  T.checkAction(chk, { action: 'patch-item', id: item.id, fields: { note: '' } });
  check('item note can be cleared', item.note === '');
}

/* ---------- 3. Quantity on simple items ("2x Milk") ---------- */

{
  const chk = fresh();
  add(chk, 'Milk', { qty: 2 });
  const milk = active(chk).items[0];
  check('quantity is saved', milk.qty === 2);
  check('quantity shows as "2x Milk"', /oi-check-qty[^>]*>2x</.test(T.checklistHtml(chk)) && T.checklistHtml(chk).indexOf('2x') >= 0);
  check('quantity clamps high and low', T.normalizeCheck({ lists: [{ items: [{ text: 'A', qty: 50000 }, { text: 'B', qty: -4 }, { text: 'C', qty: 'x' }] }] }).lists[0].items.map((i) => i.qty).join(',') === '9999,0,0');
  T.checkAction(chk, { action: 'patch-item', id: milk.id, fields: { qty: 12000 } });
  check('patch-item clamps quantity at 9999', milk.qty === 9999);
  T.checkAction(chk, { action: 'patch-item', id: milk.id, fields: { qty: 3.9 } });
  check('quantity is a whole number', milk.qty === 3);
  const dup = T.checkAction(chk, { action: 'duplicate-item', id: milk.id });
  check('duplicating an item copies quantity and extra fields', dup.ok && active(chk).items[1].qty === 3 && active(chk).items[1].id !== milk.id);
}

/* ---------- 4. Quick due chips ---------- */

{
  const now = new Date(2026, 11, 21, 10, 0, 0).getTime();
  check('quick due: today, tomorrow, +1 week, clear', T.quickDueDate('today', now) === '2026-12-21' && T.quickDueDate('tomorrow', now) === '2026-12-22' && T.quickDueDate('week', now) === '2026-12-28' && T.quickDueDate('clear', now) === '');
  check('quick due crosses a month end', T.quickDueDate('tomorrow', new Date(2026, 11, 31, 12).getTime()) === '2027-01-01');
  check('quick due ignores unknown values', T.quickDueDate('someday', now) === '');
  const chk = fresh();
  add(chk, 'Tax form');
  const html = T.checklistHtml(chk);
  check('item row has quick due chips', ['today', 'tomorrow', 'week', 'clear'].every((when) => html.includes(`data-act="quick-due" data-when="${when}"`)));
  T.checkAction(chk, { action: 'set-due', id: active(chk).items[0].id, due: T.quickDueDate('week', now) });
  check('quick due date is stored through set-due', active(chk).items[0].due === '2026-12-28');
  T.checkAction(chk, { action: 'set-due', id: active(chk).items[0].id, due: '' });
  check('clearing the due date clears the time too', active(chk).items[0].due === '' && active(chk).items[0].dueTime === '');
}

/* ---------- 5. Fold done items to the bottom ---------- */

{
  const chk = fresh();
  add(chk, 'Open one');
  add(chk, 'Done one');
  const list = active(chk);
  T.checkAction(chk, { action: 'toggle-item', id: byText(list, 'Done one').id });
  T.checkAction(chk, { action: 'patch', fields: { foldDone: true } });
  const html = T.checklistHtml(chk);
  check('fold done puts done items in a Completed group', html.includes('Completed · 1') && html.indexOf('Open one') < html.indexOf('Completed · 1') && html.indexOf('Completed · 1') < html.indexOf('Done one'));
  check('fold done is saved on the list', active(chk).foldDone === true && T.normalizeCheck(clone(chk)).lists[0].foldDone === true);
  T.checkAction(chk, { action: 'patch', fields: { foldDone: false } });
  check('turning fold off removes the Completed group and shows done items again', !T.checklistHtml(chk).includes('Completed · 1') && T.checklistHtml(chk).includes('Done one'));
  check('checklist shows the Fold done toggle', T.checklistHtml(chk).includes('data-act="toggle-fold-done"'));
}

/* ---------- 6-7. Sort by due date, overdue to the top ---------- */

{
  const now = new Date(2026, 11, 21, 12, 0, 0).getTime();
  const chk = fresh();
  add(chk, 'No date');
  add(chk, 'Later', { due: '2026-12-30' });
  add(chk, 'Overdue', { due: '2026-12-19' });
  add(chk, 'Today', { due: '2026-12-21' });
  const list = active(chk);
  const dueOrder = T.sortChecklistItems(list.items, 'due', now).map((i) => i.text);
  check('due-date sort puts undated items last', dueOrder.join(',') === 'Overdue,Today,Later,No date', dueOrder);
  const overdueOrder = T.sortChecklistItems(list.items, 'overdue', now).map((i) => i.text);
  check('overdue-first sort moves overdue items to the top', overdueOrder[0] === 'Overdue', overdueOrder);
  check('overdue count sees past due dates', T.overdueCount(list, now) === 1);
  T.checkAction(chk, { action: 'patch', fields: { sortMode: 'due' } });
  const html = T.checklistHtml(chk);
  check('sort mode is saved and drawn in the sort picker', list.sortMode === 'due' && html.includes('data-role="itemSort"') && /value="due" selected/.test(html));
  check('sort mode survives a reload', T.normalizeCheck(clone(chk)).lists[0].sortMode === 'due');
  check('unknown sort modes fall back to manual', T.normalizeCheck({ lists: [{ sortMode: 'bogus' }] }).lists[0].sortMode === 'manual');
  list.items.forEach((item) => {
    item.done = true;
  });
  check('done items do not count as overdue', T.overdueCount(list, now) === 0);
  check('header shows the overdue count when items are late', (() => {
    const late = fresh();
    add(late, 'Late', { due: '2020-01-01' });
    const h = T.checklistHtml(late);
    return h.includes('oi-check-overdue-badge') && h.includes('1 overdue');
  })());
}

/* ---------- 8. Search inside the open list ---------- */

{
  const chk = fresh();
  add(chk, 'Buy milk', { note: 'the oat kind' });
  add(chk, 'Call Sam');
  const list = active(chk);
  check('item filter matches text', T.filterListItems(list.items, 'milk').map((i) => i.text).join(',') === 'Buy milk');
  check('item filter matches the item note', T.filterListItems(list.items, 'oat').map((i) => i.text).join(',') === 'Buy milk');
  check('item filter is case-insensitive and empty keeps all', T.filterListItems(list.items, 'CALL').length === 1 && T.filterListItems(list.items, '').length === 2);
  check('checklist has an item filter box', T.checklistHtml(chk).includes('data-role="itemFilter"'));
  check('item filter returns nothing for a miss', T.filterListItems(list.items, 'zzz').length === 0);
}

/* ---------- 9. Hide done toggle ---------- */

{
  const chk = fresh();
  add(chk, 'Open task');
  add(chk, 'Done task');
  T.checkAction(chk, { action: 'toggle-item', id: byText(active(chk), 'Done task').id });
  T.checkAction(chk, { action: 'patch', fields: { hideDone: true } });
  const html = T.checklistHtml(chk);
  check('hide done removes done items from the list', html.indexOf('Done task') < 0 && html.indexOf('Open task') >= 0);
  check('hide done keeps the progress numbers', html.includes('1 of 2 done'));
  check('hide done is saved on the list', active(chk).hideDone === true && T.normalizeCheck(clone(chk)).lists[0].hideDone === true);
  check('checklist shows the Hide done toggle', html.includes('data-act="toggle-hide-done"'));
  T.checkAction(chk, { action: 'patch', fields: { hideDone: false } });
  check('turning hide done off shows done items again', T.checklistHtml(chk).includes('Done task'));
}

/* ---------- 10. One-level sub-items ---------- */

{
  const chk = fresh();
  add(chk, 'Pack bag');
  const item = active(chk).items[0];
  const bad = T.checkAction(chk, { action: 'add-sub', id: item.id, text: '   ' });
  check('sub-item needs text', bad.ok === false);
  const s1 = T.checkAction(chk, { action: 'add-sub', id: item.id, text: 'Passport' });
  const s2 = T.checkAction(chk, { action: 'add-sub', id: item.id, text: 'Charger' });
  check('sub-items are added under the item', s1.ok && s2.ok && item.subs.length === 2 && item.subs[0].text === 'Passport');
  const html = T.checklistHtml(chk);
  check('sub-items show under the item with their own tick boxes', html.includes('oi-check-subs') && html.includes('Passport') && html.includes(`data-sub="${item.subs[0].id}"`));
  T.checkAction(chk, { action: 'toggle-sub', id: item.id, subId: item.subs[0].id });
  check('sub-item ticks on and off', item.subs[0].done === true && T.checklistHtml(chk).includes('oi-check-sub done'));
  check('sub-item toggle refuses a wrong sub id', T.checkAction(chk, { action: 'toggle-sub', id: item.id, subId: 'nope' }).ok === false);
  T.checkAction(chk, { action: 'del-sub', id: item.id, subId: item.subs[1].id });
  check('sub-item can be removed', item.subs.length === 1 && item.subs[0].text === 'Passport');
  for (let i = 0; i < 25; i += 1) T.checkAction(chk, { action: 'add-sub', id: item.id, text: 'Extra ' + i });
  check('sub-items stop at 20', item.subs.length === 20);
  const norm = T.normalizeCheck(clone(chk));
  check('sub-items survive a reload', norm.lists[0].items[0].subs.length === 20 && norm.lists[0].items[0].subs[0].done === true);
  const dup = T.checkAction(chk, { action: 'duplicate-item', id: item.id });
  const copy = active(chk).items.find((entry) => entry.id === dup.id);
  check('duplicated items get fresh sub-item ids, unticked', copy.subs.length === 20 && copy.subs.every((sub) => sub.done === false && !item.subs.some((old) => old.id === sub.id)));
}

/* ---------- 11. Due date with a time ---------- */

{
  const now = new Date(2026, 11, 21, 12, 0, 0).getTime();
  check('validTime accepts 24 h clock times only', T.validTime('18:00') === '18:00' && T.validTime('9:05') === '' && T.validTime('24:00') === '' && T.validTime('18:60') === '');
  check('due label shows Today with a time', T.dueLabel('2026-12-21', false, now, '18:00') === 'Today 18:00');
  check('due label shows Tomorrow with a time', T.dueLabel('2026-12-22', false, now, '09:30') === 'Tomorrow 09:30');
  check('due label shows later day and time', T.dueLabel('2026-12-24', false, now, '08:00') === 'in 3 days, 08:00');
  check('due label stays the same without a time', T.dueLabel('2026-12-21', false, now) === 'Today' && T.dueLabel('2026-12-22', false, now) === 'Tomorrow');
  check('today with a past time is overdue', T.dueLabel('2026-12-21', false, now, '11:59') === 'Overdue' && T.dueLabel('2026-12-21', false, now, '12:30') === 'Today 12:30');
  const chk = fresh();
  add(chk, 'Dinner', { due: '2026-12-21', dueTime: '18:00' });
  const item = active(chk).items[0];
  check('due time is saved with the item', item.due === '2026-12-21' && item.dueTime === '18:00');
  check('due time is dropped without a date', (() => {
    const c = fresh();
    add(c, 'No date', { dueTime: '18:00' });
    return active(c).items[0].dueTime === '';
  })());
  T.checkAction(chk, { action: 'patch-item', id: item.id, fields: { time: '19:15' } });
  check('patch-item changes the due time', item.dueTime === '19:15');
  const html = T.checklistHtml(chk);
  check('item row has a due time box', html.includes('data-act="set-due-time"') && html.includes('value="19:15"'));
  check('due time survives a reload', T.normalizeCheck(clone(chk)).lists[0].items[0].dueTime === '19:15');
  T.checkAction(chk, { action: 'set-due', id: item.id, due: '2026-12-21', time: '20:00' });
  check('set-due accepts a time', item.dueTime === '20:00');
  T.checkAction(chk, { action: 'set-due', id: item.id, due: '2026-12-21', time: 'nope' });
  check('bad set-due time clears the time', item.dueTime === '');
  check('overdue check uses the due time', T.isOverdueItem({ due: '2026-12-21', dueTime: '11:00', done: false }, now) === true && T.isOverdueItem({ due: '2026-12-21', dueTime: '13:00', done: false }, now) === false);
  check('an item with a date but no time is due at day end', T.isOverdueItem({ due: '2026-12-21', dueTime: '', done: false }, now) === false);
}

/* ---------- 12. Link a checklist item to a note ---------- */

{
  const chk = fresh();
  add(chk, 'Read notes');
  const item = active(chk).items[0];
  const ok = T.checkAction(chk, { action: 'patch-item', id: item.id, fields: { noteId: 'note_abc-1' } });
  check('note link is saved', ok.ok && item.noteId === 'note_abc-1');
  check('unsafe note ids are rejected', T.checkAction(chk, { action: 'patch-item', id: item.id, fields: { noteId: '../evil' } }).ok && item.noteId === '' && T.normalizeCheck({ lists: [{ items: [{ text: 'A', noteId: '__proto__' }] }] }).lists[0].items[0].noteId === '');
  T.checkAction(chk, { action: 'patch-item', id: item.id, fields: { noteId: 'note_abc-1' } });
  const html = T.checklistHtml(chk);
  check('linked item shows a note chip', html.includes('oi-check-note-chip'));
  check('note link survives a reload', T.normalizeCheck(clone(chk)).lists[0].items[0].noteId === 'note_abc-1');
  T.checkAction(chk, { action: 'patch-item', id: item.id, fields: { noteId: '' } });
  check('note link can be removed', item.noteId === '');
}

/* ---------- 13. Bulk select items ---------- */

{
  const chk = fresh();
  add(chk, 'One');
  add(chk, 'Two');
  add(chk, 'Three');
  const list = active(chk);
  const ids = [list.items[0].id, list.items[2].id];
  const ticked = T.checkAction(chk, { action: 'bulk-tick', ids });
  check('bulk tick marks the chosen items', ticked.ok && ticked.count === 2 && list.items.map((i) => i.done).join(',') === 'true,false,true');
  const removed = T.checkAction(chk, { action: 'bulk-del', ids: [list.items[1].id] });
  check('bulk delete removes the chosen items', removed.ok && removed.removed === 1 && list.items.map((i) => i.text).join(',') === 'One,Three');
  check('bulk delete refuses an empty choice', T.checkAction(chk, { action: 'bulk-del', ids: ['nope'] }).ok === false);
  check('checklist shows the Select items toggle', T.checklistHtml(chk).includes('data-act="toggle-bulk"'));
}

/* ---------- 14. Remind me at due ---------- */

{
  const now = new Date(2026, 11, 21, 12, 0, 0).getTime();
  const iso = T.reminderDueForItem({ text: 'A', due: '2026-12-22', dueTime: '' }, now);
  check('reminder due defaults to 09:00 on the due date', iso === new Date(2026, 11, 22, 9, 0, 0).toISOString(), iso);
  const iso2 = T.reminderDueForItem({ text: 'B', due: '2026-12-22', dueTime: '18:30' }, now);
  check('reminder due uses the item time', iso2 === new Date(2026, 11, 22, 18, 30, 0).toISOString());
  const late = T.reminderDueForItem({ text: 'C', due: '2026-12-20' }, now);
  check('a past due item gets a reminder in one minute', late === new Date(now + 60000).toISOString(), late);
  check('an item without a due date makes no reminder', T.reminderDueForItem({ text: 'D' }, now) === null);
}

/* ---------- 15. Export the list as CSV ---------- */

{
  const chk = fresh();
  T.checkAction(chk, { action: 'patch', fields: { title: 'Camp' } });
  T.checkAction(chk, { action: 'add-zone', title: 'Kitchen, gear', color: 'blue' });
  const zone = active(chk).zones[0];
  add(chk, 'Say "hi", pack', { zone: zone.id, due: '2026-12-24', dueTime: '18:00' });
  add(chk, 'Tent', { zone: zone.id });
  T.checkAction(chk, { action: 'toggle-item', id: active(chk).items[1].id });
  const csv = T.checklistCsv(active(chk));
  const lines = csv.split('\n');
  check('CSV starts with the text, zone, done, due header', lines[0] === 'text,zone,done,due', lines);
  check('CSV quotes commas and quotes and writes the zone', lines[1] === '"Say ""hi"", pack","Kitchen, gear",no,2026-12-24 18:00', lines[1]);
  check('CSV marks done items yes', lines[2] === 'Tent,"Kitchen, gear",yes,', lines[2]);
  const tree = fresh();
  T.checkAction(tree, { action: 'new-tree' });
  const root = T.checkAction(tree, { action: 'add-node', name: 'Sword', qty: 1 });
  T.checkAction(tree, { action: 'add-node', name: 'Iron', qty: 3, parentId: root.id });
  const treeCsv = T.checklistCsv(active(tree));
  check('tree CSV lists the branches', treeCsv.includes('Sword x1,,no,') && treeCsv.includes('Iron x3,,no,'), treeCsv);
  check('checklist has a Copy CSV button', T.checklistHtml(chk).includes('data-act="export-csv"'));
}

/* ---------- 16. Archive a list instead of deleting ---------- */

{
  const chk = fresh();
  T.checkAction(chk, { action: 'patch', fields: { title: 'Old list' } });
  add(chk, 'One');
  T.checkAction(chk, { action: 'new-simple' });
  T.checkAction(chk, { action: 'patch', fields: { title: 'New list' } });
  const oldList = chk.lists[1];
  T.checkAction(chk, { action: 'select', id: oldList.id });
  const archived = T.checkAction(chk, { action: 'archive-list' });
  check('archive hides the list and opens another one', archived.ok && oldList.archived === true && active(chk).title === 'New list' && chk.lists.length === 2);
  check('archived lists drop out of the list filter and picker', T.filterCheckLists(chk, '').length === 1 && T.filterCheckLists(chk, 'old').length === 0 && !T.checklistHtml(chk).includes('data-id="' + oldList.id + '" title="Old list'));
  check('archived lists cannot be selected', T.checkAction(chk, { action: 'select', id: oldList.id }).ok === false);
  check('checklist shows the Archived section', T.checklistHtml(chk).includes('Archived (1)') && T.checklistHtml(chk).includes('data-act="unarchive-list"'));
  const norm = T.normalizeCheck(clone(chk));
  check('archive survives a reload and keeps a live active list', norm.lists[1].archived === true && norm.active === active(chk).id);
  const restored = T.checkAction(chk, { action: 'unarchive-list', id: oldList.id });
  check('unarchive brings the list back and opens it', restored.ok && oldList.archived === false && active(chk).id === oldList.id);
  T.checkAction(chk, { action: 'archive-list' });
  const purged = T.checkAction(chk, { action: 'purge-list', id: oldList.id });
  check('purge deletes an archived list for good', purged.ok && chk.lists.length === 1 && !chk.trash.some((entry) => entry.list.id === oldList.id));
  check('trees cannot be marked all done', (() => {
    const tree = fresh();
    T.checkAction(tree, { action: 'new-tree' });
    return T.checkAction(tree, { action: 'mark-all-done' }).ok === false;
  })());
}

/* ---------- 17. Trash and restore a deleted list ---------- */

{
  const chk = fresh();
  T.checkAction(chk, { action: 'patch', fields: { title: 'Keep me' } });
  add(chk, 'Milk 2', { qty: 2, priority: true, due: '2026-12-24', dueTime: '09:00' });
  add(chk, 'Eggs');
  T.checkAction(chk, { action: 'toggle-item', id: active(chk).items[0].id });
  const listId = active(chk).id;
  const del = T.checkAction(chk, { action: 'del-list' });
  check('delete moves the list to Recently deleted', del.ok && Boolean(del.trashId) && chk.lists.length === 0 && chk.trash.length === 1 && chk.trash[0].id === del.trashId && chk.active === null);
  const afterDel = T.checklistHtml(chk);
  check('checklist shows Recently deleted after a delete', afterDel.includes('Recently deleted (1)') && afterDel.includes('data-act="restore-list"'));
  const norm = T.normalizeCheck(clone(chk));
  check('trash survives a reload with its items', norm.trash.length === 1 && norm.trash[0].list.items.length === 2 && norm.trash[0].list.items[0].qty === 2 && norm.trash[0].list.items[0].priority === true, norm.trash);
  const back = T.checkAction(chk, { action: 'restore-list', trashId: del.trashId });
  const restored = active(chk);
  check('restore puts the list back with its ticks and extras', back.ok && chk.lists.length === 1 && restored.title === 'Keep me' && restored.items.length === 2 && restored.items[0].done === true && restored.items[0].due === '2026-12-24' && restored.items[0].dueTime === '09:00' && restored.id === listId);
  check('restore takes the list out of the trash', chk.trash.length === 0);
  check('restore refuses a missing trash entry', T.checkAction(chk, { action: 'restore-list', trashId: 'gone' }).ok === false);
  T.checkAction(chk, { action: 'del-list' });
  const tid = chk.trash[0].id;
  const purge = T.checkAction(chk, { action: 'purge-trash', id: tid });
  check('purge-trash deletes one deleted list for good', purge.ok && chk.trash.length === 0);
}

/* ---------- 18. Hide ticked items in the Saved lists clean view ---------- */

{
  const chk = fresh();
  T.checkAction(chk, { action: 'patch', fields: { title: 'Shop' } });
  add(chk, 'Milk');
  add(chk, 'Eggs');
  T.checkAction(chk, { action: 'save-clean' });
  const snap = chk.saved[0];
  T.checkAction(chk, { action: 'clean-open', id: snap.id });
  T.checkAction(chk, { action: 'toggle-clean', savedId: snap.id, itemId: snap.list.items[0].id });
  check('saved clean view shows ticked items by default', T.savedCheckHtml(chk).includes('Milk') && T.savedCheckHtml(chk).includes('Eggs'));
  const hide = T.checkAction(chk, { action: 'set-clean-hide', hide: true });
  check('set-clean-hide turns the option on and keeps it in state', hide.ok && chk.cleanHide === true && chk.clean.hideTicked === true);
  const html = T.savedCheckHtml(chk);
  check('hide ticked removes ticked items from the clean view', html.indexOf('Milk') < 0 && html.includes('Eggs'));
  check('hide ticked keeps the progress count and shows the toggle', html.includes('1/2 done') && html.includes('data-act="toggle-clean-hide"') && html.includes('Ticked items are hidden'));
  const norm = T.normalizeCheck(clone(chk));
  check('hide ticked survives a reload', norm.cleanHide === true && norm.clean.hideTicked === true);
  T.checkAction(chk, { action: 'set-clean-hide', hide: false });
  check('hide ticked can be turned off', T.savedCheckHtml(chk).includes('Milk'));
  const tree = fresh();
  T.checkAction(tree, { action: 'new-tree' });
  const root = T.checkAction(tree, { action: 'add-node', name: 'Sword', qty: 1 });
  T.checkAction(tree, { action: 'add-node', name: 'Iron', qty: 3, parentId: root.id });
  T.checkAction(tree, { action: 'save-clean' });
  const tSnap = tree.saved[0];
  T.checkAction(tree, { action: 'clean-open', id: tSnap.id });
  T.checkAction(tree, { action: 'toggle-clean', savedId: tSnap.id, itemId: root.id });
  T.checkAction(tree, { action: 'toggle-clean', savedId: tSnap.id, raw: 'Iron' });
  T.checkAction(tree, { action: 'set-clean-hide', hide: true });
  const treeHtml = T.savedCheckHtml(tree);
  check('hide ticked hides ticked tree nodes and raw rows', treeHtml.indexOf('data-id="' + root.id + '"') < 0 && treeHtml.indexOf('data-raw="Iron"') < 0 && treeHtml.includes('2/3 done'));
}

/* ---------- 19. Rename a saved list ---------- */

{
  const chk = fresh();
  T.checkAction(chk, { action: 'patch', fields: { title: 'Groceries' } });
  add(chk, 'Milk');
  T.checkAction(chk, { action: 'save-clean' });
  const snap = chk.saved[0];
  const html = T.savedCheckHtml(chk);
  check('saved rows have a rename box', html.includes('data-role="savedName"') && html.includes('value="' + snap.name + '"'));
  const renamed = T.checkAction(chk, { action: 'rename-saved', id: snap.id, name: '  Weekend   shop  ' });
  check('rename-saved trims and updates name and title', renamed.ok && snap.name === 'Weekend shop' && snap.list.title === 'Weekend shop' && renamed.name === 'Weekend shop');
  check('empty rename is refused', T.checkAction(chk, { action: 'rename-saved', id: snap.id, name: '   ' }).ok === false && snap.name === 'Weekend shop');
  check('missing saved list is refused', T.checkAction(chk, { action: 'rename-saved', id: 'gone', name: 'X' }).ok === false);
  const norm = T.normalizeCheck(clone(chk));
  check('renamed saved list survives a reload', norm.saved[0].name === 'Weekend shop' && norm.saved[0].list.title === 'Weekend shop');
  check('clean view shows the rename box', (() => {
    T.checkAction(chk, { action: 'clean-open', id: snap.id });
    return T.savedCheckHtml(chk).includes('oi-check-saved-title') && T.savedCheckHtml(chk).includes('value="Weekend shop"');
  })());
}

/* ---------- 20. Compare a saved list with the open list ---------- */

{
  const saved = {
    items: [{ text: 'Milk' }, { text: 'Eggs' }, { text: 'Bread' }],
  };
  const open = {
    items: [{ text: 'milk' }, { text: 'Bread' }, { text: 'Tea' }],
  };
  const diff = T.compareLists(open, saved);
  check('compare finds items in both lists', diff.both === 2 && diff.openCount === 3 && diff.savedCount === 3);
  check('compare lists only-in-open and only-in-saved items', diff.onlyOpen.join(',') === 'Tea' && diff.onlySaved.join(',') === 'Eggs');
  const chk = fresh();
  T.checkAction(chk, { action: 'patch', fields: { title: 'Shop' } });
  add(chk, 'Milk');
  add(chk, 'Tea');
  T.checkAction(chk, { action: 'save-clean' });
  const snap = chk.saved[0];
  T.checkAction(chk, { action: 'patch', fields: { title: 'Weekend' } });
  add(chk, 'Eggs');
  T.checkAction(chk, { action: 'clean-close' });
  const html = T.savedCheckHtml(chk);
  check('saved rows have a Compare button', html.includes('data-act="compare-saved"'));
  const treeOpen = { kind: 'tree', nodes: [{ name: 'Plank', qty: 2, kids: [] }] };
  const treeSaved = { kind: 'tree', nodes: [{ name: 'Plank', qty: 2, kids: [] }, { name: 'Wood', qty: 1, kids: [] }] };
  const treeDiff = T.compareLists(treeOpen, treeSaved);
  check('compare works for trees', treeDiff.both === 1 && treeDiff.onlySaved.join(',') === 'Wood ×1');
}

/* ---------- 21. Star a saved list to keep it on top ---------- */

{
  const chk = fresh();
  T.checkAction(chk, { action: 'patch', fields: { title: 'First' } });
  add(chk, 'One');
  T.checkAction(chk, { action: 'save-clean' });
  T.checkAction(chk, { action: 'clean-close' });
  T.checkAction(chk, { action: 'patch', fields: { title: 'Second' } });
  add(chk, 'Two');
  T.checkAction(chk, { action: 'save-clean' });
  T.checkAction(chk, { action: 'clean-close' });
  const second = chk.saved[0];
  const first = chk.saved[1];
  check('new saved lists go to the top', second.name.startsWith('Second') && first.name.startsWith('First'));
  const starred = T.checkAction(chk, { action: 'star-copy', id: first.id });
  check('star-copy switches the star on', starred.ok && starred.star === true && first.star === true);
  check('savedListsOrder puts starred lists first', T.savedListsOrder(chk.saved).map((s) => s.id).join(',') === [first.id, second.id].join(','));
  const html = T.savedCheckHtml(chk);
  check('saved overview shows starred lists first with a star', html.indexOf('value="First"') < html.indexOf('value="Second"') && html.includes('★') && html.includes('data-act="star-copy"'));
  check('star survives a reload', T.normalizeCheck(clone(chk)).saved.find((s) => s.id === first.id).star === true);
  const unstar = T.checkAction(chk, { action: 'star-copy', id: first.id });
  check('star-copy switches the star off', unstar.ok && unstar.star === false && first.star === false && T.savedListsOrder(chk.saved)[0].id === second.id);
  check('star refuses a missing saved list', T.checkAction(chk, { action: 'star-copy', id: 'gone' }).ok === false);
}

/* ---------- 22. Tree: duplicate a branch with its ingredients ---------- */

{
  const chk = fresh();
  T.checkAction(chk, { action: 'new-tree' });
  const root = T.checkAction(chk, { action: 'add-node', name: 'Sword', qty: 1 });
  const iron = T.checkAction(chk, { action: 'add-node', name: 'Iron', qty: 3, parentId: root.id });
  const list = active(chk);
  const dup = T.checkAction(chk, { action: 'duplicate-node', id: root.id });
  check('duplicate-node adds a copy after the branch', dup.ok && list.nodes.length === 2 && list.nodes[1].id === dup.id && list.nodes[1].name === 'Sword copy');
  check('duplicate-node copies the ingredients with new ids', list.nodes[1].kids.length === 1 && list.nodes[1].kids[0].name === 'Iron' && list.nodes[1].kids[0].qty === 3 && list.nodes[1].kids[0].id !== iron.id && list.nodes[0].kids[0].id === iron.id);
  const childDup = T.checkAction(chk, { action: 'duplicate-node', id: iron.id });
  check('duplicate-node works on a child branch', childDup.ok && list.nodes[0].kids.length === 2 && list.nodes[0].kids[1].id === childDup.id);
  check('duplicate-node refuses a missing node', T.checkAction(chk, { action: 'duplicate-node', id: 'nope' }).ok === false);
  check('node row has a duplicate button', T.checklistHtml(chk).includes('data-act="duplicate-node"'));
  check('tree duplicate survives a reload', T.normalizeCheck(clone(chk)).lists[0].nodes.length === 2);
}

/* ---------- 23. Tree: search nodes by name ---------- */

{
  const chk = fresh();
  T.checkAction(chk, { action: 'new-tree' });
  const root = T.checkAction(chk, { action: 'add-node', name: 'Sword', qty: 1 });
  const iron = T.checkAction(chk, { action: 'add-node', name: 'Iron', qty: 3, parentId: root.id });
  T.checkAction(chk, { action: 'add-node', name: 'Plank', qty: 2 });
  const list = active(chk);
  const hit = T.filterTreeNodes(list.nodes, 'iron');
  check('node search finds a child and keeps its parent', hit.length === 1 && hit[0].name === 'Sword' && hit[0].open === true && hit[0].kids.length === 1 && hit[0].kids[0].name === 'Iron' && hit[0].kids[0].id === iron.id);
  const top = T.filterTreeNodes(list.nodes, 'plank');
  check('node search finds a top-level node only', top.length === 1 && top[0].name === 'Plank');
  check('node search with no match is empty', T.filterTreeNodes(list.nodes, 'zzz').length === 0);
  check('empty node search returns every node', T.filterTreeNodes(list.nodes, '   ').length === 2);
  check('tree has a node search box', T.checklistHtml(chk).includes('data-role="nodeSearch"'));
}

/* ---------- 24. Tree: raw material prices and total cost ---------- */

{
  const chk = fresh();
  T.checkAction(chk, { action: 'new-tree' });
  const root = T.checkAction(chk, { action: 'add-node', name: 'Sword', qty: 1 });
  T.checkAction(chk, { action: 'add-node', name: 'Iron', qty: 3, parentId: root.id });
  T.checkAction(chk, { action: 'add-node', name: 'Wood', qty: 2, parentId: root.id });
  const list = active(chk);
  const set1 = T.checkAction(chk, { action: 'set-raw-price', name: 'Iron', price: '2.50' });
  const set2 = T.checkAction(chk, { action: 'set-raw-price', name: 'Wood', price: 1.255 });
  check('raw prices are saved', set1.ok && set2.ok && list.rawPrices.Iron === 2.5 && list.rawPrices.Wood === 1.255);
  const costs = T.rawCosts(list);
  check('rawCosts adds the price for each material and the total', costs.rows.find((r) => r.name === 'Iron').cost === 7.5 && costs.rows.find((r) => r.name === 'Wood').cost === 2.51 && costs.totalCost === 10.01, costs);
  check('raw price for an unknown material is refused', T.checkAction(chk, { action: 'set-raw-price', name: 'Gold', price: 5 }).ok === false);
  check('a blank price clears the price', T.checkAction(chk, { action: 'set-raw-price', name: 'Wood', price: '' }).ok && list.rawPrices.Wood === undefined && T.rawCosts(list).totalCost === 7.5);
  const html = T.checklistHtml(chk);
  check('raw rows show a price box and the total cost', html.includes('data-act="raw-price"') && html.includes('Total cost:') && html.includes('7.50'));
  check('raw prices survive a reload and drop stale names', (() => {
    const saved = clone(chk);
    saved.lists[0].rawPrices.Gold = 99;
    saved.lists[0].rawPrices.__proto__ = 5;
    const norm = T.normalizeCheck(saved);
    return norm.lists[0].rawPrices.Iron === 2.5 && norm.lists[0].rawPrices.Wood === undefined && norm.lists[0].rawPrices.Gold === undefined && !Object.prototype.hasOwnProperty.call(norm.lists[0].rawPrices, '__proto__');
  })());
}

/* ---------- 25. Send raw materials to a simple checklist ---------- */

{
  const chk = fresh();
  T.checkAction(chk, { action: 'new-tree' });
  T.checkAction(chk, { action: 'patch', fields: { title: 'Sword' } });
  const root = T.checkAction(chk, { action: 'add-node', name: 'Sword', qty: 1 });
  T.checkAction(chk, { action: 'add-node', name: 'Iron', qty: 3, parentId: root.id });
  T.checkAction(chk, { action: 'add-node', name: 'Wood', qty: 2, parentId: root.id });
  const list = active(chk);
  const sent = T.checkAction(chk, { action: 'raw-to-list' });
  const made = active(chk);
  check('raw-to-list makes and opens a simple checklist', sent.ok && sent.count === 2 && made.id === sent.id && made.kind === 'simple' && made.title === 'Sword · raw materials');
  check('new checklist items hold the raw totals', made.items.map((i) => i.text).join(',') === 'Iron ×3,Wood ×2', made.items.map((i) => i.text));
  check('raw-to-list gives the new list a unique name', (() => {
    T.checkAction(chk, { action: 'select', id: list.id });
    const second = T.checkAction(chk, { action: 'raw-to-list' });
    return second.ok && second.title === 'Sword · raw materials 2';
  })());
  check('raw-to-list refuses a list without raw materials', T.checkAction(chk, { action: 'new-simple' }).ok && T.checkAction(chk, { action: 'raw-to-list' }).ok === false);
  check('raw materials show the send button', (() => {
    const t = fresh();
    T.checkAction(t, { action: 'new-tree' });
    T.checkAction(t, { action: 'add-node', name: 'Plank', qty: 2 });
    return T.checklistHtml(t).includes('data-act="raw-to-list"');
  })());
}

/* ---------- 26. Sum numbers in ticked items with Calc ---------- */

{
  const chk = fresh();
  add(chk, 'Apples 2.5');
  add(chk, 'Pears 3');
  add(chk, 'Bread 4');
  add(chk, 'Water', { qty: 2 });
  const list = active(chk);
  T.checkAction(chk, { action: 'toggle-item', id: byText(list, 'Apples 2.5').id });
  T.checkAction(chk, { action: 'toggle-item', id: byText(list, 'Pears 3').id });
  T.checkAction(chk, { action: 'toggle-item', id: byText(list, 'Water').id });
  const sum = T.sumTickedNumbers(list.items);
  check('sumTickedNumbers adds numbers in ticked items only', sum.terms.join(',') === '2.5,3,2' && sum.total === 7.5, sum);
  check('sumTickedNumbers ignores unticked items', !sum.terms.includes('4'));
  check('sumTickedNumbers returns 0 for nothing ticked', T.sumTickedNumbers(list.items.filter((i) => !i.done)).terms.length === 0 && T.sumTickedNumbers([]).total === 0);
  check('sumTickedNumbers rounds floating sums', T.sumTickedNumbers([{ text: '0.1', done: true }, { text: '0.2', done: true }]).total === 0.3);
  T.checklistHtml(chk);
  check('sum button is in the checklist actions', T.checklistHtml(chk).includes('data-act="sum-ticked"'));
}

/* ---------- 27. Create reminders for items due today ---------- */

{
  const now = new Date(2026, 11, 21, 8, 0, 0).getTime();
  const chk = fresh();
  add(chk, 'Today open', { due: '2026-12-21' });
  add(chk, 'Today done', { due: '2026-12-21' });
  add(chk, 'Tomorrow', { due: '2026-12-22' });
  add(chk, 'No date');
  const list = active(chk);
  T.checkAction(chk, { action: 'toggle-item', id: byText(list, 'Today done').id });
  const dueToday = T.dueTodayItems(list, now).map((i) => i.text);
  check('dueTodayItems lists only unfinished items due today', dueToday.join(',') === 'Today open', dueToday);
  check('dueTodayItems is empty on a tree', T.dueTodayItems({ kind: 'tree', items: [{ text: 'A', due: '2026-12-21' }] }, now).length === 0);
  check('checklist has the remind-for-today button', T.checklistHtml(chk).includes('data-act="remind-due-today"'));
  check('reminderDueForItem pairs with dueTodayItems', T.reminderDueForItem(T.dueTodayItems(list, now)[0], now) === new Date(2026, 11, 21, 9, 0, 0).toISOString());
}

/* ---------- 28. List tags (#camping) with filter chips ---------- */

{
  check('parseTags cleans and de-duplicates tags and drops unsafe names', T.parseTags('#Camping, trip camping #cold-trip! __proto__ constructor').join(',') === 'camping,trip,cold-trip');
  check('parseTags caps at 8 tags', T.parseTags('a b c d e f g h i j').length === 8);
  const chk = fresh();
  T.checkAction(chk, { action: 'patch', fields: { title: 'Gear #camping', tags: '#trip, camping' } });
  add(chk, 'Tent');
  T.checkAction(chk, { action: 'new-simple' });
  T.checkAction(chk, { action: 'patch', fields: { title: 'Work' } });
  const gear = chk.lists[1];
  check('listTags merges the tags field and #hashtags', T.listTags(gear).join(',') === 'trip,camping');
  check('filterCheckListsByTag finds matching lists only', T.filterCheckListsByTag(chk, 'camping').map((l) => l.id).join(',') === gear.id && T.filterCheckListsByTag(chk, 'work').length === 0);
  check('filterCheckListsByTag with no tag returns every live list', T.filterCheckListsByTag(chk, '').length === 2);
  T.checkAction(chk, { action: 'select', id: gear.id });
  const html = T.checklistHtml(chk);
  check('tag chips show above the list bar', html.includes('oi-check-tagbar') && html.includes('data-act="tag-filter" data-tag="camping"') && html.includes('#camping'));
  check('checklist has a tags box', html.includes('data-role="listTags"') && html.includes('value="#trip #camping"'));
  check('tags survive a reload', T.normalizeCheck(clone(chk)).lists[1].tags.join(',') === 'trip,camping');
  check('tag filter hides lists that do not have the tag', (() => {
    const other = fresh();
    T.checkAction(other, { action: 'patch', fields: { title: 'Home' } });
    const view = T.filterCheckListsByTag(other, 'camping');
    return view.length === 0;
  })());
}

/* ---------- 29. Mark all done with one undo ---------- */

{
  const chk = fresh();
  add(chk, 'One');
  add(chk, 'Two');
  add(chk, 'Three');
  const list = active(chk);
  T.checkAction(chk, { action: 'toggle-item', id: byText(list, 'Two').id });
  const all = T.checkAction(chk, { action: 'mark-all-done' });
  check('mark-all-done ticks every item and returns the old ticks', all.ok && all.count === 3 && list.items.every((i) => i.done) && all.prevDone.join(',') === byText(list, 'Two').id);
  const undo = T.checkAction(chk, { action: 'restore-done', listId: list.id, doneIds: all.prevDone });
  check('restore-done puts the ticks back exactly', undo.ok && list.items.map((i) => i.done).join(',') === 'false,true,false');
  check('mark-all-done refuses an empty list', (() => {
    const empty = fresh();
    return T.checkAction(empty, { action: 'mark-all-done' }).ok === false;
  })());
  check('undo-mark-all button appears after marking all done (UI hook exists)', T.checklistHtml(chk).includes('data-act="mark-all-done"'));
}

/* ---------- 30. Delete all done items ---------- */

{
  const chk = fresh();
  add(chk, 'Keep');
  add(chk, 'Drop one');
  add(chk, 'Drop two');
  const list = active(chk);
  T.checkAction(chk, { action: 'toggle-item', id: byText(list, 'Drop one').id });
  T.checkAction(chk, { action: 'toggle-item', id: byText(list, 'Drop two').id });
  const del = T.checkAction(chk, { action: 'del-done' });
  check('del-done removes only the done items', del.ok && del.removed === 2 && list.items.map((i) => i.text).join(',') === 'Keep');
  check('del-done refuses when nothing is done', T.checkAction(chk, { action: 'del-done' }).ok === false && list.items.length === 1);
  const html = T.checklistHtml(chk);
  check('checklist shows the Delete done button with its count', html.includes('data-act="del-done"') && html.includes('Delete done (0)'));
}

/* ---------- 31. Import Markdown checkboxes ---------- */

{
  const text = ['- [ ] Milk', '- [x] Eggs', '* [X] Bread', '3. [ ] Jam', 'not a task', '- [ ]', '- [] no', '+ [ ]  Spaced   out  '].join('\n');
  const rows = T.markdownChecklistItems(text);
  check('Markdown checkboxes are parsed with their tick state', rows.length === 5 && rows[0].text === 'Milk' && rows[0].done === false && rows[1].text === 'Eggs' && rows[1].done === true && rows[2].text === 'Bread' && rows[2].done === true && rows[3].text === 'Jam' && rows[4].text === 'Spaced out', rows);
  check('non-task lines are skipped', !rows.some((row) => row.text.includes('not a task')));
  const chk = fresh();
  const imp = T.checkAction(chk, { action: 'import-markdown', text, title: 'Shopping' });
  const made = active(chk);
  check('import-markdown makes a new checklist', imp.ok && imp.count === 5 && made.title === 'Shopping' && made.kind === 'simple' && chk.lists.length === 2);
  check('imported items keep their ticks', made.items.map((i) => `${i.text}:${i.done ? 'x' : ' '}`).join('|') === 'Milk: |Eggs:x|Bread:x|Jam: |Spaced out: ');
  const again = T.checkAction(chk, { action: 'import-markdown', text, title: 'Shopping' });
  check('a second import gets a unique name', again.ok && again.title === 'Shopping 2');
  check('import-markdown refuses text without checkboxes', T.checkAction(chk, { action: 'import-markdown', text: 'just words' }).ok === false);
  check('checklist has the Markdown import box', T.checklistHtml(chk).includes('data-act="import-markdown"') && T.checklistHtml(chk).includes('data-role="mdText"'));
}

/* ---------- 32. HTML smoke checks and old data defaults ---------- */

{
  const chk = fresh();
  add(chk, 'One');
  const html = T.checklistHtml(chk);
  check('simple checklist HTML has all new controls', ['data-role="itemFilter"', 'data-role="itemSort"', 'data-act="toggle-fold-done"', 'data-act="toggle-hide-done"', 'data-act="toggle-bulk"', 'data-act="edit-item"', 'data-act="toggle-priority"', 'data-act="export-csv"', 'data-act="mark-all-done"', 'data-act="del-done"', 'data-act="archive-list"', 'data-act="import-markdown"'].every((needle) => html.includes(needle)));
  const tree = fresh();
  T.checkAction(tree, { action: 'new-tree' });
  const treeHtml = T.checklistHtml(tree);
  check('tree HTML has the search box and no simple-only controls', treeHtml.includes('data-role="nodeSearch"') && !treeHtml.includes('data-act="mark-all-done"') && !treeHtml.includes('data-act="rollover"'));
  check('old saved check data gets safe defaults', (() => {
    const old = T.normalizeCheck({ active: 'l1', lists: [{ id: 'l1', kind: 'simple', title: 'Old', items: [{ id: 'i1', text: 'Milk', done: false }] }], saved: [{ id: 's1', name: 'Old copy', list: { title: 'Old', items: [{ id: 'i1', text: 'Milk' }] } }], cleanDone: {} });
    const list = old.lists[0];
    const item = list.items[0];
    return list.sortMode === 'manual' && list.foldDone === false && list.hideDone === false && list.archived === false && Array.isArray(list.tags) && list.rawPrices && item.priority === false && item.note === '' && item.qty === 0 && item.dueTime === '' && item.noteId === '' && Array.isArray(item.subs) && old.trash.length === 0 && old.cleanHide === false && old.saved[0].star === false;
  })());
  check('old saved clean ticks and raw ticks still normalize', (() => {
    const chk2 = fresh();
    add(chk2, 'One');
    T.checkAction(chk2, { action: 'save-clean' });
    const snap = chk2.saved[0];
    T.checkAction(chk2, { action: 'toggle-clean', savedId: snap.id, itemId: snap.list.items[0].id });
    const norm = T.normalizeCheck(clone(chk2));
    return norm.cleanDone[snap.id][snap.list.items[0].id] === true && norm.saved[0].list.items[0].qty === 0;
  })());
  check('checklistHtml survives a check with every new field set', (() => {
    const c = fresh();
    add(c, 'Full', { priority: true, note: 'Note', qty: 2, due: '2026-12-24', dueTime: '18:00', noteId: 'note1' });
    const item = active(c).items[0];
    T.checkAction(c, { action: 'add-sub', id: item.id, text: 'Sub' });
    T.checkAction(c, { action: 'patch', fields: { tags: 'camping', foldDone: true, hideDone: true, sortMode: 'overdue' } });
    const out = T.checklistHtml(c);
    return typeof out === 'string' && out.includes('Full') && out.includes('Sub') && out.includes('Note') && out.includes('Tags (#camping, #trip)');
  })());
}

/* ---------- results ---------- */

const failed = results.filter((r) => !r.ok);
console.log('ROUND 2.23 CHECKLIST IDEAS TESTS: ' + (results.length - failed.length) + '/' + results.length + ' passed');
failed.forEach((r) => console.log('FAIL: ' + r.name + (r.detail === undefined ? '' : ' :: ' + JSON.stringify(r.detail))));
if (failed.length) process.exit(1);
console.log('OK: ' + results.length + ' checks passed (checklist).');
