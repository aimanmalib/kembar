// P1d part 2 on desktop: W11 multi-select and bulk actions, W12 reminders,
// W15 Make a copy and show / hide checkboxes. Notes are created by the test
// itself, so the owner's seed can change freely.
import { checkA11y, expect, test } from '../alat/gerbang/fixture.ts';
import reminders from '../src/data/reminders.json' with { type: 'json' };
import ui from '../src/data/ui.json' with { type: 'json' };
import { addNote, card, ready, reloadSaved, settled, shot } from './support/app.ts';

test.describe('desktop', () => {
  test.skip(({ isMobile }) => isMobile, 'selection and the card tools need hover (the phone uses the editor)');

  test('W11: select two notes, bulk colour, pin, archive with one Undo, Escape clears', async ({ page }, info) => {
    test.slow(); // several bulk writes and a reload on a shared host
    await ready(page);
    const a = await addNote(page, 'Select A');
    const b = await addNote(page, 'Select B');
    await a.hover();
    await a.getByTestId('select').click();
    const bar = page.getByTestId('selection-bar');
    await expect(bar).toBeVisible();
    await expect(page.getByTestId('selection-count')).toHaveText(ui.selection.count.replace('{n}', '1'));
    // While selecting, clicking a card selects it instead of opening the editor.
    await b.click({ position: { x: 40, y: 10 } });
    await expect(page.getByTestId('note-editor')).toHaveCount(0);
    await expect(page.getByTestId('selection-count')).toHaveText(ui.selection.count.replace('{n}', '2'));
    await expect(a).toHaveAttribute('data-selected', 'true');
    await checkA11y(page, info, 'selection bar');
    await shot(page, info, 'W11-selection');

    await bar.getByTestId('color-trigger').click();
    await page.getByTestId('color-panel').getByRole('radio', { name: 'Teal' }).click();
    await page.keyboard.press('Escape');
    await expect(a).toHaveAttribute('data-color', 'teal');
    await expect(b).toHaveAttribute('data-color', 'teal');

    await bar.getByTestId('selection-pin').click();
    await expect(
      page
        .getByTestId('pinned-grid')
        .getByTestId('note-card')
        .filter({ hasText: /Select [AB]/ }),
    ).toHaveCount(2);

    await bar.getByTestId('selection-archive').click();
    await expect(bar).toHaveCount(0);
    await expect(page.getByTestId('toast')).toContainText(ui.toast.archivedMany.replace('{n}', '2'));
    await expect(card(page, 'Select A')).toHaveCount(0);
    await expect(card(page, 'Select B')).toHaveCount(0);
    // One Undo brings both back (one operation).
    await page.getByTestId('toast').getByRole('button', { name: ui.toast.undo }).click();
    await expect(card(page, 'Select A')).toHaveCount(1);
    await expect(card(page, 'Select B')).toHaveCount(1);

    await card(page, 'Select A').hover();
    await card(page, 'Select A').getByTestId('select').click();
    await expect(bar).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(bar).toHaveCount(0);
    await expect(card(page, 'Select A')).toHaveAttribute('data-selected', 'false');

    // Bulk delete and copy from the selection's More menu.
    for (const n of ['Select A', 'Select B']) {
      await card(page, n).hover();
      await card(page, n).getByTestId('select').click();
    }
    await bar.getByTestId('selection-more').click();
    await page.getByTestId('selection-copy').click();
    await expect(card(page, 'Select A')).toHaveCount(2);
    await expect(card(page, 'Select B')).toHaveCount(2);
    await reloadSaved(page);
    await expect(card(page, 'Select A')).toHaveCount(2);
  });

  test('W11: label several notes at once; a label on some of them shows as mixed', async ({ page }, info) => {
    test.slow();
    await ready(page);
    const names = ['Bulk one', 'Bulk two'];
    for (const n of names) await addNote(page, n);
    const pick = async (n: string) => {
      await card(page, n).hover();
      await card(page, n).getByTestId('select').click();
    };
    const openPicker = async () => {
      await page.getByTestId('selection-more').click();
      await page.getByTestId('selection-labels').click();
    };
    const box = page.getByTestId('label-picker').getByRole('checkbox', { name: 'Bulk label' });

    // Label one note, then select both: the label is mixed; ticking it covers both.
    await pick('Bulk one');
    await openPicker();
    await page.getByTestId('label-picker-input').fill('Bulk label');
    await page.getByTestId('label-picker-create').click();
    await expect(box).toHaveAttribute('aria-checked', 'true');
    await page.keyboard.press('Escape');
    await pick('Bulk two');
    await openPicker();
    await expect(box).toHaveAttribute('aria-checked', 'mixed');
    await checkA11y(page, info, 'bulk label picker');
    await shot(page, info, 'W11-labels');
    await box.click();
    await expect(box).toHaveAttribute('aria-checked', 'true');
    for (const n of names) await expect(card(page, n).getByTestId('label-chip')).toHaveText('Bulk label');
    await box.click();
    for (const n of names) await expect(card(page, n).getByTestId('label-chip')).toHaveCount(0);
  });

  test('W12: set a reminder from a preset and from date and time; chip, Reminders view, remove', async ({ page }, info) => {
    test.slow();
    await ready(page);
    const note = await addNote(page, 'Remind note');
    await note.hover();
    await note.getByTestId('reminder-trigger').click();
    const panel = page.getByTestId('reminder-panel');
    await expect(panel.getByTestId('reminder-tomorrow')).toBeVisible();
    await checkA11y(page, info, 'reminder picker');
    await panel.getByTestId('reminder-tomorrow').click();
    await expect(note.getByTestId('reminder-chip')).toContainText(reminders.text.tomorrow.replace(', {time}', ''));

    await page.getByTestId('drawer').getByRole('link', { name: ui.nav.reminders }).click();
    await settled(page);
    await expect(card(page, 'Remind note')).toHaveCount(1);
    await shot(page, info, 'W12-reminders');

    // Change it through the chip: a date in the past is refused, a future one saved.
    await card(page, 'Remind note').getByTestId('reminder-chip').click();
    await panel.getByTestId('reminder-pick').click();
    await panel.getByTestId('reminder-date').fill('2020-01-02');
    await panel.getByTestId('reminder-time').fill('09:30');
    await panel.getByTestId('reminder-save').click();
    await expect(panel.getByRole('alert')).toHaveText(reminders.text.past);
    const year = new Date().getFullYear() + 1;
    await panel.getByTestId('reminder-date').fill(`${year}-03-04`);
    await panel.getByTestId('reminder-save').click();
    await expect(panel).toHaveCount(0);
    await expect(card(page, 'Remind note').getByTestId('reminder-chip')).toContainText(String(year));
    await reloadSaved(page);
    await expect(card(page, 'Remind note').getByTestId('reminder-chip')).toContainText(String(year));

    await card(page, 'Remind note').getByTestId('reminder-chip').click();
    await page.getByTestId('reminder-panel').getByTestId('reminder-remove').click();
    await expect(card(page, 'Remind note')).toHaveCount(0);
    await page.getByTestId('drawer').getByRole('link', { name: ui.nav.notes }).click();
    await settled(page);
    await expect(card(page, 'Remind note').getByTestId('reminder-chip')).toHaveCount(0);
  });

  test('W12: a repeating reminder shows how often, is kept after a reload, and can be made to happen once', async ({ page }, info) => {
    test.slow();
    await ready(page);
    const [often, other] = [reminders.repeats[1]!, reminders.repeats[2]!];
    const note = await addNote(page, 'Repeat note');
    await note.hover();
    await note.getByTestId('reminder-trigger').click();
    const panel = page.getByTestId('reminder-panel');
    await panel.getByTestId('reminder-pick').click();
    await expect(panel.getByTestId('reminder-repeat').locator('option')).toHaveText([
      reminders.text.repeatNone,
      ...reminders.repeats.map((r) => r.label),
    ]);
    await panel.getByTestId('reminder-repeat').selectOption(often.id);
    await checkA11y(page, info, 'reminder pick form');
    await panel.getByTestId('reminder-save').click();
    const chip = note.getByTestId('reminder-chip');
    await expect(chip).toContainText(often.chip);
    await reloadSaved(page);
    await expect(chip).toContainText(often.chip);

    // The form opens with the saved choice; in the editor too.
    await note.getByText('Repeat note').click();
    const editor = page.getByTestId('note-editor');
    await editor.getByTestId('reminder-chip').click();
    await editor.getByTestId('reminder-pick').click();
    await expect(editor.getByTestId('reminder-repeat')).toHaveValue(often.id);
    await editor.getByTestId('reminder-repeat').selectOption(other.id);
    await editor.getByTestId('reminder-save').click();
    await expect(editor.getByTestId('reminder-chip')).toContainText(other.chip);
    await editor.getByTestId('reminder-chip').click();
    await editor.getByTestId('reminder-pick').click();
    await editor.getByTestId('reminder-repeat').selectOption('');
    await editor.getByTestId('reminder-save').click();
    await expect(editor.getByTestId('reminder-chip')).not.toContainText(other.chip);
  });

  test('W15: Make a copy from a card; show and hide checkboxes in the editor', async ({ page }) => {
    test.slow();
    await ready(page);
    const note = await addNote(page, 'Copy me', 'milk\neggs');
    await note.hover();
    await note.getByTestId('more-trigger').click();
    await page.getByTestId('more-copy').click();
    await expect(card(page, 'Copy me')).toHaveCount(2);

    await card(page, 'Copy me').first().click();
    const editor = page.getByTestId('note-editor');
    await editor.getByTestId('more-trigger').click();
    await expect(page.getByTestId('more-checkboxes')).toHaveText(ui.more.checkboxes);
    await page.getByTestId('more-checkboxes').click();
    await expect(editor.getByRole('textbox', { name: ui.editor.listItem })).toHaveCount(3); // two items + the new-item row
    await editor.getByTestId('editor-close').click();
    await expect(card(page, 'Copy me').first().getByRole('checkbox')).toHaveCount(2);

    await card(page, 'Copy me').first().click();
    await editor.getByTestId('more-trigger').click();
    await expect(page.getByTestId('more-checkboxes')).toHaveText(ui.more.hideCheckboxes);
    await page.getByTestId('more-checkboxes').click();
    await editor.getByTestId('editor-close').click();
    await expect(card(page, 'Copy me').first()).toContainText('milk');
    await expect(card(page, 'Copy me').first().getByRole('checkbox')).toHaveCount(0);
  });
});

test('W12: the whole pick form shows over the editor of a short note', async ({ page }) => {
  test.slow();
  await ready(page);
  const often = reminders.repeats[0]!;
  await (await addNote(page, 'Repeat anywhere')).click();
  const editor = page.getByTestId('note-editor');
  await editor.getByTestId('reminder-trigger').click();
  await editor.getByTestId('reminder-pick').click();
  await editor.getByTestId('reminder-repeat').selectOption(often.id);
  // The editor of a short note is lower than the panel and must not clip it.
  const visible = await editor.getByTestId('reminder-panel').evaluate((el) => {
    const { left, right, top, bottom } = el.getBoundingClientRect();
    const x = (left + right) / 2;
    return {
      inside: left >= 0 && top >= 0 && right <= innerWidth && bottom <= innerHeight,
      topEdge: el.contains(document.elementFromPoint(x, top + 4)),
      bottomEdge: el.contains(document.elementFromPoint(x, bottom - 4)),
    };
  });
  expect(visible).toEqual({ inside: true, topEdge: true, bottomEdge: true });
  await editor.getByTestId('reminder-save').click();
  await expect(editor.getByTestId('reminder-chip')).toContainText(often.chip);
});
