// The open composer's toolbar works on the draft (W01): colour, reminder,
// label, checkboxes, undo and redo end up on the note that closing creates;
// Archive files it at once. Runs on desktop and phone.
import { checkA11y, expect, test } from '../alat/gerbang/fixture.ts';
import reminders from '../src/data/reminders.json' with { type: 'json' };
import ui from '../src/data/ui.json' with { type: 'json' };
import { card, ready, reloadSaved, settled, shot, still } from './support/app.ts';

test('W01: the composer tools set colour, reminder, label and checkboxes on the new note', async ({ page }, info) => {
  test.slow(); // several popovers and a reload on a shared host
  await ready(page);
  await page.getByTestId('composer-open').click();
  const composer = page.getByTestId('composer');
  await composer.getByRole('textbox', { name: ui.composer.title }).fill('Tool note');
  await composer.getByRole('textbox', { name: ui.composer.placeholder }).fill('milk\neggs');

  await composer.getByTestId('color-trigger').click();
  await page.getByTestId('color-panel').getByRole('radio', { name: 'Teal' }).click();
  await expect(composer).toHaveAttribute('data-color', 'teal');
  // Escape closes the popover only; the draft stays open.
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('color-panel')).toHaveCount(0);
  await expect(composer).toHaveAttribute('data-open', 'true');

  await composer.getByTestId('reminder-trigger').click();
  await page.getByTestId('reminder-tomorrow').click();
  await expect(composer.getByTestId('reminder-chip')).toContainText(reminders.text.tomorrow.replace(', {time}', ''));

  await composer.getByTestId('more-trigger').click();
  await page.getByTestId('more-labels').click();
  await page.getByTestId('label-picker-input').fill('Composer label');
  await page.getByTestId('label-picker-create').click();
  await expect(composer.getByTestId('editor-label')).toHaveText('Composer label');
  // The open picker stays inside the screen.
  const panel = (await page.getByTestId('more-panel').boundingBox())!;
  expect(panel.x).toBeGreaterThanOrEqual(0);
  expect(panel.x + panel.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  await page.keyboard.press('Escape');

  await composer.getByTestId('more-trigger').click();
  await page.getByTestId('more-checkboxes').click();
  await expect(composer).toHaveAttribute('data-kind', 'list');
  await composer.getByTestId('composer-undo').click();
  await expect(composer).toHaveAttribute('data-kind', 'text');
  await composer.getByTestId('composer-redo').click();
  await expect(composer).toHaveAttribute('data-kind', 'list');
  await still(page);
  await checkA11y(page, info, 'composer with colour and chips');
  await page.evaluate(() => window.scrollTo(0, 0)); // clicks may have scrolled the page
  await shot(page, info, 'W01-composer-tools');
  await composer.getByTestId('composer-close').click();

  const saved = card(page, 'Tool note');
  await expect(saved).toHaveCount(1);
  await reloadSaved(page);
  await expect(saved).toHaveAttribute('data-color', 'teal');
  await expect(saved.getByTestId('reminder-chip')).toHaveCount(1);
  await expect(saved.getByTestId('label-chip')).toHaveText('Composer label');
  await expect(saved.getByRole('checkbox')).toHaveCount(2);
});

test('W01: Archive in the composer files the new note; Undo brings it back to Notes', async ({ page }) => {
  await ready(page);
  await page.getByTestId('composer-open').click();
  // An empty draft is discarded: no note, no snackbar.
  await page.getByTestId('composer-archive').click();
  await expect(page.getByTestId('composer')).toHaveAttribute('data-open', 'false');
  await expect(page.getByTestId('toast')).toHaveCount(0);

  await page.getByTestId('composer-open').click();
  await page.getByRole('textbox', { name: ui.composer.title }).fill('Straight to archive');
  await page.getByTestId('composer-archive').click();
  await expect(page.getByTestId('toast')).toContainText(ui.toast.archived);
  await expect(card(page, 'Straight to archive')).toHaveCount(0);
  await page.getByTestId('toast-undo').click();
  await expect(card(page, 'Straight to archive')).toHaveCount(1);
});

test('W06: a note made in a label view gets that label', async ({ page }) => {
  await ready(page);
  await page.getByTestId('composer-open').click();
  await page.getByRole('textbox', { name: ui.composer.title }).fill('First of label');
  await page.getByTestId('composer').getByTestId('more-trigger').click();
  await page.getByTestId('more-labels').click();
  await page.getByTestId('label-picker-input').fill('Viewed');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('composer').getByTestId('editor-label')).toHaveText('Viewed');
  await page.keyboard.press('Escape');
  await page.getByTestId('composer-close').click();
  await card(page, 'First of label').getByRole('link', { name: 'Viewed' }).click();
  await expect(page.getByTestId('notes-page')).toHaveAttribute('data-view', 'label');
  await settled(page);
  await page.getByTestId('composer-open').click();
  await page.getByRole('textbox', { name: ui.composer.title }).fill('Made in label view');
  await page.getByTestId('composer-close').click();
  await expect(card(page, 'Made in label view').getByTestId('label-chip')).toHaveText('Viewed');
});
