# 0013 — Multi-select, reminders, copy and checkboxes

Status: accepted (2026-12-20)

## Context

This step builds W11 (multi-select and bulk actions), W12 (reminders) and
W15 (Make a copy; show and hide checkboxes) on the operation log
([ADR 0011](0011-store-operation-log.md), [ADR 0012](0012-labels-search-undo.md)).
The references are the public help pages only (H01 shortcuts, H03 bulk archive
via the checkmark, H05 "Remind me" → "Pick date & time", H06 Reminders view;
[ADR 0009](0009-rehearsal-fallback-references.md)); W15 has no help-page
reference, so everything below that the pages do not describe is our choice.

## Decision

1. **Selection is per tab, in a small store** (`src/store/selection.ts`), not
   in the notes or the URL. The check sits on the card's top-left corner and
   shows on hover or focus; while anything is selected, clicking a card
   toggles it instead of opening it. Escape (when no popover or dialog is
   open), the cross, or changing view clears the selection.
2. **One bulk action is one operation** (`src/store/bulk.ts`): a batch of
   updates, so a single Undo reverts it. Pin pins all when any selected note
   is unpinned, otherwise unpins all. Archive, trash and restore show the
   snackbar with a count ("2 notes archived"). In Trash the bar offers Restore
   and Delete forever (confirmed). Bulk "Change labels" is listed as not
   built.
3. **Reminders are an ISO time on the note**; presets live in
   `src/data/reminders.json` (Later today 20:00, Tomorrow 08:00, Next week
   Monday 08:00, resolved in local time; past presets are hidden). "Pick date
   & time" uses the browser's date and time inputs and refuses a past time.
   The chip opens the same picker (change or remove); a past reminder stays
   and is struck through. There is no notification of any kind: the app has no server
   to send one while it is closed. Place
   and repeat are listed as not built.
4. **Make a copy** creates a new note with the same title, body (new list item
   ids), colour and labels; not pinned, not archived, no reminder. From the
   editor the draft is saved first, then the editor closes and the copy
   appears at the top.
5. **Show checkboxes** turns each non-empty line into an unchecked item; **Hide
   checkboxes** joins the item texts with new lines and drops the ticks. In the
   editor this changes the draft (so Undo in the editor reverts it); from a
   card it is a stored update that moves the "Edited" time.
6. **Phones**: the select check needs hover, so selection is desktop only in
   this build (W11's parity viewport is desktop); long-press is not built.
   Keyboard shortcuts `x` and Ctrl+A for selection are M07 (ADR 0015).

## Consequences

- No schema change: IndexedDB stays at v2; `reminder` already existed on notes.
- Rollback: revert the commit; stored reminders and copies stay as
  ordinary notes that older builds already read.
