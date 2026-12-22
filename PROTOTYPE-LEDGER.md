# Prototype ledger — round 2.23

This ledger tracks **every prototype** from the 2.23 prototyping round and shows which ones were added to the app.
It is built from the result files in `prototypes/round-2.23/` and the overlap checks in `triage/output-*.json`. Rebuild it with `node prototypes/build-ledger-2.23.js`.
The full test notes for each prototype are in [PROTOTYPES-2.23.md](PROTOTYPES-2.23.md). Release notes are in [OVERHAUL-2.23.0.md](OVERHAUL-2.23.0.md).

How the round ran:

1. **Brilliant prototypes (38).** All 37 Brilliant ideas were added. The 1 Brilliant lab module (Flashcards) overlaps the app by about 100%, so it is marked and listed, not added.
2. **Good and Great prototypes (755 = 736 ideas + 19 lab modules).** Each one was checked against the current app for overlap. Every idea and module with **under 25% overlap** was added (414 ideas + 7 lab modules). One under-25% idea was skipped after check (Deferred tab rendering).
3. **Overlap rule.** Under 25%: add. 25% to 49%: not added in this follow-up. 50% to 74%: double-checked, not added here unless it was a Brilliant (37 Brilliant rule). 75% or more: marked and listed, not added.

## Summary

| Item | Count |
|---|---|
| Idea prototypes in this round | 950 (19 areas × 50) |
| Lab module prototypes in this round | 26 (10 new + 16 old modules) |
| **All prototypes tracked in this ledger** | **976** |
| **Added to the app in round 2.23** | **458** (37 Brilliant + 421 Good/Great under 25% overlap) |
| Brilliant prototypes | 38 (37 ideas added; 1 module marked, not added: Flashcards) |
| Good/Great prototypes with under 25% overlap | 422 (414 ideas + 7 modules added; 1 idea skipped after check) |
| Good/Great prototypes at 25–49% overlap | 268 ideas + 1 module (not added) |
| Good/Great prototypes at 50–74% overlap | 37 ideas (double-checked, not added) |
| Good/Great prototypes at 75% or more overlap | 16 ideas + 11 modules (marked, not added) |
| Not selected (verdict below Good: Meh/Ok, Worse) | 183 |

Overlap bands for the 37 added Brilliant ideas: 25 under 25%, 10 at 25–49%, 2 at 50–74% (double-checked and added as extensions).

Overlap bands for all 736 Good/Great ideas: 415 under 25%, 268 at 25–49%, 37 at 50–74%, 16 at 75% or more. For the 19 Good/Great lab modules: 7 under 25%, 1 at 25–49%, 11 at 75% or more.

Verdict counts for all 976 prototypes:

| Verdict | Idea prototypes (950) | Lab modules (26) | Total (976) |
|---|---|---|---|
| Brilliant | 37 | 1 | 38 |
| Great | 161 | 11 | 172 |
| Good | 575 | 8 | 583 |
| Meh/Ok | 130 | 4 | 134 |
| Worse | 47 | 2 | 49 |

## 1. Brilliant prototypes added (37)

All 37 are tracked below. Tests live in the `tests/round223-*` files (see the count in the last column).

| # | Area | Prototype | Overlap | Decision / check | Where it lives | Tests |
|---|---|---|---|---|---|---|
| 1 | App-wide | **Corrupt state recovery keeps a copy and starts fresh** | 60% (50–74% (double-checked)) | Double-checked, added. Existing load already reset bad JSON to defaults (about 60%). Extended: keep a dated copy of the bad file and show a warning bar. | `app/overhaul-core.js` (recovery helpers), `app/app-core.js` (state load), `#ovStateWarning` | `tests/round223-time-test.js` (77) |
| 2 | App-wide | **First-run 3-step quick start card** | 0% (under 25% (ok)) | Added. | `app/overhaul-core.js`, `app/app-core.js`, `app/index.html` (`#quickStart`, `[data-qs]`; key `overlay_quickstart_v1`) | `tests/round223-time-test.js` (77) |
| 3 | Timer | **Chain a follow-up timer when one ends** | 0% (under 25% (ok)) | Added. | `app/shared.js` (`followUp`), `app/overhaul-core.js` (`followUpPlan`), timer row `select[data-field="followUp"]`, `finishTimer` | `tests/round223-time-test.js` (77) |
| 4 | Timer | **Repeat rounds with a break between them** | 35% (25–49% (ok)) | Added. | `app/shared.js` (`repeatBreak`, `phase`), `app/overhaul-core.js` (`timerFinishStep`), `#timerRepeat`, `#timerRepeatBreak` | `tests/round223-time-test.js` (77) |
| 5 | Timer | **Undo a deleted timer** | 10% (under 25% (ok)) | Added. | `app/app-core.js` (delete timer + undo entry), `.ov-tool-undo`, `showToolUndo` | `tests/round223-time-test.js` (77) |
| 6 | Timer | **Show finish clock time on running timers ("ends 14:35")** | 15% (under 25% (ok)) | Added. | `app/overhaul-core.js` (`timerEndsLabel`), `app/app-core.js`, `.timer-end` | `tests/round223-time-test.js` (77) |
| 7 | Timer | **Natural-language timer capture ("timer 10 min for tea")** | 25% (25–49% (ok)) | Added. | `app/overhaul-core.js` (`parseNaturalTimer`), `app/app-palette.js` | `tests/round223-time-test.js` (77) |
| 8 | Alarm | **Catch-up window: ring up to 3 minutes late** | 5% (under 25% (ok)) | Added. | `app/overhaul-core.js` (`alarmDueSlot`), `app/app.js` (alarm check loop) | `tests/round223-time-test.js` (77) |
| 9 | Alarm | **Edit an alarm time inline** | 0% (under 25% (ok)) | Added. | `app/overhaul-core.js` (`applyAlarmTime`), `app/app-core.js` alarm row `input[data-field="time"]` | `tests/round223-time-test.js` (77) |
| 10 | Stopwatch | **Undo a stopwatch reset** | 10% (under 25% (ok)) | Added. | `app/app-core.js` (reset undo entry), `.ov-tool-undo`, `showToolUndo` | `tests/round223-time-test.js` (77) |
| 11 | Stopwatch | **Target time with countdown ("2:15 left")** | 0% (under 25% (ok)) | Added. | `app/shared.js` (`target`), `app/overhaul-core.js` (`stopwatchTargetLabel`), `#swTarget`, `#swTargetLabel` | `tests/round223-time-test.js` (77) |
| 12 | Reminders | **Natural-language date input ("tomorrow 9am", "fri 18:00")** | 10% (under 25% (ok)) | Added. | `app/overhaul-core.js` (`parseNaturalDate`), `#reminderDueText`, `#reminderDueHint` | `tests/round223-time-test.js` (77) |
| 13 | Reminders | **Paste several reminders at once ("Pay rent \| 2026-12-31 09:00 \| monthly")** | 0% (under 25% (ok)) | Added. | `app/overhaul-core.js` (`parseReminderLines`), `#reminderPasteText`, `#reminderPasteAdd`, `#reminderPasteStatus` | `tests/round223-time-test.js` (77) |
| 14 | Calc | **Ans holds the last answer for chained sums** | 0% (under 25% (ok)) | Added. | `app/tools.js` (`lastAnswer` / `ans`), `app/tools-calc-ui.js` (`.calc-ans`) | `tests/round223-tools-test.js` (41) |
| 15 | Checklist | **"Roll over unfinished items" into a new list** | 5% (under 25% (ok)) | Added. | `app/tools-check.js` (`rollover`), `app/tools-check-ui.js` (`[data-act="rollover"]`) | `tests/round223-tools-test.js` (41) |
| 16 | Saved lists | **Tree saved lists: tick nodes and raw materials** | 50% (50–74% (double-checked)) | Double-checked, added. Clean copies already ticked plain checklist items only (about half). Double-checked and added only the missing half: node ticks and raw ticks (`raw:<name>` keys in `cleanDone`). | `app/tools-check.js` (`rawDoneOn` / `setRawDone`), `app/tools-check-ui.js` (`toggle-clean` on tree nodes and raw rows) | `tests/round223-tools-test.js` (41) |
| 17 | Saved lists | **Add unchecked saved items back to the checklist (restock)** | 10% (under 25% (ok)) | Added. | `app/tools-check.js` (`restock`), `app/tools-check-ui.js` (`[data-act="restock"]`) | `tests/round223-tools-test.js` (41) |
| 18 | Notes | **Search operator tag:boss** | 20% (under 25% (ok)) | Added. | `app/notes-md.js` (`noteSearchQuery`), `app/notes-core.js` (`matchesNoteQuery`), `#filterNotes` | `tests/round223-notes-test.js` (44) |
| 19 | Notes | **Heading outline panel in Big view** | 20% (under 25% (ok)) | Added. | `app/notes-md.js` (`outlineFromBlocks`), `app/notes-ui.js` (`.nt-outline`), `app/notes.css` | `tests/round223-notes-test.js` (44) |
| 20 | Notes | **Link checker lists broken wiki links** | 30% (25–49% (ok)) | Added. | `app/notes-md.js` (`brokenWikiLinks`), `app/notes-tools.js` (`openLinkCheckerModal`), `#notesBig [data-side="links"]` | `tests/round223-notes-test.js` (44) |
| 21 | Notes | **Create a reminder from the open note** | 15% (under 25% (ok)) | Added. | `app/notes-core.js` (`noteRemind`), `app/notes-md.js` (`reminderDefaultsFromNote`), editor `[data-ed="remind"]` | `tests/round223-notes-test.js` (44) |
| 22 | Notes | **Send note checklist lines to Checklist** | 15% (under 25% (ok)) | Added. | `app/notes-core.js` (`noteSendTasks`), `app/notes-md.js` (`checklistLinesFromText`), editor `[data-ed="sendTasks"]` | `tests/round223-notes-test.js` (44) |
| 23 | Notes | **Per-note version history (keep the last 5)** | 35% (25–49% (ok)) | Added. | `app/shared.js` (`history`), `app/notes-core.js` (`addNoteVersionToHistory`, `restoreNoteVersion`), `app/notes-md.js` (`pushNoteVersion`), `app/notes-tools.js` (`openNoteHistory`), `[data-ed="history"]` | `tests/round223-notes-test.js` (44) |
| 24 | Study | **Turn a Pomodoro plan into timers** | 40% (25–49% (ok)) | Added. | `app/overhaul-core.js` (`pomodoroTimerPlan`), `#ovPomodoroTimers` in the Study tab (`app/overhaul-ui.js`) | `tests/round223-shell-test.js` (53) |
| 25 | Study | **Weighted grade: "What do I need on the final?" calculator** | 35% (25–49% (ok)) | Added. | `app/overhaul-core.js` (`gradeTargetNeed`), `#ovGradeTarget`, `#ovGradeAnswer` in the Study tab (`app/overhaul-ui.js`) | `tests/round223-shell-test.js` (53) |
| 26 | Sound | **Timed Do Not Disturb (30 min or 1 hour) with auto-resume** | 25% (25–49% (ok)) | Added. | `app/overhaul-core.js` (`dndUntil` / `dndLeft` / `dndLabel`), `#dndGroup`, `#dnd30Btn`, `#dnd60Btn`, `#dndOffBtn`, `#dndStatus` (`app/index.html`, `app/app-settings.js`, `app/overhaul-ui.js`) | `tests/round223-shell-test.js` (53) |
| 27 | Tones | **Edit a saved tone back into the editor** | 30% (25–49% (ok)) | Added. | `app/app-tools.js` (tone edit state), `#toneEditHint`, `#toneEditCancel`, `#melodySave` (`app/app.js`) | `tests/round223-shell-test.js` (53) |
| 28 | UI | **Save custom themes (My themes)** | 30% (25–49% (ok)) | Added. | `app/overhaul-core.js` (my themes helpers), `settings.myThemes` (kept in state, so backups and restore include it), `#myThemeSave`, `#myThemeList` (`app/app-settings.js`); old key `overlay_my_themes_v1` moves over once | `tests/round223-shell-test.js` (53) |
| 29 | Update | **Skip this version button** | 20% (under 25% (ok)) | Added. | `app/overhaul-core.js` (`shouldSkipUpdate`), `#ovUpdateSkip`, `#ovUpdateUnskip` (`app/overhaul-ui.js`, `app/app-settings.js`) | `tests/round223-shell-test.js` (53) |
| 30 | Focus | **Act earlier when another app is fullscreen** | 10% (under 25% (ok)) | Added. | `app/shared.js` (`fullscreenAct`), `app/overhaul-core.js` (`focusAutoDecision`), `electron/main.js` (Windows PowerShell detector), `#fullscreenActToggle` | `tests/round223-shell-test.js` (53) |
| 31 | Bar | **Alt+B toggles bar mode** | 5% (under 25% (ok)) | Added. | `app/overhaul-ui.js` (hotkey), `app/app-bar.js` | `tests/round223-shell-test.js` (53) |
| 32 | Bar | **Bar presets also store detached windows** | 40% (25–49% (ok)) | Added. | `app/shared.js` (`detached` in bar presets), `app/overhaul-core.js` (`barPresetLayout`), `app/app-bar.js` (`#barPresetSave`, `#barPresetList`, `#barTabPresets`) | `tests/round223-shell-test.js` (53) |
| 33 | Backups | **Undo the last restore** | 15% (under 25% (ok)) | Added. | `app/app-backups.js` (`readRestoreUndo`, `writeRestoreUndo`, `undoLastRestore`, `#ovRestoreUndo`, `#ovRestoreUndoBtn`; key `overlay_restore_undo`) | `tests/round223-backups-stats-test.js` (64) |
| 34 | Backups | **Restore only chosen sections** | 10% (under 25% (ok)) | Added. | `app/app-backups.js` (`mergeRestoreSections`, `#ovRestoreDialog`, `#ovRestoreGo`, `#ovRestoreCancel`), `app/shared.js` | `tests/round223-backups-stats-test.js` (64) |
| 35 | Stats | **Weekly focus goal with a progress bar** | 20% (under 25% (ok)) | Added. | `app/shared.js` (`focusGoalWeekly`), `app/overhaul-core.js` (`goalProgress`), `#ovFocusGoals`, `.ov-goal-bar` (`app/app-stats.js`) | `tests/round223-backups-stats-test.js` (64) |
| 36 | Stats | **Daily focus goal ring** | 10% (under 25% (ok)) | Added. | `app/shared.js` (`focusGoalDaily`), `.ov-goal-ring` (`app/app-stats.js`), `app/styles.css` | `tests/round223-backups-stats-test.js` (64) |
| 37 | Stats | **Daily snapshot history with deltas** | 5% (under 25% (ok)) | Added. | `app/shared.js` (`snapshots`), `app/overhaul-core.js` / `app/app-stats.js` (`recordDailySnapshot`, `snapshotDeltas`, `#ovDailyChange`) | `tests/round223-backups-stats-test.js` (64) |

### Test files for the Brilliant additions

| Suite | File | Checks |
|---|---|---|
| time | `tests/round223-time-test.js` | 77 |
| tools | `tests/round223-tools-test.js` | 41 |
| notes | `tests/round223-notes-test.js` | 44 |
| shell | `tests/round223-shell-test.js` | 53 |
| backups-stats | `tests/round223-backups-stats-test.js` | 64 |

Existing tests also run unchanged (except `tests/tools-test.js`, which now expects the goal and snapshot fields on stats).

## 2. Good and Great ideas added with under 25% overlap (414)

Every row below is a Great or Good idea prototype whose overlap check came in under 25%. The overlap %, the reason, and the existing-code evidence are in `triage/output-*.json`. The "Where it lives" column names the files that hold the working code; each area also has its own add-on script loaded after `app.js` through `app/ideas-kit.js`.

Per-area rule: the new per-item and settings data is kept in `localStorage` side tables under `overlay_ideas_v1_*`, because the shared normalizers drop unknown fields from state items. New notes, lists, timers, alarms and reminders themselves still live in the main state and backups.

### Timer (20)

| # | Prototype | Verdict | Overlap | Why it is new | Where it lives | Tests |
|---|---|---|---|---|---|---|
| 1 | **Again button on a finished timer** | Great | 20% (under 25% (ok)) | DONE rows have Reset/Resume, but no one-tap Again that restarts with the same settings. | `app/ideas-timer.js`, `app/ideas-timer.css` | `tests/round223-ideas-timer-test.js` (101) |
| 2 | **Pause all / Resume all timers** | Great | 20% (under 25% (ok)) | Only per-timer pause/resume exists; no bulk buttons. | `app/ideas-timer.js`, `app/ideas-timer.css` | `tests/round223-ideas-timer-test.js` (101) |
| 3 | **Snooze 5 min from a finished timer row** | Great | 15% (under 25% (ok)) | Alert card snooze exists for alerts, but finished timers have no Snooze 5 button. | `app/ideas-timer.js`, `app/ideas-timer.css` | `tests/round223-ideas-timer-test.js` (101) |
| 4 | **Overrun time on a missed timer ("+2:15 late")** | Good | 5% (under 25% (ok)) | No finishedAt stamp or overrun label. | `app/ideas-timer.js`, `app/ideas-timer.css` | `tests/round223-ideas-timer-test.js` (101) |
| 5 | **Relative "ended 12 min ago" label on old finished timers** | Good | 5% (under 25% (ok)) | No finishedAt stamp or relative end label. | `app/ideas-timer.js`, `app/ideas-timer.css` | `tests/round223-ideas-timer-test.js` (101) |
| 6 | **Start a timer from a note line ("25m: revise chapter 3")** | Great | 10% (under 25% (ok)) | Notes have no start-timer action; parseNaturalTimer exists. | `app/ideas-timer.js`, `app/ideas-timer.css` | `tests/round223-ideas-timer-test.js` (101) |
| 7 | **Human duration preview under the H / M / S fields** | Good | 5% (under 25% (ok)) | No duration text preview under the H/M/S fields. | `app/ideas-timer.js`, `app/ideas-timer.css` | `tests/round223-ideas-timer-test.js` (101) |
| 8 | **Auto-remove finished timers after 30 minutes** | Good | 5% (under 25% (ok)) | Finished timers stay until cleared; no finishedAt or auto-remove. | `app/ideas-timer.js`, `app/ideas-timer.css` | `tests/round223-ideas-timer-test.js` (101) |
| 9 | **Timer history log (last 10 finished, "Start again")** | Good | 5% (under 25% (ok)) | No timer history log. | `app/ideas-timer.js`, `app/ideas-timer.css` | `tests/round223-ideas-timer-test.js` (101) |
| 10 | **"Copy summary" text for a timer** | Good | 15% (under 25% (ok)) | Copy button duplicates the timer; no summary text copy. | `app/ideas-timer.js`, `app/ideas-timer.css` | `tests/round223-ideas-timer-test.js` (101) |
| 11 | **Export / import timer presets as a share code** | Good | 15% (under 25% (ok)) | Editable presets exist; no share code export/import. | `app/ideas-timer.js`, `app/ideas-timer.css` | `tests/round223-ideas-timer-test.js` (101) |
| 12 | **Preset profiles (Study / Cooking / Work)** | Good | 10% (under 25% (ok)) | One preset list only; no named profiles. | `app/ideas-timer.js`, `app/ideas-timer.css` | `tests/round223-ideas-timer-test.js` (101) |
| 13 | **Keep ringing until dismissed (per timer)** | Good | 15% (under 25% (ok)) | One alert per finish; only RED ALERT repeats globally. | `app/ideas-timer.js`, `app/ideas-timer.css` | `tests/round223-ideas-timer-test.js` (101) |
| 14 | **Tray tooltip shows the next timer** | Good | 20% (under 25% (ok)) | Tray tooltip is static 'Overlay'; window title shows the timer count. | `app/ideas-timer.js`, `app/ideas-timer.css` | `tests/round223-ideas-timer-test.js` (101) |
| 15 | **Ending-soon highlight under one minute** | Good | 5% (under 25% (ok)) | No ending-soon class or pulse. | `app/ideas-timer.js`, `app/ideas-timer.css` | `tests/round223-ideas-timer-test.js` (101) |
| 16 | **Timer tab keyboard shortcuts (Enter starts, Esc clears)** | Good | 5% (under 25% (ok)) | No timer-tab keyboard shortcuts. | `app/ideas-timer.js`, `app/ideas-timer.css` | `tests/round223-ideas-timer-test.js` (101) |
| 17 | **Auto-pause running timers when you are away** | Good | 20% (under 25% (ok)) | Away/idle detection exists for 'on return' reminders; timers are not paused. | `app/ideas-timer.js`, `app/ideas-timer.css` | `tests/round223-ideas-timer-test.js` (101) |
| 18 | **Daily scheduled timer ("weekdays at 09:00 start 25 min")** | Good | 5% (under 25% (ok)) | No scheduled timers. | `app/ideas-timer.js`, `app/ideas-timer.css` | `tests/round223-ideas-timer-test.js` (101) |
| 19 | **Undo a timer reset** | Good | 15% (under 25% (ok)) | Delete undo exists; Reset has no undo. | `app/ideas-timer.js`, `app/ideas-timer.css` | `tests/round223-ideas-timer-test.js` (101) |
| 20 | **Hold-to-confirm delete on timer rows** | Good | 5% (under 25% (ok)) | Delete is a single click with an Undo bar after; no hold guard. | `app/ideas-timer.js`, `app/ideas-timer.css` | `tests/round223-ideas-timer-test.js` (101) |

### Alarm (26)

| # | Prototype | Verdict | Overlap | Why it is new | Where it lives | Tests |
|---|---|---|---|---|---|---|
| 21 | **One-time alarm ("Once")** | Great | 10% (under 25% (ok)) | Alarms repeat every day or on chosen weekdays; no one-time date. | `app/ideas-alarm.js`, `app/ideas-alarm.css` | `tests/round223-ideas-alarm-test.js` (51) |
| 22 | **Missed-alarm notice after sleep or shutdown** | Great | 20% (under 25% (ok)) | Catch-up rings only up to 3 minutes late; no missed-alarm notice. | `app/ideas-alarm.js`, `app/ideas-alarm.css` | `tests/round223-ideas-alarm-test.js` (51) |
| 23 | **Interval alarm ("every 2 h between 09:00 and 21:00")** | Great | 5% (under 25% (ok)) | No interval alarms or start/end/gap fields. | `app/ideas-alarm.js`, `app/ideas-alarm.css` | `tests/round223-ideas-alarm-test.js` (51) |
| 24 | **Skip next ring** | Great | 10% (under 25% (ok)) | No skip-next control. | `app/ideas-alarm.js`, `app/ideas-alarm.css` | `tests/round223-ideas-alarm-test.js` (51) |
| 25 | **Duplicate an alarm** | Great | 10% (under 25% (ok)) | No duplicate button. | `app/ideas-alarm.js`, `app/ideas-alarm.css` | `tests/round223-ideas-alarm-test.js` (51) |
| 26 | **Undo a deleted alarm** | Great | 15% (under 25% (ok)) | Alarm delete is immediate; undo exists only for timers and stopwatch reset. | `app/ideas-alarm.js`, `app/ideas-alarm.css` | `tests/round223-ideas-alarm-test.js` (51) |
| 27 | **Hold-to-confirm delete on alarm rows** | Good | 5% (under 25% (ok)) | Delete is a single click; no hold guard. | `app/ideas-alarm.js`, `app/ideas-alarm.css` | `tests/round223-ideas-alarm-test.js` (51) |
| 28 | **Pause all alarms until tomorrow** | Great | 15% (under 25% (ok)) | Only per-alarm on/off switches; no bulk pause. | `app/ideas-alarm.js`, `app/ideas-alarm.css` | `tests/round223-ideas-alarm-test.js` (51) |
| 29 | **Vacation pause: pause all alarms until a date** | Good | 10% (under 25% (ok)) | No date-based pause. | `app/ideas-alarm.js`, `app/ideas-alarm.css` | `tests/round223-ideas-alarm-test.js` (51) |
| 30 | **Day-off exceptions for an alarm** | Good | 5% (under 25% (ok)) | No date exceptions in alarm scheduling. | `app/ideas-alarm.js`, `app/ideas-alarm.css` | `tests/round223-ideas-alarm-test.js` (51) |
| 31 | **Fold paused alarms into a "Paused (3)" section** | Good | 20% (under 25% (ok)) | Paused alarms stay in the same time-sorted list with an off style. | `app/ideas-alarm.js`, `app/ideas-alarm.css` | `tests/round223-ideas-alarm-test.js` (51) |
| 32 | **Every-other-week alarm repeat** | Good | 5% (under 25% (ok)) | Alarm repeat supports only every day or selected weekdays. | `app/ideas-alarm.js`, `app/ideas-alarm.css` | `tests/round223-ideas-alarm-test.js` (51) |
| 33 | **End date: stop an alarm after a date** | Good | 5% (under 25% (ok)) | No end date on alarms. | `app/ideas-alarm.js`, `app/ideas-alarm.css` | `tests/round223-ideas-alarm-test.js` (51) |
| 34 | **Batch add several times at once** | Good | 5% (under 25% (ok)) | Alarm form takes one time only. | `app/ideas-alarm.js`, `app/ideas-alarm.css` | `tests/round223-ideas-alarm-test.js` (51) |
| 35 | **Alarm quick-start presets** | Good | 5% (under 25% (ok)) | No alarm presets. | `app/ideas-alarm.js`, `app/ideas-alarm.css` | `tests/round223-ideas-alarm-test.js` (51) |
| 36 | **Alarm count badge on the Alarm tab** | Good | 20% (under 25% (ok)) | Only the Timer tab has a count badge; no alarm badge. | `app/ideas-alarm.js`, `app/ideas-alarm.css` | `tests/round223-ideas-alarm-test.js` (51) |
| 37 | **Ring history log (last 10 rings)** | Good | 5% (under 25% (ok)) | No ring history. | `app/ideas-alarm.js`, `app/ideas-alarm.css` | `tests/round223-ideas-alarm-test.js` (51) |
| 38 | **Dismiss streak per alarm ("kept 5 days")** | Good | 5% (under 25% (ok)) | No per-alarm ring/keep dates. | `app/ideas-alarm.js`, `app/ideas-alarm.css` | `tests/round223-ideas-alarm-test.js` (51) |
| 39 | **Duplicate alarm warning with "Add anyway"** | Good | 5% (under 25% (ok)) | No duplicate detection when adding an alarm. | `app/ideas-alarm.js`, `app/ideas-alarm.css` | `tests/round223-ideas-alarm-test.js` (51) |
| 40 | **Export alarms as JSON** | Good | 5% (under 25% (ok)) | No alarm export/import; backups include alarms. | `app/ideas-alarm.js`, `app/ideas-alarm.css` | `tests/round223-ideas-alarm-test.js` (51) |
| 41 | **Import alarms from CSV lines** | Good | 5% (under 25% (ok)) | No CSV import for alarms. | `app/ideas-alarm.js`, `app/ideas-alarm.css` | `tests/round223-ideas-alarm-test.js` (51) |
| 42 | **Share alarm schedule as plain text** | Good | 5% (under 25% (ok)) | No share-as-text action for alarms. | `app/ideas-alarm.js`, `app/ideas-alarm.css` | `tests/round223-ideas-alarm-test.js` (51) |
| 43 | **Override quiet hours for this alarm** | Good | 15% (under 25% (ok)) | Quiet hours apply to every alert; no per-alarm override. | `app/ideas-alarm.js`, `app/ideas-alarm.css` | `tests/round223-ideas-alarm-test.js` (51) |
| 44 | **Volume ramp: start soft and get louder** | Good | 10% (under 25% (ok)) | Alert sound plays at constant gain; no ramp. | `app/ideas-alarm.js`, `app/ideas-alarm.css` | `tests/round223-ideas-alarm-test.js` (51) |
| 45 | **12 h / 24 h display toggle for alarm times** | Good | 10% (under 25% (ok)) | Times are always 24 h (HH:MM). | `app/ideas-alarm.js`, `app/ideas-alarm.css` | `tests/round223-ideas-alarm-test.js` (51) |
| 46 | **Convert an alarm into a reminder** | Good | 10% (under 25% (ok)) | Alarms and reminders exist separately; no convert action. | `app/ideas-alarm.js`, `app/ideas-alarm.css` | `tests/round223-ideas-alarm-test.js` (51) |

### Stopwatch (28)

| # | Prototype | Verdict | Overlap | Why it is new | Where it lives | Tests |
|---|---|---|---|---|---|---|
| 47 | **Auto-lap every N minutes or seconds** | Good | 15% (under 25% (ok)) | Manual Lap only; target exists. | `app/ideas-stopwatch.js`, `app/ideas-stopwatch.css` | `tests/round223-ideas-stopwatch-test.js` (54) |
| 48 | **Undo the last lap** | Good | 10% (under 25% (ok)) | Reset undo exists; no lap undo. | `app/ideas-stopwatch.js`, `app/ideas-stopwatch.css` | `tests/round223-ideas-stopwatch-test.js` (54) |
| 49 | **Name a history run with a subject** | Great | 10% (under 25% (ok)) | Sessions store only total/endedAt/laps count. | `app/ideas-stopwatch.js`, `app/ideas-stopwatch.css` | `tests/round223-ideas-stopwatch-test.js` (54) |
| 50 | **Delete one saved run without clearing all history** | Good | 15% (under 25% (ok)) | Only Clear all exists. | `app/ideas-stopwatch.js`, `app/ideas-stopwatch.css` | `tests/round223-ideas-stopwatch-test.js` (54) |
| 51 | **Expand a saved run to see its laps** | Good | 10% (under 25% (ok)) | Sessions store only lap count, not lap list. | `app/ideas-stopwatch.js`, `app/ideas-stopwatch.css` | `tests/round223-ideas-stopwatch-test.js` (54) |
| 52 | **Average lap per saved run in History** | Good | 20% (under 25% (ok)) | Only lap count is saved. | `app/ideas-stopwatch.js`, `app/ideas-stopwatch.css` | `tests/round223-ideas-stopwatch-test.js` (54) |
| 53 | **Copy a saved run summary as text** | Good | 15% (under 25% (ok)) | No per-run copy action. | `app/ideas-stopwatch.js`, `app/ideas-stopwatch.css` | `tests/round223-ideas-stopwatch-test.js` (54) |
| 54 | **Export stopwatch history as CSV** | Good | 15% (under 25% (ok)) | No stopwatch CSV export; Stats CSV lists counts only. | `app/ideas-stopwatch.js`, `app/ideas-stopwatch.css` | `tests/round223-ideas-stopwatch-test.js` (54) |
| 55 | **Show or hide centiseconds** | Good | 10% (under 25% (ok)) | Readout always shows centiseconds. | `app/ideas-stopwatch.js`, `app/ideas-stopwatch.css` | `tests/round223-ideas-stopwatch-test.js` (54) |
| 56 | **Alert when the target time is reached** | Good | 20% (under 25% (ok)) | Readout shows +over target; no alert. | `app/ideas-stopwatch.js`, `app/ideas-stopwatch.css` | `tests/round223-ideas-stopwatch-test.js` (54) |
| 57 | **Keyboard shortcuts on the Stopwatch tab** | Great | 5% (under 25% (ok)) | No stopwatch-tab keyboard shortcuts. | `app/ideas-stopwatch.js`, `app/ideas-stopwatch.css` | `tests/round223-ideas-stopwatch-test.js` (54) |
| 58 | **3-2-1 countdown before the stopwatch starts** | Good | 5% (under 25% (ok)) | Start begins timing immediately. | `app/ideas-stopwatch.js`, `app/ideas-stopwatch.css` | `tests/round223-ideas-stopwatch-test.js` (54) |
| 59 | **First-use hint before click-through** | Good | 15% (under 25% (ok)) | Click-through option exists without a first-use confirm/hint. | `app/ideas-stopwatch.js`, `app/ideas-stopwatch.css` | `tests/round223-ideas-stopwatch-test.js` (54) |
| 60 | **Auto-stop after a set time** | Good | 20% (under 25% (ok)) | Target exists as a label only; no stop limit. | `app/ideas-stopwatch.js`, `app/ideas-stopwatch.css` | `tests/round223-ideas-stopwatch-test.js` (54) |
| 61 | **Auto-pause the stopwatch when you are away** | Good | 15% (under 25% (ok)) | Away/idle detection exists; stopwatch does not use it. | `app/ideas-stopwatch.js`, `app/ideas-stopwatch.css` | `tests/round223-ideas-stopwatch-test.js` (54) |
| 62 | **Search saved runs** | Good | 10% (under 25% (ok)) | History has no search/filter. | `app/ideas-stopwatch.js`, `app/ideas-stopwatch.css` | `tests/round223-ideas-stopwatch-test.js` (54) |
| 63 | **Start a stopwatch from a note** | Great | 5% (under 25% (ok)) | No note to stopwatch link. | `app/ideas-stopwatch.js`, `app/ideas-stopwatch.css` | `tests/round223-ideas-stopwatch-test.js` (54) |
| 64 | **Log a run to a subject for the Study time log** | Great | 5% (under 25% (ok)) | No Study time log in the app; sessions have no subject. | `app/ideas-stopwatch.js`, `app/ideas-stopwatch.css` | `tests/round223-ideas-stopwatch-test.js` (54) |
| 65 | **Stopwatch chip in the title bar while running** | Good | 10% (under 25% (ok)) | Title bar has clock and quiet chip, no stopwatch chip. | `app/ideas-stopwatch.js`, `app/ideas-stopwatch.css` | `tests/round223-ideas-stopwatch-test.js` (54) |
| 66 | **Window title shows the stopwatch while running** | Good | 20% (under 25% (ok)) | Window title shows timer count only. | `app/ideas-stopwatch.js`, `app/ideas-stopwatch.css` | `tests/round223-ideas-stopwatch-test.js` (54) |
| 67 | **Lap table sorted fastest first** | Good | 20% (under 25% (ok)) | Laps list is newest first; stats show fastest/slowest. | `app/ideas-stopwatch.js`, `app/ideas-stopwatch.css` | `tests/round223-ideas-stopwatch-test.js` (54) |
| 68 | **Lap consistency score ("steady ±0.8 s")** | Good | 15% (under 25% (ok)) | Stats show fastest/slowest/average only. | `app/ideas-stopwatch.js`, `app/ideas-stopwatch.css` | `tests/round223-ideas-stopwatch-test.js` (54) |
| 69 | **Rolling average of the last 3 laps** | Good | 20% (under 25% (ok)) | All-lap average exists only. | `app/ideas-stopwatch.js`, `app/ideas-stopwatch.css` | `tests/round223-ideas-stopwatch-test.js` (54) |
| 70 | **Change vs previous lap ("−1.2 s")** | Good | 10% (under 25% (ok)) | Lap rows show totals; no per-lap delta. | `app/ideas-stopwatch.js`, `app/ideas-stopwatch.css` | `tests/round223-ideas-stopwatch-test.js` (54) |
| 71 | **Stopwatch presets ("5-min drill")** | Good | 10% (under 25% (ok)) | Only a target field; no presets. | `app/ideas-stopwatch.js`, `app/ideas-stopwatch.css` | `tests/round223-ideas-stopwatch-test.js` (54) |
| 72 | **Bigger distraction-free stopwatch view** | Good | 5% (under 25% (ok)) | No big/focus view for the stopwatch. | `app/ideas-stopwatch.js`, `app/ideas-stopwatch.css` | `tests/round223-ideas-stopwatch-test.js` (54) |
| 73 | **Beep at each whole minute** | Good | 5% (under 25% (ok)) | No minute beeps. | `app/ideas-stopwatch.js`, `app/ideas-stopwatch.css` | `tests/round223-ideas-stopwatch-test.js` (54) |
| 74 | **Send a run to Notes as a Markdown table** | Good | 5% (under 25% (ok)) | No stopwatch-to-Notes action. | `app/ideas-stopwatch.js`, `app/ideas-stopwatch.css` | `tests/round223-ideas-stopwatch-test.js` (54) |

