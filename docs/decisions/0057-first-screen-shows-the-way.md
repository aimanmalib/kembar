# 0057: The first screen says what to try

Status: accepted (2026-12-27). Changes the demo notes of 0006 and adds a link to the bar of 0047.

## Context

A first visit showed ten everyday notes. Nothing on the screen said that undo,
selection, two tabs and the checks on `/about` were there to try. The only ways
to `/about` were the settings menu and the shortcut help, both one step away.

## Decision

1. The demo note "Reading list" became "Two-minute tour", a checklist of five
   things to try. It is the first note, pinned, and orange, a colour no other
   demo note has. There are still ten notes and three labels.
2. The note is ordinary data in `src/data/seed.json`. A visitor can tick, move
   or delete it like any other note. Someone who has been here before keeps the
   notes they have; "Reset demo" brings the tour.
3. The event label is followed by a link, "About this build". The words of the
   label are the same (`src/data/label.json`), and there is still no way to close
   the bar. The link takes its words from the title of the page it opens.
4. The link fills the height of a one-line bar, 28 px, so it is easy to press
   without making the bar taller.

## Consequences

- `e2e/first-screen.spec.ts` checks that the whole note is in sight without
  scrolling at 390 and 1440 px, and that the link works from the keyboard and
  fits at 320 px.
- Each line of the note is a claim about the site. Other tests cover them:
  `motion-keys`, `grid-undo`, `selection-keys`, `two-tabs-together` and `about`.
- On a phone the pinned notes are taller, so a new note starts near the bottom
  edge, where a drag scrolls the page. The drag tests that need three new notes
  in one screen remove the tour first.
- The pictures in the README and the deck show the old first screen until they
  are taken again from the live site (0048).
