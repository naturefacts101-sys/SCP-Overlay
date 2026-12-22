'use strict';

/* Notes core: UI state, folders, media files, block model helpers, links. */

let noteFilter = '';
let activeModal = null;
let notesSaveFlash = 0;
let notesMediaFallback = null;

const noteMediaCache = new Map();
const notesUi = {
  activeNoteId: null,
  activeFolderId: null,
  activeFolderPageId: null,
  navStack: [],
  webBack: null,
  listFolder: 'all',
  collapsed: new Set(),
  big: false,
  webView: false,
  treeDrag: null,
  lineEdit: null,
  pendingHtml: null,
  pendingImage: null,
  focusLineEdit: false,
  focusTitle: false,
  dragType: null,
  status: '',
  statusTimer: 0,
  sortAZ: false,
  lastMove: null,
  undoDelete: null,
  jumpFlashTimer: 0,
  autoExpand: null,
  history: new Map(),
  mediaUndo: new Map(),
};

/* Card view is read-only by default. The "Read-only card view" Notes setting turns it off. */
function noteCardReadOnly() {
  const big = typeof notesUi !== 'undefined' && notesUi && notesUi.big;
  return !big && Boolean(typeof settings !== 'undefined' && settings && settings.notes && settings.notes.cardReadOnly !== false);
}

function noteIsReadOnly(note) {
  return Boolean((note && note.locked) || noteCardReadOnly());
}

const NOTE_TEXT_SIZE_LABELS = ['Small', 'Normal', 'Large', 'Extra large'];

function notesFallbackMedia() {
  if (!notesMediaFallback) notesMediaFallback = new Map();
  return notesMediaFallback;
}

function getNote(id) {
  return state.notes.find((note) => note.id === id) || null;
}

function noteTitle(note) {
  if (!note) return 'Untitled note';
  if (note.title && note.title.trim()) return note.title.trim();
  const derived = NotesMd.deriveTitle(Shared.notePlainText(note.blocks));
  return derived || 'Untitled note';
}

function noteSnippet(note) {
  const text = NotesMd.plainText(note.text || Shared.notePlainText(note.blocks));
  return text.slice(0, 180) || 'Empty note';
}

/* One word rule for every counter (the meta line and the notes bar):
   the shared overhaul helper counts the typed title and the note body text. */
function noteWordCount(note) {
  if (!note) return 0;
  if (typeof window !== 'undefined' && window.OverlayOverhaul && typeof window.OverlayOverhaul.noteWordProgress === 'function') {
    return window.OverlayOverhaul.noteWordProgress(note).words;
  }
  const body = String(note.text || Shared.notePlainText(note.blocks || []));
  return NotesMd.countWords(`${String(note.title || '').trim()} ${body}`);
}

function readingMinutesFor(wordCount) {
  const n = Math.max(0, Math.floor(Number(wordCount) || 0));
  if (typeof window !== 'undefined' && window.OverlayOverhaul && typeof window.OverlayOverhaul.readingTime === 'function') {
    return window.OverlayOverhaul.readingTime(n);
  }
  return n ? Math.ceil(n / 200) : 0;
}

function wordCountLabel(note) {
  const n = noteWordCount(note);
  return NotesMd.wordMetaLabel(n, readingMinutesFor(n));
}

/* Flesch Reading Ease from the note body (not the title). */
function noteReadability(note) {
  if (!note) return { words: 0, sentences: 0, syllables: 0, score: 0, label: 'No text' };
  return NotesMd.readabilityScore(Shared.notePlainText(note.blocks || []));
}

function readabilityLabel(note) {
  const info = noteReadability(note);
  return info.words ? `Readability ${info.score} · ${info.label}` : 'Readability —';
}

/* Alias map for wiki links: { noteId: ['Other name', ...] }. Kept in an add-on side table. */
function noteAliasMap() {
  return window.OverlayIdeasNotes && typeof window.OverlayIdeasNotes.aliases === 'function' ? window.OverlayIdeasNotes.aliases() : {};
}

/* Text that a [[wiki link]] to this note uses. */
function noteWikiLink(note) {
  const title = noteTitle(note).replace(/[\[\]|#]/g, '').trim() || 'Untitled note';
  return `[[${title}]]`;
}

/* Hashtags in a note (#topic), lower case and without repeats. */
function noteTags(note) {
  if (!note) return [];
  if (typeof window !== 'undefined' && window.OverlayOverhaul && typeof window.OverlayOverhaul.noteHashtags === 'function') {
    return window.OverlayOverhaul.noteHashtags(note);
  }
  const text = `${String(note.title || '')} ${Shared.notePlainText(note.blocks || [])}`;
  const out = [];
  const seen = new Set();
  const re = /(^|\s)#([a-zA-Z][a-zA-Z0-9_-]{0,30})/g;
  let m;
  while ((m = re.exec(text))) {
    const tag = m[2].toLowerCase();
    if (seen.has(tag)) continue;
    seen.add(tag);
    out.push(tag);
    if (out.length >= 20) break;
  }
  return out;
}

function markersInNote(note) {
  const out = [];
  walkBlocks((note && note.blocks) || [], (block) => {
    if (block && block.type === 'marker') out.push(block);
  });
  return out;
}

function setNotesStatus(text, kind, opts) {
  notesUi.status = String(text || '');
  clearTimeout(notesUi.statusTimer);
  notesUi.statusTimer = 0;
  const cls = `nt-status${kind ? ` ${kind}` : ''}`;
  document.querySelectorAll('[data-role="edStatus"], [data-role="cardStatus"], [data-role="sideStatus"]').forEach((el) => {
    el.textContent = notesUi.status;
    el.className = cls;
  });
  if (opts && opts.transient && notesUi.status) {
    const shown = notesUi.status;
    notesUi.statusTimer = setTimeout(() => {
      if (notesUi.status === shown) setNotesStatus('', kind);
    }, 6000);
  }
}

/* ---------- Folders ---------- */

function folderById(id) {
  return state.noteFolders.find((folder) => folder.id === id) || null;
}

function folderChildren(parentId) {
  return state.noteFolders
    .filter((folder) => (folder.parentId || null) === (parentId || null))
    .slice()
    .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0) || a.name.localeCompare(b.name) || a.createdAt.localeCompare(b.createdAt));
}

function folderPath(id) {
  const parts = [];
  let cur = folderById(id);
  let guard = 0;
  while (cur && guard < 100) {
    parts.unshift(cur.name);
    cur = folderById(cur.parentId);
    guard += 1;
  }
  return parts.join(' / ');
}

function folderDepth(id) {
  let depth = 0;
  let cur = folderById(id);
  let guard = 0;
  while (cur && guard < 100) {
    depth += 1;
    cur = folderById(cur.parentId);
    guard += 1;
  }
  return depth;
}

function topFolder(id) {
  let cur = folderById(id);
  let guard = 0;
  while (cur && cur.parentId && guard < 100) {
    cur = folderById(cur.parentId);
    guard += 1;
  }
  return cur;
}

/* All folders in tree order, with depth. */
function allFolders(parentId = null, depth = 1, out = []) {
  folderChildren(parentId).forEach((folder) => {
    out.push({ folder, depth });
    allFolders(folder.id, depth + 1, out);
  });
  return out;
}

function folderPathOfNote(note) {
  return note && note.folderId ? folderPath(note.folderId) : '';
}

/* Folder ids from the top-level folder down to this folder. */
function folderPathIds(id) {
  const chain = [];
  let cur = folderById(id);
  let guard = 0;
  while (cur && guard < 100) {
    chain.unshift(cur.id);
    cur = folderById(cur.parentId);
    guard += 1;
  }
  return chain;
}

/* True when folderId is ancestorId or sits inside it. */
function folderContains(ancestorId, folderId) {
  let cur = folderById(folderId);
  let guard = 0;
  while (cur && guard < 100) {
    if (cur.id === ancestorId) return true;
    cur = folderById(cur.parentId);
    guard += 1;
  }
  return false;
}

/* How many extra levels sit below this folder (0 = no subfolders). */
function folderSubtreeHeight(id) {
  let height = 0;
  folderChildren(id).forEach((child) => {
    height = Math.max(height, 1 + folderSubtreeHeight(child.id));
  });
  return height;
}

function sortedNotes(notes) {
  const order = Array.isArray(state.noteOrder) ? state.noteOrder : [];
  const rank = (note) => {
    const at = order.indexOf(note.id);
    return at < 0 ? 99999 : at;
  };
  return notes.slice().sort((a, b) => {
    const pin = (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0);
    if (pin) return pin;
    if (window.notesUi && notesUi.sortManual) {
      const diff = rank(a) - rank(b);
      if (diff) return diff;
    }
    return String(b.updatedAt).localeCompare(String(a.updatedAt));
  });
}

function matchesNoteSearch(note, query) {
  if (!note) return false;
  if (typeof NotesMd !== 'undefined' && NotesMd && typeof NotesMd.matchesNoteQuery === 'function') {
    const folderText = note.folderId && typeof folderById === 'function' && folderById(note.folderId) ? folderPath(note.folderId) : '';
    return NotesMd.matchesNoteQuery(note, query, noteTags(note), { folderPath: folderText });
  }
  const q = String(query || '').trim().toLowerCase();
  if (!q) return true;
  return `${noteTitle(note)} ${note.text || ''}`.toLowerCase().includes(q);
}

/* Create a reminder from a note: its title, due tomorrow at 09:00. */
function noteRemind(note) {
  if (!note) return false;
  const limit = typeof MAX_REMINDERS !== 'undefined' ? MAX_REMINDERS : (Shared && Shared.MAX_REMINDERS) || 200;
  if (!Array.isArray(state.reminders)) state.reminders = [];
  if (state.reminders.length >= limit) {
    setNotesStatus(`You can keep ${limit} reminders. Delete one first.`, 'bad');
    return false;
  }
  const defaults = NotesMd.reminderDefaultsFromNote(noteTitle(note), new Date());
  const reminder = Shared.normalizeReminder({
    id: uid(),
    text: defaults.text,
    due: defaults.due,
    repeat: { type: 'none', weekdays: [], monthDays: [] },
    delivery: 'time',
    done: false,
    notified: false,
    nextDue: defaults.due,
    lastFired: null,
    urgency: '',
    sound: '',
  });
  if (!reminder) {
    setNotesStatus('Could not create a reminder.', 'bad');
    return false;
  }
  state.reminders.push(reminder);
  save();
  if (typeof renderReminders === 'function') renderReminders();
  setNotesStatus(`Reminder added for ${defaults.label}.`, 'good', { transient: true });
  return true;
}

/* Send the - [ ] / - [x] task lines of a note to a new checklist. */
function noteSendTasks(note) {
  if (!note) return false;
  const lines = NotesMd.checklistLinesFromText(note.text || Shared.notePlainText(note.blocks || []));
  if (!lines.length) {
    setNotesStatus('No checklist lines found. Use - [ ] task or - [x] done.', '', { transient: true });
    return false;
  }
  const Tools = window.Tools;
  if (!Tools || typeof Tools.checkAction !== 'function' || typeof Tools.blankCheck !== 'function') {
    setNotesStatus('Checklist is not ready yet.', 'bad');
    return false;
  }
  if (!state.check || !Array.isArray(state.check.lists)) state.check = Tools.blankCheck();
  const res = NotesMd.addTasksToChecklist(Tools, state.check, noteTitle(note), lines);
  if (!res || !res.ok) {
    setNotesStatus((res && res.error) || 'Could not send the tasks.', 'bad');
    return false;
  }
  save();
  if (typeof renderChecklist === 'function') renderChecklist();
  const parts = [`${res.added} ${res.added === 1 ? 'task' : 'tasks'} sent to Checklist`];
  if (res.done) parts.push(`${res.done} done`);
  if (res.skipped) parts.push(`${res.skipped} skipped`);
  setNotesStatus(`${parts.join(' · ')}.`, 'good', { transient: true });
  return true;
}

/* ---------- Save helpers ---------- */

function noteTouch(note) {
  if (!note) return;
  note.updatedAt = new Date().toISOString();
  note.text = Shared.notePlainText(note.blocks);
  save();
  const mark = document.querySelector('[data-role="saveState"]');
  if (mark) {
    const failed = typeof saveFailed !== 'undefined' && saveFailed;
    mark.classList.toggle('bad', failed);
    mark.textContent = failed ? 'Not saved — storage full' : 'Saved';
    if (failed) return;
    clearTimeout(notesSaveFlash);
    notesSaveFlash = setTimeout(() => {
      const live = document.querySelector('[data-role="saveState"]');
      if (live && live.textContent === 'Saved') live.textContent = 'Autosaved';
    }, 1400);
  }
  const wc = document.querySelector('[data-role="wordCount"]');
  if (wc && notesUi.activeNoteId === note.id) wc.textContent = wordCountLabel(note);
  const rd = document.querySelector('[data-role="readability"]');
  if (rd && notesUi.activeNoteId === note.id) rd.textContent = readabilityLabel(note);
}

/* ---------- Media files ---------- */

