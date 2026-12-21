'use strict';

/* Notes tab entry: init, filter, open note, small helpers shared with other modules. */

function noteDate(iso) {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return 'Unknown date';
  if (typeof Shared !== 'undefined' && typeof Shared.relativeDayLabel === 'function') {
    const rel = Shared.relativeDayLabel(iso);
    if (rel === 'Today' || rel === 'Yesterday' || rel === 'Tomorrow') return rel;
    const days = /^(\d+) days ago$/.exec(rel || '');
    if (days && Number(days[1]) <= 7) return rel;
  }
  return historyDate(iso);
}

function setNoteFilter(value) {
  noteFilter = String(value || '').slice(0, 60);
  renderNotes();
}

function beginNoteEdit(id) {
  const note = getNote(id);
  if (!note) return;
  notesUi.activeNoteId = id;
  notesUi.activeFolderPageId = null;
  notesUi.webView = false;
  notesUi.lineEdit = null;
  notesUi.pendingHtml = null;
  notesUi.status = '';
  if (typeof rememberBigNoteId === 'function') rememberBigNoteId(id);
  noteNavReset();
  if (note.folderId) notesUi.collapsed.delete(note.folderId);
  renderNotes();
}

function initNotes() {
  if (notesUi.activeNoteId && !getNote(notesUi.activeNoteId)) notesUi.activeNoteId = null;
  if (notesUi.activeFolderId && !folderById(notesUi.activeFolderId)) notesUi.activeFolderId = null;
  if (notesUi.activeFolderPageId && !folderById(notesUi.activeFolderPageId)) notesUi.activeFolderPageId = null;
  noteNavReset();
  if (notesUi.listFolder !== 'all' && notesUi.listFolder !== 'unfiled' && !folderById(notesUi.listFolder)) notesUi.listFolder = 'all';
  renderNotes();
}
