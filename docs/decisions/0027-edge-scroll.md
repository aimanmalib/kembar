# 0027: Holding a drag at the edge scrolls the page

Status: accepted (2026-12-22). Replaces the limit "A drag does not scroll the
page when it reaches an edge" in [ADR 0026](0026-touch-hold.md). Decision 3 is
replaced by [ADR 0046](0046-drag-holds-the-note-id.md).

## Context

A note could only be dragged as far as the screen it was on. On a phone that is
a few cards, and the finger is busy holding the note, so there was no way to go
further. A mouse wheel did scroll, but the card stayed behind.

The help pages we read say that notes can be dragged, not what happens at the
edge. The zone and the speed are our choice, not a measured match.

## Decision

1. While a card is dragged within `drag.edge.zonePx` of the header or of the
   bottom of the window, the page scrolls, faster nearer the edge, up to
   `drag.edge.maxPxPerSec` (`src/data/layout.json`, `src/notes/edgeScroll.ts`).
2. An edge counts only once the pointer has moved towards it since the press.
   A card picked up inside a zone does not run away.
3. The card's offset includes how far the page scrolled since the press, for
   our own scrolling and for a wheel. Our own scroll and the card are drawn in
   the same frame, otherwise the card shakes.
4. The scroll limit is read when the drag begins. The dragged card hangs below
   the last row and makes the page taller, so a live limit would never be
   reached.
5. It also runs under reduced motion: it answers the pointer directly and is
   the only way to reach a far place by dragging. Shift+J / Shift+K need none.

## Evidence

`tests/edgeScroll.test.ts` covers the speed. `e2e/edge-scroll.spec.ts` holds a
pointer still at the edge and measures, on every frame, how far the card slips
from it. Chromium gets real touch input; WebKit gets dispatched pointer events,
so Safari on a real iPhone is still untried.

## Consequences

- No stored data changes. Escape cancels the move but does not scroll back.
- Undo: revert this ADR's commit.
