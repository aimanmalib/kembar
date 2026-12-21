# 0017 — Reduced motion: the card lift does not animate

Status: accepted (2026-12-21)

## Context

The Depot gate run `7s5tjphf27` failed M10 on Chromium: after the composer
closed, the layout moved under the pointer, a card took its hover lift, and
its `box-shadow` transition ran for 150 ms under `prefers-reduced-motion:
reduce`. The grid transitions (`src/notes/NoteGrid.module.css`, added in
ADR 0015/0016) used `--k-dur-fade` for the shadow, and that token is kept on
purpose under reduced motion: it carries the editor cross-fade, the toast fade
and the new-card fade-in that replace movement (M10). The test only went red
when the pointer happened to land on a card.

## Decision

1. **New token `--k-dur-shadow`** (`src/styles/tokens.css`, 150 ms) for the
   card lift on hover, focus and drag; the reduced-motion block sets it to
   0 ms. `--k-dur-fade` is unchanged.
2. **The label chip's remove button** fades only under
   `prefers-reduced-motion: no-preference`, like the card tools and the
   select check already do.
3. **M10 is deterministic:** it moves the pointer off the cards, hovers a
   card, and asserts at once that no transition runs on it and that every
   declared transition duration on the card is 0. The gate's own check
   (`expectReducedMotion`, `maxRunningMs` 1) is unchanged.

Checked by sabotage: with the CSS fix removed and `dist/` rebuilt, M10 failed
3 of 3 runs on Chromium; with the fix it passed.

## Rollback

Revert this commit; the shadow then animates again under reduced motion and
M10 fails, as it should.
