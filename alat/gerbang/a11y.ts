// axe check per view: serious and critical violations fail (checklist item C02).

import AxeBuilder from '@axe-core/playwright';
import type { Page, TestInfo } from '@playwright/test';
import { gate } from './settings.ts';

export interface AxeFinding {
  id: string;
  impact: string;
  nodes: number;
  /** Selector of the first failing node, so a failure names its element. */
  target: string;
}

export async function axeFindings(page: Page): Promise<AxeFinding[]> {
  const result = await new AxeBuilder({ page }).withTags(gate.axe.tags).analyze();
  return result.violations
    .filter((v) => typeof v.impact === 'string' && gate.axe.failImpacts.includes(v.impact))
    .map((v) => ({ id: v.id, impact: v.impact as string, nodes: v.nodes.length, target: String(v.nodes[0]?.target.join(' ') ?? '') }));
}

/** Runs axe on the current view, records counts for `npm run laporan`, and fails on serious/critical findings. */
export async function checkA11y(page: Page, testInfo: TestInfo, view: string): Promise<void> {
  const findings = await axeFindings(page);
  const serious = findings.filter((f) => f.impact === 'serious').length;
  const critical = findings.filter((f) => f.impact === 'critical').length;
  testInfo.annotations.push({
    type: gate.annotations.axe,
    description: JSON.stringify({ view, serious, critical }),
  });
  if (findings.length > 0) {
    const lines = findings.map((f) => `${f.impact} ${f.id} (${f.nodes} nodes) first: ${f.target}`);
    throw new Error(`axe ${view}: ${findings.length} serious/critical:\n${lines.join('\n')}`);
  }
}
