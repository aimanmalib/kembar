# Rehearsal retrospective

The 72-hour rehearsal is still running (T0 2026-12-19 20:49 UTC). Phase hours,
waiting time and failed parity items are added when it ends. Measured so far:

## Walkthrough film

Made on 2026-12-22 in one agent session, from 01:36 to 02:08 UTC: **32 minutes**
from an empty `video/` folder to a measured 59.5 s file (`video/JANA.json`).

| Step | Time |
|---|---|
| Ten narration lines (synthetic voice) | under 1 min |
| One remote recording pass, both phases, with browser setup | 4 to 5.5 min |
| One remote render | about 3.5 min |
| Layout check, remote | 1 to 1.5 min |
| Sound levelling and measuring | under 2 min |

Four remote recording passes and two renders were needed:

- **The build host was too busy to record.** A 6.5 s scene took 18.5 s, so
  recording moved to a remote machine, where every scene fitted.
- **Chromium recordings ignore the pixel ratio.** The page filled two thirds of
  the frame. WebKit fills it.
- **The search text went nowhere.** Picking a filter moves focus off the search
  box, so the typed letters ran as shortcuts. The scene now clicks the box first.
- **The picture ran ahead of the voice.** Undo happened before the narrator
  said it, and a caption covered the phone. Both showed only in the first render.

For the finale: plan 45 minutes, write the narration first, and look at one
contact sheet per recording pass before rendering.
