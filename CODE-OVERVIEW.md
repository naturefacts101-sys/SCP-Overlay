# Overlay code overview

Code state: v2.25.1 (released 2026-12-23).
Date: 2026-12-23.

This document maps the code base: what each part does, how a start of the app
runs, where data lives, how updates and releases work, and which weak points to
watch. Section 13 covers the 2.25.0 freeze bug in detail.

## 1. What the app is

Overlay is a Windows desktop study and reminder tool built with Electron 32.
The window stays on top of other windows. It holds a timer, alarm, stopwatch,
reminders, calculator, checklist, saved lists, a Markdown notes app, study
tools and stats. It also has a small bar mode, detached module windows,
full-screen alerts, and an updater that reads GitHub Releases.

The renderer (the page in the window) is plain HTML, CSS and JavaScript. There
is no bundler, no framework and no build step. The desktop shell is Node.js.

## 2. Numbers at a glance

| Part | Files | Lines | Notes |
| --- | ---: | ---: | --- |
| `electron/` (main process and preloads) | 12 | 5,508 | `main.js` alone is 2,597 lines and registers 78 IPC channels |
| `app/*.js` (renderer scripts) | 51 | 57,767 | 48 scripts load in `index.html`; the other 3 run in the module, alert and splash windows |
| `app/*.css` | 27 | 14,669 | 24 stylesheets load in `index.html` |
| `app/*.html` | 5 | 1,411 | main window, detached module, alert, drag label, splash |
| `tests/*.js` | 32 | 10,259 | 31 test files run in `npm test` |
| Total (code and tests) | 127 | 89,614 | |

- `app/` holds 83 files and one `assets/` folder.
- `app/index.html` loads 48 classic `<script>` tags in a fixed order: 29 up to
  and including `app.js`, then 19 `ideas-*` scripts.
- There are 20 `ideas-*.js` files: `ideas-pack.js` loads before `app.js`;
  `ideas-kit.js` and 18 feature add-ons load after it.
- `npm test` runs 31 test files with 2,612 checks and no framework.
- Dependencies are small: Electron 32 and electron-updater 6 at runtime,
  electron-builder for builds only. The page uses no libraries.

## 3. Folder map

| Path | What is in it |
| --- | --- |
| `app/` | All renderer code: HTML pages, CSS, and plain scripts. |
| `electron/` | Main process (`main.js`), helper modules, and four preload scripts. |
| `tests/` | Plain Node test scripts (`node tests/<name>.js`). |
| `build/` | App icons and installer images for electron-builder. |
| `.github/workflows/release.yml` | Windows build and GitHub Release workflow, started by a `v*` tag. |
| `OVERHAUL-*.md` | Release notes and ledgers, one per version. |
| `TRIAGE-2.18.md`, `ROADMAP.md`, `SUGGESTIONS.md`, `PROTOTYPE-LEDGER.md`, `PROTOTYPES-*.md` | Idea backlog and prototype records. Not loaded by the app. |
| `prototypes/`, `archive/`, `release/`, `triage/`, `Overlay-source-v*.zip` | Old snapshots and working material. Not part of the build. |

## 4. Process and window model

Electron runs two kinds of process. The **main process** (`electron/main.js`)
has full Node.js access and owns windows, tray, hotkeys and files. Each
**renderer** is a Chromium page with no Node.js access. They talk only through
the preload bridge ("IPC" below means the message channel between a page and
the main process).

```
Main process (electron/main.js)
  |-- main window          app/index.html      preload.js         -> window.overlay
  |-- detached module      app/module.html     preload-module.js  -> window.overlayModule
  |-- alert window         app/alert.html      preload-alert.js   -> window.alertBridge
  |-- drag label window    app/ghost.html      preload-ghost.js   -> (label text only)
  |-- splash window        app/splash.html
  |-- tray icon, global shortcuts, PowerShell fullscreen detector
  `-- files: backups, note images, error log, updater, data move
