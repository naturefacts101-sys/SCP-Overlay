(function (root) {
  root.OverlayProtoModules = root.OverlayProtoModules || [];
  root.OverlayProtoModules.push({
    id: 'ambient',
    name: 'Ambient sound mixer',
    icon: '🌧️',
    verdict: 'Worse',
    tags: ['Look/Feel', 'Customization'],
    summary: 'Prototypes a rain / noise / cafe mixer state. No audio is generated and it overlaps the existing alert sounds, so it is not worth adding as done.',
    inputs: [
      { key: 'rain', label: 'Rain level (0–100)', type: 'number', value: 60 },
      { key: 'noise', label: 'Brown noise (0–100)', type: 'number', value: 25 },
      { key: 'cafe', label: 'Cafe murmur (0–100)', type: 'number', value: 0 },
    ],
    run(values) {
      const level = (v) => Math.min(100, Math.max(0, Math.round(Number(v) || 0)));
      const ch = { rain: level(values.rain), noise: level(values.noise), cafe: level(values.cafe) };
      const active = Object.keys(ch).filter((k) => ch[k] > 0);
      return {
        headline: active.length + ' active channel' + (active.length === 1 ? '' : 's') + ' (state only)',
        rows: Object.keys(ch).map((k) => [k, ch[k] + '%']).concat([['Master hint', active.length ? 'scale sources by level / 100' : 'silent']]),
        note: 'Prototype only: generating looped audio needs real audio files or Web Audio synthesis plus a mixer UI, and the app already synthesizes alert tones. Rejected as done.',
      };
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);
