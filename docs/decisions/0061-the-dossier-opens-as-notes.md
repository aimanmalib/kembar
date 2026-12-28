# 0061: The dossier opens as notes

Status: accepted (2026-12-28). Adds to 0040 (addresses), 0057 (first screen) and
0059 (address of a note).

## Context

A judge reads the Round 1 dossier in a form and opens the app from a link. The two
were apart: the first screen of the app said nothing about the dossier.

## Decision

1. `/?dossier` opens the app with the dossier as notes. The four labels in the drawer
   are the four official criteria. A bar above the notes says what they are, has one
   button that opens `/about` and starts the checks, and a link to the demo notes.
2. The notes are written by `npm run dossier` from `docs/ROUND-1.md`. The config names
   the first and last words of each passage, never the text. Only the first note is
   written there. A test fails when the notes and the dossier differ.
3. The dossier has its own store: memory only, no channel to other tabs. It never
   opens the visitor's database. The notes can be edited like any others, and a reload
   brings them back, so there is no Reset demo in its settings menu. Theme and layout
   are shared, because they are preferences and not notes.
4. The store is chosen once, when the page loads. A link between the dossier and the
   demo notes is therefore a plain link that loads the page again.
5. The word `dossier` stays in every address inside the app, or a reload would open
   the visitor's notes. `src/app/links.tsx` wraps the router's links and
   `useNavigate` to do that, and a test refuses a file that takes them from the router.

## Consequences

- A change in `docs/ROUND-1.md` needs `npm run dossier`. A passage whose first or last
  words changed stops the script with the name of the note.
- The dossier cannot be shown in two tabs in agreement: each has its own copy.
