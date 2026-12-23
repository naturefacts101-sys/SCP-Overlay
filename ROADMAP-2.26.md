# Overlay 2.26 — proposed release plan

Date: 2026-12-23. Base: Overlay 2.25.1. This list comes from the 2.25.0 freeze
review, [CODE-OVERVIEW.md](CODE-OVERVIEW.md), and the prototype backlog
([PROTOTYPES-2.23.md](PROTOTYPES-2.23.md), [PROTOTYPE-LEDGER.md](PROTOTYPE-LEDGER.md)
"not added" bands). It is a proposal, not a commitment: cut it down to fit the
release.

## Goals for 2.26

1. Make a freeze like 2.25.0 impossible to ship again.
2. Remove the release risks found in the code overview (version copies, old
   Electron, no page-level test, giant files).
3. Fix the text-scale layout that clips the title and footer.
4. Ship a small, high-value feature set from ideas already tested in
   prototypes. Do not repeat a 450-feature round.

## Part 1 — Fixes and engineering (do these first)

| # | Item | Size | Why it matters | Done when |
|---:|---|---|---|---|
| 1 | **Page smoke test in `npm test`** | S-M | The 2.25.0 freeze passed 2,606 unit checks because no test loads the real page with a live `MutationObserver`. | `tests/page-smoke-test.js` loads `app/index.html` in jsdom with a working `MutationObserver` and a mock `window.overlay`. It waits at most 10 s for `window.__oiUiReady` and fails on timeout. It checks 4 timer presets, 4 urgency options, sound label, no page errors. It also opens `panel-update` and pushes status states: idle, checking, available, downloading, downloaded, error, migrated, missing, move back. |
| 2 | **Canary test for observer loops** | S | The failure was a callback that rewrote an attribute it watched; every such watcher should prove it settles. | The smoke test drives a change in the Update panel, waits, and checks the page still answers (a `setTimeout` fires, `__oiUiReady` stays true). Add the same check for the second `#panel-update` observer and the notes observers. |
| 3 | **One owner for the Update panel host** | M | Two scripts write `#ovUpdateHost`: `overhaul-ui.js` writes `textContent`, `hidden` and `dataset.updateState` without change checks, and `ideas-update.js` observes the host and rebuilds parts. `watchUpdateHost` only isolates `syncAll()`. | All writes of the host come from one module (or `overhaul-ui.js` diffs before writing, like `setHidden`). The second `#panel-update` observer uses the same disconnect-during-write rule. Smoke test covers the status states above. |
| 4 | **Single source for the version** | S | The version lives in six places (`package.json`, `package-lock.json` x2, `APP_VERSION_FALLBACK`, `VERSION_FALLBACK`, `ideas-backups.js`). A missed copy shows the wrong version in the UI or backup names. `window.OVERLAY_VERSION` and `window.APP_VERSION` are read but never set. | Preload exposes `window.overlay.appVersion` from `app.getVersion()`; the page uses it. One fallback stays for tests and a test compares it with `package.json`. Release checklist loses three manual edits. |
| 5 | **Test the Migrate data button logic** | S | The `setHidden` and `disabled` guards from 2.25.1 only ran in a temporary jsdom check, not in `npm test`. | Move the hidden/disabled rules of `syncMigrateUi` into a pure helper (for example `migrateButtonState(rawInfo, bridged, busy, missing)`) and test every combination: bridged and not, migrated, missing folder, busy, moving. |
| 6 | **CI on every push and pull request** | S | Today `npm test` runs in CI only when a release tag is pushed. A broken commit can sit on `main` until release day. | A `test.yml` workflow runs `node --check` on all JS files, `git diff --check` and `npm test` on pushes and pull requests. Keep the release workflow. Add a Windows job if cost allows (`npm test` on Windows catches path bugs like the 2.24.0 one). |
| 7 | **Error wrap for add-on `init()`** | S | Each add-on `init()` is its own `DOMContentLoaded` listener, so one exception does not stop the others, but the user only sees a half-built panel and a console error. A loop cannot be stopped this way (JavaScript has one thread); tests and observer rules prevent loops. | `OI.ready` runs each callback in `try/catch`, logs the add-on name to the error log and shows one toast or warning. Test with a throwing fake add-on and check that the later callbacks still run. |
| 8 | **Layout at large text scales** | S-M | Text size goes from 80% to 170%. The window starts at 380x560 and is resizable (minimum 340x460); the header grows a little, the brand and footer use `…`, and the footer font is capped at 1.3x. At a narrow window with a large scale the brand and footer are still cut short with `…` (seen in the 2.25.0 screenshot; the exact threshold was not measured). | Pick one: (a) the main process grows the window when the text scale changes and keeps it on screen, (b) keep `…` but add a title tooltip with the full text and make sure the footer hint stays readable, or (c) lower the top of the scale range with a short hint. Check 80%, 100%, 125%, 150%, 170% at 340, 380 and 420 px wide and on a 1366x768 screen: all controls usable, no hidden controls, brand and footer readable or explained by a tooltip. |
| 9 | **Electron upgrade** | M-L | Electron 32 shipped in 2024 and no longer gets security fixes. | Choose a current Electron major that works with the current electron-builder and electron-updater. Do it as its own change before features. Check: `npm test`, NSIS + portable build, updater harness (`2.25.1 -> 2.26.0` and `2.26.0 -> no update`), tray, global hotkeys, detached module windows, splash, the PowerShell fullscreen watcher. If a blocker appears, stay on 32 and record why. |
| 10 | **Split the two hottest big files** | M | `electron/main.js` is 2,597 lines with 78 IPC channels spread across six sections; the Update panel code in `overhaul-ui.js` is part of a 2,247-line file. | Move IPC registration and the updater/data-move wiring out of `main.js` into modules (for example `electron/ipc.js`, `electron/app-update.js`) without behavior changes. `tests/main-stub-test.js` stays green. Move the Update panel writes into one place (item 3). Do not attempt a big-bang rewrite of the 48 global scripts. |
| 11 | **Release check on the packed app** | S | The release workflow builds and publishes without running the page. A packaging-only break would reach users. | After the smoke test exists, run it against the files inside `resources/app.asar` (extract with `@electron/asar`, then run jsdom on the extracted `app/index.html`). Do this in the release workflow before publish, or as a required manual release step. Keep the SHA-256 and `electron-updater` feed check in the release checklist. |
| 12 | **Docs cleanup** | S | Many root docs and source zips sit beside the code; README's "Project layout" does not mention the overview or roadmap. | Add `CODE-OVERVIEW.md` and `ROADMAP-2.26.md` to the README layout list. Move old `Overlay-source-v*.zip` files to `archive/` (or leave them and stop adding new ones). Low priority. |
| 13 | **Bad-release playbook** | S | 2.25.0 shipped a total freeze, and the response steps were worked out as we went. | Write a short runbook (in `README.md` or a new `RELEASE.md`): open an issue with the `bug` label; put a **Known issue** warning at the top of the bad release page and link the last good version; publish a verified patch; check the updater offers the patch from the bad version; point the warning at the patch and keep it as a record; close the issue with a comment that lists the release link and checks. |

