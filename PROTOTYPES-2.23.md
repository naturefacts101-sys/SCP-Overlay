# Overlay 2.23 prototype round — 50 ideas per module, 50 app-wide, 10 new modules

Date: 2026-12-21. Base: Overlay 2.22.0. This is an idea prototype round like `PROTOTYPES-2.18.md`. No app source file changed. These are new ideas for the app after 2.22.0; some extend a feature that 2.22.0 already has, and the test result says when they do.

## How the tests ran

- **App-wide (50):** whole-app ideas (shell, navigation, shortcuts, cross-module links, data safety, updates, onboarding, notifications, security, performance, look and feel). Tested in Node.
- **Per module (18 areas × 50 = 900):** the 7 bar modules (Timer, Alarm, Stopwatch, Reminders, Calc, Checklist, Saved lists), the 3 main tabs (Notes, Study, Stats) and the 8 Settings sections (Sound, Tones, Alerts, UI, Update, Focus, Bar, Backups). Each module has 50 ideas in 10 batches of 5.
- **Prototype modules (26 in the lab):** 10 new stand-alone module ideas added to `prototypes/modules/`, plus the 16 existing lab modules re-graded to the new 5-level scale and given suffixes. Tested by `prototypes/run-module-prototypes.js`. Browser check of `prototypes/index.html`: all 26 modules opened and ran, every module showed its tag chips under the five verdict groups, editing an input and pressing Run gave a new result (typing test, bionic reading), zero page errors, and 360 px width had no horizontal scroll.
- **Test basis:** `helper` rows call at least one real 2.22.0 helper (`OverlayShared`, `Tools`, `ToolsCheck`, `OverlayOverhaul`, `notes-md`, `notes-zip`, `electron/updater.js`, `electron/backups.js`, and helpers copied verbatim from app files). The new part of the idea is often a small local model next to that helper call, and the test result says what ran and what the app does not do yet. `standalone` rows call no app helper and run a small logic model of the idea. All tests are Node logic-level checks. No real Electron window, audio output, network feed or Windows install was run.
- **Commands:** `node prototypes/round-2.23/run-*.js` (7 idea runners), `node prototypes/run-module-prototypes.js` (26 lab modules), `node prototypes/round-2.23/validate.js`, `node prototypes/build-report-2.23.js`.
- **Not checked:** live UI look on every idea, real audio, real updater download/install, and the real Electron window. Ideas that overlap or extend a 2.22.0 feature say so in the test result. Some ideas touch two areas and are filed under the area they fit best.

## Verdicts (5 levels)

| Verdict | Meaning |
|---|---|
| **Brilliant** | Standout idea. High value, clear fit, worth building early. |
| **Great** | Strong idea with clear value. |
| **Good** | Useful; worth adding when convenient. |
| **Meh/Ok** | Works, but small value, overlaps an existing feature, or is uncertain. |
| **Worse** | Bad trade-off (clutter, risk, distraction) or needs a missing engine/feature. |

## Suffixes (tags)

A prototype can have as many suffixes as fit. Suffixes used: `QOL` 451, `Performance` 44, `Look/Feel` 177, `Accessibility/Ease of use` 200, `Customization` 186, `Integration` 117, `Onboarding` 74, `Notifications` 141, `Security` 63, `Data` 219 (out of 950 idea prototypes).

| Suffix | Meaning |
|---|---|
| `QOL` | Small daily-use improvement |
| `Performance` | Speed, memory, size, responsiveness |
| `Look/Feel` | Visual style, layout, motion |
| `Accessibility/Ease of use` | Easier to use or easier to reach |
| `Customization` | User-choice settings |
| `Integration` | Links between modules or with outside tools |
| `Onboarding` | Helps a new user learn or start |
| `Notifications` | Alerts, reminders, badges, sounds |
| `Security` | Safety, permissions, validation |
| `Data` | Exports, backups, storage, sync, import |

## Totals

| Area | Prototypes | Brilliant | Great | Good | Meh/Ok | Worse | helper | standalone |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| App-wide | 50 | 2 | 11 | 32 | 3 | 2 | 29 | 21 |
| Per-module (18 areas) | 900 | 35 | 150 | 543 | 127 | 45 | 305 | 595 |
| Prototype modules (10 new + 16 regraded) | 26 | 1 | 11 | 8 | 4 | 2 | — | — |
| **Total** | **976** | **38** | **172** | **583** | **134** | **49** | **334** | **616** |

Per-area breakdown:

| Module | Prototypes | Brilliant | Great | Good | Meh/Ok | Worse | helper | standalone |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Timer | 50 | 5 | 6 | 28 | 9 | 2 | 18 | 32 |
| Alarm | 50 | 2 | 9 | 31 | 6 | 2 | 26 | 24 |
| Stopwatch | 50 | 2 | 6 | 31 | 9 | 2 | 6 | 44 |
| Reminders | 50 | 2 | 8 | 34 | 4 | 2 | 5 | 45 |
| Calc | 50 | 1 | 5 | 38 | 3 | 3 | 22 | 28 |
| Checklist | 50 | 1 | 4 | 39 | 3 | 3 | 41 | 9 |
| Saved lists | 50 | 2 | 9 | 27 | 10 | 2 | 15 | 35 |
| Notes | 50 | 6 | 13 | 21 | 7 | 3 | 23 | 27 |
| Study | 50 | 2 | 14 | 31 | 1 | 2 | 37 | 13 |
| Sound | 50 | 1 | 2 | 36 | 8 | 3 | 0 | 50 |
| Tones | 50 | 1 | 6 | 33 | 5 | 5 | 6 | 44 |
| Alerts | 50 | 0 | 10 | 26 | 12 | 2 | 6 | 44 |
| UI | 50 | 1 | 8 | 26 | 11 | 4 | 14 | 36 |
| Update | 50 | 1 | 3 | 37 | 4 | 5 | 19 | 31 |
| Focus | 50 | 1 | 8 | 29 | 11 | 1 | 14 | 36 |
| Bar | 50 | 2 | 9 | 30 | 8 | 1 | 9 | 41 |
| Backups | 50 | 2 | 15 | 26 | 6 | 1 | 16 | 34 |
| Stats | 50 | 3 | 15 | 20 | 10 | 2 | 28 | 22 |

## 1. App-wide prototypes (50)

Rows are sorted best first. Each row shows its suffixes, what the prototype did, and the verdict.

| # | Prototype | Suffixes | Test result | Verdict |
|---|---|---|---|---|
| 1 | Corrupt state recovery keeps a copy and starts fresh | `Data`, `Security` | unreadable JSON -> copied to overlay-state-v3-corrupt-2026-12-21.json, app starts blank with a warning; valid JSON loads normally; "[]" rejected as not a state object | **Brilliant** |
| 2 | First-run 3-step quick start card | `Onboarding`, `QOL` | 3 steps: Start a timer / Make a note / Press Ctrl+K; 0 -> 1/3 -> 3/3 hides the card; Skip hides it for good; 3 action buttons + 1 Skip; each button opens the tab it names | **Brilliant** |
| 3 | Live tab tooltips: running timers, due reminders, next alarm | `Notifications`, `QOL` | Reminders (Alt+4) · 1 due today; Alarm (Alt+2) · Tue 07:30 · in 17h 20m; Timer keeps its running count badge; 0 due -> plain tooltip | **Great** |
| 4 | Typing "?" in the palette shows a shortcut cheatsheet | `Onboarding`, `Accessibility/Ease of use` | "?" -> 17 rows: 10 tabs (ALT+1…ALT+0) + CTRL+K, CTRL+SHIFT+F, CTRL+F, F9, F11, CTRL+ALT+M, ESC; keys get kbd badges; normal queries still search commands | **Great** |
| 5 | Backup checksum stamp verified on restore | `Data`, `Security` | envelope stores sha256 971153e8…; restore verifies stamp (OK); 1 changed letter -> f7989632… differs, restore blocked | **Great** |
| 6 | Import a settings-only file without touching notes or timers | `Data`, `Customization` | settings-only file (theme, ui, bar) -> scale 1 -> 1.2, accent -> #ffb347; notes stay 2, timers stay 1; app.js currently rejects format "overlay-settings", so it needs its own branch | **Great** |
| 7 | One-time "What's new" card after a version change | `Onboarding`, `Look/Feel` | stored 2.21.1 vs current 2.22.0 -> show "What's new in 2.22.0" once; next launch stored 2.22.0 -> hidden; first install (no stored version) -> hidden; 4 bullets max | **Great** |
| 8 | Help search box across all cards | `Onboarding`, `Accessibility/Ease of use` | indexed 409 rows from 27 Help cards; "backup" -> 12 rows, "snooze" -> 1 row, "zzz" -> 0 ("No match"); clicking a row opens that card | **Great** |
| 9 | Pause all alerts for 15 minutes from the title bar | `Notifications`, `QOL` | Pause 15 min at 14:10: muted at 14:10 and 14:20, alerts return at 14:26; at 23:20 quiet hours (22:00-07:00) still apply (true); button shows "Paused until 14:25" | **Great** |
| 10 | Global search also lists settings pages and commands | `Accessibility/Ease of use`, `Integration` | "color" -> 1 note + "Settings: UI — colors, theme, accent" (2 results); "quick" -> 0 notes + "Start quick timer" (1); one Ctrl+Shift+F list instead of two searches | **Great** |
| 11 | Start a timer from any checklist item | `Integration`, `QOL` | item "Read chapter 3 on cellular…" (84 chars) -> 25:00 timer, note capped at 80 chars; urgency and sound stay blank | **Great** |
| 12 | Unified quick-add: "t ", "r ", "l ", "n " prefixes in one box | `Integration`, `QOL` | "t 10 pasta" -> 10:00 timer; "r Call Sam @tomorrow" -> reminder due 2026-12-22; "l milk" -> list item; "n buy milk" -> note; "12*3" -> calc 36; plain words -> no match | **Great** |
| 13 | Reject unsafe backup file names before restore or delete | `Security`, `Data` | accepted: manual-1.json, auto-2026-12-21.json; rejected: ../evil.json, ..\evil.json, C:/temp/x.json, a/b.json, .json; 7 cases, guard runs before restore/delete | **Great** |
| 14 | Pin favourite commands to the top of Ctrl+K | `QOL`, `Accessibility/Ease of use` | empty box: recent Notes first [tab:notes, tab:timer]; prepend 1 pinned (Stats) -> [tab:stats, tab:notes]; pinned ids stay in a short list (max 3) and paletteSearch still ranks the rest | **Good** |
| 15 | Back / forward tab history (Alt+Left / Alt+Right) | `QOL`, `Accessibility/Ease of use` | hub > timer > notes > stats: Alt+Left -> notes, Alt+Left -> timer, Alt+Right -> notes; visiting Calc clears forward (Alt+Right stays calc); stack capped at 20 | **Good** |
| 16 | Palette "Did you mean" hint when nothing matches | `Onboarding`, `Accessibility/Ease of use` | "remidners": paletteSearch -> 0 results; nearest title "Reminders" (edit distance 2) -> hint "Did you mean Reminders?"; "zzz" -> no hint | **Good** |
| 17 | Palette commands to open the backups or data folder | `Data`, `QOL` | "backup" -> 1 command (Open backups folder); "folder" -> 2 commands; "zzz" -> 0; Enter returns "backupOpen" to the preload bridge | **Good** |
| 18 | Hold Alt to show quick-key badges on the tabs | `Accessibility/Ease of use`, `Onboarding` | Alt held -> 10 tab badges (ALT+1…ALT+0); while typing in a field -> 0; released -> 0; "?" in the palette lists the same keys today | **Good** |
| 19 | Shortcut conflict summary across every saved hotkey | `QOL`, `Accessibility/Ease of use` | 6 saved keybinds: 1 conflict (Focus mode + Auto show both Control+Alt+O), 1 rejected ("Control+Alt+ M"), 3 unique; default quick timer is Control+Alt+T | **Good** |
| 20 | F1 opens the Help card for the current tab | `Onboarding`, `Accessibility/Ease of use` | F1 maps 19 tabs: 18 open their own card (calc -> Calc, hub -> Settings); Study has no card so it falls back to Window buttons; 27 cards exist in Help | **Good** |
| 21 | Data health: one click moves extra duplicate notes to Trash | `Data`, `QOL` | 1 duplicate group (Boss + " boss ") -> kept Boss, moved 1 copy to Trash; notes 3 -> 2, Trash +1; duplicate groups 1 -> 0; current dialog only offers Open 1 / Open 2 | **Good** |
| 22 | Preview which backups are removed when lowering "Backups to keep" | `Data` | 5 backups, keep 3 -> removes 2 oldest (auto-2 1.4 MB + auto-1 1.2 MB = 2.6 MB freed); keep 0 clamps to 1, keep 99 clamps to 20; preview fits the keep-count hint | **Good** |
| 23 | Backup verify scan: OK / Check / Broken badge per file | `Data`, `Security` | 3 files scanned: manual-1 OK (overlay-backup v1 · 1 notes, 0 timers); auto-2 Broken ("Not valid JSON"); auto-3 Check (warning: format "other"); runs inspectBackup on read | **Good** |
| 24 | Automatic backup once after a version change | `Data`, `Security` | stored 2.21.1 -> current 2.22.0: 1 backup reason "before update" (keep 5); next start stored 2.22.0 -> none; first install (no stored version) -> none | **Good** |
| 25 | Import guard: reject JSON deeper than 32 levels or larger than 5 MB | `Security`, `Performance` | 41-level nested JSON -> rejected (too deep (41)); 5.0 MB text -> rejected (too large (5.0 MB)); normal backup -> accepted (depth 4, 59 B) | **Good** |
| 26 | Small "text only" backup option (no images) | `Data`, `Performance` | note with 4 blocks (2 text, 1 image, 1 drawing): text-only backup keeps 2 blocks, drops 2 media blocks (ids m1, m2); est. 2.4 MB -> 4.1 KB | **Good** |
| 27 | Reset all settings (keep data) from Settings with confirm | `Customization`, `Data` | reset covers 13 setting groups; model keys: scale 1.3 -> 1, accent #ffb347 -> #e8ecf1, bar off, quiet off; notes 2, timers 1, lists 1 untouched; unknown and __proto__ keys dropped | **Good** |
| 28 | Copy a help card as Markdown | `Onboarding`, `Data` | "Command palette" -> Markdown 266 chars (7 lines) vs 247 plain: "# Command palette", "## What each part does", "- **term** — text"; uses live rows Ctrl+K + note: words | **Good** |
| 29 | Help card "Open tab" button | `Onboarding`, `Integration` | "Open" target: bar card -> Bar, mod-calc card -> Calc, palette card -> none; 18 of 19 tabs reachable from a Help card; only Study has no card yet | **Good** |
| 30 | Click the footer next-event chip to open that module | `Notifications`, `Accessibility/Ease of use` | timer 1:30 + reminder 10:00 -> chip "Next: 1:30", click opens Timer; reminder only -> "Next: 10:00", click opens Reminders; nothing -> no chip | **Good** |
| 31 | Tray tooltip shows a live summary | `Notifications`, `Integration` | "Overlay — 2 timers running · next 1:30 · 2 reminders today" (58 chars); idle -> "Overlay"; uses nextEventLabel + dueReminderCount; Electron side is 1 tray.setToolTip call | **Good** |
| 32 | Timer tab badge tooltip lists running timers | `Notifications`, `Accessibility/Ease of use` | 2 timers -> "2 running: Eggs 05:00 · Pasta 25:00"; 4 timers -> "4 running: A 01:00 · B 02:00 · C 03:00 · +1 more"; 0 -> "Timer (Alt+1)"; times use endsAt - now via Shared.clockLabel | **Good** |
| 33 | Typo-tolerant fuzzy search in the global search modal | `Accessibility/Ease of use` | "bos gide" -> fuzzy hit "Boss Guide" (7 letters matched); "wav12" -> "Wave 12 plan"; "zzz" -> 0; substring hits stay ahead of fuzzy hits | **Good** |
| 34 | Scope chips (Notes / Checklists / Folders / Settings) in global search | `Accessibility/Ease of use`, `Look/Feel` | "plan" -> All 3 · Notes 1 · Checklists 1 · Folders 1 · Settings 0; Notes chip -> 1 row; keyword suggestions "Settings" shown with 0; chips carry counts | **Good** |
| 35 | Palette keyword jump to a settings row | `Onboarding`, `Accessibility/Ease of use` | "quiet" -> Settings: Alerts > Quiet hours (quiet on at 23:00: true); "transparency" -> UI > Background opacity; "zzz" -> no jump; 4 keywords mapped in the model | **Good** |
| 36 | Send a finished timer's note to Notes as a new note | `Integration`, `QOL` | timer note "Revise chapter 3: cells" -> new note "Revise chapter 3: cells" with 1 block ("Timer ran for 25:00."); empty timer note -> button hidden; a finished timer note is not saved to Notes today | **Good** |
| 37 | Send a calc result into a note | `Integration`, `QOL` | "(12+8)*3" -> 60; line "(12+8)*3 = 60" appended to the open "Budget" note: 3 -> 6 words; fmtNum keeps whole numbers clean; no clipboard use | **Good** |
| 38 | Global undo stack for the last 10 actions | `QOL`, `Data` | actions: timer start, note edit, list tick -> Ctrl+Z undoes "list tick", then "note edit"; 12 more actions cap the stack at 10 (oldest kept: "change 3"); a new action clears redo | **Good** |
| 39 | Error-toast dedupe (same message once per 5 s) | `QOL`, `Performance` | same error at 1.0 s -> show, 2.0 s -> dropped, 6.5 s -> show again; different error at 2.1 s -> show; reuses createAlertDedupe(5000) from alerts | **Good** |
| 40 | Deferred tab rendering (paint a tab on first open) | `Performance` | init calls 16 render/draw functions + 6 init functions at startup; lazy tabs paint only Timer's 2 and defer 14 views (Notes, Stats, Calc, Checklist…) to first open | **Good** |
| 41 | Compact density mode toggle | `Look/Feel`, `Customization` | timer row 111 px at 1.0 -> 100 px at 0.9 -> 89 px at 0.8; about 1 extra row on a 700 px list; 2 padding/gap vars, no layout logic; 10 tabs keep their structure | **Good** |
| 42 | "Terminal" monospace font option for the whole shell | `Look/Feel`, `Customization` | html.ov-mono switches the body stack to Cascadia Mono/Consolas; "Fullscreen" label ~76 -> 84 px; notes and inputs already use the mono var, so the change is 1 CSS rule + 1 setting | **Good** |
| 43 | Icons on the 10 tool tabs | `Look/Feel`, `Accessibility/Ease of use` | 10 tab icons mapped; 2 already drawn (checklist, tree via iconHtml -> SVG), 8 new line icons needed; drawn off -> emoji (☑); adds ~18 px per tab, so 10 tabs risk a second row at 660 px | **Good** |
| 44 | Larger focus ring option (2 px -> 3 px) with contrast check | `Accessibility/Ease of use`, `Customization` | ring 2 -> 3 px + 1 px offset; contrast on #0b0c0e: accent 12.2:1 and #e8ecf1 16.5:1 pass 3:1; weak #5c5c5c 2.9:1 is bumped to #e8ecf1 | **Good** |
| 45 | "Skip to panel" link and a polite live-region tab announcement | `Accessibility/Ease of use`, `Onboarding` | first Tab -> "Skip to panel" link, Enter jumps to #panel-timer; polite live region says "Timer tab, 2 timers running" and "Stats tab"; 1 hidden link + 1 aria-live node, no visual change | **Good** |
| 46 | Tab-switch HUD flash after Alt+1…Alt+0 | `Look/Feel`, `Accessibility/Ease of use` | Alt+6 -> HUD "Checklist" at 400 ms, gone at 900 ms; Alt+7 -> Saved lists; 10 tabs mapped; flashes over content, so Meh/Ok | **Meh/Ok** |
| 47 | "While you were away" summary after the overlay was hidden | `Notifications`, `QOL` | 2 finished + 1 due -> "While you were away: 2 timers finished, 1 reminder was due."; nothing new -> no toast; counts track while hidden; can get noisy with auto-hide on a short delay -> Meh/Ok | **Meh/Ok** |
| 48 | Palette query history (last 5 searches) | `QOL`, `Accessibility/Ease of use` | "cal","calc","tim","cal" -> [cal, tim, calc] (deduped, newest first); 6+ searches -> 5 kept; shows under recent commands when the box is empty; overlaps existing recents | **Meh/Ok** |
| 49 | PIN lock after 10 idle minutes | `Security`, `Accessibility/Ease of use` | 3 wrong tries -> 60 s lockout, then the correct PIN opens; no recovery path (state stays readable on disk), so a forgotten PIN locks the user out -> OS lock is safer; reject | **Worse** |
| 50 | Anonymous usage telemetry with an opt-out | `Data`, `Security`, `Performance` | 12 event types -> 12 events queued (400 bytes); sending needs an endpoint, privacy text and an opt-out, adds offline failure paths, and breaks README "no telemetry" -> reject | **Worse** |

## 2. Per-module prototypes (18 areas × 50 = 900)

Every area has 50 tested ideas: the 7 bar modules, 3 main tabs and 8 Settings sections. Rows are sorted best first.

### 1. Timer — 50 prototypes (5 Brilliant, 6 Great, 28 Good, 9 Meh/Ok, 2 Worse)

| # | Prototype | Suffixes | Test result | Verdict |
|---|---|---|---|---|
| 1 | Chain a follow-up timer when one ends | `QOL`, `Integration` | Study 25:00 ends 14:35 -> auto-starts Break 05:00, ends 14:40; saved as a running timer | **Brilliant** |
| 2 | Repeat rounds with a break between them | `QOL`, `Customization`, `Notifications` | 3 rounds of 25:00 with 05:00 breaks -> 5 blocks, 85 min, ends 15:35; current repeat runs rounds back to back | **Brilliant** |
| 3 | Undo a deleted timer | `Data`, `QOL` | delete middle timer [A,B,C] -> [A,C]; Undo -> [A,B,C], B keeps 10:00 remaining and its options | **Brilliant** |
| 4 | Show finish clock time on running timers ("ends 14:35") | `QOL`, `Look/Feel` | 25:00 started 14:10 -> "ends 14:35"; paused timer has no endsAt -> shows no finish time | **Brilliant** |
| 5 | Natural-language timer capture ("timer 10 min for tea") | `Integration`, `Accessibility/Ease of use`, `Onboarding` | "timer 10 min for tea" -> 10 min, note "tea"; "25m study" -> 25 min "study"; "1h 30m write report" -> 90 min; "hello" -> null | **Brilliant** |
| 6 | Again button on a finished timer | `QOL` | DONE "Study" 25:00 -> Again starts 25:00 running, ends 14:35, same note and options | **Great** |
| 7 | Pause all / Resume all timers | `QOL`, `Accessibility/Ease of use` | 2 running + 1 paused -> Pause all: 3 paused (Study 12:00, Tea 0:45 kept); Resume all: 3 running again | **Great** |
| 8 | Snooze 5 min from a finished timer row | `Notifications`, `QOL` | DONE "Study" -> Snooze 5: starts 05:00 running, keeps note, ends 14:15; no need to retype it | **Great** |
| 9 | Start a timer from a note line ("25m: revise chapter 3") | `Integration`, `QOL` | "25m: revise chapter 3" -> timer 25:00 with note "revise chapter 3"; plain note line -> null | **Great** |
| 10 | Flexible duration typing ("1h 30m", "90s", "1:30") | `Accessibility/Ease of use`, `QOL` | "1h 30m" -> 1:30:00; "90s" -> 0:01:30; "1:30" -> 0:01:30; "1:30:00" -> 1:30:00; "abc" -> null | **Great** |
| 11 | One-tap start from a preset (double-click) | `QOL`, `Accessibility/Ease of use` | single click fills 25 min (started=false); double-click -> starts 25:00 running, ends 14:35 | **Great** |
| 12 | Repeat until stopped (endless rounds) | `Notifications`, `Customization` | repeats 0 -> 1 (stops after round 1); 999 -> 20; an endless mode needs its own flag | **Good** |
| 13 | Overrun time on a missed timer ("+2:15 late") | `Notifications`, `QOL` | finished 14:07:45, now 14:10:00 -> "+02:15 late"; a fresh DONE row shows no overrun | **Good** |
| 14 | Relative "ended 12 min ago" label on old finished timers | `Notifications`, `QOL` | 12 min -> "ended 12 min ago"; 2 h -> "ended 2 h ago"; 20 s -> "just now" | **Good** |
| 15 | Human duration preview under the H / M / S fields | `Onboarding`, `Accessibility/Ease of use` | H/M/S 1/30/0 -> "1 h 30 min"; 0/0/45 -> "45 s"; 0/0/0 -> "Set a duration"; mirrors the 24 h cap | **Good** |
| 16 | Custom "+N min" popover for a timer row | `Customization`, `QOL` | +12 -> endsAt +12 min; 0 clamped to +1 min; 500 clamped to +180 min; total duration stays under the 24 h cap | **Good** |
| 17 | Press-and-hold +5 to keep adding minutes | `Accessibility/Ease of use` | tap 300 ms -> +5 once; hold 1.25 s -> +5 once + 3 repeats = +20 min; button shows "+5 (hold)" hint | **Good** |
| 18 | Timer limit feedback ("12 / 12 timers", Start disabled) | `Accessibility/Ease of use`, `Look/Feel` | full list -> "12 / 12 timers", Start disabled; remove one -> "11 / 12 timers", Start enabled | **Good** |
| 19 | Remember the last used note, urgency, sound and repeat | `QOL`, `Customization` | started "Study / alert / chime / 3×" -> next form reuses them; Reset button -> note "", urgency "", sound "", 1× | **Good** |
| 20 | Clear finished count ("Clear finished (2)") | `QOL`, `Look/Feel` | 2 running, 2 done -> "Clear finished (2)"; after clearing -> label "Clear finished" and button disabled (not "No finished timers") | **Good** |
| 21 | Auto-remove finished timers after 30 minutes | `Customization`, `QOL` | done 40 min ago removed; done 10 min ago kept; running kept -> [new, run]; timer rows need a finishedAt stamp | **Good** |
| 22 | Timer history log (last 10 finished, "Start again") | `Data`, `QOL` | 12 finishes -> last 10 kept, newest first ("Run 12"); Again -> 15:00 running "Run 12"; stored in state, not just a list | **Good** |
| 23 | "Copy summary" text for a timer | `Data`, `Integration` | "Study · 25:00 · Alert · chime · Round 1 of 2 · ends 14:35"; pastes cleanly into Notes or a message | **Good** |
| 24 | Export / import timer presets as a share code | `Data`, `Integration` | presets -> code "25 Focus;5 Break"; decode -> [25 Focus, 5 Break]; ";0 Bad" dropped; max 8 kept | **Good** |
| 25 | Drag to reorder timer presets | `Customization`, `Look/Feel` | [5, 25, 45, 60] move 45 to front -> [45, 5, 25, 60]; saved order drives the preset bar | **Good** |
| 26 | Preset profiles (Study / Cooking / Work) | `Customization`, `Onboarding` | 2 extra profiles stored; switch Cooking -> [3, 10, 45] in the bar; unknown name falls back to Study [25, 5, 15] | **Good** |
| 27 | Manual drag order for pinned timers | `Customization`, `Look/Feel` | pinned [Study, Tea] drag Tea first -> [Tea, Study]; unpinned stays by time left -> [Rest, Quiz] | **Good** |
| 28 | Keep ringing until dismissed (per timer) | `Notifications`, `Customization` | default -> 1 alert; "keep ringing" -> rings at 0, 10, 20 s = 3 alerts, dismiss at 25 s stops it (max 6) | **Good** |
| 29 | Sound preview button in the Options fold | `Onboarding`, `Notifications` | Chime -> preview call {sound: "chime"}, row not re-rendered; unknown id ignored; needs one preview call to the alert window | **Good** |
| 30 | Tab badge shows the next timer time ("1 · 12:30") | `Notifications`, `Look/Feel` | 2 running, soonest 12:30 -> badge "2 · 12:30"; 1 running -> "1 · 4:00"; no running timers -> badge hidden | **Good** |
| 31 | Tray tooltip shows the next timer | `Notifications`, `Integration` | Study 12:30 left -> "Overlay — Study 12:30"; no timers -> "Overlay" | **Good** |
| 32 | Ending-soon highlight under one minute | `Look/Feel`, `Notifications` | 45 s left running -> class "ending-soon"; 90 s left -> no class; 0 s DONE -> no pulse; uses the existing 250 ms tick | **Good** |
| 33 | Bar chip shows the timer note ("Study · 12:30") | `Look/Feel`, `QOL` | note "Study" 12:30 left -> "Study · 12:30"; no note -> "Timer · 4:00"; 2 running -> "2 · Study · 12:30" | **Good** |
| 34 | Timer tab keyboard shortcuts (Enter starts, Esc clears) | `Accessibility/Ease of use` | Enter in note -> startTimer (1); Enter in search box -> ignored; Esc in note -> cleared | **Good** |
| 35 | Auto-pause running timers when you are away | `Integration`, `Data` | idle 4.2 h with away=4 h -> paused, remaining kept 12:30; idle 0.5 h -> still running; uses the idle timer from Away mode | **Good** |
| 36 | Daily scheduled timer ("weekdays at 09:00 start 25 min") | `Integration`, `Notifications` | Mon 08:00 -> Mon, Dec 21, 09:00; Mon 10:00 -> Tue, Dec 22, 09:00; Fri 10:00 -> Mon, Dec 21, 09:00; starts a 25:00 timer | **Good** |
| 37 | Undo a timer reset | `Data`, `QOL` | running 12:30 of 25:00 -> Reset 25:00 stopped -> Undo restores running 12:30 with the same endsAt | **Good** |
| 38 | Progress percent label ("62% left") beside the bar | `Look/Feel`, `Accessibility/Ease of use` | 31 of 50 min left -> "62% left"; DONE -> "0% left"; paused timer keeps its percent; width fits the timer line | **Good** |
| 39 | Hold-to-confirm delete on timer rows | `Accessibility/Ease of use`, `Security` | hold 650 ms -> delete armed and fires; release at 400 ms -> cancelled, timer stays; adds one 600 ms guard against a mis-click | **Good** |
| 40 | Esc clears the alert note field | `Accessibility/Ease of use` | Esc in note field -> note cleared, Enter not fired (started=0); field stays focused for a new note | **Meh/Ok** |
| 41 | Timer row shows the original duration ("of 25:00") | `Look/Feel` | left 12:30 shows "of 25:00"; done 0:00 shows "of 25:00"; adds 9 characters to every row for small value | **Meh/Ok** |
| 42 | Timer category colour dots | `Look/Feel`, `Customization` | "Study" and "Study plan" -> amber; "Tea" -> green; only 4 fixed colours and rows already carry urgency tags and a progress bar | **Meh/Ok** |
| 43 | Start button preview ("Start 25:00 · Study") | `Look/Feel` | 25 min + "Study" -> "Start 25:00 · Study"; empty duration -> "Start timer"; longer label changes width on each key press | **Meh/Ok** |
| 44 | Stack identical running timers ("Study ×2") | `Look/Feel` | 3 running timers -> 2 rows: Study ×2, Tea ×1; pausing the group pauses 2 timers, and notes must match exactly | **Meh/Ok** |
| 45 | Copy only the remaining time | `QOL` | 25:00 timer with 12:30 left -> copy is 12:30 paused (current Copy gives 25:00); note and options are kept | **Meh/Ok** |
| 46 | Timer note suggestions from recent notes | `Onboarding`, `QOL` | typing "stu" -> [Study, Study plan] ("st" also matched Pasta); empty field -> recent [Study, Study plan, Tea]; needs a saved-recents store | **Meh/Ok** |
| 47 | Pinned group header ("Pinned (2)") | `Look/Feel` | 2 pinned + 1 normal -> header "Pinned (2)", pinned rows first; no pinned -> header "Timers"; mostly repeats the pin state already on each row | **Meh/Ok** |
| 48 | Compact long-duration label ("~2 h") | `Look/Feel` | 2h 05m -> "~2 h"; 1h 50m -> "~2 h"; 5h -> "5 h"; 25m stays "25:00"; hides the seconds and exact minutes | **Meh/Ok** |
| 49 | Spoken timer name at finish (text-to-speech) | `Notifications` | no speech engine in app/ or electron/ (0 matches); speaking "Study timer done" needs a new native dependency or cloud call | **Worse** |
| 50 | Confetti burst when a timer ends | `Look/Feel` | 24 pieces for 2.5 s over the alert card; reduced motion -> 0 pieces; distracts during study and the alert card already carries the finish message | **Worse** |

