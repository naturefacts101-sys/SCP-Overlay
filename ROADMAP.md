# Overlay roadmap (rebuilt from the 2.7.0 review)

The original 2.7.0 report is no longer in the chat workspace, so this list was rebuilt from the
work itself. The change and feature numbers below are the ones this build follows.

## "What I would change next (in order)" — shipped in 2.8.0

1. **Shared code** — `app/shared.js` holds every limit, normalizer and default. Renderer and main
   process use the same rules (`window.OverlayShared` / `require`).
2. **Split the renderer and main** — renderer: `app-core`, `app-alerts`, `app-tools`, `app-bar`,
   `app-settings`, `app-notes`, `app-backups`, `app-stats`, `app-palette`, `app`; tools: `tools`,
   `tools-check`, `tools-calc-ui`, `tools-check-ui`; main: `main`, `alerts`, `backups`, `ghost`;
   preloads for the alert and module windows.
3. **Table-driven `load()`** — every saved key has one loader in `LOADERS`; a bad key cannot stop
   the rest. Invalid items are dropped before the list cap is applied.
4. **Unified alert window** — one `alert.html` page shows the fade card, finished card and red
   screen. Old `fade.*` / `redalert.*` files are removed.
5. **Error log + auto-backup** — renderer and main errors go to `overlay-errors.log`; a backup is
   written at most once per 10 minutes when data changes.

## Feature list — follows this numbering

| # | Feature | Version |
|---|---------|---------|
| 1 | Backup manager + "Backups to keep" (1–20) + error log viewer | 2.9.0 |
| 2 | Custom timer presets | 2.9.0 |
| 3 | Timer repeat count | 2.9.0 |
| 4 | Global quick-timer hotkey | 2.9.0 |
| 5 | Search / filter (timers, alarms, reminders, saved lists, notes) | 2.9.0 |
| 6 | Notes tab | 2.9.0 |
| 7 | Quiet hours | 2.9.0 |
| 8 | Checklist templates, duplicate, progress | 2.10.0 |
| 9 | Calc line edit | 2.10.0 |
| 10 | Theme presets | 2.10.0 |
| 11 | Alarm weekdays | 2.10.0 |
| 12 | Pin / favourite (timers and notes) | 2.10.0 |
| 13 | Stopwatch lap stats + copy | 2.10.0 |
| 14 | Import merge | 2.10.0 |
| 15 | Auto-backup | done in 2.8.0 (change 5) |
| 16 | Command palette (Ctrl+K) | 2.11.0 |
| 17 | Stats tab | 2.11.0 |
| 18 | Notes overhaul (features 1–5 below) | 2.13.0 |

Polish passes: 2.12.0 (first full pass), 2.12.1 (second full pass + audit fixes) and 2.12.2
(checklist bar: new-list buttons always visible; 6+ lists use a dropdown).

## Notes overhaul — 2.13.0 (features 1–5)

1. **Folders and nested notes** — unlimited folder depth with a warning after 5 levels, a folder
tree in the big Notes view, folder filter in the card, rename/delete (notes move up one level),
and notes keep their folder when restored or merged.
2. **Block editor with Markdown** — text, image, drawing, horizontal and vertical separators
(1–32 px), coloured zones and rows of up to 4 columns. Dependency-free Markdown engine
(`app/notes-md.js`): headings, bold/italic/strike, code, fences, quotes, nested and task lists,
tables, quotes, `==text==` / `==green|text==` highlighter boxes in 5 colours, web links, note links,
module tab links, `[[Wiki Title]]` links, bare URLs. Line-based live preview: click a line to edit
it raw, other lines stay formatted. Typed raw HTML works; pasted HTML is blocked until Allow HTML.
3. **Images and drawings** — add with a file picker or drag them into a note; resize with the
corner handle; crop; draw on top on a separate layer; drawing pad blocks; PNG/JPEG/WebP/GIF in,
PNG default with optional conversion; a warning for images over 10 MB. Files live in
`userData/media/`.
4. **Links** — per-link browser pick (Edge, Brave, Chrome, Firefox, default), browser paths in
Notes settings with Detect and Browse, safe fallback to the default browser, only http/https open.
5. **Save/lock and the big Notes view** — the Save button locks a note: read-only, links open
with one click, Delete is off, Unlock brings editing back. Ctrl+Click opens links while editing.
Big Notes view grows the window to 1120×760 (card size is restored on close, and it is refused in
bar mode). Spider-web view draws notes as dots, internal links as lines and top-level folders as
coloured groups; drag to move, scroll to zoom, click a dot to open its note. A separate
Obsidian-style live preview test lives in Notes settings.
6. **PureRef-style free board** — not in this version; kept as its own module for later.

