// M09: drag notes into a new order (pointer) or move them with Shift+J /
// Shift+K; the order is stored (IndexedDB v3), survives a reload and reaches a
// second tab. M07: n / p / Shift+N / Shift+P in a checklist.
import type { Locator, Page } from '@playwright/test';
import { checkA11y, expect, expectSyncedAcrossTabs, openSecondTab, test } from '../alat/gerbang/fixture.ts';
import layout from '../src/data/layout.json' with { type: 'json' };
import ui from '../src/data/ui.json' with { type: 'json' };
import { addNote, card, ready, readyWithoutTour, reloadSaved, settled, shot, still } from './support/app.ts';
import { liveDrag } from './support/drag.ts';

const others = (page: Page) => page.getByTestId('others-grid').getByTestId('note-card');
const titles = (cards: Locator) => cards.evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') ?? ''));
const firstThree = async (page: Page) => (await titles(others(page))).slice(0, 3);

/** Three fresh notes on top of Others, newest first: C, B, A. */
async function threeNotes(page: Page) {
  await readyWithoutTour(page);
  for (const t of ['Order A', 'Order B', 'Order C']) await addNote(page, t);
  await still(page);
  expect(await firstThree(page)).toEqual(['Order C', 'Order B', 'Order A']);
}

/** Presses a card away from its controls and drags it, in steps, onto another card. */
async function drag(page: Page, from: Locator, onto: Locator) {
  const a = (await from.boundingBox())!;
  const b = (await onto.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height * 0.45);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 12 });
  await expect(from).toHaveAttribute('data-dragging', 'true');
  // No wait here: the drop must hold while the other cards are still making room.
  await page.mouse.move(b.x + b.width / 2 + 2, b.y + b.height / 2, { steps: 4 });
  await page.mouse.up();
  await expect(from).not.toHaveAttribute('data-dragging', 'true');
  await still(page);
}

test.describe('pointer', () => {
  test.skip(({ isMobile }) => isMobile, 'mouse drag; touch-hold.spec.ts covers phones (ADR 0026)');

  test('M09: dragging a card reorders the grid, without opening the note, and the order is kept', async ({ page }, info) => {
    test.slow(); // a reload and a second tab
    await threeNotes(page);
    const second = await openSecondTab(page);
    await settled(second);
    await expectSyncedAcrossTabs(page, second, (p) => drag(p, card(p, 'Order C'), card(p, 'Order A')), firstThree, [
      'Order B',
      'Order A',
      'Order C',
    ]);
    await expect(page.getByTestId('note-editor')).toHaveCount(0);
    await checkA11y(page, info, 'M09 after a drag');
    await reloadSaved(page);
    expect(await firstThree(page)).toEqual(['Order B', 'Order A', 'Order C']);
    await second.close();

    // A click without movement still opens the note.
    await card(page, 'Order A').click();
    await expect(page.getByTestId('note-editor')).toBeVisible();
  });

  test('M09: the order changes once per slot crossed, in the grid and in the list', async ({ page }) => {
    await threeNotes(page);
    const mouse = { pointerType: 'mouse', holdMs: 0 } as const;
    expect(await liveDrag(page, { fromTitle: 'Order C', ontoTitle: 'Order B', ...mouse })).toEqual([
      ['Order C', 'Order B', 'Order A'],
      ['Order B', 'Order C', 'Order A'],
    ]);
    await still(page);
    await page.getByTestId('layout-toggle').click();
    await expect(page.getByTestId('others-grid')).toHaveAttribute('data-mode', 'list');
    await still(page);
    expect(await liveDrag(page, { fromTitle: 'Order B', ontoTitle: 'Order C', ...mouse })).toEqual([
      ['Order B', 'Order C', 'Order A'],
      ['Order C', 'Order B', 'Order A'],
    ]);
  });

  test('M09: a drag that comes back to its own card and drops there does not open the note', async ({ page }, info) => {
    await threeNotes(page);
    const b = card(page, 'Order B');
    const box = (await b.boundingBox())!;
    const x = box.x + box.width / 2;
    const y = box.y + box.height * 0.45;
    await page.mouse.move(x, y);
    await page.mouse.down();
    // Well past the threshold, so this is a drag, then back over the same card:
    // press and release land on one card, which makes the browser send a click.
    await page.mouse.move(x + layout.drag.thresholdPx + 40, y, { steps: 6 });
    await expect(b).toHaveAttribute('data-dragging', 'true');
    await shot(page, info, 'M09-dragging');
    await page.mouse.move(x, y, { steps: 6 });
    await page.mouse.up();
    await expect(b).not.toHaveAttribute('data-dragging', 'true');
    await still(page);
    await expect(page.getByTestId('note-editor')).toHaveCount(0);
    expect(await firstThree(page)).toEqual(['Order C', 'Order B', 'Order A']);

    // The next plain click is not swallowed.
    await b.click();
    await expect(page.getByTestId('note-editor')).toBeVisible();
  });

  test('M09: Escape cancels a drag and list view reorders too', async ({ page }) => {
    await threeNotes(page);
    const c = card(page, 'Order C');
    const a = (await c.boundingBox())!;
    const b = (await card(page, 'Order A').boundingBox())!;
    await page.mouse.move(a.x + a.width / 2, a.y + a.height * 0.45);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 12 });
    await page.keyboard.press('Escape');
    await page.mouse.up();
    await still(page);
    expect(await firstThree(page)).toEqual(['Order C', 'Order B', 'Order A']);

    await page.getByTestId('layout-toggle').click();
    await expect(page.getByTestId('others-grid')).toHaveAttribute('data-mode', 'list');
    await drag(page, card(page, 'Order A'), card(page, 'Order C'));
    expect(await firstThree(page)).toEqual(['Order A', 'Order C', 'Order B']);
  });
});