async function loadNoteMedia(id) {
  if (!id) return '';
  if (noteMediaCache.has(id)) return noteMediaCache.get(id);
  const pending = (async () => {
    try {
      if (OVERLAY && typeof OVERLAY.mediaLoad === 'function') {
        const reply = await OVERLAY.mediaLoad(id);
        if (reply && reply.ok && typeof reply.dataUrl === 'string' && reply.dataUrl) return reply.dataUrl;
      }
    } catch (err) {
      /* fall through to fallback */
    }
    return notesFallbackMedia().get(id) || '';
  })();
  noteMediaCache.set(id, pending);
  const url = await pending;
  if (!url) noteMediaCache.delete(id);
  return url;
}

/* Content-addressed id for new media: identical images share one file on disk. */
function newMediaId(dataUrl) {
  if (window.OverlayOverhaul && typeof OverlayOverhaul.mediaIdFor === 'function') {
    const id = OverlayOverhaul.mediaIdFor(dataUrl);
    if (id) return id;
  }
  return uid();
}

async function saveNoteMedia(id, dataUrl) {
  if (!id || typeof dataUrl !== 'string' || !/^data:image\//.test(dataUrl)) return false;
  if (OVERLAY && typeof OVERLAY.mediaSave === 'function') {
    try {
      const reply = await OVERLAY.mediaSave(id, dataUrl);
      if (!reply || !reply.ok) return false;
      noteMediaCache.set(id, Promise.resolve(dataUrl));
      return true;
    } catch (err) {
      return false;
    }
  }
  notesFallbackMedia().set(id, dataUrl);
  noteMediaCache.set(id, Promise.resolve(dataUrl));
  return true;
}

async function deleteNoteMedia(id) {
  if (!id) return;
  noteMediaCache.delete(id);
  notesFallbackMedia().delete(id);
  if (OVERLAY && typeof OVERLAY.mediaDelete === 'function') {
    try {
      await OVERLAY.mediaDelete(id);
    } catch (err) {
      /* the file may already be gone */
    }
  }
}

function walkBlocks(blocks, fn, depth = 0) {
  if (!Array.isArray(blocks) || depth > Shared.MAX_NOTE_DEPTH + 1) return;
  blocks.forEach((block) => {
    if (!block || typeof block !== 'object') return;
    fn(block);
    if (block.type === 'zone') walkBlocks(block.blocks, fn, depth + 1);
    else if (block.type === 'row' && Array.isArray(block.columns)) block.columns.forEach((col) => walkBlocks(col && col.blocks, fn, depth + 1));
  });
}

function addTextMediaRefs(ids, text) {
  const re = /overlay:media\/([A-Za-z0-9_-]{1,64})/g;
  let m;
  while ((m = re.exec(String(text || '')))) ids.add(m[1]);
}

/* Every media id used by notes, for backups and export. */
function collectNoteMediaIds(notes) {
  const ids = new Set();
  const list = Array.isArray(notes) ? notes : state.notes;
  (list || []).forEach((note) => {
    walkBlocks(note.blocks, (block) => {
      if (block.type === 'image') {
        if (block.mediaId) ids.add(block.mediaId);
        if (block.drawId) ids.add(block.drawId);
      } else if (block.type === 'drawing' && block.mediaId) ids.add(block.mediaId);
      else if (block.type === 'text' || block.type === 'callout') addTextMediaRefs(ids, block.text);
    });
  });
  return ids;
}

function trashedMediaIds() {
  const ids = new Set();
  (state.trash || []).forEach((entry) => {
    if (!entry || !Array.isArray(entry.media)) return;
    entry.media.forEach((pair) => {
      if (pair && typeof pair[0] === 'string' && pair[0]) ids.add(pair[0]);
    });
  });
  return ids;
}

/* Every media id that must not be deleted: notes, text refs and Trash copies. */
function collectUsedMediaIds() {
  const ids = collectNoteMediaIds();
  trashedMediaIds().forEach((id) => ids.add(id));
  return ids;
}

async function deleteUnusedMedia(candidateIds) {
  const used = collectNoteMediaIds();
  const kept = trashedMediaIds();
  const ids = candidateIds instanceof Set ? [...candidateIds] : Array.isArray(candidateIds) ? candidateIds : [];
  for (const id of ids) {
    if (id && !used.has(id) && !kept.has(id)) await deleteNoteMedia(id);
  }
}

function blockMediaIds(block) {
  const ids = new Set();
  walkBlocks([block], (b) => {
    if (b.type === 'image') {
      if (b.mediaId) ids.add(b.mediaId);
      if (b.drawId) ids.add(b.drawId);
    } else if (b.type === 'drawing' && b.mediaId) ids.add(b.mediaId);
    else if (b.type === 'text' || b.type === 'callout') addTextMediaRefs(ids, b.text);
  });
  return ids;
}

/* ---------- Image files (drop, pick, convert) ---------- */

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    try {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('read'));
      reader.readAsDataURL(file);
    } catch (err) {
      reject(err);
    }
  });
}

function loadImageEl(src) {
  return new Promise((resolve) => {
    try {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    } catch (err) {
      resolve(null);
    }
  });
}

function canvasToDataUrl(src, mime, quality) {
  return loadImageEl(src).then((img) => {
    if (!img || !img.naturalWidth || !img.naturalHeight) return '';
    let w = img.naturalWidth;
    let h = img.naturalHeight;
    const maxSide = 4096;
    if (Math.max(w, h) > maxSide) {
      const scale = maxSide / Math.max(w, h);
      w = Math.max(1, Math.round(w * scale));
      h = Math.max(1, Math.round(h * scale));
    }
    try {
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return '';
      if (mime === 'image/jpeg') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
      }
      ctx.drawImage(img, 0, 0, w, h);
      return canvas.toDataURL(mime, quality);
    } catch (err) {
      return '';
    }
  });
}

/* Check size, warn over 10 MB, and convert to the picked format when on. */
async function prepareImageFile(file) {
  if (!file || !/^image\//.test(String(file.type || ''))) return { error: 'That file is not an image.' };
  const allowed = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
  if (!allowed.includes(file.type)) return { error: 'Use PNG, JPEG, WebP or GIF images.' };
  if (file.size > Shared.NOTE_IMAGE_WARN_BYTES) {
    const mb = (file.size / (1024 * 1024)).toFixed(1);
    const ok = await askConfirm({
      title: 'Big image',
      message: `This image is ${mb} MB. Big images make backups and exports bigger. Add it anyway?`,
      okLabel: 'Add image',
      cancelLabel: 'Cancel',
      danger: false,
    });
    if (!ok) return { canceled: true };
  }
  let dataUrl = '';
  try {
    dataUrl = await fileToDataUrl(file);
  } catch (err) {
    return { error: 'Could not read that image.' };
  }
  if (!dataUrl) return { error: 'Could not read that image.' };
  const settings = state.settings.notes;
  const wantMime = settings.imageFormat === 'jpeg' ? 'image/jpeg' : settings.imageFormat === 'webp' ? 'image/webp' : 'image/png';
  const currentMime = ((dataUrl.match(/^data:([^;]+);/) || [])[1] || '').toLowerCase();
  const quality = settings.imageFormat === 'png' ? undefined : 0.9;
  /* GIFs stay GIF so animations keep playing. */
  if (settings.imageConvert && currentMime !== wantMime && currentMime !== 'image/gif') {
    const converted = await canvasToDataUrl(dataUrl, wantMime, quality);
    if (converted) dataUrl = converted;
  } else if (!allowed.includes(currentMime)) {
    const converted = await canvasToDataUrl(dataUrl, 'image/png');
    if (converted) dataUrl = converted;
  }
  return { dataUrl, name: String(file.name || 'Image').slice(0, 120) };
}

function imageBaseName(name) {
  return String(name || 'Image').replace(/\.[a-z0-9]{1,6}$/i, '').slice(0, 100) || 'Image';
}

/* ---------- Block model helpers ---------- */

/* cpath: [] = top level; step {i, col} goes into the zone, or the row column, of block i. */
function containerFromPath(note, cpath) {
  let blocks = note.blocks;
  (Array.isArray(cpath) ? cpath : []).forEach((step) => {
    const block = blocks && blocks[step.i];
    if (!block) {
      blocks = [];
      return;
    }
    if (block.type === 'zone') blocks = block.blocks;
    else if (block.type === 'row') blocks = (block.columns[step.col] || block.columns[0] || { blocks: [] }).blocks;
    else blocks = [];
  });
  return Array.isArray(blocks) ? blocks : [];
}

function findBlockById(blocks, id) {
  let found = null;
  walkBlocks(blocks, (block) => {
    if (!found && block.id === id) found = block;
  });
  return found;
}

function subtreeHasBlock(block, id) {
  let found = false;
  walkBlocks([block], (b) => {
    if (b.id === id) found = true;
  });
  return found;
}

function clearLineIfRemoved(note, block) {
  const le = notesUi.lineEdit;
  if (!le || le.noteId !== note.id) return;
  if (block.id === le.blockId || subtreeHasBlock(block, le.blockId)) notesUi.lineEdit = null;
}

function clearPendingForBlock(note, block) {
  const p = notesUi.pendingHtml;
  if (p && p.noteId === note.id && subtreeHasBlock(block, p.blockId)) notesUi.pendingHtml = null;
}

function createEmptyNote(folderId) {
  const now = new Date().toISOString();
  const first = { id: uid(), type: 'text', text: '', htmlOk: false, size: 0 };
  return {
    id: uid(),
    title: '',
    folderId: folderId && folderById(folderId) ? folderId : null,
    blocks: [first],
    text: '',
    pinned: false,
    locked: false,
    createdAt: now,
    updatedAt: now,
  };
}

/* A new note needs typing. In the read-only card it opens in Big view. */
function openNewNoteForEditing() {
  if (!noteCardReadOnly()) {
    renderNotes();
    return;
  }
  if (typeof settings !== 'undefined' && settings.bar && settings.bar.enabled && settings.bar.collapsed) {
    setNotesStatus('New note. Leave bar mode to edit it in Big view.', '');
    renderNotes();
    return;
  }
  openNotesBig(true);
}

function createNote(folderId) {
  if (state.notes.length >= MAX_NOTES) {
    setNotesStatus(`You can keep ${MAX_NOTES} notes. Delete one first.`, 'bad');
    return null;
  }
  const note = createEmptyNote(folderId);
  state.notes.unshift(note);
  bumpStat('notesAdded');
  if (note.folderId) notesUi.collapsed.delete(note.folderId);
  notesUi.activeNoteId = note.id;
  rememberBigNoteId(note.id);
  notesUi.activeFolderPageId = null;
  noteNavReset();
  notesUi.webView = false;
  notesUi.lineEdit = null;
  notesUi.pendingHtml = null;
  notesUi.focusTitle = true;
  notesUi.lineEdit = null;
  notesUi.listFolder = 'all';
  notesUi.status = '';
  save();
  openNewNoteForEditing();
  return note;
}

/* Add a note from parts. Used by Markdown import and the daily note. */
function addNewNote(opts) {
  const options = opts && typeof opts === 'object' ? opts : {};
  if (state.notes.length >= MAX_NOTES) {
    setNotesStatus(`You can keep ${MAX_NOTES} notes. Delete one first.`, 'bad');
    return null;
  }
  const note = createEmptyNote(options.folderId && folderById(options.folderId) ? options.folderId : null);
  note.title = String(options.title || '').slice(0, 120);
  const parts = Array.isArray(options.blocks) && options.blocks.length ? options.blocks : [{ text: '' }];
  note.blocks = parts.map((block) => ({ id: uid(), type: 'text', text: String((block && block.text) || '').slice(0, Shared.MAX_NOTE_TEXT), htmlOk: false, size: 0 }));
  note.text = Shared.notePlainText(note.blocks);
  const now = new Date().toISOString();
  note.createdAt = now;
  note.updatedAt = now;
  state.notes.unshift(note);
  bumpStat('notesAdded');
  if (note.folderId) notesUi.collapsed.delete(note.folderId);
  if (options.open !== false) {
    notesUi.activeNoteId = note.id;
    rememberBigNoteId(note.id);
    notesUi.activeFolderPageId = null;
    noteNavReset();
    notesUi.webView = false;
    notesUi.lineEdit = null;
    notesUi.pendingHtml = null;
    notesUi.focusTitle = false;
    notesUi.listFolder = 'all';
  }
  save();
  if (options.open !== false) openNewNoteForEditing();
  else renderNotes();
  return note;
}

/* Import Markdown text as a new note. The first "# Heading" becomes the title. */
function createNoteFromMarkdown(markdown, opts) {
  const raw = String(markdown == null ? '' : markdown);
  if (!raw.trim()) {
    setNotesStatus('There is no Markdown text to import.', 'bad');
    return null;
  }
  const options = opts && typeof opts === 'object' ? opts : {};
  const parsed = NotesMd.importMarkdownToNote(raw, options.title);
  const note = addNewNote({ title: parsed.title, blocks: parsed.blocks, folderId: options.folderId, open: options.open !== false });
  if (note) setNotesStatus(`Imported "${noteTitle(note)}".`, 'good', { transient: true });
  return note;
}

/* New note from clipboard text. Falls back to the import box when the clipboard is blocked. */
async function newNoteFromClipboard() {
  let text = '';
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
      text = await navigator.clipboard.readText();
    }
  } catch (err) {
    text = '';
  }
  if (text && String(text).trim()) {
    const folderId = notesUi.listFolder && folderById(notesUi.listFolder) ? notesUi.listFolder : null;
    const note = createNoteFromMarkdown(String(text), { folderId });
    if (note) setNotesStatus(`New note from clipboard: "${noteTitle(note)}".`, 'good', { transient: true });
    return note;
  }
  setNotesStatus('No text in the clipboard, or the clipboard is blocked. Opening the import box…', '');
  if (typeof openImportMarkdownModal === 'function') openImportMarkdownModal();
  return null;
}

