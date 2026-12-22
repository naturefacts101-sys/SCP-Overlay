'use strict';

(function () {
  const ORDER = { Brilliant: 0, Great: 1, Good: 2, 'Meh/Ok': 3, Worse: 4 };
  const CLASS = { Brilliant: 'Brilliant', Great: 'Great', Good: 'Good', 'Meh/Ok': 'meh-ok', Worse: 'Worse' };
  const mods = (window.OverlayProtoModules || []).slice().sort((a, b) => {
    const oa = ORDER[a.verdict] == null ? 9 : ORDER[a.verdict];
    const ob = ORDER[b.verdict] == null ? 9 : ORDER[b.verdict];
    return (oa - ob) || a.name.localeCompare(b.name);
  });
  const list = document.getElementById('modList');
  const panel = document.getElementById('modPanel');
  let activeId = null;

  const esc = (value) =>
    String(value == null ? '' : value).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const pillClass = (verdict) => CLASS[verdict] || 'Worse';
  const modTags = (mod) => (Array.isArray(mod.tags) ? mod.tags : []);

  function tagsHtml(tags, limit) {
    const list = Array.isArray(tags) ? tags : [];
    const shown = limit ? list.slice(0, limit) : list;
    const more = limit && list.length > limit ? '<span class="tag">+' + (list.length - limit) + '</span>' : '';
    return shown.map((t) => '<span class="tag">' + esc(t) + '</span>').join('') + more;
  }

  function defaultValues(mod) {
    const out = {};
    mod.inputs.forEach((field) => {
      out[field.key] = field.type === 'number' ? Number(field.value) : field.value;
    });
    return out;
  }

  function readValues(mod, root) {
    const out = {};
    mod.inputs.forEach((field) => {
      const el = root.querySelector('[data-field="' + field.key + '"]');
      out[field.key] = field.type === 'number' ? Number(el.value) : el.value;
    });
    return out;
  }

  function renderList() {
    list.innerHTML = '';
    let lastVerdict = null;
    mods.forEach((mod) => {
      if (mod.verdict !== lastVerdict) {
        const h = document.createElement('h2');
        h.textContent = mod.verdict;
        list.append(h);
        lastVerdict = mod.verdict;
      }
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'modbtn' + (mod.id === activeId ? ' active' : '');
      btn.dataset.mod = mod.id;
      btn.title = modTags(mod).join(', ');
      btn.innerHTML = '<span class="ico" aria-hidden="true">' + esc(mod.icon) + '</span><span class="nm">' + esc(mod.name) + '</span><span class="pill ' + pillClass(mod.verdict) + '">' + esc(mod.verdict) + '</span><span class="modtags">' + tagsHtml(modTags(mod), 2) + '</span>';
      btn.addEventListener('click', () => select(mod.id));
      list.append(btn);
    });
  }

  function renderResult(mod, result) {
    const host = panel.querySelector('.result');
    const rows = Array.isArray(result.rows) && result.rows.length
      ? '<table><tbody>' + result.rows.map((r) => '<tr><td>' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td></tr>').join('') + '</tbody></table>'
      : '';
    const code = result.code ? '<pre>' + esc(result.code) + '</pre>' : '';
    const note = result.note ? '<p class="note">' + esc(result.note) + '</p>' : '';
    host.innerHTML = '<h3>' + esc(result.headline || 'Done') + '</h3>' + rows + code + note;
  }

  function runActive() {
    const mod = mods.find((m) => m.id === activeId);
    if (!mod) return;
    const host = panel.querySelector('.result');
    try {
      const result = mod.run(readValues(mod, panel)) || {};
      renderResult(mod, result);
    } catch (err) {
      renderResult(mod, { headline: 'Run failed', rows: [], note: String(err && err.message ? err.message : err) });
    }
  }

  function select(id) {
    const mod = mods.find((m) => m.id === id) || mods[0];
    if (!mod) return;
    activeId = mod.id;
    renderList();
    panel.dataset.mod = mod.id;
    const fields = mod.inputs
      .map((field) => {
        const value = field.type === 'number' ? Number(field.value) : field.value;
        let control;
        if (field.type === 'textarea') control = '<textarea data-field="' + esc(field.key) + '">' + esc(value) + '</textarea>';
        else if (field.type === 'select') control = '<select data-field="' + esc(field.key) + '">' + field.options.map((o) => '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(value) ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select>';
        else control = '<input data-field="' + esc(field.key) + '" type="' + (field.type === 'number' ? 'number' : 'text') + '" value="' + esc(value) + '" />';
        return '<div class="field"><label>' + esc(field.label) + '</label>' + control + '</div>';
      })
      .join('');
    panel.innerHTML =
      '<div class="panel-head"><h2>' + esc(mod.icon) + ' ' + esc(mod.name) + '</h2><span class="pill ' + pillClass(mod.verdict) + '">' + esc(mod.verdict) + '</span></div>' +
      '<p class="summary">' + esc(mod.summary) + '</p>' +
      '<div class="tags" aria-label="Tags">' + tagsHtml(modTags(mod)) + '</div>' +
      '<div class="fields">' + fields + '</div>' +
      '<button class="run" type="button" id="modRun">Run</button>' +
      '<div class="result" aria-live="polite"></div>';
    panel.querySelector('#modRun').addEventListener('click', runActive);
    runActive();
  }

  renderList();
  select(mods[0] && mods[0].id);
})();
