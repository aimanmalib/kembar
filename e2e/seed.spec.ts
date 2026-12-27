// The seed loads only into an empty database, so it never overwrites notes; "Reset demo" restores it.
import type { Page } from '@playwright/test';
import { checkA11y, expect, expectPersistsAfterReload, test } from '../alat/gerbang/fixture.ts';
import seed from '../src/data/seed.json' with { type: 'json' };

const shell = (page: Page) => page.getByTestId('app-shell');
const counts = async (page: Page) => {
  await expect(shell(page)).toHaveAttribute('data-status', 'ready');
  return [await shell(page).getAttribute('data-note-count'), await shell(page).getAttribute('data-label-count')];
};

async function deleteOneNote(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('kembar');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction('notes', 'readwrite');
          tx.objectStore('notes').delete('note-1');
          tx.oncomplete = () => {
            open.result.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
  );
}

test('first visit seeds the demo notes and labels into IndexedDB', async ({ page }) => {
  await page.goto('/');
  expect(await counts(page)).toEqual([String(seed.notes.length), String(seed.labels.length)]);
  await expectPersistsAfterReload(page, counts);
});

test('a non-empty database is not reseeded, and Reset demo restores the seed', async ({ page }, testInfo) => {
  await page.goto('/');
  await counts(page);
  await deleteOneNote(page);
  await page.reload();
  expect(await counts(page)).toEqual([String(seed.notes.length - 1), String(seed.labels.length)]);

  const settings = page.getByRole('button', { name: 'Settings' });
  const reset = page.getByRole('menuitem', { name: 'Reset demo' });
  await settings.click();
  await expect(reset).toBeVisible();
  await checkA11y(page, testInfo, 'settings menu');
  // axe opens a helper page; the focus change closes the non-modal menu.
  if (!(await reset.isVisible())) await settings.click();
  await reset.click();
  await page.getByTestId('confirm-ok').click();
  await expect(shell(page)).toHaveAttribute('data-note-count', String(seed.notes.length));
  await page.reload();
  expect(await counts(page)).toEqual([String(seed.notes.length), String(seed.labels.length)]);
});

test('settings menu opens and Reset demo runs from the keyboard', async ({ page }) => {
  await page.goto('/');
  await counts(page);
  await deleteOneNote(page);
  await page.reload();
  await counts(page);
  await page.getByRole('button', { name: 'Settings' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('menuitem', { name: 'Reset demo' })).toBeFocused();
  await page.keyboard.press('Enter');
  // The question opens on Cancel, so a second Enter by habit changes nothing.
  await expect(page.getByTestId('confirm-dialog').getByRole('button', { name: 'Cancel' })).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(shell(page)).toHaveAttribute('data-note-count', String(seed.notes.length));
  await expect(page.getByRole('button', { name: 'Settings' })).toBeFocused();
});
