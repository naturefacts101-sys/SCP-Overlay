# Prototype round 2.23 — result spec

This round runs after Overlay 2.22.0. It is an **idea prototype round**, like `PROTOTYPES-2.18.md`.
No app source file is changed by this round.

## What is an idea prototype?

One row is one feature or improvement idea. Each row has a small working prototype (a few lines
of JavaScript) that was **run** to see what the idea would do. The `detail` field records the
real input and the real observed output, not a promise.

- `basis: "helper"` — the check calls at least one real app helper loaded from `app/` or
  `electron/` (`OverlayShared`, `Tools`, `ToolsCore`, `ToolsCheck`, `OverlayOverhaul`,
  `require('./app/notes-md.js')`, `require('./app/notes-zip.js')`, `electron/updater.js`,
  `electron/backups.js`, and any pure function copied verbatim with its file named). The new
  part of the idea is often a small local model next to that helper call; the `detail` text
  says what was run, and names any part that the app does not do yet.
- `basis: "standalone"` — the check calls no app helper and runs a stand-alone prototype of
  the idea (logic model), because the idea is UI-level or needs a missing engine. It must
  still show a real input → output result, and say what is a prototype only.

## Result row

```json
{
  "module": "Timer",
  "name": "Short idea name (unique in the file)",
  "verdict": "Great",
  "tags": ["QOL", "Customization"],
  "basis": "helper",
  "detail": "input -> observed output (short, factual, <= 240 chars)"
}
```

Prototype-module rows (`results-module-prototypes.json`) have no `basis` field.

## Allowed verdicts (5 levels, best to worst)

| Verdict | Meaning |
|---|---|
| `Brilliant` | Standout idea. High value, clear fit, worth building early. |
| `Great` | Strong idea with clear value. |
| `Good` | Useful; worth adding when convenient. |
| `Meh/Ok` | Works, but small value, overlaps an existing feature, or is uncertain. |
| `Worse` | Bad trade-off (clutter, risk, distraction) or needs a missing engine/feature. |

Use every level where it is honest. Do not make everything `Brilliant`.

## Allowed tags (suffixes; 1 or more per row, no repeats)

- `QOL` — small daily-use improvement
- `Performance` — speed, memory, size, responsiveness
- `Look/Feel` — visual style, layout, motion
- `Accessibility/Ease of use` — easier to use or easier to reach
- `Customization` — user-choice settings
- `Integration` — links between modules or with outside tools
- `Onboarding` — helps a new user learn or start
- `Notifications` — alerts, reminders, badges, sounds
- `Security` — safety, permissions, validation
- `Data` — exports, backups, storage, sync, import

## Module names (exact)

The app's 18 areas: `Timer`, `Alarm`, `Stopwatch`, `Reminders`, `Calc`, `Checklist`,
`Saved lists`, `Notes`, `Study`, `Sound`, `Tones`, `Alerts`, `UI`, `Update`, `Focus`, `Bar`,
`Backups`, `Stats`. App-wide rows use `App-wide`.

## Rules

1. 50 rows per module, in 10 batches of 5 (mark them `Batch 1 (1-5)` … `Batch 10 (46-50)` in the runner).
2. New ideas only. Do not re-propose a feature the 2.22.0 app already does. An extension of an
   existing feature is fine when the name says what is new. Do not repeat ideas already in
   `PROTOTYPES-2.18.md` without a clear new twist.
3. Every row is tested by the runner script. If a prototype throws or shows a bad trade-off,
   mark it `Worse` (or `Meh/Ok`) and say why. Never invent output.
4. Runner must self-check at the end: row count, valid verdicts, valid tags, unique names,
   detail 8 to 240 chars, no raw random ids in detail. Exit non-zero on failure and print a
   short summary.
