import { describe, expect, it } from 'vitest';
import { arrayMove, retarget } from '../src/notes/useCardDrag.ts';

/** The order shown after the list changed, for a drag of `id` that would drop at `to`. */
const shown = (before: string, after: string, id: string, to: number) => {
  const now = [...after];
  return arrayMove(now, now.indexOf(id), retarget([...before], now, id, to)).join('');
};

describe('the target of a drag after the list changed (M09)', () => {
  it('leaves a note that has not moved where the new list has it', () => {
    expect(shown('abcd', 'xabcd', 'b', 1)).toBe('xabcd');
    expect(shown('abcd', 'abxcd', 'b', 1)).toBe('abxcd');
    expect(shown('abcd', 'bcd', 'b', 1)).toBe('bcd');
  });

  it('keeps a moved note in front of the same neighbour', () => {
    expect(shown('abcd', 'xabcd', 'a', 2)).toBe('xbcad');
    expect(shown('abcd', 'bcd', 'd', 1)).toBe('dbc');
    expect(shown('abcd', 'dcba', 'a', 2)).toBe('adcb');
  });

  it('takes the next neighbour when that one is gone, or the end', () => {
    expect(shown('abcd', 'acd', 'd', 1)).toBe('adc');
    expect(shown('abcd', 'abc', 'a', 2)).toBe('bca');
    expect(shown('abcd', 'abcd', 'a', 3)).toBe('bcda');
  });
});
