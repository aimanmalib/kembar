// The 72-hour plan as a table for the deck: hours, look, logic, and the test
// that ends each block. The words are `plan` in deck/rajah.json.
import type { Input } from './figures.ts';
import { box, figure, H, line, pick, text, W, wrap } from './svg.ts';

/** Left edge of the text and characters per line, for each column. */
const COLUMNS = [{ x: 24, max: 9 }, { x: 160, max: 27 }, { x: 563, max: 29 }, { x: 974, max: 33 }];
const TEXT = 28;
const LINE = 37;
const PAD = 14;
const HEAD = 64;

export function planTable({ words, tokens }: Pick<Input, 'words' | 'tokens'>): string {
  const { columns, rows } = words.plan;
  for (const row of [columns, ...rows]) if (row.length !== COLUMNS.length) throw new Error(`dek: a plan row needs ${COLUMNS.length} cells: ${row.join(' | ')}`);
  const cells = rows.map((row) => row.map((cell, i) => wrap(cell, (COLUMNS[i] as { max: number }).max)));
  const heights = cells.map((row) => Math.max(...row.map((c) => c.length)) * LINE);
  // What is left over goes between the rows.
  const spare = (H - HEAD - heights.reduce((a, b) => a + b, 0)) / rows.length - 2 * PAD;
  if (spare < 0) throw new Error('dek: the plan table is too tall');
  const at = (i: number) => (COLUMNS[i] as { x: number }).x;
  // The two passes keep one tint each, so a reader can follow either one down.
  const parts = [
    box(at(1) - 20, 0, at(2) - at(1) - 16, H, { fill: pick(tokens, '--k-note-yellow'), radius: 0 }),
    box(at(2) - 20, 0, at(3) - at(2) - 16, H, { fill: pick(tokens, '--k-note-blue'), radius: 0 }),
    ...columns.map((name, i) => text(at(i), 43, name, { size: 30, bold: true })),
  ];
  let y = HEAD;
  cells.forEach((row, r) => {
    parts.push(line([[0, y], [W, y]], pick(tokens, '--k-line')));
    row.forEach((lines, i) => lines.forEach((l, n) => parts.push(text(at(i), y + PAD + spare / 2 + 27 + n * LINE, l, { size: TEXT, bold: i === 0 }))));
    y += (heights[r] as number) + 2 * PAD + spare;
  });
  return figure('The 72 hours of the finale', tokens, parts);
}
