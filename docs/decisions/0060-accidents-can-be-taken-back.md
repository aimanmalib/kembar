# 0060: Small accidents can be taken back

Status: accepted (2026-12-28). Adds to 0026 (touch) and 0041 (undo from the grid).

## Context

Four things went wrong by accident and were hard to repair without a keyboard. A
card moved by a finger stayed moved, because only Ctrl+Z undid it. "Reset demo" is
the first item in the settings and replaced every note at once; Undo could not
bring them back. Three lines pasted into a checklist became one long item. And the
Undo in a message took back the newest change, also when that was a later one: archive
a note, pin another, press Undo in "Note archived", and the pin went.

## Decision

1. A card moved with a finger or a mouse shows the same message as an archived
   note, with Undo. A move made from the keyboard does not: Ctrl+Z is at hand.
2. A message with Undo stays only while its own change is the newest. When another
   change is made, the message goes; Ctrl+Z still walks back through both.
3. "Reset demo" asks first, and opens on Cancel.
4. Several pasted lines become several items. The first joins the item at the caret,
   and what stood after the caret ends up in the last one. One line is an ordinary
   paste. It is one step in the editor's own undo.
5. On a phone the open note fills the screen, so it has no shadow. WebKit drew that
   shadow again in every frame while the note grew from its card.

## Consequences

- `e2e/undo-and-ask.spec.ts` checks the first four in both browsers.
