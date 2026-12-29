// Where the name of each part goes. Pure: boxes and label sizes in, corners out.
export type Box = { x: number; y: number; w: number; h: number };
export type Size = { w: number; h: number };

const overlaps = (a: Box, b: Box, gap: number) =>
  a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;

/** The part of `box` inside `area`, or null when nothing (or less than `min` px) is left. */
export function clip(box: Box, area: Box, min: number): Box | null {
  const x = Math.max(box.x, area.x);
  const y = Math.max(box.y, area.y);
  const w = Math.min(box.x + box.w, area.x + area.w) - x;
  const h = Math.min(box.y + box.h, area.y + area.h) - y;
  return w >= min && h >= min ? { x, y, w, h } : null;
}

/** Places to try, best first: on a corner outside the box, then inside, then down and across it. */
function* spots(box: Box, { w, h }: Size, area: Box, step: number): Generator<{ x: number; y: number }> {
  const right = box.x + box.w - w;
  const below = box.y + box.h;
  yield { x: box.x, y: box.y - h };
  yield { x: box.x, y: box.y };
  yield { x: right, y: box.y - h };
  yield { x: right, y: box.y };
  yield { x: box.x, y: below - h };
  yield { x: right, y: below - h };
  yield { x: box.x, y: below };
  yield { x: right, y: below };
  for (let y = box.y; y + h <= below; y += step) for (let x = box.x; x <= right; x += step) yield { x, y };
  // No room near the box: the closest free place in the window.
  const rest: { x: number; y: number }[] = [];
  for (let y = area.y; y + h <= area.y + area.h; y += step) for (let x = area.x; x + w <= area.x + area.w; x += step) rest.push({ x, y });
  const far = (p: { x: number; y: number }) => Math.abs(p.x - box.x) + Math.abs(p.y - box.y);
  yield* rest.sort((a, b) => far(a) - far(b));
}

/**
 * One corner per part, in the order given; null when the window is full. Labels
 * stay in `area`, `gap` px apart, and off everything in `keepClear`. Small boxes
 * choose first, because a large one has more places to put its name.
 */
export function placeLabels(parts: { box: Box; size: Size }[], area: Box, keepClear: Box[], { gapPx, stepPx }: { gapPx: number; stepPx: number }) {
  const taken = [...keepClear];
  const at: ({ x: number; y: number } | null)[] = parts.map(() => null);
  const order = parts.map((_, i) => i).sort((a, b) => surface(parts[a]) - surface(parts[b]) || a - b);
  for (const i of order) {
    const { box, size } = parts[i] as { box: Box; size: Size };
    for (const spot of spots(box, size, area, stepPx)) {
      const x = Math.max(area.x, Math.min(spot.x, area.x + area.w - size.w));
      const y = Math.max(area.y, Math.min(spot.y, area.y + area.h - size.h));
      const label = { x, y, ...size };
      if (taken.some((t) => overlaps(label, t, gapPx))) continue;
      taken.push(label);
      at[i] = { x, y };
      break;
    }
  }
  return at;
}

const surface = (p: { box: Box } | undefined) => (p ? p.box.w * p.box.h : 0);
