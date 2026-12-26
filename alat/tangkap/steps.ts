// Browser helpers shared by alat/tangkap and alat/video: run one configured
// step, and abort every request that leaves the allowlist, so a capture run never reaches the target.

import type { BrowserContext, Page } from '@playwright/test';
import { assertAllowed } from './plan.ts';
import type { CaptureConfig, Step } from './plan.ts';

export async function runStep(page: Page, step: Step): Promise<void> {
  if ('klik' in step) await page.click(step.klik);
  else if ('tekan' in step) await page.keyboard.press(step.tekan);
  else await page.waitForSelector(step.tunggu);
}

export async function blockForeignHosts(context: BrowserContext, config: CaptureConfig): Promise<void> {
  await context.route('**/*', (route) => {
    const url = route.request().url();
    if (url.startsWith('data:') || url.startsWith('blob:')) return route.continue();
    try {
      assertAllowed(url, config);
      return route.continue();
    } catch {
      return route.abort('blockedbyclient');
    }
  });
}