```

`app/shared.js` holds constants and normalizer functions (limits, defaults,
backup and state rules). Both the main process (`require('../app/shared.js')`)
and the pages (`window.OverlayShared`) use it, so the two sides agree on what
valid data looks like.

Each page has a Content-Security-Policy meta tag that blocks outside scripts
and network sources. Windows use `contextIsolation: true` and
`nodeIntegration: false`.

### Main process modules (`electron/`)

| File | Lines | Job |
| --- | ---: | --- |
| `main.js` | 2,597 | App lifecycle, main window, splash, bar/card modes, auto hide/show, tray, detached module windows and drag-back, global hotkeys, backup and error-log IPC, updater and data-move wiring, notes images/links/browsers, all IPC handlers. |
| `backups.js` | 701 | Prune rules (keep count, per-kind counts, pins, monthly snapshots, age), JSON and folder backups with note images, checksums, error log tail and rotation. |
| `updater.js` | 577 | Wraps electron-updater. State machine, status snapshot, check/download/install, auto-check timer (12 s after start, then 15 min to 7 days), update cache folder that follows a data move. |
| `data-move.js` | 553 | File work for **Migrate data**: write a plan, copy, verify checksums, write `data-location.json`, apply the plan on restart, and move back. |
| `alerts.js` | 328 | One alert window for all alert looks: fade-in card, finished card, full-screen RED ALERT. Snooze presets, note limit, replay sound waves. |
| `media.js` | 220 | Note images stored as files in the `media` folder. Sniffs file type, cleans unused files. |
| `fullscreen.js` | 171 | Best-effort Windows-only detector: a PowerShell loop reports when another app covers its monitor. Needs two "not fullscreen" reads in a row; ignores Overlay, the shell and maximized windows. |
| `ghost.js` | 167 | Small click-through label window that follows the pointer while a bar module is dragged. |
| `preload.js` | 139 | Exposes `window.overlay` to the main window. |
| `preload-module.js` | 21 | Exposes `window.overlayModule` to detached module windows. |
| `preload-alert.js` | 13 | Exposes `window.alertBridge` to the alert window. |
| `preload-ghost.js` | 21 | Gives the drag label window its text. |

`main.js` has no split into small modules. It is ordered by comment banners:

- Displays; main window; startup splash; bar and card mode; auto action when
  the pointer leaves; fullscreen watcher; tray.
- Detached module windows; drag a module back to the bar; stopwatch, focus and
  quick-timer hotkeys.
- Backups and error log; updates; data move; 2.23 add-on bridges.
- IPC handlers: the main `IPC` block holds 43 channels; the rest sit in
  their own sections (backups, updates, data move, add-on bridges, notes).
  All 78 registrations span lines ~1764-2420.
- Notes media, links and browsers; big notes view; app lifecycle.

### IPC surface

All channels are registered in `main.js`. The `IPC` block near the end holds
43 of them; the rest sit with their modules (backups, updates, data move,
add-on bridges, notes):
`ipcMain.handle(...)` for requests that return a value and `ipcMain.on(...)`
for one-way events. Preload scripts wrap them into small objects:

- `window.overlay`: window move/drag/pin/fade/hide, click-through passthrough,
  bar geometry, module detach/attach, alerts, backups and exports, update
  (`status`, `check`, `download`, `install`, `migrate`, `setAutoCheck`,
  `onStatus`), notes media, link and browser helpers, auto-hide settings.
- `window.overlayModule`: actions and close requests for a detached module.
- `window.alertBridge`: alert actions (done, snooze, stop) back to main.

Most handler inputs are cleaned on the main side (length limits, allowed
names, path checks). That is the security boundary and the place to add checks
for any new channel.

## 5. Renderer layout and boot order

`app/index.html` holds all screens of the main window: the bar, the tab strip
(Timer, Alarm, Stopwatch, Reminders, Calc, Checklist, Saved lists, Notes,
Study, Stats), and the Settings hub panels (Sound, Tones, Alerts, UI, Update,
Focus, Bar). `app/app.js` builds or fills most of the first tab from HTML
templates and saved state.

Scripts load in one fixed order because they are classic scripts that share
global names:

1. **Shared rules** - `shared.js` (constants, normalizers), `overhaul-core.js`
   (pure helpers: note templates, update text normalizers, tool catalog).
2. **Core tools** - `tools.js`, `tools-check.js`, `tools-calc-ui.js`,
   `tools-check-ui.js`.
3. **App shell** - `app-core.js` (state, settings, load/save, colors, format
   helpers, error and backup glue), `app-alerts.js` (alert overlay and sound
   playback), `app-tools.js`, `app-bar.js` (bar mode, detached modules,
   drag-back), `app-settings.js`.
4. **Notes** - `notes-md.js` (own Markdown engine), `notes-zip.js`,
   `notes-lab.js` (experimental live-preview dialog), `notes-core.js`
   (model, 2,742 lines), `notes-web.js`, `notes-text.js`, `notes-blocks.js`,
   `notes-ui.js`, `notes-tools.js`, `notes-media-ui.js`, `app-notes.js`.
5. **Shell extras** - `app-backups.js`, `app-stats.js`, `app-palette.js`
   (Ctrl+K command palette), `help.js`, `overhaul-ui.js` (Settings panels,
   update panel, notes bar, study tab, theme; 2,247 lines).
6. **Add-on pack and base boot** - `ideas-pack.js` (restores add-on side
   tables from a backup before state loads), then `app.js`. The last line of
   `app.js` calls `init()`, which wires events, calls
   `OverlayOverhaulUI.init()`, starts bar rendering, hotkeys, detached module
   windows and the tick timers (100 ms, 500 ms, 15 s).
7. **Add-ons** - `ideas-kit.js` and 18 feature scripts loaded after `app.js`
   (see below).

### The `ideas-*` add-on layer

The 2.23 round added features without editing the core files. `ideas-kit.js`
exposes `window.OverlayIdeasKit` (`OI`):

- Side-table storage: `localStorage` keys `overlay_ideas_v1_<key>`.
- DOM helpers and a small toast.
- `OI.wrap(name, after)`: replaces a global function with a wrapper that runs
  the original, then `after`. Other scripts call the bare function name, so
  they pick up the wrapper. Add-ons can wrap a function again.
- `OI.ready(fn)`: runs `fn` at `DOMContentLoaded` if the page is still
  loading.

The 18 feature add-ons are IIFEs that attach `window.OverlayIdeas*` objects:
timer, stopwatch, alarm, reminders, calc, checklist, savedlists, notes, study,
sound, alerts, ui, update, focus, bar, backups, stats, appwide. Seventeen of
them register an `init()` with `OI.ready`; `ideas-calc.js` is a small helper
API only. `ideas-ui.js` sets `window.__oiUiReady` in its `init()`; that flag
is the marker tests use for "the page finished starting".

The order after `app.js` matters. When the page finishes parsing,
`DOMContentLoaded` runs the 17 add-on `init()` functions in script order:
timer, stopwatch, alarm, reminders, checklist, savedlists, notes, study,
sound, alerts, ui, update, focus, bar, backups, stats, appwide. An `init()`
that never returns blocks every `init()` after it and every later paint.

### State and local storage

- Main state lives in `localStorage` under `overlay-state-v3` (older builds
  used `overlay-state-v2`; the loaders migrate it).
- `shared.js` and `overhaul-core.js` hold the normalizers that clean every
  field on load and on import. Loaded state, imported backups and restored
  backups all pass through the same rules.
- Add-on settings live in `overlay_ideas_v1_*` side tables. `ideas-pack.js`
  saves and restores them inside the main state JSON under a `__ideas` key, so
  exports, imports and backups carry them. Data from a file is limited in key
  names and size.
- `backups_version` in the side tables drives the once-per-version backup.
- Updates: the renderer keeps update preferences in a side table; the main
  updater keeps the live auto-check timer (`setAutoCheck`) and reports status
  through `overlay:update-status`.

### Data on disk

| Item | Default place |
| --- | --- |
| Settings, notes, timers, reminders (Chromium `localStorage`) | `%APPDATA%\Overlay` |
| Backups (JSON, or a folder with `state.json` and images) | `%APPDATA%\Overlay\backups` |
| Note images | `%APPDATA%\Overlay\media` |
| Error log | `%APPDATA%\Overlay\overlay-errors.log` |
| App install | `%LOCALAPPDATA%\Programs\Overlay` (installer choice) |
| Update download | `%LOCALAPPDATA%\overlay-study-tool-updater\pending`, or `<chosen folder>\update-cache` after a data move |
| Data-move pointer (only after a move) | `%APPDATA%\Overlay\data-location.json` |
| Data-move plan (short-lived) | `migrate-plan.json` in the current data folder |

README.md has the user-facing version of this table and the privacy note.

## 6. Feature-to-file map

| Feature | Main logic | Add-on / UI layer |
| --- | --- | --- |
| Timer, alarm, stopwatch, reminders | `tools.js`, `app-tools.js`, `app-alerts.js` | `ideas-timer.js`, `ideas-alarm.js`, `ideas-stopwatch.js`, `ideas-reminders.js`, `ideas-alerts.js` |
| Calculator | `tools.js`, `tools-calc-ui.js` | `ideas-calc.js` |
| Checklist, saved lists | `tools-check.js`, `tools-check-ui.js`, `app-tools.js` | `ideas-checklist.js`, `ideas-savedlists.js` |
| Notes | `notes-*.js`, `app-notes.js`, `electron/media.js` | `ideas-notes.js` (links, extras) |
| Study tools, stats | `overhaul-ui.js`, `overhaul-core.js`, `app-stats.js` | `ideas-study.js`, `ideas-stats.js` |
| Sound and alerts | `app-alerts.js`, `electron/alerts.js` | `ideas-sound.js`, `ideas-alerts.js` |
| Settings, theme, scaling | `app-settings.js`, `overhaul-ui.js` | `ideas-ui.js`, `ideas-appwide.js` |
| Bar, detached module windows | `app-bar.js`, `electron/main.js` | `ideas-bar.js` |
| Focus and click-through | `electron/fullscreen.js`, `electron/main.js` | `ideas-focus.js` |
| Backups and error log | `electron/backups.js`, `app-backups.js` | `ideas-backups.js` |
| Update panel and Migrate data | `electron/updater.js`, `electron/data-move.js` | `overhaul-ui.js` builds the panel; `ideas-update.js` adds Migrate data, file locations, auto check |

## 7. Update and release pipeline

- `electron/updater.js` loads `electron-updater` only in an installed build.
  A source run or the portable exe never loads it; the panel then shows the
  disabled state.
- States seen by the page: idle, checking, available, downloading, downloaded,
  error, disabled. `snapshot()` also carries the data folder, backups folder,
  update file path, free space, build info, data-location state and
  auto-check state.
- Auto check: 12 seconds after start, then every chosen interval (default
  360 minutes, allowed 15 to 10080 minutes). A change of interval does not
  restart the startup check.
- The renderer side is split: `overhaul-ui.js` builds the Update panel inside
  `#ovUpdateHost` and shows the update notice; `ideas-update.js` adds Migrate
  data, the file-location list, the update log and the auto-check controls,
  and syncs the host with `syncAll()`.
