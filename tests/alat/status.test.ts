import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { between, readmeHolds, renderParityTable, replaceBetween } from '../../alat/gerbang/readme.ts';
import type { PwReport } from '../../alat/gerbang/report.ts';
import { gate } from '../../alat/gerbang/settings.ts';
import { deriveStatuses, e2eOutcomes, everyItemE2ePasses } from '../../alat/gerbang/status.ts';
import type { Evidence } from '../../alat/gerbang/status.ts';
import { DEFAULT_DOC, loadConfig, loadDoc } from '../../alat/pariti/io.ts';
import type { ParityConfig, ParityDoc, ParityItem } from '../../alat/pariti/schema.ts';
import { score } from '../../alat/pariti/score.ts';

const t = (projectName: string, status: string) => ({ projectName, expectedStatus: 'passed', status, results: [] });

// Frozen shape of a Playwright JSON report: root suite = file, nested = describe.
const report: PwReport = {
  suites: [
    {
      title: 'a.spec.ts',
      specs: [{ title: 'top ok', tests: [t('chromium-1440', 'expected'), t('webkit-iphone13', 'skipped')] }],
      suites: [
        {
          title: 'desktop',
          specs: [
            { title: 'flaky ok', tests: [t('chromium-1440', 'flaky')] },
            { title: 'broken', tests: [t('chromium-1440', 'unexpected'), t('webkit-iphone13', 'expected')] },
            { title: 'skipped only', tests: [t('chromium-1440', 'skipped')] },
          ],
        },
      ],
    },
  ],
};

const config: ParityConfig = {
  categories: { W: { name: 'Workflow', weight: 25 }, C: { name: 'Code quality', weight: 15, bukti: 'spec' } },
  viewports: { desktop: { width: 1440, height: 900, dpr: 1, label: 'd' } },
  statuses: ['todo', 'pass', 'fail'],
  defaultState: 'default',
  board: { title: 'b', colors: {} },
};

function item(id: string, over: Partial<ParityItem> = {}, bukti: Partial<ParityItem['bukti']> = {}): ParityItem {
  return {
    id,
    kategori: id[0] as string,
    berat: 1,
    keterangan: id,
    viewport: ['desktop'],
    status: 'todo',
    bukti: { e2e: [], kita: [], rujukan: [], ...bukti },
    ...over,
  };
}

const doc = (items: ParityItem[]): ParityDoc => ({ versi: 1, sumber: 'test', item: items });
const outcomes = e2eOutcomes(report, 'e2e');
const ev = (over: Partial<Evidence> = {}): Evidence => ({ outcomes, measures: {}, kitaExists: () => true, ...over });
const statusOf = (d: ParityDoc, e: Evidence, id: string) => deriveStatuses(d, e).verdicts.find((v) => v.id === id)!;

describe('e2eOutcomes', () => {
  it('keys tests as <testDir>/<file> › <describe> › <title> and counts flaky as passed', () => {
    expect(outcomes.get('e2e/a.spec.ts › top ok')).toEqual({ passed: 1, failed: 0 });
    expect(outcomes.get('e2e/a.spec.ts › desktop › flaky ok')).toEqual({ passed: 1, failed: 0 });
    expect(outcomes.get('e2e/a.spec.ts › desktop › broken')).toEqual({ passed: 1, failed: 1 });
    expect(outcomes.get('e2e/a.spec.ts › desktop › skipped only')).toEqual({ passed: 0, failed: 0 });
  });
});

describe('deriveStatuses', () => {
  const W = (e2e: string[], over: Partial<ParityItem> = {}) => item('W01', over, { e2e, kita: ['W01.png'], rujukan: ['H02'] });

  it('passes an item only when every named e2e test passed', () => {
    expect(statusOf(doc([W(['e2e/a.spec.ts › top ok', 'e2e/a.spec.ts › desktop › flaky ok'])]), ev(), 'W01').status).toBe('pass');
  });

  it('fails when one named test failed in any project, even if it passed in another', () => {
    const v = statusOf(doc([W(['e2e/a.spec.ts › top ok', 'e2e/a.spec.ts › desktop › broken'])]), ev(), 'W01');
    expect(v.status).toBe('fail');
    expect(v.sebab).toContain('broken');
  });

  it('stays todo when a named test is missing, only skipped, or there is no report', () => {
    expect(statusOf(doc([W(['e2e/a.spec.ts › renamed'])]), ev(), 'W01').status).toBe('todo');
    expect(statusOf(doc([W(['e2e/a.spec.ts › desktop › skipped only'])]), ev(), 'W01').status).toBe('todo');
    expect(statusOf(doc([W(['e2e/a.spec.ts › top ok'])]), ev({ outcomes: null }), 'W01').status).toBe('todo');
    expect(statusOf(doc([W([])]), ev(), 'W01').status).toBe('todo');
  });

  it('ignores a hand-set pass and keeps a hand-set fail', () => {
    expect(statusOf(doc([W([], { status: 'pass' })]), ev(), 'W01').status).toBe('todo');
    expect(statusOf(doc([W(['e2e/a.spec.ts › top ok'], { status: 'fail' })]), ev(), 'W01').status).toBe('fail');
  });

  it('drops screenshots missing on disk, so the item is not scored as a pass', () => {
    const d = doc([W(['e2e/a.spec.ts › top ok'])]);
    const { doc: derived, verdicts } = deriveStatuses(d, ev({ kitaExists: () => false }));
    expect(verdicts[0]?.sebab).toContain('screenshot missing');
    expect(score(derived, config).passed).toBe(0);
    expect(score(deriveStatuses(d, ev()).doc, config).passed).toBe(1);
  });

  it('decides measured items from gate measures: true pass, false fail, null or unknown todo', () => {
    const c = (ukur: string[]) => doc([item('C01', { ukur })]);
    expect(statusOf(c(['C01']), ev({ measures: { C01: true } }), 'C01').status).toBe('pass');
    expect(statusOf(c(['C01']), ev({ measures: { C01: false } }), 'C01').status).toBe('fail');
    expect(statusOf(c(['C01']), ev({ measures: { C01: null } }), 'C01').status).toBe('todo');
    expect(statusOf(c(['nope']), ev({ measures: {} }), 'C01').status).toBe('todo');
  });
});

