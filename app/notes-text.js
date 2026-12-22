'use strict';

/* Text blocks: Markdown live preview (marks hide on lines you are not
   editing), line editing, selection toolbar actions. */

function autoGrowLine(ta) {
  if (!ta) return;
  ta.style.height = 'auto';
  ta.style.height = `${Math.min(700, Math.max(20, ta.scrollHeight))}px`;
}

function autoGrowAllLines() {
  document.querySelectorAll('.nt-line-input').forEach((ta) => autoGrowLine(ta));
}

/* Long text blocks show the first lines with a "Show N more lines" button. */
const NT_LONG_BLOCK_LINES = 6;
const NT_LONG_BLOCK_SHOW = 5;
function longBlockInfo(text) {
  const lines = String(text == null ? '' : text).replace(/\r\n?/g, '\n').split('\n');
  const count = lines.length;
  const clamp = count > NT_LONG_BLOCK_LINES;
  return { count, show: NT_LONG_BLOCK_SHOW, clamp, more: clamp ? count - NT_LONG_BLOCK_SHOW : 0 };
}

function focusLineInput() {
  const host = notesUi.big ? $('notesBig') : $('notesCardHost');
  if (!host) return;
  const input = host.querySelector('[data-role="lineInput"]');
  if (!input) return;
  const le = notesUi.lineEdit;
  const len = input.value.length;
  let s = le && le.selStart != null ? clamp(le.selStart, 0, len) : len;
  let e = le && le.selEnd != null ? clamp(le.selEnd, 0, len) : s;
  try {
    input.focus({ preventScroll: false });
    input.setSelectionRange(s, e);
  } catch (err) {
    /* focus is optional */
  }
  autoGrowLine(input);
}

function updateLineSelection(ta) {
  const le = notesUi.lineEdit;
  if (!le || !ta) return;
  const blockId = ta.dataset.blockId;
  if (blockId !== le.blockId) return;
  le.selStart = ta.selectionStart;
  le.selEnd = ta.selectionEnd;
}