Backups and export: backups with note media become a folder (`state.json` + `media/`), older
JSON-only backups still restore; export/import carry a `media` map and allow 300 MB with media,
while text-only files keep the old 8 MB limit. Import/merge saves embedded media and never
trusts imported `htmlOk` (raw HTML stays blocked).

In 2.14.0 the note editor got a right-side chip rail (Text box, Image, Drawing, H line, V line,
Zone, Row) that adds blocks by click or drag, floating hover-only block tools, and separators that
join edge to edge: a vertical separator fills its column or row and touches the horizontal lines
above and below and the horizontal lines inside its columns. A V line click makes a two-column
split with a line; dropping it on a Row puts a line between that row's columns. A Row opens its
tools with the small Row ▾ handle at its top right.

In 2.15.0 the note editor can rebuild the reference layout: a full-width H line, a V line that
touches it, an image on the left with text on the right, and a full-width text box below. A V line
click makes a split row with two tall empty drop columns; chips, images and text can be dropped
into either side, and the line column has its own width so it never covers the image resize handle
or text. Drag the line left or right to set uneven column widths; double-click it to make the
columns equal. Image and drawing hover bars have Text beside, which wraps the picture and a new
text box in a two-column row. The toolbar adds H1/H2/H3 headings, Text size A−/A+ (Small, Normal,
Large, Extra large), and Undo/Redo buttons; the Heading chip adds a heading text box. Delete
confirmations are themed dialogs inside the app (Cancel focused, Esc cancels, focus stays in the
dialog). Ctrl+Z undoes and Ctrl+Shift+Z or Ctrl+Y redoes in the note editor and in both drawing
pads, including deleted blocks, columns, images and drawings (media files are restored). Row
tools float above the row, label the line column, and scroll sideways in narrow windows.

In 2.16.0 Notes gained drag and drop in Big view, folder chips, parent folders, fullscreen,
button sizes and Markdown export. Drag a note onto a folder to move it in, drag a note or folder to
the drop zone at the bottom of the tree to move it to the top level, and drag a folder onto another
folder to put it inside (a folder cannot go into itself or its own subfolder). Each folder row has
a ⤒ button that makes a new parent folder around it. Folder chips replace the folder dropdowns: a
row of big top-level chips opens rows of child chips under the open folder, in the card filter and
in the note editor; a folder chip shows the notes in that folder and its subfolders. Fullscreen
fills the screen with no frame or title bar: the top-bar button, a button in the Big view sidebar,
F11 toggles it and Esc leaves it; it is off in bar mode. The control size setting (Small, Medium,
Large) changes Notes buttons, folder rows, icons, chips, toolbar and sidebar width; sibling row
buttons keep their space so the tree never shifts on hover or drag. Notes export as Markdown: one
note with the Export button, or every folder and note in one file from Notes settings; images and
drawings are embedded, with a save dialog in the desktop app and a browser download otherwise.
Big view stacks the folder tree above the note under 640 px, and wide screens (2K/4K) get a wider
note plus larger controls on 4K.

