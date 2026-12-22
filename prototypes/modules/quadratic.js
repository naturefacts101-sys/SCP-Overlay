(function (root) {
  root.OverlayProtoModules = root.OverlayProtoModules || [];
  function num(v) {
    if (v === '' || v == null) return NaN;
    var n = Number(v);
    return Number.isFinite(n) ? n : NaN;
  }
  function r4(v) { return String(Math.round(v * 10000) / 10000); }
  root.OverlayProtoModules.push({
    id: 'quadratic',
    name: 'Quadratic solver',
    icon: '📈',
    verdict: 'Great',
    tags: ['QOL', 'Accessibility/Ease of use'],
    summary: 'Solves ax² + bx + c = 0 with real or complex roots, the vertex and the working steps. Saves time on algebra homework.',
    inputs: [
      { key: 'a', label: 'a', type: 'number', value: 1 },
      { key: 'b', label: 'b', type: 'number', value: -3 },
      { key: 'c', label: 'c', type: 'number', value: 2 },
    ],
    run(values) {
      var a = num(values.a); var b = num(values.b); var c = num(values.c);
      if ([a, b, c].some(function (v) { return Number.isNaN(v); })) return { headline: 'Enter numbers for a, b and c', rows: [], note: 'Example: a = 1, b = -3, c = 2 gives x = 1 and x = 2.' };
      if (Math.abs(a) > 1e12 || Math.abs(b) > 1e12 || Math.abs(c) > 1e12) return { headline: 'Numbers are too large', rows: [], note: 'Keep a, b and c under 1,000,000,000,000.' };
      if (a === 0) {
        if (b === 0) return { headline: c === 0 ? 'Every x works' : 'No solution', rows: [['Equation', '0·x + ' + r4(c) + ' = 0']], note: 'a and b are both 0, so this is not a quadratic and there is no single root to find.' };
        var lin = -c / b;
        return {
          headline: 'Not quadratic (a = 0) · linear root x = ' + r4(lin),
          rows: [['Equation', r4(b) + 'x + ' + r4(c) + ' = 0'], ['Root', 'x = ' + r4(lin)]],
          code: 'a = 0, so the equation is linear\n' + r4(b) + 'x + ' + r4(c) + ' = 0\nx = -c / b = ' + r4(lin),
          note: 'a = 0 turns the curve into a straight line, so the quadratic formula cannot run.',
        };
      }
      var disc = b * b - 4 * a * c;
      var h = -b / (2 * a);
      var k = a * h * h + b * h + c;
      var rows = [['Discriminant (Δ)', r4(disc)], ['Vertex', '(' + r4(h) + ', ' + r4(k) + ')'], ['Axis of symmetry', 'x = ' + r4(h)]];
      var steps = ['a = ' + r4(a) + ', b = ' + r4(b) + ', c = ' + r4(c), 'Δ = b² − 4ac = ' + r4(b) + '² − 4·' + r4(a) + '·' + r4(c) + ' = ' + r4(disc)];
      var headline;
      if (disc > 0) {
        var s = Math.sqrt(disc);
        var roots = [(-b - s) / (2 * a), (-b + s) / (2 * a)].sort(function (x, y) { return x - y; });
        rows.unshift(['Root 1', 'x = ' + r4(roots[0])], ['Root 2', 'x = ' + r4(roots[1])]);
        steps.push('x = (-b ± √Δ) / 2a = (' + r4(-b) + ' ± ' + r4(s) + ') / ' + r4(2 * a), 'x₁ = ' + r4(roots[0]) + ', x₂ = ' + r4(roots[1]));
        headline = 'Two real roots: x = ' + r4(roots[0]) + ' and x = ' + r4(roots[1]);
      } else if (disc === 0) {
        var root = -b / (2 * a);
        rows.unshift(['Repeated root', 'x = ' + r4(root)]);
        steps.push('Δ = 0, so there is one repeated root: x = -b / 2a = ' + r4(root));
        headline = 'One repeated root: x = ' + r4(root);
      } else {
        var re = h;
        var im = Math.sqrt(-disc) / (2 * Math.abs(a));
        rows.unshift(['Complex roots', 'x = ' + r4(re) + ' ± ' + r4(im) + 'i']);
        steps.push('Δ < 0, so the roots are complex: x = ' + r4(re) + ' ± ' + r4(im) + 'i');
        headline = 'Two complex roots: x = ' + r4(re) + ' ± ' + r4(im) + 'i';
      }
      steps.push('Vertex: x = -b / 2a = ' + r4(h) + ', y = ' + r4(k));
      return {
        headline: headline,
        rows: rows,
        code: steps.join('\n'),
        note: 'Results are rounded to 4 decimals. When Δ < 0 the roots come as a real part plus or minus an imaginary part i.'
          + (disc === 0 ? ' Δ = 0 means the curve touches the x-axis once.' : ''),
      };
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);
