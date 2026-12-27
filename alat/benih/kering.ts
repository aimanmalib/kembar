// Finale seed dry run (ADR 0007): generate into a temp folder, then time each stage
// (npm ci, build, typecheck, unit, optional e2e, optional Docker image) against the
// budget in config.json. Planning and summarising are pure; run() does the I/O.

import { spawnSync } from 'node:child_process';
import type { BenihConfig } from './benih.ts';

export interface DryRunConfig {
  /** Whole dry run must finish inside this many minutes, so setup stays a small part of the 72 hours. */
  budgetMinutes: number;
  e2eCommand: string[];
  /** Port for the generated project's preview server, apart from the kit's own e2e port. */
  e2ePort: number;
  /** Runs the kit's own tools on the generated project from outside it (ADR 0055); `{kit}` = this repository. */
  toolsCommand: string[];
  toolsPort: number;
  /** Image builder script, `~` = $HOME (host only; CI skips the image stage). */
  imageBuilder: string;
  /** Local tag for the throwaway image; removed again after the stage. */
  imageTag: string;
  /** Paths left out of the image build context. */
  imageExclude: string[];
}

export interface Stage {
  name: string;
  argv: string[];
  env?: Record<string, string>;
  /** Command run after the stage whatever its result (cleanup). */
  cleanup?: string[];
}

export interface StageResult {
  name: string;
  seconds: number;
  ok: boolean;
}

export interface DryRunSummary {
  stages: StageResult[];
  totalSeconds: number;
  budgetSeconds: number;
  withinBudget: boolean;
  ok: boolean;
}

export interface DryRunOptions {
  e2e: boolean;
  image: boolean;
  home: string;
  /** Root of the kit repository. */
  kit: string;
}

const expandHome = (path: string, home: string) => (path.startsWith('~/') ? `${home}/${path.slice(2)}` : path);

// Stage names come from the command itself so the timing table reads like the gate log.
const stageName = (argv: string[]) => argv.filter((a) => !a.startsWith('-')).slice(0, 3).join(' ');

export function planStages(config: BenihConfig, options: DryRunOptions): Stage[] {
  const { dryRun } = config;
  const stages: Stage[] = [{ name: 'install', argv: config.installCommand }];
  for (const argv of config.checkCommands) stages.push({ name: stageName(argv), argv });
  if (options.e2e) {
    stages.push({ name: 'e2e', argv: dryRun.e2eCommand, env: { E2E_PORT: String(dryRun.e2ePort) } });
    stages.push({ name: 'kit tools', argv: dryRun.toolsCommand.map((a) => a.replace('{kit}', options.kit)), env: { E2E_PORT: String(dryRun.toolsPort) } });
  }
  if (options.image) {
    const excludes = dryRun.imageExclude.map((p) => `--exclude=./${p}`).join(' ');
    // Positional args keep the builder path and tag out of the script text.
    const script = `set -euo pipefail; tar ${excludes} -cf - . | "$1" -f deploy/Dockerfile -t "$2" -`;
    stages.push({
      name: 'docker image',
      argv: ['bash', '-c', script, 'bina', expandHome(dryRun.imageBuilder, options.home), dryRun.imageTag],
      cleanup: ['docker', 'image', 'rm', '-f', dryRun.imageTag],
    });
  }
  return stages;
}

export function summarise(stages: StageResult[], budgetMinutes: number): DryRunSummary {
  const totalSeconds = stages.reduce((sum, s) => sum + s.seconds, 0);
  const budgetSeconds = budgetMinutes * 60;
  const withinBudget = totalSeconds <= budgetSeconds;
  return { stages, totalSeconds, budgetSeconds, withinBudget, ok: withinBudget && stages.every((s) => s.ok) };
}

export function formatSummary(summary: DryRunSummary): string {
  const rows = summary.stages.map((s) => `  ${s.ok ? 'ok  ' : 'FAIL'} ${s.name.padEnd(18)} ${s.seconds.toFixed(0).padStart(5)} s`);
  const verdict = summary.ok ? 'OK' : summary.withinBudget ? 'FAILED' : 'OVER BUDGET';
  return [...rows, `benih: dry run ${verdict} in ${summary.totalSeconds.toFixed(0)} s (budget ${summary.budgetSeconds} s)`].join('\n');
}

/** Runs the stages in order inside dir, stopping at the first failure. */
export function runStages(dir: string, stages: Stage[], log: (text: string) => void = () => {}): StageResult[] {
  const results: StageResult[] = [];
  for (const stage of stages) {
    const began = performance.now();
    const [cmd, ...args] = stage.argv;
    const r = spawnSync(cmd!, args, { cwd: dir, encoding: 'utf8', env: { ...process.env, CI: '1', ...stage.env } });
    const ok = r.status === 0;
    if (stage.cleanup) {
      const [c, ...a] = stage.cleanup;
      spawnSync(c!, a, { cwd: dir, encoding: 'utf8' });
    }
    results.push({ name: stage.name, seconds: (performance.now() - began) / 1000, ok });
    if (!ok) {
      log(`benih: ${stage.argv.join(' ')} exited ${r.status}\n${`${r.stdout ?? ''}${r.stderr ?? ''}`.slice(-2000)}`);
      break;
    }
  }
  return results;
}
