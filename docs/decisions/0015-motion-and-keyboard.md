# 0015 — Motion and keyboard

Status: accepted (2026-12-20)

## Context

This step covers the motion and keyboard items of the parity list (M01–M10). The
references are still text only ([ADR 0009](0009-rehearsal-fallback-references.md)),
so durations and easings are estimates in the same spirit as the layout tokens
([ADR 0010](0010-layout-frame-estimated-tokens.md)). The app is an editor
(operate mode): motion explains a change of state or place and never makes
the user wait.

## Decision

1. **Motion tokens live in `tokens.css`** (`--k-dur-*`, `--k-ease-*`).
   `src/ui/motion.ts` reads the same tokens for the Web Animations code, so
   CSS and script share one source. Under `prefers-reduced-motion: reduce`
   every spatial duration is 0; `--k-dur-fade` stays, so state changes still
   cross-fade instead of popping (M10).
2. **M01 card → editor is a FLIP** on the native `<dialog>`: it grows out of
   the card's box and shrinks back into it on close (`useClosing` delays the
   unmount until the animation ends and makes the dialog inert meanwhile).
   The note is saved before the animation starts. No origin on screen or
   reduced motion = a cross-fade.
3. **M05 reflow** is a CSS transform transition on the absolutely placed
   cards, switched on only after the first layout and switched off while the
   window resizes (a resize jumps; only adding, removing or pinning glides).
   A newly added card fades in where it lands.
4. **M02, M04, M06** are CSS: the composer unfolds (`scaleY` + field fade);
   the collapsed desktop rail expands over the page after a short rest of the
   mouse (`data-peek`; a negative margin keeps the notes still) and the phone
   drawer slides in; the toast sinks out before it unmounts. No `filter` or
   `backdrop-filter` is animated (WebKit crash).
5. **M07 shortcuts come from `shortcuts.json`** only. `src/keys/match.ts`
   turns a keydown into the help page's notation (symbols typed with Shift
   carry no Shift; `Mod` = Ctrl or Command); `src/keys/actions.ts` maps
   shortcut ids to the same controls a pointer uses. Keys typed in a field,
   or pressed while a dialog or menu is open, are ignored. The help dialog
   (`?` or Settings → Keyboard shortcuts) lists every official shortcut and
   marks the ones not built yet "Not in this build".
6. **M08 roving focus**: one card per grid is in the Tab order; the arrow
   keys move by on-screen position (`src/notes/roving.ts`), `j`/`k` walk all
   cards in order. Dialogs stay native `showModal()` (focus trap) and focus
   returns to the opener.
7. **e2e waits for cards to stop moving** (`still()` in `e2e/support/app.ts`,
   part of `settled()`), so geometry checks never read a card mid-glide.

## Not in this slice

M09 (drag to reorder with an indicator, and `Shift+J`/`Shift+K` as its
keyboard alternative) needs a stored note order — a model field, an
operation and an IndexedDB migration — and is the next slice ([ADR 0016](0016-note-order.md)), together
with the list-item shortcuts (`n`, `p`, `Shift+N`, `Shift+P`, indent/dedent).

## Consequences

- Closing the editor takes `--k-dur-close` before the dialog leaves the DOM;
  tests that act right after closing wait for it to be gone.
- Undo: delete the duration tokens in `tokens.css` (durations fall back to 0 in
  `motion.ts`), remove `useShortcuts()` from `App.tsx`, and the reflow rule in
  `NoteGrid.module.css`.
