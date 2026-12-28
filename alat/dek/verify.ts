// The verification slide: the four numbers of the test report beside the drill,
// one screen of an open-source app above the rebuild made from its pictures.
// The numbers are `angka` in deck/kandungan.json, which a test holds to
// laporan/gerbang.json; the words are `drill` in deck/rajah.json.
import type { Input } from './figures.ts';
import { box, figure, H, pick, text, W, wrap } from './svg.ts';

/** The links under this figure make it smaller, so its text is larger than in the others. */
const TEXT = 33;
const LINE = 40;
/** The part of each half that is shown, in pixels of the PNG: the middle column. */
const CROP = { x: 505, y: 0, width: 702, height: 300 };
/** Where the numbers, their words and the pictures start. */
const [NUMBER, WORDS, LEFT] = [16, 164, 640];

export function verification({ words, tokens, drill, numbers }: Pick<Input, 'words' | 'tokens' | 'drill' | 'numbers'>): string {
  const muted = pick(tokens, '--k-muted');
  const parts: string[] = [];
  let y = 60;
  for (const { nilai, label } of numbers) {
    const lines = wrap(label, 26);
    parts.push(text(NUMBER, y, nilai, { size: 68, bold: true }), ...lines.map((l, i) => text(WORDS, y - 22 + i * LINE, l, { size: TEXT })));
    y += Math.max(2, lines.length) * LINE + 28;
  }
  words.drill.edge.flatMap((s) => wrap(s, 36)).forEach((l) => {
    parts.push(text(NUMBER, y, l, { size: TEXT, fill: muted }));
    y += LINE;
  });
  if (y - LINE > H - 8) throw new Error('dek: too many words on the verification slide');
  const [width, height] = [drill.readUInt32BE(16), drill.readUInt32BE(20)];
  const half = (width - 24) / 2;
  const wide = W - LEFT - 2;
  const tall = (wide * CROP.height) / CROP.width;
  const data = `data:image/png;base64,${drill.toString('base64')}`;
  parts.push(`<defs><image id="drill" width="${width}" height="${height}" href="${data}"/></defs>`);
  [words.drill.above, words.drill.below].forEach((label, i) => {
    const top = i * (tall + 66);
    parts.push(text(LEFT, top + 34, label, { size: TEXT, bold: true }));
    parts.push(`<svg x="${LEFT}" y="${top + 52}" width="${wide}" height="${tall}" viewBox="${CROP.x + i * (half + 24)} ${CROP.y} ${CROP.width} ${CROP.height}"><use href="#drill"/></svg>`);
    parts.push(box(LEFT, top + 52, wide, tall, { stroke: muted, radius: 0 }));
  });
  return figure('What was run, and one screen rebuilt from pictures', tokens, parts);
}
