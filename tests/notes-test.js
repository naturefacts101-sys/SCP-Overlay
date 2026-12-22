'use strict';

/* Notes engine tests: Markdown (app/notes-md.js), saved-data rules
   (app/shared.js) and the media file store (electron/media.js). */

const path = require('path');
const fs = require('fs');
const os = require('os');
const vm = require('vm');
const Shared = require('../app/shared.js');
const Md = require('../app/notes-md.js');
const Zip = require('../app/notes-zip.js');
const { createMedia } = require('../electron/media.js');

const results = [];
const check = (name, cond, detail) => {
  results.push({ name, ok: Boolean(cond), detail: cond ? undefined : detail });
};

/* ---------- Markdown ---------- */

(() => {
  const html = Md.renderMarkdown('# Title\n\nSome **bold** and *italic* and ~~gone~~ and `code`.');
  check('md heading and inline marks', /<h1[^>]*>Title<\/h1>/.test(html) && html.includes('<strong>bold</strong>') && html.includes('<em>italic</em>') && html.includes('<del>gone</del>') && html.includes('<code'), html);

  const hl = Md.renderMarkdown('==yellow|a== ==green|b== ==blue|c== ==pink|d== ==orange|e== ==plain==', {});
  check(
    'md highlight boxes have five colours and a default',
    ['yellow', 'green', 'blue', 'pink', 'orange'].every((c) => hl.includes(`hl-${c}`)) && /hl-yellow[^>]*>plain</.test(hl),
    hl
  );

  const links = Md.renderMarkdown('[site](https://example.com "brave") [bad](javascript:alert(1)) [note](overlay:note/abc_1) [tab](overlay:tab/timer) [tabbad](overlay:tab/nope)', {});
  check('md web link carries browser pick', links.includes('data-href="https://example.com"') && links.includes('data-browser="brave"') && links.includes('nt-link-ext'), links);
  check('md unsafe link is blocked', !links.includes('href="javascript') && links.includes('nt-link-bad'), links);
  check('md internal note and tab links', links.includes('data-note="abc_1"') && links.includes('data-tab="timer"') && !links.includes('data-tab="nope"'), links);

  const wiki = Md.renderMarkdown('See [[Some Note]] and [[Missing One]].', { resolveWiki: (t) => (t === 'Some Note' ? { id: 'n9', title: 'Some Note' } : null) });
  check('md wiki link resolves to a note', wiki.includes('data-note="n9"') && wiki.includes('nt-link-missing'), wiki);

  const folderOpts = {
    resolveFolder: (t) => (t === 'All Fodder Enemies' ? { id: 'f1', title: 'All Fodder Enemies' } : null),
    resolveWiki: (t) => (t === 'All Fodder Enemies' ? { kind: 'folder', id: 'f1', title: 'All Fodder Enemies' } : null),
  };
  const folderLinks = Md.renderMarkdown('[Fodder enemy](overlay:folder/f1) and [[folder:All Fodder Enemies|Fodder enemy]] and [[All Fodder Enemies|enemies]].', folderOpts);
  check(
    'md folder links render with folder page targets and labels',
    (folderLinks.match(/data-folder-page="f1"/g) || []).length === 3 && folderLinks.includes('>Fodder enemy</a>') && folderLinks.includes('>enemies</a>') && folderLinks.includes('nt-link-folder'),
    folderLinks
  );
  check('md unknown folder wiki link stays missing', Md.renderMarkdown('[[folder:Nope]]', folderOpts).includes('nt-link-missing'), Md.renderMarkdown('[[folder:Nope]]', folderOpts));

  const table = Md.renderMarkdown('| A | B |\n| --- | --- |\n| 1 | 2 |\n| 3 | 4 |', {});
  check('md table renders header and body cells', /<table/.test(table) && /<th[^>]*>A<\/th>/.test(table) && /<td[^>]*>4<\/td>/.test(table), table);

  const lists = Md.renderMarkdown('- [ ] todo\n- [x] done\n  - child item\n- last', {});
  check('md task list and nested list', lists.includes('md-task') && lists.includes('md-task done') && lists.includes('☑') && /<ul[^>]*>[\s\S]*<li[^>]*>[\s\S]*<ul/.test(lists), lists);

  const fence = Md.renderMarkdown('```js\nconst a = 1 < 2;\n```', {});
  check('md code fence is escaped', /<pre/.test(fence) && fence.includes('&lt;') && !fence.includes('1 < 2'), fence);

  check('md raw html check', Md.hasRawHtml('<b>x</b>') === true && Md.hasRawHtml('a < b and c > d') === false);

  const escaped = Md.renderMarkdown('<b onclick="x()">bold</b><script>alert(1)</script>', {});
  check('md raw html is escaped unless allowed', !escaped.includes('<script') && !escaped.includes('<b ') && escaped.includes('&lt;b'), escaped);

  const allowed = Md.renderMarkdown('<b onclick="x()">bold</b><script>alert(1)</script>', { allowHtml: true });
  check('md allowed html keeps safe tags only', allowed.includes('<b>bold</b>') && !allowed.includes('onclick') && !allowed.includes('<script') && !allowed.includes('alert(1)'), allowed);

  const cleaned = Md.sanitizeHtml('<img src="x" onerror="alert(1)"><a href="javascript:alert(1)">x</a><i>ok</i>');
  check('html cleaner drops event handlers and javascript links', !/onerror/i.test(cleaned) && !/javascript:/i.test(cleaned) && cleaned.includes('<i>ok</i>'), cleaned);

  const chunks = Md.lineChunks('# Head\n```\ncode 1\ncode 2\n```\n| A | B |\n| --- | --- |\n| 1 | 2 |\nplain end');
  check(
    'line chunks group fences and tables',
    chunks.chunks.length === 4 &&
      chunks.chunks[0].kind === 'line' &&
      chunks.chunks[1].kind === 'fence' && chunks.chunks[1].multi === true && chunks.chunks[1].start === 1 && chunks.chunks[1].end === 4 &&
      chunks.chunks[2].kind === 'table' && chunks.chunks[2].multi === true && chunks.chunks[2].start === 5 && chunks.chunks[2].end === 7 &&
      chunks.chunks[3].kind === 'line' && chunks.chunks[3].start === 8,
    chunks.chunks
  );

  const found = Md.linksInText('Go [there](overlay:note/abc "brave") or [[Wiki]] and [web](https://example.org).');
  check('linksInText finds note, wiki and web links', found.some((l) => l.info && l.info.kind === 'note' && l.info.id === 'abc') && found.some((l) => l.wiki && l.target === 'Wiki') && found.some((l) => l.info && l.info.kind === 'web'), found);
  const foundFolder = Md.linksInText('See [Fodder enemy](overlay:folder/f1).');
  check('linksInText finds folder links', foundFolder.some((l) => l.info && l.info.kind === 'folder' && l.info.id === 'f1'), foundFolder);

  check('md title from heading', Md.deriveTitle('# My **Title**\n\nBody') === 'My Title', Md.deriveTitle('# My **Title**\n\nBody'));
  check('md plain text strips marks', Md.plainText('# Head\n==blue|boxed== and **bold** and [link](https://x.y)') === 'Head boxed and bold and link', Md.plainText('# Head\n==blue|boxed== and **bold** and [link](https://x.y)'));
  check('md browser keys', Md.browserKey('brave') === 'brave' && Md.browserKey('Firefox') === 'firefox' && Md.browserKey('nope') === '');
  check('md http url check', Md.isHttpUrl('https://example.com/a') === true && Md.isHttpUrl('http://x') === true && Md.isHttpUrl('javascript:alert(1)') === false && Md.isHttpUrl('overlay:note/x') === false);
})();

