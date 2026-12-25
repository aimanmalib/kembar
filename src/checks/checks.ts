// The checks a visitor can run on /about, over the app's own functions. Each is
// a generator that yields after a small piece of work, so the runner can hand
// the page back to the browser, and a unit test can run it in one go.
import type { Snapshot } from '../store/model.ts';
import { apply, invert, type Op } from '../store/ops.ts';
import { gridFor, place, type Grid, type GridSettings } from '../notes/masonry.ts';
import { randomChange, type ChangeSettings, type Engine } from './changes.ts';
import type { Random, Range } from './random.ts';

/** `key` names a sentence in about.json; `values` fill it. */
export type Outcome = { ok: boolean; key: string; values: Record<string, number | string> };
export type Check = Generator<undefined, Outcome>;

/** One text for equal snapshots: storage does not keep note order or field order, and an undefined field is no field. */
export function canonical({ notes, labels }: Snapshot): string {
  const sorted = [...notes].sort((a, b) => (a.id < b.id ? -1 : 1));
  return JSON.stringify([sorted, labels], (_key, v: unknown) =>
    v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v,
  );
}

export type ReplaySettings = ChangeSettings & { changes: number; checkpointEvery: number };

/** Applies random changes, then inverts them all from the last to the first; every checkpoint on the way back must match. */
export function* replay(start: Snapshot, rnd: Random, s: ReplaySettings, engine: Engine = { apply, invert }): Check {
  const ops: Op[] = [];
  const points = [canonical(start)];
  let now = start;
  for (let n = 1; n <= s.changes; n++) {
    const op = randomChange({ snapshot: now, rnd, n, settings: s, engine });
    ops.push(op);
    now = engine.apply(now, op);
    if (n % s.checkpointEvery === 0) {
      const point = canonical(now);
      // Changes that change nothing would also "undo" perfectly.
      if (point === points.at(-1)) return { ok: false, key: 'replayStill', values: { from: n - s.checkpointEvery + 1, to: n } };
      points.push(point);
    }
    yield;
  }
  for (let n = s.changes; n >= 0; n--) {
    if (n % s.checkpointEvery === 0 && canonical(now) !== points[n / s.checkpointEvery]) {
      return { ok: false, key: 'replayFailed', values: { from: n + 1, to: Math.min(s.changes, n + s.checkpointEvery) } };
    }
    if (n > 0) now = engine.apply(now, engine.invert(ops[n - 1] as Op));
    yield;
  }
  return { ok: true, key: 'replayPassed', values: { changes: s.changes, points: points.length } };
}

export type LayoutSettings = { grids: number; cards: Range; cardHeight: Range; gridWidth: Range };
type Place = (heights: number[], grid: Grid) => { at: { x: number; y: number }[]; height: number };

/** Phone columns have fractional widths, so touching edges may differ by a rounding error. */
const SLACK = 0.001;

/** Lays out random cards in random widths: no two overlap and none leaves the grid. */
export function* layouts(rnd: Random, s: LayoutSettings, grid: GridSettings & { compactMaxWidth: number }, placeCards: Place = place): Check {
  let cards = 0;
  for (let n = 1; n <= s.grids; n++) {
    const width = rnd.int(s.gridWidth);
    const g = gridFor(width, grid, width <= grid.compactMaxWidth);
    const heights = Array.from({ length: rnd.int(s.cards) }, () => rnd.int(s.cardHeight));
    const { at, height } = placeCards(heights, g);
    const boxes = at.map(({ x, y }, i) => ({ x, y, right: x + g.cardWidth, bottom: y + (heights[i] as number) }));
    const outside = boxes.length !== heights.length || boxes.some((b) => b.x < 0 || b.y < 0 || b.right > width + SLACK || b.bottom > height + SLACK);
    const overlap = boxes.some((a, i) => boxes.slice(i + 1).some((b) => a.x < b.right - SLACK && b.x < a.right - SLACK && a.y < b.bottom - SLACK && b.y < a.bottom - SLACK));
    if (outside || overlap) return { ok: false, key: 'layoutFailed', values: { grid: n, width } };
    cards += heights.length;
    yield;
  }
  return { ok: true, key: 'layoutPassed', values: { grids: s.grids, cards } };
}