In 2.17.0 Notes gained folder pages (disambiguation pages), folder links and a back pill, and the
desktop app gained a startup splash and Windows .exe builds. Ctrl+Click a folder chip, a tree
folder row or a folder name in the Big view panel to open its folder page in Big view: a read-only
page labeled `Folder page · Disambiguation` with a breadcrumb, a note total, "In this folder"
notes, one section per child folder with its subtree notes, and `+ New note here`. Insert link has
a `Folder page (lists its notes)` option; folder links use `[label](overlay:folder/<id>)` and
`[[folder:Folder name|words]]` (plain `[[Folder name|words]]` also finds a folder when no note has
that title). Opening a note, folder page or web link from a note, folder page or web link pushes
the previous place on a small back stack (30 max); a `‹ Back to ...` pill at the top of the editor
or folder page returns there. A web link sets a `Back to note` pill when the stack is empty.
Folder chips and tree arrows use one `▸` glyph and rotate 90° when open; a 150 ms transform-only
Web Animations API tween runs on the clicked arrow when motion is on and nothing runs when motion
is off. Ctrl+Click on a tree folder row opens its page without collapsing it; Ctrl+Enter on a
focused folder chip, tree folder or editor folder chip does the same. The desktop app
opens a small frameless transparent SCP splash window (emblem, OVERLAY, progress bar) and
cross-fades it into the main window on `ready-to-show` (300 ms, 600 ms fallback); `splash.html`
also self-finishes at 1300 ms. Windows builds now name artifacts `Overlay-Setup-<version>.exe`
(NSIS) and `Overlay-Portable-<version>.exe` (portable); both are unsigned.

In 2.18.0 Notes gained easier delete, Jump links and markers, ZIP export with working relative links,
and the 41 worked suggestions from the 2.16.0 suggestions pass plus improvements to the 2 marginals
and 6 of the 7 rejected ideas. Delete is now in the editor header, on folder pages, on every card
(and still in the tree with a ×); after a delete an Undo delete bar brings the note and its images
back for 8 seconds. Jump links are `[label](overlay:jump/<markerId>)`: select words, press Jump,
pick a marker (or add one from the same dialog), Ctrl+Click while editing or one click when saved.
A missing marker shows red. Markers are blocks with an editable name and Copy link; they also exist
in the + Add block menu and the chip rail; the `?` Markdown cheat sheet lists the syntax. Markdown
export turns jumps into anchors; ZIP bundles have one `.md` per note, folder `index.md` pages,
`assets/` for images and relative links. Export opens one dialog with a format list, file name and
live preview: note (md, txt, zip), folder (md, zip) and all notes (md, zip). The optional
`exportCountInName` setting adds the note count to exported names. 41 suggestions: search
highlight and shown/total count, sidebar match count, Ctrl+F search, A–Z sort, compact density,
word count, Ctrl+S lock, Copy MD / Copy text, cheat sheet, editor and card duplicate, chip arrows
and click-again toggle, card path click, collapse/expand all, drop hints, Undo move, note-on-note
drop, Ctrl+drag copy, drag hover auto-expand, double-click title bar fullscreen, fullscreen toast,
folder export, .txt export, table of contents, export preview, hide/show and resizable sidebar,
tree arrow focus, focus rings, persistent sidebar width, Undo delete, Ctrl+Shift+N, recent notes,
invalid-drop feedback, button-size reset, accent tree lines, card hover lift and active-row bars.
The 2 marginals were iterated: the folder chip now has a small + button (replacing double-click),
and the note count is opt-in (off by default). Rejected re-pass: folder colours are now saved and
shown in tree, chips and folder page; fullscreen title bar auto-hides and returns at the top edge;
Start in fullscreen is an opt-in setting; cards show the leaf folder name with the full path in a
tooltip; transient status messages clear after 6 s (useful messages stay); chevrons were already
reworked in 2.17.0. Footer fullscreen button stays rejected.

## Archives

- `archive/v2.7.0/` + `Overlay-source-v2.7.0.zip` (original, kept as is)
- `archive/v2.8.0/` + `Overlay-source-v2.8.0.zip` (changes 1–5)
- `archive/v2.9.0/` + `Overlay-source-v2.9.0.zip` (features 1–7)
- `archive/v2.10.0/` + `Overlay-source-v2.10.0.zip` (features 8–14)
- `archive/v2.11.0/` + `Overlay-source-v2.11.0.zip` (features 16–17)
- `archive/v2.12.0/` + `Overlay-source-v2.12.0.zip` (polish pass 1)
- `archive/v2.12.1/` + `Overlay-source-v2.12.1.zip` (polish pass 2, final)
- `archive/v2.12.2/` + `Overlay-source-v2.12.2.zip` (checklist bar: new-list buttons always visible; 6+ lists use a dropdown)
- `archive/v2.13.0/` + `Overlay-source-v2.13.0.zip` (Notes overhaul: features 1–5; folder backups + media)
- `archive/v2.14.0/` + `Overlay-source-v2.14.0.zip` (Notes editor feel pass: chip rail, drag-drop blocks, touching separators)
- `archive/v2.15.0/` + `Overlay-source-v2.15.0.zip` (Notes reference layout, V line drag resize, headings/text size, themed confirms, universal undo/redo)
- `archive/v2.16.0/` + `Overlay-source-v2.16.0.zip` (Notes drag and drop, folder chips, parent folders, fullscreen, button size setting, Markdown export, 2K/4K layout)
- `archive/v2.17.0/` + `Overlay-source-v2.17.0.zip` (folder pages + folder links, back pill, animated chevrons, startup splash, Windows .exe builds)
- `archive/v2.18.0/` + `Overlay-source-v2.18.0.zip` (notes delete + undo, Jump links/markers, ZIP export bundle, 41 suggestions + 2 marginal improvements + reworked rejected ideas)

