// /drill shows the two visual drills next to their originals. The pictures are the
// published ones and the numbers are the reports'.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { SebelahReport } from '../../alat/sebelah/ukur.ts';

const read = (file: string) => readFileSync(file, 'utf8');
const page = read('public/drill/index.html');
const percent = (n: number) => `${n === 0 ? '0' : n.toFixed(2)} %`;

describe('/drill', () => {
  it.each([
    ['notes', 'laporan/sebelah.json', 'docs/images/drill-side-by-side.png'],
    ['board', 'laporan/sebelah-kanban.json', 'docs/images/drill-kanban-side-by-side.png'],
  ])('shows the published picture and the numbers of the report: %s', (name, report, picture) => {
    expect(readFileSync(`public/drill/${name}.png`).equals(readFileSync(picture))).toBe(true);
    const { shots } = JSON.parse(read(report)) as SebelahReport;
    const [wide, narrow] = [1440, 390].map((w) => shots.find((s) => s.width === w)!);
    const part = page.split('<section ').find((p) => p.includes(`<h2 id="${name}">`)) ?? '';
    const cells = [...part.matchAll(/<tr><th scope="row">([^<]+)<\/th><td>([^<]+)<\/td><td>([^<]+)<\/td><\/tr>/g)].map((m) => m.slice(1));
    expect(cells).toEqual([
      ['Edges that match', percent(wide!.edgesMatchPercent), percent(narrow!.edgesMatchPercent)],
      ['Pixels that match', percent(wide!.pixelsMatchPercent), percent(narrow!.pixelsMatchPercent)],
      ['Edges, for a blank page', percent(wide!.blankPage.edgesMatchPercent), percent(narrow!.blankPage.edgesMatchPercent)],
    ]);
  });

  it('gives the times of docs/VISUAL-DRILL.md', () => {
    const times = [...read('docs/VISUAL-DRILL.md').matchAll(/Time: (\d+) minutes/g)].map((m) => m[1]);
    expect([...page.matchAll(/<h2 id="\w+">[^<]*, in (\d+) minutes<\/h2>/g)].map((m) => m[1])).toEqual(times);
  });

  it('carries the event label, and no style or script that the site headers refuse', () => {
    expect(page).toMatch(/class="event-label"[^>]*>Clone Hackathon rehearsal · [^<]*not affiliated with Memos/);
    expect(page).not.toMatch(/\sstyle=|<style|\son\w+=|<script(?![^>]*\ssrc="\/drill\/)/i);
  });

  it('is served by its own rules, so a wrong address there is not the app', () => {
    const conf = read('deploy/nginx.conf');
    expect(conf).toContain('try_files /drill/index.html =404;');
    expect(conf).toMatch(/location \/drill\/ \{[^}]*try_files \$uri \$uri\/index\.html =404;/);
  });
});
