'use strict';

/* Image and drawing files for Notes. Files live in the user data folder,
   never inside the saved state or localStorage. Each media id maps to one
   file: <id>.<png|jpg|webp|gif>. */

const fs = require('fs');
const path = require('path');

const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const FILE_RE = /^([A-Za-z0-9_-]{1,64})\.(png|jpg|jpeg|webp|gif)$/;
const MIME_EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' };
const EXT_MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif' };
const EXTS = ['png', 'jpg', 'webp', 'gif'];
const MAX_BYTES = 60 * 1024 * 1024;
const DATA_URL_RE = /^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=\s]+)$/;

/* Read the file type from the first bytes, never from the label alone. */
function sniffImage(buf) {
  if (!buf || !buf.length) return '';
  const b = buf;
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return 'png';
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  if (b.length >= 6 && b.subarray(0, 4).toString('ascii') === 'GIF8' && (b[4] === 0x37 || b[4] === 0x39) && b[5] === 0x61) return 'gif';
  if (b.length >= 12 && b.subarray(0, 4).toString('ascii') === 'RIFF' && b.subarray(8, 12).toString('ascii') === 'WEBP') return 'webp';
  return '';
}

function createMedia(options) {
  const opts = options && typeof options === 'object' ? options : {};
  const dir = opts.dir;
  const maxBytes = Math.min(MAX_BYTES, Number(opts.maxBytes) || MAX_BYTES);

  function ensureDir() {
    try {
      fs.mkdirSync(dir, { recursive: true });
    } catch (err) {
      /* the folder may already exist */
    }
  }

  function fileFor(id) {
    if (typeof id !== 'string' || !ID_RE.test(id)) return null;
    for (const ext of EXTS) {
      const file = path.join(dir, `${id}.${ext}`);
      try {
        if (fs.statSync(file).isFile()) return file;
      } catch (err) {
        /* try the next extension */
      }
    }
    return null;
  }

  function save(id, dataUrl) {
    if (typeof id !== 'string' || !ID_RE.test(id)) return { ok: false, error: 'id' };
    const match = DATA_URL_RE.exec(String(dataUrl || ''));
    if (!match) return { ok: false, error: 'bad-data' };
    let buf = null;
    try {
      buf = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
    } catch (err) {
      return { ok: false, error: 'bad-data' };
    }
    if (!buf || !buf.length) return { ok: false, error: 'bad-data' };
    if (buf.length > maxBytes) return { ok: false, error: 'too-big' };
    if (!MIME_EXT[match[1]]) return { ok: false, error: 'bad-data' };
    /* The file bytes decide the type. Unknown bytes are refused. */
    const ext = sniffImage(buf);
    if (!ext) return { ok: false, error: 'bad-data' };
    ensureDir();
    /* Remove any old file for this id that has a different extension. */
    EXTS.forEach((other) => {
      if (other === ext) return;
      try {
        fs.unlinkSync(path.join(dir, `${id}.${other}`));
      } catch (err) {
        /* there was no old file */
      }
    });
    const file = path.join(dir, `${id}.${ext}`);
    try {
      const temp = `${file}.tmp`;
      fs.writeFileSync(temp, buf);
      fs.renameSync(temp, file);
    } catch (err) {
      return { ok: false, error: 'write' };
    }
    return { ok: true, id, ext, size: buf.length };
  }

  function read(id) {
    if (typeof id !== 'string' || !ID_RE.test(id)) return { ok: false, error: 'id' };
    const file = fileFor(id);
    if (!file) return { ok: false, error: 'missing' };
    try {
      const stat = fs.statSync(file);
      if (!stat.isFile() || stat.size > maxBytes) return { ok: false, error: 'too-big' };
      const buf = fs.readFileSync(file);
      const ext = path.extname(file).slice(1).toLowerCase();
      const mime = EXT_MIME[ext] || 'image/png';
      return { ok: true, id, dataUrl: `data:${mime};base64,${buf.toString('base64')}`, size: buf.length };
    } catch (err) {
      return { ok: false, error: 'read' };
    }
  }

  function remove(id) {
    if (typeof id !== 'string' || !ID_RE.test(id)) return { ok: false, error: 'id' };
    let removed = 0;
    EXTS.forEach((ext) => {
      try {
        fs.unlinkSync(path.join(dir, `${id}.${ext}`));
        removed += 1;
      } catch (err) {
        /* no such file */
      }
    });
    return { ok: removed > 0 };
  }

  function list() {
    ensureDir();
    let names = [];
    try {
      names = fs.readdirSync(dir);
    } catch (err) {
      return [];
    }
    const out = [];
    names.forEach((name) => {
      const match = FILE_RE.exec(name);
      if (!match) return;
      try {
        const stat = fs.statSync(path.join(dir, name));
        if (!stat.isFile()) return;
        out.push({ id: match[1], name, ext: match[2], size: stat.size });
      } catch (err) {
        /* the file moved away */
      }
    });
    return out;
  }

  /* Copy selected media files into another folder (backup folders). */
  function copyFiles(ids, destDir) {
    if (!Array.isArray(ids) || !destDir) return 0;
    let copied = 0;
    try {
      fs.mkdirSync(destDir, { recursive: true });
    } catch (err) {
      return 0;
    }
    const seen = new Set();
    ids.slice(0, 5000).forEach((id) => {
      if (typeof id !== 'string' || seen.has(id)) return;
      seen.add(id);
      const file = fileFor(id);
      if (!file) return;
      try {
        fs.copyFileSync(file, path.join(destDir, path.basename(file)));
        copied += 1;
      } catch (err) {
        /* one missing file must not stop the backup */
      }
    });
    return copied;
  }

  /* Copy media files from a backup folder back into the live folder. */
  function restoreFrom(srcDir) {
    if (!srcDir) return 0;
    let names = [];
    try {
      names = fs.readdirSync(srcDir);
    } catch (err) {
      return 0;
    }
    ensureDir();
    let copied = 0;
    names.forEach((name) => {
      const match = FILE_RE.exec(name);
      if (!match) return;
      try {
        const from = path.join(srcDir, name);
        if (!fs.statSync(from).isFile()) return;
        fs.copyFileSync(from, path.join(dir, name));
        copied += 1;
      } catch (err) {
        /* keep restoring the rest */
      }
    });
    return copied;
  }

  /* Media files on disk that no note uses any more. */
  function orphans(usedIds) {
    const used = new Set((Array.isArray(usedIds) ? usedIds : []).filter((id) => typeof id === 'string'));
    return list().filter((item) => !used.has(item.id));
  }

  function cleanupOrphans(usedIds) {
    const gone = orphans(usedIds);
    let removed = 0;
    gone.forEach((item) => {
      if (remove(item.id).ok) removed += 1;
    });
    return { ok: true, removed, orphans: gone.map((item) => item.id) };
  }

  /* Total size of the media folder: file count and bytes on disk. */
  function totalSize() {
    const files = list();
    return { ok: true, files: files.length, bytes: files.reduce((sum, item) => sum + (Number(item.size) || 0), 0) };
  }

  return { dir: () => dir, fileFor, save, read, remove, list, copyFiles, restoreFrom, orphans, cleanupOrphans, totalSize };
}

module.exports = { createMedia, sniffImage, ID_RE, MAX_BYTES };