## Verification notes

- Node checks: `node tests/tools-test.js` (80/80), `node tests/main-stub-test.js` (102/102),
  `node tests/backups-test.js` (20/20), `node --check` on every JS file.
- Browser checks run in the preview browser with `tests/overlay-mock.js` standing in for the
  Electron preload (boot, all tabs, palette, stats, timers, alarms, reminders, stopwatch, calc,
  checklist, notes, backups, merge, import/export, quiet hours, theme presets, alarm days, pins,
  lap stats, calc edit, filters, help, 170% text scale overflow sweep).
- Pen / break checks: XSS payloads in every text field and import path (no script ran, all shown
  as text), junk in localStorage (falls back to clean defaults), oversized imports (all caps and
  text limits hold), prototype pollution attempts (no effect), bad hotkeys rejected, backup file
  names validated against traversal, IPC channel coverage (52 preload channels all handled),
  CSP blocks outside scripts, no inline event handlers.
- Daily-use simulation: alarm due now, reminder due now and marked done, 1 s timer with 2 repeats,
  stopwatch with laps and reset, checklist from template with ticks, saved list, duplicate, calc
  line edit and saved sheet, notes add/pin/edit/copy, palette jumps, stats counters, manual
  backup, export, reload persistence.
- Audit fixes in 2.12.1: quick hotkey now pushed to main on boot; sound and template lookups no
  longer read prototype keys; timer draft repeat count loads again; hotkey capture click-outside
  writes the right status line; backup delete/save failure messages are kept; merge skips
  prototype keys in `cleanDone`; reminder done from a detached module counts in Stats; alarm fade
  waits for an active fade and saves its slot; Saved lists has a help entry; stopwatch laps cap at
  200 in a live session; footer text stays readable at large text sizes.
- 2.13.0 checks: `node tests/tools-test.js` (80/80), `node tests/main-stub-test.js` (127/127,
  includes media files, open-link, browser detect/browse, big Notes view bounds, media export/import,
  media folder backups and the split backup read / restore-media step), `node tests/backups-test.js`
  (20/20), `node tests/notes-test.js` (44/44:
  Markdown engine, sanitizer, chunks, saved-data rules, media store), `node --check` on every JS file.
- 2.13.0 browser checks (preview browser + `tests/overlay-mock.js`): Notes tab, card list/editor,
  Markdown live preview, toolbar wrap and highlights, link/table/tree dialogs, lock/unlock and
  single-click vs Ctrl+Click links, folder creation/nesting warning/rename, big view + sidebar tree,
  web view canvas, image add/crop/draw-on-top/drawing block, pasted-HTML block banner and Allow /
  Insert as text / Cancel, >10 MB image warning, note delete removes unused media, bar mode closes
  the big view, settings dialog (Detect/Browse, format), preview-test dialog (Esc handling), export
  payload with media map. Screenshots: `shots/notes-card-list.png`, `shots/notes-big-view.png`,
  `shots/notes-web-view.png`.
- 2.13.0 audit fixes: the editor now stops at the block (300), nesting (5 inside) and text
  (100000 chars) limits with a message instead of a silent cut on reload; a full storage shows
  "Not saved — storage full" and retries on the next save; folder, link, table and tree dialogs
  submit on Enter and focus the right field; backup restore writes images only after confirm and
  the safety backup; image format convert is opt-in and never changes GIFs; style edits keep the
  caret in the active line; drawings stay aligned after a later crop; unused code removed.
