'use strict';

/* Overlay 2.23 Brilliant — Notes additions. Run: node tests/round223-notes-test.js */

const fs = require('fs');
const vm = require('vm');
const crypto = require('crypto');
const Shared = require('../app/shared.js');
const Md = require('../app/notes-md.js');

const results = [];
const check = (name, cond, detail) => results.push({ name, ok: Boolean(cond), detail: cond ? undefined : detail });

/* Load the tools files in a VM so the task-to-checklist path uses the real checklist API. */
const ctx = { window: {}, crypto, console, Date, Math, JSON, Number, String, Array, Object, Set, Map, RegExp, Error, Promise, parseFloat, parseInt, isNaN };
ctx.window.crypto = crypto;
vm.createContext(ctx);
['app/shared.js', 'app/tools.js', 'app/tools-check.js', 'app/overhaul-core.js'].forEach((file) => {
  vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, { filename: file });
});
const T = ctx.window.Tools;

/* ---------- 18. Search operator tag:boss ---------- */

const boss = { title: 'Boss Guide', text: 'Wave 5 #boss' };
const food = { title: 'Shopping', text: 'Milk #food' };
const tagsFor = (note) => {
  const out = [];
  const re = /(^|\s)#([a-zA-Z][a-zA-Z0-9_-]{0,30})/g;
  let m;
  while ((m = re.exec(`${note.title} ${note.text || ''}`))) out.push(m[2].toLowerCase());
  return out;
};
const findNotes = (query, list = [boss, food]) => list.filter((note) => Md.matchesNoteQuery(note, query, tagsFor(note))).map((note) => note.title);

check('tag:boss hits the one tagged note', findNotes('tag:boss').join(',') === 'Boss Guide', findNotes('tag:boss').join(','));
check('tag search ignores case and a leading #', findNotes('TAG:#Boss').join(',') === 'Boss Guide', findNotes('TAG:#Boss').join(','));
check('two tag tokens need both tags', findNotes('tag:boss tag:food').length === 0, findNotes('tag:boss tag:food').join(','));
check('tag plus word needs both', findNotes('tag:boss wave').join(',') === 'Boss Guide' && findNotes('tag:boss milk').length === 0, findNotes('tag:boss milk').join(','));
check('empty tag: is ignored', findNotes('tag:').length === 2 && Md.matchesNoteQuery(boss, 'tag:', []) === true, findNotes('tag:').join(','));
check('plain text search keeps the phrase rule', findNotes('boss guide').join(',') === 'Boss Guide' && findNotes('boss milk').length === 0, findNotes('boss guide').join(','));
check('plain title/text search unchanged', findNotes('wave 5').join(',') === 'Boss Guide' && findNotes('milk').join(',') === 'Shopping', findNotes('milk').join(','));
check('empty query keeps every note', findNotes('').length === 2, findNotes('').join(','));
check('unknown tag hits nothing', findNotes('tag:nope').length === 0, findNotes('tag:nope').join(','));

/* ---------- 19. Heading outline panel ---------- */

const outlineMd = '# Boss Guide\n\nIntro\n\n## Wave 5\n\nText\n\n## Loot\n\n### Rare drops';
const outline = Md.outlineFromBlocks([
  { id: 'b1', type: 'text', text: outlineMd },
  { id: 'z1', type: 'zone', blocks: [{ id: 'b2', type: 'text', text: '```\n# Not a heading\n```\n#### Deep' }] },
]);
check('outline lists headings in order', outline.map((h) => h.text).join(' / ') === 'Boss Guide / Wave 5 / Loot / Rare drops / Deep', outline.map((h) => h.text).join(' / '));
check('outline keeps heading levels', outline.map((h) => h.level).join(',') === '1,2,2,3,4', outline.map((h) => h.level).join(','));
check('outline points at block and line', outline[0].blockId === 'b1' && outline[0].line === 0 && outline[1].line === 4 && outline[4].blockId === 'b2' && outline[4].line === 3, JSON.stringify(outline));
check('outline ignores headings in fenced code', !outline.some((h) => h.text === 'Not a heading'), outline.map((h) => h.text).join(' / '));
check('outline gives unique slugs', Md.outlineFromBlocks([{ id: 'b', type: 'text', text: '# Same\n## Same' }]).map((h) => h.slug).join(',') === 'same,same-2');
check('outline empty for a note without headings', Md.outlineFromBlocks([{ id: 'b', type: 'text', text: 'Just text' }]).length === 0);
check('existing heading helpers still work', Md.headingSlugs(outlineMd).length === 4 && Md.tableOfContents(outlineMd).includes('  - [Wave 5](#wave-5)'), Md.tableOfContents(outlineMd));

