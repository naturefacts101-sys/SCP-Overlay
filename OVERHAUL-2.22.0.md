# Overlay 2.22.0 — Calc fix, Update hub, drawn icons, held batch

Date: 2026-12-21. Base: Overlay 2.21.1 (`main` `0b3e67b0f721fbd31a9f708bbfa80ba44d781c57`).

## What changed

- **Calc → Build plan → "Send to a checklist" fixed.** `app/tools.js` `planToList()` called `checkAction` and `findList` inside its own IIFE, so they were out of scope. It now calls `window.Tools.checkAction` (from `tools-check.js`) and looks the new list up on `check.lists`. The button says "Sent to checklist" for 1.2 s. Test added in `tests/tools-test.js` (Build × 3 with `a = 12`, `b = 30` gives items `a × 36` and `b × 90`; empty plan still refuses).
- **2.21.1 daily-use report changes** (`REPORT-2.21.1.md`):
  - Timer rows are slim (111 px): time, state, note and progress on the left; labelled buttons Pause / +1 / +5 / Copy / Pin / Reset / Delete. Urgency and sound sit in a folded `Options` `<details>`, which stays open across re-renders. Alarms and reminders use the same Options fold.
  - Row actions keep focus on the same row after re-render (`captureRowFocus` / `restoreRowFocus`).
  - A new note shows "Start writing…" as a hint and placeholder; Enter in the title moves to the first body block.
  - Word counters use one rule (`noteWordCount`): editor counter, meta line and Stats show the same number, plus reading time ("7 words · 1 min read").
  - "Save a copy" names lists `… copy`, `… copy 2`, and so on (`savedCopyName`).
  - Reminder weekday buttons get `aria-pressed` (alarm day buttons already had it).
- **Settings → Update hub card and tab.** Shows Installed version, "Latest on GitHub" (or "Not checked yet"), Check for updates, Download update, Restart and install, Releases page, and an **Update log** (`localStorage` `overlay_update_log`, last 40 lines, written from state changes by pure `OH.updateLogLine`). The old Updates box moved out of the UI panel. Help has an `update` section; the palette "Check for updates" item and Help key open this tab and start a check.
- **"Update available" notice.** A bar at the top of the app shows "Overlay 2.22.0 is available." with **Update** and **×** (dismiss). Update downloads; when ready it returns as "Overlay 2.22.0 is ready to install." with **Restart and install**. Dismissal is saved per state and version (`overlay_update_dismissed`), so it stays hidden for that version and state, comes back when the download finishes, and comes back for a newer version. Hidden in bar mode. `role="status" aria-live="polite"`.
- **Update retry.** If a download fails, the panel keeps the known version, says "The download did not finish for 2.22.0. Check your internet connection, then press Retry download.", shows **Retry download** (asks GitHub again, then downloads), and the log says "Download failed: …".
- **Drawn SCP-style icons.** Hand-drawn line SVG icons for the 11 Study modules, the Do-not-disturb bell (`bell` / `bellOff`) and Checklist tabs (`checklist`, `tree`). Default on; **Settings → UI → Icons → Drawn icons** switches back to emoji, persists, and redraws Study, Checklist tabs and the bell at once. Icons are in `OH.ICON_SVG` / `OH.ICON_EMOJI` with `OH.iconHtml`.
- **Text cleanup.** Calc no longer shows the `1+1+5` placeholder; an empty box shows `0` and Copy is disabled. Panels, hints, help rows, dialog copy and notes text were shortened across the app (Study tabs drop the repeated "Study" label, Stats/Backups/Sound/UI/Update descriptions, tools hints, notes dialogs, README Updates section now points to Settings → Update and describes the notice).
- **Held prototypes.** 60 of the 73 held ranked entries were added; 13 were skipped because the app already does them (see the table below).
- Version 2.22.0 in `package.json`, `package-lock.json` and `APP_VERSION_FALLBACK`.

## Audit

One audit pass ran on the uncommitted work. Fixes applied and re-checked:

- Five held neutral/QOL entries were missing and did not overlap: **#168** (Alt+1…Alt+0 tool-tab shortcuts, listed in every tab tooltip and in Help), **#179** (Settings → Bar Select all / None, with disabled states), **#180** (quiet-hours chip in the title bar, compact `QUIET` chip and hidden clock at ≤680 px so the window buttons stay on screen), **#181** (Reset UI button in Settings → UI, restores the `settings.ui` defaults and redraws icons), **#182** (Undo chip beside sliders after a move, wired to `OH.createSliderUndo`; multi-step, scoped per slider).
- A failed download was reported as "Could not check", dropped the known version and left no way to retry: fixed with a download-error phase, its own wording and log line, and **Retry download**. Tests added in `tests/overhaul-test.js`.
- The update notice had no live region: now `role="status" aria-live="polite"`.
- Timer badge and window title could lag up to 1 s: `refreshTimerStatus()` runs from `renderTimers()`, so they change at once (browser check at 120 ms).
- Help gaps: Update help now lists the notice and Retry download; UI help lists Undo and Reset UI; palette help lists Alt+1…0; Bar help lists Select all / None.
- `joinAlertTags` was exported but unused: `electron/alerts.js` `show()` now joins `payload.tags` arrays (or cleans a single tag) into `info.tag`; test added ("timer + study").
- Drawn icons stopped at Study and the bell: Checklist tabs now use drawn `checklist` / `tree` icons and follow the toggle. **#200** `Shared.readableTextColor` was present but unused; the folder colour picker now paints each colour button in its colour with readable ink. **#107** image caption added: `Shared.normalizeNoteBlock` keeps `caption` (200 chars), the image block has a caption field under it (read-only when locked), Markdown and plain-text exports include it; tests added.
- Clipboard caps disagreed (preload 2 MB vs main 200,000): preload now caps at 200,000 and the test matches.
- Removed the temporary browser mock and stale CSS comment; "Sent to Lists" text corrected to "Sent to checklist".

Left as is: `app/overhaul-ui.js` is large (~2,000 lines) and the Update panel is built with DOM calls; moving it to a new file was not worth the release risk. Snooze presets exist in both the alert card and `electron/alerts.js` (separate processes, small helpers).

## Checks run

| Check | Result |
|---|---|
| `node --check` on edited app, electron and test files | pass |
| `npm test` | 566/566 pass: overhaul 106, tools 102, notes 109, backups 26, main-stub 223 |
| Calc end-to-end (browser) | Empty box shows `0`, no placeholder, Copy disabled; `1+1` → 2; `a = 12`, `b = 30`, 3 buildings → "Build × 3" with `a × 36`, `b × 90`; Alt+M toggles Simple / In depth; Copy CSV works; saved-sheet search hides non-matches |
| Timers (browser) | Row 111 px at 960 px and 360 px, no overflow; Options folded with 2 selects; Pause keeps focus on the same row button; badge `1` and title `(1) Overlay` show within 120 ms of Start and clear within 120 ms of Delete |
| Update panel and notice (browser, simulated desktop bridge) | idle → check → available → download (40/80 %) → downloaded → install; notice shows, hides, returns; dismiss saved and kept across reload; newer version shows again; failed download keeps v2.22.0 with Retry download and succeeds; bad payloads, bad storage JSON and quota errors handled; hidden in bar mode; 360 px fits; screenshots reviewed |
| Settings prototypes (browser) | 10 tab tooltips "Timer (Alt+1)" … "Stats (Alt+0)"; Alt+4 → Reminders, Alt+0 → Stats, Alt+1 → Timer; quiet chip on/off and compact at 360 px (controls end at 351 px); slider Undo single and multi-step; Reset UI restores defaults, scale, contrast and icon toggle; bar None → 0 modules, Select all → 7 modules with disabled states; Checklist tab icon switches SVG ↔ `☑` |
| Notes, Stats, Backups, Sound, Help, palette (browser) | "Start writing…" hint and placeholder; Enter in title → body textarea; counters "3 words · 1 min read" match; image caption input edits and saves, Markdown keeps it; folder colour swatches use readable ink; Stats extras and CSV download `overlay-stats-2026-12-21.csv`; Backups reason filter and App data meter; Silence for 1 hour and notification status; Help kbd badges "F11", "CTRL+ALT+M"; palette `note:` capture and "Check for updates" |
| 360 px layout (browser) | No horizontal scroll on Hub, Update, UI, Bar, Stats, Backups, Sound, Timer, Study; notice and toast fit; header controls fit |