/* ---------- Shared saved-data rules ---------- */

(() => {
  const legacy = Shared.normalizeNote({ id: 'n1', text: '  hello  ', pinned: true, createdAt: '2026-01-01T00:00:00.000Z' });
  check('legacy note text becomes a text block', legacy && legacy.blocks.length === 1 && legacy.blocks[0].type === 'text' && legacy.blocks[0].text === 'hello' && legacy.text === 'hello' && legacy.pinned === true && legacy.locked === false && legacy.title === '' && legacy.folderId === null, legacy);
  check('legacy empty note is dropped', Shared.normalizeNote({ id: 'n0', text: '   ' }) === null);

  const rich = Shared.normalizeNote({
    id: 'n2',
    title: '  Rich  ',
    locked: true,
    folderId: 'folder_1',
    blocks: [
      { type: 'text', text: '**hi**' },
      { type: 'divider', thickness: 99 },
      { type: 'vsep', thickness: -5 },
      { type: 'zone', color: 'nope', blocks: [{ type: 'text', text: 'inside' }] },
      { type: 'row', columns: [{ flex: 9, blocks: [{ type: 'text', text: 'x' }] }] },
      { type: 'image', mediaId: 'media_1', drawId: 'draw_1', width: 400, crop: { x: 0.5, y: 0.5, w: 0.9, h: 0.2 } },
      { type: 'drawing', mediaId: 'media_2', width: 50 },
      { type: 'bogus' },
    ],
  });
  check('rich note keeps valid blocks', rich && rich.title === 'Rich' && rich.locked === true && rich.folderId === 'folder_1' && rich.blocks.length === 7, rich && { n: rich.blocks.length, blocks: rich.blocks.map((b) => b.type) });
  if (rich) {
    const divider = rich.blocks[1];
    const vsep = rich.blocks[2];
    const zone = rich.blocks[3];
    const row = rich.blocks[4];
    const image = rich.blocks[5];
    const drawing = rich.blocks[6];
    check('separator thickness clamped', divider.thickness === 32 && vsep.thickness === 1, { divider, vsep });
    check('zone color falls back to a valid one', Shared.NOTE_ZONE_COLORS.includes(zone.color) && zone.blocks.length === 1 && zone.blocks[0].text === 'inside', zone);
    check('row column flex clamped and blocks kept', row.columns.length === 1 && row.columns[0].flex === 4 && row.columns[0].blocks.length === 1, row);
    check('image width clamped and crop normalized', image.mediaId === 'media_1' && image.drawId === 'draw_1' && image.width === 100 && image.crop && image.crop.w === 0.9 && image.crop.h === 0.2 && image.crop.x === 0.1 && image.crop.y === 0.5, image);
    check('drawing keeps media and width', drawing.mediaId === 'media_2' && drawing.width === 50, drawing);
    check('rich note plain text derived', rich.text.includes('inside') && rich.text.includes('hi'), rich.text);
  }
  check('note with bad media id drops the image block', (() => {
    const n = Shared.normalizeNote({ id: 'n3', blocks: [{ type: 'image', mediaId: '../evil' }] });
    return !n || n.blocks.every((b) => b.type !== 'image');
  })());

  const folders = Shared.normalizeNoteFolders([
    { id: 'a', name: 'A', parentId: null },
    { id: 'b', name: 'B', parentId: 'missing' },
    { id: 'c', name: 'C', parentId: 'c' },
    { id: 'd', name: 'D', parentId: 'a' },
    { id: 'a', name: 'Dup' },
  ]);
  const byId = new Map(folders.map((f) => [f.id, f]));
  check('folders drop duplicates and fix bad parents', folders.length === 4 && !byId.has('dup') && byId.get('a').name === 'A' && byId.get('b').parentId === null && byId.get('c').parentId === null && byId.get('d').parentId === 'a', folders);

  const cyc = Shared.normalizeNoteFolders([{ id: 'x', name: 'X', parentId: 'y' }, { id: 'y', name: 'Y', parentId: 'x' }]);
  check('folder cycle is broken', cyc.every((f) => f.parentId === null || f.parentId !== f.id) && cyc.filter((f) => f.parentId === null).length >= 1, cyc);

  const ns = Shared.normalizeNotesSettings({ imageFormat: 'gif', imageConvert: false, browsers: { chrome: ' C:/chrome.exe\u0000 ', bad: 'x' } });
  check('notes settings normalized', ns.imageFormat === 'png' && ns.imageConvert === false && ns.browsers.chrome === 'C:/chrome.exe' && !('bad' in ns.browsers) && ns.browsers.edge === '', ns);
  check('notes settings convert is opt-in', Shared.normalizeNotesSettings(null).imageConvert === false && Shared.normalizeNotesSettings({ imageConvert: true }).imageConvert === true && Shared.normalizeNotesSettings({ imageFormat: 'webp' }).imageFormat === 'webp');
  check(
    'notes control size normalized',
    Shared.normalizeNotesSettings(null).controlSize === 'medium' &&
      Shared.normalizeNotesSettings({ controlSize: 'huge' }).controlSize === 'medium' &&
      Shared.normalizeNotesSettings({ controlSize: 'large' }).controlSize === 'large' &&
      Shared.normalizeNotesSettings({ controlSize: 'small' }).controlSize === 'small',
    Shared.normalizeNotesSettings({ controlSize: 'large' })
  );

  const exportNotes = [
    {
      id: 'n1',
      title: 'First Note',
      folderId: 'f2',
      pinned: false,
      updatedAt: '2026-01-02T00:00:00.000Z',
      blocks: [
        { id: 'b1', type: 'text', text: '# Heading\n\nHello **world**' },
        { id: 'b2', type: 'image', mediaId: 'media_1', drawId: 'draw_1', name: 'Shot' },
        {
          id: 'b3',
          type: 'row',
          columns: [
            { flex: 1, blocks: [{ id: 'b4', type: 'text', text: 'Left side' }] },
            { flex: 1, blocks: [{ id: 'b5', type: 'vsep', thickness: 2 }] },
            { flex: 1, blocks: [{ id: 'b6', type: 'text', text: 'Right side' }] },
          ],
        },
        { id: 'b7', type: 'divider', thickness: 2 },
      ],
    },
    { id: 'n2', title: '', folderId: null, pinned: true, updatedAt: '2026-01-01T00:00:00.000Z', blocks: [{ id: 'b8', type: 'text', text: 'Unfiled body' }] },
  ];
  const exportFolders = [
    { id: 'f1', name: 'Parent', parentId: null, createdAt: '2026-01-01T00:00:00.000Z' },
    { id: 'f2', name: 'Child', parentId: 'f1', createdAt: '2026-01-01T00:00:00.000Z' },
    { id: 'f3', name: 'Empty', parentId: null, createdAt: '2026-01-01T00:00:00.000Z' },
  ];
  const mediaUrls = { media_1: 'data:image/png;base64,AAAA', draw_1: 'data:image/png;base64,BBBB' };
  const allMd = Md.exportAllMarkdown(exportNotes, exportFolders, (id) => mediaUrls[id] || '', { date: '2026-12-18' });
  check(
    'export all markdown keeps folder paths, notes and media',
    allMd.includes('# Overlay Notes') &&
      allMd.includes('Exported: 2026-12-18') &&
      allMd.includes('## Folder: Parent / Child') &&
      allMd.includes('### First Note') &&
      allMd.includes('![Shot](data:image/png;base64,AAAA)') &&
      allMd.includes('![Drawing on top of Shot](data:image/png;base64,BBBB)') &&
      allMd.includes('Left side') &&
      allMd.includes('Right side') &&
      allMd.includes('## Unfiled') &&
      allMd.includes('Unfiled body') &&
      allMd.includes('## Folder: Empty') &&
      allMd.includes('_No notes in this folder._'),
    allMd
  );
  const oneMd = Md.noteToMarkdown(exportNotes[0], (id) => mediaUrls[id] || '', { folderPath: 'Parent / Child', date: '2026-12-18' });
  check(
    'single note markdown has title, folder and body',
    oneMd.startsWith('# First Note') && oneMd.includes('*Folder: Parent / Child*') && oneMd.includes('Hello **world**') && oneMd.includes('\n---\n'),
    oneMd
  );
  check('missing image exports a clear note', Md.blocksToMarkdown([{ type: 'image', mediaId: 'gone', name: 'Gone' }], () => '').includes('Image: Gone'));
  const capBlock = Shared.normalizeNoteBlock({ id: 'img-cap', type: 'image', mediaId: 'media1', caption: '  Wave 5 <map>  ' });
  const longCap = Shared.normalizeNoteBlock({ id: 'img-cap2', type: 'image', mediaId: 'media1', caption: 'x'.repeat(260) });
  check('image caption is kept, trimmed and capped', capBlock && capBlock.caption === 'Wave 5 <map>' && longCap && longCap.caption.length === 200, capBlock && capBlock.caption);
  const capMd = Md.blocksToMarkdown([{ type: 'image', mediaId: 'media1', name: 'Shot', caption: 'Wave 5 <map>' }], () => 'data:image/png;base64,AAAA');
  check('markdown export keeps the image caption', capMd.includes('![Shot](data:image/png;base64,AAAA)') && capMd.includes('Wave 5 <map>'), capMd);
  check('readableTextColor picks dark or light ink', Shared.readableTextColor('#7fdfae') === '#070809' && Shared.readableTextColor('#1d1e20') === '#ffffff' && Shared.readableTextColor('red') === undefined);
})();

