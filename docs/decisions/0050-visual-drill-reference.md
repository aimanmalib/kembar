# 0050: Practise the visual step on an openly licensed app

Status: accepted (2026-12-26)

## Context

The Keep rehearsal had no pictures of its target, so rebuilding a screen from
captures and measuring the result was never practised. The tool that measures it
exists ([ADR 0049](0049-side-by-side-numbers.md)); it needs a reference.

## Decision

1. **The reference is Memos,** an open-source notes app under the MIT licence, run
   from its published image on our own machine with made-up notes. It is not the
   event's target and no server of someone else is contacted, so an automated
   browser may open it.
2. **These pictures may be in git; captures of the event's target may not.** The MIT
   licence allows copying with its notice, so `alat/latihan-visual/acuan/` holds the
   notice next to the PNG files. The target's screens come with no such permission,
   and [ADR 0002](0002-clean-room.md) keeps them out of git, the image, the deck and
   the film. A test fails if anything but the listed files enters the folder.
3. **The rebuild sees pictures only, except for the icon shapes.** Those are paths of
   the Lucide icon library (ISC), written by the AI model from memory, with the notice in
   `alat/latihan-visual/bina/LICENSE-lucide.txt`. Every text about the drill says so. Nobody reads the source, page structure,
   styles or design documentation of Memos. `rakam.ts` clicks by position and asks
   the page for nothing but pictures.
4. **One screen and one movement:** the home screen at 1440 and 390 px, and the side
   panel that slides in at 390 px.
5. **One command takes both sides.** `node alat/latihan-visual/rakam.ts <folder>`
   photographs the reference and later the rebuild, with the same browser, fonts and
   steps. It refuses any address that is not on this machine.
6. **The movement is recorded slowed down.** Saving one PNG frame took about 100 ms,
   longer than most of the movement, so at normal speed only three frames showed it. The
   browser plays animations ten times slower and the times are divided by ten. This
   slows animations, not scripts: a movement driven by a script would be timed wrong,
   so the rebuild must use CSS too.
7. **Five takes, the middle one is kept,** because a busy machine can start one late.

The folder is not part of the site: nothing in `src/` imports it, the image build
leaves it out, and the finale starter does not copy it.

## Undo

Remove `alat/latihan-visual/`, its test, its line in `.dockerignore` and its name in
`openLicenceReferences` in `alat/sebelah/config.json`.
