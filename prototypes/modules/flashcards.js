(function (root) {
  root.OverlayProtoModules = root.OverlayProtoModules || [];
  root.OverlayProtoModules.push({
    id: 'flashcards',
    name: 'Flashcards',
    icon: '🃏',
    verdict: 'Brilliant',
    tags: ['QOL', 'Integration', 'Onboarding'],
    summary: 'Turns "front | back" lines into a card deck and shows the first review steps. Useful for active recall from notes.',
    inputs: [
      { key: 'cards', label: 'Cards (one per line: front | back)', type: 'textarea', value: 'What is the scanner for? | Finding weak points\nWhen does the boss enrage? | At 30% HP\nHow many waves? | 12' },
    ],
    run(values) {
      const lines = String(values.cards || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
      const cards = [];
      const skipped = [];
      lines.forEach((line) => {
        const parts = line.split('|').map((s) => s.trim());
        if (parts.length >= 2 && parts[0] && parts[1]) cards.push({ front: parts[0], back: parts[1] });
        else skipped.push(line);
      });
      if (!cards.length) return { headline: 'No cards yet', rows: [], note: 'Add at least one line with a | between the front and the back.' };
      return {
        headline: cards.length + ' card' + (cards.length === 1 ? '' : 's') + ' ready' + (skipped.length ? ' · ' + skipped.length + ' line skipped' : ''),
        rows: cards.slice(0, 6).map((c, i) => ['Card ' + (i + 1), c.front + '  ->  ' + c.back]),
        note: 'Review schedule: tomorrow, then 3 days, 7 days and 14 days after each correct answer. Wrong answers come back the same day.',
      };
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);
