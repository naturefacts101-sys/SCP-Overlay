'use strict';

/* Overlay 2.19 overhaul core: pure rules for the new tools, safety checks and
   UI helpers. No DOM and no storage, so Node tests and the page share it. */

(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.OverlayOverhaul = api;
})(typeof window !== 'undefined' ? window : null, function (root) {
  const UNSAFE = new Set(['__proto__', 'constructor', 'prototype']);
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const num = (v, fallback = 0) => (Number.isFinite(Number(v)) ? Number(v) : fallback);
  const esc = (v) =>
    String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = (n) => String(Math.floor(Math.abs(n))).padStart(2, '0');
  const isoDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseDay = (value) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || '').trim());
    if (!m) return '';
    const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
    return d.getUTCFullYear() === Number(m[1]) && d.getUTCMonth() === Number(m[2]) - 1 && d.getUTCDate() === Number(m[3]) ? m[0] : '';
  };
  const dayNumber = (value) => {
    const valid = parseDay(value);
    return valid ? Date.UTC(Number(valid.slice(0, 4)), Number(valid.slice(5, 7)) - 1, Number(valid.slice(8, 10))) : NaN;
  };
  const words = (text) => {
    const list = String(text == null ? '' : text).trim().match(/\S+/g);
    return list ? list.length : 0;
  };
  const safeId = (value) => (typeof value === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(value) && !UNSAFE.has(value) ? value : '');

  /* ---------- Notes and date helpers ---------- */

  function resolveDateTokens(text, now) {
    const base = now === undefined ? new Date() : new Date(now);
    if (Number.isNaN(base.getTime())) return String(text == null ? '' : text);
    return String(text == null ? '' : text).replace(/@(today|tomorrow|\+\d{1,4}d)\b/gi, (token, key) => {
      const d = new Date(base.getFullYear(), base.getMonth(), base.getDate());
      const lower = key.toLowerCase();
      if (lower === 'tomorrow') d.setDate(d.getDate() + 1);
      else if (lower !== 'today') d.setDate(d.getDate() + Number(lower.slice(1, -1)));
      return isoDay(d);
    });
  }

  function formatNoteDate(value, fallback = 'Unknown date') {
    const time = Date.parse(String(value || ''));
    if (!Number.isFinite(time)) return fallback;
    return new Date(time).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  }

  function blockMediaIds(block) {
    const out = [];
    if (!block || typeof block !== 'object') return out;
    if (block.mediaId) out.push(block.mediaId);
    if (block.drawId) out.push(block.drawId);
    if (block.type === 'image') {
      const m = /overlay:media\/([A-Za-z0-9_-]{1,64})/g;
      let hit;
      while ((hit = m.exec(String(block.text || '')))) out.push(hit[1]);
    }
    if (block.type === 'text') {
      const m = /overlay:media\/([A-Za-z0-9_-]{1,64})/g;
      let hit;
      while ((hit = m.exec(String(block.text || '')))) out.push(hit[1]);
    }
    if (block.type === 'zone') (block.blocks || []).forEach((b) => out.push(...blockMediaIds(b)));
    if (block.type === 'row') (block.columns || []).forEach((col) => (col.blocks || []).forEach((b) => out.push(...blockMediaIds(b))));
    return out;
  }

  function coverThumbnail(note, availableIds) {
    const has = availableIds instanceof Set ? availableIds : new Set(Array.isArray(availableIds) ? availableIds : []);
    const queue = [...((note && note.blocks) || [])];
    while (queue.length) {
      const block = queue.shift();
      if (!block) continue;
      if (block.type === 'image' && has.has(block.mediaId)) return { mediaId: block.mediaId, alt: block.alt || block.name || '' };
      if (block.type === 'drawing' && has.has(block.mediaId)) return { mediaId: block.mediaId, alt: 'Drawing' };
      if (block.type === 'zone') queue.unshift(...(block.blocks || []));
      if (block.type === 'row') (block.columns || []).forEach((col) => queue.unshift(...(col.blocks || [])));
    }
    return null;
  }

  /* Content-addressed media id: the same bytes give the same id, so duplicate
     images and drawings share one file on disk. */
  function mediaIdFor(dataUrl) {
    const text = String(dataUrl || '');
    if (!text) return '';
    let h1 = 0x811c9dc5;
    let h2 = 0x01000193;
    for (let i = 0; i < text.length; i += 1) {
      const c = text.charCodeAt(i);
      h1 ^= c;
      h1 = Math.imul(h1, 0x01000193);
      h2 ^= c + i;
      h2 = Math.imul(h2, 0x85ebca6b);
    }
    const hex = (n) => (n >>> 0).toString(16).padStart(8, '0');
    return `img_${hex(h1)}${hex(h2)}`;
  }

  function moveBlock(list, id, where) {
    if (!Array.isArray(list)) return false;
    const at = list.findIndex((b) => b && b.id === id);
    if (at < 0) return false;
    const to = where === 'top' ? 0 : list.length - 1;
    if (to === at) return false;
    const [block] = list.splice(at, 1);
    list.splice(to, 0, block);
    return true;
  }

  function noteBody(note) {
    if (!note) return '';
    /* Blocks are the source of truth; note.text is only a fallback for old data. */
    if (Array.isArray(note.blocks) && note.blocks.length) return noteMarkdownPlain(note.blocks);
    return note.text ? String(note.text) : '';
  }

  function backlinks(notes, id) {
    const target = (notes || []).find((n) => n && n.id === id);
    if (!target) return [];
    const title = String(target.title || '').trim();
    const needle = `overlay:note/${id}`;
    return (notes || [])
      .filter((n) => n && n.id !== id)
      .filter((n) => {
        const text = noteBody(n);
        return text.includes(needle) || (title && text.includes(`[[${title}`));
      })
      .map((n) => ({ id: n.id, title: n.title || 'Untitled note' }));
  }

  function noteHashtags(note) {
    const found = [];
    const seen = new Set();
    const text = `${note && note.title ? note.title : ''} ${noteBody(note)}`;
    const re = /(^|\s)#([a-zA-Z][a-zA-Z0-9_-]{0,30})/g;
    let m;
    while ((m = re.exec(text))) {
      const tag = m[2].toLowerCase();
      if (seen.has(tag)) continue;
      seen.add(tag);
      found.push(tag);
      if (found.length >= 20) break;
    }
    return found;
  }

  function noteTemplate(id) {
    const templates = root && root.OverlayShared ? root.OverlayShared.NOTE_TEMPLATES : null;
    const key = String(id || '');
    const tpl = templates && Object.prototype.hasOwnProperty.call(templates, key) ? templates[key] : null;
    if (!tpl) return null;
    return { id: key, label: tpl.label, title: tpl.title, blocks: tpl.blocks.slice() };
  }

  function noteWordProgress(note) {
    const target = clamp(Math.floor(num(note && note.targetWords, 0)), 0, 100000);
    const count = words(`${note && note.title ? note.title : ''} ${noteBody(note)}`);
    return { words: count, target, pct: target ? Math.min(100, Math.round((count / target) * 100)) : 0 };
  }

  function noteMarkdownPlain(blocks) {
    if (!Array.isArray(blocks)) return '';
    const parts = [];
    const walk = (list, depth) => {
      if (!Array.isArray(list) || depth > 12) return;
      list.forEach((block) => {
        if (!block) return;
        if (block.type === 'text' || block.type === 'callout') parts.push(String(block.text || ''));
        else if (block.type === 'marker') parts.push(`⚑ ${block.label || 'Marker'}`);
        else if (block.type === 'image') parts.push(`[Image: ${block.alt || block.name || 'Image'}]`);
        else if (block.type === 'drawing') parts.push('[Drawing]');
        else if (block.type === 'zone') walk(block.blocks, depth + 1);
        else if (block.type === 'row') (block.columns || []).forEach((col) => walk(col.blocks, depth + 1));
      });
    };
    walk(blocks, 0);
    return parts.join('\n').trim();
  }

  function notesPlainText(notes, stripMarks) {
    const clean = typeof stripMarks === 'function' ? stripMarks : (s) => stripBasicMarks(s);
    const out = [];
    (notes || []).forEach((note) => {
      const title = String((note && note.title) || 'Untitled note').trim() || 'Untitled note';
      const body = clean(noteMarkdownPlain(note && note.blocks));
      if (!body.trim()) return;
      out.push(title, '='.repeat(Math.min(60, Math.max(3, title.length))), '', body, '', '-'.repeat(40), '');
    });
    return out.join('\n').trim();
  }

  function stripBasicMarks(text) {
    return String(text == null ? '' : text)
      .replace(/```[\s\S]*?```/g, ' ')
      .replace(/==(?:(?:yellow|green|blue|pink|orange)\|)?([^=]+)==/g, '$1')
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (all, target, label) => label || target)
      .replace(/^\s{0,3}#{1,6}\s+/gm, '')
      .replace(/^\s*>\s?/gm, '')
      .replace(/^\s*(?:[-*+]|\d+[.)])\s+\[[ xX]\]\s+/gm, '')
      .replace(/^\s*:\s+/gm, '')
      .replace(/(\*\*|__|~~|`)/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /* ---------- Notes data: duplicates, folders, health, search ---------- */

  function normalizedNoteKey(note) {
    const title = String((note && note.title) || '').trim().toLowerCase().replace(/\s+/g, ' ');
    const body = stripBasicMarks(noteBody(note)).toLowerCase().replace(/\s+/g, ' ').trim();
    return `${title}\u0000${body}`;
  }

  function exactDuplicateNotes(notes) {
    const groups = new Map();
    (notes || []).forEach((note) => {
      if (!note) return;
      const key = normalizedNoteKey(note);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(note);
    });
    return [...groups.values()].filter((list) => list.length > 1);
  }

  function dataHealth(state) {
    const s = state && typeof state === 'object' ? state : {};
    const notes = Array.isArray(s.notes) ? s.notes : [];
    const folders = Array.isArray(s.noteFolders) ? s.noteFolders : [];
    const folderIds = new Set(folders.map((f) => f && f.id).filter(Boolean));
    const brokenFolders = notes.filter((n) => n && n.folderId && !folderIds.has(n.folderId)).map((n) => ({ id: n.id, title: n.title || 'Untitled' }));
    const emptyIds = [...notes, ...folders, ...(Array.isArray(s.timers) ? s.timers : []), ...(Array.isArray(s.reminders) ? s.reminders : [])]
      .filter((item) => item && !item.id)
      .length;
    const seen = new Set();
    const dupes = new Set();
    [...notes, ...folders, ...(Array.isArray(s.timers) ? s.timers : []), ...(Array.isArray(s.reminders) ? s.reminders : [])].forEach((item) => {
      if (!item || !item.id) return;
      if (seen.has(item.id)) dupes.add(item.id);
      seen.add(item.id);
    });
    const duplicateNotes = exactDuplicateNotes(notes);
    return {
      ok: !brokenFolders.length && !emptyIds && !dupes.size,
      brokenFolders,
      emptyIds,
      duplicateIds: [...dupes],
      duplicateNotes: duplicateNotes.map((group) => group.map((n) => ({ id: n.id, title: n.title || 'Untitled' }))),
    };
  }

  function searchAll(state, query) {
    const q = String(query || '').trim().toLowerCase();
    const s = state && typeof state === 'object' ? state : {};
    if (!q) return { notes: [], checklists: [], folders: [] };
    const has = (text) => String(text || '').toLowerCase().includes(q);
    const notes = (Array.isArray(s.notes) ? s.notes : [])
      .filter((n) => n && (has(n.title) || has(noteBody(n))))
      .slice(0, 20)
      .map((n) => ({ id: n.id, title: n.title || 'Untitled note', body: has(noteBody(n)) }));
    const checklists = (Array.isArray(s.check && s.check.lists) ? s.check.lists : [])
      .filter((list) => list && (has(list.title) || (list.items || []).some((i) => has(i.text))))
      .slice(0, 20)
      .map((list) => ({ id: list.id, title: list.title || 'Untitled list' }));
    const folders = (Array.isArray(s.noteFolders) ? s.noteFolders : [])
      .filter((f) => f && has(f.name))
      .slice(0, 20)
      .map((f) => ({ id: f.id, title: f.name || 'Folder' }));
    return { notes, checklists, folders };
  }

  function folderDescendants(folders, id) {
    const out = new Set([id]);
    let changed = true;
    while (changed) {
      changed = false;
      (folders || []).forEach((folder) => {
        if (folder && folder.parentId && out.has(folder.parentId) && !out.has(folder.id)) {
          out.add(folder.id);
          changed = true;
        }
      });
    }
    return out;
  }

  function setFolderLocks(notes, folders, folderId, locked) {
    const ids = folderDescendants(folders, folderId);
    let changed = 0;
    (notes || []).forEach((note) => {
      if (note && note.folderId && ids.has(note.folderId) && Boolean(note.locked) !== Boolean(locked)) {
        note.locked = Boolean(locked);
        changed += 1;
      }
    });
    return changed;
  }

  function duplicateFolder(folders, notes, folderId, makeId) {
    const nextId = typeof makeId === 'function' ? makeId : (() => { let i = 0; return () => `copy_${++i}`; })();
    const rootFolder = (folders || []).find((f) => f && f.id === folderId);
    if (!rootFolder) return { folders: [], notes: [], id: null };
    const subtree = folderDescendants(folders, folderId);
    const idMap = new Map();
    subtree.forEach((id) => idMap.set(id, nextId()));
    const newFolders = (folders || [])
      .filter((f) => f && subtree.has(f.id))
      .map((f) => ({
        ...f,
        id: idMap.get(f.id),
        name: f.id === folderId ? `${f.name || 'Folder'} copy`.slice(0, 60) : f.name,
        parentId: f.id === folderId ? (f.parentId || null) : idMap.get(f.parentId) || null,
      }));
    const newNotes = (notes || [])
      .filter((n) => n && n.folderId && subtree.has(n.folderId))
      .map((n) => ({ ...JSON.parse(JSON.stringify(n)), id: nextId(), folderId: idMap.get(n.folderId), title: `${n.title || 'Untitled note'} (copy)`.slice(0, 120) }));
    return { folders: newFolders, notes: newNotes, id: idMap.get(folderId) };
  }

  function siblingFolders(folders, parentId) {
    return (folders || [])
      .map((folder, index) => ({ folder, index }))
      .filter(({ folder }) => folder && (folder.parentId || null) === (parentId || null))
      .sort((a, b) => num(a.folder.order, a.index) - num(b.folder.order, b.index) || a.index - b.index);
  }

  function moveFolder(folders, id, direction) {
    const list = (folders || []).map((f, index) => ({ ...f, order: Number.isFinite(Number(f.order)) ? Number(f.order) : index }));
    const target = list.find((f) => f.id === id);
    if (!target) return list;
    const sibs = siblingFolders(list, target.parentId);
    const at = sibs.findIndex((entry) => entry.folder.id === id);
    const to = at + (direction === 'down' || direction === 1 ? 1 : -1);
    if (at < 0 || to < 0 || to >= sibs.length) return list;
    const a = sibs[at].folder;
    const b = sibs[to].folder;
    const swap = a.order;
    a.order = b.order;
    b.order = swap;
    return list;
  }

  function reorderNoteIds(order, id, direction) {
    const list = Array.isArray(order) ? order.slice() : [];
    const at = list.indexOf(id);
    if (at < 0) return list;
    const to = at + (direction === 'down' || direction === 1 ? 1 : -1);
    if (to < 0 || to >= list.length) return list;
    [list[at], list[to]] = [list[to], list[at]];
    return list;
  }

  /* ---------- Trash (30 days) ---------- */

  const TRASH_DAYS = 30;
  const TRASH_LIMIT = 20;

  function normalizeTrash(raw, now) {
    const cutoff = (now === undefined ? Date.now() : Number(now)) - TRASH_DAYS * 86400000;
    return (Array.isArray(raw) ? raw : [])
      .filter((e) => e && e.note && e.deletedAt && Date.parse(e.deletedAt) >= cutoff)
      .slice(0, TRASH_LIMIT)
      .map((e) => ({
        note: e.note,
        deletedAt: new Date(e.deletedAt).toISOString(),
        index: Math.max(0, Math.floor(num(e.index, 0))),
        media: Array.isArray(e.media) ? e.media.filter((p) => Array.isArray(p) && typeof p[0] === 'string' && typeof p[1] === 'string').slice(0, 60) : [],
      }));
  }

  function addTrash(trash, note, media, index, now) {
    const when = now === undefined ? Date.now() : Number(now);
    const entry = {
      note: JSON.parse(JSON.stringify(note)),
      deletedAt: new Date(when).toISOString(),
      index: Math.max(0, Math.floor(num(index, 0))),
      media: Array.isArray(media) ? media.map((p) => [p[0], p[1]]) : [],
    };
    return normalizeTrash([entry, ...(Array.isArray(trash) ? trash : [])], when).slice(0, TRASH_LIMIT);
  }

  function restoreTrash(trash, noteId, now) {
    const live = normalizeTrash(trash, now === undefined ? Date.now() : now);
    const entry = live.find((item) => item.note && item.note.id === noteId);
    if (!entry) return { entry: null, trash: live };
    return { entry, trash: live.filter((item) => item !== entry) };
  }

  function purgeTrash(trash, now) {
    return normalizeTrash(trash, now === undefined ? Date.now() : now);
  }

  /* ---------- Palette and quick actions ---------- */

  function fuzzyPositions(query, text) {
    const q = String(query || '').toLowerCase().replace(/\s+/g, '');
    const source = String(text || '');
    const lower = source.toLowerCase();
    const positions = [];
    let qi = 0;
    for (let i = 0; i < source.length && qi < q.length; i += 1) {
      if (lower[i] === q[qi]) {
        positions.push(i);
        qi += 1;
      }
    }
    return qi === q.length && q.length > 0 ? positions : null;
  }

  function paletteSearch(items, query, recentIds) {
    const q = String(query || '').trim().toLowerCase();
    const recent = new Set(Array.isArray(recentIds) ? recentIds : []);
    const rows = (items || []).map((item) => (typeof item === 'string' ? { id: item, title: item } : item)).filter(Boolean);
    if (!q) {
      return rows.map((item, index) => ({ item, tier: 4, score: index, positions: null, recent: recent.has(item.id) }))
        .sort((a, b) => Number(b.recent) - Number(a.recent) || a.score - b.score);
    }
    const out = [];
    rows.forEach((item, index) => {
      const title = String(item.title || item.label || '');
      const lower = title.toLowerCase();
      if (lower === q) out.push({ item, tier: 0, score: 0, positions: [...title].map((_, i) => i) });
      else if (lower.startsWith(q)) out.push({ item, tier: 1, score: index, positions: [...title.slice(0, q.length)].map((_, i) => i) });
      else {
        const at = lower.indexOf(q);
        if (at >= 0) out.push({ item, tier: 2, score: at * 1000 + index, positions: [at] });
        else {
          const pos = fuzzyPositions(q, title);
          if (pos) out.push({ item, tier: 3, score: (pos[pos.length - 1] - pos[0]) * 1000 + index, positions: pos });
        }
      }
    });
    return out.sort((a, b) => a.tier - b.tier || a.score - b.score);
  }

  function parseQuickCapture(query) {
    const text = String(query || '').trim();
    const m = /^note:\s*(.*)$/i.exec(text);
    if (!m) return null;
    const body = m[1].trim().slice(0, 120);
    if (!body) return { kind: 'note', text: '', error: 'Type the note after "note:".' };
    return { kind: 'note', text: body };
  }

  /* ---------- Settings, backups, stats, diagnostics ---------- */

  const SETTING_KEYS = ['alerts', 'stopwatch', 'quick', 'theme', 'ui', 'focus', 'bar', 'urgency', 'newItem', 'sounds', 'backups', 'notes', 'awayHours'];

  function sanitizeSettingsImport(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    const source = raw.settings && typeof raw.settings === 'object' ? raw.settings : raw;
    const out = {};
    SETTING_KEYS.forEach((key) => {
      if (!Object.prototype.hasOwnProperty.call(source, key)) return;
      const value = source[key];
      out[key] = value && typeof value === 'object' ? JSON.parse(JSON.stringify(value)) : value;
    });
    return out;
  }

  function settingsOnly(state) {
    const s = state && typeof state === 'object' ? state : {};
    const out = { format: 'overlay-settings', version: 1, settings: {} };
    SETTING_KEYS.forEach((key) => {
      if (s.settings && Object.prototype.hasOwnProperty.call(s.settings, key)) out.settings[key] = JSON.parse(JSON.stringify(s.settings[key]));
    });
    return out;
  }

  function humanSize(bytes) {
    const n = Math.max(0, Number(bytes) || 0);
    if (n < 1024) return `${Math.round(n)} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  }

  function backupAgeLabel(value, now) {
    const time = typeof value === 'number' ? value : Date.parse(String(value || ''));
    if (!Number.isFinite(time)) return 'never';
    const diff = Math.max(0, (now === undefined ? Date.now() : Number(now)) - time);
    if (diff < 60000) return 'just now';
    if (diff < 3600000) return `${Math.floor(diff / 60000)} min ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)} h ago`;
    return `${Math.floor(diff / 86400000)} d ago`;
  }

  function diagnosticsText(state, version, errorCount) {
    const s = state && typeof state === 'object' ? state : {};
    const notes = Array.isArray(s.notes) ? s.notes.length : 0;
    const folders = Array.isArray(s.noteFolders) ? s.noteFolders.length : 0;
    const lists = s.check && Array.isArray(s.check.lists) ? s.check.lists.length : 0;
    return `Overlay ${version || ''} | notes=${notes}, folders=${folders}, lists=${lists} | errors=${Number(errorCount) || 0}`;
  }

  function statsCsv(state) {
    const s = state && typeof state === 'object' ? state : {};
    const rows = [
      ['Notes', Array.isArray(s.notes) ? s.notes.length : 0],
      ['Folders', Array.isArray(s.noteFolders) ? s.noteFolders.length : 0],
      ['Checklists', s.check && Array.isArray(s.check.lists) ? s.check.lists.length : 0],
      ['Timers done', (s.stats && s.stats.timersDone) || 0],
      ['Alarms fired', (s.stats && s.stats.alarmsFired) || 0],
      ['Reminders done', (s.stats && s.stats.remindersDone) || 0],
      ['Notes added', (s.stats && s.stats.notesAdded) || 0],
    ];
    return ['"Metric","Value"', ...rows.map(([k, v]) => `"${k}","${v}"`)].join('\n');
  }

  function activitySparkline(sessions, now) {
    const days = [];
    const base = now === undefined ? new Date() : new Date(now);
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() - i);
      days.push(isoDay(d));
    }
    const totals = new Map(days.map((d) => [d, 0]));
    (Array.isArray(sessions) ? sessions : []).forEach((run) => {
      if (!run || !Number.isFinite(Number(run.total))) return;
      const d = new Date(run.endedAt || run.startedAt || 0);
      if (Number.isNaN(d.getTime())) return;
      const key = isoDay(d);
      if (totals.has(key)) totals.set(key, totals.get(key) + Number(run.total) / 3600000);
    });
    return days.map((d) => ({ day: d, hours: Math.round(totals.get(d) * 10) / 10 }));
  }

  function dayStreak(sessions, now) {
    const days = new Set();
    (Array.isArray(sessions) ? sessions : []).forEach((run) => {
      const d = new Date((run && (run.endedAt || run.startedAt)) || 0);
      if (!Number.isNaN(d.getTime())) days.add(isoDay(d));
    });
    const base = now === undefined ? new Date() : new Date(now);
    let streak = 0;
    const cur = new Date(base.getFullYear(), base.getMonth(), base.getDate());
    if (!days.has(isoDay(cur))) cur.setDate(cur.getDate() - 1);
    while (days.has(isoDay(cur)) && streak < 3660) {
      streak += 1;
      cur.setDate(cur.getDate() - 1);
    }
    return streak;
  }

  function notesPerFolder(notes, folders) {
    const rows = [{ name: 'Unfiled', id: null, count: 0 }];
    const map = new Map([[null, rows[0]]]);
    (folders || []).forEach((folder) => {
      if (!folder) return;
      const row = { name: folder.name || 'Folder', id: folder.id, count: 0 };
      rows.push(row);
      map.set(folder.id, row);
    });
    (notes || []).forEach((note) => {
      const key = note && note.folderId && map.has(note.folderId) ? note.folderId : null;
      map.get(key).count += 1;
    });
    return rows;
  }

  /* Does a bar module have something active to show? Idle modules can auto-hide. */
  function moduleHasActivity(id, snap) {
    const s = snap && typeof snap === 'object' ? snap : {};
    const list = (v) => (Array.isArray(v) ? v : []);
    if (id === 'timer') return list(s.timers).some((t) => t && (t.running || Number(t.remaining) > 0));
    if (id === 'alarm') return list(s.alarms).some((a) => a && a.enabled);
    if (id === 'stopwatch') {
      const sw = s.stopwatch && typeof s.stopwatch === 'object' ? s.stopwatch : {};
      return Boolean(sw.running || Number(sw.elapsed) > 0 || list(sw.laps).length);
    }
    if (id === 'reminders') return list(s.reminders).some((r) => r && !r.done);
    if (id === 'calc') {
      const c = s.calc && typeof s.calc === 'object' ? s.calc : {};
      return list(c.entries).length > 0 || list(c.sheets).length > 0 || list(c.vars).length > 0 || list(c.simple && c.simple.entries).length > 0;
    }
    if (id === 'check') return list(s.check && s.check.lists).some((l) => l && (list(l.items).length || list(l.nodes).length));
    if (id === 'savedcheck') return list(s.check && s.check.saved).length > 0;
    /* The Notes chip is also the way to reach Notes, so it is never idle. */
    if (id === 'notes') return true;
    return true;
  }

  /* ---------- Reminders, alerts, timers ---------- */

  function filterReminders(reminders, query) {
    const q = String(query || '').trim().toLowerCase();
    const list = Array.isArray(reminders) ? reminders : [];
    if (!q) return list.slice();
    return list.filter((r) => r && String(r.text || '').toLowerCase().includes(q));
  }

  function reminderFilterVisible(reminders) {
    return (Array.isArray(reminders) ? reminders : []).length >= 6;
  }

  function reminderDayBadges(reminders, now) {
    const base = now === undefined ? new Date() : new Date(now);
    const start = Date.UTC(base.getFullYear(), base.getMonth(), base.getDate());
    return (Array.isArray(reminders) ? reminders : [])
      .filter((r) => r && !r.done && (r.nextDue || r.due) && Number.isFinite(Date.parse(r.nextDue || r.due)))
      .map((r) => {
        const due = new Date(r.nextDue || r.due);
        const day = Date.UTC(due.getFullYear(), due.getMonth(), due.getDate());
        const days = Math.round((day - start) / 86400000);
        return { id: r.id, text: r.text || 'Reminder', days };
      })
      .filter((r) => r.days >= 0 && r.days <= 365)
      .sort((a, b) => a.days - b.days || String(a.text).localeCompare(String(b.text)))
      .map((r) => ({ ...r, label: r.days === 0 ? 'Today' : r.days === 1 ? 'Tomorrow' : `in ${r.days} days` }));
  }

  function nextEventLabel(timers, reminders, now) {
    const base = now === undefined ? Date.now() : Number(now);
    const times = [];
    (timers || []).forEach((t) => {
      if (t && t.running && t.endsAt) times.push(Number(t.endsAt));
    });
    (reminders || []).forEach((r) => {
      if (!r || r.done) return;
      const due = r.nextDue || r.due;
      if (!due) return;
      const at = Date.parse(due);
      if (Number.isFinite(at)) times.push(at);
    });
    const future = times.filter((t) => t > base).sort((a, b) => a - b);
    if (!future.length) return null;
    const ms = future[0] - base;
    const total = Math.ceil(ms / 1000);
    return total >= 3600 ? `${Math.floor(total / 3600)}h ${pad(Math.floor((total % 3600) / 60))}m` : `${Math.floor(total / 60)}:${pad(total % 60)}`;
  }

  function dueReminderCount(reminders, now) {
    const base = now === undefined ? Date.now() : Number(now);
    return (Array.isArray(reminders) ? reminders : []).filter((r) => {
      if (!r || r.done) return false;
      const due = r.nextDue || r.due;
      if (!due) return false;
      const at = Date.parse(due);
      return Number.isFinite(at) && at >= base && at <= base + 86400000;
    }).length;
  }

  function createAlertDedupe(windowMs = 500) {
    const seen = new Map();
    return {
      shouldShow(payload, now) {
        const key = JSON.stringify(payload || {});
        const at = now === undefined ? Date.now() : Number(now);
        const last = seen.get(key);
        if (last !== undefined && at - last < windowMs) return false;
        seen.set(key, at);
        if (seen.size > 100) {
          const old = [...seen.entries()].sort((a, b) => a[1] - b[1]).slice(0, 50);
          old.forEach(([k]) => seen.delete(k));
        }
        return true;
      },
      clear() {
        seen.clear();
      },
    };
  }

  function pausedNow(now) {
    const d = now === undefined ? new Date() : new Date(now);
    const h = d.getHours();
    const m = d.getMinutes();
    const cur = h * 60 + m;
    return cur;
  }

  function inQuietHours(now, start = '22:00', end = '07:00') {
    const cur = pausedNow(now);
    const parse = (v) => {
      const m = /^(\d{2}):(\d{2})$/.exec(String(v || ''));
      return m ? Number(m[1]) * 60 + Number(m[2]) : -1;
    };
    const a = parse(start);
    const b = parse(end);
    if (a < 0 || b < 0) return false;
    return a <= b ? cur >= a && cur < b : cur >= a || cur < b;
  }

  function weekdayName(day) {
    return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][day] || '';
  }

  function nextAlarmLabel(alarm, now) {
    if (!alarm || !/^([01]\d|2[0-3]):[0-5]\d$/.test(String(alarm.time || ''))) return '';
    const base = now === undefined ? new Date() : new Date(now);
    const [hh, mm] = alarm.time.split(':').map(Number);
    const days = Array.isArray(alarm.days) && alarm.days.length ? alarm.days : [0, 1, 2, 3, 4, 5, 6];
    for (let offset = 0; offset < 8; offset += 1) {
      const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + offset, hh, mm, 0, 0);
      if (!days.includes(d.getDay())) continue;
      if (d.getTime() <= base.getTime()) continue;
      const diff = d.getTime() - base.getTime();
      const hours = Math.floor(diff / 3600000);
      const mins = Math.ceil((diff % 3600000) / 60000);
      return `${weekdayName(d.getDay())} ${pad(hh)}:${pad(mm)} · in ${hours ? `${hours}h ` : ''}${mins}m`;
    }
    return '';
  }

  function redAlertTimes(start, intervalMs = 120000, max = 3) {
    const base = num(start, 0);
    const count = clamp(Math.floor(num(max, 3)), 1, 3);
    const gap = clamp(num(intervalMs, 120000), 1000, 86400000);
    return Array.from({ length: count }, (_, i) => base + i * gap);
  }

  function timerRepeatLabel(timer) {
    if (!timer || !(Number(timer.repeats) > 1)) return '';
    const total = Math.floor(Number(timer.repeats) || 1);
    const round = clamp(Math.floor(num(timer.repeatIndex, 1)), 1, total);
    if (timer.phase === 'break') return `Break before round ${Math.min(total, round + 1)} of ${total}`;
    return `Round ${round} of ${total}`;
  }

  function addCustomPreset(presets, minutes) {
    const mins = clamp(Math.round(num(minutes, 25)), 1, 1439);
    const list = Array.isArray(presets) ? presets.slice() : [];
    if (list.some((p) => p && p.minutes === mins)) return list;
    list.push({ name: `${mins} MIN`, minutes: mins });
    return list.slice(-8);
  }

  function lapSummary(laps) {
    const splits = (Array.isArray(laps) ? laps : []).map((l) => Number(l && l.split !== undefined ? l.split : l)).filter((n) => Number.isFinite(n) && n >= 0);
    if (!splits.length) return null;
    const avg = splits.reduce((a, b) => a + b, 0) / splits.length;
    return { avg, fastest: Math.min(...splits), slowest: Math.max(...splits) };
  }

  /* ---------- 2.23: recovery, quick start, timers, alarms, stopwatch, reminders ---------- */

  /* Saved state text -> object. Bad JSON or non-object JSON is reported, not thrown. */
  function parseSavedState(raw) {
    if (raw === null || raw === undefined || raw === '') return { ok: true, empty: true, value: null, reason: '' };
    let value = null;
    try {
      value = JSON.parse(String(raw));
    } catch (err) {
      return { ok: false, empty: false, value: null, reason: 'unreadable JSON' };
    }
    if (!value || typeof value !== 'object' || Array.isArray(value)) return { ok: false, empty: false, value: null, reason: 'not a state object' };
    return { ok: true, empty: false, value, reason: '' };
  }

  function corruptStateCopyName(now) {
    const base = now === undefined ? new Date() : new Date(now);
    const day = Number.isNaN(base.getTime()) ? isoDay(new Date()) : isoDay(base);
    return `overlay-state-v3-corrupt-${day}.json`;
  }

  function corruptStateCopy(raw, storage, now) {
    const name = corruptStateCopyName(now);
    try {
      if (storage && typeof storage.setItem === 'function') storage.setItem(name, String(raw == null ? '' : raw).slice(0, 200000));
    } catch (err) {
      /* storage may be full */
    }
    return name;
  }

  function normalizeQuickStart(raw) {
    const source = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    return { timer: Boolean(source.timer), note: Boolean(source.note), palette: Boolean(source.palette), hidden: Boolean(source.hidden) };
  }

  function quickStartProgress(raw) {
    const s = normalizeQuickStart(raw);
    const steps = { timer: s.timer, note: s.note, palette: s.palette };
    const done = (s.timer ? 1 : 0) + (s.note ? 1 : 0) + (s.palette ? 1 : 0);
    return { done, total: 3, left: 3 - done, visible: !s.hidden && done < 3, steps };
  }

  const FOLLOW_UP_CHOICES = [[0, 'Nothing'], [5, '5 min break'], [10, '10 min break'], [15, '15 min break'], [25, '25 min focus'], [30, '30 min follow-up'], [45, '45 min follow-up'], [60, '60 min follow-up']];

  function followUpNote(minutes) {
    const m = Math.floor(num(minutes, 0));
    if (m === 5 || m === 10 || m === 15) return 'Break';
    if (m === 25) return 'Focus';
    return 'Follow-up';
  }

  function followUpPlan(timer) {
    const minutes = clamp(Math.floor(num(timer && timer.followUp, 0)), 0, 240);
    if (minutes < 1) return null;
    return { minutes, durationMs: minutes * 60000, note: followUpNote(minutes) };
  }

  function timerEndsLabel(timer) {
    if (!timer || !timer.running || !timer.endsAt) return '';
    const d = new Date(Number(timer.endsAt));
    if (Number.isNaN(d.getTime())) return '';
    return `ends ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  /* What happens when a timer block ends: start a break, the next round, or finish. */
  function timerFinishStep(timer, now) {
    const t = timer && typeof timer === 'object' ? timer : null;
    const at = Number.isFinite(Number(now)) ? Number(now) : Date.now();
    if (!t) return { action: 'done', followUp: null, at };
    const total = clamp(Math.floor(num(t.repeats, 1)), 1, 20);
    const round = clamp(Math.floor(num(t.repeatIndex, 1)), 1, total);
    const brk = clamp(Math.floor(num(t.repeatBreak, 0)), 0, 60);
    const duration = clamp(num(t.duration, 60000), 1000, 86400000);
    if (t.phase === 'break') {
      if (round < total) return { action: 'round', round: round + 1, total, durationMs: duration, fromBreak: true, at };
      return { action: 'done', followUp: followUpPlan(t), at };
    }
    if (round < total) {
      if (brk > 0) return { action: 'break', round, total, breakMs: brk * 60000, at };
      return { action: 'round', round: round + 1, total, durationMs: duration, fromBreak: false, at };
    }
    return { action: 'done', followUp: followUpPlan(t), at };
  }

  function snapshotTimerForUndo(list, id, now) {
    const items = Array.isArray(list) ? list : [];
    const index = items.findIndex((t) => t && t.id === id);
    if (index < 0) return null;
    const item = items[index];
    const at = Number.isFinite(Number(now)) ? Number(now) : Date.now();
    const left = item.running && item.endsAt ? Math.max(0, Number(item.endsAt) - at) : Math.max(0, Number(item.remaining) || 0);
    let copy = {};
    try {
      copy = JSON.parse(JSON.stringify(item));
    } catch (err) {
      copy = Object.assign({}, item);
    }
    copy.remaining = left;
    copy.endsAt = null;
    copy.fadeArmed = false;
    return { index, item: copy, running: Boolean(item.running) && left > 0 };
  }

  function restoreTimerSnapshot(list, snapshot, now, cap) {
    const items = Array.isArray(list) ? list.slice() : [];
    const limit = Number.isFinite(Number(cap)) && Number(cap) > 0 ? Math.floor(Number(cap)) : 12;
    if (!snapshot || !snapshot.item || items.length >= limit) return null;
    const at = Number.isFinite(Number(now)) ? Number(now) : Date.now();
    let copy = {};
    try {
      copy = JSON.parse(JSON.stringify(snapshot.item));
    } catch (err) {
      copy = Object.assign({}, snapshot.item);
    }
    const left = Math.max(0, Number(copy.remaining) || 0);
    const running = Boolean(snapshot.running) && left > 0;
    copy.running = running;
    copy.endsAt = running ? at + left : null;
    copy.remaining = left;
    const index = clamp(Math.floor(Number(snapshot.index) || 0), 0, items.length);
    items.splice(index, 0, copy);
    return items;
  }

  /* "timer 10 min for tea", "25m study", "1h 30m write report" -> minutes + note. */
  function parseNaturalTimer(text) {
    let s = String(text == null ? '' : text).trim();
    if (!s) return null;
    s = s.replace(/^timer\s+/i, '');
    let minutes = 0;
    let found = false;
    const h = /(\d{1,3})\s*h(?:ours?|rs?)?\b/i.exec(s);
    if (h) {
      minutes += Number(h[1]) * 60;
      s = s.replace(h[0], ' ');
      found = true;
    }
    const m = /(\d{1,4})\s*m(?:in(?:utes?)?)?\b/i.exec(s);
    if (m) {
      minutes += Number(m[1]);
      s = s.replace(m[0], ' ');
      found = true;
    }
    if (!found || !Number.isFinite(minutes) || minutes < 1 || minutes > 1439) return null;
    const note = s.replace(/^\s*for\s+/i, '').replace(/\s+/g, ' ').trim().slice(0, 80);
    return { minutes, durationMs: minutes * 60000, note };
  }

  /* Alarm catch-up: the slot key to ring now, if now is 0..windowMs after the scheduled minute. */
  function alarmDueSlot(alarm, now, windowMs) {
    if (!alarm || !alarm.enabled || typeof alarm.time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(alarm.time)) return null;
    const base = now === undefined ? new Date() : new Date(now);
    if (Number.isNaN(base.getTime())) return null;
    const win = Number.isFinite(Number(windowMs)) ? clamp(Number(windowMs), 0, 3600000) : 180000;
    const parts = alarm.time.split(':').map(Number);
    const days = Array.isArray(alarm.days) ? alarm.days : [];
    for (let offset = 0; offset >= -1; offset -= 1) {
      const day = new Date(base.getFullYear(), base.getMonth(), base.getDate() + offset);
      if (days.length && !days.includes(day.getDay())) continue;
      const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), parts[0], parts[1], 0, 0);
      const late = base.getTime() - at.getTime();
      if (late < 0 || late > win) continue;
      const slot = `${day.getFullYear()}-${day.getMonth()}-${day.getDate()} ${alarm.time}`;
      if (slot !== alarm.lastFired) return slot;
    }
    return null;
  }

  function applyAlarmTime(alarm, value) {
    if (!alarm || typeof alarm !== 'object' || typeof value !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return false;
    /* Saving the same time again must not clear the fired mark and ring twice. */
    if (alarm.time === value) return false;
    alarm.time = value;
    alarm.lastFired = null;
    alarm.fadeSlot = null;
    return true;
  }

  function stopwatchTargetLabel(elapsedMs, targetMs) {
    const target = Number(targetMs);
    if (!Number.isFinite(target) || target <= 0) return '';
    const elapsed = Math.max(0, Number(elapsedMs) || 0);
    const fmt = (ms) => {
      const total = Math.max(0, Math.floor(ms / 1000));
      const minutes = Math.floor(total / 60);
      const seconds = total % 60;
      const hours = Math.floor(minutes / 60);
      return hours > 0 ? `${pad(hours)}:${pad(minutes % 60)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
    };
    const diff = target - elapsed;
    return diff >= 0 ? `${fmt(diff)} left` : `+${fmt(-diff)} over`;
  }

  const MONTH_KEYS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const WEEKDAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

  function parseClockPart(raw) {
    const s = String(raw == null ? '' : raw).trim().toLowerCase();
    if (!s) return { h: 9, m: 0 };
    const m = /^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/.exec(s);
    if (!m) return null;
    let h = Number(m[1]);
    const mi = m[2] === undefined ? 0 : Number(m[2]);
    if (mi > 59) return null;
    const ap = m[3] || '';
    if (ap) {
      if (h < 1 || h > 12) return null;
      if (ap === 'pm' && h < 12) h += 12;
      if (ap === 'am' && h === 12) h = 0;
    } else if (h > 23) return null;
    return { h, m: mi };
  }

  /* "tomorrow 9am", "fri 18:00", "in 3 days", "dec 25 9:30", "2026-12-31 09:00" -> Date or null. */
  function parseNaturalDate(text, now) {
    const src = String(text == null ? '' : text).trim().toLowerCase().replace(/\s+/g, ' ').replace(/^on\s+/, '');
    if (!src) return null;
    const base = now === undefined ? new Date() : new Date(now);
    if (Number.isNaN(base.getTime())) return null;
    const make = (y, mo, d, clock) => {
      const out = new Date(y, mo, d, clock.h, clock.m, 0, 0);
      if (out.getFullYear() !== y || out.getMonth() !== mo || out.getDate() !== d) return null;
      return out;
    };
    let m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ t](\d{1,2}):(\d{2}))?$/.exec(src);
    if (m) {
      const clock = parseClockPart(m[4] !== undefined ? `${m[4]}:${m[5]}` : '');
      if (!clock) return null;
      return make(Number(m[1]), Number(m[2]) - 1, Number(m[3]), clock);
    }
    m = /^(today|tomorrow)(?: (.+))?$/.exec(src);
    if (m) {
      const clock = parseClockPart(m[2] || '');
      if (!clock) return null;
      const day = new Date(base.getFullYear(), base.getMonth(), base.getDate() + (m[1] === 'tomorrow' ? 1 : 0));
      return make(day.getFullYear(), day.getMonth(), day.getDate(), clock);
    }
    m = /^in (\d{1,3}) days?$/.exec(src);
    if (m) {
      const out = new Date(base.getTime());
      out.setDate(out.getDate() + Number(m[1]));
      return out;
    }
    m = /^(sun|mon|tue|wed|thu|fri|sat)[a-z]*(?: (.+))?$/.exec(src);
    if (m) {
      const target = WEEKDAY_KEYS.indexOf(m[1]);
      const clock = parseClockPart(m[2] || '');
      if (target < 0 || !clock) return null;
      let add = (target - base.getDay() + 7) % 7;
      if (add === 0) add = 7;
      const day = new Date(base.getFullYear(), base.getMonth(), base.getDate() + add);
      return make(day.getFullYear(), day.getMonth(), day.getDate(), clock);
    }
    const monthDay = (monKey, dayNum, clockRaw) => {
      const mi = MONTH_KEYS.indexOf(String(monKey).slice(0, 3));
      const dayN = Number(dayNum);
      const clock = parseClockPart(clockRaw || '');
      if (mi < 0 || !clock || dayN < 1 || dayN > 31) return null;
      for (let addYear = 0; addYear <= 1; addYear += 1) {
        const out = make(base.getFullYear() + addYear, mi, dayN, clock);
        if (out && out.getTime() >= base.getTime()) return out;
      }
      return null;
    };
    m = /^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? (\d{1,2})(?: (.+))?$/.exec(src);
    if (m) return monthDay(m[1], m[2], m[3]);
    m = /^(\d{1,2}) (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?(?: (.+))?$/.exec(src);
    if (m) return monthDay(m[2], m[1], m[3]);
    return null;
  }

  /* Lines of "task | YYYY-MM-DD HH:MM | repeat" -> rows plus a skipped-line count. */
  function parseReminderLines(text) {
    const repeatMap = { none: 'none', daily: 'daily', weekly: 'weekly', biweekly: 'biweekly', monthly: 'monthly' };
    const rows = [];
    let skipped = 0;
    String(text == null ? '' : text).split(/\r?\n/).forEach((line) => {
      const raw = line.trim();
      if (!raw) return;
      const parts = raw.split('|').map((part) => part.trim());
      const m = /^(\d{4})-(\d{2})-(\d{2})[ tT](\d{2}):(\d{2})$/.exec(parts[1] || '');
      const label = (parts[0] || '').slice(0, 120);
      const repKey = (parts[2] || 'none').toLowerCase();
      const repeat = Object.prototype.hasOwnProperty.call(repeatMap, repKey) ? repeatMap[repKey] : null;
      if (parts.length < 2 || parts.length > 3 || !label || !m || !repeat) {
        skipped += 1;
        return;
      }
      const y = Number(m[1]);
      const mo = Number(m[2]);
      const d = Number(m[3]);
      const hh = Number(m[4]);
      const mm = Number(m[5]);
      if (mo < 1 || mo > 12 || d < 1 || d > 31 || hh > 23 || mm > 59) {
        skipped += 1;
        return;
      }
      const due = new Date(y, mo - 1, d, hh, mm, 0, 0);
      if (due.getFullYear() !== y || due.getMonth() !== mo - 1 || due.getDate() !== d) {
        skipped += 1;
        return;
      }
      rows.push({ text: label, due: due.toISOString(), repeat });
    });
    return { rows, skipped };
  }

  /* ---------- Notes editing rules ---------- */

  function continueListLine(line) {
    const text = String(line || '');
    const m = /^(\s*)([-*+]|(\d+)[.)])\s+(.*)$/.exec(text);
    if (!m) return null;
    if (!m[4].trim()) return { text: m[1].slice(0, Math.max(0, m[1].length - 2)), caret: null };
    const marker = m[3] ? `${Number(m[3]) + 1}${m[2].slice(-1)}` : m[2];
    return { text: `${text}\n${m[1]}${marker} `, caret: null };
  }

  function indentListLine(line, outdent) {
    const text = String(line || '');
    if (!/^\s*(?:[-*+]|\d+[.)])\s+/.test(text)) return null;
    if (outdent) return text.replace(/^ {1,2}/, '');
    return `  ${text}`;
  }

  function replaceInText(text, find, replacement, options) {
    const source = String(text == null ? '' : text);
    const needle = String(find == null ? '' : find);
    if (!needle) return { text: source, count: 0 };
    const flags = options && options.caseSensitive ? 'g' : 'gi';
    const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    let count = 0;
    const next = source.replace(new RegExp(escaped, flags), () => {
      count += 1;
      return String(replacement == null ? '' : replacement);
    });
    return { text: next, count };
  }

  function noteSelectedWordCount(text) {
    return words(text);
  }

  function tableFromDelimited(text, header = true) {
    const raw = String(text == null ? '' : text).replace(/\r\n?/g, '\n');
    const delim = raw.includes('\t') ? '\t' : ',';
    const rows = [];
    let row = [];
    let cell = '';
    let quoted = false;
    for (let i = 0; i < raw.length; i += 1) {
      const ch = raw.charAt(i);
      if (quoted) {
        if (ch === '"') {
          if (raw.charAt(i + 1) === '"') {
            cell += '"';
            i += 1;
          } else quoted = false;
        } else cell += ch;
      } else if (ch === '"' && cell === '') quoted = true;
      else if (ch === delim) {
        row.push(cell.trim());
        cell = '';
      } else if (ch === '\n') {
        row.push(cell.trim());
        if (row.some((c) => c !== '') || rows.length) rows.push(row);
        row = [];
        cell = '';
      } else cell += ch;
    }
    row.push(cell.trim());
    if (row.some((c) => c !== '') || rows.length) rows.push(row);
    if (!rows.length) return { rows: [], width: 0, markdown: '' };
    const width = Math.max(...rows.map((r) => r.length));
    const padded = rows.map((r) => [...r, ...Array(width - r.length).fill('')]);
    const cellMd = (v) => String(v).replace(/\|/g, '\\|').replace(/\n/g, '<br />');
    const lines = [];
    if (header) {
      lines.push(`| ${padded[0].map(cellMd).join(' | ')} |`);
      lines.push(`| ${padded[0].map(() => '---').join(' | ')} |`);
      padded.slice(1).forEach((r) => lines.push(`| ${r.map(cellMd).join(' | ')} |`));
    } else {
      padded.forEach((r) => lines.push(`| ${r.map(cellMd).join(' | ')} |`));
    }
    return { rows: padded, width, markdown: lines.join('\n') };
  }

  /* ---------- Calculator helpers ---------- */

  const CALC_SIGS = {
    abs: 'abs(x)', avg: 'avg(a, b, ...)', bitand: 'bitand(a, b)', bitor: 'bitor(a, b)', bitxor: 'bitxor(a, b)',
    cbrt: 'cbrt(x)', ceil: 'ceil(x)', clamp: 'clamp(x, low, high)', cos: 'cos(x)', cosd: 'cosd(degrees)',
    cot: 'cot(degrees)', csc: 'csc(degrees)', cube: 'cube(x)', deg: 'deg(radians)', factorial: 'factorial(n)',
    fact: 'fact(n)', fib: 'fib(n)', floor: 'floor(x)', frac: 'frac(x)', gcd: 'gcd(a, b)', hypot: 'hypot(a, b, ...)',
    isprime: 'isprime(n)', lcm: 'lcm(a, b)', log: 'log(x)', log1p: 'log1p(x)', mean: 'mean(a, b, ...)',
    median: 'median(a, b, ...)', mode: 'mode(a, b, ...)', percentile: 'percentile(p, a, b, ...)',
    rad: 'rad(degrees)', recip: 'recip(x)', root: 'root(x, degree)', round: 'round(x, places)',
    rounddown: 'rounddown(x, places)', roundsig: 'roundsig(x, sig)', roundup: 'roundup(x, places)',
    sec: 'sec(degrees)', shl: 'shl(a, bits)', shr: 'shr(a, bits)', sind: 'sind(degrees)', sq: 'sq(x)',
    sqrt: 'sqrt(x)', stddev: 'stddev(a, b, ...)', sumrange: 'sumrange(from, to)', tand: 'tand(degrees)',
    tofixed: 'tofixed(x, places)', variance: 'variance(a, b, ...)',
  };

  function calcSuggestions(input) {
    const text = String(input || '');
    const m = /([a-zA-Z][a-zA-Z0-9_]*)$/.exec(text);
    if (!m) return [];
    const prefix = m[1].toLowerCase();
    return Object.keys(CALC_SIGS)
      .filter((name) => name.startsWith(prefix))
      .sort((a, b) => a.length - b.length || a.localeCompare(b))
      .slice(0, 6)
      .map((name) => ({ name, signature: CALC_SIGS[name], insert: `${name}()` }));
  }

  function baseConvertText(input) {
    const Tools = root && root.Tools;
    if (Tools && typeof Tools.convertBase === 'function') return Tools.convertBase(input);
    return { ok: false, error: 'Calculator is not loaded.' };
  }

  /* ---------- Motion, sliders, colors, contrast ---------- */

  function resolveReducedMotion(pref, osReduced) {
    if (pref === 'reduce' || pref === false) return true;
    if (pref === 'full' || pref === true) return false;
    return Boolean(osReduced);
  }

  function createSliderUndo(initial) {
    const stack = [initial];
    return {
      set(value) {
        if (stack[stack.length - 1] !== value) stack.push(value);
        if (stack.length > 50) stack.shift();
        return stack[stack.length - 1];
      },
      undo() {
        if (stack.length <= 1) return stack[0];
        stack.pop();
        return stack[stack.length - 1];
      },
      canUndo() {
        return stack.length > 1;
      },
      value() {
        return stack[stack.length - 1];
      },
    };
  }

  function hexToRgb(hex) {
    const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(hex || '').trim());
    if (!m) return null;
    let raw = m[1];
    if (raw.length === 3) raw = raw.split('').map((c) => c + c).join('');
    return [parseInt(raw.slice(0, 2), 16), parseInt(raw.slice(2, 4), 16), parseInt(raw.slice(4, 6), 16)];
  }

  function luminance(hex) {
    const rgb = hexToRgb(hex);
    if (!rgb) return null;
    const [r, g, b] = rgb.map((v) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  function contrastRatio(a, b) {
    const l1 = luminance(a);
    const l2 = luminance(b);
    if (l1 === null || l2 === null) return null;
    const hi = Math.max(l1, l2);
    const lo = Math.min(l1, l2);
    return (hi + 0.05) / (lo + 0.05);
  }

  function selectionColors(accent) {
    const lum = luminance(accent);
    if (lum === null) return { background: '#e8ecf1', color: '#070809' };
    return { background: accent, color: lum > 0.179 ? '#070809' : '#ffffff' };
  }

  function themeContrast(theme) {
    const t = theme || {};
    const bg = t.background || '#070809';
    const accent = t.accent || '#e8ecf1';
    const text = t.text || '#e3e6ea';
    const ratio = (a, b) => Math.round((contrastRatio(a, b) || 0) * 10) / 10;
    return {
      text: ratio(text, bg),
      accent: ratio(accent, bg),
      passesAA: ratio(text, bg) >= 4.5 && ratio(accent, bg) >= 3,
      passesAAA: ratio(text, bg) >= 7 && ratio(accent, bg) >= 7,
    };
  }

  function decorateShortcutText(text) {
    const safe = esc(text);
    return safe.replace(/\b(CTRL\+(?:ALT\+|SHIFT\+)?[A-Z0-9]|ALT\+[A-Z0-9]|F(?:9|10|11|12)|ESC)\b/g, '<kbd class="kbd-badge">$1</kbd>');
  }

  /* ---------- CSV / tab strip / grid / graph ---------- */

  function csvCell(value) {
    const text = String(value == null ? '' : value);
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  }

  function variablesCsv(vars) {
    const rows = ['name,value'];
    (Array.isArray(vars) ? vars : []).forEach((v) => rows.push(`${csvCell(v.name)},${csvCell(v.value)}`));
    return rows.join('\n');
  }

  function snapPoint(x, y, grid = 16, enabled = false) {
    const g = clamp(Math.floor(num(grid, 16)), 2, 256);
    const rawX = Math.max(0, num(x, 0));
    const rawY = Math.max(0, num(y, 0));
    if (!enabled) return { x: rawX, y: rawY };
    return { x: Math.round(rawX / g) * g, y: Math.round(rawY / g) * g };
  }

  function tabStripLayout(containerWidth, tabWidths, scale = 1) {
    const total = (Array.isArray(tabWidths) ? tabWidths : []).reduce((sum, w) => sum + num(w, 0), 0) * Math.max(0.5, num(scale, 1));
    const container = Math.max(0, num(containerWidth, 0));
    const overflow = Math.max(0, Math.round(total - container));
    return { total: Math.round(total), overflow, scroll: overflow > 0 };
  }

  const OKABE_ITO = ['#0072B2', '#E69F00', '#CC79A7', '#F0E442', '#56B4E9', '#009E73', '#D55E00', '#000000'];

  function clusterColor(index) {
    const n = Math.abs(Math.floor(num(index, 0)));
    return OKABE_ITO[n % OKABE_ITO.length];
  }

  function webGraphSvg(graph) {
    const g = graph && typeof graph === 'object' ? graph : {};
    const nodes = Array.isArray(g.nodes) ? g.nodes.slice(0, 300) : [];
    const links = Array.isArray(g.links) ? g.links : [];
    const clusters = Array.isArray(g.clusters) ? g.clusters.slice(0, 12) : [];
    const width = 960;
    const height = 640;
    const byId = new Map(nodes.map((n) => [n.id, n]));
    const clusterLabel = (c) => (typeof c === 'string' ? c : String((c && (c.label || c.name || c.title)) || 'Group'));
    /* Passed cluster colours win; pure black is swapped for light grey on the dark canvas. */
    const clusterVisible = (color) => (/^#000000$/i.test(String(color || '')) ? '#9aa3ad' : color);
    const clusterFill = (i) => {
      const c = clusters[i];
      const own = c && typeof c === 'object' && typeof c.color === 'string' && /^#[0-9a-f]{6}$/i.test(c.color) ? c.color : '';
      return clusterVisible(own || clusterColor(i));
    };
    const lines = links
      .map((l) => {
        const a = byId.get(l.from);
        const b = byId.get(l.to);
        if (!a || !b) return '';
        return `<line x1="${Math.round(num(a.x, 0))}" y1="${Math.round(num(a.y, 0))}" x2="${Math.round(num(b.x, 0))}" y2="${Math.round(num(b.y, 0))}" stroke="#8a93a0" stroke-width="1" />`;
      })
      .join('');
    const dots = nodes
      .map((n) => {
        const color = clusterFill(clamp(Math.floor(num(n.cluster, 0)), 0, Math.max(0, clusters.length - 1)));
        const r = clamp(num(n.r, 7), 3, 30);
        return `<circle cx="${Math.round(num(n.x, 0))}" cy="${Math.round(num(n.y, 0))}" r="${r}" fill="${n.color || color}" /><text x="${Math.round(num(n.x, 0)) + r + 3}" y="${Math.round(num(n.y, 0)) + 4}" font-size="12" fill="#e3e6ea">${esc(n.label || n.title || 'Note')}</text>`;
      })
      .join('');
    const legend = clusters
      .map((c, i) => `<g><rect x="16" y="${16 + i * 20}" width="12" height="12" fill="${clusterFill(i)}" /><text x="34" y="${26 + i * 20}" font-size="12" fill="#e3e6ea">${esc(clusterLabel(c))}</text></g>`)
      .join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="Notes web graph"><rect width="${width}" height="${height}" fill="#0b0e12" />${lines}${dots}${legend}</svg>`;
  }

  /* ---------- Checklists ---------- */

  function checklistBoard(list) {
    const zones = (list && Array.isArray(list.zones) ? list.zones : []).map((z) => ({ id: z.id, title: z.title || 'Zone', items: [] }));
    const columns = { todo: [], doing: [], done: [] };
    zones.forEach((z) => columns.todo.push(z));
    (list && Array.isArray(list.items) ? list.items : []).forEach((item) => {
      const state = item.done ? 'done' : item.zone ? 'doing' : 'todo';
      columns[state].push(item);
    });
    return columns;
  }

  /* ---------- Study modules ---------- */

  function parseFlashcards(text) {
    const cards = [];
    const skipped = [];
    String(text || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean).forEach((line) => {
      const parts = line.split('|').map((s) => s.trim());
      if (parts.length >= 2 && parts[0] && parts[1]) cards.push({ front: parts[0].slice(0, 200), back: parts.slice(1).join(' | ').slice(0, 400) });
      else skipped.push(line.slice(0, 80));
    });
    return { cards: cards.slice(0, 300), skipped };
  }

  function flashcardSchedule(cards, rating, index) {
    const days = rating === 'easy' ? 7 : rating === 'good' ? 3 : rating === 'hard' ? 1 : 0;
    return { index: clamp(Math.floor(num(index, 0)), 0, Math.max(0, cards.length - 1)), days, label: days ? `Review in ${days} day${days === 1 ? '' : 's'}` : 'Review again today' };
  }

  function planPomodoro(input) {
    const v = input || {};
    const focus = clamp(Math.round(num(v.focus, 25)), 1, 180);
    const brk = clamp(Math.round(num(v.brk, 5)), 1, 120);
    const cycles = clamp(Math.round(num(v.cycles, 4)), 1, 20);
    const startText = /^([01]\d|2[0-3]):([0-5]\d)$/.test(String(v.start || '')) ? String(v.start) : '09:00';
    const [sh, sm] = startText.split(':').map(Number);
    let cursor = sh * 60 + sm;
    const blocks = [];
    for (let i = 1; i <= cycles; i += 1) {
      const fStart = cursor;
      cursor += focus;
      blocks.push({ type: 'Focus', round: i, start: fStart, end: cursor, minutes: focus });
      if (i < cycles) {
        const bStart = cursor;
        cursor += brk;
        blocks.push({ type: 'Break', round: i, start: bStart, end: cursor, minutes: brk });
      }
    }
    const clock = (mins) => `${pad(Math.floor((mins % 1440) / 60))}:${pad(mins % 60)}`;
    return {
      blocks,
      totalMinutes: cycles * focus + (cycles - 1) * brk,
      end: clock(cursor),
      rows: blocks.map((b) => [`${b.type} ${b.round}`, `${clock(b.start)}–${clock(b.end)} (${b.minutes}m)`]),
    };
  }

  const UNIT_TABLES = {
    length: { m: 1, km: 1000, cm: 0.01, mm: 0.001, mi: 1609.344, ft: 0.3048, in: 0.0254 },
    mass: { g: 1, kg: 1000, mg: 0.001, lb: 453.59237, oz: 28.349523125 },
    temperature: null,
  };

  function convertUnit(category, value, from, to) {
    const cat = Object.prototype.hasOwnProperty.call(UNIT_TABLES, category) ? category : '';
    const f = String(from || '').toLowerCase();
    const t = String(to || '').toLowerCase();
    const n = Number(value);
    if (!cat || !Number.isFinite(n)) return null;
    if (cat === 'temperature') {
      if (!['c', 'f', 'k'].includes(f) || !['c', 'f', 'k'].includes(t)) return null;
      const c = f === 'c' ? n : f === 'f' ? ((n - 32) * 5) / 9 : n - 273.15;
      return t === 'c' ? c : t === 'f' ? (c * 9) / 5 + 32 : c + 273.15;
    }
    const table = UNIT_TABLES[cat];
    if (!Object.prototype.hasOwnProperty.call(table, f) || !Object.prototype.hasOwnProperty.call(table, t)) return null;
    return (n * table[f]) / table[t];
  }

  function weightedGrade(rows) {
    const parts = [];
    let bad = 0;
    (Array.isArray(rows) ? rows : []).forEach((row) => {
      const score = Number(row && row.score);
      const weight = Number(row && row.weight);
      if (!Number.isFinite(score) || !Number.isFinite(weight) || score < 0 || weight <= 0) {
        bad += 1;
        return;
      }
      parts.push({ score, weight });
    });
    if (!parts.length) return { ok: false, error: 'Add at least one score and weight.' };
    const weightTotal = parts.reduce((s, r) => s + r.weight, 0);
    const grade = parts.reduce((s, r) => s + r.score * r.weight, 0) / weightTotal;
    const pct = Math.round(grade * 100) / 100;
    const letter = pct >= 90 ? 'A' : pct >= 80 ? 'B' : pct >= 70 ? 'C' : pct >= 60 ? 'D' : 'F';
    return {
      ok: true,
      grade: pct,
      letter,
      weightTotal,
      warning: Math.abs(weightTotal - 100) > 0.01 ? `Weights add up to ${Math.round(weightTotal * 100) / 100}%, not 100%. The result is scaled.` : '',
      skipped: bad,
    };
  }

  function habitStats(dates, today) {
    const base = parseDay(today) || isoDay(new Date());
    const baseNum = dayNumber(base);
    const days = [...new Set((Array.isArray(dates) ? dates : []).map(parseDay).filter(Boolean))]
      .map(dayNumber)
      .filter((n) => n <= baseNum)
      .sort((a, b) => a - b);
    let best = 0;
    let run = 0;
    let last = null;
    days.forEach((d) => {
      run = last !== null && d - last === 86400000 ? run + 1 : 1;
      best = Math.max(best, run);
      last = d;
    });
    let current = 0;
    let cursor = days.includes(baseNum) ? baseNum : days.includes(baseNum - 86400000) ? baseNum - 86400000 : null;
    while (cursor !== null && days.includes(cursor)) {
      current += 1;
      cursor -= 86400000;
    }
    const last30 = days.filter((d) => d > baseNum - 30 * 86400000 && d <= baseNum).length;
    return { current, best, days: days.length, rate30: Math.round((last30 / 30) * 100) };
  }

  function studyLog(rows) {
    const totals = new Map();
    let bad = 0;
    (Array.isArray(rows) ? rows : []).forEach((row) => {
      const subject = String(row && row.subject || '').trim();
      const mins = Number(row && row.minutes);
      if (!subject || !Number.isFinite(mins) || mins <= 0) {
        bad += 1;
        return;
      }
      totals.set(subject, (totals.get(subject) || 0) + mins);
    });
    const entries = [...totals.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    const total = entries.reduce((s, e) => s + e[1], 0);
    const fmt = (m) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ''}` : `${m}m`);
    return {
      total,
      entries: entries.map(([subject, minutes]) => ({ subject, minutes, pct: total ? Math.round((minutes / total) * 100) : 0 })),
      headline: entries.length ? `${fmt(total)} total · ${entries.length} subject${entries.length === 1 ? '' : 's'} · top: ${entries[0][0]}` : 'No sessions',
      bad,
    };
  }

  function parsePairRows(text) {
    const rows = [];
    let bad = 0;
    String(text || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean).forEach((line) => {
      const parts = line.split('|').map((s) => s.trim());
      if (parts.length < 2 || !parts[0]) {
        bad += 1;
        return;
      }
      rows.push([parts[0], parts.slice(1).join(' | ')]);
    });
    return { rows, bad };
  }

  function shortAuthor(author) {
    const parts = String(author || '').split(',').map((s) => s.trim()).filter(Boolean);
    if (parts.length >= 2) return `${parts[0]}, ${parts.slice(1).map((p) => `${p[0].toUpperCase()}.`).join(' ')}`;
    const list = String(author || '').trim().split(/\s+/).filter(Boolean);
    if (list.length >= 2) return `${list[list.length - 1]}, ${list.slice(0, -1).map((w) => `${w[0].toUpperCase()}.`).join(' ')}`;
    return String(author || '').trim();
  }

  function formatCitation(values) {
    const v = values || {};
    const author = String(v.author || '').trim();
    const year = String(v.year || '').trim() || 'n.d.';
    const title = String(v.title || '').trim() || 'Untitled';
    const source = String(v.source || '').trim();
    const url = String(v.url || '').trim();
    if (!author) return { ok: false, error: 'Add an author first.' };
    const style = String(v.style || 'APA').toUpperCase() === 'MLA' ? 'MLA' : 'APA';
    let reference;
    if (style === 'MLA') {
      reference = `${shortAuthor(author).replace(/\.$/, '')}. "${title}." ${source ? `${source}, ` : ''}${year}${url ? `. ${url}` : ''}.`;
    } else {
      reference = `${shortAuthor(author)} (${year}). ${title}. ${source ? `${source}. ` : ''}${url || ''}`.replace(/\.\s*$/, '') + '.';
    }
    const family = author.includes(',') ? author.split(',')[0].trim() : author.trim().split(/\s+/).pop();
    const inText = style === 'MLA' ? `(${family})` : `(${family}, ${year})`;
    return { ok: true, style, reference, inText };
  }

  function budgetCheck(input) {
    const v = input || {};
    const income = Number(v.income);
    if (!Number.isFinite(income) || income <= 0) return { ok: false, error: 'Enter a positive income.' };
    let planned = 0;
    let bad = 0;
    const rows = [];
    (Array.isArray(v.rows) ? v.rows : []).forEach((row) => {
      const name = String(row && row.name || '').trim();
      const amount = Number(row && row.amount);
      if (!name || !Number.isFinite(amount) || amount < 0) {
        bad += 1;
        return;
      }
      planned += amount;
      rows.push({ name, amount, pct: Math.round((amount / income) * 100) });
    });
    const left = income - planned;
    return {
      ok: true,
      income,
      planned,
      left,
      over: left < 0,
      headline: left >= 0 ? `Left to spend: ${left.toFixed(2)}` : `Over budget by ${(-left).toFixed(2)}`,
      rows: rows.sort((a, b) => b.amount - a.amount),
      bad,
    };
  }

  function inspectBackup(raw) {
    const text = String(raw || '').trim();
    if (!text) return { headline: 'Paste some JSON first', rows: [], warnings: [] };
    let data;
    try {
      data = JSON.parse(text);
    } catch (err) {
      return { headline: 'Not valid JSON', rows: [], warnings: [] };
    }
    if (!data || typeof data !== 'object' || Array.isArray(data)) return { headline: 'JSON is not an overlay backup', rows: [], warnings: [] };
    const state = data.state && typeof data.state === 'object' ? data.state : data;
    const keys = Object.keys(state);
    const counts = {
      notes: Array.isArray(state.notes) ? state.notes.length : 0,
      folders: Array.isArray(state.noteFolders) ? state.noteFolders.length : 0,
      timers: Array.isArray(state.timers) ? state.timers.length : 0,
      alarms: Array.isArray(state.alarms) ? state.alarms.length : 0,
      reminders: Array.isArray(state.reminders) ? state.reminders.length : 0,
      checklists: state.check && Array.isArray(state.check.lists) ? state.check.lists.length : 0,
      calcLines: state.calc && Array.isArray(state.calc.entries) ? state.calc.entries.length : 0,
    };
    const warnings = [];
    if (data.format && data.format !== 'overlay-backup') warnings.push(`format "${data.format}"`);
    if (!data.state) warnings.push('no envelope.state (raw state?)');
    if (keys.some((k) => UNSAFE.has(k))) warnings.push('unsafe key names found');
    return {
      format: data.format || 'raw state',
      version: data.version || 0,
      savedAt: data.savedAt || '',
      counts,
      warnings,
      headline: `${data.format || 'raw state'}${data.version ? ` v${data.version}` : ''} · ${counts.notes} notes, ${counts.timers} timers`,
      rows: Object.keys(counts).map((k) => [k, String(counts[k])]).concat([
        ['Saved at', data.savedAt ? String(data.savedAt).slice(0, 16).replace('T', ' ') : 'not set'],
        ['Warnings', warnings.length ? warnings.join('; ') : 'none'],
      ]),
    };
  }

  const FORMULAS = [
    { id: 'rect', name: 'Area of a rectangle', group: 'Geometry', expr: 'a * b', vars: 'a = width, b = height', sample: { a: 3, b: 4 } },
    { id: 'circle', name: 'Area of a circle', group: 'Geometry', expr: 'pi * r^2', vars: 'r = radius', sample: { r: 2 } },
    { id: 'triangle', name: 'Area of a triangle', group: 'Geometry', expr: '0.5 * b * h', vars: 'b = base, h = height', sample: { b: 6, h: 4 } },
    { id: 'distance', name: 'Distance from speed', group: 'Physics', expr: 's * t', vars: 's = speed, t = time', sample: { s: 50, t: 2 } },
    { id: 'speed', name: 'Speed', group: 'Physics', expr: 'd / t', vars: 'd = distance, t = time', sample: { d: 100, t: 2 } },
    { id: 'density', name: 'Density', group: 'Physics', expr: 'm / v', vars: 'm = mass, v = volume', sample: { m: 10, v: 2 } },
    { id: 'percent', name: 'Percent of a number', group: 'Numbers', expr: 'p / 100 * n', vars: 'p = percent, n = number', sample: { p: 20, n: 50 } },
    { id: 'compound', name: 'Compound amount', group: 'Finance', expr: 'p * (1 + r)^n', vars: 'p = principal, r = rate, n = periods', sample: { p: 100, r: 0.1, n: 2 } },
  ];

  function searchFormulas(query) {
    const q = String(query || '').trim().toLowerCase();
    if (!q) return FORMULAS.slice();
    return FORMULAS.filter((f) => `${f.name} ${f.group} ${f.expr} ${f.vars}`.toLowerCase().includes(q));
  }

  function textTools(text) {
    const src = String(text || '').trim();
    const list = src.match(/\S+/g) || [];
    const chars = src.length;
    const sentences = (src.match(/[.!?]+(?:\s|$)/g) || []).length || (src ? 1 : 0);
    const freq = new Map();
    const stop = new Set(['the', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'is', 'it', 'on', 'for', 'with', 'as', 'at', 'by', 'be', 'this', 'that']);
    list.forEach((word) => {
      const key = word.toLowerCase().replace(/[^a-z0-9'-]/g, '');
      if (!key || stop.has(key)) return;
      freq.set(key, (freq.get(key) || 0) + 1);
    });
    const top = [...freq.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 5);
    return {
      words: list.length,
      chars,
      reading: Math.ceil(list.length / 200),
      sentences,
      avgWords: sentences ? Math.round((list.length / sentences) * 10) / 10 : 0,
      top,
      longest: list.reduce((a, b) => (b.length > a.length ? b : a), ''),
    };
  }

  function readingTime(wordCount) {
    const n = Math.max(0, Math.floor(num(wordCount, 0)));
    return n === 0 ? 0 : Math.ceil(n / 200);
  }

  /* ---------- 2.23 helpers: DND, themes, update skip, focus, bar presets, study, tones ---------- */

  function dndUntil(now, minutes) {
    const mins = clamp(Math.round(num(minutes, 30)), 1, 720);
    const base = Number.isFinite(Number(now)) ? Number(now) : Date.now();
    return base + mins * 60000;
  }

  function dndLeft(until, now) {
    const end = Number(until);
    if (!Number.isFinite(end) || end <= 0) return 0;
    const base = Number.isFinite(Number(now)) ? Number(now) : Date.now();
    return Math.max(0, end - base);
  }

  function dndLabel(until, now) {
    if (dndLeft(until, now) <= 0) return '';
    return `DND ends in ${Math.ceil(dndLeft(until, now) / 60000)} min`;
  }

  const MY_THEME_MAX = 8;
  const themeColor = (value) => (/^#[0-9a-f]{6}$/i.test(String(value || '').trim()) ? String(value).trim().toLowerCase() : '');
  const themeId = (value) => (/^[A-Za-z0-9_-]{1,48}$/.test(String(value || '')) ? String(value) : '');

  function normalizeMyThemes(list) {
    const out = [];
    (Array.isArray(list) ? list : []).forEach((item, index) => {
      if (!item || typeof item !== 'object') return;
      const accent = themeColor(item.accent);
      const background = themeColor(item.background);
      const text = themeColor(item.text);
      if (!accent || !background || !text) return;
      out.push({
        id: themeId(item.id) || `my-${index + 1}`,
        name: String(item.name == null ? 'Theme' : item.name).trim().slice(0, 24) || 'Theme',
        accent,
        background,
        text,
      });
    });
    return out.slice(-MY_THEME_MAX);
  }

  function addMyTheme(list, theme, name) {
    const base = normalizeMyThemes(list);
    const src = theme && typeof theme === 'object' ? theme : {};
    const accent = themeColor(src.accent);
    const background = themeColor(src.background);
    const text = themeColor(src.text);
    if (!accent || !background || !text) return base;
    const label = String(name == null ? '' : name).trim().slice(0, 24) || `Theme ${base.length + 1}`;
    const id = `my-${Date.now().toString(36)}-${base.length + 1}-${Math.random().toString(36).slice(2, 6)}`;
    return base.concat([{ id, name: label, accent, background, text }]).slice(-MY_THEME_MAX);
  }

  function removeMyTheme(list, id) {
    return normalizeMyThemes(list).filter((theme) => theme.id !== id);
  }

  function normalizeSkipVersion(value) {
    const text = String(value == null ? '' : value).trim().replace(/^v/i, '').slice(0, 24);
    return /^\d{1,4}(\.\d{1,4}){0,3}([-+][A-Za-z0-9.-]{1,16})?$/.test(text) ? text : '';
  }

  function shouldSkipUpdate(info, skippedVersion) {
    const s = info && typeof info === 'object' ? info : {};
    const skip = normalizeSkipVersion(skippedVersion);
    const latest = normalizeSkipVersion(s.latest);
    const active = s.state === 'available' || s.state === 'downloaded';
    return Boolean(active && skip && latest && skip === latest);
  }

  function focusAutoDecision(state) {
    const s = state && typeof state === 'object' ? state : {};
    const action = s.action || 'off';
    if (action === 'off') return 'off';
    if (s.paused) return 'wait';
    if (s.fullscreenOther && s.fullscreenAct !== false) return 'act';
    if (s.pointerInside) return 'wait';
    return 'delay';
  }

  function barPresetLayout(current, preset, ids) {
    const valid = new Set(Array.isArray(ids) ? ids : []);
    const cur = current && typeof current === 'object' ? current : {};
    const p = preset && typeof preset === 'object' ? preset : {};
    const shared = root && root.OverlayShared && typeof root.OverlayShared.normalizeDetachedConfig === 'function' ? root.OverlayShared : null;
    const nextDetached = {};
    if (p.detached && typeof p.detached === 'object' && !Array.isArray(p.detached)) {
      Object.keys(p.detached).forEach((id) => {
        if (!valid.has(id) || UNSAFE.has(id)) return;
        nextDetached[id] = shared ? shared.normalizeDetachedConfig(p.detached[id]) : Object.assign({}, p.detached[id] || {});
      });
    }
    const modules = [...new Set((Array.isArray(p.modules) ? p.modules : []).filter((id) => valid.has(id) && !nextDetached[id] && !UNSAFE.has(id)))];
    const close = Object.keys(cur).filter((id) => !nextDetached[id]);
    const open = Object.keys(nextDetached).filter((id) => !cur[id]);
    const update = Object.keys(nextDetached).filter((id) => cur[id]);
    return { modules, detached: nextDetached, close, open, update };
  }

  function pomodoroTimerPlan(input) {
    const plan = planPomodoro(input);
    const focus = plan.blocks.filter((b) => b.type === 'Focus');
    const total = focus.length;
    return focus.map((b, i) => ({ note: `Focus ${i + 1}/${total}`, duration: b.minutes * 60000 }));
  }

  /* The last grade row is the final. It works out the score needed on it. */
  function gradeTargetNeed(rows, targetPct) {
    const list = (Array.isArray(rows) ? rows : [])
      .map((row) => ({ score: Number(row && row.score), weight: Number(row && row.weight) }))
      .filter((row) => Number.isFinite(row.score) && row.score >= 0 && Number.isFinite(row.weight) && row.weight > 0);
    const target = Number(targetPct);
    if (list.length < 2) return { ok: false, error: 'Add at least two rows: your work so far and the final.' };
    if (!Number.isFinite(target) || target < 0 || target > 100) return { ok: false, error: 'Pick a target from 0 to 100%.' };
    const final = list[list.length - 1];
    const done = list.slice(0, -1);
    const earned = done.reduce((sum, row) => sum + row.score * row.weight, 0);
    const totalWeight = done.reduce((sum, row) => sum + row.weight, 0) + final.weight;
    const need = Math.round(((target * totalWeight - earned) / final.weight) * 10) / 10;
    if (need > 100) {
      return { ok: true, possible: false, need, target, finalWeight: final.weight, totalWeight, label: `Not possible: you need ${need} on the final, but the max is 100.` };
    }
    if (need <= 0) {
      return { ok: true, possible: true, need: 0, target, finalWeight: final.weight, totalWeight, label: `You already have enough for ${target}%: 0 on the final still works.` };
    }
    return { ok: true, possible: true, need, target, finalWeight: final.weight, totalWeight, label: `Need ${need} on the final to reach ${target}%.` };
  }

  function replaceToneInList(list, id, draft) {
    const items = Array.isArray(list) ? list.slice() : [];
    const index = items.findIndex((item) => item && item.id === id);
    if (index < 0) return items;
    const src = draft && typeof draft === 'object' ? draft : {};
    const old = items[index];
    const waves = ['sine', 'square', 'triangle', 'sawtooth'];
    const name = String(src.name == null ? '' : src.name).trim().slice(0, 24) || old.name || 'Tone';
    const notes = (Array.isArray(src.notes) ? src.notes : old.notes || []).slice(0, 64).map((n) => (typeof n === 'number' && Number.isFinite(n) ? clamp(n, 20, 20000) : typeof n === 'string' && n !== 'rest' && /^[A-G][4-6]$/.test(n) ? n : 'rest'));
    const speed = clamp(Number(src.speed) || old.speed || 0.2, 0.08, 1);
    const wave = waves.includes(src.wave) ? src.wave : waves.includes(old.wave) ? old.wave : 'sine';
    items[index] = Object.assign({}, old, { name, notes, speed, wave });
    return items;
  }

  function runModule(id, values) {
    const v = values || {};
    if (id === 'flashcards') {
      const parsed = parseFlashcards(v.cards);
      if (!parsed.cards.length) return { headline: 'No cards yet', rows: [], note: 'Add at least one line with a | between the front and the back.' };
      return {
        headline: `${parsed.cards.length} card${parsed.cards.length === 1 ? '' : 's'} ready${parsed.skipped.length ? ` · ${parsed.skipped.length} line skipped` : ''}`,
        rows: parsed.cards.slice(0, 8).map((c, i) => [`Card ${i + 1}`, `${c.front} → ${c.back}`]),
        note: 'Review tomorrow, then 3, 7 and 14 days after each correct answer. Wrong answers come back the same day.',
        cards: parsed.cards,
      };
    }
    if (id === 'pomodoro') {
      const plan = planPomodoro(v);
      return { headline: `${Math.ceil(plan.blocks.length / 2)} focus blocks · ${Math.floor(plan.totalMinutes / 60)}h ${plan.totalMinutes % 60}m · ends ${plan.end}`, rows: plan.rows, note: 'Breaks sit between focus blocks. The last block ends the plan.' };
    }
    if (id === 'unitconvert') {
      const out = convertUnit(v.category, v.value, v.from, v.to);
      if (out === null) return { headline: 'Pick units that match the category', rows: [], note: 'Length, mass and temperature use different units.' };
      const rounded = Math.round(out * 1e6) / 1e6;
      return { headline: `${v.value} ${String(v.from).toUpperCase()} = ${rounded} ${String(v.to).toUpperCase()}`, rows: [['Result', String(rounded)]], note: '' };
    }
    if (id === 'grades') {
      const parsed = parsePairRows(v.rows);
      const rows = parsed.rows.map(([name, rest]) => {
        const [score, weight] = rest.split(/[|,]/).map((s) => Number(s.trim()));
        return { name, score, weight };
      });
      const out = weightedGrade(rows);
      if (!out.ok) return { headline: out.error, rows: [], note: '' };
      return {
        headline: `Weighted grade ${out.grade}% (${out.letter})`,
        rows: rows.map((r) => [r.name, `${r.score} at weight ${r.weight}`]).concat([['Weights', `${Math.round(out.weightTotal * 100) / 100}%`]]),
        note: out.warning || (out.skipped ? `${out.skipped} line skipped.` : 'Weights add up to 100%.'),
      };
    }
    if (id === 'habits') {
      const parsed = parsePairRows(v.rows);
      const byName = new Map();
      parsed.rows.forEach(([name, date]) => {
        if (!byName.has(name)) byName.set(name, []);
        byName.get(name).push(date);
      });
      if (!byName.size) return { headline: 'No habits yet', rows: [], note: 'Use "Habit | YYYY-MM-DD" on each line.' };
      const rows = [...byName.entries()].map(([name, dates]) => {
        const s = habitStats(dates, v.today);
        return [name, `Current streak ${s.current} days · best ${s.best} · last 30 days ${s.rate30}%`];
      });
      return { headline: `${byName.size} habit${byName.size === 1 ? '' : 's'} checked`, rows, note: 'A streak keeps going when today or yesterday is marked.' };
    }
    if (id === 'timetracker') {
      const parsed = parsePairRows(v.rows).rows.map(([subject, rest]) => ({ subject, minutes: Number(rest.split('|')[0]) }));
      const out = studyLog(parsed);
      return { headline: out.headline, rows: out.entries.map((e) => [e.subject, `${e.minutes}m (${e.pct}%)`]), note: out.bad ? `${out.bad} line skipped.` : 'Use "Subject | minutes".' };
    }
    if (id === 'citations') {
      const out = formatCitation(v);
      if (!out.ok) return { headline: out.error, rows: [], note: 'Use "Last, First" for the author.' };
      return { headline: `${out.style} reference ready`, rows: [['Reference', out.reference], ['In-text', out.inText]], note: 'Check the exact edition rules for edited books or more than two authors before you submit.' };
    }
    if (id === 'budget') {
      const parsed = parsePairRows(v.rows);
      const out = budgetCheck({ income: v.income, rows: parsed.rows.map(([name, rest]) => ({ name, amount: Number(rest.split('|')[0]) })) });
      if (!out.ok) return { headline: out.error, rows: [], note: '' };
      return { headline: out.headline, rows: out.rows.map((r) => [r.name, `${r.amount.toFixed(2)} (${r.pct}%)`]).concat([['Planned', out.planned.toFixed(2)], ['Income', out.income.toFixed(2)]]), note: parsed.bad || out.bad ? 'Some lines could not be read.' : 'Use "Category | amount".' };
    }
    if (id === 'backupdoctor') {
      const out = inspectBackup(v.json);
      return { headline: out.headline, rows: out.rows || [], note: out.warnings && out.warnings.length ? `Warnings: ${out.warnings.join('; ')}. Import validation still runs on the real file.` : 'Looks like a normal backup envelope.' };
    }
    if (id === 'formulas') {
      const found = searchFormulas(v.query);
      if (!found.length) return { headline: `No formula matches "${String(v.query || '').trim()}"`, rows: [], note: '' };
      return { headline: `${found.length} formula${found.length === 1 ? '' : 's'} found`, rows: found.map((f) => [f.name, `${f.expr} · ${f.vars}`]), note: 'Paste the expression into Calc and replace the letters with values.', formulas: found };
    }
    if (id === 'texttools') {
      const out = textTools(v.text);
      return {
        headline: `${out.words} words · ${out.chars} characters · ~${out.reading} min read`,
        rows: [['Sentences', String(out.sentences)], ['Avg words / sentence', String(out.avgWords)], ['Top words', out.top.map((t) => `${t[0]} (${t[1]})`).join(', ') || 'none'], ['Longest word', out.longest]],
        note: '',
      };
    }
    return { headline: 'Unknown tool', rows: [], note: '' };
  }

  /* Plain text for the Update panel in Settings. */
  function safeVersion(value) {
    const text = String(value == null ? '' : value).trim();
    return /^[0-9A-Za-z][0-9A-Za-z.+-]{0,31}$/.test(text) ? text : '';
  }

  function updateStatusText(info, fallbackVersion) {
    const s = info && typeof info === 'object' ? info : {};
    const current = safeVersion(s.current) || safeVersion(fallbackVersion);
    const latest = safeVersion(s.latest);
    const pct = Math.max(0, Math.min(100, Math.round(Number(s.percent) || 0)));
    switch (s.state) {
      case 'checking':
        return 'Checking GitHub for a new version…';
      case 'available':
        return `${latest ? `Overlay ${latest}` : 'A new version'} is ready to download. You have ${current || 'an older version'}.`;
      case 'downloading':
        return `Downloading update… ${pct}%`;
      case 'downloaded':
        return `${latest ? `Overlay ${latest}` : 'The update'} is ready. Restart Overlay to finish.`;
      case 'latest':
        return `You have the newest version${current ? ` (${current})` : ''}.`;
      case 'error':
        if (s.phase === 'download') {
          return `The download did not finish${latest ? ` for ${latest}` : ''}. Check your internet connection, then press Retry download.`;
        }
        return 'Could not check for updates now. Check your internet connection and try again.';
      case 'disabled': {
        const why = String(s.message || '');
        if (why === 'portable') return 'The portable app does not update itself. Get a new installer from the Releases page.';
        if (why === 'missing') return 'The updater is not part of this build. Install the latest version from the Releases page.';
        return 'Updates work in the installed desktop app only.';
      }
      default:
        return current ? `Overlay ${current}. Check GitHub for a newer version.` : 'Check GitHub for a newer version.';
    }
  }

  /* Clean an update status payload from the main process. */
  const UPDATE_STATES = ['idle', 'checking', 'available', 'downloading', 'downloaded', 'latest', 'error', 'disabled'];

  function normalizeUpdateInfo(raw, fallbackVersion) {
    const s = raw && typeof raw === 'object' ? raw : {};
    const state = UPDATE_STATES.includes(s.state) ? s.state : 'idle';
    const message = String(s.message == null ? '' : s.message).replace(/\s+/g, ' ').trim().slice(0, 180);
    return {
      state,
      current: safeVersion(s.current) || safeVersion(fallbackVersion),
      latest: safeVersion(s.latest),
      percent: Math.max(0, Math.min(100, Math.round(Number(s.percent) || 0))),
      message,
    };
  }

  /* One line for the update log when the state changes (or a new version shows up). */
  function updateLogLine(prev, next) {
    const a = prev && typeof prev === 'object' ? prev : {};
    const b = next && typeof next === 'object' ? next : {};
    const from = String(a.state || '');
    const to = String(b.state || '');
    const latest = safeVersion(b.latest);
    const current = safeVersion(b.current);
    if (!to) return '';
    if (to === from) {
      if (to === 'available' && latest && latest !== safeVersion(a.latest)) return `Version ${latest} is available.`;
      return '';
    }
    if (to === 'checking') return 'Checking GitHub for updates.';
    if (to === 'available') return latest ? `Version ${latest} is available.` : 'A new version is available.';
    if (to === 'latest') return `Up to date${current ? ` (${current})` : ''}.`;
    if (to === 'downloading') return latest ? `Download started for ${latest}.` : 'Download started.';
    if (to === 'downloaded') return `${latest ? `Version ${latest} downloaded.` : 'Update downloaded.'} Ready to install.`;
    if (to === 'error') {
      const detail = String(b.message || 'unknown error').slice(0, 120);
      return b.phase === 'download' ? `Download failed: ${detail}` : `Update error: ${detail}`;
    }
    if (to === 'disabled') {
      const why = String(b.message || '');
      const label = why === 'portable' ? 'portable app' : why === 'missing' ? 'updater missing' : why === 'dev' ? 'app not installed' : '';
      return label ? `Updates are off (${label}).` : '';
    }
    return '';
  }

  /* Hand-drawn SCP-style icons for the Study tab and the sound button. */
  const ICON_SVG = {
    flashcards: '<rect x="3.6" y="6.6" width="12" height="13.6" rx="1.6" transform="rotate(-7 9.6 13.4)"/><rect x="8" y="3.8" width="12.2" height="13.8" rx="1.6"/><path d="M10.6 7.6h7M10.6 10.4h4.8M6.4 11.6h5.4M6.8 14.6h4.2"/>',
    pomodoro: '<circle cx="12" cy="13.6" r="7"/><path d="M12 9.8v3.8l2.6 1.8M9.6 3.4h4.8M12 3.4v3.2M17.4 6.6l1.5-1.5"/>',
    timetracker: '<circle cx="8.6" cy="8.2" r="4.6"/><path d="M8.6 5.6v2.6l1.7 1.2"/><rect x="13.2" y="4" width="7.4" height="16.4" rx="1.3"/><path d="M15.2 7.6h3.4M15.2 10.6h3.4M15.2 13.6h2.2"/>',
    grades: '<path d="M12 3.6v16.8M7.6 20.4h8.8M4.8 7.2h14.4M4.8 7.2L2.5 12.2a2.5 2.5 0 0 0 4.6 0zM19.2 7.2l-2.3 5a2.5 2.5 0 0 0 4.6 0z"/><circle cx="12" cy="7.2" r="1"/>',
    habits: '<path d="M4.8 5.8v12.4M8.8 5.8v12.4M12.8 5.8v12.4M16.8 5.8v12.4M3.2 16.6l15-9.8"/>',
    formulas: '<path d="M17.8 5.4H6.2l5.4 6.6-5.4 6.8h11.8M14.6 18.8h3.4M14.6 5.4h3.4"/>',
    backupdoctor: '<path d="M12 3.2l7.2 2.6v5.8c0 4.3-2.9 7.4-7.2 9-4.3-1.6-7.2-4.7-7.2-9V5.8zM12 8.4v6.6M8.7 11.7h6.6"/>',
    citations: '<path d="M12 6.5C9.7 5 6.8 4.8 3.8 5.3v12.4c3-.5 5.9-.2 8.2 1.2 2.3-1.4 5.2-1.7 8.2-1.2V5.3c-3-.5-5.9-.3-8.2 1.2zM12 6.5v12.4M6.6 8.9c1.3-.1 2.3 0 3.3.4M6.6 12c1.3-.1 2.3 0 3.3.4M14.1 9.3c1-.4 2-.5 3.3-.4M14.1 12.4c1-.4 2-.5 3.3-.4"/>',
    unitconvert: '<path d="M2.8 8.2h18.4v7.6H2.8zM6 8.2v3.2M9.2 8.2v4.4M12.4 8.2v3.2M15.6 8.2v4.4M18.8 8.2v3.2"/>',
    budget: '<ellipse cx="9" cy="7" rx="5.2" ry="2.6"/><path d="M3.8 7v3.2c0 1.4 2.3 2.6 5.2 2.6s5.2-1.2 5.2-2.6V7M3.8 10.2V13.4c0 1.4 2.3 2.6 5.2 2.6 1 0 2-.1 2.8-.4"/><circle cx="16.4" cy="16.2" r="3.9"/><path d="M16.4 14.4v3.6M15 15.2h2.2M14.8 17.6h3.2"/>',
    texttools: '<path d="M4 5.4h12.4M4 9.4h9.2M4 13.4h6.4M15 20.4l-1.4-4.2 5.4-9.2 2.6 2.2-5.3 9.8zM18.8 7l2.6 2.2"/>',
    bell: '<path d="M6 16.4V11a6 6 0 0 1 12 0v5.4l1.6 1.9H4.4zM10 20.4a2.2 2.2 0 0 0 4 0M12 3.2v1.8"/>',
    bellOff: '<path d="M6 16.4V11a6 6 0 0 1 9.3-5M18 9.8v6.6l1.6 1.9H8.4M10 20.4a2.2 2.2 0 0 0 4 0M4 4l16 16"/>',
    checklist: '<rect x="3.6" y="3.8" width="16.8" height="16.8" rx="2.2"/><path d="M7.6 12.4l3 3 5.8-6.4"/>',
    tree: '<circle cx="5.6" cy="6.2" r="2.2"/><circle cx="5.6" cy="17.8" r="2.2"/><circle cx="18.2" cy="12" r="2.2"/><path d="M7.8 6.2h3.4a2 2 0 0 1 2 2v1.6M7.8 17.8h3.4a2 2 0 0 0 2-2v-1.6"/>',
  };

  const ICON_EMOJI = {
    flashcards: '🃏', pomodoro: '🍅', timetracker: '⏱️', grades: '📊', habits: '🔥', formulas: '🧮',
    backupdoctor: '🩺', citations: '📚', unitconvert: '📐', budget: '💷', texttools: '🔤', bell: '🔔', bellOff: '🔕', checklist: '☑', tree: '⛓',
  };

  function iconHtml(id, drawn, fallback) {
    const key = String(id || '');
    const svg = ICON_SVG[key];
    if (drawn !== false && svg) {
      return `<svg class="ov-ico" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${svg}</svg>`;
    }
    return esc(ICON_EMOJI[key] || fallback || '');
  }

  const MODULES = [
    { id: 'flashcards', name: 'Flashcards', icon: '🃏', group: 'Study', summary: 'Turn "front | back" lines into a quick recall deck.', inputs: [{ key: 'cards', label: 'Cards (one per line: front | back)', type: 'textarea', value: 'What is the scanner for? | Finding weak points\nWhen does the boss enrage? | At 30% HP' }] },
    { id: 'pomodoro', name: 'Pomodoro planner', icon: '🍅', group: 'Study', summary: 'Plan focus and break blocks from a start time.', inputs: [{ key: 'start', label: 'Start time', type: 'text', value: '09:00' }, { key: 'focus', label: 'Focus minutes', type: 'number', value: 25 }, { key: 'brk', label: 'Break minutes', type: 'number', value: 5 }, { key: 'cycles', label: 'Cycles', type: 'number', value: 4 }] },
    { id: 'timetracker', name: 'Study time log', icon: '⏱️', group: 'Study', summary: 'Totals minutes per subject.', inputs: [{ key: 'rows', label: 'Sessions (subject | minutes)', type: 'textarea', value: 'Math | 30\nBiology | 45\nMath | 30' }] },
    { id: 'grades', name: 'Weighted grade', icon: '📊', group: 'Study', summary: 'Works out weighted course marks.', inputs: [{ key: 'rows', label: 'Rows (name | score | weight)', type: 'textarea', value: 'Homework | 80 | 50\nExam | 90 | 50' }] },
    { id: 'habits', name: 'Habit streak', icon: '🔥', group: 'Study', summary: 'Shows current and best streaks from done dates.', inputs: [{ key: 'rows', label: 'Rows (habit | YYYY-MM-DD)', type: 'textarea', value: 'Reading | 2026-12-16\nReading | 2026-12-17\nReading | 2026-12-18' }, { key: 'today', label: 'Today (optional)', type: 'text', value: '2026-12-19' }] },
    { id: 'formulas', name: 'Formula lookup', icon: '🧮', group: 'Study', summary: 'Search eight common formulas and send one to Calc.', inputs: [{ key: 'query', label: 'Search formulas', type: 'text', value: 'area' }] },
    { id: 'backupdoctor', name: 'Backup doctor', icon: '🩺', group: 'Study', summary: 'Checks backup JSON before a restore.', inputs: [{ key: 'json', label: 'Paste backup / export JSON', type: 'textarea', value: '{"format":"overlay-backup","version":1,"state":{"notes":[{"id":"n1","title":"Boss Guide"}]}}' }] },
    { id: 'citations', name: 'Citation formatter', icon: '📚', group: 'Study', summary: 'Formats APA or MLA references.', inputs: [{ key: 'style', label: 'Style', type: 'select', value: 'APA', options: [['APA', 'APA 7'], ['MLA', 'MLA 9']] }, { key: 'author', label: 'Author (Last, First)', type: 'text', value: 'Doe, Jane' }, { key: 'year', label: 'Year', type: 'text', value: '2024' }, { key: 'title', label: 'Title', type: 'text', value: 'Study habits that stick' }, { key: 'source', label: 'Publisher or journal', type: 'text', value: 'Overlay Press' }, { key: 'url', label: 'URL (optional)', type: 'text', value: 'https://example.com/study' }] },
    { id: 'unitconvert', name: 'Unit converter', icon: '📐', group: 'Study', summary: 'Length, mass and temperature conversions.', inputs: [{ key: 'category', label: 'Category', type: 'select', value: 'length', options: [['length', 'Length'], ['mass', 'Mass'], ['temperature', 'Temperature']] }, { key: 'value', label: 'Value', type: 'number', value: 5 }, { key: 'from', label: 'From unit', type: 'text', value: 'km' }, { key: 'to', label: 'To unit', type: 'text', value: 'mi' }] },
    { id: 'budget', name: 'Monthly budget', icon: '💷', group: 'Study', summary: 'Compares income and planned spending.', inputs: [{ key: 'income', label: 'Income', type: 'number', value: 1500 }, { key: 'rows', label: 'Spending (category | amount)', type: 'textarea', value: 'Rent | 700\nFood | 350\nTransport | 100' }] },
    { id: 'texttools', name: 'Text tools', icon: '🔤', group: 'Study', summary: 'Word count, reading time and top words.', inputs: [{ key: 'text', label: 'Text', type: 'textarea', value: 'The scanner finds weak points.' }] },
  ];

  return {
    UNSAFE,
    esc,
    words,
    isoDay,
    parseDay,
    resolveDateTokens,
    formatNoteDate,
    blockMediaIds,
    mediaIdFor,
    moduleHasActivity,
    coverThumbnail,
    moveBlock,
    backlinks,
    noteHashtags,
    noteTemplate,
    noteWordProgress,
    noteMarkdownPlain,
    notesPlainText,
    stripBasicMarks,
    exactDuplicateNotes,
    dataHealth,
    searchAll,
    folderDescendants,
    setFolderLocks,
    duplicateFolder,
    moveFolder,
    siblingFolders,
    reorderNoteIds,
    TRASH_DAYS,
    TRASH_LIMIT,
    normalizeTrash,
    addTrash,
    restoreTrash,
    purgeTrash,
    fuzzyPositions,
    paletteSearch,
    parseQuickCapture,
    sanitizeSettingsImport,
    settingsOnly,
    humanSize,
    backupAgeLabel,
    updateStatusText,
    normalizeUpdateInfo,
    updateLogLine,
    ICON_SVG,
    ICON_EMOJI,
    iconHtml,
    diagnosticsText,
    statsCsv,
    activitySparkline,
    dayStreak,
    notesPerFolder,
    filterReminders,
    reminderFilterVisible,
    reminderDayBadges,
    nextEventLabel,
    dueReminderCount,
    createAlertDedupe,
    inQuietHours,
    nextAlarmLabel,
    redAlertTimes,
    timerRepeatLabel,
    parseSavedState,
    corruptStateCopyName,
    corruptStateCopy,
    normalizeQuickStart,
    quickStartProgress,
    FOLLOW_UP_CHOICES,
    followUpNote,
    followUpPlan,
    timerEndsLabel,
    timerFinishStep,
    snapshotTimerForUndo,
    restoreTimerSnapshot,
    parseNaturalTimer,
    alarmDueSlot,
    applyAlarmTime,
    stopwatchTargetLabel,
    parseNaturalDate,
    parseReminderLines,
    addCustomPreset,
    lapSummary,
    continueListLine,
    indentListLine,
    replaceInText,
    noteSelectedWordCount,
    tableFromDelimited,
    CALC_SIGS,
    calcSuggestions,
    baseConvertText,
    resolveReducedMotion,
    createSliderUndo,
    contrastRatio,
    selectionColors,
    themeContrast,
    decorateShortcutText,
    csvCell,
    variablesCsv,
    snapPoint,
    tabStripLayout,
    OKABE_ITO,
    clusterColor,
    webGraphSvg,
    checklistBoard,
    parseFlashcards,
    flashcardSchedule,
    planPomodoro,
    convertUnit,
    weightedGrade,
    habitStats,
    studyLog,
    parsePairRows,
    formatCitation,
    budgetCheck,
    inspectBackup,
    FORMULAS,
    searchFormulas,
    textTools,
    readingTime,
    runModule,
    MODULES,
    dndUntil,
    dndLeft,
    dndLabel,
    MY_THEME_MAX,
    normalizeMyThemes,
    addMyTheme,
    removeMyTheme,
    normalizeSkipVersion,
    shouldSkipUpdate,
    focusAutoDecision,
    barPresetLayout,
    pomodoroTimerPlan,
    gradeTargetNeed,
    replaceToneInList,
  };
});
