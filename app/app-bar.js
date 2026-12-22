'use strict';

/* ---------- Bar mode ---------- */

function detachedIds() {
  return Object.keys(settings.bar.detached);
}

function isDetached(id) {
  return Boolean(settings.bar.detached[id]);
}

function isBarFixedModule(id) {
  return typeof BAR_FIXED_MODULES !== 'undefined' && BAR_FIXED_MODULES.indexOf(id) >= 0;
}

function barModuleText(id) {
  const meta = MODULES.find((module) => module.id === id);
  const short = BAR_SHORT[id] || (meta ? meta.label : id);
  if (id === 'reminders') {
    const due = window.OverlayOverhaul && typeof OverlayOverhaul.dueReminderCount === 'function' ? OverlayOverhaul.dueReminderCount(state.reminders, Date.now()) : 0;
    return due > 0 ? `${short} · ${due}` : short;
  }
  if (id !== 'timer') return short;
  const running = state.timers.filter((item) => item.running);
  if (!running.length) return short;
  const soonest = running.reduce((a, b) => (timerLeft(a) <= timerLeft(b) ? a : b));
  return running.length > 1 ? `${short} ${running.length} · ${fmtClock(timerLeft(soonest))}` : `${short} · ${fmtClock(timerLeft(soonest))}`;
}

/* Modules with nothing active hide when "Hide idle modules" is on. */
function visibleBarModules() {
  const list = Array.isArray(settings.bar.modules) ? settings.bar.modules : [];
  if (settings.bar.hideIdle === false) return list.slice();
  const snap = { timers: state.timers, alarms: state.alarms, stopwatch: sw, reminders: state.reminders, calc: state.calc, check: state.check, notes: state.notes };
  return list.filter((id) => {
    if (settings.bar.open === id) return true;
    if (window.OverlayOverhaul && typeof OverlayOverhaul.moduleHasActivity === 'function') return OverlayOverhaul.moduleHasActivity(id, snap);
    return true;
  });
}

function renderBar() {
  const host = $('barMods');
  if (!host) return;
  host.innerHTML = '';
  const visible = visibleBarModules();
  visible.forEach((id) => {
    const meta = MODULES.find((module) => module.id === id);
    if (!meta) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    const active = Boolean(settings.bar.enabled && settings.bar.collapsed && settings.bar.open === id);
    btn.className = `bar-mod${active ? ' active' : ''}`;
    btn.dataset.module = id;
    btn.textContent = barModuleText(id);
    btn.title = isBarFixedModule(id)
      ? `${meta.label} — click to open, drag to reorder`
      : `${meta.label} — click to open, drag to reorder, drag off the bar to detach`;
    btn.addEventListener('click', () => {
      if (barDragSuppress) return;
      openModule(id);
    });
    btn.addEventListener('pointerdown', (event) => beginBarDrag(event, id));
    host.append(btn);
  });
  const mini = settings.bar.enabled && settings.bar.collapsed && !settings.bar.open && visible.length === 0;
  document.body.classList.toggle('bar-mini', mini);
  pushBarHeight();
}

function updateBarLabels() {
  const host = $('barMods');
  if (!host) return;
  /* Activity can start or stop in any tool: rebuild when the visible set changed. */
  const want = visibleBarModules();
  const have = Array.from(host.children)
    .filter((node) => node.dataset && node.dataset.module)
    .map((node) => node.dataset.module);
  if (want.join('|') !== have.join('|')) {
    renderBar();
    return;
  }
  host.querySelectorAll('.bar-mod').forEach((btn) => {
    const id = btn.dataset.module;
    const text = barModuleText(id);
    if (btn.textContent !== text) btn.textContent = text;
  });
  pushBarHeight();
}

/* The bar window can grow to show a second or third row of chips. This is
   the height the bar strip needs: the wrapped chip rows (or the seal alone
   when every chip is hidden), the strip padding and the window borders.
   The shell clamps it to the one-row height when it is smaller. */
let barHeightSent = 0;

function barStripHeight() {
  const mode = $('barMode');
  const host = $('barMods');
  const seal = $('barSeal');
  const app = document.querySelector('.app');
  if (!mode || !host || !seal || !app || mode.hidden) return 0;
  const style = getComputedStyle(mode);
  const appStyle = getComputedStyle(app);
  const padY = (parseFloat(style.paddingTop) || 0) + (parseFloat(style.paddingBottom) || 0);
  const borderY = (parseFloat(appStyle.borderTopWidth) || 0) + (parseFloat(appStyle.borderBottomWidth) || 0);
  const tallest = Math.max(host.getBoundingClientRect().height, seal.getBoundingClientRect().height);
  if (tallest <= 0) return 0;
  return Math.ceil(tallest + padY + borderY);
}

