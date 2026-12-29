// Undo after a reload (ADR 0069), in the browser's own session storage.
import { expect, openSecondTab, test } from '../alat/gerbang/fixture.ts';
import ui from '../src/data/ui.json' with { type: 'json' };
import { addNote, card, ready, reloadSaved } from './support/app.ts';

const UNDO = 'ControlOrMeta+z';
const REDO = 'ControlOrMeta+Shift+z';

test('undo and redo still work after a reload, and a new tab has nothing to undo', async ({ page }) => {
  await ready(page);
  await addNote(page, 'Outlives a reload');
  const note = card(page, 'Outlives a reload');
  await note.focus();
  await page.keyboard.press('e');
  await expect(note).toHaveCount(0);

  await reloadSaved(page);
  await page.keyboard.press(UNDO);
  await expect(note).toHaveCount(1);
  await reloadSaved(page);
  await page.keyboard.press(REDO);
  await expect(note).toHaveCount(0);
  await page.keyboard.press(UNDO);
  await expect(note).toHaveCount(1);

  const other = await openSecondTab(page);
  await other.keyboard.press(UNDO);
  await expect(other.getByTestId('toast')).toContainText(ui.history.nothingToUndo);
  await expect(card(other, 'Outlives a reload')).toHaveCount(1);
});
