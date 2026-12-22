(function (root) {
  root.OverlayProtoModules = root.OverlayProtoModules || [];
  root.OverlayProtoModules.push({
    id: 'backupdoctor',
    name: 'Backup doctor',
    icon: '🩺',
    verdict: 'Great',
    tags: ['Data', 'Security'],
    summary: 'Checks a pasted backup or export JSON and lists what it holds before you restore or merge it.',
    inputs: [
      { key: 'json', label: 'Paste backup / export JSON', type: 'textarea', value: '{"format":"overlay-backup","version":1,"savedAt":"2026-12-18T12:00:00.000Z","state":{"notes":[{"id":"n1","title":"Boss Guide"}],"timers":[],"alarmList":[],"check":{"lists":[{"id":"c1"}]}}}' },
    ],
    run(values) {
      var raw = String(values.json || '').trim();
      if (!raw) return { headline: 'Paste some JSON first', rows: [], note: 'Use the text from a backup file or an export.' };
      var data;
      try { data = JSON.parse(raw); } catch (err) { return { headline: 'Not valid JSON', rows: [], note: String(err && err.message ? err.message : err).slice(0, 120) }; }
      if (!data || typeof data !== 'object' || Array.isArray(data)) return { headline: 'JSON is not an overlay backup', rows: [], note: 'The top level must be an object with format and state.' };
      var state = data.state && typeof data.state === 'object' ? data.state : data;
      var keys = Object.keys(state);
      var counts = {
        notes: Array.isArray(state.notes) ? state.notes.length : 0,
        folders: Array.isArray(state.noteFolders) ? state.noteFolders.length : 0,
        timers: Array.isArray(state.timers) ? state.timers.length : 0,
        checklists: state.check && Array.isArray(state.check.lists) ? state.check.lists.length : 0,
        calcLines: state.calc && Array.isArray(state.calc.entries) ? state.calc.entries.length : 0,
      };
      var warnings = [];
      if (data.format && data.format !== 'overlay-backup') warnings.push('format "' + data.format + '"');
      if (!data.state) warnings.push('no envelope.state (raw state?)');
      if (keys.some(function (k) { return k === '__proto__' || k === 'constructor' || k === 'prototype'; })) warnings.push('unsafe key names found');
      return {
        headline: (data.format || 'raw state') + (data.version ? ' v' + data.version : '') + ' · ' + counts.notes + ' notes, ' + counts.timers + ' timers',
        rows: Object.keys(counts).map(function (k) { return [k, String(counts[k])]; }).concat([['Saved at', data.savedAt ? String(data.savedAt).slice(0, 16).replace('T', ' ') : 'not set'], ['Warnings', warnings.length ? warnings.join('; ') : 'none']]),
        note: warnings.length ? 'Warnings: ' + warnings.join('; ') + '. Import validation should still run on the real file.' : 'Looks like a normal backup envelope. Counts show what an import preview could display.',
      };
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);
