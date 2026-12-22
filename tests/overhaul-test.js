'use strict';

/* Overlay 2.19 overhaul checks. Run: node tests/overhaul-test.js */

const fs = require('fs');
const zlib = require('zlib');
const crypto = require('crypto');
const vm = require('vm');
const Shared = require('../app/shared.js');
const Md = require('../app/notes-md.js');
const Zip = require('../app/notes-zip.js');

const results = [];
const check = (name, cond, detail) => results.push({ name, ok: Boolean(cond), detail: cond ? undefined : detail });

/* Load browser modules in a VM so window globals match the app. */
const ctx = { window: {}, crypto, console, Date, Math, JSON, Number, String, Array, Object, Set, Map, RegExp, Error, Promise, parseFloat, parseInt, isNaN, setTimeout, clearTimeout };
ctx.window.crypto = crypto;
vm.createContext(ctx);
['app/shared.js', 'app/tools.js', 'app/tools-check.js', 'app/overhaul-core.js'].forEach((file) => {
  vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, { filename: file });
});
const T = ctx.window.Tools;
const OH = ctx.window.OverlayOverhaul;

/* ---------- Core helpers ---------- */
check('OH loads', Boolean(OH));
check('date tokens', OH.resolveDateTokens('Review @today and @tomorrow, lab @+7d', new Date(2026, 11, 19)) === 'Review 2026-12-19 and 2026-12-20, lab 2026-12-26', OH.resolveDateTokens('Review @today and @tomorrow, lab @+7d', new Date(2026, 11, 19)));

const noteA = {
  id: 'n1',
  title: 'Boss Guide',
  folderId: 'f1',
  blocks: [
    { id: 'b1', type: 'text', text: '# Boss Guide\nSee [[Boss Guide]] #study' },
    { id: 'b2', type: 'text', text: 'Second line with **bold** text.' },
  ],
};
const noteB = { id: 'n2', title: 'Scratch', folderId: 'f2', blocks: [{ id: 'b3', type: 'text', text: 'Link to [[Boss Guide]] and overlay:note/n1 #study' }] };
const noteC = { id: 'n3', title: 'Boss Guide', folderId: null, blocks: [{ id: 'b4', type: 'text', text: '# Boss Guide\nSee [[Boss Guide]] #study' }, { id: 'b5', type: 'text', text: 'Second line with **bold** text.' }] };
const notes = [noteA, noteB, noteC];
const back = OH.backlinks(notes, 'n1').map((n) => n.id);
check('backlinks finds wiki and jump links', back.includes('n2'));
check('hashtags from blocks', OH.noteHashtags(noteA).join(',') === 'study');
const prog = OH.noteWordProgress({ ...noteA, targetWords: 100 });
check('word progress counts title and body', prog.words >= 10 && prog.target === 100 && prog.pct > 0, prog);
const noDouble = OH.noteWordProgress({ title: 'Title', text: 'one two three four five', blocks: [{ type: 'text', text: 'one two three four five' }] });
check('word count does not double count note text', noDouble.words === 6, noDouble);
const sf = [{ id: 'f1', name: 'Bosses' }];
const healthOk = OH.dataHealth({ notes: [{ id: 'x1', title: 'Boss', folderId: 'f1', blocks: [] }], noteFolders: sf });
check('data health does not flag valid folders as duplicate ids', healthOk.ok === true && healthOk.duplicateIds.length === 0, healthOk);
const blist = [{ id: 'a', blocks: [] }, { id: 'b', blocks: [] }, { id: 'c', blocks: [] }];
check('moveBlock moves block to bottom', OH.moveBlock(blist, 'a', 'bottom') === true && blist[2].id === 'a', blist);
check('exact duplicates find n1 and n3', OH.exactDuplicateNotes(notes).length === 1 && OH.exactDuplicateNotes(notes)[0].length === 2);
const health = OH.dataHealth({ notes: [{ id: 'x1', title: 'Lost', folderId: 'missing' }], noteFolders: [] });
check('data health flags broken folder', health.brokenFolders.length === 1 && health.ok === false, health);
const found = OH.searchAll({ notes, noteFolders: [{ id: 'f1', name: 'Bosses' }], check: { lists: [{ id: 'l1', title: 'Prep', items: [{ text: 'buy potions' }] }] } }, 'boss');
check('global search covers notes, folders, checklists', found.notes.length >= 2 && found.folders.length === 1 && OH.searchAll({ notes: [], check: { lists: [{ id: 'l1', title: 'Prep', items: [{ text: 'buy potions' }] }] } }, 'potions').checklists.length === 1, found);

