<p align="center"><img src="brand/logo-512.png" width="112" height="112" alt="Kembar"></p>

<h1 align="center">Kembar</h1>

<p align="center">Clone Hackathon rehearsal · clean-room study of Google Keep · not affiliated with Google<br><a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="License: MIT"></a> <a href="https://github.com/aimanmalib/kembar/actions/workflows/ci.yml"><img src="https://github.com/aimanmalib/kembar/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI: types, unit tests, browser tests in Chromium and a smaller set in Firefox"></a></p>

<p align="center"><b>Google Keep's documented behaviour, rebuilt in a repository that started empty</b><br>
<a href="https://kembar.sasateguh.com"><b>live demo</b></a> · <a href="docs/deck.pdf">Round 1 deck (PDF)</a> · <a href="docs/ROUND-1.md">Round 1 dossier</a> · <a href="#quick-start">Quick start</a> · <a href="#known-gaps-and-limitations">Limits</a><br>
Built in Malaysia by <a href="https://aimanmalib.com">Aiman Malib</a> · <a href="https://sasateguh.com">Sasa Teguh</a></p>

<p align="center">From the same maker: <a href="https://kekal.sasateguh.com">Kekal</a>, 1st in Malaysia and 7th of 551 at Dev3pack · <a href="https://kawal.sasateguh.com">Kawal</a>, Best Student Team at QIE Hackathon 3.0 · <a href="https://aimanmalib.github.io/terkini">Terkini</a>, Tavily track winner at Global AI Hackathon. <a href="docs/PROOF.md">Sources</a>.</p>

<p align="center">608 unit tests and 472 browser tests pass. The browser tests run in Chromium and in WebKit as iPhone 13. A smaller set, for the steps below, also runs in Firefox. <a href="https://kembar.sasateguh.com/about">Rerun the core checks in your own browser</a>.</p>

Kembar is a from-scratch rebuild of the Google Keep web app, made as a rehearsal for **Clone Hackathon** (haX.baby): 72 hours on the clock, then additions and repairs.

<p align="center"><img src="docs/images/drag-reorder.gif" width="760" alt="The Meeting notes card is dragged to the front of the grid while the other notes make room, then Shift+J moves it on one place, twice"><br>
<sub>Recorded on the live demo. The recorder draws the pointer and the key names. A <a href="video/demo.mp4">60-second film (MP4, about 3 MB, downloads)</a> without sound shows undo in two tabs and a refused save.</sub></p>

<p align="center"><img src="docs/images/screenshot-desktop.png" width="640" alt="Kembar on desktop: pinned and other notes in a grid"> <img src="docs/images/screenshot-mobile.png" width="180" alt="Kembar at iPhone width: all ten notes in two columns"></p>

## For judges: two minutes

