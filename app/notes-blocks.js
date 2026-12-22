'use strict';

/* Block rendering for the Notes editor: text, image, drawing, separators,
   zones, rows, plus media painting and drag-and-drop images. */

function bctl(label, title, disabled, onClick, cls) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `nt-bctl${cls ? ` ${cls}` : ''}`;
  b.textContent = label;
  if (title) {
    b.title = title;
    b.setAttribute('aria-label', title);
  }
  b.disabled = Boolean(disabled);
  if (onClick) {
    b.addEventListener('click', (event) => {
      event.stopPropagation();
      onClick(event);
    });
  }
  return b;
}

function tinyBtn(label, title, onClick) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'btn tiny';
  b.textContent = label;
  if (title) b.title = title;
  b.addEventListener('click', (event) => {
    event.stopPropagation();
    onClick(event);
  });
  return b;
}

function thicknessField(note, block, label, min, max) {
  const wrap = document.createElement('span');
  wrap.className = 'nt-bfield';
  const name = document.createElement('span');
  name.textContent = label;
  const input = document.createElement('input');
  input.type = 'number';
  input.min = String(min);
  input.max = String(max);
  input.value = String(block.thickness);
  input.setAttribute('aria-label', label);
  input.addEventListener('click', (event) => event.stopPropagation());
  input.addEventListener('change', () => {
    const next = clamp(Math.round(Number(input.value) || block.thickness), min, max);
    input.value = String(next);
    if (next === block.thickness) return;
    pushNoteUndo(note);
    block.thickness = next;
    keepLineFocus();
    noteTouch(note);
    renderNotes();
  });
  wrap.append(name, input);
  if (block.type === 'divider') {
    wrap.append(tinyBtn('Thin', 'Thin line (2 px)', () => { if (block.thickness !== 2) { pushNoteUndo(note); block.thickness = 2; keepLineFocus(); noteTouch(note); renderNotes(); } }));
    wrap.append(tinyBtn('Thick', 'Thick line (10 px)', () => { if (block.thickness !== 10) { pushNoteUndo(note); block.thickness = 10; keepLineFocus(); noteTouch(note); renderNotes(); } }));
  }
  return wrap;
}

/* Style changes re-render the editor; put the caret back in the active line. */
function keepLineFocus() {
  if (notesUi.lineEdit) notesUi.focusLineEdit = true;
}

function colOnlyVsep(col) {
  return noteColIsLine(col);
}

function toneSelect(note, block, tones) {
  const sel = document.createElement('select');
  sel.className = 'nt-bselect';
  sel.title = 'Line colour';
  sel.setAttribute('aria-label', 'Line colour');
  tones.forEach((tone) => {
    const opt = document.createElement('option');
    opt.value = tone;
    opt.textContent = tone.charAt(0).toUpperCase() + tone.slice(1);
    opt.selected = (block.tone || 'accent') === tone;
    sel.append(opt);
  });
  sel.addEventListener('click', (event) => event.stopPropagation());
  sel.addEventListener('change', () => {
    pushNoteUndo(note);
    block.tone = sel.value;
    keepLineFocus();
    noteTouch(note);
    renderNotes();
  });
  return sel;
}

async function removeRowColumn(note, rowBlock, ci) {
  if (!rowBlock || !Array.isArray(rowBlock.columns) || rowBlock.columns.length <= 1) return;
  const removed = rowBlock.columns[ci];
  if (!removed) return;
  let hasContent = false;
  walkBlocks(removed.blocks || [], (b) => {
    if (b.type === 'image' || b.type === 'drawing') hasContent = true;
    else if ((b.type === 'text' || b.type === 'callout') && String(b.text || '').trim()) hasContent = true;
  });
  if (hasContent) {
    const ok = await askConfirm({
      title: 'Remove column',
      message: 'Remove this column and the blocks in it? You can get it back with Ctrl+Z.',
      okLabel: 'Remove column',
    });
    if (!ok) return;
  }
  const mediaIds = new Set();
  walkBlocks(removed.blocks || [], (b) => {
    if (b.type === 'image') {
      if (b.mediaId) mediaIds.add(b.mediaId);
      if (b.drawId) mediaIds.add(b.drawId);
    } else if (b.type === 'drawing' && b.mediaId) mediaIds.add(b.mediaId);
  });
  await rememberMediaForUndo(mediaIds);
  /* The note may have changed while the dialog was open: find the row and column again. */
  const liveRow = findBlockById(note.blocks, rowBlock.id);
  if (!liveRow || liveRow.type !== 'row') return;
  const ciNow = liveRow.columns.indexOf(removed);
  if (ciNow < 0) return;
  pushNoteUndo(note);
  liveRow.columns.splice(ciNow, 1);
  walkBlocks(removed.blocks || [], (b) => {
    clearLineIfRemoved(note, b);
    clearPendingForBlock(note, b);
  });
  /* A line with no content column on both sides goes away with the column. */
  const contentCols = liveRow.columns.filter((col) => !noteColIsLine(col));
  if (!contentCols.length) liveRow.columns = [{ flex: 1, blocks: [] }];
  else if (contentCols.length === 1 && liveRow.columns.length > 1) liveRow.columns = contentCols;
  keepLineFocus();
  noteTouch(note);
  renderNotes();
  if (mediaIds.size) deleteUnusedMedia(mediaIds);
}

