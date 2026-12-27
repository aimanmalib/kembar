import { checkA11y, expect, expectReducedMotion, test } from '../alat/gerbang/fixture.ts';
import label from '../src/data/label.json' with { type: 'json' };

test('shell shows the event label, title suffix and noindex with a clean console under the production CSP', async ({ page }, testInfo) => {
  const res = await page.goto('/');
  expect(res?.headers()['content-security-policy']).toMatch(/^default-src 'self'/);
  await expect(page.getByTestId('app-shell')).toHaveAttribute('data-status', 'ready');
  await expect(page.getByTestId('event-label-text')).toHaveText(label.text);
  await expect(page).toHaveTitle(new RegExp(` · ${label.titleSuffix}$`));
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  await checkA11y(page, testInfo, 'app shell');
});

test('kit snapshots under the production CSP do not count as app console errors', async ({ page }, testInfo) => {
  await page.goto('/');
  await expect(page.getByTestId('app-shell')).toHaveAttribute('data-status', 'ready');
  await expectReducedMotion(page, testInfo, 'app shell');
});
