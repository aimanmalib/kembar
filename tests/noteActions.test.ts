// The one place for pin, archive and Trash (ADR 0051): which notes it changes
// and what the toast says.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ui from '../src/data/ui.json';
import type { Note } from '../src/store/model.ts';

const store = vi.hoisted(() => ({
  snapshot: { notes: [] as unknown[], labels: [] },
  patchMany: vi.fn(() => Promise.resolve()),
  trashMany: vi.fn(() => Promise.resolve()),
  togglePinMany: vi.fn(() => Promise.resolve()),
}));
vi.mock('../src/store/useNotes.ts', () => ({ actions: () => store }));

const { archiveNotes, onSelection, trashNotes } = await import('../src/notes/noteActions.ts');
const { selection } = await import('../src/store/selection.ts');
const { toastStore } = await import('../src/store/toast.ts');

const note = (id: string, over: Partial<Note> = {}) => ({ id, archived: false, pinned: false, trashedAt: null, ...over }) as Note;
const GONE = '2026-12-01T00:00:00.000Z';
const toast = () => toastStore.getState().toast?.text;

beforeEach(() => {
  vi.clearAllMocks();
  toastStore.getState().hide();
  selection().clear();
});

describe('note actions', () => {
  it('archives when any note is not archived, and unarchives when all are', async () => {
    await archiveNotes([note('a', { archived: true }), note('b')]);
    expect(store.patchMany).toHaveBeenLastCalledWith(['a', 'b'], { archived: true, pinned: false });
    expect(toast()).toBe(ui.toast.archivedMany.replace('{n}', '2'));
    await archiveNotes([note('a', { archived: true })]);
    expect(store.patchMany).toHaveBeenLastCalledWith(['a'], { archived: false, pinned: false });
    expect(toast()).toBe(ui.toast.unarchived);
  });

  it('leaves a selected note alone that another tab moved to Trash or deleted', () => {
    store.snapshot.notes = [note('a'), note('b', { trashedAt: GONE })];
    for (const act of ['trash', 'archive', 'pin'] as const) {
      selection().set(['a', 'b', 'deleted']);
      onSelection[act]();
    }
    expect(store.trashMany).toHaveBeenCalledWith(['a']);
    expect(store.patchMany).toHaveBeenCalledWith(['a'], { archived: true, pinned: false });
    expect(store.togglePinMany).toHaveBeenCalledWith(['a']);
    expect(toast()).toBe(ui.toast.archived);
  });

  it('says and does nothing when every note given is in Trash', async () => {
    await archiveNotes([note('a', { trashedAt: GONE })]);
    await trashNotes([note('a', { trashedAt: GONE })]);
    expect(store.patchMany).not.toHaveBeenCalled();
    expect(store.trashMany).not.toHaveBeenCalled();
    expect(toast()).toBeUndefined();
  });
});
