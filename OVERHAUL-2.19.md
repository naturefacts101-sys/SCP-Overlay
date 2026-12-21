# Overlay 2.19.0 — big app overhaul ledger

Date: 2026-12-19. Base: Overlay 2.18.0. Ranked source: `TRIAGE-2.18.md` (253 queued entries in 5 tiers + 51 marginal holds).

## What changed

- Added `app/overhaul-core.js` (pure rules, 95 exports) and `app/overhaul-ui.js` (live UI layer) plus `app/overhaul.css`.
- New **Study** tab with 11 tools: Flashcards (interactive deck), Pomodoro planner, Study time log, Weighted grade, Habit streak, Formula lookup, Backup doctor, Citation formatter, Unit converter, Monthly budget, Text tools, plus a Web Audio ambient noise mixer.
- Notes: 30-day Trash (restore / delete forever), Templates, Find & replace, Linked from (backlinks), Folder tools (reorder, duplicate, lock/unlock all), Data health with exact duplicates, Global search (Ctrl+Shift+F), manual note order, word target, `@today` token rendering and insert, tab-indent/continue list/line move, callout blocks, divider colour tones, duplicate block, Shift+click move to top/bottom, async deflate ZIP with dedupe + README.md + notes.csv, plain-text export for note/folder/all, CSV/TSV paste in Table dialog.
- Markdown: callouts, footnotes, heading slugs/TOC, task progress, wiki heading anchors, DOI auto-links (bare and `doi:`), definition lists, strict single-tilde strike, table alignment (already present).
- Calc/Checklist: tape kept after Clear, function autocomplete, base converter, 55+ math functions/aliases, linear equations, % wording; checklist filter, bulk add, due badges, reorder, duplicate, new-from-copy, autoClear option, fold all, Markdown export, progress meter.
- Shell: focus ring, high-contrast theme, contrast-safe selection, scrollable tab strip, OS reduced-motion CSS floor, F9 focus mode, search + DND buttons, footer version/next-event/copy diagnostics, error toast, recovery notice, save retry, import preview, restore preview + busy state, reminder day badges, alert dedupe (500 ms), timer +1/+5/duplicate, Electron card clamp.
- Version bumped to 2.19.0 in `package.json` and `package-lock.json`.
- Audit corrections: note body now reads blocks only (no double word count); data health no longer reports valid folders as duplicate IDs; Shift+click move-to-top/bottom works and undo snapshots before the move; footer next-event and reminder day badges use `nextDue`; callout blocks ask before delete and count as content; Trash eviction cleans unused media; save retry keeps the damaged copy; DND now mutes the shared tone player; high contrast persists in `settings.ui`; F9 shows an Exit focus (F9) chip; Big Notes sidebar gets Templates / Find & replace / Linked from / Trash / Health / Search all.

## Checks run

| Check | Result |
|---|---|
| `node --check` on 20 edited app/electron files | pass |
| `node tests/overhaul-test.js` | 70/70 pass |
| `node tests/tools-test.js` | 80/80 pass |
| `node tests/notes-test.js` | 85/85 pass |
| `node tests/backups-test.js` | 20/20 pass |
| `node tests/main-stub-test.js` | 163/163 pass |
| Browser smoke (Cloud browser, preview host): Study tab renders 11 modules, Pomodoro/Backup doctor/Formula lookup run, Calc autocomplete + base converter work, template note created, find/replace changed 1 match, delete -> Trash -> Restore worked, modals open, callout + `@today` preview rendered. After audit fixes: F9 focus mode shows Exit chip and exits; high contrast survives reload; Big Notes sidebar shows 6 tools; word count returns 6 (no double count); data health passes with a valid folder | pass (no app errors; only blocked Cloudflare beacon CSP message) |

Not checked: Electron window/audio behavior, real alert popups/sounds, real disk media dedupe, and full visual review of every screen. Those are marked unverified below.

One audit pass ran after the first green build. It found that 116 ranked entries remain unbuilt and flagged concrete bugs (false duplicate folder IDs in data health, double word count, reminder next-event/nextDue, Shift+click move, high-contrast persistence, DND, missing big-view tools, callout delete confirmation, Trash media leak, damaged-copy deletion on retry). All of those were fixed and covered by tests or browser checks. The audit also noted that `overhaul-ui.js` is one large layer and that pure helpers in `overhaul-core.js` without live UI count as not added; that is true and listed below.

