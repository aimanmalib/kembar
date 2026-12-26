# 0033: Self-hosted Roboto

Status: accepted (2026-12-24). Replaces the font part of ADR 0010 (item on
`Roboto, Arial, sans-serif` from the visitor's system).

## Context

The tokens asked for Roboto, but the site shipped no font file. A visitor
without Roboto installed, which is most Macs and Windows machines, saw Arial.
Roboto has an open licence, so we may serve it ourselves from its official package.

## Decision

1. `@fontsource/roboto` (OFL-1.1, licence file checked) is a dependency.
   `src/styles/fonts.css` declares the two weights the tokens use, 400 and 500,
   Latin subset, woff2 only. Vite copies the files to `/assets/`, where nginx
   already sends a one-year immutable cache header.
2. The package's licence ships at `/licenses/roboto-OFL.txt`.
3. `font-display: swap`: text outside the cards shows at once in Arial and
   changes when the font arrives.
4. Cards are measured again on their own, because the masonry grid watches card
   sizes. A note's text field was not, so `TextBody` now fits its height again
   when a font face has loaded. It waits for each face's `loaded` promise: in our
   WebKit runs the font set sent no `loadingdone` event for a late font.
5. The first cards wait for the font (added 2026-12-25). A browser requests a
   font only when text uses it, so on every first visit the cards were drawn in
   Arial and then moved; on a phone one note lost a line. `webFonts()` now asks
   for both weights while the database opens, and the loading skeleton stays
   until they arrive, or for `fontWaitMs` (1.5 s, `layout.json`) at most. We
   tried `<link rel="preload">` first and dropped it: WebKit reported the
   preloaded file as unused.
   The same check found a second cause: the grid placed cards using heights read
   before the card width was set. It now reads them again before drawing.
6. The Content Security Policy is unchanged. `default-src 'self'` covers fonts.

## Consequences

- A first load of https://kembar.sasateguh.com/ transfers 233,475 bytes in five
  responses (measured in Chromium on 2026-12-25, headers included, empty cache).
  The two font files are 44,630 of them. The site sent 187,647 bytes before
  this change.
- Cards appear once the font has arrived, so on a slow line the skeleton can
  stay up to 1.5 s longer. After that the cards show in Arial and move when the
  font arrives, as before.
- In three first loads each in Chromium at 1440 px and WebKit as iPhone 13, the
  live cards were placed once and did not move. Before the two fixes in item 5, 8 of
  10 cards moved in all three WebKit loads.
- Letters outside the Latin subset still use Arial or the system font.
- Roboto stands in for the target's proprietary typeface. How close it is has
  not been measured, because there is no reference capture (ADR 0009).

## Rollback

Remove the `fonts.css` import from `src/main.tsx`. The tokens fall back to an
installed Roboto, then Arial.
