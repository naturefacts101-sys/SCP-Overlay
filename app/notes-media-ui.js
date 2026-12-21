'use strict';

/* Notes image dialogs: file picker, crop, draw on top of an image, drawings. */

function openImagePicker(noteId, cpath, atIndex) {
  const note = getNote(noteId);
  if (!note || note.locked) return;
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/png,image/jpeg,image/webp,image/gif';
  input.multiple = true;
  input.style.display = 'none';
  document.body.append(input);
  input.addEventListener('change', () => {
    const files = input.files ? Array.from(input.files) : [];
    input.remove();
    if (!files.length) return;
    const live = getNote(noteId);
    if (!live || live.locked) return;
    handleDroppedImages(live, files, cpath, atIndex);
  });
  input.addEventListener('cancel', () => input.remove());
  try {
    input.click();
  } catch (err) {
    input.remove();
    setNotesStatus('Could not open the file picker.', 'bad');
  }
}

/* Center crop rect with a pixel aspect ratio (width / height). */
function fitCropRatio(natW, natH, ratio) {
  const W = Number(natW) || 0;
  const H = Number(natH) || 0;
  const r = Number(ratio) || 0;
  if (W <= 0 || H <= 0 || r <= 0) return { x: 0, y: 0, w: 1, h: 1 };
  const round4 = (n) => Math.round(n * 10000) / 10000;
  let w = 1;
  let h = 1;
  if (W / H > r) w = (r * H) / W;
  else h = W / (r * H);
  w = Math.min(1, Math.max(0.05, w));
  h = Math.min(1, Math.max(0.05, h));
  return { x: round4((1 - w) / 2), y: round4((1 - h) / 2), w: round4(w), h: round4(h) };
}

/* Crop rect after turning the image 90° clockwise. */
function rotateCropCW(crop) {
  if (!crop || !(crop.w > 0) || !(crop.h > 0)) return null;
  const round4 = (n) => Math.round(n * 10000) / 10000;
  const x = Math.min(1 - crop.h, Math.max(0, 1 - crop.y - crop.h));
  const y = Math.min(1 - crop.w, Math.max(0, crop.x));
  return { x: round4(x), y: round4(y), w: round4(crop.h), h: round4(crop.w) };
}

/* Image description (alt text) for screen readers and Markdown exports. */
function openAltPrompt(note, block) {
  if (!note || !block || note.locked) return;
  openModal((modal, ctx) => {
    modal.classList.add('narrow');
    modal.append(modalHead('Image description', ctx.close));
    modal.append(modalSub('Describes the image for screen readers and exports.'));
    const input = textField('text', String(block.alt || '').slice(0, 200), 'Describe the image (optional)', 200);
    input.setAttribute('aria-label', 'Image description');
    modal.append(formRow('Alt text', input));
    const save = () => {
      const next = input.value.replace(/\s+/g, ' ').trim().slice(0, 200);
      if (next !== (block.alt || '')) {
        pushNoteUndo(note);
        block.alt = next;
        noteTouch(note);
      }
      ctx.close();
      if (typeof renderNotes === 'function') renderNotes();
    };
    modal.append(modalFoot([['Cancel', '', () => ctx.close()], ['Save', 'primary', save]]));
  }, { enterSubmit: true });
}

