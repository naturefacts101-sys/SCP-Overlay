'use strict';

/* Notes dialogs: prompt, link, table, tree, settings, preview test lab. */

function closeModal() {
  if (!activeModal) return;
  const current = activeModal;
  activeModal = null;
  const appRoot = document.querySelector('.app');
  if (appRoot) {
    try {
      appRoot.inert = false;
    } catch (err) {
      /* inert is optional */
    }
  }
  if (typeof current.onClose === 'function') {
    try {
      current.onClose();
    } catch (err) {
      /* close hooks must not break the dialog stack */
    }
  }
  if (current.back && current.back.parentElement) current.back.remove();
  const prev = current.prevFocus;
  if (!activeModal && prev && prev.isConnected && typeof prev.focus === 'function') {
    try {
      prev.focus({ preventScroll: true });
    } catch (err) {
      /* focus is optional */
    }
  }
}

function openModal(build, options) {
  const prevFocus = document.activeElement;
  closeModal();
  const back = document.createElement('div');
  back.className = 'nt-back';
  back.dataset.role = 'ntModal';
  const modal = document.createElement('div');
  modal.className = 'nt-modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  back.append(modal);
  back.addEventListener('mousedown', (event) => {
    if (event.target === back) closeModal();
  });
  const ctx = { back, modal, close: closeModal, onClose: null, prevFocus: prevFocus && prevFocus !== document.body ? prevFocus : null };
  activeModal = ctx;
  build(modal, ctx);
  document.body.append(back);
  /* The rest of the app is inert while a dialog is open. */
  const appRoot = document.querySelector('.app');
  if (appRoot) {
    try {
      appRoot.inert = true;
    } catch (err) {
      /* inert is optional */
    }
  }
  /* Tab stays inside the dialog. */
  back.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab') return;
    const items = Array.from(modal.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')).filter(
      (el) => !el.disabled && el.offsetParent !== null
    );
    if (!items.length) {
      event.preventDefault();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (event.shiftKey) {
      if (active === first || !modal.contains(active)) {
        event.preventDefault();
        last.focus();
      }
    } else if (active === last || !modal.contains(active)) {
      event.preventDefault();
      first.focus();
    }
  });
  /* Pick the best first field by hand: selector lists follow DOM order, not
     the order written here. */
  const first =
    modal.querySelector('.nt-tree-row-edit input') ||
    modal.querySelector('.nt-form-row input[type="url"]') ||
    modal.querySelector('.nt-form-row input[type="text"]') ||
    modal.querySelector('.nt-form-row input[type="number"]') ||
    modal.querySelector('.nt-form-row select') ||
    modal.querySelector('.nt-modal-foot .btn.primary');
  if (first) {
    try {
      first.focus();
      if (first.tagName === 'INPUT' && first.select && first.type !== 'color' && first.type !== 'checkbox' && first.type !== 'file') first.select();
    } catch (err) {
      /* focus is optional */
    }
  }
  /* Dialogs with one main action submit on Enter from any field. */
  if (options && options.enterSubmit) {
    modal.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' || event.defaultPrevented) return;
      const target = event.target;
      if (!target || target.tagName === 'TEXTAREA' || target.tagName === 'BUTTON' || target.tagName === 'A') return;
      const primary = modal.querySelector('.nt-modal-foot .btn.primary');
      if (!primary) return;
      event.preventDefault();
      primary.click();
    });
  }
  return ctx;
}

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || !activeModal) return;
  if (event.target && event.target.closest && event.target.closest('.nl-input')) return;
  event.preventDefault();
  closeModal();
});

function modalHead(title, close) {
  const head = document.createElement('div');
  head.className = 'nt-modal-head';
  const name = document.createElement('div');
  name.className = 'nt-modal-title';
  name.textContent = title;
  const x = document.createElement('button');
  x.type = 'button';
  x.className = 'nt-icon-btn';
  x.textContent = '×';
  x.title = 'Close';
  x.setAttribute('aria-label', 'Close');
  x.addEventListener('click', () => close());
  head.append(name, x);
  return head;
}

function modalSub(text) {
  const sub = document.createElement('p');
  sub.className = 'nt-modal-sub';
  sub.textContent = text;
  return sub;
}

function formRow(labelText, control) {
  const row = document.createElement('div');
  row.className = 'nt-form-row';
  const label = document.createElement('label');
  label.textContent = labelText;
  row.append(label, control);
  return row;
}

function textField(type, value, placeholder, maxLength) {
  const input = document.createElement('input');
  input.type = type;
  input.value = value == null ? '' : value;
  if (placeholder) input.placeholder = placeholder;
  if (maxLength) input.maxLength = maxLength;
  input.autocomplete = 'off';
  input.spellcheck = false;
  return input;
}

function selectField(options) {
  const sel = document.createElement('select');
  options.forEach(([value, label]) => {
    const opt = document.createElement('option');
    opt.value = value;
    opt.textContent = label;
    sel.append(opt);
  });
  return sel;
}

function modalFoot(buttons) {
  const foot = document.createElement('div');
  foot.className = 'nt-modal-foot';
  buttons.forEach(([label, cls, onClick]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `btn ${cls}`;
    b.textContent = label;
    b.addEventListener('click', onClick);
    foot.append(b);
  });
  return foot;
}

/* In-theme confirmation dialog. Danger dialogs focus Cancel and do not submit on Enter. */
function noteConfirm(opts, onOk, onCancel) {
  const o = opts || {};
  let decided = false;
  const ctx = openModal((modal, close) => {
    modal.classList.add('narrow', 'nt-confirm');
    modal.append(modalHead(o.title || 'Are you sure?', close.close));
    if (o.message) {
      const msg = document.createElement('p');
      msg.className = 'nt-confirm-msg';
      msg.textContent = o.message;
      modal.append(msg);
    }
    close.onClose = () => {
      if (!decided && typeof onCancel === 'function') onCancel();
    };
    const okClass = o.danger === false ? 'primary' : 'danger';
    modal.append(
      modalFoot([
        [o.cancelLabel || 'Cancel', '', () => close.close()],
        [o.okLabel || 'OK', okClass, () => {
          decided = true;
          close.close();
          if (typeof onOk === 'function') onOk();
        }],
      ])
    );
  });
  if (ctx && ctx.modal && o.danger !== false) {
    const cancelBtn = ctx.modal.querySelector('.nt-modal-foot .btn');
    if (cancelBtn) {
      try {
        cancelBtn.focus();
      } catch (err) {
        /* focus is optional */
      }
    }
  }
  return ctx;
}

function askConfirm(opts) {
  return new Promise((resolve) => {
    noteConfirm(opts, () => resolve(true), () => resolve(false));
  });
}

