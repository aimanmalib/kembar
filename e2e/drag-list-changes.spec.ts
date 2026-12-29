// M09: the list changes while a card is held: a note being written is saved, an
// undo brings one back, or another tab archives or deletes one. The card that was
// picked up is the one that moves, and it stays under the pointer.
import type { Locator, Page } from '@playwright/test';
import { expect, openSecondTab, test } from '../alat/gerbang/fixture.ts';
import layout from '../src/data/layout.json' with { type: 'json' };
import rules from '../src/data/rules.json' with { type: 'json' };
import { addNote, card, ready, reloadSaved, saved, settled, still } from './support/app.ts';
import { middle } from './support/finger.ts';

const order = (page: Page, count: number) =>
  page
    .getByTestId('others-grid')
    .getByTestId('note-card')
    .evaluateAll((els, n) => els.slice(0, n).map((e) => e.getAttribute('aria-label')), count);

/** Three notes on top of Others: Held C, Held B, Held A. */
async function threeNotes(page: Page, textOfC = '') {
  await ready(page);
  await addNote(page, 'Held A');
  await addNote(page, 'Held B');
  await addNote(page, 'Held C', textOfC);
  await still(page);
  expect(await order(page, 3)).toEqual(['Held C', 'Held B', 'Held A']);
}

/** Frames a card must stay under the pointer before it is pressed. */
const RESTING_FRAMES = 20;

/** Whether the card is under this point now and in each of the next frames. */
const staysUnder = (note: Locator, at: { x: number; y: number }) =>
  note.evaluate(
    async (el, [x, y, frames]) => {
      for (let i = 0; i < frames; i += 1) {
        if (!el.contains(document.elementFromPoint(x, y))) return false;
        await new Promise(requestAnimationFrame);
      }
      return el.contains(document.elementFromPoint(x, y));
    },
    [at.x, at.y, RESTING_FRAMES] as const,
  );

/**
 * Presses a card and moves just far enough to pick it up. While a field has the
 * focus, WebKit can scroll back to it after the card was measured, so the card is
 * brought to the middle of the window (never left under the header) and measured
 * again until it stays there.
 */
async function pickUp(page: Page, note: Locator) {
  let at = { x: 0, y: 0 };
  await expect
    .poll(async () => {
      await note.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      at = await middle(note);
      await page.mouse.move(at.x, at.y);
      return staysUnder(note, at);
    })
    .toBe(true);
  await page.mouse.down();
  await page.mouse.move(at.x + layout.drag.thresholdPx + 2, at.y, { steps: 2 });
  await expect(note).toHaveAttribute('data-dragging', 'true');
}

async function dropOn(page: Page, note: Locator) {
  await still(page);
  const b = (await note.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 6 });
  await page.mouse.up();
  await expect(page.locator('[data-testid="note-card"][data-dragging]')).toHaveCount(0);
  await still(page);
}

/** Takes a note out of the list in another tab, by its shortcut: archives or deletes it. */
async function removeIn(second: Page, title: string, key: 'e' | '#') {
  await card(second, title).focus();
  await second.keyboard.press(key);
  await expect(card(second, title)).toHaveCount(0);
  await saved(second);
}

test('M09: a note is being written when another card is dragged, and the dragged card is the one that moves', async ({ page }) => {
  await threeNotes(page);
  await page.getByTestId('composer-open').click();
  await page.getByRole('textbox', { name: 'Title' }).fill('Fresh');
  await pickUp(page, card(page, 'Held B'));
  await expect(card(page, 'Fresh')).toHaveCount(1);
  await dropOn(page, card(page, 'Fresh'));
  const moved = ['Held B', 'Fresh', 'Held C', 'Held A'];
  expect(await order(page, 4)).toEqual(moved);
  await reloadSaved(page);
  expect(await order(page, 4)).toEqual(moved);
});

for (const mode of ['grid', 'list'] as const) {
  test.describe(mode, () => {
    // A phone always shows the grid, so the list gets a wider window in both browsers.
    if (mode === 'list') test.use({ viewport: { width: 1024, height: 800 } });

    test(`M09, ${mode}: undo brings a note back during a drag, and the held card stays under the pointer and moves`, async ({ page }) => {
      await page.addInitScript(([key, layout]) => localStorage.setItem(key, JSON.stringify({ layout })), [rules.prefsKey, mode] as const);
      // Taller than the others, so its return changes where every slot is.
      await threeNotes(page, 'One\nTwo\nThree\nFour\nFive');
      await expect(page.getByTestId('others-grid')).toHaveAttribute('data-mode', mode);
      await card(page, 'Held C').focus();
      await page.keyboard.press('e');
      await expect(card(page, 'Held C')).toHaveCount(0);
      await still(page);
      const held = card(page, 'Held A');
      await pickUp(page, held);
      await still(page);
      const before = (await held.boundingBox())!;
      await page.keyboard.press('Control+z');
      await expect(card(page, 'Held C')).toHaveCount(1);
      await still(page);
      const after = (await held.boundingBox())!;
      expect(Math.abs(after.x - before.x)).toBeLessThanOrEqual(1);
      expect(Math.abs(after.y - before.y)).toBeLessThanOrEqual(1);
      await dropOn(page, card(page, 'Held C'));
      const moved = ['Held A', 'Held C', 'Held B'];
      expect(await order(page, 3)).toEqual(moved);
      await reloadSaved(page);
      expect(await order(page, 3)).toEqual(moved);
    });
  });
}

test('M09: another tab archives a note during a drag, and the held card is still the one that moves', async ({ page }) => {
  test.slow(); // a second tab
  await threeNotes(page);
  await saved(page);
  const second = await openSecondTab(page);
  await settled(second);
  await pickUp(page, card(page, 'Held A'));
  await removeIn(second, 'Held C', 'e');
  await expect(card(page, 'Held C')).toHaveCount(0);
  await dropOn(page, card(page, 'Held B'));
  const rest = await order(page, 4);
  expect(rest.slice(0, 2)).toEqual(['Held A', 'Held B']);
  await reloadSaved(page);
  expect(await order(page, 4)).toEqual(rest);
  await second.close();
});

for (const [what, key] of [['deletes', '#'], ['archives', 'e']] as const) {
  test(`M09: another tab ${what} the note being dragged, the drag ends and nothing is stored`, async ({ page }) => {
    test.slow(); // a second tab
    await threeNotes(page);
    await saved(page);
    const second = await openSecondTab(page);
    await settled(second);
    const held = card(page, 'Held A');
    await pickUp(page, held);
    const to = await middle(card(page, 'Held C'));
    await page.mouse.move(to.x, to.y, { steps: 6 });
    await removeIn(second, 'Held A', key);
    await expect(held).toHaveCount(0);
    await expect(page.locator('[data-dragging]')).toHaveCount(0);
    await page.mouse.up();
    await still(page);
    await expect(page.getByTestId('note-editor')).toHaveCount(0);
    expect(await order(page, 2)).toEqual(['Held C', 'Held B']);
    await reloadSaved(page);
    expect(await order(page, 2)).toEqual(['Held C', 'Held B']);
    await second.close();
  });
}
