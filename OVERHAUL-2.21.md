# Overlay 2.21.0 — updater, spoken math and release setup

Date: 2026-12-21. Base: Overlay 2.20.0. Ranked source: `TRIAGE-2.18.md` (253 queued entries + 51 marginal holds). No ranked entry was consumed this round; the ranked totals stay at 174 added / 73 not added.

## What changed

- **Updater (GitHub Releases).** `electron-updater` 6.8.11 now ships in the app. `electron/updater.js` holds the state machine (`idle`, `checking`, `available`, `downloading`, `downloaded`, `latest`, `error`, `disabled`). It checks 12 seconds after start and when the user asks. Download starts only on a button press. **Restart and install** starts the NSIS installer silently (`quitAndInstall(true, true)`). The updater is on for the installed app only: a source run reports `dev`, the portable exe reports `portable` (electron-builder sets `PORTABLE_EXECUTABLE_FILE`), and a missing module reports `missing`. Unsigned builds update without a signature check; when a certificate signs the build, electron-builder writes `publisherName` into `app-update.yml` and electron-updater checks the update signature.
- **Updater UI.** Settings → UI has a new **Updates** group: status line, **Check for updates**, **Download update** (only when available), **Restart and install** (only when downloaded), **Releases page**. A toast tells the user when an update is ready to download or downloaded. The command palette has **Check for updates** (Ctrl+K). Help has an Updates group. In a plain browser the box says updates work in the installed desktop app only.
- **IPC and preload.** `overlay:update-status`, `overlay:update-check`, `overlay:update-download`, `overlay:update-install` and the `overlay:update-status` push channel. Preload exposes `window.overlay.updates` (`status`, `check`, `download`, `install`, `onStatus`).
- **Release pipeline.** `.github/workflows/release.yml` runs on a pushed tag `v*`: checks the tag matches `package.json`, runs `npm ci` and `npm test`, then runs `electron-builder --win --publish always` on a Windows runner with `GITHUB_TOKEN`. It publishes the NSIS installer, portable exe and `latest.yml` to a GitHub Release. `package.json` has the GitHub publish block (`naturefacts101-sys/SCP-Overlay`) and a `test` script and `dist:publish` script.
- **Signing.** No certificate is included and none can be issued from this VM. A self-signed certificate does not stop "Windows protected your PC" (Microsoft treats it like an unsigned app), so none was added. The workflow reads optional `CSC_LINK` and `CSC_KEY_PASSWORD` repository secrets; with a real certificate the app and installer are signed with no further change. README explains the SmartScreen facts: no certificate type removes the first-download warning at once since 2024; reputation builds over time.
- **Spoken math (Calc and palette).** Number words (`zero` to `nineteen`, `twenty` to `ninety`, `hundred`, `thousand`, `million`, `billion`, `trillion`, `a hundred`, `and`, `point` decimals). Fractions with coefficients (`half`, `third`, `quarter`, `fourth` … `tenth`, singular and plural, `a quarter`, `three quarters`, `two thirds`). Word operators (`plus`, `minus`, `times`, `multiplied by`, `divided by`, `over`, `negative`). `percent` / `per cent` → `%`; `% off of` works. `double`, `triple`, `quadruple`, `twice` (with optional `of`). `squared`, `cubed`, `to the power of`, `square root of`, `cube root of`. Leading `what is`, `what's`, `how much is`, `how many is`, `calculate`, `compute`, `tell me` and a trailing `?` are ignored. Phrases after an operator work on the next number, bracket or name (`10 + half of 50` = 35, `10 + 15% of 200` = 40). Linear equations preprocess both sides first (`x + half of x = 9` → x = 6). New math words are reserved and cannot become variable names. The palette accepts number words and the new trigger words, and still leaves plain words and dates alone.
- **Bug fix found during this pass.** `overhaul-ui.js` checked `window.OVERLAY`, but `app-core.js` only declared `const OVERLAY`. As a result **Export settings only** and Data health **Clean unused images** always thought they were in a browser, even in Electron. `app-core.js` now sets `window.OVERLAY = OVERLAY`.
- **Repo files.** New `.gitignore` (keeps `node_modules/`, `release/`, `dist/`, `shots/`, `archive/`, `Overlay-source-*.zip` and logs out of git), rewritten `README.md` (download, updates, SmartScreen and signing, source run, tests, release steps, data location), `.github/workflows/release.yml`.
- **Docs/hints.** Calc hint mentions word sums; Help Calc gains a **Math words** group; Help UI gains an **Updates** group.

Version bumped to 2.21.0 in `package.json`, `package-lock.json` (which now includes `electron-updater` 6.8.11 and its dependencies) and the footer fallback in `app/overhaul-ui.js`.

## Release result