function notePrompt(title, initial, onOk) {
  openModal((modal, ctx) => {
    modal.classList.add('narrow');
    modal.append(modalHead(title, ctx.close));
    const input = textField('text', initial || '', 'Folder name', 60);
    modal.append(formRow('Name', input));
    modal.append(
      modalFoot([
        ['Cancel', '', () => ctx.close()],
        ['OK', 'primary', () => submit()],
      ])
    );
    const submit = () => {
      const value = input.value.trim();
      if (!value) {
        try {
          input.focus();
        } catch (err) {
          /* optional */
        }
        return;
      }
      ctx.close();
      onOk(value);
    };
  }, { enterSubmit: true });
}

/* ---------- Link dialog ---------- */

function linkTabChoices() {
  const list = typeof TABS !== 'undefined' && Array.isArray(TABS) ? TABS : [];
  return list.filter((tab) => !(typeof isSettingsTab === 'function' && isSettingsTab(tab)));
}

function openJumpModal(note, preselectText) {
  openLinkModal(note, 'jump', preselectText);
}

function openLinkModal(note, initialType, preselectText) {
  if (!note || note.locked) return;
  openModal((modal, ctx) => {
    modal.append(modalHead(initialType === 'jump' ? 'Jump to a marker' : 'Insert link', ctx.close));
    modal.append(modalSub('Ctrl+Click opens a link while you edit. In a saved note, one click opens it.'));

    const typeSel = selectField([
      ['web', 'Web link'],
      ['note', 'Link to a note'],
      ['folder', 'Folder page (lists its notes)'],
      ['tab', 'Link to a module tab'],
      ['jump', 'Jump to a marker in this note'],
    ]);
    if (['web', 'note', 'folder', 'tab', 'jump'].includes(initialType)) typeSel.value = initialType;
    modal.append(formRow('Link type', typeSel));

    const pickedText = preselectText != null ? String(preselectText) : typeof noteSelectedText === 'function' ? noteSelectedText() : '';
    const labelInput = textField('text', pickedText.slice(0, 120), 'Text shown for the link', 120);
    modal.append(formRow('Label (optional)', labelInput));

    const webWrap = document.createElement('div');
    const urlInput = textField('url', 'https://', 'https://example.com', 2000);
    webWrap.append(formRow('Web address', urlInput));
    const browsers = Array.isArray(Shared.NOTE_BROWSERS) ? Shared.NOTE_BROWSERS : [];
    const browserSel = selectField([['default', 'Default browser']].concat(browsers.map((b) => [b.id, b.name])));
    webWrap.append(formRow('Open with', browserSel));
    const browserHint = document.createElement('p');
    browserHint.className = 'nt-modal-sub';
    browserHint.textContent = 'Set browser paths in Notes settings. Unset browsers open in the default browser.';
    webWrap.append(browserHint);
    modal.append(webWrap);

    const noteWrap = document.createElement('div');
    const noteSel = selectField(
      state.notes.map((item) => [item.id, `${noteTitle(item)}${item.locked ? ' (saved)' : ''}`])
    );
    noteWrap.append(formRow('Note', noteSel));
    if (!state.notes.length) {
      const none = document.createElement('p');
      none.className = 'nt-modal-sub';
      none.textContent = 'No other notes yet.';
      noteWrap.append(none);
    }
    modal.append(noteWrap);

    const folderWrap = document.createElement('div');
    const folderChoices = allFolders().map(({ folder }) => [folder.id, `${folderPath(folder.id)} (${folderNoteCount(folder.id)})`]);
    const folderSel = selectField(folderChoices);
    folderWrap.append(formRow('Folder', folderSel));
    if (!folderChoices.length) {
      const none = document.createElement('p');
      none.className = 'nt-modal-sub';
      none.textContent = 'No folders yet.';
      folderWrap.append(none);
    }
    modal.append(folderWrap);

    const tabWrap = document.createElement('div');
    const tabSel = selectField(linkTabChoices().map((tab) => [tab, (typeof PALETTE_TAB_LABELS !== 'undefined' && PALETTE_TAB_LABELS[tab]) || tab]));
    tabWrap.append(formRow('Module tab', tabSel));
    modal.append(tabWrap);

    const jumpWrap = document.createElement('div');
    const markers = markersInNote(note);
    const jumpSel = selectField(markers.map((m) => [m.id, String(m.label || '').trim() || 'Marker']));
    jumpWrap.append(formRow('Jump marker', jumpSel));
    if (!markers.length) {
      const none = document.createElement('p');
      none.className = 'nt-modal-sub';
      none.textContent = 'No jump markers in this note yet.';
      jumpWrap.append(none);
      const addMarker = tinyBtn('+ Add a Jump marker block', 'Add a Jump marker block at the end of this note', () => {
        const savedLine = notesUi.lineEdit && notesUi.lineEdit.noteId === note.id ? Object.assign({}, notesUi.lineEdit) : null;
        const savedLabel = String(labelInput.value || pickedText || '').trim();
        ctx.close();
        addBlockToContainer(note, [], 'marker');
        if (savedLine) {
          notesUi.lineEdit = savedLine;
          notesUi.focusLineEdit = true;
          renderNotes();
        }
        openLinkModal(note, 'jump', savedLabel);
      });
      jumpWrap.append(addMarker);
    }
    modal.append(jumpWrap);

    const error = document.createElement('p');
    error.className = 'nt-status bad';
    error.hidden = true;
    modal.append(error);

    const syncType = () => {
      webWrap.hidden = typeSel.value !== 'web';
      noteWrap.hidden = typeSel.value !== 'note';
      folderWrap.hidden = typeSel.value !== 'folder';
      tabWrap.hidden = typeSel.value !== 'tab';
      jumpWrap.hidden = typeSel.value !== 'jump';
      error.hidden = true;
    };
    typeSel.addEventListener('change', syncType);

    const safeLabel = (value) => String(value || '').replace(/[\r\n\[\]]+/g, ' ').trim();

    const submit = () => {
      let markdown = '';
      if (typeSel.value === 'web') {
        const url = urlInput.value.trim();
        if (!NotesMd.isHttpUrl(url)) {
          error.textContent = 'Use a web address that starts with http:// or https://';
          error.hidden = false;
          return;
        }
        const shown = safeLabel(labelInput.value) || url;
        const browser = browserSel.value && browserSel.value !== 'default' ? ` "${browserSel.value}"` : '';
        markdown = `[${shown}](${url}${browser})`;
      } else if (typeSel.value === 'note') {
        const target = getNote(noteSel.value);
        if (!target) {
          error.textContent = 'Pick a note to link to.';
          error.hidden = false;
          return;
        }
        const shown = safeLabel(labelInput.value) || safeLabel(noteTitle(target));
        markdown = `[${shown}](overlay:note/${target.id})`;
      } else if (typeSel.value === 'folder') {
        const folder = folderById(folderSel.value);
        if (!folder) {
          error.textContent = 'Pick a folder to link to.';
          error.hidden = false;
          return;
        }
        const shown = safeLabel(labelInput.value) || safeLabel(folder.name);
        markdown = `[${shown}](overlay:folder/${folder.id})`;
      } else if (typeSel.value === 'jump') {
        const fresh = markersInNote(note);
        const marker = fresh.find((m) => m.id === jumpSel.value) || fresh[0];
        if (!marker) {
          error.textContent = 'Add a Jump marker block first, then link text to it.';
          error.hidden = false;
          return;
        }
        const shown = safeLabel(labelInput.value) || safeLabel(marker.label) || 'Jump';
        markdown = `[${shown}](overlay:jump/${marker.id})`;
      } else if (typeSel.value === 'tab') {
        const tab = tabSel.value;
        if (!TABS.includes(tab)) {
          error.textContent = 'Pick a module tab.';
          error.hidden = false;
          return;
        }
        const fallback = (typeof PALETTE_TAB_LABELS !== 'undefined' && PALETTE_TAB_LABELS[tab]) || tab;
        const shown = safeLabel(labelInput.value) || fallback;
        markdown = `[${shown}](overlay:tab/${tab})`;
      }
      ctx.close();
      insertAtActiveLine(note, markdown);
    };

    modal.append(
      modalFoot([
        ['Cancel', '', () => ctx.close()],
        ['Insert link', 'primary', submit],
      ])
    );
    syncType();
  }, { enterSubmit: true });
}

