// K7: Roboto 400 and 500 are served by this site, never by a font host, and
// text fields fit their text again when the font replaces the fallback.
import type { Page } from '@playwright/test';
import { expect, test } from '../alat/gerbang/fixture.ts';
import ui from '../src/data/ui.json' with { type: 'json' };
import { ready } from './support/app.ts';

const WEIGHTS = ['400', '500'];

/** Weights of the Roboto faces the page declared and finished loading. A bare fonts.check() is also true when no face exists. */
const loadedWeights = (page: Page) =>
  page.evaluate(() =>
    [...document.fonts]
      .filter((f) => f.family.replace(/["']/g, '') === 'Roboto' && f.status === 'loaded')
      .map((f) => f.weight)
      .sort(),
  );

test('Roboto 400 and 500 load from this site only', async ({ page, baseURL }) => {
  const fonts: string[] = [];
  const hosts = new Set<string>();
  page.on('request', (r) => {
    if (r.resourceType() === 'font') fonts.push(r.url());
    if (r.url().startsWith('http')) hosts.add(new URL(r.url()).origin);
  });
  await ready(page);
  await expect.poll(() => loadedWeights(page)).toEqual(WEIGHTS);
  for (const w of WEIGHTS) expect(await page.evaluate((f) => document.fonts.check(f), `${w} 16px Roboto`)).toBe(true);
  expect(fonts).toHaveLength(WEIGHTS.length);
  expect([...hosts]).toEqual([new URL(baseURL!).origin]);
});

test('a long note fits its text again when the font arrives late', async ({ page }) => {
  test.slow(); // the app starts while its fonts are held back, on a shared host
  let release = () => {};
  const held = new Promise<void>((done) => {
    release = done;
  });
  await page.route('**/*.woff2', async (r) => {
    await held;
    await r.continue();
  });
  // Not ready(): a held font keeps the load event from firing.
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('app-shell')).toHaveAttribute('data-status', 'ready', { timeout: 20_000 });
  await page.getByTestId('composer-open').click();
  const body = page.getByRole('textbox', { name: ui.composer.placeholder });
  // Roboto's t is about a fifth wider than the Arial fallback's, so this wraps into more lines.
  await body.fill('ttttt '.repeat(300));
  const height = () => body.evaluate((el) => (el as HTMLElement).offsetHeight);
  const fallback = await height();
  expect(await loadedWeights(page)).toEqual([]);
  release();
  await expect.poll(() => loadedWeights(page)).toEqual(WEIGHTS);
  // The fallback must wrap to another number of lines, or this proves nothing.
  await expect.poll(height).not.toBe(fallback);
  const [shown, needed] = await body.evaluate((el) => {
    const now = (el as HTMLElement).offsetHeight;
    (el as HTMLElement).style.height = 'auto';
    return [now, el.scrollHeight];
  });
  expect(shown).toBe(needed);
});
