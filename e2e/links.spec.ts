// Web addresses in notes (ADR 0029): links on the card, a list of them in the
// editor, and the URLs search filter (H09). Runs on desktop and phone.
import type { Page } from '@playwright/test';
import { checkA11y, expect, test } from '../alat/gerbang/fixture.ts';
import ui from '../src/data/ui.json' with { type: 'json' };
import { addNote, card, ready, reloadSaved, settled, shot, still } from './support/app.ts';

const long = `https://example.com/${'timetable-'.repeat(20)}end`;

const noOverflow = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

/** Nothing leaves the test: the outside site is answered here. */
test.beforeEach(({ context }) =>
  context.route('https://example.com/**', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Outside</title>' })),
);

test('an address on a card opens in a new tab; the rest of the card still opens the note', async ({ page, context }, info) => {
  await ready(page);
  const bus = await addNote(page, 'Night bus', `Times: https://example.com/bus.\nAll: ${long}`);
  await reloadSaved(page);
  const link = bus.getByRole('link', { name: 'https://example.com/bus', exact: true });
  await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  await noOverflow(page);
  await checkA11y(page, info, 'card with links');
  await shot(page, info, 'links-card');

  const opened = context.waitForEvent('page');
  await link.click();
  const other = await opened;
  await expect(other).toHaveURL('https://example.com/bus');
  await other.close();
  await expect(page.getByTestId('note-editor')).toHaveCount(0);

  await bus.getByRole('heading', { name: 'Night bus' }).click();
  const editor = page.getByTestId('note-editor');
  await still(page);
  const rows = editor.getByTestId('editor-links').getByRole('link');
  await expect(rows).toHaveCount(2);
  const [sheet, row] = [(await editor.boundingBox())!, (await rows.nth(1).boundingBox())!];
  expect(row.x + row.width).toBeLessThanOrEqual(sheet.x + sheet.width);
  await checkA11y(page, info, 'editor with links');
  await shot(page, info, 'links-editor');
  const again = context.waitForEvent('page');
  await rows.first().click();
  await expect(await again).toHaveURL('https://example.com/bus');

  // The list follows the text as it is typed.
  await editor.getByRole('textbox', { name: ui.composer.placeholder }).fill('No address');
  await expect(editor.getByTestId('editor-links')).toHaveCount(0);
});

test('while notes are selected, a link selects its note instead of opening', async ({ page, context }) => {
  await ready(page);
  const bus = await addNote(page, 'Night bus', 'https://example.com/bus');
  await bus.getByTestId('select').dispatchEvent('click');
  const tram = await addNoteWhileSelecting(page);
  await tram.getByRole('link').click();
  await expect(tram).toHaveAttribute('data-selected', 'true');
  await expect(bus).toHaveAttribute('data-selected', 'true');
  expect(context.pages()).toHaveLength(1);
});

/** A seeded note has no address, so a second one is written before the selection is made again. */
async function addNoteWhileSelecting(page: Page) {
  await page.keyboard.press('Escape');
  const tram = await addNote(page, 'Tram', 'https://example.com/tram');
  await card(page, 'Night bus').getByTestId('select').dispatchEvent('click');
  return tram;
}

test('a note can be dragged by its link without opening it', async ({ page, context }, info) => {
  test.skip(!!info.project.use.isMobile, 'mouse only; a finger holds the note first (touch-hold.spec.ts, ADR 0026)');
  await ready(page);
  await addNote(page, 'Tram', 'later');
  const bus = await addNote(page, 'Night bus', 'https://example.com/bus');
  await still(page); // the older card is still gliding to its place
  const from = (await bus.getByRole('link').boundingBox())!;
  const to = (await card(page, 'Tram').boundingBox())!;
  await page.mouse.move(from.x + 20, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 8 });
  await expect(bus).toHaveAttribute('data-dragging', 'true');
  await page.mouse.up();
  await still(page);
  const titles = await page.getByTestId('others-grid').getByTestId('note-card').getByRole('heading').allTextContents();
  expect(titles.slice(0, 2)).toEqual(['Tram', 'Night bus']);
  expect(context.pages()).toHaveLength(1);
});

test('search offers URLs once a note has an address and finds that note', async ({ page }, info) => {
  await ready(page, '/search');
  const urls = page.getByTestId('facet-type').filter({ hasText: ui.search.type.urls });
  await expect(page.getByTestId('facet-type').first()).toBeVisible();
  await expect(urls).toHaveCount(0);
  await ready(page);
  await addNote(page, 'Night bus', 'www.example.com/bus');
  await reloadSaved(page);
  await page.goto('/search');
  await settled(page);
  await checkA11y(page, info, 'search with the URLs filter');
  await shot(page, info, 'links-facets');
  await urls.click();
  await expect(page.getByTestId('note-card')).toHaveCount(1);
  await expect(card(page, 'Night bus')).toHaveCount(1);
  await expect(page.getByTestId('search-filter')).toContainText(ui.search.type.urls);
});
