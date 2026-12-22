'use strict';

/* Calculator UI. The model lives in tools.js. */

(function () {
  const C = window.ToolsCore;
  const {
    esc, clamp, num, factorial, evalExpr, fmtNum, sheetText, copyText, stackParts, ENCHANT_MAX, enchantCombine, enchantNeeded,
    enchantLadder, parseAssign, lastAnswer, varScope, calcTotals, buildPlan, calcAction, formatAnswer, explainCalcError, sheetCsv,
    sheetMarkdown, sheetMatches, lineMatches, noteLabels, noteLabelSuggestions, notePreview, planCsv, planText, insertParenAt,
    parenKey, varCycle, cycleText, calcExtraSuggestions, needsDeleteConfirm, deleteConfirmText,
  } = C;

  function sheetHay(sheet) {
    return [sheet.name, ...(sheet.entries || []).map((entry) => `${entry.expr} ${entry.label || ''} ${fmtNum(entry.value)}`)].join(' ').toLowerCase();
  }
  function toast(text, kind) {
    const ui = window.OverlayOverhaulUI;
    if (ui && typeof ui.toast === 'function') ui.toast(text, kind);
  }

  /* ---------- Calculator UI ---------- */

  const draft = {
    calc: { expr: '', label: '', noteInit: false, sheetName: '', enchant: null, error: '', result: null, preview: [], lineFilter: '', planName: '' },
    check: { open: {}, addChild: null, error: '', itemDraft: '', lastSavedId: null },
  };

  /* W28: the tape keeps the last 40 lines even after Clear. */
  const calcTape = [];

  /* UI-only filters and the live binding used by the Alt+M shortcut. */
  let sheetFilter = '';
  let calcBinding = null;

  const KEYS = [
    ['C', 'clear'], ['⌫', 'back'], ['(', 'ins:('], [')', 'ins:)'], ['^', 'ins:^'],
    ['7', 'ins:7'], ['8', 'ins:8'], ['9', 'ins:9'], ['÷', 'ins:/'], ['%', 'ins:%'],
    ['4', 'ins:4'], ['5', 'ins:5'], ['6', 'ins:6'], ['×', 'ins:*'], ['√', 'ins:sqrt('],
    ['1', 'ins:1'], ['2', 'ins:2'], ['3', 'ins:3'], ['−', 'ins:-'], ['Σ', 'ins:sum(1,5,n)'],
    ['0', 'ins:0'], ['.', 'ins:.'], ['π', 'ins:pi'], ['e', 'ins:e'], ['=', 'equals'],
    ['n!', 'ins:!'], ['1/x', 'ins:1/'], ['sin', 'ins:sin('], ['cos', 'ins:cos('], ['tan', 'ins:tan('],
    ['mod', 'ins:mod '], ['x²', 'ins:^2'], ['log', 'ins:log('], ['ln', 'ins:ln('], ['abs', 'ins:abs('],
  ];

  function calcHtml(calc, opts) {
    const store = calc.mode === 'simple' ? calc.simple || { entries: [], undo: null } : calc;
    const display = calc.display && typeof calc.display === 'object' ? calc.display : { fraction: false, round: 0, copyMode: 'line' };
    const entries = store.entries
      .map(
        (entry) => `
        <li class="calc-line" data-id="${esc(entry.id)}">
          <div class="calc-line-main">
            <span class="calc-line-expr">${esc(entry.expr)} <b>= ${esc(formatAnswer(entry.expr, entry.value, display))}</b></span>
            ${entry.label ? `<span class="calc-line-label">${esc(entry.label)}</span>` : ''}
          </div>
          <button type="button" class="calc-x" data-act="line-edit" data-id="${esc(entry.id)}" title="Edit line" aria-label="Edit line">✎</button>
          <button type="button" class="calc-x" data-act="remove" data-id="${esc(entry.id)}" title="Remove line" aria-label="Remove line">×</button>
        </li>`
      )
      .join('');
    const totals = calcTotals(store.entries)
      .map(
        (group) => `<li><span>${esc(group.label)}</span><b>${esc(fmtNum(group.total, 3))}</b><button type="button" class="calc-x calc-total-copy" data-act="copy-total" data-label="${esc(group.label)}" data-total="${esc(fmtNum(group.total, 3))}" title="Copy this note total" aria-label="Copy total for ${esc(group.label)}">⧉</button></li>`
      )
      .join('');
    const sheetQuery = sheetFilter.trim().toLowerCase();
    const shownSheets = calc.sheets.filter((sheet) => sheetMatches(sheet, sheetQuery));
    const sheetEmptyText = !calc.sheets.length ? 'No saved sheets.' : shownSheets.length ? '' : `No sheets match "${sheetFilter.trim()}".`;
    const sheets = shownSheets
      .map(
        (sheet) => `
        <li class="saved-row" data-sheet="${esc(sheet.name)}" data-id="${esc(sheet.id)}" data-hay="${esc(sheetHay(sheet))}">
          <span class="saved-name">${esc(sheet.name)}</span>
          <span class="saved-meta">${sheet.entries.length} lines</span>
          <button type="button" class="mini-btn" data-act="load-sheet" data-id="${esc(sheet.id)}">Load</button>
          <button type="button" class="calc-x" data-act="del-sheet" data-id="${esc(sheet.id)}" title="Delete saved sheet" aria-label="Delete saved sheet">×</button>
        </li>`
      )
      .join('');
    const stack = stackParts(calc.stackAmount, calc.stackSize);
    const ench = enchantCombine(calc.enchantA, calc.enchantB);
    const mode = calc.mode === 'simple' ? 'simple' : 'depth';
    const depth = mode === 'depth';
    const from = clamp(Math.floor(num(calc.enchantFrom, 1)), 1, ENCHANT_MAX);
    const need = enchantNeeded(calc.enchantLevel, from);
    const haveCount = Math.max(0, Math.floor(num(calc.enchantHave, 0)));
    const made = need.count ? Math.floor(haveCount / need.count) : 0;
    const spare = made > 0 ? haveCount % need.count : haveCount;
    const spareLadder = enchantLadder(spare, from);
    const needText =
      need.level === from
        ? `Level ${from} needs no merge: 1 level ${from} book.`
        : need.level < from
        ? `Level ${need.level} is below your start level ${from}. Pick a higher target or a lower start level.`
        : need.count === 1
        ? `Level ${need.level} takes 1 level ${from} book.`
        : `Level ${need.level} from level ${from}: 2^${need.steps} = ${fmtNum(need.count)} level ${from} books.`;
    const haveText =
      haveCount < 1
        ? `Type how many level ${from} books you have.`
        : need.level < from
        ? `These books are already above level ${need.level}.`
        : made > 0
        ? `You can make ${made} × level ${need.level}${spare ? `, with ${spare} level ${from} left over` : ' and use every book'}.`
        : `You need ${fmtNum(need.count - haveCount)} more level ${from} book${need.count - haveCount === 1 ? '' : 's'}.`;
    const ladder = spareLadder.rows
      .slice(0, 12)
      .map((row) => `<li><span>LEVEL ${row.level}</span><b>${row.books}</b></li>`)
      .join('');
    const ladderHead = spare > 0 ? `Excess: ${fmtNum(spare)} level ${from} book${spare === 1 ? '' : 's'} makes up to level ${spareLadder.level}.` : 'No books left over yet.';
    const modeHtml = `<div class="calc-mode" role="group" aria-label="Calculator mode">
        <button type="button" class="${mode === 'simple' ? 'on' : ''}" data-act="calc-mode" data-mode="simple" aria-pressed="${mode === 'simple'}" title="Simple mode (Alt+M toggles)">Simple</button>
        <button type="button" class="${mode === 'depth' ? 'on' : ''}" data-act="calc-mode" data-mode="depth" aria-pressed="${mode === 'depth'}" title="In depth mode (Alt+M toggles)">In depth</button>
      </div>`;
    const scope = varScope(calc);
    const vars = calc.vars
      .map((item) => {
        const value = scope[item.name];
        return `<li class="calc-var-row" data-name="${esc(item.name)}">
          <input class="tool-input calc-var-in" data-role="varName" type="text" maxlength="16" spellcheck="false" autocomplete="off" value="${esc(item.name)}" aria-label="Variable name" />
          <input class="tool-input calc-var-in" data-role="varExpr" type="text" maxlength="120" spellcheck="false" autocomplete="off" value="${esc(item.expr)}" aria-label="Variable value" />
          <b class="calc-var-value" title="${value === undefined ? '—' : esc(fmtNum(value))}">${value === undefined ? '—' : esc(fmtNum(value))}</b>
          <button type="button" class="chk-mini" data-act="use-var" data-name="${esc(item.name)}" title="Use this variable">+</button>
          <button type="button" class="calc-x" data-act="del-var" data-name="${esc(item.name)}" title="Remove variable" aria-label="Remove variable ${esc(item.name)}">×</button>
        </li>`;
      })
      .join('');
    const preview = draft.calc.preview || [];
    const plan = buildPlan(calc);
    const planChips = calc.vars
      .map((item) => {
        const value = scope[item.name];
        const on = calc.costVars.includes(item.name);
        return `<button type="button" class="calc-chip${on ? ' on' : ''}" data-act="toggle-cost" data-name="${esc(item.name)}" aria-pressed="${on}">${esc(item.name)} · ${value === undefined ? '—' : esc(fmtNum(value))}</button>`;
      })
      .join('');
    const planRows = plan.rows
      .map(
        (row) => `<li data-cost="${esc(row.name)}">
          <span>${esc(row.name)} × <span class="calc-plan-count">${plan.count}</span></span>
          <b data-out="${esc(row.name)}">${esc(fmtNum(row.total, 3))}</b>
        </li>`
      )
      .join('');
    const cycle = varCycle(calc.vars);
    const savedPlans = (calc.plans || [])
      .map(
        (saved) => `<li class="saved-row" data-plan-id="${esc(saved.id)}">
          <span class="saved-name">${esc(saved.name)}</span>
          <span class="saved-meta">${saved.count} × · ${saved.costs.length} cost${saved.costs.length === 1 ? '' : 's'}</span>
          <button type="button" class="mini-btn" data-act="load-plan" data-id="${esc(saved.id)}">Load</button>
          <button type="button" class="calc-x" data-act="del-plan" data-id="${esc(saved.id)}" title="Delete saved plan" aria-label="Delete saved plan ${esc(saved.name)}">×</button>
        </li>`
      )
      .join('');

    const previewHtml = preview.length
      ? `<div class="calc-preview">
          <div class="tool-head"><span>Paste preview (${preview.length} lines)</span><span class="calc-head-btns">
            <button type="button" class="mini-btn" data-act="add-preview">Add all</button>
            <button type="button" class="mini-btn" data-act="cancel-preview">Cancel</button>
          </span></div>
          <ul>${preview
            .map(
              (item) => `<li class="${item.ok ? '' : 'bad'}"><span title="${esc(item.expr)}">${esc(item.expr)}</span><b>${item.ok ? esc(`${item.assign ? `${item.assign} = ` : ''}${fmtNum(item.value)}`) : '— not valid'}</b></li>`
            )
            .join('')}</ul>
        </div>`
      : '';

    const exprText = String(draft.calc.expr || '').trim();
    const outValue = draft.calc.result === null || draft.calc.result === undefined ? null : draft.calc.result;
    const outRaw = !exprText ? '0' : outValue === null ? '—' : formatAnswer(exprText, outValue, display);
    const outText = esc(outRaw);
    const outLong = outRaw.length > 14 ? ' oi-calc-long' : '';
    const canCopy = Boolean(exprText) && outValue !== null;
    const copyTitle = display.copyMode === 'answer' ? 'Copy the answer' : 'Copy the expression and answer';
    const ansValue = lastAnswer(calc);

    return `
      ${modeHtml}
      <div class="calc-display">
        <input class="calc-input" data-role="expr" type="text" spellcheck="false" autocomplete="off" value="${esc(draft.calc.expr)}" aria-label="Expression" />
        <div class="calc-suggest" data-role="calcSuggest" hidden></div>
        <div class="calc-out-row">
          <output class="calc-out${outValue === null && exprText ? ' bad' : ''}${outLong}" data-role="out">${outText}</output>
          ${ansValue !== null ? `<span class="calc-ans" data-role="ansHint" title="Ans holds the last answer. Type Ans in the next sum.">Ans = ${esc(fmtNum(ansValue))}</span>` : ''}
          <button type="button" class="mini-btn" data-act="copy-result"${canCopy ? '' : ' disabled'} title="${canCopy ? copyTitle : 'Nothing to copy yet'}">Copy</button>
        </div>
        <div class="oi-calc-opts" role="group" aria-label="Answer display and copy">
          <label class="oi-calc-opt"><input type="checkbox" data-role="fracToggle"${display.fraction ? ' checked' : ''} /> Fraction answers</label>
          <label class="oi-calc-opt">Round
            <select class="oi-select" data-role="roundSel" aria-label="Round answers">
              <option value="0"${!display.round ? ' selected' : ''}>Auto</option>
              <option value="2"${display.round === 2 ? ' selected' : ''}>2 dp</option>
              <option value="4"${display.round === 4 ? ' selected' : ''}>4 dp</option>
              <option value="6"${display.round === 6 ? ' selected' : ''}>6 dp</option>
            </select>
          </label>
          <label class="oi-calc-opt">Copy
            <select class="oi-select" data-role="copyModeSel" aria-label="What Copy copies">
              <option value="line"${display.copyMode !== 'answer' ? ' selected' : ''}>with line</option>
              <option value="answer"${display.copyMode === 'answer' ? ' selected' : ''}>answer only</option>
            </select>
          </label>
        </div>
        <p class="tool-error oi-calc-hint" data-role="exprError" hidden></p>
      </div>
      <div class="calc-pad">
        ${KEYS.map(([label, act]) => `<button type="button" data-key="${esc(act)}"${act === 'equals' ? ' class="eq"' : ''}>${esc(label)}</button>`).join('')}
      </div>
      <p class="tool-hint">^ power · mod remainder · % percent · n! factorial · words like "half of fifty" work. Ans repeats the last answer.${depth ? ' Type a = 12 to save a variable. Paste several lines at once to preview them.' : ' Press = or Enter to save a line. Pick In depth for variables and sheets.'}</p>
      ${depth ? `
      <div class="calc-add">
        <input class="tool-input" data-role="label" type="text" maxlength="40" placeholder="Note (optional)" value="${esc(draft.calc.label)}" aria-label="Note for this line" list="oiCalcNoteList" autocomplete="off" />
        <button type="button" class="tool-btn primary" data-act="add">Add to sheet</button>
      </div>
      <datalist id="oiCalcNoteList">${noteLabels(calc).map((label) => `<option value="${esc(label)}"></option>`).join('')}</datalist>
      <div class="oi-calc-note-row">
        <div class="oi-calc-note-chips" data-role="noteChips"></div>
        <span class="oi-muted" data-role="notePreview"></span>
      </div>
      <p class="tool-error" data-role="error"${draft.calc.error ? '' : ' hidden'}>${esc(draft.calc.error)}</p>
      ${previewHtml}

      <div class="tool-head"><span>Variables</span>${calc.vars.length ? '<button type="button" class="mini-btn" data-act="copy-vars" title="Copy the variable table as CSV">Copy CSV</button>' : ''}</div>
      <ul class="calc-vars">${vars || '<li class="tool-empty">No variables. Type a = 12, then press Add.</li>'}</ul>
      ${cycle ? `<p class="tool-note warn oi-calc-cycle" role="status">${esc(cycleText(cycle))}</p>` : ''}

      <div class="tool-head"><span>Build plan</span><span>Per building: ${esc(fmtNum(plan.unit, 3))}</span></div>
      <div class="calc-plan">
        <div class="calc-build">
          <input type="range" data-role="buildRange" min="1" max="${Math.max(100, plan.count)}" step="1" value="${plan.count}" aria-label="How many buildings" />
          <input class="tool-input calc-build-num" data-role="buildNum" type="number" min="1" max="1000" step="1" value="${plan.count}" aria-label="Exact number of buildings" />
        </div>
        <div class="calc-chips">${planChips || '<span class="tool-note">Make a variable first. Then pick the costs below.</span>'}</div>
        <ul class="calc-plan-list">${planRows || '<li class="tool-empty">Pick the variables that hold a cost. For example a = pipes, b = rope.</li>'}</ul>
        <div class="calc-plan-total"><span data-role="planHead">Total for ${plan.count}</span><b data-role="planTotal">${esc(fmtNum(plan.total, 3))}</b></div>
        <div class="calc-plan-actions">
          <button type="button" class="mini-btn" data-act="copy-plan" title="Copy the build plan as plain text">Copy text</button>
          <button type="button" class="mini-btn" data-act="plan-csv" title="Copy the build plan as CSV (cost, unit, total)">Copy CSV</button>
          ${opts && opts.canList ? '<button type="button" class="tool-btn" data-act="plan-list">Send to a checklist</button>' : ''}
        </div>
        <div class="calc-add oi-calc-plan-save">
          <input class="tool-input" data-role="planName" type="text" maxlength="40" placeholder="Plan name" value="${esc(draft.calc.planName || '')}" aria-label="Build plan name" />
          <button type="button" class="tool-btn" data-act="save-plan">Save plan</button>
        </div>
        ${savedPlans ? `<ul class="saved-list calc-plans" aria-label="Saved build plans">${savedPlans}</ul>` : '<p class="tool-empty oi-calc-plan-empty">No saved plans yet.</p>'}
      </div>

      <div class="tool-head"><span>Sheet</span><span class="calc-head-btns">
        ${calc.undo && calc.undo.length ? '<button type="button" class="mini-btn" data-act="undo">Undo</button>' : ''}
        <button type="button" class="mini-btn" data-act="copy-sheet">Copy</button>
        <button type="button" class="mini-btn" data-act="copy-csv" title="Copy the sheet as CSV (expr, value, note)">Copy CSV</button>
        <button type="button" class="mini-btn" data-act="sheet-to-note" title="Send the sheet to Notes as a Markdown table">To Notes</button>
        <button type="button" class="mini-btn" data-act="clear">Clear</button>
      </span></div>
      <div class="oi-calc-line-search">
        <input class="tool-input" data-role="lineSearch" type="search" maxlength="60" placeholder="Search lines…" aria-label="Search lines on this sheet" value="${esc(draft.calc.lineFilter || '')}" />
        <span class="oi-muted" data-role="lineCount"></span>
      </div>
      <ul class="calc-lines">${entries || '<li class="tool-empty">No lines yet. Do the math, then add it.</li>'}${entries ? '<li class="tool-empty" data-role="lineEmpty" hidden>No lines match.</li>' : ''}</ul>
      ${totals ? `<div class="calc-totals"><div class="tool-head"><span>Total</span></div><ul>${totals}</ul></div>` : ''}

      <div class="calc-add">
        <input class="tool-input" data-role="sheetName" type="text" maxlength="40" placeholder="Sheet name" value="${esc(draft.calc.sheetName)}" aria-label="Sheet name" />
        <button type="button" class="tool-btn" data-act="save">Save sheet</button>
      </div>
      <div class="tool-head"><span>Saved sheets</span>${calc.sheets.length ? `<input class="tool-input calc-sheet-filter" data-role="sheetFilter" type="search" maxlength="40" placeholder="Search sheets…" aria-label="Search saved sheets" value="${esc(sheetFilter)}" />` : ''}</div>
      <ul class="saved-list calc-sheets">${sheets || `<li class="tool-empty" data-role="sheetEmpty"${sheetEmptyText ? '' : ' hidden'}>${esc(sheetEmptyText || 'No saved sheets.')}</li>`}</ul>

      <details class="calc-nest" data-role="gameNest"${calc.gameOpen ? ' open' : ''}>
        <summary><span>Game tools</span><span class="calc-nest-hint">stacks · enchant ladder</span></summary>
        <div class="calc-nest-body">
          <div class="game-row">
            <label>Stack size <input type="number" min="1" max="9999" data-role="stackSize" value="${calc.stackSize}" /></label>
            <label>Amount <input type="number" min="0" data-role="stackAmount" value="${calc.stackAmount}" /></label>
          </div>
          <p class="tool-note" data-role="stackOut">${stack ? `${stack.stacks} stacks + ${stack.rest} (${stack.size} per stack)` : 'Set a stack size.'}</p>

          <div class="tool-head"><span>Enchant ladder</span></div>
          <div class="calc-fields">
            <label class="calc-field">Make level <input type="number" min="1" max="200" data-role="enchantLevel" value="${need.level}" /></label>
            <label class="calc-field">Start level <input type="number" min="1" max="200" data-role="enchantFrom" value="${from}" /></label>
            <label class="calc-field wide">Books you have <input type="number" min="0" data-role="enchantHave" value="${haveCount}" /></label>
          </div>
          <p class="tool-note${need.level < from ? ' warn' : ''}" data-role="enchNeed">${needText}</p>
          <p class="tool-note" data-role="enchHaveOut">${haveText}</p>
          <p class="tool-note" data-role="enchLadderHead">${ladderHead}</p>
          <ol class="ench-ladder" data-role="enchLadder" aria-label="Highest levels you can make">${ladder}</ol>
          <div class="game-row">
            <label>Merge A <input type="number" min="1" max="200" data-role="enchantA" value="${calc.enchantA}" /></label>
            <label>Merge B <input type="number" min="1" max="200" data-role="enchantB" value="${calc.enchantB}" /></label>
          </div>
          <p class="tool-note" data-role="enchOut">Level ${ench.left} + level ${ench.right} → level ${ench.level}</p>
        </div>
      </details>` : `
      <div class="tool-head"><span>Lines</span><span class="calc-head-btns">
        ${store.undo && store.undo.length ? '<button type="button" class="mini-btn" data-act="undo">Undo</button>' : ''}
        <button type="button" class="mini-btn" data-act="copy-simple">Copy</button>
        <button type="button" class="mini-btn" data-act="clear">Clear</button>
      </span></div>
      <ul class="calc-lines">${entries || '<li class="tool-empty">No lines yet. Type a sum, then press = or Enter to save it.</li>'}</ul>`}
      <details class="calc-nest ov-base-conv" data-role="baseConv">
        <summary><span>Base converter</span><span class="calc-nest-hint">0x / 0b / 0o</span></summary>
        <div class="calc-nest-body">
          <label class="calc-field wide">Number <input class="tool-input" data-role="baseInput" type="text" spellcheck="false" autocomplete="off" placeholder="255 or 0xFF or 0b1010" aria-label="Number to convert" /></label>
          <p class="tool-note" data-role="baseOut">Accepts 255, 0xFF, 0b1010 or 0o17.</p>
        </div>
      </details>
      ${calcTape.length ? `<details class="calc-nest" open><summary><span>History tape</span><span class="calc-nest-hint">${calcTape.length} kept after Clear</span></summary><div class="calc-nest-body"><ul class="calc-tape">${calcTape.map((item, i) => `<li><button type="button" class="calc-tape-btn" data-tape="${i}" title="Put this expression back">${esc(item.expr)}</button><b>${esc(fmtNum(item.value))}</b></li>`).join('')}</ul></div></details>` : ''}`;
  }

  function bindCalc(host, calc, handlers) {
    const mutate = (action) => {
      const result = handlers && handlers.action ? handlers.action(action) : calcAction(calc, action);
      if (result && result.error) {
        draft.calc.error = result.error;
      } else {
        draft.calc.error = '';
      }
      if (result && result.ok) {
        if (action.action === 'add') {
          draft.calc.expr = '';
          draft.calc.result = null;
        }
      }
      return result;
    };
    const ensure = () => handlers && handlers.rerender ? handlers.rerender() : null;

    const input = host.querySelector('[data-role="expr"]');
    const out = host.querySelector('[data-role="out"]');
    const copyResult = host.querySelector('[data-act="copy-result"]');
    const suggest = host.querySelector('[data-role="calcSuggest"]');
    const label = host.querySelector('[data-role="label"]');
    const sheetName = host.querySelector('[data-role="sheetName"]');
    const exprError = host.querySelector('[data-role="exprError"]');
    const lineSearch = host.querySelector('[data-role="lineSearch"]');
    const lineCount = host.querySelector('[data-role="lineCount"]');
    const lineEmpty = host.querySelector('[data-role="lineEmpty"]');
    const noteChips = host.querySelector('[data-role="noteChips"]');
    const notePreviewEl = host.querySelector('[data-role="notePreview"]');
    const getDisplay = () => (calc.display && typeof calc.display === 'object' ? calc.display : { fraction: false, round: 0, copyMode: 'line' });

    const updateNoteHints = () => {
      if (!label) return;
      const scope = varScope(calc);
      const current = input.value.trim();
      const assign = calc.mode === 'simple' ? null : parseAssign(current);
      let draftValue = null;
      if (current && !assign) {
        const v = evalExpr(current, scope);
        draftValue = v === null ? null : v;
      }
      const prev = notePreview(calc.entries, label.value, draftValue);
      if (notePreviewEl) notePreviewEl.textContent = prev.text || '';
      if (noteChips) {
        const list = noteLabelSuggestions(noteLabels(calc), label.value);
        noteChips.innerHTML = '';
        list.forEach((name) => {
          const chip = document.createElement('button');
          chip.type = 'button';
          chip.className = 'oi-chip';
          chip.dataset.act = 'pick-label';
          chip.dataset.label = name;
          chip.textContent = name;
          chip.title = `Use note "${name}"`;
          noteChips.appendChild(chip);
        });
      }
    };
    if (noteChips) {
      noteChips.addEventListener('click', (event) => {
        const chip = event.target && event.target.closest ? event.target.closest('[data-act="pick-label"]') : null;
        if (!chip || !label) return;
        label.value = chip.dataset.label || '';
        draft.calc.label = label.value;
        updateNoteHints();
        label.focus();
      });
    }

    host.querySelectorAll('[data-act="calc-mode"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.mode === calc.mode) return;
        draft.calc.expr = '';
        draft.calc.result = null;
        draft.calc.preview = [];
        draft.calc.error = '';
        mutate({ action: 'calc-mode', mode: btn.dataset.mode });
        ensure();
      });
    });
    const gameNest = host.querySelector('[data-role="gameNest"]');
    if (gameNest) {
      gameNest.addEventListener('toggle', () => {
        if (calc.gameOpen === gameNest.open) return;
        mutate({ action: 'game-open', open: gameNest.open });
      });
    }

    const showValue = () => {
      const text = input.value;
      const assign = calc.mode === 'simple' ? null : parseAssign(text);
      const scope = varScope(calc);
      const value = assign ? evalExpr(assign.expr, scope) : evalExpr(text, scope);
      const display = getDisplay();
      draft.calc.expr = text;
      draft.calc.result = value;
      const empty = text.trim() === '';
      out.textContent = value === null ? (empty ? '0' : '—') : assign ? `${assign.name} = ${formatAnswer(assign.expr, value, display)}` : formatAnswer(text, value, display);
      out.classList.toggle('bad', value === null && !empty);
      out.classList.toggle('oi-calc-long', out.textContent.length > 14);
      if (exprError) {
        const bad = !empty && value === null;
        exprError.hidden = !bad;
        exprError.textContent = bad ? explainCalcError(assign ? assign.expr : text, scope) : '';
      }
      if (copyResult) {
        copyResult.disabled = value === null;
        copyResult.title = value === null ? 'Nothing to copy yet' : display.copyMode === 'answer' ? 'Copy the answer' : 'Copy the expression and answer';
      }
      if (suggest) {
        const base = window.OverlayOverhaul && typeof OverlayOverhaul.calcSuggestions === 'function' ? OverlayOverhaul.calcSuggestions(text) : [];
        const extra = typeof calcExtraSuggestions === 'function' ? calcExtraSuggestions(text) : [];
        const seen = new Set();
        const items = [];
        [...base, ...extra].forEach((item) => {
          if (!item || seen.has(item.name)) return;
          seen.add(item.name);
          items.push(item);
        });
        items.splice(6);
        suggest.innerHTML = '';
        suggest.hidden = !items.length;
        items.forEach((item) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'calc-suggest-item';
          b.innerHTML = `<b>${esc(item.name)}</b><span>${esc(item.signature)}</span>`;
          b.addEventListener('mousedown', (event) => {
            event.preventDefault();
            const replaced = text.replace(/([a-zA-Z][a-zA-Z0-9_]*)$/, item.insert);
            input.value = replaced;
            suggest.hidden = true;
            input.focus();
            const pos = replaced.length - 1;
            try {
              input.setSelectionRange(pos, pos);
            } catch (err) {
              /* optional */
            }
            showValue();
          });
          suggest.append(b);
        });
      }
      updateNoteHints();
    };

    const baseInput = host.querySelector('[data-role="baseInput"]');
    const baseOut = host.querySelector('[data-role="baseOut"]');
    if (baseInput && baseOut) {
      const showBase = () => {
        if (!baseInput.value.trim()) {
          baseOut.textContent = 'Accepts 255, 0xFF, 0b1010 or 0o17.';
          return;
        }
        const res = window.OverlayOverhaul && typeof OverlayOverhaul.baseConvertText === 'function' ? OverlayOverhaul.baseConvertText(baseInput.value) : { ok: false, error: 'Converter is not loaded.' };
        baseOut.textContent = res.ok
          ? `${res.bitCount || 0} bit${res.bitCount === 1 ? '' : 's'} · BIN ${res.bits || res.bin} · OCT ${res.oct} · DEC ${res.dec} · HEX ${res.hex}`
          : res.error || 'Could not convert.';
        baseOut.classList.toggle('warn', !res.ok);
      };
      baseInput.addEventListener('input', showBase);
      baseInput.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          input.value = baseInput.value;
          input.focus();
          showValue();
        }
      });
    }

    host.querySelectorAll('[data-tape]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = calcTape[Number(btn.dataset.tape)];
        if (!item) return;
        input.value = item.expr;
        input.focus();
        showValue();
      });
    });

    const commitSimple = () => {
      if (calc.mode !== 'simple' || !input.value.trim()) return false;
      showValue();
      if (draft.calc.result === null) return false;
      const savedExpr = input.value;
      const savedValue = draft.calc.result;
      const result = mutate({ action: 'add', expr: savedExpr });
      if (!result || !result.ok) return false;
      calcTape.unshift({ expr: savedExpr, value: savedValue });
      if (calcTape.length > 40) calcTape.length = 40;
      input.value = '';
      draft.calc.expr = '';
      draft.calc.result = null;
      out.textContent = '0';
      out.classList.remove('bad');
      out.classList.remove('oi-calc-long');
      if (copyResult) {
        copyResult.disabled = true;
        copyResult.title = 'Nothing to copy yet';
      }
      ensure();
      return true;
    };

    input.addEventListener('input', showValue);
    input.addEventListener('keydown', (event) => {
      if ((event.key === '(' || event.key === ')') && !event.ctrlKey && !event.metaKey && !event.altKey) {
        const start = input.selectionStart == null ? input.value.length : input.selectionStart;
        const end = input.selectionEnd == null ? start : input.selectionEnd;
        const res = parenKey(input.value, start, end, event.key);
        if (res.handled) {
          event.preventDefault();
          input.value = res.value;
          try {
            input.setSelectionRange(res.caret, res.caret);
          } catch (err) {
            /* optional */
          }
          showValue();
          return;
        }
      }
      if (event.key === 'Enter') {
        event.preventDefault();
        if (calc.mode === 'simple') {
          commitSimple();
          return;
        }
        const addBtn = host.querySelector('[data-act="add"]');
        if (addBtn) addBtn.click();
      }
    });
    input.addEventListener('paste', (event) => {
      const raw = event.clipboardData ? event.clipboardData.getData('text') : '';
      if (!raw || !/\r?\n/.test(raw.trim())) return;
      if (calc.mode === 'simple') return;
      event.preventDefault();
      const lines = raw
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const clean = line.replace(/^[·•*\s]+/, '').replace(/\s*=\s*$/, '');
          const parts = clean.split('=');
          return parts.length === 2 && !/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(parts[0].trim()) ? parts[0].trim() : clean;
        })
        .filter(Boolean)
        .slice(0, 80);
      if (!lines.length) return;
      const scope = varScope(calc);
      draft.calc.preview = lines.map((line) => {
        const text = line.slice(0, 120);
        const assign = parseAssign(text);
        const value = assign ? evalExpr(assign.expr, scope) : evalExpr(text, scope);
        if (assign && value !== null) scope[assign.name] = value;
        return { expr: text, value, ok: value !== null, assign: assign ? assign.name : '' };
      });
      draft.calc.error = '';
      input.value = '';
      showValue();
      ensure();
    });
    if (label) {
      label.addEventListener('input', () => {
        draft.calc.label = label.value;
        updateNoteHints();
      });
    }
    if (sheetName) {
      sheetName.addEventListener('input', () => {
        draft.calc.sheetName = sheetName.value;
      });
    }
    const planName = host.querySelector('[data-role="planName"]');
    if (planName) {
      planName.addEventListener('input', () => {
        draft.calc.planName = planName.value;
      });
    }

    host.querySelectorAll('[data-key]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = btn.dataset.key;
        if (act === 'clear') input.value = '';
        else if (act === 'back') input.value = input.value.slice(0, -1);
        else if (act === 'equals') {
          if (!commitSimple()) showValue();
          return;
        } else if (act === 'ins:(') {
          const start = input.selectionStart == null ? input.value.length : input.selectionStart;
          const end = input.selectionEnd == null ? start : input.selectionEnd;
          const ins = insertParenAt(input.value, start, end);
          input.value = ins.value;
          try {
            input.setSelectionRange(ins.caret, ins.caret);
          } catch (err) {
            /* optional */
          }
        } else if (act.startsWith('ins:')) input.value += act.slice(4);
        input.focus();
        showValue();
      });
    });

    const addBtn = host.querySelector('[data-act="add"]');
    if (addBtn) {
      addBtn.addEventListener('click', () => {
        const expr = input.value;
        showValue();
        const tapeValue = draft.calc.result;
        const result = mutate({ action: 'add', expr, label: label ? label.value : '' });
        if (result && result.ok) {
          calcTape.unshift({ expr, value: tapeValue });
          if (calcTape.length > 40) calcTape.length = 40;
          ensure();
        }
        else if (result && result.error) {
          const error = host.querySelector('[data-role="error"]');
          if (error) {
            error.hidden = false;
            error.textContent = result.error;
          }
        }
      });
    }
    const clearBtn = host.querySelector('[data-act="clear"]');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        mutate({ action: 'clear' });
        ensure();
      });
    }
    const undoBtn = host.querySelector('[data-act="undo"]');
    if (undoBtn) {
      undoBtn.addEventListener('click', () => {
        mutate({ action: 'undo' });
        ensure();
      });
    }
    const flash = (btn, text) => {
      if (!btn) return;
      const old = btn.textContent;
      btn.textContent = text;
      setTimeout(() => {
        btn.textContent = old;
      }, 1200);
    };
    if (copyResult) {
      copyResult.addEventListener('click', (event) => {
        const value = draft.calc.result;
        if (value === null || value === undefined || !input.value.trim()) return;
        const expr = input.value.trim();
        const display = getDisplay();
        const assign = calc.mode === 'simple' ? null : parseAssign(expr);
        const answer = assign ? `${assign.name} = ${formatAnswer(assign.expr, value, display)}` : formatAnswer(expr, value, display);
        const text = assign || display.copyMode === 'answer' ? answer : `${expr} = ${answer}`;
        copyText(text).then((ok) => {
          flash(event.currentTarget, ok ? 'Copied' : 'Copy');
        });
      });
    }
    const copyVars = host.querySelector('[data-act="copy-vars"]');
    if (copyVars) {
      copyVars.addEventListener('click', (event) => {
        const scope = varScope(calc);
        const rows = calc.vars.map((item) => ({ name: item.name, value: scope[item.name] === undefined ? '' : scope[item.name] }));
        const csv = window.OverlayOverhaul && typeof window.OverlayOverhaul.variablesCsv === 'function'
          ? window.OverlayOverhaul.variablesCsv(rows)
          : ['name,value', ...rows.map((row) => `${row.name},${row.value}`)].join('\n');
        copyText(csv).then((ok) => {
          flash(event.currentTarget, ok ? 'Copied' : 'Copy CSV');
          const ui = window.OverlayOverhaulUI;
          if (ok && ui && typeof ui.toast === 'function') ui.toast('Variables copied as CSV.', 'good');
        });
      });
    }
    const sheetFilterInput = host.querySelector('[data-role="sheetFilter"]');
    if (sheetFilterInput) {
      sheetFilterInput.addEventListener('input', () => {
        sheetFilter = sheetFilterInput.value.slice(0, 40);
        const q = sheetFilter.trim().toLowerCase();
        let shownCount = 0;
        host.querySelectorAll('.saved-row[data-sheet]').forEach((row) => {
          const hay = String(row.dataset.hay || row.dataset.sheet || '').toLowerCase();
          const hit = !q || hay.includes(q);
          row.hidden = !hit;
          if (hit) shownCount += 1;
        });
        const none = host.querySelector('[data-role="sheetEmpty"]');
        if (none) {
          none.hidden = shownCount > 0 || !calc.sheets.length;
          if (calc.sheets.length && !shownCount) none.textContent = `No sheets match "${sheetFilter.trim()}".`;
        }
      });
    }
    const copySheet = host.querySelector('[data-act="copy-sheet"]');
    if (copySheet) {
      copySheet.addEventListener('click', (event) => {
        copyText(sheetText(calc, getDisplay())).then((ok) => {
          flash(event.currentTarget, ok ? 'Copied' : 'Copy');
        });
      });
    }
    const copySimple = host.querySelector('[data-act="copy-simple"]');
    if (copySimple) {
      copySimple.addEventListener('click', (event) => {
        const lines = (calc.simple && calc.simple.entries ? calc.simple.entries : [])
          .map((entry) => `${entry.expr} = ${formatAnswer(entry.expr, entry.value, getDisplay())}`)
          .reverse();
        copyText(lines.join('\n')).then((ok) => flash(event.currentTarget, ok ? 'Copied' : 'Copy'));
      });
    }
    const copyCsvBtn = host.querySelector('[data-act="copy-csv"]');
    if (copyCsvBtn) {
      copyCsvBtn.addEventListener('click', (event) => {
        copyText(sheetCsv(calc)).then((ok) => flash(event.currentTarget, ok ? 'Copied' : 'Copy CSV'));
      });
    }
    const sheetToNote = host.querySelector('[data-act="sheet-to-note"]');
    if (sheetToNote) {
      sheetToNote.addEventListener('click', async (event) => {
        const md = sheetMarkdown(calc);
        const makeNote = typeof window.createNote === 'function' ? window.createNote : null;
        if (!makeNote) {
          const ok = await copyText(md);
          flash(event.currentTarget, ok ? 'Copied' : 'To Notes');
          if (ok) toast('Markdown copied — paste it into a note.', 'good');
          return;
        }
        const note = makeNote(null);
        if (!note) return;
        const id = C.uid ? C.uid() : `b_${Date.now().toString(36)}`;
        note.blocks = [{ id, type: 'text', text: md, htmlOk: false, size: md.length }];
        note.title = 'Calc sheet';
        if (typeof window.noteTouch === 'function') window.noteTouch(note);
        if (typeof window.save === 'function') window.save();
        if (typeof window.renderNotes === 'function') window.renderNotes();
        flash(event.currentTarget, 'Sent to Notes');
        toast('Sheet sent to Notes.', 'good');
      });
    }
    host.querySelectorAll('[data-act="copy-total"]').forEach((btn) => {
      btn.addEventListener('click', (event) => {
        const text = `${btn.dataset.label}: ${btn.dataset.total}`;
        copyText(text).then((ok) => flash(event.currentTarget, ok ? '✓' : '⧉'));
      });
    });
    const addPreview = host.querySelector('[data-act="add-preview"]');
    if (addPreview) {
      addPreview.addEventListener('click', () => {
        const preview = draft.calc.preview || [];
        const result = mutate({
          action: 'add-lines',
          lines: preview.map((item) => ({ expr: item.expr })),
          label: label ? label.value : '',
        });
        draft.calc.preview = [];
        if (result && result.ok) draft.calc.error = result.bad ? `${result.bad} line(s) could not be read. ${result.added} added.` : '';
        else draft.calc.error = (result && result.error) || 'No line could be added.';
        ensure();
      });
    }
    const cancelPreview = host.querySelector('[data-act="cancel-preview"]');
    if (cancelPreview) {
      cancelPreview.addEventListener('click', () => {
        draft.calc.preview = [];
        draft.calc.error = '';
        ensure();
      });
    }
    host.querySelectorAll('[data-act="line-edit"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const line = host.querySelector(`.calc-line[data-id="${btn.dataset.id}"]`);
        if (!line || line.classList.contains('editing')) return;
        const editStore = calc.mode === 'simple' ? calc.simple || { entries: [] } : calc;
        const entry = (editStore.entries || []).find((item) => item.id === btn.dataset.id);
        if (!entry) return;
        line.classList.add('editing');
        const main = line.querySelector('.calc-line-main');
        main.innerHTML = '';
        const form = document.createElement('form');
        form.className = 'calc-edit';
        const editInput = document.createElement('input');
        editInput.className = 'calc-input';
        editInput.type = 'text';
        editInput.maxLength = 120;
        editInput.spellcheck = false;
        editInput.autocomplete = 'off';
        editInput.value = entry.expr;
        editInput.setAttribute('aria-label', 'Edit expression');
        const saveEdit = document.createElement('button');
        saveEdit.type = 'submit';
        saveEdit.className = 'mini-btn';
        saveEdit.textContent = 'Save';
        const cancelEdit = document.createElement('button');
        cancelEdit.type = 'button';
        cancelEdit.className = 'mini-btn';
        cancelEdit.textContent = 'Cancel';
        form.append(editInput, saveEdit, cancelEdit);
        main.append(form);
        editInput.focus();
        editInput.select();
        cancelEdit.addEventListener('click', () => ensure());
        form.addEventListener('submit', (event) => {
          event.preventDefault();
          mutate({ action: 'edit', id: entry.id, expr: editInput.value });
          ensure();
        });
      });
    });
    host.querySelectorAll('[data-act="remove"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        mutate({ action: 'remove', id: btn.dataset.id });
        ensure();
      });
    });
    const saveBtn = host.querySelector('[data-act="save"]');
    if (saveBtn) {
      saveBtn.addEventListener('click', () => {
        const result = mutate({ action: 'save', name: (sheetName && sheetName.value) || draft.calc.sheetName });
        if (result && result.ok) {
          draft.calc.sheetName = '';
          ensure();
        }
      });
    }
    host.querySelectorAll('[data-act="load-sheet"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const result = mutate({ action: 'load', id: btn.dataset.id });
        if (result && result.ok) ensure();
      });
    });
    host.querySelectorAll('[data-act="del-sheet"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sheet = calc.sheets.find((item) => item.id === btn.dataset.id);
        if (needsDeleteConfirm(sheet)) {
          const ask = typeof window.confirm === 'function' ? window.confirm : () => true;
          if (!ask(deleteConfirmText(sheet))) return;
        }
        mutate({ action: 'delete-saved', id: btn.dataset.id });
        ensure();
      });
    });
    host.querySelectorAll('[data-act="use-var"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const name = btn.dataset.name || '';
        if (!name) return;
        const glued = /[0-9a-zA-Z_)]$/.test(input.value.trim());
        input.value = `${input.value}${glued ? '*' : ''}${name}`;
        input.focus();
        showValue();
      });
    });
    host.querySelectorAll('[data-act="del-var"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        mutate({ action: 'delvar', name: btn.dataset.name });
        ensure();
      });
    });
    host.querySelectorAll('.calc-var-row').forEach((row) => {
      const old = row.dataset.name;
      const nameEl = row.querySelector('[data-role="varName"]');
      const exprEl = row.querySelector('[data-role="varExpr"]');
      const commit = () => {
        const result = mutate({ action: 'patch-var', name: old, next: nameEl.value, expr: exprEl.value });
        if (result && result.ok) {
          ensure();
          return;
        }
        const item = calc.vars.find((entry) => entry.name === old);
        if (item) {
          nameEl.value = item.name;
          exprEl.value = item.expr;
        }
        const error = host.querySelector('[data-role="error"]');
        if (error && result && result.error) {
          error.hidden = false;
          error.textContent = result.error;
        }
      };
      nameEl.addEventListener('change', commit);
      exprEl.addEventListener('change', commit);
    });

    const stackSize = host.querySelector('[data-role="stackSize"]');
    const stackAmount = host.querySelector('[data-role="stackAmount"]');
    const stackOut = host.querySelector('[data-role="stackOut"]');
    const updateStack = () => {
      const size = clamp(Math.floor(num(stackSize.value, 64)), 1, 9999);
      const amount = Math.max(0, Math.floor(num(stackAmount.value, 0)));
      const parts = stackParts(amount, size);
      stackOut.textContent = parts ? `${parts.stacks} stacks + ${parts.rest} (${parts.size} per stack)` : 'Set a stack size.';
    };
    if (stackSize && stackAmount && stackOut) {
      stackSize.addEventListener('input', updateStack);
      stackAmount.addEventListener('input', updateStack);
      const saveStack = () => mutate({ action: 'patch', fields: { stackSize: stackSize.value, stackAmount: stackAmount.value } });
      stackSize.addEventListener('change', saveStack);
      stackAmount.addEventListener('change', saveStack);
    }

    const enchantA = host.querySelector('[data-role="enchantA"]');
    const enchantB = host.querySelector('[data-role="enchantB"]');
    const enchOut = host.querySelector('[data-role="enchOut"]');
    const updateEnchant = () => {
      const combo = enchantCombine(enchantA.value, enchantB.value);
      enchOut.textContent = `Level ${combo.left} + level ${combo.right} → level ${combo.level}`;
    };
    if (enchantA && enchantB && enchOut) {
      enchantA.addEventListener('input', updateEnchant);
      enchantB.addEventListener('input', updateEnchant);
      [enchantA, enchantB].forEach((el) => {
        el.addEventListener('change', () => {
          mutate({ action: 'patch', fields: { enchantA: enchantA.value, enchantB: enchantB.value } });
        });
      });
    }

    const enchLevel = host.querySelector('[data-role="enchantLevel"]');
    const enchFrom = host.querySelector('[data-role="enchantFrom"]');
    const enchHave = host.querySelector('[data-role="enchantHave"]');
    const enchNeed = host.querySelector('[data-role="enchNeed"]');
    const enchHaveOut = host.querySelector('[data-role="enchHaveOut"]');
    const enchLadder = host.querySelector('[data-role="enchLadder"]');
    const enchLadderHead = host.querySelector('[data-role="enchLadderHead"]');
    const updateTotals = () => {
      const from = clamp(Math.floor(num(enchFrom.value, 1)), 1, ENCHANT_MAX);
      const target = enchantNeeded(enchLevel.value, from);
      const have = Math.max(0, Math.floor(num(enchHave.value, 0)));
      const made = target.count ? Math.floor(have / target.count) : 0;
      const spare = made > 0 ? have % target.count : have;
      const ladder = enchantLadder(spare, from);
      if (enchNeed) enchNeed.classList.toggle('warn', target.level < from);
      if (enchNeed) enchNeed.textContent =
        target.level === from
          ? `Level ${from} needs no merge: 1 level ${from} book.`
          : target.level < from
          ? `Level ${target.level} is below your start level ${from}.`
          : `Level ${target.level} from level ${from}: 2^${target.steps} = ${fmtNum(target.count)} level ${from} books.`;
      if (enchHaveOut) enchHaveOut.textContent =
        have < 1
          ? `Type how many level ${from} books you have.`
          : target.level < from
          ? `These books are already above level ${target.level}.`
          : made > 0
          ? `You can make ${made} × level ${target.level}${spare ? `, with ${spare} level ${from} left over` : ' and use every book'}.`
          : `You need ${fmtNum(target.count - have)} more level ${from} book${target.count - have === 1 ? '' : 's'}.`;
      if (enchLadderHead) {
        enchLadderHead.textContent = spare > 0 ? `Excess: ${fmtNum(spare)} level ${from} book${spare === 1 ? '' : 's'} makes up to level ${ladder.level}.` : 'No books left over yet.';
      }
      if (enchLadder) {
        enchLadder.innerHTML = ladder.rows
          .slice(0, 12)
          .map((row) => `<li><span>LEVEL ${row.level}</span><b>${row.books}</b></li>`)
          .join('');
      }
    };
    [enchLevel, enchFrom, enchHave].forEach((el) => {
      if (!el) return;
      el.addEventListener('input', updateTotals);
      el.addEventListener('change', () => {
        mutate({
          action: 'patch',
          fields: { enchantLevel: enchLevel.value, enchantFrom: enchFrom.value, enchantHave: enchHave.value },
        });
      });
    });

    const buildRange = host.querySelector('[data-role="buildRange"]');
    const buildNum = host.querySelector('[data-role="buildNum"]');
    const planTotal = host.querySelector('[data-role="planTotal"]');
    const planHead = host.querySelector('[data-role="planHead"]');
    const planCounts = host.querySelectorAll('.calc-plan-count');
    const planOuts = host.querySelectorAll('.calc-plan-list [data-out]');
    const updatePlan = () => {
      const count = clamp(Math.floor(num(buildNum.value, 1)), 1, 1000);
      const live = varScope(calc);
      let total = 0;
      planCounts.forEach((el) => {
        el.textContent = String(count);
      });
      planOuts.forEach((el) => {
        const unit = live[el.dataset.out];
        const value = Number.isFinite(unit) ? unit * count : 0;
        total += value;
        el.textContent = fmtNum(value, 3);
      });
      if (planHead) planHead.textContent = `Total for ${count}`;
      if (planTotal) planTotal.textContent = fmtNum(total, 3);
    };
    if (buildRange && buildNum) {
      buildRange.addEventListener('input', () => {
        buildNum.value = buildRange.value;
        updatePlan();
      });
      buildRange.addEventListener('change', () => {
        mutate({ action: 'build-count', count: buildNum.value });
      });
      buildNum.addEventListener('input', () => {
        const count = clamp(Math.floor(num(buildNum.value, 1)), 1, 1000);
        if (count > Number(buildRange.max)) buildRange.max = String(count);
        buildRange.value = String(count);
        updatePlan();
      });
      buildNum.addEventListener('change', () => {
        mutate({ action: 'build-count', count: buildNum.value });
      });
    }
    host.querySelectorAll('[data-act="toggle-cost"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        mutate({ action: 'toggle-cost', name: btn.dataset.name });
        ensure();
      });
    });
    const planBtn = host.querySelector('[data-act="plan-list"]');
    if (planBtn && handlers && handlers.toList) {
      planBtn.addEventListener('click', () => {
        const result = handlers.toList(buildPlan(calc));
        if (result && result.error) {
          draft.calc.error = result.error;
          ensure();
          return;
        }
        planBtn.textContent = 'Sent to checklist';
        setTimeout(() => {
          if (planBtn.isConnected) planBtn.textContent = 'Send to a checklist';
        }, 1200);
      });
    }

    /* ---------- 2.23: line search, display options, saved plans ---------- */
    const applyLineFilter = () => {
      const q = String(draft.calc.lineFilter || '').trim().toLowerCase();
      const map = new Map((calc.entries || []).map((entry) => [entry.id, entry]));
      let shown = 0;
      let total = 0;
      host.querySelectorAll('.calc-line').forEach((row) => {
        const entry = map.get(row.dataset.id);
        if (entry) total += 1;
        const hit = !q || (entry ? lineMatches(entry, q) : true);
        row.hidden = !hit;
        if (hit) shown += 1;
      });
      if (lineCount) lineCount.textContent = q ? `${shown} of ${total} line${total === 1 ? '' : 's'}` : '';
      if (lineEmpty) lineEmpty.hidden = !(q && shown === 0 && total > 0);
    };
    if (lineSearch) {
      lineSearch.addEventListener('input', () => {
        draft.calc.lineFilter = lineSearch.value.slice(0, 60);
        applyLineFilter();
      });
    }
    applyLineFilter();

    const fracToggle = host.querySelector('[data-role="fracToggle"]');
    if (fracToggle) {
      fracToggle.addEventListener('change', () => {
        mutate({ action: 'display', fields: { fraction: fracToggle.checked } });
        ensure();
      });
    }
    const roundSel = host.querySelector('[data-role="roundSel"]');
    if (roundSel) {
      roundSel.addEventListener('change', () => {
        mutate({ action: 'display', fields: { round: roundSel.value } });
        ensure();
      });
    }
    const copyModeSel = host.querySelector('[data-role="copyModeSel"]');
    if (copyModeSel) {
      copyModeSel.addEventListener('change', () => {
        mutate({ action: 'display', fields: { copyMode: copyModeSel.value } });
        ensure();
      });
    }

    const savePlanBtn = host.querySelector('[data-act="save-plan"]');
    if (savePlanBtn) {
      savePlanBtn.addEventListener('click', () => {
        const result = mutate({ action: 'save-plan', name: (planName && planName.value) || draft.calc.planName });
        if (result && result.ok) {
          draft.calc.planName = '';
          ensure();
        }
      });
    }
    host.querySelectorAll('[data-act="load-plan"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const result = mutate({ action: 'load-plan', id: btn.dataset.id });
        if (result && result.ok) ensure();
      });
    });
    host.querySelectorAll('[data-act="del-plan"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        mutate({ action: 'delete-plan', id: btn.dataset.id });
        ensure();
      });
    });
    const copyPlan = host.querySelector('[data-act="copy-plan"]');
    if (copyPlan) {
      copyPlan.addEventListener('click', (event) => {
        copyText(planText(buildPlan(calc))).then((ok) => flash(event.currentTarget, ok ? 'Copied' : 'Copy text'));
      });
    }
    const planCsvBtn = host.querySelector('[data-act="plan-csv"]');
    if (planCsvBtn) {
      planCsvBtn.addEventListener('click', (event) => {
        copyText(planCsv(buildPlan(calc))).then((ok) => flash(event.currentTarget, ok ? 'Copied' : 'Copy CSV'));
      });
    }

    /* The main Calc panel keeps the binding so Alt+M can toggle the mode. */
    if (host.id === 'calcBody') calcBinding = { host, calc, handlers };
    if (input.value.trim()) showValue();
    else updateNoteHints();
  }

  /* Alt+M flips between Simple and In depth while the Calc tab is open. */
  function onCalcKeydown(event) {
    if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.repeat) return;
    if (String(event.key || '').toLowerCase() !== 'm') return;
    if (!calcBinding) return;
    const panel = document.getElementById('panel-calc');
    if (!panel || panel.hidden) return;
    if (document.querySelector('.nt-back, .palette-backdrop:not([hidden])')) return;
    event.preventDefault();
    const { calc, handlers } = calcBinding;
    const next = calc.mode === 'simple' ? 'depth' : 'simple';
    draft.calc.expr = '';
    draft.calc.result = null;
    draft.calc.preview = [];
    draft.calc.error = '';
    const result = handlers && handlers.action ? handlers.action({ action: 'calc-mode', mode: next }) : calcAction(calc, { action: 'calc-mode', mode: next });
    if (result && result.error) draft.calc.error = result.error;
    if (handlers && handlers.rerender) handlers.rerender();
    const ui = window.OverlayOverhaulUI;
    if (ui && typeof ui.toast === 'function') ui.toast(next === 'simple' ? 'Simple mode.' : 'In depth mode.', '');
  }
  if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('keydown', onCalcKeydown);

  function renderCalc(host, calc, handlers) {
    if (!host) return;
    if (!draft.calc.noteInit) {
      draft.calc.label = calc.note || '';
      draft.calc.noteInit = true;
    }
    host.innerHTML = calcHtml(calc, { canList: Boolean(handlers && handlers.toList) });
    bindCalc(host, calc, handlers);
  }

  Object.assign(window.Tools, { calcHtml, renderCalc });
})();
