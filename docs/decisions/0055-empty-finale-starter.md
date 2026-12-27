# 0055: The finale starter holds no component, stylesheet or state code

Status: accepted (2026-12-27). Supersedes the copy list in [ADR 0005](0005-side-by-side-video-seed.md), item 3.

## Context

The rules say: "Every component, stylesheet, and state machine must be built
from scratch by your squad." Judges read commit times. Until today the starter
that `npm run benih` writes carried the event label component and its styles, a
stylesheet, the offline worker and eight folders of tools. All of it was written
before kickoff, so all of it would have been in the first commit of the finale.

## Decision

1. **The starter is settings, the test runner and deploy files.** TypeScript,
   Vite, Vitest and Playwright settings, the locked packages, `deploy/`, the
   commit-size hooks, and from `alat/gerbang` only the checks that the tests and
   hooks run. `src/` is one entry file that draws nothing.
2. **The event label is plain text in `index.html`.** The first deploy has to
   name the event, and text needs no component and no stylesheet. The label bar
   is written again inside the 72 hours.
3. **The tools stay here and take `--repo`.** `laporan`, `sebelah`,
   `video` and `alat/tangkap` work on another repository with `--repo <folder>`.
   Relative paths then start in that folder.
   - All but `video` need `--doc <checklist>` as well and stop without it, so a
     clone is never scored on the Keep checklist.
   - Captures and films are allowed for this machine and the `SITE_HOST` in that
     repository's `deploy/site.env`. `--steps <file>` gives the state steps.
   - The clean-room guard asks that repository's git whether the references are
     ignored. The openly licensed folder of this repository is not trusted there.
   - `npm run pariti` and `shotlist` already take full paths.
4. **The dry run uses the tools from outside.** After the starter's own browser
   tests, `npm run benih -- --uji-kering --e2e` imports a checklist, captures the
   page in both browsers, compares and reports, all run from this repository.

## What this also fixed

`scripts/gerbang-ujian.sh` is copied into the starter, and it ended with the
starter dry run and `laporan`. Neither exists in a finale repository, so its
first full check would have failed. Those two steps now run only where the
starter generator is.

## Consequences

- Offline copies, the label bar and tokens cost time inside the 72 hours again.
- The label looks plain until its bar is written.
- Undo: revert this commit. The starter then carries the label, the offline
  worker and the tools again.
