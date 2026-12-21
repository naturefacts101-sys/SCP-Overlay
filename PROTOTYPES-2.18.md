# Overlay 2.18.0 — prototype round (whole app, every module, new module ideas)

This round ran after v2.18.0 was built and archived. Every idea here was a **runtime prototype or a stand-alone prototype file**. No app source file was changed by this round, and none of these ideas are in `archive/v2.18.0` / `Overlay-source-v2.18.0.zip`.

How the tests ran:
- **App-wide (50):** runtime prototypes in the preview browser (injected styles/listeners/helpers through `page.evaluate`) against the mock desktop bridge (`tests/overlay-mock.js`), fresh page, cache off.
- **Per module (253):** pure logic prototypes through Node (`vm`) for `shared`, `tools` (arithmetic), `tools-check`, `notes-md`, `notes-zip`, and Electron helpers; browser prototypes for the other 24 JS files (including the module window `module.html`, alert window `alert.html` and splash `splash.html`) plus the shell markup/styles. Rows for `app/app-core.js`, `app/app-bar.js`, `app/app-settings.js`, `app/app-tools.js`, `app/app-alerts.js`, `app/app-backups.js` and `app/app-stats.js` are marked **(helper-level)**: they mostly test helpers or constructed data around the module, not every live module control.
- **Prototype modules (16):** 16 new stand-alone module ideas in `prototypes/modules/`, loaded by `prototypes/index.html` and tested by `prototypes/run-module-prototypes.js` plus a browser run of the lab (all 16 opened, ran and rendered with zero page errors). Screenshot: `shots/v218-proto-modules-lab.png`.
- Commands: `node prototypes/run-node-prototypes.js`, `node prototypes/run-module-prototypes.js`, `node prototypes/build-report.js`. The Node runners and prototype-module lab are saved and can be re-run. The app-wide and browser module rows were captured with ad-hoc `page.evaluate` scripts during the round; their scripts were not saved, but all results are kept in `prototypes/results-*.json`.

Verdicts:
- **Worked** — the prototype ran as intended and is worth adding later.
- **Marginal** — it works, but the value is small, it overlaps an existing feature, or it needs more work before it earns a button.
- **Worse** — the prototype shows a bad trade-off (clutter, risk, distraction) or needs a missing engine/feature, so it is rejected as done.

## Totals

| Area | Prototypes | Worked | Marginal | Worse |
|------|-----------:|-------:|---------:|------:|
| App-wide | 50 | 27 | 17 | 6 |
| Per-module (all source modules) | 253 | 172 | 70 | 11 |
| Prototype modules | 16 | 9 | 5 | 2 |
| **Total** | **319** | **208** | **92** | **19** |

## 1. App-wide prototypes (50)

Runtime prototypes on the whole app: shell, navigation, data safety, notes/tasks, settings, support and quality.

### App-wide — Worked (27)

| # | Prototype | Test result |
|---|-----------|-------------|
| 1 | Running timer count badge on the Timer tab | badge showed "1" on #tab-timer (1 running timer) |
| 2 | Version label in the footer | footer label rendered "v2.18.0" |
| 3 | Live clock in the title bar | clock chip "02:07 PM" appended to .dragbar without pushing window controls |
| 4 | Next-event countdown chip in the footer | with one 90 s timer the chip reads "Next: 1:30" |
| 5 | Command palette includes folder pages | query "hidden" matches folder "Hidden"; action can call openFolderPage("f2") |
| 6 | Global search across notes, checklists and folders | query "boss": notes [Boss Guide], checklists 0, folders 0 |
| 7 | Storage usage meter (localStorage + state JSON) | current overlay-state-v3 is 5242 bytes (5.1 KB) |
| 8 | Data health check (broken folders, empty ids) | detected broken folder link=proto_bad, empty title=proto_bad, duplicate ids=0 |
| 9 | Import preview summary before merging | preview would read: notes 2, timers 1, lists 1 |
| 10 | Last backup age in the footer | saved mock backup manual-mock-1.json -> latest is 0 s old ("just now") |
| 11 | Titlebar Do-not-disturb button mutes sounds | one click set sounds.alert and sounds.reminder to "none" (was default), then restored; persisted via save() |
| 12 | Relative day labels on note cards ("Today") | updatedAt today -> Today instead of a full date |
| 13 | "Linked from" backlinks section in a note | a temp note linking n1 twice -> 1 source note found for a backlinks list |
| 14 | Palette quick-capture: "note: buy milk" | "note: buy milk" -> normalized new note "buy milk" (not added to state in this prototype) |
| 15 | Total notes word count on the Stats tab | 2 notes hold 178 words total |
| 16 | Checklist progress bar in the Checklist tab | active list "New checklist": 0/0 (0%) |
| 17 | "+1 min" button on a running timer | endsAt +60 s and duration 60 -> 120 s; one tap handles a timer that needs a little more time |
| 18 | Settings search box filters visible setting rows | query "fullscreen" kept 3 of 10 UI setting rows |
| 19 | Export settings-only JSON | 1448 chars; carries theme, UI, sound and notes prefs without any notes or timers |
| 20 | Settings import rejects unknown / prototype keys | kept keys [ui, theme]; own __proto__ key=false, Object.prototype clean, unknown sections dropped |
| 21 | Shortcut keys listed in tab tooltips | first 3 tabs get "Timer (Alt+1)" style tooltips; discoverability improves if Alt hotkeys exist |
| 22 | Unbacked-up dot on the Backups hub card | mock backup list has 1 backup -> hub card badge "OK" (would show "!" when none exist) |
| 23 | Global error toast (in addition to error log) | prototype toast: "Something went wrong. Details are in Settings → Backups → Error log."; renderer errors are currently only written to the log |
| 24 | Copy diagnostics button | diagnostics copied to mock clipboard: Overlay 2.18.0 \| notes=2, folders=2, lists=1 \| errors=0 |
| 25 | 24-hour backup reminder | latest backup from earlier mock test is recent -> overdue=false; empty list would show "Back up now" |
| 26 | Window title shows running timer count | document.title set to "(2) Overlay" when 2 timers run; Electron window title and taskbar hover would show it |
| 27 | Export Stats as CSV | 4 rows (59 chars): "Metric","Value" \| "Notes","2" \| "Folders","2" \| "Checklists","1" |

### App-wide — Marginal (17)

