# 0026: Hold a note on a touch screen to select or drag it

Status: accepted (2026-12-22). Replaces
[ADR 0013](0013-select-remind-copy.md) point 6 (selection is desktop only) and
[ADR 0016](0016-note-order.md) point 5 (touch does not drag).

## Context

On a phone there was no way to act on several notes or to reorder them: the
select check needs hover, and a touch press only scrolled. The help pages we
read describe the computer version, so the gesture and its timing are our
choice, following the usual long press on phones.

## Decision

1. One press, three outcomes (`src/notes/useCardDrag.ts`): a finger that moves
   at once scrolls; a finger held still for `layout.json` `hold.ms` selects the
   note while it is still down; moving after that drags the note and takes the
   selection back. `hold.slopPx` is how far a finger may drift during the hold.
2. Holds on a card's own controls (checkboxes, chips) do nothing special. In
   Trash and search results a hold selects but cannot drag, as with a mouse.
3. The grid has a `touchmove` listener from the start that stops scrolling only
   once a hold is under way. Safari ignores a listener added during the touch.
4. On touch screens only selected cards show the check. Shown on every card, as
   the first capture had it, it read as if all notes were selected. Until then
   the check is transparent and takes no taps, but screen readers and a
   connected keyboard can still use it.
5. At phone width the selection bar shows the bare number, because six tools
   cut "2 selected" short at 390 px. The full text stays for screen readers.
   The tools are 44 px wide there, so the bar fits 320 px.

## Evidence

`e2e/touch-hold.spec.ts` runs in both projects. Chromium receives real touch
input through the DevTools protocol, so its own scrolling takes part; with the
`touchmove` listener removed the drag test fails. WebKit has no such input in
Playwright, so pointer events are dispatched there: that proves our logic, not
Safari's own handling, which still needs a try on a real iPhone.

## Consequences

- No stored data changes. Text on cards cannot be selected on touch screens
  (it can in the editor).
- A drag does not scroll the page when it reaches an edge, by mouse or touch.
- Undo: revert this ADR's commit.

## Amendment (2026-12-22): where a drag lands

A review found that a touch drag often dropped back where it began. The target
was the card under the pointer, read from cards that were still gliding to
their new places. The neighbour that had just made room was still under the
finger, so the next move flipped the target back. Mouse drags share the code.

The target is now the slot under the pointer. Slots are the resting boxes of
the cards when the drag begins: from `place()` in the grid, from the layout in
the list (`slotAt` in `src/notes/masonry.ts`). They do not move during a drag,
so the target depends only on where the pointer is. Over the card's own slot
the drag returns to its start; between slots it keeps the last target.

`e2e/support/drag.ts` moves the pointer on every frame and releases without
waiting for the glide. The older tests waited for it, which hid the fault.
