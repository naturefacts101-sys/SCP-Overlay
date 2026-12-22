'use strict';

/* Command palette: press Ctrl+K (or Cmd+K) to jump to a tab, run an action or open an item. */

const PALETTE_TAB_LABELS = {
  timer: 'Timer',
  alarm: 'Alarm',
  stopwatch: 'Stopwatch',
  reminders: 'Reminders',
  calc: 'Calc',
  check: 'Checklist',
  savedcheck: 'Saved lists',
  notes: 'Notes',
  study: 'Study',
  stats: 'Stats',
  hub: 'Settings: hub',
  sound: 'Settings: Sound',
  tones: 'Settings: Tones',
  alerts: 'Settings: Alerts',
  ui: 'Settings: UI',
  focus: 'Settings: Focus',
  bar: 'Settings: Bar',
  backups: 'Settings: Backups',
  update: 'Settings: Update',
};

const PALETTE_RECENT_KEY = 'overlay_palette_recent';
let paletteOpen = false;
let paletteItems = [];
let paletteIndex = 0;

function paletteRecentIds() {
  try {
    const list = JSON.parse(localStorage.getItem(PALETTE_RECENT_KEY) || '[]');
    return Array.isArray(list) ? list.filter((id) => typeof id === 'string').slice(0, 8) : [];
  } catch (err) {
    return [];
  }
}

function rememberPaletteItem(item) {
  if (!item || !item.id || item.transient) return;
  const next = [item.id].concat(paletteRecentIds().filter((id) => id !== item.id)).slice(0, 8);
  try {
    localStorage.setItem(PALETTE_RECENT_KEY, JSON.stringify(next));
  } catch (err) {
    /* storage may be full */
  }
}

function noteSearchText(note) {
  if (!note) return '';
  let text = '';
  if (window.OverlayOverhaul && typeof OverlayOverhaul.notesPlainText === 'function') {
    try {
      text = OverlayOverhaul.notesPlainText([note], (line) => line);
    } catch (err) {
      text = '';
    }
  }
  if (!text) text = String(note.text || '');
  return text.slice(0, 4000);
}

