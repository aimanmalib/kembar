// Deck diagrams about look and behaviour: tokens with the four screen widths,
// the four states of a dragged card, and the edge cases with their tests.
// Column counts and card places come from the app's own masonry functions.
import { gridFor, place, type Grid } from '../../src/notes/masonry.ts';
import { box, esc, figure, line, pick, text } from './svg.ts';
import type { Input } from './figures.ts';

const HEIGHTS = [150, 110, 130, 180, 120, 160, 100, 140, 130, 110, 150, 120];
const COLORS = ['yellow', 'default', 'blue', 'green', 'default', 'purple', 'default', 'teal', 'orange', 'default', 'pink', 'default'];

/** The grid the app would lay out in a window of this width. */
export function gridAt(width: number, { tokens, layout }: Pick<Input, 'tokens' | 'layout'>): { grid: Grid; side: number; pad: number } {
  const px = (name: string, at = 0) => Number.parseFloat(pick(tokens, name).split(' ')[at] as string);
  const compact = width <= layout.compactMaxWidth;
  const side = compact ? 0 : width <= layout.railMaxWidth ? px('--k-rail-w') : px('--k-drawer-w');
  const pad = px(compact ? '--k-page-pad-compact' : '--k-page-pad', 1);
  return { grid: gridFor(width - side - 2 * pad, layout, compact), side, pad };
}

export function visualSystem(input: Input): string {
  const { words, tokens } = input;
  const rule = pick(tokens, '--k-line');
  const muted = pick(tokens, '--k-muted');
  const t = (name: string) => pick(tokens, name);
  const parts: string[] = [text(40, 60, `${Object.keys(tokens).length} tokens in one file`, { size: 36, bold: true })];
  words.tokens.forEach(([name, use], i) => {
    const y = 116 + i * 50;
    parts.push(box(40, y - 30, 40, 40, { fill: t(name), stroke: muted, radius: 6 }));
    parts.push(text(100, y, name), text(370, y, t(name)), text(530, y, use, { fill: muted }));
    parts.push(line([[40, y + 17], [760, y + 17]], rule));
  });
  parts.push(text(40, 476, 'Six type sizes', { size: 36, bold: true }));
  words.type.forEach(([name, use], i) => {
    const m = /^(\d+) (\d+)px\/(\d+)px/.exec(t(name));
    if (!m) throw new Error(`dek: ${name} is not a font token`);
    const [, weight, size, leading] = m as unknown as [string, string, string, string];
    const y = 536 + i * 62;
    // Drawn at twice the app's size, so the steps between sizes stay visible.
    parts.push(text(40, y, use, { size: Number(size) * 2, bold: weight === '500' }));
    parts.push(text(760, y, `${size}/${leading} px, weight ${weight}`, { size: 28, fill: muted, anchor: 'end' }));
  });
  const spots = [[840, 24], [1262, 24], [840, 440], [1262, 440]] as const;
  words.screens.forEach((s, i) => {
    const { grid, side, pad } = gridAt(s.width, input);
    const [x, top] = spots[i] as readonly [number, number];
    const px = (n: number) => n * 0.27;
    parts.push(text(x, top + 36, `${s.width} px`, { size: 34, bold: true }));
    parts.push(text(x, top + 72, `${grid.columns} columns`, { size: 28 }), text(x, top + 104, s.note, { size: 28, fill: muted }));
    const y = top + 122;
    const clip = `s${s.width}`;
    const head = 64;
    parts.push(`<clipPath id="${clip}"><rect x="${x}" y="${y}" width="${px(s.width)}" height="${px(s.height)}"/></clipPath><g clip-path="url(#${clip})">`);
    parts.push(box(x + px(side ? 8 : 60), y + px(14), px(side ? 120 : 90), px(34), { fill: rule, radius: 3 }));
    parts.push(box(x + px(s.width * 0.3), y + px(12), px(s.width * 0.45), px(40), { fill: t('--k-search-bg'), radius: 3 }));
    parts.push(line([[x, y + px(head)], [x + px(s.width), y + px(head)]], rule));
    if (side) parts.push(box(x, y + px(head + 8), px(side), px(s.height), { fill: t('--k-search-bg'), radius: 0 }), box(x, y + px(head + 12), px(side), px(48), { fill: t('--k-active'), radius: 6 }));
    const used = grid.columns * (grid.cardWidth + grid.gutter) - grid.gutter;
    const left = side + pad + (s.width - side - 2 * pad - used) / 2;
    const { at } = place(HEIGHTS, grid);
    at.forEach((p, n) => parts.push(box(x + px(left + p.x), y + px(head + 40 + p.y), px(grid.cardWidth), px(HEIGHTS[n] as number), { fill: card(input, n), stroke: muted, radius: 4 })));
    parts.push('</g>', box(x, y, px(s.width), px(s.height), { stroke: muted, radius: 4 }));
  });
  return figure('Visual system and breakpoints', tokens, parts);
}

function card({ tokens }: Pick<Input, 'tokens'>, n: number): string {
  const name = COLORS[n % COLORS.length] as string;
  return pick(tokens, name === 'default' ? '--k-bg' : `--k-note-${name}`);
}

