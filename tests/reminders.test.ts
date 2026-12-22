// Repeating reminders (W12, H05): when the next one is due, the chip text, and
// that setting, clearing, copying and undoing carry the repeat along.
import { describe, expect, it } from 'vitest';
import config from '../src/data/reminders.json';
import { copyNote } from '../src/store/bulk.ts';
import { memoryStorage } from '../src/store/memory.ts';
import type { Repeat } from '../src/store/model.ts';
import { createNotesStore } from '../src/store/notesStore.ts';
import { chipText, dueAt, isPast, reminderOf } from '../src/store/reminders.ts';
import { note } from './fixtures/notes.ts';

const local = (y: number, m: number, d: number, h = 8, min = 0) => new Date(y, m - 1, d, h, min);
const due = (start: Date, repeat: Repeat | undefined, now: Date) => dueAt({ at: start.toISOString(), repeat }, now);

describe('dueAt', () => {
  it('keeps the first time until it passes, and for ever without a repeat', () => {
    const start = local(2026, 2, 4);
    expect(due(start, 'daily', local(2026, 2, 1))).toEqual(start);
    expect(due(start, undefined, local(2026, 3, 1))).toEqual(start);
  });

  it.each<[Repeat, Date, Date]>([
    ['daily', local(2026, 2, 10, 9), local(2026, 2, 11)],
    ['daily', local(2026, 2, 10, 7), local(2026, 2, 10)],
    ['weekly', local(2026, 2, 12), local(2026, 2, 18)],
    ['monthly', local(2026, 5, 4, 7), local(2026, 5, 4)],
    ['monthly', local(2026, 12, 20), local(2027, 1, 4)],
    ['yearly', local(2028, 2, 4, 9), local(2029, 2, 4)],
  ])('%s: the first repeat after now', (repeat, now, next) => {
    expect(due(local(2026, 2, 4), repeat, now)).toEqual(next);
  });

  it('is strictly later than now at the exact moment it falls due', () => {
    expect(due(local(2026, 2, 4), 'daily', local(2026, 2, 6))).toEqual(local(2026, 2, 7));
  });

  it('uses the last day of a short month, then returns to the first day chosen', () => {
    const start = local(2026, 1, 31);
    expect(due(start, 'monthly', local(2026, 2, 1))).toEqual(local(2026, 2, 28));
    expect(due(start, 'monthly', local(2026, 3, 1))).toEqual(local(2026, 3, 31));
    expect(due(local(2028, 2, 29), 'yearly', local(2028, 3, 1))).toEqual(local(2029, 2, 28));
  });

  it('knows every repeat in the data file', () => {
    const start = local(2026, 2, 4);
    const now = local(2026, 2, 5);
    for (const r of config.repeats) expect(due(start, r.id as Repeat, now).getTime(), r.id).toBeGreaterThan(now.getTime());
  });
});

describe('the chip', () => {
  const now = local(2026, 2, 10, 9);
  const at = local(2026, 2, 4).toISOString();

  it('shows the next time and how often, and is never past', () => {
    expect(chipText({ at, repeat: 'daily' }, now)).toMatch(/^Tomorrow, .*, daily$/);
    expect(isPast({ at, repeat: 'daily' }, now)).toBe(false);
    expect(isPast({ at }, now)).toBe(true);
  });
});

describe('storing the repeat', () => {
  const at = '2026-03-01T08:00:00.000Z';

  async function ready() {
    const store = createNotesStore({
      open: async () => memoryStorage(),
      memory: () => memoryStorage(),
      channel: null,
      seed: { labels: [], notes: [{ title: 'A', text: 'a' }] },
      now: () => new Date('2026-02-01T10:00:00.000Z'),
    });
    await store.getState().init();
    const id = store.getState().snapshot!.notes[0]!.id;
    return { store, id, reminder: () => reminderOf(store.getState().snapshot!.notes.find((n) => n.id === id)!) };
  }

  it('sets, replaces and clears it in one undo step each', async () => {
    const { store, id, reminder } = await ready();
    await store.getState().setReminder([id], { at, repeat: 'weekly' });
    expect(reminder()).toEqual({ at, repeat: 'weekly' });
    await store.getState().setReminder([id], { at });
    expect(reminder()?.repeat).toBeUndefined();
    await store.getState().undo();
    expect(reminder()).toEqual({ at, repeat: 'weekly' });
    await store.getState().setReminder([id], null);
    expect(store.getState().snapshot!.notes[0]).toMatchObject({ reminder: null, repeat: undefined });
    await store.getState().undo();
    expect(reminder()).toEqual({ at, repeat: 'weekly' });
  });

  it('goes into a new note and stays out of a copy', async () => {
    const { store } = await ready();
    const id = await store.getState().create({ title: 'B', body: { kind: 'text', text: '' }, reminder: { at, repeat: 'yearly' } });
    expect(store.getState().snapshot!.notes.find((n) => n.id === id)).toMatchObject({ reminder: at, repeat: 'yearly' });
    const copy = copyNote(note('n', { reminder: at, repeat: 'daily' }), 'c', at, () => 'i', 1);
    expect(copy).toMatchObject({ reminder: null, repeat: undefined });
  });
});
