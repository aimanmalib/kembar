# 0011 — Notes store: operation log, IndexedDB v2, tab sync, native dialogs

Status: accepted (2026-12-20)

## Context

This step turns the frame of ADR 0010 into a working notes app (W01–W05, W08, W09, W13,
W14, C05) with no server, which leaves fewer parts that can fail. Undo/redo (W10) needs a record of
every change, two tabs must agree (W14), and the site's CSP is
`default-src 'self'`, which blocks injected `<style>` elements.

## Decision

1. **Operation log.** Every change is one operation (`create`, `update` with
   before/after fields, `delete`, `batch`) in `src/store/ops.ts`. `apply` is
   pure and `invert` gives the undo of any operation, so undo/redo (ADR 0012) reuses
   the log instead of snapshots. Pin, colour and archive do not move the
   "Edited" time; title and body edits do.
2. **Zustand store with injected storage** (`src/store/notesStore.ts`):
   IndexedDB in the app, an in-memory storage in unit tests and in memory mode.
   Writes queue in order; each commit writes the touched notes and appends the
   log entry in one transaction.
3. **IndexedDB v2** adds an auto-increment `ops` store. Upgrades step by
   version and never rebuild a store, so v1 notes and labels survive (e2e test
   opens a real v1 database first). The log keeps the newest `logLimit`
   entries (`src/data/rules.json`).
4. **Tab sync** = BroadcastChannel `changed` message after each commit; other
   tabs re-read storage. Storage stays the single source of truth, so a missed
   message only delays a tab until its next change or reload.
5. **Back/forward cache:** the page closes its database on `pagehide` and
   reloads when restored. Measured on the shared host: without this, WebKit
   (iPhone 13 project) left the page after a navigation stuck loading in 2 of
   4 and 4 of 4 repeats of the V14 steps; with it, none of 12 repeats stuck.
   The drawer steps of V14 stay flaky under heavy parallel load (also at the
   commit before this one: 2 of 8), which the Depot gate measures without host load.
6. **Memory mode (C05):** when IndexedDB cannot open, the store seeds memory
   and an alert banner says changes last until the tab closes. A skeleton
   shows while the database is opening.
7. **Native `<dialog>`** with `showModal()` for the editor and confirmations:
   focus trap, inert page and Escape come from the browser; Radix Dialog is
   avoided because its scroll lock injects a `<style>` the CSP blocks. Focus
   returns to the opener on close.
8. **Layout and theme** persist in `localStorage` (synchronous, so the first
   paint is right). The dark palette is a first estimate until V13 (ADR 0014).
9. Trash empties notes older than `trashDays` on load (no background timer).

## Rollback

Revert the commits of this step; a v2 database opened by the old v1 code fails to open
(lower version), so rollback also needs "Reset demo" or clearing site data.
