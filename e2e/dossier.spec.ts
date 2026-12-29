// `/?dossier`: the Round 1 dossier as notes. It can be used like any notes, and
// leaves the visitor's own notes, in this tab and in others, as they were.
import type { Page } from '@playwright/test';
import { checkA11y, expect, test } from '../alat/gerbang/fixture.ts';
import about from '../src/data/about.json' with { type: 'json' };
import dossier from '../src/data/dossier.json' with { type: 'json' };
import seed from '../src/data/seed.json' with { type: 'json' };
import ui from '../src/data/ui.json' with { type: 'json' };
import { addNote, card, kept, noteCount, ready, saved, settled, shot } from './support/app.ts';

const HOME = '/?dossier';
const EDGE = 'Edge-Case Thinking';
const bar = (page: Page) => page.getByTestId('dossier-bar');
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
const start = dossier.notes[0]!;
const about_ = (page: Page) => page.getByRole('heading', { level: 1, name: about.title });

async function openLabel(page: Page, name: string) {
  const link = page.locator('#drawer').getByRole('link', { name });
  if (!(await link.isVisible())) await page.getByTestId('main-menu').click();
  await link.click();
  await expect(page.getByTestId('notes-page')).toHaveAttribute('data-view', 'label');
}

for (const [width, height] of [
  [390, 664],
  [1440, 900],
] as const) {
  test(`${width} px: the bar, the first note and most of a second are in sight without scrolling`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    await ready(page, HOME);
    await expect(page).toHaveTitle(/^Round 1 dossier · Kembar · Clone Hackathon/);
    await expect(bar(page)).toContainText(ui.dossier.text);
    await expect(page.getByTestId('note-card').first()).toContainText(start.title);
    const end = (await page.getByTestId('event-label').boundingBox())!.y;
    const cards = page.getByTestId('note-card');
    // On a phone the second note is longer than the screen: its title and first lines show.
    expect((await cards.nth(1).boundingBox())!.y).toBeLessThan(end - 200);
    for (const el of [page.getByTestId('dossier-run'), page.getByTestId('dossier-out'), cards.nth(0)]) {
      const box = (await el.boundingBox())!;
      expect(box.y).toBeGreaterThan(0);
      expect(box.y + box.height).toBeLessThanOrEqual(end);
    }
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await shot(page, info, `dossier-${width}`);
    await checkA11y(page, info, `dossier ${width}`);
  });
}