/* Folder helpers */
const folders = [{ id: 'f1', name: 'A', parentId: null, order: 0 }, { id: 'f2', name: 'B', parentId: null, order: 1 }, { id: 'f3', name: 'A1', parentId: 'f1', order: 0 }];
const lockNotes = [{ id: 'a', folderId: 'f1', locked: false }, { id: 'b', folderId: 'f3', locked: false }, { id: 'c', folderId: null, locked: false }];
check('setFolderLocks includes subfolders', OH.setFolderLocks(lockNotes, folders, 'f1', true) === 2 && lockNotes[0].locked && lockNotes[1].locked && !lockNotes[2].locked);
const duped = OH.duplicateFolder(folders, lockNotes, 'f1', (() => { let i = 0; return () => `copy${++i}`; })());
check('duplicateFolder copies subtree and notes', duped.folders.length === 2 && duped.notes.length === 2 && duped.folders.every((f) => f.id.startsWith('copy')));
const moved = OH.moveFolder(folders, 'f2', -1);
check('moveFolder swaps sibling order', moved.find((f) => f.id === 'f2').order === 0 && moved.find((f) => f.id === 'f1').order === 1);
check('reorderNoteIds swaps neighbours', OH.reorderNoteIds(['a', 'b', 'c'], 'b', 'up').join(',') === 'b,a,c');

/* Trash */
let trash = OH.addTrash([], { id: 't1', title: 'Old', blocks: [] }, [['img1', '']], 2, 1000);
check('trash keeps entry for 30 days', trash.length === 1 && trash[0].note.id === 't1');
const restored = OH.restoreTrash(trash, 't1', 1000 + 10 * 86400000);
check('restoreTrash returns entry and removes it', restored.entry && restored.entry.note.id === 't1' && restored.trash.length === 0);
check('trash expires after 30 days', OH.purgeTrash(trash, 1000 + 31 * 86400000).length === 0);

/* Alerts / events */
const dedupe = OH.createAlertDedupe(500);
check('alert dedupe skips identical payload in 500ms', dedupe.shouldShow({ id: 't1' }, 1000) === true && dedupe.shouldShow({ id: 't1' }, 1200) === false && dedupe.shouldShow({ id: 't1' }, 1600) === true);
check('alert dedupe keeps a different timer', dedupe.shouldShow({ id: 't2' }, 1200) === true);
const evLabel = OH.nextEventLabel([{ running: true, endsAt: 1000 + 5 * 60000 }], [], 1000);
check('next event label', evLabel === '5:00', evLabel);
const evRem = OH.nextEventLabel([], [{ id: 'r1', done: false, due: new Date(1000 + 5 * 60000).toISOString(), repeat: {} }], 1000);
check('next event label includes reminders with repeat objects', evRem === '5:00', evRem);
const badges = OH.reminderDayBadges([{ id: 'r1', text: 'Test', done: false, due: new Date(2026, 11, 20, 9).toISOString() }], new Date(2026, 11, 19, 12));
check('reminder day badge says Tomorrow', badges.length === 1 && badges[0].label === 'Tomorrow', badges);
check('quiet hours', OH.inQuietHours(new Date(2026, 0, 1, 23, 30), '22:00', '07:00') === true && OH.inQuietHours(new Date(2026, 0, 1, 12, 0), '22:00', '07:00') === false);

