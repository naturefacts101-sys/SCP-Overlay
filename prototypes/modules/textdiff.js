(function (root) {
  root.OverlayProtoModules = root.OverlayProtoModules || [];
  var MAX_LINES = 300;
  var MAX_CHARS = 40000;
  function toLines(text) {
    var clean = String(text == null ? '' : text).replace(/\r\n?/g, '\n').replace(/\n+$/, '');
    if (!clean) return [];
    return clean.split('\n').map(function (l) { return l.replace(/\s+$/, ''); });
  }
  function diff(a, b) {
    var n = a.length; var m = b.length;
    var dp = [];
    for (var i = 0; i <= n; i += 1) dp.push(new Array(m + 1).fill(0));
    for (var x = n - 1; x >= 0; x -= 1) {
      for (var y = m - 1; y >= 0; y -= 1) {
        dp[x][y] = a[x] === b[y] ? dp[x + 1][y + 1] + 1 : Math.max(dp[x + 1][y], dp[x][y + 1]);
      }
    }
    var ops = [];
    var p = 0; var q = 0;
    while (p < n && q < m) {
      if (a[p] === b[q]) { ops.push(['same', a[p]]); p += 1; q += 1; }
      else if (dp[p + 1][q] >= dp[p][q + 1]) { ops.push(['removed', a[p]]); p += 1; }
      else { ops.push(['added', b[q]]); q += 1; }
    }
    while (p < n) { ops.push(['removed', a[p]]); p += 1; }
    while (q < m) { ops.push(['added', b[q]]); q += 1; }
    return ops;
  }
  root.OverlayProtoModules.push({
    id: 'textdiff',
    name: 'Text diff checker',
    icon: '🔍',
    verdict: 'Good',
    tags: ['QOL', 'Data', 'Integration'],
    summary: 'Compares two blocks of text line by line and lists what was added, removed or kept. Useful for checking edited notes or draft changes.',
    inputs: [
      { key: 'a', label: 'Old text', type: 'textarea', value: 'Wave 5 bug\nUse the scanner\nSave heavy attacks\nBoss enrages at 30%' },
      { key: 'b', label: 'New text', type: 'textarea', value: 'Wave 5 bug\nUse the scanner early\nSave heavy attacks\nBoss enrages at 25%\nFinal phase: dodge left' },
    ],
    run(values) {
      var aRawAll = String(values.a == null ? '' : values.a);
      var bRawAll = String(values.b == null ? '' : values.b);
      if (!aRawAll.trim() && !bRawAll.trim()) return { headline: 'Paste two texts to compare', rows: [], note: 'Put the old text in the first box and the new text in the second.' };
      var cut = '';
      if (aRawAll.length > MAX_CHARS || bRawAll.length > MAX_CHARS) cut += ' Text was cut at ' + MAX_CHARS + ' characters per side.';
      var aLines = toLines(aRawAll.slice(0, MAX_CHARS));
      var bLines = toLines(bRawAll.slice(0, MAX_CHARS));
      if (aLines.length > MAX_LINES) { aLines = aLines.slice(0, MAX_LINES); cut += ' Old text capped at ' + MAX_LINES + ' lines.'; }
      if (bLines.length > MAX_LINES) { bLines = bLines.slice(0, MAX_LINES); cut += ' New text capped at ' + MAX_LINES + ' lines.'; }
      var ops = diff(aLines, bLines);
      var added = 0; var removed = 0; var same = 0;
      ops.forEach(function (o) { if (o[0] === 'added') added += 1; else if (o[0] === 'removed') removed += 1; else same += 1; });
      var preview = ops.slice(0, 40).map(function (o) { return (o[0] === 'same' ? '  ' : o[0] === 'removed' ? '- ' : '+ ') + o[1]; }).join('\n');
      if (ops.length > 40) preview += '\n… ' + (ops.length - 40) + ' more lines';
      var identical = added === 0 && removed === 0;
      var headline = identical
        ? 'No differences · ' + same + ' line' + (same === 1 ? '' : 's') + ' same'
        : '+' + added + ' added · -' + removed + ' removed · ' + same + ' same';
      return {
        headline: headline,
        rows: [
          ['Added', String(added)],
          ['Removed', String(removed)],
          ['Unchanged', String(same)],
          ['Lines in old text', String(aLines.length)],
          ['Lines in new text', String(bLines.length)],
        ],
        code: preview,
        note: (identical ? 'Both texts have the same lines. ' : '') + 'Line-by-line comparison; trailing spaces are ignored. A changed line shows as one removed line and one added line.' + cut,
      };
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);