- 2.13.0 browser re-check after audit fixes: folder/tree/link dialog Enter and focus, block cap,
  depth cap and missing Zone/Row option at max depth, text cap, save-failure message and recovery,
  drawing position after crop (checked canvas pixels).
- 2.13.0 not exercised end to end in a real Electron window: native file pickers/dialogs, real
  browser launching, media folder backup restore through actual disk after restart, and the
  windows/macOS browser path lists (Linux candidate list ran in the stub test only).
- 2.14.0 checks: `node tests/tools-test.js` (80/80), `node tests/main-stub-test.js` (127/127),
  `node tests/backups-test.js` (20/20), `node tests/notes-test.js` (44/44), `node --check` on every
  JS file. Browser checks (preview browser + `tests/overlay-mock.js`, zero page errors): real mouse
  drags of chips with drop markers into the top level, a column and a zone; chip clicks (text focus,
  image file picker, drawing pad save, crop dialog); V line click makes a split row and drops into
  left/right columns; V line dragged onto a Row inserts a line column at the nearest column gap;
  row bar + Column / + V line / remove column; measured vertical line touches the dividers above
  and below in a row and in a split; hover bars show only for the innermost hovered block, hide
  while typing, keep layout still; move block with ↑; lock hides the rail and bars, unlock brings
  them back; rail sticks below the sticky toolbar on scroll; narrow 380 px window uses the chip
  strip above the note with no sideways scroll and stacked columns with a horizontal line;
  clicking a chip reveals the new block at the end of a long note. Screenshots:
  `shots/notes-new-editor.png`, `shots/notes-big-view.png` (new).
- 2.14.0 audit fixes: the row bar could not be reached with a real mouse because it hid while crossing
  column content -> a small Row ▾ handle at the row top right opens the bar just below it; the bar
  also stays open when clicked and closes on an outside click; toolbar sits above block bars;
  drop markers stayed on screen over the toolbar or another non-canvas spot -> markers clear; dropping
  a non-line chip onto a V line column could corrupt the layout -> rejected; a horizontal divider
  inside a row column stopped 8 px short of the V line -> row gap is 0 and column dividers run edge
  to edge into the line; the V line column is 2 px wide with a wider hover hit area; V line tooltip
  and Notes help text match the Row handle and split behaviour; duplicate drop-marker code merged.
- 2.14.0 daily-use fixes: container add menus stretched across the full width as dark boxes ->
  compact dashed selects; every block showed an always-on control row that stopped lines from
  touching -> floating hover bar that hides while typing; V line blocks were short and never reached
  other lines -> flex-fill vertical line, zero gaps between blocks, line columns without the add
  menu at the bottom; column tools sat in each column and took height -> one row hover bar;
  rail could hide under the sticky toolbar -> sticks below it; narrow windows put the chips under
  the canvas -> chips sit above the note; blocks added from a chip at the end of a long note landed
  below the fold -> the note scrolls to show them; Row, V line and Zone add a short next-step hint.
- 2.15.0 checks: `node tests/tools-test.js` (80/80), `node tests/main-stub-test.js` (127/127),
  `node tests/backups-test.js` (20/20), `node tests/notes-test.js` (44/44), `node --check` on every
  JS file. Browser checks (preview browser + `tests/overlay-mock.js`, zero page errors): reference
  layout built with real UI drags (H line chip, V line chip, Image chip dragged into the left column
  with the file chooser, Text chip dragged into the right column, full-width text below; V line
  touches the H line); V line dragged to uneven widths, double-click equalised, line deleted via
  its hover bar and restored with Ctrl+Z; image resize handle next to the line resizes the image
  without changing column flex; Text beside wraps image + text and undo restores the original
  width; H1/H2/H3 and A−/A+ update the line, block tag and toolbar label, toolbar buttons disable
  on an empty note and Undo/Redo enable/disable with history; themed confirm for block, column,
  note and folder (Cancel focused, Esc/backdrop cancel, `.app` inert, Tab stays in the dialog,
  focus returns to the trigger); draw pad add/cancel, draw, Undo/Redo/Clear, Ctrl+Z/Ctrl+Shift+Z/
  Ctrl+Y, save, edit again, draw on top cancel/save, undo after save restores the old drawing file;
  fresh drawing cancel leaves no no-op undo step; deleting an image and undoing restores its
  media file; zone inside a row column receives a dropped chip; V line chip on a 1-column row and
  at a 2-column row edge; row bar labels the line column, + V line disabled when a line exists,
  4-column cap; file drags are default-prevented over title, rail, canvas and locked notes;
  Ctrl+Z in the thickness input does not undo the note; deleting the last block leaves an empty
  text block and a titled empty note survives `Shared.normalizeNote`; narrow 380 px has no
  sideways scroll, rows stack, toolbar wraps to 2 rows, row bar scrolls sideways from the left;
  big view and Notes help dialog. Screenshots: `shots/notes-new-editor.png`,
  `shots/notes-big-view.png` (new).