/* Send the needed bar height to the desktop shell. It resizes the bar window
   when one is open and remembers the height for the next bar view. */
function pushBarHeight() {
  const height = barStripHeight();
  if (!height || !OVERLAY || typeof OVERLAY.setBarHeight !== 'function') return;
  if (height === barHeightSent) return;
  barHeightSent = height;
  try {
    const result = OVERLAY.setBarHeight(height);
    if (result && typeof result.catch === 'function') {
      result.catch(() => {
        barHeightSent = 0;
      });
    }
  } catch (err) {
    barHeightSent = 0;
  }
}

function watchBarHeight() {
  window.addEventListener('resize', pushBarHeight);
  const host = $('barMods');
  if (host && typeof ResizeObserver === 'function') {
    const observer = new ResizeObserver(() => pushBarHeight());
    observer.observe(host);
  }
}

function moveBarModule(id, step) {
  const list = settings.bar.modules;
  const index = list.indexOf(id);
  const next = index + step;
  if (index < 0 || next < 0 || next >= list.length) return;
  list.splice(index, 1);
  list.splice(next, 0, id);
  save();
  renderBarEditor();
  renderBar();
}

function renderBarEditor() {
  const active = $('barActive');
  const available = $('barAvailable');
  if (!active || !available) return;
  active.innerHTML = '';
  available.innerHTML = '';

  settings.bar.modules.forEach((id, index) => {
    const meta = MODULES.find((module) => module.id === id);
    if (!meta) return;
    const chip = document.createElement('span');
    chip.className = 'bar-chip';
    const first = index === 0;
    const last = index === settings.bar.modules.length - 1;
    const detachBtn = isBarFixedModule(id)
      ? ''
      : `<button type="button" data-detach aria-label="Detach ${esc(meta.label)}" title="Detach ${esc(meta.label)}">⤴</button>`;
    chip.innerHTML = `<span>${esc(meta.label)}</span><button type="button" data-move="left" aria-label="Move ${esc(meta.label)} left" title="Move left"${first ? ' disabled' : ''}>‹</button><button type="button" data-move="right" aria-label="Move ${esc(meta.label)} right" title="Move right"${last ? ' disabled' : ''}>›</button>${detachBtn}<button type="button" data-remove aria-label="Remove ${esc(meta.label)}" title="Remove from the bar">×</button>`;
    chip.querySelector('[data-move="left"]').addEventListener('click', () => moveBarModule(id, -1));
    chip.querySelector('[data-move="right"]').addEventListener('click', () => moveBarModule(id, 1));
    const detachEl = chip.querySelector('[data-detach]');
    if (detachEl) detachEl.addEventListener('click', () => detachModule(id));
    chip.querySelector('[data-remove]').addEventListener('click', () => {
      settings.bar.modules = settings.bar.modules.filter((item) => item !== id);
      if (settings.bar.open === id) settings.bar.open = null;
      save();
      renderBarEditor();
      renderBar();
      applyBarView();
    });
    active.append(chip);
  });

  $('barActiveEmpty').hidden = settings.bar.modules.length > 0;

  MODULES.filter((module) => !settings.bar.modules.includes(module.id) && !isDetached(module.id)).forEach((meta) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'bar-add';
    btn.textContent = `+ ${meta.label}`;
    btn.addEventListener('click', () => {
      settings.bar.modules.push(meta.id);
      save();
      renderBarEditor();
      renderBar();
      applyBarView();
    });
    available.append(btn);
  });

  if ($('barHideIdleToggle')) setSwitch($('barHideIdleToggle'), settings.bar.hideIdle !== false);
  if ($('barSelectAll')) $('barSelectAll').disabled = MODULES.every((module) => settings.bar.modules.includes(module.id) || isDetached(module.id));
  if ($('barSelectNone')) $('barSelectNone').disabled = settings.bar.modules.length === 0;
  renderDetachButtons();
  renderDetachedSettings();
  renderBarPosition();
  renderBarPresets();
}

