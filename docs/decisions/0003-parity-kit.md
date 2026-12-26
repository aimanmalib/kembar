# 0003 — Parity checklist and scoring

Status: accepted (2026-12-05)

## Context

Every parity number in the README and deck must come from a script in this
repo, so a judge can run it again. Our plan fixes the category weights (Visual 35, Workflow 25,
Motion and input 25, Code quality 15) and says an item without a reference
capture is not counted, but it does not say how a category with no counted
items affects the total, or how much evidence a pass needs.

## Decision

1. The checklist is data (`alat/pariti/latihan.json`), validated by
   `alat/pariti/schema.ts`. Weights, viewports, statuses and board colours live
   in `alat/pariti/config.json`.
2. An item is **counted** when it has at least one reference capture ID. An
   item **passes** only when it is counted, marked `pass`, and also names an
   e2e test and one of our own captures. A `pass` without full evidence is not
   scored and is listed as unproven.
3. Category ratio = passed item weight / counted item weight. Overall percent =
   category ratios weighted by category weight, over the categories that have
   at least one counted item. The score also reports **coverage**: the share
   of total category weight that has counted items, so a high percent on a thin
   base is visible next to it.
4. Reference evidence holds capture IDs (e.g. `D07`), never file paths, so the
   checklist can be public without pointing at the ignored capture folder.
5. The capture list (`alat/shotlist`) only names and orders files for manual
   capture. Motion items become short recordings; code-quality items need no
   capture. Going over the configured budget prints a warning instead of
   dropping items, because the order already puts the heaviest category first.

## Rollback

Scoring is one pure function (`alat/pariti/score.ts`). Changing the rule means
changing that function and its tests; the checklist format stays.