1. Open https://kembar.sasateguh.com. It starts with ten demo notes and needs no sign-in. The [Round 1 dossier](https://kembar.sasateguh.com/?dossier) opens in the same app, as notes with one label for each scoring criterion.
2. Press `?` for the 26 shortcuts. Try `c` to write a note, `j` and `k` to move, `e` to archive, then `Ctrl+Z` to bring it back.
3. Open [/about](https://kembar.sasateguh.com/about) and press **Run the checks here**. Your browser makes 2,000 random changes, undoes them all and compares the notes.
4. On the same page, **Show the parts** draws a line around each main component of the running app, with its file and the state it reads.
5. Open a note and press Back: it closes, and you stay in the app. Reload, open a second tab, or turn the network off: the notes are still there, and both tabs agree. Or watch two tabs side by side at [/two-tabs](https://kembar.sasateguh.com/two-tabs).
6. Narrow the window below 600 px, or open it on a phone: two columns, a drawer, a full-screen editor.
7. Make it fail: [slow storage](https://kembar.sasateguh.com/?case=slow), [no notes](https://kembar.sasateguh.com/?case=empty), [blocked storage](https://kembar.sasateguh.com/?case=blocked) and [a refused save](https://kembar.sasateguh.com/?case=refused) each open at their own address. Your notes stay as they were.
8. Read the code from [the module map and ten questions](NOTES.md). The hardest workflow is [a table of states](docs/HARDEST-WORKFLOW.md), and [81 edge cases](docs/EDGE-CASES.md) each name their test. The dossier is here [as text](docs/ROUND-1.md) too.

| Check | Result |
|---|---|
| Unit tests | 608 pass |
| Browser tests | 472 pass (265 in Chromium at 1440 px, 207 in WebKit as iPhone 13) |
| Console errors or warnings in those tests | 0 |
| Serious or critical axe findings | 0 in 101 views |

**Measured against Google's own screenshots.** Google shows Keep in four pictures on the Chrome Web Store. 22 desktop sizes of Kembar, from the card to the space between sections, are within 1 px of theirs: [the table and the method](docs/KEEP-MEASURED.md). The captures I planned to take by hand never came, so the 15 visual checklist items stay unscored.

**Practised on two other apps.** I rebuilt one screen of Memos, an open-source notes app, from pictures, with icon shapes from the Lucide library, not from the pictures: 99.26 % of edges match at 1440 px and 99.30 % at 390 px, after 32 minutes. A second drill rebuilt one screen of Kanboard, an open-source Kanban board, in 25 minutes: 98.86 % of edges match at 1440 px and 99.51 % at 390 px. A blank page gets 0 % on the same measure. [Drag a line between original and rebuild](https://kembar.sasateguh.com/drill/), or read [how it was measured and what still differs](docs/VISUAL-DRILL.md).

## Where things are

| Folder | What is in it |
|---|---|
| `src/` | The app. Start with `src/store/ops.ts`, then `src/notes/`. |
| `e2e/`, `tests/` | Browser tests and unit tests |
| `docs/` | The Round 1 dossier, the hardest workflow, the edge cases and the decisions |
| `alat/` | My own tools, mostly for checking a clone: they compare pictures, score a checklist and record the walkthrough. None of them is in the deployed image. |
| `laporan/` | Test and parity numbers, written by scripts |

<!-- size:start (npm run saiz-repo) -->
The app is 158 files in `src/`. Tests are 129 files. The tools are 106 files, kept apart in `alat/`.
<!-- size:end -->

Some folder names are Malay: `alat` is tools, `laporan` reports, `benih` seed, `sebelah` side by side, `tangkap` capture, `pariti` parity, `latihan` rehearsal. Each tool is described in [alat/README.md](alat/README.md).

## Rehearsal record

- Rehearsal tags: `latihan-72j` (`7e56d4d`, the state after 72 hours) and
  `latihan-akhir` (the repairs after it). Between them: the retrospective,
  a script that measures commit size, and a deck with the final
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
npm run test:e2e               # Chromium 1440 px + WebKit iPhone 13, and a smaller set in Firefox (Playwright)
```

The full gate, `scripts/gerbang-ujian.sh`, runs all of the above plus a
production build, and fails if no tests ran.

## AI disclosure

Built with Claude Code running Claude Opus 5.5 and Opus 5.6. A Claude Fable model drafted the first project brief. Full list and how it is used:
[AI_USAGE.md](AI_USAGE.md).

## Clean-room method

None of the target's code, styles or images is in this repository, and no
automated browser ever opened Google Keep. This rehearsal has two sources: the
text of eleven public Google Keep help pages, which the coding agent read through
web search, and four screenshots on Keep's Chrome Web Store page, which it
measured. The font and the icons are open packages from npm.

In the finale the target is studied from screenshots only. The owner takes them
by hand, or an AI tool takes them in a browser unless the kickoff rules forbid
it. The README of that build says which. The pictures are never committed, and
nothing else of the target is saved.

Details:
[docs/decisions/0002-clean-room.md](docs/decisions/0002-clean-room.md).
Every source we looked at, with dates and what it was used for, is in
[the observation log](docs/OBSERVATION.md).

## Parity report

What was counted, what passes and what does not: [docs/PARITY.md](docs/PARITY.md).
`npm run laporan` writes its table from the test results.

## Known gaps and limitations

What is built, feature by feature, is in [the feature list](NOTES.md#what-is-built).

- **Colours, motion and the phone layout are not measured.** The planned manual
  captures never came. Desktop sizes come from four screenshots Google published
  ([ADR 0070](docs/decisions/0070-sizes-measured-on-published-pictures.md)); the rest are estimates
  ([ADR 0010](docs/decisions/0010-layout-frame-estimated-tokens.md)). Visual and most motion items still have no
  capture, so the parity score covers documented behaviour and code quality ([ADR 0009](docs/decisions/0009-rehearsal-fallback-references.md)).
  The proprietary typeface is replaced by Roboto, served by this site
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
- **Large collections are not windowed.** The grid draws every card. With 500
  notes a new note appears in 0.3 seconds on a two-core machine, and with 1,000
  in up to 0.7; beyond that it slows down
  ([ADR 0062](docs/decisions/0062-one-new-note-measures-one-card.md)).

## Who does what in the 72 hours

I work alone, so I hold all three roles, and each block of the finale is split between them.

| Role | Hours | Work |
|---|---|---|
| Frontend craft | 0 to 60 | Screenshots of the target, tokens, layout, core screens, motion, side-by-side polish |
| System logic | 0 to 60 | Routes, operations, store, storage, undo, shortcuts, error states |
| QA | End of every block; final pass 48 to 60 | Side by side with the captures, 0 console errors, 0 serious axe findings |

The feature list closes at hour 60. Hours 60 to 70 hold only fixes, the setup guide, the video and the submission; the last two are spare. [The full plan](docs/FINALE.md) gives each block its "Done when".

## Built during Clone Hackathon

This repository is the rehearsal and kit for Clone Hackathon, started with
commit `aa9cb14` on 2026-12-02. It tests a full clone workflow (observe, build,
compare, gate, deploy) before the finale target is revealed.

The finale clone will be a new repository, created after kickoff. Its starter holds build settings, the test runner and the deploy files. Every component, stylesheet and state machine is written inside the 72 hours. The starter is generated by `alat/benih` from a tagged commit of this repository; that tag and its hash are recorded here before kickoff.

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
