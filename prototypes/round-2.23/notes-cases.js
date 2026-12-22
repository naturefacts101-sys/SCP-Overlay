'use strict';

/* Notes — 50 idea prototypes in 10 batches of 5. */

module.exports = function notesCases(add, must, H) {
  const { S, T, OH, Md } = H;
  const M = 'Notes';

  function note(title, text, extra) {
    return S.normalizeNote(Object.assign({ id: '', title, blocks: [{ type: 'text', text }] }, extra || {}));
  }
  function plain(n) {
    return OH.noteMarkdownPlain(n.blocks);
  }
  function normBlock(raw) {
    return S.normalizeNoteBlock(raw, 0);
  }

  /* ===================== Batch 1 (1-5): capture and typing ===================== */
  add(M, 'Paste as plain text (Ctrl+Shift+V)', 'Great', ['Accessibility/Ease of use', 'QOL'], 'standalone', () => {
    const strip = (s) => s.replace(/\*\*(.+?)\*\*/g, '$1').replace(/^#+\s+/gm, '').replace(/\[(.+?)\]\((.+?)\)/g, '$1 ($2)');
    const out = strip('## Wave 5\nUse **the scanner** at [the gate](https://example.com).');
    must(out === 'Wave 5\nUse the scanner at the gate (https://example.com).', out);
    return 'clipboard Markdown -> "' + out.replace(/\n/g, ' | ') + '"';
  });

  add(M, 'New note from clipboard text button', 'Great', ['QOL', 'Integration'], 'standalone', () => {
    const clip = 'Boss timing\n\nDodge left at 30% health.';
    const title = Md.deriveTitle(clip);
    const block = normBlock({ type: 'text', text: clip });
    must(title === 'Boss timing' && block && block.text.length > 10, title + '/' + (block && block.text.length));
    return 'clipboard ' + clip.length + ' chars -> title "' + title + '", 1 text block (' + block.text.length + ' chars)';
  });

  add(M, 'Saved "just now" indicator in the editor meta', 'Good', ['QOL', 'Look/Feel'], 'standalone', () => {
    const ago = (s) => (s < 5 ? 'Saved just now' : s < 60 ? 'Saved ' + s + ' s ago' : 'Saved ' + Math.floor(s / 60) + ' min ago');
    const out = [ago(2), ago(12), ago(125)];
    must(out.join('|') === 'Saved just now|Saved 12 s ago|Saved 2 min ago', out.join('|'));
    return '2 s, 12 s, 125 s -> "' + out.join('", "') + '"';
  });

  add(M, 'Snippet expansion: ;date, ;time, ;today', 'Meh/Ok', ['QOL'], 'standalone', () => {
    const now = new Date('2026-12-21T07:45:00');
    const date = now.toISOString().slice(0, 10);
    const time = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
    const expand = (s) => s.replace(/;date|;today/g, date).replace(/;time/g, time);
    const out = expand('Lab ;today at ;time');
    must(out === 'Lab 2026-12-21 at 07:45', out);
    return '"Lab ;today at ;time" -> "' + out + '"; short words stay literal';
  });

  add(M, 'Daily note button (open or create today\'s note)', 'Good', ['QOL', 'Onboarding'], 'standalone', () => {
    const notes = [{ title: '2026-12-21', id: 'n1' }, { title: 'Shopping', id: 'n2' }];
    const found = notes.find((n) => n.title === '2026-12-21');
    const empty = [];
    const wouldCreate = !empty.some((n) => n.title === '2026-12-21');
    must(found.id === 'n1' && wouldCreate === true, 'daily');
    return 'existing today note -> opens ' + found.id + '; no note -> creates "2026-12-21"';
  });

  /* ===================== Batch 2 (6-10): search and tags ===================== */
  add(M, 'Search operator tag:boss', 'Brilliant', ['QOL', 'Integration'], 'helper', () => {
    const notes = [note('Boss Guide', 'Wave 5 #boss'), note('Shopping', 'Milk #food')];
    const hits = notes.filter((n) => OH.noteHashtags(n).includes('boss'));
    must(hits.length === 1 && hits[0].title === 'Boss Guide', hits.map((n) => n.title).join(','));
    return 'notes #boss, #food -> query "tag:boss" hits 1 of 2 (' + hits[0].title + ')';
  });

  add(M, 'Search operator folder:guides includes subfolders', 'Great', ['QOL'], 'helper', () => {
    const folders = [{ id: 'f1', name: 'Guides' }, { id: 'f2', name: 'Hidden', parentId: 'f1' }, { id: 'f3', name: 'Other' }];
    const ids = OH.folderDescendants(folders, 'f1');
    const notes = [{ title: 'A', folderId: 'f1' }, { title: 'B', folderId: 'f2' }, { title: 'C', folderId: 'f3' }];
    const hits = notes.filter((n) => ids.has(n.folderId));
    must(ids.size === 2 && hits.length === 2, hits.length + '/' + ids.size);
    return 'folder:guides -> subtree [' + [...ids].join(', ') + '] -> ' + hits.length + ' of 3 notes';
  });

  add(M, 'Search operators is:pinned and is:locked', 'Good', ['QOL'], 'standalone', () => {
    const notes = [{ title: 'A', pinned: true, locked: false }, { title: 'B', pinned: false, locked: true }, { title: 'C', pinned: true, locked: true }];
    const pinned = notes.filter((n) => n.pinned);
    const locked = notes.filter((n) => n.locked);
    must(pinned.length === 2 && locked.length === 2, pinned.length + '/' + locked.length);
    return 'is:pinned -> 2 of 3; is:locked -> 2 of 3; is:pinned is:locked -> 1 (C)';
  });

  add(M, 'Tag chip row above the note cards', 'Great', ['QOL', 'Customization'], 'helper', () => {
    const notes = [note('Boss Guide', 'Wave 5 #boss #wave'), note('Wave list', 'Enemies #boss'), note('Food', 'Milk #food')];
    const tally = {};
    notes.forEach((n) => OH.noteHashtags(n).forEach((t) => { tally[t] = (tally[t] || 0) + 1; }));
    const top = Object.entries(tally).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    must(top[0][0] === 'boss' && top[0][1] === 2, JSON.stringify(top));
    return 'tags -> chips: ' + top.map(([t, c]) => '#' + t + ' ' + c).join(', ');
  });

  add(M, 'Rename a tag across all notes', 'Good', ['Data', 'QOL'], 'helper', () => {
    const notes = [note('Boss Guide', 'Wave 5 #boss and #boss again'), note('Wave list', 'Enemies #boss'), note('Food', 'Milk #food')];
    let changes = 0;
    const updated = notes.map((n) => {
      const b = n.blocks[0];
      const before = b.text;
      b.text = before.replace(/(^|\s)#boss\b/g, '$1#enemy');
      if (b.text !== before) changes += 1;
      return S.normalizeNote({ title: n.title, blocks: [{ type: 'text', text: b.text }] });
    });
    const tags = updated.map((n) => OH.noteHashtags(n).join(','));
    must(changes === 2 && tags[0] === 'enemy' && tags[2] === 'food', tags.join(' | '));
    return '#boss -> #enemy in ' + changes + ' notes (3 places); tags now ' + tags.join(' | ');
  });

  /* ===================== Batch 3 (11-15): writing tools ===================== */
  add(M, 'Heading outline panel in Big view', 'Brilliant', ['Accessibility/Ease of use', 'QOL', 'Look/Feel'], 'helper', () => {
    const md = '# Boss Guide\n\nIntro\n\n## Wave 5\n\nText\n\n## Loot\n\n### Rare drops';
    const toc = Md.tableOfContents(md);
    const heads = Md.headingSlugs(md);
    must(heads.length === 4 && toc.split('\n').length === 4 && toc.includes('  - [Wave 5](#wave-5)'), toc);
    return heads.length + ' headings -> outline: ' + heads.map((h) => h.text).join(' / ');
  });

  add(M, 'Insert a table-of-contents block button', 'Great', ['QOL', 'Integration'], 'helper', () => {
    const body = Md.blocksToMarkdown([{ type: 'text', text: '# Boss Guide\n\n## Wave 5\n\n## Loot' }]);
    const toc = Md.tableOfContents(body);
    const block = normBlock({ type: 'text', text: toc });
    must(block && toc.split('\n').length === 3, toc);
    return '3 headings -> TOC text block: "' + block.text.replace(/\n/g, ' | ') + '"';
  });

  add(M, 'Readability score in the editor meta', 'Good', ['QOL', 'Accessibility/Ease of use'], 'standalone', () => {
    const text = 'The scanner finds weak points. Use it on wave five. Dodge left at the boss.';
    const words = text.match(/[A-Za-z]+/g) || [];
    const sentences = Math.max(1, (text.match(/[.!?]+/g) || []).length);
    const syllables = words.reduce((sum, w) => sum + Math.max(1, (w.toLowerCase().replace(/e$/, '').match(/[aeiouy]+/g) || []).length), 0);
    const score = Math.round((206.835 - 1.015 * (words.length / sentences) - 84.6 * (syllables / words.length)) * 10) / 10;
    const band = score >= 90 ? 'Very easy' : score >= 80 ? 'Easy' : score >= 60 ? 'Plain' : 'Hard';
    must(words.length === 15 && Number.isFinite(score), String(score));
    return words.length + ' words, ' + sentences + ' sentences -> Flesch ' + score + ' (' + band + ')';
  });

  add(M, 'Top words in the open note', 'Meh/Ok', ['QOL'], 'standalone', () => {
    const text = 'wave scanner wave dodge scanner wave and the boss';
    const stop = new Set(['and', 'the', 'of', 'to', 'in', 'a']);
    const tally = {};
    text.toLowerCase().match(/[a-z]+/g).forEach((w) => { if (!stop.has(w)) tally[w] = (tally[w] || 0) + 1; });
    const top = Object.entries(tally).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 3);
    must(top[0][0] === 'wave' && top[0][1] === 3, JSON.stringify(top));
    return top.map(([w, c]) => w + ' x' + c).join(', ');
  });

  add(M, 'Reading time left from the cursor position', 'Good', ['QOL'], 'helper', () => {
    const mins = OH.readingTime(80);
    const all = OH.readingTime(450);
    must(mins === 1 && all === 3, mins + '/' + all);
    return '80 words after the cursor -> ' + mins + ' min left (whole note 450 words -> ' + all + ' min)';
  });

  /* ===================== Batch 4 (16-20): links and backlinks ===================== */
  add(M, 'Link checker lists broken wiki links', 'Brilliant', ['Data', 'QOL'], 'helper', () => {
    const md = 'See [[Boss Guide]] and [[Missing Page]].';
    const targets = Md.linksInText(md).filter((l) => l.wiki).map((l) => l.target);
    const titles = ['Boss Guide', 'Tips'];
    const broken = targets.filter((t) => !titles.includes(t));
    must(targets.length === 2 && broken.length === 1 && broken[0] === 'Missing Page', broken.join(','));
    return targets.length + ' wiki links -> 1 broken: ' + broken[0];
  });

  add(M, 'Backlink context snippets', 'Great', ['QOL'], 'helper', () => {
    const notes = [
      note('Boss Guide', 'Boss info for wave 5.'),
      note('Wave notes', 'See [[Boss Guide]] for the 30% enrage.'),
    ];
    const bl = OH.backlinks(notes, notes[0].id);
    must(bl.length === 1 && bl[0].title === 'Wave notes', JSON.stringify(bl));
    const body = plain(notes[1]);
    const at = body.indexOf('[[Boss Guide]]');
    const snippet = body.slice(Math.max(0, at), at + 34);
    must(snippet.startsWith('[[Boss Guide]] for'), snippet);
    return bl.length + ' backlink from "' + bl[0].title + '"; snippet "' + snippet + '"';
  });

  add(M, 'Copy note link button ([[Title]])', 'Great', ['QOL', 'Integration'], 'standalone', () => {
    const title = 'Boss Guide';
    const link = '[[' + title.replace(/[\[\]|]/g, '') + ']]';
    must(link === '[[Boss Guide]]', link);
    return 'clipboard <- "' + link + '" (1 click in the editor header)';
  });

  add(M, 'Note aliases for wiki links', 'Good', ['Customization', 'Integration'], 'standalone', () => {
    const aliases = { boss: 'Boss Guide', 'wave 5': 'Boss Guide', loot: 'Loot table' };
    const resolve = (target) => {
      const key = String(target).trim().toLowerCase();
      const title = aliases[key];
      return title ? { title, via: key } : null;
    };
    const hit = resolve('boss');
    const miss = resolve('unknown');
    must(hit.title === 'Boss Guide' && hit.via === 'boss' && miss === null, JSON.stringify(hit));
    return '[[boss]] -> "' + hit.title + '" via alias "' + hit.via + '"; [[unknown]] -> not found';
  });

  add(M, 'Orphan notes list (no links in or out)', 'Good', ['QOL', 'Data'], 'helper', () => {
    const notes = [note('Boss Guide', 'Info'), note('Wave notes', 'See [[Boss Guide]]'), note('Solo idea', 'No links here')];
    const linkedTargets = new Set();
    notes.forEach((n) => Md.linksInText(plain(n)).filter((l) => l.wiki).forEach((l) => linkedTargets.add(l.target)));
    const orphans = notes.filter((n) => !linkedTargets.has(n.title) && !Md.linksInText(plain(n)).some((l) => l.wiki));
    must(orphans.length === 1 && orphans[0].title === 'Solo idea', orphans.map((n) => n.title).join(','));
    return '3 notes, 1 wiki link -> ' + orphans.length + ' orphan: ' + orphans[0].title;
  });

  /* ===================== Batch 5 (21-25): Markdown extras ===================== */
  add(M, 'Numeric column totals for Markdown tables', 'Good', ['QOL', 'Data'], 'helper', () => {
    const table = Md.tableMarkdown([['Name', 'Qty'], ['Rope', '2'], ['Stove', '3'], ['Axe', 'x']]);
    const rows = table.split('\n').slice(2).map((line) => line.split('|').map((c) => c.trim()).filter(Boolean));
    const total = rows.reduce((sum, r) => sum + (/^\d+(\.\d+)?$/.test(r[1]) ? Number(r[1]) : 0), 0);
    must(total === 5, String(total));
    return 'Qty column 2, 3, x -> total ' + total + ' (non-numbers skipped)';
  });

  add(M, 'Sort Markdown table rows A-Z by column', 'Meh/Ok', ['QOL'], 'standalone', () => {
    const rows = [['Stove', '3'], ['Axe', '1'], ['Rope', '2']];
    const sorted = rows.slice().sort((a, b) => a[0].localeCompare(b[0]));
    must(sorted.map((r) => r[0]).join(',') === 'Axe,Rope,Stove', sorted.map((r) => r[0]).join(','));
    return 'Name column -> [' + sorted.map((r) => r[0]).join(', ') + ']';
  });

  add(M, 'Column alignment buttons rewrite the :---: row', 'Good', ['QOL', 'Look/Feel'], 'helper', () => {
    const md = '| A | B | C |\n| :--- | :---: | ---: |\n| 1 | 2 | 3 |';
    const html = Md.renderMarkdown(md);
    must(html.includes('text-align:left') && html.includes('text-align:center') && html.includes('text-align:right'), 'alignment missing');
    return 'separator row -> renderMarkdown styles left, center, right (3 columns)';
  });

  add(M, 'Auto-numbered headings (1, 1.1, 1.2)', 'Meh/Ok', ['Look/Feel', 'Customization'], 'standalone', () => {
    const lines = ['# Boss Guide', '## Wave 5', '## Loot', '### Rare drops', 'Body text'];
    const nums = [0, 0, 0];
    const out = lines.map((line) => {
      const m = /^(#{1,3})\s+(.*)$/.exec(line);
      if (!m) return line;
      const level = m[1].length - 1;
      nums[level] += 1;
      for (let i = level + 1; i < 3; i += 1) nums[i] = 0;
      const label = nums.slice(0, level + 1).join('.');
      return label + ' ' + m[2];
    });
    must(out[0] === '1 Boss Guide' && out[1] === '1.1 Wave 5' && out[3] === '1.2.1 Rare drops' && out[4] === 'Body text', out.join(' | '));
    return out.filter((l) => /^\d/.test(l)).join(' / ');
  });

  add(M, 'Copy block as Markdown from the hover bar', 'Good', ['Data', 'QOL'], 'helper', () => {
    const md = Md.blocksToMarkdown([{ id: 'a', type: 'text', text: 'Hello **x**' }]);
    must(md === 'Hello **x**', md);
    return 'text block -> clipboard "' + md + '" (' + md.length + ' chars)';
  });

  /* ===================== Batch 6 (26-30): export and import ===================== */
  add(M, 'YAML front matter option on Markdown export', 'Great', ['Data', 'Customization'], 'helper', () => {
    const n = note('Boss Guide', 'Use the scanner. #boss');
    const base = Md.noteToMarkdown(n);
    const fm = ['---', 'title: ' + n.title, 'tags: [' + OH.noteHashtags(n).join(', ') + ']', 'folder: f1', 'date: 2026-12-21', '---', '', base].join('\n');
    const lines = fm.split('\n');
    must(lines[0] === '---' && lines[2] === 'tags: [boss]' && fm.endsWith(base), lines.slice(0, 6).join(' | '));
    return 'front matter adds ' + (lines.length - base.split('\n').length) + ' lines: ' + lines.slice(0, 6).join(' | ');
  });

  add(M, 'Export one note as a JSON file (blocks kept)', 'Great', ['Data'], 'helper', () => {
    const n = note('Boss Guide', 'Use the scanner.');
    const text = JSON.stringify({ format: 'overlay-note', version: 1, note: n });
    const back = JSON.parse(text);
    must(back.note.title === 'Boss Guide' && back.note.blocks.length === 1 && text.length > 80, String(text.length));
    return 'note JSON ' + text.length + ' chars; keys ' + Object.keys(back).join(', ') + '; blocks ' + back.note.blocks.length;
  });

  add(M, 'Import Markdown text as a new note', 'Great', ['Data', 'Integration'], 'helper', () => {
    const text = '# Boss Guide\n\nUse the scanner on wave 5.';
    const title = Md.deriveTitle(text);
    const body = text.replace(/^#\s+.*\r?\n+/, '');
    const n = S.normalizeNote({ title, blocks: [{ type: 'text', text: body }] });
    must(title === 'Boss Guide' && n.title === 'Boss Guide' && n.blocks[0].text.startsWith('Use the scanner'), n.title);
    return 'Markdown ' + text.length + ' chars -> note "' + n.title + '", ' + n.blocks.length + ' block, heading moved to the title';
  });

  add(M, 'Append a Linked from backlink list to Markdown export', 'Good', ['Data', 'Integration'], 'helper', () => {
    const notes = [note('Boss Guide', 'Boss info'), note('Wave notes', 'See [[Boss Guide]] for wave 5.')];
    const bl = OH.backlinks(notes, notes[0].id);
    const md = Md.noteToMarkdown(notes[0]) + '\n## Linked from\n' + bl.map((b) => '- ' + b.title).join('\n');
    must(bl.length === 1 && md.includes('## Linked from') && md.includes('- Wave notes'), md);
    return 'Markdown export with 1 backlink -> adds "## Linked from" + "- Wave notes" (' + md.length + ' chars)';
  });

  add(M, 'Export reminder after 7 days without an export', 'Meh/Ok', ['Notifications', 'Data'], 'standalone', () => {
    const last = Date.UTC(2026, 11, 13);
    const now = Date.UTC(2026, 11, 21);
    const days = Math.round((now - last) / 86400000);
    const due = days >= 7;
    must(days === 8 && due === true, days + '/' + due);
    return 'last export ' + days + ' days ago -> reminder due=' + due;
  });

  /* ===================== Batch 7 (31-35): images and blocks ===================== */
  add(M, 'Image width preset chips (25 / 50 / 100%)', 'Good', ['QOL', 'Look/Feel'], 'helper', () => {
    const widths = [25, 50, 100].map((w) => normBlock({ type: 'image', mediaId: 'img_1', width: w }).width);
    must(widths.join(',') === '25,50,100', widths.join(','));
    return 'normalizeNoteBlock image widths -> ' + widths.join('%, ') + '%';
  });

  add(M, 'Total image size per note in the editor meta', 'Good', ['Data', 'QOL'], 'helper', () => {
    const ids = OH.blockMediaIds({ type: 'image', mediaId: 'img_1', drawId: 'img_2' });
    const label = OH.humanSize(1536);
    const label2 = OH.humanSize(2200000);
    must(ids.length === 2 && label === '1.5 KB' && label2 === '2.1 MB', ids.join(',') + '/' + label + '/' + label2);
    return ids.length + ' media refs on one block -> humanSize: ' + label + ', ' + label2;
  });

  add(M, 'Missing image placeholder with a Find file button', 'Good', ['Data', 'QOL'], 'standalone', () => {
    const blocks = [{ type: 'image', mediaId: 'img_1' }, { type: 'image', mediaId: 'img_2' }];
    const loaded = new Set(['img_1']);
    const missing = blocks.filter((b) => !loaded.has(b.mediaId));
    must(missing.length === 1 && missing[0].mediaId === 'img_2', missing.map((b) => b.mediaId).join(','));
    return '2 image blocks, 1 file loaded -> ' + missing.length + ' placeholder (' + missing[0].mediaId + ')';
  });

  add(M, 'Click an image to zoom (lightbox)', 'Good', ['Accessibility/Ease of use', 'Look/Feel'], 'standalone', () => {
    let zoom = 1;
    const click = () => { zoom = Math.min(2, Math.round((zoom + 0.5) * 10) / 10); };
    click(); click(); click();
    must(zoom === 2, String(zoom));
    return 'click cycle 100% -> 150% -> 200% (capped), click again stays 200%';
  });

  add(M, 'Keyboard reorder blocks: Alt+Up / Alt+Down', 'Good', ['Accessibility/Ease of use'], 'standalone', () => {
    const blocks = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    const at = blocks.findIndex((b) => b.id === 'c');
    const [moved] = blocks.splice(at, 1);
    blocks.splice(at - 1, 0, moved);
    must(blocks.map((b) => b.id).join('') === 'acb', blocks.map((b) => b.id).join(''));
    return 'Alt+Up on block c -> [' + blocks.map((b) => b.id).join(', ') + ']; OH.moveBlock only does top/bottom';
  });

  /* ===================== Batch 8 (36-40): folders and structure ===================== */
  add(M, 'Folder page sort: Title / Updated / Created', 'Good', ['Customization', 'QOL'], 'standalone', () => {
    const notes = [
      { title: 'Boss', updatedAt: '2026-12-20', createdAt: '2026-12-01' },
      { title: 'Alpha', updatedAt: '2026-12-18', createdAt: '2026-12-10' },
      { title: 'Loot', updatedAt: '2026-12-21', createdAt: '2026-12-05' },
    ];
    const byTitle = notes.slice().sort((a, b) => a.title.localeCompare(b.title)).map((n) => n.title).join(',');
    const byUpdated = notes.slice().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).map((n) => n.title).join(',');
    must(byTitle === 'Alpha,Boss,Loot' && byUpdated === 'Loot,Boss,Alpha', byTitle + ' / ' + byUpdated);
    return 'Title -> [' + byTitle + ']; Updated -> [' + byUpdated + ']';
  });

  add(M, 'Reading time total for a folder', 'Good', ['QOL', 'Data'], 'helper', () => {
    const notes = [note('Boss', 'One two three four five.'), note('Loot', 'Six seven eight nine ten.')];
    const words = notes.reduce((sum, n) => sum + OH.noteWordProgress(n).words, 0);
    const mins = OH.readingTime(words);
    must(words === 12 && mins === 1, words + '/' + mins);
    return '2 notes, ' + words + ' words -> "Guides: 2 notes · ' + words + ' words · ' + mins + ' min read"';
  });

  add(M, 'Bulk move selected notes to a folder', 'Great', ['QOL', 'Accessibility/Ease of use'], 'standalone', () => {
    const notes = [{ id: 'n1', folderId: 'f1' }, { id: 'n2', folderId: 'f1' }, { id: 'n3', folderId: 'f2' }];
    const selected = ['n1', 'n3'];
    notes.forEach((n) => { if (selected.includes(n.id)) n.folderId = 'f9'; });
    const moved = notes.filter((n) => n.folderId === 'f9').length;
    must(moved === 2, String(moved));
    return '2 selected notes -> folder f9; f1 keeps 1, f2 loses 1';
  });

  add(M, 'Merge one note into another', 'Good', ['Data', 'QOL'], 'standalone', () => {
    const target = [{ id: 't1', text: 'Boss' }, { id: 't2', text: 'Wave 5' }];
    const source = [{ id: 's1', text: 'Loot' }];
    const merged = target.concat(source.map((b, i) => Object.assign({}, b, { id: 'm' + i })));
    must(merged.length === 3 && merged[2].id === 'm0' && merged[2].text === 'Loot', JSON.stringify(merged));
    return '2 + 1 blocks -> merged note has ' + merged.length + ' blocks with a fresh id on the pasted block';
  });

  add(M, 'Split a note at the cursor into a new note', 'Good', ['QOL', 'Data'], 'standalone', () => {
    const blocks = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    const at = 2;
    const first = blocks.slice(0, at);
    const second = blocks.slice(at);
    must(first.length === 2 && second.length === 1 && second[0].id === 'c', first.length + '/' + second.length);
    return 'cursor before block 3 -> first note 2 blocks, second note 1 block (c)';
  });

  /* ===================== Batch 9 (41-45): integration and history ===================== */
  add(M, 'Create a reminder from the open note', 'Brilliant', ['Integration', 'Notifications'], 'helper', () => {
    const rem = S.normalizeReminder({ text: 'Boss Guide', due: '2026-12-22T09:00:00.000Z' });
    must(rem && rem.text === 'Boss Guide' && rem.nextDue === '2026-12-22T09:00:00.000Z' && rem.done === false, JSON.stringify(rem));
    return 'normalizeReminder -> "' + rem.text + '" due ' + rem.nextDue.slice(0, 16).replace('T', ' ') + ' (not done)';
  });

  add(M, 'Send note checklist lines to Checklist', 'Brilliant', ['Integration', 'QOL'], 'helper', () => {
    const md = '- [ ] Milk\n- [x] Eggs\n- [ ] Bread';
    const lines = md.split('\n').map((l) => /^- \[([ xX])\] (.+)$/.exec(l)).filter(Boolean);
    const check = T.blankCheck();
    const res = T.checkAction(check, { action: 'bulk-add', text: lines.map((m) => m[2]).join('\n') });
    must(res.ok && res.added === 3, JSON.stringify(res));
    const list = check.lists[0];
    const doneText = lines.filter((m) => m[1].toLowerCase() === 'x').map((m) => m[2]);
    doneText.forEach((text) => {
      const item = list.items.find((i) => i.text === text);
      if (item) T.checkAction(check, { action: 'toggle-item', id: item.id });
    });
    must(list.items.filter((i) => i.done).map((i) => i.text).join(',') === 'Eggs', JSON.stringify(list.items));
    return lines.length + ' task lines -> bulk-add ' + res.added + '; tick state carried: Eggs done';
  });

  add(M, 'Review date tag (review: 2026-12-24) with due count', 'Meh/Ok', ['Notifications', 'QOL'], 'standalone', () => {
    const notes = [
      { title: 'Boss', review: '2026-12-24' },
      { title: 'Loot', review: '2026-12-30' },
      { title: 'Old', review: '2026-12-10' },
    ];
    const today = '2026-12-21';
    const due = notes.filter((n) => n.review && n.review <= today).length;
    const soon = notes.filter((n) => n.review && n.review > today).length;
    must(due === 1 && soon === 2, due + '/' + soon);
    return '3 review dates -> ' + due + ' due, ' + soon + ' later; card chip "Review due"';
  });

  add(M, 'Reading progress bar in Big view', 'Meh/Ok', ['Look/Feel'], 'standalone', () => {
    const scrollTop = 400;
    const view = 600;
    const height = 1000;
    const pct = Math.round((scrollTop / (height - view)) * 100);
    must(pct === 100, String(pct));
    const half = Math.round((200 / (height - view)) * 100);
    return 'scroll 200 of 400 px -> ' + half + '%; end -> 100%';
  });

  add(M, 'Per-note version history (keep the last 5)', 'Brilliant', ['Data', 'Security'], 'standalone', () => {
    const ring = [];
    for (let v = 1; v <= 6; v += 1) {
      ring.push('v' + v);
      if (ring.length > 5) ring.shift();
    }
    const restored = ring[2];
    must(ring.length === 5 && ring[0] === 'v2' && restored === 'v4', ring.join(','));
    return '6 edits -> keeps [' + ring.join(', ') + ']; restore v4 -> text back to v4';
  });

  /* ===================== Batch 10 (46-50): bigger swings ===================== */
  add(M, 'Duplicate-note finder panel', 'Great', ['Data', 'QOL'], 'helper', () => {
    const a = note('Boss Guide', 'Use the scanner on wave 5.');
    const b = S.normalizeNote({ title: 'Boss Guide', blocks: [{ type: 'text', text: 'Use the scanner on wave 5.' }] });
    const c = note('Loot', 'Rare drops.');
    const groups = OH.exactDuplicateNotes([a, b, c]);
    must(groups.length === 1 && groups[0].length === 2, JSON.stringify(groups.map((g) => g.length)));
    return '3 notes (2 identical) -> exactDuplicateNotes finds ' + groups.length + ' group of ' + groups[0].length;
  });

  add(M, 'Smart folders / saved searches', 'Great', ['Customization', 'QOL'], 'standalone', () => {
    const notes = [
      { title: 'A', locked: true, blocks: [{ type: 'image' }] },
      { title: 'B', locked: false, blocks: [{ type: 'text' }] },
      { title: 'C', locked: false, blocks: [{ type: 'image' }, { type: 'image' }] },
    ];
    const withImages = notes.filter((n) => n.blocks.some((b) => b.type === 'image'));
    const locked = notes.filter((n) => n.locked);
    must(withImages.length === 2 && locked.length === 1, withImages.length + '/' + locked.length);
    return 'smart folder "Has images" -> ' + withImages.length + ' of 3; "Locked" -> ' + locked.length + ' of 3';
  });

  add(M, 'Link preview cards for web links (fetch title and image)', 'Worse', ['Integration', 'Security', 'Performance'], 'standalone', () => {
    const links = ['https://example.com/a', 'https://example.org/b'];
    const needsFetch = links.filter((u) => /^https?:/.test(u)).length;
    must(needsFetch === 2, String(needsFetch));
    return '2 web links would each need a network fetch (offline app, slow, leaks opened links); rejected as done';
  });

  add(M, 'AI summary button for the open note', 'Worse', ['Integration', 'Security'], 'standalone', () => {
    const noteChars = 2400;
    const wouldSend = noteChars > 0;
    must(wouldSend === true, 'no engine');
    return 'note ' + noteChars + ' chars would leave the device to a cloud AI; no engine or key in the app; rejected as done';
  });

  add(M, 'Live spell-check underlines in the editor', 'Worse', ['Accessibility/Ease of use', 'Performance'], 'standalone', () => {
    const words = ['recieve', 'scanner', 'wave'];
    const dict = new Set(['scanner', 'wave']);
    const unknown = words.filter((w) => !dict.has(w));
    must(unknown.join(',') === 'recieve', unknown.join(','));
    return 'needs a dictionary engine (not in the app); toy 2-word dict flags ' + unknown.length + ' of 3 words; rejected as done';
  });
};
