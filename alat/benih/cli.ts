#!/usr/bin/env node
// Generate the finale project (PRD §5 P0.4).
//   node alat/benih/cli.ts <target> --nama kembar2 --tajuk Kembar2 --sasaran "<target product>" --domain kembar2.sasateguh.com [--kit-ref <tag>]
//   node alat/benih/cli.ts --uji-kering   dry run: generate into a temp folder, npm ci, build, typecheck, unit tests, delete it.

import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runGit } from '../sebelah/guard.ts';
import { planProject, validateOptions, writeProject } from './benih.ts';
import type { BenihConfig, BenihOptions } from './benih.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..', '..');
const TEMPLATES = join(HERE, 'templat');

export const loadBenihConfig = (): BenihConfig => JSON.parse(readFileSync(join(HERE, 'config.json'), 'utf8')) as BenihConfig;

function flag(args: string[], name: string): string | undefined {
  const at = args.indexOf(name);
  if (at === -1) return undefined;
  const [, value] = args.splice(at, 2);
  return value;
}

function kitRef(): string {
  const r = runGit(ROOT, ['describe', '--tags', '--always', '--dirty']);
  return r.status === 0 && r.stdout.trim() ? r.stdout.trim() : 'an untagged checkout';
}

export function generate(target: string, options: BenihOptions): string[] {
  const errors = validateOptions(options);
  if (errors.length > 0) return errors;
  writeProject(resolve(target), ROOT, planProject(ROOT, TEMPLATES, options, loadBenihConfig()));
  return [];
}

/** Commands run inside the generated folder; returns the first failure or null. */
export function checkProject(dir: string, commands: string[][]): string | null {
  for (const [cmd, ...args] of commands) {
    const r = spawnSync(cmd!, args, { cwd: dir, encoding: 'utf8', env: { ...process.env, CI: '1' } });
    if (r.status !== 0) return `${[cmd, ...args].join(' ')} exited ${r.status}\n${(r.stdout + r.stderr).slice(-2000)}`;
  }
  return null;
}

export const SAMPLE: BenihOptions = {
  nama: 'benih-uji', tajuk: 'Benih Uji', sasaran: 'Sample Target', domain: 'kembar2.sasateguh.com', kitRef: 'dry run',
};

function dryRun(): number {
  const config = loadBenihConfig();
  const dir = mkdtempSync(join(tmpdir(), 'kembar-benih-'));
  const began = Date.now();
  try {
    const errors = generate(dir, SAMPLE);
    if (errors.length > 0) throw new Error(errors.join('; '));
    const failure = checkProject(dir, [config.installCommand, ...config.checkCommands]);
    if (failure) {
      console.error(`benih: dry run failed: ${failure}`);
      return 1;
    }
    console.log(`benih: dry run OK in ${Math.round((Date.now() - began) / 1000)} s (npm ci + build + typecheck + unit)`);
    return 0;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function main(argv: string[]): number {
  const args = [...argv];
  if (args.includes('--uji-kering')) return dryRun();
  const options: BenihOptions = {
    nama: flag(args, '--nama') ?? '',
    tajuk: flag(args, '--tajuk') ?? '',
    sasaran: flag(args, '--sasaran') ?? '',
    domain: flag(args, '--domain') ?? '',
    kitRef: flag(args, '--kit-ref') ?? kitRef(),
  };
  const target = args[0];
  if (!target) {
    console.error('usage: node alat/benih/cli.ts <target> --nama N --tajuk T --sasaran S --domain D [--kit-ref R] | --uji-kering');
    return 2;
  }
  try {
    const errors = generate(target, options);
    if (errors.length > 0) {
      for (const e of errors) console.error(`benih: ${e}`);
      return 2;
    }
  } catch (error) {
    console.error((error as Error).message);
    return 2;
  }
  console.log(`benih: project written to ${resolve(target)} — next: cd there, npm ci, npm run test:e2e`);
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
