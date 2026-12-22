import { describe, expect, it } from 'vitest';
import type { Seed } from '../src/data/seed.ts';
import { copyNote, labelState, listToText, patchManyOp, pinTarget, textToList, toggledBody, toggleLabelManyOp } from '../src/store/bulk.ts';
import { memoryStorage } from '../src/store/memory.ts';
import { createNotesStore } from '../src/store/notesStore.ts';
import { chipText, fromInputs, isPast, pickDefault, presets, toInputs } from '../src/store/reminders.ts';
import { note } from './fixtures/notes.ts';

const counter = (prefix: string) => {
  let n = 0;
  return () => `${prefix}-${++n}`;
};

describe('bulk op builders (W11, W15)', () => {
  it('patches many notes as one batch and skips notes that do not change', () => {
    const op = patchManyOp([note('a'), note('b', { archived: true }), note('c')], () => ({ archived: true }));
    expect(op?.type).toBe('batch');
    expect(op?.type === 'batch' && op.ops.map((o) => (o.type === 'update' ? o.id : ''))).toEqual(['a', 'c']);
    expect(patchManyOp([note('a', { archived: true })], () => ({ archived: true }))).toBeNull();
    expect(patchManyOp([note('a')], () => ({ archived: true }))?.type).toBe('update');
  });

  it('labels every note when some lack the label, else takes it off all', () => {
    const some = [note('a', { labelIds: ['l1'] }), note('b', { labelIds: ['l2'] })];
    expect([labelState(some, 'l1'), labelState(some, 'l3')]).toEqual(['mixed', false]);
    expect(toggleLabelManyOp(some, 'l1')).toMatchObject({ type: 'update', id: 'b', after: { labelIds: ['l2', 'l1'] } });
    const all = [note('a', { labelIds: ['l1'] }), note('b', { labelIds: ['l2', 'l1'] })];
    expect(labelState(all, 'l1')).toBe(true);
    expect(toggleLabelManyOp(all, 'l1')).toMatchObject({
      type: 'batch',
      ops: [{ after: { labelIds: [] } }, { after: { labelIds: ['l2'] } }],
    });
  });

  it('pins all when any is unpinned, else unpins', () => {
    expect(pinTarget([note('a', { pinned: true }), note('b')])).toBe(true);
    expect(pinTarget([note('a', { pinned: true })])).toBe(false);
  });

  it('copies content, colour and labels with new ids, unpinned and without reminder', () => {
    const src = note('a', {
      pinned: true,
      archived: true,
      color: 'teal',
      labelIds: ['l1'],
      reminder: '2026-03-01T08:00:00.000Z',
      body: { kind: 'list', items: [{ id: 'i1', text: 'x', checked: true }] },
    });
    const c = copyNote(src, 'copy', '2026-02-01T00:00:00.000Z', counter('item'), 7);
    expect(c).toMatchObject({ id: 'copy', title: 'a', color: 'teal', labelIds: ['l1'], pinned: false, archived: false, reminder: null });
    expect(c.body).toEqual({ kind: 'list', items: [{ id: 'item-1', text: 'x', checked: true }] });
    expect(c.labelIds).not.toBe(src.labelIds);
    expect(c.createdAt).toBe('2026-02-01T00:00:00.000Z');
  });

  it('turns text lines into items and back (show / hide checkboxes)', () => {
    expect(textToList('milk\n\n  eggs \n', counter('i'))).toEqual([
      { id: 'i-1', text: 'milk', checked: false },
      { id: 'i-2', text: 'eggs', checked: false },
    ]);
    expect(
      listToText([
        { id: '1', text: 'milk', checked: true },
        { id: '2', text: ' ', checked: false },
        { id: '3', text: 'eggs', checked: false },
      ]),
    ).toBe('milk\neggs');
    expect(toggledBody({ kind: 'text', text: 'a' }, 'text', counter('i'))).toBeNull();
    expect(toggledBody({ kind: 'list', items: [{ id: '1', text: 'a', checked: false }] }, 'text', counter('i'))).toEqual({
      kind: 'text',
      text: 'a',
    });
  });
});