### Reminders (30)

| # | Prototype | Verdict | Overlap | Why it is new | Where it lives | Tests |
|---|---|---|---|---|---|---|
| 75 | **"Tomorrow 9:00" snooze chip for overdue reminders** | Great | 10% (under 25% (ok)) | No overdue-row snooze chip. | `app/ideas-reminders.js`, `app/ideas-reminders.css` | `tests/round223-ideas-reminders-test.js` (79) |
| 76 | **Skip one occurrence of a repeating reminder** | Great | 10% (under 25% (ok)) | No skip-next action. | `app/ideas-reminders.js`, `app/ideas-reminders.css` | `tests/round223-ideas-reminders-test.js` (79) |
| 77 | **Undo a deleted reminder for 10 seconds** | Good | 15% (under 25% (ok)) | Delete is immediate; showToolUndo exists for timer/stopwatch. | `app/ideas-reminders.js`, `app/ideas-reminders.css` | `tests/round223-ideas-reminders-test.js` (79) |
| 78 | **Repeat every N days (every 3 days)** | Great | 20% (under 25% (ok)) | Repeat types are fixed: daily, weekly, biweekly, monthly, custom. | `app/ideas-reminders.js`, `app/ideas-reminders.css` | `tests/round223-ideas-reminders-test.js` (79) |
| 79 | **Yearly repeat for birthdays** | Great | 10% (under 25% (ok)) | No yearly repeat type. | `app/ideas-reminders.js`, `app/ideas-reminders.css` | `tests/round223-ideas-reminders-test.js` (79) |
| 80 | **Repeat until an end date** | Good | 5% (under 25% (ok)) | No end date on repeats. | `app/ideas-reminders.js`, `app/ideas-reminders.css` | `tests/round223-ideas-reminders-test.js` (79) |
| 81 | **Several times per day in one reminder (09:00, 21:00)** | Good | 5% (under 25% (ok)) | One due time per reminder. | `app/ideas-reminders.js`, `app/ideas-reminders.css` | `tests/round223-ideas-reminders-test.js` (79) |
| 82 | **First Monday of each month repeat** | Good | 15% (under 25% (ok)) | Custom repeat matches weekdays or month days, not nth weekday. | `app/ideas-reminders.js`, `app/ideas-reminders.css` | `tests/round223-ideas-reminders-test.js` (79) |
| 83 | **Pause all repeats for 7 days** | Good | 5% (under 25% (ok)) | No global repeat pause. | `app/ideas-reminders.js`, `app/ideas-reminders.css` | `tests/round223-ideas-reminders-test.js` (79) |
| 84 | **Quick due chips: Later today, Tonight, Tomorrow 9:00, Mon 9:00** | Great | 20% (under 25% (ok)) | Natural-language due text and date picker exist; no quick chips. | `app/ideas-reminders.js`, `app/ideas-reminders.css` | `tests/round223-ideas-reminders-test.js` (79) |
| 85 | **Inline edit reminder text with the 120-character cap** | Good | 15% (under 25% (ok)) | Text can only be edited by deleting/re-adding; 120 cap exists in normalizer. | `app/ideas-reminders.js`, `app/ideas-reminders.css` | `tests/round223-ideas-reminders-test.js` (79) |
| 86 | **Edit due or repeat and recompute the next due** | Good | 20% (under 25% (ok)) | Rows only edit urgency/sound; computeNext exists. | `app/ideas-reminders.js`, `app/ideas-reminders.css` | `tests/round223-ideas-reminders-test.js` (79) |
| 87 | **Duplicate reminder ("Copy")** | Good | 10% (under 25% (ok)) | No copy action for reminders. | `app/ideas-reminders.js`, `app/ideas-reminders.css` | `tests/round223-ideas-reminders-test.js` (79) |
| 88 | **Warn when the same reminder is already added** | Good | 5% (under 25% (ok)) | No duplicate warning. | `app/ideas-reminders.js`, `app/ideas-reminders.css` | `tests/round223-ideas-reminders-test.js` (79) |
| 89 | **Hashtags in reminder text become tags (#study #money)** | Good | 10% (under 25% (ok)) | Reminders have no tags; notes have hashtag auto-tags. | `app/ideas-reminders.js`, `app/ideas-reminders.css` | `tests/round223-ideas-reminders-test.js` (79) |
| 90 | **Reminder templates ("Pay rent on the 1st", "Water plants every 3 days")** | Good | 5% (under 25% (ok)) | No reminder templates. | `app/ideas-reminders.js`, `app/ideas-reminders.css` | `tests/round223-ideas-reminders-test.js` (79) |
| 91 | **"remind: pay rent tomorrow 9am" from the command palette** | Good | 20% (under 25% (ok)) | Palette captures note: and natural timers; no remind: capture. | `app/ideas-reminders.js`, `app/ideas-reminders.css` | `tests/round223-ideas-reminders-test.js` (79) |
| 92 | **Pin reminders to the top** | Good | 10% (under 25% (ok)) | No pin on reminders (timers have one). | `app/ideas-reminders.js`, `app/ideas-reminders.css` | `tests/round223-ideas-reminders-test.js` (79) |
| 93 | **Weekday mini-map (S M T W T F S) on custom repeat rows** | Good | 20% (under 25% (ok)) | repeatDescription writes the custom days as text. | `app/ideas-reminders.js`, `app/ideas-reminders.css` | `tests/round223-ideas-reminders-test.js` (79) |
| 94 | **Heads-up alert 10 minutes before a reminder** | Good | 10% (under 25% (ok)) | Fade leads exist for timers/alarms only. | `app/ideas-reminders.js`, `app/ideas-reminders.css` | `tests/round223-ideas-reminders-test.js` (79) |
| 95 | **Red urgent reminders break through quiet hours** | Good | 10% (under 25% (ok)) | Quiet hours silence all alerts, including RED. | `app/ideas-reminders.js`, `app/ideas-reminders.css` | `tests/round223-ideas-reminders-test.js` (79) |
| 96 | **Daily digest reminder ("Today: 3 reminders") at a chosen hour** | Good | 5% (under 25% (ok)) | No digest reminder. | `app/ideas-reminders.js`, `app/ideas-reminders.css` | `tests/round223-ideas-reminders-test.js` (79) |
| 97 | **One missed-reminders summary after sleep or launch** | Good | 20% (under 25% (ok)) | 'On return' reminders wait for first input, but each fires its own alert. | `app/ideas-reminders.js`, `app/ideas-reminders.css` | `tests/round223-ideas-reminders-test.js` (79) |
| 98 | **Quiet reminder flag (badge only, no sound)** | Good | 15% (under 25% (ok)) | Delivery choices are time/return; no silent/badge-only option. | `app/ideas-reminders.js`, `app/ideas-reminders.css` | `tests/round223-ideas-reminders-test.js` (79) |
| 99 | **Custom snooze length per reminder in Options** | Good | 20% (under 25% (ok)) | Snooze lengths are fixed presets on the alert card; no per-reminder setting. | `app/ideas-reminders.js`, `app/ideas-reminders.css` | `tests/round223-ideas-reminders-test.js` (79) |
| 100 | **Per-reminder "show even while away" override** | Good | 10% (under 25% (ok)) | Return delivery waits when away; no per-reminder override. | `app/ideas-reminders.js`, `app/ideas-reminders.css` | `tests/round223-ideas-reminders-test.js` (79) |
| 101 | **Export reminders as an .ics calendar file** | Great | 5% (under 25% (ok)) | No .ics export. | `app/ideas-reminders.js`, `app/ideas-reminders.css` | `tests/round223-ideas-reminders-test.js` (79) |
| 102 | **Import reminders from an .ics file** | Good | 5% (under 25% (ok)) | No .ics import. | `app/ideas-reminders.js`, `app/ideas-reminders.css` | `tests/round223-ideas-reminders-test.js` (79) |
| 103 | **Convert a reminder into a note** | Good | 10% (under 25% (ok)) | No reminder-to-note action. | `app/ideas-reminders.js`, `app/ideas-reminders.css` | `tests/round223-ideas-reminders-test.js` (79) |
| 104 | **Palette search finds reminders and opens the filtered list** | Good | 15% (under 25% (ok)) | Palette lists commands, notes, folders and checklists; not reminders. | `app/ideas-reminders.js`, `app/ideas-reminders.css` | `tests/round223-ideas-reminders-test.js` (79) |

### Calc (30)

| # | Prototype | Verdict | Overlap | Why it is new | Where it lives | Tests |
|---|---|---|---|---|---|---|
| 105 | **Search lines on the current sheet** | Good | 5% (under 25% (ok)) | No line search exists; only saved sheets have a name filter. | `app/tools.js`, `app/tools-calc-ui.js`, `app/ideas-calc.js` | `tests/round223-ideas-calc-test.js` (142) |
| 106 | **Copy the sheet as CSV (expr,value,note)** | Good | 20% (under 25% (ok)) | Copy exists as plain text and a CSV helper exists for variables, but the sheet cannot be copied as CSV. | `app/tools.js`, `app/tools-calc-ui.js`, `app/ideas-calc.js` | `tests/round223-ideas-calc-test.js` (142) |
| 107 | **Send the sheet to Notes as a Markdown table** | Good | 10% (under 25% (ok)) | No Calc-to-Notes action exists; Notes can make notes and blocks. | `app/tools.js`, `app/tools-calc-ui.js`, `app/ideas-calc.js` | `tests/round223-ideas-calc-test.js` (142) |
| 108 | **Percent change: pctchange(80, 100) -> +25%** | Great | 5% (under 25% (ok)) | No pctchange function exists in the calculator. | `app/tools.js`, `app/tools-calc-ui.js`, `app/ideas-calc.js` | `tests/round223-ideas-calc-test.js` (142) |
| 109 | **Tip split: tip(42.50, 15, 3) -> tip, total, each** | Great | 0% (under 25% (ok)) | No tip function or tip calculator exists. | `app/tools.js`, `app/tools-calc-ui.js`, `app/ideas-calc.js` | `tests/round223-ideas-calc-test.js` (142) |
| 110 | **Unit price compare: 3 for 5 vs 5 for 8** | Good | 5% (under 25% (ok)) | No unit-price comparison function exists. | `app/tools.js`, `app/tools-calc-ui.js`, `app/ideas-calc.js` | `tests/round223-ideas-calc-test.js` (142) |
| 111 | **Days between two dates: daysbetween(2026-12-21, 2027-01-01)** | Good | 5% (under 25% (ok)) | No daysbetween function exists; the calculator has no date inputs. | `app/tools.js`, `app/tools-calc-ui.js`, `app/ideas-calc.js` | `tests/round223-ideas-calc-test.js` (142) |
| 112 | **Time sum: 2h 30m + 45m -> 3h 15m** | Good | 0% (under 25% (ok)) | No time-sum parsing exists in the calculator. | `app/tools.js`, `app/tools-calc-ui.js`, `app/ideas-calc.js` | `tests/round223-ideas-calc-test.js` (142) |
| 113 | **Fraction display toggle: 0.75 shows 3/4** | Good | 5% (under 25% (ok)) | No fraction display mode exists. | `app/tools.js`, `app/tools-calc-ui.js`, `app/ideas-calc.js` | `tests/round223-ideas-calc-test.js` (142) |
| 114 | **Rounding selector for the shown answer (2 / 4 / 6 dp)** | Good | 5% (under 25% (ok)) | No rounding selector exists; answers always use fmtNum with 6 digits. | `app/tools.js`, `app/tools-calc-ui.js`, `app/ideas-calc.js` | `tests/round223-ideas-calc-test.js` (142) |
| 115 | **Simplify a fraction: simplify(12/18) -> 2/3** | Good | 5% (under 25% (ok)) | No simplify function exists in the calculator. | `app/tools.js`, `app/tools-calc-ui.js`, `app/ideas-calc.js` | `tests/round223-ideas-calc-test.js` (142) |
| 116 | **Ratio simplifier: ratio(10, 15) -> 2:3** | Good | 5% (under 25% (ok)) | No ratio function exists in the calculator. | `app/tools.js`, `app/tools-calc-ui.js`, `app/ideas-calc.js` | `tests/round223-ideas-calc-test.js` (142) |
| 117 | **Prime factorization: factor(360) -> 2^3 × 3^2 × 5** | Good | 10% (under 25% (ok)) | isprime exists, but there is no prime factorisation function. | `app/tools.js`, `app/tools-calc-ui.js`, `app/ideas-calc.js` | `tests/round223-ideas-calc-test.js` (142) |
| 118 | **Round to a step: nearest(25, 47) -> 50** | Good | 20% (under 25% (ok)) | round, roundup and rounddown exist for decimal places, but there is no step rounding. | `app/tools.js`, `app/tools-calc-ui.js`, `app/ideas-calc.js` | `tests/round223-ideas-calc-test.js` (142) |
| 119 | **Copy one note total from the Totals list** | Good | 10% (under 25% (ok)) | Totals are shown, but there is no copy button on a total row. | `app/tools.js`, `app/tools-calc-ui.js`, `app/ideas-calc.js` | `tests/round223-ideas-calc-test.js` (142) |
| 120 | **Variable cycle detection: a = b+1, b = a+1** | Good | 20% (under 25% (ok)) | varScope resolves cyclic variables to nothing without a message; no cycle reporting exists. | `app/tools.js`, `app/tools-calc-ui.js`, `app/ideas-calc.js` | `tests/round223-ideas-calc-test.js` (142) |
| 121 | **Save named build plans (cost picks + count)** | Good | 20% (under 25% (ok)) | Sheets can be saved and loaded, but build-plan picks and count cannot be saved as named plans. | `app/tools.js`, `app/tools-calc-ui.js`, `app/ideas-calc.js` | `tests/round223-ideas-calc-test.js` (142) |
| 122 | **Build plan CSV export (cost, unit, total)** | Good | 20% (under 25% (ok)) | The build plan exists and a variable CSV helper exists, but the plan has no CSV export. | `app/tools.js`, `app/tools-calc-ui.js`, `app/ideas-calc.js` | `tests/round223-ideas-calc-test.js` (142) |
| 123 | **Copy the build plan as plain text** | Good | 20% (under 25% (ok)) | Plan rows are visible and Copy copies the sheet, but the plan cannot be copied as text. | `app/tools.js`, `app/tools-calc-ui.js`, `app/ideas-calc.js` | `tests/round223-ideas-calc-test.js` (142) |
| 124 | **Base converter: bit count and nibble grouping** | Good | 15% (under 25% (ok)) | The base converter shows BIN/OCT/DEC/HEX only; no bit count or nibble grouping. | `app/tools.js`, `app/tools-calc-ui.js`, `app/ideas-calc.js` | `tests/round223-ideas-calc-test.js` (142) |
| 125 | **Accept the π symbol typed or pasted** | Good | 10% (under 25% (ok)) | The pi key inserts pi, but a typed or pasted pi symbol is not accepted. | `app/tools.js`, `app/tools-calc-ui.js`, `app/ideas-calc.js` | `tests/round223-ideas-calc-test.js` (142) |
| 126 | **Auto-close brackets when typing "("** | Great | 5% (under 25% (ok)) | No auto-close bracket behaviour exists. | `app/tools.js`, `app/tools-calc-ui.js`, `app/ideas-calc.js` | `tests/round223-ideas-calc-test.js` (142) |
| 127 | **Error hint points at the problem ("Unexpected ) at position 4")** | Good | 15% (under 25% (ok)) | Invalid input gets a generic 'not valid' message; errors carry no position or missing-bracket hint. | `app/tools.js`, `app/tools-calc-ui.js`, `app/ideas-calc.js` | `tests/round223-ideas-calc-test.js` (142) |
| 128 | **Excel-style leading or trailing "=" accepted** | Good | 10% (under 25% (ok)) | A single '=' starts the linear solver (x equations), so a leading or trailing bare '=' is not accepted. | `app/tools.js`, `app/tools-calc-ui.js`, `app/ideas-calc.js` | `tests/round223-ideas-calc-test.js` (142) |
| 129 | **Mixed fraction answer ("1 1/4") in fraction mode** | Good | 5% (under 25% (ok)) | No fraction display mode exists, so mixed fractions cannot be shown. | `app/tools.js`, `app/tools-calc-ui.js`, `app/ideas-calc.js` | `tests/round223-ideas-calc-test.js` (142) |
| 130 | **Note autocomplete from existing note labels** | Good | 10% (under 25% (ok)) | The note input is plain text; entry labels exist but are never suggested. | `app/tools.js`, `app/tools-calc-ui.js`, `app/ideas-calc.js` | `tests/round223-ideas-calc-test.js` (142) |
| 131 | **Live note total preview while typing the note** | Good | 15% (under 25% (ok)) | Totals are calculated only from lines already added, not previewed while typing. | `app/tools.js`, `app/tools-calc-ui.js`, `app/ideas-calc.js` | `tests/round223-ideas-calc-test.js` (142) |
| 132 | **Confirm before deleting a saved sheet with 5+ lines** | Good | 10% (under 25% (ok)) | Saved sheets delete at once; a confirm exists only for deleting an open checklist. | `app/tools.js`, `app/tools-calc-ui.js`, `app/ideas-calc.js` | `tests/round223-ideas-calc-test.js` (142) |
| 133 | **Copy answer with its expression ("25*4 = 100")** | Good | 20% (under 25% (ok)) | Copy copies only the answer; Copy on Simple copies all lines as 'expr = value'. | `app/tools.js`, `app/tools-calc-ui.js`, `app/ideas-calc.js` | `tests/round223-ideas-calc-test.js` (142) |
| 134 | **Saved-sheet search includes line text, not only names** | Good | 15% (under 25% (ok)) | Saved-sheet search checks the sheet name only, not its lines. | `app/tools.js`, `app/tools-calc-ui.js`, `app/ideas-calc.js` | `tests/round223-ideas-calc-test.js` (142) |

### Checklist (30)

| # | Prototype | Verdict | Overlap | Why it is new | Where it lives | Tests |
|---|---|---|---|---|---|---|
| 135 | **High-priority flag on items, sorted High first** | Good | 5% (under 25% (ok)) | Checklist items have no priority field or priority sorting. | `app/tools-check.js`, `app/tools-check-ui.js`, `app/ideas-checklist.js` | `tests/round223-ideas-checklist-test.js` (187) |
| 136 | **Per-item note under an item (200 chars)** | Good | 5% (under 25% (ok)) | Simple items have no note field; only tree nodes and zones have notes, and nodes cannot edit theirs. | `app/tools-check.js`, `app/tools-check-ui.js`, `app/ideas-checklist.js` | `tests/round223-ideas-checklist-test.js` (187) |
| 137 | **Quantity on simple items ("2x Milk")** | Good | 10% (under 25% (ok)) | Simple items are free text with no quantity field or 'x2' display. | `app/tools-check.js`, `app/tools-check-ui.js`, `app/ideas-checklist.js` | `tests/round223-ideas-checklist-test.js` (187) |
| 138 | **Quick due chips: Today, Tomorrow, +1 week, Clear** | Good | 15% (under 25% (ok)) | Items have a native date picker only; no quick Today/Tomorrow/+1 week chips. | `app/tools-check.js`, `app/tools-check-ui.js`, `app/ideas-checklist.js` | `tests/round223-ideas-checklist-test.js` (187) |
| 139 | **Fold done items to the bottom ("Completed · 3")** | Good | 10% (under 25% (ok)) | Done items stay in place and are only styled; there is no folded Completed group. | `app/tools-check.js`, `app/tools-check-ui.js`, `app/ideas-checklist.js` | `tests/round223-ideas-checklist-test.js` (187) |
| 140 | **Sort items by due date (undated last)** | Good | 10% (under 25% (ok)) | There is no due-date sort; only manual up/down and drag reorder exist. | `app/tools-check.js`, `app/tools-check-ui.js`, `app/ideas-checklist.js` | `tests/round223-ideas-checklist-test.js` (187) |
| 141 | **Move overdue items to the top** | Good | 10% (under 25% (ok)) | Overdue items are not moved to the top automatically. | `app/tools-check.js`, `app/tools-check-ui.js`, `app/ideas-checklist.js` | `tests/round223-ideas-checklist-test.js` (187) |
| 142 | **Search inside the open list (item filter)** | Good | 20% (under 25% (ok)) | The list filter at the top searches list titles only; items inside the open list cannot be filtered. | `app/tools-check.js`, `app/tools-check-ui.js`, `app/ideas-checklist.js` | `tests/round223-ideas-checklist-test.js` (187) |
| 143 | **"Hide done" toggle in the open list** | Good | 5% (under 25% (ok)) | No hide-done toggle exists in the open list. | `app/tools-check.js`, `app/tools-check-ui.js`, `app/ideas-checklist.js` | `tests/round223-ideas-checklist-test.js` (187) |
| 144 | **One-level sub-items under a checklist item** | Good | 5% (under 25% (ok)) | Simple checklists are one level; the separate tree list type has branches but is not sub-items on a checklist. | `app/tools-check.js`, `app/tools-check-ui.js`, `app/ideas-checklist.js` | `tests/round223-ideas-checklist-test.js` (187) |
| 145 | **Due date with a time ("Today 18:00")** | Good | 20% (under 25% (ok)) | Due is a date-only field (YYYY-MM-DD); there is no time component. | `app/tools-check.js`, `app/tools-check-ui.js`, `app/ideas-checklist.js` | `tests/round223-ideas-checklist-test.js` (187) |
| 146 | **Link a checklist item to a note** | Good | 5% (under 25% (ok)) | Items cannot link to notes; notes exist separately. | `app/tools-check.js`, `app/tools-check-ui.js`, `app/ideas-checklist.js` | `tests/round223-ideas-checklist-test.js` (187) |
| 147 | **Bulk select items (tick or delete several)** | Good | 10% (under 25% (ok)) | There is no multi-select for items; only per-item tick/delete and zone folds exist. | `app/tools-check.js`, `app/tools-check-ui.js`, `app/ideas-checklist.js` | `tests/round223-ideas-checklist-test.js` (187) |
| 148 | **"Remind me at due" turns a due item into a reminder** | Great | 20% (under 25% (ok)) | Due dates and reminders both exist, but there is no action that turns due items into reminders. | `app/tools-check.js`, `app/tools-check-ui.js`, `app/ideas-checklist.js` | `tests/round223-ideas-checklist-test.js` (187) |
| 149 | **Export the list as CSV (text, zone, done, due)** | Good | 10% (under 25% (ok)) | Only Copy Markdown exists; there is no CSV export for a checklist. | `app/tools-check.js`, `app/tools-check-ui.js`, `app/ideas-checklist.js` | `tests/round223-ideas-checklist-test.js` (187) |
| 150 | **Archive a list instead of deleting it** | Good | 10% (under 25% (ok)) | Lists are deleted for good; there is no archive state. | `app/tools-check.js`, `app/tools-check-ui.js`, `app/ideas-checklist.js` | `tests/round223-ideas-checklist-test.js` (187) |
| 151 | **Trash and restore for a deleted list** | Good | 20% (under 25% (ok)) | Delete asks for confirm when non-empty but has no undo; an undo bar pattern exists for timers and stopwatch. | `app/tools-check.js`, `app/tools-check-ui.js`, `app/ideas-checklist.js` | `tests/round223-ideas-checklist-test.js` (187) |
| 152 | **Hide ticked items in the Saved lists clean view** | Good | 5% (under 25% (ok)) | Ticked items always stay visible in the clean view. | `app/tools-check.js`, `app/tools-check-ui.js`, `app/ideas-checklist.js` | `tests/round223-ideas-checklist-test.js` (187) |
| 153 | **Rename a saved list** | Good | 10% (under 25% (ok)) | A saved list name cannot be renamed directly; the open list title can be edited and a copy saved. | `app/tools-check.js`, `app/tools-check-ui.js`, `app/ideas-checklist.js` | `tests/round223-ideas-checklist-test.js` (187) |
| 154 | **Compare a saved list with the open list** | Good | 10% (under 25% (ok)) | There is no compare view between a saved list and the open list. | `app/tools-check.js`, `app/tools-check-ui.js`, `app/ideas-checklist.js` | `tests/round223-ideas-checklist-test.js` (187) |
| 155 | **Star a saved list to keep it on top** | Good | 5% (under 25% (ok)) | Saved lists have no star or pin order. | `app/tools-check.js`, `app/tools-check-ui.js`, `app/ideas-checklist.js` | `tests/round223-ideas-checklist-test.js` (187) |
| 156 | **Tree: duplicate a branch with its ingredients** | Good | 10% (under 25% (ok)) | Whole lists can be duplicated, but a single tree branch cannot. | `app/tools-check.js`, `app/tools-check-ui.js`, `app/ideas-checklist.js` | `tests/round223-ideas-checklist-test.js` (187) |
| 157 | **Tree: search nodes by name** | Good | 10% (under 25% (ok)) | No tree node search exists; the list filter searches titles only. | `app/tools-check.js`, `app/tools-check-ui.js`, `app/ideas-checklist.js` | `tests/round223-ideas-checklist-test.js` (187) |
| 158 | **Tree: raw material prices and total cost** | Good | 5% (under 25% (ok)) | Raw materials show amounts only; there are no prices or cost totals. | `app/tools-check.js`, `app/tools-check-ui.js`, `app/ideas-checklist.js` | `tests/round223-ideas-checklist-test.js` (187) |
| 159 | **"Send raw materials to a simple checklist"** | Great | 20% (under 25% (ok)) | Raw materials and new-simple exist, but there is no action to send them to a new simple checklist. | `app/tools-check.js`, `app/tools-check-ui.js`, `app/ideas-checklist.js` | `tests/round223-ideas-checklist-test.js` (187) |
| 160 | **Sum numbers in ticked items with Calc** | Good | 10% (under 25% (ok)) | Ticked items cannot be summed or sent to Calc. | `app/tools-check.js`, `app/tools-check-ui.js`, `app/ideas-checklist.js` | `tests/round223-ideas-checklist-test.js` (187) |
| 161 | **Create reminders for items due today** | Good | 20% (under 25% (ok)) | Due dates and reminders exist, but there is no action that creates reminders for items due today. | `app/tools-check.js`, `app/tools-check-ui.js`, `app/ideas-checklist.js` | `tests/round223-ideas-checklist-test.js` (187) |
| 162 | **List tags (#camping) with filter chips** | Good | 5% (under 25% (ok)) | Lists have no tags or tag filter. | `app/tools-check.js`, `app/tools-check-ui.js`, `app/ideas-checklist.js` | `tests/round223-ideas-checklist-test.js` (187) |
| 163 | **"Mark all done" with one undo** | Good | 15% (under 25% (ok)) | Ticking the last item already clears all ticks, but there is no Mark all done button or undo. | `app/tools-check.js`, `app/tools-check-ui.js`, `app/ideas-checklist.js` | `tests/round223-ideas-checklist-test.js` (187) |
| 164 | **"Delete all done items" button** | Good | 5% (under 25% (ok)) | There is no delete-all-done action; items are removed one at a time. | `app/tools-check.js`, `app/tools-check-ui.js`, `app/ideas-checklist.js` | `tests/round223-ideas-checklist-test.js` (187) |

### Saved lists (22)

| # | Prototype | Verdict | Overlap | Why it is new | Where it lives | Tests |
|---|---|---|---|---|---|---|
| 165 | **Pin a saved list to the top** | Good | 5% (under 25% (ok)) | Saved lists have no pin flag or pinned order. | `app/ideas-savedlists.js`, `app/ideas-savedlists.css` | `tests/round223-ideas-savedlists-test.js` (67) |
| 166 | **Folders or groups for saved lists** | Good | 5% (under 25% (ok)) | Saved lists are a flat list with no folders or groups. | `app/ideas-savedlists.js`, `app/ideas-savedlists.css` | `tests/round223-ideas-savedlists-test.js` (67) |
| 167 | **Rename a saved list without touching its contents** | Good | 10% (under 25% (ok)) | A saved list name cannot be changed without loading it; only the open list title is editable. | `app/ideas-savedlists.js`, `app/ideas-savedlists.css` | `tests/round223-ideas-savedlists-test.js` (67) |
| 168 | **Recently opened saved lists section** | Good | 15% (under 25% (ok)) | Only the currently open saved list is remembered (cleanOpen); there is no recent list. | `app/ideas-savedlists.js`, `app/ideas-savedlists.css` | `tests/round223-ideas-savedlists-test.js` (67) |
| 169 | **Tick a whole zone at once in the saved view** | Great | 10% (under 25% (ok)) | Clean ticks work per item, node and raw material; a whole-zone tick does not exist. | `app/ideas-savedlists.js`, `app/ideas-savedlists.css` | `tests/round223-ideas-savedlists-test.js` (67) |
| 170 | **Hide ticked items toggle in the clean view** | Good | 5% (under 25% (ok)) | Ticked items always stay visible in the clean view. | `app/ideas-savedlists.js`, `app/ideas-savedlists.css` | `tests/round223-ideas-savedlists-test.js` (67) |
| 171 | **Clear ticks for one zone only** | Good | 20% (under 25% (ok)) | Clear all ticks resets the whole list; there is no per-zone clear. | `app/ideas-savedlists.js`, `app/ideas-savedlists.css` | `tests/round223-ideas-savedlists-test.js` (67) |
| 172 | **Jump to the next unchecked item** | Good | 5% (under 25% (ok)) | There is no jump-to-next-unchecked control. | `app/ideas-savedlists.js`, `app/ideas-savedlists.css` | `tests/round223-ideas-savedlists-test.js` (67) |
| 173 | **Keyboard tick navigation in the clean view** | Great | 5% (under 25% (ok)) | No keyboard navigation for clean ticks exists. | `app/ideas-savedlists.js`, `app/ideas-savedlists.css` | `tests/round223-ideas-savedlists-test.js` (67) |
| 174 | **Undo the last clean-view tick** | Great | 20% (under 25% (ok)) | There is no undo for a clean tick; an undo bar pattern exists for timers and stopwatch. | `app/ideas-savedlists.js`, `app/ideas-savedlists.css` | `tests/round223-ideas-savedlists-test.js` (67) |
| 175 | **Export all saved lists as one JSON file** | Good | 20% (under 25% (ok)) | Whole-app backup export includes saved lists; there is no saved-lists-only JSON export. | `app/ideas-savedlists.js`, `app/ideas-savedlists.css` | `tests/round223-ideas-savedlists-test.js` (67) |
| 176 | **Copy just the unchecked item names** | Great | 10% (under 25% (ok)) | No copy action exists in the clean view or saved rows. | `app/ideas-savedlists.js`, `app/ideas-savedlists.css` | `tests/round223-ideas-savedlists-test.js` (67) |
| 177 | **CSV of saved list tick states** | Good | 10% (under 25% (ok)) | No CSV export exists for tick states. | `app/ideas-savedlists.js`, `app/ideas-savedlists.css` | `tests/round223-ideas-savedlists-test.js` (67) |
| 178 | **Merge two saved lists with duplicate items removed** | Good | 10% (under 25% (ok)) | Saved lists cannot be merged. | `app/ideas-savedlists.js`, `app/ideas-savedlists.css` | `tests/round223-ideas-savedlists-test.js` (67) |
| 179 | **Saved date and source shown on each saved list** | Good | 5% (under 25% (ok)) | Snapshots store no saved date or source; normalizeCheck keeps only id, name and list. | `app/ideas-savedlists.js`, `app/ideas-savedlists.css` | `tests/round223-ideas-savedlists-test.js` (67) |
| 180 | **Lock a saved list against Clear all ticks and Delete** | Good | 5% (under 25% (ok)) | Saved lists have no lock flag. | `app/ideas-savedlists.js`, `app/ideas-savedlists.css` | `tests/round223-ideas-savedlists-test.js` (67) |
| 181 | **Undo bar after deleting a saved list** | Good | 20% (under 25% (ok)) | Deleting a saved list is immediate with no undo; an undo bar pattern exists for timers and stopwatch. | `app/ideas-savedlists.js`, `app/ideas-savedlists.css` | `tests/round223-ideas-savedlists-test.js` (67) |
| 182 | **Confirm before Clear all ticks** | Good | 10% (under 25% (ok)) | Clear all ticks runs at once; a confirm exists only for deleting a non-empty open checklist. | `app/ideas-savedlists.js`, `app/ideas-savedlists.css` | `tests/round223-ideas-savedlists-test.js` (67) |
| 183 | **Target date with days-left chip on saved lists** | Great | 5% (under 25% (ok)) | Saved lists have no target date field or days-left chip. | `app/ideas-savedlists.js`, `app/ideas-savedlists.css` | `tests/round223-ideas-savedlists-test.js` (67) |
| 184 | **Next list button when a saved list is finished** | Good | 5% (under 25% (ok)) | There is no next-list button when a saved list is finished. | `app/ideas-savedlists.js`, `app/ideas-savedlists.css` | `tests/round223-ideas-savedlists-test.js` (67) |
| 185 | **Open a saved list from the command palette** | Good | 20% (under 25% (ok)) | The command palette already lists open checklists (app-palette.js check entries), but not saved lists. | `app/ideas-savedlists.js`, `app/ideas-savedlists.css` | `tests/round223-ideas-savedlists-test.js` (67) |
| 186 | **Save a saved list as a custom template** | Good | 20% (under 25% (ok)) | Four fixed templates and saved lists exist, but a saved list cannot be stored as a custom template. | `app/ideas-savedlists.js`, `app/ideas-savedlists.css` | `tests/round223-ideas-savedlists-test.js` (67) |

### Notes (23)

| # | Prototype | Verdict | Overlap | Why it is new | Where it lives | Tests |
|---|---|---|---|---|---|---|
| 187 | **Paste as plain text (Ctrl+Shift+V)** | Great | 10% (under 25% (ok)) | Editor paste already inserts plain text only, but no shortcut strips Markdown marks. | `app/notes-md.js`, `app/notes-core.js`, `app/notes-ui.js`, `app/notes-tools.js`, `app/notes-text.js`, `app/notes-blocks.js`, `app/ideas-notes.js` | `tests/round223-ideas-notes-test.js` (82) |
| 188 | **New note from clipboard text button** | Great | 5% (under 25% (ok)) | No clipboard-to-note action exists; only note creation and title helpers exist. | `app/notes-md.js`, `app/notes-core.js`, `app/notes-ui.js`, `app/notes-tools.js`, `app/notes-text.js`, `app/notes-blocks.js`, `app/ideas-notes.js` | `tests/round223-ideas-notes-test.js` (82) |
| 189 | **Daily note button (open or create today's note)** | Good | 5% (under 25% (ok)) | No button opens or creates a dated note for today. | `app/notes-md.js`, `app/notes-core.js`, `app/notes-ui.js`, `app/notes-tools.js`, `app/notes-text.js`, `app/notes-blocks.js`, `app/ideas-notes.js` | `tests/round223-ideas-notes-test.js` (82) |
| 190 | **Search operator folder:guides includes subfolders** | Great | 10% (under 25% (ok)) | Search supports only plain text and tag:; folder filtering is by chips, with no folder: operator. | `app/notes-md.js`, `app/notes-core.js`, `app/notes-ui.js`, `app/notes-tools.js`, `app/notes-text.js`, `app/notes-blocks.js`, `app/ideas-notes.js` | `tests/round223-ideas-notes-test.js` (82) |
| 191 | **Search operators is:pinned and is:locked** | Good | 5% (under 25% (ok)) | Search has no is: operators; pinned and locked flags exist on notes. | `app/notes-md.js`, `app/notes-core.js`, `app/notes-ui.js`, `app/notes-tools.js`, `app/notes-text.js`, `app/notes-blocks.js`, `app/ideas-notes.js` | `tests/round223-ideas-notes-test.js` (82) |
| 192 | **Tag chip row above the note cards** | Great | 20% (under 25% (ok)) | Tags are parsed, shown on cards and searchable with tag:, but there is no tag chip filter row. | `app/notes-md.js`, `app/notes-core.js`, `app/notes-ui.js`, `app/notes-tools.js`, `app/notes-text.js`, `app/notes-blocks.js`, `app/ideas-notes.js` | `tests/round223-ideas-notes-test.js` (82) |
| 193 | **Rename a tag across all notes** | Good | 5% (under 25% (ok)) | Tags come only from #hashtags in text; no rename-tag action. | `app/notes-md.js`, `app/notes-core.js`, `app/notes-ui.js`, `app/notes-tools.js`, `app/notes-text.js`, `app/notes-blocks.js`, `app/ideas-notes.js` | `tests/round223-ideas-notes-test.js` (82) |
| 194 | **Insert a table-of-contents block button** | Great | 20% (under 25% (ok)) | A tableOfContents helper and Big view outline exist, but no button inserts a TOC block. | `app/notes-md.js`, `app/notes-core.js`, `app/notes-ui.js`, `app/notes-tools.js`, `app/notes-text.js`, `app/notes-blocks.js`, `app/ideas-notes.js` | `tests/round223-ideas-notes-test.js` (82) |
| 195 | **Readability score in the editor meta** | Good | 5% (under 25% (ok)) | The meta shows word count and reading time only; no readability score. | `app/notes-md.js`, `app/notes-core.js`, `app/notes-ui.js`, `app/notes-tools.js`, `app/notes-text.js`, `app/notes-blocks.js`, `app/ideas-notes.js` | `tests/round223-ideas-notes-test.js` (82) |
| 196 | **Copy note link button ([[Title]])** | Great | 10% (under 25% (ok)) | Wiki links render and resolve, but no button copies [[Title]]. | `app/notes-md.js`, `app/notes-core.js`, `app/notes-ui.js`, `app/notes-tools.js`, `app/notes-text.js`, `app/notes-blocks.js`, `app/ideas-notes.js` | `tests/round223-ideas-notes-test.js` (82) |
| 197 | **Note aliases for wiki links** | Good | 10% (under 25% (ok)) | Wiki links resolve only by exact note title or folder name; no aliases exist. | `app/notes-md.js`, `app/notes-core.js`, `app/notes-ui.js`, `app/notes-tools.js`, `app/notes-text.js`, `app/notes-blocks.js`, `app/ideas-notes.js` | `tests/round223-ideas-notes-test.js` (82) |
| 198 | **Orphan notes list (no links in or out)** | Good | 10% (under 25% (ok)) | The wiki link checker exists for broken links, but there is no orphan-note list. | `app/notes-md.js`, `app/notes-core.js`, `app/notes-ui.js`, `app/notes-tools.js`, `app/notes-text.js`, `app/notes-blocks.js`, `app/ideas-notes.js` | `tests/round223-ideas-notes-test.js` (82) |
| 199 | **Numeric column totals for Markdown tables** | Good | 5% (under 25% (ok)) | Markdown tables render, but there are no column totals. | `app/notes-md.js`, `app/notes-core.js`, `app/notes-ui.js`, `app/notes-tools.js`, `app/notes-text.js`, `app/notes-blocks.js`, `app/ideas-notes.js` | `tests/round223-ideas-notes-test.js` (82) |
| 200 | **YAML front matter option on Markdown export** | Great | 10% (under 25% (ok)) | Export offers Markdown, text, HTML and ZIP with no YAML front matter option. | `app/notes-md.js`, `app/notes-core.js`, `app/notes-ui.js`, `app/notes-tools.js`, `app/notes-text.js`, `app/notes-blocks.js`, `app/ideas-notes.js` | `tests/round223-ideas-notes-test.js` (82) |
| 201 | **Export one note as a JSON file (blocks kept)** | Great | 10% (under 25% (ok)) | Export formats are md, txt, html and zip only; no per-note JSON export. | `app/notes-md.js`, `app/notes-core.js`, `app/notes-ui.js`, `app/notes-tools.js`, `app/notes-text.js`, `app/notes-blocks.js`, `app/ideas-notes.js` | `tests/round223-ideas-notes-test.js` (82) |
| 202 | **Import Markdown text as a new note** | Great | 10% (under 25% (ok)) | There is no notes import (only whole-backup import in Backups). | `app/notes-md.js`, `app/notes-core.js`, `app/notes-ui.js`, `app/notes-tools.js`, `app/notes-text.js`, `app/notes-blocks.js`, `app/ideas-notes.js` | `tests/round223-ideas-notes-test.js` (82) |
| 203 | **Append a Linked from backlink list to Markdown export** | Good | 15% (under 25% (ok)) | Backlinks and Markdown export exist separately; the export adds no Linked from list. | `app/notes-md.js`, `app/notes-core.js`, `app/notes-ui.js`, `app/notes-tools.js`, `app/notes-text.js`, `app/notes-blocks.js`, `app/ideas-notes.js` | `tests/round223-ideas-notes-test.js` (82) |
| 204 | **Total image size per note in the editor meta** | Good | 10% (under 25% (ok)) | No image total in the editor meta; humanSize exists. | `app/notes-md.js`, `app/notes-core.js`, `app/notes-ui.js`, `app/notes-tools.js`, `app/notes-text.js`, `app/notes-blocks.js`, `app/ideas-notes.js` | `tests/round223-ideas-notes-test.js` (82) |
| 205 | **Click an image to zoom (lightbox)** | Good | 10% (under 25% (ok)) | Images render at block width; a click does nothing, with no zoom or lightbox. | `app/notes-md.js`, `app/notes-core.js`, `app/notes-ui.js`, `app/notes-tools.js`, `app/notes-text.js`, `app/notes-blocks.js`, `app/ideas-notes.js` | `tests/round223-ideas-notes-test.js` (82) |
| 206 | **Bulk move selected notes to a folder** | Great | 10% (under 25% (ok)) | No multi-select or bulk move; drag/move of one note and undo move exist. | `app/notes-md.js`, `app/notes-core.js`, `app/notes-ui.js`, `app/notes-tools.js`, `app/notes-text.js`, `app/notes-blocks.js`, `app/ideas-notes.js` | `tests/round223-ideas-notes-test.js` (82) |
| 207 | **Merge one note into another** | Good | 10% (under 25% (ok)) | No merge-notes action; note duplicate and block duplicate exist. | `app/notes-md.js`, `app/notes-core.js`, `app/notes-ui.js`, `app/notes-tools.js`, `app/notes-text.js`, `app/notes-blocks.js`, `app/ideas-notes.js` | `tests/round223-ideas-notes-test.js` (82) |
| 208 | **Split a note at the cursor into a new note** | Good | 5% (under 25% (ok)) | There is no split-note action. | `app/notes-md.js`, `app/notes-core.js`, `app/notes-ui.js`, `app/notes-tools.js`, `app/notes-text.js`, `app/notes-blocks.js`, `app/ideas-notes.js` | `tests/round223-ideas-notes-test.js` (82) |
| 209 | **Smart folders / saved searches** | Great | 5% (under 25% (ok)) | Plain folders and text search exist, but no saved searches or smart folders. | `app/notes-md.js`, `app/notes-core.js`, `app/notes-ui.js`, `app/notes-tools.js`, `app/notes-text.js`, `app/notes-blocks.js`, `app/ideas-notes.js` | `tests/round223-ideas-notes-test.js` (82) |

### Study (10)

| # | Prototype | Verdict | Overlap | Why it is new | Where it lives | Tests |
|---|---|---|---|---|---|---|
| 210 | **Save a flashcard deck to Notes as a Markdown list** | Great | 10% (under 25% (ok)) | The deck runs in Study, but nothing sends it to Notes as a Markdown list. | `app/ideas-study.js`, `app/ideas-study.css` | `tests/round223-ideas-study-test.js` (84) |
| 211 | **Reverse a flashcard deck (swap front and back)** | Good | 15% (under 25% (ok)) | The deck always shows front then back, with no reverse option. | `app/ideas-study.js`, `app/ideas-study.css` | `tests/round223-ideas-study-test.js` (84) |
| 212 | **Shuffle a flashcard deck with a repeatable seed** | Good | 10% (under 25% (ok)) | The deck always uses the typed order, with no shuffle. | `app/ideas-study.js`, `app/ideas-study.css` | `tests/round223-ideas-study-test.js` (84) |
| 213 | **Import flashcards from CSV (quoted fields, comma safe)** | Good | 10% (under 25% (ok)) | The parser only splits on "\|", so CSV rows are skipped. | `app/ideas-study.js`, `app/ideas-study.css` | `tests/round223-ideas-study-test.js` (84) |
| 214 | **Keep the last deck between app restarts** | Great | 15% (under 25% (ok)) | The deck lives only in studyState and the hint says "This deck is not saved."; localStorage patterns exist. | `app/ideas-study.js`, `app/ideas-study.css` | `tests/round223-ideas-study-test.js` (84) |
| 215 | **Keyboard shortcuts for flashcards (Space, 1-4)** | Good | 15% (under 25% (ok)) | The deck works with buttons only; no key handlers exist. | `app/ideas-study.js`, `app/ideas-study.css` | `tests/round223-ideas-study-test.js` (84) |
| 216 | **Study time log: import Stopwatch sessions** | Great | 15% (under 25% (ok)) | The study log and stopwatch history exist separately; stopwatch sessions have no subject field and nothing imports them. | `app/ideas-study.js`, `app/ideas-study.css` | `tests/round223-ideas-study-test.js` (84) |
| 217 | **Study time log: daily goal with progress percent** | Good | 20% (under 25% (ok)) | The study log has no daily goal; Stats has a separate focus-time goal. | `app/ideas-study.js`, `app/ideas-study.css` | `tests/round223-ideas-study-test.js` (84) |
| 218 | **Ambient focus noise: sleep timer that stops the noise** | Good | 20% (under 25% (ok)) | Noise playback exists, but there is no sleep timer for it. | `app/ideas-study.js`, `app/ideas-study.css` | `tests/round223-ideas-study-test.js` (84) |
| 219 | **Study tab: filter box to find a tool by name or summary** | Great | 15% (under 25% (ok)) | The Study nav lists all 11 tools with no filter box. | `app/ideas-study.js`, `app/ideas-study.css` | `tests/round223-ideas-study-test.js` (84) |

### Sound (17)

| # | Prototype | Verdict | Overlap | Why it is new | Where it lives | Tests |
|---|---|---|---|---|---|---|
| 220 | **Master volume slider for all alert sounds** | Great | 20% (under 25% (ok)) | Alert gains are fixed per urgency; only DND provides on/off muting. | `app/ideas-sound.js`, `app/ideas-sound.css` | `tests/round223-ideas-sound-test.js` (87) |
| 221 | **Per-kind volume (timer, alarm, reminder)** | Good | 20% (under 25% (ok)) | Per-kind sound and per-kind silence exist, but no per-kind volume. | `app/ideas-sound.js`, `app/ideas-sound.css` | `tests/round223-ideas-sound-test.js` (87) |
| 222 | **Fade the sound out in the last 2 seconds** | Good | 10% (under 25% (ok)) | playNote fades each note at its end; the alert loop stops abruptly when the length ends. | `app/ideas-sound.js`, `app/ideas-sound.css` | `tests/round223-ideas-sound-test.js` (87) |
| 223 | **Gentle ramp-up at the start of an alert** | Good | 10% (under 25% (ok)) | Alerts start at full urgency gain; there is no multi-second ramp-up. | `app/ideas-sound.js`, `app/ideas-sound.css` | `tests/round223-ideas-sound-test.js` (87) |
| 224 | **Test buttons for the hover tick and the click tick** | Good | 15% (under 25% (ok)) | Hover and click switches exist; there are no test buttons. | `app/ideas-sound.js`, `app/ideas-sound.css` | `tests/round223-ideas-sound-test.js` (87) |
| 225 | **"Default sound" option shows the real tone name** | Good | 15% (under 25% (ok)) | Pickers label the option "Default sound"; the actual default tone (Standard) is not named. | `app/ideas-sound.js`, `app/ideas-sound.css` | `tests/round223-ideas-sound-test.js` (87) |
| 226 | **Replay sound button on the alert card** | Good | 15% (under 25% (ok)) | Alert card buttons are Dismiss, Snooze and Open overlay; no replay button. | `app/app-alerts.js`, `app/alert.js`, `app/red.css`, `app/fade.css`, `electron/alerts.js`, `app/ideas-alerts.js` | `tests/round223-ideas-alerts-test.js` (87) |
| 227 | **Separate sound for the fade-countdown lead and the final alert** | Good | 15% (under 25% (ok)) | One resolved sound plays for the whole alert; the fade card is visual only. | `app/ideas-sound.js`, `app/ideas-sound.css` | `tests/round223-ideas-sound-test.js` (87) |
| 228 | **Clicking a desktop notification brings the overlay back** | Good | 20% (under 25% (ok)) | Notifications are created with no click handler. | `app/ideas-sound.js`, `app/ideas-sound.css` | `tests/round223-ideas-sound-test.js` (87) |
| 229 | **Desktop notification only when the overlay is hidden** | Good | 20% (under 25% (ok)) | Notifications fire whenever permission is granted; no visibility check. | `app/ideas-sound.js`, `app/ideas-sound.css` | `tests/round223-ideas-sound-test.js` (87) |
| 230 | **Filter the sound pickers when the list is long** | Good | 10% (under 25% (ok)) | Pickers are native selects with built-ins plus custom tones; no filter. | `app/ideas-sound.js`, `app/ideas-sound.css` | `tests/round223-ideas-sound-test.js` (87) |
| 231 | **Duplicate a saved tone** | Good | 15% (under 25% (ok)) | Saved tones list has Edit, play and delete only. | `app/ideas-sound.js`, `app/ideas-sound.css` | `tests/round223-ideas-sound-test.js` (87) |
| 232 | **Export a small sound-settings pack** | Good | 10% (under 25% (ok)) | Only the whole-app backup includes settings; there is no sound-pack export. | `app/ideas-sound.js`, `app/ideas-sound.css` | `tests/round223-ideas-sound-test.js` (87) |
| 233 | **Reset all sound settings to defaults** | Good | 15% (under 25% (ok)) | No reset for the Sound section; Reset UI only covers settings.ui. | `app/ideas-sound.js`, `app/ideas-sound.css` | `tests/round223-ideas-sound-test.js` (87) |
| 234 | **Volume slider for the hover and click ticks** | Good | 20% (under 25% (ok)) | Tick gains are fixed random ranges; there is no volume slider for them. | `app/ideas-sound.js`, `app/ideas-sound.css` | `tests/round223-ideas-sound-test.js` (87) |
| 235 | **Sound diagnostics line** | Good | 10% (under 25% (ok)) | Notification and silence status lines exist, but no audio diagnostics line. | `app/ideas-sound.js`, `app/ideas-sound.css` | `tests/round223-ideas-sound-test.js` (87) |
| 236 | **Show a hint when the device has no sound engine** | Good | 20% (under 25% (ok)) | unlockAudio silently returns without AudioContext; the ambient noise box shows a toast instead. | `app/ideas-sound.js`, `app/ideas-sound.css` | `tests/round223-ideas-sound-test.js` (87) |

### Tones (15)

| # | Prototype | Verdict | Overlap | Why it is new | Where it lives | Tests |
|---|---|---|---|---|---|---|
| 237 | **Trim trailing rests before saving** | Good | 20% (under 25% (ok)) | Saved tones keep all notes and rests as entered; trailing rests are not trimmed. | `app/ideas-sound.js`, `app/ideas-sound.css` | `tests/round223-ideas-sound-test.js` (87) |
| 238 | **Double a step to repeat a note** | Good | 20% (under 25% (ok)) | There is no duplicate-step action; the user must set another box to the same note. | `app/ideas-sound.js`, `app/ideas-sound.css` | `tests/round223-ideas-sound-test.js` (87) |
| 239 | **Duplicate a saved tone (Tones list)** | Good | 15% (under 25% (ok)) | Saved tones list has Edit, play and delete only. | `app/ideas-sound.js`, `app/ideas-sound.css` | `tests/round223-ideas-sound-test.js` (87) |
| 240 | **Export a tone as a share code** | Good | 10% (under 25% (ok)) | No share code; only the whole-app backup export includes tones. | `app/ideas-sound.js`, `app/ideas-sound.css` | `tests/round223-ideas-sound-test.js` (87) |
| 241 | **Import a tone from a share code** | Good | 10% (under 25% (ok)) | No tone import exists. | `app/ideas-sound.js`, `app/ideas-sound.css` | `tests/round223-ideas-sound-test.js` (87) |
| 242 | **Export all saved tones as one JSON file** | Good | 10% (under 25% (ok)) | No tones-only export; full backup only. | `app/ideas-sound.js`, `app/ideas-sound.css` | `tests/round223-ideas-sound-test.js` (87) |
| 243 | **Import tones from JSON with the 20-tone cap** | Good | 15% (under 25% (ok)) | The 20-tone cap exists on save/load, but there is no tone import. | `app/ideas-sound.js`, `app/ideas-sound.css` | `tests/round223-ideas-sound-test.js` (87) |
| 244 | **Transpose a tone up or down an octave** | Good | 15% (under 25% (ok)) | No transpose action; notes are picked one by one from C4-C6. | `app/ideas-sound.js`, `app/ideas-sound.css` | `tests/round223-ideas-sound-test.js` (87) |
| 245 | **Chord step (two notes at once)** | Good | 15% (under 25% (ok)) | Each step holds one note; no chords. | `app/ideas-sound.js`, `app/ideas-sound.css` | `tests/round223-ideas-sound-test.js` (87) |
| 246 | **Loudness slider per saved tone** | Good | 15% (under 25% (ok)) | Tones store name, notes, speed and wave only; gain comes from urgency. | `app/ideas-sound.js`, `app/ideas-sound.css` | `tests/round223-ideas-sound-test.js` (87) |
| 247 | **Vibrato option for warm tones** | Good | 10% (under 25% (ok)) | playNote uses a fixed oscillator frequency; no vibrato. | `app/ideas-sound.js`, `app/ideas-sound.css` | `tests/round223-ideas-sound-test.js` (87) |
| 248 | **Small waveform preview beside the type picker** | Good | 10% (under 25% (ok)) | Type is a select with text labels only; no waveform drawing. | `app/ideas-sound.js`, `app/ideas-sound.css` | `tests/round223-ideas-sound-test.js` (87) |
| 249 | **Undo a deleted tone for 10 seconds** | Good | 15% (under 25% (ok)) | Deleting a tone is immediate with no undo. | `app/ideas-sound.js`, `app/ideas-sound.css` | `tests/round223-ideas-sound-test.js` (87) |
| 250 | **Refuse to save a tone that is all rests** | Great | 15% (under 25% (ok)) | Save accepts all-rest notes without a warning. | `app/ideas-sound.js`, `app/ideas-sound.css` | `tests/round223-ideas-sound-test.js` (87) |
| 251 | **Reorder saved tones with up / down buttons** | Good | 15% (under 25% (ok)) | Saved tones have no reorder controls; order is fixed (newest first). | `app/ideas-sound.js`, `app/ideas-sound.css` | `tests/round223-ideas-sound-test.js` (87) |

### Alerts (18)

| # | Prototype | Verdict | Overlap | Why it is new | Where it lives | Tests |
|---|---|---|---|---|---|---|
| 252 | **Smart urgency from note text** | Great | 10% (under 25% (ok)) | No parsing of notes sets urgency; urgency is picked by hand per kind and per item. | `app/app-alerts.js`, `app/alert.js`, `app/red.css`, `app/fade.css`, `electron/alerts.js`, `app/ideas-alerts.js` | `tests/round223-ideas-alerts-test.js` (87) |
| 253 | **Night profile for urgency** | Good | 10% (under 25% (ok)) | No time-based urgency profile; default urgency is static per kind. | `app/app-alerts.js`, `app/alert.js`, `app/red.css`, `app/fade.css`, `electron/alerts.js`, `app/ideas-alerts.js` | `tests/round223-ideas-alerts-test.js` (87) |
| 254 | **Confirm before saving RED ALERT** | Good | 5% (under 25% (ok)) | Urgency selects save at once with no confirmation. | `app/app-alerts.js`, `app/alert.js`, `app/red.css`, `app/fade.css`, `electron/alerts.js`, `app/ideas-alerts.js` | `tests/round223-ideas-alerts-test.js` (87) |
| 255 | **Reset urgences to Mild button** | Good | 10% (under 25% (ok)) | No reset-to-mild button; users change three selects by hand. | `app/app-alerts.js`, `app/alert.js`, `app/red.css`, `app/fade.css`, `electron/alerts.js`, `app/ideas-alerts.js` | `tests/round223-ideas-alerts-test.js` (87) |
| 256 | **Quiet-hours badge on the Settings hub card** | Good | 15% (under 25% (ok)) | Settings hub cards have no status badges; the title bar has a quiet chip. | `app/app-alerts.js`, `app/alert.js`, `app/red.css`, `app/fade.css`, `electron/alerts.js`, `app/ideas-alerts.js` | `tests/round223-ideas-alerts-test.js` (87) |
| 257 | **Skip the fade card while the popup card is open** | Good | 15% (under 25% (ok)) | Fade engine skips when the in-app ring is open, but does not track the separate popup window. | `app/app-alerts.js`, `app/alert.js`, `app/red.css`, `app/fade.css`, `electron/alerts.js`, `app/ideas-alerts.js` | `tests/round223-ideas-alerts-test.js` (87) |
| 258 | **Pick where the popup card appears** | Good | 5% (under 25% (ok)) | Alert card position is fixed by cardBounds(). | `app/app-alerts.js`, `app/alert.js`, `app/red.css`, `app/fade.css`, `electron/alerts.js`, `app/ideas-alerts.js` | `tests/round223-ideas-alerts-test.js` (87) |
| 259 | **Notification shows the kind and timer length** | Good | 20% (under 25% (ok)) | Desktop notification uses title and message only; tags exist on the card, not in the notification. | `app/app-alerts.js`, `app/alert.js`, `app/red.css`, `app/fade.css`, `electron/alerts.js`, `app/ideas-alerts.js` | `tests/round223-ideas-alerts-test.js` (87) |
| 260 | **Snooze to the next full hour** | Good | 10% (under 25% (ok)) | Snooze adds fixed minutes only. | `app/app-alerts.js`, `app/alert.js`, `app/red.css`, `app/fade.css`, `electron/alerts.js`, `app/ideas-alerts.js` | `tests/round223-ideas-alerts-test.js` (87) |
| 261 | **Show snooze countdown on the snoozed notice** | Good | 10% (under 25% (ok)) | There is no snoozed notice with a countdown; snoozes fire through checkSnoozes(). | `app/app-alerts.js`, `app/alert.js`, `app/red.css`, `app/fade.css`, `electron/alerts.js`, `app/ideas-alerts.js` | `tests/round223-ideas-alerts-test.js` (87) |
| 262 | **Steady red screen option (no flashing)** | Great | 20% (under 25% (ok)) | RED ALERT screen always animates (pulse/flash rules in red.css); no steady option. | `app/app-alerts.js`, `app/alert.js`, `app/red.css`, `app/fade.css`, `electron/alerts.js`, `app/ideas-alerts.js` | `tests/round223-ideas-alerts-test.js` (87) |
| 263 | **3-second pause before RED ALERT with Cancel** | Good | 5% (under 25% (ok)) | RED ALERT opens at once with no pre-pause or cancel. | `app/app-alerts.js`, `app/alert.js`, `app/red.css`, `app/fade.css`, `electron/alerts.js`, `app/ideas-alerts.js` | `tests/round223-ideas-alerts-test.js` (87) |
| 264 | **Click the alert card body to dismiss after the ring** | Good | 15% (under 25% (ok)) | Alert card closes only with its Dismiss button. | `app/app-alerts.js`, `app/alert.js`, `app/red.css`, `app/fade.css`, `electron/alerts.js`, `app/ideas-alerts.js` | `tests/round223-ideas-alerts-test.js` (87) |
| 265 | **Muted-kind badge on the bell button** | Good | 15% (under 25% (ok)) | Bell shows DND state only; muted kinds are listed in Sound settings status text. | `app/app-alerts.js`, `app/alert.js`, `app/red.css`, `app/fade.css`, `electron/alerts.js`, `app/ideas-alerts.js` | `tests/round223-ideas-alerts-test.js` (87) |
| 266 | **Bigger clock on the alert card** | Good | 10% (under 25% (ok)) | Clock is fixed at 46 px in fade.css. | `app/app-alerts.js`, `app/alert.js`, `app/red.css`, `app/fade.css`, `electron/alerts.js`, `app/ideas-alerts.js` | `tests/round223-ideas-alerts-test.js` (87) |
| 267 | **High-contrast RED ALERT check** | Good | 20% (under 25% (ok)) | High contrast mode exists for the main app; the red screen colors are not checked against contrast. | `app/app-alerts.js`, `app/alert.js`, `app/red.css`, `app/fade.css`, `electron/alerts.js`, `app/ideas-alerts.js` | `tests/round223-ideas-alerts-test.js` (87) |
| 268 | **Louder each RED repeat ring** | Good | 20% (under 25% (ok)) | RED repeat already plays each ring, with the same gain every time. | `app/app-alerts.js`, `app/alert.js`, `app/red.css`, `app/fade.css`, `electron/alerts.js`, `app/ideas-alerts.js` | `tests/round223-ideas-alerts-test.js` (87) |
| 269 | **Recent alerts history list** | Good | 10% (under 25% (ok)) | No history of alerts is kept; only state.snoozes and message logs exist. | `app/app-alerts.js`, `app/alert.js`, `app/red.css`, `app/fade.css`, `electron/alerts.js`, `app/ideas-alerts.js` | `tests/round223-ideas-alerts-test.js` (87) |

### UI (20)

| # | Prototype | Verdict | Overlap | Why it is new | Where it lives | Tests |
|---|---|---|---|---|---|---|
| 270 | **Share a theme as a short code** | Great | 10% (under 25% (ok)) | My themes are saved locally only; no share code export/import. | `app/ideas-ui.js`, `app/ideas-ui.css` | `tests/round223-ideas-ui-test.js` (65) |
| 271 | **Hover preview of a theme preset** | Good | 10% (under 25% (ok)) | Theme presets apply only on click. | `app/ideas-ui.js`, `app/ideas-ui.css` | `tests/round223-ideas-ui-test.js` (65) |
| 272 | **Day and night theme switch on a schedule** | Good | 10% (under 25% (ok)) | Themes are static until changed by hand; no schedule. | `app/ideas-ui.js`, `app/ideas-ui.css` | `tests/round223-ideas-ui-test.js` (65) |
| 273 | **Separate text size for tabs, notes and settings** | Good | 15% (under 25% (ok)) | One font scale (--fs) drives the whole app. | `app/ideas-ui.js`, `app/ideas-ui.css` | `tests/round223-ideas-ui-test.js` (65) |
| 274 | **Ctrl+= / Ctrl+- / Ctrl+0 for text size** | Great | 10% (under 25% (ok)) | Text size is only changed with the slider; no keyboard shortcuts for it. | `app/ideas-ui.js`, `app/ideas-ui.css` | `tests/round223-ideas-ui-test.js` (65) |
| 275 | **Font family choice (System / Serif / Mono)** | Great | 5% (under 25% (ok)) | Font families are fixed in CSS; no setting. | `app/ideas-ui.js`, `app/ideas-ui.css` | `tests/round223-ideas-ui-test.js` (65) |
| 276 | **Line density (Compact / Comfortable / Spacious)** | Good | 5% (under 25% (ok)) | Spacing is fixed in CSS; no density setting. | `app/ideas-ui.js`, `app/ideas-ui.css` | `tests/round223-ideas-ui-test.js` (65) |
| 277 | **Large hit targets toggle** | Good | 5% (under 25% (ok)) | No large hit-target option. | `app/ideas-ui.js`, `app/ideas-ui.css` | `tests/round223-ideas-ui-test.js` (65) |
| 278 | **Opacity preset chips (100 / 90 / 75 / 50%)** | Good | 15% (under 25% (ok)) | Opacity is set only with a slider. | `app/ideas-ui.js`, `app/ideas-ui.css` | `tests/round223-ideas-ui-test.js` (65) |
| 279 | **Separate opacity for the bar and the open card** | Good | 10% (under 25% (ok)) | One background opacity applies to both views. | `app/ideas-ui.js`, `app/ideas-ui.css` | `tests/round223-ideas-ui-test.js` (65) |
| 280 | **Snap the window to halves and corners** | Good | 10% (under 25% (ok)) | Window controls move between monitors, pin and fullscreen; no snapping. | `app/ideas-ui.js`, `app/ideas-ui.css` | `tests/round223-ideas-ui-test.js` (65) |
| 281 | **Icon stroke weight setting (Thin / Normal / Bold)** | Good | 15% (under 25% (ok)) | Drawn icons use fixed stroke widths in the SVG markup. | `app/ideas-ui.js`, `app/ideas-ui.css` | `tests/round223-ideas-ui-test.js` (65) |
| 282 | **Icon gallery in Settings -> UI** | Good | 15% (under 25% (ok)) | No icon gallery; drawn icons only appear in Study and Checklist. | `app/ideas-ui.js`, `app/ideas-ui.css` | `tests/round223-ideas-ui-test.js` (65) |
| 283 | **Color-blind safe accent swatches (Okabe-Ito)** | Good | 20% (under 25% (ok)) | An Okabe-Ito palette exists internally for note clusters; no color-blind swatches in the UI. | `app/ideas-ui.js`, `app/ideas-ui.css` | `tests/round223-ideas-ui-test.js` (65) |
| 284 | **Check panel vs background contrast too** | Good | 20% (under 25% (ok)) | Contrast check compares text and accent to background only, not panel to background. | `app/ideas-ui.js`, `app/ideas-ui.css` | `tests/round223-ideas-ui-test.js` (65) |
| 285 | **Confirm Reset UI only when something changed** | Good | 20% (under 25% (ok)) | Reset UI always runs without a confirm or changed-count check. | `app/ideas-ui.js`, `app/ideas-ui.css` | `tests/round223-ideas-ui-test.js` (65) |
| 286 | **Bold hint text toggle for low-vision reading** | Good | 10% (under 25% (ok)) | Hint text weight is fixed in CSS. | `app/ideas-ui.js`, `app/ideas-ui.css` | `tests/round223-ideas-ui-test.js` (65) |
| 287 | **Drop a backup file on the UI panel to import** | Good | 10% (under 25% (ok)) | Files are chosen through the desktop dialog only; no drag and drop import. | `app/ideas-ui.js`, `app/ideas-ui.css` | `tests/round223-ideas-ui-test.js` (65) |
| 288 | **Pin favorite settings to the top** | Good | 10% (under 25% (ok)) | Settings have search, no pinning or custom order. | `app/ideas-ui.js`, `app/ideas-ui.css` | `tests/round223-ideas-ui-test.js` (65) |
| 289 | **Double-click a slider to reset it** | Good | 20% (under 25% (ok)) | Sliders have an Undo chip but no double-click reset. | `app/ideas-ui.js`, `app/ideas-ui.css` | `tests/round223-ideas-ui-test.js` (65) |

### Update (22)

| # | Prototype | Verdict | Overlap | Why it is new | Where it lives | Tests |
|---|---|---|---|---|---|---|
| 290 | **Show the release channel (Stable / Pre-release)** | Good | 10% (under 25% (ok)) | No release-channel label; versions are shown as-is. | `app/ideas-update.js`, `app/ideas-update.css`, `electron/updater.js` | `tests/round223-ideas-update-test.js` (67) |
| 291 | **Show the download size before download** | Great | 10% (under 25% (ok)) | The update snapshot has no file size; Download update shows no size. | `app/ideas-update.js`, `app/ideas-update.css`, `electron/updater.js` | `tests/round223-ideas-update-test.js` (67) |
| 292 | **Release age label (published 2 h ago)** | Good | 10% (under 25% (ok)) | releaseDate from the feed is not carried or shown. | `app/ideas-update.js`, `app/ideas-update.css`, `electron/updater.js` | `tests/round223-ideas-update-test.js` (67) |
| 293 | **Filter the update log by type** | Good | 15% (under 25% (ok)) | Log entries are plain text without a type field, so they cannot be filtered. | `app/ideas-update.js`, `app/ideas-update.css`, `electron/updater.js` | `tests/round223-ideas-update-test.js` (67) |
| 294 | **Copy the update log** | Good | 15% (under 25% (ok)) | No copy action for the update log. | `app/ideas-update.js`, `app/ideas-update.css`, `electron/updater.js` | `tests/round223-ideas-update-test.js` (67) |
| 295 | **Export the update log as JSON** | Good | 10% (under 25% (ok)) | No export for the update log. | `app/ideas-update.js`, `app/ideas-update.css`, `electron/updater.js` | `tests/round223-ideas-update-test.js` (67) |
| 296 | **Clear the update log button** | Good | 15% (under 25% (ok)) | The update log has no clear action. | `app/ideas-update.js`, `app/ideas-update.css`, `electron/updater.js` | `tests/round223-ideas-update-test.js` (67) |
| 297 | **Hold update checks while a timer or alert is active** | Good | 10% (under 25% (ok)) | Checks run regardless of running timers or open alerts. | `app/ideas-update.js`, `app/ideas-update.css`, `electron/updater.js` | `tests/round223-ideas-update-test.js` (67) |
| 298 | **Download speed and ETA** | Great | 20% (under 25% (ok)) | download-progress carries bytesPerSecond/total, but only percent is sent and shown. | `app/ideas-update.js`, `app/ideas-update.css`, `electron/updater.js` | `tests/round223-ideas-update-test.js` (67) |
| 299 | **Hide the update notice during a RED ALERT or alert ring** | Good | 15% (under 25% (ok)) | The update notice is always shown at the top of the app; no alert-state check. | `app/ideas-update.js`, `app/ideas-update.css`, `electron/updater.js` | `tests/round223-ideas-update-test.js` (67) |
| 300 | **Warn before download when disk space is low** | Good | 5% (under 25% (ok)) | No disk space check before download. | `app/ideas-update.js`, `app/ideas-update.css`, `electron/updater.js` | `tests/round223-ideas-update-test.js` (67) |
| 301 | **Auto-retry a failed check once after 30 s** | Good | 10% (under 25% (ok)) | A failed check stays in the error state until the user presses Check again. | `app/ideas-update.js`, `app/ideas-update.css`, `electron/updater.js` | `tests/round223-ideas-update-test.js` (67) |
| 302 | **Do not restart while a RED ALERT is active** | Good | 10% (under 25% (ok)) | Restart and install has no alert-state guard. | `app/ideas-update.js`, `app/ideas-update.css`, `electron/updater.js` | `tests/round223-ideas-update-test.js` (67) |
| 303 | **Short release-notes preview in the Update panel** | Good | 10% (under 25% (ok)) | Release notes from the feed are not stored or shown. | `app/ideas-update.js`, `app/ideas-update.css`, `electron/updater.js` | `tests/round223-ideas-update-test.js` (67) |
| 304 | **What changed since your version** | Good | 10% (under 25% (ok)) | No release history or since-your-version summary exists. | `app/ideas-update.js`, `app/ideas-update.css`, `electron/updater.js` | `tests/round223-ideas-update-test.js` (67) |
| 305 | **About details: build, channel, data folder** | Good | 20% (under 25% (ok)) | The Update panel shows Installed and Latest only; no build, channel or data folder rows. | `app/ideas-update.js`, `app/ideas-update.css`, `electron/updater.js` | `tests/round223-ideas-update-test.js` (67) |
| 306 | **Back up and restore update preferences** | Good | 15% (under 25% (ok)) | Update preferences live in localStorage and are not part of state backup or settings import. | `app/ideas-update.js`, `app/ideas-update.css`, `electron/updater.js` | `tests/round223-ideas-update-test.js` (67) |
| 307 | **Update badge on the Settings hub card** | Good | 10% (under 25% (ok)) | Settings hub cards have no badges. | `app/ideas-update.js`, `app/ideas-update.css`, `electron/updater.js` | `tests/round223-ideas-update-test.js` (67) |
| 308 | **Escape release notes before showing HTML** | Good | 10% (under 25% (ok)) | Release notes are not shown at all, so nothing is escaped. | `app/ideas-update.js`, `app/ideas-update.css`, `electron/updater.js` | `tests/round223-ideas-update-test.js` (67) |
| 309 | **Update status chip in the footer** | Good | 15% (under 25% (ok)) | The footer shows version, backup age and clock, but no update status chip. | `app/ideas-update.js`, `app/ideas-update.css`, `electron/updater.js` | `tests/round223-ideas-update-test.js` (67) |
| 310 | **Weekly reminder if an update stays skipped** | Good | 20% (under 25% (ok)) | A skipped version stays hidden until a newer version appears; no timed reminder. | `app/ideas-update.js`, `app/ideas-update.css`, `electron/updater.js` | `tests/round223-ideas-update-test.js` (67) |
| 311 | **Quiet install (do not reopen the app after update)** | Good | 20% (under 25% (ok)) | Install always calls quitAndInstall(true, true), which reopens the app. | `app/ideas-update.js`, `app/ideas-update.css`, `electron/updater.js` | `tests/round223-ideas-update-test.js` (67) |

### Focus (25)

| # | Prototype | Verdict | Overlap | Why it is new | Where it lives | Tests |
|---|---|---|---|---|---|---|
| 312 | **Only act inside a chosen time window** | Great | 5% (under 25% (ok)) | Focus acts at any hour; there is no time window. | `app/ideas-focus.js`, `app/ideas-focus.css` | `tests/round223-ideas-focus-test.js` (66) |
| 313 | **Pause auto-focus during quiet hours** | Good | 15% (under 25% (ok)) | Quiet hours exist for alerts only and are not read by Focus. | `app/ideas-focus.js`, `app/ideas-focus.css` | `tests/round223-ideas-focus-test.js` (66) |
| 314 | **Never act while a timer is about to finish** | Great | 5% (under 25% (ok)) | Focus does not look at timer state. | `app/ideas-focus.js`, `app/ideas-focus.css` | `tests/round223-ideas-focus-test.js` (66) |
| 315 | **Bring the overlay back when a red alert fires** | Great | 15% (under 25% (ok)) | RED ALERT opens in its own alert window; the main overlay stays hidden or dim. | `app/ideas-focus.js`, `app/ideas-focus.css` | `tests/round223-ideas-focus-test.js` (66) |
| 316 | **Pause while the checklist tab has focus** | Good | 15% (under 25% (ok)) | Only focused text fields pause auto; there is no tab-level pause. | `app/ideas-focus.js`, `app/ideas-focus.css` | `tests/round223-ideas-focus-test.js` (66) |
| 317 | **Grace period after the last key press** | Good | 20% (under 25% (ok)) | Typing pauses auto only while a field stays focused; there is no timed grace after a key press. | `app/ideas-focus.js`, `app/ideas-focus.css` | `tests/round223-ideas-focus-test.js` (66) |
| 318 | **Fade the opacity change over 200 ms** | Good | 10% (under 25% (ok)) | Window opacity is set in one step; no tween. | `app/ideas-focus.js`, `app/ideas-focus.css` | `tests/round223-ideas-focus-test.js` (66) |
| 319 | **Show a DIM chip in the title bar with the restore key** | Good | 20% (under 25% (ok)) | The title bar has a quiet chip and timer badge; no focus-state chip. | `app/ideas-focus.js`, `app/ideas-focus.css` | `tests/round223-ideas-focus-test.js` (66) |
| 320 | **Live dim preview while dragging the slider** | Good | 15% (under 25% (ok)) | Dragging Dim to / Dim by only saves the value; no preview until auto runs. | `app/ideas-focus.js`, `app/ideas-focus.css` | `tests/round223-ideas-focus-test.js` (66) |
| 321 | **Reset one focus profile to defaults** | Good | 15% (under 25% (ok)) | Reset buttons exist only for the hotkey; focus profiles have no reset. | `app/ideas-focus.js`, `app/ideas-focus.css` | `tests/round223-ideas-focus-test.js` (66) |
| 322 | **Copy the main overlay profile to bar mode** | Good | 15% (under 25% (ok)) | Card and Bar profiles are edited separately; no copy action. | `app/ideas-focus.js`, `app/ideas-focus.css` | `tests/round223-ideas-focus-test.js` (66) |
| 323 | **Bar gear opens Focus on the Bar mode profile** | Good | 15% (under 25% (ok)) | The bar gear opens Settings (hub); the Focus bar profile must be picked by hand. | `app/ideas-focus.js`, `app/ideas-focus.css` | `tests/round223-ideas-focus-test.js` (66) |
| 324 | **Bring the overlay back after a screen unlock** | Good | 5% (under 25% (ok)) | No screen lock/unlock handling exists. | `app/ideas-focus.js`, `app/ideas-focus.css` | `tests/round223-ideas-focus-test.js` (66) |
| 325 | **Hotkey to pause focus for 15 minutes** | Great | 20% (under 25% (ok)) | A global hotkey exists for restoring only; no pause hotkey. | `app/ideas-focus.js`, `app/ideas-focus.css` | `tests/round223-ideas-focus-test.js` (66) |
| 326 | **Tray menu: Pause focus for 30 minutes** | Good | 15% (under 25% (ok)) | The tray has Hide/Show, Bring back, Move monitor and Quit; no pause item. | `app/ideas-focus.js`, `app/ideas-focus.css` | `tests/round223-ideas-focus-test.js` (66) |
| 327 | **Resume focus by itself when the pause ends** | Good | 5% (under 25% (ok)) | There is no timed pause to resume from. | `app/ideas-focus.js`, `app/ideas-focus.css` | `tests/round223-ideas-focus-test.js` (66) |
| 328 | **One-time toast explaining the first auto action** | Great | 15% (under 25% (ok)) | The Focus tab status text describes the action; no first-action toast is shown. | `app/ideas-focus.js`, `app/ideas-focus.css` | `tests/round223-ideas-focus-test.js` (66) |
| 329 | **Restore key also brings detached windows back to full** | Good | 20% (under 25% (ok)) | restoreFull() restores only the main window; detached windows restore on hover or focus. | `app/ideas-focus.js`, `app/ideas-focus.css` | `tests/round223-ideas-focus-test.js` (66) |
| 330 | **Detached Timer stays full while its timer runs** | Good | 10% (under 25% (ok)) | Detached module windows dim on pointer leave without checking timer state. | `app/ideas-focus.js`, `app/ideas-focus.css` | `tests/round223-ideas-focus-test.js` (66) |
| 331 | **Bar stays full while a module panel is open** | Great | 15% (under 25% (ok)) | Bar-open uses the bar focus profile and auto can still act while a panel is open. | `app/ideas-focus.js`, `app/ideas-focus.css` | `tests/round223-ideas-focus-test.js` (66) |
| 332 | **Never dim the bar while a timer runs** | Good | 10% (under 25% (ok)) | No timer check in the bar focus path. | `app/ideas-focus.js`, `app/ideas-focus.css` | `tests/round223-ideas-focus-test.js` (66) |
| 333 | **Re-arm after a monitor change** | Good | 20% (under 25% (ok)) | Display changes update monitor labels and window positions, but do not re-arm auto. | `app/ideas-focus.js`, `app/ideas-focus.css` | `tests/round223-ideas-focus-test.js` (66) |
| 334 | **Do not act while the screen is locked** | Good | 5% (under 25% (ok)) | No lock state is tracked in Focus. | `app/ideas-focus.js`, `app/ideas-focus.css` | `tests/round223-ideas-focus-test.js` (66) |
| 335 | **Hold full while a file is dragged over the window** | Good | 10% (under 25% (ok)) | No drag-over tracking pauses auto. | `app/ideas-focus.js`, `app/ideas-focus.css` | `tests/round223-ideas-focus-test.js` (66) |
| 336 | **Keep full while the mouse button is held** | Good | 10% (under 25% (ok)) | Auto acts once the pointer leaves, even if a button is held (for example a slider drag). | `app/ideas-focus.js`, `app/ideas-focus.css` | `tests/round223-ideas-focus-test.js` (66) |

### Bar (23)

| # | Prototype | Verdict | Overlap | Why it is new | Where it lives | Tests |
|---|---|---|---|---|---|---|
| 337 | **Close an open bar panel after 15 s without the pointer** | Great | 15% (under 25% (ok)) | Panels close only when clicked again; no idle timer. | `app/ideas-bar.js`, `app/ideas-bar.css` | `tests/round223-ideas-bar-test.js` (101) |
| 338 | **Peek the bar when the pointer touches the top screen edge** | Great | 20% (under 25% (ok)) | Focus profiles can hide the bar after the pointer leaves; no top-edge peek. | `app/ideas-bar.js`, `app/ideas-bar.css` | `tests/round223-ideas-bar-test.js` (101) |
| 339 | **Stopwatch chip shows the running time** | Great | 20% (under 25% (ok)) | Bar has a stopwatch chip but barModuleText only adds live text for Timer and Reminders. | `app/ideas-bar.js`, `app/ideas-bar.css` | `tests/round223-ideas-bar-test.js` (101) |
| 340 | **Checklist chip shows active list progress** | Great | 15% (under 25% (ok)) | Bar chip shows only the static label Lists. | `app/ideas-bar.js`, `app/ideas-bar.css` | `tests/round223-ideas-bar-test.js` (101) |
| 341 | **Calc chip shows the last result** | Good | 15% (under 25% (ok)) | Bar chip is static; Calc now keeps lastAnswer/Ans. | `app/ideas-bar.js`, `app/ideas-bar.css` | `tests/round223-ideas-bar-test.js` (101) |
| 342 | **Alarm chip shows time until the next alarm** | Good | 15% (under 25% (ok)) | Alarm chip is static; barModuleText has no alarm branch. | `app/ideas-bar.js`, `app/ideas-bar.css` | `tests/round223-ideas-bar-test.js` (101) |
| 343 | **Saved lists chip shows how many are saved** | Good | 10% (under 25% (ok)) | Saved lists chip is static. | `app/ideas-bar.js`, `app/ideas-bar.css` | `tests/round223-ideas-bar-test.js` (101) |
| 344 | **Thin progress bar on the running timer chip** | Great | 20% (under 25% (ok)) | Timer chip shows countdown text; no progress bar. | `app/ideas-bar.js`, `app/ideas-bar.css` | `tests/round223-ideas-bar-test.js` (101) |
| 345 | **Pulse the timer chip under 60 seconds** | Good | 15% (under 25% (ok)) | Timer rows get an ending-soon class, but bar chips do not. | `app/ideas-bar.js`, `app/ideas-bar.css` | `tests/round223-ideas-bar-test.js` (101) |
| 346 | **Small drawn icon on every bar chip** | Good | 20% (under 25% (ok)) | Drawn icon system and setting exist (OH.ICON_SVG), but bar chips are text only. | `app/ideas-bar.js`, `app/ideas-bar.css` | `tests/round223-ideas-bar-test.js` (101) |
| 347 | **Single-row mode with a +N overflow button** | Good | 15% (under 25% (ok)) | Bar wraps chips onto rows and grows height. | `app/ideas-bar.js`, `app/ideas-bar.css` | `tests/round223-ideas-bar-test.js` (101) |
| 348 | **Overflow menu lists the hidden chips** | Good | 10% (under 25% (ok)) | No overflow control exists. | `app/ideas-bar.js`, `app/ideas-bar.css` | `tests/round223-ideas-bar-test.js` (101) |
| 349 | **Snap the bar to the centre or edges while dragging** | Great | 20% (under 25% (ok)) | Seal drag sets free x/y; only the default is centred. | `app/ideas-bar.js`, `app/ideas-bar.css` | `tests/round223-ideas-bar-test.js` (101) |
| 350 | **Arrow keys move focus between bar chips** | Great | 15% (under 25% (ok)) | Chips are plain buttons; only Tab moves focus. | `app/ideas-bar.js`, `app/ideas-bar.css` | `tests/round223-ideas-bar-test.js` (101) |
| 351 | **Bar chip labels carry their live state for screen readers** | Good | 20% (under 25% (ok)) | Chips have a generic title and no aria-label with live state; the Timer tab has one. | `app/ideas-bar.js`, `app/ideas-bar.css` | `tests/round223-ideas-bar-test.js` (101) |
| 352 | **Undo chip after a drag reorder** | Good | 15% (under 25% (ok)) | Reorders save at once with no undo. | `app/ideas-bar.js`, `app/ideas-bar.css` | `tests/round223-ideas-bar-test.js` (101) |
| 353 | **Esc cancels a bar drag or detach in progress** | Good | 20% (under 25% (ok)) | Drag cancels on pointercancel/blur, not Escape. | `app/ideas-bar.js`, `app/ideas-bar.css` | `tests/round223-ideas-bar-test.js` (101) |
| 354 | **Rename a bar preset inline** | Good | 15% (under 25% (ok)) | Presets have Load and delete only. | `app/ideas-bar.js`, `app/ideas-bar.css` | `tests/round223-ideas-bar-test.js` (101) |
| 355 | **Duplicate a bar preset** | Good | 15% (under 25% (ok)) | No duplicate action; only save, load and delete. | `app/ideas-bar.js`, `app/ideas-bar.css` | `tests/round223-ideas-bar-test.js` (101) |
| 356 | **Apply a bar preset from the command palette** | Great | 20% (under 25% (ok)) | Palette has a Settings: Bar tab jump only. | `app/ideas-bar.js`, `app/ideas-bar.css` | `tests/round223-ideas-bar-test.js` (101) |
| 357 | **Snap detached windows to screen edges** | Good | 15% (under 25% (ok)) | Detached windows move and resize freely with no snapping. | `app/ideas-bar.js`, `app/ideas-bar.css` | `tests/round223-ideas-bar-test.js` (101) |
| 358 | **Mini seal shows a running-timer count badge** | Good | 15% (under 25% (ok)) | Seal is an icon button with no badge. | `app/ideas-bar.js`, `app/ideas-bar.css` | `tests/round223-ideas-bar-test.js` (101) |
| 359 | **Seal tooltip summarises what is active** | Good | 20% (under 25% (ok)) | Seal title is the static Bar modules. | `app/ideas-bar.js`, `app/ideas-bar.css` | `tests/round223-ideas-bar-test.js` (101) |

### Backups (26)

| # | Prototype | Verdict | Overlap | Why it is new | Where it lives | Tests |
|---|---|---|---|---|---|---|
| 360 | **Total backup count and size line** | Good | 20% (under 25% (ok)) | Per-row size and newest age hint exist; no total line. | `app/app-backups.js`, `electron/backups.js`, `app/ideas-backups.js`, `app/ideas-backups.css` | `tests/round223-ideas-backups-test.js` (87) |
| 361 | **Keep a different number for each backup kind** | Great | 15% (under 25% (ok)) | Single backups.keep count for all files. | `app/app-backups.js`, `electron/backups.js`, `app/ideas-backups.js`, `app/ideas-backups.css` | `tests/round223-ideas-backups-test.js` (87) |
| 362 | **Pin a backup so pruning never removes it** | Great | 10% (under 25% (ok)) | No pin marker or pin-aware pruning. | `app/app-backups.js`, `electron/backups.js`, `app/ideas-backups.js`, `app/ideas-backups.css` | `tests/round223-ideas-backups-test.js` (87) |
| 363 | **Keep one snapshot per month beyond the keep count** | Good | 10% (under 25% (ok)) | Pruning keeps only the newest N files. | `app/app-backups.js`, `electron/backups.js`, `app/ideas-backups.js`, `app/ideas-backups.css` | `tests/round223-ideas-backups-test.js` (87) |
| 364 | **Warn when the backup folder gets large** | Good | 15% (under 25% (ok)) | No backup-folder size warning. | `app/app-backups.js`, `electron/backups.js`, `app/ideas-backups.js`, `app/ideas-backups.css` | `tests/round223-ideas-backups-test.js` (87) |
| 365 | **Auto backup on quit when data changed** | Great | 20% (under 25% (ok)) | No backup on quit; periodic auto backup runs on save. | `app/app-backups.js`, `electron/backups.js`, `app/ideas-backups.js`, `app/ideas-backups.css` | `tests/round223-ideas-backups-test.js` (87) |
| 366 | **Auto backup failure badge on the Backups card** | Great | 15% (under 25% (ok)) | Hub card dot is only for No backups yet. | `app/app-backups.js`, `electron/backups.js`, `app/ideas-backups.js`, `app/ideas-backups.css` | `tests/round223-ideas-backups-test.js` (87) |
| 367 | **Flag zero-byte backup files** | Good | 10% (under 25% (ok)) | List does not validate file contents or size. | `app/app-backups.js`, `electron/backups.js`, `app/ideas-backups.js`, `app/ideas-backups.css` | `tests/round223-ideas-backups-test.js` (87) |
| 368 | **Show a checksum for each backup** | Good | 20% (under 25% (ok)) | fileChecksum helper exists and is exported, but the list does not show it. | `app/app-backups.js`, `electron/backups.js`, `app/ideas-backups.js`, `app/ideas-backups.css` | `tests/round223-ideas-backups-test.js` (87) |
| 369 | **Check the checksum before a restore** | Great | 15% (under 25% (ok)) | fileChecksum exists but no checksum is stored with backups or compared on restore. | `app/app-backups.js`, `electron/backups.js`, `app/ideas-backups.js`, `app/ideas-backups.css` | `tests/round223-ideas-backups-test.js` (87) |
| 370 | **Quick "Restore newest" button** | Good | 15% (under 25% (ok)) | Each backup row has its own Restore button; no newest shortcut. | `app/app-backups.js`, `electron/backups.js`, `app/ideas-backups.js`, `app/ideas-backups.css` | `tests/round223-ideas-backups-test.js` (87) |
| 371 | **Copy a backup as JSON text** | Good | 15% (under 25% (ok)) | No copy action on backup rows. | `app/app-backups.js`, `electron/backups.js`, `app/ideas-backups.js`, `app/ideas-backups.css` | `tests/round223-ideas-backups-test.js` (87) |
| 372 | **Drop a backup file onto the Backups tab** | Good | 15% (under 25% (ok)) | Import is via file picker only; no drop target. | `app/app-backups.js`, `electron/backups.js`, `app/ideas-backups.js`, `app/ideas-backups.css` | `tests/round223-ideas-backups-test.js` (87) |
| 373 | **Warn when app data nears the backup size limit** | Good | 15% (under 25% (ok)) | No near-limit warning. | `app/app-backups.js`, `electron/backups.js`, `app/ideas-backups.js`, `app/ideas-backups.css` | `tests/round223-ideas-backups-test.js` (87) |
| 374 | **Show the backup count on the Settings card** | Good | 15% (under 25% (ok)) | Hub card has a warning dot only. | `app/app-backups.js`, `electron/backups.js`, `app/ideas-backups.js`, `app/ideas-backups.css` | `tests/round223-ideas-backups-test.js` (87) |
| 375 | **Select several backups and delete them together** | Good | 10% (under 25% (ok)) | Rows have single delete only. | `app/app-backups.js`, `electron/backups.js`, `app/ideas-backups.js`, `app/ideas-backups.css` | `tests/round223-ideas-backups-test.js` (87) |
| 376 | **Delete auto backups older than 7 days** | Good | 20% (under 25% (ok)) | Pruning is by keep count only, with no age rule. | `app/app-backups.js`, `electron/backups.js`, `app/ideas-backups.js`, `app/ideas-backups.css` | `tests/round223-ideas-backups-test.js` (87) |
| 377 | **Stop auto backups when the folder passes 200 MB** | Good | 15% (under 25% (ok)) | No folder-size cap on auto backups. | `app/app-backups.js`, `electron/backups.js`, `app/ideas-backups.js`, `app/ideas-backups.css` | `tests/round223-ideas-backups-test.js` (87) |
| 378 | **Search the error log** | Great | 15% (under 25% (ok)) | Error log is a plain pre with Refresh, Copy and Clear. | `app/app-backups.js`, `electron/backups.js`, `app/ideas-backups.js`, `app/ideas-backups.css` | `tests/round223-ideas-backups-test.js` (87) |
| 379 | **Filter the error log by source** | Great | 20% (under 25% (ok)) | Log lines carry a [source] tag; no filter UI. | `app/app-backups.js`, `electron/backups.js`, `app/ideas-backups.js`, `app/ideas-backups.css` | `tests/round223-ideas-backups-test.js` (87) |
| 380 | **Group the same error shown many times** | Good | 10% (under 25% (ok)) | Log lines are shown raw. | `app/app-backups.js`, `electron/backups.js`, `app/ideas-backups.js`, `app/ideas-backups.css` | `tests/round223-ideas-backups-test.js` (87) |
| 381 | **Export the error log as a text file** | Good | 20% (under 25% (ok)) | Only Copy log exists. | `app/app-backups.js`, `electron/backups.js`, `app/ideas-backups.js`, `app/ideas-backups.css` | `tests/round223-ideas-backups-test.js` (87) |
| 382 | **Hide user names and paths before copying the log** | Great | 10% (under 25% (ok)) | Copied log text is not sanitised. | `app/app-backups.js`, `electron/backups.js`, `app/ideas-backups.js`, `app/ideas-backups.css` | `tests/round223-ideas-backups-test.js` (87) |
| 383 | **Keep a copy when the log is cleared** | Good | 10% (under 25% (ok)) | Clear log writes an empty file. | `app/app-backups.js`, `electron/backups.js`, `app/ideas-backups.js`, `app/ideas-backups.css` | `tests/round223-ideas-backups-test.js` (87) |
| 384 | **Drop error log lines older than 30 days** | Good | 15% (under 25% (ok)) | Log is trimmed by character count, not age. | `app/app-backups.js`, `electron/backups.js`, `app/ideas-backups.js`, `app/ideas-backups.css` | `tests/round223-ideas-backups-test.js` (87) |
| 385 | **Desktop notification when an auto backup fails** | Good | 10% (under 25% (ok)) | Only the error log records failures. | `app/app-backups.js`, `electron/backups.js`, `app/ideas-backups.js`, `app/ideas-backups.css` | `tests/round223-ideas-backups-test.js` (87) |

### Stats (15)

| # | Prototype | Verdict | Overlap | Why it is new | Where it lives | Tests |
|---|---|---|---|---|---|---|
| 386 | **Most-used timer duration** | Great | 10% (under 25% (ok)) | No timer-duration statistics exist. | `app/app-stats.js`, `app/ideas-stats.js`, `app/ideas-stats.css` | `tests/round223-ideas-stats-test.js` (69) |
| 387 | **Next 7 days planner card** | Great | 20% (under 25% (ok)) | Today card shows a few current counts, but no 7-day planner (overdue, tomorrow, next 24 h). | `app/app-stats.js`, `app/ideas-stats.js`, `app/ideas-stats.css` | `tests/round223-ideas-stats-test.js` (69) |
| 388 | **Top tags across all notes** | Great | 20% (under 25% (ok)) | Notes compute and show hashtags; Stats has no tag counts. | `app/app-stats.js`, `app/ideas-stats.js`, `app/ideas-stats.css` | `tests/round223-ideas-stats-test.js` (69) |
| 389 | **Largest notes (top 3 by words)** | Good | 15% (under 25% (ok)) | Library card shows total note words only. | `app/app-stats.js`, `app/ideas-stats.js`, `app/ideas-stats.css` | `tests/round223-ideas-stats-test.js` (69) |
| 390 | **Stale notes (not opened or edited in 30 days)** | Good | 10% (under 25% (ok)) | No stale-note check exists. | `app/app-stats.js`, `app/ideas-stats.js`, `app/ideas-stats.css` | `tests/round223-ideas-stats-test.js` (69) |
| 391 | **Orphan notes count** | Good | 20% (under 25% (ok)) | Backlinks exist per note, but no orphan detection or count. | `app/app-stats.js`, `app/ideas-stats.js`, `app/ideas-stats.css` | `tests/round223-ideas-stats-test.js` (69) |
| 392 | **Notes with images count** | Good | 15% (under 25% (ok)) | No image count in Stats; a media ids helper exists. | `app/app-stats.js`, `app/ideas-stats.js`, `app/ideas-stats.css` | `tests/round223-ideas-stats-test.js` (69) |
| 393 | **Overdue checklist items count** | Great | 20% (under 25% (ok)) | Checklist items have due dates and dueLabel; Stats has no overdue count. | `app/app-stats.js`, `app/ideas-stats.js`, `app/ideas-stats.css` | `tests/round223-ideas-stats-test.js` (69) |
| 394 | **Checklist items due today and tomorrow** | Good | 15% (under 25% (ok)) | No due-today or due-tomorrow checklist count. | `app/app-stats.js`, `app/ideas-stats.js`, `app/ideas-stats.css` | `tests/round223-ideas-stats-test.js` (69) |
| 395 | **Zone completion across checklists** | Good | 10% (under 25% (ok)) | Zones exist in checklists; Stats has no zone completion. | `app/app-stats.js`, `app/ideas-stats.js`, `app/ideas-stats.css` | `tests/round223-ideas-stats-test.js` (69) |
| 396 | **Next milestone for timers finished** | Good | 20% (under 25% (ok)) | Counters shows timers finished only. | `app/app-stats.js`, `app/ideas-stats.js`, `app/ideas-stats.css` | `tests/round223-ideas-stats-test.js` (69) |
| 397 | **Compact stats mode (one list, no cards)** | Good | 10% (under 25% (ok)) | Stats always renders cards. | `app/app-stats.js`, `app/ideas-stats.js`, `app/ideas-stats.css` | `tests/round223-ideas-stats-test.js` (69) |
| 398 | **Reorder stats cards and remember the order** | Good | 10% (under 25% (ok)) | No card reorder exists. | `app/app-stats.js`, `app/ideas-stats.js`, `app/ideas-stats.css` | `tests/round223-ideas-stats-test.js` (69) |
| 399 | **Screen-reader table fallback for the cards** | Great | 15% (under 25% (ok)) | Cards use sections and lists, not a table fallback. | `app/app-stats.js`, `app/ideas-stats.js`, `app/ideas-stats.css` | `tests/round223-ideas-stats-test.js` (69) |
| 400 | **Click a card to open its tab** | Great | 10% (under 25% (ok)) | Cards are not clickable. | `app/app-stats.js`, `app/ideas-stats.js`, `app/ideas-stats.css` | `tests/round223-ideas-stats-test.js` (69) |

### App-wide (14)

| # | Prototype | Verdict | Overlap | Why it is new | Where it lives | Tests |
|---|---|---|---|---|---|---|
| 401 | **Back / forward tab history (Alt+Left / Alt+Right)** | Good | 15% (under 25% (ok)) | No tab history; Settings has a Back button only. | `app/ideas-appwide.js`, `app/ideas-appwide.css` | `tests/round223-ideas-appwide-test.js` (79) |
| 402 | **Typing "?" in the palette shows a shortcut cheatsheet** | Great | 20% (under 25% (ok)) | Palette has no ? mode; Help and the palette tab list show shortcuts elsewhere. | `app/ideas-appwide.js`, `app/ideas-appwide.css` | `tests/round223-ideas-appwide-test.js` (79) |
| 403 | **Backup checksum stamp verified on restore** | Great | 15% (under 25% (ok)) | No checksum in the backup envelope; the fileChecksum helper is unused. | `app/app-backups.js`, `electron/backups.js`, `app/ideas-backups.js`, `app/ideas-backups.css` | `tests/round223-ideas-backups-test.js` (87) |
| 404 | **Preview which backups are removed when lowering "Backups to keep"** | Good | 20% (under 25% (ok)) | Keep change prunes at once; the hint only says older ones are removed. | `app/app-backups.js`, `electron/backups.js`, `app/ideas-backups.js`, `app/ideas-backups.css` | `tests/round223-ideas-backups-test.js` (87) |
| 405 | **Automatic backup once after a version change** | Good | 10% (under 25% (ok)) | No version-change backup reason or hook. | `app/app-backups.js`, `electron/backups.js`, `app/ideas-backups.js`, `app/ideas-backups.css` | `tests/round223-ideas-backups-test.js` (87) |
| 406 | **Small "text only" backup option (no images)** | Good | 20% (under 25% (ok)) | Export backup includes every image when notes have media; no text-only choice. | `app/app-backups.js`, `electron/backups.js`, `app/ideas-backups.js`, `app/ideas-backups.css` | `tests/round223-ideas-backups-test.js` (87) |
| 407 | **One-time "What's new" card after a version change** | Great | 10% (under 25% (ok)) | No What's new card or version-change notice. | `app/ideas-appwide.js`, `app/ideas-appwide.css` | `tests/round223-ideas-appwide-test.js` (79) |
| 408 | **Tray tooltip shows a live summary** | Good | 15% (under 25% (ok)) | Tray tooltip is the static word Overlay. | `app/ideas-appwide.js`, `app/ideas-appwide.css` | `tests/round223-ideas-appwide-test.js` (79) |
| 409 | **Start a timer from any checklist item** | Great | 10% (under 25% (ok)) | Checklist rows have no timer action. | `app/ideas-appwide.js`, `app/ideas-appwide.css` | `tests/round223-ideas-appwide-test.js` (79) |
| 410 | **Send a finished timer's note to Notes as a new note** | Good | 10% (under 25% (ok)) | Timer rows have no send-to-Notes action. | `app/ideas-appwide.js`, `app/ideas-appwide.css` | `tests/round223-ideas-appwide-test.js` (79) |
| 411 | **Send a calc result into a note** | Good | 20% (under 25% (ok)) | Calc has Send to checklist for build plans; no send to note. | `app/ideas-appwide.js`, `app/ideas-appwide.css` | `tests/round223-ideas-appwide-test.js` (79) |
| 412 | **Error-toast dedupe (same message once per 5 s)** | Good | 20% (under 25% (ok)) | OverlayOverhaulUI.toast shows every call; alert popups have their own dedupe. | `app/ideas-appwide.js`, `app/ideas-appwide.css` | `tests/round223-ideas-appwide-test.js` (79) |
| 413 | **"Terminal" monospace font option for the whole shell** | Good | 20% (under 25% (ok)) | Notes and inputs already use --mono; no shell-wide font option. | `app/ideas-appwide.js`, `app/ideas-appwide.css` | `tests/round223-ideas-appwide-test.js` (79) |
| 414 | **"Skip to panel" link and a polite live-region tab announcement** | Good | 15% (under 25% (ok)) | No skip link or tab live region; some status hints use role=status. | `app/ideas-appwide.js`, `app/ideas-appwide.css` | `tests/round223-ideas-appwide-test.js` (79) |

### 2b. Good and Great lab modules added with under 25% overlap (7)

These seven lab module prototypes were ported into the Study tab as real tools inside `app/ideas-study.js`. Each has working inputs and results (date calculator, quadratic solver, typing speed test, priority matrix, bionic reading, text diff, readability).

| # | Module prototype | Verdict | Overlap | Why it is new | Where it lives | Tests |
|---|---|---|---|---|---|---|
| 1 | **Typing speed test [⌨️]** | Great | 5% (under 25% (ok)) | No typing drill or WPM/accuracy scoring exists; Stopwatch is the only timing feature and Notes only counts words. | `app/ideas-study.js`, `app/ideas-study.css` (ported from the lab prototype) | `tests/round223-ideas-study-test.js` (84) |
| 2 | **Date calculator [📅]** | Great | 10% (under 25% (ok)) | No date difference or add-days calculator exists; only natural-language reminder due parsing and relative labels touch dates. | `app/ideas-study.js`, `app/ideas-study.css` (ported from the lab prototype) | `tests/round223-ideas-study-test.js` (84) |
| 3 | **Priority matrix [🎯]** | Good | 10% (under 25% (ok)) | Checklists have items, zones and due dates, but nothing sorts tasks into urgent/important quadrants. | `app/ideas-study.js`, `app/ideas-study.css` (ported from the lab prototype) | `tests/round223-ideas-study-test.js` (84) |
| 4 | **Quadratic solver [📈]** | Great | 8% (under 25% (ok)) | Calc evaluates arithmetic expressions but has no symbolic quadratic solver (roots, discriminant, vertex, complex roots). | `app/ideas-study.js`, `app/ideas-study.css` (ported from the lab prototype) | `tests/round223-ideas-study-test.js` (84) |
| 5 | **Bionic reading converter [👓]** | Good | 5% (under 25% (ok)) | Notes supports Markdown bold, but nothing bolds the first part of each word for bionic reading. | `app/ideas-study.js`, `app/ideas-study.css` (ported from the lab prototype) | `tests/round223-ideas-study-test.js` (84) |
| 6 | **Text diff checker [🔍]** | Good | 10% (under 25% (ok)) | No line-by-line text comparison exists; Notes version history restores versions without a diff and Backups restore preview only lists sections. | `app/ideas-study.js`, `app/ideas-study.css` (ported from the lab prototype) | `tests/round223-ideas-study-test.js` (84) |
| 7 | **Readability scorer [📖]** | Good | 15% (under 25% (ok)) | Notes shows word count and reading time and Study Text tools shows words, sentences and average sentence length, but no Flesch score or grade label exists. | `app/ideas-study.js`, `app/ideas-study.css` (ported from the lab prototype) | `tests/round223-ideas-study-test.js` (84) |

### Test files for the Good/Great additions

| Area | File | Checks |
|---|---|---|
| timer | `tests/round223-ideas-timer-test.js` | 101 |
| stopwatch | `tests/round223-ideas-stopwatch-test.js` | 54 |
| alarm | `tests/round223-ideas-alarm-test.js` | 51 |
| reminders | `tests/round223-ideas-reminders-test.js` | 79 |
| calc | `tests/round223-ideas-calc-test.js` | 142 |
| checklist | `tests/round223-ideas-checklist-test.js` | 187 |
| savedlists | `tests/round223-ideas-savedlists-test.js` | 67 |
| notes | `tests/round223-ideas-notes-test.js` | 82 |
| study | `tests/round223-ideas-study-test.js` | 84 |
| sound | `tests/round223-ideas-sound-test.js` | 87 |
| alerts | `tests/round223-ideas-alerts-test.js` | 87 |
| ui | `tests/round223-ideas-ui-test.js` | 65 |
| update | `tests/round223-ideas-update-test.js` | 67 |
| focus | `tests/round223-ideas-focus-test.js` | 66 |
| bar | `tests/round223-ideas-bar-test.js` | 101 |
| backups | `tests/round223-ideas-backups-test.js` | 87 |
| stats | `tests/round223-ideas-stats-test.js` | 69 |
| appwide | `tests/round223-ideas-appwide-test.js` | 79 |
| pack | `tests/round223-ideas-pack-test.js` | 31 |

`package.json` now runs all 19 new test files plus the 10 files that were already there. `npm test` runs 2,431 checks in total. The `pack` file checks the shared side-table pack used by every add-on.

### Electron bridges added for these ideas

`electron/preload.js` and `electron/main.js` gained the desktop bridges the add-ons ask for: tray tooltip text, window snap zones, bar top-edge peek, detached-module snap, quiet update install, save-text downloads (ics/json/csv), focus pause hotkey + tray item, screen lock/unlock holds, live dim preview, restore-full for detached windows, and a detached Timer hold while a timer runs. Not checked in this Linux VM: the real Electron window, tray menu, native snapping, the installer and Windows notifications.

## 3. Marked and listed, not added

| Area | Prototype | Verdict | Overlap | Status | Why and where it already lives |
|---|---|---|---|---|---|
| Prototype module: Flashcards (flashcards) | **Flashcards [🃏]** | Brilliant | ~100% (75% or more) | **Marked, not added** | Already in the app. The Study tab runs the real Flashcards module (`OH.MODULES`): card parsing and scheduling in `app/overhaul-core.js` (`parseFlashcards`, `flashcardSchedule`), UI in `app/overhaul-ui.js` (`buildFlashcards`). Adding the prototype would duplicate an existing module. |
| App-wide | **Deferred tab rendering (paint a tab on first open)** | Good | 10% (under 25%) | **Skipped after check** | Skipped after check. `init()` runs before the add-on scripts load, and each tab already paints when it first opens. Deferring the first paint would need a core `app.js` change for no visible gain. |

No Brilliant idea was skipped for overlap. The other 37 Brilliant ideas were below 75%.

### Good/Great prototypes not added because of overlap (25% or more)

These were tracked and checked, but were not added: 268 ideas at 25–49%, 37 ideas at 50–74% (double-checked), and 16 ideas + 11 lab modules at 75% or more (already in the app). The full register below lists each one with its overlap number, status and reason.

| Band | Ideas | Lab modules | Status |
|---|---:|---:|---|
| 25–49% | 268 | 1 | Not added (outside the under-25% add rule) |
| 50–74% | 37 | 0 | Double-checked, not added |
| 75% or more | 16 | 11 | Marked and listed, not added |

The 268 ideas at 25–49% are near-misses: the app already covers part of each idea. Examples: `Flexible duration typing` (25%), `One-tap start from a preset` (45%), `Snooze a reminder by 10 minutes from the row` (35%), and `Night volume cap` (25%). They stay listed in the full register so a later round can pick them up.

## 4. Double-check notes (50% or more overlap, Brilliant additions)

These items were checked twice before a decision:

1. **Corrupt state recovery keeps a copy and starts fresh (App-wide, 60%).** The 2.22 app already caught unreadable state JSON and started with defaults. That is about 60% of the idea. It was extended, not rebuilt: a dated copy of the bad file is kept (`overlay-state-v3-corrupt-YYYY-MM-DD.json`) and a warning bar (`#ovStateWarning`) tells the user what happened.
2. **Tree saved lists: tick nodes and raw materials (Saved lists, 50%).** The 2.22 clean-copy view already ticked plain checklist items. That is about half. The missing half was added: ticks for tree nodes and raw material rows (`raw:<name>` keys in `cleanDone`).
3. **Flashcards (Prototype module, ~100%).** Already built into the Study tab, so it is marked and listed here, not added again.

All other Brilliant ideas were 40% or lower. The highest were Pomodoro plan into timers (40%), bar presets with detached windows (40%), repeat rounds with breaks (35%), per-note history (35%), and the weighted-grade target calculator (35%).

For the Good/Great follow-up, every one of the 755 prototypes was checked against the working tree (2.22.0 plus the 37 Brilliant additions) before deciding. The per-row overlap, reason and evidence are in `triage/output-A.json` (Timer, Alarm, Stopwatch, Reminders), `output-B.json` (Calc, Checklist, Saved lists), `output-C.json` (Notes, Study, Sound, Tones), `output-D.json` (Alerts, UI, Update, Focus), `output-E.json` (Bar, Backups, Stats, App-wide), and `output-M.json` (lab modules).

## 5. Full register — every prototype in round 2.23

Status legend: **Added** = built in round 2.23 (section 1 for Brilliant, section 2 for Good/Great under 25%). **Marked, not added** = 75% or more overlap, so it is listed only. **Skipped after check** = under 25% overlap but not built (one idea). **Not added (25–49%)** and **Not added (50–74%)** = outside the add rule for this follow-up. **Not selected** = verdict below Good. Overlap is shown for every Great/Good prototype; Meh/Ok and Worse prototypes were not overlap-scored.

### Timer (idea prototypes: 50)

| # | Prototype | Verdict | Overlap | Status | Added details |
|---|---|---|---|---|---|
| 1 | Chain a follow-up timer when one ends | Brilliant | — | **Added** | Section 1 #3 · tested in `tests/round223-time-test.js` |
| 2 | Repeat rounds with a break between them | Brilliant | — | **Added** | Section 1 #4 · tested in `tests/round223-time-test.js` |
| 3 | Repeat until stopped (endless rounds) | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): Repeat rounds exist (1-20) with breaks; an endless mode needs a new flag. |
| 4 | Again button on a finished timer | Great | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-timer-test.js` (101) |
| 5 | Undo a deleted timer | Brilliant | — | **Added** | Section 1 #5 · tested in `tests/round223-time-test.js` |
| 6 | Pause all / Resume all timers | Great | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-timer-test.js` (101) |
| 7 | Snooze 5 min from a finished timer row | Great | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-timer-test.js` (101) |
| 8 | Show finish clock time on running timers ("ends 14:35") | Brilliant | — | **Added** | Section 1 #6 · tested in `tests/round223-time-test.js` |
| 9 | Overrun time on a missed timer ("+2:15 late") | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-timer-test.js` (101) |
| 10 | Relative "ended 12 min ago" label on old finished timers | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-timer-test.js` (101) |
| 11 | Natural-language timer capture ("timer 10 min for tea") | Brilliant | — | **Added** | Section 1 #7 · tested in `tests/round223-time-test.js` |
| 12 | Start a timer from a note line ("25m: revise chapter 3") | Great | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-timer-test.js` (101) |
| 13 | Flexible duration typing ("1h 30m", "90s", "1:30") | Great | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): Timer form has only H/M/S number boxes; parseNaturalTimer covers '1h 30m' but not seconds or colon forms. |
| 14 | Human duration preview under the H / M / S fields | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-timer-test.js` (101) |
| 15 | One-tap start from a preset (double-click) | Great | 45% | Not added (25–49%) | Outside the under-25% add rule (45% overlap): Single click already fills the preset duration; double-click to start is missing. |
| 16 | Custom "+N min" popover for a timer row | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): +1 and +5 buttons exist; no custom minutes popover. |
| 17 | Press-and-hold +5 to keep adding minutes | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): +5 adds once; no press-and-hold repeat. |
| 18 | Timer limit feedback ("12 / 12 timers", Start disabled) | Good | 50% | Not added (50–74%) | Double-checked, not added (50% overlap): The 12-timer cap, count and error message exist; the form does not show n/12 or disable Start. |
| 19 | Remember the last used note, urgency, sound and repeat | Good | 80% | **Marked, not added** (75%+) | Already in the app (80% overlap): State already keeps note, urgency, sound and repeat across reloads and new timers; only a Reset button is missing. |
| 20 | Esc clears the alert note field | Meh/Ok | — | Not selected | Verdict below Good. |
| 21 | Clear finished count ("Clear finished (2)") | Good | 55% | Not added (50–74%) | Double-checked, not added (55% overlap): Clear finished button exists; it lacks a count and disabled state. |
| 22 | Auto-remove finished timers after 30 minutes | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-timer-test.js` (101) |
| 23 | Timer history log (last 10 finished, "Start again") | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-timer-test.js` (101) |
| 24 | "Copy summary" text for a timer | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-timer-test.js` (101) |
| 25 | Export / import timer presets as a share code | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-timer-test.js` (101) |
| 26 | Drag to reorder timer presets | Good | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): Preset editor can edit/add/delete; no reorder. |
| 27 | Preset profiles (Study / Cooking / Work) | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-timer-test.js` (101) |
| 28 | Manual drag order for pinned timers | Good | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): Pinning exists; order is fixed (pinned first, then time left). |
| 29 | Keep ringing until dismissed (per timer) | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-timer-test.js` (101) |
| 30 | Sound preview button in the Options fold | Good | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): playMelody and sound pickers exist; no preview button in the row Options fold. |
| 31 | Tab badge shows the next timer time ("1 · 12:30") | Good | 40% | Not added (25–49%) | Outside the under-25% add rule (40% overlap): Timer tab badge shows running count only. |
| 32 | Tray tooltip shows the next timer | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-timer-test.js` (101) |
| 33 | Timer row shows the original duration ("of 25:00") | Meh/Ok | — | Not selected | Verdict below Good. |
| 34 | Ending-soon highlight under one minute | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-timer-test.js` (101) |
| 35 | Timer category colour dots | Meh/Ok | — | Not selected | Verdict below Good. |
| 36 | Bar chip shows the timer note ("Study · 12:30") | Good | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): Bar chip already shows Timer · time (and count); the note is not shown. |
| 37 | Start button preview ("Start 25:00 · Study") | Meh/Ok | — | Not selected | Verdict below Good. |
| 38 | Timer tab keyboard shortcuts (Enter starts, Esc clears) | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-timer-test.js` (101) |
| 39 | Auto-pause running timers when you are away | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-timer-test.js` (101) |
| 40 | Daily scheduled timer ("weekdays at 09:00 start 25 min") | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-timer-test.js` (101) |
| 41 | Undo a timer reset | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-timer-test.js` (101) |
| 42 | Stack identical running timers ("Study ×2") | Meh/Ok | — | Not selected | Verdict below Good. |
| 43 | Copy only the remaining time | Meh/Ok | — | Not selected | Verdict below Good. |
| 44 | Timer note suggestions from recent notes | Meh/Ok | — | Not selected | Verdict below Good. |
| 45 | Pinned group header ("Pinned (2)") | Meh/Ok | — | Not selected | Verdict below Good. |
| 46 | Progress percent label ("62% left") beside the bar | Good | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): Progress bar exists; no percent text. |
| 47 | Compact long-duration label ("~2 h") | Meh/Ok | — | Not selected | Verdict below Good. |
| 48 | Spoken timer name at finish (text-to-speech) | Worse | — | Not selected | Verdict below Good. |
| 49 | Confetti burst when a timer ends | Worse | — | Not selected | Verdict below Good. |
| 50 | Hold-to-confirm delete on timer rows | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-timer-test.js` (101) |

