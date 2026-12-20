import { describe, expect, it } from 'vitest';
import { facets, isActive, readQuery, search, writeQuery, emptyQuery } from '../src/notes/search.ts';
import { note } from './fixtures/notes.ts';

const labels = [
  { id: 'a', name: 'Work' },
  { id: 'b', name: 'Unused' },
];
const notes = [
  note('t', { title: 'Groceries', body: { kind: 'text', text: 'Milk and bread' }, color: 'red', labelIds: ['a'] }),
  note('l', { title: 'Packing', body: { kind: 'list', items: [{ id: 'i', text: 'Passport', checked: false }] }, archived: true }),
  note('r', { title: 'Call', reminder: '2026-01-02T09:00:00.000Z' }),
  note('x', { title: 'Milk in trash', trashedAt: '2026-01-01T00:00:00.000Z', color: 'blue' }),
];
const ids = (q: Partial<typeof emptyQuery>) => search(notes, labels, { ...emptyQuery, ...q }).map((n) => n.id);

describe('search (W07)', () => {
  it('matches every word in title, text and list items, case-insensitive, never Trash, archive included', () => {
    expect(ids({ text: 'milk' })).toEqual(['t']);
    expect(ids({ text: 'BREAD groceries' })).toEqual(['t']);
    expect(ids({ text: 'passport' })).toEqual(['l']);
    expect(ids({ text: 'nothing-like-this' })).toEqual([]);
  });

  it('filters by type, label and colour', () => {
    expect(ids({ type: 'lists' })).toEqual(['l']);
    expect(ids({ type: 'reminders' })).toEqual(['r']);
    expect(ids({ label: 'Work' })).toEqual(['t']);
    expect(ids({ label: 'Gone' })).toEqual([]);
    expect(ids({ color: 'red', text: 'milk' })).toEqual(['t']);
  });

  it('offers only chips that some note outside Trash has', () => {
    const f = facets(notes, labels, ['default', 'red', 'blue']);
    expect(f).toEqual({ types: ['lists', 'reminders'], labels: [labels[0]], colors: ['red'] });
  });

  it('round-trips the query through the URL', () => {
    const q = { text: 'a b', type: 'lists' as const, label: 'Work & co', color: 'red' };
    const url = writeQuery(q);
    expect(readQuery(new URL(url, 'http://x').searchParams)).toEqual(q);
    expect(writeQuery(emptyQuery)).toBe('/search');
    expect(isActive(emptyQuery)).toBe(false);
  });
});
