# 0064: Two copies of the app on one page

Status: accepted (2026-12-28). Adds to 0040 (addresses), 0052 (undo with a second
tab) and 0061 (the store is chosen by the address). Replaces `frame-ancestors 'none'`
in the production headers.

## Context

Undo that leaves another tab's change alone is the hardest part of this app, and it
takes two windows and three steps to see it. Most visitors do neither.

## Decision

1. `/two-tabs` shows the whole app twice, in two frames: `/?try=left` and
   `/?try=right`. They are not a smaller example. Each has its own undo history, as
   two tabs have.
2. The two copies share a database (`kembar-two-tabs`) and a channel that nothing
   else opens. The page fills the database with the ten demo notes before it loads
   either copy, so the two never race to fill it. A copy takes the visitor's theme
   and stores no settings. `/two-tabs` itself does not open the visitor's notes.
3. `try` stays in every address inside a copy, through the same `here()` as the
   dossier (0061). Links to pages with other notes leave the frame.
4. "Play" calls the functions the app's buttons call: `patchMany`, `patch` and
   `walkHistory`. The page reaches them through one object that a copy puts on its
   own `window`; without `try` in the address there is no such object.
5. The table reads the notes in both copies. A row gets its tick only when the left
   copy has undone and both copies hold what the row says. Otherwise it shows what
   the notes hold.
6. `frame-ancestors` is now `'self'`. A page of this site may frame the app; any
   other site still may not. Same-origin framing gives nothing new to an attacker:
   a script already running on this origin can read the same storage without a frame.

## Consequences

- Playing again loads both copies anew, so nothing left open in one gets in the way.
- Two browser tabs on `/two-tabs` share the test notes. Opening the second one puts
  the demo notes back in the first.
- `e2e/two-tabs-page.spec.ts` runs under the production headers in both browsers.
