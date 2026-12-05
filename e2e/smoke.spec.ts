import { expect, test } from '@playwright/test';

test('app shell renders with the rehearsal title and a clean console', async ({ page }) => {
  const problems: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error' || msg.type() === 'warning') problems.push(`${msg.type()}: ${msg.text()}`);
  });
  page.on('pageerror', (err) => problems.push(`pageerror: ${err.message}`));

  await page.goto('/');
  await expect(page.getByTestId('app-shell')).toBeAttached();
  await expect(page).toHaveTitle(/Clone Hackathon rehearsal$/);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  expect(problems).toEqual([]);
});
