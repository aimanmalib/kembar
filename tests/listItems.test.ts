import { describe, expect, it } from 'vitest';
import { insertAfter, moveItem, reorder } from '../src/notes/listItems.ts';
import type { ListItem } from '../src/store/model.ts';

const item = (id: string, checked = false): ListItem => ({ id, text: id, checked });
const ids = (xs: ListItem[]) => xs.map((x) => x.id);
const list = [item('a'), item('b'), item('x', true), item('c')];

describe('checklist edits (W02)', () => {
  it('moves an unchecked item among unchecked items, skipping checked ones', () => {
    expect(ids(moveItem(list, 'b', 1))).toEqual(['a', 'x', 'c', 'b']);
    expect(ids(moveItem(list, 'a', -1))).toEqual(ids(list));
    expect(ids(moveItem(list, 'c', 1))).toEqual(ids(list));
    expect(ids(moveItem(list, 'c', -1))).toEqual(['a', 'c', 'b', 'x']);
  });

  it('reorders before or after a target (drag and drop)', () => {
    expect(ids(reorder(list, 'c', 'a', 'before'))).toEqual(['c', 'a', 'b', 'x']);
    expect(ids(reorder(list, 'a', 'b', 'after'))).toEqual(['b', 'a', 'x', 'c']);
    expect(reorder(list, 'a', 'a', 'after')).toBe(list);
  });

  it('inserts after an item, or after the last unchecked item', () => {
    expect(ids(insertAfter(list, 'a', item('n')))).toEqual(['a', 'n', 'b', 'x', 'c']);
    expect(ids(insertAfter(list, null, item('n')))).toEqual(['a', 'b', 'x', 'c', 'n']);
    expect(ids(insertAfter([item('x', true)], null, item('n')))).toEqual(['n', 'x']);
  });
});