### Alarm (idea prototypes: 50)

| # | Prototype | Verdict | Overlap | Status | Added details |
|---|---|---|---|---|---|
| 1 | One-time alarm ("Once") | Great | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-alarm-test.js` (51) |
| 2 | Catch-up window: ring up to 3 minutes late | Brilliant | — | **Added** | Section 1 #8 · tested in `tests/round223-time-test.js` |
| 3 | Missed-alarm notice after sleep or shutdown | Great | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-alarm-test.js` (51) |
| 4 | Interval alarm ("every 2 h between 09:00 and 21:00") | Great | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-alarm-test.js` (51) |
| 5 | Skip next ring | Great | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-alarm-test.js` (51) |
| 6 | Edit an alarm time inline | Brilliant | — | **Added** | Section 1 #9 · tested in `tests/round223-time-test.js` |
| 7 | Edit an alarm name and note inline | Great | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): Name/note fields and caps exist in the add form; rows do not edit them inline. |
| 8 | Duplicate an alarm | Great | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-alarm-test.js` (51) |
| 9 | Undo a deleted alarm | Great | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-alarm-test.js` (51) |
| 10 | Hold-to-confirm delete on alarm rows | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-alarm-test.js` (51) |
| 11 | Pause all alarms until tomorrow | Great | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-alarm-test.js` (51) |
| 12 | Vacation pause: pause all alarms until a date | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-alarm-test.js` (51) |
| 13 | Day-off exceptions for an alarm | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-alarm-test.js` (51) |
| 14 | Fold paused alarms into a "Paused (3)" section | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-alarm-test.js` (51) |
| 15 | Sort alarms by next ring instead of time of day | Good | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): List is sorted by time of day; nextAlarmLabel computes each next ring. |
| 16 | Weekday shortcut buttons in the alarm form | Good | 45% | Not added (25–49%) | Outside the under-25% add rule (45% overlap): Seven day chips exist; the Mon–Fri / Weekend presets do not. |
| 17 | Every-other-week alarm repeat | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-alarm-test.js` (51) |
| 18 | End date: stop an alarm after a date | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-alarm-test.js` (51) |
| 19 | Batch add several times at once | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-alarm-test.js` (51) |
| 20 | Alarm quick-start presets | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-alarm-test.js` (51) |
| 21 | Human weekday summary ("Weekdays", "Mon, Wed, Fri") | Good | 45% | Not added (25–49%) | Outside the under-25% add rule (45% overlap): alarmDaysText already lists the chosen days ('Mon Wed Fri' / 'every day'); no Weekdays/Weekends shorthand. |
| 22 | Weekday letter badges on each alarm row | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): Rows show the selected weekdays as text; no letter badges. |
| 23 | Alarm list summary header ("2 active · next Mon 20:00") | Good | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): No list header; nextAlarmLabel exists per alarm. |
| 24 | Group alarms by Morning / Afternoon / Evening | Meh/Ok | — | Not selected | Verdict below Good. |
| 25 | Alarm count badge on the Alarm tab | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-alarm-test.js` (51) |
| 26 | Next alarm chip in the footer | Good | 40% | Not added (25–49%) | Outside the under-25% add rule (40% overlap): Footer already shows a Next chip (timers/reminders) and nextAlarmLabel exists; alarms are not included. |
| 27 | Test button on each alarm row | Great | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): Settings has a timer alert preview; no per-alarm test button. |
| 28 | Last rang time in the alarm row | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): lastFired is stored but not shown. |
| 29 | Ring history log (last 10 rings) | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-alarm-test.js` (51) |
| 30 | Dismiss streak per alarm ("kept 5 days") | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-alarm-test.js` (51) |
| 31 | Duplicate alarm warning with "Add anyway" | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-alarm-test.js` (51) |
| 32 | Alarm limit feedback ("50 / 50 alarms", Add disabled) | Good | 40% | Not added (25–49%) | Outside the under-25% add rule (40% overlap): The 50-alarm cap blocks adding with a message on submit; no visible count or disabled button. |
| 33 | Export alarms as JSON | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-alarm-test.js` (51) |
| 34 | Import alarms from CSV lines | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-alarm-test.js` (51) |
| 35 | Share alarm schedule as plain text | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-alarm-test.js` (51) |
| 36 | Per-alarm fade-in lead override | Good | 40% | Not added (25–49%) | Outside the under-25% add rule (40% overlap): Fade lead is a per-kind setting (alarm lead seconds); no per-alarm override. |
| 37 | Per-alarm volume override | Good | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): Volume comes from urgency gain; no per-alarm volume field. |
| 38 | Per-alarm ring length ("ring for 60 s") | Good | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): Alert sound length is a global setting; no per-alarm ring length. |
| 39 | Per-alarm default snooze length | Good | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): Alert card snooze presets exist; no per-alarm default snooze. |
| 40 | Override quiet hours for this alarm | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-alarm-test.js` (51) |
| 41 | Volume ramp: start soft and get louder | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-alarm-test.js` (51) |
| 42 | 12 h / 24 h display toggle for alarm times | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-alarm-test.js` (51) |
| 43 | Convert an alarm into a reminder | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-alarm-test.js` (51) |
| 44 | Alarm colour tags (Work / Health / Home) | Meh/Ok | — | Not selected | Verdict below Good. |
| 45 | Snooze 5 on the row for 10 min after it rings | Meh/Ok | — | Not selected | Verdict below Good. |
| 46 | Manual drag order for alarms | Meh/Ok | — | Not selected | Verdict below Good. |
| 47 | Sort enabled alarms before paused ones | Meh/Ok | — | Not selected | Verdict below Good. |
| 48 | Spoken alarm name with text-to-speech | Worse | — | Not selected | Verdict below Good. |
| 49 | Adaptive wake-up alarm (ring in light sleep) | Worse | — | Not selected | Verdict below Good. |
| 50 | Random alarm tone from a chosen set | Meh/Ok | — | Not selected | Verdict below Good. |

