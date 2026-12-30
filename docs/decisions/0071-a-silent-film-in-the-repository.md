# 0071: A silent film in the repository

Status: accepted (2026-12-30). Extends ADR 0022; replaces its point 5 for `video/demo.mp4`.

## Context

The README shows one drag as a GIF. The parts that need more than one step, undo in
two tabs and a refused save, are only described. A reader with one minute cannot see
them without opening the demo.

## Decision

1. `video/demo.mp4` is tracked in git: 60 seconds, 1920x1080, no sound track. It must
   stay under 10 MB.
2. It is recorded on the live site by the recorder from ADR 0022. The plan is
   `alat/video/round1.json`.
3. Captions stand in a strip under the app, so they never cover it or the event label.
4. Each scene is cut at its own mark. Page loads fall out, and the speed is not changed.
5. The recorder's clock starts before WebKit's first frame, by 1.3 to 1.6 s in our runs.
   Clock and recording stop together, so `film.sh` takes the difference in length and
   moves the footage by it. Without this every caption came about a second and a half late.
6. The pointer moves at a set speed (`moveMs`). Before, a fast machine moved the line on
   `/drill` across the picture in half a second.
7. `alat/video/cut.ts` writes `video/JANA.json` from the finished file. A unit test
   compares its sha256 with the file and its scenes with the plan.

## Limits

- The numbers on `/about` in the film are those of the day it was recorded.
- The narrated practice film stays unpublished; its sources are kept for the finale.

## Undo

Delete `video/demo.mp4`, `alat/video/round1.json`, `alat/video/cut.ts` and its test, and
the README sentence that links to the film.
