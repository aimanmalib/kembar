# The rebuild

`index.html` and `gaya.css` rebuild the screen and the movement shown in the pictures
in [`../acuan`](../acuan/SOURCE.md). Layout, colours, text and movement were read from
those pictures. The icon shapes were not: they come from an icon library (see
[Icons](#icons)).

The page has no script and loads nothing from the network. The buttons that would need
an app behind them do nothing; the menu button at 390 px opens the side panel.

## How the values were read

- **Colours, borders, positions:** from the pixels of the two stills.
- **Icons:** only which icon, its place and its size. The shapes are Lucide's.
- **Movement:** the panel's edge and the darkness of the page behind it, frame by
  frame; one curve was fitted to both. The rebuild was recorded five times on a busy
  machine (110, 130, 150, 150 and 190 ms) and the take in the middle was kept.
- **Text:** the browser's own system font, the same on both sides because both are
  photographed on the same machine.
- **Text smoothing:** some text in the stills has grey edges instead of coloured ones,
  which the browser does for parts it draws on their own layer. `will-change` in
  `gaya.css` puts the same parts on a layer.

## Icons

The 17 line icons are shapes from [Lucide](https://lucide.dev), an icon library under the
ISC licence, with parts from Feather under the MIT licence. Both notices are in
[LICENSE-lucide.txt](LICENSE-lucide.txt). The AI model wrote the paths from memory, some
exactly as Lucide has them and some with rounded numbers or from an older version. So
where an icon matches the picture, that is no proof that its shape was read from pixels.

Name in the page, then Lucide's name where it differs: `menu`, `house`, `up-down`
(chevrons-up-down), `write` (square-pen), `shelf` (library), `down`, `left`, `right`
(chevron-down, -left, -right), `days` (calendar-days), `map`, `clip` (paperclip),
`search`, `plus`, `hash`, `dots` (ellipsis), `lock`, `smile` (smile-plus).

The round avatar, `face`, is not from Lucide; it was drawn to match the stills.

## What was not opened

Nobody opened the source, the page structure or the styles of Memos for this. The
rebuild was made by an AI model, and a model may have met a public project in its
training; that cannot be ruled out. For the icons it is certain that the model knew
the library.

## Measure it again

```
python3 -m http.server 5231 --bind 127.0.0.1 -d alat/latihan-visual/bina
node alat/latihan-visual/rakam.ts laporan/kita/latihan --origin http://127.0.0.1:5231
npm run sebelah -- alat/latihan-visual/acuan --ukur --ours laporan/kita/latihan
```

The first numbers came at 13:30 UTC on 2026-12-26, 32 minutes after the first capture.
The score of a blank page was added the next day, measured on the same pictures.
`node alat/latihan-visual/gambar.ts` puts both 1440 px pictures into
[`docs/images`](../../../docs/images/drill-side-by-side.png).

The numbers go to [`laporan/sebelah.json`](../../../laporan/sebelah.json), with the
limits they were measured with and the boxes that differ most.
