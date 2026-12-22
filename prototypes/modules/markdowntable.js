(function (root) {
  root.OverlayProtoModules = root.OverlayProtoModules || [];
  function parseCsv(text) {
    var rows = [];
    String(text || '').split(/\r?\n/).filter(function (l) { return l.trim(); }).forEach(function (line) {
      var row = [];
      var cur = '';
      var quoted = false;
      for (var i = 0; i < line.length; i += 1) {
        var ch = line[i];
        if (ch === '"') {
          if (quoted && line[i + 1] === '"') { cur += '"'; i += 1; }
          else quoted = !quoted;
        } else if (ch === ',' && !quoted) { row.push(cur.trim()); cur = ''; }
        else cur += ch;
      }
      row.push(cur.trim());
      rows.push(row);
    });
    return rows;
  }
  root.OverlayProtoModules.push({
    id: 'markdowntable',
    name: 'Markdown table from CSV',
    icon: '📋',
    verdict: 'Meh/Ok',
    tags: ['QOL', 'Integration', 'Data'],
    summary: 'Pastes CSV or tab-separated rows into a clean Markdown table. Works, but the existing Table dialog already covers most of this.',
    inputs: [
      { key: 'data', label: 'CSV or tab-separated data (first row = header)', type: 'textarea', value: 'Item, Qty, Note\nTent, 2, "4 person, green"\nRope, 1, 10 m' },
    ],
    run(values) {
      const raw = String(values.data || '').trim();
      if (!raw) return { headline: 'Paste some rows first', rows: [], note: 'First row is the header. Commas or tabs both work.' };
      let rows;
      if (raw.includes('\t')) rows = raw.split(/\r?\n/).filter((l) => l.trim()).map((l) => l.split('\t').map((c) => c.trim()));
      else rows = parseCsv(raw);
      rows = rows.filter((r) => r.some((c) => c)); 
      if (!rows.length) return { headline: 'No rows found', rows: [], note: '' };
      const cols = Math.max.apply(null, rows.map((r) => r.length));
      const norm = rows.map((r) => r.concat(Array(Math.max(0, cols - r.length)).fill('')));
      const esc = (c) => String(c || '').replace(/\|/g, '\\|');
      const md = [norm[0]].concat([Array(cols).fill('---')], norm.slice(1)).map((r) => '| ' + r.map(esc).join(' | ') + ' |').join('\n');
      return {
        headline: 'Table ' + rows.length + ' rows × ' + cols + ' columns',
        rows: [['Header', norm[0].join(' | ')], ['Body rows', String(rows.length - 1)]],
        code: md,
        note: 'Quoted commas are parsed; pipe characters are escaped. No merging of cells.',
      };
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);
