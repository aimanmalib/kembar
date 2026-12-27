<p align="center"><img src="brand/logo-512.png" width="112" height="112" alt="Kembar"></p>

<h1 align="center">Kembar</h1>

<p align="center">Clone Hackathon rehearsal · clean-room study of Google Keep · not affiliated with Google<br><a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="License: MIT"></a></p>

<p align="center"><b>Google Keep's documented behaviour, rebuilt from an empty folder</b><br>
<a href="https://kembar.sasateguh.com"><b>live demo</b></a> · <a href="docs/deck.pdf">Round 1 deck (PDF)</a> · <a href="#quick-start">Quick start</a> · <a href="#known-gaps-and-limitations">Limits</a><br>
Built in Malaysia by <a href="https://aimanmalib.com">Aiman Malib</a> · <a href="https://sasateguh.com">Sasa Teguh</a></p>

<p align="center">477 unit tests and 311 browser tests pass. The browser tests run in Chromium and in WebKit as iPhone 13. <a href="https://kembar.sasateguh.com/about">Rerun the core checks in your own browser</a>.</p>

Kembar is a from-scratch rebuild of the Google Keep web app, made as a rehearsal for **Clone Hackathon** (haX.baby): 72 hours on the clock, then additions and repairs.

<p align="center"><img src="docs/images/drag-reorder.gif" width="760" alt="The Meeting notes card is dragged to the front of the grid while the other notes make room, then Shift+J moves it on one place, twice"><br>
<sub>Recorded on the live demo. The recorder draws the pointer and the key names.</sub></p>

<p align="center"><img src="docs/images/screenshot-desktop.png" width="640" alt="Kembar on desktop: pinned and other notes in a grid"> <img src="docs/images/screenshot-mobile.png" width="180" alt="Kembar at iPhone width: all ten notes in two columns"></p>

## For judges: two minutes

