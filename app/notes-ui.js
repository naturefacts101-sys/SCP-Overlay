'use strict';

/* Dropping a file anywhere in the app must never replace the page with that file. */
if (typeof document !== 'undefined' && typeof window !== 'undefined' && !window.__ntFileDropGuard) {
  window.__ntFileDropGuard = true;
  const fileDropHint = () => {
    let hint = document.querySelector('.ov-drop-hint');
    if (!hint) {
      hint = document.createElement('div');
      hint.className = 'ov-drop-hint';
      hint.hidden = true;
      hint.innerHTML = '<b>Drop files here</b><span>Images and text files go into the open note, or make a new note.</span>';
      document.body.appendChild(hint);
    }
    return hint;
  };
  const hideDropHint = () => {
    const hint = document.querySelector('.ov-drop-hint');
    if (hint) hint.hidden = true;
  };
  /* The note editor stops drag events; it uses these two hooks too. */
  window.__ovDropHint = {
    show: () => {
      fileDropHint().hidden = false;
    },
    hide: hideDropHint,
  };
  document.addEventListener('dragover', (event) => {
    const types = event.dataTransfer && event.dataTransfer.types ? Array.from(event.dataTransfer.types) : [];
    if (types.includes('Files')) {
      event.preventDefault();
      fileDropHint().hidden = false;
    }
  });
  document.addEventListener('dragleave', (event) => {
    if (event.relatedTarget === null) hideDropHint();
  });
  document.addEventListener('drop', (event) => {
    const types = event.dataTransfer && event.dataTransfer.types ? Array.from(event.dataTransfer.types) : [];
    if (types.includes('Files') || (event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files.length)) event.preventDefault();
    hideDropHint();
  });
}

/* The first picture in a note is used as its card cover. */
function firstNoteImageId(note) {
  let found = '';
  const walk = (blocks, depth) => {
    if (found || !Array.isArray(blocks) || depth > 12) return;
    blocks.forEach((block) => {
      if (found || !block || typeof block !== 'object') return;
      if (block.type === 'image' && block.mediaId) {
        found = block.mediaId;
        return;
      }
      if (Array.isArray(block.blocks)) walk(block.blocks, depth + 1);
      if (Array.isArray(block.columns)) block.columns.forEach((col) => walk(col && col.blocks, depth + 1));
    });
  };
  walk(note && note.blocks, 0);
  return found;
}

/* Notes views: card list, card editor, big Notes view (sidebar tree + main). */

function renderNotes() {
  document.body.classList.toggle('nt-compact', Boolean(settings.notes && settings.notes.cardDensity === 'compact'));
  /* A card folder page is always view-only, so it also hides the notes tools bar. */
  const cardReadPage = !notesUi.big && Boolean((notesUi.activeNoteId && noteCardReadOnly()) || notesUi.activeFolderPageId);
  document.body.classList.toggle('nt-card-read', cardReadPage);
  const count = $('noteCount');
  if (count) count.textContent = String(state.notes.length);
  if (!notesUi.big) renderCardNotes();
  renderBigNotes();
  hydrateMedia(document);
  autoGrowAllLines();
  updateBackPills();
  if (notesUi.focusLineEdit) {
    notesUi.focusLineEdit = false;
    focusLineInput();
  } else if (notesUi.focusTitle) {
    notesUi.focusTitle = false;
    focusNoteTitle();
  }
}

/* Mark search words in card titles and snippets. */
function highlightMatch(text, q) {
  const value = String(text == null ? '' : text);
  const needle = String(q || '').trim();
  if (!needle) return esc(value);
  const lower = value.toLowerCase();
  const key = needle.toLowerCase();
  let out = '';
  let from = 0;
  let at = lower.indexOf(key);
  let guard = 0;
  while (at >= 0 && guard < 40) {
    out += esc(value.slice(from, at)) + '<mark>' + esc(value.slice(at, at + key.length)) + '</mark>';
    from = at + key.length;
    at = lower.indexOf(key, from);
    guard += 1;
  }
  return out + esc(value.slice(from));
}

function noteCountLabel(note) {
  return String(note.locked ? 'Saved' : '');
}

/* Arrow keys move between folder chips. */
function moveChipFocus(host, key) {
  const chips = Array.from(host.querySelectorAll('[data-chip-select]'));
  if (!chips.length) return false;
  const active = document.activeElement;
  let index = chips.indexOf(active);
  if (index < 0) return false;
  if (key === 'ArrowRight') index = Math.min(chips.length - 1, index + 1);
  else if (key === 'ArrowLeft') index = Math.max(0, index - 1);
  else if (key === 'Home') index = 0;
  else if (key === 'End') index = chips.length - 1;
  else return false;
  try {
    chips[index].focus();
  } catch (err) {
    /* focus is optional */
  }
  return true;
}

function focusNoteTitle() {
  const host = notesUi.big ? $('notesBig') : $('notesCardHost');
  const input = host && host.querySelector('.nt-title-input');
  if (input) {
    try {
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    } catch (err) {
      /* optional */
    }
  }
}

function cardTargetFolder() {
  const f = notesUi.listFolder;
  return f !== 'all' && f !== 'unfiled' && folderById(f) ? f : null;
}

/* ---------- Folder chips ---------- */

/* Rows of folder chips: the big top-level row, then the children of the open path. */
function folderChipHtml(folder, selected, big, path) {
  const on = selected === folder.id;
  const kids = folderChildren(folder.id).length > 0;
  const open = Array.isArray(path) && path.includes(folder.id);
  const count = folderNoteCount(folder.id);
  const arrow = kids ? `<span class="nt-fchip-arrow${open ? ' open' : ''}" aria-hidden="true">▸</span>` : '';
  const dot = folder.color ? `<span class="nt-fchip-dot" style="background:${esc(folder.color)}" aria-hidden="true"></span>` : '';
  const chip = `<button class="nt-fchip${big ? ' big' : ''}${on ? ' on' : ''}" type="button" data-chip-select="${esc(folder.id)}" aria-pressed="${on}" title="${esc(folderPath(folder.id))}${count ? ` (${count})` : ''}. Ctrl+click or Ctrl+Enter to open the folder page.">${arrow}${dot}<span class="nt-fchip-name">${esc(folder.name)}</span>${count ? `<span class="nt-fchip-n">${count}</span>` : ''}</button>`;
  return `<span class="nt-fchip-wrap">${chip}<button class="nt-fchip-add" type="button" data-chip-add="${esc(folder.id)}" title="New note in ${esc(folder.name)}" aria-label="New note in ${esc(folder.name)}">+</button></span>`;
}

/* Spin the chevron of one chip or tree folder with the Web Animations API.
   Only transform runs, so the browser can hand it to the compositor. */
function animateChevron(el, fromDeg, toDeg) {
  const motion = typeof motionEnabled === 'function' ? motionEnabled() : settings.ui.motion !== false;
  if (!el || fromDeg === toDeg || !motion) return;
  if (typeof el.animate !== 'function') return;
  try {
    el.animate([{ transform: `rotate(${fromDeg}deg)` }, { transform: `rotate(${toDeg}deg)` }], {
      duration: 150,
      easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)',
    });
  } catch (err) {
    /* the chevron still shows its final angle */
  }
}

function findChipArrow(host, id) {
  if (!host) return null;
  const chips = host.querySelectorAll('[data-chip-select]');
  for (const chip of chips) {
    if (chip.dataset.chipSelect === id) return chip.querySelector('.nt-fchip-arrow');
  }
  return null;
}

function findTreeArrow(wrap, id) {
  if (!wrap) return null;
  const labels = wrap.querySelectorAll('[data-folder-toggle]');
  for (const label of labels) {
    if (label.dataset.folderToggle === id) return label.querySelector('.nt-tree-arrow');
  }
  return null;
}

function specialChipHtml(value, label, on, big) {
  return `<button class="nt-fchip${big ? ' big' : ''}${on ? ' on' : ''}" type="button" data-chip-select="${esc(value)}" aria-pressed="${on}">${esc(label)}</button>`;
}

/* mode: 'filter' (card list) or 'editor' (folder of one note). */
function folderChipsHtml(mode, selectedValue) {
  const selectedId = selectedValue && folderById(selectedValue) ? selectedValue : '';
  const path = selectedId ? folderPathIds(selectedId) : [];
  const rows = [];
  const topChips = [];
  if (mode === 'editor') topChips.push(specialChipHtml('none', 'No folder', !selectedId, true));
  else topChips.push(specialChipHtml('all', 'All notes', selectedValue === 'all', true));
  folderChildren(null).forEach((folder) => topChips.push(folderChipHtml(folder, selectedId, true, path)));
  if (mode === 'filter') topChips.push(specialChipHtml('unfiled', 'Unfiled', selectedValue === 'unfiled', true));
  rows.push(`<div class="nt-fchip-row" data-depth="0">${topChips.join('')}</div>`);
  path.forEach((id, index) => {
    const kids = folderChildren(id);
    if (!kids.length) return;
    const chips = kids.map((folder) => folderChipHtml(folder, selectedId, false, path));
    rows.push(`<div class="nt-fchip-row" data-depth="${index + 1}" style="--nt-chip-depth:${index + 1}">${chips.join('')}</div>`);
  });
  return `<div class="nt-folder-chips" data-chip-mode="${mode}" role="group" aria-label="${mode === 'editor' ? 'Note folder' : 'Folder filter'}">${rows.join('')}</div>`;
}

function chipSelectValue(btn) {
  const raw = btn.dataset.chipSelect || '';
  if (raw === 'none') return '';
  return raw;
}

function closeCardNotePage() {
  notesUi.activeNoteId = null;
  notesUi.activeFolderPageId = null;
  notesUi.webView = false;
  notesUi.lineEdit = null;
  notesUi.pendingHtml = null;
  notesUi.status = '';
  noteNavReset();
  renderNotes();
}

