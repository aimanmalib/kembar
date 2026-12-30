#!/usr/bin/env node
// `npm run laporan` writes every number the README and deck may quote. Usage:
//   node alat/gerbang/cli.ts [--e2e test-results/e2e.json[,more.json]] [--unit node_modules/.tmp/unit.json] [--out laporan] [--doc alat/pariti/latihan.json] [--readme README.md] [--parity docs/PARITY.md] [--site src/data/checks.json]
//   … --repo <folder> --doc <checklist> reports on another clone, with the settings in its own alat/gerbang/config.json (ADR 0055)
// Writes <out>/gerbang.json and <out>/pariti.json, and the parity table between
// the markers in docs/PARITY.md (ADR 0067). A missing e2e report is not an error: C01/C02 are written
// as null so nobody reads them as zero, and no e2e-based item passes. A missing
// unit report likewise writes `unit` as null (scripts/gerbang-ujian.sh makes it).
// Item statuses come from evidence (status.ts), not from the checklist.

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { loadConfig, loadDoc } from '../pariti/io.ts';
import { KIT, takeDoc, takeRepo } from '../repo.ts';
import { SIZE_LOG_ARGS, commitsHold, measureCommits, parseSizes } from './commits.ts';
import type { CommitMeasure } from './commits.ts';
import { between, readmeHolds, renderParityTable, replaceBetween } from './readme.ts';
import { buildGateReport, buildParityReport, mergeReports, parseCommits, siteChecks } from './report.ts';
import type { CommitRange, PwReport, VitestReport } from './report.ts';
import { gateOf } from './settings.ts';
import type { GateConfig } from './settings.ts';
import { e2eOutcomes, everyItemE2ePasses } from './status.ts';

function flag(args: string[], name: string, fallback: string): string {
  const at = args.indexOf(name);
  return at === -1 || args[at + 1] === undefined ? fallback : (args[at + 1] as string);
}

/** git without inherited GIT_* variables (hooks point them at another repo). */
function git(root: string, args: string[]): string | null {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
  const run = spawnSync('git', args, { cwd: root, env, encoding: 'utf8' });
  return run.status === 0 ? run.stdout : null;
}

function commits(root: string): CommitRange | null {
  const log = git(root, ['log', '--reverse', '--format=%H%x09%cI', 'HEAD']);
  if (log === null) return null;
  return parseCommits(log, git(root, ['rev-parse', '--is-shallow-repository'])?.trim() === 'true');
}

/** A shallow clone hides older commits, so it is not measured. */
function commitSizes(root: string, range: CommitRange | null, gate: GateConfig): CommitMeasure | null {
  if (!range || range.shallow) return null;
  const log = git(root, [...SIZE_LOG_ARGS, 'HEAD']);
  const rules = gate.report.commits;
  return log === null ? null : measureCommits(parseSizes(log, rules), rules);
}

