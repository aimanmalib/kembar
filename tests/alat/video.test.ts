import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { CaptureConfig } from '../../alat/tangkap/plan.ts';
import { timeline, validateVideo } from '../../alat/video/plan.ts';
import type { VideoConfig } from '../../alat/video/plan.ts';
import { toPakejDraft, toSrt, toVtt } from '../../alat/video/sari.ts';

const shipped = JSON.parse(readFileSync('alat/video/config.json', 'utf8')) as VideoConfig;
const capture: CaptureConfig = {
  ...(JSON.parse(readFileSync('alat/tangkap/config.json', 'utf8')) as CaptureConfig),
  allowedHosts: ['127.0.0.1', 'clone.test'],
};
// Frozen config so the tests do not lock the shipped captions or timings.
const config: VideoConfig = {
  ...shipped,
  durationMin: 55,
  durationMax: 60,
  scenes: [
    { id: 'a', phase: 'desktop', path: '/', seconds: 20, sari: 'First.', steps: [] },
    { id: 'b', phase: 'desktop', path: '/archive', seconds: 20.5, sari: 'Second.', steps: [] },
    { id: 'c', phase: 'mobile', path: '/', seconds: 17, sari: 'Third.', steps: [] },
  ],
};

describe('video plan (K17)', () => {
  it('accepts 55–60 s with desktop scenes before mobile ones', () => {
    expect(validateVideo(config)).toEqual([]);
  });

  it('the shipped config is recordable', () => {
    expect(validateVideo(shipped)).toEqual([]);
  });

  it('rejects a wrong total, mobile before desktop, duplicates and empty captions', () => {
    const bad: VideoConfig = {
      ...config,
      scenes: [
        { id: 'a', phase: 'mobile', path: '/', seconds: 5, sari: 'x', steps: [] },
        { id: 'a', phase: 'desktop', path: '/', seconds: 5, sari: ' ', steps: [] },
        { id: 'z', phase: 'tablet', path: '/', seconds: 0, sari: 'x', steps: [] },
      ],
    };
    const errors = validateVideo(bad).join('\n');
    expect(errors).toMatch(/duplicate id/);
    expect(errors).toMatch(/desktop first/);
    expect(errors).toMatch(/empty caption/);
    expect(errors).toMatch(/unknown phase tablet/);
    expect(errors).toMatch(/seconds must be > 0/);
    expect(errors).toMatch(/total 10 s outside 55–60 s/);
  });

  it('times scenes back to back and refuses a host that is not ours (K6)', () => {
    const t = timeline(config, 'http://127.0.0.1:4173', capture);
    expect(t.map((s) => [s.start, s.end, s.url])).toEqual([
      [0, 20, 'http://127.0.0.1:4173/'],
      [20, 40.5, 'http://127.0.0.1:4173/archive'],
      [40.5, 57.5, 'http://127.0.0.1:4173/'],
    ]);
    expect(() => timeline(config, 'https://example.com', capture)).toThrow(/example\.com refused/);
  });
});

describe('caption files', () => {
  const t = timeline(config, 'http://127.0.0.1:4173', capture);

  it('writes SubRip with comma milliseconds and WebVTT with dots', () => {
    expect(toSrt(t)).toBe(
      '1\n00:00:00,000 --> 00:00:20,000\nFirst.\n\n2\n00:00:20,000 --> 00:00:40,500\nSecond.\n\n3\n00:00:40,500 --> 00:00:57,500\nThird.\n',
    );
    expect(toVtt(t)).toMatch(/^WEBVTT\n\na\n00:00:00\.000 --> 00:00:20\.000\nFirst\.\n/);
  });

  it('drafts skrip/filem JSON in the shape pakej video reads', () => {
    const d = toPakejDraft(t) as { skrip: { baris: unknown[] }; filem: { tempoh: number; suara: unknown[] } };
    expect(d.skrip.baris[1]).toEqual({ id: 'b', sari: 'Second.' });
    expect(d.filem.tempoh).toBe(57.5);
    expect(d.filem.suara[2]).toEqual({ id: 'c', mula: 40.5 });
  });
});
