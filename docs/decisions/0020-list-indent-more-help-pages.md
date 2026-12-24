# 0020 — Checklist indent, and three more help pages as references

Status: accepted (2026-12-21)

Corrected 2026-12-24: point 1 is wrong about "by hand once each". The coding agent read
the three help pages as text through a web search tool.

## Context

Before the 72-hour mark the plan says to close the largest parity gaps. With
no captures (ADR 0009), workflow items W02, W03, W07, W10, W14 and W15 had no
reference, so they were built and tested but not counted. Three more public
Google Keep help pages describe them. One of them ("Make a list") also
documents indenting a checklist item, and the shortcut page (H01) lists
Ctrl+] / Ctrl+[ for it; our shortcut help still said "Not in this build".

## Decision

1. H07 "Create or edit a note", H08 "Make a list" and H09 "Search for notes &
   lists" were read by hand once each in a work session on 2026-12-21, text
   only, and added to `docs/OBSERVATION.md`. Their IDs are cited in
   `alat/pariti/latihan.json` for W02, W03, W07, W10 and W14. A unit test fails
   when the parity list cites an ID the observation log does not list.
2. W15 stays uncounted: no official page we read covers Make a copy.
3. Checklist items get one optional field, `indented: true`. Ctrl+] / Ctrl+[
   in an item's text indents it one level or brings it back (the keys come from
   `shortcuts.json`). As H08 says, the first item cannot be indented; a row that
   reaches the top by reordering draws flat but keeps the flag. Checked items
   draw flat. The indent width is the `--k-list-indent` token. Indented rows
   carry `aria-level="2"` on the editor and the card.
4. No IndexedDB migration: a missing field reads as flat, and dedent removes
   the field, so old and new records have the same shape. Undo/Redo and Make a
   copy carry the flag because they copy whole items.
5. Not built (listed in the observation log): dragging an item right to indent
   it, nested children moving with their parent, and the "new items at the
   bottom" / "checked items at the bottom" settings.

## Consequences

- Parity coverage rises; every newly counted item already had e2e evidence.
- Undo: revert the commit. Stored `indented` flags are then ignored by the
  old code, which never reads them.
