# A visual drill with a number

The Keep rehearsal started without pictures of its target. So I practised the step that was missing: measure a screen from pictures, rebuild it, and compare. Both pairs are also [on one live page](https://kembar.sasateguh.com/drill/), with a line to drag between original and rebuild.

- Reference: one screen of [Memos](https://github.com/usememos/memos) 26.11.3, an open-source notes app under the MIT licence, run on my own machine with demo notes.
- What the rebuild could use: two pictures, at 1440 and 390 px, and the frames of one recorded movement. Not the source, the page structure or the styles. The icon shapes come from the [Lucide](https://lucide.dev) set, not from the pictures.
- Time: 32 minutes, from the first picture to the numbers of the rebuild.

| | 1440 px | 390 px |
|---|---:|---:|
| Edges that match | 99.26 % | 99.30 % |
| Pixels that match | 99.89 % | 99.67 % |
| The same, for a blank page: edges | 0 % | 0 % |
| The same, for a blank page: pixels | 63.57 % | 69.31 % |
| Side panel opening, middle of five recordings, reference and rebuild | | 130 ms and 150 ms |

Read the edge number first. Most of a screen is empty background, so even a blank page gets a high pixel number.

![Reference on the left, rebuild on the right](images/drill-side-by-side.png)

What still differs: the word Save sits a fraction of a pixel off, five icons (calendar, clip, pencil, hash, smile) are drawn slightly differently, the card corners are not quite the same, and the panel is 20 ms slower. The five recordings of the rebuild ran from 110 to 190 ms on a busy machine, so read that last number loosely.

What this does not prove: both sides were drawn by the same browser with the same system font, so finding a font was not tested. The rebuild was made by an AI model, and it may have met this public project in its training. It is one screen and one movement, not a whole app.

How it is measured: `npm run sebelah -- <reference-folder> --ukur` ([the rules](decisions/0049-side-by-side-numbers.md)).

Memos is copyright its authors and used under the MIT licence. This drill is not affiliated with Memos.

## A second drill: a Kanban board

The first drill rebuilt a notes app. This one asks whether the same method works on a different kind of screen.

- Reference: one board screen of [Kanboard](https://github.com/kanboard/kanboard) 1.2.60, an open-source Kanban board under the MIT licence, run on my own machine with demo tasks.
- What was built: that screen, with cards that can be dragged within and between columns by mouse, by touch or from the keyboard, and undo.
- What the rebuild could use: two pictures, at 1440 and 390 px. Not the source, the page structure or the styles. The icons come from the [Font Awesome 4](https://fontawesome.com/v4/) font (SIL OFL 1.1). They were recognised in the pictures, not redrawn from them.
- Time: 25 minutes, from opening the first picture to the numbers below. A first measurement came at 7 minutes, before drag and undo had been tested: 70.89 % of edges at 1440 px and 72.08 % at 390 px. There were six measurements in all, and the table shows the last.
- Ready before the clock started: an empty page, its test setup, and the scripts that take the pictures, keep the time and run the measurement. The two pictures had been opened once, to check that they showed the board.

| | 1440 px | 390 px |
|---|---:|---:|
| Edges that match | 98.86 % | 99.51 % |
| Pixels that match | 99.8 % | 99.8 % |
| The same, for a blank page: edges | 0 % | 0 % |
| The same, for a blank page: pixels | 79.76 % | 65.62 % |

Read the edge number first. More than three quarters of the wide picture is plain white, so even a blank page gets a high pixel number.

![The Kanban board: reference on the left, rebuild on the right](images/drill-kanban-side-by-side.png)

### What still differs

- At 1440 px, some icons and the right edge of some time boxes sit one pixel to the side.
- At both sizes, some words sit a fraction of a pixel off, so the colours at the edges of their letters differ.
- Only the board works. The bars above it (title, tabs, search, filters) are drawn and do nothing. So are the small icons and menus on the columns and cards.

### What this does not prove

- Both sides were drawn by the same browser with the same system fonts, so finding a font was not tested.
- The rebuild was made by an AI model, and it may have met this public project in its training.
- It is one screen, not a whole app.
- I did not look at how Kanboard drags a card. Drag and undo here are my own design, and no number above measures them.

The measuring tool and its limits are the same as in the first drill.

Kanboard is copyright its authors and used under the MIT licence. This drill is not affiliated with Kanboard.