function makeAddBar(note, cpath, locked) {
  const bar = document.createElement('div');
  bar.className = 'nt-addbar';
  if (locked) return bar;
  const sel = document.createElement('select');
  sel.setAttribute('aria-label', 'Add block');
  const canNest = (Array.isArray(cpath) ? cpath.length : 0) < Shared.MAX_NOTE_DEPTH - 1;
  sel.innerHTML = `<option value="">+ Add block…</option><option value="text">Text</option><option value="image">Image…</option><option value="drawing">Drawing</option><option value="marker">Jump marker</option><option value="divider">Horizontal separator</option><option value="vsep">Vertical separator</option>${canNest ? '<option value="zone">Zone</option><option value="row">Row (columns)</option>' : ''}`;
  sel.addEventListener('click', (event) => event.stopPropagation());
  sel.addEventListener('change', () => {
    const type = sel.value;
    sel.value = '';
    if (type) addBlockToContainer(note, cpath, type);
  });
  bar.append(sel);
  return bar;
}

function renderBlockList(note, host, cpath, depth, locked) {
  const container = containerFromPath(note, cpath);
  container.forEach((block, index) => {
    host.append(renderOneBlock(note, block, cpath, index, depth, locked));
  });
}

function startImageResize(event, wrap, note, block) {
  if (event.button !== 0) return;
  event.preventDefault();
  event.stopPropagation();
  const startX = event.clientX;
  const startW = block.width;
  const parentW = wrap.parentElement ? wrap.parentElement.clientWidth : 300;
  let pushed = false;
  const move = (ev) => {
    const delta = ev.clientX - startX;
    const next = clamp(Math.round(startW + (delta / Math.max(80, parentW)) * 100), 10, 100);
    if (next === block.width) return;
    if (!pushed) {
      pushNoteUndo(note);
      pushed = true;
    }
    block.width = next;
    wrap.style.width = `${next}%`;
  };
  const up = () => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', up);
    if (pushed) noteTouch(note);
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
}

/* The content columns on each side of a line column inside a row. */
function adjacentContentColumns(rowEl, rowBlock, ci) {
  const cols = Array.from(rowEl.children).filter((el) => el.classList.contains('nt-col'));
  let li = ci - 1;
  while (li >= 0 && cols[li] && cols[li].classList.contains('nt-col-vsep')) li -= 1;
  let ri = ci + 1;
  while (ri < cols.length && cols[ri] && cols[ri].classList.contains('nt-col-vsep')) ri += 1;
  if (li < 0 || ri >= cols.length) return null;
  const leftCol = rowBlock.columns[li];
  const rightCol = rowBlock.columns[ri];
  if (!leftCol || !rightCol || noteColIsLine(leftCol) || noteColIsLine(rightCol)) return null;
  return { cols, li, ri, leftEl: cols[li], rightEl: cols[ri], leftCol, rightCol };
}

/* Drag the vertical line left or right to split the row unevenly. */
function startVlineResize(event, rowEl, rowBlock, ci, note) {
  if (!note || note.locked || event.button !== 0) return;
  if (typeof getComputedStyle === 'function' && getComputedStyle(rowEl).flexDirection === 'column') return;
  const pair = adjacentContentColumns(rowEl, rowBlock, ci);
  if (!pair) return;
  const lw = pair.leftEl.getBoundingClientRect().width;
  const rw = pair.rightEl.getBoundingClientRect().width;
  const total = lw + rw;
  if (total < 40) return;
  event.preventDefault();
  event.stopPropagation();
  const startX = event.clientX;
  const sumFlex = Number(pair.leftCol.flex) + Number(pair.rightCol.flex);
  const minPx = Math.min(36, total / 2);
  let moved = false;
  const move = (ev) => {
    const dx = ev.clientX - startX;
    if (!moved && Math.abs(dx) < 3) return;
    if (!moved) {
      pushNoteUndo(note);
      moved = true;
      document.body.classList.add('nt-resizing');
    }
    const nl = clamp(lw + dx, minPx, total - minPx);
    const ratio = nl / total;
    const lf = clamp(Math.round(sumFlex * ratio * 100) / 100, 0.2, 4);
    const rf = clamp(Math.round((sumFlex - lf) * 100) / 100, 0.2, 4);
    pair.leftCol.flex = lf;
    pair.rightCol.flex = rf;
    pair.leftEl.style.flex = `${lf} 1 0%`;
    pair.rightEl.style.flex = `${rf} 1 0%`;
  };
  const up = () => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', up);
    document.body.classList.remove('nt-resizing');
    if (moved) {
      keepLineFocus();
      noteTouch(note);
      renderNotes();
    }
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
}