/* Turn the image (and its drawing layer and crop box) 90° clockwise. */
async function rotateImageBlock(note, block) {
  if (!note || !block || note.locked) return;
  const url = await loadNoteMedia(block.mediaId);
  const img = url ? await loadImageEl(url) : null;
  if (!img) {
    setNotesStatus('Image file is missing.', 'bad');
    return;
  }
  const rotateUrl = async (src, w, h) => {
    const c = document.createElement('canvas');
    c.width = Math.max(1, h);
    c.height = Math.max(1, w);
    const ctx = c.getContext('2d');
    if (!ctx) return '';
    ctx.translate(c.width, 0);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(src, 0, 0, w, h);
    return c.toDataURL('image/png');
  };
  const nw = Math.max(1, img.naturalWidth || img.naturalHeight || 1);
  const nh = Math.max(1, img.naturalHeight || img.naturalWidth || 1);
  let dataUrl = '';
  try {
    dataUrl = await rotateUrl(img, nw, nh);
  } catch (err) {
    dataUrl = '';
  }
  if (!dataUrl) {
    setNotesStatus('Could not rotate the image.', 'bad');
    return;
  }
  const id = newMediaId(dataUrl);
  if (!(await saveNoteMedia(id, dataUrl))) {
    setNotesStatus('Could not rotate the image.', 'bad');
    return;
  }
  const oldMedia = block.mediaId;
  const oldDraw = block.drawId || null;
  let nextDraw = null;
  if (oldDraw) {
    const drawUrl = await loadNoteMedia(oldDraw);
    const drawImg = drawUrl ? await loadImageEl(drawUrl) : null;
    if (drawImg) {
      const dw = Math.max(1, drawImg.naturalWidth || nw);
      const dh = Math.max(1, drawImg.naturalHeight || nh);
      let turned = '';
      try {
        turned = await rotateUrl(drawImg, dw, dh);
      } catch (err) {
        turned = '';
      }
      if (turned) {
        const drawId = newMediaId(turned);
        if (await saveNoteMedia(drawId, turned)) nextDraw = drawId;
      }
    }
  }
  pushNoteUndo(note);
  await rememberMediaForUndo([oldMedia, oldDraw].filter(Boolean));
  block.mediaId = id;
  block.drawId = nextDraw;
  const turnedCrop = rotateCropCW(block.crop);
  block.crop = turnedCrop && !(turnedCrop.x <= 0.001 && turnedCrop.y <= 0.001 && turnedCrop.w >= 0.999 && turnedCrop.h >= 0.999) ? turnedCrop : null;
  noteTouch(note);
  renderNotes();
  await deleteUnusedMedia([oldMedia, oldDraw, nextDraw].filter(Boolean));
  if (!nextDraw && oldDraw) setNotesStatus('Image rotated. The drawing on top could not be rotated and was removed.', 'bad');
}

/* ---------- Crop ---------- */

async function openCropModal(note, block) {
  if (note.locked) return;
  const url = await loadNoteMedia(block.mediaId);
  if (!url) {
    setNotesStatus('Image file is missing.', 'bad');
    return;
  }
  openModal((modal, ctx) => {
    modal.append(modalHead('Crop image', ctx.close));
    modal.append(modalSub('Drag the box to move it, or its corner to resize.'));
    const stage = document.createElement('div');
    stage.className = 'nt-crop-stage';
    const img = document.createElement('img');
    img.alt = block.name || 'Image to crop';
    img.draggable = false;
    const box = document.createElement('div');
    box.className = 'nt-crop-box';
    box.title = 'Drag to crop';
    stage.append(img, box);
    modal.append(stage);
    const presets = document.createElement('div');
    presets.className = 'nt-crop-presets';
    presets.setAttribute('role', 'group');
    presets.setAttribute('aria-label', 'Crop shape');
    const presetBtns = [['Free', 0], ['1:1', 1], ['16:9', 16 / 9]].map(([label, ratio]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `btn tiny${ratio ? '' : ' on'}`;
      b.textContent = label;
      b.setAttribute('aria-pressed', String(!ratio));
      b.addEventListener('click', () => {
        presetBtns.forEach((other) => {
          other.classList.remove('on');
          other.setAttribute('aria-pressed', 'false');
        });
        b.classList.add('on');
        b.setAttribute('aria-pressed', 'true');
        if (ratio && img.naturalWidth && img.naturalHeight) {
          crop = fitCropRatio(img.naturalWidth, img.naturalHeight, ratio);
          paint();
        }
      });
      presets.append(b);
      return b;
    });
    modal.append(presets);

    let crop = block.crop && block.crop.w > 0 ? { ...block.crop } : { x: 0, y: 0, w: 1, h: 1 };
    const clampCrop = () => {
      crop.w = clamp(crop.w, 0.05, 1);
      crop.h = clamp(crop.h, 0.05, 1);
      crop.x = clamp(crop.x, 0, 1 - crop.w);
      crop.y = clamp(crop.y, 0, 1 - crop.h);
    };
    const paint = () => {
      clampCrop();
      box.style.left = `${crop.x * 100}%`;
      box.style.top = `${crop.y * 100}%`;
      box.style.width = `${crop.w * 100}%`;
      box.style.height = `${crop.h * 100}%`;
    };

    const startDrag = (event, mode) => {
      event.preventDefault();
      event.stopPropagation();
      const rect = stage.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const startX = event.clientX;
      const startY = event.clientY;
      const orig = { ...crop };
      const move = (ev) => {
        const dx = (ev.clientX - startX) / rect.width;
        const dy = (ev.clientY - startY) / rect.height;
        if (mode === 'move') {
          crop.x = orig.x + dx;
          crop.y = orig.y + dy;
        } else {
          crop.w = orig.w + dx;
          crop.h = orig.h + dy;
        }
        paint();
      };
      const up = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', up);
    };

    box.addEventListener('pointerdown', (event) => {
      const rect = box.getBoundingClientRect();
      const corner = event.clientX >= rect.right - 12 && event.clientY >= rect.bottom - 12;
      startDrag(event, corner ? 'size' : 'move');
    });

    img.addEventListener('load', paint);
    img.src = url;
    paint();

    const reset = () => {
      crop = { x: 0, y: 0, w: 1, h: 1 };
      paint();
    };
    const apply = () => {
      clampCrop();
      const round = (n) => Math.round(n * 10000) / 10000;
      const c = { x: round(crop.x), y: round(crop.y), w: round(crop.w), h: round(crop.h) };
      const nextCrop = c.x <= 0.001 && c.y <= 0.001 && c.w >= 0.999 && c.h >= 0.999 ? null : c;
      if (JSON.stringify(nextCrop) !== JSON.stringify(block.crop || null)) pushNoteUndo(note);
      block.crop = nextCrop;
      noteTouch(note);
      ctx.close();
      renderNotes();
    };

    modal.append(
      modalFoot([
        ['Cancel', '', () => ctx.close()],
        ['Reset', '', reset],
        ['Apply crop', 'primary', apply],
      ])
    );
  });
}