function renderCardNotes() {
  const host = $('notesCardHost');
  if (!host) return;
  const active = notesUi.activeNoteId ? getNote(notesUi.activeNoteId) : null;
  if (active) {
    host.innerHTML = '';
    buildNoteEditor(host, active, { big: false });
    return;
  }
  const pageFolder = notesUi.activeFolderPageId ? folderById(notesUi.activeFolderPageId) : null;
  if (pageFolder) {
    renderCardFolderPage(host, pageFolder);
    return;
  }
  host.innerHTML = `
    <div class="nt-row-actions">
      <button class="btn primary" type="button" data-card="newNote">+ New note</button>
      <button class="btn" type="button" data-card="newFolder">+ Folder</button>
      <button class="btn" type="button" data-card="clipNote" title="Make a new note from the text in your clipboard">From clipboard</button>
      <button class="btn" type="button" data-card="dailyNote" title="Open or create today's daily note">Daily note</button>
      <button class="btn" type="button" data-card="importMd" title="Import Markdown text as a new note">Import…</button>
      <button class="btn" type="button" data-card="links" title="Find broken wiki links and orphan notes">Links</button>
      <button class="btn" type="button" data-card="openBig">Big view</button>
      <button class="btn" type="button" data-card="sort" title="Sort the card list by title (A to Z) or by recent edit">Sort: Recent</button>
      <button class="btn" type="button" data-card="density" title="Compact cards show less space between notes">Compact</button>
      <button class="btn" type="button" data-card="settings" title="Notes settings" aria-label="Notes settings">⚙</button>
    </div>
    <div class="oi-notes-searchrow">
      <input class="nt-mini-input" id="filterNotes" type="search" maxlength="60" placeholder="Search notes, folder:, tag:, is:pinned… (Ctrl+F)" title="Search title and text. Use tag:boss for hashtags, folder:guides for a folder and its subfolders, is:pinned or is:locked for flags." aria-label="Search notes" value="${esc(noteFilter)}" />
      <button class="btn" type="button" data-card="saveSearch" title="Save the current search as a smart folder">☆ Save search</button>
    </div>
    <div id="noteSmartChips" class="oi-notes-chiprow" aria-label="Smart folders" hidden></div>
    <div id="noteTagChips" class="oi-notes-chiprow" aria-label="Note tags" hidden></div>
    <div id="noteFolderChips">${folderChipsHtml('filter', notesUi.listFolder)}</div>
    <div class="list-head"><span class="mini-label">Notes</span><span class="range-val" id="noteCount">${state.notes.length}</span></div>
    <div id="notesCardList"></div>
    <p class="nt-status" data-role="cardStatus">${esc(notesUi.status)}</p>`;
  syncCardTools(host);
  renderCardList();
  if (typeof renderNoteTopChips === 'function') renderNoteTopChips();
  host.querySelector('[data-card="newNote"]').addEventListener('click', () => createNote(cardTargetFolder()));
  host.querySelector('[data-card="newFolder"]').addEventListener('click', () => newFolder(cardTargetFolder()));
  host.querySelector('[data-card="clipNote"]').addEventListener('click', () => newNoteFromClipboard());
  host.querySelector('[data-card="dailyNote"]').addEventListener('click', () => openDailyNote());
  host.querySelector('[data-card="importMd"]').addEventListener('click', () => openImportMarkdownModal());
  host.querySelector('[data-card="links"]').addEventListener('click', () => openLinkCheckerModal());
  host.querySelector('[data-card="saveSearch"]').addEventListener('click', () => {
    if (typeof saveCurrentSearchAsSmartFolder === 'function') saveCurrentSearchAsSmartFolder();
  });
  host.querySelector('[data-card="openBig"]').addEventListener('click', () => openNotesBig(true));
  host.querySelector('[data-card="settings"]').addEventListener('click', () => openNotesSettings());
  host.querySelector('[data-card="sort"]').addEventListener('click', () => {
    notesUi.sortAZ = !notesUi.sortAZ;
    syncCardTools(host);
    renderCardList();
  });
  host.querySelector('[data-card="density"]').addEventListener('click', () => {
    settings.notes.cardDensity = settings.notes.cardDensity === 'compact' ? 'comfortable' : 'compact';
    save();
    renderNotes();
  });
  const search = host.querySelector('#filterNotes');
  search.addEventListener('input', () => {
    noteFilter = search.value.slice(0, 60);
    renderCardList();
  });
  search.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && noteFilter) {
      event.preventDefault();
      noteFilter = '';
      search.value = '';
      renderCardList();
    }
  });
  const chipHost = host.querySelector('#noteFolderChips');
  if (chipHost) {
    chipHost.addEventListener('keydown', (event) => {
      if (!event.ctrlKey && !event.metaKey && !event.altKey && moveChipFocus(chipHost, event.key)) {
        event.preventDefault();
        return;
      }
      if (event.key !== 'Enter' || !(event.ctrlKey || event.metaKey)) return;
      const btn = event.target.closest('[data-chip-select]');
      if (!btn || !chipHost.contains(btn)) return;
      const clickedFolder = folderById(chipSelectValue(btn));
      if (!clickedFolder) return;
      event.preventDefault();
      openFolderPage(clickedFolder.id, { pushBack: true });
    });
    chipHost.addEventListener('click', (event) => {
      const addBtn = event.target.closest('[data-chip-add]');
      if (addBtn && chipHost.contains(addBtn)) {
        event.preventDefault();
        event.stopPropagation();
        if (folderById(addBtn.dataset.chipAdd)) createNote(addBtn.dataset.chipAdd);
        return;
      }
      const btn = event.target.closest('[data-chip-select]');
      if (!btn || !chipHost.contains(btn)) return;
      const value = chipSelectValue(btn);
      const clickedFolder = folderById(value);
      if (clickedFolder && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        openFolderPage(clickedFolder.id, { pushBack: true });
        return;
      }
      const prevPath = notesUi.listFolder && folderById(notesUi.listFolder) ? folderPathIds(notesUi.listFolder) : [];
      const wasOpen = clickedFolder ? prevPath.includes(clickedFolder.id) : false;
      /* Click the chip that is already on to show All notes again. */
      const current = notesUi.listFolder || 'all';
      notesUi.listFolder = value && value !== 'all' && value === current ? 'all' : value || 'all';
      chipHost.innerHTML = folderChipsHtml('filter', notesUi.listFolder);
      if (clickedFolder) {
        const nextPath = folderById(notesUi.listFolder) ? folderPathIds(notesUi.listFolder) : [];
        animateChevron(findChipArrow(chipHost, clickedFolder.id), wasOpen ? 90 : 0, nextPath.includes(clickedFolder.id) ? 90 : 0);
      }
      renderCardList();
    });
  }
}

function syncCardTools(host) {
  if (!host) return;
  const sortBtn = host.querySelector('[data-card="sort"]');
  if (sortBtn) {
    sortBtn.textContent = notesUi.sortAZ ? 'Sort: A–Z' : 'Sort: Recent';
    sortBtn.classList.toggle('on', Boolean(notesUi.sortAZ));
    sortBtn.setAttribute('aria-pressed', String(Boolean(notesUi.sortAZ)));
  }
  const denseBtn = host.querySelector('[data-card="density"]');
  if (denseBtn) {
    const compact = settings.notes.cardDensity === 'compact';
    denseBtn.textContent = compact ? 'Compact ✓' : 'Compact';
    denseBtn.classList.toggle('on', compact);
    denseBtn.setAttribute('aria-pressed', String(compact));
  }
}

function renderCardList() {
  const list = $('notesCardList');
  if (!list) return;
  let notes = state.notes;
  const f = notesUi.listFolder;
  if (f === 'unfiled') notes = notes.filter((note) => !note.folderId);
  else if (f !== 'all') notes = notes.filter((note) => note.folderId && folderContains(f, note.folderId));
  const q = noteFilter.trim();
  notes = sortedNotes(notes.filter((note) => matchesNoteSearch(note, noteFilter)));
  if (notesUi.sortAZ) {
    notes = [...notes].sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || noteTitle(a).localeCompare(noteTitle(b), undefined, { sensitivity: 'base' }) || noteTitle(a).localeCompare(noteTitle(b)));
  }
  const count = $('noteCount');
  const filtered = Boolean(q) || f !== 'all';
  if (count) {
    count.textContent = filtered ? `${notes.length} / ${state.notes.length}` : String(state.notes.length);
    count.title = `${notes.length} shown of ${state.notes.length} notes`;
  }
  if (typeof renderNoteTopChips === 'function') renderNoteTopChips();
  if (!notes.length) {
    const emptyMsg = state.notes.length
      ? `${q ? `No notes match "${esc(q)}"` : 'No notes in this folder'}${filtered ? ` (0 of ${state.notes.length} shown)` : ''}.`
      : 'No notes yet. Press + New note to start.';
    list.innerHTML = `<p class="empty">${emptyMsg}</p>`;
    return;
  }
  list.innerHTML = `<ul class="nt-list">${notes
    .map((note) => {
      const path = folderPathOfNote(note);
      const folder = note.folderId ? folderById(note.folderId) : null;
      const leaf = folder ? folder.name : '';
      const cover = firstNoteImageId(note);
      const tags = noteTags(note);
      return `
      <li class="nt-card-item${notesUi.activeNoteId === note.id ? ' active' : ''}" data-note-open="${esc(note.id)}">
        ${cover ? `<img class="nt-card-cover" data-media="${esc(cover)}" alt="" loading="lazy" />` : ''}
        <div class="nt-card-main">
          <div class="nt-card-title">${note.pinned ? '★ ' : ''}${note.locked ? '▣ ' : ''}${highlightMatch(noteTitle(note), q)}</div>
          <div class="nt-card-snippet">${highlightMatch(noteSnippet(note), q)}</div>
          ${tags.length ? `<div class="nt-card-tags">${tags.map((tag) => `<span class="nt-card-tag">#${esc(tag)}</span>`).join('')}</div>` : ''}
          <div class="nt-card-meta">${path && note.folderId ? `<button class="nt-card-path-btn" type="button" data-card-path="${esc(note.folderId)}" title="${esc(path)}. Click to show notes in this folder.">${esc(leaf)}</button> · ` : ''}${esc(noteDate(note.updatedAt))}${note.locked ? ' · Saved' : ''}</div>
        </div>
        <div class="nt-card-acts">
          <button class="nt-icon-btn" type="button" data-note-dup="${esc(note.id)}" title="Duplicate note" aria-label="Duplicate note">⧉</button>
          <button class="nt-icon-btn${note.pinned ? ' on' : ''}" type="button" data-note-pin="${esc(note.id)}" title="${note.pinned ? 'Unpin' : 'Pin to top'}" aria-label="${note.pinned ? 'Unpin note' : 'Pin note'}">${note.pinned ? '★' : '☆'}</button>
          <button class="nt-icon-btn danger" type="button" data-note-del="${esc(note.id)}" title="${note.locked ? 'Unlock the note before you delete it' : 'Delete note'}" aria-label="Delete note" ${note.locked ? 'disabled' : ''}>×</button>
        </div>
      </li>`;
    })
    .join('')}</ul>`;
  list.querySelectorAll('[data-card-path]').forEach((btn) => {
    btn.addEventListener('click', (event) => {
      event.stopPropagation();
      const fid = btn.dataset.cardPath;
      if (!folderById(fid)) return;
      notesUi.listFolder = fid;
      const chipHost = $('noteFolderChips');
      if (chipHost) chipHost.innerHTML = folderChipsHtml('filter', notesUi.listFolder);
      renderCardList();
    });
  });
  list.querySelectorAll('[data-note-open]').forEach((el) => {
    el.addEventListener('click', (event) => {
      if (event.target.closest('button')) return;
      beginNoteEdit(el.dataset.noteOpen);
    });
  });
  list.querySelectorAll('[data-note-dup]').forEach((el) => {
    el.addEventListener('click', (event) => {
      event.stopPropagation();
      const note = getNote(el.dataset.noteDup);
      if (note) duplicateNote(note, { open: false });
    });
  });
  list.querySelectorAll('[data-note-pin]').forEach((el) => {
    el.addEventListener('click', (event) => {
      event.stopPropagation();
      const note = getNote(el.dataset.notePin);
      if (note) toggleNotePin(note);
    });
  });
  list.querySelectorAll('[data-note-del]').forEach((el) => {
    el.addEventListener('click', (event) => {
      event.stopPropagation();
      deleteNote(el.dataset.noteDel);
    });
  });
}

/* ---------- Big Notes view ---------- */

