// Deck diagrams about look and behaviour: tokens with the four screen widths,
// the four states of a dragged card, and the edge cases with their tests.
// Column counts and card places come from the app's own masonry functions.
import { gridFor, place, type Grid } from '../../src/notes/masonry.ts';
import { box, figure, line, pick, text } from './svg.ts';
import type { Input } from './figures.ts';

const HEIGHTS = [150, 110, 130, 180, 120, 160, 100, 140, 130, 110, 150, 120];
const COLORS = ['yellow', 'default', 'blue', 'green', 'default', 'purple', 'default', 'teal', 'orange', 'default', 'pink', 'default'];

/** Type samples are enlarged by this, so the smallest stays readable on a slide. */
const TYPE_SCALE = 2.4;
/** Screens are drawn at a quarter of their size. */
const SCREEN_SCALE = 0.25;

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
  const parts: string[] = [text(24, 46, `${Object.keys(tokens).length} tokens in one file`, { size: 34, bold: true })];
  words.tokens.forEach(([name, use], i) => {
    const y = 102 + i * 48;
    parts.push(box(24, y - 27, 36, 36, { fill: t(name), stroke: muted, radius: 6 }));
    parts.push(text(76, y, name), text(320, y, t(name)), text(470, y, use, { fill: muted }));
    parts.push(line([[24, y + 16], [690, y + 16]], rule));
  });
  const fonts = words.type.map(([name, use]) => {
    const m = /^(\d+) (\d+)px\/(\d+)px/.exec(t(name));
    if (!m) throw new Error(`dek: ${name} is not a font token`);
    return { use, weight: m[1] as string, size: Number(m[2]), leading: m[3] as string };
  });
  parts.push(text(24, 424, `${fonts.length} type styles, drawn ${TYPE_SCALE} times larger`, { size: 34, bold: true }));
  fonts.forEach(({ use, weight, size, leading }, i) => {
    const y = 488 + i * 57;
    parts.push(text(24, y, use, { size: size * TYPE_SCALE, bold: weight === '500' }));
    parts.push(text(690, y, `${size}/${leading} px, weight ${weight}`, { size: 26, fill: muted, anchor: 'end' }));
  });
  // Four screens to scale, each with the measures the app would lay out at that width.
  const px = (n: number) => n * SCREEN_SCALE;
  const spots = [[730, 46], [1134, 46], [730, 408], [1134, 408]] as const;
  words.screens.forEach((s, i) => {
    const { grid, side, pad } = gridAt(s.width, input);
    const [x, top] = spots[i] as readonly [number, number];
    const y = top + 88;
    // The widths this layout covers.
    const { compactMaxWidth, railMaxWidth } = input.layout;
    const range = s.width <= compactMaxWidth ? `up to ${compactMaxWidth}` : s.width <= railMaxWidth ? `${compactMaxWidth + 1} to ${railMaxWidth}` : `above ${railMaxWidth}`;
    parts.push(text(x, top, `${s.width} px`, { size: 32, bold: true }), text(x + 126, top, range, { size: 26, fill: muted }));
    [side ? `${s.note} ${side}` : s.note, `${grid.columns} columns × ${grid.cardWidth}, gap ${grid.gutter}`].forEach((l, n) => parts.push(text(x, top + 36 + n * 34, l, { size: 26, fill: muted })));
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
    // Two widths written in the sketch, where there is room for them.
    const inside = (from: number, wide: number, middle: number) => {
      if (px(wide) >= 50) parts.push(text(x + px(from + wide / 2), y + px(middle) + 9, String(wide), { size: 26, anchor: 'middle' }));
    };
    inside(0, side, s.height / 2);
    inside(left, grid.cardWidth, head + 40 + (HEIGHTS[0] as number) / 2);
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
    const x = 24 + n * 352;
    parts.push(text(x, 46, title, { size: 34, bold: true }));
    draw(x, 66);
    lines.forEach((l, i) => parts.push(text(x, 444 + i * 36, l)));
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
    parts.push(box(x, 562, 678, 216, { fill }), text(x + 28, 608, title, { size: 32, bold: true }));
    lines.forEach((l, i) => parts.push(text(x + 28, 648 + i * 36, l)));
  };
  panel(24, 'The bug my tests missed', ['The drop target was read from cards that', 'were still gliding. Tests passed, but on the', 'live site a note jumped back.'], t('--k-note-red'));
  panel(722, 'The fix', ['The target comes from where cards rest. Tests', 'move the pointer frame by frame. Escape', 'cancels, and Shift+J and Shift+K make the', 'same move without a pointer.'], t('--k-note-green'));
  return figure('Reordering a card in a masonry grid', tokens, parts);
}

export function edgeCases({ words, tokens, shortcuts }: Input): string {
  const rule = pick(tokens, '--k-line');
  const muted = pick(tokens, '--k-muted');
  const parts: string[] = [
    text(24, 44, 'Case', { bold: true }), text(460, 44, 'What the visitor gets', { bold: true }), text(1400, 44, 'Browser test', { bold: true, anchor: 'end' }),
  ];
  const step = Math.min(52, 470 / (words.edges.length - 1)); // the last row ends above the keys
  const above = Math.min(35, step - 12); // clear of the descenders in the row before
  words.edges.forEach(([name, what, spec], i) => {
    const y = 96 + i * step;
    parts.push(line([[24, y - above], [1400, y - above]], rule));
    parts.push(text(24, y, name, { bold: true }), text(460, y, what), text(1400, y, spec.replace('e2e/', ''), { size: 26, fill: muted, anchor: 'end' }));
  });
  const all = shortcuts.groups.flatMap((g) => g.shortcuts);
  parts.push(box(24, 604, 1376, 170, { fill: pick(tokens, '--k-search-bg') }));
  parts.push(text(52, 654, `${all.length} shortcuts in one data file, read by the key handler and the help dialog`, { bold: true }));
  let x = 52;
  let y = 692;
  for (const [id, what] of words.keys) {
    const keys = all.find((s) => s.id === id)?.keys[0];
    if (!keys) throw new Error(`dek: shortcut ${id} is not in shortcuts.json`);
    const cap = keys.map((k) => (k.length === 1 ? k.toUpperCase() : k)).join('+');
    const w = 28 + cap.length * 18;
    const total = w + 14 + what.length * 14 + 28;
    if (x + total > 1424) [x, y] = [52, y + 58];
    parts.push(box(x, y, w, 44, { fill: pick(tokens, '--k-bg'), stroke: muted, radius: 6 }), text(x + w / 2, y + 33, cap, { bold: true, anchor: 'middle' }));
    parts.push(text(x + w + 14, y + 33, what));
    x += total;
  }
  return figure('Edge cases and keyboard', tokens, parts);
}