- Migrate data (2.25.0): main writes `migrate-plan.json`, restarts, copies
  data + backups + note images + error log + update cache, verifies each file
  by checksum, writes `data-location.json` in the default folder, then removes
  the old files. Moving back uses the same mechanism in reverse. If the
  chosen folder is missing, the app falls back to the default folder.
- Release workflow (`.github/workflows/release.yml`): a pushed `v*` tag must
  match `package.json`; then `npm ci`, `npm test`, and
  `electron-builder --win --publish always` on `windows-latest`. It publishes
  `Overlay-Setup-<ver>.exe`, `Overlay-Portable-<ver>.exe`, `.blockmap` files
  and `latest.yml`. Code signing is optional through `CSC_LINK` and
  `CSC_KEY_PASSWORD`; without them the build is unsigned.
- Before a release: bump the version and tests, add a `WHATS_NEW` entry in
  `app/ideas-appwide.js`, write `OVERHAUL-<version>.md`, commit, tag, watch
  the Release run, verify the asset checksums, and update the release body.

## 8. Tests and CI

- `npm test` runs 31 files in order with `node tests/<name>.js`. There is no
  test framework: each file has small `check(...)` helpers and prints a
  summary. A failed check throws or sets a failed exit code.
- Most tests load the real script files into a Node `vm` context with small
  fake `window`/`document` stubs and assert on pure functions. Views and
  helpers are tested this way: timers, notes model, update helpers, focus, bar,
  appwide rules, pack rules.
