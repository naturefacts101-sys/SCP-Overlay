'use strict';

/* 2.23 Good/Great ideas — App-wide add-on (band: under 25% overlap).
   Loaded after app.js; adds only via wrappers, DOM injection and side tables.

   Done here (10 of 11):
     1. Back / forward tab history (Alt+Left / Alt+Right)
     2. "?" in the command palette shows a shortcut cheat sheet
     3. One-time "What's new" card after a version change
     4. Tray tooltip live summary
     5. Start a 25 min timer from any checklist item
     6. Send a finished timer's note to Notes as a new note
     7. Send a calc result into a note (open note or a new note)
     8. Error-toast dedupe (same message once per 5 s)
     9. "Terminal" monospace font option for the whole shell
    10. "Skip to panel" link + polite live-region tab announcement
   Not done here (the 11th idea): "Deferred tab rendering" — init runs before
   this file loads and setTab already paints Saved lists, Backups, Stats, Study
   and Notes when they open, so the first paint cannot be deferred safely
   without changing app.js. The 4 backup-related App-wide rows are handled by
   the Backups add-on (not part of this file).

   ELECTRON NEEDS (renderer skips quietly until the preload/main side exists):
     preload.js: setTrayTooltip: (text) => ipcRenderer.send('overlay:tray-tooltip', String(text == null ? '' : text).slice(0, 180))
     main.js: ipcMain.on('overlay:tray-tooltip', (_event, text) => { if (tray && !tray.isDestroyed()) tray.setToolTip(String(text || '').trim() || 'Overlay'); })
   This is the same bridge and channel that app/ideas-timer.js asks for. */

