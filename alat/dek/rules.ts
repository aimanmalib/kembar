// Slide 3: one picture of the running clone with a number at each place where a
// rule of the target shows. `rules` in deck/rajah.json has the words; the
// picture tool measured the places on the page it photographed (ADR 0054).
import type { Input } from './figures.ts';
import { box, figure, H, pick, picture, text, wrap } from './svg.ts';

const TEXT = 28;
const LINE = 34;
const RADIUS = 21;
const PICTURE = 890;
const COLUMN = PICTURE + 30;
const MAX = 31;
/** A number stands inside the right edge of its element, near the top of a tall one. */
const INSET = 28;
const DROP = 26;

export type Marks = { width: number; marks: Record<string, { x: number; y: number; width: number; height: number }> };

export function rulesPicture({ words, tokens, rules }: Pick<Input, 'words' | 'tokens' | 'rules'>): string {
  const blue = pick(tokens, '--k-focus');
  const paper = pick(tokens, '--k-bg');
  const shot = picture(1, 1, PICTURE, rules.png);
  if (shot.height + 2 > H) throw new Error('dek: the picture of the rules is too tall');
  const scale = PICTURE / rules.width;
  const badge = (x: number, y: number, n: number) =>
    box(x - RADIUS, y - RADIUS, 2 * RADIUS, 2 * RADIUS, { fill: blue, stroke: paper, radius: RADIUS }) + text(x, y + 10, String(n), { size: TEXT, bold: true, fill: paper, anchor: 'middle' });
  const parts = [shot.svg, box(1, 1, PICTURE, shot.height, { stroke: pick(tokens, '--k-muted'), radius: 0 })];
  const step = H / words.rules.length;
  words.rules.forEach(([name, rule], i) => {
    const at = rules.marks[name];
    if (!at) throw new Error(`dek: the picture has no place for ${name}`);
    const lines = wrap(rule, MAX);
    if ((lines.length + 1) * LINE > step) throw new Error(`dek: too many words for ${name}`);
    const y = i * step + 34;
    parts.push(badge(1 + (at.x + at.width) * scale - INSET, 1 + (at.y + Math.min(at.height / 2, DROP)) * scale, i + 1));
    parts.push(badge(COLUMN + RADIUS, y - 9, i + 1), text(COLUMN + 60, y, name, { size: 32, bold: true }));
    lines.forEach((l, n) => parts.push(text(COLUMN + 60, y + (n + 1) * LINE + 2, l, { size: TEXT })));
  });
  return figure('Six rules of the target on the running clone', tokens, parts);
}
