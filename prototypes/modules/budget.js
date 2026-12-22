(function (root) {
  root.OverlayProtoModules = root.OverlayProtoModules || [];
  root.OverlayProtoModules.push({
    id: 'budget',
    name: 'Monthly budget checker',
    icon: '💷',
    verdict: 'Good',
    tags: ['QOL', 'Data'],
    summary: 'Compares planned spending with income and shows what is left. Simple enough to keep a student budget in check.',
    inputs: [
      { key: 'income', label: 'Income', type: 'number', value: 1500 },
      { key: 'rows', label: 'Planned spending (category | amount)', type: 'textarea', value: 'Rent | 700\nFood | 350\nTransport | 100\nBooks | 80' },
    ],
    run(values) {
      const income = Number(values.income);
      if (!Number.isFinite(income) || income <= 0) return { headline: 'Enter a positive income', rows: [], note: 'Income is the money available for this month.' };
      const lines = String(values.rows || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
      const rows = [];
      let bad = 0;
      lines.forEach((line) => {
        const parts = line.split('|').map((s) => s.trim());
        const amount = Number(parts[1]);
        if (parts.length < 2 || !parts[0] || !Number.isFinite(amount) || amount < 0) { bad += 1; return; }
        rows.push([parts[0], amount]);
      });
      const planned = rows.reduce((sum, r) => sum + r[1], 0);
      const left = income - planned;
      const pct = Math.round((planned / income) * 100);
      return {
        headline: left >= 0 ? 'Left to spend: ' + left.toFixed(2) : 'Over budget by ' + Math.abs(left).toFixed(2),
        rows: rows.map((r) => [r[0], r[1].toFixed(2) + ' (' + Math.round((r[1] / income) * 100) + '% of income)']).concat([['Planned total', planned.toFixed(2) + ' (' + pct + '%)'], ['Income', income.toFixed(2)]]),
        note: bad ? bad + ' line' + (bad === 1 ? '' : 's') + ' skipped (use "Category | amount").' : (planned <= income ? 'Spending is ' + pct + '% of income.' : 'Spending is ' + (pct - 100) + '% above income; cut a category or raise income.'),
      };
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);
