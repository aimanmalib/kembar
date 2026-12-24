// C05: a note write that storage refuses (a full disk) is reported, the change
// stays on screen, and "Try again" stores it.
import type { Page } from '@playwright/test';
import { checkA11y, expect, test } from '../alat/gerbang/fixture.ts';
import ui from '../src/data/ui.json' with { type: 'json' };
import { addNote, card, ready, reloadSaved, saved, shot, still } from './support/app.ts';

/** While `full` is true, every note write aborts its transaction, as a browser does when the quota is used up. */
async function diskThatFills(page: Page) {
  await page.addInitScript(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (this: IDBObjectStore, ...args: Parameters<IDBObjectStore['put']>) {
      const request = put.apply(this, args);
      if ((window as unknown as { full?: boolean }).full && this.name === 'notes') this.transaction.abort();
      return request;
    };
  });
}
const setFull = (page: Page, full: boolean) => page.evaluate((f) => void ((window as unknown as { full: boolean }).full = f), full);

/** Adds a note that storage refuses and returns the alert about it. */
async function refusedNote(page: Page) {
  await diskThatFills(page);
  await ready(page);
  await expect(page.getByTestId('save-alert-page')).toHaveCount(0);
  await setFull(page, true);
  await addNote(page, 'Refused note');
  return page.getByTestId('save-alert-page');
}

test('C05: a refused write shows an alert, keeps the note and is stored by Try again', async ({ page }) => {
  const alert = await refusedNote(page);
  await expect(alert).toHaveRole('alert');
  await expect(alert).toContainText(ui.status.unsaved);

  await page.getByTestId('save-retry-page').click();
  await saved(page);
  await expect(alert).toBeVisible();
  await expect(card(page, 'Refused note')).toHaveCount(1);

  await setFull(page, false);
  await page.getByTestId('save-retry-page').click();
  await expect(alert).toHaveCount(0);
  await reloadSaved(page);
  await expect(card(page, 'Refused note')).toHaveCount(1);
});

test('C05: the alert is accessible, fits 320 px, stays in view and shows in the editor', async ({ page }, info) => {
  const alert = await refusedNote(page);
  await still(page);
  await checkA11y(page, info, 'unsaved alert');
  await shot(page, info, 'C05-unsaved');

  await page.setViewportSize({ width: 320, height: 640 });
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  // The cards glide to their new columns first.
  await expect.poll(overflow).toBeLessThanOrEqual(0);
  await page.evaluate(() => window.scrollBy(0, 600));
  await expect(alert).toBeInViewport({ ratio: 1 });

  await page.evaluate(() => window.scrollTo(0, 0));
  await card(page, 'Refused note').getByText('Refused note').click();
  const inside = page.getByTestId('save-alert-editor');
  await expect(inside).toContainText(ui.status.unsaved);
  await still(page);
  await shot(page, info, 'C05-unsaved-editor');
  const box = await inside.boundingBox();
  expect((box?.x ?? -1) >= 0 && (box?.x ?? 0) + (box?.width ?? 999) <= 320).toBe(true);
});