- 2.15.0 pen-test and daily-use fixes: V line hit area covered the left column text and image
  resize handle -> the line column is 24 px wide and holds the hit area; block bars in row columns
  and the row tools bar floated over the first line -> they float above the block/row; row bar
  clipped its left buttons when it overflowed -> starts from the left and scrolls sideways; file
  drops could navigate the window to the dropped file -> prevented everywhere and the Electron
  window may only stay on its own index page; Ctrl+Z hijacked native undo in search/thickness
  inputs -> left alone outside note fields; undo/redo during media restore could race -> busy
  guard and blocks swap before media awaits; delete/remove-column used stale indexes after the
  confirm dialog -> block/column found again by id; Text beside changed image width before the
  undo snapshot -> snapshot first; fresh drawing cancel left a no-op undo step -> snapshot popped;
  toolbar H1/A−/A+ ignored text inside rows/zones -> finds the last text block anywhere and
  disables when the note has no text; chips dropped on a zone inside a row landed outside the
  zone -> zone keeps its own drop target; markdown images showed the drawing-missing message ->
  fixed; Enter/Tab/Backspace/Delete undo steps no longer merge with typing; image resize ignores
  right-click; hidden file input removed on picker cancel; modal focus trap and focus restore;
  draw pad ignores strokes until the image layer is ready; block bars no longer collapse in very
  narrow columns; row bar and column bars keep clear of the sticky toolbar (canvas top padding).
- 2.15.0 audit fixes: a row with 4 content columns plus a V line (5 columns) lost its last column
  on reload/import/backup restore -> shared row limits (4 content columns + 1 V line, max 5) and
  the normalizer keeps them; + V line is now allowed on a 4-content-column row to match the help;
  removing a column clears pending pasted-HTML state; double-click equalise on already equal
  columns no longer adds a no-op undo step; closing a draw dialog during save removes the orphan
  file; cancelling a fresh drawing returns focus to the Drawing chip; dead empty-note hint removed;
  these 2.15.0 verification notes added.
- 2.15.0 not exercised in a real Electron window: the app menu Ctrl+Z routing, the will-navigate
  restriction, native file pickers/dialogs, tray, global shortcuts, audio, installer.
- 2.16.0 checks: `node tests/tools-test.js` (80/80), `node tests/main-stub-test.js` (151/151),
  `node tests/backups-test.js` (20/20), `node tests/notes-test.js` (48/48), `node --check` on
  every JS file. Browser checks (preview browser + `tests/overlay-mock.js`, fresh cache, zero page
  errors): real drags of a note into a folder, a note to the root drop zone, a folder into a
  folder, a folder to the root zone, and a folder onto its own subfolder (refused); drop marks and
  drag classes clear; folder buttons keep their space so the tree never shifts on hover/drag; ⤒
  parent folder (empty name stays, named creates a parent at the old level with the old folder
  inside, status shows in the sidebar footer); no-note-open sidebar status shows drag results;
  folder chips in the card filter (big top-level row, All notes / Unfiled, counts include nested
  notes, clicking opens child rows and deeper rows, selected folder and subfolders fill the card
  list) and in the note editor (rows follow the note folder, clicking a chip moves the note, No
  folder moves it out); Button size Small/Medium/Large changes CSS variables, card buttons, chips,
  card titles, sidebar width and row/icon sizes, stays open while changing, and persists in
  `overlay-state-v3`; single-note and export-all Markdown through the mock save dialog (title,
  folder path, date, note bodies, folder headings) and through the browser Blob download fallback;
  cancel and write-failure messages; fullscreen from the top-bar button, the Big view sidebar
  button, F11 and Esc, renderer event sync, bar-mode refusal, F11 blocked while a modal is open,
  fullscreen class styles, and card-view fullscreen at 2560 px keeps tabs/main/foot in a centered
  1120 px column; help rows for Fullscreen, Folder chips, Export, Drag and drop, New parent folder
  and Button size; narrow 380 px stacks the folder tree above the note with no sideways scroll;
  2K (2560x1440) and 4K (3840x2160) big view: editor 1500 px / 1900 px wide and centered, no
  overflow, and 4K raises the sidebar to 360 px, rows to 40 px, labels to 15 px, icons to 32 px and
  note text to 1.25x. Screenshots: `shots/v216-narrow.png`, `shots/v216-large.png`,
  `shots/notes-2k.png`, `shots/notes-4k.png`, `shots/v216-card-full-2k.png`.
