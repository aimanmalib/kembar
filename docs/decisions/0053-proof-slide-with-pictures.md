# 0053: The proof slide shows the live projects

Status: accepted (2026-12-27). Adds to
[ADR 0036](0036-deck-diagrams-from-source.md) and
[ADR 0048](0048-pictures-from-the-live-site.md).

## Context

Slide 2 listed four projects as text with links. A reader had to open each link
to see that the project exists. One link also led to a sign-in page.

## Decision

1. Slide 2 is a figure with four cards: a picture of the live site, the name, one
   sentence and the result. `alat/dek/proof.ts` draws it from `proof` in
   `deck/rajah.json`. A yellow card marks a project that won something. A unit
   test compares the results and links with [PROOF.md](../PROOF.md).
2. `npm run pictures` takes the four pictures. Their hosts are a second list,
   `proofHosts` in `alat/tangkap/config.json`, used only for entries with a
   `url`. The list for the clone does not change, so parity captures still
   refuse every other host.
3. Such an entry names a `ready` text. The tool waits for it, because Terkini
   once answered with "The recorded run did not load" during a check. It also
   stops when the page asks for a password.
4. Links inside a figure cannot be clicked in the PDF, so all seven addresses
   are in the foot of the slide.

## Consequences

- `npm run pictures -- --only deck/img/proof-` takes these four again and leaves
  the pictures of the clone alone. Then `npm run rajah` and the deck tool.
- The text in this figure is 30 units, not 28: the foot makes the figure
  smaller. `e2e/deck.spec.ts` measures the result.
- Undo: restore the earlier slide 2 in `deck/kandungan.json`, then delete
  `alat/dek/proof.ts`, its words and the four pictures.
