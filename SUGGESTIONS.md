# Overlay 2.16.0 — suggestions pass (experiments only)

This pass tried 10 rounds of 5 new feature ideas (50 in total) on top of the finished v2.16.0
build. Every idea was added as a **runtime prototype** in the preview browser (`page.evaluate`
plus injected `<style>` tags and listeners) and tested against the app state with the overlay
mock. **No app source file was changed for these experiments, and none of these features are in
`archive/v2.16.0` / `Overlay-source-v2.16.0.zip`.** The archive was built before this pass; each
test started from a clean reload.

Verdict words:
- **Worked** — the prototype behaved as intended and looks worth adding later.
- **Worked, marginal** — it runs, but the value is small, the flow is surprising, or it needs
  extra work before it is worth a button.
- **Worse** — it ran (or failed) and the result is not worth adding as done, or it makes the app
  worse.

## Round 1 — Notes list and search

| # | Idea | Test and result | Verdict |
|---|------|-----------------|---------|
| 1 | Highlight the search word in card titles and snippets (`<mark>`) | Search `wave` showed n1 and n5, 3 highlighted marks (`wave`, `Wave`, `wave`); card clicks still worked | **Worked** |
| 2 | Sidebar search shows the match count (`N matches`) | Search `boss` in Big view: footer showed `5 notes · 6 folders · 1 matches`, one note row; cleared when search emptied. Grammar needs `1 match` / `2 matches` | **Worked** (with plural fix) |
| 3 | Ctrl+F focuses the Notes search box | Big view: Ctrl+F focused `#noteSideSearch`; card view: Ctrl+F focused `#filterNotes` | **Worked** |
| 4 | A–Z sort toggle for the card list | First try put the button in `.list-head` and the click was not reachable (hit target failed). Retry in `.nt-row-actions`: order changed from `[Bugs note, Boss list, Unfiled idea, Ice vs fire, Wave 12 plan]` to `[Boss list, Bugs note, Ice vs fire, Unfiled idea, Wave 12 plan]` and back | **Worked** (button belongs in the action row) |
| 5 | Result count as `shown / total` | Search `boss` → `1 / 5`; empty search → `5 / 5` | **Worked, marginal** (small value) |

## Round 2 — Writing aids

| # | Idea | Test and result | Verdict |
|---|------|-----------------|---------|
| 1 | Word count in the editor meta line | n1 showed `16 words`, equal to the count computed from the title and blocks | **Worked** (static at render; live update not tested) |
| 2 | Ctrl+S saves and locks the open note | Synthetic Ctrl+S on the title input was prevented, note became locked, `▣ Saved` badge appeared, status `Saved and locked (Ctrl+S).`; a second Ctrl+S kept it locked | **Worked** (needs a real Electron check with the app menu) |
| 3 | Copy note as plain text button | Mock clipboard received `Bugs note\n\nBugs appear on wave 5 and later.\nUse the scanner to find weak points.` with no Markdown symbols; status `Copied note as plain text.` | **Worked** (richer Markdown stripping not tested) |
| 4 | Markdown cheat-sheet popover in the toolbar | `?` button opened a 6-entry popover (bold, italic, heading, list, highlight, link); outside click closed it | **Worked** |
| 5 | Duplicate note button in the editor (`⧉ Copy`) | 5 → 6 notes, new note `Bugs note (copy)` in folder f3, 1 block copied, new note opened in the editor | **Worked** |

## Round 3 — Folders and chips

| # | Idea | Test and result | Verdict |
|---|------|-----------------|---------|
| 1 | Arrow keys move through card folder chips | Focus moved All notes → f1 → f6 → back to f1; hidden child chips are skipped naturally | **Worked** |
| 2 | Click the folder path on a card to filter that folder | Clicking n1's path set `listFolder` to f3, showed only n1, marked the f3 chip selected, opened 2 chip rows | **Worked** |
| 3 | Collapse all / Expand all button in the Big view header | 11 tree labels → 3 (all 6 folders collapsed) → 11 again; button label switched Collapse/Expand | **Worked** |
| 4 | Colour dots for top-level folders in the tree | Dots rendered (`f1` accent rgb(232,236,241), `f6` warn rgb(201,150,50)), but folder labels lost 10 px of width (145 → 135 px) and the chips were not coloured | **Worse as done** (inconsistent tree/chips, eats narrow sidebar space, not saved; revisit only with saved colour + chips) |
| 5 | Click the already-selected chip to go back to All notes | f1 (3 cards) → click again → `all`, 5 cards, All notes chip selected, child row closed | **Worked** |

## Round 4 — Drag and drop extras

