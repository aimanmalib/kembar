import { describe, expect, it } from 'vitest';
import { addItem, dropItem, indentItem, insertAfter, moveItem, pastedLines, pasteLines, reorder, shownIndented } from '../src/notes/listItems.ts';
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

  it('inserts after an item; the adder row goes below the last main row, or above the first (H08, H10)', () => {
    expect(ids(insertAfter(list, 'a', item('n')))).toEqual(['a', 'n', 'b', 'x', 'c']);
    expect(ids(addItem(list, item('n')))).toEqual(['a', 'b', 'x', 'c', 'n']);
    expect(ids(addItem([item('x', true)], item('n')))).toEqual(['n', 'x']);
    expect(ids(addItem(list, item('n'), false))).toEqual(['n', 'a', 'b', 'x', 'c']);
    // Checked items left in place: the bottom is below a ticked last row too.
    expect(ids(addItem([item('a'), item('x', true)], item('n'), true, false))).toEqual(['a', 'x', 'n']);
    expect(ids(addItem([item('a'), item('x', true)], item('n'), true, true))).toEqual(['a', 'n', 'x']);
  });

  it('indents one level, never the first unchecked item, and dedents back to the old shape (H08)', () => {
    const one = indentItem(list, 'b', true);
    expect(one.find((i) => i.id === 'b')).toEqual({ id: 'b', text: 'b', checked: false, indented: true });
    expect(indentItem(one, 'b', true)).toBe(one);
    expect(indentItem(list, 'a', true)).toBe(list);
    expect(indentItem(list, 'x', true)).toBe(list);
    expect(indentItem(one, 'b', false).find((i) => i.id === 'b')).toEqual(item('b'));
    expect(indentItem(list, 'zz', true)).toBe(list);
  });

  it('draws the first unchecked row flat even when it carries an indent', () => {
    const moved = reorder(indentItem(list, 'b', true), 'b', 'a', 'before');
    const b = moved.find((i) => i.id === 'b')!;
    expect(b.indented).toBe(true);
    expect(shownIndented(moved, b)).toBe(false);
    expect(shownIndented(indentItem(list, 'c', true), { ...item('c'), indented: true })).toBe(true);
  });
  it('a drop to the right indents and to the left brings back; a short sideways drift does neither (H08)', () => {
    const drop = (from: ListItem[], id: string, target: string, dx: number) =>
      dropItem(from, id, { target, where: 'after', dx, step: 24 });
    const right = drop(list, 'b', 'b', 24);
    expect(right.find((i) => i.id === 'b')?.indented).toBe(true);
    expect(drop(list, 'b', 'b', 23)).toBe(list);
    expect(drop(right, 'b', 'b', -24).find((i) => i.id === 'b')).toEqual(item('b'));
    const both = drop(list, 'a', 'b', 40);
    expect(ids(both)).toEqual(['b', 'a', 'x', 'c']);
    expect(both.find((i) => i.id === 'a')?.indented).toBe(true);
    // The first item cannot be indented, and that is judged where it lands.
    expect(dropItem(list, 'b', { target: 'a', where: 'before', dx: 40, step: 24 }).some((i) => i.indented)).toBe(false);
  });

  it('with checked items left in place, they move, indent and count as rows (H10)', () => {
    expect(ids(moveItem(list, 'x', -1, false))).toEqual(['a', 'x', 'b', 'c']);
    expect(ids(moveItem(list, 'c', -1, false))).toEqual(['a', 'b', 'c', 'x']);
    const x = indentItem(list, 'x', true, false).find((i) => i.id === 'x')!;
    expect(x.indented).toBe(true);
    expect(shownIndented(list, x, false)).toBe(true);
    expect(shownIndented(list, x, true)).toBe(false);
  });
});

describe('pasting several lines into a list', () => {
  const texts = (xs: ListItem[]) => xs.map((x) => x.text);

  it('reads the lines that hold something, whatever ends them', () => {
    expect(pastedLines('soap\r\n  plug \n\n\rsalt')).toEqual(['soap', 'plug', 'salt']);
    expect(pastedLines('one line')).toEqual(['one line']);
    expect(pastedLines(' \n ')).toEqual([]);
  });

  it('puts the first line in the item at the caret, the rest after it, and what followed the caret at the end', () => {
    const rest = [item('plug'), item('salt')];
    expect(texts(pasteLines([item('milk'), item('eggs')], 'milk', [2, 2], 'soap', rest))).toEqual(['misoap', 'plug', 'saltlk', 'eggs']);
    expect(texts(pasteLines([item('milk')], 'milk', [0, 4], 'soap', rest))).toEqual(['soap', 'plug', 'salt']);
  });

  it('keeps the indent of the item, and changes nothing for an item that is gone or a single line', () => {
    const under: ListItem[] = [{ ...item('a'), indented: true }];
    expect(pasteLines(under, 'a', [1, 1], '', [item('b')]).map((i) => i.indented)).toEqual([true, true]);
    expect(pasteLines(list, 'nobody', [0, 0], 'x', [item('y')])).toBe(list);
    expect(pasteLines(list, 'a', [0, 0], 'x', [])).toBe(list);
  });
});