export function dragStates(input: Input): string {
  const { tokens, layout } = input;
  const muted = pick(tokens, '--k-muted');
  const ms = (name: string) => pick(tokens, name).replace('ms', ' ms');
  const blue = pick(tokens, '--k-focus');
  const t = (name: string) => pick(tokens, name);
  const heights = [120, 84, 132, 96, 78];
  const names = ['A', 'B', 'C', 'D', 'E'];
  const grid: Grid = { columns: 2, cardWidth: 150, gutter: 14 };
  const rest = place(heights, grid).at;
  // Card A goes to the place of C: the order the drop gives.
  const order = [1, 2, 0, 3, 4];
  const after: { x: number; y: number }[] = [];
  place(order.map((i) => heights[i] as number), grid).at.forEach((p, n) => (after[order[n] as number] = p));
  const target = after[0] as { x: number; y: number };
  const parts: string[] = [];
  const frame = (n: number, title: string, lines: string[], draw: (x: number, y: number) => void) => {
    const x = 40 + n * 392;
    parts.push(text(x, 56, title, { size: 36, bold: true }));
    draw(x, 84);
    lines.forEach((l, i) => parts.push(text(x, 482 + i * 38, l, { size: 28 })));
  };
  const one = (x: number, y: number, i: number, at: { x: number; y: number }, shadow = false) => {
    parts.push(box(x + at.x, y + at.y, 150, heights[i] as number, { fill: card(input, i), stroke: i === 0 ? blue : muted, shadow }));
    parts.push(text(x + at.x + 18, y + at.y + 44, names[i] as string, { bold: true }));
  };
  const hand = (x: number, y: number) =>
    parts.push(`<path d="M0 0L0 34L9 26L16 40L23 37L16 23L28 22Z" fill="${t('--k-fg')}" stroke="${t('--k-bg')}" stroke-width="3" transform="translate(${x} ${y})"/>`);
  const others = (x: number, y: number, at: { x: number; y: number }[]) => [1, 2, 3, 4].forEach((i) => one(x, y, i, at[i] as { x: number; y: number }));
  frame(0, 'Rest', ['Outline only. Each card', 'sits in the shortest', 'column so far.'], (x, y) => { others(x, y, rest); one(x, y, 0, rest[0] as { x: number; y: number }); });
  frame(1, 'Lift', [`After ${layout.drag.thresholdPx} px of movement`, 'the card is raised, in', `${ms('--k-dur-shadow')}.`], (x, y) => { others(x, y, rest); one(x, y, 0, { x: 10, y: 8 }, true); hand(x + 110, y + 80); });
  frame(2, 'Drag', ['The card follows the', 'pointer. The rest show', 'the order a drop gives.'], (x, y) => {
    others(x, y, after);
    parts.push(box(x + target.x, y + target.y, 150, heights[0] as number, { stroke: blue, dash: true }));
    const now = { x: target.x + 34, y: target.y + 30 };
    one(x, y, 0, now, true);
    hand(x + now.x + 100, y + now.y + 74);
  });
  frame(3, 'Glide', ['Every card moves to its', `new slot in ${ms('--k-dur-reflow')}.`, 'A move is one undo step.'], (x, y) => {
    [1, 2, 3, 4].forEach((i) => {
      const [a, b] = [rest[i], after[i]] as [{ x: number; y: number }, { x: number; y: number }];
      if (a.x !== b.x || a.y !== b.y) parts.push(box(x + a.x, y + a.y, 150, heights[i] as number, { stroke: t('--k-line'), dash: true }));
    });
    others(x, y, after);
    one(x, y, 0, target);
  });
  const panel = (x: number, title: string, lines: string[], fill: string) => {
    parts.push(box(x, 604, 744, 272, { fill }), text(x + 32, 660, title, { size: 36, bold: true }));
    lines.forEach((l, i) => parts.push(text(x + 32, 714 + i * 44, l)));
  };
  panel(40, 'The bug my tests missed', ['The drop target was read from cards that', 'were still gliding. Tests passed, but on the', 'live site a note jumped back.'], t('--k-note-red'));
  panel(816, 'The fix', ['The target comes from where cards rest. Tests', 'move the pointer frame by frame. Escape', 'cancels, and Shift+J and Shift+K make the', 'same move without a pointer.'], t('--k-note-green'));
  return figure('Reordering a card in a masonry grid', tokens, parts);
}

export function edgeCases({ words, tokens, shortcuts }: Input): string {
  const rule = pick(tokens, '--k-line');
  const muted = pick(tokens, '--k-muted');
  const parts: string[] = [
    text(40, 52, 'Case', { bold: true }), text(380, 52, 'What the visitor gets', { bold: true }), text(1560, 52, 'Browser test', { bold: true, anchor: 'end' }),
  ];
  words.edges.forEach(([name, what, spec], i) => {
    const y = 122 + i * 69;
    parts.push(line([[40, y - 45], [1560, y - 45]], rule));
    parts.push(text(40, y, name, { bold: true }), text(380, y, what), text(1560, y, spec.replace('e2e/', ''), { size: 28, fill: muted, anchor: 'end' }));
  });
  const all = shortcuts.groups.flatMap((g) => g.shortcuts);
  parts.push(box(40, 690, 1520, 170, { fill: pick(tokens, '--k-search-bg') }));
  parts.push(text(72, 750, `${all.length} shortcuts in one data file, read by the key handler and the help dialog`, { bold: true }));
  let x = 72;
  let y = 784;
  for (const [id, what] of words.keys) {
    const keys = all.find((s) => s.id === id)?.keys[0];
    if (!keys) throw new Error(`dek: shortcut ${id} is not in shortcuts.json`);
    const cap = keys.map((k) => (k.length === 1 ? k.toUpperCase() : k)).join('+');
    const w = 28 + cap.length * 18;
    const total = w + 14 + what.length * 15 + 36;
    if (x + total > 1550) [x, y] = [72, y + 58];
    parts.push(box(x, y, w, 44, { fill: pick(tokens, '--k-bg'), stroke: muted, radius: 6 }), text(x + w / 2, y + 33, cap, { bold: true, anchor: 'middle' }));
    parts.push(`<text x="${x + w + 14}" y="${y + 33}" font-size="30">${esc(what)}</text>`);
    x += total;
  }
  return figure('Edge cases and keyboard', tokens, parts);
}
