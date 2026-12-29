// The open note is part of the address (?note=<id>): Back closes it and stays in
// the app, a reload keeps it open, and an address that names no note is dropped.
import type { Page } from '@playwright/test';
import { expect, test } from '../alat/gerbang/fixture.ts';
import seed from '../src/data/seed.json' with { type: 'json' };
import ui from '../src/data/ui.json' with { type: 'json' };
import { card, ready, reloadSaved, saved, settled, still } from './support/app.ts';

const TITLE = 'Quotes';
const ID = `note-${seed.notes.findIndex((n) => n.title === TITLE) + 1}`;
const editor = (page: Page) => page.getByTestId('note-editor');
const body = (page: Page) => editor(page).locator('textarea').first();
const at = (page: Page) => new URL(page.url()).pathname + new URL(page.url()).search;

async function open(page: Page) {
  await card(page, TITLE).click({ position: { x: 60, y: 16 } });
  await expect(editor(page)).toBeVisible();
  await still(page);
}

test('Back closes an open note on the first page of a visit, keeps what was typed and does not leave the app', async ({ page }) => {
  await page.goto('about:blank');
  await ready(page);
  await open(page);
  expect(at(page)).toBe(`/?note=${ID}`);
  await body(page).fill('Typed, then Back');
  await page.goBack();
  await expect(editor(page)).toHaveCount(0);
  expect(at(page)).toBe('/');
  await expect(card(page, TITLE)).toContainText('Typed, then Back');
  await expect(card(page, TITLE)).toBeFocused();
  await reloadSaved(page);
  await expect(card(page, TITLE)).toContainText('Typed, then Back');
  // Forward opens it again.
  await open(page);
  await page.goBack();
  await expect(editor(page)).toHaveCount(0);
  await page.goForward();
  await expect(editor(page)).toBeVisible();
});

test('one undo step for what was typed before Back', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard');
  await ready(page);
  await open(page);
  await body(page).fill('One step');
  await page.goBack();
  await expect(editor(page)).toHaveCount(0);
  await saved(page);
  await page.keyboard.press('ControlOrMeta+z');
  await expect(card(page, TITLE)).toContainText('Simple is better than complex.');
});

for (const path of ['/label/Work', '/search?q=agenda', '/archive']) {
  test(`${path}: closing with the button takes the step back, so Back goes to the page before`, async ({ page }) => {
    const title = 'Meeting notes';
    await ready(page);
    if (path === '/archive') {
      await card(page, title).focus();
      await page.keyboard.press('e');
      await expect(card(page, title)).toHaveCount(0);
      await saved(page);
    }
    await page.goto('/about');
    await page.goto(path);
    await settled(page);
    await card(page, title).click({ position: { x: 60, y: 16 } });
    await expect(editor(page)).toBeVisible();
    await expect(page).toHaveURL(/[?&]note=/);
    await still(page);
    await page.getByTestId('editor-close').click();
    await expect(editor(page)).toHaveCount(0);
    await expect.poll(() => at(page)).toBe(path);
    await page.goBack();
    await expect(page).toHaveURL(/\/about$/);
  });
}

test('another card pressed the moment the editor goes opens that note, and Back closes it', async ({ page }) => {
  await ready(page);
  await open(page);
  // In the same task that takes the dialog away, before the browser has gone back one step.
  await page.evaluate((title) => {
    const next = [...document.querySelectorAll<HTMLElement>('[data-testid="note-card"]')].find((c) => c.getAttribute('aria-label') === title)!;
    new MutationObserver((_, watch) => {
      if (document.querySelector('[data-testid="note-editor"]')) return;
      watch.disconnect();
      next.click();
    }).observe(document.body, { childList: true, subtree: true });
  }, 'Ideas');
  await page.getByTestId('editor-close').click();
  await expect(editor(page).locator('input').first()).toHaveValue('Ideas');
  await still(page);
  await expect(editor(page).locator('input').first()).toHaveValue('Ideas');
  await page.goBack();
  await expect(editor(page)).toHaveCount(0);
  await expect.poll(() => at(page)).toBe('/');
});