### Stopwatch (idea prototypes: 50)

| # | Prototype | Verdict | Overlap | Status | Added details |
|---|---|---|---|---|---|
| 1 | Show the lap split time in each lap row | Great | 50% | Not added (50–74%) | Double-checked, not added (50% overlap): Lap split is computed and included in Copy; lap rows show totals only. |
| 2 | Delta vs average on each lap ("+3.3 s") | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): lapSummary/lapStatsHtml show average; no per-lap delta. |
| 3 | Auto-lap every N minutes or seconds | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-stopwatch-test.js` (54) |
| 4 | Undo the last lap | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-stopwatch-test.js` (54) |
| 5 | Flag laps with a star for review | Meh/Ok | — | Not selected | Verdict below Good. |
| 6 | Undo a stopwatch reset | Brilliant | — | **Added** | Section 1 #10 · tested in `tests/round223-time-test.js` |
| 7 | Name a history run with a subject | Great | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-stopwatch-test.js` (54) |
| 8 | Delete one saved run without clearing all history | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-stopwatch-test.js` (54) |
| 9 | Reopen a saved run in the stopwatch | Meh/Ok | — | Not selected | Verdict below Good. |
| 10 | Expand a saved run to see its laps | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-stopwatch-test.js` (54) |
| 11 | Weekly total in the History header | Good | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): History has no header; Stats has a 7-day activity sparkline. |
| 12 | Average lap per saved run in History | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-stopwatch-test.js` (54) |
| 13 | Copy a saved run summary as text | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-stopwatch-test.js` (54) |
| 14 | Export stopwatch history as CSV | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-stopwatch-test.js` (54) |
| 15 | Merge duplicate runs when importing history | Meh/Ok | — | Not selected | Verdict below Good. |
| 16 | Current lap number and split on the readout | Good | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): Readout has state (RUNNING/PAUSED) and target label; no current lap/split line. |
| 17 | Target time with countdown ("2:15 left") | Brilliant | — | **Added** | Section 1 #11 · tested in `tests/round223-time-test.js` |
| 18 | Pace per lap against the target | Good | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): Total target exists; no per-lap target/pace. |
| 19 | Show or hide centiseconds | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-stopwatch-test.js` (54) |
| 20 | Alert when the target time is reached | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-stopwatch-test.js` (54) |
| 21 | Keyboard shortcuts on the Stopwatch tab | Great | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-stopwatch-test.js` (54) |
| 22 | Separate global hotkey for Lap | Great | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): One global start/stop hotkey exists with capture UI; no lap hotkey. |
| 23 | Long-press Reset to protect a run | Good | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): Reset saves the run and offers Undo; reset is immediate, not hold. |
| 24 | Lap button works when paused | Meh/Ok | — | Not selected | Verdict below Good. |
| 25 | 3-2-1 countdown before the stopwatch starts | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-stopwatch-test.js` (54) |
| 26 | New "hide the overlay" action when the stopwatch starts | Good | 55% | Not added (50–74%) | Double-checked, not added (55% overlap): onStart already offers nothing/minimize/click-through with restore on pause; hide is a new option. |
| 27 | First-use hint before click-through | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-stopwatch-test.js` (54) |
| 28 | Auto-stop after a set time | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-stopwatch-test.js` (54) |
| 29 | Auto-pause the stopwatch when you are away | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-stopwatch-test.js` (54) |
| 30 | Search saved runs | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-stopwatch-test.js` (54) |
| 31 | Start a stopwatch from a note | Great | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-stopwatch-test.js` (54) |
| 32 | Log a run to a subject for the Study time log | Great | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-stopwatch-test.js` (54) |
| 33 | Turn elapsed time into a timer for the same duration | Meh/Ok | — | Not selected | Verdict below Good. |
| 34 | Stopwatch chip in the title bar while running | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-stopwatch-test.js` (54) |
| 35 | Window title shows the stopwatch while running | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-stopwatch-test.js` (54) |
| 36 | Lap table sorted fastest first | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-stopwatch-test.js` (54) |
| 37 | Copy laps as CSV | Good | 40% | Not added (25–49%) | Outside the under-25% add rule (40% overlap): Copy laps exists as aligned text; CSV format is new. |
| 38 | Lap consistency score ("steady ±0.8 s") | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-stopwatch-test.js` (54) |
| 39 | Rolling average of the last 3 laps | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-stopwatch-test.js` (54) |
| 40 | Change vs previous lap ("−1.2 s") | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-stopwatch-test.js` (54) |
| 41 | Stopwatch presets ("5-min drill") | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-stopwatch-test.js` (54) |
| 42 | Save a run as a goal template | Meh/Ok | — | Not selected | Verdict below Good. |
| 43 | Readout colour theme (theme / accent / warm) | Meh/Ok | — | Not selected | Verdict below Good. |
| 44 | Bigger distraction-free stopwatch view | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-stopwatch-test.js` (54) |
| 45 | Add a note to a lap ("lap 3: felt fast") | Meh/Ok | — | Not selected | Verdict below Good. |
| 46 | Beep at each whole minute | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-stopwatch-test.js` (54) |
| 47 | 12 h / 24 h time format for History | Meh/Ok | — | Not selected | Verdict below Good. |
| 48 | Send a run to Notes as a Markdown table | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-stopwatch-test.js` (54) |
| 49 | Spoken lap time at each Lap press | Worse | — | Not selected | Verdict below Good. |
| 50 | Keep the stopwatch counting while the app is closed | Worse | — | Not selected | Verdict below Good. |

