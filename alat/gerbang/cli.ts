#!/usr/bin/env node
// `npm run laporan` (PRD K11). Usage:
//   node alat/gerbang/cli.ts [--e2e test-results/e2e.json] [--out laporan] [--doc alat/pariti/latihan.json]
// Writes <out>/gerbang.json and <out>/pariti.json. A missing e2e report is not
// an error: C01/C02 are written as null so nobody reads them as zero.

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_DOC, loadConfig, loadDoc } from '../pariti/io.ts';
import { buildGateReport, buildParityReport, parseCommits } from './report.ts';
import type { CommitRange, PwReport } from './report.ts';
import { gate } from './settings.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

function flag(args: string[], name: string, fallback: string): string {
  const at = args.indexOf(name);
  return at === -1 || args[at + 1] === undefined ? fallback : (args[at + 1] as string);
}

/** git without inherited GIT_* variables (hooks point them at another repo). */
function git(args: string[]): string | null {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
  const run = spawnSync('git', args, { cwd: ROOT, env, encoding: 'utf8' });
  return run.status === 0 ? run.stdout : null;
}

function commits(): CommitRange | null {
  const log = git(['log', '--reverse', '--format=%H%x09%cI', 'HEAD']);
  if (log === null) return null;
  return parseCommits(log, git(['rev-parse', '--is-shallow-repository'])?.trim() === 'true');
}

function main(argv: string[]): number {
  const e2ePath = resolve(ROOT, flag(argv, '--e2e', gate.report.e2eJson));
  const outDir = resolve(ROOT, flag(argv, '--out', gate.report.outDir));
  const docPath = resolve(ROOT, flag(argv, '--doc', DEFAULT_DOC));
  const now = new Date().toISOString();

  const config = loadConfig();
  const { doc, errors } = loadDoc(docPath, config);
  if (!doc) {
    for (const e of errors) console.error(e);
    return 1;
  }
  const e2e = existsSync(e2ePath) ? (JSON.parse(readFileSync(e2ePath, 'utf8')) as PwReport) : null;
  if (!e2e) console.error(`laporan: no e2e report at ${relative(ROOT, e2ePath)}; C01/C02 written as null`);

  const gateReport = buildGateReport({ now, e2e, e2eSource: relative(ROOT, e2ePath), commits: commits(), gate });
  const parity = buildParityReport({ now, doc, config, source: relative(ROOT, docPath) });

  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'gerbang.json'), `${JSON.stringify(gateReport, null, 2)}\n`);
  writeFileSync(join(outDir, 'pariti.json'), `${JSON.stringify(parity, null, 2)}\n`);
  console.log(
    `laporan: C01=${gateReport.C01} C02=${gateReport.C02} e2e=${gateReport.e2e?.passed ?? '-'}/${gateReport.e2e?.total ?? '-'} ` +
      `parity=${parity.percent ?? '-'}% (${parity.counted}/${parity.items} counted) -> ${relative(ROOT, outDir) || '.'}`,
  );
  return 0;
}

process.exitCode = main(process.argv.slice(2));
