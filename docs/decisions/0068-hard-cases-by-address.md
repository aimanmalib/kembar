# 0068: Hard cases open by their address

Status: accepted (2026-12-29). Adds to 0061 (the store is chosen by the address)
and 0064 (a word in the address that stays).

## Context

`docs/EDGE-CASES.md` names a test for every case. A test is proof for someone who
runs it. Most visitors do not, and they cannot fill a disk or block storage to see
what the app does then.

## Decision

1. `/?case=slow`, `/?case=empty`, `/?case=blocked` and `/?case=refused` open the app
   with storage that makes that case happen on every load. The rest of the app is the
   same code: the skeleton, the empty views, the banner and the alert are the real ones.
2. The storage is in `src/store/hardCases.ts` and is in memory only. The visitor's
   own notes are not opened, and no other tab is told anything.
3. A bar above the notes says what to try and links to the other cases. `/about`
   links to the first one.
4. `case` stays in every address inside the page, through the same `here()` as the
   dossier. `dossier` and `try` win when they are in the address too.

## Not included

A page with 1,000 notes. The grid draws every card, so it is slow at that size
(README, Known limits). A button would only show a limit that is written there.

## Consequences

- `e2e/hard-cases.spec.ts` opens each address in both browsers and checks that the
  demo notes stay as they were.
- "Reset demo" is not in the settings menu of these pages: a reload does the same.
