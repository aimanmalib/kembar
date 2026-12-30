import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { buildGateReport, mergeReports, parseCommits, summarizeE2e, summarizeRun, siteChecks } from '../../alat/gerbang/report.ts';
import type { PwReport } from '../../alat/gerbang/report.ts';
import { gate } from '../../alat/gerbang/settings.ts';

const ann = (type: string, data: object): { type: string; description: string } => ({ type, description: JSON.stringify(data) });
const run = (projectName: string, status: string, annotations: ReturnType<typeof ann>[], expectedStatus = 'passed') => ({
  projectName,
  expectedStatus,
  status,
  results: [{ status: status === 'expected' ? expectedStatus : 'failed', annotations }],
});

// Frozen shape of a Playwright JSON report (nested suites, two projects).
const report: PwReport = {
  suites: [
    {
      title: 'a.spec.ts',
      specs: [
        {
          title: 'clean view',
          tests: [
            run('chromium-1440', 'expected', [ann(gate.annotations.console, { errors: 0, warnings: 0 }), ann(gate.annotations.axe, { view: 'grid', serious: 0, critical: 0 })]),
            run('webkit-iphone13', 'expected', [ann(gate.annotations.console, { errors: 0, warnings: 0 })]),
          ],
        },
      ],
      suites: [
        {
          title: 'nested',
          specs: [
            {
              title: 'noisy view',
              tests: [
                run('chromium-1440', 'unexpected', [ann(gate.annotations.console, { errors: 1, warnings: 2 }), ann(gate.annotations.axe, { view: 'modal', serious: 1, critical: 1 })]),
                run('webkit-iphone13', 'skipped', []),
              ],
            },
            {
              title: 'guard self-test',
              tests: [run('chromium-1440', 'expected', [ann(gate.annotations.console, { errors: 0, warnings: 5 })], 'failed')],
            },
          ],
        },
      ],
    },
  ],
};

// Frozen shape of a Vitest JSON report (the fields the report reads).
const vitest = { numTotalTests: 11, numPassedTests: 7, numFailedTests: 1, numPendingTests: 3, testResults: [{}, {}] };

