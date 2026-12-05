import { checkA11y, expect, test } from '../alat/gerbang/fixture.ts';

test('app shell renders with the rehearsal title and a clean console', async ({ page }, testInfo) => {
  await page.goto('/');
  await expect(page.getByTestId('app-shell')).toBeAttached();
  await expect(page).toHaveTitle(/Clone Hackathon rehearsal$/);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  await checkA11y(page, testInfo, 'app shell');
});