function folderNoteCount(id) {
  let count = state.notes.filter((note) => note.folderId === id).length;
  folderChildren(id).forEach((child) => {
    count += folderNoteCount(child.id);
  });
  return count;
}

function treeNoteRow(note) {
  const active = notesUi.activeNoteId === note.id;
  return `<li class="nt-tree-row nt-tree-note${active ? ' active' : ''}" draggable="true" data-tree-drag="note" data-tree-id="${esc(note.id)}">
    <button class="nt-tree-label${active ? ' active' : ''}" type="button" draggable="true" data-note-open="${esc(note.id)}" title="${esc(noteTitle(note))}">
      <span class="nt-open-note">${note.locked ? '▣' : '•'}</span><span class="nt-tree-name">${note.pinned ? '★ ' : ''}${esc(noteTitle(note))}</span>
    </button>
    <span class="nt-tree-acts"><button class="nt-icon-btn${note.pinned ? ' on' : ''}" type="button" data-note-pin="${esc(note.id)}" title="${note.pinned ? 'Unpin' : 'Pin'}" aria-label="Pin note">${note.pinned ? '★' : '☆'}</button><button class="nt-icon-btn danger" type="button" data-note-del="${esc(note.id)}" title="${note.locked ? 'Unlock the note before you delete it' : 'Delete note'}" aria-label="Delete note" ${note.locked ? 'disabled' : ''}>×</button></span>
  </li>`;
}

function treeLevel(parentId) {
  let html = '';
  sortedNotes(state.notes.filter((note) => (note.folderId || null) === (parentId || null))).forEach((note) => {
    html += treeNoteRow(note);
  });
  folderChildren(parentId).forEach((folder) => {
    const collapsed = notesUi.collapsed.has(folder.id);
    const selected = notesUi.activeFolderId === folder.id;
    const pageOpen = notesUi.activeFolderPageId === folder.id;
    const count = folderNoteCount(folder.id);
    const dot = folder.color ? `<span class="nt-tree-dot" style="background:${esc(folder.color)}" aria-hidden="true"></span>` : '';
    html += `<li class="nt-tree-folder" data-tree-folder-li="${esc(folder.id)}">
      <div class="nt-tree-row${selected ? ' selected' : ''}${pageOpen ? ' page-open' : ''}${folder.color ? ' has-color' : ''}" draggable="true" data-tree-drag="folder" data-tree-id="${esc(folder.id)}" data-tree-folder="${esc(folder.id)}" data-tree-drop="${esc(folder.id)}"${folder.color ? ` style="--nt-folder-color:${esc(folder.color)}"` : ''}>
        <button class="nt-tree-label" type="button" draggable="true" data-folder-toggle="${esc(folder.id)}" title="${esc(folderPath(folder.id))}. Ctrl+click or Ctrl+Enter to open the folder page.">
          <span class="nt-tree-arrow${collapsed ? '' : ' open'}">▸</span>${dot}<span class="nt-tree-name">${esc(folder.name)}</span><span class="nt-tree-count">${count}</span>
        </button>
        <span class="nt-tree-acts">
          <button class="nt-icon-btn" type="button" data-folder-act="newNote" data-folder="${esc(folder.id)}" title="New note in this folder" aria-label="New note in this folder">+</button>
          <button class="nt-icon-btn" type="button" data-folder-act="newFolder" data-folder="${esc(folder.id)}" title="New subfolder" aria-label="New subfolder">⊞</button>
          <button class="nt-icon-btn" type="button" data-folder-act="newParent" data-folder="${esc(folder.id)}" title="New parent folder: put this folder inside a new folder" aria-label="New parent folder">⤒</button>
          <button class="nt-icon-btn nt-color-btn" type="button" data-folder-act="color" data-folder="${esc(folder.id)}" title="Folder colour" aria-label="Folder colour">◐</button>
          <button class="nt-icon-btn" type="button" data-folder-act="export" data-folder="${esc(folder.id)}" title="Export this folder and its subfolders" aria-label="Export folder">⇩</button>
          <button class="nt-icon-btn" type="button" data-folder-act="rename" data-folder="${esc(folder.id)}" title="Rename folder" aria-label="Rename folder">✎</button>
          <button class="nt-icon-btn danger" type="button" data-folder-act="delete" data-folder="${esc(folder.id)}" title="Delete folder" aria-label="Delete folder">×</button>
        </span>
      </div>
      ${collapsed ? '' : `<ul>${treeLevel(folder.id)}</ul>`}
    </li>`;
  });
  return html;
}

/* Where a dragged note or folder can land: a folder row or the top-level zone. */
function treeDropTarget(el, drag, wrap) {
  if (!el) return null;
  if (el === wrap) return wrap.querySelector('[data-tree-root]');
  if (typeof el.closest !== 'function') return null;
  const rootZone = el.closest('[data-tree-root]');
  if (rootZone && wrap.contains(rootZone)) return rootZone;
  const folderRow = el.closest('.nt-tree-folder > .nt-tree-row');
  if (!folderRow || !wrap.contains(folderRow)) return null;
  const folderId = folderRow.dataset.treeFolder || '';
  if (!folderId || folderId === drag.id) return null;
  if (drag.kind === 'folder' && folderContains(drag.id, folderId)) return null;
  return folderRow;
}

function clearTreeDropMarks(wrap) {
  if (!wrap) return;
  wrap.querySelectorAll('.nt-tree-drop').forEach((el) => el.classList.remove('nt-tree-drop'));
  wrap.querySelectorAll('.nt-tree-drop-bad').forEach((el) => el.classList.remove('nt-tree-drop-bad'));
}

function setDropHint(wrap, text, bad) {
  const scope = wrap && wrap.closest ? wrap.closest('.nt-sidebar') : null;
  const hint = (scope || document).querySelector('[data-role="dropHint"]');
  if (!hint) return;
  hint.textContent = text || '';
  hint.hidden = !text;
  hint.classList.toggle('bad', Boolean(bad));
}

function clearAutoExpand() {
  if (notesUi.autoExpand && notesUi.autoExpand.timer) clearTimeout(notesUi.autoExpand.timer);
  notesUi.autoExpand = null;
}

function clearTreeDrag(wrap) {
  notesUi.treeDrag = null;
  clearAutoExpand();
  setDropHint(wrap, '', false);
  if (!wrap) return;
  wrap.classList.remove('nt-tree-drag-on');
  clearTreeDropMarks(wrap);
  wrap.querySelectorAll('.nt-tree-dragging').forEach((el) => el.classList.remove('nt-tree-dragging'));
}

/* Folder row that cannot take this drag (itself or its own subfolder). */
function treeBadDrop(el, drag, wrap) {
  if (!el || !drag || typeof el.closest !== 'function') return null;
  const folderRow = el.closest('.nt-tree-folder > .nt-tree-row');
  if (!folderRow || !wrap.contains(folderRow)) return null;
  const folderId = folderRow.dataset.treeFolder || '';
  if (!folderId || !draggingFolderOrNote(drag)) return null;
  if (drag.kind === 'folder' && (folderId === drag.id || folderContains(drag.id, folderId))) return folderRow;
  return null;
}

function draggingFolderOrNote(drag) {
  return drag && (drag.kind === 'folder' || drag.kind === 'note');
}

/* A note dropped on another note goes to that note's folder. */
function treeNoteDropInfo(el, drag, wrap) {
  if (!el || !drag || drag.kind !== 'note' || typeof el.closest !== 'function') return null;
  const noteRow = el.closest('.nt-tree-note[data-tree-id]');
  if (!noteRow || !wrap.contains(noteRow)) return null;
  const targetId = noteRow.dataset.treeId || '';
  if (!targetId || targetId === drag.id) return null;
  const targetNote = getNote(targetId);
  if (!targetNote) return null;
  const folderId = targetNote.folderId && folderById(targetNote.folderId) ? targetNote.folderId : null;
  return { row: noteRow, folderId, title: noteTitle(targetNote) };
}

/* Open a collapsed folder in place while a drag is over it. No full tree redraw. */
function expandFolderInPlace(wrap, folderId) {
  if (!wrap || !folderId || !notesUi.collapsed.has(folderId)) return;
  let li = null;
  wrap.querySelectorAll('[data-tree-folder-li]').forEach((item) => {
    if (item.dataset.treeFolderLi === folderId) li = item;
  });
  if (!li) return;
  const row = li.querySelector(':scope > .nt-tree-row');
  if (!row || li.querySelector(':scope > ul')) return;
  notesUi.collapsed.delete(folderId);
  const arrow = row.querySelector('.nt-tree-arrow');
  if (arrow) arrow.classList.add('open');
  const ul = document.createElement('ul');
  ul.innerHTML = treeLevel(folderId);
  li.append(ul);
  animateChevron(arrow, 0, 90);
}

function scheduleAutoExpand(wrap, folderId) {
  if (!folderId || !notesUi.collapsed.has(folderId)) return;
  if (notesUi.autoExpand && notesUi.autoExpand.folderId === folderId) return;
  clearAutoExpand();
  notesUi.autoExpand = {
    folderId,
    timer: setTimeout(() => {
      notesUi.autoExpand = null;
      if (!notesUi.treeDrag) return;
      expandFolderInPlace(wrap, folderId);
    }, 500),
  };
}