const temps: string[] = [];
afterEach(() => {
  for (const dir of temps.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe('summarizeE2e', () => {
  it('tallies passes per project through nested suites', () => {
    const s = summarizeE2e(report, gate);
    expect(s.projects['chromium-1440']).toEqual({ passed: 2, failed: 1, flaky: 0, skipped: 0 });
    expect(s.projects['webkit-iphone13']).toEqual({ passed: 1, failed: 0, flaky: 0, skipped: 1 });
    expect(s.total).toBe(5);
    expect(s.passed).toBe(3);
  });

  it('sums console and axe annotations and leaves out expected-failure self-tests', () => {
    const s = summarizeE2e(report, gate);
    expect(s.console).toEqual({ errors: 1, warnings: 2, testsChecked: 3 });
    expect(s.axe).toEqual({ serious: 1, critical: 1, views: 2 });
    expect(s.expectedFailures).toBe(1);
  });

  it('reads annotations from the last retry, not the first', () => {
    const retried: PwReport = {
      suites: [{ specs: [{ title: 'flaky', tests: [{
        projectName: 'chromium-1440', expectedStatus: 'passed', status: 'flaky',
        results: [
          { status: 'failed', annotations: [ann(gate.annotations.console, { errors: 3, warnings: 0 })] },
          { status: 'passed', annotations: [ann(gate.annotations.console, { errors: 0, warnings: 0 })] },
        ],
      }] }] }],
    };
    const s = summarizeE2e(retried, gate);
    expect(s.console.errors).toBe(0);
    expect(s.projects['chromium-1440']?.flaky).toBe(1);
  });
});

describe('summarizeRun', () => {
  const axe = { view: 'grid', serious: 1, critical: 0 };
  const firefox = run(gate.report.smoke.project, 'expected', [ann(gate.annotations.console, { errors: 0, warnings: 4 }), ann(gate.annotations.axe, axe)]);
  // The same test beside its Chromium run, and once more in a nested suite.
  const three: PwReport = { suites: [...report.suites!, { specs: [{ title: 'clean view', tests: [run('chromium-1440', 'expected', []), firefox] }], suites: [{ specs: [{ title: 'deep', tests: [firefox] }] }] }] };

  it('counts the smoke project apart and leaves the sum of the whole suite as it was', () => {
    const { e2e, smoke } = summarizeRun(three, gate);
    expect(Object.keys(e2e.projects)).toEqual(gate.report.projects);
    expect([e2e.passed, e2e.total]).toEqual([4, 6]);
    expect(e2e.axe.views).toBe(2);
    expect(smoke.projects).toEqual({ [gate.report.smoke.project]: { passed: 2, failed: 0, flaky: 0, skipped: 0 } });
    expect([smoke.passed, smoke.total, smoke.axe.views]).toEqual([2, 2, 2]);
  });

  it('still lets a problem in the smoke project fail C01 and C02', () => {
    const base = { now: 'now', e2eSource: 'x.json', unit: null, commits: null, sizes: null, gate };
    const [without, withIt] = [buildGateReport({ ...base, e2e: report }), buildGateReport({ ...base, e2e: three })];
    expect(withIt.C01! - without.C01!).toBe(8);
    expect(withIt.C02! - without.C02!).toBe(2);
  });
});

describe('mergeReports', () => {
  it('adds up two reports run apart, one per project', () => {
    const merged = summarizeE2e(mergeReports([report, report]), gate);
    expect(merged.total).toBe(2 * summarizeE2e(report, gate).total);
    expect(mergeReports([{}, report]).suites).toHaveLength(1);
  });
});

describe('buildGateReport', () => {
  it('writes C01 and C02 as totals when an e2e report exists', () => {
    const r = buildGateReport({ now: 'now', e2e: report, e2eSource: 'x.json', unit: null, commits: null, sizes: null, gate });
    expect(r.C01).toBe(3);
    expect(r.C02).toBe(2);
  });

  it('writes null, not zero, when no e2e report was found', () => {
    const r = buildGateReport({ now: 'now', e2e: null, e2eSource: 'x.json', unit: null, commits: null, sizes: null, gate });
    expect(r.C01).toBeNull();
    expect(r.C02).toBeNull();
    expect(r.e2e).toBeNull();
  });

  it('carries the unit test counts, or null when no unit report was found', () => {
    const base = { now: 'now', e2e: null, e2eSource: null, commits: null, sizes: null, gate };
    expect(buildGateReport({ ...base, unit: vitest }).unit).toEqual({ files: 2, passed: 7, failed: 1, skipped: 3 });
    expect(buildGateReport({ ...base, unit: null }).unit).toBeNull();
  });
});

describe('parseCommits', () => {
  it('returns count and first/last commit in order', () => {
    const a = 'a'.repeat(40);
    const b = 'b'.repeat(40);
    const r = parseCommits(`${a}\t2026-12-03T10:00:00+08:00\n${b}\t2026-12-05T10:00:00+08:00\n`, false);
    expect(r).toEqual({ count: 2, shallow: false, first: { sha: a, date: '2026-12-03T10:00:00+08:00' }, last: { sha: b, date: '2026-12-05T10:00:00+08:00' } });
  });

  it('ignores junk lines and handles an empty log', () => {
    expect(parseCommits('not a commit\n\n', true)).toEqual({ count: 0, shallow: true, first: null, last: null });
  });
});

// These start node and git; a busy machine needs longer than the default 5 s.
describe('npm run laporan (cli)', { timeout: 60_000 }, () => {
  const cleanEnv = () => Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));

  it('writes both gerbang.json and pariti.json', () => {
    const dir = mkdtempSync(join(tmpdir(), 'kembar-laporan-'));
    temps.push(dir);
    const e2e = join(dir, 'e2e.json');
    writeFileSync(e2e, JSON.stringify(report));
    const unit = join(dir, 'unit.json');
    writeFileSync(unit, JSON.stringify(vitest));
    const out = join(dir, 'out');
    const parity = join(dir, 'PARITY.md');
    writeFileSync(parity, `# x\n${gate.report.readme.tableStart}\nold\n${gate.report.readme.tableEnd}\nrest\n`);
    const site = join(dir, 'checks.json');
    const res = spawnSync(process.execPath, ['alat/gerbang/cli.ts', '--e2e', e2e, '--unit', unit, '--out', out, '--parity', parity, '--site', site], { encoding: 'utf8', env: cleanEnv() });
    expect(res.status, res.stderr).toBe(0);
    const g = JSON.parse(readFileSync(join(out, 'gerbang.json'), 'utf8'));
    const p = JSON.parse(readFileSync(join(out, 'pariti.json'), 'utf8'));
    expect(g.C01).toBe(3);
    expect(g.C02).toBe(2);
    expect(g.unit).toEqual({ files: 2, passed: 7, failed: 1, skipped: 3 });
    expect(JSON.parse(readFileSync(site, 'utf8'))).toEqual(siteChecks(g));
    expect(p.items).toBeGreaterThan(0);
    expect(p.categories.map((c: { id: string }) => c.id)).toEqual(['V', 'W', 'M', 'C']);
    // Status comes from the run: C01 is 3 here, so C01 fails; nothing named in the fake report passes.
    expect(p.status.find((v: { id: string }) => v.id === 'C01').status).toBe('fail');
    expect(p.status.find((v: { id: string }) => v.id === 'W01').status).toBe('todo');
    const text = readFileSync(parity, 'utf8');
    expect(text).toContain('| Category | Weight |');
    expect(text).not.toContain('\nold\n');
    expect(text.endsWith('rest\n')).toBe(true);
  });

  it('still writes both files with null C01/C02 when the e2e report is missing', () => {
    const dir = mkdtempSync(join(tmpdir(), 'kembar-laporan-'));
    temps.push(dir);
    const res = spawnSync(process.execPath, ['alat/gerbang/cli.ts', '--e2e', join(dir, 'none.json'), '--out', dir, '--parity', join(dir, 'none.md')], { encoding: 'utf8', env: cleanEnv() });
    expect(res.status, res.stderr).toBe(0);
    expect(JSON.parse(readFileSync(join(dir, 'gerbang.json'), 'utf8')).C01).toBeNull();
    expect(JSON.parse(readFileSync(join(dir, 'pariti.json'), 'utf8')).versi).toBe(1);
  });
});