### 2. Alarm — 50 prototypes (2 Brilliant, 9 Great, 31 Good, 6 Meh/Ok, 2 Worse)

| # | Prototype | Suffixes | Test result | Verdict |
|---|---|---|---|---|
| 1 | Catch-up window: ring up to 3 minutes late | `Notifications`, `Performance` | 08:00 alarm checked 08:01:30 -> 90 s late, rings (window 3 min); checked 08:05 -> 300 s, skipped; today's exact-minute check misses the 08:01:30 case | **Brilliant** |
| 2 | Edit an alarm time inline | `QOL`, `Accessibility/Ease of use` | 08:00 -> 07:30 accepted, next ring "Tue 07:30 · in 17h 20m"; "25:00" and "7:30" rejected, alarm keeps 08:00; saves without re-adding it | **Brilliant** |
| 3 | One-time alarm ("Once") | `QOL`, `Notifications` | Once Tue 08:00 -> next ring Tue, Dec 22 08:00; then enabled=false; normalizeAlarm drops "date", so the alarm schema needs the once/date fields | **Great** |
| 4 | Missed-alarm notice after sleep or shutdown | `Notifications`, `Data` | last seen 07:30, back 09:00 -> missed [08:00 Wake]; 09:30 Later not missed yet; notice "1 alarm was missed while you were away" with a Ring now button | **Great** |
| 5 | Interval alarm ("every 2 h between 09:00 and 21:00") | `QOL`, `Notifications` | every 2 h from 09:00 to 21:00 -> 7 rings (09:00, 11:00 … 21:00, end included); from 14:10 next is 15:00; needs start, end and gap fields | **Great** |
| 6 | Skip next ring | `QOL`, `Notifications` | next ring "Tue 08:00 · in 17h 50m"; Skip next -> "Wed 08:00 · in 23h 59m"; the skip key is the next ring timestamp and clears after that ring | **Great** |
| 7 | Edit an alarm name and note inline | `QOL`, `Accessibility/Ease of use` | 60-char label -> 40; 120-char note -> 80; blank label -> fallback "Alarm"; blur saves, next ring label updates at once | **Great** |
| 8 | Duplicate an alarm | `QOL` | copy 08:00 Wake (Mon, Wed; paused) -> new id a2, same time/days/options, switched on; original stays paused | **Great** |
| 9 | Undo a deleted alarm | `Data`, `QOL` | delete 08:00 -> [07:00, 09:00]; Undo -> [07:00, 08:00, 09:00] back in time order with the same id and options | **Great** |
| 10 | Pause all alarms until tomorrow | `QOL`, `Notifications` | Pause until tomorrow -> resumeAt Tue 00:00; a Mon 23:00 ring is skipped, Tue 08:00 rings; one button sets pausedUntil on every alarm | **Great** |
| 11 | Test button on each alarm row | `Onboarding`, `Notifications` | row "Test" -> alert card preview {message: "Time to get up", urgency: "alert"}; no lastFired or stat changed; uses the alarm's own urgency and sound | **Great** |
| 12 | Hold-to-confirm delete on alarm rows | `Accessibility/Ease of use`, `Security` | hold 650 ms -> delete armed and fires; release at 400 ms -> cancelled, alarm stays; the switch sits next to Delete on a slim row | **Good** |
| 13 | Vacation pause: pause all alarms until a date | `Customization`, `Notifications` | until 28 Dec 00:00 (7 days) -> 3 alarms paused; 25 Dec ring skipped, 28 Dec 08:00 rings; list header shows "Paused until 28 Dec" | **Good** |
| 14 | Day-off exceptions for an alarm | `Customization`, `Integration` | weekday 08:00 alarm with 25 Dec off: from Thu 24 Dec 09:00 next ring is Mon, Dec 28 08:00 (the helper would give Fri 25); needs a date list | **Good** |
| 15 | Fold paused alarms into a "Paused (3)" section | `Look/Feel`, `Accessibility/Ease of use` | 5 alarms, 2 on + 3 off -> 2 active rows and a fold "Paused (3)"; opening it shows the 3 paused alarms; all on -> fold hidden | **Good** |
| 16 | Sort alarms by next ring instead of time of day | `QOL`, `Look/Feel` | helpers: Sat 08:00 "Sat 08:00 · in 113h 50m" vs Mon 20:00 "Mon 20:00 · in 5h 50m" -> next-ring order [b, a]; the time-of-day sort kept [a, b] | **Good** |
| 17 | Weekday shortcut buttons in the alarm form | `QOL`, `Accessibility/Ease of use` | "Mon–Fri" -> days [1,2,3,4,5]; "Weekend" -> normalizeAlarm sorts to [0,6]; tapping the active preset again clears to every day | **Good** |
| 18 | Every-other-week alarm repeat | `Customization` | anchor Mon 21 Dec 08:00, every 2 weeks -> from Mon 21 09:00 next is Mon, Jan 4; from off-week Mon 28 09:00 also Mon, Jan 4; needs an anchor date | **Good** |
| 19 | End date: stop an alarm after a date | `Customization`, `QOL` | weekday 08:00 alarm ending 31 Dec: from Wed 30 09:00 next ring Thu 31 08:00; from Thu 31 09:00 no more rings; auto-pauses after the end date | **Good** |
| 20 | Batch add several times at once | `QOL`, `Accessibility/Ease of use` | "07:00, 07:30, 08:00, 25:99" -> 3 alarms added (07:00, 07:30, 08:00) with label "Batch"; 25:99 skipped and counted | **Good** |
| 21 | Alarm quick-start presets | `Onboarding`, `QOL` | 3 presets -> "Wake up" 07:00 Mon–Fri (5 days), "Lunch" 12:00 daily, "Wind down" 22:30 daily; one tap fills time, name and days | **Good** |
| 22 | Human weekday summary ("Weekdays", "Mon, Wed, Fri") | `Look/Feel`, `Accessibility/Ease of use` | [] -> "Every day"; Mon–Fri -> "Weekdays"; Sat+Sun -> "Weekends"; [1,3,5] -> "Mon, Wed, Fri" (helper WEEKDAYS); shorter row meta | **Good** |
| 23 | Weekday letter badges on each alarm row | `Look/Feel`, `Accessibility/Ease of use` | days [] -> M T W T F S S all on (every day); days [1,3] -> only M and W on; 7 small letters replace the text day list | **Good** |
| 24 | Alarm list summary header ("2 active · next Mon 20:00") | `Look/Feel`, `Notifications` | 3 alarms (2 on) -> header "2 active · next Mon 20:00"; paused 06:00 is not counted; updates when a switch changes | **Good** |
| 25 | Alarm count badge on the Alarm tab | `Notifications`, `Look/Feel` | 3 alarms, 2 on -> badge "2"; all paused -> hidden; sits next to the Timer badge and says how many alarms will ring | **Good** |
| 26 | Next alarm chip in the footer | `Notifications`, `Look/Feel` | helper labels: Mon 20:00 "in 5h 50m" beats Tue 08:00 "in 17h 50m" -> footer "Next alarm: Mon 20:00 (in 5h 50m)"; paused 06:00 ignored | **Good** |
| 27 | Last rang time in the alarm row | `Data`, `Look/Feel` | lastFired null -> "Not rung yet"; 2 h ago -> "Rang 2 h ago"; 30 s ago -> "Rang just now"; reuses the existing lastFired stamp | **Good** |
| 28 | Ring history log (last 10 rings) | `Data`, `Notifications` | 12 rings -> last 10 kept, newest first; 5 dismissed / 5 snoozed; needs one new state array (lastFired keeps only the latest slot) | **Good** |
| 29 | Dismiss streak per alarm ("kept 5 days") | `Data`, `Onboarding` | ring dates 17–21 Dec -> "kept 5 days" on 21 Dec and 22 Dec; on 24 Dec -> 0; needs a per-alarm done-date list | **Good** |
| 30 | Duplicate alarm warning with "Add anyway" | `QOL`, `Security` | adding 08:00 Mon–Fri again -> warning "An alarm already rings at 08:00 on these days"; "Add anyway" still saves; days compared after sorting | **Good** |
| 31 | Alarm limit feedback ("50 / 50 alarms", Add disabled) | `Accessibility/Ease of use`, `Look/Feel` | full list -> "50 / 50 alarms", Add disabled; one less -> "49 / 50 alarms", Add enabled; field count stays visible above the form | **Good** |
| 32 | Export alarms as JSON | `Data` | 2 alarms -> 336 chars JSON; import -> 2 alarms with days [1,3,5], urgency alert and the paused state kept | **Good** |
| 33 | Import alarms from CSV lines | `Data`, `Integration` | 3 CSV lines -> 2 alarms: 08:00 "Wake up" Mon–Fri, 20:00 "Wind down" every day; "bad line" skipped | **Good** |
| 34 | Share alarm schedule as plain text | `Data`, `Integration` | 2 alarms -> "08:00 Mon Tue Wed Thu Fri Wake \| 20:00 every day Wind"; pastes into a message or a note | **Good** |
| 35 | Per-alarm fade-in lead override | `Customization`, `Notifications` | fadeLeadMs 15000 -> lead 15 s instead of the kind default 0 s; 90000 clamped to 60 s; normalizeAlarm drops the field until it is added | **Good** |
| 36 | Per-alarm volume override | `Customization`, `Notifications` | volume 50 with alert gain 0.17 -> 0.085 (−6 dB); no override -> 0.17; 500 clamped to 100% -> 0.17; one more slider in Options | **Good** |
| 37 | Per-alarm ring length ("ring for 60 s") | `Customization`, `Notifications` | ringSeconds 60 -> stops after 60 s; default -> 30 s; 1 clamped to 5 s; dismiss or snooze still ends it earlier | **Good** |
| 38 | Per-alarm default snooze length | `Customization`, `Notifications` | per-alarm snooze 15 -> alert card preselects 15 min; unset -> 10 min; 99 falls back to 10; the alert payload already carries snoozeMinutes | **Good** |
| 39 | Override quiet hours for this alarm | `Notifications`, `Customization`, `Security` | 23:30 in quiet hours (helper true): alarm with "Ring in quiet hours" -> allowed; normal alarm -> muted; at 12:00 helper false -> both allowed | **Good** |
| 40 | Volume ramp: start soft and get louder | `Notifications`, `Look/Feel` | 15 s ramp from 10% -> gain 0.017 at 0 s, 0.085 at 7.5 s, 0.17 at 15 s; softer start, same peak; needs stepped gain in the audio engine | **Good** |
| 41 | 12 h / 24 h display toggle for alarm times | `Customization`, `Accessibility/Ease of use` | 24 h "08:00", "20:30", "00:05" -> 12 h "8:00 AM", "8:30 PM", "12:05 AM"; stored time stays "HH:MM"; rows get 3 characters wider | **Good** |
| 42 | Convert an alarm into a reminder | `Integration`, `Data` | alarm 08:00 "Wake" Mon–Fri -> reminder text "Wake", due Tue, Dec 22 08:00, custom days [1–5], alert/chime kept; reminder adds note and delivery | **Good** |
| 43 | Group alarms by Morning / Afternoon / Evening | `Look/Feel` | 4 alarms -> Morning [07:00, 08:15], Afternoon [12:30], Evening [20:00]; adds 3 headings and can split a 2-alarm list | **Meh/Ok** |
| 44 | Alarm colour tags (Work / Health / Home) | `Look/Feel`, `Customization` | 3 tags Work/Health/Home -> colours #6ea8fe, #7fdfae, #f0b24a; readableTextColor picks #070809 on Work; rows already show name and day badges | **Meh/Ok** |
| 45 | Snooze 5 on the row for 10 min after it rings | `QOL`, `Notifications` | row shows "Snooze 5" for 10 min after ringing -> rings again at 14:15; the alert card already has Snooze chips, so this is a second place for the same action | **Meh/Ok** |
| 46 | Manual drag order for alarms | `Customization` | drag 20:00 to top -> [c, a, b]; the current time sort gives [a, b, c], so manual order needs a stored index per alarm | **Meh/Ok** |
| 47 | Sort enabled alarms before paused ones | `Look/Feel` | 2 on + 2 paused -> 12:00, 20:00, 06:00 (paused), 08:00 (paused); time order breaks when paused alarms are mixed in | **Meh/Ok** |
| 48 | Random alarm tone from a chosen set | `Customization`, `Notifications` | tones [chime, pulse, default] with seeds 3..6 -> chime → pulse → default → chime; repeatable only in the test; real rings need Math.random and lose the "same sound every day" cue | **Meh/Ok** |
| 49 | Spoken alarm name with text-to-speech | `Notifications` | no speech engine in app/ or electron/ (0 matches); speaking "Wake, time to get up" needs a new native dependency or cloud call | **Worse** |
| 50 | Adaptive wake-up alarm (ring in light sleep) | `Notifications` | needs sleep-stage or motion sensors (accelerometer, heart-rate, sleep-stage): 0 available in the desktop shell; a clock alarm cannot detect light sleep | **Worse** |

### 3. Stopwatch — 50 prototypes (2 Brilliant, 6 Great, 31 Good, 9 Meh/Ok, 2 Worse)

| # | Prototype | Suffixes | Test result | Verdict |
|---|---|---|---|---|
| 1 | Undo a stopwatch reset | `Data`, `QOL` | run 12:30 with 2 laps -> Reset saves s1 and clears; Undo -> 12:30 + 2 laps restored and s1 removed; avoids a second run in history | **Brilliant** |
| 2 | Target time with countdown ("2:15 left") | `QOL`, `Notifications`, `Customization` | target 10:00, elapsed 7:45 -> "02:15 left"; 11:00 -> "+01:00 over"; 10:00 -> "00:00 left"; no target -> the readout stays plain | **Brilliant** |
| 3 | Show the lap split time in each lap row | `Look/Feel`, `QOL` | totals 1:00.00, 2:20.00, 3:50.00 -> splits 1:00.00, 1:20.00, 1:30.00; the list shows only totals today (Copy already has splits) | **Great** |
| 4 | Name a history run with a subject | `Data`, `Integration` | s1 15:00 -> named "Math practice"; 2 named runs -> group "Math practice ×2, 30:00"; note capped at 40 chars; feeds Study time log | **Great** |
| 5 | Keyboard shortcuts on the Stopwatch tab | `Accessibility/Ease of use` | Space -> running; L -> lap 1; Space -> paused; R -> reset saves 1 run; Space while typing in another field -> ignored | **Great** |
| 6 | Separate global hotkey for Lap | `Integration`, `QOL` | Ctrl+Alt+L while running -> lap 1 at 1:00; key while paused -> ignored; register in main with safeHotkey beside Ctrl+Alt+S | **Great** |
| 7 | Start a stopwatch from a note | `Integration`, `Data` | "Start on note" on n1 -> run linked to noteId n1 with label "Math practice"; Reset -> saved run carries noteId; needs one button in the note editor | **Great** |
| 8 | Log a run to a subject for the Study time log | `Integration`, `Data` | named run "Biology" 30:00 -> Study time log row "Biology \| 30"; runs without a name are skipped; no copy/paste needed | **Great** |
| 9 | Delta vs average on each lap ("+3.3 s") | `Look/Feel`, `Data` | avg 1:16.67 (helper lapSummary) -> laps 1:00 −16.7 s, 1:20 +3.3 s, 1:30 +13.3 s | **Good** |
| 10 | Auto-lap every N minutes or seconds | `QOL`, `Customization` | every 1:00, running 3:10 -> laps at 1:00, 2:00, 3:00 (next 4:00); paused -> no lap; needs an auto-lap interval per run | **Good** |
| 11 | Undo the last lap | `QOL`, `Data` | laps 1:00, 2:00 -> Undo removes lap 2; elapsed keeps counting at 2:30; number stays 1 and no history entry is touched | **Good** |
| 12 | Delete one saved run without clearing all history | `Data`, `QOL` | 3 runs 45:00 -> delete middle 15:00 run -> 2 runs, 30:00 total (Stats drops too); Clear still removes all with one confirm | **Good** |
| 13 | Expand a saved run to see its laps | `Data`, `Look/Feel` | sessions store only laps:2 (normalizeStopwatch keeps lapsData: false); a prototype with 2 stored laps shows splits 2:00.00, 2:00.00; history needs the lap list | **Good** |
| 14 | Weekly total in the History header | `Data`, `Look/Feel` | week starts Mon 00:00 -> 2 runs today = 15:00 ("2 runs · 15:00 this week"); Sun 20 Dec run (20:00) is not counted | **Good** |
| 15 | Average lap per saved run in History | `Data` | 10:00 run with 2 laps -> avg 5:00.00; 9:00 run with 0 laps -> "—"; uses the lap count history already saves | **Good** |
| 16 | Copy a saved run summary as text | `Data`, `Integration` | "Overlay run — 12:30 · 2 laps · avg 06:15.00 · 2026-12-21 10:00"; pastes into Notes or a message; 0-lap runs drop the average part | **Good** |
| 17 | Export stopwatch history as CSV | `Data`, `Integration` | 2 runs -> 3 CSV lines; note with a comma is quoted ("Math, practice") via helper csvCell; opens cleanly in a spreadsheet | **Good** |
| 18 | Current lap number and split on the readout | `Look/Feel`, `QOL` | 2 laps done, elapsed 2:35 -> "LAP 3 · 00:35.00"; paused -> "PAUSED"; reset -> "READY"; one extra line under the big readout | **Good** |
| 19 | Pace per lap against the target | `QOL`, `Notifications` | target lap 2:00: 2 laps in 3:45 -> "00:15 ahead"; in 4:15 -> "00:15 behind"; in 4:00 -> "on pace"; needs a target lap field | **Good** |
| 20 | Show or hide centiseconds | `Accessibility/Ease of use`, `Customization` | with centiseconds "00:12.30"; toggle off "00:12"; 1 h 2 min 3 s -> "01:02:03" either way; calmer readout for long runs | **Good** |
| 21 | Alert when the target time is reached | `Notifications`, `Customization` | target 10:00 crossed at 10:00 -> 1 alert titled "Stopwatch target"; later ticks and 11:00 -> no second alert; stays in the stopwatch tab | **Good** |
| 22 | Long-press Reset to protect a run | `Accessibility/Ease of use`, `Security` | tap 300 ms -> hint "Hold to reset · saves to history", nothing lost; hold 750 ms -> reset and save; the button needs a progress ring | **Good** |
| 23 | 3-2-1 countdown before the stopwatch starts | `QOL`, `Notifications` | Start -> 3, then 2, then 1 (1 s each) and only then running; elapsed stays 0:00.00 during the count; Ctrl+Alt+S cancels | **Good** |
| 24 | New "hide the overlay" action when the stopwatch starts | `Customization`, `QOL` | onStart "hide" -> hideNow, Pause -> restore: "hideNow → restore"; the other three actions are unchanged; returning from hide needs the hotkey or tray | **Good** |
| 25 | First-use hint before click-through | `Onboarding`, `Security`, `Accessibility/Ease of use` | first click-through choice -> confirm mentions Ctrl+Alt+S; second time no prompt (seen=true); prevents a "stuck" overlay without a long help read | **Good** |
| 26 | Auto-stop after a set time | `Customization`, `Notifications` | limit 45:00 -> still running at 30:00; at 46:00 auto-stopped and shown as 45:00; alert says "Stopwatch stopped at 45:00"; limit off by default | **Good** |
| 27 | Auto-pause the stopwatch when you are away | `Integration`, `Data` | idle 4.2 h with away=4 h -> paused at 10:00; idle 0.5 h -> still running; reuses the idle reading from Away mode; user resumes by hand | **Good** |
| 28 | Search saved runs | `Data`, `Accessibility/Ease of use` | query "math" -> 2 runs; "10:00" -> 1 run (15:00 total); "" -> 3; needs the run name from the rename idea before it is useful | **Good** |
| 29 | Stopwatch chip in the title bar while running | `Look/Feel`, `Notifications` | running 12:30 -> chip "⏱ 12:30" in the title bar; paused -> chip hidden; sits next to the clock and quiet-hours chip and fits at 360 px | **Good** |
| 30 | Window title shows the stopwatch while running | `Notifications`, `Look/Feel` | running 12:30 with no timers -> "12:30 · Overlay"; paused with 2 timers -> "(2) Overlay"; the existing timer count comes back on pause | **Good** |
| 31 | Lap table sorted fastest first | `Data`, `Look/Feel` | splits 1:00, 1:20, 1:30 -> sorted LAP 1 1:00.00, LAP 2 1:20.00, LAP 3 1:30.00 (keeps original lap numbers); a toggle beside "Copy" flips the order | **Good** |
| 32 | Copy laps as CSV | `Data`, `Integration` | 3 laps -> 4 CSV lines (header + 1,60000,60000 · 2,140000,80000 · 3,230000,90000); the current Copy gives aligned text only | **Good** |
| 33 | Lap consistency score ("steady ±0.8 s") | `Data`, `Look/Feel` | splits 60/80/90 s -> population SD 12.5 s "uneven"; 60/61/59 s -> ±0.8 s "steady"; one line beside the fastest/slowest average | **Good** |
| 34 | Rolling average of the last 3 laps | `Data` | splits 60/80/90/70 s -> last-3 average 80.0 s ("Last 3: 01:20.00"); smooths a single slow lap better than the all-lap average (76.7 s) | **Good** |
| 35 | Change vs previous lap ("−1.2 s") | `Look/Feel`, `Data` | splits 1:00.0, 0:58.8, 1:22.0 -> lap 2 −1.2 s, lap 3 +23.2 s vs previous lap; lap 1 has no delta | **Good** |
| 36 | Stopwatch presets ("5-min drill") | `Customization`, `Onboarding` | preset "5-min drill" -> target 5:00, auto-lap 1:00, 5 planned laps; "Sprint 30 s" -> target 0:30, no auto-lap; up to 5 presets on the tab | **Good** |
| 37 | Bigger distraction-free stopwatch view | `Look/Feel`, `Accessibility/Ease of use` | toggle -> readout 44 px to 72 px, history and settings hidden, Start and Lap kept; one Esc returns to the full tab; good for a second screen | **Good** |
| 38 | Beep at each whole minute | `Notifications` | running 3:10 -> beeps at 1:00, 2:00, 3:00 (3 beeps); 0:59 -> none; soft click only, separate from the target alert; off by default | **Good** |
| 39 | Send a run to Notes as a Markdown table | `Integration`, `Data` | 3 laps -> 5-line Markdown table ("\| Lap \| Total \| Split \|" + 3 rows); paste into a note as a new block; Copy CSV already covers spreadsheets | **Good** |
| 40 | Flag laps with a star for review | `QOL`, `Customization` | flag lap 2 -> 1 flagged, Copy shows "LAP 2 ★ 02:20.00"; history stores only the lap count, so stars need full lap data saved too | **Meh/Ok** |
| 41 | Reopen a saved run in the stopwatch | `Data`, `QOL` | load s1 12:30 -> paused at 12:30 with 2 laps; Reset then saves s2 12:30, so history would hold the run twice unless it replaces s1 | **Meh/Ok** |
| 42 | Merge duplicate runs when importing history | `Data` | merge 2 + 2 with s2 in both -> 3 runs; same id keeps one copy; 35 imported runs -> capped at 30 (oldest dropped) | **Meh/Ok** |
| 43 | Lap button works when paused | `Accessibility/Ease of use` | paused at 5:00 -> Lap adds lap 1 at 5:00.00 (button is disabled today); running state stays paused; would need a new "paused" lap rule | **Meh/Ok** |
| 44 | Turn elapsed time into a timer for the same duration | `Integration` | elapsed 12:30 -> "Start 13:00 timer" (rounded up); loses the 30 s and means two clocks for one job; handy when a break needs a countdown | **Meh/Ok** |
| 45 | Save a run as a goal template | `Customization`, `Data` | finished 10:24 with 5 laps -> template {target: 10:24, autoLap: 2:05}; rounding shifts both values, and a one-off run rarely makes a useful goal | **Meh/Ok** |
| 46 | Readout colour theme (theme / accent / warm) | `Look/Feel`, `Customization` | 3 readout colours: theme #e8ecf1, accent #f0b24a, warm #ff9b6a; unknown -> theme; the UI already has accent and contrast settings, so this is a third colour control | **Meh/Ok** |
| 47 | Add a note to a lap ("lap 3: felt fast") | `Data`, `QOL` | lap 3 gets note "felt fast" (cap 40 chars); Copy adds it in brackets; one more tap target per lap row for a rare need | **Meh/Ok** |
| 48 | 12 h / 24 h time format for History | `Customization`, `Accessibility/Ease of use` | history time 14:05 -> "2:05 PM" when the 12 h option is on; the setting already exists for alarms as a separate idea; keeps history in one format | **Meh/Ok** |
| 49 | Spoken lap time at each Lap press | `Notifications` | no speech engine in app/ or electron/ (0 matches); calling "lap 2, one minute twenty" needs a new native dependency or cloud call | **Worse** |
| 50 | Keep the stopwatch counting while the app is closed | `Data`, `Performance` | app closed for 10 min at 5:00 -> reopens at 5:00 (not 15:00); storing startedAt would add the closed time (15:00), which is wrong for a stopwatch; needs a background service | **Worse** |

### 4. Reminders — 50 prototypes (2 Brilliant, 8 Great, 34 Good, 4 Meh/Ok, 2 Worse)

