# Notes: module map, features and ten questions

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
  -> commit() in db.ts            one transaction: read the note, run the operation, write
  -> BroadcastChannel             other tabs read storage again
```

## Module map

IDs in code comments and test names (V01, W07, M09, C04) are items of the parity
checklist, [`alat/pariti/latihan.json`](alat/pariti/latihan.json). H-IDs are the help
pages in the [observation log](docs/OBSERVATION.md).

Some folder names are Malay: `alat` is tools, `laporan` reports, `benih` seed, `sebelah` side by side, `tangkap` capture, `pariti` parity, `latihan` rehearsal.

| Folder | What lives there | Start with |
|---|---|---|
| `src/App.tsx`, `src/app/` | Frame, routes, header, drawer, settings, and the dossier at `/?dossier` | `App.tsx`, `dossier.ts` |
| `src/about/`, `src/checks/` | The `/about` page, and the checks a visitor can run on it | `checks.ts` |
| `src/parts/` | "Show the parts": names the components on the running page | `PartsOverlay.tsx` |
| `src/store/` | Note model, operations, undo, IndexedDB, reminders, labels, order, selection | `ops.ts`, then `notesStore.ts` |
| `src/notes/` | Composer, cards, what pin, archive and Trash do, masonry grid, editor, search, drag, pictures, links | `NotesPage.tsx` |
| `src/labels/` | Edit labels dialog | `EditLabels.tsx` |
| `src/keys/` | Key to shortcut to action, and the help dialog | `match.ts`, `actions.ts` |
| `src/offline/` | The service worker: opens the app without a connection. `alat/offline/` builds it and holds its switch | `worker.ts` |
| `src/ui/` | Dialog, toast, icon button, motion helpers | `Modal.tsx`, `motion.ts` |
| `src/label/` | The event label: a bar along the bottom edge that everything else ends above | `LabelBar.tsx` |
| `src/data/` | Seed notes, shortcuts, interface text, layout numbers, limits (JSON) | `rules.json`, `layout.json` |
| `src/styles/tokens.css` | Sizes, colours, fonts, durations for both themes | the whole file |
| `src/styles/fonts.css` | Roboto 400 and 500, served by this site | the whole file |
| `alat/` | The clone kit: checklist, gate, screenshots, side-by-side, finale seed | [`alat/README.md`](alat/README.md) |
| `e2e/`, `tests/` | Browser tests, unit tests | `e2e/workflows.spec.ts` |

## The parts on the page

The main components, from [`src/data/parts.json`](src/data/parts.json). The deck
diagram and "Show the parts" (settings menu, `/about`) read the same file, and a unit
test compares it with the code ([ADR 0038](docs/decisions/0038-show-the-parts.md)).
`npm run rajah` writes this table.

<!-- parts:start -->
| Component | Drawn by | State it reads |
|---|---|---|
| [`App`](src/App.tsx) | The page | The address; A Zustand store; Saved preferences |
| [`Header`](src/app/Header.tsx) | App | The address |
| [`SearchBox`](src/app/SearchBox.tsx) | Header | The address |
| [`SettingsMenu`](src/app/SettingsMenu.tsx) | Header | Saved preferences |
| [`Drawer`](src/app/Drawer.tsx) | App | The address |
| [`NotesPage`](src/notes/NotesPage.tsx) | App | Props, or short-lived |
| [`Composer`](src/notes/Composer.tsx) | NotesPage | A Zustand store; An open draft |
| [`NoteGrid`](src/notes/NoteGrid.tsx) | NotesPage | Props, or short-lived |
| [`NoteCard`](src/notes/NoteCard.tsx) | NoteGrid | A Zustand store; Saved preferences |
| [`NoteEditor`](src/notes/NoteEditor.tsx) | NotesPage | A Zustand store; An open draft |
| [`SelectionBar`](src/notes/SelectionBar.tsx) | App | A Zustand store |
| [`ShortcutHelp`](src/keys/ShortcutHelp.tsx) | App | A Zustand store |
| [`Toast`](src/ui/Toast.tsx) | App | A Zustand store |
| [`SaveAlert`](src/ui/SaveAlert.tsx) | App, NoteEditor | A Zustand store |
| [`LabelBar`](src/label/LabelBar.tsx) | App | Props, or short-lived |
| [`EditLabels`](src/labels/EditLabels.tsx) | App | Props, or short-lived |
| [`SettingsDialog`](src/app/SettingsDialog.tsx) | SettingsMenu | Props, or short-lived |
| [`SearchFacets`](src/notes/SearchFacets.tsx) | NotesPage | Props, or short-lived |
| [`ConfirmDialog`](src/notes/ConfirmDialog.tsx) | NotesPage, SelectionBar, EditLabels, SettingsMenu | Props, or short-lived |
| [`AboutPage`](src/about/AboutPage.tsx) | App | The address |
| [`CheckPanel`](src/about/CheckPanel.tsx) | AboutPage | Props, or short-lived |
| [`ColorPicker`](src/notes/ColorPicker.tsx) | NoteEditor, Composer, SelectionBar | Props, or short-lived |
| [`ReminderPicker`](src/notes/ReminderPicker.tsx) | NoteEditor, Composer, SelectionBar | Props, or short-lived |
| [`MoreMenu`](src/notes/MoreMenu.tsx) | NoteEditor, Composer | Props, or short-lived |
| [`LabelPicker`](src/notes/LabelPicker.tsx) | MoreMenu, SelectionBar | Props, or short-lived |
<!-- parts:end -->

## Where a change goes

- **A colour, size or duration:** `src/styles/tokens.css`.
- **A limit** (trash days, undo steps, toast time): `src/data/rules.json`.
- **A new field on a note:** `model.ts`, and an upgrade step in `db.ts` if old
  records need a value.

## What is built

- **Frame.** Header, drawer, composer, note cards, a masonry grid with Pinned and
  Others on one left edge ([ADR 0028](docs/decisions/0028-one-left-edge.md)), a list
  view, and the Notes, Reminders, label, Archive and Trash views. At 1024 px and
  below the drawer starts as an icon rail, until the visitor chooses
  ([ADR 0035](docs/decisions/0035-icon-rail-on-tablets.md)).
- **Notes and checklists.** Create one (an empty draft is discarded), edit it in a
  dialog with an "Edited" time, tick and reorder list items (drag or Alt+Up/Down),
  pin, colour, archive, trash, restore, delete forever and Empty Trash. Trash
  empties itself after 7 days.
- **Storage.** Notes live in IndexedDB with an operation log, survive a reload and
  sync between tabs; layout, theme and the drawer choice persist
  ([ADR 0011](docs/decisions/0011-store-operation-log.md)). Text is stored while it is
  typed, and a refused write shows an alert with Try again
  ([ADR 0032](docs/decisions/0032-save-while-typing.md)). Refresh reads the notes from
  storage again ([ADR 0024](docs/decisions/0024-pictures-and-refresh.md)). After the first
  visit the app opens and saves without a connection
  ([ADR 0042](docs/decisions/0042-open-without-a-connection.md)).
- **Labels, search, undo.** Labels can be created, renamed and deleted (Edit labels)
  and added from a note's More menu. Search finds notes by text, type, label or
  colour. Trash and archive show an Undo snackbar, and the editor has Undo/Redo with
  Ctrl+Z and Ctrl+Shift+Z ([ADR 0012](docs/decisions/0012-labels-search-undo.md)).
- **Several notes at once.** Select them with the check on the card corner, or by
  holding a note on a touch screen, then pin, colour, remind, archive, trash or copy
  them as one Undo step ([ADR 0013](docs/decisions/0013-select-remind-copy.md)), or label
  them together ([ADR 0023](docs/decisions/0023-composer-tools-bulk-labels.md)).
- **Reminders.** Presets or a date and time, shown as a chip and in the Reminders
  view; they can repeat daily, weekly, monthly or yearly
  ([ADR 0025](docs/decisions/0025-repeating-reminders.md)).
- **Copy and checkboxes.** A note can be copied, and its checkboxes shown or hidden
  ([ADR 0013](docs/decisions/0013-select-remind-copy.md)).
- **Composer tools.** Reminder, colour, label, checkbox, archive, undo and redo. A
  note made in a label view gets that label
  ([ADR 0023](docs/decisions/0023-composer-tools-bulk-labels.md)).
- **Pictures and links.** A picture can start a note or be added in the composer and
  the editor, up to six per note; the Images search filter finds them
  ([ADR 0024](docs/decisions/0024-pictures-and-refresh.md)). Web addresses in a note are
  links, found with the URLs filter ([ADR 0029](docs/decisions/0029-links-in-notes.md)).
- **Dark theme and phone.** The dark theme covers every view, with twelve note colours
  checked for 4.5:1 text contrast in both themes. On a phone the editor fills the
  screen with its toolbar at the bottom
  ([ADR 0014](docs/decisions/0014-views-dark-phone-editor.md)).
- **Order.** Drag notes with a mouse, or by touch after holding the note
  ([ADR 0026](docs/decisions/0026-touch-hold.md)), or move them with Shift+J / Shift+K. The
  order is stored and syncs. A drag held near the top or bottom edge scrolls the
  page ([ADR 0027](docs/decisions/0027-edge-scroll.md)).
- **Inside a checklist.** n / p and Shift+N / Shift+P step through and move items
  ([ADR 0016](docs/decisions/0016-note-order.md)). Ctrl+] / Ctrl+[ indent an item one level,
  never the first ([ADR 0020](docs/decisions/0020-list-indent-more-help-pages.md)), and
  dragging an item's handle right or left does the same with a mouse. The Settings
  window chooses where new and ticked items go
  ([ADR 0021](docs/decisions/0021-list-settings-drag-indent.md)).

## Ten questions

**1. Why operations instead of just saving the note?**
Undo, the stored log and bulk actions all need to know what changed. One
operation serves all three, and a bulk action is a `batch`, so it is one Undo
step. The rules are pure functions, so they are unit tested without a browser.
Files: `src/store/ops.ts`, [ADR 0011](docs/decisions/0011-store-operation-log.md).

**2. What happens when two tabs edit the same note?**
An open editor writes only the fields changed in its own tab, so one tab can
change the title and the other the text. In the same field the last write wins.
Undo takes back only what still holds this tab's value: if another tab changed that
field since, its value stays and the toast says so. If that tab undoes too, the
field goes back to the last value nobody has undone. A write does not store the note
as the tab has it: in one transaction it reads the stored note, runs the operation
on it and writes the result. So two clicks at the same millisecond are both kept,
and a note deleted in the other tab does not come back. After each write a tab
announces it and the others read storage again. There is no merging of text. That is acceptable
for one person with two tabs, and it would not be enough for shared notes.
Files: `src/store/ops.ts` (`onlyMine`), `src/store/onStored.ts`, `src/store/marks.ts`, [ADR 0052](docs/decisions/0052-undo-with-two-tabs.md), [ADR 0066](docs/decisions/0066-undo-knows-which-step-wrote-a-field.md), [ADR 0056](docs/decisions/0056-writes-on-what-is-stored.md).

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
1.1 seconds to reach IndexedDB, and 2.4 seconds once. So a reload keeps all but
about the last 0.4 seconds, longer on a busy machine. Everything typed until the editor closes is one Undo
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
Ctrl+Z in a text field undoes typing there. Anywhere else it undoes the last change to the notes
([ADR 0041](docs/decisions/0041-undo-from-the-grid.md)).

**8. What does reduced motion change?**
Movement durations become zero in `tokens.css`, and the editor cross-fades
instead of growing out of its card. A browser test checks that nothing is
still moving at rest.

**9. Why are there two parity numbers?**
There are 46 checklist items, and 23 have a reference to compare with. Of those,
22 pass, which gives 96.2 % by weight. With the other 23 counted as zero it is
43.3 %. No visual item counts yet, because the planned captures of Google Keep
never arrived. Desktop sizes are measured on Google's own store screenshots
([docs/KEEP-MEASURED.md](docs/KEEP-MEASURED.md)); colours are estimates. Quote both
numbers together.

**10. How do we know nothing was copied?**
No automated browser opened Google Keep, and none of its code, styles or images is
in this repository. The sources were eleven public help pages, read as text, and four
screenshots on its Chrome Web Store page, which were measured. The
[observation log](docs/OBSERVATION.md) lists both with dates. The font is
Roboto (OFL-1.1), served by this site from the official `@fontsource/roboto`
package. Icons are Material Symbols, an open set Google publishes under
Apache-2.0, installed from npm. The rules are in [ADR 0002](docs/decisions/0002-clean-room.md).

## What is weak today

- Commits are too large: 17 of the 32 rehearsal commits changed more than 400
  hand-written lines. The report now measures this.
- A refused write is kept in memory only (question 3).
- Drawing, collaborators, place reminders and custom repeat rules are not built.
- Large collections are not windowed. The grid draws every card. With 500 notes a
  new note appears in 0.3 seconds on a two-core machine, and with 1,000 in up to
  0.7; beyond that it slows down.
- WebKit was tested as an emulated iPhone 13, not on a real phone.
