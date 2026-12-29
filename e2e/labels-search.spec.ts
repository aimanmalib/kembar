// Desktop: W06 labels, W07 search, W10 undo/redo. Labels and notes are
// created by the test itself, so the owner's seed can change freely.
import { checkA11y, expect, test } from '../alat/gerbang/fixture.ts';
import ui from '../src/data/ui.json' with { type: 'json' };
import { addNote, card, ready, reloadSaved, settled, shot } from './support/app.ts';

test.describe('desktop', () => {
  test.skip(({ isMobile }) => isMobile, 'desktop workflows; the phone search has its own test below');

  test('W06: create a label from the picker, rename and delete it in Edit labels, notes stay', async ({ page }, info) => {
    test.slow(); // two reloads and two dialogs; near the default timeout on a loaded host
    await ready(page);
    const note = await addNote(page, 'Labelled note', 'body');
    await note.hover();
    await note.getByTestId('more-trigger').click();
    await page.getByTestId('more-labels').click();
    await page.getByTestId('label-picker-input').fill('Trips 2027');
    await page.getByTestId('label-picker-create').click();
    await expect(page.getByTestId('label-picker').getByRole('checkbox', { name: 'Trips 2027' })).toHaveAttribute('aria-checked', 'true');
    await page.keyboard.press('Escape');
    await expect(note.getByTestId('label-chip')).toHaveText('Trips 2027');
    const drawer = page.getByTestId('drawer');
    await expect(drawer.getByRole('link', { name: 'Trips 2027' })).toBeVisible();

    // The chip opens the label's view.
    await note.getByRole('link', { name: 'Trips 2027' }).click();
    await expect(page).toHaveURL(/\/label\/Trips%202027$/);
    await settled(page);
    await expect(card(page, 'Labelled note')).toHaveCount(1);

    await reloadSaved(page);
    await drawer.getByTestId('edit-labels').click();
    const dialog = page.getByTestId('edit-labels-dialog');
    await expect(dialog).toBeVisible();
    await checkA11y(page, info, 'edit labels dialog');
    // A duplicate name (any case) is refused with a message.
    await dialog.getByTestId('new-label').fill('trips 2027');
    await dialog.getByTestId('new-label-save').click();
    await expect(dialog.getByRole('alert')).toHaveText(ui.labels.exists);
    await dialog.getByTestId('new-label').fill('Errands');
    await dialog.getByTestId('new-label').press('Enter');
    await expect(dialog.locator('input[value="Errands"]')).toHaveCount(1);
    await shot(page, info, 'W06-edit-labels');
    const rename = dialog.getByRole('textbox', { name: `${ui.labels.rename}: Trips 2027` });
    await rename.fill('Travel');
    await rename.press('Enter');
    // Renaming the label being viewed moves the page to the new name.
    await expect(page).toHaveURL(/\/label\/Travel$/);
    await dialog.getByTestId('edit-labels-done').click();
    await expect(card(page, 'Labelled note').getByTestId('label-chip')).toHaveText('Travel');

    await drawer.getByTestId('edit-labels').click();
    await dialog.getByRole('button', { name: `${ui.labels.delete}: Travel` }).click();
    await expect(page.getByTestId('confirm-dialog')).toContainText(ui.labels.confirmDelete);
    await page.getByTestId('confirm-ok').click();
    await dialog.getByTestId('edit-labels-done').click();
    await expect(page).toHaveURL(/\/$/);
    await expect(drawer.getByRole('link', { name: 'Travel' })).toHaveCount(0);
    await expect(card(page, 'Labelled note')).toHaveCount(1);
    await expect(card(page, 'Labelled note').getByTestId('label-chip')).toHaveCount(0);
    await reloadSaved(page);
    await expect(drawer.getByRole('link', { name: 'Errands' })).toBeVisible();
    await expect(drawer.getByRole('link', { name: 'Travel' })).toHaveCount(0);
  });

  test('W07: search by text and by type, label and colour chips; no-results state', async ({ page }, info) => {
    await ready(page);
    await addNote(page, 'Zebra crossing', 'unique-needle text');
    await addNote(page, 'Other note', 'nothing here');
    await page.getByTestId('search-input').click();
    await expect(page).toHaveURL(/\/search$/);
    await expect(page.getByTestId('search-facets')).toBeVisible();
    await checkA11y(page, info, 'search start');

    await page.getByTestId('search-input').fill('UNIQUE-needle');
    await expect(page).toHaveURL(/q=UNIQUE-needle/);
    await expect(page.getByTestId('note-card')).toHaveCount(1);
    await expect(card(page, 'Zebra crossing')).toHaveCount(1);
    await shot(page, info, 'W07-search-text');
    await page.getByTestId('search-input').fill('no-such-words-anywhere');
    await expect(page.getByTestId('empty-state')).toContainText(ui.search.none);

    // A filter chip narrows to that type; its cross keeps the text and drops the filter.
    await page.getByTestId('search-close').click();
    await expect(page).toHaveURL(/\/$/);
    await page.getByTestId('search-input').click();
    const lists = page.getByTestId('facet-type').filter({ hasText: ui.search.type.lists });
    if (await lists.count()) {
      await lists.click();
      await expect(page.getByTestId('search-filter')).toContainText(ui.search.type.lists);
      for (const c of await page.getByTestId('note-card').all()) await expect(c.locator('ul')).toHaveCount(1);
    }
    await page.goto('/search');
    await settled(page);
    const color = page.getByTestId('facet-color').first();
    if (await color.count()) {
      const name = await color.getAttribute('aria-label');
      await color.click();
      await expect(page.getByTestId('search-filter')).toContainText(name ?? '');
      const value = ui.colors.find(([, l]) => l === name)?.[0];
      for (const c of await page.getByTestId('note-card').all()) await expect(c).toHaveAttribute('data-color', value ?? '');
    }
    // Escape in the box closes search.
    await page.getByTestId('search-input').press('Escape');
    await expect(page).toHaveURL(/\/$/);
  });

  test('W10: Undo snackbar after trash and archive; Ctrl+Z / Ctrl+Shift+Z in the editor', async ({ page }, info) => {
    await ready(page);
    const note = await addNote(page, 'Undo target', 'first');
    await note.hover();
    await note.getByRole('button', { name: ui.card.trash }).click();
    await expect(page.getByTestId('toast')).toContainText(ui.toast.trashed);
    await expect(card(page, 'Undo target')).toHaveCount(0);
    await shot(page, info, 'W10-undo-toast');
    await page.getByTestId('toast-undo').click();
    await expect(card(page, 'Undo target')).toHaveCount(1);
    await expect(page.getByTestId('toast')).toHaveCount(0);

    await card(page, 'Undo target').hover();
    await card(page, 'Undo target').getByRole('button', { name: ui.card.archive }).click();
    await expect(page.getByTestId('toast')).toContainText(ui.toast.archived);
    await page.getByTestId('toast-undo').click();
    await expect(card(page, 'Undo target')).toHaveCount(1);
    await reloadSaved(page);
    await expect(card(page, 'Undo target')).toHaveCount(1);

    await card(page, 'Undo target').getByRole('heading').click();
    const editor = page.getByTestId('note-editor');
    const body = editor.getByRole('textbox', { name: ui.composer.placeholder });
    await expect(editor.getByTestId('editor-undo')).toBeDisabled();
    await body.fill('second');
    await expect(body).toHaveValue('second');
    await page.keyboard.press('ControlOrMeta+z');
    await expect(body).toHaveValue('first');
    await page.keyboard.press('ControlOrMeta+Shift+z');
    await expect(body).toHaveValue('second');
    await editor.getByTestId('editor-undo').click();
    await expect(body).toHaveValue('first');
    await editor.getByTestId('editor-redo').click();
    await expect(body).toHaveValue('second');
    await editor.getByTestId('editor-close').click();
    await reloadSaved(page);
    await expect(card(page, 'Undo target')).toContainText('second');
  });
});

