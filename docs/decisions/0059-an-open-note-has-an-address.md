# 0059: An open note has an address

Status: accepted (2026-12-28). Adds to 0015 (motion and keys), 0034 (search box) and
0040 (addresses).

## Context

Each view had an address, but an open note had none. On a phone the back
button is how people close a screen. With a note open on the first page of a
visit, Back left the app. From a label, Back closed nothing and showed another
page behind the open note. A reload closed the note, and a note could not be
linked to.

## Decision

1. The open note is the parameter `note` in the address, on top of the view it
   was opened from: `/label/Work?note=<id>`. One hook, `src/notes/useOpenNote.ts`,
   reads and writes it. `NotesPage` follows the address, and holds a note of its own
   only while that note's dialog is closing.
2. Opening is a step forward. Closing, by any key or button, takes that step back,
   so Back never opens the note again. When the note was opened from a link there
   is no step to take back, and the parameter is removed in place.
3. Back closes the editor the same way its button does: the draft is stored as
   one undo step, and the focus returns to the card.
4. An address that names a note which is gone, or in Trash, becomes the address of
   its list.
5. `listQuery` leaves the parameter out, so opening a note does not clear a
   selection or change a search.
6. The browser goes back a moment after it is asked. A card pressed in that moment
   waits for the step to finish, or the step would close the new note.
7. The router applies an address change at once, not in a React transition. In a
   transition the note came a moment after Enter, and the first letter typed went to
   the grid, where `e` archives. Only the letters typed in search are still
   rendered in a transition (0034): with 500 notes the box would lag behind the keys.
8. A double click opens the note once. Its second press can land beside the note that
   has just opened, and does not close it.

## Consequences

- `e2e/open-note.spec.ts` checks Back, Forward, reload, a link, a note that is gone
  and closing in every view, in both browsers. Letters typed right after Enter and
  the double click are checked on the desktop.
- A new view gets this without code of its own, because the parameter belongs to
  the page and not to the route.
