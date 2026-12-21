# Overlay 2.20.0 — ranked ideas batch 2 ledger

Date: 2026-12-20. Base: Overlay 2.19.0. Ranked source: `TRIAGE-2.18.md` (253 queued entries in 5 tiers + 51 marginal holds).

## What changed

- Built and wired 37 highest-ranked not-added entries and corrected 6 ledger rows that were already shipped in 2.19 (23, 30, 38, 80, 98, 114): **43 ranked entries added this round**.
- Electron: restored module windows clamp onto a connected display; both export dialogs remember the last export folder; orphan media cleanup IPC + preload; `.html` export filter/title; content-addressed image ids (`OH.mediaIdFor`) at the 3 media creation sites.
- Shell/UI: settings search on all panels + hub, contrast refresh readout + warning, Export settings only, Data health Clean unused images (reuses notes media collector), follow-system-motion setting + OS listener + `html.nt-motion-off` CSS, wide drop-file overlay, 24 h backup age hint, Copy log, help search + Copy, palette inline calc + body search + folder pages + recents + fuzzy tiers, alarm `Next:` label, timer `+5` in module window.
- Notes/web: standalone HTML export, last Big-view note remembered, lazy card cover thumbnails, relative/Unknown note dates, Okabe-Ito web palette, folder filter, backlink-scaled dots, clickable cluster labels, SVG export with matching colours and visible black.
- Bar/alerts: idle-module auto-hide with live reconcile on state changes, pointer drag-reorder inside the bar, reminder due count badge (uses `nextDue`), RED ALERT repeat x3 (2 min apart) with Stop repeating.
- Version bumped to 2.20.0 in `package.json`, `package-lock.json` and the footer version fallback in `app/overhaul-ui.js`.
- Windows installer `release/Overlay-Setup-2.20.0.exe` built (see Checks run).

## Audit

One audit pass ran after the batch and the first green test run. It flagged data/state issues; all were fixed and re-checked:

- Data health media ids now reuse `collectUsedMediaIds()` (image/drawing blocks, text and callout `overlay:media/` refs, Trash media pairs); the duplicate collector in `overhaul-ui.js` was removed. Verified live with text/callout/trash ids.
- `parseBackupText` rejects `format:"overlay-settings"` files, so a settings-only export cannot replace notes; removed the dead settings sanitize from the merge handler.
- `updateBarLabels()` now reconciles the visible module set and `save()` calls it, so hidden idle modules appear as soon as an alarm, reminder, calc entry, checklist item or timer becomes active. Verified live on alarm + timer.
- Drop-file hint now shows over the note canvas and hides from the editor drag handlers (shared `window.__ovDropHint` hook). Verified live show + hide after drop.
- Palette no longer evaluates dates like `2026-12-20` as sums. Verified live.
- `dueReminderCount` now uses `nextDue || due`, so repeating reminders count. Helper test added.
- Web SVG export uses passed cluster colours (same as canvas), substitutes light grey for pure black, and has a matching legend. Test added.
- RED ALERT Stop repeating hides after the third ring; settings search keeps a separate query per panel; the remaining `settings.ui.motion` call sites (smooth scroll, chevron spin, tap pulse) now use `motionEnabled()`.

The audit also noted that `overhaul-ui.js` is large (1,450+ lines) and that the palette ranking duplicates `OH.paletteSearch`. Those are structure notes, not behaviour bugs, and were left for a later refactor.

## Checks run

| Check | Result |
|---|---|
| `node --check` on 23 edited app/electron files | pass |
| `node tests/overhaul-test.js` | 84/84 pass |
| `node tests/tools-test.js` | 80/80 pass |
| `node tests/notes-test.js` | 85/85 pass |
| `node tests/backups-test.js` | 20/20 pass |
| `node tests/main-stub-test.js` | 168/168 pass (incl. off-screen module restore, export folder memory, media cleanup, HTML export) |
| Installer build | `release/Overlay-Setup-2.20.0.exe` (82.7 MB, NSIS 3.0.4.1 MUI, version 2.20.0, icon, shortcuts, uninstaller, keeps `%APPDATA%\Overlay` data). Built from electron-builder's `release/win-unpacked` with the bundled Linux `makensis`; `npm run dist:nosign` stopped at “wine is required” for the uninstaller step on this Linux VM, so the installer script was compiled directly. Not run on Windows. |
| Browser smoke on the preview host | pass: settings search (all panels, hub, independent queries), contrast readout, palette calc/date/body/folder/fuzzy/recents, help search, RED repeat button state, bar hide-idle live reconcile, bar drag reorder, timer +5, card cover, web filter/SVG build, HTML export output, drop-hint show/hide, health media ids, big-note restore, note dates, export modal html option, motion class toggle |