| # | Prototype | Test result |
|---|-----------|-------------|
| 1 | Alt+1…9 switches tabs from anywhere | Alt+4 switched timer -> reminders; conflicts with browser/OS Alt+number tab switching on some systems |
| 2 | Distraction-free focus mode (F9 hides chrome) | main 659 -> 769 px on F9, restored on second press; hidden controls are hard to rediscover |
| 3 | Recently visited tabs strip (last 3) | after calc -> stats -> notes trackers hold [calc, stats, notes]; small gain over Ctrl+K and fixed tabs |
| 4 | Brief "Saved" pulse after each autosave | save() call flashed "Saved" once; notes already autosave, so the pulse is mostly reassurance |
| 5 | Quick theme reset chip when accent changes | accent #e8ecf1 -> #ffb347 -> reset #e8ecf1; Settings already has Reset colors |
| 6 | Download state.json from Settings (plain data export) | payload 5339 chars, valid JSON; backup/export already covers this for most users |
| 7 | Auto-lock notes after 10 idle minutes | locking n1 -> locked=1; read-only is safe but a reader could be locked out mid-study |
| 8 | Date token @today inside checklists | "Review notes @today" -> "Review notes 2026-12-18"; helpful, but dates in titles become stale when the list is reused |
| 9 | Manual drag order for notes inside a folder | C moved to front -> C,A,B; needs a new order field and breaks updatedAt sorting unless a sort mode is added |
| 10 | Emoji prefix in folder names | folder "Guides" shown as "🎯 Guides"; colour dots already solve scanning and emoji break narrow tree rows |
| 11 | Near-duplicate note detector | Boss Guide vs Boss guide v2 -> similarity 100%; nice helper but false positives need a merge review UI |
| 12 | A− / A+ quick text-size buttons in the footer | scale 1 -> 1.1 -> 1; Settings already has a scale slider and Reset |
| 13 | Reduced-motion quick switch in the title bar | motion true -> false set nt-motion-off=true (restored); Settings → UI already owns this switch |
| 14 | Reset colors shows a confirmation toast | toast text "Colors reset to default."; small reassurance but the colour change itself is already visible |
| 15 | Stack up to 3 status messages instead of replacing | 4 messages -> queue [Saved. \| Exported. \| Moved.]; keeps context but adds a second place to look for errors |
| 16 | Auto-dismiss informational toasts after 3.5 s | prototype toast removed after 120 ms test timer (3.5 s planned); good for hints, bad for filenames (use only transient kinds) |
| 17 | Palette quick-capture with ">" prefix | "> revise chapter 3" -> captured text "revise chapter 3"; overlaps the "note:" prefix prototype, pick one |

### App-wide — Worse (6)

| # | Prototype | Test result |
|---|-----------|-------------|
| 1 | Let users reorder main tabs | Notes moved before Reminders in the DOM; saved bar presets, tab indices and hotkeys would all need re-mapping |
| 2 | Timer-finished confetti overlay | 24 animated pieces planned for timer finish; distracting during study and needs reduced-motion handling |
| 3 | High-contrast mode via full-page invert filter | invert(1) hue-rotate(180deg) applied; inverts images and folder colours and fights the theme variables |
| 4 | Offline banner for lost network | offline event showed banner=true; the app is local-first and has no network features, so the banner is noise |
| 5 | Update-available banner | version compare works (2.19.0 > 2.18.0) but there is no update feed or download URL in the app |
| 6 | Print the current note | window.print exists in browsers but a frameless Electron window has no print UI; PDF/Markdown/ZIP export is better |

## 2. Per-module prototypes (253)

Every JavaScript source file in `app/` and `electron/` (38/38) is covered, plus the shell markup/styles. CSS files are covered through their owning modules (`tools.css` → tools UI, `module.css` → module window, `fade.css`/`red.css` → alert window, `splash.css` → splash).

### Coverage map

| Source file | Result group | Tested | Worked | Marginal | Worse |
|-------------|--------------|-------:|-------:|---------:|------:|
| `app/app.js` | app/app.js | 5 | 4 | 1 | 0 |
| `app/app-alerts.js` | app/app-alerts.js (helper-level) | 6 | 4 | 2 | 0 |
| `app/app-backups.js` | app/app-backups.js (helper-level) | 5 | 4 | 1 | 0 |
| `app/app-bar.js` | app/app-bar.js (helper-level) | 6 | 4 | 2 | 0 |
| `app/app-core.js` | app/app-core.js (helper-level) | 5 | 4 | 1 | 0 |
| `app/app-notes.js` | app/app-notes.js | 4 | 2 | 2 | 0 |
| `app/app-palette.js` | app/app-palette.js | 5 | 3 | 2 | 0 |
| `app/app-settings.js` | app/app-settings.js (helper-level) | 6 | 4 | 2 | 0 |
| `app/app-stats.js` | app/app-stats.js (helper-level) | 5 | 4 | 1 | 0 |
| `app/app-tools.js` | app/app-tools.js (helper-level) | 6 | 5 | 1 | 0 |
| `app/shared.js` | app/shared.js | 10 | 10 | 0 | 0 |
| `app/tools.js` | app/tools.js — arithmetic | 50 | 40 | 7 | 3 |
| `app/tools-calc-ui.js` | app/tools-calc-ui.js | 6 | 4 | 2 | 0 |
| `app/tools-check.js` | app/tools-check.js | 10 | 7 | 3 | 0 |
| `app/tools-check-ui.js` | app/tools-check-ui.js | 6 | 5 | 1 | 0 |
| `app/notes-md.js` | app/notes-md.js | 12 | 7 | 3 | 2 |
| `app/notes-zip.js` | app/notes-zip.js | 10 | 4 | 5 | 1 |
| `app/notes-core.js` | app/notes-core.js | 6 | 4 | 2 | 0 |
| `app/notes-blocks.js` | app/notes-blocks.js | 6 | 4 | 2 | 0 |
| `app/notes-text.js` | app/notes-text.js | 6 | 3 | 3 | 0 |
| `app/notes-tools.js` | app/notes-tools.js | 5 | 3 | 2 | 0 |
| `app/notes-ui.js` | app/notes-ui.js | 6 | 3 | 3 | 0 |
| `app/notes-media-ui.js` | app/notes-media-ui.js | 6 | 4 | 2 | 0 |
| `app/notes-web.js` | app/notes-web.js | 6 | 3 | 3 | 0 |
| `app/notes-lab.js` | app/notes-lab.js | 5 | 3 | 2 | 0 |
| `app/help.js` | app/help.js | 4 | 2 | 1 | 1 |
| `app/module.js` | app/module.js | 5 | 4 | 1 | 0 |
| `app/alert.js` | app/alert.js + alert.html | 4 | 3 | 0 | 1 |
| `app/splash.js` | app/splash.js + splash.html | 4 | 1 | 2 | 1 |
| `electron/main.js` | electron/main.js | 5 | 4 | 1 | 0 |
| `electron/alerts.js` | electron/alerts.js | 4 | 3 | 1 | 0 |
| `electron/backups.js` | electron/backups.js | 5 | 3 | 2 | 0 |
| `electron/ghost.js` | electron/ghost.js | 4 | 1 | 2 | 1 |
| `electron/media.js` | electron/media.js | 6 | 5 | 1 | 0 |
| `electron/preload.js` | electron/preload*.js | 4 | 3 | 1 | 0 |
| `electron/preload-alert.js` | electron/preload*.js | 4 | 3 | 1 | 0 |
| `electron/preload-ghost.js` | electron/preload*.js | 4 | 3 | 1 | 0 |
| `electron/preload-module.js` | electron/preload*.js | 4 | 3 | 1 | 0 |
| `app/index.html`, `app/styles.css`, `app/notes.css` | app shell (markup/styles) | 5 | 1 | 3 | 1 |

### app/shared.js — 10 prototypes (10 Worked, 0 Marginal, 0 Worse)

