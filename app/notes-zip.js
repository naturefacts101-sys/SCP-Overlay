'use strict';

/* ZIP writer and portable Notes bundle planner. No dependencies.
   A bundle holds one Markdown file per note, folder index pages (index.md),
   images/drawings in assets/, and relative links between all of them. */

(function (root, notesMd, factory) {
  let md = notesMd;
  if (!md && typeof require === 'function') {
    try {
      md = require('./notes-md.js');
    } catch (err) {
      md = null;
    }
  }
  const api = factory(md);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.OverlayZip = api;
})(typeof window !== 'undefined' ? window : null, typeof window !== 'undefined' && window.NotesMd ? window.NotesMd : null, function (Md) {
  const CRC_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n += 1) {
      let c = n;
      for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c >>> 0;
    }
    return table;
  })();

  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i += 1) c = CRC_TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  function utf8(text) {
    const value = String(text == null ? '' : text);
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(value);
    const buf = Buffer.from(value, 'utf8');
    return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
  }

  function concatBytes(parts) {
    const chunks = parts.map((part) => (part instanceof Uint8Array ? part : new Uint8Array(part || [])));
    let total = 0;
    chunks.forEach((chunk) => {
      total += chunk.length;
    });
    const out = new Uint8Array(total);
    let at = 0;
    chunks.forEach((chunk) => {
      out.set(chunk, at);
      at += chunk.length;
    });
    return out;
  }

  function bytesToBase64(bytes) {
    const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
    if (typeof Buffer !== 'undefined') return Buffer.from(data.buffer, data.byteOffset, data.byteLength).toString('base64');
    let binary = '';
    const step = 0x8000;
    for (let i = 0; i < data.length; i += step) binary += String.fromCharCode.apply(null, data.subarray(i, i + step));
    return btoa(binary);
  }

  function base64ToBytes(text) {
    const clean = String(text || '').replace(/\s+/g, '');
    if (typeof Buffer !== 'undefined') return new Uint8Array(Buffer.from(clean, 'base64'));
    const binary = atob(clean);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i) & 255;
    return out;
  }

  function dataUrlParts(dataUrl) {
    const m = /^data:(image\/(png|jpeg|webp|gif));base64,([A-Za-z0-9+/=\s]+)$/i.exec(String(dataUrl || ''));
    if (!m) return null;
    const kind = m[2].toLowerCase();
    return { bytes: base64ToBytes(m[3]), ext: kind === 'jpeg' ? 'jpg' : kind, mime: m[1].toLowerCase() };
  }

  function dosDateTime(date) {
    const d = date instanceof Date && Number.isFinite(date.getTime()) ? date : new Date();
    const year = Math.max(1980, d.getFullYear());
    const time = ((d.getHours() & 31) << 11) | ((d.getMinutes() & 63) << 5) | (Math.floor(d.getSeconds() / 2) & 31);
    const day = (((year - 1980) & 127) << 9) | (((d.getMonth() + 1) & 15) << 5) | (d.getDate() & 31);
    return { time, day };
  }

  /* FNV-1a pair used as a short stable content key for image files. */
  function hashBytes(bytes) {
    const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
    let a = 0x811c9dc5;
    let b = 0x9e3779b9;
    for (let i = 0; i < data.length; i += 1) {
      a = Math.imul(a ^ data[i], 0x01000193) >>> 0;
      b = Math.imul(b ^ data[i] ^ ((i * 31) & 255), 0x85ebca6b) >>> 0;
    }
    return a.toString(16).padStart(8, '0') + b.toString(16).padStart(8, '0');
  }

  /* Build a ZIP from prepared payloads. Store (method 0) is the default;
     each item can carry a deflate-raw payload (method 8). */
  function buildZip(list, opts, packed) {
    if (list.length > 60000) throw new Error('Too many files for one ZIP.');
    const { time, day } = dosDateTime(opts && opts.date);
    const seen = new Set();
    const parts = [];
    const central = [];
    let offset = 0;
    list.forEach((entry, index) => {
      const name = String((entry && entry.name) || '')
        .replace(/\\/g, '/')
        .replace(/^\/+|\/+$/g, '');
      if (!name || name.split('/').includes('..') || name.startsWith('/')) throw new Error('Bad file path in ZIP.');
      const key = name.toLowerCase();
      if (seen.has(key)) throw new Error('Duplicate file name in ZIP.');
      seen.add(key);
      let data = entry.data;
      if (typeof data === 'string') data = utf8(data);
      else if (!(data instanceof Uint8Array)) data = new Uint8Array(data || []);
      if (data.length > 0xfffffff0) throw new Error('File is too big for this ZIP writer.');
      const compressed = packed && packed.get(index);
      const method = compressed ? 8 : 0;
      const payload = compressed || data;
      const nameBytes = utf8(name);
      const sum = crc32(data);
      const local = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(local.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true);
      lv.setUint16(8, method, true);
      lv.setUint16(10, time, true);
      lv.setUint16(12, day, true);
      lv.setUint32(14, sum, true);
      lv.setUint32(18, payload.length, true);
      lv.setUint32(22, data.length, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      local.set(nameBytes, 30);
      parts.push(local, payload);
      const cen = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(cen.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, method, true);
      cv.setUint16(12, time, true);
      cv.setUint16(14, day, true);
      cv.setUint32(16, sum, true);
      cv.setUint32(20, payload.length, true);
      cv.setUint32(24, data.length, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      cen.set(nameBytes, 46);
      central.push(cen);
      offset += local.length + payload.length;
    });
    let centralSize = 0;
    central.forEach((cen) => {
      centralSize += cen.length;
    });
    if (offset + centralSize > 0xfffffff0) throw new Error('Export is too big for this ZIP writer.');
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, list.length, true);
    ev.setUint16(10, list.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);
    return concatBytes(parts.concat(central, [eocd]));
  }

  /* Store-only ZIP (method 0). Every common unzip tool opens it. */
  function createZip(entries, opts) {
    return buildZip(Array.isArray(entries) ? entries : [], opts, null);
  }

  async function deflateRawBytes(bytes) {
    if (typeof CompressionStream === 'function') {
      try {
        const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'));
        return new Uint8Array(await new Response(stream).arrayBuffer());
      } catch (err) {
        /* fall through to the Node helper or store */
      }
    }
    if (typeof require === 'function') {
      try {
        const zlib = require('zlib');
        return new Uint8Array(zlib.deflateRawSync(Buffer.from(bytes)));
      } catch (err) {
        return null;
      }
    }
    return null;
  }

  /* Compress text and image entries with deflate-raw. Any entry that gets
     bigger, or any environment without deflate, stays stored (method 0). */
  async function createZipAsync(entries, opts) {
    const list = Array.isArray(entries) ? entries : [];
    const packed = new Map();
    for (let i = 0; i < list.length; i += 1) {
      const entry = list[i];
      const name = String((entry && entry.name) || '');
      let data = entry && entry.data;
      if (typeof data === 'string') data = utf8(data);
      else if (!(data instanceof Uint8Array)) data = new Uint8Array(data || []);
      if (!data.length || /\.(png|jpe?g|webp|gif|zip)$/i.test(name)) continue;
      const zip = await deflateRawBytes(data);
      if (zip && zip.length < data.length) packed.set(i, zip);
    }
    return buildZip(list, opts, packed.size ? packed : null);
  }

  /* ---------- Portable bundle planner ---------- */

  /* Windows reserves these device names with any extension (CON.md, AUX/ ...). */
  function reservedName(text) {
    return /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(String(text || ''));
  }

  function safeSeg(text, fallback) {
    const clean = String(text == null ? '' : text)
      .replace(/[\\/:*?"<>|#%\u0000-\u001f]+/g, '-')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/^[.\s-]+|[.\s-]+$/g, '')
      .slice(0, 60)
      .trim()
      .replace(/[.\s-]+$/g, '');
    const name = clean || fallback;
    return reservedName(name) ? '_' + name : name;
  }

  function safeExportBase(text, fallback) {
    const clean = String(text || '')
      .replace(/[^A-Za-z0-9._-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60);
    const name = clean || fallback;
    return reservedName(name) ? '_' + name : name;
  }

  function uniqueName(base, used, ext) {
    const suffix = ext || '';
    let name = `${base}${suffix}`;
    let n = 2;
    while (used.has(name.toLowerCase())) {
      name = `${base}-${n}${suffix}`;
      n += 1;
    }
    used.add(name.toLowerCase());
    return name;
  }

  function encodeRel(path) {
    return String(path || '')
      .split('/')
      .map((seg) => encodeURIComponent(seg).replace(/\(/g, '%28').replace(/\)/g, '%29'))
      .join('/');
  }

  function relFrom(sourceDir, targetPath) {
    const src = String(sourceDir || '')
      .split('/')
      .filter(Boolean);
    const tgt = String(targetPath || '')
      .split('/')
      .filter(Boolean);
    let common = 0;
    while (common < src.length && common < tgt.length - 1 && src[common] === tgt[common]) common += 1;
    const up = src.length - common;
    return `${'../'.repeat(up)}${tgt.slice(common).join('/')}`;
  }

  function escapeMdText(text) {
    return String(text == null ? '' : text).replace(/([\\`*_{}[\]()#+.!|~=<>-])/g, '\\$1');
  }

  function titleOf(note) {
    if (!note) return 'Untitled note';
    if (note.title && String(note.title).trim()) return String(note.title).trim();
    let body = '';
    try {
      body = Md.blocksToMarkdown(note.blocks, () => '');
    } catch (err) {
      body = '';
    }
    const derived = Md.deriveTitle(body);
    return derived || 'Untitled note';
  }

  function noteSnippetText(note) {
    let body = '';
    try {
      body = Md.blocksToMarkdown(note.blocks, () => '');
    } catch (err) {
      body = '';
    }
    return Md.plainText(body).slice(0, 140) || 'Empty note';
  }

  function collectMarkers(note) {
    const ids = new Set();
    const walk = (blocks, depth) => {
      if (!Array.isArray(blocks) || depth > 8) return;
      blocks.forEach((block) => {
        if (!block || typeof block !== 'object') return;
        if (block.type === 'marker') ids.add(block.id);
        else if (block.type === 'zone') walk(block.blocks, depth + 1);
        else if (block.type === 'row' && Array.isArray(block.columns)) block.columns.forEach((col) => walk(col && col.blocks, depth + 1));
      });
    };
    walk(note && note.blocks, 0);
    return ids;
  }

  function collectMediaIds(notes) {
    const ids = new Set();
    const addText = (text) => {
      const re = /overlay:media\/([A-Za-z0-9_-]{1,64})/g;
      let m;
      while ((m = re.exec(String(text || '')))) ids.add(m[1]);
    };
    const walk = (blocks, depth) => {
      if (!Array.isArray(blocks) || depth > 8) return;
      blocks.forEach((block) => {
        if (!block || typeof block !== 'object') return;
        if (block.type === 'image') {
          if (block.mediaId) ids.add(block.mediaId);
          if (block.drawId) ids.add(block.drawId);
        } else if (block.type === 'drawing' && block.mediaId) ids.add(block.mediaId);
        else if (block.type === 'text') addText(block.text);
        else if (block.type === 'zone') walk(block.blocks, depth + 1);
        else if (block.type === 'row' && Array.isArray(block.columns)) block.columns.forEach((col) => walk(col && col.blocks, depth + 1));
      });
    };
    (Array.isArray(notes) ? notes : []).forEach((note) => walk(note && note.blocks, 0));
    return ids;
  }

  function noteOrder(a, b) {
    return (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
  }

  /* Build the list of files for a ZIP export.
     opts: { scope: 'all' | 'folder' | 'note', folderId, noteId, date, media, countInName }
     Returns { fileName, entries, count, lines, summary }. */
  function planNotesZip(notes, folders, opts) {
    if (!Md) throw new Error('The Markdown engine is not loaded.');
    const options = opts && typeof opts === 'object' ? opts : {};
    const scope = ['all', 'folder', 'note'].includes(options.scope) ? options.scope : 'all';
    const date = String(options.date || new Date().toISOString().slice(0, 10));
    const media = options.media && typeof options.media === 'object' ? options.media : {};
    const noteListAll = (Array.isArray(notes) ? notes : []).filter((n) => n && typeof n === 'object' && n.id);
    const folderListAll = (Array.isArray(folders) ? folders : []).filter((f) => f && typeof f === 'object' && f.id);
    const byId = new Map(folderListAll.map((f) => [f.id, f]));
    const isInside = (rootId, folderId) => {
      let cur = byId.get(folderId);
      let guard = 0;
      while (cur && guard < 200) {
        if (cur.id === rootId) return true;
        cur = cur.parentId ? byId.get(cur.parentId) : null;
        guard += 1;
      }
      return false;
    };
    const fullFolderPath = (folder) => {
      const parts = [];
      const seen = new Set();
      let cur = folder;
      while (cur && !seen.has(cur.id) && parts.length < 100) {
        parts.unshift(String(cur.name || 'Folder'));
        seen.add(cur.id);
        cur = cur.parentId ? byId.get(cur.parentId) : null;
      }
      return parts.join(' / ');
    };
    let rootFolder = null;
    let noteList = noteListAll;
    let folderList = folderListAll;
    if (scope === 'note') {
      const target = noteListAll.find((n) => n.id === options.noteId);
      if (!target) return null;
      noteList = [target];
      folderList = [];
    } else if (scope === 'folder') {
      rootFolder = byId.get(options.folderId) || null;
      if (!rootFolder) return null;
      folderList = folderListAll.filter((f) => isInside(rootFolder.id, f.id));
      noteList = noteListAll.filter((n) => n.folderId && isInside(rootFolder.id, n.folderId));
    }
    const folderMap = new Map(folderList.map((f) => [f.id, f]));
    const childFoldersOf = (parentId) =>
      folderList
        .filter((f) => (f.parentId && folderMap.has(f.parentId) ? f.parentId : null) === (parentId || null))
        .slice()
        .sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')) || String(a.createdAt || '').localeCompare(String(b.createdAt || '')));
    const notesInFolder = (folderId) => noteList.filter((n) => (n.folderId || null) === (folderId || null)).slice().sort(noteOrder);

    const entriesOut = [];
    const notePathMap = new Map();
    const folderDirMap = new Map();
    const assets = new Map();
    const assetByHash = new Map();
    const addAsset = (id) => {
      const parts = dataUrlParts(media[id]);
      if (!parts) return;
      const key = hashBytes(parts.bytes) + '.' + parts.ext;
      const existing = assetByHash.get(key);
      if (existing) {
        assets.set(id, existing);
        return;
      }
      const asset = { file: `${id}.${parts.ext}`, bytes: parts.bytes, hash: key };
      assetByHash.set(key, asset);
      assets.set(id, asset);
    };

    if (scope === 'note') {
      const note = noteList[0];
      const title = titleOf(note);
      const usedFiles = new Set(['index.md']);
      const base = safeSeg(title, 'Untitled note');
      const file = uniqueName(base.toLowerCase() === 'index' ? 'index-note' : base, usedFiles, '.md');
      const idList = collectMediaIds([note]);
      idList.forEach(addAsset);
      const singleMap = new Map([[note.id, { relPath: file, dir: '', file, rec: null, note, title }]]);
      const body = noteToZipMarkdown(note, {
        title,
        folderPath: note.folderId && byId.get(note.folderId) ? fullFolderPath(byId.get(note.folderId)) : '',
        date,
        sourceDir: '',
        notePathMap: singleMap,
        folderDirMap,
        assets,
      });
      entriesOut.push({ name: file, data: body });
      const assetEntries = [];
      assets.forEach((asset) => assetEntries.push({ name: `assets/${asset.file}`, data: asset.bytes }));
      assetEntries.forEach((entry) => entriesOut.push(entry));
      const zipBase = safeExportBase(title, 'note');
      return {
        fileName: `${zipBase}-${date}.zip`,
        entries: entriesOut,
        count: 1,
        lines: entriesOut.map((entry) => `${entry.name} (${byteLength(entry.data)} bytes)`),
        summary: { notes: 1, folders: 0, assets: assets.size, links: 0 },
        rootIndex: `# ${title}\n\n_One note, saved as ${file} with its images and working links._\n`,
      };
    }

    const rootRec = {
      folder: rootFolder,
      dir: '',
      parent: null,
      labelPath: rootFolder ? rootFolder.name : '',
      usedDirs: new Set(['assets']),
      usedFiles: new Set(['index.md']),
      calls: null,
      childDirs: [],
      notes: [],
      indexFile: 'index.md',
    };
    if (rootFolder) folderDirMap.set(rootFolder.id, rootRec);

    function placeFolder(folder, parentRec) {
      const base = safeSeg(folder.name, 'Folder');
      const dirName = uniqueName(base, parentRec.usedDirs, '');
      const dir = parentRec.dir ? `${parentRec.dir}/${dirName}` : dirName;
      const rec = {
        folder,
        dir,
        parent: parentRec,
        labelPath: parentRec.labelPath ? `${parentRec.labelPath} / ${folder.name}` : String(folder.name || 'Folder'),
        usedDirs: new Set(),
        usedFiles: new Set(['index.md']),
        childDirs: [],
        notes: [],
        indexFile: `${dir}/index.md`,
      };
      folderDirMap.set(folder.id, rec);
      parentRec.childDirs.push(rec);
      childFoldersOf(folder.id).forEach((child) => placeFolder(child, rec));
      return rec;
    }

    if (rootFolder) {
      childFoldersOf(rootFolder.id).forEach((child) => placeFolder(child, rootRec));
      rootRec.notes = notesInFolder(rootFolder.id).map((note) => ({ note, dirRec: rootRec }));
    } else {
      // all: top-level folders + unfiled notes at the root
      const top = folderList.filter((f) => !f.parentId || !folderMap.has(f.parentId));
      top
        .slice()
        .sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')) || String(a.createdAt || '').localeCompare(String(b.createdAt || '')))
        .forEach((folder) => placeFolder(folder, rootRec));
      const unfiled = noteList.filter((n) => !n.folderId || !folderMap.has(n.folderId)).slice().sort(noteOrder);
      rootRec.notes = unfiled.map((note) => ({ note, dirRec: rootRec }));
    }

    const allRecs = [rootRec];
    const collectRecs = (rec) => {
      rec.childDirs.forEach((child) => {
        allRecs.push(child);
        collectRecs(child);
      });
    };
    collectRecs(rootRec);

    allRecs.forEach((rec) => {
      const folderId = rec.folder ? rec.folder.id : null;
      const direct = rec === rootRec ? rec.notes.map((x) => x.note) : notesInFolder(folderId);
      const seenNotes = new Set();
      rec.notes = direct.map((note) => ({ note, dirRec: rec }));
      rec.notes.forEach(({ note }) => {
        if (seenNotes.has(note.id)) return;
        seenNotes.add(note.id);
        const title = titleOf(note);
        let base = safeSeg(title, 'Untitled note');
        if (base.toLowerCase() === 'index') base = 'index-note';
        const file = uniqueName(base, rec.usedFiles, '.md');
        const relPath = rec.dir ? `${rec.dir}/${file}` : file;
        notePathMap.set(note.id, { relPath, dir: rec.dir, file, rec, note, title });
      });
    });

    const scopeNoteIds = new Set(notePathMap.keys());
    const scopedNotes = noteList.filter((n) => scopeNoteIds.has(n.id));
    collectMediaIds(scopedNotes).forEach(addAsset);

    const assetRel = (sourceDir, id) => {
      const asset = assets.get(id);
      if (!asset) return '';
      return relFrom(sourceDir, `assets/${asset.file}`);
    };

    const noteMarkdownFor = (note) => {
      const info = notePathMap.get(note.id);
      if (!info) return '';
      return noteToZipMarkdown(note, {
        title: titleOf(note),
        folderPath: info.rec.labelPath || '',
        date,
        sourceDir: info.dir,
        notePathMap,
        folderDirMap,
        assets,
      });
    };

    function subtreeNotes(rec) {
      let out = rec.notes.map((x) => x.note);
      rec.childDirs.forEach((child) => {
        out = out.concat(subtreeNotes(child));
      });
      return out;
    }
    function subtreeFolderCount(rec) {
      return rec.childDirs.reduce((sum, child) => sum + 1 + subtreeFolderCount(child), 0);
    }

    function folderIndex(rec) {
      const folder = rec.folder;
      const total = subtreeNotes(rec).length;
      const lines = [`# ${folder ? folder.name : 'Overlay Notes'}`, '', `*Folder page · Exported ${date}*`, ''];
      lines.push(`${total} ${total === 1 ? 'note' : 'notes'} ${rec.childDirs.length ? 'in this folder and its subfolders' : 'in this folder'}.`, '');
      if (rec.notes.length) {
        lines.push('## In this folder', '');
        rec.notes.forEach(({ note }) => {
          const info = notePathMap.get(note.id);
          lines.push(`- [${escapeLinkLabel(titleOf(note))}](${encodeRel(relFrom(rec.dir, info.relPath))}) — ${escapeLinkLabel(noteSnippetText(note))}`);
        });
        lines.push('');
      }
      rec.childDirs.forEach((child) => {
        const childFolder = child.folder;
        const subNotes = subtreeNotes(child);
        lines.push(`## [${escapeLinkLabel(childFolder.name)}](${encodeRel(relFrom(rec.dir, child.indexFile))}) · ${subNotes.length} ${subNotes.length === 1 ? 'note' : 'notes'}`, '');
        if (subNotes.length) {
          subNotes.forEach((note) => {
            const info = notePathMap.get(note.id);
            lines.push(`- [${escapeLinkLabel(titleOf(note))}](${encodeRel(relFrom(rec.dir, info.relPath))}) — ${escapeLinkLabel(noteSnippetText(note))}`);
          });
          lines.push('');
        } else {
          lines.push('_No notes in this subfolder yet._', '');
        }
      });
      if (!rec.notes.length && !rec.childDirs.length) lines.push('_No notes in this folder yet._', '');
      return `${lines.join('\n').trim()}\n`;
    }

    function allRootIndex() {
      const lines = ['# Overlay Notes', '', `*Exported ${date}*`, ''];
      const folderCount = allRecs.length - 1;
      lines.push(`${scopedNotes.length} ${scopedNotes.length === 1 ? 'note' : 'notes'} in ${folderCount} ${folderCount === 1 ? 'folder' : 'folders'}.`, '');
      if (rootRec.childDirs.length) {
        lines.push('## Folders', '');
        rootRec.childDirs.forEach((rec) => {
          const count = subtreeNotes(rec).length;
          lines.push(`- [${escapeLinkLabel(rec.folder.name)}](${encodeRel(rec.indexFile)}) — ${count} ${count === 1 ? 'note' : 'notes'}`);
        });
        lines.push('');
      }
      if (rootRec.notes.length) {
        lines.push('## Unfiled notes', '');
        rootRec.notes.forEach(({ note }) => {
          const info = notePathMap.get(note.id);
          lines.push(`- [${escapeLinkLabel(titleOf(note))}](${encodeRel(info.relPath)}) — ${escapeLinkLabel(noteSnippetText(note))}`);
        });
        lines.push('');
      }
      if (!rootRec.childDirs.length && !rootRec.notes.length) lines.push('_No notes yet._', '');
      return `${lines.join('\n').trim()}\n`;
    }

    const rootIndexText = rootFolder ? folderIndex(rootRec) : allRootIndex();
    entriesOut.push({ name: 'index.md', data: rootIndexText });
    allRecs.slice(1).forEach((rec) => entriesOut.push({ name: rec.indexFile, data: folderIndex(rec) }));
    scopedNotes.forEach((note) => {
      const info = notePathMap.get(note.id);
      entriesOut.push({ name: info.relPath, data: noteMarkdownFor(note) });
    });
    const uniqueAssets = [...new Set(assets.values())];
    uniqueAssets.forEach((asset) => entriesOut.push({ name: `assets/${asset.file}`, data: asset.bytes }));
    /* Landing page and spreadsheet index for multi-note bundles. */
    if (scopedNotes.length > 1 || allRecs.length > 1) {
      const readme = ['# Overlay Notes bundle', '', `*Exported ${date}*`, '', `Start with [the index](${encodeRel(rootFolder ? 'index.md' : 'index.md')}).`, '', '## Contents', '']; 
      allRecs.forEach((rec, idx) => {
        const label = rec.folder ? rec.folder.name : 'All notes';
        const path = idx === 0 ? 'index.md' : rec.indexFile;
        readme.push(`- [${escapeLinkLabel(label)}](${encodeRel(path)})`);
        if (idx === 0) {
          rec.notes.forEach(({ note }) => {
            const info = notePathMap.get(note.id);
            readme.push(`  - [${escapeLinkLabel(titleOf(note))}](${encodeRel(info.relPath)})`);
          });
        }
      });
      readme.push('', 'Images sit in `assets/`. Notes link to each other with relative links.', '');
      entriesOut.push({ name: 'README.md', data: readme.join('\n') });
      const csv = ['"Title","Folder","File","Updated"'];
      scopedNotes.forEach((note) => {
        const info = notePathMap.get(note.id);
        csv.push([titleOf(note), info.rec.labelPath || '', info.relPath, String(note.updatedAt || '').slice(0, 10)].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','));
      });
      entriesOut.push({ name: 'notes.csv', data: csv.join('\n') + '\n' });
    }

    let linkCount = 0;
    entriesOut.forEach((entry) => {
      if (!entry.name.endsWith('.md') || typeof entry.data !== 'string') return;
      const matches = entry.data.match(/\]\((?:[^)]+\.md|#[^)]+|\.\.?\/[^)]+)\)/g);
      if (matches) linkCount += matches.length;
    });

    const baseName = rootFolder ? rootFolder.name : 'overlay-notes';
    const zipBase = safeExportBase(baseName, 'overlay-notes');
    const countPart = options.countInName ? `${scopedNotes.length}-` : '';
    const folderCount = rootFolder ? Math.max(0, allRecs.length - 1) : Math.max(0, allRecs.length - 1);
    return {
      fileName: `${zipBase}-${countPart}${date}.zip`,
      entries: entriesOut,
      count: scopedNotes.length,
      lines: entriesOut.map((entry) => `${entry.name} (${byteLength(entry.data)} bytes)`),
      summary: { notes: scopedNotes.length, folders: folderCount, assets: uniqueAssets.length, links: linkCount },
      rootIndex: rootFolder ? folderIndex(rootRec) : allRootIndex(),
    };
  }

  function byteLength(data) {
    if (typeof data === 'string') return utf8(data).length;
    return data && data.length ? data.length : 0;
  }

  function escapeLinkLabel(text) {
    return String(text == null ? '' : text).replace(/[\[\]]/g, '');
  }

  function rewriteZipText(text, note, sourceDir, notePathMap, folderDirMap, assets, markerIds) {
    let s = String(text == null ? '' : text);
    const relAsset = (id) => {
      const asset = assets.get(id);
      if (!asset) return '';
      return relFrom(sourceDir, `assets/${asset.file}`);
    };
    s = s.replace(/!\[([^\]\n]*)\]\(overlay:media\/([A-Za-z0-9_-]{1,64})\)/g, (all, alt, id) => {
      const rel = relAsset(id);
      if (!rel) return `*[Image: ${alt || 'image'} — file not available]*`;
      return `![${alt}](${encodeRel(rel)})`;
    });
    s = s.replace(/(!?)\[([^\]\n]+)\]\(overlay:(note|folder|jump|tab)\/([A-Za-z0-9_-]{1,64})(?:\s+"[^"\n]*")?\)/g, (all, bang, label, kind, id) => {
      if (bang === '!') return all;
      if (kind === 'jump') return markerIds.has(id) ? `[${label}](#jump-${id})` : label;
      if (kind === 'note') {
        const target = notePathMap.get(id);
        return target ? `[${label}](${encodeRel(relFrom(sourceDir, target.relPath))})` : label;
      }
      if (kind === 'folder') {
        const target = folderDirMap.get(id);
        return target ? `[${label}](${encodeRel(relFrom(sourceDir, target.indexFile))})` : label;
      }
      return label;
    });
    const folderRecs = Array.from(new Set(folderDirMap.values()));
    const findFolder = (key) => {
      const low = String(key || '').trim().toLowerCase();
      if (!low) return null;
      return (
        folderRecs.find((rec) => String(rec.folder.name || '').toLowerCase() === low) ||
        folderRecs.find((rec) => String(rec.labelPath || '').toLowerCase() === low) ||
        null
      );
    };
    s = s.replace(/\[\[([^\]|\n]+)(?:\|([^\]\n]+))?\]\]/g, (all, rawTarget, rawLabel) => {
      const target = String(rawTarget || '').trim();
      const label = rawLabel !== undefined ? String(rawLabel).trim() : target;
      const folderPref = /^folder\s*:\s*(.+)$/i.exec(target);
      if (folderPref) {
        const rec = findFolder(folderPref[1]);
        return rec ? `[${label}](${encodeRel(relFrom(sourceDir, rec.indexFile))})` : label;
      }
      const low = target.toLowerCase();
      let hit = null;
      notePathMap.forEach((info) => {
        if (!hit && String(info.title || '').toLowerCase() === low) hit = info;
      });
      if (hit) return `[${label}](${encodeRel(relFrom(sourceDir, hit.relPath))})`;
      const rec = findFolder(target);
      if (rec) return `[${label}](${encodeRel(relFrom(sourceDir, rec.indexFile))})`;
      return label;
    });
    return s;
  }

  function noteToZipMarkdown(note, ctx) {
    const sourceDir = ctx.sourceDir || '';
    const markerIds = collectMarkers(note);
    const rewrite = (text) => rewriteZipText(text, note, sourceDir, ctx.notePathMap, ctx.folderDirMap, ctx.assets, markerIds);
    const mediaRel = (id) => {
      const asset = ctx.assets.get(id);
      if (!asset) return '';
      return encodeRel(relFrom(sourceDir, `assets/${asset.file}`));
    };
    const body = Md.blocksToMarkdown(note.blocks, mediaRel, 0, { rewriteText: rewrite });
    const lines = ['<a id="top"></a>', '', `# ${titleOf(note)}`];
    if (ctx.folderPath) lines.push('', `*Folder: ${ctx.folderPath}*`);
    if (ctx.date) lines.push('', `*Exported: ${ctx.date}*`);
    lines.push('', body || '_Empty note_');
    return `${lines.join('\n').trim()}\n`;
  }

  return {
    crc32,
    utf8,
    bytesToBase64,
    base64ToBytes,
    dataUrlParts,
    hashBytes,
    createZip,
    createZipAsync,
    planNotesZip,
    encodeRel,
    relFrom,
    safeSeg,
  };
});
