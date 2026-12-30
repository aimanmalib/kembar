// /about: two ways in, the keyboard, both themes, narrow windows, and the
// checks a visitor runs, which must leave the visitor's own notes alone.
import type { Page } from '@playwright/test';
import { checkA11y, expect, test } from '../alat/gerbang/fixture.ts';
import about from '../src/data/about.json' with { type: 'json' };
import settings from '../src/data/checkRun.json' with { type: 'json' };
import { addNote, card, ready, saved, shot, still } from './support/app.ts';

const heading = (page: Page) => page.getByRole('heading', { level: 1, name: about.title });
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
const summary = (page: Page) => page.getByTestId('check-summary');

async function open(page: Page) {
  await page.goto('/about');
  await expect(heading(page)).toBeVisible();
  await expect(page.getByTestId('app-shell')).toHaveAttribute('data-status', 'ready');
}

/** Everything stored in the visitor's database, as text. */
const stored = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<string>((resolve, reject) => {
        const request = indexedDB.open('kembar');
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          const names = [...db.objectStoreNames];
          const tx = db.transaction(names, 'readonly');
          const all = names.map((n) => tx.objectStore(n).getAll());
          tx.oncomplete = () => {
            db.close();
            resolve(JSON.stringify(all.map((r, i) => [names[i], r.result])));
          };
        };
      }),
  );

test('opens from the settings menu and from the shortcut help, and Back returns', async ({ page }) => {
  await ready(page);
  await page.getByTestId('settings-trigger').click();
  await page.getByTestId('about-open').click();
  await expect(heading(page)).toBeFocused();
  await expect(page).toHaveURL(/\/about$/);
  await expect(page).toHaveTitle(/^About this build · Kembar · Clone Hackathon/);
  await expect(page.getByTestId('event-label')).toBeVisible();
  await page.goBack();
  await expect(page.getByTestId('notes-page')).toBeVisible();
  await expect(page).toHaveTitle(/^Kembar · /);

  await page.getByTestId('settings-trigger').click();
  await page.getByTestId('shortcuts-open').click();
  await page.getByTestId('shortcut-help-about').click();
  await expect(page.getByTestId('shortcut-help')).toHaveCount(0);
  await expect(heading(page)).toBeFocused();
});

test('works from the keyboard alone', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'iPhone has no Tab key; Safari on a Mac skips links unless a setting is on');
  await ready(page);
  await page.getByTestId('settings-trigger').focus();
  await page.keyboard.press('Enter');
  // The menu is drawn a moment before it takes the focus; a key pressed in between goes to the gear.
  await expect(page.getByTestId('reset-demo')).toBeFocused();
  await page.keyboard.press('End');
  await expect(page.getByTestId('about-open')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(heading(page)).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByTestId('about-dossier')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByTestId('about-two-tabs')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByTestId('about-cases')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'the notes' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByTestId('parts-toggle')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByTestId('run-checks')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(summary(page)).toContainText('passed');
  await expect(page.getByTestId('run-checks')).toBeFocused();
});

test('the checks pass, repeat with the same seed and leave the notes alone', async ({ page }) => {
  await ready(page);
  await addNote(page, 'Kept as it is', 'before the checks');
  await saved(page);
  await open(page);
  const before = await stored(page);
  expect(before).toContain('Kept as it is');

  await page.getByTestId('check-seed').fill('4821');
  await page.getByTestId('run-checks').click();
  await expect(summary(page)).toContainText(/All 4 checks passed in (?!0 )[\d.]+ m?s\./, { timeout: 20_000 });
  await expect(page.getByTestId('check-results')).toHaveAttribute('data-state', 'passed');
  // Timed on the test machine only: a busy desktop says nothing about the page.
  const [, amount, unit] = /in ([\d.]+) (m?s)\./.exec(await summary(page).innerText())!;
  const seconds = Number(amount) / (unit === 'ms' ? 1000 : 1);
  if (process.env.CI) expect(seconds).toBeLessThanOrEqual(settings.targetSeconds);
  await expect(page.getByTestId('check-seed')).toHaveValue('4821');
  const layout = await page.getByTestId('check-layout').innerText();
  expect(await stored(page)).toBe(before);
  expect(await page.evaluate(async () => (await indexedDB.databases()).map((d) => d.name))).toEqual(['kembar']);

  // Another seed gives another run, and the first seed gives the first run again.
  await page.getByTestId('check-seed').fill('77');
  await page.getByTestId('run-checks').click();
  const other = async () => {
    const text = await page.getByTestId('check-layout').innerText();
    return text.includes('cards placed') && text !== layout;
  };
  await expect.poll(other, { timeout: 20_000 }).toBe(true);
  await expect(summary(page)).toContainText('passed', { timeout: 20_000 });
  await page.getByTestId('check-seed').fill('4821');
  await page.getByTestId('run-checks').click();
  await expect.poll(() => page.getByTestId('check-layout').innerText(), { timeout: 20_000 }).toBe(layout);
  await expect(summary(page)).toContainText('passed', { timeout: 20_000 });

  await page.getByTestId('new-seed').click();
  await expect(page.getByTestId('check-seed')).not.toHaveValue('4821');
  await page.getByRole('link', { name: 'the notes' }).click();
  await expect(card(page, 'Kept as it is')).toHaveCount(1);
});

test('a check that cannot finish is reported as failed, not passed', async ({ page }) => {
  await page.addInitScript((name) => {
    // On the prototype: WebKit drops a method set on the indexedDB object itself.
    const real = IDBFactory.prototype.open;
    IDBFactory.prototype.open = function (db: string, version?: number) {
      if (db === name) throw new Error('refused for this test');
      return real.call(this, db, version);
    };
  }, settings.database);
  await open(page);
  await page.getByTestId('run-checks').click();
  await expect(summary(page)).toHaveText('1 of 4 checks failed.', { timeout: 20_000 });
  await expect(page.getByTestId('check-storage')).toContainText('refused for this test');
  await expect(page.getByTestId('check-replay')).toHaveAttribute('data-ok', 'true');
  await expect(page.getByTestId('check-results')).toHaveAttribute('data-state', 'failed');
});

for (const theme of ['light', 'dark'] as const) {
  test(`is accessible and fits narrow windows (${theme})`, async ({ page }, info) => {
    await page.addInitScript((t) => localStorage.setItem('kembar-prefs', JSON.stringify({ theme: t })), theme);
    await open(page);
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    await checkA11y(page, info, `about ${theme}`);
    await page.getByTestId('run-checks').click();
    await expect(page.getByTestId('check-results')).toHaveAttribute('data-state', 'passed', { timeout: 20_000 });
    await still(page);
    await checkA11y(page, info, `about ${theme}, checks passed`);
    await shot(page, info, `about-${theme}`);
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 800 });
      // The phone frame replaces the desktop one a moment after the window narrows; what stays must fit.
      await expect(page.locator('html')).toHaveAttribute('data-compact', 'true');
      await expect.poll(() => fits(page), { message: `${width} px` }).toBe(true);
    }
    // At the end of the page the event label covers none of the links.
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const last = (await page.getByRole('link', { name: 'AI disclosure' }).boundingBox())!;
    const bar = (await page.getByTestId('event-label').boundingBox())!;
    expect(last.y + last.height).toBeLessThanOrEqual(bar.y);
    await page.getByTestId('settings-trigger').click();
    await expect(page.getByTestId('about-open')).toBeInViewport({ ratio: 1 });
    await expect.poll(() => fits(page), { message: 'menu at 320 px' }).toBe(true);
  });
}
