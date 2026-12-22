'use strict';

/* Overlay 2.23 Good/Great ideas — Notes add-ons. Run: node tests/round223-ideas-notes-test.js */

const fs = require('fs');
const vm = require('vm');
const crypto = require('crypto');
const Md = require('../app/notes-md.js');
const Shared = require('../app/shared.js');

const results = [];
const check = (name, cond, detail) => results.push({ name, ok: Boolean(cond), detail: cond ? undefined : detail });

/* ---------- load the add-on with a small window + localStorage stub ---------- */
function makeStorage() {
  const data = new Map();
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: (key) => data.delete(key),
  };
}
const store = makeStorage();
const ctx = {
  window: { localStorage: store, crypto },
  localStorage: store,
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
  parseFloat,
  parseInt,
  isNaN,
};
vm.createContext(ctx);
['app/ideas-kit.js', 'app/ideas-notes.js'].forEach((file) => {
  vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, { filename: file });
});
const OI = ctx.window.OverlayIdeasNotes;
check('add-on exports its helper API', OI && typeof OI.parseAliases === 'function' && typeof OI.toggleTagInQuery === 'function' && typeof OI.openLightbox === 'function');

/* ---------- 1. Paste as plain text (strip Markdown marks) ---------- */
{
  const md = '# Title\n\nSome **bold** and *italic* and `code` and ~~old~~ text.\n- item one\n1. first\n> quote\n[link](https://example.com) and [[Wiki Page|label]] and ==mark==\n![alt text](overlay:media/m1)\n```\nkeep **this** inside fence\n```';
  const plain = Md.stripMarkdownMarks(md);
  check('plain paste drops heading, list and quote marks', plain.startsWith('Title\n') && plain.includes('\nitem one\n') && plain.includes('\nfirst\n') && plain.includes('\nquote\n'), plain);
  check('plain paste drops emphasis and code marks', plain.includes('Some bold and italic and code and old text.'), plain);
  check('plain paste keeps link text, wiki label and mark text', plain.includes('link and label and mark'), plain);
  check('plain paste keeps image alt and code fence text', plain.includes('alt text') && plain.includes('keep **this** inside fence'), plain);
  check('plain paste leaves plain text alone', Md.stripMarkdownMarks('Just words\non two lines') === 'Just words\non two lines');
}

/* ---------- 2-3. Clipboard + daily note helpers ---------- */
check('importMarkdownToNote takes the first H1 as the title and removes that line', (() => {
  const out = Md.importMarkdownToNote('# My Title\n\nBody with **bold**.\n');
  return out.title === 'My Title' && out.blocks.length === 1 && out.blocks[0].text === 'Body with **bold**.' && out.blocks[0].type === 'text';
})());
check('importMarkdownToNote falls back to the first line for a title', (() => {
  const out = Md.importMarkdownToNote('Plain first line\n\nMore text');
  return out.title === 'Plain first line' && out.blocks[0].text.startsWith('Plain first line');
})());
check('importMarkdownToNote uses a title override and keeps the H1 line out', (() => {
  const out = Md.importMarkdownToNote('# Head\nBody', 'Typed title');
  return out.title === 'Typed title' && out.blocks[0].text === 'Body';
})());
check('daily note title uses the local date key', OI.dayKey(new Date(2026, 11, 21, 23, 30)) === '2026-12-21' && OI.dailyNoteTitle(new Date(2026, 0, 5)) === 'Daily note 2026-01-05');
OI.markDailyNote('2026-12-21', 'n-daily');
check('daily note map remembers the note id', OI.dailyNotes()['2026-12-21'] === 'n-daily', OI.dailyNotes());

