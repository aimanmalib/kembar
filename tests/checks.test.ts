// The checks behind "Run the checks here": they pass on the app's own functions
// and fail on broken ones, so a pass on the page means something.
import { describe, expect, it } from 'vitest';
import settings from '../src/data/checkRun.json';
import layout from '../src/data/layout.json';
import { canonical, layouts, replay, type Check, type Outcome } from '../src/checks/checks.ts';
import type { Engine } from '../src/checks/changes.ts';
import { random } from '../src/checks/random.ts';
import { inSlices, withLimit } from '../src/checks/run.ts';
import { place } from '../src/notes/masonry.ts';
import type { Snapshot } from '../src/store/model.ts';
import { apply, invert, type Op } from '../src/store/ops.ts';
import { note } from './fixtures/notes.ts';

const start: Snapshot = {
  notes: ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => note(id)),
  labels: [
    { id: 'l1', name: 'One' },
    { id: 'l2', name: 'Two' },
  ],
};

function finish(check: Check): Outcome {
  for (;;) {
    const step = check.next();
    if (step.done) return step.value;
  }
}

const replayWith = (engine: Engine, seed = 1) => finish(replay(start, random(seed), settings, engine));

// Thousands of steps a run: a busy machine needs longer than the default 5 s.
describe('replay check', { timeout: 60_000 }, () => {
  it('passes on the operation log of the app, for several seeds', () => {
    for (const seed of [0, 1, 42, settings.seedMax]) {
      expect(replayWith({ apply, invert }, seed)).toEqual({
        ok: true,
        key: 'replayPassed',
        values: { changes: settings.changes, points: settings.changes / settings.checkpointEvery + 1 },
      });
    }
  });

  it('uses every kind of operation, and the same ones for the same seed', () => {
    const run = () => {
      const seen: Op[] = [];
      replayWith({ apply: (s, op) => (seen.push(op), apply(s, op)), invert });
      return seen;
    };
    const seen = run();
    expect([...new Set(seen.map((op) => op.type))].sort()).toEqual(['batch', 'create', 'delete', 'labels', 'update']);
    expect(run()).toEqual(seen);
  });

  it.each<Op['type']>(['create', 'update', 'delete', 'labels', 'batch'])('fails when undo of "%s" does nothing', (type) => {
    const broken = (op: Op): Op => (op.type === type ? { type: 'batch', ops: [] } : invert(op));
    expect(replayWith({ apply, invert: broken })).toMatchObject({ ok: false, key: 'replayFailed' });
  });

  it('fails when a batch is undone in the wrong order', () => {
    const broken = (op: Op): Op => (op.type === 'batch' ? { type: 'batch', ops: op.ops.map(invert) } : invert(op));
    expect(replayWith({ apply, invert: broken })).toMatchObject({ ok: false, key: 'replayFailed' });
  });

  it('fails when changes do nothing at all', () => {
    expect(replayWith({ apply: (s) => s, invert })).toMatchObject({ ok: false, key: 'replayStill' });
  });
});

describe('layout check', () => {
  const run = (placeCards?: typeof place) => finish(layouts(random(1), settings, layout, placeCards));

  it('passes on the grid of the app', () => {
    expect(run()).toMatchObject({ ok: true, key: 'layoutPassed', values: { grids: settings.grids } });
  });

  it('fails on overlapping, missing or outlying cards', () => {
    const moved = (dx: number, dy: number): typeof place => (h, g) => {
      const { at, height } = place(h, g);
      return { at: at.map((p, i) => (i === at.length - 1 ? { x: p.x + dx, y: p.y + dy } : p)), height };
    };
    expect(run(moved(0, -20)).ok).toBe(false);
    expect(run(moved(4000, 0)).ok).toBe(false);
    expect(run((h, g) => place(h.slice(1), g)).ok).toBe(false);
  });
});

describe('comparing and running', () => {
  it('ignores note order, field order and undefined fields, but no value', () => {
    const [a, b] = [note('a'), note('b')];
    const { id, ...rest } = a;
    expect(canonical({ notes: [b, { ...rest, id, repeat: undefined }], labels: [] })).toBe(canonical({ notes: [a, b], labels: [] }));
    expect(canonical({ notes: [a, { ...b, pinned: true }], labels: [] })).not.toBe(canonical({ notes: [a, b], labels: [] }));
  });

  it('hands the page back between slices and stops when asked', async () => {
    let steps = 0;
    function* endless(): Check {
      for (;;) {
        steps += 1;
        yield;
      }
    }
    let asked = 0;
    expect(await inSlices(endless(), 0, () => ++asked === 3)).toBeNull();
    expect(asked).toBe(3);
    expect(steps).toBeGreaterThanOrEqual(3);
  });

  it('gives up on work that never answers', async () => {
    await expect(withLimit(new Promise(() => undefined), 5)).rejects.toThrow('no answer');
    await expect(withLimit(Promise.resolve(1), 1000)).resolves.toBe(1);
  });
});