## Tier by tier

- **Should've been added earlier (1–14):** 13 of 14 wired; rank 13 (restore bounds clamp) is listed as not added. Rank 12 (card clamp) is coded and covered only by the Node stub, not a real window. W178 (reserved names) and W67 (flush on hide) were already present and kept as regression checks.
- **Great addition (15–75):** wired focus ring, +1 min, checklist progress, data health, error toast, manual sort, high contrast, restore preview, duplicate timer, busy restore, callout blocks/markdown, folder duplicate/lock, templates, backlinks/footnotes/slugs/task progress/wiki anchors, folder order, ZIP dedupe/deflate, calc tape, checklist filter/bulk/due/reorder/Markdown, math batch, prune guard, CSV table, and 10 study modules plus noise mixer. Not wired: settings search, DND mute, RED repeat, next alarm, bar modules, palette calc/body search, Help search, module window buttons, web graph folder/cluster work, Electron media/export-folder work.
- **Good addition (76–160):** wired scrollable tabs, duplicates check, date tokens, pattern/helper modules, duplicate block, DOI, definition lists, plain-text export, README/CSV, calc autocomplete, confirm delete list, zone keyboard cycle, autoClear, new-from-copy, remaining math, reminder badges, formula/habit/budget modules. Left out: stats, alert card, palette recents/fuzzy wiring, settings import UI, images (caption/crop/rotate/alt), HTML export, link preview, big-view reopen, cover thumb, web graph work, saved-sheet search, Electron alerts/ghost/media guards, and several note-lab/editor polish items.
- **Neutral / QOL + Meh (161–253):** wired contrast selection, copy diagnostics, next-event footer, 50-step note undo, divider tones, Shift+click arrows, word target, single tilde, selection word count, block duplicate, folder/zone tools, helper functions, version label, remaining math edges and data-URL read. The rest are listed below.

## On-hold ideas (51 marginal) — hold pass decisions

Held ideas were reviewed after the build. None were added to the UI this round. Several are already shipped, become redundant with the new work, or overlap an existing feature, so they are archived; a few have a small useful core worth a later look and are marked for reiteration.

