// Label operations (W06). Pure: each returns the Op to dispatch, or null when
// the request changes nothing or is not allowed (empty or duplicate name).
import rules from '../data/rules.json';
import type { Label, Note, Snapshot } from './model.ts';
import { updateOp, type Op } from './ops.ts';

/** Trimmed, inner whitespace collapsed, cut to the configured length. */
export function cleanName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').slice(0, rules.labelMaxLength);
}

/** The label with this name, ignoring case. */
export function findByName(labels: Label[], name: string): Label | undefined {
  const key = cleanName(name).toLocaleLowerCase();
  return labels.find((l) => l.name.toLocaleLowerCase() === key);
}

export function createLabelOp(labels: Label[], name: string, id: string): Op | null {
  const clean = cleanName(name);
  if (!clean || findByName(labels, clean)) return null;
  return {
    type: 'labels',
    before: labels,
    after: [...labels, { id, name: clean }],
  };
}

export function renameLabelOp(labels: Label[], id: string, name: string): Op | null {
  const clean = cleanName(name);
  const current = labels.find((l) => l.id === id);
  if (!clean || !current || current.name === clean) return null;
  const clash = findByName(labels, clean);
  if (clash && clash.id !== id) return null;
  return {
    type: 'labels',
    before: labels,
    after: labels.map((l) => (l.id === id ? { ...l, name: clean } : l)),
  };
}

/** Removes the label and takes it off every note; the notes themselves stay. */
export function deleteLabelOp(snapshot: Snapshot, id: string): Op | null {
  if (!snapshot.labels.some((l) => l.id === id)) return null;
  const unlabel = snapshot.notes
    .filter((n) => n.labelIds.includes(id))
    .map((n) => updateOp(n, { labelIds: n.labelIds.filter((x) => x !== id) }))
    .filter((op): op is Op => op !== null);
  return {
    type: 'batch',
    ops: [
      ...unlabel,
      {
        type: 'labels',
        before: snapshot.labels,
        after: snapshot.labels.filter((l) => l.id !== id),
      },
    ],
  };
}

export function toggleLabelOp(note: Note, labelId: string): Op | null {
  const has = note.labelIds.includes(labelId);
  return updateOp(note, {
    labelIds: has ? note.labelIds.filter((x) => x !== labelId) : [...note.labelIds, labelId],
  });
}
