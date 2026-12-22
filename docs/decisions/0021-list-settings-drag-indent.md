# 0021 — List settings window and drag to indent

Status: accepted (2026-12-22)

## Context

ADR 0020 left two documented checklist behaviours unbuilt: dragging an item
sideways to indent it (H08), and the settings for where new and checked items go
(H08, and H10 "Change list & sharing settings", added to the observation log).

## Decision

1. Dragging a row's handle at least `drag.indentPx` (`src/data/layout.json`) to
   the right indents it, to the left brings it back. One drop does both the
   reorder and the indent, as one Undo step, and the row previews its level
   while dragged. The first item still cannot be indented, judged where it lands.
2. Rows accept the drop on `dragenter` as well as `dragover`; without it
   Chromium refuses a release made right after the pointer crosses into another
   part of the row.
3. Settings → Settings opens a window with "Add new items to the bottom" and
   "Move checked items to bottom". As H10 says, they apply on Save; Cancel and
   Escape change nothing. They live with layout and theme in localStorage, so
   they are per browser. Both start on, which is how the app behaved before.
4. With "Move checked items to bottom" off, ticked items keep their place in the
   editor and on the card, struck through, and can be moved and indented like
   any row. No stored note changes when a setting changes.
5. Not built: the sharing and link preview settings in H10 (this build has
   neither feature), and moving indented items with their parent (not
   documented on the pages we read).

## Consequences

- Dragging needs a mouse; touch and keyboard users have Ctrl+] / Ctrl+[ only
  where a keyboard is present.
- Undo: revert the commit. Older code ignores the two extra preference fields.
