(function (root) {
  root.OverlayProtoModules = root.OverlayProtoModules || [];
  function syllables(word) {
    var w = String(word || '').toLowerCase().replace(/[^a-z]/g, '');
    if (!w) return 0;
    if (w.length <= 3) return 1;
    var groups = w.match(/[aeiouy]+/g);
    var n = groups ? groups.length : 1;
    if (/e$/.test(w) && !/[^aeiouy]le$/.test(w) && n > 1) n -= 1;
    return Math.max(1, n);
  }
  function gradeLabel(score) {
    if (score >= 90) return 'Very easy (5th grade)';
    if (score >= 80) return 'Easy (6th grade)';
    if (score >= 70) return 'Fairly easy (7th grade)';
    if (score >= 60) return 'Plain English (8th–9th grade)';
    if (score >= 50) return 'Fairly hard (10th–12th grade)';
    if (score >= 30) return 'Hard (college)';
    return 'Very hard (college graduate)';
  }
  function r1(v) { return Math.round(v * 10) / 10; }
  root.OverlayProtoModules.push({
    id: 'readability',
    name: 'Readability scorer',
    icon: '📖',
    verdict: 'Good',
    tags: ['Accessibility/Ease of use', 'QOL'],
    summary: 'Scores pasted text with Flesch reading ease and a grade label. Helps check whether notes or an essay are easy to read.',
    inputs: [
      { key: 'text', label: 'Paste text', type: 'textarea', value: 'The scanner finds weak points on wave five. Use the scanner early, then save the heavy attacks for the second phase of the boss fight. Timing matters more than damage here, so watch the tell before you dodge.' },
    ],
    run(values) {
      var raw = String(values.text || '');
      var text = raw.slice(0, 50000);
      var words = text.match(/[A-Za-z]+(?:['’][A-Za-z]+)*/g) || [];
      if (!words.length) return { headline: 'Paste some text first', rows: [], note: 'The scorer needs at least one word.' };
      var sentences = (text.match(/[.!?]+(?:\s|$)/g) || []).length;
      var noEnd = sentences === 0;
      if (noEnd) sentences = 1;
      var syl = words.reduce(function (sum, w) { return sum + syllables(w); }, 0);
      var wps = words.length / sentences;
      var spw = syl / words.length;
      var score = r1(206.835 - 1.015 * wps - 84.6 * spw);
      var label = gradeLabel(score);
      return {
        headline: 'Flesch ' + r1(score) + ' · ' + label,
        rows: [
          ['Flesch reading ease', r1(score) + ' (higher is easier)'],
          ['Reading level', label],
          ['Words', String(words.length)],
          ['Sentences', String(sentences)],
          ['Avg words / sentence', r1(wps).toFixed(1)],
          ['Syllables / word', (Math.round(spw * 100) / 100).toFixed(2)],
        ],
        note: (noEnd ? 'No sentence end (. ! ?) found, so the whole text counted as one sentence. ' : '')
          + 'Syllables come from a vowel-group rule, so the score is an estimate. Flesch 60–70 is plain English.'
          + (raw.length > 50000 ? ' Text was cut at 50,000 characters.' : ''),
      };
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);