### Reminders (idea prototypes: 50)

| # | Prototype | Verdict | Overlap | Status | Added details |
|---|---|---|---|---|---|
| 1 | Snooze a reminder by 10 minutes from the row | Great | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): Snooze exists on the alert card/ring (5/15 chips) for fired reminders; no row button or 10-min chip. |
| 2 | "Tomorrow 9:00" snooze chip for overdue reminders | Great | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-reminders-test.js` (79) |
| 3 | Skip one occurrence of a repeating reminder | Great | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-reminders-test.js` (79) |
| 4 | Done on a repeating reminder rolls to the next date | Great | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): computeNext exists and repeats advance when they fire, but marking Done keeps the reminder done. |
| 5 | Undo a deleted reminder for 10 seconds | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-reminders-test.js` (79) |
| 6 | Repeat every N days (every 3 days) | Great | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-reminders-test.js` (79) |
| 7 | Repeat every N weeks on the same weekday | Meh/Ok | — | Not selected | Verdict below Good. |
| 8 | Yearly repeat for birthdays | Great | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-reminders-test.js` (79) |
| 9 | Repeat until an end date | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-reminders-test.js` (79) |
| 10 | Several times per day in one reminder (09:00, 21:00) | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-reminders-test.js` (79) |
| 11 | Explicit "last day of the month" repeat | Good | 60% | Not added (50–74%) | Double-checked, not added (60% overlap): Monthly repeat already clamps to the last day when the start day is 29-31; no explicit last-day type. |
| 12 | First Monday of each month repeat | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-reminders-test.js` (79) |
| 13 | Remaining-occurrence count ("8 left") | Meh/Ok | — | Not selected | Verdict below Good. |
| 14 | Pause all repeats for 7 days | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-reminders-test.js` (79) |
| 15 | Natural-language date input ("tomorrow 9am", "fri 18:00") | Brilliant | — | **Added** | Section 1 #12 · tested in `tests/round223-time-test.js` |
| 16 | Quick due chips: Later today, Tonight, Tomorrow 9:00, Mon 9:00 | Great | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-reminders-test.js` (79) |
| 17 | Default due time = the next full hour | Meh/Ok | — | Not selected | Verdict below Good. |
| 18 | Inline edit reminder text with the 120-character cap | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-reminders-test.js` (79) |
| 19 | Edit due or repeat and recompute the next due | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-reminders-test.js` (79) |
| 20 | Duplicate reminder ("Copy") | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-reminders-test.js` (79) |
| 21 | Paste several reminders at once ("Pay rent \| 2026-12-31 09:00 \| monthly") | Brilliant | — | **Added** | Section 1 #13 · tested in `tests/round223-time-test.js` |
| 22 | Warn when the same reminder is already added | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-reminders-test.js` (79) |
| 23 | Hashtags in reminder text become tags (#study #money) | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-reminders-test.js` (79) |
| 24 | Reminder templates ("Pay rent on the 1st", "Water plants every 3 days") | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-reminders-test.js` (79) |
| 25 | "remind: pay rent tomorrow 9am" from the command palette | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-reminders-test.js` (79) |
| 26 | Search reminders by repeat or date word, not only the title | Good | 80% | **Marked, not added** (75%+) | Already in the app (80% overlap): The reminders filter already searches the meta line, which includes the repeat text and the due date label. |
| 27 | Group rows as Overdue / Today / Tomorrow / Later / Done | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): Rows are sorted by due with an overdue style; no group headings. |
| 28 | Fold Done rows into a "Done · 3" section | Good | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): Done rows are sorted to the bottom but not folded. |
| 29 | Sort reminders by next due, A–Z, or newest | Good | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): Only next-due order exists. |
| 30 | Pin reminders to the top | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-reminders-test.js` (79) |
| 31 | Header summary "3 active · 1 overdue · next in 1h" | Good | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): dueReminderCount and nextEventLabel helpers exist; no reminder header. |
| 32 | "Overdue by 2 days" age label in the row | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): Overdue rows show 'Overdue · date', not the age. |
| 33 | Weekday mini-map (S M T W T F S) on custom repeat rows | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-reminders-test.js` (79) |
| 34 | Next-occurrence preview while adding ("Next: Thu, Dec 24, 09:00") | Good | 40% | Not added (25–49%) | Outside the under-25% add rule (40% overlap): Typing a natural date shows 'Due …' hint; no preview of the repeat's next occurrence. |
| 35 | "Today" filter chip next to reminder search | Meh/Ok | — | Not selected | Verdict below Good. |
| 36 | Friendly due label "Fri, Dec 25 · 09:00" | Good | 75% | **Marked, not added** (75%+) | Already in the app (75% overlap): dueLabel already writes friendly labels ('today 18:00', 'tomorrow 9:00', 'Fri, Dec 25, 9:00 AM'). |
| 37 | Heads-up alert 10 minutes before a reminder | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-reminders-test.js` (79) |
| 38 | Red urgent reminders break through quiet hours | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-reminders-test.js` (79) |
| 39 | Daily digest reminder ("Today: 3 reminders") at a chosen hour | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-reminders-test.js` (79) |
| 40 | One missed-reminders summary after sleep or launch | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-reminders-test.js` (79) |
| 41 | Quiet reminder flag (badge only, no sound) | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-reminders-test.js` (79) |
| 42 | Custom snooze length per reminder in Options | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-reminders-test.js` (79) |
| 43 | Alert tag adds repeat and next date ("Reminder · Monthly") | Worse | — | Not selected | Verdict below Good. |
| 44 | Delivery "at next app start" option | Worse | — | Not selected | Verdict below Good. |
| 45 | Per-reminder "show even while away" override | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-reminders-test.js` (79) |
| 46 | Export reminders as an .ics calendar file | Great | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-reminders-test.js` (79) |
| 47 | Import reminders from an .ics file | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-reminders-test.js` (79) |
| 48 | Convert a reminder into a note | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-reminders-test.js` (79) |
| 49 | Palette search finds reminders and opens the filtered list | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-reminders-test.js` (79) |
| 50 | Mini month calendar marks days with reminders | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): A month calendar exists in the custom-repeat picker (chooses days, no reminder marks); reminderDayBadges are text labels. |

### Calc (idea prototypes: 50)

| # | Prototype | Verdict | Overlap | Status | Added details |
|---|---|---|---|---|---|
| 1 | Ans holds the last answer for chained sums | Brilliant | — | **Added** | Section 1 #14 · tested in `tests/round223-tools-test.js` |
| 2 | Undo the last sheet action, not only Clear | Great | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): Only Clear saves an undo snapshot; add, edit, remove and duplicate do not. |
| 3 | Search lines on the current sheet | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-calc-test.js` (142) |
| 4 | Copy the sheet as CSV (expr,value,note) | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-calc-test.js` (142) |
| 5 | Send the sheet to Notes as a Markdown table | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-calc-test.js` (142) |
| 6 | Percent change: pctchange(80, 100) -> +25% | Great | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-calc-test.js` (142) |
| 7 | Tip split: tip(42.50, 15, 3) -> tip, total, each | Great | 0% | **Added** | Section 2 · overlap 0% · tested in `tests/round223-ideas-calc-test.js` (142) |
| 8 | Unit price compare: 3 for 5 vs 5 for 8 | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-calc-test.js` (142) |
| 9 | Days between two dates: daysbetween(2026-12-21, 2027-01-01) | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-calc-test.js` (142) |
| 10 | Time sum: 2h 30m + 45m -> 3h 15m | Good | 0% | **Added** | Section 2 · overlap 0% · tested in `tests/round223-ideas-calc-test.js` (142) |
| 11 | Fraction display toggle: 0.75 shows 3/4 | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-calc-test.js` (142) |
| 12 | Rounding selector for the shown answer (2 / 4 / 6 dp) | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-calc-test.js` (142) |
| 13 | Simplify a fraction: simplify(12/18) -> 2/3 | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-calc-test.js` (142) |
| 14 | Ratio simplifier: ratio(10, 15) -> 2:3 | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-calc-test.js` (142) |
| 15 | Words under big answers ("1.23 million") | Meh/Ok | — | Not selected | Verdict below Good. |
| 16 | Prime factorization: factor(360) -> 2^3 × 3^2 × 5 | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-calc-test.js` (142) |
| 17 | One-line stats: stats(2,4,4,5,9) -> mean, median, mode, range | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): avg, median and mode exist as separate functions; there is no combined stats() line with range. |
| 18 | Round to a step: nearest(25, 47) -> 50 | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-calc-test.js` (142) |
| 19 | Paste numbers to sum: 12, 8, 4.5 -> 24.5 | Great | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): Multi-line paste already previews lines, but each line is treated as an expression, not summed as numbers. |
| 20 | Copy one note total from the Totals list | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-calc-test.js` (142) |
| 21 | Variable cycle detection: a = b+1, b = a+1 | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-calc-test.js` (142) |
| 22 | Typing @ lists variable names for insertion | Good | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): Autocomplete already suggests function names and each variable has a + insert button, but @ does not list variables. |
| 23 | Save named build plans (cost picks + count) | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-calc-test.js` (142) |
| 24 | Build plan: quantity per cost (2× a per building) | Good | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): A build plan already exists with cost picks, building count and totals, but no quantity per cost. |
| 25 | Build plan +10 / −10 buttons | Meh/Ok | — | Not selected | Verdict below Good. |
| 26 | Build plan CSV export (cost, unit, total) | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-calc-test.js` (142) |
| 27 | Copy the build plan as plain text | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-calc-test.js` (142) |
| 28 | Enchant: books needed for N target books | Good | 60% | Not added (50–74%) | Double-checked, not added (60% overlap): The enchant calculator already computes books for a target level and how many targets owned books make; it lacks an N-targets input. |
| 29 | Stack: free slots left in whole stacks | Good | 45% | Not added (25–49%) | Outside the under-25% add rule (45% overlap): The stack calculator already shows full stacks plus remainder; free slots are not shown. |
| 30 | Stack: stacks needed including the partial one | Meh/Ok | — | Not selected | Verdict below Good. |
| 31 | Enchant reverse ladder: what 20 level-1 books make | Good | 90% | **Marked, not added** (75%+) | Already in the app (90% overlap): Already done: the Excess ladder shows what owned books make by level (for example 20 level-1 books give 1 x L5 and 1 x L3). |
| 32 | Base converter: bit count and nibble grouping | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-calc-test.js` (142) |
| 33 | Sound effect on every Calc key press | Worse | — | Not selected | Verdict below Good. |
| 34 | Base converter error names the bad digit | Good | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): Bad digits are rejected, but the error says only 'does not fit base N' and does not name the digit. |
| 35 | Accept the π symbol typed or pasted | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-calc-test.js` (142) |
| 36 | Auto-close brackets when typing "(" | Great | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-calc-test.js` (142) |
| 37 | Error hint points at the problem ("Unexpected ) at position 4") | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-calc-test.js` (142) |
| 38 | Excel-style leading or trailing "=" accepted | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-calc-test.js` (142) |
| 39 | Mixed fraction answer ("1 1/4") in fraction mode | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-calc-test.js` (142) |
| 40 | Plot every formula in a side graph | Worse | — | Not selected | Verdict below Good. |
| 41 | Simple mode mini history strip (last 5 answers) | Good | 55% | Not added (50–74%) | Double-checked, not added (55% overlap): A collapsible History tape already keeps up to 40 past lines for both modes and lets you reuse them; it is not a 5-answer mini strip in Simple mode. |
| 42 | Tap a past simple line to reuse it | Good | 85% | **Marked, not added** (75%+) | Already in the app (85% overlap): Already done: every History tape row is a button that puts that past expression back into the input. |
| 43 | Note autocomplete from existing note labels | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-calc-test.js` (142) |
| 44 | Live note total preview while typing the note | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-calc-test.js` (142) |
| 45 | Confirm before deleting a saved sheet with 5+ lines | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-calc-test.js` (142) |
| 46 | Recent expressions in suggestions | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): Suggestions cover function names only; recent expressions live separately in the History tape. |
| 47 | Paste CSV lines into the sheet ("Pipes, 12") | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): Multi-line paste previews expression lines, but it does not parse 'label, value' CSV rows. |
| 48 | Copy answer with its expression ("25*4 = 100") | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-calc-test.js` (142) |
| 49 | PIN-lock a saved sheet | Worse | — | Not selected | Verdict below Good. |
| 50 | Saved-sheet search includes line text, not only names | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-calc-test.js` (142) |

### Checklist (idea prototypes: 50)

| # | Prototype | Verdict | Overlap | Status | Added details |
|---|---|---|---|---|---|
| 1 | High-priority flag on items, sorted High first | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-checklist-test.js` (187) |
| 2 | Per-item note under an item (200 chars) | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-checklist-test.js` (187) |
| 3 | Quantity on simple items ("2x Milk") | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-checklist-test.js` (187) |
| 4 | Quick due chips: Today, Tomorrow, +1 week, Clear | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-checklist-test.js` (187) |
| 5 | "2 overdue" count in the header and tab badge | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): Each item shows an Overdue badge, but there is no overdue count in the list header or a Checklist tab badge. |
| 6 | Fold done items to the bottom ("Completed · 3") | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-checklist-test.js` (187) |
| 7 | Sort items by due date (undated last) | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-checklist-test.js` (187) |
| 8 | Move overdue items to the top | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-checklist-test.js` (187) |
| 9 | Search inside the open list (item filter) | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-checklist-test.js` (187) |
| 10 | "Hide done" toggle in the open list | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-checklist-test.js` (187) |
| 11 | One-level sub-items under a checklist item | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-checklist-test.js` (187) |
| 12 | Due date with a time ("Today 18:00") | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-checklist-test.js` (187) |
| 13 | Unlimited nested sub-items in simple checklists | Worse | — | Not selected | Verdict below Good. |
| 14 | Link a checklist item to a note | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-checklist-test.js` (187) |
| 15 | Bulk select items (tick or delete several) | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-checklist-test.js` (187) |
| 16 | "Remind me at due" turns a due item into a reminder | Great | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-checklist-test.js` (187) |
| 17 | Save the current list as a custom template | Good | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): Four fixed templates exist and lists can be saved as copies, but no list can be saved as a custom template. |
| 18 | Template preview shows item counts before creating | Meh/Ok | — | Not selected | Verdict below Good. |
| 19 | Import Markdown checkboxes (- [ ] / - [x]) into a new list | Great | 40% | Not added (25–49%) | Outside the under-25% add rule (40% overlap): Paste several items already strips bullet marks and adds lines, but it ignores '[x]' done state and adds to the open list only. |
| 20 | "Roll over unfinished items" into a new list | Brilliant | — | **Added** | Section 1 #15 · tested in `tests/round223-tools-test.js` |
| 21 | Merge another list into the open one (skip duplicates) | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): bulk-add dedupes pasted lines and restock merges saved items with dedupe, but there is no list-to-list merge. |
| 22 | Export the list as CSV (text, zone, done, due) | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-checklist-test.js` (187) |
| 23 | Export as plain text with ☐ / ☑ boxes | Good | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): Copy Markdown already exports the same items with [ ] / [x] boxes, in Markdown form. |
| 24 | Export all lists as one Markdown document | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): Copy Markdown covers only the open list; there is no all-lists document export. |
| 25 | Archive a list instead of deleting it | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-checklist-test.js` (187) |
| 26 | Trash and restore for a deleted list | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-checklist-test.js` (187) |
| 27 | Progress bar in the Saved lists clean view | Good | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): The clean view shows 'x/y done' text and the editor has a meter, but the clean view has no progress bar. |
| 28 | Hide ticked items in the Saved lists clean view | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-checklist-test.js` (187) |
| 29 | Rename a saved list | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-checklist-test.js` (187) |
| 30 | "Update saved copy" from the open list | Good | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): Save to saved lists always makes a new snapshot with a copy name; updating the existing snapshot is not possible. |
| 31 | Compare a saved list with the open list | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-checklist-test.js` (187) |
| 32 | Star a saved list to keep it on top | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-checklist-test.js` (187) |
| 33 | Fold zones in the Saved lists clean view | Good | 40% | Not added (25–49%) | Outside the under-25% add rule (40% overlap): The clean view already hides items of a zone whose saved fold is true, but it has no fold button to change it there. |
| 34 | Copy saved-list progress as text ("4 of 9 done") | Meh/Ok | — | Not selected | Verdict below Good. |
| 35 | Sort saved lists by name or by most complete | Meh/Ok | — | Not selected | Verdict below Good. |
| 36 | Tree: fold all / expand all nodes | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): Tree nodes fold one at a time and simple zones have Fold all/Expand all; trees have no bulk fold. |
| 37 | Tree: duplicate a branch with its ingredients | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-checklist-test.js` (187) |
| 38 | Tree: search nodes by name | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-checklist-test.js` (187) |
| 39 | Tree: raw materials gathered progress ("1 of 2") | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): Raw materials can be ticked, but there is no gathered count or percentage. |
| 40 | Tree: raw material prices and total cost | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-checklist-test.js` (187) |
| 41 | "Send raw materials to a simple checklist" | Great | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-checklist-test.js` (187) |
| 42 | "Send the checklist to Notes as Markdown" | Great | 60% | Not added (50–74%) | Double-checked, not added (60% overlap): Copy Markdown already turns the checklist into Markdown, but it goes to the clipboard instead of a new note. |
| 43 | Sum numbers in ticked items with Calc | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-checklist-test.js` (187) |
| 44 | Create reminders for items due today | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-checklist-test.js` (187) |
| 45 | List tags (#camping) with filter chips | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-checklist-test.js` (187) |
| 46 | "Mark all done" with one undo | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-checklist-test.js` (187) |
| 47 | Ticking an item deletes it right away | Worse | — | Not selected | Verdict below Good. |
| 48 | "Delete all done items" button | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-checklist-test.js` (187) |
| 49 | Weekly auto-reset for a repeating list | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): Ticks auto-clear when every item is done, but there is no date-based weekly reset or lastReset field. |
| 50 | Share a list as a link that carries its text | Worse | — | Not selected | Verdict below Good. |

