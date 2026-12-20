import { describe, expect, it } from 'vitest';
import { cleanName, createLabelOp, deleteLabelOp, renameLabelOp, toggleLabelOp } from '../src/store/labels.ts';
import { apply, invert } from '../src/store/ops.ts';
import { note } from './fixtures/notes.ts';

const labels = [
  { id: 'a', name: 'Work' },
  { id: 'b', name: 'Home' },
];

describe('label operations (W06)', () => {
  it('cleans names and refuses empty or duplicate (any case) names', () => {
    expect(cleanName('  two   words ')).toBe('two words');
    expect(createLabelOp(labels, '   ', 'x')).toBeNull();
    expect(createLabelOp(labels, 'work', 'x')).toBeNull();
    const op = createLabelOp(labels, ' Trips ', 'x');
    expect(apply({ notes: [], labels }, op!).labels.map((l) => l.name)).toEqual(['Work', 'Home', 'Trips']);
  });

  it('renames unless the new name belongs to another label; case-only renames are allowed', () => {
    expect(renameLabelOp(labels, 'a', 'home')).toBeNull();
    expect(renameLabelOp(labels, 'a', 'Work')).toBeNull();
    const op = renameLabelOp(labels, 'a', 'WORK');
    expect(apply({ notes: [], labels }, op!).labels[0]).toEqual({ id: 'a', name: 'WORK' });
  });

  it('delete removes the label from every note but keeps the notes, and inverts exactly', () => {
    const snap = { notes: [note('n1', { labelIds: ['a', 'b'] }), note('n2', { labelIds: ['b'] })], labels };
    const op = deleteLabelOp(snap, 'a')!;
    const after = apply(snap, op);
    expect(after.labels.map((l) => l.id)).toEqual(['b']);
    expect(after.notes.map((n) => n.labelIds)).toEqual([['b'], ['b']]);
    expect(apply(after, invert(op))).toEqual(snap);
  });

  it('toggles a label on and off a note', () => {
    const n = note('n1', { labelIds: ['a'] });
    const off = apply({ notes: [n], labels }, toggleLabelOp(n, 'a')!).notes[0]!;
    expect(off.labelIds).toEqual([]);
    expect(apply({ notes: [off], labels }, toggleLabelOp(off, 'b')!).notes[0]!.labelIds).toEqual(['b']);
  });
});
