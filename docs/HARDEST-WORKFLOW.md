# Hardest workflow: dragging a card

One hook runs every drag of a card: [`src/notes/useCardDrag.ts`](../src/notes/useCardDrag.ts). Its limits are data in [`src/data/layout.json`](../src/data/layout.json): 6 px to start, 500 ms to hold, 10 px of finger movement before a press counts as a scroll, and a 72 px zone at the edge where the page scrolls.

A drag holds the id of its note, never its position, because the list can change under it.

| State | What happens | Condition | Next state | Result | Test |
|---|---|---|---|---|---|
| Idle | Pointer down on a card | Main button, not on a control inside the card | Pressed | Nothing on screen. For a finger, the hold timer starts | the tests below |
| Pressed, mouse | Move | 6 px or more | Dragging | The resting place of every card is read once, and again only if the list changes | `M09: dragging a card reorders the grid, without opening the note, and the order is kept` |
| Pressed, finger | Move | 10 px or more before 500 ms | Idle | The page scrolls | `W11 touch: a finger that moves at once scrolls and selects nothing` |
| Pressed, finger | 500 ms pass | The finger is still | Held | The note is selected | `W11 touch: hold a note to select it, tap another, archive both, one Undo` |
| Held | Finger lifts | | Idle | The note stays selected | `W11 touch: a tap right after a hold is not lost` |
| Held | Move | 6 px or more | Dragging | The selection is taken back | `M09 touch: hold and move drags the note to a new place and leaves nothing selected` |
| Dragging | Pointer enters another slot | | Dragging | The order changes once and the other cards glide | `M09: the order changes once per slot crossed, in the grid and in the list` |
| Dragging | Pointer is between slots | | Dragging | The last slot stays the target | `finds nothing between slots or outside them` |
| Dragging | Pointer is within 72 px of the edge | It has moved towards that edge since the press | Dragging | The page scrolls | `M09 mouse, ${mode}: the edge scrolls, a wheel keeps the card under the pointer, Escape stops it`<br>`M09 mouse: a note picked up inside the edge zone does not start scrolling` |
| Dragging | The list changes: a note is saved, undone or archived, here or in another tab | The dragged note is still in it | Dragging | Its place is found again by id | `M09: a note is being written when another card is dragged, and the dragged card is the one that moves`<br>`M09, ${mode}: undo brings a note back during a drag, and the held card stays under the pointer and moves`<br>`M09: another tab archives a note during a drag, and the held card is still the one that moves` |
| Dragging | The dragged note is archived or deleted in another tab | | Idle | The drag ends and nothing is stored | `M09: another tab ${what} the note being dragged, the drag ends and nothing is stored` |
| Dragging | Drop on a new slot | | Idle | One move is stored, and one undo step | `M09: dragging a card reorders the grid, without opening the note, and the order is kept`<br>`stores a move as one undo step, keeps it after a reload and shows it in another tab` |
| Dragging | Drop on its own slot | | Idle | Nothing is stored and the note does not open | `M09: a drag that comes back to its own card and drops there does not open the note` |
| Dragging | Escape | | Idle | Every card goes back | `M09: Escape cancels a drag and list view reorders too` |
| Dragging | The browser cancels the touch, or a second finger lands on the grid | | Idle | Every card goes back | `M09 touch: the browser cancels the touch during a drag and every card goes back`<br>`M09 touch: a second finger lands during a drag and every card goes back` |
| Idle, card focused | Shift+J or Shift+K | | Idle | The same move, from the keyboard | `M09: Shift+J and Shift+K move the focused note one place within its section` |

Search `e2e/` or `tests/` for a name to find its test. A `${…}` in a name is filled in by the test file, which runs that test once for each value. `tests/alat/hardestWorkflow.test.ts` fails when a test named here is renamed or removed, or when a limit above no longer matches the data.
