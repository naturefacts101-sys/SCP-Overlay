(function (root) {
  root.OverlayProtoModules = root.OverlayProtoModules || [];
  function parseClock(text) {
    var m = String(text == null ? '' : text).trim().match(/^(\d{1,2}):(\d{2})$/);
    if (!m) return null;
    var h = Number(m[1]); var mm = Number(m[2]);
    if (h > 23 || mm > 59) return null;
    return h * 60 + mm;
  }
  function fmt(mins) {
    var t = ((mins % 1440) + 1440) % 1440;
    return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0');
  }
  function dur(mins) {
    return mins >= 60 ? (Math.floor(mins / 60) + 'h ' + (mins % 60 ? (mins % 60) + 'm' : '')).trim() : mins + 'm';
  }
  root.OverlayProtoModules.push({
    id: 'routine',
    name: 'Routine planner',
    icon: '🧭',
    verdict: 'Great',
    tags: ['QOL', 'Integration', 'Accessibility/Ease of use'],
    summary: 'Turns a list of steps and minutes into a timed plan with an end time and a ready checklist. Good for mornings, lab prep or exam-day plans.',
    inputs: [
      { key: 'start', label: 'Start time (HH:MM)', type: 'text', value: '07:30' },
      { key: 'routine', label: 'Steps (step | minutes)', type: 'textarea', value: 'Shower | 10\nBreakfast | 15\nReview notes | 20\nPack bag | 5' },
    ],
    run(values) {
      var start = parseClock(values.start);
      if (start === null) return { headline: 'Start time needs HH:MM', rows: [], note: 'Use 24-hour time, for example 07:30 or 18:45.' };
      var lines = String(values.routine || '').split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
      var steps = [];
      var bad = 0;
      lines.slice(0, 100).forEach(function (line) {
        var parts = line.split('|').map(function (s) { return s.trim(); });
        var mins = Number(parts[1]);
        if (parts.length < 2 || !parts[0] || !Number.isFinite(mins) || mins <= 0 || mins > 1440) { bad += 1; return; }
        steps.push({ label: parts[0], mins: Math.round(mins) });
      });
      bad += Math.max(0, lines.length - 100);
      if (!steps.length) return { headline: 'No routine steps', rows: [], note: 'Use "Step | minutes", for example "Review notes | 20".' };
      var cursor = start;
      var total = 0;
      var rows = steps.map(function (s) {
        var from = cursor;
        cursor = (cursor + s.mins) % 1440;
        total += s.mins;
        return [s.label, fmt(from) + '–' + fmt((from + s.mins) % 1440) + ' · ' + dur(s.mins)];
      });
      var end = start + total;
      var nextDay = end >= 1440 || total > 1440;
      rows.push(['Total', dur(total) + ' · ends ' + fmt(end) + (nextDay ? ' (next day)' : '')]);
      if (bad) rows.push(['Skipped', bad + ' bad line' + (bad === 1 ? '' : 's')]);
      var code = steps.map(function (s) { return '- [ ] ' + s.label + ' (' + dur(s.mins) + ')'; }).join('\n');
      return {
        headline: steps.length + ' step' + (steps.length === 1 ? '' : 's') + ' · ' + dur(total) + ' total · ends ' + fmt(end) + (nextDay ? ' (next day)' : ''),
        rows: rows,
        code: code,
        note: 'Paste the checklist into a note or checklist template. Times that pass midnight wrap to the next day.'
          + (bad ? ' ' + bad + ' invalid line' + (bad === 1 ? '' : 's') + ' skipped (use "Step | minutes").' : ' All steps parsed.'),
      };
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);
