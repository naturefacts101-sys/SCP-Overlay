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
