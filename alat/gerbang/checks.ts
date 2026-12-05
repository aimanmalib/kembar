// Behaviour checks shared by e2e specs (PRD §5 P0.4): keyboard-only flow,
// reduced-motion snapshot, data survives reload, two tabs stay in sync.
// Each helper throws when the check fails, so a spec simply awaits it.

import { expect } from '@playwright/test';
import type { Page, TestInfo } from '@playwright/test';
import { toolScreenshot } from './console.ts';
import { gate } from './settings.ts';

/** Presses Tab up to `max` times and returns a readable name for each focused element. */
export async function tabSequence(page: Page, max: number = gate.keyboard.maxTabs): Promise<string[]> {
  const names: string[] = [];
  for (let i = 0; i < max; i += 1) {
    await page.keyboard.press('Tab');
    const name = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const label = el.getAttribute('aria-label') ?? el.textContent?.trim() ?? '';
      return label || el.tagName.toLowerCase();
    });
    if (name === null) break;
    if (names.length > 0 && name === names[0]) break; // wrapped around
    names.push(name);
  }
  return names;
}

/** Fails unless every name is reached with Tab alone, in the given order. */
export async function expectTabReaches(page: Page, wanted: string[], max?: number): Promise<void> {
  const seen = await tabSequence(page, max);
  let from = 0;
  for (const name of wanted) {
    const at = seen.indexOf(name, from);
    if (at === -1) throw new Error(`keyboard: "${name}" not reachable by Tab in order; saw [${seen.join(', ')}]`);
    from = at + 1;
  }
}

/** Emulates prefers-reduced-motion, fails when any animation or transition still runs, attaches a snapshot. */
export async function expectReducedMotion(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  const moving = await page.evaluate((maxMs) => {
    return document
      .getAnimations()
      .filter((a) => a.playState === 'running')
      .filter((a) => {
        const d = a.effect?.getComputedTiming().duration;
        return typeof d === 'number' && d > maxMs;
      })
      .map((a) => (a as CSSAnimation).animationName ?? (a as CSSTransition).transitionProperty ?? 'animation');
  }, gate.reducedMotion.maxRunningMs);
  await testInfo.attach(`reduced-motion-${name}`, { body: await toolScreenshot(page), contentType: 'image/png' });
  if (moving.length > 0) throw new Error(`reduced motion ${name}: still animating [${moving.join(', ')}]`);
}

/** Reads a value, reloads the page, and fails unless the same value reads back. */
export async function expectPersistsAfterReload<T>(page: Page, read: (page: Page) => Promise<T>): Promise<void> {
  const before = await read(page);
  await page.reload({ waitUntil: 'load' });
  const after = await read(page);
  expect(after as unknown, 'value after reload').toEqual(before);
}

/** Opens the current URL in a second tab of the same browser context (same storage). */
export async function openSecondTab(page: Page): Promise<Page> {
  const second = await page.context().newPage();
  await second.goto(page.url());
  return second;
}

/** Acts in tab `a`, then waits until tab `b` reads the expected value. */
export async function expectSyncedAcrossTabs<T>(
  a: Page,
  b: Page,
  act: (page: Page) => Promise<void>,
  read: (page: Page) => Promise<T>,
  expected: T,
  timeoutMs: number = gate.sync.timeoutMs,
): Promise<void> {
  await act(a);
  await expect.poll(() => read(b), { timeout: timeoutMs, message: 'second tab in sync' }).toEqual(expected);
}