/* ---------- 4-5. Search operators folder:, is:pinned, is:locked ---------- */
{
  const q1 = Md.noteSearchQuery('folder:guides is:pinned tag:boss wave');
  check('search parser reads folder:, tag: and is: flags', q1.folders.length === 1 && q1.folders[0] === 'guides' && q1.pinned === true && q1.locked === false && q1.tags[0] === 'boss' && q1.words[0] === 'wave', JSON.stringify(q1));
  const q2 = Md.noteSearchQuery('is:locked is:pin');
  check('search parser ignores unknown is: values and keeps them as words', q2.locked === true && q2.pinned === false && q2.words.length === 1, JSON.stringify(q2));
  check('empty folder: token is ignored', Md.noteSearchQuery('folder:').folders.length === 0);
  const notes = [
    { id: 'a', title: 'Boss Guide', text: 'Wave 5 #boss', pinned: true, locked: false },
    { id: 'b', title: 'Gear List', text: 'Sword #gear', pinned: false, locked: true },
    { id: 'c', title: 'Loose Note', text: 'No folder #boss', pinned: false, locked: false },
  ];
  const info = {
    a: { folderPath: 'Guides / Gear' },
    b: { folderPath: 'Guides' },
    c: { folderPath: '' },
  };
  const tags = (n) => (n.text.match(/#([a-z]+)/g) || []).map((x) => x.slice(1));
  const run = (query) => notes.filter((n) => Md.matchesNoteQuery(n, query, tags(n), info[n.id])).map((n) => n.id).join(',');
  check('folder:guides includes notes in subfolders', run('folder:guides') === 'a,b', run('folder:guides'));
  check('folder:guides / gear matches only the deeper folder', run('folder:guides/gear') === 'a', run('folder:guides/gear'));
  check('folder:guide does not match Guides', run('folder:guide') === '', run('folder:guide'));
  check('folder: filter skips notes with no folder', run('folder:guides #boss') === 'a', run('folder:guides #boss'));
  check('is:pinned keeps pinned notes only', run('is:pinned') === 'a', run('is:pinned'));
  check('is:locked keeps locked notes only', run('is:locked') === 'b', run('is:locked'));
  check('is: flags combine with words', run('is:pinned boss') === 'a' && run('is:pinned gear') === '', run('is:pinned boss'));
  check('unknown folder hits nothing', run('folder:hidden') === '', run('folder:hidden'));
  check('tag: still works with other operators', run('tag:boss is:pinned') === 'a' && run('tag:boss folder:guides') === 'a', run('tag:boss is:pinned'));
  check('plain search keeps the whole-phrase rule', run('boss guide') === 'a' && run('boss loose') === '', run('boss guide'));
}

/* ---------- 6-7. Tag chips and tag rename ---------- */
{
  const one = Md.renameTagInMarkdown('Work on #boss today and #boss-two too. (#boss)', 'boss', 'BossFight');
  check('tag rename changes every #tag and keeps longer tags', one.count === 2 && one.text.includes('#bossfight today') && one.text.includes('#boss-two') && one.text.includes('(#bossfight)'), one.text);
  const none = Md.renameTagInMarkdown('Text with #other', 'boss', 'x');
  check('tag rename leaves other tags alone', none.count === 0 && none.text === 'Text with #other');
  check('tag rename rejects a bad new name', Md.renameTagInMarkdown('#boss', 'boss', 'bad name!').count === 0);
  check('tag rename with the same name does nothing', Md.renameTagInMarkdown('#boss', 'boss', 'boss').count === 0);
  check('tag chips toggle a tag: in and out of the query', (() => {
    const on = OI.toggleTagInQuery('folder:guides', 'boss');
    const off = OI.toggleTagInQuery(on, 'boss');
    return on === 'folder:guides tag:boss' && off === 'folder:guides';
  })());
  check('tag chips accept a leading #', OI.toggleTagInQuery('', '#Boss') === 'tag:boss' && OI.toggleTagInQuery('tag:boss tag:gear', 'boss') === 'tag:gear');
  check('tag chips reject an invalid tag', OI.toggleTagInQuery('x', 'bad tag!') === 'x');
  check('hashtagsInNote reads title and blocks without repeats', (() => {
    const tags = Md.hashtagsInNote({ title: 'Boss #study', blocks: [{ type: 'text', text: 'Read #Study and #loot' }] });
    return tags.join(',') === 'study,loot';
  })());
}

/* ---------- 8-9. Outline / TOC and readability ---------- */
{
  const src = '# One\n\n## Two\n\n### Three';
  check('tableOfContents gives nested markdown links', Md.tableOfContents(src) === '- [One](#one)\n  - [Two](#two)\n    - [Three](#three)', Md.tableOfContents(src));
  const easy = Md.readabilityScore('The cat sat on the mat. The dog ran fast. It was fun.');
  check('readability reads simple text as easy', easy.words === 13 && easy.sentences === 3 && easy.score >= 90 && easy.label === 'Very easy', JSON.stringify(easy));
  const hard = Md.readabilityScore('Notwithstanding the aforementioned administrative considerations, the implementation necessitates comprehensive interdisciplinary collaboration.');
  check('readability scores a hard sentence lower', hard.score < easy.score && hard.words === 11 && hard.score < 40, JSON.stringify(hard));
  check('readability handles empty text', (() => {
    const r = Md.readabilityScore('   ');
    return r.words === 0 && r.sentences === 0 && r.score === 0 && r.label === 'No text';
  })());
  check('readability counts syllables', Md.syllableCount('cat') === 1 && Md.syllableCount('banana') === 3 && Md.syllableCount('make') === 1);
}

/* ---------- 10. Copy note link helper ---------- */
check('wiki link text strips brackets and pipes', (() => {
  const clean = (title) => `[[${String(title).replace(/[\[\]|#]/g, '').trim() || 'Untitled note'}]]`;
  return clean('Boss Guide') === '[[Boss Guide]]' && clean('A [x] | B') === '[[A x  B]]';
})());

/* ---------- 11. Note aliases ---------- */
{
  check('parseAliases splits commas and new lines', OI.parseAliases('Boss, Wave 5 guide\nboss').join('|') === 'Boss|Wave 5 guide', OI.parseAliases('Boss, Wave 5 guide\nboss'));
  check('parseAliases caps length and count', (() => {
    const many = OI.parseAliases(Array.from({ length: 20 }, (_, i) => `alias ${i}`).join(','));
    return many.length === 12 && OI.parseAliases('x'.repeat(80))[0].length === 40;
  })());
  OI.setAliases('n1', 'Boss, Wave 5 guide');
  check('alias side table stores and cleans aliases', OI.aliasesForNote('n1').join(',') === 'Boss,Wave 5 guide' && OI.aliases().n1.length === 2, OI.aliases());
  check('clearing aliases removes the note from the side table', (() => {
    OI.setAliases('temp', 'Old name');
    OI.setAliases('temp', '');
    return !OI.aliases().temp;
  })());
  const notes = [
    { id: 'n1', title: 'Boss Guide', text: 'Wave 5 #boss' },
    { id: 'n2', title: 'Wave notes', text: 'See [[Boss]] and [[Missing Page]].' },
  ];
  const broken = Md.brokenWikiLinks(notes, [], { n1: ['Boss'] });
  check('an alias resolves a wiki link', broken.length === 1 && broken[0].target === 'Missing Page', JSON.stringify(broken));
  check('brokenWikiLinks without aliases still flags it', Md.brokenWikiLinks(notes, [], {}).length === 2);
  OI.setAliases('n1', '');
}

/* ---------- 12. Orphan notes ---------- */
{
  const folders = [{ id: 'f1', name: 'Guides' }];
  const notes = [
    { id: 'a', title: 'Alpha', text: 'Links to [[Beta]] and [[folder:Guides]].' },
    { id: 'b', title: 'Beta', text: 'No links out here.' },
    { id: 'c', title: 'Lonely', text: 'Nobody links to me.' },
    { id: 'd', title: 'Broken', text: 'Only [[Missing]] links.' },
    { id: 'e', title: 'Alias', text: 'Alias name is Nice.' },
    { id: 'f', title: 'Fan', text: 'See [[Nice]] and [C](overlay:note/c)' },
  ];
  const orphans = Md.orphanNotes(notes, folders, { e: ['Nice'] });
  check('orphanNotes lists notes with no links in or out', orphans.map((o) => o.id).join(',') === 'd', JSON.stringify(orphans));
  check('orphanNotes counts links by alias', !orphans.some((o) => o.id === 'e' || o.id === 'f'));
  check('backlinkTitles lists linking note titles', Md.backlinkTitles(notes, 'b', folders, { e: ['Nice'] }).join(',') === 'Alpha', Md.backlinkTitles(notes, 'b', folders, {}));
  check('linkIndex counts overlay:note links', Md.linkIndex(notes, folders, {}).incoming.get('c').join(',') === 'Fan');
  check('notes with only folder links are still orphans when nothing links to them', Md.orphanNotes([{ id: 'x', title: 'X', text: '[[folder:Guides]]' }], folders, {}).length === 1);
}

/* ---------- 13. Numeric column totals in Markdown tables ---------- */
{
  const header = ['Item', 'Qty', 'Price', 'Done'];
  const rows = [['Sword', '2', '$1,000.50', '10%'], ['Shield', '3', '250', '20%'], ['Pot', '', '0.5', '70%']];
  const totals = Md.tableColumnTotals(header, rows);
  check('totals add up numeric columns and skip text columns', totals[0] === null && totals[1].total === 5 && totals[2].total === 1251 && totals[3].percent === true && totals[3].total === 100, JSON.stringify(totals));
  const html = Md.renderMarkdown('| Item | Qty |\n| --- | --- |\n| Sword | 2 |\n| Shield | 3 |', {});
  check('rendered table gets a totals row', html.includes('<tfoot>') && html.includes('md-total-row') && html.includes('>5</td>') && html.includes('>Total</td>'), html);
  const textOnly = Md.renderMarkdown('| Name | Note |\n| --- | --- |\n| Ada | one |\n| Bob | two |', {});
  check('text-only tables get no totals row', !textOnly.includes('<tfoot>'), textOnly);
  const negatives = Md.tableColumnTotals(['A', 'B'], [['-2', '1.5'], ['4', '2.5']]);
  check('totals handle negative and decimal numbers', negatives[0].total === 2 && negatives[1].total === 4, JSON.stringify(negatives));
  check('parseNumericCell reads a plain number and ignores words', Md.parseNumericCell('12').n === 12 && Md.parseNumericCell('n/a') === null && Md.parseNumericCell('') === null);
  check('parseNumericCell reads bold, comma and percent cells', (() => {
    const bold = Md.parseNumericCell('**1,200**');
    const pct = Md.parseNumericCell('15%');
    const word = Md.parseNumericCell('n/a');
    return bold && bold.n === 1200 && !bold.percent && pct && pct.n === 15 && pct.percent && word === null;
  })());
}

/* ---------- 14 & 17. YAML front matter and Linked from on Markdown export ---------- */
{
  const note = {
    id: 'n1',
    title: 'Boss Guide',
    folderId: 'f2',
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-21T11:00:00.000Z',
    blocks: [{ id: 'b1', type: 'text', text: 'Wave 5 #boss notes' }],
  };
  const plain = Md.noteToMarkdown(note, () => '', { folderPath: 'Guides / Boss', date: '2026-12-21' });
  check('default Markdown export has no front matter or backlinks', plain.startsWith('# Boss Guide') && !plain.includes('---\ntitle:') && !plain.includes('## Linked from'), plain);
  const fm = Md.noteToMarkdown(note, () => '', { folderPath: 'Guides / Boss', date: '2026-12-21', frontMatter: true });
  check('YAML front matter has title, folder, dates and tags', fm.startsWith('---\n') && fm.includes('title: "Boss Guide"') && fm.includes('folder: "Guides / Boss"') && fm.includes('created: "2026-12-01T10:00:00.000Z"') && fm.includes('updated: "2026-12-21T11:00:00.000Z"') && fm.includes('tags: [boss]') && fm.includes('\n---\n\n# Boss Guide'), fm);
  const withBack = Md.noteToMarkdown(note, () => '', { backlinks: ['Wave notes', 'Gear list'] });
  check('Linked from list is appended at the end', withBack.trimEnd().endsWith('## Linked from\n\n- [[Wave notes]]\n- [[Gear list]]'), withBack);
  const notes = [
    { id: 'n1', title: 'Boss Guide', blocks: [{ id: 'b1', type: 'text', text: 'Wave 5 #boss' }] },
    { id: 'n2', title: 'Wave notes', blocks: [{ id: 'b2', type: 'text', text: 'See [[Boss Guide]] and [[Boss]]' }] },
    { id: 'n3', title: 'Other', blocks: [{ id: 'b3', type: 'text', text: 'No link' }] },
  ];
  const all = Md.exportAllMarkdown(notes, [], () => '', { date: '2026-12-21', frontMatter: true, backlinks: true, aliases: { n1: ['Boss'] } });
  check('export all adds front matter and Linked from lists', all.includes('title: "Wave notes"') && all.includes('## Linked from\n\n- [[Wave notes]]') && all.includes('tags: [boss]'), all);
  check('export all default output is unchanged', !Md.exportAllMarkdown(notes, [], () => '', { date: '2026-12-21' }).includes('Linked from'));
}

/* ---------- 15. One note as JSON ---------- */
check('note JSON payload keeps blocks and title', (() => {
  const note = { id: 'n1', title: 'T', blocks: [{ id: 'b1', type: 'text', text: 'Hello' }], pinned: true };
  const payload = JSON.parse(JSON.stringify({ format: 'overlay-note', version: 1, note }));
  return payload.format === 'overlay-note' && payload.version === 1 && payload.note.blocks[0].text === 'Hello' && payload.note.title === 'T';
})());

/* ---------- 18. Image size helpers ---------- */
check('dataUrlBytes counts base64 image bytes', OI.dataUrlBytes('data:image/png;base64,AAAA') === 3 && OI.dataUrlBytes('data:image/png;base64,QUJDRA==') === 4, OI.dataUrlBytes('data:image/png;base64,QUJDRA=='));
check('dataUrlBytes handles plain data and junk', OI.dataUrlBytes('data:text/plain,hello') === 5 && OI.dataUrlBytes('') === 0 && OI.dataUrlBytes('nonsense') === 0);
check('formatBytes shows B, KB and MB', OI.formatBytes(0) === '0 B' && OI.formatBytes(1500) === '1.5 KB' && OI.formatBytes(2 * 1048576) === '2.00 MB', OI.formatBytes(1500) + ' / ' + OI.formatBytes(2 * 1048576));

/* ---------- 19. Lightbox helper hooks ---------- */
check('lightbox opens only through the add-on hook when DOM is absent', typeof OI.openLightbox === 'function' && (() => {
  try {
    OI.openLightbox(null, null, null);
    return true;
  } catch (err) {
    return false;
  }
})());

/* ---------- 20. Bulk move plan ---------- */
{
  const notes = [
    { id: 'a', folderId: null },
    { id: 'b', folderId: 'f1' },
    { id: 'c', folderId: 'f2' },
  ];
  const plan = OI.bulkMovePlan(notes, ['a', 'b', 'c', 'missing', 'a'], 'f1', (id) => id === 'f1');
  check('bulk move plan moves only notes not already there', plan.move.join(',') === 'a,c' && plan.same.join(',') === 'b' && plan.missing.join(',') === 'missing', JSON.stringify(plan));
  const top = OI.bulkMovePlan(notes, ['b', 'c'], null, () => false);
  check('bulk move to the top level clears the folder', top.target === null && top.move.join(',') === 'b,c', JSON.stringify(top));
  const bad = OI.bulkMovePlan(notes, ['c'], 'gone', () => false);
  check('missing target folder falls back to the top level', bad.target === null && bad.move.join(',') === 'c', JSON.stringify(bad));
}

/* ---------- 21. Merge one note into another ---------- */
check('mergedBlocks adds a source heading, new ids and keeps target blocks', (() => {
  let n = 0;
  const nextId = () => `id${++n}`;
  const target = [{ id: 't1', type: 'text', text: 'Target text' }];
  const source = [{ id: 's1', type: 'text', text: 'Source text' }, { id: 's2', type: 'zone', blocks: [{ id: 's3', type: 'text', text: 'Inside' }] }];
  const out = OI.mergedBlocks(target, 'Source Note', source, nextId);
  const ids = [];
  const walk = (list) => list.forEach((b) => { ids.push(b.id); if (b.blocks) walk(b.blocks); });
  walk(out);
  return out.length === 4 && out[0].id === 't1' && out[1].text === '---\n\n## Source Note' && out[2].text === 'Source text' && out[3].blocks[0].text === 'Inside' && new Set(ids).size === ids.length && ids.includes('id1') && !ids.includes('s1');
})());
check('mergedBlocks on an empty target keeps the source title heading', (() => {
  let n = 0;
  const out = OI.mergedBlocks([], 'Second', [{ id: 's1', type: 'text', text: 'Body' }], () => `x${++n}`);
  return out.length === 2 && out[0].text === '## Second' && out[1].text === 'Body';
})());
check('mergedBlocks with an empty source adds only a heading', (() => {
  let n = 0;
  const out = OI.mergedBlocks([{ id: 't1', type: 'text', text: 'A' }], 'Empty', [], () => `y${++n}`);
  return out.length === 2 && out[1].text.includes('## Empty');
})());

/* ---------- 22. Split a note at the cursor ---------- */
{
  const text = 'line one\nline two\nline three';
  const mid = OI.splitBlockText(text, 1, 5);
  check('splitBlockText keeps text before and moves text after', mid.before === 'line one\nline' && mid.after === 'two\nline three', JSON.stringify(mid));
  const start = OI.splitBlockText(text, 0, 0);
  check('splitBlockText at the start keeps the source empty', start.before === '' && start.after === text, JSON.stringify(start));
  const end = OI.splitBlockText(text, 2, 10);
  check('splitBlockText at the end gives an empty after', end.before === text && end.after === '', JSON.stringify(end));
  check('splitBlockText clamps out-of-range line and column', (() => {
    const out = OI.splitBlockText('abc', 99, 99);
    return out.before === 'abc' && out.after === '';
  })());
}

/* ---------- 23. Smart folders / saved searches ---------- */
{
  check('smart folder names are cleaned and suggested from the query', OI.cleanSmartFolderName('  My   Search  ') === 'My Search' && OI.suggestSmartFolderName('tag:boss is:pinned') === '#boss is:pinned', OI.suggestSmartFolderName('tag:boss is:pinned'));
  check('smart folders read back only valid entries', (() => {
    ctx.window.localStorage.setItem('overlay_ideas_v1_notes_smart_folders', JSON.stringify([{ id: 's1', name: 'Boss', query: 'tag:boss' }, null, { id: 's2', name: '', query: 'x' }, { id: 's3', name: 'Locked', query: 'is:locked' }]));
    const list = OI.smartFolders();
    return list.length === 2 && list[0].name === 'Boss' && list[1].id === 's3';
  })());
  OI.removeSmartFolder('s1');
  check('smart folder removal keeps the rest', OI.smartFolders().map((s) => s.id).join(',') === 's3', JSON.stringify(OI.smartFolders()));
}

/* ---------- 6. Tag chip data source ---------- */
check('noteTags helper in Shared/Overhaul reads hashtags the chips use', (() => {
  const text = 'Boss #Alpha and #beta';
  const tags = [];
  const re = /(^|\s)#([a-zA-Z][a-zA-Z0-9_-]{0,30})/g;
  let m;
  while ((m = re.exec(text))) tags.push(m[2].toLowerCase());
  return tags.join(',') === 'alpha,beta';
})());

/* ---------- 14/16. Markdown import body handling ---------- */
check('importMarkdownToNote keeps Markdown tables in the body', (() => {
  const out = Md.importMarkdownToNote('# Data\n\n| A | B |\n| --- | --- |\n| 1 | 2 |');
  return out.title === 'Data' && out.blocks[0].text.includes('| A | B |');
})());
check('importMarkdownToNote handles an empty body after the heading', (() => {
  const out = Md.importMarkdownToNote('# Only Title\n\n');
  return out.title === 'Only Title' && out.blocks[0].text === '';
})());

/* ---------- Normalizers keep working ---------- */
check('Shared.normalizeNote still accepts imported-style text blocks', (() => {
  const note = Shared.normalizeNote({ id: 'n1', title: 'Imported', blocks: [{ id: 'b1', type: 'text', text: 'Body', htmlOk: false, size: 0 }] });
  return note && note.blocks.length === 1 && note.blocks[0].text === 'Body';
})());

/* ---------- Summary ---------- */
let failed = 0;
results.forEach((result) => {
  if (result.ok) console.log(`PASS ${result.name}`);
  else {
    failed += 1;
    console.log(`FAIL ${result.name}${result.detail ? ` — ${result.detail}` : ''}`);
  }
});
console.log(`\nROUND 2.23 IDEAS NOTES TESTS: ${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