/* Select all / None for the bar module list. */
function initBarBulk() {
  const all = $('barSelectAll');
  const none = $('barSelectNone');
  if (all && all.dataset.ovBound !== '1') {
    all.dataset.ovBound = '1';
    all.addEventListener('click', () => {
      settings.bar.modules = MODULES.filter((module) => !isDetached(module.id)).map((module) => module.id);
      if (settings.bar.open && !settings.bar.modules.includes(settings.bar.open)) settings.bar.open = null;
      save();
      renderBarEditor();
      renderBar();
      applyBarView();
    });
  }
  if (none && none.dataset.ovBound !== '1') {
    none.dataset.ovBound = '1';
    none.addEventListener('click', () => {
      settings.bar.modules = [];
      settings.bar.open = null;
      save();
      renderBarEditor();
      renderBar();
      applyBarView();
    });
  }
}

function barAnchorValue() {
  const anchor = settings.bar.anchor;
  return anchor && Number.isFinite(Number(anchor.x)) && Number.isFinite(Number(anchor.y)) ? anchor : null;
}

function renderBarPosition() {
  const anchor = barAnchorValue();
  if ($('barPosX') && document.activeElement !== $('barPosX')) $('barPosX').value = anchor ? String(anchor.x) : '';
  if ($('barPosY') && document.activeElement !== $('barPosY')) $('barPosY').value = anchor ? String(anchor.y) : '';
  if ($('barLockToggle')) setSwitch($('barLockToggle'), Boolean(settings.bar.locked));
  document.body.classList.toggle('bar-locked', Boolean(settings.bar.locked));
  const hint = $('barPosHint');
  if (hint) {
    hint.textContent = !OVERLAY
      ? 'The bar position works in the desktop app only.'
      : anchor
      ? `The bar sits at ${anchor.x}, ${anchor.y}. Drag the seal or change these numbers.`
      : 'The bar is centred at the top. Drag the seal, or type X and Y, to move it.';
  }
}

function renderBarPresets() {
  const host = $('barPresetList');
  if (!host) return;
  host.innerHTML = '';
  if (!settings.bar.presets.length) {
    host.innerHTML = '<li class="tool-empty">No presets yet. Set up the bar, then save it.</li>';
    return;
  }
  settings.bar.presets.forEach((preset) => {
    const row = document.createElement('li');
    row.className = 'saved-row';
    const detachedCount = preset.detached && typeof preset.detached === 'object' ? Object.keys(preset.detached).length : 0;
    const meta = `${preset.modules.length} module${preset.modules.length === 1 ? '' : 's'}${detachedCount ? ` · ${detachedCount} detached` : ''}`;
    row.innerHTML = `<span class="saved-name" title="${esc(preset.name)}">${esc(preset.name)}</span><span class="saved-meta">${esc(meta)}</span><button type="button" class="mini-btn" data-load>Load</button><button type="button" class="calc-x" data-del title="Delete preset" aria-label="Delete preset ${esc(preset.name)}">×</button>`;
    row.querySelector('[data-load]').addEventListener('click', () => loadBarPreset(preset.id));
    row.querySelector('[data-del]').addEventListener('click', () => {
      settings.bar.presets = settings.bar.presets.filter((item) => item.id !== preset.id);
      save();
      renderBarPresets();
    });
    host.append(row);
  });
}

function setBarPage(page) {
  barPage = page === 'presets' ? 'presets' : 'layout';
  const layout = $('barPageLayout');
  const presets = $('barPagePresets');
  if (layout) layout.hidden = barPage !== 'layout';
  if (presets) presets.hidden = barPage !== 'presets';
  const layoutTab = $('barTabLayout');
  const presetTab = $('barTabPresets');
  if (layoutTab) {
    layoutTab.classList.toggle('on', barPage === 'layout');
    layoutTab.setAttribute('aria-selected', String(barPage === 'layout'));
  }
  if (presetTab) {
    presetTab.classList.toggle('on', barPage === 'presets');
    presetTab.setAttribute('aria-selected', String(barPage === 'presets'));
  }
  if (barPage === 'presets') renderBarPresets();
}

function barDetachedSnapshot() {
  const out = {};
  MODULES.forEach((meta) => {
    if (settings.bar.detached[meta.id]) out[meta.id] = Shared.normalizeDetachedConfig(settings.bar.detached[meta.id]);
  });
  return out;
}