/* ---------- v2.18: jump links, markers, TOC, folder export, settings ---------- */

(() => {
  const jumpOk = Md.renderMarkdown('There is a [hidden](overlay:jump/m1) thing.', { jumpIds: ['m1'] });
  check('md jump link renders with data-jump and no missing mark', jumpOk.includes('nt-link-jump') && jumpOk.includes('data-jump="m1"') && !jumpOk.includes('nt-link-missing'), jumpOk);
  const jumpMissing = Md.renderMarkdown('There is a [hidden](overlay:jump/m2) thing.', { jumpIds: ['m1'] });
  check('md jump link to a missing marker gets the missing mark', jumpMissing.includes('nt-link-jump') && jumpMissing.includes('nt-link-missing'), jumpMissing);
  const jumpNoOpts = Md.renderMarkdown('[x](overlay:jump/m1)', {});
  check('md jump link without marker list is missing', jumpNoOpts.includes('nt-link-missing'), jumpNoOpts);
  const jumpMd = Md.blocksToMarkdown(
    [
      { id: 't1', type: 'text', text: 'Open the [secret](overlay:jump/m1) door.' },
      { id: 'm1', type: 'marker', label: 'Secret *door*' },
    ],
    () => ''
  );
  check('blocksToMarkdown writes jump anchors and anchor links', jumpMd.includes('[secret](#jump-m1)') && jumpMd.includes('<a id="jump-m1"></a>') && jumpMd.includes('Jump marker: Secret \\*door\\*'), jumpMd);
  check('rewriteJumpLinksMarkdown changes only jump links', Md.rewriteJumpLinksMarkdown('[a](overlay:jump/m1) [b](overlay:note/n1)') === '[a](#jump-m1) [b](overlay:note/n1)', Md.rewriteJumpLinksMarkdown('[a](overlay:jump/m1) [b](overlay:note/n1)'));

  const markerNote = Shared.normalizeNote({ id: 'nm', blocks: [{ type: 'marker', label: '  Hidden thing  ' }] });
  check('marker block normalizes with a label', markerNote && markerNote.blocks[0].type === 'marker' && markerNote.blocks[0].label === 'Hidden thing', markerNote && markerNote.blocks);
  const markerLong = Shared.normalizeNote({ id: 'nm2', blocks: [{ type: 'marker', label: 'x'.repeat(200) }] });
  check('marker label clamps to 80 characters and falls back to Marker', markerLong.blocks[0].label.length === 80 && Shared.normalizeNote({ id: 'nm3', blocks: [{ type: 'marker', label: '   ' }] }).blocks[0].label === 'Marker', markerLong.blocks[0]);
  check('marker label is included in plain text', Shared.notePlainText(markerNote.blocks).includes('Hidden thing'), Shared.notePlainText(markerNote.blocks));

  const colored = Shared.normalizeNoteFolders([
    { id: 'a', name: 'A', color: '#7cc4f5' },
    { id: 'b', name: 'B', color: '#123456' },
  ]);
  check('folder colours keep only valid choices', colored[0].color === '#7cc4f5' && colored[1].color === '', colored);
  const nset = Shared.normalizeNotesSettings({ sidebarWidth: 9999, sidebarHidden: true, cardDensity: 'compact', exportCountInName: true });
  check('notes layout settings normalize', nset.sidebarWidth === 0 && nset.sidebarHidden === true && nset.cardDensity === 'compact' && nset.exportCountInName === true, nset);
  const nset2 = Shared.normalizeNotesSettings({ sidebarWidth: 321 });
  check('valid sidebar width is kept', nset2.sidebarWidth === 321 && nset2.sidebarHidden === false && nset2.cardDensity === 'comfortable' && nset2.exportCountInName === false, nset2);

  const exportNotes = [
    { id: 'n1', title: 'First Note', folderId: 'f2', updatedAt: '2026-01-02T00:00:00.000Z', blocks: [{ id: 'b1', type: 'text', text: 'Hello' }] },
    { id: 'n2', title: 'Second Note', folderId: null, updatedAt: '2026-01-01T00:00:00.000Z', blocks: [{ id: 'b2', type: 'text', text: 'Other' }] },
  ];
  const exportFolders = [
    { id: 'f1', name: 'Parent', parentId: null },
    { id: 'f2', name: 'Child', parentId: 'f1' },
    { id: 'f3', name: 'Other', parentId: null },
  ];
  const allMd = Md.exportAllMarkdown(exportNotes, exportFolders, () => '', { date: '2026-12-18' });
  check('export all has a contents list before the folders', allMd.includes('## Contents') && allMd.indexOf('## Contents') < allMd.indexOf('## Folder: Parent / Child') && allMd.includes('- Folder: Parent') && allMd.includes('  - Folder: Parent / Child') && allMd.includes('    - First Note') && allMd.includes('- Unfiled') && allMd.includes('  - Second Note'), allMd);
  const folderMd = Md.exportFolderMarkdown(exportNotes, exportFolders, 'f1', () => '', { date: '2026-12-18' });
  check('export folder markdown keeps only that folder subtree', folderMd.startsWith('# Parent') && folderMd.includes('## Folder: Parent / Child') && folderMd.includes('### First Note') && !folderMd.includes('Second Note') && !folderMd.includes('Other'), folderMd);
})();

