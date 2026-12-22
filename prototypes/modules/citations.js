(function (root) {
  root.OverlayProtoModules = root.OverlayProtoModules || [];
  function shortAuthor(author) {
    var parts = String(author || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean);
    if (parts.length >= 2) return parts[0] + ', ' + parts.slice(1).map(function (p) { return p[0].toUpperCase() + '.'; }).join(' ');
    var words = String(author || '').trim().split(/\s+/).filter(Boolean);
    if (words.length >= 2) return words[words.length - 1] + ', ' + words.slice(0, -1).map(function (w) { return w[0].toUpperCase() + '.'; }).join(' ');
    return String(author || '').trim();
  }
  root.OverlayProtoModules.push({
    id: 'citations',
    name: 'Citation formatter',
    icon: '📚',
    verdict: 'Good',
    tags: ['QOL', 'Integration'],
    summary: 'Formats a book, article or web page as an APA or MLA reference. Handy for essays next to Notes.',
    inputs: [
      { key: 'style', label: 'Style', type: 'select', value: 'APA', options: [['APA', 'APA 7'], ['MLA', 'MLA 9']] },
      { key: 'author', label: 'Author (Last, First)', type: 'text', value: 'Doe, Jane' },
      { key: 'year', label: 'Year', type: 'text', value: '2024' },
      { key: 'title', label: 'Title', type: 'text', value: 'Study habits that stick' },
      { key: 'source', label: 'Publisher or journal', type: 'text', value: 'Overlay Press' },
      { key: 'url', label: 'URL (optional)', type: 'text', value: 'https://example.com/study' },
    ],
    run(values) {
      var author = String(values.author || '').trim();
      var year = String(values.year || '').trim() || 'n.d.';
      var title = String(values.title || '').trim() || 'Untitled';
      var source = String(values.source || '').trim();
      var url = String(values.url || '').trim();
      if (!author) return { headline: 'Add an author', rows: [], note: 'Use "Last, First" for one author, or "Last, First, Second Author" for two.' };
      var text;
      if (values.style === 'MLA') {
        text = shortAuthor(author).replace(/\.$/, '') + '. "' + title + '." ' + (source ? source + ', ' : '') + year + (url ? '. ' + url : '') + '.';
      } else {
        text = shortAuthor(author) + ' (' + year + '). ' + title + '. ' + (source ? source + '. ' : '') + (url ? url : '');
        text = text.replace(/\.\s*$/, '') + '.';
      }
      return {
        headline: (values.style === 'MLA' ? 'MLA' : 'APA') + ' reference ready',
        rows: [['Reference', text], ['In-text', values.style === 'MLA' ? '(' + String(author).split(',')[0] + ')' : '(' + String(author).split(',')[0] + ', ' + year + ')']],
        note: 'Check the exact edition rules for edited books or more than two authors before you submit.',
      };
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);
