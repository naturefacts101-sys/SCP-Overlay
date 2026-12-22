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

/* ---------- v2.23 Good/Great ideas: extra backup state ---------- */

const OI_BACKUP_PREFS_KEY = 'overlay_ideas_v1_backups_prefs';
const OI_BACKUP_KINDS = [
  ['auto', 'Auto backups'],
  ['manual', 'Manual backups'],
  ['before-import', 'Before import'],
  ['before-restore', 'Before restore'],
];
let oiBackupPrefsCache = null;
let oiBackupFailure = null;
const oiDroppedBackups = new Map();
const oiSelectedBackups = new Set();
let oiErrorLogRaw = '';

function oiBackupIdea() {
  return window.OverlayIdeasBackups || null;
}

function oiBackupDefaults() {
  return {
    keepByKind: {},
    pins: {},
    options: { monthlySnapshots: true, autoMaxAgeDays: 0 },
    textOnly: false,
    logRedact: true,
    logGroup: true,
    failure: null,
  };
}

function oiBackupNormPrefs(raw) {
  const IB = oiBackupIdea();
  if (IB && typeof IB.normalizeBackupPrefs === 'function') return IB.normalizeBackupPrefs(raw);
  const out = oiBackupDefaults();
  const src = raw && typeof raw === 'object' ? raw : {};
  if (src.keepByKind && typeof src.keepByKind === 'object') {
    OI_BACKUP_KINDS.forEach(([kind]) => {
      const n = Number(src.keepByKind[kind]);
      if (Number.isFinite(n)) out.keepByKind[kind] = Math.min(20, Math.max(1, Math.round(n)));
    });
  }
  if (src.pins && typeof src.pins === 'object') {
    (Array.isArray(src.pins) ? src.pins : Object.keys(src.pins)).forEach((name) => {
      if (typeof name === 'string' && name && (src.pins === name || src.pins[name])) out.pins[name] = true;
    });
  }
  if (src.options && typeof src.options === 'object') {
    out.options.monthlySnapshots = src.options.monthlySnapshots !== false;
    const days = Number(src.options.autoMaxAgeDays);
    out.options.autoMaxAgeDays = Number.isFinite(days) ? Math.min(365, Math.max(0, Math.floor(days))) : 0;
  }
  out.textOnly = src.textOnly === true;
  out.logRedact = src.logRedact !== false;
  out.logGroup = src.logGroup !== false;
  out.failure = src.failure && typeof src.failure === 'object' ? src.failure : null;
  return out;
}

function oiBackupPrefs() {
  if (oiBackupPrefsCache) return oiBackupPrefsCache;
  let raw = null;
  try {
    if (typeof localStorage !== 'undefined') raw = JSON.parse(localStorage.getItem(OI_BACKUP_PREFS_KEY) || 'null');
  } catch (err) {
    raw = null;
  }
  oiBackupPrefsCache = oiBackupNormPrefs(raw);
  if (oiBackupPrefsCache.failure) oiBackupFailure = oiBackupPrefsCache.failure;
  return oiBackupPrefsCache;
}

function oiBackupSavePrefs() {
  try {
    if (typeof localStorage !== 'undefined' && oiBackupPrefsCache) localStorage.setItem(OI_BACKUP_PREFS_KEY, JSON.stringify(oiBackupPrefsCache));
  } catch (err) {
    /* storage may be full */
  }
}

function oiBackupPayload(prefs, baseKeep) {
  const IB = oiBackupIdea();
  if (IB && typeof IB.keepPayload === 'function') return IB.keepPayload(prefs, baseKeep);
  return {
    keep: Shared.normalizeBackupCount(baseKeep),
    keepByKind: Object.assign({}, prefs.keepByKind),
    pins: Object.assign({}, prefs.pins),
    options: Object.assign({}, prefs.options),
  };
}

function oiBackupPlanItems() {
  return backupItems.map((item) => ({ name: item.name, reason: item.reason, savedAt: item.savedAt, size: item.size, pinned: Boolean(item.pinned) }));
}

function oiBackupPreviewRemovals(prefs, baseKeep, fallbackNumber) {
  const IB = oiBackupIdea();
  if (IB && typeof IB.previewRemovals === 'function') return IB.previewRemovals(oiBackupPlanItems(), Object.assign({ now: Date.now() }, oiBackupPayload(prefs, baseKeep)));
  if (Array.isArray(fallbackNumber)) return fallbackNumber;
  const limit = Shared.normalizeBackupCount(baseKeep);
  return backupItems.slice(limit).map((item) => item.name);
}

function oiBackupItemName(name) {
  if (name === 'auto') return 'Auto backup';
  if (name === 'before-import') return 'Before import backup';
  if (name === 'before-restore') return 'Before restore backup';
  return 'Manual backup';
}

function oiBackupSavedLabel(name) {
  const item = backupItems.find((row) => row.name === name);
  if (!item) return name;
  return `${oiBackupItemName(item.reason)} from ${backupTimeText(item.savedAt)}`;
}

/* Persist the failure badge so it shows before the next backup runs. */
function setBackupFailure(error) {
  oiBackupFailure = error ? { at: new Date().toISOString(), error: String(error || '') } : null;
  const prefs = oiBackupPrefs();
  prefs.failure = oiBackupFailure;
  oiBackupSavePrefs();
  updateBackupDot();
}

/* ---------- v2.23: choose restore sections and undo the last restore ---------- */

const RESTORE_UNDO_KEY = 'overlay_restore_undo';
const RESTORE_SECTIONS = [
  { id: 'notes', label: 'Notes & folders', keys: ['notes', 'noteFolders'] },
  { id: 'checklists', label: 'Checklists & saved lists', keys: ['check', 'pinned'] },
  { id: 'timers', label: 'Timers', keys: ['timers', 'timerPresets', 'timer'] },
  { id: 'alarms', label: 'Alarms', keys: ['alarms'] },
  { id: 'reminders', label: 'Reminders', keys: ['reminders', 'snoozes'] },
  { id: 'stopwatch', label: 'Stopwatch & stats', keys: ['stopwatch', 'stats'] },
  { id: 'calc', label: 'Calc & saved sheets', keys: ['calc'] },
  { id: 'settings', label: 'Settings', keys: ['settings'] },
];

function restoreSectionIds() {
  return RESTORE_SECTIONS.map((section) => section.id);
}

function normalizeRestoreSections(list) {
  const wanted = new Set(Array.isArray(list) ? list : []);
  return restoreSectionIds().filter((id) => wanted.has(id));
}

function cloneRestoreValue(value) {
  if (Array.isArray(value)) return value.map(cloneRestoreValue);
  if (value && typeof value === 'object') {
    const out = {};
    Object.keys(value).forEach((key) => {
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') return;
      out[key] = cloneRestoreValue(value[key]);
    });
    return out;
  }
  return value;
}

/* Merge only the chosen sections of a backup into the current state.
   A chosen section that the backup does not have goes back to its empty default. */
function mergeRestoreSections(currentState, backupState, sections) {
  const current = currentState && typeof currentState === 'object' && !Array.isArray(currentState) ? currentState : {};
  const backup = backupState && typeof backupState === 'object' && !Array.isArray(backupState) ? backupState : {};
  const ids = normalizeRestoreSections(sections);
  if (!ids.length) return null;
  const merged = cloneRestoreValue(current);
  ids.forEach((id) => {
    const section = RESTORE_SECTIONS.find((item) => item.id === id);
    if (!section) return;
    section.keys.forEach((key) => {
      if (Object.prototype.hasOwnProperty.call(backup, key)) merged[key] = cloneRestoreValue(backup[key]);
      else delete merged[key];
    });
  });
  return merged;
}