/* ---------- v2.18: ZIP writer and bundle planner ---------- */

(() => {
  const bytes = Zip.utf8('hello zip');
  check('zip crc32 matches zlib for hello zip', Zip.crc32(bytes) === 2895475595, Zip.crc32(bytes));
  const round = Zip.bytesToBase64(new Uint8Array([0, 1, 2, 250, 255]));
  check('zip base64 round trip', Array.from(Zip.base64ToBytes(round)).join(',') === '0,1,2,250,255', round);
  const parts = Zip.dataUrlParts('data:image/png;base64,iVBORw0KGgo=');
  check('zip data URL parts decode PNG bytes', parts && parts.ext === 'png' && parts.mime === 'image/png' && parts.bytes.length === 8, parts);
  check('zip safe paths', Zip.safeSeg('  ..bad/name: *  ', 'Fallback') === 'bad-name', Zip.safeSeg('..bad/name: *  ', 'Fallback'));
  check('zip relFrom handles neighbours and parent steps', Zip.relFrom('A/B', 'A/T.md') === '../T.md' && Zip.relFrom('', 'A/T.md') === 'A/T.md' && Zip.relFrom('A/B', 'assets/x.png') === '../../assets/x.png' && Zip.relFrom('A', 'A/B/T.md') === 'B/T.md', [Zip.relFrom('A/B', 'A/T.md'), Zip.relFrom('', 'A/T.md'), Zip.relFrom('A/B', 'assets/x.png'), Zip.relFrom('A', 'A/B/T.md')]);

  const sample = Zip.createZip([
    { name: 'a.txt', data: 'alpha' },
    { name: 'dir/b.txt', data: Zip.utf8('beta') },
  ]);
  check('zip createZip starts with local file header and ends with EOCD', sample[0] === 0x50 && sample[1] === 0x4b && sample[2] === 0x03 && sample[3] === 0x04 && sample[sample.length - 22] === 0x50 && sample[sample.length - 21] === 0x4b && sample[sample.length - 20] === 0x05 && sample[sample.length - 19] === 0x06, Array.from(sample.slice(0, 4)));
  let dupFailed = false;
  try {
    Zip.createZip([{ name: 'a.txt', data: '1' }, { name: 'A.TXT', data: '2' }]);
  } catch (err) {
    dupFailed = true;
  }
  check('zip createZip rejects duplicate names differing only in case', dupFailed);

  /* Read the central directory back: file names, sizes and one file body. */
  function readCentral(zip) {
    const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
    let eocdAt = -1;
    for (let i = zip.length - 22; i >= Math.max(0, zip.length - 70000); i -= 1) {
      if (zip[i] === 0x50 && zip[i + 1] === 0x4b && zip[i + 2] === 0x05 && zip[i + 3] === 0x06) {
        eocdAt = i;
        break;
      }
    }
    if (eocdAt < 0) return null;
    const count = view.getUint16(eocdAt + 10, true);
    let at = view.getUint32(eocdAt + 16, true);
    const list = [];
    for (let n = 0; n < count; n += 1) {
      if (view.getUint32(at, true) !== 0x02014b50) return null;
      const method = view.getUint16(at + 10, true);
      const crc = view.getUint32(at + 16, true);
      const size = view.getUint32(at + 24, true);
      const nameLen = view.getUint16(at + 28, true);
      const extraLen = view.getUint16(at + 30, true);
      const commentLen = view.getUint16(at + 32, true);
      const localAt = view.getUint32(at + 42, true);
      const name = Buffer.from(zip.buffer, zip.byteOffset + at + 46, nameLen).toString('utf8');
      const lNameLen = view.getUint16(localAt + 26, true);
      const lExtraLen = view.getUint16(localAt + 28, true);
      const dataAt = localAt + 30 + lNameLen + lExtraLen;
      const body = zip.subarray(dataAt, dataAt + size);
      list.push({ name, method, crc, size, text: Buffer.from(body).toString('utf8'), crcOk: Zip.crc32(body) === crc });
      at += 46 + nameLen + extraLen + commentLen;
    }
    return list;
  }
  const got = readCentral(sample);
  check('zip central directory lists both files, stored, with correct CRC and bodies', got && got.length === 2 && got[0].name === 'a.txt' && got[0].method === 0 && got[0].text === 'alpha' && got[0].crcOk && got[1].name === 'dir/b.txt' && got[1].text === 'beta' && got[1].crcOk, got);

  const notes = [
    {
      id: 'n1',
      title: 'First Note',
      folderId: 'f2',
      updatedAt: '2026-01-02T00:00:00.000Z',
      blocks: [
        { id: 't1', type: 'text', text: 'See the [secret](overlay:jump/m1) door, [other](overlay:note/n2), [empty](overlay:folder/f3), [gone](overlay:note/missing1) and [[Second]].\n\n![Shot](overlay:media/img_1)' },
        { id: 'm1', type: 'marker', label: 'Secret door' },
      ],
    },
    {
      id: 'n2',
      title: 'Second',
      folderId: 'f1',
      updatedAt: '2026-01-01T00:00:00.000Z',
      blocks: [{ id: 't2', type: 'text', text: 'Back to [[First Note]] and [same folder child](overlay:note/n1).' }],
    },
    { id: 'n3', title: 'Loose', folderId: null, updatedAt: '2026-01-01T00:00:00.000Z', blocks: [{ id: 't3', type: 'text', text: 'Top level.' }] },
  ];
  const folders = [
    { id: 'f1', name: 'Parent', parentId: null, createdAt: '2026-01-01T00:00:00.000Z' },
    { id: 'f2', name: 'Child', parentId: 'f1', createdAt: '2026-01-01T00:00:00.000Z' },
    { id: 'f3', name: 'Empty', parentId: null, createdAt: '2026-01-01T00:00:00.000Z' },
  ];
  const media = { img_1: 'data:image/png;base64,iVBORw0KGgo=' };
  const plan = Zip.planNotesZip(notes, folders, { scope: 'all', date: '2026-12-18', media });
  const names = plan.entries.map((e) => e.name);
  const byName = new Map(plan.entries.map((e) => [e.name, e.data]));
  check(
    'zip all plan lays out root, folder pages, notes and assets',
    plan.fileName === 'overlay-notes-2026-12-18.zip' &&
      plan.count === 3 &&
      names.includes('index.md') &&
      names.includes('Parent/index.md') &&
      names.includes('Parent/Child/index.md') &&
      names.includes('Empty/index.md') &&
      names.includes('Parent/Second.md') &&
      names.includes('Parent/Child/First Note.md') &&
      names.includes('Loose.md') &&
      names.includes('assets/img_1.png'),
    names
  );
  const firstBody = byName.get('Parent/Child/First Note.md') || '';
  check(
    'zip note links are relative and working; jump links stay anchors',
    firstBody.includes('[secret](#jump-m1)') &&
      firstBody.includes('<a id="jump-m1"></a>') &&
      firstBody.includes('**⚑ Jump marker: Secret door**') &&
      firstBody.includes('[other](../Second.md)') &&
      firstBody.includes('[empty](../../Empty/index.md)') &&
      firstBody.includes('gone and [Second](../Second.md)') &&
      !firstBody.includes('overlay:note/missing1') &&
      firstBody.includes('[Second](../../Parent/Second.md)') === false &&
      firstBody.includes('![Shot](../../assets/img_1.png)'),
    firstBody
  );
  const secondBody = byName.get('Parent/Second.md') || '';
  check('zip wiki and note links from a parent folder are relative', secondBody.includes('[First Note](Child/First%20Note.md)') && secondBody.includes('[same folder child](Child/First%20Note.md)'), secondBody);
  const rootIndex = byName.get('index.md') || '';
  const childIndex = byName.get('Parent/Child/index.md') || '';
  check('zip root index lists folders and unfiled notes', rootIndex.includes('[Parent](Parent/index.md)') && rootIndex.includes('[Empty](Empty/index.md)') && rootIndex.includes('[Loose](Loose.md)') && rootIndex.includes('3 notes in 3 folders'), rootIndex);
  check('zip folder page lists direct notes and child folders', childIndex.includes('[First Note](First%20Note.md)') && childIndex.includes('[Child](../index.md)') === false && childIndex.includes('Folder page') && childIndex.includes('1 note'), childIndex);
  check('zip folder page for Parent links child page and its notes', (byName.get('Parent/index.md') || '').includes('[Child](Child/index.md)') && (byName.get('Parent/index.md') || '').includes('[Second](Second.md)') && (byName.get('Parent/index.md') || '').includes('[First Note](Child/First%20Note.md)'), byName.get('Parent/index.md'));
  const zipAll = Zip.createZip(plan.entries, { date: new Date('2026-12-18T12:00:00Z') });
  const readAll = readCentral(zipAll);
  check('zip all archive reads back with every planned file', readAll && readAll.length === plan.entries.length && readAll.every((f) => f.crcOk && f.method === 0) && readAll.some((f) => f.name === 'Parent/Child/First Note.md') && readAll.some((f) => f.name === 'assets/img_1.png'), readAll && readAll.map((f) => f.name));

  const folderPlan = Zip.planNotesZip(notes, folders, { scope: 'folder', folderId: 'f1', date: '2026-12-18', media, countInName: true });
  const fNames = folderPlan.entries.map((e) => e.name);
  const fMap = new Map(folderPlan.entries.map((e) => [e.name, e.data]));
  check(
    'zip folder plan keeps only that folder tree and puts count in the name',
    folderPlan.fileName === 'Parent-2-2026-12-18.zip' &&
      folderPlan.count === 2 &&
      folderPlan.summary.folders === 1 &&
      fNames.includes('index.md') &&
      fNames.includes('Child/index.md') &&
      fNames.includes('Second.md') &&
      fNames.includes('Child/First Note.md') &&
      !fNames.some((n) => n.includes('Loose') || n.includes('Empty')),
    fNames
  );
  check('zip folder plan root index lists direct note and child page', (fMap.get('index.md') || '').includes('[Second](Second.md)') && (fMap.get('index.md') || '').includes('[Child](Child/index.md)') && (fMap.get('index.md') || '').includes('[First Note](Child/First%20Note.md)'), fMap.get('index.md'));
  check('zip folder plan child note links up one level', (fMap.get('Child/First Note.md') || '').includes('[other](../Second.md)') && (fMap.get('Child/First Note.md') || '').includes('![Shot](../assets/img_1.png)'), fMap.get('Child/First Note.md'));

  const singlePlan = Zip.planNotesZip(notes, folders, { scope: 'note', noteId: 'n1', date: '2026-12-18', media });
  const singleMap = new Map(singlePlan.entries.map((e) => [e.name, e.data]));
  const singleBody = singleMap.get('First Note.md') || '';
  check(
    'zip single note plan has note at root, assets, anchors and no broken links',
    singlePlan.fileName === 'First-Note-2026-12-18.zip' &&
      singlePlan.entries.length === 2 &&
      singleBody.includes('[secret](#jump-m1)') &&
      singleBody.includes('![Shot](assets/img_1.png)') &&
      singleBody.includes('other,') &&
      !singleBody.includes('overlay:note/n2') &&
      !singleBody.includes('overlay:jump/'),
    singlePlan.entries.map((e) => e.name)
  );
  check('zip plan returns null when the target is gone', Zip.planNotesZip(notes, folders, { scope: 'note', noteId: 'gone' }) === null && Zip.planNotesZip(notes, folders, { scope: 'folder', folderId: 'gone' }) === null);
  const allCount = Zip.planNotesZip(notes, folders, { scope: 'all', date: '2026-12-18', media, countInName: true });
  check('zip count in name is opt-in for all notes', allCount.fileName === 'overlay-notes-3-2026-12-18.zip', allCount.fileName);
})();