test('M09: Shift+J and Shift+K move the focused note one place within its section', async ({ page }) => {
  await threeNotes(page);
  const c = card(page, 'Order C');
  await c.focus();
  await page.keyboard.press('Shift+J');
  await expect.poll(() => firstThree(page)).toEqual(['Order B', 'Order C', 'Order A']);
  await expect(c).toBeFocused();
  await page.keyboard.press('Shift+J');
  await expect.poll(() => firstThree(page)).toEqual(['Order B', 'Order A', 'Order C']);
  await page.keyboard.press('Shift+K');
  await expect.poll(() => firstThree(page)).toEqual(['Order B', 'Order C', 'Order A']);
  await expect(c).toBeFocused();
  await reloadSaved(page);
  expect(await firstThree(page)).toEqual(['Order B', 'Order C', 'Order A']);

  // A pinned note moves only among pinned notes.
  const pinnedCards = page.getByTestId('pinned-grid').getByTestId('note-card');
  const pinnedBefore = await titles(pinnedCards);
  if (pinnedBefore.length > 1) {
    await pinnedCards.last().focus();
    await page.keyboard.press('Shift+J');
    await still(page);
    expect(await titles(pinnedCards)).toEqual(pinnedBefore);
  }
});

test('M07: n / p step through checklist items and Shift+N / Shift+P move one', async ({ page }) => {
  await ready(page);
  await page.getByTestId('composer-new-list').click();
  const composer = page.getByTestId('composer');
  await composer.getByTestId('list-add').click();
  await page.keyboard.type('One');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Two');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Three');
  const rows = composer.getByTestId('list-item');
  const values = () => rows.locator('input').evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value));
  await expect(rows).toHaveCount(3);
  const box = (i: number) => rows.nth(i).getByRole('checkbox');
  /** The moved item's checkbox holds focus at once, before any further key. */
  const focusedNow = (text: string) =>
    page.evaluate((t) => {
      const row = document.activeElement?.closest('[data-testid="list-item"]');
      return document.activeElement?.getAttribute('role') === 'checkbox' && row?.querySelector('input')?.value === t;
    }, text);

  // Shift+N on the first item: the DOM moves that very row, which drops focus
  // unless the editor puts it back.
  await box(0).focus();
  await page.keyboard.press('Shift+N');
  await expect.poll(values).toEqual(['Two', 'One', 'Three']);
  await expect.poll(() => focusedNow('One')).toBe(true);
  await page.keyboard.press('Shift+P');
  await expect.poll(values).toEqual(['One', 'Two', 'Three']);
  await expect.poll(() => focusedNow('One')).toBe(true);

  await box(0).focus();
  await page.keyboard.press('n');
  await expect(box(1)).toBeFocused();
  await page.keyboard.press('n');
  await expect(box(2)).toBeFocused();
  await page.keyboard.press('p');
  await expect(box(1)).toBeFocused();
  await page.keyboard.press('Shift+P');
  await expect.poll(values).toEqual(['Two', 'One', 'Three']);
  await expect(box(0)).toBeFocused();
  await page.keyboard.press('Shift+N');
  await expect.poll(values).toEqual(['One', 'Two', 'Three']);
  await expect.poll(() => focusedNow('Two')).toBe(true);
  await page.keyboard.press('Shift+N');
  await expect.poll(values).toEqual(['One', 'Three', 'Two']);
  await expect.poll(() => focusedNow('Two')).toBe(true);
  // Nothing was typed into the items, and the keys did not tick anything.
  await expect(composer.getByTestId('checked-heading')).toHaveCount(0);
});

