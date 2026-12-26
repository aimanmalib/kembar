import { checkA11y, expect, test } from '../alat/gerbang/fixture.ts';
import label from '../src/data/label.json' with { type: 'json' };

test('shell shows the Clone Hackathon label, title suffix and noindex', async ({ page }, testInfo) => {
  await page.goto('/');
  await expect(page.getByTestId('event-label')).toHaveText(label.text);
  await expect(page).toHaveTitle(new RegExp(`${label.titleSuffix}$`));
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  await checkA11y(page, testInfo, 'shell');
});

// The kit's offline copy (alat/offline) has to work in the new project before any screen exists.
test('opens again without a connection after the first visit', async ({ page, context }) => {
  await page.goto('/');
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller?.state)).toBe('activated');
  await context.setOffline(true);
  const again = await page.reload();
  expect(again?.fromServiceWorker()).toBe(true);
  await expect(page.getByTestId('event-label')).toHaveText(label.text);
  await context.setOffline(false);
});