function renderTextBlock(root, note, block, locked) {
  const md = NotesMd;
  const textWrap = document.createElement('div');
  textWrap.className = 'nt-text-block';
  const size = clamp(Math.round(Number(block.size) || 0), -1, 2);
  if (size === -1) textWrap.classList.add('nt-tsize-small');
  else if (size === 1) textWrap.classList.add('nt-tsize-large');
  else if (size === 2) textWrap.classList.add('nt-tsize-xlarge');

  /* Raw HTML warning for saved or imported raw HTML. */
  if (!locked && md.hasRawHtml(block.text) && !block.htmlOk) {
    const warn = document.createElement('div');
    warn.className = 'nt-html-warn';
    warn.innerHTML = '<span>Raw HTML is blocked in this block.</span><button class="btn slim" type="button" data-html-allow>Allow HTML</button>';
    warn.querySelector('[data-html-allow]').addEventListener('click', (event) => {
      event.stopPropagation();
      pushNoteUndo(note);
      block.htmlOk = true;
      notesUi.pendingHtml = null;
      noteTouch(note);
      renderNotes();
    });
    textWrap.append(warn);
  }

  const pending = notesUi.pendingHtml;
  if (!locked && pending && pending.noteId === note.id && pending.blockId === block.id) {
    const warn = document.createElement('div');
    warn.className = 'nt-html-warn bad';
    warn.innerHTML = '<span>Pasted HTML is blocked. Allow it only if you trust it.</span><button class="btn slim" type="button" data-paste-allow>Allow HTML</button><button class="btn slim" type="button" data-paste-text>Insert as text</button><button class="btn slim" type="button" data-paste-cancel>Cancel</button>';
    warn.querySelector('[data-paste-allow]').addEventListener('click', (event) => {
      event.stopPropagation();
      const p = notesUi.pendingHtml;
      notesUi.pendingHtml = null;
      if (!p) return;
      block.htmlOk = true;
      insertTextIntoLine(note, block, p.line, p.start, p.end, p.text);
    });
    warn.querySelector('[data-paste-text]').addEventListener('click', (event) => {
      event.stopPropagation();
      const p = notesUi.pendingHtml;
      notesUi.pendingHtml = null;
      if (!p) return;
      const safe = String(p.text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      insertTextIntoLine(note, block, p.line, p.start, p.end, safe);
    });
    warn.querySelector('[data-paste-cancel]').addEventListener('click', (event) => {
      event.stopPropagation();
      notesUi.pendingHtml = null;
      renderNotes();
    });
    textWrap.append(warn);
  }

  const le = notesUi.lineEdit;
  const active = !locked && le && le.noteId === note.id && le.blockId === block.id;
  const lines = String(block.text || '').replace(/\r\n?/g, '\n').split('\n');
  const k = active ? Math.min(Math.max(0, le.line), lines.length - 1) : -1;
  const opts = mdOpts(note, block.htmlOk);
  const { chunks } = md.lineChunks(block.text);
  const blankBlock = !String(block.text || '').trim();
  const info = longBlockInfo(block.text);
  const collapse = !active && info.clamp;
  const hiddenChunks = [];
  const linesWrap = document.createElement('div');
  linesWrap.className = 'nt-text-lines';

  chunks.forEach((chunk) => {
    const inActive = active && k >= chunk.start && k <= chunk.end;
    if (inActive) {
      if (chunk.multi) {
        for (let j = chunk.start; j <= chunk.end; j += 1) {
          if (j === k) linesWrap.append(lineInputEl(note, block, j, lines[j]));
          else {
            const raw = document.createElement('div');
            raw.className = 'nt-raw-static construct';
            raw.dataset.line = String(j);
            raw.textContent = lines[j] || ' ';
            linesWrap.append(raw);
          }
        }
      } else {
        linesWrap.append(lineInputEl(note, block, k, lines[k]));
      }
      return;
    }
    const div = document.createElement('div');
    div.className = `nt-chunk${chunk.multi ? ' nt-chunk-multi' : ''}`;
    div.dataset.line = String(chunk.start);
    div.dataset.blockId = block.id;
    const resolveDates = (text) =>
      window.OverlayOverhaul && typeof OverlayOverhaul.resolveDateTokens === 'function' ? OverlayOverhaul.resolveDateTokens(text) : text;
    if (chunk.kind === 'line') {
      const html = md.renderLine(resolveDates(lines[chunk.start]), opts);
      const hardBreak = !html && chunk.start < lines.length - 1;
      div.innerHTML = html || (hardBreak ? '<br>' : '&nbsp;');
      if (!html) {
        div.classList.add('nt-blank-line');
        if (blankBlock && !locked) {
          div.classList.add('nt-empty-line');
          div.innerHTML = '<span class="nt-empty-hint">Start writing…</span>';
        }
      }
    } else {
      div.innerHTML = md.renderMarkdown(resolveDates(lines.slice(chunk.start, chunk.end + 1).join('\n')), opts);
    }
    /* Selectable text can be copied with its Markdown marks, not just the preview. */
    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'nt-chunk-copy';
    copyBtn.title = 'Copy this part as Markdown';
    copyBtn.setAttribute('aria-label', 'Copy this part as Markdown');
    copyBtn.textContent = '⧉ Markdown';
    copyBtn.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      const raw = chunk.kind === 'line' ? lines[chunk.start] || '' : lines.slice(chunk.start, chunk.end + 1).join('\n');
      if (!raw.trim()) return;
      copyNoteText(raw).then((ok) => {
        if (ok) flashChunkCopy(copyBtn, 'Copied');
        else setNotesStatus('Could not copy. Select the text and press Ctrl+C.', 'bad');
      });
    });
    div.append(copyBtn);
    if (collapse && chunk.start >= info.show) {
      div.hidden = true;
      hiddenChunks.push(div);
    }
    linesWrap.append(div);
  });

  textWrap.append(linesWrap);
  if (collapse && hiddenChunks.length) {
    const more = document.createElement('button');
    more.type = 'button';
    more.className = 'btn tiny nt-more-btn';
    let open = false;
    const moreText = `Show ${info.more} more ${info.more === 1 ? 'line' : 'lines'}`;
    more.textContent = moreText;
    more.setAttribute('aria-expanded', 'false');
    more.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      open = !open;
      hiddenChunks.forEach((el) => {
        el.hidden = !open;
      });
      more.textContent = open ? 'Show less' : moreText;
      more.setAttribute('aria-expanded', String(open));
    });
    textWrap.append(more);
  }

  root.append(textWrap);
}

