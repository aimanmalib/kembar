// Self-tests for the gate kit (alat/gerbang): each check must go RED on a page
// built to break it, and stay green on a page that satisfies it.

import type { Browser, Page } from '@playwright/test';
import { ConsoleLog, toolScreenshot } from '../alat/gerbang/console.ts';
import { gate } from '../alat/gerbang/settings.ts';
import {
  axeFindings,
  checkA11y,
  expect,
  expectPersistsAfterReload,
  expectReducedMotion,
  expectSyncedAcrossTabs,
  expectTabReaches,
  openSecondTab,
  test,
} from '../alat/gerbang/fixture.ts';

/** A page outside the guarded context, for pages that are meant to misbehave. */
async function unguardedPage(browser: Browser): Promise<Page> {
  const context = await browser.newContext();
  return context.newPage();
}

test.describe('gate kit self-test', () => {
  test('console guard goes red on console.warn and on a page error', async ({ browser }) => {
    const page = await unguardedPage(browser);
    const log = new ConsoleLog();
    log.attach(page);
    await page.setContent('<p>quiet</p>');
    expect(() => log.assertClean()).not.toThrow();

    await page.evaluate(() => console.warn('deliberate warning'));
    await expect.poll(() => log.counts.warnings).toBe(1);
    expect(() => log.assertClean()).toThrow(/deliberate warning/);

    await page.evaluate(() => setTimeout(() => { throw new Error('deliberate crash'); }));
    await expect.poll(() => log.counts.errors).toBe(1);
    await page.context().close();
  });

  test('console guard reports what the site policy refuses, and forgives a kit screenshot once', async ({ browser }) => {
    const page = await unguardedPage(browser);
    const log = new ConsoleLog();
    await log.attachContext(page.context());
    const violations = () => log.problems.filter((p) => p.includes(gate.console.violationPrefix));
    const addStyle = () =>
      page.evaluate(() => {
        const style = document.createElement('style');
        style.textContent = 'body {}';
        document.head.append(style);
        style.remove();
      });
    await page.goto('/');
    await addStyle();
    await expect.poll(violations).toEqual([`error: ${gate.console.violationPrefix} style-src-elem refused inline`]);
    expect(() => log.assertClean()).toThrow(/style-src-elem/);

    // Two refusals while a screenshot runs: one is the browser tool's, the other must count.
    page.screenshot = async () => {
      await addStyle();
      await addStyle();
      return Buffer.alloc(0);
    };
    await toolScreenshot(page);
    await expect.poll(violations).toHaveLength(2);
    await page.context().close();
  });

  test('console guard fixture fails a spec that warns', async ({ page }) => {
    test.fail(true, 'expected: the automatic console guard must fail this spec');
    await page.setContent('<p>noisy</p>');
    await page.evaluate(() => console.warn('deliberate warning from a guarded page'));
    await page.waitForTimeout(50);
  });

  test('axe flags critical findings and passes a clean view', async ({ page, browser }, testInfo) => {
    const bad = await unguardedPage(browser);
    await bad.setContent('<html lang="en"><head><title>bad</title></head><body><main><img src="data:,"></main></body></html>');
    const findings = await axeFindings(bad);
    expect(findings.map((f) => f.id)).toContain('image-alt');
    await bad.context().close();

    await page.setContent('<html lang="en"><head><title>ok</title></head><body><main><h1>Fine</h1><button>Go</button></main></body></html>');
    await checkA11y(page, testInfo, 'self-test clean');
  });

  test('keyboard-only flow reaches tabbable controls and not skipped ones', async ({ page }) => {
    await page.setContent('<button>One</button><button tabindex="-1">Hidden</button><a href="#x">Two</a>');
    await expectTabReaches(page, ['One', 'Two']);
    await page.focus('body');
    await expect(expectTabReaches(page, ['One', 'Hidden'])).rejects.toThrow(/Hidden/);
  });

  test('reduced-motion check passes guarded motion and fails unconditional motion', async ({ page }, testInfo) => {
    const css = (guarded: boolean) => {
      const rule = '.box{width:40px;height:40px;background:#ff2f00;animation:spin 2s linear infinite}@keyframes spin{to{transform:rotate(1turn)}}';
      return guarded ? `@media (prefers-reduced-motion: no-preference){${rule}}` : rule;
    };
    await page.setContent(`<style>${css(true)}</style><div class="box"></div>`);
    await expectReducedMotion(page, testInfo, 'guarded');
    await page.setContent(`<style>${css(false)}</style><div class="box"></div>`);
    await expect(expectReducedMotion(page, testInfo, 'unguarded')).rejects.toThrow(/still animating/);
  });

  test('reload check keeps stored data and catches lost data', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => localStorage.setItem('gerbang-self-test', 'kept'));
    await expectPersistsAfterReload(page, (p) => p.evaluate(() => localStorage.getItem('gerbang-self-test')));
    await page.evaluate(() => {
      (window as unknown as { volatile: string }).volatile = 'lost';
    });
    await expect(
      expectPersistsAfterReload(page, (p) => p.evaluate(() => (window as unknown as { volatile?: string }).volatile ?? null)),
    ).rejects.toThrow();
    await page.evaluate(() => localStorage.removeItem('gerbang-self-test'));
  });

  test('two-tab check sees a BroadcastChannel update and catches a missing one', async ({ page }) => {
    await page.goto('/');
    const second = await openSecondTab(page);
    await second.evaluate(() => {
      new BroadcastChannel('gerbang-self-test').onmessage = (e) => {
        document.body.dataset.synced = String(e.data);
      };
    });
    const read = (p: Page) => p.evaluate(() => document.body.dataset.synced ?? null);
    const post = (value: string) => (p: Page) => p.evaluate((v) => new BroadcastChannel('gerbang-self-test').postMessage(v), value);
    await expectSyncedAcrossTabs(page, second, post('one'), read, 'one');
    await expect(expectSyncedAcrossTabs(page, second, async () => {}, read, 'two', 500)).rejects.toThrow();
  });
});