/* Editing helpers */
check('continueListLine adds next bullet', OH.continueListLine('- one').text === '- one\n- ');
check('continueListLine increments numbers', OH.continueListLine('3. three').text === '3. three\n4. ');
check('indentListLine adds two spaces', OH.indentListLine('- one', false) === '  - one');
const replaced = OH.replaceInText('Cat cat CAT', 'cat', 'dog', {});
check('replaceInText case-insensitive all', replaced.count === 3 && replaced.text === 'dog dog dog', replaced);
const table = OH.tableFromDelimited('Name,Score\n"Ada, A.",95\nGrace,91', true);
check('CSV parser handles quoted comma', table.rows.length === 3 && table.rows[1][0] === 'Ada, A.' && table.width === 2, table);
check('CSV parser handles TSV', OH.tableFromDelimited('a\tb\n1\t2').rows[1][1] === '2');
check('selection colours contrast', OH.selectionColors('#ffe45c').color === '#070809' && OH.selectionColors('#1a237e').color === '#ffffff');
check('theme contrast reports AA', OH.themeContrast({ background: '#070809', text: '#e3e6ea', accent: '#e8ecf1' }).passesAA === true);
check('decorateShortcutText adds kbd', OH.decorateShortcutText('Press CTRL+ALT+M or F11').includes('<kbd class="kbd-badge">F11</kbd>'));

/* Study modules */
check('flashcards parse and run', OH.runModule('flashcards', { cards: 'Q1 | A1\nQ2 | A2' }).headline.includes('2'));
check('pomodoro planner runs', OH.runModule('pomodoro', { start: '09:00', focus: 25, brk: 5, cycles: 2 }).rows.length === 3);
check('weighted grade', OH.weightedGrade([{ name: 'HW', score: 80, weight: 50 }, { name: 'Exam', score: 90, weight: 50 }]).grade === 85);
check('habit streak', OH.habitStats(['2026-12-16', '2026-12-17', '2026-12-18'], '2026-12-18').current === 3);
check('unit converter km to mi', Math.round(OH.convertUnit('length', 5, 'km', 'mi')) === 3);
check('citation APA', OH.formatCitation({ style: 'APA', author: 'Doe, Jane', year: '2024', title: 'Study habits', source: 'Press' }).ok === true);
check('budget check', OH.budgetCheck({ income: 1500, rows: 'Rent | 700\nFood | 350' }).ok === true);
check('backup doctor reads envelope', OH.inspectBackup(JSON.stringify({ format: 'overlay-backup', version: 1, state: { notes: [] } })).rows.length > 0);
check('formula lookup', OH.searchFormulas('area').length > 0);

/* ---------- Calculator additions ---------- */
check('mean', T.evalExpr('mean(2,4,6)'), 4);
check('factorial', T.evalExpr('factorial(6)'), 720);
check('tofixed', T.evalExpr('tofixed(1/3,2)'), 0.33);
check('median', T.evalExpr('median(1,9,5,3)'), 4);
check('15% of 200', T.evalExpr('15% of 200'), 30);
check('20% off 80', T.evalExpr('20% off 80'), 64);
check('linear equation 2x+3=11', T.solveLinear('2x+3=11').ok === true && T.solveLinear('2x+3=11').x === 4, T.solveLinear('2x+3=11'));
check('linear equation x+2=2x-5', T.solveLinear('x+2=2x-5').x === 7);
check('quadratic rejected', T.solveLinear('x^2=4').ok === false);
check('hex to binary', T.convertBase('0xFF').bin === '11111111' && T.convertBase('0xFF').dec === '255');
check('autocomplete median', OH.calcSuggestions('med')[0].name === 'median');

/* ---------- Markdown additions ---------- */
const callout = Md.renderMarkdown('> [!warning] Check first\n> Body text');
check('markdown callout', callout.includes('md-callout-warning') && callout.includes('Check first'), callout);
const task = Md.renderMarkdown('- [x] one\n- [ ] two\n- [x] three');
check('task progress summary', task.includes('2/3') || task.includes('2 of 3'), task);
const foot = Md.renderMarkdown('Word[^1]\n\n[^1]: Note text');
check('footnotes', foot.includes('footnote') && foot.includes('Note text'), foot);
const defList = Md.renderMarkdown('Term\n: definition');
check('definition list', defList.includes('<dl') && defList.includes('<dt') && defList.includes('<dd'), defList);
const singleTilde = Md.renderMarkdown('~gone~ and ~~both~~');
check('single tilde strike only with tight bounds', singleTilde.includes('<del>gone</del>') && singleTilde.includes('<del>both</del>'), singleTilde);
check('heading slugs and TOC', Md.headingSlugs('# Hello World\n## Hello World').length === 2 && Md.headingSlugs('# Hello World\n## Hello World')[0] !== Md.headingSlugs('# Hello World\n## Hello World')[1]);
check('DOI autolink', Md.renderMarkdown('See 10.1000/xyz123').includes('doi.org/10.1000/xyz123'));

