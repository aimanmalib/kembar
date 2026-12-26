import { describe, expect, it } from 'vitest';
import type { Seed } from '../src/data/seed.ts';
import { memoryStorage } from '../src/store/memory.ts';
import { createNotesStore, type SyncChannel } from '../src/store/notesStore.ts';
import { apply, invert } from '../src/store/ops.ts';
import { byPosition, legacyOrder, moveOp, topOrder, withOrder } from '../src/store/order.ts';
import { notesFor } from '../src/notes/views.ts';
import { note } from './fixtures/notes.ts';

const ids = (ns: { id: string }[]) => ns.map((n) => n.id);
const sorted = (ns: ReturnType<typeof note>[]) => [...ns].sort(byPosition);

describe('note order (M09)', () => {
  it('fills a missing order from the creation time, keeping a stored one', () => {
    const { order: _drop, ...old } = note('a', { createdAt: '2026-01-02T00:00:00.000Z' });
    expect(withOrder(old).order).toBe(Date.parse('2026-01-02T00:00:00.000Z'));
    expect(withOrder(note('b', { order: 5 })).order).toBe(5);
    expect(legacyOrder({ createdAt: 'not a date' })).toBe(0);
  });

  it('shows the highest order first, ties newest first', () => {
    const ns = [
      note('low', { order: 1 }),
      note('high', { order: 9 }),
      note('tie-old', { order: 5, createdAt: '2026-01-01T00:00:00.000Z' }),
      note('tie-new', { order: 5, createdAt: '2026-01-03T00:00:00.000Z' }),
    ];
    expect(ids(sorted(ns))).toEqual(['high', 'tie-new', 'tie-old', 'low']);
  });

  it('puts a new note above every other one', () => {
    expect(topOrder([{ order: 10 }, { order: 3 }], '1970-01-01T00:00:00.000Z')).toBe(11);
    expect(topOrder([], '2026-01-01T00:00:00.000Z')).toBe(Date.parse('2026-01-01T00:00:00.000Z'));
  });

  it('moves a note down and up within its section, and the inverse undoes it', () => {
    const section = [note('a', { order: 30 }), note('b', { order: 20 }), note('c', { order: 10 })];
    const snap = { notes: [...section, note('elsewhere', { order: 15, archived: true })], labels: [] };
    const down = moveOp(section, 'a', 2)!;
    const after = apply(snap, down);
    expect(ids(notesFor({ kind: 'notes' }, after.notes, []))).toEqual(['b', 'c', 'a']);
    // Notes outside the section keep their order.
    expect(after.notes.find((n) => n.id === 'elsewhere')?.order).toBe(15);
    expect(ids(notesFor({ kind: 'notes' }, apply(after, invert(down)).notes, []))).toEqual(['a', 'b', 'c']);
    const up = moveOp(section, 'c', 1)!;
    expect(ids(notesFor({ kind: 'notes' }, apply(snap, up).notes, []))).toEqual(['a', 'c', 'b']);
  });

  it('still moves notes whose orders are equal', () => {
    const section = [note('a', { order: 5 }), note('b', { order: 5 })];
    const moved = apply({ notes: section, labels: [] }, moveOp(section, 'a', 1)!);
    expect(ids(notesFor({ kind: 'notes' }, moved.notes, []))).toEqual(['b', 'a']);
  });

  it('returns null for a move that changes nothing or is out of range', () => {
    const section = [note('a', { order: 2 }), note('b', { order: 1 })];
    expect(moveOp(section, 'b', 1)).toBeNull();
    expect(moveOp(section, 'a', 2)).toBeNull();
    expect(moveOp(section, 'gone', 0)).toBeNull();
  });
});

describe('notes store moves', () => {
  const seed: Seed = {
    labels: [],
    notes: [
      { title: 'One', text: '1' },
      { title: 'Two', text: '2' },
      { title: 'Three', text: '3' },
    ],
  };

  function pair(): [SyncChannel, SyncChannel] {
    const ls: [((e: { data: unknown }) => void)[], ((e: { data: unknown }) => void)[]] = [[], []];
    const make = (me: 0 | 1): SyncChannel => ({
      postMessage: (data) => ls[me === 0 ? 1 : 0].forEach((fn) => fn({ data })),
      addEventListener: (_t, fn) => void ls[me].push(fn),
      close: () => undefined,
    });
    return [make(0), make(1)];
  }

  const make = (storage: ReturnType<typeof memoryStorage>, channel: SyncChannel | null = null) =>
    createNotesStore({ open: async () => storage, memory: memoryStorage, channel, seed, now: () => new Date('2026-02-01T10:00:00.000Z') });

  const shown = (s: ReturnType<typeof make>) => notesFor({ kind: 'notes' }, s.getState().snapshot!.notes, []).map((n) => n.title);

  it('stores a move as one undo step, keeps it after a reload and shows it in another tab', async () => {
    const storage = memoryStorage();
    const [c1, c2] = pair();
    const a = make(storage, c1);
    const b = make(storage, c2);
    await a.getState().init();
    await b.getState().init();
    expect(shown(a)).toEqual(['One', 'Two', 'Three']);
    const section = notesFor({ kind: 'notes' }, a.getState().snapshot!.notes, []).map((n) => n.id);
    await a.getState().move(section, section[0]!, 2);
    await a.getState().flushed();
    expect(shown(a)).toEqual(['Two', 'Three', 'One']);
    await b.getState().flushed();
    await b.getState().refresh();
    expect(shown(b)).toEqual(['Two', 'Three', 'One']);
    const reloaded = make(storage);
    await reloaded.getState().init();
    expect(shown(reloaded)).toEqual(['Two', 'Three', 'One']);
    expect(await a.getState().undo()).toBe(true);
    expect(shown(a)).toEqual(['One', 'Two', 'Three']);
  });

  it('places a new note and copies on top of moved notes', async () => {
    const s = make(memoryStorage());
    await s.getState().init();
    const section = notesFor({ kind: 'notes' }, s.getState().snapshot!.notes, []).map((n) => n.id);
    await s.getState().move(section, section[2]!, 0);
    await s.getState().create({ title: 'New', body: { kind: 'text', text: 'n' } });
    expect(shown(s)).toEqual(['New', 'Three', 'One', 'Two']);
    const [one, two] = ['One', 'Two'].map((t) => s.getState().snapshot!.notes.find((n) => n.title === t)!.id);
    await s.getState().copyMany([one!, two!]);
    expect(shown(s).slice(0, 3)).toEqual(['One', 'Two', 'New']);
  });
});
