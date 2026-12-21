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

## Audit

One audit pass ran after the first green test run. Fixes applied and re-checked:

- A failed install no longer leaves the app in quitting mode. The `beforeInstall` hook was removed from `electron/updater.js` and `electron/main.js`; `quitting` is now set only by the real `before-quit` event when electron-updater calls `app.quit()`.
- A late updater error after an install request now sets the error state instead of being ignored.
- README signing text corrected: `CSC_LINK` is for `.pfx` certificates; Azure Artifact Signing needs separate Azure settings that are not wired up.
- `.gitignore` keeps `.env`, `.env.*` (except `.env.example`) and `coverage/` out of git.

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
| Workflow YAML parsed with `js-yaml` | pass (6 steps, `permissions: contents: write`) |
| Browser smoke (preview host), normal browser mode | pass: palette calc `half of 50 = 25`, `Half of fifty = 25`, `fifty plus fifty = 100`, `quarter of eighty = 20`, `fifteen percent of 200 = 30`, `five times five = 25`, `what is half of fifty? = 25`; plain `fifty` and date `2026-12-20` show no calc row; Updates box shows the desktop-only text with Check disabled; palette **Check for updates** opens Settings → UI and shows the desktop-only toast |
| Browser smoke with a simulated preload bridge (`window.overlay`) | pass: idle status `Overlay 2.21.0. Check GitHub…`; Check → available text, Download shown, toast; Download → downloaded text, Restart shown, toast; Restart → install call + toast; live progress event → `Downloading update… 43%`; error status; Releases page → `openLink` with the repo releases URL; Export settings only → `exportData` call and saved toast (bug fix); Data health Clean unused images → `mediaCleanup` call (bug fix); UI settings search `updates` → `1 of 9 match` and restores; Help search `Releases page` → 2 of 16 rows |

Not checked: a real Electron window, a real GitHub Release download/install, the GitHub Actions run on a Windows runner, real certificate signing, SmartScreen behaviour on Windows, and a final push to GitHub (this workspace has no GitHub write credential).

## Ranked list status

Unchanged from 2.20.0: 253 ranked entries; 174 added; 73 not added (27 Good, 36 Neutral/QOL, 10 Meh); 51 marginal holds; 11 rejected Worse ideas.

## Notes for the first release

- 2.20.0 and older cannot update themselves. The first CI release (2.21.0) must be installed by hand once.
- Push tag `v2.21.0` after the commit reaches GitHub. The workflow checks that the tag matches `package.json` version 2.21.0.
- The Electron main window only sends update status to the main window; detached module windows do not show update controls.