/* Open today's daily note, or create it once. */
function openDailyNote() {
  const api = window.OverlayIdeasNotes;
  const today = new Date();
  const key = api && typeof api.dayKey === 'function' ? api.dayKey(today) : today.toISOString().slice(0, 10);
  const title = `Daily note ${key}`;
  const map = api && typeof api.dailyNotes === 'function' ? api.dailyNotes() : {};
  let note = map[key] ? getNote(map[key]) : null;
  if (!note) note = state.notes.find((item) => noteTitle(item).toLowerCase() === title.toLowerCase()) || null;
  if (note) {
    if (api && typeof api.markDailyNote === 'function') api.markDailyNote(key, note.id);
    beginNoteEdit(note.id);
    setNotesStatus("Opened today's daily note.", 'good', { transient: true });
    return note;
  }
  const folderId = notesUi.listFolder && folderById(notesUi.listFolder) ? notesUi.listFolder : null;
  note = addNewNote({ title, blocks: [{ text: '' }], folderId, open: true });
  if (note) {
    if (api && typeof api.markDailyNote === 'function') api.markDailyNote(key, note.id);
    setNotesStatus("Created today's daily note.", 'good', { transient: true });
  }
  return note;
}

/* Split the open note at the text cursor into a new note. The new note gets
   the text after the cursor and the blocks that follow. */
function splitOpenNoteAtCursor() {
  const note = notesUi.activeNoteId ? getNote(notesUi.activeNoteId) : null;
  if (!note) return false;
  if (note.locked) {
    setNotesStatus('This note is saved and locked. Unlock it before you split it.', 'bad');
    return false;
  }
  if (state.notes.length >= MAX_NOTES) {
    setNotesStatus(`You can keep ${MAX_NOTES} notes. Delete one first.`, 'bad');
    return false;
  }
  const api = window.OverlayIdeasNotes;
  const le = notesUi.lineEdit && notesUi.lineEdit.noteId === note.id ? notesUi.lineEdit : null;
  let block = le ? findBlockById(note.blocks, le.blockId) : null;
  if (!block) {
    const firstText = (note.blocks || []).find((item) => item && item.type === 'text');
    block = firstText || null;
  }
  if (!block || block.type !== 'text') {
    setNotesStatus('Click in a text box first, then press Split here.', '');
    return false;
  }
  const lines = String(block.text || '').replace(/\r\n?/g, '\n').split('\n');
  const line = le ? Math.min(Math.max(0, le.line), lines.length - 1) : lines.length - 1;
  const rawLine = lines[line] || '';
  const col = le && le.selStart != null ? Math.min(Math.max(0, le.selStart), rawLine.length) : rawLine.length;
  let parts;
  if (api && typeof api.splitBlockText === 'function') {
    parts = api.splitBlockText(block.text, line, col);
  } else {
    const before = lines.slice(0, line).concat([rawLine.slice(0, col)]).join('\n').replace(/\s+$/, '');
    const after = [rawLine.slice(col)].concat(lines.slice(line + 1)).join('\n').replace(/^\n+/, '').replace(/\s+$/, '');
    parts = { before, after };
  }
  if (!parts.after.trim()) {
    setNotesStatus('Put the cursor before some text to split the note.', '');
    return false;
  }
  const topIndex = note.blocks.findIndex((item) => item === block || (typeof subtreeHasBlock === 'function' && subtreeHasBlock(item, block.id)));
  const isTopText = topIndex >= 0 && note.blocks[topIndex] === block;
  let tail = [];
  pushNoteUndo(note);
  if (isTopText) {
    tail = note.blocks.slice(topIndex + 1);
    note.blocks = note.blocks.slice(0, topIndex).concat([block]);
  } else if (topIndex >= 0) {
    tail = note.blocks.slice(topIndex + 1);
    note.blocks = note.blocks.slice(0, topIndex + 1);
  }
  block.text = parts.before;
  const tailCloned = api && typeof api.cloneBlocksWithNewIds === 'function'
    ? api.cloneBlocksWithNewIds(tail, () => uid())
    : JSON.parse(JSON.stringify(tail || []));
  const newBlocks = [{ id: uid(), type: 'text', text: parts.after, htmlOk: false, size: 0 }].concat(tailCloned);
  const derivedTitle = NotesMd.deriveTitle(parts.after);
  const newTitle = (derivedTitle || `${noteTitle(note)} (part 2)`).slice(0, 120);
  const updatedAt = new Date().toISOString();
  note.updatedAt = updatedAt;
  note.text = Shared.notePlainText(note.blocks);
  const newNote = createEmptyNote(note.folderId && folderById(note.folderId) ? note.folderId : null);
  newNote.title = newTitle;
  newNote.blocks = newBlocks;
  newNote.text = Shared.notePlainText(newBlocks);
  newNote.createdAt = updatedAt;
  newNote.updatedAt = updatedAt;
  const sourceIndex = state.notes.findIndex((item) => item.id === note.id);
  state.notes.splice(sourceIndex < 0 ? 0 : sourceIndex + 1, 0, newNote);
  bumpStat('notesAdded');
  notesUi.activeNoteId = newNote.id;
  rememberBigNoteId(newNote.id);
  notesUi.activeFolderPageId = null;
  notesUi.lineEdit = null;
  notesUi.pendingHtml = null;
  notesUi.webView = false;
  notesUi.focusLineEdit = false;
  noteNavReset();
  save();
  renderNotes();
  setNotesStatus(`Split "${noteTitle(note)}". New note: "${noteTitle(newNote)}".`, 'good', { transient: true });
  return newNote;
}

/* Merge one note into the end of another. The source note goes to Trash. */
function mergeNotesInto(target, source) {
  if (!target || !source || target.id === source.id) return false;
  if (source.locked) {
    setNotesStatus('Unlock the note you want to merge before merging it.', 'bad');
    return false;
  }
  if (target.locked) {
    setNotesStatus('Unlock the note you merge into first.', 'bad');
    return false;
  }
  const api = window.OverlayIdeasNotes;
  const title = noteTitle(source);
  pushNoteUndo(target);
  target.blocks = api && typeof api.mergedBlocks === 'function'
    ? api.mergedBlocks(target.blocks, title, source.blocks, () => uid())
    : (target.blocks || []).concat(source.blocks || []);
  noteTouch(target);
  const index = state.notes.findIndex((item) => item.id === source.id);
  const snapshot = JSON.parse(JSON.stringify(source));
  const mediaIds = collectNoteMediaIds([source]);
  state.notes = state.notes.filter((item) => item.id !== source.id);
  notesUi.history.delete(source.id);
  notesUi.navStack = notesUi.navStack.filter((entry) => !(entry.kind === 'note' && entry.id === source.id));
  if (notesUi.webBack && notesUi.webBack.noteId === source.id) notesUi.webBack = null;
  if (window.OverlayOverhaul && typeof OverlayOverhaul.addTrash === 'function') {
    const pairs = [...mediaIds].map((mediaId) => [mediaId, '']);
    state.trash = OverlayOverhaul.addTrash(state.trash || [], snapshot, pairs, index < 0 ? 0 : index);
  }
  notesUi.activeNoteId = target.id;
  rememberBigNoteId(target.id);
  notesUi.lineEdit = null;
  notesUi.pendingHtml = null;
  notesUi.webView = false;
  noteNavReset();
  save();
  renderNotes();
  setNotesStatus(`Merged "${title}" into "${noteTitle(target)}".`, 'good', { transient: true });
  return true;
}

function removeUndoDeleteBar() {
  if (notesUi.undoDelete && notesUi.undoDelete.timer) clearTimeout(notesUi.undoDelete.timer);
  document.querySelectorAll('.nt-undo-bar').forEach((el) => el.remove());
}

function clearUndoDelete() {
  removeUndoDeleteBar();
  notesUi.undoDelete = null;
}

function showUndoDeleteBar(title) {
  const bar = document.createElement('div');
  bar.className = 'nt-undo-bar';
  bar.setAttribute('role', 'status');
  const text = document.createElement('span');
  text.className = 'nt-undo-text';
  text.textContent = `Deleted "${title}".`;
  const undo = document.createElement('button');
  undo.type = 'button';
  undo.className = 'btn slim';
  undo.dataset.role = 'undoDelete';
  undo.textContent = 'Undo delete';
  undo.addEventListener('click', () => undoDeleteLast());
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'nt-icon-btn';
  close.textContent = '×';
  close.title = 'Dismiss';
  close.setAttribute('aria-label', 'Dismiss undo');
  close.addEventListener('click', () => clearUndoDelete());
  bar.append(text, undo, close);
  const root = document.querySelector('.app') || document.body;
  root.append(bar);
}

async function undoDeleteLast() {
  const pending = notesUi.undoDelete;
  if (!pending) return;
  removeUndoDeleteBar();
  notesUi.undoDelete = null;
  if (state.notes.length >= MAX_NOTES) {
    setNotesStatus(`You can keep ${MAX_NOTES} notes. Undo needs one free note slot.`, 'bad');
    return;
  }
  const note = JSON.parse(JSON.stringify(pending.note));
  if (note.folderId && !folderById(note.folderId)) note.folderId = null;
  for (const [mediaId, url] of pending.media.entries()) {
    if (url) await saveNoteMedia(mediaId, url);
  }
  /* Undo pulls the note out of Trash so there is only one copy. */
  if (Array.isArray(state.trash)) state.trash = state.trash.filter((entry) => !(entry && entry.note && entry.note.id === note.id));
  state.notes.splice(clamp(pending.index, 0, state.notes.length), 0, note);
  save();
  renderNotes();
  setNotesStatus(`Restored "${noteTitle(note)}".`, 'good');
}

async function deleteNote(id) {
  const note = getNote(id);
  if (!note) return;
  if (note.locked) {
    setNotesStatus('This note is saved and locked. Unlock it before you delete it.', 'bad');
    return;
  }
  const ok = await askConfirm({
    title: 'Delete note',
    message: 'Delete this note? Its images and drawings are removed too. You can undo right after.',
    okLabel: 'Delete',
  });
  if (!ok) return;
  const live = getNote(id);
  if (!live) return;
  const mediaIds = collectNoteMediaIds([live]);
  const media = new Map();
  for (const mediaId of mediaIds) {
    const url = await loadNoteMedia(mediaId);
    if (url) media.set(mediaId, url);
  }
  const index = state.notes.findIndex((item) => item.id === id);
  const snapshot = JSON.parse(JSON.stringify(live));
  const title = noteTitle(live);
  state.notes = state.notes.filter((item) => item.id !== id);
  notesUi.history.delete(id);
  notesUi.navStack = notesUi.navStack.filter((entry) => !(entry.kind === 'note' && entry.id === id));
  if (notesUi.webBack && notesUi.webBack.noteId === id) notesUi.webBack = null;
  if (notesUi.activeNoteId === id) {
    notesUi.activeNoteId = null;
    notesUi.lineEdit = null;
    notesUi.pendingHtml = null;
    noteNavReset();
  }
  /* Keep the note in Trash for 30 days. Media files stay on disk until purge. */
  if (window.OverlayOverhaul && typeof OverlayOverhaul.addTrash === 'function') {
    const pairs = [...mediaIds].map((mediaId) => [mediaId, '']);
    const before = new Set((state.trash || []).flatMap((entry) => (entry.media || []).map((pair) => Array.isArray(pair) ? pair[0] : pair)));
    state.trash = OverlayOverhaul.addTrash(state.trash || [], snapshot, pairs, index < 0 ? 0 : index);
    const after = new Set(state.trash.flatMap((entry) => (entry.media || []).map((pair) => Array.isArray(pair) ? pair[0] : pair)));
    const dropped = [...before].filter((id) => id && !after.has(id));
    if (dropped.length) deleteUnusedMedia(new Set(dropped)).catch(() => {});
  }
  save();
  clearUndoDelete();
  notesUi.undoDelete = { note: snapshot, index: index < 0 ? 0 : index, media, timer: 0 };
  showUndoDeleteBar(title);
  notesUi.undoDelete.timer = setTimeout(() => clearUndoDelete(), 8000);
  setNotesStatus(`Deleted "${title}".`, 'good');
  renderNotes();
}

function copyNoteTitle(title) {
  const base = String(title || 'Untitled note').replace(/\s+\(copy(?: \d+)?\)$/i, '').trim() || 'Untitled note';
  const existing = new Set(state.notes.map((note) => noteTitle(note).toLowerCase()));
  let candidate = `${base} (copy)`;
  let n = 2;
  while (existing.has(candidate.toLowerCase())) {
    candidate = `${base} (copy ${n})`;
    n += 1;
  }
  return candidate.slice(0, 120);
}