function renderOneBlock(note, block, cpath, index, depth, locked) {
  const el = document.createElement('div');
  el.className = `nt-block nt-block-${block.type}${locked ? ' locked' : ''}`;
  el.dataset.blockId = block.id;
  el.dataset.cpath = JSON.stringify(cpath);
  el.dataset.bindex = String(index);
  el.dataset.type = block.type;
  const bar = document.createElement('div');
  bar.className = 'nt-block-bar';
  const content = document.createElement('div');
  content.className = 'nt-block-content';
  let rowHandle = null;

  if (!locked) {
    const container = containerFromPath(note, cpath);
    bar.append(bctl('↑', 'Move up (Shift: to top)', index === 0, (event) => (event && event.shiftKey ? moveBlockToEdge(note, cpath, index, 'top') : moveBlock(note, cpath, index, -1))));
    bar.append(bctl('↓', 'Move down (Shift: to bottom)', index === container.length - 1, (event) => (event && event.shiftKey ? moveBlockToEdge(note, cpath, index, 'bottom') : moveBlock(note, cpath, index, 1))));
    bar.append(bctl('⧉', 'Duplicate block', container.length >= Shared.MAX_NOTE_BLOCKS, () => duplicateBlock(note, cpath, index)));
  }
  const tag = (text, parent) => {
    const span = document.createElement('span');
    span.className = 'nt-btag';
    span.textContent = text;
    (parent || bar).append(span);
  };

  if (block.type === 'text') {
    if (!locked) {
      tag(Number(block.size) ? `Text · ${NOTE_TEXT_SIZE_LABELS[clamp(Math.round(Number(block.size) || 0), -1, 2) + 1]}` : 'Text');
      const words = typeof NotesMd !== 'undefined' && NotesMd.countWords ? NotesMd.countWords(block.text) : 0;
      if (words) tag(`${words} ${words === 1 ? 'word' : 'words'}`);
    }
    renderTextBlock(content, note, block, locked);
  } else if (block.type === 'callout') {
    if (!locked) {
      tag('Callout');
      const toneSel = document.createElement('select');
      toneSel.className = 'nt-bselect';
      toneSel.title = 'Callout tone';
      toneSel.setAttribute('aria-label', 'Callout tone');
      [['note', 'Note'], ['tip', 'Tip'], ['warning', 'Warning'], ['danger', 'Danger']].forEach(([value, label]) => {
        const opt = document.createElement('option');
        opt.value = value;
        opt.textContent = label;
        opt.selected = block.tone === value;
        toneSel.append(opt);
      });
      toneSel.addEventListener('click', (event) => event.stopPropagation());
      toneSel.addEventListener('change', () => {
        pushNoteUndo(note);
        block.tone = toneSel.value;
        keepLineFocus();
        noteTouch(note);
        renderNotes();
      });
      bar.append(toneSel);
    }
    const wrap = document.createElement('div');
    wrap.className = `nt-callout nt-callout-${block.tone || 'note'}`;
    renderTextBlock(wrap, note, block, locked);
    content.append(wrap);
  } else if (block.type === 'marker') {
    if (!locked) tag('Jump marker');
    const cardEl = document.createElement('div');
    cardEl.className = 'nt-marker';
    const flag = document.createElement('span');
    flag.className = 'nt-marker-flag';
    flag.textContent = '⚑';
    flag.title = 'Jump marker';
    cardEl.append(flag);
    if (locked) {
      const label = document.createElement('span');
      label.className = 'nt-marker-label';
      label.textContent = String(block.label || '').trim() || 'Marker';
      cardEl.append(label);
    } else {
      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'nt-marker-input';
      input.maxLength = 80;
      input.value = block.label === 'Marker' ? '' : String(block.label || '');
      input.placeholder = 'Marker name';
      input.setAttribute('aria-label', 'Jump marker name');
      let before = null;
      let startValue = input.value;
      input.addEventListener('click', (event) => event.stopPropagation());
      input.addEventListener('focus', () => {
        before = noteSnapshot(note);
        startValue = input.value;
      });
      input.addEventListener('input', () => {
        block.label = input.value.slice(0, 80);
        noteTouch(note);
      });
      input.addEventListener('blur', () => {
        const label = input.value.trim().slice(0, 80) || 'Marker';
        const changed = input.value !== startValue;
        block.label = label;
        input.value = label === 'Marker' ? '' : label;
        if (changed && before) pushNoteUndoSnapshot(note, before);
        before = null;
        if (changed) noteTouch(note);
      });
      input.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          input.blur();
        } else if (event.key === 'Escape') {
          event.preventDefault();
          input.value = startValue;
          block.label = input.value.trim().slice(0, 80) || 'Marker';
          before = null;
          noteTouch(note);
          input.blur();
        }
      });
      cardEl.append(input);
      const copyLink = tinyBtn('Copy link', 'Copy a jump link for this marker', () => {
        const label = String(block.label || '').trim() || 'Marker';
        const safeLabel = label.replace(/[\[\]\n]/g, '').slice(0, 60) || 'Jump here';
        copyNoteText(`[${safeLabel}](overlay:jump/${block.id})`).then((ok) => {
          setNotesStatus(ok ? `Copied jump link to "${label}".` : 'Could not copy the link.', ok ? 'good' : 'bad');
        });
      });
      cardEl.append(copyLink);
    }
    content.append(cardEl);
  } else if (block.type === 'image') {
    if (!locked) {
      tag('Image');
      bar.append(tinyBtn('Text beside', 'Put a text box to the right of this image', () => textBesideBlock(note, cpath, index)));
      bar.append(tinyBtn('Crop', 'Crop this image', () => openCropModal(note, block)));
      bar.append(tinyBtn('Rotate', 'Rotate this image 90° clockwise', () => rotateImageBlock(note, block)));
      bar.append(tinyBtn(block.alt ? 'Alt ✓' : 'Alt', 'Set or change the image description (alt text)', () => openAltPrompt(note, block)));
      bar.append(tinyBtn(block.drawId ? 'Draw on top ✓' : 'Draw on top', 'Draw over this image', () => openImageDrawModal(note, block)));
    }
    const wrap = document.createElement('div');
    wrap.className = 'nt-image';
    wrap.style.width = `${block.width}%`;
    const box = document.createElement('div');
    box.className = 'nt-image-box';
    const canvas = document.createElement('canvas');
    canvas.className = 'nt-img-canvas';
    canvas.dataset.media = block.mediaId;
    canvas.dataset.draw = block.drawId || '';
    canvas.dataset.crop = block.crop ? JSON.stringify(block.crop) : '';
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', block.name || block.alt || 'Note image');
    /* Click the picture to zoom it in a lightbox. */
    canvas.title = 'Click to zoom';
    canvas.style.cursor = 'zoom-in';
    canvas.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (window.OverlayIdeasNotes && typeof window.OverlayIdeasNotes.openLightbox === 'function') {
        window.OverlayIdeasNotes.openLightbox(note, block, canvas);
      }
    });
    box.append(canvas);
    if (!locked) {
      const handle = document.createElement('div');
      handle.className = 'nt-resize-handle';
      handle.title = 'Drag to resize';
      handle.addEventListener('pointerdown', (event) => startImageResize(event, wrap, note, block));
      box.append(handle);
    }
    wrap.append(box);
    if (locked) {
      if (block.caption) {
        const cap = document.createElement('div');
        cap.className = 'nt-image-cap nt-image-cap-read';
        cap.textContent = block.caption;
        wrap.append(cap);
      }
    } else {
      const cap = document.createElement('input');
      cap.type = 'text';
      cap.className = 'nt-image-cap';
      cap.maxLength = 200;
      cap.value = block.caption || '';
      cap.placeholder = 'Caption';
      cap.setAttribute('aria-label', 'Image caption');
      cap.title = 'Caption under the image';
      cap.addEventListener('input', () => {
        block.caption = cap.value.slice(0, 200);
        save();
      });
      wrap.append(cap);
    }
    content.append(wrap);
  } else if (block.type === 'drawing') {
    if (!locked) {
      tag('Drawing');
      bar.append(tinyBtn('Text beside', 'Put a text box to the right of this drawing', () => textBesideBlock(note, cpath, index)));
      bar.append(tinyBtn('Edit drawing', 'Open the drawing pad', () => openDrawingModal(note, { block })));
    }
    const wrap = document.createElement('div');
    wrap.className = 'nt-drawing';
    wrap.style.width = `${block.width}%`;
    const img = document.createElement('img');
    img.dataset.media = block.mediaId || '';
    img.alt = 'Drawing';
    img.title = locked ? 'Drawing' : 'Click to edit the drawing';
    if (!locked) {
      img.addEventListener('click', (event) => {
        event.stopPropagation();
        openDrawingModal(note, { block });
      });
    }
    wrap.append(img);
    content.append(wrap);
  } else if (block.type === 'divider') {
    if (!locked) {
      tag('H line');
      bar.append(thicknessField(note, block, 'Thickness', 1, 32));
    }
    if (!locked) bar.append(toneSelect(note, block, Shared.NOTE_DIVIDER_TONES));
    const line = document.createElement('div');
    line.className = `nt-divider nt-tone-${block.tone || 'accent'}`;
    line.style.height = `${block.thickness}px`;
    line.setAttribute('aria-hidden', 'true');
    content.append(line);
  } else if (block.type === 'vsep') {
    if (!locked) {
      tag('V line');
      bar.append(thicknessField(note, block, 'Thickness', 1, 32));
    }
    if (!locked) bar.append(toneSelect(note, block, Shared.NOTE_DIVIDER_TONES));
    const wrap = document.createElement('div');
    wrap.className = 'nt-vsep';
    const line = document.createElement('div');
    line.className = `nt-vline nt-tone-${block.tone || 'accent'}`;
    line.style.setProperty('--nt-thick', `${block.thickness}px`);
    line.setAttribute('aria-hidden', 'true');
    wrap.append(line);
    content.append(wrap);
  } else if (block.type === 'zone') {
    if (!locked) {
      tag('Zone');
      const swatches = document.createElement('span');
      swatches.className = 'nt-zone-swatches';
      Shared.NOTE_ZONE_COLORS.forEach((color) => {
        const sw = document.createElement('button');
        sw.type = 'button';
        sw.className = `nt-zone-swatch${String(block.color).toLowerCase() === color.toLowerCase() ? ' on' : ''}`;
        sw.style.background = color;
        sw.title = `Zone colour ${color}`;
        sw.setAttribute('aria-label', `Zone colour ${color}`);
        sw.addEventListener('click', (event) => {
          event.stopPropagation();
          if (String(block.color).toLowerCase() === color.toLowerCase()) return;
          pushNoteUndo(note);
          block.color = color;
          keepLineFocus();
          noteTouch(note);
          renderNotes();
        });
        swatches.append(sw);
      });
      bar.append(swatches);
      const picker = document.createElement('input');
      picker.type = 'color';
      picker.className = 'nt-zone-color';
      picker.value = /^#[0-9a-f]{6}$/i.test(block.color) ? block.color : '#f2e06e';
      picker.title = 'Custom zone colour';
      picker.setAttribute('aria-label', 'Custom zone colour');
      picker.addEventListener('click', (event) => event.stopPropagation());
      picker.addEventListener('change', () => {
        if (picker.value === block.color) return;
        pushNoteUndo(note);
        block.color = picker.value;
        keepLineFocus();
        noteTouch(note);
        renderNotes();
      });
      bar.append(picker);
    }
    const zone = document.createElement('div');
    zone.className = `nt-zone${isLightHex(block.color) ? '' : ' dark'}`;
    zone.style.background = block.color;
    const zb = document.createElement('div');
    zb.className = 'nt-zone-blocks';
    const childPath = cpath.concat([{ i: index, col: -1 }]);
    zb.dataset.cpath = JSON.stringify(childPath);
    renderBlockList(note, zb, childPath, depth + 1, locked);
    if (!locked) zb.append(makeAddBar(note, childPath, locked));
    zone.append(zb);
    content.append(zone);
  } else if (block.type === 'row') {
    if (!locked) {
      tag('Row');
      block.columns.forEach((col, ci) => {
        const seg = document.createElement('span');
        seg.className = 'nt-colctl';
        const isLine = colOnlyVsep(col);
        tag(isLine ? 'Line' : `Col ${ci + 1}`, seg);
        if (!isLine) {
          seg.append(bctl('−', `Narrower column ${ci + 1}`, col.flex <= 0.2, () => { const next = clamp(Math.round((Number(col.flex) - 0.25) * 100) / 100, 0.2, 4); if (next === col.flex) return; pushNoteUndo(note); col.flex = next; keepLineFocus(); noteTouch(note); renderNotes(); }));
          seg.append(bctl('+', `Wider column ${ci + 1}`, col.flex >= 4, () => { const next = clamp(Math.round((Number(col.flex) + 0.25) * 100) / 100, 0.2, 4); if (next === col.flex) return; pushNoteUndo(note); col.flex = next; keepLineFocus(); noteTouch(note); renderNotes(); }));
        }
        seg.append(bctl('×', isLine ? 'Remove vertical line' : `Remove column ${ci + 1}`, block.columns.length <= 1, () => removeRowColumn(note, block, ci), 'danger'));
        bar.append(seg);
      });
      const contentCount = block.columns.filter((c) => !colOnlyVsep(c)).length;
      const addCol = tinyBtn('+ Column', 'Add a column (max 4)', () => {
        if (block.columns.filter((c) => !colOnlyVsep(c)).length >= Shared.MAX_NOTE_ROW_CONTENT_COLUMNS) return;
        pushNoteUndo(note);
        block.columns.push({ flex: 1, blocks: [] });
        keepLineFocus();
        noteTouch(note);
        renderNotes();
      });
      addCol.disabled = contentCount >= Shared.MAX_NOTE_ROW_CONTENT_COLUMNS;
      bar.append(addCol);
      const hasLine = rowHasLineColumn(block);
      const addLine = tinyBtn('+ V line', hasLine ? 'This row already has a vertical line' : 'Add a vertical line column between the columns', () => {
        if (rowHasLineColumn(block)) return;
        const at = block.columns.length <= 1 ? block.columns.length : Math.min(block.columns.length - 1, Math.max(1, Math.floor(block.columns.length / 2)));
        addVsepColumnToRow(note, cpath, index, at);
      });
      addLine.disabled = hasLine;
      bar.append(addLine);
    }
    const row = document.createElement('div');
    row.className = 'nt-row';
    block.columns.forEach((col, ci) => {
      const colEl = document.createElement('div');
      const onlyLine = colOnlyVsep(col);
      const emptyCol = !onlyLine && !(Array.isArray(col.blocks) && col.blocks.length);
      colEl.className = `nt-col${onlyLine ? ' nt-col-vsep' : ''}${emptyCol ? ' nt-col-empty' : ''}`;
      if (onlyLine) {
        const lineBlock = col.blocks.find((b) => b && b.type === 'vsep');
        const thick = Math.max(2, Number(lineBlock && lineBlock.thickness) || 2);
        const hit = Math.max(24, thick + 22);
        colEl.style.flex = `0 0 ${hit}px`;
      } else {
        colEl.style.flex = `${col.flex} 1 0%`;
      }
      const cblocks = document.createElement('div');
      cblocks.className = 'nt-col-blocks';
      const childPath = cpath.concat([{ i: index, col: ci }]);
      cblocks.dataset.cpath = JSON.stringify(childPath);
      renderBlockList(note, cblocks, childPath, depth + 1, locked);
      if (!locked && !onlyLine) {
        if (emptyCol) {
          const hint = document.createElement('div');
          hint.className = 'nt-col-hint';
          hint.textContent = 'Drop text, image or chip here';
          hint.setAttribute('aria-hidden', 'true');
          cblocks.append(hint);
        }
        cblocks.append(makeAddBar(note, childPath, locked));
      }
      colEl.append(cblocks);
      row.append(colEl);
      if (onlyLine && !locked) {
        const grip = cblocks.querySelector('.nt-vsep');
        if (grip) {
          grip.title = 'Drag left or right to change the column widths. Double-click to make them equal.';
          grip.addEventListener('pointerdown', (event) => startVlineResize(event, row, block, ci, note));
          grip.addEventListener('dblclick', (event) => {
            event.preventDefault();
            event.stopPropagation();
            const pair = adjacentContentColumns(row, block, ci);
            if (!pair) return;
            const eq = clamp(Math.round(((Number(pair.leftCol.flex) + Number(pair.rightCol.flex)) / 2) * 100) / 100, 0.2, 4);
            if (Number(pair.leftCol.flex) === eq && Number(pair.rightCol.flex) === eq) return;
            pushNoteUndo(note);
            pair.leftCol.flex = eq;
            pair.rightCol.flex = eq;
            keepLineFocus();
            noteTouch(note);
            renderNotes();
          });
        }
      }
    });
    content.append(row);
    if (!locked) {
      /* Small handle: hover or click it to open the row tools. */
      rowHandle = document.createElement('button');
      rowHandle.type = 'button';
      rowHandle.className = 'nt-row-handle';
      rowHandle.textContent = 'Row ▾';
      rowHandle.title = 'Row tools: columns, width, vertical line';
      rowHandle.setAttribute('aria-label', 'Row tools');
      rowHandle.addEventListener('click', (event) => {
        event.stopPropagation();
        const ed = el.closest('.nt-editor');
        const next = !el.classList.contains('nt-bar-open');
        if (ed) ed.querySelectorAll('.nt-block-row.nt-bar-open').forEach((other) => other.classList.remove('nt-bar-open'));
        if (next) el.classList.add('nt-bar-open');
      });
    }
  }

  if (!locked) {
    bar.append(bctl('×', 'Delete block', false, () => deleteBlock(note, cpath, index), 'danger'));
  }
  el.append(bar, content);
  if (rowHandle) el.append(rowHandle);
  return el;
}

