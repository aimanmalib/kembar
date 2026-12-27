// Two visual drills are published. Each number is the one in laporan/sebelah.json (a
// notes app) or laporan/sebelah-kanban.json (a Kanban board), and each picture is the
// pair those numbers were measured on.
import { readFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';
import { measureShot } from '../../alat/sebelah/measure.ts';
import type { Picture } from '../../alat/sebelah/measure.ts';
import type { SebelahReport } from '../../alat/sebelah/ukur.ts';

const read = (file: string) => readFileSync(file, 'utf8').replace(/\s+/g, ' ');
const load = (file: string) => {
  const report = JSON.parse(readFileSync(file, 'utf8')) as SebelahReport;
  const shot = (width: number) => report.shots.find((s) => s.width === width)!;
  return { report, wide: shot(1440), narrow: shot(390) };
};
type Drill = ReturnType<typeof load>;
const notes = load('laporan/sebelah.json');
const kanban = load('laporan/sebelah-kanban.json');
const percent = (n: number) => `${n === 0 ? '0' : n.toFixed(2)} %`;
const edgesOf = ({ wide, narrow }: Drill) => [percent(wide.edgesMatchPercent), percent(narrow.edgesMatchPercent)];
const edges = edgesOf(notes);
const kanbanEdges = edgesOf(kanban);

const parts = readFileSync('docs/VISUAL-DRILL.md', 'utf8').split('\n## A second drill: a Kanban board\n');
const [page, second] = [parts[0]!, parts[1] ?? ''];
const row = (part: string, start: string) => {
  const line = part.split('\n').find((l) => l.startsWith(`| ${start}`));
  return line?.split('|').slice(2, -1).map((c) => c.trim());
};

describe('the published numbers of the visual drill', () => {
  it.each([['first', page, notes], ['second', second, kanban]] as const)('are the report, in every row of the %s part of docs/VISUAL-DRILL.md', (_name, part, drill) => {
    const { wide, narrow } = drill;
    const plain = (n: number) => (part === second ? `${n} %` : percent(n));
    expect(row(part, 'Edges that match')).toEqual(edgesOf(drill));
    expect(row(part, 'Pixels that match')).toEqual([wide, narrow].map((s) => plain(s.pixelsMatchPercent)));
    expect(row(part, 'The same, for a blank page: edges')).toEqual([wide, narrow].map((s) => percent(s.blankPage.edgesMatchPercent)));
    expect(row(part, 'The same, for a blank page: pixels')).toEqual([wide, narrow].map((s) => percent(s.blankPage.pixelsMatchPercent)));
  });

  it('give the length of the one movement that was measured', () => {
    const { ours, reference } = notes.report.motion[0]!;
    expect(row(page, 'Side panel opening')).toEqual(['', `${reference.milliseconds} ms and ${ours.milliseconds} ms`]);
    expect(page).toContain(`the panel is ${ours.milliseconds - reference.milliseconds} ms slower`);
  });

  // The second drill was measured elsewhere, so nothing else would notice other limits.
  it('were measured under the same limits in both drills', () => {
    expect(kanban.report.limits).toEqual(notes.report.limits);
  });

  it('of the second drill come with one time, everywhere', () => {
    const minutes = /Time: (\d+) minutes/.exec(second)?.[1];
    expect(minutes).toBeDefined();
    expect(read('README.md')).toContain(`Kanban board, in ${minutes} minutes: ${kanbanEdges[0]} of edges`);
    expect(read('docs/ROUND-1.md')).toContain(`from pictures in ${minutes} minutes: ${kanbanEdges[0]} of edges`);
    expect(read('deck/kandungan.json')).toContain(`A Kanban board, ${minutes} minutes: ${kanbanEdges.join(' and ')}.`);
  });

  it.each([
    ['README.md', [edges, kanbanEdges]],
    ['docs/ROUND-1.md', [edges, kanbanEdges]],
    ['deck/kandungan.json', [edges]],
  ])('are the reports in %s, and no other percentage of edges', (file, published) => {
    const said = [...read(file).matchAll(/([\d.]+ %) of edges[^.]*? at 1440 px and ([\d.]+ %) at 390 px/g)].map((m) => [m[1], m[2]]);
    expect(said).toEqual(published);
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

const cut = (both: PNG, left: number, width: number, height: number): PNG => {
  const out = new PNG({ width, height });
  PNG.bitblt(both, out, left, 0, width, height, 0, 0);
  return out;
};

describe('the pictures of the visual drills', () => {
  const { pair } = JSON.parse(readFileSync('alat/latihan-visual/config.json', 'utf8')) as { pair: { out: string; gutterPx: number } };

  // Each picture holds the reference on the left and the very rebuild that was measured.
  it.each([
    ['notes app', pair.out, page, notes],
    ['Kanban board', 'docs/images/drill-kanban-side-by-side.png', second, kanban],
  ] as const)('give the published numbers when measured again: %s', (_name, file, part, { report, wide }) => {
    expect(part).toContain(`](${file.replace('docs/', '')})`);
    const both = PNG.sync.read(readFileSync(file));
    const { width, height, ours: _ours, reference: _reference, ...numbers } = wide;
    expect([both.width, both.height]).toEqual([2 * width + pair.gutterPx, height]);
    const [reference, rebuild]: Picture[] = [0, width + pair.gutterPx].map((left) => cut(both, left, width, height));
    expect(measureShot(rebuild!, reference!, report.limits, 'drill')).toEqual({ width, height, ...numbers });
  }, 30_000);

  it('shows the reference picture itself, for the notes app', () => {
    const { width, height, reference } = notes.wide;
    const left = cut(PNG.sync.read(readFileSync(pair.out)), 0, width, height);
    expect(Buffer.compare(left.data, PNG.sync.read(readFileSync(`alat/latihan-visual/acuan/${reference}`)).data)).toBe(0);
  });
});
