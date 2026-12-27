// The visual drill is published in six places. Each number there is the one in
// laporan/sebelah.json, and the picture is the pair those numbers were measured on.
import { readFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';
import { measureShot } from '../../alat/sebelah/measure.ts';
import type { Picture } from '../../alat/sebelah/measure.ts';
import type { SebelahReport } from '../../alat/sebelah/ukur.ts';

const read = (file: string) => readFileSync(file, 'utf8').replace(/\s+/g, ' ');
const report = JSON.parse(readFileSync('laporan/sebelah.json', 'utf8')) as SebelahReport;
const shot = (width: number) => report.shots.find((s) => s.width === width)!;
const [wide, narrow] = [shot(1440), shot(390)];
const percent = (n: number) => `${n === 0 ? '0' : n.toFixed(2)} %`;
const edges = [percent(wide.edgesMatchPercent), percent(narrow.edgesMatchPercent)];

const page = readFileSync('docs/VISUAL-DRILL.md', 'utf8');
const row = (start: string) => {
  const line = page.split('\n').find((l) => l.startsWith(`| ${start}`));
  return line?.split('|').slice(2, -1).map((c) => c.trim());
};

describe('the published numbers of the visual drill', () => {
  it('are the report, in every row of docs/VISUAL-DRILL.md', () => {
    expect(row('Edges that match')).toEqual(edges);
    expect(row('Pixels that match')).toEqual([wide, narrow].map((s) => percent(s.pixelsMatchPercent)));
    expect(row('The same, for a blank page: edges')).toEqual([wide, narrow].map((s) => percent(s.blankPage.edgesMatchPercent)));
    expect(row('The same, for a blank page: pixels')).toEqual([wide, narrow].map((s) => percent(s.blankPage.pixelsMatchPercent)));
    const { ours, reference } = report.motion[0]!;
    expect(row('Side panel opening')).toEqual(['', `${reference.milliseconds} ms and ${ours.milliseconds} ms`]);
    expect(page).toContain(`the panel is ${ours.milliseconds - reference.milliseconds} ms slower`);
  });

  it.each(['README.md', 'docs/ROUND-1.md', 'deck/kandungan.json'])('are the report in %s, and no other percentage of edges', (file) => {
    const said = [...read(file).matchAll(/([\d.]+ %) of edges[^.]*? at 1440 px and ([\d.]+ %) at 390 px/g)].map((m) => [m[1], m[2]]);
    expect(said).toEqual([edges]);
  });

  it('come with the source of the icons and the time', () => {
    const minutes = /(\d+) minutes after the first capture/.exec(read('alat/latihan-visual/bina/HALAMAN.md'))?.[1];
    expect(minutes).toBeDefined();
    expect(page).toContain(`Time: ${minutes} minutes`);
    expect(read('README.md')).toContain(`after ${minutes} minutes`);
    expect(read('docs/ROUND-1.md')).toContain(`in ${minutes} minutes`);
    expect(page).toContain('Lucide');
    // Elsewhere the result and the source of the icons stand in the same paragraph (or slide).
    for (const file of ['README.md', 'docs/ROUND-1.md', 'deck/kandungan.json']) {
      const said = readFileSync(file, 'utf8').split('\n').filter((line) => line.includes(`${edges[0]} of edges`));
      expect(said, file).toHaveLength(1);
      expect(said[0], file).toContain('Lucide');
    }
    expect(read('src/data/about.json')).toContain('docs/VISUAL-DRILL.md');
  });
});

describe('the picture of the visual drill', () => {
  it('holds the reference and the very rebuild that was measured', () => {
    const config = JSON.parse(readFileSync('alat/latihan-visual/config.json', 'utf8')) as { pair: { out: string; gutterPx: number } };
    const both = PNG.sync.read(readFileSync(config.pair.out));
    const { width, height } = wide;
    const half = (left: number): Picture => {
      const out = new PNG({ width, height });
      PNG.bitblt(both, out, left, 0, width, height, 0, 0);
      return out;
    };
    const reference = PNG.sync.read(readFileSync(`alat/latihan-visual/acuan/${wide.reference}`));
    expect(Buffer.compare(half(0).data as Buffer, reference.data)).toBe(0);
    const { ours: _ours, reference: _reference, ...numbers } = wide;
    expect(measureShot(half(width + config.pair.gutterPx), reference, report.limits, 'drill')).toEqual(numbers);
  }, 30_000);
});
