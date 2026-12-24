# Notes: module map and ten questions

A short tour of the code for anyone who has to explain or change it. The
decision records in [docs/decisions](docs/decisions) hold the longer reasons.

## The one idea to remember

Every change to a note is an **operation**. The store applies it to memory at
once, queues the write to IndexedDB, then tells other tabs. Undo is the inverse
of the same operation. If you know `src/store/ops.ts` and
`src/store/notesStore.ts`, you know the app.

```
click, key or drag
  -> action in notesStore.ts      builds one operation
  -> apply() in ops.ts            pure: old snapshot + operation = new snapshot
  -> React draws the new snapshot
  -> commit() in db.ts            notes + log entry in one transaction
  -> BroadcastChannel             other tabs read storage again
```

## Module map

| Folder | What lives there | Start with |
|---|---|---|
| `src/App.tsx`, `src/app/` | Frame, routes, header, drawer, settings | `App.tsx` |
| `src/store/` | Note model, operations, undo, IndexedDB, reminders, labels, order, selection | `ops.ts`, then `notesStore.ts` |
| `src/notes/` | Composer, cards, masonry grid, editor, search, drag, pictures, links | `NotesPage.tsx` |
| `src/labels/` | Edit labels dialog | `EditLabels.tsx` |
| `src/keys/` | Key to shortcut to action, and the help dialog | `match.ts`, `actions.ts` |
| `src/ui/` | Dialog, toast, icon button, motion helpers | `Modal.tsx`, `motion.ts` |
| `src/label/` | The fixed event label, bottom left | `LabelPill.tsx` |
| `src/data/` | Seed notes, shortcuts, interface text, layout numbers, limits (JSON) | `rules.json`, `layout.json` |
| `src/styles/tokens.css` | Sizes, colours, fonts, durations for both themes | the whole file |
| `alat/` | The clone kit: checklist, gate, screenshots, side-by-side, finale seed | [README](README.md#clone-kit) |
| `e2e/`, `tests/` | Browser tests, unit tests | `e2e/workflows.spec.ts` |

Three changes and where they go:

- **A colour, size or duration:** `src/styles/tokens.css`.
- **A limit** (trash days, undo steps, toast time): `src/data/rules.json`.
- **A new field on a note:** `model.ts`, and an upgrade step in `db.ts` if old
  records need a value.

## Ten questions

**1. Why operations instead of just saving the note?**
Undo, the stored log and bulk actions all need to know what changed. One
operation serves all three, and a bulk action is a `batch`, so it is one Undo
step. The rules are pure functions, so they are unit tested without a browser.
Files: `src/store/ops.ts`, [ADR 0011](docs/decisions/0011-store-operation-log.md).

**2. What happens when two tabs edit the same note?**
An open editor writes only the fields changed in its own tab, so one tab can
change the title and the other the text. In the same field the last write wins. After each write a tab announces it and
the others read storage again. There is no merging of text. That is acceptable
for one person with two tabs, and it would not be enough for shared notes.

**3. What if storage fails?**
If IndexedDB cannot open, the app runs from memory and shows a banner. If a
picture cannot be stored, a message says so. When a later write of a note is
refused, for example because the disk quota is full, the change stays on screen
and an alert offers "Try again". The next write that succeeds also stores it.
Until then it lives only in memory, so closing the tab loses it.
Files: `src/store/backlog.ts`, [ADR 0032](docs/decisions/0032-save-while-typing.md).

**4. When is an edit saved?**
While it is typed: a write starts at most 0.4 seconds after a change
(`draftSaveMs` in `rules.json`), and at once when the page is hidden. That is a
timer, not a limit on the write: on a busy machine the last change took 0.3 to
1.1 seconds to reach IndexedDB, and 2.4 seconds once. A reload before then can
lose the last characters. Everything typed until the editor closes is one Undo
step. The composer works the same way, and its note gets a card when it closes.
Files: `src/store/drafts.ts`, `src/notes/useDraftSaving.ts`.

**5. How does the masonry grid work, and what does a screen reader hear?**
Each card goes into the shortest column so far (`src/notes/masonry.ts`). Cards are
placed with transforms, but in the page they stay in note order, so Tab, arrow
keys and a screen reader follow that order and not the columns.

**6. Why did dragging need its own rules?**
The first version asked which card was under the pointer. The cards were still
gliding, so a note could jump back. The drop target now comes from the resting
places of the cards, which do not move during the drag. Escape cancels, and
Shift+J / Shift+K do the same without a pointer.
See [ADR 0026](docs/decisions/0026-touch-hold.md).

**7. How do shortcuts stay out of the way while typing?**
One listener handles the global keys. It ignores a key when the focus is in a text field, when
a dialog or menu is open, or while an input method is composing a character.
The list is data (`src/data/shortcuts.json`), and the help dialog reads the same list.

**8. What does reduced motion change?**
Movement durations become zero in `tokens.css`, and the editor cross-fades
instead of growing out of its card. A browser test checks that nothing is
still moving at rest.

**9. Why are there two parity numbers?**
There are 46 checklist items, and 23 have a reference to compare with. Of those,
22 pass, which gives 96.2 % by weight. With the other 23 counted as zero it is
43.3 %. No visual item counts yet, because the planned captures of Google Keep
never arrived. Sizes and colours are estimates. Quote both numbers together.

**10. How do we know nothing was copied?**
No automated browser opened Google Keep and nothing was downloaded from it. The
sources were eleven public help pages, text only, listed with dates in the
[observation log](docs/OBSERVATION.md). Fonts come from the visitor's system. Icons are
Material Symbols, an open set Google publishes under Apache-2.0, installed from npm. The rules are in [ADR 0002](docs/decisions/0002-clean-room.md).

## What is weak today

- Commits are too large: 17 of the 32 rehearsal commits changed more than 400
  hand-written lines. The report now measures this.
- A refused write is kept in memory only (question 3).
- Drawing, collaborators, place reminders and custom repeat rules are not built.
- WebKit was tested as an emulated iPhone 13, not on a real phone.
