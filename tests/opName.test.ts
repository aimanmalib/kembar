import { describe, expect, it } from 'vitest';
import { patchManyOp } from '../src/store/bulk.ts';
import type { NotePatch, Op } from '../src/store/ops.ts';
import { updateOp } from '../src/store/ops.ts';
import { opName } from '../src/store/opName.ts';
import { note } from './fixtures/notes.ts';

const when = '2026-02-01T10:00:00.000Z';
const from = (over: Parameters<typeof note>[1], patch: NotePatch) => opName(updateOp(note('a', over), patch)!);

describe('the name of an operation', () => {
  it('says archive or trash even when the note is unpinned with it', () => {
    expect(from({ pinned: true }, { archived: true, pinned: false })).toBe('archive');
    expect(from({ pinned: true }, { trashedAt: when, pinned: false })).toBe('trash');
    expect(from({ archived: true }, { archived: false })).toBe('unarchive');
    expect(from({ trashedAt: when }, { trashedAt: null })).toBe('restore');
  });

  it('tells the other changes apart', () => {
    expect(from({}, { title: 'New', updatedAt: when })).toBe('edit');
    expect(from({}, { pinned: true })).toBe('pin');
    expect(from({ pinned: true }, { pinned: false })).toBe('unpin');
    expect(from({}, { color: 'red' })).toBe('color');
    expect(from({}, { labelIds: ['l'] })).toBe('labels');
    expect(from({}, { reminder: when })).toBe('reminder');
    expect(from({}, { order: 1 })).toBe('move');
    expect(opName({ type: 'create', note: note('a') })).toBe('create');
    expect(opName({ type: 'labels', before: [], after: [] })).toBe('labels');
  });

  it('names a batch by what its parts share', () => {
    expect(opName(patchManyOp([note('a'), note('b', { pinned: true })], () => ({ archived: true, pinned: false }))!)).toBe('archive');
    const mixed: Op = { type: 'batch', ops: [{ type: 'create', note: note('a') }, { type: 'delete', note: note('b') }] };
    expect(opName(mixed)).toBe('other');
  });
});
