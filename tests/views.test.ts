import { describe, expect, it } from 'vitest';
import { notesFor, sectionsFor } from '../src/notes/views.ts';
import type { Label, Note } from '../src/store/model.ts';

const labels: Label[] = [{ id: 'l1', name: 'Work' }];
const note = (id: string, over: Partial<Note> = {}): Note => ({
  id,
  title: id,
  body: { kind: 'text', text: '' },
  pinned: false,
  archived: false,
  trashedAt: null,
  color: 'default',
  labelIds: [],
  reminder: null,
  order: 0,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  ...over,
});
const notes = [
  note('plain'),
  note('pinned', { pinned: true, labelIds: ['l1'] }),
  note('archived', { archived: true, labelIds: ['l1'] }),
  note('trashed', { trashedAt: '2026-01-02T00:00:00.000Z', reminder: '2026-01-03T00:00:00.000Z' }),
  note('reminded', { reminder: '2026-01-03T00:00:00.000Z' }),
];
const ids = (ns: Note[]) => ns.map((n) => n.id);

describe('notesFor', () => {
  it('home shows live notes that are not archived', () => {
    expect(ids(notesFor({ kind: 'notes' }, notes, labels))).toEqual(['plain', 'pinned', 'reminded']);
  });
  it('reminders, archive and trash each show their own notes', () => {
    expect(ids(notesFor({ kind: 'reminders' }, notes, labels))).toEqual(['reminded']);
    expect(ids(notesFor({ kind: 'archive' }, notes, labels))).toEqual(['archived']);
    expect(ids(notesFor({ kind: 'trash' }, notes, labels))).toEqual(['trashed']);
  });
  it('a label view shows live notes with that label, archived included, and nothing for an unknown label', () => {
    expect(ids(notesFor({ kind: 'label', name: 'Work' }, notes, labels))).toEqual(['pinned', 'archived']);
    expect(notesFor({ kind: 'label', name: 'Nope' }, notes, labels)).toEqual([]);
  });
});

describe('sectionsFor', () => {
  it('splits pinned notes out on Notes and label views only', () => {
    const home = sectionsFor({ kind: 'notes' }, notes.slice(0, 2));
    expect(ids(home.pinned)).toEqual(['pinned']);
    expect(ids(home.others)).toEqual(['plain']);
    const archive = sectionsFor({ kind: 'archive' }, notes.slice(0, 2));
    expect(archive.pinned).toEqual([]);
    expect(ids(archive.others)).toEqual(['plain', 'pinned']);
  });
});
