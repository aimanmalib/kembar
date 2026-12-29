// /drill: two rebuilt screens next to their originals, on a plain page outside the app.
import { checkA11y, expect, test } from '../alat/gerbang/fixture.ts';
import about from '../src/data/about.json' with { type: 'json' };
import { ready } from './support/app.ts';

const fits = 'document.documentElement.scrollWidth <= document.documentElement.clientWidth';

test('/drill shows both pairs of pictures, fits the screen and carries the event label', async ({ page }, info) => {
  await page.goto('/drill/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.locator('.event-label')).toBeInViewport();
  const widths = await page.locator('.pair img').evaluateAll((all) => Promise.all(all.map((i) => (i as HTMLImageElement).decode().then(() => (i as HTMLImageElement).naturalWidth))));
  expect(widths).toEqual([2904, 2904, 2904, 2904]);
  expect(await page.evaluate(fits)).toBe(true);
  await checkA11y(page, info, 'drill');
});

test('the line moves with the arrow keys, and the difference can be shown', async ({ page }) => {
  await page.goto('/drill/');
  const pair = page.locator('.pair').first();
  const line = pair.getByRole('slider');
  const part = () => pair.evaluate((el) => (el as HTMLElement).style.getPropertyValue('--part'));
  expect(await part()).toBe('0.5');
  await line.focus();
  for (let i = 0; i < 5; i += 1) await page.keyboard.press('ArrowRight');
  expect(await part()).toBe('0.55');
  const button = page.getByRole('button', { name: 'Show what differs' }).first();
  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.hint').first()).toBeVisible();
  await button.click();
  await expect(line).toBeVisible();
});

test('/about leads to it, and it leads back', async ({ page }) => {
  await ready(page);
  await page.goto('/about');
  const link = page.getByRole('link', { name: about.links.items.find((l) => l.url === '/drill/')!.text });
  await expect(link).toHaveAttribute('href', '/drill/');
  await page.goto('/drill/');
  await page.getByRole('link', { name: 'About this build' }).click();
  await expect(page).toHaveURL(/\/about$/);
});
