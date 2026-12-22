'use strict';

/* Checklist state: lists, zones, crafting trees and saved copies. */

(function () {
  const C = window.ToolsCore;
  const { uid, safeId, clamp, num, fmtNum } = C;

  /* ---------- Checklist state ---------- */

  const ZONE_COLORS = ['none', 'yellow', 'blue', 'green', 'red', 'purple', 'orange', 'teal'];
  const ZONE_LABELS = {
    none: 'No colour',
    yellow: 'Yellow',
    blue: 'Blue',
    green: 'Green',
    red: 'Red',
    purple: 'Purple',
    orange: 'Orange',
    teal: 'Teal',
  };
  const ZONE_HEX = {
    yellow: '#e5c04a',
    blue: '#5aa2e6',
    green: '#59a97d',
    red: '#e06a6a',
    purple: '#ac8ae0',
    orange: '#e39a52',
    teal: '#4fbfb4',
  };
  const isHexColor = (value) => /^#[0-9a-fA-F]{6}$/.test(String(value || ''));
  const isZoneColor = (value) => ZONE_COLORS.includes(value) || isHexColor(value);

  /* 2.23 Good ideas: extra item and list fields. */
  const ITEM_SORTS = ['manual', 'priority', 'due', 'overdue'];
  const MAX_ITEM_SUBS = 20;
  const ITEM_NOTE_MAX = 200;
  const MAX_LIST_TAGS = 8;
  const MAX_TRASH = 20;
  const UNSAFE_MAP_KEYS = ['__proto__', 'constructor', 'prototype'];
  const hasOwn = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
  const pad2 = (n) => String(n).padStart(2, '0');

  /* A zone may use a named colour or any hex colour. */
  function zoneCss(color) {
    if (isHexColor(color)) return `--zone:${color};`;
    if (ZONE_HEX[color]) return `--zone:${ZONE_HEX[color]};`;
    return '';
  }

  function zoneClass(color) {
    return ZONE_COLORS.includes(color) && color !== 'none' ? ` zone-${color}` : '';
  }

  function validDue(value) {
    const text = String(value || '').trim();
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
    if (!m) return '';
    const year = Number(m[1]);
    const month = Number(m[2]);
    const day = Number(m[3]);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return '';
    return text;
  }

  function validTime(value) {
    const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(value || '').trim());
    return m ? `${m[1]}:${m[2]}` : '';
  }

  function itemMoment(due, time) {
    const day = validDue(due);
    if (!day) return NaN;
    return new Date(`${day}T${validTime(time) || '00:00'}:00`).getTime();
  }

  function dueLabel(due, done, now, time) {
    if (done || !validDue(due)) return '';
    const today = now ? new Date(now) : new Date();
    if (Number.isNaN(today.getTime())) return '';
    const clock = validTime(time);
    const start = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
    const target = Date.parse(`${due}T00:00:00Z`);
    const days = Math.round((target - start) / 86400000);
    if (days < 0) return 'Overdue';
    if (days === 0) {
      if (clock && today.getTime() > itemMoment(due, clock)) return 'Overdue';
      return clock ? `Today ${clock}` : 'Today';
    }
    if (days === 1) return `Tomorrow${clock ? ` ${clock}` : ''}`;
    return `in ${days} days${clock ? `, ${clock}` : ''}`;
  }

  function isOverdueItem(item, nowMs) {
    if (!item || item.done || !validDue(item.due)) return false;
    const now = nowMs === undefined ? Date.now() : Number(nowMs);
    const clock = validTime(item.dueTime);
    const end = clock ? itemMoment(item.due, clock) : itemMoment(item.due, '23:59') + 59999;
    return Number.isFinite(end) && now > end;
  }

  function overdueCount(list, now) {
    if (!list || list.kind === 'tree') return 0;
    const nowMs = now === undefined ? Date.now() : Number(now);
    return (list.items || []).filter((item) => isOverdueItem(item, nowMs)).length;
  }

  function dateKey(date) {
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
  }

  function quickDueDate(when, now) {
    const today = now ? new Date(now) : new Date();
    if (Number.isNaN(today.getTime())) return '';
    const day = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    if (when === 'tomorrow') day.setDate(day.getDate() + 1);
    else if (when === 'week') day.setDate(day.getDate() + 7);
    else if (when !== 'today') return '';
    return dateKey(day);
  }

  function normTag(raw) {
    const tag = String(raw == null ? '' : raw).trim().replace(/^#+/, '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 24);
    return UNSAFE_MAP_KEYS.includes(tag) ? '' : tag;
  }

  function parseTags(value) {
    const parts = Array.isArray(value) ? value : String(value == null ? '' : value).split(/[\s,]+/);
    const out = [];
    parts.forEach((raw) => {
      if (out.length >= MAX_LIST_TAGS) return;
      const tag = normTag(raw);
      if (tag && !out.includes(tag)) out.push(tag);
    });
    return out;
  }

  /* Tags come from the tags field and from #hashtags in the list text. */
  function listTags(list) {
    if (!list) return [];
    const auto = [];
    [list.title, list.header, list.note].forEach((text) => {
      String(text || '').replace(/#([A-Za-z0-9_-]{1,24})/g, (match, tag) => {
        auto.push(tag);
        return match;
      });
    });
    const out = [];
    [...(Array.isArray(list.tags) ? list.tags : []), ...auto].forEach((raw) => {
      if (out.length >= 12) return;
      const tag = normTag(raw);
      if (tag && !out.includes(tag)) out.push(tag);
    });
    return out;
  }

  function filterCheckListsByTag(check, tag) {
    const lists = ((check && check.lists) || []).filter((list) => list && !list.archived);
    const wanted = normTag(tag);
    if (!wanted) return lists.slice();
    return lists.filter((list) => listTags(list).includes(wanted));
  }

  function validNoteId(value) {
    const text = String(value == null ? '' : value).trim();
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(text) || UNSAFE_MAP_KEYS.includes(text)) return '';
    return text;
  }

  function normalizeSubs(raw) {
    return (Array.isArray(raw) ? raw : [])
      .filter((sub) => sub && typeof sub.text === 'string')
      .slice(0, MAX_ITEM_SUBS)
      .map((sub) => ({ id: safeId(sub.id), text: sub.text.trim().slice(0, 100), done: Boolean(sub.done) }))
      .filter((sub) => sub.text);
  }

  function makeItem(fields) {
    const f = fields || {};
    const due = validDue(f.due);
    return {
      id: safeId(f.id),
      text: String(f.text == null ? '' : f.text).trim().slice(0, 120),
      done: Boolean(f.done),
      zone: typeof f.zone === 'string' ? f.zone : '',
      due,
      dueTime: due ? validTime(f.dueTime) : '',
      priority: Boolean(f.priority),
      note: String(f.note == null ? '' : f.note).slice(0, ITEM_NOTE_MAX),
      qty: clamp(Math.floor(num(f.qty, 0)), 0, 9999),
      subs: normalizeSubs(f.subs),
      noteId: validNoteId(f.noteId),
    };
  }

  /* High-priority items first in manual order. Other modes sort the open items. */
  function sortChecklistItems(items, mode, now) {
    const list = Array.isArray(items) ? items.slice() : [];
    const key = ITEM_SORTS.includes(mode) ? mode : 'manual';
    const nowMs = now === undefined ? Date.now() : Number(now);
    const indexed = list.map((item, index) => ({ item, index }));
    const dueValue = (item) => {
      if (!validDue(item.due)) return null;
      const moment = itemMoment(item.due, validTime(item.dueTime) || '00:00');
      return Number.isFinite(moment) ? moment : null;
    };
    if (key === 'due') {
      indexed.sort((a, b) => {
        const da = dueValue(a.item);
        const db = dueValue(b.item);
        if (da === null && db === null) return a.index - b.index;
        if (da === null) return 1;
        if (db === null) return -1;
        return da - db || a.index - b.index;
      });
    } else if (key === 'overdue') {
      const rank = (item) => (isOverdueItem(item, nowMs) ? 0 : item.priority ? 1 : 2);
      indexed.sort((a, b) => {
        const ra = rank(a.item);
        const rb = rank(b.item);
        if (ra !== rb) return ra - rb;
        if (ra === 0) {
          const da = dueValue(a.item);
          const db = dueValue(b.item);
          if (da !== null && db !== null && da !== db) return da - db;
        }
        return a.index - b.index;
      });
    } else {
      indexed.sort((a, b) => Number(Boolean(b.item.priority)) - Number(Boolean(a.item.priority)) || a.index - b.index);
    }
    return indexed.map((entry) => entry.item);
  }

  function filterListItems(items, query) {
    const list = Array.isArray(items) ? items.slice() : [];
    const q = String(query || '').trim().toLowerCase();
    if (!q) return list;
    return list.filter((item) => `${item && item.text ? item.text : ''} ${item && item.note ? item.note : ''}`.toLowerCase().includes(q));
  }

  function dueTodayItems(list, now) {
    if (!list || list.kind === 'tree') return [];
    const today = dateKey(now ? new Date(now) : new Date());
    return (list.items || []).filter((item) => !item.done && item.due === today);
  }

  function reminderDueForItem(item, now) {
    if (!item || !validDue(item.due)) return null;
    const nowMs = now === undefined ? Date.now() : Number(now);
    const clock = validTime(item.dueTime) || '09:00';
    const at = itemMoment(item.due, clock);
    if (!Number.isFinite(at)) return null;
    return new Date(at > nowMs ? at : nowMs + 60000).toISOString();
  }

  function csvCell(value) {
    const text = String(value == null ? '' : value);
    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  }

  function checklistCsv(list) {
    const lines = ['text,zone,done,due'];
    if (!list) return lines.join('\n');
    if (list.kind === 'tree') {
      const walk = (nodes) => (nodes || []).forEach((node) => {
        lines.push([csvCell(`${node.name} x${fmtNum(node.qty)}`), '', node.done ? 'yes' : 'no', ''].join(','));
        walk(node.kids);
      });
      walk(list.nodes || []);
      return lines.join('\n');
    }
    const zoneName = (id) => {
      const zone = (list.zones || []).find((entry) => entry.id === id);
      return zone ? zone.title : '';
    };
    (list.items || []).forEach((item) => {
      const due = item.due ? `${item.due}${item.dueTime ? ` ${item.dueTime}` : ''}` : '';
      lines.push([csvCell(item.text), csvCell(zoneName(item.zone)), item.done ? 'yes' : 'no', csvCell(due)].join(','));
    });
    return lines.join('\n');
  }

  function markdownChecklistItems(text) {
    const out = [];
    String(text || '').split(/\r?\n/).forEach((line) => {
      if (out.length >= 200) return;
      const m = /^\s*(?:[-*+]|\d+[.)])\s+\[([ xX])\]\s+(.+?)\s*$/.exec(line);
      if (!m) return;
      const body = m[2].replace(/\s+/g, ' ').trim().slice(0, 120);
      if (!body) return;
      out.push({ text: body, done: m[1].toLowerCase() === 'x' });
    });
    return out;
  }

  function uniqueListTitle(base, lists) {
    const root = String(base || 'Checklist').replace(/\s+/g, ' ').trim().slice(0, 52) || 'Checklist';
    const taken = new Set((Array.isArray(lists) ? lists : []).map((entry) => String((entry && entry.title) || '').toLowerCase()));
    if (!taken.has(root.toLowerCase())) return root;
    let n = 2;
    let title = `${root} ${n}`.slice(0, 60);
    while (taken.has(title.toLowerCase())) {
      n += 1;
      title = `${root} ${n}`.slice(0, 60);
    }
    return title;
  }

  function rawCosts(list) {
    const prices = (list && list.rawPrices) || {};
    const rows = rawMaterials((list && list.nodes) || []).map((row) => {
      const known = hasOwn(prices, row.name) && !UNSAFE_MAP_KEYS.includes(row.name);
      const price = known ? Math.max(0, num(prices[row.name], 0)) : 0;
      return { name: row.name, total: row.total, price, cost: Math.round(row.total * price * 100) / 100 };
    });
    const totalCost = Math.round(rows.reduce((sum, row) => sum + row.cost, 0) * 100) / 100;
    return { rows, totalCost };
  }

  function filterTreeNodes(nodes, query) {
    const q = String(query || '').trim().toLowerCase();
    const list = Array.isArray(nodes) ? nodes : [];
    if (!q) return list;
    const out = [];
    list.forEach((node) => {
      const hit = String(node.name || '').toLowerCase().includes(q);
      const kids = filterTreeNodes(node.kids || [], q);
      if (hit) out.push(Object.assign({}, node, { open: true, kids: (node.kids || []).map((kid) => Object.assign({}, kid, { open: true })) }));
      else if (kids.length) out.push(Object.assign({}, node, { open: true, kids }));
    });
    return out;
  }

  function locateNode(nodes, id) {
    for (let i = 0; i < (nodes || []).length; i += 1) {
      const node = nodes[i];
      if (node.id === id) return { list: nodes, index: i, node };
      const found = locateNode(node.kids || [], id);
      if (found) return found;
    }
    return null;
  }

  function sumTickedNumbers(items) {
    const terms = [];
    (Array.isArray(items) ? items : []).forEach((item) => {
      if (!item || !item.done) return;
      const found = String(item.text || '').match(/\d+(?:\.\d+)?/g) || [];
      if (found.length) found.forEach((token) => terms.push(token));
      else if (Number(item.qty) > 0) terms.push(String(Math.floor(Number(item.qty))));
    });
    const total = Math.round(terms.reduce((sum, token) => sum + Number(token), 0) * 1e9) / 1e9;
    return { terms, total };
  }

  function savedListsOrder(saved) {
    return (Array.isArray(saved) ? saved : [])
      .map((item, index) => ({ item, index }))
      .sort((a, b) => Number(Boolean(b.item.star)) - Number(Boolean(a.item.star)) || a.index - b.index)
      .map((entry) => entry.item);
  }

  function listCompareRows(list) {
    if (!list) return [];
    if (list.kind === 'tree') {
      const out = [];
      const walk = (nodes) => (nodes || []).forEach((node) => {
        out.push(`${node.name} ×${node.qty}`);
        walk(node.kids);
      });
      walk(list.nodes || []);
      return out;
    }
    return (list.items || []).map((item) => String(item.text || '').trim()).filter(Boolean);
  }

  function compareLists(openList, savedList) {
    const open = listCompareRows(openList);
    const saved = listCompareRows(savedList);
    const key = (text) => text.toLowerCase();
    const openKeys = new Set(open.map(key));
    const savedKeys = new Set(saved.map(key));
    const onlyOpen = open.filter((text) => !savedKeys.has(key(text)));
    const onlySaved = saved.filter((text) => !openKeys.has(key(text)));
    let both = 0;
    open.forEach((text) => {
      if (savedKeys.has(key(text))) both += 1;
    });
    return { onlyOpen, onlySaved, both, openCount: open.length, savedCount: saved.length };
  }

  function blankListNode(kind) {
    return {
      id: uid(),
      kind: kind === 'tree' ? 'tree' : 'simple',
      title: kind === 'tree' ? 'New crafting tree' : 'New checklist',
      header: '',
      note: '',
      items: [],
      zones: [],
      nodes: [],
      order: 'zones-first',
      rawDone: Object.create(null),
      rawPrices: {},
      sortMode: 'manual',
      foldDone: false,
      hideDone: false,
      tags: [],
      archived: false,
    };
  }

  /* rawDone holds material names, so never trust the object prototype. */
  function rawDoneOn(list, name) {
    return Boolean(list && list.rawDone) && Object.prototype.hasOwnProperty.call(list.rawDone, name) && list.rawDone[name] === true;
  }

  function setRawDone(list, name, value) {
    if (!list.rawDone || Object.getPrototypeOf(list.rawDone) !== null) {
      list.rawDone = Object.assign(Object.create(null), list.rawDone || {});
    }
    list.rawDone[name] = value;
  }

  function blankCheck() {
    const list = blankListNode('simple');
    return { active: list.id, lists: [list], saved: [], cleanOpen: null, cleanDone: {}, trash: [], cleanHide: false, clean: { hideTicked: false } };
  }

  /* Saved copies never share a name: reuse "… copy", then "… copy 2", "… copy 3"… */
  function savedCopyName(base, saved, alwaysCopy) {
    const root = String(base || '').replace(/\s+/g, ' ').trim().slice(0, 52) || 'Saved copy';
    const taken = new Set((Array.isArray(saved) ? saved : []).map((item) => String((item && item.name) || '').toLowerCase()));
    if (!alwaysCopy && !taken.has(root.toLowerCase())) return root;
    let name = `${root} copy`.slice(0, 60);
    let n = 2;
    while (taken.has(name.toLowerCase())) {
      name = `${root} copy ${n}`.slice(0, 60);
      n += 1;
    }
    return name;
  }

  function normalizeNode(raw, depth = 0) {
    if (!raw || typeof raw !== 'object' || depth > 8) return null;
    const kids = Array.isArray(raw.kids) ? raw.kids.slice(0, 60).map((kid) => normalizeNode(kid, depth + 1)).filter(Boolean) : [];
    return {
      id: safeId(raw.id),
      name: String(raw.name || 'Item').slice(0, 60),
      qty: clamp(num(raw.qty, 1), 0, 1e9),
      note: String(raw.note || '').slice(0, 120),
      done: Boolean(raw.done),
      open: raw.open !== false,
      kids,
    };
  }

  function normalizeCheck(raw) {
    const check = blankCheck();
    if (!raw || typeof raw !== 'object') return check;
    if (Array.isArray(raw.lists)) {
      check.lists = raw.lists
        .filter((list) => list && typeof list === 'object')
        .slice(0, 40)
        .map((list) => {
          const kind = list.kind === 'tree' ? 'tree' : 'simple';
          const zones = Array.isArray(list.zones)
            ? list.zones
                .filter((zone) => zone && typeof zone === 'object')
                .slice(0, 24)
                .map((zone) => ({
                  id: safeId(zone.id),
                  title: String(zone.title || 'Zone').slice(0, 60),
                  color: isZoneColor(zone.color) ? zone.color : 'none',
                  note: String(zone.note || '').slice(0, 400),
                  fold: Boolean(zone.fold),
                }))
            : [];
          const zoneIds = zones.map((zone) => zone.id);
          const nodes = Array.isArray(list.nodes) ? list.nodes.slice(0, 40).map((node) => normalizeNode(node)).filter(Boolean) : [];
          const rawNames = new Set(rawMaterials(nodes).map((row) => row.name));
          const rawDone = Object.create(null);
          if (list.rawDone && typeof list.rawDone === 'object') {
            Object.keys(list.rawDone).slice(0, 400).forEach((name) => {
              if (rawNames.has(name) && typeof list.rawDone[name] === 'boolean') rawDone[name] = list.rawDone[name];
            });
          }
          const rawPrices = {};
          if (list.rawPrices && typeof list.rawPrices === 'object') {
            Object.keys(list.rawPrices).slice(0, 400).forEach((name) => {
              if (!rawNames.has(name) || UNSAFE_MAP_KEYS.includes(name)) return;
              const price = Number(list.rawPrices[name]);
              if (Number.isFinite(price) && price > 0) rawPrices[name] = clamp(price, 0, 1e9);
            });
          }
          return {
            id: safeId(list.id),
            kind,
            title: String(list.title || (kind === 'tree' ? 'Crafting tree' : 'Checklist')).slice(0, 60),
            header: String(list.header || '').slice(0, 80),
            note: String(list.note || '').slice(0, 500),
            items: Array.isArray(list.items)
              ? list.items
                  .filter((item) => item && typeof item.text === 'string')
                  .slice(0, 200)
                  .map((item) => makeItem(Object.assign({}, item, { zone: zoneIds.includes(item.zone) ? item.zone : '' })))
              : [],
            zones,
            order: list.order === 'items-first' ? 'items-first' : 'zones-first',
            lastZoneColor: isZoneColor(list.lastZoneColor) ? list.lastZoneColor : 'none',
            nodes,
            rawDone,
            rawPrices,
            sortMode: ITEM_SORTS.includes(list.sortMode) ? list.sortMode : 'manual',
            foldDone: Boolean(list.foldDone),
            hideDone: Boolean(list.hideDone),
            tags: parseTags(list.tags),
            archived: Boolean(list.archived),
          };
        });
    }
    if (Array.isArray(raw.saved)) {
      check.saved = raw.saved
        .filter((snapshot) => snapshot && snapshot.list && typeof snapshot.list === 'object')
        .slice(0, 20)
        .map((snapshot) => ({
          id: safeId(snapshot.id),
          name: String(snapshot.name || 'Saved copy').slice(0, 60),
          star: Boolean(snapshot.star),
          list: normalizeCheck({ lists: [snapshot.list] }).lists[0],
        }));
    }
    if (Array.isArray(raw.trash)) {
      check.trash = raw.trash
        .filter((entry) => entry && entry.list && typeof entry.list === 'object')
        .slice(0, MAX_TRASH)
        .map((entry) => {
          const list = normalizeCheck({ lists: [entry.list] }).lists[0];
          const when = new Date(String(entry.deletedAt || ''));
          return { id: safeId(entry.id), list, deletedAt: Number.isNaN(when.getTime()) ? new Date().toISOString() : when.toISOString() };
        })
        .filter((entry) => entry.list);
    }
    const openLists = check.lists.filter((list) => !list.archived);
    check.active = openLists.some((list) => list.id === raw.active) ? raw.active : openLists[0] ? openLists[0].id : null;
    check.cleanOpen = check.saved.some((snapshot) => snapshot.id === raw.cleanOpen) ? raw.cleanOpen : null;
    check.cleanHide = Boolean(raw.cleanHide) || Boolean(raw.clean && raw.clean.hideTicked);
    check.clean = { hideTicked: check.cleanHide };
    check.cleanDone = {};
    if (raw.cleanDone && typeof raw.cleanDone === 'object') {
      check.saved.forEach((snapshot) => {
        const map = raw.cleanDone[snapshot.id];
        if (!map || typeof map !== 'object') return;
        const ids = new Set((snapshot.list.items || []).map((item) => item.id));
        if (snapshot.list.kind === 'tree') {
          const walk = (nodes) => (nodes || []).forEach((node) => {
            ids.add(node.id);
            walk(node.kids);
          });
          walk(snapshot.list.nodes || []);
          rawMaterials(snapshot.list.nodes || []).forEach((row) => ids.add(`raw:${row.name}`));
        }
        const clean = {};
        Object.keys(map).slice(0, 1000).forEach((id) => {
          if (ids.has(id) && typeof map[id] === 'boolean') clean[id] = map[id];
        });
        if (Object.keys(clean).length) check.cleanDone[snapshot.id] = clean;
      });
    }
    return check;
  }

  function activeList(check) {
    if (!check || !Array.isArray(check.lists)) return null;
    const open = check.lists.filter((list) => list && !list.archived);
    return open.find((list) => list.id === check.active) || open[0] || null;
  }

  function findNode(nodes, id) {
    for (const node of nodes || []) {
      if (node.id === id) return node;
      const found = findNode(node.kids, id);
      if (found) return found;
    }
    return null;
  }

  function removeNode(nodes, id) {
    if (!Array.isArray(nodes)) return false;
    const index = nodes.findIndex((node) => node.id === id);
    if (index >= 0) {
      nodes.splice(index, 1);
      return true;
    }
    return nodes.some((node) => removeNode(node.kids, id));
  }

  function nodeDepth(nodes, id, depth = 0) {
    for (const node of nodes || []) {
      if (node.id === id) return depth;
      const found = nodeDepth(node.kids, id, depth + 1);
      if (found >= 0) return found;
    }
    return -1;
  }

  function rawMaterials(nodes) {
    const out = new Map();
    const walk = (node, need) => {
      const kids = node.kids || [];
      const per = Math.max(1e-9, num(node.qty, 1));
      if (kids.length) {
        const factor = need / per;
        kids.forEach((kid) => walk(kid, num(kid.qty, 0) * factor));
      } else {
        out.set(node.name, (out.get(node.name) || 0) + need);
      }
    };
    (nodes || []).forEach((node) => walk(node, num(node.qty, 0)));
    return Array.from(out, ([name, total]) => ({ name, total }));
  }

  function findList(check, id) {
    return (check.lists || []).find((list) => list.id === id) || null;
  }

  /* Ready-made checklists. A template makes a new simple list. */
  const CHECK_TEMPLATES = {
    todo: { label: 'To-do', title: 'To-do', items: ['Task 1', 'Task 2', 'Task 3'] },
    groceries: { label: 'Groceries', title: 'Groceries', items: ['Milk', 'Eggs', 'Bread', 'Fruit'] },
    packing: { label: 'Packing', title: 'Packing', items: ['Clothes', 'Charger', 'Documents', 'Toiletries'] },
    cleaning: {
      label: 'Cleaning',
      title: 'Cleaning',
      zones: [
        { title: 'Kitchen', color: 'yellow', items: ['Wipe the counters', 'Take out the trash'] },
        { title: 'Bathroom', color: 'blue', items: ['Clean the sink', 'Change the towels'] },
      ],
    },
  };

  /* Copy a crafting tree with new ids, so both lists work on their own. */
  function cloneNode(node) {
    const copy = JSON.parse(JSON.stringify(node));
    copy.id = uid();
    if (Array.isArray(copy.kids)) copy.kids = copy.kids.map(cloneNode);
    return copy;
  }

  function checkAction(check, action) {
    const a = action || {};
    if (!check || typeof check !== 'object') return { ok: false, error: 'No checklist.' };
    if (!Array.isArray(check.saved)) check.saved = [];
    if (!Array.isArray(check.trash)) check.trash = [];
    if (!check.cleanDone || typeof check.cleanDone !== 'object') check.cleanDone = {};
    if (a.action === 'new-simple' || a.action === 'new-tree') {
      if (check.lists.length >= 40) return { ok: false, error: 'That is enough lists.' };
      const list = blankListNode(a.action === 'new-tree' ? 'tree' : 'simple');
      check.lists.unshift(list);
      check.active = list.id;
      return { ok: true, id: list.id };
    }
    if (a.action === 'select') {
      const target = findList(check, a.id);
      if (!target || target.archived) return { ok: false };
      check.active = a.id;
      return { ok: true };
    }
    if (a.action === 'archive-list') {
      const target = findList(check, a.listId || check.active);
      if (!target) return { ok: false, error: 'No list is open.' };
      target.archived = true;
      const open = check.lists.filter((entry) => !entry.archived);
      check.active = open[0] ? open[0].id : null;
      return { ok: true, id: target.id, name: target.title || '' };
    }
    if (a.action === 'unarchive-list') {
      const target = findList(check, a.id || a.listId);
      if (!target) return { ok: false, error: 'That list is gone.' };
      target.archived = false;
      check.active = target.id;
      return { ok: true, id: target.id };
    }
    if (a.action === 'purge-list') {
      const target = findList(check, a.id || a.listId);
      if (!target) return { ok: false, error: 'That list is gone.' };
      check.lists = check.lists.filter((entry) => entry.id !== target.id);
      const open = check.lists.filter((entry) => !entry.archived);
      check.active = open[0] ? open[0].id : null;
      return { ok: true, id: target.id };
    }
    if (a.action === 'restore-list') {
      const at = check.trash.findIndex((entry) => entry.id === (a.trashId || a.id));
      if (at < 0) return { ok: false, error: 'That deleted list is gone.' };
      if (check.lists.length >= 40) return { ok: false, error: 'That is enough lists.' };
      const entry = check.trash.splice(at, 1)[0];
      const restored = JSON.parse(JSON.stringify(entry.list));
      restored.archived = false;
      if (check.lists.some((entry) => entry.id === restored.id)) restored.id = uid();
      check.lists.unshift(restored);
      check.active = restored.id;
      return { ok: true, id: restored.id, name: restored.title || '' };
    }
    if (a.action === 'purge-trash') {
      const before = check.trash.length;
      check.trash = check.trash.filter((entry) => entry.id !== (a.id || a.trashId));
      return { ok: check.trash.length !== before };
    }
    if (a.action === 'empty-trash') {
      check.trash = [];
      return { ok: true };
    }
    if (a.action === 'import-markdown') {
      if (check.lists.length >= 40) return { ok: false, error: 'That is enough lists.' };
      const rows = markdownChecklistItems(a.text);
      if (!rows.length) return { ok: false, error: 'No Markdown checkboxes found. Use - [ ] task.' };
      const made = blankListNode('simple');
      made.title = uniqueListTitle(String(a.title || 'Imported checklist'), check.lists);
      rows.forEach((row) => made.items.push(makeItem({ text: row.text, done: row.done })));
      check.lists.unshift(made);
      check.active = made.id;
      return { ok: true, id: made.id, count: rows.length, title: made.title };
    }
    if (a.action === 'rename-saved') {
      const snapshot = check.saved.find((entry) => entry.id === (a.id || a.savedId));
      if (!snapshot) return { ok: false, error: 'That saved list is gone.' };
      const name = String(a.name == null ? '' : a.name).replace(/\s+/g, ' ').trim().slice(0, 60);
      if (!name) return { ok: false, error: 'Type a name first.' };
      snapshot.name = name;
      if (snapshot.list) snapshot.list.title = name;
      return { ok: true, name };
    }
    if (a.action === 'star-copy') {
      const snapshot = check.saved.find((entry) => entry.id === (a.id || a.savedId));
      if (!snapshot) return { ok: false, error: 'That saved list is gone.' };
      snapshot.star = !snapshot.star;
      return { ok: true, star: snapshot.star };
    }
    if (a.action === 'set-clean-hide') {
      check.cleanHide = Boolean(a.hide);
      check.clean = { hideTicked: check.cleanHide };
      return { ok: true, hide: check.cleanHide };
    }
    if (a.action === 'clean-open') {
      if (!check.saved.some((snapshot) => snapshot.id === a.id)) return { ok: false };
      check.cleanOpen = a.id;
      return { ok: true };
    }
    if (a.action === 'clean-close') {
      check.cleanOpen = null;
      return { ok: true };
    }
    if (a.action === 'toggle-clean') {
      const snapshot = check.saved.find((item) => item.id === a.savedId);
      if (!snapshot) return { ok: false };
      const map = check.cleanDone[snapshot.id] || (check.cleanDone[snapshot.id] = {});
      const item = (snapshot.list.items || []).find((entry) => entry.id === a.itemId);
      if (item) {
        const now = typeof map[item.id] === 'boolean' ? map[item.id] : Boolean(item.done);
        map[item.id] = !now;
        return { ok: true, done: !now };
      }
      /* Tree saved lists: tick a node or a raw material. */
      if (snapshot.list.kind === 'tree') {
        if (a.raw) {
          const name = String(a.raw);
          if (!rawMaterials(snapshot.list.nodes || []).some((row) => row.name === name)) return { ok: false };
          const key = `raw:${name}`;
          const now = typeof map[key] === 'boolean' ? map[key] : rawDoneOn(snapshot.list, name);
          map[key] = !now;
          return { ok: true, done: !now, raw: name };
        }
        const node = a.itemId ? findNode(snapshot.list.nodes || [], a.itemId) : null;
        if (node) {
          const now = typeof map[node.id] === 'boolean' ? map[node.id] : Boolean(node.done);
          map[node.id] = !now;
          return { ok: true, done: !now, node: node.id };
        }
      }
      return { ok: false };
    }
    if (a.action === 'clean-reset') {
      const snapshot = check.saved.find((item) => item.id === a.savedId);
      if (!snapshot) return { ok: false };
      /* Write an explicit false for every tick, so items saved as done clear too. */
      const map = {};
      ((snapshot.list && snapshot.list.items) || []).forEach((item) => {
        map[item.id] = false;
      });
      if (snapshot.list && snapshot.list.kind === 'tree') {
        const walk = (nodes) => (nodes || []).forEach((node) => {
          map[node.id] = false;
          walk(node.kids);
        });
        walk(snapshot.list.nodes || []);
        rawMaterials(snapshot.list.nodes || []).forEach((row) => {
          map[`raw:${row.name}`] = false;
        });
      }
      check.cleanDone[a.savedId] = map;
      return { ok: true };
    }
    if (a.action === 'del-clean') {
      check.saved = check.saved.filter((snapshot) => snapshot.id !== a.id);
      delete check.cleanDone[a.id];
      if (check.cleanOpen === a.id) check.cleanOpen = null;
      return { ok: true };
    }
    const list = findList(check, a.listId || check.active);
    if (!list) return { ok: false, error: 'No list is open.' };
    if (a.action === 'del-list') {
      let trashId = null;
      if (!list.archived) {
        trashId = uid();
        check.trash.unshift({ id: trashId, list: JSON.parse(JSON.stringify(list)), deletedAt: new Date().toISOString() });
        check.trash = check.trash.slice(0, MAX_TRASH);
      }
      check.lists = check.lists.filter((item) => item.id !== list.id);
      const open = check.lists.filter((item) => !item.archived);
      check.active = open[0] ? open[0].id : null;
      return { ok: true, id: list.id, name: list.title || '', archived: Boolean(list.archived), trashId };
    }
    if (a.action === 'patch-item') {
      const item = list.items.find((entry) => entry.id === a.id);
      if (!item) return { ok: false, error: 'That item is gone.' };
      const fields = a.fields && typeof a.fields === 'object' ? a.fields : {};
      if ('text' in fields) {
        const text = String(fields.text == null ? '' : fields.text).trim().slice(0, 120);
        if (!text) return { ok: false, error: 'Type the item text first.' };
        item.text = text;
      }
      if ('note' in fields) item.note = String(fields.note == null ? '' : fields.note).slice(0, ITEM_NOTE_MAX);
      if ('qty' in fields) item.qty = clamp(Math.floor(num(fields.qty, 0)), 0, 9999);
      if ('priority' in fields) item.priority = Boolean(fields.priority);
      if ('due' in fields) {
        item.due = validDue(fields.due);
        if (!item.due) item.dueTime = '';
      }
      if ('time' in fields || 'dueTime' in fields) item.dueTime = item.due ? validTime('time' in fields ? fields.time : fields.dueTime) : '';
      if ('noteId' in fields) item.noteId = validNoteId(fields.noteId);
      return { ok: true, item };
    }
    if (a.action === 'add-sub') {
      const item = list.items.find((entry) => entry.id === a.id);
      if (!item) return { ok: false, error: 'That item is gone.' };
      const text = String(a.text == null ? '' : a.text).trim().slice(0, 100);
      if (!text) return { ok: false, error: 'Type a sub-item first.' };
      if (!Array.isArray(item.subs)) item.subs = [];
      if (item.subs.length >= MAX_ITEM_SUBS) return { ok: false, error: 'That item has enough sub-items.' };
      const sub = { id: uid(), text, done: false };
      item.subs.push(sub);
      return { ok: true, id: sub.id, subId: sub.id };
    }
    if (a.action === 'toggle-sub') {
      const item = list.items.find((entry) => entry.id === a.id);
      if (!item) return { ok: false };
      const sub = (item.subs || []).find((entry) => entry.id === a.subId);
      if (!sub) return { ok: false };
      sub.done = !sub.done;
      return { ok: true, done: sub.done };
    }
    if (a.action === 'del-sub') {
      const item = list.items.find((entry) => entry.id === a.id);
      if (!item) return { ok: false };
      const before = (item.subs || []).length;
      item.subs = (item.subs || []).filter((entry) => entry.id !== a.subId);
      return { ok: item.subs.length !== before };
    }
    if (a.action === 'mark-all-done') {
      if (list.kind === 'tree') return { ok: false, error: 'Mark all done works on checklists, not trees.' };
      if (!list.items.length) return { ok: false, error: 'Add items first.' };
      const prevDone = list.items.filter((item) => item.done).map((item) => item.id);
      list.items.forEach((item) => {
        item.done = true;
      });
      return { ok: true, count: list.items.length, prevDone, listId: list.id };
    }
    if (a.action === 'restore-done') {
      const doneIds = Array.isArray(a.doneIds) ? a.doneIds : [];
      list.items.forEach((item) => {
        item.done = doneIds.includes(item.id);
      });
      return { ok: true };
    }
    if (a.action === 'del-done') {
      const keep = list.items.filter((item) => !item.done);
      const removed = list.items.length - keep.length;
      if (!removed) return { ok: false, error: 'No done items to delete.' };
      list.items = keep;
      return { ok: true, removed };
    }
    if (a.action === 'bulk-tick') {
      const ids = new Set(Array.isArray(a.ids) ? a.ids : []);
      let count = 0;
      list.items.forEach((item) => {
        if (ids.has(item.id) && !item.done) {
          item.done = true;
          count += 1;
        }
      });
      return { ok: true, count };
    }
    if (a.action === 'bulk-del') {
      const ids = new Set(Array.isArray(a.ids) ? a.ids : []);
      const before = list.items.length;
      list.items = list.items.filter((item) => !ids.has(item.id));
      const removed = before - list.items.length;
      if (!removed) return { ok: false, error: 'Pick one or more items first.' };
      return { ok: true, removed };
    }
    if (a.action === 'duplicate-node') {
      const found = locateNode(list.nodes, a.id);
      if (!found) return { ok: false };
      if (found.list === list.nodes && list.nodes.length >= 40) return { ok: false, error: 'That tree is full.' };
      const copy = normalizeNode(Object.assign(JSON.parse(JSON.stringify(found.node)), { name: `${found.node.name} copy`.slice(0, 60) }));
      copy.id = uid();
      copy.kids = (copy.kids || []).map(cloneNode);
      found.list.splice(found.index + 1, 0, copy);
      return { ok: true, id: copy.id };
    }
    if (a.action === 'set-raw-price') {
      const name = String(a.name == null ? '' : a.name);
      if (!name || !rawMaterials(list.nodes || []).some((row) => row.name === name)) return { ok: false };
      if (!list.rawPrices || typeof list.rawPrices !== 'object') list.rawPrices = {};
      const price = Number(a.price);
      if (!Number.isFinite(price) || price <= 0) delete list.rawPrices[name];
      else list.rawPrices[name] = clamp(price, 0, 1e9);
      return { ok: true, price: list.rawPrices[name] || 0 };
    }
    if (a.action === 'raw-to-list') {
      if (list.kind !== 'tree') return { ok: false, error: 'Raw materials live in trees.' };
      const raw = rawMaterials(list.nodes || []);
      if (!raw.length) return { ok: false, error: 'This tree has no raw materials.' };
      if (check.lists.length >= 40) return { ok: false, error: 'That is enough lists.' };
      const made = blankListNode('simple');
      made.title = uniqueListTitle(`${list.title || 'Tree'} · raw materials`, check.lists);
      raw.forEach((row) => made.items.push(makeItem({ text: `${row.name} ×${fmtNum(row.total, 2)}` })));
      check.lists.unshift(made);
      check.active = made.id;
      return { ok: true, id: made.id, count: raw.length, title: made.title };
    }
    if (a.action === 'template') {
      if (check.lists.length >= 40) return { ok: false, error: 'That is enough lists.' };
      const tplName = String(a.name || '');
      const tpl = Object.prototype.hasOwnProperty.call(CHECK_TEMPLATES, tplName) ? CHECK_TEMPLATES[tplName] : null;
      if (!tpl) return { ok: false, error: 'Pick a template first.' };
      const made = blankListNode('simple');
      made.title = tpl.title;
      const tplZones = (tpl.zones || []).map((zone) => ({
        id: uid(),
        title: zone.title,
        color: isZoneColor(zone.color) ? zone.color : 'none',
        note: '',
        fold: false,
      }));
      made.zones = tplZones;
      (tpl.items || []).forEach((text) => made.items.push(makeItem({ text, done: false, zone: '' })));
      (tpl.zones || []).forEach((zone, index) => {
        (zone.items || []).forEach((text) => made.items.push(makeItem({ text, done: false, zone: tplZones[index].id })));
      });
      check.lists.unshift(made);
      check.active = made.id;
      return { ok: true, id: made.id };
    }
    if (a.action === 'duplicate') {
      if (check.lists.length >= 40) return { ok: false, error: 'That is enough lists.' };
      const copy = JSON.parse(JSON.stringify(list));
      copy.id = uid();
      copy.title = `${list.title || 'List'} copy`.slice(0, 60);
      const zoneMap = {};
      copy.zones = (copy.zones || []).map((zone) => {
        const nextId = uid();
        zoneMap[zone.id] = nextId;
        return Object.assign({}, zone, { id: nextId });
      });
      copy.items = (copy.items || []).map((item) => Object.assign({}, item, { id: uid(), zone: zoneMap[item.zone] || '' }));
      copy.nodes = (copy.nodes || []).map(cloneNode);
      copy.rawDone = Object.assign(Object.create(null), copy.rawDone || {});
      check.lists.unshift(copy);
      check.active = copy.id;
      return { ok: true, id: copy.id };
    }
    if (a.action === 'rollover') {
      if (list.kind === 'tree') return { ok: false, error: 'Roll over works on checklists, not trees.' };
      if (!list.items.length) return { ok: false, error: 'Add items first.' };
      const open = list.items.filter((item) => !item.done);
      if (!open.length) return { ok: false, error: 'Every item is done.' };
      if (check.lists.length >= 40) return { ok: false, error: 'That is enough lists.' };
      const base = `${String(list.title || 'List').trim() || 'List'} · next`;
      const taken = new Set(check.lists.map((entry) => String(entry.title || '').toLowerCase()));
      let title = base.slice(0, 60);
      let n = 2;
      while (taken.has(title.toLowerCase())) {
        const tail = ` ${n}`;
        title = `${base.slice(0, 60 - tail.length)}${tail}`;
        n += 1;
      }
      const next = blankListNode('simple');
      next.title = title;
      next.header = list.header || '';
      next.order = list.order === 'items-first' ? 'items-first' : 'zones-first';
      next.lastZoneColor = isZoneColor(list.lastZoneColor) ? list.lastZoneColor : 'none';
      const zoneMap = {};
      (list.zones || []).forEach((zone) => {
        const id = uid();
        zoneMap[zone.id] = id;
        next.zones.push({ id, title: zone.title, color: zone.color, note: zone.note, fold: false });
      });
      open.forEach((item) => {
        next.items.push(makeItem({
          text: item.text,
          done: false,
          zone: zoneMap[item.zone] || '',
          due: item.due || '',
          dueTime: item.dueTime || '',
          priority: item.priority,
          note: item.note || '',
          qty: item.qty || 0,
          noteId: item.noteId || '',
          subs: (item.subs || []).map((sub) => ({ text: sub.text, done: false })),
        }));
      });
      check.lists.unshift(next);
      check.active = next.id;
      return { ok: true, id: next.id, name: title, count: next.items.length };
    }
    if (a.action === 'restock') {
      const snapshot = check.saved.find((item) => item.id === a.savedId);
      if (!snapshot) return { ok: false, error: 'That saved list is gone.' };
      if (list.kind === 'tree') return { ok: false, error: 'Open a checklist with items first.' };
      const map = check.cleanDone[snapshot.id] || {};
      const seen = new Set((list.items || []).map((item) => String(item.text || '').trim().toLowerCase()));
      let added = 0;
      let skipped = 0;
      ((snapshot.list && snapshot.list.items) || []).forEach((item) => {
        const text = String(item.text || '').trim().slice(0, 120);
        if (!text) return;
        const ticked = typeof map[item.id] === 'boolean' ? map[item.id] : Boolean(item.done);
        const key = text.toLowerCase();
        if (ticked || seen.has(key) || list.items.length >= 200) {
          skipped += 1;
          return;
        }
        seen.add(key);
        list.items.push(makeItem({ text, done: false, zone: '', due: '' }));
        added += 1;
      });
      if (!added) return { ok: false, error: skipped ? 'Nothing new to add.' : 'That saved list has no items.', added, skipped };
      return { ok: true, added, skipped, listId: list.id, listTitle: list.title || '', id: list.id };
    }
    if (a.action === 'patch') {
      const fields = a.fields && typeof a.fields === 'object' ? a.fields : {};
      if ('title' in fields) list.title = String(fields.title || '').slice(0, 60);
      if ('header' in fields) list.header = String(fields.header || '').slice(0, 80);
      if ('note' in fields) list.note = String(fields.note || '').slice(0, 500);
      if ('sortMode' in fields) list.sortMode = ITEM_SORTS.includes(fields.sortMode) ? fields.sortMode : 'manual';
      if ('foldDone' in fields) list.foldDone = Boolean(fields.foldDone);
      if ('hideDone' in fields) list.hideDone = Boolean(fields.hideDone);
      if ('tags' in fields) list.tags = parseTags(fields.tags);
      return { ok: true };
    }
    if (a.action === 'zone-order') {
      list.order = a.order === 'items-first' ? 'items-first' : 'zones-first';
      return { ok: true };
    }
    if (a.action === 'add-item') {
      const text = String(a.text || '').trim().slice(0, 120);
      if (!text) return { ok: false, error: 'Type an item first.' };
      if (list.items.length >= 200) return { ok: false, error: 'That list is full.' };
      const zone = list.zones.some((entry) => entry.id === a.zone) ? a.zone : '';
      const item = makeItem({
        text,
        done: false,
        zone,
        due: a.due,
        dueTime: 'time' in a ? a.time : a.dueTime,
        priority: a.priority,
        note: a.note,
        qty: a.qty,
        noteId: a.noteId,
      });
      list.items.push(item);
      return { ok: true, id: item.id };
    }
    if (a.action === 'bulk-add') {
      const zone = list.zones.some((entry) => entry.id === a.zone) ? a.zone : '';
      const seen = new Set(list.items.map((item) => item.text.toLowerCase()));
      let added = 0;
      let skipped = 0;
      String(a.text || '').split(/\r?\n/).forEach((raw) => {
        const text = raw.trim().replace(/^[-*+]\s+|^\d+[.)]\s+/, '').slice(0, 120);
        if (!text) return;
        const key = text.toLowerCase();
        if (seen.has(key) || list.items.length >= 200) {
          skipped += 1;
          return;
        }
        seen.add(key);
        list.items.push(makeItem({ text, done: false, zone, due: '' }));
        added += 1;
      });
      if (!added) return { ok: false, error: skipped ? 'Those items are already on the list.' : 'Paste one item per line.' };
      return { ok: true, added, skipped };
    }
    if (a.action === 'set-due') {
      const item = list.items.find((entry) => entry.id === a.id);
      if (!item) return { ok: false };
      item.due = validDue(a.due);
      if ('time' in a || 'dueTime' in a) item.dueTime = item.due ? validTime('time' in a ? a.time : a.dueTime) : '';
      if (!item.due) item.dueTime = '';
      return { ok: true, due: item.due, time: item.dueTime || '' };
    }
    if (a.action === 'reorder-item') {
      const at = list.items.findIndex((entry) => entry.id === a.id);
      if (at < 0) return { ok: false };
      const step = a.direction === 'down' ? 1 : -1;
      const to = at + step;
      if (to < 0 || to >= list.items.length) return { ok: true, moved: false };
      const [item] = list.items.splice(at, 1);
      list.items.splice(to, 0, item);
      return { ok: true, moved: true };
    }
    if (a.action === 'duplicate-item') {
      if (list.items.length >= 200) return { ok: false, error: 'That list is full.' };
      const at = list.items.findIndex((entry) => entry.id === a.id);
      if (at < 0) return { ok: false };
      const source = list.items[at];
      const copy = makeItem({
        text: `${source.text} (copy)`.slice(0, 120),
        done: false,
        zone: source.zone || '',
        due: source.due || '',
        dueTime: source.dueTime || '',
        priority: source.priority,
        note: source.note || '',
        qty: source.qty || 0,
        noteId: source.noteId || '',
        subs: (source.subs || []).map((sub) => ({ text: sub.text, done: false })),
      });
      list.items.splice(at + 1, 0, copy);
      return { ok: true, id: copy.id };
    }
    if (a.action === 'fold-zones') {
      if (!list.zones.length) return { ok: false, error: 'This list has no zones.' };
      const fold = Boolean(a.fold);
      list.zones.forEach((zone) => {
        zone.fold = fold;
      });
      return { ok: true, count: list.zones.length, fold };
    }
    if (a.action === 'cycle-item-zone') {
      const item = list.items.find((entry) => entry.id === a.id);
      if (!item) return { ok: false };
      const keys = ['', ...list.zones.map((zone) => zone.id)];
      const at = keys.indexOf(item.zone || '');
      const step = a.direction === -1 ? -1 : 1;
      item.zone = keys[(at + step + keys.length) % keys.length];
      return { ok: true, zone: item.zone };
    }
    if (a.action === 'new-from-copy') {
      if (check.lists.length >= 40) return { ok: false, error: 'That is enough lists.' };
      const snapshot = check.saved.find((item) => item.id === a.id);
      if (!snapshot) return { ok: false };
      const fresh = JSON.parse(JSON.stringify(snapshot.list));
      fresh.id = uid();
      fresh.title = String(fresh.title || 'Checklist').slice(0, 60);
      const zoneMap = {};
      fresh.zones = (fresh.zones || []).map((zone) => {
        const next = uid();
        zoneMap[zone.id] = next;
        return Object.assign({}, zone, { id: next, fold: false });
      });
      fresh.items = (fresh.items || []).map((item) => makeItem(Object.assign({}, item, { id: undefined, done: false, due: '', dueTime: '', zone: zoneMap[item.zone] || '', subs: (item.subs || []).map((sub) => ({ text: sub.text, done: false })) })));
      fresh.nodes = (fresh.nodes || []).map(cloneNode);
      check.lists.unshift(fresh);
      check.active = fresh.id;
      return { ok: true, id: fresh.id };
    }
    if (a.action === 'add-zone') {
      if (list.zones.length >= 24) return { ok: false, error: 'That is enough zones.' };
      const color = isZoneColor(a.color) ? a.color : list.lastZoneColor && isZoneColor(list.lastZoneColor) ? list.lastZoneColor : 'none';
      const zone = {
        id: uid(),
        title: String(a.title || `Zone ${list.zones.length + 1}`).slice(0, 60),
        color,
        note: '',
        fold: false,
      };
      list.zones.push(zone);
      list.lastZoneColor = color;
      return { ok: true, id: zone.id };
    }
    if (a.action === 'patch-zone') {
      const zone = list.zones.find((entry) => entry.id === a.zoneId);
      if (!zone) return { ok: false, error: 'That zone is gone.' };
      const fields = a.fields && typeof a.fields === 'object' ? a.fields : {};
      if ('title' in fields) zone.title = String(fields.title || 'Zone').slice(0, 60);
      if ('note' in fields) zone.note = String(fields.note || '').slice(0, 400);
      if ('color' in fields) {
        zone.color = isZoneColor(fields.color) ? fields.color : 'none';
        list.lastZoneColor = zone.color;
      }
      if ('fold' in fields) zone.fold = Boolean(fields.fold);
      return { ok: true };
    }
    if (a.action === 'del-zone') {
      if (!list.zones.some((entry) => entry.id === a.zoneId)) return { ok: false };
      list.zones = list.zones.filter((entry) => entry.id !== a.zoneId);
      list.items.forEach((item) => {
        if (item.zone === a.zoneId) item.zone = '';
      });
      return { ok: true };
    }
    if (a.action === 'move-item') {
      const item = list.items.find((entry) => entry.id === a.id);
      if (!item) return { ok: false };
      const zone = list.zones.some((entry) => entry.id === a.zone) ? a.zone : '';
      if (zone === item.zone) return { ok: true };
      item.zone = zone;
      return { ok: true };
    }
    if (a.action === 'move-zone') {
      const from = list.zones.findIndex((entry) => entry.id === a.zoneId);
      if (from < 0) return { ok: false, error: 'That zone is gone.' };
      const moved = list.zones.splice(from, 1)[0];
      const before = a.beforeId ? list.zones.findIndex((entry) => entry.id === a.beforeId) : -1;
      if (before >= 0) list.zones.splice(before, 0, moved);
      else list.zones.push(moved);
      return { ok: true };
    }
    if (a.action === 'toggle-item') {
      const item = list.items.find((entry) => entry.id === a.id);
      if (!item) return { ok: false };
      item.done = !item.done;
      let cleared = false;
      if (a.autoClear && list.kind === 'simple' && list.items.length && list.items.every((entry) => entry.done)) {
        list.items.forEach((entry) => {
          entry.done = false;
        });
        cleared = true;
      }
      return { ok: true, done: item.done, cleared };
    }
    if (a.action === 'del-item') {
      list.items = list.items.filter((item) => item.id !== a.id);
      return { ok: true };
    }
    if (a.action === 'add-node') {
      const name = String(a.name || '').trim().slice(0, 60);
      if (!name) return { ok: false, error: 'Type an item name first.' };
      const node = normalizeNode({ name, qty: clamp(num(a.qty, 1), 0, 1e9) });
      if (a.parentId) {
        const parent = findNode(list.nodes, a.parentId);
        if (!parent) return { ok: false };
        if ((parent.kids || []).length >= 60) return { ok: false, error: 'That branch is full.' };
        if (nodeDepth(list.nodes, a.parentId) >= 8) return { ok: false, error: 'That branch is too deep.' };
        parent.kids = parent.kids || [];
        parent.kids.push(node);
        parent.open = true;
      } else {
        if (list.nodes.length >= 40) return { ok: false, error: 'That tree is full.' };
        list.nodes.push(node);
      }
      return { ok: true, id: node.id };
    }
    if (a.action === 'toggle-node') {
      const node = findNode(list.nodes, a.id);
      if (!node) return { ok: false };
      node.open = !node.open;
      return { ok: true };
    }
    if (a.action === 'done-node') {
      const node = findNode(list.nodes, a.id);
      if (!node) return { ok: false };
      node.done = !node.done;
      return { ok: true };
    }
    if (a.action === 'del-node') {
      if (!removeNode(list.nodes, a.id)) return { ok: false };
      return { ok: true };
    }
    if (a.action === 'toggle-raw') {
      const name = String(a.name || '');
      if (!name || !rawMaterials(list.nodes || []).some((row) => row.name === name)) return { ok: false };
      setRawDone(list, name, !rawDoneOn(list, name));
      return { ok: true };
    }
    if (a.action === 'save-copy') {
      if (check.saved.length >= 20) return { ok: false, error: 'That is enough saved copies.' };
      const copy = { id: uid(), name: savedCopyName(list.title || 'Saved copy', check.saved, true), list: JSON.parse(JSON.stringify(list)) };
      check.saved.unshift(copy);
      return { ok: true, id: copy.id, name: copy.name };
    }
    if (a.action === 'save-clean') {
      if (check.saved.length >= 20) return { ok: false, error: 'That is enough saved lists.' };
      const copy = { id: uid(), name: savedCopyName(list.title || 'Saved list', check.saved, false), list: JSON.parse(JSON.stringify(list)) };
      check.saved.unshift(copy);
      check.cleanOpen = copy.id;
      return { ok: true, id: copy.id, name: copy.name };
    }
    if (a.action === 'load-copy') {
      if (check.lists.length >= 40) return { ok: false, error: 'That is enough lists.' };
      const copy = check.saved.find((item) => item.id === a.id);
      if (!copy) return { ok: false };
      const restored = JSON.parse(JSON.stringify(copy.list));
      restored.id = uid();
      check.lists.unshift(restored);
      check.active = restored.id;
      return { ok: true };
    }
    if (a.action === 'del-copy') {
      check.saved = check.saved.filter((item) => item.id !== a.id);
      return { ok: true };
    }
    return { ok: false, error: 'Unknown action.' };
  }

  function checkProgress(items) {
    const list = Array.isArray(items) ? items : [];
    const done = list.filter((item) => item && item.done).length;
    return { done, total: list.length, pct: list.length ? Math.round((done / list.length) * 100) : 0 };
  }

  function filterCheckLists(check, query) {
    const q = String(query || '').trim().toLowerCase();
    const lists = ((check && check.lists) || []).filter((list) => list && !list.archived);
    if (!q) return lists.slice();
    return lists.filter((list) => String(list.title || '').toLowerCase().includes(q));
  }

  function checklistMarkdown(list) {
    if (!list) return '';
    const lines = [`# ${String(list.title || 'Checklist').trim() || 'Checklist'}`];
    if (list.header) lines.push(`_${String(list.header).slice(0, 80)}_`);
    if (list.note) lines.push('', String(list.note).slice(0, 500));
    if (list.kind === 'tree') {
      const walk = (nodes, depth) => {
        (nodes || []).forEach((node) => {
          lines.push(`${'  '.repeat(depth)}- [${node.done ? 'x' : ' '}] ${node.name} × ${node.qty}`);
          walk(node.kids, depth + 1);
        });
      };
      walk(list.nodes, 0);
      const raw = rawMaterials(list.nodes || []);
      if (raw.length) {
        lines.push('', '## Raw materials');
        raw.forEach((row) => lines.push(`- ${rawDoneOn(list, row.name) ? '[x]' : '[ ]'} ${row.name}: ${row.total}`));
      }
    } else {
      (list.items || []).forEach((item) => {
        const zone = (list.zones || []).find((entry) => entry.id === item.zone);
        const due = item.due ? ` (due ${item.due}${item.dueTime ? ` ${item.dueTime}` : ''})` : '';
        const high = item.priority ? '[High] ' : '';
        lines.push(`- [${item.done ? 'x' : ' '}] ${high}${item.text}${zone ? ` — ${zone.title}` : ''}${due}`);
        if (item.note) lines.push(`  - Note: ${item.note}`);
        (item.subs || []).forEach((sub) => lines.push(`  - [${sub.done ? 'x' : ' '}] ${sub.text}`));
      });
    }
    return lines.join('\n');
  }

  Object.assign(C, {
    ZONE_COLORS,
    ZONE_LABELS,
    ZONE_HEX,
    isHexColor,
    isZoneColor,
    zoneCss,
    zoneClass,
    validDue,
    validTime,
    dueLabel,
    checkProgress,
    filterCheckLists,
    checklistMarkdown,
    blankListNode,
    rawDoneOn,
    setRawDone,
    blankCheck,
    savedCopyName,
    normalizeNode,
    normalizeSubs,
    makeItem,
    normalizeCheck,
    activeList,
    findNode,
    removeNode,
    nodeDepth,
    rawMaterials,
    findList,
    checkAction,
    CHECK_TEMPLATES,
    ITEM_SORTS,
    quickDueDate,
    isOverdueItem,
    overdueCount,
    parseTags,
    listTags,
    filterCheckListsByTag,
    sortChecklistItems,
    filterListItems,
    dueTodayItems,
    reminderDueForItem,
    checklistCsv,
    markdownChecklistItems,
    uniqueListTitle,
    rawCosts,
    filterTreeNodes,
    locateNode,
    sumTickedNumbers,
    savedListsOrder,
    listCompareRows,
    compareLists,
  });
  Object.assign(window.Tools, {
    rawMaterials, blankCheck, normalizeCheck, checkAction, activeList, CHECK_TEMPLATES,
    checkProgress, filterCheckLists, checklistMarkdown, dueLabel, savedCopyName,
    quickDueDate, validTime, isOverdueItem, overdueCount, parseTags, listTags, filterCheckListsByTag,
    sortChecklistItems, filterListItems, dueTodayItems, reminderDueForItem, checklistCsv,
    markdownChecklistItems, rawCosts, filterTreeNodes, sumTickedNumbers, savedListsOrder, compareLists,
  });
})();
