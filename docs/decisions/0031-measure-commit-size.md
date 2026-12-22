# 0031 — C04 is measured from git, and the rehearsal does not pass it

Status: accepted (2026-12-22)

Supersedes one sentence of [ADR 0018](0018-parity-status-from-evidence.md):
"C04 (small, meaningful commits) has no honest script measure and stays `todo`".

## Context

C04 was the only counted parity item that did not pass, and the report could
only say "no measure". The retrospective had already found commits of more than
1,300 lines by hand. A rule with no number gave nobody a warning while the work
was going on.

## Decision

1. `alat/gerbang/commits.ts` reads `git log --numstat` and measures every
   commit after the start of the rehearsal. A commit is small when it changes at
   most 400 hand-written lines (added plus removed), a common upper bound for one
   code review. It is meaningful when its subject has at least four words.
2. The limits, the start time and the list of generated files are data in
   `alat/gerbang/config.json`. Tests and docs count as hand-written.
3. C04 passes only when **every** measured commit passes. There is no allowed
   share: any share picked now would be picked with the result in view.
4. A shallow clone is not measured, and then C04 stays `todo`.
5. A generated finale project measures everything after its root commit, which
   is the generated scaffold.

## Consequences

- C04 moves from "not measured" to "fail". The parity percent does not change,
  because the item was already counted as not passed.
- History is not rewritten to pass. The rehearsal stays at a fail; the
  counts are under `C04` in `laporan/gerbang.json`.
- `npm run laporan` prints `C04=small/measured`, so in the finale the first
  commit that is too large shows up in the next report.
- Four words is a floor against "wip" and "fix". It cannot judge whether a
  subject is useful.
- Undo: revert this commit; C04 returns to `todo`.
