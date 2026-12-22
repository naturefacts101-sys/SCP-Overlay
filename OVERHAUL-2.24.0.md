# Overlay 2.24.0 — Notes card mode, Auto Check for Updates?, file locations, release

Date: 2026-12-22. Base: Overlay 2.23.1 (`main` at `af4b6c9`, tag `v2.23.1`). Version 2.24.0 in `package.json`, `package-lock.json` and the renderer version fallbacks (`app/overhaul-ui.js`, `app/ideas-appwide.js`, `app/ideas-backups.js`).

## What changed

### Notes in the small card

- **Folder links stay in the card.** `openFolderPage` and `noteNavBack` no longer call `openNotesBig(true)`, so clicking a folder link in a note stays in the card. `openNotesBig` only injects a remembered Big-view note when no folder page is open.
- **Card folder page looks like a note.** New `renderCardFolderPage` renders a note-like page: back pill (`‹ Notes`), static title, **Big view** button, crumbs, count and badge meta, a canvas with the folder summary, sections and note rows without duplicate/delete actions, a footer and a status line (`data-role="edStatus"`). **Big view** calls `openFolderPageBig(folder)`; in bar mode it shows "Leave bar mode to open the Big view." The Big-view folder page also shows the status line.
- **Read-only card is the default.** Settings use `settings.notes.cardReadOnly` (default on; `normalizeNotesSettings` treats only `false` as off). Notes ⚙ has a **Read-only card view (edit notes in Big view)** checkbox. A read-only card note has a static title, pin star and `▣ Saved` badge when locked, and a primary **Edit in Big view** button (`editNoteInBigView`). It has no toolbar, rail, meta actions or notes tools bar; links and jump links open with one click (`noteIsReadOnly`). Undo/redo and Ctrl+S are guarded with a status message. Ctrl+F on a card folder page closes the page, resets note navigation and focuses the notes filter.
- **New note flow.** `openNewNoteForEditing()` opens Big view in the read-only card; bar mode keeps the card and shows "New note. Leave bar mode to edit it in Big view."
- **Selecting text in the read-only card.** The selection tools bar hides Bold and Highlight when the note is read-only and keeps Copy and Close. The mouseup handler now keeps the `Selection` object for `anchorNode` and checks the anchor element, so Copy/Close works on selected static text too.
- **Notes is a bar module.** `notes` is in `MODULES`, `BAR_SHORT` and `Shared.MODULE_IDS`. It is fixed in the bar (`BAR_FIXED_MODULES = ['notes']`): its ⤴ detach button is hidden, the detach list skips it, and `detachModule` and drag-off are guarded with the hint "Notes opens in the card, so it cannot detach into its own window." The chip shows `Notes · N` or `Notes` and stays visible with 0 notes under "Hide idle modules" (`moduleHasActivity('notes', …)` is always true). Existing users add Notes through Settings → Bar → Add a module → + Notes because old saved `bar.modules` lists do not include it.
- **Card folder pages hide the notes tools bar** in every card mode (`cardReadPage` in `renderNotes`). `setBarEnabled(false)` clears a stale "Leave bar mode…" status line.

### Update panel

- **Auto Check for Updates? setting.** The Update panel has a new checkbox **Auto Check for Updates?** and a **Check every** list: Every 15 minutes, 30 minutes, hour, 3 hours, 6 hours (the default), 12 hours, day, 7 days, or **Custom…** with a number of minutes from 15 to 10080. When on, the installed app checks 12 seconds after it starts, then at the chosen interval while it is open. When off, it checks only when the user presses **Check for updates**. The hint line explains the current choice. The setting is stored in the `update_prefs` side table (`overlay_ideas_v1_update_prefs`, fields `autoCheck` and `autoCheckMinutes`) and travels with **Export update settings** / **Import update settings**; older exported files use the defaults (on, 360 minutes).
- **Timed checks in the main process.** `updater.setAutoCheck({ enabled, intervalMinutes })` in `electron/updater.js` keeps the start timer that the app scheduled at start (12 s) when one is pending, sets the interval timer, and only adds a start timer when none is pending and no check has run yet. A manual or timed check sets `checkedOnce`, so changing the interval later does not add another start check. Turning auto check off or updates being off clears the start timer; turning it off also clears the interval timer. `destroy()` clears both timers. With updates off (source run, portable exe) no timers are set. `intervalMinutes` clamps to 15–10080, and a missing, zero or bad value uses 360 minutes. `app/shared.js` holds the one copy of the min, max, default and `normalizeUpdateAutoCheckMinutes`; both the page and `electron/updater.js` use it. New IPC `overlay:update-auto` and preload `updates.setAutoCheck(config)`; the page pushes the saved choice on bind and on every change or import. The snapshot now includes `autoCheck: { enabled, intervalMinutes, startupPending }`.
- **Where files are stored.** The Update panel has a new **Where files are stored** list with a **Copy file locations** button. It shows the path of each item: Settings and app data (`dataDir`), the update download (`updateFile` or `updateDir`), Backups, Note images, Error log, Overlay program (`exePath`) and Install folder (`installDir`). Items that share the same path are merged into one row; every item with a different path gets its own row. In a plain browser the list shows "File locations show in the installed desktop app only." and the copy button is disabled.
- **Paths in the updater snapshot.** `electron/updater.js` adds `backupsDir` (`<dataDir>\backups`), `mediaDir` (`<dataDir>\media`), `logFile` (`<dataDir>\overlay-errors.log`), `exePath` (`app.getPath('exe')`), `installDir` (its folder), `updateDir` and `updateFile`. `installDir` is taken before the 260-character cap on `exePath`, so a long program path still shows its real folder. `updateDir` follows electron-updater 6.8.11: `baseCachePath` (`%LOCALAPPDATA%` on Windows, `~/Library/Caches` on macOS, `$XDG_CACHE_HOME` or `~/.cache` on Linux) plus `updaterCacheDirName` from `app-update.yml` (fallback `overlay-study-tool-updater`; names starting with a dot are refused), then `pending`. `updateFile` is `<updateDir>\Overlay-Setup-<latest>.exe` once a newer version is known. Every path is capped at 260 characters, in the snapshot and in `sanitizeRawStatus`. The list note also says that exports go to the folder picked in the save dialog.
- **About details** keeps its Build, Channel and Data folder rows. **README**, **Help** (Versions group) and the **What's new** card bullets now describe the new settings and links.

