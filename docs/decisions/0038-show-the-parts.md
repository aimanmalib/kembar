# 0038: "Show the parts" draws the components on the running app

Status: accepted (2026-12-25)

## Context

The component tree was a diagram in the deck and a list in the notes. Nothing on
the site showed that the running page is built from those components.

## Decision

1. `src/data/parts.json` lists the main components: name, file, the components
   that draw it, and the kinds of state its file reads. The deck diagram, the
   table in `NOTES.md` and the site read this one file. `tests/alat/parts.test.ts`
   compares each entry with the code, so a moved file or a new hook fails there.
2. A component marks its own element with `data-part`. The layer looks for those
   marks and never guesses from class names or React internals.
3. The mode is off on every visit and is not stored. The clone looks like the
   studied product until someone turns it on in the settings menu or on `/about`.
4. The layer is `aria-hidden`, takes no pointer events, and is a manual popover:
   that puts it above an open `<dialog>` without a change to the site's content
   security policy. A browser without popovers shows it below dialogs.
5. When a dialog, a menu or a panel is open, only the parts in it are drawn. The
   phone drawer dims the notes, so those are left out; the header stays.
6. Only the first component of a kind in sight gets the file and state; the
   others get the name. `src/parts/place.ts` keeps names inside the window, apart,
   and off the event label, the settings button and the button on `/about`
   (ADR 0065 adds the logo, the menu button and the drawer's items; the title of
   `/about` was added later). If
   the window is full, a name is left out rather than drawn over another.
7. Escape turns the mode off, after anything it would close first: a dialog, a
   panel, the composer, a selection, the drawer.

## Consequences

- It names the main components, not every one: icon buttons, chips and the parts
  inside an editor are left out, because their names would cover the page.
- While it is on, the page is measured on every frame. Nothing runs while it is
  off.
- On a phone the name of a large part can be some way from its corner.
- Undo: delete `src/parts`, the two controls and the `data-part` marks, and give
  the deck its tree back.
