# 0062: One new note measures one card

Status: accepted (2026-12-28). Adds to 0010 (layout) and 0015 (motion).

## Context

The grid places cards by their measured heights. Every change to the notes read the
height of every card again, made a new observer for all of them, and drew every card
again. With a few notes nobody sees it. With 500, a new note took more than a second
to appear.

## Decision

1. A card tells the grid when its content was drawn. Before the browser paints, the
   grid reads the height of those cards only. A new card width still reads them all.
2. One `ResizeObserver` lives as long as the grid, for what changes a height without
   a new note, such as a font that arrives late.
3. A card is drawn in two parts, both behind `memo`. When cards make room, only the
   outer part runs, to set the new place; title, text, list and buttons do not.
4. The cards are hidden until the first layout and never again. Hiding them for one
   new card made the browser work out the style of every element twice. It was the
   largest cost left: 267 of 401 ms.

Not done: windowing (drawing only the cards near the screen). Find in page, the
arrow keys and dragging across the whole list work because every card is there.

## Measured

Milliseconds from the key that closes the composer to the drawn frame that shows the
new card. Headless Chromium at 1440 px, two processor cores on a shared machine, five
notes each, before and after at the same time.

| Notes | Before | After |
|---|---|---|
| 10 | 68 to 158 | 27 to 55 |
| 500 | 1008 to 1410 | 246 to 317 |
| 1,000 | 2482 to 3523 | 410 to 702 |

Opening the app, from the start of the reload to a grid in place, went from 2.0 to
2.2 seconds down to 1.1 to 1.2 with 500 notes, and from 4.1 to 4.9 down to 2.3 to 2.4
with 1,000.

## Consequences

- `e2e/many-notes.spec.ts` fills the database with 500 notes and adds one. It checks
  that one card is read, that no other card's content is drawn again, and that the
  cards are never hidden. Those three do not depend on the machine. Its time limit is
  1.5 seconds, wide enough for a busy build machine, so it is not the claim above.
- A new prop on `NoteCard` must keep its identity between renders, or every card is
  drawn again. The test fails when one does not.
- To know whether a card was drawn, the test reads React's own record of an element's
  props. A React release that renames it stops the test with a message that says so.
