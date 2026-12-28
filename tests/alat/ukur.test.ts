import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { main } from '../../alat/sebelah/cli.ts';
import { joinFrames } from '../../alat/latihan-visual/bingkai.ts';
import { assertReference } from '../../alat/sebelah/guard.ts';
import type { GitRunner } from '../../alat/sebelah/guard.ts';
import { measureMotion, measureShot, percent } from '../../alat/sebelah/measure.ts';
import type { MeasureConfig, Picture } from '../../alat/sebelah/measure.ts';
import type { SebelahReport } from '../../alat/sebelah/ukur.ts';

// Fixed limits, so changing config.json does not change what these tests prove.
const limits: MeasureConfig = {
  pixelTolerance: 4, edgeStep: 16, boxPx: 40, boxes: 3,
  motion: { framesPerSecond: 25, minChangedPixels: 4, maxStillFrames: 2 },
};

const tmp: string[] = [];
const mk = () => {
  const d = mkdtempSync(join(tmpdir(), 'ukur-test-'));
  tmp.push(d);
  return d;
};
afterAll(() => {
  for (const d of tmp) rmSync(d, { recursive: true, force: true });
});

/** White page with one filled rectangle. */
function page(width: number, height: number, card: { x: number; y: number; w: number; h: number }, grey = 60): Picture & { data: Buffer } {
  const data = Buffer.alloc(width * height * 4, 255);
  for (let y = card.y; y < card.y + card.h; y++) {
    for (let x = card.x; x < card.x + card.w; x++) data.fill(grey, (y * width + x) * 4, (y * width + x) * 4 + 3);
  }
  return { width, height, data };
}
const card = { x: 50, y: 50, w: 20, h: 20 };
const shot = (ours: Picture, reference: Picture) => measureShot(ours, reference, limits, 'shot');

describe('pixels and edges', () => {
  it('gives 100 for the same picture and lists no box', () => {
    expect(shot(page(100, 90, card), page(100, 90, card))).toEqual({
      width: 100, height: 90, pixelsMatchPercent: 100, edgesMatchPercent: 100, worstBoxes: [],
      // 400 card pixels out of 9,000 are not white.
      blankPage: { color: '#ffffff', pixelsMatchPercent: 95.55, edgesMatchPercent: 0 },
    });
  });

  it('gives less than 100 for a shift of one pixel, and edges fall further than pixels', () => {
    const r = shot(page(100, 90, { ...card, x: 51 }), page(100, 90, card));
    // Two columns of 20 pixels differ, out of 9,000.
    expect(r.pixelsMatchPercent).toBe(99.55);
    expect(r.edgesMatchPercent).toBeLessThan(60);
    expect(r.edgesMatchPercent).toBeGreaterThan(0);
  });

  it('allows a colour difference up to the tolerance and not one step more', () => {
    expect(shot(page(100, 90, card, 64), page(100, 90, card, 60)).pixelsMatchPercent).toBe(100);
    expect(shot(page(100, 90, card, 65), page(100, 90, card, 60)).pixelsMatchPercent).toBe(95.55);
  });

  it.each([
    ['upright', { x: 0, y: 0, w: 50, h: 90 }],
    ['level', { x: 0, y: 0, w: 100, h: 45 }],
  ])('counts the %s edge from the configured step', (_name, half) => {
    const blank = page(100, 90, { ...card, w: 0 });
    expect(shot(page(100, 90, half, 255 - 15), blank).edgesMatchPercent).toBe(100);
    expect(shot(page(100, 90, half, 255 - 17), blank).edgesMatchPercent).toBe(0);
  });

  it('never rounds one wrong pixel up to 100', () => {
    expect(percent(1_295_999, 1_296_000)).toBe(99.99);
    expect(percent(0, 0)).toBe(100);
  });

  it('compares a transparent pixel as it looks on white', () => {
    const clear = page(100, 90, card, 0);
    for (let at = 3; at < clear.data.length; at += 4) if (clear.data[at - 1] === 0) clear.data[at] = 0;
    expect(shot(clear, page(100, 90, { ...card, w: 0 })).pixelsMatchPercent).toBe(100);
  });

  it('scores a blank page in the most common colour of the reference, whatever ours looks like', () => {
    const dark = page(100, 90, { x: 0, y: 0, w: 100, h: 60 }, 60);
    const blank = { color: '#3c3c3c', pixelsMatchPercent: 66.66, edgesMatchPercent: 0 };
    expect(shot(page(100, 90, card), dark).blankPage).toEqual(blank);
    expect(shot(dark, dark).blankPage).toEqual(blank);
  });

  it('stops with both sizes when they differ', () => {
    expect(() => shot(page(100, 90, card), page(200, 180, card))).toThrow(/sizes differ, ours 100×90, reference 200×180/);
  });
});

