// Changes that are easy to make by accident can be taken back: a card moved by a
// finger offers Undo, that Undo never takes back a later change, "Reset demo" asks
// first, and several pasted lines are one step.
import type { Page } from '@playwright/test';
import { checkA11y, expect, test } from '../alat/gerbang/fixture.ts';
import ui from '../src/data/ui.json' with { type: 'json' };
import { addNote, card, noteCount, ready, readyWithoutTour, still } from './support/app.ts';
import { liveDrag } from './support/drag.ts';
import { HOLD } from './support/finger.ts';

const others = (page: Page) =>
  page.getByTestId('others-grid').getByTestId('note-card').evaluateAll((cards) => cards.map((c) => c.getAttribute('aria-label')));

for (const [pointerType, holdMs] of [
  ['touch', HOLD],
  ['mouse', 0],
] as const) {
  test(`${pointerType}: a moved card says so and Undo in that message puts it back`, async ({ page }) => {
    await readyWithoutTour(page);
    const before = await others(page);
    await liveDrag(page, { fromTitle: before[0]!, ontoTitle: before[1]!, pointerType, holdMs });
    const toast = page.getByTestId('toast');
    await expect(toast).toContainText(ui.toast.moved);
    expect(await others(page)).not.toEqual(before);
    await page.getByTestId('toast-undo').click();
    await expect.poll(() => others(page)).toEqual(before);
  });
}

test('a message goes when another change is made, so its Undo never takes back the wrong one', async ({ page }) => {
  await ready(page);
  const pinned = page.getByTestId('pinned-grid');
  await card(page, 'Quotes').focus();
  await page.keyboard.press('e');
  await expect(page.getByTestId('toast')).toContainText(ui.toast.archived);
  await expect(card(page, 'Quotes')).toHaveCount(0);
  await expect(page.getByTestId('toast-undo')).toBeVisible();
  await card(page, 'Gym').focus();
  await page.keyboard.press('f');
  await expect(pinned.getByTestId('note-card').filter({ hasText: 'Squats' })).toHaveCount(1);
  await expect(page.getByTestId('toast')).toHaveCount(0);
  // The keys still walk back through both, newest first.
  await page.keyboard.press('ControlOrMeta+z');
  await expect(pinned.getByTestId('note-card').filter({ hasText: 'Squats' })).toHaveCount(0);
  await expect(card(page, 'Quotes')).toHaveCount(0);
  await page.keyboard.press('ControlOrMeta+z');
  await expect(card(page, 'Quotes')).toHaveCount(1);
});

test('Reset demo asks first: Cancel keeps the notes, Reset brings the ten demo notes back', async ({ page }, info) => {
  await ready(page);
  await addNote(page, 'Mine to keep');
  expect(await noteCount(page)).toBe(11);
  const ask = async () => {
    await page.getByTestId('settings-trigger').click();
    await page.getByTestId('reset-demo').click();
    await expect(page.getByTestId('confirm-dialog')).toContainText(ui.reset.confirm);
  };
  await ask();
  await still(page);
  await checkA11y(page, info, 'reset question');
  await page.getByTestId('confirm-dialog').getByRole('button', { name: ui.trash.cancel }).click();
  await expect(page.getByTestId('confirm-dialog')).toHaveCount(0);
  await expect(page.getByTestId('settings-trigger')).toBeFocused();
  await expect(card(page, 'Mine to keep')).toHaveCount(1);
  await ask();
  await page.getByTestId('confirm-ok').click();
  await expect(card(page, 'Mine to keep')).toHaveCount(0);
  await expect.poll(() => noteCount(page)).toBe(10);
});

/** A paste as the browser sends it; WebKit in Playwright has no clipboard of its own. */
const paste = (page: Page, text: string) =>
  page.evaluate((t) => {
    const data = new DataTransfer();
    data.setData('text/plain', t);
    document.activeElement!.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
  }, text);

test('several lines pasted into a list become items of their own, in the new-item row and inside an item', async ({ page }) => {
  await ready(page);
  await page.getByTestId('composer-new-list').click();
  const items = () => page.getByTestId('composer').getByTestId('list-item').locator('input').evaluateAll((els) => els.map((el) => (el as HTMLInputElement).value));
  await page.getByTestId('list-add').focus();
  await paste(page, 'Soap\r\nPlug\n\nSalt');
  await expect.poll(items).toEqual(['Soap', 'Plug', 'Salt']);
  await expect(page.getByTestId('composer').getByTestId('list-item').last().locator('input')).toBeFocused();
  await page.keyboard.type(' and pepper');
  await expect.poll(items).toEqual(['Soap', 'Plug', 'Salt and pepper']);
  await page.getByTestId('composer').getByTestId('list-item').first().locator('input').focus();
  await page.keyboard.press('End');
  await paste(page, ' bar\nTowel');
  await expect.poll(items).toEqual(['Soapbar', 'Towel', 'Plug', 'Salt and pepper']);
});