/* ---------- Table dialog ---------- */

function openTableModal(note) {
  if (note.locked) return;
  openModal((modal, ctx) => {
    modal.classList.add('wide');
    modal.append(modalHead('Insert table', ctx.close));
    modal.append(modalSub('Empty cells stay blank.'));
    const row = document.createElement('div');
    row.className = 'nt-two';
    const rowsInput = textField('number', '3', '', 2);
    rowsInput.min = '2';
    rowsInput.max = '12';
    const colsInput = textField('number', '3', '', 2);
    colsInput.min = '2';
    colsInput.max = '8';
    row.append(formRow('Rows', rowsInput), formRow('Columns', colsInput));
    modal.append(row);
    let hasHeader = true;
    const headerRow = document.createElement('div');
    headerRow.className = 'setting-row';
    const headerGrow = document.createElement('div');
    headerGrow.className = 'grow';
    const headerName = document.createElement('div');
    headerName.className = 'setting-name';
    headerName.textContent = 'First row is a header';
    headerGrow.append(headerName);
    const headerToggle = document.createElement('button');
    headerToggle.type = 'button';
    headerToggle.className = 'switch on';
    headerToggle.setAttribute('role', 'switch');
    headerToggle.setAttribute('aria-pressed', 'true');
    headerToggle.setAttribute('aria-label', 'First row is a header');
    headerToggle.innerHTML = '<span></span>';
    headerRow.append(headerGrow, headerToggle);
    modal.append(headerRow);
    headerToggle.addEventListener('click', () => {
      hasHeader = !hasHeader;
      headerToggle.classList.toggle('on', hasHeader);
      headerToggle.setAttribute('aria-pressed', String(hasHeader));
      buildGrid();
    });
    const pasteWrap = document.createElement('div');
    pasteWrap.className = 'ov-csv-paste';
    const pasteLabel = document.createElement('div');
    pasteLabel.className = 'mini-label';
    pasteLabel.textContent = 'Paste CSV or TSV (optional)';
    const pasteBox = document.createElement('textarea');
    pasteBox.rows = 2;
    pasteBox.className = 'nt-mini-input';
    pasteBox.placeholder = 'Name,Score\nAda,95\nGrace,91';
    pasteBox.setAttribute('aria-label', 'Paste CSV or TSV table');
    const pasteBtn = document.createElement('button');
    pasteBtn.type = 'button';
    pasteBtn.className = 'btn slim';
    pasteBtn.textContent = 'Fill grid from pasted text';
    pasteWrap.append(pasteLabel, pasteBox, pasteBtn);
    modal.append(pasteWrap);
    const grid = document.createElement('div');
    grid.className = 'nt-table-grid';
    modal.append(grid);
    const error = document.createElement('p');
    error.className = 'nt-status bad';
    error.hidden = true;
    modal.append(error);

    const readDims = () => ({
      rows: clamp(Math.round(Number(rowsInput.value) || 3), 2, 12),
      cols: clamp(Math.round(Number(colsInput.value) || 3), 2, 8),
    });

    const buildGrid = () => {
      const { rows, cols } = readDims();
      const table = document.createElement('table');
      for (let r = 0; r < rows; r += 1) {
        const tr = document.createElement('tr');
        for (let c = 0; c < cols; c += 1) {
          const td = document.createElement('td');
          const input = document.createElement('input');
          input.type = 'text';
          input.maxLength = 60;
          input.placeholder = r === 0 && hasHeader ? `Head ${c + 1}` : '';
          input.setAttribute('aria-label', r === 0 && hasHeader ? `Header ${c + 1}` : `Cell row ${r} column ${c + 1}`);
          td.append(input);
          tr.append(td);
        }
        table.append(tr);
      }
      grid.innerHTML = '';
      grid.append(table);
    };
    rowsInput.addEventListener('change', buildGrid);
    colsInput.addEventListener('change', buildGrid);
    buildGrid();
    pasteBtn.addEventListener('click', () => {
      const parsed = window.OverlayOverhaul && typeof OverlayOverhaul.tableFromDelimited === 'function' ? OverlayOverhaul.tableFromDelimited(pasteBox.value, true) : null;
      if (!parsed || !parsed.rows.length) {
        error.hidden = false;
        error.textContent = 'Paste at least one row of CSV or TSV text first.';
        return;
      }
      error.hidden = true;
      rowsInput.value = String(clamp(parsed.rows.length, 2, 12));
      colsInput.value = String(clamp(parsed.width, 2, 8));
      buildGrid();
      const trs = grid.querySelectorAll('tr');
      trs.forEach((tr, r) => {
        const inputs = tr.querySelectorAll('input');
        inputs.forEach((input, c) => {
          input.value = String((parsed.rows[r] && parsed.rows[r][c]) || '').slice(0, 60);
        });
      });
    });

    const submit = () => {
      const { cols } = readDims();
      const cells = [];
      grid.querySelectorAll('tr').forEach((tr) => {
        cells.push(Array.from(tr.querySelectorAll('input')).map((input) => input.value));
      });
      const lines = NotesMd.tableMarkdown(cells, { header: hasHeader, cols });
      ctx.close();
      insertAtActiveLine(note, `\n${lines}\n`);
    };

    modal.append(
      modalFoot([
        ['Cancel', '', () => ctx.close()],
        ['Insert table', 'primary', submit],
      ])
    );
  }, { enterSubmit: true });
}

/* ---------- Tree dialog ---------- */

