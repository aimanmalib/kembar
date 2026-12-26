# 0047: The event label is a bar that the page ends above

Status: accepted (2026-12-26). Changes the shape of the label described in
[ADR 0005](0005-side-by-side-video-seed.md); its text and place in the tab title stay.

## Context

The event asks for a label that says what this site is and that cannot be
closed. It was a dark rounded box floating over the bottom left corner. On a
phone it covered part of the last cards and of the results on `/about`, and an
open editor covered the label.

The header showed only the word "Kembar", while the README and the deck carry a
logo.

## Decision

1. The label is an opaque bar over the full width of the bottom edge, in the
   page's own surface and text colours, light and dark. The words are the same
   (`src/data/label.json`), and there is still no way to close it.
2. One length, `--label-h`, says how tall it is, with the phone's safe area
   included. `LabelBar.module.css` gives a first value; the bar then measures
   itself, because the text wraps on a narrow screen or in a larger font.
3. Everything ends above that length: the page, the drawer, the toast, dialogs
   and the dimmed layer behind them, the phone editor, and the panels and menus.
   Scrolling to the focused control stops there too, and dragging a card
   towards the bottom starts to scroll at the bar instead of behind it.
4. The bar takes the clicks that land on it. What is under it cannot be seen, so
   a click must not open it.
5. The editor keeps its row of tools at the bottom of the dialog while the note
   scrolls. In a long note on a phone the tools used to be below the text, out
   of sight.
6. The header shows `brand/logo.svg` at 28 px beside the wordmark.
7. `viewport-fit=cover` is set, because the safe area is reported only then. The
   page keeps itself clear of the notch at the sides.
8. The starter for the finale copies `src/label`, so it gets the same bar.

## Consequences

- The window has 29 px less for notes on a wide screen and 45 px less on a phone.
- `e2e/event-label.spec.ts` checks each of these places at 390, 768 and 1440 px,
  and the page at 320 px, in both browsers.
- Undo: revert the commit. Nothing stored changes shape.
