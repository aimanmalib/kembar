# What the rehearsal taught me

I rebuilt Google Keep's documented behaviour in a 72-hour window that opened on 19 December 2026 at 20:49 UTC. The tag `latihan-72j` is the last commit inside it.

| At 72 hours | Result |
|---|---|
| Checklist items that had a reference to compare with | 23 of 46 |
| Of those, passed | 22 |
| Console errors or warnings in the browser tests | 0 |
| Serious or critical axe findings | 0 in 49 views |

## What went wrong, and what changes in the finale

1. I had no pictures of the target. I worked from help pages, so half of the checklist could not be scored. In the finale the captures come first, in hours 0 to 2.
2. Commits were too large. 17 of 32 changed more than 400 hand-written lines. In the finale each slice is its own commit.
3. A drag bug passed its tests. The test waited for the cards to stop gliding, and a hand does not. Pointer tests now move frame by frame.
4. A reload could lose an open draft. Text is now stored while it is typed ([ADR 0032](decisions/0032-save-while-typing.md)).
5. The build machine ran short of disk, and work stopped for 35 of the 72 hours. In the finale the space is reserved before kickoff.

How the code fits together: [NOTES.md](../NOTES.md).