describe('reminder times (W12)', () => {
  // Local-time fixtures: a Wednesday morning and a Wednesday late evening.
  const morning = new Date(2026, 1, 4, 9, 30);
  const evening = new Date(2026, 1, 4, 21, 0);

  it('resolves presets in local time and drops the ones already past', () => {
    const p = presets(morning);
    expect(p.map((x) => x.id)).toEqual(['laterToday', 'tomorrow', 'nextWeek']);
    expect(p[0]!.at).toEqual(new Date(2026, 1, 4, 20, 0));
    expect(p[1]!.at).toEqual(new Date(2026, 1, 5, 8, 0));
    expect(p[2]!.at.getDay()).toBe(1);
    expect(p[2]!.at > morning).toBe(true);
    expect(presets(evening).map((x) => x.id)).toEqual(['tomorrow', 'nextWeek']);
  });

  it('round-trips date and time inputs and rejects malformed ones', () => {
    const at = new Date(2026, 11, 28, 7, 5);
    const { date, time } = toInputs(at);
    expect([date, time]).toEqual(['2026-12-28', '07:05']);
    expect(fromInputs(date, time)).toEqual(at);
    expect(fromInputs('', '07:05')).toBeNull();
    expect(fromInputs('2026-12-28', '7pm')).toBeNull();
    expect(pickDefault(morning)).toEqual(new Date(2026, 1, 5, 8, 0));
  });

  it('labels chips relative to today and marks past reminders', () => {
    expect(chipText({ at: new Date(2026, 1, 4, 20, 0).toISOString() }, morning)).toMatch(/^Today, /);
    expect(chipText({ at: new Date(2026, 1, 5, 8, 0).toISOString() }, morning)).toMatch(/^Tomorrow, /);
    expect(chipText({ at: new Date(2026, 1, 9, 8, 0).toISOString() }, morning)).not.toMatch(/^(Today|Tomorrow)/);
    expect(isPast({ at: new Date(2026, 1, 4, 9, 0).toISOString() }, morning)).toBe(true);
    expect(isPast({ at: new Date(2026, 1, 4, 10, 0).toISOString() }, morning)).toBe(false);
  });
});

describe('notes store bulk actions', () => {
  const seed: Seed = {
    labels: [],
    notes: [
      { title: 'A', text: 'one\ntwo' },
      { title: 'B', text: 'b' },
      { title: 'C', text: 'c' },
    ],
  };

  async function ready() {
    const s = createNotesStore({
      open: async () => memoryStorage(),
      memory: () => memoryStorage(),
      channel: null,
      seed,
      now: () => new Date('2026-02-01T10:00:00.000Z'),
      newId: counter('new'),
      newItemId: counter('item'),
    });
    await s.getState().init();
    const ids = s.getState().snapshot!.notes.map((n) => n.id);
    return { s, ids, get: (id: string) => s.getState().snapshot!.notes.find((n) => n.id === id) };
  }

  it('creates a note from a full composer draft; archiving it is its own undo step', async () => {
    const { s, get } = await ready();
    const reminder = '2026-02-02T08:00:00.000Z';
    const draft = { title: 'T', body: { kind: 'text' as const, text: '' }, color: 'teal', labelIds: ['l1'], reminder: { at: reminder }, archived: true };
    const done = s.getState().create(draft);
    expect(get('new-1')?.archived).toBe(true); // never on screen as an unarchived note
    expect(await done).toBe('new-1');
    await s.getState().undo();
    expect(get('new-1')).toMatchObject({ color: 'teal', labelIds: ['l1'], reminder, archived: false });
    expect(await s.getState().create({ ...draft, title: ' ' })).toBeNull();
  });

  it('archives many notes in one undo step', async () => {
    const { s, ids, get } = await ready();
    await s.getState().patchMany(ids.slice(0, 2), { archived: true, pinned: false });
    expect(ids.map((id) => get(id)!.archived)).toEqual([true, true, false]);
    expect(s.getState().history.undo).toHaveLength(1);
    await s.getState().undo();
    expect(ids.every((id) => !get(id)!.archived)).toBe(true);
  });

  it('pins, trashes and sets reminders on many notes', async () => {
    const { s, ids, get } = await ready();
    await s.getState().togglePinMany(ids);
    expect(ids.every((id) => get(id)!.pinned)).toBe(true);
    await s.getState().togglePinMany(ids);
    expect(ids.every((id) => !get(id)!.pinned)).toBe(true);
    await s.getState().setReminder(ids.slice(1), { at: '2026-02-02T08:00:00.000Z' });
    expect(ids.map((id) => get(id)!.reminder)).toEqual([null, '2026-02-02T08:00:00.000Z', '2026-02-02T08:00:00.000Z']);
    await s.getState().setReminder([ids[1]!], null);
    expect(get(ids[1]!)!.reminder).toBeNull();
    await s.getState().trashMany(ids.slice(0, 2));
    expect(ids.map((id) => get(id)!.trashedAt !== null)).toEqual([true, true, false]);
  });

  it('copies notes as new notes and undoes the copy in one step', async () => {
    const { s, ids, get } = await ready();
    const copies = await s.getState().copyMany(ids.slice(0, 2));
    expect(copies).toEqual(['new-1', 'new-2']);
    expect(get('new-1')!.title).toBe(get(ids[0]!)!.title);
    expect(s.getState().snapshot!.notes).toHaveLength(5);
    await s.getState().undo();
    expect(s.getState().snapshot!.notes).toHaveLength(3);
  });

  it('shows and hides checkboxes, moving the Edited time', async () => {
    const { s, ids, get } = await ready();
    const id = ids.find((x) => get(x)!.title === 'A')!;
    await s.getState().setBodyKind(id, 'list');
    expect(get(id)!.body).toEqual({
      kind: 'list',
      items: [
        { id: 'item-1', text: 'one', checked: false },
        { id: 'item-2', text: 'two', checked: false },
      ],
    });
    expect(get(id)!.updatedAt).toBe('2026-02-01T10:00:00.000Z');
    await s.getState().setBodyKind(id, 'text');
    expect(get(id)!.body).toEqual({ kind: 'text', text: 'one\ntwo' });
  });
});