/* ---------- Media painting ---------- */

function hydrateMedia(root) {
  if (!root || typeof root.querySelectorAll !== 'function') return;
  root.querySelectorAll('canvas[data-media]').forEach((canvas) => {
    if (canvas.dataset.hydrated === '1') return;
    canvas.dataset.hydrated = '1';
    paintImageCanvas(canvas);
  });
  root.querySelectorAll('img[data-media]:not(.md-img)').forEach((img) => {
    if (img.dataset.hydrated === '1') return;
    img.dataset.hydrated = '1';
    hydrateDrawingImage(img);
  });
  root.querySelectorAll('.md-img[data-media]').forEach((img) => {
    if (img.dataset.hydrated === '1') return;
    img.dataset.hydrated = '1';
    loadNoteMedia(img.dataset.media).then((url) => {
      if (!img.isConnected) return;
      if (url) img.src = url;
      else {
        const box = document.createElement('div');
        box.className = 'nt-media-missing';
        box.textContent = 'Image file is missing.';
        img.replaceWith(box);
      }
    });
  });
}

async function paintImageCanvas(canvas) {
  const id = canvas.dataset.media;
  const url = await loadNoteMedia(id);
  if (!canvas.isConnected) return;
  const img = url ? await loadImageEl(url) : null;
  if (!canvas.isConnected) return;
  if (!img) {
    const box = document.createElement('div');
    box.className = 'nt-media-missing';
    box.textContent = 'Image file is missing.';
    canvas.replaceWith(box);
    return;
  }
  let crop = null;
  try {
    crop = canvas.dataset.crop ? JSON.parse(canvas.dataset.crop) : null;
  } catch (err) {
    crop = null;
  }
  if (!crop || !(crop.w > 0) || !(crop.h > 0)) crop = { x: 0, y: 0, w: 1, h: 1 };
  const sw = Math.max(1, img.naturalWidth * crop.w);
  const sh = Math.max(1, img.naturalHeight * crop.h);
  const scale = Math.min(1, 1400 / sw, 1400 / sh);
  const cw = Math.max(1, Math.round(sw * scale));
  const ch = Math.max(1, Math.round(sh * scale));
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, cw, ch);
  ctx.drawImage(img, img.naturalWidth * crop.x, img.naturalHeight * crop.y, sw, sh, 0, 0, cw, ch);
  if (canvas.dataset.draw) {
    const dUrl = await loadNoteMedia(canvas.dataset.draw);
    const dImg = dUrl ? await loadImageEl(dUrl) : null;
    /* The drawing layer is saved at the full image size, so the same crop
       keeps every stroke on the same spot after a later re-crop. */
    if (dImg && canvas.isConnected && canvas.dataset.draw) {
      const dw = dImg.naturalWidth || cw;
      const dh = dImg.naturalHeight || ch;
      ctx.drawImage(dImg, dw * crop.x, dh * crop.y, dw * crop.w, dh * crop.h, 0, 0, cw, ch);
    }
  }
}

