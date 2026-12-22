(function (root) {
  root.OverlayProtoModules = root.OverlayProtoModules || [];
  var FORMULAS = [
    { name: 'Area of a circle', formula: 'A = pi * r^2', tags: 'geometry circle area math' },
    { name: 'Quadratic formula', formula: 'x = (-b +/- sqrt(b^2 - 4ac)) / (2a)', tags: 'algebra quadratic roots math' },
    { name: 'Speed', formula: 'v = distance / time', tags: 'physics speed motion' },
    { name: 'Ohm law', formula: 'V = I * R', tags: 'physics electricity ohm voltage' },
    { name: 'Percent change', formula: '((new - old) / old) * 100', tags: 'math percentage change' },
    { name: 'Compound interest', formula: 'A = P * (1 + r/n)^(n*t)', tags: 'finance interest money' },
    { name: 'Ideal gas law', formula: 'P * V = n * R * T', tags: 'chemistry physics gas' },
    { name: 'Density', formula: 'density = mass / volume', tags: 'physics chemistry density' },
  ];
  root.OverlayProtoModules.push({
    id: 'formulas',
    name: 'Formula sheet lookup',
    icon: '🧮',
    verdict: 'Good',
    tags: ['QOL', 'Integration', 'Accessibility/Ease of use'],
    summary: 'Searches a small built-in formula list. Quick reference is nice, but it overlaps Help and users quickly want editable formulas.',
    inputs: [
      { key: 'query', label: 'Search formulas', type: 'text', value: 'area' },
    ],
    run(values) {
      const q = String(values.query || '').trim().toLowerCase();
      const hits = FORMULAS.filter((f) => !q || (f.name + ' ' + f.formula + ' ' + f.tags).toLowerCase().includes(q));
      if (!hits.length) return { headline: 'No formula matches "' + q + '"', rows: [], note: 'Try: area, quadratic, speed, ohm, percent, interest, gas, density.' };
      return {
        headline: hits.length + ' formula' + (hits.length === 1 ? '' : 's') + ' found',
        rows: hits.map((f) => [f.name, f.formula]),
        note: 'Static list of ' + FORMULAS.length + ' formulas. A real module would need categories and custom entries in Notes.',
      };
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);
