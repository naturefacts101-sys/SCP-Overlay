'use strict';

/* Study module — 50 tested idea prototypes for the 2.23 round. */

module.exports = function (H) {
  const { S, OH, add, must, round, clamp } = H;

  /* ===================== Batch 1 (1-5) — Flashcards ===================== */

  add('Study', 'Save a flashcard deck to Notes as a Markdown list', 'Great', ['Integration', 'Data', 'QOL'], 'helper', () => {
    const parsed = OH.parseFlashcards('What is the scanner for? | Finding weak points\nBoss enrage | 30% HP\nbad line');
    const md = parsed.cards.map((c) => `- **${c.front}** — ${c.back}`).join('\n');
    must(parsed.cards.length === 2 && md.includes('- **What is the scanner for?** — Finding weak points'));
    return `2 cards + 1 skipped -> 2 lines starting "- **What is the scanner for?** — Finding weak points" (${md.length} chars)`;
  });

  add('Study', 'Reverse a flashcard deck (swap front and back)', 'Good', ['QOL', 'Accessibility/Ease of use'], 'helper', () => {
    const cards = OH.parseFlashcards('What is the scanner for? | Finding weak points\nBoss enrage at? | 30% HP').cards;
    const rev = cards.map((c) => ({ front: c.back, back: c.front }));
    must(rev[0].front === 'Finding weak points' && rev[0].back === 'What is the scanner for?');
    return '2 cards -> first card front "Finding weak points", back "What is the scanner for?"; later cards follow in the original order';
  });

  add('Study', 'Shuffle a flashcard deck with a repeatable seed', 'Good', ['QOL', 'Customization'], 'standalone', () => {
    const seeded = (seed) => {
      let a = seed >>> 0;
      return () => {
        a = (a + 0x6D2B79F5) >>> 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    };
    const shuffle = (list, seed) => {
      const rnd = seeded(seed);
      const a = list.slice();
      for (let i = a.length - 1; i > 0; i -= 1) {
        const j = Math.floor(rnd() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    };
    const base = ['A', 'B', 'C', 'D', 'E', 'F'];
    const s7a = shuffle(base, 7);
    const s7b = shuffle(base, 7);
    const s9 = shuffle(base, 9);
    must(JSON.stringify(s7a) === JSON.stringify(s7b) && JSON.stringify(s7a) !== JSON.stringify(s9));
    must(new Set(s7a).size === 6);
    return `6 cards, seed 7 -> [${s7a.join(', ')}] twice; seed 9 -> [${s9.join(', ')}]; all 6 cards kept`;
  });

  add('Study', 'Warn when a deck is cut at the 300-card limit', 'Great', ['QOL', 'Accessibility/Ease of use'], 'helper', () => {
    const text = Array.from({ length: 350 }, (_, i) => `Q${i + 1} | A${i + 1}`).join('\n');
    const parsed = OH.parseFlashcards(text);
    const dropped = 350 - parsed.cards.length;
    must(parsed.cards.length === 300 && dropped === 50);
    return `350 lines -> 300 cards kept, ${dropped} dropped; idea shows "Only the first 300 cards are kept; ${dropped} lines were dropped."`;
  });

  add('Study', 'Import flashcards from CSV (quoted fields, comma safe)', 'Good', ['Data', 'Integration'], 'standalone', () => {
    const parseCsvLine = (line) => {
      const out = [];
      let cur = '';
      let q = false;
      for (let i = 0; i < line.length; i += 1) {
        const ch = line[i];
        if (q) {
          if (ch === '"' && line[i + 1] === '"') { cur += '"'; i += 1; }
          else if (ch === '"') q = false;
          else cur += ch;
        } else if (ch === '"') q = true;
        else if (ch === ',') { out.push(cur); cur = ''; }
        else cur += ch;
      }
      out.push(cur);
      return out.map((s) => s.trim());
    };
    const csv = 'front,back\n"What is the scanner, really?",Finding weak points\nBoss enrage,30% HP';
    const lines = csv.split(/\r?\n/).filter(Boolean);
    const cards = lines.slice(1).map(parseCsvLine).filter((p) => p.length >= 2 && p[0]).map(([front, ...rest]) => ({ front, back: rest.join(',') }));
    must(cards.length === 2 && cards[0].front === 'What is the scanner, really?' && cards[1].back === '30% HP');
    return `CSV header + 2 data rows -> 2 cards; quoted comma kept: "${cards[0].front}" -> "${cards[0].back}"`;
  });

  /* ===================== Batch 2 (6-10) — Flashcards ===================== */

  add('Study', 'Keep the last deck between app restarts', 'Great', ['Data', 'QOL'], 'standalone', () => {
    const store = {};
    const saveDeck = (cards) => { store.overlay_study_deck = JSON.stringify({ savedAt: '2026-12-21T09:00:00Z', cards }); };
    const loadDeck = () => {
      try {
        const d = JSON.parse(store.overlay_study_deck || 'null');
        return d && Array.isArray(d.cards) ? d.cards : null;
      } catch (err) { return null; }
    };
    const cards = OH.parseFlashcards('A | 1\nB | 2\nC | 3').cards;
    saveDeck(cards);
    const bytes = store.overlay_study_deck.length;
    const back = loadDeck();
    must(back && back.length === 3 && back[1].back === '2');
    store.overlay_study_deck = '{broken';
    must(loadDeck() === null);
    return `3 cards saved (${bytes} bytes) -> reload gives 3 cards; broken JSON -> null (no crash). Current hint says "This deck is not saved."`;
  });

  add('Study', 'Re-queue "Again" cards at the end of the same deck run', 'Great', ['QOL', 'Accessibility/Ease of use'], 'standalone', () => {
    const cards = [{ n: 'A' }, { n: 'B' }, { n: 'C' }];
    let order = [0, 1, 2];
    const rate = (i, r) => {
      const pos = order.indexOf(i);
      must(pos >= 0);
      order.splice(pos, 1);
      if (r === 'Again') order.push(i);
    };
    rate(0, 'Again');
    must(order.join('') === '120' && cards[order[0]].n === 'B');
    rate(1, 'Good');
    rate(2, 'Good');
    must(order.join('') === '0');
    return '"A" rated Again -> next is B, order [B, C, A]; B and C rated Good -> A comes back last; run ends after A';
  });

  add('Study', 'Deck summary with counts per rating at the end', 'Good', ['QOL', 'Look/Feel'], 'standalone', () => {
    const counts = { Again: 0, Hard: 0, Good: 0, Easy: 0 };
    ['Again', 'Good', 'Good', 'Easy', 'Hard', 'Again'].forEach((r) => { counts[r] += 1; });
    const summary = `6 cards · ${counts.Again} Again · ${counts.Hard} Hard · ${counts.Good} Good · ${counts.Easy} Easy`;
    must(summary === '6 cards · 2 Again · 1 Hard · 2 Good · 1 Easy');
    return `6 ratings -> "${summary}"; end screen currently shows only "Reviewed 6 times · 2 cards marked again."`;
  });

  add('Study', 'Deck progress bar and card counter', 'Good', ['Look/Feel', 'Accessibility/Ease of use'], 'standalone', () => {
    const total = 10;
    const done = 3;
    const pct = Math.round((done / total) * 100);
    const filled = Math.round(pct / 10);
    const bar = `[${'#'.repeat(filled)}${'-'.repeat(10 - filled)}] ${pct}%`;
    must(pct === 30 && bar === '[###-------] 30%');
    return `3 of 10 cards -> "${bar}" next to "Card 4 of 10"; 10 of 10 -> "[##########] 100%"`;
  });

  add('Study', 'Keyboard shortcuts for flashcards (Space, 1-4)', 'Good', ['Accessibility/Ease of use', 'QOL'], 'standalone', () => {
    const keyAction = (key, showingBack) => {
      const k = String(key);
      if (!showingBack) return k === ' ' || k === 'Enter' ? 'show' : null;
      const map = { 1: 'again', 2: 'hard', 3: 'good', 4: 'easy', ' ': 'good', Enter: 'good' };
      return map[k] || null;
    };
    must(keyAction(' ', false) === 'show' && keyAction('1', true) === 'again' && keyAction('4', true) === 'easy' && keyAction('x', true) === null);
    return 'front shown: Space/Enter -> show answer; back shown: 1-4 -> Again/Hard/Good/Easy; other keys ignored';
  });

  /* ===================== Batch 3 (11-15) — Pomodoro ===================== */

  add('Study', 'Turn a Pomodoro plan into timers', 'Brilliant', ['Integration', 'QOL'], 'helper', () => {
    const plan = OH.planPomodoro({ start: '09:00', focus: 25, brk: 5, cycles: 4 });
    const focusBlocks = plan.blocks.filter((b) => b.type === 'Focus');
    const timers = focusBlocks.map((b, i) => ({ note: `Focus ${i + 1}/${focusBlocks.length}`, duration: b.minutes * 60000 }));
    must(timers.length === 4 && timers[0].duration === 1500000 && timers[3].note === 'Focus 4/4');
    return `4×25m plan -> 4 timers "Focus 1/4"…"Focus 4/4" at 1500000 ms; breaks stay in the plan (4 timers, not 7)`;
  });

  add('Study', 'Long break after the last cycle', 'Great', ['Customization', 'QOL'], 'helper', () => {
    const base = OH.planPomodoro({ start: '09:00', focus: 25, brk: 5, cycles: 4 });
    const total = 4 * 25 + 3 * 5 + 15;
    const endMin = 9 * 60 + total;
    const end = `${String(Math.floor(endMin / 60)).padStart(2, '0')}:${String(endMin % 60).padStart(2, '0')}`;
    must(base.totalMinutes === 115 && total === 130 && end === '11:10');
    return `4×25m with 5m breaks + 15m long break after cycle 4 -> 130m, ends 11:10 (current plan: 115m, ends ${base.end})`;
  });

  add('Study', 'Skip breaks (back-to-back focus blocks)', 'Good', ['Customization', 'QOL'], 'helper', () => {
    const base = OH.planPomodoro({ start: '09:00', focus: 25, brk: 5, cycles: 4 });
    const noBreak = 4 * 25;
    const saved = base.totalMinutes - noBreak;
    must(noBreak === 100 && saved === 15);
    return `4×25m back-to-back -> 100m, ends 10:40; saves 15m of breaks vs the current plan (115m, ends ${base.end})`;
  });

  add('Study', 'Next-day marker when a plan crosses midnight', 'Good', ['Accessibility/Ease of use', 'QOL'], 'helper', () => {
    const late = OH.planPomodoro({ start: '23:30', focus: 25, brk: 5, cycles: 3 });
    const [eh, em] = late.end.split(':').map(Number);
    const cross = eh * 60 + em < 23 * 60 + 30;
    const label = late.end + (cross ? ' (+1 day)' : '');
    const day = OH.planPomodoro({ start: '09:00', focus: 25, brk: 5, cycles: 3 });
    must(cross && label === '00:55 (+1 day)' && day.end === '10:25');
    return `23:30 + 3 cycles -> "${label}"; 09:00 -> "${day.end}" (no tag). Current output shows only "ends ${late.end}"`;
  });

  add('Study', 'Pomodoro presets (Classic, Deep Work, Quick Sprint)', 'Good', ['Customization', 'Onboarding'], 'helper', () => {
    const presets = [['Classic', 25, 5, 4], ['Deep Work', 50, 10, 3], ['Quick Sprint', 15, 3, 4]];
    const out = presets.map(([name, focus, brk, cycles]) => {
      const p = OH.planPomodoro({ start: '09:00', focus, brk, cycles });
      return `${name} ${p.totalMinutes}m/ends ${p.end}`;
    });
    must(out[0] === 'Classic 115m/ends 10:55' && out[1] === 'Deep Work 170m/ends 11:50' && out[2] === 'Quick Sprint 69m/ends 10:09');
    return out.join(' · ');
  });

  /* ===================== Batch 4 (16-20) — Time log & grades ===================== */

  add('Study', 'Study time log: merge subjects that differ only by case or spaces', 'Great', ['QOL', 'Data'], 'helper', () => {
    const raw = [{ subject: 'Math', minutes: 30 }, { subject: ' math ', minutes: 30 }, { subject: 'Math', minutes: 30 }, { subject: 'Biology', minutes: 45 }];
    const cur = OH.studyLog(raw);
    const map = new Map();
    raw.forEach((r) => {
      const key = String(r.subject || '').trim().replace(/\s+/g, ' ').toLowerCase();
      if (!map.has(key)) map.set(key, { subject: String(r.subject || '').trim(), minutes: 0 });
      map.get(key).minutes += r.minutes;
    });
    const merged = OH.studyLog([...map.values()]);
    must(cur.entries.length === 3 && merged.entries.length === 2 && merged.entries[0].subject === 'Math' && merged.entries[0].minutes === 90);
    return `"Math" 30 + " math " 30 + "Math" 30 + Biology 45 -> merged: Math 90m (75%), Biology 45m (25%); current studyLog gives 3 subjects (Math 60, math 30, Biology 45)`;
  });

  add('Study', 'Study time log: import Stopwatch sessions', 'Great', ['Integration', 'Data'], 'helper', () => {
    const sessions = [{ label: 'Study', ms: 1500000 }, { label: 'Math', ms: 900000 }, { label: '', ms: 600000 }];
    const rows = sessions.map((s) => ({ subject: (s.label || 'Focus').trim(), minutes: Math.round(s.ms / 60000) }));
    const out = OH.studyLog(rows);
    must(out.entries.length === 3 && out.total === 50);
    return `25m Study + 15m Math + 10m unlabeled -> studyLog: "${out.headline}"; rows: Study 25m (50%), Math 15m (30%), Focus 10m (20%)`;
  });

  add('Study', 'Study time log: daily goal with progress percent', 'Good', ['QOL', 'Customization'], 'helper', () => {
    const log = OH.studyLog([{ subject: 'Math', minutes: 90 }, { subject: 'Biology', minutes: 45 }]);
    const goal = 120;
    const pct = Math.round((log.total / goal) * 100);
    const text = `Goal 120m · ${log.total}m done · ${pct}% (+${log.total - goal}m over)`;
    must(log.total === 135 && pct === 113);
    return `135m studied vs a 120m goal -> "${text}"; 45m would show 38% and "75m left"`;
  });

  add('Study', 'Weighted grade: "What do I need on the final?" calculator', 'Brilliant', ['QOL'], 'helper', () => {
    const cur = OH.weightedGrade([{ score: 80, weight: 50 }]);
    const needed = (85 * 100 - 80 * 50) / 50;
    const need2 = (95 * 100 - 80 * 50) / 50;
    must(cur.grade === 80 && needed === 90 && need2 === 110);
    return `80 at weight 50 + final at weight 50: target 85 -> need 90 on the final; target 95 -> need 110 ("not possible, max 100")`;
  });

  add('Study', 'Weighted grade: drop the lowest score option', 'Great', ['QOL', 'Customization'], 'helper', () => {
    const rows = [{ score: 60, weight: 20 }, { score: 80, weight: 30 }, { score: 100, weight: 50 }];
    const all = OH.weightedGrade(rows);
    const min = Math.min(...rows.map((x) => x.score));
    const dropped = OH.weightedGrade(rows.filter((r) => r.score !== min));
    must(all.grade === 86 && dropped.grade === 92.5 && dropped.letter === 'A');
    return `60/80/100 at 20/30/50 -> ${all.grade}% (${all.letter}); drop the 60 -> ${dropped.grade}% (${dropped.letter}), weights rescaled to 80%`;
  });

  /* ===================== Batch 5 (21-25) — Grades & habits ===================== */

  add('Study', 'Weighted grade: GPA-style points beside the letter', 'Good', ['QOL', 'Onboarding'], 'helper', () => {
    const gpaPoints = (pct) => (pct >= 93 ? 4.0 : pct >= 90 ? 3.7 : pct >= 87 ? 3.3 : pct >= 83 ? 3.0 : pct >= 80 ? 2.7 : pct >= 77 ? 2.3 : pct >= 73 ? 2.0 : pct >= 70 ? 1.7 : pct >= 67 ? 1.3 : pct >= 65 ? 1.0 : 0);
    const g85 = OH.weightedGrade([{ score: 80, weight: 50 }, { score: 90, weight: 50 }]);
    const g92 = OH.weightedGrade([{ score: 92, weight: 100 }]);
    const g66 = OH.weightedGrade([{ score: 66, weight: 100 }]);
    must(g85.grade === 85 && gpaPoints(g85.grade) === 3.0 && gpaPoints(g92.grade) === 3.7 && gpaPoints(g66.grade) === 1.0);
    return `85% (B) -> 3.0 GPA points · 92% (A) -> 3.7 · 66% (D) -> 1.0; reads weightedGrade ${g85.grade}% and adds a points row`;
  });

  add('Study', 'Weighted grade: name the missing weight to reach 100%', 'Meh/Ok', ['Accessibility/Ease of use'], 'helper', () => {
    const g = OH.weightedGrade([{ score: 80, weight: 50 }, { score: 90, weight: 30 }]);
    const missing = 100 - g.weightTotal;
    must(g.weightTotal === 80 && g.warning.includes('80%') && missing === 20);
    return `weights 50 + 30 -> current warning "${g.warning}" · plain hint "Add 20% more weight to reach 100%"`;
  });

  add('Study', 'Weighted grade: show what each row adds to the final mark', 'Good', ['QOL', 'Look/Feel'], 'helper', () => {
    const rows = [{ name: 'Homework', score: 80, weight: 50 }, { name: 'Exam', score: 90, weight: 50 }];
    const g = OH.weightedGrade(rows);
    const parts = rows.map((r) => ({ name: r.name, add: round((r.score * r.weight) / g.weightTotal, 1) }));
    const sum = round(parts.reduce((s, p) => s + p.add, 0), 1);
    must(g.grade === 85 && parts[0].add === 40 && parts[1].add === 45 && sum === 85);
    return `Homework 80×50% = +40.0 points, Exam 90×50% = +45.0 points -> total ${sum} (matches weightedGrade ${g.grade}%)`;
  });

  add('Study', 'Habit streak: weekly target (for example, 3 days a week)', 'Good', ['Customization', 'QOL'], 'standalone', () => {
    const parse = (d) => new Date(d + 'T00:00:00Z');
    const isoDow = (d) => (d.getUTCDay() + 6) % 7;
    const today = '2026-12-20';
    const t = parse(today);
    const monday = new Date(t.getTime() - isoDow(t) * 86400000);
    const sunday = new Date(monday.getTime() + 6 * 86400000);
    const dates = ['2026-12-14', '2026-12-16', '2026-12-18', '2026-12-08'];
    const inWeek = [...new Set(dates)].filter((d) => parse(d) >= monday && parse(d) <= sunday);
    const target = 3;
    const status = inWeek.length >= target ? `Met ${inWeek.length}/${target}` : `${target - inWeek.length} short (${inWeek.length}/${target})`;
    must(inWeek.length === 3 && status === 'Met 3/3');
    return `week Mon 14 … Sun 20 Dec: marks on 14, 16, 18 -> "Met 3/3"; target 5 -> "2 short (3/5)"; 8 Dec is outside the week and ignored`;
  });

  add('Study', 'Habit streak: sort habits by current streak', 'Good', ['QOL', 'Look/Feel'], 'helper', () => {
    const data = [
      ['Chemistry', ['2026-12-20']],
      ['Reading', ['2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20']],
      ['Math', ['2026-12-19', '2026-12-20']],
    ];
    const sorted = data.map(([name, dates]) => ({ name, s: OH.habitStats(dates, '2026-12-20') }))
      .sort((a, b) => b.s.current - a.s.current || a.name.localeCompare(b.name));
    must(sorted.map((x) => x.name).join(',') === 'Reading,Math,Chemistry' && sorted[0].s.current === 5);
    return 'Chemistry 1, Reading 5, Math 2 -> sorted "Reading 5 · Math 2 · Chemistry 1" (current order stays as typed)';
  });

  /* ===================== Batch 6 (26-30) — Habits & formulas ===================== */

  add('Study', 'Habit streak: one-click "Done today"', 'Great', ['QOL', 'Accessibility/Ease of use'], 'helper', () => {
    const dates = ['2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17'];
    const before = OH.habitStats(dates, '2026-12-18');
    const afterDates = dates.includes('2026-12-18') ? dates : dates.concat('2026-12-18');
    const after = OH.habitStats(afterDates, '2026-12-18');
    const again = afterDates.includes('2026-12-18') ? afterDates : afterDates.concat('2026-12-18');
    must(before.current === 5 && after.current === 6 && again.length === afterDates.length);
    return '5-day run with today 2026-12-18 open -> "Done today" adds one date, current streak 5 -> 6; a second click adds nothing';
  });

  add('Study', 'Habit streak: "last done" age and a keep-it-going hint', 'Good', ['QOL'], 'helper', () => {
    const keep = OH.habitStats(['2026-12-17', '2026-12-18', '2026-12-19'], '2026-12-20');
    const broken = OH.habitStats(['2026-12-16', '2026-12-17', '2026-12-18'], '2026-12-20');
    const daysSince = (d, today) => Math.round((new Date(today + 'T00:00:00Z') - new Date(d + 'T00:00:00Z')) / 86400000);
    const d1 = daysSince('2026-12-19', '2026-12-20');
    const d2 = daysSince('2026-12-18', '2026-12-20');
    must(keep.current === 3 && broken.current === 0 && d1 === 1 && d2 === 2);
    return `last done yesterday (1 day ago) -> streak still ${keep.current}, hint "Mark today to keep 3 days"; last done 2 days ago -> streak ${broken.current}`;
  });

  add('Study', 'Formula lookup: fill the formula with its sample values', 'Great', ['Integration', 'QOL'], 'helper', () => {
    const fill = (f) => f.expr.replace(/\b([a-z])\b/g, (_, name) => (Object.prototype.hasOwnProperty.call(f.sample, name) ? String(f.sample[name]) : name));
    const circle = OH.searchFormulas('area').find((f) => f.id === 'circle');
    const expr = fill(circle);
    const value = Math.PI * Math.pow(circle.sample.r, 2);
    const density = OH.searchFormulas('density')[0];
    const expr2 = fill(density);
    must(expr === 'pi * 2^2' && round(value, 2) === 12.57 && expr2 === '10 / 2');
    return `circle r=2 -> "${expr}" = ${round(value, 2)}; density -> "${expr2}" = 5; one click fills the formula, no manual letter swapping`;
  });

  add('Study', 'Formula lookup: typo-tolerant search', 'Good', ['Accessibility/Ease of use'], 'helper', () => {
    const osa = (a, b) => {
      const m = a.length;
      const n = b.length;
      const d = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
      for (let i = 0; i <= m; i += 1) d[i][0] = i;
      for (let j = 0; j <= n; j += 1) d[0][j] = j;
      for (let i = 1; i <= m; i += 1) {
        for (let j = 1; j <= n; j += 1) {
          const cost = a[i - 1] === b[j - 1] ? 0 : 1;
          d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
          if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
        }
      }
      return d[m][n];
    };
    const fuzzy = (q) => {
      const s = String(q || '').trim().toLowerCase();
      if (!s) return OH.FORMULAS.slice();
      return OH.FORMULAS.filter((f) => {
        const hay = `${f.name} ${f.group} ${f.expr} ${f.vars}`.toLowerCase();
        if (hay.includes(s)) return true;
        return hay.split(/[^a-z0-9]+/).filter((w) => w.length >= 3).some((w) => osa(s, w) <= 2);
      });
    };
    const typo1 = fuzzy('rectangel');
    const typo2 = fuzzy('densty');
    const hit = OH.searchFormulas('area');
    must(typo1.length === 1 && typo1[0].id === 'rect', JSON.stringify(typo1.map((f) => f.id)));
    must(typo2.length === 1 && typo2[0].id === 'density', JSON.stringify(typo2.map((f) => f.id)));
    must(hit.length === 3 && OH.searchFormulas('rectangel').length === 0);
    return `"rectangel" -> 1 hit (Area of a rectangle); "densty" -> 1 hit (Density); "area" still gives 3; current search finds 0 for the typos`;
  });

  add('Study', 'Formula lookup: add Pythagorean, quadratic and simple-interest formulas', 'Good', ['QOL', 'Onboarding'], 'helper', () => {
    const extra = [
      { id: 'pythagoras', name: 'Pythagorean theorem', group: 'Geometry', expr: 'sqrt(a^2 + b^2)', vars: 'a, b = legs', sample: { a: 3, b: 4 }, expect: 5 },
      { id: 'quadratic', name: 'Quadratic root', group: 'Algebra', expr: '(-b + sqrt(b^2 - 4*a*c)) / (2*a)', vars: 'a, b, c', sample: { a: 1, b: -3, c: 2 }, expect: 2 },
      { id: 'interest', name: 'Simple interest', group: 'Finance', expr: 'p * r * t / 100', vars: 'p = principal, r = rate %, t = years', sample: { p: 1000, r: 5, t: 2 }, expect: 100 },
    ];
    const all = OH.FORMULAS.concat(extra);
    const hits = all.slice(8).map((f) => {
      const js = f.expr.replace(/\^/g, '**').replace(/\bsqrt\b/g, 'Math.sqrt').replace(/\b([a-z])\b/g, (_, n) => `(${f.sample[n]})`);
      const v = Function('return ' + js)();
      must(Math.abs(v - f.expect) < 1e-9, f.name + ' gave ' + v);
      return `${f.name}=${round(v, 2)}`;
    });
    must(OH.FORMULAS.length === 8 && all.length === 11);
    return `8 -> 11 formulas: ${hits.join(' · ')}; quadratic second root (-b - sqrt)/2a = 1`;
  });

  /* ===================== Batch 7 (31-35) — Citation formatter ===================== */

  add('Study', 'Citation: "et al." for in-text citations with three or more authors', 'Great', ['QOL', 'Data'], 'helper', () => {
    const splitAuthors = (text) => String(text || '').split(';').map((s) => s.trim()).filter(Boolean);
    const inText = (author, year, style) => {
      const authors = splitAuthors(author);
      const fam = authors[0].split(',')[0].trim();
      const etal = authors.length >= 3 ? ' et al.' : '';
      return style === 'MLA' ? `(${fam}${etal})` : `(${fam}${etal}, ${year})`;
    };
    const three = 'Doe, Jane; Smith, John; Roe, Ann';
    const cur = OH.formatCitation({ style: 'APA', author: three, year: '2024', title: 'Study', source: 'Overlay Press' });
    must(inText(three, '2024', 'APA') === '(Doe et al., 2024)' && inText('Doe, Jane; Smith, John', '2024', 'APA') === '(Doe, 2024)');
    must(/et al\./.test(inText(three, '2024', 'MLA')) && cur.reference === 'Doe, J. J. A. (2024). Study. Overlay Press.');
    return `3 authors -> "${inText(three, '2024', 'APA')}"; 2 authors -> "(Doe, 2024)"; current in-text is "${cur.inText}" and reference "${cur.reference}" ("J. J. A." initials)`;
  });

  add('Study', 'Citation: clean DOI links and label them', 'Good', ['Data', 'QOL'], 'helper', () => {
    const raw = 'doi:10.1000/xyz';
    const clean = raw.replace(/^doi:\s*/i, 'https://doi.org/');
    const ref = OH.formatCitation({ author: 'Doe, Jane', year: '2024', title: 'Study', source: 'Overlay Press', url: raw });
    const ref2 = OH.formatCitation({ author: 'Doe, Jane', year: '2024', title: 'Study', source: 'Overlay Press', url: clean });
    must(clean === 'https://doi.org/10.1000/xyz' && ref.reference.includes('doi:10.1000/xyz') && ref2.reference.includes('https://doi.org/10.1000/xyz'));
    return `"doi:10.1000/xyz" -> "${clean}"; APA ref now ends "Overlay Press. https://doi.org/10.1000/xyz." (current keeps "doi:10.1000/xyz.")`;
  });

  add('Study', 'Citation: Chicago style option', 'Good', ['Customization'], 'standalone', () => {
    const chicago = (v) => `${v.author}. ${v.year}. "${v.title}." ${v.source}.`;
    const out = chicago({ author: 'Doe, Jane', year: '2024', title: 'Study habits that stick', source: 'Overlay Press' });
    must(out === 'Doe, Jane. 2024. "Study habits that stick." Overlay Press.');
    return `Chicago bibliography -> "${out}"; current style picker offers only APA 7 and MLA 9`;
  });

  add('Study', 'Citation: copy the reference and the in-text citation as one block', 'Good', ['Integration', 'QOL'], 'helper', () => {
    const out = OH.formatCitation({ style: 'APA', author: 'Doe, Jane', year: '2024', title: 'Study habits that stick', source: 'Overlay Press', url: 'https://example.com/study' });
    const both = `${out.reference}\n${out.inText}`;
    const lines = both.split('\n');
    must(lines.length === 2 && lines[0] === out.reference && lines[1] === '(Doe, 2024)');
    return `Copy both -> 2 lines (${both.length} chars): "${out.reference}" / "${out.inText}"`;
  });

  add('Study', 'Citation: list missing fields before you copy', 'Good', ['Onboarding', 'Accessibility/Ease of use'], 'helper', () => {
    const missing = (v) => {
      const out = [];
      if (!String(v.year || '').trim()) out.push('year (shows n.d.)');
      if (!String(v.source || '').trim()) out.push('source');
      if (!String(v.url || '').trim()) out.push('url / DOI');
      return out;
    };
    const v = { author: 'Doe, Jane', title: 'Study habits', year: '', source: '', url: '' };
    const out = OH.formatCitation(v);
    const miss = missing(v);
    must(miss.length === 3 && out.reference.includes('(n.d.)'));
    return `author + title only -> missing: ${miss.join(', ')}; 2 of 5 fields filled; reference becomes "${out.reference}"`;
  });

  /* ===================== Batch 8 (36-40) — Backup doctor & Study-wide ===================== */

  add('Study', 'Backup doctor: compare backup counts with the current library', 'Great', ['Data', 'Security'], 'helper', () => {
    const backup = JSON.stringify({
      format: 'overlay-backup', version: 1,
      state: { notes: [{ id: 'n1' }, { id: 'n2' }], timers: [{ id: 't1' }, { id: 't2' }, { id: 't3' }, { id: 't4' }] },
    });
    const info = OH.inspectBackup(backup);
    const current = { notes: 5, timers: 3 };
    const dn = info.counts.notes - current.notes;
    const dt = info.counts.timers - current.timers;
    must(info.counts.notes === 2 && info.counts.timers === 4 && dn === -3 && dt === 1);
    return `backup 2 notes / 4 timers vs current 5 notes / 3 timers -> "notes -3, timers +1 before restore"; current doctor shows counts only`;
  });

  add('Study', 'Backup doctor: flag duplicate ids inside the backup', 'Good', ['Data', 'Security'], 'helper', () => {
    const backup = JSON.stringify({
      format: 'overlay-backup', version: 1,
      state: { notes: [{ id: 'n1' }, { id: 'n1' }], timers: [{ id: 't1' }, { id: 't2' }, { id: 't1' }] },
    });
    const state = JSON.parse(backup).state;
    const seen = new Set();
    const dups = [];
    ['notes', 'timers'].forEach((k) => state[k].forEach((item) => { if (seen.has(item.id)) dups.push(item.id); else seen.add(item.id); }));
    const info = OH.inspectBackup(backup);
    must(dups.join(',') === 'n1,t1' && info.warnings.length === 0);
    return `duplicate ids n1 (notes) and t1 (timers) -> "2 duplicate ids: n1, t1"; current Backup doctor warnings: none`;
  });

  add('Study', 'Backup doctor: warn about a newer backup version', 'Good', ['Security', 'Data'], 'helper', () => {
    const info = OH.inspectBackup(JSON.stringify({ format: 'overlay-backup', version: S.BACKUP_VERSION + 1, state: { notes: [] } }));
    const warning = info.version > S.BACKUP_VERSION ? `Backup version ${info.version} is newer than this app (v${S.BACKUP_VERSION}). Some fields may be lost.` : '';
    must(/newer than this app/.test(warning) && info.warnings.length === 0);
    return `backup v${S.BACKUP_VERSION + 1} on app v${S.BACKUP_VERSION} -> "${warning}"; current warnings list: none`;
  });

  add('Study', 'Study tools locked until a daily streak is met', 'Worse', ['Accessibility/Ease of use', 'Onboarding'], 'helper', () => {
    const streak = 0;
    const gate = 3;
    const locked = OH.MODULES.filter(() => streak < gate);
    must(locked.length === 11 && locked.some((m) => m.id === 'unitconvert') && locked.some((m) => m.id === 'citations'));
    return `streak 0 with a 3-day gate -> ${locked.length} of ${OH.MODULES.length} tools locked, including Unit converter and Citation formatter; blocks study help behind a habit game`;
  });

  add('Study', 'Backup doctor: warn about a backup over the 8 MB import limit', 'Good', ['Performance', 'Data'], 'helper', () => {
    const big = 9 * 1024 * 1024;
    const limit = S.BACKUP_LIMIT;
    const msg = big > limit ? `This backup is ${OH.humanSize(big)}; the import limit is ${OH.humanSize(limit)}. Import may fail.` : '';
    must(big > limit && msg === 'This backup is 9.0 MB; the import limit is 8.0 MB. Import may fail.');
    return `backup 9.0 MB vs limit 8.0 MB -> "${msg}"; a 1.5 KB backup (${OH.humanSize(1500)}) gives no warning`;
  });

  /* ===================== Batch 9 (41-45) — Units, budget ===================== */

  add('Study', 'Unit converter: add time units (seconds, minutes, hours, days)', 'Good', ['QOL'], 'standalone', () => {
    const table = { s: 1, min: 60, h: 3600, day: 86400 };
    const convert = (v, from, to) => (Number(v) * table[from]) / table[to];
    must(OH.convertUnit('time', 2, 'h', 's') === null && convert(2, 'h', 's') === 7200 && convert(90, 'min', 'h') === 1.5);
    return 'time table s/min/h/day -> 2 h = 7200 s, 90 min = 1.5 h, 1 day = 86400 s; current convertUnit("time", …) returns null';
  });

  add('Study', 'Unit converter: show the temperature conversion step', 'Good', ['Onboarding', 'QOL'], 'helper', () => {
    const f = OH.convertUnit('temperature', 100, 'c', 'f');
    const c = OH.convertUnit('temperature', 32, 'f', 'c');
    must(f === 212 && c === 0);
    return `"100°C × 9/5 + 32 = ${round(f, 1)}°F · 32°F − 32 × 5/9 = ${round(c, 1)}°C"; current runModule prints only the result ("100 C = 212 F")`;
  });

  add('Study', 'Unit converter: swap units button', 'Good', ['Accessibility/Ease of use', 'QOL'], 'helper', () => {
    const mi = OH.convertUnit('length', 5, 'km', 'mi');
    const back = OH.convertUnit('length', mi, 'mi', 'km');
    const lb = OH.convertUnit('mass', 2, 'kg', 'lb');
    must(Math.abs(mi - 3.106856) < 1e-5 && round(back, 6) === 5 && round(lb, 3) === 4.409);
    return `5 km -> ${round(mi, 6)} mi -> Swap -> ${round(back, 6)} km; 2 kg -> ${round(lb, 3)} lb; one click flips from/to and keeps the value`;
  });

  add('Study', 'Monthly budget: "left per day" for the rest of the month', 'Great', ['QOL'], 'helper', () => {
    const out = OH.budgetCheck({ income: 1500, rows: [{ name: 'Rent', amount: 700 }, { name: 'Food', amount: 300 }, { name: 'Transport', amount: 100 }, { name: 'Books', amount: 120 }] });
    const perDay = out.left / 10;
    const over = OH.budgetCheck({ income: 1000, rows: [{ name: 'Rent', amount: 900 }, { name: 'Food', amount: 300 }] });
    must(out.left === 280 && perDay === 28 && over.over === true && over.left === -200);
    return `left 280.00 over 10 days -> 28.00/day; over budget (left -200.00) -> 0.00/day and "Over by 200.00"`;
  });

  add('Study', 'Monthly budget: flag a category over half of income', 'Good', ['Look/Feel', 'QOL'], 'helper', () => {
    const out = OH.budgetCheck({ income: 1500, rows: [{ name: 'Rent', amount: 900 }, { name: 'Food', amount: 300 }] });
    const flagged = out.rows.filter((r) => r.pct > 50);
    must(flagged.length === 1 && flagged[0].name === 'Rent' && flagged[0].pct === 60);
    return 'Rent 900 of 1500 = 60% -> flagged "over half of income"; Food 300 = 20% not flagged; rows stay sorted big first (Rent, Food)';
  });

  /* ===================== Batch 10 (46-50) — Text tools, ambient noise, tab UX ===================== */

  add('Study', 'Text tools: exam answer character counter with "left" budget', 'Good', ['QOL'], 'helper', () => {
    const t = OH.textTools('x'.repeat(420));
    const limit = 500;
    const over = OH.textTools('y'.repeat(530));
    must(t.chars === 420 && over.chars === 530);
    return `420 chars with a 500 limit -> "420 / 500 characters · 80 left"; 530 chars -> "530 / 500 characters · 30 over"`;
  });

  add('Study', 'Voice input for every Study tool', 'Worse', ['Accessibility/Ease of use', 'Security'], 'standalone', () => {
    const hasSpeech = typeof globalThis.SpeechRecognition !== 'undefined' || typeof globalThis.webkitSpeechRecognition !== 'undefined';
    must(!hasSpeech);
    return 'no speech engine in Node or Electron-offscreen; voice input needs a mic permission, a speech model and a privacy rule, so it is rejected now';
  });

  add('Study', 'Ambient focus noise: remember the last noise and volume', 'Good', ['Customization', 'Data'], 'standalone', () => {
    const store = {};
    const saveNoise = (kind, volume) => {
      store.overlay_study_noise = JSON.stringify({ kind: ['white', 'pink', 'brown'].includes(kind) ? kind : 'brown', volume: clamp(Math.round(Number(volume) * 100), 0, 100) });
    };
    const loadNoise = () => {
      try {
        const d = JSON.parse(store.overlay_study_noise || 'null');
        if (!d || typeof d.kind !== 'string') return { kind: 'white', volume: 25 };
        return { kind: ['white', 'pink', 'brown'].includes(d.kind) ? d.kind : 'white', volume: clamp(Number(d.volume) || 0, 0, 100) };
      } catch (err) { return { kind: 'white', volume: 25 }; }
    };
    saveNoise('pink', 0.35);
    must(JSON.stringify(loadNoise()) === '{"kind":"pink","volume":35}' && store.overlay_study_noise.length < 60);
    store.overlay_study_noise = 'not json';
    must(loadNoise().kind === 'white' && loadNoise().volume === 25);
    return 'pink at 0.35 saved -> reload {kind:"pink",volume:35}; bad JSON -> default white 25; noise currently resets every visit';
  });

  add('Study', 'Ambient focus noise: sleep timer that stops the noise', 'Good', ['QOL'], 'standalone', () => {
    const now = 1000000;
    const until = now + 30 * 60000;
    const isOn = (t) => t < until;
    const left = (t) => {
      const s = Math.max(0, Math.ceil((until - t) / 1000));
      return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    };
    must(isOn(now + 29 * 60000) && !isOn(until) && left(now) === '30:00' && left(now + 1799000) === '0:01');
    return '30 min sleep timer -> "Stop noise in 30:00", noise stays on at 29:00 left (1:00), stops at 0:00';
  });

  add('Study', 'Study tab: filter box to find a tool by name or summary', 'Great', ['Accessibility/Ease of use', 'QOL'], 'helper', () => {
    const filter = (q) => {
      const s = String(q || '').trim().toLowerCase();
      if (!s) return OH.MODULES.slice();
      return OH.MODULES.filter((m) => `${m.name} ${m.summary}`.toLowerCase().includes(s));
    };
    const cit = filter('cit');
    const conv = filter('conv');
    const none = filter('zzz');
    must(cit.length === 1 && cit[0].id === 'citations' && conv.length === 1 && conv[0].id === 'unitconvert' && none.length === 0);
    return `"cit" -> Citation formatter; "conv" -> Unit converter; "zzz" -> 0 of 11 tools; empty query -> all 11 tools in the nav`;
  });
};
