# 0037: A page about the build, with checks a visitor can run

Status: accepted (2026-12-25)

## Context

The site opened as a notes app with no word about what it is, what to try or
what was tested. The test results were in the repository only, so a visitor had
to take them on trust.

## Decision

1. `/about` says what the build is, what to try, what was tested and what is not
   proven. The settings menu and the shortcut help link to it. The studied
   product has no such page, so nothing in the notes views changes, and the
   event label stays on every page.
2. The wording is in `src/data/about.json`. The test results are not typed:
   `npm run laporan` writes `src/data/checks.json`, and a unit test compares it
   with `laporan/gerbang.json`.
3. "Run the checks here" runs three checks over the app's own modules:
   - random changes through `apply`, then all of them back through `invert`,
     compared with a checkpoint every 100 changes;
   - random card heights through `gridFor` and `place`: no overlap, no card
     outside the grid;
   - write, edit and delete through the app's storage code, in a temporary
     database that is deleted afterwards.
   Counts and limits are in `src/data/checkRun.json`.
4. The run starts from a copy of the demo notes. It never opens the visitor's
   database; `e2e/about.spec.ts` compares that database before and after.
5. The random seed is shown and can be typed, so a failure can be repeated.
6. The work is cut into slices of about 8 ms, so the page keeps answering.
7. The deck's route diagram shows the routes that hold notes. `/about` is listed
   under `aside` in `deck/rajah.json`, with the reason.

## Consequences

- The checks do not replace the test suites. They cover the operation log, the
  grid and storage, not the interface.
- "Exactly as they were" means the same notes, fields and labels. The order of
  the array is left out: storage does not keep it, and the `order` field decides
  what is shown first.
- Undo: delete `src/about`, `src/checks` and their data files, the route and its
  two links.
