'use strict';

/* Overlay 2.19 UI layer: Study tab, note tools, trash, search, backlinks,
   find/replace, data health, and small shell upgrades. It uses the same
   globals as the rest of the plain-script app. */

(function () {
  const OH = window.OverlayOverhaul;
  if (!OH) return;

  const $ = (id) => document.getElementById(id);
  const esc = (text) =>
    String(text == null ? '' : text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const fmtBytes = (n) => OH.humanSize(n);
  const APP_VERSION_FALLBACK = '2.24.0';
  let dndState = false;
  let dndUntilMs = 0;
  let dndTicker = 0;
  const DND_KEY = 'overlay_dnd';
  const DND_UNTIL_KEY = 'overlay_dnd_until';

  function drawnIconsOn() {
    const ui = typeof state !== 'undefined' && state && state.settings && state.settings.ui ? state.settings.ui : {};
    return ui.drawnIcons !== false;
  }

  function iconHtmlFor(id, fallback) {
    return typeof OH.iconHtml === 'function' ? OH.iconHtml(id, drawnIconsOn(), fallback) : esc(fallback || '•');
  }

  function refreshDndIcon() {
    const dnd = $('ovDndBtn');
    if (!dnd) return;
    if (drawnIconsOn()) {
      dnd.innerHTML = iconHtmlFor(dndState ? 'bellOff' : 'bell', dndState ? '🔕' : '🔔');
      dnd.classList.add('ov-ico-btn');
    } else {
      dnd.textContent = dndState ? '🔕' : '🔔';
      dnd.classList.remove('ov-ico-btn');
    }
  }

  function dndReadUntil() {
    try {
      const n = Number(localStorage.getItem(DND_UNTIL_KEY) || 0);
      return Number.isFinite(n) && n > 0 ? n : 0;
    } catch (err) {
      return 0;
    }
  }

  function refreshDndUi() {
    const dnd = $('ovDndBtn');
    const label = dndState ? (typeof OH.dndLabel === 'function' ? OH.dndLabel(dndUntilMs, Date.now()) : '') : '';
    if (dnd) {
      dnd.setAttribute('aria-pressed', String(dndState));
      refreshDndIcon();
      dnd.title = dndState
        ? `Do not disturb is on.${label ? ` ${label}.` : ''} Click to unmute app sounds.`
        : 'Do not disturb: mute app sounds';
    }
    const status = $('dndStatus');
    if (status) status.textContent = dndState ? `Do not disturb is on.${label ? ` ${label}.` : ''}` : 'Do not disturb is off.';
    const off = $('dndOffBtn');
    if (off) off.disabled = !dndState;
  }

  function applyDndState(next, until) {
    dndState = Boolean(next);
    dndUntilMs = dndState && Number.isFinite(Number(until)) && Number(until) > 0 ? Number(until) : 0;
    document.body.classList.toggle('ov-dnd', dndState);
    try {
      localStorage.setItem(DND_KEY, dndState ? '1' : '0');
      if (dndState && dndUntilMs) localStorage.setItem(DND_UNTIL_KEY, String(dndUntilMs));
      else localStorage.removeItem(DND_UNTIL_KEY);
    } catch (err) {
      /* storage may be full */
    }
    if (dndTicker) {
      clearInterval(dndTicker);
      dndTicker = 0;
    }
    if (dndState) dndTicker = setInterval(dndCheckExpired, 15000);
    refreshDndUi();
  }

  function dndCheckExpired() {
    if (!dndState || !dndUntilMs) return;
    if (Date.now() < dndUntilMs) {
      refreshDndUi();
      return;
    }
    applyDndState(false, 0);
    toast('Do not disturb ended.', '');
  }

  function setTimedDnd(minutes) {
    if (!(Number(minutes) > 0)) {
      applyDndState(false, 0);
      toast('Do not disturb off.', '');
      return;
    }
    const mins = Math.max(1, Math.round(Number(minutes) || 30));
    applyDndState(true, OH.dndUntil(Date.now(), mins));
    toast(`Do not disturb on for ${mins === 60 ? '1 hour' : `${mins} min`}.`, '');
  }

  function initDnd(controls, search) {
    const dnd = el('button', 'icon-btn');
    dnd.id = 'ovDndBtn';
    dnd.type = 'button';
    dnd.title = 'Do not disturb: mute app sounds';
    dnd.setAttribute('aria-label', 'Do not disturb');
    dnd.setAttribute('aria-pressed', 'false');
    let on = false;
    let until = 0;
    try {
      on = localStorage.getItem(DND_KEY) === '1';
      until = dndReadUntil();
    } catch (err) {
      on = false;
      until = 0;
    }
    if (on && until && Date.now() >= until) {
      on = false;
      until = 0;
    }
    dnd.addEventListener('click', () => {
      const next = !dndState;
      applyDndState(next, 0);
      toast(next ? 'Do not disturb on.' : 'Do not disturb off.', '');
    });
    controls.insertBefore(dnd, search);
    applyDndState(on, until);
    const b30 = $('dnd30Btn');
    const b60 = $('dnd60Btn');
    const bOff = $('dndOffBtn');
    if (b30) b30.addEventListener('click', () => setTimedDnd(30));
    if (b60) b60.addEventListener('click', () => setTimedDnd(60));
    if (bOff) {
      bOff.addEventListener('click', () => {
        if (dndState) setTimedDnd(0);
      });
    }
  }

  function toast(text, kind) {
    let box = $('ovToast');
    if (!box) {
      box = el('div', 'ov-toast');
      box.id = 'ovToast';
      box.setAttribute('role', 'status');
      box.hidden = true;
      (document.querySelector('.app') || document.body).append(box);
    }
    box.textContent = text;
    box.className = `ov-toast${kind ? ` ${kind}` : ''}`;
    box.hidden = false;
    clearTimeout(box._ovTimer);
    box._ovTimer = setTimeout(() => {
      box.hidden = true;
    }, kind === 'bad' ? 7000 : 4000);
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (err) {
      /* fall back below */
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.append(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (err) {
      return false;
    }
  }

  function openSheet(title, build, opts) {
    return openModal((modal, ctx) => {
      modal.classList.add('wide');
      modal.append(modalHead(title, ctx.close));
      build(modal, ctx);
    }, opts);
  }

  function tableHtml(rows) {
    const table = el('table', 'ov-table');
    (rows || []).forEach((row) => {
      const tr = document.createElement('tr');
      (Array.isArray(row) ? row : [row]).forEach((cell) => {
        const td = document.createElement('td');
        td.textContent = String(cell == null ? '' : cell);
        tr.append(td);
      });
      table.append(tr);
    });
    return table;
  }

  function importCounts(next, current) {
    const count = (v) => (Array.isArray(v) ? v.length : 0);
    const a = {
      notes: count(next.notes),
      folders: count(next.noteFolders),
      lists: count(next.check && next.check.lists),
      reminders: count(next.reminders),
      timers: count(next.timers),
      alarms: count(next.alarms),
    };
    const b = {
      notes: count(current.notes),
      folders: count(current.noteFolders),
      lists: count(current.check && current.check.lists),
      reminders: count(current.reminders),
      timers: count(current.timers),
      alarms: count(current.alarms),
    };
    return { a, b };
  }

  /* ---------- Notes helpers ---------- */

  function activeNote() {
    if (typeof notesUi === 'undefined' || !notesUi.activeNoteId) return null;
    return typeof getNote === 'function' ? getNote(notesUi.activeNoteId) : null;
  }

  function openNoteById(id) {
    const note = typeof getNote === 'function' ? getNote(id) : null;
    if (!note) return;
    if (typeof setTab === 'function') setTab('notes');
    if (window.notesUi) {
      notesUi.activeNoteId = id;
      notesUi.activeFolderPageId = null;
      notesUi.webView = false;
      notesUi.lineEdit = null;
      notesUi.pendingHtml = null;
      notesUi.listFolder = 'all';
    }
    if (typeof renderNotes === 'function') renderNotes();
  }

  function newNoteFromTemplate(tplId) {
    const tpl = OH.noteTemplate(tplId) || (window.OverlayShared && OverlayShared.NOTE_TEMPLATES && OverlayShared.NOTE_TEMPLATES[tplId]);
    if (!tpl) return;
    if (state.notes.length >= Shared.MAX_NOTES) {
      toast(`You can keep ${Shared.MAX_NOTES} notes.`, 'bad');
      return;
    }
    if (typeof createNote !== 'function') return;
    const note = createNote(null);
    if (!note) return;
    const makeId = () => (typeof uid === 'function' ? uid() : `b_${Math.random().toString(36).slice(2, 10)}`);
    const rawBlocks = JSON.parse(JSON.stringify(tpl.blocks || []));
    const blocks = rawBlocks.map((entry) =>
      typeof entry === 'string' ? { id: makeId(), type: 'text', text: entry, htmlOk: false, size: 0 } : entry
    );
    const remap = (list) => {
      (list || []).forEach((block) => {
        if (!block || typeof block !== 'object') return;
        if (!block.id || typeof block.id !== 'string') block.id = makeId();
        if (block.type === 'zone') remap(block.blocks);
        if (block.type === 'row' && Array.isArray(block.columns)) block.columns.forEach((col) => remap(col && col.blocks));
      });
    };
    remap(blocks);
    note.blocks = blocks.length ? blocks : note.blocks;
    note.title = String(tpl.title || tpl.label || 'Untitled note').slice(0, 120);
    if (typeof noteTouch === 'function') noteTouch(note);
    if (typeof save === 'function') save();
    if (typeof renderNotes === 'function') renderNotes();
    toast(`Template added: ${tpl.label || tpl.title || 'Note'}.`, 'good');
  }

  function openTemplatesModal() {
    openSheet('New note from template', (modal) => {
      const list = el('div', 'ov-list');
      const templates = (window.OverlayShared && OverlayShared.NOTE_TEMPLATES) || {};
      Object.keys(templates).forEach((id) => {
        const tpl = templates[id];
        const row = el('button', 'ov-row-btn');
        row.type = 'button';
        row.innerHTML = `<b>${esc(tpl.label || id)}</b><span>${esc(tpl.title || '')}</span>`;
        row.addEventListener('click', () => {
          newNoteFromTemplate(id);
          closeModal();
        });
        list.append(row);
      });
      modal.append(modalSub('Pick a template. It makes a new note you can edit right away.'), list);
    });
  }

  function openTrashModal() {
    const build = (modal) => {
      modal.innerHTML = '';
      modal.append(modalHead('Trash', closeModal));
      const entries = Array.isArray(state.trash) ? state.trash : [];
      modal.append(modalSub('Deleted notes stay here for 30 days (up to 20). Restore one, or delete it forever.'));
      if (!entries.length) {
        modal.append(el('p', 'empty', 'Trash is empty.'));
        return;
      }
      const list = el('ul', 'ov-list ov-trash-list');
      entries.forEach((entry) => {
        const note = entry.note || {};
        const li = el('li', 'ov-trash-row');
        const info = el('div', 'ov-trash-info');
        info.append(el('b', '', note.title || 'Untitled note'));
        info.append(el('span', 'ov-muted', `Deleted ${OH.formatNoteDate ? OH.formatNoteDate(entry.deletedAt) : String(entry.deletedAt || '').slice(0, 10)}`));
        const actions = el('div', 'ov-row-actions');
        const restore = el('button', 'btn slim primary', 'Restore');
        restore.type = 'button';
        restore.addEventListener('click', async () => {
          if (state.notes.length >= Shared.MAX_NOTES) {
            toast(`You can keep ${Shared.MAX_NOTES} notes. Delete one first.`, 'bad');
            return;
          }
          const res = OH.restoreTrash(state.trash, note.id);
          if (!res.entry) return;
          state.trash = res.trash;
          const live = JSON.parse(JSON.stringify(note));
          if (live.folderId && typeof folderById === 'function' && !folderById(live.folderId)) live.folderId = null;
          if (typeof normalizeNote === 'function') {
            const normalized = normalizeNote(live);
            if (normalized) live.blocks = normalized.blocks;
          }
          state.notes.splice(clamp(Number(entry.index) || 0, 0, state.notes.length), 0, live);
          if (typeof save === 'function') save();
          if (typeof renderNotes === 'function') renderNotes();
          toast(`Restored "${live.title || 'Untitled note'}".`, 'good');
          build(modal);
        });
        const forever = el('button', 'btn slim danger', 'Delete forever');
        forever.type = 'button';
        forever.addEventListener('click', async () => {
          const ok = await askConfirm({
            title: 'Delete forever',
            message: `Delete "${note.title || 'Untitled note'}" and its images forever? This cannot be undone.`,
            okLabel: 'Delete forever',
          });
          if (!ok) return;
          state.trash = (state.trash || []).filter((item) => item !== entry);
          if (typeof save === 'function') save();
          const ids = (entry.media || []).map((pair) => pair && pair[0]).filter(Boolean);
          if (ids.length && typeof deleteUnusedMedia === 'function') await deleteUnusedMedia(ids);
          toast('Deleted forever.', 'good');
          build(modal);
        });
        actions.append(restore, forever);
        li.append(info, actions);
        list.append(li);
      });
      modal.append(list);
      const foot = el('div', 'nt-modal-foot');
      const empty = el('button', 'btn danger', 'Empty trash');
      empty.type = 'button';
      empty.addEventListener('click', async () => {
        const ok = await askConfirm({
          title: 'Empty trash',
          message: 'Delete every note in Trash forever? This cannot be undone.',
          okLabel: 'Empty trash',
        });
        if (!ok) return;
        const ids = [];
        (state.trash || []).forEach((entry) => (entry.media || []).forEach((pair) => pair && pair[0] && ids.push(pair[0])));
        state.trash = [];
        if (typeof save === 'function') save();
        if (ids.length && typeof deleteUnusedMedia === 'function') await deleteUnusedMedia(ids);
        toast('Trash emptied.', 'good');
        build(modal);
      });
      const close = el('button', 'btn primary', 'Close');
      close.type = 'button';
      close.addEventListener('click', closeModal);
      foot.append(empty, close);
      modal.append(foot);
    };
    openModal((modal, ctx) => {
      modal.classList.add('wide');
      build(modal, ctx);
    });
  }

  function openBacklinksModal() {
    const note = activeNote();
    if (!note) {
      toast('Open a note first to see its backlinks.', '');
      return;
    }
    openSheet(`Linked from "${note.title || 'Untitled note'}"`, (modal) => {
      const links = OH.backlinks(state.notes, note.id);
      modal.append(modalSub('Notes that link here with a wiki link or jump link.'));
      if (!links.length) {
        modal.append(el('p', 'empty', 'No other note links to this note yet.'));
        return;
      }
      const list = el('div', 'ov-list');
      links.forEach((item) => {
        const row = el('button', 'ov-row-btn');
        row.type = 'button';
        row.innerHTML = `<b>${esc(item.title)}</b>`;
        row.addEventListener('click', () => {
          closeModal();
          openNoteById(item.id);
        });
        list.append(row);
      });
      modal.append(list);
    });
  }

  function openFindReplaceModal() {
    const note = activeNote();
    if (!note) {
      toast('Open a note first to find and replace.', '');
      return;
    }
    openSheet('Find and replace in note', (modal, ctx) => {
      const find = el('input', 'nt-mini-input');
      find.type = 'text';
      find.placeholder = 'Find';
      find.setAttribute('aria-label', 'Find text');
      const repl = el('input', 'nt-mini-input');
      repl.type = 'text';
      repl.placeholder = 'Replace with';
      repl.setAttribute('aria-label', 'Replacement text');
      const caseBox = el('input');
      caseBox.type = 'checkbox';
      const caseLabel = el('label', 'ov-check');
      caseLabel.append(caseBox, document.createTextNode(' Match case'));
      const status = el('p', 'nt-status');
      modal.append(modalSub('Changes every text block and callout in the open note. Undo puts it back.'), find, repl, caseLabel, status);
      const apply = () => {
        const needle = find.value;
        if (!needle) {
          status.textContent = 'Type the words to find.';
          status.className = 'nt-status bad';
          return;
        }
        let count = 0;
        let changed = 0;
        if (typeof pushNoteUndo === 'function') pushNoteUndo(note);
        const walk = (list) => {
          (list || []).forEach((block) => {
            if (!block) return;
            if (block.type === 'text' || block.type === 'callout') {
              const res = OH.replaceInText(block.text, needle, repl.value, { caseSensitive: caseBox.checked });
              if (res.count) {
                block.text = res.text;
                count += res.count;
                changed += 1;
              }
            } else if (block.type === 'zone') walk(block.blocks);
            else if (block.type === 'row' && Array.isArray(block.columns)) block.columns.forEach((col) => walk(col && col.blocks));
          });
        };
        walk(note.blocks);
        if (!count) {
          status.textContent = 'No matches found.';
          status.className = 'nt-status bad';
          return;
        }
        if (typeof noteTouch === 'function') noteTouch(note);
        if (typeof save === 'function') save();
        if (typeof renderNotes === 'function') renderNotes();
        toast(`Replaced ${count} ${count === 1 ? 'match' : 'matches'} in ${changed} ${changed === 1 ? 'block' : 'blocks'}.`, 'good');
        ctx.close();
      };
      const foot = el('div', 'nt-modal-foot');
      const cancel = el('button', 'btn', 'Cancel');
      cancel.type = 'button';
      cancel.addEventListener('click', ctx.close);
      const go = el('button', 'btn primary', 'Replace all');
      go.type = 'button';
      go.addEventListener('click', apply);
      foot.append(cancel, go);
      modal.append(foot);
    });
  }

  function openWordTargetModal() {
    const note = activeNote();
    if (!note) {
      toast('Open a note first to set a word target.', '');
      return;
    }
    openSheet('Word target', (modal, ctx) => {
      const input = el('input', 'nt-mini-input');
      input.type = 'number';
      input.min = '0';
      input.max = '100000';
      input.value = String(Number(note.targetWords) || 0);
      input.setAttribute('aria-label', 'Word target');
      modal.append(modalSub('Set 0 to turn the target off. The word count shows in the notes bar.'), input);
      const foot = el('div', 'nt-modal-foot');
      const cancel = el('button', 'btn', 'Cancel');
      cancel.type = 'button';
      cancel.addEventListener('click', ctx.close);
      const ok = el('button', 'btn primary', 'Save target');
      ok.type = 'button';
      ok.addEventListener('click', () => {
        note.targetWords = clamp(Math.floor(Number(input.value) || 0), 0, 100000);
        if (typeof noteTouch === 'function') noteTouch(note);
        if (typeof save === 'function') save();
        if (typeof renderNotes === 'function') renderNotes();
        updateNotesBar();
        ctx.close();
      });
      foot.append(cancel, ok);
      modal.append(foot);
    });
  }

  /* Data health reuses the notes collector so text refs and Trash copies are never removed. */
  function usedMediaIds() {
    if (typeof collectUsedMediaIds === 'function') return [...collectUsedMediaIds()];
    return [];
  }

  function openHealthModal() {
    const build = (modal) => {
      modal.innerHTML = '';
      modal.append(modalHead('Data health', closeModal));
      const report = OH.dataHealth(state);
      modal.append(modalSub('Checks notes, folders and saved items for broken links and duplicate IDs.'));
      const rows = [];
      rows.push(['Broken folder links', report.brokenFolders.length]);
      rows.push(['Items with no ID', report.emptyIds]);
      rows.push(['Duplicate IDs', report.duplicateIds.length]);
      rows.push(['Exact duplicate note groups', report.duplicateNotes.length]);
      modal.append(tableHtml(rows));
      const cleanRow = el('div', 'ov-row-actions');
      const clean = el('button', 'btn', 'Clean unused images');
      clean.type = 'button';
      clean.id = 'ovCleanMedia';
      const cleanNote = el('span', 'hint');
      clean.addEventListener('click', async () => {
        if (!window.OVERLAY || typeof OVERLAY.mediaCleanup !== 'function') {
          cleanNote.textContent = 'This works in the desktop app only.';
          return;
        }
        clean.disabled = true;
        try {
          const reply = await OVERLAY.mediaCleanup(usedMediaIds());
          if (reply && reply.ok) {
            cleanNote.textContent = reply.removed ? `Removed ${reply.removed} unused ${reply.removed === 1 ? 'image' : 'images'}.` : 'No unused images to remove.';
            toast(cleanNote.textContent, 'good');
          } else {
            cleanNote.textContent = 'Could not clean the image folder.';
          }
        } catch (err) {
          cleanNote.textContent = 'Could not clean the image folder.';
        }
        clean.disabled = false;
      });
      cleanRow.append(clean, cleanNote);
      modal.append(cleanRow);
      if (report.brokenFolders.length) {
        const fix = el('button', 'btn primary', 'Move broken notes to Unfiled');
        fix.type = 'button';
        fix.addEventListener('click', () => {
          report.brokenFolders.forEach((bad) => {
            const note = typeof getNote === 'function' ? getNote(bad.id) : null;
            if (note) note.folderId = null;
          });
          if (typeof save === 'function') save();
          if (typeof renderNotes === 'function') renderNotes();
          toast('Broken folder links fixed.', 'good');
          build(modal);
        });
        modal.append(fix);
      }
      if (report.duplicateNotes.length) {
        const list = el('div', 'ov-list');
        report.duplicateNotes.forEach((group) => {
          const row = el('div', 'ov-dupe-row');
          row.append(el('b', '', group[0].title || 'Untitled note'));
          const btns = el('div', 'ov-row-actions');
          group.forEach((item, index) => {
            const b = el('button', 'btn slim', `Open ${index + 1}`);
            b.type = 'button';
            b.addEventListener('click', () => {
              closeModal();
              openNoteById(item.id);
            });
            btns.append(b);
          });
          row.append(btns);
          list.append(row);
        });
        modal.append(el('p', 'nt-modal-sub', 'These notes have the same title and body:'), list);
      }
      const foot = el('div', 'nt-modal-foot');
      const dupes = el('button', 'btn', 'Check duplicates');
      dupes.type = 'button';
      dupes.addEventListener('click', (event) => {
        event.stopPropagation();
        const noteModal = modal.closest('.nt-modal');
        if (noteModal) {
          const group = report.duplicateNotes.length;
          toast(group ? `${group} duplicate ${group === 1 ? 'group' : 'groups'} found.` : 'No exact duplicate notes.', group ? 'bad' : 'good');
        }
      });
      const close = el('button', 'btn primary', 'Close');
      close.type = 'button';
      close.addEventListener('click', closeModal);
      foot.append(close);
      modal.append(foot);
    };
    openModal((modal, ctx) => {
      modal.classList.add('wide');
      build(modal, ctx);
    });
  }

  function openGlobalSearchModal() {
    openSheet('Search everything', (modal, ctx) => {
      const input = el('input', 'nt-mini-input ov-search-input');
      input.type = 'search';
      input.placeholder = 'Search notes, checklists and folders…';
      input.maxLength = 60;
      input.setAttribute('aria-label', 'Search everything');
      const results = el('div', 'ov-search-results');
      modal.append(input, results);
      const run = () => {
        const found = OH.searchAll(state, input.value);
        results.innerHTML = '';
        const total = found.notes.length + found.checklists.length + found.folders.length;
        if (!input.value.trim()) {
          results.append(el('p', 'empty', 'Type a word to search all notes, checklists and folders.'));
          return;
        }
        if (!total) {
          results.append(el('p', 'empty', 'No matches found.'));
          return;
        }
        const addGroup = (title, items, go) => {
          if (!items.length) return;
          results.append(el('div', 'ov-result-head', title));
          items.forEach((item) => {
            const b = el('button', 'ov-row-btn');
            b.type = 'button';
            b.innerHTML = `<b>${esc(item.title)}</b>${item.body ? '<span>Text match in body</span>' : ''}`;
            b.addEventListener('click', () => {
              ctx.close();
              go(item);
            });
            results.append(b);
          });
        };
        addGroup('Notes', found.notes, (item) => openNoteById(item.id));
        addGroup('Checklists', found.checklists, () => {
          if (typeof setTab === 'function') setTab('check');
        });
        addGroup('Folders', found.folders, (item) => {
          if (window.notesUi) notesUi.listFolder = item.id;
          if (typeof setTab === 'function') setTab('notes');
          if (typeof renderNotes === 'function') renderNotes();
        });
      };
      input.addEventListener('input', run);
      run();
    });
  }

  /* ---------- Notes bar and selection-based toolbar ---------- */

  function ensureNoteOrder() {
    const ids = state.notes.map((note) => note.id);
    const order = (Array.isArray(state.noteOrder) ? state.noteOrder : []).filter((id) => ids.includes(id));
    ids.forEach((id) => {
      if (!order.includes(id)) order.push(id);
    });
    state.noteOrder = order;
  }

  function moveActiveNote(dir) {
    const note = activeNote();
    if (!note) {
      toast('Open a note first to move it.', '');
      return;
    }
    if (!window.notesUi || !notesUi.sortManual) {
      toast('Turn on Manual order first.', '');
      return;
    }
    ensureNoteOrder();
    const next = OH.reorderNoteIds(state.noteOrder, note.id, dir);
    if (next.indexOf(note.id) === state.noteOrder.indexOf(note.id)) {
      toast(dir === 'up' || dir === -1 ? 'This note is already first.' : 'This note is already last.', '');
      return;
    }
    state.noteOrder = next;
    if (typeof save === 'function') save();
    if (typeof renderNotes === 'function') renderNotes();
  }

  function toggleManualSort(btn) {
    if (!window.notesUi) return;
    notesUi.sortManual = !notesUi.sortManual;
    if (notesUi.sortManual) {
      notesUi.sortAZ = false;
      ensureNoteOrder();
    }
    if (btn) {
      btn.classList.toggle('primary', Boolean(notesUi.sortManual));
      btn.setAttribute('aria-pressed', String(Boolean(notesUi.sortManual)));
      btn.textContent = notesUi.sortManual ? 'Manual order: on' : 'Manual order';
    }
    const up = $('ovMoveUp');
    const down = $('ovMoveDown');
    if (up) up.hidden = !notesUi.sortManual;
    if (down) down.hidden = !notesUi.sortManual;
    if (typeof save === 'function') save();
    if (typeof renderNotes === 'function') renderNotes();
  }

  function injectBigTools() {
    const big = $('notesBig');
    if (!big || big.hidden) return;
    const side = big.querySelector('.nt-sidebar');
    if (!side || side.querySelector('#ovBigTools')) return;
    const box = el('div', 'ov-big-tools');
    box.id = 'ovBigTools';
    box.append(
      makeBarButton('Templates', 'New note from a template', openTemplatesModal),
      makeBarButton('Find & replace', 'Find and replace in the open note', openFindReplaceModal),
      makeBarButton('Linked from', 'Show notes that link to the open note', openBacklinksModal),
      makeBarButton('Trash', 'Restore deleted notes', openTrashModal),
      makeBarButton('Health', 'Check data health', openHealthModal),
      makeBarButton('Search all', 'Search everything', openGlobalSearchModal)
    );
    const anchor = side.querySelector('.nt-side-btns');
    if (anchor && anchor.nextSibling) side.insertBefore(box, anchor.nextSibling);
    else side.append(box);
  }

  function openFoldersModal() {
    const build = (modal) => {
      modal.innerHTML = '';
      modal.append(modalHead('Folder tools', closeModal));
      modal.append(modalSub('Reorder folders, duplicate a folder with its notes, or lock and unlock every note inside.'));
      if (!state.noteFolders.length) {
        modal.append(el('p', 'empty', 'No folders yet. Make one in Notes with + Folder.'));
        return;
      }
      const list = el('div', 'ov-list');
      state.noteFolders.forEach((folder) => {
        const row = el('div', 'ov-trash-row');
        const info = el('div', 'ov-trash-info');
        info.append(el('b', '', folder.name || 'Folder'));
        info.append(el('span', 'ov-muted', typeof folderPath === 'function' ? folderPath(folder.id) : ''));
        const acts = el('div', 'ov-row-actions');
        const up = el('button', 'btn slim', '↑');
        up.type = 'button';
        up.title = 'Move folder up among its siblings';
        up.addEventListener('click', () => {
          state.noteFolders = OH.moveFolder(state.noteFolders, folder.id, -1);
          if (typeof save === 'function') save();
          if (typeof renderNotes === 'function') renderNotes();
          build(modal);
        });
        const down = el('button', 'btn slim', '↓');
        down.type = 'button';
        down.title = 'Move folder down among its siblings';
        down.addEventListener('click', () => {
          state.noteFolders = OH.moveFolder(state.noteFolders, folder.id, 1);
          if (typeof save === 'function') save();
          if (typeof renderNotes === 'function') renderNotes();
          build(modal);
        });
        const dup = el('button', 'btn slim', 'Duplicate');
        dup.type = 'button';
        dup.addEventListener('click', () => {
          const result = OH.duplicateFolder(state.noteFolders, state.notes, folder.id, () => uid());
          if (result.folders.length && state.noteFolders.length + result.folders.length <= MAX_NOTE_FOLDERS && state.notes.length + result.notes.length <= MAX_NOTES) {
            state.noteFolders = state.noteFolders.concat(result.folders);
            state.notes = state.notes.concat(result.notes);
            if (typeof save === 'function') save();
            if (typeof renderNotes === 'function') renderNotes();
            toast(`Duplicated folder "${folder.name || 'Folder'}" with ${result.notes.length} ${result.notes.length === 1 ? 'note' : 'notes'}.`, 'good');
            build(modal);
          } else {
            toast('Not enough room for another folder copy. Remove some notes or folders first.', 'bad');
          }
        });
        const lock = el('button', 'btn slim', 'Lock all');
        lock.type = 'button';
        lock.addEventListener('click', async () => {
          const ok = await askConfirm({
            title: 'Lock all notes',
            message: `Save and lock every note in "${folder.name || 'Folder'}" and its subfolders? You can unlock them together later.`,
            okLabel: 'Lock all',
          });
          if (!ok) return;
          const changed = OH.setFolderLocks(state.notes, state.noteFolders, folder.id, true);
          if (typeof save === 'function') save();
          if (typeof renderNotes === 'function') renderNotes();
          toast(`Locked ${changed} ${changed === 1 ? 'note' : 'notes'}.`, 'good');
          build(modal);
        });
        const unlock = el('button', 'btn slim', 'Unlock all');
        unlock.type = 'button';
        unlock.addEventListener('click', async () => {
          const ok = await askConfirm({
            title: 'Unlock all notes',
            message: `Unlock every note in "${folder.name || 'Folder'}" and its subfolders? They become editable again.`,
            okLabel: 'Unlock all',
          });
          if (!ok) return;
          const changed = OH.setFolderLocks(state.notes, state.noteFolders, folder.id, false);
          if (typeof save === 'function') save();
          if (typeof renderNotes === 'function') renderNotes();
          toast(`Unlocked ${changed} ${changed === 1 ? 'note' : 'notes'}.`, 'good');
          build(modal);
        });
        acts.append(up, down, dup, lock, unlock);
        row.append(info, acts);
        list.append(row);
      });
      modal.append(list);
    };
    openModal((modal, ctx) => {
      modal.classList.add('wide');
      build(modal, ctx);
    });
  }

  function makeBarButton(label, title, onClick) {
    const b = el('button', 'btn slim', label);
    b.type = 'button';
    b.title = title || label;
    b.addEventListener('click', onClick);
    return b;
  }

  function updateNotesBar() {
    injectBigTools();
    const count = $('ovNoteWords');
    if (!count) return;
    const manualOn = Boolean(window.notesUi && notesUi.sortManual);
    const up = $('ovMoveUp');
    const down = $('ovMoveDown');
    if (up) up.hidden = !manualOn;
    if (down) down.hidden = !manualOn;
    const note = activeNote();
    const dateBtn = $('ovDateBtn');
    if (!note) {
      count.hidden = true;
      if (dateBtn) dateBtn.hidden = true;
      return;
    }
    count.hidden = false;
    if (dateBtn) dateBtn.hidden = false;
    const progress = OH.noteWordProgress(note);
    const tags = OH.noteHashtags(note);
    count.textContent = progress.target
      ? `${progress.words} / ${progress.target} words (${progress.pct}%)`
      : `${progress.words} ${progress.words === 1 ? 'word' : 'words'}`;
    count.title = tags.length ? `Tags: ${tags.map((t) => `#${t}`).join(' ')}` : 'Word count';
    const back = $('ovBacklinkBtn');
    if (back) {
      const links = OH.backlinks(state.notes, note.id);
      back.textContent = `Linked from (${links.length})`;
    }
  }

  function buildNotesBar() {
    const panel = $('panel-notes');
    if (!panel || $('ovNotesBar')) return;
    const bar = el('div', 'ov-notes-bar');
    bar.id = 'ovNotesBar';
    bar.append(
      makeBarButton('Templates', 'New note from a template', openTemplatesModal),
      makeBarButton('Find & replace', 'Find and replace in the open note', openFindReplaceModal),
      makeBarButton('Linked from', 'Show notes that link to the open note', openBacklinksModal),
      makeBarButton('Folders', 'Reorder, duplicate or lock folders', openFoldersModal),
      makeBarButton('Trash', 'Restore deleted notes within 30 days', openTrashModal),
      makeBarButton('Health', 'Check data health', openHealthModal),
      makeBarButton('Search all', 'Search notes, checklists and folders (Ctrl+Shift+F)', openGlobalSearchModal)
    );
    const back = bar.querySelectorAll('button')[2];
    back.id = 'ovBacklinkBtn';
    const manual = makeBarButton('Manual order', 'Sort notes by hand. Pinned notes stay first.', () => toggleManualSort(manual));
    manual.setAttribute('aria-pressed', 'false');
    const up = makeBarButton('↑', 'Move the open note up (manual order)', () => moveActiveNote(-1));
    up.id = 'ovMoveUp';
    up.hidden = true;
    const down = makeBarButton('↓', 'Move the open note down (manual order)', () => moveActiveNote(1));
    down.id = 'ovMoveDown';
    down.hidden = true;
    bar.append(manual, up, down);
    const words = el('button', 'btn slim ov-words-btn', 'Words');
    words.id = 'ovNoteWords';
    words.type = 'button';
    words.hidden = true;
    words.title = 'Word count. Click to set a word target.';
    words.addEventListener('click', openWordTargetModal);
    bar.append(words);
    const dateBtn = makeBarButton('Insert @today', 'Insert a date token that shows today when viewed', () => {
      const note = activeNote();
      if (!note) {
        toast('Open a note first to insert a date.', '');
        return;
      }
      if (typeof insertAtActiveLine === 'function') insertAtActiveLine(note, '@today ');
    });
    dateBtn.id = 'ovDateBtn';
    bar.insertBefore(dateBtn, words);
    const host = $('notesCardHost');
    if (host && host.parentNode === panel) panel.insertBefore(bar, host);
    else panel.append(bar);
  }

  let yieldedSelection = false;

  function openSelectionTools(selected) {
    const old = $('ovSelBar');
    if (old) old.remove();
    if (!selected || !selected.trim()) return;
    const bar = el('div', 'ov-selbar');
    bar.id = 'ovSelBar';
    bar.setAttribute('role', 'toolbar');
    bar.setAttribute('aria-label', 'Selection tools');
    const info = el('span', 'ov-sel-count', `${OH.words(selected)} words · ${selected.length} characters`);
    bar.append(info);
    const note = activeNote();
    const readOnly = !note || (typeof noteIsReadOnly === 'function' && noteIsReadOnly(note));
    bar.append(makeBarButton('Copy', 'Copy selected text', () => copyText(selected)));
    if (!readOnly) {
      bar.append(
        makeBarButton('Bold', 'Wrap selection in ** **', () => wrapSelection(selected, '**', '**')),
        makeBarButton('Highlight', 'Wrap selection in == ==', () => wrapSelection(selected, '==', '=='))
      );
    }
    bar.append(makeBarButton('Close', 'Close selection tools', () => bar.remove()));
    document.body.append(bar);
  }

  function wrapSelection(selected, before, after) {
    const active = document.activeElement;
    const bar = $('ovSelBar');
    if (bar) bar.remove();
    const note = activeNote();
    if (!note || !active || active.tagName !== 'TEXTAREA' || !active.classList.contains('nt-line-input')) return;
    const start = active.selectionStart;
    const end = active.selectionEnd;
    if (start === end) return;
    active.setRangeText(before + active.value.slice(start, end) + after, start, end, 'select');
    active.dispatchEvent(new Event('input', { bubbles: true }));
  }

  document.addEventListener('mouseup', () => {
    setTimeout(() => {
      const active = document.activeElement;
      const inNote = active && active.classList && active.classList.contains('nt-line-input');
      let picked = '';
      if (inNote && active.selectionStart !== active.selectionEnd) picked = active.value.slice(active.selectionStart, active.selectionEnd);
      else {
        const selection = window.getSelection ? window.getSelection() : null;
        const sel = selection ? String(selection) : '';
        const anchorNode = selection && selection.anchorNode ? selection.anchorNode : null;
        const anchorEl = anchorNode ? (anchorNode.nodeType === 1 ? anchorNode : anchorNode.parentElement) : null;
        if (sel.trim() && anchorEl && anchorEl.closest && anchorEl.closest('#notesCardHost, #notesBig')) picked = sel;
      }
      if (picked.trim()) openSelectionTools(picked);
      else {
        const old = $('ovSelBar');
        if (old) old.remove();
      }
    }, 10);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      const bar = $('ovSelBar');
      if (bar) bar.remove();
    }
    if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 'f') {
      event.preventDefault();
      openGlobalSearchModal();
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f' && activeNote()) {
      event.preventDefault();
      openFindReplaceModal();
    }
    if (event.key === 'F9') {
      event.preventDefault();
      setFocusMode(!document.body.classList.contains('ov-focus-mode'));
    }
    if (event.key === 'Escape' && document.body.classList.contains('ov-focus-mode')) setFocusMode(false);
  });

  /* ---------- Study tab ---------- */

  const studyState = { active: 'flashcards', values: {}, flash: null };

  function studyModule(id) {
    return OH.MODULES.find((m) => m.id === id) || OH.MODULES[0];
  }

  function buildFlashcards(container, values) {
    const parsed = OH.parseFlashcards(values.cards || '');
    container.innerHTML = '';
    if (!parsed.cards.length) {
      container.append(el('p', 'empty', 'Add at least one line with a | between the front and the back.'));
      return;
    }
    const deck = parsed.cards;
    if (!studyState.flash || studyState.flash.deck !== values.cards) {
      studyState.flash = { deck: values.cards, index: 0, showBack: false, done: 0, again: 0, total: deck.length };
    }
    const fs = studyState.flash;
    if (fs.index >= deck.length) {
      container.append(el('p', 'ov-study-headline', `Deck finished · ${fs.total} cards`));
      container.append(el('p', 'nt-modal-sub', `Reviewed ${fs.done} times · ${fs.again} cards marked again.`));
      const restart = el('button', 'btn primary', 'Restart deck');
      restart.type = 'button';
      restart.addEventListener('click', () => {
        fs.index = 0;
        fs.showBack = false;
        fs.done = 0;
        fs.again = 0;
        buildFlashcards(container, values);
      });
      container.append(restart);
      return;
    }
    const card = deck[fs.index];
    container.append(el('div', 'ov-card-progress', `Card ${fs.index + 1} of ${deck.length}`));
    const box = el('div', 'ov-flashcard');
    box.append(el('div', 'ov-flash-front', card.front));
    if (fs.showBack) box.append(el('div', 'ov-flash-back', card.back));
    container.append(box);
    const actions = el('div', 'ov-row-actions');
    if (!fs.showBack) {
      const show = el('button', 'btn primary', 'Show answer');
      show.type = 'button';
      show.addEventListener('click', () => {
        fs.showBack = true;
        buildFlashcards(container, values);
      });
      actions.append(show);
    } else {
      ['Again', 'Hard', 'Good', 'Easy'].forEach((rating) => {
        const b = el('button', `btn${rating === 'Good' ? ' primary' : ''}`, rating);
        b.type = 'button';
        b.addEventListener('click', () => {
          const sched = OH.flashcardSchedule(deck, rating, fs.index);
          fs.index = Math.max(fs.index + 1, sched.index);
          fs.showBack = false;
          fs.done += 1;
          if (rating === 'Again') fs.again += 1;
          buildFlashcards(container, values);
        });
        actions.append(b);
      });
    }
    container.append(actions);
    container.append(el('p', 'nt-modal-sub', 'Again repeats today. Hard, Good and Easy move forward. This deck is not saved.'));
  }

  let noise = null;

  function stopNoise() {
    if (!noise) return;
    try {
      noise.source.stop();
      noise.ctx.close();
    } catch (err) {
      /* audio may already be closed */
    }
    noise = null;
  }

  function startNoise(kind, volume) {
    stopNoise();
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) {
      toast('Audio is not available here.', 'bad');
      return;
    }
    try {
      const ctx = new Ctx();
      const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < data.length; i += 1) {
        const white = Math.random() * 2 - 1;
        if (kind === 'brown') {
          last = (last + 0.02 * white) / 1.02;
          data[i] = last * 3.2;
        } else if (kind === 'pink') {
          last = 0.985 * last + 0.015 * white;
          data[i] = (white * 0.35 + last * 3.2) * 0.5;
        } else {
          data[i] = white * 0.5;
        }
      }
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const gain = ctx.createGain();
      gain.gain.value = clamp(Number(volume) || 0.25, 0, 1) * 0.4;
      source.connect(gain).connect(ctx.destination);
      source.start();
      noise = { ctx, source, gain, kind };
    } catch (err) {
      toast('Could not start ambient noise.', 'bad');
    }
  }

  function renderNoiseBox() {
    const wrap = el('div', 'group ov-noise');
    wrap.append(el('div', 'group-title', 'Ambient focus noise'));
    wrap.append(el('p', 'hint', 'Plays soft looped noise while you study. It does not change your timers or sounds.'));
    const row = el('div', 'ov-row-actions');
    ['white', 'pink', 'brown'].forEach((kind) => {
      const b = el('button', 'btn slim', kind.charAt(0).toUpperCase() + kind.slice(1));
      b.type = 'button';
      b.addEventListener('click', () => {
        if (noise && noise.kind === kind) {
          stopNoise();
          toast('Ambient noise stopped.', '');
        } else {
          const range = wrap.querySelector('input[type="range"]');
          startNoise(kind, range ? range.value : 0.25);
          toast(`${kind.charAt(0).toUpperCase() + kind.slice(1)} noise on.`, 'good');
        }
      });
      row.append(b);
    });
    const range = el('input');
    range.type = 'range';
    range.min = '0';
    range.max = '100';
    range.value = '25';
    range.setAttribute('aria-label', 'Ambient noise volume');
    range.addEventListener('input', () => {
      if (noise) noise.gain.gain.value = clamp(Number(range.value) / 100, 0, 1) * 0.4;
    });
    const off = el('button', 'btn slim', 'Stop');
    off.type = 'button';
    off.addEventListener('click', () => {
      stopNoise();
      toast('Ambient noise stopped.', '');
    });
    row.append(range, off);
    wrap.append(row);
    return wrap;
  }

  function renderStudy() {
    const host = $('studyBody');
    if (!host) return;
    const mod = studyModule(studyState.active);
    host.innerHTML = '';
    const layout = el('div', 'ov-study-layout');
    const nav = el('div', 'ov-study-nav');
    OH.MODULES.forEach((item) => {
      const b = el('button', `ov-study-tab${item.id === mod.id ? ' active' : ''}`);
      b.type = 'button';
      b.innerHTML = `<span class="ov-study-ico" aria-hidden="true">${iconHtmlFor(item.id, item.icon)}</span><span><b>${esc(item.name)}</b></span>`;
      b.addEventListener('click', () => {
        studyState.active = item.id;
        renderStudy();
      });
      nav.append(b);
    });
    const pane = el('div', 'ov-study-pane');
    const title = el('div', 'panel-title ov-study-title');
    title.innerHTML = `<span class="ov-study-ico" aria-hidden="true">${iconHtmlFor(mod.id, mod.icon)}</span><span>${esc(mod.name)}</span>`;
    pane.append(title);
    pane.append(el('p', 'panel-sub', mod.summary || ''));
    const form = el('div', 'ov-study-form');
    const values = {};
    (mod.inputs || []).forEach((input) => {
      const key = `${mod.id}:${input.key}`;
      const val = Object.prototype.hasOwnProperty.call(studyState.values, key) ? studyState.values[key] : input.value;
      values[input.key] = val;
      const row = el('div', 'ov-field');
      const label = el('label', '', input.label);
      label.htmlFor = `ovStudy_${mod.id}_${input.key}`;
      let control;
      if (input.type === 'textarea') {
        control = el('textarea');
        control.rows = Math.min(10, Math.max(3, String(val || '').split('\n').length + 1));
        control.value = val == null ? '' : val;
      } else if (input.type === 'select') {
        control = el('select');
        (input.options || []).forEach(([optVal, optLabel]) => {
          const opt = document.createElement('option');
          opt.value = optVal;
          opt.textContent = optLabel;
          opt.selected = String(val) === String(optVal);
          control.append(opt);
        });
      } else {
        control = el('input');
        control.type = input.type === 'number' ? 'number' : 'text';
        control.value = val == null ? '' : val;
      }
      control.id = `ovStudy_${mod.id}_${input.key}`;
      control.addEventListener('input', () => {
        studyState.values[key] = control.value;
        values[input.key] = control.value;
      });
      control.addEventListener('change', () => {
        studyState.values[key] = control.value;
        values[input.key] = control.value;
      });
      row.append(label, control);
      form.append(row);
    });
    const runRow = el('div', 'ov-row-actions');
    const run = el('button', 'btn primary', 'Run');
    run.type = 'button';
    const out = el('div', 'ov-study-out');
    const execute = () => {
      out.innerHTML = '';
      if (mod.id === 'flashcards') {
        studyState.flash = null;
        buildFlashcards(out, values);
        return;
      }
      const res = OH.runModule(mod.id, values);
      out.append(el('div', 'ov-study-headline', res.headline || 'Result'));
      if (res.rows && res.rows.length) out.append(tableHtml(res.rows));
      if (res.note) out.append(el('p', 'nt-modal-sub', res.note));
      const acts = el('div', 'ov-row-actions');
      if (res.formulas && res.formulas.length) {
        res.formulas.forEach((f) => {
          const b = el('button', 'btn slim', `Copy ${f.expr}`);
          b.type = 'button';
          b.title = 'Copy this formula expression to paste into Calc';
          b.addEventListener('click', async () => {
            const ok = await copyText(f.expr);
            toast(ok ? 'Formula copied.' : 'Could not copy.', ok ? 'good' : 'bad');
          });
          acts.append(b);
        });
      }
      const copy = el('button', 'btn slim', 'Copy result');
      copy.type = 'button';
      copy.addEventListener('click', async () => {
        const lines = [res.headline || ''].concat((res.rows || []).map((r) => (Array.isArray(r) ? r.join(' | ') : String(r)))).concat(res.note ? [res.note] : []);
        const ok = await copyText(lines.join('\n'));
        toast(ok ? 'Result copied.' : 'Could not copy.', ok ? 'good' : 'bad');
      });
      acts.append(copy);
      out.append(acts);
      if (mod.id === 'pomodoro') {
        const plan = typeof OH.pomodoroTimerPlan === 'function' ? OH.pomodoroTimerPlan(values) : [];
        if (plan.length) {
          const send = el('button', 'btn slim', `Make ${plan.length} timer${plan.length === 1 ? '' : 's'}`);
          send.type = 'button';
          send.id = 'ovPomodoroTimers';
          send.title = 'Add one timer for each focus block. Breaks stay in the plan.';
          send.addEventListener('click', () => {
            const max = typeof MAX_TIMERS === 'number' ? MAX_TIMERS : 12;
            const room = Math.max(0, max - state.timers.length);
            if (room <= 0) {
              toast('The timer list is full. Remove a timer first.', 'bad');
              return;
            }
            const take = plan.slice(0, room);
            take.forEach((block) => {
              const item = normalizeTimer({
                id: uid(),
                duration: block.duration,
                remaining: block.duration,
                endsAt: null,
                running: false,
                note: block.note,
                urgency: '',
                sound: '',
              });
              if (item) state.timers.push(item);
            });
            save();
            renderTimers();
            if (typeof syncModules === 'function') syncModules(true);
            if (take.length < plan.length) toast(`Added ${take.length} of ${plan.length} timers. The timer list is full.`, '');
            else toast(`${take.length} timer${take.length === 1 ? '' : 's'} added. Open Timer to start them.`, 'good');
          });
          acts.append(send);
        }
      }
      if (mod.id === 'grades') {
        const parsed = typeof OH.parsePairRows === 'function' ? OH.parsePairRows(values.rows) : { rows: [] };
        const gradeRows = parsed.rows.map(([name, rest]) => {
          const [score, weight] = rest.split(/[|,]/).map((s) => Number(s.trim()));
          return { name, score, weight };
        });
        const wrap = el('div', 'ov-grade-target');
        const label = el('label', 'mini-label', 'What do I need on the final? Target grade (%)');
        label.htmlFor = 'ovGradeTarget';
        const row = el('div', 'inline-input');
        const input = el('input');
        input.type = 'number';
        input.id = 'ovGradeTarget';
        input.min = '0';
        input.max = '100';
        input.step = '0.1';
        input.placeholder = '85';
        input.setAttribute('aria-label', 'Target grade in percent');
        const stored = studyState.values['grades:target'];
        if (stored != null) input.value = stored;
        const go = el('button', 'btn slim', 'Work it out');
        go.type = 'button';
        const answer = el('p', 'setting-hint ov-grade-answer');
        answer.id = 'ovGradeAnswer';
        answer.setAttribute('role', 'status');
        const runTarget = () => {
          studyState.values['grades:target'] = input.value;
          const res2 = OH.gradeTargetNeed(gradeRows, input.value);
          answer.textContent = res2.ok ? res2.label : res2.error || '';
          answer.classList.toggle('bad', Boolean(res2.ok && !res2.possible));
          answer.classList.toggle('good', Boolean(res2.ok && res2.possible));
        };
        input.addEventListener('input', () => {
          studyState.values['grades:target'] = input.value;
        });
        input.addEventListener('keydown', (event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            runTarget();
          }
        });
        go.addEventListener('click', runTarget);
        row.append(input, go);
        wrap.append(label, row, answer);
        out.append(wrap);
        if (input.value !== '') runTarget();
      }
    };
    run.addEventListener('click', execute);
    const clear = el('button', 'btn', 'Reset example');
    clear.type = 'button';
    clear.addEventListener('click', () => {
      (mod.inputs || []).forEach((input) => delete studyState.values[`${mod.id}:${input.key}`]);
      studyState.flash = null;
      renderStudy();
    });
    runRow.append(run, clear);
    form.append(runRow);
    pane.append(form, out);
    layout.append(nav, pane);
    host.append(layout);
    host.append(renderNoiseBox());
    execute();
  }

  /* ---------- Shell extras ---------- */

  function setFocusMode(on) {
    document.body.classList.toggle('ov-focus-mode', Boolean(on));
    let chip = $('ovFocusExit');
    if (on) {
      if (!chip) {
        chip = el('button', 'btn slim ov-focus-exit', 'Exit focus (F9)');
        chip.id = 'ovFocusExit';
        chip.type = 'button';
        chip.title = 'Exit focus mode (F9 or Esc)';
        chip.addEventListener('click', () => setFocusMode(false));
        document.body.append(chip);
      }
      chip.hidden = false;
      toast('Focus mode on. Press F9 or Esc to exit.', '');
    } else {
      if (chip) chip.hidden = true;
      toast('Focus mode off.', '');
    }
  }

  function buildTopButtons() {
    const controls = document.querySelector('.win-controls');
    if (!controls || $('ovSearchTop')) return;
    const clock = el('span', 'ov-clock');
    clock.id = 'ovClock';
    clock.setAttribute('aria-hidden', 'true');
    const tickClock = () => {
      try {
        clock.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      } catch (err) {
        clock.textContent = '';
      }
    };
    tickClock();
    setInterval(tickClock, 15000);
    controls.insertBefore(clock, controls.firstChild);
    const quiet = el('span', 'ov-quiet-chip');
    quiet.id = 'ovQuietChip';
    quiet.hidden = true;
    controls.insertBefore(quiet, clock);
    refreshQuietChip();
    setInterval(refreshQuietChip, 30000);
    const search = el('button', 'icon-btn');
    search.id = 'ovSearchTop';
    search.type = 'button';
    search.title = 'Search everything (Ctrl+Shift+F)';
    search.setAttribute('aria-label', 'Search everything');
    search.textContent = '⌕';
    search.addEventListener('click', openGlobalSearchModal);
    const help = $('helpBtn');
    if (help && help.parentNode === controls) controls.insertBefore(search, help);
    else controls.prepend(search);
    initDnd(controls, search);
  }

  function buildFooter() {
    const main = document.querySelector('.main');
    if (!main || $('ovFooter')) return;
    const foot = el('div', 'ov-footer');
    foot.id = 'ovFooter';
    const version = (window.OVERLAY_VERSION || window.APP_VERSION || APP_VERSION_FALLBACK);
    const info = el('span', 'ov-foot-left', `Overlay v${version}`);
    const backup = el('span', 'ov-foot-mid ov-foot-backup', '');
    backup.id = 'ovFootBackup';
    const next = el('span', 'ov-foot-mid', '');
    const copy = makeBarButton('Copy diagnostics', 'Copy a short support summary', async () => {
      const text = OH.diagnosticsText(state, version, 0);
      const ok = await copyText(text);
      toast(ok ? 'Diagnostics copied.' : 'Could not copy.', ok ? 'good' : 'bad');
    });
    foot.append(info, backup, next, copy);
    main.parentNode.insertBefore(foot, main.nextSibling);
    const tick = () => {
      const label = typeof OH.nextEventLabel === 'function' ? OH.nextEventLabel(state.timers, state.reminders, Date.now()) : '';
      next.textContent = label ? `Next: ${label}` : '';
    };
    tick();
    setInterval(tick, 30000);
    refreshFootBackup();
    setInterval(refreshFootBackup, 300000);
    markTimerTab();
    updateTimerBadge();
    setInterval(updateTimerBadge, 1000);
  }

  /* Last backup age beside the version in the footer (desktop app only). */
  async function refreshFootBackup() {
    const span = $('ovFootBackup');
    if (!span) return;
    const bridge = typeof OVERLAY !== 'undefined' && OVERLAY ? OVERLAY : null;
    if (!bridge || typeof bridge.backupList !== 'function') return;
    try {
      const reply = await bridge.backupList();
      const items = reply && reply.ok && Array.isArray(reply.items) ? reply.items : [];
      const newest = items.reduce((best, item) => {
        const at = Date.parse(String(item && item.savedAt ? item.savedAt : ''));
        return Number.isFinite(at) && at > best ? at : best;
      }, 0);
      span.textContent = newest ? `Backup: ${OH.backupAgeLabel(newest, Date.now())}` : 'Backup: never';
    } catch (err) {
      span.textContent = '';
    }
  }

  /* Running timer count badge on the Timer tab. */
  function markTimerTab() {
    const tab = $('tab-timer');
    if (!tab || $('ovTimerBadge')) return;
    const badge = el('span', 'ov-tab-badge');
    badge.id = 'ovTimerBadge';
    badge.hidden = true;
    tab.append(badge);
  }

  function updateTimerBadge() {
    const badge = $('ovTimerBadge');
    if (!badge || typeof state === 'undefined' || !state || !Array.isArray(state.timers)) return;
    const now = Date.now();
    const count = state.timers.filter((item) => item && item.running && Number(item.endsAt) > now).length;
    badge.textContent = count ? String(count) : '';
    badge.hidden = !count;
    const tab = $('tab-timer');
    if (tab) tab.setAttribute('aria-label', count ? `Timer, ${count} running` : 'Timer');
  }

  /* Called right after timer changes, so the badge and title do not wait for the next beat. */
  function refreshTimerStatus() {
    updateTimerBadge();
    if (typeof updateWindowTitle === 'function') updateWindowTitle();
  }

  /* Quiet-hours chip in the title bar. */
  function refreshQuietChip() {
    const chip = $('ovQuietChip');
    if (!chip) return;
    try {
      const quiet = typeof settings !== 'undefined' && settings && settings.alerts && settings.alerts.quiet ? settings.alerts.quiet : null;
      const on = Boolean(quiet && typeof inQuietHours === 'function' && inQuietHours());
      chip.hidden = !on;
      if (!on) return;
      chip.textContent = '';
      chip.append(el('span', 'ov-quiet-full', `QUIET ${quiet.start}–${quiet.end}`), el('span', 'ov-quiet-short', 'QUIET'));
      chip.title = 'Quiet hours are on. Alerts stay silent and show in the app only.';
    } catch (err) {
      chip.hidden = true;
    }
  }

  function buildSettingsExtras() {
    const panel = $('panel-ui');
    if (!panel || $('ovUiExtras')) return;
    const box = el('div', 'group');
    box.id = 'ovUiExtras';
    box.append(el('div', 'group-title', 'Contrast and motion'));
    const row = el('div', 'ov-row-actions');
    const hc = el('button', 'btn', 'High contrast');
    hc.type = 'button';
    hc.id = 'ovHighContrast';
    if (!state.settings.ui) state.settings.ui = {};
    const savedHc = Boolean(state.settings.ui.highContrast || state.settings.highContrast);
    hc.setAttribute('aria-pressed', String(savedHc));
    const applyHc = (on) => {
      state.settings.ui.highContrast = Boolean(on);
      state.settings.highContrast = Boolean(on);
      document.body.classList.toggle('ov-high-contrast', Boolean(on));
      hc.setAttribute('aria-pressed', String(Boolean(on)));
      hc.classList.toggle('primary', Boolean(on));
      if (typeof save === 'function') save();
    };
    applyHc(savedHc);
    hc.addEventListener('click', () => applyHc(!state.settings.ui.highContrast));
    row.append(hc);
    box.append(row, el('p', 'hint', 'High contrast uses plain black and white with bright focus rings. Images are not changed.'));
    const test = el('p', 'hint');
    test.id = 'ovContrastTest';
    if (typeof OH.themeContrast === 'function') {
      const report = OH.themeContrast(state.settings.theme || {});
      test.textContent = contrastText(report);
      contrastWasOk = Boolean(report.passesAA);
    }
    box.append(test);
    panel.append(box);
  }

  function contrastText(report) {
    const lowest = Math.min(Number(report.text) || 0, Number(report.accent) || 0);
    return `Theme contrast: ${report.passesAA ? 'passes AA' : 'below AA'} (text ${report.text}:1, accent ${report.accent}:1, lowest ${lowest}:1).`;
  }

  let contrastWasOk = null;

  /* Called by applyTheme: updates the readout and warns only when a theme gets worse. */
  function refreshContrast(contrast) {
    let report = contrast;
    if (!report || typeof report !== 'object') {
      if (typeof OH.themeContrast !== 'function') return null;
      const theme = state.settings && state.settings.theme ? state.settings.theme : {};
      report = OH.themeContrast(theme);
    }
    const test = $('ovContrastTest');
    if (test) test.textContent = contrastText(report);
    if (contrastWasOk === true && !report.passesAA) {
      toast('This theme is now below AA contrast. Pick a darker or lighter accent.', 'bad');
    }
    contrastWasOk = Boolean(report.passesAA);
    return report;
  }

  /* Drawn icons switch (Settings → UI → Icons). */
  let syncIconSetting = null;
  function injectIconSetting() {
    const btn = $('drawnIconsToggle');
    if (!btn || btn.dataset.ovBound === '1') return;
    btn.dataset.ovBound = '1';
    if (!state.settings.ui) state.settings.ui = {};
    const sync = () => {
      const on = state.settings.ui.drawnIcons !== false;
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-pressed', String(on));
    };
    const refreshAll = () => {
      sync();
      refreshDndIcon();
      renderStudy();
      if (typeof renderChecklist === 'function') renderChecklist();
    };
    syncIconSetting = refreshAll;
    sync();
    btn.addEventListener('click', () => {
      state.settings.ui.drawnIcons = state.settings.ui.drawnIcons === false;
      refreshAll();
      if (typeof save === 'function') save();
    });
  }

  /* ---------- Settings search ---------- */

  const SETTINGS_PANELS = ['hub', 'sound', 'tones', 'alerts', 'ui', 'update', 'focus', 'bar', 'backups'];
  const settingsQueries = {};

  function settingText(node) {
    return String(node.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
  }

  function filterHide(el, hide, active) {
    if (el.dataset.ovOrigHidden === undefined) el.dataset.ovOrigHidden = el.hidden ? '1' : '0';
    const orig = el.dataset.ovOrigHidden === '1';
    el.hidden = active ? orig || hide : orig;
  }

  function filterSettingsPanel(panel, value) {
    const query = String(value || '').trim().toLowerCase();
    const active = Boolean(query);
    let total = 0;
    let shown = 0;
    const cards = Array.from(panel.querySelectorAll('.hub-card'));
    if (cards.length) {
      cards.forEach((card) => {
        const hit = !active || settingText(card).includes(query);
        filterHide(card, !hit, active);
        total += 1;
        if (hit) shown += 1;
      });
    } else {
      panel.querySelectorAll('.group').forEach((group) => {
        const rows = Array.from(group.querySelectorAll('.setting-row'));
        if (rows.length) {
          let any = false;
          rows.forEach((row) => {
            const hit = !active || settingText(row).includes(query);
            filterHide(row, !hit, active);
            total += 1;
            if (hit) {
              shown += 1;
              any = true;
            }
          });
          filterHide(group, !any, active);
        } else {
          const hit = !active || settingText(group).includes(query);
          filterHide(group, !hit, active);
          total += 1;
          if (hit) shown += 1;
        }
      });
      panel.querySelectorAll('.setting-row').forEach((row) => {
        if (row.closest('.group')) return;
        const hit = !active || settingText(row).includes(query);
        filterHide(row, !hit, active);
        total += 1;
        if (hit) shown += 1;
      });
    }
    const count = panel.querySelector('.ov-settings-count');
    if (count) count.textContent = active ? `${shown} of ${total} match` : '';
  }

  function injectSettingsSearch() {
    SETTINGS_PANELS.forEach((name) => {
      const panel = document.getElementById(`panel-${name}`);
      if (!panel || panel.querySelector('.ov-settings-search')) return;
      const wrap = el('div', 'ov-settings-search');
      const input = el('input', 'nt-mini-input');
      input.type = 'search';
      input.maxLength = 80;
      input.placeholder = 'Search settings…';
      input.setAttribute('aria-label', `Search ${name} settings`);
      input.value = settingsQueries[name] || '';
      const count = el('span', 'ov-settings-count');
      input.addEventListener('input', () => {
        /* Each panel keeps its own query, so switching tabs never leaves a stale filter. */
        settingsQueries[name] = input.value;
        filterSettingsPanel(panel, settingsQueries[name]);
      });
      wrap.append(input, count);
      panel.prepend(wrap);
      filterSettingsPanel(panel, input.value);
    });
  }

  /* Export only settings and look, without any notes or lists. */
  function injectSettingsOnlyButton() {
    const exportBtn = $('exportData');
    if (!exportBtn || $('ovExportSettingsOnly')) return;
    const btn = el('button', 'btn', 'Export settings only');
    btn.type = 'button';
    btn.id = 'ovExportSettingsOnly';
    btn.title = 'Save your settings and look, without notes or lists';
    btn.addEventListener('click', async () => {
      if (!window.OVERLAY || typeof OVERLAY.exportData !== 'function') {
        toast('Export works in the desktop app only. In a browser, use the backup export.', 'bad');
        return;
      }
      let text = '';
      try {
        text = JSON.stringify(OH.settingsOnly(state), null, 2);
      } catch (err) {
        text = '';
      }
      if (!text) {
        toast('Could not build the settings file.', 'bad');
        return;
      }
      const day = new Date().toISOString().slice(0, 10);
      try {
        const res = await OVERLAY.exportData({ name: `overlay-settings-${day}.json`, text });
        if (res && res.ok) toast(`Settings saved as ${res.name}.`, 'good');
        else if (res && res.canceled) toast('Export canceled.', 'info');
        else toast('Could not save the settings file.', 'bad');
      } catch (err) {
        toast('Could not save the settings file.', 'bad');
      }
    });
    if (exportBtn.parentElement) exportBtn.parentElement.insertBefore(btn, exportBtn.nextSibling);
  }

  /* ---------- Update panel and notice ---------- */

  const UPDATE_RELEASES_URL = 'https://github.com/naturefacts101-sys/SCP-Overlay/releases';
  const UPDATE_LOG_KEY = 'overlay_update_log';
  const UPDATE_DISMISS_KEY = 'overlay_update_dismissed';
  const UPDATE_SKIP_KEY = 'overlay_update_skip_version';
  let updateBridge = null;
  let updateInfo = {};
  let updateLog = loadUpdateLog();

  function loadUpdateLog() {
    try {
      const raw = JSON.parse(localStorage.getItem(UPDATE_LOG_KEY) || '[]');
      if (!Array.isArray(raw)) return [];
      return raw
        .filter((entry) => entry && Number.isFinite(Number(entry.at)) && typeof entry.text === 'string' && entry.text.trim())
        .slice(0, 40)
        .map((entry) => ({ at: Number(entry.at), text: entry.text.replace(/\s+/g, ' ').trim().slice(0, 160) }));
    } catch (err) {
      return [];
    }
  }

  function saveUpdateLog() {
    try {
      localStorage.setItem(UPDATE_LOG_KEY, JSON.stringify(updateLog.slice(0, 40)));
    } catch (err) {
      /* storage may be full */
    }
  }

  function updateLogTime(ms) {
    const date = new Date(Number(ms) || 0);
    if (Number.isNaN(date.getTime())) return '';
    try {
      return date.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    } catch (err) {
      return date.toISOString().slice(0, 16).replace('T', ' ');
    }
  }

  function renderUpdateLog() {
    const list = $('ovUpdateLog');
    if (!list) return;
    list.innerHTML = '';
    if (!updateLog.length) {
      list.append(el('li', 'tool-empty', 'No update checks yet.'));
      return;
    }
    updateLog.forEach((entry) => {
      const li = el('li', 'ov-update-log-row');
      const time = el('time', 'ov-update-log-time', updateLogTime(entry.at));
      if (Number.isFinite(entry.at)) time.dateTime = new Date(entry.at).toISOString();
      li.append(time, el('span', 'ov-update-log-text', entry.text));
      list.append(li);
    });
  }

  function logUpdate(text) {
    const clean = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 160);
    if (!clean) return;
    updateLog.unshift({ at: Date.now(), text: clean });
    if (updateLog.length > 40) updateLog.length = 40;
    saveUpdateLog();
    renderUpdateLog();
  }

  function noticeKey(info) {
    return `${info.state}:${info.latest || ''}`;
  }

  function dismissedNotice() {
    try {
      return localStorage.getItem(UPDATE_DISMISS_KEY) || '';
    } catch (err) {
      return '';
    }
  }

  function skippedUpdateVersion() {
    try {
      return typeof OH.normalizeSkipVersion === 'function' ? OH.normalizeSkipVersion(localStorage.getItem(UPDATE_SKIP_KEY) || '') : '';
    } catch (err) {
      return '';
    }
  }

  function setSkippedUpdateVersion(version) {
    try {
      const clean = typeof OH.normalizeSkipVersion === 'function' ? OH.normalizeSkipVersion(version) : '';
      if (clean) localStorage.setItem(UPDATE_SKIP_KEY, clean);
      else localStorage.removeItem(UPDATE_SKIP_KEY);
    } catch (err) {
      /* storage may be full */
    }
  }

  function syncUpdateSkipUi(info) {
    const skipBtn = $('ovUpdateSkip');
    const unskipBtn = $('ovUpdateUnskip');
    const hint = $('ovUpdateSkipHint');
    const data = info && typeof info === 'object' ? info : {};
    const skipped = skippedUpdateVersion();
    const latest = typeof OH.normalizeSkipVersion === 'function' ? OH.normalizeSkipVersion(data.latest) : '';
    const canSkip = Boolean(latest && (data.state === 'available' || data.state === 'downloaded'));
    if (skipBtn) {
      skipBtn.hidden = !canSkip || skipped === latest;
      skipBtn.disabled = !updateBridge;
      skipBtn.title = latest ? `Hide the update notice for ${latest}. A newer version still shows.` : 'Hide the update notice for this version.';
    }
    if (unskipBtn) unskipBtn.hidden = !skipped;
    if (hint) {
      hint.hidden = !skipped;
      hint.textContent = skipped ? `Version ${skipped} is skipped. The update notice stays hidden for it.` : '';
    }
  }

  function updateApi() {
    const bridge = typeof OVERLAY !== 'undefined' && OVERLAY ? OVERLAY : null;
    return bridge && bridge.updates && typeof bridge.updates.status === 'function' ? bridge.updates : null;
  }

  function latestText(info) {
    switch (info.state) {
      case 'checking':
        return 'Checking…';
      case 'available':
      case 'downloading':
      case 'downloaded':
        return info.latest ? `v${info.latest}` : 'Unknown';
      case 'latest':
        return info.latest || info.current ? `v${info.latest || info.current} (up to date)` : 'Up to date';
      case 'error':
        return info.phase === 'download' && info.latest ? `v${info.latest}` : 'Could not check';
      case 'disabled':
        return '—';
      default:
        return 'Not checked yet';
    }
  }

  function refreshUpdateNotice() {
    const box = $('ovUpdateNotice');
    if (!box) return;
    const info = updateInfo;
    const skipped = typeof OH.shouldSkipUpdate === 'function' && OH.shouldSkipUpdate(info, skippedUpdateVersion());
    const show = Boolean(updateBridge) && (info.state === 'available' || info.state === 'downloaded') && dismissedNotice() !== noticeKey(info) && !skipped;
    if (!show) {
      box.hidden = true;
      return;
    }
    const name = info.latest ? `Overlay ${info.latest}` : 'An update';
    const text = $('ovUpdateNoticeText');
    if (text) text.textContent = info.state === 'available' ? `${name} is available.` : `${name} is ready to install.`;
    const go = $('ovUpdateNoticeGo');
    if (go) {
      go.hidden = false;
      go.disabled = false;
      go.textContent = info.state === 'available' ? 'Update' : 'Restart and install';
    }
    box.hidden = false;
  }

  function applyUpdateStatus(raw) {
    const prev = updateInfo;
    const info = typeof OH.normalizeUpdateInfo === 'function' ? OH.normalizeUpdateInfo(raw, APP_VERSION_FALLBACK) : raw && typeof raw === 'object' ? raw : {};
    if (info.state === 'error') {
      const downloading = prev.state === 'downloading' || prev.phase === 'download';
      info.phase = downloading ? 'download' : '';
      if (downloading && !info.latest && prev.latest) info.latest = prev.latest;
    }
    updateInfo = info;
    const line = $('ovUpdateStatus');
    if (line) line.textContent = typeof OH.updateStatusText === 'function' ? OH.updateStatusText(info, APP_VERSION_FALLBACK) : '';
    const group = $('ovUpdateGroup');
    if (group) group.dataset.updateState = String(info.state || '');
    const currentEl = $('ovUpdateCurrent');
    if (currentEl) currentEl.textContent = `v${info.current || window.OVERLAY_VERSION || window.APP_VERSION || APP_VERSION_FALLBACK}`;
    const latestEl = $('ovUpdateLatest');
    if (latestEl) latestEl.textContent = latestText(info);
    const busy = info.state === 'checking' || info.state === 'downloading';
    const checkBtn = $('ovUpdateCheck');
    if (checkBtn) {
      checkBtn.disabled = !updateBridge || busy;
      checkBtn.textContent = info.state === 'checking' ? 'Checking…' : 'Check for updates';
    }
    const dl = $('ovUpdateDownload');
    if (dl) {
      const canDownload = info.state === 'available' || (info.state === 'error' && info.phase === 'download' && Boolean(info.latest));
      dl.hidden = !canDownload;
      dl.disabled = !updateBridge;
      dl.textContent = info.state === 'error' ? 'Retry download' : 'Download update';
    }
    const inst = $('ovUpdateInstall');
    if (inst) {
      inst.hidden = info.state !== 'downloaded';
      if (info.state !== 'downloaded') inst.disabled = false;
    }
    const hint = $('ovUpdateHint');
    if (hint) hint.hidden = !updateBridge;
    if (updateBridge && typeof OH.updateLogLine === 'function') {
      const entry = OH.updateLogLine(prev, info);
      if (entry) logUpdate(entry);
    }
    syncUpdateSkipUi(info);
    refreshUpdateNotice();
  }

  async function runUpdateAction(kind) {
    const bridge = updateBridge;
    if (!bridge) {
      toast('Updates work in the installed desktop app only.', 'bad');
      return null;
    }
    if (kind === 'install') logUpdate(`Installing ${updateInfo.latest || 'the update'}. Overlay will restart.`);
    let reply = null;
    if (kind === 'download' && updateInfo.state === 'error') {
      /* After a failed download, ask GitHub again first: the updater needs the available state. */
      let checkReply = null;
      try {
        checkReply = await bridge.check();
      } catch (err) {
        checkReply = null;
      }
      if (!checkReply) {
        applyUpdateStatus({ state: 'error', message: updateInfo.message || '' });
        toast('The update did not work. Try again later.', 'bad');
        return null;
      }
      if (checkReply.status) applyUpdateStatus(checkReply.status);
      if (updateInfo.state !== 'available') {
        if (checkReply.ok === false) toast('The update did not work. Try again later.', 'bad');
        return checkReply;
      }
    }
    try {
      reply = await bridge[kind]();
    } catch (err) {
      reply = null;
    }
    if (!reply) {
      applyUpdateStatus({ state: 'error' });
      return null;
    }
    if (reply.status) applyUpdateStatus(reply.status);
    if (reply.ok === false) {
      const why = String(reply.error || '');
      if (why === 'dev') toast('Updates work in the installed desktop app only.', 'bad');
      else if (why === 'portable') toast('The portable app does not update itself. Use the Releases page.', 'bad');
      else if (why === 'missing') toast('The updater is not part of this build.', 'bad');
      else if (why === 'not-ready') toast('The update is not downloaded yet.', 'bad');
      else if (why === 'check' || why === 'download') toast('The update did not work. Try again later.', 'bad');
    }
    return reply;
  }

  async function openUpdateReleases() {
    const bridge = typeof OVERLAY !== 'undefined' && OVERLAY ? OVERLAY : null;
    if (bridge && typeof bridge.openLink === 'function') {
      try {
        const res = await bridge.openLink({ url: UPDATE_RELEASES_URL });
        if (res && res.ok) return;
      } catch (err) {
        /* fall back below */
      }
    }
    try {
      window.open(UPDATE_RELEASES_URL, '_blank', 'noopener');
    } catch (err) {
      /* no browser to open */
    }
  }

  async function onNoticeUpdate() {
    const go = $('ovUpdateNoticeGo');
    if (!go || go.disabled) return;
    if (updateInfo.state === 'available') {
      go.disabled = true;
      const reply = await runUpdateAction('download');
      if (!reply || reply.ok === false) go.disabled = false;
      return;
    }
    if (updateInfo.state === 'downloaded') {
      go.disabled = true;
      const reply = await runUpdateAction('install');
      if (reply && reply.ok) toast('Restarting Overlay to install the update…', 'good');
      else go.disabled = false;
    }
  }

  function dismissUpdateNotice() {
    try {
      localStorage.setItem(UPDATE_DISMISS_KEY, noticeKey(updateInfo));
    } catch (err) {
      /* storage may be full */
    }
    const box = $('ovUpdateNotice');
    if (box) box.hidden = true;
  }

  function injectUpdateControls() {
    const host = $('ovUpdateHost');
    if (!host || $('ovUpdateGroup')) return;
    updateBridge = updateApi();
    const box = el('div', 'group');
    box.id = 'ovUpdateGroup';
    box.append(el('div', 'group-title', 'Version'));
    const facts = el('div', 'ov-update-facts');
    const fact = (label, id) => {
      const row = el('div', 'ov-update-fact');
      row.append(el('span', 'ov-update-fact-label', label));
      const val = el('b', 'ov-update-fact-value', '—');
      val.id = id;
      row.append(val);
      return row;
    };
    facts.append(fact('Installed', 'ovUpdateCurrent'), fact('Latest on GitHub', 'ovUpdateLatest'));
    box.append(facts);
    const line = el('p', 'setting-hint ov-update-status', '');
    line.id = 'ovUpdateStatus';
    line.setAttribute('role', 'status');
    line.setAttribute('aria-live', 'polite');
    const row = el('div', 'ov-row-actions');
    const checkBtn = el('button', 'btn', 'Check for updates');
    checkBtn.type = 'button';
    checkBtn.id = 'ovUpdateCheck';
    const dlBtn = el('button', 'btn', 'Download update');
    dlBtn.type = 'button';
    dlBtn.id = 'ovUpdateDownload';
    dlBtn.hidden = true;
    const installBtn = el('button', 'btn primary', 'Restart and install');
    installBtn.type = 'button';
    installBtn.id = 'ovUpdateInstall';
    installBtn.hidden = true;
    const releasesBtn = el('button', 'btn', 'Releases page');
    releasesBtn.type = 'button';
    releasesBtn.id = 'ovUpdateReleases';
    releasesBtn.title = 'Open the GitHub releases page';
    row.append(checkBtn, dlBtn, installBtn, releasesBtn);
    const skipRow = el('div', 'ov-row-actions');
    const skipBtn = el('button', 'btn slim', 'Skip this version');
    skipBtn.type = 'button';
    skipBtn.id = 'ovUpdateSkip';
    skipBtn.hidden = true;
    skipBtn.title = 'Hide the update notice for this version. A newer version still shows.';
    const unskipBtn = el('button', 'btn slim', 'Unskip version');
    unskipBtn.type = 'button';
    unskipBtn.id = 'ovUpdateUnskip';
    unskipBtn.hidden = true;
    unskipBtn.title = 'Show the update notice for the skipped version again.';
    skipRow.append(skipBtn, unskipBtn);
    const skipHint = el('p', 'setting-hint', '');
    skipHint.id = 'ovUpdateSkipHint';
    skipHint.hidden = true;
    box.append(line, row, skipRow, skipHint);
    const hint = el('p', 'hint', 'Updates come from GitHub. Your notes, timers and settings are kept.');
    hint.id = 'ovUpdateHint';
    box.append(hint);
    const logGroup = el('div', 'group');
    logGroup.id = 'ovUpdateLogGroup';
    logGroup.append(el('div', 'group-title', 'Update log'));
    const logList = el('ul', 'ov-update-log');
    logList.id = 'ovUpdateLog';
    logGroup.append(logList);
    host.append(box, logGroup);
    checkBtn.addEventListener('click', () => runUpdateAction('check'));
    dlBtn.addEventListener('click', () => runUpdateAction('download'));
    installBtn.addEventListener('click', async () => {
      installBtn.disabled = true;
      const reply = await runUpdateAction('install');
      if (reply && reply.ok) toast('Restarting Overlay to install the update…', 'good');
      else installBtn.disabled = false;
    });
    releasesBtn.addEventListener('click', openUpdateReleases);
    skipBtn.addEventListener('click', () => {
      const latest = typeof OH.normalizeSkipVersion === 'function' ? OH.normalizeSkipVersion(updateInfo.latest || '') : '';
      if (!latest) return;
      setSkippedUpdateVersion(latest);
      logUpdate(`Version ${latest} skipped. The notice stays hidden for it.`);
      syncUpdateSkipUi(updateInfo);
      refreshUpdateNotice();
      toast(`Skipped version ${latest}.`, '');
    });
    unskipBtn.addEventListener('click', () => {
      const skipped = skippedUpdateVersion();
      setSkippedUpdateVersion('');
      logUpdate(`Version ${skipped || 'The skipped version'} is no longer skipped.`);
      syncUpdateSkipUi(updateInfo);
      refreshUpdateNotice();
      toast(skipped ? `Version ${skipped} is no longer skipped.` : 'Nothing is skipped.', '');
    });
    const noticeGo = $('ovUpdateNoticeGo');
    if (noticeGo) noticeGo.addEventListener('click', onNoticeUpdate);
    const noticeX = $('ovUpdateNoticeDismiss');
    if (noticeX) noticeX.addEventListener('click', dismissUpdateNotice);
    renderUpdateLog();
    if (updateBridge) {
      applyUpdateStatus({ state: 'idle', current: APP_VERSION_FALLBACK });
      if (typeof updateBridge.onStatus === 'function') updateBridge.onStatus((status) => applyUpdateStatus(status));
      updateBridge
        .status()
        .then((reply) => {
          if (reply && reply.status) applyUpdateStatus(reply.status);
          else if (reply && reply.state) applyUpdateStatus(reply);
        })
        .catch(() => {
          applyUpdateStatus({ state: 'disabled', message: 'missing' });
        });
    } else {
      applyUpdateStatus({ state: 'disabled', message: 'browser' });
    }
  }

  function openUpdatePanel() {
    if (typeof setTab === 'function') setTab('update');
  }

  function checkForUpdates() {
    openUpdatePanel();
    if (!updateBridge) {
      toast('Updates work in the installed desktop app only.', 'bad');
      return;
    }
    const btn = $('ovUpdateCheck');
    if (btn) {
      if (!btn.disabled) btn.click();
      return;
    }
    runUpdateAction('check');
  }

  /* ---------- Init ---------- */

  function applySelectionColors() {
    try {
      const accent = state.settings && state.settings.theme && state.settings.theme.accent;
      const colors = OH.selectionColors(accent || '#e8ecf1');
      document.documentElement.style.setProperty('--ov-sel-bg', colors.background);
      document.documentElement.style.setProperty('--ov-sel-fg', colors.color);
    } catch (err) {
      /* selection colours are optional */
    }
  }

  function initOverhaul() {
    buildNotesBar();
    applySelectionColors();
    window.addEventListener('error', (event) => {
      toast('Something went wrong. The error log has the details.', 'bad');
      if (typeof reportError === 'function') reportError('ui', event.error || event.message || 'error');
    });
    window.addEventListener('unhandledrejection', (event) => {
      toast('A background action failed. Try again.', 'bad');
      if (typeof reportError === 'function') reportError('promise', event.reason || 'rejected');
    });
    const osReduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
    if (osReduce && osReduce.matches) {
      document.documentElement.dataset.osReducedMotion = 'true';
    }
    buildTopButtons();
    buildFooter();
    buildSettingsExtras();
    injectSettingsOnlyButton();
    injectIconSetting();
    injectUpdateControls();
    injectSettingsSearch();
    const studyHost = $('studyBody');
    if (studyHost) renderStudy();

    const notesHost = $('notesCardHost');
    if (notesHost && typeof MutationObserver === 'function') {
      const observer = new MutationObserver(() => updateNotesBar());
      observer.observe(notesHost, { childList: true, subtree: true, characterData: true });
    }
    const notesPanel = $('panel-notes');
    if (notesPanel && typeof MutationObserver === 'function') {
      const panelObserver = new MutationObserver(() => updateNotesBar());
      panelObserver.observe(notesPanel, { attributes: true, attributeFilter: ['hidden'] });
    }
    const notesBig = $('notesBig');
    if (notesBig && typeof MutationObserver === 'function') {
      const bigObserver = new MutationObserver(() => injectBigTools());
      bigObserver.observe(notesBig, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
    }
    updateNotesBar();

    if (window.__overlayLoadRecovered) {
      toast('Saved data was damaged. Overlay started with clean data. A copy of the damaged text is kept in storage.', 'bad');
      window.__overlayLoadRecovered = false;
    }
    window.addEventListener('beforeunload', stopNoise);
  }

  window.OverlayOverhaulUI = {
    init: initOverhaul,
    renderStudy,
    toast,
    openGlobalSearch: openGlobalSearchModal,
    openTrash: openTrashModal,
    openHealth: openHealthModal,
    openBacklinks: openBacklinksModal,
    openFindReplace: openFindReplaceModal,
    refreshContrast,
    usedMediaIds,
    checkForUpdates,
    openUpdatePanel,
    iconsDrawn: drawnIconsOn,
    refreshIconSetting: () => {
      if (syncIconSetting) syncIconSetting();
    },
    refreshQuietChip,
    refreshTimerStatus,
  };
})();