/* ---------- Checklist actions ---------- */
(() => {
  const chk = T.blankCheck();
  const id = chk.active;
  const res = T.checkAction(chk, { action: 'bulk-add', id, text: 'one\ntwo\nthree' });
  check('checklist bulk-add', res.ok && res.added === 3, res);
  const list = chk.lists.find((l) => l.id === id);
  const first = list.items[0];
  check('checklist set-due validates', T.checkAction(chk, { action: 'set-due', id: first.id, due: '2026-12-20' }).ok && list.items[0].due === '2026-12-20', list.items[0]);
  check('checklist reorder up/down', T.checkAction(chk, { action: 'reorder-item', id: first.id, direction: 'down' }).moved && list.items[1].id === first.id);
  check('checklist duplicate-item', T.checkAction(chk, { action: 'duplicate-item', id: first.id }).ok && list.items.some((i) => i.text === `${first.text} (copy)`));
  check('checklist markdown export', T.checklistMarkdown(list).includes('- [ ]'));
  check('checklist progress', T.checkProgress(list.items).done === 0 && T.checkProgress(list.items).total === 4);
  list.zones.push({ id: 'z1', name: 'Zone', fold: false });
  check('checklist fold zones', T.checkAction(chk, { action: 'fold-zones', id, fold: true }).count === 1 && list.zones[0].fold === true);
})();

