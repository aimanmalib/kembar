// Addresses the app does not know open Notes, and Back leaves them behind (ADR 0040).
import { openSecondTab, expect, test } from '../alat/gerbang/fixture.ts';
import about from '../src/data/about.json' with { type: 'json' };
import ui from '../src/data/ui.json' with { type: 'json' };
import { ready, saved, settled } from './support/app.ts';

/** The address of Notes on any host, with or without a port. */
const NOTES = /^https?:\/\/[^/]+\/$/;

for (const [what, path] of [
  ['an unknown address', '/no-such-page'],
  ['an unknown address with parts', '/archive/no/such?page=1#x'],
  ['a label that does not exist', '/label/no-such-label'],
] as const) {
  test(`${what} opens Notes, and Back goes to the page before it`, async ({ page }) => {
    await ready(page, '/archive');
    await ready(page, path);
    await expect(page).toHaveURL(NOTES);
    await expect(page.getByTestId('composer-open')).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(/\/archive$/);
    await settled(page);
    await expect(page).toHaveURL(/\/archive$/);
  });
}

test('known addresses stay as they are', async ({ page }) => {
  for (const path of ['/reminders', '/archive', '/trash', '/search?q=a', '/about']) {
    await page.goto(path);
    await expect(page.getByTestId('app-shell')).toHaveAttribute('data-status', 'ready');
    expect(new URL(page.url()).pathname + new URL(page.url()).search).toBe(path);
  }
});

test('capitals and a slash at the end open the same page, with the same title', async ({ page }) => {
  await page.goto('/about');
  await expect(page).toHaveTitle(new RegExp(`^${about.title} · `));
  const title = await page.title();
  for (const path of ['/about/', '/ABOUT', '/About']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1, name: about.title })).toBeVisible();
    await expect(page, path).toHaveTitle(title);
  }
});

test('search works the same at an address with capitals or a slash at the end', async ({ page }) => {
  for (const path of ['/search/?q=a', '/Search?q=a']) {
    await ready(page, path);
    await expect(page.getByTestId('search-input'), path).toHaveValue('a');
    await page.getByTestId('search-close').click();
    await expect(page).toHaveURL(NOTES);
  }
});

test.describe('desktop', () => {
  test.skip(({ isMobile }) => isMobile, 'the drawer is closed on a phone');

  test('a label view follows a rename in another tab; its old address and a deleted label open Notes', async ({ page }) => {
    test.slow(); // two tabs and two dialogs; near the default timeout on a loaded host
    await ready(page);
    const drawer = page.getByTestId('drawer');
    const dialog = page.getByTestId('edit-labels-dialog');
    await drawer.getByTestId('edit-labels').click();
    for (const name of ['Garden', 'Kitchen']) {
      await dialog.getByTestId('new-label').fill(name);
      await dialog.getByTestId('new-label').press('Enter');
      await expect(drawer.getByRole('link', { name })).toHaveCount(1);
    }
    await dialog.getByTestId('edit-labels-done').click();
    await saved(page);

    await drawer.getByRole('link', { name: 'Garden' }).click();
    const other = await openSecondTab(page);
    await settled(other);
    await expect(other).toHaveURL(/\/label\/Garden$/);
    // This tab leaves the label, so its history keeps the old address.
    await drawer.getByRole('link', { name: 'Kitchen' }).click();
    await drawer.getByTestId('edit-labels').click();
    const field = dialog.getByRole('textbox', { name: `${ui.labels.rename}: Garden` });
    await field.fill('Yard');
    await field.press('Enter');
    await expect(other).toHaveURL(/\/label\/Yard$/);
    await expect(page).toHaveURL(/\/label\/Kitchen$/);
    await dialog.getByTestId('edit-labels-done').click();
    await page.goBack();
    await expect(page).toHaveURL(NOTES);

    await drawer.getByTestId('edit-labels').click();
    await dialog.getByRole('button', { name: `${ui.labels.delete}: Yard` }).click();
    await page.getByTestId('confirm-ok').click();
    await expect(other).toHaveURL(NOTES);
  });
});
