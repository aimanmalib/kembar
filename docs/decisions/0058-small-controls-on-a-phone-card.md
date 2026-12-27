# 0058: Small controls on a card, for a finger

Status: accepted (2026-12-27). Adds to 0026 (touch) and 0040 (addresses).

## Context

The cross that removes a label from a card shows on hover. A phone has no
hover: the cross stayed invisible, but it still took taps. A tap on the right
end of a label removed the label and said nothing. The tick boxes on a card
were 18 px wide and high, smaller than the 24 px that WCAG 2.2 asks for (2.5.8).

## Decision

1. Without hover, the cross is not on the card at all. The whole label opens its
   notes. The open note has a visible cross for each label.
2. Without hover, a tick box takes taps in 24 × 24 px. The drawn tick keeps its
   size and its place next to the text.
3. Two boxes must not overlap, and a line of text is 20 px high. So a list item
   on one line is 24 px high on a phone, 4 px more than before. With a mouse
   nothing changes.
4. A page is recognised by one function, `isAt` in `src/app/address.ts`, which
   accepts what the router accepts: any case, and slashes at the end.

## Consequences

- `e2e/phone-card.spec.ts` checks both controls, by touch in both browsers and
  with a mouse in Chromium. `e2e/addresses.spec.ts` checks `/about/`, `/ABOUT`,
  `/About` and the same forms of `/search`.
- A card with a list is a little taller on a phone, so phone pictures in the
  README and the deck change when they are taken again.