Not checked before the release: a real Electron window on Windows, the alert card and fade in the desktop shell, drawing/crop dialogs on a real pointer, the Windows installer and the in-place update. Signing depends on repository secrets.

## Held list — 73 ranked entries left after 2.21.1

Previous ledgers: 174 added, 73 not added. This round adds **60**; **13** are skipped because the app already does them. Overall added and wired: **234**.

### Added this round (60)

| Rank | Idea | Where / note |
|---:|---|---|
| 81 | Palette quick-capture "note: buy milk" | `app-palette.js` `paletteCaptureItem`; creates the note and opens Notes |
| 85 | Countdown progress bar under the clock | `alert.js` / `alert.html` `#fadeProgress`, `fade.css` |
| 86 | Extra Snooze 5 m / 15 m chips on the alert card | `alert.js` + `electron/alerts.js` `snoozePresets` |
| 88 | Snooze button uses the payload interval | `clampSnooze` in renderer and main |
| 89 | Silence one alert kind for 1 hour | `app-alerts.js`, `overlay_alert_silence`; Sound panel buttons |
| 102 | Collapse very long text blocks ("Show 7 more lines") | `notes-blocks.js` / `notes-text.js` |
| 104 | Auto-tag notes from #hashtags | `notes-core.js` / `notes-ui.js`, chips on cards |
| 107 | Caption under an image | `shared.js` caption field, caption input in `notes-blocks.js`, Markdown and plain-text export |
| 108 | Crop aspect-ratio presets (1:1 / 16:9) | `notes-media-ui.js` (Free, 1:1, 16:9) |
| 109 | Drawing grid with optional 16 px snap | `notes-media-ui.js` |
| 110 | Image alt-text prompt on insert + Alt button | `notes-media-ui.js` / `notes-blocks.js` |
| 111 | Rotate an image 90° clockwise | `notes-media-ui.js` / `notes-blocks.js` |
| 124 | Search saved calc sheets | `tools-calc-ui.js` `sheetFilter` |
| 147 | Alert note cap and ellipsis helper | `electron/alerts.js` `capAlertNote` (1200 chars + …) |
| 149 | Snooze buttons from the alert payload | `payload.snoozeMinutes` carried to the alert window |
| 150 | Checksum helper detects a changed backup file | `electron/backups.js` `fileChecksum` |
| 151 | Human-readable backup summary (size, reason, age) | `electron/backups.js` `summarizeBackup`, `formatBackupSize`, `backupAgeLabel` |
| 152 | Clamp ghost label inside the work area | `electron/ghost.js` `clampGhostRect`, used in `workAreaAt` |
| 153 | Ghost label width formula with 92–220 px clamp | `electron/ghost.js` `ghostWidth` |
| 155 | Magic-byte image sniffing for uploads | `electron/media.js` `sniffImage` (PNG/JPEG/GIF/WebP; junk rejected) |
| 164 | Last backup age in the footer | `overhaul-ui.js` `#ovFootBackup` |
| 165 | Live clock in the title bar | `overhaul-ui.js` `#ovClock` |
| 167 | Running timer count badge on the Timer tab | `overhaul-ui.js` `#ovTimerBadge`, `refreshTimerStatus` |
| 168 | Shortcut keys listed in tab tooltips | Alt+1…Alt+0 in `app-settings.js` `initTabShortcuts`; tooltips and Help |
| 169 | Storage usage meter | "App data" meter in Backups (`app-backups.js`) |
| 170 | Total notes word count on the Stats tab | `app-stats.js` |
| 171 | Unbacked-up dot on the Backups hub card | `app-backups.js` |
| 172 | Window title shows running timer count | `app.js` `updateWindowTitle` |
| 173 | Notification permission status in Sound settings | `app-alerts.js` Notifications group |
| 174 | Filter backups by reason | `app-backups.js` All / Manual / Auto / Before import |
| 179 | Bar module Select all / None buttons | `index.html` + `app-bar.js` `initBarBulk` |
| 180 | Quiet-hours indicator in the title bar | `overhaul-ui.js` `#ovQuietChip` (`refreshQuietChip`) |
| 181 | Reset only the UI section to defaults | `#uiSectionReset`, `resetUiSection` in `app-settings.js` |
| 182 | Scoped Undo chip for settings sliders | `overhaul-core.js` `createSliderUndo` wired in `app-settings.js` |
| 183 | 7-day activity sparkline from saved stopwatch runs | `app-stats.js` + `OH.activitySparkline` |
| 184 | Notes per folder row in Library card | `app-stats.js` + `OH.notesPerFolder` |
| 185 | Saved-run day streak helper | `app-stats.js` + `OH.dayStreak` ("Day streak") |
| 186 | Timer presets auto-save the last custom duration | `app-tools.js` + `OH.addCustomPreset` |
| 187 | Timer repeat progress label ("Round 2 of 3") | `app-tools.js` + `OH.timerRepeatLabel` |
| 188 | Auto kbd badges for key combos in Help | `help.js` + `OH.decorateShortcutText` |
| 189 | Sort running timers before finished ones | `module.js` running → paused → finished |
| 196 | Table generator header-row toggle | `notes-tools.js` + `OH.tableMarkdown` |
| 197 | Folder chip title shows note count | `notes-ui.js` |
| 200 | Readable text colour helper for custom folder colours | `shared.js` `readableTextColor` (already present) wired into the folder colour picker swatches |
| 202 | Copy variable table as CSV | `tools-calc-ui.js` "Copy CSV" |
| 203 | Mode toggle shortcut (Alt+M) between simple/depth | `tools-calc-ui.js` + Help |
| 206 | Show computed raw totals in the tree header | `tools-check-ui.js` "Raw totals" |
| 224 | Total media storage size helper | `electron/media.js` `totalSize` |
| 225 | Channel audit: every invoked channel exists in preload files | `tests/main-stub-test.js` channel audit check |
| 226 | Clipboard copy guard accepts strings only | `electron/preload.js` (cap 200,000 chars) |
| 227 | Drag point validation rejects NaN coordinates | `electron/preload.js` |
| 228 | Reading-time estimate beside the note word count | `notes-md.js` `wordMetaLabel`, `overhaul-core.js` `readingTime` |
| 229 | Export Stats as CSV | `app-stats.js` (downloads `overlay-stats-<date>.csv`) |
| 232 | Copy stats summary as text | `app-stats.js` "Copy summary" |
| 233 | Export file name includes version | `electron/main.js` `backupExportName` |
| 234 | Word count badge on a text block hover bar | `notes-blocks.js` |
| 235 | Copy rendered preview HTML | `notes-lab.js` |
| 236 | Insert the lab sample into a real note | `notes-lab.js` |
| 237 | Token coverage readout for the lab line | `notes-lab.js` |
| 252 | Join alert tags from reminder, timer and alarm | `electron/alerts.js` `joinAlertTags` wired in `show()` (`tags` array) |