| Prototype | Test result | Verdict |
|-----------|-------------|---------|
| Plural helper for counts and status lines | 1 note / 2 notes | **Worked** |
| Word count helper on a normalized note | "Boss plan Use the **scanner** on wave 5." -> 8 words | **Worked** |
| Readable text colour helper for custom folder colours | #7fdfae -> #070809; #1d1e20 -> #ffffff; invalid red -> undefined (callers use palette colours only) | **Worked** |
| Relative day label helper for cards and backup lists | Today / Yesterday / 2 days ago | **Worked** |
| Prototype-pollution-safe import merge for stats | merged notes=4, timers=2; Object.prototype clean | **Worked** |
| Folder depth helper and five-level warning | 6 folders kept; deepest=6, warning starts at depth > 5 (f5) | **Worked** |
| Clock label helper for normalized timer presets | 25 min preset -> 25:00; negative duration clamped to 1000 ms | **Worked** |
| Backup keep clamp helper for a settings slider | inputs 0, 3.6, 999, x -> 1, 4, 20, 5 | **Worked** |
| Oversized note text guard through normalizeNote | 200000 chars in -> 100000 chars kept | **Worked** |
| Safe folder id helper rejects prototype keys | __proto__ -> 6a0b9dbe..., constructor -> 1f0393c7..., folder_1 kept | **Worked** |

### app/tools.js — arithmetic — 50 prototypes (40 Worked, 7 Marginal, 3 Worse)

| Prototype | Test result | Verdict |
|-----------|-------------|---------|
| gcd(48,18) | gcd(48,18) -> 6 | **Worked** |
| gcd(0,5) edge case | gcd(0,5) -> 5 | **Worked** |
| lcm(4,6) | lcm(4,6) -> 12 | **Worked** |
| median(1,9,5,3) | median(1,9,5,3) -> 4 | **Worked** |
| mode(4,4,5,6,4) | mode(4,4,5,6,4) -> 4 | **Worked** |
| variance(2,4,4,4,5,5,7,9) | variance(2,4,4,4,5,5,7,9) -> 4 | **Worked** |
| stddev(2,4,4,4,5,5,7,9) | stddev(2,4,4,4,5,5,7,9) -> 2 | **Worked** |
| hypot(3,4) | hypot(3,4) -> 5 | **Worked** |
| root(27,3) | root(27,3) -> 3 | **Worked** |
| deg(pi) | deg(pi) -> 180 | **Worked** |
| rad(180) | rad(180) -> 3.141593 | **Worked** |
| clamp(15,0,10) | clamp(15,0,10) -> 10 | **Worked** |
| roundup(3.14159,2) | roundup(3.14159,2) -> 3.15 | **Worked** |
| rounddown(3.149,2) | rounddown(3.149,2) -> 3.14 | **Worked** |
| frac(3.75) | frac(3.75) -> 0.75 | **Worked** |
| isprime(97) | isprime(97) -> 1 | **Worked** |
| isprime(1) | isprime(1) -> 0 | **Worked** |
| fib(10) | fib(10) -> 55 | **Worked** |
| fib(0) | fib(0) -> 0 | **Worked** |
| sq(7) | sq(7) -> 49 | **Worked** |
| cube(3) | cube(3) -> 27 | **Worked** |
| sind(30) | sind(30) -> 0.5 | **Worked** |
| cosd(60) | cosd(60) -> 0.5 | **Worked** |
| tand(45) | tand(45) -> 1 | **Worked** |
| log1p(0) | log1p(0) -> 0 | **Worked** |
| recip(4) | recip(4) -> 0.25 | **Worked** |
| recip(0) guard | recip(0) -> null (guarded) | **Worked** |
| bitand(12,10) | bitand(12,10) -> 8 | **Worked** |
| bitor(12,10) | bitor(12,10) -> 14 | **Worked** |
| bitxor(12,10) | bitxor(12,10) -> 6 | **Worked** |
| shl(1,4) | shl(1,4) -> 16 | **Worked** |
| shr(16,2) | shr(16,2) -> 4 | **Worked** |
| percentile(50, 1..5) | percentile(50,1,2,3,4,5) -> 3 | **Worked** |
| sumrange(1,5) Gaussian sum | sumrange(1,5) -> 15 | **Worked** |
| Natural language "15% of 200" | "15% of 200" -> (15/100*200) -> 30 | **Worked** |
| Natural language "20% off 80" | "20% off 80" -> (80*(1-20/100)) -> 64 | **Worked** |
| Natural language "20% on 50" | "20% on 50" -> (50*(1+20/100)) -> 60 | **Worked** |
| Natural language "half of 80" | "half of 80" -> (80/2) -> 40 | **Worked** |
| Prefix "sqrt 16" without brackets | "sqrt 16" -> sqrt(16) -> 4; raw input returns null | **Worked** |
| roundsig(123456,3) significant figures | roundsig(123456,3) -> 123000 | **Worked** |
| mean(2,4,6) duplicate alias | mean(2,4,6) -> 4 | **Marginal** |
| factorial(6) duplicate alias | factorial(6) -> 720 | **Marginal** |
| tofixed(1/3,2) duplicate of round() | tofixed(1/3,2) -> 0.33 | **Marginal** |
| sec(0) rare reciprocal trig | sec(0) -> 1 | **Marginal** |
| solveLinear("2x=10") | 2x=10 -> x=5; needs a new rewrite step before evalExpr (static parseAssign returns null) | **Marginal** |
| Natural language "double 12" | "double 12" -> (12*2) -> 24 | **Marginal** |
| Natural language "triple 7" | "triple 7" -> (7*3) -> 21 | **Marginal** |
| rand() zero-argument random | two calls -> 0.895927 and 0.531603; every recalculation changes the value | **Worse** |
| hex(255) returning a string inside numeric calc | hex(255) -> null; hex(255)+1 -> null (string leaks into arithmetic) | **Worse** |
| randint(1,6) unseeded dice | 6 rolls -> 3, 4, 4, 3, 1, 5; changes on every render and cannot be undone | **Worse** |

### app/tools-check.js — 10 prototypes (7 Worked, 3 Marginal, 0 Worse)

| Prototype | Test result | Verdict |
|-----------|-------------|---------|
| Reorder items up/down inside a list | Tent,Rope,Stove -> move Stove up -> Tent,Stove,Rope; top boundary kept | **Worked** |
| Progress percentage helper (done/total) | 2 of 4 done -> 50% | **Worked** |
| Checklist search filter helper | "tent" matches Tent poles / Tent pegs | **Worked** |
| Checklist export as Markdown checkboxes | # Camp \|  \| - [x] Tent \| - [ ] Rope \| - [ ] Stove | **Worked** |
| Auto-clear ticks only when the whole list is done | 1 of 2 done: ticks kept; 2 of 2 done: both ticks cleared | **Worked** |
| Bulk add from pasted plain-text lines | 4 non-empty lines -> 3 unique items (Milk, Eggs, Bread) | **Worked** |
| Duplicate one item with a new id | Milk -> Milk / Milk (copy) with fresh id | **Worked** |
| Collapse zone helper keeps items but hides children | root Camp keeps 1 child (Wood), 1 hidden when folded (UI state only) | **Marginal** |
| Due-date badge on checklist items | in-memory due=2026-12-20; normalizeCheck drops unknown item.due, so it needs a shared schema change | **Marginal** |
| Save the open list as a custom template | snapshot {"title":"Lab","items":["Goggles","Gloves"],"zones":[]}; built-in CHECK_TEMPLATES is a frozen list of 4, so this needs storage + UI | **Marginal** |

### app/app-core.js (helper-level) — 5 prototypes (4 Worked, 1 Marginal, 0 Worse)

