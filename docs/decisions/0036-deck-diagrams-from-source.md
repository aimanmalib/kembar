# 0036: Deck diagrams are drawn from the source

Status: accepted (2026-12-25). Changes points 3, 4 and 5 of
[ADR 0019](0019-round1-deck.md).

## Context

The first deck described the architecture in bullets. The rubric gives its
largest share to architectural clarity, which a reader sees faster in a
diagram. A diagram drawn by hand goes out of date without anyone noticing.

## Decision

1. `npm run rajah` (`alat/dek`) writes six SVG diagrams into `deck/img/`. It
   reads routes from `App.tsx`, types from `model.ts`, operation names from
   `ops.ts`, the schema version from `db.ts`, tokens from `tokens.css` and
   breakpoints from `layout.json`. Cards are placed by the app's own
   `masonry.ts`. `deck/rajah.json` holds the wording and the choices: which
   components, tokens and edge cases to show, and the parent of each component.
   The script stops when a parent's file does not render the child. The colours
   of a component are not typed: they come from the hooks its own file calls.
2. A unit test draws them again and compares. A changed token, route or type
   fails the test until the diagrams are drawn again.
3. SVG, not screenshots, so the text stays sharp in the PDF. Roboto is
   embedded in each file, because an image cannot use the page's fonts.
   Text is at least 24 px on the 1920 px slide. `e2e/deck.spec.ts` measures it
   on the built deck, because a check of the page cannot see inside an image.
   The title and lead of a diagram slide stay on one line to leave that room.
4. The deck now uses Roboto too, like the app since
   [ADR 0033](0033-self-hosted-roboto.md).
5. The slide order follows the four Round 1 criteria. Slide 2 says where each
   is answered, and the last slide is the builder's proof. Sources for the
   three results are in [PROOF.md](../PROOF.md).

## Amendment (2026-12-26)

- Point 5: the builder's proof is now slide 2, the cover says where each
  criterion is answered, and slides 11 and 12 are the 72-hour plan and the
  stack. A unit test compares the cover's list with the slides.
- `alat/dek` also draws the 72-hour plan as a table, split into frontend craft
  and system logic. Its words are `plan` in `deck/rajah.json`. A unit test
  compares them with the table in [FINALE.md](../FINALE.md).
- The diagrams turn joined letters off. The PDF gave a joined "fi" no letters,
  so "first" was copied as "rst". A unit test reads the PDF for such glyphs.

## Consequences

- Order of work: `npm run rajah`, then the deck tool, then commit both.
- Undo: delete `alat/dek`, `deck/rajah.json` and its test, and restore the
  earlier `deck/kandungan.json`.
