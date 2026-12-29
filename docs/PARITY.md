# Parity report

How much of the Keep rehearsal checklist is built and proven. The checklist is
[`alat/pariti/latihan.json`](../alat/pariti/latihan.json); why there are two
percentages is question 9 in [NOTES.md](../NOTES.md).

The table below is produced by `npm run laporan` from `laporan/pariti.json` (with
`laporan/gerbang.json`), never written by hand. Item status comes from the e2e
run: an item passes when every e2e test it names passed and our screenshot of
it exists; code-quality items pass on gate measures (C01 console, C02 axe).
Items without a reference are not counted, so the 15 visual items wait for
captures. C04 (small, meaningful commits) is measured from git and does not
pass: 17 of the 32 commits inside the 72 hours changed more than 400
hand-written lines. So did 10 of the 122 commits after them, counted up to
`cc58042` on 29 December. The middle commit went from 431 lines to 142.
Counting every item without a reference as zero, parity is 43.3 %
([ADR 0018](decisions/0018-parity-status-from-evidence.md),
[ADR 0031](decisions/0031-measure-commit-size.md)).

<!-- pariti:mula (npm run laporan) -->
| Category | Weight | Items | Counted | Passed | Passed / counted |
|---|---:|---:|---:|---:|---:|
| V Visual | 35 | 15 | 0 | 0 | not counted |
| W Workflow | 25 | 15 | 14 | 14 | 100 % |
| M Motion and input | 25 | 10 | 3 | 3 | 100 % |
| C Code quality | 15 | 6 | 6 | 5 | 83.3 % |

Weighted parity: **96.2 %** over 65 % of the category weight (22 of 23 counted items pass; 46 items in total). Generated 2026-12-27 04:56 UTC.
<!-- pariti:tamat -->