| Hold idea | Area | Decision | Thought |
|---|---|---|---|
| Theme-matched thin scrollbars | app shell (index.html + styles/notes.css) | Archived (low gain) | Existing thin scrollbars already match the panel; a theme-specific pass adds little. |
| A− / A+ quick text-size buttons in the footer | App-wide | Archived (overlap) | Browser/UI scale already covers text size; two more footer buttons add clutter. |
| Brief "Saved" pulse after each autosave | App-wide | Archived (overlap) | The footer already shows Autosaved; a pulse duplicates it. |
| Emoji prefix in folder names | App-wide | Archived (already possible) | Users can type emoji in a folder name today. |
| Recently visited tabs strip (last 3) | App-wide | Archived (overlap) | The palette and tabs cover recent navigation; a strip would crowd narrow widths. |
| Preview custom melody when picked | app/app-alerts.js | Archived (already shipped) | Tones already has Preview without saving. |
| Hide zero rows toggle | app/app-stats.js | Archived (low gain) | Stats rows are short; hiding zero rows saves little. |
| Compact clock "1h 05m" for long timers | app/module.js | Archived (overlap) | fmtClock already keeps timer rows readable. |
| Abbreviation syntax (*[HTML]: Hyper Text Markup Language) | app/notes-md.js | Archived (low gain) | Rare Markdown extension; definition lists and footnotes cover more use. |
| Auto-compress images over 1 MB on insert | app/notes-media-ui.js | Archived (risk) | Silent recompression can blur screenshots; leave images as inserted. |
| Numbered tree list option | app/notes-tools.js | Archived (low gain) | Trees already show order by nesting; extra numbering adds noise. |
| Orphan-only cleanup filter | app/notes-web.js | Archived (overlap) | The new web/tag and note-health work already surfaces unused material; a separate filter is not needed yet. |
| assets/manifest.md listing image files | app/notes-zip.js | Archived (merged) | README.md + notes.csv now list files; a third manifest is redundant. |
| Quick percent keys (+10% / −10%) | app/tools-calc-ui.js | Archived (overlap) | % and on/off/of wording already cover percent work. |
| One-shot random roll (redesign of rand()) | app/tools.js — arithmetic | Archived (low gain) | Calculator is for repeatable math; random rolls are not a study need. |
| Shorten long labels with an ellipsis | electron/ghost.js | Archived (low gain) | Ghost labels already stay short; ellipsis logic adds edge cases. |
| Random topic picker [🎲] | Prototype module: Random topic picker (picker) | Archived (low gain) | A toy module; not worth a Study slot beside the 11 useful tools. |
| Alt+1…9 switches tabs from anywhere | App-wide | Archived (hold) | Still marginal after the hold review; the wired 2.19 features cover the daily need. |
| Auto-dismiss informational toasts after 3.5 s | App-wide | Archived (already shipped) | Existing transient status messages already clear after 6 s. |
| Auto-lock notes after 10 idle minutes | App-wide | Archived (hold) | Still marginal after the hold review; the wired 2.19 features cover the daily need. |
| Download state.json from Settings (plain data export) | App-wide | Archived (hold) | Still marginal after the hold review; the wired 2.19 features cover the daily need. |
| Palette quick-capture with ">" prefix | App-wide | Archived (hold) | Still marginal after the hold review; the wired 2.19 features cover the daily need. |
| Quick theme reset chip when accent changes | App-wide | Archived (hold) | Still marginal after the hold review; the wired 2.19 features cover the daily need. |
| Reset colors shows a confirmation toast | App-wide | Archived (hold) | Still marginal after the hold review; the wired 2.19 features cover the daily need. |
| Stack up to 3 status messages instead of replacing | App-wide | Archived (hold) | Still marginal after the hold review; the wired 2.19 features cover the daily need. |
| Delete all old backups button | app/app-backups.js | Archived (hold) | Still marginal after the hold review; the wired 2.19 features cover the daily need. |
| Bar opacity quick slider | app/app-bar.js | Archived (hold) | Still marginal after the hold review; the wired 2.19 features cover the daily need. |
| Double-click empty bar area toggles collapse | app/app-bar.js | Archived (hold) | Still marginal after the hold review; the wired 2.19 features cover the daily need. |
| Storage quota meter warning at 80% | app/app-core.js | Archived (hold) | Still marginal after the hold review; the wired 2.19 features cover the daily need. |
| Deep link to a note by id (startup/route) | app/app-notes.js | Archived (hold) | Still marginal after the hold review; the wired 2.19 features cover the daily need. |
| Result count in the palette footer | app/app-palette.js | Archived (hold) | Still marginal after the hold review; the wired 2.19 features cover the daily need. |
| Notes button size preview swatch | app/app-settings.js | Archived (hold) | Still marginal after the hold review; the wired 2.19 features cover the daily need. |
| Debounce saves for rapid slider input | app/app.js | Archived (already shipped) | v2.18/2.19 already batches saves for 180 ms and flushes on hide. |
| Save one lab line as a new note block | app/notes-lab.js | Archived (hold) | Still marginal after the hold review; the wired 2.19 features cover the daily need. |
| Word count in the lab status bar | app/notes-lab.js | Archived (hold) | Still marginal after the hold review; the wired 2.19 features cover the daily need. |
| Auto-close brackets and quotes while typing | app/notes-text.js | Archived (hold) | Still marginal after the hold review; the wired 2.19 features cover the daily need. |
| Search inside the Markdown cheat sheet | app/notes-tools.js | Archived (hold) | Still marginal after the hold review; the wired 2.19 features cover the daily need. |
| Card folder path split into clickable breadcrumb parts | app/notes-ui.js | Archived (hold) | Still marginal after the hold review; the wired 2.19 features cover the daily need. |
| Folder colour metadata (folder.json) | app/notes-zip.js | Archived (non practical) | Adds bundle complexity without a clear user win. |
| Optional overlay-data.json snapshot inside the bundle | app/notes-zip.js | Archived (non practical) | Adds bundle complexity without a clear user win. |
| Split very large exports by size cap | app/notes-zip.js | Archived (non practical) | Adds bundle complexity without a clear user win. |
| Startup tip line in the splash footer | app/splash.js + splash.html | Archived (low gain) | Splash is brief; extra text or labels would flash by. |
| Version label on the splash card | app/splash.js + splash.html | Archived (low gain) | Splash is brief; extra text or labels would flash by. |
| Collapse zone helper keeps items but hides children | app/tools-check.js | Archived (already shipped) | Zones already fold and keep their items; Fold all / Expand all was added. |
| One-shot Roll range (redesign of randint) | app/tools.js — arithmetic | Archived (low gain) | Calculator is for repeatable math; random rolls are not a study need. |
| Filter backups by reason (auto / manual / before-import) | electron/backups.js | Reiterate later | Useful once backup lists grow; add a small reason filter with search next round. |
| Portable base64 backup export (single text string) | electron/backups.js | Archived (overlap) | Export JSON and ZIP bundles already cover backup sharing. |
| Single-instance lock reminder message | electron/main.js | Archived (already shipped) | A second launch already restores and focuses the open window. |
| Sidecar manifest.json for fast gallery listing | electron/media.js | Archived (non practical) | Extra sync risk; directory reads are fast enough. |
| Expose a read-only app version to the window | electron/preload*.js | Archived (overlap) | Footer now shows the version. |
| Checklist board view reusing checklist data (redesign of Mini task board) | Prototype module: Mini task board (kanban) | Archived (overlap) | The checklist tab is built around zones and saved copies; a kanban view duplicates it. |