- `tests/main-stub-test.js` loads `electron/main.js` with a fake Electron
  module. It covers main-process helpers and IPC handlers without a real
  window. `tests/round223-fullscreen-test.js` covers the fullscreen detector
  helpers. `tests/overlay-mock.js` is a fake `window.overlay` used by prototype
  pages, not by the `npm test` list.
- CI runs the same `npm test` in the release workflow before building.
- **Gap:** no test opens the real page in a browser-like DOM, starts Electron
  or runs an update download/install. The 2.25.0 freeze passed all 2,606 checks
  that existed then because no test opens `app/index.html` in a real page with
  a live `MutationObserver`. A small smoke test that loads `app/index.html` in a DOM
  and requires `window.__oiUiReady` within a few seconds would have caught it.
  That needs a DOM library (for example jsdom) as a dev dependency; none is
  installed today.

## 9. Code health: strengths

- Simple delivery: plain files, no build step for the page, no runtime
  libraries, small dependency tree.
- One set of validation rules in `app/shared.js` for both processes.
- Real security defaults: context isolation, no Node in pages, CSP on every
  page, narrow preload APIs, input limits on the main side.
- Careful file handling: checksum verification for data moves, backup prune
  rules, file type sniffing for note images.
- Dense, readable comments at the top of most files and above tricky rules.
- Large test suite that runs in seconds with plain Node.

