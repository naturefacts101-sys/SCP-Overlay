'use strict';

/* 2.23 Good/Great Notes add-ons (all ideas with under 25% overlap).
   Runs after app.js. Side data lives in localStorage side tables:
   overlay_ideas_v1_notes_aliases, overlay_ideas_v1_notes_smart_folders,
   overlay_ideas_v1_notes_daily. Pure helpers are exported on
   window.OverlayIdeasNotes for tests. No DOM work runs without document. */
(function () {
  const OI = typeof window !== 'undefined' ? window.OverlayIdeasKit : null;
  const NAME = 'notes';
  const API = {};

  const hasOI = () => Boolean(OI);
  const read = (key, fallback) => (hasOI() ? OI.read(`${NAME}_${key}`, fallback) : fallback);
  const write = (key, value) => (hasOI() ? OI.write(`${NAME}_${key}`, value) : false);
  const noteMd = () => (typeof window !== 'undefined' && window.NotesMd ? window.NotesMd : null);
  const status = (text, kind, transient) => {
    try {
      if (typeof window.setNotesStatus === 'function') window.setNotesStatus(text, kind || '', transient ? { transient: true } : undefined);
    } catch (err) {
      /* status is optional */
    }
  };
  const list = () => (typeof state !== 'undefined' && state && Array.isArray(state.notes) ? state.notes : []);

  /* ---------- pure helpers ---------- */

  API.parseAliases = function (input) {
    const md = noteMd();
    if (md && typeof md.normalizeAliasList === 'function') return md.normalizeAliasList(input);
    const raw = Array.isArray(input) ? input : String(input == null ? '' : input).split(/[,\n]/);
    const out = [];
    const seen = new Set();
    raw.forEach((part) => {
      const alias = String(part == null ? '' : part).replace(/\s+/g, ' ').trim().slice(0, 40);
      if (!alias) return;
      const key = alias.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      out.push(alias);
    });
    return out.slice(0, 12);
  };

  API.toggleTagInQuery = function (query, tag) {
    const m = /^#?([A-Za-z][A-Za-z0-9_-]{0,30})$/.exec(String(tag == null ? '' : tag).trim());
    if (!m) return String(query == null ? '' : query);
    const name = m[1].toLowerCase();
    const tokens = String(query == null ? '' : query).trim().split(/\s+/).filter(Boolean);
    let found = false;
    const keep = [];
    tokens.forEach((tok) => {
      const tm = /^tag:(.*)$/i.exec(tok);
      if (tm && tm[1].replace(/^#/, '').trim().toLowerCase() === name) {
        found = true;
        return;
      }
      keep.push(tok);
    });
    if (!found) keep.push(`tag:${name}`);
    return keep.join(' ').slice(0, 60);
  };

  API.dataUrlBytes = function (url) {
    const s = String(url == null ? '' : url);
    const comma = s.indexOf(',');
    if (comma < 0) return 0;
    const head = s.slice(0, comma);
    const body = s.slice(comma + 1);
    if (/;base64/i.test(head)) {
      const clean = body.replace(/\s+/g, '');
      const pad = (clean.match(/=+$/) || [''])[0].length;
      return Math.max(0, Math.floor((clean.length * 3) / 4) - pad);
    }
    try {
      return decodeURIComponent(body).length;
    } catch (err) {
      return body.length;
    }
  };

  API.formatBytes = function (n) {
    const v = Math.max(0, Number(n) || 0);
    if (v < 1024) return `${Math.round(v)} B`;
    if (v < 1048576) return `${(v / 1024).toFixed(1)} KB`;
    return `${(v / 1048576).toFixed(2)} MB`;
  };

  /* Split one text block at a line and column. before keeps the start. */
  API.splitBlockText = function (text, line, col) {
    const lines = String(text == null ? '' : text).replace(/\r\n?/g, '\n').split('\n');
    const li = Math.min(Math.max(0, Math.floor(Number(line) || 0)), lines.length - 1);
    const raw = lines[li] == null ? '' : lines[li];
    const ci = Math.min(Math.max(0, Math.floor(Number(col) || 0)), raw.length);
    const before = lines.slice(0, li).concat([raw.slice(0, ci)]).join('\n').replace(/\s+$/, '');
    const after = [raw.slice(ci)].concat(lines.slice(li + 1)).join('\n').replace(/^\n+/, '').replace(/\s+$/, '');
    return { before, after };
  };

  API.cloneBlocksWithNewIds = function (blocks, idFn) {
    const makeId = typeof idFn === 'function' ? idFn : () => (hasOI() ? OI.uid('blk') : `blk-${Math.random().toString(36).slice(2, 9)}`);
    const walk = (items, depth) => (Array.isArray(items) ? items : [])
      .filter((block) => block && typeof block === 'object')
      .map((block) => {
        const copy = JSON.parse(JSON.stringify(block));
        copy.id = makeId();
        if (Array.isArray(copy.blocks) && depth < 12) copy.blocks = walk(copy.blocks, depth + 1);
        if (Array.isArray(copy.columns) && depth < 12) {
          copy.columns = copy.columns.map((col) => Object.assign({}, col, { blocks: walk(col && col.blocks, depth + 1) }));
        }
        return copy;
      });
    return walk(blocks, 0);
  };

  /* Blocks after merging sourceBlocks into targetBlocks. Source blocks get
     new ids, and the source title becomes a heading. */
  API.mergedBlocks = function (targetBlocks, sourceTitle, sourceBlocks, idFn) {
    const makeId = typeof idFn === 'function' ? idFn : () => (hasOI() ? OI.uid('blk') : `blk-${Math.random().toString(36).slice(2, 9)}`);
    const target = Array.isArray(targetBlocks) ? targetBlocks.slice() : [];
    const source = Array.isArray(sourceBlocks) ? sourceBlocks : [];
    const cloned = API.cloneBlocksWithNewIds(source, makeId);
    const heading = String(sourceTitle == null ? '' : sourceTitle).trim();
    const hasContent = target.some((block) => block && (block.type !== 'text' || String(block.text || '').trim()));
    const out = target.slice();
    if (hasContent) {
      out.push({ id: makeId(), type: 'text', text: `---\n\n## ${heading || 'Merged note'}`, htmlOk: false, size: 0 });
    } else if (heading && cloned.length) {
      out.push({ id: makeId(), type: 'text', text: `## ${heading}`, htmlOk: false, size: 0 });
    }
    return out.concat(cloned);
  };

  API.bulkMovePlan = function (notes, selectedIds, targetFolderId, folderExists) {
    const items = Array.isArray(notes) ? notes : [];
    const exists = typeof folderExists === 'function' ? folderExists(targetFolderId) : Boolean(targetFolderId);
    const target = targetFolderId && exists ? targetFolderId : null;
    const move = [];
    const same = [];
    const missing = [];
    const seen = new Set();
    (Array.isArray(selectedIds) ? selectedIds : []).forEach((id) => {
      if (!id || seen.has(id)) return;
      seen.add(id);
      const note = items.find((entry) => entry && entry.id === id);
      if (!note) {
        missing.push(id);
        return;
      }
      if ((note.folderId || null) === target) same.push(id);
      else move.push(id);
    });
    return { target, move, same, missing };
  };

  API.dayKey = function (date) {
    const d = date instanceof Date ? date : new Date(date == null ? Date.now() : date);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  API.dailyNoteTitle = function (date) {
    return `Daily note ${API.dayKey(date)}`;
  };

  API.cleanSmartFolderName = function (name) {
    return String(name == null ? '' : name).replace(/\s+/g, ' ').trim().slice(0, 40);
  };

  API.suggestSmartFolderName = function (query) {
    const text = String(query == null ? '' : query).replace(/tag:/gi, '#').replace(/folder:/gi, '').replace(/\s+/g, ' ').trim();
    if (!text) return 'Smart folder';
    return text.charAt(0).toUpperCase() + text.slice(1);
  };

  /* ---------- side tables ---------- */

  API.aliases = function () {
    const raw = read('aliases', {});
    const out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    Object.keys(raw).forEach((noteId) => {
      const clean = API.parseAliases(raw[noteId]);
      if (clean.length) out[noteId] = clean;
    });
    return out;
  };

  API.aliasesForNote = function (noteId) {
    const map = API.aliases();
    return noteId && Array.isArray(map[noteId]) ? map[noteId].slice() : [];
  };

  API.setAliases = function (noteId, input) {
    if (!noteId) return [];
    const map = API.aliases();
    const clean = API.parseAliases(input);
    if (clean.length) map[noteId] = clean;
    else delete map[noteId];
    write('aliases', map);
    return clean;
  };

  API.smartFolders = function () {
    const raw = read('smart_folders', []);
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((entry) => entry && typeof entry === 'object' && entry.id && entry.name && entry.query)
      .map((entry) => ({ id: String(entry.id), name: API.cleanSmartFolderName(entry.name), query: String(entry.query).slice(0, 60) }))
      .filter((entry) => entry.name && entry.query);
  };

  API.removeSmartFolder = function (id) {
    const next = API.smartFolders().filter((entry) => entry.id !== id);
    write('smart_folders', next);
    return next;
  };

  API.dailyNotes = function () {
    const raw = read('daily', {});
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  };

  API.markDailyNote = function (dayKey, noteId) {
    const map = API.dailyNotes();
    if (dayKey && noteId) map[dayKey] = noteId;
    write('daily', map);
  };

  /* ---------- lightbox for image blocks ---------- */

  API.openLightbox = function (note, block, canvas) {
    if (typeof document === 'undefined' || !OI) return;
    const prevFocus = document.activeElement;
    const back = OI.el('div', 'oi-notes-lightbox');
    back.setAttribute('role', 'dialog');
    back.setAttribute('aria-modal', 'true');
    back.setAttribute('aria-label', `Image zoom: ${block && (block.alt || block.name) ? block.alt || block.name : 'Note image'}`);
    const img = OI.el('img', 'oi-notes-lightbox-img');
    img.alt = (block && (block.alt || block.name)) || 'Note image';
    const bar = OI.el('div', 'oi-notes-lightbox-bar');
    const cap = OI.el('span', 'oi-notes-lightbox-cap', (block && (block.caption || block.alt || block.name)) || '');
    const closeBtn = OI.el('button', 'oi-btn primary', 'Close');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', 'Close image zoom');
    bar.append(cap, closeBtn);
    back.append(img, bar);
    const onKey = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        close();
      }
    };
    const close = () => {
      document.removeEventListener('keydown', onKey, true);
      if (back.parentElement) back.remove();
      if (prevFocus && prevFocus.isConnected && typeof prevFocus.focus === 'function') {
        try {
          prevFocus.focus({ preventScroll: true });
        } catch (err) {
          /* focus is optional */
        }
      }
    };
    closeBtn.addEventListener('click', close);
    back.addEventListener('click', (event) => {
      if (event.target === back) close();
    });
    document.addEventListener('keydown', onKey, true);
    let src = '';
    try {
      if (canvas && typeof canvas.toDataURL === 'function') src = canvas.toDataURL('image/png');
    } catch (err) {
      src = '';
    }
    if (src) img.src = src;
    else img.alt = 'Image could not be shown';
    document.body.append(back);
    try {
      closeBtn.focus();
    } catch (err) {
      /* focus is optional */
    }
    if (!src && block && block.mediaId && typeof loadNoteMedia === 'function') {
      Promise.resolve(loadNoteMedia(block.mediaId))
        .then((url) => {
          if (url && img.isConnected) img.src = url;
        })
        .catch(() => {});
    }
  };

  /* ---------- image size in the editor meta ---------- */

  API.updateImageSize = function (root, note) {
    const slot = root && root.querySelector ? root.querySelector('[data-role="imageSize"]') : null;
    if (!slot || !note) return Promise.resolve();
    let ids = [];
    try {
      if (typeof collectNoteMediaIds === 'function') ids = Array.from(collectNoteMediaIds([note]));
    } catch (err) {
      ids = [];
    }
    if (!ids.length) {
      slot.textContent = 'No images';
      slot.title = 'This note has no images';
      return Promise.resolve();
    }
    const noun = ids.length === 1 ? 'image' : 'images';
    slot.textContent = `${ids.length} ${noun} · …`;
    slot.title = 'Loading image sizes…';
    return Promise.all(
      ids.map((id) =>
        Promise.resolve()
          .then(() => (typeof loadNoteMedia === 'function' ? loadNoteMedia(id) : ''))
          .then((url) => ({ ok: Boolean(url), bytes: API.dataUrlBytes(url) }))
          .catch(() => ({ ok: false, bytes: 0 }))
      )
    ).then((results) => {
      if (!slot.isConnected) return;
      const loaded = results.filter((entry) => entry.ok).length;
      const bytes = results.reduce((total, entry) => total + entry.bytes, 0);
      slot.textContent = `${ids.length} ${noun}${loaded ? ` · ${API.formatBytes(bytes)}` : ''}`;
      slot.title = loaded === ids.length
        ? `Total image size in this note: ${API.formatBytes(bytes)}`
        : `Image size for ${loaded} of ${ids.length} images: ${API.formatBytes(bytes)}`;
    });
  };

  /* ---------- chips above the note cards and in the Big view sidebar ---------- */

  function allTagsWithCounts() {
    const counts = new Map();
    list().forEach((note) => {
      let tags = [];
      try {
        tags = typeof noteTags === 'function' ? noteTags(note) : [];
      } catch (err) {
        tags = [];
      }
      tags.forEach((tag) => counts.set(tag, (counts.get(tag) || 0) + 1));
    });
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }

  function currentQuery() {
    try {
      return String(typeof noteFilter !== 'undefined' ? noteFilter : '').trim();
    } catch (err) {
      return '';
    }
  }

  function activeTags() {
    const md = noteMd();
    const q = currentQuery();
    if (!q || !md || typeof md.noteSearchQuery !== 'function') return new Set();
    return new Set(md.noteSearchQuery(q).tags || []);
  }

  function chipsHtml(compact) {
    const saved = API.smartFolders();
    const tags = allTagsWithCounts();
    const q = currentQuery().toLowerCase();
    if (!saved.length && !tags.length) return '';
    const parts = [];
    if (saved.length) {
      parts.push('<span class="oi-notes-chipgroup"><span class="oi-notes-chiplabel">Smart</span>');
      saved.forEach((sf) => {
        const on = q && q === sf.query.trim().toLowerCase();
        parts.push(
          `<span class="oi-notes-chipwrap"><button type="button" class="oi-chip${on ? ' on' : ''}" data-oi-smart="${OI.esc(sf.id)}" title="Saved search: ${OI.esc(sf.query)}">★ ${OI.esc(sf.name)}</button>` +
            `<button type="button" class="oi-notes-chipx" data-oi-smart-del="${OI.esc(sf.id)}" aria-label="Remove smart folder ${OI.esc(sf.name)}" title="Remove smart folder">×</button></span>`
        );
      });
      parts.push('</span>');
    }
    if (tags.length) {
      const active = activeTags();
      parts.push('<span class="oi-notes-chipgroup"><span class="oi-notes-chiplabel">Tags</span>');
      tags.forEach(([tag, count]) => {
        parts.push(
          `<button type="button" class="oi-chip${active.has(tag) ? ' on' : ''}" data-oi-tag="${OI.esc(tag)}" aria-pressed="${active.has(tag) ? 'true' : 'false'}" title="Show notes tagged #${OI.esc(tag)}">#${OI.esc(tag)}<span class="oi-notes-chipcount">${count}</span></button>`
        );
      });
      parts.push('<button type="button" class="oi-chip oi-notes-tagmanage" data-oi-rename-tag title="Rename a tag in every note">✎ Rename tag</button>');
      parts.push('</span>');
    }
    void compact;
    return parts.join('');
  }

  function renderNoteTopChips() {
    if (typeof document === 'undefined' || !OI) return;
    ['noteSmartChips', 'noteTagChips', 'noteSideChips'].forEach((id) => {
      const box = OI.byId(id);
      if (!box) return;
      const html = chipsHtml(id === 'noteSideChips');
      box.innerHTML = html;
      box.hidden = !html;
    });
  }
  window.renderNoteTopChips = renderNoteTopChips;

  function applyNoteFilterValue(query) {
    const next = String(query == null ? '' : query).slice(0, 60);
    try {
      noteFilter = next;
    } catch (err) {
      return;
    }
    const cardInput = OI.byId('filterNotes');
    if (cardInput && document.activeElement !== cardInput) cardInput.value = next;
    const sideInput = OI.byId('noteSideSearch');
    if (sideInput && document.activeElement !== sideInput) sideInput.value = next;
    if (typeof renderNotes === 'function') renderNotes();
  }
  window.applyNoteFilterValue = applyNoteFilterValue;

  function saveCurrentSearchAsSmartFolder() {
    const query = currentQuery().slice(0, 60);
    if (!query) {
      status('Type a search first, then save it as a smart folder.', '');
      return;
    }
    if (typeof notePrompt !== 'function') return;
    notePrompt('Save smart folder', API.suggestSmartFolderName(query), (value) => {
      const name = API.cleanSmartFolderName(value);
      if (!name) return;
      const folder = { id: OI.uid('sf'), name, query };
      const next = API.smartFolders().filter((entry) => entry.name.toLowerCase() !== name.toLowerCase());
      next.push(folder);
      write('smart_folders', next);
      renderNoteTopChips();
      status(`Smart folder "${name}" saved.`, 'good', true);
    });
  }
  window.saveCurrentSearchAsSmartFolder = saveCurrentSearchAsSmartFolder;

  /* ---------- bulk select and move on the card list ---------- */

  const picked = new Set();

  function updateBulkBar() {
    if (typeof document === 'undefined' || !OI) return;
    let bar = OI.byId('oiNotesBulkBar');
    const host = OI.byId('notesCardHost');
    if (!host) {
      if (bar) bar.remove();
      return;
    }
    if (picked.size) {
      if (!bar || !bar.isConnected) {
        bar = OI.el('div', 'oi-notes-bulkbar');
        bar.id = 'oiNotesBulkBar';
        bar.setAttribute('role', 'region');
        bar.setAttribute('aria-label', 'Selected notes');
        host.insertBefore(bar, OI.byId('notesCardList') || null);
      }
      bar.innerHTML =
        `<span class="oi-notes-bulkinfo" data-role="bulkCount">${picked.size} ${picked.size === 1 ? 'note' : 'notes'} selected</span>` +
        '<button type="button" class="oi-btn" data-oi-bulk="all">Select shown</button>' +
        '<button type="button" class="oi-btn primary" data-oi-bulk="move">Move to…</button>' +
        '<button type="button" class="oi-btn" data-oi-bulk="clear">Clear</button>';
    } else if (bar) {
      bar.remove();
    }
    const listEl = OI.byId('notesCardList');
    if (listEl) {
      listEl.querySelectorAll('.oi-notes-pick').forEach((cb) => {
        const on = picked.has(cb.dataset.oiPick);
        cb.checked = on;
        const item = cb.closest('.nt-card-item');
        if (item) item.classList.toggle('oi-notes-picked', on);
      });
    }
  }

  function enhanceCardList() {
    if (typeof document === 'undefined' || !OI) return;
    const listEl = OI.byId('notesCardList');
    const live = new Set(list().map((note) => note.id));
    Array.from(picked).forEach((id) => {
      if (!live.has(id)) picked.delete(id);
    });
    if (!listEl) {
      updateBulkBar();
      return;
    }
    listEl.querySelectorAll('.nt-card-item[data-note-open]').forEach((item) => {
      const id = item.dataset.noteOpen || '';
      if (!id) return;
      const wrap = OI.el('label', 'oi-notes-pickwrap');
      wrap.title = 'Select this note for a bulk move';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.className = 'oi-notes-pick';
      cb.dataset.oiPick = id;
      cb.checked = picked.has(id);
      cb.setAttribute('aria-label', 'Select note');
      cb.addEventListener('click', (event) => event.stopPropagation());
      cb.addEventListener('change', () => {
        if (cb.checked) picked.add(id);
        else picked.delete(id);
        updateBulkBar();
      });
      wrap.append(cb);
      wrap.addEventListener('click', (event) => event.stopPropagation());
      item.classList.toggle('oi-notes-picked', picked.has(id));
      item.prepend(wrap);
    });
    updateBulkBar();
  }

  function openBulkMoveModal() {
    if (typeof openModal !== 'function') return;
    const folders = typeof allFolders === 'function' ? allFolders() : [];
    openModal((modal, ctx) => {
      modal.append(modalHead(`Move ${picked.size} ${picked.size === 1 ? 'note' : 'notes'}`, ctx.close));
      modal.append(modalSub('Pick the folder for the selected notes.'));
      const sel = selectField([['', 'No folder']].concat(folders.map(({ folder, depth }) => [folder.id, `${'  '.repeat(Math.max(0, depth - 1))}${folder.name}`])));
      modal.append(formRow('Folder', sel));
      modal.append(
        modalFoot([
          ['Cancel', '', () => ctx.close()],
          [
            'Move',
            'primary',
            () => {
              const target = sel.value || null;
              const name = target && typeof folderById === 'function' && folderById(target) ? folderById(target).name : 'No folder';
              const ids = Array.from(picked);
              picked.clear();
              ctx.close();
              bulkMoveIds(ids, target, name);
            },
          ],
        ])
      );
    });
  }

  function bulkMoveIds(ids, targetFolderId, targetName) {
    const plan = API.bulkMovePlan(list(), ids, targetFolderId, (id) => typeof folderById === 'function' && Boolean(folderById(id)));
    plan.move.forEach((id) => {
      const note = list().find((entry) => entry.id === id);
      if (note) note.folderId = plan.target;
    });
    if (plan.move.length && typeof save === 'function') save();
    if (typeof renderNotes === 'function') renderNotes();
    if (plan.move.length) status(`Moved ${plan.move.length} ${plan.move.length === 1 ? 'note' : 'notes'} to ${targetName || 'No folder'}.`, 'good', true);
    else status('Those notes are already there.', '');
  }

  /* ---------- click delegation ---------- */

  function onDocumentClick(event) {
    const target = event.target && event.target.closest ? event.target.closest('[data-oi-smart], [data-oi-smart-del], [data-oi-tag], [data-oi-rename-tag], [data-oi-bulk]') : null;
    if (!target) return;
    if (target.dataset.oiSmart) {
      event.preventDefault();
      const sf = API.smartFolders().find((entry) => entry.id === target.dataset.oiSmart);
      if (sf) applyNoteFilterValue(sf.query);
      return;
    }
    if (target.dataset.oiSmartDel) {
      event.preventDefault();
      event.stopPropagation();
      const sf = API.smartFolders().find((entry) => entry.id === target.dataset.oiSmartDel);
      API.removeSmartFolder(target.dataset.oiSmartDel);
      renderNoteTopChips();
      if (sf) status(`Smart folder "${sf.name}" removed.`, '', true);
      return;
    }
    if (target.dataset.oiTag) {
      event.preventDefault();
      const next = API.toggleTagInQuery(currentQuery(), target.dataset.oiTag);
      applyNoteFilterValue(next);
      return;
    }
    if (target.hasAttribute('data-oi-rename-tag')) {
      event.preventDefault();
      if (typeof openRenameTagModal === 'function') openRenameTagModal();
      return;
    }
    const act = target.dataset.oiBulk;
    if (act === 'all') {
      event.preventDefault();
      const listEl = OI.byId('notesCardList');
      if (listEl) listEl.querySelectorAll('.nt-card-item[data-note-open]').forEach((item) => picked.add(item.dataset.noteOpen));
      updateBulkBar();
    } else if (act === 'clear') {
      event.preventDefault();
      picked.clear();
      updateBulkBar();
    } else if (act === 'move') {
      event.preventDefault();
      if (picked.size) openBulkMoveModal();
    }
  }

  /* ---------- init ---------- */

  if (typeof document !== 'undefined' && document.getElementById && OI) {
    OI.ready(() => {
      try {
        if (OI.wrap('renderCardList', enhanceCardList)) enhanceCardList();
      } catch (err) {
        /* the card list still works without bulk select */
      }
      document.addEventListener('click', onDocumentClick);
      renderNoteTopChips();
    });
  }

  window.OverlayIdeasNotes = API;
})();