/* ---------- v2.22: word meta label, table header toggle, image crop/rotate helpers, lab readout ---------- */

(() => {
  check('md countWords splits on white space', Md.countWords('  one two\nthree ') === 3 && Md.countWords('') === 0, Md.countWords('  one two\nthree '));
  check(
    'md wordMetaLabel adds reading time',
    Md.wordMetaLabel(23, 1) === '23 words · 1 min read' && Md.wordMetaLabel(1, 1) === '1 word · 1 min read' && Md.wordMetaLabel(0, 0) === '0 words · 0 min read',
    Md.wordMetaLabel(23, 1)
  );

  const withHead = Md.tableMarkdown([['Name', 'Score'], ['Ada', '95']], { header: true, cols: 2 });
  check('md tableMarkdown keeps the header row', withHead === '| Name | Score |\n| --- | --- |\n| Ada | 95 |', withHead);
  const noHead = Md.tableMarkdown([['Ada', '95'], ['Grace', '91']], { header: false, cols: 2 });
  check('md tableMarkdown without a header keeps all rows as data', noHead === '|   |   |\n| --- | --- |\n| Ada | 95 |\n| Grace | 91 |', noHead);
  check('md tableMarkdown pads short rows and cleans pipes', Md.tableMarkdown([['A|B']], { header: true, cols: 2 }) === '| A/B |   |\n| --- | --- |', Md.tableMarkdown([['A|B']], { header: true, cols: 2 }));

  const altMd = Md.blocksToMarkdown([{ id: 'b1', type: 'image', mediaId: 'img_1', name: 'photo.png', alt: 'A dark hallway' }], () => 'overlay:media/img_1');
  check('md image export uses alt text when set', altMd === '![A dark hallway](overlay:media/img_1)', altMd);
  const noAltMd = Md.blocksToMarkdown([{ id: 'b1', type: 'image', mediaId: 'img_1', name: 'photo.png', alt: '' }], () => 'overlay:media/img_1');
  check('md image export falls back to the file name', noAltMd === '![photo.png](overlay:media/img_1)', noAltMd);

  /* The text, media and lab UI files keep their helpers at top level; load them without a DOM. */
  const pureCtx = { console, Math, JSON, Number, String, Array, Object, Set, Map, RegExp, Error };
  pureCtx.window = pureCtx;
  pureCtx.NotesMd = Md;
  vm.createContext(pureCtx);
  ['app/notes-text.js', 'app/notes-media-ui.js', 'app/notes-lab.js'].forEach((file) => {
    vm.runInContext(fs.readFileSync(file, 'utf8'), pureCtx, { filename: file });
  });

  const six = ['a', 'b', 'c', 'd', 'e', 'f'].join('\n');
  const twelve = Array.from({ length: 12 }, (_, i) => `line ${i + 1}`).join('\n');
  check('long text block stays open at six lines', pureCtx.longBlockInfo(six).clamp === false && pureCtx.longBlockInfo(six).more === 0, pureCtx.longBlockInfo(six));
  check(
    'long text block collapses after six lines',
    pureCtx.longBlockInfo(twelve).clamp === true && pureCtx.longBlockInfo(twelve).show === 5 && pureCtx.longBlockInfo(twelve).more === 7,
    pureCtx.longBlockInfo(twelve)
  );
  const winLines = pureCtx.longBlockInfo('a\r\nb\r\nc\r\nd\r\ne\r\nf\r\ng');
  check('long text block handles Windows newlines', winLines.count === 7 && winLines.more === 2, winLines);

  const sq = pureCtx.fitCropRatio(1000, 1000, 1);
  check('crop 1:1 fits the whole square image', sq.x === 0 && sq.y === 0 && sq.w === 1 && sq.h === 1, sq);
  const wide = pureCtx.fitCropRatio(1000, 800, 1);
  check('crop 1:1 on a 5:4 image crops the sides evenly', wide.x === 0.1 && wide.y === 0 && wide.w === 0.8 && wide.h === 1, wide);
  const film = pureCtx.fitCropRatio(1600, 900, 16 / 9);
  check('crop 16:9 on a 16:9 image stays full', film.x === 0 && film.y === 0 && film.w === 1 && film.h === 1, film);
  const tall = pureCtx.fitCropRatio(1000, 1000, 16 / 9);
  check('crop 16:9 on a square image trims top and bottom', tall.w === 1 && Math.abs(tall.h - 0.5625) < 0.001 && Math.abs(tall.y - 0.2188) < 0.001, tall);
  check('crop shape ignores bad input', pureCtx.fitCropRatio(0, 0, 1).w === 1 && pureCtx.fitCropRatio(100, 100, 0).h === 1, pureCtx.fitCropRatio(0, 0, 1));

  const rot = pureCtx.rotateCropCW({ x: 0, y: 0, w: 0.5, h: 0.25 });
  check('rotateCropCW turns a top-left crop to the right edge', rot.x === 0.75 && rot.y === 0 && rot.w === 0.25 && rot.h === 0.5, rot);
  const rot2 = pureCtx.rotateCropCW({ x: 0.2, y: 0.1, w: 0.5, h: 0.4 });
  check('rotateCropCW keeps the box inside the image', rot2.x === 0.5 && rot2.y === 0.2 && rot2.w === 0.4 && rot2.h === 0.5, rot2);
  const rotFull = pureCtx.rotateCropCW({ x: 0, y: 0, w: 1, h: 1 });
  check('rotateCropCW keeps a full crop full', rotFull.x === 0 && rotFull.y === 0 && rotFull.w === 1 && rotFull.h === 1, rotFull);
  check('rotateCropCW rejects a missing crop', pureCtx.rotateCropCW(null) === null, pureCtx.rotateCropCW(null));

  const Lab = pureCtx.NotesLab;
  const tok = Lab ? Lab.tokenSummary('a **b** and `c`') : null;
  check('lab token summary counts tokens and kinds', tok && tok.count === 4 && tok.kinds.join(',') === 'plain,bold,code', tok);
  check('lab summary text reads plainly', Lab && Lab.summaryText(Lab.tokenSummary('**b**')) === '1 token: bold' && Lab.summaryText({ count: 0, kinds: [] }) === '0 tokens', Lab && Lab.summaryText(Lab.tokenSummary('**b**')));
})();

