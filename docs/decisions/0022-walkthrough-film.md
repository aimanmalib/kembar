# 0022 — Walkthrough film: how it is recorded and filled

Status: accepted (2026-12-22). Extends ADR 0005 §2.

## Context

The finale asks for a 60-second workflow video. The rehearsal makes the same
kind of film once to learn how long it takes and what breaks. The recorder from
ADR 0005 could open pages but not act out a scene.

## Decision

1. Scenes gained hover, typing, pause, sideways drag and reload steps
   (`alat/video/act.ts`). A drawn pointer, or a touch dot on the phone, is added
   because a headless browser records no cursor. It exists only in the recording.
2. Both phases are recorded in WebKit. Playwright's Chromium recording ignores
   the device pixel ratio: a 1280 px page filled two thirds of a 1080p frame.
   WebKit records at 1.5x and fills it with sharp text.
3. The two phases are recorded side by side. A scene that runs over its time
   fails the run, and all overruns are listed together. The busy build host was
   three times too slow, so recording runs on a remote machine.
4. `alat/video/film.ts` fills every time, colour and result in
   `video/filem.json` from the plan, the footage, the recorded voice, `laporan/`
   and `tokens.css`. It refuses a line longer than its scene and footage that
   slips from the plan.
5. Git holds the sources and the measurements (`video/JANA.json`). Footage,
   voice and the film itself stay out.

## Undo

Delete `video/`, `alat/video/act.ts` and `alat/video/film.ts`, and restore
`alat/video/config.json`; no app code depends on them.