### Saved lists (idea prototypes: 50)

| # | Prototype | Verdict | Overlap | Status | Added details |
|---|---|---|---|---|---|
| 1 | Search saved lists by name or title | Great | 95% | **Marked, not added** (75%+) | Already in the app (95% overlap): Already done: #filterSaved filters saved lists by title, header, note and item text via savedListSearch. |
| 2 | Sort saved lists by name, progress or newest | Good | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): Newest-first order exists by default (saved.unshift) and a search filter exists, but there are no name/progress/newest sort controls. |
| 3 | Progress bar and percentage on each saved list row | Great | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): Each saved row already shows done/total text; there is no bar or percentage on the row. |
| 4 | Filter saved lists by state (Not started / In progress / Done) | Good | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): A search filter and progress counts exist, but there is no state filter. |
| 5 | Pin a saved list to the top | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-savedlists-test.js` (67) |
| 6 | Folders or groups for saved lists | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-savedlists-test.js` (67) |
| 7 | Rename a saved list without touching its contents | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-savedlists-test.js` (67) |
| 8 | Duplicate a saved list snapshot | Meh/Ok | — | Not selected | Verdict below Good. |
| 9 | Recently opened saved lists section | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-savedlists-test.js` (67) |
| 10 | Drag saved list rows to reorder them | Meh/Ok | — | Not selected | Verdict below Good. |
| 11 | Zone-level progress in the saved clean view | Good | 90% | **Marked, not added** (75%+) | Already in the app (90% overlap): Already done: the clean view shows done/total in every zone header. |
| 12 | Tick a whole zone at once in the saved view | Great | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-savedlists-test.js` (67) |
| 13 | Hide ticked items toggle in the clean view | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-savedlists-test.js` (67) |
| 14 | Tree saved lists: tick nodes and raw materials | Brilliant | — | **Added** | Section 1 #16 · tested in `tests/round223-tools-test.js` |
| 15 | Clear ticks for one zone only | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-savedlists-test.js` (67) |
| 16 | All-done banner with the final total | Good | 40% | Not added (25–49%) | Outside the under-25% add rule (40% overlap): The clean header already shows the final total ('x/y done'); there is no special all-done banner. |
| 17 | Jump to the next unchecked item | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-savedlists-test.js` (67) |
| 18 | Keyboard tick navigation in the clean view | Great | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-savedlists-test.js` (67) |
| 19 | Tick toast with the number left | Meh/Ok | — | Not selected | Verdict below Good. |
| 20 | Undo the last clean-view tick | Great | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-savedlists-test.js` (67) |
| 21 | Export one saved list as Markdown with its ticks | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): checklistMarkdown exists but exports the snapshot saved done state, not clean ticks, and the clean view has no export button. |
| 22 | Export all saved lists as one JSON file | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-savedlists-test.js` (67) |
| 23 | Import saved lists from JSON with validation | Great | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): Whole-state restore imports saved lists and normalizeCheck validates them; there is no saved-lists-only import. |
| 24 | Copy just the unchecked item names | Great | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-savedlists-test.js` (67) |
| 25 | CSV of saved list tick states | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-savedlists-test.js` (67) |
| 26 | New checklist from a saved list keeps due dates | Great | 65% | Not added (50–74%) | Double-checked, not added (65% overlap): New checklist from a copy already exists, but it deliberately clears due dates; keeping due is the missing part. |
| 27 | Add unchecked saved items back to the checklist (restock) | Brilliant | — | **Added** | Section 1 #17 · tested in `tests/round223-tools-test.js` |
| 28 | Send a saved list to Notes as a Markdown block | Good | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): checklistMarkdown can render a list and Notes can create notes, but the saved view has no send-to-Notes action. |
| 29 | Merge two saved lists with duplicate items removed | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-savedlists-test.js` (67) |
| 30 | Compare two saved lists (item diff) | Meh/Ok | — | Not selected | Verdict below Good. |
| 31 | Saved date and source shown on each saved list | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-savedlists-test.js` (67) |
| 32 | Lock a saved list against Clear all ticks and Delete | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-savedlists-test.js` (67) |
| 33 | Undo bar after deleting a saved list | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-savedlists-test.js` (67) |
| 34 | Confirm before Clear all ticks | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-savedlists-test.js` (67) |
| 35 | Duplicate-name warning when saving a copy | Meh/Ok | — | Not selected | Verdict below Good. |
| 36 | Session note on a saved list ("Trip 2026") | Meh/Ok | — | Not selected | Verdict below Good. |
| 37 | Target date with days-left chip on saved lists | Great | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-savedlists-test.js` (67) |
| 38 | Next list button when a saved list is finished | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-savedlists-test.js` (67) |
| 39 | Text size A- / A+ for the clean view | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): One global font scale slider exists in UI settings; there are no per-clean-view A-/A+ controls. |
| 40 | Refresh a saved snapshot and keep the current ticks | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): Save and New checklist from a copy exist, but there is no refresh-in-place that keeps current clean ticks. |
| 41 | Saved lists count on the tab and bar | Meh/Ok | — | Not selected | Verdict below Good. |
| 42 | Most-used saved list in Stats | Meh/Ok | — | Not selected | Verdict below Good. |
| 43 | Delete all finished saved lists in one click | Meh/Ok | — | Not selected | Verdict below Good. |
| 44 | Open a saved list from the command palette | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-savedlists-test.js` (67) |
| 45 | Tick saved items from a detached module window | Good | 90% | **Marked, not added** (75%+) | Already in the app (90% overlap): Already done: Saved lists is a detachable module window and its clean ticks already sync through the module action channel. |
| 46 | Save a saved list as a custom template | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-savedlists-test.js` (67) |
| 47 | Reset ticks for every saved list at once | Worse | — | Not selected | Verdict below Good. |
| 48 | Auto-delete saved lists after 30 days | Worse | — | Not selected | Verdict below Good. |
| 49 | Search items inside the open saved list | Good | 45% | Not added (25–49%) | Outside the under-25% add rule (45% overlap): The Saved lists search box already matches item text to narrow lists, but it does not filter rows inside the open list. |
| 50 | Share a saved list as a compact code | Meh/Ok | — | Not selected | Verdict below Good. |

### Notes (idea prototypes: 50)

| # | Prototype | Verdict | Overlap | Status | Added details |
|---|---|---|---|---|---|
| 1 | Paste as plain text (Ctrl+Shift+V) | Great | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-notes-test.js` (82) |
| 2 | New note from clipboard text button | Great | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-notes-test.js` (82) |
| 3 | Saved "just now" indicator in the editor meta | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): The meta flashes "Saved" for 1.4 s and shows Edited date, but no relative "saved N s ago" age. |
| 4 | Snippet expansion: ;date, ;time, ;today | Meh/Ok | — | Not selected | Verdict below Good. |
| 5 | Daily note button (open or create today's note) | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-notes-test.js` (82) |
| 6 | Search operator tag:boss | Brilliant | — | **Added** | Section 1 #18 · tested in `tests/round223-notes-test.js` |
| 7 | Search operator folder:guides includes subfolders | Great | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-notes-test.js` (82) |
| 8 | Search operators is:pinned and is:locked | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-notes-test.js` (82) |
| 9 | Tag chip row above the note cards | Great | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-notes-test.js` (82) |
| 10 | Rename a tag across all notes | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-notes-test.js` (82) |
| 11 | Heading outline panel in Big view | Brilliant | — | **Added** | Section 1 #19 · tested in `tests/round223-notes-test.js` |
| 12 | Insert a table-of-contents block button | Great | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-notes-test.js` (82) |
| 13 | Readability score in the editor meta | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-notes-test.js` (82) |
| 14 | Top words in the open note | Meh/Ok | — | Not selected | Verdict below Good. |
| 15 | Reading time left from the cursor position | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): Whole-note reading time is shown; reading time left after the cursor is missing. |
| 16 | Link checker lists broken wiki links | Brilliant | — | **Added** | Section 1 #20 · tested in `tests/round223-notes-test.js` |
| 17 | Backlink context snippets | Great | 50% | Not added (50–74%) | Double-checked, not added (50% overlap): The "Linked from" modal lists notes that link here but shows titles only, with no context snippet. |
| 18 | Copy note link button ([[Title]]) | Great | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-notes-test.js` (82) |
| 19 | Note aliases for wiki links | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-notes-test.js` (82) |
| 20 | Orphan notes list (no links in or out) | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-notes-test.js` (82) |
| 21 | Numeric column totals for Markdown tables | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-notes-test.js` (82) |
| 22 | Sort Markdown table rows A-Z by column | Meh/Ok | — | Not selected | Verdict below Good. |
| 23 | Column alignment buttons rewrite the :---: row | Good | 40% | Not added (25–49%) | Outside the under-25% add rule (40% overlap): The renderer already applies left/center/right styles from the separator row, but the table dialog has no alignment buttons. |
| 24 | Auto-numbered headings (1, 1.1, 1.2) | Meh/Ok | — | Not selected | Verdict below Good. |
| 25 | Copy block as Markdown from the hover bar | Good | 60% | Not added (50–74%) | Double-checked, not added (60% overlap): Rendered text chunks already have a "⧉ Markdown" copy button; only a whole-block hover-bar copy is missing. |
| 26 | YAML front matter option on Markdown export | Great | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-notes-test.js` (82) |
| 27 | Export one note as a JSON file (blocks kept) | Great | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-notes-test.js` (82) |
| 28 | Import Markdown text as a new note | Great | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-notes-test.js` (82) |
| 29 | Append a Linked from backlink list to Markdown export | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-notes-test.js` (82) |
| 30 | Export reminder after 7 days without an export | Meh/Ok | — | Not selected | Verdict below Good. |
| 31 | Image width preset chips (25 / 50 / 100%) | Good | 55% | Not added (50–74%) | Double-checked, not added (55% overlap): Image blocks already resize by drag from 10 to 100%; only quick preset chips are missing. |
| 32 | Total image size per note in the editor meta | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-notes-test.js` (82) |
| 33 | Missing image placeholder with a Find file button | Good | 45% | Not added (25–49%) | Outside the under-25% add rule (45% overlap): A missing image already shows "Image file is missing."; only the Find file button is missing. |
| 34 | Click an image to zoom (lightbox) | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-notes-test.js` (82) |
| 35 | Keyboard reorder blocks: Alt+Up / Alt+Down | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): Blocks reorder by hover arrows and drag; no keyboard shortcut moves whole blocks (Alt+Arrow only moves caret lines in a text box). |
| 36 | Folder page sort: Title / Updated / Created | Good | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): The folder page uses default order and the card list has a Recent/A-Z toggle; the folder page has no sort control. |
| 37 | Reading time total for a folder | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): The folder page shows note counts only; notes show word count and reading time. |
| 38 | Bulk move selected notes to a folder | Great | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-notes-test.js` (82) |
| 39 | Merge one note into another | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-notes-test.js` (82) |
| 40 | Split a note at the cursor into a new note | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-notes-test.js` (82) |
| 41 | Create a reminder from the open note | Brilliant | — | **Added** | Section 1 #21 · tested in `tests/round223-notes-test.js` |
| 42 | Send note checklist lines to Checklist | Brilliant | — | **Added** | Section 1 #22 · tested in `tests/round223-notes-test.js` |
| 43 | Review date tag (review: 2026-12-24) with due count | Meh/Ok | — | Not selected | Verdict below Good. |
| 44 | Reading progress bar in Big view | Meh/Ok | — | Not selected | Verdict below Good. |
| 45 | Per-note version history (keep the last 5) | Brilliant | — | **Added** | Section 1 #23 · tested in `tests/round223-notes-test.js` |
| 46 | Duplicate-note finder panel | Great | 75% | **Marked, not added** (75%+) | Already in the app (75% overlap): The Data health dialog already finds and lists exact duplicate note groups with Open buttons. |
| 47 | Smart folders / saved searches | Great | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-notes-test.js` (82) |
| 48 | Link preview cards for web links (fetch title and image) | Worse | — | Not selected | Verdict below Good. |
| 49 | AI summary button for the open note | Worse | — | Not selected | Verdict below Good. |
| 50 | Live spell-check underlines in the editor | Worse | — | Not selected | Verdict below Good. |

### Study (idea prototypes: 50)

| # | Prototype | Verdict | Overlap | Status | Added details |
|---|---|---|---|---|---|
| 1 | Save a flashcard deck to Notes as a Markdown list | Great | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-study-test.js` (84) |
| 2 | Reverse a flashcard deck (swap front and back) | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-study-test.js` (84) |
| 3 | Shuffle a flashcard deck with a repeatable seed | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-study-test.js` (84) |
| 4 | Warn when a deck is cut at the 300-card limit | Great | 40% | Not added (25–49%) | Outside the under-25% add rule (40% overlap): parseFlashcards caps at 300 and reports malformed skipped lines, but does not say how many cards were dropped past 300. |
| 5 | Import flashcards from CSV (quoted fields, comma safe) | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-study-test.js` (84) |
| 6 | Keep the last deck between app restarts | Great | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-study-test.js` (84) |
| 7 | Re-queue "Again" cards at the end of the same deck run | Great | 45% | Not added (25–49%) | Outside the under-25% add rule (45% overlap): Again already exists but repeats the same card at once (schedule index unchanged) instead of moving it to the end of the run. |
| 8 | Deck summary with counts per rating at the end | Good | 50% | Not added (50–74%) | Double-checked, not added (50% overlap): The finished screen already shows Reviewed N times and N cards marked again; Hard/Good/Easy counts are missing. |
| 9 | Deck progress bar and card counter | Good | 50% | Not added (50–74%) | Double-checked, not added (50% overlap): A "Card X of N" counter is already shown; the progress bar and percent are missing. |
| 10 | Keyboard shortcuts for flashcards (Space, 1-4) | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-study-test.js` (84) |
| 11 | Turn a Pomodoro plan into timers | Brilliant | — | **Added** | Section 1 #24 · tested in `tests/round223-shell-test.js` |
| 12 | Long break after the last cycle | Great | 40% | Not added (25–49%) | Outside the under-25% add rule (40% overlap): The planner makes focus blocks and short breaks only; there is no long-break option. |
| 13 | Skip breaks (back-to-back focus blocks) | Good | 40% | Not added (25–49%) | Outside the under-25% add rule (40% overlap): Break minutes are clamped to at least 1, so a zero-break plan is not possible. |
| 14 | Next-day marker when a plan crosses midnight | Good | 50% | Not added (50–74%) | Double-checked, not added (50% overlap): The plan wraps the clock and shows the end time (for example 00:55), but has no "(+1 day)" marker. |
| 15 | Pomodoro presets (Classic, Deep Work, Quick Sprint) | Good | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): Inputs default to the Classic values; no preset buttons exist. |
| 16 | Study time log: merge subjects that differ only by case or spaces | Great | 45% | Not added (25–49%) | Outside the under-25% add rule (45% overlap): studyLog trims subjects but keys them by exact case, so "Math" and "math" stay separate. |
| 17 | Study time log: import Stopwatch sessions | Great | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-study-test.js` (84) |
| 18 | Study time log: daily goal with progress percent | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-study-test.js` (84) |
| 19 | Weighted grade: "What do I need on the final?" calculator | Brilliant | — | **Added** | Section 1 #25 · tested in `tests/round223-shell-test.js` |
| 20 | Weighted grade: drop the lowest score option | Great | 40% | Not added (25–49%) | Outside the under-25% add rule (40% overlap): weightedGrade averages all rows; there is no drop-lowest option. |
| 21 | Weighted grade: GPA-style points beside the letter | Good | 40% | Not added (25–49%) | Outside the under-25% add rule (40% overlap): The result returns percent and letter only; no GPA points. |
| 22 | Weighted grade: name the missing weight to reach 100% | Meh/Ok | — | Not selected | Verdict below Good. |
| 23 | Weighted grade: show what each row adds to the final mark | Good | 50% | Not added (50–74%) | Double-checked, not added (50% overlap): Rows show "score at weight" plus the total grade; per-row contribution points are missing. |
| 24 | Habit streak: weekly target (for example, 3 days a week) | Good | 40% | Not added (25–49%) | Outside the under-25% add rule (40% overlap): habitStats returns current streak, best and 30-day rate; no weekly target. |
| 25 | Habit streak: sort habits by current streak | Good | 40% | Not added (25–49%) | Outside the under-25% add rule (40% overlap): Habit rows stay in typed order; no streak sort. |
| 26 | Habit streak: one-click "Done today" | Great | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): The module only reads typed rows and a today field; there is no button that marks today done. |
| 27 | Habit streak: "last done" age and a keep-it-going hint | Good | 40% | Not added (25–49%) | Outside the under-25% add rule (40% overlap): habitStats returns current, best and rate30; no last-done age or hint. |
| 28 | Formula lookup: fill the formula with its sample values | Great | 50% | Not added (50–74%) | Double-checked, not added (50% overlap): Formulas carry sample values and a Copy-expr button, but nothing substitutes or evaluates the sample. |
| 29 | Formula lookup: typo-tolerant search | Good | 45% | Not added (25–49%) | Outside the under-25% add rule (45% overlap): searchFormulas is a plain substring match; no typo tolerance. |
| 30 | Formula lookup: add Pythagorean, quadratic and simple-interest formulas | Good | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): Formula lookup exists with 8 formulas and the same UI; these three formulas are not in the list. |
| 31 | Citation: "et al." for in-text citations with three or more authors | Great | 45% | Not added (25–49%) | Outside the under-25% add rule (45% overlap): formatCitation builds APA/MLA reference and in-text citation for one author; multi-author and et al. are not handled. |
| 32 | Citation: clean DOI links and label them | Good | 45% | Not added (25–49%) | Outside the under-25% add rule (45% overlap): The URL value is appended as typed; there is no DOI normalisation. |
| 33 | Citation: Chicago style option | Good | 45% | Not added (25–49%) | Outside the under-25% add rule (45% overlap): The style picker offers APA 7 and MLA 9 only. |
| 34 | Citation: copy the reference and the in-text citation as one block | Good | 75% | **Marked, not added** (75%+) | Already in the app (75% overlap): The existing "Copy result" button already copies the headline, Reference row, In-text row and note. |
| 35 | Citation: list missing fields before you copy | Good | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): The formatter only errors when the author is missing (and fills n.d. for year); there is no missing-field list. |
| 36 | Backup doctor: compare backup counts with the current library | Great | 45% | Not added (25–49%) | Outside the under-25% add rule (45% overlap): inspectBackup lists counts from the backup only; no comparison with current state. |
| 37 | Backup doctor: flag duplicate ids inside the backup | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): Backup doctor checks format, version and unsafe keys only; duplicate-id checking exists only for current data in dataHealth. |
| 38 | Backup doctor: warn about a newer backup version | Good | 45% | Not added (25–49%) | Outside the under-25% add rule (45% overlap): inspectBackup prints the version and a format mismatch warning, but does not compare with the app version. |
| 39 | Study tools locked until a daily streak is met | Worse | — | Not selected | Verdict below Good. |
| 40 | Backup doctor: warn about a backup over the 8 MB import limit | Good | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): The 8 MB backup limit exists and the doctor reads the JSON, but the doctor shows no size warning. |
| 41 | Unit converter: add time units (seconds, minutes, hours, days) | Good | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): The converter supports length, mass and temperature; there is no time category. |
| 42 | Unit converter: show the temperature conversion step | Good | 45% | Not added (25–49%) | Outside the under-25% add rule (45% overlap): The converter shows the result only; the temperature working step is not shown. |
| 43 | Unit converter: swap units button | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): From and To are free-text inputs; there is no swap button. |
| 44 | Monthly budget: "left per day" for the rest of the month | Great | 40% | Not added (25–49%) | Outside the under-25% add rule (40% overlap): budgetCheck computes income, planned, left and percent only; no days-left or per-day figure. |
| 45 | Monthly budget: flag a category over half of income | Good | 45% | Not added (25–49%) | Outside the under-25% add rule (45% overlap): Rows show amount and percent of income; no over-half flag. |
| 46 | Text tools: exam answer character counter with "left" budget | Good | 40% | Not added (25–49%) | Outside the under-25% add rule (40% overlap): textTools reports words, chars, sentences and reading time; no limit or left budget. |
| 47 | Voice input for every Study tool | Worse | — | Not selected | Verdict below Good. |
| 48 | Ambient focus noise: remember the last noise and volume | Good | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): The noise box exists with White/Pink/Brown and a volume range, but it resets to defaults on every visit. |
| 49 | Ambient focus noise: sleep timer that stops the noise | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-study-test.js` (84) |
| 50 | Study tab: filter box to find a tool by name or summary | Great | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-study-test.js` (84) |

### Sound (idea prototypes: 50)

