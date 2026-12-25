// The production policy allows no inline styles (deploy/headers.conf). Radix's
// scroll lock adds a <style> when a menu or popover is modal, so the reminder
// note, its picker and the settings menu are opened here. The console guard
// fails the test on anything the policy refuses (ADR 0039).
import { expect, test } from '../alat/gerbang/fixture.ts';
import { addNote, card, ready, still } from './support/app.ts';

test('a note with a reminder, its picker and the settings menu add no <style> element', async ({ page }) => {
  test.slow(); // many steps; near the default timeout on a loaded host
  await ready(page);
  const noStyle = () => expect(page.locator('style')).toHaveCount(0);
  await addNote(page, 'Cake for the party');
  await card(page, 'Cake for the party').click();
  const editor = page.locator('dialog[open]');
  await editor.getByTestId('reminder-trigger').click();
  await page.getByTestId('reminder-tomorrow').click();
  await editor.getByTestId('reminder-chip').click();
  await noStyle();
  await page.getByTestId('reminder-pick').click();
  await page.getByTestId('reminder-date').click();
  await page.getByTestId('reminder-time').click();
  await page.getByTestId('reminder-repeat').focus();
  await still(page);
  await noStyle();
  await page.getByTestId('reminder-back').click();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('reminder-panel')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(editor).toHaveCount(0);

  await page.getByTestId('settings-trigger').click();
  await expect(page.getByRole('menu')).toBeVisible();
  await still(page);
  await noStyle();
});