## 10. Code health: risks and weak points

1. **MutationObserver feedback loops.** An observer callback that writes an
   observed attribute can call itself forever in microtasks; Chromium never
   yields to paint or input. This caused the 2.25.0 freeze (section 13). The
   other observers in the tree were reviewed and do not loop today: the
   second `ideas-update.js` observer watches only `panel.hidden` and does not
   rewrite it; `ideas-timer.js` defers its note sync with a 40 ms
   `setTimeout`; `ideas-study.js` (`enhance()`) and the `notesBig` observer in
   `overhaul-ui.js` (`injectBigTools()`) only add missing controls, so they
   settle after one extra pass; the notes-host observer in `overhaul-ui.js`
   updates the notes bar, not the observed node. The Update host observer is
   now guarded by `watchUpdateHost()`, which disconnects during `syncAll()`
   and reconnects in `finally`. Any new observer should follow the same rule:
   do not write to the observed node from its own callback, or disconnect
   while you write.
2. **No renderer smoke test.** Unit tests with fake DOM stubs cannot see event
   loops, layout or paint failures. This is the main reason a total freeze
   reached a release.
3. **Large files and global coupling.** `electron/main.js` (2,597 lines,
   78 IPC channels), `notes-core.js` (2,742), `ideas-reminders.js` (2,286),
   `overhaul-ui.js` (2,247) and `tools.js` (2,156) carry big shares of the
   logic. The 48 scripts share global names and load order. Add-ons patch the
   base app by wrapping global functions with `OI.wrap`, and `app.js` calls
   `init()` before the add-on scripts even run. A small change in one file
   can depend on another script's position in `index.html`.
