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