GitHub was connected during this pass. The tag `v2.21.0` and the release at <https://github.com/naturefacts101-sys/SCP-Overlay/releases/tag/v2.21.0> are live. The GitHub connection gives repository tools, not git push, so the tagged source is commit `a8cf648` on `main` (build tree `0e021cf…`; two temporary sync-workflow commits were added and removed along the way, and `main` then gained this ledger commit). The first Windows run failed one test, `open-link launches picked browser`, because the test started a `.sh` fake browser, which Windows cannot run. The test now uses `process.execPath` on Windows. After that fix the Release run (50712421254) passed every step. Release assets: `Overlay-Setup-2.21.0.exe` (80,741,731 bytes), `Overlay-Portable-2.21.0.exe` (80,504,718 bytes), `Overlay-Setup-2.21.0.exe.blockmap`, `latest.yml`.

## Audit

Two audit passes ran: one after the first green test run, and one after the release. Fixes from the first pass, applied and re-checked:

- A failed install no longer leaves the app in quitting mode. The `beforeInstall` hook was removed from `electron/updater.js` and `electron/main.js`; `quitting` is now set only by the real `before-quit` event when electron-updater calls `app.quit()`.
- A late updater error after an install request now sets the error state instead of being ignored.
- README signing text corrected: `CSC_LINK` is for `.pfx` certificates; Azure Artifact Signing needs separate Azure settings that are not wired up.
- `.gitignore` keeps `.env`, `.env.*` (except `.env.example`) and `coverage/` out of git.

The release audit led to this ledger update, local refs aligned with `origin/main` and the remote `v2.21.0` tag, the temporary file-host copies deleted, and the workflow actions bumped to `actions/checkout@v7` and `actions/setup-node@v7` for future releases (Node 24 runtime; the 2.21.0 release itself was built with `v4`).

Structure notes left for later: `app/overhaul-ui.js` grew to about 1,650 lines and the Updates box could move to its own file; the palette has its own copy of the math word list; legacy Calc variables named with a math word are dropped on load (new such names are refused).

## Checks run

| Check | Result |
|---|---|
| `node --check` on edited app, electron and test files | pass |
| `node tests/overhaul-test.js` | 91/91 pass (incl. 7 `updateStatusText` checks) |
| `node tests/tools-test.js` | 92/92 pass (incl. 12 spoken-math checks) |
| `node tests/notes-test.js` | 85/85 pass |
| `node tests/backups-test.js` | 20/20 pass |
| `node tests/main-stub-test.js` | 182/182 pass (incl. 14 updater checks: idle, check error, up to date, available, install refused before download, download error, downloaded 100%, failed install reports error and allows retry, silent install + reopen, dev and portable gates, return to idle) |
| `npm ci --ignore-scripts` | exit 0, lockfile in sync, `electron-updater` 6.8.11 and `electron-builder` 25.1.8 installed |
| electron-builder package check (`--win --dir --publish never`, output to `/tmp`) | exit 0; `app.asar` contains `electron/updater.js`, `electron-updater` and all its runtime deps (`builder-util-runtime`, `fs-extra`, `js-yaml`, `lazy-val`, `lodash.*`, `semver`, `tiny-typed-emitter`) |
| NSIS afterPack check (`--win nsis --publish never`, output to `/tmp`) | stops at "wine is required" on this Linux VM as expected, but writes `resources/app-update.yml` with `owner: naturefacts101-sys`, `repo: SCP-Overlay`, `provider: github`, `releaseType: release` and no `publisherName` (unsigned) |
| Workflow YAML parsed with `js-yaml` | pass (6 steps, `permissions: contents: write`); parsed again after bumping the actions to `v7` |
| Windows GitHub Actions release run 50712421254 | pass after the test fix: tag check, `npm ci`, `npm test` and build/publish all succeeded |
| Published `latest.yml` and installer | version 2.21.0, path `Overlay-Setup-2.21.0.exe`, size 80741731; sha512 in `latest.yml` matches the downloaded installer |
| Installer contents (extracted with 7za) | `resources/app-update.yml` has owner, repo, provider and releaseType and no `publisherName` (unsigned); `resources/app.asar` version 2.21.0 contains `electron/updater.js`, `electron-updater`, update IPC, the Updates box, `quarter` math and the preload updates bridge |
| Real `electron-updater` `NsisUpdater.checkForUpdates()` against the live release (Node stub for Electron, Windows feed) | pass: from 2.20.0 it logs `Found version 2.21.0 (url: Overlay-Setup-2.21.0.exe)` and emits `available:2.21.0`; from 2.21.0 it emits `not-available:2.21.0` |
| Browser smoke (preview host), normal browser mode | pass: palette calc `half of 50 = 25`, `Half of fifty = 25`, `fifty plus fifty = 100`, `quarter of eighty = 20`, `fifteen percent of 200 = 30`, `five times five = 25`, `what is half of fifty? = 25`; plain `fifty` and date `2026-12-20` show no calc row; Updates box shows the desktop-only text with Check disabled; palette **Check for updates** opens Settings → UI and shows the desktop-only toast |
| Browser smoke with a simulated preload bridge (`window.overlay`) | pass: idle status `Overlay 2.21.0. Check GitHub…`; Check → available text, Download shown, toast; Download → downloaded text, Restart shown, toast; Restart → install call + toast; live progress event → `Downloading update… 43%`; error status; Releases page → `openLink` with the repo releases URL; Export settings only → `exportData` call and saved toast (bug fix); Data health Clean unused images → `mediaCleanup` call (bug fix); UI settings search `updates` → `1 of 9 match` and restores; Help search `Releases page` → 2 of 16 rows |

