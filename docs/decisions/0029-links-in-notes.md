# 0029: Web addresses in notes are links

Status: accepted (2026-12-22).

## Context

Google's help page on search (H09) lists URLs among the types notes can be
filtered by. Kembar had no such filter, and an address in a note was plain text
that had to be copied by hand.

The help pages we read do not describe how a link looks or behaves on a card.
Everything below except the existence of the URLs filter is our choice, not a
measured match.

## Decision

1. An address starts with `http://`, `https://` or `www.`. Punctuation that ends
   the sentence stays outside the link. A bare `example.com` is not linked:
   "charger.Try" would look the same. No other scheme becomes a link.
   The rule is in `src/notes/links.ts` and nothing new is stored.
2. On a card the address is a link that opens in a new tab, without telling the
   other site where it came from. It keeps the text colour and is underlined,
   because that colour is the one checked on every note colour in both themes.
3. A link is still part of its card: a press on it can drag the card or hold it
   on a touch screen, and while notes are being selected a click on it selects
   the note.
4. The editor's text field cannot hold links, so the addresses are listed under
   it, each one once, and follow the text as it is typed.
5. Search offers "URLs" when a note outside Trash has an address.
6. A card cuts a long text. An address below the cut cannot take keyboard focus
   there, because focus would scroll the hidden part into view and leave the card
   showing the middle of the note. The editor's list has it. WebKit moves a link that
   fills the last line up to the cut; an empty element after the text stops that,
   so the card is cut the same way in both engines. In Trash, where
   notes do not open, such an address is reached by restoring the note first.
   List cards show every item, so all their links stay reachable.
7. (2026-12-28) A card shows an address without `https://`. One still longer than
   `linkMaxLength` in `src/data/rules.json` (28 characters) is shown as its site
   and its last part: `github.com/…/ops.ts`. A last part longer than
   `linkLastPartMaxLength` (16) is cut but keeps its file ending:
   `HARDEST-WORK….md`. Two lines on a phone card hold that. The site is never cut, and a name before an `@` is left out,
   so the card cannot name a different site from the one that opens. Only the
   display changes: the link and its tooltip hold the full address, and the stored
   text, search, copies of the note and the editor's list are as they were.

## Evidence

`tests/links.test.ts` covers what is and is not an address. `e2e/links.spec.ts`
opens, drags and selects by a link in Chromium and WebKit, and answers the
outside address inside the test. It also tabs through a card with an address
below the cut. The unit tests include a browser without `URL.canParse` (Safari
before 17), where one saved address used to blank the whole app.
`e2e/dossier.spec.ts` checks that no address in the dossier takes more than two
lines on a card or breaks inside a word.

## Consequences

- No link previews: they need a server to read the other page, and Kembar has
  none.
- A note that is only an address is opened from the space around the text.
- The editor now opens as tall as its text. It was measured while still hidden,
  so a longer note opened cut to two lines, which hid the addresses above the list
  (`src/ui/fitText.ts`, `e2e/editor-fit.spec.ts`).
- Undo: revert this ADR's commit.