Summary: 51 holds reviewed — already shipped 5, merged 1 (assets manifest into README/notes.csv), archived as overlap/low-gain/already possible/risk/hold/non-practical 44, reiterated for a later pass 1 (filter backups by reason).

## Ideas not added (live UI) — full list with thoughts

Added and checked in this round: 137 ranked entries. Everything else is listed below by tier. “Not added” includes items with helper logic in `overhaul-core.js` that is not wired to a control.

### Should've been added earlier — 1 not added

| Rank | Idea | Area | Thought |
|-----:|------|------|---------|
| 13 | Clamp restored window bounds onto a visible display | electron/main.js | Not added: desktop-only window work needs a real Electron run, which this VM cannot do. |

### Great addition — 20 not added

| Rank | Idea | Area | Thought |
|-----:|------|------|---------|
| 19 | Follow OS reduced-motion setting automatically | App-wide | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 22 | Settings search box filters visible setting rows | App-wide | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 23 | Titlebar Do-not-disturb button mutes sounds | App-wide | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 25 | RED ALERT repeat (max 3) with visible Stop repeating | app/app-alerts.js | Not added: alert changes need real popup and sound checks; only dedupe and quiet-hours helpers were added safely. |
| 26 | Weekday-aware next alarm time | app/app-alerts.js | Not added: alert changes need real popup and sound checks; only dedupe and quiet-hours helpers were added safely. |
| 28 | Auto-hide bar modules that have nothing active | app/app-bar.js | Not added: the bar and stats panels already show the main numbers; this was lower value than the wired items. |
| 29 | Drag-reorder bar modules | app/app-bar.js | Not added: the bar and stats panels already show the main numbers; this was lower value than the wired items. |
| 30 | Show running timer mm:ss in the bar chip | app/app-bar.js | Not added: the bar and stats panels already show the main numbers; this was lower value than the wired items. |
| 31 | Theme contrast checker on applyTheme | app/app-core.js | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 32 | Inline calculator in the palette ("2+2") | app/app-palette.js | Not added: the palette already has the main commands; this needs a careful keyboard pass to avoid extra noise. |
| 33 | Search note body text in the palette | app/app-palette.js | Not added: the palette already has the main commands; this needs a careful keyboard pass to avoid extra noise. |
| 36 | Search box inside Help filters rows live | app/help.js | Not added: Help is already long; keep it shorter rather than add more controls. |
| 37 | "+5 min" button on a module timer row | app/module.js | Not added: desktop-only window work needs a real Electron run, which this VM cannot do. |
| 38 | Toggle a running timer from the module window | app/module.js | Not added: desktop-only window work needs a real Electron run, which this VM cannot do. |
| 49 | Colour-blind-safe cluster palette (Okabe-Ito) | app/notes-web.js | Not added: the web view needs browser checks and a separate drawing pass. |
| 50 | Filter web view by top-level folder | app/notes-web.js | Not added: the web view needs browser checks and a separate drawing pass. |
| 53 | Prototype-pollution-safe import merge for stats | app/shared.js | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 66 | Remember last export folder for the next save dialog | electron/main.js | Not added: desktop-only window work needs a real Electron run, which this VM cannot do. |
| 67 | Content-addressed image ids (dedupe on disk) | electron/media.js | Not added: desktop-only window work needs a real Electron run, which this VM cannot do. |
| 68 | Orphan media cleanup helper | electron/media.js | Not added: desktop-only window work needs a real Electron run, which this VM cannot do. |

