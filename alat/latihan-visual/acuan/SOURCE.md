# Where these pictures come from

They show [Memos](https://github.com/usememos/memos), an open-source notes app,
copyright its authors and used under the MIT licence in [LICENSE](LICENSE) (copied
from the project's repository on 2026-12-26). This drill is not affiliated with Memos.

- Version: 26.11.3, as the server prints it at start.
- Image: `neosmemo/memos:stable`,
  `sha256:544d36b5f2a0747addb16e320bd601fddf626e29d71ddcbd371c3443c2636274`.
- It ran on my own machine at `127.0.0.1`, kept its data in memory, and was removed
  after the captures. The account and the notes were made up for this drill.
- Browser: Chromium 159 from Playwright 1.65.2, device scale 1, the machine's own fonts.
- First capture kept here: 2026-12-26 12:58 UTC. The clock of the drill starts there.

| File | What it shows |
|---|---|
| `skrin-1440.png` | The home screen with five notes, 1440 × 900 |
| `skrin-390.png` | The same screen, 390 × 844 |
| `gerak-laci/` | At 390 px the menu button is pressed and the side panel slides in: 51 frames, 100 per second. `strip.png` holds the 14 different ones from top to bottom, and `frames.json` how many frames each stayed |

The movement lasts 130 ms. It was recorded five times (140, 130, 130, 130 and 130 ms)
and the take in the middle was kept.

## The five notes, oldest first

1. Water the basil on Monday and Thursday. #home
2. Packing list for the weekend #travel: Rain jacket, Torch and spare batteries, Book of crosswords (a checklist)
3. The library closes at six on Fridays.
4. Soup for four #recipes: Two leeks and a potato, One litre of stock, Cream at the end (a bulleted list)
5. Ask Rosa about the bicycle pump, and return her ladder before Sunday.

## What was not looked at

The source, the page structure and the styles of Memos. The app was worked with the
pointer and the keyboard only, by position on the screen. [ADR 0050](../../../docs/decisions/0050-visual-drill-reference.md)
has the rules.