function paletteCommands() {
  const items = [];
  Object.keys(PALETTE_TAB_LABELS).forEach((tab) => {
    items.push({ id: `tab:${tab}`, group: 'Go to', label: PALETTE_TAB_LABELS[tab], run: () => setTab(tab) });
  });
  const minutes = settings.quick && settings.quick.minutes ? settings.quick.minutes : 5;
  items.push({
    id: 'action:quick',
    group: 'Action',
    label: 'Start quick timer',
    hint: `${minutes} min`,
    run: () => {
      setTab('timer');
      startQuickTimer();
    },
  });
  items.push({
    id: 'action:backup',
    group: 'Action',
    label: 'Back up now',
    hint: 'Backup',
    run: () => {
      setTab('backups');
      if (typeof backupNowFromUi === 'function') backupNowFromUi();
    },
  });
  items.push({
    id: 'action:new-note',
    group: 'Action',
    label: 'New note',
    hint: 'Notes',
    run: () => {
      setTab('notes');
      if (typeof createNote === 'function') createNote(null);
    },
  });
  items.push({
    id: 'action:big-notes',
    group: 'Action',
    label: 'Open big Notes view',
    hint: 'Notes',
    run: () => {
      setTab('notes');
      if (typeof openNotesBig === 'function') openNotesBig(true);
    },
  });
  items.push({
    id: 'action:export',
    group: 'Action',
    label: 'Export backup',
    hint: 'JSON file',
    run: () => {
      setTab('ui');
      const btn = $('exportData');
      if (btn) btn.click();
    },
  });
  items.push({
    id: 'action:help',
    group: 'Action',
    label: 'Help for this tab',
    hint: 'Manual',
    run: () => {
      if (window.Help) window.Help.open(state.tab);
    },
  });
  items.push({
    id: 'action:updates',
    group: 'Action',
    label: 'Check for updates',
    hint: 'GitHub',
    run: () => {
      if (window.OverlayOverhaulUI && typeof OverlayOverhaulUI.checkForUpdates === 'function') OverlayOverhaulUI.checkForUpdates();
      else setTab('update');
    },
  });
  ((state.check && state.check.lists) || []).forEach((list) => {
    const count = Array.isArray(list.items) ? list.items.length : 0;
    items.push({
      id: `check:${list.id}`,
      group: 'Checklist',
      label: `Open checklist: ${list.title || 'Untitled'}`,
      hint: `${count} ${count === 1 ? 'item' : 'items'}`,
      run: () => {
        if (window.Tools && typeof window.Tools.checkAction === 'function') {
          window.Tools.checkAction(state.check, { action: 'select', id: list.id });
        }
        setTab('check');
        save();
        renderChecklist();
      },
    });
  });
  (state.noteFolders || []).forEach((folder) => {
    items.push({
      id: `folder:${folder.id}`,
      group: 'Folder page',
      label: `Open folder page: ${folder.name || 'Folder'}`,
      hint: 'Notes',
      keywords: typeof folderPath === 'function' ? folderPath(folder.id) : '',
      run: () => {
        setTab('notes');
        if (typeof openInternalTarget === 'function') openInternalTarget('folder', folder.id, { pushBack: false });
        else if (typeof openFolderPage === 'function') openFolderPage(folder.id, { pushBack: false });
      },
    });
  });
  (state.notes || []).forEach((note) => {
    const title = typeof noteTitle === 'function' ? noteTitle(note) : String(note.text || '').replace(/\s+/g, ' ').trim().slice(0, 48);
    items.push({
      id: `note:${note.id}`,
      group: 'Note',
      label: title || 'Untitled note',
      hint: note.locked ? 'Saved' : note.pinned ? 'Pinned' : 'Open',
      keywords: noteSearchText(note),
      run: () => {
        setTab('notes');
        if (typeof beginNoteEdit === 'function') beginNoteEdit(note.id);
      },
    });
  });
  return items;
}

/* "note: buy milk" makes a new note with that title. */
function paletteCaptureItem(query) {
  const text = String(query || '').trim();
  if (!text) return null;
  let parsed = null;
  if (window.OverlayOverhaul && typeof OverlayOverhaul.parseQuickCapture === 'function') {
    try {
      parsed = OverlayOverhaul.parseQuickCapture(text);
    } catch (err) {
      parsed = null;
    }
  }
  if (parsed && parsed.kind === 'note' && parsed.text) {
    return {
      id: 'capture:note',
      transient: true,
      group: 'Note',
      label: `New note: ${parsed.text}`,
      hint: 'Enter',
      run: () => {
        setTab('notes');
        const note = typeof createNote === 'function' ? createNote(null) : null;
        if (!note) return;
        note.title = parsed.text;
        note.updatedAt = new Date().toISOString();
        if (typeof notesUi !== 'undefined' && notesUi) {
          notesUi.focusTitle = false;
          notesUi.lineEdit = null;
        }
        save();
        renderNotes();
      },
    };
  }
  /* "timer 10 min for tea" or "25m study" starts a timer. */
  let timerPlan = null;
  if (window.OverlayOverhaul && typeof OverlayOverhaul.parseNaturalTimer === 'function') {
    try {
      timerPlan = OverlayOverhaul.parseNaturalTimer(text);
    } catch (err) {
      timerPlan = null;
    }
  }
  if (timerPlan && timerPlan.durationMs) {
    const clock = typeof fmtClock === 'function' ? fmtClock(timerPlan.durationMs) : `${timerPlan.minutes} min`;
    return {
      id: 'capture:timer',
      transient: true,
      group: 'Timer',
      label: `Start ${clock} timer${timerPlan.note ? ` — ${timerPlan.note}` : ''}`,
      hint: 'Enter',
      run: () => {
        if (typeof startCapturedTimer === 'function') startCapturedTimer(timerPlan);
        else setTab('timer');
      },
    };
  }
  return null;
}

