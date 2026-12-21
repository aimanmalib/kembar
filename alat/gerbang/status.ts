// Item status from evidence (PRD K11: numbers only from scripts). `npm run laporan`
// no longer trusts a hand-set `status` in the checklist: an item passes when
// every e2e test it names passed in this run (and, for capture categories, our
// screenshots are on disk), or when every gate measure it names holds.
// Pure functions; cli.ts supplies the e2e report, gate numbers and file checks.

import type { ParityDoc, ParityItem } from '../pariti/schema.ts';
import type { PwReport, PwSuite } from './report.ts';

export interface TestOutcome {
  passed: number;
  failed: number;
}

/**
 * Outcome per test, keyed like latihan.json names them:
 * `<testDir>/<file> › <describe…> › <title>`. A test that only skipped has
 * passed 0 and failed 0; flaky (passed on retry) counts as passed.
 */
export function e2eOutcomes(report: PwReport, testDir: string): Map<string, TestOutcome> {
  const out = new Map<string, TestOutcome>();
  const walk = (suite: PwSuite, path: string[]) => {
    const here = suite.title ? [...path, suite.title] : path;
    for (const spec of suite.specs ?? []) {
      const key = [`${testDir}/${here[0] ?? ''}`, ...here.slice(1), spec.title].join(' › ');
      const o = out.get(key) ?? { passed: 0, failed: 0 };
      for (const t of spec.tests) {
        if (t.status === 'expected' || t.status === 'flaky') o.passed += 1;
        else if (t.status !== 'skipped') o.failed += 1;
      }
      out.set(key, o);
    }
    for (const child of suite.suites ?? []) walk(child, here);
  };
  for (const suite of report.suites ?? []) walk(suite, []);
  return out;
}

export type Status = 'pass' | 'fail' | 'todo';

export interface Evidence {
  /** null = no e2e report, so nothing e2e-based can pass. */
  outcomes: Map<string, TestOutcome> | null;
  /** Gate measures by name; null = not measured in this run. */
  measures: Record<string, boolean | null>;
  /** Whether one of our screenshots (relative to laporan/kita/) exists. */
  kitaExists: (name: string) => boolean;
}

export interface ItemVerdict {
  id: string;
  status: Status;
  /** Why it is not a pass (empty for a pass). */
  sebab: string;
}

/** Status of an item from its named e2e tests alone. */
export function e2eStatus(item: ParityItem, outcomes: Map<string, TestOutcome> | null): { status: Status; sebab: string } {
  if (item.bukti.e2e.length === 0) return { status: 'todo', sebab: 'no e2e test or gate measure named' };
  if (!outcomes) return { status: 'todo', sebab: 'no e2e report' };
  for (const name of item.bukti.e2e) {
    const o = outcomes.get(name);
    if (!o) return { status: 'todo', sebab: `e2e not in report: ${name}` };
    if (o.failed > 0) return { status: 'fail', sebab: `e2e failed: ${name}` };
    if (o.passed === 0) return { status: 'todo', sebab: `e2e only skipped: ${name}` };
  }
  return { status: 'pass', sebab: '' };
}

function verdict(item: ParityItem, ev: Evidence): { status: Status; sebab: string } {
  if (item.status === 'fail') return { status: 'fail', sebab: 'marked fail in the checklist' };
  if (item.ukur) {
    for (const m of item.ukur) {
      const v = ev.measures[m];
      if (v === undefined) return { status: 'todo', sebab: `unknown measure ${m}` };
      if (v === null) return { status: 'todo', sebab: `${m} not measured` };
      if (!v) return { status: 'fail', sebab: `${m} does not hold` };
    }
    return { status: 'pass', sebab: '' };
  }
  return e2eStatus(item, ev.outcomes);
}

/**
 * The checklist with every status derived from evidence, plus why each item
 * is not a pass. Screenshot names that are missing on disk are dropped from
 * bukti.kita, so a capture category item without them cannot pass.
 */
export function deriveStatuses(doc: ParityDoc, ev: Evidence): { doc: ParityDoc; verdicts: ItemVerdict[] } {
  const verdicts: ItemVerdict[] = [];
  const item = doc.item.map((i) => {
    const v = verdict(i, ev);
    const kita = i.bukti.kita.filter(ev.kitaExists);
    const missing = i.bukti.kita.filter((k) => !kita.includes(k));
    const sebab = v.sebab || (missing.length > 0 ? `screenshot missing: ${missing.join(', ')}` : '');
    verdicts.push({ id: i.id, status: v.status, sebab });
    return { ...i, status: v.status, bukti: { ...i.bukti, kita } };
  });
  return { doc: { ...doc, item }, verdicts };
}

/** Measure for C06-style claims: every item of a category has e2e tests and they all passed. */
export function everyItemE2ePasses(doc: ParityDoc, kategori: string, outcomes: Map<string, TestOutcome> | null): boolean | null {
  if (!outcomes) return null;
  return doc.item.filter((i) => i.kategori === kategori).every((i) => e2eStatus(i, outcomes).status === 'pass');
}
