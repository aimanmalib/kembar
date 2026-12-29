// `/two-tabs`: undo with a second tab, in two real copies of the app on one page
// (ADR 0064). The table must say what the notes hold, however they got there, and
// the visitor's own notes and settings must stay as they were.
import type { FrameLocator, Page } from '@playwright/test';
import { checkA11y, expect, test } from '../alat/gerbang/fixture.ts';
import about from '../src/data/about.json' with { type: 'json' };
import label from '../src/data/label.json' with { type: 'json' };
import seed from '../src/data/seed.json' with { type: 'json' };
import ui from '../src/data/ui.json' with { type: 'json' };
import { addNote, kept, ready, saved, shot } from './support/app.ts';

const HOME = '/two-tabs';
const words = ui.twoTabs;
type Side = 'left' | 'right';

const copy = (page: Page, side: Side) => page.frameLocator(`[data-testid="two-tabs-${side}"]`);
const rows = (page: Page) => page.getByTestId('two-tabs-table').locator('tbody tr');
const play = (page: Page) => page.getByTestId('two-tabs-play');
const status = (page: Page) => page.getByTestId('two-tabs-status');
const noteIn = (frame: FrameLocator, title: string) =>
  frame.getByTestId('note-card').filter({ has: frame.getByRole('heading', { name: title, exact: true }) });
const storedIn = (frame: FrameLocator) => expect(frame.getByTestId('app-shell')).toHaveAttribute('data-saving', 'false');
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
const where = (page: Page, side: Side) => page.getByTestId(`two-tabs-${side}`).evaluate((el) => (el as HTMLIFrameElement).contentWindow!.location.href);

test.beforeEach(() => test.slow()); // three copies of the app in one test

async function open(page: Page) {
  await page.goto(HOME);
  await expect(page.getByTestId('two-tabs-page')).toHaveAttribute('data-ready', 'true', { timeout: 20_000 }); // two more copies of the app load here
  await expect(play(page)).toBeEnabled();
}

/** The left copy has undone its change; with `both`, the right one has too. */
async function expectAsWritten(page: Page, both = false) {
  await expect(status(page)).toHaveText(both ? words.doneBoth : words.done, { timeout: 20_000 }); // the steps are paced for the eye
  for (const [i, row] of words.rows.entries()) {
    const last = both ? row.both : undefined;
    await expect(rows(page).nth(i)).toHaveAttribute('data-ok', 'true');
    await expect(rows(page).nth(i)).toContainText(last?.after ?? row.after);
    for (const side of ['left', 'right'] as const) {
      const note = noteIn(copy(page, side), row.end.title);
      await expect(note).toHaveCount(1);
      await expect(note).toHaveAttribute('data-color', last?.color ?? row.end.color);
    }
  }
}

async function colour(page: Page, side: Side, titles: string[], name: string) {
  const frame = copy(page, side);
  for (const title of titles) {
    await noteIn(frame, title).focus();
    await page.keyboard.press('x');
  }
  await frame.getByTestId('selection-bar').getByTestId('color-trigger').click();
  await frame.getByTestId('color-panel').getByRole('radio', { name }).click();
  await page.keyboard.press('Escape');
  await expect(frame.getByTestId('color-panel')).toHaveCount(0);
  await frame.getByTestId('selection-clear').click();
  await storedIn(frame);
}

async function undo(page: Page, side: Side) {
  await noteIn(copy(page, side), 'Groceries').focus();
  await page.keyboard.press('ControlOrMeta+z');
}

/** Only what belongs to the visitor: the names of the databases also hold the test one. */
const own = async (page: Page) => {
  const { rows: notes, local } = JSON.parse(await kept(page)) as { rows: string; local: Record<string, string> };
  return { notes, local };
};

