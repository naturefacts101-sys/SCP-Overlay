'use strict';

/* Spider web visualizer for Notes: notes as dots, internal links as lines,
   and folder groups as coloured bubbles. Click a dot to open its note. */

let notesWebCleanup = null;
let notesWebFilter = 'all';

function webClusterColor(index) {
  if (window.OverlayOverhaul && typeof OverlayOverhaul.clusterColor === 'function') {
    const color = OverlayOverhaul.clusterColor(index);
    if (color) return color;
  }
  return `hsl(${(index * 67 + 190) % 360}, 65%, 55%)`;
}

/* Pure black is the last Okabe-Ito colour but it vanishes on the dark canvas. */
function webVisibleColor(color) {
  const text = String(color || '').trim().toLowerCase();
  if (text === '#000000' || text === '#000' || text === 'black') return '#9aa3ad';
  if (text === '#f0e442') return '#e6d84a';
  return color;
}

function webHexA(hex, alpha) {
  const match = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
  if (!match) return hex;
  const n = parseInt(match[1], 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/* Keep only notes of one top-level folder group (or the Unfiled group). */
function filterNotesWebGraph(graph, filterKey) {
  if (!filterKey || filterKey === 'all') return graph;
  const keep = new Set();
  graph.groups.forEach((group) => {
    if (group.key === filterKey) group.notes.forEach((id) => keep.add(id));
  });
  const groups = graph.groups
    .filter((group) => group.key === filterKey)
    .map((group) => ({ ...group, notes: group.notes.filter((id) => keep.has(id)) }));
  return {
    notes: graph.notes.filter((note) => keep.has(note.id)),
    links: graph.links.filter((link) => keep.has(link.from) && keep.has(link.to)),
    groups,
  };
}

function webGraphToSvg(graph, pos, clusters) {
  if (!window.OverlayOverhaul || typeof OverlayOverhaul.webGraphSvg !== 'function') return '';
  const groupIndex = new Map(graph.groups.map((g, i) => [g.key, i]));
  const groupOf = new Map();
  graph.groups.forEach((g) => g.notes.forEach((id) => groupOf.set(id, g.key)));
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  pos.forEach((p) => {
    minX = Math.min(minX, p.x - 40);
    maxX = Math.max(maxX, p.x + 90);
    minY = Math.min(minY, p.y - 40);
    maxY = Math.max(maxY, p.y + 40);
  });
  if (!Number.isFinite(minX)) {
    minX = 0;
    minY = 0;
    maxX = 100;
    maxY = 100;
  }
  const scale = Math.min(920 / Math.max(80, maxX - minX), 600 / Math.max(80, maxY - minY), 1.6);
  const ox = 20 + (920 - (maxX - minX) * scale) / 2 - minX * scale;
  const oy = 20 + (600 - (maxY - minY) * scale) / 2 - minY * scale;
  const nodes = graph.notes.map((note) => {
    const p = pos.get(note.id);
    const gi = groupIndex.has(groupOf.get(note.id)) ? groupIndex.get(groupOf.get(note.id)) : 0;
    return {
      id: note.id,
      x: (p ? p.x : 0) * scale + ox,
      y: (p ? p.y : 0) * scale + oy,
      r: Math.max(5, Math.min(12, (p && p.r ? p.r : 6) * Math.max(0.8, scale))),
      cluster: gi,
      label: noteTitle(note).slice(0, 30),
    };
  });
  const links = graph.links.map((link) => ({ from: link.from, to: link.to }));
  return OverlayOverhaul.webGraphSvg({
    nodes,
    links,
    /* The SVG uses the same cluster colours as the canvas, including a filtered folder. */
    clusters: clusters.map((c) => ({ key: c.key, label: c.label, folderId: c.folderId, color: c.color })),
  });
}

function collectNoteTexts(blocks, out, depth = 0) {
  if (!Array.isArray(blocks) || depth > Shared.MAX_NOTE_DEPTH + 1) return;
  blocks.forEach((block) => {
    if (!block || typeof block !== 'object') return;
    if (block.type === 'text') out.push(String(block.text || ''));
    else if (block.type === 'zone') collectNoteTexts(block.blocks, out, depth + 1);
    else if (block.type === 'row' && Array.isArray(block.columns)) block.columns.forEach((col) => collectNoteTexts(col && col.blocks, out, depth + 1));
  });
}

function buildNotesWebGraph() {
  const notes = state.notes.slice();
  const byId = new Map(notes.map((note) => [note.id, note]));
  const byTitle = new Map();
  notes.forEach((note) => {
    const key = noteTitle(note).toLowerCase();
    if (key && !byTitle.has(key)) byTitle.set(key, note);
  });
  const links = [];
  notes.forEach((note) => {
    const texts = [];
    collectNoteTexts(note.blocks, texts);
    texts.forEach((text) => {
      NotesMd.linksInText(text).forEach((link) => {
        let target = null;
        if (link.info && link.info.kind === 'note') target = byId.get(link.info.id) || null;
        else if (link.wiki) target = byTitle.get(String(link.target || '').trim().toLowerCase()) || null;
        if (target && target.id !== note.id) links.push({ from: note.id, to: target.id });
      });
    });
  });
  const groups = new Map();
  notes.forEach((note) => {
    const top = topFolder(note.folderId);
    const key = top ? top.id : '__root';
    if (!groups.has(key)) {
      const index = groups.size;
      const color = webClusterColor(index);
      groups.set(key, { key, folderId: top ? top.id : null, label: top ? top.name : 'Unfiled', hue: (index * 67 + 190) % 360, color, notes: [] });
    }
    groups.get(key).notes.push(note.id);
  });
  return { notes, links, groups: [...groups.values()] };
}

function layoutNotesWeb(graph) {
  const pos = new Map();
  const clusters = [];
  const byId = new Map(graph.notes.map((note) => [note.id, note]));
  /* A dot grows when more notes link to it. */
  const backlinks = new Map();
  graph.links.forEach((link) => backlinks.set(link.to, (backlinks.get(link.to) || 0) + 1));
  const groups = graph.groups;
  const count = groups.length;
  const ring = count <= 1 ? 0 : 190 + count * 26;
  groups.forEach((group, gi) => {
    const angle = count <= 1 ? 0 : (Math.PI * 2 * gi) / count - Math.PI / 2;
    const cx = Math.cos(angle) * ring;
    const cy = Math.sin(angle) * ring;
    const color = webVisibleColor(group.color || webClusterColor(gi));
    const ids = group.notes.slice().sort((a, b) => noteTitle(byId.get(a)).localeCompare(noteTitle(byId.get(b))));
    const n = ids.length;
    const inner = n <= 1 ? 0 : 36 + Math.sqrt(n) * 20;
    const clusterR = inner + 44;
    ids.forEach((id, ni) => {
      const a = n <= 1 ? 0 : (Math.PI * 2 * ni) / n - Math.PI / 2;
      const radius = 6 + Math.min(7, Math.sqrt(backlinks.get(id) || 0) * 2.4);
      pos.set(id, { x: cx + Math.cos(a) * inner, y: cy + Math.sin(a) * inner, hue: group.hue, color, r: radius });
    });
    clusters.push({ cx, cy, r: clusterR, label: group.label, hue: group.hue, color, count: n, key: group.key, folderId: group.folderId || null });
  });
  return { pos, clusters };
}

function renderNotesWeb(host) {
  if (notesWebCleanup) {
    try {
      notesWebCleanup();
    } catch (err) {
      /* old view is gone */
    }
    notesWebCleanup = null;
  }
  const fullGraph = buildNotesWebGraph();
  if (notesWebFilter !== 'all' && !fullGraph.groups.some((group) => group.key === notesWebFilter)) notesWebFilter = 'all';
  const graph = filterNotesWebGraph(fullGraph, notesWebFilter);
  const webLinks = graph.links.length;
  const filterOptions = ['<option value="all">All folders</option>']
    .concat(fullGraph.groups.map((group) => `<option value="${esc(group.key)}">${esc(group.label)} (${group.notes.length})</option>`))
    .join('');
  host.innerHTML = `
    <div class="nt-web-wrap">
      <div class="nt-web-head">
        <span class="nt-web-title">Web view</span>
        <span class="nt-web-info" data-role="webInfo">${graph.notes.length} ${graph.notes.length === 1 ? 'note' : 'notes'} · ${webLinks} ${webLinks === 1 ? 'link' : 'links'} · ${graph.groups.length} ${graph.groups.length === 1 ? 'group' : 'groups'}</span>
        <label class="nt-web-filter"><span>Folder</span><select data-web="filter" aria-label="Show only one folder group">${filterOptions}</select></label>
        <button class="btn slim" type="button" data-web="svg" title="Save this web as an SVG picture">Save SVG</button>
        <button class="btn slim" type="button" data-web="back">Back to notes</button>
        <button class="btn slim" type="button" data-web="reset">Reset view</button>
      </div>
      <div class="nt-web-stage" data-role="webStage">
        <canvas class="nt-web-canvas" data-role="webCanvas" aria-label="Notes web view"></canvas>
      </div>
      <p class="nt-web-help">Drag to move. Scroll to zoom. Click a dot to open its note. Click a folder name to open its page. Bigger dots have more links to them. Folder groups are coloured bubbles.</p>
    </div>`;

  const back = host.querySelector('[data-web="back"]');
  if (back) {
    back.addEventListener('click', () => {
      notesUi.webView = false;
      renderNotes();
    });
  }
  const filterSel = host.querySelector('[data-web="filter"]');
  if (filterSel) {
    filterSel.value = notesWebFilter;
    filterSel.addEventListener('change', () => {
      notesWebFilter = filterSel.value;
      renderNotesWeb(host);
    });
  }
  if (!fullGraph.notes.length) {
    const stage = host.querySelector('[data-role="webStage"]');
    if (stage) stage.innerHTML = '<p class="nt-empty"><b>No notes yet</b>Make a note first, then the web shows it here.</p>';
    return;
  }

  const stage = host.querySelector('[data-role="webStage"]');
  const canvas = host.querySelector('[data-role="webCanvas"]');
  if (!stage || !canvas) return;
  const { pos, clusters } = layoutNotesWeb(graph);
  const svgBtn = host.querySelector('[data-web="svg"]');
  if (svgBtn) {
    svgBtn.addEventListener('click', () => {
      let svg = '';
      try {
        svg = webGraphToSvg(graph, pos, clusters);
      } catch (err) {
        svg = '';
      }
      if (!svg) {
        if (window.OverlayOverhaulUI && OverlayOverhaulUI.toast) OverlayOverhaulUI.toast('Could not build the SVG picture.', 'bad');
        return;
      }
      const day = new Date().toISOString().slice(0, 10);
      const name = `overlay-web-${day}.svg`;
      try {
        const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = name;
        link.style.display = 'none';
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => { try { URL.revokeObjectURL(url); } catch (err) { /* already gone */ } }, 2000);
        if (window.OverlayOverhaulUI && OverlayOverhaulUI.toast) OverlayOverhaulUI.toast(`Saved ${name}.`, 'good');
      } catch (err) {
        if (window.OverlayOverhaulUI && OverlayOverhaulUI.toast) OverlayOverhaulUI.toast('Could not save the SVG picture.', 'bad');
      }
    });
  }
  const bounds = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  clusters.forEach((c) => {
    bounds.minX = Math.min(bounds.minX, c.cx - c.r);
    bounds.minY = Math.min(bounds.minY, c.cy - c.r - 16);
    bounds.maxX = Math.max(bounds.maxX, c.cx + c.r);
    bounds.maxY = Math.max(bounds.maxY, c.cy + c.r);
  });
  const view = { x: 0, y: 0, k: 1 };
  let width = 320;
  let height = 320;
  let dpr = 1;
  let fitted = false;

  const clampNum = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

  function fitView() {
    const bw = Math.max(120, bounds.maxX - bounds.minX);
    const bh = Math.max(120, bounds.maxY - bounds.minY);
    view.k = clampNum(Math.min((width - 36) / bw, (height - 36) / bh), 0.25, 1.4);
    view.x = -((bounds.minX + bounds.maxX) / 2) * view.k;
    view.y = -((bounds.minY + bounds.maxY) / 2) * view.k;
  }

  function draw() {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#050607';
    ctx.fillRect(0, 0, width, height);
    ctx.save();
    ctx.translate(width / 2 + view.x, height / 2 + view.y);
    ctx.scale(view.k, view.k);
    const k = view.k;
    clusters.forEach((c) => {
      const grad = ctx.createRadialGradient(c.cx, c.cy, c.r * 0.12, c.cx, c.cy, c.r);
      grad.addColorStop(0, webHexA(c.color, 0.22));
      grad.addColorStop(1, webHexA(c.color, 0.035));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(c.cx, c.cy, c.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 1.2 / k;
      ctx.strokeStyle = webHexA(c.color, 0.62);
      ctx.setLineDash([5 / k, 4 / k]);
      ctx.stroke();
    });
    ctx.setLineDash([]);
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = 'rgba(155, 214, 255, 0.5)';
    graph.links.forEach((link) => {
      const a = pos.get(link.from);
      const b = pos.get(link.to);
      if (!a || !b) return;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    });
    graph.notes.forEach((note) => {
      const p = pos.get(note.id);
      if (!p) return;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r || 7, 0, Math.PI * 2);
      ctx.fillStyle = p.color || `hsl(${p.hue}, 70%, 66%)`;
      ctx.fill();
      ctx.lineWidth = 1.4 / k;
      ctx.strokeStyle = note.locked ? '#ffffff' : 'rgba(0, 0, 0, 0.55)';
      ctx.stroke();
      if (note.pinned) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2);
        ctx.fillStyle = '#161616';
        ctx.fill();
      }
      ctx.font = '600 10px ui-sans-serif, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(227, 230, 234, 0.92)';
      ctx.fillText(noteTitle(note).slice(0, 20), p.x, p.y + 11);
    });
    clusters.forEach((c) => {
      ctx.font = '700 10px ui-monospace, Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = webHexA(c.color, 0.95);
      ctx.fillText(`${c.label} (${c.count})`, c.cx, c.cy - c.r - 4);
    });
    ctx.restore();
  }

  function resize(keepFit) {
    const rect = stage.getBoundingClientRect();
    width = Math.max(200, Math.round(rect.width));
    height = Math.max(200, Math.round(rect.height));
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    if (!fitted || keepFit) {
      fitted = true;
      fitView();
    }
    draw();
  }

  function toWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    return { x: (sx - width / 2 - view.x) / view.k, y: (sy - height / 2 - view.y) / view.k, sx, sy };
  }

  let drag = null;
  const onDown = (e) => {
    drag = { sx: e.clientX, sy: e.clientY, ox: view.x, oy: view.y, moved: false };
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch (err) {
      /* optional */
    }
    canvas.classList.add('dragging');
  };
  const onMove = (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.sx;
    const dy = e.clientY - drag.sy;
    if (Math.hypot(dx, dy) > 4) drag.moved = true;
    if (drag.moved) {
      view.x = drag.ox + dx;
      view.y = drag.oy + dy;
      draw();
    }
  };
  const onUp = (e) => {
    if (!drag) return;
    const wasDrag = drag.moved;
    drag = null;
    canvas.classList.remove('dragging');
    if (!wasDrag && e.type === 'pointerup') {
      const w = toWorld(e.clientX, e.clientY);
      /* Clicking a folder label opens that folder's page. */
      const hitCluster = clusters.find((c) => w.x >= c.cx - 78 && w.x <= c.cx + 78 && w.y >= c.cy - c.r - 24 && w.y <= c.cy - c.r + 2);
      if (hitCluster && hitCluster.folderId && typeof openInternalTarget === 'function') {
        openInternalTarget('folder', hitCluster.folderId);
        return;
      }
      let best = null;
      let bd = Infinity;
      graph.notes.forEach((note) => {
        const p = pos.get(note.id);
        if (!p) return;
        const d = Math.hypot(p.x - w.x, p.y - w.y);
        if (d < bd) {
          bd = d;
          best = note;
        }
      });
      if (best && bd <= 14 / Math.max(0.3, view.k)) openInternalTarget('note', best.id);
    }
  };
  const onWheel = (e) => {
    e.preventDefault();
    const w = toWorld(e.clientX, e.clientY);
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    const nextK = clampNum(view.k * factor, 0.25, 3.2);
    view.x = w.sx - width / 2 - w.x * nextK;
    view.y = w.sy - height / 2 - w.y * nextK;
    view.k = nextK;
    draw();
  };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });

  const reset = host.querySelector('[data-web="reset"]');
  if (reset) {
    reset.addEventListener('click', () => {
      fitView();
      draw();
    });
  }

  let ro = null;
  const onResize = () => resize(false);
  if (typeof ResizeObserver === 'function') {
    ro = new ResizeObserver(() => resize(false));
    ro.observe(stage);
  } else {
    window.addEventListener('resize', onResize);
  }
  notesWebCleanup = () => {
    if (ro) ro.disconnect();
    window.removeEventListener('resize', onResize);
    canvas.removeEventListener('pointerdown', onDown);
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerup', onUp);
    canvas.removeEventListener('pointercancel', onUp);
    canvas.removeEventListener('wheel', onWheel);
  };

  resize(true);
}