function bindTreeEvents(wrap) {
  wrap.ondragstart = (event) => {
    if (wrap.dataset.treeSearch === '1') {
      event.preventDefault();
      return;
    }
    const row = event.target && typeof event.target.closest === 'function' ? event.target.closest('[data-tree-drag]') : null;
    if (!row || !wrap.contains(row)) return;
    const kind = row.dataset.treeDrag === 'folder' ? 'folder' : 'note';
    const id = row.dataset.treeId || '';
    if (!id) return;
    const copy = kind === 'note' && Boolean(event.ctrlKey || event.metaKey);
    notesUi.treeDrag = { kind, id, copy };
    try {
      event.dataTransfer.effectAllowed = 'copyMove';
      event.dataTransfer.setData('text/plain', `overlay-tree:${kind}:${id}${copy ? ':copy' : ''}`);
    } catch (err) {
      /* data transfer is optional */
    }
    row.classList.add('nt-tree-dragging');
    wrap.classList.add('nt-tree-drag-on');
    setDropHint(wrap, copy ? 'Ctrl+drag copies this note. Drop it on a folder, a note, or the bottom zone.' : 'Drop on a folder to move here, on a note to share its folder, or on the bottom zone for the top level. Hold Ctrl to copy a note.', false);
  };
  wrap.ondragend = () => clearTreeDrag(wrap);
  wrap.ondragover = (event) => {
    const drag = notesUi.treeDrag;
    if (!drag) return;
    const bad = treeBadDrop(event.target, drag, wrap);
    if (bad) {
      clearTreeDropMarks(wrap);
      clearAutoExpand();
      bad.classList.add('nt-tree-drop-bad');
      setDropHint(wrap, 'A folder cannot go inside itself or one of its own subfolders.', true);
      return;
    }
    const noteInfo = treeNoteDropInfo(event.target, drag, wrap);
    if (noteInfo) {
      event.preventDefault();
      try {
        event.dataTransfer.dropEffect = drag.copy ? 'copy' : 'move';
      } catch (err) {
        /* optional */
      }
      clearTreeDropMarks(wrap);
      clearAutoExpand();
      noteInfo.row.classList.add('nt-tree-drop');
      const where = noteInfo.folderId ? `the folder "${folderPath(noteInfo.folderId)}"` : 'the top level';
      setDropHint(wrap, drag.copy ? `Drop to copy this note into ${where} (with "${noteInfo.title}").` : `Drop to move this note into ${where} (with "${noteInfo.title}").`, false);
      return;
    }
    const target = treeDropTarget(event.target, drag, wrap);
    clearTreeDropMarks(wrap);
    if (!target) {
      clearAutoExpand();
      setDropHint(wrap, '', false);
      return;
    }
    event.preventDefault();
    try {
      event.dataTransfer.dropEffect = drag.copy ? 'copy' : 'move';
    } catch (err) {
      /* optional */
    }
    target.classList.add('nt-tree-drop');
    const destId = target.dataset.treeDrop === 'root' ? null : target.dataset.treeDrop || null;
    if (destId && folderById(destId)) scheduleAutoExpand(wrap, destId);
    else clearAutoExpand();
    const destName = destId && folderById(destId) ? `"${folderPath(destId)}"` : 'the top level (unfiled)';
    setDropHint(wrap, `${drag.copy ? 'Drop to copy this note into' : drag.kind === 'folder' ? 'Drop to move this folder into' : 'Drop to move this note into'} ${destName}.`, false);
  };
  wrap.ondragleave = (event) => {
    if (!event.relatedTarget || !wrap.contains(event.relatedTarget)) {
      clearTreeDropMarks(wrap);
      clearAutoExpand();
      setDropHint(wrap, '', false);
    }
  };
  wrap.ondrop = (event) => {
    const drag = notesUi.treeDrag;
    if (!drag) return;
    event.preventDefault();
    const bad = treeBadDrop(event.target, drag, wrap);
    const noteInfo = bad ? null : treeNoteDropInfo(event.target, drag, wrap);
    const target = bad || noteInfo ? null : treeDropTarget(event.target, drag, wrap);
    clearTreeDrag(wrap);
    if (bad) {
      setNotesStatus('A folder cannot go inside itself or one of its own subfolders.', 'bad', { transient: true });
      return;
    }
    if (noteInfo) {
      if (drag.kind !== 'note') return;
      if (drag.copy) {
        const source = getNote(drag.id);
        if (source) duplicateNote(source, { folderId: noteInfo.folderId, open: false });
        else setNotesStatus('That note is no longer there.', 'bad');
      } else moveNoteToFolder(drag.id, noteInfo.folderId);
      return;
    }
    if (!target) return;
    const dest = target.dataset.treeDrop === 'root' ? null : target.dataset.treeDrop || null;
    if (drag.kind === 'note' && drag.copy) {
      const source = getNote(drag.id);
      if (source) duplicateNote(source, { folderId: dest, open: false });
      else setNotesStatus('That note is no longer there.', 'bad');
      return;
    }
    if (drag.kind === 'note') moveNoteToFolder(drag.id, dest);
    else moveFolderTo(drag.id, dest);
  };
  wrap.onkeydown = (event) => {
    const label = event.target && event.target.closest ? event.target.closest('.nt-tree-label') : null;
    if (label && wrap.contains(label) && !event.ctrlKey && !event.metaKey && !event.altKey && ['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      const labels = Array.from(wrap.querySelectorAll('.nt-tree-label'));
      const at = labels.indexOf(label);
      if (at >= 0) {
        let next = at;
        if (event.key === 'ArrowDown') next = Math.min(labels.length - 1, at + 1);
        else if (event.key === 'ArrowUp') next = Math.max(0, at - 1);
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = labels.length - 1;
        event.preventDefault();
        event.stopPropagation();
        try {
          labels[next].focus();
        } catch (err) {
          /* focus is optional */
        }
        return;
      }
    }
    if (event.key !== 'Enter' || !(event.ctrlKey || event.metaKey)) return;
    const fold = event.target.closest('[data-folder-toggle]');
    if (!fold || !wrap.contains(fold)) return;
    event.preventDefault();
    event.stopPropagation();
    openFolderPage(fold.dataset.folderToggle, { pushBack: true });
  };
  wrap.onclick = (event) => {
    const del = event.target.closest('[data-note-del]');
    if (del) {
      event.stopPropagation();
      deleteNote(del.dataset.noteDel);
      return;
    }
    const pin = event.target.closest('[data-note-pin]');
    if (pin) {
      event.stopPropagation();
      const note = getNote(pin.dataset.notePin);
      if (note) toggleNotePin(note);
      return;
    }
    const open = event.target.closest('[data-note-open]');
    if (open) {
      beginNoteEdit(open.dataset.noteOpen);
      return;
    }
    const fact = event.target.closest('[data-folder-act]');
    if (fact) {
      event.stopPropagation();
      const id = fact.dataset.folder;
      const act = fact.dataset.folderAct;
      if (act === 'newNote') createNote(id);
      else if (act === 'newFolder') newFolder(id);
      else if (act === 'newParent') newParentFolder(id);
      else if (act === 'rename') renameFolder(id);
      else if (act === 'delete') deleteFolder(id);
      else if (act === 'export') openExportModal({ type: 'folder', id });
      else if (act === 'color') openFolderColorModal(id);
      return;
    }
    const folderRow = event.target.closest('.nt-tree-folder > .nt-tree-row');
    if (folderRow && wrap.contains(folderRow) && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      openFolderPage(folderRow.dataset.treeFolder, { pushBack: true });
      return;
    }
    const fold = event.target.closest('[data-folder-toggle]');
    if (fold) {
      const id = fold.dataset.folderToggle;
      const wasCollapsed = notesUi.collapsed.has(id);
      notesUi.activeFolderId = id;
      if (wasCollapsed) notesUi.collapsed.delete(id);
      else notesUi.collapsed.add(id);
      renderNotes();
      animateChevron(findTreeArrow($('notesTreeWrap'), id), wasCollapsed ? 0 : 90, wasCollapsed ? 90 : 0);
    }
  };
}

function syncMoveUndoBtn() {
  const btn = document.querySelector('[data-side="undoMove"]');
  if (!btn) return;
  const move = notesUi.lastMove;
  btn.hidden = !move;
  btn.disabled = !move;
  btn.title = move ? `Put "${move.label}" back where it was` : 'Undo the last drag move';
}

function renderRecentNotes() {
  const box = $('notesRecent');
  if (!box) return;
  const q = noteFilter.trim();
  if (q || !state.notes.length) {
    box.hidden = true;
    box.innerHTML = '';
    return;
  }
  const recent = state.notes
    .slice()
    .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')))
    .slice(0, 5);
  box.hidden = false;
  box.innerHTML = `<div class="nt-recent-title">Recent</div>${recent
    .map(
      (note) => `<button class="nt-recent-item${notesUi.activeNoteId === note.id ? ' active' : ''}" type="button" data-recent-note="${esc(note.id)}" title="Open ${esc(noteTitle(note))}">
        <span class="nt-open-note">${note.locked ? '▣' : '•'}</span><span class="nt-recent-name">${esc(noteTitle(note))}</span><span class="nt-recent-date">${esc(noteDate(note.updatedAt))}</span>
      </button>`
    )
    .join('')}`;
  box.querySelectorAll('[data-recent-note]').forEach((btn) => {
    btn.addEventListener('click', () => beginNoteEdit(btn.dataset.recentNote));
  });
}

function renderSidebarTree() {
  const wrap = $('notesTreeWrap');
  if (!wrap) return;
  clearTreeDrag(wrap);
  renderRecentNotes();
  const hint = wrap.parentElement && wrap.parentElement.querySelector('[data-role="sideCount"]');
  const q = noteFilter.trim().toLowerCase();
  if (q) {
    wrap.dataset.treeSearch = '1';
    const found = sortedNotes(state.notes.filter((note) => matchesNoteSearch(note, q)));
    wrap.innerHTML = found.length ? `<ul class="nt-tree">${found.map((note) => treeNoteRow(note)).join('')}</ul>` : '<p class="empty">No notes match your search.</p>';
    if (hint) hint.textContent = `Matching: ${found.length} of ${state.notes.length}`;
    bindTreeEvents(wrap);
    syncMoveUndoBtn();
    if (typeof renderNoteTopChips === 'function') renderNoteTopChips();
    return;
  }
  wrap.dataset.treeSearch = '';
  const body = treeLevel(null);
  wrap.innerHTML = body
    ? `<ul class="nt-tree">${body}</ul><div class="nt-tree-rootzone" data-tree-root data-tree-drop="root">Drop here to move to the top level (unfiled)</div>`
    : '<p class="empty">No notes yet. Press + Note.</p>';
  if (hint) hint.textContent = `${state.notes.length} ${state.notes.length === 1 ? 'note' : 'notes'} · ${state.noteFolders.length} ${state.noteFolders.length === 1 ? 'folder' : 'folders'}`;
  bindTreeEvents(wrap);
  syncMoveUndoBtn();
  if (typeof renderNoteTopChips === 'function') renderNoteTopChips();
}

function renderBigMain() {
  const main = $('notesBigMain');
  if (!main) return;
  if (notesUi.webView) {
    renderNotesWeb(main);
    return;
  }
  if (notesWebCleanup) {
    try {
      notesWebCleanup();
    } catch (err) {
      /* old view is gone */
    }
    notesWebCleanup = null;
  }
  const pageFolder = notesUi.activeFolderPageId ? folderById(notesUi.activeFolderPageId) : null;
  if (pageFolder) {
    renderFolderPage(main, pageFolder);
    return;
  }
  const note = notesUi.activeNoteId ? getNote(notesUi.activeNoteId) : null;
  if (note) {
    buildNoteEditor(main, note, { big: true });
    return;
  }
  main.innerHTML = `<div class="nt-empty"><b>Big Notes view</b>Pick a note on the left, or make a new one. Folders keep every subject in its own place.
    <div class="nt-row-actions" style="justify-content:center;margin-top:10px">
      <button class="btn primary" type="button" data-empty="new">+ New note</button>
      <button class="btn" type="button" data-empty="web">Web view</button>
    </div></div>`;
  main.querySelector('[data-empty="new"]').addEventListener('click', () => {
    createNote(notesUi.activeFolderId && folderById(notesUi.activeFolderId) ? notesUi.activeFolderId : null);
  });
  main.querySelector('[data-empty="web"]').addEventListener('click', () => {
    notesUi.webView = true;
    renderNotes();
  });
}

function applySidebarLayout(host) {
  if (!host) return;
  const ns = settings.notes || {};
  host.classList.toggle('notes-big-side-hidden', ns.sidebarHidden === true);
  const w = Math.round(Number(ns.sidebarWidth) || 0);
  if (w >= 200 && w <= 560) host.style.setProperty('--nt-side-w', `${w}px`);
  else host.style.removeProperty('--nt-side-w');
  const denseBtn = host.querySelector('[data-side="density"]');
  if (denseBtn) {
    const compact = ns.cardDensity === 'compact';
    denseBtn.textContent = compact ? 'Compact ✓' : 'Compact';
    denseBtn.classList.toggle('on', compact);
    denseBtn.setAttribute('aria-pressed', String(compact));
  }
  syncMoveUndoBtn();
}

function setSidebarHidden(hidden) {
  settings.notes.sidebarHidden = Boolean(hidden);
  save();
  const host = $('notesBig');
  applySidebarLayout(host);
  if (!settings.notes.sidebarHidden) {
    renderSidebarTree();
    const search = host && host.querySelector('#noteSideSearch');
    if (search) search.focus();
  } else {
    const main = $('notesBigMain');
    if (main) main.focus && main.focus();
  }
}

function bindSidebarResizer(host) {
  const resizer = host.querySelector('[data-side="resizer"]');
  const aside = host.querySelector('.nt-sidebar');
  if (!resizer || !aside) return;
  const applyWidth = (px, persist) => {
    const next = clamp(Math.round(px), 200, 560);
    settings.notes.sidebarWidth = next;
    host.style.setProperty('--nt-side-w', `${next}px`);
    if (persist) save();
    return next;
  };
  resizer.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    const startX = event.clientX;
    const startW = aside.getBoundingClientRect().width;
    let moved = false;
    document.body.classList.add('nt-resizing-side');
    try {
      resizer.setPointerCapture(event.pointerId);
    } catch (err) {
      /* optional */
    }
    const move = (ev) => {
      const dx = ev.clientX - startX;
      if (!moved && Math.abs(dx) < 2) return;
      moved = true;
      applyWidth(startW + dx, false);
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      document.body.classList.remove('nt-resizing-side');
      if (moved) save();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  });
  resizer.addEventListener('dblclick', () => {
    settings.notes.sidebarWidth = 0;
    save();
    applySidebarLayout(host);
    setNotesStatus('Sidebar width reset.', 'good', { transient: true });
  });
  resizer.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const base = aside.getBoundingClientRect().width;
    const next = applyWidth(base + (event.key === 'ArrowRight' ? 16 : -16), true);
    setNotesStatus(`Sidebar width: ${next} px.`, 'good', { transient: true });
  });
}

