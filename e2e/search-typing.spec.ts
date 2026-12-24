// W07: the search box keeps every letter however fast it is typed, and still
// follows the URL when something else changes it. Desktop and phone.
import type { Page } from '@playwright/test';
import { expect, test } from '../alat/gerbang/fixture.ts';
import ui from '../src/data/ui.json' with { type: 'json' };
import { addNote, card, ready } from './support/app.ts';

const box = (page: Page) => page.getByTestId('search-input');

/** The words in the address, decoded; null when the page is not search. */
const asked = (page: Page) => {
  const url = new URL(page.url());
  return url.pathname === '/search' ? (url.searchParams.get('q') ?? '') : null;
};

/** Open search the way this screen size offers it. */
async function openSearch(page: Page, isMobile: boolean) {
  await (isMobile ? page.getByTestId('search-open') : box(page)).click();
  await expect(box(page)).toBeFocused();
}

for (const words of ['gym', 'meeting notes']) {
  test(`typing "${words}" without a pause keeps every letter`, async ({ page, isMobile }) => {
    await ready(page);
    await addNote(page, 'Wanted card', `before ${words} after`);
    await addNote(page, 'Unrelated card', 'nothing to find');
    await openSearch(page, isMobile);
    await box(page).pressSequentially(words);
    await expect(box(page)).toHaveValue(words);
    await expect.poll(() => asked(page)).toBe(words);
    await expect(card(page, 'Wanted card')).toHaveCount(1);
    await expect(card(page, 'Unrelated card')).toHaveCount(0);

    // Still there once every pending render is done, and one Back leaves search.
    await expect(box(page)).toHaveValue(words);
    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
  });
}

test('a letter typed in the middle lands there and the caret stays with it', async ({ page }) => {
  await ready(page, '/search?q=meting');
  await box(page).focus();
  await box(page).evaluate((el: HTMLInputElement) => el.setSelectionRange(2, 2));
  await box(page).pressSequentially('eXY');
  await expect(box(page)).toHaveValue('meeXYting');
  expect(await box(page).evaluate((el: HTMLInputElement) => el.selectionStart)).toBe(5);
  await expect.poll(() => asked(page)).toBe('meeXYting');
});

test('typing keeps the type, label and colour filters', async ({ page }) => {
  for (const filter of ['type=lists', 'label=Some%20label', 'color=green']) {
    await ready(page, `/search?${filter}`);
    await box(page).pressSequentially('gym');
    await expect(box(page)).toHaveValue('gym');
    await expect(page).toHaveURL(`/search?q=gym&${filter.replace('%20', '+')}`);
  }
});

test('the box follows the URL when something else changes it', async ({ page, isMobile }) => {
  await ready(page, '/search?q=first&type=lists');
  await expect(box(page)).toHaveValue('first');

  // Dropping the filter keeps the text; Back brings the filter back.
  await page.getByRole('link', { name: `${ui.header.clearSearch}: ${ui.search.type.lists}` }).click();
  await expect(page).toHaveURL('/search?q=first');
  await box(page).press('End'); // a script's focus leaves the caret at the start
  await box(page).pressSequentially(' more');
  await expect(box(page)).toHaveValue('first more');
  await page.goBack();
  await expect(page).toHaveURL('/search?q=first&type=lists');
  await expect(box(page)).toHaveValue('first');
  await page.goForward();
  await expect(box(page)).toHaveValue('first more');

  // The cross and Escape both empty it.
  await page.getByTestId('search-close').click();
  await expect(page).toHaveURL(/\/$/);
  await openSearch(page, isMobile);
  await expect(box(page)).toHaveValue('');
  await box(page).pressSequentially('gym');
  await box(page).press('Escape');
  await expect(page).toHaveURL(/\/$/);
  if (!isMobile) await expect(box(page)).toHaveValue('');
});

test('an input method can compose in the box, and Escape there cancels only the composition', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'only Chromium lets a test drive an input method (CDP)');
  await ready(page, '/search');
  await box(page).focus();
  const cdp = await page.context().newCDPSession(page);
  for (const text of ['に', 'にほ', 'にほん']) {
    await cdp.send('Input.imeSetComposition', { text, selectionStart: text.length, selectionEnd: text.length });
  }
  await expect(box(page)).toHaveValue('にほん');
  await box(page).dispatchEvent('keydown', { key: 'Escape', isComposing: true });
  await cdp.send('Input.insertText', { text: '日本' });
  await expect(box(page)).toHaveValue('日本');
  await expect.poll(() => asked(page)).toBe('日本');
});