function saveBarPreset() {
  const input = $('barPresetName');
  const name = ((input && input.value.trim()) || `Bar ${settings.bar.presets.length + 1}`).slice(0, 40);
  settings.bar.presets.unshift({ id: safeId(), name, modules: settings.bar.modules.slice(), detached: barDetachedSnapshot() });
  settings.bar.presets = settings.bar.presets.slice(0, 12);
  if (input) input.value = '';
  save();
  renderBarPresets();
  const detachedCount = Object.keys(settings.bar.detached).length;
  barHint(`Saved the bar as "${name}"${detachedCount ? ` with ${detachedCount} detached window${detachedCount === 1 ? '' : 's'}` : ''}.`);
}

function loadBarPreset(id) {
  const preset = settings.bar.presets.find((item) => item.id === id);
  if (!preset) return;
  const ids = MODULES.map((meta) => meta.id);
  const layout = window.OverlayOverhaul && typeof window.OverlayOverhaul.barPresetLayout === 'function'
    ? window.OverlayOverhaul.barPresetLayout(settings.bar.detached, preset, ids)
    : { modules: preset.modules.slice(), detached: preset.detached || {}, close: [], open: [], update: [] };
  /* Close detached windows that the preset does not have. */
  layout.close.forEach((moduleId) => {
    if (OVERLAY && OVERLAY.attachModule) {
      const result = OVERLAY.attachModule(moduleId);
      if (result && result.catch) result.catch(() => {});
    }
    delete settings.bar.detached[moduleId];
  });
  /* Open or update the detached windows the preset keeps. */
  layout.open.forEach((moduleId) => {
    const cfg = layout.detached[moduleId];
    settings.bar.detached[moduleId] = cfg;
    if (OVERLAY && OVERLAY.detachModule) {
      try {
        const result = OVERLAY.detachModule({ module: moduleId, config: cfg });
        if (result && result.catch) result.catch(() => {});
      } catch (err) {
        /* detached windows are optional */
      }
    }
  });
  layout.update.forEach((moduleId) => {
    const cfg = layout.detached[moduleId];
    settings.bar.detached[moduleId] = cfg;
    if (OVERLAY && OVERLAY.setModuleConfig) {
      try {
        const result = OVERLAY.setModuleConfig(moduleId, cfg);
        if (result && result.catch) result.catch(() => {});
      } catch (err) {
        /* the config is optional */
      }
    }
  });
  settings.bar.modules = layout.modules;
  if (settings.bar.open !== 'settings' && !settings.bar.modules.includes(settings.bar.open)) settings.bar.open = null;
  save();
  renderBarEditor();
  renderDetachedSettings();
  renderDetachButtons();
  renderBar();
  applyBarView();
  if (typeof syncModules === 'function') syncModules(true);
  setTimeout(() => {
    if (typeof syncModules === 'function') syncModules(true);
  }, 350);
  const detachedCount = Object.keys(layout.detached).length;
  barHint(`Loaded "${preset.name}"${detachedCount ? ` with ${detachedCount} detached window${detachedCount === 1 ? '' : 's'}` : ''}.`);
}

function pushBarAnchor() {
  if (!OVERLAY || !OVERLAY.setBarAnchor) return;
  try {
    const result = OVERLAY.setBarAnchor(barAnchorValue());
    if (result && result.catch) result.catch(() => {});
  } catch (err) {
    /* the bar position is optional */
  }
}

function renderDetachButtons() {
  const host = $('detachButtons');
  if (!host) return;
  host.innerHTML = '';
  MODULES.filter((meta) => !isBarFixedModule(meta.id)).forEach((meta) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'bar-add';
    const detached = isDetached(meta.id);
    btn.textContent = detached ? `${meta.label} is detached` : `Detach ${meta.label}`;
    btn.disabled = detached;
    if (!detached) btn.addEventListener('click', () => detachModule(meta.id));
    host.append(btn);
  });
}

function renderDetachedSettings() {
  const host = $('detachedSettings');
  if (!host) return;
  host.innerHTML = '';
  const ids = detachedIds();
  const empty = $('detachedEmpty');
  if (empty) empty.hidden = ids.length > 0;
  const returnAllBtn = $('returnAll');
  if (returnAllBtn) returnAllBtn.disabled = ids.length === 0;

  ids.forEach((id) => {
    const meta = MODULES.find((module) => module.id === id);
    const cfg = settings.bar.detached[id];
    if (!meta || !cfg) return;
    const block = document.createElement('div');
    block.className = 'setting-row';
    block.innerHTML = `
      <div class="grow">
        <div class="setting-name">${esc(meta.label)} window</div>
        <div class="setting-hint">Use the gear in its window to change opacity and focus.</div>
      </div>
      <div class="actions tight">
        <button class="btn slim" type="button" data-bring="${id}">Return</button>
      </div>`;

    block.querySelector('[data-bring]').addEventListener('click', () => reattachModule(id));
    host.append(block);
  });
}