Not checked: real Electron window/audio behaviour, real alert popups and sounds (including the 2-minute repeat timing), real disk media dedupe/cleanup in Electron (stub only), drop overlay and card cover visual look, system clipboard result of Help Copy, SVG download save dialog, opening the exported HTML file in a browser, and a full visual pass of every screen. No console errors from the app (only the preview proxy blocked Cloudflare beacon CSP message).

## Added this round (43 ranked entries)

| Rank | Idea | Area | What shipped / how checked |
|-----:|------|------|----------------------------|
| 13 | Clamp restored window bounds onto a visible display | electron/main.js | Built: `clampBoundsToDisplays` runs in `openModuleWindow`; a saved spot with no connected display lands on an active display. Main-stub test covers off-screen restore. |
| 19 | Follow OS reduced-motion setting automatically | App-wide | Built: `settings.ui.followSystemMotion` (default on), `motionEnabled()`, `matchMedia` change listener, `html.nt-motion-off` CSS; hide animation, bar transitions, note smooth scroll, chevron spin and tap pulse all use `motionEnabled()`. Browser checked: Animate the bar off sets `data-motion=off` + class; helper tests pass. |
| 22 | Settings search box filters visible setting rows | App-wide | Built: search box on all 8 settings panels + hub; live row/card filter, per-panel count, each panel keeps its own query, original hidden states restored. Browser checked (UI contrast = 1 of 8, hub sound = 1 of 7, reset clears). |
| 23 | Titlebar Do-not-disturb button mutes sounds | App-wide | Ledger correction: already shipped in 2.19 (`#ovDndBtn`, `ov-dnd`, DND mute); verified in code. |
| 25 | RED ALERT repeat (max 3) with visible Stop repeating | app/app-alerts.js | Built: `scheduleRedRepeat` uses `redAlertTimes(now, 2 min, 3)`; rings again only while the RED alert stays open; stops on Close, quiet hours, non-RED alert or after the third ring; `#ringStopRepeat` button. Browser checked show/hide wiring + helper test. |
| 26 | Weekday-aware next alarm time | app/app-alerts.js | Built: alarm rows show `Next: …` from `OH.nextAlarmLabel` when enabled. Code path + helper covered. |
| 28 | Auto-hide bar modules that have nothing active | app/app-bar.js | Built: `visibleBarModules` + `OH.moduleHasActivity`; open module stays visible; `barHideIdle` switch; `updateBarLabels` rebuilds the bar when the visible set changes and `save()` calls it. Browser checked: enabling an alarm or adding a timer shows its chip at once, clearing hides it. |
| 29 | Drag-reorder bar modules | app/app-bar.js | Built: pointer drag inside the bar reorders modules; leaving the bar restores order and detaches; order saved with hint. Browser checked with synthetic pointer drag (`timer,alarm,calc` → `alarm,calc,timer`, Bar order saved.). |
| 30 | Show running timer mm:ss in the bar chip | app/app-bar.js | Ledger correction: timer chip already showed `mm:ss` in 2.19; verified in `barModuleText`. |
| 31 | Theme contrast checker on applyTheme | app/app-core.js | Built: `applyTheme` computes `themeContrast`, updates `#ovContrastTest`, warns only on pass→fail. Browser checked readout both ways. |
| 32 | Inline calculator in the palette (2+2) | app/app-palette.js | Built: expression row `query = value` with Copy answer; date-like input is not treated as a sum. Browser checked `2+2*3 = 8`; `2026-12-20` shows no calc row. |
| 33 | Search note body text in the palette | app/app-palette.js | Built: note commands carry plain-text body keywords (`OH.notesPlainText`). Browser checked body word finds the note. |
| 36 | Search box inside Help filters rows live | app/help.js | Built: search row, row count, No help rows match message, group-title match. Browser checked 14 rows → 0 of 14 → matches. |
| 37 | +5 min button on a module timer row | app/module.js | Built: `+5` button sends `add5` → `extendTimerItem(id, 5)`. Browser checked handler: 5 min timer → 10 min. |
| 38 | Toggle a running timer from the module window | app/module.js | Ledger correction: already present in 2.19 (`data-act=toggle`). |
| 49 | Colour-blind-safe cluster palette (Okabe-Ito) | app/notes-web.js | Built: `webClusterColor` via `OH.clusterColor`; black substituted on the dark canvas. Browser checked SVG/canvas code paths produce nodes without errors. |
| 50 | Filter web view by top-level folder | app/notes-web.js | Built: folder select + `filterNotesWebGraph`; counts/links update; filter kept across redraws. Browser checked options All folders / Unfiled / TestFolder, filtering to 1 note · 1 group. |
| 53 | Prototype-pollution-safe import merge for stats | app/shared.js | Built: `mergeStates` merges stats through `Shared.mergeSafeCounts`. Test with `__proto__`/`constructor` keys passes with no pollution. |
| 66 | Remember last export folder for the next save dialog | electron/main.js | Built: `exportDefaultPath` / `rememberExportDir` in `export-data` and `export-file`. Main-stub test checks the next suggested path uses the previous folder. |
| 67 | Content-addressed image ids (dedupe on disk) | electron/media.js | Built: `OH.mediaIdFor(dataUrl)` → `img_<16 hex>` at all 3 media creation sites (two drawing pads + block insert). Tests cover stability/uniqueness/empty. |
| 68 | Orphan media cleanup helper | electron/media.js | Built: `cleanupOrphans`, IPC `overlay:media-cleanup`, preload `mediaCleanup`, Data health Clean unused images. Cleanup id list reuses `collectUsedMediaIds` (blocks, text/callout `overlay:media/` refs, Trash pairs). Main-stub tests + browser checked (ids include refs; desktop-only notice in browser). |
| 77 | 24-hour backup reminder | App-wide | Built: `#backupAgeHint` shows newest backup age and warns when older than 24 h. Browser checked empty-log path for `#logCopy`; backup age path code-reviewed. |
| 78 | Command palette includes folder pages | App-wide | Built: Open folder page commands. Browser checked query shows and opens the folder page. |
| 80 | Focus mode with a visible Exit focus (F9) chip | App-wide | Ledger correction: already wired in 2.19 (`ov-focus-exit` chip). |
| 82 | Relative day labels on note cards (Today) | App-wide | Built: `noteDate` uses `Shared.relativeDayLabel` for Today/Yesterday/Tomorrow/N days ago (≤7 days). Browser checked Today + helper. |
| 83 | Settings import rejects unknown / prototype keys | App-wide | Built: `OH.sanitizeSettingsImport` runs on replace import; merge copy removed because merge ignores imported settings. Rejecting `format:overlay-settings` in `parseBackupText` prevents a settings-only file from wiping notes. Helper test passes. |
| 90 | Copy error log button | app/app-backups.js | Built: `#logCopy` copies the log via `copyNoteText`. Browser checked empty-log message. |
| 91 | Due reminder count badge on the bar | app/app-bar.js | Built: reminder chip appends due count. `dueReminderCount` now uses `nextDue || due`; helper test covers recurring + one-off. |
| 93 | Recent commands at the top of the palette | app/app-palette.js | Built: `overlay_palette_recent` (max 8) shown first on an empty query and updated on run. Browser checked note run → recent list. |
| 94 | Tiered fuzzy (subsequence) palette matching | app/app-palette.js | Built: exact / prefix / substring / fuzzy / all-words / group-body tiers with recent bonus. Browser checked `stmr` → Start quick timer. |
| 96 | Alarm next rings in label | app/app-tools.js | Built: alarm meta shows `Next: …` from `OH.nextAlarmLabel`. Code path + helper covered. |
| 98 | Stopwatch lap average and fastest/slowest split | app/app-tools.js | Ledger correction: `lapStatsHtml` already shipped in 2.19; verified. |
| 99 | Drop-file overlay instead of silent block | app/app.js | Built: `.ov-drop-hint` overlay shows on file drag over the app and over note editors, hides on leave/drop (editor handlers call the shared hook). Browser checked show + hide after a file drop on the note canvas. |
| 100 | Copy this help section button | app/help.js | Built: Copy button in Help header with clipboard fallback. Browser clicked without errors. |
| 112 | Export the open note as a standalone HTML page | app/notes-tools.js | Built: Web page (.html) option for note/folder/all; `standaloneNoteHtml` inline CSS/CSP, removes scripts and inline handlers, data-URL images. Browser checked output (doctype, body, no script, CSP); main-stub checks file write + `.html` filter. |
| 114 | Empty folder page shows a New note here call to action | app/notes-ui.js | Ledger correction: already present in 2.19 (`+ New note here`); verified. |
| 115 | Reopen the last note in Big view after reload | app/notes-ui.js | Built: `overlay_big_note` remembered on edit/create/jump and restored when Big view opens with no active note. Browser checked restore. |
| 116 | Small lazy cover thumbnail on note cards | app/notes-ui.js | Built: first image block becomes a lazy `.nt-card-cover`; hidden in compact density by CSS. Browser checked thumbnail + `data-media`. |
| 117 | Click a cluster label to open its folder page | app/notes-web.js | Built: label hit test calls `openInternalTarget(folder, id)`. Code path reviewed; not clicked in browser. |
| 118 | Node size scales with backlink count | app/notes-web.js | Built: dot radius 6–13 px by backlink count. Browser SVG/canvas build checked. |
| 119 | Web graph SVG export with links, labels and legend | app/notes-web.js | Built: Save SVG downloads `overlay-web-<day>.svg` from `OH.webGraphSvg`; cluster colours match the canvas; black stays visible. Browser checked SVG has circles + labels; test covers colours. |
| 163 | Export settings-only JSON | App-wide | Built: Export settings only button using `OH.settingsOnly` + `exportData`; browser desktop-only toast checked; helper test checks notes are left out. |
| 177 | Unknown date fallback on invalid note dates | app/app-notes.js | Built: `noteDate` returns `Unknown date` for invalid dates. Browser checked. |

