// Console guard: every console error/warning and uncaught page error is a failure (checklist item C01).

import type { BrowserContext, Page } from '@playwright/test';
import { gate } from './settings.ts';

// Pages inside a kit screenshot. Playwright's WebKit screenshot adds its own
// <style> ("body {}") to the page, which a strict CSP refuses (ADR 0039). Each
// message that refusal makes is ignored once per screenshot for the page and once
// for each frame in it, on that page only; one more is the app's.
const inToolScreenshot = new WeakMap<Page, RegExp[]>();

function isToolNoise(page: Page, text: string): boolean {
  const expected = inToolScreenshot.get(page);
  const at = expected?.findIndex((noise) => noise.test(text)) ?? -1;
  if (at < 0) return false;
  expected!.splice(at, 1);
  return true;
}

/** A browser's remark on its own work, not on the page. Each is written out whole in config.json. */
export function isBrowserNotice(browser: string | undefined, text: string): boolean {
  return (gate.console.browserNotices[browser ?? ''] ?? []).some((notice) => new RegExp(notice).test(text));
}

/** Runs in the page: reports what the policy refused, which the browser's own message does not always say. */
function reportViolations(prefix: string) {
  document.addEventListener('securitypolicyviolation', (e) => {
    console.error(`${prefix} ${e.effectiveDirective} refused ${e.blockedURI || 'inline'}${e.sourceFile ? ` from ${e.sourceFile}:${e.lineNumber}` : ''}`);
  });
}

/** Screenshot for kit checks: the browser tool's own CSP refusal is not counted as an app error. */
export async function toolScreenshot(page: Page, path?: string): Promise<Buffer> {
  inToolScreenshot.set(page, page.frames().flatMap(() => gate.console.toolScreenshotNoise.map((noise) => new RegExp(noise))));
  try {
    const shot = await page.screenshot(path ? { path } : {});
    // Console events arrive asynchronously; let them land before the window closes.
    await page.evaluate(() => new Promise((done) => setTimeout(done, 50)));
    return shot;
  } finally {
    inToolScreenshot.delete(page);
  }
}

export interface ConsoleCounts {
  errors: number;
  warnings: number;
}

export class ConsoleLog {
  readonly problems: string[] = [];
  readonly counts: ConsoleCounts = { errors: 0, warnings: 0 };

  attach(page: Page): void {
    page.on('console', (msg) => {
      const type = msg.type();
      if (!gate.console.failTypes.includes(type)) return;
      if (isToolNoise(page, msg.text())) return;
      if (isBrowserNotice(page.context().browser()?.browserType().name(), msg.text())) return;
      if (type === 'error') this.counts.errors += 1;
      else this.counts.warnings += 1;
      this.problems.push(`${type}: ${msg.text()}`);
    });
    if (gate.console.pageErrors) {
      page.on('pageerror', (err) => {
        this.counts.errors += 1;
        this.problems.push(`pageerror: ${err.message}`);
      });
    }
  }

  /** Guards every page the context has now and every page it opens later (second tabs). */
  async attachContext(context: BrowserContext): Promise<void> {
    await context.addInitScript(reportViolations, gate.console.violationPrefix);
    for (const page of context.pages()) this.attach(page);
    context.on('page', (page) => this.attach(page));
  }

  assertClean(): void {
    if (this.problems.length > 0) {
      throw new Error(`console not clean (${this.problems.length}):\n${this.problems.join('\n')}`);
    }
  }
}
