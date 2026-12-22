# 0016 — Note order: drag to reorder and keyboard moves

Status: accepted (2026-12-20)

## Context

M09 asks for notes that can be dragged into a new order, with a keyboard
alternative (`Shift+J` / `Shift+K` on the official shortcut list, H01). Until
now the grid was always newest first (`createdAt`), so there was nothing to
store a chosen order in. The same slice adds the checklist shortcuts `n`, `p`,
`Shift+N` and `Shift+P` from the same list.

## Decision

1. **Every note has an `order` number; higher shows first** (`src/store/order.ts`).
   A new note or a copy gets one more than the highest order (or its creation
   time, if that is larger), so new notes still land on top.
2. **IndexedDB v3** writes an order into every stored note during the upgrade:
   the note's creation time in milliseconds. The grid therefore looks exactly
   as it did before the first move. `read()` fills a missing order the same
   way, for a record put by a tab that still runs the v2 code.
3. **A move is one operation**: a batch of `update` ops on `order` only. The
   moved section (Pinned or Others of the current view) hands out its own order
   values again by position, so notes outside it keep their places, undo is the
   usual inverse, and the operation log and tab sync need no new kind of op.
   Equal values (two notes from the same millisecond) are stepped apart first.
   A move does not change the "Edited" time.
4. **Pointer drag** (`src/notes/useCardDrag.ts`) starts after a small threshold
   (`layout.json` `drag.thresholdPx`) on a mouse or pen press away from the
   card's controls. The card follows the pointer with a raised shadow
   (`--k-shadow-drag`), the card under the pointer marks the drop place and the
   other cards glide into the order the drop would give (the M05 reflow).
   Dropping commits the move and the click that ends it does not open the note;
   `Escape` cancels. Trash cannot be reordered.
5. **Touch does not drag.** A touch press keeps scrolling the page; phone users
   have the keyboard moves where a keyboard exists. A long-press drag on touch is
   a possible later addition, not part of this slice.
6. **Keyboard**: `Shift+J` / `Shift+K` move the focused card one place within its
   section and keep focus on it. In a checklist, with an item's checkbox focused
   (keys typed into the item's text are text), `n` / `p` go to the next or
   previous item and `Shift+N` / `Shift+P` move it, using the same `moveItem`
   as `Alt+ArrowUp` / `Alt+ArrowDown`.
7. **Focus after a move needs no code of ours.** Cards and checklist rows are
   keyed by id, so a move is a DOM move of the same element, and React DOM
   restores the element that held focus before the commit when it is still in
   the document. Measured: with our own refocus step removed, the focused
   checkbox stays focused after `Shift+N` / `Shift+P` in Chromium and WebKit
   (iPhone 13), including when the moved row is the one React re-inserts. So
   the refocus step was removed; `e2e/reorder.spec.ts` asserts focus on the
   moved item right after each move, and goes red when focus is dropped.

## Not in this slice

Indent and dedent of list items (`Mod+]`, `Mod+[`) need nested items in the
model; they stay marked "Not in this build" in the shortcut help (K19).

## Consequences

- `Note` has a required `order`; fixtures and the seed set it.
- Since 2026-12-22 the drop place is a fixed slot, not the card under the
  pointer ([ADR 0026](0026-touch-hold.md), amendment).
- Undo: sort by `createdAt` again in `views.ts` and drop the drag and move
  handlers, but keep `DB_VERSION` at 3: IndexedDB does not downgrade, so code
  that asks for v2 would put browsers that already opened v3 in memory mode.
