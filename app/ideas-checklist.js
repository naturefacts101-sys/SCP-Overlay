'use strict';

/* 2.23 Good/Great ideas add-on: Checklist.
   The logic lives in tools-check.js and the UI in tools-check-ui.js, so the
   detached checklist and saved-list windows get the same features. This file
   exposes the pure helpers on window.OverlayIdeasChecklist for tests and other
   add-ons, and keeps the Checklist tab overdue badge fresh. */
(function () {
  const OI = window.OverlayIdeasKit || null;
  const T = window.Tools || {};
  const C = window.ToolsCore || {};

  const api = {
    quickDueDate: C.quickDueDate,
    validTime: C.validTime,
    isOverdueItem: C.isOverdueItem,
    overdueCount: C.overdueCount,
    parseTags: C.parseTags,
    listTags: C.listTags,
    filterCheckListsByTag: C.filterCheckListsByTag,
    sortChecklistItems: C.sortChecklistItems,
    filterListItems: C.filterListItems,
    dueTodayItems: C.dueTodayItems,
    reminderDueForItem: C.reminderDueForItem,
    checklistCsv: C.checklistCsv,
    markdownChecklistItems: C.markdownChecklistItems,
    rawCosts: C.rawCosts,
    filterTreeNodes: C.filterTreeNodes,
    sumTickedNumbers: C.sumTickedNumbers,
    savedListsOrder: C.savedListsOrder,
    compareLists: C.compareLists,
    dueLabel: T.dueLabel || C.dueLabel,
    normalizeCheck: T.normalizeCheck || C.normalizeCheck,
    checkAction: T.checkAction || C.checkAction,
    checklistHtml: T.checklistHtml,
    savedCheckHtml: T.savedCheckHtml,
    rawHtml: null,
    /* Side data helpers for other add-ons (side table prefix overlay_ideas_v1_). */
    read: OI ? OI.read : () => null,
    write: OI ? OI.write : () => false,
    remove: OI ? OI.remove : () => false,
  };

  /* Keep the Checklist tab badge in step as dates roll over. */
  function refreshBadge(check) {
    if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return;
    const target = check || (typeof state !== 'undefined' && state ? state.check : null);
    if (!target) return;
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
    ((target && target.lists) || []).forEach((list) => {
      if (list && !list.archived && typeof api.overdueCount === 'function') count += api.overdueCount(list);
    });
    badge.hidden = count === 0;
    badge.textContent = count ? `${count} overdue` : '';
    badge.title = count ? `${count} overdue item${count === 1 ? '' : 's'}` : '';
  }
  api.refreshBadge = refreshBadge;
  window.OverlayIdeasChecklist = api;

  if (typeof document !== 'undefined' && document.getElementById && OI) {
    OI.ready(() => {
      refreshBadge();
      try {
        setInterval(() => refreshBadge(), 60000);
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') refreshBadge();
        });
      } catch (err) {
        /* timers may be blocked in tests */
      }
    });
  }
})();