async function hydrateDrawingImage(img) {
  const id = img.dataset.media;
  if (!id) {
    const box = document.createElement('div');
    box.className = 'nt-media-missing';
    box.textContent = 'Drawing is empty. Use Edit drawing to draw.';
    img.replaceWith(box);
    return;
  }
  const url = await loadNoteMedia(id);
  if (!img.isConnected) return;
  if (!url) {
    const box = document.createElement('div');
    box.className = 'nt-media-missing';
    box.textContent = 'Drawing file is missing.';
    img.replaceWith(box);
    return;
  }
  img.src = url;
}

/* ---------- Chips rail and drag-drop ---------- */

const NOTE_CHIPS = [
  {
    type: 'text',
    label: 'Text box',
    title: 'Drag into the note, or click to add a text box at the end',
    icon: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="2.5" y="3.5" width="11" height="9" rx="1"/><path d="M5 6.5h6M5 9.5h4"/></svg>',
  },
  {
    type: 'heading',
    label: 'Heading',
    title: 'Drag into the note, or click to add a heading at the end (# Heading)',
    icon: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><path d="M4 3.5v9M12 3.5v9M4 8h8"/></svg>',
  },
  {
    type: 'image',
    label: 'Image',
    title: 'Drag into the note, or click to pick an image file',
    icon: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="2.5" y="3.5" width="11" height="9" rx="1"/><circle cx="6" cy="6.5" r="1"/><path d="M3.5 11l3-3 2.5 2.5 1.5-1.5 2 2"/></svg>',
  },
  {
    type: 'drawing',
    label: 'Drawing',
    title: 'Drag into the note, or click to add and draw',
    icon: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M3 12.5l1-3 7-7 2 2-7 7-3 1z"/><path d="M9.5 3.5l2 2"/></svg>',
  },
  {
    type: 'marker',
    label: 'Jump marker',
    title: 'Add a named point that jump links can go to',
    icon: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 2.5v11"/><path d="M4 3h7.5l-1.8 2.6L11.5 8H4"/></svg>',
  },
  {
    type: 'callout',
    label: 'Callout',
    title: 'Drag into the note, or click to add a callout box at the end',
    icon: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="2.5" y="3.5" width="11" height="9" rx="2"/><path d="M5 7h6M5 10h4"/></svg>',
  },
  {
    type: 'divider',
    label: 'H line',
    title: 'Drag between blocks, or click to add a horizontal line at the end',
    icon: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M2 8h12"/></svg>',
  },
  {
    type: 'vsep',
    label: 'V line',
    title: 'Click to split the note into two columns with a line, or drag onto a Row. Drag the line to change column widths.',
    icon: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M8 2v12"/></svg>',
  },
  {
    type: 'zone',
    label: 'Zone',
    title: 'Drag into the note, or click to add a coloured zone at the end',
    icon: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="2.5" y="3.5" width="11" height="9" rx="1" fill="currentColor" fill-opacity=".22"/><rect x="2.5" y="3.5" width="11" height="9" rx="1"/></svg>',
  },
  {
    type: 'row',
    label: 'Row',
    title: 'Drag into the note, or click to add a row of columns at the end',
    icon: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="2.5" y="3.5" width="4.5" height="9" rx="1"/><rect x="9" y="3.5" width="4.5" height="9" rx="1"/></svg>',
  },
];

