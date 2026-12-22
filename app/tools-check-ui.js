'use strict';

/* Checklist UI and the saved lists view. */

(function () {
  const C = window.ToolsCore;
  const {
    esc, fmtNum, copyText, ZONE_COLORS, ZONE_LABELS, ZONE_HEX, isHexColor, zoneCss, zoneClass, rawDoneOn,
    activeList, findNode, rawMaterials, checkAction, CHECK_TEMPLATES, checkProgress, filterCheckLists,
    checklistMarkdown, dueLabel, quickDueDate, isOverdueItem, overdueCount, listTags, filterCheckListsByTag,
    sortChecklistItems, filterListItems, dueTodayItems, reminderDueForItem, checklistCsv, markdownChecklistItems,
    rawCosts, filterTreeNodes, sumTickedNumbers, savedListsOrder, compareLists,
  } = C;
  const draft = {
    check: {
      open: {}, addChild: null, error: '', itemDraft: '', lastSavedId: null, status: '',
      editItem: null, itemFilter: '', bulk: false, selected: [], doneUndo: null, nodeSearch: '', tagFilter: '',
    },
  };
  let listFilter = '';

  /* ---------- Checklist UI ---------- */

  /* At this many lists, tabs become a dropdown so the bar stays tidy. */
  const LIST_PICKER_AT = 6;

  function listCount(list) {
    return list.kind === 'tree' ? (list.nodes || []).length : (list.items || []).length;
  }

    function listIconHtml(kind) {
    const tree = kind === 'tree';
    const drawn = !(window.OverlayOverhaulUI && typeof window.OverlayOverhaulUI.iconsDrawn === 'function') || window.OverlayOverhaulUI.iconsDrawn();
    if (drawn && window.OverlayOverhaul && typeof window.OverlayOverhaul.iconHtml === 'function') {
      return `<span class="chk-tab-ico" aria-hidden="true">${window.OverlayOverhaul.iconHtml(tree ? 'tree' : 'checklist', true, '')}</span>`;
    }
    return tree ? '⛓ ' : '☑ ';
  }

  function listTabHtml(list, current) {
    const title = list.title || 'Untitled';
    return `<button type="button" class="chk-tab${list.id === current ? ' on' : ''}" data-act="select" data-id="${esc(list.id)}" title="${esc(title)} (${listCount(list)})">${listIconHtml(list.kind)}${esc(title)} <span class="chk-tab-count">${listCount(list)}</span></button>`;
  }

  function listPickerHtml(check) {
    const lists = (check.lists || []).filter((list) => list && !list.archived);
    if (!lists.length) return '';
    let shown = filterCheckLists(check, listFilter);
    if (draft.check.tagFilter) {
      const allowed = new Set(filterCheckListsByTag(check, draft.check.tagFilter).map((item) => item.id));
      shown = shown.filter((item) => allowed.has(item.id));
    }
    if (lists.length >= LIST_PICKER_AT) {
      const current = activeList(check);
      const options = shown
        .map((list) => `<option value="${esc(list.id)}"${current && list.id === current.id ? ' selected' : ''}>${list.kind === 'tree' ? '⛓ ' : '☑ '}${esc(list.title || 'Untitled')} (${listCount(list)})</option>`)
        .join('');
      return `<select class="tool-select chk-list-select" data-role="listSelect" aria-label="Open list" title="Open a list">${options || '<option value="">No list matches</option>'}</select>`;
    }
    return `<div class="chk-tabs">${shown.map((item) => listTabHtml(item, check.active)).join('') || '<span class="tool-note">No list matches that filter.</span>'}</div>`;
  }

  function tagChipsHtml(check) {
    const tags = [];
    ((check && check.lists) || []).forEach((list) => {
      if (!list || list.archived) return;
      listTags(list).forEach((tag) => {
        if (!tags.includes(tag)) tags.push(tag);
      });
    });
    if (!tags.length) return '';
    const current = draft.check.tagFilter || '';
    return `<div class="oi-check-tagbar" role="group" aria-label="Filter lists by tag">
      <button type="button" class="oi-chip${!current ? ' on' : ''}" data-act="tag-filter" data-tag="" aria-pressed="${!current}">All</button>
      ${tags.map((tag) => `<button type="button" class="oi-chip${current === tag ? ' on' : ''}" data-act="tag-filter" data-tag="${esc(tag)}" aria-pressed="${current === tag}">#${esc(tag)}</button>`).join('')}
    </div>`;
  }

  /* The new-list buttons sit outside the tab strip, so they always stay visible. */
  function listBarHtml(check) {
    return `<div class="chk-tabs-row">
      ${listPickerHtml(check)}
      <input class="tool-input chk-list-filter" data-role="listFilter" type="search" maxlength="60" placeholder="Filter lists…" aria-label="Filter checklist lists" value="${esc(listFilter)}" />
      <span class="chk-new">
        <button type="button" class="tool-btn" data-act="new-simple" title="New simple checklist">+ Checklist</button>
        <button type="button" class="tool-btn" data-act="new-tree" title="New crafting tree">+ Tree</button>
      </span>
      ${templatePicker()}
    </div>${tagChipsHtml(check)}`;
  }

  function archivedHtml(check) {
    const archived = (check.lists || []).filter((list) => list && list.archived);
    if (!archived.length) return '';
    return `<details class="chk-saved oi-check-archived">
      <summary>Archived (${archived.length})</summary>
      <ul class="saved-list">${archived.map((list) => `<li class="saved-row">
        <span class="saved-name">${esc(list.title || 'Untitled')}</span>
        <span class="saved-meta">${list.kind === 'tree' ? `${(list.nodes || []).length} targets` : `${(list.items || []).length} items`}</span>
        <button type="button" class="mini-btn" data-act="unarchive-list" data-id="${esc(list.id)}">Restore</button>
        <button type="button" class="chk-mini danger" data-act="purge-list" data-id="${esc(list.id)}" title="Delete this archived list for good" aria-label="Delete archived list for good">×</button>
      </li>`).join('')}</ul>
    </details>`;
  }

  function trashHtml(check) {
    const trash = Array.isArray(check.trash) ? check.trash : [];
    if (!trash.length) return '';
    return `<details class="chk-saved oi-check-trash">
      <summary>Recently deleted (${trash.length})</summary>
      <ul class="saved-list">${trash.map((entry) => `<li class="saved-row">
        <span class="saved-name">${esc((entry.list && entry.list.title) || 'Untitled')}</span>
        <button type="button" class="mini-btn" data-act="restore-list" data-id="${esc(entry.id)}">Restore</button>
        <button type="button" class="chk-mini danger" data-act="purge-trash" data-id="${esc(entry.id)}" title="Delete for good" aria-label="Delete for good">×</button>
      </li>`).join('')}</ul>
    </details>`;
  }

  function canUseReminders() {
    return typeof state !== 'undefined' && state && Array.isArray(state.reminders) && typeof save === 'function' && typeof renderReminders === 'function' && typeof Shared === 'object' && Shared && typeof Shared.normalizeReminder === 'function';
  }

  function canUseCalc() {
    return typeof state !== 'undefined' && state && state.calc && window.Tools && typeof window.Tools.calcAction === 'function' && typeof save === 'function';
  }

  function addReminderForItem(item) {
    if (!canUseReminders()) return { ok: false, error: 'Reminders work in the main window only.' };
    const due = reminderDueForItem(item, Date.now());
    if (!due) return { ok: false, error: 'Add a due date first.' };
    const limit = Number(Shared.MAX_REMINDERS) || 200;
    if (state.reminders.length >= limit) return { ok: false, error: `You can keep ${limit} reminders. Delete one first.` };
    const text = String(item.text || '').trim().toLowerCase();
    if (state.reminders.some((reminder) => !reminder.done && String(reminder.text || '').trim().toLowerCase() === text)) {
      return { ok: false, skipped: true, error: 'That item already has a reminder.' };
    }
    const reminder = Shared.normalizeReminder({
      id: uid(), text: item.text, due, repeat: { type: 'none', weekdays: [], monthDays: [] }, delivery: 'time',
      done: false, notified: false, nextDue: due, lastFired: null, urgency: '', sound: '',
    });
    if (!reminder) return { ok: false, error: 'Could not create a reminder.' };
    state.reminders.push(reminder);
    return { ok: true, reminder };
  }

  function remindDueItems(list) {
    if (!canUseReminders()) return { ok: false, error: 'Reminders work in the main window only.' };
    const items = dueTodayItems(list, Date.now());
    if (!items.length) return { ok: false, error: 'No unfinished items are due today.' };
    let added = 0;
    let skipped = 0;
    items.forEach((item) => {
      const result = addReminderForItem(item);
      if (result.ok) added += 1;
      else if (result.skipped) skipped += 1;
    });
    if (!added) return { ok: false, error: skipped ? 'Reminders already exist for those items.' : 'Could not add reminders.' };
    save();
    renderReminders();
    if (typeof askNotifications === 'function') askNotifications();
    return { ok: true, added, skipped };
  }

  function sendTickedSumToCalc(list) {
    if (!canUseCalc()) return { ok: false, error: 'Calc is not ready here.' };
    const sum = sumTickedNumbers(list.items || []);
    if (!sum.terms.length) return { ok: false, error: 'Tick items with numbers first.' };
    const result = window.Tools.calcAction(state.calc, { action: 'add', expr: sum.terms.join('+').slice(0, 120), label: String(list.title || 'Checklist').slice(0, 40) });
    if (!result.ok) return { ok: false, error: result.error || 'Calc could not read that sum.' };
    save();
    if (typeof renderCalc === 'function') renderCalc();
    if (typeof setTab === 'function') setTab('calc');
    return { ok: true, total: result.value };
  }

  function openLinkedNote(noteId) {
    if (typeof setTab !== 'function' || typeof renderNotes !== 'function' || typeof getNote !== 'function' || typeof notesUi === 'undefined') return false;
    if (!getNote(noteId)) return false;
    setTab('notes');
    notesUi.activeNoteId = noteId;
    notesUi.activeFolderPageId = null;
    notesUi.webView = false;
    notesUi.lineEdit = null;
    notesUi.pendingHtml = null;
    notesUi.listFolder = 'all';
    renderNotes();
    return true;
  }

  function updateCheckTabBadge(check) {
    if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return;
    const tab = document.getElementById('tab-check');
    if (!tab) return;
    let badge = document.getElementById('oi-check-tabBadge');
    if (!badge) {
      badge = document.createElement('span');
      badge.id = 'oi-check-tabBadge';
      badge.className = 'oi-check-tab-badge';
      tab.appendChild(badge);
    }
    let count = 0;
    ((check && check.lists) || []).forEach((list) => {
      if (list && !list.archived) count += overdueCount(list);
    });
    badge.hidden = count === 0;
    badge.textContent = count ? `${count} overdue` : '';
    badge.title = count ? `${count} overdue item${count === 1 ? '' : 's'}` : '';
  }

  function nodeHtml(node, list, depth, open, addChildId) {
    const kids = node.kids || [];
    return `
      <div class="chk-node" style="--depth:${depth}">
        <div class="chk-line">
          <button type="button" class="chk-arrow${kids.length ? '' : ' off'}" data-act="toggle-node" data-id="${esc(node.id)}" ${kids.length ? '' : 'disabled'} aria-label="Show ingredients">${kids.length ? (open[node.id] !== false ? '▾' : '▸') : '·'}</button>
          <button type="button" class="chk-box${node.done ? ' on' : ''}" data-act="done-node" data-id="${esc(node.id)}" aria-pressed="${node.done}" aria-label="Mark ${esc(node.name)} done">${node.done ? '✓' : ''}</button>
          <span class="chk-name${node.done ? ' done' : ''}" data-act="toggle-node" data-id="${esc(node.id)}">${esc(node.name)}</span>
          <span class="chk-qty">× ${esc(fmtNum(node.qty))}</span>
          <button type="button" class="chk-mini" data-act="add-child" data-id="${esc(node.id)}" title="Add an ingredient">+</button>
          <button type="button" class="chk-mini" data-act="duplicate-node" data-id="${esc(node.id)}" title="Duplicate this branch with its ingredients" aria-label="Duplicate ${esc(node.name)}">⧉</button>
          <button type="button" class="chk-mini danger" data-act="del-node" data-id="${esc(node.id)}" title="Remove this branch">×</button>
        </div>
        ${kids.length && open[node.id] !== false
          ? `<div class="chk-kids">${kids.map((kid) => nodeHtml(kid, list, depth + 1, open, addChildId)).join('')}</div>`
          : ''}
        ${addChildId === node.id
          ? `<form class="chk-inline" data-add-child="${esc(node.id)}">
              <input class="tool-input" name="name" type="text" maxlength="60" placeholder="Ingredient name" aria-label="Ingredient name" />
              <input class="tool-input qty" name="qty" type="number" min="0" step="1" value="1" aria-label="Ingredient amount" />
              <button type="submit" class="tool-btn">Add</button>
            </form>`
          : ''}
      </div>`;
  }

  function rawHtml(list) {
    const raw = rawMaterials(list.nodes);
    if (!raw.length) return '';
    const totalsText = raw.map((item) => `${item.name} ×${fmtNum(item.total, 2)}`).join(' · ');
    const costs = rawCosts(list);
    const costByName = new Map(costs.rows.map((row) => [row.name, row]));
    return `
      <div class="chk-raw">
        <div class="tool-head"><span>Raw materials</span><span class="chk-raw-totals" title="${esc(totalsText)}">${esc(totalsText)}</span></div>
        <ul>${raw
          .map((item) => {
            const done = rawDoneOn(list, item.name);
            const cost = costByName.get(item.name) || { price: 0, cost: 0 };
            return `<li class="oi-check-raw-row">
              <button type="button" class="chk-box${done ? ' on' : ''}" data-act="toggle-raw" data-name="${esc(item.name)}" aria-pressed="${done}" aria-label="Mark ${esc(item.name)} done">${done ? '✓' : ''}</button>
              <span class="${done ? 'done' : ''}">${esc(item.name)}</span>
              <b>${esc(fmtNum(item.total, 2))}</b>
              <label class="oi-check-price"><span class="oi-check-price-label">Price</span><input class="oi-input oi-check-price-input" data-act="raw-price" data-name="${esc(item.name)}" type="number" min="0" step="0.01" inputmode="decimal" placeholder="0.00" value="${cost.price > 0 ? esc(cost.price) : ''}" aria-label="Price for each ${esc(item.name)}" title="Price for each ${esc(item.name)}" />${cost.price > 0 ? `<span class="oi-check-cost">${esc(cost.cost.toFixed(2))}</span>` : ''}</label>
            </li>`;
          })
          .join('')}</ul>
        <div class="oi-check-raw-foot">
          <span class="oi-check-raw-total">Total cost: <b>${esc(costs.totalCost.toFixed(2))}</b></span>
          <button type="button" class="oi-btn" data-act="raw-to-list" data-id="${esc(list.id)}" title="Copy the raw materials into a new simple checklist">Send raw materials to checklist</button>
        </div>
      </div>`;
  }

  /* ---------- 2.23 Good ideas: item extras, filters, comparisons ---------- */

  function noteOptionsHtml(selected) {
    const notes = typeof state !== 'undefined' && state && Array.isArray(state.notes) ? state.notes : [];
    if (!notes.length) return `<option value="">${selected ? 'Linked note (open Notes to view)' : 'No notes yet'}</option>`;
    const options = notes
      .slice(0, 200)
      .map((note) => `<option value="${esc(note.id)}"${note.id === selected ? ' selected' : ''}>${esc(String(note.title || 'Untitled').slice(0, 50))}</option>`)
      .join('');
    return `<option value="">No linked note</option>${options}`;
  }

  function subsHtml(item) {
    const subs = Array.isArray(item.subs) ? item.subs : [];
    if (!subs.length) return '';
    return `<ul class="oi-check-subs">${subs
      .map((sub) => `<li class="oi-check-sub${sub.done ? ' done' : ''}">
        <button type="button" class="chk-box oi-check-sub-box${sub.done ? ' on' : ''}" data-act="toggle-sub" data-id="${esc(item.id)}" data-sub="${esc(sub.id)}" aria-pressed="${sub.done}" aria-label="Mark ${esc(sub.text)} done">${sub.done ? '✓' : ''}</button>
        <span class="oi-check-sub-text">${esc(sub.text)}</span>
        <button type="button" class="chk-mini danger oi-check-sub-del" data-act="del-sub" data-id="${esc(item.id)}" data-sub="${esc(sub.id)}" title="Remove sub-item" aria-label="Remove sub-item ${esc(sub.text)}">×</button>
      </li>`)
      .join('')}</ul>`;
  }

  function itemEditorHtml(item, canRemind) {
    return `<div class="oi-check-editor" data-role="itemEditor" data-id="${esc(item.id)}">
      <div class="oi-check-editor-row">
        <label class="oi-check-check"><input type="checkbox" data-role="editPriority" data-id="${esc(item.id)}" ${item.priority ? 'checked' : ''} /> High priority</label>
        <label class="oi-check-field">Qty <input class="oi-input oi-check-qty-input" data-role="editQty" data-id="${esc(item.id)}" type="number" min="0" max="9999" step="1" value="${esc(item.qty || 0)}" aria-label="Quantity for ${esc(item.text)}" /></label>
        <label class="oi-check-field">Time <input class="oi-input" data-role="editTime" data-id="${esc(item.id)}" type="time" value="${esc(item.dueTime || '')}" aria-label="Due time for ${esc(item.text)}" /></label>
      </div>
      <label class="oi-check-field oi-check-field-block">Note <textarea class="oi-textarea" data-role="editNote" data-id="${esc(item.id)}" maxlength="200" rows="2" placeholder="Note for this item (200 characters)">${esc(item.note || '')}</textarea></label>
      <div class="oi-check-editor-row">
        <label class="oi-check-field">Linked note <select class="oi-select" data-role="editNoteLink" data-id="${esc(item.id)}" aria-label="Linked note for ${esc(item.text)}">${noteOptionsHtml(item.noteId)}</select></label>
        ${item.noteId ? `<button type="button" class="oi-btn" data-act="open-linked-note" data-id="${esc(item.id)}">Open linked note</button>` : ''}
        <button type="button" class="oi-btn" data-act="remind-item" data-id="${esc(item.id)}" ${canRemind && item.due ? '' : 'disabled'} title="${canRemind ? (item.due ? 'Make a reminder for this item' : 'Add a due date first') : 'Reminders work in the main window only'}">Remind me at due</button>
        <button type="button" class="oi-btn" data-act="edit-item" data-id="${esc(item.id)}">Close details</button>
      </div>
      <form class="chk-inline oi-check-addsub" data-add-sub="${esc(item.id)}">
        <input class="tool-input" name="sub" type="text" maxlength="100" placeholder="Add a sub-item" aria-label="Add a sub-item" />
        <button type="submit" class="tool-btn">+ Sub-item</button>
      </form>
    </div>`;
  }

  function itemRowHtml(item, ctx) {
    const o = ctx || {};
    const badge = dueLabel(item.due, item.done, undefined, item.dueTime);
    const overdue = isOverdueItem(item);
    const selected = Boolean(o.selected && o.selected.has(item.id));
    const editing = draft.check.editItem === item.id;
    const badgeClass = overdue ? ' overdue' : badge && badge.indexOf('Today') === 0 ? ' today' : '';
    const priority = item.priority ? '<span class="oi-check-priority" title="High priority" aria-label="High priority">!</span>' : '';
    const qty = item.qty > 0 ? `<span class="oi-check-qty">${esc(item.qty)}x</span> ` : '';
    const noteChip = item.noteId ? '<span class="oi-check-note-chip" title="Linked to a note">note</span>' : '';
    const dueTitle = item.dueTime ? `Due ${item.due} ${item.dueTime}` : `Due ${item.due}`;
    return `<li class="chk-item${item.done ? ' done' : ''}${item.priority ? ' oi-check-high' : ''}${selected ? ' oi-check-selected' : ''}${editing ? ' oi-check-editing' : ''}" data-role="chkItem" data-id="${esc(item.id)}" draggable="${editing ? 'false' : 'true'}" title="Drag this item to another zone">
      ${draft.check.bulk ? `<input type="checkbox" class="oi-check-sel" data-act="select-item" data-id="${esc(item.id)}" ${selected ? 'checked' : ''} aria-label="Select ${esc(item.text)}" />` : ''}
      <button type="button" class="chk-box${item.done ? ' on' : ''}" data-act="toggle-item" data-id="${esc(item.id)}" aria-pressed="${item.done}" aria-label="Mark ${esc(item.text)} done">${item.done ? '✓' : ''}</button>
      <span class="oi-check-main">
        <span class="oi-check-text-line">${priority}${qty}<span class="chk-item-text">${esc(item.text)}</span> ${noteChip}</span>
        ${item.note ? `<span class="oi-check-item-note">${esc(item.note)}</span>` : ''}
        ${subsHtml(item)}
      </span>
      ${badge ? `<span class="chk-due-badge${badgeClass}" title="${dueTitle}">${esc(badge)}</span>` : ''}
      <span class="oi-check-due-tools">
        <input class="chk-due-input" data-act="set-due" data-id="${esc(item.id)}" type="date" value="${esc(item.due || '')}" title="Due date" aria-label="Due date for ${esc(item.text)}" />
        <input class="chk-due-input oi-check-due-time" data-act="set-due-time" data-id="${esc(item.id)}" type="time" value="${esc(item.dueTime || '')}" title="Due time" aria-label="Due time for ${esc(item.text)}" />
        <span class="oi-check-due-chips">
          <button type="button" class="oi-check-chip-btn" data-act="quick-due" data-when="today" data-id="${esc(item.id)}" title="Due today">Today</button>
          <button type="button" class="oi-check-chip-btn" data-act="quick-due" data-when="tomorrow" data-id="${esc(item.id)}" title="Due tomorrow">Tmrw</button>
          <button type="button" class="oi-check-chip-btn" data-act="quick-due" data-when="week" data-id="${esc(item.id)}" title="Due in one week">+1w</button>
          <button type="button" class="oi-check-chip-btn" data-act="quick-due" data-when="clear" data-id="${esc(item.id)}" title="Clear due date">×</button>
        </span>
      </span>
      <span class="chk-row-tools">
        <button type="button" class="chk-mini${item.priority ? ' on' : ''}" data-act="toggle-priority" data-id="${esc(item.id)}" title="${item.priority ? 'Remove high priority' : 'Mark high priority'}" aria-pressed="${item.priority}" aria-label="${item.priority ? 'Remove high priority' : 'Mark high priority'}">!</button>
        <button type="button" class="chk-mini${editing ? ' on' : ''}" data-act="edit-item" data-id="${esc(item.id)}" title="Item details: priority, note, quantity, sub-items and note link" aria-expanded="${editing}">✎</button>
        <button type="button" class="chk-mini" data-act="reorder-item" data-dir="up" data-id="${esc(item.id)}" title="Move item up" aria-label="Move item up">↑</button>
        <button type="button" class="chk-mini" data-act="reorder-item" data-dir="down" data-id="${esc(item.id)}" title="Move item down" aria-label="Move item down">↓</button>
        <button type="button" class="chk-mini" data-act="cycle-zone" data-id="${esc(item.id)}" title="Move item to the next zone" aria-label="Move item to the next zone">⇄</button>
        <button type="button" class="chk-mini" data-act="duplicate-item" data-id="${esc(item.id)}" title="Duplicate item" aria-label="Duplicate item">⧉</button>
        <button type="button" class="chk-mini danger" data-act="del-item" data-id="${esc(item.id)}" title="Remove item" aria-label="Remove item ${esc(item.text)}">×</button>
      </span>
      ${editing ? itemEditorHtml(item, o.canRemind) : ''}
    </li>`;
  }

  function itemToolsHtml(list, overdue, canRemind) {
    const ids = new Set((list.items || []).map((item) => item.id));
    const selectedCount = (draft.check.selected || []).filter((id) => ids.has(id)).length;
    const bulkBar = draft.check.bulk
      ? `<div class="oi-check-bulkbar" role="group" aria-label="Selected items">
          <span>${selectedCount} selected</span>
          <button type="button" class="oi-btn" data-act="bulk-tick"${selectedCount ? '' : ' disabled'}>Tick selected</button>
          <button type="button" class="oi-btn danger" data-act="bulk-del"${selectedCount ? '' : ' disabled'}>Delete selected</button>
          <button type="button" class="oi-btn" data-act="bulk-clear"${selectedCount ? '' : ' disabled'}>Clear selection</button>
        </div>`
      : '';
    return `<div class="oi-check-tools" data-role="checkTools">
      <span class="oi-check-overdue-badge${overdue ? '' : ' oi-hidden'}" role="status">${overdue} overdue</span>
      <input class="tool-input oi-check-item-filter" data-role="itemFilter" type="search" maxlength="60" placeholder="Filter items…" aria-label="Filter items in this list" value="${esc(draft.check.itemFilter)}" />
      <select class="tool-select oi-check-sort" data-role="itemSort" aria-label="Sort items" title="Sort items">
        <option value="manual"${list.sortMode === 'manual' ? ' selected' : ''}>Manual order</option>
        <option value="priority"${list.sortMode === 'priority' ? ' selected' : ''}>High priority first</option>
        <option value="due"${list.sortMode === 'due' ? ' selected' : ''}>Due date (undated last)</option>
        <option value="overdue"${list.sortMode === 'overdue' ? ' selected' : ''}>Overdue first</option>
      </select>
      <button type="button" class="oi-chip${list.foldDone ? ' on' : ''}" data-act="toggle-fold-done" aria-pressed="${Boolean(list.foldDone)}" title="Move done items into a Completed group at the bottom">Fold done</button>
      <button type="button" class="oi-chip${list.hideDone ? ' on' : ''}" data-act="toggle-hide-done" aria-pressed="${Boolean(list.hideDone)}" title="Hide done items">Hide done</button>
      <button type="button" class="oi-chip${draft.check.bulk ? ' on' : ''}" data-act="toggle-bulk" aria-pressed="${Boolean(draft.check.bulk)}" title="Select several items to tick or delete">Select items</button>
    </div>${bulkBar}`;
  }

  function treeToolsHtml(list) {
    const q = String(draft.check.nodeSearch || '');
    return `<div class="oi-check-tools" data-role="treeTools">
      <input class="tool-input oi-check-node-filter" data-role="nodeSearch" type="search" maxlength="60" placeholder="Search items in this tree…" aria-label="Search items in this tree" value="${esc(q)}" />
      ${q.trim() ? '<span class="oi-note">Matches only</span><button type="button" class="oi-btn" data-act="clear-node-search">Clear search</button>' : ''}
    </div>`;
  }

  function templatePicker() {
    const options = Object.keys(CHECK_TEMPLATES)
      .map((key) => `<option value="${esc(key)}">${esc(CHECK_TEMPLATES[key].label)}</option>`)
      .join('');
    return `<select class="tool-select chk-template" data-role="template" aria-label="New list from a template" title="Start a new list from a template"><option value="">+ From template…</option>${options}</select>`;
  }

  function checklistHtml(check, opts) {
    const list = activeList(check);
    const canRemind = canUseReminders();
    const canCalc = canUseCalc();
    if (!list) {
      return `
        <div class="chk">
          ${listBarHtml(check)}
          <p class="tool-empty">No lists yet. Make a checklist or a crafting tree.</p>
          ${archivedHtml(check)}
          ${trashHtml(check)}
        </div>`;
    }
    const done = list.items.filter((item) => item.done).length;
    const total = list.items.length;
    const pct = total ? Math.round((done / total) * 100) : 0;
    const overdue = overdueCount(list);
    const zoneOf = (zoneId) => list.zones.find((zone) => zone.id === zoneId) || null;
    const mode = list.sortMode || 'manual';
    const filterText = String(draft.check.itemFilter || '');
    const selected = new Set(draft.check.selected || []);
    const foldDone = Boolean(list.foldDone);
    const hideDone = Boolean(list.hideDone);
    const ctx = { selected, canRemind };
    const arrange = (rawItems) => {
      const sorted = sortChecklistItems(rawItems, mode);
      const filtered = filterListItems(sorted, filterText);
      return { openItems: filtered.filter((item) => !item.done), doneItems: filtered.filter((item) => item.done) };
    };
    const listHtml = (rawItems, emptyText) => {
      const { openItems, doneItems } = arrange(rawItems);
      const doneVisible = hideDone ? [] : doneItems;
      if (!openItems.length && !doneVisible.length) {
        return `<li class="tool-empty">${filterText.trim() ? 'No items match that filter.' : emptyText}</li>`;
      }
      let html = openItems.map((item) => itemRowHtml(item, ctx)).join('');
      if (doneVisible.length) {
        if (foldDone) {
          html += `<li class="oi-check-done-fold"><details><summary>Completed · ${doneVisible.length}</summary><ul class="oi-check-done-list">${doneVisible.map((item) => itemRowHtml(item, ctx)).join('')}</ul></details></li>`;
        } else {
          html += doneVisible.map((item) => itemRowHtml(item, ctx)).join('');
        }
      }
      return html;
    };
    const addForm = (zoneId) => `<form class="chk-inline" data-add-item${zoneId ? ` data-zone="${esc(zoneId)}"` : ''}>
        <input class="tool-input" name="text" type="text" maxlength="120" placeholder="${zoneId ? 'Add to this zone' : 'Add an item'}" value="${zoneId ? '' : esc(draft.check.itemDraft)}" aria-label="Add an item" />
        <button type="submit" class="tool-btn">+</button>
      </form>`;
    const loose = list.items.filter((item) => !item.zone || !zoneOf(item.zone));
    const zonesHtml = list.zones
      .map((zone) => {
        const items = list.items.filter((item) => item.zone === zone.id);
        const zoneDone = items.filter((item) => item.done).length;
        const folded = Boolean(zone.fold);
        const hex = isHexColor(zone.color) ? zone.color : '';
        const pick = hex || ZONE_HEX[zone.color] || ZONE_HEX.yellow;
        const style = zoneCss(zone.color);
        return `<section class="chk-zone${zoneClass(zone.color)}${folded ? ' folded' : ''}" data-zone-id="${esc(zone.id)}" data-role="zoneDropZone"${style ? ` style="${style}"` : ''}>
          <div class="chk-zone-head" data-role="zoneDropHead" data-zone-id="${esc(zone.id)}">
            <span class="chk-zone-grip" data-role="zoneGrip" draggable="true" data-zone="${esc(zone.id)}" title="Drag to move this zone" aria-hidden="true">⠿</span>
            <span class="chk-zone-dot" aria-hidden="true"></span>
            <input class="chk-zone-title" data-role="zoneTitle" data-zone="${esc(zone.id)}" type="text" maxlength="60" value="${esc(zone.title)}" aria-label="Zone name" />
            <span class="chk-zone-count">${zoneDone}/${items.length}</span>
            <button type="button" class="chk-mini" data-act="zone-fold" data-zone-id="${esc(zone.id)}" title="${folded ? 'Open this zone' : 'Fold this zone'}" aria-pressed="${folded}">${folded ? '▸' : '▾'}</button>
            <button type="button" class="chk-mini danger" data-act="del-zone" data-zone-id="${esc(zone.id)}" title="Remove this zone, keep its items">×</button>
          </div>
          <div class="chk-zone-tools">
            <select class="chk-zone-color" data-role="zoneColor" data-zone="${esc(zone.id)}" aria-label="Zone colour">
              ${ZONE_COLORS.map((color) => `<option value="${color}"${!hex && zone.color === color ? ' selected' : ''}>${ZONE_LABELS[color]}</option>`).join('')}
              ${hex ? `<option value="${hex}" selected>Custom</option>` : ''}
            </select>
            <input class="chk-zone-pick" data-role="zonePick" data-zone="${esc(zone.id)}" type="color" value="${pick}" aria-label="Pick any zone colour" title="Pick any colour" />
            <button type="button" class="chk-mini" data-act="zone-copy" data-zone-id="${esc(zone.id)}" title="Copy this zone as text">⧉</button>
          </div>
          <textarea class="chk-zone-note" data-role="zoneNote" data-zone="${esc(zone.id)}" maxlength="400" rows="2" placeholder="Notes for this zone" aria-label="Zone notes">${esc(zone.note)}</textarea>
          ${folded
            ? ''
            : `<ul class="chk-items" data-role="zoneDropList" data-zone-id="${esc(zone.id)}">${listHtml(items, 'No items in this zone yet.')}</ul>
          ${addForm(zone.id)}`}
        </section>`;
      })
      .join('');
    const itemsFirst = list.order === 'items-first';
    const looseBlock = `
      <ul class="chk-items" data-role="zoneDropZone" data-zone-id="">${listHtml(loose, 'No items outside the zones.')}</ul>
      ${addForm('')}`;
    const zonesBlock = zonesHtml || '<p class="tool-empty">Make a zone to group items and give them a colour.</p>';
    const zoneBar = `
      <div class="chk-zone-bar" data-role="zoneEndDrop">
        <span class="chk-zone-bar-title">Zones</span>
        <span class="chk-order" role="group" aria-label="Zone order">
          <button type="button" class="chk-order-btn${itemsFirst ? '' : ' on'}" data-act="zone-order" data-order="zones-first" title="Show zones before the other items" aria-pressed="${!itemsFirst}">Before items</button>
          <button type="button" class="chk-order-btn${itemsFirst ? ' on' : ''}" data-act="zone-order" data-order="items-first" title="Show zones after the other items" aria-pressed="${itemsFirst}">After items</button>
        </span>
        <button type="button" class="tool-btn" data-act="add-zone">+ Zone</button>
        ${list.zones.length >= 2 ? `<button type="button" class="tool-btn" data-act="fold-zones" data-fold="true" title="Fold every zone">Fold all</button><button type="button" class="tool-btn" data-act="fold-zones" data-fold="false" title="Expand every zone">Expand all</button>` : ''}
      </div>`;
    const sum = sumTickedNumbers(list.items || []);
    const dueToday = dueTodayItems(list);
    const simple = `
      <div class="chk-meter" role="progressbar" aria-valuemin="0" aria-valuemax="${list.items.length}" aria-valuenow="${done}" aria-label="Items done"><span style="width:${list.items.length ? pct : 0}%"></span></div>
      <div class="chk-meter-text">${done} of ${list.items.length} done · ${pct}%</div>
      ${itemToolsHtml(list, overdue, canRemind)}
      ${itemsFirst ? `${looseBlock}${zoneBar}${zonesBlock}` : `${zoneBar}${zonesBlock}${looseBlock}`}`;

    const open = draft.check.open;
    const nodeQuery = String(draft.check.nodeSearch || '');
    const shownNodes = nodeQuery.trim() ? filterTreeNodes(list.nodes, nodeQuery) : list.nodes;
    const tree = `
      ${treeToolsHtml(list)}
      <div class="chk-targets">
        ${shownNodes.map((node) => nodeHtml(node, list, 0, nodeQuery.trim() ? {} : open, draft.check.addChild)).join('') || `<p class="tool-empty">${nodeQuery.trim() ? 'No branch matches that search.' : 'No targets yet. Add the thing you want to craft.'}</p>`}
      </div>
      <form class="chk-inline" data-add-target>
        <input class="tool-input" name="name" type="text" maxlength="60" placeholder="Target item (Manuals)" aria-label="Target item" />
        <input class="tool-input qty" name="qty" type="number" min="0" step="1" value="1" aria-label="Target amount" />
        <button type="submit" class="tool-btn">Add target</button>
      </form>
      ${rawHtml(list)}`;

    const copies = check.saved
      .map(
        (copy) => `<li class="saved-row">
          <span class="saved-name" title="${esc(copy.name)}">${esc(copy.name)}</span>
          <button type="button" class="mini-btn" data-act="load-copy" data-id="${esc(copy.id)}" title="Open the copy exactly as saved">Open copy</button>
          <button type="button" class="mini-btn" data-act="new-from-copy" data-id="${esc(copy.id)}" title="Start a new checklist from this copy with all ticks cleared">New checklist</button>
          <button type="button" class="chk-mini danger" data-act="del-copy" data-id="${esc(copy.id)}" title="Delete copy">×</button>
        </li>`
      )
      .join('');

    const undone = draft.check.doneUndo && draft.check.doneUndo.listId === list.id;
    const statusBits = [];
    if (draft.check.error) statusBits.push(esc(draft.check.error));
    if (opts && opts.canOpenSaved && draft.check.lastSavedId) statusBits.push(`<button type="button" class="mini-btn" data-act="clean-open" data-id="${esc(draft.check.lastSavedId)}">Open saved list</button>`);
    if (undone) statusBits.push('<button type="button" class="mini-btn" data-act="undo-mark-all">Undo mark all done</button>');
    const statusHtml = statusBits.length ? `<div class="chk-status" data-role="checkStatus">${statusBits.join(' ')}</div>` : '';
    const canMarkAll = list.kind === 'simple' && list.items.length > 0 && done < total;
    return `
      <div class="chk">
        ${listBarHtml(check)}
        <div class="chk-doc">
          <input class="chk-title" data-role="title" type="text" maxlength="60" value="${esc(list.title)}" aria-label="List title" />
          <input class="chk-header" data-role="header" type="text" maxlength="80" placeholder="Header (site, project, goal)" value="${esc(list.header)}" aria-label="List header" />
          <input class="tool-input oi-check-tags-input" data-role="listTags" type="text" maxlength="120" placeholder="Tags (#camping, #trip)" value="${esc((list.tags || []).map((tag) => `#${tag}`).join(' '))}" aria-label="List tags" title="Add tags with #name to find this list with the tag chips" />
          <textarea class="chk-note" data-role="note" maxlength="500" rows="2" placeholder="Notes" aria-label="List notes">${esc(list.note)}</textarea>
          ${statusHtml}
          ${list.kind === 'simple' ? simple : tree}
          <details class="chk-bulk">
            <summary>Paste several items</summary>
            <textarea class="tool-input" data-role="bulkText" rows="3" maxlength="4000" placeholder="One item per line"></textarea>
            <button type="button" class="tool-btn" data-act="bulk-add">Add lines</button>
          </details>
          <details class="chk-bulk oi-check-md-import">
            <summary>Import Markdown checkboxes</summary>
            <textarea class="tool-input" data-role="mdText" rows="3" maxlength="12000" placeholder="- [ ] Task one&#10;- [x] Task two"></textarea>
            <div class="oi-row"><button type="button" class="tool-btn" data-act="import-markdown">Import as a new list</button><span class="oi-note">Keeps the ticks. Makes a new checklist.</span></div>
          </details>
          <div class="chk-actions">
            <button type="button" class="tool-btn primary" data-act="save-clean">Save to saved lists</button>
            <button type="button" class="tool-btn" data-act="save-copy">Save a copy</button>
            <button type="button" class="tool-btn" data-act="duplicate">Duplicate</button>
            ${list.kind === 'simple' ? `<button type="button" class="tool-btn" data-act="rollover"${list.items.some((item) => !item.done) ? '' : ' disabled'} title="Copy unfinished items into a new list">Roll over unfinished</button>` : ''}
            <button type="button" class="tool-btn" data-act="export-md">Copy Markdown</button>
            <button type="button" class="tool-btn" data-act="export-csv" title="Copy the items as CSV: text, zone, done, due">Copy CSV</button>
            ${list.kind === 'simple' ? `<button type="button" class="tool-btn" data-act="mark-all-done"${canMarkAll ? '' : ' disabled'} title="Tick every item. You can undo this.">Mark all done</button>
            <button type="button" class="tool-btn" data-act="del-done"${done ? '' : ' disabled'} title="Remove every ticked item from this list">Delete done (${done})</button>
            <button type="button" class="tool-btn" data-act="remind-due-today"${canRemind && dueToday.length ? '' : ' disabled'} title="Make one reminder for each unfinished item due today">Remind me for today (${dueToday.length})</button>
            <button type="button" class="tool-btn" data-act="sum-ticked"${canCalc && sum.terms.length ? '' : ' disabled'} title="Add the numbers in ticked items to Calc">Sum ticked (${sum.terms.length ? esc(fmtNum(sum.total)) : '0'})</button>` : ''}
            <button type="button" class="tool-btn" data-act="archive-list" title="Hide this list in Archived. You can restore it later.">Archive list</button>
            <button type="button" class="tool-btn danger" data-act="del-list">Delete list</button>
          </div>
        </div>
        <details class="chk-saved"${check.saved.length ? '' : ' hidden'}>
          <summary>Saved copies (${check.saved.length})</summary>
          <ul class="saved-list">${copies}</ul>
        </details>
        ${archivedHtml(check)}
        ${trashHtml(check)}
      </div>`;
  }

  function bindChecklist(host, check, handlers) {
    const mutate = (action) => {
      const result = handlers && handlers.action ? handlers.action(action) : checkAction(check, action);
      draft.check.error = result && result.error ? result.error : '';
      return result;
    };
    const ensure = () => (handlers && handlers.rerender ? handlers.rerender() : null);
    const list = activeList(check);

    host.querySelectorAll('[data-act="new-simple"], [data-act="new-tree"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        mutate({ action: btn.dataset.act });
        ensure();
      });
    });
    host.querySelectorAll('[data-role="template"]').forEach((sel) => {
      sel.addEventListener('change', () => {
        if (!sel.value) return;
        mutate({ action: 'template', name: sel.value });
        ensure();
      });
    });
    host.querySelectorAll('[data-role="listFilter"]').forEach((input) => {
      input.addEventListener('input', () => {
        listFilter = input.value.slice(0, 60);
        const at = input.selectionStart;
        ensure();
        const next = host.querySelector('[data-role="listFilter"]');
        if (next) {
          next.focus();
          try {
            next.setSelectionRange(at, at);
          } catch (err) {
            /* range not supported for search inputs */
          }
        }
      });
    });
    host.querySelectorAll('[data-act="select"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        draft.check.addChild = null;
        mutate({ action: 'select', id: btn.dataset.id });
        ensure();
      });
    });
    host.querySelectorAll('[data-role="listSelect"]').forEach((sel) => {
      sel.addEventListener('change', () => {
        draft.check.addChild = null;
        mutate({ action: 'select', id: sel.value });
        ensure();
      });
    });
    host.querySelectorAll('[data-act="tag-filter"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        draft.check.tagFilter = btn.dataset.tag || '';
        ensure();
      });
    });
    host.querySelectorAll('[data-act="unarchive-list"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const r = mutate({ action: 'unarchive-list', id: btn.dataset.id });
        if (r && r.ok) draft.check.error = 'List restored.';
        ensure();
      });
    });
    host.querySelectorAll('[data-act="purge-list"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (typeof window.confirm === 'function' && !window.confirm('Delete this archived list for good?')) return;
        mutate({ action: 'purge-list', id: btn.dataset.id });
        ensure();
      });
    });
    host.querySelectorAll('[data-act="restore-list"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const r = mutate({ action: 'restore-list', trashId: btn.dataset.id });
        if (r && r.ok) draft.check.error = `Restored "${r.name || 'list'}".`;
        ensure();
      });
    });
    host.querySelectorAll('[data-act="purge-trash"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        mutate({ action: 'purge-trash', id: btn.dataset.id });
        ensure();
      });
    });
    if (!list) return;

    const patch = (fields) => {
      mutate({ action: 'patch', fields });
    };
    host.querySelector('[data-role="title"]').addEventListener('change', (event) => {
      patch({ title: event.target.value });
      if (check.lists.length >= LIST_PICKER_AT) ensure();
    });
    host.querySelector('[data-role="header"]').addEventListener('change', (event) => patch({ header: event.target.value }));
    host.querySelector('[data-role="note"]').addEventListener('change', (event) => patch({ note: event.target.value }));

    host.querySelectorAll('[data-add-item]').forEach((form) => {
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        const input = form.querySelector('[name="text"]');
        const text = input.value;
        const zone = form.dataset.zone || '';
        const result = mutate({ action: 'add-item', text, zone });
        if (result && result.ok) {
          draft.check.itemDraft = '';
          ensure();
          const next = zone
            ? host.querySelector(`[data-add-item][data-zone="${zone}"] [name="text"]`)
            : host.querySelector('[data-add-item]:not([data-zone]) [name="text"]');
          if (next) next.focus();
        } else {
          ensure();
        }
      });
      const textInput = form.querySelector('[name="text"]');
      if (textInput && !form.dataset.zone) {
        textInput.addEventListener('input', (event) => {
          draft.check.itemDraft = event.target.value;
        });
      }
    });
    host.querySelectorAll('[data-act="add-zone"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        mutate({ action: 'add-zone' });
        ensure();
      });
    });
    host.querySelectorAll('[data-act="zone-order"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        mutate({ action: 'zone-order', order: btn.dataset.order });
        ensure();
      });
    });
    host.querySelectorAll('[data-act="del-zone"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        mutate({ action: 'del-zone', zoneId: btn.dataset.zoneId });
        ensure();
      });
    });
    host.querySelectorAll('[data-role="zoneTitle"]').forEach((input) => {
      input.addEventListener('change', () => {
        mutate({ action: 'patch-zone', zoneId: input.dataset.zone, fields: { title: input.value } });
      });
    });
    host.querySelectorAll('[data-role="zoneNote"]').forEach((input) => {
      input.addEventListener('change', () => {
        mutate({ action: 'patch-zone', zoneId: input.dataset.zone, fields: { note: input.value } });
      });
    });
    host.querySelectorAll('[data-role="zoneColor"]').forEach((select) => {
      select.addEventListener('change', () => {
        mutate({ action: 'patch-zone', zoneId: select.dataset.zone, fields: { color: select.value } });
        ensure();
      });
    });
    host.querySelectorAll('[data-role="zonePick"]').forEach((pick) => {
      const zoneId = pick.dataset.zone;
      pick.addEventListener('input', () => {
        const section = host.querySelector(`.chk-zone[data-zone-id="${zoneId}"]`);
        if (section) section.style.setProperty('--zone', pick.value);
      });
      pick.addEventListener('change', () => {
        mutate({ action: 'patch-zone', zoneId, fields: { color: pick.value } });
        ensure();
      });
    });
    host.querySelectorAll('[data-act="zone-fold"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const zone = list.zones.find((entry) => entry.id === btn.dataset.zoneId);
        mutate({ action: 'patch-zone', zoneId: btn.dataset.zoneId, fields: { fold: !(zone && zone.fold) } });
        ensure();
      });
    });
    host.querySelectorAll('[data-act="zone-copy"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const zone = list.zones.find((entry) => entry.id === btn.dataset.zoneId);
        if (!zone) return;
        const items = list.items.filter((item) => item.zone === zone.id);
        const lines = [`Zone: ${zone.title}${zone.color && zone.color !== 'none' ? ` (${zone.color})` : ''}`];
        if (zone.note) lines.push(zone.note);
        items.forEach((item) => lines.push(`${item.done ? '[x]' : '[ ]'} ${item.text}`));
        copyText(lines.join('\n')).then((ok) => {
          draft.check.error = ok ? `Copied zone "${zone.title}".` : 'Could not copy the zone.';
          ensure();
        });
      });
    });

    host.querySelectorAll('[data-act="toggle-item"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const result = mutate({ action: 'toggle-item', id: btn.dataset.id, autoClear: true });
        if (result && result.cleared) draft.check.error = 'All items done. Ticks cleared for the next round.';
        ensure();
      });
    });
    host.querySelectorAll('[data-act="del-item"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        mutate({ action: 'del-item', id: btn.dataset.id });
        ensure();
      });
    });
    host.querySelectorAll('[data-act="reorder-item"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        mutate({ action: 'reorder-item', id: btn.dataset.id, direction: btn.dataset.dir });
        ensure();
      });
    });
    host.querySelectorAll('[data-act="duplicate-item"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        mutate({ action: 'duplicate-item', id: btn.dataset.id });
        ensure();
      });
    });
    host.querySelectorAll('[data-act="cycle-zone"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        mutate({ action: 'cycle-item-zone', id: btn.dataset.id });
        ensure();
      });
    });
    host.querySelectorAll('[data-act="fold-zones"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        mutate({ action: 'fold-zones', fold: btn.dataset.fold === 'true' });
        ensure();
      });
    });

    /* 2.23 Good ideas: item extras, filters, bulk select, archive and trash. */
    const clickAll = (act, fn) =>
      host.querySelectorAll(`[data-act="${act}"]`).forEach((btn) =>
        btn.addEventListener('click', (event) => {
          event.preventDefault();
          fn(btn, event);
        })
      );
    const patchList = (fields) => {
      mutate({ action: 'patch', fields });
      ensure();
    };
    const selectedIds = () => (draft.check.selected || []).filter((id) => list.items.some((item) => item.id === id));
    clickAll('toggle-fold-done', () => patchList({ foldDone: !list.foldDone }));
    clickAll('toggle-hide-done', () => patchList({ hideDone: !list.hideDone }));
    clickAll('toggle-bulk', () => {
      draft.check.bulk = !draft.check.bulk;
      draft.check.selected = [];
      ensure();
    });
    host.querySelectorAll('[data-act="select-item"]').forEach((box) => {
      box.addEventListener('change', () => {
        const set = new Set(selectedIds());
        if (box.checked) set.add(box.dataset.id);
        else set.delete(box.dataset.id);
        draft.check.selected = Array.from(set);
        ensure();
      });
    });
    clickAll('bulk-tick', () => {
      const ids = selectedIds();
      if (!ids.length) return;
      const r = mutate({ action: 'bulk-tick', ids });
      draft.check.selected = [];
      if (r && r.ok) draft.check.error = `Ticked ${r.count} item${r.count === 1 ? '' : 's'}.`;
      ensure();
    });
    clickAll('bulk-del', () => {
      const ids = selectedIds();
      if (!ids.length) return;
      const r = mutate({ action: 'bulk-del', ids });
      draft.check.selected = [];
      if (r && r.ok) draft.check.error = `Deleted ${r.removed} item${r.removed === 1 ? '' : 's'}.`;
      ensure();
    });
    clickAll('bulk-clear', () => {
      draft.check.selected = [];
      ensure();
    });
    host.querySelectorAll('[data-role="itemFilter"]').forEach((input) => {
      input.addEventListener('input', () => {
        draft.check.itemFilter = input.value.slice(0, 60);
        const at = input.selectionStart;
        ensure();
        const next = host.querySelector('[data-role="itemFilter"]');
        if (next) {
          next.focus();
          try {
            next.setSelectionRange(at, at);
          } catch (err) {
            /* range not supported for search inputs */
          }
        }
      });
    });
    host.querySelectorAll('[data-role="itemSort"]').forEach((sel) => {
      sel.addEventListener('change', () => patchList({ sortMode: sel.value }));
    });
    host.querySelectorAll('[data-role="nodeSearch"]').forEach((input) => {
      input.addEventListener('input', () => {
        draft.check.nodeSearch = input.value.slice(0, 60);
        const at = input.selectionStart;
        ensure();
        const next = host.querySelector('[data-role="nodeSearch"]');
        if (next) {
          next.focus();
          try {
            next.setSelectionRange(at, at);
          } catch (err) {
            /* range not supported for search inputs */
          }
        }
      });
    });
    clickAll('clear-node-search', () => {
      draft.check.nodeSearch = '';
      ensure();
    });
    host.querySelectorAll('[data-act="quick-due"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        mutate({ action: 'set-due', id: btn.dataset.id, due: quickDueDate(btn.dataset.when, Date.now()) });
        ensure();
      });
    });
    host.querySelectorAll('[data-act="set-due-time"]').forEach((input) => {
      input.addEventListener('change', () => {
        mutate({ action: 'patch-item', id: input.dataset.id, fields: { time: input.value } });
        ensure();
      });
    });
    clickAll('toggle-priority', (btn) => {
      const item = list.items.find((entry) => entry.id === btn.dataset.id);
      if (!item) return;
      mutate({ action: 'patch-item', id: item.id, fields: { priority: !item.priority } });
      ensure();
    });
    clickAll('edit-item', (btn) => {
      draft.check.editItem = draft.check.editItem === btn.dataset.id ? null : btn.dataset.id;
      ensure();
    });
    host.querySelectorAll('[data-role="editPriority"]').forEach((box) => {
      box.addEventListener('change', () => {
        mutate({ action: 'patch-item', id: box.dataset.id, fields: { priority: box.checked } });
        ensure();
      });
    });
    host.querySelectorAll('[data-role="editQty"]').forEach((input) => {
      input.addEventListener('change', () => {
        mutate({ action: 'patch-item', id: input.dataset.id, fields: { qty: input.value } });
        ensure();
      });
    });
    host.querySelectorAll('[data-role="editTime"]').forEach((input) => {
      input.addEventListener('change', () => {
        mutate({ action: 'patch-item', id: input.dataset.id, fields: { time: input.value } });
        ensure();
      });
    });
    host.querySelectorAll('[data-role="editNote"]').forEach((input) => {
      input.addEventListener('change', () => {
        mutate({ action: 'patch-item', id: input.dataset.id, fields: { note: input.value } });
        ensure();
      });
    });
    host.querySelectorAll('[data-role="editNoteLink"]').forEach((sel) => {
      sel.addEventListener('change', () => {
        mutate({ action: 'patch-item', id: sel.dataset.id, fields: { noteId: sel.value } });
        ensure();
      });
    });
    clickAll('open-linked-note', (btn) => {
      const item = list.items.find((entry) => entry.id === btn.dataset.id);
      if (!item || !item.noteId) return;
      if (!openLinkedNote(item.noteId)) {
        draft.check.error = 'That note is not here. Open Notes in the main window.';
        ensure();
      }
    });
    clickAll('remind-item', (btn) => {
      const item = list.items.find((entry) => entry.id === btn.dataset.id);
      if (!item) return;
      const r = addReminderForItem(item);
      if (r.ok) {
        save();
        renderReminders();
        if (typeof askNotifications === 'function') askNotifications();
        draft.check.error = `Reminder added for "${String(item.text || '').slice(0, 40)}".`;
      } else {
        draft.check.error = r.error;
      }
      ensure();
    });
    host.querySelectorAll('[data-add-sub]').forEach((form) => {
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        const input = form.querySelector('[name="sub"]');
        mutate({ action: 'add-sub', id: form.dataset.addSub, text: input ? input.value : '' });
        ensure();
      });
    });
    clickAll('toggle-sub', (btn) => {
      mutate({ action: 'toggle-sub', id: btn.dataset.id, subId: btn.dataset.sub });
      ensure();
    });
    clickAll('del-sub', (btn) => {
      mutate({ action: 'del-sub', id: btn.dataset.id, subId: btn.dataset.sub });
      ensure();
    });
    host.querySelectorAll('[data-act="raw-price"]').forEach((input) => {
      input.addEventListener('change', () => {
        mutate({ action: 'set-raw-price', name: input.dataset.name, price: input.value });
        ensure();
      });
    });
    clickAll('raw-to-list', () => {
      const r = mutate({ action: 'raw-to-list' });
      if (r && r.ok) draft.check.error = `Sent ${r.count} raw material${r.count === 1 ? '' : 's'} to "${r.title}".`;
      ensure();
    });
    clickAll('duplicate-node', (btn) => {
      mutate({ action: 'duplicate-node', id: btn.dataset.id });
      ensure();
    });
    clickAll('archive-list', () => {
      const r = mutate({ action: 'archive-list' });
      if (r && r.ok) draft.check.error = `Archived "${r.name || 'list'}". You can restore it from Archived.`;
      ensure();
    });
    clickAll('mark-all-done', () => {
      const r = mutate({ action: 'mark-all-done' });
      if (r && r.ok) {
        draft.check.doneUndo = { listId: r.listId, prevDone: r.prevDone || [] };
        draft.check.error = `Marked ${r.count} item${r.count === 1 ? '' : 's'} done.`;
      }
      ensure();
    });
    clickAll('undo-mark-all', () => {
      const undo = draft.check.doneUndo;
      if (!undo) return;
      mutate({ action: 'restore-done', listId: undo.listId, doneIds: undo.prevDone || [] });
      draft.check.doneUndo = null;
      draft.check.error = 'Mark all done undone.';
      ensure();
    });
    clickAll('del-done', () => {
      const r = mutate({ action: 'del-done' });
      if (r && r.ok) draft.check.error = `Deleted ${r.removed} done item${r.removed === 1 ? '' : 's'}.`;
      ensure();
    });
    clickAll('export-csv', () => {
      copyText(checklistCsv(list)).then((ok) => {
        draft.check.error = ok ? 'Copied checklist as CSV.' : 'Could not copy the checklist.';
        ensure();
      });
    });
    clickAll('import-markdown', () => {
      const box = host.querySelector('[data-role="mdText"]');
      const r = mutate({ action: 'import-markdown', text: box ? box.value : '' });
      if (r && r.ok) draft.check.error = `Imported ${r.count} item${r.count === 1 ? '' : 's'} into "${r.title}".`;
      ensure();
    });
    clickAll('remind-due-today', () => {
      const r = remindDueItems(list);
      draft.check.error = r.ok ? `Added ${r.added} reminder${r.added === 1 ? '' : 's'}${r.skipped ? `, skipped ${r.skipped}` : ''}.` : r.error;
      ensure();
    });
    clickAll('sum-ticked', () => {
      const r = sendTickedSumToCalc(list);
      if (!r.ok) {
        draft.check.error = r.error;
        ensure();
      }
    });
    const tagsInput = host.querySelector('[data-role="listTags"]');
    if (tagsInput) {
      tagsInput.addEventListener('change', () => {
        mutate({ action: 'patch', fields: { tags: tagsInput.value } });
        ensure();
      });
    }
    const bulkBtn = host.querySelector('[data-act="bulk-add"]');
    if (bulkBtn) {
      bulkBtn.addEventListener('click', () => {
        const input = host.querySelector('[data-role="bulkText"]');
        const result = mutate({ action: 'bulk-add', text: input ? input.value : '' });
        if (result && result.ok) draft.check.error = `Added ${result.added} item${result.added === 1 ? '' : 's'}${result.skipped ? `, skipped ${result.skipped}` : ''}.`;
        ensure();
      });
    }
    const exportBtn = host.querySelector('[data-act="export-md"]');
    if (exportBtn) {
      exportBtn.addEventListener('click', () => {
        copyText(checklistMarkdown(list)).then((ok) => {
          draft.check.error = ok ? 'Copied checklist as Markdown.' : 'Could not copy the checklist.';
          ensure();
        });
      });
    }
    host.querySelectorAll('[data-act="set-due"]').forEach((input) => {
      input.addEventListener('change', () => {
        mutate({ action: 'set-due', id: input.dataset.id, due: input.value });
        ensure();
      });
    });
    host.querySelectorAll('[data-role="chkItem"]').forEach((row) => {
      row.addEventListener('keydown', (event) => {
        if (event.altKey && (event.key === 'ArrowRight' || event.key === 'ArrowLeft')) {
          event.preventDefault();
          mutate({ action: 'cycle-item-zone', id: row.dataset.id, direction: event.key === 'ArrowLeft' ? -1 : 1 });
          ensure();
        }
      });
    });

    /* Drag an item into another zone, or above the zones to take it out. */
    let itemDragId = null;
    let zoneDragId = null;
    const clearDrops = () =>
      host.querySelectorAll('.drop-over, .drop-before, .dragging').forEach((el) => el.classList.remove('drop-over', 'drop-before', 'dragging'));
    host.querySelectorAll('[data-role="chkItem"]').forEach((row) => {
      row.addEventListener('dragstart', (event) => {
        itemDragId = row.dataset.id;
        zoneDragId = null;
        row.classList.add('dragging');
        if (event.dataTransfer) {
          event.dataTransfer.effectAllowed = 'move';
          try {
            event.dataTransfer.setData('text/plain', `item:${row.dataset.id}`);
          } catch (err) {
            /* some browsers block this call */
          }
        }
      });
      row.addEventListener('dragend', () => {
        itemDragId = null;
        clearDrops();
      });
    });
    host.querySelectorAll('[data-role="zoneGrip"]').forEach((grip) => {
      grip.addEventListener('dragstart', (event) => {
        zoneDragId = grip.dataset.zone;
        itemDragId = null;
        const section = grip.closest('.chk-zone');
        if (section) section.classList.add('dragging');
        if (event.dataTransfer) {
          event.dataTransfer.effectAllowed = 'move';
          try {
            event.dataTransfer.setData('text/plain', `zone:${zoneDragId}`);
          } catch (err) {
            /* some browsers block this call */
          }
        }
      });
      grip.addEventListener('dragend', () => {
        zoneDragId = null;
        clearDrops();
      });
    });
    host.querySelectorAll('[data-role="zoneDropZone"]').forEach((zoneEl) => {
      zoneEl.addEventListener('dragover', (event) => {
        if (!itemDragId) return;
        event.preventDefault();
        zoneEl.classList.add('drop-over');
      });
      zoneEl.addEventListener('dragleave', (event) => {
        if (!zoneEl.contains(event.relatedTarget)) zoneEl.classList.remove('drop-over');
      });
      zoneEl.addEventListener('drop', (event) => {
        if (!itemDragId) return;
        event.preventDefault();
        const id = itemDragId;
        const zone = zoneEl.dataset.zoneId || '';
        itemDragId = null;
        clearDrops();
        const result = mutate({ action: 'move-item', id, zone });
        if (result && result.ok) ensure();
      });
    });
    host.querySelectorAll('[data-role="zoneDropHead"]').forEach((head) => {
      head.addEventListener('dragover', (event) => {
        if (!zoneDragId || zoneDragId === head.dataset.zoneId) return;
        event.preventDefault();
        head.classList.add('drop-before');
      });
      head.addEventListener('dragleave', () => head.classList.remove('drop-before'));
      head.addEventListener('drop', (event) => {
        if (!zoneDragId) return;
        event.preventDefault();
        const moving = zoneDragId;
        const before = head.dataset.zoneId;
        zoneDragId = null;
        clearDrops();
        if (moving === before) return;
        const result = mutate({ action: 'move-zone', zoneId: moving, beforeId: before });
        if (result && result.ok) ensure();
      });
    });
    host.querySelectorAll('[data-role="zoneEndDrop"]').forEach((end) => {
      end.addEventListener('dragover', (event) => {
        if (!zoneDragId) return;
        event.preventDefault();
        end.classList.add('drop-over');
      });
      end.addEventListener('dragleave', () => end.classList.remove('drop-over'));
      end.addEventListener('drop', (event) => {
        if (!zoneDragId) return;
        event.preventDefault();
        const moving = zoneDragId;
        zoneDragId = null;
        clearDrops();
        const result = mutate({ action: 'move-zone', zoneId: moving, beforeId: null });
        if (result && result.ok) ensure();
      });
    });

    const addTarget = host.querySelector('[data-add-target]');
    if (addTarget) {
      addTarget.addEventListener('submit', (event) => {
        event.preventDefault();
        const name = addTarget.querySelector('[name="name"]').value;
        const qty = addTarget.querySelector('[name="qty"]').value;
        mutate({ action: 'add-node', name, qty });
        ensure();
      });
    }

    host.querySelectorAll('[data-act="toggle-node"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!btn.dataset.id) return;
        const node = findNode(list.nodes, btn.dataset.id);
        if (!node) return;
        if (node.kids && node.kids.length) {
          draft.check.open[node.id] = draft.check.open[node.id] === false;
          ensure();
        }
      });
    });
    host.querySelectorAll('[data-act="done-node"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        mutate({ action: 'done-node', id: btn.dataset.id });
        ensure();
      });
    });
    host.querySelectorAll('[data-act="del-node"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        mutate({ action: 'del-node', id: btn.dataset.id });
        ensure();
      });
    });
    host.querySelectorAll('[data-act="add-child"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        draft.check.addChild = draft.check.addChild === btn.dataset.id ? null : btn.dataset.id;
        ensure();
        const form = host.querySelector(`[data-add-child="${btn.dataset.id}"] input`);
        if (form) form.focus();
      });
    });
    host.querySelectorAll('[data-add-child]').forEach((form) => {
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        const name = form.querySelector('[name="name"]').value;
        const qty = form.querySelector('[name="qty"]').value;
        const result = mutate({ action: 'add-node', parentId: form.dataset.addChild, name, qty });
        if (result && result.ok) draft.check.addChild = null;
        ensure();
      });
    });
    host.querySelectorAll('[data-act="toggle-raw"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        mutate({ action: 'toggle-raw', name: btn.dataset.name });
        ensure();
      });
    });
    host.querySelector('[data-act="save-copy"]').addEventListener('click', () => {
      mutate({ action: 'save-copy' });
      ensure();
    });
    const duplicateBtn = host.querySelector('[data-act="duplicate"]');
    if (duplicateBtn) {
      duplicateBtn.addEventListener('click', () => {
        mutate({ action: 'duplicate' });
        ensure();
      });
    }
    const rollBtn = host.querySelector('[data-act="rollover"]');
    if (rollBtn) {
      rollBtn.addEventListener('click', () => {
        const result = mutate({ action: 'rollover' });
        if (result && result.ok) draft.check.error = `Rolled ${result.count} unfinished item${result.count === 1 ? '' : 's'} into "${result.name}".`;
        ensure();
      });
    }
    const saveClean = host.querySelector('[data-act="save-clean"]');
    if (saveClean) {
      saveClean.addEventListener('click', () => {
        const result = mutate({ action: 'save-clean' });
        if (!result || !result.ok) {
          ensure();
          return;
        }
        draft.check.lastSavedId = result.id;
        draft.check.error = `Saved "${result.name}". It has a clean view in Saved lists.`;
        ensure();
      });
    }
    host.querySelectorAll('[data-act="clean-open"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        mutate({ action: 'clean-open', id: btn.dataset.id });
        draft.check.lastSavedId = null;
        draft.check.error = '';
        if (handlers && handlers.openSaved) handlers.openSaved(btn.dataset.id);
        ensure();
      });
    });
    host.querySelector('[data-act="del-list"]').addEventListener('click', () => {
      if (list && (list.items.length || list.nodes.length) && typeof window.confirm === 'function') {
        if (!window.confirm(`Delete "${list.title || 'this list'}" and its ${listCount(list)} items? You can restore it from Recently deleted.`)) return;
      }
      const title = list ? list.title || 'this list' : 'this list';
      const result = mutate({ action: 'del-list' });
      if (result && result.ok && !result.archived) {
        draft.check.error = `Deleted "${title}". It is in Recently deleted.`;
        if (typeof showToolUndo === 'function' && result.trashId) {
          showToolUndo(`Deleted "${title}".`, 'Undo', () => {
            const back = mutate({ action: 'restore-list', trashId: result.trashId });
            draft.check.error = back && back.ok ? `Restored "${back.name || title}".` : 'That deleted list is gone.';
            ensure();
          });
        }
      }
      ensure();
    });
    host.querySelector('[data-act="del-copy"]') &&
      host.querySelectorAll('[data-act="del-copy"]').forEach((btn) => {
        btn.addEventListener('click', () => {
          mutate({ action: 'del-copy', id: btn.dataset.id });
          ensure();
        });
      });
    host.querySelectorAll('[data-act="load-copy"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        mutate({ action: 'load-copy', id: btn.dataset.id });
        ensure();
      });
    });
    host.querySelectorAll('[data-act="new-from-copy"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        mutate({ action: 'new-from-copy', id: btn.dataset.id });
        ensure();
      });
    });
  }

  /* ---------- Saved lists: clean, read-only view ---------- */

  function cleanMap(check, saved) {
    return (check.cleanDone && check.cleanDone[saved.id]) || null;
  }

  function cleanItemDone(check, saved, item) {
    const map = cleanMap(check, saved);
    return map && typeof map[item.id] === 'boolean' ? map[item.id] : Boolean(item.done);
  }

  function cleanNodeDone(check, saved, node) {
    const map = cleanMap(check, saved);
    return map && typeof map[node.id] === 'boolean' ? map[node.id] : Boolean(node.done);
  }

  function cleanRawDone(check, saved, name) {
    const map = cleanMap(check, saved);
    const key = `raw:${name}`;
    return map && typeof map[key] === 'boolean' ? map[key] : rawDoneOn(saved.list, name);
  }

  function treeNodes(nodes) {
    const out = [];
    const walk = (list) => (list || []).forEach((node) => {
      out.push(node);
      walk(node.kids);
    });
    walk(nodes);
    return out;
  }

  /* Ticked and total boxes in a saved copy: items for checklists, nodes and raw materials for trees. */
  function savedProgress(check, saved) {
    const list = saved.list || {};
    if (list.kind === 'tree') {
      const nodes = treeNodes(list.nodes || []);
      const raw = rawMaterials(list.nodes || []);
      const done = nodes.filter((node) => cleanNodeDone(check, saved, node)).length + raw.filter((row) => cleanRawDone(check, saved, row.name)).length;
      return { done, total: nodes.length + raw.length };
    }
    const items = list.items || [];
    return { done: items.filter((item) => cleanItemDone(check, saved, item)).length, total: items.length };
  }

  function cleanDoneOf(check, saved) {
    return (item) => cleanItemDone(check, saved, item);
  }

  function cleanTick(savedId, item, done) {
    return `<li class="chk-item${done ? ' done' : ''}">
      <button type="button" class="chk-box${done ? ' on' : ''}" data-act="toggle-clean" data-saved="${esc(savedId)}" data-id="${esc(item.id)}" aria-pressed="${done}" aria-label="Mark ${esc(item.text)} done">${done ? '✓' : ''}</button>
      <span>${esc(item.text)}</span>
    </li>`;
  }

  function cleanTree(nodes, saved, check, depth = 0) {
    const hide = Boolean(check.cleanHide);
    return (nodes || [])
      .map((node) => {
        const done = cleanNodeDone(check, saved, node);
        const row = hide && done
          ? ''
          : `<div class="chk-read-node${done ? ' done' : ''}" style="--depth:${depth}">
          <button type="button" class="chk-box${done ? ' on' : ''}" data-act="toggle-clean" data-saved="${esc(saved.id)}" data-id="${esc(node.id)}" aria-pressed="${done}" aria-label="Mark ${esc(node.name)} done">${done ? '✓' : ''}</button>
          <span class="${done ? 'done' : ''}">${esc(node.name)}</span><b>× ${esc(fmtNum(node.qty))}</b>
        </div>`;
        return `${row}${cleanTree(node.kids, saved, check, depth + 1)}`;
      })
      .join('');
  }

  function cleanRawHtml(list, saved, check) {
    const raw = rawMaterials(list.nodes || []);
    if (!raw.length) return '';
    const hide = Boolean(check.cleanHide);
    const rows = raw
      .map((row) => {
        const done = cleanRawDone(check, saved, row.name);
        if (hide && done) return '';
        return `<li>
          <button type="button" class="chk-box${done ? ' on' : ''}" data-act="toggle-clean" data-saved="${esc(saved.id)}" data-raw="${esc(row.name)}" aria-pressed="${done}" aria-label="Mark ${esc(row.name)} done">${done ? '✓' : ''}</button>
          <span class="${done ? 'done' : ''}">${esc(row.name)}</span><b>${esc(fmtNum(row.total, 2))}</b>
        </li>`;
      })
      .join('');
    if (!rows) return '';
    return `<div class="chk-raw"><div class="tool-head"><span>Raw materials</span></div><ul>${rows}</ul></div>`;
  }

  function showCompare(host, check, savedId) {
    const saved = ((check && check.saved) || []).find((entry) => entry.id === savedId);
    const old = host.querySelector('.oi-check-compare');
    if (old) old.remove();
    if (!saved) return;
    const open = activeList(check);
    const box = document.createElement('div');
    box.className = 'oi-check-compare';
    box.setAttribute('role', 'region');
    box.setAttribute('aria-label', 'List comparison');
    if (!open) {
      box.innerHTML = '<div class="tool-head"><span>Compare</span><button type="button" class="chk-mini" data-close-compare title="Close comparison" aria-label="Close comparison">×</button></div><p class="oi-note">Open a checklist to compare with this saved list.</p>';
    } else {
      const result = compareLists(open, saved.list);
      box.innerHTML = `<div class="tool-head"><span>Compare: "${esc(open.title || 'Open list')}" and "${esc(saved.name || 'Saved list')}"</span><button type="button" class="chk-mini" data-close-compare title="Close comparison" aria-label="Close comparison">×</button></div>
        <div class="oi-kv"><span>In both lists</span><span>${result.both}</span></div>
        <div class="oi-kv"><span>Only in the open list (${result.onlyOpen.length})</span><span>${esc(result.onlyOpen.slice(0, 12).join(', ') || '—')}</span></div>
        <div class="oi-kv"><span>Only in the saved list (${result.onlySaved.length})</span><span>${esc(result.onlySaved.slice(0, 12).join(', ') || '—')}</span></div>`;
    }
    const close = box.querySelector('[data-close-compare]');
    if (close) close.addEventListener('click', () => box.remove());
    const button = host.querySelector(`.saved-row [data-act="compare-saved"][data-id="${savedId}"]`);
    const row = button && button.closest ? button.closest('.saved-row') : null;
    if (row && row.parentNode) row.parentNode.insertBefore(box, row.nextSibling);
    else host.insertBefore(box, host.firstChild);
  }

  function savedCheckHtml(check) {
    const saved = Array.isArray(check.saved) ? check.saved : [];
    if (!saved.length) {
      return `<div class="chk"><p class="tool-empty">No saved lists yet. Open a checklist and press Save to saved lists.</p></div>`;
    }
    const ordered = savedListsOrder(saved);
    const open = saved.find((snapshot) => snapshot.id === check.cleanOpen) || null;
    const hide = Boolean(check.cleanHide);
    if (!open) {
      const rows = ordered
        .map((snapshot) => {
          const list = snapshot.list;
          const progress = savedProgress(check, snapshot);
          const savedTitle = snapshot.name || list.title || 'Saved list';
          return `<li class="saved-row" data-saved-row="${esc(snapshot.id)}">
            <input class="tool-input oi-check-saved-name" data-role="savedName" data-id="${esc(snapshot.id)}" type="text" maxlength="60" value="${esc(savedTitle)}" aria-label="Rename saved list ${esc(savedTitle)}" title="Rename this saved list" />
            <span class="saved-meta">${progress.done}/${progress.total}</span>
            <button type="button" class="chk-mini${snapshot.star ? ' on' : ''}" data-act="star-copy" data-id="${esc(snapshot.id)}" aria-pressed="${Boolean(snapshot.star)}" title="${snapshot.star ? 'Remove star' : 'Star to keep on top'}" aria-label="${snapshot.star ? 'Remove star from' : 'Star'} ${esc(savedTitle)}">${snapshot.star ? '★' : '☆'}</button>
            <button type="button" class="mini-btn" data-act="clean-open" data-id="${esc(snapshot.id)}">Open</button>
            <button type="button" class="mini-btn" data-act="compare-saved" data-id="${esc(snapshot.id)}" title="Compare this saved list with the open checklist">Compare</button>
            <button type="button" class="chk-mini danger" data-act="del-clean" data-id="${esc(snapshot.id)}" title="Delete saved list" aria-label="Delete saved list">×</button>
          </li>`;
        })
        .join('');
      return `<div class="chk">
        <div class="tool-head"><span>Saved lists</span><span>${saved.length}</span></div>
        <div class="chk-status" data-role="savedStatus"${draft.check.status ? '' : ' hidden'}>${esc(draft.check.status || '')}</div>
        <ul class="saved-list">${rows}</ul>
        <p class="tool-note">Saved lists are clean: they keep their header, zones, colours and notes. Only the tick boxes work. Change a name in the box to rename it.</p>
      </div>`;
    }
    const list = open.list;
    const doneOf = cleanDoneOf(check, open);
    const progress = savedProgress(check, open);
    const items = list.items || [];
    const zones = list.zones || [];
    let bodyHtml = '';
    if (list.kind === 'tree') {
      const treeHtml = cleanTree(list.nodes, open, check);
      bodyHtml = `<div class="chk-targets">${treeHtml || `<p class="tool-empty">${hide ? 'All items here are ticked and hidden.' : 'No targets in this tree.'}</p>`}</div>`;
      bodyHtml += cleanRawHtml(list, open, check);
    } else {
      const zoneIds = zones.map((zone) => zone.id);
      const loose = items.filter((item) => !item.zone || !zoneIds.includes(item.zone));
      const zoneHtml = zones
        .map((zone) => {
          const zoneItems = items.filter((item) => item.zone === zone.id);
          const zoneDone = zoneItems.filter(doneOf).length;
          const visible = hide ? zoneItems.filter((item) => !doneOf(item)) : zoneItems;
          const folded = Boolean(zone.fold);
          const style = zoneCss(zone.color);
          return `<section class="chk-zone${zoneClass(zone.color)}${folded ? ' folded' : ''}"${style ? ` style="${style}"` : ''}>
            <div class="chk-zone-head">
              <span class="chk-zone-dot" aria-hidden="true"></span>
              <span class="chk-zone-name">${esc(zone.title)}</span>
              <span class="chk-zone-count">${zoneDone}/${zoneItems.length}</span>
            </div>
            ${zone.note ? `<p class="chk-zone-readnote">${esc(zone.note)}</p>` : ''}
            ${folded ? '' : `<ul class="chk-items">${visible.map((item) => cleanTick(open.id, item, doneOf(item))).join('') || `<li class="tool-empty">${hide && zoneItems.length ? 'All items here are ticked and hidden.' : 'No items in this zone.'}</li>`}</ul>`}
          </section>`;
        })
        .join('');
      const looseVisible = hide ? loose.filter((item) => !doneOf(item)) : loose;
      const looseHtml = loose.length
        ? `<div class="tool-head"><span>Other items</span></div><ul class="chk-items">${looseVisible
            .map((item) => cleanTick(open.id, item, doneOf(item)))
            .join('')}${looseVisible.length ? '' : `<li class="tool-empty">${hide ? 'All items here are ticked and hidden.' : 'No items.'}</li>`}</ul>`
        : '';
      bodyHtml = list.order === 'items-first' ? `${looseHtml}${zoneHtml}` : `${zoneHtml}${looseHtml}`;
    }
    return `<div class="chk chk-clean">
      <div class="chk-doc">
        <div class="saved-clean-head">
          <div class="oi-check-saved-title-wrap">
            <input class="tool-input oi-check-saved-title" data-role="savedName" data-id="${esc(open.id)}" type="text" maxlength="60" value="${esc(list.title || open.name)}" aria-label="Rename saved list" title="Rename this saved list" />
            <button type="button" class="chk-mini${open.star ? ' on' : ''}" data-act="star-copy" data-id="${esc(open.id)}" aria-pressed="${Boolean(open.star)}" title="${open.star ? 'Remove star' : 'Star to keep on top'}" aria-label="${open.star ? 'Remove star' : 'Star this saved list'}">${open.star ? '★' : '☆'}</button>
            ${list.header ? `<div class="saved-clean-header">${esc(list.header)}</div>` : ''}
          </div>
          <span class="chk-progress">${progress.done}/${progress.total} done</span>
        </div>
        ${list.note ? `<p class="chk-zone-readnote">${esc(list.note)}</p>` : ''}
        <div class="chk-status" data-role="savedStatus"${draft.check.status ? '' : ' hidden'}>${esc(draft.check.status || '')}</div>
        ${hide ? '<p class="oi-note oi-check-hidden-note">Ticked items are hidden. Progress still counts them.</p>' : ''}
        ${bodyHtml}
        <div class="chk-actions">
          <button type="button" class="tool-btn" data-act="clean-close">All saved lists</button>
          ${list.kind === 'tree' ? '' : `<button type="button" class="tool-btn" data-act="restock" data-id="${esc(open.id)}" title="Add the unticked items to the open checklist, skipping items it already has">Add unchecked to checklist</button>`}
          <button type="button" class="tool-btn${hide ? ' on' : ''}" data-act="toggle-clean-hide" aria-pressed="${hide}" title="Hide ticked items in this saved list">${hide ? 'Show ticked' : 'Hide ticked'}</button>
          <button type="button" class="tool-btn" data-act="compare-saved" data-id="${esc(open.id)}" title="Compare this saved list with the open checklist">Compare with open list</button>
          <button type="button" class="tool-btn" data-act="clean-reset" data-id="${esc(open.id)}">Clear all ticks</button>
          <button type="button" class="tool-btn danger" data-act="del-clean" data-id="${esc(open.id)}">Delete saved list</button>
        </div>
      </div>
    </div>`;
  }

  function renderSavedCheck(host, check, handlers) {
    if (!host) return;
    host.innerHTML = savedCheckHtml(check);
    updateCheckTabBadge(check);
    const mutate = (action) => {
      const result = handlers && handlers.action ? handlers.action(action) : checkAction(check, action);
      if (result && result.error) draft.check.error = result.error;
      return result;
    };
    const ensure = () => (handlers && handlers.rerender ? handlers.rerender() : null);
    const go = (action) => {
      const result = mutate(action);
      if (result && result.ok) {
        if (action.action === 'restock') {
          const tail = result.skipped ? `, skipped ${result.skipped}` : '';
          draft.check.status = `Added ${result.added} item${result.added === 1 ? '' : 's'} to "${result.listTitle || 'checklist'}"${tail}.`;
        } else if (action.action === 'clean-reset') {
          draft.check.status = 'All ticks cleared.';
        } else if (action.action === 'toggle-clean' || action.action === 'clean-open' || action.action === 'clean-close' || action.action === 'del-clean') {
          draft.check.status = '';
        }
      } else if (result && result.error) {
        draft.check.status = result.error;
      }
      ensure();
    };
    host.querySelectorAll('[data-act="clean-open"]').forEach((btn) => btn.addEventListener('click', () => go({ action: 'clean-open', id: btn.dataset.id })));
    host.querySelectorAll('[data-act="clean-close"]').forEach((btn) => btn.addEventListener('click', () => go({ action: 'clean-close' })));
    host.querySelectorAll('[data-act="clean-reset"]').forEach((btn) => btn.addEventListener('click', () => go({ action: 'clean-reset', savedId: btn.dataset.id })));
    host.querySelectorAll('[data-act="del-clean"]').forEach((btn) => btn.addEventListener('click', () => go({ action: 'del-clean', id: btn.dataset.id })));
    host.querySelectorAll('[data-act="toggle-clean"]').forEach((btn) =>
      btn.addEventListener('click', () => go({ action: 'toggle-clean', savedId: btn.dataset.saved, itemId: btn.dataset.id || '', raw: btn.dataset.raw || '' }))
    );
    host.querySelectorAll('[data-act="restock"]').forEach((btn) =>
      btn.addEventListener('click', () => go({ action: 'restock', savedId: btn.dataset.id }))
    );
    host.querySelectorAll('[data-act="toggle-clean-hide"]').forEach((btn) =>
      btn.addEventListener('click', () => {
        draft.check.status = '';
        go({ action: 'set-clean-hide', hide: !check.cleanHide });
      })
    );
    host.querySelectorAll('[data-act="star-copy"]').forEach((btn) =>
      btn.addEventListener('click', () => {
        const result = mutate({ action: 'star-copy', id: btn.dataset.id });
        draft.check.status = result && result.ok ? (result.star ? 'Starred. It stays on top.' : 'Star removed.') : (result && result.error) || '';
        ensure();
      })
    );
    host.querySelectorAll('[data-act="compare-saved"]').forEach((btn) =>
      btn.addEventListener('click', () => showCompare(host, check, btn.dataset.id))
    );
    host.querySelectorAll('[data-role="savedName"]').forEach((input) => {
      input.addEventListener('change', () => {
        const result = mutate({ action: 'rename-saved', id: input.dataset.id, name: input.value });
        draft.check.status = result && result.ok ? `Renamed to "${result.name}".` : (result && result.error) || '';
        ensure();
      });
      input.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          input.blur();
        }
      });
    });
  }

  function renderChecklist(host, check, handlers) {
    if (!host) return;
    host.innerHTML = checklistHtml(check, { canOpenSaved: Boolean(handlers && handlers.openSaved) });
    bindChecklist(host, check, handlers);
    updateCheckTabBadge(check);
  }

  Object.assign(window.Tools, { checklistHtml, savedCheckHtml, renderSavedCheck, renderChecklist });
})();
