# Films

## `demo.mp4`: Round 1, without sound

60 seconds, 1920x1080, captions under the app. Playwright recorded the live site, <https://kembar.sasateguh.com>, in
WebKit. Page loads between scenes are cut out. Nothing is sped up. The recorder draws the pointer and the key names,
because neither shows in a recording. Round 1 does not ask for a video; this one is here for a reader in a hurry.

| Seconds | What it shows |
|---|---|
| 0 to 8 | The dossier, then **Run the checks** |
| 8 to 22 | Two copies of the app at `/two-tabs`: four steps, two of them undo |
| 22 to 35 | A note dragged, moved with `Shift+J`, and put back with `Ctrl+Z` |
| 35 to 46 | The rebuilds at `/drill`, original against rebuild |
| 46 to 55 | A refused save: the alert, then **Try again** |
| 55 to 60 | Where to find the app and the code |

`JANA.json` holds what was measured on the finished file: length, size, sha256 and the scenes. The plan is
[`alat/video/round1.json`](../alat/video/round1.json), and
[ADR 0071](../docs/decisions/0071-a-silent-film-in-the-repository.md) says why it is made this way.

To make it again, on a machine that is not busy:

```sh
npm run video -- https://kembar.sasateguh.com --config alat/video/round1.json
cd laporan/video/round1 && sh film.sh && cp demo.mp4 ../../../video/ && cd -
node alat/video/cut.ts --config alat/video/round1.json
```

## The narrated film: practice for the finale

The finale asks for a 60-second video. Before Round 1 I made a narrated one once, to learn how long it takes. It was
never published. Its sources stay here for the finale:

| File | What it holds |
|---|---|
| `../alat/video/config.json` | Scenes: what is done in the app, for how long, and the caption |
| `skrip.json` | Narration, one line per scene; same words as the captions |
| `filem.json` | Times, colours and results, filled by `alat/video/film.ts`, plus the on-screen text |
| `index.tmpl` | Layout of the film |

1. `npm run video -- https://kembar.sasateguh.com` records the desktop and phone scenes and writes `marks.json`. It fails
   if a scene runs over its time.
2. Turn the two recordings into 30 fps H.264 files in `video/assets/`.
3. Record the narration into `video/work/suara/`, then
   `node alat/video/film.ts --marks laporan/video/marks.json --voice video/work/suara`.
4. Render `index.tmpl` with Hyperframes and level the sound to -16.5 LUFS.

The voice was a synthetic clone of the owner's own voice (ElevenLabs), listed in [AI_USAGE.md](../AI_USAGE.md).