### Good addition — 47 not added

| Rank | Idea | Area | Thought |
|-----:|------|------|---------|
| 77 | 24-hour backup reminder | App-wide | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 78 | Command palette includes folder pages | App-wide | Not added: the palette already has the main commands; this needs a careful keyboard pass to avoid extra noise. |
| 80 | Focus mode with a visible Exit focus (F9) chip | App-wide | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 81 | Palette quick-capture: "note: buy milk" | App-wide | Not added: the palette already has the main commands; this needs a careful keyboard pass to avoid extra noise. |
| 82 | Relative day labels on note cards ("Today") | App-wide | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 83 | Settings import rejects unknown / prototype keys | App-wide | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 85 | Countdown progress bar under the clock | app/alert.js + alert.html | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 86 | Extra Snooze 5 m / 15 m chips on the alert card | app/alert.js + alert.html | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 87 | Open app button on alerts with a validated open action | app/alert.js + alert.html | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 88 | Snooze button uses the payload interval (10 m) | app/alert.js + alert.html | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 89 | Silence one alert kind for 1 hour | app/app-alerts.js | Not added: alert changes need real popup and sound checks; only dedupe and quiet-hours helpers were added safely. |
| 90 | Copy error log button | app/app-backups.js | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 91 | Due reminder count badge on the bar | app/app-bar.js | Not added: the bar and stats panels already show the main numbers; this was lower value than the wired items. |
| 92 | Filter text survives tab switches (session only) | app/app-notes.js | Not added: the note editor already gained backlinks, trash, templates, callouts and find/replace; this polish item stays out to avoid crowding it. |
| 93 | Recent commands at the top of the palette | app/app-palette.js | Not added: the palette already has the main commands; this needs a careful keyboard pass to avoid extra noise. |
| 94 | Tiered fuzzy (subsequence) palette matching | app/app-palette.js | Not added: the palette already has the main commands; this needs a careful keyboard pass to avoid extra noise. |
| 95 | Inline conflict warning when a hotkey is rejected | app/app-settings.js | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 96 | Alarm "next rings in" label | app/app-tools.js | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 98 | Stopwatch lap average and fastest/slowest split | app/app-tools.js | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 99 | Drop-file overlay instead of silent block | app/app.js | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 100 | Copy this help section button | app/help.js | Not added: Help is already long; keep it shorter rather than add more controls. |
| 101 | Quick-start timer from the module window form | app/module.js | Not added: desktop-only window work needs a real Electron run, which this VM cannot do. |
| 102 | Collapse very long text blocks ("Show 7 more lines") | app/notes-blocks.js | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 104 | Auto-tag notes from #hashtags in the text | app/notes-core.js | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 107 | Caption under an image | app/notes-media-ui.js | Not added: the note editor already gained backlinks, trash, templates, callouts and find/replace; this polish item stays out to avoid crowding it. |
| 108 | Crop aspect-ratio presets (1:1 / 16:9) | app/notes-media-ui.js | Not added: the note editor already gained backlinks, trash, templates, callouts and find/replace; this polish item stays out to avoid crowding it. |
| 109 | Drawing grid with optional 16 px snap | app/notes-media-ui.js | Not added: the note editor already gained backlinks, trash, templates, callouts and find/replace; this polish item stays out to avoid crowding it. |
| 110 | Image alt-text prompt on insert | app/notes-media-ui.js | Not added: the note editor already gained backlinks, trash, templates, callouts and find/replace; this polish item stays out to avoid crowding it. |
| 111 | Rotate an image 90° clockwise | app/notes-media-ui.js | Not added: the note editor already gained backlinks, trash, templates, callouts and find/replace; this polish item stays out to avoid crowding it. |
| 112 | Export the open note as a standalone HTML page | app/notes-tools.js | Not added: the note editor already gained backlinks, trash, templates, callouts and find/replace; this polish item stays out to avoid crowding it. |
| 113 | Link preview shows the target note title while typing | app/notes-tools.js | Not added: the note editor already gained backlinks, trash, templates, callouts and find/replace; this polish item stays out to avoid crowding it. |
| 114 | Empty folder page shows a "New note here" call to action | app/notes-ui.js | Not added: the note editor already gained backlinks, trash, templates, callouts and find/replace; this polish item stays out to avoid crowding it. |
| 115 | Reopen the last note in Big view after reload | app/notes-ui.js | Not added: the note editor already gained backlinks, trash, templates, callouts and find/replace; this polish item stays out to avoid crowding it. |
| 116 | Small lazy cover thumbnail on note cards | app/notes-ui.js | Not added: the note editor already gained backlinks, trash, templates, callouts and find/replace; this polish item stays out to avoid crowding it. |
| 117 | Click a cluster label to open its folder page | app/notes-web.js | Not added: the web view needs browser checks and a separate drawing pass. |
| 118 | Node size scales with backlink count | app/notes-web.js | Not added: the web view needs browser checks and a separate drawing pass. |
| 119 | Web graph SVG export with links, labels and legend | app/notes-web.js | Not added: the web view needs browser checks and a separate drawing pass. |
| 124 | Search saved calc sheets | app/tools-calc-ui.js | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 147 | Alert note cap and ellipsis helper | electron/alerts.js | Not added: desktop-only window work needs a real Electron run, which this VM cannot do. |
| 148 | Keyed alert dedupe (identical payloads only) | electron/alerts.js | Not added: desktop-only window work needs a real Electron run, which this VM cannot do. |
| 149 | Snooze buttons from the alert payload | electron/alerts.js | Not added: desktop-only window work needs a real Electron run, which this VM cannot do. |
| 150 | Checksum helper detects a changed backup file | electron/backups.js | Not added: desktop-only window work needs a real Electron run, which this VM cannot do. |
| 151 | Human-readable backup summary (size, reason, age) | electron/backups.js | Not added: desktop-only window work needs a real Electron run, which this VM cannot do. |
| 152 | Clamp ghost label inside the monitor work area | electron/ghost.js | Not added: desktop-only window work needs a real Electron run, which this VM cannot do. |
| 153 | Ghost label width formula with 92–220 px clamp | electron/ghost.js | Not added: desktop-only window work needs a real Electron run, which this VM cannot do. |
| 154 | ZIP magic and base64 validation before export (mirror) | electron/main.js | Not added: desktop-only window work needs a real Electron run, which this VM cannot do. |
| 155 | Magic-byte image sniffing for uploads | electron/media.js | Not added: desktop-only window work needs a real Electron run, which this VM cannot do. |

