import { checkA11y, expect, test } from '../alat/gerbang/fixture.ts';

test('the page shows the Clone Hackathon label, title suffix and noindex', async ({ page }, testInfo) => {
  const response = await page.goto('/');
  expect(response?.headers()['content-security-policy']).toContain("default-src 'self'");
  await expect(page.getByTestId('event-label')).toBeVisible();
  await expect(page.getByTestId('event-label')).toHaveText(/^Clone Hackathon build · haX\.baby · not affiliated with \S/);
  await expect(page).toHaveTitle(/ · Clone Hackathon build$/);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  await checkA11y(page, testInfo, 'starter');
});
