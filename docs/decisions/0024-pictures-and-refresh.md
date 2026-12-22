# 0024: Pictures on notes and a working Refresh

Status: accepted (2026-12-22)

## Context

"New note with image", "Add image" and Refresh were visible controls that said
"Not in this build". The help page on image notes (H11) documents the first two:
choose a photo to start a note, add more to an open note, remove one.

## Decision

1. "New note with image" opens the file dialog first, then the composer with the
   picture. The composer and the editor toolbar both have "Add image". Several
   files can be chosen at once, up to `maxPerNote` in `src/data/images.json`.
2. A picture is part of the draft: Undo and Redo cover adding and removing it, and
   it is saved with the text on close. A note with only a picture is not empty.
   Closing while a file is still being read waits for it, so nothing is dropped.
3. The note holds only an id and a size. The bytes go to a new IndexedDB store
   (`images`, database v4), so the operation log and undo stay small and a copied
   note shares its picture. They are kept as an ArrayBuffer because WebKit cannot
   store a Blob in a private window.
4. A picture over 1600 px on its longer side, or over 2 MB, is redrawn in the
   browser (an animated GIF that large becomes a still). Nothing is uploaded: the
   app has no server.
5. Bytes no note uses are removed at the next start once they are a day old. The
   delay protects a draft open in another tab. Reset demo removes them all.
6. PNG, JPEG, GIF and WebP are accepted. SVG is not, because it can carry script.
   A refused or unreadable file gives a message that names the accepted types.
7. The content security policy gains `blob:` for images only, which is how the
   browser shows bytes read from IndexedDB.
8. Search offers an Images type when some note has one.
9. Refresh reads the notes from storage again. The icon turns once per press, and
   not at all under reduced motion.
10. Still marked "Not in this build": drawing and collaborator.

## Consequences

- H11 documents point 1 and that an image can be removed. The picture layout, its
  size limits, the filter and what Refresh does here are our choices: no page we
  read describes them, and none is a measured match.
- Undo: reverting the commit is not enough for a browser that already opened
  v4, because older code cannot open a newer database and falls back to memory
  mode. Roll forward, or clear the site's data in that browser.