### Skipped — already present / overlap (13)

| Rank | Idea | Why skipped |
|---:|---|---|
| 87 | Open app button on alerts | The alert card already has the validated "Show overlay" (`show`) action; a second button overlaps it. |
| 92 | Filter text survives tab switches | Note search (`noteFilter`) already persists across tab switches in the session and refills the inputs. |
| 95 | Inline conflict warning when a hotkey is rejected | `applyHotkey` already shows "That keybind is already used. Kept …" inline. |
| 101 | Quick-start timer from the module window form | The Timer module window already has the start form. |
| 113 | Link preview shows the target note title while typing | Already shown by the notes link tools. |
| 148 | Keyed alert dedupe (identical payloads only) | Alerts already use `OverlayOverhaul.createAlertDedupe`. |
| 154 | ZIP magic and base64 validation before export | Already in the export path. |
| 175 | Human-readable backup size helper | Backup sizes are already shown in the list; the shared helper is added under #151. |
| 178 | Open note resets web view and folder page | Opening a note already resets those views. |
| 194 | Table column alignment from `:---:` separators | Markdown tables already align from the separator row. |
| 198 | Folder depth helper and five-level warning | `Shared.folderDepth` / `folderDepthWarning` already ship. |
| 231 | Fade lead time per alert kind | Already in `app-alerts.js`. |
| 243 | Progress bar reaches 100% and says Ready on finish | Already in the splash window. |