/* ---------- Draw pad ---------- */

const NOTE_DRAW_COLORS = ['#111111', '#e53935', '#fb8c00', '#fdd835', '#43a047', '#1e88e5', '#8e24aa', '#ffffff'];

function buildDrawPad(opts) {
  const width = Math.max(16, Math.round(opts.width));
  const height = Math.max(16, Math.round(opts.height));
  const layer = opts.layer || 'white';
  const stage = document.createElement('div');
  stage.className = 'nt-draw-stage';
  const holder = document.createElement('div');
  holder.style.position = 'relative';
  holder.style.display = 'inline-block';
  holder.style.maxWidth = '100%';

  const top = document.createElement('canvas');
  top.width = width;
  top.height = height;
  top.style.display = 'block';
  top.style.maxWidth = '100%';
  top.style.height = 'auto';
  top.style.touchAction = 'none';
  top.style.cursor = 'crosshair';

  let base = null;
  const under = Array.isArray(opts.under) ? opts.under : [];
  if (under.length) {
    base = document.createElement('canvas');
    base.width = width;
    base.height = height;
    base.style.display = 'block';
    base.style.maxWidth = '100%';
    base.style.height = 'auto';
    base.style.background = '#0b0c0e';
    top.style.position = 'absolute';
    top.style.left = '0';
    top.style.top = '0';
    top.style.width = '100%';
    top.style.height = '100%';
    top.style.background = 'transparent';
    holder.append(base, top);
  } else {
    top.style.background = '#ffffff';
    holder.append(top);
  }
  const gridEl = document.createElement('div');
  gridEl.className = 'nt-draw-grid';
  gridEl.hidden = true;
  gridEl.style.backgroundSize = `${(16 / width) * 100}% ${(16 / height) * 100}%`;
  holder.append(gridEl);
  stage.append(holder);

  const ctx = top.getContext('2d');
  const bctx = base ? base.getContext('2d') : null;
  const history = [];
  const emptyStates = [];
  let redoStack = [];
  let isEmpty = true;
  let gridOn = false;
  let snapOn = false;
  let tool = { color: '#111111', size: 4, eraser: false, snap: false };
  let drawing = null;

  const snapshot = () => {
    if (!ctx) return null;
    try {
      return ctx.getImageData(0, 0, width, height);
    } catch (err) {
      return null;
    }
  };
  /* History keeps the canvas after each change; the last entry is what you see now. */
  const pushHistory = () => {
    const snap = snapshot();
    if (!snap) return;
    history.push(snap);
    emptyStates.push(isEmpty);
    if (history.length > 40) {
      history.shift();
      emptyStates.shift();
    }
    redoStack = [];
  };
  const restoreTop = () => {
    const snap = history[history.length - 1];
    const empty = emptyStates[emptyStates.length - 1];
    if (ctx && snap) ctx.putImageData(snap, 0, 0);
    isEmpty = Boolean(empty);
  };
  const undo = () => {
    if (history.length < 2) return false;
    redoStack.push({ snap: history.pop(), empty: emptyStates.pop() });
    if (redoStack.length > 40) redoStack.shift();
    restoreTop();
    return true;
  };
  const redo = () => {
    if (!redoStack.length) return false;
    const item = redoStack.pop();
    history.push(item.snap);
    emptyStates.push(item.empty);
    if (history.length > 40) {
      history.shift();
      emptyStates.shift();
    }
    restoreTop();
    return true;
  };
  const clear = () => {
    if (!ctx || !readyDone) return;
    if (layer === 'white') {
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
    } else {
      ctx.clearRect(0, 0, width, height);
    }
    isEmpty = true;
    pushHistory();
  };

  const pointFromEvent = (event) => {
    const rect = top.getBoundingClientRect();
    const rectW = rect.width || width;
    const rectH = rect.height || height;
    return { x: ((event.clientX - rect.left) / rectW) * width, y: ((event.clientY - rect.top) / rectH) * height, scale: width / rectW };
  };

  /* With Grid and Snap on, stroke points land on 16 px steps. */
  const snappedPoint = (pt) => {
    if (!tool.snap) return pt;
    const core = typeof OverlayOverhaul !== 'undefined' ? OverlayOverhaul : null;
    const next = core && typeof core.snapPoint === 'function' ? core.snapPoint(pt.x, pt.y, 16, true) : { x: Math.round(pt.x / 16) * 16, y: Math.round(pt.y / 16) * 16 };
    return { x: Math.max(0, Math.min(width, next.x)), y: Math.max(0, Math.min(height, next.y)), scale: pt.scale };
  };

  const strokeStyle = () => {
    if (tool.eraser) {
      if (layer === 'white') {
        ctx.globalCompositeOperation = 'source-over';
        return '#ffffff';
      }
      ctx.globalCompositeOperation = 'destination-out';
      return 'rgba(0,0,0,1)';
    }
    ctx.globalCompositeOperation = 'source-over';
    return tool.color;
  };

  const drawDot = (pt) => {
    ctx.save();
    ctx.fillStyle = strokeStyle();
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, Math.max(0.5, (tool.size * pt.scale) / 2), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  const drawSeg = (from, to) => {
    ctx.save();
    ctx.strokeStyle = strokeStyle();
    ctx.lineWidth = Math.max(1, tool.size * to.scale);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    ctx.restore();
  };

  let strokeStarted = false;
  let readyDone = false;
  top.addEventListener('pointerdown', (event) => {
    if (!ctx || !readyDone || event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    const pt = snappedPoint(pointFromEvent(event));
    drawing = { last: pt };
    drawDot(pt);
    isEmpty = false;
    strokeStarted = true;
    try {
      top.setPointerCapture(event.pointerId);
    } catch (err) {
      /* optional */
    }
  });
  top.addEventListener('pointermove', (event) => {
    if (!drawing || !ctx || !readyDone) return;
    event.preventDefault();
    const pt = snappedPoint(pointFromEvent(event));
    drawSeg(drawing.last, pt);
    drawing.last = pt;
  });
  const endStroke = () => {
    if (drawing && strokeStarted) pushHistory();
    drawing = null;
    strokeStarted = false;
  };
  top.addEventListener('pointerup', endStroke);
  top.addEventListener('pointercancel', endStroke);

  const init = async () => {
    if (!ctx) return;
    if (layer === 'white') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
    }
    if (bctx) {
      bctx.fillStyle = '#0b0c0e';
      bctx.fillRect(0, 0, width, height);
      for (const src of under) {
        const el = await loadImageEl(src);
        if (el) bctx.drawImage(el, 0, 0, width, height);
      }
    }
    if (opts.initial) {
      const el = await loadImageEl(opts.initial);
      if (el) ctx.drawImage(el, 0, 0, width, height);
      if (el) isEmpty = false;
    }
    history.length = 0;
    emptyStates.length = 0;
    redoStack = [];
    pushHistory();
    readyDone = true;
  };
  const ready = init();

  return {
    stage,
    ready,
    setTool(next) {
      if (next) tool = { ...tool, ...next };
    },
    setGrid(on) {
      gridOn = Boolean(on);
      gridEl.hidden = !gridOn;
      if (!gridOn) snapOn = false;
      tool.snap = gridOn && snapOn;
      return { grid: gridOn, snap: tool.snap };
    },
    setSnap(on) {
      snapOn = Boolean(on) && gridOn;
      tool.snap = gridOn && snapOn;
      return { grid: gridOn, snap: tool.snap };
    },
    gridState: () => ({ grid: gridOn, snap: gridOn && snapOn }),
    undo,
    redo,
    clear,
    isEmpty: () => isEmpty,
    toDataUrl: () => top.toDataURL('image/png'),
  };
}

function buildDrawTools(pad) {
  const bar = document.createElement('div');
  bar.className = 'nt-draw-tools';
  let color = NOTE_DRAW_COLORS[0];
  const swatches = [];
  const setEraser = (on) => {
    pad.setTool({ eraser: on });
    eraserBtn.classList.toggle('on', on);
    eraserBtn.setAttribute('aria-pressed', String(on));
  };
  NOTE_DRAW_COLORS.forEach((c, index) => {
    const sw = document.createElement('button');
    sw.type = 'button';
    sw.className = `nt-draw-swatch${index === 0 ? ' on' : ''}`;
    sw.style.background = c;
    sw.title = index === NOTE_DRAW_COLORS.length - 1 ? 'Eraser (white)' : `Colour ${c}`;
    sw.setAttribute('aria-label', `Draw colour ${c}`);
    sw.addEventListener('click', () => {
      if (index === NOTE_DRAW_COLORS.length - 1) {
        setEraser(true);
        return;
      }
      swatches.forEach((el) => el.classList.remove('on'));
      sw.classList.add('on');
      color = c;
      pad.setTool({ color, eraser: false });
      eraserBtn.classList.remove('on');
      eraserBtn.setAttribute('aria-pressed', 'false');
    });
    swatches.push(sw);
    bar.append(sw);
  });
  const sizeLabel = document.createElement('span');
  sizeLabel.textContent = 'Size';
  sizeLabel.style.fontSize = '9px';
  sizeLabel.style.color = 'var(--muted)';
  const size = document.createElement('input');
  size.type = 'range';
  size.min = '1';
  size.max = '40';
  size.value = '4';
  size.setAttribute('aria-label', 'Brush size');
  size.addEventListener('input', () => pad.setTool({ size: Number(size.value) || 4 }));
  const eraserBtn = document.createElement('button');
  eraserBtn.type = 'button';
  eraserBtn.className = 'btn tiny';
  eraserBtn.textContent = 'Eraser';
  eraserBtn.title = 'Erase your drawing (not the image under it)';
  eraserBtn.setAttribute('aria-pressed', 'false');
  eraserBtn.addEventListener('click', () => setEraser(eraserBtn.getAttribute('aria-pressed') !== 'true'));
  const undoBtn = tinyBtn('Undo', 'Undo the last change (Ctrl+Z)', () => pad.undo());
  const redoBtn = tinyBtn('Redo', 'Redo the last undone change (Ctrl+Shift+Z or Ctrl+Y)', () => pad.redo());
  const clearBtn = tinyBtn('Clear', 'Clear the drawing', () => pad.clear());
  const gridBtn = document.createElement('button');
  gridBtn.type = 'button';
  gridBtn.className = 'btn tiny';
  gridBtn.textContent = 'Grid';
  gridBtn.title = 'Show a 16 px grid';
  gridBtn.setAttribute('aria-pressed', 'false');
  const snapBtn = document.createElement('button');
  snapBtn.type = 'button';
  snapBtn.className = 'btn tiny';
  snapBtn.textContent = 'Snap';
  snapBtn.setAttribute('aria-pressed', 'false');
  snapBtn.disabled = true;
  const paintGridBtns = () => {
    const st = pad.gridState();
    gridBtn.classList.toggle('on', st.grid);
    gridBtn.setAttribute('aria-pressed', String(st.grid));
    snapBtn.disabled = !st.grid;
    snapBtn.classList.toggle('on', st.snap);
    snapBtn.setAttribute('aria-pressed', String(st.snap));
    snapBtn.title = st.grid ? 'Snap strokes to 16 px steps' : 'Turn on Grid first to snap strokes';
  };
  gridBtn.addEventListener('click', () => {
    pad.setGrid(!pad.gridState().grid);
    paintGridBtns();
  });
  snapBtn.addEventListener('click', () => {
    pad.setSnap(!pad.gridState().snap);
    paintGridBtns();
  });
  bar.append(sizeLabel, size, eraserBtn, gridBtn, snapBtn, undoBtn, redoBtn, clearBtn);
  pad.setTool({ color, size: 4, eraser: false });
  return bar;
}

/* ---------- Crop image to a small data URL (for the annotate layer) ---------- */

function composeCropUrl(url, crop, w, h) {
  return new Promise((resolve) => {
    loadImageEl(url).then((img) => {
      if (!img) {
        resolve('');
        return;
      }
      const c = crop && crop.w > 0 ? crop : { x: 0, y: 0, w: 1, h: 1 };
      try {
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, img.naturalWidth * c.x, img.naturalHeight * c.y, img.naturalWidth * c.w, img.naturalHeight * c.h, 0, 0, w, h);
        resolve(canvas.toDataURL('image/png'));
      } catch (err) {
        resolve('');
      }
    });
  });
}