(function () {
  const OI = window.OverlayIdeasKit;
  const K = 'appwide';
  const MAX_TAB_HISTORY = 20;
  const TOAST_WINDOW_MS = 5000;
  const VERSION_FALLBACK = '2.25.1';
  const TIMER_FROM_ITEM_MS = 25 * 60000;

  const AW = {};

  /* ---------- small pure helpers ---------- */

  function clockText(ms) {
    const total = Math.max(0, Math.round(Number(ms) / 1000));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    return h ? `${h}:${OI.pad2(m)}:${OI.pad2(s)}` : `${OI.pad2(m)}:${OI.pad2(s)}`;
  }

  function shortLeft(ms) {
    const total = Math.max(0, Math.ceil(Number(ms) / 1000));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    return h ? `${h}h ${OI.pad2(m)}m` : `${m}:${OI.pad2(s)}`;
  }

  /* 1. Tab history: a small past / current / future stack. */

  function createTabHistory(limit) {
    return { current: null, past: [], future: [], cap: Math.max(1, Math.floor(Number(limit) || MAX_TAB_HISTORY)) };
  }

  function historyVisit(history, tab) {
    if (!history || !tab || tab === history.current) return history;
    if (history.current) {
      history.past.push(history.current);
      if (history.past.length > history.cap) history.past = history.past.slice(history.past.length - history.cap);
    }
    history.current = tab;
    history.future = [];
    return history;
  }

  function historyBack(history) {
    if (!history || !history.past.length) return null;
    const next = history.past.pop();
    if (history.current) history.future.unshift(history.current);
    history.current = next;
    return next;
  }

  function historyForward(history) {
    if (!history || !history.future.length) return null;
    const next = history.future.shift();
    if (history.current) {
      history.past.push(history.current);
      if (history.past.length > history.cap) history.past = history.past.slice(history.past.length - history.cap);
    }
    history.current = next;
    return next;
  }

  const TAB_LABELS = {
    timer: 'Timer', alarm: 'Alarm', stopwatch: 'Stopwatch', reminders: 'Reminders', calc: 'Calc', check: 'Checklist',
    savedcheck: 'Saved lists', notes: 'Notes', study: 'Study', stats: 'Stats', hub: 'Settings', sound: 'Settings: Sound',
    tones: 'Settings: Tones', alerts: 'Settings: Alerts', ui: 'Settings: UI', update: 'Settings: Update',
    focus: 'Settings: Focus', bar: 'Settings: Bar', backups: 'Settings: Backups',
  };

  function tabAnnouncement(tab, info) {
    const name = TAB_LABELS[tab] || 'Tab';
    const ctx = info && typeof info === 'object' ? info : {};
    let extra = '';
    if (tab === 'timer' && Number(ctx.runningTimers) > 0) {
      const n = Number(ctx.runningTimers);
      extra = `, ${n} ${n === 1 ? 'timer' : 'timers'} running`;
    } else if (tab === 'reminders' && Number(ctx.dueReminders) > 0) {
      const n = Number(ctx.dueReminders);
      extra = `, ${n} due`;
    }
    if (tab === 'hub' || name === 'Tab') return name;
    return `${name} tab${extra}`;
  }

  /* 2. Shortcut cheat sheet for "?" in the command palette. */

  const SHORTCUT_ROWS = [
    ['Alt+1', 'Timer tab'],
    ['Alt+2', 'Alarm tab'],
    ['Alt+3', 'Stopwatch tab'],
    ['Alt+4', 'Reminders tab'],
    ['Alt+5', 'Calc tab'],
    ['Alt+6', 'Checklist tab'],
    ['Alt+7', 'Saved lists tab'],
    ['Alt+8', 'Notes tab'],
    ['Alt+9', 'Study tab'],
    ['Alt+0', 'Stats tab'],
    ['Ctrl+K', 'Open the command palette'],
    ['Ctrl+Shift+F', 'Search notes, checklists and folders'],
    ['Ctrl+F', 'Search notes in the Notes tab'],
    ['F9', 'Exit focus mode'],
    ['F11', 'Fullscreen on or off'],
    ['Ctrl+Alt+M', 'Show or hide the overlay in the desktop app'],
    ['Esc', 'Close a dialog or menu, or leave fullscreen'],
  ];

  function cheatRows() {
    return SHORTCUT_ROWS.map(([keys, what]) => ({ keys, what }));
  }

  function isCheatsheetQuery(query) {
    return String(query == null ? '' : query).trim() === '?';
  }

  function cheatItem(row) {
    return {
      id: 'shortcut:' + row.keys,
      transient: true,
      group: 'Shortcut',
      label: row.keys,
      hint: row.what,
      oiShortcut: true,
      run: () => {
        OI.copy(row.keys);
        OI.toast(`Copied ${row.keys}.`, 'good');
      },
    };
  }

  /* 3. One-time "What's new" card after a version change. */

  const WHATS_NEW = [
    'Update settings: Migrate data moves settings and app data, backups, note images, the error log and update downloads to a folder you choose, for example on drive D:.',
    'Pick an empty folder or make a new one. Overlay restarts, copies the files, checks the copies and then removes the old files.',
    'After a move, update downloads go to <chosen folder>\\update-cache. The Overlay program stays in its install folder.',
    'Move back to default folder puts the data back in the default folder. Where files are stored lists every folder.',
  ];

  function versionNow() {
    return String(window.OVERLAY_VERSION || window.APP_VERSION || VERSION_FALLBACK);
  }

  function minorOf(version) {
    const m = /^(\d+)\.(\d+)\./.exec(String(version || ''));
    return m ? `${Number(m[1])}.${Number(m[2])}` : '';
  }

  function whatsNewDecision(input) {
    const o = input && typeof input === 'object' ? input : {};
    const current = String(o.current || VERSION_FALLBACK);
    const stored = o.stored ? String(o.stored) : '';
    if (stored === current) return { show: false, store: stored };
    if (!stored && !o.wasSaved) return { show: false, store: current };
    /* A patch release (2.25.0 -> 2.25.1) has no new round to announce, so the
       What's new card stays hidden; it still shows for a minor or major change. */
    const storedMinor = minorOf(stored);
    if (storedMinor && storedMinor === minorOf(current)) return { show: false, store: current };
    return { show: true, store: current };
  }

  /* 4. Tray tooltip live summary. */

  function traySummary(input, now) {
    const at = now === undefined ? Date.now() : Number(now);
    const timers = Array.isArray(input && input.timers) ? input.timers : [];
    const reminders = Array.isArray(input && input.reminders) ? input.reminders : [];
    const running = timers.filter((item) => item && item.running);
    const parts = [];
    if (running.length) {
      parts.push(`${running.length} ${running.length === 1 ? 'timer' : 'timers'} running`);
      const next = running
        .map((item) => Number(item.endsAt))
        .filter((value) => Number.isFinite(value) && value > at)
        .sort((a, b) => a - b)[0];
      if (next) parts.push(`next ${shortLeft(next - at)}`);
    }
    const dayEnd = at + 86400000;
    const due = reminders.filter((item) => {
      if (!item || item.done) return false;
      const when = Date.parse(item.nextDue || item.due || '');
      return Number.isFinite(when) && when >= at && when <= dayEnd;
    }).length;
    if (due) parts.push(`${due} ${due === 1 ? 'reminder' : 'reminders'} today`);
    return parts.length ? `Overlay — ${parts.join(' · ')}` : 'Overlay';
  }

  /* 5. Start a timer from a checklist item. */

  function timerNoteFromText(text, max) {
    const cap = Math.max(1, Math.floor(Number(max) || 80));
    return String(text == null ? '' : text).replace(/\s+/g, ' ').trim().slice(0, cap).trim();
  }

  function checklistTimerPlan(text) {
    return {
      durationMs: TIMER_FROM_ITEM_MS,
      minutes: TIMER_FROM_ITEM_MS / 60000,
      note: timerNoteFromText(text, 80),
      urgency: '',
      sound: '',
    };
  }

  /* Pure lookup used by the checklist button (the browser also checks Tools.activeList). */
  function checklistItemTextFrom(check, id) {
    const lists = check && Array.isArray(check.lists) ? check.lists : [];
    const open = lists.filter((list) => list && !list.archived);
    const list = open.find((entry) => entry.id === check.active) || open[0] || null;
    const items = list && Array.isArray(list.items) ? list.items : [];
    const item = items.find((entry) => entry && entry.id === id);
    return item ? String(item.text || '') : '';
  }

  /* 6. Send a finished timer's note to Notes. */

  function finishedTimerNote(item) {
    if (!item || item.running) return null;
    if ((Number(item.remaining) || 0) > 0) return null;
    const note = String(item.note == null ? '' : item.note).replace(/\s+/g, ' ').trim();
    if (!note) return null;
    return { title: note.slice(0, 120), body: `Timer ran for ${clockText(item.duration)}.` };
  }

  /* 7. Send a calc result into a note. */

  function calcNoteFromResult(expr, answer) {
    const e = String(expr == null ? '' : expr).trim();
    const a = String(answer == null ? '' : answer).trim();
    if (!e || !a || a === '—' || a === '-') return null;
    return { line: `${e} = ${a}`, title: `Calc: ${e}`.slice(0, 120) };
  }

  /* 8. Error-toast dedupe. Errors (kind "bad"/"error" or error wording) show
     once per window; normal notices always show. */

  function isErrorToast(text, kind) {
    if (kind === 'bad' || kind === 'error') return true;
    return /\b(error|could not|couldn't|failed|cannot|can't|invalid|unavailable|not possible)\b/i.test(String(text || ''));
  }

  function createToastDedupe(windowMs) {
    const win = Math.max(0, Number(windowMs) || TOAST_WINDOW_MS);
    const seen = new Map();
    return {
      shouldShow(text, kind, now) {
        if (!isErrorToast(text, kind)) return true;
        const key = String(text == null ? '' : text).trim();
        if (!key) return true;
        const at = now === undefined ? Date.now() : Number(now);
        const last = seen.get(key);
        if (last !== undefined && at - last < win) return false;
        seen.set(key, at);
        if (seen.size > 80) {
          [...seen.entries()].sort((a, b) => a[1] - b[1]).slice(0, 40).forEach(([k]) => seen.delete(k));
        }
        return true;
      },
      reset() {
        seen.clear();
      },
    };
  }

  AW.MAX_TAB_HISTORY = MAX_TAB_HISTORY;
  AW.TOAST_WINDOW_MS = TOAST_WINDOW_MS;
  AW.TIMER_FROM_ITEM_MS = TIMER_FROM_ITEM_MS;
  AW.WHATS_NEW = WHATS_NEW;
  AW.clockText = clockText;
  AW.shortLeft = shortLeft;
  AW.createTabHistory = createTabHistory;
  AW.historyVisit = historyVisit;
  AW.historyBack = historyBack;
  AW.historyForward = historyForward;
  AW.tabAnnouncement = tabAnnouncement;
  AW.cheatRows = cheatRows;
  AW.isCheatsheetQuery = isCheatsheetQuery;
  AW.cheatItem = cheatItem;
  AW.whatsNewDecision = whatsNewDecision;
  AW.traySummary = traySummary;
  AW.timerNoteFromText = timerNoteFromText;
  AW.checklistTimerPlan = checklistTimerPlan;
  AW.checklistItemTextFrom = checklistItemTextFrom;
  AW.finishedTimerNote = finishedTimerNote;
  AW.calcNoteFromResult = calcNoteFromResult;
  AW.isErrorToast = isErrorToast;
  AW.createToastDedupe = createToastDedupe;
  window.OverlayIdeasAppwide = AW;

  /* ---------- browser side: only runs in the main app window ---------- */

  if (typeof document === 'undefined' || !document.getElementById || !OI || !OI.ready) return;

  let history = null;
  let navigatingHistory = false;
  let liveTimer = null;

  function appState() {
    return typeof state !== 'undefined' && state ? state : null;
  }

  function isTypingTarget(target) {
    return Boolean(target && target.closest && target.closest('input, textarea, select, [contenteditable="true"]'));
  }

  /* 10. Skip link + polite live region (built first so setTab can announce). */

  function initSkipLink() {
    const app = document.querySelector('.app');
    if (!app) return;
    if (!OI.byId('oi-appwide-skip')) {
      const link = OI.el('a', 'oi-appwide-skip', 'Skip to panel');
      link.id = 'oi-appwide-skip';
      link.href = '#panel-timer';
      link.addEventListener('click', (event) => {
        event.preventDefault();
        const panel = document.querySelector('.panel:not([hidden])') || document.querySelector('.main');
        if (!panel) return;
        if (!panel.hasAttribute('tabindex')) panel.setAttribute('tabindex', '-1');
        try {
          panel.focus({ preventScroll: true });
        } catch (err) {
          panel.focus();
        }
        if (typeof panel.scrollIntoView === 'function') panel.scrollIntoView({ block: 'nearest' });
        panel.addEventListener('blur', () => {
          if (panel.getAttribute('tabindex') === '-1') panel.removeAttribute('tabindex');
        }, { once: true });
      });
      app.insertBefore(link, app.firstChild);
    }
    if (!OI.byId('oi-appwide-live')) {
      const live = OI.el('div', 'oi-appwide-sr');
      live.id = 'oi-appwide-live';
      live.setAttribute('role', 'status');
      live.setAttribute('aria-live', 'polite');
      live.setAttribute('aria-atomic', 'true');
      app.appendChild(live);
    }
  }

  function currentAnnouncement() {
    const current = appState();
    if (!current) return '';
    const running = Array.isArray(current.timers) ? current.timers.filter((item) => item && item.running).length : 0;
    const due = window.OverlayOverhaul && typeof OverlayOverhaul.dueReminderCount === 'function'
      ? OverlayOverhaul.dueReminderCount(current.reminders, Date.now())
      : 0;
    return tabAnnouncement(current.tab, { runningTimers: running, dueReminders: due });
  }

  function announceTab(tab) {
    const skip = OI.byId('oi-appwide-skip');
    if (skip) skip.href = `#panel-${tab || (appState() && state.tab) || 'timer'}`;
    const live = OI.byId('oi-appwide-live');
    if (!live) return;
    const text = currentAnnouncement();
    if (!text) return;
    live.textContent = '';
    clearTimeout(liveTimer);
    liveTimer = setTimeout(() => {
      live.textContent = text;
    }, 30);
  }

  /* 1. Tab history with Alt+Left / Alt+Right. */

  function goHistory(direction) {
    if (!history) return;
    const target = direction === 'back' ? historyBack(history) : historyForward(history);
    if (!target) return;
    navigatingHistory = true;
    try {
      if (typeof window.setTab === 'function') window.setTab(target);
    } finally {
      navigatingHistory = false;
    }
  }

  function initTabHistory() {
    history = createTabHistory(MAX_TAB_HISTORY);
    const current = appState();
    if (current) history.current = current.tab;
    const original = window.setTab;
    if (typeof original === 'function') {
      window.setTab = function () {
        const out = original.apply(this, arguments);
        const now = appState();
        if (now) {
          if (navigatingHistory) history.current = now.tab;
          else historyVisit(history, now.tab);
          announceTab(now.tab);
        }
        return out;
      };
    }
    document.addEventListener('keydown', (event) => {
      if (event.defaultPrevented || !event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      if (isTypingTarget(event.target)) return;
      if (typeof activeModal !== 'undefined' && activeModal) return;
      if (typeof captureTarget !== 'undefined' && captureTarget) return;
      if (typeof paletteOpen !== 'undefined' && paletteOpen) return;
      if (document.querySelector('.palette-backdrop:not([hidden])')) return;
      event.preventDefault();
      goHistory(event.key === 'ArrowLeft' ? 'back' : 'forward');
    });
  }

  /* 2. "?" in the command palette shows the shortcut cheat sheet. */

  function initCheatsheet() {
    const originalResults = window.paletteResults;
    if (typeof originalResults === 'function') {
      window.paletteResults = function () {
        const input = OI.byId('cmdInput');
        if (input && isCheatsheetQuery(input.value)) return cheatRows().map(cheatItem);
        return originalResults.apply(this, arguments);
      };
    }
    OI.wrap('renderPalette', () => {
      const input = OI.byId('cmdInput');
      const list = OI.byId('cmdList');
      const box = OI.byId('cmdPalette');
      if (!input || !list || !box) return;
      const on = isCheatsheetQuery(input.value);
      box.classList.toggle('oi-appwide-cheat', on);
      if (!on) return;
      list.querySelectorAll('.palette-item').forEach((li) => {
        const group = li.querySelector('.palette-group');
        if (!group || group.textContent !== 'Shortcut') return;
        li.classList.add('oi-appwide-cheat-row');
        const label = li.querySelector('.palette-label');
        if (label && !label.querySelector('kbd')) {
          const keys = label.textContent;
          label.textContent = '';
          const kbd = document.createElement('kbd');
          kbd.className = 'oi-appwide-kbd';
          kbd.textContent = keys;
          label.appendChild(kbd);
        }
      });
    });
  }

  /* 3. One-time "What's new" card after a version change. */

  function buildWhatsNew(version) {
    if (OI.byId('oi-appwide-whatsnew')) return;
    const main = document.querySelector('.main') || document.querySelector('.app') || document.body;
    const card = OI.el('section', 'oi-appwide-whatsnew');
    card.id = 'oi-appwide-whatsnew';
    card.setAttribute('role', 'region');
    card.setAttribute('aria-labelledby', 'oi-appwide-whatsnew-title');
    const head = OI.el('div', 'oi-appwide-whatsnew-head');
    const title = OI.el('div', 'oi-appwide-whatsnew-title', `What's new in Overlay ${version}`);
    title.id = 'oi-appwide-whatsnew-title';
    const close = OI.el('button', 'oi-btn oi-appwide-whatsnew-close', 'Got it');
    close.type = 'button';
    close.id = 'oi-appwide-whatsnew-close';
    head.append(title, close);
    const list = OI.el('ul', 'oi-appwide-whatsnew-list');
    WHATS_NEW.slice(0, 4).forEach((line) => list.appendChild(OI.el('li', '', line)));
    card.append(head, list);
    const quick = main.querySelector('.quickstart');
    if (quick && quick.nextSibling) main.insertBefore(card, quick.nextSibling);
    else main.insertBefore(card, main.firstChild);
    close.addEventListener('click', () => {
      card.remove();
      OI.write(K + '_whatsnew', versionNow());
      const active = document.querySelector('.panel:not([hidden])');
      if (active && typeof active.focus === 'function') {
        if (!active.hasAttribute('tabindex')) active.setAttribute('tabindex', '-1');
        try {
          active.focus({ preventScroll: true });
        } catch (err) {
          active.focus();
        }
      }
    });
  }

  function initWhatsNew() {
    const version = versionNow();
    const storedRaw = OI.read(K + '_whatsnew', '');
    const stored = typeof storedRaw === 'string' ? storedRaw : '';
    const decision = whatsNewDecision({ stored, current: version, wasSaved: Boolean(window.__overlayStateWasSaved) });
    if (decision.store !== stored) OI.write(K + '_whatsnew', decision.store);
    if (!decision.show) return;
    let shown = false;
    const tryShow = () => {
      if (shown) return true;
      if (document.body.classList.contains('bar')) return false;
      shown = true;
      buildWhatsNew(version);
      return true;
    };
    if (tryShow()) return;
    const timer = setInterval(() => {
      if (tryShow()) clearInterval(timer);
    }, 2000);
  }

  /* 4. Tray tooltip live summary (skipped when the Electron bridge is missing). */

  function initTraySummary() {
    let last = '';
    const tick = () => {
      const bridge = window.overlay;
      if (!bridge || typeof bridge.setTrayTooltip !== 'function') return;
      const current = appState();
      if (!current) return;
      const text = traySummary(current, Date.now());
      if (text === last) return;
      last = text;
      try {
        const out = bridge.setTrayTooltip(text);
        if (out && typeof out.catch === 'function') out.catch(() => {});
      } catch (err) {
        /* the bridge is optional */
      }
    };
    tick();
    setInterval(tick, 1000);
    ['renderTimers', 'renderReminders', 'renderAlarms'].forEach((name) => OI.wrap(name, tick));
  }

  /* 8. Error-toast dedupe (same error message at most once per 5 s). */

  function initToastDedupe() {
    const dedupe = createToastDedupe(TOAST_WINDOW_MS);
    const wrap = (host, name) => {
      if (!host || host[name] === undefined || typeof host[name] !== 'function' || host[name].__oiDedupe) return;
      const original = host[name];
      const wrapped = function (text, kind) {
        if (!dedupe.shouldShow(text, kind)) return undefined;
        return original.apply(this, arguments);
      };
      wrapped.__oiDedupe = true;
      host[name] = wrapped;
    };
    /* Wrap both toast paths: OI.toast uses toolToast, the shell uses its own toast. */
    wrap(window, 'toolToast');
    const ui = window.OverlayOverhaulUI;
    if (ui) wrap(ui, 'toast');
  }

  /* 9. "Terminal" monospace font option for the whole shell (Settings → UI). */

  const FONT_KEY = K + '_terminal';

  function terminalFontOn() {
    return OI.read(FONT_KEY, false) === true;
  }

  function applyTerminalFont() {
    document.documentElement.classList.toggle('oi-appwide-mono', terminalFontOn());
  }

  function enhanceSettings() {
    const panel = OI.byId('panel-ui');
    if (!panel) return;
    let group = OI.byId('oi-appwide-ui-group');
    if (!group) {
      group = OI.el('div', 'group oi-appwide-ui-group');
      group.id = 'oi-appwide-ui-group';
      const title = OI.el('div', 'group-title', 'Shell font');
      const label = OI.el('label', 'oi-appwide-check');
      const box = document.createElement('input');
      box.type = 'checkbox';
      box.id = 'oi-appwide-mono-toggle';
      const text = OI.el('span', '', 'Terminal font (monospace everywhere)');
      label.append(box, text);
      const hint = OI.el('p', 'setting-hint', 'Uses the monospace stack for the whole shell. Notes and inputs already use it.');
      group.append(title, label, hint);
      panel.appendChild(group);
      box.addEventListener('change', () => {
        OI.write(FONT_KEY, Boolean(box.checked));
        applyTerminalFont();
        OI.toast(box.checked ? 'Terminal font on.' : 'Terminal font off.', 'good');
      });
    }
    const box = OI.byId('oi-appwide-mono-toggle');
    if (box) box.checked = terminalFontOn();
  }

  /* 5. Start a 25 min timer from any checklist item. */

  function checklistItemText(id) {
    try {
      const current = appState();
      if (!current) return '';
      const tools = window.Tools;
      const list = tools && typeof tools.activeList === 'function' ? tools.activeList(current.check) : null;
      const item = list && Array.isArray(list.items) ? list.items.find((entry) => entry && entry.id === id) : null;
      if (item) return String(item.text || '');
      return checklistItemTextFrom(current.check, id);
    } catch (err) {
      return '';
    }
  }

  function enhanceChecklist() {
    const host = OI.byId('checkBody');
    if (!host) return;
    host.querySelectorAll('li.chk-item[data-id]').forEach((li) => {
      if (li.querySelector('.oi-appwide-chk-timer')) return;
      const tools = li.querySelector('.chk-row-tools');
      if (!tools) return;
      const id = li.dataset.id;
      const span = li.querySelector('.chk-item-text');
      const text = checklistItemText(id) || (span ? span.textContent : '');
      const btn = OI.el('button', 'chk-mini oi-appwide-chk-timer', '⏱');
      btn.type = 'button';
      btn.dataset.oiAppwideTimer = id;
      btn.title = 'Start a 25 min timer for this item';
      btn.setAttribute('aria-label', `Start a 25 min timer for ${text || 'this item'}`);
      const del = tools.querySelector('[data-act="del-item"]');
      if (del) tools.insertBefore(btn, del);
      else tools.appendChild(btn);
    });
  }

  function initChecklistTimers() {
    OI.on('[data-oi-appwide-timer]', 'click', (event, btn) => {
      event.preventDefault();
      event.stopPropagation();
      const text = checklistItemText(btn.dataset.oiAppwideTimer);
      const plan = checklistTimerPlan(text);
      if (typeof startCapturedTimer === 'function') startCapturedTimer(plan);
      else OI.toast('Could not start the timer.', 'bad');
    });
    OI.wrap('renderChecklist', enhanceChecklist);
    enhanceChecklist();
  }

  /* 6. Send a finished timer's note to Notes as a new note. */

  function sendTimerNoteToNotes(item) {
    const info = finishedTimerNote(item);
    if (!info) return null;
    try {
      if (typeof addNewNote === 'function') return addNewNote({ title: info.title, blocks: [{ text: info.body }], open: false });
      if (typeof createNote === 'function') {
        const note = createNote(null);
        if (!note) return null;
        note.title = info.title;
        note.text = info.body;
        if (Array.isArray(note.blocks) && note.blocks.length) note.blocks[0].text = info.body;
        note.updatedAt = new Date().toISOString();
        save();
        renderNotes();
        return note;
      }
    } catch (err) {
      return null;
    }
    return null;
  }

  function enhanceTimers() {
    const list = OI.byId('timerList');
    const current = appState();
    if (!list || !current) return;
    list.querySelectorAll('li[data-timer]').forEach((li) => {
      if (li.querySelector('.oi-appwide-timer-note')) return;
      const item = (current.timers || []).find((entry) => entry && entry.id === li.dataset.timer);
      const info = finishedTimerNote(item);
      if (!info) return;
      const line = li.querySelector('.timer-line');
      if (!line) return;
      const btn = OI.el('button', 'oi-appwide-timer-note', '→ Notes');
      btn.type = 'button';
      btn.dataset.oiAppwideTimerNote = item.id;
      btn.title = 'Send this timer note to Notes as a new note';
      btn.setAttribute('aria-label', `Send timer note "${info.title}" to Notes`);
      line.appendChild(btn);
    });
  }

  function initTimerNotes() {
    OI.on('[data-oi-appwide-timer-note]', 'click', (event, btn) => {
      event.preventDefault();
      event.stopPropagation();
      const current = appState();
      const item = current ? (current.timers || []).find((entry) => entry && entry.id === btn.dataset.oiAppwideTimerNote) : null;
      const info = finishedTimerNote(item);
      if (!info) {
        OI.toast('This timer has no finished note to send.', 'bad');
        return;
      }
      const note = sendTimerNoteToNotes(item);
      if (note) OI.toast(`Saved to Notes as "${info.title}".`, 'good');
      else OI.toast('Could not make a new note. Check the Notes limit.', 'bad');
    });
    OI.wrap('renderTimers', enhanceTimers);
    enhanceTimers();
  }

  /* 7. Send a calc result into a note (open note or a new note). */

  function sendCalcToNote(info) {
    if (!info) return { ok: false, message: 'Nothing to send.' };
    try {
      const ui = typeof notesUi !== 'undefined' ? notesUi : null;
      const current = appState();
      const note = ui && ui.activeNoteId && current && Array.isArray(current.notes)
        ? current.notes.find((entry) => entry && entry.id === ui.activeNoteId)
        : null;
      if (note && !note.locked) {
        if (!Array.isArray(note.blocks)) note.blocks = [];
        note.blocks.push({ id: uid(), type: 'text', text: info.line, htmlOk: false, size: 0 });
        note.text = Shared.notePlainText(note.blocks);
        note.updatedAt = new Date().toISOString();
        save();
        renderNotes();
        return { ok: true, message: `Added to "${String(note.title || 'Untitled note').slice(0, 40)}".` };
      }
      if (typeof addNewNote === 'function') {
        const made = addNewNote({ title: info.title, blocks: [{ text: info.line }], open: false });
        if (made) return { ok: true, message: `Saved to Notes as "${info.title}".` };
        return { ok: false, message: 'Could not make a new note. Check the Notes limit.' };
      }
      return { ok: false, message: 'Notes is not ready.' };
    } catch (err) {
      return { ok: false, message: 'Could not add the result to a note.' };
    }
  }

  function enhanceCalc() {
    const host = OI.byId('calcBody');
    if (!host) return;
    if (host.querySelector('.oi-appwide-calc-note')) return;
    const row = host.querySelector('.calc-out-row');
    const copy = row && row.querySelector('[data-act="copy-result"]');
    if (!row || !copy) return;
    const btn = OI.el('button', 'mini-btn oi-appwide-calc-note', 'To note');
    btn.type = 'button';
    btn.title = 'Send this result to the open note, or to a new note';
    btn.setAttribute('aria-label', 'Send this calc result to a note');
    row.appendChild(btn);
  }

  function initCalcNotes() {
    OI.on('.oi-appwide-calc-note', 'click', (event, btn) => {
      event.preventDefault();
      event.stopPropagation();
      const host = OI.byId('calcBody');
      if (!host) return;
      const input = host.querySelector('[data-role="expr"]');
      const outEl = host.querySelector('[data-role="out"]');
      const copy = host.querySelector('[data-act="copy-result"]');
      const out = outEl ? String(outEl.textContent || '') : '';
      const info = calcNoteFromResult(input ? input.value : '', out);
      if (!info || (copy && copy.disabled) || (outEl && outEl.classList.contains('bad'))) {
        OI.toast('Type a sum with an answer first.', 'bad');
        return;
      }
      const result = sendCalcToNote(info);
      OI.toast(result.message, result.ok ? 'good' : 'bad');
    });
    OI.wrap('renderCalc', enhanceCalc);
    enhanceCalc();
  }

  /* ---------- start ---------- */

  function init() {
    if (!OI.byId('panel-timer') || !OI.byId('toolTabs')) return;
    initSkipLink();
    const skip = OI.byId('oi-appwide-skip');
    const current = appState();
    if (skip && current) skip.href = `#panel-${current.tab || 'timer'}`;
    initTabHistory();
    initCheatsheet();
    initWhatsNew();
    initTraySummary();
    initToastDedupe();
    applyTerminalFont();
    enhanceSettings();
    OI.wrap('renderSettings', enhanceSettings);
    initChecklistTimers();
    initTimerNotes();
    initCalcNotes();
    OI.wrap('applyTheme', applyTerminalFont);
  }

  OI.ready(init);

})();
