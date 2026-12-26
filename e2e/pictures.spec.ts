// `npm run pictures` publishes what it sees, so it must notice a page that is not
// fit to show: a card cut off by the window, or the logo or event label hidden.
import { expect, test } from '@playwright/test';
import { cutOff, hidden } from '../alat/tangkap/pictures.ts';
import list from '../alat/tangkap/pictures.json' with { type: 'json' };

test('the picture tool refuses a cut card and a hidden logo or label', async ({ page }) => {
  const parts = ['logo', 'event-label'];
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.locator(list.card).first()).toBeVisible();
  await expect.poll(() => cutOff(page, list.card)).toEqual([]);
  expect(await hidden(page, parts)).toEqual([]);

  await page.setViewportSize({ width: 1440, height: 600 });
  await expect.poll(() => cutOff(page, list.card)).toContain('Packing');

  await page.locator(list.card).first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect.poll(() => hidden(page, parts)).toContain('logo');
  await page.keyboard.press('Escape');
  await page.getByTestId('event-label').evaluate((el) => (el.style.display = 'none'));
  await expect.poll(() => hidden(page, parts)).toEqual(['event-label']);
});