test('played, the three rows come out as written, twice, and the visitor’s notes and settings stay', async ({ page }, info) => {
  await ready(page);
  await addNote(page, 'My own note', 'kept');
  await page.getByTestId('settings-trigger').click();
  await page.getByTestId('theme-toggle').click();
  await saved(page);
  const before = await own(page);
  expect(before.notes).toContain('My own note');
  expect(JSON.stringify(before.local)).toContain('dark');

  await open(page);
  await expect(page).toHaveTitle(new RegExp(`^${words.name} · Kembar · Clone Hackathon`));
  // The theme is the visitor's; the notes are the ten demo notes.
  for (const side of ['left', 'right'] as const) {
    await expect(copy(page, side).locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(copy(page, side).getByTestId('app-shell')).toHaveAttribute('data-note-count', String(seed.notes.length));
    await expect(noteIn(copy(page, side), 'My own note')).toHaveCount(0);
  }
  await play(page).click();
  await expect(status(page)).toHaveText(words.done, { timeout: 20_000 });
  await expect(copy(page, 'left').getByTestId('toast')).toContainText('A change from another tab was kept.');
  await expectAsWritten(page, true);
  await expect(status(page)).toBeInViewport({ ratio: 1 });
  await shot(page, info, 'two-tabs-page');

  // Once more: it starts over from the demo notes.
  await play(page).click();
  await expect(rows(page).nth(2)).toHaveAttribute('data-ok', 'false');
  await expectAsWritten(page, true);

  // A setting changed inside a copy is not the visitor's either.
  await copy(page, 'left').getByTestId('settings-trigger').click();
  await copy(page, 'left').getByTestId('theme-toggle').click();
  await expect(copy(page, 'left').locator('html')).toHaveAttribute('data-theme', 'light');
  expect(await own(page)).toEqual(before);
});

test('on a first visit it does not make the visitor’s notes', async ({ page }) => {
  await open(page);
  await play(page).click();
  await expectAsWritten(page, true);
  const { names, local } = JSON.parse(await kept(page)) as { names: string[]; local: object };
  expect(names).toEqual(['kembar-two-tabs']);
  expect(local).toEqual({});
});

test('done by hand, the steps give the same rows, and each copy keeps to its own address', async ({ page }) => {
  await open(page);
  await colour(page, 'left', ['Groceries', 'Ideas', 'Quotes'], 'Yellow');
  await expect(rows(page).nth(0)).toContainText('Now: yellow');
  const right = copy(page, 'right');
  await noteIn(right, 'Ideas').getByRole('heading').click();
  const editor = right.getByTestId('note-editor');
  await editor.getByRole('textbox', { name: 'Title' }).fill('Weekend ideas');
  expect(await where(page, 'right')).toMatch(/\/\?try=right&note=note-4$/);
  await right.getByTestId('editor-close').click();
  await expect(editor).toHaveCount(0);
  await colour(page, 'right', ['Quotes'], 'Green');
  await expect(rows(page).nth(1)).toContainText('Now: yellow, “Weekend ideas”');
  await expect(rows(page).nth(2)).toContainText('Now: green');
  for (const row of await rows(page).all()) await expect(row).toHaveAttribute('data-ok', 'false');

  await undo(page, 'left');
  await expectAsWritten(page);
  // The yellow under the green was the left copy's, and it took that back (ADR 0066).
  await undo(page, 'right');
  await expectAsWritten(page, true);
});

test('a row that does not come out as written shows what the note holds, without a tick', async ({ page }) => {
  await open(page);
  await expect(rows(page).nth(2)).toContainText('Now: purple');
  await colour(page, 'left', ['Groceries', 'Ideas', 'Quotes'], 'Yellow');
  await undo(page, 'left'); // too early: the other copy did nothing
  await expect(rows(page).nth(0)).toHaveAttribute('data-ok', 'true');
  await expect(rows(page).nth(1)).toHaveAttribute('data-ok', 'false');
  await expect(rows(page).nth(2)).toHaveAttribute('data-ok', 'false');
  await expect(rows(page).nth(2)).toContainText('Now: purple');
  await expect(page.getByRole('img', { name: words.matches })).toHaveCount(1);
  await expect(status(page)).toHaveText('');
});

test('the table comes before the copies, all of it fits down to 320 px, and the event label shows on the page and in both copies', async ({
  page,
}, info) => {
  for (const [width, height] of [
    [1440, 900],
    [390, 664],
    [320, 640],
  ] as const) {
    await page.setViewportSize({ width, height });
    await open(page);
    expect(await fits(page)).toBe(true);
    const table = (await page.getByTestId('two-tabs-table').boundingBox())!;
    const [left, right] = [(await page.getByTestId('two-tabs-left').boundingBox())!, (await page.getByTestId('two-tabs-right').boundingBox())!];
    expect(table.x + table.width).toBeLessThanOrEqual(width);
    expect(table.y + table.height).toBeLessThanOrEqual(left.y);
    if (width === 1440) expect(right.y).toBe(left.y);
    else expect(right.y).toBeGreaterThan(left.y + left.height);
    await expect(page.getByTestId('event-label')).toContainText(label.text);
    for (const side of ['left', 'right'] as const) {
      await expect(copy(page, side).getByTestId('event-label')).toContainText(label.text);
      // Each copy opens at the notes of the table.
      await page.getByTestId(`two-tabs-${side}`).scrollIntoViewIfNeeded();
      await expect(noteIn(copy(page, side), 'Groceries')).toBeInViewport();
      await expect(noteIn(copy(page, side), 'Ideas')).toBeInViewport();
    }
    await checkA11y(page, info, `two-tabs ${width}`);
  }
});

test('the dossier and the About page lead here, and a copy never opens another page of notes inside itself', async ({ page }) => {
  await page.goto('/?dossier');
  await page.getByTestId('dossier-two-tabs').click();
  await expect(play(page)).toBeEnabled();
  await page.getByTestId('event-label-about').first().click();
  await expect(page.getByRole('heading', { level: 1, name: about.title })).toBeVisible();
  await page.getByTestId('about-two-tabs').click();
  await expect(play(page)).toBeEnabled();

  const left = copy(page, 'left');
  await left.getByTestId('event-label-about').click();
  await expect.poll(() => where(page, 'left')).toMatch(/\/about\?try=left$/);
  await left.getByTestId('about-dossier').click();
  await expect(page).toHaveURL(/\/\?dossier$/);
  await expect(page.getByTestId('dossier-bar')).toBeVisible();
});

test('where the browser stores nothing, the page says so instead of showing two copies that cannot meet', async ({ page }) => {
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new DOMException('Storage is off', 'SecurityError');
    };
  });
  await page.goto(HOME);
  await expect(status(page)).toHaveText(words.blocked);
  await expect(page.locator('iframe')).toHaveCount(0);
  await expect(play(page)).toBeDisabled();
});
