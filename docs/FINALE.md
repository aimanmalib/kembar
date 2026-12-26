# 72-hour plan for the finale

The finale target is announced on Sunday 3 January 2027 at 11:47 UTC. Nothing for it is written before then. The finale repository is created after kickoff from the starter in `alat/benih`: build settings, test runner, the checking tools in `alat/`, deploy files and the event label, with no screens.

| Hours | Work | Done when |
|---|---|---|
| 0 to 2 | captures by hand, checklist, first labelled deploy | the live URL opens |
| 2 to 6 | tokens measured from the captures, layout at 1440 and 390 px | side by side with the captures, with a pixel match |
| 6 to 24 | core flows and storage | clickable end to end |
| 24 to 48 | undo, shortcuts, dialogs, motion, empty and error states | a parity report every 6 hours |
| 48 to 60 | side-by-side polish, accessibility, clean console | 0 console errors, 0 serious axe findings, then feature freeze |
| 60 to 70 | fixes, setup guide, video, submission | submitted |
| 70 to 72 | spare | nothing is planned here |

Three nights of about five hours are inside these blocks. If a block runs over, things go in this order: settings, secondary views, extra shortcuts. The core flow, its error states and the event label always stay.

Every commit after the generated first one changes at most 400 hand-written lines. A git hook in the starter refuses a larger one ([ADR 0044](decisions/0044-commit-size-limit.md)).

Clean room: no automated browser, `curl` or download touches the target ([ADR 0002](decisions/0002-clean-room.md)). Controls that are not built say so and are listed under known gaps.
