'use strict';

/* Overlay 2.23 Good/Great ideas: Study tab add-on checks.
   Run: node tests/round223-ideas-study-test.js */

const fs = require('fs');
const crypto = require('crypto');
const vm = require('vm');

const ctx = { window: {}, crypto, console, Date, Math, JSON, Number, String, Array, Object, Set, Map, RegExp, Error, Promise, parseFloat, parseInt, isNaN, setTimeout, clearTimeout };
ctx.window.crypto = crypto;
vm.createContext(ctx);
['app/shared.js', 'app/overhaul-core.js', 'app/ideas-kit.js', 'app/ideas-study.js'].forEach((file) => {
  vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, { filename: file });
});
const OH = ctx.window.OverlayOverhaul;
const ST = ctx.window.OverlayIdeasStudy;

const results = [];
const check = (name, cond, detail) => results.push({ name, ok: Boolean(cond), detail: cond ? undefined : detail });

/* ---------- CSV flashcards ---------- */

{
  const out = ST.csvFlashcards('front,back\nWhat is 2+2?,4\nCapital of France,Paris\n');
  check('CSV import skips the header and reads plain rows', out.cards.length === 2 && out.cards[0].front === 'What is 2+2?' && out.cards[0].back === '4' && out.cards[1].back === 'Paris' && out.skipped.length === 0);
}
{
  const out = ST.csvFlashcards('"What is 2+2?","Four, of course"\n"Say ""hi""",ok');
  check('CSV import keeps commas inside quoted fields', out.cards.length === 2 && out.cards[0].back === 'Four, of course' && out.cards[1].front === 'Say "hi"' && out.cards[1].back === 'ok');
}
{
  const out = ST.csvFlashcards('only one column\n\nfront,back\nA,B\nbad row here\nC,"D, E"');
  check('CSV import counts bad rows and keeps good ones', out.cards.length === 2 && out.cards[1].back === 'D, E' && out.skipped.length === 2 && out.skipped.includes('only one column') && out.skipped.includes('bad row here'));
}
{
  const out = ST.csvFlashcards('front | back with, comma\nNo pipe here\nsecond | answer | more');
  check('CSV import falls back to front | back lines', out.cards.length === 2 && out.cards[0].front === 'front' && out.cards[0].back === 'back with, comma' && out.cards[1].back === 'answer | more' && out.skipped.length === 1);
}
{
  const out = ST.csvFlashcards('front,back\nA,B\nC,D');
  check('CSV header is only skipped on the first data row', out.cards.length === 2 && out.cards.some((c) => c.front === 'C' && c.back === 'D'));
}
{
  const csv = ST.csvFlashcards('front,back\n"Line one\nline two","Back, with comma"\n"A | B",C');
  const deck = ST.cardsToDeckText(csv.cards);
  const parsed = OH.parseFlashcards(deck);
  check('cardsToDeckText round-trips through parseFlashcards', parsed.cards.length === 2 && parsed.cards[0].front === 'Line one line two' && parsed.cards[0].back === 'Back, with comma' && parsed.cards[1].front === 'A / B' && parsed.cards[1].back === 'C');
}
{
  const md = ST.flashcardMarkdown([{ front: 'What is the scanner for?', back: 'Finding weak points' }, { front: 'Boss enrage?', back: 'At 30% HP' }]);
  check('flashcardMarkdown makes one Markdown line per card', md === '- **What is the scanner for?** — Finding weak points\n- **Boss enrage?** — At 30% HP');
}

/* ---------- Deck order ---------- */