function flashChunkCopy(btn, label) {
  if (!btn) return;
  const old = btn.dataset.label || btn.textContent;
  btn.dataset.label = old;
  btn.textContent = label;
  btn.classList.add('done');
  clearTimeout(btn._ntCopyTimer);
  btn._ntCopyTimer = setTimeout(() => {
    if (btn.isConnected) {
      btn.textContent = old;
      btn.classList.remove('done');
    }
  }, 1100);
}

/* Text selected in the note, if any (line textarea or the page selection). */
function noteSelectedText() {
  const active = document.activeElement;
  if (active && active.tagName === 'TEXTAREA' && active.classList.contains('nt-line-input')) {
    const picked = active.value.slice(active.selectionStart, active.selectionEnd).trim();
    if (picked) return picked;
  }
  let picked = '';
  document.querySelectorAll('.nt-line-input').forEach((ta) => {
    if (!picked && ta.selectionStart !== ta.selectionEnd) picked = ta.value.slice(ta.selectionStart, ta.selectionEnd).trim();
  });
  if (picked) return picked;
  try {
    return String(window.getSelection ? window.getSelection() : '').trim();
  } catch (err) {
    return '';
  }
}

function lineInputEl(note, block, lineIndex, value) {
  const ta = document.createElement('textarea');
  ta.className = 'nt-line-input';
  ta.rows = 1;
  ta.spellcheck = false;
  ta.dataset.role = 'lineInput';
  ta.dataset.blockId = block.id;
  ta.dataset.line = String(lineIndex);
  ta.setAttribute('aria-label', 'Note line');
  ta.value = value == null ? '' : value;
  if (!String(block.text || '').length && lineIndex === 0) ta.placeholder = 'Start writing…';

  ta.addEventListener('input', () => {
    const le = notesUi.lineEdit;
    if (!le || le.noteId !== note.id || le.blockId !== block.id) return;
    pushNoteUndo(note, `type:${block.id}:${lineIndex}`);
    const lines = String(block.text || '').replace(/\r\n?/g, '\n').split('\n');
    const at = Math.min(le.line, lines.length - 1);
    lines[at] = ta.value;
    let joined = lines.join('\n');
    if (joined.length > Shared.MAX_NOTE_TEXT) {
      const over = joined.length - Shared.MAX_NOTE_TEXT;
      const keep = Math.max(0, ta.value.length - over);
      ta.value = ta.value.slice(0, keep);
      lines[at] = ta.value;
      joined = lines.join('\n');
      setNotesStatus(`A text block holds ${Shared.MAX_NOTE_TEXT} characters. Extra text was not added.`, 'bad');
    }
    block.text = joined;
    /* Typing raw HTML by hand is allowed. Pasting is checked separately. */
    if (!block.htmlOk && NotesMd.hasRawHtml(ta.value)) {
      block.htmlOk = true;
      const wrap = ta.closest('.nt-text-block');
      const warn = wrap && wrap.querySelector('.nt-html-warn:not(.bad)');
      if (warn) warn.remove();
    }
    le.selStart = ta.selectionStart;
    le.selEnd = ta.selectionEnd;
    noteTouch(note);
    autoGrowLine(ta);
  });

  ta.addEventListener('keydown', (event) => handleLineKeydown(event, note, block, ta));
  ta.addEventListener('paste', (event) => handleLinePaste(event, note, block, ta));
  ta.addEventListener('mouseup', () => updateLineSelection(ta));
  ta.addEventListener('keyup', () => updateLineSelection(ta));
  ta.addEventListener('select', () => updateLineSelection(ta));
  return ta;
}