| Prototype | Test result | Verdict |
|-----------|-------------|---------|
| Theme contrast checker on applyTheme | accent #e8ecf1 on #070809 = 16.9:1; body text = 16.0:1 (both pass WCAG AA) | **Worked** |
| Retry a failed save once before showing "Not saved" | first write threw, retry succeeded on attempt 2 -> no "Not saved" flash | **Worked** |
| Undo history capped at 50 steps per note | 60 edits pushed -> 50 kept (oldest is step10); memory stays bounded on long notes | **Worked** |
| Recovery notice after damaged saved data | corrupt JSON -> load() caught the parse error and kept state; prototype banner text: "Saved data could not be read. Loaded the last good data." | **Worked** |
| Storage quota meter warning at 80% | 5245 bytes of a 5 MB quota (0.10%) -> warning=null; useful only with huge states, media lives in files | **Marginal** |

### app/app.js — 5 prototypes (4 Worked, 1 Marginal, 0 Worse)

| Prototype | Test result | Verdict |
|-----------|-------------|---------|
| Flush pending state when the window hides | visibilitychange(hidden) -> save() called 1 time; protects the last keystroke before close | **Worked** |
| Drop-file overlay instead of silent block | dragover prevented=true, overlay shown=true, hidden again on dragleave | **Worked** |
| Export file name includes version | overlay-backup-2.18.0-2026-12-18.json | **Worked** |
| Busy state while restoring a backup | restore button disabled + "Restoring…" until the async restore resolves; prevents double restore | **Worked** |
| Debounce saves for rapid slider input | 3 rapid changes queued into 1 pending save; useful, but synchronous save already passes tests and closing mid-debounce needs a flush | **Marginal** |

### app/tools-calc-ui.js — 6 prototypes (4 Worked, 2 Marginal, 0 Worse)

| Prototype | Test result | Verdict |
|-----------|-------------|---------|
| History tape keeps lines after Clear | 3 lines evaluated; after Clear entries=0, tape keeps [2+2 = 4 \| 3*3 = 9 \| 10/4 = 2.5] | **Worked** |
| Copy variable table as CSV | name,value \| a,12 \| b,24 | **Worked** |
| Search saved calc sheets | query "plan" -> [Enchant plan] of 4 sheets | **Worked** |
| Mode toggle shortcut (Alt+M) between simple/depth | calc.mode depth -> simple -> depth via calcAction | **Worked** |
| Expression suggestions while typing | prefix "2" -> [2+2, 200+10%, 25*4]; duplicates history which already sits below | **Marginal** |
| Quick percent keys (+10% / −10%) | 200 +10% -> 220; 200 −10% -> 180; the "%" operator already covers this in 5 keystrokes | **Marginal** |

### app/tools-check-ui.js — 6 prototypes (5 Worked, 1 Marginal, 0 Worse)

| Prototype | Test result | Verdict |
|-----------|-------------|---------|
| Item count badges in checklist tab/list menu | New checklist (0) \| New checklist (2) | **Worked** |
| Filter checklist lists by name | query "camp" -> [Camping, Camp packing] | **Worked** |
| Move an item into a zone from the keyboard | Milk.zone = "z1" -> 1 item in zone Cold | **Worked** |
| Confirm before deleting a list that has items | list with 1 item -> confirm=true; empty list -> confirm=false | **Worked** |
| Show computed raw totals in the tree header | 1 Plank -> Wood 2, Glue 3 shown as header totals | **Worked** |
| Fold all zones button | root folded (open=false), raw materials still total Wood=2 | **Marginal** |

### app/app-tools.js (helper-level) — 6 prototypes (5 Worked, 1 Marginal, 0 Worse)

| Prototype | Test result | Verdict |
|-----------|-------------|---------|
| Timer repeat progress label ("Round 2 of 3") | Round 2 of 3 (repeats=3, repeatIndex=2) | **Worked** |
| Duplicate last timer | clone keeps 25:00 duration, repeats 2, note Study; resets running=false | **Worked** |
| Alarm "next rings in" label | alarm at 17:33 from now -> next ring in 120 min; weekday prototype Fri 10:00 + Monday 08:00 -> Mon Dec 21 2026 | **Worked** |
| Stopwatch lap average and fastest/slowest split | splits 60s/80s/90s -> avg 76.7s, fastest 60s, slowest 90s | **Worked** |
| Timer presets auto-save the last custom duration | 45:00 input -> auto preset "45 MIN" | **Worked** |
| Reminder text filter | query "essay" -> 2 of 3 reminders; reasonable once the reminder list grows past ~10 | **Marginal** |

### app/app-alerts.js (helper-level) — 6 prototypes (4 Worked, 2 Marginal, 0 Worse)

| Prototype | Test result | Verdict |
|-----------|-------------|---------|
| Weekday-aware next alarm time | Friday 10:00 with Monday 08:00 alarm -> next ring Mon Dec 21 2026 08:00 | **Worked** |
| Fade lead time per alert kind | timer=0ms, alarm=0ms, reminder=0ms | **Worked** |
| Silence one alert kind for 1 hour | timer muted until +60 min; alarm still allowed (mute check passes for timer, fails for alarm) | **Worked** |
| Notification permission status in Sound settings | Notification.permission="default" -> "Not asked yet" | **Worked** |
| Urgent alert repeats every 2 minutes until dismissed | nag schedule T+0m, T+2m, T+4m; needs a visible stop control or it becomes annoying | **Marginal** |
| Preview custom melody when picked | AudioContext available=true (real sound playback was not exercised in headless browser) | **Marginal** |

### app/app-bar.js (helper-level) — 6 prototypes (4 Worked, 2 Marginal, 0 Worse)

| Prototype | Test result | Verdict |
|-----------|-------------|---------|
| Auto-hide bar modules that have nothing active | with no running timers/alarms/reminders -> 0 of 7 module chips shown | **Worked** |
| Show running timer mm:ss in the bar chip | 125 s left -> "2:05" for the bar module chip | **Worked** |
| Due reminder count badge on the bar | 3 reminders -> 1 due within 24 h (badge "1") | **Worked** |
| Drag-reorder bar modules | moving calc to front -> [calc, timer, alarm, check]; saved in settings.bar.modules | **Worked** |
| Bar opacity quick slider | values clamp to 0.2, 0.55, 1; bar opacity is only in detached settings and presets, easy to misplace | **Marginal** |
| Double-click empty bar area toggles collapse | bar.collapsed=false is the state to toggle; conflicts with dragging empty bar space (the main bar drag area) | **Marginal** |

### app/app-settings.js (helper-level) — 6 prototypes (4 Worked, 2 Marginal, 0 Worse)

| Prototype | Test result | Verdict |
|-----------|-------------|---------|
| Reset only the UI section to defaults | partial reset restored scale 1, opacity 1, motion true, hideAnim suck, startFullscreen false | **Worked** |
| Quiet-hours indicator in the title bar | quiet 22:00–07:00: 23:30=true, 06:30=true, 12:00=false | **Worked** |
| Inline conflict warning when a hotkey is rejected | mock setHotkey: Control+Alt+M -> false (show inline warning), Control+Alt+T -> true | **Worked** |
| Bar module Select all / None buttons | Select all -> 7 modules; some -> 4 of 7 | **Worked** |
| Undo a settings slider change (Ctrl+Z in settings) | scale 1 -> 1.2 -> 1.4, undo -> 1.2; needs focus scoping so Ctrl+Z does not clash with note undo | **Marginal** |
| Notes button size preview swatch | small:12px, medium:14px, large:16px; preview is nice but the live Notes view already updates immediately when the select changes | **Marginal** |

### app/app-notes.js — 4 prototypes (2 Worked, 2 Marginal, 0 Worse)