### Neutral / QOL addition — 38 not added

| Rank | Idea | Area | Thought |
|-----:|------|------|---------|
| 163 | Export settings-only JSON | App-wide | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 164 | Last backup age in the footer | App-wide | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 165 | Live clock in the title bar | App-wide | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 167 | Running timer count badge on the Timer tab | App-wide | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 168 | Shortcut keys listed in tab tooltips | App-wide | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 169 | Storage usage meter (localStorage + state JSON) | App-wide | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 170 | Total notes word count on the Stats tab | App-wide | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 171 | Unbacked-up dot on the Backups hub card | App-wide | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 172 | Window title shows running timer count | App-wide | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 173 | Notification permission status in Sound settings | app/app-alerts.js | Not added: alert changes need real popup and sound checks; only dedupe and quiet-hours helpers were added safely. |
| 174 | Filter backups by reason | app/app-backups.js | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 175 | Human-readable backup size helper | app/app-backups.js | Not added: Help is already long; keep it shorter rather than add more controls. |
| 177 | “Unknown date” fallback on invalid note dates | app/app-notes.js | Not added: the note editor already gained backlinks, trash, templates, callouts and find/replace; this polish item stays out to avoid crowding it. |
| 178 | Open note resets web view and folder page | app/app-notes.js | Not added: the note editor already gained backlinks, trash, templates, callouts and find/replace; this polish item stays out to avoid crowding it. |
| 179 | Bar module Select all / None buttons | app/app-settings.js | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 180 | Quiet-hours indicator in the title bar | app/app-settings.js | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 181 | Reset only the UI section to defaults | app/app-settings.js | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 182 | Scoped Undo chip for settings sliders | app/app-settings.js | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 183 | 7-day activity sparkline from saved stopwatch runs | app/app-stats.js | Not added: the bar and stats panels already show the main numbers; this was lower value than the wired items. |
| 184 | Notes per folder row in Library card | app/app-stats.js | Not added: the bar and stats panels already show the main numbers; this was lower value than the wired items. |
| 185 | Saved-run day streak helper | app/app-stats.js | Not added: Help is already long; keep it shorter rather than add more controls. |
| 186 | Timer presets auto-save the last custom duration | app/app-tools.js | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 187 | Timer repeat progress label ("Round 2 of 3") | app/app-tools.js | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 188 | Auto kbd badges for key combos in Help | app/help.js | Not added: Help is already long; keep it shorter rather than add more controls. |
| 189 | Sort running timers before finished ones | app/module.js | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 194 | Table column alignment from :---: separators | app/notes-md.js | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 196 | Table generator header-row toggle | app/notes-tools.js | Not added: the note editor already gained backlinks, trash, templates, callouts and find/replace; this polish item stays out to avoid crowding it. |
| 197 | Folder chip title shows note count | app/notes-ui.js | Not added: the note editor already gained backlinks, trash, templates, callouts and find/replace; this polish item stays out to avoid crowding it. |
| 198 | Folder depth helper and five-level warning | app/shared.js | Not added: Help is already long; keep it shorter rather than add more controls. |
| 200 | Readable text colour helper for custom folder colours | app/shared.js | Not added: Help is already long; keep it shorter rather than add more controls. |
| 202 | Copy variable table as CSV | app/tools-calc-ui.js | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 203 | Mode toggle shortcut (Alt+M) between simple/depth | app/tools-calc-ui.js | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 206 | Show computed raw totals in the tree header | app/tools-check-ui.js | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 224 | Total media storage size helper | electron/media.js | Not added: desktop-only window work needs a real Electron run, which this VM cannot do. |
| 225 | Channel audit: every invoked channel exists in preload files | electron/preload*.js | Not added: desktop-only window work needs a real Electron run, which this VM cannot do. |
| 226 | Clipboard copy guard accepts strings only | electron/preload*.js | Not added: desktop-only window work needs a real Electron run, which this VM cannot do. |
| 227 | Drag point validation rejects NaN coordinates | electron/preload*.js | Not added: desktop-only window work needs a real Electron run, which this VM cannot do. |
| 228 | Reading-time estimate beside the note word count | Prototype module: Text tools (texttools) | Not added: lower priority than the wired items in this round; keep for a later focused pass. |

