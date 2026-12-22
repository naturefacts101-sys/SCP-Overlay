(function (root) {
  root.OverlayProtoModules = root.OverlayProtoModules || [];
  root.OverlayProtoModules.push({
    id: 'typingtest',
    name: 'Typing speed test',
    icon: '⌨️',
    verdict: 'Great',
    tags: ['QOL', 'Accessibility/Ease of use'],
    summary: 'Compares typed text with a target line and reports words per minute, accuracy and errors. A quick practice drill for faster note taking.',
    inputs: [
      { key: 'target', label: 'Text to type', type: 'textarea', value: 'The scanner finds weak points on wave five. Use the scanner early, then save heavy attacks for the second phase.' },
      { key: 'typed', label: 'What you typed', type: 'textarea', value: 'The scanner finds weak points on wave five. Use the scanner early, then save heavy attacks for the second phase.' },
      { key: 'seconds', label: 'Time taken (seconds)', type: 'number', value: 30 },
    ],
    run(values) {
      const target = String(values.target || '').slice(0, 20000);
      const typed = String(values.typed || '').slice(0, 20000);
      if (!target.trim()) return { headline: 'Add a text to type', rows: [], note: 'Paste a short paragraph into the first box.' };
      if (!typed.trim()) return { headline: 'Type the text first', rows: [], note: 'Words per minute starts at 0 until you type something.' };
      const seconds = Number(values.seconds);
      if (!Number.isFinite(seconds) || seconds <= 0) return { headline: 'Time must be more than 0 seconds', rows: [], note: 'Use the stopwatch, then enter its seconds here.' };
      const secs = Math.min(3600, Math.max(1, seconds));
      const typedWords = typed.trim().split(/\s+/).filter(Boolean).length;
      const targetWords = target.trim().split(/\s+/).filter(Boolean).length;
      const wpm = Math.round(typedWords / (secs / 60));
      const maxLen = Math.max(target.length, typed.length);
      let matches = 0;
      for (let i = 0; i < maxLen; i += 1) { if (target[i] === typed[i]) matches += 1; }
      const errors = maxLen - matches;
      const accuracy = maxLen ? Math.max(0, Math.round((matches / maxLen) * 100)) : 0;
      return {
        headline: wpm + ' WPM · ' + accuracy + '% accuracy · ' + errors + ' error' + (errors === 1 ? '' : 's'),
        rows: [
          ['Words per minute', String(wpm)],
          ['Accuracy', accuracy + '%'],
          ['Errors', errors + ' character' + (errors === 1 ? '' : 's') + ' wrong or missing'],
          ['Typed words', typedWords + ' of ' + targetWords + ' target words'],
          ['Time', secs + ' s'],
        ],
        note: 'WPM counts typed words over the time. Accuracy compares characters by position, so one missing letter shifts every letter after it.',
      };
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);