test('M07: the shortcut help no longer marks note and item moves as not built', async ({ page }, info) => {
  await ready(page);
  await page.keyboard.press('?');
  const help = page.getByTestId('shortcut-help');
  for (const id of ['note-move-next', 'note-move-prev', 'item-next', 'item-prev', 'item-move-next', 'item-move-prev']) {
    await expect(help.locator(`[data-id="${id}"]`)).toHaveAttribute('data-built', 'true');
    await expect(help.locator(`[data-id="${id}"]`)).not.toContainText(ui.shortcuts.notBuilt);
  }
  await shot(page, info, 'M07-shortcut-help');
});

test('IndexedDB v2 notes gain an order on the upgrade to v3 and keep their newest-first places', async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('v2-made')) return;
    sessionStorage.setItem('v2-made', '1');
    const req = indexedDB.open('kembar', 2);
    req.onupgradeneeded = () => {
      const db = req.result;
      db.createObjectStore('notes', { keyPath: 'id' });
      db.createObjectStore('labels', { keyPath: 'id' });
      db.createObjectStore('ops', { autoIncrement: true });
      const base = Date.now();
      // Key order (a, b, c) differs from the newest-first order (b, c, a).
      [
        ['v2-a', 'Oldest v2', 0],
        ['v2-b', 'Newest v2', 2],
        ['v2-c', 'Middle v2', 1],
      ].forEach(([id, title, n]) => {
        const at = new Date(base + Number(n) * 60_000).toISOString();
        const note = { id, title, body: { kind: 'text', text: '' }, pinned: false, archived: false, trashedAt: null };
        req.transaction
          ?.objectStore('notes')
          .put({ ...note, color: 'default', labelIds: [], reminder: null, createdAt: at, updatedAt: at });
      });
    };
    req.onsuccess = () => req.result.close();
  });
  await ready(page);
  expect(await titles(others(page))).toEqual(['Newest v2', 'Middle v2', 'Oldest v2']);
  const orders = await page.evaluate(
    () =>
      new Promise<Record<string, unknown>>((resolve, reject) => {
        const open = indexedDB.open('kembar');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const all = open.result.transaction('notes').objectStore('notes').getAll();
          all.onsuccess = () => {
            resolve(Object.fromEntries(all.result.map((n: { id: string; order?: unknown }) => [n.id, n.order])));
            open.result.close();
          };
        };
      }),
  );
  for (const id of ['v2-a', 'v2-b', 'v2-c']) expect(typeof orders[id]).toBe('number');
  expect((orders['v2-b'] as number) > (orders['v2-c'] as number)).toBe(true);
});