function ensureDetachedConfig(id) {
  if (!settings.bar.detached[id]) settings.bar.detached[id] = Shared.normalizeDetachedConfig({});
  return settings.bar.detached[id];
}

function barHint(text) {
  const el = $('barHint');
  if (el) el.textContent = text;
  const alt = $('barPresetStatus');
  if (alt) alt.textContent = text;
}

async function detachModule(id, point, from) {
  if (!MODULES.some((module) => module.id === id)) return;
  if (isBarFixedModule(id)) {
    barHint('Notes opens in the card, so it cannot detach into its own window.');
    return;
  }
  if (!OVERLAY || !OVERLAY.detachModule) {
    barHint('Detached windows work in the desktop app only.');
    return;
  }
  const cfg = ensureDetachedConfig(id);
  if (point) {
    cfg.x = Math.round(point.x - 20);
    cfg.y = Math.round(point.y - 14);
    cfg.w = null;
    cfg.h = null;
  }
  settings.bar.modules = settings.bar.modules.filter((item) => item !== id);
  if (settings.bar.open === id) settings.bar.open = null;
  save();
  renderBarEditor();
  renderBar();
  applyBarView();
  barHint('The module now has its own window. Drag it where you want it.');
  try {
    const bounds = await OVERLAY.detachModule({ module: id, config: cfg, from: from || null });
    applyModuleBounds(id, bounds, false);
  } catch (err) {
    barHint('Could not open that module window.');
  }
  setTimeout(() => syncModules(true), 350);
}

function reattachModule(id) {
  if (!settings.bar.detached[id]) return;
  if (OVERLAY && OVERLAY.attachModule) {
    const result = OVERLAY.attachModule(id);
    if (result && result.catch) result.catch(() => {});
  }
  delete settings.bar.detached[id];
  if (!settings.bar.modules.includes(id)) settings.bar.modules.push(id);
  save();
  renderBarEditor();
  renderBar();
  applyBarView();
  barHint('The module is back on the bar.');
  syncModules(true);
}

function reattachAll() {
  const ids = detachedIds();
  if (!ids.length) {
    barHint('No module is detached.');
    return;
  }
  ids.forEach((id) => {
    if (OVERLAY && OVERLAY.attachModule) {
      const result = OVERLAY.attachModule(id);
      if (result && result.catch) result.catch(() => {});
    }
    delete settings.bar.detached[id];
    if (!settings.bar.modules.includes(id)) settings.bar.modules.push(id);
  });
  save();
  renderBarEditor();
  renderBar();
  applyBarView();
  barHint('Every module is back on the bar.');
  syncModules(true);
}

function applyModuleBounds(id, bounds, persist = true) {
  const cfg = settings.bar.detached[id];
  if (!cfg || !bounds) return;
  cfg.x = Math.round(bounds.x);
  cfg.y = Math.round(bounds.y);
  cfg.w = Math.round(bounds.width);
  cfg.h = Math.round(bounds.height);
  if (persist) save();
}

function spawnDetachedModules() {
  if (!OVERLAY || !OVERLAY.detachModule) return;
  Object.keys(settings.bar.detached).forEach((id) => {
    const result = OVERLAY.detachModule({ module: id, config: settings.bar.detached[id] });
    if (result && result.catch) result.catch(() => {});
  });
  setTimeout(() => syncModules(true), 800);
}

function pushModuleConfig(id) {
  if (!OVERLAY || !OVERLAY.setModuleConfig) return;
  const cfg = settings.bar.detached[id];
  if (!cfg) return;
  const result = OVERLAY.setModuleConfig(id, cfg);
  if (result && result.catch) result.catch(() => {});
}

/* The bar shows this while a module window hovers over it. */
function barDropState(active) {
  const on = Boolean(active);
  document.body.classList.toggle('bar-drop', on);
  let hint = $('barDropHint');
  if (on && !hint) {
    hint = document.createElement('div');
    hint.id = 'barDropHint';
    hint.className = 'bar-drop-hint';
    hint.textContent = 'Drop to put the module back on the bar';
    document.body.append(hint);
  }
  if (hint) hint.classList.toggle('on', on);
}

