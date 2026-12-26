# 0004 — Gate kit, report generator and capture tool

Status: accepted (2026-12-05)

## Context

The kit needs a shared e2e gate (console listener, axe per view,
keyboard-only flow, reduced-motion snapshot, reload keeps data, two tabs stay
in sync), a script that writes every number the README and deck may quote
(so none is typed by hand), and a tool that captures our own clone for each parity item without
ever touching the target site.

## Decision

1. `alat/gerbang/fixture.ts` exports the `test` every spec imports. Its
   automatic `consoleGuard` fixture listens on every page of the test's
   browser context (second tabs included); any console error, warning or
   uncaught page error fails the test. Counts are stored as a test annotation.
2. `checkA11y(page, testInfo, view)` runs axe with the WCAG A/AA tags and fails
   on serious or critical findings; counts are stored as an annotation.
3. "Reduced-motion snapshot" means: emulate `prefers-reduced-motion: reduce`,
   fail if any animation or transition longer than the configured threshold is
   still running, and attach a screenshot. We do not use pixel baselines
   (`toHaveScreenshot`): baselines differ per OS and would make the Depot gate
   depend on files rendered on one machine.
4. `npm run laporan` (`alat/gerbang/cli.ts`) reads the Playwright JSON report,
   the parity checklist and `git log`, and writes `laporan/gerbang.json`
   (`C01` = console errors + warnings, `C02` = axe serious + critical, e2e
   tallies per project, commit count and first/last commit) and
   `laporan/pariti.json` (the score from `alat/pariti/score.ts`). With no e2e
   report, C01/C02 are written as `null`, never `0`. Specs marked `test.fail`
   (the gate's own self-tests) are left out of the console/axe totals.
   A shallow CI clone is flagged with `komit.shallow`.
   Added 2026-12-24: `unit` holds the Vitest counts (files, passed, failed,
   skipped), so the unit test number in the README comes from the report too.
   `scripts/gerbang-ujian.sh` writes the Vitest JSON to `unitJson`, which is
   outside `test-results/` because Playwright empties that folder when it
   starts. No unit report means `null`, as with e2e.
5. `alat/tangkap/` captures only hosts in `alat/tangkap/config.json`
   (`localhost`, `127.0.0.1`, our clone domain). The base URL and every
   configured path are checked before a browser opens, and inside the browser
   every request to another host is aborted. Output goes to `laporan/kita/`,
   which git ignores (screenshots are regenerated, and the project gate refuses
   tracked files there). States other than the default are captured once their
   steps are added to the config; until then they are listed as skipped.

All thresholds, tags, annotation names and paths live in
`alat/gerbang/config.json` and `alat/tangkap/config.json`.

## Rollback

Specs can import `test` from `@playwright/test` again; `npm run laporan` is a
standalone script with no runtime effect on the app.
