// `npm run laporan` core: turns a Playwright JSON report, the parity
// checklist and git history into laporan/gerbang.json + laporan/pariti.json.
// Pure functions; cli.ts does the disk and git work.

import type { ParityConfig, ParityDoc } from '../pariti/schema.ts';
import { score } from '../pariti/score.ts';
import type { CommitMeasure } from './commits.ts';
import type { GateConfig } from './settings.ts';
import { deriveStatuses } from './status.ts';
import type { Evidence } from './status.ts';

interface PwAnnotation {
  type: string;
  description?: string;
}
interface PwResult {
  status: string;
  annotations?: PwAnnotation[];
}
interface PwTest {
  projectName: string;
  expectedStatus: string;
  status: string;
  annotations?: PwAnnotation[];
  results: PwResult[];
}
export interface PwSuite {
  title?: string;
  specs?: { title: string; tests: PwTest[] }[];
  suites?: PwSuite[];
}
export interface PwReport {
  suites?: PwSuite[];
}

export interface ProjectTally {
  passed: number;
  failed: number;
  flaky: number;
  skipped: number;
}

export interface E2eSummary {
  projects: Record<string, ProjectTally>;
  passed: number;
  total: number;
  /** Specs expected to fail (gate self-tests); excluded from console/axe totals. */
  expectedFailures: number;
  console: { errors: number; warnings: number; testsChecked: number };
  axe: { serious: number; critical: number; views: number };
}

/** The fields used from a Vitest JSON report (`--reporter=json`). */
export interface VitestReport {
  numPassedTests: number;
  numFailedTests: number;
  numPendingTests: number;
  testResults: unknown[];
}

export interface UnitSummary {
  files: number;
  passed: number;
  failed: number;
  skipped: number;
}

export function summarizeUnit(report: VitestReport): UnitSummary {
  return {
    files: report.testResults.length,
    passed: report.numPassedTests,
    failed: report.numFailedTests,
    skipped: report.numPendingTests,
  };
}

export interface CommitRange {
  count: number;
  shallow: boolean;
  first: { sha: string; date: string } | null;
  last: { sha: string; date: string } | null;
}

/** One report from several (e.g. one per browser project): suites are concatenated. */
export function mergeReports(reports: PwReport[]): PwReport {
  return { suites: reports.flatMap((r) => r.suites ?? []) };
}

function flatTests(report: PwReport): PwTest[] {
  const out: PwTest[] = [];
  const walk = (suite: PwSuite) => {
    for (const spec of suite.specs ?? []) out.push(...spec.tests);
    for (const child of suite.suites ?? []) walk(child);
  };
  for (const suite of report.suites ?? []) walk(suite);
  return out;
}

function annotationsOf(test: PwTest): PwAnnotation[] {
  const last = test.results[test.results.length - 1];
  return last?.annotations ?? test.annotations ?? [];
}

function parse(description: string | undefined): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(description ?? '');
    return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

const num = (value: unknown): number => (typeof value === 'number' && Number.isFinite(value) ? value : 0);

/** The tests of some projects only. */
function ofProjects(report: PwReport, keep: (project: string) => boolean): PwReport {
  const pick = (suite: PwSuite): PwSuite => ({
    ...suite,
    ...(suite.specs && { specs: suite.specs.map((spec) => ({ ...spec, tests: spec.tests.filter((t) => keep(t.projectName)) })) }),
    ...(suite.suites && { suites: suite.suites.map(pick) }),
  });
  return { suites: (report.suites ?? []).map(pick) };
}

/** The whole suite and the smoke set, apart: the smoke set repeats tests the suite already counts. */
export function summarizeRun(report: PwReport, gate: GateConfig): { e2e: E2eSummary; smoke: E2eSummary } {
  const { project } = gate.report.smoke;
  const only = { ...gate, report: { ...gate.report, projects: [project] } };
  return {
    e2e: summarizeE2e(ofProjects(report, (name) => name !== project), gate),
    smoke: summarizeE2e(ofProjects(report, (name) => name === project), only),
  };
}

