// Turns frames painted at uneven moments into an even series for `sebelah --ukur`,
// and keeps such a series as one picture instead of one file per frame.

import type { Picture } from '../sebelah/measure.ts';

export interface TimedFrame { at: number; png: Buffer }

/** The drill photographs an app on this machine. Any other address is refused, the event's target above all. */
export function assertLocal(origin: string): void {
  const { hostname, protocol } = new URL(origin);
  if (protocol !== 'http:' || !['127.0.0.1', 'localhost'].includes(hostname)) {
    throw new Error(`rakam: ${origin} is not on this machine`);
  }
}

/** What the screen showed at every tick: the last frame painted by then. */
export function resample(frames: TimedFrame[], start: number, lengthMs: number, framesPerSecond: number): Buffer[] {
  const inOrder = [...frames].sort((a, b) => a.at - b.at);
  if (!inOrder[0] || inOrder[0].at > start) throw new Error('rakam: nothing was painted before the first tick');
  const count = Math.floor((lengthMs * framesPerSecond) / 1000) + 1;
  let shown = 0;
  return Array.from({ length: count }, (_, i) => {
    const at = start + (i * 1000) / framesPerSecond;
    while (inOrder[shown + 1] && inOrder[shown + 1]!.at <= at) shown++;
    return inOrder[shown]!.png;
  });
}

/** Slowed-down paint times back to real ones; moments before `from` were not slowed. */
export function atFullSpeed(frames: TimedFrame[], from: number, slowdown: number): TimedFrame[] {
  return frames.map((f) => (f.at <= from ? f : { ...f, at: from + (f.at - from) / slowdown }));
}

/** The take in the middle by length, so that one slow start does not decide the number. */
export function middleTake<T extends { milliseconds: number }>(takes: T[]): T {
  const sorted = [...takes].sort((a, b) => a.milliseconds - b.milliseconds);
  const middle = sorted[Math.floor((sorted.length - 1) / 2)];
  if (!middle) throw new Error('rakam: no take was recorded');
  return middle;
}

/** Written next to the strip as frames.json. */
export interface StripNote {
  framesPerSecond: number;
  /** For each picture in the strip, from the top: how many frames in a row show it. */
  shownFor: number[];
}

/** One tall picture with every different frame below the one before it. */
export function joinFrames(frames: Picture[]): { strip: Picture; shownFor: number[] } {
  const [first] = frames;
  if (!first) throw new Error('strip: there are no frames');
  const kept: Picture[] = [];
  const shownFor: number[] = [];
  for (const frame of frames) {
    if (frame.width !== first.width || frame.height !== first.height) throw new Error('strip: the frames have different sizes');
    const last = kept.at(-1);
    if (last && Buffer.compare(last.data, frame.data) === 0) shownFor[shownFor.length - 1]!++;
    else {
      kept.push(frame);
      shownFor.push(1);
    }
  }
  const data = Buffer.concat(kept.map((f) => f.data));
  return { strip: { width: first.width, height: first.height * kept.length, data }, shownFor };
}

/** The series `joinFrames` was given, frame by frame. */
export function* splitFrames(strip: Picture, shownFor: number[], what: string): Generator<Picture> {
  const height = strip.height / shownFor.length;
  if (!Number.isInteger(height)) throw new Error(`${what}: ${strip.height} px cannot be divided into ${shownFor.length} frames`);
  if (!shownFor.every((n) => Number.isInteger(n) && n > 0)) throw new Error(`${what}: every number in shownFor must be a whole number above 0`);
  const size = strip.width * height * 4;
  for (const [i, times] of shownFor.entries()) {
    const frame = { width: strip.width, height, data: strip.data.subarray(i * size, (i + 1) * size) };
    for (let n = 0; n < times; n++) yield frame;
  }
}