function screenPoint(event) {
  const x = Number(event && event.screenX);
  const y = Number(event && event.screenY);
  return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
}

/* A small label window follows the pointer while a bar module is dragged.
   The bar window keeps its own size, so no window covers the desktop. */
function startBarDrag(label, point) {
  if (!OVERLAY || !OVERLAY.barDragStart) return;
  try {
    OVERLAY.barDragStart(label || 'Module', point || null);
  } catch (err) {
    /* the drag label is optional */
  }
}

function moveBarDrag(point) {
  if (!OVERLAY || !OVERLAY.barDragMove) return;
  try {
    OVERLAY.barDragMove(point || null);
  } catch (err) {
    /* the drag label is optional */
  }
}

function endBarDrag() {
  if (!OVERLAY || !OVERLAY.barDragEnd) return;
  try {
    OVERLAY.barDragEnd();
  } catch (err) {
    /* the drag label is optional */
  }
}

function beginBarDrag(event, id) {
  if (!settings.bar.enabled || event.button !== 0) return;
  const meta = MODULES.find((module) => module.id === id);
  const chip = event.currentTarget;
  const host = chip && chip.parentNode;
  const startX = event.screenX;
  const startY = event.screenY;
  const originalOrder = settings.bar.modules.slice();
  let moved = false;
  let detaching = false;
  let reordered = false;

  const applyOrder = (order) => {
    settings.bar.modules = order.slice();
    if (!host) return;
    const nodes = new Map(Array.from(host.children).map((node) => [node.dataset.module, node]));
    order.forEach((mid) => {
      const node = nodes.get(mid);
      if (node) host.append(node);
    });
  };

  /* Drag inside the bar moves a module past its neighbours. When the chips
     wrap onto rows, pick the nearest chip in both directions; a pointer
     below the chip puts the dragged module after it. Once a chip moves
     under the pointer, wait until the pointer leaves it again, so the
     nearest chip in the next row cannot pull the order further. */
  const reorderTo = (clientX, clientY) => {
    if (!host || !chip) return;
    const own = chip.getBoundingClientRect();
    if (clientX >= own.left && clientX <= own.right && clientY >= own.top && clientY <= own.bottom) return;
    const sibs = Array.from(host.children).filter((node) => node !== chip && node.dataset && node.dataset.module);
    if (!sibs.length) return;
    let target = null;
    let best = Infinity;
    sibs.forEach((node) => {
      const rect = node.getBoundingClientRect();
      const dx = clientX < rect.left ? rect.left - clientX : clientX > rect.right ? clientX - rect.right : 0;
      const dy = clientY < rect.top ? rect.top - clientY : clientY > rect.bottom ? clientY - rect.bottom : 0;
      const dist = Math.hypot(dx, dy);
      if (dist < best) {
        best = dist;
        target = node;
      }
    });
    if (!target || best > 90) return;
    const rect = target.getBoundingClientRect();
    const after =
      clientY > rect.bottom || (clientY >= rect.top && clientX > rect.left + rect.width / 2);
    const list = settings.bar.modules;
    const from = list.indexOf(id);
    if (from < 0 || list.indexOf(target.dataset.module) < 0) return;
    list.splice(from, 1);
    const at = list.indexOf(target.dataset.module);
    list.splice(after ? at + 1 : at, 0, id);
    if (list.join('|') === originalOrder.join('|') && reordered) return;
    reordered = true;
    applyOrder(list);
  };

  const onMove = (moveEvent) => {
    const dx = moveEvent.screenX - startX;
    const dy = moveEvent.screenY - startY;
    if (!moved) {
      if (Math.hypot(dx, dy) <= 10) return;
      moved = true;
    }
    if (detaching) {
      moveBarDrag(screenPoint(moveEvent));
      return;
    }
    const rect = host ? host.getBoundingClientRect() : null;
    const outside = rect
      ? moveEvent.clientY < rect.top - 28 || moveEvent.clientY > rect.bottom + 28 || moveEvent.clientX < rect.left - 80 || moveEvent.clientX > rect.right + 80
      : true;
    if (outside && Math.hypot(dx, dy) > 42) {
      if (isBarFixedModule(id)) return;
      detaching = true;
      if (reordered) applyOrder(originalOrder);
      reordered = false;
      document.body.classList.add('dragging-module');
      if (chip && chip.classList) chip.classList.add('dragging');
      startBarDrag(meta ? meta.label : 'Module', screenPoint(moveEvent));
      return;
    }
    if (outside) return;
    reorderTo(moveEvent.clientX, moveEvent.clientY);
  };
  const stop = () => {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', finish);
    window.removeEventListener('pointercancel', cancelDrag);
    window.removeEventListener('blur', cancelDrag);
    document.body.classList.remove('dragging-module');
    if (chip && chip.classList) chip.classList.remove('dragging');
    endBarDrag();
  };
  const cancelDrag = () => {
    if (reordered) applyOrder(originalOrder);
    reordered = false;
    stop();
  };
  const finish = (upEvent) => {
    stop();
    if (!moved) return;
    if (!detaching) {
      if (reordered) {
        barDragSuppress = true;
        setTimeout(() => { barDragSuppress = false; }, 350);
        save();
        renderBarEditor();
        barHint('Bar order saved.');
      }
      return;
    }
    barDragSuppress = true;
    setTimeout(() => { barDragSuppress = false; }, 350);
    detachModule(
      id,
      {
        x: Number.isFinite(upEvent.screenX) ? upEvent.screenX : startX,
        y: Number.isFinite(upEvent.screenY) ? upEvent.screenY : startY,
      },
      { x: startX, y: startY }
    );
  };
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', finish);
  window.addEventListener('pointercancel', cancelDrag);
  window.addEventListener('blur', cancelDrag);
  try {
    event.target.setPointerCapture(event.pointerId);
  } catch (err) {
    /* pointer capture is optional */
  }
}

