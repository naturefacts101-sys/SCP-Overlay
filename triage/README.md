# Round 2.23 overlap checks

These files record the overlap check for every Great and Good prototype of the 2.23 round, done before adding them.

- `output-A.json`: Timer, Alarm, Stopwatch, Reminders (153 rows)
- `output-B.json`: Calc, Checklist, Saved lists (122 rows)
- `output-C.json`: Notes, Study, Sound, Tones (156 rows)
- `output-D.json`: Alerts, UI, Update, Focus (147 rows)
- `output-E.json`: Bar, Backups, Stats, App-wide (158 rows)
- `output-M.json`: the 19 Great/Good lab module prototypes

Each row has the prototype name, verdict, an overlap % (how much of the idea the working tree already provides), a band (`<25`, `25-49`, `50-74`, `75+`), a short reason, the existing app code that covers it, and a suggested place to implement it.

Rule for this follow-up: add Great and Good prototypes only when overlap is under 25%. Every `<25` idea and lab module was added except one idea ("Deferred tab rendering (paint a tab on first open)"), which was skipped after check. Rows at 25% or more were not added. See `PROTOTYPE-LEDGER.md` for the result.