function backupSummaryText(next, name) {
  const count = (value) => (Array.isArray(value) ? value.length : 0);
  const stampMatch = /(\d{4})-(\d{2})-(\d{2})T(\d{2})-(\d{2})-(\d{2})/.exec(String(name || ''));
  const when = stampMatch ? `${stampMatch[1]}-${stampMatch[2]}-${stampMatch[3]} ${stampMatch[4]}:${stampMatch[5]}` : 'unknown time';
  return `Backup from ${when}: ${count(next.notes)} notes, ${count(next.noteFolders)} folders, ${count(next.check && next.check.lists)} checklists, ${count(next.reminders)} reminders, ${count(next.timers)} timers and ${count(next.alarms)} alarms.`;
}

function readRestoreUndo(storage) {
  const store = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
  if (!store) return null;
  try {
    const raw = JSON.parse(store.getItem(RESTORE_UNDO_KEY) || 'null');
    if (!raw || typeof raw !== 'object' || typeof raw.name !== 'string' || !raw.name) return null;
    return {
      name: raw.name.slice(0, 200),
      at: typeof raw.at === 'string' ? raw.at.slice(0, 40) : '',
      from: typeof raw.from === 'string' ? raw.from.slice(0, 200) : '',
      sections: normalizeRestoreSections(raw.sections),
    };
  } catch (err) {
    return null;
  }
}

function writeRestoreUndo(marker, storage) {
  const store = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
  if (!store) return null;
  const clean = {
    name: String((marker && marker.name) || '').slice(0, 200),
    at: String((marker && marker.at) || new Date().toISOString()).slice(0, 40),
    from: String((marker && marker.from) || '').slice(0, 200),
    sections: normalizeRestoreSections(marker && marker.sections),
  };
  if (!clean.name) return null;
  try {
    store.setItem(RESTORE_UNDO_KEY, JSON.stringify(clean));
    return clean;
  } catch (err) {
    return null;
  }
}

function clearRestoreUndo(storage) {
  const store = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
  if (!store) return;
  try {
    store.removeItem(RESTORE_UNDO_KEY);
  } catch (err) {
    /* storage may be full or blocked */
  }
}

function restoreUndoTarget(marker, items) {
  if (!marker || typeof marker.name !== 'string' || !marker.name) return null;
  return (Array.isArray(items) ? items : []).find((item) => item && item.name === marker.name) || null;
}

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
  const desc = card.querySelector('.hub-desc');
  const host = desc || card;
  let dot = card.querySelector('.ov-hub-dot');
  if (!dot) {
    dot = document.createElement('span');
    dot.className = 'ov-hub-dot';
    dot.setAttribute('aria-hidden', 'true');
    dot.style.cssText = 'display:inline-block;width:7px;height:7px;margin-left:6px;border-radius:50%;background:var(--warn,#c99632);vertical-align:middle;';
    host.append(dot);
  }
  let count = card.querySelector('.oi-backups-hub-count');
  if (!count) {
    count = document.createElement('span');
    count.className = 'oi-badge oi-backups-hub-count';
    count.style.marginLeft = '6px';
    host.append(count);
  }
  const lists = state && state.check && Array.isArray(state.check.lists) ? state.check.lists.length : 0;
  const hasData = ['notes', 'timers', 'alarms', 'reminders'].some((key) => state && Array.isArray(state[key]) && state[key].length > 0) || lists > 0;
  const need = Boolean(OVERLAY && backupLoaded && !backupItems.length && hasData);
  const failed = oiBackupFailure || oiBackupPrefs().failure || null;
  dot.style.background = failed ? 'var(--danger,#e05555)' : 'var(--warn,#c99632)';
  dot.hidden = !(need || failed);
  dot.title = failed ? 'The last automatic backup failed' : need ? 'No backups yet' : '';
  if (failed) card.title = 'The last automatic backup failed. Open Backups to check.';
  else if (need) card.title = 'No backups yet';
  else if (card.title === 'No backups yet' || card.title === 'The last automatic backup failed. Open Backups to check.') card.title = '';
  const n = backupLoaded ? backupItems.length : 0;
  count.textContent = backupLoaded ? `${n} saved` : '';
  count.hidden = !backupLoaded;
  count.classList.toggle('danger', Boolean(failed));
  count.classList.toggle('ok', !failed && !need);
  count.title = failed ? 'Last automatic backup failed' : `${n} backup${n === 1 ? '' : 's'} in the backup folder`;
}

function updateStorageMeter() {
  const meter = $('ovStorageMeter');
  if (!meter) return;
  try {
    const size = JSON.stringify(state).length;
    const text = window.OverlayOverhaul && typeof OverlayOverhaul.humanSize === 'function' ? OverlayOverhaul.humanSize(size) : backupSizeText(size);
    const limit = Shared.BACKUP_LIMIT || 8 * 1024 * 1024;
    const IB = oiBackupIdea();
    const near = IB && typeof IB.nearLimit === 'function' ? IB.nearLimit(size, limit) : { level: size >= limit * 0.8 ? 'warn' : 'ok', text: backupSizeText(limit) };
    let line = `App data: about ${text} on this device. Images are stored as files.`;
    if (near.level !== 'ok') line += ` ${near.level === 'over' ? 'Over' : 'Near'} the ${near.text} backup size limit.`;
    meter.textContent = line;
    meter.classList.toggle('bad', near.level === 'over');
    meter.classList.toggle('oi-warn', near.level === 'warn');
  } catch (err) {
    meter.textContent = '';
  }
}

/* ---------- v2.23 Good/Great ideas: extra Backups controls ---------- */

function oiBackupsSetLine(id, text, kind) {
  const node = $(id);
  if (!node) return;
  node.textContent = text || '';
  node.hidden = !text;
  node.classList.toggle('bad', kind === 'bad');
  node.classList.toggle('oi-warn', kind === 'warn');
}