{
  const cards = [{ front: 'A', back: '1' }, { front: 'B', back: '2' }];
  const rev = ST.orderCards(cards, { reverse: true });
  check('orderCards reverse swaps front and back without changing the input', rev[0].front === '1' && rev[0].back === 'A' && rev[1].front === '2' && cards[0].front === 'A');
}
{
  const cards = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => ({ front: 'F' + n, back: 'B' + n }));
  const a = ST.orderCards(cards, { shuffle: true, seed: 'alpha', text: 'deck' });
  const b = ST.orderCards(cards, { shuffle: true, seed: 'alpha', text: 'deck' });
  const c = ST.orderCards(cards, { shuffle: true, seed: 'beta', text: 'deck' });
  const key = (list) => list.map((x) => x.front).join(',');
  check('orderCards with the same seed gives the same order', key(a) === key(b) && a.length === 10);
  check('orderCards with a different seed changes the order', key(a) !== key(c));
  check('orderCards keeps every card once', key(a).split(',').sort().join(',') === key(cards).split(',').sort().join(','));
  check('orderCards without shuffle keeps the typed order', key(ST.orderCards(cards, { seed: 'x' })) === key(cards));
}
check('hashSeed is stable and differs for different text', ST.hashSeed('alpha') === ST.hashSeed('alpha') && ST.hashSeed('alpha') !== ST.hashSeed('beta') && Number.isInteger(ST.hashSeed('x')));
check('seed changes the shuffle even with the same text', (() => {
  const cards = 'ABCDEFGHIJ'.split('').map((f) => ({ front: f, back: f }));
  return ST.orderCards(cards, { shuffle: true, seed: '1', text: 'same' }).map((c) => c.front).join('') !== ST.orderCards(cards, { shuffle: true, seed: '2', text: 'same' }).map((c) => c.front).join('');
})());

/* ---------- Study tab filter ---------- */

check('toolMatches reads the name and the summary', ST.toolMatches('typing', 'Typing speed test', 'WPM drill') && ST.toolMatches('wpm', 'Typing speed test', 'WPM drill') && !ST.toolMatches('calendar', 'Typing speed test', 'WPM drill'));
check('toolMatches shows all tools for an empty query', ST.toolMatches('', 'Anything', '') && ST.toolMatches('   ', 'Anything', ''));
check('toolMatches ignores case', ST.toolMatches('DATE', 'Date calculator', 'Days between two dates'));

/* ---------- Stopwatch import and daily goal ---------- */

{
  const sessions = [
    { id: 's1', total: 30 * 60000, endedAt: '2026-12-21T09:00:00.000Z', laps: 0 },
    { id: 's2', total: 20 * 1000, endedAt: '2026-12-21T09:30:00.000Z', laps: 0 },
    { id: 's3', total: 0, endedAt: '2026-12-21T10:00:00.000Z', laps: 0 },
  ];
  const plan = ST.importStopwatchLines(sessions, {}, [], '', 100);
  check('stopwatch import names unnamed runs with the fallback subject', plan.imported === 2 && plan.lines[0] === 'Stopwatch | 30' && plan.lines[1] === 'Stopwatch | 1');
  check('stopwatch import totals the minutes and ignores empty runs', plan.minutes === 31 && plan.ids.length === 2);
}
{
  const sessions = [{ id: 's1', total: 45 * 60000 }, { id: 's2', total: 15 * 60000 }];
  const runs = { s1: { name: 'Math practice' }, s2: { noteTitle: 'Biology | chapter 4' } };
  const plan = ST.importStopwatchLines(sessions, runs, ['s2'], 'Study', 100);
  check('stopwatch import uses the run name or note title and skips imported runs', plan.imported === 1 && plan.lines[0] === 'Math practice | 45' && plan.skipped === 1 && plan.ids[0] === 's1');
  const plan2 = ST.importStopwatchLines(sessions, runs, ['s2'], 'Study', 100);
  check('stopwatch import keeps the pipe out of the subject', plan2.lines.length === 1 && plan2.lines[0].split('|').length === 2);
}
{
  const sessions = [1, 2, 3, 4].map((n) => ({ id: 's' + n, total: 10 * 60000 }));
  const plan = ST.importStopwatchLines(sessions, {}, [], 'Study', 2);
  check('stopwatch import respects the line limit', plan.imported === 2 && plan.lines.length === 2);
}
{
  const parsed = ST.parseLogMinutes('Math | 30\nBiology | 45\nMath | 30\nbad line\n| 20\nEnglish | 0');
  check('parseLogMinutes adds valid rows and counts bad lines', parsed.total === 105 && parsed.count === 3 && parsed.bad === 3);
  check('parseLogMinutes handles empty text', ST.parseLogMinutes('').total === 0 && ST.parseLogMinutes(null).count === 0);
}
{
  const half = ST.studyGoalProgress(30, 60);
  check('studyGoalProgress shows the percent and minutes left', half.ok && half.pct === 50 && half.left === 30 && half.done === false && half.label === '30 of 60 min (50%) · 30 min left');
  const met = ST.studyGoalProgress(75, 60);
  check('studyGoalProgress marks the goal met and caps the bar at 100', met.ok && met.pct === 100 && met.rawPct === 125 && met.done === true && met.over === 15 && met.label.includes('daily goal met'));
  const off = ST.studyGoalProgress(30, 0);
  check('studyGoalProgress shows a note when the goal is off', off.ok === false && off.label === '30 min logged · daily goal off' && off.pct === 0);
}