function renderBigNotes() {
  const host = $('notesBig');
  if (!host) return;
  if (!notesUi.big) {
    host.hidden = true;
    host.innerHTML = '';
    host.classList.remove('notes-big-side-hidden');
    host.style.removeProperty('--nt-side-w');
    if (notesWebCleanup) {
      try {
        notesWebCleanup();
      } catch (err) {
        /* old view is gone */
      }
      notesWebCleanup = null;
    }
    return;
  }
  host.hidden = false;
  if (!host.querySelector('.nt-sidebar')) {
    host.innerHTML = `
      <button class="btn nt-side-show" type="button" data-side="showSidebar" title="Show sidebar">☰ Sidebar</button>
      <aside class="nt-sidebar">
        <div class="nt-side-head"><span class="nt-side-title">Notes</span><span class="nt-side-head-btns"><button class="btn slim nt-full-btn" type="button" data-side="fullscreen" title="Fullscreen (F11)" aria-label="Fullscreen" aria-pressed="false"><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></svg></button><button class="btn slim" type="button" data-side="close">Back to card</button></span></div>
        <div class="nt-side-btns">
          <button class="btn primary" type="button" data-side="newNote">+ Note</button>
          <button class="btn" type="button" data-side="newFolder">+ Folder</button>
          <button class="btn" type="button" data-side="web">Web view</button>
          <button class="btn" type="button" data-side="daily" title="Open or create today's daily note">Daily note</button>
          <button class="btn" type="button" data-side="import" title="Import Markdown text as a new note">Import…</button>
          <button class="btn" type="button" data-side="links" title="Check wiki links and orphan notes">Check links</button>
          <button class="btn" type="button" data-side="settings" title="Notes settings" aria-label="Notes settings">⚙</button>
          <button class="btn" type="button" data-side="density" title="Compact cards in the card list">Compact</button>
          <button class="btn" type="button" data-side="collapseAll" title="Collapse all folders" aria-label="Collapse all folders">⊟</button>
          <button class="btn" type="button" data-side="expandAll" title="Expand all folders" aria-label="Expand all folders">⊞</button>
          <button class="btn" type="button" data-side="hideSidebar" title="Hide sidebar" aria-label="Hide sidebar">◧</button>
        </div>
        <input class="nt-mini-input nt-search" id="noteSideSearch" type="search" maxlength="60" placeholder="Search notes, folder:, tag:, is:pinned… (Ctrl+F)" title="Search title and text. Use tag:boss for hashtags, folder:guides for a folder and its subfolders, is:pinned or is:locked for flags." aria-label="Search notes" />
        <div id="noteSideChips" class="oi-notes-chiprow oi-notes-sidechips" aria-label="Smart folders and tags" hidden></div>
        <div class="nt-drop-hint" data-role="dropHint" hidden></div>
        <div class="nt-recent" id="notesRecent"></div>
        <div class="nt-tree-wrap" id="notesTreeWrap"></div>
        <div class="nt-side-foot"><span class="nt-status" data-role="sideStatus">${esc(notesUi.status)}</span><span class="nt-status" data-role="sideCount"></span><button class="btn slim" type="button" data-side="undoMove" title="Undo the last drag move" hidden>Undo move</button></div>
      </aside>
      <div class="nt-side-resizer" data-side="resizer" role="separator" aria-orientation="vertical" aria-label="Resize sidebar" tabindex="0" title="Drag to resize the sidebar. Double-click to reset."></div>
      <div class="nt-side-main" id="notesBigMain" tabindex="-1"></div>`;
    const search = host.querySelector('#noteSideSearch');
    search.value = noteFilter;
    search.addEventListener('input', () => {
      noteFilter = search.value.slice(0, 60);
      renderSidebarTree();
    });
    search.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && noteFilter) {
        event.preventDefault();
        noteFilter = '';
        search.value = '';
        renderSidebarTree();
      }
    });
    host.querySelector('[data-side="close"]').addEventListener('click', () => closeNotesBig());
    host.querySelector('[data-side="fullscreen"]').addEventListener('click', () => toggleFullscreen());
    setFullscreenUi(document.body.classList.contains('nt-fullscreen'));
    host.querySelector('[data-side="newNote"]').addEventListener('click', () => {
      createNote(notesUi.activeFolderId && folderById(notesUi.activeFolderId) ? notesUi.activeFolderId : null);
    });
    host.querySelector('[data-side="newFolder"]').addEventListener('click', () => {
      newFolder(notesUi.activeFolderId && folderById(notesUi.activeFolderId) ? notesUi.activeFolderId : null);
    });
    host.querySelector('[data-side="web"]').addEventListener('click', () => {
      notesUi.webView = true;
      notesUi.lineEdit = null;
      renderNotes();
    });
    host.querySelector('[data-side="settings"]').addEventListener('click', () => openNotesSettings());
    host.querySelector('[data-side="daily"]').addEventListener('click', () => openDailyNote());
    host.querySelector('[data-side="import"]').addEventListener('click', () => openImportMarkdownModal());
    host.querySelector('[data-side="links"]').addEventListener('click', () => openLinkCheckerModal());
    host.querySelector('[data-side="density"]').addEventListener('click', () => {
      settings.notes.cardDensity = settings.notes.cardDensity === 'compact' ? 'comfortable' : 'compact';
      save();
      renderNotes();
    });
    host.querySelector('[data-side="collapseAll"]').addEventListener('click', () => {
      notesUi.collapsed = new Set(state.noteFolders.map((folder) => folder.id));
      renderNotes();
      setNotesStatus('All folders collapsed.', '', { transient: true });
    });
    host.querySelector('[data-side="expandAll"]').addEventListener('click', () => {
      notesUi.collapsed.clear();
      renderNotes();
      setNotesStatus('All folders expanded.', '', { transient: true });
    });
    host.querySelector('[data-side="hideSidebar"]').addEventListener('click', () => setSidebarHidden(true));
    host.querySelector('[data-side="showSidebar"]').addEventListener('click', () => setSidebarHidden(false));
    host.querySelector('[data-side="undoMove"]').addEventListener('click', () => undoLastMove());
    bindSidebarResizer(host);
  } else {
    const search = host.querySelector('#noteSideSearch');
    if (search && document.activeElement !== search) search.value = noteFilter;
  }
  applySidebarLayout(host);
  renderSidebarTree();
  renderBigMain();
}

/* ---------- Folder page (disambiguation) ---------- */

function folderPageNoteHtml(note, opts) {
  const path = folderPathOfNote(note);
  const actions = !(opts && opts.actions === false);
  return `<div class="nt-fp-note-row">
    <button class="nt-fp-note" type="button" data-fp-note="${esc(note.id)}" title="Open note">
      <span class="nt-fp-note-title">${note.pinned ? '★ ' : ''}${note.locked ? '▣ ' : ''}${esc(noteTitle(note))}</span>
      <span class="nt-fp-note-snip">${esc(noteSnippet(note))}</span>
      <span class="nt-fp-note-meta">${path ? `${esc(path)} · ` : ''}${esc(noteDate(note.updatedAt))}${note.locked ? ' · Saved' : ''}</span>
    </button>${
      actions
        ? `
    <span class="nt-fp-note-acts">
      <button class="nt-icon-btn" type="button" data-fp-dup="${esc(note.id)}" title="Duplicate note" aria-label="Duplicate note">⧉</button>
      <button class="nt-icon-btn danger" type="button" data-fp-del="${esc(note.id)}" title="${note.locked ? 'Unlock the note before you delete it' : 'Delete note'}" aria-label="Delete note" ${note.locked ? 'disabled' : ''}>×</button>
    </span>`
        : ''
    }
  </div>`;
}

function folderPageNotesHtml(notes, opts) {
  return `<div class="nt-fp-list">${notes.map((note) => folderPageNoteHtml(note, opts)).join('')}</div>`;
}

function folderCrumbsHtml(folder) {
  const pathIds = folderPathIds(folder.id);
  return pathIds
    .map((id, index) => {
      const item = folderById(id);
      if (!item) return '';
      if (index === pathIds.length - 1) return `<span class="nt-fp-crumb current" aria-current="page">${esc(item.name)}</span>`;
      return `<button class="nt-fp-crumb" type="button" data-fp-folder="${esc(item.id)}" title="Open the folder page for ${esc(item.name)}">${esc(item.name)}</button><span class="nt-fp-crumb-sep" aria-hidden="true">/</span>`;
    })
    .join('');
}