- 2.16.0 audit fixes: Big view drag, folder and parent-folder messages were invisible with no note
  open -> a sidebar status line updates with every Notes status; Electron fullscreen -> bar mode
  overwrote the saved card size with the full display -> fullscreen exits skip the card-size
  capture (main stub checks card size after fullscreen -> bar -> card); always-on-top forced by
  fullscreen was never restored -> the main process remembers the pin state and re-applies it on
  fullscreen exit and on fullscreen -> bar (main stub 151/151); folder chip path state that was
  always derived from the selected folder was removed; dead export helper removed; fullscreen card
  view on wide screens is centered at 1120 px; help text now says editor chips move the note.
- 2.16.0 not exercised in a real Electron window: native fullscreen window bounds, monitor moves
  and restore, always-on-top behaviour, and the native save dialog for Markdown export. These are
  covered by the main-process stub tests and the browser mock only.
- 2.16.0 suggestions pass (experiments only, not in this build): see `SUGGESTIONS.md`.
- 2.17.0 checks: `node tests/tools-test.js` (80/80), `node tests/main-stub-test.js` (159/159),
  `node tests/backups-test.js` (20/20), `node tests/notes-test.js` (51/51), `node --check` on every
  JS file. Browser checks (preview browser + `tests/overlay-mock.js`, zero page errors): Ctrl+Click
  on folder chips (card filter and editor), tree folder rows and folder panel rows opens the folder
  page; folder link `overlay:folder/<id>`, `[[folder:Name|label]]` and bare `[[Name|label]]` open
  it; `+ New note here`, breadcrumb, child folder button, counts and deleted-folder cleanup work;
  back pill returns from note links, folder links, folder pages and web links (markdown and raw
  HTML `<a>` links), multi-step stack, locked-note one-click links, card `‹ Notes` clears the
  stack, deleting the open folder page goes to its parent page or pops the stack; Ctrl+Enter on a
  focused card chip, tree folder and editor chip opens the folder page; Link dialog has the Folder
  page option; folder page 1400 px, 2K (1120 px centered, no overflow), 4K (1120 px, `--nt-ts: 1.2`,
  title 25.2 px) and narrow 380 px (no sideways scroll, stacked); splash page progress 0 → 86 →
  100 %, reduced-motion sets 86 % at once, Electron user agent does not self-finish, standalone
  preview finishes at 1300 ms. Chevron perf at 1400x900: 40 tree folder toggles and 20 chip
  open/close cycles gave avg 16.67 ms, p95 16.7–16.8 ms, max 16.8 ms, 0 frames over 25 ms and 0
  long tasks with motion on and motion off; the 150 ms transform tween exists only when motion is
  on. Screenshots: `shots/v217-folder-page.png`, `shots/v217-folder-page-2k.png`,
  `shots/v217-folder-page-4k.png`, `shots/v217-folder-page-narrow.png`, `shots/v217-back-pill.png`,
  `shots/v217-splash.png`.
- 2.17.0 build: `release/Overlay-Portable-2.17.0.exe` (70 MB) and `release/Overlay-Setup-2.17.0.exe`
  (77 MB) are unsigned PE32 NSIS executables built on Linux (NSIS uninstaller pass used portable
  Wine 11.23); both list 73 files / 278 MB of app payload, and `app.asar` contains `splash.html`,
  `splash.css`, `splash.js` and `package.json` 2.17.0. `archive/v2.17.0/` and
  `Overlay-source-v2.17.0.zip` are the source archive.
