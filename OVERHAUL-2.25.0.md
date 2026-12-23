# Overlay 2.25.0 — Migrate data to a folder you choose, release notes

Date: 2026-12-23. Base: Overlay 2.24.0 (`main` at `a4ab467`, tag `v2.24.0`). Version 2.25.0 in `package.json`, `package-lock.json` and the renderer version fallbacks (`app/overhaul-ui.js`, `app/ideas-appwide.js`, `app/ideas-backups.js`). The What's new card now describes Migrate data.

## What changed

### Migrate data

- **Migrate data in Settings → Update.** A new **Migrate data** section sits under **Where files are stored**. **Migrate data…** opens a folder picker. Pick an empty folder or make a new one, for example on drive D:. The section shows the current state: `Data is in the default folder.`, or `Data is in a folder you chose. Last moved YYYY-MM-DD. Default folder: <default folder>.` In a plain browser it shows `Migration works in the installed desktop app only.` and the button is disabled.
- **Two-step move.** The first step checks the folder, asks for confirmation, writes `migrate-plan.json` in the current data folder and restarts Overlay. The second step runs at the next start, before the window opens: copy the data folder and the update download folder, verify the copies, write `data-location.json` in the default data folder, remove the old files, then call `app.setPath('userData', target)` and `app.setPath('sessionData', target)` before app ready. The rest of the start uses the new folder.
- **What moves.** Settings and app data, notes, timers, reminders, saved lists, backups, note images (`media`), the error log and the update download folder. Chromium caches (`Cache`, `Code Cache`, `GPUCache`, `Crashpad`, the Dawn/Graphite/Shader caches) are not copied. The Overlay program folder and the chosen folder's own layout stay as they are.
- **Update downloads follow the data.** `electron/updater.js` overrides `electron-updater` 6.8.11's `baseCachePath` for its updater instance to `<chosen folder>\update-cache` (via `Object.defineProperty`), and electron-updater adds `updaterCacheDirName` → `update-cache\<name>\pending`. The status snapshot's `updateDir`, `updateFile` and the `Where files are stored` list show the moved download path.
- **Pointer file.** `data-location.json` stays in the default data folder (`%APPDATA%\Overlay` on Windows). It stores the chosen folder, the moved date, the old folder and the cache base. A broken or unsafe pointer falls back to the default folder. `app.setName('Overlay')` runs at the top of `electron/main.js` so the default folder name is stable.
- **Copy checks and failure safety.** Every copy is checked by file name and size before the old files are removed (a 5 MB free-space margin is required first). If a copy or check fails, Overlay shows a dialog, removes the partial target (for a move back, its children except the pointer), keeps the old data, the old folder in use and the pointer, and removes the plan. The next start uses the old folder. Removing the old files after a good copy is best effort: a locked file may stay behind, but Overlay no longer uses the old folder.
- **Move back.** When the data is in a chosen folder, the panel shows **Move back to default folder**. It skips the picker, asks for confirmation (`Move back and restart` / `Cancel`), and moves the data back to the default folder. Picking the default folder in **Migrate data…** also moves the data back; the confirm box uses the move-back wording, and the success notice is the regular moving notice. Stale files left in the default folder are cleared (except the pointer) before the copy, so an old copy cannot fail the check.
- **Missing moved folder.** If the chosen folder is gone at start (for example, the drive is unplugged), Overlay uses the default folder and sets `missingDir`. The Update panel shows `Overlay is using the default folder.`, names the missing folder, tells the user to reconnect the drive and restart, and says that changes made now stay in the default folder. **Migrate data…** is disabled and **Move back** is hidden; the main process refuses a new move with error `missing`, so the pointer is not overwritten. Reconnect the drive and restart to use the moved data again.
- **Refused targets.** The move refuses a relative path (`relative`), a path over 1000 characters (`long`, refused and never cut), the folder in use or its parent/child (`same`, `inside`, `contains`), the update download folder (`cache`), the program folder (`install`), a drive root (`root`), a file (`not-dir`), a folder that is not empty (`not-empty`; the default folder is allowed as the move-back target), too little free space (`no-space`), a folder Overlay cannot write (`write`), a second move while one waits (`pending`), a missing moved folder (`missing`), linked files or folders in the data folder (`link`), a picker error (`dialog`) and the browser (`desktop`). Each has a plain message in the panel.
- **UI.** The section has **Migrate data…**, **Move back to default folder**, a status line and a warning line. While busy, the buttons are disabled. On success, a toast says `Overlay will restart and move the data.` (or `…move the data back.`), and the notice says `Moving data to <target>. Overlay will restart now.` A failed check shows the error message in the panel.
- **Docs.** `README.md` and **Help → Versions** describe **Migrate data**, **Move back to default folder**, the default folder path in the status line, and where update downloads go after a move.

### Files

