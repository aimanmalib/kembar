<p align="center"><img src="brand/logo-512.png" width="112" height="112" alt="Kembar"></p>

<h1 align="center">Kembar</h1>

<p align="center">Clone Hackathon rehearsal · clean-room study of Google Keep · not affiliated with Google<br><a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="License: MIT"></a></p>

<p align="center"><b>Google Keep's documented behaviour, rebuilt from an empty folder</b><br>
<a href="https://kembar.sasateguh.com"><b>live demo</b></a> · <a href="docs/deck.pdf">Round 1 deck (PDF)</a> · <a href="#quick-start">Quick start</a> · <a href="#known-gaps-and-limitations">Limits</a><br>
Built in Malaysia by <a href="https://aimanmalib.com">Aiman Malib</a> · <a href="https://sasateguh.com">Sasa Teguh</a></p>

156 browser tests pass (101 in Chromium, 55 in WebKit). 22 of 23 scored checklist items pass; counting the 23 items without a reference as zero, parity is 43.3 %.

<p align="center"><img src="docs/images/screenshot-desktop.png" width="640" alt="Kembar on desktop: pinned and other notes in a grid"> <img src="docs/images/screenshot-mobile.png" width="180" alt="Kembar on iPhone: notes in two columns"></p>

Kembar is a from-scratch rebuild of the Google Keep web app, made as a
rehearsal for **Clone Hackathon** (haX.baby). It tests a full clone workflow
(observe, build, compare, gate, deploy) before the finale target is revealed.

- Live: https://kembar.sasateguh.com (opens with ten demo notes; Settings has Reset demo)
- Rehearsal tags: `latihan-72j` (`7e56d4d`, the state after 72 hours) and
  `latihan-akhir` (the repairs after it). Between them: the retrospective,
  a script that measures commit size (C04), and a deck with the final
  numbers and current screenshots. The app itself did not change.
- After the tags: drafts are stored while they are typed, and a refused write
  is reported ([ADR 0032](docs/decisions/0032-save-while-typing.md)).
- What the 72 hours cost and taught: [the retrospective](docs/RETRO.md)
- How the code fits together: [module map and ten questions](NOTES.md)
- Round 1 deck: [docs/deck.pdf](docs/deck.pdf), generated from `deck/kandungan.json` ([ADR 0019](docs/decisions/0019-round1-deck.md))

## Quick start

```sh
npm ci && npm run dev
```

## Tests

```sh
npm run typecheck && npm test  # strict types + unit tests (Vitest)
npm run test:e2e               # Chromium 1440 px + WebKit iPhone 13 (Playwright)
```

The full gate, `scripts/gerbang-ujian.sh`, runs all of the above plus a
production build, and fails if no tests ran.

## AI disclosure

Built with Claude Code running Claude Opus 5.5 and Opus 5.6. Full list and how it is used:
[AI_USAGE.md](AI_USAGE.md).

## Clean-room method

No code, styles, fonts, icons or assets are taken from Google's servers, and
no automated browser ever opens the target. Observation is limited to manual
screenshots taken by the owner and public help pages read by hand. Those
screenshots are never committed. Details:
[docs/decisions/0002-clean-room.md](docs/decisions/0002-clean-room.md).
Every source we looked at, with dates and what it was used for, is in
[the observation log](docs/OBSERVATION.md).

## Clone kit

Reusable tools for any clone target, in `alat/`:

- `npm run pariti -- validate|score|import|board`: parity checklist
  (`alat/pariti/latihan.json`, 46 items), weighted score and a static HTML
  board. Scoring rule: [docs/decisions/0003-parity-kit.md](docs/decisions/0003-parity-kit.md).
- `npm run shotlist`: turns the checklist into a named list of manual
  captures (Telegram text plus a Markdown table kept out of git).
- `alat/gerbang/`: shared e2e fixture. Console errors/warnings fail every
  spec, axe per view (serious/critical fail), keyboard-only, reduced-motion,
  reload and two-tab checks. `npm run laporan` writes `laporan/gerbang.json`
  and `laporan/pariti.json`. Rules: [docs/decisions/0004-gate-kit.md](docs/decisions/0004-gate-kit.md).
- `node alat/tangkap/cli.ts [base-url]`: screenshots of this clone per parity
  item, viewport and state; any host outside its allowlist is refused.
- `npm run sebelah -- <reference-folder>`: side-by-side page (ours, reference,
  overlay with opacity slider and 8 px grid) in `laporan/sebelah/`. The
  reference folder must be outside the repo or git-ignored; it is refused otherwise.
- `npm run video -- [base-url] [--rancang]`: acts out and records the 55–60 s
  walkthrough of this clone (desktop, then 390 px) plus `.srt`/`.vtt` captions
  and draft narration JSON in `laporan/video/`. The film made from it is
  described in [video/README.md](video/README.md)
  ([ADR 0022](docs/decisions/0022-walkthrough-film.md)).
- `npm run benih -- <folder> --nama … --tajuk … --sasaran … --domain …`:
  generates the finale project: same locked stack, this kit, nginx/Docker,
  the finale label and a README skeleton. `--uji-kering` builds a throwaway
  copy. Rules: [docs/decisions/0005-side-by-side-video-seed.md](docs/decisions/0005-side-by-side-video-seed.md).

## Parity report

