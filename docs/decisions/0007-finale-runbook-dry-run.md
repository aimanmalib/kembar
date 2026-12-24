# 0007 — Finale runbook and a timed seed dry run

Status: accepted (2026-12-05)

## Context

PRD §5 P5 asks for the finale runbook (`docs/FINALE.md`, the §7 timeline) and a
dry run of the seed generator in a throwaway folder: build + e2e + Docker image
green within 20 minutes. The P0e dry run only covered `npm ci`, build,
typecheck and unit tests, printed one total and had no budget.

## Decision

1. **Stages, timed one by one.** `alat/benih/kering.ts` plans the stages from
   `config.json` (install, the check commands, optional e2e, optional image)
   and times each one. The run fails on the first failing stage *or* when the
   total exceeds `dryRun.budgetMinutes` (20), so a slow-but-green kit is still
   a red result.
2. **e2e on its own port.** The generated project's preview server uses
   `dryRun.e2ePort`, so the dry run never collides with the kit's own e2e
   server in the same gate.
3. **Image through the host builder, then removed.** `--imej` streams the
   generated folder (without `node_modules`, `dist`, test output) to the
   host image builder with the generated `deploy/Dockerfile`, then removes its
   own throwaway tag whatever the result. CI has no image builder, so the CI
   gate runs `--uji-kering --e2e`; the image stage is measured on the host.
4. **Numbers come from the run.** `--keluar <file>` writes the timing JSON;
   the table in `docs/FINALE.md` is copied from it, with the date and the host
   load at the time, since a shared host inflates the numbers.

## Amendment (2026-12-24)

`docs/FINALE.md` is now a short 72-hour plan. The step-by-step runbook and the
timing table moved to the internal notes, which are not in git. The run behind
that table (2026-12-05, e2e and image included) took 304 s of the 1200 s budget.

## Undo

Revert this commit: the dry run goes back to the untimed P0e checks and the CI
gate drops the generated-project e2e.
