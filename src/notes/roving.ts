// M08 roving focus: one card in a grid is in the Tab order; the arrow keys
// move between cards by where they sit on screen. Pure, so it is unit tested.
import type { Placement } from './masonry.ts';

export type Arrow = 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown';
export const ARROWS: readonly string[] = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];

/**
 * Index of the card to focus after pressing `key` on card `from`, or `from`
 * when there is nowhere to go. `at` = card positions (masonry); without them
 * (list view) the cards are one column in array order.
 */
export function neighbour(from: number, key: Arrow, count: number, at?: Placement[]): number {
  if (count === 0) return from;
  if (!at || at.length !== count) {
    const step = key === 'ArrowLeft' || key === 'ArrowUp' ? -1 : 1;
    return Math.min(count - 1, Math.max(0, from + step));
  }
  const here = at[from];
  if (!here) return from;
  const vertical = key === 'ArrowUp' || key === 'ArrowDown';
  const sign = key === 'ArrowDown' || key === 'ArrowRight' ? 1 : -1;
  let best = from;
  let bestScore = Infinity;
  at.forEach((p, i) => {
    if (i === from) return;
    const along = vertical ? p.y - here.y : p.x - here.x;
    const across = Math.abs(vertical ? p.x - here.x : p.y - here.y);
    if (along * sign <= 0) return;
    if (vertical && across > 0.5) return; // stay in the column
    // Sideways: nearest column first, then the card closest in height.
    const score = vertical ? along * sign : along * sign * 1e6 + across;
    if (score < bestScore) {
      bestScore = score;
      best = i;
    }
  });
  return best;
}
