(function (root) {
  root.OverlayProtoModules = root.OverlayProtoModules || [];
  root.OverlayProtoModules.push({
    id: 'kanban',
    name: 'Mini task board',
    icon: '🗂️',
    verdict: 'Worse',
    tags: ['Look/Feel', 'Data'],
    summary: 'Sorts "task | status" lines into To do / Doing / Done columns. It works, but it duplicates Checklists with zones and needs its own storage.',
    inputs: [
      { key: 'rows', label: 'Tasks (title | todo/doing/done)', type: 'textarea', value: 'Read chapter 3 | done\nPractice questions | doing\nMake flashcards | todo\nReview notes | todo' },
    ],
    run(values) {
      const cols = { todo: [], doing: [], done: [] };
      let bad = 0;
      String(values.rows || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean).forEach((line) => {
        const parts = line.split('|').map((s) => s.trim());
        if (!parts[0]) { bad += 1; return; }
        const status = (parts[1] || 'todo').toLowerCase();
        const key = status === 'doing' || status === 'in progress' ? 'doing' : status === 'done' || status === 'complete' ? 'done' : 'todo';
        cols[key].push(parts[0]);
      });
      const total = cols.todo.length + cols.doing.length + cols.done.length;
      if (!total) return { headline: 'No tasks', rows: [], note: 'Use "Task | todo", "Task | doing" or "Task | done".' };
      const board = ['TO DO (' + cols.todo.length + ')', ...cols.todo.map((t) => '  [ ] ' + t), 'DOING (' + cols.doing.length + ')', ...cols.doing.map((t) => '  [~] ' + t), 'DONE (' + cols.done.length + ')', ...cols.done.map((t) => '  [x] ' + t)].join('\n');
      return {
        headline: total + ' tasks · ' + cols.todo.length + ' todo, ' + cols.doing.length + ' doing, ' + cols.done.length + ' done',
        rows: [['To do', cols.todo.join(', ') || '—'], ['Doing', cols.doing.join(', ') || '—'], ['Done', cols.done.join(', ') || '—']],
        code: board,
        note: 'Prototype works as text only. Real drag between columns, persistence and zones would rebuild what Checklist + Saved lists already do' + (bad ? '; ' + bad + ' blank line(s) skipped.' : '.'),
      };
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);