/* ---------- 20. Wiki link checker ---------- */

const folders = [
  { id: 'f1', name: 'Guides' },
  { id: 'f2', name: 'Gear', parentId: 'f1' },
];
const wikiNotes = [
  { id: 'n1', title: 'Boss Guide', text: 'Wave 5 #boss' },
  { id: 'n2', title: 'Wave notes', text: 'See [[Boss Guide]] and [[Missing Page]]. Also [[Boss Guide#Loot|the loot]] and [[folder:Guides]].' },
];
const broken = Md.brokenWikiLinks(wikiNotes, folders);
check('link checker lists the one broken link', broken.length === 1 && broken[0].target === 'Missing Page' && broken[0].noteTitle === 'Wave notes' && broken[0].noteId === 'n2' && broken[0].count === 1, JSON.stringify(broken));
const broken2 = Md.brokenWikiLinks(
  [{ id: 'n3', title: 'Map', text: '[[folder:Gear]] [[folder:Guides / Gear]] [[folder:Hidden]] [[Missing]] and [[Missing|alias]]' }],
  folders
);
check('folder links resolve by name and path', !broken2.some((entry) => /Gear/.test(entry.target)), JSON.stringify(broken2));
check('bad folder and repeated link are reported once', broken2.length === 2 && broken2[0].target === 'folder:Hidden' && broken2[1].target === 'Missing' && broken2[1].count === 2, JSON.stringify(broken2));
check('derived title resolves a wiki link', Md.brokenWikiLinks([{ id: 'n4', title: '', text: '# Derived Title' }, { id: 'n5', title: 'Src', text: '[[Derived Title]]' }], []).length === 0);
check('all good links give an empty list', Md.brokenWikiLinks(wikiNotes.slice(0, 1), folders).length === 0);

/* ---------- 21. Create a reminder from the open note ---------- */

const now = new Date(2026, 11, 23, 10, 0, 0);
const defaults = Md.reminderDefaultsFromNote('Boss Guide', now);
const due = new Date(defaults.due);
check('reminder is due tomorrow at 09:00', defaults.text === 'Boss Guide' && due.getFullYear() === 2026 && due.getMonth() === 11 && due.getDate() === 24 && due.getHours() === 9 && due.getMinutes() === 0 && defaults.label === 'tomorrow 09:00', due.toString());
const normRem = Shared.normalizeReminder({ id: 'r1', text: defaults.text, due: defaults.due });
check('reminder data passes the shared normalizer', normRem && normRem.text === 'Boss Guide' && normRem.due === defaults.due && normRem.nextDue === defaults.due && normRem.done === false && normRem.notified === false, JSON.stringify(normRem));
check('untitled note gives the fallback reminder text', Md.reminderDefaultsFromNote('   ', now).text === 'Untitled note');
const rolled = new Date(Md.reminderDefaultsFromNote('x', new Date(2026, 11, 31, 23, 0, 0)).due);
check('reminder date rolls over the year', rolled.getFullYear() === 2027 && rolled.getMonth() === 0 && rolled.getDate() === 1 && rolled.getHours() === 9, rolled.toString());
check('long note title is capped', Md.reminderDefaultsFromNote('x'.repeat(200), now).text.length === 120);

/* ---------- 22. Send note checklist lines to Checklist ---------- */

