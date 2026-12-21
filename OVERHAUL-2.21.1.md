# Overlay 2.21.1 — wrapped bar chips and release

Date: 2026-12-21. Base: Overlay 2.21.0. Follow-up to the tab-wrap and README notice change on `main` (commits `9a3908e` and `c5db8b7`). No ranked entry was consumed; the ranked totals stay at 174 added / 73 not added.

## What changed

- **Bar mode wraps.** `.bar-mods` in `app/styles.css` now wraps onto more rows instead of scrolling sideways; the bar window grows to fit. `.bar-mode` has 8 px vertical padding, and `body.bar-open .bar-mode` uses `height: auto; min-height: 58px` so an open module under a wrapped bar keeps its space.
- **Window height follows the rows.** `app/app-bar.js` measures the strip (`barStripHeight`, `pushBarHeight`, `watchBarHeight`) and sends the needed height to the desktop shell through the new `overlay:bar-height` IPC (`electron/preload.js`: `window.overlay.setBarHeight`). The height is the taller of the chip rows and the seal, plus the strip padding and the `.app` border (read from computed style). When every chip is hidden for idleness the seal alone is measured, so the window shrinks back to its one-row height. `electron/main.js` stores the value as `barChromeHeight`, uses it in `barGeometry` for `bar` (and as the lower bound for `bar-open`), clamps it to the work area, keeps the bar anchor inside the work area, and resizes the window when the bar is open. The default stays 74 px for one row. `bar-open` keeps its 480 px height; `bar-mini` stays 96×96. Sends are de-duplicated, and a `ResizeObserver` on `#barMods` plus a window `resize` hook covers width and text-size changes. The height message goes out before the mode message, so the first bar paint already has the right height.
- **No snap during the slide.** `applyBounds` now keeps the slide target (`boundsTarget`) and `retargetBounds` changes it while an animation runs. A height report that arrives during the card-to-bar slide changes where the window lands instead of cancelling the slide.
- **Drag reorder across rows.** `beginBarDrag` finds the nearest chip in two dimensions and drops before or after it by pointer position (below the chip counts as after), so reordering works with stacked rows. Once the dragged chip moves under the pointer, it waits until the pointer leaves the chip again; this stops the nearest chip in the next row from pulling the order further. The chip tooltip text now says "drag to reorder".
- **Help.** Help → Bar → **Bar buttons** now says buttons wrap onto more rows and that dragging a chip onto another reorders it.
- **Version and docs.** `package.json`, `package-lock.json` and the footer fallback in `app/overhaul-ui.js` are 2.21.1. The README release example now uses 2.21.2.
- **Tests.** `tests/main-stub-test.js` adds 13 checks: ten for `overlay:bar-height` (grow, floor 74, bad value ignored, anchor clamp, work-area cap, bar-open and bar-mini invariance, carry to the next monitor, return to 74) and three for a height report during an animated card-to-bar slide (no snap, lands on the retargeted bounds, card size returns). `tests/overlay-mock.js` records `setBarHeight`.

## Checks run

| Check | Result |
|---|---|
| `node --check` on edited app, electron and test files | pass |
| `node tests/overhaul-test.js` | 91/91 pass |
| `node tests/tools-test.js` | 92/92 pass |
| `node tests/notes-test.js` | 85/85 pass |
| `node tests/backups-test.js` | 20/20 pass |
| `node tests/main-stub-test.js` | 195/195 pass (13 new bar-height and slide checks) |
| Browser preview, bar view with all 7 chips (window sized to the height the shell would use) | 660 px: 1 row, strip 49 px, window 74 px (chips 22–53); 500 px: 6 + 1 rows, strip 84 px (chips 9–75); 400 px: 5 + 2 rows, 84 px; 340 px: 3 + 4 rows, 84 px; 320 px: 3 + 3 + 1 rows, 119 px (chips 9–110). No sideways scroll at any width (`scrollWidth` = `clientWidth`). |
| Browser preview, drag reorder across rows at 340×84 (mouse drags) | Alarm → right half of Watch gave `timer, stopwatch, alarm, …`; Timer → right half of Alarm gave `alarm, timer, stopwatch, …`; Remind → right half of Calc gave `…, calc, reminders, check, …`; Saved → right half of Remind gave `…, reminders, savedcheck, calc, check`; Saved → left half of Alarm gave `timer, savedcheck, alarm, …`; Timer → right half of Calc (row 1 to row 2) gave `alarm, stopwatch, reminders, calc, timer, check, savedcheck`; Calc → left half of Remind gave `timer, alarm, stopwatch, calc, reminders, check, savedcheck`. Hint "Bar order saved." |
| Browser preview, bar-open | 340 px: bar strip 83 px (2 rows + border), module panel starts at 84 px with 366 px left in the 480 px window, active chip shows the caret; 660 px: strip keeps its 58 px minimum |
| Browser preview with `tests/overlay-mock.js` preload bridge | load in saved bar mode sent `setBarHeight 49` then `setMode bar`; resizing 660 → 340 → 320 → 340 → 660 sent `setBarHeight` 84, 119, 84, 49 in order; a running timer label (`Timer · 25:00`) at 660 px sent nothing new; chip click opened Calc and a second click closed it. With "Hide idle modules" on at 340 px: all chips idle sent 56 (seal height, shell clamps to 74), one running timer sent 49, idle again sent 56. |