function main(args: string[]): number {
  const argv = [...args];
  let root: string;
  let docPath: string;
  try {
    root = takeRepo(argv);
    docPath = takeDoc(argv, root);
  } catch (error) {
    console.error(`laporan: ${(error as Error).message}`);
    return 2;
  }
  const gate = gateOf(root);
  const e2ePath = flag(argv, '--e2e', gate.report.e2eJson);
  const unitPath = resolve(root, flag(argv, '--unit', gate.report.unitJson));
  const outDir = resolve(root, flag(argv, '--out', gate.report.outDir));
  const readmePath = resolve(root, flag(argv, '--readme', gate.report.readme.file));
  const tablePath = resolve(root, flag(argv, '--parity', gate.report.readme.tableFile));
  const now = new Date().toISOString();

  const config = loadConfig();
  const { doc, errors } = loadDoc(docPath, config);
  if (!doc) {
    for (const e of errors) console.error(e);
    return 1;
  }
  // Several reports (one per browser project, run apart on a loaded host) are merged by suite.
  const e2eFiles = e2ePath.split(',').map((f) => resolve(root, f));
  const e2e = e2eFiles.every((f) => existsSync(f)) ? mergeReports(e2eFiles.map((f) => JSON.parse(readFileSync(f, 'utf8')) as PwReport)) : null;
  if (!e2e) console.error(`laporan: no e2e report at ${e2eFiles.map((f) => relative(root, f)).join(', ')}; C01/C02 written as null`);

  const unit = existsSync(unitPath) ? (JSON.parse(readFileSync(unitPath, 'utf8')) as VitestReport) : null;
  if (!unit) console.error(`laporan: no unit report at ${relative(root, unitPath)}; unit written as null`);

  const range = commits(root);
  const gateReport = buildGateReport({
    now,
    unit,
    e2e,
    e2eSource: e2eFiles.map((f) => relative(root, f)).join(','),
    commits: range,
    sizes: commitSizes(root, range, gate),
    gate,
  });
  const outcomes = e2e ? e2eOutcomes(e2e, gate.report.testDir) : null;
  const rm = gate.report.readme;
  const readme = existsSync(readmePath) ? readFileSync(readmePath, 'utf8') : '';
  const isZero = (v: number | null) => (v === null ? null : v === 0);
  const measures: Record<string, boolean | null> = {
    C01: isZero(gateReport.C01),
    C02: isZero(gateReport.C02),
    C04: commitsHold(gateReport.C04),
    'readme-k15': readmeHolds(
      readme,
      rm.mustContain,
      rm.files.map((f) => existsSync(join(root, f))),
    ),
    'unit-store': gate.report.unitTests.every((f) => existsSync(join(root, f))),
    'e2e-every-w': everyItemE2ePasses(doc, 'W', outcomes),
  };
  const kitaDir = resolve(root, gate.report.kitaDir);
  const parity = buildParityReport({
    now,
    doc,
    config,
    source: relative(root, docPath),
    evidence: { outcomes, measures, kitaExists: (name) => existsSync(join(kitaDir, name)) },
  });

  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'gerbang.json'), `${JSON.stringify(gateReport, null, 2)}\n`);
  writeFileSync(join(outDir, 'pariti.json'), `${JSON.stringify(parity, null, 2)}\n`);
  // A report written elsewhere (a test, a trial, another clone) leaves the site's numbers alone unless it names a file.
  const site = flag(argv, '--site', root === KIT && outDir === resolve(root, gate.report.outDir) ? gate.report.siteJson : '');
  const shown = siteChecks(gateReport);
  if (site && shown && existsSync(dirname(resolve(root, site)))) writeFileSync(resolve(root, site), `${JSON.stringify(shown, null, 2)}\n`);
  else if (site && !shown) console.error(`laporan: ${site} left as it was (a report is missing)`);
  const table = renderParityTable(parity);
  const page = existsSync(tablePath) ? readFileSync(tablePath, 'utf8') : '';
  const updated = replaceBetween(page, rm.tableStart, rm.tableEnd, table);
  if (updated === null) console.error(`laporan: parity table markers not found in ${relative(root, tablePath)}`);
  else if (between(page, rm.tableStart, rm.tableEnd) !== table) writeFileSync(tablePath, updated);
  console.log(
    `laporan: C01=${gateReport.C01} C02=${gateReport.C02} C04=${gateReport.C04 ? `${gateReport.C04.small}/${gateReport.C04.measured}` : '-'} unit=${gateReport.unit?.passed ?? '-'} e2e=${gateReport.e2e?.passed ?? '-'}/${gateReport.e2e?.total ?? '-'} smoke=${gateReport.smoke?.passed ?? '-'}/${gateReport.smoke?.total ?? '-'} ` +
      `parity=${parity.percent ?? '-'}% (${parity.counted}/${parity.items} counted) -> ${relative(root, outDir) || '.'}`,
  );
  return 0;
}

process.exitCode = main(process.argv.slice(2));
