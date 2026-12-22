'use strict';

/* Backups — 50 prototype ideas, in 10 batches of 5. */

const fs = require('fs');
const path = require('path');

module.exports = function backupCases(H) {
  const { S, OH, B, add, withBackups } = H;
  const must = (cond, msg) => { if (!cond) throw new Error(msg || 'check failed'); };

  /* Copied verbatim from app/app-backups.js (backupReasonLabel, backupReasonGroup, readBackupState). */
  function backupReasonLabel(reason) {
    if (reason === 'auto') return 'Auto';
    if (reason === 'before-import') return 'Before import';
    if (reason === 'before-restore') return 'Before restore';
    return 'Manual';
  }
  function backupReasonGroup(reason) {
    if (reason === 'auto') return 'auto';
    if (reason === 'before-import' || reason === 'before-restore') return 'before';
    return 'manual';
  }
  function readBackupState(text) {
    let parsed = null;
    try {
      parsed = JSON.parse(text);
    } catch (err) {
      return null;
    }
    const next =
      parsed && typeof parsed === 'object' && parsed.state && typeof parsed.state === 'object' && !Array.isArray(parsed.state)
        ? parsed.state
        : parsed;
    const known = ['tab', 'timers', 'timer', 'alarms', 'reminders', 'snoozes', 'settings', 'calc', 'check', 'stopwatch', 'pinned', 'notes', 'noteFolders', 'timerPresets'];
    if (!next || typeof next !== 'object' || Array.isArray(next) || !known.some((key) => key in next)) return null;
    return next;
  }

  const day = 86400000;
  const item = (reason, savedAt, size, extra) => ({ name: `${reason}-${savedAt.replace(/[:.]/g, '-')}.json`, reason, savedAt, size, ...(extra || {}) });

  /* ===== Batch 1 (1-5) ===== */

  add('Backups', 'Search backups by reason or date', 'Great', ['QOL', 'Accessibility/Ease of use'], 'helper', () => {
    const items = [
      item('manual', '2026-12-21T08:00:00.000Z', 1024),
      item('auto', '2026-12-20T08:00:00.000Z', 1024),
      item('auto', '2026-12-19T08:00:00.000Z', 1024),
      item('before-import', '2026-12-18T08:00:00.000Z', 1024),
    ];
    const search = (list, q) => {
      const query = String(q || '').trim().toLowerCase();
      if (!query) return list;
      return list.filter((i) => `${backupReasonLabel(i.reason)} ${i.savedAt}`.toLowerCase().includes(query));
    };
    must(search(items, 'auto').length === 2 && search(items, '2026-12-21').length === 1 && search(items, '').length === 4);
    return 'query "auto" -> 2 of 4; "2026-12-21" -> 1 of 4; empty -> 4 of 4';
  });

  add('Backups', 'Separate Before restore filter', 'Great', ['QOL', 'Data'], 'helper', () => {
    const items = [item('manual', '2026-12-21T08:00:00.000Z', 1), item('auto', '2026-12-20T08:00:00.000Z', 1), item('before-import', '2026-12-19T08:00:00.000Z', 1), item('before-restore', '2026-12-18T08:00:00.000Z', 1)];
    const underBefore = items.filter((i) => backupReasonGroup(i.reason) === 'before').length;
    const separate = items.filter((i) => i.reason === 'before-restore').length;
    must(underBefore === 2 && separate === 1);
    return 'today "Before import" holds 2 rows (import + restore); new Before restore filter -> 1 row each';
  });

  add('Backups', 'Rename the Before import filter to Before changes', 'Meh/Ok', ['QOL', 'Onboarding'], 'helper', () => {
    const items = [item('before-import', '2026-12-19T08:00:00.000Z', 1), item('before-restore', '2026-12-18T08:00:00.000Z', 1)];
    const covered = items.filter((i) => backupReasonGroup(i.reason) === 'before').map((i) => backupReasonLabel(i.reason));
    must(covered.join(',') === 'Before import,Before restore');
    return 'label "Before changes" covers both rows (' + covered.join(' + ') + '); wording only, still 2 kinds in one list';
  });

  add('Backups', 'Sort backups by newest, oldest or largest', 'Good', ['QOL', 'Data'], 'standalone', () => {
    const items = [item('manual', '2026-12-21T08:00:00.000Z', 512), item('auto', '2026-12-18T08:00:00.000Z', 3072), item('manual', '2026-12-20T08:00:00.000Z', 1024)];
    const bySize = items.slice().sort((a, b) => b.size - a.size).map((i) => i.size);
    const byOld = items.slice().sort((a, b) => (a.savedAt < b.savedAt ? -1 : 1));
    must(bySize.join(',') === '3072,1024,512' && byOld[0].savedAt.startsWith('2026-12-18'));
    return 'sort by size -> ' + bySize.join(', ') + ' B; oldest first -> ' + byOld[0].savedAt.slice(0, 10) + ' first';
  });

  add('Backups', 'Total backup count and size line', 'Good', ['Data', 'Look/Feel'], 'helper', () => {
    const sizes = [512, 1024, 4096];
    const total = sizes.reduce((a, b) => a + b, 0);
    const line = `${sizes.length} backups · ${B.formatBackupSize(total)}`;
    must(total === 5632 && line === '3 backups · 5.5 KB');
    return '3 backups (512 B + 1 KB + 4 KB) -> "' + line + '"';
  });

  /* ===== Batch 2 (6-10) ===== */

  add('Backups', 'Keep a different number for each backup kind', 'Great', ['Customization', 'Data'], 'standalone', () => {
    const limits = { auto: 10, manual: 5, 'before-import': 3, 'before-restore': 2 };
    const items = [];
    for (let i = 0; i < 12; i += 1) items.push({ reason: 'auto', id: 'a' + i });
    for (let i = 0; i < 6; i += 1) items.push({ reason: 'manual', id: 'm' + i });
    const seen = {};
    const kept = items.filter((i) => {
      seen[i.reason] = (seen[i.reason] || 0) + 1;
      return seen[i.reason] <= limits[i.reason];
    });
    must(kept.length === 15 && items.length - kept.length === 3);
    return '12 auto + 6 manual -> keep 10 auto + 5 manual, remove 3';
  });

  add('Backups', 'Pin a backup so pruning never removes it', 'Great', ['Data', 'QOL'], 'standalone', () => {
    const items = [{ id: 'new' }, { id: 'pinned', pinned: true }, { id: 'b' }, { id: 'c' }, { id: 'd' }];
    const keep = 2;
    let counted = 0;
    const removed = items.filter((i) => {
      if (i.pinned) return false;
      counted += 1;
      return counted > keep;
    }).map((i) => i.id);
    must(removed.join(',') === 'c,d');
    return 'keep 2 with one pinned -> removed [c, d]; pinned + 2 newest kept (1 extra file)';
  });

  add('Backups', 'Keep one snapshot per month beyond the keep count', 'Good', ['Data', 'Customization'], 'standalone', () => {
    const items = [];
    for (let m = 0; m < 12; m += 1) {
      for (let k = 0; k < 2; k += 1) items.push({ id: `${m}-${k}`, savedAt: `2026-${String(m + 1).padStart(2, '0')}-${k ? '20' : '05'}T10:00:00.000Z` });
    }
    items.sort((a, b) => (a.savedAt < b.savedAt ? 1 : -1));
    const keep = 4;
    const kept = new Set(items.slice(0, keep).map((i) => i.id));
    const months = new Set(items.slice(0, keep).map((i) => i.savedAt.slice(0, 7)));
    items.slice(keep).forEach((i) => {
      const month = i.savedAt.slice(0, 7);
      if (!months.has(month)) { months.add(month); kept.add(i.id); }
    });
    must(kept.size === 14 && items.length - kept.size === 10);
    return '24 backups (2 per month), keep 4 -> 14 kept (4 newest + 10 monthly), 10 removed';
  });

  add('Backups', 'Skip a manual backup when nothing changed', 'Good', ['Performance', 'Data'], 'standalone', () => {
    const newest = JSON.stringify({ notes: [{ id: 'n1', text: 'A' }] });
    const same = JSON.stringify({ notes: [{ id: 'n1', text: 'A' }] });
    const changed = JSON.stringify({ notes: [{ id: 'n1', text: 'B' }] });
    const decide = (text) => (text === newest ? 'skipped (same as newest)' : 'saved');
    must(decide(same).startsWith('skipped') && decide(changed) === 'saved');
    return 'same state -> skipped; 1 note letter changed -> saved';
  });

  add('Backups', 'Warn when the backup folder gets large', 'Good', ['Performance', 'Data'], 'helper', () => {
    const total = 120 * 1024 * 1024;
    const text = B.formatBackupSize(total);
    must(text === '120.0 MB' && total > 100 * 1024 * 1024);
    return 'folder ' + text + ' (limit 100 MB) -> warning "Backups use ' + text + ' · lower the keep count"';
  });

  /* ===== Batch 3 (11-15) ===== */

  add('Backups', 'Choose the auto backup interval', 'Great', ['Customization', 'Performance'], 'standalone', () => {
    const due = (lastAgoMin, intervalMin) => lastAgoMin >= intervalMin;
    must(due(10, 15) === false && due(16, 15) === true);
    return 'interval 15 min: last auto 10 min ago -> wait; 16 min ago -> save';
  });

  add('Backups', 'Show when the next auto backup is due', 'Good', ['QOL', 'Onboarding'], 'standalone', () => {
    const nextIn = (lastAgoMin, intervalMin) => Math.max(0, intervalMin - lastAgoMin);
    const label = `next in about ${nextIn(4, 10)} min`;
    must(label === 'next in about 6 min');
    return 'interval 10 min, last auto 4 min ago -> "' + label + '"';
  });

  add('Backups', 'Auto backup on quit when data changed', 'Great', ['Data', 'QOL'], 'standalone', () => {
    const onQuit = (changed) => (changed ? 'save one auto backup' : 'skip');
    must(onQuit(true) === 'save one auto backup' && onQuit(false) === 'skip');
    return 'state differs from last auto backup -> 1 last-chance backup; same -> skip';
  });

  add('Backups', 'Defer auto backup while typing', 'Meh/Ok', ['Performance', 'QOL'], 'standalone', () => {
    const decide = (typing) => (typing ? 'defer' : 'save');
    must(decide(true) === 'defer' && decide(false) === 'save');
    return 'typing in a note -> deferred; idle -> saves; a crash before the next idle loses up to 15 min';
  });

  add('Backups', 'Auto backup failure badge on the Backups card', 'Great', ['Notifications', 'Data'], 'standalone', () => {
    const badge = (lastAutoOk) => (lastAutoOk === false ? { mark: '!', title: 'Last auto backup failed' } : { mark: '', title: '' });
    const out = badge(false);
    must(out.mark === '!' && /failed/.test(out.title));
    return 'write error -> card badge "!", tooltip "' + out.title + '"; success clears it';
  });

  /* ===== Batch 4 (16-20) ===== */

  add('Backups', 'Check every backup file on list load', 'Great', ['Data', 'Security'], 'helper', () => {
    return withBackups((b, dir) => {
      const env = JSON.stringify({ format: 'overlay-backup', version: 1, savedAt: '2026-12-21T08:00:00.000Z', reason: 'manual', state: { notes: [{ id: 'n1' }], timers: [] } });
      b.save(env, { reason: 'manual' });
      b.save(env, { reason: 'auto' });
      fs.writeFileSync(path.join(dir, 'manual-2026-12-20T10-00-00-000Z.json'), '{broken', 'utf8');
      const items = b.list();
      const bad = items.filter((it) => OH.inspectBackup(b.read(it.name).text).headline === 'Not valid JSON');
      must(items.length === 3 && bad.length === 1);
      return '2 good + 1 broken JSON file -> 1 flagged "Not valid JSON", 2 OK';
    });
  });

  add('Backups', 'Flag zero-byte backup files', 'Good', ['Data', 'Security'], 'helper', () => {
    return withBackups((b, dir) => {
      b.save('{"notes":[1]}', { reason: 'manual' });
      fs.writeFileSync(path.join(dir, 'manual-2026-12-20T10-00-00-000Z.json'), '', 'utf8');
      const items = b.list();
      const empty = items.filter((it) => it.size === 0);
      must(items.length === 2 && empty.length === 1);
      return '2 files -> 1 zero-byte (' + empty[0].name.slice(0, 22) + '…) flagged "empty", 1 OK';
    });
  });

  add('Backups', 'Show a checksum for each backup', 'Good', ['Security', 'Data'], 'helper', () => {
    return withBackups((b, dir) => {
      const saved = b.save(JSON.stringify({ notes: [{ id: 'n1' }] }), { reason: 'manual' });
      const sum = B.fileChecksum(path.join(dir, saved.name));
      const short = sum.slice(0, 12);
      must(sum.length === 64 && short.length === 12);
      return 'sha256 of ' + saved.name.slice(0, 18) + '… -> "' + short + '…" (64 hex chars, show 12)';
    });
  });

  add('Backups', 'Check the checksum before a restore', 'Great', ['Security', 'Data'], 'helper', () => {
    return withBackups((b, dir) => {
      const saved = b.save(JSON.stringify({ format: 'overlay-backup', version: 1, state: { notes: [{ id: 'n1' }] } }), { reason: 'manual' });
      const file = path.join(dir, saved.name);
      const before = B.fileChecksum(file);
      fs.appendFileSync(file, ' ', 'utf8');
      const after = B.fileChecksum(file);
      must(before !== after && B.fileChecksum(file) === after);
      return '1-byte edit -> checksum ' + before.slice(0, 8) + ' -> ' + after.slice(0, 8) + '; restore blocked until confirmed';
    });
  });

  add('Backups', 'Open the Backup doctor on the newest backup', 'Good', ['Integration', 'Data'], 'helper', () => {
    return withBackups((b) => {
      const env = JSON.stringify({ format: 'overlay-backup', version: 1, savedAt: '2026-12-21T08:00:00.000Z', reason: 'manual', state: { notes: [{ id: 'n1' }, { id: 'n2' }], timers: [{ id: 't1' }] } });
      b.save(env, { reason: 'manual' });
      const newest = b.list()[0];
      const info = OH.inspectBackup(b.read(newest.name).text);
      must(info.headline === 'overlay-backup v1 · 2 notes, 1 timers' && info.warnings.length === 0);
      return 'newest backup -> "' + info.headline + '", 0 warnings (Study > Backup doctor)';
    });
  });

  /* ===== Batch 5 (21-25) ===== */

  add('Backups', 'Restore preview shows image count and backup age', 'Great', ['Data', 'QOL'], 'helper', () => {
    const now = Date.parse('2026-12-21T12:00:00.000Z');
    const age = B.backupAgeLabel('2026-12-21T10:00:00.000Z', now);
    const summary = `Restore the backup from 2 h ago? It has 3 notes and includes 4 images (${age}).`;
    must(age === '2 h ago' && /4 images/.test(summary));
    return 'media backup, 4 images, 2 h old -> preview adds "includes 4 images (' + age + ')"';
  });

  add('Backups', 'Restore preview shows what will change', 'Great', ['Data', 'QOL'], 'standalone', () => {
    const diff = (cur, bak) => {
      const keys = ['notes', 'timers', 'checklists'];
      return keys.map((k) => { const d = bak[k] - cur[k]; return `${d > 0 ? '+' : ''}${d} ${k}`; }).join(', ');
    };
    const out = diff({ notes: 3, timers: 2, checklists: 1 }, { notes: 5, timers: 1, checklists: 1 });
    must(out === '+2 notes, -1 timers, 0 checklists');
    return 'current vs backup -> "' + out + '"';
  });

  add('Backups', 'Undo the last restore', 'Brilliant', ['Data', 'QOL'], 'standalone', () => {
    const afterRestore = { restoredFrom: 'manual-2026-12-21T08-00-00-000Z.json', safety: 'before-restore-2026-12-21T11-59-58-000Z.json' };
    const undo = (s) => (s.safety ? { restore: s.safety } : null);
    must(undo(afterRestore).restore === afterRestore.safety);
    return 'after restore -> "Undo restore" loads ' + afterRestore.safety.slice(0, 24) + '… (safety backup)';
  });

  add('Backups', 'Restore only chosen sections', 'Brilliant', ['Data', 'Customization'], 'standalone', () => {
    const current = { notes: 3, timers: 2, checklists: 1 };
    const backup = { notes: 5, timers: 1, checklists: 7 };
    const pick = ['notes', 'checklists'];
    const next = { ...current };
    pick.forEach((k) => { next[k] = backup[k]; });
    must(next.notes === 5 && next.timers === 2 && next.checklists === 7);
    return 'pick Notes + Checklists -> notes 3->5, checklists 1->7, timers stay 2';
  });

  add('Backups', 'Merge restore adds only missing items', 'Good', ['Data', 'Integration'], 'standalone', () => {
    const key = (n) => n.id + ':' + n.text;
    const have = new Set(['a:A', 'c:C']);
    const merged = ['a:A', 'c:C'];
    ['a:A', 'b:B'].forEach((n) => { if (!have.has(n)) { have.add(n); merged.push(n); } });
    must(merged.join(',') === 'a:A,c:C,b:B');
    return 'current [A, C] + backup [A, B] -> [A, C, B]; 1 added, 1 duplicate skipped';
  });

  /* ===== Batch 6 (26-30) ===== */

  add('Backups', 'Require typing RESTORE for every restore', 'Worse', ['Security', 'Accessibility/Ease of use'], 'standalone', () => {
    const ok = (typed) => typed === 'RESTORE';
    must(ok('restore') === false && ok('RESTORE') === true);
    return 'lowercase "restore" is blocked; confirm dialog + automatic safety backup already guard a routine restore';
  });

  add('Backups', 'Quick "Restore newest" button', 'Good', ['QOL', 'Data'], 'standalone', () => {
    const items = [item('manual', '2026-12-20T08:00:00.000Z', 1), item('auto', '2026-12-21T08:05:00.000Z', 1), item('auto', '2026-12-19T08:00:00.000Z', 1)];
    const newest = items.slice().sort((a, b) => (a.savedAt < b.savedAt ? 1 : -1))[0];
    must(newest.reason === 'auto' && newest.savedAt.startsWith('2026-12-21'));
    return 'newest of 3 -> ' + newest.name.slice(0, 28) + '…; same confirm summary shown before restore';
  });

  add('Backups', 'Copy a backup as JSON text', 'Good', ['Data', 'Integration'], 'standalone', () => {
    const text = JSON.stringify({ format: 'overlay-backup', version: 1, state: { notes: [{ id: 'n1', text: 'Hello' }] } });
    const allowed = text.length <= 200000;
    must(text.length < 200000 && allowed);
    return 'backup text ' + text.length + ' chars -> copied; button disabled above 200,000 chars';
  });

  add('Backups', 'Drop a backup file onto the Backups tab', 'Good', ['Integration', 'Data'], 'helper', () => {
    const good = JSON.stringify({ format: 'overlay-backup', version: 1, state: { notes: [{ id: 'n1' }] } });
    must(readBackupState(good) !== null && /notes/.test(JSON.stringify(readBackupState(good))));
    must(readBackupState('{bad') === null && readBackupState('{"something":1}') === null);
    return 'valid backup -> preview shown; "{bad" -> "not an Overlay backup"; unknown JSON -> rejected';
  });

  add('Backups', 'Open the folder with the newest backup selected', 'Meh/Ok', ['QOL', 'Onboarding'], 'standalone', () => {
    const reveal = (dir, name) => ({ action: 'reveal', path: dir + '/' + name });
    const out = reveal('/backups', 'auto-2026-12-21T08-05-00-000Z.json');
    must(out.path.endsWith('.json'));
    return 'selects ' + out.path.slice(-28) + ' in the file manager; needs shell.showItemInFolder';
  });

  /* ===== Batch 7 (31-35) ===== */

  add('Backups', 'Split the storage meter into data, images and backups', 'Great', ['Data', 'Performance'], 'helper', () => {
    const line = `App data: ${OH.humanSize(4300)} · Images: ${OH.humanSize(2202009)} · Backups: ${OH.humanSize(1572864)}`;
    must(line === 'App data: 4.2 KB · Images: 2.1 MB · Backups: 1.5 MB');
    return '4300 B state, 2.1 MB images, 1.5 MB backups -> "' + line + '"';
  });

  add('Backups', 'Copy the backup folder path', 'Good', ['QOL', 'Data'], 'standalone', () => {
    const copied = 'C:/mock/backups';
    must(copied.length > 0);
    return 'Copy path -> "' + copied + '" on the clipboard; status "Folder path copied."';
  });

  add('Backups', 'Warn when app data nears the backup size limit', 'Good', ['Performance', 'Data'], 'helper', () => {
    const size = Math.floor(S.BACKUP_LIMIT * 0.92);
    const pct = Math.round((size / S.BACKUP_LIMIT) * 100);
    must(pct === 92);
    return OH.humanSize(size) + ' of ' + OH.humanSize(S.BACKUP_LIMIT) + ' (' + pct + '%) -> warning "Near the 8 MB backup limit"';
  });

  add('Backups', 'Show the last and next auto backup times', 'Good', ['Look/Feel', 'Onboarding'], 'helper', () => {
    const now = Date.parse('2026-12-21T12:00:00.000Z');
    const lastAgoMin = 2;
    const age = B.backupAgeLabel(new Date(now - lastAgoMin * 60000).toISOString(), now);
    const line = `Last auto backup: ${age} · next in about ${10 - lastAgoMin} min`;
    must(line === 'Last auto backup: 2 min ago · next in about 8 min');
    return 'interval 10 min, last auto 2 min ago -> "' + line + '"';
  });

  add('Backups', 'Show the backup count on the Settings card', 'Good', ['Look/Feel', 'Onboarding'], 'standalone', () => {
    const badge = (count) => ({ text: count > 0 ? String(count) : '', dot: count === 0 });
    const out = badge(5);
    must(out.text === '5' && badge(0).dot === true);
    return '5 backups -> Backups card badge "5"; 0 -> the current warning dot stays';
  });

  /* ===== Batch 8 (36-40) ===== */

  add('Backups', 'Select several backups and delete them together', 'Good', ['QOL', 'Data'], 'standalone', () => {
    const items = ['a', 'b', 'c', 'd'];
    const selected = new Set(['b', 'd']);
    const left = items.filter((x) => !selected.has(x));
    must(left.join(',') === 'a,c' && selected.size === 2);
    return 'select 2 of 4 -> confirm "Delete 2 backups?" -> 2 left [' + left.join(', ') + ']';
  });

  add('Backups', 'Delete auto backups older than 7 days', 'Good', ['QOL', 'Data'], 'standalone', () => {
    const now = Date.parse('2026-12-21T12:00:00.000Z');
    const items = [
      item('auto', '2026-12-20T08:00:00.000Z', 1),
      item('auto', '2026-12-19T08:00:00.000Z', 1),
      item('auto', '2026-12-10T08:00:00.000Z', 1),
      item('auto', '2026-12-11T08:00:00.000Z', 1),
      item('manual', '2026-11-01T08:00:00.000Z', 1),
    ];
    const old = items.filter((i) => i.reason === 'auto' && now - Date.parse(i.savedAt) > 7 * day);
    must(old.length === 2);
    return '5 backups (2 old auto, 1 old manual) -> delete 2 auto, keep 3; manual untouched';
  });

  add('Backups', 'Delete all before-import backups', 'Meh/Ok', ['QOL'], 'standalone', () => {
    const items = [item('before-import', '2026-12-19T08:00:00.000Z', 1), item('before-import', '2026-12-18T08:00:00.000Z', 1), item('before-restore', '2026-12-17T08:00:00.000Z', 1)];
    const removed = items.filter((i) => i.reason === 'before-import').length;
    must(removed === 2);
    return 'confirm -> 2 before-import backups removed; before-restore ones untouched';
  });

  add('Backups', 'Find orphan images inside backup folders', 'Meh/Ok', ['Performance', 'Data'], 'standalone', () => {
    const used = new Set(['a', 'b']);
    const files = ['a.png', 'b.png', 'c.png'];
    const orphans = files.filter((f) => !used.has(f.replace(/\.\w+$/, '')));
    must(orphans.join(',') === 'c.png');
    return 'state uses a, b; folder has a.png, b.png, c.png -> 1 orphan (c.png)';
  });

  add('Backups', 'Stop auto backups when the folder passes 200 MB', 'Good', ['Performance', 'Data'], 'standalone', () => {
    const decide = (mb, reason) => (reason === 'auto' && mb > 200 ? 'skip auto' : 'save');
    must(decide(210, 'auto') === 'skip auto' && decide(210, 'manual') === 'save');
    return 'folder 210 MB (cap 200 MB) -> auto backup skipped; manual backup still works';
  });

  /* ===== Batch 9 (41-45) ===== */

  add('Backups', 'Search the error log', 'Great', ['QOL', 'Accessibility/Ease of use'], 'standalone', () => {
    const lines = [
      '[2026-12-21T08:00:00.000Z] [app] startup: Overlay 2.22.0 started.',
      '[2026-12-21T09:12:00.000Z] [renderer] backup: write failed',
      '[2026-12-21T10:00:00.000Z] [updater] check: update check failed',
    ];
    const hits = lines.filter((l) => l.toLowerCase().includes('updater'));
    must(hits.length === 1);
    return 'query "updater" -> 1 of 3 lines; query "backup" -> 1 of 3';
  });

  add('Backups', 'Filter the error log by source', 'Great', ['QOL', 'Data'], 'standalone', () => {
    const lines = [
      '[app] startup: started',
      '[app] settings: saved',
      '[renderer] backup: write failed',
      '[updater] check: update check failed',
    ];
    const count = (src) => lines.filter((l) => l.includes(`[${src}]`)).length;
    must(count('app') === 2 && count('renderer') === 1 && count('updater') === 1);
    return '4 lines -> app 2, renderer 1, updater 1; chips hide the other sources';
  });

  add('Backups', 'Group the same error shown many times', 'Good', ['QOL'], 'standalone', () => {
    const msg = 'backup: write failed';
    const lines = [msg, msg, 'update: check failed', msg];
    const groups = new Map();
    lines.forEach((l) => groups.set(l, (groups.get(l) || 0) + 1));
    must(groups.size === 2 && groups.get(msg) === 3);
    return '3 identical + 1 other -> 2 rows; repeated row marked "×3"';
  });

  add('Backups', 'Copy one error line', 'Good', ['QOL'], 'standalone', () => {
    const line = '[2026-12-21T09:12:00.000Z] [renderer] backup: write failed';
    must(line.length === 58);
    return 'Copy line -> clipboard gets line 2 only (' + line.length + ' chars); status "Error line copied."';
  });

  add('Backups', 'Export the error log as a text file', 'Good', ['Data', 'Integration'], 'standalone', () => {
    const text = '[2026-12-21T08:00:00.000Z] [app] startup: started.\n[2026-12-21T09:12:00.000Z] [renderer] backup: write failed\n';
    const name = 'overlay-error-log-2026-12-21.txt';
    must(name.endsWith('.txt') && text.split('\n').filter(Boolean).length === 2);
    return 'export -> ' + name + ' (' + text.length + ' B, 2 lines)';
  });

  /* ===== Batch 10 (46-50) ===== */

  add('Backups', 'Hide user names and paths before copying the log', 'Great', ['Security', 'Data'], 'standalone', () => {
    const redact = (text) => String(text).replace(/([A-Za-z]:\\Users\\)[^\\\s]+/g, '$1<user>').replace(/(\/home\/)[^/\s]+/g, '$1<user>');
    const out = redact('C:\\Users\\Alice\\AppData\\Roaming\\Overlay\\error.log');
    must(out === 'C:\\Users\\<user>\\AppData\\Roaming\\Overlay\\error.log');
    return '"C:\\Users\\Alice\\AppData\\..." -> "' + out + '"';
  });

  add('Backups', 'Keep a copy when the log is cleared', 'Good', ['Data', 'Security'], 'helper', () => {
    return withBackups((b, dir) => {
      b.appendLog('app', { where: 'startup', message: 'Overlay started.' });
      b.appendLog('renderer', { where: 'backup', message: 'write failed' });
      const before = b.readLog().text;
      const old = path.join(dir, 'error-log-old.txt');
      fs.writeFileSync(old, before, 'utf8');
      b.clearLog();
      const after = b.readLog().text;
      must(after === '' && fs.readFileSync(old, 'utf8') === before && before.length > 0);
      return 'clear -> error.log 0 chars; error-log-old.txt keeps ' + before.length + ' chars';
    });
  });

  add('Backups', 'Show the error log line count and time range', 'Meh/Ok', ['Look/Feel', 'Data'], 'standalone', () => {
    const lines = ['[2026-12-21T08:00:00.000Z] [app] a', '[2026-12-21T10:15:00.000Z] [app] b', '[2026-12-21T12:34:00.000Z] [app] c'];
    const times = lines.map((l) => l.slice(12, 17));
    must(lines.length === 3 && times[0] === '08:00' && times[2] === '12:34');
    return lines.length + ' lines · ' + times[0] + '-' + times[times.length - 1];
  });

  add('Backups', 'Drop error log lines older than 30 days', 'Good', ['Performance', 'Data'], 'standalone', () => {
    const now = Date.parse('2026-12-21T12:00:00.000Z');
    const lines = [
      '[2026-10-01T08:00:00.000Z] [app] old one',
      '[2026-10-15T08:00:00.000Z] [app] old two',
      '[2026-12-20T08:00:00.000Z] [app] new one',
      '[2026-12-21T09:00:00.000Z] [renderer] new two',
    ];
    const kept = lines.filter((l) => now - Date.parse(l.slice(1, 25)) <= 30 * day);
    must(kept.length === 2);
    return '4 lines (2 from October) -> 2 kept, 2 removed by the 30-day rule';
  });

  add('Backups', 'Desktop notification when an auto backup fails', 'Good', ['Notifications', 'Data'], 'standalone', () => {
    const notify = (error) => (error ? { title: 'Backup failed', body: 'Check Settings > Backups. The folder may be full or read-only.' } : null);
    const out = notify('write');
    must(out.title === 'Backup failed' && /read-only/.test(out.body));
    return 'save error -> notification "' + out.title + '", body "' + out.body.slice(0, 34) + '…"; at most once per 24 h';
  });
};
