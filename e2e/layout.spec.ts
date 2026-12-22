// P1b layout: header (V01), drawer (V02), composer (V03), cards (V04), masonry
// with PINNED / OTHERS (V05), list view (V06), phone frame (V14), and the
// routed views. Captures of OUR clone go to laporan/kita/<ID>-<viewport>-<state>.png
// for alat/sebelah; reference captures never enter this repo (K6).
import type { Page } from '@playwright/test';
import { checkA11y, expect, test } from '../alat/gerbang/fixture.ts';
import seed from '../src/data/seed.json' with { type: 'json' };
import ui from '../src/data/ui.json' with { type: 'json' };
import { gridsLaidOut, shot, still } from './support/app.ts';

const pinnedCount = seed.notes.filter((n) => 'pinned' in n && n.pinned).length;

async function ready(page: Page, path = '/') {
  await page.goto(path);
  await expect(page.getByTestId('app-shell')).toHaveAttribute('data-status', 'ready');
  await expect(page.getByTestId('notes-page')).toBeVisible();
  await gridsLaidOut(page);
}

async function noOverflow(page: Page) {
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(over).toBeLessThanOrEqual(0);
}

/** No two cards in a grid overlap. */
async function noOverlap(page: Page) {
  await still(page);
  const boxes = await page.getByTestId('note-card').evaluateAll((els) =>
    els.map((e) => {
      const r = e.getBoundingClientRect();
      return { l: r.left, t: r.top, r: r.right, b: r.bottom };
    }),
  );
  for (let i = 0; i < boxes.length; i++)
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i]!;
      const b = boxes[j]!;
      const apart = a.r <= b.l + 0.5 || b.r <= a.l + 0.5 || a.b <= b.t + 0.5 || b.b <= a.t + 0.5;
      expect(apart, `cards ${i} and ${j} overlap`).toBe(true);
    }
}

/** Left edges on screen: each section's title and its first column of cards. */
async function sectionEdges(page: Page) {
  await still(page);
  return page.locator('section[aria-labelledby]').evaluateAll((sections) =>
    sections.map((s) => {
      const title = s.querySelector('h2')!;
      return {
        title: Math.round(title.getBoundingClientRect().left),
        cards: Math.round(Math.min(...[...s.querySelectorAll('[data-testid="note-card"]')].map((c) => c.getBoundingClientRect().left))),
      };
    }),
  );
}

/** V05: PINNED and OTHERS start at one left edge, and so do their titles. */
async function oneEdge(page: Page) {
  const [pinned, others] = await sectionEdges(page);
  expect(others).toEqual(pinned);
  expect(pinned!.title).toBe(pinned!.cards);
}

test('V05: PINNED and OTHERS share one left edge, and a section without notes has no title', async ({ page }) => {
  test.slow();
  await ready(page);
  await oneEdge(page);
  if (!page.viewportSize() || page.viewportSize()!.width > 600) {
    await page.setViewportSize({ width: 900, height: 900 });
    await expect(page.getByTestId('others-grid')).toHaveAttribute('data-columns', '2');
    await oneEdge(page);
    await page.getByTestId('layout-toggle').click();
    await expect(page.getByTestId('others-grid')).toHaveAttribute('data-mode', 'list');
    await oneEdge(page);
  }

  // A label view whose only note is pinned: nothing is left for OTHERS.
  await page.goto('/label/Personal');
  await expect(page.getByTestId('note-card')).toHaveCount(1);
  await page.getByTestId('note-card').click();
  const editor = page.getByTestId('note-editor');
  await editor.getByRole('button', { name: ui.card.pin, exact: true }).click();
  await editor.getByTestId('editor-close').click();
  await expect(page.getByRole('heading', { name: ui.sections.pinned })).toBeVisible();
  await expect(page.getByRole('heading', { name: ui.sections.others })).toHaveCount(0);
});

