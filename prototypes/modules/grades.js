(function (root) {
  root.OverlayProtoModules = root.OverlayProtoModules || [];
  root.OverlayProtoModules.push({
    id: 'grades',
    name: 'Weighted grade calculator',
    icon: '📊',
    verdict: 'Great',
    tags: ['QOL'],
    summary: 'Works out a weighted course grade from scores and weights and flags when the weights do not add up to 100%.',
    inputs: [
      { key: 'rows', label: 'Items (name | score | weight%)', type: 'textarea', value: 'Homework | 80 | 20\nQuizzes | 90 | 30\nFinal exam | 85 | 50' },
    ],
    run(values) {
      const lines = String(values.rows || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
      const items = [];
      lines.forEach((line) => {
        const parts = line.split('|').map((s) => s.trim());
        let name = 'Item'; let score; let weight;
        if (parts.length >= 3) { name = parts[0]; score = Number(parts[1]); weight = Number(parts[2]); }
        else if (parts.length === 2) { score = Number(parts[0]); weight = Number(parts[1]); }
        if (Number.isFinite(score) && Number.isFinite(weight) && weight > 0) items.push({ name, score: Math.min(100, Math.max(0, score)), weight });
      });
      if (!items.length) return { headline: 'No valid rows', rows: [], note: 'Use "Name | score | weight" or "score | weight", for example "Final | 85 | 50".' };
      const totalWeight = items.reduce((sum, it) => sum + it.weight, 0);
      const average = items.reduce((sum, it) => sum + it.score * it.weight, 0) / totalWeight;
      const letter = average >= 90 ? 'A' : average >= 80 ? 'B' : average >= 70 ? 'C' : average >= 60 ? 'D' : 'F';
      const neededForA = ((90 * totalWeight - items.reduce((sum, it) => sum + it.score * it.weight, 0)) / 100);
      return {
        headline: 'Weighted grade ' + (Math.round(average * 100) / 100) + '% (' + letter + ')',
        rows: items.map((it) => [it.name, it.score + '% x ' + it.weight + '%']).concat([['Total weight', totalWeight + '%']]),
        note: Math.abs(totalWeight - 100) > 0.01
          ? 'Weights add up to ' + totalWeight + '%, so the result was scaled by the total weight. Check for a missing item.'
          : 'Weights add up to 100%. This score is ' + (Math.max(0, Math.round(neededForA * 10) / 10)) + ' points away from a 90% average.',
      };
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);