describe('boxes that differ most', () => {
  it('lists position and percent, worst first, cut at the edge of the page', () => {
    const ours = page(100, 90, { x: 0, y: 0, w: 10, h: 10 });
    page(100, 90, { x: 80, y: 80, w: 20, h: 10 }).data.copy(ours.data, 80 * 100 * 4, 80 * 100 * 4);
    expect(shot(ours, page(100, 90, { ...card, w: 0 })).worstBoxes).toEqual([
      { x: 80, y: 80, width: 20, height: 10, pixelsMatchPercent: 0 },
      { x: 0, y: 0, width: 40, height: 40, pixelsMatchPercent: 93.75 },
    ]);
  });

  it('stops at the configured number of boxes', () => {
    expect(shot(page(200, 200, { x: 0, y: 0, w: 200, h: 200 }), page(200, 200, { ...card, w: 0 })).worstBoxes).toHaveLength(limits.boxes);
  });
});

/** A card that slides 100 px in `ms`, sampled at `fps`, with half a second of rest on both sides. */
function slide(ms: number, fps: number, rest = 500): Picture[] {
  const out: Picture[] = [];
  for (let t = 0; t <= rest * 2 + ms; t += 1000 / fps) {
    const done = Math.min(1, Math.max(0, (t - rest) / ms));
    out.push(page(160, 40, { x: Math.round(done * 100), y: 10, w: 20, h: 20 }));
  }
  return out;
}
const motion = (frames: Picture[], fps: number) => measureMotion(frames, fps, limits, 'slide');

describe('length of a movement', () => {
  it.each([25, 30, 60])('measures 250 ms within one frame at %i frames per second', (fps) => {
    const r = motion(slide(250, fps), fps);
    expect(Math.abs(r.milliseconds - 250)).toBeLessThanOrEqual(1000 / fps);
    expect(r.cutOff).toBe(false);
  });

  it('takes the longest movement and bridges a short pause, not a long one', () => {
    const at = (...xs: number[]) => xs.map((x) => page(160, 40, { x, y: 10, w: 20, h: 20 }));
    expect(motion(at(0, 0, 9, 9, 9, 9, 9, 20, 30, 40, 40), 25).milliseconds).toBe(120);
    expect(motion(at(0, 0, 20, 30, 40, 40, 40, 40, 40, 9, 9), 25).milliseconds).toBe(120);
    expect(motion(at(0, 0, 9, 9, 9, 20, 20), 25).milliseconds).toBe(160);
  });

  it('marks a recording that ends or starts inside the movement', () => {
    const all = slide(250, 25);
    expect(motion(all.slice(0, 16), 25).cutOff).toBe(true);
    expect(motion(all.slice(14), 25).cutOff).toBe(true);
  });

  it('gives an error, not 0 ms, when nothing moves or the frame rate is missing', () => {
    expect(() => motion(slide(250, 25).slice(0, 5), 25)).toThrow(/nothing moves in 5 frames/);
    expect(() => motion(slide(250, 25), Number.NaN)).toThrow(/frame rate/);
  });
});