test('a card that glides away under the press still opens, and a press that slides off a card opens nothing', async ({ page }) => {
  await ready(page);
  const pressed = card(page, TITLE);
  await pressed.scrollIntoViewIfNeeded();
  await still(page);
  const box = (await pressed.boundingBox())!;
  const x = box.x + 60;
  const y = box.y + 16;
  await page.mouse.move(x, y);
  await page.mouse.down();
  // What a card does while the others make room for a new note: it is elsewhere when the button comes up.
  await pressed.evaluate((el) => {
    el.style.transition = 'none';
    el.style.translate = '0 -2000px';
  });
  expect(await pressed.evaluate((el, at) => el.contains(document.elementFromPoint(at.x, at.y)), { x, y })).toBe(false);
  await page.mouse.up();
  await expect.poll(() => at(page)).toBe(`/?note=${ID}`);
  await expect(editor(page).locator('input').first()).toHaveValue(TITLE);

  // Search results cannot be dragged, so a press that moves there is only a change of mind.
  await ready(page, '/search?q=agenda');
  const found = (await card(page, 'Meeting notes').boundingBox())!;
  await page.mouse.move(found.x + 60, found.y + 16);
  await page.mouse.down();
  await page.mouse.move(found.x + found.width + 40, found.y + 16, { steps: 4 });
  await page.mouse.up();
  expect(at(page)).toBe('/search?q=agenda');
  await expect(editor(page)).toHaveCount(0);
});

test('a reload keeps the note open, and Back still closes it', async ({ page }) => {
  await ready(page);
  await open(page);
  await page.reload();
  await expect(editor(page)).toBeVisible();
  await expect(editor(page).locator('input').first()).toHaveValue(TITLE);
  await still(page);
  await page.goBack();
  await expect(editor(page)).toHaveCount(0);
  await expect(page.getByTestId('notes-page')).toBeVisible();
});

test('a link to a note opens it over its list, and closing leaves the address of the list', async ({ page }) => {
  await ready(page, `/label/Work?note=${ID}`);
  await expect(editor(page)).toBeVisible();
  await still(page);
  await page.getByTestId('editor-close').click();
  await expect(editor(page)).toHaveCount(0);
  await expect.poll(() => at(page)).toBe('/label/Work');
});

test('letters typed right after Enter go into the note, not to the shortcuts of the grid', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard');
  await ready(page);
  await card(page, TITLE).focus();
  await page.keyboard.press('Enter');
  await page.keyboard.type('every'); // `e` archives a card, `v` and `y` do nothing
  await expect(editor(page)).toBeVisible();
  await expect(editor(page).getByRole('textbox').first()).toHaveValue(/every/);
  await page.keyboard.press('Escape');
  await expect(editor(page)).toHaveCount(0);
  await expect(page.getByTestId('toast')).toHaveCount(0);
  await expect(page.getByTestId('note-card').filter({ hasText: 'every' })).toHaveCount(1);
});

test('a double click opens the note once and leaves it open', async ({ page, isMobile }) => {
  test.skip(isMobile, 'mouse');
  await page.goto('/about');
  await ready(page);
  const steps = await page.evaluate(() => history.length);
  await card(page, TITLE).dblclick({ position: { x: 60, y: 16 } });
  await expect(editor(page)).toBeVisible();
  await still(page);
  expect(await page.evaluate(() => history.length)).toBe(steps + 1);
  await page.goBack();
  await expect(editor(page)).toHaveCount(0);
  expect(at(page)).toBe('/');
  // A slower one: the second press lands beside the note that has just opened.
  await open(page);
  await page.mouse.down({ clickCount: 2 });
  await page.mouse.up({ clickCount: 2 });
  await still(page);
  await expect(editor(page)).toBeVisible();
  // One press at the same place closes it.
  await page.mouse.down();
  await page.mouse.up();
  await expect(editor(page)).toHaveCount(0);
  expect(at(page)).toBe('/');
});

test('an address with a note that is gone, or in Trash, becomes the address of the list', async ({ page }) => {
  await ready(page, '/?note=nothing-here');
  await expect.poll(() => at(page)).toBe('/');
  await expect(editor(page)).toHaveCount(0);
  await open(page);
  await page.getByTestId('note-editor').getByRole('button', { name: ui.card.more }).click();
  await page.getByTestId('more-panel').getByRole('button', { name: ui.card.trash, exact: true }).click();
  await expect(editor(page)).toHaveCount(0);
  await expect.poll(() => at(page)).toBe('/');
  await saved(page);
  await ready(page, `/?note=${ID}`);
  await expect.poll(() => at(page)).toBe('/');
  await expect(editor(page)).toHaveCount(0);
});

test('under reduced motion archiving from the editor takes one step back, not two', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/about');
  await ready(page);
  await open(page);
  await editor(page).getByRole('button', { name: ui.card.archive, exact: true }).click();
  await expect(editor(page)).toHaveCount(0);
  await expect(card(page, TITLE)).toHaveCount(0);
  await expect.poll(() => at(page)).toBe('/');
  await expect(page.getByTestId('notes-page')).toBeVisible();
});