function folderPageSectionsHtml(folder, opts) {
  const options = opts && typeof opts === 'object' ? opts : {};
  const direct = sortedNotes(state.notes.filter((note) => note.folderId === folder.id));
  const children = folderChildren(folder.id);
  const sections = [];
  if (direct.length) {
    sections.push(`<section class="nt-fp-section" data-fp-section="direct">
      <div class="nt-fp-section-head"><span class="nt-fp-section-title">In this folder</span><span class="nt-fp-count">${direct.length}</span></div>
      ${folderPageNotesHtml(direct, options)}
    </section>`);
  }
  children.forEach((child) => {
    const childNotes = sortedNotes(state.notes.filter((note) => note.folderId && folderContains(child.id, note.folderId)));
    sections.push(`<section class="nt-fp-section" data-fp-section="${esc(child.id)}">
      <div class="nt-fp-section-head">
        <button class="nt-fp-child-btn" type="button" data-fp-folder="${esc(child.id)}" title="Open the folder page for ${esc(child.name)}">
          <span class="nt-fp-child-name">${esc(child.name)}</span><span class="nt-fp-count">${childNotes.length}</span><span class="nt-fp-child-go">Folder page →</span>
        </button>
      </div>
      ${childNotes.length ? folderPageNotesHtml(childNotes, options) : '<p class="nt-fp-empty">No notes in this subfolder yet.</p>'}
    </section>`);
  });
  if (!direct.length && !children.length) {
    sections.push(`<p class="nt-fp-empty">${esc(options.emptyText || 'No notes in this folder yet. Press + New note here to make one.')}</p>`);
  }
  return sections.join('');
}

function bindFolderPageEvents(main, folder) {
  const back = main.querySelector('[data-role="navBack"]');
  if (back) back.addEventListener('click', () => noteNavBack());
  const listBtn = main.querySelector('[data-fp-list]');
  if (listBtn) listBtn.addEventListener('click', () => closeCardNotePage());
  const bigBtn = main.querySelector('[data-fp-big]');
  if (bigBtn) bigBtn.addEventListener('click', () => openFolderPageBig(folder));
  const newBtn = main.querySelector('[data-fp-new]');
  if (newBtn) newBtn.addEventListener('click', () => createNote(folder.id));
  const exportBtn = main.querySelector('[data-fp-export]');
  if (exportBtn) exportBtn.addEventListener('click', () => openExportModal({ type: 'folder', id: folder.id }));
  const colorBtn = main.querySelector('[data-fp-color]');
  if (colorBtn) colorBtn.addEventListener('click', () => openFolderColorModal(folder.id));
  main.querySelectorAll('[data-fp-folder]').forEach((btn) => {
    btn.addEventListener('click', () => openFolderPage(btn.dataset.fpFolder, { pushBack: true }));
  });
  main.querySelectorAll('[data-fp-note]').forEach((btn) => {
    btn.addEventListener('click', () => openInternalPageNote(btn.dataset.fpNote));
  });
  main.querySelectorAll('[data-fp-dup]').forEach((btn) => {
    btn.addEventListener('click', (event) => {
      event.stopPropagation();
      const note = getNote(btn.dataset.fpDup);
      if (note) duplicateNote(note, { open: false });
    });
  });
  main.querySelectorAll('[data-fp-del]').forEach((btn) => {
    btn.addEventListener('click', (event) => {
      event.stopPropagation();
      deleteNote(btn.dataset.fpDel);
    });
  });
  updateBackPills();
}

/* The folder page lists every note in this folder and its subfolders. */
function renderFolderPage(main, folder) {
  const direct = state.notes.filter((note) => note.folderId === folder.id);
  const children = folderChildren(folder.id);
  const total = direct.length + children.reduce((sum, child) => sum + folderNoteCount(child.id), 0);
  const folderDot = folder.color ? `<span class="nt-fp-dot" style="background:${esc(folder.color)}" aria-hidden="true"></span>` : '';
  main.innerHTML = `<div class="nt-folder-page" data-role="folderPage" data-folder-page-id="${esc(folder.id)}">
    <div class="nt-nav-back-row"><button class="btn slim nt-nav-back" type="button" data-role="navBack" data-ed="navBack" hidden></button></div>
    <div class="nt-fp-crumbs">${folderCrumbsHtml(folder)}</div>
    <div class="nt-fp-head">
      <div class="nt-fp-badge">Folder page · Disambiguation</div>
      <h2 class="nt-fp-title">${folderDot}${esc(folder.name)}</h2>
      <p class="nt-fp-sub">${total} ${total === 1 ? 'note' : 'notes'} ${children.length ? 'in this folder and its subfolders' : 'in this folder'}. Link to this page from a note with Insert link → Folder page, or type [[folder:${esc(folder.name)}|words]].</p>
      <div class="nt-fp-actions"><button class="btn primary" type="button" data-fp-new>+ New note here</button><button class="btn" type="button" data-fp-export title="Export this folder and its subfolders as Markdown or ZIP">Export folder…</button><button class="btn" type="button" data-fp-color title="Pick a colour for this folder">Colour…</button></div>
    </div>
    ${folderPageSectionsHtml(folder)}
  </div>`;
  bindFolderPageEvents(main, folder);
}

/* Card folder page: the same list, shaped like a read-only note. */
function renderCardFolderPage(host, folder) {
  const direct = state.notes.filter((note) => note.folderId === folder.id);
  const children = folderChildren(folder.id);
  const total = direct.length + children.reduce((sum, child) => sum + folderNoteCount(child.id), 0);
  const folderDot = folder.color ? `<span class="nt-fp-dot" style="background:${esc(folder.color)}" aria-hidden="true"></span>` : '';
  const summary = `${total} ${total === 1 ? 'note' : 'notes'} ${children.length ? 'in this folder and its subfolders' : 'in this folder'}. Click a note to read it.`;
  host.innerHTML = `<div class="nt-editor nt-card-note nt-card-fp${noteCardReadOnly() ? ' locked' : ''}" data-role="cardFolderPage" data-folder-page-id="${esc(folder.id)}">
    <div class="nt-nav-back-row"><button class="btn slim nt-nav-back" type="button" data-role="navBack" data-ed="navBack" hidden></button></div>
    <div class="nt-ed-head">
      <button class="btn nt-back-btn" type="button" data-fp-list>‹ Notes</button>
      <div class="nt-title-static" data-role="titleStatic">${folderDot}${esc(folder.name)}</div>
      <div class="nt-ed-actions">
        <button class="btn primary" type="button" data-fp-big title="Open this folder page in Big view to add notes or change the folder">Big view</button>
      </div>
    </div>
    <div class="nt-ed-meta">
      <span class="nt-fp-crumbs nt-card-fp-crumbs">${folderCrumbsHtml(folder)}</span>
      <span>${total} ${total === 1 ? 'note' : 'notes'}</span>
      <span class="nt-fp-badge">Folder page · Disambiguation</span>
    </div>
    <div class="nt-work">
      <div class="nt-canvas">
        <p class="nt-fp-sub">${esc(summary)}</p>
        ${folderPageSectionsHtml(folder, { actions: false, emptyText: 'No notes in this folder yet. Open Big view to add notes.' })}
        <p class="nt-ed-foot">Folder page. Link to this page from a note with Insert link → Folder page, or type [[folder:${esc(folder.name)}|words]].</p>
        <p class="nt-status" data-role="edStatus">${esc(notesUi.status)}</p>
      </div>
    </div>
  </div>`;
  bindFolderPageEvents(host, folder);
}

async function openFolderPageBig(folder) {
  if (!folder) return;
  if (settings.bar && settings.bar.enabled && settings.bar.collapsed) {
    setNotesStatus('Leave bar mode to open the Big view.', '');
    return;
  }
  notesUi.activeNoteId = null;
  notesUi.activeFolderPageId = folder.id;
  notesUi.activeFolderId = folder.id;
  notesUi.lineEdit = null;
  notesUi.pendingHtml = null;
  await openNotesBig(true);
}

function openInternalPageNote(id) {
  openInternalTarget('note', id);
}

/* ---------- Editor ---------- */

function startLineEdit(note, blockId, line) {
  const block = findBlockById(note.blocks, blockId);
  if (!block || block.type !== 'text' || noteIsReadOnly(note)) return;
  const lines = String(block.text || '').replace(/\r\n?/g, '\n').split('\n');
  const at = clamp(Number(line) || 0, 0, lines.length - 1);
  notesUi.lineEdit = { noteId: note.id, blockId, line: at, selStart: lines[at].length, selEnd: lines[at].length };
  notesUi.pendingHtml = null;
  notesUi.focusLineEdit = true;
  renderNotes();
}

/* Scroll to a heading line from the Big view outline. */
function scrollToOutlineHeading(blockId, line) {
  if (!blockId || !Number.isFinite(line)) return false;
  const host = notesUi.big ? $('notesBigMain') : $('notesCardHost');
  if (!host) return false;
  const find = () => host.querySelector(`.nt-chunk[data-block-id="${blockId}"][data-line="${line}"], .nt-line-input[data-block-id="${blockId}"][data-line="${line}"]`);
  let target = find();
  if (!target) {
    const more = host.querySelector('.nt-more-btn');
    if (more) {
      more.click();
      target = find();
    }
  }
  if (!target) {
    const blockEl = host.querySelector(`.nt-block[data-block-id="${blockId}"]`);
    if (blockEl) target = blockEl;
  }
  if (!target) return false;
  const smooth = typeof motionEnabled === 'function' ? motionEnabled() : settings.ui.motion !== false;
  try {
    target.scrollIntoView({ block: 'center', inline: 'nearest', behavior: smooth ? 'smooth' : 'auto' });
  } catch (err) {
    /* scrolling is optional */
  }
  target.classList.remove('nt-outline-hit');
  void target.offsetWidth;
  target.classList.add('nt-outline-hit');
  clearTimeout(scrollToOutlineHeading.timer);
  scrollToOutlineHeading.timer = setTimeout(() => {
    if (target.isConnected) target.classList.remove('nt-outline-hit');
  }, 1500);
  return true;
}

