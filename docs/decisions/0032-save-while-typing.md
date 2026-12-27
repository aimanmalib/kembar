# 0032 — Drafts are stored while typing, and a refused write is shown

Status: accepted (2026-12-24)

Changes two points of [ADR 0011](0011-store-operation-log.md): when an edit is
stored, and what happens when a commit is rejected.

## Context

Writing the code notes turned up two ways to lose text without a word. An edit
was stored only when the editor or composer closed, so a reload lost it. And a
commit that IndexedDB rejected, for example on a full disk, was swallowed: the
note stayed on screen and was gone after a reload.

## Decision

1. **Storing a draft starts at most `draftSaveMs` after a change**
   (`src/data/rules.json`), and at once when the page is hidden. The
   timer is not restarted by the next key, so steady typing is stored as it goes.
2. **One session is one Undo step.** Writes made while typing enter the stored
   log but not the Undo history. Closing records one operation, from the note
   before the session to the note after it. Text typed and taken back leaves no
   step and the old "Edited" time.
3. **A session writes only the fields this tab changed** since its own last
   write, and never in answer to another tab. Two tabs cannot overwrite each
   other in turns, and closing an untouched editor no longer puts old text back.
   Two tabs typing in the same field are still last write wins.
4. **The composer's note is stored but has no card** in its own tab until the
   composer closes. After a reload, and in other tabs, it is an ordinary note.
5. **A refused change goes to a backlog** (`src/store/backlog.ts`). An alert
   stays on screen, also inside the editor, with "Try again". The backlog is
   also tried after the next write that succeeds, since a delete can free the
   space. A retry stores each note as it is by then (since
   [ADR 0056](0056-writes-on-what-is-stored.md) it runs the change on what is stored).
6. "Try again" opens a new connection when the old one keeps failing.
   Re-reading storage keeps the refused changes on screen.

## Consequences

- The stored log gains one entry per pause in typing, within `logLimit`.
- Refused changes live in memory only. Closing the tab still loses them, and
  the alert says so.
- What was typed in the last `draftSaveMs` before a reload or a closed tab can
  be lost, and more on a busy machine, where the write itself takes time (0.3 to
  1.1 seconds from the last change, 2.4 seconds once). A save on `pagehide` was tried and removed: Chromium had already
  closed the database, and WebKit dropped the write although it was committed.

## Rollback

Revert the two commits. No stored record changes shape.
