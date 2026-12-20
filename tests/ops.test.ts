import { describe, expect, it } from 'vitest';
import type { Snapshot } from '../src/store/model.ts';
import { apply, expiredTrash, invert, isEmptyNote, touched, updateOp, type Op } from '../src/store/ops.ts';
import { note } from './fixtures/notes.ts';

const base: Snapshot = { notes: [note('a'), note('b', { pinned: true })], labels: [] };

describe('operation log', () => {
  it('applies create, update, delete and batch without mutating the input', () => {
    const frozen = JSON.stringify(base);
    const created = apply(base, { type: 'create', note: note('c') });
    expect(created.notes.map((n) => n.id)).toEqual(['c', 'a', 'b']);
    const updated = apply(created, { type: 'update', id: 'a', before: { color: 'default' }, after: { color: 'red' } });
    expect(updated.notes.find((n) => n.id === 'a')?.color).toBe('red');
    const batch: Op = { type: 'batch', ops: [{ type: 'delete', note: note('a') }, { type: 'delete', note: note('b') }] };
    expect(apply(updated, batch).notes.map((n) => n.id)).toEqual(['c']);
    expect(JSON.stringify(base)).toBe(frozen);
  });

  it('inverting any operation restores the snapshot', () => {
    const ops: Op[] = [
      { type: 'create', note: note('c') },
      updateOp(base.notes[1]!, { pinned: false, color: 'blue' })!,
      { type: 'delete', note: base.notes[0]! },
      { type: 'batch', ops: [{ type: 'delete', note: base.notes[0]! }, { type: 'delete', note: base.notes[1]! }] },
    ];
    for (const op of ops) {
      const back = apply(apply(base, op), invert(op));
      expect([...back.notes].sort((x, y) => x.id.localeCompare(y.id))).toEqual(base.notes);
    }
  });

  it('updateOp records only changed fields and returns null for no change', () => {
    const op = updateOp(base.notes[0]!, { pinned: false, color: 'teal' });
    expect(op).toEqual({ type: 'update', id: 'a', before: { color: 'default' }, after: { color: 'teal' } });
    expect(updateOp(base.notes[0]!, { pinned: false })).toBeNull();
  });

  it('touched lists the notes to write and delete, last operation wins', () => {
    const op: Op = { type: 'batch', ops: [{ type: 'create', note: note('x') }, { type: 'delete', note: note('x') }, updateOp(note('y'), { color: 'red' })!] };
    const t = touched(op);
    expect([...t.put]).toEqual(['y']);
    expect([...t.del]).toEqual(['x']);
  });

  it('expiredTrash deletes notes trashed at least the configured days ago', () => {
    const now = new Date('2026-01-10T00:00:00.000Z');
    const notes = [
      note('old', { trashedAt: '2026-01-03T00:00:00.000Z' }),
      note('recent', { trashedAt: '2026-01-04T00:00:01.000Z' }),
      note('live'),
    ];
    const op = expiredTrash(notes, now, 7);
    expect(op && op.type === 'batch' && op.ops.map((o) => (o.type === 'delete' ? o.note.id : ''))).toEqual(['old']);
    expect(expiredTrash([note('live')], now, 7)).toBeNull();
  });

  it('a note with no title and only blank text or blank items is empty', () => {
    expect(isEmptyNote({ title: ' ', body: { kind: 'text', text: '\n ' } })).toBe(true);
    expect(isEmptyNote({ title: '', body: { kind: 'list', items: [{ id: 'i', text: ' ', checked: false }] } })).toBe(true);
    expect(isEmptyNote({ title: '', body: { kind: 'list', items: [{ id: 'i', text: 'Milk', checked: false }] } })).toBe(false);
    expect(isEmptyNote({ title: 'T', body: { kind: 'text', text: '' } })).toBe(false);
  });
});
