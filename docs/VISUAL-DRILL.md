# A visual drill with a number

The Keep rehearsal had no pictures of its target. So I practised the step that was missing: measure a screen from pictures, rebuild it, and compare.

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
