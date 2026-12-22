(function (root) {
  root.OverlayProtoModules = root.OverlayProtoModules || [];
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  root.OverlayProtoModules.push({
    id: 'picker',
    name: 'Random topic picker',
    icon: '🎲',
    verdict: 'Meh/Ok',
    tags: ['QOL', 'Customization'],
    summary: 'Picks topics from a list with a repeatable seed, so the same seed gives the same picks. Fun, but not a core study tool.',
    inputs: [
      { key: 'items', label: 'Topics / students (one per line)', type: 'textarea', value: 'Boss attack patterns\nEnchant costs\nWave 5 bugs\nAmmo budget\nHealing items\nMap routes' },
      { key: 'count', label: 'How many to pick', type: 'number', value: 2 },
      { key: 'seed', label: 'Seed (any whole number)', type: 'number', value: 7 },
    ],
    run(values) {
      const items = String(values.items || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
      if (!items.length) return { headline: 'Add at least one item', rows: [], note: 'One topic or name per line.' };
      const count = Math.min(items.length, Math.max(1, Math.round(Number(values.count) || 1)));
      const seed = Math.floor(Number(values.seed) || 1);
      const rand = mulberry32(seed);
      const pool = items.slice();
      for (let i = pool.length - 1; i > 0; i -= 1) {
        const j = Math.floor(rand() * (i + 1));
        const t = pool[i]; pool[i] = pool[j]; pool[j] = t;
      }
      const picked = pool.slice(0, count);
      return {
        headline: count + ' of ' + items.length + ' picked · seed ' + seed,
        rows: picked.map((p, i) => ['Pick ' + (i + 1), p]),
        note: 'Same seed and list always gives the same picks. Change the seed for a fresh draw; no duplicates in one draw.',
      };
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);