/* ---------- Media file store ---------- */

(() => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ov-media-'));
  const dir = path.join(tmp, 'media');
  const store = createMedia({ dir, maxBytes: 4096 });
  const png = 'data:image/png;base64,iVBORw0KGgo=';
  let r = store.save('img_1', png);
  check('media save writes file', r.ok === true && r.ext === 'png' && fs.existsSync(path.join(dir, 'img_1.png')), r);
  r = store.read('img_1');
  check('media read returns data url', r.ok === true && r.dataUrl === png, r);
  check('media save replaces extension', store.save('img_1', 'data:image/jpeg;base64,/9j/4AAQ').ok === true && !fs.existsSync(path.join(dir, 'img_1.png')) && fs.existsSync(path.join(dir, 'img_1.jpg')) && store.read('img_1').dataUrl === 'data:image/jpeg;base64,/9j/4AAQ');
  check('media rejects bad ids', store.save('../evil', png).ok === false && store.read('../evil').ok === false && store.remove('../evil').ok === false && store.save('', png).ok === false);
  check('media rejects bad data', store.save('img_2', 'data:text/html;base64,AAAA').ok === false && store.save('img_3', 'not a data url').ok === false && store.save('img_4', 'data:image/png;base64,iVBORw0KGgo=').ok === true && store.save('img_5', 'data:image/png;base64,AAAA').ok === false);
  check('media rejects too big', (() => {
    const big = createMedia({ dir, maxBytes: 8 });
    return big.save('img_big', 'data:image/png;base64,' + Buffer.alloc(64, 1).toString('base64')).ok === false;
  })());
  check('media list has saved files', store.list().some((f) => f.id === 'img_1') && store.list().some((f) => f.id === 'img_4'), store.list());
  check('media remove deletes file', store.remove('img_1').ok === true && store.read('img_1').ok === false && !fs.existsSync(path.join(dir, 'img_1.jpg')));
  check('media remove missing reports false', store.remove('img_1').ok === false);

  const dest = path.join(tmp, 'backup-media');
  store.save('keep_1', png);
  fs.mkdirSync(dest, { recursive: true });
  store.copyFiles(['keep_1', 'missing_1', '../bad'], dest);
  check('media copyFiles copies only existing valid ids', fs.existsSync(path.join(dest, 'keep_1.png')) && !fs.existsSync(path.join(dest, 'missing_1.png')));
  store.remove('keep_1');
  const restored = store.restoreFrom(dest);
  check('media restoreFrom brings files back', restored >= 1 && store.read('keep_1').ok === true && store.read('keep_1').dataUrl === png, restored);
  fs.rmSync(tmp, { recursive: true, force: true });
})();

