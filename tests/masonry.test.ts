import { describe, expect, it } from 'vitest';
import { gridFor, place, usedWidth, type GridSettings } from '../src/notes/masonry.ts';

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

  it('centres only the columns in use', () => {
    expect(usedWidth(grid, 2)).toBe(210);
    expect(usedWidth(grid, 7)).toBe(320);
  });
});
