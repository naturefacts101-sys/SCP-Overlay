(function (root) {
  root.OverlayProtoModules = root.OverlayProtoModules || [];
  function dayNumber(iso) {
    var m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return null;
    return Math.floor(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 86400000);
  }
  root.OverlayProtoModules.push({
    id: 'habits',
    name: 'Habit streak tracker',
    icon: '🔥',
    verdict: 'Great',
    tags: ['QOL', 'Data', 'Notifications'],
    summary: 'Turns a simple list of done-dates into current streak, best streak and a completion rate. Good for daily study habits.',
    inputs: [
      { key: 'dates', label: 'Done dates (YYYY-MM-DD, comma or line separated)', type: 'textarea', value: '2026-12-10, 2026-12-11\n2026-12-15, 2026-12-16, 2026-12-17, 2026-12-18' },
      { key: 'today', label: 'Today (YYYY-MM-DD)', type: 'text', value: '2026-12-18' },
      { key: 'start', label: 'Challenge start date', type: 'text', value: '2026-12-10' },
    ],
    run(values) {
      const today = dayNumber(values.today);
      if (today === null) return { headline: 'Today needs YYYY-MM-DD', rows: [], note: 'Example: 2026-12-18.' };
      const days = [...new Set(String(values.dates || '').split(/[,\n;]+/).map((s) => dayNumber(s.trim())).filter((d) => d !== null && d <= today))].sort((a, b) => a - b);
      if (!days.length) return { headline: 'No valid done dates', rows: [], note: 'Add dates like 2026-12-18. Future dates are ignored.' };
      let best = 1; let run = 1;
      for (let i = 1; i < days.length; i += 1) { run = days[i] === days[i - 1] + 1 ? run + 1 : 1; if (run > best) best = run; }
      const set = new Set(days);
      let current = 0; let cursor = set.has(today) ? today : today - 1;
      if (set.has(today) || set.has(today - 1)) { while (set.has(cursor)) { current += 1; cursor -= 1; } }
      const start = dayNumber(values.start);
      const span = start !== null && start <= today ? today - start + 1 : days[days.length - 1] - days[0] + 1;
      const rate = Math.round((days.length / Math.max(1, span)) * 100);
      return {
        headline: 'Current streak ' + current + ' day' + (current === 1 ? '' : 's') + ' · best ' + best,
        rows: [['Days marked done', String(days.length)], ['Challenge days so far', String(span)], ['Completion rate', rate + '%'], ['Latest done date', new Date(days[days.length - 1] * 86400000).toISOString().slice(0, 10)]],
        note: 'The current streak counts today when marked, or yesterday when today is not ticked yet, so a streak never breaks before the day ends.',
      };
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);