1. Open https://kembar.sasateguh.com. It starts with ten demo notes and needs no sign-in.
2. Press `?` for the 26 shortcuts. Try `c` to write a note, `j` and `k` to move, `e` to archive, then `Ctrl+Z` to bring it back.
3. Open [/about](https://kembar.sasateguh.com/about) and press **Run the checks here**. Your browser makes 2,000 random changes, undoes them all and compares the notes.
4. On the same page, **Show the parts** draws a line around each main component of the running app, with its file and the state it reads.
5. Reload, open a second tab, or turn the network off: the notes are still there, and both tabs agree.
6. Narrow the window below 600 px, or open it on a phone: two columns, a drawer, a full-screen editor.
7. Read the code from [the module map and ten questions](NOTES.md). The hardest workflow is [a table of states](docs/HARDEST-WORKFLOW.md), and [72 edge cases](docs/EDGE-CASES.md) each name their test. The full [Round 1 dossier](docs/ROUND-1.md) is here too.

| Check | Result |
|---|---|
| Unit tests | 477 pass |
| Browser tests | 311 pass (180 in Chromium at 1440 px, 131 in WebKit as iPhone 13) |
| Console errors or warnings in those tests | 0 |
| Serious or critical axe findings | 0 in 77 views |

**Measured on two other apps.** The Keep rehearsal had no pictures of its target, so its sizes are estimates and the 15 visual checklist items are unscored. To test the missing step I rebuilt one screen of Memos, an open-source notes app, from pictures, with icon shapes from the Lucide library, not from the pictures: 99.26 % of edges match at 1440 px and 99.30 % at 390 px, after 32 minutes. A second drill rebuilt one screen of Kanboard, an open-source Kanban board, in 25 minutes: 98.86 % of edges match at 1440 px and 99.51 % at 390 px. [How it was measured, and what still differs](docs/VISUAL-DRILL.md).

## Rehearsal record

- Rehearsal tags: `latihan-72j` (`7e56d4d`, the state after 72 hours) and
  `latihan-akhir` (the repairs after it). Between them: the retrospective,
  a script that measures commit size (C04), and a deck with the final
  numbers and current screenshots. The app itself did not change.
- More commits came after the 72 hours than inside them: drafts stored while they are typed, a tablet layout, `/about` with checks that run in your browser, Show the parts, undo from the grid, and use without a connection. To see only the 72 hours, check out `latihan-72j`.
- What the 72 hours taught: [the retrospective](docs/RETRO.md)
- How the code fits together, and what each feature does: [module map, feature list and ten questions](NOTES.md)
- Round 1 deck: [docs/deck.pdf](docs/deck.pdf), generated from `deck/kandungan.json`, with diagrams drawn from the source ([ADR 0036](docs/decisions/0036-deck-diagrams-from-source.md)); its results link to [their sources](docs/PROOF.md)

## Quick start

```sh
npm ci && npm run dev
```

It opens with the ten demo notes; Settings has Reset demo.

## Tests

```sh
npm run typecheck && npm test  # strict types + unit tests (Vitest)
npm run test:e2e               # Chromium 1440 px + WebKit iPhone 13 (Playwright)
```

The full gate, `scripts/gerbang-ujian.sh`, runs all of the above plus a
production build, and fails if no tests ran.

## AI disclosure

Built with Claude Code running Claude Opus 5.5 and Opus 5.6. A Claude Fable model drafted the first project brief. Full list and how it is used:
[AI_USAGE.md](AI_USAGE.md).

## Clean-room method

No code, styles, fonts, icons or assets are taken from Google's servers, and
no automated browser ever opens the target. For this rehearsal the only source
was the text of eleven public Google Keep help pages, which the coding agent
read through web search. No screenshots of the target were available or used.
In the finale the owner takes them by hand, and they are never committed.

Details:
[docs/decisions/0002-clean-room.md](docs/decisions/0002-clean-room.md).
Every source we looked at, with dates and what it was used for, is in
[the observation log](docs/OBSERVATION.md).

## Clone kit

Reusable tools for any clone target, in `alat/`. Some folder names are Malay: `alat` is tools, `laporan` reports, `benih` seed, `sebelah` side by side, `tangkap` capture, `pariti` parity, `latihan` rehearsal.

- `npm run pariti -- validate|score|import|board`: parity checklist
  (`alat/pariti/latihan.json`, 46 items), weighted score and a static HTML
  board. Scoring rule: [docs/decisions/0003-parity-kit.md](docs/decisions/0003-parity-kit.md).
- `npm run shotlist`: turns the checklist into a named list of manual
  captures (Telegram text plus a Markdown table kept out of git).
- `alat/gerbang/`: shared e2e fixture. Console errors/warnings fail every
  spec, axe per view (serious/critical fail), keyboard-only, reduced-motion,
  reload and two-tab checks. `npm run laporan` writes `laporan/gerbang.json`
  and `laporan/pariti.json`. Rules: [docs/decisions/0004-gate-kit.md](docs/decisions/0004-gate-kit.md).
- `npm run hidup`: after a deploy, runs the About, address, undo and offline
  browser tests against the live site in both engines and checks the headers of
  `/sw.js` ([ADR 0045](docs/decisions/0045-check-the-deployed-site.md)).
- `node alat/tangkap/cli.ts [base-url]`: screenshots of this clone per parity
  item, viewport and state; any host outside its allowlist is refused.
- `npm run pictures`: takes the screenshots on this page, the link preview and the
  deck's picture of the grid from the live site. It refuses a page where the
  event label or the logo is hidden or a card is cut off
  ([ADR 0048](docs/decisions/0048-pictures-from-the-live-site.md)).
- `npm run sebelah -- <reference-folder>`: side-by-side page (ours, reference,
  overlay with opacity slider and 8 px grid) in `laporan/sebelah/`. The
  reference folder must be outside the repo or git-ignored; it is refused otherwise.
  With `--ukur` it writes numbers to `laporan/sebelah.json` instead: pixels and
  edges that match, the boxes that differ most, and the length of a movement in ms
  ([ADR 0049](docs/decisions/0049-side-by-side-numbers.md)).
- `alat/latihan-visual/`: a drill for that tool. Its reference is a set of pictures of
  [Memos](https://github.com/usememos/memos), an MIT-licensed notes app, taken on my
  own machine ([source and licence](alat/latihan-visual/acuan/SOURCE.md),
  [ADR 0050](docs/decisions/0050-visual-drill-reference.md)). The page rebuilt from
  them, with icon shapes from the Lucide library, is in
  [`bina/`](alat/latihan-visual/bina/HALAMAN.md) and its numbers are in
  [`laporan/sebelah.json`](laporan/sebelah.json), explained in
  [docs/VISUAL-DRILL.md](docs/VISUAL-DRILL.md). A second drill, on a Kanban board, was
  built outside this repository; its numbers are in
  [`laporan/sebelah-kanban.json`](laporan/sebelah-kanban.json).
- `npm run video -- [base-url] [--rancang]`: acts out and records the 55–60 s
  walkthrough of this clone (desktop, then 390 px) plus `.srt`/`.vtt` captions
  and draft narration JSON in `laporan/video/`. The film made from it is
  described in [video/README.md](video/README.md)
  ([ADR 0022](docs/decisions/0022-walkthrough-film.md)).
  With `--config alat/video/drag-reorder.json` it records the clip at the top of
  this page and writes the ffmpeg command that turns it into a GIF
  ([ADR 0043](docs/decisions/0043-readme-animation.md)).
- `npm run benih -- <folder> --nama … --tajuk … --sasaran … --domain …`:
  writes the starter of the finale repository: build settings, the test runner,
  deploy files and a README skeleton, with no component, stylesheet or state code.
  `--uji-kering` builds a throwaway copy. The tools above stay here;
  `laporan`, `sebelah` and `alat/tangkap` work on that repository with
  `--repo <folder> --doc <checklist>`
  ([ADR 0055](docs/decisions/0055-empty-finale-starter.md)).

## Parity report

Produced by `npm run laporan` from `laporan/pariti.json` (with
`laporan/gerbang.json`), never written by hand. Item status comes from the e2e
run: an item passes when every e2e test it names passed and our screenshot of
it exists; code-quality items pass on gate measures (C01 console, C02 axe).
Items without a reference are not counted, so the 15 visual items wait for
captures. C04 (small, meaningful commits) is measured from git and does not
pass: 17 of the 32 commits inside the 72 hours changed more than 400
hand-written lines, and so did 3 of the commits after them.
Counting every item without a reference as zero, parity is 43.3 %
([ADR 0018](docs/decisions/0018-parity-status-from-evidence.md),
[ADR 0031](docs/decisions/0031-measure-commit-size.md)).

<!-- pariti:mula (npm run laporan) -->
| Category | Weight | Items | Counted | Passed | Passed / counted |
|---|---:|---:|---:|---:|---:|
| V Visual | 35 | 15 | 0 | 0 | not counted |
| W Workflow | 25 | 15 | 14 | 14 | 100 % |
| M Motion and input | 25 | 10 | 3 | 3 | 100 % |
| C Code quality | 15 | 6 | 6 | 5 | 83.3 % |

Weighted parity: **96.2 %** over 65 % of the category weight (22 of 23 counted items pass; 46 items in total). Generated 2026-12-27 04:56 UTC.
<!-- pariti:tamat -->

## Known gaps and limitations

What is built, feature by feature, is in [the feature list](NOTES.md#what-is-built).

- **Nothing visual is measured.** The rehearsal started (T0 2026-12-19 20:49 UTC)
  without the planned manual captures. The references are eleven public help
  pages, text only. Visual and most motion items have no reference yet, so the
  parity score covers documented behaviour and code quality ([ADR 0009](docs/decisions/0009-rehearsal-fallback-references.md)). All
  sizes and colours are estimates ([ADR 0010](docs/decisions/0010-layout-frame-estimated-tokens.md)),
  and the proprietary typeface is replaced by Roboto, served by this site
  ([ADR 0033](docs/decisions/0033-self-hosted-roboto.md)).
- **Some controls do nothing.** Drawing, collaborators, place reminders and custom
  repeat rules are not built; those controls say "Not in this build"
  ([ADR 0025](docs/decisions/0025-repeating-reminders.md)).
- **Reminders stay inside the app.** They show as a chip and in the Reminders
  view; there are no system notifications
  ([ADR 0013](docs/decisions/0013-select-remind-copy.md)).
- **Everything stays in one browser.** There is no account and no server. Two tabs
  agree, but in the same field the last write wins and text is not merged; without IndexedDB (some
  private modes) the app runs from memory and says so
  ([ADR 0011](docs/decisions/0011-store-operation-log.md)). Pictures, up to six per
  note, are kept in this browser only
  ([ADR 0024](docs/decisions/0024-pictures-and-refresh.md)).
- **The last moment of typing can be lost.** A reload keeps an open draft, all but
  about the last 0.4 seconds, longer on a busy machine. A write the browser
  refuses (a full disk) lives only on screen until Try again works
  ([ADR 0032](docs/decisions/0032-save-while-typing.md)).
- **Web addresses are links without previews**
  ([ADR 0029](docs/decisions/0029-links-in-notes.md)).

## Built during Clone Hackathon

This repository is the rehearsal and kit for Clone Hackathon, started with
commit `aa9cb14` on 2026-12-02. It tests a full clone workflow (observe, build,
compare, gate, deploy) before the finale target is revealed. The finale clone is a separate repository
generated by `alat/benih` from a tagged commit of this one; that tag and its
hash are recorded here before the finale kickoff.

## Deploy

`bash deploy/deploy.sh` builds `git archive HEAD` into an nginx image that
holds only `dist/` (CSP `default-src 'self'`, `noindex`, SPA fallback), probes
it without a network, swaps it in and checks the public URL.
`--status` and `--undur` (roll back) are described in the script header and in
[docs/decisions/0006-shell-seed-deploy.md](docs/decisions/0006-shell-seed-deploy.md).

## Stack

Vite, React 19, TypeScript (strict), CSS Modules with design tokens, Radix UI
primitives, Zustand, IndexedDB via `idb`, `motion`, React Router, Vitest and
Playwright. Reasons: [docs/decisions/0001-stack.md](docs/decisions/0001-stack.md).

## License

MIT for our code. See [LICENSE](LICENSE). The pictures in `alat/latihan-visual/acuan/`,
and the left half of `docs/images/drill-side-by-side.png`, show Memos, under its own MIT
licence ([notice](alat/latihan-visual/acuan/LICENSE)). The icons of the page in
`alat/latihan-visual/bina/` are from Lucide (ISC, parts from Feather under MIT;
[notice](alat/latihan-visual/bina/LICENSE-lucide.txt)). The left half of
`docs/images/drill-kanban-side-by-side.png` shows Kanboard, also under MIT
([notice](docs/images/LICENSE-kanboard.txt)). Google Keep is a trademark of
Google LLC; this project is not affiliated with or endorsed by Google.