function openTreeModal(note) {
  if (note.locked) return;
  openModal((modal, ctx) => {
    modal.append(modalHead('Insert tree', ctx.close));
    modal.append(modalSub('Pick a level for each item. Level 2 sits under the level 1 item above it.'));
    const list = document.createElement('div');
    modal.append(list);
    const addRow = (level, text) => {
      const row = document.createElement('div');
      row.className = 'nt-tree-row-edit';
      const lvl = selectField([1, 2, 3, 4, 5, 6].map((n) => [String(n), `Level ${n}`]));
      lvl.value = String(level || 1);
      lvl.setAttribute('aria-label', 'Tree level');
      const input = textField('text', text || '', 'Item text', 200);
      input.setAttribute('aria-label', 'Tree item text');
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'nt-icon-btn danger';
      del.textContent = '×';
      del.title = 'Remove item';
      del.setAttribute('aria-label', 'Remove item');
      del.addEventListener('click', () => row.remove());
      row.append(lvl, input, del);
      list.append(row);
    };
    addRow(1, '');
    addRow(2, '');
    const addBtn = tinyBtn('+ Add item', 'Add another tree item', () => {
      addRow(1, '');
      const inputs = list.querySelectorAll('input');
      if (inputs.length) inputs[inputs.length - 1].focus();
    });
    modal.append(addBtn);
    const error = document.createElement('p');
    error.className = 'nt-status bad';
    error.hidden = true;
    modal.append(error);

    const submit = () => {
      const lines = [];
      list.querySelectorAll('.nt-tree-row-edit').forEach((row) => {
        const level = clamp(Number(row.querySelector('select').value) || 1, 1, 6);
        const text = row.querySelector('input').value.trim();
        if (text) lines.push(`${'  '.repeat(level - 1)}- ${text}`);
      });
      if (!lines.length) {
        error.textContent = 'Add at least one item.';
        error.hidden = false;
        return;
      }
      ctx.close();
      insertAtActiveLine(note, `\n${lines.join('\n')}\n`);
    };

    modal.append(
      modalFoot([
        ['Cancel', '', () => ctx.close()],
        ['Insert tree', 'primary', submit],
      ])
    );
  }, { enterSubmit: true });
}

/* ---------- Notes settings ---------- */

function openNotesSettings() {
  openModal((modal, ctx) => {
    modal.append(modalHead('Notes settings', ctx.close));
    const ns = state.settings.notes;

    modal.append(modalSub('Buttons'));
    const sizeSel = selectField([
      ['small', 'Small (compact)'],
      ['medium', 'Medium (default)'],
      ['large', 'Large'],
    ]);
    sizeSel.value = ns.controlSize;
    sizeSel.addEventListener('change', () => {
      ns.controlSize = ['small', 'medium', 'large'].includes(sizeSel.value) ? sizeSel.value : 'medium';
      applyTheme();
      save();
      renderNotes();
    });
    modal.append(formRow('Button size', sizeSel));
    modal.append(modalSub('Changes button, folder row and icon sizes in Notes.'));
    const resetSizeRow = document.createElement('div');
    resetSizeRow.className = 'nt-browser-row';
    resetSizeRow.style.gridTemplateColumns = '1fr';
    const resetSize = document.createElement('button');
    resetSize.type = 'button';
    resetSize.className = 'btn';
    resetSize.textContent = 'Reset button size to Medium';
    const resetSizeNote = document.createElement('p');
    resetSizeNote.className = 'nt-status';
    resetSizeNote.textContent = `Current button size: ${ns.controlSize === 'small' ? 'Small' : ns.controlSize === 'large' ? 'Large' : 'Medium'}.`;
    resetSize.addEventListener('click', () => {
      ns.controlSize = 'medium';
      sizeSel.value = 'medium';
      applyTheme();
      save();
      renderNotes();
      resetSizeNote.textContent = 'Current button size: Medium.';
      resetSizeNote.className = 'nt-status good';
    });
    resetSizeRow.append(resetSize);
    modal.append(resetSizeRow, resetSizeNote);

    modal.append(modalSub('Card view'));
    const cardRow = document.createElement('label');
    cardRow.className = 'nt-check';
    const cardBox = document.createElement('input');
    cardBox.type = 'checkbox';
    cardBox.checked = ns.cardReadOnly !== false;
    cardBox.addEventListener('change', () => {
      ns.cardReadOnly = cardBox.checked;
      save();
      renderNotes();
    });
    const cardText = document.createElement('span');
    cardText.textContent = 'Read-only card view (edit notes in Big view)';
    cardRow.append(cardBox, cardText);
    modal.append(cardRow);
    modal.append(modalSub('Card view shows notes clean and read-only. Links open with one click. Turn this off to edit notes in the card.'));

    modal.append(modalSub('Export'));
    const exportBtn = document.createElement('button');
    exportBtn.type = 'button';
    exportBtn.className = 'btn';
    exportBtn.textContent = 'Export notes…';
    const exportStatus = document.createElement('p');
    exportStatus.className = 'nt-status';
    exportStatus.textContent = 'Pick Markdown, plain text or a .zip bundle.';
    exportBtn.addEventListener('click', () => {
      ctx.close();
      openExportModal({ type: 'all' });
    });
    const exportRow = document.createElement('div');
    exportRow.className = 'nt-browser-row';
    exportRow.style.gridTemplateColumns = '1fr';
    exportRow.append(exportBtn);
    modal.append(exportRow, exportStatus);
    const countRow = document.createElement('label');
    countRow.className = 'nt-check';
    const countBox = document.createElement('input');
    countBox.type = 'checkbox';
    countBox.checked = ns.exportCountInName === true;
    countBox.addEventListener('change', () => {
      ns.exportCountInName = countBox.checked;
      save();
    });
    const countText = document.createElement('span');
    countText.textContent = 'Put the note count in exported file names';
    countRow.append(countBox, countText);
    modal.append(countRow);

    modal.append(modalSub('Images'));
    const formatSel = selectField([
      ['png', 'PNG (lossless, best for text and drawings)'],
      ['jpeg', 'JPEG (smaller photos, no transparency)'],
      ['webp', 'WebP (small files, keeps transparency)'],
    ]);
    formatSel.value = ns.imageFormat;
    formatSel.addEventListener('change', () => {
      ns.imageFormat = ['png', 'jpeg', 'webp'].includes(formatSel.value) ? formatSel.value : 'png';
      save();
    });
    modal.append(formRow('Image format', formatSel));
    const convertRow = document.createElement('label');
    convertRow.className = 'nt-check';
    const convertBox = document.createElement('input');
    convertBox.type = 'checkbox';
    convertBox.checked = Boolean(ns.imageConvert);
    convertBox.addEventListener('change', () => {
      ns.imageConvert = convertBox.checked;
      save();
    });
    const convertText = document.createElement('span');
    convertText.textContent = 'Convert added images to this format';
    convertRow.append(convertBox, convertText);
    modal.append(convertRow);
    modal.append(modalSub('Images over 10 MB show a warning first.'));

    modal.append(modalSub('Browsers for links'));
    const detect = document.createElement('button');
    detect.type = 'button';
    detect.className = 'btn';
    detect.textContent = 'Detect browsers';
    detect.addEventListener('click', async () => {
      if (!OVERLAY || typeof OVERLAY.detectBrowsers !== 'function') {
        detectStatus.textContent = 'Browser detection works in the desktop app only.';
        detectStatus.className = 'nt-status bad';
        return;
      }
      let reply = null;
      try {
        reply = await OVERLAY.detectBrowsers();
      } catch (err) {
        reply = null;
      }
      const found = (reply && reply.ok && reply.browsers) || {};
      const names = [];
      (Array.isArray(Shared.NOTE_BROWSERS) ? Shared.NOTE_BROWSERS : []).forEach((b) => {
        if (found[b.id]) {
          ns.browsers[b.id] = String(found[b.id]);
          const input = modal.querySelector(`[data-browser-path="${b.id}"]`);
          if (input) input.value = ns.browsers[b.id];
          names.push(b.name);
        }
      });
      save();
      detectStatus.textContent = names.length ? `Found: ${names.join(', ')}.` : 'No browsers found in the usual places. Use Browse to pick one.';
      detectStatus.className = `nt-status${names.length ? ' good' : ' bad'}`;
    });
    const detectRow = document.createElement('div');
    detectRow.className = 'nt-browser-row';
    detectRow.append(detect);
    modal.append(detectRow);
    (Array.isArray(Shared.NOTE_BROWSERS) ? Shared.NOTE_BROWSERS : []).forEach((b) => {
      const row = document.createElement('div');
      row.className = 'nt-browser-row';
      const name = document.createElement('span');
      name.textContent = b.name;
      const input = textField('text', ns.browsers[b.id] || '', `Full path to ${b.name}`, 500);
      input.dataset.browserPath = b.id;
      input.setAttribute('aria-label', `${b.name} path`);
      input.addEventListener('change', () => {
        ns.browsers[b.id] = input.value.trim();
        save();
      });
      const browse = document.createElement('button');
      browse.type = 'button';
      browse.className = 'btn';
      browse.textContent = 'Browse';
      browse.addEventListener('click', async () => {
        if (!OVERLAY || typeof OVERLAY.browseBrowser !== 'function') {
          detectStatus.textContent = 'Browse works in the desktop app only.';
          detectStatus.className = 'nt-status bad';
          return;
        }
        let reply = null;
        try {
          reply = await OVERLAY.browseBrowser(b.id);
        } catch (err) {
          reply = null;
        }
        if (reply && reply.ok && reply.path) {
          ns.browsers[b.id] = String(reply.path);
          input.value = ns.browsers[b.id];
          save();
        }
      });
      row.append(name, input, browse);
      modal.append(row);
    });
    const detectStatus = document.createElement('p');
    detectStatus.className = 'nt-status';
    modal.append(detectStatus);

    modal.append(modalSub('Links'));
    const linksBtn = document.createElement('button');
    linksBtn.type = 'button';
    linksBtn.className = 'btn';
    linksBtn.id = 'notesCheckLinks';
    linksBtn.textContent = 'Check wiki links';
    linksBtn.addEventListener('click', () => {
      ctx.close();
      openLinkCheckerModal();
    });
    const linksRow = document.createElement('div');
    linksRow.className = 'nt-browser-row';
    linksRow.style.gridTemplateColumns = '1fr';
    linksRow.append(linksBtn);
    modal.append(linksRow);

    modal.append(modalSub('Live preview test'));
    const labBtn = document.createElement('button');
    labBtn.type = 'button';
    labBtn.className = 'btn';
    labBtn.textContent = 'Open the Obsidian-style preview test';
    labBtn.addEventListener('click', () => {
      ctx.close();
      openLabModal();
    });
    const labRow = document.createElement('div');
    labRow.className = 'nt-browser-row';
    labRow.style.gridTemplateColumns = '1fr';
    labRow.append(labBtn);
    modal.append(labRow);

    modal.append(modalFoot([['Close', 'primary', () => ctx.close()]]));
  });
}