/* ---------- Draw on top of an image (separate transparent layer) ---------- */

async function openImageDrawModal(note, block) {
  if (note.locked) return;
  const baseUrl = await loadNoteMedia(block.mediaId);
  if (!baseUrl) {
    setNotesStatus('Image file is missing.', 'bad');
    return;
  }
  const img = await loadImageEl(baseUrl);
  if (!img) {
    setNotesStatus('Image file is missing.', 'bad');
    return;
  }
  /* Draw over the full image (not the crop) so later crops keep strokes aligned. */
  const fullW = Math.max(1, img.naturalWidth || 1);
  const fullH = Math.max(1, img.naturalHeight || 1);
  const scale = Math.min(1, 1280 / fullW, 1280 / fullH);
  const w = Math.max(16, Math.round(fullW * scale));
  const h = Math.max(16, Math.round(fullH * scale));
  const underUrl = await composeCropUrl(baseUrl, { x: 0, y: 0, w: 1, h: 1 }, w, h);
  const existingUrl = block.drawId ? await loadNoteMedia(block.drawId) : '';

  openModal((modal, ctx) => {
    modal.classList.add('wide');
    modal.append(modalHead('Draw on top of image', ctx.close));
    modal.append(modalSub('Drawing sits on its own layer above the image. The eraser removes only your strokes.'));
    const pad = buildDrawPad({ width: w, height: h, layer: 'transparent', under: [underUrl], initial: existingUrl || null });
    ctx.undo = () => pad.undo();
    ctx.redo = () => pad.redo();
    modal.append(buildDrawTools(pad));
    modal.append(pad.stage);
    const status = document.createElement('p');
    status.className = 'nt-status bad';
    status.hidden = true;
    modal.append(status);
    const save = async () => {
      await pad.ready;
      if (pad.isEmpty()) {
        status.textContent = 'Draw something first, or press Cancel.';
        status.hidden = false;
        return;
      }
      const dataUrl = pad.toDataUrl();
      const id = newMediaId(dataUrl);
      const ok = await saveNoteMedia(id, dataUrl);
      if (!ok) {
        status.textContent = 'Could not save the drawing.';
        status.hidden = false;
        return;
      }
      /* The dialog was closed while the file was saving: drop the new file. */
      if (activeModal !== ctx) {
        deleteUnusedMedia([id]);
        return;
      }
      pushNoteUndo(note);
      const oldDraw = block.drawId;
      if (oldDraw && oldDraw !== id) await rememberMediaForUndo([oldDraw]);
      block.drawId = id;
      noteTouch(note);
      ctx.close();
      if (oldDraw && oldDraw !== id) await deleteUnusedMedia([oldDraw]);
      renderNotes();
    };
    modal.append(
      modalFoot([
        ['Cancel', '', () => ctx.close()],
        ['Save drawing', 'primary', save],
      ])
    );
  });
}

