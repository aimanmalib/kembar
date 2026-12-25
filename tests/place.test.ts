// Where the names of the parts go (src/parts/place.ts).
import { describe, expect, it } from 'vitest';
import { clip, placeLabels, type Box } from '../src/parts/place.ts';

const phone: Box = { x: 0, y: 0, w: 390, h: 664 };
const step = { gapPx: 2, stepPx: 12 };
const apart = (a: Box, b: Box) => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;

describe('clip', () => {
  it('keeps what is in the window and drops slivers', () => {
    expect(clip({ x: -20, y: 600, w: 100, h: 100 }, phone, 8)).toEqual({ x: 0, y: 600, w: 80, h: 64 });
    expect(clip({ x: 0, y: 660, w: 100, h: 100 }, phone, 8)).toBeNull();
    expect(clip({ x: 400, y: 0, w: 100, h: 100 }, phone, 0)).toBeNull();
  });
});

describe('placeLabels', () => {
  it('puts a name on top of its box when there is room', () => {
    expect(placeLabels([{ box: { x: 40, y: 100, w: 200, h: 80 }, size: { w: 90, h: 20 } }], phone, [], step)).toEqual([{ x: 40, y: 80 }]);
  });

  it('keeps every name in the window, apart, and off what must stay clear', () => {
    // Nested boxes sharing a corner, a crowded grid and a box at the window's edge.
    const boxes: Box[] = [phone, { x: 0, y: 0, w: 390, h: 64 }, { x: 334, y: 8, w: 48, h: 48 }, { x: 0, y: 64, w: 390, h: 600 }, { x: 8, y: 64, w: 374, h: 600 }];
    for (let i = 0; i < 10; i++) boxes.push({ x: 8 + (i % 2) * 191, y: 80 + Math.floor(i / 2) * 116, w: 183, h: 108 });
    const pill: Box = { x: 12, y: 628, w: 260, h: 24 };
    const parts = boxes.map((box, i) => ({ box, size: i < 6 ? { w: 170, h: 56 } : { w: 64, h: 22 } }));
    const at = placeLabels(parts, phone, [pill], step);
    const labels = at.map((p, i) => ({ ...(p as { x: number; y: number }), ...(parts[i] as (typeof parts)[0]).size }));
    expect(at).not.toContain(null);
    labels.forEach((a, i) => {
      expect(clip(a, phone, 0), `label ${i}`).toEqual(a);
      expect(apart(a, pill), `label ${i} and the pill`).toBe(true);
      labels.slice(i + 1).forEach((b) => expect(apart(a, b)).toBe(true));
    });
  });

  it('gives up on a name rather than covering another', () => {
    const box = { x: 0, y: 0, w: 100, h: 20 };
    const size = { w: 100, h: 20 };
    expect(placeLabels([{ box, size }, { box, size }], box, [], step)).toEqual([{ x: 0, y: 0 }, null]);
  });
});
