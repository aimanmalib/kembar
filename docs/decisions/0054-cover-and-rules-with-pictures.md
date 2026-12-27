# 0054: The cover and the rules slide show the running clone

Status: accepted (2026-12-27). Adds to
[ADR 0036](0036-deck-diagrams-from-source.md),
[ADR 0048](0048-pictures-from-the-live-site.md) and
[ADR 0053](0053-proof-slide-with-pictures.md).

## Context

The cover was text only. Slide 3 listed features next to a small picture, so a
reader could not see which part of the screen follows which rule of Google Keep.

## Decision

1. The cover is a figure, `alat/dek/cover.ts`: the two README pictures and the
   three results as yellow notes. A unit test compares the results with
   [PROOF.md](../PROOF.md).
2. The cover uses the deck tool's `gambar` slide, not its text cover: with this
   lead and these links, the text cover leaves less than a third of the page
   height for a picture.
3. Slide 3 is one picture with the numbers 1 to 6 (`alat/dek/rules.ts`). Its
   entry in `pictures.json` has `marks`: a name and a selector for each rule.
   `npm run pictures` writes where those elements are to `deck/img/rules.json`,
   so a number cannot stay behind when the layout changes. It stops unless
   each selector finds exactly one visible element.
4. Each rule was compared with [OBSERVATION.md](../OBSERVATION.md) and with four
   help pages read again on 2026-12-27. The list page says that the first item
   cannot be indented, but gives no number of levels. The slide therefore does
   not say "one level"; that limit is ours.

## Consequences

- After a visible change: `npm run pictures`, `npm run rajah`, then the deck tool.
- `deck/img/grid-desktop.jpg` had no other use and is gone.
- Undo: restore slides 1 and 3 in `deck/kandungan.json`, then delete the two
  modules, their words, `rules.png` and `rules.json`.