function fillChipRail(root, note) {
  const rail = root.querySelector('[data-role="rail"]');
  if (!rail) return;
  NOTE_CHIPS.forEach((item) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'nt-chip';
    chip.draggable = true;
    chip.dataset.add = item.type;
    chip.title = item.title;
    chip.innerHTML = `<span class="nt-chip-ic" aria-hidden="true">${item.icon}</span><span class="nt-chip-lb">${item.label}</span>`;
    chip.addEventListener('click', (event) => {
      event.stopPropagation();
      if (note.locked) return;
      addBlockToContainer(note, [], item.type);
    });
    chip.addEventListener('dragstart', (event) => {
      if (note.locked) {
        event.preventDefault();
        return;
      }
      notesUi.dragType = item.type;
      root.classList.add('nt-dragging-chip');
      try {
        event.dataTransfer.effectAllowed = 'copy';
        event.dataTransfer.setData('text/plain', `overlay-note:${item.type}`);
      } catch (err) {
        /* data transfer is optional */
      }
    });
    chip.addEventListener('dragend', () => clearNoteDrag(root));
    rail.append(chip);
  });
  /* Table of contents chip: builds a TOC from the headings in this note. */
  const tocChip = document.createElement('button');
  tocChip.type = 'button';
  tocChip.className = 'nt-chip';
  tocChip.dataset.add = 'toc';
  tocChip.title = 'Add a table of contents from the headings in this note';
  tocChip.innerHTML = '<span class="nt-chip-ic" aria-hidden="true">☰</span><span class="nt-chip-lb">Contents</span>';
  tocChip.addEventListener('click', (event) => {
    event.stopPropagation();
    if (note.locked) return;
    if (typeof insertTocBlock === 'function') insertTocBlock(note);
  });
  rail.append(tocChip);
}

