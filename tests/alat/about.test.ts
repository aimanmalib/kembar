// The /about page: its sentences have every value they name, its numbers are the
// report's, and what it tells a visitor to do exists.
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { siteChecks } from '../../alat/gerbang/report.ts';
import { countOrNo, duration, fill, pieces, readSeed } from '../../src/about/text.ts';
import about from '../../src/data/about.json' with { type: 'json' };
import settings from '../../src/data/checkRun.json' with { type: 'json' };
import checks from '../../src/data/checks.json' with { type: 'json' };
import shortcuts from '../../src/data/shortcuts.json' with { type: 'json' };

describe('about page', () => {
  it('shows the results of the last report (npm run laporan writes them)', () => {
    expect(checks).toEqual(siteChecks(JSON.parse(readFileSync('laporan/gerbang.json', 'utf8'))));
  });

  it('writes no results when a report is missing', () => {
    expect(siteChecks({ unit: null, e2e: null })).toBeNull();
  });

  it('names only keys the app has', () => {
    const keys = new Set(shortcuts.groups.flatMap((g) => g.shortcuts).flatMap((s) => s.keys as string[][]).filter((c) => c.length === 1).map((c) => (c[0] as string).toLowerCase()));
    const named = about.try.steps.flatMap(pieces).flatMap((p) => (p.kind === 'key' ? [p.text.toLowerCase()] : []));
    expect(named.length).toBeGreaterThan(0);
    for (const key of named) expect([...keys], key).toContain(key);
  });

  it('links to files of this repository', () => {
    for (const { url } of about.links.items) {
      const file = /\/blob\/main\/(.+)$/.exec(url)?.[1];
      if (file) expect(existsSync(file), file).toBe(true);
    }
  });

  it('keeps the checkpoints on whole steps, so the last change is compared too', () => {
    expect(settings.changes % settings.checkpointEvery).toBe(0);
  });
});

describe('sentences', () => {
  it('fill in values and refuse a missing one', () => {
    expect(fill('{n} changes', { n: 2000 })).toBe('2,000 changes');
    expect(() => fill('{n} changes', {})).toThrow('{n}');
    expect([countOrNo(0), countOrNo(3)]).toEqual(['No', 3]);
  });

  it('say how long the checks took: milliseconds below one second, never "0 s"', () => {
    const said = [49, 126.4, 999, 999.6, 1000, 1200, 2960].map((ms) => duration(ms, about.checks.time, settings.secondsFromMs));
    expect(said).toEqual(['49 ms', '126 ms', '999 ms', '1 s', '1 s', '1.2 s', '3 s']);
  });

  it('split into text, keys and links', () => {
    expect(pieces('Go to [the notes](/) and press `?`.')).toEqual([
      { kind: 'text', text: 'Go to ' },
      { kind: 'link', text: 'the notes', to: '/' },
      { kind: 'text', text: ' and press ' },
      { kind: 'key', text: '?' },
      { kind: 'text', text: '.' },
    ]);
  });

  it('take a whole seed within the limit', () => {
    expect(['0', ' 42 ', '999'].map((s) => readSeed(s, 999))).toEqual([0, 42, 999]);
    expect(['', '-1', '1.5', 'abc', '1000'].map((s) => readSeed(s, 999))).toEqual([null, null, null, null, null]);
  });
});
