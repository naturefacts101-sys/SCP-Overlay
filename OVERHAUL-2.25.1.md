# Overlay 2.25.1 — Fix the 2.25.0 freeze on launch, release notes

Date: 2026-12-23. Base: Overlay 2.25.0 (`main` at `86453ff`, tag `v2.25.0`). Version 2.25.1 in `package.json`, `package-lock.json` and the renderer version fallbacks (`app/overhaul-ui.js`, `app/ideas-appwide.js`, `app/ideas-backups.js`). Issue: [#1](https://github.com/naturefacts101-sys/SCP-Overlay/issues/1).

## What changed

- **2.25.0 freeze on launch fixed (the reported bug).** 2.25.0 opened and showed its first painted frame, then no button worked and the window did not repaint. Text scaling and resizing did not help. The cause was `syncMigrateUi()` in `app/ideas-update.js`, new with **Migrate data**. It wrote `backBtn.hidden = ...` on every Update panel sync. The Update host `MutationObserver` (present since 2.24.0) calls `syncAll()` on any mutation and watches `hidden` in the subtree. A same-value `hidden` write still queues a mutation record, so the sync called itself in a microtask loop and the browser never got a turn to paint or handle input. The game running at the time was not involved: every 2.25.0 start hit the loop. 2.24.0 has the observer but no `syncMigrateUi()`, so it does not loop.
- **`app/ideas-update.js` guards.** `syncMigrateUi()` now writes `hidden` through the existing `setHidden('oi-update-migrate-back', ...)` helper, which returns early when the value is unchanged. The `disabled` writes for **Migrate data…** and **Move back to default folder** are guarded too. New helper `watchUpdateHost(host, syncAll, Observer)` disconnects the observer before `syncAll()` and re-observes in a `finally` block, so a throwing sync cannot leave the observer off. `init()` uses it for the `#ovUpdateHost` observer. The helper is exported on `OverlayIdeasUpdate`.
- **Tests.** `tests/round223-ideas-update-test.js` adds 6 checks with a `FakeObserver` (114 -> 120): missing host or observer guard, observe options, one sync per notification with re-observe after, no sync while disconnected, re-observe after a throw, and continued work after a sync error.
- **GitHub issue and release warning.** Issue #1 records the symptoms, cause, fix and workaround (`bug` label). The 2.25.0 release page has a **Known issue in 2.25.0** warning at the top. The warning stays on that page after 2.25.1 ships, and it points to 2.25.1 as the fixed build.
- **Code overview.** New `CODE-OVERVIEW.md`: size and layout, process model, boot order, state and disk paths, feature map, update and release pipeline, tests, risks, and the freeze analysis.
- **Version bump.** 2.25.1 in `package.json`, `package-lock.json`, `APP_VERSION_FALLBACK` (`app/overhaul-ui.js`), `VERSION_FALLBACK` (`app/ideas-appwide.js`) and `currentVersion()` (`app/ideas-backups.js`). `tests/round223-ideas-appwide-test.js` now expects the 2.25.1 fallback. The What's new card stays hidden for a 2.25.0 -> 2.25.1 patch change (existing `whatsNewDecision` rule); the 2.25 feature card still shows for 2.24.x -> 2.25.1.
- **2.26 plan.** New `ROADMAP-2.26.md` lists proposed fixes, features and library decisions for the next release.

## Files

- `app/ideas-update.js`: guarded `syncMigrateUi` writes; `watchUpdateHost`; `init()` uses it.
- `tests/round223-ideas-update-test.js`: 6 new checks.
- `package.json`, `package-lock.json`, `app/overhaul-ui.js`, `app/ideas-appwide.js`, `app/ideas-backups.js`, `tests/round223-ideas-appwide-test.js`: version 2.25.1.
- `electron/main.js`: comment example uses 2.25.1 (no behavior change).
- `CODE-OVERVIEW.md`, `OVERHAUL-2.25.1.md`, `ROADMAP-2.26.md`: docs.

## Tests

- `tests/round223-ideas-update-test.js`: 120 checks (114 + 6 observer checks).
- `tests/round223-ideas-appwide-test.js`: 82 checks; the default What's new fallback check now expects `2.25.1`.
- `npm test`: 2,612 checks pass in 31 test files.

## Checks run

| Check | Result |
|---|---|
| `node --check` on edited app, electron and test files | pass |
| `npm test` | exit 0: 2,612 checks pass in 31 test files |
| `git diff --check` | clean |
| DOM harness (jsdom 24, temporary check) | fixed page with `MutationObserver` on: plain and mocked-bridge runs ready in about 2.1-2.6 s, 4 presets, 4 urgency options, sound label, "Stable" channel, Migrate status, 0 page errors. Old 2.25.0 code hung (15 s timeout) |

Not checked here: a real Electron window on Windows, a real Chromium
`MutationObserver`, and the installed 2.25.0 -> 2.25.1 update. This VM is Linux
and cannot run the Windows build. The released installer and updater feed are
checked after the release; see Release result.

## Audit

One audit pass ran on the uncommitted 2.25.1 work before the release commit.
Fixes applied and re-checked:

- `CODE-OVERVIEW.md` risk 6 corrected: the window is resizable (380x560 start,
  minimum 340x460), the header grows and brand/footer use ellipsis; the text
  is cut short with `…` at narrow width and large scale, not clipped by a
  fixed window. The unmeasured 150% threshold was removed.
- `CODE-OVERVIEW.md` Migrate status corrected per run mode (mock bridge vs no
  bridge).
- `ROADMAP-2.26.md` item 7 corrected: each `OI.ready` callback is its own
  `DOMContentLoaded` listener, so one throwing callback does not stop the
  others; the value of the wrap is a clear error-log entry and one visible
  warning.
- `ROADMAP-2.26.md` item 8 reworked with the real window and scale limits
  (80% to 170%, resizable window, minimum 340x460).
- `ROADMAP-2.26.md` F4 now includes the wrong drop hint in `app/ideas-ui.js`
  ("Import settings in Backups instead."), which points to a feature that does
  not exist.
- `ROADMAP-2.26.md` F3 notes the 17-row cheat-sheet checks to update; F9 now
  says Trash restore and note-delete undo exist and the bulk move is new; the
  intro wording is fixed for F10; a bad-release playbook item was added.
- `ROADMAP-2.26.md` is part of the release commit, so these notes do not name
  a file missing from the tag.
- The 2.25.0 Known issue warning is updated after release to point to 2.25.1
  as the fixed build; the warning stays on that page.

Left as is: the version still lives in six places (planned for 2.26, item 4),
and the Update panel still has two writers and a second observer without a
self-write guard (it does not loop today; planned for 2.26, item 3).

## Release result

- Release: [v2.25.1](https://github.com/naturefacts101-sys/SCP-Overlay/releases/tag/v2.25.1),
  release id `494258543`, published 2026-12-23T08:38:26Z.
- Git: release commit `38c09c6aaa8303139eade4563d68504166134552` on
  `main` (tree `59efe56e2a9bdcd32b5e3435e824b27f15356a36`), annotated tag
  object `4c6aa69c4f1c5a7fb10a89e9a23de2d3c22b5d34` (`v2.25.1`). Sync
  workflow run `51288152991` applied the release tree to `main`.
- Release workflow run `51288303042` (tag `v2.25.1`): success. The `windows`
  job passed the tag/version check, `npm ci`, `npm test` and build/publish.
- Assets (downloaded and compared with the GitHub SHA-256 digests):

| File | Bytes | SHA-256 |
|---|---:|---|
| `Overlay-Setup-2.25.1.exe` | 81,033,437 | `f192c1eba0760a882b3e75cec2fabc363269f3fe62cc7f5e96c1c6e3ba4a4734` |
| `Overlay-Portable-2.25.1.exe` | 80,796,439 | `37ff7f3d60f9c6ea07c94dab75016dcf4a3f44ef4e1bf07968e0a70b2324e2da` |
| `Overlay-Setup-2.25.1.exe.blockmap` | 86,408 | `ddf4df101d92a4b5a89d31c649e0a1aef2f6fff4b18725a68a9188ed66243fb2` |
| `latest.yml` | 345 | `845a1bacdee253feb29c099af234b3658cf4606a9a11a845102ca6ae7c090bd1` |

- `latest.yml`: version `2.25.1`, path `Overlay-Setup-2.25.1.exe`, size
  81,033,437, releaseDate `2026-12-23T08:38:32.058Z`. The size and SHA-512
  (`GecmuU5FV1NO6x6/b/NNjlsF8SqJqlScjx2k1cr6xvLpcE6zzI7Gjh1byqQ4qsBjHue01/EjQb8+xiZVR3gvog==`)
  match the downloaded Setup exe.
- Installer: extracted with `7zip-bin` `7za`: 74 files, 282,932,937 bytes;
  `resources/app-update.yml` names `naturefacts101-sys/SCP-Overlay`, provider
  `github`, releaseType `release`; `resources/app.asar` is 5,219,465 bytes and
  extracts to 352 files.
- Packed app (`@electron/asar` extract): `package.json` version `2.25.1`,
  main `electron/main.js`. `app/ideas-update.js` has `watchUpdateHost` and
  `setHidden('oi-update-migrate-back', ...)`; the three version fallbacks read
  `2.25.1`; no `2.25.0` fallback remains. `app/` (85 files) and `electron/`
  (12 files) match the `v2.25.1` tree after CRLF normalization; only
  `app/assets/.gitkeep` is not packed.
- jsdom 24 smoke on the extracted `app.asar` page: plain and bridge runs ready
  in 2,452 ms and 2,480 ms, 4 presets, 4 urgency options, Migrate status text
  for each mode, 0 page errors.
- `electron-updater` 6.8.11 feed harness (Windows stub, live GitHub feed,
  packaged `app-update.yml`): from `2.25.0` it emits `update-available` 2.25.1
  (`Overlay-Setup-2.25.1.exe`, 81,033,437 bytes, same SHA-512); from `2.25.1`
  it emits `update-not-available`. No error logs.
- v2.25.0 release page: the **Known issue in 2.25.0** warning stays at the top
  and now points to 2.25.1 as the fixed build.
- Issue #1: closed as completed with a comment that links the release and
  lists the checks.

Not checked: a real Electron window on Windows (including a real Chromium
`MutationObserver`), an in-place update from an installed 2.25.0 (the frozen
app cannot run its updater), code signing and SmartScreen.
