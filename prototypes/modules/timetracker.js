(function (root) {
  root.OverlayProtoModules = root.OverlayProtoModules || [];
  root.OverlayProtoModules.push({
    id: 'timetracker',
    name: 'Study time log',
    icon: '⏱️',
    verdict: 'Great',
    tags: ['QOL', 'Data', 'Integration'],
    summary: 'Adds up minutes per subject and shows where the study time went. Useful next to the stopwatch and Stats.',
    inputs: [
      { key: 'rows', label: 'Sessions (subject | minutes)', type: 'textarea', value: 'Math | 30\nBiology | 45\nMath | 30\nHistory | 45' },
    ],
    run(values) {
      const lines = String(values.rows || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
      const totals = new Map();
      let bad = 0;
      lines.forEach((line) => {
        const parts = line.split('|').map((s) => s.trim());
        const mins = Number(parts[1]);
        if (parts.length < 2 || !parts[0] || !Number.isFinite(mins) || mins <= 0) { bad += 1; return; }
        totals.set(parts[0], (totals.get(parts[0]) || 0) + mins);
      });
      const entries = [...totals.entries()].sort((a, b) => b[1] - a[1]);
      if (!entries.length) return { headline: 'No sessions', rows: [], note: 'Use "Subject | minutes", for example "Math | 30".' };
      const total = entries.reduce((sum, e) => sum + e[1], 0);
      const fmt = (m) => (m >= 60 ? Math.floor(m / 60) + 'h ' + (m % 60 ? (m % 60) + 'm' : '').trim() : m + 'm');
      return {
        headline: fmt(total) + ' total · ' + entries.length + ' subject' + (entries.length === 1 ? '' : 's') + ' · top: ' + entries[0][0],
        rows: entries.map((e) => [e[0], fmt(e[1]) + ' (' + Math.round((e[1] / total) * 100) + '%)']),
        note: bad ? bad + ' line' + (bad === 1 ? '' : 's') + ' skipped (need a subject and a positive number of minutes).' : 'All lines parsed. Percentages round to the nearest whole number.',
      };
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);