/* ---------- Drawing block (white background PNG) ---------- */

async function openDrawingModal(note, opts) {
  if (note.locked) return;
  const block = opts && opts.block ? opts.block : null;
  if (!block) return;
  const fresh = Boolean(opts && opts.fresh);
  const cpath = opts && Array.isArray(opts.cpath) ? opts.cpath : null;
  let saved = false;
  let width = 720;
  let height = 460;
  let initialUrl = '';
  if (block.mediaId) {
    initialUrl = await loadNoteMedia(block.mediaId);
    const img = initialUrl ? await loadImageEl(initialUrl) : null;
    if (img && img.naturalWidth && img.naturalHeight) {
      width = clamp(img.naturalWidth, 32, 1600);
      height = clamp(img.naturalHeight, 32, 1600);
    }
  }
  openModal((modal, ctx) => {
    modal.classList.add('wide');
    modal.append(modalHead('Drawing', ctx.close));
    modal.append(modalSub('Draw with the mouse or a pen. Saved as a PNG with a white background.'));
    const pad = buildDrawPad({ width, height, layer: 'white', initial: initialUrl || null });
    ctx.undo = () => pad.undo();
    ctx.redo = () => pad.redo();
    ctx.onClose = () => {
      if (!fresh || saved) return;
      /* Cancel on a brand new drawing removes the empty block again. */
      const container = cpath ? containerFromPath(note, cpath) : null;
      const idx = container ? container.indexOf(block) : -1;
      if (idx < 0) return;
      container.splice(idx, 1);
      /* Drop the undo step that was saved when the empty drawing block was added. */
      const h = noteHistory(note);
      if (h.undo.length) h.undo.pop();
      clearLineIfRemoved(note, block);
      clearPendingForBlock(note, block);
      noteTouch(note);
      renderNotes();
      /* Put focus back on the Drawing chip, since the editor was rebuilt. */
      const host = notesUi.big ? $('notesBig') : $('notesCardHost');
      const chip = host && host.querySelector ? host.querySelector('.nt-chip[data-add="drawing"]') : null;
      if (chip) {
        try {
          chip.focus();
        } catch (err) {
          /* focus is optional */
        }
      }
    };
    modal.append(buildDrawTools(pad));
    modal.append(pad.stage);
    const status = document.createElement('p');
    status.className = 'nt-status bad';
    status.hidden = true;
    modal.append(status);
    const save = async () => {
      await pad.ready;
      if (pad.isEmpty()) {
        status.textContent = 'Draw something first, or press Cancel.';
        status.hidden = false;
        return;
      }
      const dataUrl = pad.toDataUrl();
      const id = newMediaId(dataUrl);
      const ok = await saveNoteMedia(id, dataUrl);
      if (!ok) {
        status.textContent = 'Could not save the drawing.';
        status.hidden = false;
        return;
      }
      /* The dialog was closed while the file was saving: drop the new file. */
      if (activeModal !== ctx) {
        deleteUnusedMedia([id]);
        return;
      }
      if (!fresh) pushNoteUndo(note);
      const oldId = block.mediaId;
      if (oldId && oldId !== id) await rememberMediaForUndo([oldId]);
      block.mediaId = id;
      block.type = 'drawing';
      saved = true;
      noteTouch(note);
      ctx.close();
      if (oldId && oldId !== id) await deleteUnusedMedia([oldId]);
      renderNotes();
    };
    modal.append(
      modalFoot([
        ['Cancel', '', () => ctx.close()],
        ['Save drawing', 'primary', save],
      ])
    );
  });
}
