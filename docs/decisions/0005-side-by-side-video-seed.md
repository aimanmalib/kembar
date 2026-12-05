# 0005 — Side-by-side review, walkthrough recorder and finale seed

Status: accepted (2026-12-05)

## Context

PRD §5 P0.4 asks for three more kit tools: a side-by-side page that compares
our captures with the owner's manual reference captures, a script that
records the 60-second walkthrough with captions (K17), and a generator for the
finale project (K4, K5, K8, K15, K16) so the finale repository starts after
kickoff from a tested seed instead of from memory.

## Decision

1. **`alat/sebelah/`** pairs `laporan/kita/<ID>-<viewport>-<state>.png` with
   reference files named by the parity item's `bukti.rujukan` IDs (`D01.png` or
   `clone-keep-D01.png`; `D*` = desktop, `M*` = mobile, set in `config.json`).
   It copies both images into `laporan/sebelah/` (git-ignored) and writes one
   static page: ours, reference, and an overlay with an opacity slider and an
   8 px grid. Clean-room guard (K6): the reference folder and the output folder
   must be outside the repo, or inside it only when git ignores them and tracks
   nothing under them. A repo without git metadata refuses any folder inside it.
   Git runs with every `GIT_*` variable removed, so a hook cannot redirect it.
2. **`alat/video/`** reads scenes (phase, path, seconds, caption, steps) from
   `config.json`; validation enforces 55–60 s and desktop scenes before mobile
   ones. Each phase is one Playwright context with `recordVideo`, so the output
   is `desktop.webm` and `mobile.webm`, plus `sari.srt`, `sari.vtt` and
   `skrip-draf.json` / `filem-draf.json` in the shape `pakej video` reads. Scene
   URLs and every browser request go through the `alat/tangkap` allowlist.
   Rendering, voice and burnt-in captions stay in the house video pipeline
   (P2c), never on this host.
3. **`alat/benih/`** copies the kit's own config files and `alat/` (minus the
   rehearsal checklist and the seed itself), fills `templat/` (label pill shell,
   empty `tokens.css`, nginx + Dockerfile, README skeleton, K16 `.gitignore`)
   and rewrites `package.json` / `package-lock.json` under the new name with the
   kit's exact dependency set, so `npm ci` installs the same locked versions.
   It refuses a target inside this repo (K2) or a non-empty folder.
   The parity kit gained a `doc` key in `alat/pariti/config.json` so the
   finale points at its own empty `pariti.json`.
4. Tests: the unit suite generates a seed in a temp folder and runs its build,
   typecheck and unit tests with the kit's installed packages linked in (same
   lockfile). The full gate also runs `node alat/benih/cli.ts --uji-kering`,
   which does a real `npm ci` in a temp folder and deletes it afterwards.

## Consequences

- Finale image: multi-stage build, only `dist/` reaches the nginx stage; the
  shared header snippet is included in every `location` (K5).
- The label pill ignores pointer events, so it cannot block the cloned UI.
- Undo: delete `alat/sebelah`, `alat/video` or `alat/benih` and the
  `benih` step in `scripts/gerbang-ujian.sh`; nothing else depends on them.
