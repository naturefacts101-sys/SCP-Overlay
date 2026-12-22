(function (root) {
  root.OverlayProtoModules = root.OverlayProtoModules || [];
  function day(iso) {
    var m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return null;
    return Math.floor(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 86400000);
  }
  root.OverlayProtoModules.push({
    id: 'countdown',
    name: 'Event countdown',
    icon: '🗓️',
    verdict: 'Meh/Ok',
    tags: ['Notifications', 'QOL'],
    summary: 'Lists upcoming dates with days left. Works, but reminders and alarms already cover dated events, so this overlaps them.',
    inputs: [
      { key: 'events', label: 'Events (name | YYYY-MM-DD)', type: 'textarea', value: 'Math exam | 2027-01-10\nBirthday | 2026-12-25\nPast event | 2026-12-01' },
      { key: 'today', label: 'Today (YYYY-MM-DD)', type: 'text', value: '2026-12-18' },
    ],
    run(values) {
      const today = day(values.today);
      if (today === null) return { headline: 'Today needs YYYY-MM-DD', rows: [], note: 'Example: 2026-12-18.' };
      const events = [];
      let bad = 0;
      String(values.events || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean).forEach((line) => {
        const parts = line.split('|').map((s) => s.trim());
        const d = parts.length >= 2 ? day(parts[1]) : null;
        if (!parts[0] || d === null) { bad += 1; return; }
        if (d >= today) events.push({ name: parts[0], date: parts[1], days: d - today });
      });
      events.sort((a, b) => a.days - b.days);
      if (!events.length) return { headline: 'No upcoming events', rows: [], note: bad ? bad + ' line(s) had no valid date.' : 'Add "Name | YYYY-MM-DD".' };
      return {
        headline: events.length + ' upcoming event' + (events.length === 1 ? '' : 's') + ' · next: ' + events[0].name + ' in ' + events[0].days + ' day' + (events[0].days === 1 ? '' : 's'),
        rows: events.map((e) => [e.name, e.date + ' · ' + (e.days === 0 ? 'today' : 'in ' + e.days + ' day' + (e.days === 1 ? '' : 's'))]).concat(bad ? [['Skipped', bad + ' invalid line(s)']] : []),
        note: 'Past events are hidden in this prototype. A real module would need a notification time, which is what Reminders already do.',
      };
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);
