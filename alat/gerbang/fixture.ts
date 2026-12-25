// Shared Playwright fixture for every e2e spec: import { test, expect } from here.
// The console guard is automatic — any console error/warning or page error in
// any tab of the test's context fails the test (C01), and so does anything the
// CSP refuses. The counts are recorded as an annotation that `npm run laporan` sums.

import { test as base, expect } from '@playwright/test';
import { ConsoleLog } from './console.ts';
import { gate } from './settings.ts';

export const test = base.extend<{ consoleGuard: ConsoleLog }>({
  consoleGuard: [
    async ({ context }, use, testInfo) => {
      const log = new ConsoleLog();
      await log.attachContext(context);
      await use(log);
      testInfo.annotations.push({ type: gate.annotations.console, description: JSON.stringify(log.counts) });
      log.assertClean();
    },
    { auto: true },
  ],
});

export { expect };
export { checkA11y, axeFindings } from './a11y.ts';
export {
  expectPersistsAfterReload,
  expectReducedMotion,
  expectSyncedAcrossTabs,
  expectTabReaches,
  openSecondTab,
  tabSequence,
} from './checks.ts';
