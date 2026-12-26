# 0009 — Rehearsal starts on help-page text when captures are missing

Status: accepted (2026-12-19)

Corrected 2026-12-24: points 2 and 3 are wrong about "by hand" and "once each". The
coding agent read the help pages as text through web search tools, and wrote
`shortcuts.json` from that text.

## Context

Our plan starts the 72-hour rehearsal when the owner's manual captures of
Google Keep are complete, with a fallback: if they are not in by
2026-12-12 23:59 MYT, start from public Google Keep help material plus any
partial captures, and state the accuracy limit in the dossier. No capture had
arrived by 2026-12-19, and the decision to proceed was confirmed.

## Decision

1. T0 = start of the first rehearsal session, 2026-12-19 20:49 UTC.
2. References are six public help pages (H01–H06 in `docs/OBSERVATION.md`),
   read by hand once each in a work session. Only their text is used. Images
   on those pages are not downloaded or stored: the clean-room rule (ADR 0002)
   forbids keeping anything served by Google, and we take the narrow reading.
3. The keyboard shortcut list (M07) is copied by hand into
   `src/data/shortcuts.json` with the reference ID (`"ref": "H01"`) and read
   date. The page path lives only in `docs/OBSERVATION.md`, so `src/` carries
   no Google URL and the clean-room grep stays empty. A unit test checks the
   shape and that the ID is listed in the observation log. Repository code
   never fetches the page.
4. Parity evidence `bukti.rujukan` uses the H-IDs for behaviour items those
   pages describe. Visual and motion items keep empty references, so they are
   not counted until a capture exists.
5. `--shell-*` tokens stay provisional; measured tokens and the font choice
   wait for a measurable capture.

## Consequences

- The parity score is honest but narrow: it covers documented behaviour, not
  pixels. The dossier and README Known gaps say so.
- If captures arrive later, the observation log records each one with its date
  and measurements, and the visual items gain references without code changes.
- Undo: revert this ADR's commit; the shell tokens and empty references return.