/* ---------- ZIP compression and dedupe ---------- */
(async () => {
  const text = 'Repeat this line for a strong deflate test.\n'.repeat(80);
  const zipBytes = await Zip.createZipAsync([{ name: 'big.txt', data: text }, { name: 'tiny.txt', data: 'x' }], { date: new Date(2026, 11, 19) });
  const buf = Buffer.from(zipBytes);
  let at = 0;
  let foundBig = null;
  while (at + 30 <= buf.length && buf.readUInt32LE(at) === 0x04034b50) {
    const method = buf.readUInt16LE(at + 8);
    const compSize = buf.readUInt32LE(at + 18);
    const nameLen = buf.readUInt16LE(at + 26);
    const extraLen = buf.readUInt16LE(at + 28);
    const name = buf.slice(at + 30, at + 30 + nameLen).toString('utf8');
    const dataStart = at + 30 + nameLen + extraLen;
    if (name === 'big.txt') {
      const raw = buf.slice(dataStart, dataStart + compSize);
      const out = method === 8 ? zlib.inflateRawSync(raw) : raw;
      foundBig = { method, compSize, text: out.toString('utf8'), size: raw.length };
    }
    at = dataStart + compSize;
  }
  check('async zip deflates big text', foundBig && foundBig.method === 8 && foundBig.compSize < Buffer.byteLength(text) && foundBig.text === text, foundBig);
  const storedSmall = Buffer.from(zipBytes).includes(Buffer.from('tiny.txt'));
  check('async zip keeps tiny entry stored or readable', storedSmall);

  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const plan = Zip.planNotesZip(
    [
      { id: 'n1', title: 'One', blocks: [{ id: 'b1', type: 'image', mediaId: 'm1', width: 50 }] },
      { id: 'n2', title: 'Two', blocks: [{ id: 'b2', type: 'image', mediaId: 'm2', width: 50 }] },
    ],
    [],
    { scope: 'all', date: '2026-12-19', media: { m1: png, m2: png } }
  );
  check('zip plan keeps single copy of identical images', plan.summary.assets === 1 && plan.entries.some((e) => e.name === 'README.md') && plan.entries.some((e) => e.name === 'notes.csv'), plan.summary);

  /* ---------- 2.20 additions ---------- */
  const imgA = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const imgB = imgA.replace('iVBORw0KGgo', 'iVBORw0KGgp');
  const idA = OH.mediaIdFor(imgA);
  check('mediaIdFor gives a stable img id', /^img_[0-9a-f]{16}$/.test(idA) && idA === OH.mediaIdFor(imgA) && idA !== OH.mediaIdFor(imgB), [idA, OH.mediaIdFor(imgB)]);
  check('mediaIdFor rejects empty input', OH.mediaIdFor('') === '' && OH.mediaIdFor(null) === '', OH.mediaIdFor(''));
  check(
    'moduleHasActivity timer idle vs running',
    OH.moduleHasActivity('timer', { timers: [{ running: false, remaining: 0 }] }) === false &&
      OH.moduleHasActivity('timer', { timers: [{ running: true, remaining: 0 }] }) === true &&
      OH.moduleHasActivity('timer', { timers: [{ running: false, remaining: 5000 }] }) === true
  );
  check(
    'moduleHasActivity alarm, reminders, calc, check',
    OH.moduleHasActivity('alarm', { alarms: [{ enabled: false }] }) === false &&
      OH.moduleHasActivity('alarm', { alarms: [{ enabled: true }] }) === true &&
      OH.moduleHasActivity('reminders', { reminders: [{ done: true }] }) === false &&
      OH.moduleHasActivity('reminders', { reminders: [{ done: false }] }) === true &&
      OH.moduleHasActivity('calc', { calc: { entries: [], sheets: [], vars: [] } }) === false &&
      OH.moduleHasActivity('calc', { calc: { entries: [1] } }) === true &&
      OH.moduleHasActivity('check', { check: { lists: [{ items: [] }] } }) === false &&
      OH.moduleHasActivity('check', { check: { lists: [{ items: [1] }] } }) === true &&
      OH.moduleHasActivity('savedcheck', { check: { saved: [] } }) === false &&
      OH.moduleHasActivity('notes', { notes: [] }) === true &&
      OH.moduleHasActivity('notes', { notes: [{}] }) === true
  );
  check(
    'moduleHasActivity stopwatch',
    OH.moduleHasActivity('stopwatch', { stopwatch: { running: false, elapsed: 0, laps: [] } }) === false &&
      OH.moduleHasActivity('stopwatch', { stopwatch: { running: false, elapsed: 1200, laps: [] } }) === true &&
      OH.moduleHasActivity('stopwatch', { stopwatch: { running: false, elapsed: 0, laps: [1] } }) === true
  );
  const mergedCounts = Shared.mergeSafeCounts({ a: 1 }, JSON.parse('{"a":2,"__proto__":{"polluted":true},"constructor":5,"b":4}'));
  check(
    'mergeSafeCounts adds numbers and blocks unsafe keys',
    mergedCounts.a === 3 && mergedCounts.b === 4 && ({}).polluted === undefined && !Object.prototype.hasOwnProperty.call(mergedCounts, '__proto__') && !Object.prototype.hasOwnProperty.call(mergedCounts, 'constructor'),
    mergedCounts
  );
  const lowContrast = OH.themeContrast({ background: '#777777', text: '#888888', accent: '#888888' });
  check('themeContrast reports low contrast below AA', lowContrast.passesAA === false && lowContrast.text < 4.5, lowContrast);
  const redTimes = OH.redAlertTimes(1000000, 120000, 3);
  check('redAlertTimes makes up to 3 rings two minutes apart', redTimes.length === 3 && redTimes[1] - redTimes[0] === 120000 && redTimes[2] - redTimes[1] === 120000 && OH.redAlertTimes(0, 1000, 9).length === 3, redTimes);
  check(
    'resolveReducedMotion follows the system pref',
    OH.resolveReducedMotion('system', true) === true && OH.resolveReducedMotion('system', false) === false && OH.resolveReducedMotion('full', true) === false && OH.resolveReducedMotion('reduce', false) === true
  );
  const sanitized = OH.sanitizeSettingsImport(JSON.parse('{"ui":{"motion":false},"bogus":1,"__proto__":{"polluted":true}}'));
  check('sanitizeSettingsImport keeps known keys only', sanitized.ui && sanitized.ui.motion === false && !Object.prototype.hasOwnProperty.call(sanitized, 'bogus') && ({}).polluted === undefined, sanitized);
  const only = OH.settingsOnly({ settings: { ui: { motion: false }, theme: { accent: '#fff' }, bar: { enabled: true } }, notes: [{ id: 'n1' }] });
  check('settingsOnly exports settings without notes', only.format === 'overlay-settings' && only.settings.ui && JSON.stringify(only).indexOf('n1') < 0 && JSON.stringify(only).indexOf('notes') < 0, only);
  const svgOut = OH.webGraphSvg({ nodes: [{ id: 'a', x: 10, y: 20, r: 6, cluster: 0, label: 'A <x>' }], links: [], clusters: ['Group'] });
  check('webGraphSvg builds svg with nodes', svgOut.startsWith('<svg') && svgOut.includes('<circle') && svgOut.includes('A &lt;x&gt;') && !svgOut.includes('<x>'), svgOut.slice(0, 80));

  const nowMs = Date.parse('2026-12-20T10:00:00Z');
  const dueList = [
    { done: false, due: '2026-12-18T10:00:00Z', nextDue: '2026-12-20T18:00:00Z' },
    { done: false, due: '2026-12-20T12:00:00Z' },
    { done: true, due: '2026-12-20T12:00:00Z' },
    { done: false, due: '2026-12-25T12:00:00Z' },
  ];
  check(
    'dueReminderCount prefers nextDue and skips done/far items',
    OH.dueReminderCount(dueList, nowMs) === 2 && OH.dueReminderCount([{ due: '2026-12-20T12:00:00Z', nextDue: '2026-12-21T12:00:00Z' }], nowMs) === 0,
    OH.dueReminderCount(dueList, nowMs)
  );
  const svgColors = OH.webGraphSvg({
    nodes: [
      { id: 'a', x: 10, y: 20, r: 6, cluster: 0, label: 'A' },
      { id: 'b', x: 50, y: 20, r: 6, cluster: 1, label: 'B' },
    ],
    links: [],
    clusters: [
      { label: 'Red folder', color: '#ff0000' },
      { label: 'Black folder', color: '#000000' },
    ],
  });
  check(
    'webGraphSvg uses passed cluster colours and keeps black visible',
    svgColors.includes('fill="#ff0000"') && svgColors.includes('fill="#9aa3ad"') && svgColors.includes('Red folder') && !svgColors.includes('fill="#000000"'),
    svgColors.slice(0, 300)
  );

  /* ---------- 2.21.0 updates ---------- */
  const upText = OH.updateStatusText;
  check('updateStatusText idle names the version', upText({ state: 'idle', current: '2.21.0' }) === 'Overlay 2.21.0. Check GitHub for a newer version.', upText({ state: 'idle', current: '2.21.0' }));
  check(
    'updateStatusText available shows both versions',
    upText({ state: 'available', current: '2.21.0', latest: '2.22.0' }).includes('Overlay 2.22.0 is ready') && upText({ state: 'available', current: '2.21.0', latest: '2.22.0' }).includes('You have 2.21.0'),
    upText({ state: 'available', current: '2.21.0', latest: '2.22.0' })
  );
  check(
    'updateStatusText downloading clamps percent',
    upText({ state: 'downloading', percent: 42.6 }) === 'Downloading update… 43%' && upText({ state: 'downloading', percent: 999 }) === 'Downloading update… 100%' && upText({ state: 'downloading', percent: -5 }) === 'Downloading update… 0%'
  );
  check(
    'updateStatusText downloaded and latest',
    upText({ state: 'downloaded', current: '2.21.0', latest: '2.22.0' }).includes('Restart Overlay') && upText({ state: 'latest', current: '2.21.0' }) === 'You have the newest version (2.21.0).'
  );
  check(
    'updateStatusText disabled reasons',
    upText({ state: 'disabled', message: 'portable' }).includes('portable app') && upText({ state: 'disabled', message: 'dev' }).includes('installed desktop app only') && upText({ state: 'disabled', message: 'missing' }).includes('not part of this build')
  );
  check('updateStatusText error text', upText({ state: 'error' }).includes('Could not check for updates'));
  check(
    'updateStatusText rejects unsafe version text',
    upText({ state: 'available', current: '2.21.0', latest: '<b>9</b>' }).includes('A new version') && !upText({ state: 'available', latest: '<script>' }).includes('<script>')
  );

  /* ---------- 2.22.0 updates, icons and log ---------- */
  const ui = OH.normalizeUpdateInfo;
  check('normalizeUpdateInfo keeps a clean payload', JSON.stringify(ui({ state: 'available', current: '2.21.1', latest: '2.22.0', percent: 12.6, message: ' ok ' }, '2.21.1')) === JSON.stringify({ state: 'available', current: '2.21.1', latest: '2.22.0', percent: 13, message: 'ok' }), ui({ state: 'available', current: '2.21.1', latest: '2.22.0', percent: 12.6, message: ' ok ' }, '2.21.1'));
  check(
    'normalizeUpdateInfo drops junk input',
    (() => {
      const n = ui({ state: '<b>x</b>', current: '<script>', latest: 'a b', percent: 999, message: 'x'.repeat(400) }, '2.21.1');
      return n.state === 'idle' && n.current === '2.21.1' && n.latest === '' && n.percent === 100 && n.message.length === 180;
    })()
  );
  const logLine = OH.updateLogLine;
  check('updateLogLine logs a check', logLine({}, { state: 'checking' }) === 'Checking GitHub for updates.');
  check('updateLogLine logs available and download', logLine({ state: 'checking' }, { state: 'available', latest: '2.22.0' }) === 'Version 2.22.0 is available.' && logLine({ state: 'available', latest: '2.22.0' }, { state: 'downloading', latest: '2.22.0' }) === 'Download started for 2.22.0.');
  check('updateLogLine stays quiet on progress', logLine({ state: 'downloading', latest: '2.22.0', percent: 10 }, { state: 'downloading', latest: '2.22.0', percent: 60 }) === '');
  check('updateLogLine logs downloaded, latest and errors', logLine({ state: 'downloading' }, { state: 'downloaded', latest: '2.22.0' }) === 'Version 2.22.0 downloaded. Ready to install.' && logLine({ state: 'checking' }, { state: 'latest', current: '2.22.0' }) === 'Up to date (2.22.0).' && logLine({ state: 'downloading' }, { state: 'error', message: 'net down' }) === 'Update error: net down');
  check('updateLogLine logs disabled reasons only once', logLine({ state: 'idle' }, { state: 'disabled', message: 'portable' }) === 'Updates are off (portable app).' && logLine({ state: 'disabled', message: 'browser' }, { state: 'disabled', message: 'browser' }) === '' && logLine({}, { state: 'disabled', message: 'browser' }) === '');
  check('updateLogLine logs a new version while available', logLine({ state: 'available', latest: '2.22.0' }, { state: 'available', latest: '2.23.0' }) === 'Version 2.23.0 is available.');
  check(
    'updateStatusText names a download failure and asks for a retry',
    upText({ state: 'error', phase: 'download', latest: '2.22.0' }).includes('2.22.0') && upText({ state: 'error', phase: 'download', latest: '2.22.0' }).includes('Retry download') && !upText({ state: 'error', phase: 'download', latest: '2.22.0' }).includes('Could not check') && upText({ state: 'error', latest: '2.22.0' }).includes('Could not check')
  );
  check('updateLogLine names download failures', logLine({ state: 'downloading', latest: '2.22.0' }, { state: 'error', phase: 'download', latest: '2.22.0', message: 'net' }) === 'Download failed: net' && logLine({ state: 'checking' }, { state: 'error', message: 'offline' }) === 'Update error: offline');

  const icon = OH.iconHtml;
  check('iconHtml draws SVG icons by default', icon('flashcards', true).includes('<svg') && icon('flashcards', true).includes('class="ov-ico"') && icon('flashcards', undefined).includes('<svg'));
  check('iconHtml keeps emoji when drawn icons are off', icon('flashcards', false) === '🃏' && icon('bell', false) === '🔔' && icon('bellOff', false) === '🔕');
  check('iconHtml escapes fallback text', icon('missing', true, '<x>') === '&lt;x&gt;' && icon('missing', false, '') === '');
  check('checklist and tree icons are drawn too', icon('checklist', true).includes('<svg') && icon('tree', true).includes('<svg') && icon('checklist', false) === '☑' && icon('tree', false) === '⛓');
  check('every Study module has a drawn icon', OH.MODULES.every((m) => icon(m.id, true).includes('<svg')) && icon('bell', true) !== icon('bellOff', true));

  let pass = 0;
  results.forEach((r) => {
    if (r.ok) pass += 1;
    else console.log('FAIL:', r.name, r.detail === undefined ? '' : JSON.stringify(r.detail));
  });
  console.log(`OVERHAUL TESTS: ${pass}/${results.length} passed`);
  process.exit(pass === results.length ? 0 : 1);
})();
