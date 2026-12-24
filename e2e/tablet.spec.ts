// V02 V05 between phone and desktop: the drawer starts as the icon rail so the
// grid keeps its columns, and the visitor's own choice is stored and wins.
import type { Page } from '@playwright/test';
import { checkA11y, expect, test } from '../alat/gerbang/fixture.ts';
import layout from '../src/data/layout.json' with { type: 'json' };
import { gridsLaidOut, ready, still } from './support/app.ts';

const WIDE = 1440;

const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/** Columns as drawn: the distinct left edges of the cards. */
async function columnsDrawn(page: Page) {
  await gridsLaidOut(page);
  await still(page);
  return page
    .getByTestId('others-grid')
    .getByTestId('note-card')
    .evaluateAll((els) => new Set(els.map((e) => Math.round(e.getBoundingClientRect().left))).size);
}

async function openAt(page: Page, width: number) {
  await page.setViewportSize({ width, height: 900 });
  await ready(page);
}

for (const { width, columns } of [
  { width: 768, columns: 2 },
  { width: 1024, columns: 3 },
]) {
  test(`V02 V05: ${width} px starts with the icon rail and at least ${columns} columns`, async ({ page }, info) => {
    await openAt(page, width);
    await expect(page.getByTestId('drawer')).toBeVisible();
    await expect(page.getByTestId('drawer')).toHaveAttribute('data-open', 'false');
    await expect(page.getByTestId('main-menu')).toHaveAttribute('aria-expanded', 'false');
    expect(await columnsDrawn(page)).toBeGreaterThanOrEqual(columns);
    expect(await sideways(page)).toBeLessThanOrEqual(0);
    await checkA11y(page, info, `${width} px grid`);

    await page.getByTestId('main-menu').click();
    await expect(page.getByTestId('drawer')).toHaveAttribute('data-open', 'true');
    await still(page);
    expect(await sideways(page)).toBeLessThanOrEqual(0);
  });
}

test('V02: before any choice the window width decides, on both sides of the breakpoint', async ({ page }) => {
  await openAt(page, layout.railMaxWidth + 1);
  const drawer = page.getByTestId('drawer');
  await expect(drawer).toHaveAttribute('data-open', 'true');
  await page.setViewportSize({ width: layout.railMaxWidth, height: 900 });
  await expect(drawer).toHaveAttribute('data-open', 'false');
  await page.setViewportSize({ width: WIDE, height: 900 });
  await expect(drawer).toHaveAttribute('data-open', 'true');
});

test('V02: an opened drawer stays open on a tablet after a reload', async ({ page }) => {
  await openAt(page, 768);
  await page.getByTestId('main-menu').click();
  await expect(page.getByTestId('drawer')).toHaveAttribute('data-open', 'true');
  await ready(page);
  await expect(page.getByTestId('drawer')).toHaveAttribute('data-open', 'true');
});

test('V02: a collapsed drawer stays collapsed on a desktop after a reload', async ({ page }) => {
  await openAt(page, WIDE);
  await page.getByTestId('main-menu').click();
  await ready(page);
  await expect(page.getByTestId('drawer')).toHaveAttribute('data-open', 'false');
});

test('V02: opening the phone drawer is not a choice for wider windows', async ({ page }) => {
  await openAt(page, layout.compactMaxWidth);
  await page.getByTestId('main-menu').click();
  await expect(page.getByTestId('drawer')).toBeVisible();
  await page.setViewportSize({ width: 768, height: 900 });
  await expect(page.getByTestId('drawer')).toHaveAttribute('data-open', 'false');
});

test('W07: the search box has one cross, its own', async ({ page }) => {
  await ready(page, '/search?q=gym');
  const input = page.getByTestId('search-input');
  await expect(input).toHaveValue('gym');
  await input.focus();
  // The browser's own cross would sit at the right end of the field and empty it.
  const box = (await input.boundingBox())!;
  for (const inset of [4, 8, 12]) await page.mouse.click(box.x + box.width - inset, box.y + box.height / 2);
  await expect(input).toHaveValue('gym');
  await page.getByTestId('search-close').click();
  await expect(page).toHaveURL(/\/$/);
});