## Release result

- Release: https://github.com/naturefacts101-sys/SCP-Overlay/releases/tag/v2.22.0 (published 2026-12-21T07:35:00Z)
- Tag: `v2.22.0` (annotated, tag object `9a8838511470701a961a8bfd0a376cc32d788b1c`) -> commit `bccecc2d0594fdf7d35c85b7ba2b8f0fb74864fb` on `main`
- Sync run `50752101828` (sync-2220): success. Release run `50752261511` (Release): success, started 07:33:36Z, finished 07:35:14Z.
- Remote `main` tree `3816e58db5c0a9b1dd25fe37092e939cc3bdd923` equals the local release tree. The temporary sync workflow removed itself.

| Asset | Bytes | SHA-256 |
|---|---:|---|
| Overlay-Setup-2.22.0.exe | 80,760,143 | 7751655baeeac07d79cdb2f21b8f8b8a350163825536e76b12a629434ca1871d |
| Overlay-Portable-2.22.0.exe | 80,523,203 | 2c6352fdbe598ba81cb6531ca4062b47fe3be708c1d0d37a0efd55a8630816d5 |
| Overlay-Setup-2.22.0.exe.blockmap | 86,310 | 2d41af221c93cf89df795b00baf9d3b48a493c97cd8b767b7716f4a34e184ce7 |
| latest.yml | 345 | 19e688e914f1e45e6ebf83c4073a0c0ac2f222858e18ba28b30796b54dfdfa5e |

- Asset checks: all four files were downloaded from the release. Each SHA-256 matches the GitHub asset digest. `latest.yml` has `version: 2.22.0`, `path: Overlay-Setup-2.22.0.exe`, `size: 80760143` and `releaseDate: 2026-12-21T07:35:05.088Z`.
- Installer check: `7za` extracted `Overlay-Setup-2.22.0.exe`. `resources/app-update.yml` points to `naturefacts101-sys/SCP-Overlay`. `resources/app.asar` `package.json` is `2.22.0` and `APP_VERSION_FALLBACK` is `2.22.0`. The packed `app/` and `electron/` files contain the new UI strings and functions (`Retry download`, `overlay_update_log`, `overlay_update_dismissed`, `refreshTimerStatus`, `initTabShortcuts`, `initBarBulk`, `refreshQuietChip`, `uiSectionReset`, `resetSliderUndo`, `drawnIconsToggle`, `ovUpdateNotice`, `panel-update`, `Sent to checklist`, `joinAlertTags`, `COPY_LIMIT = 200000`).
- Updater check: the `electron-updater` `NsisUpdater` harness ran with the extracted `resources` folder and a Windows platform stub. From `2.21.1` it reported `checking, available:2.22.0` (file `Overlay-Setup-2.22.0.exe`, size 80760143). From `2.22.0` it reported `checking, not-available:2.22.0`.
- Not checked: real Windows install, in-place update download and install, code signing, SmartScreen and the real Electron window. This VM is Linux and cannot run the Windows build.
