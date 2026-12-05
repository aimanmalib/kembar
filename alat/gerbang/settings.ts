// Gate kit settings (alat/gerbang/config.json). Code reads; config holds values (PRD K22).

import { readFileSync } from 'node:fs';

export interface GateConfig {
  console: { failTypes: string[]; pageErrors: boolean; toolScreenshotNoise: string };
  axe: { failImpacts: string[]; tags: string[] };
  keyboard: { maxTabs: number };
  reducedMotion: { maxRunningMs: number };
  sync: { timeoutMs: number };
  annotations: { console: string; axe: string };
  report: { e2eJson: string; outDir: string; projects: string[] };
}

export const gate: GateConfig = JSON.parse(
  readFileSync(new URL('./config.json', import.meta.url), 'utf8'),
) as GateConfig;