| # | Prototype | Suffixes | Test result | Verdict |
|---|---|---|---|---|
| 1 | Natural-language date input ("tomorrow 9am", "fri 18:00") | `QOL`, `Accessibility/Ease of use` | from Wed Dec 23 10:00: tomorrow 9am -> Thu Dec 24 09:00; fri 18:00 -> Fri Dec 25 18:00; in 3 days -> Sat Dec 26 10:00; dec 25 9:30 -> 09:30 | **Brilliant** |
| 2 | Paste several reminders at once ("Pay rent \| 2026-12-31 09:00 \| monthly") | `Data`, `QOL` | 3 lines -> 2 reminders (Pay rent monthly Dec 31 09:00; Call mom Dec 24 18:00), 1 skipped | **Brilliant** |
| 3 | Snooze a reminder by 10 minutes from the row | `QOL`, `Notifications` | 09:00 due + 10 min -> 09:10; monthly repeat kept, snoozeCount=1 | **Great** |
| 4 | "Tomorrow 9:00" snooze chip for overdue reminders | `QOL` | overdue Mon 09:00 at Mon 18:30 -> chip sets Tue Dec 22 09:00 (keeps delivery and sound) | **Great** |
| 5 | Skip one occurrence of a repeating reminder | `QOL` | daily at 09:00, skip pressed at 08:00 -> nextDue Tue Dec 22 09:00; done=false, notified=false | **Great** |
| 6 | Done on a repeating reminder rolls to the next date | `QOL` | done at 09:05 -> done=false, nextDue Tue Dec 22 09:00, 1 history entry (current app keeps it done) | **Great** |
| 7 | Repeat every N days (every 3 days) | `Customization` | daily-style repeat with step 3: after Dec 21 10:00 -> Thu Dec 24 09:00, then Sun Dec 27 09:00 | **Great** |
| 8 | Yearly repeat for birthdays | `Customization` | Dec 25 09:00: from Dec 21 -> Fri Dec 25 09:00; from Dec 26 -> Sat Dec 25 09:00 2027 | **Great** |
| 9 | Quick due chips: Later today, Tonight, Tomorrow 9:00, Mon 9:00 | `QOL`, `Onboarding` | from Wed 10:00 -> Later today 13:00, Tonight 20:00, Tomorrow 09:00, Mon Dec 28 09:00 | **Great** |
| 10 | Export reminders as an .ics calendar file | `Data`, `Integration` | 2 VEVENTs: Pay rent monthly + Water plants weekly; DTSTART:20261231T090000Z; 16 lines | **Great** |
| 11 | Undo a deleted reminder for 10 seconds | `Data`, `QOL` | delete Beta then undo -> same object back at index 1; order Alpha,Beta,Gamma | **Good** |
| 12 | Repeat until an end date | `Customization` | until Jan 1: 5 occurrences Dec 28..Jan 1; next after Jan 1 -> none | **Good** |
| 13 | Several times per day in one reminder (09:00, 21:00) | `Customization` | times 09:00 + 21:00: after 10:00 -> 21:00; after 21:30 -> Tue Dec 22 09:00 | **Good** |
| 14 | Explicit "last day of the month" repeat | `Customization` | -> Thu Dec 31 09:00, Sun Jan 31 09:00, Sun Feb 28 09:00; lets a reminder on the 30th still fall on Feb 28 | **Good** |
| 15 | First Monday of each month repeat | `Customization` | first Monday 09:00: from Dec 21 -> Mon Jan 4 09:00; then Mon Feb 1 09:00 | **Good** |
| 16 | Pause all repeats for 7 days | `QOL`, `Notifications` | pause on Dec 20 12:00 -> daily 09:00 resumes Mon Dec 28 09:00; 7 alerts skipped | **Good** |
| 17 | Inline edit reminder text with the 120-character cap | `QOL`, `Accessibility/Ease of use` | 150 chars -> 120 kept; inline edit trims " Pay rent early " -> "Pay rent early" | **Good** |
| 18 | Edit due or repeat and recompute the next due | `QOL` | due moved Dec 25 09:00 -> Dec 28 10:30, repeat daily: nextDue Mon Dec 28 10:30, notified reset | **Good** |
| 19 | Duplicate reminder ("Copy") | `QOL` | copy keeps text/due/monthly, gets new id (copy_payre...) and done=false | **Good** |
| 20 | Warn when the same reminder is already added | `QOL` | same text + same due -> blocked as duplicate; same text on a new date -> allowed | **Good** |
| 21 | Hashtags in reminder text become tags (#study #money) | `Integration`, `Customization` | "Pay rent #money #home #money" -> text "Pay rent", tags [money, home] (deduped, 2 tags) | **Good** |
| 22 | Reminder templates ("Pay rent on the 1st", "Water plants every 3 days") | `Onboarding`, `Customization` | 3 templates fill text + due + repeat: rent -> Jan 1 09:00 monthly; plants -> every 3 days 09:00; review -> Fri 17:00 weekly | **Good** |
| 23 | "remind: pay rent tomorrow 9am" from the command palette | `Integration`, `Accessibility/Ease of use` | "remind: pay rent tomorrow 9am" -> text "pay rent", due Thu Dec 24 09:00; empty "remind:" -> no match | **Good** |
| 24 | Search reminders by repeat or date word, not only the title | `QOL` | query "monthly" -> 0 with filterReminders today; extended matcher -> 1 (Pay rent); "fri" -> 1 (Call mom) | **Good** |
| 25 | Group rows as Overdue / Today / Tomorrow / Later / Done | `Look/Feel` | 5 rows -> Overdue [A], Today [B], Tomorrow [C], Later [D], Done [E] | **Good** |
| 26 | Fold Done rows into a "Done · 3" section | `Look/Feel`, `QOL` | 5 reminders -> 2 active rows + folded "Done · 3" section | **Good** |
| 27 | Sort reminders by next due, A–Z, or newest | `Customization` | due [Beta,Gamma,Alpha]; A-Z [Alpha,Beta,Gamma]; newest [Gamma,Beta,Alpha] | **Good** |
| 28 | Pin reminders to the top | `Customization` | pinned Jan 10 row jumps above Dec 24 and Dec 30 rows -> [Zeta pinned, Sooner, Later] | **Good** |
| 29 | Header summary "3 active · 1 overdue · next in 1h" | `QOL`, `Notifications` | 4 reminders -> "3 active · 1 overdue · next in 45:00"; dueReminderCount=2 | **Good** |
| 30 | "Overdue by 2 days" age label in the row | `QOL` | due Dec 21 09:00 -> "overdue by 2 days"; due 08:00 -> "overdue by 2 h" | **Good** |
| 31 | Weekday mini-map (S M T W T F S) on custom repeat rows | `Look/Feel`, `Accessibility/Ease of use` | weekdays 1,3,5 -> "· M · W · F ·"; text label stays for screen readers | **Good** |
| 32 | Next-occurrence preview while adding ("Next: Thu, Dec 24, 09:00") | `Onboarding`, `Accessibility/Ease of use` | daily 09:00 typed at Wed Dec 23 10:00 -> "Next: Thu Dec 24, 09:00" before Add is pressed | **Good** |
| 33 | Friendly due label "Fri, Dec 25 · 09:00" | `Look/Feel` | Dec 25 09:00 -> "Fri, Dec 25 · 09:00"; today 18:00 -> "Today · 18:00" | **Good** |
| 34 | Heads-up alert 10 minutes before a reminder | `Notifications` | 09:00 reminder -> heads-up at 08:50; 08:49 no alert, 08:50 fires once, done reminder fires none | **Good** |
| 35 | Red urgent reminders break through quiet hours | `Notifications`, `Security` | 23:30 inQuietHours=true; red reminder fires, mild reminder waits until 07:00 | **Good** |
| 36 | Daily digest reminder ("Today: 3 reminders") at a chosen hour | `Notifications`, `QOL` | 08:00 digest -> "Today: 3 reminders — Pay rent, Call mom, Water plants" | **Good** |
| 37 | One missed-reminders summary after sleep or launch | `Notifications`, `QOL` | resume at 14:00 with 3 overdue -> one alert "3 reminders missed" / "Pay rent, Call mom +1 more" instead of 3 popups | **Good** |
| 38 | Quiet reminder flag (badge only, no sound) | `Notifications`, `Customization` | quiet=true -> sound=none, notify=false, badge=true; quiet=false -> sound=chime, notify=true | **Good** |
| 39 | Custom snooze length per reminder in Options | `Customization` | 30 min -> 09:30; unset -> 09:10; 5000 clamped to 1440 min | **Good** |
| 40 | Per-reminder "show even while away" override | `Notifications`, `Customization` | away=true: normal on-return reminder waits; override fires at the set time; away=false never waits | **Good** |
| 41 | Import reminders from an .ics file | `Data`, `Integration` | 2 VEVENTs -> Pay rent (monthly, Dec 31 09:00) + Call mom (Dec 24 18:00); malformed DTSTART would be skipped | **Good** |
| 42 | Convert a reminder into a note | `Integration`, `Data` | Pay rent -> note "Pay rent" with 2 text blocks ("Due: Fri Dec 25 09:00", "Repeats: monthly") | **Good** |
| 43 | Palette search finds reminders and opens the filtered list | `Integration`, `QOL` | query "rent" -> 1 item ("Pay rent · Thu Dec 31"); Enter opens Reminders with filter "Pay" | **Good** |
| 44 | Mini month calendar marks days with reminders | `Look/Feel` | Dec 2026: 24 (1), 25 (2), 31 (1); 3 marked days in a 31-day grid | **Good** |
| 45 | Repeat every N weeks on the same weekday | `Customization` | step 3 weeks: -> Mon Jan 11 09:00, Mon Feb 1 09:00; biweekly already covers the common 2-week case | **Meh/Ok** |
| 46 | Remaining-occurrence count ("8 left") | `QOL` | daily Dec 21..31 = 11 dates; 3 done (Dec 21-23) -> 8 left; badge "8 left" | **Meh/Ok** |
| 47 | Default due time = the next full hour | `Onboarding` | 10:20 -> 11:00; 10:00 -> 11:00; small help, the date box still needs a day | **Meh/Ok** |
| 48 | "Today" filter chip next to reminder search | `QOL`, `Customization` | Today chip -> 2 of 4 rows (A, B): hides done-today (D) and tomorrow (C) | **Meh/Ok** |
| 49 | Alert tag adds repeat and next date ("Reminder · Monthly") | `Notifications`, `Look/Feel` | tag grows 8 -> 42 chars ("Reminder · Monthly · next Fri Dec 25 09:00"); repeats row text and crowds the alert card | **Worse** |
| 50 | Delivery "at next app start" option | `Notifications`, `Customization` | closed at 09:00, opened 10:30 -> launch and return both fire at 10:30; adds a third option that overlaps "on return" | **Worse** |

### 5. Calc — 50 prototypes (1 Brilliant, 5 Great, 38 Good, 3 Meh/Ok, 3 Worse)

| # | Prototype | Suffixes | Test result | Verdict |
|---|---|---|---|---|
| 1 | Ans holds the last answer for chained sums | `QOL`, `Accessibility/Ease of use` | 2+2 -> 4; then "Ans*3" with ans=4 -> 12; raw "Ans*3" with no stored answer -> null | **Brilliant** |
| 2 | Undo the last sheet action, not only Clear | `QOL`, `Data` | add, add, remove -> undo restores 2 lines; second undo back to 1 line (current app only undoes Clear) | **Great** |
| 3 | Percent change: pctchange(80, 100) -> +25% | `QOL` | pctchange(80,100) -> +25%; pctchange(100,80) -> -20%; zero start -> null | **Great** |
| 4 | Tip split: tip(42.50, 15, 3) -> tip, total, each | `QOL` | 42.50, 15%, 3 people -> "tip 6.38 · total 48.88 · each 16.29" | **Great** |
| 5 | Paste numbers to sum: 12, 8, 4.5 -> 24.5 | `Data`, `QOL` | 5 lines -> 4 numbers, sum 1024.5, 1 skipped ("not a number") | **Great** |
| 6 | Auto-close brackets when typing "(" | `Accessibility/Ease of use` | "(2+3" -> (2+3) -> 5; "((4+1)*2" -> ((4+1)*2) -> 10; extra ")" stays as typed | **Great** |
| 7 | Search lines on the current sheet | `QOL` | "pipes" -> 2 of 3 lines (24, 4); "wood" -> 1 (wood*2); "zzz" -> 0 | **Good** |
| 8 | Copy the sheet as CSV (expr,value,note) | `Data` | 3 lines -> header + 3 rows; first row "wood*2,24,Pipes", last "9/3,3,Rope" | **Good** |
| 9 | Send the sheet to Notes as a Markdown table | `Integration`, `Data` | 4-line Markdown table + totals "Pipes: 28, Rope: 3"; total 107 chars pasted as one note block | **Good** |
| 10 | Unit price compare: 3 for 5 vs 5 for 8 | `QOL` | 3 for 5 vs 5 for 8 -> "1.667 vs 1.600 · B cheaper by 4%" | **Good** |
| 11 | Days between two dates: daysbetween(2026-12-21, 2027-01-01) | `QOL`, `Integration` | Dec 21 -> Jan 1 = "11 days"; reversed order -> "11 days (end is earlier)" | **Good** |
| 12 | Time sum: 2h 30m + 45m -> 3h 15m | `QOL`, `Integration` | 2h 30m + 45m -> 195 min -> "3h 15m"; "1.5h" -> 90 min | **Good** |
| 13 | Fraction display toggle: 0.75 shows 3/4 | `Customization`, `Look/Feel` | 0.75 -> 3/4; 0.3333333 -> 1/3; 2 -> 2; toggle is off by default | **Good** |
| 14 | Rounding selector for the shown answer (2 / 4 / 6 dp) | `Customization` | 1/3 at 2/4/6 dp -> 0.33 / 0.3333 / 0.333333; the exact value in memory is unchanged | **Good** |
| 15 | Simplify a fraction: simplify(12/18) -> 2/3 | `QOL` | 12/18 -> 2/3; 10/4 -> 5/2; 1/3 stays 1/3 | **Good** |
| 16 | Ratio simplifier: ratio(10, 15) -> 2:3 | `QOL` | (10, 15) -> 2:3; (1.5, 2.5, 4) -> 3:5:8 | **Good** |
| 17 | Prime factorization: factor(360) -> 2^3 × 3^2 × 5 | `QOL` | factor(360) -> 2^3 × 3^2 × 5; factor(97) -> 97 (prime); factor(1) -> 1 | **Good** |
| 18 | One-line stats: stats(2,4,4,5,9) -> mean, median, mode, range | `QOL` | stats(2,4,4,5,9) -> mean 4.8, median 4, mode 4, range 7, n=5 | **Good** |
| 19 | Round to a step: nearest(25, 47) -> 50 | `QOL` | nearest(25,47) -> 50; nearest(10,123) -> 120; nearest(25,12) -> 0 | **Good** |
| 20 | Copy one note total from the Totals list | `QOL` | Totals [Pipes: 28, Rope: 3] -> click copy "Pipes: 28" | **Good** |
| 21 | Variable cycle detection: a = b+1, b = a+1 | `Security`, `Data` | varScope gives {} for a↔b; prototype detector reports "cycle: a -> b -> a" before using a value | **Good** |
| 22 | Typing @ lists variable names for insertion | `Accessibility/Ease of use` | "@co" with vars cost, rope -> [cost] (today calcSuggestions shows functions: cos, cot, cosd) | **Good** |
| 23 | Save named build plans (cost picks + count) | `Customization` | save "House" (count 3, costs a+b) -> change to 7 buildings, restore -> 3 buildings, total 126 | **Good** |
| 24 | Build plan: quantity per cost (2× a per building) | `Customization` | a=12, b=30 × 3 buildings: base total 126; with qty a×2 -> a 72, b 90, total 162 | **Good** |
| 25 | Build plan CSV export (cost, unit, total) | `Data` | Build × 3 -> 3 CSV rows: "a,12,36 \| b,30,90" | **Good** |
| 26 | Copy the build plan as plain text | `Data`, `QOL` | plan text: "Build × 3 \| - a × 36 \| - b × 90 \| Total: 126" | **Good** |
| 27 | Enchant: books needed for N target books | `QOL` | level 7 from 5: 4 level-5 books; for 2 targets -> 8; from level 1 -> 64 | **Good** |
| 28 | Stack: free slots left in whole stacks | `QOL` | 150 items, stack 64 -> 2 full + 22; 3 stacks hold 192, so 42 free slots | **Good** |
| 29 | Enchant reverse ladder: what 20 level-1 books make | `QOL` | 20 × level 1 -> 1×L5 + 1×L3, leftover 0; a second L5 needs 32 books | **Good** |
| 30 | Base converter: bit count and nibble grouping | `Look/Feel` | 0xFF -> 8 bits "1111 1111"; 5 -> 3 bits "101" | **Good** |
| 31 | Base converter error names the bad digit | `Accessibility/Ease of use` | base 8 input 129 -> today "That digit does not fit base 8."; prototype ""9" is not an octal digit (0–7 only)." | **Good** |
| 32 | Accept the π symbol typed or pasted | `Accessibility/Ease of use` | today "π" -> null, "2π" -> null; mapping π -> pi gives 3.141593 and 6.283185 | **Good** |
| 33 | Error hint points at the problem ("Unexpected ) at position 4") | `Accessibility/Ease of use` | today all three say "That expression is not valid."; prototype: "Unexpected ) at position 4." / "Missing ) at the end." / "Missing number after the last operator." | **Good** |
| 34 | Excel-style leading or trailing "=" accepted | `QOL` | "= 2+2" -> 4; "2+2 =" -> 4; raw "= 2+2" is null today | **Good** |
| 35 | Mixed fraction answer ("1 1/4") in fraction mode | `Look/Feel`, `QOL` | 1.25 -> 1 1/4; 0.75 -> 3/4; -2.5 -> -2 1/2 | **Good** |
| 36 | Simple mode mini history strip (last 5 answers) | `Look/Feel`, `QOL` | 6 simple lines -> strip shows 5: [8+0=8, 7+0=7, 6+0=6, 5+0=5, 4+0=4] | **Good** |
| 37 | Tap a past simple line to reuse it | `Accessibility/Ease of use` | tap "25*4" in history -> input "25*4", error cleared, answer 100 | **Good** |
| 38 | Note autocomplete from existing note labels | `Onboarding`, `Accessibility/Ease of use` | labels [Pipes, Rope]; typing "pi" -> suggests "Pipes" | **Good** |
| 39 | Live note total preview while typing the note | `Onboarding`, `QOL` | typing "pip" in the note box -> "Pipes: 28" (before the line is added) | **Good** |
| 40 | Confirm before deleting a saved sheet with 5+ lines | `Data`, `QOL` | 6 lines -> confirm "Delete saved sheet "Plan" and its 6 lines?"; 1 line -> deletes at once | **Good** |
| 41 | Recent expressions in suggestions | `QOL`, `Accessibility/Ease of use` | typing "12" -> calcSuggestions gives 0; with recent lines -> [12*4, 12+30] | **Good** |
| 42 | Paste CSV lines into the sheet ("Pipes, 12") | `Data` | 3 lines -> 2 rows (Pipes 12, Rope 8), 1 skipped; total 20 in 2 note groups | **Good** |
| 43 | Copy answer with its expression ("25*4 = 100") | `Data`, `QOL` | Copy button with "with line" option -> "25*4 = 100" instead of just "100" | **Good** |
| 44 | Saved-sheet search includes line text, not only names | `QOL` | query "wood" -> 0 by sheet name (today); with line text -> 1 sheet ("Plan", line 2*2 Wood) | **Good** |
| 45 | Words under big answers ("1.23 million") | `Look/Feel` | 1234567 -> "1.23 million"; 2500000000 -> "2.5 billion"; 500 -> no line (small extra text under the answer) | **Meh/Ok** |
| 46 | Build plan +10 / −10 buttons | `QOL` | 1 -> +10 = 11; 3 -> −10 = 1 (clamped); 996 -> +10 = 1000; the slider and number box already cover this | **Meh/Ok** |
| 47 | Stack: stacks needed including the partial one | `QOL` | 150 items -> 3 stacks (2 full + 1 partial); 128 -> 2 stacks; the line already shows 2 + 22 | **Meh/Ok** |
| 48 | Sound effect on every Calc key press | `Look/Feel` | 6 keys -> 6 sounds; Sound settings already has click ticks and tones, so this doubles audio and distracts during study | **Worse** |
| 49 | Plot every formula in a side graph | `Look/Feel`, `Performance` | y=2x+1 -> 5 points (-2,-3)..(2,5); needs a canvas, axes and zoom in a 360 px panel; a text calculator has no room | **Worse** |
| 50 | PIN-lock a saved sheet | `Security`, `Data` | PIN and lines both sit in plain saved state (91 chars, readable); a client-side PIN is cosmetic, so rejected | **Worse** |

### 6. Checklist — 50 prototypes (1 Brilliant, 4 Great, 39 Good, 3 Meh/Ok, 3 Worse)

| # | Prototype | Suffixes | Test result | Verdict |
|---|---|---|---|---|
| 1 | "Roll over unfinished items" into a new list | `QOL`, `Integration` | 4 items, 2 ticked -> new list "Weekly · next" gets Dust, Windows (unticked); old list keeps its 4 items | **Brilliant** |
| 2 | "Remind me at due" turns a due item into a reminder | `Integration`, `Notifications` | 2 items due Dec 22 -> 2 reminders at 09:00 ("Pay rent", "Call bank"); item without a due date is skipped | **Great** |
| 3 | Import Markdown checkboxes (- [ ] / - [x]) into a new list | `Integration`, `Data` | 5 lines -> 4 items, 2 ticked (Eggs, Bread), 1 plain line skipped; done state kept | **Great** |
| 4 | "Send raw materials to a simple checklist" | `Integration`, `QOL` | Plank tree -> new list "Plank materials" with 2 items (Wood × 2, Glue × 3) to tick while gathering | **Great** |
| 5 | "Send the checklist to Notes as Markdown" | `Integration`, `Data` | list -> Markdown "# Camp \| - [x] Tent \| - [ ] Rope" (28 chars) fits one note block | **Great** |
| 6 | High-priority flag on items, sorted High first | `Customization`, `QOL` | 1 of 3 flagged High -> [Urgent task, Low task, Mid task]; flag needs an item field in normalizeCheck | **Good** |
| 7 | Per-item note under an item (200 chars) | `QOL`, `Data` | item note held at 200 chars; normalizeCheck drops unknown fields, so it needs a shared-schema field (like due) | **Good** |
| 8 | Quantity on simple items ("2x Milk") | `QOL` | 3 inputs -> 2x Milk (qty 2), 3 × Planks (qty 3), Rope (qty 1); shows "Milk ×2" | **Good** |
| 9 | Quick due chips: Today, Tomorrow, +1 week, Clear | `Accessibility/Ease of use`, `QOL` | chips on Mon Dec 21 -> Today 2026-12-21, Tomorrow 2026-12-22, +1 week 2026-12-28, Clear -> '' (all valid) | **Good** |
| 10 | "2 overdue" count in the header and tab badge | `Notifications`, `QOL` | 4 items -> 1 overdue, 1 due today; done past item hidden; badge text "Checklist · 1 overdue" | **Good** |
| 11 | Fold done items to the bottom ("Completed · 3") | `Look/Feel`, `QOL` | 4 items, 2 ticked -> open [B, D] + folded "Completed · 2" [A, C] | **Good** |
| 12 | Sort items by due date (undated last) | `QOL` | 3 items -> [Dec 20, Dec 22, No date]; undated items stay at the end | **Good** |
| 13 | Move overdue items to the top | `QOL` | Dec 19 item moves ahead of Later and Today -> [Late, Later, Today] | **Good** |
| 14 | Search inside the open list (item filter) | `QOL`, `Accessibility/Ease of use` | query "milk" -> filterCheckLists finds 0 lists; item filter shows 2 of 4 rows (Milk, Milk 2%) | **Good** |
| 15 | "Hide done" toggle in the open list | `QOL` | 1 ticked of 4 -> 3 rows shown; toggle label switches to "Show done (1)" | **Good** |
| 16 | One-level sub-items under a checklist item | `QOL` | 3 items -> "Clean room", "  Dust desk", "Vacuum"; child indents 16 px under Clean room | **Good** |
| 17 | Due date with a time ("Today 18:00") | `Notifications` | date 2026-12-21 + time 18:00 -> "Today 18:00"; validDue takes a date only, so time needs a second field | **Good** |
| 18 | Link a checklist item to a note | `Integration` | item noteId n1 -> "Boss guide"; a small note chip opens the note and shows its title | **Good** |
| 19 | Bulk select items (tick or delete several) | `Accessibility/Ease of use` | select A + C -> tick 2 at once (A,C); delete selected -> 2 rows left (B, D) | **Good** |
| 20 | Save the current list as a custom template | `Customization` | 4 built-in templates; saved "Lab" (2 items) in a separate custom map so reset/update keeps it | **Good** |
| 21 | Merge another list into the open one (skip duplicates) | `Data`, `QOL` | merge [Eggs, Bread] into [Milk, Eggs] -> added 1 (Bread), skipped 1 duplicate; 3 items | **Good** |
| 22 | Export the list as CSV (text, zone, done, due) | `Data` | 2 items -> "Milk,Cold,false, \| Eggs,,true,2026-12-22" | **Good** |
| 23 | Export as plain text with ☐ / ☑ boxes | `Data` | 3 items, 1 done -> "☑ Tent / ☐ Rope / ☐ Stove" (21 chars) | **Good** |
| 24 | Export all lists as one Markdown document | `Data` | 2 lists -> 7 Markdown lines with 2 headings and one "---" divider | **Good** |
| 25 | Archive a list instead of deleting it | `Data` | 2 lists -> archive the active empty one: open lists 1, archived 1 (restorable), active falls back to old list | **Good** |
| 26 | Trash and restore for a deleted list | `Data` | delete Camp (2 items) -> undo puts the same id, title and items back at index 1 | **Good** |
| 27 | Progress bar in the Saved lists clean view | `Look/Feel`, `QOL` | 2 of 5 clean ticks -> 40% bar beside "2/5 done" (clean view has the text count only) | **Good** |
| 28 | Hide ticked items in the Saved lists clean view | `QOL` | 2 ticked of 5 -> 3 rows shown; toggle reads "Show 2 ticked" and ticks stay saved | **Good** |
| 29 | Rename a saved list | `QOL` | rename "Chores" -> "Weekend chores" updates the saved name and its title (the open list stays "Chores") | **Good** |
| 30 | "Update saved copy" from the open list | `Data`, `QOL` | open list gains "Windows" and 1 tick -> update stores 3 items and clears 2 old clean ticks; name/id kept | **Good** |
| 31 | Compare a saved list with the open list | `Data` | open vs saved -> 1 new item (Windows), 1 now ticked (A); "Update saved copy" can sit beside the count | **Good** |
| 32 | Star a saved list to keep it on top | `Customization` | Zeta starred -> [Zeta, Alpha, Beta]; other saved lists keep their order | **Good** |
| 33 | Fold zones in the Saved lists clean view | `Look/Feel`, `QOL` | fold Kitchen in clean view -> 2 items hidden, "0/2" count stays; saved zone order untouched | **Good** |
| 34 | Tree: fold all / expand all nodes | `Accessibility/Ease of use`, `QOL` | 3 nodes -> fold all closes 3, expand all reopens 3; raw totals stay "Wood 2, Glue 3" | **Good** |
| 35 | Tree: duplicate a branch with its ingredients | `QOL` | duplicate Plank branch -> 2 roots with fresh ids; raw materials double to Wood 4, Glue 6 | **Good** |
| 36 | Tree: search nodes by name | `Accessibility/Ease of use` | query "wood" -> 2 matches with paths: [Plank > Wood, Table > Wood] | **Good** |
| 37 | Tree: raw materials gathered progress ("1 of 2") | `QOL`, `Look/Feel` | 1 of 2 raw materials gathered (Wood ticked) -> header "1 of 2 gathered · 50%" | **Good** |
| 38 | Tree: raw material prices and total cost | `QOL` | Wood 2×$3 + Glue 3×$2 = $12.00; prices kept in a small raw-name map | **Good** |
| 39 | Sum numbers in ticked items with Calc | `Integration` | ticked items carry 12, 8, 2 -> total 22; unticked "5 rope" and text-only items ignored | **Good** |
| 40 | Create reminders for items due today | `Integration`, `Notifications` | 4 due items (1 done, 1 tomorrow) -> 2 reminders today at 12:00; done and later items skipped | **Good** |
| 41 | List tags (#camping) with filter chips | `Customization`, `Integration` | 3 lists -> tags [outdoor, trip]; chip "#trip" -> 1 list (Camping), "#outdoor" -> 2 | **Good** |
| 42 | "Mark all done" with one undo | `QOL` | 3 items (1 done) -> Mark all done = 3/3; undo restores 1/3 with a 1-slot snapshot | **Good** |
| 43 | "Delete all done items" button | `QOL` | 4 items, 2 done -> removed 2 done (A, C), 2 open left (B, D) in one click | **Good** |
| 44 | Weekly auto-reset for a repeating list | `Customization`, `Notifications` | last reset Mon Dec 14 -> on Mon Dec 21 10:00: 2 ticks cleared, 3 texts kept, lastReset 2026-12-21 | **Good** |
| 45 | Template preview shows item counts before creating | `Onboarding` | 4 templates -> "To-do · 3 items", "Groceries · 4 items", "Packing · 4 items", "Cleaning · 4 items · 2 zones"; picker today shows names only | **Meh/Ok** |
| 46 | Copy saved-list progress as text ("4 of 9 done") | `Data`, `QOL` | 4 ticks of 9 -> copy text "4 of 9 done" (the view already shows "4/9 done") | **Meh/Ok** |
| 47 | Sort saved lists by name or by most complete | `Customization` | name [Alpha,Bills,Camp]; most complete [Bills,Camp,Alpha]; newest [Alpha,Camp,Bills]; small list, search already helps | **Meh/Ok** |
| 48 | Unlimited nested sub-items in simple checklists | `Look/Feel`, `QOL` | 5 levels -> 90 px indent, only 270 px for text at 360 px wide; crafting trees already cover deep hierarchies | **Worse** |
| 49 | Ticking an item deletes it right away | `Data`, `QOL` | tick Milk -> list 3 -> 2 items, text gone; no undo copy kept; auto-clear-all or manual delete is safer | **Worse** |
| 50 | Share a list as a link that carries its text | `Security`, `Data` | 20 items -> 985-char link; base64 decodes to plain text, so anyone with the link reads the list; rejected | **Worse** |

### 7. Saved lists — 50 prototypes (2 Brilliant, 9 Great, 27 Good, 10 Meh/Ok, 2 Worse)

| # | Prototype | Suffixes | Test result | Verdict |
|---|---|---|---|---|
| 1 | Tree saved lists: tick nodes and raw materials | `QOL`, `Accessibility/Ease of use` | toggle-clean on a tree node -> ok=false (items only); prototype node ticks -> Sword target 1/1, 1 of 1 top nodes | **Brilliant** |
| 2 | Add unchecked saved items back to the checklist (restock) | `Integration`, `QOL` | saved had Milk ticked; restock into list with Bread -> added 1 (Eggs), skipped 1 | **Brilliant** |
| 3 | Search saved lists by name or title | `QOL`, `Accessibility/Ease of use` | query "shop" -> 2 of 3 saved lists (Shopping, Shop returns) | **Great** |
| 4 | Progress bar and percentage on each saved list row | `QOL`, `Look/Feel` | clean tick 1 of 3 -> checkProgress 1/3 (33%) | **Great** |
| 5 | Tick a whole zone at once in the saved view | `QOL`, `Accessibility/Ease of use` | one zone click -> Kitchen 2/2 ticked, top total +1 | **Great** |
| 6 | Keyboard tick navigation in the clean view | `Accessibility/Ease of use` | ArrowDown x2 -> focus "Bread"; Space toggles twice -> 0 ticked | **Great** |
| 7 | Undo the last clean-view tick | `QOL` | toggle "Eggs" -> true, undo -> false | **Great** |
| 8 | Import saved lists from JSON with validation | `Data`, `Security` | 2 entries -> 1 imported (Shopping), 1 skipped (items not an array) | **Great** |
| 9 | Copy just the unchecked item names | `QOL`, `Integration`, `Data` | unchecked copied -> "Eggs, Bread" | **Great** |
| 10 | New checklist from a saved list keeps due dates | `QOL`, `Integration` | built-in strips due -> [,,]; prototype keeps [2026-12-24,,] | **Great** |
| 11 | Target date with days-left chip on saved lists | `Notifications`, `QOL` | target 2026-12-26 from 2026-12-21 -> "in 5 days" | **Great** |
| 12 | Sort saved lists by name, progress or newest | `QOL`, `Customization` | orders: name bca, progress acb, newest acb | **Good** |
| 13 | Filter saved lists by state (Not started / In progress / Done) | `QOL` | 0/2, 1/2, 2/2 -> Not started 1, In progress 1, Done 1 | **Good** |
| 14 | Pin a saved list to the top | `Customization`, `QOL` | Medicines pinned -> row order [Medicines, Shopping, Packing] | **Good** |
| 15 | Folders or groups for saved lists | `Customization`, `QOL` | camping: Tent, Stove · school: Exam notes | **Good** |
| 16 | Rename a saved list without touching its contents | `Customization`, `QOL` | name "Holiday food" · list title "Shopping" · items 3 unchanged | **Good** |
| 17 | Recently opened saved lists section | `QOL`, `Accessibility/Ease of use` | open order -> Recent: Packing, Shopping, Medicines | **Good** |
| 18 | Zone-level progress in the saved clean view | `QOL`, `Look/Feel` | Kitchen 1/2 · Bathroom 1/1 (clean view shows only the top total today) | **Good** |
| 19 | Hide ticked items toggle in the clean view | `Look/Feel`, `QOL` | 4 items, 2 ticked -> 2 shown (Eggs, Bread) | **Good** |
| 20 | Clear ticks for one zone only | `QOL` | reset Kitchen -> Kitchen 0/2, Bathroom 1/1 kept | **Good** |
| 21 | All-done banner with the final total | `Look/Feel`, `QOL` | 5 of 5 ticked -> checkProgress 100% -> "All done · 5/5" | **Good** |
| 22 | Jump to the next unchecked item | `Accessibility/Ease of use`, `QOL` | Milk ticked -> next unchecked is "Eggs" | **Good** |
| 23 | Export one saved list as Markdown with its ticks | `Data` | clean tick Milk -> "# Shopping / _Weekend_ / " | **Good** |
| 24 | Export all saved lists as one JSON file | `Data` | 2 saved lists -> 218 chars; format overlay-saved-lists v1 | **Good** |
| 25 | CSV of saved list tick states | `Data` | 3 rows, 3 columns; row 2 = "Shopping,Milk,yes" | **Good** |
| 26 | Send a saved list to Notes as a Markdown block | `Integration`, `Data` | checklistMarkdown -> text block 83 chars, starts "# Shopping" | **Good** |
| 27 | Merge two saved lists with duplicate items removed | `QOL`, `Data` | 4 + 3 items (2 shared) -> 5 items: Milk, Eggs, Bread, Jam, Tea | **Good** |
| 28 | Saved date and source shown on each saved list | `Data`, `QOL` | normalizeCheck drops savedAt/source -> prototype meta row "Shopping · 2026-12-21" (saved 2026-12-21) | **Good** |
| 29 | Lock a saved list against Clear all ticks and Delete | `Security` | locked delete -> "Unlock first."; after unlock -> ok=true | **Good** |
| 30 | Undo bar after deleting a saved list | `Data`, `Security` | delete Shopping -> 1 left; Undo -> 2 again [Shopping, Packing] | **Good** |
| 31 | Confirm before Clear all ticks | `Security`, `QOL` | Cancel -> still 1 tick; Confirm (clean-reset) -> 0 ticks | **Good** |
| 32 | Next list button when a saved list is finished | `QOL`, `Accessibility/Ease of use` | Shopping finished (1 of 3) -> Next: Packing | **Good** |
| 33 | Text size A- / A+ for the clean view | `Accessibility/Ease of use`, `Look/Feel`, `Customization` | A+ steps -> 115%, 132%, 140% (max 140%) | **Good** |
| 34 | Refresh a saved snapshot and keep the current ticks | `Data`, `QOL` | refresh after adding Jam -> kept 2 ticks; 2 items start unticked (Bread, Jam) | **Good** |
| 35 | Open a saved list from the command palette | `Integration`, `Accessibility/Ease of use` | palette entry "Saved list: Shopping" -> opens clean view (action clean-open) | **Good** |
| 36 | Tick saved items from a detached module window | `Integration`, `QOL` | module action toggle-clean -> cleanDone.a.i1 = true | **Good** |
| 37 | Save a saved list as a custom template | `Customization`, `Integration` | built-in templates 4 -> custom "Shopping" template with 3 items | **Good** |
| 38 | Search items inside the open saved list | `Accessibility/Ease of use`, `QOL` | query "milk" -> 3 of 6 items: Milk, Milk rolls, Milk chocolate | **Good** |
| 39 | Duplicate a saved list snapshot | `Data`, `QOL` | savedCopyName -> "Shopping copy"; clone keeps 3 items with a new id | **Meh/Ok** |
| 40 | Drag saved list rows to reorder them | `Look/Feel`, `QOL` | drag Medicines to top -> [Medicines, Shopping, Packing]; needs pointer + keyboard reorder pair | **Meh/Ok** |
| 41 | Tick toast with the number left | `Notifications`, `QOL` | after tick -> "Ticked: Milk — 2 left" | **Meh/Ok** |
| 42 | Compare two saved lists (item diff) | `Data`, `QOL` | +1 added (Tea), -1 removed (Eggs), 2 same | **Meh/Ok** |
| 43 | Duplicate-name warning when saving a copy | `QOL` | save-clean x3 from "Shopping" -> "Shopping", "Shopping copy", "Shopping copy 2" | **Meh/Ok** |
| 44 | Session note on a saved list ("Trip 2026") | `Customization` | session note shown under the title: "Shopping · Trip 2026" (stored beside cleanDone, list text untouched) | **Meh/Ok** |
| 45 | Saved lists count on the tab and bar | `Notifications`, `QOL` | 1 saved list -> tab title "Saved lists 1" / bar chip "Saved 1" | **Meh/Ok** |
| 46 | Most-used saved list in Stats | `Data`, `Integration` | tick tally -> top: Shopping (5 ticks), next Packing 1 | **Meh/Ok** |
| 47 | Delete all finished saved lists in one click | `QOL`, `Data` | 3 saved lists (2 finished) -> removed 2, kept Medicines; needs Undo | **Meh/Ok** |
| 48 | Share a saved list as a compact code | `Data`, `Integration` | code 158 chars -> round-trip "Shopping", 3 items | **Meh/Ok** |
| 49 | Reset ticks for every saved list at once | `Data`, `Security`, `QOL` | one press wipes 3 ticks across 2 lists with no undo; bad trade-off for a rare need | **Worse** |
| 50 | Auto-delete saved lists after 30 days | `Data`, `Security` | 45-day-old Shopping removed, Packing kept -> silent data loss for a list used once a year | **Worse** |

### 8. Notes — 50 prototypes (6 Brilliant, 13 Great, 21 Good, 7 Meh/Ok, 3 Worse)

| # | Prototype | Suffixes | Test result | Verdict |
|---|---|---|---|---|
| 1 | Search operator tag:boss | `QOL`, `Integration` | notes #boss, #food -> query "tag:boss" hits 1 of 2 (Boss Guide) | **Brilliant** |
| 2 | Heading outline panel in Big view | `Accessibility/Ease of use`, `QOL`, `Look/Feel` | 4 headings -> outline: Boss Guide / Wave 5 / Loot / Rare drops | **Brilliant** |
| 3 | Link checker lists broken wiki links | `Data`, `QOL` | 2 wiki links -> 1 broken: Missing Page | **Brilliant** |
| 4 | Create a reminder from the open note | `Integration`, `Notifications` | normalizeReminder -> "Boss Guide" due 2026-12-22 09:00 (not done) | **Brilliant** |
| 5 | Send note checklist lines to Checklist | `Integration`, `QOL` | 3 task lines -> bulk-add 3; tick state carried: Eggs done | **Brilliant** |
| 6 | Per-note version history (keep the last 5) | `Data`, `Security` | 6 edits -> keeps [v2, v3, v4, v5, v6]; restore v4 -> text back to v4 | **Brilliant** |
| 7 | Paste as plain text (Ctrl+Shift+V) | `Accessibility/Ease of use`, `QOL` | clipboard Markdown -> "Wave 5 \| Use the scanner at the gate (https://example.com)." | **Great** |
| 8 | New note from clipboard text button | `QOL`, `Integration` | clipboard 38 chars -> title "Boss timing", 1 text block (38 chars) | **Great** |
| 9 | Search operator folder:guides includes subfolders | `QOL` | folder:guides -> subtree [f1, f2] -> 2 of 3 notes | **Great** |
| 10 | Tag chip row above the note cards | `QOL`, `Customization` | tags -> chips: #boss 2, #food 1, #wave 1 | **Great** |
| 11 | Insert a table-of-contents block button | `QOL`, `Integration` | 3 headings -> TOC text block: "- [Boss Guide](#boss-guide) \| - [Wave 5](#wave-5) \| - [Loot](#loot)" | **Great** |
| 12 | Backlink context snippets | `QOL` | 1 backlink from "Wave notes"; snippet "[[Boss Guide]] for the 30% enrage." | **Great** |
| 13 | Copy note link button ([[Title]]) | `QOL`, `Integration` | clipboard <- "[[Boss Guide]]" (1 click in the editor header) | **Great** |
| 14 | YAML front matter option on Markdown export | `Data`, `Customization` | front matter adds 7 lines: --- \| title: Boss Guide \| tags: [boss] \| folder: f1 \| date: 2026-12-21 \| --- | **Great** |
| 15 | Export one note as a JSON file (blocks kept) | `Data` | note JSON 356 chars; keys format, version, note; blocks 1 | **Great** |
| 16 | Import Markdown text as a new note | `Data`, `Integration` | Markdown 40 chars -> note "Boss Guide", 1 block, heading moved to the title | **Great** |
| 17 | Bulk move selected notes to a folder | `QOL`, `Accessibility/Ease of use` | 2 selected notes -> folder f9; f1 keeps 1, f2 loses 1 | **Great** |
| 18 | Duplicate-note finder panel | `Data`, `QOL` | 3 notes (2 identical) -> exactDuplicateNotes finds 1 group of 2 | **Great** |
| 19 | Smart folders / saved searches | `Customization`, `QOL` | smart folder "Has images" -> 2 of 3; "Locked" -> 1 of 3 | **Great** |
| 20 | Saved "just now" indicator in the editor meta | `QOL`, `Look/Feel` | 2 s, 12 s, 125 s -> "Saved just now", "Saved 12 s ago", "Saved 2 min ago" | **Good** |
| 21 | Daily note button (open or create today's note) | `QOL`, `Onboarding` | existing today note -> opens n1; no note -> creates "2026-12-21" | **Good** |
| 22 | Search operators is:pinned and is:locked | `QOL` | is:pinned -> 2 of 3; is:locked -> 2 of 3; is:pinned is:locked -> 1 (C) | **Good** |
| 23 | Rename a tag across all notes | `Data`, `QOL` | #boss -> #enemy in 2 notes (3 places); tags now enemy \| enemy \| food | **Good** |
| 24 | Readability score in the editor meta | `QOL`, `Accessibility/Ease of use` | 15 words, 3 sentences -> Flesch 111.5 (Very easy) | **Good** |
| 25 | Reading time left from the cursor position | `QOL` | 80 words after the cursor -> 1 min left (whole note 450 words -> 3 min) | **Good** |
| 26 | Note aliases for wiki links | `Customization`, `Integration` | [[boss]] -> "Boss Guide" via alias "boss"; [[unknown]] -> not found | **Good** |
| 27 | Orphan notes list (no links in or out) | `QOL`, `Data` | 3 notes, 1 wiki link -> 1 orphan: Solo idea | **Good** |
| 28 | Numeric column totals for Markdown tables | `QOL`, `Data` | Qty column 2, 3, x -> total 5 (non-numbers skipped) | **Good** |
| 29 | Column alignment buttons rewrite the :---: row | `QOL`, `Look/Feel` | separator row -> renderMarkdown styles left, center, right (3 columns) | **Good** |
| 30 | Copy block as Markdown from the hover bar | `Data`, `QOL` | text block -> clipboard "Hello **x**" (11 chars) | **Good** |
| 31 | Append a Linked from backlink list to Markdown export | `Data`, `Integration` | Markdown export with 1 backlink -> adds "## Linked from" + "- Wave notes" (52 chars) | **Good** |
| 32 | Image width preset chips (25 / 50 / 100%) | `QOL`, `Look/Feel` | normalizeNoteBlock image widths -> 25%, 50%, 100% | **Good** |
| 33 | Total image size per note in the editor meta | `Data`, `QOL` | 2 media refs on one block -> humanSize: 1.5 KB, 2.1 MB | **Good** |
| 34 | Missing image placeholder with a Find file button | `Data`, `QOL` | 2 image blocks, 1 file loaded -> 1 placeholder (img_2) | **Good** |
| 35 | Click an image to zoom (lightbox) | `Accessibility/Ease of use`, `Look/Feel` | click cycle 100% -> 150% -> 200% (capped), click again stays 200% | **Good** |
| 36 | Keyboard reorder blocks: Alt+Up / Alt+Down | `Accessibility/Ease of use` | Alt+Up on block c -> [a, c, b]; OH.moveBlock only does top/bottom | **Good** |
| 37 | Folder page sort: Title / Updated / Created | `Customization`, `QOL` | Title -> [Alpha,Boss,Loot]; Updated -> [Loot,Boss,Alpha] | **Good** |
| 38 | Reading time total for a folder | `QOL`, `Data` | 2 notes, 12 words -> "Guides: 2 notes · 12 words · 1 min read" | **Good** |
| 39 | Merge one note into another | `Data`, `QOL` | 2 + 1 blocks -> merged note has 3 blocks with a fresh id on the pasted block | **Good** |
| 40 | Split a note at the cursor into a new note | `QOL`, `Data` | cursor before block 3 -> first note 2 blocks, second note 1 block (c) | **Good** |
| 41 | Snippet expansion: ;date, ;time, ;today | `QOL` | "Lab ;today at ;time" -> "Lab 2026-12-21 at 07:45"; short words stay literal | **Meh/Ok** |
| 42 | Top words in the open note | `QOL` | wave x3, scanner x2, boss x1 | **Meh/Ok** |
| 43 | Sort Markdown table rows A-Z by column | `QOL` | Name column -> [Axe, Rope, Stove] | **Meh/Ok** |
| 44 | Auto-numbered headings (1, 1.1, 1.2) | `Look/Feel`, `Customization` | 1 Boss Guide / 1.1 Wave 5 / 1.2 Loot / 1.2.1 Rare drops | **Meh/Ok** |
| 45 | Export reminder after 7 days without an export | `Notifications`, `Data` | last export 8 days ago -> reminder due=true | **Meh/Ok** |
| 46 | Review date tag (review: 2026-12-24) with due count | `Notifications`, `QOL` | 3 review dates -> 1 due, 2 later; card chip "Review due" | **Meh/Ok** |
| 47 | Reading progress bar in Big view | `Look/Feel` | scroll 200 of 400 px -> 50%; end -> 100% | **Meh/Ok** |
| 48 | Link preview cards for web links (fetch title and image) | `Integration`, `Security`, `Performance` | 2 web links would each need a network fetch (offline app, slow, leaks opened links); rejected as done | **Worse** |
| 49 | AI summary button for the open note | `Integration`, `Security` | note 2400 chars would leave the device to a cloud AI; no engine or key in the app; rejected as done | **Worse** |
| 50 | Live spell-check underlines in the editor | `Accessibility/Ease of use`, `Performance` | needs a dictionary engine (not in the app); toy 2-word dict flags 1 of 3 words; rejected as done | **Worse** |

### 9. Study — 50 prototypes (2 Brilliant, 14 Great, 31 Good, 1 Meh/Ok, 2 Worse)

| # | Prototype | Suffixes | Test result | Verdict |
|---|---|---|---|---|
| 1 | Turn a Pomodoro plan into timers | `Integration`, `QOL` | 4×25m plan -> 4 timers "Focus 1/4"…"Focus 4/4" at 1500000 ms; breaks stay in the plan (4 timers, not 7) | **Brilliant** |
| 2 | Weighted grade: "What do I need on the final?" calculator | `QOL` | 80 at weight 50 + final at weight 50: target 85 -> need 90 on the final; target 95 -> need 110 ("not possible, max 100") | **Brilliant** |
| 3 | Save a flashcard deck to Notes as a Markdown list | `Integration`, `Data`, `QOL` | 2 cards + 1 skipped -> 2 lines starting "- **What is the scanner for?** — Finding weak points" (79 chars) | **Great** |
| 4 | Warn when a deck is cut at the 300-card limit | `QOL`, `Accessibility/Ease of use` | 350 lines -> 300 cards kept, 50 dropped; idea shows "Only the first 300 cards are kept; 50 lines were dropped." | **Great** |
| 5 | Keep the last deck between app restarts | `Data`, `QOL` | 3 cards saved (119 bytes) -> reload gives 3 cards; broken JSON -> null (no crash). Current hint says "This deck is not saved." | **Great** |
| 6 | Re-queue "Again" cards at the end of the same deck run | `QOL`, `Accessibility/Ease of use` | "A" rated Again -> next is B, order [B, C, A]; B and C rated Good -> A comes back last; run ends after A | **Great** |
| 7 | Long break after the last cycle | `Customization`, `QOL` | 4×25m with 5m breaks + 15m long break after cycle 4 -> 130m, ends 11:10 (current plan: 115m, ends 10:55) | **Great** |
| 8 | Study time log: merge subjects that differ only by case or spaces | `QOL`, `Data` | "Math" 30 + " math " 30 + "Math" 30 + Biology 45 -> merged: Math 90m (75%), Biology 45m (25%); current studyLog gives 3 subjects (Math 60, math 30, Biology 45) | **Great** |
| 9 | Study time log: import Stopwatch sessions | `Integration`, `Data` | 25m Study + 15m Math + 10m unlabeled -> studyLog: "50m total · 3 subjects · top: Study"; rows: Study 25m (50%), Math 15m (30%), Focus 10m (20%) | **Great** |
| 10 | Weighted grade: drop the lowest score option | `QOL`, `Customization` | 60/80/100 at 20/30/50 -> 86% (B); drop the 60 -> 92.5% (A), weights rescaled to 80% | **Great** |
| 11 | Habit streak: one-click "Done today" | `QOL`, `Accessibility/Ease of use` | 5-day run with today 2026-12-18 open -> "Done today" adds one date, current streak 5 -> 6; a second click adds nothing | **Great** |
| 12 | Formula lookup: fill the formula with its sample values | `Integration`, `QOL` | circle r=2 -> "pi * 2^2" = 12.57; density -> "10 / 2" = 5; one click fills the formula, no manual letter swapping | **Great** |
| 13 | Citation: "et al." for in-text citations with three or more authors | `QOL`, `Data` | 3 authors -> "(Doe et al., 2024)"; 2 authors -> "(Doe, 2024)"; current in-text is "(Doe, 2024)" and reference "Doe, J. J. A. (2024). Study. Overlay Press." ("J. J. A." initials) | **Great** |
| 14 | Backup doctor: compare backup counts with the current library | `Data`, `Security` | backup 2 notes / 4 timers vs current 5 notes / 3 timers -> "notes -3, timers +1 before restore"; current doctor shows counts only | **Great** |
| 15 | Monthly budget: "left per day" for the rest of the month | `QOL` | left 280.00 over 10 days -> 28.00/day; over budget (left -200.00) -> 0.00/day and "Over by 200.00" | **Great** |
| 16 | Study tab: filter box to find a tool by name or summary | `Accessibility/Ease of use`, `QOL` | "cit" -> Citation formatter; "conv" -> Unit converter; "zzz" -> 0 of 11 tools; empty query -> all 11 tools in the nav | **Great** |
| 17 | Reverse a flashcard deck (swap front and back) | `QOL`, `Accessibility/Ease of use` | 2 cards -> first card front "Finding weak points", back "What is the scanner for?"; later cards follow in the original order | **Good** |
| 18 | Shuffle a flashcard deck with a repeatable seed | `QOL`, `Customization` | 6 cards, seed 7 -> [E, B, C, D, F, A] twice; seed 9 -> [D, F, C, A, E, B]; all 6 cards kept | **Good** |
| 19 | Import flashcards from CSV (quoted fields, comma safe) | `Data`, `Integration` | CSV header + 2 data rows -> 2 cards; quoted comma kept: "What is the scanner, really?" -> "Finding weak points" | **Good** |
| 20 | Deck summary with counts per rating at the end | `QOL`, `Look/Feel` | 6 ratings -> "6 cards · 2 Again · 1 Hard · 2 Good · 1 Easy"; end screen currently shows only "Reviewed 6 times · 2 cards marked again." | **Good** |
| 21 | Deck progress bar and card counter | `Look/Feel`, `Accessibility/Ease of use` | 3 of 10 cards -> "[###-------] 30%" next to "Card 4 of 10"; 10 of 10 -> "[##########] 100%" | **Good** |
| 22 | Keyboard shortcuts for flashcards (Space, 1-4) | `Accessibility/Ease of use`, `QOL` | front shown: Space/Enter -> show answer; back shown: 1-4 -> Again/Hard/Good/Easy; other keys ignored | **Good** |
| 23 | Skip breaks (back-to-back focus blocks) | `Customization`, `QOL` | 4×25m back-to-back -> 100m, ends 10:40; saves 15m of breaks vs the current plan (115m, ends 10:55) | **Good** |
| 24 | Next-day marker when a plan crosses midnight | `Accessibility/Ease of use`, `QOL` | 23:30 + 3 cycles -> "00:55 (+1 day)"; 09:00 -> "10:25" (no tag). Current output shows only "ends 00:55" | **Good** |
| 25 | Pomodoro presets (Classic, Deep Work, Quick Sprint) | `Customization`, `Onboarding` | Classic 115m/ends 10:55 · Deep Work 170m/ends 11:50 · Quick Sprint 69m/ends 10:09 | **Good** |
| 26 | Study time log: daily goal with progress percent | `QOL`, `Customization` | 135m studied vs a 120m goal -> "Goal 120m · 135m done · 113% (+15m over)"; 45m would show 38% and "75m left" | **Good** |
| 27 | Weighted grade: GPA-style points beside the letter | `QOL`, `Onboarding` | 85% (B) -> 3.0 GPA points · 92% (A) -> 3.7 · 66% (D) -> 1.0; reads weightedGrade 85% and adds a points row | **Good** |
| 28 | Weighted grade: show what each row adds to the final mark | `QOL`, `Look/Feel` | Homework 80×50% = +40.0 points, Exam 90×50% = +45.0 points -> total 85 (matches weightedGrade 85%) | **Good** |
| 29 | Habit streak: weekly target (for example, 3 days a week) | `Customization`, `QOL` | week Mon 14 … Sun 20 Dec: marks on 14, 16, 18 -> "Met 3/3"; target 5 -> "2 short (3/5)"; 8 Dec is outside the week and ignored | **Good** |
| 30 | Habit streak: sort habits by current streak | `QOL`, `Look/Feel` | Chemistry 1, Reading 5, Math 2 -> sorted "Reading 5 · Math 2 · Chemistry 1" (current order stays as typed) | **Good** |
| 31 | Habit streak: "last done" age and a keep-it-going hint | `QOL` | last done yesterday (1 day ago) -> streak still 3, hint "Mark today to keep 3 days"; last done 2 days ago -> streak 0 | **Good** |
| 32 | Formula lookup: typo-tolerant search | `Accessibility/Ease of use` | "rectangel" -> 1 hit (Area of a rectangle); "densty" -> 1 hit (Density); "area" still gives 3; current search finds 0 for the typos | **Good** |
| 33 | Formula lookup: add Pythagorean, quadratic and simple-interest formulas | `QOL`, `Onboarding` | 8 -> 11 formulas: Pythagorean theorem=5 · Quadratic root=2 · Simple interest=100; quadratic second root (-b - sqrt)/2a = 1 | **Good** |
| 34 | Citation: clean DOI links and label them | `Data`, `QOL` | "doi:10.1000/xyz" -> "https://doi.org/10.1000/xyz"; APA ref now ends "Overlay Press. https://doi.org/10.1000/xyz." (current keeps "doi:10.1000/xyz.") | **Good** |
| 35 | Citation: Chicago style option | `Customization` | Chicago bibliography -> "Doe, Jane. 2024. "Study habits that stick." Overlay Press."; current style picker offers only APA 7 and MLA 9 | **Good** |
| 36 | Citation: copy the reference and the in-text citation as one block | `Integration`, `QOL` | Copy both -> 2 lines (94 chars): "Doe, J. (2024). Study habits that stick. Overlay Press. https://example.com/study." / "(Doe, 2024)" | **Good** |
| 37 | Citation: list missing fields before you copy | `Onboarding`, `Accessibility/Ease of use` | author + title only -> missing: year (shows n.d.), source, url / DOI; 2 of 5 fields filled; reference becomes "Doe, J. (n.d.). Study habits." | **Good** |
| 38 | Backup doctor: flag duplicate ids inside the backup | `Data`, `Security` | duplicate ids n1 (notes) and t1 (timers) -> "2 duplicate ids: n1, t1"; current Backup doctor warnings: none | **Good** |
| 39 | Backup doctor: warn about a newer backup version | `Security`, `Data` | backup v2 on app v1 -> "Backup version 2 is newer than this app (v1). Some fields may be lost."; current warnings list: none | **Good** |
| 40 | Backup doctor: warn about a backup over the 8 MB import limit | `Performance`, `Data` | backup 9.0 MB vs limit 8.0 MB -> "This backup is 9.0 MB; the import limit is 8.0 MB. Import may fail."; a 1.5 KB backup (1.5 KB) gives no warning | **Good** |
| 41 | Unit converter: add time units (seconds, minutes, hours, days) | `QOL` | time table s/min/h/day -> 2 h = 7200 s, 90 min = 1.5 h, 1 day = 86400 s; current convertUnit("time", …) returns null | **Good** |
| 42 | Unit converter: show the temperature conversion step | `Onboarding`, `QOL` | "100°C × 9/5 + 32 = 212°F · 32°F − 32 × 5/9 = 0°C"; current runModule prints only the result ("100 C = 212 F") | **Good** |
| 43 | Unit converter: swap units button | `Accessibility/Ease of use`, `QOL` | 5 km -> 3.106856 mi -> Swap -> 5 km; 2 kg -> 4.409 lb; one click flips from/to and keeps the value | **Good** |
| 44 | Monthly budget: flag a category over half of income | `Look/Feel`, `QOL` | Rent 900 of 1500 = 60% -> flagged "over half of income"; Food 300 = 20% not flagged; rows stay sorted big first (Rent, Food) | **Good** |
| 45 | Text tools: exam answer character counter with "left" budget | `QOL` | 420 chars with a 500 limit -> "420 / 500 characters · 80 left"; 530 chars -> "530 / 500 characters · 30 over" | **Good** |
| 46 | Ambient focus noise: remember the last noise and volume | `Customization`, `Data` | pink at 0.35 saved -> reload {kind:"pink",volume:35}; bad JSON -> default white 25; noise currently resets every visit | **Good** |
| 47 | Ambient focus noise: sleep timer that stops the noise | `QOL` | 30 min sleep timer -> "Stop noise in 30:00", noise stays on at 29:00 left (1:00), stops at 0:00 | **Good** |
| 48 | Weighted grade: name the missing weight to reach 100% | `Accessibility/Ease of use` | weights 50 + 30 -> current warning "Weights add up to 80%, not 100%. The result is scaled." · plain hint "Add 20% more weight to reach 100%" | **Meh/Ok** |
| 49 | Study tools locked until a daily streak is met | `Accessibility/Ease of use`, `Onboarding` | streak 0 with a 3-day gate -> 11 of 11 tools locked, including Unit converter and Citation formatter; blocks study help behind a habit game | **Worse** |
| 50 | Voice input for every Study tool | `Accessibility/Ease of use`, `Security` | no speech engine in Node or Electron-offscreen; voice input needs a mic permission, a speech model and a privacy rule, so it is rejected now | **Worse** |

### 10. Sound — 50 prototypes (1 Brilliant, 2 Great, 36 Good, 8 Meh/Ok, 3 Worse)

| # | Prototype | Suffixes | Test result | Verdict |
|---|---|---|---|---|
| 1 | Timed Do Not Disturb (30 min or 1 hour) with auto-resume | `Notifications`, `Customization` | DND for 30 min: "DND ends in 1 min" at 29:00, auto-off at 30:00; dndLeft at 29 min = 60000 ms, at 31 min = 0 | **Brilliant** |
| 2 | Master volume slider for all alert sounds | `Customization`, `QOL` | 50% -> mild 0.055, alert 0.085, red 0.13 (was 0.11 / 0.17 / 0.26); 0% -> all 0 (silent); 100% -> unchanged | **Great** |
| 3 | Separate alert sound length per kind | `Customization`, `Notifications` | timer 30 s, alarm 60 s, reminder 15 s -> 30000 / 60000 / 15000 ms; current app uses one 60 s length for all three kinds | **Great** |
| 4 | Per-kind volume (timer, alarm, reminder) | `Customization` | mild base 0.11 at volumes 60 / 100 / 40% -> timer 0.066, alarm 0.11, reminder 0.044; red reminder 0.26 -> 0.104 | **Good** |
| 5 | Fade the sound out in the last 2 seconds | `Look/Feel`, `QOL` | 8 s alert at mild gain 0.11 -> 0.11 at 6 s, 0.055 at 7 s, 0 at 8 s (2 s linear fade); current sound cuts off hard at 0 | **Good** |
| 6 | Gentle ramp-up at the start of an alert | `Look/Feel`, `QOL` | RED gain 0.26 ramps 0.065 -> 0.1625 -> 0.26 over 3 s (starts at 25%); current sound starts at full gain | **Good** |
| 7 | Night volume cap between 22:00 and 07:00 | `Customization`, `Notifications` | 23:00 RED -> 0.104 (40% cap), 12:00 -> 0.26, 06:59 -> 0.104, 07:00 -> 0.26 | **Good** |
| 8 | Test button for the chosen alert sound | `Accessibility/Ease of use`, `QOL` | default -> [E5, A5, E5] sine 0.22s; custom "Beep" -> [C5, G5] square 0.3s; unknown id -> Standard | **Good** |
| 9 | Test buttons for the hover tick and the click tick | `Accessibility/Ease of use`, `QOL` | hover tick: 1160–1460 Hz, gain 0.014–0.026, 0.03–0.048 s · click tick: 610–760 Hz, gain 0.028–0.042, 0.045–0.06 s (read from app-alerts.js) | **Good** |
| 10 | Delete notice names the items that fell back to Standard | `Accessibility/Ease of use`, `QOL` | "Beep" deleted -> timer sound reset to "default"; 2 timers with sound "c1" fall back to Standard; notice "Tone deleted. 2 timers now use Standard." | **Good** |
| 11 | "Default sound" option shows the real tone name | `Accessibility/Ease of use`, `Onboarding` | Timer sound picker -> "Default sound (Chime)"; Reminder picker -> "Default sound (Standard)"; current label is just "Default sound" | **Good** |
| 12 | Alert sound length presets (15 / 30 / 60 / 120 s) | `QOL`, `Accessibility/Ease of use` | chips 15 / 30 / 60 / 120 s fill the field in one click; a typed 45 s keeps Custom; all values stay inside 5–600 s | **Good** |
| 13 | Visual countdown of the remaining alert sound | `Look/Feel`, `Notifications` | remaining sound length -> "Sound stops in 0:45" at 45 s, "1:00" at the start, "0:00" at the end; text like the timer ring line | **Good** |
| 14 | Replay sound button on the alert card | `QOL`, `Notifications` | 5 s into a 20 s alert -> Replay keeps the same 15 s left, stops the old loop (token 2), new stop time = now + 15000 ms (1020000) | **Good** |
| 15 | Silence duration choices (15 min / 1 h / 4 h) | `Customization`, `Notifications` | 15 min / 1 h / 4 h choices -> +900000 / +3600000 / +14400000 ms; label "4 h" (current silenceMinutesText caps any value >= 60 min at "60 min") | **Good** |
| 16 | Separate sound for the fade-countdown lead and the final alert | `Notifications`, `Customization` | lead phase -> tick at gain 0.12; final ring -> default at gain 0.26; both phases use one sound today | **Good** |
| 17 | Warn before silencing a kind with running timers | `Notifications`, `QOL` | 2 running timers + Silence timer -> "Mute timers for 1 hour? 2 timers are running and will not ring."; 0 running timers -> plain "Mute timers for 1 hour?" | **Good** |
| 18 | Quiet hours end time beside the silence buttons | `Notifications`, `Accessibility/Ease of use` | 23:30 in quiet hours 22:00–07:00 -> "Quiet hours end at 07:00 (7h 30m left)"; 12:00 -> no note; shown next to the silence buttons | **Good** |
| 19 | RED ALERT still rings when its kind is silenced | `Notifications`, `Customization` | timer silenced at t=500: mild timer muted -> false, alert -> false, RED timer -> true (override); other kinds unchanged | **Good** |
| 20 | Send a test desktop notification | `Notifications`, `Accessibility/Ease of use` | permission "default" -> "Allow notifications first." (0 sent); "granted" -> 1 silent test notification, status "Test notification sent." | **Good** |
| 21 | Notification body carries the alert tag and timer length | `Notifications`, `QOL` | note "Pasta is ready", 5 min timer, tags [timer, study, timer] -> "Pasta is ready · 5 min · timer + study" (duplicate tag removed) | **Good** |
| 22 | Clicking a desktop notification brings the overlay back | `Notifications`, `Integration` | notification click -> overlay.restore() called 1 time; the overlay comes back from the tray instead of staying hidden | **Good** |
| 23 | Desktop notification only when the overlay is hidden | `Notifications`, `QOL` | overlay visible -> 0 desktop notifications (in-app card only); overlay hidden -> 1 notification; avoids saying the same thing twice | **Good** |
| 24 | Inline play button beside each sound picker | `Accessibility/Ease of use`, `QOL` | play button next to the Timer sound picker -> "Chime: C5 E5 G5 C6 (0.3s)"; Reminder picker -> "Pulse: A4 rest A4 rest A4 rest (0.14s)"; hear a tone without changing the pick | **Good** |
| 25 | Filter the sound pickers when the list is long | `Accessibility/Ease of use`, `QOL` | 6 sounds: "beep" -> 2 (Lo-fi beep, Loud beep); "fi" -> 1; empty -> 6; keeps the picker short with 20 custom tones | **Good** |
| 26 | Rename a saved tone from the Sound list | `Customization`, `QOL` | " My Beep " -> "My Beep"; 30 chars -> cut to 24; empty -> "Add a name."; list length stays 1 | **Good** |
| 27 | Duplicate a saved tone | `QOL`, `Customization` | Beep -> "Beep copy" at the top, new id, same 2 notes / 0.2 s / square wave; original stays; 1 -> 2 tones | **Good** |
| 28 | Keyboard shortcut to toggle Do Not Disturb | `Accessibility/Ease of use`, `Notifications` | Ctrl+Alt+D outside a field -> toggle-dnd; while typing -> ignored; Ctrl+Alt+M -> unchanged; the bell button has no hotkey today | **Good** |
| 29 | Set one tone for all alert kinds | `QOL`, `Accessibility/Ease of use` | Set Chime for all -> timer and reminder pickers both "chime" in 1 click; unknown tone id rejected; 1 pick instead of 2 | **Good** |
| 30 | Export a small sound-settings pack | `Data`, `Customization` | sound pack -> 212 chars JSON; alert "chime", 1 custom tone, hover off, length 45 s; round-trip equal=true | **Good** |
| 31 | Reset all sound settings to defaults | `Customization`, `Data` | changed alert/reminder, hover/click off, length 15 s and 1 tone -> Reset restores {"alert":"default","reminder":"default","custom":[],"hover":true,"click":true,"alertSeconds":60} | **Good** |
| 32 | Volume slider for the hover and click ticks | `Customization`, `QOL` | ticks at 50% -> hover gain 0.007–0.013, click gain 0.014–0.021 (was 0.014–0.026 and 0.028–0.042); alert sounds unchanged | **Good** |
| 33 | Hover ticks only on main controls | `Look/Feel`, `QOL` | tab + slider -> silent; .btn + .switch -> tick (2 of 4 targets); fewer tiny ticks while scanning tabs and sliders | **Good** |
| 34 | Different tick pitch for on and off | `Look/Feel`, `QOL` | switch on -> 900 Hz tick, off -> 600 Hz tick (300 Hz apart); current tick uses the same random 610–760 Hz for both | **Good** |
| 35 | Shortcut to mute interface ticks only | `Customization`, `Accessibility/Ease of use` | Ctrl+Alt+T -> hover/click off while alert "chime" and reminder "default" stay; press again -> both ticks on | **Good** |
| 36 | Sound diagnostics line | `Data`, `Onboarding` | diagnostics line -> "Audio: running · 4 built-in · 2 custom · muted: reminder · length 60s"; 1 line for bug reports and the Help card | **Good** |
| 37 | Show a hint when the device has no sound engine | `Accessibility/Ease of use` | missing AudioContext -> "Sound is not available on this device. Alerts still show on screen." (no crash); normal device -> ok=true, no message | **Good** |
| 38 | Remember the master mute across restarts | `Customization`, `Data` | Mute all saved ("1") -> RED gain 0.26 becomes 0; after a restart the flag still reads "1"; unmute -> 0.26 again | **Good** |
| 39 | Sound theme packs (Soft / SCP) | `Customization`, `Look/Feel` | pack "SCP" -> Timers/Alarms "Alarm", Reminders "Pulse"; pack "Soft" -> "Standard" / "Chime"; 1 click instead of 2 pickers | **Good** |
| 40 | Fixed 3-second preview instead of a full looping tone | `QOL` | 3 s preview: fast 8-note loop 1.21 s -> 2.5 loops; slow loop 2.81 s -> 1.1 loops; a fixed 3 s covers both | **Meh/Ok** |
| 41 | Live silence countdown with seconds under 2 minutes | `Look/Feel`, `Accessibility/Ease of use` | 58 min left -> "58 min"; 1:30 left -> "1:30"; 45 s left -> "0:45"; current buttons only say "60 min" / "1 min" | **Meh/Ok** |
| 42 | Blocked-notification message shows where to allow them | `Onboarding`, `Notifications` | denied -> "Desktop notifications: Blocked. Allow them in Windows Settings → System → Notifications → Overlay."; granted -> "Desktop notifications: Allowed."; default -> "Desktop notifications: Not asked yet." | **Meh/Ok** |
| 43 | Collapse the sound picker behind a toggle | `Look/Feel`, `QOL` | toggle "Pick a sound" off -> 1 row per new item instead of 2; on -> 2 rows; shorter form for the common case, 1 extra click to pick a tone | **Meh/Ok** |
| 44 | One-line summary of the chosen tones | `Onboarding`, `Accessibility/Ease of use` | summary line -> "Timers: Chime · Alarms: Chime · Reminders: Standard"; shows at a glance that timers and alarms share Chime | **Meh/Ok** |
| 45 | Hover ticks stay quiet while a RED alert rings | `QOL`, `Notifications` | RED alert ringing -> hover ticks skipped; mild alert or no alert -> ticks play as usual; keeps the alert the loudest thing | **Meh/Ok** |
| 46 | Warn when the alert sound is shorter than the fade lead | `Accessibility/Ease of use`, `Notifications` | length 5 s with a 30 s fade lead -> "Alert sound (5s) is shorter than the 30s fade-in lead."; length 60 s -> no warning | **Meh/Ok** |
| 47 | Random tone for each alert | `Look/Feel`, `Notifications` | 4 alerts with seed 42 -> [chime, default, pulse, default] (3 different tones); each alert sounds different, so the tone is less recognisable | **Meh/Ok** |
| 48 | Alerts keep ringing until a stop code is typed | `Notifications`, `Security` | alert rings through 2 wrong entries ("STPO", "stop") and ends only on exact "STOP" after 3 tries; hostile when a user just wants silence | **Worse** |
| 49 | Duck other apps while an alert plays | `Integration`, `Performance` | no OS audio-session or ducking API in Node or the Electron renderer (navigator.audioSession absent); needs a native Windows audio module the app does not have | **Worse** |
| 50 | Speak the alert note aloud | `Accessibility/Ease of use`, `Notifications` | no speechSynthesis voice in the test runtime; needs a voice engine, a per-language voice pick and a rule so private notes never go to a cloud voice; rejected for now | **Worse** |

### 11. Tones — 50 prototypes (1 Brilliant, 6 Great, 33 Good, 5 Meh/Ok, 5 Worse)

| # | Prototype | Suffixes | Test result | Verdict |
|---|---|---|---|---|
| 1 | Edit a saved tone back into the editor | `Customization`, `QOL` | load "Beep" -> editor shows 8 notes, 0.32 s, square; Save updates id c1 in place, list stays 2 tones (today tones can only be played or deleted) | **Brilliant** |
| 2 | Change the tone length (4 / 8 / 12 steps) | `Customization`, `QOL` | 4 -> [C5, E5, G5, C6]; 8 -> unchanged; 12 -> adds 4 rests (current editor is fixed at 8 note boxes) | **Great** |
| 3 | Save a tone and set it as the timer sound in one click | `Integration`, `QOL` | saved "Ping" -> timer sound = c2, reminder stays "default", 1 tone stored; 1 click instead of Save then pick it in Sound | **Great** |
| 4 | Tempo slider (80–500 ms per note) | `Customization`, `QOL` | 8-note loop at 80 / 200 / 500 ms -> 0.64 / 1.6 / 4 s (no loop gap); current picker has only Fast 120 ms, Med 200 ms, Slow 320 ms | **Great** |
| 5 | Warn when the 21st tone pushes one out | `Accessibility/Ease of use`, `Data` | 20 saved tones + 1 new -> kept 20; dropped "Tone 20"; notice "Tone limit 20 reached. "Tone 20" was removed." (current code slices 0..20 with no message) | **Great** |
| 6 | Confirm before deleting a tone that is in use | `Data`, `QOL` | prompt "Beep is used by 2 timers, 1 alarm, 1 reminder, the timer sound. Delete it?" -> confirm first; 0 uses -> delete at once | **Great** |
| 7 | Refuse to save a tone that is all rests | `Accessibility/Ease of use`, `Security` | 8 rests -> "Add at least one note; the tone is silent."; 1 note + 7 rests -> ok; the editor saves a silent tone today without a warning | **Great** |
| 8 | Trim trailing rests before saving | `QOL`, `Accessibility/Ease of use` | 8 steps with 4 trailing rests -> 4 notes, loop 1.85 s -> 1.05 s at 0.2 s/step; all-rest -> 1 rest; middle rest kept [C5, rest, E5] | **Good** |
| 9 | Insert a rest in the middle of a tone | `QOL` | [C5, E5, G5] insert after step 1 -> [C5, rest, E5, G5]; 3 -> 4 steps with a pause between notes | **Good** |
| 10 | Move a note up or down inside the tone | `Accessibility/Ease of use`, `QOL` | [C5, E5, G5] move step 3 to first -> [G5, C5, E5]; same 3 notes, new order, 2 arrow-button clicks | **Good** |
| 11 | Double a step to repeat a note | `QOL`, `Customization` | [C5, E5] double step 1 -> [C5, C5, E5]; loop grows 0.65 s -> 0.85 s at 0.2 s per step (with the 0.25 s gap) | **Good** |
| 12 | Show the loop length and step count under the editor | `Onboarding`, `Look/Feel` | 8 steps @0.2 s -> 1.85 s (1.6 s notes + 0.25 s gap); 5 notes -> 1.25 s; Standard 3 notes @0.22 s -> 0.91 s | **Good** |
| 13 | Preview a tone with the real alert volume and speed | `QOL`, `Notifications` | 8-step 0.2 s tone as a RED timer -> step 0.124 s, gain 0.26, loop 0.992 s; Standard as mild -> loop 0.66 s | **Good** |
| 14 | Stop button for a playing preview | `Accessibility/Ease of use`, `QOL` | 8 queued notes -> Stop bumps the sound token 1 -> 2; all 8 pending notes are skipped (0 play); playMelody already has this token guard | **Good** |
| 15 | Preset starting points in the tone editor | `Onboarding`, `Customization` | Chime -> [C5, E5, G5, C6, rest, rest, rest, rest]; Siren -> [A5, C6, A5, C6, rest, rest, rest, rest]; 3 starting points, all padded to the 8-step editor | **Good** |
| 16 | Duplicate-name check when saving a tone | `Accessibility/Ease of use` | "Beep" is taken -> suggest "Beep 2"; "Beep 2" is free -> kept; "My tone" -> unchanged; built-ins count as taken | **Good** |
| 17 | Rename a saved tone with name checks | `Customization`, `QOL` | " My Beep " -> "My Beep"; 30 chars -> cut to 24; blank -> "Add a name." | **Good** |
| 18 | Duplicate a saved tone (Tones list) | `QOL`, `Customization` | 2 tones, duplicate "Beep" -> "Beep copy" at top with id c3; list 2 -> 3; original untouched | **Good** |
| 19 | Export a tone as a share code | `Data`, `Integration` | "Beep" -> share code 143 chars ("eyJ2IjoxLCJuYW1lIjoiQmVlcCIs…"); decode gives the same 8 notes, 0.2 s, square | **Good** |
| 20 | Import a tone from a share code | `Data`, `Integration` | valid code -> tone "Beep" with 2 notes, 0.2 s, square; garbage -> "Not a tone code." (no crash) | **Good** |
| 21 | Export all saved tones as one JSON file | `Data`, `Integration` | 4 saved tones -> 332 chars JSON with format "overlay-tones", version 1, names [Beep, Ping, Zap, Soft] | **Good** |
| 22 | Import tones from JSON with the 20-tone cap | `Data`, `Security` | 28 entries (25 valid, 3 bad) -> 25 valid, kept 20 (cap 20), 3 skipped, 5 dropped by the cap; no throw | **Good** |
| 23 | Reject an unsafe tone payload | `Security`, `Data` | bad id -> new safe id (15 chars, no slashes); name cut to 21 chars -> "<img src=x onerror=1>"; notes [C5, null, Z9, -5, 999999] -> [C5, rest, rest, 20, 20000]; speed 100 -> 1; wave "evil" -> sine | **Good** |
| 24 | Transpose a tone up or down an octave | `Customization`, `QOL` | up: C5→C6, E4→E5, C6 stays C6 (no C7 in NOTE_KEYS), rest stays -> [C6, E5, rest, C6]; down: C5→C4, C6→C5, E4 stays E4 -> [C4, E4, rest, C5] | **Good** |
| 25 | Allow sharp and flat notes (C#5, Bb4) | `Customization` | C#5 accepted -> 554.36 Hz (+1 semitone from 523.25); current normalizeCustomSound turns "C#5" into "rest" (naturals C4–C6 only) | **Good** |
| 26 | Chord step (two notes at once) | `Customization`, `Look/Feel` | step [C5, E5] -> 523.25 Hz + 659.25 Hz at the same offset (sum 1182.5); 8 steps still fit; playMelody would call playNote twice at one index | **Good** |
| 27 | Loudness slider per saved tone | `Customization` | tone gain 1.5 -> mild 0.165, RED 0.39 clamped to 0.3; gain 1 -> mild 0.11; 1 stored number per custom tone | **Good** |
| 28 | Soft attack and release on each note | `Look/Feel`, `QOL` | note 0.2 s with 30 ms attack / 50 ms release: gain 0 at 0, 0.5 at 15 ms, 1 at 100 ms, 0.5 at 175 ms, 0 at 200 ms; playNote now ramps in 15 ms and fades at the end | **Good** |
| 29 | Vibrato option for warm tones | `Customization`, `Look/Feel` | C5 523.25 Hz + 8-cent vibrato at 5.5 Hz: at 50 ms -> 525.64 Hz (+2.39 Hz); peak +2.42 Hz | **Good** |
| 30 | Small waveform preview beside the type picker | `Look/Feel`, `Onboarding` | 4 samples per shape -> sine 0.707,0.707,-0.707,-0.707 · square 1,1,-1,-1 · triangle 0.5,0.5,-0.5,-0.5 · saw -0.75,-0.25,0.25,0.75; 16-point polyline = 1 tiny SVG | **Good** |
| 31 | List built-in tones beside custom ones with a label | `Onboarding`, `Look/Feel` | list = 4 built-in (Standard, Chime, Pulse, Alarm) + 2 custom -> 6 rows with a "Built-in" / "Custom" label; current Saved tones lists custom only | **Good** |
| 32 | Undo a deleted tone for 10 seconds | `QOL`, `Data` | delete "Beep" -> Undo at 5 s restores it at index 0 ([Beep, Ping]); Undo at 20 s (past 10 s) -> refused, list stays 1 | **Good** |
| 33 | Saved-tone badges show where a tone is used | `Onboarding`, `Accessibility/Ease of use` | "Beep" c1 -> "Timer sound"; "Ping" c2 -> "Reminder sound"; unused tone -> no badge; the list shows notes, ms and wave only today | **Good** |
| 34 | Edit link on custom tones in the Sound picker | `Integration`, `Accessibility/Ease of use` | click Edit on a custom tone in Sound -> tab "tones", editor opens that tone (editId c2); 1 click, no hunting in the Saved tones list | **Good** |
| 35 | Clone a built-in tone into the editor | `Customization`, `Onboarding` | Chime -> editor "Chime copy" with [C5, E5, G5, C6, rest, rest, rest, rest], 0.3 s, sine; 4 built-ins become editable starting points | **Good** |
| 36 | Warn when a tone is cut at the 64-note storage cap | `Data`, `Performance` | 70 notes -> normalizeCustomSound keeps 64, drops 6; message "Tone cut to 64 notes (6 dropped)"; the editor only makes 8 notes today | **Good** |
| 37 | Tick "Use as timer/reminder default" at save time | `Customization`, `Notifications` | save "Ping" with "Timer default" + "Reminder default" ticked -> both pickers become c1; unticked -> pickers unchanged | **Good** |
| 38 | Sound picker shows the notes of a tone | `Onboarding`, `Accessibility/Ease of use` | picker labels -> "Chime (C5 E5 G5 C6)" · "Alarm (G5 C6 G5 C6)" · "Pulse (A4 A4 A4)"; rests hidden so the option stays short | **Good** |
| 39 | Auto-name an empty tone from its notes | `Accessibility/Ease of use`, `Onboarding` | blank name + [C5, E5, G5, rest] -> "C5 E5 G5"; all rests -> "Tone 3"; the current fallback is always "Tone 3" | **Good** |
| 40 | Reorder saved tones with up / down buttons | `Customization`, `QOL` | [Beep, Ping], move Ping up -> [Ping, Beep]; move Beep up at the top edge -> [Beep, Ping] (unchanged); the order would drive the Sound picker | **Good** |
| 41 | Search box for the saved-tone list | `Accessibility/Ease of use` | 6 tones: "alarm" -> 2 (Alarm, Alarm soft); "zz" -> 0; empty -> 6; the saved list is capped at 20 tones, so the box is a small win | **Meh/Ok** |
| 42 | Noise burst as a tone layer | `Customization`, `Look/Feel` | noise burst envelope (60 ms decay): 1.00 at 0 ms -> 0.368 at 60 ms -> 0.036 at 200 ms; needs a Web Audio noise buffer, no extra storage | **Meh/Ok** |
| 43 | Stereo pan for saved tones | `Look/Feel` | pan +0.5 -> left 0.38, right 0.92; pan 0 -> 0.71 / 0.71 (equal); Web Audio StereoPannerNode takes -1..1; playNote is mono today | **Meh/Ok** |
| 44 | Randomize all notes with a dice button | `Look/Feel`, `QOL` | seed 7 -> [F4, A5, C5, C6, C4, A5, G4, C4]; same seed repeats; 8 real notes from 13 keys (no rests); novelty button, little study value | **Meh/Ok** |
| 45 | Mute the tone preview while an alert is ringing | `QOL`, `Notifications` | alert ringing -> preview skipped: "Alert is ringing; preview muted."; no alert -> preview plays; stops two tones fighting each other | **Meh/Ok** |
| 46 | Record a tone by humming into the mic | `Accessibility/Ease of use`, `Security` | no mic capture or pitch detector in the runtime (navigator.mediaDevices absent); needs a microphone permission, pitch tracking and privacy text; rejected for now | **Worse** |
| 47 | Import MP3 or WAV files as alert sounds | `Data`, `Performance` | one 3 MB MP3 in the state JSON = 60% of a 5 MB localStorage quota; needs disk storage, an audio decoder and media cleanup; rejected | **Worse** |
| 48 | Random tone on each loop | `Notifications`, `Look/Feel` | 3 loops -> [default, chime, pulse] (3 different tones); the same alert changes tone every loop, so it stops being recognisable; rejected | **Worse** |
| 49 | A synthesized voice that shouts "TIME'S UP" | `Notifications`, `Accessibility/Ease of use` | no speechSynthesis in the test runtime; needs an offline voice, a voice/language pick and a rule for private notes; rejected for now | **Worse** |
| 50 | 60-second song tones | `Notifications`, `Performance` | 60 s at 0.2 s/note -> 300 notes; normalizeCustomSound keeps 64 (12.8 s max); alert loops are capped on purpose; rejected | **Worse** |

### 12. Alerts — 50 prototypes (0 Brilliant, 10 Great, 26 Good, 12 Meh/Ok, 2 Worse)

| # | Prototype | Suffixes | Test result | Verdict |
|---|---|---|---|---|
| 1 | Smart urgency from note text | `QOL`, `Customization` | "Pasta !!!" -> red; "Call mom" -> mild; "URGENT: lab report" -> alert; "RED ALERT: fire drill" -> red | **Great** |
| 2 | Quiet-hours day picker (weeknights only) | `Customization`, `Notifications` | Sat 23:30 false, Mon 23:30 true, Sat 06:30 false, Mon 06:30 true | **Great** |
| 3 | Let RED ALERT bypass quiet hours | `Notifications`, `Customization` | 23:30 quiet=true; mild -> silent, alert -> silent, red -> bypass | **Great** |
| 4 | Quiet-hours countdown in the status line | `Look/Feel`, `QOL` | Quiet until 07:00 (7h 30m left); Quiet until 07:00 (30m left) | **Great** |
| 5 | Fade in before reminders too | `Customization`, `Integration` | reminder due 20:00:00, 20 s lead -> not at 19:59:39 (21 s left), armed at 19:59:41 (19 s left) | **Great** |
| 6 | Merge alerts that fire together | `Notifications`, `Performance` | timer@0s + reminder@1.2s + alarm@12s -> groups: "Timer + Reminder", "Alarm" | **Great** |
| 7 | Choose your snooze presets | `Customization`, `QOL` | defaults [5,15] with primary 5 -> extras [15]; custom [10,30] -> extras [10,30] | **Great** |
| 8 | Steady red screen option (no flashing) | `Accessibility/Ease of use`, `Look/Feel` | 10 s: flash 20 pulses vs steady 0 pulses (static red screen) | **Great** |
| 9 | Static alert card when reduced motion is on | `Accessibility/Ease of use`, `Look/Feel` | system + OS reduce on -> static; full -> animated; reduce -> static (true/false/true) | **Great** |
| 10 | Test each alert kind and urgency from Alerts | `Onboarding`, `QOL` | 9 test buttons (3 kinds x 3 urgencies); sample alarm/alert -> tag "ALARM" | **Great** |
| 11 | Night profile for urgency | `Customization`, `Notifications` | 23:30 timer alert -> mild; 09:00 timer alert -> alert | **Good** |
| 12 | Confirm before saving RED ALERT | `Security`, `Accessibility/Ease of use` | mild->red true; alert->red true; red->red false; red->mild false | **Good** |
| 13 | Reset urgences to Mild button | `QOL`, `Customization` | 3 changed -> mild/mild/mild; 0 changed -> button disabled | **Good** |
| 14 | Quiet-hours badge on the Settings hub card | `Notifications`, `Look/Feel` | 23:30 -> "Quiet"; 09:00 -> hidden; 06:59 -> "Quiet"; 07:00 -> hidden; the Settings hub card has no quiet badge today | **Good** |
| 15 | Per-urgency fade lead (red earlier) | `Customization`, `Look/Feel` | base 30 s -> mild 30s, alert 45s, red 60s | **Good** |
| 16 | Snooze from the fade card during the lead phase | `QOL`, `Notifications` | T-20s press Snooze 5m -> due 20:05:00, fade card hidden, popup skipped | **Good** |
| 17 | Fade lead longer than the timer: clamp and warn | `Accessibility/Ease of use`, `Security` | timer 15 s + lead 30 s -> lead 15 s + warning "fade starts at once"; timer 10 min -> lead 30 s | **Good** |
| 18 | Skip the fade card while the popup card is open | `Look/Feel`, `Performance` | popupOpen=false -> fade shown; popupOpen=true -> fade skipped (no double card) | **Good** |
| 19 | Pick where the popup card appears | `Customization`, `Look/Feel` | top-right (1544,16); bottom-right (1544,944); center (780,480) | **Good** |
| 20 | Notification shows the kind and timer length | `Notifications`, `Look/Feel` | "Timer · 5:00" / "Alarm · 07:30" / "Reminder" | **Good** |
| 21 | Snooze to the next full hour | `QOL`, `Notifications` | 10:20 -> 11:00 (40m); 11:45 -> 12:00 (15m); 10:00 -> 11:00 (60m) | **Good** |
| 22 | Show snooze countdown on the snoozed notice | `Look/Feel`, `QOL` | snoozed 5m at 10:00 -> "Back in 5:00"; at 10:03 -> "Back in 2:00" | **Good** |
| 23 | 3-second pause before RED ALERT with Cancel | `Security`, `QOL` | Cancel at 2 s -> card stays; no cancel -> red at 3s | **Good** |
| 24 | RED ALERT ring count setting (1 / 2 / 3) | `Customization`, `Notifications` | max 1 -> 1 ring, max 2 -> 2 rings, max 9 -> 3 (clamp); gap 120000 ms | **Good** |
| 25 | Esc acknowledges RED ALERT | `Accessibility/Ease of use` | Escape while red -> dismiss; Enter -> ignored; not red -> Escape ignored | **Good** |
| 26 | Click the alert card body to dismiss after the ring | `QOL`, `Accessibility/Ease of use` | time-up card, click body -> dismiss; during lead -> ignored; click a button -> ignored; only the buttons work today | **Good** |
| 27 | Pick the silence length per kind | `Customization` | 30 min -> 10:30; 60 min -> 11:00; 180 min -> 13:00 | **Good** |
| 28 | Muted-kind badge on the bell button | `Look/Feel`, `Notifications` | one muted -> dot=true, title "Timer muted (42 min left)"; none -> dot=false | **Good** |
| 29 | Bigger clock on the alert card | `Accessibility/Ease of use`, `Look/Feel` | clock 44 -> 64 px; "T-25:00" ~185 -> ~269 px wide, fits 360 px card | **Good** |
| 30 | High-contrast RED ALERT check | `Accessibility/Ease of use` | white #ffffff on red #b00000 = 7.4:1 (passes AAA); current bright red fails | **Good** |
| 31 | Escape HTML in alert title and note | `Security` | "<img src=x onerror=1>" -> "&lt;img src=x onerror=1&gt;" (27 chars, no live tag) | **Good** |
| 32 | Separate sound length for reminders | `Customization` | alertSeconds 60 for timer, 20 for reminder -> reminder stops 40 s earlier | **Good** |
| 33 | Louder each RED repeat ring | `Notifications` | ring 1/2/3 gain = 0.26 / 0.28 / 0.3 (capped at 0.30 by playMelody clamp) | **Good** |
| 34 | Preview the fade card for 10 seconds | `Onboarding` | fake due +10 s: at 5 s progress 50%, at 10.5 s hidden=true | **Good** |
| 35 | Recent alerts history list | `Data`, `Onboarding` | 7 alerts -> last 5 kept; 4 dismissed, 1 snoozed | **Good** |
| 36 | Missed alerts digest after sleep | `Notifications`, `Integration` | wake 30 min later -> "2 alerts missed while away: Timer, Reminder" (one card instead of 2) | **Good** |
| 37 | Urgency picker shows a one-line preview | `Onboarding`, `Look/Feel` | mild -> "small card + normal sound"; alert -> "red edge + louder sound"; red -> "full-screen red with seal" | **Meh/Ok** |
| 38 | 5-minute warning before quiet hours | `Notifications` | 21:56 -> "Quiet hours start in 4 minutes."; 21:50 -> no notice | **Meh/Ok** |
| 39 | Popup card closes itself after 60 s | `Notifications` | opened 0s -> closes at 60s; press Snooze -> timer cleared, no auto-close | **Meh/Ok** |
| 40 | Copy message button on the alert card | `QOL`, `Accessibility/Ease of use` | copied "Timer — Pasta is ready" (22 chars); long notes cap at 200 | **Meh/Ok** |
| 41 | Warn after the third snooze | `Notifications` | count 1 -> "Snooze 5m"; count 3 -> "Snooze again (4th)" + hint "Snoozed 3 times." | **Meh/Ok** |
| 42 | Snooze from the tray icon | `Integration`, `QOL` | 2 min after alert -> "Snooze 10 min" due 10:12; 6 min after -> no tray item (needs tray menu) | **Meh/Ok** |
| 43 | Custom RED ALERT headline template | `Customization` | template "{kind} · {time}" -> "TIMER · 14:05"; empty template -> fallback "ALERT" | **Meh/Ok** |
| 44 | Auto-unmute notice when silence ends | `Notifications` | until 11:00 -> 10:59 silent, 11:00 "Timer alerts are on again." | **Meh/Ok** |
| 45 | Mute this kind from the alert card | `QOL`, `Notifications` | press Mute on a timer alert -> 60 min; next timer rings=false, next alarm rings=true | **Meh/Ok** |
| 46 | Show when the alert was scheduled | `Look/Feel` | timer 10:00 + 5 min -> "Started 10:00 · ends 10:05" | **Meh/Ok** |
| 47 | Flash the taskbar on an alert | `Notifications`, `Integration` | unfocused -> 3 flashes then clear on focus; focused -> 0 (needs flashFrame bridge) | **Meh/Ok** |
| 48 | Read the alert note aloud | `Accessibility/Ease of use` | "Timer. Pasta is ready" (21 chars, cap 200); no speech engine hooked in this prototype | **Meh/Ok** |
| 49 | Every alert fills the screen | `Look/Feel`, `Accessibility/Ease of use` | 5 mild alerts -> 5 full-screen blocks, 5 dismisses needed; one grouped card needs 1 | **Worse** |
| 50 | Auto-snooze every alert by 5 minutes | `Notifications` | 3 due alerts -> 0 shown on time, 3 delayed 5 min (a deadline can be missed) | **Worse** |

### 13. UI — 50 prototypes (1 Brilliant, 8 Great, 26 Good, 11 Meh/Ok, 4 Worse)

| # | Prototype | Suffixes | Test result | Verdict |
|---|---|---|---|---|
| 1 | Save custom themes (My themes) | `Customization`, `Look/Feel` | save "Lab" -> 1 slot; 11 saves -> 8 kept (oldest dropped); apply sets 3 colors at once | **Brilliant** |
| 2 | Share a theme as a short code | `Integration`, `Data` | Amber -> code "I2YwYjI0YSwjMGMwOTA0LCNmMWU1Y2Y" (31 chars) -> accent #f0b24a; invalid code -> null | **Great** |
| 3 | Suggest the nearest AA accent when contrast fails | `Accessibility/Ease of use` | accent #333333 = 1.6:1 fails -> suggest #e8ecf1 = 16.9:1 passes AA | **Great** |
| 4 | Ctrl+= / Ctrl+- / Ctrl+0 for text size | `Accessibility/Ease of use` | Ctrl+= -> 105% -> 110%; Ctrl+0 -> 100%; 15 more steps clamp at 170% | **Great** |
| 5 | Font family choice (System / Serif / Mono) | `Customization`, `Accessibility/Ease of use` | System -> system-ui; Serif -> Georgia; Mono -> ui-monospace | **Great** |
| 6 | AA/AAA badge on each theme preset | `Accessibility/Ease of use` | 6 presets -> AA 6/6, AAA 6/6; lowest accent Crimson 7.4:1 | **Great** |
| 7 | One-click Auto-fix theme contrast | `Accessibility/Ease of use` | text 2.1:1 accent 1.6:1 fails -> fixed text 16:1 accent 16.9:1 passes AA | **Great** |
| 8 | Undo after Reset UI | `QOL`, `Data` | reset 1.25x / Amber / emoji -> defaults; Undo -> scale 1.25, accent #f0b24a, drawnIcons=false (toast 8 s) | **Great** |
| 9 | Merge preview before import | `Data`, `Security` | current 1 note + incoming 2 -> +1 new note, 1 duplicate skipped | **Great** |
| 10 | Hover preview of a theme preset | `Look/Feel`, `Onboarding` | hover Amber -> accent #f0b24a (not saved); leave -> #e8ecf1; click -> saved | **Good** |
| 11 | Day and night theme switch on a schedule | `Customization`, `Look/Feel` | 08:00 -> Foundation; 21:00 -> Crimson (day 07:00-19:00 Foundation, else Crimson) | **Good** |
| 12 | Separate text size for tabs, notes and settings | `Customization`, `Accessibility/Ease of use` | 13 px base -> tabs 14.3 px, notes 16.3 px, settings 13 px (range 80-170%) | **Good** |
| 13 | Line density (Compact / Comfortable / Spacious) | `Look/Feel`, `Accessibility/Ease of use` | 13 px row height -> Compact 29 px, Comfortable 37 px, Spacious 45 px | **Good** |
| 14 | Large hit targets toggle | `Accessibility/Ease of use` | button 30 -> 44 px; tab 32 -> 44 px; 3/3 sample controls >= 36 px | **Good** |
| 15 | Motion speed setting (Fast / Normal / Slow) | `Customization`, `Performance` | base 240 ms -> fast 144 ms, normal 240 ms, slow 336 ms | **Good** |
| 16 | Mini preview of the hide animation beside the picker | `Onboarding`, `Look/Feel` | choose shrink -> preview 800 ms; none -> 0 ms; shows in a small box, no window hide | **Good** |
| 17 | Separate toggle for bar slide vs hide animation | `Customization`, `Look/Feel` | slide off + fade -> bar 0 ms, hide fade; slide on -> bar 240 ms | **Good** |
| 18 | Opacity preset chips (100 / 90 / 75 / 50%) | `Customization`, `QOL` | chip 75% -> slider 75, label "75%", opacity 0.75; Undo -> 100% | **Good** |
| 19 | Separate opacity for the bar and the open card | `Customization`, `Look/Feel` | bar 0.85 -> 0.85 in bar view; card 1 -> 1 in card view | **Good** |
| 20 | Snap the window to halves and corners | `Accessibility/Ease of use` | 1920x1040 work area, 1000x700 window -> left (0,340), right (920,340) | **Good** |
| 21 | Choose drawn or emoji per icon | `Customization`, `Look/Feel` | override bell:false -> 🔔 (emoji); checklist stays <svg… (SVG) | **Good** |
| 22 | Icon stroke weight setting (Thin / Normal / Bold) | `Look/Feel`, `Customization` | bell SVG stroke-width 1.7 -> thin 1.3, bold 2.1 | **Good** |
| 23 | More drawn icons for tabs and tools | `Look/Feel`, `Customization` | 7 new tab icons (timer/alarm/stopwatch/reminders/calc/checklist/notes) -> 7 unique SVG strings, 18 px | **Good** |
| 24 | Icon gallery in Settings -> UI | `Onboarding`, `Look/Feel` | 15 drawn icons in ICON_SVG render as SVG; unknown id -> fallback "?" | **Good** |
| 25 | Color-blind safe accent swatches (Okabe-Ito) | `Accessibility/Ease of use` | 8 swatches -> 7/8 reach 3:1 on #070809; #000000 = 1:1 fails (swap with #9aa3ad) | **Good** |
| 26 | Check panel vs background contrast too | `Accessibility/Ease of use` | panel #111318 on background #070809 = 1.08:1 -> below 1.2, show a subtle border hint | **Good** |
| 27 | High contrast forces full opacity | `Accessibility/Ease of use` | high contrast on + saved opacity 60% -> 100%; off -> 60% | **Good** |
| 28 | Undo chip for color changes | `QOL`, `Customization` | accent #e8ecf1 -> #f0b24a -> Undo -> #e8ecf1; canUndo=false | **Good** |
| 29 | Reset only one UI group | `Customization`, `QOL` | reset Text -> scale 1, opacity kept 0.8; reset Colors -> accent #e8ecf1, scale kept 1.3 | **Good** |
| 30 | Confirm Reset UI only when something changed | `Security`, `Accessibility/Ease of use` | unchanged -> 0 diffs, button disabled; 3 changed -> confirm "Reset 3 changed UI settings?" | **Good** |
| 31 | Bold hint text toggle for low-vision reading | `Accessibility/Ease of use`, `Look/Feel` | hint weight 400 -> 600; muted text #9aa1ad on #070809 = 7.7:1 (AA pass), so heavier glyphs stay readable | **Good** |
| 32 | Last backup age in Your data | `Data`, `Onboarding` | 2 h old -> "2 h ago"; 30 s old -> "just now"; none -> "never" | **Good** |
| 33 | Drop a backup file on the UI panel to import | `Accessibility/Ease of use`, `Data` | drop valid backup -> "overlay-backup v1 · 1 notes, 0 timers"; bad JSON -> "Not valid JSON" | **Good** |
| 34 | Pin favorite settings to the top | `Customization`, `QOL` | pin [colorAccent, uiOpacity] -> order colorAccent, uiOpacity, fontScale …; unpin restores source order | **Good** |
| 35 | Double-click a slider to reset it | `Accessibility/Ease of use`, `QOL` | scale 125% -> double-click -> 100%; Undo -> 125% | **Good** |
| 36 | Follow reduced-transparency system setting | `Accessibility/Ease of use`, `Look/Feel` | saved 70%, OS reduce-transparency on -> 100%; off -> 70% | **Meh/Ok** |
| 37 | Turn off button hover lift | `Accessibility/Ease of use`, `Look/Feel` | hover lift translateY(-1px) on 12 rules -> 0 when calm; :hover color stays | **Meh/Ok** |
| 38 | Blur behind the overlay (acrylic) | `Look/Feel`, `Performance` | Win11 + GPU -> blur 12px at 80%; Win10 or weak GPU -> opaque 100% (no blur) (needs bridge) | **Meh/Ok** |
| 39 | Remember window size and position | `QOL`, `Data` | saved x=3000,w=380 on 1920 screen -> x=1540, w=380; size and y kept | **Meh/Ok** |
| 40 | Icon-only tab strip | `Look/Feel` | 10 tabs: labels 780 px vs icons only 400 px (48% smaller); tooltip keeps the tab name | **Meh/Ok** |
| 41 | Remember scroll position of each Settings section | `QOL` | UI scrolled 420 px, Alerts 180 px -> return to UI restores 420 px; new section starts at 0 px | **Meh/Ok** |
| 42 | Password-protect an export | `Security`, `Data` | AES-256-GCM: right password -> ok (12 B ciphertext); wrong password -> null (needs file format + import support) | **Meh/Ok** |
| 43 | Compact settings rows | `Look/Feel`, `Customization` | 14 rows: normal padding 10 -> 700 px, compact padding 6 -> 588 px (saves 112 px) | **Meh/Ok** |
| 44 | Advanced fold for rarely used settings | `Accessibility/Ease of use` | closed -> 12 basic rows, 4 advanced hidden; search "fade" -> all 16 rows visible | **Meh/Ok** |
| 45 | Current UI summary chips at the top | `Look/Feel` | default -> "100% text · 100% opacity · Foundation · Drawn icons"; changed -> "110% text · 80% opacity · Foundation · Drawn icons" | **Meh/Ok** |
| 46 | Text scale up to 300% | `Accessibility/Ease of use` | 10 tabs: 100% -> 780 px / 1 row; 170% -> 1326 px / 2 rows; 300% -> 2340 px / 3 rows | **Meh/Ok** |
| 47 | Custom CSS box in UI settings | `Security` | 3/3 hostile CSS samples pass a naive box; can hide controls with no undo | **Worse** |
| 48 | Animated smoke background on every panel | `Performance`, `Look/Feel` | 60 particles at 60 fps = 3600 updates/s; overlays text, raises CPU and needs reduced-motion work | **Worse** |
| 49 | Auto-changing accent colour every hour | `Look/Feel` | 24 h -> 24 accent changes (#ff7070 -> #b49bf7); "selected" accent stops being a stable cue | **Worse** |
| 50 | Text scale down to 60% | `Accessibility/Ease of use`, `Look/Feel` | 60% -> 7.8 px base text (below the 12 px readable minimum); small labels become unreadable | **Worse** |

### 14. Update — 50 prototypes (1 Brilliant, 3 Great, 37 Good, 4 Meh/Ok, 5 Worse)

| # | Prototype | Suffixes | Test result | Verdict |
|---|---|---|---|---|
| 1 | Skip this version button | `QOL`, `Customization` | skip 2.22.0 -> notice hidden for 2.22.0, shown for 2.23.0; stored key skipVersion=2.22.0 | **Brilliant** |
| 2 | Ignore a feed version older than the installed one | `Security`, `Data` | 2.22.0 -> 2.23.0: offer; 2.22.0 -> 2.22.0: ignore; 2.22.0 -> 2.21.1: ignore; 2.22.0 -> 2.22.1: offer | **Great** |
| 3 | Show the download size before download | `QOL`, `Data` | feed file size 80760143 bytes -> "77.0 MB" shown next to Download update | **Great** |
| 4 | Download speed and ETA | `QOL`, `Performance` | progress event -> state downloading 25% -> "2.0 MB/s · 29 s left" | **Great** |
| 5 | Show the release channel (Stable / Pre-release) | `Look/Feel`, `QOL` | 2.23.0 -> Stable; 2.23.0-beta.1 -> Pre-release; "2..3 <x>" -> invalid | **Good** |
| 6 | Release age label (published 2 h ago) | `QOL`, `Look/Feel` | releaseDate now-2h -> "2 h ago"; now-5min -> "5 min ago"; now-3d -> "3 d ago" | **Good** |
| 7 | Filter the update log by type | `QOL`, `Accessibility/Ease of use` | 4 log lines -> check, check, error, download; filter "error" -> 1 row | **Good** |
| 8 | Copy the update log | `QOL`, `Data` | 2 entries -> 2 lines, 85 chars: "12-21 07:32 · Checking GitHub for updates." | **Good** |
| 9 | Export the update log as JSON | `Data` | 2 entries -> JSON 189 chars; parses back with format overlay-update-log, 2 entries | **Good** |
| 10 | Clear the update log button | `Data`, `QOL` | 5 entries -> clear -> 0 entries; empty list shows "No update checks yet."; button disabled when empty | **Good** |
| 11 | Auto-check on startup toggle | `Customization` | STARTUP_CHECK_MS=12000; autoCheck off -> 0 timer, on -> 1 timer at 12 s | **Good** |
| 12 | Last checked age in the Update panel | `QOL`, `Onboarding` | 5 min ago -> "Last checked 5 min ago"; 2 h -> "2 h ago"; never -> "never" | **Good** |
| 13 | Explain check errors (offline / timeout / HTTP) | `Accessibility/Ease of use` | "You are offline. Connect to the internet and try again." / "GitHub did not answer in time. Try again in a moment." / "The release feed was not found. Check the Releases page." | **Good** |
| 14 | Hold update checks while a timer or alert is active | `Notifications`, `QOL` | 1 timer running -> deferred; alert ring open -> deferred; idle -> check runs | **Good** |
| 15 | Visual progress bar in the Update panel | `Look/Feel`, `Accessibility/Ease of use` | 37 -> width 37%, aria-valuenow 37, label "37%"; -5 -> 0; 150 -> 100; "x" -> 0; percent text already exists, a visual bar is new | **Good** |
| 16 | Check the installer checksum before install | `Security` | sha512 match -> ok; 1-byte change -> rejected (hash NHgYs8sRoSph…); needs main-process file hash | **Good** |
| 17 | Install on next quit instead of restarting now | `QOL`, `Customization` | downloaded -> autoInstallOnAppQuit=true, quitAndInstall calls=0; "Later" waits for normal quit | **Good** |
| 18 | Hide the update notice during a RED ALERT or alert ring | `Notifications`, `Look/Feel` | available + idle -> shown; ring open -> hidden; RED ALERT -> hidden | **Good** |
| 19 | Snooze the update notice for 1 hour | `Notifications`, `QOL` | snooze 2.23.0 at 10:00 -> 10:59 hidden, 11:00 shown; 2.23.1 shows at once | **Good** |
| 20 | Show download percent inside the notice | `Look/Feel`, `Notifications` | available -> "Overlay 2.23.0 is available." [Update]; downloading -> "Overlay 2.23.0 is downloading… 42%." [Downloading…] | **Good** |
| 21 | What's new link opens that release's page | `Onboarding`, `Integration` | 2.23.0 -> naturefacts101-sys/SCP-Overlay/releases/tag/v2.23.0; unsafe latest -> fallback /releases | **Good** |
| 22 | Warn before download when disk space is low | `Data`, `Security` | 77.0 MB installer, 40.0 MB free -> "Not enough disk space: 77.0 MB needed, 40.0 MB free."; 500.0 MB free -> "Download"; needs a main-process disk check | **Good** |
| 23 | Relative times in the update log ("5 min ago") | `QOL`, `Data` | entries 5 min / 2 h / 3 d old -> "5 min ago", "2 h ago", "3 d ago", "just now"; log lines keep the fixed date today | **Good** |
| 24 | Auto-retry a failed check once after 30 s | `QOL`, `Performance` | check fails -> state error, retry set at 30 s -> state latest (2 checks total) | **Good** |
| 25 | Cancel the pending startup check when the user checks manually | `Performance` | startup timer at 20 ms + manual check -> today 2 checks; prototype cancels the startup timer -> 1 check | **Good** |
| 26 | Do not restart while a RED ALERT is active | `Notifications`, `Security` | updater reaches downloaded; prototype guard: RED alert open -> blocked ("Wait for the RED ALERT to end"), closed -> allowed; current install() has no RED check | **Good** |
| 27 | Short release-notes preview in the Update panel | `Onboarding` | 4 bullets -> "Calc fix; Update hub; Drawn icons (+1 more)" | **Good** |
| 28 | What changed since your version | `Onboarding`, `QOL` | current 2.21.0 -> 2 releases since: 2.22.0, 2.23.0 | **Good** |
| 29 | About details: build, channel, data folder | `Onboarding`, `Data` | 4 rows: Version 2.22.0 · Build installed (NSIS) · Data folder %APPDATA%/overlay-study-tool · Startup check 12 s | **Good** |
| 30 | Copy diagnostics with update state | `Data`, `QOL` | "Overlay 2.22.0 \| notes=1, folders=0, lists=0 \| errors=0 \| update=downloaded:2.23.0" (82 chars) | **Good** |
| 31 | Back up and restore update preferences | `Data` | current sanitizeImport keeps [ui] (drops update); adding "update" key keeps autoCheck=false, skip=2.22.0 | **Good** |
| 32 | Include update preferences in "Export settings only" | `Data`, `Security` | current settingsOnly settings keys: [theme, ui]; prototype adds update {"autoCheck":false,"skip":"2.22.0","channel":"beta"} | **Good** |
| 33 | Update badge on the Settings hub card | `Notifications`, `Onboarding` | available -> "2.23.0"; downloading 37% -> "37%"; latest -> hidden; downloaded -> "Restart"; the hub card shows no badge today | **Good** |
| 34 | Escape release notes before showing HTML | `Security` | "<img src=x onerror=alert(1)>" -> "&lt;img src=x onerror=alert(1)&gt;" | **Good** |
| 35 | Reject update links that leave the official repo | `Security`, `Integration` | official link ok=true; evil.example ok=false; github.com/other/repo ok=false | **Good** |
| 36 | Auto-download in the background toggle | `Customization`, `Performance` | wired autoDownload=false; toggle apply(true) -> true; apply(false) -> false (needs 1-line option) | **Good** |
| 37 | Update channel picker (Stable / Beta) | `Customization` | wired allowPrerelease=false; beta -> allowPrerelease=true, channel="beta" | **Good** |
| 38 | Update status chip in the footer | `Notifications`, `Look/Feel` | available -> "Update 2.23.0"; downloading -> "40%"; latest -> hidden; error -> "Update error" | **Good** |
| 39 | Weekly reminder if an update stays skipped | `Notifications` | dismissed day 0: day 3 hidden, day 8 shown again; newer 2.24.0 shows at once | **Good** |
| 40 | Quiet install (do not reopen the app after update) | `Customization` | current install -> quitAndInstall(true, true); quiet option -> quitAndInstall(true, false) | **Good** |
| 41 | Differential (delta) downloads | `Performance`, `Data` | feed: full 77.0 MB + blockmap 84.3 KB; electron-updater can fetch delta blocks (actual delta size untested) | **Good** |
| 42 | Log count line (n of 40 kept) | `QOL`, `Data` | 40 entries + 1 -> 40 kept, oldest dropped; label "40 of 40 saved" | **Meh/Ok** |
| 43 | Cool down the Check button for 5 s | `Performance`, `Security` | clicks at 0 s / 3 s / 5.1 s -> 2 requests (5 s cooldown); 2 clicks ignored | **Meh/Ok** |
| 44 | Keyboard: Enter updates, Esc dismisses the notice | `Accessibility/Ease of use` | focus in notice: Enter -> download, Escape -> dismiss; outside notice -> ignored | **Meh/Ok** |
| 45 | Show skipped versions | `Data`, `QOL` | skip 6 versions -> 5 kept (cap 5): 2.27.0, 2.26.0, 2.25.0, 2.24.0, 2.23.0 | **Meh/Ok** |
| 46 | Pause and resume a download | `QOL`, `Performance` | while downloading (30%) updater keys: status, check, download, install, scheduleStartupCheck, destroy, snapshot; no pause/resume API exists | **Worse** |
| 47 | Roll back to the previous version | `Data`, `Security` | wired allowDowngrade=false; 2.23.0 -> 2.22.0 blocked by electron-updater; needs a manual signed installer | **Worse** |
| 48 | Self-update the portable exe | `Performance`, `Data` | portable gate -> state disabled (portable); running exe is locked, so only manual download works | **Worse** |
| 49 | Hot-swap app code without a restart | `Performance` | 31 renderer scripts + Electron main process stay loaded; no hot-swap path, so a restart is required | **Worse** |
| 50 | Auto-install countdown with no cancel (10…0) | `Security`, `QOL` | 10 s countdown -> forced restart at 10 s, 0 cancel options; can fire mid-edit or mid-timer | **Worse** |

### 15. Focus — 50 prototypes (1 Brilliant, 8 Great, 29 Good, 11 Meh/Ok, 1 Worse)

| # | Prototype | Suffixes | Test result | Verdict |
|---|---|---|---|---|
| 1 | Act earlier when another app is fullscreen | `Integration`, `QOL` | other app fullscreen -> act now (even with pointer inside); desktop -> pointer rule only | **Brilliant** |
| 2 | Only act inside a chosen time window | `QOL`, `Customization` | window 09:00-17:00: 10:00 -> act, 20:00 -> skip | **Great** |
| 3 | Never act while a timer is about to finish | `QOL`, `Integration` | timer left 45 s of 60 s guard -> skip; 90 s -> act | **Great** |
| 4 | Bring the overlay back when a red alert fires | `Notifications`, `Integration` | red alert while hidden -> restore full; normal alert -> overlay stays hidden | **Great** |
| 5 | Dim by uses the real overlay opacity as its base | `QOL`, `Integration`, `Look/Feel` | UI opacity 80%, dim by 60% -> 0.20 with the real base; current hard-coded base 1 -> 0.40 | **Great** |
| 6 | Hotkey to pause focus for 15 minutes | `QOL`, `Customization` | Ctrl+Alt+P pauses 15 min: at +10 min -> paused; at +16 min -> active | **Great** |
| 7 | One-time toast explaining the first auto action | `Onboarding`, `Accessibility/Ease of use` | first dim -> "Dimmed now. Press Ctrl+Alt+O to bring the overlay back." (shown once) | **Great** |
| 8 | Apply the bar focus settings to all detached windows | `Integration`, `Customization` | 3 detached windows -> action dim, 5000 ms wait, opacity 80% kept | **Great** |
| 9 | Bar stays full while a module panel is open | `QOL`, `Integration` | bar panel open (calc) -> hold; closed -> armed again | **Great** |
| 10 | Pause auto-focus during quiet hours | `QOL`, `Customization` | quiet 22:00-07:00: 23:30 -> paused, 12:00 -> acts | **Good** |
| 11 | Hold full while a dialog is open | `QOL`, `Accessibility/Ease of use` | 1 confirm dialog open -> hold; 0 -> armed after the 3 s wait | **Good** |
| 12 | Pause while the command palette is open | `QOL`, `Accessibility/Ease of use` | palette open -> paused; closed -> armed again | **Good** |
| 13 | Pause while the checklist tab has focus | `QOL`, `Integration` | focus inside Checklist -> hold; focus on Timer -> armed | **Good** |
| 14 | Keep results up while a notes search has text | `QOL` | search "boss" -> hold; blank search -> armed | **Good** |
| 15 | Pause while a note is open in Big view | `QOL`, `Integration` | Big view open -> hold; closed -> armed | **Good** |
| 16 | Grace period after the last key press | `QOL`, `Accessibility/Ease of use` | last key 1 s ago (grace 5 s) -> hold; 8 s ago -> arm | **Good** |
| 17 | Fade the opacity change over 200 ms | `Look/Feel` | target 0.24 in 4 frames: 0.56 -> 0.33 -> 0.25 -> 0.24 | **Good** |
| 18 | Show a DIM chip in the title bar with the restore key | `Look/Feel`, `Accessibility/Ease of use` | dimmed -> "DIM · Ctrl+Alt+O to restore"; full -> hidden | **Good** |
| 19 | Separate hover restore for Dim and Click-through | `Customization`, `QOL` | dim restores on hover, click-through stays; today one shared flag restores both | **Good** |
| 20 | Live dim preview while dragging the slider | `Look/Feel`, `Accessibility/Ease of use` | slider 24% -> panel opacity 0.24 while moving; release -> 1.0 | **Good** |
| 21 | Reset one focus profile to defaults | `QOL`, `Customization` | hide + 15 min -> reset to off, 3000 ms, dimTo 0.24, hover restore on | **Good** |
| 22 | Copy the main overlay profile to bar mode | `Customization`, `QOL` | card hide / 45 s -> bar hide / 45 s (normalized copy) | **Good** |
| 23 | Faster default wait for bar mode | `Customization`, `QOL` | default wait with bar fallback 1 s -> 1000 ms; card fallback -> 3000 ms | **Good** |
| 24 | Bar gear opens Focus on the Bar mode profile | `QOL`, `Accessibility/Ease of use` | gear in bar view -> Settings > Focus with Bar mode already selected | **Good** |
| 25 | One restore keybind per mode | `Customization`, `Accessibility/Ease of use` | card Ctrl+Alt+O, bar Ctrl+Alt+B -> bar restores with Ctrl+Alt+B | **Good** |
| 26 | Bring the overlay back after a screen unlock | `QOL`, `Integration` | unlock while click-through -> restore full; full already -> no change | **Good** |
| 27 | Tray menu: Pause focus for 30 minutes | `QOL`, `Accessibility/Ease of use` | remaining 29 min -> tray item "Paused · 29 min left" | **Good** |
| 28 | Resume focus by itself when the pause ends | `QOL` | pause until 500 s, clock 600 s -> armed again, pause cleared | **Good** |
| 29 | Status line: time since the last focus action | `Look/Feel`, `QOL` | last action 2 min ago -> "Dim · 2 min ago · Ctrl+Alt+O to restore" | **Good** |
| 30 | Restore key also brings detached windows back to full | `Integration`, `Accessibility/Ease of use` | Ctrl+Alt+O restores main overlay + 2 detached windows = 3 windows | **Good** |
| 31 | Detached Timer stays full while its timer runs | `Integration`, `QOL` | running timer -> hold full; no running timer -> dim after 2 s | **Good** |
| 32 | Never dim the bar while a timer runs | `QOL`, `Integration` | bar profile dim: running timer -> held; none running -> dims after 3 s | **Good** |
| 33 | Re-arm after a monitor change | `QOL`, `Performance` | display changed -> armed=false; dim only after the pointer enters and leaves again | **Good** |
| 34 | Act on system idle instead of pointer leave | `QOL`, `Customization` | idle 400 s of 300 s threshold -> dim; 100 s -> wait | **Good** |
| 35 | Do not act while the screen is locked | `QOL`, `Integration` | screen locked -> skip; unlocked -> normal pointer rule | **Good** |
| 36 | Hold full while a file is dragged over the window | `QOL`, `Accessibility/Ease of use` | drag over window -> hold; drop or leave -> timer resumes | **Good** |
| 37 | Keep full while the mouse button is held | `QOL`, `Accessibility/Ease of use` | slider drag outside the window -> hold; release -> wait starts | **Good** |
| 38 | Export and import focus profiles with settings | `Data`, `Customization` | settingsOnly keeps settings.focus (bar dim); import keeps focus and drops unknown key "hack" | **Good** |
| 39 | Wait 1 s of hover before restoring from dim | `QOL` | hover 500 ms -> stays dim; 1200 ms -> restore (instant hover already works) | **Meh/Ok** |
| 40 | Allow dim to 0% for a nearly invisible overlay | `Look/Feel`, `Customization` | dimTo 0 -> falls back to 0.24 (0 is falsy); 0.01 -> 0.05 floor; no true 0% | **Meh/Ok** |
| 41 | Clamp Dim by so it never goes below 2% | `QOL`, `Look/Feel` | base 50% minus 60% = -10% -> clamped to 2% (edge case only) | **Meh/Ok** |
| 42 | Link both profiles with one switch | `Customization` | linked: card -> hide/6 s also sets bar; separate profiles exist so linking is optional | **Meh/Ok** |
| 43 | Remember the last focus mode in the session | `QOL`, `Customization` | saved mode bar -> opens bar; unknown -> card (already saved, just re-selected) | **Meh/Ok** |
| 44 | Second press of the restore key re-applies the action | `QOL` | press 1 -> full; press 2 -> dim again (last action) | **Meh/Ok** |
| 45 | Desktop notification when focus hides the overlay | `Notifications`, `Onboarding` | hide -> "Overlay hid to tray · Ctrl+Alt+O brings it back"; fires on every hide, so a first-time toast is calmer | **Meh/Ok** |
| 46 | Blur the window instead of dimming it | `Look/Feel`, `Performance` | dim 24% -> blur 6px; full-window repaint each frame, risky on low-end GPUs | **Meh/Ok** |
| 47 | Outline-only dim keeps just the border | `Look/Feel` | text 0% + border 100% -> labels vanish, hard to tell which tool is open | **Meh/Ok** |
| 48 | Countdown before the action (Dim in 3-2-1) | `Look/Feel`, `Onboarding` | ticks: Dim in 3… Dim in 2… Dim in 1…; adds visual noise on every leave | **Meh/Ok** |
| 49 | Focus action log (last 10 actions) | `Data`, `QOL` | 12 events -> last 10 kept; newest "11:11 dim · bar" | **Meh/Ok** |
| 50 | Name the app that already owns the restore keys | `Accessibility/Ease of use`, `QOL` | RegisterHotKey reports only success/fail; Windows gives no owner app name, so the hint cannot say who holds the keys | **Worse** |

### 16. Bar — 50 prototypes (2 Brilliant, 9 Great, 30 Good, 8 Meh/Ok, 1 Worse)

| # | Prototype | Suffixes | Test result | Verdict |
|---|---|---|---|---|
| 1 | Alt+B toggles bar mode | `Accessibility/Ease of use`, `QOL` | Alt+B -> bar.enabled true -> false; no clash with Alt+1…0 tab keys | **Brilliant** |
| 2 | Bar presets also store detached windows | `Data`, `Customization`, `Integration` | preset "Study" -> modules [timer, calc], detached [reminders]; load restores both | **Brilliant** |
| 3 | Close an open bar panel after 15 s without the pointer | `QOL`, `Customization` | open calc, 20 s no pointer -> closes; 5 s -> stays open; no panel -> no-op | **Great** |
| 4 | Peek the bar when the pointer touches the top screen edge | `QOL`, `Accessibility/Ease of use` | auto-hidden bar: pointer y=1 -> peeks down; y=200 -> hides again | **Great** |
| 5 | Stopwatch chip shows the running time | `QOL`, `Look/Feel` | 65.4 s elapsed -> chip "Watch · 01:05.40"; idle stopwatch -> "Watch" | **Great** |
| 6 | Checklist chip shows active list progress | `QOL`, `Integration` | active list 3 of 7 done -> chip "Lists 3/7"; empty list -> "Lists" | **Great** |
| 7 | Thin progress bar on the running timer chip | `Look/Feel`, `QOL` | 90 s left of 300 s -> chip bar 30% wide; done -> 0% | **Great** |
| 8 | Snap the bar to the centre or edges while dragging | `QOL`, `Look/Feel` | bar 660 wide: x 636 -> snaps 630 (centre); x 1268 -> 1260 (right edge); x 300 stays | **Great** |
| 9 | Bar position presets: centre, left, right, bottom | `QOL`, `Customization` | 1920x1080, bar 660x74: centre (630, 8), left (0, 8), right (1260, 8), bottom ready | **Great** |
| 10 | Arrow keys move focus between bar chips | `Accessibility/Ease of use` | Right from Timer -> Alarm; Right from Saved lists -> wraps to Timer; Left mirrors | **Great** |
| 11 | Apply a bar preset from the command palette | `Integration`, `Accessibility/Ease of use` | palette query "bar preset" -> 1 action "Bar preset: Study" -> loads 3 modules | **Great** |
| 12 | Hide the bar while another app is fullscreen | `Integration`, `QOL` | fullscreen app active -> bar hidden until top-edge hover; desktop -> normal bar | **Good** |
| 13 | Bar opacity slider separate from UI opacity | `Customization`, `Look/Feel` | bar opacity 60% -> bar 0.6, main card stays 1.0 (value clamped 30-100%) | **Good** |
| 14 | Bar font scale (80-140%) | `Look/Feel`, `Accessibility/Ease of use` | scale 125% -> chip font 8.5 px to 10.6 px; 500% -> clamped to 140% (11.9 px) | **Good** |
| 15 | Calc chip shows the last result | `QOL` | last result 42 -> chip "Calc · 42"; no result -> "Calc"; long result cut at 10 chars | **Good** |
| 16 | Alarm chip shows time until the next alarm | `QOL`, `Notifications` | Mon 06:00, alarm 07:30 -> "Mon 07:30 · in 1h 30m" -> chip "Alarm · 1h 30m" | **Good** |
| 17 | Saved lists chip shows how many are saved | `QOL` | 3 saved lists -> chip "Saved 3"; 0 -> hidden by Hide idle modules | **Good** |
| 18 | Pulse the timer chip under 60 seconds | `Look/Feel`, `Notifications` | 45 s left -> pulse class on; 120 s left -> steady | **Good** |
| 19 | Small drawn icon on every bar chip | `Look/Feel`, `Accessibility/Ease of use` | 7 modules -> 7 icon ids (timer, alarm, watch, remind, calc, list, saved); 7 line SVGs to draw | **Good** |
| 20 | Long chip labels cut with an ellipsis and full tooltip | `Look/Feel`, `Accessibility/Ease of use` | note "Boss fight at 8 pm" (17 chars) -> "Boss fight at…"; full text stays in the tooltip | **Good** |
| 21 | Single-row mode with a +N overflow button | `Look/Feel`, `Customization` | 300 px bar, 7 chips (~76 px each) -> 3 shown + "+4" overflow button | **Good** |
| 22 | Overflow menu lists the hidden chips | `QOL`, `Accessibility/Ease of use` | 5 chips, 3 shown -> overflow menu [Checklist, Saved lists]; click opens the module | **Good** |
| 23 | Keep the bar inside the work area on tall stacks | `Performance`, `Look/Feel` | work area 600 px, wanted 2000 px -> height 584 px (16 px bottom margin kept), width 660 | **Good** |
| 24 | Dock the bar to the bottom edge | `Customization`, `Look/Feel` | anchor (630, 1006) on a 1080 px work area -> bar y 1006, same x; anchor keeps the dock | **Good** |
| 25 | Gap from the screen edge (0-32 px) | `Customization` | gap 0 -> y 0; 16 -> y 16; current default y 8 stays when unset | **Good** |
| 26 | Enter opens the focused chip, Esc closes the panel | `Accessibility/Ease of use` | Enter on focused Calc -> panel open; Esc -> closed, focus stays on the chip | **Good** |
| 27 | Bar chip labels carry their live state for screen readers | `Accessibility/Ease of use` | aria-label -> "Timer, 2 running, 2:05 left, button"; visible text stays short ("Timer 2 · 2:05") | **Good** |
| 28 | Undo chip after a drag reorder | `QOL` | calc dragged to front -> [calc, timer, alarm]; Undo -> [timer, alarm, calc] | **Good** |
| 29 | Esc cancels a bar drag or detach in progress | `QOL`, `Accessibility/Ease of use` | dragging Timer outside + Esc -> original order [timer, alarm, calc], no detach | **Good** |
| 30 | Drag chips inside the Bar settings editor | `Accessibility/Ease of use`, `QOL` | drag Timer past Alarm in the editor -> [alarm, timer, calc]; no drag on the bar needed | **Good** |
| 31 | Rename a bar preset inline | `QOL`, `Customization` | "Study" -> "Exam"; row updates and the hint says Loaded "Exam". | **Good** |
| 32 | Duplicate a bar preset | `QOL` | "Study" -> "Study copy" (2 modules); count 1 -> 2; blocked at 12 presets | **Good** |
| 33 | Preset cap warning (12 of 12 used) | `QOL`, `Onboarding` | 14 presets saved -> 12 kept; banner "12 of 12 presets used · delete one to add more" | **Good** |
| 34 | Always-on-top toggle for a detached window | `Customization`, `Integration` | detached Timer cfg -> alwaysOnTop true saved per window; needs win.setAlwaysOnTop in main | **Good** |
| 35 | Snap detached windows to screen edges | `QOL`, `Look/Feel` | window x 12 (within 16 px) -> 0; x 300 -> unchanged; same for top and right edges | **Good** |
| 36 | Keep detached windows on screen after a monitor is unplugged | `QOL`, `Integration` | saved x 2000 for a 300 px window on a 1920 work area -> clamped to 1620, window stays visible | **Good** |
| 37 | Double-click a detached window to put it back on the bar | `QOL` | double-click the detached Timer title -> reattach("timer"); bar gets the chip back | **Good** |
| 38 | Export and import bar presets only | `Data` | export 69 chars (1 preset, 2 modules); import keeps Study, drops "hack" and duplicate Timer | **Good** |
| 39 | Reset bar layout without deleting presets | `QOL`, `Customization` | modules -> all 7 in default order, detached cleared, 2 presets kept; bar stays on | **Good** |
| 40 | Mini seal shows a running-timer count badge | `Look/Feel`, `Notifications` | 2 running timers -> seal badge "2", tooltip "Timer 2:05"; none -> plain seal | **Good** |
| 41 | Seal tooltip summarises what is active | `QOL`, `Look/Feel` | active state -> tooltip "Timer 2:05 · Reminders 1" | **Good** |
| 42 | Chip tooltip lists its Alt shortcut | `QOL`, `Onboarding` | Timer chip title -> "Timer · Alt+1 — click to open" (tab tooltips already show Alt+1) | **Meh/Ok** |
| 43 | Scroll chips sideways instead of growing rows | `Look/Feel`, `Accessibility/Ease of use` | content 520 px in a 380 px bar -> 140 px scroll; hidden chips are easy to miss | **Meh/Ok** |
| 44 | Compact bar height (56 px row) | `Look/Feel`, `Customization` | 56 px row vs 74 px -> 18 px more screen; 8 px chip font and 9 px padding get tight | **Meh/Ok** |
| 45 | Nudge buttons for bar X and Y (+/-1 px) | `Accessibility/Ease of use`, `Customization` | X 100 -> 101 -> 99; Y 50 -> 51 -> 49; six clicks to move 3 px | **Meh/Ok** |
| 46 | Number keys 1-7 open bar modules when the bar has focus | `Accessibility/Ease of use`, `QOL` | '3' -> Stopwatch; ignored in text fields; not discoverable without a tooltip | **Meh/Ok** |
| 47 | Larger detach threshold to stop accidental detaches | `QOL`, `Accessibility/Ease of use` | outside distance 50 px: 42 px threshold -> detaches; 64 px -> cancels | **Meh/Ok** |
| 48 | Show a read-only ghost chip for a detached module on the bar | `Integration`, `Look/Feel` | detached timer running -> ghost chip "Timer · 2:05" (not clickable); duplicates its own window | **Meh/Ok** |
| 49 | Reveal the bar when a timer finishes | `Notifications`, `Integration` | hidden bar + timer done -> reveal 5 s with pulsing "Timer · 0:00"; can interrupt focused work | **Meh/Ok** |
| 50 | Ask before detaching a module | `QOL`, `Onboarding` | confirm dialog adds a click to every detach; bar already shows "Drop to put the module back" and Return all | **Worse** |

### 17. Backups — 50 prototypes (2 Brilliant, 15 Great, 26 Good, 6 Meh/Ok, 1 Worse)

| # | Prototype | Suffixes | Test result | Verdict |
|---|---|---|---|---|
| 1 | Undo the last restore | `Data`, `QOL` | after restore -> "Undo restore" loads before-restore-2026-12-2… (safety backup) | **Brilliant** |
| 2 | Restore only chosen sections | `Data`, `Customization` | pick Notes + Checklists -> notes 3->5, checklists 1->7, timers stay 2 | **Brilliant** |
| 3 | Search backups by reason or date | `QOL`, `Accessibility/Ease of use` | query "auto" -> 2 of 4; "2026-12-21" -> 1 of 4; empty -> 4 of 4 | **Great** |
| 4 | Separate Before restore filter | `QOL`, `Data` | today "Before import" holds 2 rows (import + restore); new Before restore filter -> 1 row each | **Great** |
| 5 | Keep a different number for each backup kind | `Customization`, `Data` | 12 auto + 6 manual -> keep 10 auto + 5 manual, remove 3 | **Great** |
| 6 | Pin a backup so pruning never removes it | `Data`, `QOL` | keep 2 with one pinned -> removed [c, d]; pinned + 2 newest kept (1 extra file) | **Great** |
| 7 | Choose the auto backup interval | `Customization`, `Performance` | interval 15 min: last auto 10 min ago -> wait; 16 min ago -> save | **Great** |
| 8 | Auto backup on quit when data changed | `Data`, `QOL` | state differs from last auto backup -> 1 last-chance backup; same -> skip | **Great** |
| 9 | Auto backup failure badge on the Backups card | `Notifications`, `Data` | write error -> card badge "!", tooltip "Last auto backup failed"; success clears it | **Great** |
| 10 | Check every backup file on list load | `Data`, `Security` | 2 good + 1 broken JSON file -> 1 flagged "Not valid JSON", 2 OK | **Great** |
| 11 | Check the checksum before a restore | `Security`, `Data` | 1-byte edit -> checksum 2217b5ff -> eacdb479; restore blocked until confirmed | **Great** |
| 12 | Restore preview shows image count and backup age | `Data`, `QOL` | media backup, 4 images, 2 h old -> preview adds "includes 4 images (2 h ago)" | **Great** |
| 13 | Restore preview shows what will change | `Data`, `QOL` | current vs backup -> "+2 notes, -1 timers, 0 checklists" | **Great** |
| 14 | Split the storage meter into data, images and backups | `Data`, `Performance` | 4300 B state, 2.1 MB images, 1.5 MB backups -> "App data: 4.2 KB · Images: 2.1 MB · Backups: 1.5 MB" | **Great** |
| 15 | Search the error log | `QOL`, `Accessibility/Ease of use` | query "updater" -> 1 of 3 lines; query "backup" -> 1 of 3 | **Great** |
| 16 | Filter the error log by source | `QOL`, `Data` | 4 lines -> app 2, renderer 1, updater 1; chips hide the other sources | **Great** |
| 17 | Hide user names and paths before copying the log | `Security`, `Data` | "C:\Users\Alice\AppData\..." -> "C:\Users\<user>\AppData\Roaming\Overlay\error.log" | **Great** |
| 18 | Sort backups by newest, oldest or largest | `QOL`, `Data` | sort by size -> 3072, 1024, 512 B; oldest first -> 2026-12-18 first | **Good** |
| 19 | Total backup count and size line | `Data`, `Look/Feel` | 3 backups (512 B + 1 KB + 4 KB) -> "3 backups · 5.5 KB" | **Good** |
| 20 | Keep one snapshot per month beyond the keep count | `Data`, `Customization` | 24 backups (2 per month), keep 4 -> 14 kept (4 newest + 10 monthly), 10 removed | **Good** |
| 21 | Skip a manual backup when nothing changed | `Performance`, `Data` | same state -> skipped; 1 note letter changed -> saved | **Good** |
| 22 | Warn when the backup folder gets large | `Performance`, `Data` | folder 120.0 MB (limit 100 MB) -> warning "Backups use 120.0 MB · lower the keep count" | **Good** |
| 23 | Show when the next auto backup is due | `QOL`, `Onboarding` | interval 10 min, last auto 4 min ago -> "next in about 6 min" | **Good** |
| 24 | Flag zero-byte backup files | `Data`, `Security` | 2 files -> 1 zero-byte (manual-2026-12-20T10-0…) flagged "empty", 1 OK | **Good** |
| 25 | Show a checksum for each backup | `Security`, `Data` | sha256 of manual-2026-12-21T… -> "aafb88a5ce90…" (64 hex chars, show 12) | **Good** |
| 26 | Open the Backup doctor on the newest backup | `Integration`, `Data` | newest backup -> "overlay-backup v1 · 2 notes, 1 timers", 0 warnings (Study > Backup doctor) | **Good** |
| 27 | Merge restore adds only missing items | `Data`, `Integration` | current [A, C] + backup [A, B] -> [A, C, B]; 1 added, 1 duplicate skipped | **Good** |
| 28 | Quick "Restore newest" button | `QOL`, `Data` | newest of 3 -> auto-2026-12-21T08-05-00-000…; same confirm summary shown before restore | **Good** |
| 29 | Copy a backup as JSON text | `Data`, `Integration` | backup text 86 chars -> copied; button disabled above 200,000 chars | **Good** |
| 30 | Drop a backup file onto the Backups tab | `Integration`, `Data` | valid backup -> preview shown; "{bad" -> "not an Overlay backup"; unknown JSON -> rejected | **Good** |
| 31 | Copy the backup folder path | `QOL`, `Data` | Copy path -> "C:/mock/backups" on the clipboard; status "Folder path copied." | **Good** |
| 32 | Warn when app data nears the backup size limit | `Performance`, `Data` | 7.4 MB of 8.0 MB (92%) -> warning "Near the 8 MB backup limit" | **Good** |
| 33 | Show the last and next auto backup times | `Look/Feel`, `Onboarding` | interval 10 min, last auto 2 min ago -> "Last auto backup: 2 min ago · next in about 8 min" | **Good** |
| 34 | Show the backup count on the Settings card | `Look/Feel`, `Onboarding` | 5 backups -> Backups card badge "5"; 0 -> the current warning dot stays | **Good** |
| 35 | Select several backups and delete them together | `QOL`, `Data` | select 2 of 4 -> confirm "Delete 2 backups?" -> 2 left [a, c] | **Good** |
| 36 | Delete auto backups older than 7 days | `QOL`, `Data` | 5 backups (2 old auto, 1 old manual) -> delete 2 auto, keep 3; manual untouched | **Good** |
| 37 | Stop auto backups when the folder passes 200 MB | `Performance`, `Data` | folder 210 MB (cap 200 MB) -> auto backup skipped; manual backup still works | **Good** |
| 38 | Group the same error shown many times | `QOL` | 3 identical + 1 other -> 2 rows; repeated row marked "×3" | **Good** |
| 39 | Copy one error line | `QOL` | Copy line -> clipboard gets line 2 only (58 chars); status "Error line copied." | **Good** |
| 40 | Export the error log as a text file | `Data`, `Integration` | export -> overlay-error-log-2026-12-21.txt (110 B, 2 lines) | **Good** |
| 41 | Keep a copy when the log is cleared | `Data`, `Security` | clear -> error.log 0 chars; error-log-old.txt keeps 118 chars | **Good** |
| 42 | Drop error log lines older than 30 days | `Performance`, `Data` | 4 lines (2 from October) -> 2 kept, 2 removed by the 30-day rule | **Good** |
| 43 | Desktop notification when an auto backup fails | `Notifications`, `Data` | save error -> notification "Backup failed", body "Check Settings > Backups. The fold…"; at most once per 24 h | **Good** |
| 44 | Rename the Before import filter to Before changes | `QOL`, `Onboarding` | label "Before changes" covers both rows (Before import + Before restore); wording only, still 2 kinds in one list | **Meh/Ok** |
| 45 | Defer auto backup while typing | `Performance`, `QOL` | typing in a note -> deferred; idle -> saves; a crash before the next idle loses up to 15 min | **Meh/Ok** |
| 46 | Open the folder with the newest backup selected | `QOL`, `Onboarding` | selects 026-12-21T08-05-00-000Z.json in the file manager; needs shell.showItemInFolder | **Meh/Ok** |
| 47 | Delete all before-import backups | `QOL` | confirm -> 2 before-import backups removed; before-restore ones untouched | **Meh/Ok** |
| 48 | Find orphan images inside backup folders | `Performance`, `Data` | state uses a, b; folder has a.png, b.png, c.png -> 1 orphan (c.png) | **Meh/Ok** |
| 49 | Show the error log line count and time range | `Look/Feel`, `Data` | 3 lines · 08:00-12:34 | **Meh/Ok** |
| 50 | Require typing RESTORE for every restore | `Security`, `Accessibility/Ease of use` | lowercase "restore" is blocked; confirm dialog + automatic safety backup already guard a routine restore | **Worse** |

### 18. Stats — 50 prototypes (3 Brilliant, 15 Great, 20 Good, 10 Meh/Ok, 2 Worse)

| # | Prototype | Suffixes | Test result | Verdict |
|---|---|---|---|---|
| 1 | Weekly focus goal with a progress bar | `QOL`, `Customization` | last 7 days 6 h of a 10 h goal -> 60% bar | **Brilliant** |
| 2 | Daily focus goal ring | `QOL`, `Notifications` | today 1 h of a 2 h goal -> 50% ring | **Brilliant** |
| 3 | Daily snapshot history with deltas | `Data`, `QOL` | yesterday -> today: +3 notes, +1 timer, +25 min focus | **Brilliant** |
| 4 | This week vs last week change | `QOL` | previous 7 days 4.0 h, last 7 days 6.0 h -> +50% | **Great** |
| 5 | Most-used timer duration | `QOL` | 4 timers -> top duration 25 min (3 of 4) | **Great** |
| 6 | Next 7 days planner card | `Integration`, `Notifications`, `QOL` | checklist: 1 overdue, 1 today, 1 tomorrow · reminders next 24 h: 2 · next alarm Tue 07:00 | **Great** |
| 7 | Top tags across all notes | `QOL` | #boss 2, #loot 1, #wave 1 | **Great** |
| 8 | Folder word-count ranking | `QOL` | Guides 10 words, Hidden 3 words | **Great** |
| 9 | Broken wiki links count | `Data` | 3 notes -> 1 broken link (Missing Page) | **Great** |
| 10 | Checklist completion by list | `QOL` | Groceries 2/4 (50%) | **Great** |
| 11 | Overdue checklist items count | `Notifications`, `QOL` | 4 dated items -> 2 overdue (2026-12-19, 2026-12-20) via dueLabel | **Great** |
| 12 | Reminders due in the next 7 days | `Notifications` | 3 of 5 reminders due in the next 7 days (1 later, 1 done) | **Great** |
| 13 | Next 3 reminders list | `QOL`, `Notifications` | next 3: Old task 12-20 · Lab report 12-21 · Read chapter 12-22 | **Great** |
| 14 | Export stats as a Markdown report | `Data` | 10 lines, 206 chars, 6 metric rows | **Great** |
| 15 | Add the new stats to the CSV export | `Data`, `Integration` | statsCsv 7 rows -> 11 rows after adding focus hours, streak, note words, saved lists | **Great** |
| 16 | Screen-reader table fallback for the cards | `Accessibility/Ease of use` | 4 rows -> 1 <table>, 2 columns, header cells for each label | **Great** |
| 17 | Click a card to open its tab | `Integration`, `Accessibility/Ease of use` | card -> tab: Stopwatch -> stopwatch, Library -> notes, Today -> timer (5 targets) | **Great** |
| 18 | Empty-state quick actions | `Onboarding`, `Integration` | no data yet -> Start a 25 min timer · New note · New checklist (3 actions) | **Great** |
| 19 | Best day in the last 7 days | `QOL` | peak 2026-12-15 with 2 h (next 2026-12-20 with 1.5 h) | **Good** |
| 20 | Daily average saved focus time (7 days) | `QOL` | 6.0 h over 7 days -> 51 min/day | **Good** |
| 21 | Current vs best day streak | `QOL`, `Notifications` | current streak 4 days, best 5 days (11-15 Dec) | **Good** |
| 22 | Timer completion rate | `QOL` | 3 of 4 timers finished (75%) | **Good** |
| 23 | Enabled alarms and the next ring | `QOL` | 1 of 2 enabled -> next Tue 07:00 · in 19h 0m | **Good** |
| 24 | Largest notes (top 3 by words) | `QOL`, `Data` | Boss Guide 7w, Wave list 6w, Loot 3w | **Good** |
| 25 | Stale notes (not opened or edited in 30 days) | `QOL` | 2 of 3 notes older than 30 days (Old A, Old B) | **Good** |
| 26 | Total reading time for all notes | `QOL` | 12 words in 2 notes -> about 1 min to read all notes | **Good** |
| 27 | Notes share by folder (%) | `QOL`, `Look/Feel` | Guides 2 of 4 notes (50%); Hidden 25%; Unfiled 25% | **Good** |
| 28 | Orphan notes count | `QOL`, `Data` | 4 notes -> 2 orphans (Solo A, Solo B) | **Good** |
| 29 | Notes with images count | `QOL` | 2 notes contain 3 images via blockMediaIds | **Good** |
| 30 | Checklist items due today and tomorrow | `Notifications` | 4 dated items -> today 2, tomorrow 1 | **Good** |
| 31 | Zone completion across checklists | `QOL` | Kitchen 1/2 · Bathroom 2/2 | **Good** |
| 32 | Reminder completion rate | `QOL` | 4 of 6 reminders done (67%) | **Good** |
| 33 | Next milestone for timers finished | `QOL`, `Onboarding` | 37 finished -> next milestone 50 (74%) | **Good** |
| 34 | Focus-hours milestone | `QOL` | 8.5 h saved -> next milestone 10 h (85%); then 20 h | **Good** |
| 35 | Notes added this week | `QOL`, `Data` | 3 of 4 notes created in the last 7 days (createdAt kept by normalizeNote) | **Good** |
| 36 | Export a stats JSON snapshot | `Data` | JSON snapshot 122 chars; keys format, version, savedAt, cards | **Good** |
| 37 | Compact stats mode (one list, no cards) | `Customization`, `Look/Feel` | 5 cards, 24 rows -> 1 flat list, 24 rows | **Good** |
| 38 | Reorder stats cards and remember the order | `Customization` | saved order -> [Stopwatch, Library, Today, Counters] | **Good** |
| 39 | Average timer length | `QOL` | 10, 20, 30, 20 min -> average 20 min | **Meh/Ok** |
| 40 | Locked notes count in the Library card | `QOL`, `Security` | 4 notes -> 2 locked; Library already shows the pinned count, not locked | **Meh/Ok** |
| 41 | Checklist template usage | `QOL` | 2 of 3 lists match one of 4 built-in templates | **Meh/Ok** |
| 42 | Repeating reminders count | `QOL` | 2 of 3 repeat (Daily:daily, Weekly:weekly) | **Meh/Ok** |
| 43 | Alerts rung today from a daily snapshot | `Notifications` | cumulative alarmsFired 3 -> 5 -> +2 today (needs one saved snapshot per day) | **Meh/Ok** |
| 44 | Copy a single stat row | `QOL`, `Accessibility/Ease of use` | click row -> clipboard "Notes: 5 (320 words)" | **Meh/Ok** |
| 45 | Updated timestamp with a Refresh button | `QOL`, `Performance` | Updated 42 s ago -> Refresh -> "Updated just now" | **Meh/Ok** |
| 46 | Storage breakdown by section | `Data` | JSON sizes -> notes 4.2 KB, checklists 1.1 KB, timers 512 B | **Meh/Ok** |
| 47 | Focus score combining timers, tasks and streak | `QOL` | 90 focus min + 6/10 tasks + 3-day streak -> score 68/100 (weights are arbitrary) | **Meh/Ok** |
| 48 | Polling refresh every 30 seconds | `Performance` | a 30 s poll forces up to 2 renders/min while the tab is open (120 over an hour); saves already re-render | **Meh/Ok** |
| 49 | Reset today's counters in one tap | `Data`, `Security`, `QOL` | one tap zeroes timersDone 5, alarmsFired 2, remindersDone 4, notesAdded 3 with no undo | **Worse** |
| 50 | Animated count-up on every stats card | `Look/Feel`, `Performance` | 12 cards x 30 frames = 360 DOM updates per open; needs reduced-motion off-switch for no real gain | **Worse** |

## 3. Prototype modules (10 new + 16 regraded)

The lab (`prototypes/index.html`) now holds **26** stand-alone module ideas. Each has inputs, a Run button and a result card. The lab uses the new 5-level scale and shows the suffixes as chips. Open `prototypes/index.html` in any browser to try them; no network and no saved data.

### New prototype modules (10)

These 10 are new this round. They are ideas only and are not added to the app.

| Module | What it does | Suffixes | Test result | Verdict |
|---|---|---|---|---|
| ⌨️ Typing speed test | Compares typed text with a target line and reports words per minute, accuracy and errors. A quick practice drill for faster note taking. | `QOL`, `Accessibility/Ease of use` | 5 words in 30 s -> "10 WPM · 100% accuracy · 0 errors"; "abce" for "abcd" -> "1 WPM · 75% accuracy · 1 error"; empty typed / 0 s guarded | **Great** |
| 📅 Date calculator | Counts days, weeks and weekdays between two dates, and adds or subtracts days from a start date. Handy for deadlines and revision plans. | `QOL`, `Accessibility/Ease of use` | 21 Dec → 10 Jan: "20 days between · 14 weekdays · +30 days = 2027-01-20 (Wed)"; leap: "2 days between · 2 weekdays · +1 day = 2028-02-29 (Tue)"; reversed: "-9 days between · -6 weekdays · +0 days = 2027-01-10 (Sun)"; 30 Feb rejected | **Great** |
| 🧭 Routine planner | Turns a list of steps and minutes into a timed plan with an end time and a ready checklist. Good for mornings, lab prep or exam-day plans. | `QOL`, `Integration`, `Accessibility/Ease of use` | 07:30 + 4 steps -> "4 steps · 50m total · ends 08:20"; late routine -> "2 steps · 55m total · ends 00:25 (next day)"; bad time / no steps guarded | **Great** |
| 📈 Quadratic solver | Solves ax² + bx + c = 0 with real or complex roots, the vertex and the working steps. Saves time on algebra homework. | `QOL`, `Accessibility/Ease of use` | x²-3x+2 -> "Two real roots: x = 1 and x = 2" at vertex (1.5, -0.25); x²-2x+5 -> "Two complex roots: x = 1 ± 2i"; Δ=0 -> "One repeated root: x = 1"; a=0 cases and bad input handled | **Great** |
| ☑️ Checklist extractor | Pulls checkbox and TODO lines out of pasted notes and rebuilds them as a clean checklist. Bridges Notes and Checklist without retyping. | `Integration`, `QOL`, `Accessibility/Ease of use` | default -> "4 tasks extracted · 3 open, 1 done" with state kept; TODO + [X] -> "3 tasks extracted · 2 open, 1 done"; no task lines -> "No checklist lines found" | **Great** |
| 🎯 Priority matrix | Sorts a task list into four quadrants by urgent and important flags. Turns a messy list into a clear order of work. | `QOL`, `Integration` | default -> "4 tasks · Do first 1 · Schedule 1 · Delegate 1 · Drop 1"; 2 bad lines skipped -> "2 tasks · Do first 1 · Schedule 1 · Delegate 0 · Drop 0"; bad-only input -> "No valid tasks" | **Good** |
| 👓 Bionic reading converter | Bolds the first part of each word in pasted text. Some readers find it easier to scan; the result is Markdown that fits in a note. | `Accessibility/Ease of use`, `Look/Feel`, `QOL` | default -> "23 of 25 words bolded · Markdown ready" (The -> **T**he, scanner -> **sca**nner, "on" plain); short words -> "1 of 4 words bolded · Markdown ready"; empty / no letters guarded | **Good** |
| 🔍 Text diff checker | Compares two blocks of text line by line and lists what was added, removed or kept. Useful for checking edited notes or draft changes. | `QOL`, `Data`, `Integration` | default -> "+3 added · -2 removed · 2 same"; same text (trailing space ignored) -> "No differences · 1 line same"; one empty side -> "+1 added · -0 removed · 0 same" | **Good** |
| 📖 Readability scorer | Scores pasted text with Flesch reading ease and a grade label. Helps check whether notes or an essay are easy to read. | `Accessibility/Ease of use`, `QOL` | short sentence -> "Flesch 116.1 · Very easy (5th grade)"; default paragraph -> "Flesch 87.1 · Easy (6th grade)"; text without punctuation counted as 1 sentence | **Good** |
| 🔢 Number base converter | Shows one number in decimal, binary, octal and hex plus its bit length. Calc already converts bases, so this adds only the all-bases view. | `QOL`, `Accessibility/Ease of use` | 255 -> "255 base 10 = FF base 16"; -255 -> "-255 base 10 = -FF base 16"; digit 2 in base 2 -> "Digit "2" does not fit base 2"; 20-digit input -> "That number is too big (max 9,007,199,254,740,991)" | **Meh/Ok** |

### Existing 16 modules — regraded to the new 5 levels and given suffixes

| Module | 2.18 verdict → now | Suffixes | Test result |
|---|---|---|---|
| 🃏 Flashcards | Worked → **Brilliant** | `QOL`, `Integration`, `Onboarding` | 3 valid cards + 1 skipped line -> "3 cards ready · 1 line skipped"; bad-only input -> "No cards yet" |
| 🍅 Pomodoro planner | Worked → **Great** | `QOL`, `Integration`, `Notifications` | 4 focus blocks · 2h 10m · ends 11:10; timeline rows=4 (first 09:00–09:25 focus 25m · ...) |
| 📐 Unit converter | Worked → **Great** | `QOL`, `Accessibility/Ease of use` | 5 km -> "5 km = 3.106856 mi"; 100 C -> "100 c = 212 f"; wrong-category units -> "Pick units that match the category" |
| 📊 Weighted grade calculator | Worked → **Great** | `QOL` | 80/90 with 50/50 weights -> "Weighted grade 85% (B)"; 70 at weight 30 -> scaled, note warns about the missing weight |
| 🔥 Habit streak tracker | Worked → **Great** | `QOL`, `Data`, `Notifications` | 4-day run -> "Current streak 4 days · best 4"; gap with no recent days -> "Current streak 0 days · best 2" |
| ⏱️ Study time log | Worked → **Great** | `QOL`, `Data`, `Integration` | 60 + 90 min -> "2h 30m total · 2 subjects · top: Biology"; Biology 60% and Math 40% rows shown; invalid lines -> "No sessions" |
| 🩺 Backup doctor | Worked → **Great** | `Data`, `Security` | valid backup -> "overlay-backup v1 · 1 notes, 0 timers"; bad JSON -> "Not valid JSON"; odd payload -> warnings "format "other"; unsafe key names found..." |
| 📚 Citation formatter | Worked → **Good** | `QOL`, `Integration` | APA -> Doe, J. (2024). Study habits that stick. Overlay Press. https://example....; MLA -> Doe, J. "Study habits that stick." Overlay Press, 2024. |
| 💷 Monthly budget checker | Worked → **Good** | `QOL`, `Data` | planned 1230 of 1500 -> "Left to spend: 270.00"; planned 1200 of 1000 -> "Over budget by 200.00" |
| 🔤 Text tools | Marginal → **Good** | `QOL`, `Accessibility/Ease of use` | 25 words · 134 characters · ~1 min read; top words: scanner (2), finds (1), weak (1) |
| 🧮 Formula sheet lookup | Marginal → **Good** | `QOL`, `Integration`, `Accessibility/Ease of use` | query "area" -> "1 formula found"; query "zzz" -> "No formula matches "zzz"" |
| 🗓️ Event countdown | Marginal → **Meh/Ok** | `Notifications`, `QOL` | 2 upcoming events · next: Birthday in 7 days; past event filtered; order [Birthday, Math exam] |
| 📋 Markdown table from CSV | Marginal → **Meh/Ok** | `QOL`, `Integration`, `Data` | Table 3 rows × 3 columns; quoted comma kept inside the cell; TSV -> "Table 2 rows × 2 columns" |
| 🎲 Random topic picker | Marginal → **Meh/Ok** | `QOL`, `Customization` | seed 7 -> [D, B] both times; seed 9 -> [C, B] |
| 🌧️ Ambient sound mixer | Worse → **Worse** | `Look/Feel`, `Customization` | 2 active channels (state only); clamping: rain 500 -> 100%, noise -3 -> 0%; no sound engine connected |
| 🗂️ Mini task board | Worse → **Worse** | `Look/Feel`, `Data` | 4 tasks · 2 todo, 1 doing, 1 done; unknown status "weird" fell into To do; board preview 7 lines |

## 4. Best picks — all Brilliant prototypes (38)

| Area | Prototype | Suffixes | Test result |
|---|---|---|---|
| App-wide | Corrupt state recovery keeps a copy and starts fresh | `Data`, `Security` | unreadable JSON -> copied to overlay-state-v3-corrupt-2026-12-21.json, app starts blank with a warning; valid JSON loads normally; "[]" rejected as not a state object |
| App-wide | First-run 3-step quick start card | `Onboarding`, `QOL` | 3 steps: Start a timer / Make a note / Press Ctrl+K; 0 -> 1/3 -> 3/3 hides the card; Skip hides it for good; 3 action buttons + 1 Skip; each button opens the tab it names |
| Timer | Chain a follow-up timer when one ends | `QOL`, `Integration` | Study 25:00 ends 14:35 -> auto-starts Break 05:00, ends 14:40; saved as a running timer |
| Timer | Repeat rounds with a break between them | `QOL`, `Customization`, `Notifications` | 3 rounds of 25:00 with 05:00 breaks -> 5 blocks, 85 min, ends 15:35; current repeat runs rounds back to back |
| Timer | Undo a deleted timer | `Data`, `QOL` | delete middle timer [A,B,C] -> [A,C]; Undo -> [A,B,C], B keeps 10:00 remaining and its options |
| Timer | Show finish clock time on running timers ("ends 14:35") | `QOL`, `Look/Feel` | 25:00 started 14:10 -> "ends 14:35"; paused timer has no endsAt -> shows no finish time |
| Timer | Natural-language timer capture ("timer 10 min for tea") | `Integration`, `Accessibility/Ease of use`, `Onboarding` | "timer 10 min for tea" -> 10 min, note "tea"; "25m study" -> 25 min "study"; "1h 30m write report" -> 90 min; "hello" -> null |
| Alarm | Catch-up window: ring up to 3 minutes late | `Notifications`, `Performance` | 08:00 alarm checked 08:01:30 -> 90 s late, rings (window 3 min); checked 08:05 -> 300 s, skipped; today's exact-minute check misses the 08:01:30 case |
| Alarm | Edit an alarm time inline | `QOL`, `Accessibility/Ease of use` | 08:00 -> 07:30 accepted, next ring "Tue 07:30 · in 17h 20m"; "25:00" and "7:30" rejected, alarm keeps 08:00; saves without re-adding it |
| Stopwatch | Undo a stopwatch reset | `Data`, `QOL` | run 12:30 with 2 laps -> Reset saves s1 and clears; Undo -> 12:30 + 2 laps restored and s1 removed; avoids a second run in history |
| Stopwatch | Target time with countdown ("2:15 left") | `QOL`, `Notifications`, `Customization` | target 10:00, elapsed 7:45 -> "02:15 left"; 11:00 -> "+01:00 over"; 10:00 -> "00:00 left"; no target -> the readout stays plain |
| Reminders | Natural-language date input ("tomorrow 9am", "fri 18:00") | `QOL`, `Accessibility/Ease of use` | from Wed Dec 23 10:00: tomorrow 9am -> Thu Dec 24 09:00; fri 18:00 -> Fri Dec 25 18:00; in 3 days -> Sat Dec 26 10:00; dec 25 9:30 -> 09:30 |
| Reminders | Paste several reminders at once ("Pay rent \| 2026-12-31 09:00 \| monthly") | `Data`, `QOL` | 3 lines -> 2 reminders (Pay rent monthly Dec 31 09:00; Call mom Dec 24 18:00), 1 skipped |
| Calc | Ans holds the last answer for chained sums | `QOL`, `Accessibility/Ease of use` | 2+2 -> 4; then "Ans*3" with ans=4 -> 12; raw "Ans*3" with no stored answer -> null |
| Checklist | "Roll over unfinished items" into a new list | `QOL`, `Integration` | 4 items, 2 ticked -> new list "Weekly · next" gets Dust, Windows (unticked); old list keeps its 4 items |
| Saved lists | Tree saved lists: tick nodes and raw materials | `QOL`, `Accessibility/Ease of use` | toggle-clean on a tree node -> ok=false (items only); prototype node ticks -> Sword target 1/1, 1 of 1 top nodes |
| Saved lists | Add unchecked saved items back to the checklist (restock) | `Integration`, `QOL` | saved had Milk ticked; restock into list with Bread -> added 1 (Eggs), skipped 1 |
| Notes | Search operator tag:boss | `QOL`, `Integration` | notes #boss, #food -> query "tag:boss" hits 1 of 2 (Boss Guide) |
| Notes | Heading outline panel in Big view | `Accessibility/Ease of use`, `QOL`, `Look/Feel` | 4 headings -> outline: Boss Guide / Wave 5 / Loot / Rare drops |
| Notes | Link checker lists broken wiki links | `Data`, `QOL` | 2 wiki links -> 1 broken: Missing Page |
| Notes | Create a reminder from the open note | `Integration`, `Notifications` | normalizeReminder -> "Boss Guide" due 2026-12-22 09:00 (not done) |
| Notes | Send note checklist lines to Checklist | `Integration`, `QOL` | 3 task lines -> bulk-add 3; tick state carried: Eggs done |
| Notes | Per-note version history (keep the last 5) | `Data`, `Security` | 6 edits -> keeps [v2, v3, v4, v5, v6]; restore v4 -> text back to v4 |
| Study | Turn a Pomodoro plan into timers | `Integration`, `QOL` | 4×25m plan -> 4 timers "Focus 1/4"…"Focus 4/4" at 1500000 ms; breaks stay in the plan (4 timers, not 7) |
| Study | Weighted grade: "What do I need on the final?" calculator | `QOL` | 80 at weight 50 + final at weight 50: target 85 -> need 90 on the final; target 95 -> need 110 ("not possible, max 100") |
| Sound | Timed Do Not Disturb (30 min or 1 hour) with auto-resume | `Notifications`, `Customization` | DND for 30 min: "DND ends in 1 min" at 29:00, auto-off at 30:00; dndLeft at 29 min = 60000 ms, at 31 min = 0 |
| Tones | Edit a saved tone back into the editor | `Customization`, `QOL` | load "Beep" -> editor shows 8 notes, 0.32 s, square; Save updates id c1 in place, list stays 2 tones (today tones can only be played or deleted) |
| UI | Save custom themes (My themes) | `Customization`, `Look/Feel` | save "Lab" -> 1 slot; 11 saves -> 8 kept (oldest dropped); apply sets 3 colors at once |
| Update | Skip this version button | `QOL`, `Customization` | skip 2.22.0 -> notice hidden for 2.22.0, shown for 2.23.0; stored key skipVersion=2.22.0 |
| Focus | Act earlier when another app is fullscreen | `Integration`, `QOL` | other app fullscreen -> act now (even with pointer inside); desktop -> pointer rule only |
| Bar | Alt+B toggles bar mode | `Accessibility/Ease of use`, `QOL` | Alt+B -> bar.enabled true -> false; no clash with Alt+1…0 tab keys |
| Bar | Bar presets also store detached windows | `Data`, `Customization`, `Integration` | preset "Study" -> modules [timer, calc], detached [reminders]; load restores both |
| Backups | Undo the last restore | `Data`, `QOL` | after restore -> "Undo restore" loads before-restore-2026-12-2… (safety backup) |
| Backups | Restore only chosen sections | `Data`, `Customization` | pick Notes + Checklists -> notes 3->5, checklists 1->7, timers stay 2 |
| Stats | Weekly focus goal with a progress bar | `QOL`, `Customization` | last 7 days 6 h of a 10 h goal -> 60% bar |
| Stats | Daily focus goal ring | `QOL`, `Notifications` | today 1 h of a 2 h goal -> 50% ring |
| Stats | Daily snapshot history with deltas | `Data`, `QOL` | yesterday -> today: +3 notes, +1 timer, +25 min focus |
| Prototype module | Flashcards [🃏] | `QOL`, `Integration`, `Onboarding` | 3 valid cards + 1 skipped line -> "3 cards ready · 1 line skipped"; bad-only input -> "No cards yet" |

## 5. Rejected — all Worse prototypes (49)

Kept here so they are not proposed again by mistake.

| Area | Prototype | Why / test result |
|---|---|---|
| App-wide | PIN lock after 10 idle minutes | 3 wrong tries -> 60 s lockout, then the correct PIN opens; no recovery path (state stays readable on disk), so a forgotten PIN locks the user out -> OS lock is safer; reject |
| App-wide | Anonymous usage telemetry with an opt-out | 12 event types -> 12 events queued (400 bytes); sending needs an endpoint, privacy text and an opt-out, adds offline failure paths, and breaks README "no telemetry" -> reject |
| Timer | Spoken timer name at finish (text-to-speech) | no speech engine in app/ or electron/ (0 matches); speaking "Study timer done" needs a new native dependency or cloud call |
| Timer | Confetti burst when a timer ends | 24 pieces for 2.5 s over the alert card; reduced motion -> 0 pieces; distracts during study and the alert card already carries the finish message |
| Alarm | Spoken alarm name with text-to-speech | no speech engine in app/ or electron/ (0 matches); speaking "Wake, time to get up" needs a new native dependency or cloud call |
| Alarm | Adaptive wake-up alarm (ring in light sleep) | needs sleep-stage or motion sensors (accelerometer, heart-rate, sleep-stage): 0 available in the desktop shell; a clock alarm cannot detect light sleep |
| Stopwatch | Spoken lap time at each Lap press | no speech engine in app/ or electron/ (0 matches); calling "lap 2, one minute twenty" needs a new native dependency or cloud call |
| Stopwatch | Keep the stopwatch counting while the app is closed | app closed for 10 min at 5:00 -> reopens at 5:00 (not 15:00); storing startedAt would add the closed time (15:00), which is wrong for a stopwatch; needs a background service |
| Reminders | Alert tag adds repeat and next date ("Reminder · Monthly") | tag grows 8 -> 42 chars ("Reminder · Monthly · next Fri Dec 25 09:00"); repeats row text and crowds the alert card |
| Reminders | Delivery "at next app start" option | closed at 09:00, opened 10:30 -> launch and return both fire at 10:30; adds a third option that overlaps "on return" |
| Calc | Sound effect on every Calc key press | 6 keys -> 6 sounds; Sound settings already has click ticks and tones, so this doubles audio and distracts during study |
| Calc | Plot every formula in a side graph | y=2x+1 -> 5 points (-2,-3)..(2,5); needs a canvas, axes and zoom in a 360 px panel; a text calculator has no room |
| Calc | PIN-lock a saved sheet | PIN and lines both sit in plain saved state (91 chars, readable); a client-side PIN is cosmetic, so rejected |
| Checklist | Unlimited nested sub-items in simple checklists | 5 levels -> 90 px indent, only 270 px for text at 360 px wide; crafting trees already cover deep hierarchies |
| Checklist | Ticking an item deletes it right away | tick Milk -> list 3 -> 2 items, text gone; no undo copy kept; auto-clear-all or manual delete is safer |
| Checklist | Share a list as a link that carries its text | 20 items -> 985-char link; base64 decodes to plain text, so anyone with the link reads the list; rejected |
| Saved lists | Reset ticks for every saved list at once | one press wipes 3 ticks across 2 lists with no undo; bad trade-off for a rare need |
| Saved lists | Auto-delete saved lists after 30 days | 45-day-old Shopping removed, Packing kept -> silent data loss for a list used once a year |
| Notes | Link preview cards for web links (fetch title and image) | 2 web links would each need a network fetch (offline app, slow, leaks opened links); rejected as done |
| Notes | AI summary button for the open note | note 2400 chars would leave the device to a cloud AI; no engine or key in the app; rejected as done |
| Notes | Live spell-check underlines in the editor | needs a dictionary engine (not in the app); toy 2-word dict flags 1 of 3 words; rejected as done |
| Study | Study tools locked until a daily streak is met | streak 0 with a 3-day gate -> 11 of 11 tools locked, including Unit converter and Citation formatter; blocks study help behind a habit game |
| Study | Voice input for every Study tool | no speech engine in Node or Electron-offscreen; voice input needs a mic permission, a speech model and a privacy rule, so it is rejected now |
| Sound | Alerts keep ringing until a stop code is typed | alert rings through 2 wrong entries ("STPO", "stop") and ends only on exact "STOP" after 3 tries; hostile when a user just wants silence |
| Sound | Duck other apps while an alert plays | no OS audio-session or ducking API in Node or the Electron renderer (navigator.audioSession absent); needs a native Windows audio module the app does not have |
| Sound | Speak the alert note aloud | no speechSynthesis voice in the test runtime; needs a voice engine, a per-language voice pick and a rule so private notes never go to a cloud voice; rejected for now |
| Tones | Record a tone by humming into the mic | no mic capture or pitch detector in the runtime (navigator.mediaDevices absent); needs a microphone permission, pitch tracking and privacy text; rejected for now |
| Tones | Import MP3 or WAV files as alert sounds | one 3 MB MP3 in the state JSON = 60% of a 5 MB localStorage quota; needs disk storage, an audio decoder and media cleanup; rejected |
| Tones | Random tone on each loop | 3 loops -> [default, chime, pulse] (3 different tones); the same alert changes tone every loop, so it stops being recognisable; rejected |
| Tones | A synthesized voice that shouts "TIME'S UP" | no speechSynthesis in the test runtime; needs an offline voice, a voice/language pick and a rule for private notes; rejected for now |
| Tones | 60-second song tones | 60 s at 0.2 s/note -> 300 notes; normalizeCustomSound keeps 64 (12.8 s max); alert loops are capped on purpose; rejected |
| Alerts | Every alert fills the screen | 5 mild alerts -> 5 full-screen blocks, 5 dismisses needed; one grouped card needs 1 |
| Alerts | Auto-snooze every alert by 5 minutes | 3 due alerts -> 0 shown on time, 3 delayed 5 min (a deadline can be missed) |
| UI | Custom CSS box in UI settings | 3/3 hostile CSS samples pass a naive box; can hide controls with no undo |
| UI | Animated smoke background on every panel | 60 particles at 60 fps = 3600 updates/s; overlays text, raises CPU and needs reduced-motion work |
| UI | Auto-changing accent colour every hour | 24 h -> 24 accent changes (#ff7070 -> #b49bf7); "selected" accent stops being a stable cue |
| UI | Text scale down to 60% | 60% -> 7.8 px base text (below the 12 px readable minimum); small labels become unreadable |
| Update | Pause and resume a download | while downloading (30%) updater keys: status, check, download, install, scheduleStartupCheck, destroy, snapshot; no pause/resume API exists |
| Update | Roll back to the previous version | wired allowDowngrade=false; 2.23.0 -> 2.22.0 blocked by electron-updater; needs a manual signed installer |
| Update | Self-update the portable exe | portable gate -> state disabled (portable); running exe is locked, so only manual download works |
| Update | Hot-swap app code without a restart | 31 renderer scripts + Electron main process stay loaded; no hot-swap path, so a restart is required |
| Update | Auto-install countdown with no cancel (10…0) | 10 s countdown -> forced restart at 10 s, 0 cancel options; can fire mid-edit or mid-timer |
| Focus | Name the app that already owns the restore keys | RegisterHotKey reports only success/fail; Windows gives no owner app name, so the hint cannot say who holds the keys |
| Bar | Ask before detaching a module | confirm dialog adds a click to every detach; bar already shows "Drop to put the module back" and Return all |
| Backups | Require typing RESTORE for every restore | lowercase "restore" is blocked; confirm dialog + automatic safety backup already guard a routine restore |
| Stats | Reset today's counters in one tap | one tap zeroes timersDone 5, alarmsFired 2, remindersDone 4, notesAdded 3 with no undo |
| Stats | Animated count-up on every stats card | 12 cards x 30 frames = 360 DOM updates per open; needs reduced-motion off-switch for no real gain |
| Prototype module | Ambient sound mixer [🌧️] | 2 active channels (state only); clamping: rain 500 -> 100%, noise -3 -> 0%; no sound engine connected |
| Prototype module | Mini task board [🗂️] | 4 tasks · 2 todo, 1 doing, 1 done; unknown status "weird" fell into To do; board preview 7 lines |

## 6. Notes on the round

- **What was tested:** every row ran in Node. `helper` ideas call at least one real 2.22.0 helper and often add a small local model for the new part; `standalone` ideas run a small logic model only. The 26 prototype modules ran in the module runner and were opened in a browser: all 26 ran, tag chips rendered, zero page errors, and 360 px width had no horizontal scroll.
- **What was not tested:** real Electron windows, real audio output, the live updater feed and download, and the Windows installer. No app source changed. Screenshots or live look checks per idea were not done, so look-and-feel ideas are judged from logic and measured values.
- **Existing features:** a few rows show that part of an idea already exists (for example "percent text already exists, a visual bar is new"); those rows say so in the test result. The review removed rows that only described an existing 2.22.0 feature and replaced them with new ideas.
- **Overlaps:** each idea is filed once, under the area it fits best. A few ideas are variants in different places (for example, a timed pause from the title bar vs a timed Do Not Disturb in Sound); the test result says where each one acts.
- **How to re-run:** from the repo root, run each `node prototypes/round-2.23/run-*.js`, then `node prototypes/round-2.23/validate.js`, then `node prototypes/build-report-2.23.js`. The module lab runner is `node prototypes/run-module-prototypes.js`.
- **Totals:** 950 idea prototypes (50 app-wide + 900 per module) and 26 prototype modules = 976 tested prototypes.