/* A sum typed into the palette shows its answer, with a Copy action. */
function paletteCalcItem(query) {
  const text = String(query || '').trim();
  if (!text || text.length > 80) return null;
  if (/^note:/i.test(text)) return null;
  /* Dates such as 2026-12-20 are not sums. */
  if (/^\d{4}-\d{1,2}(-\d{1,2})?$/.test(text) || /^\d{4}-\d{1,2}-\d{1,2}[ T]/.test(text)) return null;
  const hasDigit = /[0-9]/.test(text);
  const hasNumberWord = /\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|billion|trillion)\b/i.test(text);
  if (!hasDigit && !hasNumberWord) return null;
  const hasMathWord = /\b(of|off|on|double|triple|quadruple|twice|half|halves|third|thirds|quarter|quarters|fourth|fourths|fifth|fifths|sixth|sixths|seventh|sevenths|eighth|eighths|ninth|ninths|tenth|tenths|plus|minus|times|multiplied|divided|over|percent|negative|squared|cubed|power|root|sqrt|median|mean|avg|average|variance|stddev|factorial|fact|round|percentile|mode|gcd|lcm|fib|isprime|hypot|cube|sq|recip|frac|roundsig|sumrange|clamp)\b/i.test(text);
  if (!/[+\-*/^%×÷=]/.test(text) && !hasMathWord) return null;
  if (!window.Tools || typeof window.Tools.evalExpr !== 'function') return null;
  let value = null;
  try {
    value = window.Tools.evalExpr(text);
  } catch (err) {
    value = null;
  }
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  const shown = String(Math.round(value * 1e10) / 1e10);
  return {
    id: 'calc:inline',
    transient: true,
    group: 'Calc',
    label: `${text} = ${shown}`,
    hint: 'Copy answer',
    run: async () => {
      const ok = typeof copyNoteText === 'function' ? await copyNoteText(shown) : false;
      if (window.OverlayOverhaulUI && typeof OverlayOverhaulUI.toast === 'function') {
        OverlayOverhaulUI.toast(ok ? `Copied ${shown}.` : 'Could not copy the answer.', ok ? 'good' : 'bad');
      }
    },
  };
}

function paletteResults() {
  const raw = String(($('cmdInput') && $('cmdInput').value) || '').trim();
  const query = raw.toLowerCase();
  const words = query.split(/\s+/).filter(Boolean);
  const all = paletteCommands();
  const recents = paletteRecentIds();
  const recentAt = new Map(recents.map((id, index) => [id, index]));
  const ranked = [];
  if (!query) {
    all.forEach((item, index) => {
      const order = recentAt.has(item.id) ? recentAt.get(item.id) - 1000 : index;
      ranked.push({ item, order });
    });
  } else {
    all.forEach((item, index) => {
      const title = String(item.label || '').toLowerCase();
      const meta = `${item.group || ''} ${item.keywords || ''}`.toLowerCase();
      const literal = words.every((w) => title.includes(w) || meta.includes(w));
      const fuzzyPos = words.length === 1 && window.OverlayOverhaul && typeof OverlayOverhaul.fuzzyPositions === 'function' ? OverlayOverhaul.fuzzyPositions(query, title) : null;
      if (!literal && !fuzzyPos) return;
      let tier = 5;
      let score = index;
      if (title === query) {
        tier = 0;
        score = 0;
      } else if (title.startsWith(query)) {
        tier = 1;
      } else if (title.includes(query)) {
        tier = 2;
        score = index + title.indexOf(query);
      } else if (words.length === 1) {
        if (fuzzyPos) {
          tier = 3;
          score = index + fuzzyPos[fuzzyPos.length - 1];
        } else if (words.every((w) => title.includes(w))) {
          tier = 4;
        }
      } else if (words.every((w) => title.includes(w))) {
        tier = 4;
      }
      if (recentAt.has(item.id)) score -= 100;
      ranked.push({ item, order: tier * 100000 + score });
    });
  }
  ranked.sort((a, b) => a.order - b.order);
  let results = ranked.map((entry) => entry.item);
  const calc = paletteCalcItem(raw);
  if (calc) results = [calc].concat(results);
  const capture = paletteCaptureItem(raw);
  if (capture) results = [capture].concat(results);
  return results.slice(0, 40);
}

