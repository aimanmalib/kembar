// The two-tab check on /about: one tab makes a change, another tab makes one
// after it, then the first tab undoes its own. What the second tab did must stay
// (ADR 0052), and where the two never met, the first change must be gone.
import type { Note, Snapshot } from '../store/model.ts';
import { apply, invert, onlyMine, touched, type Mine, type Op } from '../store/ops.ts';
import { canonical, type Check } from './checks.ts';
import { randomChange, type ChangeSettings } from './changes.ts';
import type { Random, Range } from './random.ts';

export type PairSettings = ChangeSettings & { pairs: number; pairNotes: Range };

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Whether everything `op` changed on the way from `from` to `to` still holds in `now`. */
export function stands(op: Op, from: Snapshot, to: Snapshot, now: Snapshot): boolean {
  const { put, del, labels } = touched(op);
  const of = (s: Snapshot, id: string) => s.notes.find((n) => n.id === id);
  if ([...del].some((id) => of(now, id))) return false;
  for (const id of put) {
    const [old, mine, left] = [of(from, id), of(to, id), of(now, id)];
    if (!mine) continue;
    if (!left) return false;
    for (const key of Object.keys(mine) as (keyof Note)[]) {
      if (key === 'updatedAt' || same(old?.[key], mine[key])) continue;
      if (key !== 'labelIds') {
        if (!same(left[key], mine[key])) return false;
        continue;
      }
      const had = old?.labelIds ?? [];
      const lost = mine.labelIds.some((l) => !had.includes(l) && !left.labelIds.includes(l));
      if (lost || had.some((l) => !mine.labelIds.includes(l) && left.labelIds.includes(l))) return false;
    }
  }
  if (!labels) return true;
  const name = (s: Snapshot, id: string) => s.labels.find((l) => l.id === id)?.name;
  return [...from.labels, ...to.labels].every(({ id }) => name(from, id) === name(to, id) || name(now, id) === name(to, id));
}

const overlap = (a: Op, b: Op) => {
  const [x, y] = [touched(a), touched(b)];
  const ids = new Set([...x.put, ...x.del]);
  // A label and the notes that carry it belong together.
  return x.labels || y.labels || [...y.put, ...y.del].some((id) => ids.has(id));
};

export function* tabs(start: Snapshot, rnd: Random, s: PairSettings, mine: (op: Op, now: Snapshot) => Mine = onlyMine): Check {
  for (let n = 1; n <= s.pairs; n++) {
    // Few notes, so the two tabs often meet on one.
    const from = rnd.int({ min: 0, max: start.notes.length - 1 });
    const few: Snapshot = { ...start, notes: start.notes.slice(from, from + rnd.int(s.pairNotes)) };
    const change = (snapshot: Snapshot, nth: number) =>
      randomChange({ snapshot, rnd, n: nth, settings: { ...s, notes: { min: 1, max: s.notes.max }, onceEach: true }, engine: { apply, invert } });
    const first = change(few, 2 * n);
    const one = apply(few, first);
    const second = change(one, 2 * n + 1);
    const two = apply(one, second);
    const { op, kept } = mine(invert(first), two);
    const end = op ? apply(two, op) : two;
    if (!stands(second, one, two, end)) return { ok: false, key: 'tabsFailed', values: { n } };
    if (!overlap(first, second) && (kept > 0 || canonical(end) !== canonical(apply(few, second)))) return { ok: false, key: 'tabsStill', values: { n } };
    yield;
  }
  return { ok: true, key: 'tabsPassed', values: { pairs: s.pairs } };
}
