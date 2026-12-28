# 0065: In a narrow window with a mouse, the card's tools float on the seam

Status: accepted (2026-12-28)

## Context

A card's tools show on hover. Until then they are transparent, but they kept
their place in the card. In a phone-width window with a mouse, five buttons
wrapped onto two lines, and every card had 81 px of nothing below its text. A
phone has no hover and shows no tools, so its cards end 13 px below their text.

"Show the parts" (ADR 0038) had a second problem with the same small window: the
name of the header lay on the logo, and the name of the drawer on "Notes".

## Decision

1. At `data-compact` width with a pointer that can hover, the tools leave the
   flow and float across the bottom edge of the card. The row is 32 px: the
   bottom padding of the card (12), the gap (8) and the top padding of the next
   card (12). It covers no text of either card.
2. The buttons are 28 px instead of 34 px, so five fit on one line at 320 px.
3. While it is hidden, the row takes no pointer, so the empty space below a card
   does not count as the card. While it is shown, its card is above its neighbours.
4. Elements marked `data-keep-clear` are never covered by the name of a part:
   the menu button, the logo with its name, and the words of the drawer's items.

## Consequences

- Hover moves nothing: the masonry measures the card without its tools.
- Wide windows keep the tools inside the card, where they fit on one line.
- With the logo free, the header's name can lie on the search box or below the
  header.
- Undo: delete the `data-compact` block for `.tools` in `NoteCard.module.css` and
  the `data-keep-clear` marks.
