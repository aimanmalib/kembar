// What an operation still means to the notes that are in storage, which another
// tab may have changed a moment ago (ADR 0056). Storage calls this inside the
// transaction that writes, so nothing can come between the read and the write.
import type { Snapshot } from './model.ts';
import { apply, myLabelIds, nameTaken, same, type NotePatch, type Op } from './ops.ts';

function updateOnStored(op: Extract<Op, { type: 'update' }>, { notes, labels }: Snapshot): Op | null {
  const note = notes.find((n) => n.id === op.id);
  if (!note) return null;
  const before: NotePatch = {};
  for (const key of Object.keys(op.after) as (keyof NotePatch)[]) Object.assign(before, { [key]: note[key] });
  if (!op.after.labelIds) return { ...op, before };
  const { ids } = myLabelIds(note, op.before.labelIds ?? [], op.after.labelIds, labels);
  return { ...op, before, after: { ...op.after, labelIds: ids } };
}

function labelsOnStored(op: Extract<Op, { type: 'labels' }>, { labels: stored }: Snapshot): Op | null {
  let next = stored;
  for (const old of op.before) {
    const target = op.after.find((l) => l.id === old.id);
    if (!target) next = next.filter((l) => l.id !== old.id);
    else if (target.name !== old.name && !nameTaken(next, target.name, old.id)) next = next.map((l) => (l.id === old.id ? target : l));
  }
  op.after.forEach((label, at) => {
    const known = op.before.some((l) => l.id === label.id) || next.some((l) => l.id === label.id);
    if (!known && !nameTaken(next, label.name, label.id)) next = [...next.slice(0, at), label, ...next.slice(at)];
  });
  return same(stored, next) ? null : { type: 'labels', before: stored, after: next };
}

/**
 * `op` as it applies to `stored`: only the fields it changed, and of a label
 * list only the labels it added, renamed or removed. Null when nothing is left,
 * as with a change to a note that is gone. Without another tab it is `op` itself.
 */
export function onStored(op: Op, stored: Snapshot): Op | null {
  switch (op.type) {
    case 'create':
      return op;
    case 'update':
      return updateOnStored(op, stored);
    case 'labels':
      return labelsOnStored(op, stored);
    case 'delete': {
      const note = stored.notes.find((n) => n.id === op.note.id);
      return note ? { type: 'delete', note } : null;
    }
    case 'batch': {
      const ops: Op[] = [];
      let now = stored;
      for (const part of op.ops) {
        const left = onStored(part, now);
        if (!left) continue;
        ops.push(left);
        now = apply(now, left);
      }
      return ops.length ? { type: 'batch', ops } : null;
    }
  }
}
