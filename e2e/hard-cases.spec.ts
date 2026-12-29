// `/?case=<name>`: four hard cases, each at its own address. The bar says what to
// try, the app does the rest, and the visitor's own notes stay as they were.
import type { Page } from '@playwright/test';
import { checkA11y, expect, test } from '../alat/gerbang/fixture.ts';
import about from '../src/data/about.json' with { type: 'json' };
import ui from '../src/data/ui.json' with { type: 'json' };
import { addNote, card, noteCount, ready, saved, settled, shot, still } from './support/app.ts';

const bar = (page: Page) => page.getByTestId('case-bar');
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

test('slow: grey cards hold the place until storage opens', async ({ page }, info) => {
  await page.goto('/?case=slow');
  await expect(page.getByTestId('app-shell')).toHaveAttribute('aria-busy', 'true');
  await expect(page.getByTestId('loading-skeleton')).toBeVisible();
  await expect(bar(page)).toContainText(ui.cases.text.slow);
  await expect(page).toHaveTitle(new RegExp(`^${ui.cases.names.slow} · Kembar`));
  await shot(page, info, 'case-slow');
  await settled(page);
  await expect(page.getByTestId('loading-skeleton')).toHaveCount(0);
  expect(await noteCount(page)).toBeGreaterThan(5);
});

test('slow: the composer and the first card do not move when the notes arrive', async ({ page }) => {
  await page.goto('/?case=slow');
  const grey = { composer: page.getByTestId('loading-skeleton').locator('div').first(), card: page.getByTestId('skeleton-card').first() };
  await expect(grey.card).toBeVisible();
  const before = [await grey.composer.boundingBox(), await grey.card.boundingBox()].map((q) => q!);
  await settled(page);
  const after = [await page.getByTestId('composer').boundingBox(), await page.getByTestId('note-card').first().boundingBox()].map((q) => q!);
  for (const [i, now] of after.entries()) {
    expect(Math.abs(now.x - before[i]!.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(now.y - before[i]!.y)).toBeLessThanOrEqual(1);
    expect(Math.abs(now.width - before[i]!.width)).toBeLessThanOrEqual(1);
  }
});

test('empty: each view says what belongs there, and the word stays in the address', async ({ page }, info) => {
  await ready(page, '/?case=empty');
  await expect(page.getByTestId('empty-state')).toContainText(ui.empty.notes);
  await checkA11y(page, info, 'case empty');
  await shot(page, info, 'case-empty');
  for (const view of ['reminders', 'archive', 'trash'] as const) {
    const link = page.locator('#drawer').getByRole('link', { name: ui.nav[view] });
    if (!(await link.isVisible())) await page.getByTestId('main-menu').click();
    await link.click();
    await expect(page.getByTestId('notes-page')).toHaveAttribute('data-view', view);
    await expect(page.getByTestId('empty-state')).toContainText(ui.empty[view]);
    await expect(page).toHaveURL(new RegExp(`/${view}\\?case=empty$`));
  }
});

test('blocked: the app says that nothing is kept, and works', async ({ page }) => {
  await ready(page, '/?case=blocked');
  await expect(page.getByTestId('memory-banner')).toHaveText(ui.status.memory);
  await addNote(page, 'Kept in memory');
  await expect(card(page, 'Kept in memory')).toHaveCount(1);
});

test('refused: the alert shows, and Try again stores the change', async ({ page }, info) => {
  await ready(page, '/?case=refused');
  await addNote(page, 'Refused once');
  const alert = page.getByTestId('save-alert-page');
  await expect(alert).toContainText(ui.status.unsaved);
  await still(page); // the new card fades in
  await checkA11y(page, info, 'case refused');
  await shot(page, info, 'case-refused');
  await page.getByTestId('save-retry-page').click();
  await expect(alert).toHaveCount(0);
  await expect(card(page, 'Refused once')).toHaveCount(1);
});

test('no case touches the notes of the visitor, and the way out leads back to them', async ({ page }) => {
  await ready(page);
  await addNote(page, 'My own note');
  await saved(page);
  const mine = await noteCount(page);
  for (const name of ['empty', 'refused'] as const) {
    await ready(page, `/?case=${name}`);
    await expect(card(page, 'My own note')).toHaveCount(0);
    await addNote(page, `Made in ${name}`);
  }
  await page.getByTestId('case-out').click();
  await settled(page);
  await expect(page).toHaveURL(/\/$/);
  await expect(card(page, 'My own note')).toHaveCount(1);
  expect(await noteCount(page)).toBe(mine);
});

test('/about leads to the cases, and the bar from each to the others at 390 and 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto('/about');
  await page.getByRole('link', { name: about.cases }).click();
  await expect(bar(page)).toBeVisible();
  expect(await fits(page)).toBe(true);
  await bar(page).getByRole('link', { name: ui.cases.names.blocked }).click();
  await settled(page);
  await expect(page.getByTestId('memory-banner')).toBeVisible();
  await expect(bar(page).locator('[aria-current="page"]')).toHaveText(ui.cases.names.blocked);
  await page.setViewportSize({ width: 320, height: 640 });
  await expect.poll(() => fits(page)).toBe(true);
});