export function summarizeE2e(report: PwReport, gate: GateConfig): E2eSummary {
  const projects: Record<string, ProjectTally> = {};
  for (const name of gate.report.projects) projects[name] = { passed: 0, failed: 0, flaky: 0, skipped: 0 };
  const summary: E2eSummary = {
    projects,
    passed: 0,
    total: 0,
    expectedFailures: 0,
    console: { errors: 0, warnings: 0, testsChecked: 0 },
    axe: { serious: 0, critical: 0, views: 0 },
  };

  for (const test of flatTests(report)) {
    const tally = (projects[test.projectName] ??= { passed: 0, failed: 0, flaky: 0, skipped: 0 });
    summary.total += 1;
    if (test.status === 'skipped') tally.skipped += 1;
    else if (test.status === 'flaky') tally.flaky += 1;
    else if (test.status === 'expected') tally.passed += 1;
    else tally.failed += 1;
    if (test.status === 'expected' || test.status === 'flaky') summary.passed += 1;

    if (test.expectedStatus === 'failed') {
      summary.expectedFailures += 1;
      continue;
    }
    for (const a of annotationsOf(test)) {
      const data = parse(a.description);
      if (a.type === gate.annotations.console) {
        summary.console.errors += num(data.errors);
        summary.console.warnings += num(data.warnings);
        summary.console.testsChecked += 1;
      } else if (a.type === gate.annotations.axe) {
        summary.axe.serious += num(data.serious);
        summary.axe.critical += num(data.critical);
        summary.axe.views += 1;
      }
    }
  }
  return summary;
}

/** Parses `git log --reverse --format=%H%x09%cI` output. */
export function parseCommits(log: string, shallow: boolean): CommitRange {
  const rows = log
    .split('\n')
    .map((line) => line.trim().split('\t'))
    .filter((parts): parts is [string, string] => parts.length === 2 && /^[0-9a-f]{40}$/.test(parts[0] ?? ''))
    .map(([sha, date]) => ({ sha, date }));
  return { count: rows.length, shallow, first: rows[0] ?? null, last: rows[rows.length - 1] ?? null };
}

export interface GateReport {
  versi: 1;
  dijana: string;
  /** C01: console errors + warnings over all e2e runs; null when no e2e report was found. */
  C01: number | null;
  /** C02: axe serious + critical findings over all checked views; null when no e2e report was found. */
  C02: number | null;
  /** Unit tests; null when no Vitest report was found. */
  unit: UnitSummary | null;
  e2e: E2eSummary | null;
  /** The third browser's part of the suite; not in the e2e totals, but its findings are in C01 and C02. */
  smoke: E2eSummary | null;
  e2eSource: string | null;
  komit: CommitRange | null;
  /** C04: commit sizes in the measured window; null in a shallow clone or without git. */
  C04: CommitMeasure | null;
}

/** The results the site states on /about, or null when a report is missing. */
export function siteChecks(r: Pick<GateReport, 'unit' | 'e2e'>) {
  if (!r.unit || !r.e2e) return null;
  const { console: log, axe } = r.e2e;
  return {
    unit: r.unit.passed,
    e2e: r.e2e.passed,
    consoleProblems: log.errors + log.warnings,
    axeFindings: axe.serious + axe.critical,
    axeViews: axe.views,
  };
}

export function buildGateReport(input: {
  now: string;
  unit: VitestReport | null;
  e2e: PwReport | null;
  e2eSource: string | null;
  commits: CommitRange | null;
  sizes: CommitMeasure | null;
  gate: GateConfig;
}): GateReport {
  const { e2e, smoke } = input.e2e ? summarizeRun(input.e2e, input.gate) : { e2e: null, smoke: null };
  const runs = e2e && smoke ? [e2e, smoke] : null;
  return {
    versi: 1,
    dijana: input.now,
    C01: runs && runs.reduce((n, r) => n + r.console.errors + r.console.warnings, 0),
    C02: runs && runs.reduce((n, r) => n + r.axe.serious + r.axe.critical, 0),
    unit: input.unit ? summarizeUnit(input.unit) : null,
    e2e,
    smoke,
    e2eSource: e2e ? input.e2eSource : null,
    komit: input.commits,
    C04: input.sizes,
  };
}

/** Parity report with every status derived from `evidence` (status.ts), not read from the checklist. */
export function buildParityReport(input: { now: string; doc: ParityDoc; config: ParityConfig; source: string; evidence: Evidence }) {
  const { doc, verdicts } = deriveStatuses(input.doc, input.evidence);
  return { versi: 1, dijana: input.now, sumber: input.source, ...score(doc, input.config), status: verdicts };
}
