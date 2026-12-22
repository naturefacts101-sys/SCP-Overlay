(function (root) {
  root.OverlayProtoModules = root.OverlayProtoModules || [];
  var TASK = /^\s*[-*+]\s*\[([ xX])\]\s+(.+?)\s*$/;
  var TODO = /^\s*(?:TODO|TASK|TO\s*DO)\s*:?\s+(.+?)\s*$/i;
  function extract(text) {
    var lines = String(text || '').split('\n');
    var tasks = [];
    var skipped = 0;
    var extra = 0;
    lines.forEach(function (line) {
      if (!line.trim()) return;
      var m = TASK.exec(line);
      if (m) {
        if (tasks.length >= 200) { extra += 1; return; }
        tasks.push({ done: m[1].toLowerCase() === 'x', text: m[2].replace(/\s+/g, ' ') });
        return;
      }
      m = TODO.exec(line);
      if (m && m[1]) {
        if (tasks.length >= 200) { extra += 1; return; }
        tasks.push({ done: false, text: m[1].replace(/\s+/g, ' ') });
        return;
      }
      skipped += 1;
    });
    return { tasks: tasks, skipped: skipped, extra: extra };
  }
  root.OverlayProtoModules.push({
    id: 'checklistextract',
    name: 'Checklist extractor',
    icon: '☑️',
    verdict: 'Great',
    tags: ['Integration', 'QOL', 'Accessibility/Ease of use'],
    summary: 'Pulls checkbox and TODO lines out of pasted notes and rebuilds them as a clean checklist. Bridges Notes and Checklist without retyping.',
    inputs: [
      { key: 'text', label: 'Paste notes (Markdown checkboxes, TODO lines)', type: 'textarea', value: 'Lab prep\n- [ ] Read chapter 4\n- [x] Print lab sheet\n* [ ] Charge laptop\nTODO: Pack bag\n- Buy snacks\nPlain line' },
    ],
    run(values) {
      var rawAll = String(values.text || '');
      var raw = rawAll.replace(/\r\n?/g, '\n').slice(0, 40000);
      if (!raw.trim()) return { headline: 'Paste a list first', rows: [], note: 'Lines like "- [ ] Read chapter 4", "- [x] Done task" or "TODO: Pack bag" become tasks.' };
      var scanned = raw.split('\n').filter(function (l) { return l.trim(); }).length;
      var r = extract(raw);
      if (!r.tasks.length) return { headline: 'No checklist lines found', rows: [['Lines scanned', String(scanned)]], note: 'Use "- [ ] task" for open, "- [x] task" for done, or "TODO: task".' };
      var done = r.tasks.filter(function (t) { return t.done; }).length;
      var open = r.tasks.length - done;
      var code = r.tasks.map(function (t) { return '- [' + (t.done ? 'x' : ' ') + '] ' + t.text; }).join('\n');
      var rows = [['Open', String(open)], ['Done', String(done)], ['Lines scanned', String(scanned)], ['Non-task lines skipped', String(r.skipped)]];
      if (r.extra) rows.push(['Tasks not listed', r.extra + ' (first 200 shown)']);
      return {
        headline: r.tasks.length + ' task' + (r.tasks.length === 1 ? '' : 's') + ' extracted · ' + open + ' open, ' + done + ' done',
        rows: rows,
        code: code,
        note: 'Checkbox and TODO lines keep their state. Plain bullets and headings are skipped. Paste the checklist into a note or a checklist template.'
          + (r.skipped ? ' ' + r.skipped + ' line' + (r.skipped === 1 ? '' : 's') + ' skipped.' : '')
          + (rawAll.length > 40000 ? ' Text was cut at 40,000 characters.' : ''),
      };
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);
