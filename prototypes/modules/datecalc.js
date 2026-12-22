(function (root) {
  root.OverlayProtoModules = root.OverlayProtoModules || [];
  var WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var DAY = 86400000;
  function parseIso(text) {
    var m = String(text == null ? '' : text).trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return null;
    var y = Number(m[1]); var mo = Number(m[2]); var d = Number(m[3]);
    if (y < 1900 || y > 2200 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    var ms = Date.UTC(y, mo - 1, d);
    var dt = new Date(ms);
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
    return ms;
  }
  var fmt = function (ms) { return new Date(ms).toISOString().slice(0, 10); };
  var dayName = function (ms) { return WD[new Date(ms).getUTCDay()]; };
  function weekdaysBetween(a, b) {
    var count = 0;
    var step = b >= a ? 1 : -1;
    for (var t = a + step * DAY; step > 0 ? t <= b : t >= b; t += step * DAY) {
      var day = new Date(t).getUTCDay();
      if (day !== 0 && day !== 6) count += step;
    }
    return count;
  }
  root.OverlayProtoModules.push({
    id: 'datecalc',
    name: 'Date calculator',
    icon: '📅',
    verdict: 'Great',
    tags: ['QOL', 'Accessibility/Ease of use'],
    summary: 'Counts days, weeks and weekdays between two dates, and adds or subtracts days from a start date. Handy for deadlines and revision plans.',
    inputs: [
      { key: 'start', label: 'Start date (YYYY-MM-DD)', type: 'text', value: '2026-12-21' },
      { key: 'end', label: 'End date (YYYY-MM-DD)', type: 'text', value: '2027-01-10' },
      { key: 'addDays', label: 'Add days to start (+ or -)', type: 'number', value: 30 },
    ],
    run(values) {
      var start = parseIso(values.start);
      if (start === null) return { headline: 'Start date needs YYYY-MM-DD', rows: [], note: 'Use a real date from 1900 to 2200, for example 2026-12-21.' };
      var end = parseIso(values.end);
      var addRaw = Number(values.addDays);
      var add = Number.isFinite(addRaw) ? Math.min(36500, Math.max(-36500, Math.trunc(addRaw))) : 0;
      var addMs = start + add * DAY;
      var sign = add >= 0 ? '+' : '';
      var addWord = sign + add + (Math.abs(add) === 1 ? ' day' : ' days');
      var rows = [['Start', dayName(start) + ' ' + fmt(start)]];
      var headline;
      if (end === null) {
        headline = 'Start ' + dayName(start) + ' ' + fmt(start) + ' · ' + addWord + ' = ' + fmt(addMs) + ' (' + dayName(addMs) + ')';
        rows.push(['End', 'not a valid date']);
      } else {
        var days = Math.round((end - start) / DAY);
        var wd = weekdaysBetween(start, end);
        var weeks = Math.round((days / 7) * 10) / 10;
        headline = days + ' day' + (Math.abs(days) === 1 ? '' : 's') + ' between · ' + wd + ' weekday' + (Math.abs(wd) === 1 ? '' : 's') + ' · ' + addWord + ' = ' + fmt(addMs) + ' (' + dayName(addMs) + ')';
        rows.push(['End', dayName(end) + ' ' + fmt(end)]);
        rows.push(['Days between', String(days) + (days < 0 ? ' (end is before start)' : '')]);
        rows.push(['Weeks', String(weeks)]);
        rows.push(['Weekdays (Mon–Fri)', String(wd) + (days < 0 ? ' (negative)' : '')]);
      }
      rows.push([addWord, fmt(addMs) + ' (' + dayName(addMs) + ')']);
      return {
        headline: headline,
        rows: rows,
        note: 'Weekdays count Monday to Friday after the start date up to the end date. Dates use UTC, so daylight saving never shifts a day; leap years use the real calendar.'
          + (end === null ? ' The end date is not valid, so the between counts are skipped.' : ''),
      };
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);