/* ---------- Editor lock button label ---------- */
{
  const uiFile = path.join(__dirname, '..', 'app', 'notes-ui.js');
  const uiSrc = fs.readFileSync(uiFile, 'utf8');
  check('unlocked note button says Save & lock, not just Save', uiSrc.includes('title="Save and lock: links open with one click and edits stop">Save &amp; lock</button>'), uiSrc.length);
  check('locked note button says Unlock', uiSrc.includes('data-ed="lock">Unlock</button>'));
  const cssSrc = fs.readFileSync(path.join(__dirname, '..', 'app', 'notes.css'), 'utf8');
  const shrinkRule = /\.nt-ed-head > \.nt-ed-actions \{\s*flex: 0 1 auto;\s*min-width: 0;\s*max-width: 100%;\s*\}/;
  check('editor action row can shrink and wrap in a narrow card', shrinkRule.test(cssSrc));
}

/* ---------- Card view: read-only note and folder page ---------- */
{
  const uiSrc = fs.readFileSync(path.join(__dirname, '..', 'app', 'notes-ui.js'), 'utf8');
  const coreSrc = fs.readFileSync(path.join(__dirname, '..', 'app', 'notes-core.js'), 'utf8');
  const cssSrc = fs.readFileSync(path.join(__dirname, '..', 'app', 'notes.css'), 'utf8');
  check('card view is read-only by default', Shared.normalizeNotesSettings(null).cardReadOnly === true && Shared.normalizeNotesSettings({ cardReadOnly: false }).cardReadOnly === false && Shared.normalizeNotesSettings({ cardReadOnly: 'no' }).cardReadOnly === true);
  const openFp = coreSrc.slice(coreSrc.indexOf('async function openFolderPage'), coreSrc.indexOf('async function openInternalTarget'));
  check('folder links stay in the card and do not switch to Big view', openFp.length > 0 && !openFp.includes('openNotesBig') && openFp.includes('renderNotes();'), openFp.length);
  const backSrc = coreSrc.slice(coreSrc.indexOf('async function noteNavBack'), coreSrc.indexOf('/* Open the disambiguation page'));
  check('back to a folder page stays in the card', backSrc.length > 0 && !backSrc.includes('openNotesBig'), backSrc.length);
  check('read-only card helpers exist', coreSrc.includes('function noteCardReadOnly()') && coreSrc.includes('function noteIsReadOnly(note)') && coreSrc.includes('cardReadOnly !== false'));
  check('links open with one click in the read-only card', coreSrc.includes('noteIsReadOnly(note) || event.ctrlKey || event.metaKey'));
  check('card folder page renders in the card', uiSrc.includes('function renderCardFolderPage(host, folder)') && uiSrc.includes('data-role="cardFolderPage"') && uiSrc.includes('renderCardFolderPage(host, pageFolder)'));
  check('read-only card note has Edit in Big view', uiSrc.includes('data-ed="editBig"') && uiSrc.includes('Edit in Big view') && uiSrc.includes('const readOnly = locked || cardRead;'));
  check('read-only card hides the notes tools bar and uses the full card', /body\.nt-card-read \.ov-notes-bar\s*\{[^}]*display: none;/.test(cssSrc) && cssSrc.includes('.nt-card-fp .nt-canvas') && uiSrc.includes("document.body.classList.toggle('nt-card-read', cardReadPage)"));
  check('notes settings has a read-only card switch', fs.readFileSync(path.join(__dirname, '..', 'app', 'notes-tools.js'), 'utf8').includes('Read-only card view (edit notes in Big view)'));
  const ovUiSrc = fs.readFileSync(path.join(__dirname, '..', 'app', 'overhaul-ui.js'), 'utf8');
  check('selection tools keep the Selection object for static read-only text', ovUiSrc.includes('const selection = window.getSelection ? window.getSelection() : null;') && ovUiSrc.includes('const anchorNode = selection && selection.anchorNode') && ovUiSrc.includes('noteIsReadOnly(note)'));
  const cardFpSrc = uiSrc.slice(uiSrc.indexOf('function renderCardFolderPage'), uiSrc.indexOf('async function openFolderPageBig'));
  check('card folder page shows status messages', cardFpSrc.includes('data-role="edStatus"') && cardFpSrc.includes('esc(notesUi.status)'));
  check('card folder page hides the notes tools bar in every card mode', uiSrc.includes('Boolean((notesUi.activeNoteId && noteCardReadOnly()) || notesUi.activeFolderPageId)'));
  const findSrc = coreSrc.slice(coreSrc.indexOf("if (key === 'f' && !event.shiftKey)"), coreSrc.indexOf("if (key === 'n' && event.shiftKey)"));
  check('Ctrl+F from a card folder page returns to the notes list', findSrc.includes('(notesUi.activeNoteId || notesUi.activeFolderPageId)') && findSrc.includes('noteNavReset();'));
}

const failed = results.filter((r) => !r.ok);
console.log('NOTES TESTS: ' + (results.length - failed.length) + '/' + results.length + ' passed');
failed.forEach((r) => console.log('FAIL: ' + r.name + ' :: ' + JSON.stringify(r.detail)));
process.exit(failed.length ? 1 : 0);