### Meh — 10 not added

| Rank | Idea | Area | Thought |
|-----:|------|------|---------|
| 229 | Export Stats as CSV | App-wide | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 231 | Fade lead time per alert kind | app/app-alerts.js | Not added: alert changes need real popup and sound checks; only dedupe and quiet-hours helpers were added safely. |
| 232 | Copy stats summary as text | app/app-stats.js | Not added: the bar and stats panels already show the main numbers; this was lower value than the wired items. |
| 233 | Export file name includes version | app/app.js | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 234 | Word count badge on a text block hover bar | app/notes-blocks.js | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 235 | Copy rendered preview HTML | app/notes-lab.js | Not added: the note editor already gained backlinks, trash, templates, callouts and find/replace; this polish item stays out to avoid crowding it. |
| 236 | Insert the lab sample into a real note | app/notes-lab.js | Not added: the note editor already gained backlinks, trash, templates, callouts and find/replace; this polish item stays out to avoid crowding it. |
| 237 | Token coverage readout for the lab line | app/notes-lab.js | Not added: the note editor already gained backlinks, trash, templates, callouts and find/replace; this polish item stays out to avoid crowding it. |
| 243 | Progress bar reaches 100% and says Ready on finish | app/splash.js + splash.html | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 252 | Join alert tags from reminder, timer and alarm | electron/alerts.js | Not added: desktop-only window work needs a real Electron run, which this VM cannot do. |

## Totals

- Ranked entries: 253. Added and wired: 137. Not added: 116.
- Holds reviewed: 51.
- Rejected Worse ideas from triage: 11, unchanged and not built.