function oiBackupsBuildExtras(panel, list) {
  const keepField = $('backupKeep') && $('backupKeep').closest ? $('backupKeep').closest('.field') : null;
  if (!$('oiBackupsKeepBox')) {
    const box = document.createElement('div');
    box.className = 'oi-box oi-backups-keepbox';
    box.id = 'oiBackupsKeepBox';
    const title = document.createElement('div');
    title.className = 'oi-title';
    title.textContent = 'Keep counts and options';
    const grid = document.createElement('div');
    grid.className = 'oi-backups-keep-grid';
    OI_BACKUP_KINDS.forEach(([kind, label]) => {
      const lab = document.createElement('label');
      lab.className = 'oi-backups-keep-field';
      const span = document.createElement('span');
      span.className = 'mini-label';
      span.textContent = label;
      const input = document.createElement('input');
      input.type = 'number';
      input.min = '1';
      input.max = '20';
      input.step = '1';
      input.id = `oiBackupsKeep-${kind}`;
      input.className = 'oi-input oi-backups-keep-input';
      input.dataset.keepKind = kind;
      input.placeholder = 'Same as above';
      input.setAttribute('aria-label', `Keep how many ${label.toLowerCase()}`);
      lab.append(span, input);
      grid.append(lab);
    });
    const opts = document.createElement('div');
    opts.className = 'oi-row oi-backups-keep-options';
    [['monthly', 'Keep one snapshot per month beyond the keep count'], ['autoclean', 'Delete auto backups older than 7 days'], ['textonly', 'Text only backups: skip images']].forEach(([key, label]) => {
      const wrap = document.createElement('label');
      wrap.className = 'oi-backups-check';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.id = `oiBackupsOpt-${key}`;
      const span = document.createElement('span');
      span.textContent = label;
      wrap.append(input, span);
      opts.append(wrap);
    });
    box.append(title, grid, opts);
    if (keepField && keepField.parentNode) keepField.parentNode.insertBefore(box, keepField.nextSibling);
    else if (list.parentNode) list.parentNode.insertBefore(box, list);
  }
  if (!$('oiBackupsSummary')) {
    const sum = document.createElement('div');
    sum.className = 'oi-row oi-backups-summary';
    sum.id = 'oiBackupsSummary';
    const total = document.createElement('span');
    total.id = 'oiBackupsTotal';
    total.className = 'oi-note';
    total.textContent = 'Loading backups…';
    const restoreNewest = document.createElement('button');
    restoreNewest.type = 'button';
    restoreNewest.id = 'oiBackupsRestoreNewest';
    restoreNewest.className = 'oi-btn';
    restoreNewest.textContent = 'Restore newest';
    restoreNewest.title = 'Restore the newest backup';
    const delSelected = document.createElement('button');
    delSelected.type = 'button';
    delSelected.id = 'oiBackupsDeleteSelected';
    delSelected.className = 'oi-btn danger';
    delSelected.textContent = 'Delete selected';
    delSelected.disabled = true;
    const cleanAuto = document.createElement('button');
    cleanAuto.type = 'button';
    cleanAuto.id = 'oiBackupsCleanAuto';
    cleanAuto.className = 'oi-btn';
    cleanAuto.textContent = 'Clean old auto backups';
    cleanAuto.title = 'Delete auto backups older than 7 days (pinned ones stay)';
    const exportText = document.createElement('button');
    exportText.type = 'button';
    exportText.id = 'oiBackupsExportText';
    exportText.className = 'oi-btn';
    exportText.textContent = 'Export text-only backup';
    exportText.title = 'Save a backup file without note images';
    sum.append(total, restoreNewest, delSelected, cleanAuto, exportText);
    if (list.parentNode) list.parentNode.insertBefore(sum, list);
  }
  if (!$('oiBackupsPrunePreview')) {
    const p = document.createElement('p');
    p.id = 'oiBackupsPrunePreview';
    p.className = 'setting-hint oi-backups-preview';
    p.hidden = true;
    const sum = $('oiBackupsSummary');
    if (sum && sum.parentNode) sum.parentNode.insertBefore(p, sum.nextSibling);
    else panel.append(p);
  }
  if (!$('oiBackupsDropHint')) {
    const p = document.createElement('p');
    p.id = 'oiBackupsDropHint';
    p.className = 'setting-hint';
    p.textContent = 'Drop a backup .json file on this tab to restore it.';
    const preview = $('oiBackupsPrunePreview');
    if (preview && preview.parentNode) preview.parentNode.insertBefore(p, preview.nextSibling);
    else panel.append(p);
  }
  if (!$('oiBackupsFolderWarn')) {
    const p = document.createElement('p');
    p.id = 'oiBackupsFolderWarn';
    p.className = 'setting-hint oi-backups-folder-warn';
    p.hidden = true;
    const hint = $('backupDirHint');
    if (hint && hint.parentNode) hint.parentNode.insertBefore(p, hint.nextSibling);
    else panel.append(p);
  }
  const logView = $('logView');
  if (logView && !$('oiBackupsLogBar')) {
    const bar = document.createElement('div');
    bar.id = 'oiBackupsLogBar';
    bar.className = 'oi-backups-logbar';
    const row = document.createElement('div');
    row.className = 'oi-row';
    const search = document.createElement('input');
    search.type = 'search';
    search.id = 'oiBackupsLogSearch';
    search.className = 'oi-input oi-backups-logsearch';
    search.placeholder = 'Search the error log';
    search.setAttribute('aria-label', 'Search the error log');
    const source = document.createElement('select');
    source.id = 'oiBackupsLogSource';
    source.className = 'oi-select';
    source.setAttribute('aria-label', 'Filter the error log by source');
    const allOpt = document.createElement('option');
    allOpt.value = 'all';
    allOpt.textContent = 'All sources';
    source.append(allOpt);
    const groupLabel = document.createElement('label');
    groupLabel.className = 'oi-backups-check';
    const group = document.createElement('input');
    group.type = 'checkbox';
    group.id = 'oiBackupsLogGroup';
    const groupSpan = document.createElement('span');
    groupSpan.textContent = 'Group repeats';
    groupLabel.append(group, groupSpan);
    const redactLabel = document.createElement('label');
    redactLabel.className = 'oi-backups-check';
    const redact = document.createElement('input');
    redact.type = 'checkbox';
    redact.id = 'oiBackupsLogRedact';
    const redactSpan = document.createElement('span');
    redactSpan.textContent = 'Hide user names and paths';
    redactLabel.append(redact, redactSpan);
    const exportBtn = document.createElement('button');
    exportBtn.type = 'button';
    exportBtn.id = 'oiBackupsLogExport';
    exportBtn.className = 'oi-btn';
    exportBtn.textContent = 'Export log';
    row.append(search, source, groupLabel, redactLabel, exportBtn);
    const count = document.createElement('div');
    count.id = 'oiBackupsLogCount';
    count.className = 'oi-note';
    bar.append(row, count);
    const groupEl = logView.closest ? logView.closest('.group') : null;
    if (groupEl && groupEl.parentNode === panel) groupEl.insertBefore(bar, logView);
    else if (logView.parentNode) logView.parentNode.insertBefore(bar, logView);
    const hint = groupEl ? groupEl.querySelector('.setting-hint') : null;
    if (hint) hint.textContent = 'Errors from this app only. Lines older than 30 days drop off. Clear log keeps a copy as overlay-errors.log.bak.';
  }
}

function oiBackupsSyncUi() {
  const prefs = oiBackupPrefs();
  OI_BACKUP_KINDS.forEach(([kind]) => {
    const input = $(`oiBackupsKeep-${kind}`);
    if (input && document.activeElement !== input) input.value = prefs.keepByKind[kind] ? String(prefs.keepByKind[kind]) : '';
  });
  const monthly = $('oiBackupsOpt-monthly');
  if (monthly) monthly.checked = prefs.options.monthlySnapshots !== false;
  const auto = $('oiBackupsOpt-autoclean');
  if (auto) auto.checked = Number(prefs.options.autoMaxAgeDays) > 0;
  const textonly = $('oiBackupsOpt-textonly');
  if (textonly) textonly.checked = prefs.textOnly === true;
  const group = $('oiBackupsLogGroup');
  if (group) group.checked = prefs.logGroup !== false;
  const redact = $('oiBackupsLogRedact');
  if (redact) redact.checked = prefs.logRedact !== false;
}

function oiBackupsUpdateUi() {
  const IB = oiBackupIdea();
  const total = $('oiBackupsTotal');
  if (total) {
    if (!backupLoaded) total.textContent = 'Loading backups…';
    else if (IB && typeof IB.totalLine === 'function') total.textContent = IB.totalLine(backupItems);
    else total.textContent = backupItems.length ? `${backupItems.length} backup${backupItems.length === 1 ? '' : 's'}` : 'No backups yet.';
  }
  const newest = $('oiBackupsRestoreNewest');
  if (newest) {
    newest.disabled = !backupLoaded || !backupItems.length;
    newest.title = backupItems.length ? `Restore the newest backup (${backupTimeText(backupItems[0].savedAt)})` : 'No backups to restore';
  }
  const cleanAuto = $('oiBackupsCleanAuto');
  if (cleanAuto) {
    const old = IB && typeof IB.oldAutoNames === 'function' ? IB.oldAutoNames(backupItems, Date.now(), 7) : [];
    cleanAuto.disabled = !old.length;
    cleanAuto.title = old.length ? `Delete ${old.length} auto backup${old.length === 1 ? '' : 's'} older than 7 days` : 'No unpinned auto backups older than 7 days';
  }
  const delSel = $('oiBackupsDeleteSelected');
  if (delSel) {
    const live = backupItems.filter((item) => oiSelectedBackups.has(item.name)).length;
    delSel.disabled = live === 0;
    delSel.textContent = live ? `Delete selected (${live})` : 'Delete selected';
  }
  const folderWarn = $('oiBackupsFolderWarn');
  if (folderWarn) {
    const bytes = backupItems.reduce((sum, item) => sum + (Number(item.size) || 0), 0);
    const lvl = IB && typeof IB.folderLevel === 'function' ? IB.folderLevel(bytes) : { level: bytes >= 200 * 1024 * 1024 ? 'over' : bytes >= 100 * 1024 * 1024 ? 'warn' : 'ok', text: backupSizeText(bytes) };
    let text = '';
    if (backupLoaded && lvl.level === 'over') text = `The backup folder is ${lvl.text}. Automatic backups are paused while it is over 200 MB.`;
    else if (backupLoaded && lvl.level === 'warn') text = `The backup folder is ${lvl.text}. Delete old backups to keep it small.`;
    oiBackupsSetLine('oiBackupsFolderWarn', text, lvl.level === 'over' ? 'bad' : 'warn');
  }
  updateStorageMeter();
  updateBackupDot();
}

