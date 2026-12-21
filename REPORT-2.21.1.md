# Overlay 2.21.1 — daily-use report

Date: 2026-12-21. Tested on the 2.21.1 code (`main` at `7019046`, tag `v2.21.1`, release published 2026-12-21).

## How this was tested

Hands-on session in a desktop browser at 960×720 (renderer in card mode), 872×74 and 360×119 (bar mode at the size the desktop shell gives the bar window), plus the mock preload bridge in `tests/overlay-mock.js` for the new `overlay:bar-height` messages. I used the app the way a person would: clicked tabs, filled forms, let a timer ring, dragged chips, searched, edited notes, opened settings.

Not available in this environment: a real Electron window, Windows, the tray, global hotkeys, the installed build, and audio output. The "Not tested" section lists what that leaves out.

## What I like

- **The look holds together.** The hazard-stripe edge, the seal, the mono labels and the amber accent on Pause give the app a clear identity without getting in the way. Tabs wrap cleanly with their boxed outlines, and the bar wraps the same way.
- **Bar mode fits small windows.** With all 7 chips at 360 px the bar uses 3 neat rows (3 + 3 + 1) and grows from 49 px to 119 px. There is no sideways scroll, nothing is clipped, the seal stays left and the gear and exit stay right. With "Hide idle modules" on, the bar keeps only what is in use: Alarm and Remind · 1 stayed, Timer and Watch dropped off, while Calc, Lists and Saved stayed available. A chip click opens that module right under the bar with a caret on the active chip, and a second click closes it. Dragging chips across wrapped rows reorders them correctly, before or after the target.
- **Timers are rich but readable.** Per-timer note, urgency and sound, an ALERT tag, a progress bar, a live countdown in the footer (`Next: 0h 24m`), and row actions for pause/resume, +1, +5, duplicate, pin, reset and delete. The alert card is focused: title, your note ("Tea is ready"), Snooze 5m / 15m and Dismiss.
- **Alarms show the useful part first.** "7:30 AM · Mon Wed · Next: Mon 07:30 · in 7h 47m", a working on/off switch per alarm, and per-alarm urgency and sound.
- **Stopwatch laps.** Fastest, slowest and average appear as soon as there are two laps, and Reset saves the run to history with its lap count ("00:06.71 · 2 laps").
- **Reminders.** The "Tomorrow" pill and the repeat text ("Every Mon + Tue + Wed + Thu + Fri · next tomorrow 10:30 AM") read well. The custom weekday picker has handy presets (Every Fri, Wed + Thu, Mon–Fri, Weekend) and a day-of-month calendar. Repeating reminders without a start time get a clear error instead of being saved silently.
- **Calc is the surprise.** Plain-language sums work: `half of fifty` = 25, `fifteen percent of 200` = 30, `5 times 3 + 2` = 17. Variables, a sheet with totals grouped by note, a build plan (a = 12, b = 30, 3 buildings → a × 3 = 36, b × 3 = 90, total 126), stacks (140 → 2 stacks + 12), the enchant ladder, the base converter (255 → BIN 11111111 · OCT 377 · DEC 255 · HEX FF) and saved sheets all worked. The In depth sections stay folded until opened, so the page does not feel long.
- **Notes.** The block editor turns `# Heading` and `- item` into real headings and bullets as you type, autosaves, counts words, and has a proper toolbar, an Add block rail and folders. Search gives "1 / 1" and "No notes match "zzz" (0 of 1 shown)". Pin and folder assignment are one click.
- **Checklists and Saved lists.** Bulk paste, zones, tick progress ("1 of 5 done · 33%"), and a clean Saved lists view that keeps the header, notes and zones and lets you tick items there too.
- **Study tab.** 11 helpers behind one tab. Flashcards run the full show-answer → Again / Hard / Good / Easy loop and advance the card; the unit converter gave `5 KM = 3.106856 MI` with a copy button.
- **Stats** is a genuinely useful summary: focus time, next alarm, checklist progress, counters, stopwatch totals and library counts, all from the real data I had just entered.
- **Ctrl+K palette.** 28 go-to and action commands, and math in the box: typing `half of fifty` shows `half of fifty = 25` with Copy answer.
- **Help and settings.** The help card is per-tab, searchable and has a row count. The settings hub has a search box. Amber and Foundation themes switch fully (accent, background, text). Font scale (120% sets `--fs` to 1.2) and opacity update and reset cleanly. Focus settings are separate per mode, and desktop-only items say so ("This works in the desktop app only", "Backups work in the desktop app only") instead of failing.
- **Bar settings and presets.** Module chips with ‹ › ⤴ × controls, and saving a preset ("Daily", 7 modules, LOAD / ×) is quick.