| # | Idea | Test and result | Verdict |
|---|------|-----------------|---------|
| 1 | Drop target hint while dragging | Synthetic dragstart + dragover showed `Move "Unfiled idea" into "Bugs"` over a folder and `Move "Unfiled idea" to the top level` over the root zone; hidden on dragend | **Worked** (synthetic drag only; real drag with the hint not run) |
| 2 | Undo move button in the sidebar footer | Real drag n3 → f3 moved and showed `Undo move`; click restored n3 to unfiled, hid the button, and updated the status | **Worked** (strong; folder-move undo path was coded but only the note path was exercised) |
| 3 | Drop a note on another note to file it in that note's folder | Real drag n3 → n1: n3 moved to f3 (n1's folder), status message shown, no stuck drag state | **Worked** |
| 4 | Ctrl+drag duplicates a note into the target folder | Synthetic Ctrl + drop: note count 5 → 6, source n3 stayed unfiled, copy `Unfiled idea (copy)` created in f3, status shown | **Worked** (needs a hint; hidden modifier) |
| 5 | Auto-expand a collapsed folder after 500 ms hover during a drag | Collapsed f1 expanded after hover: folder rows 2 → 6, f3 visible, f1 removed from collapsed; row count 2 → 6 | **Worked** |

## Round 5 — Fullscreen and window

| # | Idea | Test and result | Verdict |
|---|------|-----------------|---------|
| 1 | Double-click the title bar to toggle fullscreen | Synthetic double-click on the brand toggled fullscreen on and off (mock calls true then false) | **Worked in browser** — risk: Electron title bar is a drag region and OS double-click may maximize; test in a real window before adding |
| 2 | Fullscreen button in the footer | Toggled on/off, label switched `Fullscreen (F11)` ↔ `Exit fullscreen (Esc)` | **Worse** — redundant with the top-bar button; the Big view hides the footer, so it does not help there |
| 3 | Hide the title bar in fullscreen for more room | Main area grew 788 → 836 px (+48 px), title bar `display: none`, but the pin/monitor/minimize/close controls disappeared with it | **Worse** — loses window controls; only safe in Big view where the bar is already hidden |
| 4 | Short hint toast on entering fullscreen | Toast `Press Esc or F11 to leave fullscreen` appeared and was removed after 2.2 s | **Worked** |
| 5 | Remember fullscreen across reload | Stored `1` on toggle; after reload the restore code set the fullscreen class and mock state | **Worse** — launching straight into fullscreen is surprising and hides the taskbar; only acceptable as an opt-in setting |

## Round 6 — Export and sharing

| # | Idea | Test and result | Verdict |
|---|------|-----------------|---------|
| 1 | Copy Markdown button in the editor | Clipboard got text starting `# Bugs note`, `*Folder: Insect Invasion / Bugs*`, with heading and folder path; status `Copied note as Markdown.` | **Worked** |
| 2 | Export one folder (⇩ folder action) | Exported `Insect-Invasion-2026-12-18.md`: contains `Bugs note` and `Boss list`, excludes `Wave 12 plan` (f6); status shown | **Worked** |
| 3 | Export a note as plain `.txt` | Exported `Bugs-note-2026-12-18.txt` with format `txt`; heading markers removed; status shown | **Worked** (simple Markdown cleanup only; tables/checklists not tested) |
| 4 | Table of contents in Export all | `## Contents` with `- Bugs note` etc. inserted before the first folder section | **Worked** (plain list, no anchor links) |
| 5 | Export preview dialog before saving | Preview showed Markdown text with Save .md and Cancel; nothing exported before Save; Save wrote `Bugs-note-2026-12-18.md` and closed the preview | **Worked** |

## Round 7 — Big view layout and accessibility

| # | Idea | Test and result | Verdict |
|---|------|-----------------|---------|
| 1 | Collapsible sidebar in Big view | Sidebar 300 px → `display: none`, editor width 942 → 1120 px and recentred; toggling back restored 300 px | **Worked** |
| 2 | Resizable sidebar divider | Synthetic pointer drag moved the divider: sidebar 300 → 380 px, editor 942 → 858 px, no sideways scroll | **Worked** (must clamp and save the width) |
| 3 | Up/Down arrow moves focus through tree rows | Focus moved n3 → f1 → f2, then Up back to f1 | **Worked** (Enter to open + focus ring still needed) |
| 4 | Keyboard focus outline on chips (`:focus-visible`) | Tab reached the `All notes` chip with outline `2px solid` and 2 px offset | **Worked** |
| 5 | Persist the sidebar width across reload | Saved 390, reopened Big view after reload with 390 px sidebar | **Worked** (combine with idea 2) |

## Round 8 — Quick actions

| # | Idea | Test and result | Verdict |
|---|------|-----------------|---------|
| 1 | Duplicate note from the card list (`⧉` on a card) | Note count 5 → 6, card count 5 → 6, copy `Bugs note (copy)` in f3 with 1 block | **Worked** |
| 2 | Double-click a folder chip to make a new note in that folder | After opening f1's child chips, double-click f3 made a new note in f3 and opened the editor (`total 6`, `activeFolder f3`). `listFolder` ended as `all` after the created note opened | **Worked, marginal** — double-click fights the single-click filter and needs a hint; maybe use a small + on the chip instead |
| 3 | Undo after deleting a note | Confirm dialog (Cancel / Delete) removed n3 (5 → 4), showed `Deleted "Unfiled idea".` with Undo delete; click restored 5 notes with title, body and unfiled folder, undo bar removed | **Worked** (5–8 s timeout and media restore not tested) |
| 4 | Ctrl+Shift+N makes a new note | Note count 5 → 6, new empty note opened in the editor, unfiled | **Worked** |
| 5 | Recent notes section at the top of the sidebar | Listed n1 (Jan 5), n2 (Jan 4), n3 (Jan 3) by updated time; clicking n2 opened it in the editor | **Worked** (hide while searching) |