/* ---------- v2.23 Good/Great ideas: actions ---------- */

function oiBackupsPlanRemovals(prefs, baseKeep) {
  const IB = oiBackupIdea();
  if (IB && typeof IB.prunePlan === 'function') {
    const cfg = Object.assign({ now: Date.now() }, oiBackupPayload(prefs, baseKeep));
    return IB.prunePlan(oiBackupPlanItems(), cfg).remove;
  }
  return oiBackupPreviewRemovals(prefs, baseKeep);
}

function oiBackupsShowPrune(names, keep) {
  const el = $('oiBackupsPrunePreview');
  if (!el) return;
  if (!names || !names.length) {
    el.hidden = true;
    el.textContent = '';
    el.classList.remove('oi-warn');
    return;
  }
  const shown = names.slice(0, 4).map(oiBackupSavedLabel).join('; ');
  const more = names.length > 4 ? `; and ${names.length - 4} more` : '';
  el.hidden = false;
  el.classList.add('oi-warn');
  el.textContent = `Keeping ${keep} would remove ${names.length} backup${names.length === 1 ? '' : 's'}: ${shown}${more}.`;
}

function oiBackupsNoteRemoved(names) {
  const el = $('oiBackupsPrunePreview');
  if (!el) return;
  el.classList.remove('oi-warn');
  el.hidden = !names.length;
  el.textContent = names.length ? `Removed ${names.length} older backup${names.length === 1 ? '' : 's'} with the new keep settings.` : '';
}

function oiBackupsConfirmPrune(names, keep) {
  if (!names || !names.length) return true;
  oiBackupsShowPrune(names, keep);
  if (typeof window.confirm !== 'function') return true;
  const shown = names.slice(0, 6).map((name) => `• ${oiBackupSavedLabel(name)}`).join('\n');
  const more = names.length > 6 ? `\n…and ${names.length - 6} more` : '';
  return window.confirm(`Keeping ${keep} removes ${names.length} backup${names.length === 1 ? '' : 's'}:\n\n${shown}${more}\n\nContinue?`);
}

async function oiBackupsPushConfig() {
  if (!OVERLAY || typeof OVERLAY.backupConfig !== 'function') return null;
  try {
    return await OVERLAY.backupConfig(oiBackupPayload(oiBackupPrefs(), settings.backups.keep));
  } catch (err) {
    reportError('backup-config', err);
    return null;
  }
}

async function oiBackupsOnConfigChange() {
  const prefs = oiBackupPrefs();
  const nextKeepByKind = {};
  OI_BACKUP_KINDS.forEach(([kind]) => {
    const input = $(`oiBackupsKeep-${kind}`);
    if (!input) return;
    const raw = String(input.value == null ? '' : input.value).trim();
    if (raw === '') return;
    const n = Number(raw);
    if (Number.isFinite(n)) nextKeepByKind[kind] = Math.min(20, Math.max(1, Math.round(n)));
  });
  const nextOptions = {
    monthlySnapshots: $('oiBackupsOpt-monthly') ? $('oiBackupsOpt-monthly').checked : prefs.options.monthlySnapshots,
    autoMaxAgeDays: $('oiBackupsOpt-autoclean') && $('oiBackupsOpt-autoclean').checked ? 7 : 0,
  };
  const next = Object.assign({}, prefs, { keepByKind: nextKeepByKind, options: nextOptions });
  const removed = backupLoaded ? oiBackupsPlanRemovals(next, settings.backups.keep) : [];
  if (removed.length && !oiBackupsConfirmPrune(removed, settings.backups.keep)) {
    oiBackupsSyncUi();
    oiBackupsShowPrune([], settings.backups.keep);
    setBackupStatus('Keep settings were not changed.');
    return;
  }
  oiBackupPrefsCache = oiBackupNormPrefs(next);
  oiBackupSavePrefs();
  await oiBackupsPushConfig();
  setBackupStatus(`Keep settings saved.${removed.length ? ` Removed ${removed.length} older backup${removed.length === 1 ? '' : 's'}.` : ''}`);
  oiBackupsNoteRemoved(removed);
  await refreshBackups();
  oiBackupsSyncUi();
}

function oiBackupsOnTextOnlyChange() {
  const el = $('oiBackupsOpt-textonly');
  const prefs = oiBackupPrefs();
  prefs.textOnly = Boolean(el && el.checked);
  oiBackupSavePrefs();
  setBackupStatus(prefs.textOnly ? 'Backups will skip note images. Export uses text-only files.' : 'Backups can include note images again.');
}

async function oiBackupsTogglePin(item) {
  const prefs = oiBackupPrefs();
  const pins = Object.assign({}, prefs.pins);
  if (item.pinned) delete pins[item.name];
  else pins[item.name] = true;
  oiBackupPrefsCache = Object.assign({}, prefs, { pins });
  oiBackupSavePrefs();
  await oiBackupsPushConfig();
  setBackupStatus(item.pinned ? 'Backup unpinned.' : 'Backup pinned. Pruning will keep it.');
  await refreshBackups();
}

async function oiBackupsCopyJson(item) {
  if (!OVERLAY || typeof OVERLAY.backupRestore !== 'function') {
    setBackupStatus('Backups work in the desktop app only.', true);
    return;
  }
  try {
    const reply = await OVERLAY.backupRestore(item.name);
    if (!reply || !reply.ok || typeof reply.text !== 'string') {
      setBackupStatus(reply && reply.error === 'checksum' ? 'This backup changed since it was saved. It was not copied.' : 'Could not read that backup.', true);
      return;
    }
    const ok = await copyNoteText(reply.text);
    setBackupStatus(ok ? 'Backup JSON copied.' : 'Could not copy the backup.', !ok);
  } catch (err) {
    reportError('backup-copy', err);
    setBackupStatus('Could not read that backup.', true);
  }
}

async function oiBackupsDeleteSelected() {
  const names = backupItems.filter((item) => oiSelectedBackups.has(item.name)).map((item) => item.name);
  if (!names.length) return;
  if (!OVERLAY || typeof OVERLAY.backupDelete !== 'function') {
    setBackupStatus('Backups work in the desktop app only.', true);
    return;
  }
  const what = names.length === 1 ? 'this backup' : `these ${names.length} backups`;
  if (typeof window.confirm === 'function' && !window.confirm(`Delete ${what}? This cannot be undone.`)) return;
  let done = 0;
  for (const name of names) {
    try {
      const reply = await OVERLAY.backupDelete(name);
      if (reply && reply.ok) done += 1;
    } catch (err) {
      reportError('backup-delete', err);
    }
  }
  oiSelectedBackups.clear();
  await refreshBackups();
  setBackupStatus(done === names.length ? `Deleted ${done} backup${done === 1 ? '' : 's'}.` : `Deleted ${done} of ${names.length} backups.`, done !== names.length);
}

