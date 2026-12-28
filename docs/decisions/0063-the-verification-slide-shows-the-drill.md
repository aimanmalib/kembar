# 0063: The verification slide shows the drill

Status: accepted (2026-12-28). Adds to
[ADR 0036](0036-deck-diagrams-from-source.md),
[ADR 0049](0049-side-by-side-numbers.md) and
[ADR 0053](0053-proof-slide-with-pictures.md).

## Context

Slide 10 was half empty: four numbers and no picture. It never said what "99.26 %
of edges" measures. The pictures of that drill were on slide 6, too small to
read, next to screen sketches that had no measures. Undo with two tabs open was
one small sentence on slide 7. The cards on slide 2 said nothing about the
commit history.

## Decision

1. Slide 10 is a figure, `deck/img/verification.svg`, drawn by
   `alat/dek/verify.ts`. The four numbers stay in `angka` of
   `deck/kandungan.json`, because the tests that compare them with the report
   read them there. The Memos pair and the meaning of an edge are beside them.
2. The pictures of the drill leave slide 6. Its four sketches are larger, and
   each one names the widths it covers, its columns and its gap. The grid code
   of the app computes those numbers.
3. Slide 7 has a table of three notes: what each tab did, and what is left after
   undo in tab A.
4. Each card on slide 2 has the number of commits, read from GitHub on 28
   December 2026.

## Consequences

- Slides 6 and 10 change together. With only one of them, the Memos pictures
  are on both slides or on neither.
- The commit counts are written by hand in `deck/rajah.json`. Read them again
  with `gh api` before the deck is made again.
- The lead of slide 2 must fit on one line and that of slide 10 on two. A longer
  one makes the figure smaller, and `e2e/deck.spec.ts` fails below 24 px.
- Undo: revert the commit that adds this file, then `npm run rajah` and the deck
  tool.
