// Random changes for the replay check: one maker for every kind of operation in
// store/ops.ts. The Record type makes a new kind of operation a compile error here.
import type { Label, Note, Snapshot } from '../store/model.ts';
import { deleteLabelOp } from '../store/labels.ts';
import { touched, updateOp, type NotePatch, type Op } from '../store/ops.ts';
import type { Random, Range } from './random.ts';

export type Engine = { apply(s: Snapshot, op: Op): Snapshot; invert(op: Op): Op };
export type ChangeSettings = { notes: Range; labels: Range; batch: Range; /** A batch changes no note twice, as every bulk action in the app. */ onceEach?: boolean };

type Context = { snapshot: Snapshot; rnd: Random; n: number; settings: ChangeSettings; engine: Engine };

const COLORS = ['default', 'yellow', 'green', 'blue', 'red', 'teal'] as const;
const WORDS = ['ferry', 'milk', 'budget', 'call', 'Penang', 'friday', '3 pm', 'ü', '買い物', ''] as const;

const words = (rnd: Random) => Array.from({ length: rnd.int({ min: 1, max: 6 }) }, () => rnd.pick(WORDS)).join(' ');
const stamp = (n: number) => new Date(Date.UTC(2026, 0, 1) + n * 60_000).toISOString();

const PATCHES: ((c: Context) => NotePatch)[] = [
  ({ rnd }) => ({ title: words(rnd) }),
  ({ rnd }) => ({ body: { kind: 'text', text: words(rnd) } }),
  ({ rnd, n }) => ({
    body: {
      kind: 'list',
      items: Array.from({ length: rnd.int({ min: 1, max: 4 }) }, (_, i) => ({ id: `item-${n}-${i}`, text: words(rnd), checked: rnd.next() < 0.5 })),
    },
  }),
  ({ rnd }) => ({ color: rnd.pick(COLORS) }),
  ({ rnd }) => ({ pinned: rnd.next() < 0.5, archived: rnd.next() < 0.3 }),
  ({ rnd, n }) => ({ trashedAt: rnd.next() < 0.5 ? stamp(n) : null }),
  ({ rnd, n }) => (rnd.next() < 0.5 ? { reminder: stamp(n), repeat: rnd.pick(['daily', 'weekly'] as const) } : { reminder: null, repeat: undefined }),
  ({ rnd }) => ({ order: rnd.int({ min: -5000, max: 5000 }) }),
  ({ rnd, snapshot }) => ({ labelIds: snapshot.labels.filter(() => rnd.next() < 0.4).map((l) => l.id) }),
];

function blank(c: Context): Note {
  const at = stamp(c.n);
  return {
    id: `check-${c.n}-${c.rnd.int({ min: 0, max: 1e9 })}`,
    title: words(c.rnd),
    body: { kind: 'text', text: words(c.rnd) },
    pinned: false,
    archived: false,
    trashedAt: null,
    color: c.rnd.pick(COLORS),
    labelIds: [],
    reminder: null,
    order: c.n,
    createdAt: at,
    updatedAt: at,
  };
}

const MAKE: Record<Op['type'], (c: Context) => Op | null> = {
  create: (c) => (c.snapshot.notes.length < c.settings.notes.max ? { type: 'create', note: blank(c) } : null),
  delete: (c) => (c.snapshot.notes.length > c.settings.notes.min ? { type: 'delete', note: c.rnd.pick(c.snapshot.notes) } : null),
  update: (c) => updateOp(c.rnd.pick(c.snapshot.notes), { ...c.rnd.pick(PATCHES)(c), updatedAt: stamp(c.n) }),
  labels: (c) => {
    const before = c.snapshot.labels;
    // As in the app: a label that goes is taken off its notes in the same step.
    if (before.length > c.settings.labels.min && (before.length >= c.settings.labels.max || c.rnd.next() < 0.5)) return deleteLabelOp(c.snapshot, c.rnd.pick(before).id);
    const fresh: Label = { id: `label-${c.n}`, name: `Label ${c.n}` };
    return { type: 'labels', before, after: [...before, fresh] };
  },
  batch: (c) => {
    const ops: Op[] = [];
    let snapshot = c.snapshot;
    const done = new Set<string>();
    for (let left = c.rnd.int(c.settings.batch); left > 0; left--) {
      const free = c.settings.onceEach ? { ...snapshot, notes: snapshot.notes.filter((note) => !done.has(note.id)) } : snapshot;
      const op = MAKE[free.notes.length ? c.rnd.pick(['create', 'update', 'delete'] as const) : 'create']({ ...c, snapshot: free });
      if (!op) continue;
      for (const id of [...touched(op).put, ...touched(op).del]) done.add(id);
      ops.push(op);
      snapshot = c.engine.apply(snapshot, op);
    }
    return ops.length ? { type: 'batch', ops } : null;
  },
};

/** Updates come up most, as they do in use. */
const MIX: Op['type'][] = ['update', 'update', 'update', 'create', 'delete', 'batch', 'labels'];

/** The next random change to `snapshot`: the `n`th of the run. */
export function randomChange(c: Context): Op {
  return MAKE[c.rnd.pick(MIX)](c) ?? (MAKE.update(c) as Op);
}
