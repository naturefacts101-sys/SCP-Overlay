# Overlay 2.18.0 — three-pass prototype triage and ranked build list

This report follows the 2.18.0 prototype round (319 ideas: 208 Worked, 92 Marginal, 19 Worse). Every Marginal and Worse idea got three redesign passes. Nothing in `app/`, `electron/`, `archive/v2.18.0/` or the release ZIP was changed.

## Result in one look

| Stage | Ideas | Worked | Marginal | Rejected (Worse) |
|-------|------:|-------:|---------:|-----------------:|
| Original prototype round | 319 | 208 | 92 | 19 |
| After 3 passes | 319 | **257** (253 build entries) | **51** | **11** |
| Master 5-level list (Worked + Marginal) | 308 | 257 | 51 | 0 (excluded) |

- **44 of 92 Marginal ideas were upgraded to Worked** (40 new build entries). 3 entries merge 7 ideas (#8 + #39; #62 + #63 + #64; #67 + #68), so 7 ideas become 3 entries (4 fewer entries).
- **5 of 19 Worse ideas were upgraded to Worked** after redesign. **3 more Worse ideas were upgraded to Marginal** (Worse #11, #13, #19) and then got the full marginal pass.
- **11 Worse ideas stay fully rejected.** Each has a stated condition for a later look, or is marked as final rejection.
- **51 Marginal ideas stay Marginal:** Little gain 14, Overlaps slightly 25, Non practical 8, Safe to skip 4. They are included in the 5-level master list under **on hold** and in full pass tables below.
- **46 upgrade prototypes ran in Node and all 46 passed** (`node prototypes/run-upgrade-prototypes.js`). 44 cover promoted build items; 2 tests (X6, X7) cover the 3 Worse ideas that stay Marginal (Worse #11, #13, #19). P1 (focus mode) is UI-only and has no Node test.
- **Evidence type:** 6 tests call a real app module (P26, P29, P34, P40, X6, X7); 40 are standalone logic prototypes that reimplement the candidate rule. The table below labels each one.
- The master list has **304 entries** in 5 levels: **253 queued build entries** plus **51 Marginal entries on hold**. It covers all **308 non-rejected ideas** (257 worked + 51 marginal). The 257 worked ideas fit in 253 entries because 3 entries merge 7 ideas (4 fewer entries).

How the three passes worked:
1. **Pass 1 — remove the objection.** Cut scope, move the trigger to an existing surface, or fix the safety gap named in the first round.
2. **Pass 2 — redesign the behaviour.** Change defaults, combine with an existing feature or pair it with the missing control.
3. **Pass 3 — test the smallest useful version.** Run a stand-alone prototype check. If it still loses to an existing feature or needs too much machinery, keep it Marginal and put it in one of the four buckets.

### Pass-3 collision checks (already shipped or duplicated)

These turned up while checking the existing app against the prototypes. They need no new feature work:

- **M34 — Debounce saves for rapid slider input:** already in `app/app-core.js` (`save()` batches for 180 ms and flushes on pagehide, beforeunload and hidden visibility).
- **W67 — Flush pending state when the window hides:** also already in `app/app-core.js`; keep it in the ranked list as a regression check.
- **M23 — Preview a custom melody when picked:** **Tones → Preview** already plays the tone without saving.
- **M44 — Clickable card folder path:** v2.18.0 already ships the card path click, leaf folder label and full-path tooltip.
- **M69 — Collapse zone helper:** checklist zones already fold and keep their `fold` state; only Fold all (P7) was new.
- **M83 — Single-instance reminder:** `electron/main.js` already restores, shows and focuses the existing window on a second launch.
- **M16 — Auto-dismiss notices:** v2.18.0 already clears transient status messages after 6 seconds.
- **W178 — Windows reserved ZIP file names:** already fixed in v2.18.0 after the audit.
- **W172 — Table column alignment:** alignment parsing worked and table HTML already supports `text-align`; confirm before adding parser work.

## New build items and their test evidence

45 build entries were promoted from Marginal or Worse. P1 is a UI-only design. The other 44 have a passing Node prototype; the 2 tests for Worse ideas that stay Marginal (X6, X7) are shown in the Marginal tables.

| ID | Build item | Tier | Source ideas | Evidence type | Pass-3 result |
|----|------------|------|--------------|---------------|---------------|
| P1 | Focus mode with a visible Exit focus (F9) chip | T3 | Marginal #2 | UI-only design (no Node test) | UI-only design: hide chrome, keep drag bar, floating Exit focus (F9) chip and Esc/F9 restore; no Node test. |
| P2 | Relative date tokens (@today, @tomorrow, @+7d) plus Insert date menu | T3 | Marginal #8, Marginal #39 | Standalone logic prototype | **PASS** — Review notes 2026-12-19 and 2026-12-20; lab 2026-12-26; Today / Tomorrow / Next week insert tokens that stay current on reuse |
| P3 | Manual note sort mode (pins stay first) | T2 | Marginal #9 | Standalone logic prototype | **PASS** — manual order [c,a] with pinned B first -> bcad; updatedAt mode -> bdac; new notes go last |
| P4 | Exact duplicate note check in Data health | T3 | Marginal #11 | Standalone logic prototype | **PASS** — exact normalized title+body pair n1+n2 flagged; similar "v2" note not flagged |
| P5 | Follow OS reduced-motion setting automatically | T2 | Marginal #13 | Standalone logic prototype | **PASS** — pref system + OS reduce -> on; OS normal -> off; manual reduce/full still wins |
| P6 | Calc function autocomplete with signature hint | T3 | Marginal #18 | Standalone logic prototype | **PASS** — med -> median (median(a, b, ...)); fac -> factorial (factorial(n)); no popup after a number |
| P7 | Fold / Expand all checklist zones | T4 | Marginal #20 | Standalone logic prototype | **PASS** — Fold all -> 3/3 zones folded, z1 total 2, z2 total 1, all 3 items kept; Expand all restores; totals unchanged |
| P8 | Reminder text filter (shown at 6+ reminders) | T3 | Marginal #21 | Standalone logic prototype | **PASS** — hidden for 5 reminders, shown at 6; query "essay" keeps 2 of 6 |
| P9 | RED ALERT repeat (max 3) with visible Stop repeating | T2 | Marginal #22 | Standalone logic prototype | **PASS** — rings at 0, 2 and 4 min, then stops; manual Stop clears the pending ring and blocks later rings |
| P10 | Scoped Undo chip for settings sliders | T4 | Marginal #26 | Standalone logic prototype | **PASS** — scale 1 -> 1.2 -> 1.4, Undo -> 1.2 -> 1; scoped to slider, no Ctrl+Z clash |
| P11 | “Unknown date” fallback on invalid note dates | T4 | Marginal #28 | Standalone logic prototype | **PASS** — not-a-date -> "Unknown date"; empty -> "Unknown date"; valid date unchanged |
| P12 | Tiered fuzzy (subsequence) palette matching | T3 | Marginal #32 | Standalone logic prototype | **PASS** — obn -> Open big Notes view; "note" -> direct matches before fuzzy, positions [0,5,9] |
| P13 | 30-day note trash with Restore and Delete forever | T1 | Marginal #35 | Standalone logic prototype | **PASS** — delete hides note+image; kept 1 ms before 30 days, purged at 30 days; restore brings both back |
| P14 | Lock / Unlock all notes in the current folder | T2 | Marginal #36 | Standalone logic prototype | **PASS** — folder f1 covers child folders f2/f3 only; Cancel changes 0; Lock all changes 2, Unlock all changes 3 |
| P15 | Shift+click block arrows to move to top / bottom | T4 | Marginal #37 | Standalone logic prototype | **PASS** — c at index 2 -> top = cabd; b at index 1 -> bottom = acdb; edge click is a no-op |
| P16 | Divider colour presets (5 theme tones) | T4 | Marginal #38 | Standalone logic prototype | **PASS** — tone danger kept; unknown tone falls back to accent; thickness clamps to 1..32 |
| P17 | Selection word count in the editor status bar | T4 | Marginal #40 | Standalone logic prototype | **PASS** — "Use the scanner" -> 3 words; empty -> 0; replaces floating bubble with status text |
| P18 | Small lazy cover thumbnail on note cards | T3 | Marginal #45 | Standalone logic prototype | **PASS** — picks first available image (img2), skips unavailable img1; hidden in compact density |
| P19 | Reorder sibling folders (subtrees stay attached) | T2 | Marginal #46 | Standalone logic prototype | **PASS** — moving f3 up -> roots f1,f3,f2; child c1 stays under f2; edge moves at top/bottom keep f1,f2,f3 |
| P20 | Drawing grid with optional 16 px snap | T3 | Marginal #48 | Standalone logic prototype | **PASS** — grid 16 px: 9 -> 16, 27 -> 32; snap off keeps raw point; coordinates never go below 0 |
| P21 | Web graph SVG export with links, labels and legend | T3 | Marginal #50 | Standalone logic prototype | **PASS** — valid SVG: 2 nodes, 1 link, 1 legend entry, labels escaped (415 chars) |
| P22 | Colour-blind-safe cluster palette (Okabe-Ito) | T2 | Marginal #51 | Standalone logic prototype | **PASS** — 8 fixed hues, min RGB distance 67; cycles only after 8; labels stay visible |
| P23 | Compact scrollable tab strip at narrow widths / high scale | T3 | Marginal #55 | Standalone logic prototype | **PASS** — 1100 px -> fits; 360 px -> scroll (overflows by 60 px); 600 px at 170% -> scroll, no wrap |
| P24 | Contrast-safe text selection colours | T4 | Marginal #57 | Standalone logic prototype | **PASS** — #ffe45c -> #070809 (15.8:1); #1a237e -> #ffffff (13.2:1) |
| P25 | Auto kbd badges for key combos in Help | T4 | Marginal #58 | Standalone logic prototype | **PASS** — CTRL+ALT+M, F11 and CTRL+S get kbd badges; plain text and HTML are escaped/untouched |
| P26 | Calc aliases: mean, factorial, tofixed | T5 | Marginal #62, Marginal #63, Marginal #64 | Calls app module: Tools.evalExpr | **PASS** — mean(2,4,6)=4; factorial(6)=720; tofixed(1/3,2)=0.33; aliases rewrite to avg/fact/round |
| P27 | Reciprocal trig trio: sec, csc, cot with guards | T5 | Marginal #65 | Standalone logic prototype | **PASS** — sec(0)=1, csc(90)=1, cot(45)=1; sec(90), csc(0) and cot(0) return null |
| P28 | One-variable linear equation solver (2x+3=11 -> x=4) | T2 | Marginal #66 | Standalone logic prototype | **PASS** — 2x=10 -> x=5; 2x+3=11 -> x=4; -x/2+1=4 -> x=-6; x+2=2x-5 -> x=7; quadratic/no-solution/bad input rejected |
| P29 | Natural-language double / triple / twice phrases | T5 | Marginal #67, Marginal #68 | Calls app module: Tools.evalExpr | **PASS** — double 12=24; triple 7=21; twice 9=18; "DOUBLE 5+1"=11 (binds the number, then adds); bare words left alone |
| P30 | Checklist item due dates with Overdue / Today badges | T2 | Marginal #70 | Standalone logic prototype | **PASS** — valid YYYY-MM-DD kept, bad dates dropped; Overdue / Today / Tomorrow / in 7 days; done hides badge |
| P31 | New checklist from a saved copy (ticks cleared) | T3 | Marginal #71 | Standalone logic prototype | **PASS** — saved copy keeps zones/colours/items, clears all ticks, gets new ids; original saved copy is untouched |
| P32 | Markdown definition lists (Term + “: definition”) | T3 | Marginal #72 | Standalone logic prototype | **PASS** — Term + ": definition" -> <dl><dt>/<dd>; multiple definitions per term; HTML escaped |
| P33 | Single-tilde strikethrough with strict boundaries | T4 | Marginal #73 | Standalone logic prototype | **PASS** — ~gone~ -> ~~gone~~; spaces, unpaired tildes, code spans and existing ~~strike~~ are untouched |
| P34 | Deflate-raw ZIP compression with store fallback | T2 | Marginal #78 | Calls app module: OverlayZip.crc32 + real unzip | **PASS** — 24 notes: store 45088 bytes vs deflate 4312 bytes (90% smaller); unzip -t reports no errors |
| P35 | Keyed alert dedupe (identical payloads only) | T3 | Marginal #84 | Standalone logic prototype | **PASS** — same timer payload at +200 ms skipped; a different timer at +200 ms still shows; same timer after 500 ms shows again |
| P36 | Clamp ghost label inside the monitor work area | T3 | Marginal #85 | Standalone logic prototype | **PASS** — right edge 1900 -> 1800 on 1920 px; negative monitor edge clamps at -1920/0; over-wide label shrinks to 320 px |
| P37 | Days-until badges on upcoming reminders | T3 | Marginal #88 | Standalone logic prototype | **PASS** — upcoming only: Today first, then two "in 7 days"; past and done reminders hidden |
| P38 | Paste CSV / TSV into the Table dialog | T2 | Marginal #89 | Standalone logic prototype | **PASS** — quoted comma, escaped quotes and quoted newline stay in one cell; TSV auto-detected; ragged row padded; 3x2 CSV -> 4 Markdown lines |
| P39 | Reading-time estimate beside the note word count | T4 | Marginal #90 | Standalone logic prototype | **PASS** — 0 words -> 0 min; 3 words -> 1 min; 200 words -> 1 min; 201 -> 2 min; 450 -> 3 min |
| P40 | Searchable formula reference with Insert to Calc | T3 | Marginal #92 | Calls app module: Tools.evalExpr | **PASS** — search "area" -> 3 formulas; all 8 expressions evaluate correctly with sample values; insert keeps variables as placeholders |
| X1 | True high-contrast theme through CSS variables | T2 | Worse #3 | Standalone logic prototype | **PASS** — all core pairs >= 7:1 (text 21.0:1, muted 12.4:1, accent 16.4:1, accent text 16.4:1); no invert filter, images keep their colours |
| X2 | Open app button on alerts with a validated open action | T3 | Worse #9 | Standalone logic prototype | **PASS** — open passes allowlist, hides the alert and focuses the main window; unknown types still fall back to dismiss; minutes clamp 1..120 |
| X3 | Number base converter (bin / oct / dec / hex) | T3 | Worse #12 | Standalone logic prototype | **PASS** — 255 -> FF / 11111111; 0b1010 -> 10; 0xFF -> 255; -10 -> -A; 0o17 -> 15; invalid digits and overflow rejected |
| X4 | All notes as one plain-text (.txt) export | T3 | Worse #16 | Standalone logic prototype | **PASS** — one file, 2 titled notes, underline heading + separator; markdown marks stripped; empty note skipped (124 chars) |
| X5 | Procedural focus noise (white / brown / rain, Web Audio) | T3 | Worse #18 | Standalone logic prototype | **PASS** — 3 sources created (filter on rain), only >0 channels start, Stop stops 3; levels clamp 0..100; one audio graph, no files |

## Master ranked list — all 5 levels (worked + marginal on hold)

The level sets priority. Rows inside a level are ordered alphabetically by area, then title, so the rank number is a band position, not a fine-grained score. Queued entries are original **Worked** ideas (`W#`) and **NEW** promoted entries (`P#`, `X#`). **Marginal entries on hold** sit after the queued entries in the same level: they are listed so every non-rejected idea is in one priority list, but they are not in the build queue. Tags such as “Check first” point to the collision notes above.

### Should've been added earlier — 14 queued

Basic gaps, daily-use wins and data-safety basics. Do these first.

| Rank | Idea | Area | Source / note |
|-----:|------|------|---------------|
| 1 | "Linked from" backlinks section in a note | App-wide | W13 |
| 2 | Global search across notes, checklists and folders | App-wide | W6 |
| 3 | Import preview summary before merging | App-wide | W9 |
| 4 | Recovery notice after damaged saved data | app/app-core.js | W101 |
| 5 | Retry a failed save once before showing "Not saved" | app/app-core.js | W99 |
| 6 | Flush pending state when the window hides | app/app.js | W67 — Check first: app-core.js already debounces saves for 180 ms and flushes on pagehide, beforeunload and hidden visibility. |
| 7 | 30-day note trash with Restore and Delete forever | app/notes-core.js | **NEW P13** — Keeps note and media; cap 20; Undo delete still covers the first 8 seconds. |
| 8 | Enter continues a Markdown list item | app/notes-text.js | W79 |
| 9 | Find and replace inside the open note | app/notes-text.js | W81 |
| 10 | Tab indents a list line | app/notes-text.js | W80 |
| 11 | Windows reserved file names (CON, COM1) | app/notes-zip.js | W178 — Already fixed in v2.18.0 after the audit: safeSeg prefixes Windows reserved names. Keep as a regression check. |
| 12 | Clamp card size to the work area on small displays | electron/main.js | W192 |
| 13 | Clamp restored window bounds onto a visible display | electron/main.js | W189 |
| 14 | Flashcards [🃏] | Prototype module: Flashcards (flashcards) | W200 |

### Great addition — 61 queued

Strong improvements that deserve a planned release slot.

| Rank | Idea | Area | Source / note |
|-----:|------|------|---------------|
| 15 | Consistent focus-visible ring on every button | app shell (index.html + styles/notes.css) | W102 |
| 16 | "+1 min" button on a running timer | App-wide | W17 |
| 17 | Checklist progress bar in the Checklist tab | App-wide | W16 |
| 18 | Data health check (broken folders, empty ids) | App-wide | W8 |
| 19 | Follow OS reduced-motion setting automatically | App-wide | **NEW P5** — Manual Motion setting still overrides it. |
| 20 | Global error toast (in addition to error log) | App-wide | W23 |
| 21 | Manual note sort mode (pins stay first) | App-wide | **NEW P3** |
| 22 | Settings search box filters visible setting rows | App-wide | W18 |
| 23 | Titlebar Do-not-disturb button mutes sounds | App-wide | W11 |
| 24 | True high-contrast theme through CSS variables | App-wide | **NEW X1** — Replaces the rejected invert filter; core pairs >= 7:1; images untouched. |
| 25 | RED ALERT repeat (max 3) with visible Stop repeating | app/app-alerts.js | **NEW P9** — Only for RED ALERT; cancels on stop, dismiss or snooze. |
| 26 | Weekday-aware next alarm time | app/app-alerts.js | W42 |
| 27 | Restore preview shows time and note count | app/app-backups.js | W59 |
| 28 | Auto-hide bar modules that have nothing active | app/app-bar.js | W46 |
| 29 | Drag-reorder bar modules | app/app-bar.js | W49 |
| 30 | Show running timer mm:ss in the bar chip | app/app-bar.js | W47 |
| 31 | Theme contrast checker on applyTheme | app/app-core.js | W98 |
| 32 | Inline calculator in the palette ("2+2") | app/app-palette.js | W64 |
| 33 | Search note body text in the palette | app/app-palette.js | W66 |
| 34 | Duplicate last timer | app/app-tools.js | W38 |
| 35 | Busy state while restoring a backup | app/app.js | W70 |
| 36 | Search box inside Help filters rows live | app/help.js | W103 |
| 37 | "+5 min" button on a module timer row | app/module.js | W107 |
| 38 | Toggle a running timer from the module window | app/module.js | W106 |
| 39 | Callout block type | app/notes-blocks.js | W75 |
| 40 | Duplicate folder with all its notes | app/notes-core.js | W72 |
| 41 | Lock / Unlock all notes in the current folder | app/notes-core.js | **NEW P14** — Folder + subfolders only, confirm required, paired with Unlock all. |
| 42 | Note templates (Meeting / Study guide / Bug report) | app/notes-core.js | W71 |
| 43 | Callout blocks (> [!note] / [!warning]) | app/notes-md.js | W170 |
| 44 | Footnotes [^1] collected at the end | app/notes-md.js | W175 |
| 45 | Stable heading slugs and linked TOC | app/notes-md.js | W173 |
| 46 | Task list progress summary ("2/3 done") | app/notes-md.js | W171 |
| 47 | Wiki links with heading anchor ([[Note#Section]]) | app/notes-md.js | W174 |
| 48 | Reorder sibling folders (subtrees stay attached) | app/notes-ui.js | **NEW P19** — Per-parent order, edge stops; covers drag or Ctrl+↑/↓. |
| 49 | Colour-blind-safe cluster palette (Okabe-Ito) | app/notes-web.js | **NEW P22** — 8 fixed hues, visible labels, clean wrap. |
| 50 | Filter web view by top-level folder | app/notes-web.js | W92 |
| 51 | Deduplicate identical images by content hash | app/notes-zip.js | W177 |
| 52 | Deflate-raw ZIP compression with store fallback | app/notes-zip.js | **NEW P34** — 24-note sample 90% smaller; unzip -t clean. |
| 53 | Prototype-pollution-safe import merge for stats | app/shared.js | W117 |
| 54 | History tape keeps lines after Clear | app/tools-calc-ui.js | W28 |
| 55 | Filter checklist lists by name | app/tools-check-ui.js | W33 |
| 56 | Bulk add from pasted plain-text lines | app/tools-check.js | W168 |
| 57 | Checklist export as Markdown checkboxes | app/tools-check.js | W166 |
| 58 | Checklist item due dates with Overdue / Today badges | app/tools-check.js | **NEW P30** — Validated YYYY-MM-DD; done items hide the badge. |
| 59 | Reorder items up/down inside a list | app/tools-check.js | W163 |
| 60 | median(1,9,5,3) | app/tools.js — arithmetic | W126 |
| 61 | Natural language "15% of 200" | app/tools.js — arithmetic | W157 |
| 62 | Natural language "20% off 80" | app/tools.js — arithmetic | W158 |
| 63 | One-variable linear equation solver (2x+3=11 -> x=4) | app/tools.js — arithmetic | **NEW P28** — Rejects powers, identities and impossible equations with clear messages. |
| 64 | variance(2,4,4,4,5,5,7,9) | app/tools.js — arithmetic | W128 |
| 65 | Prune preview never removes the newest backup | electron/backups.js | W188 |
| 66 | Remember last export folder for the next save dialog | electron/main.js | W191 |
| 67 | Content-addressed image ids (dedupe on disk) | electron/media.js | W181 |
| 68 | Orphan media cleanup helper | electron/media.js | W182 |
| 69 | Backup doctor [🩺] | Prototype module: Backup doctor (backupdoctor) | W208 |
| 70 | Citation formatter [📚] | Prototype module: Citation formatter (citations) | W206 |
| 71 | Paste CSV / TSV into the Table dialog | Prototype module: Markdown table from CSV (markdowntable) | **NEW P38** — Handles quoted commas/quotes/newlines, TSV and ragged rows. |
| 72 | Pomodoro planner [🍅] | Prototype module: Pomodoro planner (pomodoro) | W201 |
| 73 | Study time log [⏱️] | Prototype module: Study time log (timetracker) | W205 |
| 74 | Unit converter [📐] | Prototype module: Unit converter (unitconvert) | W202 |
| 75 | Weighted grade calculator [📊] | Prototype module: Weighted grade calculator (grades) | W203 |

### Good addition — 85 queued

Solid improvements; build them when working in that area.

| Rank | Idea | Area | Source / note |
|-----:|------|------|---------------|
| 76 | Compact scrollable tab strip at narrow widths / high scale | app shell (index.html + styles/notes.css) | **NEW P23** — Scroll only when needed; keyboard-accessible controls. |
| 77 | 24-hour backup reminder | App-wide | W25 |
| 78 | Command palette includes folder pages | App-wide | W5 |
| 79 | Exact duplicate note check in Data health | App-wide | **NEW P4** — Only normalized exact matches; no fuzzy false positives. |
| 80 | Focus mode with a visible Exit focus (F9) chip | App-wide | **NEW P1** — Hides chrome, keeps a clear way back and remembers the exit hint. |
| 81 | Palette quick-capture: "note: buy milk" | App-wide | W14 |
| 82 | Relative day labels on note cards ("Today") | App-wide | W12 |
| 83 | Settings import rejects unknown / prototype keys | App-wide | W20 |
| 84 | Relative date tokens (@today, @tomorrow, @+7d) plus Insert date menu | App-wide · app/notes-text.js | **NEW P2** — Covers marginal #8 and #39; dates stay current when notes or lists are reused. |
| 85 | Countdown progress bar under the clock | app/alert.js + alert.html | W111 |
| 86 | Extra Snooze 5 m / 15 m chips on the alert card | app/alert.js + alert.html | W110 |
| 87 | Open app button on alerts with a validated open action | app/alert.js + alert.html | **NEW X2** — Preload allowlist + hide alert + focus main; unknown actions still dismiss. |
| 88 | Snooze button uses the payload interval (10 m) | app/alert.js + alert.html | W109 |
| 89 | Silence one alert kind for 1 hour | app/app-alerts.js | W44 |
| 90 | Copy error log button | app/app-backups.js | W58 |
| 91 | Due reminder count badge on the bar | app/app-bar.js | W48 |
| 92 | Filter text survives tab switches (session only) | app/app-notes.js | W54 |
| 93 | Recent commands at the top of the palette | app/app-palette.js | W65 |
| 94 | Tiered fuzzy (subsequence) palette matching | app/app-palette.js | **NEW P12** — Exact and prefix hits always come before fuzzy hits. |
| 95 | Inline conflict warning when a hotkey is rejected | app/app-settings.js | W52 |
| 96 | Alarm "next rings in" label | app/app-tools.js | W39 |
| 97 | Reminder text filter (shown at 6+ reminders) | app/app-tools.js | **NEW P8** |
| 98 | Stopwatch lap average and fastest/slowest split | app/app-tools.js | W40 |
| 99 | Drop-file overlay instead of silent block | app/app.js | W68 |
| 100 | Copy this help section button | app/help.js | W104 |
| 101 | Quick-start timer from the module window form | app/module.js | W105 |
| 102 | Collapse very long text blocks ("Show 7 more lines") | app/notes-blocks.js | W76 |
| 103 | Duplicate block button in the hover bar | app/notes-blocks.js | W77 |
| 104 | Auto-tag notes from #hashtags in the text | app/notes-core.js | W74 |
| 105 | DOI auto-link (doi:10.1000/xyz) | app/notes-md.js | W176 |
| 106 | Markdown definition lists (Term + “: definition”) | app/notes-md.js | **NEW P32** — Multiple definitions, HTML escaped. |
| 107 | Caption under an image | app/notes-media-ui.js | W91 |
| 108 | Crop aspect-ratio presets (1:1 / 16:9) | app/notes-media-ui.js | W89 |
| 109 | Drawing grid with optional 16 px snap | app/notes-media-ui.js | **NEW P20** — Snap is off by default. |
| 110 | Image alt-text prompt on insert | app/notes-media-ui.js | W88 |
| 111 | Rotate an image 90° clockwise | app/notes-media-ui.js | W90 |
| 112 | Export the open note as a standalone HTML page | app/notes-tools.js | W83 |
| 113 | Link preview shows the target note title while typing | app/notes-tools.js | W82 |
| 114 | Empty folder page shows a "New note here" call to action | app/notes-ui.js | W86 |
| 115 | Reopen the last note in Big view after reload | app/notes-ui.js | W87 |
| 116 | Small lazy cover thumbnail on note cards | app/notes-ui.js | **NEW P18** — 28 px corner thumb; hidden in compact density; skips missing media. |
| 117 | Click a cluster label to open its folder page | app/notes-web.js | W93 |
| 118 | Node size scales with backlink count | app/notes-web.js | W94 |
| 119 | Web graph SVG export with links, labels and legend | app/notes-web.js | **NEW P21** — Standalone vector file, XML-escaped labels. |
| 120 | All notes as one plain-text (.txt) export | app/notes-zip.js | **NEW X4** — Replaces the rejected per-note .txt duplicates inside ZIPs. |
| 121 | notes.csv index for spreadsheets | app/notes-zip.js | W180 |
| 122 | Root README.md landing page with TOC | app/notes-zip.js | W179 |
| 123 | Calc function autocomplete with signature hint | app/tools-calc-ui.js | **NEW P6** — Replaces example expressions that duplicated history. |
| 124 | Search saved calc sheets | app/tools-calc-ui.js | W30 |
| 125 | Confirm before deleting a list that has items | app/tools-check-ui.js | W35 |
| 126 | Move an item into a zone from the keyboard | app/tools-check-ui.js | W34 |
| 127 | Auto-clear ticks only when the whole list is done | app/tools-check.js | W167 |
| 128 | Duplicate one item with a new id | app/tools-check.js | W169 |
| 129 | New checklist from a saved copy (ticks cleared) | app/tools-check.js | **NEW P31** — Reuses saved copies as templates instead of adding a second store. |
| 130 | cosd(60) | app/tools.js — arithmetic | W145 |
| 131 | deg(pi) | app/tools.js — arithmetic | W132 |
| 132 | fib(10) | app/tools.js — arithmetic | W140 |
| 133 | gcd(48,18) | app/tools.js — arithmetic | W123 |
| 134 | isprime(97) | app/tools.js — arithmetic | W138 |
| 135 | lcm(4,6) | app/tools.js — arithmetic | W125 |
| 136 | mode(4,4,5,6,4) | app/tools.js — arithmetic | W127 |
| 137 | Natural language "half of 80" | app/tools.js — arithmetic | W160 |
| 138 | Number base converter (bin / oct / dec / hex) | app/tools.js — arithmetic | **NEW X3** — Separate from arithmetic; accepts 0x/0b/0o input. |
| 139 | percentile(50, 1..5) | app/tools.js — arithmetic | W155 |
| 140 | Prefix "sqrt 16" without brackets | app/tools.js — arithmetic | W161 |
| 141 | rad(180) | app/tools.js — arithmetic | W133 |
| 142 | root(27,3) | app/tools.js — arithmetic | W131 |
| 143 | roundsig(123456,3) significant figures | app/tools.js — arithmetic | W162 |
| 144 | sind(30) | app/tools.js — arithmetic | W144 |
| 145 | stddev(2,4,4,4,5,5,7,9) | app/tools.js — arithmetic | W129 |
| 146 | tand(45) | app/tools.js — arithmetic | W146 |
| 147 | Alert note cap and ellipsis helper | electron/alerts.js | W194 |
| 148 | Keyed alert dedupe (identical payloads only) | electron/alerts.js | **NEW P35** — Never hides a different alert. |
| 149 | Snooze buttons from the alert payload | electron/alerts.js | W193 |
| 150 | Checksum helper detects a changed backup file | electron/backups.js | W187 |
| 151 | Human-readable backup summary (size, reason, age) | electron/backups.js | W186 |
| 152 | Clamp ghost label inside the monitor work area | electron/ghost.js | **NEW P36** — Both edges, negative-coordinate monitors and over-wide labels. |
| 153 | Ghost label width formula with 92–220 px clamp | electron/ghost.js | W196 |
| 154 | ZIP magic and base64 validation before export (mirror) | electron/main.js | W190 |
| 155 | Magic-byte image sniffing for uploads | electron/media.js | W185 |
| 156 | Procedural focus noise (white / brown / rain, Web Audio) | Prototype module: Ambient sound mixer (ambient) | **NEW X5** — No audio files; logic tested with a mock graph, real sound not heard in this VM. |
| 157 | Days-until badges on upcoming reminders | Prototype module: Event countdown (countdown) | **NEW P37** — Replaces the separate countdown module; hides past and done. |
| 158 | Searchable formula reference with Insert to Calc | Prototype module: Formula sheet lookup (formulas) | **NEW P40** — Static reference plus insert; all 8 sample formulas evaluated. |
| 159 | Habit streak tracker [🔥] | Prototype module: Habit streak tracker (habits) | W204 |
| 160 | Monthly budget checker [💷] | Prototype module: Monthly budget checker (budget) | W207 |

### Neutral / QOL addition — 68 queued + 17 on hold

Small comfort, polish or safeguards. Batch them in a cleanup release.

| Rank | Idea | Area | Source / note |
|-----:|------|------|---------------|
| 161 | Contrast-safe text selection colours | app shell (index.html + styles/notes.css) | **NEW P24** — Chooses dark or light selected text from the accent. |
| 162 | Copy diagnostics button | App-wide | W24 |
| 163 | Export settings-only JSON | App-wide | W19 |
| 164 | Last backup age in the footer | App-wide | W10 |
| 165 | Live clock in the title bar | App-wide | W3 |
| 166 | Next-event countdown chip in the footer | App-wide | W4 |
| 167 | Running timer count badge on the Timer tab | App-wide | W1 |
| 168 | Shortcut keys listed in tab tooltips | App-wide | W21 |
| 169 | Storage usage meter (localStorage + state JSON) | App-wide | W7 |
| 170 | Total notes word count on the Stats tab | App-wide | W15 |
| 171 | Unbacked-up dot on the Backups hub card | App-wide | W22 |
| 172 | Window title shows running timer count | App-wide | W26 |
| 173 | Notification permission status in Sound settings | app/app-alerts.js | W45 |
| 174 | Filter backups by reason | app/app-backups.js | W56 |
| 175 | Human-readable backup size helper | app/app-backups.js | W57 |
| 176 | Undo history capped at 50 steps per note | app/app-core.js | W100 |
| 177 | “Unknown date” fallback on invalid note dates | app/app-notes.js | **NEW P11** |
| 178 | Open note resets web view and folder page | app/app-notes.js | W55 |
| 179 | Bar module Select all / None buttons | app/app-settings.js | W53 |
| 180 | Quiet-hours indicator in the title bar | app/app-settings.js | W51 |
| 181 | Reset only the UI section to defaults | app/app-settings.js | W50 |
| 182 | Scoped Undo chip for settings sliders | app/app-settings.js | **NEW P10** — No Ctrl+Z clash with note undo. |
| 183 | 7-day activity sparkline from saved stopwatch runs | app/app-stats.js | W60 |
| 184 | Notes per folder row in Library card | app/app-stats.js | W61 |
| 185 | Saved-run day streak helper | app/app-stats.js | W63 |
| 186 | Timer presets auto-save the last custom duration | app/app-tools.js | W41 |
| 187 | Timer repeat progress label ("Round 2 of 3") | app/app-tools.js | W37 |
| 188 | Auto kbd badges for key combos in Help | app/help.js | **NEW P25** — Wraps shortcuts in every Help row automatically. |
| 189 | Sort running timers before finished ones | app/module.js | W108 |
| 190 | Divider colour presets (5 theme tones) | app/notes-blocks.js | **NEW P16** — Stores safe tone names; thickness unchanged. |
| 191 | Shift+click block arrows to move to top / bottom | app/notes-blocks.js | **NEW P15** — No new buttons. |
| 192 | Word-count target progress per note | app/notes-core.js | W73 |
| 193 | Single-tilde strikethrough with strict boundaries | app/notes-md.js | **NEW P33** — Never touches code spans or existing ~~strike~~. |
| 194 | Table column alignment from :---: separators | app/notes-md.js | W172 — Check first: the prototype parsed alignment and table HTML already renders text-align. Confirm parser support before building. |
| 195 | Selection word count in the editor status bar | app/notes-text.js | **NEW P17** — Replaces the floating bubble. |
| 196 | Table generator header-row toggle | app/notes-tools.js | W84 |
| 197 | Folder chip title shows note count | app/notes-ui.js | W85 |
| 198 | Folder depth helper and five-level warning | app/shared.js | W118 |
| 199 | Oversized note text guard through normalizeNote | app/shared.js | W121 |
| 200 | Readable text colour helper for custom folder colours | app/shared.js | W115 |
| 201 | Safe folder id helper rejects prototype keys | app/shared.js | W122 |
| 202 | Copy variable table as CSV | app/tools-calc-ui.js | W29 |
| 203 | Mode toggle shortcut (Alt+M) between simple/depth | app/tools-calc-ui.js | W31 |
| 204 | Fold / Expand all checklist zones | app/tools-check-ui.js | **NEW P7** — One bulk control over the existing zone fold. |
| 205 | Item count badges in checklist tab/list menu | app/tools-check-ui.js | W32 |
| 206 | Show computed raw totals in the tree header | app/tools-check-ui.js | W36 |
| 207 | Checklist search filter helper | app/tools-check.js | W165 |
| 208 | Progress percentage helper (done/total) | app/tools-check.js | W164 |
| 209 | bitand(12,10) | app/tools.js — arithmetic | W150 |
| 210 | bitor(12,10) | app/tools.js — arithmetic | W151 |
| 211 | bitxor(12,10) | app/tools.js — arithmetic | W152 |
| 212 | clamp(15,0,10) | app/tools.js — arithmetic | W134 |
| 213 | cube(3) | app/tools.js — arithmetic | W143 |
| 214 | frac(3.75) | app/tools.js — arithmetic | W137 |
| 215 | hypot(3,4) | app/tools.js — arithmetic | W130 |
| 216 | Natural language "20% on 50" | app/tools.js — arithmetic | W159 |
| 217 | recip(4) | app/tools.js — arithmetic | W148 |
| 218 | rounddown(3.149,2) | app/tools.js — arithmetic | W136 |
| 219 | roundup(3.14159,2) | app/tools.js — arithmetic | W135 |
| 220 | shl(1,4) | app/tools.js — arithmetic | W153 |
| 221 | shr(16,2) | app/tools.js — arithmetic | W154 |
| 222 | sq(7) | app/tools.js — arithmetic | W142 |
| 223 | sumrange(1,5) Gaussian sum | app/tools.js — arithmetic | W156 |
| 224 | Total media storage size helper | electron/media.js | W183 |
| 225 | Channel audit: every invoked channel exists in preload files | electron/preload*.js | W197 |
| 226 | Clipboard copy guard accepts strings only | electron/preload*.js | W198 |
| 227 | Drag point validation rejects NaN coordinates | electron/preload*.js | W199 |
| 228 | Reading-time estimate beside the note word count | Prototype module: Text tools (texttools) | **NEW P39** — 200 words/min; surfaces only with the existing count. |

#### Marginal entries in “Neutral / QOL addition” — 17 on hold (not in the build queue)

| Hold | Idea | Area | Status / source |
|------|------|------|-----------------|
| — | Theme-matched thin scrollbars | app shell (index.html + styles/notes.css) | **MARGINAL — Little gain** · Marginal #56 |
| — | A− / A+ quick text-size buttons in the footer | App-wide | **MARGINAL — Overlaps slightly** · Marginal #12 |
| — | Brief "Saved" pulse after each autosave | App-wide | **MARGINAL — Overlaps slightly** · Marginal #4 |
| — | Emoji prefix in folder names | App-wide | **MARGINAL — Little gain** · Marginal #10 |
| — | Recently visited tabs strip (last 3) | App-wide | **MARGINAL — Overlaps slightly** · Marginal #3 |
| — | Preview custom melody when picked | app/app-alerts.js | **MARGINAL — Overlaps slightly** · Marginal #23 |
| — | Hide zero rows toggle | app/app-stats.js | **MARGINAL — Little gain** · Marginal #31 |
| — | Compact clock "1h 05m" for long timers | app/module.js | **MARGINAL — Little gain** · Marginal #59 |
| — | Abbreviation syntax (*[HTML]: Hyper Text Markup Language) | app/notes-md.js | **MARGINAL — Little gain** · Marginal #74 |
| — | Auto-compress images over 1 MB on insert | app/notes-media-ui.js | **MARGINAL — Overlaps slightly** · Marginal #47 |
| — | Numbered tree list option | app/notes-tools.js | **MARGINAL — Little gain** · Marginal #42 |
| — | Orphan-only cleanup filter | app/notes-web.js | **MARGINAL — Little gain** · Marginal #49 |
| — | assets/manifest.md listing image files | app/notes-zip.js | **MARGINAL — Overlaps slightly** · Marginal #79 |
| — | Quick percent keys (+10% / −10%) | app/tools-calc-ui.js | **MARGINAL — Overlaps slightly** · Marginal #19 |
| — | One-shot random roll (redesign of rand()) | app/tools.js — arithmetic | **MARGINAL — Little gain** · Worse #11 |
| — | Shorten long labels with an ellipsis | electron/ghost.js | **MARGINAL — Little gain** · Marginal #86 |
| — | Random topic picker [🎲] | Prototype module: Random topic picker (picker) | **MARGINAL — Little gain** · Marginal #91 |

### Meh — 25 queued + 34 on hold

Still good to add, but nobody would miss them if they never shipped.

| Rank | Idea | Area | Source / note |
|-----:|------|------|---------------|
| 229 | Export Stats as CSV | App-wide | W27 |
| 230 | Version label in the footer | App-wide | W2 |
| 231 | Fade lead time per alert kind | app/app-alerts.js | W43 |
| 232 | Copy stats summary as text | app/app-stats.js | W62 |
| 233 | Export file name includes version | app/app.js | W69 |
| 234 | Word count badge on a text block hover bar | app/notes-blocks.js | W78 |
| 235 | Copy rendered preview HTML | app/notes-lab.js | W97 |
| 236 | Insert the lab sample into a real note | app/notes-lab.js | W96 |
| 237 | Token coverage readout for the lab line | app/notes-lab.js | W95 |
| 238 | Backup keep clamp helper for a settings slider | app/shared.js | W120 |
| 239 | Clock label helper for normalized timer presets | app/shared.js | W119 |
| 240 | Plural helper for counts and status lines | app/shared.js | W113 |
| 241 | Relative day label helper for cards and backup lists | app/shared.js | W116 |
| 242 | Word count helper on a normalized note | app/shared.js | W114 |
| 243 | Progress bar reaches 100% and says Ready on finish | app/splash.js + splash.html | W112 |
| 244 | Calc aliases: mean, factorial, tofixed | app/tools.js — arithmetic | **NEW P26** — Merges marginal #62-#64; aliases rewrite to avg/fact/round. |
| 245 | fib(0) | app/tools.js — arithmetic | W141 |
| 246 | gcd(0,5) edge case | app/tools.js — arithmetic | W124 |
| 247 | isprime(1) | app/tools.js — arithmetic | W139 |
| 248 | log1p(0) | app/tools.js — arithmetic | W147 |
| 249 | Natural-language double / triple / twice phrases | app/tools.js — arithmetic | **NEW P29** — Merges marginal #67 and #68. |
| 250 | recip(0) guard | app/tools.js — arithmetic | W149 |
| 251 | Reciprocal trig trio: sec, csc, cot with guards | app/tools.js — arithmetic | **NEW P27** — Degree inputs; null at zero denominators. |
| 252 | Join alert tags from reminder, timer and alarm | electron/alerts.js | W195 |
| 253 | Export one media item as a data URL | electron/media.js | W184 |

#### Marginal entries in “Meh” — 34 on hold (not in the build queue)

| Hold | Idea | Area | Status / source |
|------|------|------|-----------------|
| — | Alt+1…9 switches tabs from anywhere | App-wide | **MARGINAL — Safe to skip** · Marginal #1 |
| — | Auto-dismiss informational toasts after 3.5 s | App-wide | **MARGINAL — Overlaps slightly** · Marginal #16 |
| — | Auto-lock notes after 10 idle minutes | App-wide | **MARGINAL — Non practical** · Marginal #7 |
| — | Download state.json from Settings (plain data export) | App-wide | **MARGINAL — Overlaps slightly** · Marginal #6 |
| — | Palette quick-capture with ">" prefix | App-wide | **MARGINAL — Overlaps slightly** · Marginal #17 |
| — | Quick theme reset chip when accent changes | App-wide | **MARGINAL — Overlaps slightly** · Marginal #5 |
| — | Reset colors shows a confirmation toast | App-wide | **MARGINAL — Safe to skip** · Marginal #14 |
| — | Stack up to 3 status messages instead of replacing | App-wide | **MARGINAL — Non practical** · Marginal #15 |
| — | Delete all old backups button | app/app-backups.js | **MARGINAL — Overlaps slightly** · Marginal #30 |
| — | Bar opacity quick slider | app/app-bar.js | **MARGINAL — Overlaps slightly** · Marginal #24 |
| — | Double-click empty bar area toggles collapse | app/app-bar.js | **MARGINAL — Non practical** · Marginal #25 |
| — | Storage quota meter warning at 80% | app/app-core.js | **MARGINAL — Non practical** · Marginal #54 |
| — | Deep link to a note by id (startup/route) | app/app-notes.js | **MARGINAL — Non practical** · Marginal #29 |
| — | Result count in the palette footer | app/app-palette.js | **MARGINAL — Little gain** · Marginal #33 |
| — | Notes button size preview swatch | app/app-settings.js | **MARGINAL — Overlaps slightly** · Marginal #27 |
| — | Debounce saves for rapid slider input | app/app.js | **MARGINAL — Overlaps slightly** · Marginal #34 |
| — | Save one lab line as a new note block | app/notes-lab.js | **MARGINAL — Overlaps slightly** · Marginal #52 |
| — | Word count in the lab status bar | app/notes-lab.js | **MARGINAL — Little gain** · Marginal #53 |
| — | Auto-close brackets and quotes while typing | app/notes-text.js | **MARGINAL — Non practical** · Marginal #41 |
| — | Search inside the Markdown cheat sheet | app/notes-tools.js | **MARGINAL — Overlaps slightly** · Marginal #43 |
| — | Card folder path split into clickable breadcrumb parts | app/notes-ui.js | **MARGINAL — Overlaps slightly** · Marginal #44 |
| — | Folder colour metadata (folder.json) | app/notes-zip.js | **MARGINAL — Little gain** · Marginal #77 |
| — | Optional overlay-data.json snapshot inside the bundle | app/notes-zip.js | **MARGINAL — Overlaps slightly** · Marginal #75 |
| — | Split very large exports by size cap | app/notes-zip.js | **MARGINAL — Non practical** · Marginal #76 |
| — | Startup tip line in the splash footer | app/splash.js + splash.html | **MARGINAL — Safe to skip** · Marginal #61 |
| — | Version label on the splash card | app/splash.js + splash.html | **MARGINAL — Overlaps slightly** · Marginal #60 |
| — | Collapse zone helper keeps items but hides children | app/tools-check.js | **MARGINAL — Overlaps slightly** · Marginal #69 |
| — | One-shot Roll range (redesign of randint) | app/tools.js — arithmetic | **MARGINAL — Little gain** · Worse #13 |
| — | Filter backups by reason (auto / manual / before-import) | electron/backups.js | **MARGINAL — Overlaps slightly** · Marginal #81 |
| — | Portable base64 backup export (single text string) | electron/backups.js | **MARGINAL — Overlaps slightly** · Marginal #82 |
| — | Single-instance lock reminder message | electron/main.js | **MARGINAL — Overlaps slightly** · Marginal #83 |
| — | Sidecar manifest.json for fast gallery listing | electron/media.js | **MARGINAL — Non practical** · Marginal #80 |
| — | Expose a read-only app version to the window | electron/preload*.js | **MARGINAL — Safe to skip** · Marginal #87 |
| — | Checklist board view reusing checklist data (redesign of Mini task board) | Prototype module: Mini task board (kanban) | **MARGINAL — Overlaps slightly** · Worse #19 |

## Marginal ideas after three passes (full pass detail)

Each idea below is still Marginal after three real attempts. The category says why it should stay out of the build queue for now. All of them also appear on hold in the master list above.

### Little gain — 14

Works, but the benefit is too small to earn UI space.

| Idea | Area | Pass 1 | Pass 2 | Pass 3 (outcome) |
|------|------|--------|--------|------------------|
| **#56** — Theme-matched thin scrollbars | app shell (index.html + styles/notes.css) | Use only standard scrollbar-color and scrollbar-width with fallback. | Check thumb contrast on every theme. | Default scrollbars remain usable; WebKit needs extra rules for small polish. |
| **#10** — Emoji prefix in folder names | App-wide | Offer an emoji picker instead of typing prefixes. | Show emoji only in wide tree rows and chips. | Colour dots already solve scanning; emoji crowd narrow rows. |
| **#33** — Result count in the palette footer | app/app-palette.js | Show a count only for zero results or more than 30. | Announce the count to screen readers instead of visible footer text. | A result count does not help pick a command. |
| **#31** — Hide zero rows toggle | app/app-stats.js | Hide only decorative zero rows, never tracked counters. | Replace hidden rows with a “Show zeros (n)” link. | Tables are short; the toggle adds state for little scanning gain. |
| **#59** — Compact clock "1h 05m" for long timers | app/module.js | Use 1h 05m only when paused or over one hour. | Keep seconds on running timers in the bar. | Saves two characters but hides live seconds; rows have space. |
| **#53** — Word count in the lab status bar | app/notes-lab.js | Show the lab word count only when its text changes. | Reuse the main word-count helper. | A word count in a preview test tool is rarely needed. |
| **#74** — Abbreviation syntax (*[HTML]: Hyper Text Markup Language) | app/notes-md.js | Parse simple *[HTML]: ... definitions at the bottom. | Replace whole words only, case-sensitive, outside code. | Rare syntax and hidden definitions outweigh glossary value over bold terms. |
| **#42** — Numbered tree list option | app/notes-tools.js | Support standard 1. lists only, not mixed schemes. | Restart each indent with a. / i. sublevels. | Bullets already cover trees; mixed numbering adds parser rules for little use. |
| **#49** — Orphan-only cleanup filter | app/notes-web.js | Show the toggle only when orphans exist. | List orphan notes in Data health instead of adding a graph mode. | Orphan cleanup is rare and the graph already carries several controls. |
| **#77** — Folder colour metadata (folder.json) | app/notes-zip.js | Put folder metadata in one root overlay.json. | Use it only when re-importing into Overlay. | Outside readers ignore it and app import is not planned. |
| **Worse #11 → Marginal** — rand() zero-argument random (redesigned as one-shot random roll) | app/tools.js — arithmetic | Remove rand() from expressions; a one-shot Roll button inserts a literal. | Store the literal in history so redraw never changes it; optional seeded replay. | Injected RNG rolls stay fixed in history; random use in Calc remains niche. |
| **Worse #13 → Marginal** — randint(1,6) unseeded dice (redesigned as one-shot Roll range) | app/tools.js — arithmetic | Merge dice into the one-shot Roll range action. | Insert the rolled literal in history; use crypto randomness at click time. | Range bounds and stable history pass; random rolls remain niche. |
| **#86** — Shorten long labels with an ellipsis | electron/ghost.js | Use middle ellipsis to keep the end of long labels. | Only shorten labels wider than the 220 px clamp. | The width clamp and short ghost labels handle this; truncation hides meaning. |
| **#91** — Random topic picker [🎲] | Prototype module: Random topic picker (picker) | Drop seeded repeatability; pick one topic at random. | Exclude the last pick and use crypto randomness. | A fun extra outside the study workflow; no lasting loss if omitted. |

### Overlaps slightly — 25

Already mostly covered by another feature, so a second control adds little or duplicates a source of truth.

| Idea | Area | Pass 1 | Pass 2 | Pass 3 (outcome) |
|------|------|--------|--------|------------------|
| **#12** — A− / A+ quick text-size buttons in the footer | App-wide | Add text size commands to the palette instead of footer buttons. | Show them only inside Big view where reading length is highest. | Settings has the scale slider and Reset; two more footer buttons crowd it. |
| **#16** — Auto-dismiss informational toasts after 3.5 s | App-wide | Whitelist hint-only toasts; keep filenames and errors persistent. | Pause the timer on hover or focus, then resume. | v2.18 already clears transient status after 6 seconds; another timer duplicates it. |
| **#4** — Brief "Saved" pulse after each autosave | App-wide | Show only after recovering from a failed save, not after every save. | Reuse the existing “Autosaved” footer mark. | Successful saves already show a mark; a second pulse adds noise. |
| **#6** — Download state.json from Settings (plain data export) | App-wide | Add JSON as one format inside the existing export dialog. | State clearly whether images/media are included. | Backup export and settings-only JSON already cover both jobs. |
| **#17** — Palette quick-capture with ">" prefix | App-wide | Keep only the “note:” prefix that already works. | Allow “>” only as a hidden alias in an empty palette. | Two syntaxes for one action make Help and docs harder. |
| **#5** — Quick theme reset chip when accent changes | App-wide | Show only while a custom accent differs from the default. | Put an Undo reset inside the colour controls, not in a chip. | Settings Reset colors already does it and the colour change is visible. |
| **#3** — Recently visited tabs strip (last 3) | App-wide | Move the last 3 tabs into the palette recent list, not a new strip. | Cap it at 5 entries and hide it until 3 exist. | Palette recent commands and the fixed tab row already cover jumping back. |
| **#23** — Preview custom melody when picked | app/app-alerts.js | Preview only after a 300 ms pause in picking. | Use one low-volume Preview button and stop the previous tone first. | Tones settings already has Preview that plays without saving. |
| **#30** — Delete all old backups button | app/app-backups.js | Offer Delete older than 30 days with a preview count. | Always keep the newest backup and write a safety backup first. | The backup keep limit already prunes old copies; this duplicates it. |
| **#24** — Bar opacity quick slider | app/app-bar.js | Expose bar opacity in a right-click popover on the bar. | Or add palette steps of ±10% instead of a slider. | Settings and bar presets own opacity; a third control adds noise. |
| **#27** — Notes button size preview swatch | app/app-settings.js | Show a small px label next to the option. | Preview only inside the settings dialog. | The Notes view updates live as the select changes. |
| **#34** — Debounce saves for rapid slider input | app/app.js | Debounce only sliders and drag/resize calls. | Flush on pagehide, beforeunload and hidden visibility. | Already built in app-core.js: 180 ms batching and all three flush handlers exist. |
| **#52** — Save one lab line as a new note block | app/notes-lab.js | Enable the save-line action only for multi-line selections. | Copy through the existing clipboard path. | Copy/paste already does the same in two clicks. |
| **#47** — Auto-compress images over 1 MB on insert | app/notes-media-ui.js | Never compress silently; ask with Keep original as default. | Offer WebP only for photos, never text screenshots. | Notes settings already has opt-in format conversion and a 10 MB warning. |
| **#43** — Search inside the Markdown cheat sheet | app/notes-tools.js | Add section filter chips instead of a search field. | Reuse Help search and open the cheat sheet from its results. | The sheet has only a few rows; scanning is faster than searching. |
| **#44** — Card folder path split into clickable breadcrumb parts | app/notes-ui.js | Make the leaf folder name open that folder. | Keep the full path in a tooltip and as the click target. | v2.18 already ships leaf path click and the full-path tooltip. |
| **#79** — assets/manifest.md listing image files | app/notes-zip.js | Fold the image list into README.md when 5+ images exist. | Include alt text, size and owning note. | README already covers navigation; a separate manifest duplicates it. |
| **#75** — Optional overlay-data.json snapshot inside the bundle | app/notes-zip.js | Ship it opt-in and unchecked with a privacy warning. | Strip media and private settings, leaving a partial snapshot. | Backup export holds full data; shared ZIPs should stay shareable. |
| **#60** — Version label on the splash card | app/splash.js + splash.html | Move the version to the Settings footer where users look. | Keep it on splash only for slow starts over 2 seconds. | The footer version prototype covers this globally. |
| **#19** — Quick percent keys (+10% / −10%) | app/tools-calc-ui.js | Show +10% / −10% only while a number is selected. | Bind them to a shortcut instead of permanent keys. | The % operator already handles it and extra keys crowd the pad. |
| **#69** — Collapse zone helper keeps items but hides children | app/tools-check.js | Use the existing zone.fold field and Fold button. | Add fold-all only as the single bulk control. | Zone folding already exists and persists; fold-all covers the rest. |
| **#81** — Filter backups by reason (auto / manual / before-import) | electron/backups.js | Reuse the same filter helper as the renderer. | Apply it before sending the list over IPC. | The app-side filter already covers users; an Electron-side copy shows nothing new. |
| **#82** — Portable base64 backup export (single text string) | electron/backups.js | Offer Copy backup for small files instead of a new format. | Compress before encoding to keep it clipboard-friendly. | JSON export/import covers transfer and base64 adds no recovery power. |
| **#83** — Single-instance lock reminder message | electron/main.js | Raise the existing window on second launch. | Add a short reminder message or notification. | main.js already restores, shows and focuses the existing window on second-instance. |
| **Worse #19 → Marginal** — Mini task board [🗂️] (redesigned as checklist board view) | Prototype module: Mini task board (kanban) | Reuse checklist items and zones; no second storage. | Map zones to columns and tick state to Done; no new status field. | checkAction reuse passes; checklist zones, drag and ticks already give the workflow. |

### Non practical — 8

Needs fragile input handling, OS/native plumbing, a new engine or a big schema change for the gain.

| Idea | Area | Pass 1 | Pass 2 | Pass 3 (outcome) |
|------|------|--------|--------|------------------|
| **#7** — Auto-lock notes after 10 idle minutes | App-wide | Opt in per note with a countdown and an Extend button. | Lock only on screen lock or explicit Away mode. | False lockouts mid-study and draft-loss risk are not worth manual Lock. |
| **#15** — Stack up to 3 status messages instead of replacing | App-wide | Stack only errors plus the latest success message. | Add a hover log for older messages. | A second status area and a log cost more than the context they save. |
| **#25** — Double-click empty bar area toggles collapse | app/app-bar.js | Move collapse to a small chevron at the bar edge. | Or require a long press on empty bar space. | Drag owns the empty bar area; a chevron adds clutter for a mode Settings already has. |
| **#54** — Storage quota meter warning at 80% | app/app-core.js | Warn only after an actual QuotaExceededError. | Offer a cleanup link to old backups/media instead of a meter. | State is about 0.1% of quota; media lives on disk, so the meter stays near zero. |
| **#29** — Deep link to a note by id (startup/route) | app/app-notes.js | Support overlay://note/<id> URLs. | Handle the same id as a second-instance command-line argument. | Needs OS protocol registration, id validation and focus rules for a rare action. |
| **#41** — Auto-close brackets and quotes while typing | app/notes-text.js | Disable pairing during IME composition, paste and quotes. | Make bracket pairing an opt-in typing setting. | IME and Markdown edge cases need constant upkeep for a small typing gain. |
| **#76** — Split very large exports by size cap | app/notes-zip.js | Split only above 200 MB, by folder. | Rewrite cross-part links and add part index files. | Current cap is 300 MB and cross-part relative links break easily. |
| **#80** — Sidecar manifest.json for fast gallery listing | electron/media.js | Build the sidecar only above 200 media files. | Validate it on read and rebuild on mismatch. | The folder lists quickly today; a cache that can go stale adds risk. |

### Safe to skip — 4

No real loss if it never ships; the existing workflow already handles it.

| Idea | Area | Pass 1 | Pass 2 | Pass 3 (outcome) |
|------|------|--------|--------|------------------|
| **#1** — Alt+1…9 switches tabs from anywhere | App-wide | Only when the overlay has focus and no field is active. | Make the shortcuts opt-in and off by default. | Still clashes with OS menu keys; fixed tabs and Ctrl+K are enough. |
| **#14** — Reset colors shows a confirmation toast | App-wide | Show an inline “Reset done” tick on the button for 2 seconds. | Skip the message when the colours were already default. | The colour change and Settings state already confirm it. |
| **#61** — Startup tip line in the splash footer | app/splash.js + splash.html | Show a rotating tip only once per install. | Only show when startup takes over 1 second. | A 1.3 s splash gives no reading time, and storing a flag is not worth it. |
| **#87** — Expose a read-only app version to the window | electron/preload*.js | Expose a frozen overlayVersion from preload. | Use it for Help and footer version labels. | Only the footer version needs it; no external consumer needs a window global. |

## Worse ideas after three passes (still Worse)

11 ideas stayed Worse after Pass 3. They are rejected and are not in the 5-level list. “Revisit only if…” says what must change before anyone should look again; “No” means do not bring it back.

| Idea | Area | Pass 1 | Pass 2 | Pass 3 (why rejected) | Revisit only if… |
|------|------|--------|--------|------------------------|------------------|
| **Worse #1** — Let users reorder main tabs | App-wide | Allow moving only the pinned tab to front. | Decouple hotkeys and presets from DOM order with stable tab ids. | Needs route, preset and hotkey remapping for little gain over the palette and bar layouts. | Only if main tabs get stable ids and order-independent hotkeys. |
| **Worse #2** — Timer-finished confetti overlay | App-wide | Replace the animation with a brief static badge. | Make it opt-in and respect reduced motion. | The alert card already announces finish; any decoration distracts during study. | No. Fully rejected. |
| **Worse #4** — Offline banner for lost network | App-wide | Show only when a network request fails. | Use a one-time status line, not a banner. | The app is local-first and has no network requests to fail. | Only if sync or other network features arrive. |
| **Worse #5** — Update-available banner | App-wide | Add a manual Check for updates item in Settings. | Compare against a signed release feed and offer a download. | There is no update feed, release URL or signing channel in the app. | Only if an update feed or release channel is added. |
| **Worse #6** — Print the current note | App-wide | Replace window.print with Electron printToPDF and a native save dialog. | Add print CSS and a PDF format to the export dialog. | Needs real Electron checks for page breaks, fonts and links; not testable in this VM. | Only if a PDF export pipeline is built and tested in Electron. |
| **Worse #7** — Print stylesheet for notes and help | app shell (index.html + styles/notes.css) | Pair a print stylesheet with PDF export, not window.print. | Hide app chrome and expand text for paper. | Useful only when PDF export exists; standalone it has no trigger. | With PDF export only. |
| **Worse #8** — Print this help section | app/help.js | Route Help through printToPDF. | Keep Copy section as the no-Electron fallback. | Copy Help section already covers sharing; print needs Electron. | Only if Help gets a PDF/print export. |
| **Worse #10** — Skip button for the splash | app/splash.js + splash.html | Show Skip only if the splash exceeds 2 seconds. | Bind Esc/Space during startup. | Splash ends at 1.3 s or ready; a button adds clutter for no time saved. | Only if startup often exceeds 3 seconds or can hang. |
| **Worse #14** — Extra highlight colour ==red\|alert== | app/notes-md.js | Add red as a sixth highlight preset. | Or allow a custom highlight hex through theme variables. | Five colours cover marking; extra CSS/export/contrast work for little gain. | Only if user-defined highlight palettes are requested. |
| **Worse #15** — Emoji shortcode :smile: | app/notes-md.js | Support a small 20-emoji shortcode table. | Or use the OS emoji picker shortcut instead of Markdown shortcodes. | A shortcode table grows forever and the system picker already works. | No. Fully rejected. |
| **Worse #17** — Ghost cursor vertical offset with DPI scale | electron/ghost.js | Apply DPI scale only on high-DPI monitors. | Or use one 10 px constant. | No real DPI bug evidence; the current clamp works and extra branches add risk. | Only with real high-DPI bug reports. |

Worse ideas that did **not** stay rejected: 5 promoted to Worked (Worse #3, #9, #12, #16, #18) and 3 moved to Marginal (Worse #11, #13, #19, shown in the tables above and on hold in the master list).

## Files and rerun commands

- Triage rules, three-pass notes and marginal levels: `prototypes/triage-data.js`
- Run the upgrade tests: `node prototypes/run-upgrade-prototypes.js` (writes `prototypes/results-upgrades.json`)
- Rebuild this report: `node prototypes/build-triage-report.js`
- Original round report (unchanged): `PROTOTYPES-2.18.md`

Evidence limits: 40 of 46 tests are standalone logic prototypes written in the test file, not app code. 6 call an existing app module (P26, P29, P34, P40, X6, X7). No real Electron window, OS dialog, audio output or browser layout was exercised. P1 focus mode (UI-only), P18 lazy thumbnails, P23 tab scrolling and P36 ghost placement need a browser or Electron check when built. X5 focus noise was checked with a mock Web Audio graph; no sound was heard in this VM.