function barView() {
  if (!settings.bar.enabled || !settings.bar.collapsed) return 'card';
  if (settings.bar.open) return 'open';
  return settings.bar.modules.length ? 'bar' : 'mini';
}

function applyBarView(animate = true) {
  const view = barView();
  const open = view === 'open';
  document.body.classList.toggle('bar', view !== 'card');
  document.body.classList.toggle('bar-open', open);
  document.body.classList.toggle('bar-mini', view === 'mini');
  $('barMode').hidden = view === 'card';
  $('barBtn').hidden = view !== 'card' || !settings.bar.enabled;

  if (open && TOOL_TABS.includes(settings.bar.open) && state.tab !== settings.bar.open) {
    setTab(settings.bar.open);
  }
  if ((view === 'bar' || view === 'mini') && isSettingsTab(state.tab)) {
    setTab(lastToolTab || 'timer');
  }

  renderBar();
  save();
  pushBarAnchor();

  if (OVERLAY && OVERLAY.setMode) {
    const mode = view === 'card' ? 'card' : open ? 'bar-open' : view === 'mini' ? 'bar-mini' : 'bar';
    if (mode !== barWindowMode) {
      barWindowMode = mode;
      const motion = typeof motionEnabled === 'function' ? motionEnabled() : settings.ui.motion !== false;
      const result = OVERLAY.setMode(mode, Boolean(motion && animate));
      if (result && result.catch) result.catch(() => {});
    }
  }
  return view;
}

function openModule(id) {
  if (!settings.bar.enabled) {
    setTab(id);
    return;
  }
  if (isDetached(id)) return;
  settings.bar.collapsed = true;
  settings.bar.open = settings.bar.open === id ? null : id;
  if (settings.bar.open) setTab(id);
  applyBarView();
}

function setBarCollapsed(collapsed) {
  settings.bar.collapsed = Boolean(collapsed && settings.bar.enabled);
  if (settings.bar.collapsed && typeof notesUi !== 'undefined' && notesUi.big) closeNotesBig();
  settings.bar.open = null;
  if (settings.bar.collapsed) setTab(lastToolTab || 'timer');
  applyBarView();
}

function setBarEnabled(enabled) {
  settings.bar.enabled = Boolean(enabled);
  if (settings.bar.enabled && typeof notesUi !== 'undefined' && notesUi.big) closeNotesBig();
  /* A "leave bar mode" hint makes no sense after bar mode is off. */
  if (!settings.bar.enabled && typeof notesUi !== 'undefined' && typeof setNotesStatus === 'function' && /Leave bar mode/.test(notesUi.status || '')) setNotesStatus('', '');
  settings.bar.collapsed = settings.bar.enabled;
  settings.bar.open = null;
  save();
  renderSettings();
  applyBarView();
}
