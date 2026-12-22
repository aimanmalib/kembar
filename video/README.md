# Walkthrough film

About one minute, 1920x1080, English voice and burnt-in captions. The app on screen is the live site, recorded by
Playwright; nothing is sped up. It was made during the rehearsal to time the finale's film, and Round 1 does not ask
for a video, so it is not submitted.

| File | What it holds |
|---|---|
| `../alat/video/config.json` | Scenes: what is done in the app, for how long, and the caption |
| `skrip.json` | Narration, one line per scene; same words as the captions |
| `filem.json` | Times, colours and results, filled by `alat/video/film.ts`, plus the on-screen text |
| `index.tmpl` | Layout of the film |
| `JANA.json` | What the finished file measured: length, loudness, peak, sha256 |

Footage, voice files and the finished film are not in the repository.

## Making it again

1. `npm run video -- https://kembar.sasateguh.com` records the desktop and phone scenes and writes `marks.json`. It fails
   if a scene runs over its time, so use a machine that is not busy.
2. Turn the two recordings into 30 fps H.264 files in `video/assets/`.
3. Record the narration into `video/work/suara/`, then
   `node alat/video/film.ts --marks laporan/video/marks.json --voice video/work/suara`.
4. Render `index.tmpl` with Hyperframes and level the sound to -16.5 LUFS.

The voice is a synthetic clone of the owner's own voice (ElevenLabs), listed in [AI_USAGE.md](../AI_USAGE.md).
