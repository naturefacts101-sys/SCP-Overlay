# Overlay 2.23.0 — daily-use report

Date: 2026-12-22. Tested on the 2.23.0 code (`main` at `9ab458b`, tag `v2.23.0`), plus the fullscreen fix described below.

Status in 2.23.1: the fullscreen fix, the manual-hide fix and the note button label (it now says "Save & lock") ship in 2.23.1; see [OVERHAUL-2.23.1.md](OVERHAUL-2.23.1.md).

## How this was tested

Hands-on session in a desktop browser at 1000×771 on the 2.23.0 renderer (web mode, no Electron bridge), plus the Node test suites. I used the app the way a normal day goes: set a timer, let it ring, added an alarm, a reminder, a checklist item and notes, ran a stopwatch, tried the new Calc and Study tools, opened every settings panel, and reloaded the page.

Not available in this environment: a real Electron window, Windows, the tray, global hotkeys, the installed build, audio output, and the PowerShell fullscreen check. The "Not tested" section lists what that leaves out.

## What works well

- **Timers.** A 5-minute "Tea" timer, Pause all and Resume all, then a 1-second "Eggs" timer. The ring dialog showed "Timer finished · Eggs" with Snooze 5m / 15m / Dismiss. Finished timers show as `DONE → Notes` and stay in the list until cleared.
- **Alarm.** "Morning test 07:30 · every day · Next: Tue 07:30" was added from the form. "Once on a date" without a date is refused with "Pick the date for the one-time alarm."
- **Reminders.** "Call the dentist" with the "Tomorrow 9:00" chip saved as due 2026-12-23 09:00 and read "Due tomorrow 9:00 AM".
- **Stopwatch.** Start, two laps, pause, Reset: the run was saved to history as "Run 00:01.77 · 2 laps · avg 00:00.76".
- **Calc.** `pctchange(80, 100)` → +25%, `tip(20, 15)` → "tip 3.00 · total 23.00 · each 23.00", `daysbetween(2026-12-22, 2027-01-01)` → 10 days, `half of fifty` → 25, `unitprice(3, 500, 5, 750)` → "166.667 vs 150.000 · B cheaper by 10%". Enter saves each line to the tape.
- **Checklist and Saved lists.** A new simple checklist took items from the "+" button and from Enter in the add box (focus stays there). "Save to saved lists" made a clean copy ("1/4 done · Other items · Buy milk ✓ · Saved 2026-12-22 02:43 · from 'New checklist'") with the 2.23 controls: Pin to top, Next unchecked, Undo last tick, Hide ticked, Compare with open, Restock.
- **Notes.** "+ New note" opens the editor with the title focused. Typed "Groceries plan" and a text line; the meta line showed "9 words · 1 min read · Readability 100 · Very easy". "Daily note" made "Daily note 2026-12-22".
- **Study.** Quadratic solver on x² − 3x + 2 = 0: "Two real roots: x = 1 and x = 2" with the working steps. Date calculator 2026-12-22 → 2027-01-01: "10 days between · 8 weekdays · +30 days = 2027-01-21 (Thu)".
- **Settings and the rest.** Every panel opens with no page errors. A theme preset switched the accent to Violet (#b49bf7); the Sound master slider moves; the Focus extras, Update and Backups panels show the 2.23 content; Stats has the new cards.
- **Reload.** Timers, alarm, reminder, notes, checklist, stopwatch history and the `__ideas` pack (12 side tables inside `overlay-state-v3`) all came back after a reload.

## Bug: the Focus "Hide" overlay comes back (the reported pop-up)

### What the user sees

Focus is set to **Hide**. The overlay hides when the pointer leaves. After a while it appears again by itself, often while working in File Explorer or downloading something, and hides again later.

### Cause (most likely; this depends on your Windows setup)

This comes from the new 2.23 "Act at once in fullscreen apps" feature. In 2.23.0 a PowerShell loop inline in `electron/main.js` (the fix moves it to `electron/fullscreen.js`) printed 1 when the foreground window covers its monitor. `pollAuto()` then did two things with it:

- when another app counted as fullscreen, Focus ran its action at once and set `fullscreenAutoActive = true`;
- when the window stopped counting as fullscreen, `pollAuto()` called `restoreFull()` — "The fullscreen app ended: bring the overlay back as it was".

The check was **only** "does the foreground window rectangle cover the monitor rectangle". That is also true for a **maximized** window on a monitor without a taskbar (the default on secondary displays in many Windows setups) or with the taskbar set to hide itself: Windows maximized windows extend a few pixels past the screen edge, so File Explorer, a browser or any other maximized window counted as "fullscreen". Each short drop in that reading — a menu, a Save As / download dialog, the downloads bubble, switching windows, minimizing or closing the window — then made the check print `0`; `pollAuto()` read that as "the fullscreen app ended" and showed the hidden overlay. The next `1` hid it again 1.4 s later. This matches the odd pop-up while using File Explorer and downloading files **if** you have a secondary monitor without a taskbar, or the taskbar set to hide itself. I could not run the detector on your PC, so treat this as the likely cause, not a proven one. On a single monitor with a taskbar that is always visible, the "on purpose" returns listed below are the other things to look at first.

Two smaller holes in the same check:

- The overlay's own windows were counted. The monitor-sized RED alert window, or Overlay itself in fullscreen, could count as "another app in fullscreen".
- One `0` reading was enough to end the fullscreen state, so a single transient foreground change (for example a UAC secure-desktop prompt or a dialog over a real fullscreen app) also restored the overlay.

### What to do on the installed 2.23.0 build now

In Focus settings, turn **Act at once in fullscreen apps** off for the profile you use (the Main overlay profile, and the Bar mode profile if you use Bar mode). That stops the PowerShell check and removes this return path straight away, until a build with the fix is installed.

### Fix

- New `electron/fullscreen.js`: a small watcher with the PowerShell script. The script now returns 0 for:
  - windows of the Overlay process itself (`GetWindowThreadProcessId` against the app PID);
  - the shell classes (`Progman`, `WorkerW`, `Shell_TrayWnd`, `Shell_SecondaryTrayWnd`, the Start/search core window, task view);
  - maximized windows (`GetWindowLong(GWL_STYLE) & WS_MAXIMIZE`);
  and only then checks the monitor rectangle.
- The watcher needs **two `0` readings in a row** (about 1–2 s) before it reports that the fullscreen app ended, so a short menu or dialog over a real fullscreen app (video, game, F11 browser) does not bring the overlay back.
- Hiding the overlay by hand (× → Run in background, or the close path) now also clears the focus state and puts the opacity and clicks back, so a later fullscreen change cannot bring the hidden overlay back on its own.
- `electron/main.js` uses the watcher; hover/restore, suppression and the action itself stay as they were, and "Act at once in fullscreen apps" still turns it off.
- Test: `tests/round223-fullscreen-test.js`, 25 checks (script guards, PID, spawn arguments, on/off changes, the two-reading settle, CRLF and split lines, error/exit/stop/restart, a throwing spawn or callback). It is part of `npm test`. Two checks in `tests/main-stub-test.js` cover the manual-hide side fix (state idle, opacity and clicks back); the fullscreen on/off change itself is covered by the watcher test only, because the main-process poll loop is not driven with a fake fullscreen state.

Checked here: `npm test` passes, 2,458 checks (2,431 before this fix + 25 + 2); `node --check` on the changed files. **Not checked:** the PowerShell script and the fullscreen check on real Windows. This VM is Linux and cannot run PowerShell or a Windows desktop, so the new script text and the watcher logic were reviewed and tested with a fake process only. Two known limits: (1) if the script fails to compile on a PC, the feature turns itself off silently instead of crashing the app, so the first check on Windows should be a maximized File Explorer window on a taskbar-less display; (2) a few fullscreen apps keep `WS_MAXIMIZE` when they go fullscreen (some UWP video players and borderless games), so they are not detected and "Act at once" does not fire for them.

### Other 2.23 ways the overlay comes back on purpose

These are features, not bugs. Each can also explain a return:

- **Screen unlock:** `unlock-screen` calls `restoreFull()` (idea "Bring the overlay back after a screen unlock"), even when Focus hid the overlay. A manual Win+L lock, or a lock screen after idle, gives a return on unlock.
- **RED alert:** a red-screen alert brings the overlay back (idea "Bring the overlay back when a red alert fires").
- **Bar top-edge peek:** in Bar mode with "Peek at the top screen edge" on, touching the top edge of the screen shows the hidden bar.
- **Focus pause and restore:** `Ctrl+Alt+P`, Pause 15/30 min, tray "Pause focus for 30 minutes", the title-bar chip, `Ctrl+Alt+O`, and tray "Show overlay" / "Bring back to full".
- **End of a timed pause or time window:** when a pause or an "Only act inside a time window" hold ends, the overlay comes back.

## What I don't like (small)

1. **The "Save" button on an unlocked note locks it.** Its tooltip says "Save and lock: links open with one click and edits stop". The visible label only says "Save", so a user who clicks it to be safe can no longer type in that note until it is unlocked.
2. **The fullscreen option cannot be seen in a preview.** In a non-desktop window the Focus tab shows every control as active and only one status line says it works in the desktop app only. That is how the other desktop-only settings read too, but the new fullscreen switch gives no sign that it needs Windows.

## Ranked next steps

Steps 1 and 2 shipped in 2.23.1; step 3 stays open.

1. Ship the fullscreen fix in the next release (2.23.1) and check it on a real Windows PC with a maximized File Explorer window on a secondary screen or with the taskbar set to hide.
2. Rename the note button to "Lock" (or "Save & lock") so it says what it does.
3. Look at the `unlock-screen` return again: after an unlock the overlay always comes back, even when Focus had hidden it. That matches the idea, but some users may prefer "bring it back only if it was visible before the lock".

## Not tested (and why)

- **Real Electron/Windows app:** no display server and no Electron binary here, so the window itself was not run. That covers the tray menu, `Ctrl+Alt+M` / `Ctrl+Alt+T` / `Ctrl+Alt+S` / `Ctrl+Alt+O` / `Ctrl+Alt+P` hotkeys, focus dim / click-through / minimize / hide actions on the real window, the popup card and RED alert windows, the PowerShell fullscreen check, screen lock/unlock, notifications, audible sounds and tones, quick timer, stopwatch start behaviours, bar mode and detached module windows, window snap, bar peek, and Windows font rendering.
- **Installed build and self-update:** the 2.23.0 assets and feed were verified at release time (see `OVERHAUL-2.23.0.md`); the fix in this report is after that release and is not in the 2.23.0 build.
- **Not exercised in the browser session:** Tones builder, Alerts test button and alert history, Bar mode and bar presets, most Study tools (typing test, priority matrix, bionic reading, text diff, readability), Notes big view / folders / templates / images / merge and split, checklist tree lists, reminder repeat rules and `.ics` import/export, alarm batch add and JSON/CSV tools, sound pack export/import, update check (desktop only), and backups (desktop only).
- **Code signing:** the 2.23.0 build is unsigned, so Windows SmartScreen will warn on first run.
