// The looping GIF at the top of the README: how it is cut from a recording, and
// that the committed file is the one its config describes.
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { loadBenihConfig } from '../../alat/benih/cli.ts';
import { gifCommand, gifInfo } from '../../alat/video/gif.ts';
import { validateVideo } from '../../alat/video/plan.ts';
import type { VideoConfig } from '../../alat/video/plan.ts';

const CONFIG = 'alat/video/drag-reorder.json';
const shipped = JSON.parse(readFileSync(CONFIG, 'utf8')) as VideoConfig;
const gif = shipped.gif!;

/** A 4 x 2 GIF: shared two-colour palette, loop block, one 1-byte frame per delay (hundredths). */
const tiny = (delays: number[]) =>
  Uint8Array.from([
    ...Buffer.from('GIF89a'), 4, 0, 2, 0, 0x80, 0, 0, 0, 0, 0, 255, 255, 255,
    0x21, 0xff, 11, ...Buffer.from('NETSCAPE2.0'), 3, 1, 0, 0, 0,
    ...delays.flatMap((d) => [0x21, 0xf9, 4, 0, d & 255, d >> 8, 0, 0, 0x2c, 0, 0, 0, 0, 4, 0, 2, 0, 0, 2, 1, 0x44, 0]),
    0x3b,
  ]);

describe('GIF from a recording', () => {
  it('starts at the scene, not at the page load, and runs for the planned time', () => {
    const command = gifCommand(gif, [
      { id: 'a', file: 'desktop.webm', start: 1.25, seconds: 3 },
      { id: 'b', file: 'desktop.webm', start: 4.25, seconds: 4 },
    ]);
    expect(command).toContain('-ss 1.250 -t 7 -i desktop.webm');
    expect(command).toContain(`fps=${gif.fps},scale=${gif.width}:`);
    expect(command.endsWith(' drag-reorder.gif')).toBe(true);
  });

  it('refuses no footage, and scenes from two recordings', () => {
    expect(() => gifCommand(gif, [])).toThrow(/nothing was recorded/);
    const mark = { id: 'a', file: 'desktop.webm', start: 0, seconds: 3 };
    expect(() => gifCommand(gif, [mark, { ...mark, file: 'mobile.webm' }])).toThrow(/one recording/);
  });

  it('measures size, frames and running time from the bytes', () => {
    expect(gifInfo(tiny([5, 300]))).toEqual({ width: 4, height: 2, frames: 2, seconds: 3.05 });
    expect(() => gifInfo(Uint8Array.from(Buffer.from('PNG file, not a GIF')))).toThrow(/not a GIF/);
  });
});

describe('the committed README animation', () => {
  it('is planned as a recordable clip', () => {
    expect(validateVideo(shipped)).toEqual([]);
  });

  it('is under the size limit, as wide as planned, and as long as planned', () => {
    const bytes = readFileSync(gif.file);
    expect(bytes.length).toBeLessThan(gif.maxBytes);
    const info = gifInfo(bytes);
    expect(info.width).toBe(gif.width);
    expect(info.seconds).toBeGreaterThanOrEqual(shipped.durationMin);
    expect(info.seconds).toBeLessThanOrEqual(shipped.durationMax);
  });

  it('is shown in the README with a text alternative', () => {
    const tag = readFileSync('README.md', 'utf8').match(new RegExp(`<img src="${gif.file}"[^>]*>`))?.[0] ?? '';
    expect(tag).toMatch(/alt="[^"]{40,}"/);
  });

  it('stays out of the finale starter', () => {
    expect(existsSync(CONFIG)).toBe(true);
    expect(loadBenihConfig().copy.filter((p) => CONFIG.startsWith(p))).toEqual([]);
  });
});
