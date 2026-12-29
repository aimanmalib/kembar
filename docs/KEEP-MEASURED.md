# Sizes measured on Google's own screenshots

The planned captures of Google Keep never came. But Google shows the app itself: the
[Chrome Web Store page of Keep](https://chromewebstore.google.com/detail/hmjkmjkepdijhoojdojkdfohbdgmmhki)
has four screenshots of it, 1280 x 800 px each. I measured them. The pictures are not
in this repository; only the numbers are ([ADR 0070](decisions/0070-sizes-measured-on-published-pictures.md)).

All sizes are in CSS pixels.

| What | Google's pictures | Kembar |
|---|---:|---:|
| Header, to the line under it | 64.4 | 64 |
| Header line to the composer | 33.0 | 32.5 |
| Composer, width | 601.0 | 600 |
| Composer, height | 46.7 | 46 |
| Composer to the letters of PINNED | 49.4 | 49 |
| Letters of a section title to its cards | 21.6 | 22 |
| Tallest pinned card to the first card of OTHERS | 96.0 | 96 |
| Card, width | 240.0 | 240 |
| Space between columns | 16.0 | 16 |
| Space between cards in a column | 16.0 | 16 |
| Top of a card to its title | 30.5 | 30 |
| Title to the first line of text | 28.4 | 29 |
| One line of text to the next | 19.9 | 20 |
| Title to the first checklist row | 40.3 | 41 |
| One checklist row to the next | 29.0 | 29 |
| Last line to the bottom of the card | 59.2 | 59 |
| Last line to the label chip | 26.8 | 27 |
| Label chip, height | 24.0 | 24 |
| Side of the card to the label chip | 11.0 | 11 |
| Label chip to the bottom of the card | 47.6 | 48 |
| Open note, width | 601.0 | 600 |
| Open note, one checklist row to the next | 35.9 | 36 |

Text is measured by its baseline, the line the letters stand on.

## How

1. **The scale.** The pictures are smaller than the app: from one column to the next is
   159.22 px in them. I took that as 256 px, a 240 px card and a 16 px gap, so one CSS
   pixel is 0.62194 picture pixels. On that scale other sizes come out at round numbers
   too: a header of 64 px, a line of text of 20 px and a composer of 600 px.
2. **The edges.** An edge in a small picture is a soft step over two or three pixels. Its
   place is where the colour is halfway, so a size is good to about half a CSS pixel.
3. **The check.** I typed the same notes into Kembar, took a picture at the same scale and
   measured both with the same code. `e2e/keep-measured.spec.ts` now compares the running
   app with [the numbers](keep-measured.json) and fails at a difference over 1 px.

Before this, 13 of the 22 sizes were more than 1 px off. The largest was the space
between PINNED and OTHERS: 56 px in Kembar, 96 px in Google's pictures.

## What this does not prove

- The notes in the pictures speak of 2019. Google may have changed a size since.
- No picture shows the phone layout, the settings or a menu. Those sizes are estimates.
- Colours in the pictures are an older, brighter set, so they were not compared.
- Keep draws a short note without a title in larger type. Kembar does not.
- Titles in the pictures are in Google Sans, which is not open. Kembar uses Roboto.
