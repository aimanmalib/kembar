// What a first visit shows before anything is pressed or scrolled: the note that
// says what to try, and beside the event label a way to the page about this build.
import type { Page } from '@playwright/test';
import { checkA11y, expect, test } from '../alat/gerbang/fixture.ts';
import about from '../src/data/about.json' with { type: 'json' };
import label from '../src/data/label.json' with { type: 'json' };
import seed from '../src/data/seed.json' with { type: 'json' };
import { card, ready, shot } from './support/app.ts';

const tour = seed.notes[0]!;
const link = (page: Page) => page.getByTestId('event-label-about');
const heading = (page: Page) => page.getByRole('heading', { level: 1, name: about.title });

for (const [width, height] of [
  [390, 664],
  [1440, 900],
] as const) {
  test(`${width} px: the whole tour note is in sight without scrolling`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    await ready(page);
    const note = card(page, tour.title);
    await expect(page.getByTestId('note-card').first()).toContainText(tour.title);
    // A card shows an address without its https:// (ADR 0029).
    for (const [step] of tour.list as [string, boolean][])
      await expect(note.getByText(step.replace('https://', ''), { exact: true })).toBeVisible();
    const top = (await page.getByTestId('event-label').boundingBox())!.y;
    const box = (await note.boundingBox())!;
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    expect(box.y).toBeGreaterThan(0);
    expect(box.y + box.height).toBeLessThanOrEqual(top);
    await shot(page, info, `first-screen-${width}`);
    await checkA11y(page, info, `first screen ${width}`);
  });

  test(`${width} px: the link beside the event label opens the page about this build`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await ready(page);
    await expect(link(page)).toHaveText(about.title);
    await link(page).focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/about$/);
    await expect(heading(page)).toBeFocused();
    await expect(page.getByTestId('event-label-text')).toHaveText(label.text);
    await page.goBack();
    await expect(page.getByTestId('notes-page')).toBeVisible();
    await link(page).click();
    await expect(heading(page)).toBeFocused();
  });
}

test('Tab reaches the link beside the event label', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'iPhone has no Tab key; Safari on a Mac skips links unless a setting is on');
  await ready(page);
  // From the last note: each one before it adds its own row of tools.
  await page.getByTestId('note-card').last().focus();
  const focused = () => link(page).evaluate((el) => el === document.activeElement);
  for (let i = 0; i < 20 && !(await focused()); i += 1) await page.keyboard.press('Tab');
  await expect(link(page)).toBeFocused();
});

test('at 320 px the label and its link fit, with room to press the link', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await ready(page);
  const [bar, box] = [(await page.getByTestId('event-label').boundingBox())!, (await link(page).boundingBox())!];
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  expect(box.x).toBeGreaterThanOrEqual(bar.x);
  expect(box.x + box.width).toBeLessThanOrEqual(bar.x + bar.width);
  expect(box.y).toBeGreaterThanOrEqual(bar.y);
  expect(box.y + box.height).toBeLessThanOrEqual(bar.y + bar.height);
  expect(box.height).toBeGreaterThanOrEqual(24);
});