/* ---------- Version history ---------- */
function historyWhen(iso) {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return '';
  return date.toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function openNoteHistory(note) {
  const live = (note && getNote(note.id)) || note;
  if (!live) return;
  const history = Array.isArray(live.history) ? live.history.slice(-NotesMd.NOTE_VERSION_LIMIT) : [];
  openModal((modal, ctx) => {
    modal.classList.add('wide');
    modal.append(modalHead('Version history', ctx.close));
    modal.append(modalSub('Overlay keeps the last 5 earlier versions of a note. Restore brings back its title and text.'));
    if (!history.length) {
      const empty = document.createElement('p');
      empty.className = 'nt-modal-sub nt-history-empty';
      empty.textContent = 'No earlier versions yet. Edit this note to start history.';
      modal.append(empty);
    } else {
      const list = document.createElement('div');
      list.className = 'nt-history-list';
      for (let i = history.length - 1; i >= 0; i -= 1) {
        const entry = history[i];
        const row = document.createElement('div');
        row.className = 'nt-history-row';
        const info = document.createElement('div');
        info.className = 'nt-history-info';
        const title = document.createElement('b');
        title.className = 'nt-history-title';
        title.textContent = entry.title || 'Untitled note';
        const preview = document.createElement('span');
        preview.className = 'nt-history-preview';
        preview.textContent = NotesMd.versionPreview(entry, 60);
        const meta = document.createElement('span');
        meta.className = 'nt-history-meta';
        const words = NotesMd.countWords(NotesMd.blocksToMarkdown(entry.blocks || []));
        meta.textContent = `${historyWhen(entry.savedAt)} · ${words} ${words === 1 ? 'word' : 'words'}`;
        info.append(title, preview, meta);
        const restore = document.createElement('button');
        restore.type = 'button';
        restore.className = 'btn slim nt-history-restore';
        restore.textContent = 'Restore';
        restore.dataset.historyIndex = String(i);
        if (live.locked) {
          restore.disabled = true;
          restore.title = 'Unlock this note to restore a version.';
        }
        restore.addEventListener('click', async () => {
          ctx.close();
          await restoreNoteVersion(live, i);
        });
        row.append(info, restore);
        list.append(row);
      }
      modal.append(list);
    }
    modal.append(modalFoot([['Close', 'primary', () => ctx.close()]]));
  });
}

/* ---------- Wiki link checker and orphan notes ---------- */
function openLinkCheckerModal() {
  const aliasMap = typeof noteAliasMap === 'function' ? noteAliasMap() : {};
  const broken = NotesMd.brokenWikiLinks(state.notes || [], state.noteFolders || [], aliasMap);
  const orphans = NotesMd.orphanNotes(state.notes || [], state.noteFolders || [], aliasMap);
  openModal((modal, ctx) => {
    modal.classList.add('wide');
    modal.append(modalHead('Wiki links', ctx.close));
    if (!broken.length && !orphans.length) {
      modal.append(modalSub('No broken wiki links and no orphan notes. Every [[link]] finds a note or folder.'));
      modal.append(modalFoot([['Close', 'primary', () => ctx.close()]]));
      return;
    }
    if (broken.length) {
      modal.append(modalSub(`${broken.length} broken wiki ${broken.length === 1 ? 'link' : 'links'}. Pick one to open its note.`));
      const list = document.createElement('div');
      list.className = 'nt-linkcheck-list';
      broken.forEach((entry) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'nt-linkcheck-row';
        b.title = `Open "${entry.noteTitle}"`;
        const target = document.createElement('span');
        target.className = 'nt-linkcheck-target';
        target.textContent = `[[${entry.target}]]${entry.count > 1 ? ` ×${entry.count}` : ''}`;
        const src = document.createElement('span');
        src.className = 'nt-linkcheck-src';
        src.textContent = `in ${entry.noteTitle}`;
        b.append(target, src);
        b.addEventListener('click', () => {
          ctx.close();
          openInternalTarget('note', entry.noteId);
        });
        list.append(b);
      });
      modal.append(list);
    } else {
      modal.append(modalSub('No broken wiki links. Every [[link]] finds a note or folder.'));
    }
    if (orphans.length) {
      const head = document.createElement('p');
      head.className = 'nt-modal-sub oi-notes-orphan-head';
      head.textContent = `${orphans.length} orphan ${orphans.length === 1 ? 'note' : 'notes'} (no links in or out). Pick one to open it.`;
      modal.append(head);
      const list = document.createElement('div');
      list.className = 'nt-linkcheck-list oi-notes-orphan-list';
      orphans.forEach((entry) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'nt-linkcheck-row';
        b.title = `Open "${entry.title}"`;
        const name = document.createElement('span');
        name.className = 'nt-linkcheck-target';
        name.textContent = entry.title;
        const tag = document.createElement('span');
        tag.className = 'nt-linkcheck-src';
        tag.textContent = 'no links';
        b.append(name, tag);
        b.addEventListener('click', () => {
          ctx.close();
          openInternalTarget('note', entry.id);
        });
        list.append(b);
      });
      modal.append(list);
    }
    modal.append(modalFoot([['Close', 'primary', () => ctx.close()]]));
  });
}