/* Copy a note. opts.open opens the copy; opts.folderId sets its folder (null = top level). */
function duplicateNote(note, opts) {
  if (!note) return null;
  if (state.notes.length >= MAX_NOTES) {
    setNotesStatus(`You can keep ${MAX_NOTES} notes. Delete one first.`, 'bad');
    return null;
  }
  const options = opts && typeof opts === 'object' ? opts : {};
  const now = new Date().toISOString();
  const copy = JSON.parse(JSON.stringify(note));
  copy.id = uid();
  copy.title = copyNoteTitle(noteTitle(note));
  if (Object.prototype.hasOwnProperty.call(options, 'folderId')) copy.folderId = options.folderId && folderById(options.folderId) ? options.folderId : null;
  else copy.folderId = note.folderId && folderById(note.folderId) ? note.folderId : null;
  copy.pinned = false;
  copy.locked = false;
  copy.createdAt = now;
  copy.updatedAt = now;
  const sourceIndex = state.notes.findIndex((item) => item.id === note.id);
  state.notes.splice(sourceIndex < 0 ? 0 : sourceIndex + 1, 0, copy);
  bumpStat('notesAdded');
  if (copy.folderId) notesUi.collapsed.delete(copy.folderId);
  if (options.open) {
    notesUi.activeNoteId = copy.id;
    notesUi.activeFolderPageId = null;
    notesUi.webView = false;
    notesUi.lineEdit = null;
    notesUi.pendingHtml = null;
    noteNavReset();
  }
  save();
  renderNotes();
  setNotesStatus(`Copied "${noteTitle(note)}" as "${copy.title}".`, 'good');
  return copy;
}

function toggleNotePin(note) {
  note.pinned = !note.pinned;
  save();
  renderNotes();
}

function toggleNoteLock(note) {
  if (!note.locked) {
    note.locked = true;
    notesUi.lineEdit = null;
    notesUi.pendingHtml = null;
    noteTouch(note);
    setNotesStatus('Note saved and locked. Links open with one click.', 'good');
  } else {
    note.locked = false;
    noteTouch(note);
    setNotesStatus('Note unlocked. You can edit it again.', '');
  }
  renderNotes();
}

/* ---------- Folder actions ---------- */

async function newFolder(parentId) {
  const parent = parentId ? folderById(parentId) : null;
  const depth = parent ? folderDepth(parent.id) + 1 : 1;
  if (state.noteFolders.length >= MAX_NOTE_FOLDERS) {
    setNotesStatus(`You can keep ${MAX_NOTE_FOLDERS} folders.`, 'bad');
    return;
  }
  const ask = () => {
    notePrompt('New folder', '', (name) => {
      if (!name) return;
      state.noteFolders.push({
        id: uid(),
        name: name.slice(0, 60),
        parentId: parent ? parent.id : null,
        createdAt: new Date().toISOString(),
      });
      if (parent) notesUi.collapsed.delete(parent.id);
      notesUi.activeFolderId = state.noteFolders[state.noteFolders.length - 1].id;
      save();
      renderNotes();
    });
  };
  if (depth > 5) {
    const ok = await askConfirm({
      title: 'Deep folder',
      message: `This folder will sit ${depth} levels deep. Very deep folders can be hard to read and find. Continue?`,
      okLabel: 'Continue',
      cancelLabel: 'Cancel',
      danger: false,
    });
    if (!ok) return;
  }
  ask();
}

/* Wrap an existing folder in a brand-new parent folder. */
async function newParentFolder(id) {
  const folder = folderById(id);
  if (!folder) return;
  if (state.noteFolders.length >= MAX_NOTE_FOLDERS) {
    setNotesStatus(`You can keep ${MAX_NOTE_FOLDERS} folders.`, 'bad');
    return;
  }
  const deepest = folderDepth(folder.id) + 1 + folderSubtreeHeight(folder.id);
  if (deepest > 5) {
    const ok = await askConfirm({
      title: 'Deep folder',
      message: `The new parent folder puts "${folder.name}" and everything inside it ${deepest} levels deep. Very deep folders can be hard to read and find. Continue?`,
      okLabel: 'Continue',
      cancelLabel: 'Cancel',
      danger: false,
    });
    if (!ok) return;
  }
  notePrompt('New parent folder', '', (name) => {
    const live = folderById(id);
    if (!live || !name) return;
    if (state.noteFolders.length >= MAX_NOTE_FOLDERS) {
      setNotesStatus(`You can keep ${MAX_NOTE_FOLDERS} folders.`, 'bad');
      return;
    }
    const parent = {
      id: uid(),
      name: name.slice(0, 60),
      parentId: live.parentId || null,
      createdAt: new Date().toISOString(),
    };
    state.noteFolders.push(parent);
    live.parentId = parent.id;
    notesUi.collapsed.delete(parent.id);
    notesUi.activeFolderId = parent.id;
    save();
    renderNotes();
    setNotesStatus(`New folder "${parent.name}" now holds "${live.name}".`, 'good');
  });
}

/* Move a note into a folder, or out to the top level with folderId = null. */
function moveNoteToFolder(noteId, targetFolderId) {
  const note = getNote(noteId);
  if (!note) return false;
  const target = targetFolderId && folderById(targetFolderId) ? folderById(targetFolderId) : null;
  const nextId = target ? target.id : null;
  if ((note.folderId || null) === nextId) {
    setNotesStatus(target ? `"${noteTitle(note)}" is already in "${target.name}".` : `"${noteTitle(note)}" is already at the top level.`, '');
    return false;
  }
  const prev = note.folderId || null;
  note.folderId = nextId;
  if (target) {
    notesUi.collapsed.delete(target.id);
    notesUi.activeFolderId = target.id;
  } else {
    notesUi.activeFolderId = null;
  }
  notesUi.lastMove = { kind: 'note', id: noteId, prev, label: noteTitle(note) };
  save();
  renderNotes();
  if (typeof syncMoveUndoBtn === 'function') syncMoveUndoBtn();
  setNotesStatus(target ? `Moved "${noteTitle(note)}" into "${target.name}".` : `Moved "${noteTitle(note)}" to the top level (unfiled).`, 'good');
  return true;
}

/* Put the last dragged note or folder back where it was. */
function undoLastMove() {
  const move = notesUi.lastMove;
  if (!move) return false;
  notesUi.lastMove = null;
  if (move.kind === 'note') {
    const note = getNote(move.id);
    if (!note) {
      if (typeof syncMoveUndoBtn === 'function') syncMoveUndoBtn();
      setNotesStatus('That note is no longer there.', 'bad');
      return false;
    }
    note.folderId = move.prev && folderById(move.prev) ? move.prev : null;
    if (note.folderId) {
      notesUi.collapsed.delete(note.folderId);
      notesUi.activeFolderId = note.folderId;
    }
    save();
    renderNotes();
    if (typeof syncMoveUndoBtn === 'function') syncMoveUndoBtn();
    setNotesStatus(`Put "${noteTitle(note)}" back.`, 'good', { transient: true });
    return true;
  }
  const folder = folderById(move.id);
  if (!folder) {
    if (typeof syncMoveUndoBtn === 'function') syncMoveUndoBtn();
    setNotesStatus('That folder is no longer there.', 'bad');
    return false;
  }
  folder.parentId = move.prev && folderById(move.prev) ? move.prev : null;
  if (folder.parentId) notesUi.collapsed.delete(folder.parentId);
  save();
  renderNotes();
  if (typeof syncMoveUndoBtn === 'function') syncMoveUndoBtn();
  setNotesStatus(`Put folder "${folder.name}" back.`, 'good', { transient: true });
  return true;
}

/* Move a folder into another folder, or out to the top level with targetParentId = null. */
function moveFolderTo(folderId, targetParentId) {
  const folder = folderById(folderId);
  if (!folder) return false;
  const target = targetParentId && folderById(targetParentId) ? folderById(targetParentId) : null;
  const nextId = target ? target.id : null;
  if ((folder.parentId || null) === nextId) {
    setNotesStatus(target ? `"${folder.name}" is already in "${target.name}".` : `"${folder.name}" is already at the top level.`, '');
    return false;
  }
  if (target && (target.id === folder.id || folderContains(folder.id, target.id))) {
    setNotesStatus('A folder cannot go inside itself or one of its own subfolders.', 'bad');
    return false;
  }
  const prev = folder.parentId || null;
  folder.parentId = nextId;
  const deepest = folderDepth(folder.id) + folderSubtreeHeight(folder.id);
  if (target) {
    notesUi.collapsed.delete(target.id);
    notesUi.activeFolderId = target.id;
  } else {
    notesUi.activeFolderId = null;
  }
  notesUi.lastMove = { kind: 'folder', id: folderId, prev, label: folder.name };
  save();
  renderNotes();
  if (typeof syncMoveUndoBtn === 'function') syncMoveUndoBtn();
  setNotesStatus(
    target
      ? `Moved folder "${folder.name}" into "${target.name}"${deepest > 5 ? ` (now ${deepest} levels deep)` : ''}.`
      : `Moved folder "${folder.name}" to the top level.`,
    deepest > 5 ? '' : 'good'
  );
  return true;
}

function renameFolder(id) {
  const folder = folderById(id);
  if (!folder) return;
  notePrompt('Rename folder', folder.name, (name) => {
    if (!name) return;
    folder.name = name.slice(0, 60);
    save();
    renderNotes();
  });
}

async function deleteFolder(id) {
  const folder = folderById(id);
  if (!folder) return;
  const ok = await askConfirm({
    title: 'Delete folder',
    message: `Delete folder "${folder.name}"? Notes and subfolders inside move up one level.`,
    okLabel: 'Delete',
  });
  if (!ok) return;
  state.noteFolders.forEach((item) => {
    if (item.parentId === id) item.parentId = folder.parentId || null;
  });
  state.notes.forEach((note) => {
    if (note.folderId === id) note.folderId = folder.parentId || null;
  });
  state.noteFolders = state.noteFolders.filter((item) => item.id !== id);
  notesUi.collapsed.delete(id);
  if (notesUi.activeFolderId === id) notesUi.activeFolderId = folder.parentId || null;
  notesUi.navStack = notesUi.navStack.filter((entry) => entry.kind !== 'folder' || folderById(entry.id));
  if (notesUi.activeFolderPageId === id) {
    const parentId = folder.parentId && folderById(folder.parentId) ? folder.parentId : null;
    if (parentId) {
      notesUi.activeFolderPageId = parentId;
      notesUi.activeFolderId = parentId;
    } else {
      let entry = null;
      while (notesUi.navStack.length) {
        const next = notesUi.navStack.pop();
        if (next.kind === 'folder' ? folderById(next.id) : getNote(next.id)) {
          entry = next;
          break;
        }
      }
      notesUi.webView = false;
      notesUi.webBack = null;
      notesUi.lineEdit = null;
      notesUi.pendingHtml = null;
      if (entry && entry.kind === 'folder') {
        notesUi.activeNoteId = null;
        notesUi.activeFolderPageId = entry.id;
        notesUi.activeFolderId = entry.id;
      } else if (entry) {
        notesUi.activeFolderPageId = null;
        notesUi.activeNoteId = entry.id;
      } else {
        notesUi.activeFolderPageId = null;
        notesUi.activeNoteId = null;
      }
    }
  } else if (notesUi.activeFolderPageId && !folderById(notesUi.activeFolderPageId)) {
    notesUi.activeFolderPageId = null;
  }
  save();
  renderNotes();
}

/* ---------- Block add / move / delete ---------- */

function makeBlock(type) {
  if (type === 'text') return { id: uid(), type: 'text', text: '', htmlOk: false, size: 0 };
  if (type === 'drawing') return { id: uid(), type: 'drawing', mediaId: '', width: 100 };
  if (type === 'divider') return { id: uid(), type: 'divider', thickness: 5 };
  if (type === 'vsep') return { id: uid(), type: 'vsep', thickness: 2 };
  if (type === 'marker') return { id: uid(), type: 'marker', label: 'Marker' };
  if (type === 'callout') return { id: uid(), type: 'callout', text: '', tone: 'note', htmlOk: false };
  if (type === 'zone') return { id: uid(), type: 'zone', color: Shared.NOTE_ZONE_COLORS[0], blocks: [] };
  if (type === 'row') {
    return { id: uid(), type: 'row', columns: [{ flex: 1, blocks: [] }, { flex: 1, blocks: [] }] };
  }
  return null;
}

/* A column that holds only a vertical separator. */
function makeVsepColumn() {
  return { flex: 1, blocks: [makeBlock('vsep')] };
}

function noteColIsLine(col) {
  return Boolean(col && Array.isArray(col.blocks) && col.blocks.length && col.blocks.every((b) => b && b.type === 'vsep'));
}

function rowHasLineColumn(row) {
  return Boolean(row && Array.isArray(row.columns) && row.columns.some((col) => noteColIsLine(col)));
}