- New `electron/data-move.js`: pointer, plan, path checks, target validation, tree stats, copy with verify, remove and reset helpers, `applyPendingMigration`.
- `electron/main.js`: startup resolution and pending move before ready, `setPath('userData')` / `setPath('sessionData')`, failure dialog, IPC `overlay:update-migrate` (with `toDefault`), plan and relaunch.
- `electron/updater.js`: `updateCacheBase`, `dataLocation` snapshot, `applyCacheBase`.
- `electron/preload.js`: `updates.migrate(options)` sends `{ toDefault }`.
- `app/ideas-update.js` and `app/ideas-update.css`: the Migrate data section, error text, status and missing-folder text, button handling.
- `app/help.js`, `README.md`: Migrate data text.

## Tests

- New `tests/data-move-test.js` (62 checks): pointer read/write and bad pointer fallbacks; a missing chosen folder falls back to default and is named; target checks for relative, long, same/inside/contains, cache, program folder, drive root, file, non-empty, new folder, default folder with stale files and the old path of another start; plan preparation, space and write checks, bad plans; copy skipping Chromium caches and update cache, verify checks, stats; linked files and folders refused (old data and link kept, target removed, pointer cleared); default-folder reset clears stale files and `Cache/`; pending move on next start, moved update cache path, failure cleanup, main boot after a pending move, startup with missing folder (fallback, `missingDir`, no path changes, `overlay:update-migrate` returns `missing` and the pointer stays).
- `tests/main-stub-test.js` (242, +12): preload `updates.migrate` payloads (`{ toDefault: false }` / `{ toDefault: true }`), picker cancel, same folder, inside folder, not-empty folder, confirm cancel, plan write and restart, waiting plan refusal, relaunch, and move back refused when the data is already in the default folder.
- `tests/round223-ideas-update-test.js` (114, +12): error text for `long`, `missing`, `link`; migrate dates; status text for default, moved and missing states; missing-folder warning; raw status `dataLocation` cleaning; chosen cache base; updater adapter cache base and pending installer path; default location leaves the cache base alone.
- `tests/round223-ideas-appwide-test.js` (82): fallback checks now expect 2.25.0; the What's new card still hides for a patch release and shows across a minor release.
- `package.json` test script adds `node tests/data-move-test.js`.
- `npm test`: 2,606 checks pass in 31 test files.

## Checks run

| Check | Result |
|---|---|
| `node --check` on edited app, electron and test files | pass |
| `npm test` | exit 0: 2,606 checks pass in 31 test files |
| `git diff --check` | clean (before the release commit) |
| `electron-updater` 6.8.11 harness (real package, temporary check) | `baseCachePath` override works: default base → `<chosen>/update-cache/overlay-study-tool-updater/pending`; `userDataPath` = new userData |
| DOM harness (jsdom 24, temporary check) | 8/8 checks: default state, migrate click (notice, toast, disabled buttons), moved state (back button, status with default folder), back click (`{ toDefault: true }`, notice, toast), link error, missing folder (warning, disabled button, hidden back button, click does nothing), no bridge |
| Browser preview (earlier Migrate build) | Migrate block showed with its states; no horizontal overflow at 330 px |
| Sync run `51249640282` (sync-2250) | success; `main` moved from `a4ab467` to `e1982e7` |
| Release workflow run `51249714163` (Windows, tag `v2.25.0` → `e1982e7`) | success: tag matches `package.json`, `npm test` passes on Windows, build and publish pass |
| Release assets vs GitHub digests | all 4 SHA-256 values match; `latest.yml` SHA-512 matches the Setup exe |
| Installer extraction (`7za`, `@electron/asar`) | 74 files; `resources/app-update.yml` and `resources/app.asar`; packed `package.json` version `2.25.0`; `electron/data-move.js`, Migrate data code and 2.25.0 fallbacks present |
| `electron-updater` 6.8.11 `NsisUpdater` harness (live GitHub release, win32 stub, current `2.24.0`) | `update-available 2.25.0`, file `Overlay-Setup-2.25.0.exe`, size 81,032,865, SHA-512 matches; from `2.25.0`: `update-not-available` (download and install not run) |

Not checked here: a real Electron window on Windows, the real folder picker and confirm dialogs, a real restart and move, a real move back, locked files during removal, an unplugged drive, a real update download into the moved cache, very large data folders, code signing, SmartScreen and an in-place update. This VM is Linux and cannot run the Windows build.

## Audit

One audit pass ran on the uncommitted Migrate work before the release commit (scores: spec 8/10, design 6/10, correctness 7/10, quality 6/10). Fixes applied and re-checked:

- **Over-long paths are refused, not cut.** `validateTarget` and `preparePlan` use `rawPath()` (trim only). A target over 1000 characters returns `{ ok: false, error: 'long' }`; stored fields still use the 260-character cap.
- **A missing moved folder cannot lose data.** The main handler returns `{ ok: false, error: 'missing' }` first (also for `toDefault`) and never writes the pointer. The panel disables **Migrate data…**, hides **Move back**, and shows the missing-folder warning with the reconnect and default-folder steps.
- **Links and special files stop the move safely.** `copyTree` throws `Error('link')` with `moveCode = 'link'`; `applyPendingMigration` returns error code `link`, removes the target, keeps the old data and leaves the pointer empty. The panel has a `link` message.
- **Moving back to the default folder works with old leftovers.** `validateTarget` skips the not-empty check for the default folder, and `applyPendingMigration` clears stale children (except the pointer) before copying (and on failure), so an old file cannot fail `verifyCopied`. New **Move back to default folder** button, picker path and two ways to return.
- **The current data folder is read from the pointer.** The handler uses `dataLocation.dataDir` first, so a second move starts from the chosen folder. `cacheBaseFor` is used in `applyPendingMigration` (no dead helper).