## Round 9 — Data safety and settings

| # | Idea | Test and result | Verdict |
|---|------|-----------------|---------|
| 1 | Feedback while dragging a folder onto itself or a subfolder | Dragstart f1 then dragover f5 showed `A folder cannot go inside "Deep" or its own subfolder.` with the bad style in the sidebar footer; dragend cleared the message and mark | **Worked** (synthetic drag) |
| 2 | Reset button size to default in Notes settings | Set Large, clicked Reset to Medium: HTML attribute, state and select all back to `medium`; modal stayed open | **Worked** |
| 3 | Put the note count in the Export all filename | Saved `overlay-notes-5-2026-12-18.md`, pattern matched | **Worked, marginal** — filename changes whenever notes are added; low value |
| 4 | Setting to hide folder paths in the card list | Meta changed from `Insect Invasion / Bugs · Jan 4, 7:00 PM` to `Jan 4, 7:00 PM`; card height stayed 60 px | **Worse** — saves no space and removes useful context |
| 5 | Status messages clear after 4 seconds | Message showed, then footer became empty after 4.1 s | **Worse as a blanket rule** — works, but it also erases useful export filenames and copy confirmations; at most use for drag/undo hints or a longer delay |

## Round 10 — Visual polish

| # | Idea | Test and result | Verdict |
|---|------|-----------------|---------|
| 1 | Accent colour on the folder hierarchy lines | `.nt-tree ul` border went from rgb(29,30,32) to rgba(232,236,241,0.42), still 1 px; label x-position unchanged (11 px) | **Worked** (subtle; review visually) |
| 2 | Card hover lift | Hover changed transform to `translateY(-1px)`, added a soft shadow, and moved the card top from 287 to 286 px (no layout shift) | **Worked** (minor polish) |
| 3 | Compact density toggle for the card list | Card height 60 → 34 px, list height 318 → 190 px (−40%), all 5 cards kept, snippet/meta hidden, title kept; toggle restored 60 px | **Worked** |
| 4 | Animate the folder chevron rotation | Prototype replaced ▾/▸ with one ▸ glyph rotated 90° when open (`matrix(0,1,-1,0,0,0)`, 0.14 s), closed `none` | **Worse** — works, but needs extra DOM re-tagging and CSS for what the two glyphs already show |
| 5 | Left accent bar on the selected folder row and open note row | `::before` bar 2 px wide, accent colour rgb(232,236,241), left 0, on both the selected f1 row and the open n1 row | **Worked** |

## Summary

**Worked (worth adding later): 41 ideas**
- Search: card search highlight; sidebar match count (fix plural); Ctrl+F focuses search; A–Z sort toggle in the action row; `shown / total` count (minor).
- Writing: word count in editor meta; Ctrl+S save-and-lock (test in Electron); copy as plain text; Markdown cheat-sheet popover; duplicate note in editor.
- Chips/folders: arrow-key chip navigation; card path click filters folder; collapse all / expand all; click selected chip returns to All notes.
- Drag and drop: drop target hint; Undo move button; drop note on note files into its folder; Ctrl+drag duplicate (needs hint); auto-expand collapsed folder on hover.
- Fullscreen: double-click title bar (browser only, test Electron); short leave-fullscreen toast.
- Export: copy Markdown; export one folder; export as `.txt`; table of contents in Export all; export preview dialog.
- Layout: collapsible sidebar; resizable sidebar divider; tree Up/Down focus; chip focus-visible outline; persist sidebar width.
- Quick actions: duplicate from card list; undo delete note; Ctrl+Shift+N new note; Recent notes section.
- Safety/settings/visual: invalid drop feedback; reset button size to Medium; accent hierarchy lines; card hover lift; compact density toggle; left accent bar on active rows.

**Worked, marginal (2):**
- Double-click folder chip creates a note there (fights single-click filtering; use a small + button instead).
- Note count in Export all filename (low value, changes with every note).

**Worse / rejected (7):**
- Folder colour dots (no chips, eats 10 px width, not saved).
- Fullscreen footer button (redundant; footer hidden in Big view).
- Hide title bar in fullscreen (loses window controls for 48 px).
- Remember fullscreen across reload (surprising launch state).
- Hide folder paths in the card list (no space saved, loses context).
- Status auto-clear after 4 s as a blanket rule (erases useful confirmations).
- Animated chevron rotation (complexity for little gain).

41 worked + 2 marginal + 7 worse = 50 ideas.
