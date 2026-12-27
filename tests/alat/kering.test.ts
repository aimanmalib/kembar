import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { loadBenihConfig } from '../../alat/benih/cli.ts';
import { formatSummary, planStages, runStages, summarise } from '../../alat/benih/kering.ts';
import type { BenihConfig } from '../../alat/benih/benih.ts';

// Fixed config so the tests pin the planner's shape, not the values in config.json.
const config: BenihConfig = {
  ...loadBenihConfig(),
  installCommand: ['npm', 'ci'],
  checkCommands: [['npm', 'run', 'build'], ['npx', 'vitest', 'run', '--reporter=dot']],
  dryRun: {
    budgetMinutes: 20,
    e2eCommand: ['npx', 'playwright', 'test'],
    e2ePort: 4999,
    toolsCommand: ['node', '{kit}/tools.ts'],
    toolsPort: 4998,
    imageBuilder: '~/bin/builder.sh',
    imageTag: 'seed-test:dry',
    imageExclude: ['node_modules', 'dist'],
  },
};
const dirs: string[] = [];
afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));

describe('dry run plan', () => {
  it('runs install and checks only by default', () => {
    const stages = planStages(config, { e2e: false, image: false, home: '/h', kit: '/kit' });
    expect(stages.map((s) => s.name)).toEqual(['install', 'npm run build', 'npx vitest run']);
  });

  it('adds e2e on its own port and an image stage that cleans up its tag', () => {
    const stages = planStages(config, { e2e: true, image: true, home: '/h', kit: '/kit' });
    const e2e = stages.find((s) => s.name === 'e2e')!;
    expect(e2e.env).toEqual({ E2E_PORT: '4999' });
    const tools = stages.find((s) => s.name === 'kit tools')!;
    expect(tools.argv).toEqual(['node', '/kit/tools.ts']);
    expect(tools.env).toEqual({ E2E_PORT: '4998' });
    const image = stages.at(-1)!;
    expect(image.name).toBe('docker image');
    expect(image.argv.slice(-2)).toEqual(['/h/bin/builder.sh', 'seed-test:dry']);
    expect(image.argv[2]).toContain('--exclude=./node_modules --exclude=./dist');
    expect(image.argv[2]).toContain('-f deploy/Dockerfile');
    expect(image.cleanup).toEqual(['docker', 'image', 'rm', '-f', 'seed-test:dry']);
  });

  it('the shipped config budgets 20 minutes and keeps the image tag apart from the live site', () => {
    const shipped = loadBenihConfig().dryRun;
    expect(shipped.budgetMinutes).toBe(20);
    expect(shipped.imageTag.split(':')[0]).not.toBe('kembar');
  });
});

describe('dry run summary', () => {
  it('fails over budget even when every stage passed', () => {
    const s = summarise([{ name: 'install', seconds: 700, ok: true }, { name: 'e2e', seconds: 600, ok: true }], 20);
    expect(s.totalSeconds).toBe(1300);
    expect(s.withinBudget).toBe(false);
    expect(s.ok).toBe(false);
    expect(formatSummary(s)).toMatch(/OVER BUDGET in 1300 s \(budget 1200 s\)/);
  });

  it('fails when a stage failed inside the budget', () => {
    const s = summarise([{ name: 'install', seconds: 10, ok: false }], 20);
    expect(s.ok).toBe(false);
    expect(formatSummary(s)).toMatch(/FAIL install/);
    expect(formatSummary(s)).toMatch(/dry run FAILED/);
  });
});

describe('running stages', () => {
  it('stops at the first failure and still runs the cleanup', () => {
    const dir = mkdtempSync(join(tmpdir(), 'kering-test-'));
    dirs.push(dir);
    const logs: string[] = [];
    const results = runStages(dir, [
      { name: 'a', argv: ['true'] },
      { name: 'b', argv: ['sh', '-c', 'echo boom; exit 3'], cleanup: ['touch', 'cleaned'] },
      { name: 'c', argv: ['true'] },
    ], (t) => logs.push(t));
    expect(results.map((r) => [r.name, r.ok])).toEqual([['a', true], ['b', false]]);
    expect(logs.join('')).toMatch(/exited 3[\s\S]*boom/);
    expect(runStages(dir, [{ name: 'check', argv: ['test', '-f', 'cleaned'] }])[0]!.ok).toBe(true);
  });
});