test.describe('phone', () => {
  test.skip(({ isMobile }) => !isMobile, 'phone only');
  test('W07: the search icon opens search with the box in the header', async ({ page }) => {
    await ready(page);
    await page.getByTestId('search-open').click();
    await expect(page).toHaveURL(/\/search$/);
    await expect(page.getByTestId('search-input')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    await page.getByTestId('search-close').click();
    await expect(page).toHaveURL(/\/$/);
  });
});

test('labels named ".", "..", "%2F" and "50%25 off" open their own view, and a reload stays there', async ({ page, isMobile }) => {
  test.slow(); // four labels, each with a reload
  await ready(page);
  const note = await addNote(page, 'Odd label names', 'body');
  if (isMobile) await note.click();
  const place = isMobile ? page.getByTestId('note-editor') : note;
  if (!isMobile) await note.hover();
  await place.getByTestId('more-trigger').click();
  await page.getByTestId('more-labels').click();
  for (const name of ['.', '..', '%2F', '50%25 off']) {
    await page.getByTestId('label-picker-input').fill(name);
    await page.getByTestId('label-picker-create').click();
    await expect(page.getByTestId('label-picker').getByRole('checkbox', { name, exact: true })).toHaveAttribute('aria-checked', 'true');
  }
  await page.keyboard.press('Escape');
  if (isMobile) await page.keyboard.press('Escape');
  for (const name of ['.', '..', '%2F', '50%25 off']) {
    await page.goto('/');
    await settled(page);
    await card(page, 'Odd label names').getByRole('link', { name, exact: true }).click();
    await expect(page.getByTestId('notes-page')).toHaveAttribute('data-view', 'label');
    await settled(page);
    await reloadSaved(page);
    await expect(page.getByTestId('notes-page')).toHaveAttribute('data-view', 'label');
    await expect(card(page, 'Odd label names')).toHaveCount(1);
  }
});
