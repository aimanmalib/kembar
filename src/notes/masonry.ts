// Masonry placement (V05): fixed-width columns, each card goes into the
// shortest column so far, in order. Pure so it is unit-tested.
export type Grid = { columns: number; cardWidth: number; gutter: number };
export type Placement = { x: number; y: number };
export type GridSettings = {
  card: { width: number; gutter: number };
  compact: { columns: number; gutter: number };
};

/** Column count and card width for a container width; `compact` = phone-width window. */
export function gridFor(width: number, s: GridSettings, compact: boolean): Grid {
  if (compact) {
    const { columns, gutter } = s.compact;
    return { columns, gutter, cardWidth: Math.max(0, (width - gutter * (columns - 1)) / columns) };
  }
  const { width: cardWidth, gutter } = s.card;
  return { columns: Math.max(1, Math.floor((width + gutter) / (cardWidth + gutter))), cardWidth, gutter };
}

/** Places cards of the given heights; returns positions and the total height. */
export function place(heights: number[], grid: Grid): { at: Placement[]; height: number } {
  const tops = new Array<number>(grid.columns).fill(0);
  const at = heights.map((h) => {
    let col = 0;
    for (let c = 1; c < tops.length; c++) if ((tops[c] as number) < (tops[col] as number)) col = c;
    const y = tops[col] as number;
    tops[col] = y + h + grid.gutter;
    return { x: col * (grid.cardWidth + grid.gutter), y };
  });
  const height = heights.length === 0 ? 0 : Math.max(...tops) - grid.gutter;
  return { at, height };
}

/** Width the grid actually occupies, so it can be centred. */
export function usedWidth(grid: Grid, count: number): number {
  const cols = Math.min(grid.columns, Math.max(count, 1));
  return cols * grid.cardWidth + (cols - 1) * grid.gutter;
}
