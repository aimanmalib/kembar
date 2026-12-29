# 0066: Undo knows which step wrote a field

Status: accepted (2026-12-29). Adds to 0052 and replaces its line on two tabs that
set the same value. Gives `/two-tabs` (0064) a fourth step.

## Context

One tab colours a note yellow, then a second tab colours it green. The first tab
undoes: green is newer, so it stays (0052). Then the second tab undoes, and the
note turned yellow, the change the first tab had already taken back. Undo put back
the value its step had found, and by then nobody stood behind that value.

In 4,000 random histories with two tabs, 482 ended on a value like that. Correcting
only the stored value still left 122.

## Decision

1. Every step has an id. `src/store/marks.ts` holds, for each field, the step that
   wrote it last. A step holds the one it was written over (`on`).
2. Undo puts a field back only while its own step is the last one on it and the
   value is still what the step left. Otherwise the field stays and is counted as
   kept, as in 0052.
3. A step can be undone while another one stands on it. The one above then stands
   on the step below, over the value below (`settle`), so its own undo passes over
   the change that was taken back.
4. Redo writes a field only if nothing was written there since its undo.
5. The tabs tell each other which fields a step wrote and which steps were taken
   out, on the channel they already share, before the message that the notes have
   changed. A tab that opens asks the others for the list.
6. `apply`, `invert` and the stored log keep their form. The list is not stored:
   the undo history does not outlive a reload either.
   (Since [0069](0069-undo-outlives-a-reload.md) both outlive a reload of their tab.)

## Consequences

- After any mix of changes, undos and redos, a field holds the last change nobody
  has undone. `tests/twoTabsHistory.test.ts` checks this in 1,600 random histories
  with two and three tabs, half of them with tabs that open late.
- `tests/twoTabs.test.ts` expected the old value in one case. That expectation was
  the mistake, and it is corrected.
- Two tabs that write one field within the same few milliseconds, or type in the
  same text at once, are not covered. The value check of 0052 still stands there.