function syncPaletteSelection() {
  const list = $('cmdList');
  if (!list) return;
  list.querySelectorAll('.palette-item').forEach((el, index) => {
    const on = index === paletteIndex;
    el.classList.toggle('on', on);
    el.setAttribute('aria-selected', String(on));
    if (on && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
  });
}

function renderPalette() {
  const list = $('cmdList');
  if (!list) return;
  paletteItems = paletteResults();
  paletteIndex = paletteIndex >= paletteItems.length ? 0 : Math.max(0, paletteIndex);
  list.innerHTML = '';
  if (!paletteItems.length) {
    const empty = document.createElement('li');
    empty.className = 'palette-empty';
    empty.textContent = 'No match.';
    list.append(empty);
    return;
  }
  paletteItems.forEach((item, index) => {
    const li = document.createElement('li');
    li.className = `palette-item${index === paletteIndex ? ' on' : ''}`;
    li.setAttribute('role', 'option');
    li.setAttribute('aria-selected', String(index === paletteIndex));
    const group = document.createElement('span');
    group.className = 'palette-group';
    group.textContent = item.group;
    const label = document.createElement('span');
    label.className = 'palette-label';
    label.textContent = item.label;
    li.append(group, label);
    if (item.hint) {
      const hint = document.createElement('span');
      hint.className = 'palette-hint';
      hint.textContent = item.hint;
      li.append(hint);
    }
    li.addEventListener('mousemove', () => {
      if (paletteIndex === index) return;
      paletteIndex = index;
      syncPaletteSelection();
    });
    li.addEventListener('click', () => runPaletteItem(index));
    list.append(li);
  });
  syncPaletteSelection();
}

function runPaletteItem(index) {
  const item = paletteItems[index];
  if (!item) return;
  rememberPaletteItem(item);
  closePalette();
  try {
    item.run();
  } catch (err) {
    /* a command must never break the app */
  }
}

function openPalette() {
  const box = $('cmdPalette');
  const input = $('cmdInput');
  if (!box || !input) return;
  paletteOpen = true;
  paletteIndex = 0;
  box.hidden = false;
  input.value = '';
  if (typeof quickStartMark === 'function') quickStartMark('palette');
  renderPalette();
  input.focus();
}

function closePalette() {
  const box = $('cmdPalette');
  paletteOpen = false;
  if (box) box.hidden = true;
}

function initPalette() {
  const box = $('cmdPalette');
  const input = $('cmdInput');
  if (!box || !input) return;
  input.addEventListener('input', () => {
    paletteIndex = 0;
    renderPalette();
  });
  input.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (paletteItems.length) {
        paletteIndex = (paletteIndex + 1) % paletteItems.length;
        syncPaletteSelection();
      }
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (paletteItems.length) {
        paletteIndex = (paletteIndex - 1 + paletteItems.length) % paletteItems.length;
        syncPaletteSelection();
      }
    } else if (event.key === 'Enter') {
      event.preventDefault();
      runPaletteItem(paletteIndex);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      closePalette();
    }
  });
  box.addEventListener('mousedown', (event) => {
    if (event.target === box) closePalette();
  });
  document.addEventListener('keydown', (event) => {
    const key = String(event.key || '').toLowerCase();
    if ((event.ctrlKey || event.metaKey) && !event.altKey && key === 'k') {
      event.preventDefault();
      if (paletteOpen) closePalette();
      else openPalette();
    }
  });
}
