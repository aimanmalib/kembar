// Undo with a second tab on the same notes (ADR 0052): it takes back what this
// tab did and leaves what the other tab has done since, on screen and stored.
import type { Page } from '@playwright/test';
import { expect, openSecondTab, test } from '../alat/gerbang/fixture.ts';
import dossier from '../src/data/dossier.json' with { type: 'json' };
import ui from '../src/data/ui.json' with { type: 'json' };
import { addNote, card, ready, reloadSaved, saved, settled, shot, still } from './support/app.ts';

const UNDO = 'ControlOrMeta+z';
const { names } = ui.history;
const kept = (what: string) => ui.history.undoneKept.replace('{what}', what);
const undone = (what: string) => ui.history.undone.replace('{what}', what);
const toast = (page: Page) => page.getByTestId('toast');

test.beforeEach(() => test.slow()); // two tabs

async function twoTabs(page: Page, titles: string[]) {
  await ready(page);
  for (const title of titles) await addNote(page, title, 'milk');
  await saved(page);
  const other = await openSecondTab(page);
  await settled(other);
  return other;
}

async function write(page: Page, title: string, text: string) {
  await page.bringToFront();
  await card(page, title).getByRole('heading').click();
  const editor = page.getByTestId('note-editor');
  await editor.getByRole('textbox', { name: ui.composer.placeholder }).fill(text);
  await page.getByTestId('editor-close').click();
  await expect(editor).toHaveCount(0);
  await saved(page);
}

async function paint(page: Page, title: string, color: string) {
  await page.bringToFront();
  await card(page, title).focus();
  await page.keyboard.press('x');
  await page.getByTestId('selection-bar').getByTestId('color-trigger').click();
  await page.getByTestId('color-panel').getByRole('radio', { name: color }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('color-panel')).toHaveCount(0);
  await page.getByTestId('selection-clear').click();
  await expect(page.getByTestId('selection-bar')).toHaveCount(0);
  await saved(page);
}

async function undo(page: Page) {
  await page.bringToFront();
  await page.keyboard.press(UNDO);
}

const color = (page: Page, title: string) => card(page, title).getAttribute('data-color');

const SAME = [
  {
    what: 'text',
    change: write,
    first: 'milk, eggs',
    second: 'milk, eggs, tea',
    read: async (page: Page) => ((await card(page, 'Shared').innerText()).includes('milk, eggs, tea') ? 'milk, eggs, tea' : 'other'),
  },
  { what: 'colour', change: paint, first: 'Red', second: 'Teal', read: async (page: Page) => ((await color(page, 'Shared')) === 'teal' ? 'Teal' : 'other') },
];

for (const { what, change, first, second, read } of SAME) {
  test(`the same ${what} in two tabs: undo leaves the newer one and says so`, async ({ page }, info) => {
    const other = await twoTabs(page, ['Shared']);
    await change(page, 'Shared', first);
    if (what === 'text') await expect(card(other, 'Shared')).toContainText(first);
    else await expect.poll(() => color(other, 'Shared')).toBe('red');
    await change(other, 'Shared', second);
    await expect.poll(() => read(page)).toBe(second);

    await undo(page);
    await expect(toast(page)).toContainText(ui.history.undoOvertaken);
    await still(page);
    await shot(page, info, `two-tabs-${what}`);
    await reloadSaved(page);
    expect(await read(page)).toBe(second);
    expect(await read(other)).toBe(second);
  });
}

test('a label made in each tab: undo takes back only its own', async ({ page }) => {
  const other = await twoTabs(page, []);
  const drawer = (tab: Page) => tab.getByTestId('drawer');
  const make = async (tab: Page, name: string) => {
    await tab.bringToFront();
    if (!(await drawer(tab).getByTestId('edit-labels').isVisible())) await tab.getByTestId('main-menu').click();
    await drawer(tab).getByTestId('edit-labels').click();
    const dialog = tab.getByTestId('edit-labels-dialog');
    await dialog.getByTestId('new-label').fill(name);
    await dialog.getByTestId('new-label').press('Enter');
    await expect(dialog.locator(`input[value="${name}"]`)).toHaveCount(1);
    await dialog.getByTestId('edit-labels-done').click();
    await expect(dialog).toHaveCount(0);
    await saved(tab);
  };
  const labels = (tab: Page) => drawer(tab).getByRole('link', { includeHidden: true }).allInnerTexts();
  const has = async (tab: Page, name: string) => (await labels(tab)).some((l) => l.includes(name));
  await make(page, 'From here');
  await expect.poll(() => has(other, 'From here')).toBe(true);
  await make(other, 'From there');
  await expect.poll(() => has(page, 'From there')).toBe(true);

  await undo(page);
  await expect(toast(page)).toContainText(undone(names.labels));
  await expect.poll(() => has(page, 'From here')).toBe(false);
  expect(await has(page, 'From there')).toBe(true);
  await expect.poll(() => has(other, 'From here')).toBe(false);
  expect(await has(other, 'From there')).toBe(true);
});

