// Numbers for a side-by-side comparison (ADR 0049). Pure functions over decoded
// pictures; every limit comes from alat/sebelah/config.json.

export interface Picture {
  width: number;
  height: number;
  /** RGBA, 8 bits a channel, row by row. */
  data: Uint8Array;
}

export interface MeasureConfig {
  /** Largest difference in any colour channel (0–255) that still counts as the same pixel. */
  pixelTolerance: number;
  /** Smallest brightness step (0–255) to the next pixel right or below that counts as an edge. */
  edgeStep: number;
  /** Side of the square boxes the picture is divided into. */
  boxPx: number;
  /** How many of the most different boxes to list. */
  boxes: number;
  motion: {
    /** Frame rate of a frame folder without its own frames.json. */
    framesPerSecond: number;
    /** Pixels that must change between two frames before it counts as movement. */
    minChangedPixels: number;
    /** Still frames allowed inside one movement. */
    maxStillFrames: number;
  };
}

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
  pixelsMatchPercent: number;
}

export interface ShotNumbers {
  width: number;
  height: number;
  pixelsMatchPercent: number;
  edgesMatchPercent: number;
  /** The score of an empty page, so the two percentages above can be read against it. */
  blankPage: BlankPage;
  /** Most differing pixels first; boxes that match completely are left out. */
  worstBoxes: Box[];
}

export interface BlankPage {
  /** The most common colour of the reference, as #rrggbb. */
  color: string;
  pixelsMatchPercent: number;
  edgesMatchPercent: number;
}

/** Two decimals, rounded down: 100 is only ever written when nothing differs. */
export function percent(part: number, whole: number): number {
  return whole === 0 ? 100 : Math.floor((part * 10_000) / whole) / 100;
}

function assertSameSize(ours: Picture, reference: Picture, what: string): void {
  if (ours.width === reference.width && ours.height === reference.height) return;
  throw new Error(`${what}: sizes differ, ours ${ours.width}×${ours.height}, reference ${reference.width}×${reference.height}; capture both at the same viewport and scale`);
}

/** One channel as it looks on a white page, so hidden colour under a transparent pixel is not compared. */
function onWhite(p: Picture, at: number, channel: number): number {
  const alpha = p.data[at + 3]!;
  const value = p.data[at + channel]!;
  return alpha === 255 ? value : 255 + ((value - 255) * alpha) / 255;
}

function samePixel(a: Picture, b: Picture, at: number, tolerance: number): boolean {
  for (let c = 0; c < 3; c++) {
    if (Math.abs(onWhite(a, at, c) - onWhite(b, at, c)) > tolerance) return false;
  }
  return true;
}

function brightness(p: Picture): Float32Array {
  const out = new Float32Array(p.width * p.height);
  for (let i = 0; i < out.length; i++) {
    out[i] = 0.2126 * onWhite(p, i * 4, 0) + 0.7152 * onWhite(p, i * 4, 1) + 0.0722 * onWhite(p, i * 4, 2);
  }
  return out;
}

/** 1 where the brightness steps by at least `step` to the pixel on the right or below. */
export function edgeMap(p: Picture, step: number): Uint8Array {
  const light = brightness(p);
  const out = new Uint8Array(light.length);
  for (let y = 0; y < p.height; y++) {
    for (let x = 0; x < p.width; x++) {
      const i = y * p.width + x;
      const right = x + 1 < p.width && Math.abs(light[i + 1]! - light[i]!) >= step;
      const below = y + 1 < p.height && Math.abs(light[i + p.width]! - light[i]!) >= step;
      if (right || below) out[i] = 1;
    }
  }
  return out;
}

/** Edge pixels in both pictures, out of the edge pixels in either one. */
function edgesMatch(ours: Picture, reference: Picture, step: number): number {
  const a = edgeMap(ours, step);
  const b = edgeMap(reference, step);
  let both = 0;
  let either = 0;
  for (let i = 0; i < a.length; i++) {
    both += a[i]! & b[i]!;
    either += a[i]! | b[i]!;
  }
  return percent(both, either);
}

