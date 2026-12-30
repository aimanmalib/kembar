// Gate kit settings (alat/gerbang/config.json). Code reads; config holds values, so a limit changes without a code change.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { CommitRules } from './commits.ts';

export interface GateConfig {
  console: { failTypes: string[]; pageErrors: boolean; violationPrefix: string; toolScreenshotNoise: string[]; /** Messages of one browser about its own work, by browser name. */ browserNotices: Record<string, string[]> };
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
    /** The projects that run the whole suite; their sum is the number of browser tests the pages give. */
    projects: string[];
    /** A third browser that runs only these spec files. Counted apart, so the sum above keeps its meaning (ADR 0072). */
    smoke: { project: string; specs: string[] };
    /** Playwright testDir; prefixes test names as latihan.json writes them. */
    testDir: string;
    /** Our screenshots (bukti.kita names are relative to this). */
    kitaDir: string;
    /** C03: sections the README must have and its companion files; `table…`: the file with the generated parity table and the markers around it. `size`: markers and folders of the file count. */
    readme: { file: string; mustContain: string[]; files: string[]; tableFile: string; tableStart: string; tableEnd: string; size: { start: string; end: string; app: string[]; tests: string[]; tools: string[] } };
    /** C04: what counts as a small, meaningful commit (ADR 0031). */
    commits: CommitRules;
    /** C06: unit test files for the store and the operation log. */
    unitTests: string[];
  };
}

const read = (path: string | URL) => JSON.parse(readFileSync(path, 'utf8')) as GateConfig;

export const gate: GateConfig = read(new URL('./config.json', import.meta.url));

/** The settings of another clone, which carries its own copy of config.json. */
export const gateOf = (root: string): GateConfig => read(join(root, 'alat/gerbang/config.json'));