Not checked before the release: a real Electron window on Windows, Windows font widths, detached module windows and the installed build.

## Audit

One pre-release audit ran on the uncommitted work. Fixes applied and re-checked:

- Drag reorder overshoot on right-half drops across wrapped rows (the dragged chip moved under the pointer and the nearest chip in the row below pulled the order): fixed by skipping while the pointer is inside the dragged chip; all seven drag cases above pass.
- A bar-height report during the card-to-bar slide cancelled the animation and snapped the window: fixed with `retargetBounds`; covered by the three slide checks in `main-stub-test.js`.
- An idle seal bar kept its last wrapped height: `barStripHeight` no longer returns 0 for the seal-only view, it measures the seal and sends its height; the shell clamps it to 74 px.
- `barStripHeight` simplified: seal and chip rows only, plus padding and the `.app` border from computed style.

Left as is: the window `resize` listener stays alongside the `ResizeObserver` (de-duplicated, cheap), `app/app-bar.js` stays one file, and the renderer measurement and reorder logic are covered by browser checks rather than `npm test`.

## Release result

Shipped 2026-12-21. Tag `v2.21.1` points at `701904667b7892e5a4c6d72909a8fbfb5b56d116`; the release workflow run 50729473770 passed (tag/version check, `npm test`, Windows build and publish) and published https://github.com/naturefacts101-sys/SCP-Overlay/releases/tag/v2.21.1 at 04:39:17Z with four assets:

| Asset | Bytes | Check |
|---|---|---|
| `Overlay-Setup-2.21.1.exe` | 80,742,544 | SHA-256 `6f143141…10ae`; matches `latest.yml` sha512 (base64) and size; GitHub asset digest matches |
| `Overlay-Portable-2.21.1.exe` | 80,505,592 | SHA-256 `bfcc8466…4d9c`; GitHub asset digest matches |
| `Overlay-Setup-2.21.1.exe.blockmap` | 86,223 | SHA-256 `419fa102…b88b3`; GitHub asset digest matches |
| `latest.yml` | 345 | version 2.21.1, path `Overlay-Setup-2.21.1.exe`, releaseDate 2026-12-21T04:39:23.138Z |

Installer and feed checks:

- 7-Zip extraction of the installer: `resources/app-update.yml` (github, naturefacts101-sys/SCP-Overlay, releaseType release, cache dir overlay-study-tool-updater) and `resources/app.asar` whose package.json is 2.21.1 (name overlay-study-tool). The source files in the asar match this repo after stripping the CRLF line endings from the Windows checkout; the asar contains `overlay:bar-height`, `barStripHeight`, `pushBarHeight`, `retargetBounds`, `watchBarHeight` and `setBarHeight`, and no `2.21.0` version string.
- Updater harness (`electron-updater` NsisUpdater against the live release, Windows platform faked): running as 2.21.0 logs `checking, available:2.21.1` with `Overlay-Setup-2.21.1.exe` (80,742,544 bytes); running as 2.21.1 logs `not-available:2.21.1`.
- Not checked: running the installer on Windows, signing (unsigned unless the repository secrets are set), and installing the update in place.

## Daily-use report

See `REPORT-2.21.1.md` (likes, dislikes, one real bug: Calc → Build plan → "Send to a checklist" throws `checkAction is not defined`; the suggested fix and missing test are in the report). The report also lists what was and was not tested.
