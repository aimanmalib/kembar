# 0012 — Labels, search and undo/redo on the operation log

Status: accepted (2026-12-20)

## Context

This step builds W06 (labels), W07 (search) and W10 (undo/redo) on the
notes store ([ADR 0011](0011-store-operation-log.md)). The references are the
public help pages only ([ADR 0009](0009-rehearsal-fallback-references.md)),
so details the pages do not describe are our own choices, listed here.

## Decision

1. **Label changes are operations.** A new `labels` operation carries the
   whole label list before and after; deleting a label is one batch (take it
   off every note, then drop it), so undo restores both. Storage writes the
   label list in the same IndexedDB transaction as the notes and the log entry.
   Names are trimmed, inner spaces collapsed, cut at `rules.labelMaxLength`,
   and unique ignoring case (`src/store/labels.ts`).
2. **Undo/redo history is per tab and per session.** The store keeps the
   operations this tab made (`rules.undoLimit`); undo dispatches `invert(op)`
   and redo the op again, both as ordinary logged operations. Another tab's
   changes are not undone from here. The snackbar's Undo (trash, archive,
   unarchive, restore) calls the same undo. The snackbar hides after
   `rules.toastMs` unless pointer or focus is on it.
3. **The editor has its own draft history.** Title and body are a local draft
   saved on close, so Ctrl+Z, Ctrl+Shift+Z / Ctrl+Y and the Undo/Redo buttons
   step through that draft; edits within `rules.editorHistoryMs` join one step.
   The composer's Undo/Redo stay "Not in this build" for now.
4. **Search lives in the URL**: `/search?q=&type=&label=&color=`. It matches
   every word of the text in title, body and list items (case-insensitive),
   covers archived notes, never Trash, and shows results without
   Pinned/Others sections. With no text and no filter, the page offers tiles
   for the types, labels and colours that notes actually have. On a phone the
   header search icon opens the page and the box takes the wordmark's place.
5. **More menu**: Delete note and Add/Change labels work; Add drawing, Make a
   copy and Show checkboxes are listed with "Not in this build" (copy and
   checkboxes are W15, [ADR 0013](0013-select-remind-copy.md)).

## Consequences

- Rollback: revert the commit; IndexedDB stays at v2 (no schema change),
  and older builds ignore nothing new except labels they already read.
- Undo after a reload starts empty; the stored log still has every operation.
  Since [0069](0069-undo-outlives-a-reload.md) the tab keeps its undo steps over a reload.
