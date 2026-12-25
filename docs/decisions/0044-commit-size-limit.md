# 0044: The finale refuses a commit over 400 hand-written lines

Status: accepted (2026-12-25)

## Context

C04 asks for small commits. In the rehearsal the limit was only measured in the
report ([ADR 0031](0031-measure-commit-size.md)), after the commits existed:
17 of the 32 rehearsal commits were over 400 lines. A report cannot make a
pushed commit smaller, so the finale has to stop a large commit before it is made.

## Decision

1. **One counter.** `alat/gerbang/saiz.ts` uses the same functions, limit and
   list of generated files as the report (`report.commits` in
   `alat/gerbang/config.json`). Added and removed lines both count.
2. **Two hooks in the starter.** `scripts/hooks/pre-commit` measures the commit
   about to be made. `scripts/hooks/pre-push` measures the whole history again,
   because `--amend` and `--no-verify` pass by the first one. They are turned on
   once with `git config core.hooksPath scripts/hooks`.
3. **The build host checks as well**, with this repository's copy of the script,
   so raising the limit in the finale repository changes nothing.
4. **The first commit is not measured.** It is the generated starter.
5. **The imported checklist does not count.** `alat/pariti/pariti.json` is
   written by a tool from the organisers' list. It is named in `generated`,
   next to `laporan/` and the lock file.
6. **Not measurable is a failure.** An unknown revision, a shallow clone or a
   folder without git exits 2, not 0.

This repository does not turn the hooks on: its own history is reported as it is.

## The dry run, again

The starter was generated, installed, built and tested once more on 2026-12-25,
15:07 UTC, on the shared host (load average 50 to 100), with e2e in both
browsers and the container image: 403 s of the 1200 s budget.

| Stage | Seconds |
|---|---:|
| install | 235 |
| build | 16 |
| typecheck | 9 |
| unit tests | 18 |
| e2e | 83 |
| container image | 42 |

Reading the starter against this repository showed one real gap. Its
`Dockerfile` had no `HEALTHCHECK`, and `deploy.sh` waits for a healthy
container, so the first finale deploy would have failed. The starter now copies
`deploy/Dockerfile` and `deploy/nginx.conf` from here instead of keeping its own
versions. Its browser test also opens the page again without a connection
([ADR 0042](0042-open-without-a-connection.md)); the check for refused inline
styles ([ADR 0039](0039-csp-refusals-fail-the-tests.md)) was already copied.

## Undo

`git config --unset core.hooksPath` turns the hooks off. Reverting this commit
removes them from the starter.