function handleLineKeydown(event, note, block, ta) {
  const le = notesUi.lineEdit;
  if (!le || le.noteId !== note.id || le.blockId !== block.id) return;
  const line = Math.min(le.line, Math.max(0, String(block.text || '').split('\n').length - 1));
  const lines = String(block.text || '').replace(/\r\n?/g, '\n').split('\n');
  const value = ta.value;
  const start = ta.selectionStart;
  const end = ta.selectionEnd;

  /* Ctrl+Shift+V marks the paste that follows as plain text. */
  if ((event.ctrlKey || event.metaKey) && event.shiftKey && String(event.key || '').toLowerCase() === 'v') {
    notesUi.pastePlainUntil = Date.now() + 2500;
    return;
  }

  const applyLines = (next, newLine, caret) => {
    block.text = next.join('\n');
    notesUi.lineEdit = { noteId: note.id, blockId: block.id, line: newLine, selStart: caret, selEnd: caret };
    notesUi.focusLineEdit = true;
    noteTouch(note);
    renderNotes();
  };

  if (event.key === 'Escape') {
    event.preventDefault();
    notesUi.lineEdit = null;
    renderNotes();
    return;
  }
  if (event.key === 'Enter') {
    event.preventDefault();
    if (event.ctrlKey || event.metaKey) {
      notesUi.lineEdit = null;
      renderNotes();
      return;
    }
    pushNoteUndo(note, `type:${block.id}:${line}:enter`);
    const cont = window.OverlayOverhaul && typeof OverlayOverhaul.continueListLine === 'function' ? OverlayOverhaul.continueListLine(value) : null;
    if (cont) {
      const next = lines.slice();
      if (cont.text.includes('\n')) {
        const parts = cont.text.split('\n');
        next.splice(line, 1, parts[0], parts[1]);
        applyLines(next, line + 1, parts[1].length);
      } else {
        next.splice(line, 1, cont.text);
        applyLines(next, line, cont.text.length);
      }
      return;
    }
    const before = value.slice(0, start);
    const after = value.slice(end);
    const next = lines.slice();
    next.splice(line, 1, before, after);
    applyLines(next, line + 1, 0);
    return;
  }
  if (event.key === 'Tab') {
    event.preventDefault();
    pushNoteUndo(note, `type:${block.id}:${line}:tab`);
    const indented = window.OverlayOverhaul && typeof OverlayOverhaul.indentListLine === 'function' ? OverlayOverhaul.indentListLine(value, event.shiftKey) : null;
    if (indented !== null) {
      const delta = indented.length - value.length;
      ta.value = indented;
      const pos = clamp(start + delta, 0, indented.length);
      try {
        ta.setSelectionRange(pos, pos);
      } catch (err) {
        /* optional */
      }
      lines[line] = indented;
      block.text = lines.join('\n');
      le.selStart = pos;
      le.selEnd = pos;
      noteTouch(note);
      autoGrowLine(ta);
      return;
    }
    const nextValue = value.slice(0, start) + '  ' + value.slice(end);
    ta.value = nextValue;
    const pos = start + 2;
    try {
      ta.setSelectionRange(pos, pos);
    } catch (err) {
      /* optional */
    }
    lines[line] = nextValue;
    block.text = lines.join('\n');
    le.selStart = pos;
    le.selEnd = pos;
    noteTouch(note);
    autoGrowLine(ta);
    return;
  }
  if ((event.altKey || event.ctrlKey) && (event.key === 'ArrowUp' || event.key === 'ArrowDown') && lines.length > 1) {
    event.preventDefault();
    const to = line + (event.key === 'ArrowUp' ? -1 : 1);
    if (to < 0 || to >= lines.length) return;
    pushNoteUndo(note);
    const next = lines.slice();
    const cur = next[line];
    next[line] = next[to];
    next[to] = cur;
    applyLines(next, to, clamp(start, 0, next[to].length));
    return;
  }
  if (event.key === 'Backspace' && start === 0 && end === 0 && line > 0) {
    event.preventDefault();
    pushNoteUndo(note, `type:${block.id}:${line - 1}:merge`);
    const prev = lines[line - 1];
    const next = lines.slice();
    next.splice(line - 1, 2, prev + value);
    applyLines(next, line - 1, prev.length);
    return;
  }
  if (event.key === 'Delete' && start === value.length && end === value.length && line < lines.length - 1) {
    event.preventDefault();
    pushNoteUndo(note, `type:${block.id}:${line}:del`);
    const merged = value + lines[line + 1];
    const next = lines.slice(0, line).concat([merged], lines.slice(line + 2));
    applyLines(next, line, value.length);
    return;
  }
  if (event.key === 'ArrowUp' && line > 0) {
    event.preventDefault();
    const col = Math.min(start, lines[line - 1].length);
    notesUi.lineEdit = { noteId: note.id, blockId: block.id, line: line - 1, selStart: col, selEnd: col };
    notesUi.focusLineEdit = true;
    renderNotes();
    return;
  }
  if (event.key === 'ArrowDown' && line < lines.length - 1) {
    event.preventDefault();
    const col = Math.min(start, lines[line + 1].length);
    notesUi.lineEdit = { noteId: note.id, blockId: block.id, line: line + 1, selStart: col, selEnd: col };
    notesUi.focusLineEdit = true;
    renderNotes();
  }
}

