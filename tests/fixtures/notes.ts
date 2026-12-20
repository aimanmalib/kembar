// Frozen fixture notes for store tests (not the owner's seed data).
import type { Note } from '../../src/store/model.ts';

export const note = (id: string, over: Partial<Note> = {}): Note => ({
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
