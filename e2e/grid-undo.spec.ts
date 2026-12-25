// Undo and redo from the grid (ADR 0041): Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z
// outside the editor and outside text fields walk the store's history. Both
// engines run it: WebKit is where Command+Z also belongs to the browser.
import { expect, openSecondTab, test } from '../alat/gerbang/fixture.ts';
import ui from '../src/data/ui.json' with { type: 'json' };
import { addNote, card, noteCount, ready, reloadSaved, saved, settled, shot, still } from './support/app.ts';

const UNDO = 'ControlOrMeta+z';
const REDO = 'ControlOrMeta+Shift+z';
const { names } = ui.history;
const undone = (what: string) => ui.history.undone.replace('{what}', what);
const redone = (what: string) => ui.history.redone.replace('{what}', what);

test('archive, undo and redo from the grid, with focus on the note and the result stored', async ({ page }, info) => {
  await ready(page);
  await addNote(page, 'Grid undo');
  const note = card(page, 'Grid undo');
  const toast = page.getByTestId('toast');
  await note.focus();
  await page.keyboard.press('e');
  await expect(note).toHaveCount(0);

  await page.keyboard.press(UNDO);
  await expect(note).toHaveCount(1);
  await expect(note).toBeFocused();
  await expect(toast).toContainText(undone(names.archive));
  // The archive toast and its Undo button are gone: that button would now undo an older step.
  await expect(page.getByTestId('toast-undo')).toHaveCount(0);
  await still(page);
  await shot(page, info, 'grid-undo');

  await page.keyboard.press(REDO);
  await expect(note).toHaveCount(0);
  await expect(toast).toContainText(redone(names.archive));

  await page.keyboard.press(UNDO);
  await reloadSaved(page);
  await expect(note).toHaveCount(1);
});

test('the toast stays clear of the event label, also where the label wraps', async ({ page }) => {
  test.slow(); // three loads
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 700 });
    await ready(page);
    await page.keyboard.press(UNDO);
    await expect(page.getByTestId('toast')).toBeVisible();
    await still(page);
    const toast = (await page.getByTestId('toast').boundingBox())!;
    const pill = (await page.getByTestId('label-pill').boundingBox())!;
    expect(toast.y + toast.height, `at ${width} px`).toBeLessThanOrEqual(pill.y);
  }
});

test('with nothing to undo or redo the toast says so and the notes stay', async ({ page }) => {
  await ready(page);
  const before = await noteCount(page);
  await page.keyboard.press(UNDO);
  await expect(page.getByTestId('toast')).toContainText(ui.history.nothingToUndo);
  await page.keyboard.press(REDO);
  await expect(page.getByTestId('toast')).toContainText(ui.history.nothingToRedo);
  expect(await noteCount(page)).toBe(before);
});

test('in the search field the key undoes typing, not notes', async ({ page, isMobile }) => {
  await ready(page);
  await addNote(page, 'Stays pinned');
  const note = card(page, 'Stays pinned');
  await note.focus();
  await page.keyboard.press('f');
  await expect(note).toHaveAttribute('data-pinned', 'true');
  if (isMobile) await page.getByTestId('search-open').click();
  const field = page.getByTestId('search-input');
  await field.focus();
  await page.keyboard.type('Stays');
  await expect(field).toHaveValue('Stays');
  await settled(page);
  await page.keyboard.press(UNDO);
  await expect(field).not.toHaveValue('Stays');
  await expect(page.getByTestId('toast')).toHaveCount(0);
  await field.fill('Stays');
  await expect(note).toHaveAttribute('data-pinned', 'true');
});

test('in the open editor the key undoes the draft, not the last change to the notes', async ({ page }) => {
  await ready(page);
  await addNote(page, 'Editor undo', 'first');
  const note = card(page, 'Editor undo');
  await note.focus();
  await page.keyboard.press('f');
  await expect(note).toHaveAttribute('data-pinned', 'true');
  await note.getByRole('heading').click();
  const editor = page.getByTestId('note-editor');
  const body = editor.getByRole('textbox', { name: ui.composer.placeholder });
  await body.fill('second');
  await page.keyboard.press(UNDO);
  await expect(body).toHaveValue('first');
  await page.keyboard.press(UNDO);
  await page.getByTestId('editor-close').click();
  await expect(editor).toHaveCount(0);
  await expect(note).toHaveAttribute('data-pinned', 'true');
});

test('a note deleted forever does not come back', async ({ page }) => {
  await ready(page);
  await addNote(page, 'Gone for good');
  await card(page, 'Gone for good').focus();
  await page.keyboard.press('#');
  await saved(page);
  await page.evaluate(() => {
    history.pushState({}, '', '/trash');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  await settled(page);
  await card(page, 'Gone for good').getByRole('button', { name: ui.card.deleteForever }).click();
  await page.getByTestId('confirm-ok').click();
  await expect(card(page, 'Gone for good')).toHaveCount(0);
  const left = await noteCount(page);
  await page.keyboard.press(UNDO);
  await expect(page.getByTestId('toast')).toContainText(ui.history.nothingToUndo);
  expect(await noteCount(page)).toBe(left);
});

test('a note deleted forever in another tab does not come back in this one', async ({ page }) => {
  test.slow(); // two tabs
  await ready(page);
  await addNote(page, 'Undo stays');
  await addNote(page, 'Gone elsewhere');
  await card(page, 'Gone elsewhere').focus();
  await page.keyboard.press('#');
  await saved(page);
  await page.getByTestId('toast').hover(); // the toast stays while the pointer is on it
  await expect(page.getByTestId('toast-undo')).toBeVisible();
  const before = await noteCount(page);

  const other = await openSecondTab(page);
  await ready(other, '/trash');
  await card(other, 'Gone elsewhere').getByRole('button', { name: ui.card.deleteForever }).click();
  await other.getByTestId('confirm-ok').click();
  await expect.poll(() => noteCount(page)).toBe(before - 1);
  // Its button would now undo the older note.
  await expect(page.getByTestId('toast-undo')).toHaveCount(0);

  await page.bringToFront();
  await page.keyboard.press(UNDO);
  await expect(page.getByTestId('toast')).toContainText(undone(names.create));
  await page.keyboard.press(UNDO);
  await expect(page.getByTestId('toast')).toContainText(ui.history.nothingToUndo);
  await page.keyboard.press(REDO);
  await page.keyboard.press(REDO);
  await expect(page.getByTestId('toast')).toContainText(ui.history.nothingToRedo);
  await saved(page);
  await expect(card(page, 'Undo stays')).toHaveCount(1);
  expect(await noteCount(page)).toBe(before - 1);
  await reloadSaved(page);
  expect(await noteCount(page)).toBe(before - 1);
});
