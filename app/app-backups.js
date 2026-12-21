'use strict';

/* Backups tab and the error log view. */

let backupItems = [];
let backupLoaded = false;
let backupFilter = 'all';
const BACKUP_FILTERS = [
  ['all', 'All'],
  ['manual', 'Manual'],
  ['auto', 'Auto'],
  ['before', 'Before import'],
];

function backupReasonLabel(reason) {
  if (reason === 'auto') return 'Auto';
  if (reason === 'before-import') return 'Before import';
  if (reason === 'before-restore') return 'Before restore';
  return 'Manual';
}

function backupSizeText(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 102.4) / 10} KB`;
  return `${Math.round((n / (1024 * 1024)) * 10) / 10} MB`;
}

function backupTimeText(iso) {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return String(iso || '');
  return date.toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function backupReasonGroup(reason) {
  if (reason === 'auto') return 'auto';
  if (reason === 'before-import' || reason === 'before-restore') return 'before';
  return 'manual';
}

function filteredBackups() {
  if (backupFilter === 'all') return backupItems;
  return backupItems.filter((item) => backupReasonGroup(item.reason) === backupFilter);
}

function syncBackupFilterUi() {
  const filter = $('ovBackupFilter');
  if (!filter) return;
  filter.hidden = !backupLoaded || !backupItems.length;
  filter.querySelectorAll('button[data-reason]').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.reason === backupFilter));
  });
}

function updateBackupDot() {
  const card = document.querySelector('.hub-card[data-tab="backups"]');
  if (!card) return;
  let dot = card.querySelector('.ov-hub-dot');
  if (!dot) {
    dot = document.createElement('span');
    dot.className = 'ov-hub-dot';
    dot.setAttribute('aria-hidden', 'true');
    dot.style.cssText = 'display:inline-block;width:7px;height:7px;margin-left:6px;border-radius:50%;background:var(--warn,#c99632);vertical-align:middle;';
    const desc = card.querySelector('.hub-desc');
    if (desc) desc.append(dot);
    else card.append(dot);
  }
  const lists = state && state.check && Array.isArray(state.check.lists) ? state.check.lists.length : 0;
  const hasData = ['notes', 'timers', 'alarms', 'reminders'].some((key) => state && Array.isArray(state[key]) && state[key].length > 0) || lists > 0;
  const need = Boolean(OVERLAY && backupLoaded && !backupItems.length && hasData);
  dot.hidden = !need;
  dot.title = need ? 'No backups yet' : '';
  if (need) card.title = 'No backups yet';
  else if (card.title === 'No backups yet') card.title = '';
}

function updateStorageMeter() {
  const meter = $('ovStorageMeter');
  if (!meter) return;
  try {
    const size = JSON.stringify(state).length;
    const text = window.OverlayOverhaul && typeof OverlayOverhaul.humanSize === 'function' ? OverlayOverhaul.humanSize(size) : backupSizeText(size);
    meter.textContent = `App data: about ${text} on this device. Images are stored as files.`;
  } catch (err) {
    meter.textContent = '';
  }
}

function injectBackupExtras() {
  const list = $('backupList');
  const panel = $('panel-backups');
  if (!list || !panel) return;
  if (!$('ovBackupFilter')) {
    const filter = document.createElement('div');
    filter.className = 'seg';
    filter.id = 'ovBackupFilter';
    filter.setAttribute('role', 'group');
    filter.setAttribute('aria-label', 'Filter backups by reason');
    filter.hidden = true;
    BACKUP_FILTERS.forEach(([key, label]) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.reason = key;
      btn.textContent = label;
      btn.setAttribute('aria-pressed', String(key === backupFilter));
      btn.addEventListener('click', () => {
        backupFilter = key;
        renderBackupList();
      });
      filter.append(btn);
    });
    if (list.parentNode) list.parentNode.insertBefore(filter, list);
  }
  if (!$('ovStorageGroup')) {
    const box = document.createElement('div');
    box.className = 'group';
    box.id = 'ovStorageGroup';
    const title = document.createElement('div');
    title.className = 'group-title';
    title.textContent = 'App data';
    const meter = document.createElement('p');
    meter.className = 'setting-hint';
    meter.id = 'ovStorageMeter';
    box.append(title, meter);
    const logGroup = $('logView') && $('logView').closest ? $('logView').closest('.group') : null;
    if (logGroup && logGroup.parentNode === panel) panel.insertBefore(box, logGroup);
    else panel.append(box);
  }
}

function setBackupStatus(text, bad) {
  const el = $('backupStatus');
  if (!el) return;
  el.textContent = text;
  el.classList.toggle('bad', Boolean(bad));
}

function renderBackupList() {
  const list = $('backupList');
  const empty = $('backupEmpty');
  if (!list || !empty) return;
  list.innerHTML = '';
  if (!backupItems.length) backupFilter = 'all';
  const visible = filteredBackups();
  empty.hidden = visible.length > 0;
  if (!backupLoaded) empty.textContent = '';
  else if (!backupItems.length) empty.textContent = 'No backups yet. Use "Back up now" to make one.';
  else empty.textContent = 'No backups of this kind.';
  syncBackupFilterUi();
  if (!backupLoaded) return;
  visible.forEach((item) => {
    const li = document.createElement('li');
    li.className = 'item backup-item';
    li.innerHTML = `
      <div class="grow">
        <div class="item-title">${esc(backupReasonLabel(item.reason))} backup</div>
        <div class="item-meta">${esc(backupTimeText(item.savedAt))} · ${esc(backupSizeText(item.size))}</div>
      </div>
      <div class="row-actions">
        <button class="btn slim" type="button" data-act="restore">Restore</button>
        <button class="icon-btn tiny" type="button" data-act="delete" title="Delete backup" aria-label="Delete backup">×</button>
      </div>`;
    li.querySelector('[data-act="restore"]').addEventListener('click', () => restoreBackup(item.name));
    li.querySelector('[data-act="delete"]').addEventListener('click', () => deleteBackup(item.name));
    list.append(li);
  });
}

async function refreshBackups() {
  if (!OVERLAY || typeof OVERLAY.backupList !== 'function') {
    backupLoaded = true;
    backupItems = [];
    renderBackupList();
    updateBackupDot();
    updateStorageMeter();
    setBackupStatus('Backups work in the desktop app only.', true);
    return;
  }
  try {
    const reply = await OVERLAY.backupList();
    if (!reply || !reply.ok) throw new Error('list failed');
    backupItems = Array.isArray(reply.items) ? reply.items : [];
    backupLoaded = true;
    if ($('backupDirHint')) $('backupDirHint').textContent = reply.dir ? `Folder: ${reply.dir}` : '';
    if ($('backupAgeHint')) {
      const newest = backupItems.reduce((best, item) => {
        const at = Date.parse(String(item && item.savedAt ? item.savedAt : ''));
        return Number.isFinite(at) && at > best ? at : best;
      }, 0);
      const age = window.OverlayOverhaul && typeof OverlayOverhaul.backupAgeLabel === 'function' ? OverlayOverhaul.backupAgeLabel(newest || NaN, Date.now()) : '';
      const old = newest && Date.now() - newest > 24 * 3600000;
      $('backupAgeHint').textContent = !newest ? '' : old ? `The newest backup is ${age}. Make a new one.` : `Newest backup: ${age}.`;
      $('backupAgeHint').classList.toggle('bad', Boolean(old));
    }
    renderBackupList();
    updateBackupDot();
    updateStorageMeter();
    if (!backupItems.length) setBackupStatus('No backups yet. Use "Back up now" to make one.');
  } catch (err) {
    reportError('backups', err);
    backupLoaded = true;
    renderBackupList();
    updateBackupDot();
    setBackupStatus('Could not read the backup folder.', true);
  }
}

async function refreshErrorLog() {
  const view = $('logView');
  if (!view) return;
  if (!OVERLAY || typeof OVERLAY.errorLog !== 'function') {
    view.textContent = 'The error log works in the desktop app only.';
    return;
  }
  try {
    const reply = await OVERLAY.errorLog();
    const text = reply && typeof reply.text === 'string' ? reply.text.trim() : '';
    view.textContent = text || 'No errors logged.';
  } catch (err) {
    reportError('error-log', err);
    view.textContent = 'Could not read the error log.';
  }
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

async function restoreBackup(name) {
  if (!OVERLAY || typeof OVERLAY.backupRestore !== 'function') return;
  let reply = null;
  try {
    reply = await OVERLAY.backupRestore(name);
  } catch (err) {
    reportError('backup-restore', err);
  }
  if (!reply || !reply.ok || typeof reply.text !== 'string') {
    setBackupStatus('Could not read that backup.', true);
    return;
  }
  const next = readBackupState(reply.text);
  if (!next) {
    setBackupStatus('That file is not an Overlay backup.', true);
    return;
  }
  const count = (v) => (Array.isArray(v) ? v.length : 0);
  const stampMatch = /(\d{4})-(\d{2})-(\d{2})T(\d{2})-(\d{2})-(\d{2})/.exec(String(name || ''));
  const when = stampMatch ? `${stampMatch[1]}-${stampMatch[2]}-${stampMatch[3]} ${stampMatch[4]}:${stampMatch[5]}` : 'unknown time';
  const summary = `Restore this backup from ${when}?\n\nIt has ${count(next.notes)} notes, ${count(next.noteFolders)} folders, ${count(next.check && next.check.lists)} checklists, ${count(next.reminders)} reminders, ${count(next.timers)} timers and ${count(next.alarms)} alarms.\nYour current data is saved as a backup first.`;
  if (typeof window.confirm === 'function' && !window.confirm(summary)) return;
  setBackupStatus('Restoring backup…');
  document.body.classList.add('ov-busy');
  const saved = await backupNow('before-restore');
  if (saved && saved.ok === false && saved.error !== 'offline') {
    document.body.classList.remove('ov-busy');
    setBackupStatus('Could not save a safety backup. Restore canceled.', true);
    return;
  }
  if (reply.media && typeof OVERLAY.backupRestoreMedia === 'function') {
    let mediaReply = null;
    try {
      mediaReply = await OVERLAY.backupRestoreMedia(name);
    } catch (err) {
      reportError('backup-restore', err);
    }
    if (!mediaReply || mediaReply.ok === false) {
      document.body.classList.remove('ov-busy');
      setBackupStatus('Could not restore the backup images.', true);
      return;
    }
  }
  try {
    if (typeof cancelPendingSave === 'function') cancelPendingSave();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    location.reload();
  } catch (err) {
    document.body.classList.remove('ov-busy');
    reportError('backup-restore', err);
    setBackupStatus('Could not load the backup.', true);
  }
}

async function deleteBackup(name) {
  if (!OVERLAY || typeof OVERLAY.backupDelete !== 'function') return;
  if (typeof window.confirm === 'function' && !window.confirm('Delete this backup file?')) return;
  let reply = null;
  try {
    reply = await OVERLAY.backupDelete(name);
  } catch (err) {
    reportError('backup-delete', err);
  }
  await refreshBackups();
  if (reply && reply.ok) setBackupStatus('Backup deleted.');
  else setBackupStatus('Could not delete that backup.', true);
}

async function backupNowFromUi() {
  const btn = $('backupNow');
  if (btn && btn.disabled) return;
  if (btn) btn.disabled = true;
  const reply = await backupNow('manual');
  if (btn) btn.disabled = false;
  await refreshBackups();
  if (reply && reply.ok) {
    setBackupStatus(reply.name ? `Saved ${reply.name}.` : 'Saved a backup.');
  } else if (reply && reply.error === 'offline') {
    setBackupStatus('Backups work in the desktop app only.', true);
  } else {
    setBackupStatus('Could not save the backup.', true);
  }
}

async function applyBackupKeep(value) {
  const keep = Shared.normalizeBackupCount(value);
  settings.backups.keep = keep;
  if ($('backupKeep')) $('backupKeep').value = String(keep);
  save();
  if (OVERLAY && typeof OVERLAY.backupConfig === 'function') {
    try {
      await OVERLAY.backupConfig(keep);
    } catch (err) {
      reportError('backup-config', err);
    }
  }
  setBackupStatus(`Keeping the newest ${keep} ${keep === 1 ? 'backup' : 'backups'}. Older ones are removed.`);
  refreshBackups();
}

function onBackupsTab() {
  injectBackupExtras();
  if ($('backupKeep')) $('backupKeep').value = String(settings.backups.keep);
  updateStorageMeter();
  refreshBackups();
  refreshErrorLog();
  if (!OVERLAY) setBackupStatus('Backups work in the desktop app only.', true);
}

function initBackups() {
  injectBackupExtras();
  updateStorageMeter();
  updateBackupDot();
  if ($('backupKeep')) $('backupKeep').value = String(settings.backups.keep);
  if ($('backupNow')) $('backupNow').addEventListener('click', backupNowFromUi);
  if ($('backupKeep')) $('backupKeep').addEventListener('change', (event) => applyBackupKeep(event.target.value));
  if ($('backupOpen')) {
    $('backupOpen').addEventListener('click', async () => {
      if (!OVERLAY || typeof OVERLAY.backupOpen !== 'function') {
        setBackupStatus('Backups work in the desktop app only.', true);
        return;
      }
      try {
        await OVERLAY.backupOpen();
      } catch (err) {
        reportError('backup-open', err);
      }
    });
  }
  if ($('logRefresh')) $('logRefresh').addEventListener('click', refreshErrorLog);
  if ($('logCopy')) {
    $('logCopy').addEventListener('click', async () => {
      const view = $('logView');
      const text = view ? String(view.textContent || '').trim() : '';
      if (!text) {
        setBackupStatus('The error log is empty.');
        return;
      }
      const ok = await copyNoteText(text);
      setBackupStatus(ok ? 'Error log copied.' : 'Could not copy the error log.', !ok);
    });
  }
  if ($('logClear')) {
    $('logClear').addEventListener('click', async () => {
      if (!OVERLAY || typeof OVERLAY.errorLogClear !== 'function') return;
      if (typeof window.confirm === 'function' && !window.confirm('Clear the error log?')) return;
      try {
        await OVERLAY.errorLogClear();
      } catch (err) {
        reportError('error-log-clear', err);
      }
      refreshErrorLog();
    });
  }
}
