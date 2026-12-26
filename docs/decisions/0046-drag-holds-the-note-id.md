# 0046: A drag holds the note's id, not its position

Status: accepted (2026-12-26). Replaces decision 3 of
[ADR 0027](0027-edge-scroll.md) and extends [ADR 0016](0016-note-order.md).

## Context

A drag read the position of its card once, when the card was pressed. The list
can change after that press: the same press closes the composer and saves the
note in it, `Ctrl+Z` works during a drag, and another tab can archive a note.
Every position then shifts by one, and the drop moved the neighbour of the card
that was held. The wrong order was stored.

## Decision

1. The drag keeps the note's `id`. Its position is looked up in the list of the
   moment. `move` in the store takes the id and the target index, for the
   pointer and for `Shift+J` / `Shift+K` alike.
2. When the list changes during a drag (`src/notes/useCardDrag.ts`):
   - if the note is no longer in it, the drag ends and nothing is stored;
   - otherwise the resting slots are read again and the target is found again.
     Between slots the note stays in front of the same neighbour (`retarget`).
3. The card is placed from the pointer and the point where it was pressed,
   relative to the grid. It used to be placed from its old slot plus the
   distance moved, which jumped when that slot moved. This also covers scrolling.

## Consequences

- `e2e/drag-list-changes.spec.ts` shows each way the list can change;
  `tests/retarget.test.ts` covers the target between slots.
- Undo: revert the commit. Nothing stored changes shape.