function buildNoteEditor(host, note, opts) {
  const big = Boolean(opts && opts.big);
  const locked = Boolean(note.locked);
  const cardRead = !big && noteCardReadOnly();
  const readOnly = locked || cardRead;
  const root = document.createElement('div');
  root.className = `nt-editor${readOnly ? ' locked' : ''}${cardRead ? ' nt-card-read' : ''}`;
  root.dataset.noteId = note.id;
  root.dataset.role = 'noteEditor';
  const shownTitle = noteTitle(note);
  const titleHtml = readOnly
    ? `<div class="nt-title-static" data-role="titleStatic">${esc(shownTitle)}</div>`
    : `<input class="nt-title-input" type="text" maxlength="120" value="${esc(note.title || '')}" placeholder="${esc(shownTitle === 'Untitled note' ? 'Note title' : shownTitle)}" aria-label="Note title" data-role="titleInput" />`;
  const folderChips = readOnly
    ? `<span class="nt-ed-folder-static">Folder: ${esc(note.folderId && folderById(note.folderId) ? folderPath(note.folderId) : 'No folder')}</span>`
    : `<div class="nt-ed-folder" data-role="editorFolderChips"><span class="nt-ed-folder-label">Folder</span>${folderChipsHtml('editor', note.folderId || '')}</div>`;
  const outline = big && typeof NotesMd.outlineFromBlocks === 'function' ? NotesMd.outlineFromBlocks(note.blocks) : [];
  const outlineHtml = outline.length
    ? `<nav class="nt-outline" aria-label="Outline"><span class="nt-outline-title">Outline</span><ol class="nt-outline-list">${outline
        .map(
          (h, i) =>
            `<li class="nt-outline-li" style="--nt-ol:${Math.max(0, Math.min(5, h.level - 1))}"><button class="nt-outline-item" type="button" data-outline-index="${i}" data-outline-block="${esc(h.blockId)}" data-outline-line="${h.line}" title="Go to ${esc(h.text)}">${esc(h.text)}</button></li>`
        )
        .join('')}</ol></nav>`
    : '';
  const toolbarHtml = readOnly
    ? ''
    : `
    <div class="nt-toolbar" data-role="toolbar" role="toolbar" aria-label="Formatting">
      <button class="nt-tool" type="button" data-tool="bold" title="Bold (**text**)"><b>B</b></button>
      <button class="nt-tool" type="button" data-tool="italic" title="Italic (*text*)"><i>I</i></button>
      <button class="nt-tool" type="button" data-tool="strike" title="Strikethrough (~~text~~)"><s>S</s></button>
      <button class="nt-tool" type="button" data-tool="code" title="Inline code"><span>&lt;/&gt;</span></button>
      <span class="nt-tool-sep"></span>
      <button class="nt-swatch nt-swatch-yellow" type="button" data-tool="highlight" data-color="yellow" title="Highlight yellow" aria-label="Highlight yellow"></button>
      <button class="nt-swatch nt-swatch-green" type="button" data-tool="highlight" data-color="green" title="Highlight green" aria-label="Highlight green"></button>
      <button class="nt-swatch nt-swatch-blue" type="button" data-tool="highlight" data-color="blue" title="Highlight blue" aria-label="Highlight blue"></button>
      <button class="nt-swatch nt-swatch-pink" type="button" data-tool="highlight" data-color="pink" title="Highlight pink" aria-label="Highlight pink"></button>
      <button class="nt-swatch nt-swatch-orange" type="button" data-tool="highlight" data-color="orange" title="Highlight orange" aria-label="Highlight orange"></button>
      <span class="nt-tool-sep"></span>
      <button class="nt-tool" type="button" data-tool="h1" title="Heading 1 (# Title)">H1</button>
      <button class="nt-tool" type="button" data-tool="h2" title="Heading 2 (## Title)">H2</button>
      <button class="nt-tool" type="button" data-tool="h3" title="Heading 3 (### Title)">H3</button>
      <span class="nt-tool-sep"></span>
      <span class="nt-tool-note" data-role="textSize">Text size</span>
      <button class="nt-tool" type="button" data-tool="smaller" title="Smaller text in this text box">A−</button>
      <button class="nt-tool" type="button" data-tool="bigger" title="Bigger text in this text box">A+</button>
      <span class="nt-tool-sep"></span>
      <button class="nt-tool" type="button" data-tool="link" title="Insert a link">Link</button>
      <button class="nt-tool" type="button" data-tool="jump" title="Jump: turn words into a link that goes to a marker in this note">Jump</button>
      <button class="nt-tool" type="button" data-tool="table" title="Insert a table">Table</button>
      <button class="nt-tool" type="button" data-tool="tree" title="Insert a tree (nested list)">Tree</button>
      <button class="nt-tool" type="button" data-tool="toc" title="Insert a table of contents from this note's headings">Contents</button>
      <button class="nt-tool nt-cheat-btn" type="button" data-tool="help" title="Markdown cheat sheet" aria-label="Markdown cheat sheet">?</button>
      <span class="nt-tool-sep"></span>
      <button class="nt-tool" type="button" data-tool="undo" title="Undo (Ctrl+Z)">Undo</button>
      <button class="nt-tool" type="button" data-tool="redo" title="Redo (Ctrl+Shift+Z or Ctrl+Y)">Redo</button>
    </div>`;
  root.innerHTML = `
    <div class="nt-nav-back-row"><button class="btn slim nt-nav-back" type="button" data-role="navBack" data-ed="navBack" hidden></button></div>
    <div class="nt-ed-head">
      ${big ? '' : '<button class="btn nt-back-btn" type="button" data-ed="back">‹ Notes</button>'}
      ${titleHtml}
      <div class="nt-ed-actions">
        ${
          cardRead
            ? `<button class="nt-icon-btn${note.pinned ? ' on' : ''}" type="button" data-ed="pin" title="${note.pinned ? 'Unpin' : 'Pin to top'}" aria-label="Pin note">${note.pinned ? '★' : '☆'}</button>
        ${locked ? '<span class="nt-locked-badge" title="Saved and locked">▣ Saved</span>' : ''}
        <button class="btn primary" type="button" data-ed="editBig" title="Open this note in Big view to edit it">Edit in Big view</button>`
            : `<button class="btn nt-remind-btn" type="button" data-ed="remind" title="Add a reminder for tomorrow at 09:00">Remind</button>
        <button class="btn nt-export-btn" type="button" data-ed="export" title="Export this note as Markdown, plain text, or a ZIP bundle">Export…</button>
        <button class="btn nt-dup-btn" type="button" data-ed="duplicate" title="Make a copy of this note">⧉ Copy</button>
        <button class="nt-icon-btn${note.pinned ? ' on' : ''}" type="button" data-ed="pin" title="${note.pinned ? 'Unpin' : 'Pin to top'}" aria-label="Pin note">${note.pinned ? '★' : '☆'}</button>
        <button class="btn nt-del-btn" type="button" data-ed="delete" title="${locked ? 'Unlock this note before you delete it' : 'Delete this note. You can undo right after.'}" ${locked ? 'disabled' : ''}>Delete</button>
        ${
          locked
            ? '<span class="nt-locked-badge" title="Saved and locked">▣ Saved</span><button class="btn primary" type="button" data-ed="lock">Unlock</button>'
            : '<button class="btn primary" type="button" data-ed="lock" title="Save and lock: links open with one click and edits stop">Save &amp; lock</button>'
        }`
        }
      </div>
    </div>
    <div class="nt-ed-meta">
      ${folderChips}
      ${cardRead ? '' : '<span data-role="saveState">Autosaved</span>'}
      <span data-role="wordCount" title="Words in the title and body">${esc(wordCountLabel(note))}</span>
      <span data-role="readability" title="Flesch Reading Ease of the note text">${esc(typeof readabilityLabel === 'function' ? readabilityLabel(note) : '')}</span>
      <span data-role="imageSize" title="Total size of images in this note">Images: …</span>
      <span>Edited ${esc(noteDate(note.updatedAt))}</span>
      ${
        cardRead
          ? ''
          : `<span class="nt-ed-meta-acts">
        <button class="btn slim" type="button" data-ed="history" title="Earlier versions of this note">History</button>
        <button class="btn slim" type="button" data-ed="sendTasks" title="Create a checklist from the - [ ] task lines in this note">Send tasks</button>
        <button class="btn slim" type="button" data-ed="copyMd" title="Copy this whole note as Markdown">Copy MD</button>
        <button class="btn slim" type="button" data-ed="copyText" title="Copy this whole note as plain text, without Markdown marks">Copy text</button>
        <button class="btn slim" type="button" data-ed="copyLink" title="Copy a [[wiki link]] to this note">Copy link</button>
        <button class="btn slim" type="button" data-ed="aliases" title="Other names that [[wiki links]] can use for this note">Aliases</button>
        <button class="btn slim" type="button" data-ed="merge" title="${locked ? 'Unlock this note before merging it' : 'Add this note to the end of another note'}" ${locked ? 'disabled' : ''}>Merge…</button>
        <button class="btn slim" type="button" data-ed="split" title="${locked ? 'Unlock this note before splitting it' : 'Split this note at the cursor into a new note'}" ${locked ? 'disabled' : ''}>Split here</button>
      </span>`
      }
    </div>
    ${toolbarHtml}
    ${outlineHtml}
    <div class="nt-work">
      ${readOnly ? '' : '<aside class="nt-rail" data-role="rail" aria-label="Add blocks"></aside>'}
      <div class="nt-canvas">
        <div class="nt-blocks" data-role="blocks" data-cpath="[]"></div>
        ${
          cardRead
            ? `<p class="nt-ed-foot">${locked ? 'This note is saved and locked. Links open with one click.' : 'Read-only card view. Use Edit in Big view to change this note.'}</p>`
            : locked
            ? '<p class="nt-ed-foot">This note is saved and locked. Links open with one click. Press Unlock to edit.</p>'
            : ''
        }
        <p class="nt-status" data-role="edStatus">${esc(notesUi.status)}</p>
      </div>
    </div>`;
  const blocksHost = root.querySelector('[data-role="blocks"]');
  renderBlockList(note, blocksHost, [], 0, readOnly);
  if (!readOnly) fillChipRail(root, note);
  host.innerHTML = '';
  host.append(root);
  bindNoteEditor(root, note, big, readOnly);
  syncNoteToolbar(root, note);
  if (window.OverlayIdeasNotes && typeof window.OverlayIdeasNotes.updateImageSize === 'function') {
    window.OverlayIdeasNotes.updateImageSize(root, note);
  }
}

/* Open a note from the read-only card in the Big view editor. */
function editNoteInBigView(note) {
  if (!note) return;
  if (settings.bar && settings.bar.enabled && settings.bar.collapsed) {
    setNotesStatus('Leave bar mode, then press Edit in Big view to write in this note.', '');
    return;
  }
  notesUi.activeFolderPageId = null;
  notesUi.activeNoteId = note.id;
  notesUi.webView = false;
  notesUi.lineEdit = null;
  notesUi.pendingHtml = null;
  rememberBigNoteId(note.id);
  openNotesBig(true);
}

