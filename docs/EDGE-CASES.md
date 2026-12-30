# Edge cases

81 cases that are easy to miss, what Kembar does in each, and the test that
shows it. `tests/alat/edgeCases.test.ts` fails when a test named here is
renamed, moved or removed.

Files under `e2e/` run in a real browser: Chromium at 1440 px, WebKit as
iPhone 13, or both. Some also run in Firefox ([ADR 0072](decisions/0072-a-smoke-set-in-firefox.md)). A test that needs a mouse, a finger or one browser says so
in its own file. Files under `tests/` are unit tests. A `${…}` in a name is
filled in by the test file, which runs that test once for each value.

Four of them open at an address, with storage that makes the case happen:
[slow storage](https://kembar.sasateguh.com/?case=slow),
[no notes](https://kembar.sasateguh.com/?case=empty),
[blocked storage](https://kembar.sasateguh.com/?case=blocked) and
[a refused save](https://kembar.sasateguh.com/?case=refused).

## Loading

| Case | What happens | Test |
|---|---|---|
| The database is slow to open or blocked by an older tab | Skeleton cards show where the first notes will be, and the page is marked busy. | [`e2e/storage.spec.ts`](../e2e/storage.spec.ts): `C05: a loading skeleton shows while the database is still opening`<br>[`e2e/hard-cases.spec.ts`](../e2e/hard-cases.spec.ts): `slow: the composer and the first card do not move when the notes arrive` |
| The font arrives after the notes are ready to draw | The first cards wait for it, so they do not move when it arrives. | [`e2e/fonts.spec.ts`](../e2e/fonts.spec.ts): `the first cards are drawn in Roboto and do not move, though the font is slower than the database` |
| The font arrives even later, while a long note is open | The text field measures its height again. | [`e2e/fonts.spec.ts`](../e2e/fonts.spec.ts): `a long note fits its text again when the font arrives late` |
| The page is reloaded with no connection | The app opens from its own copy, and edits made offline are stored. | [`e2e/offline.spec.ts`](../e2e/offline.spec.ts): `without a connection the app reloads, keeps its notes and saves new ones` |
| A new version is published after a visit | The first load online shows it, the old copy is removed and the notes stay. | [`e2e/offline.spec.ts`](../e2e/offline.spec.ts): `the first load online shows the new build, and only its copy is kept` |
| A deploy is caught halfway: new worker, old page | The worker does not install, so no copy mixes the two versions. | [`e2e/offline.spec.ts`](../e2e/offline.spec.ts): `a worker that meets the page of another build does not install` |
| The address does not exist | Notes opens, and Back goes to the page before the bad address. | [`e2e/addresses.spec.ts`](../e2e/addresses.spec.ts): `${what} opens Notes, and Back goes to the page before it` |
| The address names a note that is gone, or in Trash | Its list opens, and the note leaves the address. | [`e2e/open-note.spec.ts`](../e2e/open-note.spec.ts): `an address with a note that is gone, or in Trash, becomes the address of the list` |
| An address is typed with capitals or a slash at the end, as in `/ABOUT` or `/about/` | The page opens with its own title in the tab, and search keeps its text and its cross. | [`e2e/addresses.spec.ts`](../e2e/addresses.spec.ts): `capitals and a slash at the end open the same page, with the same title`<br>[`e2e/addresses.spec.ts`](../e2e/addresses.spec.ts): `search works the same at an address with capitals or a slash at the end` |

## Empty

| Case | What happens | Test |
|---|---|---|
| The composer is closed with nothing typed | No note is made. | [`e2e/workflows.spec.ts`](../e2e/workflows.spec.ts): `W01: closing the composer saves the note; an empty draft is discarded` |
| A new note is typed, then emptied again | The draft that was already stored is removed, and Undo has no step for it. | [`tests/drafts.test.ts`](../tests/drafts.test.ts): `a draft emptied again leaves nothing behind` |
| Trash is emptied, or a search finds nothing | A message says so instead of a blank page. | [`e2e/workflows.spec.ts`](../e2e/workflows.spec.ts): `W09: trash, restore, delete forever and Empty Trash (confirmed); old trash is purged on load`<br>[`e2e/labels-search.spec.ts`](../e2e/labels-search.spec.ts): `W07: search by text and by type, label and colour chips; no-results state` |
| Undo or redo with no step left | A toast says there is nothing to undo or redo, and the notes stay. | [`e2e/grid-undo.spec.ts`](../e2e/grid-undo.spec.ts): `with nothing to undo or redo the toast says so and the notes stay` |
| Reset demo is chosen by accident | It asks first. Cancel keeps every note. | [`e2e/undo-and-ask.spec.ts`](../e2e/undo-and-ask.spec.ts): `Reset demo asks first: Cancel keeps the notes, Reset brings the ten demo notes back` |
| A label is given an empty name, or one that exists in other capitals | The name is refused. | [`tests/labels.test.ts`](../tests/labels.test.ts): `cleans names and refuses empty or duplicate (any case) names` |
| A label is named `.`, `..`, `%2F` or `50%25 off`, which an address cannot hold as they are | It opens its own view, and a reload stays there. | [`e2e/labels-search.spec.ts`](../e2e/labels-search.spec.ts): `labels named ".", "..", "%2F" and "50%25 off" open their own view, and a reload stays there` |
| A note mixes Hebrew or Arabic with English | Hebrew and Arabic run from the right, on the card and in the field. English in the same note still reads from the left. | [`e2e/right-to-left.spec.ts`](../e2e/right-to-left.spec.ts): `a note in Hebrew or Arabic runs from the right, and English in it still reads from the left` |

## Errors

| Case | What happens | Test |
|---|---|---|
| The browser refuses IndexedDB | The app runs from memory and a banner says so. | [`e2e/storage.spec.ts`](../e2e/storage.spec.ts): `C05: memory mode shows a banner and still works when IndexedDB is unavailable` |
| A write is refused, for example because the disk is full | The note stays on screen, an alert offers Try again, and the retry stores it. | [`e2e/unsaved.spec.ts`](../e2e/unsaved.spec.ts): `C05: a refused write shows an alert, keeps the note and is stored by Try again` |
| A refused note is changed again before the retry | The retry stores the newest text, not the text that was refused. | [`tests/unsaved.test.ts`](../tests/unsaved.test.ts): `are reported, stay on screen and are stored by a retry as they are by then` |
| Another tab makes this one read storage again while a change is still unsaved | The unsaved change is kept. | [`tests/unsaved.test.ts`](../tests/unsaved.test.ts): `survive a re-read of storage, which another tab can trigger` |
| A file named .png is not a picture | It is refused with a reason, and no note is made. | [`e2e/images.spec.ts`](../e2e/images.spec.ts): `a file that is not a picture is refused with a reason and no note is made` |
| The browser's file chooser is closed without a choice | The note stays open. Escape in the note itself still closes it. | [`e2e/images.spec.ts`](../e2e/images.spec.ts): `cancelling the file chooser leaves the note open` |
| A note holds `javascript:`, `data:` or half an address | It stays plain text; only web addresses become links. | [`tests/links.test.ts`](../tests/links.test.ts): `links nothing that is not a web address` |

## Storage

| Case | What happens | Test |
|---|---|---|
| The page is reloaded while a note is still being typed | The draft was stored while typing and comes back as a note. | [`e2e/drafts.spec.ts`](../e2e/drafts.spec.ts): `W01: a note typed in the open composer survives a reload and has no card before that` |
| Back is pressed while a note is open | The note closes with what was typed in it stored, and the app stays. The next Back goes to the page before. | [`e2e/open-note.spec.ts`](../e2e/open-note.spec.ts): `Back closes an open note on the first page of a visit, keeps what was typed and does not leave the app`<br>[`e2e/open-note.spec.ts`](../e2e/open-note.spec.ts): `${path}: closing with the button takes the step back, so Back goes to the page before` |
| The page is reloaded while a note is open | The same note opens again over its list. | [`e2e/open-note.spec.ts`](../e2e/open-note.spec.ts): `a reload keeps the note open, and Back still closes it` |
| The page is reloaded after a change | Undo still takes the change back, and redo still brings it again. A new tab starts with nothing to undo. | [`e2e/undo-reload.spec.ts`](../e2e/undo-reload.spec.ts): `undo and redo still work after a reload, and a new tab has nothing to undo` |
| Another card is pressed the moment the editor closes, before the browser has gone back | That note opens. The step back finishes first. | [`e2e/open-note.spec.ts`](../e2e/open-note.spec.ts): `another card pressed the moment the editor goes opens that note, and Back closes it` |
| Letters are typed right after Enter opens a note | They go into the note. None of them reaches the grid, where `e` archives. | [`e2e/open-note.spec.ts`](../e2e/open-note.spec.ts): `letters typed right after Enter go into the note, not to the shortcuts of the grid` |
| A card is double-clicked | The note opens once and stays open, also when the second press lands beside it. | [`e2e/open-note.spec.ts`](../e2e/open-note.spec.ts): `a double click opens the note once and leaves it open` |
| The tab is hidden before the save timer fires | The draft is stored at once. | [`e2e/drafts.spec.ts`](../e2e/drafts.spec.ts): `W01: hiding the page stores the draft without waiting for the timer` |
| The tab dies while it is saving five notes archived together | All five are stored with their one undo step, or none of it is. The next save works. | [`e2e/tab-crash.spec.ts`](../e2e/tab-crash.spec.ts): `a tab that dies around a save of five notes leaves all five and their undo step, or nothing`<br>[`e2e/tab-crash.spec.ts`](../e2e/tab-crash.spec.ts): `a tab that dies while it is writing ${at} leaves nothing of that save, and the next save works` |
| Two tabs edit the title and the text of one note | Both edits are kept, and the tabs do not answer each other with endless writes. | [`e2e/drafts.spec.ts`](../e2e/drafts.spec.ts): `W14: two tabs editing one note keep both fields and stop writing` |
| Two tabs change the same text or the same colour, and the first undoes | The newer change stays, and a toast says why nothing was undone. | [`e2e/two-tabs-undo.spec.ts`](../e2e/two-tabs-undo.spec.ts): `the same ${what} in two tabs: undo leaves the newer one and says so` |
| The first tab has undone its change, and then the second tab undoes the newer one | The field goes back past both, to the last value nobody has undone. | [`tests/twoTabsHistory.test.ts`](../tests/twoTabsHistory.test.ts): `does not bring back a change the other tab has already undone` |
| Each tab makes a label, and one undoes | Only its own label goes. | [`e2e/two-tabs-undo.spec.ts`](../e2e/two-tabs-undo.spec.ts): `a label made in each tab: undo takes back only its own` |
| A bulk change is undone after another tab changed one of its notes | The other notes go back, that one stays, and the toast says a change was kept. | [`e2e/two-tabs-undo.spec.ts`](../e2e/two-tabs-undo.spec.ts): `a bulk change: undo brings back the rest and keeps what the other tab did` |
| The two copies on `/two-tabs` are changed, undone and given another theme | They use a test database of their own. The visitor's notes, pictures and settings stay as they were. | [`e2e/two-tabs-page.spec.ts`](../e2e/two-tabs-page.spec.ts): `played, the three rows come out as written, twice, and the visitor’s notes and settings stay` |
| The other tab writes on a note this tab has just made, and this tab undoes | The note is not deleted. | [`tests/twoTabs.test.ts`](../tests/twoTabs.test.ts): `a new note the other tab has written on is not deleted by undo` |
| Two tabs change one note at the same millisecond | Both changes are stored: each write runs on what is stored by then. | [`e2e/two-tabs-together.spec.ts`](../e2e/two-tabs-together.spec.ts): `a colour and a pin clicked in two tabs at the same moment are both stored, ${ROUNDS} times` |
| Each tab puts a label on the same note at the same moment | The note has both. | [`tests/twoTabsTogether.test.ts`](../tests/twoTabsTogether.test.ts): `a label put on the same note in each tab: the note has both` |
| A note is deleted forever in one tab while the other changes it | It stays deleted. | [`e2e/two-tabs-together.spec.ts`](../e2e/two-tabs-together.spec.ts): `a note that is gone from storage is not written back by a change made on an old view of it`<br>[`tests/twoTabsTogether.test.ts`](../tests/twoTabsTogether.test.ts): `a note deleted forever in one tab does not come back when the other changes it` |
| A note that could not be stored is changed again | The later change waits for it, and both are stored in order. | [`tests/twoTabsTogether.test.ts`](../tests/twoTabsTogether.test.ts): `waits for it, so a new note is stored with its later text and its new label` |
| A label is renamed in one tab while another tab shows it | The other tab moves to the new address. | [`e2e/addresses.spec.ts`](../e2e/addresses.spec.ts): `a label view follows a rename in another tab; its old address and a deleted label open Notes` |
| The database was made by an older version | It is upgraded, and the notes keep their text and places. | [`e2e/storage.spec.ts`](../e2e/storage.spec.ts): `IndexedDB v1 data survives the upgrade to v2 and is not reseeded`<br>[`e2e/reorder.spec.ts`](../e2e/reorder.spec.ts): `IndexedDB v2 notes gain an order on the upgrade to v3 and keep their newest-first places` |
| Notes have been in Trash for seven days | They are deleted on the next load; newer ones stay. | [`tests/notesStore.test.ts`](../tests/notesStore.test.ts): `W09: notes in Trash for the configured days are deleted on load` |
| The composer closes while a picture is still being read | The note is saved and gets its picture. | [`e2e/images.spec.ts`](../e2e/images.spec.ts): `closing at once keeps a picture that is still being read` |
| A monthly reminder is set on the 31st | A shorter month uses its last day; the next long month goes back to the 31st. | [`tests/reminders.test.ts`](../tests/reminders.test.ts): `uses the last day of a short month, then returns to the first day chosen` |
| The dossier at `/?dossier` is edited by a visitor who has notes here | The change stays in that page's memory. The visitor's notes, and their other tabs, are as they were, and a reload brings the dossier back. | [`e2e/dossier.spec.ts`](../e2e/dossier.spec.ts): `using the dossier changes nothing in the visitor’s own notes, and a reload brings it back` |
| An address in the dossier names no page or no label | The dossier opens, not the visitor's notes. | [`e2e/dossier.spec.ts`](../e2e/dossier.spec.ts): `an address with no page or no label opens the dossier, not the demo notes` |
| A note is added to a grid of 500 | It shows at once. Only its own card is measured and drawn; the others only move. | [`e2e/many-notes.spec.ts`](../e2e/many-notes.spec.ts): `with ${many.notes} notes, a new note shows at once and only its own card is measured and drawn` |

## Keyboard

| Case | What happens | Test |
|---|---|---|
| E, # or F is pressed while several notes are selected | It acts on every selected note, not only the focused one, and one Ctrl+Z brings them all back. | [`e2e/selection-keys.spec.ts`](../e2e/selection-keys.spec.ts): `${key} acts on three selected notes, and one undo brings them all back`<br>[`e2e/selection-keys.spec.ts`](../e2e/selection-keys.spec.ts): `Ctrl+A, then ${key}, acts on every note, and one undo brings them all back` |
| Ctrl+Z in the search box or the open editor | It undoes the typing there, not the last change to the notes. | [`e2e/grid-undo.spec.ts`](../e2e/grid-undo.spec.ts): `in the search field the key undoes typing, not notes`<br>[`e2e/grid-undo.spec.ts`](../e2e/grid-undo.spec.ts): `in the open editor the key undoes the draft, not the last change to the notes` |
| Ctrl+Z after Delete forever | The deleted note does not come back. | [`e2e/grid-undo.spec.ts`](../e2e/grid-undo.spec.ts): `a note deleted forever does not come back` |
| A note this tab moved to Trash is deleted forever in another tab | Its steps leave the undo history here too, so neither Undo nor Redo brings it back, and a toast that offered to undo it goes away. | [`e2e/grid-undo.spec.ts`](../e2e/grid-undo.spec.ts): `a note deleted forever in another tab does not come back in this one` |
| A letter is typed in the middle of the search text | It lands there and the caret stays with it. | [`e2e/search-typing.spec.ts`](../e2e/search-typing.spec.ts): `a letter typed in the middle lands there and the caret stays with it` |
| Escape while an input method is composing, as in Japanese | Only the composition is cancelled; search stays open. | [`e2e/search-typing.spec.ts`](../e2e/search-typing.spec.ts): `an input method can compose in the box, and Escape there cancels only the composition` |
| A link lies below the cut of a long card | Tab skips it, so the card does not scroll to hidden text. | [`e2e/links.spec.ts`](../e2e/links.spec.ts): `a link below the cut of a long note takes no focus and the note keeps showing its start` |
| The editor is closed | Focus stayed inside it while it was open, and returns to the card. | [`e2e/motion-keys.spec.ts`](../e2e/motion-keys.spec.ts): `M01 + M08: a card grows into the editor, shrinks back, and focus returns to it` |
| Several lines are pasted into a checklist | Each line becomes an item. The first one joins the item at the caret. | [`e2e/undo-and-ask.spec.ts`](../e2e/undo-and-ask.spec.ts): `several lines pasted into a list become items of their own, in the new-item row and inside an item` |
| A button is reached with the keyboard inside a menu or a panel | It shows the same 2 px ring as a card or a link. | [`e2e/focus-rings.spec.ts`](../e2e/focus-rings.spec.ts): `the editor and the panels it opens have focus rings` |

## Phone and pointer

| Case | What happens | Test |
|---|---|---|
| A finger moves at once instead of holding | The page scrolls; nothing is selected or dragged. | [`e2e/touch-hold.spec.ts`](../e2e/touch-hold.spec.ts): `W11 touch: a finger that moves at once scrolls and selects nothing` |
| A finger taps the right end of a label on a card | The label's notes open. The note keeps its label, because the cross that removes it is only there for a mouse. | [`e2e/phone-card.spec.ts`](../e2e/phone-card.spec.ts): `a tap on the right end of a label opens the label and does not remove it` |
| A finger taps next to a tick box on a card | Each box takes taps in 24 × 24 px, and the boxes of two items do not overlap. | [`e2e/phone-card.spec.ts`](../e2e/phone-card.spec.ts): `every tick box on a card is at least 24 px to a finger, and two boxes never overlap` |
| A finger holds a card and then moves | The card is dragged and the selection it started is cleared. | [`e2e/touch-hold.spec.ts`](../e2e/touch-hold.spec.ts): `M09 touch: hold and move drags the note to a new place and leaves nothing selected` |
| A drag ends on the card it started from | The note does not open, and the next click does open it. | [`e2e/reorder.spec.ts`](../e2e/reorder.spec.ts): `M09: a drag that comes back to its own card and drops there does not open the note` |
| A card is moved by accident, with a finger or a mouse | A toast says so, and Undo in it puts the card back. | [`e2e/undo-and-ask.spec.ts`](../e2e/undo-and-ask.spec.ts): `${pointerType}: a moved card says so and Undo in that message puts it back` |
| Another change is made while a message still offers Undo | The message goes, because its button would take back the newer change. Ctrl+Z still walks back through both. | [`e2e/undo-and-ask.spec.ts`](../e2e/undo-and-ask.spec.ts): `a message goes when another change is made, so its Undo never takes back the wrong one` |
| A drag starts next to the edge of the window | The page does not start to scroll by itself. | [`e2e/edge-scroll.spec.ts`](../e2e/edge-scroll.spec.ts): `M09 mouse: a note picked up inside the edge zone does not start scrolling` |
| A note is written, and another card is dragged at once | The new note is saved and the card under the pointer is the one that moves. | [`e2e/drag-list-changes.spec.ts`](../e2e/drag-list-changes.spec.ts): `M09: a note is being written when another card is dragged, and the dragged card is the one that moves` |
| Undo brings a note back during a drag | The dragged card keeps its place under the pointer. | [`e2e/drag-list-changes.spec.ts`](../e2e/drag-list-changes.spec.ts): `M09, ${mode}: undo brings a note back during a drag, and the held card stays under the pointer and moves` |
| Another tab archives a note during a drag | The dragged card is still the one that moves. | [`e2e/drag-list-changes.spec.ts`](../e2e/drag-list-changes.spec.ts): `M09: another tab archives a note during a drag, and the held card is still the one that moves` |
| Another tab deletes the note being dragged | The drag ends and nothing is stored. | [`e2e/drag-list-changes.spec.ts`](../e2e/drag-list-changes.spec.ts): `M09: another tab ${what} the note being dragged, the drag ends and nothing is stored` |
| The browser cancels a touch, or a second finger lands, during a drag | Every card goes back. | [`e2e/touch-hold.spec.ts`](../e2e/touch-hold.spec.ts): `M09 touch: the browser cancels the touch during a drag and every card goes back`<br>[`e2e/touch-hold.spec.ts`](../e2e/touch-hold.spec.ts): `M09 touch: a second finger lands during a drag and every card goes back` |
| The window is 320 px wide | Nothing overlaps or runs off the side, in the grid and in the editor. | [`e2e/layout.spec.ts`](../e2e/layout.spec.ts): `V14: two columns, overlay drawer, no horizontal overflow at 390 and 320 px`<br>[`e2e/views.spec.ts`](../e2e/views.spec.ts): `V14: the editor fills the screen; menus fit after scrolling; light and dark` |
| The event label wraps to more lines on a narrow screen | The toast stays above it. | [`e2e/grid-undo.spec.ts`](../e2e/grid-undo.spec.ts): `the toast stays clear of the event label, also where the label wraps` |

## Motion

| Case | What happens | Test |
|---|---|---|
| The browser is too busy to draw while the editor closes | The editor closes anyway after a short wait, and the edit is stored. | [`e2e/motion-keys.spec.ts`](../e2e/motion-keys.spec.ts): `M01: the editor closes, with its edit stored, also when its animation never moves` |
| The system asks for reduced motion | The editor only fades, and cards do not lift or slide. | [`e2e/motion-keys.spec.ts`](../e2e/motion-keys.spec.ts): `M10: under reduced motion the editor cross-fades and nothing moves at rest` |
| The dragged card is held still while the others make room | The order changes once and does not flicker back. | [`e2e/touch-hold.spec.ts`](../e2e/touch-hold.spec.ts): `M09 touch: the order changes once and stays, while the cards are still gliding` |
| Escape is pressed while a drag is scrolling the page | Scrolling stops and the note keeps its old place. | [`e2e/edge-scroll.spec.ts`](../e2e/edge-scroll.spec.ts): `M09 mouse, ${mode}: the edge scrolls, a wheel keeps the card under the pointer, Escape stops it` |
