# 0049: The side-by-side tool gives numbers

Status: accepted (2026-12-26)

## Context

`alat/sebelah` ([ADR 0005](0005-side-by-side-video-seed.md)) shows our capture
over the reference. A person has to judge the overlay, so it cannot say whether
the last change made the copy closer, or by how much.

## Decision

1. **`--ukur` measures.** `npm run sebelah -- <reference-folder> --ukur` compares
   PNG captures with the same file name on both sides, then the pairs named by the
   parity list. It writes `laporan/sebelah.json`, which git tracks. The file holds
   numbers and file names, never a picture.
2. **Pixels that match:** the share of all pixels where no colour channel differs
   by more than `pixelTolerance`.
3. **Edges that match:** a pixel is an edge when its brightness steps by at least
   `edgeStep` to the pixel on the right or below. The number is the edge pixels
   found in both pictures, out of those found in either. A mostly empty page scores
   high on pixels whatever is drawn on it; it does not on edges. There is no
   allowance for a shift, so a line one pixel off counts as wrong.
4. **Boxes that differ most:** the picture is cut into squares of `boxPx`, and the
   `boxes` worst are listed with their position. That is the list to repair from.
5. **Length of a movement:** a folder of numbered PNG frames with the same name on
   both sides. The number is the longest run of frames that change, accurate to one
   frame. A folder recorded at another rate says so in `frames.json`
   (`{"framesPerSecond": 60}`). `cutOff` marks a recording that starts or ends
   inside the movement.
6. **Percentages are rounded down,** so 100 means that nothing differs.
7. **No number instead of a wrong one.** Different sizes, a file that is not a PNG
   or frames where nothing moves stop the run with a message, and no file is
   written. Captures without a partner are listed in the report.
8. **The limits are in `alat/sebelah/config.json`** and were set before anything was
   measured with them. The report repeats them.
9. **One exception to the reference folder rule.** A folder inside the repository
   may hold tracked references only when `openLicenceReferences` names it exactly
   and it contains a `LICENSE` file. This is for practice on an openly licensed app.
   Captures of the event's target stay outside git
   ([ADR 0002](0002-clean-room.md)), and the finale starter gets an empty list.
10. **The score of a blank page** (added 2026-12-27). Every pair is also measured with a
   picture of one colour in place of ours: the colour the reference uses most. Most of
   a screen is background, so that empty page scores high on pixels and 0 on edges.
   Published numbers are shown next to it.

11. **A movement may be one picture** (added 2026-12-28). The recorder of the drill saves
   the frames as a strip, one below the other, and a frame that did not change is kept
   once. `shownFor` in `frames.json` says how many frames each picture stayed. The
   tool unrolls the strip before it measures, so the numbers are those of the separate
   files, which it still reads. The 51 files of the drill's reference became one.

PNG files are decoded with `pngjs` (MIT, no dependencies of its own), used by the
tools only; it is not part of the site.

## Undo

Remove `measure.ts`, `ukur.ts` and `pngjs.d.ts` from `alat/sebelah`, the `--ukur`
branch in its `cli.ts`, and the `pngjs` package. The page works without them.