function handleLinePaste(event, note, block, ta) {
  const le = notesUi.lineEdit;
  if (!le || le.noteId !== note.id || le.blockId !== block.id) return;
  event.preventDefault();
  let text = (event.clipboardData && event.clipboardData.getData('text/plain')) || '';
  if (!text) return;
  /* Ctrl+Shift+V (or Shift+Paste) strips Markdown marks before inserting. */
  const plainWanted = Boolean(event.shiftKey) || Boolean(notesUi.pastePlainUntil && Date.now() <= notesUi.pastePlainUntil);
  notesUi.pastePlainUntil = 0;
  if (plainWanted && typeof NotesMd.stripMarkdownMarks === 'function') text = NotesMd.stripMarkdownMarks(text);
  const line = le.line;
  const start = ta.selectionStart;
  const end = ta.selectionEnd;
  if (!block.htmlOk && NotesMd.hasRawHtml(text)) {
    notesUi.pendingHtml = { noteId: note.id, blockId: block.id, line, start, end, text };
    renderNotes();
    return;
  }
  insertTextIntoLine(note, block, line, start, end, text);
}

function insertTextIntoLine(note, block, line, start, end, text, noHistory) {
  const lines = String(block.text || '').replace(/\r\n?/g, '\n').split('\n');
  const raw = lines[line] === undefined ? '' : lines[line];
  const s = clamp(Number(start) || 0, 0, raw.length);
  const e = clamp(Number(end) || 0, s, raw.length);
  const before = raw.slice(0, s);
  const after = raw.slice(e);
  const parts = String(text == null ? '' : text).replace(/\r\n?/g, '\n').split('\n');
  let newLine = line;
  let caret = 0;
  if (parts.length === 1) {
    lines[line] = before + parts[0] + after;
    caret = before.length + parts[0].length;
  } else {
    parts[0] = before + parts[0];
    parts[parts.length - 1] = parts[parts.length - 1] + after;
    lines.splice(line, 1, ...parts);
    newLine = line + parts.length - 1;
    caret = parts[parts.length - 1].length - after.length;
  }
  const joined = lines.join('\n');
  if (joined.length > Shared.MAX_NOTE_TEXT) {
    setNotesStatus('This text block is full. Shorten it or add another text block.', 'bad');
    return false;
  }
  if (!noHistory) pushNoteUndo(note);
  block.text = joined;
  notesUi.pendingHtml = null;
  notesUi.lineEdit = { noteId: note.id, blockId: block.id, line: newLine, selStart: caret, selEnd: caret };
  notesUi.focusLineEdit = true;
  noteTouch(note);
  renderNotes();
  return true;
}

