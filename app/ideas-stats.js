'use strict';

/* 2.23 Good/Great ideas for Stats: compact mode, card reorder with memory,
   screen-reader table fallback and click-a-card-to-open-its-tab.
   Pure helpers are on window.OverlayIdeasStats. The extra card content
   (planner, notes health, checklist deadlines, milestones) lives in
   app/app-stats.js. Run: node tests/round223-ideas-stats-test.js */

(function () {
  const OI = typeof window !== 'undefined' ? window.OverlayIdeasKit : null;
  const I = {};

  const CARD_TABS = {
    'focus goals': { tab: 'stopwatch', label: 'Stopwatch' },
    today: { tab: 'timer', label: 'Timer' },
    'next 7 days': { tab: 'reminders', label: 'Reminders' },
    counters: { tab: 'timer', label: 'Timer' },
    timers: { tab: 'timer', label: 'Timer' },
    stopwatch: { tab: 'stopwatch', label: 'Stopwatch' },
    'last 7 days': { tab: 'stopwatch', label: 'Stopwatch' },
    checklists: { tab: 'check', label: 'Checklist' },
    library: { tab: 'notes', label: 'Notes' },
    'notes health': { tab: 'notes', label: 'Notes' },
    'notes by folder': { tab: 'notes', label: 'Notes' },
  };

  I.STORAGE_KEY = 'stats_prefs';
  I.DEFAULT_PREFS = { compact: false, order: [] };

  I.cardKey = function (title) {
    const key = String(title == null ? '' : title)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    return key || 'card';
  };

  I.cardTab = function (title) {
    const entry = CARD_TABS[String(title == null ? '' : title).trim().toLowerCase()];
    return entry ? entry.tab : '';
  };

  I.cardTabLabel = function (title) {
    const entry = CARD_TABS[String(title == null ? '' : title).trim().toLowerCase()];
    return entry ? entry.label : '';
  };

  I.normalizePrefs = function (raw) {
    const source = raw && typeof raw === 'object' ? raw : {};
    const order = [];
    (Array.isArray(source.order) ? source.order : []).forEach((entry) => {
      const key = typeof entry === 'string' ? entry.trim() : '';
      if (key && !order.includes(key)) order.push(key);
    });
    return { compact: source.compact === true, order };
  };

  /* Saved keys first (that still exist), then any new cards in their given order. */
  I.normalizeOrder = function (order, keys) {
    const valid = [];
    (Array.isArray(keys) ? keys : []).forEach((key) => {
      if (typeof key === 'string' && key && !valid.includes(key)) valid.push(key);
    });
    const out = [];
    (Array.isArray(order) ? order : []).forEach((key) => {
      if (valid.includes(key) && !out.includes(key)) out.push(key);
    });
    valid.forEach((key) => {
      if (!out.includes(key)) out.push(key);
    });
    return out;
  };

  I.moveKey = function (order, keys, key, dir) {
    const list = I.normalizeOrder(order, keys);
    const at = list.indexOf(key);
    if (at < 0) return list;
    const to = dir === 'up' ? at - 1 : at + 1;
    if (to < 0 || to >= list.length) return list;
    const copy = list.slice();
    copy[at] = copy[to];
    copy[to] = key;
    return copy;
  };

  I.esc = function (value) {
    return OI ? OI.esc(value) : String(value == null ? '' : value).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  };

  /* Flatten cards into [card, label, value] rows for the compact one-list view. */
  I.compactRows = function (cards) {
    const out = [];
    (Array.isArray(cards) ? cards : []).forEach((card) => {
      if (!card) return;
      const title = String(card.title || '').trim() || 'Stats';
      const rows = Array.isArray(card.rows) ? card.rows : [];
      if (rows.length) {
        rows.forEach((row) => out.push([title, String(row && row[0] != null ? row[0] : ''), String(row && row[1] != null ? row[1] : '')]));
      } else {
        out.push([title, 'Summary', String(card.summary || '—')]);
      }
    });
    return out;
  };

  I.tableRows = function (cards) {
    const out = [];
    (Array.isArray(cards) ? cards : []).forEach((card) => {
      if (!card) return;
      const title = String(card.title || '').trim() || 'Stats';
      const rows = Array.isArray(card.rows) ? card.rows : [];
      if (rows.length) {
        rows.forEach((row) => out.push({ card: title, measure: String(row && row[0] != null ? row[0] : ''), value: String(row && row[1] != null ? row[1] : '') }));
      } else {
        out.push({ card: title, measure: 'Summary', value: String(card.summary || '') });
      }
    });
    return out;
  };

  I.tableHtml = function (cards) {
    const body = I.tableRows(cards)
      .map((row) => `<tr><th scope="row">${I.esc(row.card)}</th><td>${I.esc(row.measure)}</td><td>${I.esc(row.value)}</td></tr>`)
      .join('');
    return `<table class="oi-stats-table"><caption>Stats summary table</caption><thead><tr><th scope="col">Card</th><th scope="col">Measure</th><th scope="col">Value</th></tr></thead><tbody>${body}</tbody></table>`;
  };

  I.compactHtml = function (cards) {
    const rows = I.compactRows(cards)
      .map(([card, label, value]) => `<li><span>${I.esc(card)} · ${I.esc(label)}</span><b>${I.esc(value)}</b></li>`)
      .join('');
    return `<section class="group stats-card oi-stats-compact-card"><div class="group-title">All stats <span class="oi-stats-muted">· compact view</span></div><ul class="stats-list">${rows}</ul></section>`;
  };

  window.OverlayIdeasStats = I;

  /* ================= browser add-on ================= */
  if (typeof document === 'undefined' || !document.getElementById || !OI) return;

  function readPrefs() {
    return I.normalizePrefs(OI.read(I.STORAGE_KEY, I.DEFAULT_PREFS));
  }

  function writePrefs(prefs) {
    OI.write(I.STORAGE_KEY, I.normalizePrefs(prefs));
  }

  function sectionTitle(section) {
    const titleEl = section.querySelector('.group-title');
    if (!titleEl) return '';
    let out = '';
    titleEl.childNodes.forEach((node) => {
      if (node.nodeType === 1 && node.classList && node.classList.contains('oi-stats-card-tools')) return;
      out += node.textContent || '';
    });
    return out.trim();
  }

  function parseCards(body) {
    const cards = [];
    if (!body) return cards;
    body.querySelectorAll('.stats-card').forEach((section) => {
      if (section.classList.contains('oi-stats-compact-card')) return;
      const title = sectionTitle(section);
      if (!title) return;
      const rows = [];
      section.querySelectorAll('.stats-list li').forEach((li) => {
        const labelEl = li.querySelector('span');
        const valueEl = li.querySelector('b');
        if (labelEl && valueEl) rows.push([labelEl.textContent.trim(), valueEl.textContent.trim()]);
      });
      let summary = '';
      if (!rows.length) {
        const goals = Array.from(section.querySelectorAll('.ov-goal-line'));
        goals.forEach((line) => {
          const bold = line.querySelector('b');
          const label = bold ? bold.textContent.trim() : '';
          const value = bold ? line.textContent.replace(bold.textContent, '').trim() : line.textContent.trim();
          rows.push([label || 'Goal', value || '—']);
        });
        if (!goals.length) {
          const meta = section.querySelector('.item-meta');
          summary = meta ? meta.textContent.trim() : section.textContent.trim();
        }
      }
      cards.push({ key: I.cardKey(title), title, rows, summary });
    });
    return cards;
  }

  function ensureToolbar() {
    if (typeof initStatsExtras === 'function') {
      try {
        initStatsExtras();
      } catch (err) {
        /* the toolbar below still works */
      }
    }
    let bar = OI.byId('ovStatsActions');
    const body = OI.byId('statsBody');
    if (!bar && body && body.parentNode) {
      bar = OI.el('div', 'actions tight ov-stats-actions');
      bar.id = 'ovStatsActions';
      body.parentNode.insertBefore(bar, body);
    }
    if (!bar) return null;
    let toggle = OI.byId('oi-stats-compact');
    if (!toggle) {
      toggle = OI.el('button', 'btn oi-stats-toolbar-btn');
      toggle.type = 'button';
      toggle.id = 'oi-stats-compact';
      bar.appendChild(toggle);
      toggle.addEventListener('click', () => {
        const prefs = readPrefs();
        writePrefs({ compact: !prefs.compact, order: prefs.order });
        if (typeof renderStats === 'function') renderStats();
        else enhance();
        const again = OI.byId('oi-stats-compact');
        if (again && again.focus) again.focus();
      });
    }
    const prefs = readPrefs();
    toggle.textContent = prefs.compact ? 'Card view' : 'Compact view';
    toggle.title = prefs.compact ? 'Show stats as cards' : 'Show all stats in one list';
    toggle.setAttribute('aria-pressed', String(prefs.compact));
    let reset = OI.byId('oi-stats-reset-order');
    if (!reset) {
      reset = OI.el('button', 'btn oi-stats-toolbar-btn');
      reset.type = 'button';
      reset.id = 'oi-stats-reset-order';
      reset.textContent = 'Reset card order';
      reset.title = 'Put the stats cards back in the default order';
      bar.appendChild(reset);
      reset.addEventListener('click', () => {
        const current = readPrefs();
        writePrefs({ compact: current.compact, order: [] });
        if (typeof renderStats === 'function') renderStats();
        else enhance();
      });
    }
    reset.hidden = !prefs.order.length;
    return bar;
  }

  function enhance() {
    const body = OI.byId('statsBody');
    if (!body) return;
    ensureToolbar();
    const prefs = readPrefs();
    const cards = parseCards(body);
    if (prefs.compact) {
      if (!cards.length && body.querySelector('.oi-stats-compact-card')) return;
      body.classList.add('oi-stats-compact');
      body.innerHTML = I.compactHtml(cards) + `<div class="oi-stats-sr">${I.tableHtml(cards)}</div>`;
      return;
    }
    body.classList.remove('oi-stats-compact');
    if (!cards.length) return;

    const sections = Array.from(body.querySelectorAll('.stats-card'));
    const byKey = new Map();
    sections.forEach((section) => {
      const title = sectionTitle(section);
      const key = I.cardKey(title);
      section.dataset.oiCard = key;
      if (!byKey.has(key)) byKey.set(key, section);
    });
    const keys = Array.from(byKey.keys());
    const order = I.normalizeOrder(prefs.order, keys);
    const currentKeys = sections.map((section) => section.dataset.oiCard || '');
    if (currentKeys.join('|') !== order.join('|')) {
      order.forEach((key) => {
        const section = byKey.get(key);
        if (section) body.appendChild(section);
      });
    }

    const ordered = order.map((key) => byKey.get(key)).filter(Boolean);
    ordered.forEach((section, index) => {
      const key = section.dataset.oiCard || '';
      const title = sectionTitle(section);
      const titleEl = section.querySelector('.group-title');
      if (titleEl && !titleEl.querySelector('.oi-stats-card-tools')) {
        const tools = OI.el('span', 'oi-stats-card-tools');
        const up = OI.el('button', 'oi-stats-move');
        up.type = 'button';
        up.dataset.oiStatsMove = 'up';
        up.dataset.oiCard = key;
        up.textContent = '↑';
        up.title = `Move "${title}" up`;
        up.setAttribute('aria-label', `Move "${title}" up`);
        up.disabled = index === 0;
        const down = OI.el('button', 'oi-stats-move');
        down.type = 'button';
        down.dataset.oiStatsMove = 'down';
        down.dataset.oiCard = key;
        down.textContent = '↓';
        down.title = `Move "${title}" down`;
        down.setAttribute('aria-label', `Move "${title}" down`);
        down.disabled = index === ordered.length - 1;
        tools.append(up, down);
        titleEl.appendChild(tools);
      }
      const tab = I.cardTab(title);
      const tabLabel = I.cardTabLabel(title);
      if (tab && tabLabel) {
        section.classList.add('oi-stats-clickable');
        section.dataset.oiStatsTab = tab;
        section.tabIndex = 0;
        section.setAttribute('role', 'link');
        section.setAttribute('aria-label', `${title} card. Open the ${tabLabel} tab.`);
        section.title = `Open the ${tabLabel} tab`;
      }
    });

    let sr = null;
    body.childNodes.forEach((node) => {
      if (node.nodeType === 1 && node.classList && node.classList.contains('oi-stats-sr')) sr = node;
    });
    if (!sr) {
      sr = OI.el('div', 'oi-stats-sr');
      body.appendChild(sr);
    }
    const tableHtml = I.tableHtml(cards);
    if (sr.__oiTableHtml !== tableHtml) {
      sr.innerHTML = tableHtml;
      sr.__oiTableHtml = tableHtml;
    }
  }

  function openCard(card) {
    const tab = card && card.dataset ? card.dataset.oiStatsTab : '';
    if (tab && typeof setTab === 'function') setTab(tab);
  }

  function onClick(event) {
    const target = event.target;
    if (!target || !target.closest) return;
    const body = OI.byId('statsBody');
    if (!body || !body.contains(target)) return;
    const move = target.closest('[data-oi-stats-move]');
    if (move) {
      event.preventDefault();
      event.stopPropagation();
      const sections = Array.from(body.querySelectorAll('.stats-card'));
      const keys = sections.map((section) => section.dataset.oiCard || '').filter(Boolean);
      const prefs = readPrefs();
      const order = I.moveKey(prefs.order.length ? prefs.order : keys, keys, move.dataset.oiCard || '', move.dataset.oiStatsMove || 'down');
      writePrefs({ compact: prefs.compact, order });
      if (typeof renderStats === 'function') renderStats();
      else enhance();
      const key = move.dataset.oiCard || '';
      const dir = move.dataset.oiStatsMove || 'down';
      const fresh = OI.byId('statsBody');
      const again =
        (fresh &&
          (fresh.querySelector(`[data-oi-card="${key}"] [data-oi-stats-move="${dir}"]:not([disabled])`) ||
            fresh.querySelector(`[data-oi-card="${key}"] [data-oi-stats-move]:not([disabled])`))) ||
        null;
      if (again && again.focus) again.focus();
      return;
    }
    const card = target.closest('.oi-stats-clickable');
    if (!card) return;
    if (target.closest('button, a, input, select, textarea, label, summary')) return;
    openCard(card);
  }

  function onKeyDown(event) {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const target = event.target;
    if (!target || !target.closest) return;
    const card = target.closest('#statsBody .oi-stats-clickable');
    if (!card || target !== card) return;
    event.preventDefault();
    openCard(card);
  }

  function init() {
    ensureToolbar();
    document.addEventListener('click', onClick);
    document.addEventListener('keydown', onKeyDown);
    OI.wrap('renderStats', enhance);
    OI.wrap('maybeRenderStats', enhance);
    enhance();
  }

  OI.ready(init);
})();
