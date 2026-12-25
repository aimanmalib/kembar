// The looping GIF at the top of the README: the ffmpeg command that makes it
// from a recording, and a reader that measures the finished file.

import { basename } from 'node:path';
import type { Mark } from './film.ts';
import type { GifConfig } from './plan.ts';

/** Cuts the recorded scenes (page load left out) and writes the GIF next to them with one shared palette. */
export function gifCommand(gif: GifConfig, marks: Mark[]): string {
  const [first] = marks;
  if (!first) throw new Error('gif: nothing was recorded');
  if (marks.some((m) => m.file !== first.file)) throw new Error('gif: scenes must come from one recording');
  const seconds = marks.reduce((sum, m) => sum + m.seconds, 0);
  const graph =
    `fps=${gif.fps},scale=${gif.width}:-2:flags=lanczos,split[a][b];` +
    `[a]palettegen=max_colors=${gif.colours}:stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle`;
  return `ffmpeg -v error -y -ss ${first.start.toFixed(3)} -t ${seconds} -i ${first.file} -filter_complex "${graph}" -loop 0 ${basename(gif.file)}`;
}

export interface GifInfo {
  width: number;
  height: number;
  frames: number;
  seconds: number;
}

/** Reads size, frame count and running time from the bytes of a GIF. */
export function gifInfo(bytes: Uint8Array): GifInfo {
  const u16 = (at: number) => bytes[at]! | (bytes[at + 1]! << 8);
  const table = (packed: number) => (packed & 0x80 ? 3 * 2 ** ((packed & 7) + 1) : 0);
  if (String.fromCharCode(...bytes.subarray(0, 4)) !== 'GIF8') throw new Error('gif: not a GIF');
  let at = 13 + table(bytes[10]!);
  let frames = 0;
  let hundredths = 0;
  const skipBlocks = () => {
    while (bytes[at]) at += bytes[at]! + 1;
    at += 1;
  };
  while (at < bytes.length && bytes[at] !== 0x3b) {
    if (bytes[at] === 0x21) {
      if (bytes[at + 1] === 0xf9) hundredths += u16(at + 4);
      at += 2;
    } else if (bytes[at] === 0x2c) {
      frames += 1;
      at += 10 + table(bytes[at + 9]!) + 1;
    } else throw new Error(`gif: unknown block at byte ${at}`);
    skipBlocks();
  }
  return { width: u16(6), height: u16(8), frames, seconds: hundredths / 100 };
}