/* A vertical separator makes a row with two content columns split by a line. */
function makeSplitRow() {
  return {
    id: uid(),
    type: 'row',
    columns: [{ flex: 1, blocks: [] }, makeVsepColumn(), { flex: 1, blocks: [] }],
  };
}

function addBlockToContainer(note, cpath, type, atIndex) {
  if (note.locked) return;
  const container = containerFromPath(note, cpath);
  if (container.length >= Shared.MAX_NOTE_BLOCKS) {
    setNotesStatus(`A list can hold ${Shared.MAX_NOTE_BLOCKS} blocks. Delete one or start another note.`, 'bad');
    return;
  }
  const needsRoom = type === 'zone' || type === 'row' || type === 'vsep';
  if (needsRoom && (Array.isArray(cpath) ? cpath.length : 0) >= Shared.MAX_NOTE_DEPTH - 1) {
    setNotesStatus('Zones and rows can sit inside each other up to 5 levels deep. Add text, images or lines here instead.', 'bad');
    return;
  }
  const index = Number.isInteger(atIndex) ? clamp(atIndex, 0, container.length) : container.length;
  if (type === 'image') {
    openImagePicker(note.id, cpath, index);
    return;
  }
  const isHeading = type === 'heading';
  let block = null;
  if (type === 'vsep') block = makeSplitRow();
  else if (isHeading) block = { id: uid(), type: 'text', text: '# ', htmlOk: false, size: 0 };
  else block = makeBlock(type);
  if (!block) return;
  pushNoteUndo(note);
  container.splice(index, 0, block);
  notesUi.lineEdit = null;
  notesUi.pendingHtml = null;
  noteTouch(note);
  if (type === 'drawing') {
    renderNotes();
    openDrawingModal(note, { block, fresh: true, cpath });
    return;
  }
  if (type === 'text' || type === 'callout') {
    notesUi.lineEdit = { noteId: note.id, blockId: block.id, line: 0, selStart: 0, selEnd: 0 };
    notesUi.focusLineEdit = true;
  } else if (isHeading) {
    notesUi.lineEdit = { noteId: note.id, blockId: block.id, line: 0, selStart: 2, selEnd: 2 };
    notesUi.focusLineEdit = true;
  }
  renderNotes();
  if (type === 'vsep') {
    setNotesStatus('Vertical separator added. Drop text, images or chips into the columns on each side.', 'good');
    revealNoteBlock(block.id);
  } else if (type === 'row') {
    setNotesStatus('Row added. Drop chips or use + Add block in each column.', 'good');
    revealNoteBlock(block.id);
  } else if (type === 'zone') {
    setNotesStatus('Zone added. Drop or add blocks inside it.', 'good');
    revealNoteBlock(block.id);
  } else if (isHeading) {
    setNotesStatus('Heading added. Type your heading text.', 'good');
    revealNoteBlock(block.id);
  } else if (type === 'marker') {
    setNotesStatus('Jump marker added. Name it, then use Jump in the toolbar to link words to it.', 'good');
    revealNoteBlock(block.id);
    const host = notesUi.big ? $('notesBig') : $('notesCardHost');
    const markerInput = host && host.querySelector(`.nt-block[data-block-id="${block.id}"] .nt-marker-input`);
    if (markerInput) {
      try {
        markerInput.focus();
        markerInput.select();
      } catch (err) {
        /* focus is optional */
      }
    }
  } else if (type === 'divider') {
    revealNoteBlock(block.id);
  }
}

/* Put a text box to the right of an image or drawing inside a new row. */
function textBesideBlock(note, cpath, index) {
  if (!note || note.locked) return;
  const container = containerFromPath(note, cpath);
  const block = container[index];
  if (!block || (block.type !== 'image' && block.type !== 'drawing')) return;
  const depth = Array.isArray(cpath) ? cpath.length : 0;
  if (depth >= Shared.MAX_NOTE_DEPTH - 1) {
    setNotesStatus('Rows can sit inside each other up to 5 levels deep. Add a Row and drop the image into one column instead.', 'bad');
    return;
  }
  const textBlock = { id: uid(), type: 'text', text: '', htmlOk: false, size: 0 };
  const rowBlock = { id: uid(), type: 'row', columns: [{ flex: 1, blocks: [block] }, { flex: 1, blocks: [textBlock] }] };
  pushNoteUndo(note);
  block.width = 100;
  container.splice(index, 1, rowBlock);
  notesUi.lineEdit = { noteId: note.id, blockId: textBlock.id, line: 0, selStart: 0, selEnd: 0 };
  notesUi.focusLineEdit = true;
  notesUi.pendingHtml = null;
  noteTouch(note);
  renderNotes();
  setNotesStatus(`Text box added to the right of the ${block.type === 'drawing' ? 'drawing' : 'image'}. Use the Row ▾ tools to change the column widths.`, 'good');
  revealNoteBlock(rowBlock.id);
}

/* Scroll the note so a block just added at the end is on screen. */
function revealNoteBlock(blockId) {
  const host = notesUi.big ? $('notesBig') : $('notesCardHost');
  const el = host && blockId ? host.querySelector(`.nt-block[data-block-id="${blockId}"]`) : null;
  if (!el || typeof el.scrollIntoView !== 'function') return;
  try {
    el.scrollIntoView({ block: 'nearest' });
  } catch (err) {
    /* scrolling is optional */
  }
}

/* Put a vertical line in its own narrow column between the columns of a row. */
function addVsepColumnToRow(note, rowCpath, rowIndex, boundary) {
  if (!note || note.locked) return;
  const row = containerFromPath(note, rowCpath)[rowIndex];
  if (!row || row.type !== 'row') return;
  if (rowHasLineColumn(row)) {
    setNotesStatus('This row already has a vertical line. Drag the line left or right to change the column widths.', '');
    return;
  }
  const contentCount = row.columns.filter((col) => !noteColIsLine(col)).length;
  if (contentCount > Shared.MAX_NOTE_ROW_CONTENT_COLUMNS) {
    setNotesStatus('A row can hold 4 columns. Remove a column first.', 'bad');
    return;
  }
  pushNoteUndo(note);
  if (row.columns.length <= 1) {
    /* A line needs a column on both sides. */
    row.columns.push(makeVsepColumn(), { flex: 1, blocks: [] });
  } else {
    const at = clamp(Number.isInteger(boundary) ? boundary : row.columns.length, 1, row.columns.length - 1);
    row.columns.splice(at, 0, makeVsepColumn());
  }
  keepLineFocus();
  noteTouch(note);
  renderNotes();
  setNotesStatus('Vertical line added. Drag the line left or right to change the column widths.', 'good');
}

function moveBlock(note, cpath, index, delta) {
  const container = containerFromPath(note, cpath);
  const next = index + delta;
  if (next < 0 || next >= container.length) return;
  pushNoteUndo(note);
  const [block] = container.splice(index, 1);
  container.splice(next, 0, block);
  noteTouch(note);
  renderNotes();
}

function moveBlockToEdge(note, cpath, index, where) {
  if (note.locked) return;
  const container = containerFromPath(note, cpath);
  const block = container[index];
  if (!block) return;
  const to = where === 'top' ? 0 : container.length - 1;
  if (index === to) return;
  pushNoteUndo(note);
  const moved = typeof OverlayOverhaul !== 'undefined' && typeof OverlayOverhaul.moveBlock === 'function' && OverlayOverhaul.moveBlock(container, block.id, where);
  if (!moved) {
    const [item] = container.splice(index, 1);
    container.splice(to, 0, item);
  }
  noteTouch(note);
  renderNotes();
}

function duplicateBlock(note, cpath, index) {
  if (note.locked) return;
  const container = containerFromPath(note, cpath);
  const block = container[index];
  if (!block || container.length >= Shared.MAX_NOTE_BLOCKS) return;
  const copy = JSON.parse(JSON.stringify(block));
  const ids = [];
  walkBlocks([copy], (item) => ids.push(item.id));
  const map = new Map(ids.map((oldId) => [oldId, uid()]));
  walkBlocks([copy], (item) => {
    item.id = map.get(item.id);
  });
  pushNoteUndo(note);
  container.splice(index + 1, 0, copy);
  noteTouch(note);
  renderNotes();
}

async function deleteBlock(note, cpath, index) {
  const container0 = containerFromPath(note, cpath);
  const block0 = container0[index];
  if (!block0) return;
  const blockId = block0.id;
  const mediaIds = blockMediaIds(block0);
  let hasContent = false;
  walkBlocks([block0], (b) => {
    if (b.type === 'image' || b.type === 'drawing') hasContent = true;
    else if ((b.type === 'text' || b.type === 'callout') && String(b.text || '').trim()) hasContent = true;
  });
  if (hasContent) {
    const isContainer = block0.type === 'row' || block0.type === 'zone';
    const ok = await askConfirm({
      title: 'Delete block',
      message: isContainer
        ? 'Delete this block and everything in it? You can get it back with Ctrl+Z.'
        : 'Delete this block? You can get it back with Ctrl+Z.',
      okLabel: 'Delete',
    });
    if (!ok) return;
  }
  await rememberMediaForUndo(mediaIds);
  /* The note may have changed while the dialog was open: find the block again. */
  const container = containerFromPath(note, cpath);
  const indexNow = container.findIndex((b) => b && b.id === blockId);
  if (indexNow < 0) return;
  const block = container[indexNow];
  pushNoteUndo(note);
  container.splice(indexNow, 1);
  /* A line that sits alone in a row column takes its column with it. */
  if (block.type === 'vsep' && Array.isArray(cpath) && cpath.length) {
    const last = cpath[cpath.length - 1];
    if (last && Number.isInteger(last.col) && last.col >= 0 && container.length === 0) {
      const parentRow = containerFromPath(note, cpath.slice(0, -1))[last.i];
      if (parentRow && parentRow.type === 'row' && parentRow.columns[last.col] && parentRow.columns[last.col].blocks.length === 0) {
        parentRow.columns.splice(last.col, 1);
        if (!parentRow.columns.length) parentRow.columns.push({ flex: 1, blocks: [] });
      }
    }
  }
  /* Never leave a note with no top-level block: an empty note would vanish on reload. */
  if ((!Array.isArray(cpath) || !cpath.length) && !note.blocks.length) {
    note.blocks.push(makeBlock('text'));
  }
  clearLineIfRemoved(note, block);
  clearPendingForBlock(note, block);
  noteTouch(note);
  renderNotes();
  if (mediaIds.size) deleteUnusedMedia(mediaIds);
}

/* ---------- Note undo / redo ---------- */

function noteSnapshot(note) {
  return JSON.stringify({ title: note.title || '', blocks: note.blocks || [] });
}

function noteHistory(note) {
  let h = notesUi.history.get(note.id);
  if (!h) {
    h = { undo: [], redo: [], time: 0, key: '' };
    notesUi.history.set(note.id, h);
  }
  return h;
}

/* Earlier versions kept with the note (the last 5), separate from the undo stack. */
function addNoteVersionToHistory(note, snapshot) {
  if (!note || !snapshot) return false;
  let data = null;
  try {
    data = typeof snapshot === 'string' ? JSON.parse(snapshot) : snapshot;
  } catch (err) {
    return false;
  }
  if (!data || !Array.isArray(data.blocks)) return false;
  const title = typeof data.title === 'string' ? data.title.slice(0, 120) : '';
  const blocks = data.blocks;
  const history = Array.isArray(note.history) ? note.history : [];
  const last = history[history.length - 1];
  if (last && last.title === title && JSON.stringify(last.blocks || []) === JSON.stringify(blocks)) return false;
  note.history = NotesMd.pushNoteVersion(history, { savedAt: note.updatedAt || new Date().toISOString(), title, blocks });
  return true;
}

function pushNoteUndoSnapshot(note, snapshot) {
  if (!note || typeof snapshot !== 'string') return;
  const h = noteHistory(note);
  h.undo.push(snapshot);
  if (h.undo.length > 50) h.undo.shift();
  h.redo = [];
  h.time = 0;
  h.key = '';
  addNoteVersionToHistory(note, snapshot);
  if (typeof refreshNoteToolbar === 'function') refreshNoteToolbar();
}

/* Save the note before a change. `key` merges fast typing in the same place into one undo step. */
function pushNoteUndo(note, key) {
  if (!note) return;
  const h = noteHistory(note);
  const now = Date.now();
  if (key && key === h.key && now - h.time < 900 && h.undo.length) {
    h.time = now;
    h.redo = [];
    if (typeof refreshNoteToolbar === 'function') refreshNoteToolbar();
    return;
  }
  const snap = noteSnapshot(note);
  h.undo.push(snap);
  if (h.undo.length > 50) h.undo.shift();
  addNoteVersionToHistory(note, snap);
  h.redo = [];
  h.time = now;
  h.key = key || '';
  if (typeof refreshNoteToolbar === 'function') refreshNoteToolbar();
}

function noteBlocksMediaIds(blocks) {
  const ids = new Set();
  walkBlocks(blocks, (b) => {
    if (b.type === 'image') {
      if (b.mediaId) ids.add(b.mediaId);
      if (b.drawId) ids.add(b.drawId);
    } else if (b.type === 'drawing' && b.mediaId) ids.add(b.mediaId);
    else if (b.type === 'text') addTextMediaRefs(ids, b.text);
  });
  return ids;
}