## Part 2 — Feature candidates

All of these come from prototypes that passed tests but were **not added** in
the 2.23 round (25% or more overlap band), unless another source is named.
Pick 6 to 8.
Each needs pure-helper tests plus a smoke check.

### Daily use and integration

| # | Feature | Source | Size | Note |
|---:|---|---|---|---|
| F1 | **Unified quick-add box** with `t `, `r `, `l `, `n ` prefixes | 2.23 prototype, Great, 45% overlap | M | One box: `t 10 pasta` starts a timer, `r Call Sam @tomorrow` adds a reminder, `l milk` adds a checklist item, `n buy milk` adds a note, `12*3` shows 36. The palette already handles note capture, natural timer text and inline sums. |
| F2 | **Live tab tooltips** | 2.23 prototype, Great, 25% | S | Tab titles show running timers, due reminders and the next alarm; the Timer badge already exists. Good for keyboard and screen-reader users. |
| F3 | **F1 opens the Help card for the current tab** | 2.23 prototype, Good, 30% | S | `Help.open(state.tab)` exists behind the `?` button; bind F1, add it to the cheat sheet, and update the 17-row cheat-sheet checks in `tests/round223-ideas-appwide-test.js`. |
| F4 | **Import a settings-only file** without touching notes or timers | 2.23 prototype, Great, 40% | S-M | `Export settings only` (`overlay-settings`) already exists; import refuses it today with the hint "Import settings in Backups instead.", but no settings-only import exists (`parseBackupText` and the drop handler both reject it). Fix the wrong hint and add the import with a preview of what changes and a backup first. |
| F5 | **Reminders: row-level extras** | 2.23 prototypes, Great/Good, 30-40% | M | Snooze 10 minutes from the row; Done on a repeating reminder rolls to the next date; an "Overdue / Today / Tomorrow / Later / Done" grouping; a "Next: Thu, Dec 24, 09:00" preview while typing. |
| F6 | **Timer: flexible duration typing and preset double-click** | 2.23 prototypes, Great, 25-45% | S | Accept `1h 30m`, `90s`, `1:30` in the duration field; double-click a preset starts it right away. |
| F7 | **Stopwatch: Lap hotkey and CSV copy** | 2.23 prototypes, Great/Good, 35-40% | S-M | Separate global hotkey for Lap; copy laps as CSV next to the aligned text copy. |

