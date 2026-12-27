# 0056: A write runs on what is stored by then

Status: accepted (2026-12-27). Adds to 0011 and 0052; replaces item 5 of 0032 for how a refused change is stored.

## Context

A tab shows its change at once and stores it a moment later. It used to store
the whole note as that tab had it. When two tabs changed one note before either
had heard of the other, the second write put back the old value of whatever the
first had changed. A colour clicked in one tab and a pin in the other at the
same millisecond lost one of the two on the first try, in Chromium and WebKit.

## Decision

1. `commit` in `src/store/db.ts` and `src/store/memory.ts` takes operations, not
   notes. In one `readwrite` transaction it reads the notes that an operation
   touches and the labels, runs the operation on them, and writes the result.
   The browser runs such transactions one after another across tabs, so nothing
   can be written in between.
2. `onStored(op, stored)` in `src/store/onStored.ts` says what the operation
   still means there. It is pure. A change to a note writes only the fields it
   changed. Labels, on a note and in the list, are added and removed by id. A
   name that is taken by now is not given twice.
3. A note that was deleted for good stays deleted, whichever tab wrote first. A
   change that comes too late writes nothing, not even a log entry.
4. The time and the repeat of a reminder are always recorded together, so the
   result is the reminder of one tab, not half of each.
5. The log holds the part that ran. `apply`, `invert` and the form of an entry
   do not change, and there is no migration.
6. A change that storage refused is tried again as an operation too. A later
   change that builds on it, such as text typed in a note that is not stored
   yet, waits behind it.

## Consequences

- In the same field the later write wins. Text is still not merged.
- If both tabs make a label with the same name at the same moment, the first one
  stays. The second is not added, so a note does not get it.
- A label put on a note just before the other tab deletes that label leaves its
  id on the note. No page shows it, and undoing the delete brings it back.
- A write reads the notes it touches first. It is still one transaction.