/* Keep a copy of an image or drawing so undo can bring its file back. */
async function rememberMediaForUndo(ids) {
  const list = ids instanceof Set ? [...ids] : Array.isArray(ids) ? ids : [];
  for (const id of list) {
    if (!id || notesUi.mediaUndo.has(id)) continue;
    const url = await loadNoteMedia(id);
    if (url) notesUi.mediaUndo.set(id, url);
  }
}

async function applyNoteSnapshot(note, snapshot) {
  let data = null;
  try {
    data = JSON.parse(snapshot);
  } catch (err) {
    return false;
  }
  if (!data || !Array.isArray(data.blocks)) return false;
  const oldIds = noteBlocksMediaIds(note.blocks);
  const nextBlocks = JSON.parse(JSON.stringify(data.blocks));
  const newIds = noteBlocksMediaIds(nextBlocks);
  const removed = [...oldIds].filter((id) => !newIds.has(id));
  note.title = typeof data.title === 'string' ? data.title.slice(0, 120) : note.title || '';
  note.blocks = nextBlocks;
  notesUi.lineEdit = null;
  notesUi.pendingHtml = null;
  await rememberMediaForUndo(removed);
  for (const id of newIds) {
    if (!oldIds.has(id) && notesUi.mediaUndo.has(id)) await saveNoteMedia(id, notesUi.mediaUndo.get(id));
  }
  if (removed.length) await deleteUnusedMedia(removed);
  noteTouch(note);
  return true;
}

/* Put back an earlier version. The state before the restore stays in history. */
async function restoreNoteVersion(note, index) {
  if (!note) return false;
  if (note.locked) {
    setNotesStatus('This note is saved and locked. Unlock it to restore a version.', 'bad');
    return false;
  }
  const entry = Array.isArray(note.history) ? note.history[index] : null;
  if (!entry || !Array.isArray(entry.blocks) || !entry.blocks.length) {
    setNotesStatus('That version is no longer there.', 'bad');
    return false;
  }
  const before = JSON.parse(JSON.stringify({ title: note.title || '', blocks: note.blocks || [] }));
  addNoteVersionToHistory(note, before);
  note.title = typeof entry.title === 'string' ? entry.title.slice(0, 120) : '';
  note.blocks = JSON.parse(JSON.stringify(entry.blocks));
  if (!Array.isArray(note.blocks) || !note.blocks.length) note.blocks = [makeBlock('text')];
  notesUi.lineEdit = null;
  notesUi.pendingHtml = null;
  noteTouch(note);
  renderNotes();
  setNotesStatus('Version restored.', 'good', { transient: true });
  return true;
}

async function noteUndo(note) {
  if (!note) return false;
  if (notesUi.undoBusy) return false;
  if (note.locked) {
    setNotesStatus('This note is saved and locked. Unlock it to undo changes.', 'bad');
    return false;
  }
  if (noteCardReadOnly()) {
    setNotesStatus('Card view is read only. Open Big view to edit.', '', { transient: true });
    return false;
  }
  const h = notesUi.history.get(note.id);
  if (!h || !h.undo.length) {
    setNotesStatus('Nothing to undo.', '');
    return false;
  }
  const prev = h.undo.pop();
  h.redo.push(noteSnapshot(note));
  h.time = 0;
  h.key = '';
  notesUi.undoBusy = true;
  try {
    const ok = await applyNoteSnapshot(note, prev);
    renderNotes();
    if (ok) setNotesStatus('Undone.', 'good');
    return ok;
  } finally {
    notesUi.undoBusy = false;
  }
}

async function noteRedo(note) {
  if (!note) return false;
  if (notesUi.undoBusy) return false;
  if (note.locked) {
    setNotesStatus('This note is saved and locked. Unlock it to redo changes.', 'bad');
    return false;
  }
  if (noteCardReadOnly()) {
    setNotesStatus('Card view is read only. Open Big view to edit.', '', { transient: true });
    return false;
  }
  const h = notesUi.history.get(note.id);
  if (!h || !h.redo.length) {
    setNotesStatus('Nothing to redo.', '');
    return false;
  }
  const next = h.redo.pop();
  h.undo.push(noteSnapshot(note));
  if (h.undo.length > 50) h.undo.shift();
  h.time = 0;
  h.key = '';
  notesUi.undoBusy = true;
  try {
    const ok = await applyNoteSnapshot(note, next);
    renderNotes();
    if (ok) setNotesStatus('Redone.', 'good');
    return ok;
  } finally {
    notesUi.undoBusy = false;
  }
}

/* Ctrl+Z / Cmd+Z undoes in the note editor and in the draw pads; Shift+Z or Y redoes. */
document.addEventListener('keydown', (event) => {
  if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
  const key = String(event.key || '').toLowerCase();
  const isUndo = key === 'z' && !event.shiftKey;
  const isRedo = (key === 'z' && event.shiftKey) || key === 'y';
  if (!isUndo && !isRedo) return;
  if (activeModal) {
    const fn = isUndo ? activeModal.undo : activeModal.redo;
    if (typeof fn === 'function') {
      event.preventDefault();
      event.stopPropagation();
      fn();
    }
    return;
  }
  const target = event.target;
  /* Leave Ctrl+Z alone in other text fields (search, thickness, colour pickers). */
  const isNoteField = Boolean(target && target.classList && (target.classList.contains('nt-line-input') || target.classList.contains('nt-title-input')));
  if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable) && !isNoteField) return;
  if (state.tab !== 'notes' || notesUi.webView) return;
  const note = notesUi.activeNoteId ? getNote(notesUi.activeNoteId) : null;
  if (!note || noteCardReadOnly()) return;
  event.preventDefault();
  event.stopPropagation();
  const lineTa = target && target.closest ? target.closest('.nt-line-input') : null;
  const titleIn = target && target.matches && target.matches('.nt-title-input') ? target : null;
  const lineBlockId = lineTa ? lineTa.dataset.blockId : '';
  const lineNo = lineTa ? Number(lineTa.dataset.line) || 0 : 0;
  const run = isUndo ? noteUndo(note) : noteRedo(note);
  Promise.resolve(run).then((ok) => {
    if (!ok) return;
    const live = getNote(note.id);
    if (!live || live.locked) return;
    if (lineBlockId) {
      const block = findBlockById(live.blocks, lineBlockId);
      if (block && block.type === 'text') {
        const lines = String(block.text || '').split('\n');
        const at = clamp(lineNo, 0, lines.length - 1);
        notesUi.lineEdit = { noteId: live.id, blockId: block.id, line: at, selStart: lines[at].length, selEnd: lines[at].length };
        notesUi.focusLineEdit = true;
        renderNotes();
      }
    } else if (titleIn) {
      notesUi.focusTitle = true;
      renderNotes();
    }
  });
});

/* ---------- Links ---------- */

function browserName(key) {
  const found = Shared.NOTE_BROWSERS.find((entry) => entry.id === key);
  return found ? found.name : 'the default browser';
}

async function openNoteWebLink(url, browserKey) {
  const raw = String(url || '').trim();
  if (!NotesMd.isHttpUrl(raw)) {
    setNotesStatus('Only http and https links open.', 'bad');
    return false;
  }
  const key = ['default', 'edge', 'brave', 'chrome', 'firefox'].includes(browserKey) ? browserKey : 'default';
  const exePath = key === 'default' ? '' : String(state.settings.notes.browsers[key] || '');
  if (OVERLAY && typeof OVERLAY.openLink === 'function') {
    try {
      const reply = await OVERLAY.openLink({ url: raw, browser: key, path: exePath });
      if (reply && reply.ok) {
        if (reply.fallback) {
          setNotesStatus(`${browserName(key)} is not set. The link opened in the default browser.`, 'bad');
        } else {
          setNotesStatus(key === 'default' ? 'Opened in the default browser.' : `Opened in ${browserName(key)}.`, 'good');
        }
      } else if (reply && reply.error === 'url') {
        setNotesStatus('Only http and https links open.', 'bad');
      } else {
        setNotesStatus('Could not open that link.', 'bad');
      }
    } catch (err) {
      setNotesStatus('Could not open that link.', 'bad');
    }
    return true;
  }
  /* Browser preview: no desktop bridge. */
  try {
    window.open(raw, '_blank', 'noopener');
  } catch (err) {
    /* popups may be blocked */
  }
  if (key === 'default') setNotesStatus('Opened in the default browser.', 'good');
  else if (!exePath) setNotesStatus(`${browserName(key)} is not set. The link opened in the default browser.`, 'bad');
  else setNotesStatus(`Opened in ${browserName(key)}.`, 'good');
  return true;
}

/* ---------- Notes navigation and folder pages ---------- */

function noteViewEntry() {
  if (notesUi.webView) return null;
  if (notesUi.activeFolderPageId && folderById(notesUi.activeFolderPageId)) return { kind: 'folder', id: notesUi.activeFolderPageId };
  if (notesUi.activeNoteId && getNote(notesUi.activeNoteId)) return { kind: 'note', id: notesUi.activeNoteId };
  return null;
}

function noteNavReset() {
  notesUi.navStack = [];
  notesUi.webBack = null;
}

function noteNavPushCurrent() {
  const current = noteViewEntry();
  if (!current) return;
  const top = notesUi.navStack[notesUi.navStack.length - 1];
  if (top && top.kind === current.kind && top.id === current.id) return;
  notesUi.navStack.push(current);
  if (notesUi.navStack.length > 30) notesUi.navStack.shift();
}

function noteNavEntryLabel(entry) {
  if (!entry) return '';
  if (entry.kind === 'folder') {
    const folder = folderById(entry.id);
    return folder ? `folder "${folder.name}"` : '';
  }
  const note = getNote(entry.id);
  return note ? `"${noteTitle(note)}"` : '';
}

function backTargetInfo() {
  while (notesUi.navStack.length) {
    const entry = notesUi.navStack[notesUi.navStack.length - 1];
    const label = noteNavEntryLabel(entry);
    if (label) return { kind: 'nav', label, title: `Go back to ${label}` };
    notesUi.navStack.pop();
  }
  if (notesUi.webBack) {
    const note = getNote(notesUi.webBack.noteId);
    if (note) return { kind: 'web', label: `"${noteTitle(note)}"`, title: `Back to "${noteTitle(note)}"` };
    notesUi.webBack = null;
  }
  return null;
}

function updateBackPills() {
  const info = backTargetInfo();
  document.querySelectorAll('[data-role="navBack"]').forEach((btn) => {
    btn.hidden = !info;
    if (!info) {
      btn.textContent = '';
      return;
    }
    btn.textContent = `‹ Back to ${info.label}`;
    btn.title = info.title;
    btn.dataset.backKind = info.kind;
  });
}

async function noteNavBack() {
  if (notesUi.navStack.length) {
    let entry = null;
    while (notesUi.navStack.length) {
      const next = notesUi.navStack.pop();
      if (next.kind === 'folder' ? folderById(next.id) : getNote(next.id)) {
        entry = next;
        break;
      }
    }
    if (!entry) {
      updateBackPills();
      setNotesStatus('That page is no longer there.', 'bad');
      return;
    }
    notesUi.webView = false;
    notesUi.webBack = null;
    notesUi.lineEdit = null;
    notesUi.pendingHtml = null;
    if (entry.kind === 'folder') {
      notesUi.activeNoteId = null;
      notesUi.activeFolderPageId = entry.id;
      notesUi.activeFolderId = entry.id;
    } else {
      notesUi.activeFolderPageId = null;
      notesUi.activeNoteId = entry.id;
    }
    renderNotes();
    return;
  }
  if (notesUi.webBack) {
    const note = getNote(notesUi.webBack.noteId);
    notesUi.webBack = null;
    updateBackPills();
    if (!note) return;
    const host = notesUi.big ? $('notesBigMain') : $('notesCardHost');
    const root = host && host.querySelector ? host.querySelector('.nt-editor') : null;
    if (root && typeof root.scrollIntoView === 'function') {
      try {
        root.scrollIntoView({ block: 'start', behavior: (typeof motionEnabled === 'function' ? motionEnabled() : settings.ui.motion !== false) ? 'smooth' : 'auto' });
      } catch (err) {
        /* scrolling is optional */
      }
    }
    const title = root && root.querySelector('.nt-title-input');
    if (title) {
      try {
        title.focus({ preventScroll: true });
      } catch (err) {
        /* focus is optional */
      }
    }
    setNotesStatus(`Back at "${noteTitle(note)}".`, 'good');
  }
}

/* Open the disambiguation page for a folder: every note in it and its subfolders. */
async function openFolderPage(folderId, opts) {
  const folder = folderById(folderId);
  if (!folder) {
    setNotesStatus('That folder was not found.', 'bad');
    return false;
  }
  const options = opts && typeof opts === 'object' ? opts : {};
  if (options.pushBack !== false) noteNavPushCurrent();
  notesUi.webView = false;
  notesUi.activeNoteId = null;
  notesUi.activeFolderPageId = folder.id;
  notesUi.activeFolderId = folder.id;
  notesUi.lineEdit = null;
  notesUi.pendingHtml = null;
  notesUi.webBack = null;
  renderNotes();
  return true;
}