async function oiBackupsCleanOldAuto() {
  const IB = oiBackupIdea();
  const names = IB && typeof IB.oldAutoNames === 'function'
    ? IB.oldAutoNames(backupItems, Date.now(), 7)
    : backupItems.filter((item) => item.reason === 'auto' && !item.pinned && Date.now() - Date.parse(item.savedAt) > 7 * 86400000).map((item) => item.name);
  if (!names.length) {
    setBackupStatus('No unpinned auto backups are older than 7 days.');
    return;
  }
  if (!OVERLAY || typeof OVERLAY.backupDelete !== 'function') {
    setBackupStatus('Backups work in the desktop app only.', true);
    return;
  }
  if (typeof window.confirm === 'function' && !window.confirm(`Delete ${names.length} auto backup${names.length === 1 ? '' : 's'} older than 7 days? Pinned backups stay.`)) return;
  let done = 0;
  for (const name of names) {
    try {
      const reply = await OVERLAY.backupDelete(name);
      if (reply && reply.ok) done += 1;
    } catch (err) {
      reportError('backup-delete', err);
    }
  }
  await refreshBackups();
  setBackupStatus(`Deleted ${done} old auto backup${done === 1 ? '' : 's'}.`);
}

function oiBackupsRestoreNewest() {
  if (!backupItems.length) {
    setBackupStatus('No backups to restore.');
    return;
  }
  restoreBackup(backupItems[0].name);
}

async function oiBackupsExportTextOnly() {
  if (!OVERLAY || typeof OVERLAY.exportData !== 'function') {
    setBackupStatus('Backups work in the desktop app only.', true);
    return;
  }
  const IB = oiBackupIdea();
  const day = new Date().toISOString().slice(0, 10);
  const packedState = window.OverlayIdeasPack && typeof window.OverlayIdeasPack.withIdeas === 'function' ? window.OverlayIdeasPack.withIdeas(state) : state;
  const text = IB && typeof IB.textOnlyEnvelope === 'function'
    ? IB.textOnlyEnvelope(state, new Date().toISOString())
    : JSON.stringify({ format: 'overlay-backup', version: 1, savedAt: new Date().toISOString(), state: packedState }, null, 2);
  let reply = null;
  try {
    reply = await OVERLAY.exportData({ text, name: `overlay-backup-text-${day}.json` });
  } catch (err) {
    reply = null;
  }
  if (reply && reply.ok) setBackupStatus(`Saved a text-only backup to ${reply.name}.`);
  else if (reply && reply.canceled) setBackupStatus('Backup export canceled.');
  else setBackupStatus('Could not save the text-only backup.', true);
}

function oiBackupsSanitizeDroppedState(next) {
  try {
    if (next && next.settings && typeof next.settings === 'object' && window.OverlayOverhaul && typeof OverlayOverhaul.sanitizeSettingsImport === 'function') {
      next.settings = OverlayOverhaul.sanitizeSettingsImport(next.settings);
    }
  } catch (err) {
    /* settings are cleaned again on load */
  }
  return next;
}

async function oiBackupsHandleDropFile(file) {
  if (!file) return;
  if (Number(file.size) > 8 * 1024 * 1024) {
    setBackupStatus('That file is too big for a backup (over 8 MB).', true);
    return;
  }
  let text = '';
  try {
    text = await file.text();
  } catch (err) {
    setBackupStatus('Could not read that file.', true);
    return;
  }
  const next = readBackupState(text);
  if (!next) {
    setBackupStatus('That file is not an Overlay backup.', true);
    return;
  }
  oiBackupsSanitizeDroppedState(next);
  const IB = oiBackupIdea();
  const key = IB && typeof IB.dropKey === 'function'
    ? IB.dropKey(file.name)
    : `dropped:${String(file.name || 'backup.json').replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 60)}`;
  oiDroppedBackups.set(key, text);
  setBackupStatus(`Read ${file.name || 'the dropped file'}. Choose the sections to restore.`);
  if (typeof document !== 'undefined' && document.body) openRestoreDialog(key, next);
}

/* ---------- error log view: search, source filter, grouping, redaction ---------- */

function oiBackupsLogDisplay() {
  const IB = oiBackupIdea();
  const prefs = oiBackupPrefs();
  const raw = oiErrorLogRaw || '';
  if (!(IB && typeof IB.parseLogEntries === 'function')) {
    const query = ($('oiBackupsLogSearch') ? $('oiBackupsLogSearch').value : '').trim().toLowerCase();
    const lines = raw.split(/\r?\n/).filter((line) => line.trim() && (!query || line.toLowerCase().includes(query)));
    return { view: lines.join('\n'), copy: lines.join('\n'), entries: [], all: [] };
  }
  const entries = IB.parseLogEntries(raw);
  const filtered = IB.filterLogEntries(entries, {
    query: $('oiBackupsLogSearch') ? $('oiBackupsLogSearch').value : '',
    source: $('oiBackupsLogSource') ? $('oiBackupsLogSource').value : 'all',
  });
  let view = IB.logViewText(filtered, prefs.logGroup !== false);
  let copy = IB.logLines(filtered);
  if (prefs.logRedact !== false) {
    view = IB.redactLogText(view);
    copy = IB.redactLogText(copy);
  }
  return { view, copy, entries: filtered, all: entries };
}

function renderErrorLog() {
  const view = $('logView');
  if (!view) return;
  const IB = oiBackupIdea();
  const raw = oiErrorLogRaw || '';
  if (!raw.trim()) {
    const sourceSel = $('oiBackupsLogSource');
    if (sourceSel) sourceSel.innerHTML = '<option value="all">All sources</option>';
    const count = $('oiBackupsLogCount');
    if (count) count.textContent = '';
    view.textContent = 'No errors logged.';
    return;
  }
  const entries = IB && typeof IB.parseLogEntries === 'function' ? IB.parseLogEntries(raw) : [];
  const sourceSel = $('oiBackupsLogSource');
  if (sourceSel && IB && typeof IB.logSources === 'function') {
    const current = sourceSel.value || 'all';
    const sources = IB.logSources(entries);
    sourceSel.innerHTML = '';
    const allOpt = document.createElement('option');
    allOpt.value = 'all';
    allOpt.textContent = 'All sources';
    sourceSel.append(allOpt);
    sources.forEach((source) => {
      const opt = document.createElement('option');
      opt.value = source;
      opt.textContent = source;
      sourceSel.append(opt);
    });
    sourceSel.value = sources.includes(current) ? current : 'all';
  }
  const display = oiBackupsLogDisplay();
  view.textContent = display.view || 'No matching log lines.';
  const count = $('oiBackupsLogCount');
  if (count) {
    const total = display.all.length || raw.trim().split(/\r?\n/).length;
    const shown = display.entries.length || (display.view ? display.view.split(/\r?\n/).length : 0);
    count.textContent = `${shown} of ${total} line${total === 1 ? '' : 's'} shown.`;
  }
}

