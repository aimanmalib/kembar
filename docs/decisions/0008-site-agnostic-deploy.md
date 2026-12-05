# 0008 — One deploy script for the rehearsal and the finale

Status: accepted (2026-12-05)

## Context

The finale project is generated from this kit after kickoff (`alat/benih`,
ADR 0005/0007). The seed shipped the nginx image files (`deploy/Dockerfile`,
`nginx.conf`, `headers.conf`) but not the script that builds, probes, swaps,
routes and rolls back the site: `deploy/deploy.sh` had the rehearsal's name,
domain and entry labels written into it. The first labelled finale deploy is
due within two hours of kickoff (PRD §7, T+0:30–1:00), so hand-editing a copy
of the script inside the window was the weakest step of the runbook.

## Decision

1. **Values move out of the script.** `deploy/site.env` holds `SITE_NAME`,
   `SITE_HOST`, `SITE_ENTRI` and `SITE_ENTRI_TAMAT`; `deploy/deploy.sh`
   reads it and derives the container, rollback holder, route file and labels
   from those values (PRD K22). Host-only overrides still come from the
   git-ignored `dalaman/pasang/hos.env`.
2. **One route generator.** `alat/benih/deploy.ts` renders the Traefik route
   for a name and host. A unit test asserts that the rehearsal's own
   `deploy/kembar.traefik.yaml` is exactly that function's output, so the
   finale route has the same shape as the one already proven in production.
3. **The seed ships all three.** `alat/benih` copies `deploy/deploy.sh`
   unchanged and writes the finale `deploy/site.env` (finale name and domain,
   same entry labels) and `deploy/<name>.traefik.yaml`; the generated
   `.gitignore` excludes the host-only tag files.
4. **Closing lock.** PRD §10 stops the finale project and locks deploys at
   T+71:30, so nothing changes the site after the close. A host-only,
   git-ignored file `deploy/KUNCI` makes `deploy.sh` refuse both a deploy and
   a rollback (`--status` still works); removing the file is the undo.

## Consequences

- The rehearsal deploy behaves as before (`deploy.sh --status` checked after
  the change; same container, holder, labels and route).
- Undo: revert this commit; the previous `deploy.sh` had the same steps with
  the values inline.