/* Import pasted Markdown text as a new note. */
function openImportMarkdownModal() {
  openModal((modal, ctx) => {
    modal.classList.add('wide');
    modal.append(modalHead('Import Markdown', ctx.close));
    modal.append(modalSub('Paste Markdown text. A first "# Heading" line becomes the note title.'));
    const titleInput = textField('text', '', 'Note title (optional)', 120);
    modal.append(formRow('Title', titleInput));
    const area = document.createElement('textarea');
    area.className = 'nt-textarea oi-notes-importarea';
    area.rows = 10;
    area.placeholder = '# My notes\n\nPaste Markdown here…';
    area.setAttribute('aria-label', 'Markdown text to import');
    modal.append(area);
    const err = document.createElement('p');
    err.className = 'nt-status bad';
    err.hidden = true;
    modal.append(err);
    const submit = () => {
      const text = area.value;
      if (!text.trim()) {
        err.textContent = 'Paste some Markdown text first.';
        err.hidden = false;
        area.focus();
        return;
      }
      const folderId = notesUi.big
        ? notesUi.activeFolderId && folderById(notesUi.activeFolderId) ? notesUi.activeFolderId : null
        : notesUi.listFolder && folderById(notesUi.listFolder) ? notesUi.listFolder : null;
      ctx.close();
      if (typeof createNoteFromMarkdown === 'function') createNoteFromMarkdown(text, { title: titleInput.value.trim(), folderId });
    };
    modal.append(modalFoot([['Cancel', '', () => ctx.close()], ['Import note', 'primary', submit]]));
  });
}

/* Other names that [[wiki links]] can use for a note. */
function openAliasesModal(note) {
  if (!note) return;
  const api = window.OverlayIdeasNotes;
  const current = api && typeof api.aliasesForNote === 'function' ? api.aliasesForNote(note.id) : [];
  openModal((modal, ctx) => {
    modal.classList.add('narrow');
    modal.append(modalHead(`Aliases for "${noteTitle(note)}"`, ctx.close));
    modal.append(modalSub('Other names that [[wiki links]] can use to open this note. Separate them with commas.'));
    const input = textField('text', current.join(', '), 'e.g. Boss, Wave 5 guide', 400);
    modal.append(formRow('Aliases', input));
    const submit = () => {
      const list = api && typeof api.setAliases === 'function' ? api.setAliases(note.id, input.value) : [];
      ctx.close();
      renderNotes();
      setNotesStatus(list.length ? `Saved ${list.length} ${list.length === 1 ? 'alias' : 'aliases'} for "${noteTitle(note)}".` : 'Aliases cleared.', 'good', { transient: true });
    };
    modal.append(modalFoot([['Cancel', '', () => ctx.close()], ['Save', 'primary', submit]]));
  }, { enterSubmit: true });
}