/* The last text block in the note, including text inside rows and zones. */
function lastTextBlock(note) {
  let target = null;
  walkBlocks((note && note.blocks) || [], (b) => {
    if (b && b.type === 'text') target = b;
  });
  return target;
}

/* Find the text block the toolbar should act on, or make a new one. */
function activeBlockForTool(note) {
  const le = notesUi.lineEdit;
  if (le && le.noteId === note.id) {
    const found = findBlockById(note.blocks, le.blockId);
    if (found && found.type === 'text') return { block: found, line: le.line };
  }
  let target = lastTextBlock(note);
  if (!target) {
    target = { id: uid(), type: 'text', text: '', htmlOk: false, size: 0 };
    note.blocks.push(target);
  }
  const lines = String(target.text || '').split('\n');
  const line = lines.length - 1;
  notesUi.lineEdit = { noteId: note.id, blockId: target.id, line, selStart: lines[line].length, selEnd: lines[line].length };
  return { block: target, line };
}

function wrapActiveSelection(note, before, after, fallback) {
  const snapBefore = noteSnapshot(note);
  const { block, line } = activeBlockForTool(note);
  const le = notesUi.lineEdit;
  const lines = String(block.text || '').replace(/\r\n?/g, '\n').split('\n');
  const raw = lines[line] === undefined ? '' : lines[line];
  let s = le.selStart == null ? raw.length : clamp(le.selStart, 0, raw.length);
  let e = le.selEnd == null ? raw.length : clamp(le.selEnd, 0, raw.length);
  if (s > e) {
    const t = s;
    s = e;
    e = t;
  }
  const selected = raw.slice(s, e) || fallback;
  lines[line] = raw.slice(0, s) + before + selected + after + raw.slice(e);
  block.text = lines.join('\n');
  const selStart = s + before.length;
  const selEnd = selStart + selected.length;
  notesUi.lineEdit = { noteId: note.id, blockId: block.id, line, selStart, selEnd };
  notesUi.focusLineEdit = true;
  pushNoteUndoSnapshot(note, snapBefore);
  noteTouch(note);
  renderNotes();
}

function insertAtActiveLine(note, text) {
  const snapBefore = noteSnapshot(note);
  const { block, line } = activeBlockForTool(note);
  const le = notesUi.lineEdit || {};
  const lines = String(block.text || '').replace(/\r\n?/g, '\n').split('\n');
  const raw = lines[line] === undefined ? '' : lines[line];
  let s = le.selStart == null ? raw.length : clamp(le.selStart, 0, raw.length);
  let e = le.selEnd == null ? s : clamp(le.selEnd, 0, raw.length);
  if (s > e) {
    const t = s;
    s = e;
    e = t;
  }
  const ok = insertTextIntoLine(note, block, line, s, e, text, true);
  if (ok) pushNoteUndoSnapshot(note, snapBefore);
}

