# 0041: Undo and redo from the grid

Status: accepted (2026-12-25)

## Context

Ctrl+Z worked in the editor and the composer. On the grid it did nothing, and
the only way back was the Undo button in the toast, for six seconds. The store
already kept every change of the tab as an operation it can invert.

## Decision

1. Ctrl+Z (Command+Z) undoes the last change to the notes and Ctrl+Shift+Z
   redoes it, in every view. In a text field, a dialog or an open menu the key
   keeps its own meaning there.
2. A toast names the change ("Archive undone"), because the note may be in
   another view. It has no Undo button. With nothing left the toast says so.
3. Focus goes to the note that changed when it is on the page.
4. A note deleted forever cannot be undone. The dialog says the notes are
   permanently deleted, so their steps now leave the history. This also holds
   when another tab deletes the note: a tab that reads storage again drops the
   steps of every note it was showing that is no longer stored. A toast whose
   Undo button meant such a step goes away.
5. Both shortcuts are in `shortcuts.json`, marked `own`.

## Consequences

- The official help page lists neither shortcut, and we did not observe the
  studied product doing this on its grid. It is our own choice, and no parity
  item counts it. The list has 26 entries: 24 from the help page and 2 of ours.
- The history belongs to one tab and one visit (50 steps). A reload clears it.
- On a phone the event label wraps to two or three lines and covered the bottom
  of the toast. The label now publishes its height and the toast stays above it.