/* Rename one #hashtag in every note. */
function openRenameTagModal() {
  const counts = new Map();
  (state.notes || []).forEach((note) => {
    noteTags(note).forEach((tag) => counts.set(tag, (counts.get(tag) || 0) + 1));
  });
  const tags = Array.from(counts.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  if (!tags.length) {
    setNotesStatus('No tags yet. Add #tags in your notes first.', '');
    return;
  }
  openModal((modal, ctx) => {
    modal.classList.add('narrow');
    modal.append(modalHead('Rename tag', ctx.close));
    modal.append(modalSub('Every note with the chosen #tag changes to the new name.'));
    const sel = selectField(tags.map(([tag, count]) => [tag, `#${tag} (${count})`]));
    modal.append(formRow('Tag', sel));
    const input = textField('text', '', 'new-tag-name', 31);
    modal.append(formRow('New name', input));
    const err = document.createElement('p');
    err.className = 'nt-status bad';
    err.hidden = true;
    modal.append(err);
    const submit = () => {
      const from = sel.value;
      const raw = input.value.trim().replace(/^#/, '');
      if (!/^[A-Za-z][A-Za-z0-9_-]{0,30}$/.test(raw)) {
        err.textContent = 'Use letters, numbers, _ or - only. Start with a letter.';
        err.hidden = false;
        input.focus();
        return;
      }
      const to = raw.toLowerCase();
      if (to === from) {
        err.textContent = 'That is the same tag.';
        err.hidden = false;
        input.focus();
        return;
      }
      if (typeof NotesMd.renameTagInMarkdown !== 'function') {
        err.textContent = 'Tag rename is not ready yet.';
        err.hidden = false;
        return;
      }
      let notesChanged = 0;
      let tagsChanged = 0;
      (state.notes || []).forEach((note) => {
        let changed = 0;
        const inTitle = NotesMd.renameTagInMarkdown(note.title || '', from, to);
        if (inTitle.count) {
          note.title = inTitle.text;
          changed += inTitle.count;
        }
        walkBlocks(note.blocks || [], (block) => {
          if (block && block.type === 'text' && typeof block.text === 'string' && block.text.includes('#')) {
            const res = NotesMd.renameTagInMarkdown(block.text, from, to);
            if (res.count) {
              block.text = res.text;
              changed += res.count;
            }
          }
        });
        if (changed) {
          notesChanged += 1;
          tagsChanged += changed;
          noteTouch(note);
        }
      });
      ctx.close();
      save();
      renderNotes();
      setNotesStatus(`Renamed #${from} to #${to} in ${notesChanged} ${notesChanged === 1 ? 'note' : 'notes'} (${tagsChanged} ${tagsChanged === 1 ? 'tag' : 'tags'}).`, 'good', { transient: true });
    };
    modal.append(modalFoot([['Cancel', '', () => ctx.close()], ['Rename', 'primary', submit]]));
  }, { enterSubmit: true });
}

/* Append one note to the end of another note. */
function openMergeNoteModal(note) {
  if (!note) return;
  if (note.locked) {
    setNotesStatus('Unlock this note before merging it into another note.', 'bad');
    return;
  }
  const others = sortedNotes((state.notes || []).filter((item) => item.id !== note.id && !item.locked));
  if (!others.length) {
    setNotesStatus('No unlocked note to merge into yet. Make another note first.', '');
    return;
  }
  openModal((modal, ctx) => {
    modal.classList.add('wide');
    modal.append(modalHead(`Merge "${noteTitle(note)}" into another note`, ctx.close));
    modal.append(modalSub('This note is added to the end of the note you pick. The picked note keeps its title. This note then moves to Trash.'));
    const sel = selectField(others.map((item) => [item.id, `${noteTitle(item)}${item.folderId && folderById(item.folderId) ? ` · ${folderById(item.folderId).name}` : ''}`]));
    modal.append(formRow('Merge into', sel));
    modal.append(
      modalFoot([
        ['Cancel', '', () => ctx.close()],
        [
          'Merge',
          'primary',
          () => {
            const target = getNote(sel.value);
            ctx.close();
            if (target) mergeNotesInto(target, note);
          },
        ],
      ])
    );
  });
}

/* Pick an accent colour for a folder. It shows in the folder tree and folder chips. */
function openFolderColorModal(folderId) {
  const folder = folderById(folderId);
  if (!folder) {
    setNotesStatus('That folder is no longer there.', 'bad');
    return;
  }
  openModal((modal, ctx) => {
    modal.classList.add('narrow');
    modal.append(modalHead(`Colour for "${folder.name}"`, ctx.close));
    modal.append(modalSub('Shows as a dot in the tree, chips and folder page. Pick None to remove it.'));
    const grid = document.createElement('div');
    grid.className = 'nt-color-grid';
    const current = String(folder.color || '');
    const apply = (color) => {
      folder.color = color;
      save();
      renderNotes();
      ctx.close();
      setNotesStatus(color ? `Folder "${folder.name}" colour set.` : `Folder "${folder.name}" colour cleared.`, 'good', { transient: true });
    };
    const choices = [['', 'None']].concat((Array.isArray(Shared.NOTE_FOLDER_COLORS) ? Shared.NOTE_FOLDER_COLORS : []).map((color) => [color, color]));
    choices.forEach(([color, label]) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `nt-color-choice${current === color ? ' on' : ''}${color ? '' : ' none'}`;
      btn.dataset.color = color;
      btn.title = color ? label : 'No colour';
      btn.setAttribute('aria-label', color ? `Use colour ${color}` : 'Use no colour');
      btn.setAttribute('aria-pressed', String(current === color));
      if (color) {
        btn.style.background = color;
        btn.style.color = Shared.readableTextColor(color) || '';
      }
      const txt = document.createElement('span');
      txt.textContent = color ? (current === color ? '✓' : '') : 'None';
      btn.append(txt);
      btn.addEventListener('click', () => apply(color));
      grid.append(btn);
    });
    modal.append(grid);
    modal.append(modalFoot([['Cancel', '', () => ctx.close()]]));
  });
}

/* One export dialog for a note, a folder, or all notes. */
function openExportModal(scope) {
  const spec = scope && typeof scope === 'object' ? scope : { type: 'all' };
  const type = ['note', 'folder', 'all'].includes(spec.type) ? spec.type : 'all';
  let title = 'Export all notes';
  if (type === 'note') {
    const note = getNote(spec.id);
    title = note ? `Export "${noteTitle(note)}"` : 'Export note';
  } else if (type === 'folder') {
    const folder = folderById(spec.id);
    title = folder ? `Export folder "${folder.name}"` : 'Export folder';
  }
  openModal((modal, ctx) => {
    modal.classList.add('wide');
    modal.append(modalHead(title, ctx.close));
    modal.append(modalSub('Pick a format. The preview shows what will be saved.'));
    const formatSel = selectField(
      type === 'note'
        ? [['md', 'Markdown (.md)'], ['txt', 'Plain text (.txt)'], ['html', 'Web page (.html)'], ['zip', 'ZIP bundle (.zip)'], ['json', 'JSON (.json) — blocks kept']]
        : [['md', 'Markdown (.md) — one file'], ['txt', 'Plain text (.txt) — one file'], ['html', 'Web page (.html) — one file'], ['zip', 'ZIP bundle (.zip) — notes, folders and images']]
    );
    modal.append(formRow('Format', formatSel));
    const optionsBox = document.createElement('div');
    optionsBox.className = 'oi-notes-exportopts';
    const fmLabel = document.createElement('label');
    fmLabel.className = 'oi-notes-check';
    fmLabel.title = 'Adds title, folder, dates and tags at the top of the Markdown file';
    const fmCheck = document.createElement('input');
    fmCheck.type = 'checkbox';
    fmCheck.id = 'oiNotesExportFront';
    fmLabel.append(fmCheck, document.createTextNode(' Add YAML front matter'));
    const blLabel = document.createElement('label');
    blLabel.className = 'oi-notes-check';
    blLabel.title = 'Adds a Linked from list of notes that link to this note';
    const blCheck = document.createElement('input');
    blCheck.type = 'checkbox';
    blCheck.id = 'oiNotesExportBacklinks';
    blLabel.append(blCheck, document.createTextNode(' Add Linked from backlinks'));
    optionsBox.append(fmLabel, blLabel);
    modal.append(optionsBox);
    const exportOptions = () => ({ frontMatter: fmCheck.checked, backlinks: blCheck.checked });
    const syncExportOptions = () => {
      optionsBox.hidden = formatSel.value !== 'md';
    };
    const error = document.createElement('p');
    error.className = 'nt-status bad';
    error.hidden = true;
    const info = document.createElement('p');
    info.className = 'nt-modal-sub';
    const preview = document.createElement('pre');
    preview.className = 'nt-export-preview';
    preview.setAttribute('aria-label', 'Export preview');
    modal.append(error, info, preview);
    let seq = 0;
    let artifact = null;
    let timer = 0;

    const refresh = async () => {
      seq += 1;
      const mine = seq;
      artifact = null;
      error.hidden = true;
      preview.textContent = 'Preparing preview…';
      info.textContent = '';
      saveBtn.disabled = true;
      let next = null;
      try {
        next = await prepareExportArtifact({ type, id: spec.id }, formatSel.value, exportOptions());
      } catch (err) {
        next = null;
      }
      if (mine !== seq || !modal.isConnected) return;
      if (!next || !next.ok) {
        preview.textContent = '';
        info.textContent = next && next.empty ? 'There are no notes to export yet.' : 'Could not prepare this export.';
        info.className = 'nt-status bad';
        return;
      }
      artifact = next;
      saveBtn.disabled = false;
      info.className = 'nt-modal-sub';
      info.textContent = next.format === 'zip' ? `File: ${next.name}` : `File: ${next.name} · ${next.text.length} characters · ${next.count} ${next.count === 1 ? 'note' : 'notes'}.`;
      preview.textContent = next.previewText;
      preview.dataset.format = next.format;
    };

    const setStatus = (text, kind) => {
      info.textContent = text;
      info.className = `nt-status${kind ? ` ${kind}` : ''}`;
    };

    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'btn primary';
    saveBtn.textContent = 'Save…';
    saveBtn.disabled = true;
    saveBtn.addEventListener('click', async () => {
      if (!artifact || !artifact.ok) return;
      saveBtn.disabled = true;
      const chosen = artifact;
      let result = null;
      try {
        result = await savePreparedExport(chosen);
      } catch (err) {
        result = null;
      }
      if (!modal.isConnected) return;
      saveBtn.disabled = false;
      if (result && result.ok) {
        ctx.close();
        setNotesStatus(exportStatusText(result), 'good');
      } else if (result && result.canceled) {
        setStatus('Save canceled. Pick a folder or file name again when ready.', '');
      } else {
        setStatus('Could not export the notes.', 'bad');
      }
    });

    formatSel.addEventListener('change', () => {
      syncExportOptions();
      refresh();
    });
    fmCheck.addEventListener('change', () => refresh());
    blCheck.addEventListener('change', () => refresh());
    syncExportOptions();
    const foot = document.createElement('div');
    foot.className = 'nt-modal-foot';
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'btn';
    cancel.textContent = 'Cancel';
    cancel.addEventListener('click', () => ctx.close());
    foot.append(cancel, saveBtn);
    modal.append(foot);
    ctx.onClose = () => {
      seq += 1;
      clearTimeout(timer);
    };
    refresh();
    timer = setTimeout(() => {
      if (saveBtn.isConnected) saveBtn.focus();
    }, 0);
  });
}

function closeCheatSheet() {
  const pop = document.querySelector('.nt-cheat-pop');
  if (pop && typeof pop._ntClose === 'function') pop._ntClose();
}

/* Small Markdown reminder that opens under the ? button in the editor toolbar. */
function openCheatSheet() {
  const existing = document.querySelector('.nt-cheat-pop');
  if (existing) {
    closeCheatSheet();
    return;
  }
  const anchor = document.querySelector('.nt-cheat-btn');
  const pop = document.createElement('div');
  pop.className = 'nt-cheat-pop';
  pop.setAttribute('role', 'dialog');
  pop.setAttribute('aria-label', 'Markdown cheat sheet');
  const rows = [
    ['Heading 1', '# Big title'],
    ['Heading 2', '## Section'],
    ['Heading 3', '### Small part'],
    ['Bold', '**bold text**'],
    ['Italic', '*italic text*'],
    ['Strikethrough', '~~old text~~'],
    ['Inline code', '`code`'],
    ['Highlight', '==yellow text=='],
    ['Quote', '> quoted text'],
    ['List', '- first item  ↳ next line: - second item'],
    ['Task list', '- [ ] to do   - [x] done'],
    ['Web link', '[words](https://example.com)'],
    ['Link to a note', '[words](overlay:note/NOTE_ID)'],
    ['Jump link', '[hidden](overlay:jump/MARKER_ID)'],
    ['Folder page link', '[words](overlay:folder/FOLDER_ID)'],
    ['Table', '| Head | Head |  then  | --- | --- |  then  | cell | cell |'],
    ['Divider line', '---'],
  ];
  pop.innerHTML = `<div class="nt-cheat-head"><b>Markdown cheat sheet</b><button class="nt-icon-btn" type="button" data-cheat-close title="Close" aria-label="Close cheat sheet">×</button></div><table class="nt-cheat-table"><tbody>${rows.map(([name, code]) => `<tr><th>${esc(labelCheat(name))}</th><td><code>${esc(code)}</code></td></tr>`).join('')}</tbody></table><p class="nt-cheat-tip">Tip: the toolbar buttons write these for you. Click the ? button again to close this card.</p>`;
  function labelCheat(text) {
    return String(text);
  }
  document.body.append(pop);
  const close = () => {
    document.removeEventListener('pointerdown', onDown, true);
    document.removeEventListener('keydown', onKey, true);
    if (pop.isConnected) pop.remove();
  };
  const onDown = (event) => {
    if (!pop.contains(event.target) && event.target !== anchor) close();
  };
  const onKey = (event) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    close();
    if (anchor && anchor.isConnected) {
      try {
        anchor.focus();
      } catch (err) {
        /* optional */
      }
    }
  };
  pop._ntClose = close;
  pop.querySelector('[data-cheat-close]').addEventListener('click', close);
  document.addEventListener('pointerdown', onDown, true);
  document.addEventListener('keydown', onKey, true);
  if (anchor && typeof anchor.getBoundingClientRect === 'function') {
    const rect = anchor.getBoundingClientRect();
    const width = Math.min(420, Math.max(280, window.innerWidth - 16));
    const left = Math.max(8, Math.min(window.innerWidth - width - 8, rect.left - width + 40));
    const top = Math.max(8, Math.min(window.innerHeight - 320, rect.bottom + 8));
    pop.style.left = `${Math.round(left)}px`;
    pop.style.top = `${Math.round(top)}px`;
    pop.style.width = `${Math.round(width)}px`;
  }
}

function openLabModal() {
  openModal((modal, ctx) => {
    modal.classList.add('wide');
    const host = document.createElement('div');
    modal.append(host);
    ctx.onClose = () => {
      host.innerHTML = '';
    };
    if (window.NotesLab && typeof window.NotesLab.mount === 'function') {
      window.NotesLab.mount(host, { onClose: () => ctx.close() });
    } else {
      host.textContent = 'The preview test is not available.';
    }
  });
}
