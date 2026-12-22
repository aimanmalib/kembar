# 0030: Health check every two minutes

Status: accepted (2026-12-22). Records a change that shipped with the labels
and search commit (`258f4b8`) and adds the test that locks it.

## Context

The image used to run its health check every 10 seconds for as long as the
container lived. The site is static files on nginx, and the route to it does not
depend on the health status, so checking that often costs CPU on a shared host
and tells us nothing sooner that we act on.

A longer interval alone would break deploys: without a start interval, Docker
runs the first check one full interval after start, and `deploy/deploy.sh` waits
at most 60 seconds for `healthy`.

## Decision

1. `deploy/Dockerfile` uses `--interval=120s --timeout=5s --start-period=30s
   --start-interval=2s --retries=3`. The command (`wget` on `127.0.0.1`) is
   unchanged.
2. The two start options and the long interval belong together. A test in
   `tests/alat/deploy.test.ts` fails if the interval is not 120 s, retries are
   outside 1 to 3, the start period is under 30 s, the start interval is over
   3 s, or the command changes.

## Consequences

- A site that stops answering is marked unhealthy after about six minutes
  instead of about 30 seconds.
- The finale seed copies `deploy/Dockerfile`, so it gets the same values.

## Rollback

`bash deploy/deploy.sh --undur` returns to the previous image, which carries its
own health check. To change the values, edit the `HEALTHCHECK` line and the test
together, then deploy.