| # | Prototype | Verdict | Overlap | Status | Added details |
|---|---|---|---|---|---|
| 1 | Master volume slider for all alert sounds | Great | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-sound-test.js` (87) |
| 2 | Per-kind volume (timer, alarm, reminder) | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-sound-test.js` (87) |
| 3 | Fade the sound out in the last 2 seconds | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-sound-test.js` (87) |
| 4 | Gentle ramp-up at the start of an alert | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-sound-test.js` (87) |
| 5 | Night volume cap between 22:00 and 07:00 | Good | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): Quiet hours already act by time but mute fully; no night volume cap. |
| 6 | Test button for the chosen alert sound | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): Custom tones can be played in the Tones list and editor, but Sound pickers have no test button. |
| 7 | Test buttons for the hover tick and the click tick | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-sound-test.js` (87) |
| 8 | Fixed 3-second preview instead of a full looping tone | Meh/Ok | — | Not selected | Verdict below Good. |
| 9 | Delete notice names the items that fell back to Standard | Good | 40% | Not added (25–49%) | Outside the under-25% add rule (40% overlap): Deleting a tone resets the two global pickers to default and shows "Deleted X."; per-item overrides are not reset or named. |
| 10 | "Default sound" option shows the real tone name | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-sound-test.js` (87) |
| 11 | Alert sound length presets (15 / 30 / 60 / 120 s) | Good | 50% | Not added (50–74%) | Double-checked, not added (50% overlap): A numeric alert sound length field (5-600 s) already exists; only preset chips are missing. |
| 12 | Visual countdown of the remaining alert sound | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): The alert card shows a timer/progress for the fade lead and TIME when done, but no "Sound stops in m:ss" label. |
| 13 | Separate alert sound length per kind | Great | 40% | Not added (25–49%) | Outside the under-25% add rule (40% overlap): One alertSeconds value (5-600 s) applies to all kinds; per-kind sound pickers and silence exist. |
| 14 | Replay sound button on the alert card | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-alerts-test.js` (87) |
| 15 | Silence duration choices (15 min / 1 h / 4 h) | Good | 45% | Not added (25–49%) | Outside the under-25% add rule (45% overlap): Per-kind silence exists but is fixed at 60 min; the label caps at "60 min". |
| 16 | Separate sound for the fade-countdown lead and the final alert | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-sound-test.js` (87) |
| 17 | Live silence countdown with seconds under 2 minutes | Meh/Ok | — | Not selected | Verdict below Good. |
| 18 | Warn before silencing a kind with running timers | Good | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): Silence buttons act at once without a warning; running timers exist in state. |
| 19 | Quiet hours end time beside the silence buttons | Good | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): Quiet hours settings show start/end and an "Active now (start-end)" status; no end-time note beside silence buttons. |
| 20 | RED ALERT still rings when its kind is silenced | Good | 40% | Not added (25–49%) | Outside the under-25% add rule (40% overlap): Kind silencing mutes every urgency; RED alerts already ignore quiet hours in openAlert. |
| 21 | Send a test desktop notification | Good | 40% | Not added (25–49%) | Outside the under-25% add rule (40% overlap): Notification permission status and an Allow button exist; there is no test button. |
| 22 | Notification body carries the alert tag and timer length | Good | 40% | Not added (25–49%) | Outside the under-25% add rule (40% overlap): notify(title, body) already sends title and message; it does not add the tag or timer length. |
| 23 | Clicking a desktop notification brings the overlay back | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-sound-test.js` (87) |
| 24 | Blocked-notification message shows where to allow them | Meh/Ok | — | Not selected | Verdict below Good. |
| 25 | Desktop notification only when the overlay is hidden | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-sound-test.js` (87) |
| 26 | Inline play button beside each sound picker | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): Sound pickers are plain selects; playing exists only in the Tones list/editor. |
| 27 | Collapse the sound picker behind a toggle | Meh/Ok | — | Not selected | Verdict below Good. |
| 28 | Filter the sound pickers when the list is long | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-sound-test.js` (87) |
| 29 | Rename a saved tone from the Sound list | Good | 55% | Not added (50–74%) | Double-checked, not added (55% overlap): A saved tone can be renamed through Tones Edit, name and Update tone; there is no inline rename in the list. |
| 30 | Duplicate a saved tone | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-sound-test.js` (87) |
| 31 | Keyboard shortcut to toggle Do Not Disturb | Good | 40% | Not added (25–49%) | Outside the under-25% add rule (40% overlap): DND button, timed DND and saved state exist; no hotkey. |
| 32 | One-line summary of the chosen tones | Meh/Ok | — | Not selected | Verdict below Good. |
| 33 | Set one tone for all alert kinds | Good | 55% | Not added (50–74%) | Double-checked, not added (55% overlap): Sound has two pickers ("Timer and alarm" and "Reminder"); a one-click set-for-all action is missing. |
| 34 | Export a small sound-settings pack | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-sound-test.js` (87) |
| 35 | Reset all sound settings to defaults | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-sound-test.js` (87) |
| 36 | Volume slider for the hover and click ticks | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-sound-test.js` (87) |
| 37 | Hover ticks only on main controls | Good | 55% | Not added (50–74%) | Double-checked, not added (55% overlap): Hover ticks already target only button, select and colour inputs (not sliders), but tabs are buttons and still tick. |
| 38 | Different tick pitch for on and off | Good | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): clickSound uses one random pitch range for all buttons and switches; no on/off distinction. |
| 39 | Shortcut to mute interface ticks only | Good | 40% | Not added (25–49%) | Outside the under-25% add rule (40% overlap): Hover sounds and Click sounds switches already exist; no hotkey. |
| 40 | Hover ticks stay quiet while a RED alert rings | Meh/Ok | — | Not selected | Verdict below Good. |
| 41 | Sound diagnostics line | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-sound-test.js` (87) |
| 42 | Show a hint when the device has no sound engine | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-sound-test.js` (87) |
| 43 | Remember the master mute across restarts | Good | 70% | Not added (50–74%) | Double-checked, not added (70% overlap): DND already mutes all sounds and persists across restarts (timed or on); there is no separate master mute setting. |
| 44 | Timed Do Not Disturb (30 min or 1 hour) with auto-resume | Brilliant | — | **Added** | Section 1 #26 · tested in `tests/round223-shell-test.js` |
| 45 | Warn when the alert sound is shorter than the fade lead | Meh/Ok | — | Not selected | Verdict below Good. |
| 46 | Sound theme packs (Soft / SCP) | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): Individual sound pickers and built-in/custom tones exist; there are no one-click theme packs. |
| 47 | Random tone for each alert | Meh/Ok | — | Not selected | Verdict below Good. |
| 48 | Alerts keep ringing until a stop code is typed | Worse | — | Not selected | Verdict below Good. |
| 49 | Duck other apps while an alert plays | Worse | — | Not selected | Verdict below Good. |
| 50 | Speak the alert note aloud | Worse | — | Not selected | Verdict below Good. |

### Tones (idea prototypes: 50)

| # | Prototype | Verdict | Overlap | Status | Added details |
|---|---|---|---|---|---|
| 1 | Change the tone length (4 / 8 / 12 steps) | Great | 40% | Not added (25–49%) | Outside the under-25% add rule (40% overlap): The editor is fixed at 8 note boxes; no 4/8/12 step choice. |
| 2 | Trim trailing rests before saving | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-sound-test.js` (87) |
| 3 | Insert a rest in the middle of a tone | Good | 40% | Not added (25–49%) | Outside the under-25% add rule (40% overlap): Every step can already be set to "—" (rest) in the 8-step editor, but there is no insert action. |
| 4 | Move a note up or down inside the tone | Good | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): Notes can only be changed through each dropdown; no reorder buttons. |
| 5 | Double a step to repeat a note | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-sound-test.js` (87) |
| 6 | Show the loop length and step count under the editor | Good | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): The editor shows 8 boxes and speed; the saved list shows note count and ms; no computed loop length. |
| 7 | Preview a tone with the real alert volume and speed | Good | 50% | Not added (50–74%) | Double-checked, not added (50% overlap): Preview already plays the draft at its chosen speed and wave; gain is fixed 0.11 instead of urgency gain. |
| 8 | Stop button for a playing preview | Good | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): Preview plays once; there is no Stop button and no token bump for tone preview. |
| 9 | Preset starting points in the tone editor | Good | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): The editor starts from one default set (Chime notes); there is no preset picker. |
| 10 | Save a tone and set it as the timer sound in one click | Great | 40% | Not added (25–49%) | Outside the under-25% add rule (40% overlap): Save stores the tone and Sound picks are separate; the save message says "Now pick it in the Sound tab." |
| 11 | Duplicate-name check when saving a tone | Good | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): Names are trimmed and fall back to "Tone N", but duplicates are allowed with no suggestion. |
| 12 | Rename a saved tone with name checks | Good | 50% | Not added (50–74%) | Double-checked, not added (50% overlap): Renaming works via Edit, name field and Update tone; blank/duplicate checks are missing. |
| 13 | Edit a saved tone back into the editor | Brilliant | — | **Added** | Section 1 #27 · tested in `tests/round223-shell-test.js` |
| 14 | Duplicate a saved tone (Tones list) | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-sound-test.js` (87) |
| 15 | Search box for the saved-tone list | Meh/Ok | — | Not selected | Verdict below Good. |
| 16 | Export a tone as a share code | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-sound-test.js` (87) |
| 17 | Import a tone from a share code | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-sound-test.js` (87) |
| 18 | Export all saved tones as one JSON file | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-sound-test.js` (87) |
| 19 | Import tones from JSON with the 20-tone cap | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-sound-test.js` (87) |
| 20 | Reject an unsafe tone payload | Good | 90% | **Marked, not added** (75%+) | Already in the app (90% overlap): normalizeCustomSound already gives bad ids a safe id, caps names at 24, turns bad notes into rest, clamps numbers to 20-20000 and speed to 0.08-1, and whitelists waves. |
| 21 | Transpose a tone up or down an octave | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-sound-test.js` (87) |
| 22 | Allow sharp and flat notes (C#5, Bb4) | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): The note picker offers naturals C4-C6 only and the normalizer turns accidentals into rest. |
| 23 | Chord step (two notes at once) | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-sound-test.js` (87) |
| 24 | Tempo slider (80–500 ms per note) | Great | 45% | Not added (25–49%) | Outside the under-25% add rule (45% overlap): Speed is a 3-option select (120/200/320 ms); editing adds the exact current value, but there is no slider or free range. |
| 25 | Loudness slider per saved tone | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-sound-test.js` (87) |
| 26 | Soft attack and release on each note | Good | 65% | Not added (50–74%) | Double-checked, not added (65% overlap): playNote already ramps in over 15 ms and fades to silence at the end of each note; only a configurable envelope is missing. |
| 27 | Vibrato option for warm tones | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-sound-test.js` (87) |
| 28 | Small waveform preview beside the type picker | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-sound-test.js` (87) |
| 29 | Noise burst as a tone layer | Meh/Ok | — | Not selected | Verdict below Good. |
| 30 | Stereo pan for saved tones | Meh/Ok | — | Not selected | Verdict below Good. |
| 31 | Warn when the 21st tone pushes one out | Great | 45% | Not added (25–49%) | Outside the under-25% add rule (45% overlap): Saving already slices to the newest 20 tones (MAX_CUSTOM_SOUNDS), silently dropping the oldest. |
| 32 | List built-in tones beside custom ones with a label | Good | 45% | Not added (25–49%) | Outside the under-25% add rule (45% overlap): Built-ins (Standard, Chime, Pulse, Alarm) exist and appear in Sound pickers; Saved tones lists custom tones only. |
| 33 | Confirm before deleting a tone that is in use | Great | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): Delete is immediate and resets the global picks; no usage count or confirmation. |
| 34 | Undo a deleted tone for 10 seconds | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-sound-test.js` (87) |
| 35 | Refuse to save a tone that is all rests | Great | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-sound-test.js` (87) |
| 36 | Saved-tone badges show where a tone is used | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): Saved list rows exist (note count, ms, wave) and usage data exists in settings and items; no usage badges. |
| 37 | Edit link on custom tones in the Sound picker | Good | 40% | Not added (25–49%) | Outside the under-25% add rule (40% overlap): Tone editing already exists through the Tones list Edit; the Sound select has no Edit shortcut. |
| 38 | Clone a built-in tone into the editor | Good | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): The editor default already matches Chime notes as an unnamed draft; there is no clone action for the four built-ins. |
| 39 | Randomize all notes with a dice button | Meh/Ok | — | Not selected | Verdict below Good. |
| 40 | Warn when a tone is cut at the 64-note storage cap | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): Normalizer and editor cap notes at 64 silently; the editor offers only 8 boxes. |
| 41 | Tick "Use as timer/reminder default" at save time | Good | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): Saving and the Sound pickers are separate steps; no default checkboxes. |
| 42 | Sound picker shows the notes of a tone | Good | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): Sound pickers show names only; notes live in the tone data and Tones list counts. |
| 43 | Mute the tone preview while an alert is ringing | Meh/Ok | — | Not selected | Verdict below Good. |
| 44 | Auto-name an empty tone from its notes | Good | 50% | Not added (50–74%) | Double-checked, not added (50% overlap): An empty name already falls back to "Tone N"; naming from the note sequence is missing. |
| 45 | Reorder saved tones with up / down buttons | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-sound-test.js` (87) |
| 46 | Record a tone by humming into the mic | Worse | — | Not selected | Verdict below Good. |
| 47 | Import MP3 or WAV files as alert sounds | Worse | — | Not selected | Verdict below Good. |
| 48 | Random tone on each loop | Worse | — | Not selected | Verdict below Good. |
| 49 | A synthesized voice that shouts "TIME'S UP" | Worse | — | Not selected | Verdict below Good. |
| 50 | 60-second song tones | Worse | — | Not selected | Verdict below Good. |

### Alerts (idea prototypes: 50)

| # | Prototype | Verdict | Overlap | Status | Added details |
|---|---|---|---|---|---|
| 1 | Smart urgency from note text | Great | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-alerts-test.js` (87) |
| 2 | Night profile for urgency | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-alerts-test.js` (87) |
| 3 | Confirm before saving RED ALERT | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-alerts-test.js` (87) |
| 4 | Urgency picker shows a one-line preview | Meh/Ok | — | Not selected | Verdict below Good. |
| 5 | Reset urgences to Mild button | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-alerts-test.js` (87) |
| 6 | Quiet-hours day picker (weeknights only) | Great | 40% | Not added (25–49%) | Outside the under-25% add rule (40% overlap): Quiet hours have an enabled switch and start/end times, but no weekday selection. |
| 7 | Let RED ALERT bypass quiet hours | Great | 45% | Not added (25–49%) | Outside the under-25% add rule (45% overlap): Quiet hours already silence mild and alert kinds; RED ALERT is also silenced instead of bypassing. |
| 8 | Quiet-hours countdown in the status line | Great | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): Title chip and Alerts status line show quiet hours are on, but no time remaining. |
| 9 | Quiet-hours badge on the Settings hub card | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-alerts-test.js` (87) |
| 10 | 5-minute warning before quiet hours | Meh/Ok | — | Not selected | Verdict below Good. |
| 11 | Fade in before reminders too | Great | 50% | Not added (50–74%) | Double-checked, not added (50% overlap): Fade card engine exists for timers and alarms only; reminders have no fade kind. |
| 12 | Per-urgency fade lead (red earlier) | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): One fade lead per kind; no per-urgency lead. |
| 13 | Snooze from the fade card during the lead phase | Good | 40% | Not added (25–49%) | Outside the under-25% add rule (40% overlap): Alert card has Snooze in done mode and overlay handles snooze; actions are hidden during lead. |
| 14 | Fade lead longer than the timer: clamp and warn | Good | 45% | Not added (25–49%) | Outside the under-25% add rule (45% overlap): Fade arms at once when less time is left than the lead, but there is no warning or clamp message. |
| 15 | Skip the fade card while the popup card is open | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-alerts-test.js` (87) |
| 16 | Pick where the popup card appears | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-alerts-test.js` (87) |
| 17 | Popup card closes itself after 60 s | Meh/Ok | — | Not selected | Verdict below Good. |
| 18 | Notification shows the kind and timer length | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-alerts-test.js` (87) |
| 19 | Merge alerts that fire together | Great | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): Pending rings queue one alert at a time and a 500 ms dedupe exists, but alerts are never merged. |
| 20 | Copy message button on the alert card | Meh/Ok | — | Not selected | Verdict below Good. |
| 21 | Choose your snooze presets | Great | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): Snooze presets are fixed at 5 and 15 minutes in both windows; no setting. |
| 22 | Snooze to the next full hour | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-alerts-test.js` (87) |
| 23 | Warn after the third snooze | Meh/Ok | — | Not selected | Verdict below Good. |
| 24 | Show snooze countdown on the snoozed notice | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-alerts-test.js` (87) |
| 25 | Snooze from the tray icon | Meh/Ok | — | Not selected | Verdict below Good. |
| 26 | Steady red screen option (no flashing) | Great | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-alerts-test.js` (87) |
| 27 | Custom RED ALERT headline template | Meh/Ok | — | Not selected | Verdict below Good. |
| 28 | 3-second pause before RED ALERT with Cancel | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-alerts-test.js` (87) |
| 29 | RED ALERT ring count setting (1 / 2 / 3) | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): RED repeat is hard-coded to 3 rings two minutes apart; redAlertTimes() accepts a max. |
| 30 | Esc acknowledges RED ALERT | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): Escape closes the in-app ring; the separate alert window has no keyboard handler. |
| 31 | Click the alert card body to dismiss after the ring | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-alerts-test.js` (87) |
| 32 | Pick the silence length per kind | Good | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): Per-kind silence buttons exist but are fixed to 60 minutes and stored in one browser key. |
| 33 | Auto-unmute notice when silence ends | Meh/Ok | — | Not selected | Verdict below Good. |
| 34 | Muted-kind badge on the bell button | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-alerts-test.js` (87) |
| 35 | Mute this kind from the alert card | Meh/Ok | — | Not selected | Verdict below Good. |
| 36 | Bigger clock on the alert card | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-alerts-test.js` (87) |
| 37 | High-contrast RED ALERT check | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-alerts-test.js` (87) |
| 38 | Show when the alert was scheduled | Meh/Ok | — | Not selected | Verdict below Good. |
| 39 | Static alert card when reduced motion is on | Great | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): The main app has a motion setting and OS reduce-motion CSS; the alert window loads neither. |
| 40 | Escape HTML in alert title and note | Good | 95% | **Marked, not added** (75%+) | Already in the app (95% overlap): Alert title and note are already set with textContent in both the card and the in-app ring, so markup cannot run. |
| 41 | Separate sound length for reminders | Good | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): One alertSeconds length applies to every kind; melodies are already per kind. |
| 42 | Louder each RED repeat ring | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-alerts-test.js` (87) |
| 43 | Test each alert kind and urgency from Alerts | Great | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): There is one Test the timer alarm button and a Preview card button; no per-kind or per-urgency tests. |
| 44 | Preview the fade card for 10 seconds | Good | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): Preview card exists for the finished popup card; no fade-card countdown preview. |
| 45 | Flash the taskbar on an alert | Meh/Ok | — | Not selected | Verdict below Good. |
| 46 | Recent alerts history list | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-alerts-test.js` (87) |
| 47 | Missed alerts digest after sleep | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): Away detection and return delivery exist for reminders (awayHours, powerMonitor idle), but no digest for missed alerts. |
| 48 | Read the alert note aloud | Meh/Ok | — | Not selected | Verdict below Good. |
| 49 | Every alert fills the screen | Worse | — | Not selected | Verdict below Good. |
| 50 | Auto-snooze every alert by 5 minutes | Worse | — | Not selected | Verdict below Good. |

### UI (idea prototypes: 50)

| # | Prototype | Verdict | Overlap | Status | Added details |
|---|---|---|---|---|---|
| 1 | Save custom themes (My themes) | Brilliant | — | **Added** | Section 1 #28 · tested in `tests/round223-shell-test.js` |
| 2 | Share a theme as a short code | Great | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-ui-test.js` (65) |
| 3 | Suggest the nearest AA accent when contrast fails | Great | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): Contrast readout detects below-AA themes; it does not suggest a fixed accent. |
| 4 | Hover preview of a theme preset | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-ui-test.js` (65) |
| 5 | Day and night theme switch on a schedule | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-ui-test.js` (65) |
| 6 | Separate text size for tabs, notes and settings | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-ui-test.js` (65) |
| 7 | Ctrl+= / Ctrl+- / Ctrl+0 for text size | Great | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-ui-test.js` (65) |
| 8 | Font family choice (System / Serif / Mono) | Great | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-ui-test.js` (65) |
| 9 | Line density (Compact / Comfortable / Spacious) | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-ui-test.js` (65) |
| 10 | Large hit targets toggle | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-ui-test.js` (65) |
| 11 | Motion speed setting (Fast / Normal / Slow) | Good | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): Motion can be turned off (and follows the OS); there is no speed choice. |
| 12 | Mini preview of the hide animation beside the picker | Good | 40% | Not added (25–49%) | Outside the under-25% add rule (40% overlap): A Preview the hide button plays the real hide animation; there is no small preview box beside the picker. |
| 13 | Separate toggle for bar slide vs hide animation | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): One motion toggle controls bar slide and an independent hideAnim select exists, but slide and hide are not separately toggleable. |
| 14 | Follow reduced-transparency system setting | Meh/Ok | — | Not selected | Verdict below Good. |
| 15 | Turn off button hover lift | Meh/Ok | — | Not selected | Verdict below Good. |
| 16 | Opacity preset chips (100 / 90 / 75 / 50%) | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-ui-test.js` (65) |
| 17 | Separate opacity for the bar and the open card | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-ui-test.js` (65) |
| 18 | Blur behind the overlay (acrylic) | Meh/Ok | — | Not selected | Verdict below Good. |
| 19 | Snap the window to halves and corners | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-ui-test.js` (65) |
| 20 | Remember window size and position | Meh/Ok | — | Not selected | Verdict below Good. |
| 21 | Choose drawn or emoji per icon | Good | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): One global Drawn icons switch covers all icons; no per-icon choice. |
| 22 | Icon stroke weight setting (Thin / Normal / Bold) | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-ui-test.js` (65) |
| 23 | More drawn icons for tabs and tools | Good | 40% | Not added (25–49%) | Outside the under-25% add rule (40% overlap): A drawn icon set exists for Study modules, bell and checklist tabs; the 7 tool tabs still have text only. |
| 24 | Icon-only tab strip | Meh/Ok | — | Not selected | Verdict below Good. |
| 25 | Icon gallery in Settings -> UI | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-ui-test.js` (65) |
| 26 | AA/AAA badge on each theme preset | Great | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): Contrast is computed for the active theme (AA pass/fail readout); presets have no AA/AAA badges. |
| 27 | One-click Auto-fix theme contrast | Great | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): Contrast is measured and warned about, but nothing fixes a failing theme. |
| 28 | Color-blind safe accent swatches (Okabe-Ito) | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-ui-test.js` (65) |
| 29 | Check panel vs background contrast too | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-ui-test.js` (65) |
| 30 | High contrast forces full opacity | Good | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): High contrast mode exists but leaves background opacity untouched. |
| 31 | Undo after Reset UI | Great | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): Reset UI exists and applies defaults at once; there is no undo. |
| 32 | Undo chip for color changes | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): Undo chips exist for sliders only; color inputs have no undo. |
| 33 | Reset only one UI group | Good | 60% | Not added (50–74%) | Double-checked, not added (60% overlap): Separate Reset to 100% (text) and Reset colors buttons exist plus Reset UI; opacity, motion and window groups have no single-group reset. |
| 34 | Confirm Reset UI only when something changed | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-ui-test.js` (65) |
| 35 | Remember scroll position of each Settings section | Meh/Ok | — | Not selected | Verdict below Good. |
| 36 | Bold hint text toggle for low-vision reading | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-ui-test.js` (65) |
| 37 | Last backup age in Your data | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): Backup age is shown in the footer (#ovFootBackup) and Backups tab, not in the UI Your data group. |
| 38 | Merge preview before import | Great | 45% | Not added (25–49%) | Outside the under-25% add rule (45% overlap): Merge confirm already lists item counts for backup and current data; it does not show how many items are new or skipped. |
| 39 | Password-protect an export | Meh/Ok | — | Not selected | Verdict below Good. |
| 40 | Drop a backup file on the UI panel to import | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-ui-test.js` (65) |
| 41 | Compact settings rows | Meh/Ok | — | Not selected | Verdict below Good. |
| 42 | Advanced fold for rarely used settings | Meh/Ok | — | Not selected | Verdict below Good. |
| 43 | Pin favorite settings to the top | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-ui-test.js` (65) |
| 44 | Current UI summary chips at the top | Meh/Ok | — | Not selected | Verdict below Good. |
| 45 | Double-click a slider to reset it | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-ui-test.js` (65) |
| 46 | Custom CSS box in UI settings | Worse | — | Not selected | Verdict below Good. |
| 47 | Animated smoke background on every panel | Worse | — | Not selected | Verdict below Good. |
| 48 | Auto-changing accent colour every hour | Worse | — | Not selected | Verdict below Good. |
| 49 | Text scale up to 300% | Meh/Ok | — | Not selected | Verdict below Good. |
| 50 | Text scale down to 60% | Worse | — | Not selected | Verdict below Good. |

### Update (idea prototypes: 50)

| # | Prototype | Verdict | Overlap | Status | Added details |
|---|---|---|---|---|---|
| 1 | Ignore a feed version older than the installed one | Great | 60% | Not added (50–74%) | Double-checked, not added (60% overlap): electron-updater only reports newer versions and the panel shows Up to date; there is no explicit renderer-side guard if an older version payload arrives. |
| 2 | Show the release channel (Stable / Pre-release) | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-update-test.js` (67) |
| 3 | Skip this version button | Brilliant | — | **Added** | Section 1 #29 · tested in `tests/round223-shell-test.js` |
| 4 | Show the download size before download | Great | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-update-test.js` (67) |
| 5 | Release age label (published 2 h ago) | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-update-test.js` (67) |
| 6 | Filter the update log by type | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-update-test.js` (67) |
| 7 | Copy the update log | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-update-test.js` (67) |
| 8 | Export the update log as JSON | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-update-test.js` (67) |
| 9 | Clear the update log button | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-update-test.js` (67) |
| 10 | Log count line (n of 40 kept) | Meh/Ok | — | Not selected | Verdict below Good. |
| 11 | Auto-check on startup toggle | Good | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): The app checks GitHub 12 s after startup, with no setting to turn it off. |
| 12 | Last checked age in the Update panel | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): Log lines carry timestamps, but the panel does not show when the last check ran. |
| 13 | Explain check errors (offline / timeout / HTTP) | Good | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): One generic connection message is shown; the raw error is only in the log. |
| 14 | Cool down the Check button for 5 s | Meh/Ok | — | Not selected | Verdict below Good. |
| 15 | Hold update checks while a timer or alert is active | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-update-test.js` (67) |
| 16 | Visual progress bar in the Update panel | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): Percent text exists while downloading; there is no progress bar. |
| 17 | Pause and resume a download | Worse | — | Not selected | Verdict below Good. |
| 18 | Download speed and ETA | Great | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-update-test.js` (67) |
| 19 | Check the installer checksum before install | Good | 45% | Not added (25–49%) | Outside the under-25% add rule (45% overlap): electron-updater checks the sha512 from the feed when it downloads; the app has no separate check or message before install. |
| 20 | Install on next quit instead of restarting now | Good | 55% | Not added (50–74%) | Double-checked, not added (55% overlap): autoInstallOnAppQuit is already true, so the update installs when the app quits normally; the panel only offers Restart and install. |
| 21 | Hide the update notice during a RED ALERT or alert ring | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-update-test.js` (67) |
| 22 | Snooze the update notice for 1 hour | Good | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): Dismiss and Skip this version are saved permanently per version; no timed snooze. |
| 23 | Show download percent inside the notice | Good | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): The notice only shows available or ready-to-install text; percent is in the panel status line. |
| 24 | Keyboard: Enter updates, Esc dismisses the notice | Meh/Ok | — | Not selected | Verdict below Good. |
| 25 | What's new link opens that release's page | Good | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): A Releases page button opens the generic releases list; there is no per-version release page link. |
| 26 | Warn before download when disk space is low | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-update-test.js` (67) |
| 27 | Relative times in the update log ("5 min ago") | Good | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): Log rows show absolute dates; relative age is not shown. |
| 28 | Auto-retry a failed check once after 30 s | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-update-test.js` (67) |
| 29 | Cancel the pending startup check when the user checks manually | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): A startup check is scheduled at 12 s, but a manual check does not cancel it. |
| 30 | Do not restart while a RED ALERT is active | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-update-test.js` (67) |
| 31 | Short release-notes preview in the Update panel | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-update-test.js` (67) |
| 32 | What changed since your version | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-update-test.js` (67) |
| 33 | Show skipped versions | Meh/Ok | — | Not selected | Verdict below Good. |
| 34 | About details: build, channel, data folder | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-update-test.js` (67) |
| 35 | Copy diagnostics with update state | Good | 45% | Not added (25–49%) | Outside the under-25% add rule (45% overlap): Copy diagnostics exists in the footer with state counts; it omits update state. |
| 36 | Back up and restore update preferences | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-update-test.js` (67) |
| 37 | Include update preferences in "Export settings only" | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): Export settings only exists but covers state settings only; update preferences are outside it. |
| 38 | Update badge on the Settings hub card | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-update-test.js` (67) |
| 39 | Escape release notes before showing HTML | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-update-test.js` (67) |
| 40 | Reject update links that leave the official repo | Good | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): The Releases button uses a fixed official URL, but open-link accepts any https address and there is no repo check. |
| 41 | Auto-download in the background toggle | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): autoDownload is fixed to false; download starts only from the Download update button. |
| 42 | Update channel picker (Stable / Beta) | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): allowPrerelease is fixed to false; there is no channel control. |
| 43 | Update status chip in the footer | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-update-test.js` (67) |
| 44 | Weekly reminder if an update stays skipped | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-update-test.js` (67) |
| 45 | Quiet install (do not reopen the app after update) | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-update-test.js` (67) |
| 46 | Differential (delta) downloads | Good | 60% | Not added (50–74%) | Double-checked, not added (60% overlap): electron-updater uses the feed blockmap and delta download automatically when present; the app has no extra code or result display. |
| 47 | Roll back to the previous version | Worse | — | Not selected | Verdict below Good. |
| 48 | Self-update the portable exe | Worse | — | Not selected | Verdict below Good. |
| 49 | Hot-swap app code without a restart | Worse | — | Not selected | Verdict below Good. |
| 50 | Auto-install countdown with no cancel (10…0) | Worse | — | Not selected | Verdict below Good. |

### Focus (idea prototypes: 50)

| # | Prototype | Verdict | Overlap | Status | Added details |
|---|---|---|---|---|---|
| 1 | Only act inside a chosen time window | Great | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-focus-test.js` (66) |
| 2 | Pause auto-focus during quiet hours | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-focus-test.js` (66) |
| 3 | Never act while a timer is about to finish | Great | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-focus-test.js` (66) |
| 4 | Bring the overlay back when a red alert fires | Great | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-focus-test.js` (66) |
| 5 | Hold full while a dialog is open | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): Inputs pause auto while focused (typing), but open dialogs/modals do not pause it themselves. |
| 6 | Pause while the command palette is open | Good | 55% | Not added (50–74%) | Double-checked, not added (55% overlap): Opening the palette focuses its search input, and focused inputs already pause auto via the typing pause; there is no dedicated palette pause. |
| 7 | Pause while the checklist tab has focus | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-focus-test.js` (66) |
| 8 | Keep results up while a notes search has text | Good | 45% | Not added (25–49%) | Outside the under-25% add rule (45% overlap): A focused search box pauses auto through the typing pause; once focus leaves the box with text still in it, auto resumes. |
| 9 | Pause while a note is open in Big view | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): Typing in the Big-view editor pauses auto while focused; the view itself does not pause it. |
| 10 | Grace period after the last key press | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-focus-test.js` (66) |
| 11 | Wait 1 s of hover before restoring from dim | Meh/Ok | — | Not selected | Verdict below Good. |
| 12 | Act earlier when another app is fullscreen | Brilliant | — | **Added** | Section 1 #30 · tested in `tests/round223-shell-test.js` |
| 13 | Allow dim to 0% for a nearly invisible overlay | Meh/Ok | — | Not selected | Verdict below Good. |
| 14 | Fade the opacity change over 200 ms | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-focus-test.js` (66) |
| 15 | Show a DIM chip in the title bar with the restore key | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-focus-test.js` (66) |
| 16 | Separate hover restore for Dim and Click-through | Good | 40% | Not added (25–49%) | Outside the under-25% add rule (40% overlap): One dimRestore setting controls hover restore for both Dim and Click-through. |
| 17 | Dim by uses the real overlay opacity as its base | Great | 40% | Not added (25–49%) | Outside the under-25% add rule (40% overlap): Dim by lowers a base opacity, but the renderer always sends baseOpacity 1 instead of settings.ui.opacity. |
| 18 | Clamp Dim by so it never goes below 2% | Meh/Ok | — | Not selected | Verdict below Good. |
| 19 | Live dim preview while dragging the slider | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-focus-test.js` (66) |
| 20 | Reset one focus profile to defaults | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-focus-test.js` (66) |
| 21 | Copy the main overlay profile to bar mode | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-focus-test.js` (66) |
| 22 | Link both profiles with one switch | Meh/Ok | — | Not selected | Verdict below Good. |
| 23 | Faster default wait for bar mode | Good | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): Both card and bar profiles default to the same 3000 ms wait. |
| 24 | Bar gear opens Focus on the Bar mode profile | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-focus-test.js` (66) |
| 25 | Remember the last focus mode in the session | Meh/Ok | — | Not selected | Verdict below Good. |
| 26 | One restore keybind per mode | Good | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): One global focus hotkey restores the overlay in either mode. |
| 27 | Bring the overlay back after a screen unlock | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-focus-test.js` (66) |
| 28 | Second press of the restore key re-applies the action | Meh/Ok | — | Not selected | Verdict below Good. |
| 29 | Name the app that already owns the restore keys | Worse | — | Not selected | Verdict below Good. |
| 30 | Hotkey to pause focus for 15 minutes | Great | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-focus-test.js` (66) |
| 31 | Tray menu: Pause focus for 30 minutes | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-focus-test.js` (66) |
| 32 | Resume focus by itself when the pause ends | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-focus-test.js` (66) |
| 33 | One-time toast explaining the first auto action | Great | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-focus-test.js` (66) |
| 34 | Status line: time since the last focus action | Good | 40% | Not added (25–49%) | Outside the under-25% add rule (40% overlap): The status line shows whether the overlay is in the auto state and the restore key, but not how long ago it acted. |
| 35 | Desktop notification when focus hides the overlay | Meh/Ok | — | Not selected | Verdict below Good. |
| 36 | Apply the bar focus settings to all detached windows | Great | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): Detached windows have their own opacity/action/delay settings; there is no copy from the bar profile. |
| 37 | Restore key also brings detached windows back to full | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-focus-test.js` (66) |
| 38 | Detached Timer stays full while its timer runs | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-focus-test.js` (66) |
| 39 | Bar stays full while a module panel is open | Great | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-focus-test.js` (66) |
| 40 | Never dim the bar while a timer runs | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-focus-test.js` (66) |
| 41 | Re-arm after a monitor change | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-focus-test.js` (66) |
| 42 | Act on system idle instead of pointer leave | Good | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): System idle time is read for the Away status, but focus still uses pointer position only. |
| 43 | Do not act while the screen is locked | Good | 5% | **Added** | Section 2 · overlap 5% · tested in `tests/round223-ideas-focus-test.js` (66) |
| 44 | Hold full while a file is dragged over the window | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-focus-test.js` (66) |
| 45 | Keep full while the mouse button is held | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-focus-test.js` (66) |
| 46 | Blur the window instead of dimming it | Meh/Ok | — | Not selected | Verdict below Good. |
| 47 | Outline-only dim keeps just the border | Meh/Ok | — | Not selected | Verdict below Good. |
| 48 | Countdown before the action (Dim in 3-2-1) | Meh/Ok | — | Not selected | Verdict below Good. |
| 49 | Focus action log (last 10 actions) | Meh/Ok | — | Not selected | Verdict below Good. |
| 50 | Export and import focus profiles with settings | Good | 95% | **Marked, not added** (75%+) | Already in the app (95% overlap): Focus is already a settings key: Export settings only includes it and settings import keeps focus profiles. |