- 2.17.0 audit fixes: card `‹ Notes` cleared the back stack; raw HTML `<a>` links now set the web
  back pill; deleting the open folder page now opens its parent page or pops the stack instead of
  dead-ending; the splash now has a 2.5 s startup timeout if the main page never reports ready,
  starts its fallback timer even when the splash never loads, skips the fade under reduced motion,
  and the splash page no longer self-finishes under Electron; Ctrl+Enter opens folder pages from
  focused chips/tree buttons; unused `noteNavPushCurrent` parameter removed.
- 2.17.0 not exercised on Windows in a real Electron window: splash window show/cross-fade and
  reduced-motion check in Electron, folder page mouse/keyboard paths in Electron, the installer,
  portable launch, uninstall, SmartScreen warning and icon in Windows Explorer. These were checked
  by main stub tests, browser preview and file/asar inspection only.
- 2.18.0 checks: `node tests/tools-test.js` (80/80), `node tests/main-stub-test.js` (163/163),
  `node tests/backups-test.js` (20/20), `node tests/notes-test.js` (85/85), `node --check` on app,
  electron, tests and prototypes JS. Browser checks (preview browser + `tests/overlay-mock.js`, zero
  page errors): note delete from editor header, folder page and tree with Undo delete restoring
  media; Jump creation (select words, toolbar Jump, add marker from the dialog, name, insert,
  Ctrl+Click, Copy link, marker rename undo, locked one-click); ZIP export preview and unified
  export dialog; folder colour pick/save/clear; fullscreen title bar reveal/hide/focus; sidebar
  hide/resize persistence; opt-in Start in fullscreen; compact density; header/sidebar shortcut;
  word count; copy MD/text; TOC; export count option; editor chips; marker Escape cancel; audit
  checks listed below.
- 2.18.0 audit fixes: deleting a note or block now includes `overlay:media/` refs inside text blocks
  (`blockMediaIds`, `noteBlocksMediaIds`, delete/undo snapshots), so inline images are removed and
  restored by undo; Jump dialog "+ Add a Jump marker block" keeps the selected words and line, adds
  the marker and reopens Jump with the label filled so Insert link wraps the original selection;
  Escape in a marker name restores the old name and saves it (stays cancelled after reload); the
  folder page shows the folder colour dot by its title; ZIP names prefix `_` for Windows reserved
  device names (CON, PRN, AUX, NUL, COM1–9, LPT1–9) and relative links encode parentheses; A–Z card
  sort keeps pinned notes first; help copy corrected (Start in fullscreen lives in Settings → UI →
  Window) and folder colour/colour dialog mention the folder page. `archive/v2.18.0/` and
  `Overlay-source-v2.18.0.zip` were refreshed after these fixes.
- 2.18.0 prototypes (after the archive build; no app source changed by the round): `PROTOTYPES-2.18.md`
  sorts 319 results — 50 app-wide, 253 per-module covering all 38 app/electron JS files, and 16
  stand-alone prototype module ideas (9 Worked, 5 Marginal, 2 Worse) in `prototypes/modules/` with
  a browser lab at `prototypes/index.html` (`shots/v218-proto-modules-lab.png`). Node runners:
  `node prototypes/run-node-prototypes.js`, `node prototypes/run-module-prototypes.js`,
  `node prototypes/build-report.js`. Browser module rows for `app-core`, `app-bar`, `app-settings`,
  `app-tools`, `app-alerts`, `app-backups` and `app-stats` are helper-level; app-wide and browser
  module results were captured with ad-hoc `page.evaluate` scripts (results JSON kept, scripts not
  saved).
- 2.18.0 not exercised in a real Electron window: native `exportFile` ZIP save dialog, media
  save/load/delete on disk, real fullscreen bounds/always-on-top/drag bar, tray, global shortcuts,
  native confirm dialogs, and the Windows installer/portable launch. Only mock/stub tests and the
  preview browser were used. `release/` still holds the 2.17.0 `.exe` files; no 2.18.0 executable
  was rebuilt in this VM (source archive only).
- Not testable in this VM: real Electron windows, tray, global shortcuts, native dialogs, audio,
  multi-monitor placement, installer.
