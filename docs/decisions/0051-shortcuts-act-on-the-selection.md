# 0051: E, # and F act on the selected notes

Status: accepted (2026-12-26)

## Context

With three notes selected, E archived only the note that had the focus. After
Ctrl+A it did nothing, because no note had the focus. The selection bar did act
on all of them, with its own copy of the same three actions.

## Decision

1. While notes are selected, E, # and F act on every selected note, exactly as
   the buttons of the selection bar do: one operation, one undo step, the same
   toast. With nothing selected they act on the focused note, as before.
2. Pin, archive and Trash live in one module, `src/notes/noteActions.ts`. The
   card, the editor, the selection bar and the shortcuts all call it.
3. A selected note that another tab has moved to Trash or deleted is left alone.
4. While a picker of the selection bar is open, these three keys do nothing.
5. After the change the focus goes to the note it was on, or else to the
   nearest note that is left.
6. The help dialog says "(or all selected)" on the three lines. Those words are
   ours; the rest of each line follows the help page.

## Consequences

- Archive and Trash end the selection; a pin keeps it, so a second F unpins.
- J and K move the focus while notes are selected, but do not change which
  notes E, # and F act on.
