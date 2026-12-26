# 0014 — Views, dark theme and the phone editor

Status: accepted (2026-12-20)

## Context

This step covers the remaining visual items V07–V15 of the parity list: the editor
modal, palette, menus, dialogs, search, empty states, the dark theme, the full
phone frame and the snackbar. Most of these were built with the workflows
([ADR 0011](0011-store-operation-log.md),
[ADR 0012](0012-labels-search-undo.md), [ADR 0013](0013-select-remind-copy.md));
they had no evidence of their own. References are still text only
([ADR 0009](0009-rehearsal-fallback-references.md)), so the values below are
estimates.

## Decision

1. **One spec carries the view evidence** (`e2e/views.spec.ts`): each V item
   has a test that opens the state, checks its shape and captures our clone to
   `laporan/kita/` in light and, where it matters, dark.
2. **Twelve note colours.** The public palette of the target lists a dark
   blue between blue and purple that ours lacked; it is added as data
   (`src/data/ui.json` `colors`) with a light and a dark token
   (`--k-note-darkblue`). The test paints a card with every colour in both
   themes and requires 4.5:1 for its title.
3. **Dark chip fill is 6 % white, not 10 %.** On the yellow note (the
   lightest dark colour) 10 % left 12 px chip text at about 4.4:1, and axe
   failed the dark notes view. 6 % keeps about 4.8:1 and the chip still
   reads on the default dark card.
4. **The phone editor is a column**: title and body take the free space and
   "Edited …" plus the toolbar sit at the bottom of the screen, as a
   full-screen editor does; long notes still scroll inside the dialog.
5. **"No dead controls" is checked generically**: every control in the card tools, the
   editor and the open composer is either `aria-disabled` with the
   "Not in this build" tooltip, or pressing it changes the page (a DOM
   mutation). A fresh note per press keeps archive and trash from removing the
   card under test.
6. **axe failures name their first node** (`alat/gerbang/a11y.ts`), so a
   contrast failure points at the element instead of a count.

## Consequences

- Touch cards still carry no tools (the editor has them); the phone test uses
  the editor's More menu and the settings menu opened after scrolling.
- Undo: remove `darkblue` from `ui.json` and the two tokens; notes with that
  colour fall back to the default background through
  `var(--k-note-<name>, var(--k-bg))`.
