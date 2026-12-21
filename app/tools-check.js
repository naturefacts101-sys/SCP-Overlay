'use strict';

/* Checklist state: lists, zones, crafting trees and saved copies. */

(function () {
  const C = window.ToolsCore;
  const { uid, safeId, clamp, num } = C;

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

  function dueLabel(due, done, now) {
    if (done || !validDue(due)) return '';
    const today = now ? new Date(now) : new Date();
    if (Number.isNaN(today.getTime())) return '';
    const start = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
    const target = Date.parse(`${due}T00:00:00Z`);
    const days = Math.round((target - start) / 86400000);
    if (days < 0) return 'Overdue';
    if (days === 0) return 'Today';
    if (days === 1) return 'Tomorrow';
    return `in ${days} days`;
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
    return { active: list.id, lists: [list], saved: [], cleanOpen: null, cleanDone: {} };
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
                  .map((item) => ({
                    id: safeId(item.id),
                    text: item.text.slice(0, 120),
                    done: Boolean(item.done),
                    zone: zoneIds.includes(item.zone) ? item.zone : '',
                    due: validDue(item.due),
                  }))
              : [],
            zones,
            order: list.order === 'items-first' ? 'items-first' : 'zones-first',
            lastZoneColor: isZoneColor(list.lastZoneColor) ? list.lastZoneColor : 'none',
            nodes,
            rawDone,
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
          list: normalizeCheck({ lists: [snapshot.list] }).lists[0],
        }));
    }
    check.active = check.lists.some((list) => list.id === raw.active) ? raw.active : check.lists[0] ? check.lists[0].id : null;
    check.cleanOpen = check.saved.some((snapshot) => snapshot.id === raw.cleanOpen) ? raw.cleanOpen : null;
    check.cleanDone = {};
    if (raw.cleanDone && typeof raw.cleanDone === 'object') {
      check.saved.forEach((snapshot) => {
        const map = raw.cleanDone[snapshot.id];
        if (!map || typeof map !== 'object') return;
        const ids = new Set((snapshot.list.items || []).map((item) => item.id));
        const clean = {};
        Object.keys(map).slice(0, 200).forEach((id) => {
          if (ids.has(id) && typeof map[id] === 'boolean') clean[id] = map[id];
        });
        if (Object.keys(clean).length) check.cleanDone[snapshot.id] = clean;
      });
    }
    return check;
  }

  function activeList(check) {
    if (!check || !Array.isArray(check.lists)) return null;
    return check.lists.find((list) => list.id === check.active) || check.lists[0] || null;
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
    if (!check.cleanDone || typeof check.cleanDone !== 'object') check.cleanDone = {};
    if (a.action === 'new-simple' || a.action === 'new-tree') {
      if (check.lists.length >= 40) return { ok: false, error: 'That is enough lists.' };
      const list = blankListNode(a.action === 'new-tree' ? 'tree' : 'simple');
      check.lists.unshift(list);
      check.active = list.id;
      return { ok: true, id: list.id };
    }
    if (a.action === 'select') {
      if (!findList(check, a.id)) return { ok: false };
      check.active = a.id;
      return { ok: true };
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
      const item = (snapshot.list.items || []).find((entry) => entry.id === a.itemId);
      if (!item) return { ok: false };
      const map = check.cleanDone[snapshot.id] || (check.cleanDone[snapshot.id] = {});
      const now = typeof map[item.id] === 'boolean' ? map[item.id] : Boolean(item.done);
      map[item.id] = !now;
      return { ok: true, done: !now };
    }
    if (a.action === 'clean-reset') {
      const snapshot = check.saved.find((item) => item.id === a.savedId);
      if (!snapshot) return { ok: false };
      /* Write an explicit false for every item, so items saved as done clear too. */
      const map = {};
      ((snapshot.list && snapshot.list.items) || []).forEach((item) => {
        map[item.id] = false;
      });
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
      check.lists = check.lists.filter((item) => item.id !== list.id);
      check.active = check.lists[0] ? check.lists[0].id : null;
      return { ok: true };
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
      (tpl.items || []).forEach((text) => made.items.push({ id: uid(), text, done: false, zone: '' }));
      (tpl.zones || []).forEach((zone, index) => {
        (zone.items || []).forEach((text) => made.items.push({ id: uid(), text, done: false, zone: tplZones[index].id }));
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
    if (a.action === 'patch') {
      const fields = a.fields && typeof a.fields === 'object' ? a.fields : {};
      if ('title' in fields) list.title = String(fields.title || '').slice(0, 60);
      if ('header' in fields) list.header = String(fields.header || '').slice(0, 80);
      if ('note' in fields) list.note = String(fields.note || '').slice(0, 500);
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
      list.items.push({ id: uid(), text, done: false, zone, due: validDue(a.due) });
      return { ok: true };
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
        list.items.push({ id: uid(), text, done: false, zone, due: '' });
        added += 1;
      });
      if (!added) return { ok: false, error: skipped ? 'Those items are already on the list.' : 'Paste one item per line.' };
      return { ok: true, added, skipped };
    }
    if (a.action === 'set-due') {
      const item = list.items.find((entry) => entry.id === a.id);
      if (!item) return { ok: false };
      item.due = validDue(a.due);
      return { ok: true, due: item.due };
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
      const copy = {
        id: uid(),
        text: `${source.text} (copy)`.slice(0, 120),
        done: false,
        zone: source.zone || '',
        due: source.due || '',
      };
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
      fresh.items = (fresh.items || []).map((item) => Object.assign({}, item, { id: uid(), done: false, due: '', zone: zoneMap[item.zone] || '' }));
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
    const lists = (check && check.lists) || [];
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
        const due = item.due ? ` (due ${item.due})` : '';
        lines.push(`- [${item.done ? 'x' : ' '}] ${item.text}${zone ? ` — ${zone.title}` : ''}${due}`);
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
    normalizeCheck,
    activeList,
    findNode,
    removeNode,
    nodeDepth,
    rawMaterials,
    findList,
    checkAction,
    CHECK_TEMPLATES,
  });
  Object.assign(window.Tools, {
    rawMaterials, blankCheck, normalizeCheck, checkAction, activeList, CHECK_TEMPLATES,
    checkProgress, filterCheckLists, checklistMarkdown, dueLabel, savedCopyName,
  });
})();