Not checked: a real Electron window; running the installer, the portable exe and **Restart and install** on a Windows PC; real certificate signing and SmartScreen behaviour on Windows; the 80 MB update download itself (the live check was verified only up to the `update-available` event).

## Ranked list status

Unchanged from 2.20.0: 253 ranked entries; 174 added; 73 not added (27 Good, 36 Neutral/QOL, 10 Meh); 51 marginal holds; 11 rejected Worse ideas.

## Notes for the first release

- 2.20.0 and older cannot update themselves. Download `Overlay-Setup-2.21.0.exe` from the Releases page and install it by hand once.
- Future releases: bump `version` in `package.json`, commit to `main`, then push a matching tag (for example `v2.21.1`). The workflow checks that the tag matches `package.json` and publishes the installer, portable exe and `latest.yml`.
- The Electron main window only sends update status to the main window; detached module windows do not show update controls.

## Follow-up: wrapped tab strip and notices

Small follow-up pass on `main`; version stays 2.21.0 and no new release was made.

- **Tab strip wraps.** The P23 sideways scroll (added in 2.19) was removed from `app/overhaul.css`. The tool tabs now wrap onto more rows when the overlay is too narrow, with no horizontal scrollbar. `app/styles.css` gives each tab a content-sized box (`1px solid var(--line)` border, `--panel` fill, 7 px side padding) with a 4 px gap. Hover lightens the fill (`--panel-2`); the active tab keeps the accent fill and accent border. No JavaScript changed. The backlog docs (`TRIAGE-2.18.md`, `prototypes/`) still describe P23 as added; this ledger is the record of the reversal.
- **README notices.** README has a new **About this project** section (written with AI, personal tool, no warranty) and a **Licenses and notices** section: SCP logo and theme under CC BY-SA 3.0 with credit to the SCP Wiki and logo authors far2 and Aelanna, the share-alike note from the SCP Wiki licensing guide (projects that use SCP content or the logo should release under CC BY-SA 3.0 or a compatible license), and an unofficial-project note; Notes Markdown engine is home-made (`app/notes-md.js`) so no Markdown library license applies; Electron 32 (MIT) license files ship with the app; electron-updater 6.8.11 (MIT) and its dependency licenses (MIT, ISC, BlueOak-1.0.0, Python-2.0); no license file for Overlay's own code yet. Build-only tools (electron-builder, NSIS) are not listed.
- **Checks.** `npm test` passed after the CSS change (overhaul 91/91, tools 92/92, notes 85/85, backups 20/20, main-stub 182/182). Browser check on the preview host: at 660 px the 10 tabs sit in one row with no overflow (strip `scrollWidth` 658 = `clientWidth`, last tab ends at 583 px); at 500 px they wrap into 8 + 2 boxes; at 380 px into 6 + 4 boxes; at 340 px and 320 px into 5 + 5 boxes; in every case the strip and page have no sideways scroll. At 170% text at 320 px the tabs wrap into 3 + 3 + 3 + 1 boxes with no clipped labels or overflow. A click on **Notes** in the second row at 340 px switched the tab and showed the Notes panel. Hover on **Notes** at 380 px gave the `--panel-2` fill with the plain border, while active **Timer** kept the accent fill and accent border. The real Electron window and Windows fonts were not viewed.
- **Audit.** One audit ran after the first commit (`9a3908e`, run 50723082499; the sync workflow was removed in that commit and its file-host copy deleted). Worthwhile fixes applied in a follow-up commit: content-sized tabs so a widow row does not stretch across the window, a hover style that differs from the active tab, and the CC BY-SA share-alike sentence. Left as is: build-time tool licenses, the historical triage docs, and bar-mode chips (`.bar-mods`), which keep their boxes and sideways scroll in the fixed-height bar window.
