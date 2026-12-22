'use strict';

/* 2.23 Good/Great idea add-on: Calc (30 ideas).
   The engine helpers live in tools.js and the UI in tools-calc-ui.js, so the
   detached Calc module window gets the same features. This file exposes the
   helpers on window.OverlayIdeasCalc for tests and other add-ons. */
(function () {
  const core = window.ToolsCore || window.Tools || {};
  const pick = (name) => (typeof core[name] === 'function' ? core[name] : null);
  const api = {
    percentChange: pick('percentChange'),
    tipSplit: pick('tipSplit'),
    unitPriceCompare: pick('unitPriceCompare'),
    daysBetweenDates: pick('daysBetweenDates'),
    timeSum: pick('timeSum'),
    formatDuration: pick('formatDuration'),
    decimalToFraction: pick('decimalToFraction'),
    simplifyRatio: pick('simplifyRatio'),
    ratioParts: pick('ratioParts'),
    ratioText: pick('ratioText'),
    primeFactors: pick('primeFactors'),
    factorText: pick('factorText'),
    nearestStep: pick('nearestStep'),
    bitInfo: pick('bitInfo'),
    fmtFixed: pick('fmtFixed'),
    stripOuterEquals: pick('stripOuterEquals'),
    specialAnswer: pick('specialAnswer'),
    formatAnswer: pick('formatAnswer'),
    explainCalcError: pick('explainCalcError'),
    insertParenAt: pick('insertParenAt'),
    parenKey: pick('parenKey'),
    varCycle: pick('varCycle'),
    cycleText: pick('cycleText'),
    sheetCsv: pick('sheetCsv'),
    sheetMarkdown: pick('sheetMarkdown'),
    sheetMatches: pick('sheetMatches'),
    lineMatches: pick('lineMatches'),
    filterEntries: pick('filterEntries'),
    noteLabels: pick('noteLabels'),
    noteLabelSuggestions: pick('noteLabelSuggestions'),
    notePreview: pick('notePreview'),
    planCsv: pick('planCsv'),
    planText: pick('planText'),
    needsDeleteConfirm: pick('needsDeleteConfirm'),
    deleteConfirmText: pick('deleteConfirmText'),
    calcExtraSuggestions: pick('calcExtraSuggestions'),
  };
  window.OverlayIdeasCalc = api;
})();