const taskMd = '# Groceries\n- [ ] Milk\n- [x] Eggs\n* [X] Bread\n  - [ ] Nested **item**\nplain line\n1. [ ] Numbered';
const taskLines = Md.checklistLinesFromText(taskMd);
check('task lines are read with done state', taskLines.map((line) => `${line.text}:${line.done}`).join('|') === 'Milk:false|Eggs:true|Bread:true|Nested item:false|Numbered:false', JSON.stringify(taskLines));
check('no task lines gives an empty list', Md.checklistLinesFromText('Just text and a list:\n- Milk\n- [ ] no wait').length === 1, JSON.stringify(Md.checklistLinesFromText('Just text and a list:\n- Milk')));
const shelf = T.blankCheck();
const sent = Md.addTasksToChecklist(T, shelf, 'Groceries', taskLines);
const newList = shelf.lists.find((list) => list.id === sent.listId);
check('tasks go into a new checklist', sent.ok && shelf.lists.length === 2 && newList && newList.title === 'Groceries', JSON.stringify(sent));
check('tasks keep their done ticks', newList.items.length === 5 && newList.items.filter((item) => item.done).map((item) => item.text).join(',') === 'Eggs,Bread', JSON.stringify(newList.items));
check('the new checklist becomes active', shelf.active === sent.listId && shelf.lists[0].id === sent.listId, shelf.active);
check('duplicate task lines are skipped', (() => {
  const check2 = T.blankCheck();
  const res = Md.addTasksToChecklist(T, check2, 'Dup', [{ text: 'Milk', done: false }, { text: 'milk', done: true }, { text: 'Eggs', done: true }]);
  const list = check2.lists.find((entry) => entry.id === res.listId);
  return res.ok && res.added === 2 && res.skipped === 1 && list.items.length === 2 && list.items.find((i) => i.text === 'Milk').done === true;
})());
check('empty task list is refused', Md.addTasksToChecklist(T, T.blankCheck(), 'None', []).ok === false);
check('failed add removes the empty new list', (() => {
  const check3 = T.blankCheck();
  const fakeTools = { checkAction: (check, action) => (action.action === 'new-simple' ? T.checkAction(check, action) : { ok: false, error: 'full' }), blankCheck: T.blankCheck };
  const res = Md.addTasksToChecklist(fakeTools, check3, 'Broken', [{ text: 'A', done: false }]);
  return !res.ok && check3.lists.length === 1;
})());

/* ---------- 23. Per-note version history ---------- */

let ring = [];
for (let v = 1; v <= 6; v += 1) {
  ring = Md.pushNoteVersion(ring, { savedAt: `2026-12-21T10:0${v}:00.000Z`, title: `v${v}`, blocks: [{ id: `b${v}`, type: 'text', text: `v${v}` }] });
}
check('history keeps the last 5 versions', ring.length === 5 && ring.map((entry) => entry.title).join(',') === 'v2,v3,v4,v5,v6', ring.map((entry) => entry.title).join(','));
check('the earlier version is still there to restore', ring[2].title === 'v4' && ring[2].blocks[0].text === 'v4' && Md.versionPreview(ring[2], 60) === 'v4', JSON.stringify(ring[2]));
check('history limit is 5', Md.NOTE_VERSION_LIMIT === 5);
check('history snapshots are copies', (() => {
  const blocks = [{ id: 'b1', type: 'text', text: 'one' }];
  const next = Md.pushNoteVersion([], { title: 'T', blocks });
  blocks[0].text = 'changed later';
  return next[0].blocks[0].text === 'one';
})());
check('history skips an empty snapshot', Md.pushNoteVersion(ring, { title: 'empty', blocks: [] }).length === 5);
check('preview shortens long text', Md.versionPreview({ blocks: [{ id: 'b', type: 'text', text: 'word '.repeat(30) }] }, 20).length === 21 && Md.versionPreview({ blocks: [{ id: 'b', type: 'text', text: 'word '.repeat(30) }] }, 20).endsWith('…'));
check('preview of empty version', Md.versionPreview({ blocks: [] }) === 'Empty note');
check('preview strips markdown marks', Md.versionPreview({ blocks: [{ id: 'b', type: 'text', text: '# Boss **Guide**' }] }, 60) === 'Boss Guide', Md.versionPreview({ blocks: [{ id: 'b', type: 'text', text: '# Boss **Guide**' }] }, 60));

const rawHistory = [];
for (let v = 1; v <= 6; v += 1) rawHistory.push({ savedAt: `2026-12-21T10:0${v}:00.000Z`, title: `v${v}`, blocks: [{ id: `b${v}`, type: 'text', text: `v${v}` }] });
const normNote = Shared.normalizeNote({
  id: 'n1',
  title: 'T',
  blocks: [{ id: 'b', type: 'text', text: 'now' }],
  history: rawHistory.concat([{ title: 'bad', blocks: [] }]),
});
check('normalizeNote keeps the 5 newest history entries', normNote.history.length === 5 && normNote.history[0].title === 'v2' && normNote.history[4].title === 'v6', normNote.history.map((entry) => entry.title).join(','));
check('normalizeNote drops a bad history value', Shared.normalizeNote({ id: 'n2', title: 'T2', blocks: [{ id: 'b', type: 'text', text: 'x' }], history: 'nope' }).history.length === 0);

/* ---------- Summary ---------- */

let failed = 0;
results.forEach((result) => {
  if (result.ok) console.log(`PASS ${result.name}`);
  else {
    failed += 1;
    console.log(`FAIL ${result.name}${result.detail ? ` — ${result.detail}` : ''}`);
  }
});
console.log(`\nROUND 2.23 NOTES TESTS: ${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