describe('--ukur on folders', () => {
  const write = (path: string, p: Picture & { data: Buffer }) => writeFileSync(path, PNG.sync.write(p));
  const docFile = join(mk(), 'doc.json');
  writeFileSync(docFile, JSON.stringify({ versi: 1, sumber: 'test', item: [{
    id: 'V01', kategori: 'V', berat: 1, keterangan: 'Header', viewport: ['desktop'], status: 'todo',
    bukti: { e2e: [], kita: [], rujukan: ['D01'] },
  }] }));
  const run = (ours: string, refs: string, out: string) => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const code = main([refs, '--ukur', '--ours', ours, '--json', out, '--doc', docFile]);
    const said = [...log.mock.calls, ...error.mock.calls].flat().join('\n');
    log.mockRestore();
    error.mockRestore();
    return { code, said };
  };

  it('measures the same names, then the parity pairs, and names what has no partner', () => {
    const [ours, refs, out] = [mk(), mk(), join(mk(), 'sebelah.json')];
    write(join(ours, 'screen-1440.png'), page(100, 90, card));
    write(join(refs, 'screen-1440.png'), page(100, 90, card));
    write(join(ours, 'V01-desktop-default.png'), page(100, 90, { ...card, x: 51 }));
    write(join(refs, 'D01.png'), page(100, 90, card));
    write(join(refs, 'screen-390.png'), page(100, 90, card));
    for (const [dir, fps] of [[ours, 25], [refs, 50]] as const) {
      mkdirSync(join(dir, 'open'));
      // Not zero-padded: frame 10 must come after frame 9.
      slide(200, fps).forEach((p, i) => write(join(dir, 'open', `${i + 1}.png`), p as Picture & { data: Buffer }));
    }
    writeFileSync(join(refs, 'open/frames.json'), '{"framesPerSecond": 50}');

    const { code, said } = run(ours, refs, out);
    expect(code, said).toBe(0);
    const report = JSON.parse(readFileSync(out, 'utf8')) as SebelahReport;
    expect(report.shots.map((s) => [s.ours, s.reference, s.pixelsMatchPercent])).toEqual([
      ['screen-1440.png', 'screen-1440.png', 100],
      ['V01-desktop-default.png', 'D01.png', 99.55],
    ]);
    expect(report.motion.map((m) => [m.name, m.ours.framesPerSecond, m.reference.framesPerSecond])).toEqual([['open', 25, 50]]);
    for (const m of [report.motion[0]!.ours, report.motion[0]!.reference]) {
      expect(Math.abs(m.milliseconds - 200)).toBeLessThanOrEqual(1000 / m.framesPerSecond);
    }
    expect(report.withoutPartner).toEqual({ ours: [], reference: ['screen-390.png'] });
    expect(report.limits).toEqual(JSON.parse(readFileSync('alat/sebelah/config.json', 'utf8')).measure);
    expect(readFileSync(out, 'utf8')).not.toContain(refs);
    expect(said).toContain('without a partner: ours 0, reference 1');
  }, 30_000); // Writes and reads about 90 PNG files; a busy machine needs more than the default 5 s.

  it('gives a strip the same numbers as its frames in separate files', () => {
    const [ours, refs, out] = [mk(), mk(), join(mk(), 'sebelah.json')];
    const frames = slide(200, 50);
    for (const dir of [ours, refs]) mkdirSync(join(dir, 'open'));
    frames.forEach((p, i) => write(join(ours, 'open', `${i + 1}.png`), p as Picture & { data: Buffer }));
    writeFileSync(join(ours, 'open/frames.json'), '{"framesPerSecond": 50}');
    const { strip, shownFor } = joinFrames(frames);
    write(join(refs, 'open/strip.png'), strip as Picture & { data: Buffer });
    writeFileSync(join(refs, 'open/frames.json'), JSON.stringify({ framesPerSecond: 50, shownFor }));

    const { code, said } = run(ours, refs, out);
    expect(code, said).toBe(0);
    const [pair] = (JSON.parse(readFileSync(out, 'utf8')) as SebelahReport).motion;
    expect(pair!.reference).toEqual(pair!.ours);
    expect(pair!.reference.frames).toBe(frames.length);

    write(join(refs, 'open/1.png'), page(160, 40, { ...card, y: 10 }));
    expect(run(ours, refs, out)).toMatchObject({ code: 1, said: expect.stringContaining('holds 2 PNG files') });
  }, 30_000);

  it('names every problem and writes no file', () => {
    const [ours, refs, out] = [mk(), mk(), join(mk(), 'sebelah.json')];
    write(join(ours, 'a.png'), page(100, 90, card));
    write(join(refs, 'a.png'), page(50, 90, { ...card, x: 0 }));
    write(join(ours, 'b.png'), page(100, 90, card));
    writeFileSync(join(refs, 'b.png'), 'not a picture');
    const { code, said } = run(ours, refs, out);
    expect(code).toBe(1);
    expect(said).toMatch(/a\.png: sizes differ/);
    expect(said).toMatch(/b\.png: not a readable PNG/);
    expect(existsSync(out)).toBe(false);
    expect(run(mk(), refs, out)).toMatchObject({ code: 1, said: expect.stringContaining('nothing to measure') });
  });
});

describe('openly licensed references', () => {
  const tracked: GitRunner = (_root, args) => ({ status: args[0] === 'check-ignore' ? 1 : 0, stdout: '' });

  it('accepts only the exact listed folder, and only with its LICENSE file', () => {
    const root = mk();
    for (const d of ['practice/inner', 'other']) mkdirSync(join(root, d), { recursive: true });
    const check = (dir: string) => () => assertReference(root, join(root, dir), ['practice'], tracked);
    expect(check('practice')).toThrow(/no LICENSE file/);
    for (const d of ['practice', 'practice/inner', 'other']) writeFileSync(join(root, d, 'LICENSE'), 'MIT');
    expect(check('practice')).not.toThrow();
    expect(check('practice/inner')).toThrow(/not ignored by git/);
    expect(check('other')).toThrow(/not ignored by git/);
  });
});
