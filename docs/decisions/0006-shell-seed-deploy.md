# 0006 — Rehearsal shell, demo seed and first deploy

Status: accepted (2026-12-05)

## Context

Before we observe the target, three things must work: an empty rehearsal shell
that carries the event label, demo notes that load only into an empty database
(with a Reset demo action), and a static nginx deploy at `kembar.sasateguh.com`.
Then the 72 hours go into the app and not into setup.

## Decision

1. **Seed as data.** `src/data/seed.json` holds the ten notes and three
   labels in the order the capture list expects. `src/data/seed.ts` checks its shape and turns
   it into records: stable ids (`note-N`, `label-N`), seed order = newest
   first, colours stored as names (swatches belong to tokens), and the
   relative reminder (`inDays` + `HH:MM`) resolved in local time at seeding.
2. **Storage.** IndexedDB v1 through `idb` with `notes` and `labels` stores.
   Seeding talks to a three-method `SeedTarget` so the rule "seed only an
   empty database; reset replaces everything" is unit-tested without a
   browser. If IndexedDB cannot open, the seed is shown from memory
   (status `memory`); the banner for that state is part of C05 (ADR 0011).
3. **Settings menu.** Radix dropdown in non-modal mode: the modal mode adds a
   scroll-lock `<style>` element that the CSP blocks.
4. **Same headers in tests and production.** `alat/headers` reads the
   `add_header` lines of `deploy/headers.conf`; `vite preview` sends them, so
   every e2e run sees the production CSP and the console guard catches CSP
   violations. The finale seed copies `alat/headers` too. WebKit's
   Playwright screenshot injects its own `<style>`, which this CSP refuses
   with one console error; `toolScreenshot` in `alat/gerbang/console.ts`
   ignores that exact message (`gate.console.toolScreenshotNoise`) only while
   a kit screenshot runs on that page.
5. **Deploy.** `deploy/deploy.sh` builds `git archive HEAD` with
   `~/bin/bina-imej.sh`, probes the image without a network, swaps the
   container (`--cpus 0.5`, read-only root, labels `entri=2027-clone-hackathon`
   and `entri.tamat=kekal`), copies one Traefik router for one host name only
   after the name resolves, and retries the public check 6 × 10 s. The stopped
   container `kembar-pegang-undur` holds the previous image (on the first
   deploy, the current one) so a host image prune cannot remove the rollback.
   DNS is a grey (not proxied) A record.
6. **Shell look is provisional.** The visual direction is the target itself,
   measured side by side from the owner's captures, so there is no separate
   mockup round. Shell values are `--shell-*` tokens in `tokens.css` that will
   point at measured values once a capture exists. The link-preview image `public/og.png` is
   drawn from `label.json` and `seed.json`; since
   [ADR 0048](0048-pictures-from-the-live-site.md) it is a screenshot of our own clone.

## Rollback

`bash deploy/deploy.sh --undur`; DNS with `cf-dns.py undur <record>`.