## Tests

- `tests/round223-ideas-update-test.js`: +35 checks (102). Shared auto check defaults and sanitising (zero, blank and junk use 360), 15–10080 clamping, interval labels and hints, prefs pack round-trip and old packs, seven file-location rows and same-path merging, update-folder fallback, copy text, raw status path caps, cache base per platform, `app-update.yml` folder name and dot-name refusal, snapshot path fields, auto-check state in the snapshot, fake timers (kept app start check, 12 s start, interval, no duplicate start after a check, interval change, off, clamps, destroy) and no timers when updates are off.
- `tests/main-stub-test.js`: +5 checks (230). Preload `updates.setAutoCheck` payload (including a missing interval), `overlay:update-auto` handler, file-path and auto-check snapshot through main, and turning auto check off.
- `tests/round223-ideas-appwide-test.js`: fallback checks now expect 2.24.0 (82).
- `tests/notes-test.js` (125), `tests/round223-ideas-bar-test.js` (104) and `tests/overhaul-test.js` (106) cover the card-mode and Notes bar module changes.
- `npm test`: 2,520 checks pass in 30 test files.

## Checks run

| Check | Result |
|---|---|
| `node --check` on edited app, electron and test files | pass |
| `npm test` | exit 0: 2,520 checks pass in 30 test files |
| `git diff --check` | clean |
| Release workflow run `51041698402` (Windows, tag `v2.24.0` → `5fdd3ba`) | success: tag matches `package.json`, `npm test` passes on Windows, build and publish pass |
| Release assets vs GitHub digests | all 4 SHA-256 values match; `latest.yml` SHA-512 matches the Setup exe |
| Installer extraction (`7za`, `asar`) | 74 files; `resources/app-update.yml` and `resources/app.asar`; packed `package.json` version `2.24.0`; new update strings and 2.24.0 fallbacks present |
| `electron-updater` 6.8.11 `NsisUpdater` harness (live GitHub release, win32 stub, current `2.23.1`) | `update-available 2.24.0`, file `Overlay-Setup-2.24.0.exe`, size 81,025,656, SHA-512 matches; `checkForUpdates` returned `2.24.0` (download and install not run) |
| Browser preview (plain browser, 2.24.0 files) | Update panel shows **Auto Check for Updates?** checked, **Every 6 hours**, hint "Updates work in the installed desktop app only."; file list note and disabled copy button show; version `v2.24.0`; 0 app page errors |
| Browser preview with a simulated preload bridge | 7 rows (Settings and app data, Update download, Backups, Note images, Error log, Overlay program, Install folder) with notes; turning the checkbox off calls `setAutoCheck({ enabled: false, intervalMinutes: 360 })` and hides the interval row; on calls with 360; 60 → "every hour"; Custom shows and focuses the minute box; 5 clamps to 15; 45 saves and shows "every 45 minutes"; Copy file locations copies 7 lines; the row fits a 330 px wide panel with no horizontal overflow; the saved custom choice comes back after reload; localStorage test key cleared afterwards |
| Browser panel width / Notes card mode | checked in the earlier uncommitted card-mode pass (380 px and 360 px card, read-only card, folder page, bar module); see below |

Not checked here: the real Electron window, Windows and the installer, the real 12-second and interval timers over hours, the real `%LOCALAPPDATA%\overlay-study-tool-updater\pending` folder, an in-place update, code signing, SmartScreen and the PowerShell fullscreen script on real Windows. This VM is Linux and cannot run the Windows build.