test('a bulk change: undo brings back the rest and keeps what the other tab did', async ({ page }, info) => {
  const all = ['Bulk one', 'Bulk two', 'Bulk three'];
  const other = await twoTabs(page, all);
  for (const title of all) {
    await card(page, title).focus();
    await page.keyboard.press('x');
  }
  const bar = page.getByTestId('selection-bar');
  await bar.getByTestId('color-trigger').click();
  await page.getByTestId('color-panel').getByRole('radio', { name: 'Red' }).click();
  await page.keyboard.press('Escape');
  await page.getByTestId('selection-clear').click();
  await saved(page);
  await expect.poll(() => color(other, 'Bulk two')).toBe('red');
  await paint(other, 'Bulk two', 'Teal');
  await expect.poll(() => color(page, 'Bulk two')).toBe('teal');

  await undo(page);
  await expect(toast(page)).toContainText(kept(names.color));
  // This is the longest toast: it also fits the narrowest window, above the event label.
  const size = page.viewportSize()!;
  await toast(page).hover(); // it stays while the pointer is on it
  await page.setViewportSize({ width: 320, height: 700 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await expect
    .poll(async () => {
      const [box, label] = [await toast(page).boundingBox(), await page.getByTestId('event-label').boundingBox()];
      return box !== null && label !== null && box.x >= 0 && box.x + box.width <= 320 && box.y + box.height <= label.y;
    })
    .toBe(true);
  await shot(page, info, 'two-tabs-320');
  await page.setViewportSize(size);
  const colors = (tab: Page) => Promise.all(all.map((title) => color(tab, title)));
  await expect.poll(() => colors(page)).toEqual(['default', 'teal', 'default']);
  await still(page);
  await shot(page, info, 'two-tabs-bulk');
  await expect.poll(() => colors(other)).toEqual(['default', 'teal', 'default']);
  await reloadSaved(page);
  expect(await colors(page)).toEqual(['default', 'teal', 'default']);
});

test('the "Try it" note of the dossier, step by step, gives what it says', async ({ page }, info) => {
  // The note is what a judge follows, so a change to its steps has to come through here.
  const { text } = dossier.notes.find((n) => n.title.startsWith('Try it'))!;
  for (const step of [
    'Left: colour Groceries, Ideas and Quotes yellow.',
    'Right: rename Ideas to Weekend ideas, and colour Quotes green.',
    'Left: undo. The yellow goes, the new title stays, and Quotes stays green.',
    'Right: undo too. Quotes gets its first colour back, not the yellow that Left took back.',
  ])
    expect(text).toContain(step);

  // By its whole title: "Ideas" is also inside "Weekend ideas".
  const titled = (tab: Page, title: string) => tab.getByTestId('note-card').filter({ has: tab.getByRole('heading', { name: title, exact: true }) });
  const color = (tab: Page, title: string) => titled(tab, title).getAttribute('data-color');

  await ready(page);
  const other = await openSecondTab(page);
  await settled(other);
  const all = ['Groceries', 'Ideas', 'Quotes'];
  const before = await Promise.all(all.map((title) => color(page, title)));

  await page.bringToFront();
  for (const title of all) {
    await titled(page, title).focus();
    await page.keyboard.press('x');
  }
  await page.getByTestId('selection-bar').getByTestId('color-trigger').click();
  await page.getByTestId('color-panel').getByRole('radio', { name: 'Yellow' }).click();
  await saved(page);
  for (const title of all) await expect.poll(() => color(other, title)).toBe('yellow');

  await other.bringToFront();
  await titled(other, 'Ideas').getByRole('heading').click();
  const editor = other.getByTestId('note-editor');
  await editor.getByRole('textbox', { name: 'Title' }).fill('Weekend ideas');
  await other.getByTestId('editor-close').click();
  await expect(editor).toHaveCount(0);
  await saved(other);
  await paint(other, 'Quotes', 'Green');
  await expect.poll(() => color(page, 'Quotes')).toBe('green');
  await expect(titled(page, 'Weekend ideas')).toHaveCount(1);

  // As written: Ctrl+Z straight away, with the three notes still selected and the colours still open.
  await undo(page);
  await expect(toast(page)).toContainText(kept(names.color));
  await still(page);
  await shot(page, info, 'try-it');
  const now = ['Groceries', 'Weekend ideas', 'Quotes'];
  const colors = (tab: Page) => Promise.all(now.map((title) => color(tab, title)));
  const after = [before[0], before[1], 'green'];
  await expect.poll(() => colors(page)).toEqual(after);
  await expect.poll(() => colors(other)).toEqual(after);
  await expect(titled(page, 'Ideas')).toHaveCount(0);

  // The second tab undoes too: the yellow under its green is gone for good (ADR 0066).
  await undo(other);
  await expect.poll(() => colors(other)).toEqual(before);
  await expect.poll(() => colors(page)).toEqual(before);
  await reloadSaved(page);
  expect(await colors(page)).toEqual(before);
});
