// E, # and F with notes selected (ADR 0051): the shortcuts act on the whole
// selection, as the selection bar does, and the change is one undo step.
import type { Page } from '@playwright/test';
import { expect, test } from '../alat/gerbang/fixture.ts';
import shortcuts from '../src/data/shortcuts.json' with { type: 'json' };
import ui from '../src/data/ui.json' with { type: 'json' };
import { addNote, card, ready, reloadSaved } from './support/app.ts';

const NAMES = ['Pick one', 'Pick two', 'Pick three'];
const many = (text: string, n: number) => text.replace('{n}', String(n));

/** The three keys: the toast for many notes (the bar's pin has none), and whether the notes leave the view. */
const KEYS = [
  { key: 'e', toast: ui.toast.archivedMany, leaves: true },
  { key: '#', toast: ui.toast.trashedMany, leaves: true },
  { key: 'f', toast: null, leaves: false },
];

const cards = (page: Page) => page.locator('#app').getByTestId('note-card');
const pinned = (page: Page) => page.getByTestId('pinned-grid').getByTestId('note-card');
const ids = (page: Page, list = cards(page)) => list.evaluateAll((all) => all.map((el) => (el as HTMLElement).dataset.noteId ?? '').sort());

async function select(page: Page, names: string[]) {
  for (const name of names) {
    await card(page, name).focus();
    await page.keyboard.press('x');
    await expect(card(page, name)).toHaveAttribute('data-selected', 'true');
  }
}

for (const { key, toast, leaves } of KEYS) {
  test(`${key} acts on three selected notes, and one undo brings them all back`, async ({ page }) => {
    test.slow();
    await ready(page);
    for (const name of NAMES) await addNote(page, name);
    await addNote(page, 'Left alone');
    const before = { all: await ids(page), pinned: await ids(page, pinned(page)) };
    await select(page, NAMES);

    await page.keyboard.press(key);
    const inPlace = leaves ? cards(page) : pinned(page);
    for (const name of NAMES) await expect(inPlace.filter({ hasText: name })).toHaveCount(leaves ? 0 : 1);
    await expect(cards(page).filter({ hasText: 'Left alone' })).toHaveCount(1);
    await expect(pinned(page).filter({ hasText: 'Left alone' })).toHaveCount(0);
    // As with the bar: a change that takes the notes away ends the selection, a pin keeps it.
    await expect(page.getByTestId('selection-bar')).toHaveCount(leaves ? 0 : 1);
    if (toast) await expect(page.getByTestId('toast')).toContainText(many(toast, NAMES.length));
    // The next key still has a note to act on.
    await expect(page.locator('[data-testid="note-card"]:focus')).toHaveCount(1);

    await page.keyboard.press('ControlOrMeta+z');
    await expect.poll(() => ids(page)).toEqual(before.all);
    await expect.poll(() => ids(page, pinned(page))).toEqual(before.pinned);
    await reloadSaved(page);
    await expect.poll(() => ids(page)).toEqual(before.all);
    await expect.poll(() => ids(page, pinned(page))).toEqual(before.pinned);
  });

  test(`Ctrl+A, then ${key}, acts on every note, and one undo brings them all back`, async ({ page }) => {
    test.slow();
    await ready(page);
    await addNote(page, 'One more');
    const before = { all: await ids(page), pinned: await ids(page, pinned(page)) };
    expect(before.all.length).toBeGreaterThan(before.pinned.length);

    await page.keyboard.press('ControlOrMeta+a');
    await expect(page.getByTestId('selection-number')).toHaveText(String(before.all.length));
    await page.keyboard.press(key);
    if (leaves) await expect(cards(page)).toHaveCount(0);
    else await expect.poll(() => ids(page, pinned(page))).toEqual(before.all);
    if (toast) await expect(page.getByTestId('toast')).toContainText(many(toast, before.all.length));

    await page.keyboard.press('ControlOrMeta+z');
    await expect.poll(() => ids(page)).toEqual(before.all);
    await expect.poll(() => ids(page, pinned(page))).toEqual(before.pinned);
  });
}

test('an open picker of the selection bar keeps the key, and the help says the keys act on a selection', async ({ page }) => {
  await ready(page);
  await addNote(page, 'Picker open');
  await select(page, ['Picker open']);
  await page.getByTestId('selection-bar').getByTestId('color-trigger').click();
  await expect(page.getByTestId('color-panel')).toBeVisible();
  await page.keyboard.press('e');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('color-panel')).toHaveCount(0);
  await expect(card(page, 'Picker open')).toHaveAttribute('data-selected', 'true');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('selection-bar')).toHaveCount(0);

  await page.keyboard.press('?');
  const help = page.getByTestId('shortcut-help');
  for (const id of ['archive', 'trash', 'pin']) {
    const words = shortcuts.groups.flatMap((g) => g.shortcuts).find((s) => s.id === id)!.action;
    expect(words).toContain('all selected');
    await expect(help.locator(`[data-id="${id}"]`)).toContainText(words);
  }
  // The longer lines fit the dialog on a narrow phone.
  await page.setViewportSize({ width: 320, height: 640 });
  expect(await help.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
});