Left as is: the move orchestration in `main.js` plus `data-move.js` instead of a separate service class; the error codes in two places (main and panel); three small directory walks instead of one shared walker; `movedFrom` in the snapshot.

## Release result

- **Release:** Overlay 2.25.0, release id `494024346`, published 2026-12-23T04:46:00Z: https://github.com/naturefacts101-sys/SCP-Overlay/releases/tag/v2.25.0 (name `2.25.0`, not a draft or prerelease; latest release). The release body was set to the 2.25.0 notes (summary, highlights, download list, SHA-256 table, check results and docs links) at 2026-12-23T04:51:01Z.
- **Tag:** annotated tag object `25d68b1d7ca991d60941a136c86eab0b42b99ebd` (`v2.25.0`, tagger Overlay, 2026-12-23T04:44:41Z) → commit `e1982e756ef8c3ca9f9a6730781d54783cb0496d` on `main` (tree `8630100bff40d770bbcab60f465d33c5bee762a4`, same tree as the local release commit `65d424439081426a68548aa0b32be7b232bb9a44`).
- **Sync run:** `51249640282` (sync-2250): success (04:44:16Z → 04:44:31Z). `main` moved from `a4ab467` (2.24.0 release notes) to `e1982e7` (release commit, 18 files; the temporary sync workflow was removed in the same commit).
- **Release workflow:** run `51249714163` (run 9): success, 2026-12-23T04:44:46Z → 04:46:17Z. The `windows` job ran 04:44:50Z → 04:46:17Z. Steps: checkout, Node 20, tag matches `package.json`, `npm ci`, `npm test`, "Build, sign and publish the release" all passed.
- **Release files** (bytes and SHA-256, all match the GitHub asset digests):

| File | Bytes | SHA-256 |
|---|---:|---|
| `Overlay-Setup-2.25.0.exe` | 81,032,865 | `16f93df658b82fb4a2d54e603923d666e62ac41252b1c4648bd20a82b4fd914a` |
| `Overlay-Portable-2.25.0.exe` | 80,795,872 | `d5ac58339146d41d29a72defc7525ea15ff24e41cd5888e954b87787b9012db8` |
| `Overlay-Setup-2.25.0.exe.blockmap` | 86,437 | `460671be2c9aea89e6c480c86ccff72fdff37a678dcb31546572538e87cc4de3` |
| `latest.yml` | 345 | `3b9b20625abe97ebbe7f0b7f6a5ff6b5585a53c3b487b3c0db2dce35ed92df08` |

- **`latest.yml`:** `version: 2.25.0`, `path: Overlay-Setup-2.25.0.exe`, `size: 81032865`, `releaseDate: 2026-12-23T04:46:05.866Z`, `sha512: sWlcOCrGpCqS/aB7XjaJlYgOz4t+QvvvctDLxfe93b94iT44ZckedZJYc9F8P5lOBy2YqnnG5jKBKOxGgd3J3Q==`; this equals the base64 SHA-512 of the downloaded Setup exe, and the size matches too.
- **Installer extraction:** `7za` extracted `Overlay-Setup-2.25.0.exe` (74 files, 282,931,789 bytes unpacked). `resources/app-update.yml` has `owner: naturefacts101-sys`, `repo: SCP-Overlay`, `provider: github`, `releaseType: release`, `updaterCacheDirName: overlay-study-tool-updater`. `resources/app.asar` (5,218,317 bytes, 404 files) has `package.json` version `2.25.0`, main `electron/main.js`, `electron/data-move.js`, the Migrate data code in `electron/main.js`, `electron/updater.js` and `app/ideas-update.js`, and the `2.25.0` fallbacks in `app/ideas-appwide.js`, `app/ideas-backups.js` and `app/overhaul-ui.js` (no `2.24.0` fallback left).
- **Updater check:** `electron-updater` 6.8.11 `NsisUpdater` harness (extracted `resources`, win32 platform stub, Node https shim in place of Electron `net`, live GitHub release): from `2.24.0` it emitted `update-available 2.25.0`, file `Overlay-Setup-2.25.0.exe`, size 81,032,865, the same SHA-512 and release date `2026-12-23T04:46:05.866Z`; from `2.25.0` it emitted `update-not-available 2.25.0`. Download and install were not run.
- **Release body:** updated with the 2.25.0 notes, download list and SHA-256 table.

Not checked: a real Windows install or update, SmartScreen, code signing, the real Electron window, the real folder picker and confirm dialogs, a real restart and move or move back, locked files during removal, an unplugged drive, a real update download into the moved cache, and very large data folders. This VM is Linux and cannot run the Windows build.