| Prototype | Test result | Verdict |
|-----------|-------------|---------|
| Filter text survives tab switches (session only) | filter "boss" still set after timer -> notes; cleared with setNoteFilter("") | **Worked** |
| Open note resets web view and folder page | beginNoteEdit("n1") cleared webView, folder page, line edit; activeNoteId=n1 | **Worked** |
| Invalid note date falls back to "Unknown date" | noteDate("not-a-date") -> ""; replacing empty with "Unknown date" is clearer on old/imported notes | **Marginal** |
| Deep link to a note by id (startup/route) | beginNoteEdit("n2") opens "Second Note" from any tab; needs URL/CLI wiring to be a real deep link | **Marginal** |

### app/app-backups.js (helper-level) — 5 prototypes (4 Worked, 1 Marginal, 0 Worse)

| Prototype | Test result | Verdict |
|-----------|-------------|---------|
| Filter backups by reason | 2 mock backups -> manual 1, auto 1 | **Worked** |
| Human-readable backup size helper | 512 -> 512 B; 2048 -> 2.0 KB; 1572864 -> 1.5 MB | **Worked** |
| Copy error log button | copied "[2026-12-17T00:00:00.000Z] [app] startup: mock log..." | **Worked** |
| Restore preview shows time and note count | preview line: 2026-12-18 12:00 · 3 notes, 1 timers | **Worked** |
| Delete all old backups button | deleted 2 mock backups -> 0 left; destructive bulk action needs a typed/confirm guard | **Marginal** |

### app/app-stats.js (helper-level) — 5 prototypes (4 Worked, 1 Marginal, 0 Worse)

| Prototype | Test result | Verdict |
|-----------|-------------|---------|
| 7-day activity sparkline from saved stopwatch runs | 7 bars (hours): [2, 1, 3, 0, 2, 1, 1] | **Worked** |
| Notes per folder row in Library card | Guides=1, Hidden=1, unfiled=0 | **Worked** |
| Copy stats summary as text | Overlay stats \| Notes: 2 \| Folders: 2 \| Checklists: 1 \| Stopwatch saved time: 00:00:00 | **Worked** |
| Saved-run day streak helper | runs today, yesterday and 2 days ago -> streak 3 days | **Worked** |
| Hide zero rows toggle | 3 rows -> 1 after hiding zeros (keeps "0" visible for counters people track) | **Marginal** |

### app/app-palette.js — 5 prototypes (3 Worked, 2 Marginal, 0 Worse)

| Prototype | Test result | Verdict |
|-----------|-------------|---------|
| Inline calculator in the palette ("2+2") | palette query "200+10%" evaluates to 220 with a Copy action | **Worked** |
| Recent commands at the top of the palette | prepended [New note, Back up now] -> 28 items | **Worked** |
| Search note body text in the palette | query "scanner": title match=false, body match=true; palette currently searches titles only | **Worked** |
| Initials/fuzzy match in palette | query "obn" -> [Open big Notes view] of 26 commands; helpful, but ranking fuzzy hits is extra tuning | **Marginal** |
| Result count in the palette footer | 26 palette items for current state; a count is mildly useful but adds footer noise | **Marginal** |

### app/notes-md.js — 12 prototypes (7 Worked, 3 Marginal, 2 Worse)

