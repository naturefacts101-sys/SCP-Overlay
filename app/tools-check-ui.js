'use strict';

/* Checklist UI and the saved lists view. */

(function () {
  const C = window.ToolsCore;
  const { esc, fmtNum, copyText, ZONE_COLORS, ZONE_LABELS, ZONE_HEX, isHexColor, zoneCss, zoneClass, rawDoneOn, activeList, findNode, rawMaterials, checkAction, CHECK_TEMPLATES, checkProgress, filterCheckLists, checklistMarkdown, dueLabel } = C;
  const draft = { check: { open: {}, addChild: null, error: '', itemDraft: '', lastSavedId: null } };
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
    const lists = check.lists || [];
    if (!lists.length) return '';
    const shown = filterCheckLists(check, listFilter);
    if (lists.length >= LIST_PICKER_AT) {
      const current = activeList(check);
      const options = shown
        .map((list) => `<option value="${esc(list.id)}"${current && list.id === current.id ? ' selected' : ''}>${list.kind === 'tree' ? '⛓ ' : '☑ '}${esc(list.title || 'Untitled')} (${listCount(list)})</option>`)
        .join('');
      return `<select class="tool-select chk-list-select" data-role="listSelect" aria-label="Open list" title="Open a list">${options || '<option value="">No list matches</option>'}</select>`;
    }
    return `<div class="chk-tabs">${shown.map((item) => listTabHtml(item, check.active)).join('') || '<span class="tool-note">No list matches that filter.</span>'}</div>`;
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
    </div>`;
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
    return `
      <div class="chk-raw">
        <div class="tool-head"><span>Raw materials</span><span class="chk-raw-totals" title="${esc(totalsText)}">${esc(totalsText)}</span></div>
        <ul>${raw
          .map(
            (item) => `<li>
              <button type="button" class="chk-box${rawDoneOn(list, item.name) ? ' on' : ''}" data-act="toggle-raw" data-name="${esc(item.name)}">${rawDoneOn(list, item.name) ? '✓' : ''}</button>
              <span class="${rawDoneOn(list, item.name) ? 'done' : ''}">${esc(item.name)}</span>
              <b>${esc(fmtNum(item.total, 2))}</b>
            </li>`
          )
          .join('')}</ul>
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
    if (!list) {
      return `
        <div class="chk">
          ${listBarHtml(check)}
          <p class="tool-empty">No lists yet. Make a checklist or a crafting tree.</p>
        </div>`;
    }
    const done = list.items.filter((item) => item.done).length;
    const total = list.items.length;
    const pct = total ? Math.round((done / total) * 100) : 0;
    const zoneOf = (zoneId) => list.zones.find((zone) => zone.id === zoneId) || null;
    const itemRow = (item) => {
      const badge = dueLabel(item.due, item.done);
      return `<li class="chk-item${item.done ? ' done' : ''}" data-role="chkItem" data-id="${esc(item.id)}" draggable="true" title="Drag this item to another zone">
              <button type="button" class="chk-box${item.done ? ' on' : ''}" data-act="toggle-item" data-id="${esc(item.id)}" aria-pressed="${item.done}" aria-label="Mark ${esc(item.text)} done">${item.done ? '✓' : ''}</button>
              <span class="chk-item-text">${esc(item.text)}</span>
              ${badge ? `<span class="chk-due-badge${badge === 'Overdue' ? ' overdue' : badge === 'Today' ? ' today' : ''}">${esc(badge)}</span>` : ''}
              <input class="chk-due-input" data-act="set-due" data-id="${esc(item.id)}" type="date" value="${esc(item.due || '')}" title="Due date" aria-label="Due date for ${esc(item.text)}" />
              <span class="chk-row-tools">
                <button type="button" class="chk-mini" data-act="reorder-item" data-dir="up" data-id="${esc(item.id)}" title="Move item up" aria-label="Move item up">↑</button>
                <button type="button" class="chk-mini" data-act="reorder-item" data-dir="down" data-id="${esc(item.id)}" title="Move item down" aria-label="Move item down">↓</button>
                <button type="button" class="chk-mini" data-act="cycle-zone" data-id="${esc(item.id)}" title="Move item to the next zone" aria-label="Move item to the next zone">⇄</button>
                <button type="button" class="chk-mini" data-act="duplicate-item" data-id="${esc(item.id)}" title="Duplicate item" aria-label="Duplicate item">⧉</button>
                <button type="button" class="chk-mini danger" data-act="del-item" data-id="${esc(item.id)}" title="Remove item">×</button>
              </span>
            </li>`;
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
            : `<ul class="chk-items" data-role="zoneDropList" data-zone-id="${esc(zone.id)}">${items.map(itemRow).join('') || '<li class="tool-empty">No items in this zone yet.</li>'}</ul>
          ${addForm(zone.id)}`}
        </section>`;
      })
      .join('');
    const itemsFirst = list.order === 'items-first';
    const looseBlock = `
      <ul class="chk-items" data-role="zoneDropZone" data-zone-id="">${loose.map(itemRow).join('') || '<li class="tool-empty">No items outside the zones.</li>'}</ul>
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
    const simple = `
      <div class="chk-meter" role="progressbar" aria-valuemin="0" aria-valuemax="${list.items.length}" aria-valuenow="${done}" aria-label="Items done"><span style="width:${list.items.length ? pct : 0}%"></span></div>
      <div class="chk-meter-text">${done} of ${list.items.length} done · ${pct}%</div>
      ${itemsFirst ? `${looseBlock}${zoneBar}${zonesBlock}` : `${zoneBar}${zonesBlock}${looseBlock}`}`;

    const open = draft.check.open;
    const tree = `
      <div class="chk-targets">
        ${list.nodes.map((node) => nodeHtml(node, list, 0, open, draft.check.addChild)).join('') || '<p class="tool-empty">No targets yet. Add the thing you want to craft.</p>'}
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

    return `
      <div class="chk">
        ${listBarHtml(check)}
        <div class="chk-doc">
          <input class="chk-title" data-role="title" type="text" maxlength="60" value="${esc(list.title)}" aria-label="List title" />
          <input class="chk-header" data-role="header" type="text" maxlength="80" placeholder="Header (site, project, goal)" value="${esc(list.header)}" aria-label="List header" />
          <textarea class="chk-note" data-role="note" maxlength="500" rows="2" placeholder="Notes" aria-label="List notes">${esc(list.note)}</textarea>
          ${draft.check.error || (opts && opts.canOpenSaved && draft.check.lastSavedId)
            ? `<div class="chk-status" data-role="checkStatus">${esc(draft.check.error)}${opts && opts.canOpenSaved && draft.check.lastSavedId ? ` <button type="button" class="mini-btn" data-act="clean-open" data-id="${esc(draft.check.lastSavedId)}">Open saved list</button>` : ''}</div>`
            : ''}
          ${list.kind === 'simple' ? simple : tree}
          <details class="chk-bulk">
            <summary>Paste several items</summary>
            <textarea class="tool-input" data-role="bulkText" rows="3" maxlength="4000" placeholder="One item per line"></textarea>
            <button type="button" class="tool-btn" data-act="bulk-add">Add lines</button>
          </details>
          <div class="chk-actions">
            <button type="button" class="tool-btn primary" data-act="save-clean">Save to saved lists</button>
            <button type="button" class="tool-btn" data-act="save-copy">Save a copy</button>
            <button type="button" class="tool-btn" data-act="duplicate">Duplicate</button>
            <button type="button" class="tool-btn" data-act="export-md">Copy Markdown</button>
            <button type="button" class="tool-btn danger" data-act="del-list">Delete list</button>
          </div>
        </div>
        <details class="chk-saved"${check.saved.length ? '' : ' hidden'}>
          <summary>Saved copies (${check.saved.length})</summary>
          <ul class="saved-list">${copies}</ul>
        </details>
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
        if (!window.confirm(`Delete "${list.title || 'this list'}" and its ${listCount(list)} items?`)) return;
      }
      mutate({ action: 'del-list' });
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

  function cleanDoneOf(check, saved) {
    const map = (check.cleanDone && check.cleanDone[saved.id]) || null;
    return (item) => (map && typeof map[item.id] === 'boolean' ? map[item.id] : Boolean(item.done));
  }

  function cleanTick(savedId, item, done) {
    return `<li class="chk-item${done ? ' done' : ''}">
      <button type="button" class="chk-box${done ? ' on' : ''}" data-act="toggle-clean" data-saved="${esc(savedId)}" data-id="${esc(item.id)}" aria-pressed="${done}" aria-label="Mark ${esc(item.text)} done">${done ? '✓' : ''}</button>
      <span>${esc(item.text)}</span>
    </li>`;
  }

  function cleanTree(nodes, depth = 0) {
    return (nodes || [])
      .map(
        (node) =>
          `<div class="chk-read-node" style="--depth:${depth}"><span>${esc(node.name)}</span><b>× ${esc(fmtNum(node.qty))}</b></div>${cleanTree(node.kids, depth + 1)}`
      )
      .join('');
  }

  function savedCheckHtml(check) {
    const saved = Array.isArray(check.saved) ? check.saved : [];
    if (!saved.length) {
      return `<div class="chk"><p class="tool-empty">No saved lists yet. Open a checklist and press Save to saved lists.</p></div>`;
    }
    const open = saved.find((snapshot) => snapshot.id === check.cleanOpen) || null;
    if (!open) {
      const rows = saved
        .map((snapshot) => {
          const list = snapshot.list;
          const items = list.items || [];
          const doneOf = cleanDoneOf(check, snapshot);
          const done = items.filter(doneOf).length;
          const savedTitle = list.title || snapshot.name;
          return `<li class="saved-row">
            <span class="saved-name" title="${esc(savedTitle)}">${esc(savedTitle)}</span>
            <span class="saved-meta">${done}/${items.length}</span>
            <button type="button" class="mini-btn" data-act="clean-open" data-id="${esc(snapshot.id)}">Open</button>
            <button type="button" class="chk-mini danger" data-act="del-clean" data-id="${esc(snapshot.id)}" title="Delete saved list">×</button>
          </li>`;
        })
        .join('');
      return `<div class="chk">
        <div class="tool-head"><span>Saved lists</span><span>${saved.length}</span></div>
        <ul class="saved-list">${rows}</ul>
        <p class="tool-note">Saved lists are clean: they keep their header, zones, colours and notes. Only the tick boxes work.</p>
      </div>`;
    }
    const list = open.list;
    const doneOf = cleanDoneOf(check, open);
    const items = list.items || [];
    const done = items.filter(doneOf).length;
    const zones = list.zones || [];
    let bodyHtml = '';
    if (list.kind === 'tree') {
      bodyHtml = `<div class="chk-targets">${cleanTree(list.nodes) || '<p class="tool-empty">No targets in this tree.</p>'}</div>`;
      const raw = rawMaterials(list.nodes || []);
      if (raw.length) {
        bodyHtml += `<div class="chk-raw"><div class="tool-head"><span>Raw materials</span></div><ul>${raw
          .map((row) => `<li><span>${esc(row.name)}</span><b>${esc(fmtNum(row.total, 2))}</b></li>`)
          .join('')}</ul></div>`;
      }
    } else {
      const zoneIds = zones.map((zone) => zone.id);
      const loose = items.filter((item) => !item.zone || !zoneIds.includes(item.zone));
      const zoneHtml = zones
        .map((zone) => {
          const zoneItems = items.filter((item) => item.zone === zone.id);
          const zoneDone = zoneItems.filter(doneOf).length;
          const folded = Boolean(zone.fold);
          const style = zoneCss(zone.color);
          return `<section class="chk-zone${zoneClass(zone.color)}${folded ? ' folded' : ''}"${style ? ` style="${style}"` : ''}>
            <div class="chk-zone-head">
              <span class="chk-zone-dot" aria-hidden="true"></span>
              <span class="chk-zone-name">${esc(zone.title)}</span>
              <span class="chk-zone-count">${zoneDone}/${zoneItems.length}</span>
            </div>
            ${zone.note ? `<p class="chk-zone-readnote">${esc(zone.note)}</p>` : ''}
            ${folded ? '' : `<ul class="chk-items">${zoneItems.map((item) => cleanTick(open.id, item, doneOf(item))).join('') || '<li class="tool-empty">No items in this zone.</li>'}</ul>`}
          </section>`;
        })
        .join('');
      const looseHtml = loose.length
        ? `<div class="tool-head"><span>Other items</span></div><ul class="chk-items">${loose
            .map((item) => cleanTick(open.id, item, doneOf(item)))
            .join('')}</ul>`
        : '';
      bodyHtml = list.order === 'items-first' ? `${looseHtml}${zoneHtml}` : `${zoneHtml}${looseHtml}`;
    }
    return `<div class="chk chk-clean">
      <div class="chk-doc">
        <div class="saved-clean-head">
          <div>
            <div class="saved-clean-title">${esc(list.title || open.name)}</div>
            ${list.header ? `<div class="saved-clean-header">${esc(list.header)}</div>` : ''}
          </div>
          <span class="chk-progress">${done}/${items.length} done</span>
        </div>
        ${list.note ? `<p class="chk-zone-readnote">${esc(list.note)}</p>` : ''}
        ${bodyHtml}
        <div class="chk-actions">
          <button type="button" class="tool-btn" data-act="clean-close">All saved lists</button>
          <button type="button" class="tool-btn" data-act="clean-reset" data-id="${esc(open.id)}">Clear all ticks</button>
          <button type="button" class="tool-btn danger" data-act="del-clean" data-id="${esc(open.id)}">Delete saved list</button>
        </div>
      </div>
    </div>`;
  }

  function renderSavedCheck(host, check, handlers) {
    if (!host) return;
    host.innerHTML = savedCheckHtml(check);
    const mutate = (action) => {
      const result = handlers && handlers.action ? handlers.action(action) : checkAction(check, action);
      if (result && result.error) draft.check.error = result.error;
      return result;
    };
    const ensure = () => (handlers && handlers.rerender ? handlers.rerender() : null);
    const go = (action) => {
      mutate(action);
      ensure();
    };
    host.querySelectorAll('[data-act="clean-open"]').forEach((btn) => btn.addEventListener('click', () => go({ action: 'clean-open', id: btn.dataset.id })));
    host.querySelectorAll('[data-act="clean-close"]').forEach((btn) => btn.addEventListener('click', () => go({ action: 'clean-close' })));
    host.querySelectorAll('[data-act="clean-reset"]').forEach((btn) => btn.addEventListener('click', () => go({ action: 'clean-reset', savedId: btn.dataset.id })));
    host.querySelectorAll('[data-act="del-clean"]').forEach((btn) => btn.addEventListener('click', () => go({ action: 'del-clean', id: btn.dataset.id })));
    host.querySelectorAll('[data-act="toggle-clean"]').forEach((btn) =>
      btn.addEventListener('click', () => go({ action: 'toggle-clean', savedId: btn.dataset.saved, itemId: btn.dataset.id }))
    );
  }

  function renderChecklist(host, check, handlers) {
    if (!host) return;
    host.innerHTML = checklistHtml(check, { canOpenSaved: Boolean(handlers && handlers.openSaved) });
    bindChecklist(host, check, handlers);
  }

  Object.assign(window.Tools, { checklistHtml, savedCheckHtml, renderSavedCheck, renderChecklist });
})();