### Bar (idea prototypes: 50)

| # | Prototype | Verdict | Overlap | Status | Added details |
|---|---|---|---|---|---|
| 1 | Close an open bar panel after 15 s without the pointer | Great | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-bar-test.js` (101) |
| 2 | Peek the bar when the pointer touches the top screen edge | Great | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-bar-test.js` (101) |
| 3 | Hide the bar while another app is fullscreen | Good | 70% | Not added (50–74%) | Double-checked, not added (70% overlap): Fullscreen detector triggers the Focus profile action for the bar at once (hide/minimize/dim/click); top-edge hover peek is missing. |
| 4 | Bar opacity slider separate from UI opacity | Good | 45% | Not added (25–49%) | Outside the under-25% add rule (45% overlap): One Background opacity slider (40-100%) dims the whole app through --app-alpha, including the bar. |
| 5 | Bar font scale (80-140%) | Good | 45% | Not added (25–49%) | Outside the under-25% add rule (45% overlap): One Text size slider (80-170%) scales the whole app, bar included. |
| 6 | Stopwatch chip shows the running time | Great | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-bar-test.js` (101) |
| 7 | Checklist chip shows active list progress | Great | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-bar-test.js` (101) |
| 8 | Calc chip shows the last result | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-bar-test.js` (101) |
| 9 | Alarm chip shows time until the next alarm | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-bar-test.js` (101) |
| 10 | Saved lists chip shows how many are saved | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-bar-test.js` (101) |
| 11 | Thin progress bar on the running timer chip | Great | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-bar-test.js` (101) |
| 12 | Pulse the timer chip under 60 seconds | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-bar-test.js` (101) |
| 13 | Small drawn icon on every bar chip | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-bar-test.js` (101) |
| 14 | Long chip labels cut with an ellipsis and full tooltip | Good | 45% | Not added (25–49%) | Outside the under-25% add rule (45% overlap): .bar-mod already has nowrap/hidden/ellipsis CSS and a tooltip, but chips size to content and the tooltip lacks the full label. |
| 15 | Chip tooltip lists its Alt shortcut | Meh/Ok | — | Not selected | Verdict below Good. |
| 16 | Single-row mode with a +N overflow button | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-bar-test.js` (101) |
| 17 | Overflow menu lists the hidden chips | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-bar-test.js` (101) |
| 18 | Scroll chips sideways instead of growing rows | Meh/Ok | — | Not selected | Verdict below Good. |
| 19 | Keep the bar inside the work area on tall stacks | Good | 90% | **Marked, not added** (75%+) | Already in the app (90% overlap): barGeometry already clamps bar height and open height to area.height - 16 and y inside the work area. |
| 20 | Compact bar height (56 px row) | Meh/Ok | — | Not selected | Verdict below Good. |
| 21 | Snap the bar to the centre or edges while dragging | Great | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-bar-test.js` (101) |
| 22 | Bar position presets: centre, left, right, bottom | Great | 50% | Not added (50–74%) | Double-checked, not added (50% overlap): Center button and free X/Y inputs exist; no left/right/bottom preset buttons. |
| 23 | Dock the bar to the bottom edge | Good | 40% | Not added (25–49%) | Outside the under-25% add rule (40% overlap): Free X/Y position can reach the bottom; no dock button or anchor mode. |
| 24 | Gap from the screen edge (0-32 px) | Good | 45% | Not added (25–49%) | Outside the under-25% add rule (45% overlap): X/Y position and default top 8 px allow any gap; no gap setting. |
| 25 | Nudge buttons for bar X and Y (+/-1 px) | Meh/Ok | — | Not selected | Verdict below Good. |
| 26 | Alt+B toggles bar mode | Brilliant | — | **Added** | Section 1 #31 · tested in `tests/round223-shell-test.js` |
| 27 | Arrow keys move focus between bar chips | Great | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-bar-test.js` (101) |
| 28 | Enter opens the focused chip, Esc closes the panel | Good | 40% | Not added (25–49%) | Outside the under-25% add rule (40% overlap): Chips are native buttons so Enter opens them; Esc does not close the bar panel. |
| 29 | Bar chip labels carry their live state for screen readers | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-bar-test.js` (101) |
| 30 | Number keys 1-7 open bar modules when the bar has focus | Meh/Ok | — | Not selected | Verdict below Good. |
| 31 | Undo chip after a drag reorder | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-bar-test.js` (101) |
| 32 | Esc cancels a bar drag or detach in progress | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-bar-test.js` (101) |
| 33 | Larger detach threshold to stop accidental detaches | Meh/Ok | — | Not selected | Verdict below Good. |
| 34 | Ask before detaching a module | Worse | — | Not selected | Verdict below Good. |
| 35 | Drag chips inside the Bar settings editor | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): Editor chips have left/right arrow buttons; drag works on the bar, not in the editor. |
| 36 | Bar presets also store detached windows | Brilliant | — | **Added** | Section 1 #32 · tested in `tests/round223-shell-test.js` |
| 37 | Rename a bar preset inline | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-bar-test.js` (101) |
| 38 | Duplicate a bar preset | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-bar-test.js` (101) |
| 39 | Preset cap warning (12 of 12 used) | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): The cap of 12 is enforced silently in saveBarPreset; no counter or warning. |
| 40 | Apply a bar preset from the command palette | Great | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-bar-test.js` (101) |
| 41 | Always-on-top toggle for a detached window | Good | 50% | Not added (50–74%) | Double-checked, not added (50% overlap): Detached windows are always on top (hard-coded alwaysOnTop); no per-window toggle. |
| 42 | Snap detached windows to screen edges | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-bar-test.js` (101) |
| 43 | Keep detached windows on screen after a monitor is unplugged | Good | 60% | Not added (50–74%) | Double-checked, not added (60% overlap): Restored module windows are clamped to connected displays on open; no live re-clamp on unplug. |
| 44 | Double-click a detached window to put it back on the bar | Good | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): Detached window has a gear Return button and drag-to-bar; no double-click. |
| 45 | Show a read-only ghost chip for a detached module on the bar | Meh/Ok | — | Not selected | Verdict below Good. |
| 46 | Export and import bar presets only | Good | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): Full backup export and import include settings.bar.presets; no preset-only file. |
| 47 | Reset bar layout without deleting presets | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): Select all and Return all exist; no single reset action. |
| 48 | Mini seal shows a running-timer count badge | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-bar-test.js` (101) |
| 49 | Seal tooltip summarises what is active | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-bar-test.js` (101) |
| 50 | Reveal the bar when a timer finishes | Meh/Ok | — | Not selected | Verdict below Good. |

### Backups (idea prototypes: 50)

| # | Prototype | Verdict | Overlap | Status | Added details |
|---|---|---|---|---|---|
| 1 | Search backups by reason or date | Great | 40% | Not added (25–49%) | Outside the under-25% add rule (40% overlap): Filter chips by reason exist; no text search. |
| 2 | Separate Before restore filter | Great | 45% | Not added (25–49%) | Outside the under-25% add rule (45% overlap): The filter groups before-import and before-restore under one Before import chip; rows are labelled separately. |
| 3 | Rename the Before import filter to Before changes | Meh/Ok | — | Not selected | Verdict below Good. |
| 4 | Sort backups by newest, oldest or largest | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): List is always newest first from main; no sort control. |
| 5 | Total backup count and size line | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-backups-test.js` (87) |
| 6 | Keep a different number for each backup kind | Great | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-backups-test.js` (87) |
| 7 | Pin a backup so pruning never removes it | Great | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-backups-test.js` (87) |
| 8 | Keep one snapshot per month beyond the keep count | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-backups-test.js` (87) |
| 9 | Skip a manual backup when nothing changed | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): Auto backups skip identical state (lastAutoState); manual backups always save. |
| 10 | Warn when the backup folder gets large | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-backups-test.js` (87) |
| 11 | Choose the auto backup interval | Great | 40% | Not added (25–49%) | Outside the under-25% add rule (40% overlap): Auto backup runs at a fixed 10-minute interval (AUTO_BACKUP_EVERY) and a hint says so; no setting. |
| 12 | Show when the next auto backup is due | Good | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): lastAutoBackupAt exists in the renderer; UI shows only the newest backup age. |
| 13 | Auto backup on quit when data changed | Great | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-backups-test.js` (87) |
| 14 | Defer auto backup while typing | Meh/Ok | — | Not selected | Verdict below Good. |
| 15 | Auto backup failure badge on the Backups card | Great | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-backups-test.js` (87) |
| 16 | Check every backup file on list load | Great | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): List reads metadata only; inspectBackup exists in the Study Backup doctor module. |
| 17 | Flag zero-byte backup files | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-backups-test.js` (87) |
| 18 | Show a checksum for each backup | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-backups-test.js` (87) |
| 19 | Check the checksum before a restore | Great | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-backups-test.js` (87) |
| 20 | Open the Backup doctor on the newest backup | Good | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): Backup doctor exists as a Study tool (OH.MODULES); no link from Backups. |
| 21 | Restore preview shows image count and backup age | Great | 45% | Not added (25–49%) | Outside the under-25% add rule (45% overlap): Restore dialog shows counts and a timestamp from the file name; no image count or relative age. |
| 22 | Restore preview shows what will change | Great | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): Dialog shows backup counts only; no plus/minus diff against current data. |
| 23 | Undo the last restore | Brilliant | — | **Added** | Section 1 #33 · tested in `tests/round223-backups-stats-test.js` |
| 24 | Restore only chosen sections | Brilliant | — | **Added** | Section 1 #34 · tested in `tests/round223-backups-stats-test.js` |
| 25 | Merge restore adds only missing items | Good | 85% | **Marked, not added** (75%+) | Already in the app (85% overlap): Merge backup (mergeStates) already unions lists adding only missing items with duplicate checks. |
| 26 | Require typing RESTORE for every restore | Worse | — | Not selected | Verdict below Good. |
| 27 | Quick "Restore newest" button | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-backups-test.js` (87) |
| 28 | Copy a backup as JSON text | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-backups-test.js` (87) |
| 29 | Drop a backup file onto the Backups tab | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-backups-test.js` (87) |
| 30 | Open the folder with the newest backup selected | Meh/Ok | — | Not selected | Verdict below Good. |
| 31 | Split the storage meter into data, images and backups | Great | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): App data meter shows JSON state size only and mentions images are files. |
| 32 | Copy the backup folder path | Good | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): Folder path is shown in #backupDirHint and Open folder opens it; no copy. |
| 33 | Warn when app data nears the backup size limit | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-backups-test.js` (87) |
| 34 | Show the last and next auto backup times | Good | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): Newest backup age is shown; next due is not. |
| 35 | Show the backup count on the Settings card | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-backups-test.js` (87) |
| 36 | Select several backups and delete them together | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-backups-test.js` (87) |
| 37 | Delete auto backups older than 7 days | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-backups-test.js` (87) |
| 38 | Delete all before-import backups | Meh/Ok | — | Not selected | Verdict below Good. |
| 39 | Find orphan images inside backup folders | Meh/Ok | — | Not selected | Verdict below Good. |
| 40 | Stop auto backups when the folder passes 200 MB | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-backups-test.js` (87) |
| 41 | Search the error log | Great | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-backups-test.js` (87) |
| 42 | Filter the error log by source | Great | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-backups-test.js` (87) |
| 43 | Group the same error shown many times | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-backups-test.js` (87) |
| 44 | Copy one error line | Good | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): Copy log copies the whole log only. |
| 45 | Export the error log as a text file | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-backups-test.js` (87) |
| 46 | Hide user names and paths before copying the log | Great | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-backups-test.js` (87) |
| 47 | Keep a copy when the log is cleared | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-backups-test.js` (87) |
| 48 | Show the error log line count and time range | Meh/Ok | — | Not selected | Verdict below Good. |
| 49 | Drop error log lines older than 30 days | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-backups-test.js` (87) |
| 50 | Desktop notification when an auto backup fails | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-backups-test.js` (87) |

### Stats (idea prototypes: 50)

| # | Prototype | Verdict | Overlap | Status | Added details |
|---|---|---|---|---|---|
| 1 | Weekly focus goal with a progress bar | Brilliant | — | **Added** | Section 1 #35 · tested in `tests/round223-backups-stats-test.js` |
| 2 | This week vs last week change | Great | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): Stats shows last-7-day focus time and a bar per day, but no previous 7 days or change %. |
| 3 | Best day in the last 7 days | Good | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): Sparkline bars already show per-day hours in tooltips, but no best-day label. |
| 4 | Daily average saved focus time (7 days) | Good | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): Stats shows the 7-day total; the per-day average is not shown. |
| 5 | Current vs best day streak | Good | 40% | Not added (25–49%) | Outside the under-25% add rule (40% overlap): Current day streak is shown in the Stopwatch card; best streak is not. |
| 6 | Most-used timer duration | Great | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-stats-test.js` (69) |
| 7 | Average timer length | Meh/Ok | — | Not selected | Verdict below Good. |
| 8 | Timer completion rate | Good | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): Counters shows timers finished, but there is no started count or rate. |
| 9 | Enabled alarms and the next ring | Good | 40% | Not added (25–49%) | Outside the under-25% add rule (40% overlap): Today card shows the next alarm time; enabled alarm count is not shown. |
| 10 | Next 7 days planner card | Great | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-stats-test.js` (69) |
| 11 | Top tags across all notes | Great | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-stats-test.js` (69) |
| 12 | Largest notes (top 3 by words) | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-stats-test.js` (69) |
| 13 | Stale notes (not opened or edited in 30 days) | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-stats-test.js` (69) |
| 14 | Total reading time for all notes | Good | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): Editor meta shows per-note reading time and Stats shows total words; no total reading time. |
| 15 | Locked notes count in the Library card | Meh/Ok | — | Not selected | Verdict below Good. |
| 16 | Folder word-count ranking | Great | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): Notes by folder shows note counts per folder, not word counts. |
| 17 | Notes share by folder (%) | Good | 40% | Not added (25–49%) | Outside the under-25% add rule (40% overlap): Notes by folder shows counts per folder; no percentages. |
| 18 | Broken wiki links count | Great | 40% | Not added (25–49%) | Outside the under-25% add rule (40% overlap): Link checker lists broken wiki links in Notes; Stats does not count them. |
| 19 | Orphan notes count | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-stats-test.js` (69) |
| 20 | Notes with images count | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-stats-test.js` (69) |
| 21 | Checklist completion by list | Great | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): Today card shows total checklist items done; no per-list completion. |
| 22 | Overdue checklist items count | Great | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-stats-test.js` (69) |
| 23 | Checklist items due today and tomorrow | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-stats-test.js` (69) |
| 24 | Zone completion across checklists | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-stats-test.js` (69) |
| 25 | Checklist template usage | Meh/Ok | — | Not selected | Verdict below Good. |
| 26 | Reminder completion rate | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): Counters shows reminders completed; no done/total rate. |
| 27 | Reminders due in the next 7 days | Great | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): Today card shows due today; Library shows pending total. |
| 28 | Next 3 reminders list | Great | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): Today card shows a due-today count, not a list of upcoming reminders. |
| 29 | Repeating reminders count | Meh/Ok | — | Not selected | Verdict below Good. |
| 30 | Alerts rung today from a daily snapshot | Meh/Ok | — | Not selected | Verdict below Good. |
| 31 | Next milestone for timers finished | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-stats-test.js` (69) |
| 32 | Focus-hours milestone | Good | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): Focus goals card shows hours and goal progress; no milestone ladder. |
| 33 | Daily focus goal ring | Brilliant | — | **Added** | Section 1 #36 · tested in `tests/round223-backups-stats-test.js` |
| 34 | Reset today's counters in one tap | Worse | — | Not selected | Verdict below Good. |
| 35 | Notes added this week | Good | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): Counters shows all-time notes added; no this-week count. |
| 36 | Export a stats JSON snapshot | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): Export CSV and Copy summary exist; no JSON snapshot export. |
| 37 | Export stats as a Markdown report | Great | 45% | Not added (25–49%) | Outside the under-25% add rule (45% overlap): Copy summary copies plain-text stats; no Markdown report. |
| 38 | Add the new stats to the CSV export | Great | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): statsCsv exports 7 metrics; focus hours, streak, note words and saved lists are missing. |
| 39 | Daily snapshot history with deltas | Brilliant | — | **Added** | Section 1 #37 · tested in `tests/round223-backups-stats-test.js` |
| 40 | Copy a single stat row | Meh/Ok | — | Not selected | Verdict below Good. |
| 41 | Compact stats mode (one list, no cards) | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-stats-test.js` (69) |
| 42 | Reorder stats cards and remember the order | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-stats-test.js` (69) |
| 43 | Updated timestamp with a Refresh button | Meh/Ok | — | Not selected | Verdict below Good. |
| 44 | Screen-reader table fallback for the cards | Great | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-stats-test.js` (69) |
| 45 | Click a card to open its tab | Great | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-stats-test.js` (69) |
| 46 | Empty-state quick actions | Great | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): First-run quick start card offers Start a timer and Make a note; Stats has no empty-state actions. |
| 47 | Storage breakdown by section | Meh/Ok | — | Not selected | Verdict below Good. |
| 48 | Focus score combining timers, tasks and streak | Meh/Ok | — | Not selected | Verdict below Good. |
| 49 | Polling refresh every 30 seconds | Meh/Ok | — | Not selected | Verdict below Good. |
| 50 | Animated count-up on every stats card | Worse | — | Not selected | Verdict below Good. |

### App-wide (idea prototypes: 50)

| # | Prototype | Verdict | Overlap | Status | Added details |
|---|---|---|---|---|---|
| 1 | Pin favourite commands to the top of Ctrl+K | Good | 45% | Not added (25–49%) | Outside the under-25% add rule (45% overlap): Palette already ranks recent commands first and saves recents; no pin list. |
| 2 | Back / forward tab history (Alt+Left / Alt+Right) | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-appwide-test.js` (79) |
| 3 | Palette "Did you mean" hint when nothing matches | Good | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): Palette fuzzy search can match typos; the empty state says No match with no suggestion. |
| 4 | Tab-switch HUD flash after Alt+1…Alt+0 | Meh/Ok | — | Not selected | Verdict below Good. |
| 5 | Live tab tooltips: running timers, due reminders, next alarm | Great | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): Tab titles show Label (Alt+N) only; the timer badge and aria-label are separate. |
| 6 | Typing "?" in the palette shows a shortcut cheatsheet | Great | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-appwide-test.js` (79) |
| 7 | Palette commands to open the backups or data folder | Good | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): Palette has Back up now and Settings: Backups; OVERLAY.backupOpen exists; no folder commands. |
| 8 | Hold Alt to show quick-key badges on the tabs | Good | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): Tab tooltips already list Alt+1 to Alt+0; no hold-Alt badge overlay. |
| 9 | Shortcut conflict summary across every saved hotkey | Good | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): Main rejects an already-used keybind on save; no summary across saved hotkeys. |
| 10 | F1 opens the Help card for the current tab | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): Help.open(state.tab) exists via the ? button and palette; F1 is not bound. |
| 11 | Backup checksum stamp verified on restore | Great | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-backups-test.js` (87) |
| 12 | Data health: one click moves extra duplicate notes to Trash | Good | 45% | Not added (25–49%) | Outside the under-25% add rule (45% overlap): Health dialog lists duplicate groups with Open buttons and Trash exists; no one-click move. |
| 13 | Preview which backups are removed when lowering "Backups to keep" | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-backups-test.js` (87) |
| 14 | Backup verify scan: OK / Check / Broken badge per file | Good | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): inspectBackup exists for the Study Backup doctor; backup rows are not verified. |
| 15 | Automatic backup once after a version change | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-backups-test.js` (87) |
| 16 | Corrupt state recovery keeps a copy and starts fresh | Brilliant | — | **Added** | Section 1 #1 · tested in `tests/round223-time-test.js` |
| 17 | Import a settings-only file without touching notes or timers | Great | 40% | Not added (25–49%) | Outside the under-25% add rule (40% overlap): Export settings only exists (format overlay-settings); import explicitly rejects that format. |
| 18 | Import guard: reject JSON deeper than 32 levels or larger than 5 MB | Good | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): Import checks file size (8 MB plain, 300 MB with media); no 5 MB cap for media or JSON depth check. |
| 19 | Small "text only" backup option (no images) | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-backups-test.js` (87) |
| 20 | Reset all settings (keep data) from Settings with confirm | Good | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): Reset UI resets settings.ui only; no all-settings reset. |
| 21 | First-run 3-step quick start card | Brilliant | — | **Added** | Section 1 #2 · tested in `tests/round223-time-test.js` |
| 22 | One-time "What's new" card after a version change | Great | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-appwide-test.js` (79) |
| 23 | Help search box across all cards | Great | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): Each Help card has its own search box; no search across cards. |
| 24 | Copy a help card as Markdown | Good | 45% | Not added (25–49%) | Outside the under-25% add rule (45% overlap): Copy button copies the card as plain text. |
| 25 | Help card "Open tab" button | Good | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): Help opens from tabs via ? and palette; no Open-tab button inside the card. |
| 26 | Click the footer next-event chip to open that module | Good | 45% | Not added (25–49%) | Outside the under-25% add rule (45% overlap): Footer already shows Next: label but it is a plain span. |
| 27 | Pause all alerts for 15 minutes from the title bar | Great | 60% | Not added (50–74%) | Double-checked, not added (60% overlap): Title-bar DND bell mutes sounds (indefinite); Settings has DND 30 min / 1 hour / off and Sound has Silence 1 hour. |
| 28 | Tray tooltip shows a live summary | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-appwide-test.js` (79) |
| 29 | Timer tab badge tooltip lists running timers | Good | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): Badge shows a count and the tab aria-label says Timer, N running; the tooltip is static. |
| 30 | "While you were away" summary after the overlay was hidden | Meh/Ok | — | Not selected | Verdict below Good. |
| 31 | Global search also lists settings pages and commands | Great | 45% | Not added (25–49%) | Outside the under-25% add rule (45% overlap): Ctrl+K palette lists settings tabs and commands; Ctrl+Shift+F search modal searches notes, checklists and folders only. |
| 32 | Typo-tolerant fuzzy search in the global search modal | Good | 35% | Not added (25–49%) | Outside the under-25% add rule (35% overlap): Palette uses fuzzyPositions; searchAll is substring only. |
| 33 | Scope chips (Notes / Checklists / Folders / Settings) in global search | Good | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): Search modal shows three result groups; no scope chips or counts. |
| 34 | Palette query history (last 5 searches) | Meh/Ok | — | Not selected | Verdict below Good. |
| 35 | Palette keyword jump to a settings row | Good | 40% | Not added (25–49%) | Outside the under-25% add rule (40% overlap): Palette opens settings pages and each panel has a search box; no keyword-to-row jump. |
| 36 | Start a timer from any checklist item | Great | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-appwide-test.js` (79) |
| 37 | Send a finished timer's note to Notes as a new note | Good | 10% | **Added** | Section 2 · overlap 10% · tested in `tests/round223-ideas-appwide-test.js` (79) |
| 38 | Send a calc result into a note | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-appwide-test.js` (79) |
| 39 | Unified quick-add: "t ", "r ", "l ", "n " prefixes in one box | Great | 45% | Not added (25–49%) | Outside the under-25% add rule (45% overlap): Palette handles note: capture, natural timer text and inline sums; no t/r/l prefixes. |
| 40 | Global undo stack for the last 10 actions | Good | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): Local undo exists (timer delete, stopwatch reset, note move, slider undo); no global Ctrl+Z stack. |
| 41 | Reject unsafe backup file names before restore or delete | Great | 85% | **Marked, not added** (75%+) | Already in the app (85% overlap): backups.read and backups.remove accept only NAME_RE/DIR_RE names, so path traversal names are refused. |
| 42 | Error-toast dedupe (same message once per 5 s) | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-appwide-test.js` (79) |
| 43 | Deferred tab rendering (paint a tab on first open) | Good | 10% | Skipped after check | Skipped after check. `init()` runs before the add-on scripts load, and each tab already paints when it first opens. Deferring the first paint would need a core `app.js` change for no visible gain. |
| 44 | PIN lock after 10 idle minutes | Worse | — | Not selected | Verdict below Good. |
| 45 | Anonymous usage telemetry with an opt-out | Worse | — | Not selected | Verdict below Good. |
| 46 | Compact density mode toggle | Good | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): Text size slider exists; no density setting. |
| 47 | "Terminal" monospace font option for the whole shell | Good | 20% | **Added** | Section 2 · overlap 20% · tested in `tests/round223-ideas-appwide-test.js` (79) |
| 48 | Icons on the 10 tool tabs | Good | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): Tool tabs are text only; Checklist sub-tabs and Study modules use drawn icons. |
| 49 | Larger focus ring option (2 px -> 3 px) with contrast check | Good | 25% | Not added (25–49%) | Outside the under-25% add rule (25% overlap): Some controls have a 2px focus-visible outline; no setting or contrast check. |
| 50 | "Skip to panel" link and a polite live-region tab announcement | Good | 15% | **Added** | Section 2 · overlap 15% · tested in `tests/round223-ideas-appwide-test.js` (79) |

### Prototype modules (26)

| # | Module prototype | Verdict | Overlap | Status | Note |
|---|---|---|---|---|---|
| 1 | Flashcards [🃏] | Brilliant | ~100% | **Marked, not added** | Already in the app (Study tab: flashcards). See section 3. |
| 2 | Pomodoro planner [🍅] | Great | 92% | **Marked, not added** (75%+) | Already in the app (92% overlap): Study tab already runs a built-in Pomodoro planner (start, focus, break, cycles with a timeline) and can turn the plan into timers; only the optional long break after the last cycle differs. |
| 3 | Unit converter [📐] | Great | 100% | **Marked, not added** (75%+) | Already in the app (100% overlap): Study tab built-in Unit converter converts length, mass and temperature with the same categories, units and matching-category error. |
| 4 | Weighted grade calculator [📊] | Great | 100% | **Marked, not added** (75%+) | Already in the app (100% overlap): Study tab built-in Weighted grade computes the weighted grade, letter and weight warning, and the new 2.23 grade-target calculator extends it. |
| 5 | Habit streak tracker [🔥] | Great | 100% | **Marked, not added** (75%+) | Already in the app (100% overlap): Study tab built-in Habit streak shows current streak, best streak, last-30-day rate and multiple habits from done dates. |
| 6 | Study time log [⏱️] | Great | 100% | **Marked, not added** (75%+) | Already in the app (100% overlap): Study tab built-in Study time log totals minutes per subject with percentages and top subject. |
| 7 | Citation formatter [📚] | Good | 100% | **Marked, not added** (75%+) | Already in the app (100% overlap): Study tab built-in Citation formatter makes APA or MLA references with in-text forms from the same inputs. |
| 8 | Monthly budget checker [💷] | Good | 100% | **Marked, not added** (75%+) | Already in the app (100% overlap): Study tab built-in Monthly budget compares planned spending with income, lists category shares and shows left or over budget. |
| 9 | Backup doctor [🩺] | Great | 100% | **Marked, not added** (75%+) | Already in the app (100% overlap): Study tab built-in Backup doctor inspects pasted backup JSON, counts items, flags bad format or unsafe keys; Backups also validates real files. |
| 10 | Event countdown [🗓️] | Meh/Ok | — | Not selected | Verdict below Good. |
| 11 | Markdown table from CSV [📋] | Meh/Ok | — | Not selected | Verdict below Good. |
| 12 | Text tools [🔤] | Good | 100% | **Marked, not added** (75%+) | Already in the app (100% overlap): Study tab built-in Text tools counts words, characters, sentences, reading time and top words; Notes meta also shows word count and reading time. |
| 13 | Random topic picker [🎲] | Meh/Ok | — | Not selected | Verdict below Good. |
| 14 | Formula sheet lookup [🧮] | Good | 100% | **Marked, not added** (75%+) | Already in the app (100% overlap): Study tab built-in Formula lookup searches the same kind of built-in formula list and can copy a formula to Calc. |
| 15 | Ambient sound mixer [🌧️] | Worse | — | Not selected | Verdict below Good. |
| 16 | Mini task board [🗂️] | Worse | — | Not selected | Verdict below Good. |
| 17 | Typing speed test [⌨️] | Great | 5% | **Added** | Section 2b · overlap 5% · tested in `tests/round223-ideas-study-test.js` (84) |
| 18 | Date calculator [📅] | Great | 10% | **Added** | Section 2b · overlap 10% · tested in `tests/round223-ideas-study-test.js` (84) |
| 19 | Priority matrix [🎯] | Good | 10% | **Added** | Section 2b · overlap 10% · tested in `tests/round223-ideas-study-test.js` (84) |
| 20 | Number base converter [🔢] | Meh/Ok | — | Not selected | Verdict below Good. |
| 21 | Routine planner [🧭] | Great | 30% | Not added (25–49%) | Outside the under-25% add rule (30% overlap): Study tab Pomodoro planner already schedules timed blocks from a start time with an end time and timeline rows; the routine version adds arbitrary steps and a checklist, so about a third is shared. |
| 22 | Quadratic solver [📈] | Great | 8% | **Added** | Section 2b · overlap 8% · tested in `tests/round223-ideas-study-test.js` (84) |
| 23 | Bionic reading converter [👓] | Good | 5% | **Added** | Section 2b · overlap 5% · tested in `tests/round223-ideas-study-test.js` (84) |
| 24 | Text diff checker [🔍] | Good | 10% | **Added** | Section 2b · overlap 10% · tested in `tests/round223-ideas-study-test.js` (84) |
| 25 | Checklist extractor [☑️] | Great | 85% | **Marked, not added** (75%+) | Already in the app (85% overlap): The 2.23 Notes "Send tasks" action already extracts Markdown task lines with their done state into a new checklist; only TODO:/TASK: lines are not picked up. |
| 26 | Readability scorer [📖] | Good | 15% | **Added** | Section 2b · overlap 15% · tested in `tests/round223-ideas-study-test.js` (84) |

## 6. Files touched for the added work

- Add-on layer: `app/ideas-kit.js` (shared helpers: side-table storage, safe render wrappers, toasts, copy, DOM helpers), `app/ideas-pack.js` (shared pack: the side tables travel with the saved state, backups, export files, import and restore under the state key `__ideas`), `app/ideas.css`, and 18 area files `app/ideas-*.js` + `app/ideas-*.css` (timer, stopwatch, alarm, reminders, calc, checklist, savedlists, notes, study, sound, alerts, ui, update, focus, bar, backups, stats, appwide), loaded by `app/index.html` after `app.js`.
- Shared files changed for the added ideas: `app/tools.js`, `app/tools-calc-ui.js` (Calc functions and UI), `app/tools-check.js`, `app/tools-check-ui.js` (checklist fields and views), `app/notes-md.js`, `app/notes-core.js`, `app/notes-ui.js`, `app/notes-tools.js`, `app/notes-text.js`, `app/notes-blocks.js` (Notes), `app/app-alerts.js`, `app/alert.js`, `app/red.css`, `app/fade.css`, `electron/alerts.js` (Alerts, incl. custom reminder snooze minutes on the popup cards), `app/app-backups.js`, `electron/backups.js` (Backups + side-table pack on restore), `app/app-stats.js` (Stats), `app/app-core.js`, `app/app.js` (state save, backup, import and export hooks for the side-table pack), `electron/updater.js` (Update), `electron/main.js` + `electron/preload.js` (desktop bridges), `app/overhaul-ui.js` (version fallback 2.23.0).
- Brilliant additions (first pass): `app/shared.js`, `app/overhaul-core.js`, `app/app-core.js`, `app/app-tools.js`, `app/app-palette.js`, `app/app-settings.js`, `app/app-bar.js`, `app/app-backups.js`, `app/app-stats.js`, `app/app.js`, `app/overhaul-ui.js`, `app/overhaul.css`, `app/help.js`, `app/index.html`, `app/styles.css`, `app/notes.css`, `app/tools.css`, `electron/main.js`.
- Tests: `tests/round223-ideas-*-test.js` (19 new files, 1,586 checks, including the shared side-table pack test) plus the 5 `tests/round223-*-test.js` files from the Brilliant pass; `tests/tools-test.js` updated for the new stats fields; `package.json` test script runs all of them. `npm test`: 2,431 checks pass.
- Overlap checks: `triage/output-A.json` … `output-E.json`, `triage/output-M.json`; ledger builder and ledger: `prototypes/build-ledger-2.23.js`, `PROTOTYPE-LEDGER.md`; release notes: `OVERHAUL-2.23.0.md`.
- Version: `package.json`, `package-lock.json` and `APP_VERSION_FALLBACK` set to 2.23.0.

Not checked in this Linux VM: the real Electron window, the tray menu and tooltip, native window snap and bar peek, Windows notifications, the Windows PowerShell fullscreen detector, the real backup bridge on disk, and the installer.
