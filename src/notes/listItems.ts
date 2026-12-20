// Pure checklist edits (W02): kept out of the component so they are unit tested.
import type { ListItem } from '../store/model.ts';

export const unchecked = (items: ListItem[]) => items.filter((i) => !i.checked);
export const checked = (items: ListItem[]) => items.filter((i) => i.checked);

/** Moves an unchecked item up (-1) or down (+1) among the unchecked items; checked items keep their places. */
export function moveItem(items: ListItem[], id: string, delta: -1 | 1): ListItem[] {
  const open = unchecked(items);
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

export function insertAfter(items: ListItem[], afterId: string | null, item: ListItem): ListItem[] {
  if (afterId === null) {
    const lastOpen = unchecked(items).at(-1);
    return lastOpen ? insertAfter(items, lastOpen.id, item) : [item, ...items];
  }
  const at = items.findIndex((i) => i.id === afterId);
  return at < 0 ? [...items, item] : [...items.slice(0, at + 1), item, ...items.slice(at + 1)];
}

export function setItem(items: ListItem[], id: string, patch: Partial<ListItem>): ListItem[] {
  return items.map((i) => (i.id === id ? { ...i, ...patch } : i));
}
