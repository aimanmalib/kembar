# 0035: The drawer starts as an icon rail at tablet widths

Status: accepted (2026-12-24).

## Context

The drawer always started open at 280 px. In a 768 px window that left room for
one 240 px column of notes and a wide empty strip. The menu button could fold the
drawer, but the choice was forgotten on reload.

## Decision

1. In a window of `railMaxWidth` (1024 px, `src/data/layout.json`) or less, the
   drawer starts as the 80 px icon rail. Wider windows start with it open.
2. Pressing the menu button is a choice. It is stored with the layout and theme
   in this browser, and it wins over the default at every width above the phone
   breakpoint.
3. The phone drawer covers the page for one visit, so opening it stores nothing.
4. The browser's own cross in the search field is hidden. The box already has
   one, and two crosses side by side did different things.

One stored choice for all widths was preferred to one per width: it is easier to
predict. The cost is that a visitor who reopens the drawer on a wide window also
sees it open on a narrow one.

This default is our own; no capture of the reference at these widths exists.

## Consequences

- 768 px shows two columns and 1024 px shows three, checked in Chromium and
  WebKit by `e2e/tablet.spec.ts`.

## Rollback

Revert the commit. Older code ignores the extra stored field.