/* ---------- Ambient noise sleep timer ---------- */

{
  const left = ST.sleepLeft(125000, 1000);
  check('sleepLeft formats minutes and seconds', left.done === false && left.text === '02:04' && left.secs === 124);
  check('sleepLeft is done after the end time', ST.sleepLeft(1000, 5000).done === true && ST.sleepLeft(1000, 5000).text === '00:00');
  check('sleepLabel says stops in and ended', ST.sleepLabel(62000, 2000) === 'Stops in 01:00' && ST.sleepLabel(1000, 2000) === 'Sleep timer ended');
  check('sleep choices include Off and common lengths', ST.SLEEP_CHOICES.length === 6 && ST.SLEEP_CHOICES[0][0] === 0 && ST.SLEEP_CHOICES[2][0] === 15 && ST.SLEEP_CHOICES[5][0] === 60);
}

/* ---------- Typing speed test ---------- */

{
  const good = ST.typingScore('one two three four', 'one two three four', 30);
  check('typingScore works out WPM and accuracy for a perfect run', good.ok && good.wpm === 8 && good.accuracy === 100 && good.errors === 0 && good.typedWords === 4 && good.targetWords === 4 && good.seconds === 30 && good.headline === '8 WPM · 100% accuracy · 0 errors');
  const one = ST.typingScore('abcd', 'abce', 60);
  check('typingScore counts wrong characters', one.ok && one.wpm === 1 && one.errors === 1 && one.accuracy === 75 && one.headline.includes('1 error'));
}
check('typingScore rejects an empty target', ST.typingScore('  ', 'text', 30).ok === false && ST.typingScore('', '', 30).headline === 'Add a text to type');
check('typingScore asks for typing first', ST.typingScore('abc', '   ', 30).ok === false && ST.typingScore('abc', '', 30).headline === 'Type the text first');
check('typingScore rejects a bad time', ST.typingScore('abc', 'abc', 0).ok === false && ST.typingScore('abc', 'abc', 'x').ok === false && ST.typingScore('abc', 'abc', -5).headline.includes('more than 0'));
check('typingScore clamps very short and very long times', ST.typingScore('abc', 'abc', 0.2).seconds === 1 && ST.typingScore('abc', 'abc', 99999).seconds === 3600);

/* ---------- Date calculator ---------- */