/** A picture of the same size in one colour: the one the reference uses most. */
export function blankPage(reference: Picture): { color: string; picture: Picture } {
  const counts = new Map<number, number>();
  let most = 0xffffff;
  for (let at = 0; at < reference.data.length; at += 4) {
    const [r, g, b] = [0, 1, 2].map((c) => Math.round(onWhite(reference, at, c))) as [number, number, number];
    const color = r * 65_536 + g * 256 + b;
    const count = (counts.get(color) ?? 0) + 1;
    counts.set(color, count);
    if (count > (counts.get(most) ?? 0)) most = color;
  }
  const data = new Uint8Array(reference.data.length).fill(255);
  for (let at = 0; at < data.length; at += 4) data.set([most >> 16, (most >> 8) & 255, most & 255], at);
  return { color: `#${most.toString(16).padStart(6, '0')}`, picture: { width: reference.width, height: reference.height, data } };
}

function pixelsMatch(a: Picture, b: Picture, tolerance: number): number {
  const all = a.width * a.height;
  return percent(all - changedPixels(a, b, tolerance), all);
}

export function measureShot(ours: Picture, reference: Picture, config: MeasureConfig, what: string): ShotNumbers {
  assertSameSize(ours, reference, what);
  const { width, height } = ours;
  const columns = Math.ceil(width / config.boxPx);
  const different = new Array<number>(columns * Math.ceil(height / config.boxPx)).fill(0);
  let total = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (samePixel(ours, reference, (y * width + x) * 4, config.pixelTolerance)) continue;
      total++;
      different[Math.floor(y / config.boxPx) * columns + Math.floor(x / config.boxPx)]!++;
    }
  }
  const worstBoxes = different
    .map((count, i) => ({ count, i }))
    .filter((b) => b.count > 0)
    .sort((a, b) => b.count - a.count || a.i - b.i)
    .slice(0, config.boxes)
    .map(({ count, i }) => {
      const x = (i % columns) * config.boxPx;
      const y = Math.floor(i / columns) * config.boxPx;
      const box = { x, y, width: Math.min(config.boxPx, width - x), height: Math.min(config.boxPx, height - y) };
      const area = box.width * box.height;
      return { ...box, pixelsMatchPercent: percent(area - count, area) };
    });
  const blank = blankPage(reference);
  return {
    width,
    height,
    pixelsMatchPercent: percent(width * height - total, width * height),
    edgesMatchPercent: edgesMatch(ours, reference, config.edgeStep),
    blankPage: {
      color: blank.color,
      pixelsMatchPercent: pixelsMatch(blank.picture, reference, config.pixelTolerance),
      edgesMatchPercent: edgesMatch(blank.picture, reference, config.edgeStep),
    },
    worstBoxes,
  };
}

export interface MotionNumbers {
  milliseconds: number;
  framesPerSecond: number;
  frames: number;
  /** The recording starts or ends inside the movement, so the real one may be longer. */
  cutOff: boolean;
}

function changedPixels(a: Picture, b: Picture, tolerance: number): number {
  let changed = 0;
  for (let at = 0; at < a.data.length; at += 4) if (!samePixel(a, b, at, tolerance)) changed++;
  return changed;
}

/**
 * Length of the longest movement in a series of frames: from the last still frame
 * before it to the first frame that no longer changes. Accurate to one frame.
 */
export function measureMotion(frames: Iterable<Picture>, framesPerSecond: number, config: MeasureConfig, what: string): MotionNumbers {
  if (!(framesPerSecond > 0)) throw new Error(`${what}: the frame rate must be a number above 0`);
  let previous: Picture | undefined;
  let count = 0;
  let run: { first: number; last: number } | undefined;
  let longest: { first: number; last: number } | undefined;
  for (const frame of frames) {
    if (previous) {
      assertSameSize(frame, previous, `${what}, frame ${count + 1}`);
      if (changedPixels(frame, previous, config.pixelTolerance) >= config.motion.minChangedPixels) {
        if (run && count - run.last - 1 <= config.motion.maxStillFrames) run.last = count;
        else run = { first: count, last: count };
        if (!longest || run.last - run.first > longest.last - longest.first) longest = { ...run };
      }
    }
    previous = frame;
    count++;
  }
  if (!longest) throw new Error(`${what}: nothing moves in ${count} frames`);
  return {
    milliseconds: Math.round(((longest.last - longest.first + 1) * 1000) / framesPerSecond),
    framesPerSecond,
    frames: count,
    cutOff: longest.first === 1 || longest.last === count - 1,
  };
}