Produced by `npm run laporan` from `laporan/pariti.json` (with
`laporan/gerbang.json`), never written by hand. Item status comes from the e2e
run: an item passes when every e2e test it names passed and our screenshot of
it exists; code-quality items pass on gate measures (C01 console, C02 axe).
Items without a reference are not counted, so the 15 visual items wait for
captures. C04 (small, meaningful commits) is measured from git and does not
pass: 17 commits of the rehearsal changed more than 400 hand-written lines
([ADR 0018](docs/decisions/0018-parity-status-from-evidence.md),
[ADR 0031](docs/decisions/0031-measure-commit-size.md)).

<!-- pariti:mula (npm run laporan) -->
| Category | Weight | Items | Counted | Passed | Passed / counted |
|---|---:|---:|---:|---:|---:|
| V Visual | 35 | 15 | 0 | 0 | not counted |
| W Workflow | 25 | 15 | 14 | 14 | 100 % |
| M Motion and input | 25 | 10 | 3 | 3 | 100 % |
| C Code quality | 15 | 6 | 6 | 5 | 83.3 % |

Weighted parity: **96.2 %** over 65 % of the category weight (22 of 23 counted items pass; 46 items in total). Generated 2026-12-24 02:25 UTC.
<!-- pariti:tamat -->

## Known gaps and limitations

The current build has the Keep frame (header, drawer, composer, note cards, a
masonry grid with Pinned and Others on one left edge
([ADR 0028](docs/decisions/0028-one-left-edge.md)), list view, and the Notes, Reminders,
label, Archive and Trash views) and the core workflows: create a note or a
checklist (empty drafts are discarded), edit in a dialog with an "Edited"
time, tick and reorder list items (drag or Alt+Up/Down), pin, colour, archive,
trash, restore, delete forever and Empty Trash (Trash empties itself after 7
days). Notes live in IndexedDB with an operation log, survive a reload and sync
between tabs; layout and theme persist. Without IndexedDB (some private modes)
the app runs from memory and says so
([ADR 0011](docs/decisions/0011-store-operation-log.md)). Text is stored while it
is typed, so a reload keeps an open draft (all but about the last 0.4 seconds,
longer on a busy machine), and a write the browser refuses (a full disk) shows
an alert with Try again
([ADR 0032](docs/decisions/0032-save-while-typing.md)). A refused change lives
only on screen until a retry works. Labels can be
created, renamed and deleted (Edit labels) and added from a note's More menu;
search finds notes by text, type, label or colour; trash and archive show an
Undo snackbar, and the editor has Undo/Redo with Ctrl+Z and Ctrl+Shift+Z
([ADR 0012](docs/decisions/0012-labels-search-undo.md)). Notes
can be selected (check on the card corner, or hold a note on a touch screen) and pinned, coloured, reminded,
archived, trashed or copied together as one Undo step; reminders come from
presets or a date and time, show as a chip and fill the Reminders view (no
system notifications); they can repeat daily, weekly, monthly or yearly
([ADR 0025](docs/decisions/0025-repeating-reminders.md)); a note can be copied and its checkboxes shown or hidden
([ADR 0013](docs/decisions/0013-select-remind-copy.md)). The open composer has
working reminder, colour, label, checkbox, archive, undo and redo tools, a note made in a label view gets that label, and selected notes
can be labelled together
([ADR 0023](docs/decisions/0023-composer-tools-bulk-labels.md)). Pictures can start
a note or be added in the composer and the editor, up to six per note; they are
kept in this browser only and can be found with the Images search filter, and
Refresh reads the notes from storage again
([ADR 0024](docs/decisions/0024-pictures-and-refresh.md)). Web addresses in a
note are links and can be found with the URLs search filter; there are no link
previews ([ADR 0029](docs/decisions/0029-links-in-notes.md)). Drawing,
collaborators, place reminders and custom repeat rules are not built; those controls say "Not in this build" and do
nothing. The dark theme covers every view, with twelve note colours
checked for 4.5:1 text contrast in both themes; on a phone the editor fills
the screen with its toolbar at the bottom
([ADR 0014](docs/decisions/0014-views-dark-phone-editor.md)). Notes can be
dragged into a new order with a mouse, or by touch after holding the note
([ADR 0026](docs/decisions/0026-touch-hold.md)), or moved with Shift+J /
Shift+K; the order is stored and syncs. A drag held near the top or bottom
edge scrolls the page ([ADR 0027](docs/decisions/0027-edge-scroll.md)). In a checklist, n / p and Shift+N /
Shift+P step through and move items
([ADR 0016](docs/decisions/0016-note-order.md)); Ctrl+] / Ctrl+[ indent an
item one level, never the first, and dragging
an item's handle right or left does the same with a mouse
([ADR 0020](docs/decisions/0020-list-indent-more-help-pages.md)). The Settings
window chooses where new and ticked list items go
([ADR 0021](docs/decisions/0021-list-settings-drag-indent.md)). All sizes and colours are
estimates, not measurements, and the proprietary typeface is replaced by
Roboto/Arial from the visitor's system
([ADR 0010](docs/decisions/0010-layout-frame-estimated-tokens.md)).

The rehearsal started (T0 2026-12-19 20:49 UTC) without the planned manual
captures: references are eleven public help pages, text only
([ADR 0009](docs/decisions/0009-rehearsal-fallback-references.md)). Visual
and most motion items have no reference yet, so the parity score covers
documented behaviour and code quality only.

## Built during Clone Hackathon

This repository is the rehearsal and kit for Clone Hackathon, started with
commit `aa9cb14` on 2026-12-02. The finale clone is a separate repository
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

MIT for our code. See [LICENSE](LICENSE). Google Keep is a trademark of
Google LLC; this project is not affiliated with or endorsed by Google.