### Data safety

| # | Feature | Source | Size | Note |
|---:|---|---|---|---|
| F8 | **Backup verify scan** | 2.23 prototype, Good, 25% | S | Each backup row shows OK / Check / Broken using the existing `inspectBackup` logic from the Study Backup doctor. |
| F9 | **Data health: one click moves extra duplicate notes to Trash** | 2.23 prototype, Good, 45% | S | The Data health dialog already lists duplicate groups. Trash restore and note-delete undo exist; the bulk "Move extras to Trash" action is new and needs the same undo entry. |

### Larger, only if time allows

| # | Feature | Source | Size | Note |
|---:|---|---|---|---|
| F10 | **PureRef-style free board for notes** | Deferred from the 2.13 Notes overhaul (ROADMAP.md) | L | A free canvas of note cards, separate from the tab UI. Keep it as its own module; a 2.27 candidate if 2.26 is already full. |
| F11 | **Update channel choice (Stable / Pre-release)** | New idea (not from the prototype round) | M | Lets users opt into GitHub pre-releases. Needs `allowPrerelease` handling in `electron/updater.js`, a setting, and tests with both channels. Only add if release cadence needs it. |

## Part 3 — Libraries and tools

The app keeps its rule: plain HTML/CSS/JS in the page, no framework, no
bundler, no new runtime library for what plain JS can do. Development tools
are different.

| Library / tool | Where | Why | Decision for 2.26 |
|---|---|---|---|
| **jsdom** (dev dependency) | `npm test` | Runs the real page in Node for the smoke test. It was used on this code base already: the page starts in about 2-3 s and the 2.25.0 freeze hung it. | Add. Keep the smoke test's wait limit (10 s) so a loop fails fast. |
| **Playwright** or **WebDriver** (dev only, optional) | Nightly or manual Windows job | A real Electron window (tray, hotkeys, dialogs, multi-window modules, alerts, updater install) cannot be tested in jsdom. | Evaluate after the jsdom smoke test. Do not block 2.26 on it. |
| **electron** | Runtime | Security fixes and Chromium support. | Upgrade from 32 (item 9). Test the updater and installer after the change. |
| **electron-updater** / **electron-builder** | Runtime and build | Update feed and installers. | Keep current versions that match the chosen Electron. Keep running the `NsisUpdater` feed harness and SHA checks on every release. |
| **7zip-bin** + **@electron/asar** (dev tools) | Release verification | Extract the installer and `app.asar` to check the packed version, fixed files and fallbacks. Today this is an ad-hoc script. | Add a small checked-in script (for example `scripts/check-release.js`) so every release runs the same checks. |
| **ESLint** (optional) | Dev only | Could catch unused names, accidental globals and duplicate declarations in 48 shared-scope scripts. | Start with `node --check` in CI. Add ESLint only if it pays for itself; the code style is already consistent. |
| **Dependabot / `npm audit`** | Repo settings | Keeps Electron and updater dependencies visible. | Turn on monthly Dependabot PRs or a calendar reminder. Every bump runs `npm test` and the updater harness. |
| No new runtime UI libraries | Page | The project has no framework and no build step. | Keep it that way. |

## Part 4 — Suggested order and exit checks

| Stage | Items | Exit check |
|---|---|---|
| 1. Safety net | Items 1, 2, 4, 5, 6, 13 | A simulated observer loop fails `npm test` in under 10 s; CI runs tests on pushes; version comes from one place; bad-release runbook is written down. |
| 2. Update panel and boot safety | Items 3, 7, 11 | Smoke test covers Update panel states; error wrap logs and warns for a throwing add-on; release check runs on the extracted asar. |
| 3. Platform work | Items 8, 9, 10 | Layout usable at 80-170%; Electron upgrade builds and updates; `main.js` split with tests green. |
| 4. Features | Pick 6-8 from F1-F9 | Each has helper tests and smoke coverage; `OVERHAUL-2.26.0.md` notes; one audit before release. |
| 5. Release | 2.26.0, then patch as needed | Sync run, tag `v2.26.0`, Release workflow green, SHA-256 and `latest.yml` checked, updater harness passes, installer extraction checked. |

## Part 5 — Not doing in 2.26

- No 450-feature round like 2.23. Pick a short list and test it well.
- No big-bang rewrite of the 48 global scripts or the add-on wrapping layer
  (`OI.wrap`). Split `main.js` and the Update panel first.
- No new runtime library or framework for the page. Keep the no-build-step
  rule.
- No change to the "What's new" card rule: patch releases stay hidden, minor
  and major releases show the round card.
- Do not remove the 2.25.0 release warning when closing issue #1; it stays as
  a record for anyone who finds that version.