## Audit

One audit pass ran on the uncommitted 2.24.0 work before the release commit. Fixes applied and re-checked:

- **One copy of the auto check rules.** The default (360), minimum (15), maximum (10080) and `normalizeUpdateAutoCheckMinutes` moved to `app/shared.js`; the page and `electron/updater.js` both use them. A missing, zero, blank or junk interval now gives 360 minutes on both sides, and the preload sends `null` for a missing or bad interval instead of `0` (which used to clamp to 15).
- **The app start check is not restarted by the page.** `setAutoCheck` keeps the pending 12-second timer that `main.js` scheduled at start; it only adds a start timer when none is pending and no check has run yet. Turning auto check off cancels it.
- **Auto check state is visible in the snapshot.** `autoCheck: { enabled, intervalMinutes, startupPending }`.
- **Path edge cases.** `updaterCacheDirName` names that start with a dot (`.` or `..`) are refused. `installDir` is computed from the full exe path before the 260-character cap. The Update panel note now says that exports go to the folder picked in the save dialog; the README says the install folder is only the default and can be changed in the installer.

Left as is: the Update panel still spans `app/ideas-update.js` (add-on controls) and `app/overhaul-ui.js` (version group and buttons); moving all of it into one file is a larger refactor noted since 2.21.0. The repeated `createUpdater` setup in the update test and the per-second UI sync guards are acceptable for now.

## Release result

- **Release:** Overlay 2.24.0, release id `492680059`, published 2026-12-22T11:08:05Z: https://github.com/naturefacts101-sys/SCP-Overlay/releases/tag/v2.24.0
- **Tag:** annotated tag object `443e6efed0fb2cafcd7ed8ba770ae1727c053846` (`v2.24.0`) → commit `5fdd3ba29cc4565047032c86569fabcd636dd941` on `main` (tree `2da17dc7b53786b7de33c478b7b6a097c97be131`). The first release commit `25581ab` carried tree `eff20cc80da7f1de3cde900592865b45bb7b6a76`; `5fdd3ba` fixes 5 Windows path expectations in `tests/round223-ideas-update-test.js` and keeps the same features.
- **Workflow:** Release run `51041698402` (run 8): success. Run `51040979626` (run 7, on `25581ab`) failed in "Run tests" on Windows because 5 new update test checks compared hard-coded `/` paths with `path.join` output. The test now builds the expected paths with `path.join`; the tag was moved and the new run passed tests, build and publish.
- **Release files** (bytes and SHA-256, all match the GitHub asset digests):

| File | Bytes | SHA-256 |
|---|---:|---|
| `Overlay-Setup-2.24.0.exe` | 81,025,656 | `dc7d3b000fdcf632bd7ea9b0a45ed0ade5c922d9d75118fee7bb51af82f518ec` |
| `Overlay-Portable-2.24.0.exe` | 80,788,684 | `e79caf42ea1c057ed791f8e85644005748d9e7714533415745a2ece86c6f4b2d` |
| `Overlay-Setup-2.24.0.exe.blockmap` | 86,428 | `2902ca4db84811dab7f83437df0723e35a3fb639fcb40fc417c4a1b2ec7e728f` |
| `latest.yml` | 345 | `3ad2cf5d20ef8c30b301eb9d072180996cb7d6075c667039db538ad59dcad2b1` |

- **`latest.yml`:** `version: 2.24.0`, `path: Overlay-Setup-2.24.0.exe`, `size: 81025656`, `sha512: 38zBdljXIVk7376kRx97uu9WjCNxGSpltpjKGPVu49+E0gT8IzMvfNWZx15La11nqOrF52vDlCjiKBDN2A+r9A==`; this equals the base64 SHA-512 of the downloaded Setup exe.
- **Installer extraction:** `7za` extracted the Setup exe (74 files, 282,894,736 bytes). `resources/app-update.yml` has `owner: naturefacts101-sys`, `repo: SCP-Overlay`, `provider: github`, `releaseType: release`, `updaterCacheDirName: overlay-study-tool-updater`. `resources/app.asar` has `package.json` version `2.24.0` and main `electron/main.js`; the packed files contain `Auto Check for Updates?`, `normalizeUpdateAutoCheckMinutes`, `overlay:update-auto`, `setAutoCheck`, `oi-update-paths` and the `2.24.0` version fallbacks.
- **Updater check:** `electron-updater` 6.8.11 `NsisUpdater` from the harness (live GitHub release, win32 stub, current version `2.23.1`) emitted `available 2.24.0`, file `Overlay-Setup-2.24.0.exe`, size 81,025,656, the same SHA-512 and release date `2026-12-22T11:08:09.797Z`; `checkForUpdates` returned `2.24.0`. Download and install were not run.
- **Release body:** updated with the 2.24.0 notes, download list and SHA-256 table.

Not checked: a real Windows install or update, SmartScreen, code signing, the real 12-second and interval timers over hours, and the PowerShell fullscreen script on real Windows.
