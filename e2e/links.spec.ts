// Web addresses in notes (ADR 0029): links on the card, a list of them in the
// editor, and the URLs search filter (H09). Runs on desktop and phone.
import type { Locator, Page } from '@playwright/test';
import { checkA11y, expect, test } from '../alat/gerbang/fixture.ts';
import ui from '../src/data/ui.json' with { type: 'json' };
import { addNote, card, putRawNote, rawNote, ready, readyWithoutTour, reloadSaved, settled, shot, still } from './support/app.ts';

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
  const link = bus.getByRole('link', { name: 'example.com/bus', exact: true });
  await expect(link).toHaveAttribute('href', 'https://example.com/bus');
  await expect(link).toHaveAttribute('title', 'https://example.com/bus');
  const cutLink = bus.getByRole('link', { name: 'example.com/timetable-timet…', exact: true });
  await expect(cutLink).toHaveAttribute('href', long);
  await expect(cutLink).toHaveAttribute('title', long);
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
  await expect(rows).toHaveText(['https://example.com/bus', long]);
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

/** Tabs through the card and tells which links took focus and how far its text was scrolled on the way. */
async function tabThrough(page: Page, note: Locator, key: string) {
  const links: string[] = [];
  let scrolled = 0;
  await note.focus();
  for (let inside = true; inside; ) {
    await page.keyboard.press(key);
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const at = await note.evaluate((c) => {
      const a = document.activeElement;
      return {
        inside: c.contains(a) && a !== c,
        link: a?.matches('[data-note-link]') ? (a.textContent ?? '') : null,
        top: c.querySelector('[data-testid="card-text"]')?.scrollTop ?? 0,
      };
    });
    if (at.inside && at.link !== null) links.push(at.link);
    scrolled = Math.max(scrolled, at.top);
    inside = at.inside;
  }
  return { links, scrolled };
}

test('a link below the cut of a long note takes no focus and the note keeps showing its start', async ({ page, browserName }) => {
  const key = browserName === 'webkit' ? 'Alt+Tab' : 'Tab'; // Safari reaches links with Option+Tab
  await ready(page);
  const rows = Array.from({ length: 30 }, (_, i) => `Stop ${i + 1}`).join('\n');
  const bus = await addNote(page, 'Night bus', `https://example.com/top\n${rows}\nhttps://example.com/end`);
  await still(page);
  const end = bus.locator('a', { hasText: 'example.com/end' });
  await expect(end).toHaveAttribute('tabindex', '-1');
  expect(await tabThrough(page, bus, key)).toEqual({ links: ['example.com/top'], scrolled: 0 });

  // A screen reader can still put focus there: the text goes back to its start.
  await end.evaluate((a) => a.focus());
  await expect.poll(() => bus.getByTestId('card-text').evaluate((p) => p.scrollTop)).toBe(0);

  // A shorter text brings the link above the cut and back into the Tab order.
  await bus.getByRole('heading').click();
  const editor = page.getByTestId('note-editor');
  await editor.getByRole('textbox', { name: ui.composer.placeholder }).fill('https://example.com/top\nhttps://example.com/end');
  await page.keyboard.press('Escape');
  await expect(editor).toHaveCount(0);
  await still(page);
  await expect(end).toHaveAttribute('tabindex', '0');
  expect((await tabThrough(page, bus, key)).links).toEqual(['example.com/top', 'example.com/end']);
});

test('a list card shows every item, so each of its links can take focus in view', async ({ page, browserName }) => {
  await ready(page);
  const items = Array.from({ length: 24 }, (_, i) => ({ id: `i${i}`, text: `Stop ${i + 1}`, checked: false }));
  items.push({ id: 'end', text: 'https://example.com/end', checked: false });
  await putRawNote(page, rawNote('stops', { title: 'Night bus', body: { kind: 'list', items } }));
  await page.reload();
  await settled(page);
  const bus = card(page, 'Night bus');
  const seen = await tabThrough(page, bus, browserName === 'webkit' ? 'Alt+Tab' : 'Tab');
  expect(seen.links).toEqual(['example.com/end']);
  await bus.getByRole('link').focus();
  await expect(bus.getByRole('link')).toBeInViewport({ ratio: 1 });
  expect(await bus.evaluate((c) => [c, ...c.querySelectorAll('*')].every((e) => e.scrollTop === 0))).toBe(true);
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
  await readyWithoutTour(page); // the tour has an address of its own
  await page.goto('/search');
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