async function openInternalTarget(kind, value, opts) {
  const options = opts && typeof opts === 'object' ? opts : {};
  if (kind === 'folder') return openFolderPage(value, { pushBack: options.pushBack !== false });
  if (kind === 'note') {
    const target = getNote(value);
    if (!target) {
      setNotesStatus('That note was not found.', 'bad');
      return;
    }
    if (options.pushBack !== false) noteNavPushCurrent();
    notesUi.webView = false;
    notesUi.activeFolderPageId = null;
    notesUi.activeNoteId = target.id;
    rememberBigNoteId(target.id);
    notesUi.lineEdit = null;
    notesUi.pendingHtml = null;
    notesUi.webBack = null;
    renderNotes();
    return;
  }
  if (kind === 'tab') {
    if (!TABS.includes(value)) {
      setNotesStatus('That module link is not valid.', 'bad');
      return;
    }
    if (notesUi.big) await closeNotesBig();
    setTab(value);
  }
}

/* Scroll to a Jump marker in the open note and flash it. */
function jumpToMarker(note, markerId, allowed) {
  const block = note ? findBlockById(note.blocks, markerId) : null;
  if (!block || block.type !== 'marker') {
    setNotesStatus('That jump marker was not found in this note. Add a Jump marker block or fix the link.', 'bad');
    return false;
  }
  const mayJump = allowed === undefined ? noteIsReadOnly(note) : Boolean(allowed);
  if (!mayJump) {
    setNotesStatus('Ctrl+Click to jump while editing. Saved notes jump with one click.', '', { transient: true });
    return false;
  }
  const host = notesUi.big ? $('notesBigMain') : $('notesCardHost');
  const el = host && host.querySelector(`.nt-block[data-block-id="${markerId}"]`);
  if (!el) {
    setNotesStatus('Open the note to use its jump links.', 'bad');
    return false;
  }
  try {
    el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: (typeof motionEnabled === 'function' ? motionEnabled() : settings.ui.motion !== false) ? 'smooth' : 'auto' });
  } catch (err) {
    /* scrolling is optional */
  }
  el.classList.remove('nt-jump-flash');
  void el.offsetWidth;
  el.classList.add('nt-jump-flash');
  clearTimeout(notesUi.jumpFlashTimer);
  notesUi.jumpFlashTimer = setTimeout(() => {
    if (el && el.isConnected) el.classList.remove('nt-jump-flash');
  }, 1600);
  setNotesStatus(`Jumped to "${block.label || 'Marker'}".`, 'good', { transient: true });
  return true;
}

async function handleNoteLinkClick(note, el, event) {
  const allowed = Boolean(noteIsReadOnly(note) || event.ctrlKey || event.metaKey);
  if (el.dataset.jump) {
    jumpToMarker(note, el.dataset.jump, allowed);
    return;
  }
  if (el.classList.contains('nt-link-missing')) {
    setNotesStatus('That note does not exist yet.', 'bad');
    return;
  }
  if (el.classList.contains('nt-link-bad')) {
    setNotesStatus('Only http, https and app links open.', 'bad');
    return;
  }
  if (!allowed) {
    setNotesStatus('Ctrl+Click to open a link while editing. Locked notes open links with one click.', '', { transient: true });
    return;
  }
  if (el.dataset.href) {
    const opened = await openNoteWebLink(el.dataset.href, el.dataset.browser || 'default');
    if (opened) {
      notesUi.webBack = { noteId: note.id };
      updateBackPills();
    }
  } else if (el.dataset.note) await openInternalTarget('note', el.dataset.note);
  else if (el.dataset.folderPage) await openInternalTarget('folder', el.dataset.folderPage);
  else if (el.dataset.tab) await openInternalTarget('tab', el.dataset.tab);
}

/* ---------- Big Notes view ---------- */

/* The Big view remembers its last open note, so a reload starts where you left off. */
function rememberBigNoteId(id) {
  try {
    if (id) localStorage.setItem('overlay_big_note', String(id));
  } catch (err) {
    /* storage may be full */
  }
}

function lastBigNoteId() {
  try {
    return localStorage.getItem('overlay_big_note') || '';
  } catch (err) {
    return '';
  }
}

async function openNotesBig(open) {
  const next = Boolean(open);
  notesUi.big = next;
  const app = document.querySelector('.app');
  if (app) app.classList.toggle('notes-big-open', next);
  const host = $('notesBig');
  if (host) host.hidden = !next;
  if (next) {
    notesUi.webView = false;
    const stored = lastBigNoteId();
    if (!notesUi.activeFolderPageId && (!notesUi.activeNoteId || !getNote(notesUi.activeNoteId)) && stored && getNote(stored)) notesUi.activeNoteId = stored;
    if (notesUi.activeNoteId) rememberBigNoteId(notesUi.activeNoteId);
    if (!noteViewEntry()) noteNavReset();
    if (typeof closeModal === 'function') closeModal();
  } else {
    notesUi.activeFolderPageId = null;
    noteNavReset();
  }
  if (OVERLAY && typeof OVERLAY.setNotesView === 'function') {
    try {
      const reply = await OVERLAY.setNotesView(next);
      if (reply && reply.ok === false && reply.error === 'mode' && next) {
        notesUi.big = false;
        if (app) app.classList.remove('notes-big-open');
        if (host) host.hidden = true;
        setNotesStatus('Close the bar mode before you open the big Notes view.', 'bad');
      }
    } catch (err) {
      /* the view still works in the card */
    }
  }
  renderNotes();
}

async function closeNotesBig() {
  if (!notesUi.big) return;
  await openNotesBig(false);
}

/* ---------- Export notes ---------- */

function safeExportName(text, fallback) {
  const clean = String(text || '')
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return clean || fallback;
}

async function loadExportMediaMap(notes) {
  const map = {};
  for (const id of collectNoteMediaIds(notes)) {
    const url = await loadNoteMedia(id);
    if (url) map[id] = url;
  }
  return map;
}

/* Plain text of a note, without Markdown marks, for Copy text and .txt export. */
function blocksToPlainText(blocks, depth = 0) {
  const parts = [];
  (Array.isArray(blocks) ? blocks : []).forEach((block) => {
    if (!block || typeof block !== 'object' || depth > 12) return;
    if (block.type === 'text') {
      const clean = String(block.text || '')
        .replace(/\r\n?/g, '\n')
        .split('\n')
        .map((line) => (line.trim() ? NotesMd.plainText(line) : ''))
        .join('\n')
        .trim();
      if (clean) parts.push(clean);
    } else if (block.type === 'callout') {
      const clean = String(block.text || '')
        .replace(/\r\n?/g, '\n')
        .split('\n')
        .map((line) => (line.trim() ? NotesMd.plainText(line) : ''))
        .join('\n')
        .trim();
      if (clean) parts.push(clean);
    } else if (block.type === 'marker') {
      parts.push(`[Jump marker: ${String(block.label || 'Marker').trim() || 'Marker'}]`);
    } else if (block.type === 'image') {
      const caption = String(block.caption || '').trim();
      parts.push(`[Image: ${String(block.name || 'Image').trim() || 'Image'}]${caption ? `\n${caption}` : ''}`);
    } else if (block.type === 'drawing') {
      parts.push('[Drawing]');
    } else if (block.type === 'divider') {
      parts.push('---');
    } else if (block.type === 'zone') {
      const inner = blocksToPlainText(block.blocks, depth + 1);
      if (inner) parts.push(inner);
    } else if (block.type === 'row') {
      const cols = (Array.isArray(block.columns) ? block.columns : [])
        .map((col) => blocksToPlainText(col && col.blocks, depth + 1))
        .filter(Boolean);
      if (cols.length) parts.push(cols.join('\n\n'));
    }
  });
  return parts.join('\n\n');
}

function noteToPlainText(note) {
  if (!note) return '';
  const body = blocksToPlainText(note.blocks);
  return `${noteTitle(note)}\n\n${body || 'Empty note'}\n`;
}

async function copyNoteMarkdown(note) {
  if (!note) return false;
  let media = {};
  try {
    media = await loadExportMediaMap([note]);
  } catch (err) {
    media = {};
  }
  const day = new Date().toISOString().slice(0, 10);
  const text = NotesMd.noteToMarkdown(note, (id) => media[id] || '', {
    title: noteTitle(note),
    folderPath: note.folderId && folderById(note.folderId) ? folderPath(note.folderId) : '',
    date: day,
  });
  return copyNoteText(text);
}

function copyNotePlain(note) {
  if (!note) return Promise.resolve(false);
  return copyNoteText(noteToPlainText(note));
}

function withExportCount(type, count) {
  return type !== 'note' && count > 0 && settings.notes.exportCountInName === true ? `${count}-` : '';
}

function previewSnippet(text, limit = 7000) {
  const value = String(text || '');
  if (value.length <= limit) return value || '(empty file)';
  return `${value.slice(0, limit)}\n\n… preview stops here. The saved file has ${value.length} characters.`;
}