check('parseIsoDayUtc accepts real dates and leap days', ST.parseIsoDayUtc('2026-12-21') === Date.UTC(2026, 11, 21) && ST.parseIsoDayUtc('2028-02-29') === Date.UTC(2028, 1, 29));
check('parseIsoDayUtc rejects impossible and out-of-range dates', ST.parseIsoDayUtc('2027-02-29') === null && ST.parseIsoDayUtc('1899-12-31') === null && ST.parseIsoDayUtc('2026-13-01') === null && ST.parseIsoDayUtc('21-12-2026') === null);
{
  const out = ST.dateCalc('2026-12-21', '2027-01-10', 30);
  check('dateCalc counts days and weekdays for the round example', out.ok && out.days === 20 && out.weekdays === 14 && out.headline === '20 days between · 14 weekdays · +30 days = 2027-01-20 (Wed)');
  check('dateCalc lists start, end, weeks and the added date', out.rows.length === 6 && out.rows[0][1] === 'Mon 2026-12-21' && out.rows[2][1] === '20' && out.rows[3][1] === '2.9' && out.rows[5][1] === '2027-01-20 (Wed)');
}
{
  const back = ST.dateCalc('2027-01-10', '2026-12-21', -5);
  check('dateCalc handles an end before the start and negative add days', back.ok && back.days === -20 && back.weekdays === -15 && back.headline.includes('-5 days = 2027-01-05 (Tue)'));
  const noEnd = ST.dateCalc('2026-12-21', '', 10);
  check('dateCalc skips between counts for a bad end date', noEnd.ok && noEnd.days === null && noEnd.rows[1][1] === 'not a valid date' && noEnd.headline.includes('+10 days = 2026-12-31 (Thu)'));
  const bad = ST.dateCalc('tomorrow', '2026-12-21', 1);
  check('dateCalc rejects a bad start date', bad.ok === false && bad.headline === 'Start date needs YYYY-MM-DD' && bad.rows.length === 0);
  const emptyAdd = ST.dateCalc('2026-12-21', '2026-12-21', '');
  check('dateCalc treats a blank add value as 0 and clamps huge values', emptyAdd.addMs === Date.UTC(2026, 11, 21) && ST.dateCalc('2026-12-21', '', 999999).addMs === Date.UTC(2026, 11, 21) + 36500 * 86400000);
}
check('weekdaysBetween counts only Monday to Friday', ST.weekdaysBetween(Date.UTC(2026, 11, 21), Date.UTC(2026, 11, 27)) === 4 && ST.weekdaysBetween(Date.UTC(2026, 11, 21), Date.UTC(2026, 11, 21)) === 0);

/* ---------- Priority matrix ---------- */

{
  const out = ST.priorityMatrix('Submit lab report | yes | yes\nRead chapter 4 | no | yes\nReply to club chat | yes | no\nTidy desk | no | no');
  check('priorityMatrix sorts tasks into the four quadrants', out.ok && out.total === 4 && out.buckets[0].join() === 'Submit lab report' && out.buckets[1].join() === 'Read chapter 4' && out.buckets[2].join() === 'Reply to club chat' && out.buckets[3].join() === 'Tidy desk');
  check('priorityMatrix headline and rows show each quadrant count', out.headline === '4 tasks · Do first 1 · Schedule 1 · Delegate 1 · Drop 1' && out.rows[0][0] === 'Do first (Urgent + important)' && out.rows[0][1] === 'Submit lab report');
  check('priorityMatrix makes a Markdown checklist', out.markdown.startsWith('## Do first\n- [ ] Submit lab report') && out.markdown.includes('## Drop\n- [ ] Tidy desk'));
}
{
  const out = ST.priorityMatrix('A | y | 1\nB | urgent | true\nC | n | i\nD | maybe | no\nE | no\nF | no | no');
  check('priorityMatrix accepts yes/no synonyms and counts bad lines', out.ok && out.total === 4 && out.bad === 2 && out.buckets[0].join(' · ') === 'A · B' && out.buckets[1].join(' · ') === 'C' && out.buckets[3].join(' · ') === 'F' && out.rows.some((r) => r[0] === 'Skipped' && r[1] === '2 bad lines'));
  const none = ST.priorityMatrix('bad\nworse');
  check('priorityMatrix returns a hint when nothing is valid', none.ok === false && none.headline === 'No valid tasks' && none.rows.length === 0 && none.markdown === '');
  const many = ST.priorityMatrix(Array.from({ length: 205 }, (_, i) => `Task ${i} | yes | yes`).join('\n'));
  check('priorityMatrix caps tasks at 200 lines', many.ok && many.total === 200 && many.bad === 5);
}

/* ---------- Quadratic solver ---------- */

