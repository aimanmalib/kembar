# 0033: Self-hosted Roboto

Status: accepted (2026-12-24). Replaces the font part of ADR 0010 (item on
`Roboto, Arial, sans-serif` from the visitor's system).

## Context

The tokens asked for Roboto, but the site shipped no font file. A visitor
without Roboto installed, which is most Macs and Windows machines, saw Arial.
PRD K7 allows an open-licensed font served by us from its official package.

## Decision

1. `@fontsource/roboto` (OFL-1.1, licence file checked) is a dependency.
   `src/styles/fonts.css` declares the two weights the tokens use, 400 and 500,
   Latin subset, woff2 only. Vite copies the files to `/assets/`, where nginx
   already sends a one-year immutable cache header.
2. The package's licence ships at `/licenses/roboto-OFL.txt`.
3. `font-display: swap`: text shows at once in Arial and changes when the font
   arrives. No preload.
4. Cards are measured again on their own, because the masonry grid watches card
   sizes. A note's text field was not, so `TextBody` now fits its height again
   when a font face has loaded. It waits for each face's `loaded` promise: in our
   WebKit runs the font set sent no `loadingdone` event for a late font.
5. The Content Security Policy is unchanged. `default-src 'self'` covers fonts.

## Consequences

- First load grows by 44,084 bytes of font (21,884 + 22,200) and about 240 bytes
  of compressed CSS. The live site sent 187,647 bytes before this change, so a
  first load is about 232,000 bytes. That total is a sum, not a measurement: the
  live site has not been measured with the font yet.
- Letters outside the Latin subset still use Arial or the system font.
- Roboto stands in for the target's proprietary typeface. How close it is has
  not been measured, because there is no reference capture (ADR 0009).

## Rollback

Remove the `fonts.css` import from `src/main.tsx`. The tokens fall back to an
installed Roboto, then Arial.