## Bugs found

### 1. Calc → Build plan → "Send to a checklist" does nothing (real bug)

- **Steps:** Calc → In depth → make two variables (`a = 12`, `b = 30`) → pick both cost chips in Build plan → set buildings to 3 → click **Send to a checklist**.
- **What happens:** the button text does not change, no list is made, nothing is saved. No error is shown.
- **Cause:** `planToList` in `app/tools.js` (lines 930 and 935) calls `checkAction(...)`. `checkAction` is not defined in `tools.js`; it lives in `tools-check.js` and is exported as `Tools.checkAction`. The click handler throws `ReferenceError: checkAction is not defined`, which the browser only reports to the console. The `tools-test.js` API check only confirms `Tools.planToList` exists; no test calls it, so the suite stays green.
- **Fix:** call `window.Tools.checkAction(check, ...)` at both places in `planToList` (tools-check.js loads before any click can happen), or move `planToList` into `tools-check.js`. Add a test that calls `Tools.planToList(state.check, Tools.buildPlan(calc))` and checks the new list title (`Build × 3`) and its two items.

## What I don't like (and would change)

1. **Timer rows are heavy.** One timer row is about 190 px tall: the two inline selects (urgency, sound) take the full width and the seven action buttons (☆ ❚❚ +1 +5 ⧉ ↺ ×) are stacked in a narrow vertical column at the right edge, most of them blank space under the selects. Seven tiny glyphs with no visible labels are slow to learn. Suggest a slim row: time, state, note and progress on the left; one horizontal row of labelled actions (or a "…" menu) on the right; move urgency and sound behind a small options toggle. The same inline selects make alarm and reminder rows taller than they need to be.
2. **New note starts on a blank canvas.** With the title focused, the body is a large empty dark box with a 15 px invisible blank line. Nothing tells you to click it or what to type. A visible placeholder ("Start writing, or press Enter for a new line") or focusing the first line after Enter in the title would make the first minute much clearer. Also, the top-right counter said "24 WORDS" while the meta line said "23 words" for the same note; the two counters should agree.
3. **Saved copies can share a name.** "Save a copy" in Checklist twice produces two saved entries both named "Weekend errands" in Saved lists. "Duplicate" already names list copies "… copy"; saved copies should do the same or show a time.
4. **Weekday picker accessibility.** The custom-repeat weekday buttons in Reminders show selection with a CSS class only, while the alarm day chips use `aria-pressed`. Use `aria-pressed` in both.
5. **Focus for keyboard users after row actions.** Clicking pause, +1, pin and the like re-renders the list and focus drops to the page body. Restoring focus to the same control in the re-rendered row would help keyboard use.

## Ranked next steps

1. Fix **Send to a checklist** and add the missing test (above).
2. Slim the timer row and tuck urgency/sound behind an options toggle.
3. Add a placeholder or auto-focus for the first line of a new note; unify the word counters.
4. Name saved checklist copies "… copy".
5. Use `aria-pressed` on the reminder weekday picker, and keep focus after timer row actions.

## Not tested (and why)

- **Real Electron/Windows app:** no display server and no Electron binary here, so the window itself was not run. That covers the card-to-bar resize animation and retargeting in the real window, bar height growth when rows wrap (checked only through the renderer's measurements and the `overlay:bar-height` messages to the mock bridge), bar anchor and monitor moves, bar position fields, lock, dragging a module off the bar to detach it, detached windows, tray menu, Ctrl+Alt+M / Ctrl+Alt+T / Ctrl+Alt+S / Ctrl+Alt+O hotkeys, F11, "Run in background" / "Close completely", click-through, focus dim/hide actions, transparency in the real window, popup cards, fade-in before the end, the red screen and its repeat rings, audible alert sounds and tones playback, quick timer, stopwatch start behaviours (minimize, click-through), notifications, and Windows font rendering.
- **Installed build and self-update:** the 2.21.1 assets and feed were verified offline and with a local updater harness (see `OVERHAUL-2.21.1.md`), but the installer was not run on Windows and the app was not updated in place.
- **Not exercised in the browser session:** Tones builder (preview/save a custom tone), Notes Templates, Find & replace, Linked from, Trash, Health, Search all, Manual order, Insert @today, images, drawing and callouts, note export/copy Markdown, checklist crafting trees and zone colours, Study tools other than Flashcards and Unit converter, Export/Import/Merge backup, alarm and reminder firing at their due time, saved-list delete, and auto backups (desktop only).
- **Code signing:** the build is unsigned unless the repository secrets are set, so Windows SmartScreen will warn on first run.
