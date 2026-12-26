# 0048: The pictures come from the live site, by one command

Status: accepted (2026-12-26). Replaces the drawn link preview of
[ADR 0006](0006-shell-seed-deploy.md) and changes the clip of
[ADR 0043](0043-readme-animation.md).

## Context

The label became a bar and the header got a logo ([ADR 0047](0047-event-label-as-a-bar.md)),
so every published picture was out of date. The link preview was drawn by a
script that knew only the old label. The tab icon was a different mark from the
logo.

## Decision

1. `npm run pictures` takes the two README screenshots, `public/og.png` and the
   deck's picture of the grid from the deployed site. The list, with window
   sizes and the size limit, is `alat/tangkap/pictures.json`. Nothing is edited.
2. It stops when the logo or the event label is missing, cut off or covered,
   and when a card reaches below the top of the label. The windows are
   therefore tall enough for all ten demo notes; the phone picture is iPhone 13
   width and taller than its screen.
3. The clip at the top of the README is recorded the same way in a taller
   window. The name of the pressed key now stands over the empty foot of the
   drawer, not over a note. It is 900 px wide at 16 frames a second to stay
   under 3 MB.
4. `public/favicon.svg` is the same file as `brand/logo.svg`, held by a test.

## Consequences

- The script that drew the link preview is gone, and with it the need for
  Python and two system fonts.
- A new `og.png` is seen by others only after the next deploy.
- `npm run hidup` also runs `e2e/event-label.spec.ts`, so the bar and the logo
  are checked on the deployed site in both browsers.
- Undo: revert the commit and deploy.
