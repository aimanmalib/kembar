import { checkA11y, expect, test } from '../alat/gerbang/fixture.ts';
import label from '../src/data/label.json' with { type: 'json' };

test('shell shows the Clone Hackathon label, title suffix and noindex', async ({ page }, testInfo) => {
  await page.goto('/');
  await expect(page.getByTestId('label-pill')).toHaveText(label.text);
  await expect(page).toHaveTitle(new RegExp(`${label.titleSuffix}$`));
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  await checkA11y(page, testInfo, 'shell');
});
