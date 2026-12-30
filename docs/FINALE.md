# 72-hour plan for the finale

The finale target is announced on Sunday 3 January 2027 at 11:47 UTC. Nothing for it is written before then. The finale repository is created after kickoff from the starter in `alat/benih`: build settings, the test runner and deploy files. It has no component, no stylesheet and no state code. The tools that compare pictures and score the checklist stay in this repository and run from here.

| Hours | Frontend craft | System logic | QA · Done when |
|---|---|---|---|
| 0 to 2 | Screenshots, checklist | First labelled deploy | The live URL opens |
| 2 to 6 | Tokens from the captures, layout at 1440 and 390 px | Routes and types | The layout is measured against the captures |
| 6 to 24 | Core screens | Operations, store, storage | The core flow works end to end and survives a reload |
| 24 to 48 | Motion, empty states | Undo, shortcuts, error states | Every core flow also works from the keyboard |
| 48 to 60 | Side-by-side polish | Accessibility, clean console | 0 console errors and 0 serious axe findings, then feature freeze |
| 60 to 70 | Walkthrough video | Fixes, setup guide | Submitted |
| 70 to 72 | Spare | Spare | Nothing is planned here |

I work alone, so each block is split by pass: how it looks, then how it works. The same table is in the [Round 1 deck](deck.pdf).

Three nights of about five hours are inside these blocks, starting at hours 6, 30 and 54. If a block runs over, things go in this order: settings, secondary views, extra shortcuts. The core flow, its error states and the event label always stay.

## If the target is another kind of product

The rehearsal was an app for one person with cards. The first two hours decide which line applies. No line brings code from the rehearsal, only the way it was built. Operations, undo, shortcuts and tokens stay in all of them.

- **Several users.** Each operation gets an author, and a second tab plays the second person. There is no server and no sign-in, and the site says so. Secondary views are cut to pay for it.
- **A canvas.** One SVG layer that pans and zooms takes the place of the grid. Settings and secondary views are cut.
- **A table or a very long list.** Only the rows in sight are drawn. Extra shortcuts are cut.

## Rules that do not change

Every commit after the generated first one changes at most 400 hand-written lines. A git hook in the starter refuses a larger one ([ADR 0044](decisions/0044-commit-size-limit.md)).

Clean room: nothing is downloaded from the target, and no `curl`, mirror or page dump touches it ([ADR 0002](decisions/0002-clean-room.md)). It is studied from screenshots only. The owner takes them by hand, or an AI tool takes them in a browser unless the kickoff rules forbid it, and the README of the build says which. Controls that are not built say so and are listed under known gaps.