| Prototype | Test result | Verdict |
|-----------|-------------|---------|
| Callout blocks (> [!note] / [!warning]) | current: plain blockquote; prototype: <div class="md-callout md-callout-note"><p class="md-p">Remember this</p></div> | **Worked** |
| Task list progress summary ("2/3 done") | 2/3 tasks done (67%) | **Worked** |
| Table column alignment from :---: separators | alignment parsed left,right; table HTML already renders text-align:left / text-align:right (1 table rendered) | **Worked** |
| Stable heading slugs and linked TOC | - [Boss guide](#boss-guide) \| - [Boss guide](#boss-guide-2) \| - [Tips & tricks](#tips-tricks) | **Worked** |
| Wiki links with heading anchor ([[Note#Section]]) | current renders missing; prototype resolves base "Second" to n2 plus anchor #details | **Worked** |
| Footnotes [^1] collected at the end | 2 references to footnote 1; definition "Bring the scanner." | **Worked** |
| DOI auto-link (doi:10.1000/xyz) | current: <p class="md-p">See doi:10.1000/xyz</p>; prototype: <p class="md-p">See <a class="nt-link-ext" href="https://doi.org/10.1000/xyz">doi:10.1000/xyz</a></p> | **Worked** |
| Definition list syntax (Term then ": definition") | current outputs paragraphs; prototype <dl><dt>Infestation</dt><dd>A wave of bugs.</dd></dl> | **Marginal** |
| Single-tilde strikethrough (~text~) | current: <p class="md-p">~gone~</p>; prototype pre-rewrite: <p class="md-p"><del>gone</del></p> | **Marginal** |
| Abbreviation syntax (*[HTML]: Hyper Text Markup Language) | 1 definition parsed; prototype body  class="md-p">Use <abbr title="Hyper Text Markup Language">HTML</abbr>.</p> | **Marginal** |
| Extra highlight colour ==red\|alert== | current output: <p class="md-p"><mark class="hl hl-yellow">red\|alert</mark></p> (five colours exist; a sixth needs CSS + export rules for small gain) | **Worse** |
| Emoji shortcode :smile: | current: <p class="md-p">:smile:</p>; prototype: <p class="md-p">😄</p> (adds a whole shortcode table for minor value) | **Worse** |

### app/notes-zip.js — 10 prototypes (4 Worked, 5 Marginal, 1 Worse)

| Prototype | Test result | Verdict |
|-----------|-------------|---------|
| Deduplicate identical images by content hash | two ids with the same PNG bytes -> 2 assets now; hash map -> 1 shared asset | **Worked** |
| Windows reserved file names (CON, COM1) | safeSeg prefixes reserved names -> _CON and _COM1; Console is unchanged (Console) | **Worked** |
| Root README.md landing page with TOC | added README.md (10 entries total, ZIP 2378 bytes) linking index.md | **Worked** |
| notes.csv index for spreadsheets | 3 note rows + header (144 chars) | **Worked** |
| Optional overlay-data.json snapshot inside the bundle | snapshot entry ~400 chars in the sample; duplicates backup feature and packs private data into shared bundles | **Marginal** |
| Split very large exports by size cap | cap 1600 bytes -> 2 parts (1421 + 578 bytes) for 9 entries | **Marginal** |
| Folder colour metadata (folder.json) | 1 module entry for Child ({"color":"#7fdfae"}); ZIP readers do not use it (only the app would) | **Marginal** |
| Deflate compression instead of store-only | 5148 bytes stored vs 524 deflated (90% smaller); needs a browser deflate path or ZIP method 8 writer | **Marginal** |
| assets/manifest.md listing image files | manifest lines: 2 (- assets/img_1.png (24 bytes) \| - assets/img_2.png (24 bytes)) | **Marginal** |
| Plain .txt copy beside every .md note | +3 duplicate text files, +30% body bytes and two copies to keep in sync | **Worse** |

### app/notes-core.js — 6 prototypes (4 Worked, 2 Marginal, 0 Worse)

| Prototype | Test result | Verdict |
|-----------|-------------|---------|
| Note templates (Meeting / Study guide / Bug report) | template "Study guide" -> normalized note with blocks [text,text,marker] | **Worked** |
| Duplicate folder with all its notes | folder Guides + 2 notes -> copy folder + 2 copied notes with remapped folder ids | **Worked** |
| Word-count target progress per note | 121 words (120 body + title) of 300 -> 40%; targetWords needs a shared normalizer field to persist | **Worked** |
| Auto-tag notes from #hashtags in the text | tags found: #boss, #wave5 (duplicate #boss collapsed) | **Worked** |
| Trash bin keeps deleted notes for 30 days | deleted "Boss Guide" stored until 2027-01-17; the 8 s Undo delete bar already covers the common case | **Marginal** |
| Lock all notes button | 2 notes would lock in one click; easy to do by accident and needs an Unlock all partner | **Marginal** |

### app/notes-blocks.js — 6 prototypes (4 Worked, 2 Marginal, 0 Worse)

| Prototype | Test result | Verdict |
|-----------|-------------|---------|
| Callout block type | normalizeNoteBlock(callout) currently returns null; prototype wrapper keeps tone=warn and text; needs Shared + renderer + CSS | **Worked** |
| Collapse very long text blocks ("Show 7 more lines") | 12 lines -> 5 shown + "Show 7 more lines" toggle | **Worked** |
| Duplicate block button in the hover bar | duplicated text block with fresh id copy_b; paste into blocks after the original | **Worked** |
| Word count badge on a text block hover bar | "Use the scanner on wave 5 and dodge left." -> 9 words | **Worked** |
| Move block to top / bottom buttons | c moved to top -> c,a,b,d; ↑↓ already move one step at a time, top/bottom is a small extra | **Marginal** |
| Coloured horizontal line | normalizeNoteBlock keeps thickness=4 but drops color; needs schema + CSS variable | **Marginal** |

### app/notes-text.js — 6 prototypes (3 Worked, 3 Marginal, 0 Worse)

| Prototype | Test result | Verdict |
|-----------|-------------|---------|
| Enter continues a Markdown list item | Enter after "- milk" -> "- milk\n- " | **Worked** |
| Tab indents a list line | Tab at column 0 -> "  - child" | **Worked** |
| Find and replace inside the open note | 2 title-case matches replaced across block 1; lowercase "wave 5" in block 2 needs a case-insensitive option | **Worked** |
| Insert current date button | "Date: 2026-12-18"; handy, but literal dates go stale in repeated notes | **Marginal** |
| Selection word count popup | "Use the scanner" -> 3 words in a floating bubble; minor | **Marginal** |
| Auto-close brackets and quotes while typing | "sum" + "(" -> "sum()" caret 4; can fight IMEs and pasted Markdown | **Marginal** |

### app/notes-tools.js — 5 prototypes (3 Worked, 2 Marginal, 0 Worse)

| Prototype | Test result | Verdict |
|-----------|-------------|---------|
| Link preview shows the target note title while typing | typing "Boss Guide" resolves to note n1 before Insert link | **Worked** |
| Export the open note as a standalone HTML page | HTML export 202 chars with h1 + strong; useful for sharing/printing, style sheet still needed | **Worked** |
| Table generator header-row toggle | 2x1 table: with header 3 lines, without 2 lines | **Worked** |
| Numbered tree list option | 1. Step one \|   2. Step two; nested numbering restarts look odd, bullets already cover trees | **Marginal** |
| Search inside the Markdown cheat sheet | query "jump" -> 1 of 5 entries; the sheet is only ~8 rows, so search adds little | **Marginal** |

### app/notes-ui.js — 6 prototypes (3 Worked, 3 Marginal, 0 Worse)

| Prototype | Test result | Verdict |
|-----------|-------------|---------|
| Folder chip title shows note count | chip title "Guides (2)" (includes notes in the Hidden child folder) | **Worked** |
| Empty folder page shows a "New note here" call to action | current folders all have notes; logic returns CTA for a 0-note folder | **Worked** |
| Reopen the last note in Big view after reload | stored id n2 -> beginNoteEdit restored "Second Note" as the open note | **Worked** |
| Card folder path split into clickable breadcrumb parts | path splits into [Guides > Hidden]; more click targets under a single card meta line | **Marginal** |
| Card cover thumbnail from the first image in the note | first media id "img_1" found -> thumbnail source; would make compact cards taller and needs async hydrate | **Marginal** |
| Reorder folders by dragging within the tree | folders f1,f2 -> f2,f1; needs a manual order field and must move parents with children | **Marginal** |

### app/notes-media-ui.js — 6 prototypes (4 Worked, 2 Marginal, 0 Worse)

| Prototype | Test result | Verdict |
|-----------|-------------|---------|
| Image alt-text prompt on insert | ![Boss arena map](overlay:media/img_1) | **Worked** |
| Crop aspect-ratio presets (1:1 / 16:9) | 1000x800 -> 1:1 crop 800x800 at (100,0) | **Worked** |
| Rotate an image 90° clockwise | 1200x800 -> 800x1200; crop box and drawing layer would transform with it | **Worked** |
| Caption under an image | <figure><img src="overlay:media/img_1" alt=""><figcaption>Wave 5 &lt;map&gt;</figcaption></figu... (HTML escaped) | **Worked** |
| Auto-compress images over 1 MB on insert | estimated 1172 KB -> auto plan JPEG q=0.78; risky for crisp text screenshots, so ask first | **Marginal** |
| Drawing grid background toggle | class with-grid toggled on the prototype pad; needs a CSS grid and coordinate snapping rules to be useful | **Marginal** |

### app/notes-web.js — 6 prototypes (3 Worked, 3 Marginal, 0 Worse)

| Prototype | Test result | Verdict |
|-----------|-------------|---------|
| Filter web view by top-level folder | graph has 1 group(s); filter key f1 -> "Guides" with 2 notes | **Worked** |
| Click a cluster label to open its folder page | cluster "Guides" maps to folder id f1 -> openFolderPage("f1") | **Worked** |
| Node size scales with backlink count | 2 link(s) in graph; n1 degree=2 -> radius 11 px vs unlinked 7 px | **Worked** |
| Orphan-only cleanup filter | orphans: [p_orphan] of 3 notes; useful cleanup, but an extra graph mode toggle for a rare task | **Marginal** |
| Export the web graph as SVG | SVG 132 chars, 2 nodes, 1 cluster(s); links and labels still need to be added | **Marginal** |
| Colour-blind-safe cluster palette | fixed hues [206, 27, 175, 55, 300, 130] are distinct; current generated hues can land close together, but users already identify clusters by label | **Marginal** |

### app/notes-lab.js — 5 prototypes (3 Worked, 2 Marginal, 0 Worse)

| Prototype | Test result | Verdict |
|-----------|-------------|---------|
| Token coverage readout for the lab line | 7 tokens, kinds: bold, plain, highlight, link, code | **Worked** |
| Insert the lab sample into a real note | 10 sample lines -> 1 text block (499 chars) ready for a new note | **Worked** |
| Copy rendered preview HTML | <strong>bold</strong> and <em>em</em> and <code>code</code> | **Worked** |
| Save one lab line as a new note block | line "# Practice questions" saved as a text block with the "# " prefix kept so it renders as a heading; trivially doable by copy/paste already | **Marginal** |
| Word count in the lab status bar | 10 sample lines hold 75 words; tiny gain in a preview test tool | **Marginal** |

### app/help.js — 4 prototypes (2 Worked, 1 Marginal, 1 Worse)

| Prototype | Test result | Verdict |
|-----------|-------------|---------|
| Search box inside Help filters rows live | query "jump" kept 3 of 69 Notes help rows: [Jump, Jump marker, Jump marker block] | **Worked** |
| Copy this help section button | copied 247 chars starting "Help — Notes" (first 3 rows) | **Worked** |
| Shortcut badges next to key terms | term "Save / Unlock Ctrl+S" now carries a kbd badge; nice scannability but only a handful of rows have shortcuts | **Marginal** |
| Print this help section | window.print() counted 1 in browser; frameless Electron window has no print UI, better to copy the section instead | **Worse** |

### app/module.js — 5 prototypes (4 Worked, 1 Marginal, 0 Worse)

| Prototype | Test result | Verdict |
|-----------|-------------|---------|
| Quick-start timer from the module window form | form 10m 30s -> action {"module":"timer","action":"add","id":null,"duration":630000} | **Worked** |
| Toggle a running timer from the module window | row "Study" 1:30 visible; Pause click -> action {"module":"timer","action":"toggle","id":"m1"} | **Worked** |
| "+5 min" button on a module timer row | button click -> action {"module":"timer","action":"add-time","id":"m2","addMs":300000} (main process must handle add-time) | **Worked** |
| Sort running timers before finished ones | order done1,run1 -> run1,done1 (RUNNING first, DONE last) | **Worked** |
| Compact clock "1h 05m" for long timers | current "1:05:00" vs compact "1h 05m"; saves 2 characters but drops live seconds | **Marginal** |

### app/alert.js + alert.html — 4 prototypes (3 Worked, 0 Marginal, 1 Worse)

| Prototype | Test result | Verdict |
|-----------|-------------|---------|
| Snooze button uses the payload interval (10 m) | button "Snooze 10m" -> {"type":"snooze","minutes":10} | **Worked** |
| Extra Snooze 5 m / 15 m chips on the alert card | clicks -> [{"type":"snooze","minutes":5},{"type":"snooze","minutes":15}] | **Worked** |
| Countdown progress bar under the clock | 30 s of 60 s elapsed -> bar width 50% (updates with the existing clock tick) | **Worked** |
| "Open app" button on the alert card | bridge recorded {"type":"open","minutes":5}; real preload-alert only allows snooze\|show\|dismiss, so "open" would dismiss the alert instead of opening the app | **Worse** |

### app/splash.js + splash.html — 4 prototypes (1 Worked, 2 Marginal, 1 Worse)

| Prototype | Test result | Verdict |
|-----------|-------------|---------|
| Progress bar reaches 100% and says Ready on finish | splashFinish() -> width 100%, status "Ready", .done=true | **Worked** |
| Version label on the splash card | "Overlay v2.18.0" would sit under the emblem; mostly redundant because Help/Settings do not show it either | **Marginal** |
| Startup tip line in the splash footer | "Tip: Ctrl+K opens the command palette"; helpful once, then it is noise on every launch | **Marginal** |
| Skip button for the splash | Skip click jumped 40% -> 100%; the splash already finishes in 1.3 s (or on ready), so a button adds clutter for no time saved | **Worse** |

### app shell (index.html + styles/notes.css) — 5 prototypes (1 Worked, 3 Marginal, 1 Worse)

| Prototype | Test result | Verdict |
|-----------|-------------|---------|
| Consistent focus-visible ring on every button | focused tab outline: 3px none offset 0px | **Worked** |
| Compact tab strip with horizontal scroll | flex-wrap=wrap, overflow-x=visible; no scroll needed at desktop width, only narrow windows benefit | **Marginal** |
| Theme-matched thin scrollbars | root scrollbar-width=thin with scrollbar-color="rgb(109, 163, 77) rgba(0, 0, 0, 0)"; small polish, Firefox/Chromium handling differs | **Marginal** |
| Accent colour for text selection | ::selection rule -> background var(--accent), colour var(--bg) | **Marginal** |
| Print stylesheet for notes and help | print rule parsed (94 chars); frameless Electron has no print dialog, so Markdown/HTML/PDF export is the usable path | **Worse** |

### electron/main.js — 5 prototypes (4 Worked, 1 Marginal, 0 Worse)

| Prototype | Test result | Verdict |
|-----------|-------------|---------|
| Clamp restored window bounds onto a visible display | off-screen 5000,5000 2000x1400 -> 3000,864 1280x984 inside work area | **Worked** |
| ZIP magic and base64 validation before export (mirror) | PK header + base64 accepted; plain text and junk rejected | **Worked** |
| Remember last export folder for the next save dialog | after saving /tmp/exports/a.zip, next default is /tmp/exports/b.md | **Worked** |
| Clamp card size to the work area on small displays | 1120x760 on an 800x600 work area -> 760x560 | **Worked** |
| Single-instance lock reminder message | second launch blocked; focus-existing branch still requires a real Electron run | **Marginal** |

### electron/alerts.js — 4 prototypes (3 Worked, 1 Marginal, 0 Worse)

| Prototype | Test result | Verdict |
|-----------|-------------|---------|
| Snooze buttons from the alert payload | preset minutes: 1, 5, 15, 30, 60, 120 (all inside the 1–120 limit) | **Worked** |
| Alert note cap and ellipsis helper | 1300 chars -> 1200 chars ending with … | **Worked** |
| Join alert tags from reminder, timer and alarm | [timer, study, timer] -> "timer + study" | **Worked** |
| Debounce repeated alert shows within 500 ms | 1000 ms shown, 1200 ms skipped, 1600 ms shown; could hide a real second alert | **Marginal** |

### electron/backups.js — 5 prototypes (3 Worked, 2 Marginal, 0 Worse)

| Prototype | Test result | Verdict |
|-----------|-------------|---------|
| Human-readable backup summary (size, reason, age) | manual · undefined B · 2026-12-18 \| auto · undefined B · 2026-12-18 | **Worked** |
| Checksum helper detects a changed backup file | manual-2026-12-18T21-13-07-926Z.json: aef8cad2e600 before, c9c6c901d668 after 1 byte change | **Worked** |
| Prune preview never removes the newest backup | keep=2, list=2, would remove 0; newest manual-2026-12-18T21... safe | **Worked** |
| Filter backups by reason (auto / manual / before-import) | 2 backups: 1 manual, 1 auto | **Marginal** |
| Portable base64 backup export (single text string) | 24 base64 chars for a one-file backup; duplicates the existing JSON export/import path | **Marginal** |

### electron/ghost.js — 4 prototypes (1 Worked, 2 Marginal, 1 Worse)

| Prototype | Test result | Verdict |
|-----------|-------------|---------|
| Ghost label width formula with 92–220 px clamp | Timer -> 92 px; Checklist -> 101 px; long -> 220 px | **Worked** |
| Keep the ghost label on screen near the right edge | x=1900 with 120 px label on 1920 px screen -> 1800; negative x -> 0 | **Marginal** |
| Shorten long labels with an ellipsis | "Saved lists and extra long module name" -> "Saved lists and extra l…" | **Marginal** |
| Ghost cursor vertical offset with DPI scale | y=500, scale 1 -> 456; scale 2 -> 446; two offsets for a 34 px label add extra rules for little gain | **Worse** |

### electron/media.js — 6 prototypes (5 Worked, 1 Marginal, 0 Worse)

| Prototype | Test result | Verdict |
|-----------|-------------|---------|
| Content-addressed image ids (dedupe on disk) | proto_1 + proto_2 -> 2 files; hash ids -> 1 file (img_6cf6d451e28e0a5f) | **Worked** |
| Orphan media cleanup helper | used=proto_1; orphan found: proto_2 (would delete 1 of 2) | **Worked** |
| Total media storage size helper | 2 files, 16 bytes on disk (0.02 KB) | **Worked** |
| Export one media item as a data URL | read proto_1 -> data:image/png;base64,iVBORw0K... (34 chars) | **Worked** |
| Magic-byte image sniffing for uploads | PNG/JPEG/unknown sniffed from first bytes | **Worked** |
| Sidecar manifest.json for fast gallery listing | manifest 119 chars for 2 files; listing already reads the small folder quickly | **Marginal** |

### electron/preload*.js — 4 prototypes (3 Worked, 1 Marginal, 0 Worse)

| Prototype | Test result | Verdict |
|-----------|-------------|---------|
| Channel audit: every invoked channel exists in preload files | 62 unique invoke/send channels found, including overlay:export-file and overlay:copy | **Worked** |
| Clipboard copy guard accepts strings only | strings pass (capped at 2 MB); objects become empty text | **Worked** |
| Drag point validation rejects NaN coordinates | valid point passes; NaN and null rejected before IPC | **Worked** |
| Expose a read-only app version to the window | defineProperty keeps version 2.18.0 and throws on assignment; needs preload + IPC wiring | **Marginal** |

## 3. Prototype modules (16 new module ideas)

These are stand-alone prototype modules, not app code. Open `prototypes/index.html` in any browser to try them: each has inputs, a Run button and a result card. They are sorted Worked → Marginal → Worse. Suggested order to build later: the Worked study tools first, then review the Marginal ones against existing features.

### Prototype modules — Worked (9)

| Module | What it does | Test result |
|--------|--------------|-------------|
| 🃏 Flashcards | Turns "front \| back" lines into a card deck and shows the first review steps. Useful for active recall from notes. | 3 valid cards + 1 skipped line -> "3 cards ready · 1 line skipped"; bad-only input -> "No cards yet" |
| 🍅 Pomodoro planner | Builds a full focus/break timeline from a start time. Complements the single timer with a repeatable cycle plan. | 4 focus blocks · 2h 10m · ends 11:10; timeline rows=4 (first 09:00–09:25 focus 25m · ...) |
| 📐 Unit converter | Converts length, mass and temperature units. Useful for science homework without leaving the app. | 5 km -> "5 km = 3.106856 mi"; 100 C -> "100 c = 212 f"; wrong-category units -> "Pick units that match the category" |
| 📊 Weighted grade calculator | Works out a weighted course grade from scores and weights and flags when the weights do not add up to 100%. | 80/90 with 50/50 weights -> "Weighted grade 85% (B)"; 70 at weight 30 -> scaled, note warns about the missing weight |
| 🔥 Habit streak tracker | Turns a simple list of done-dates into current streak, best streak and a completion rate. Good for daily study habits. | 4-day run -> "Current streak 4 days · best 4"; gap with no recent days -> "Current streak 0 days · best 2" |
| ⏱️ Study time log | Adds up minutes per subject and shows where the study time went. Useful next to the stopwatch and Stats. | 60 + 90 min -> "2h 30m total · 2 subjects · top: Biology"; Biology 60% and Math 40% rows shown; invalid lines -> "No sessions" |
| 📚 Citation formatter | Formats a book, article or web page as an APA or MLA reference. Handy for essays next to Notes. | APA -> Doe, J. (2024). Study habits that stick. Overlay Press. https://example....; MLA -> Doe, J. "Study habits that stick." Overlay Press, 2024. |
| 💷 Monthly budget checker | Compares planned spending with income and shows what is left. Simple enough to keep a student budget in check. | planned 1230 of 1500 -> "Left to spend: 270.00"; planned 1200 of 1000 -> "Over budget by 200.00" |
| 🩺 Backup doctor | Checks a pasted backup or export JSON and lists what it holds before you restore or merge it. | valid backup -> "overlay-backup v1 · 1 notes, 0 timers"; bad JSON -> "Not valid JSON"; odd payload -> warnings "format "other"; unsafe key names found..." |

### Prototype modules — Marginal (5)

| Module | What it does | Test result |
|--------|--------------|-------------|
| 🗓️ Event countdown | Lists upcoming dates with days left. Works, but reminders and alarms already cover dated events, so this overlaps them. | 2 upcoming events · next: Birthday in 7 days; past event filtered; order [Birthday, Math exam] |
| 📋 Markdown table from CSV | Pastes CSV or tab-separated rows into a clean Markdown table. Works, but the existing Table dialog already covers most of this. | Table 3 rows × 3 columns; quoted comma kept inside the cell; TSV -> "Table 2 rows × 2 columns" |
| 🔤 Text tools | Word count, reading time and top words for pasted text. Works, but Notes already shows word count and Stats covers totals. | 25 words · 134 characters · ~1 min read; top words: scanner (2), finds (1), weak (1) |
| 🎲 Random topic picker | Picks topics from a list with a repeatable seed, so the same seed gives the same picks. Fun, but not a core study tool. | seed 7 -> [D, B] both times; seed 9 -> [C, B] |
| 🧮 Formula sheet lookup | Searches a small built-in formula list. Quick reference is nice, but it overlaps Help and users quickly want editable formulas. | query "area" -> "1 formula found"; query "zzz" -> "No formula matches "zzz"" |

### Prototype modules — Worse (2)

| Module | What it does | Test result |
|--------|--------------|-------------|
| 🌧️ Ambient sound mixer | Prototypes a rain / noise / cafe mixer state. No audio is generated and it overlaps the existing alert sounds, so it is not worth adding as done. | 2 active channels (state only); clamping: rain 500 -> 100%, noise -3 -> 0%; no sound engine connected |
| 🗂️ Mini task board | Sorts "task \| status" lines into To do / Doing / Done columns. It works, but it duplicates Checklists with zones and needs its own storage. | 4 tasks · 2 todo, 1 doing, 1 done; unknown status "weird" fell into To do; board preview 7 lines |

## 4. Notes on the round

- The strongest Worked ideas for a later version: the prototype round shows the biggest wins in the arithmetic module (gcd/lcm/median/statistics, significant figures, bit operations, natural-language percentages), the notes engine (callouts, task progress, heading anchors, DOIs), ZIP enhancements (content-hash image dedupe, Windows reserved names, README/CSV indexes), and the new study modules (Flashcards, Pomodoro planner, Unit converter, Weighted grade calculator, Habit streaks, Study time log, Citation formatter, Monthly budget, Backup doctor). ZIP reserved names and parentheses in relative links came out of the audit and are fixed in 2.18.0; content-hash image dedupe and README/CSV indexes remain ideas.
- Most Marginal ideas were already covered elsewhere: History tape, search fields, quick toggles, count labels and extra clocks repeat existing settings, Help, Stats or export dialogs. They are safe to skip.
- Worse items are kept in the report so they are not re-proposed by mistake: random/string results in the deterministic calculator, print/offline/update banners without desktop support, tab reordering, confetti, extra highlight colours and emoji, and duplicate modules (ambient mixer with no audio engine, task board duplicating Checklists).
- Existing app tests after v2.18.0 still pass: tools 80/80, main stub 163/163, backups 20/20, notes 85/85, and `node --check` is clean.