4. **Duplicated version strings.** The version lives in `package.json`,
   `package-lock.json` (two places), `APP_VERSION_FALLBACK` in
   `overhaul-ui.js`, `VERSION_FALLBACK` in `ideas-appwide.js`, and a fallback
   in `ideas-backups.js` (`currentVersion`). `window.OVERLAY_VERSION` and
   `window.APP_VERSION` are read but never set in this tree, so the fallbacks
   are the real value until update status arrives. Each release must update
   all of them; a forgotten one shows the wrong version in parts of the UI or
   in backup names.
5. **Several fast timers and full re-syncs.** The page runs 100 ms and 500 ms
   tick timers, a 1 s update tick, a 30 s schedule sync and others. Most
   update functions compare before writing, but `syncAll()` in the Update
   panel rebuilds and re-checks a lot. It is cheap on a desktop, but every new
   tick should check "did it change?" before touching the DOM.
6. **Narrow width against large text scaling.** Ctrl+= and Ctrl+- change the
   text scale (`--fs`, 80% to 170%). The main window starts at 380x560 and is
   resizable (minimum 340x460). The title bar grows a little, the brand line
   and footer use ellipsis, and the footer font scales only up to 1.3x. At a
   narrow window with a large text scale, the brand line and footer are still
   cut short with `…` (the freeze screenshot shows this; the exact threshold
   was not measured). This is a layout issue, separate from the freeze; check
   80% to 170% at 340 to 420 px wide when touching the top bar or footer.
7. **Docs and leftovers.** Many root docs and source zip archives sit beside
   the code. `README.md`'s "Project layout" section is short and does not
   mention this overview. Leftover globals such as `window.OVERLAY_VERSION`
   add confusion about where the version comes from.

## 11. Where to start for common changes

| Task | Start here |
| --- | --- |
| Change saved state or limits | `app/shared.js` normalizers, then `app/app-core.js` load/save, then the feature and its tests |
| Add or change a tab or panel | `app/index.html` markup, `app/app.js` bindings, tab code in `app/app-settings.js` / `app/app-tools.js`, then the matching `ideas-*` add-on |
| Add an IPC action | Handler in `electron/main.js` (the `IPC` block or the matching section), method in `electron/preload.js`, guards on input, test in `tests/main-stub-test.js` |
| Change the update panel | `app/overhaul-ui.js` (panel and notice) and `app/ideas-update.js` (Migrate data, log, auto check); main side in `electron/updater.js` and `electron/main.js` |
| Change backups | `electron/backups.js` prune and file rules, `app/app-backups.js` UI, `app/ideas-backups.js` extra rules |
| Release a version | Section 7 checklist: six version spots, `WHATS_NEW`, `OVERHAUL-<ver>.md`, tests, commit, tag, watch Release, verify assets |

## 12. Quick code-reading path

1. `app/index.html` tab and panel ids, then the `<script>` list at the bottom.
2. `app/shared.js` constants and normalizers.
3. `app/app.js` `init()` and `electron/main.js` `createWindow()` +
   `registerIpc`-style block (search `IPC` banner).
4. `app/ideas-kit.js`, then `app/ideas-timer.js` as a small add-on example.
5. `app/ideas-update.js` (Migrate data + observer) and `app/overhaul-ui.js`
   Update panel section.
6. `electron/updater.js` and `electron/data-move.js`.
7. `electron/fullscreen.js` and the focus code in `ideas-focus.js` /
   `main.js` for the game and click-through behavior.
8. Tests next to the feature: `tests/round223-ideas-update-test.js`,
   `tests/round223-fullscreen-test.js`, `tests/main-stub-test.js`.

Proposed next work is in [ROADMAP-2.26.md](ROADMAP-2.26.md).

## 13. The 2.25.0 freeze: root cause and fix

### Symptoms

The window appears with the first painted page (styled static HTML: tab strip,
Timer panel shell, blank selects, no preset chips) and then does nothing.
Buttons do not respond, the window does not repaint, and text scaling or
resizing does not help. It happened when the user opened 2.25.0 while a game
was running.

### Cause

