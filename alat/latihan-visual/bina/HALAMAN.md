# The rebuild

`index.html` and `gaya.css` are the same screen and the same movement as the pictures
in [`../acuan`](../acuan/SOURCE.md), built from those pictures alone. The page has no
script and loads nothing from the network. The buttons that would need an app behind
them do nothing; the menu button at 390 px opens the side panel.

## How the values were read

- **Colours, borders, positions:** from the pixels of the two stills.
- **Icons:** drawn by hand as strokes on a 24-unit grid, compared with the enlarged stills.
- **Movement:** the panel's edge and the darkness of the page behind it, frame by
  frame; one curve was fitted to both.
- **Text:** the browser's own system font, the same on both sides because both are
  photographed on the same machine.
- **Text smoothing:** some text in the stills has grey edges instead of coloured ones,
  which the browser does for parts it draws on their own layer. `will-change` in
  `gaya.css` puts the same parts on a layer.

Nobody opened the source, the page structure or the styles of Memos for this. The
rebuild was made by an AI model, and a model may have met a public project in its
training; that cannot be ruled out.

## Measure it again

```
python3 -m http.server 5231 --bind 127.0.0.1 -d alat/latihan-visual/bina
node alat/latihan-visual/rakam.ts laporan/kita/latihan --origin http://127.0.0.1:5231
npm run sebelah -- alat/latihan-visual/acuan --ukur --ours laporan/kita/latihan
```

The numbers go to [`laporan/sebelah.json`](../../../laporan/sebelah.json), with the
limits they were measured with and the boxes that differ most.
