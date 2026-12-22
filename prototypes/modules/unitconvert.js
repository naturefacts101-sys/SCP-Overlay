(function (root) {
  root.OverlayProtoModules = root.OverlayProtoModules || [];
  var LENGTH = { m: 1, km: 1000, cm: 0.01, mi: 1609.344, ft: 0.3048, in: 0.0254 };
  var MASS = { g: 1, kg: 1000, lb: 453.59237, oz: 28.349523125 };
  var TEMP = ['c', 'f', 'k'];
  function round(v, places) {
    var p = Math.pow(10, places == null ? 4 : places);
    return Math.round(v * p) / p;
  }
  function convert(category, value, from, to) {
    var f = String(from || '').toLowerCase();
    var t = String(to || '').toLowerCase();
    var n = Number(value);
    if (!Number.isFinite(n)) return null;
    if (category === 'temperature') {
      if (TEMP.indexOf(f) < 0 || TEMP.indexOf(t) < 0) return null;
      var c = f === 'c' ? n : f === 'f' ? (n - 32) * 5 / 9 : n - 273.15;
      return t === 'c' ? c : t === 'f' ? c * 9 / 5 + 32 : c + 273.15;
    }
    var table = category === 'mass' ? MASS : LENGTH;
    if (!Object.prototype.hasOwnProperty.call(table, f) || !Object.prototype.hasOwnProperty.call(table, t)) return null;
    return n * table[f] / table[t];
  }
  root.OverlayProtoModules.push({
    id: 'unitconvert',
    name: 'Unit converter',
    icon: '📐',
    verdict: 'Great',
    tags: ['QOL', 'Accessibility/Ease of use'],
    summary: 'Converts length, mass and temperature units. Useful for science homework without leaving the app.',
    inputs: [
      { key: 'category', label: 'Category', type: 'select', value: 'length', options: [['length', 'Length'], ['mass', 'Mass'], ['temperature', 'Temperature']] },
      { key: 'value', label: 'Value', type: 'number', value: 5 },
      { key: 'from', label: 'From unit', type: 'select', value: 'km', options: [['m', 'metres (m)'], ['km', 'kilometres (km)'], ['cm', 'centimetres (cm)'], ['mi', 'miles (mi)'], ['ft', 'feet (ft)'], ['in', 'inches (in)'], ['g', 'grams (g)'], ['kg', 'kilograms (kg)'], ['lb', 'pounds (lb)'], ['oz', 'ounces (oz)'], ['c', 'Celsius'], ['f', 'Fahrenheit'], ['k', 'Kelvin']] },
      { key: 'to', label: 'To unit', type: 'select', value: 'mi', options: [['m', 'metres (m)'], ['km', 'kilometres (km)'], ['cm', 'centimetres (cm)'], ['mi', 'miles (mi)'], ['ft', 'feet (ft)'], ['in', 'inches (in)'], ['g', 'grams (g)'], ['kg', 'kilograms (kg)'], ['lb', 'pounds (lb)'], ['oz', 'ounces (oz)'], ['c', 'Celsius'], ['f', 'Fahrenheit'], ['k', 'Kelvin']] },
    ],
    run(values) {
      var category = values.category === 'mass' || values.category === 'temperature' ? values.category : 'length';
      var out = convert(category, values.value, values.from, values.to);
      if (out === null) return { headline: 'Pick units that match the category', rows: [], note: 'Length uses m, km, cm, mi, ft, in. Mass uses g, kg, lb, oz. Temperature uses C, F, K.' };
      return {
        headline: round(Number(values.value), 4) + ' ' + String(values.from).toLowerCase() + ' = ' + round(out, 6) + ' ' + String(values.to).toLowerCase(),
        rows: [['Category', category], ['Input', values.value + ' ' + String(values.from).toLowerCase()], ['Result', round(out, 6) + ' ' + String(values.to).toLowerCase()]],
        note: 'Exact factors: 1 mi = 1609.344 m, 1 lb = 453.59237 g. Temperature converts through Celsius.',
      };
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);