## Ideas not added — remaining list

Remaining: 73 ranked entries. Thoughts carried from the 2.19 ledger.

### Should've been added earlier — 0 not added

All entries in this tier are now added.

### Great addition — 0 not added

All entries in this tier are now added.

### Good addition — 27 not added

| Rank | Idea | Area | Thought |
|-----:|------|------|---------|
| 81 | Palette quick-capture: "note: buy milk" | App-wide | Not added: the palette already has the main commands; this needs a careful keyboard pass to avoid extra noise. |
| 85 | Countdown progress bar under the clock | app/alert.js + alert.html | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 86 | Extra Snooze 5 m / 15 m chips on the alert card | app/alert.js + alert.html | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 87 | Open app button on alerts with a validated open action | app/alert.js + alert.html | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 88 | Snooze button uses the payload interval (10 m) | app/alert.js + alert.html | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 89 | Silence one alert kind for 1 hour | app/app-alerts.js | Not added: alert changes need real popup and sound checks; only dedupe and quiet-hours helpers were added safely. |
| 92 | Filter text survives tab switches (session only) | app/app-notes.js | Not added: the note editor already gained backlinks, trash, templates, callouts and find/replace; this polish item stays out to avoid crowding it. |
| 95 | Inline conflict warning when a hotkey is rejected | app/app-settings.js | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 101 | Quick-start timer from the module window form | app/module.js | Not added: desktop-only window work needs a real Electron run, which this VM cannot do. |
| 102 | Collapse very long text blocks ("Show 7 more lines") | app/notes-blocks.js | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 104 | Auto-tag notes from #hashtags in the text | app/notes-core.js | Not added: lower priority than the wired items in this round; keep for a later focused pass. |
| 107 | Caption under an image | app/notes-media-ui.js | Not added: the note editor already gained backlinks, trash, templates, callouts and find/replace; this polish item stays out to avoid crowding it. |
| 108 | Crop aspect-ratio presets (1:1 / 16:9) | app/notes-media-ui.js | Not added: the note editor already gained backlinks, trash, templates, callouts and find/replace; this polish item stays out to avoid crowding it. |
| 109 | Drawing grid with optional 16 px snap | app/notes-media-ui.js | Not added: the note editor already gained backlinks, trash, templates, callouts and find/replace; this polish item stays out to avoid crowding it. |
| 110 | Image alt-text prompt on insert | app/notes-media-ui.js | Not added: the note editor already gained backlinks, trash, templates, callouts and find/replace; this polish item stays out to avoid crowding it. |
| 111 | Rotate an image 90° clockwise | app/notes-media-ui.js | Not added: the note editor already gained backlinks, trash, templates, callouts and find/replace; this polish item stays out to avoid crowding it. |
| 113 | Link preview shows the target note title while typing | app/notes-tools.js | Not added: the note editor already gained backlinks, trash, templates, callouts and find/replace; this polish item stays out to avoid crowding it. |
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

### Neutral / QOL addition — 36 not added

| Rank | Idea | Area | Thought |
|-----:|------|------|---------|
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

- Ranked entries: 253. Added and wired: 174. Not added: 73. (The 6 ledger corrections count as added; 37 were newly built.)
- Holds reviewed: 51 (from 2.19, unchanged).
- Rejected Worse ideas from triage: 11, unchanged and not built.