test.describe('desktop', () => {
  test.skip(({ isMobile }) => isMobile, 'desktop layout; the phone frame has its own tests');

  test('V01 V05: header and a masonry grid with PINNED and OTHERS sections', async ({ page }, info) => {
    await ready(page);
    await expect(page.getByRole('search')).toBeVisible();
    await expect(page.getByRole('button', { name: ui.header.refresh })).toBeVisible();
    await expect(page.getByRole('heading', { name: ui.sections.pinned })).toBeVisible();
    await expect(page.getByRole('heading', { name: ui.sections.others })).toBeVisible();
    await expect(page.getByTestId('pinned-grid').getByTestId('note-card')).toHaveCount(pinnedCount);
    await expect(page.getByTestId('others-grid').getByTestId('note-card')).toHaveCount(seed.notes.length - pinnedCount);
    const cols = Number(await page.getByTestId('others-grid').getAttribute('data-columns'));
    expect(cols).toBeGreaterThanOrEqual(3);
    await noOverlap(page);
    await noOverflow(page);
    await shot(page, info, 'V05-grid');
    await checkA11y(page, info, 'notes grid');
  });

  test('V05: fewer columns at a narrower window, still no overlap', async ({ page }) => {
    await ready(page);
    const wide = Number(await page.getByTestId('others-grid').getAttribute('data-columns'));
    await page.setViewportSize({ width: 900, height: 900 });
    await expect.poll(async () => Number(await page.getByTestId('others-grid').getAttribute('data-columns'))).toBeLessThan(wide);
    await noOverlap(page);
    await noOverflow(page);
  });

  test('V04: a coloured card, a list card with its checked line, and label and reminder chips', async ({ page }, info) => {
    await ready(page);
    const card = (title: string) => page.getByTestId('note-card').filter({ has: page.getByRole('heading', { name: title, exact: true }) });
    await expect(card('Meeting notes')).toHaveAttribute('data-color', 'yellow');
    await expect(card('Meeting notes')).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(card('Meeting notes')).toContainText('Work');
    await expect(card('Groceries')).toContainText(ui.checkedItems.one);
    await expect(card('Groceries')).not.toContainText('Eggs');
    await expect(card('Birthday').getByTestId('chips').locator('svg')).toHaveCount(1);
    await card('Gym').hover();
    await shot(page, info, 'V04-hover');
  });

  test('V06: the view toggle switches to a single-column list and back', async ({ page }, info) => {
    await ready(page);
    await page.getByTestId('layout-toggle').click();
    await expect(page.getByTestId('others-grid')).toHaveAttribute('data-mode', 'list');
    const xs = await page
      .getByTestId('note-card')
      .evaluateAll((els) => new Set(els.map((e) => Math.round(e.getBoundingClientRect().left))).size);
    expect(xs).toBe(1);
    await expect(page.getByTestId('layout-toggle')).toHaveAccessibleName(ui.header.gridView);
    await shot(page, info, 'V06-list');
    await checkA11y(page, info, 'list view');
    await page.getByTestId('layout-toggle').click();
    await expect(page.getByTestId('others-grid')).toHaveAttribute('data-mode', 'grid');
  });

  test('V02: drawer open with the active pill, collapsed to a rail, and routed views', async ({ page }, info) => {
    await ready(page);
    const drawer = page.getByTestId('drawer');
    const notes = drawer.getByRole('link', { name: ui.nav.notes });
    await expect(notes).toHaveAttribute('aria-current', 'page');
    await expect(notes).toHaveCSS('background-color', 'rgb(254, 239, 195)');
    await shot(page, info, 'V02-open');
    const wide = (await drawer.boundingBox())!.width;
    await page.getByTestId('main-menu').click();
    await expect(drawer).toHaveAttribute('data-open', 'false');
    expect((await drawer.boundingBox())!.width).toBeLessThan(wide);
    await shot(page, info, 'V02-closed');
    await page.getByTestId('main-menu').click();

    await drawer.getByRole('link', { name: 'Work' }).click();
    await expect(page).toHaveURL(/\/label\/Work$/);
    await expect(page.getByTestId('note-card')).toHaveCount(1);
    await drawer.getByRole('link', { name: ui.nav.archive }).click();
    await expect(page.getByTestId('empty-state')).toContainText(ui.empty.archive);
    await drawer.getByRole('link', { name: ui.nav.trash }).click();
    await expect(page.getByText(ui.trashBanner)).toBeVisible();
    await drawer.getByRole('link', { name: ui.nav.reminders }).click();
    await expect(page.getByTestId('note-card')).toHaveCount(1);
    await expect(drawer.getByRole('button', { name: ui.nav.editLabels })).not.toHaveAttribute('aria-disabled');
    await page.goto('/label/Health');
    await expect(page.getByTestId('app-shell')).toHaveAttribute('data-status', 'ready');
    await expect(drawer.getByRole('link', { name: 'Health' })).toHaveAttribute('aria-current', 'page');
  });

  test('V03: the composer opens, and closes with Close, Escape or a click outside', async ({ page }, info) => {
    await ready(page);
    const composer = page.getByTestId('composer');
    await page.getByTestId('composer-open').click();
    await expect(composer).toHaveAttribute('data-open', 'true');
    await expect(page.getByRole('textbox', { name: ui.composer.placeholder })).toBeFocused();
    await shot(page, info, 'V03-open');
    await checkA11y(page, info, 'composer open');
    await page.getByTestId('composer-close').click();
    await expect(composer).toHaveAttribute('data-open', 'false');
    await expect(page.getByTestId('composer-open')).toHaveText(ui.composer.placeholder);
    await shot(page, info, 'V03-closed');
    await page.getByTestId('composer-open').click();
    await page.keyboard.press('Escape');
    await expect(composer).toHaveAttribute('data-open', 'false');
    await page.getByTestId('composer-open').click();
    await page.getByRole('heading', { name: ui.sections.others }).click();
    await expect(composer).toHaveAttribute('data-open', 'false');
  });
});

test.describe('phone', () => {
  test.skip(({ isMobile }) => !isMobile, 'phone frame (V14) runs on the iPhone 13 project');

  test('V14: two columns, overlay drawer, no horizontal overflow at 390 and 320 px', async ({ page }, info) => {
    await ready(page);
    await expect(page.getByTestId('others-grid')).toHaveAttribute('data-columns', '2');
    await expect(page.getByTestId('drawer')).toBeHidden();
    await noOverlap(page);
    await noOverflow(page);
    await shot(page, info, 'V14-grid');
    await checkA11y(page, info, 'phone grid');

    await page.evaluate(() => window.scrollTo(0, 400));
    await page.getByTestId('main-menu').click();
    await expect(page.getByTestId('drawer')).toBeVisible();
    await noOverflow(page);
    await shot(page, info, 'V14-drawer-open');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('drawer')).toBeHidden();
    await page.getByTestId('main-menu').click();
    await page.getByTestId('drawer').getByRole('link', { name: ui.nav.archive }).click();
    await expect(page.getByTestId('drawer')).toBeHidden();
    await expect(page).toHaveURL(/\/archive$/);

    await page.goto('/');
    await page.getByTestId('composer-open').click();
    await noOverflow(page);
    await shot(page, info, 'V14-composer-open');

    await page.setViewportSize({ width: 320, height: 640 });
    await ready(page);
    await noOverlap(page);
    await noOverflow(page);
  });
});