describe('spec categories', () => {
  it('count every item without a reference and pass on status alone', () => {
    const d = doc([item('C01', { status: 'pass' }), item('C02'), item('W01', { status: 'pass' }, { e2e: ['x'], kita: ['k'] })]);
    const s = score(d, config);
    const c = s.categories.find((x) => x.id === 'C')!;
    expect(c.counted).toBe(2);
    expect(c.passed).toBe(1);
    // W01 has no reference, so it is not counted and W stays out of the percent.
    expect(s.categories.find((x) => x.id === 'W')!.counted).toBe(0);
    expect(s.percent).toBe(50);
  });
});

describe('everyItemE2ePasses', () => {
  it('is null without a report and false when any item of the category is not a pass', () => {
    const ok = item('W01', {}, { e2e: ['e2e/a.spec.ts › top ok'] });
    expect(everyItemE2ePasses(doc([ok]), 'W', null)).toBeNull();
    expect(everyItemE2ePasses(doc([ok]), 'W', outcomes)).toBe(true);
    expect(everyItemE2ePasses(doc([ok, item('W02')]), 'W', outcomes)).toBe(false);
  });
});

describe('the parity table', () => {
  const { start, end } = { start: gate.report.readme.tableStart, end: gate.report.readme.tableEnd };

  it('replaces only the text between the markers and refuses missing markers', () => {
    const text = `a\n${start}\nold\n${end}\nb\n`;
    expect(replaceBetween(text, start, end, 'new')).toBe(`a\n${start}\nnew\n${end}\nb\n`);
    expect(replaceBetween('a', start, end, 'new')).toBeNull();
    expect(between(`${start}\n x \n${end}`, start, end)).toBe('x');
  });

  it('readmeHolds needs every string and every companion file', () => {
    expect(readmeHolds('## A ## B', ['## A', '## B'], [true])).toBe(true);
    expect(readmeHolds('## A', ['## A', '## B'], [true])).toBe(false);
    expect(readmeHolds('## A', ['## A'], [false])).toBe(false);
  });

  it('in docs/PARITY.md equals the table rendered from the committed laporan/pariti.json', () => {
    const parity = JSON.parse(readFileSync('laporan/pariti.json', 'utf8'));
    const page = readFileSync(gate.report.readme.tableFile, 'utf8');
    expect(between(page, start, end)).toBe(renderParityTable(parity));
  });

  it('the committed parity report scores the checklist with derived statuses', () => {
    const parity = JSON.parse(readFileSync('laporan/pariti.json', 'utf8'));
    expect(Array.isArray(parity.status)).toBe(true);
    expect(parity.status).toHaveLength(parity.items);
    // A renamed test or a missing describe in a latihan.json name shows up here, not as a silent todo.
    const lost = parity.status.filter((v: { sebab: string }) => v.sebab.startsWith('e2e not in report'));
    expect(lost).toEqual([]);
  });
});

describe('latihan.json evidence names', () => {
  const config = loadConfig();
  const { doc: d } = loadDoc(DEFAULT_DOC, config);
  const sources = readdirSync(gate.report.testDir)
    .filter((f) => f.endsWith('.spec.ts'))
    .map((f) => ({ f, text: readFileSync(`${gate.report.testDir}/${f}`, 'utf8') }));

  it('every named e2e test exists in its spec file with that title', () => {
    for (const i of d!.item) {
      for (const name of i.bukti.e2e) {
        const [file, ...path] = name.split(' › ');
        const src = sources.find((s) => `${gate.report.testDir}/${s.f}` === file);
        expect(src, `${i.id}: ${name}`).toBeDefined();
        const title = path[path.length - 1]!;
        expect(src!.text.includes(`'${title}'`) || src!.text.includes(`\`${title}\``), `${i.id}: ${title}`).toBe(true);
      }
    }
  });
});
