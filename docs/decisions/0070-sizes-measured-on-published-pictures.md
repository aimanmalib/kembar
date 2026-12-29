# 0070: Desktop sizes measured on pictures Google published

Status: accepted (2026-12-30). Adds to 0002, 0009 and 0010.

## Context

The planned captures never came (0009), so every size was an estimate (0010).
Google shows its own app in public: the Chrome Web Store page of Keep has four
screenshots of it, 1280 x 800 px each.

## Decision

1. The four pictures are measured, not copied. They are not in this repository,
   the image, the site, the deck or a video. `docs/keep-measured.json` holds the
   numbers and [KEEP-MEASURED.md](../KEEP-MEASURED.md) says how they were read.
2. One scale fits all four: the step from one column to the next is 159.22 px in
   the picture and 256 px in the app, so one CSS pixel is 0.62194 picture pixels.
   Edges are read between pixels, from how far the colour has changed, so a size is
   good to about half a CSS pixel.
3. `tokens.css` takes the measured desktop sizes. The phone layout is in none of
   the pictures, so its sizes stay estimates, in one block of their own.
4. Other pictures were tried and dropped: the ones in Google's blog posts and on its
   product page are drawings of the app. No single scale fits them.
5. This widens the narrow reading in 0009, point 2. A picture Google published may be
   saved outside the repository while it is measured. The event's rules forbid mirrored
   pages, copied CSS or JS bundles and hotlinked assets; a published picture is none
   of these.

## Limits

- The notes in the pictures speak of 2019. Google may have changed a size since.
- Colours in the pictures are the older, brighter set. Ours stay as they are.
- Keep draws a short note without a title in larger type. We do not.

## Consequences

- `e2e/keep-measured.spec.ts` compares this page with the numbers and fails when a
  size is more than 1 px away.
- The 15 visual checklist items stay unscored: they ask for a capture made by hand.
