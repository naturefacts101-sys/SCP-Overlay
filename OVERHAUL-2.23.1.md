# Overlay 2.23.1 — Focus hide pop-up fix, "Save & lock", release

Date: 2026-12-22. Base: Overlay 2.23.0 (`main` at `9ab458b`, tag `v2.23.0`). Follow-up to the 2.23.0 daily-use pass ([REPORT-2.23.0.md](REPORT-2.23.0.md)). Version 2.23.1 in `package.json`, `package-lock.json` and the renderer version fallbacks (`app/overhaul-ui.js`, `app/ideas-appwide.js`, `app/ideas-backups.js`).

## What changed

- **Focus "Hide" pop-up fixed (the reported bug).** 2.23.0 counted a maximized window as a fullscreen app on a monitor without a visible taskbar, so a drop in that reading brought the hidden overlay back (details and the other on-purpose returns: [REPORT-2.23.0.md](REPORT-2.23.0.md)). New `electron/fullscreen.js`: the PowerShell check skips Overlay's own windows (`GetWindowThreadProcessId` against the app PID), the shell classes (`Progman`, `WorkerW`, `Shell_TrayWnd`, `Shell_SecondaryTrayWnd`, the Start/search core window, task view) and maximized windows (`GetWindowLong(GWL_STYLE) & WS_MAXIMIZE`), and only then tests the monitor rectangle. The watcher needs two `0` readings in a row (about 1–2 s) before it reports that the fullscreen app ended, so a short menu or dialog over a real fullscreen app does not restore the overlay. `electron/main.js` uses the watcher; the old inline detector and the duplicated `otherFullscreen` copy are gone (`main` asks `fullscreenWatcher.isOther()`); the action, hover/restore and suppression behaviour are unchanged.
- **Hiding by hand stops Focus.** `hideByUser()` (× menu → Run in background, and the close path) clears `autoActive` and `fullscreenAutoActive`, puts opacity 1 and mouse clicks back, and keeps the action suppressed while another app is fullscreen. A later fullscreen change cannot bring a hidden overlay back.
- **Known limits of the fullscreen check.** The PowerShell script cannot run on the build machine (Linux), so it is reviewed and tested with a fake process only. If the script fails to compile on a PC, the feature turns itself off silently. A few fullscreen apps keep `WS_MAXIMIZE` when they go fullscreen (some UWP video players, some borderless games), so they are not detected and "Act at once" does not fire for them. On the installed 2.23.0 build, turning "Act at once in fullscreen apps" off in Focus settings stops the return path.
- **Note button says "Save & lock".** In `app/notes-ui.js` the unlocked note button now reads **Save & lock** (same action and tooltip: it saves, then locks the note so links open with one click and edits stop). The locked state still shows the `▣ Saved` badge and **Unlock**. In `app/notes.css`, `.nt-ed-head > .nt-ed-actions` can now shrink (`flex: 0 1 auto; min-width: 0; max-width: 100%`), so the action row's `flex-wrap` works: before, the row never shrank and the wider label pushed the button past the right edge in the 380 px card. A browser check at 360, 380 and 420 px shows the buttons wrap onto a second row, right-aligned, with nothing clipped.
- **What's new card for patch releases.** `whatsNewDecision` in `app/ideas-appwide.js` stays hidden when only the patch number changes (2.23.0 → 2.23.1), so users coming from 2.23.0 do not see the 2.23 round card again. It still shows for a minor change (2.22.x → 2.23.x) and for an existing install with no stored version. Junk or partial stored values (`v2.23.0`, `2.23`) do not count as the same minor version.
- **Other 2.23 ways the overlay comes back on purpose** (unchanged; listed in [REPORT-2.23.0.md](REPORT-2.23.0.md)): screen unlock, a RED alert, bar top-edge peek, focus pause/restore keys and tray items, and the end of a timed pause or time window.

## Tests

- New `tests/round223-fullscreen-test.js`: 25 checks (script guards for the PID, shell classes, `WS_MAXIMIZE` and the monitor rect; spawn arguments; on/off changes; the two-reading settle; CRLF and split lines; error, exit, stop and restart; a throwing spawn or callback).
- `tests/main-stub-test.js`: +2 checks (hiding by hand stops Focus, clears the dim look and reports idle; a plain `overlay:restore` after that shows it full and clickable). 225 checks.
- `tests/notes-test.js`: +3 checks (the unlocked button says "Save & lock"; the locked button says "Unlock"; the action-row shrink rule exists). 112 checks.
- `tests/round223-ideas-appwide-test.js`: +3 checks, and the fallback check now expects 2.23.1 (patch release stays hidden; a minor change with a patch bump shows; junk or partial stored versions show). 82 checks.
- `package.json` test script runs the fullscreen test after the focus test.

## Checks run

| Check | Result |
|---|---|
| `node --check` on edited app, electron and test files | pass |
| `npm test` | 2,464 checks pass in 30 test files: 2,431 from 2.23.0 + 25 fullscreen + 2 main-stub + 3 notes + 3 appwide |
| `git diff --check` | clean |
| Browser preview (Chromium, web mode, 2.23.1 files) | notes editor at 380 px: button reads "Save & lock" and fits; click → locked (badge "▣ Saved", "Unlock", status "Note saved and locked. Links open with one click.", footer text, read-only title); click Unlock → "Save & lock", status "Note unlocked. You can edit it again."; 0 page errors |
| Browser header layout at 360 / 380 / 420 / 460 / 1000 px | 360–420: action row wraps to 2 rows (Remind, Export…, Copy, star, Delete / Save & lock), right-aligned, nothing past the panel edge; 460 and 1000: one action row; the meta row moves down when the head grows |
| Browser What's new after the bump | stored `2.23.0` with version `2.23.1`: no card, stored value updated to `2.23.1` |

