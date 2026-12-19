// Console guard: every console error/warning and uncaught page error is a failure (PRD §6.3 C01).

import type { BrowserContext, Page } from '@playwright/test';
import { gate } from './settings.ts';

// Pages inside a kit screenshot. WebKit's Playwright screenshot injects its own
// <style>, which a strict CSP refuses with one console error; that exact
// message is ignored only while a kit screenshot runs on that page.
const inToolScreenshot = new WeakSet<Page>();
const toolNoise = new RegExp(gate.console.toolScreenshotNoise);

/** Screenshot for kit checks: the browser tool's own CSP refusal is not counted as an app error. */
export async function toolScreenshot(page: Page, path?: string): Promise<Buffer> {
  inToolScreenshot.add(page);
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
      if (inToolScreenshot.has(page) && toolNoise.test(msg.text())) return;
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
  attachContext(context: BrowserContext): void {
    for (const page of context.pages()) this.attach(page);
    context.on('page', (page) => this.attach(page));
  }

  assertClean(): void {
    if (this.problems.length > 0) {
      throw new Error(`console not clean (${this.problems.length}):\n${this.problems.join('\n')}`);
    }
  }
}
