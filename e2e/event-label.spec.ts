// The event label is a bar along the bottom edge: always in sight, and nothing
// the visitor needs is under it (ADR 0047).
import type { Locator, Page } from '@playwright/test';
import { checkA11y, expect, test } from '../alat/gerbang/fixture.ts';
import label from '../src/data/label.json' with { type: 'json' };
import { addNote, ready, shot, still } from './support/app.ts';

const WIDTHS = [390, 768, 1440];
const bar = (page: Page) => page.getByTestId('event-label');
const toEnd = (page: Page) => page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
const barTop = async (page: Page) => (await bar(page).boundingBox())!.y;

/** All of it is in the window and above the bar. */
async function above(page: Page, what: Locator, name: string) {
  await expect(what, name).toBeVisible();
  await expect
    .poll(
      async () => {
        const box = (await what.boundingBox())!;
        return box.y >= 0 && box.y + box.height <= (await barTop(page)) + 0.5;
      },
      { message: `${name} is above the event label` },
    )
    .toBe(true);
}

/** The label itself: full width, on the bottom edge, all its words inside, nothing sideways. */
async function labelInSight(page: Page) {
  await expect(page.getByTestId('event-label-text')).toHaveText(label.text);
  const at = await bar(page).evaluate((el) => {
    const r = el.getBoundingClientRect();
    const words = el.firstElementChild!.getBoundingClientRect();
    return {
      edges: [r.left, document.documentElement.clientWidth - r.right, window.innerHeight - r.bottom].map(Math.round),
      wordsInside: words.left >= r.left && words.right <= r.right && words.top >= r.top && words.bottom <= r.bottom,
      sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
  expect(at).toEqual({ edges: [0, 0, 0], wordsInside: true, sideways: 0 });
}

/** Scrolled to its end, the page stops where the bar begins. The bar tells the page its new height a frame later, so scroll again until it has. */
async function pageEndsAtLabel(page: Page) {
  const gap = async () => {
    await toEnd(page);
    return page.evaluate(() => {
      const end = document.querySelector('#app')!.getBoundingClientRect().bottom;
      return Math.abs(document.querySelector('[data-testid="event-label"]')!.getBoundingClientRect().top - end);
    });
  };
  await expect.poll(gap, { message: 'distance from the end of the page to the label' }).toBeLessThanOrEqual(1);
}

/** The dimmed layer behind a dialog leaves the label at full strength. */
const backdropGap = (dialog: Locator) => dialog.evaluate((el) => Math.round(parseFloat(getComputedStyle(el, '::backdrop').bottom)));

for (const width of WIDTHS) {
  test.describe(`${width} px`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width, height: width < 600 ? 664 : 900 });
    });

    test('the last card, the toast and the selection bar are clear of the event label', async ({ page }, info) => {
      await ready(page);
      await labelInSight(page);
      await toEnd(page);
      const cards = page.getByTestId('note-card');
      const lowest = await cards.evaluateAll((els) => {
        const ends = els.map((e) => e.getBoundingClientRect().bottom);
        return ends.indexOf(Math.max(...ends));
      });
      await above(page, cards.nth(lowest), 'last card');
      await pageEndsAtLabel(page);
      await shot(page, info, `event-label-${width}`);
      await page.keyboard.press('Control+z');
      await above(page, page.getByTestId('toast'), 'toast');
      await cards.nth(lowest).focus();
      await page.keyboard.press('x');
      await above(page, page.getByTestId('selection-bar'), 'selection bar');
      await labelInSight(page);
    });

    test('the editor, its tools and their panels are clear of the event label', async ({ page }) => {
      await ready(page);
      const long = Array.from({ length: 60 }, (_, i) => `Line ${i + 1}`).join('\n');
      await (await addNote(page, 'Long note', long)).getByRole('heading').click();
      const editor = page.getByTestId('note-editor');
      await still(page);
      await above(page, editor, 'editor');
      await above(page, editor.getByTestId('color-trigger'), 'editor tools');
      expect(await backdropGap(editor)).toBe(Math.round((await bar(page).boundingBox())!.height));
      await labelInSight(page);
      await editor.getByTestId('color-trigger').click();
      await above(page, page.getByTestId('color-panel'), 'colours');
    });

    test('the drawer and the check results are clear of the event label', async ({ page }, info) => {
      await ready(page);
      const drawer = page.locator('#drawer');
      if ((await drawer.getAttribute('data-open')) !== 'true') await page.getByTestId('main-menu').click();
      await still(page);
      await above(page, drawer, 'drawer');
      await above(page, drawer.locator('a, button').last(), 'last entry of the drawer');
      await page.goto('/about');
      await page.getByTestId('run-checks').click();
      const results = page.getByTestId('check-results');
      await expect(results).toHaveAttribute('data-state', 'passed', { timeout: 20_000 });
      await results.evaluate((e) => e.scrollIntoView({ block: 'end' }));
      await above(page, results.locator('li').last(), 'last check result');
      await toEnd(page);
      await above(page, page.locator('main a').last(), 'last link');
      await checkA11y(page, info, `event label ${width}`);
    });
  });
}

test('the bar takes the surface colours in both themes and keeps the clicks on it', async ({ page }, info) => {
  await ready(page);
  await toEnd(page);
  // The bar hides the cards that scroll under it, so a click on it must not open one of them.
  // The words, not the middle of the bar: on a phone the link to /about is there.
  const words = await page.getByTestId('event-label-text').evaluate((el) => el.getClientRects()[0]!.toJSON() as DOMRect);
  await page.mouse.click(words.x + words.width / 2, words.y + words.height / 2);
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByTestId('note-editor')).toHaveCount(0);
  for (const theme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: theme });
    await page.evaluate((t) => (document.documentElement.dataset.theme = t), theme);
    const [mine, surface] = await page.evaluate(() =>
      ['[data-testid="event-label"]', 'body'].map((s) => getComputedStyle(document.querySelector(s)!).backgroundColor),
    );
    expect(mine).toBe(surface);
    await checkA11y(page, info, `event label ${theme}`);
  }
});

test('at 320 px and with larger text the page still ends above the event label', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await ready(page);
  await labelInSight(page);
  const before = (await bar(page).boundingBox())!.height;
  await bar(page).evaluate((el) => (el.style.font = '400 20px/28px sans-serif'));
  await expect.poll(async () => (await bar(page).boundingBox())!.height).toBeGreaterThan(before);
  await toEnd(page);
  await labelInSight(page);
  await pageEndsAtLabel(page);
});

test('the header shows our logo beside the wordmark', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await ready(page);
  const logo = page.getByTestId('logo');
  await expect(logo).toBeVisible();
  expect(await logo.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
  const [mark, word] = [(await logo.boundingBox())!, (await page.getByText(label.appName, { exact: true }).first().boundingBox())!];
  expect(mark.width).toBe(mark.height);
  expect(mark.x + mark.width).toBeLessThanOrEqual(word.x);
});
