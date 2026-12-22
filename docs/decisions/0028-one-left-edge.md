# 0028: Pinned and Others share one left edge

Status: accepted (2026-12-22). Refines point 3 of
[ADR 0010](0010-layout-frame-estimated-tokens.md).

## Context

Each section of the notes grid was centred on its own. With two pinned notes
and eight others at 1440 px, the pinned cards started 256 px to the right of
the ones below, and both titles sat at the page edge, away from their cards. A
view whose notes were all pinned still showed an OTHERS title with nothing
under it.

## Decision

1. The block of columns is as wide as the fullest section needs and is centred
   once. Every section and its title start at that block's left edge
   (`blockLeft` in `src/notes/masonry.ts`).
2. List view does the same with its single column.
3. Phone columns fill the width, so they always start at the left; a lone note
   is no longer centred there.
4. A section without notes is not shown.
5. When the edge moves because a note was added or pinned, titles glide with
   the cards. Reduced motion turns that off through the same duration token.

## Consequences

- No capture exists to measure this against. It is our estimate, like the
  other sizes in ADR 0010, and it does not change the parity score.
- The e2e test compares the left edges of both titles and both card groups on
  desktop (grid and list) and phone. It failed on the previous build in both
  browsers.