The game is not the cause. The bug is in `app/ideas-update.js`. The host
observer was already there in 2.24.0; 2.25.0 added the **Migrate data** code,
and its new `syncMigrateUi()` makes the loop. It happens on every launch:

1. `init()` connects a `MutationObserver` on `#ovUpdateHost` (same observer
   as in 2.24.0; v2.25.0 lines 1633-1637). It watches `hidden` and
   `data-update-state` in the whole subtree and calls `syncAll()` on any
   change.
2. `init()` then calls `syncAll()`.
3. `syncAll()` calls `tick()`, which calls `syncDetails()`, which calls
   `syncMigrateUi()`.
4. `syncMigrateUi()` wrote `backBtn.hidden = !bridged || !loc.migrated || missing;`
   (v2.25.0 line 799) on every sync, with no "did it change?" check.
5. In the DOM, setting an attribute to the value it already has still queues a
   mutation record. The observer is still connected, so its callback runs
   `syncAll()` again in the next microtask, which writes `hidden` again, and so
   on with no pause.
6. The microtask loop never returns to the browser's event loop. Chromium
   cannot paint a new frame, handle clicks or process timers, so the window
   stays on its first frame with dead controls.

`v2.24.0` has the same host observer but no Migrate data code and no
`syncMigrateUi()`. Nothing in its sync wrote `hidden` on every pass, so the
observer did not loop. The fullscreen code (`electron/fullscreen.js`,
`ideas-focus.js`, the passthrough setting) is not involved.

### Why the tests passed

The 2,606 checks at release time cover pure functions and fakes. None opens
`app/index.html` in a real page with a live `MutationObserver`. The update
tests cover the pure Migrate helpers (`sanitizeRawStatus`, `migrateStatusText`,
`migrateMissingText`) and the updater logic with fakes; they cannot load the
browser part of `ideas-update.js` (it needs `document`), so they never ran
the observer loop.

### Fix (shipped in 2.25.1)

Release notes: [OVERHAUL-2.25.1.md](OVERHAUL-2.25.1.md). Issue:
[#1](https://github.com/naturefacts101-sys/SCP-Overlay/issues/1).

In `app/ideas-update.js`:

- `syncMigrateUi()` now writes `hidden` through the existing
  `setHidden('oi-update-migrate-back', ...)` helper, which returns early when
  the value is unchanged. The `disabled` writes on the Migrate and Move back
  buttons are also guarded.
- New helper `watchUpdateHost(host, syncAll, Observer)` creates the observer,
  calls `observer.disconnect()` before `syncAll()`, and re-observes in a
  `finally` block, even if `syncAll()` throws. `init()` uses it for the
  `#ovUpdateHost` observer. The helper is exported on `OverlayIdeasUpdate` so
  tests can pass a fake constructor.
- `tests/round223-ideas-update-test.js` gained 6 checks (114 -> 120) with a
  fake observer: argument guard, observe options, one sync per notification
  with re-observe after, no sync while disconnected, re-observe after a throw,
  and continued work after an error.

### Verification done

- The real page was loaded in jsdom (a headless DOM) with a mock `window.overlay`
  bridge and with no bridge.
- With the old 2.25.0 code and a working `MutationObserver`, the same probe
  never finished within 15 seconds (the page yielded nothing).
- With the fixed code, the probe finishes quickly in both cases:
  `__oiUiReady: true`, 4 timer presets, 4 urgency options, sound and urgency
  labels filled, update channel "Stable", no page errors. The Migrate data
  status is "Data is in the default folder." with the mock bridge and
  "Migration works in the installed desktop app only." without a bridge.
- `node tests/round223-ideas-update-test.js` passes 120 checks; `npm test`
  passes all 31 test files.
- Not checked: a real Electron window on Windows, with or without a running
  game, and the installed 2.25.0 -> fixed build update path. Those need a
  Windows machine with a display.
- Release verification for 2.25.1 (assets, installer contents, updater feed)
  is recorded in [OVERHAUL-2.25.1.md](OVERHAUL-2.25.1.md).
