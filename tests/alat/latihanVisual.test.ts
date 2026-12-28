import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';
import { assertLocal, atFullSpeed, joinFrames, middleTake, resample, splitFrames } from '../../alat/latihan-visual/bingkai.ts';
import type { StripNote } from '../../alat/latihan-visual/bingkai.ts';
import { measureMotion } from '../../alat/sebelah/measure.ts';

const frame = (at: number, name: string) => ({ at, png: Buffer.from(name) });
const names = (series: Buffer[]) => series.map(String).join('');

describe('frames of the visual drill', () => {
  it('shows at every tick the last frame painted by then', () => {
    const painted = [frame(130, 'c'), frame(90, 'a'), frame(111, 'b')];
    expect(names(resample(painted, 100, 40, 100))).toBe('aabcc');
  });

  it('refuses a recording that starts after the first tick', () => {
    expect(() => resample([frame(101, 'a')], 100, 40, 100)).toThrow('nothing was painted before');
  });

  it('scales back only what was painted after the click', () => {
    const painted = [frame(50, 'a'), frame(100, 'b'), frame(300, 'c')];
    expect(atFullSpeed(painted, 100, 10).map((f) => f.at)).toEqual([50, 100, 120]);
  });

  it('keeps the take in the middle, not the first or the longest', () => {
    const takes = [200, 130, 140].map((milliseconds) => ({ milliseconds }));
    expect(middleTake(takes).milliseconds).toBe(140);
    expect(takes[0]!.milliseconds).toBe(200);
    expect(() => middleTake([])).toThrow('no take');
  });

  it('come back from one strip as they went in, with a still picture kept once', () => {
    const plain = (grey: number, height = 2) => ({ width: 3, height, data: Buffer.alloc(3 * height * 4, grey) });
    // The first picture returns at the end: only neighbours are the same picture.
    const series = [9, 9, 9, 40, 80, 80, 9].map((grey) => plain(grey));
    const { strip, shownFor } = joinFrames(series);
    expect(shownFor).toEqual([3, 1, 2, 1]);
    expect(strip).toMatchObject({ width: 3, height: 8 });
    expect([...splitFrames(strip, shownFor, 'strip')]).toEqual(series);
    expect(() => joinFrames([])).toThrow('no frames');
    expect(() => joinFrames([plain(9), plain(9, 3)])).toThrow('different sizes');
    expect(() => [...splitFrames(strip, [1, 1, 1], 'strip')]).toThrow('cannot be divided');
    expect(() => [...splitFrames(strip, [3, 0, 2, 1], 'strip')]).toThrow('above 0');
  });

  it('opens nothing outside this machine', () => {
    for (const ok of ['http://127.0.0.1:5230', 'http://localhost:4173/a']) expect(() => assertLocal(ok)).not.toThrow();
    for (const no of ['https://example.org', 'http://127.0.0.1.example.org', 'http://192.0.2.1', 'file:///etc/hosts']) {
      expect(() => assertLocal(no), no).toThrow('not on this machine');
    }
  });
});

describe('the reference pictures', () => {
  const folder = 'alat/latihan-visual/acuan';
  const source = readFileSync(join(folder, 'SOURCE.md'), 'utf8');
  const config = JSON.parse(readFileSync('alat/latihan-visual/config.json', 'utf8'));
  const note: StripNote = JSON.parse(readFileSync(join(folder, config.motion.folder, 'frames.json'), 'utf8'));
  const picture = (...path: string[]) => PNG.sync.read(readFileSync(join(folder, ...path)));

  it('are the only files there, next to the licence that allows them', () => {
    const { stills, motion } = config;
    expect(readdirSync(folder).sort()).toEqual(['LICENSE', 'SOURCE.md', motion.folder, ...stills.map((s: { file: string }) => s.file)].sort());
    expect(readFileSync(join(folder, 'LICENSE'), 'utf8')).toMatch(/^MIT License[\s\S]*Copyright \(c\) \d{4} Memos/);
    expect(readdirSync(join(folder, motion.folder)).sort()).toEqual(['frames.json', motion.strip]);
    expect(source).toContain(`${note.shownFor.reduce((a, b) => a + b)} frames, ${motion.framesPerSecond} per second`);
    expect(source).toContain(`holds the ${note.shownFor.length} different ones`);
  });

  it('have the sizes the rebuild is measured at', () => {
    for (const { file, width, height } of config.stills) expect(picture(file), file).toMatchObject({ width, height });
  });

  it('move for as long as the source note says', { timeout: 30_000 }, () => {
    const { folder: moving, strip, width, height } = config.motion;
    const { framesPerSecond, shownFor } = note;
    expect(framesPerSecond).toBe(config.motion.framesPerSecond);
    const whole = picture(moving, strip);
    expect(whole).toMatchObject({ width, height: height * shownFor.length });
    const frames = splitFrames(whole, shownFor, moving);
    const { measure } = JSON.parse(readFileSync('alat/sebelah/config.json', 'utf8'));
    const { milliseconds, cutOff } = measureMotion(frames, framesPerSecond, measure, moving);
    expect(cutOff).toBe(false);
    expect(source).toContain(`The movement lasts ${milliseconds} ms.`);
  });

  it('stay out of the site image', () => {
    expect(readFileSync('.dockerignore', 'utf8').split('\n')).toContain('alat/latihan-visual/');
  });
});
