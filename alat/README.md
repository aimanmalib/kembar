# Clone kit

My own tools. None of them is in the deployed image. Commands run from the root of
the repository.

## For checking any clone

- `alat/pariti/`, `npm run pariti -- validate|score|import|board`: parity checklist
  (`alat/pariti/latihan.json`, 46 items), weighted score and a static HTML
  board. Scoring rule: [docs/decisions/0003-parity-kit.md](../docs/decisions/0003-parity-kit.md).
- `alat/shotlist/`, `npm run shotlist`: turns the checklist into a named list of manual
  captures (Telegram text plus a Markdown table kept out of git).
- `alat/gerbang/`: shared e2e fixture. Console errors/warnings fail every
  spec, axe per view (serious/critical fail), keyboard-only, reduced-motion,
  reload and two-tab checks. `npm run laporan` writes `laporan/gerbang.json`
  and `laporan/pariti.json`, and the table in [docs/PARITY.md](../docs/PARITY.md). Rules:
  [docs/decisions/0004-gate-kit.md](../docs/decisions/0004-gate-kit.md).
- `npm run saiz-repo`: counts the files in git and writes the sentence about the
  size of this repository in the main README. A unit test fails when it is out of date.
- `alat/hidup/`, `npm run hidup`: after a deploy, runs the About, address, undo and offline
  browser tests against the live site in both engines and checks the headers of
  `/sw.js` ([ADR 0045](../docs/decisions/0045-check-the-deployed-site.md)).
- `node alat/tangkap/cli.ts [base-url]`: screenshots of this clone per parity
  item, viewport and state; any host outside its allowlist is refused.
- `npm run pictures`: takes the screenshots in the main README, the link preview and the
  deck's picture of the grid from the live site. It refuses a page where the
  event label or the logo is hidden or a card is cut off
  ([ADR 0048](../docs/decisions/0048-pictures-from-the-live-site.md)).
- `alat/sebelah/`, `npm run sebelah -- <reference-folder>`: side-by-side page (ours, reference,
  overlay with opacity slider and 8 px grid) in `laporan/sebelah/`. The
  reference folder must be outside the repo or git-ignored; it is refused otherwise.
  With `--ukur` it writes numbers to `laporan/sebelah.json` instead: pixels and
  edges that match, the boxes that differ most, and the length of a movement in ms
  ([ADR 0049](../docs/decisions/0049-side-by-side-numbers.md)).
- `alat/latihan-visual/`: a drill for that tool. Its reference is a set of pictures of
  [Memos](https://github.com/usememos/memos), an MIT-licensed notes app, taken on my
  own machine ([source and licence](latihan-visual/acuan/SOURCE.md),
  [ADR 0050](../docs/decisions/0050-visual-drill-reference.md)). The page rebuilt from
  them, with icon shapes from the Lucide library, is in
  [`bina/`](latihan-visual/bina/HALAMAN.md) and its numbers are in
  [`laporan/sebelah.json`](../laporan/sebelah.json), explained in
  [docs/VISUAL-DRILL.md](../docs/VISUAL-DRILL.md). A second drill, on a Kanban board, was
  built outside this repository; its numbers are in
  [`laporan/sebelah-kanban.json`](../laporan/sebelah-kanban.json).
- `alat/video/`, `npm run video -- [base-url] [--rancang]`: acts out and records the 55–60 s
  walkthrough of this clone (desktop, then 390 px) plus `.srt`/`.vtt` captions
  and draft narration JSON in `laporan/video/`. How to narrate it is
  described in [video/README.md](../video/README.md)
  ([ADR 0022](../docs/decisions/0022-walkthrough-film.md)).
  With `--config alat/video/drag-reorder.json` it records the clip at the top of
  the main README and writes the ffmpeg command that turns it into a GIF
  ([ADR 0043](../docs/decisions/0043-readme-animation.md)).
  With `--config alat/video/round1.json` it records the silent film
  `video/demo.mp4` ([ADR 0071](../docs/decisions/0071-a-silent-film-in-the-repository.md)).
- `alat/benih/`, `npm run benih -- <folder> --nama … --tajuk … --sasaran … --domain …`:
  writes the starter of the finale repository: build settings, the test runner,
  deploy files and a README skeleton, with no component, stylesheet or state code.
  `--uji-kering` builds a throwaway copy. The tools above stay here;
  `laporan`, `sebelah` and `alat/tangkap` work on that repository with
  `--repo <folder> --doc <checklist>`
  ([ADR 0055](../docs/decisions/0055-empty-finale-starter.md)).

## For this app only

- `alat/offline/`: runs during the build and writes the service worker from
  `src/offline/`; its `config.json` has the switch that turns it off
  ([ADR 0042](../docs/decisions/0042-open-without-a-connection.md)).
- `alat/headers/`: gives the local preview, and so every browser test, the same
  security headers as the deployed site.
- `alat/dossier/`, `npm run dossier`: writes the notes of `/?dossier` from
  `docs/ROUND-1.md`. Its `config.json` names the first and last words of each passage
  (`also` for a second one);
  a unit test fails when the notes are out of date
  ([ADR 0061](../docs/decisions/0061-the-dossier-opens-as-notes.md)).
- `alat/ikon/`: writes `src/data/icons.json` from the Material Symbols npm package.
- `alat/dek/`, `npm run rajah`: draws the deck's diagrams and the table of parts in
  [NOTES.md](../NOTES.md) from the source
  ([ADR 0036](../docs/decisions/0036-deck-diagrams-from-source.md)).
