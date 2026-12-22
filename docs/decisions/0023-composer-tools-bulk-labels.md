# 0023: Working composer tools and labels for several notes

Status: accepted (2026-12-22)

## Context

The open composer showed a full toolbar in which every button said "Not in this
build", although the editor had working versions of most of them. The selection
menu listed "Change labels" the same way. A note created in a label view did
not get that label, so it vanished from the view on save, against H06 ("new note
in a label view gets that label").

## Decision

1. The composer uses the editor's own reminder, colour, More, undo and redo
   controls on its unsaved draft. The pickers now take callbacks instead of note
   ids, so the same component serves a stored note, a selection or a draft.
   Closing creates one note with all of it, as one Undo step.
2. Archive in the composer creates the note and archives it as a second
   operation. Undo on the snackbar therefore returns the note to Notes instead
   of deleting it. An empty draft is discarded without a snackbar.
3. The composer's More menu has labels and checkboxes only: an unsaved draft has
   nothing to delete or copy.
4. Popovers opened from the composer render outside it. Clicking in one, or
   closing one with Escape, does not save the draft.
5. The composer in a label view starts with that label; its chip can be removed.
6. Selected notes: More, then Add label or Change labels, opens the label picker.
   A label on only some notes shows as mixed. Pressing it labels them all;
   pressing again takes it off them all. Each press is one Undo step.
7. Muted text and icons on a coloured note use `--k-muted-on-color`. The plain
   muted grey fell to 2.56:1 on dark yellow (placeholders, "Edited", checked item
   counts); `tests/alat/contrast.test.ts` now holds text and muted text at 4.5:1 on
   every note colour in both themes.
8. Still marked "Not in this build": collaborator and image (composer), drawing.

## Consequences

- H06 documents point 5. The composer's tool order, the archive behaviour and
  the mixed state are our choices: no page we read describes them.
- Undo: revert the commit. No stored data changes shape.