function clearDropMarkers(root) {
  if (!root) return;
  root.querySelectorAll('.nt-drop-before, .nt-drop-after, .nt-drop-empty').forEach((el) => {
    el.classList.remove('nt-drop-before', 'nt-drop-after', 'nt-drop-empty');
  });
  root.querySelectorAll('.nt-col-target').forEach((el) => el.classList.remove('nt-col-target'));
  root.querySelectorAll('.nt-col-drop').forEach((el) => el.remove());
}

function clearNoteDrag(root) {
  if (!root) return;
  notesUi.dragType = null;
  root.classList.remove('nt-dragging-chip', 'nt-dropping');
  clearDropMarkers(root);
}

/* The content column of a row that is nearest to the pointer (side by side or stacked). */
function nearestContentColEl(rowEl, x, y) {
  const cols = Array.from(rowEl.children).filter((el) => el.classList.contains('nt-col') && !el.classList.contains('nt-col-vsep'));
  if (!cols.length) return null;
  const stacked = typeof getComputedStyle === 'function' && getComputedStyle(rowEl).flexDirection === 'column';
  let best = null;
  let bestDist = Infinity;
  cols.forEach((col) => {
    const r = col.getBoundingClientRect();
    const d = stacked
      ? (y < r.top ? r.top - y : y > r.bottom ? y - r.bottom : 0)
      : (x < r.left ? r.left - x : x > r.right ? x - r.right : 0);
    if (d < bestDist) {
      bestDist = d;
      best = col;
    }
  });
  return best;
}

function slotInContainer(container, event) {
  let cpath = [];
  try {
    cpath = JSON.parse(container.dataset.cpath || '[]');
  } catch (err) {
    cpath = [];
  }
  const blocks = Array.from(container.children).filter((el) => el.classList.contains('nt-block'));
  let index = blocks.length;
  for (let i = 0; i < blocks.length; i += 1) {
    const rect = blocks[i].getBoundingClientRect();
    if (event.clientY < rect.top + rect.height / 2) {
      index = i;
      break;
    }
  }
  return { kind: 'container', container, cpath, index, blocks };
}