/* Turn the active line into a heading (or back to normal text). */
function toggleHeading(note, level) {
  if (!note || note.locked) return;
  const lv = clamp(Number(level) || 1, 1, 3);
  const snapBefore = noteSnapshot(note);
  const { block, line } = activeBlockForTool(note);
  const lines = String(block.text || '').replace(/\r\n?/g, '\n').split('\n');
  const raw = lines[line] === undefined ? '' : lines[line];
  const m = /^(#{1,6})\s+/.exec(raw);
  const oldPrefix = m ? m[0].length : 0;
  let next = '';
  let newPrefix = 0;
  if (m && m[1].length === lv) {
    next = raw.slice(oldPrefix);
  } else {
    newPrefix = lv + 1;
    next = '#'.repeat(lv) + ' ' + raw.slice(oldPrefix);
  }
  const le = notesUi.lineEdit || {};
  const shift = newPrefix - oldPrefix;
  const len = next.length;
  const selStart = clamp((le.selStart == null ? raw.length : le.selStart) + shift, Math.min(newPrefix, len), len);
  const selEnd = clamp((le.selEnd == null ? raw.length : le.selEnd) + shift, selStart, len);
  lines[line] = next;
  block.text = lines.join('\n');
  notesUi.lineEdit = { noteId: note.id, blockId: block.id, line, selStart, selEnd };
  notesUi.focusLineEdit = true;
  pushNoteUndoSnapshot(note, snapBefore);
  noteTouch(note);
  renderNotes();
  setNotesStatus(m && m[1].length === lv ? 'Heading removed.' : `Heading ${lv} applied.`, 'good');
}

/* Make all text in the active text box one step smaller or bigger. */
function changeTextSize(note, delta) {
  if (!note || note.locked) return;
  const snapBefore = noteSnapshot(note);
  const { block } = activeBlockForTool(note);
  const cur = clamp(Math.round(Number(block.size) || 0), -1, 2);
  const next = clamp(cur + (delta < 0 ? -1 : 1), -1, 2);
  if (next === cur) {
    setNotesStatus(delta < 0 ? 'This text is already at its smallest size.' : 'This text is already at its biggest size.', '');
    return;
  }
  block.size = next;
  pushNoteUndoSnapshot(note, snapBefore);
  keepLineFocus();
  noteTouch(note);
  renderNotes();
  setNotesStatus(`Text size: ${NOTE_TEXT_SIZE_LABELS[next + 1]}.`, 'good');
}

/* Show the heading, text size and undo state of the note on the toolbar. */
function syncNoteToolbar(root, note) {
  if (!root || !note) return;
  const le = notesUi.lineEdit;
  let level = 0;
  let size = 0;
  let inText = false;
  if (le && le.noteId === note.id) {
    const block = findBlockById(note.blocks, le.blockId);
    if (block && block.type === 'text') {
      inText = true;
      size = clamp(Math.round(Number(block.size) || 0), -1, 2);
      const lines = String(block.text || '').split('\n');
      const m = /^(#{1,6})\s+/.exec(lines[Math.min(le.line, lines.length - 1)] || '');
      level = m ? m[1].length : 0;
    }
  }
  const hasText = inText || Boolean(lastTextBlock(note));
  root.querySelectorAll('[data-tool="h1"], [data-tool="h2"], [data-tool="h3"]').forEach((btn) => {
    const lv = Number(btn.dataset.tool.slice(1));
    btn.classList.toggle('on', lv === level);
    btn.disabled = !hasText;
    btn.title = hasText ? `Heading ${lv} (${'#'.repeat(lv)} Title)` : 'Click a text box first';
  });
  const smaller = root.querySelector('[data-tool="smaller"]');
  const bigger = root.querySelector('[data-tool="bigger"]');
  if (smaller) {
    smaller.disabled = !hasText || (inText && size <= -1);
    smaller.title = hasText ? 'Smaller text in this text box' : 'Click a text box first';
  }
  if (bigger) {
    bigger.disabled = !hasText || (inText && size >= 2);
    bigger.title = hasText ? 'Bigger text in this text box' : 'Click a text box first';
  }
  const sizeLbl = root.querySelector('[data-role="textSize"]');
  if (sizeLbl) sizeLbl.textContent = inText ? `Text size: ${NOTE_TEXT_SIZE_LABELS[size + 1]}` : 'Text size';
  const h = notesUi.history.get(note.id);
  const undoBtn = root.querySelector('[data-tool="undo"]');
  const redoBtn = root.querySelector('[data-tool="redo"]');
  if (undoBtn) undoBtn.disabled = !h || !h.undo.length;
  if (redoBtn) redoBtn.disabled = !h || !h.redo.length;
}

/* Keep the toolbar buttons in step after an undo step is added without a full re-render. */
function refreshNoteToolbar() {
  if (typeof syncNoteToolbar !== 'function') return;
  const note = notesUi.activeNoteId ? getNote(notesUi.activeNoteId) : null;
  const host = notesUi.big ? $('notesBig') : $('notesCardHost');
  const root = host && host.querySelector ? host.querySelector('.nt-editor') : null;
  if (note && root) syncNoteToolbar(root, note);
}

/* Markdown table of contents for a note, from its headings. */
function tocMarkdownForNote(note) {
  if (!note || typeof NotesMd === 'undefined' || !NotesMd) return '';
  const md = NotesMd.blocksToMarkdown(note.blocks || [], () => '');
  return typeof NotesMd.tableOfContents === 'function' ? NotesMd.tableOfContents(md) : '';
}

/* Insert a table of contents at the active cursor line in the current text box. */
function insertTocAtCursor(note) {
  if (!note || note.locked) return;
  const toc = tocMarkdownForNote(note);
  if (!toc) {
    setNotesStatus('Add headings first (H1, H2 or H3), then insert the table of contents.', '');
    return;
  }
  const snapBefore = noteSnapshot(note);
  const { block, line } = activeBlockForTool(note);
  const lines = String(block.text || '').replace(/\r\n?/g, '\n').split('\n');
  const raw = lines[line] === undefined ? '' : lines[line];
  const tocLines = toc.split('\n');
  let insertAt = line;
  if (raw.trim()) {
    lines.splice(line + 1, 0, '', ...tocLines, '');
    insertAt = line + 2 + tocLines.length;
  } else {
    lines.splice(line, 1, ...tocLines, '');
    insertAt = line + tocLines.length + 1;
  }
  const joined = lines.join('\n');
  if (joined.length > Shared.MAX_NOTE_TEXT) {
    setNotesStatus('This text block is full. Shorten it or add another text block.', 'bad');
    return;
  }
  block.text = joined;
  notesUi.lineEdit = { noteId: note.id, blockId: block.id, line: insertAt, selStart: 0, selEnd: 0 };
  notesUi.focusLineEdit = true;
  pushNoteUndoSnapshot(note, snapBefore);
  noteTouch(note);
  renderNotes();
  setNotesStatus('Table of contents added.', 'good', { transient: true });
}

/* Add a new text block with the table of contents at the end of the note. */
function insertTocBlock(note) {
  if (!note || note.locked) return;
  const toc = tocMarkdownForNote(note);
  if (!toc) {
    setNotesStatus('Add headings first (H1, H2 or H3), then add the table of contents.', '');
    return;
  }
  pushNoteUndo(note);
  const block = { id: uid(), type: 'text', text: toc, htmlOk: false, size: 0 };
  note.blocks.push(block);
  notesUi.lineEdit = { noteId: note.id, blockId: block.id, line: 0, selStart: 0, selEnd: 0 };
  notesUi.focusLineEdit = true;
  noteTouch(note);
  renderNotes();
  setNotesStatus('Table of contents added.', 'good', { transient: true });
}

function applyToolbar(note, action, color) {
  if (!note || note.locked) return;
  if (action === 'h1') return toggleHeading(note, 1);
  if (action === 'toc') return insertTocAtCursor(note);
  if (action === 'h2') return toggleHeading(note, 2);
  if (action === 'h3') return toggleHeading(note, 3);
  if (action === 'smaller') return changeTextSize(note, -1);
  if (action === 'bigger') return changeTextSize(note, 1);
  if (action === 'undo') return noteUndo(note);
  if (action === 'redo') return noteRedo(note);
  if (action === 'bold') return wrapActiveSelection(note, '**', '**', 'bold text');
  if (action === 'italic') return wrapActiveSelection(note, '*', '*', 'italic text');
  if (action === 'strike') return wrapActiveSelection(note, '~~', '~~', 'struck text');
  if (action === 'code') return wrapActiveSelection(note, '`', '`', 'code');
  if (action === 'highlight') {
    const c = Shared.NOTE_HIGHLIGHTS.includes(color) ? color : 'yellow';
    return wrapActiveSelection(note, c === 'yellow' ? '==' : `==${c}|`, '==', 'highlighted text');
  }
  if (action === 'link') return openLinkModal(note);
  if (action === 'jump') return openJumpModal(note);
  if (action === 'help') return openCheatSheet();
  if (action === 'table') return openTableModal(note);
  if (action === 'tree') return openTreeModal(note);
  return undefined;
}