/* Save a text file: save dialog in the desktop app, browser download otherwise. */
async function saveNotesFile(text, name, format) {
  const fmt = format === 'txt' ? 'txt' : format === 'html' ? 'html' : 'md';
  const fileName = String(name || `overlay-notes.${fmt}`);
  if (OVERLAY && typeof OVERLAY.exportFile === 'function') {
    let reply = null;
    try {
      reply = await OVERLAY.exportFile({ text, name: fileName, format: fmt });
    } catch (err) {
      reply = null;
    }
    if (reply && reply.ok) return { ok: true, name: reply.name || fileName, desktop: true };
    if (reply && reply.canceled) return { ok: false, canceled: true };
    return { ok: false };
  }
  try {
    if (typeof Blob !== 'function' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return { ok: false };
    const blob = new Blob([text], { type: fmt === 'txt' ? 'text/plain;charset=utf-8' : fmt === 'html' ? 'text/html;charset=utf-8' : 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.style.display = 'none';
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => {
      try {
        URL.revokeObjectURL(url);
      } catch (err) {
        /* optional */
      }
    }, 2000);
    return { ok: true, name: fileName, browser: true };
  } catch (err) {
    return { ok: false };
  }
}

/* Save a ZIP file: base64 through the desktop bridge, Blob download in the browser. */
async function saveNotesZip(bytes, name) {
  const fileName = String(name || 'overlay-notes.zip');
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
  if (OVERLAY && typeof OVERLAY.exportFile === 'function') {
    let reply = null;
    try {
      reply = await OVERLAY.exportFile({ base64: OverlayZip.bytesToBase64(data), name: fileName, format: 'zip' });
    } catch (err) {
      reply = null;
    }
    if (reply && reply.ok) return { ok: true, name: reply.name || fileName, desktop: true };
    if (reply && reply.canceled) return { ok: false, canceled: true };
    return { ok: false };
  }
  try {
    if (typeof Blob !== 'function' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return { ok: false };
    const blob = new Blob([data], { type: 'application/zip' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.style.display = 'none';
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => {
      try {
        URL.revokeObjectURL(url);
      } catch (err) {
        /* optional */
      }
    }, 2000);
    return { ok: true, name: fileName, browser: true };
  } catch (err) {
    return { ok: false };
  }
}

/* One self-contained HTML page: inline styles, no scripts, images as data URLs. */
function standaloneNoteHtml(title, markdown, date) {
  const clean = (value) => String(value == null ? '' : value).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let rendered = '';
  try {
    rendered = typeof NotesMd !== 'undefined' && typeof NotesMd.renderMarkdown === 'function' ? NotesMd.renderMarkdown(String(markdown || '')) : `<pre>${clean(markdown)}</pre>`;
  } catch (err) {
    rendered = `<pre>${clean(markdown)}</pre>`;
  }
  /* A shared file must not run scripts or inline event code from a note. */
  rendered = rendered.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'" />
<title>${clean(title || 'Note')}</title>
<style>
  :root { color-scheme: dark; }
  body { margin: 0; background: #070809; color: #e3e6ea; font: 16px/1.6 ui-sans-serif, system-ui, sans-serif; }
  main { max-width: 820px; margin: 0 auto; padding: 32px 20px 64px; }
  .overlay-note-head { border-bottom: 1px solid #2a2f36; margin-bottom: 24px; padding-bottom: 12px; }
  .overlay-note-head h1 { margin: 0 0 4px; font-size: 1.8em; }
  .overlay-note-head p { margin: 0; color: #9aa3ad; font-size: 0.9em; }
  img, canvas { max-width: 100%; height: auto; }
  pre { background: #101418; padding: 12px; overflow: auto; border-radius: 6px; }
  code { background: #101418; padding: 1px 4px; border-radius: 4px; }
  blockquote { border-left: 3px solid #e8ecf1; margin-left: 0; padding-left: 14px; color: #b9c2cc; }
  table { border-collapse: collapse; }
  th, td { border: 1px solid #2a2f36; padding: 6px 10px; }
  a { color: #9bd6ff; }
</style>
</head>
<body>
<main>
<header class="overlay-note-head"><h1>${clean(title || 'Note')}</h1><p>Exported from Overlay on ${clean(date)}</p></header>
<article>
${rendered}
</article>
</main>
</body>
</html>
`;
}

/* Save a JSON file for one note: desktop JSON save dialog, browser download otherwise. */
async function saveNotesJson(text, name) {
  const fileName = String(name || 'overlay-note.json');
  const payload = String(text || '');
  if (OVERLAY && typeof OVERLAY.exportData === 'function') {
    let reply = null;
    try {
      reply = await OVERLAY.exportData({ text: payload, name: fileName });
    } catch (err) {
      reply = null;
    }
    if (reply && reply.ok) return { ok: true, name: reply.name || fileName, desktop: true };
    if (reply && reply.canceled) return { ok: false, canceled: true };
    return { ok: false };
  }
  try {
    if (typeof Blob !== 'function' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return { ok: false };
    const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.style.display = 'none';
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => {
      try {
        URL.revokeObjectURL(url);
      } catch (err) {
        /* optional */
      }
    }, 2000);
    return { ok: true, name: fileName, browser: true };
  } catch (err) {
    return { ok: false };
  }
}

/* Build everything the export dialog needs: file name, preview text, and bytes/text.
   options: { frontMatter, backlinks } apply to Markdown exports. */
async function prepareExportArtifact(scope, format, options) {
  const spec = scope && typeof scope === 'object' ? scope : { type: 'all' };
  const type = ['note', 'folder', 'all'].includes(spec.type) ? spec.type : 'all';
  const exportOpts = options && typeof options === 'object' ? options : {};
  const day = new Date().toISOString().slice(0, 10);
  const fmt = format === 'txt' ? 'txt' : format === 'zip' ? 'zip' : format === 'html' ? 'html' : format === 'json' ? 'json' : 'md';
  let note = null;
  let folder = null;
  let notes = state.notes;
  let count = state.notes.length;
  if (type === 'note') {
    note = getNote(spec.id);
    if (!note) return { ok: false, empty: true };
    notes = [note];
    count = 1;
  } else if (type === 'folder') {
    folder = folderById(spec.id);
    if (!folder) return { ok: false, empty: true };
    notes = state.notes.filter((item) => item.folderId && folderContains(folder.id, item.folderId));
    count = notes.length;
  } else if (!state.notes.length && !state.noteFolders.length) {
    return { ok: false, empty: true };
  }
  if (type === 'folder' && !notes.length && !folderChildren(folder.id).length) {
    /* An empty folder still exports its own page. */
  }
  const baseName = type === 'all' ? 'overlay-notes' : type === 'folder' ? safeExportName(folder.name, 'folder') : safeExportName(noteTitle(note), 'note');
  if (fmt === 'json') {
    if (type !== 'note' || !note) return { ok: false };
    const aliases = noteAliasMap();
    const payload = {
      format: 'overlay-note',
      version: 1,
      exportedAt: new Date().toISOString(),
      folderPath: note.folderId && folderById(note.folderId) ? folderPath(note.folderId) : '',
      tags: NotesMd.hashtagsInNote ? NotesMd.hashtagsInNote(note) : [],
      aliases: aliases[note.id] || [],
      note: JSON.parse(JSON.stringify(note)),
    };
    const text = `${JSON.stringify(payload, null, 2)}\n`;
    return { ok: true, format: 'json', name: `${baseName}-${day}.json`, count: 1, text, previewText: previewSnippet(text) };
  }
  if (fmt === 'txt') {
    let text = '';
    if (type === 'note') text = noteToPlainText(note);
    else if (window.OverlayOverhaul && typeof OverlayOverhaul.notesPlainText === 'function') {
      const scoped = type === 'folder' ? state.notes.filter((item) => item.folderId && folderContains(folder.id, item.folderId)) : state.notes;
      text = `${OverlayOverhaul.notesPlainText(scoped, (line) => NotesMd.plainText(line))}\n`;
    } else {
      const scoped = type === 'folder' ? state.notes.filter((item) => item.folderId && folderContains(folder.id, item.folderId)) : state.notes;
      text = scoped.map((item) => noteToPlainText(item)).join('\n\n');
    }
    return {
      ok: true,
      format: 'txt',
      name: `${baseName}-${day}.txt`,
      count,
      text,
      previewText: previewSnippet(text),
    };
  }
  const media = await loadExportMediaMap(notes);
  const aliases = noteAliasMap();
  const wantFront = exportOpts.frontMatter === true;
  const wantBack = exportOpts.backlinks === true;
  if (fmt === 'md') {
    let text = '';
    if (type === 'note') {
      text = NotesMd.noteToMarkdown(note, (id) => media[id] || '', {
        title: noteTitle(note),
        folderPath: note.folderId ? folderPath(note.folderId) : '',
        date: day,
        frontMatter: wantFront,
        backlinks: wantBack ? NotesMd.backlinkTitles(state.notes, note.id, state.noteFolders, aliases) : null,
      });
    } else if (type === 'folder') {
      text = NotesMd.exportFolderMarkdown(state.notes, state.noteFolders, folder.id, (id) => media[id] || '', { date: day, title: folder.name, frontMatter: wantFront, backlinks: wantBack, aliases, allNotes: state.notes });
    } else {
      text = NotesMd.exportAllMarkdown(state.notes, state.noteFolders, (id) => media[id] || '', { date: day, frontMatter: wantFront, backlinks: wantBack, aliases });
    }
    const name = `${baseName}-${withExportCount(type, count)}${day}.md`;
    return { ok: true, format: 'md', name, count, text, previewText: previewSnippet(text) };
  }
  if (fmt === 'html') {
    let markdown = '';
    const shownTitle = type === 'note' ? noteTitle(note) : type === 'folder' ? folder.name : 'All notes';
    if (type === 'note') {
      markdown = NotesMd.noteToMarkdown(note, (id) => media[id] || '', {
        title: shownTitle,
        folderPath: note.folderId ? folderPath(note.folderId) : '',
        date: day,
      });
    } else if (type === 'folder') {
      markdown = NotesMd.exportFolderMarkdown(state.notes, state.noteFolders, folder.id, (id) => media[id] || '', { date: day, title: shownTitle });
    } else {
      markdown = NotesMd.exportAllMarkdown(state.notes, state.noteFolders, (id) => media[id] || '', { date: day });
    }
    const page = standaloneNoteHtml(shownTitle, markdown, day);
    const name = `${baseName}-${withExportCount(type, count)}${day}.html`;
    return { ok: true, format: 'html', name, count, text: page, previewText: previewSnippet(markdown) };
  }
  /* ZIP bundle with one Markdown file per note, folder index pages, and assets/. */
  let plan = null;
  try {
    plan = OverlayZip.planNotesZip(state.notes, state.noteFolders, {
      scope: type,
      noteId: spec.id,
      folderId: spec.id,
      date: day,
      media,
      countInName: settings.notes.exportCountInName === true,
    });
  } catch (err) {
    plan = null;
  }
  if (!plan) return { ok: false };
  let bytes = null;
  try {
    bytes = typeof OverlayZip.createZipAsync === 'function'
      ? await OverlayZip.createZipAsync(plan.entries, { date: new Date(), compress: true })
      : OverlayZip.createZip(plan.entries, { date: new Date() });
  } catch (err) {
    try {
      bytes = OverlayZip.createZip(plan.entries, { date: new Date() });
    } catch (err2) {
      bytes = null;
    }
  }
  if (!bytes) return { ok: false };
  const shown = plan.lines.slice(0, 80).map((line) => `  ${line}`).join('\n');
  const more = plan.lines.length > 80 ? `\n  … and ${plan.lines.length - 80} more files` : '';
  const sm = plan.summary;
  const previewText = `ZIP bundle: ${plan.fileName}\n\nFiles:\n${shown}${more}\n\n${sm.notes} ${sm.notes === 1 ? 'note' : 'notes'} · ${sm.folders} ${sm.folders === 1 ? 'folder' : 'folders'} · ${sm.assets} ${sm.assets === 1 ? 'image' : 'images'} · ${sm.links} internal ${sm.links === 1 ? 'link' : 'links'}.\nNote links point to the other Markdown files. Images load from assets/. Open index.md first.`;
  return { ok: true, format: 'zip', name: plan.fileName, count, bytes, plan, previewText };
}

async function savePreparedExport(artifact) {
  if (!artifact || !artifact.ok) return { ok: false, empty: Boolean(artifact && artifact.empty) };
  if (artifact.format === 'zip') return saveNotesZip(artifact.bytes, artifact.name);
  if (artifact.format === 'json') return saveNotesJson(artifact.text, artifact.name);
  return saveNotesFile(artifact.text, artifact.name, artifact.format);
}

async function exportAllNotesMarkdown() {
  const artifact = await prepareExportArtifact({ type: 'all' }, 'md');
  return savePreparedExport(artifact);
}

async function exportOneNoteMarkdown(note) {
  if (!note) return { ok: false, empty: true };
  const artifact = await prepareExportArtifact({ type: 'note', id: note.id }, 'md');
  return savePreparedExport(artifact);
}

function exportStatusText(result) {
  if (result && result.ok) return `Exported "${result.name}".`;
  if (result && result.canceled) return 'Export canceled.';
  if (result && result.empty) return 'There are no notes to export yet.';
  return 'Could not export the notes.';
}

/* ---------- Misc ---------- */

function isLightHex(hex) {
  const clean = String(hex || '').replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return true;
  const r = ((num >> 16) & 255) / 255;
  const g = ((num >> 8) & 255) / 255;
  const b = (num & 255) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.55;
}

function folderByWikiTarget(target) {
  const key = String(target || '').trim().toLowerCase();
  if (!key) return null;
  const all = allFolders();
  const byPath = all.find(({ folder }) => folderPath(folder.id).toLowerCase() === key);
  if (byPath) return byPath.folder;
  const byName = all.find(({ folder }) => folder.name.toLowerCase() === key);
  return byName ? byName.folder : null;
}

function mdOpts(note, allowHtml) {
  return {
    allowHtml: Boolean(allowHtml),
    jumpIds: markersInNote(note).map((block) => block.id),
    resolveWiki: (target) => {
      const key = String(target || '').trim().toLowerCase();
      if (!key) return null;
      const found = state.notes.find((item) => noteTitle(item).toLowerCase() === key);
      if (found) return { id: found.id, title: noteTitle(found) };
      const aliasMap = noteAliasMap();
      const byAlias = state.notes.find((item) => Array.isArray(aliasMap[item.id]) && aliasMap[item.id].some((alias) => String(alias).trim().toLowerCase() === key));
      if (byAlias) return { id: byAlias.id, title: noteTitle(byAlias) };
      const folder = folderByWikiTarget(target);
      return folder ? { kind: 'folder', id: folder.id, title: folder.name } : null;
    },
    resolveFolder: (target) => {
      const folder = folderByWikiTarget(target);
      return folder ? { id: folder.id, title: folder.name } : null;
    },
  };
}

/* ---------- Notes keyboard shortcuts ---------- */

document.addEventListener('keydown', (event) => {
  if (event.defaultPrevented) return;
  if (typeof state === 'undefined' || !state || state.tab !== 'notes') return;
  if (typeof activeModal !== 'undefined' && activeModal) return;
  if (typeof OVERLAY_CAPTURE !== 'undefined' && OVERLAY_CAPTURE) return;
  const key = String(event.key || '').toLowerCase();
  const mod = event.ctrlKey || event.metaKey;
  if (!mod || event.altKey) return;
  if (key === 's' && !event.shiftKey) {
    event.preventDefault();
    const note = notesUi.activeNoteId ? getNote(notesUi.activeNoteId) : null;
    if (!note) {
      setNotesStatus('Open a note first.', '', { transient: true });
      return;
    }
    if (noteCardReadOnly()) {
      setNotesStatus('Card view is read only. Use Edit in Big view to change this note.', '', { transient: true });
      return;
    }
    if (note.locked) {
      setNotesStatus('This note is already saved and locked.', '', { transient: true });
      return;
    }
    toggleNoteLock(note);
    return;
  }
  if (key === 'f' && !event.shiftKey) {
    event.preventDefault();
    if (notesUi.big && settings.notes.sidebarHidden) {
      settings.notes.sidebarHidden = false;
      save();
      renderNotes();
    }
    if (!notesUi.big && (notesUi.activeNoteId || notesUi.activeFolderPageId)) {
      notesUi.activeNoteId = null;
      notesUi.activeFolderPageId = null;
      notesUi.lineEdit = null;
      notesUi.pendingHtml = null;
      noteNavReset();
      renderNotes();
    }
    const input = notesUi.big ? $('noteSideSearch') : $('filterNotes');
    if (input) {
      try {
        input.focus();
        input.select();
      } catch (err) {
        /* focus is optional */
      }
    } else {
      setNotesStatus('Open the notes list to search.', '', { transient: true });
    }
    return;
  }
  if (key === 'n' && event.shiftKey) {
    event.preventDefault();
    const folderId = notesUi.big
      ? notesUi.activeFolderId && folderById(notesUi.activeFolderId)
        ? notesUi.activeFolderId
        : null
      : cardTargetFolder();
    createNote(folderId);
  }
});