/* Where a dragged chip or image lands: a gap in a block list, a column of a row, or a column gap in a row for a V line. */
function chipDropSlot(root, event, type) {
  const target = event.target;
  if (!target || typeof target.closest !== 'function') return null;
  if (target.closest('.nt-rail') || !target.closest('.nt-canvas')) return null;
  const rowEl = target.closest('.nt-row');
  if (type === 'vsep' && rowEl && root.contains(rowEl)) {
    const rowBlockEl = rowEl.closest('.nt-block');
    if (rowBlockEl && rowBlockEl.dataset.type === 'row') {
      const cols = Array.from(rowEl.children).filter((el) => el.classList.contains('nt-col'));
      if (cols.length) {
        if (cols.some((el) => el.classList.contains('nt-col-vsep'))) return { kind: 'rowcol-existing' };
        const stacked = typeof getComputedStyle === 'function' && getComputedStyle(rowEl).flexDirection === 'column';
        let boundary = cols.length;
        for (let i = 0; i < cols.length; i += 1) {
          const rect = cols[i].getBoundingClientRect();
          const before = stacked ? event.clientY < rect.top + rect.height / 2 : event.clientX < rect.left + rect.width / 2;
          if (before) {
            boundary = i;
            break;
          }
        }
        if (cols.length >= 2) boundary = clamp(boundary, 1, cols.length - 1);
        let cpath = [];
        try {
          cpath = JSON.parse(rowBlockEl.dataset.cpath || '[]');
        } catch (err) {
          cpath = [];
        }
        return { kind: 'rowcol', rowEl, cpath, rowIndex: Number(rowBlockEl.dataset.bindex), boundary };
      }
    }
  }
  /* A zone inside a row column keeps its own drop target. */
  const zoneBlocks = target.closest('.nt-zone-blocks');
  if (zoneBlocks && root.contains(zoneBlocks)) return slotInContainer(zoneBlocks, event);
  /* A pointer inside a row always goes to the nearest column on its left or right,
     even over the gap or the line itself, so blocks can sit on both sides of a line. */
  if (rowEl && root.contains(rowEl)) {
    let colBlocks = null;
    const direct = target.closest('.nt-col-blocks');
    if (direct && rowEl.contains(direct) && !direct.closest('.nt-col-vsep')) {
      const owner = direct.closest('.nt-col');
      if (owner && owner.parentElement === rowEl) colBlocks = direct;
    }
    if (!colBlocks) {
      const col = nearestContentColEl(rowEl, event.clientX, event.clientY);
      if (col) colBlocks = Array.from(col.children).find((el) => el.classList.contains('nt-col-blocks')) || null;
    }
    if (!colBlocks) return null;
    return slotInContainer(colBlocks, event);
  }
  let container = target.closest('.nt-blocks, .nt-zone-blocks, .nt-col-blocks');
  if (!container || !root.contains(container)) container = root.querySelector('.nt-blocks');
  if (!container) return null;
  if (container.closest('.nt-col-vsep')) return null;
  return slotInContainer(container, event);
}

function markChipDrop(root, slot) {
  clearDropMarkers(root);
  if (!slot) return;
  if (slot.kind === 'rowcol') {
    const marker = document.createElement('div');
    marker.className = 'nt-col-drop';
    const cols = Array.from(slot.rowEl.children).filter((el) => el.classList.contains('nt-col'));
    slot.rowEl.insertBefore(marker, cols[slot.boundary] || null);
    return;
  }
  if (slot.kind !== 'container') return;
  const ownerCol = slot.container.closest('.nt-col');
  if (ownerCol) ownerCol.classList.add('nt-col-target');
  if (slot.blocks[slot.index]) slot.blocks[slot.index].classList.add('nt-drop-before');
  else if (slot.blocks.length) slot.blocks[slot.blocks.length - 1].classList.add('nt-drop-after');
  else slot.container.classList.add('nt-drop-empty');
}

/* ---------- Drag and drop images ---------- */

async function handleDroppedImages(note, files, cpath, atIndex) {
  let added = 0;
  let lastId = '';
  const snapBefore = noteSnapshot(note);
  for (const file of files) {
    if (!file || !/^image\//.test(String(file.type || ''))) continue;
    const container = containerFromPath(note, cpath);
    if (container.length >= Shared.MAX_NOTE_BLOCKS) {
      setNotesStatus(`A list can hold ${Shared.MAX_NOTE_BLOCKS} blocks. Delete one or start another note.`, 'bad');
      break;
    }
    const prepared = await prepareImageFile(file);
    if (prepared.canceled) continue;
    if (prepared.error) {
      setNotesStatus(prepared.error, 'bad');
      continue;
    }
    const id = newMediaId(prepared.dataUrl);
    const ok = await saveNoteMedia(id, prepared.dataUrl);
    if (!ok) {
      setNotesStatus('Could not save that image.', 'bad');
      continue;
    }
    const block = {
      id: uid(),
      type: 'image',
      mediaId: id,
      drawId: null,
      name: imageBaseName(prepared.name),
      width: 100,
      crop: null,
      alt: '',
    };
    const live = containerFromPath(note, cpath);
    const at = Number.isInteger(atIndex) ? clamp(atIndex + added, 0, live.length) : live.length;
    live.splice(at, 0, block);
    lastId = block.id;
    added += 1;
  }
  if (added) {
    pushNoteUndoSnapshot(note, snapBefore);
    noteTouch(note);
    setNotesStatus(added === 1 ? 'Image added.' : `${added} images added.`, 'good');
    renderNotes();
    revealNoteBlock(lastId);
    if (added === 1 && lastId && typeof openAltPrompt === 'function') {
      const addedBlock = findBlockById(note.blocks, lastId);
      if (addedBlock) openAltPrompt(note, addedBlock);
    }
  }
}
