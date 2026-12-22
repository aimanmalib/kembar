# Rehearsal retrospective

The rehearsal ran for 72 hours of wall-clock time, from T0 2026-12-19 20:49 UTC
to 2026-12-22 20:49 UTC. The tag `latihan-72j` marks the last commit before the
end: `7e56d4d`, committed at 20:46 UTC, three minutes before the mark. It is
the same commit the live site was running when this was written.

Commit times come from `git log`. Session and waiting times come from the log of
the runner that starts each agent session.

## Result at 72 hours

| Target | Result |
|---|---|
| Parity of 70 % or more | 96.2 % of the items that could be counted (22 of 23) |
| No console errors or warnings | 0 |
| No serious or critical axe findings | 0 over 49 views |
| Browser tests pass in Chromium 1440 and WebKit iPhone 13 | 144 passed on `7312c07`, none flaky |

**Read the 96.2 % with care.** Only 23 of the 46 checklist items had a reference
to compare with. If every item without one scores zero, and the category
weights stay the same, the total is 43.3 %. The parity and axe figures are from
the report generated on 2026-12-22 at 14:44 UTC.

## Where the 72 hours went

| Activity | Hours | Share |
|---|---:|---:|
| Building (26 agent sessions) | 16.3 | 23 % |
| Independent review (22 sessions) | 6.8 | 9 % |
| Remote test gate, before each review | 0.6 | 1 % |
| Waiting for disk space on the host | 19.7 | 27 % |
| Back in the queue after a disk stop | 15.5 | 21 % |
| Queue for other reasons | 9.1 | 13 % |
| Waiting for a planner after two failures in a row | 3.7 | 5 % |
| Starting and stopping the runner | 0.4 | 1 % |

Two thirds of the time (47.9 h) was waiting. Most of that, 35.2 h, followed from
one rule: no session starts with less than 20 GB free, and the shared host hovered
just below that line. The disk was also why eight finished slices reached the
live site hours late. Nine build sessions ran while the runner was limiting
CPU use.

No time inside the 72 hours was spent waiting for the owner. The cost there was
different: the planned captures of Google Keep never arrived, so half the
checklist could not be scored.

## Hours per phase

Build time is agent session time, including deploys and checks inside the
session. Reviews and waiting are not included.

| Phase | First session (UTC) | Last commit (UTC) | Build time | Commits |
|---|---|---|---:|---|
| Observation notes, shortcut data | 19 Dec 20:49 | 19 Dec 21:12 | 11 min | `d81214a` `7d460f1` |
| Frame, grid and list views | 19 Dec 23:06 | 19 Dec 23:50 | 45 min | `4c7d78d` |
| Store, storage, tab sync, core editing | 20 Dec 00:32 | 20 Dec 01:53 | 1 h 27 min | `be4f2d9` `ea32a76` `003e359` |
| Labels, search, undo | 20 Dec 07:10 | 20 Dec 07:43 | 35 min | `258f4b8` |
| Multi-select, reminders, copy | 20 Dec 12:08 | 20 Dec 12:46 | 44 min | `b82782d` |
| Remaining views, dark theme | 20 Dec 18:25 | 20 Dec 18:47 | 25 min | `03bb3f9` |
| Motion and keyboard | 20 Dec 20:53 | 20 Dec 21:46 | 56 min | `47660ff` `be7d738` |
| Note order, with two repairs | 20 Dec 22:21 | 21 Dec 03:42 | 1 h 21 min | `89ccdbe` `7b397db` `d59d7c1` |
| Quality checks, parity report, deploy | 21 Dec 07:03 | 21 Dec 07:37 | 48 min | `e8195d1` `b56c816` `ce58108` |
| Round 1 deck | 21 Dec 10:06 | 21 Dec 10:13 | 12 min | `f0239cd` |
| Closing gaps, with two repairs | 21 Dec 15:22 | 22 Dec 16:25 | 8 h 22 min | `c506853` `9775ba1` `7a4933f` `4f9dc93` `70b695e` `4a0e23c` `8e02363` `5956877` `1fbf842` `43dc855` `bddec24` `7312c07` |
| Walkthrough film | 22 Dec 01:34 | 22 Dec 02:10 | 38 min | `04f158e` |

The first ten phases took 7.4 h of build time. More than half of the build
time went to what came after them. `7e56d4d` (a test for the image health check) was
committed outside these sessions.

## Parity items that did not pass

| Items | State | Why |
|---|---|---|
| C04, small and meaningful commits | Not passed | 17 of the 32 commits up to `latihan-72j` changed more than 400 hand-written lines; the largest, `258f4b8`, changed 2,112. When the 72 hours ended no script measured this. One does now ([ADR 0031](decisions/0031-measure-commit-size.md)), and the item still fails. |
| V01 to V15, all visual items | Not counted | No capture of Google Keep to compare with. Their browser tests pass, but those only show that our build is consistent with itself. |
| M01 to M06 and M10, motion | Not counted | The help pages do not describe motion, and there were no recordings. |
| W15, make a copy and checkboxes | Not counted | Help page H08 covers showing checkboxes, but no official page we read describes Make a copy. |

Drawing, collaborators, place reminders and custom repeat rules are not built.
Their controls say so.

## What the reviews and the gate caught

A second agent session reviewed the slices and tried the live site. It
rejected four, and the gate stopped a fifth. The repairs took 2 h 47 min of
build time.

- **A help-page address in the source.** The clean-room check allows none in
  code. The data now cites an entry in the observation log.
- **A test that could not fail.** The guard that stops a drag from opening a note
  could be removed and every test stayed green.
- **A shadow that still moved under reduced motion.** The gate caught it. Earlier
  runs had passed because of where the pointer happened to be.
- **A dragged note that jumped back.** The drop target was read from cards that
  were still moving. The tests passed and the live site failed.
- **A blank app after saving a web address.** `URL.canParse` is missing in older
  Safari, and one saved note was enough to keep the app from opening.

## Changes to the kit

- Parity status now comes from the test run and the gate measures. Setting an
  item to "pass" by hand has no effect ([ADR 0018](decisions/0018-parity-status-from-evidence.md)).
- `npm run laporan` writes the parity table in the README.
- After the tag, `npm run laporan` also measures commit size (C04), so a commit
  that is too large shows up in the next report instead of in a retrospective
  ([ADR 0031](decisions/0031-measure-commit-size.md)).
- `alat/ikon` builds the icon subset from an open icon set.
- `alat/video` acts out each scene and fills times and results into the narration
  from the sources ([ADR 0022](decisions/0022-walkthrough-film.md)).
- The image checks its health every two minutes instead of every ten seconds
  ([ADR 0030](decisions/0030-health-check-every-two-minutes.md)). The finale seed
  copies the same file.

## How the agents worked

- One build session at a time, one slice per session, then the gate, then a
  review by a separate session. Builders did not run in parallel, and the
  session logs that were kept (22 of 26) show no helper agents.
- Only test runs were parallel: the browser suite was split over several remote
  machines at once.
- Each session started from a written plan and a short status note left by the
  previous one.
- The models were Claude Opus 5.5 and Claude Opus 5.6, through Claude Code
  ([AI_USAGE.md](../AI_USAGE.md)).

## For the finale

1. **Free the disk before kickoff.** It cost more hours than building did.
2. **Get the captures first.** Without them the visual score, the largest
   category, stays empty.
3. **Commit in smaller steps.** Four early commits added more than 1,300 lines each.
4. **Break each new guard once** and check that a test turns red.
5. **Try every slice on the live site in both engines**, on a busy machine too.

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
