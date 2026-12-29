# 0069: Undo outlives a reload of the tab

Status: accepted (2026-12-30). Replaces one line of 0012 ("Undo after a reload
starts empty") and the last sentence of point 6 in 0066.

## Context

Undo said "Nothing to undo" after a reload, although every operation was in the
stored log. Someone who archives ten notes and then reloads had no way back in
one key.

## Decision

1. When the page goes away (`pagehide`), the tab writes its undo and redo lists
   and its marks (0066) to `sessionStorage`. The next page of the same tab reads
   them once and removes them. `src/store/kept.ts` does both.
2. `sessionStorage`, not IndexedDB: undo belongs to one tab. A new tab starts with
   nothing to undo, and closing the tab forgets its steps.
3. A mark that comes back from a reload is marked as old. Another tab may have
   written the field while this page was away, so its answer wins over an old mark.
4. Steps of a note that no longer exists are dropped.
5. Nothing is kept while a change is unsaved, in the dossier, on `/two-tabs` or in
   a hard case. If the browser refuses `sessionStorage`, undo starts empty as before.

## Consequences

- `tests/kept.test.ts` covers the round trip, a damaged value and an answer from
  another tab. `e2e/undo-reload.spec.ts` archives, reloads, undoes, reloads and
  redoes in both browsers, and checks that a new tab has nothing to undo.
- Undo in the open editor still starts empty after a reload.
