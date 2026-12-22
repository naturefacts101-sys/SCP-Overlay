(function (root) {
  root.OverlayProtoModules = root.OverlayProtoModules || [];
  var WORD = /([A-Za-z]+(?:['’][A-Za-z]+)?)/;
  function convert(text) {
    var changed = 0; var short = 0; var words = 0;
    var out = String(text).split(WORD).map(function (part) {
      if (!/^[A-Za-z]/.test(part)) return part;
      words += 1;
      var letters = part.replace(/[^A-Za-z]/g, '').length;
      if (letters <= 2) { short += 1; return part; }
      var n = Math.max(1, Math.round(letters * 0.4));
      changed += 1;
      return '**' + part.slice(0, n) + '**' + part.slice(n);
    }).join('');
    return { out: out, changed: changed, short: short, words: words };
  }
  root.OverlayProtoModules.push({
    id: 'bionic',
    name: 'Bionic reading converter',
    icon: '👓',
    verdict: 'Good',
    tags: ['Accessibility/Ease of use', 'Look/Feel', 'QOL'],
    summary: 'Bolds the first part of each word in pasted text. Some readers find it easier to scan; the result is Markdown that fits in a note.',
    inputs: [
      { key: 'text', label: 'Paste text', type: 'textarea', value: 'The scanner finds weak points on wave five. Use the scanner early, then save the heavy attacks for the second phase of the boss fight.' },
    ],
    run(values) {
      var raw = String(values.text || '');
      var text = raw.slice(0, 20000);
      if (!text.trim()) return { headline: 'Paste some text first', rows: [], note: 'Bionic reading bolds the first part of each word.' };
      var r = convert(text);
      if (!r.words) return { headline: 'No words found', rows: [], note: 'Add text with letters to bold.' };
      return {
        headline: r.changed + ' of ' + r.words + ' words bolded · Markdown ready',
        rows: [
          ['Words', String(r.words)],
          ['Bolded words', String(r.changed)],
          ['Short words left plain', String(r.short)],
          ['Rule', 'bold round(letters × 0.4) letters, at least 1, for words of 3+ letters'],
          ['Input cut', raw.length > 20000 ? 'yes, at 20,000 characters' : 'no'],
        ],
        code: r.out,
        note: 'Roughly 40% of each word is bolded, a common bionic-reading pattern. The output uses **bold** Markdown, so it can go straight into a note. One- and two-letter words stay plain.',
      };
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);
