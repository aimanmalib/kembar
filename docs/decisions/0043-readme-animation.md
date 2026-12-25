# 0043: A short animation at the top of the README

Status: accepted (2026-12-25). Extends ADR 0022.

## Context

The README opened with two still screenshots. The part that took the most work,
notes making room for each other while one is dragged, cannot be seen in a still
picture.

## Decision

1. `docs/images/drag-reorder.gif` shows one note dragged to the front of the
   grid, then moved on with Shift+J. It is recorded on the live site by the recorder from
   ADR 0022, not drawn or edited.
2. The plan is its own file, `alat/video/drag-reorder.json`: scene, frame rate,
   width, colours and the size limit. `alat/video/gif.ts` writes the ffmpeg
   command from it. Nothing is sped up; only the page load before the scene is
   cut.
3. The recorder draws the pointer and the name of each pressed key, because
   neither shows in a recording. The README says so under the picture.
4. A unit test reads the committed file. It must be under 3 MB, 6 to 8 seconds
   long, and as wide as planned, and the README must describe it in words.
5. The finale seed gets the recorder but not this plan, which names Keep notes.

## Making it again

```sh
npm run video -- https://kembar.sasateguh.com --config alat/video/drag-reorder.json
cd laporan/video/drag-reorder && sh gif.sh && cp drag-reorder.gif ../../../docs/images/
```

Use a machine that is not busy: a scene that runs over its time fails.

## Undo

Delete the picture, its plan, `alat/video/gif.ts` and its test, and the README
lines that show it.