Not checked here: the real Electron window, Windows and the PowerShell fullscreen script, the tray, global hotkeys, audio, the installed build and the in-place update. The installer and feed were checked after the release; see Release result.

## Audit

One audit pass ran on the uncommitted 2.23.1 work before the release commit. Fixes applied and re-checked:

- Release notes file count corrected: `npm test` runs 30 test files (31 JS files in `tests/`, one is the `overlay-mock.js` helper), not 32.
- The fullscreen diagnosis in "What changed" now links to REPORT-2.23.0.md instead of repeating it.

Left as is: the patch-release skip in `whatsNewDecision` (sensible for a patch, covered by tests), the three source-text guards in `tests/notes-test.js` (they pin the exact button label the user asked for; the layout guarantee itself was measured in the browser), and the four version fallback places (pre-existing).

## Release result

- Release: https://github.com/naturefacts101-sys/SCP-Overlay/releases/tag/v2.23.1 (published 2026-12-22T08:33:25Z; release id 492483465; name "2.23.1"; not a draft or prerelease; latest release). The release body was set to the 2.23.1 notes (summary, what's new, known limits, download list, SHA-256 table, docs links) at 08:37:38Z.
- Tag: `v2.23.1` (annotated, tag object `d08f575ad32d8932ab9e47395462e2e5e4fe84e0`, tagger Overlay, 2026-12-22T08:31:40Z) → commit `32bdc470cae798ad01f5f0d20dede36c90265785` on `main` (tree `4c8cd96dfd4c7c8a4d01461a23380874821c68c0`, same tree as the local release commit `eb4af8645b10a8d22fd330a361b557549e6ee52e`).
- Sync run `51011340533` (sync-2231): success (08:30:54Z → 08:31:08Z). `main` moved from `9ab458b` (2.23.0 release notes) to `32bdc47` (release commit, 17 files, +572/−121; the temporary sync workflow was removed in the same commit).
- Release run `51011504694` (Release): success, 2026-12-22T08:31:46Z → 08:33:38Z. The `windows` job ran 08:31:50Z → 08:33:37Z. Steps: checkout, Node 20, tag matches `package.json`, `npm ci`, `npm test`, "Build, sign and publish the release" all passed.

| Asset | Bytes | SHA-256 |
|---|---:|---|
| Overlay-Setup-2.23.1.exe | 81,019,170 | `3cb988f30aaf25ac7908958d7d2afd77f3aa54124d43f498730d33c97efd97ff` |
| Overlay-Portable-2.23.1.exe | 80,782,188 | `65e8df014ec4824420c535cec7a707b5969763279cc231460dffeb0da7c3d495` |
| Overlay-Setup-2.23.1.exe.blockmap | 86,345 | `f217d1e9156c640457dd00fbbc3611aa983ae2bd3bdcd061e28155da91954e7f` |
| latest.yml | 345 | `7f7487a93dbddc5a61f62d9592568adae4dd6b576821c4deba66e6a77b643c33` |

- Asset checks: all four files were downloaded from the release. Each SHA-256 matches the GitHub asset digest. `latest.yml` has `version: 2.23.1`, `path: Overlay-Setup-2.23.1.exe`, `size: 81019170` and `releaseDate: 2026-12-22T08:33:28.946Z`; its `sha512` is `PLNkBAPWh/gkIOVFfXYBkCHEFrt082ZQTWt8YIpNqMcJCu467C+SFjrybeAonHlV69mn+x1LJradeAaLjVA2GQ==`, which equals the SHA-512 computed from the downloaded setup exe, and the size matches too.
- Installer check: `7za` extracted `Overlay-Setup-2.23.1.exe` (74 files, 282,861,876 bytes unpacked). `resources/app-update.yml` has `provider: github`, `owner: naturefacts101-sys`, `repo: SCP-Overlay`, `releaseType: release`, `updaterCacheDirName: overlay-study-tool-updater`. `resources/app.asar` (5,148,404 bytes, 351 files) has `package.json` version `2.23.1`, name `overlay-study-tool`, main `electron/main.js` and dependency `electron-updater ^6.8.11` (electron-builder strips `scripts` and `devDependencies`). Packed `app/` (85 files) and `electron/` (11 files) match the released tree after CRLF normalization; only `app/assets/.gitkeep` is not packed. The packed files include `Save &amp; lock` in `app/notes-ui.js`, the `.nt-ed-head > .nt-ed-actions` shrink rule in `app/notes.css`, the `2.23.1` fallbacks in `app/ideas-appwide.js`, `app/ideas-backups.js` and `app/overhaul-ui.js` (no `2.23.0` fallback left), and the watcher wiring in `electron/main.js` with `electron/fullscreen.js`.
- Updater check: the `electron-updater` 6.8.11 `NsisUpdater` harness ran with the extracted `resources` folder, a win32 platform stub and a Node https shim in place of Electron `net`. From `2.23.0` it reported `checking, available:2.23.1` (file `Overlay-Setup-2.23.1.exe`, size 81019170, sha512 `PLNk…`, releaseDate `2026-12-22T08:33:28.946Z`). From `2.23.1` it reported `checking, not-available:2.23.1`.
- Not checked: real Windows install, in-place update download and install, code signing, SmartScreen, the real Electron window and the PowerShell fullscreen script on real Windows. This VM is Linux and cannot run the Windows build.
