import { checkA11y, expect, expectReducedMotion, test } from '../alat/gerbang/fixture.ts';
import label from '../src/data/label.json' with { type: 'json' };

test('shell shows the K8 label, title suffix and noindex with a clean console under the production CSP', async ({ page }, testInfo) => {
  const res = await page.goto('/');
  expect(res?.headers()['content-security-policy']).toMatch(/^default-src 'self'/);
  await expect(page.getByTestId('app-shell')).toHaveAttribute('data-status', 'ready');
  await expect(page.getByTestId('label-pill')).toHaveText(label.text);
  await expect(page).toHaveTitle(new RegExp(` · ${label.titleSuffix}$`));
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  await checkA11y(page, testInfo, 'app shell');
});

test('the label pill stays fixed bottom-left after scrolling and never takes clicks', async ({ page }) => {
  await page.goto('/');
  const pill = page.getByTestId('label-pill');
  await expect(pill).toHaveCSS('position', 'fixed');
  await expect(pill).toHaveCSS('pointer-events', 'none');
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const box = await pill.boundingBox();
  const vp = page.viewportSize();
  expect(box && vp && box.x < vp.width / 2 && box.y + box.height <= vp.height && box.y > vp.height / 2).toBe(true);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test('the label pill keeps its 12px inset on both edges at phone widths', async ({ page }) => {
  const pill = page.getByTestId('label-pill');
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 700 });
    await page.goto('/');
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const box = await pill.boundingBox();
    expect(box).not.toBeNull();
    if (!box) return;
    expect(box.x).toBeGreaterThanOrEqual(12);
    expect(width - (box.x + box.width)).toBeGreaterThanOrEqual(12);
  }
});

test('kit snapshots under the production CSP do not count as app console errors', async ({ page }, testInfo) => {
  await page.goto('/');
  await expect(page.getByTestId('app-shell')).toHaveAttribute('data-status', 'ready');
  await expectReducedMotion(page, testInfo, 'app shell');
});
