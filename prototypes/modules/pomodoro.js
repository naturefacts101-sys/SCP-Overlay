(function (root) {
  root.OverlayProtoModules = root.OverlayProtoModules || [];
  root.OverlayProtoModules.push({
    id: 'pomodoro',
    name: 'Pomodoro planner',
    icon: '🍅',
    verdict: 'Great',
    tags: ['QOL', 'Integration', 'Notifications'],
    summary: 'Builds a full focus/break timeline from a start time. Complements the single timer with a repeatable cycle plan.',
    inputs: [
      { key: 'start', label: 'Start time (HH:MM)', type: 'text', value: '09:00' },
      { key: 'focus', label: 'Focus minutes', type: 'number', value: 25 },
      { key: 'short', label: 'Short break minutes', type: 'number', value: 5 },
      { key: 'cycles', label: 'Cycles', type: 'number', value: 4 },
      { key: 'long', label: 'Long break minutes', type: 'number', value: 15 },
    ],
    run(values) {
      const parse = (v, lo, hi, fb) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : fb; };
      const focus = parse(values.focus, 1, 240, 25);
      const shortBreak = parse(values.short, 1, 60, 5);
      const cycles = parse(values.cycles, 1, 12, 4);
      const longBreak = parse(values.long, 1, 90, 15);
      const m = String(values.start || '09:00').match(/^(\d{1,2}):(\d{2})$/);
      let clock = m ? Math.min(23, Number(m[1])) * 60 + Math.min(59, Number(m[2])) : 9 * 60;
      const fmt = (mins) => String(Math.floor((mins % 1440) / 60)).padStart(2, '0') + ':' + String(mins % 60).padStart(2, '0');
      const rows = [];
      for (let i = 1; i <= cycles; i += 1) {
        const f0 = clock; clock += focus;
        const isLast = i === cycles;
        const b = isLast ? longBreak : shortBreak;
        const b0 = clock; clock += b;
        rows.push(['Cycle ' + i, fmt(f0) + '–' + fmt(b0) + ' focus ' + focus + 'm · ' + fmt(b0) + '–' + fmt(clock) + ' ' + (isLast ? 'long break ' : 'break ') + b + 'm']);
      }
      const total = focus * cycles + shortBreak * (cycles - 1) + longBreak;
      const h = Math.floor(total / 60); const mm = total % 60;
      return {
        headline: cycles + ' focus blocks · ' + (h ? h + 'h ' : '') + mm + 'm · ends ' + fmt(clock),
        rows,
        note: 'Long break lands after the last cycle. With 4 × 25, 3 × 5 and one 15-minute break the plan is 130 minutes.',
      };
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);
