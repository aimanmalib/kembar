import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import measured from '../../docs/keep-measured.json' with { type: 'json' };

const read = (file: string) => readFileSync(file, 'utf8').replace(/\s+/g, ' ');

describe('the sizes measured on Google’s own screenshots', () => {
  it('stand in the table as they are in the data, each within the stated distance', () => {
    const rows = [...readFileSync('docs/KEEP-MEASURED.md', 'utf8').matchAll(/^\| (.+?) \| ([\d.]+) \| ([\d.]+) \|$/gm)];
    expect(rows.map(([, what, google]) => [what, Number(google)])).toEqual(measured.sizes.map((s) => [s.what, s.google]));
    for (const [, what, google, here] of rows) {
      expect(Math.abs(Number(here) - Number(google)), what).toBeLessThanOrEqual(measured.withinPx + 1e-9);
    }
  });

  it.each(['README.md', 'docs/ROUND-1.md', 'deck/kandungan.json', 'src/data/about.json'])('are counted right in %s', (file) => {
    const said = [...read(file).matchAll(/(\d+) desktop sizes[^.]*? within (\d+) px/g)].map((m) => [Number(m[1]), Number(m[2])]);
    expect(said).toEqual([[measured.sizes.length, measured.withinPx]]);
  });
});
