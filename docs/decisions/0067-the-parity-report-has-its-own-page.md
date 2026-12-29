# 0067: The parity report has its own page

Status: accepted (2026-12-29). Replaces point 4 of
[ADR 0018](0018-parity-status-from-evidence.md): the table is no longer in the
README.

## Context

The parity table and the paragraph that explains it took up a screen in the
middle of the README. The README is where somebody first learns what the app is
and how to run it. The dossier note "The 72 hours" had the opposite problem: it
named the roles, but not when features stop or when the last full check is.

## Decision

1. The table and its explanation are in `docs/PARITY.md`, with every number they
   had. The README keeps the heading and a link. `npm run laporan` writes the
   table there: `tableFile` in `alat/gerbang/config.json`, or `--parity <file>`.
2. The finale starter has the same page, empty until its first report.
3. A dossier note can take a second passage of the dossier (`also` in
   `alat/dossier/config.json`), still word for word. "The 72 hours" uses it for
   the final check, the feature freeze and the hours after it.
4. The README says who does what in the 72 hours. A test compares its hours, and
   those of the note, with `docs/FINALE.md`.

## Consequences

- A change to the hours in `docs/FINALE.md` fails that test until the README and
  the dossier say the same.
- Undo: revert the two commits of this decision, then run `npm run dossier` and
  `npm run laporan`.
