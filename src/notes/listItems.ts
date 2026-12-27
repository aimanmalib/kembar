// Pure checklist edits (W02): kept out of the component so they are unit tested.
import type { ListItem } from '../store/model.ts';

export const unchecked = (items: ListItem[]) => items.filter((i) => !i.checked);
export const checked = (items: ListItem[]) => items.filter((i) => i.checked);

/**
 * The rows of the main part of a list, in screen order. With `split` (H10, "Move
 * checked items to bottom") checked items leave it for their own section.
 */
export const mainRows = (items: ListItem[], split = true) => (split ? unchecked(items) : items);

/** Moves a main-part item up (-1) or down (+1) among the main rows; items in the checked section keep their places. */
export function moveItem(items: ListItem[], id: string, delta: -1 | 1, split = true): ListItem[] {
  const open = mainRows(items, split);
  const from = open.findIndex((i) => i.id === id);
  const to = from + delta;
  if (from < 0 || to < 0 || to >= open.length) return items;
  return reorder(items, id, open[to]!.id, delta > 0 ? 'after' : 'before');
}

/** Puts item `id` just before or after item `target`. */
export function reorder(items: ListItem[], id: string, target: string, where: 'before' | 'after'): ListItem[] {
  if (id === target) return items;
  const moving = items.find((i) => i.id === id);
  if (!moving) return items;
  const rest = items.filter((i) => i.id !== id);
  const at = rest.findIndex((i) => i.id === target);
  if (at < 0) return items;
  rest.splice(where === 'after' ? at + 1 : at, 0, moving);
  return rest;
}

export function insertAfter(items: ListItem[], afterId: string, item: ListItem): ListItem[] {
  const at = items.findIndex((i) => i.id === afterId);
  return at < 0 ? [...items, item] : [...items.slice(0, at + 1), item, ...items.slice(at + 1)];
}

/** The "List item" row (H08): a new item goes below the last main row, or above the first one. */
export function addItem(items: ListItem[], item: ListItem, toBottom = true, split = true): ListItem[] {
  const last = toBottom ? mainRows(items, split).at(-1) : undefined;
  return last ? insertAfter(items, last.id, item) : [item, ...items];
}

/** The lines of a pasted text that hold something; two or more of them become items of their own. */
export const pastedLines = (text: string): string[] =>
  text
    .split(/\r\n|\r|\n/)
    .map((line) => line.trim())
    .filter((line) => line !== '');

/**
 * Pastes several lines into item `id`, over the part of its text from `from` to
 * `to`: the first line joins what is before it, the last line takes what is
 * after it, and `rest` holds the new items in between and at the end.
 */
export function pasteLines(items: ListItem[], id: string, [from, to]: [number, number], first: string, rest: ListItem[]): ListItem[] {
  const item = items.find((i) => i.id === id);
  const last = rest.at(-1);
  if (!item || !last) return items;
  const after = item.text.slice(to);
  const added = rest.map((i): ListItem => {
    const line = { ...i, text: i === last ? i.text + after : i.text };
    return item.indented ? { ...line, indented: true } : line;
  });
  return items.flatMap((i) => (i.id === id ? [{ ...i, text: i.text.slice(0, from) + first }, ...added] : [i]));
}

export function setItem(items: ListItem[], id: string, patch: Partial<ListItem>): ListItem[] {
  return items.map((i) => (i.id === id ? { ...i, ...patch } : i));
}

/**
 * One level of indent (H08, Ctrl+] / Ctrl+[). The first main row cannot be
 * indented; items in the checked section are left alone. Dedent drops the field, so a flat item
 * has the same shape as before indent existed.
 */
export function indentItem(items: ListItem[], id: string, on: boolean, split = true): ListItem[] {
  const item = items.find((i) => i.id === id);
  if (!item || (split && item.checked) || Boolean(item.indented) === on) return items;
  if (on && mainRows(items, split)[0]?.id === id) return items;
  return items.map((i) => {
    if (i.id !== id) return i;
    if (on) return { ...i, indented: true };
    const flat: ListItem = { id: i.id, text: i.text, checked: i.checked };
    return flat;
  });
}

/**
 * Dropping a dragged row (H08): it takes its new place, and a drag of at least
 * `step` px to the right indents it, to the left brings it back.
 */
export function dropItem(
  items: ListItem[],
  id: string,
  to: { target: string; where: 'before' | 'after'; dx: number; step: number },
  split = true,
): ListItem[] {
  const moved = reorder(items, id, to.target, to.where);
  return Math.abs(to.dx) < to.step ? moved : indentItem(moved, id, to.dx > 0, split);
}

/** Whether a row draws indented: the first main row never does, even after a reorder brings an indented item to the top. */
export function shownIndented(items: ListItem[], item: ListItem, split = true): boolean {
  return Boolean(item.indented) && !(split && item.checked) && mainRows(items, split)[0]?.id !== item.id;
}
