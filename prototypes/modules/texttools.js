(function (root) {
  root.OverlayProtoModules = root.OverlayProtoModules || [];
  var STOP = { the: 1, and: 1, for: 1, that: 1, with: 1, this: 1, from: 1, have: 1, are: 1, was: 1, you: 1, not: 1, but: 1, 'with': 1, into: 1, your: 1, they: 1, will: 1, 'then': 1 };
  root.OverlayProtoModules.push({
    id: 'texttools',
    name: 'Text tools',
    icon: '🔤',
    verdict: 'Good',
    tags: ['QOL', 'Accessibility/Ease of use'],
    summary: 'Word count, reading time and top words for pasted text. Works, but Notes already shows word count and Stats covers totals.',
    inputs: [
      { key: 'text', label: 'Paste text', type: 'textarea', value: 'The scanner finds weak points on wave five. Use the scanner early, then save the heavy attacks for the second phase of the boss fight.' },
    ],
    run(values) {
      const text = String(values.text || '').trim();
      const words = text ? text.split(/\s+/).filter(Boolean) : [];
      if (!words.length) return { headline: 'No text yet', rows: [], note: 'Paste a paragraph to count it.' };
      const chars = text.length;
      const sentences = text.split(/[.!?]+(?:\s|$)/).map((s) => s.trim()).filter(Boolean).length;
      const reading = Math.max(1, Math.ceil(words.length / 200));
      const freq = new Map();
      words.forEach((w) => { const k = w.toLowerCase().replace(/[^a-z0-9'-]/g, ''); if (k.length > 2 && !STOP[k]) freq.set(k, (freq.get(k) || 0) + 1); });
      const top = [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
      return {
        headline: words.length + ' words · ' + chars + ' characters · ~' + reading + ' min read',
        rows: [['Sentences', String(sentences)], ['Avg words / sentence', sentences ? (Math.round((words.length / sentences) * 10) / 10).toString() : '0'], ['Top words', top.map((t) => t[0] + ' (' + t[1] + ')').join(', ') || 'none'], ['Longest word', words.reduce((a, b) => (b.length > a.length ? b : a), '')]],
        note: 'Reading time uses 200 words per minute. Common short words are ignored in the top list.',
      };
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);
