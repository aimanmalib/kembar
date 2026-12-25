// Repeatable random numbers (mulberry32): the same seed gives the same run, so
// a failure somebody sees in their browser can be run again anywhere.
export type Range = { min: number; max: number };

export type Random = {
  /** 0 <= value < 1 */
  next(): number;
  /** A whole number, both ends included. */
  int(range: Range): number;
  pick<T>(from: readonly T[]): T;
};

export function random(seed: number): Random {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: ({ min, max }) => min + Math.floor(next() * (max - min + 1)),
    pick: (from) => {
      if (from.length === 0) throw new Error('random: nothing to pick from');
      return from[Math.floor(next() * from.length)] as (typeof from)[number];
    },
  };
}
