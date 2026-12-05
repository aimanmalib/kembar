import { describe, expect, it } from 'vitest';
import seedJson from '../src/data/seed.json';
import { checkSeed, materialize, reminderAt, type Seed } from '../src/data/seed.ts';
import { loadOrSeed, resetDemo } from '../src/store/seeding.ts';
import type { SeedTarget, Snapshot } from '../src/store/model.ts';

const seed = seedJson as Seed;
const now = new Date(2026, 11, 5, 14, 30);

const fixture: Seed = {
  labels: ['A', 'B'],
  notes: [
    { title: 'List', list: [['one', false], ['two', true]], labels: ['A'] },
    { title: 'Text', text: 'body', pinned: true, color: 'blue', reminder: { inDays: 1, time: '09:00' } },
  ],
};

function memoryTarget(start: Snapshot = { notes: [], labels: [] }): SeedTarget & { data: Snapshot } {
  const t = {
    data: start,
    isEmpty: async () => t.data.notes.length === 0 && t.data.labels.length === 0,
    read: async () => t.data,
    replaceAll: async (d: Snapshot) => {
      t.data = d;
    },
  };
  return t;
}

describe('seed.json', () => {
  it('passes the shape check and every note label exists', () => {
    expect(() => checkSeed(seed)).not.toThrow();
    const { notes, labels } = materialize(seed, now);
    expect(notes).toHaveLength(seed.notes.length);
    expect(labels).toHaveLength(seed.labels.length);
    const ids = new Set(labels.map((l) => l.id));
    for (const n of notes) for (const id of n.labelIds) expect(ids.has(id)).toBe(true);
  });
});

describe('checkSeed', () => {
  it('rejects a note with both or neither of text and list', () => {
    expect(() => checkSeed({ labels: [], notes: [{ title: 'x' }] })).toThrow(/exactly one/);
    expect(() => checkSeed({ labels: [], notes: [{ title: 'x', text: 'a', list: [] }] })).toThrow(/exactly one/);
  });
  it('rejects unknown labels, duplicate labels and bad reminder times', () => {
    expect(() => checkSeed({ labels: ['A'], notes: [{ title: 'x', text: '', labels: ['Z'] }] })).toThrow(/unknown label Z/);
    expect(() => checkSeed({ labels: ['A', 'A'], notes: [] })).toThrow(/duplicate/);
    expect(() =>
      checkSeed({ labels: [], notes: [{ title: 'x', text: '', reminder: { inDays: 1, time: '25:00' } }] }),
    ).toThrow(/reminder/);
  });
});

describe('materialize', () => {
  it('keeps seed order as newest first with stable ids', () => {
    const { notes, labels } = materialize(fixture, now);
    expect(notes.map((n) => n.id)).toEqual(['note-1', 'note-2']);
    expect(notes[0]!.createdAt > notes[1]!.createdAt).toBe(true);
    expect(labels).toEqual([
      { id: 'label-1', name: 'A' },
      { id: 'label-2', name: 'B' },
    ]);
    expect(notes[0]!.labelIds).toEqual(['label-1']);
    expect(notes[0]!.body).toEqual({
      kind: 'list',
      items: [
        { id: 'note-1-item-1', text: 'one', checked: false },
        { id: 'note-1-item-2', text: 'two', checked: true },
      ],
    });
    expect(notes[1]).toMatchObject({ pinned: true, color: 'blue', body: { kind: 'text', text: 'body' } });
    expect(notes[0]).toMatchObject({ pinned: false, color: 'default', reminder: null, archived: false, trashedAt: null });
  });

  it('resolves a relative reminder to local time on the next day', () => {
    const at = new Date(reminderAt(now, 1, '09:00'));
    expect([at.getFullYear(), at.getMonth(), at.getDate(), at.getHours(), at.getMinutes()]).toEqual([2026, 11, 6, 9, 0]);
    const iso = materialize(fixture, now).notes[1]!.reminder;
    expect(iso).toBe(at.toISOString());
  });
});

describe('seeding (K9)', () => {
  it('seeds an empty store', async () => {
    const t = memoryTarget();
    const out = await loadOrSeed(t, fixture, now);
    expect(out.seeded).toBe(true);
    expect(t.data.notes).toHaveLength(2);
  });

  it('leaves a store that already has data untouched', async () => {
    const own = { notes: [], labels: [{ id: 'x', name: 'Mine' }] };
    const t = memoryTarget(own);
    const out = await loadOrSeed(t, fixture, now);
    expect(out.seeded).toBe(false);
    expect(t.data).toBe(own);
  });

  it('reset demo replaces everything with a fresh seed', async () => {
    const t = memoryTarget({ notes: [], labels: [{ id: 'x', name: 'Mine' }] });
    await resetDemo(t, fixture, now);
    expect(t.data.labels.map((l) => l.name)).toEqual(['A', 'B']);
    expect(t.data.notes).toHaveLength(2);
  });
});
