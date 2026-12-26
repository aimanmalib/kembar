// Turns frames painted at uneven moments into an even series for `sebelah --ukur`.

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
