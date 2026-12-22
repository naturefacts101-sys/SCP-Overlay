(function (root) {
  root.OverlayProtoModules = root.OverlayProtoModules || [];
  var YES = /^(y|yes|1|true|urgent|important|u|i)$/i;
  var NO = /^(n|no|0|false|-)$/i;
  function flag(text) {
    var t = String(text == null ? '' : text).trim();
    if (YES.test(t)) return true;
    if (NO.test(t)) return false;
    return null;
  }
  function quadrant(task) {
    if (task.urgent && task.important) return 0;
    if (!task.urgent && task.important) return 1;
    if (task.urgent && !task.important) return 2;
    return 3;
  }
  var NAMES = ['Do first', 'Schedule', 'Delegate', 'Drop'];
  var HINTS = ['Urgent + important', 'Important, not urgent', 'Urgent, not important', 'Neither'];
  root.OverlayProtoModules.push({
    id: 'prioritymatrix',
    name: 'Priority matrix',
    icon: '🎯',
    verdict: 'Good',
    tags: ['QOL', 'Integration'],
    summary: 'Sorts a task list into four quadrants by urgent and important flags. Turns a messy list into a clear order of work.',
    inputs: [
      { key: 'rows', label: 'Tasks (task | urgent? | important?)', type: 'textarea', value: 'Submit lab report | yes | yes\nRead chapter 4 | no | yes\nReply to club chat | yes | no\nTidy desk | no | no' },
    ],
    run(values) {
      var lines = String(values.rows || '').split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
      var extra = Math.max(0, lines.length - 200);
      var buckets = [[], [], [], []];
      var bad = 0;
      lines.slice(0, 200).forEach(function (line) {
        var parts = line.split('|').map(function (s) { return s.trim(); });
        if (parts.length < 3 || !parts[0]) { bad += 1; return; }
        var urgent = flag(parts[1]);
        var important = flag(parts[2]);
        if (urgent === null || important === null) { bad += 1; return; }
        var task = { text: parts[0], urgent: urgent, important: important };
        buckets[quadrant(task)].push(parts[0]);
      });
      bad += extra;
      var total = buckets.reduce(function (sum, b) { return sum + b.length; }, 0);
      if (!total) return { headline: 'No valid tasks', rows: [], note: 'Use "Task | urgent? | important?" with yes or no, for example "Submit lab report | yes | yes".' };
      var rows = buckets.map(function (b, i) { return [NAMES[i] + ' (' + HINTS[i] + ')', b.length ? b.join(' · ') : '—']; });
      if (bad) rows.push(['Skipped', bad + ' bad line' + (bad === 1 ? '' : 's')]);
      var code = buckets.map(function (b, i) { return '## ' + NAMES[i] + '\n' + (b.length ? b.map(function (t) { return '- [ ] ' + t; }).join('\n') : '- (none)'); }).join('\n\n');
      return {
        headline: total + ' task' + (total === 1 ? '' : 's') + ' · ' + NAMES.map(function (n, i) { return n + ' ' + buckets[i].length; }).join(' · '),
        rows: rows,
        code: code,
        note: 'Urgent means it needs doing today; important means it moves a goal forward. The "Do first" list is ready to paste into a checklist.'
          + (bad ? ' ' + bad + ' line' + (bad === 1 ? '' : 's') + ' skipped.' : ''),
      };
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);
