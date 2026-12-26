// Gate kit settings (alat/gerbang/config.json). Code reads; config holds values, so a limit changes without a code change.

import { readFileSync } from 'node:fs';
import type { CommitRules } from './commits.ts';

export interface GateConfig {
  console: { failTypes: string[]; pageErrors: boolean; violationPrefix: string; toolScreenshotNoise: string[] };
  axe: { failImpacts: string[]; tags: string[] };
  keyboard: { maxTabs: number };
  reducedMotion: { maxRunningMs: number };
  sync: { timeoutMs: number };
  annotations: { console: string; axe: string };
  report: {
    e2eJson: string;
    /** Vitest JSON report. Not in test-results/: Playwright empties that folder when it starts. */
    unitJson: string;
    outDir: string;
    /** Where the results shown on /about are written. */
    siteJson: string;
    projects: string[];
    /** Playwright testDir; prefixes test names as latihan.json writes them. */
    testDir: string;
    /** Our screenshots (bukti.kita names are relative to this). */
    kitaDir: string;
    /** C03: sections the README must have and its companion files; markers around the generated parity table. */
    readme: { file: string; mustContain: string[]; files: string[]; tableStart: string; tableEnd: string };
    /** C04: what counts as a small, meaningful commit (ADR 0031). */
    commits: CommitRules;
    /** C06: unit test files for the store and the operation log. */
    unitTests: string[];
  };
}

export const gate: GateConfig = JSON.parse(
  readFileSync(new URL('./config.json', import.meta.url), 'utf8'),
) as GateConfig;
