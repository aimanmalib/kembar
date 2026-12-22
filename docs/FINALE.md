# Finale runbook (Clone Hackathon, Round 2)

What happens in the 72-hour finale build if this entry is shortlisted. The target product is announced at kickoff; nothing for
the finale is written before then. The finale repo is created after kickoff from this kit's seed generator (`alat/benih`), so
every finale commit timestamp falls inside the window.

- **T0** = Sunday 3 Jan 2027, 19:47 MYT (11:47 UTC, 17:17 IST). **Close** = T+72 = Wednesday 6 Jan 2027, 19:47 MYT.
- **Who:** the owner does what needs a person (dashboard log-in, target captures, Submit); a build agent does the rest, one
  small commit at a time (≤ 60 min of work each).
- **Clean room:** the same rules as the rehearsal ([ADR 0002](decisions/0002-clean-room.md)). No automated browser, `curl` or
  fetch touches the target; observation = the owner's own screenshots and screen recordings plus the target's public help pages,
  read by hand. Captures stay on the build host, outside git, the image, the site, the deck and the video.

## Timeline

| Time | Who | Work | Gate before moving on |
|---|---|---|---|
| T−0:10 | agent | Finale job starts, waits for the owner's message with the target URL and the organisers' parity list | — |
| T0–T+0:30 | owner | Log in to the dashboard, send the target URL and the parity list (text or photo) | message received |
| T+0:30–1:00 | agent | `npm run pariti` imports the list → `pariti.json`; `npm run shotlist` → capture list for the owner (≤ 40 shots, ≤ 60 min of their time); `npm run benih` creates the finale repo; first labelled deploy | labelled URL live by T+2 |
| T+1–2 | owner | Captures from the shot list (create a target account if the target needs one) | captures complete |
| T+2–6 | agent | `docs/OBSERVATION.md`; tokens measured from captures → `tokens.css`; layout skeleton at 1440 and 390 px | side-by-side of the skeleton (`npm run sebelah`) |
| T+6–24 | agent | Core flows + persistence (IndexedDB, BroadcastChannel) + main screens | **clickable end to end at T+24**, else cut scope |
| T+24–48 | agent | Depth: undo/redo, shortcuts, modals/drawers/menus, empty/loading/error states; motion + reduced motion; visual pass per screen | parity report every 6 h (`npm run laporan`) |
| T+48–60 | agent | Side-by-side polish; 390 px; accessibility; console clean | console errors/warnings = 0, axe serious/critical = 0 |
| **T+60** | — | **Feature freeze.** After this only fixes, docs, video | — |
| T+60–66 | agent | README, `AI_USAGE.md`, `NOTES.md` (module map + likely judge questions), 55–60 s video (`npm run video` recording, then [`video/README.md`](../video/README.md); allow 45 min) | submission checks green |
| T+66–70 | agent + owner | Final deploy + tag `final`; owner reads `NOTES.md` (±20 min) | green |
| **T+70–71:30** | owner | Submit on the dashboard: URL, repo, video, AI disclosure | submitted ≥ 30 min before close |
| **T+72** | — | **No commit, push or deploy after this.** The site stays up ≥ 60 days with an uptime monitor | — |

Rules inside the window:

- Work order = rubric weight × visibility (visual 35, workflow 25, motion 25, code 15 — the same weights as `alat/pariti`).
- Controls not built yet are `aria-disabled` with a "Not in this build" tooltip and listed under Known gaps. Fewer screens done
  fully beat many screens half done.
- One short parity summary to the owner every 6 h. If the agent is stalled (host load, disk) for more than 30 min, the owner
  is alerted at once.
- Plan B: if the automated agent cannot run, the owner opens an interactive agent session and follows this file step by step.
- Login or account screens of the target are shown as labelled, non-working demo screens. They never collect a password or
  payment data.

## Gates per phase

| Phase | Command | Pass |
|---|---|---|
| Every commit | `npm run typecheck && npm test` | green |
| Every deploy (≈ 6 h) | `scripts/gerbang-ujian.sh` (typecheck → unit → build → e2e Chromium 1440 + WebKit iPhone 13 → laporan) | green, > 0 e2e tests |
| T+24 | e2e of the core flow, one browser | passes end to end |
| T+60 | `npm run laporan` | console 0, axe serious/critical 0 |
| T+70 | submission checks + live URL + label + `noindex` | all green |

## Seed dry run

`node alat/benih/cli.ts --uji-kering --e2e --imej --keluar <file>` generates the finale project into a throwaway folder, times
each stage and fails when the total is over the 20-minute budget in `alat/benih/config.json`. Both the folder and the throwaway
image are removed afterwards. CI runs the same dry run with `--e2e` (no image builder there).

<!-- dry-run:start -->
Measured 2026-12-05 19:20 UTC on the shared build host (load average ≈ 30–58 during the run), with
`--e2e --imej`; e2e = Chromium 1440 + WebKit iPhone 13, image = generated `deploy/Dockerfile` through the remote image builder.

| Stage | Seconds | Result |
|---|---:|---|
| install | 133 | ok |
| npm run build | 24 | ok |
| npm run typecheck | 9 | ok |
| npx vitest run | 30 | ok |
| e2e | 80 | ok |
| docker image | 28 | ok |
| **Total** | **304** | budget 1200 s (within) |
<!-- dry-run:end -->