async function oiBackupsExportLog() {
  const text = String(oiBackupsLogDisplay().copy || '').trim();
  if (!text) {
    setBackupStatus(oiErrorLogRaw.trim() ? 'No log lines match the filter.' : 'The error log is empty.', Boolean(oiErrorLogRaw.trim()));
    return;
  }
  const day = new Date().toISOString().slice(0, 10);
  const name = `overlay-errors-${day}.txt`;
  try {
    if (OVERLAY && typeof OVERLAY.exportFile === 'function') {
      const reply = await OVERLAY.exportFile({ name, text: `${text}\n`, format: 'txt' });
      if (reply && reply.ok) {
        setBackupStatus(`Error log saved to ${reply.name}.`);
        return;
      }
      if (reply && reply.canceled) {
        setBackupStatus('Log export canceled.');
        return;
      }
      setBackupStatus('Could not save the error log.', true);
      return;
    }
  } catch (err) {
    reportError('error-log-export', err);
  }
  try {
    const blob = new Blob([`${text}\n`], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setBackupStatus('Error log saved.');
  } catch (err) {
    setBackupStatus('Could not save the error log.', true);
  }
}

function oiBackupsWireDrop(panel) {
  if (panel.dataset.oiDropWired) return;
  panel.dataset.oiDropWired = '1';
  panel.addEventListener('dragover', (event) => {
    if (event.dataTransfer && Array.from(event.dataTransfer.types || []).includes('Files')) {
      event.preventDefault();
      panel.classList.add('oi-backups-dropping');
    }
  });
  panel.addEventListener('dragleave', (event) => {
    if (event.target === panel) panel.classList.remove('oi-backups-dropping');
  });
  panel.addEventListener('drop', (event) => {
    panel.classList.remove('oi-backups-dropping');
    if (!event.dataTransfer || !event.dataTransfer.files || !event.dataTransfer.files.length) return;
    event.preventDefault();
    oiBackupsHandleDropFile(event.dataTransfer.files[0]);
  });
}

function oiBackupsWire(panel, list) {
  if (panel.dataset.oiExtrasWired) return;
  panel.dataset.oiExtrasWired = '1';
  OI_BACKUP_KINDS.forEach(([kind]) => {
    const input = $(`oiBackupsKeep-${kind}`);
    if (input) input.addEventListener('change', oiBackupsOnConfigChange);
  });
  ['monthly', 'autoclean'].forEach((key) => {
    const el = $(`oiBackupsOpt-${key}`);
    if (el) el.addEventListener('change', oiBackupsOnConfigChange);
  });
  const textonly = $('oiBackupsOpt-textonly');
  if (textonly) textonly.addEventListener('change', oiBackupsOnTextOnlyChange);
  const restoreNewest = $('oiBackupsRestoreNewest');
  if (restoreNewest) restoreNewest.addEventListener('click', oiBackupsRestoreNewest);
  const delSel = $('oiBackupsDeleteSelected');
  if (delSel) delSel.addEventListener('click', oiBackupsDeleteSelected);
  const cleanAuto = $('oiBackupsCleanAuto');
  if (cleanAuto) cleanAuto.addEventListener('click', oiBackupsCleanOldAuto);
  const exportText = $('oiBackupsExportText');
  if (exportText) exportText.addEventListener('click', oiBackupsExportTextOnly);
  const logSearch = $('oiBackupsLogSearch');
  if (logSearch) logSearch.addEventListener('input', renderErrorLog);
  const logSource = $('oiBackupsLogSource');
  if (logSource) logSource.addEventListener('change', renderErrorLog);
  const logGroup = $('oiBackupsLogGroup');
  if (logGroup) {
    logGroup.addEventListener('change', () => {
      const prefs = oiBackupPrefs();
      prefs.logGroup = logGroup.checked;
      oiBackupSavePrefs();
      renderErrorLog();
    });
  }
  const logRedact = $('oiBackupsLogRedact');
  if (logRedact) {
    logRedact.addEventListener('change', () => {
      const prefs = oiBackupPrefs();
      prefs.logRedact = logRedact.checked;
      oiBackupSavePrefs();
      renderErrorLog();
    });
  }
  const logExport = $('oiBackupsLogExport');
  if (logExport) logExport.addEventListener('click', oiBackupsExportLog);
  oiBackupsWireDrop(panel);
  void list;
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
  ensureRestoreUndoBar(panel, list);
  oiBackupsBuildExtras(panel, list);
  oiBackupsWire(panel, list);
  oiBackupsSyncUi();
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
  updateRestoreUndoUi();
  oiBackupsUpdateUi();
}

function ensureRestoreUndoBar(panel, list) {
  if ($('ovRestoreUndo')) return;
  const bar = document.createElement('div');
  bar.id = 'ovRestoreUndo';
  bar.className = 'ov-restore-undo';
  bar.hidden = true;
  const text = document.createElement('span');
  text.id = 'ovRestoreUndoText';
  text.className = 'ov-restore-undo-text';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'btn slim';
  btn.id = 'ovRestoreUndoBtn';
  btn.textContent = 'Undo restore';
  btn.addEventListener('click', undoLastRestore);
  bar.append(text, btn);
  const filter = $('ovBackupFilter');
  const anchor = filter && filter.parentNode ? filter : list && list.parentNode ? list : null;
  if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(bar, anchor);
  else panel.append(bar);
}

function updateRestoreUndoUi() {
  const bar = $('ovRestoreUndo');
  if (!bar) return;
  const marker = readRestoreUndo();
  if (!marker || !backupLoaded) {
    bar.hidden = true;
    return;
  }
  const target = restoreUndoTarget(marker, backupItems);
  if (!target) {
    clearRestoreUndo();
    bar.hidden = true;
    return;
  }
  const text = $('ovRestoreUndoText');
  if (text) text.textContent = `Undo restore loads the safety backup made before your last restore (${backupTimeText(target.savedAt)}).`;
  bar.hidden = false;
}

async function undoLastRestore() {
  const marker = readRestoreUndo();
  const target = restoreUndoTarget(marker, backupItems);
  if (!target) {
    clearRestoreUndo();
    updateRestoreUndoUi();
    setBackupStatus('The safety backup from the last restore is gone.', true);
    return;
  }
  const summary = `Undo the last restore?\n\nOverlay loads the safety backup from ${backupTimeText(target.savedAt)} and reloads. Your current data is saved as a backup first.`;
  if (typeof window.confirm === 'function' && !window.confirm(summary)) return;
  await runRestore(target.name, restoreSectionIds(), { undo: true });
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
  const liveNames = new Set(backupItems.map((item) => item.name));
  [...oiSelectedBackups].forEach((name) => {
    if (!liveNames.has(name)) oiSelectedBackups.delete(name);
  });
  if (!backupItems.length) {
    backupFilter = 'all';
    oiSelectedBackups.clear();
  }
  const visible = filteredBackups();
  empty.hidden = visible.length > 0;
  if (!backupLoaded) empty.textContent = '';
  else if (!backupItems.length) empty.textContent = 'No backups yet. Use "Back up now" to make one.';
  else empty.textContent = 'No backups of this kind.';
  syncBackupFilterUi();
  oiBackupsUpdateUi();
  if (!backupLoaded) {
    updateRestoreUndoUi();
    return;
  }
  visible.forEach((item) => {
    const li = document.createElement('li');
    li.className = 'item backup-item';
    li.dataset.backupName = item.name;
    const grow = document.createElement('div');
    grow.className = 'grow';
    const pickLabel = document.createElement('label');
    pickLabel.className = 'oi-backups-pickwrap';
    const pick = document.createElement('input');
    pick.type = 'checkbox';
    pick.className = 'oi-backups-pick';
    pick.dataset.act = 'pick';
    pick.checked = oiSelectedBackups.has(item.name);
    pick.setAttribute('aria-label', `Select ${backupReasonLabel(item.reason)} backup from ${backupTimeText(item.savedAt)}`);
    pick.addEventListener('change', () => {
      if (pick.checked) oiSelectedBackups.add(item.name);
      else oiSelectedBackups.delete(item.name);
      oiBackupsUpdateUi();
    });
    const textWrap = document.createElement('div');
    textWrap.className = 'oi-backups-itembody';
    const title = document.createElement('div');
    title.className = 'item-title';
    title.textContent = `${backupReasonLabel(item.reason)} backup`;
    if (item.pinned) {
      const badge = document.createElement('span');
      badge.className = 'oi-badge ok oi-backups-badge';
      badge.textContent = 'Pinned';
      title.append(' ', badge);
    }
    if (item.zero) {
      const badge = document.createElement('span');
      badge.className = 'oi-badge danger oi-backups-badge';
      badge.textContent = 'Empty file';
      badge.title = 'This backup file is 0 bytes.';
      title.append(' ', badge);
    }
    if (item.checksumOk === false) {
      const badge = document.createElement('span');
      badge.className = 'oi-badge danger oi-backups-badge';
      badge.textContent = 'Checksum changed';
      badge.title = 'This file changed after its checksum was saved. Restore is blocked.';
      title.append(' ', badge);
    } else if (item.checksum || item.checksumShort) {
      const badge = document.createElement('span');
      badge.className = 'oi-badge ok oi-backups-badge';
      badge.textContent = '✓ checksum';
      badge.title = `SHA-256 ${item.checksum || item.checksumShort}`;
      title.append(' ', badge);
    }
    const meta = document.createElement('div');
    meta.className = 'item-meta';
    meta.textContent = `${backupTimeText(item.savedAt)} · ${backupSizeText(item.size)}`;
    const sum = item.checksumShort || (item.checksum ? String(item.checksum).slice(0, 12) : '');
    if (sum) {
      const cs = document.createElement('span');
      cs.className = 'oi-backups-sum';
      cs.textContent = ` · #${sum}`;
      cs.title = `SHA-256 ${item.checksum || sum}`;
      meta.append(cs);
    }
    textWrap.append(title, meta);
    pickLabel.append(pick, textWrap);
    grow.append(pickLabel);
    const actions = document.createElement('div');
    actions.className = 'row-actions';
    const restore = document.createElement('button');
    restore.className = 'btn slim';
    restore.type = 'button';
    restore.dataset.act = 'restore';
    restore.textContent = 'Restore';
    if (item.checksumOk === false) {
      restore.disabled = true;
      restore.title = 'Checksum changed; restore is blocked.';
    }
    restore.addEventListener('click', () => restoreBackup(item.name));
    const copy = document.createElement('button');
    copy.className = 'btn slim';
    copy.type = 'button';
    copy.dataset.act = 'copy';
    copy.textContent = 'Copy JSON';
    copy.title = 'Copy the backup file text';
    copy.addEventListener('click', () => oiBackupsCopyJson(item));
    const pin = document.createElement('button');
    pin.className = `btn slim${item.pinned ? ' on' : ''}`;
    pin.type = 'button';
    pin.dataset.act = 'pin';
    pin.textContent = item.pinned ? 'Unpin' : 'Pin';
    pin.title = item.pinned ? 'Unpin this backup' : 'Pin this backup so pruning keeps it';
    pin.setAttribute('aria-pressed', String(Boolean(item.pinned)));
    pin.addEventListener('click', () => oiBackupsTogglePin(item));
    const del = document.createElement('button');
    del.className = 'icon-btn tiny';
    del.type = 'button';
    del.dataset.act = 'delete';
    del.title = 'Delete backup';
    del.setAttribute('aria-label', 'Delete backup');
    del.textContent = '×';
    del.addEventListener('click', () => deleteBackup(item.name));
    actions.append(restore, copy, pin, del);
    li.append(grow, actions);
    list.append(li);
  });
  updateRestoreUndoUi();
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
    /* Pins live in the backup folder meta; mirror them for the UI. */
    if (backupItems.some((item) => typeof item.pinned === 'boolean')) {
      const prefs = oiBackupPrefs();
      prefs.pins = oiBackupIdea() && typeof oiBackupIdea().pinMapFromItems === 'function'
        ? oiBackupIdea().pinMapFromItems(backupItems)
        : backupItems.reduce((map, item) => {
            if (item.pinned) map[item.name] = true;
            return map;
          }, {});
      oiBackupPrefsCache = prefs;
      oiBackupSavePrefs();
    }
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
    oiBackupsSyncUi();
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
    oiErrorLogRaw = reply && typeof reply.text === 'string' ? reply.text : '';
    renderErrorLog();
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

/* Restore a backup, either everything or only the chosen sections. */
async function runRestore(name, sections, options) {
  const opts = options && typeof options === 'object' ? options : {};
  const chosen = normalizeRestoreSections(sections);
  if (!chosen.length) {
    setBackupStatus('Pick at least one section to restore.', true);
    return { ok: false, error: 'sections' };
  }
  const dropped = oiDroppedBackups.has(name);
  let reply = null;
  if (dropped) {
    reply = { ok: true, name, text: oiDroppedBackups.get(name) };
  } else {
    if (!OVERLAY || typeof OVERLAY.backupRestore !== 'function') {
      setBackupStatus('Backups work in the desktop app only.', true);
      return { ok: false, error: 'offline' };
    }
    try {
      reply = await OVERLAY.backupRestore(name);
    } catch (err) {
      reportError('backup-restore', err);
    }
  }
  if (!reply || !reply.ok || typeof reply.text !== 'string') {
    if (reply && reply.error === 'checksum') setBackupStatus('This backup changed since it was saved. Its checksum does not match. Restore blocked.', true);
    else setBackupStatus('Could not read that backup.', true);
    return { ok: false, error: reply && reply.error === 'checksum' ? 'checksum' : 'read' };
  }
  const backup = readBackupState(reply.text);
  if (!backup) {
    setBackupStatus('That file is not an Overlay backup.', true);
    return { ok: false, error: 'state' };
  }
  if (dropped) oiBackupsSanitizeDroppedState(backup);
  const allIds = restoreSectionIds();
  let next = backup;
  if (chosen.length < allIds.length) {
    let current = null;
    if (typeof state !== 'undefined' && state) current = state;
    if (!current && typeof localStorage !== 'undefined') {
      try {
        current = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      } catch (err) {
        current = null;
      }
    }
    next = mergeRestoreSections(current, backup, chosen);
  }
  if (!next) {
    setBackupStatus('Pick at least one section to restore.', true);
    return { ok: false, error: 'sections' };
  }
  setBackupStatus('Restoring backup…');
  if (typeof document !== 'undefined' && document.body) document.body.classList.add('ov-busy');
  const saved = await backupNow('before-restore');
  if (saved && saved.ok === false && saved.error !== 'offline') {
    if (typeof document !== 'undefined' && document.body) document.body.classList.remove('ov-busy');
    setBackupStatus('Could not save a safety backup. Restore canceled.', true);
    return { ok: false, error: 'safety' };
  }
  const notesChosen = chosen.includes('notes');
  if (reply.media && notesChosen && typeof OVERLAY.backupRestoreMedia === 'function') {
    let mediaReply = null;
    try {
      mediaReply = await OVERLAY.backupRestoreMedia(name);
    } catch (err) {
      reportError('backup-restore', err);
    }
    if (!mediaReply || mediaReply.ok === false) {
      if (typeof document !== 'undefined' && document.body) document.body.classList.remove('ov-busy');
      setBackupStatus('Could not restore the backup images.', true);
      return { ok: false, error: 'media' };
    }
  }
  try {
    if (saved && saved.ok && saved.name) {
      writeRestoreUndo({ name: saved.name, at: new Date().toISOString(), from: name, sections: opts.undo ? allIds : chosen });
    }
    if (typeof cancelPendingSave === 'function') cancelPendingSave();
    /* Bring the add-on side tables from the backup over; keep the current ones when it has none. */
    if (window.OverlayIdeasPack && typeof window.OverlayIdeasPack.applyFrom === 'function') {
      window.OverlayIdeasPack.applyFrom(backup, 'replace');
      const ideas = window.OverlayIdeasPack.collect();
      if (Object.keys(ideas).length) next.__ideas = ideas;
      else delete next.__ideas;
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    if (typeof location !== 'undefined' && location.reload) location.reload();
    return { ok: true, name: saved && saved.name ? saved.name : '' };
  } catch (err) {
    if (typeof document !== 'undefined' && document.body) document.body.classList.remove('ov-busy');
    reportError('backup-restore', err);
    setBackupStatus('Could not load the backup.', true);
    return { ok: false, error: 'write' };
  }
}

let restoreDialog = null;

function closeRestoreDialog() {
  if (!restoreDialog) return;
  const last = restoreDialog.lastFocus;
  if (restoreDialog.el && restoreDialog.el.parentNode) restoreDialog.el.parentNode.removeChild(restoreDialog.el);
  restoreDialog = null;
  if (last && typeof last.focus === 'function') {
    try {
      last.focus();
    } catch (err) {
      /* focus is optional */
    }
  }
}

function openRestoreDialog(name, backup) {
  closeRestoreDialog();
  const lastFocus = typeof document !== 'undefined' ? document.activeElement : null;
  const wrap = document.createElement('div');
  wrap.className = 'ov-restore-backdrop';
  wrap.id = 'ovRestoreDialog';
  const box = document.createElement('div');
  box.className = 'ov-restore-box';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-labelledby', 'ovRestoreTitle');
  const title = document.createElement('div');
  title.className = 'group-title';
  title.id = 'ovRestoreTitle';
  title.textContent = 'Restore from backup';
  const summary = document.createElement('p');
  summary.className = 'setting-hint';
  summary.textContent = backupSummaryText(backup, name);
  const hint = document.createElement('p');
  hint.className = 'setting-hint';
  hint.textContent = 'Only the checked sections change. Your current data is saved as a backup first.';
  const list = document.createElement('div');
  list.className = 'ov-restore-sections';
  list.setAttribute('role', 'group');
  list.setAttribute('aria-label', 'Sections to restore');
  RESTORE_SECTIONS.forEach((section) => {
    const label = document.createElement('label');
    label.className = 'ov-restore-check';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.value = section.id;
    input.checked = true;
    input.dataset.restoreSection = section.id;
    const span = document.createElement('span');
    span.textContent = section.label;
    label.append(input, span);
    list.append(label);
  });
  const actions = document.createElement('div');
  actions.className = 'actions tight ov-restore-actions';
  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.className = 'btn';
  cancel.id = 'ovRestoreCancel';
  cancel.textContent = 'Cancel';
  const go = document.createElement('button');
  go.type = 'button';
  go.className = 'btn primary';
  go.id = 'ovRestoreGo';
  go.textContent = 'Restore backup';
  actions.append(cancel, go);
  box.append(title, summary, hint, list, actions);
  wrap.append(box);
  const picked = () => [...list.querySelectorAll('input[data-restore-section]')].filter((input) => input.checked).map((input) => input.value);
  const updateGo = () => {
    const count = picked().length;
    go.disabled = count === 0;
    go.textContent = count === RESTORE_SECTIONS.length ? 'Restore backup' : `Restore ${count} section${count === 1 ? '' : 's'}`;
  };
  list.addEventListener('change', updateGo);
  cancel.addEventListener('click', closeRestoreDialog);
  wrap.addEventListener('click', (event) => {
    if (event.target === wrap) closeRestoreDialog();
  });
  box.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeRestoreDialog();
      return;
    }
    if (event.key !== 'Tab') return;
    const focusables = [...box.querySelectorAll('button, input[type="checkbox"]')].filter((el) => !el.disabled);
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
  go.addEventListener('click', async () => {
    const sections = picked();
    if (!sections.length) return;
    closeRestoreDialog();
    await runRestore(name, sections);
  });
  document.body.append(wrap);
  updateGo();
  restoreDialog = { el: wrap, lastFocus };
  cancel.focus();
  return wrap;
}

async function restoreBackup(name) {
  const dropped = oiDroppedBackups.has(name);
  let reply = null;
  if (dropped) {
    reply = { ok: true, name, text: oiDroppedBackups.get(name) };
  } else {
    if (!OVERLAY || typeof OVERLAY.backupRestore !== 'function') {
      setBackupStatus('Backups work in the desktop app only.', true);
      return;
    }
    try {
      reply = await OVERLAY.backupRestore(name);
    } catch (err) {
      reportError('backup-restore', err);
    }
  }
  if (!reply || !reply.ok || typeof reply.text !== 'string') {
    if (reply && reply.error === 'checksum') setBackupStatus('This backup changed since it was saved. Its checksum does not match. Restore blocked.', true);
    else setBackupStatus('Could not read that backup.', true);
    return;
  }
  let next = readBackupState(reply.text);
  if (!next) {
    setBackupStatus('That file is not an Overlay backup.', true);
    return;
  }
  if (dropped) next = oiBackupsSanitizeDroppedState(next);
  if (typeof document === 'undefined' || !document.body) return;
  openRestoreDialog(name, next);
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
  oiSelectedBackups.delete(name);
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
    setBackupFailure(null);
    setBackupStatus(reply.name ? `Saved ${reply.name}.` : 'Saved a backup.');
  } else if (reply && reply.error === 'offline') {
    setBackupStatus('Backups work in the desktop app only.', true);
  } else {
    setBackupFailure(reply && reply.error ? reply.error : 'write');
    setBackupStatus('Could not save the backup.', true);
  }
}

async function applyBackupKeep(value) {
  const keep = Shared.normalizeBackupCount(value);
  const removed = backupLoaded ? oiBackupsPlanRemovals(oiBackupPrefs(), keep) : [];
  if (removed.length && !oiBackupsConfirmPrune(removed, keep)) {
    if ($('backupKeep')) $('backupKeep').value = String(settings.backups.keep);
    oiBackupsShowPrune([], keep);
    setBackupStatus(`Keeping the newest ${settings.backups.keep} backups. Nothing was changed.`);
    return;
  }
  settings.backups.keep = keep;
  if ($('backupKeep')) $('backupKeep').value = String(keep);
  save();
  await oiBackupsPushConfig();
  setBackupStatus(`Keeping the newest ${keep} ${keep === 1 ? 'backup' : 'backups'}.${removed.length ? ` Removed ${removed.length} older backup${removed.length === 1 ? '' : 's'}.` : ''}`);
  oiBackupsNoteRemoved(removed);
  await refreshBackups();
}

function onBackupsTab() {
  injectBackupExtras();
  oiBackupsSyncUi();
  if ($('backupKeep')) $('backupKeep').value = String(settings.backups.keep);
  updateStorageMeter();
  refreshBackups();
  refreshErrorLog();
  if (!OVERLAY) setBackupStatus('Backups work in the desktop app only.', true);
}

function initBackups() {
  injectBackupExtras();
  oiBackupsSyncUi();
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
      const raw = String(oiErrorLogRaw || '').trim();
      if (!raw) {
        setBackupStatus('Refresh the log first, then copy it.');
        return;
      }
      const text = String(oiBackupsLogDisplay().copy || '').trim();
      if (!text) {
        setBackupStatus('No log lines match the filter.', true);
        return;
      }
      const ok = await copyNoteText(text);
      setBackupStatus(ok ? 'Error log copied.' : 'Could not copy the error log.', !ok);
      void view;
    });
  }
  if ($('logClear')) {
    $('logClear').addEventListener('click', async () => {
      if (!OVERLAY || typeof OVERLAY.errorLogClear !== 'function') return;
      if (typeof window.confirm === 'function' && !window.confirm('Clear the error log? A copy is kept as overlay-errors.log.bak.')) return;
      let reply = null;
      try {
        reply = await OVERLAY.errorLogClear();
      } catch (err) {
        reportError('error-log-clear', err);
      }
      oiErrorLogRaw = '';
      refreshErrorLog();
      setBackupStatus(reply && reply.copyKept ? 'Error log cleared. A copy is kept as overlay-errors.log.bak.' : 'Error log cleared.');
    });
  }
}

if (typeof window !== 'undefined') {
  window.OverlayBackupTools = {
    RESTORE_SECTIONS,
    restoreSectionIds,
    normalizeRestoreSections,
    mergeRestoreSections,
    backupSummaryText,
    readRestoreUndo,
    writeRestoreUndo,
    clearRestoreUndo,
    restoreUndoTarget,
    runRestore,
    setFailure: setBackupFailure,
    refresh: () => {
      refreshBackups();
    },
    refreshHub: () => {
      updateBackupDot();
    },
    syncUi: oiBackupsSyncUi,
    setStatus: (text, bad) => {
      setBackupStatus(text, bad);
    },
    backupPrefs: oiBackupPrefs,
  };
}
