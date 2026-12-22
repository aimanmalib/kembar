import { describe, expect, it } from 'vitest';
import { blockLeft, gridFor, place, slotAt, type GridSettings } from '../src/notes/masonry.ts';

// Frozen settings: the shipped values live in src/data/layout.json and may change.
const s: GridSettings = { card: { width: 240, gutter: 16 }, compact: { columns: 2, gutter: 8 } };

describe('gridFor', () => {
  it('fits as many fixed-width columns as the width allows on desktop', () => {
    expect(gridFor(1008, s, false)).toEqual({ columns: 4, cardWidth: 240, gutter: 16 });
    expect(gridFor(1007, s, false).columns).toBe(3);
    expect(gridFor(500, s, false).columns).toBe(2);
    expect(gridFor(200, s, false).columns).toBe(1);
  });

  it('uses the compact column count and stretches cards at phone widths', () => {
    const g = gridFor(374, s, true);
    expect(g.columns).toBe(2);
    expect(g.cardWidth).toBe(183);
    expect(gridFor(0, s, true).cardWidth).toBe(0);
  });
});

describe('place', () => {
  const grid = { columns: 3, cardWidth: 100, gutter: 10 };

  it('fills the first row left to right, then the shortest column', () => {
    const { at, height } = place([50, 20, 80, 10, 10], grid);
    expect(at).toEqual([
      { x: 0, y: 0 },
      { x: 110, y: 0 },
      { x: 220, y: 0 },
      { x: 110, y: 30 },
      { x: 110, y: 50 },
    ]);
    expect(height).toBe(80);
  });

  it('breaks ties toward the leftmost column and handles no cards', () => {
    expect(place([10, 10, 10, 10], grid).at[3]).toEqual({ x: 0, y: 20 });
    expect(place([], grid)).toEqual({ at: [], height: 0 });
  });

  it('centres the columns in use, and starts phone columns at the edge', () => {
    expect(blockLeft(400, grid, 2, false)).toBe(95);
    expect(blockLeft(400, grid, 7, false)).toBe(40);
    expect(blockLeft(400, grid, 0, false)).toBe(150);
    expect(blockLeft(90, grid, 1, false)).toBe(0);
    expect(blockLeft(210, { ...grid, columns: 2 }, 1, true)).toBe(0);
  });
});

describe('slotAt', () => {
  // A short card, a tall neighbour and one below the first, 8 px apart.
  const slots = [
    { left: 0, top: 0, width: 100, height: 50 },
    { left: 108, top: 0, width: 100, height: 200 },
    { left: 0, top: 58, width: 100, height: 50 },
  ];

  it('finds the slot that holds the point, edges included', () => {
    expect(slotAt(slots, 50, 25)).toBe(0);
    expect(slotAt(slots, 208, 200)).toBe(1);
    expect(slotAt(slots, 50, 58)).toBe(2);
  });

  it('finds nothing between slots or outside them', () => {
    expect(slotAt(slots, 104, 25)).toBeNull();
    expect(slotAt(slots, 50, 54)).toBeNull();
    expect(slotAt(slots, 50, 150)).toBeNull();
    expect(slotAt([], 0, 0)).toBeNull();
  });
});