test('on a card no address takes more than two lines or breaks inside a word', async ({ page }) => {
  await ready(page, HOME);
  const links = await page.locator('[data-note-link]').evaluateAll((all) =>
    all.map((a) => {
      const text = a.firstChild as Text;
      const top = (i: number) => {
        const r = document.createRange();
        r.setStart(text, i);
        r.setEnd(text, i + 1);
        return r.getBoundingClientRect().top;
      };
      const broken = Array.from(text.data, (_, i) => i).filter((i) => i > 0 && top(i) - top(i - 1) > 2);
      return {
        shown: text.data,
        lines: broken.length + 1,
        insideWord: broken.some((i) => /[\p{L}\p{N}]{2}/u.test(text.data.slice(i - 1, i + 1))),
      };
    }),
  );
  const wanted = dossier.notes.flatMap((n) => n.text.match(/https:\/\//g) ?? []).length;
  expect(links).toHaveLength(wanted);
  expect(links.map((l) => l.shown)).toContain('github.com/…/ops.ts');
  expect(links.filter((l) => l.lines > 2 || l.insideWord)).toEqual([]);
});

test('at 320 px the bar fits, and so does it in the dark theme', async ({ page }, info) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await ready(page, HOME);
  expect(await fits(page)).toBe(true);
  await page.getByTestId('settings-trigger').click();
  await expect(page.getByTestId('reset-demo')).toHaveCount(0);
  await page.getByTestId('theme-toggle').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await checkA11y(page, info, 'dossier dark 320');
  await shot(page, info, 'dossier-320-dark');
});

test('using the dossier changes nothing in the visitor’s own notes, and a reload brings it back', async ({ page, context }) => {
  await ready(page);
  await addNote(page, 'My own note', 'kept');
  await saved(page);
  const before = await kept(page);
  expect(before).toContain('My own note');
  // A second tab with the demo notes hears nothing from the dossier.
  const own = await context.newPage();
  await ready(own);
  const ownCount = await noteCount(own);

  await ready(page, HOME);
  expect(await noteCount(page)).toBe(dossier.notes.length);
  await expect(card(page, 'My own note')).toHaveCount(0);
  await card(page, start.title).click({ position: { x: 20, y: 24 } });
  await expect(page).toHaveURL(/\?dossier&note=note-1$/);
  await page.getByTestId('note-editor').getByRole('textbox', { name: 'Title' }).fill('Edited by a judge');
  await page.keyboard.press('Escape');
  await expect(card(page, 'Edited by a judge')).toHaveCount(1);
  await expect(page).toHaveURL(/\/\?dossier$/);
  await addNote(page, 'Written in the dossier');
  await saved(page);

  expect(await kept(page)).toBe(before);
  expect(await noteCount(own)).toBe(ownCount);
  await page.reload();
  await settled(page);
  await expect(card(page, start.title)).toHaveCount(1);
  expect(await noteCount(page)).toBe(dossier.notes.length);
  await ready(page);
  await expect(card(page, 'My own note')).toHaveCount(1);
  expect(await kept(page)).toBe(before);
});

test('a first visit to the dossier makes no notes database', async ({ page }) => {
  await ready(page, HOME);
  await addNote(page, 'Only here');
  await saved(page);
  expect(JSON.parse(await kept(page)).names).not.toContain('kembar');
});

test('a label shows its notes, and links, search, Back and a reload stay in the dossier', async ({ page }) => {
  await ready(page, HOME);
  await openLabel(page, EDGE);
  await expect(page).toHaveURL(/\/label\/Edge-Case%20Thinking\?dossier$/);
  await settled(page);
  const expected = dossier.notes.filter((n) => n.labels?.includes(EDGE));
  await expect(page.getByTestId('note-card')).toHaveCount(expected.length);
  for (const n of expected) await expect(card(page, n.title)).not.toHaveCount(0);
  await expect(bar(page)).toBeVisible();

  await page.getByTestId('note-card').first().click({ position: { x: 20, y: 24 } });
  await expect(page).toHaveURL(/Thinking\?dossier&note=note-\d+$/);
  await page.reload();
  await expect(page.getByTestId('note-editor')).toBeVisible();
  await expect(page.getByTestId('app-shell')).toHaveAttribute('data-note-count', String(dossier.notes.length));
  await page.goBack();
  await expect(page.getByTestId('note-editor')).toHaveCount(0);
  await expect(page).toHaveURL(/Thinking\?dossier$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/\?dossier$/);
  await settled(page);

  const search = page.getByTestId('search-open');
  if (await search.isVisible()) await search.click();
  else await page.getByTestId('search-input').click();
  await page.getByTestId('search-input').fill('Lucide');
  await expect(page).toHaveURL(/\/search\?dossier&q=Lucide$/);
  await expect(page.getByTestId('note-card')).toHaveCount(dossier.notes.filter((n) => n.text.includes('Lucide')).length);
  await page.getByTestId('search-close').click();
  await expect(page).toHaveURL(/\/\?dossier$/);
  await page.getByTestId('event-label-about').click();
  await expect(page).toHaveURL(/\/about\?dossier$/);
  await expect(about_(page)).toBeFocused();
  await expect(bar(page)).toHaveCount(0);
});

test('an address with no page or no label opens the dossier, not the demo notes', async ({ page }) => {
  for (const path of ['/nothing?dossier', '/label/None?dossier']) {
    await ready(page, path);
    await expect(page).toHaveURL(/\/\?dossier$/);
    expect(await noteCount(page)).toBe(dossier.notes.length);
  }
});

test('the button starts the checks at once, and the link opens the demo notes', async ({ page }) => {
  await ready(page, HOME);
  await page.getByTestId('dossier-run').focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/about\?dossier$/);
  await expect(page.getByTestId('check-summary')).toContainText('checks passed', { timeout: 20_000 });
  await expect(page.getByTestId('run-checks')).toBeFocused();
  await expect(page.getByTestId('check-results')).toBeInViewport({ ratio: 1 });
  await page.goBack();
  await settled(page);
  await page.getByTestId('dossier-out').click();
  await expect(page).toHaveURL(/\/$/);
  await settled(page);
  expect(await noteCount(page)).toBe(seed.notes.length);
  await expect(bar(page)).toHaveCount(0);
});

test('the page about this build leads to the dossier, and does not start the checks by itself', async ({ page }) => {
  await ready(page);
  await page.getByTestId('event-label-about').click();
  await expect(about_(page)).toBeFocused();
  await expect(page.getByTestId('check-summary')).toHaveText('');
  await page.getByTestId('about-dossier').click();
  await expect(page).toHaveURL(/\/\?dossier$/);
  await settled(page);
  await expect(bar(page)).toBeVisible();
});

test('the notes about shipped projects show a picture of each, with its description', async ({ page }) => {
  await ready(page, HOME);
  for (const { title, picture } of dossier.notes as { title: string; picture?: { alt: string; width: number } }[]) {
    if (!picture) continue;
    const image = card(page, title).getByRole('img', { name: picture.alt });
    await image.scrollIntoViewIfNeeded();
    await expect.poll(() => image.evaluate((el) => (el as HTMLImageElement).naturalWidth)).toBe(picture.width);
  }
});
