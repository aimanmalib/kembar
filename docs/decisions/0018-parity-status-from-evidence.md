# 0018 — Parity status comes from evidence, and code quality is checked against the spec

Status: accepted (2026-12-21)

## Context

The dossier and README numbers must come only from scripts in the repo, so
anyone can run them again. Until now `npm run laporan` scored the hand-set `status` field of
`alat/pariti/latihan.json`, and every item was still `todo`, so the report
said nothing about what the e2e run proved. The scoring rule (ADR 0003) counts an item only when
it has a matching reference capture. That rule fits the visual, workflow and
motion items (they are compared with Google Keep), but the six code-quality
items (C01–C06) have no Keep counterpart: under a strict reading they could
never be counted, at the rehearsal or at the finale.

Several e2e names in the checklist also lacked their `describe` block
(`desktop`, `phone`), so they could never match a test in the report.

## Decision

1. `npm run laporan` derives every status (`alat/gerbang/status.ts`):
   - an item that names gate measures (`ukur`) passes when every measure
     holds, fails when one does not, and stays `todo` when one is not measured;
   - otherwise it passes when every e2e test it names passed in this run
     (a pass on retry counts, as in the gate), fails when one failed in any
     project, and stays `todo` when a test is missing or only skipped;
   - a hand-set `fail` is kept (a known mismatch); a hand-set `pass` is
     ignored;
   - a screenshot named in `bukti.kita` that is not on disk is dropped, so a
     capture-category item without its screenshot cannot pass.
   `laporan/pariti.json` lists each item's status and the reason it is not a
   pass.
2. A category can declare `"bukti": "spec"` in `alat/pariti/config.json`. Its
   items are checked against the written criterion itself, so they are counted
   without a capture and pass on their derived status. Only C uses it.
3. C measures: C01 = console errors + warnings over all e2e runs is 0; C02 =
   serious + critical axe findings over every checked view is 0; C03 = the
   README holds the required headings and the event name, and `AI_USAGE.md`,
   `LICENSE` and `docs/OBSERVATION.md` exist; C06 = the store and operation
   log unit test files exist and every W item's e2e tests passed. C04 (small,
   meaningful commits) has no honest script measure and stays `todo`. C05 is
   proven by its e2e tests.
4. The README parity table is written by `npm run laporan` between two
   markers; a unit test fails when it differs from `laporan/pariti.json`, and
   another fails when any checklist e2e name is missing from the committed
   report.
5. `--e2e` accepts several reports separated by commas, merged by suite, so
   the two browser projects can run apart on a loaded host.

## Consequences

- The overall percent covers only counted categories, and the report prints
  that coverage next to it (65 % of the category weight while the 15 visual
  items have no reference).
- C counts from day one; a red console or axe run lowers parity at once.
- The finale seed (`alat/benih`) copies `alat/gerbang`; its `report.unitTests`
  and README markers are data the finale project edits for its own files.
- Undo: revert this ADR's commit; statuses return to the hand-set field and
  C is uncounted again.
