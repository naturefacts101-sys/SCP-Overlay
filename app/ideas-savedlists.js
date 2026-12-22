'use strict';

/* 2.23 Good/Great Saved lists add-on (22 ideas, overlap under 25%).
   Loaded after app.js; renders extra saved-list tools by wrapping the global
   renderSavedCheck / renderChecklist functions and handling its own clicks.
   Side data lives in localStorage under overlay_ideas_v1_savedlists_*.
   ELECTRON NEEDS: none. */

(function () {
  const OI = window.OverlayIdeasKit;
  if (!OI) return;

  const META_KEY = 'savedlists_meta';
  const RECENT_KEY = 'savedlists_recent';
  const TPL_KEY = 'savedlists_templates';
  const MAX_GROUP = 40;
  const MAX_RECENT = 8;
  const MAX_TEMPLATES = 10;
  const MAX_SAVED = 20;
  const MAX_LISTS = 40;

  const SL = {};
  const ui = {
    meta: {},
    groupFilter: '',
    lastTickUndo: null,
    pendingFocus: null,
    jumpCursor: {},
  };

  /* ---------- tiny pure helpers ---------- */

  function clone(value) {
    return value == null ? value : JSON.parse(JSON.stringify(value));
  }
  function isObj(value) {
    return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
  }
  function normText(value) {
    return String(value == null ? '' : value).replace(/\s+/g, ' ').trim().toLowerCase();
  }
  function pad2(n) {
    return String(n).padStart(2, '0');
  }
  function defaultUid(prefix) {
    return `${prefix || 'oi'}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  }
  function dayNumber(value) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || '').trim());
    if (!m) return null;
    const year = Number(m[1]);
    const month = Number(m[2]);
    const day = Number(m[3]);
    if (year < 1900 || year > 2200) return null;
    const date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
    return Math.round(date.getTime() / 86400000);
  }
  function isValidDay(value) {
    return dayNumber(value) !== null;
  }
  function dayKeyOf(now) {
    const date = now === undefined ? new Date() : now instanceof Date ? now : new Date(now);
    if (Number.isNaN(date.getTime())) return '';
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
  }
  function targetDaysLeft(dateStr, now) {
    if (!isValidDay(dateStr)) return null;
    const today = dayNumber(dayKeyOf(now === undefined ? Date.now() : now));
    const target = dayNumber(dateStr);
    if (today === null || target === null) return null;
    return target - today;
  }
  function targetLabel(dateStr, now) {
    if (!isValidDay(dateStr)) return '';
    const days = targetDaysLeft(dateStr, now);
    if (days === 0) return 'Due today';
    if (days < 0) return `${-days} ${-days === 1 ? 'day' : 'days'} overdue`;
    return `${days} ${days === 1 ? 'day' : 'days'} left`;
  }
  function targetKind(dateStr, now) {
    if (!isValidDay(dateStr)) return 'muted';
    const days = targetDaysLeft(dateStr, now);
    if (days < 0) return 'danger';
    if (days === 0) return 'warn';
    return 'ok';
  }

  /* ---------- saved-list side meta: saved date, source, pin, group, lock, target ---------- */

  function readMeta() {
    const raw = OI.read(META_KEY, {});
    return isObj(raw) ? raw : {};
  }
  function writeMeta(meta) {
    return OI.write(META_KEY, isObj(meta) ? meta : {});
  }
  function metaFor(meta, id) {
    return isObj(meta) && isObj(meta[id]) ? meta[id] : {};
  }
  function isLocked(meta, id) {
    return Boolean(metaFor(meta, id).lock);
  }

  /* Fill missing savedAt/source for snapshots and prune records of deleted lists. */
  function fillMeta(saved, meta, nowIso) {
    const out = isObj(meta) ? clone(meta) : {};
    const ids = new Set();
    (Array.isArray(saved) ? saved : []).forEach((snap) => {
      if (!snap || typeof snap.id !== 'string' || !snap.id) return;
      ids.add(snap.id);
      if (!isObj(out[snap.id])) out[snap.id] = {};
      const entry = out[snap.id];
      if (!entry.savedAt) entry.savedAt = nowIso || new Date().toISOString();
      if (!entry.source) {
        entry.source = String((snap.list && (snap.list.title || snap.list.header)) || snap.name || 'Checklist').slice(0, 80);
      }
    });
    Object.keys(out).forEach((id) => {
      if (!ids.has(id)) delete out[id];
    });
    return out;
  }

  function formatSavedMeta(meta, name) {
    const entry = isObj(meta) ? meta : {};
    const when = entry.savedAt ? new Date(entry.savedAt) : null;
    const stamp = when && !Number.isNaN(when.getTime())
      ? `${when.getFullYear()}-${pad2(when.getMonth() + 1)}-${pad2(when.getDate())} ${pad2(when.getHours())}:${pad2(when.getMinutes())}`
      : '';
    const parts = [];
    if (stamp) parts.push(`Saved ${stamp}`);
    if (entry.source) parts.push(`from "${String(entry.source).slice(0, 60)}"`);
    return parts.join(' · ') || (name ? `Saved list "${name}"` : '');
  }

  /* ---------- ordering: pins first, then groups, then ungrouped ---------- */

  function groupNames(saved, meta) {
    const names = [];
    (Array.isArray(saved) ? saved : []).forEach((snap) => {
      const group = String(metaFor(meta, snap && snap.id).group || '').trim();
      if (group && !names.some((name) => name.toLowerCase() === group.toLowerCase())) names.push(group);
    });
    return names.sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
  }

  /* ids = current row order (core starred order). Returns heading/row entries. */
  function savedDisplayPlan(ids, meta, groupFilter) {
    const order = Array.isArray(ids) ? ids.filter((id) => typeof id === 'string' && id) : [];
    const wanted = String(groupFilter || '').trim();
    const info = (id) => metaFor(meta, id);
    const passes = (id) => {
      if (!wanted) return true;
      if (wanted === '__none__') return !info(id).group;
      return String(info(id).group || '') === wanted;
    };
    const pins = order.filter((id) => info(id).pinned && passes(id));
    const rest = order.filter((id) => !info(id).pinned && passes(id));
    const grouped = rest
      .filter((id) => info(id).group)
      .sort((a, b) => {
        const ga = String(info(a).group || '').toLowerCase();
        const gb = String(info(b).group || '').toLowerCase();
        return ga.localeCompare(gb) || order.indexOf(a) - order.indexOf(b);
      });
    const loose = rest.filter((id) => !info(id).group);
    const rows = [];
    let bucket = null;
    const pushHeading = (key, label) => {
      if (bucket === key) return;
      rows.push({ id: null, heading: label, key });
      bucket = key;
    };
    pins.forEach((id) => {
      pushHeading('__pinned__', 'Pinned');
      rows.push({ id, heading: '', key: '__pinned__' });
    });
    grouped.forEach((id) => {
      const group = String(info(id).group || '').trim();
      pushHeading(`g:${group.toLowerCase()}`, group);
      rows.push({ id, heading: '', key: `g:${group.toLowerCase()}` });
    });
    loose.forEach((id) => {
      rows.push({ id, heading: '', key: '' });
    });
    return rows;
  }

  function updateRecentList(prev, id, validIds) {
    const valid = validIds instanceof Set ? validIds : new Set(Array.isArray(validIds) ? validIds : []);
    const list = (Array.isArray(prev) ? prev : []).filter((entry) => typeof entry === 'string' && entry !== id && valid.has(entry));
    if (valid.has(id)) list.unshift(id);
    return list.slice(0, MAX_RECENT);
  }

  /* ---------- ticks, zones, progress ---------- */

  function snapshotOf(check, savedId) {
    return ((check && check.saved) || []).find((snap) => snap && snap.id === savedId) || null;
  }
  function cleanMapFor(check, savedId) {
    return isObj(check) && isObj(check.cleanDone) && isObj(check.cleanDone[savedId]) ? check.cleanDone[savedId] : null;
  }
  function itemTicked(map, item) {
    return map && typeof map[item.id] === 'boolean' ? map[item.id] : Boolean(item.done);
  }
  function nodeTicked(map, node) {
    return map && typeof map[node.id] === 'boolean' ? map[node.id] : Boolean(node.done);
  }
  function rawTicked(map, list, name) {
    const key = `raw:${name}`;
    if (map && typeof map[key] === 'boolean') return map[key];
    const done = list && list.rawDone;
    return Boolean(done && Object.prototype.hasOwnProperty.call(done, name) && done[name] === true);
  }
  function rawMaterialsOf(nodes) {
    const out = new Map();
    const num = (value, fallback) => {
      const n = Number(value);
      return Number.isFinite(n) ? n : fallback;
    };
    const walk = (node, need) => {
      if (!node) return;
      const kids = Array.isArray(node.kids) ? node.kids : [];
      const per = Math.max(1e-9, num(node.qty, 1));
      if (kids.length) {
        const factor = need / per;
        kids.forEach((kid) => walk(kid, num(kid.qty, 0) * factor));
      } else if (node.name) {
        out.set(node.name, (out.get(node.name) || 0) + need);
      }
    };
    (Array.isArray(nodes) ? nodes : []).forEach((node) => walk(node, num(node.qty, 0)));
    return Array.from(out, ([name, total]) => ({ name, total }));
  }
  function treeNodes(list) {
    const out = [];
    const walk = (nodes) => (nodes || []).forEach((node) => {
      out.push(node);
      walk(node.kids);
    });
    walk(list && list.nodes ? list.nodes : []);
    return out;
  }
  function savedTotal(snapshot) {
    const list = (snapshot && snapshot.list) || {};
    if (list.kind === 'tree') return treeNodes(list).length + rawMaterialsOf(list.nodes || []).length;
    return Array.isArray(list.items) ? list.items.length : 0;
  }
  function savedDoneCount(check, snapshot) {
    if (!snapshot || !snapshot.list) return 0;
    const map = cleanMapFor(check, snapshot.id);
    const list = snapshot.list;
    if (list.kind === 'tree') {
      const nodes = treeNodes(list).filter((node) => nodeTicked(map, node)).length;
      const raw = rawMaterialsOf(list.nodes || []).filter((row) => rawTicked(map, list, row.name)).length;
      return nodes + raw;
    }
    return (list.items || []).filter((item) => itemTicked(map, item)).length;
  }
  function tickedCount(check, snapshot) {
    return savedDoneCount(check, snapshot);
  }
  function shouldConfirmReset(check, snapshot) {
    return tickedCount(check, snapshot) > 0;
  }
  function zoneItems(list, zoneId) {
    return ((list && list.items) || []).filter((item) => item && String(item.zone || '') === String(zoneId || ''));
  }
  function zoneAllTicked(check, snapshot, zoneId) {
    if (!snapshot || !snapshot.list) return false;
    const items = zoneItems(snapshot.list, zoneId);
    if (!items.length) return false;
    const map = cleanMapFor(check, snapshot.id);
    return items.every((item) => itemTicked(map, item));
  }
  function zoneAnyTicked(check, snapshot, zoneId) {
    if (!snapshot || !snapshot.list) return false;
    const items = zoneItems(snapshot.list, zoneId);
    const map = cleanMapFor(check, snapshot.id);
    return items.some((item) => itemTicked(map, item));
  }
  function setZoneTicks(check, savedId, zoneId, done) {
    const snap = snapshotOf(check, savedId);
    if (!snap || !snap.list) return 0;
    if (!isObj(check.cleanDone)) check.cleanDone = {};
    const map = isObj(check.cleanDone[savedId]) ? check.cleanDone[savedId] : (check.cleanDone[savedId] = {});
    const items = zoneItems(snap.list, zoneId);
    items.forEach((item) => {
      map[item.id] = Boolean(done);
    });
    return items.length;
  }
  function toggleCleanHide(check) {
    if (!isObj(check)) return false;
    check.cleanHide = !check.cleanHide;
    check.clean = { hideTicked: check.cleanHide };
    return check.cleanHide;
  }

  /* ---------- undo last clean-view tick ---------- */

  function captureTickUndo(check, savedId) {
    const existed = Boolean(check && isObj(check.cleanDone) && Object.prototype.hasOwnProperty.call(check.cleanDone, savedId));
    return {
      savedId,
      existed,
      map: existed ? clone(check.cleanDone[savedId] || {}) : null,
    };
  }
  function applyTickUndo(check, undo) {
    if (!check || !undo || !undo.savedId) return false;
    if (!isObj(check.cleanDone)) check.cleanDone = {};
    if (undo.existed) check.cleanDone[undo.savedId] = clone(undo.map || {});
    else delete check.cleanDone[undo.savedId];
    return true;
  }

  /* ---------- jump to the next unchecked item + keyboard navigation ---------- */

  function nextUncheckedKey(entries, afterKey) {
    const list = Array.isArray(entries) ? entries : [];
    const unchecked = list.filter((entry) => entry && !entry.done);
    if (!unchecked.length) return null;
    const start = afterKey == null ? -1 : list.findIndex((entry) => entry && entry.key === afterKey);
    if (start >= 0) {
      for (let i = start + 1; i < list.length; i += 1) if (!list[i].done) return list[i].key;
      for (let i = 0; i <= start; i += 1) if (!list[i].done) return list[i].key;
    }
    return unchecked[0].key;
  }

  function navTickIndex(index, len, key) {
    if (!Number.isFinite(len) || len <= 0) return -1;
    const i = Number.isFinite(index) ? index : -1;
    if (i < 0) {
      if (key === 'ArrowDown' || key === 'Home') return 0;
      if (key === 'ArrowUp' || key === 'End') return len - 1;
      return -1;
    }
    if (key === 'ArrowDown' || key === 'ArrowRight') return (i + 1) % len;
    if (key === 'ArrowUp' || key === 'ArrowLeft') return (i - 1 + len) % len;
    if (key === 'Home') return 0;
    if (key === 'End') return len - 1;
    return i;
  }

  /* ---------- copy names, CSV, export, merge, next list ---------- */

  function uncheckedNamesForList(list, map) {
    if (!list) return [];
    if (list.kind === 'tree') {
      const raw = rawMaterialsOf(list.nodes || []);
      if (raw.length) return raw.filter((row) => !rawTicked(map, list, row.name)).map((row) => row.name);
      const out = [];
      const walk = (nodes) => (nodes || []).forEach((node) => {
        if (!nodeTicked(map, node)) out.push(String(node.name || ''));
        walk(node.kids);
      });
      walk(list.nodes || []);
      return out.filter(Boolean);
    }
    return (list.items || []).filter((item) => !itemTicked(map, item)).map((item) => String(item.text || '')).filter(Boolean);
  }

  function csvCell(value) {
    const text = String(value == null ? '' : value);
    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  }

  function ticksCsv(check, ids) {
    const lines = ['saved,kind,zone,item,done'];
    const saved = Array.isArray(check && check.saved) ? check.saved : [];
    const wanted = Array.isArray(ids) && ids.length ? new Set(ids) : null;
    saved.forEach((snap) => {
      if (!snap || !snap.list || (wanted && !wanted.has(snap.id))) return;
      const name = snap.name || snap.list.title || 'Saved list';
      const map = cleanMapFor(check, snap.id);
      const list = snap.list;
      if (list.kind === 'tree') {
        const walk = (nodes) => (nodes || []).forEach((node) => {
          lines.push([csvCell(name), 'tree', '', csvCell(`${node.name} x${node.qty}`), nodeTicked(map, node) ? 'yes' : 'no'].join(','));
          walk(node.kids);
        });
        walk(list.nodes || []);
        rawMaterialsOf(list.nodes || []).forEach((row) => {
          lines.push([csvCell(name), 'raw', '', csvCell(row.name), rawTicked(map, list, row.name) ? 'yes' : 'no'].join(','));
        });
      } else {
        const zones = list.zones || [];
        (list.items || []).forEach((item) => {
          const zone = zones.find((entry) => entry.id === item.zone);
          lines.push([csvCell(name), 'simple', csvCell(zone ? zone.title : ''), csvCell(item.text), itemTicked(map, item) ? 'yes' : 'no'].join(','));
        });
      }
    });
    return lines.join('\n');
  }

  function exportPayload(saved, meta, nowIso) {
    return {
      format: 'overlay-saved-lists',
      version: 1,
      exportedAt: nowIso || new Date().toISOString(),
      saved: (Array.isArray(saved) ? saved : []).filter((snap) => snap && snap.id).map((snap) => ({
        id: snap.id,
        name: snap.name || '',
        star: Boolean(snap.star),
        list: clone(snap.list || {}),
      })),
      meta: isObj(meta) ? clone(meta) : {},
    };
  }

  function uniqueSavedName(base, saved) {
    const root = String(base || 'Saved list').replace(/\s+/g, ' ').trim().slice(0, 52) || 'Saved list';
    const taken = new Set((Array.isArray(saved) ? saved : []).map((snap) => String((snap && snap.name) || '').toLowerCase()));
    if (!taken.has(root.toLowerCase())) return root;
    let n = 2;
    let name = `${root} ${n}`.slice(0, 60);
    while (taken.has(name.toLowerCase())) {
      n += 1;
      name = `${root} ${n}`.slice(0, 60);
    }
    return name;
  }

  function cloneNodeWithNewIds(node, mk) {
    const copy = clone(node);
    copy.id = mk();
    copy.kids = (copy.kids || []).map((kid) => cloneNodeWithNewIds(kid, mk));
    return copy;
  }

  function mergeLists(a, b, uidFn) {
    const mk = typeof uidFn === 'function' ? uidFn : () => defaultUid('oi');
    if (!isObj(a) || !isObj(b)) return { ok: false, error: 'Pick two saved lists to merge.' };
    const aTree = a.kind === 'tree';
    const bTree = b.kind === 'tree';
    if (aTree !== bTree) return { ok: false, error: 'Pick two lists of the same kind.' };
    const out = clone(a);
    out.id = mk();
    out.title = `${String(a.title || 'List').trim()} + ${String(b.title || 'List').trim()}`.slice(0, 60);
    out.archived = false;
    if (!aTree) {
      const seen = new Set();
      const items = [];
      (Array.isArray(a.items) ? a.items : []).forEach((item) => {
        const key = normText(item && item.text);
        if (!key || seen.has(key)) return;
        seen.add(key);
        items.push(clone(item));
      });
      const zones = Array.isArray(out.zones) ? out.zones.slice() : [];
      const zoneIds = new Set(zones.map((zone) => zone.id));
      const remap = {};
      (Array.isArray(b.zones) ? b.zones : []).forEach((zone) => {
        if (!zone || !zone.id) return;
        remap[zone.id] = zone.id;
        if (!zoneIds.has(zone.id)) {
          zones.push(clone(zone));
          zoneIds.add(zone.id);
        }
      });
      (Array.isArray(b.items) ? b.items : []).forEach((item) => {
        const key = normText(item && item.text);
        if (!key || seen.has(key)) return;
        seen.add(key);
        const copy = clone(item);
        copy.id = mk();
        if (copy.zone) copy.zone = remap[copy.zone] || '';
        items.push(copy);
      });
      out.items = items;
      out.zones = zones;
    } else {
      const mergeNodes = (baseKids, newKids) => {
        const list = Array.isArray(baseKids) ? baseKids.slice() : [];
        const index = new Map();
        list.forEach((node) => {
          const key = normText(node && node.name);
          if (key && !index.has(key)) index.set(key, node);
        });
        (Array.isArray(newKids) ? newKids : []).forEach((node) => {
          const key = normText(node && node.name);
          const existing = key ? index.get(key) : null;
          if (existing) {
            if (Array.isArray(node.kids) && node.kids.length) existing.kids = mergeNodes(existing.kids || [], node.kids);
          } else {
            const copy = cloneNodeWithNewIds(node, mk);
            list.push(copy);
            if (key) index.set(key, copy);
          }
        });
        return list;
      };
      out.nodes = mergeNodes(a.nodes || [], b.nodes || []);
      out.rawPrices = Object.assign({}, a.rawPrices || {}, b.rawPrices || {});
      out.rawDone = Object.assign({}, a.rawDone || {}, b.rawDone || {});
    }
    out.tags = Array.from(new Set([...(Array.isArray(a.tags) ? a.tags : []), ...(Array.isArray(b.tags) ? b.tags : [])]));
    return { ok: true, list: out };
  }

  function nextSavedId(orderedIds, currentId) {
    const ids = Array.isArray(orderedIds) ? orderedIds.filter(Boolean) : [];
    if (ids.length < 2 || !ids.includes(currentId)) return null;
    return ids[(ids.indexOf(currentId) + 1) % ids.length];
  }

  /* ---------- rename fallback, delete + undo, palette, custom templates ---------- */

  function renameSavedSnapshot(check, id, rawName) {
    const snap = snapshotOf(check, id);
    if (!snap) return { ok: false, error: 'That saved list is gone.' };
    const name = String(rawName == null ? '' : rawName).replace(/\s+/g, ' ').trim().slice(0, 60);
    if (!name) return { ok: false, error: 'Type a name first.' };
    snap.name = name;
    if (snap.list) snap.list.title = name;
    return { ok: true, name };
  }

  function removeSavedSnapshot(check, id) {
    if (!check || !Array.isArray(check.saved)) return null;
    const index = check.saved.findIndex((snap) => snap && snap.id === id);
    if (index < 0) return null;
    const snapshot = check.saved[index];
    const mapExisted = isObj(check.cleanDone) && Object.prototype.hasOwnProperty.call(check.cleanDone, id);
    const undo = {
      index,
      snapshot,
      wasOpen: check.cleanOpen === id,
      mapExisted,
      map: mapExisted ? clone(check.cleanDone[id]) : null,
    };
    check.saved.splice(index, 1);
    if (isObj(check.cleanDone)) delete check.cleanDone[id];
    if (check.cleanOpen === id) check.cleanOpen = null;
    return undo;
  }

  function restoreSavedSnapshot(check, undo) {
    if (!check || !undo || !undo.snapshot) return false;
    if (!Array.isArray(check.saved)) check.saved = [];
    if (check.saved.some((snap) => snap && snap.id === undo.snapshot.id)) return false;
    check.saved.splice(Math.min(undo.index, check.saved.length), 0, undo.snapshot);
    if (!isObj(check.cleanDone)) check.cleanDone = {};
    if (undo.mapExisted) check.cleanDone[undo.snapshot.id] = clone(undo.map || {});
    if (undo.wasOpen) check.cleanOpen = undo.snapshot.id;
    return true;
  }

  function savedPaletteItems(saved) {
    return (Array.isArray(saved) ? saved : []).filter((snap) => snap && snap.id).map((snap) => {
      const name = snap.name || (snap.list && snap.list.title) || 'Saved list';
      const total = savedTotal(snap);
      return {
        id: `saved:${snap.id}`,
        savedId: snap.id,
        group: 'Saved list',
        label: `Open saved list: ${name}`,
        hint: `${total} ${total === 1 ? 'item' : 'items'}`,
      };
    });
  }

  function readTemplates() {
    const raw = OI.read(TPL_KEY, []);
    if (!Array.isArray(raw)) return [];
    return raw.filter((tpl) => isObj(tpl) && typeof tpl.id === 'string' && tpl.id && isObj(tpl.list)).slice(0, MAX_TEMPLATES);
  }
  function writeTemplates(list) {
    return OI.write(TPL_KEY, (Array.isArray(list) ? list : []).slice(0, MAX_TEMPLATES));
  }
  function upsertTemplate(templates, name, list, uidFn) {
    const mk = typeof uidFn === 'function' ? uidFn : () => defaultUid('oi');
    const cleanName = String(name || (list && list.title) || 'Template').replace(/\s+/g, ' ').trim().slice(0, 40) || 'Template';
    const out = (Array.isArray(templates) ? templates : []).filter((tpl) => tpl && tpl.id && tpl.list && normText(tpl.name) !== normText(cleanName));
    out.unshift({ id: mk(), name: cleanName, list: clone(list || {}) });
    return out.slice(0, MAX_TEMPLATES);
  }
  function removeTemplate(templates, id) {
    return (Array.isArray(templates) ? templates : []).filter((tpl) => tpl && tpl.id !== id);
  }

  function cloneListForNew(list, title, uidFn) {
    const mk = typeof uidFn === 'function' ? uidFn : () => defaultUid('oi');
    const out = clone(list) || {};
    out.id = mk();
    out.kind = out.kind === 'tree' ? 'tree' : 'simple';
    out.title = String(title || out.title || 'New checklist').slice(0, 60);
    out.archived = false;
    out.header = typeof out.header === 'string' ? out.header : '';
    out.note = typeof out.note === 'string' ? out.note : '';
    const zoneMap = {};
    out.zones = (Array.isArray(out.zones) ? out.zones : []).map((zone) => {
      const copy = clone(zone);
      const oldId = copy.id;
      copy.id = mk();
      zoneMap[oldId] = copy.id;
      return copy;
    });
    out.items = (Array.isArray(out.items) ? out.items : []).map((item) => {
      const copy = clone(item);
      copy.id = mk();
      copy.done = false;
      if (copy.zone && zoneMap[copy.zone]) copy.zone = zoneMap[copy.zone];
      return copy;
    });
    const renode = (node) => {
      const copy = clone(node);
      copy.id = mk();
      copy.done = false;
      copy.kids = (Array.isArray(copy.kids) ? copy.kids : []).map(renode);
      return copy;
    };
    out.nodes = (Array.isArray(out.nodes) ? out.nodes : []).map(renode);
    out.rawDone = {};
    out.rawPrices = Object.assign({}, out.rawPrices || {});
    out.tags = Array.isArray(out.tags) ? out.tags.slice() : [];
    return out;
  }

  function applyCustomTemplate(check, tpl, uidFn) {
    if (!isObj(check) || !isObj(tpl) || !isObj(tpl.list)) return { ok: false, error: 'That template is missing.' };
    if (!Array.isArray(check.lists)) check.lists = [];
    if (check.lists.length >= MAX_LISTS) return { ok: false, error: 'That is enough lists.' };
    const made = cloneListForNew(tpl.list, tpl.name || tpl.list.title || 'Template', uidFn);
    check.lists.unshift(made);
    check.active = made.id;
    return { ok: true, list: made };
  }

  /* ---------- browser state helpers ---------- */

  function checkState() {
    return typeof state !== 'undefined' && state && state.check ? state.check : null;
  }
  function safeSave() {
    if (typeof save === 'function') save();
  }
  function rerender() {
    if (typeof renderSavedCheck === 'function') renderSavedCheck();
    if (typeof renderChecklist === 'function') renderChecklist();
    if (typeof syncModules === 'function') {
      try {
        syncModules(true);
      } catch (err) {
        /* module sync is optional */
      }
    }
  }
  function orderedSnapshots(check) {
    const saved = Array.isArray(check && check.saved) ? check.saved.filter((snap) => snap && snap.id) : [];
    if (window.Tools && typeof window.Tools.savedListsOrder === 'function') {
      try {
        return window.Tools.savedListsOrder(saved) || saved;
      } catch (err) {
        /* fall back to saved order */
      }
    }
    return saved;
  }
  function refreshMeta(check) {
    const raw = readMeta();
    const filled = fillMeta(check && check.saved ? check.saved : [], raw, new Date().toISOString());
    if (JSON.stringify(filled) !== JSON.stringify(raw)) writeMeta(filled);
    ui.meta = filled;
    return filled;
  }
  function setMetaField(id, key, value) {
    if (!id) return null;
    const check = checkState();
    const meta = fillMeta(check && check.saved ? check.saved : [], readMeta(), new Date().toISOString());
    if (!isObj(meta[id])) meta[id] = {};
    if (value === '' || value == null) delete meta[id][key];
    else meta[id][key] = value;
    writeMeta(meta);
    ui.meta = meta;
    return meta;
  }
  function toggleMetaFlag(id, key) {
    const meta = readMeta();
    if (!isObj(meta[id])) meta[id] = {};
    meta[id][key] = !meta[id][key];
    writeMeta(meta);
    ui.meta = meta;
    return Boolean(meta[id][key]);
  }
  function readRecent() {
    const raw = OI.read(RECENT_KEY, []);
    return Array.isArray(raw) ? raw.filter((id) => typeof id === 'string' && id) : [];
  }
  function writeRecent(list) {
    OI.write(RECENT_KEY, (Array.isArray(list) ? list : []).slice(0, MAX_RECENT));
  }
  function recordRecent(check, id) {
    if (!check || !id) return;
    const valid = new Set((check.saved || []).map((snap) => snap && snap.id).filter(Boolean));
    if (!valid.has(id)) return;
    writeRecent(updateRecentList(readRecent(), id, valid));
    const meta = readMeta();
    if (!isObj(meta[id])) meta[id] = {};
    meta[id].openedAt = new Date().toISOString();
    writeMeta(meta);
    ui.meta = meta;
  }
  function pruneRecent(check) {
    const valid = new Set(((check && check.saved) || []).map((snap) => snap && snap.id).filter(Boolean));
    writeRecent(readRecent().filter((id) => valid.has(id)));
  }

  function openSaved(id) {
    const check = checkState();
    if (!check || !id) return;
    const snap = snapshotOf(check, id);
    if (!snap) {
      OI.toast('That saved list is gone.', 'bad');
      return;
    }
    let res = { ok: true };
    if (window.Tools && typeof window.Tools.checkAction === 'function') {
      res = window.Tools.checkAction(check, { action: 'clean-open', id }) || { ok: false };
    }
    if (!res.ok) check.cleanOpen = id;
    recordRecent(check, id);
    safeSave();
    if (typeof setTab === 'function') setTab('savedcheck');
    rerender();
  }

  /* ---------- after Tools.checkAction: record saved dates, recents and cleanup ---------- */

  function afterCheckAction(check, action, result) {
    if (!result || !result.ok || !action || !check) return;
    const act = action.action;
    if (act === 'save-clean' || act === 'save-copy') {
      const meta = fillMeta(check.saved, readMeta(), new Date().toISOString());
      const id = result.id || (check.saved[0] && check.saved[0].id);
      if (id && isObj(meta[id])) {
        const snap = snapshotOf(check, id);
        meta[id].savedAt = new Date().toISOString();
        meta[id].source = String((snap && snap.list && (snap.list.title || snap.list.header)) || (snap && snap.name) || 'Checklist').slice(0, 80);
      }
      writeMeta(meta);
      ui.meta = meta;
    } else if (act === 'clean-open') {
      recordRecent(check, action.id || check.cleanOpen);
    } else if (act === 'del-clean' || act === 'del-copy') {
      const id = action.id || action.savedId;
      const meta = readMeta();
      if (id && meta[id]) {
        delete meta[id];
        writeMeta(meta);
      }
      ui.meta = meta;
      pruneRecent(check);
      if (ui.lastTickUndo && ui.lastTickUndo.savedId === id) ui.lastTickUndo = null;
    } else if (act === 'clean-reset') {
      const id = action.savedId || check.cleanOpen;
      if (ui.lastTickUndo && ui.lastTickUndo.savedId === id) ui.lastTickUndo = null;
    }
  }

  /* ---------- saved list tools UI ---------- */

  function fieldHtml(label, inputHtml) {
    return `<label class="oi-savedlists-field"><span>${OI.esc(label)}</span>${inputHtml}</label>`;
  }

  function metaFieldsHtml(snap, meta) {
    const id = snap.id;
    const name = snap.name || (snap.list && snap.list.title) || 'Saved list';
    const target = isValidDay(meta.targetDate) ? meta.targetDate : '';
    const chip = target
      ? `<span class="oi-badge oi-savedlists-target-chip ${targetKind(target)}" title="Target date ${OI.esc(target)}">${OI.esc(targetLabel(target))}</span>`
      : '';
    return `<span class="oi-savedlists-meta">${OI.esc(formatSavedMeta(meta, name))}</span>
      ${chip}
      ${fieldHtml('Group', `<input class="oi-input oi-savedlists-group" data-oi-group="${OI.esc(id)}" list="oi-savedlists-group-list" type="text" maxlength="${MAX_GROUP}" placeholder="No group" value="${OI.esc(meta.group || '')}" aria-label="Folder or group for ${OI.esc(name)}" title="Folder or group name" />`)}
      ${fieldHtml('Target', `<input class="oi-input oi-savedlists-target" data-oi-target="${OI.esc(id)}" type="date" value="${OI.esc(target)}" aria-label="Target date for ${OI.esc(name)}" title="Target date" />`)}
      <button type="button" class="oi-btn oi-savedlists-lock${meta.lock ? ' on' : ''}" data-oi-lock="${OI.esc(id)}" aria-pressed="${Boolean(meta.lock)}" title="Lock: block Clear all ticks and Delete">${meta.lock ? 'Locked' : 'Lock'}</button>`;
  }

  function topHtml(check, meta) {
    const saved = Array.isArray(check.saved) ? check.saved : [];
    const groups = groupNames(saved, meta);
    if (ui.groupFilter && ui.groupFilter !== '__none__' && !groups.includes(ui.groupFilter)) ui.groupFilter = '';
    const filter = ui.groupFilter;
    const recentIds = readRecent().filter((id) => saved.some((snap) => snap.id === id)).slice(0, MAX_RECENT);
    const recentHtml = recentIds.length
      ? `<div class="oi-savedlists-recent">
          <span class="oi-title">Recently opened</span>
          <div class="oi-row">${recentIds.map((id) => {
            const snap = saved.find((entry) => entry.id === id);
            const name = snap ? (snap.name || (snap.list && snap.list.title) || 'Saved list') : 'Saved list';
            return `<button type="button" class="oi-chip oi-savedlists-recent-open" data-oi-open="${OI.esc(id)}" title="Open ${OI.esc(name)}">${OI.esc(name)}</button>`;
          }).join('')}</div>
        </div>`
      : '';
    const groupOptions = ['<option value="">All groups</option>']
      .concat(groups.map((group) => `<option value="${OI.esc(group)}"${filter === group ? ' selected' : ''}>${OI.esc(group)}</option>`))
      .concat(groups.length ? [`<option value="__none__"${filter === '__none__' ? ' selected' : ''}>Ungrouped</option>`] : [])
      .join('');
    const mergeOptions = saved.map((snap) => `<option value="${OI.esc(snap.id)}">${OI.esc(snap.name || (snap.list && snap.list.title) || 'Saved list')}</option>`).join('');
    const templates = readTemplates();
    const tplHtml = templates.length
      ? `<ul class="oi-savedlists-tpl-list">${templates.map((tpl) => `<li><span>${OI.esc(tpl.name)}</span><button type="button" class="oi-btn danger oi-savedlists-tpl-del" data-oi-tpl-del="${OI.esc(tpl.id)}" aria-label="Delete template ${OI.esc(tpl.name)}">Delete</button></li>`).join('')}</ul>`
      : '<p class="oi-note">No custom templates yet. Open a saved list and press Save as template.</p>';
    const datalist = `<datalist id="oi-savedlists-group-list">${groups.map((group) => `<option value="${OI.esc(group)}"></option>`).join('')}</datalist>`;
    return `<div class="oi-savedlists-top">
      ${recentHtml}
      <div class="oi-savedlists-tools">
        <div class="oi-row">
          <span class="oi-title">Saved lists tools</span>
          ${groups.length ? `<label class="oi-savedlists-field"><span>Show</span><select class="oi-select oi-savedlists-group-filter" aria-label="Filter saved lists by group">${groupOptions}</select></label>` : ''}
          <button type="button" class="oi-btn oi-savedlists-export-json" title="Download every saved list as one JSON file">Export JSON</button>
          <button type="button" class="oi-btn oi-savedlists-copy-csv" title="Copy tick states for every saved list as CSV">Copy ticks CSV</button>
        </div>
        ${saved.length > 1 ? `<details class="oi-savedlists-merge-box">
          <summary>Merge two saved lists</summary>
          <div class="oi-row">
            <select class="oi-select oi-savedlists-merge-a" aria-label="First saved list to merge">${mergeOptions}</select>
            <span class="oi-note">+</span>
            <select class="oi-select oi-savedlists-merge-b" aria-label="Second saved list to merge">${mergeOptions}</select>
            <button type="button" class="oi-btn primary oi-savedlists-merge-btn">Merge into new saved list</button>
          </div>
          <p class="oi-note">Same-kind lists only. Duplicate items are kept once.</p>
        </details>` : ''}
        <details class="oi-savedlists-tpl-box">
          <summary>My templates (${templates.length})</summary>
          ${tplHtml}
          <p class="oi-note">Custom templates also show in the Checklist template picker.</p>
        </details>
      </div>
      ${datalist}
    </div>`;
  }

  function enhanceOverview(host, check) {
    const rows = Array.from(host.querySelectorAll('li.saved-row[data-saved-row]'));
    if (!rows.length) return;
    const metaAll = ui.meta;
    const rowById = new Map();
    rows.forEach((row) => {
      const id = row.getAttribute('data-saved-row');
      if (!id) return;
      rowById.set(id, row);
      const snap = snapshotOf(check, id);
      if (!snap) return;
      const meta = metaFor(metaAll, id);
      if (!row.querySelector('.oi-savedlists-pin')) {
        const pin = OI.el('button', `mini-btn oi-savedlists-pin${meta.pinned ? ' on' : ''}`, meta.pinned ? 'Pinned' : 'Pin');
        pin.type = 'button';
        pin.dataset.oiPin = id;
        pin.setAttribute('aria-pressed', String(Boolean(meta.pinned)));
        pin.title = meta.pinned ? 'Unpin from the top' : 'Pin to the top';
        pin.setAttribute('aria-label', `${meta.pinned ? 'Unpin' : 'Pin'} ${snap.name || 'saved list'}`);
        const openBtn = row.querySelector('[data-act="clean-open"]');
        if (openBtn && openBtn.parentNode === row) row.insertBefore(pin, openBtn);
        else row.appendChild(pin);
      }
      if (!row.querySelector('[data-role="savedName"]') && !row.querySelector('.oi-savedlists-rename')) {
        const rename = OI.el('button', 'chk-mini oi-savedlists-rename', '✎');
        rename.type = 'button';
        rename.dataset.oiRename = id;
        rename.title = 'Rename this saved list';
        rename.setAttribute('aria-label', `Rename ${snap.name || 'saved list'}`);
        row.insertBefore(rename, row.firstChild);
      }
      if (!row.querySelector('.oi-savedlists-row-extra')) {
        const extra = `<div class="oi-savedlists-row-extra">
          ${metaFieldsHtml(snap, meta)}
          <button type="button" class="oi-btn oi-savedlists-template" data-oi-template="${OI.esc(id)}" title="Save this saved list as a custom checklist template">Save as template</button>
        </div>`;
        row.insertAdjacentHTML('beforeend', extra);
      }
    });
    const ul = rows[0].closest('ul.saved-list');
    if (!ul || !ul.parentNode) return;
    const oldTop = ul.parentNode.querySelector('.oi-savedlists-top');
    if (oldTop) oldTop.remove();
    const top = OI.html(topHtml(check, metaAll));
    if (top) ul.parentNode.insertBefore(top, ul);

    const ids = rows.map((row) => row.getAttribute('data-saved-row')).filter(Boolean);
    const plan = savedDisplayPlan(ids, metaAll, ui.groupFilter);
    const shown = new Set();
    plan.forEach((entry) => {
      if (entry.heading) {
        const head = OI.el('li', 'oi-savedlists-group-head', entry.heading);
        head.setAttribute('role', 'presentation');
        ul.appendChild(head);
      } else if (entry.id && rowById.has(entry.id)) {
        const row = rowById.get(entry.id);
        row.hidden = false;
        row.classList.remove('oi-savedlists-filtered');
        ul.appendChild(row);
        shown.add(entry.id);
      }
    });
    ids.forEach((id) => {
      if (shown.has(id)) return;
      const row = rowById.get(id);
      if (!row) return;
      row.hidden = true;
      row.classList.add('oi-savedlists-filtered');
      ul.appendChild(row);
    });
  }

  function cleanToolsHtml(check, snap, meta, undoAvailable) {
    const id = snap.id;
    const name = snap.name || (snap.list && snap.list.title) || 'Saved list';
    const hideToggleExists = Boolean(document.querySelector('#savedCheckBody [data-act="toggle-clean-hide"]'));
    const hideFallback = hideToggleExists
      ? ''
      : `<button type="button" class="oi-btn oi-savedlists-hide" aria-pressed="${Boolean(check.cleanHide)}">${check.cleanHide ? 'Show ticked' : 'Hide ticked'}</button>`;
    const groups = groupNames(check.saved, ui.meta);
    return `<div class="oi-savedlists-clean-tools">
      <div class="oi-row">
        ${metaFieldsHtml(snap, meta)}
        <button type="button" class="oi-btn oi-savedlists-pin${meta.pinned ? ' on' : ''}" data-oi-pin="${OI.esc(id)}" aria-pressed="${Boolean(meta.pinned)}">${meta.pinned ? 'Pinned' : 'Pin to top'}</button>
      </div>
      <div class="oi-row">
        <button type="button" class="oi-btn oi-savedlists-next-unchecked" title="Scroll to and focus the next item that is not ticked">Next unchecked</button>
        <button type="button" class="oi-btn oi-savedlists-undo-tick"${undoAvailable ? '' : ' disabled'} title="Undo the last tick in the clean view">Undo last tick</button>
        <button type="button" class="oi-btn oi-savedlists-copy-unchecked" title="Copy the names of the items that are not ticked">Copy unchecked names</button>
        <button type="button" class="oi-btn oi-savedlists-copy-csv" data-oi-csv="${OI.esc(id)}" title="Copy the tick states of this saved list as CSV">Copy ticks CSV</button>
        <button type="button" class="oi-btn oi-savedlists-template" data-oi-template="${OI.esc(id)}" title="Save this saved list as a custom checklist template">Save as template</button>
        ${hideFallback}
      </div>
      <datalist id="oi-savedlists-group-list">${groups.map((group) => `<option value="${OI.esc(group)}"></option>`).join('')}</datalist>
    </div>`;
  }

  function enhanceClean(host, check) {
    const openId = check.cleanOpen;
    const snap = snapshotOf(check, openId);
    if (!snap || !snap.list) return;
    const meta = metaFor(ui.meta, openId);
    const actions = host.querySelector('.chk-clean .chk-actions');
    const oldTools = host.querySelector('.oi-savedlists-clean-tools');
    if (oldTools) oldTools.remove();
    const tools = OI.html(cleanToolsHtml(check, snap, meta, Boolean(ui.lastTickUndo && ui.lastTickUndo.savedId === openId)));
    if (tools && actions && actions.parentNode) actions.parentNode.insertBefore(tools, actions);

    /* Tick a whole zone at once, or clear ticks in one zone only. */
    const zones = Array.isArray(snap.list.zones) ? snap.list.zones : [];
    const sections = Array.from(host.querySelectorAll('.chk-clean .chk-zone'));
    sections.forEach((section, index) => {
      const zone = zones[index];
      if (!zone || !zone.id) return;
      const head = section.querySelector('.chk-zone-head');
      if (!head || head.querySelector('.oi-savedlists-zone-tools')) return;
      const items = zoneItems(snap.list, zone.id);
      if (!items.length) return;
      const allDone = zoneAllTicked(check, snap, zone.id);
      const anyDone = zoneAnyTicked(check, snap, zone.id);
      const wrap = OI.html(`<span class="oi-savedlists-zone-tools">
        <button type="button" class="oi-btn oi-savedlists-zone-tick" data-oi-zone-tick="${OI.esc(zone.id)}" data-saved="${OI.esc(snap.id)}" title="${allDone ? 'Untick every item in this zone' : 'Tick every item in this zone'}">${allDone ? 'Untick zone' : 'Tick zone'}</button>
        <button type="button" class="oi-btn oi-savedlists-zone-clear" data-oi-zone-clear="${OI.esc(zone.id)}" data-saved="${OI.esc(snap.id)}"${anyDone ? '' : ' disabled'} title="Clear ticks in this zone only">Clear zone</button>
      </span>`);
      if (wrap) head.appendChild(wrap);
    });

    /* A next-list button when this saved list is finished. */
    if (actions) {
      actions.querySelectorAll('.oi-savedlists-next').forEach((btn) => btn.remove());
      const ordered = orderedSnapshots(check);
      const nextId = nextSavedId(ordered.map((entry) => entry.id), snap.id);
      const total = savedTotal(snap);
      const done = savedDoneCount(check, snap);
      if (nextId && total > 0 && done >= total) {
        const next = snapshotOf(check, nextId);
        const nextName = next ? (next.name || (next.list && next.list.title) || 'Saved list') : 'saved list';
        const btn = OI.el('button', 'tool-btn primary oi-savedlists-next', `Next saved list: ${nextName}`);
        btn.type = 'button';
        btn.dataset.oiOpen = nextId;
        btn.title = `Open "${nextName}"`;
        actions.insertBefore(btn, actions.firstChild);
      }
    }
  }

  function restoreFocus(host) {
    if (!ui.pendingFocus) return;
    const focus = ui.pendingFocus;
    ui.pendingFocus = null;
    if (!host || !host.querySelector('.chk-clean')) return;
    const boxes = Array.from(host.querySelectorAll('.chk-box[data-act="toggle-clean"]'));
    const raw = String(focus.key || '').indexOf('raw:') === 0;
    const target = boxes.find((box) => box.dataset.saved === focus.savedId && (raw ? box.dataset.raw === focus.key.slice(4) : box.dataset.id === focus.key));
    if (!target) return;
    try {
      target.focus({ preventScroll: true });
    } catch (err) {
      target.focus();
    }
    if (target.scrollIntoView) target.scrollIntoView({ block: 'nearest' });
    target.classList.add('oi-savedlists-flash');
    setTimeout(() => {
      if (target && target.classList) target.classList.remove('oi-savedlists-flash');
    }, 700);
  }

  function enhanceSaved() {
    if (typeof document === 'undefined') return;
    const host = OI.byId('savedCheckBody');
    if (!host) return;
    const check = checkState();
    if (!check) return;
    refreshMeta(check);
    if (host.querySelector('.chk-clean')) enhanceClean(host, check);
    else enhanceOverview(host, check);
    restoreFocus(host);
  }

  function enhanceChecklistTemplates() {
    if (typeof document === 'undefined') return;
    const templates = readTemplates();
    document.querySelectorAll('select[data-role="template"]').forEach((select) => {
      if (select.querySelector('optgroup[data-oi-templates]')) return;
      if (!templates.length) return;
      const group = document.createElement('optgroup');
      group.label = 'My saved-list templates';
      group.setAttribute('data-oi-templates', '1');
      templates.forEach((tpl) => {
        const option = document.createElement('option');
        option.value = `oi-tpl:${tpl.id}`;
        option.textContent = tpl.name;
        group.appendChild(option);
      });
      select.appendChild(group);
    });
  }

  /* ---------- actions ---------- */

  function saveTemplateFromSaved(check, id) {
    const snap = snapshotOf(check, id);
    if (!snap || !snap.list) return null;
    const name = snap.name || snap.list.title || 'Template';
    const next = upsertTemplate(readTemplates(), name, snap.list);
    writeTemplates(next);
    return next[0] || null;
  }

  function showUndoBar(text, undo) {
    if (typeof showToolUndo === 'function') {
      try {
        showToolUndo(text, 'Undo', undo, 10000);
        return;
      } catch (err) {
        /* use the local undo bar below */
      }
    }
    const old = OI.byId('oiSavedUndo');
    if (old) old.remove();
    const bar = OI.el('div', 'oi-savedlists-undo');
    bar.id = 'oiSavedUndo';
    bar.setAttribute('role', 'status');
    const label = OI.el('span', '', text);
    const button = OI.el('button', 'oi-btn primary', 'Undo');
    button.type = 'button';
    button.addEventListener('click', () => {
      bar.remove();
      undo();
    });
    const close = OI.el('button', 'oi-btn', '×');
    close.type = 'button';
    close.setAttribute('aria-label', 'Dismiss undo');
    close.addEventListener('click', () => bar.remove());
    bar.append(label, button, close);
    (document.querySelector('.app') || document.body).appendChild(bar);
    setTimeout(() => {
      if (bar.isConnected) bar.remove();
    }, 10000);
  }

  function deleteSavedWithUndo(check, id) {
    const metaBefore = clone(metaFor(readMeta(), id));
    const hadMeta = Boolean(readMeta()[id]);
    const recentBefore = readRecent();
    const undoState = removeSavedSnapshot(check, id);
    if (!undoState) return;
    const snap = undoState.snapshot;
    const name = snap.name || (snap.list && snap.list.title) || 'saved list';
    const metaNow = readMeta();
    delete metaNow[id];
    writeMeta(metaNow);
    ui.meta = metaNow;
    pruneRecent(check);
    if (ui.lastTickUndo && ui.lastTickUndo.savedId === id) ui.lastTickUndo = null;
    safeSave();
    rerender();
    const undo = () => {
      if (!restoreSavedSnapshot(check, undoState)) return;
      if (hadMeta) {
        const meta = readMeta();
        meta[id] = metaBefore;
        writeMeta(meta);
        ui.meta = meta;
      }
      const valid = new Set((check.saved || []).map((entry) => entry.id));
      writeRecent(recentBefore.filter((entry) => valid.has(entry)).slice(0, MAX_RECENT));
      safeSave();
      rerender();
      OI.toast('Saved list restored.', 'good');
    };
    showUndoBar(`Deleted "${name}".`, undo);
  }

  function handleZoneTick(check, savedId, zoneId, clear) {
    const snap = snapshotOf(check, savedId);
    if (!snap || !snap.list) return;
    const allDone = zoneAllTicked(check, snap, zoneId);
    const want = clear ? false : !allDone;
    const zone = (snap.list.zones || []).find((entry) => entry.id === zoneId);
    ui.lastTickUndo = captureTickUndo(check, savedId);
    const count = setZoneTicks(check, savedId, zoneId, want);
    if (!count) {
      OI.toast('That zone has no items.', '');
      return;
    }
    safeSave();
    rerender();
    const zoneName = zone && zone.title ? zone.title : 'that zone';
    OI.toast(want ? `Ticked ${count} item${count === 1 ? '' : 's'} in ${zoneName}.` : `Cleared ${count} tick${count === 1 ? '' : 's'} in ${zoneName}.`, 'good');
  }

  function undoLastTick(check) {
    const undo = ui.lastTickUndo;
    if (!undo || !applyTickUndo(check, undo)) {
      OI.toast('Nothing to undo.', '');
      return;
    }
    ui.lastTickUndo = null;
    safeSave();
    rerender();
    OI.toast('Tick undone.', 'good');
  }

  function jumpToNextUnchecked() {
    const host = OI.byId('savedCheckBody');
    const check = checkState();
    if (!host || !check) return;
    const openId = check.cleanOpen;
    const boxes = Array.from(host.querySelectorAll('.chk-box[data-act="toggle-clean"]'));
    const entries = boxes.map((box) => ({
      key: box.dataset.raw ? `raw:${box.dataset.raw}` : box.dataset.id || '',
      done: box.classList.contains('on'),
    }));
    const nextKey = nextUncheckedKey(entries, ui.jumpCursor[openId] || null);
    if (!nextKey) {
      OI.toast('Everything here is ticked.', 'good');
      return;
    }
    ui.jumpCursor[openId] = nextKey;
    const at = entries.findIndex((entry) => entry.key === nextKey);
    const target = at >= 0 ? boxes[at] : null;
    if (!target) return;
    try {
      target.focus({ preventScroll: true });
    } catch (err) {
      target.focus();
    }
    if (target.scrollIntoView) target.scrollIntoView({ block: 'center' });
    target.classList.add('oi-savedlists-flash');
    setTimeout(() => {
      if (target && target.classList) target.classList.remove('oi-savedlists-flash');
    }, 900);
    const label = String(target.getAttribute('aria-label') || 'item').replace(/^Mark /, '').replace(/ done$/, '');
    OI.toast(`Next unchecked: ${label}.`, '');
  }

  function copyUnchecked(check) {
    const snap = snapshotOf(check, check.cleanOpen);
    if (!snap || !snap.list) {
      OI.toast('Open a saved list first.', 'bad');
      return;
    }
    const names = uncheckedNamesForList(snap.list, cleanMapFor(check, snap.id));
    if (!names.length) {
      OI.toast('Everything here is ticked.', 'good');
      return;
    }
    OI.copy(names.join('\n')).then((ok) => {
      OI.toast(ok ? `Copied ${names.length} unchecked name${names.length === 1 ? '' : 's'}.` : 'Could not copy the names.', ok ? 'good' : 'bad');
    });
  }

  function copyCsv(check, id) {
    const csv = ticksCsv(check, id ? [id] : null);
    const rows = csv.split('\n').length - 1;
    if (!rows) {
      OI.toast('There are no saved lists to copy.', 'bad');
      return;
    }
    OI.copy(csv).then((ok) => {
      OI.toast(ok ? `Copied ${rows} tick row${rows === 1 ? '' : 's'} as CSV.` : 'Could not copy the CSV.', ok ? 'good' : 'bad');
    });
  }

  function downloadText(name, text, type) {
    try {
      if (typeof Blob === 'function' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
        const url = URL.createObjectURL(new Blob([text], { type: type || 'text/plain' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = name;
        link.style.display = 'none';
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        return Promise.resolve(true);
      }
    } catch (err) {
      /* fall back to copy */
    }
    return OI.copy(text);
  }

  function exportSavedLists() {
    const check = checkState();
    if (!check) return;
    const meta = fillMeta(check.saved, readMeta(), new Date().toISOString());
    writeMeta(meta);
    ui.meta = meta;
    const payload = exportPayload(check.saved, meta, new Date().toISOString());
    const name = `overlay-saved-lists-${OI.dayKey(new Date())}.json`;
    const text = JSON.stringify(payload, null, 2);
    const done = (ok) => OI.toast(ok ? `Exported ${name}.` : 'Could not export the saved lists.', ok ? 'good' : 'bad');
    if (window.overlay && typeof window.overlay.exportFile === 'function') {
      try {
        Promise.resolve(window.overlay.exportFile({ name, format: 'json', text })).then((res) => {
          if (res && res.ok) {
            done(true);
            return;
          }
          downloadText(name, text, 'application/json').then(done);
        }).catch(() => downloadText(name, text, 'application/json').then(done));
        return;
      } catch (err) {
        /* fall through to the browser download */
      }
    }
    downloadText(name, text, 'application/json').then(done);
  }

  function mergeFromUi(check) {
    const aSelect = document.querySelector('.oi-savedlists-merge-a');
    const bSelect = document.querySelector('.oi-savedlists-merge-b');
    const aId = aSelect ? aSelect.value : '';
    const bId = bSelect ? bSelect.value : '';
    if (!aId || !bId || aId === bId) {
      OI.toast('Pick two different saved lists.', 'bad');
      return;
    }
    const a = snapshotOf(check, aId);
    const b = snapshotOf(check, bId);
    if (!a || !b || !a.list || !b.list) {
      OI.toast('Pick two saved lists to merge.', 'bad');
      return;
    }
    if ((check.saved || []).length >= MAX_SAVED) {
      OI.toast('That is enough saved lists. Delete one first.', 'bad');
      return;
    }
    const merged = mergeLists(a.list, b.list);
    if (!merged.ok) {
      OI.toast(merged.error || 'Could not merge those lists.', 'bad');
      return;
    }
    const name = uniqueSavedName(`${a.name || 'List'} + ${b.name || 'List'}`, check.saved);
    const snap = { id: OI.uid('saved'), name, list: merged.list };
    check.saved.unshift(snap);
    if (!isObj(check.cleanDone)) check.cleanDone = {};
    const meta = fillMeta(check.saved, readMeta(), new Date().toISOString());
    meta[snap.id] = {
      savedAt: new Date().toISOString(),
      source: `Merged "${a.name || 'List'}" and "${b.name || 'List'}"`.slice(0, 80),
    };
    writeMeta(meta);
    ui.meta = meta;
    safeSave();
    rerender();
    OI.toast(`Merged into "${name}".`, 'good');
  }

  function promptRename(check, id) {
    const snap = snapshotOf(check, id);
    if (!snap) return;
    const current = snap.name || (snap.list && snap.list.title) || '';
    if (typeof window.prompt !== 'function') return;
    const next = window.prompt('New name for this saved list:', current);
    if (next == null) return;
    const res = renameSavedSnapshot(check, id, next);
    if (!res.ok) {
      OI.toast(res.error || 'Could not rename that saved list.', 'bad');
      return;
    }
    safeSave();
    rerender();
    OI.toast(`Renamed to "${res.name}".`, 'good');
  }

  /* ---------- event handlers ---------- */

  function onCaptureClick(event) {
    if (typeof document === 'undefined') return;
    const target = event.target && event.target.closest ? event.target.closest('#savedCheckBody [data-act]') : null;
    if (!target) return;
    const host = OI.byId('savedCheckBody');
    if (!host || !host.contains(target)) return;
    const check = checkState();
    if (!check) return;
    const act = target.dataset.act;
    if (act === 'toggle-clean') {
      const savedId = target.dataset.saved;
      if (!savedId) return;
      ui.lastTickUndo = captureTickUndo(check, savedId);
      const key = target.dataset.raw ? `raw:${target.dataset.raw}` : target.dataset.id || '';
      ui.pendingFocus = { savedId, key };
      ui.jumpCursor[savedId] = key;
      return;
    }
    if (act === 'clean-reset') {
      const id = target.dataset.id || target.dataset.savedId || check.cleanOpen;
      const snap = snapshotOf(check, id);
      if (!snap) return;
      if (isLocked(readMeta(), id)) {
        event.preventDefault();
        event.stopImmediatePropagation();
        OI.toast('This saved list is locked. Unlock it first.', 'bad');
        return;
      }
      if (shouldConfirmReset(check, snap) && typeof window.confirm === 'function') {
        const count = tickedCount(check, snap);
        const name = snap.name || (snap.list && snap.list.title) || 'this saved list';
        const ok = window.confirm(`Clear all ${count} tick${count === 1 ? '' : 's'} in "${name}"?`);
        if (!ok) {
          event.preventDefault();
          event.stopImmediatePropagation();
          return;
        }
      }
      if (ui.lastTickUndo && ui.lastTickUndo.savedId === id) ui.lastTickUndo = null;
      return;
    }
    if (act === 'del-clean') {
      const id = target.dataset.id;
      if (isLocked(readMeta(), id)) {
        event.preventDefault();
        event.stopImmediatePropagation();
        OI.toast('This saved list is locked. Unlock it first.', 'bad');
        return;
      }
      event.preventDefault();
      event.stopImmediatePropagation();
      deleteSavedWithUndo(check, id);
    }
  }

  function onKeydown(event) {
    if (typeof state === 'undefined' || !state || state.tab !== 'savedcheck') return;
    const host = OI.byId('savedCheckBody');
    if (!host || !host.querySelector('.chk-clean')) return;
    const key = event.key;
    if (!['ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(key)) return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const active = document.activeElement;
    const tag = active && active.tagName ? active.tagName.toLowerCase() : '';
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || (active && active.isContentEditable)) return;
    if (!active || !host.contains(active)) return;
    const boxes = Array.from(host.querySelectorAll('.chk-box[data-act="toggle-clean"]'));
    if (!boxes.length) return;
    const next = navTickIndex(boxes.indexOf(active), boxes.length, key);
    if (next < 0) return;
    event.preventDefault();
    boxes[next].focus();
    if (boxes[next].scrollIntoView) boxes[next].scrollIntoView({ block: 'nearest' });
  }

  function onCaptureChange(event) {
    const target = event.target;
    if (!target || !target.matches || !target.matches('select[data-role="template"]')) return;
    const match = /^oi-tpl:(.+)$/.exec(String(target.value || ''));
    if (!match) return;
    event.preventDefault();
    event.stopPropagation();
    const check = checkState();
    if (!check) return;
    const template = readTemplates().find((tpl) => tpl.id === match[1]);
    if (!template) {
      OI.toast('That template is gone.', 'bad');
      return;
    }
    const res = applyCustomTemplate(check, template);
    if (!res.ok) {
      OI.toast(res.error || 'Could not make the list.', 'bad');
      return;
    }
    safeSave();
    if (typeof renderChecklist === 'function') renderChecklist();
    if (typeof renderSavedCheck === 'function') renderSavedCheck();
    OI.toast(`New checklist from "${template.name}".`, 'good');
  }

  function onDocChange(event) {
    const target = event.target;
    if (!target || !target.matches) return;
    const check = checkState();
    if (!check) return;
    if (target.matches('input.oi-savedlists-group')) {
      const id = target.getAttribute('data-oi-group');
      const value = String(target.value || '').replace(/\s+/g, ' ').trim().slice(0, MAX_GROUP);
      setMetaField(id, 'group', value);
      rerender();
      return;
    }
    if (target.matches('input.oi-savedlists-target')) {
      const id = target.getAttribute('data-oi-target');
      const value = isValidDay(target.value) ? String(target.value) : '';
      setMetaField(id, 'targetDate', value);
      rerender();
      return;
    }
    if (target.matches('select.oi-savedlists-group-filter')) {
      ui.groupFilter = String(target.value || '');
      if (typeof renderSavedCheck === 'function') renderSavedCheck();
    }
  }

  function onDocClick(event) {
    if (typeof document === 'undefined') return;
    const target = event.target && event.target.closest
      ? event.target.closest('[data-oi-pin], [data-oi-lock], [data-oi-template], [data-oi-tpl-del], [data-oi-open], [data-oi-zone-tick], [data-oi-zone-clear], [data-oi-rename], .oi-savedlists-next-unchecked, .oi-savedlists-undo-tick, .oi-savedlists-copy-unchecked, .oi-savedlists-copy-csv, .oi-savedlists-export-json, .oi-savedlists-merge-btn, .oi-savedlists-hide, .oi-savedlists-rename')
      : null;
    if (!target) return;
    const check = checkState();
    if (!check) return;
    if (target.hasAttribute('data-oi-pin')) {
      const on = toggleMetaFlag(target.getAttribute('data-oi-pin'), 'pinned');
      rerender();
      OI.toast(on ? 'Pinned to the top.' : 'Unpinned.', '');
      return;
    }
    if (target.hasAttribute('data-oi-lock')) {
      const on = toggleMetaFlag(target.getAttribute('data-oi-lock'), 'lock');
      rerender();
      OI.toast(on ? 'Locked. Clear all ticks and Delete are blocked.' : 'Unlocked.', on ? '' : 'good');
      return;
    }
    if (target.hasAttribute('data-oi-template')) {
      const template = saveTemplateFromSaved(check, target.getAttribute('data-oi-template'));
      if (!template) {
        OI.toast('That saved list is gone.', 'bad');
        return;
      }
      const host = OI.byId('savedCheckBody');
      if (host && !host.querySelector('.chk-clean')) rerender();
      OI.toast(`Saved template "${template.name}".`, 'good');
      return;
    }
    if (target.hasAttribute('data-oi-tpl-del')) {
      writeTemplates(removeTemplate(readTemplates(), target.getAttribute('data-oi-tpl-del')));
      rerender();
      OI.toast('Template deleted.', 'good');
      return;
    }
    if (target.hasAttribute('data-oi-open')) {
      openSaved(target.getAttribute('data-oi-open'));
      return;
    }
    if (target.hasAttribute('data-oi-zone-tick')) {
      handleZoneTick(check, target.getAttribute('data-saved') || check.cleanOpen, target.getAttribute('data-oi-zone-tick'), false);
      return;
    }
    if (target.hasAttribute('data-oi-zone-clear')) {
      handleZoneTick(check, target.getAttribute('data-saved') || check.cleanOpen, target.getAttribute('data-oi-zone-clear'), true);
      return;
    }
    if (target.classList.contains('oi-savedlists-next-unchecked')) {
      jumpToNextUnchecked();
      return;
    }
    if (target.classList.contains('oi-savedlists-undo-tick')) {
      undoLastTick(check);
      return;
    }
    if (target.classList.contains('oi-savedlists-copy-unchecked')) {
      copyUnchecked(check);
      return;
    }
    if (target.classList.contains('oi-savedlists-copy-csv')) {
      copyCsv(check, target.getAttribute('data-oi-csv') || '');
      return;
    }
    if (target.classList.contains('oi-savedlists-export-json')) {
      exportSavedLists();
      return;
    }
    if (target.classList.contains('oi-savedlists-merge-btn')) {
      mergeFromUi(check);
      return;
    }
    if (target.classList.contains('oi-savedlists-hide')) {
      toggleHideTicked(check);
      safeSave();
      rerender();
      return;
    }
    if (target.classList.contains('oi-savedlists-rename')) {
      promptRename(check, target.getAttribute('data-oi-rename'));
    }
  }

  /* ---------- install wrappers and listeners ---------- */

  function installCheckWrap() {
    if (!window.Tools || typeof window.Tools.checkAction !== 'function') return;
    const original = window.Tools.checkAction;
    window.Tools.checkAction = function (check, action) {
      const result = original.apply(this, arguments);
      try {
        afterCheckAction(check, action, result);
      } catch (err) {
        /* never break a checklist action */
      }
      return result;
    };
  }

  function installPalette() {
    const original = window.paletteCommands;
    if (typeof original !== 'function' || original.__oiSavedWrapped) return;
    const wrapped = function () {
      const items = original.apply(this, arguments);
      try {
        const check = checkState();
        if (check && Array.isArray(check.saved) && Array.isArray(items)) {
          const savedItems = savedPaletteItems(check.saved).map((entry) => ({
            id: entry.id,
            group: entry.group,
            label: entry.label,
            hint: entry.hint,
            run: () => openSaved(entry.savedId),
          }));
          /* Show saved lists before checklist, folder and note entries so
             they fit inside the palette's 40-result cap. */
          let at = items.findIndex((item) => item && ['Checklist', 'Folder page', 'Note'].includes(item.group));
          if (at < 0) at = items.length;
          items.splice(at, 0, ...savedItems);
        }
      } catch (err) {
        /* never break the palette */
      }
      return items;
    };
    wrapped.__oiSavedWrapped = true;
    window.paletteCommands = wrapped;
  }

  function init() {
    const check = checkState();
    if (check) refreshMeta(check);
    installCheckWrap();
    installPalette();
    OI.wrap('renderSavedCheck', enhanceSaved);
    OI.wrap('renderChecklist', enhanceChecklistTemplates);
    document.addEventListener('click', onCaptureClick, true);
    document.addEventListener('click', onDocClick, false);
    document.addEventListener('keydown', onKeydown, true);
    document.addEventListener('change', onCaptureChange, true);
    document.addEventListener('change', onDocChange, false);
    enhanceChecklistTemplates();
    enhanceSaved();
  }

  /* ---------- exports (pure helpers are testable in Node) ---------- */

  Object.assign(SL, {
    normText,
    isValidDay,
    dayKeyOf,
    targetDaysLeft,
    targetLabel,
    targetKind,
    isLocked,
    fillMeta,
    formatSavedMeta,
    groupNames,
    savedDisplayPlan,
    updateRecentList,
    snapshotOf,
    cleanMapFor,
    itemTicked,
    nodeTicked,
    rawTicked,
    savedTotal,
    savedDoneCount,
    tickedCount,
    shouldConfirmReset,
    zoneItems,
    zoneAllTicked,
    zoneAnyTicked,
    setZoneTicks,
    toggleCleanHide,
    captureTickUndo,
    applyTickUndo,
    nextUncheckedKey,
    navTickIndex,
    uncheckedNamesForList,
    csvCell,
    ticksCsv,
    exportPayload,
    uniqueSavedName,
    mergeLists,
    nextSavedId,
    renameSavedSnapshot,
    removeSavedSnapshot,
    restoreSavedSnapshot,
    savedPaletteItems,
    upsertTemplate,
    removeTemplate,
    cloneListForNew,
    applyCustomTemplate,
    readTemplates,
    writeTemplates,
    readMeta,
    writeMeta,
  });
  window.OverlayIdeasSavedlists = SL;

  if (typeof document !== 'undefined' && document.getElementById) {
    OI.ready(init);
  }
})();
