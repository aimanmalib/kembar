# 0052: Undo takes back only this tab's part

Status: accepted (2026-12-26). Adds to 0011 and 0041; the fourth check adds to 0037.

## Context

Each tab keeps its own undo steps, but both write to the same notes. Undo ran
the plain inverse of a step, so it also wiped what another tab had changed
since: text added to the same note, a newer colour, and every label made in the
other tab, because a label step holds the whole label list.

## Decision

1. Before an undo or a redo runs, `onlyMine(op, snapshot)` in
   `src/store/ops.ts` cuts it down to what is still this tab's to change. It is
   pure. `apply`, `invert` and the stored log keep their form.
2. A field goes back only if it still holds what the step left there. A field
   that is already back is dropped without a word. Anything else was changed in
   another tab: it stays, and is counted.
3. Labels, on a note and in the list, are compared by id, so a step adds and
   removes only its own. A label that was renamed, or put on a note, in the
   other tab is not removed. A name that is taken by now is not given twice.
4. Undoing a new note deletes it only if nobody has written on it since. Its
   place in the grid does not count.
5. The "Edited" time and the place in the grid follow the same rule but are not
   counted. The time and the repeat of a reminder go back together or not at all.
6. Redo keeps only the part that ran. When nothing ran there is nothing to redo.
7. A step from the editor or the composer holds what this tab wrote, not what
   the note says when the editor closes.
8. The toast says when a change was kept, and when there was nothing left to
   undo. The Undo button of a toast speaks only in those two cases.
9. `/about` has a fourth check: 500 pairs of changes from two tabs, on one to
   three notes so they often meet. What the second tab did must stay, and where
   the two never met the first change must be gone.

## Consequences

- Text is not merged. If both tabs wrote in the same text, the newer text stays
  whole.
- A tab cannot tell its own value from the same value set by another tab.
- Two writes at the same moment are not covered here: a write still stores the
  whole note as that tab has it.