{
  const two = ST.solveQuadratic(1, -3, 2);
  check('solveQuadratic finds two real roots', two.ok && two.kind === 'two' && two.roots[0] === 1 && two.roots[1] === 2 && two.disc === 1 && two.vertex.x === 1.5 && two.vertex.y === -0.25);
  check('solveQuadratic headline and steps show the work', two.headline === 'Two real roots: x = 1 and x = 2' && two.steps.includes('Δ = b² − 4ac = -3² − 4·1·2 = 1') && two.steps.includes('Vertex: x = -b / 2a = 1.5, y = -0.25'));
  const one = ST.solveQuadratic(1, 2, 1);
  check('solveQuadratic finds a repeated root when the discriminant is 0', one.ok && one.kind === 'one' && one.roots[0] === -1 && one.headline === 'One repeated root: x = -1');
  const complex = ST.solveQuadratic(1, 0, 1);
  check('solveQuadratic returns complex roots when the discriminant is negative', complex.ok && complex.kind === 'complex' && complex.headline === 'Two complex roots: x = 0 ± 1i');
  const lin = ST.solveQuadratic(0, 2, -4);
  check('solveQuadratic solves the linear case when a is 0', lin.ok && lin.kind === 'linear' && lin.headline.includes('x = 2') && lin.rows[1][1] === 'x = 2');
  const all = ST.solveQuadratic(0, 0, 0);
  const none = ST.solveQuadratic(0, 0, 5);
  check('solveQuadratic handles 0 = 0 and no solution', all.headline === 'Every x works' && none.headline === 'No solution' && none.ok === true);
  check('solveQuadratic accepts numeric strings and trims tiny floats', ST.solveQuadratic('1', '-3', '2').roots[0] === 1 && ST.solveQuadratic(1, 0, 0).headline === 'One repeated root: x = 0');
  check('solveQuadratic rejects blank or non-numeric input', ST.solveQuadratic('', 1, 2).ok === false && ST.solveQuadratic(1, 'x', 2).headline === 'Enter numbers for a, b and c');
  check('solveQuadratic rejects very large numbers', ST.solveQuadratic(1e13, 1, 1).headline === 'Numbers are too large');
}

/* ---------- Bionic reading converter ---------- */

{
  const out = ST.bionicConvert('The scanner finds weak points.');
  check('bionicConvert bolds about 40 percent of each long word', out.ok && out.out === '**T**he **sca**nner **fi**nds **we**ak **po**ints.' && out.changed === 5 && out.words === 5 && out.short === 0);
  check('bionicConvert headline and rule row match the counts', out.headline === '5 of 5 words bolded · Markdown ready' && out.rows[0][1] === '5' && out.rows[1][1] === '5');
  const short = ST.bionicConvert("It's a go, don't stop.");
  check('bionicConvert leaves one and two letter words plain and keeps apostrophes', short.out === "**I**t's a go, **do**n't **st**op." && short.short === 2 && short.words === 5 && short.changed === 3);
  check('bionicConvert handles empty and wordless text', ST.bionicConvert('').ok === false && ST.bionicConvert('!!! ...').headline === 'No words found' && ST.bionicConvert(' ').headline === 'Paste some text first');
  const cut = ST.bionicConvert('word '.repeat(5000));
  check('bionicConvert marks text cut at 20,000 characters', cut.cut === true && cut.rows[4][1].startsWith('yes'));
  const html = ST.bionicPreviewHtml('**T**he <b>x</b> **sca**nner');
  check('bionicPreviewHtml escapes HTML and keeps bold marks', html === '<strong>T</strong>he &lt;b&gt;x&lt;/b&gt; <strong>sca</strong>nner' && !html.includes('<b>'));
}

/* ---------- Text diff checker ---------- */

