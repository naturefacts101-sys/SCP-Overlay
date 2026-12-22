(function (root) {
  root.OverlayProtoModules = root.OverlayProtoModules || [];
  var DIGITS = '0123456789abcdef';
  var BASES = [2, 8, 10, 16];
  function convert(value, fromBase) {
    var text = String(value == null ? '' : value).trim().replace(/[_\s]/g, '');
    if (!text) return { error: 'Type a number first' };
    var negative = false;
    if (text[0] === '-') { negative = true; text = text.slice(1); }
    else if (text[0] === '+') text = text.slice(1);
    if (/^0b/i.test(text) && fromBase === 2) text = text.slice(2);
    else if (/^0o/i.test(text) && fromBase === 8) text = text.slice(2);
    else if (/^0x/i.test(text) && fromBase === 16) text = text.slice(2);
    if (!text) return { error: 'Type a number first' };
    var n = 0;
    for (var i = 0; i < text.length; i += 1) {
      var ch = text[i].toLowerCase();
      var d = DIGITS.indexOf(ch);
      if (d < 0 || d >= fromBase) return { error: 'Digit "' + text[i] + '" does not fit base ' + fromBase };
      n = n * fromBase + d;
      if (!Number.isSafeInteger(n)) return { error: 'That number is too big (max 9,007,199,254,740,991)' };
    }
    if (negative && n !== 0) n = -n;
    return { value: n };
  }
  function render(n, base) {
    var abs = Math.abs(n);
    return (n < 0 ? '-' : '') + abs.toString(base).toUpperCase();
  }
  root.OverlayProtoModules.push({
    id: 'baseconv',
    name: 'Number base converter',
    icon: '🔢',
    verdict: 'Meh/Ok',
    tags: ['QOL', 'Accessibility/Ease of use'],
    summary: 'Shows one number in decimal, binary, octal and hex plus its bit length. Calc already converts bases, so this adds only the all-bases view.',
    inputs: [
      { key: 'value', label: 'Value', type: 'text', value: '255' },
      { key: 'fromBase', label: 'From base', type: 'select', value: '10', options: [['2', 'Binary (2)'], ['8', 'Octal (8)'], ['10', 'Decimal (10)'], ['16', 'Hex (16)']] },
      { key: 'toBase', label: 'Target base', type: 'select', value: '16', options: [['2', 'Binary (2)'], ['8', 'Octal (8)'], ['10', 'Decimal (10)'], ['16', 'Hex (16)']] },
    ],
    run(values) {
      var fromBase = BASES.indexOf(Number(values.fromBase)) >= 0 ? Number(values.fromBase) : 10;
      var toBase = BASES.indexOf(Number(values.toBase)) >= 0 ? Number(values.toBase) : 16;
      if (!String(values.value == null ? '' : values.value).trim()) return { headline: 'Type a number first', rows: [], note: 'Pick its base (2, 8, 10 or 16) and a target base.' };
      var parsed = convert(values.value, fromBase);
      if (parsed.error) return { headline: parsed.error, rows: [], note: 'Digits above 9 use A–F. Example: FF is base 16, 777 is base 8, 1010 is base 2.' };
      var n = parsed.value;
      var bits = Math.abs(n).toString(2).length;
      var shown = String(values.value).trim().toUpperCase();
      return {
        headline: shown + ' base ' + fromBase + ' = ' + render(n, toBase) + ' base ' + toBase,
        rows: [
          ['Decimal', render(n, 10)],
          ['Binary', render(n, 2)],
          ['Octal', render(n, 8)],
          ['Hex', render(n, 16)],
          ['Target (base ' + toBase + ')', render(n, toBase)],
          ['Bit length', bits + ' bit' + (bits === 1 ? '' : 's') + (n < 0 ? ' (sign ignored)' : '')],
        ],
        note: 'Calc already converts between bases. This prototype adds one view with all four bases and the bit length, so it is only a small step.',
      };
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);