function bindNoteEditor(root, note, big, readOnly) {
  const navBack = root.querySelector('[data-role="navBack"]');
  if (navBack) navBack.addEventListener('click', () => noteNavBack());
  if (!big) {
    const back = root.querySelector('[data-ed="back"]');
    if (back) back.addEventListener('click', () => closeCardNotePage());
  }
  const editBigBtn = root.querySelector('[data-ed="editBig"]');
  if (editBigBtn) editBigBtn.addEventListener('click', () => editNoteInBigView(note));
  const titleInput = root.querySelector('[data-role="titleInput"]');
  if (titleInput) {
    titleInput.addEventListener('input', () => {
      const nextTitle = titleInput.value.slice(0, 120);
      if (nextTitle !== (note.title || '')) pushNoteUndo(note, 'title');
      note.title = nextTitle;
      noteTouch(note);
    });
    titleInput.addEventListener('blur', () => {
      if (notesUi.big) renderSidebarTree();
    });
    titleInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        /* Enter in the title moves into the first text block. */
        const first = Array.isArray(note.blocks) ? note.blocks.find((item) => item && item.type === 'text') : null;
        if (first && !readOnly) startLineEdit(note, first.id, 0);
        else titleInput.blur();
      }
    });
  }
  const remindBtn = root.querySelector('[data-ed="remind"]');
  if (remindBtn) {
    remindBtn.addEventListener('click', () => {
      if (remindBtn.disabled) return;
      remindBtn.disabled = true;
      noteRemind(note);
      setTimeout(() => {
        if (remindBtn.isConnected) remindBtn.disabled = false;
      }, 700);
    });
  }
  const tasksBtn = root.querySelector('[data-ed="sendTasks"]');
  if (tasksBtn) {
    tasksBtn.addEventListener('click', () => {
      if (tasksBtn.disabled) return;
      tasksBtn.disabled = true;
      noteSendTasks(note);
      setTimeout(() => {
        if (tasksBtn.isConnected) tasksBtn.disabled = false;
      }, 500);
    });
  }
  const historyBtn = root.querySelector('[data-ed="history"]');
  if (historyBtn) historyBtn.addEventListener('click', () => openNoteHistory(note));
  root.querySelectorAll('[data-outline-index]').forEach((btn) => {
    btn.addEventListener('click', (event) => {
      event.preventDefault();
      scrollToOutlineHeading(btn.dataset.outlineBlock, Number(btn.dataset.outlineLine));
    });
  });
  const pinBtn = root.querySelector('[data-ed="pin"]');
  if (pinBtn) pinBtn.addEventListener('click', () => toggleNotePin(note));
  const exportBtn = root.querySelector('[data-ed="export"]');
  if (exportBtn) {
    exportBtn.addEventListener('click', () => openExportModal({ type: 'note', id: note.id }));
  }
  const dupBtn = root.querySelector('[data-ed="duplicate"]');
  if (dupBtn) {
    dupBtn.addEventListener('click', () => {
      duplicateNote(note, { open: true });
    });
  }
  const delBtn = root.querySelector('[data-ed="delete"]');
  if (delBtn) {
    delBtn.addEventListener('click', () => {
      if (note.locked) return;
      deleteNote(note.id);
    });
  }
  const copyMdBtn = root.querySelector('[data-ed="copyMd"]');
  if (copyMdBtn) {
    copyMdBtn.addEventListener('click', async () => {
      copyMdBtn.disabled = true;
      let ok = false;
      try {
        ok = await copyNoteMarkdown(note);
      } catch (err) {
        ok = false;
      }
      copyMdBtn.disabled = false;
      setNotesStatus(ok ? 'Copied the note as Markdown.' : 'Could not copy the note.', ok ? 'good' : 'bad', { transient: true });
    });
  }
  const copyTextBtn = root.querySelector('[data-ed="copyText"]');
  if (copyTextBtn) {
    copyTextBtn.addEventListener('click', async () => {
      copyTextBtn.disabled = true;
      let ok = false;
      try {
        ok = await copyNotePlain(note);
      } catch (err) {
        ok = false;
      }
      copyTextBtn.disabled = false;
      setNotesStatus(ok ? 'Copied the note as plain text.' : 'Could not copy the note.', ok ? 'good' : 'bad', { transient: true });
    });
  }
  const copyLinkBtn = root.querySelector('[data-ed="copyLink"]');
  if (copyLinkBtn) {
    copyLinkBtn.addEventListener('click', async () => {
      const link = typeof noteWikiLink === 'function' ? noteWikiLink(note) : `[[${noteTitle(note)}]]`;
      copyLinkBtn.disabled = true;
      let ok = false;
      try {
        ok = await copyNoteText(link);
      } catch (err) {
        ok = false;
      }
      copyLinkBtn.disabled = false;
      setNotesStatus(ok ? `Copied ${link}.` : 'Could not copy the link.', ok ? 'good' : 'bad', { transient: true });
    });
  }
  const aliasesBtn = root.querySelector('[data-ed="aliases"]');
  if (aliasesBtn) {
    aliasesBtn.addEventListener('click', () => {
      if (typeof openAliasesModal === 'function') openAliasesModal(note);
    });
  }
  const mergeBtn = root.querySelector('[data-ed="merge"]');
  if (mergeBtn) {
    mergeBtn.addEventListener('click', () => {
      if (typeof openMergeNoteModal === 'function') openMergeNoteModal(note);
    });
  }
  const splitBtn = root.querySelector('[data-ed="split"]');
  if (splitBtn) {
    splitBtn.addEventListener('click', () => {
      if (typeof splitOpenNoteAtCursor === 'function') splitOpenNoteAtCursor();
    });
  }
  const lockBtn = root.querySelector('[data-ed="lock"]');
  if (lockBtn) {
    lockBtn.addEventListener('click', () => {
      toggleNoteLock(note);
    });
  }
  const folderChipHost = root.querySelector('[data-role="editorFolderChips"]');
  if (folderChipHost) {
    folderChipHost.addEventListener('keydown', (event) => {
      if (!readOnly && !event.ctrlKey && !event.metaKey && !event.altKey && moveChipFocus(folderChipHost, event.key)) {
        event.preventDefault();
        return;
      }
      if (readOnly || event.key !== 'Enter' || !(event.ctrlKey || event.metaKey)) return;
      const btn = event.target.closest('[data-chip-select]');
      if (!btn || !folderChipHost.contains(btn)) return;
      const clickedFolder = folderById(chipSelectValue(btn));
      if (!clickedFolder) return;
      event.preventDefault();
      openFolderPage(clickedFolder.id, { pushBack: true });
    });
    folderChipHost.addEventListener('click', (event) => {
      if (readOnly) return;
      const addBtn = event.target.closest('[data-chip-add]');
      if (addBtn && folderChipHost.contains(addBtn)) {
        event.preventDefault();
        event.stopPropagation();
        if (folderById(addBtn.dataset.chipAdd)) createNote(addBtn.dataset.chipAdd);
        return;
      }
      const btn = event.target.closest('[data-chip-select]');
      if (!btn || !folderChipHost.contains(btn)) return;
      const raw = chipSelectValue(btn);
      const clickedFolder = raw && folderById(raw) ? raw : null;
      if (clickedFolder && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        openFolderPage(clickedFolder, { pushBack: true });
        return;
      }
      const prevPath = note.folderId && folderById(note.folderId) ? folderPathIds(note.folderId) : [];
      /* Click the folder that is already on to move the note to No folder. */
      const nextId = clickedFolder ? (note.folderId === clickedFolder ? null : clickedFolder) : null;
      if ((note.folderId || null) !== nextId) {
        note.folderId = nextId;
        noteTouch(note);
        if (notesUi.big) renderSidebarTree();
        setNotesStatus(nextId ? `Note moved to "${folderPath(nextId)}".` : 'Note moved to No folder.', 'good');
      }
      folderChipHost.innerHTML = `<span class="nt-ed-folder-label">Folder</span>${folderChipsHtml('editor', nextId || '')}`;
      if (nextId) {
        animateChevron(findChipArrow(folderChipHost, nextId), prevPath.includes(nextId) ? 90 : 0, 90);
      }
    });
  }
  root.querySelectorAll('[data-tool]').forEach((btn) => {
    btn.addEventListener('mousedown', (event) => event.preventDefault());
    btn.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      applyToolbar(note, btn.dataset.tool, btn.dataset.color);
    });
  });

  root.addEventListener('click', (event) => {
    if (!event.target.closest('.nt-row-handle, .nt-block-row > .nt-block-bar')) {
      root.querySelectorAll('.nt-block-row.nt-bar-open').forEach((el) => el.classList.remove('nt-bar-open'));
    }
    const rawLink = event.target.closest('a');
    if (rawLink && !rawLink.classList.contains('nt-link')) {
      event.preventDefault();
      const href = rawLink.getAttribute('href') || '';
      if (NotesMd.isHttpUrl(href)) {
        if (readOnly || event.ctrlKey || event.metaKey) {
          Promise.resolve(openNoteWebLink(href, 'default')).then((opened) => {
            if (!opened) return;
            notesUi.webBack = { noteId: note.id };
            updateBackPills();
          });
        } else setNotesStatus('Ctrl+Click to open a link while editing.', '');
      } else {
        setNotesStatus('Only http and https links open.', 'bad');
      }
      return;
    }
    const link = event.target.closest('.nt-link, .nt-link-missing, .nt-link-bad');
    if (link) {
      event.preventDefault();
      event.stopPropagation();
      handleNoteLinkClick(note, link, event);
      return;
    }
    if (readOnly) return;
    if (event.target.closest('button, select, input, textarea, .nt-block-bar')) return;
    const raw = event.target.closest('.nt-raw-static');
    if (raw) {
      const blk = raw.closest('.nt-block');
      if (blk) startLineEdit(note, blk.dataset.blockId, Number(raw.dataset.line) || 0);
      return;
    }
    const chunk = event.target.closest('.nt-chunk');
    if (chunk) {
      const blk = chunk.closest('.nt-block');
      if (blk) startLineEdit(note, blk.dataset.blockId, Number(chunk.dataset.line) || 0);
    }
  });

  root.addEventListener('dragover', (event) => {
    const types = event.dataTransfer && event.dataTransfer.types ? Array.from(event.dataTransfer.types) : [];
    const fileDrag = types.includes('Files');
    if (fileDrag && window.__ovDropHint) window.__ovDropHint.hide();
    if (readOnly) {
      /* Still stop the window from opening a dropped file on a saved note. */
      if (fileDrag) {
        event.preventDefault();
        try {
          event.dataTransfer.dropEffect = 'none';
        } catch (err) {
          /* optional */
        }
      }
      return;
    }
    if (notesUi.dragType) {
      const slot = chipDropSlot(root, event, notesUi.dragType);
      if (!slot) {
        markChipDrop(root, null);
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      try {
        event.dataTransfer.dropEffect = 'copy';
      } catch (err) {
        /* optional */
      }
      markChipDrop(root, slot);
      return;
    }
    if (!fileDrag) return;
    /* Always stop the window from opening a dropped file, even outside the canvas. */
    event.preventDefault();
    if (window.__ovDropHint) window.__ovDropHint.show();
    if (!event.target.closest('.nt-canvas')) {
      root.classList.remove('nt-dropping');
      markChipDrop(root, null);
      return;
    }
    event.stopPropagation();
    root.classList.add('nt-dropping');
    markChipDrop(root, chipDropSlot(root, event, 'file'));
  });
  root.addEventListener('dragleave', (event) => {
    if (!root.contains(event.relatedTarget)) {
      root.classList.remove('nt-dropping');
      markChipDrop(root, null);
      if (window.__ovDropHint) window.__ovDropHint.hide();
    }
  });
  root.addEventListener('drop', (event) => {
    const files = event.dataTransfer && event.dataTransfer.files ? Array.from(event.dataTransfer.files) : [];
    const types = event.dataTransfer && event.dataTransfer.types ? Array.from(event.dataTransfer.types) : [];
    if (window.__ovDropHint) window.__ovDropHint.hide();
    if (readOnly) {
      if (files.length || types.includes('Files')) {
        event.preventDefault();
        event.stopPropagation();
      }
      return;
    }
    if (notesUi.dragType) {
      const type = notesUi.dragType;
      const slot = chipDropSlot(root, event, type);
      event.preventDefault();
      event.stopPropagation();
      clearNoteDrag(root);
      if (!slot) return;
      if (slot.kind === 'rowcol') addVsepColumnToRow(note, slot.cpath, slot.rowIndex, slot.boundary);
      else if (slot.kind === 'rowcol-existing') setNotesStatus('This row already has a vertical line. Drag the line left or right to change the column widths.', '');
      else if (slot.kind === 'container') addBlockToContainer(note, slot.cpath, type, slot.index);
      return;
    }
    if (!files.length) return;
    event.preventDefault();
    event.stopPropagation();
    const slot = chipDropSlot(root, event, 'file');
    clearNoteDrag(root);
    handleDroppedImages(note, files, slot && slot.kind === 'container' ? slot.cpath : [], slot && slot.kind === 'container' ? slot.index : undefined);
  });
}