{
  const out = ST.textDiff('Wave 5 bug\nUse the scanner\nSave heavy attacks\nBoss enrages at 30%', 'Wave 5 bug\nUse the scanner early\nSave heavy attacks\nBoss enrages at 25%\nFinal phase: dodge left');
  check('textDiff counts added, removed and unchanged lines', out.ok && out.added === 3 && out.removed === 2 && out.same === 2 && out.headline === '+3 added · -2 removed · 2 same' && out.identical === false);
  check('textDiff marks every op with added, removed or same', out.ops.filter((o) => o[0] === 'added').length === 3 && out.ops.filter((o) => o[0] === 'removed').length === 2 && out.ops.some((o) => o[0] === 'added' && o[1] === 'Final phase: dodge left'));
  check('textDiff preview uses plus, minus and space prefixes', out.code.startsWith('  Wave 5 bug\n- Use the scanner\n+ Use the scanner early') && out.code.includes('+ Final phase: dodge left'));
}
{
  const same = ST.textDiff('one\ntwo\nthree', 'one \ntwo\r\nthree');
  check('textDiff ignores trailing spaces and Windows line endings', same.identical === true && same.added === 0 && same.removed === 0 && same.headline === 'No differences · 3 lines same' && same.note.startsWith('Both texts have the same lines.'));
  const bothEmpty = ST.textDiff('', '  ');
  check('textDiff asks for text when both sides are empty', bothEmpty.ok === false && bothEmpty.headline === 'Paste two texts to compare');
  const addedOnly = ST.textDiff('', 'first\nsecond');
  check('textDiff handles an empty old side', addedOnly.ok && addedOnly.added === 2 && addedOnly.removed === 0 && addedOnly.same === 0);
}
{
  const many = ST.textDiff(Array.from({ length: 305 }, (_, i) => 'old ' + i).join('\n'), Array.from({ length: 305 }, (_, i) => 'new ' + i).join('\n'));
  check('textDiff caps both sides at 300 lines', many.rows[3][1] === '300' && many.rows[4][1] === '300' && many.note.includes('capped at 300 lines'));
  const long = ST.textDiff('a '.repeat(20001), 'b '.repeat(20001));
  check('textDiff cuts text at 40,000 characters per side', long.ok && long.note.includes('cut at 40000 characters per side'));
}
check('lineDiffOps shows removed lines before added lines', (() => {
  const ops = ST.lineDiffOps(['a', 'b'], ['a', 'c']);
  return ops.length === 3 && ops[0].join(':') === 'same:a' && ops[1].join(':') === 'removed:b' && ops[2].join(':') === 'added:c';
})());

/* ---------- Readability scorer ---------- */

{
  check('syllableCount uses vowel groups and handles silent e', ST.syllableCount('the') === 1 && ST.syllableCount('scanner') === 2 && ST.syllableCount('make') === 1 && ST.syllableCount('table') === 2 && ST.syllableCount('reading') === 2);
  const out = ST.readabilityScore('The cat sat on the mat. It was warm.');
  check('readabilityScore works out Flesch reading ease', out.ok && out.score === 117.7 && out.label === 'Very easy (5th grade)' && out.headline === 'Flesch 117.7 · Very easy (5th grade)');
  check('readabilityScore counts words, sentences and syllables', out.words === 9 && out.sentences === 2 && out.syllables === 9 && out.rows[2][1] === '9' && out.rows[3][1] === '2');
}
{
  const noEnd = ST.readabilityScore('just a few words without a full stop');
  check('readabilityScore treats text with no stop as one sentence', noEnd.ok && noEnd.sentences === 1 && noEnd.note.startsWith('No sentence end'));
  const empty = ST.readabilityScore('   ');
  check('readabilityScore asks for text first', empty.ok === false && empty.headline === 'Paste some text first');
  check('readingGradeLabel covers the Flesch bands', ST.readingGradeLabel(90) === 'Very easy (5th grade)' && ST.readingGradeLabel(60) === 'Plain English (8th–9th grade)' && ST.readingGradeLabel(30) === 'Hard (college)' && ST.readingGradeLabel(29.9) === 'Very hard (college graduate)');
  const cut = ST.readabilityScore('word '.repeat(10005));
  check('readabilityScore notes text cut at 50,000 characters', cut.ok && cut.cut === true && cut.note.includes('cut at 50,000 characters'));
}

/* ---------- Exports are present ---------- */

check('all 17 feature helpers are exported', ['csvFlashcards', 'cardsToDeckText', 'flashcardMarkdown', 'orderCards', 'importStopwatchLines', 'studyGoalProgress', 'sleepLeft', 'typingScore', 'dateCalc', 'priorityMatrix', 'solveQuadratic', 'bionicConvert', 'textDiff', 'readabilityScore', 'toolMatches', 'parseLogMinutes', 'bionicPreviewHtml'].every((name) => typeof ST[name] === 'function'));

/* ---------- Report ---------- */

let failed = 0;
results.forEach((r) => {
  if (!r.ok) failed += 1;
});
if (failed) {
  results.filter((r) => !r.ok).forEach((r) => console.log('FAIL: ' + r.name + (r.detail !== undefined ? ' — ' + JSON.stringify(r.detail) : '')));
}
console.log(`ROUND 2.23 IDEAS STUDY TESTS: ${results.length - failed}/${results.length} passed`);
console.log(`OK: ${results.length} checks passed (study).`);
process.exit(failed ? 1 : 0);
