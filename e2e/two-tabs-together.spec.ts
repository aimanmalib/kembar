// Two tabs that write to one note at the same moment (ADR 0056). A colour is
// clicked in one page and the pin in the other when the clock says the same
// millisecond, before either tab can hear of the other's change.
import type { Page } from '@playwright/test';
import { expect, openSecondTab, test } from '../alat/gerbang/fixture.ts';
import { addNote, card, ready, saved, settled } from './support/app.ts';

const COLORS = ['Red', 'Teal'];
const ROUNDS = 10;
/** Long enough for both pages to have their timer set. */
const LEAD_MS = 250;

/** Clicks the element when the clock reaches `at`; returns when it was clicked. */
const clickAt = (page: Page, selector: string, at: number) =>
  page.evaluate(
    ([target, time]) =>
      new Promise<number>((done) => {
        setTimeout(() => {
          document.querySelector<HTMLElement>(target)!.click();
          done(Date.now());
        }, time - Date.now());
      }),
    [selector, at] as const,
  );

/** The note as IndexedDB holds it, not as a tab shows it. */
const stored = (page: Page, title: string) =>
  page.evaluate(
    (name) =>
      new Promise<{ color: string; pinned: boolean } | undefined>((resolve, reject) => {
        const open = indexedDB.open('kembar');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction('notes');
          const notes = tx.objectStore('notes').getAll();
          tx.oncomplete = () => {
            open.result.close();
            const note = (notes.result as { title: string; color: string; pinned: boolean }[]).find((n) => n.title === name);
            resolve(note && { color: note.color, pinned: note.pinned });
          };
        };
      }),
    title,
  );

test(`a colour and a pin clicked in two tabs at the same moment are both stored, ${ROUNDS} times`, async ({ page }) => {
  test.slow(); // two tabs
  await ready(page);
  await addNote(page, 'Shared', 'milk');
  await saved(page);
  const other = await openSecondTab(page);
  await settled(other);
  const id = await card(other, 'Shared').getAttribute('data-note-id');
  await page.bringToFront();
  await card(page, 'Shared').focus();
  await page.keyboard.press('x');
  await page.getByTestId('selection-bar').getByTestId('color-trigger').click();
  await expect(page.getByTestId('color-panel')).toBeVisible();

  for (let round = 0; round < ROUNDS; round++) {
    const name = COLORS[round % COLORS.length]!;
    const want = { color: name.toLowerCase(), pinned: round % 2 === 0 };
    const at = (await page.evaluate(() => Date.now())) + LEAD_MS;
    const clicks = await Promise.all([
      clickAt(page, `[data-testid="color-panel"] [role="radio"][aria-label="${name}"]`, at),
      clickAt(other, `[data-note-id="${id}"] [data-testid="pin"]`, at),
    ]);
    test.info().annotations.push({ type: 'apart', description: `${Math.abs(clicks[0] - clicks[1])} ms` });
    await saved(page);
    await saved(other);
    expect(await stored(page, 'Shared'), `round ${round + 1}`).toEqual(want);
    // Both tabs show it before the next round.
    for (const tab of [page, other]) {
      await expect(card(tab, 'Shared')).toHaveAttribute('data-color', want.color);
      await expect(card(tab, 'Shared').getByTestId('pin')).toHaveAttribute('aria-pressed', String(want.pinned));
    }
  }
});

test('a note that is gone from storage is not written back by a change made on an old view of it', async ({ page }) => {
  await ready(page);
  await addNote(page, 'Gone', 'milk');
  await saved(page);
  const id = (await card(page, 'Gone').getAttribute('data-note-id'))!;
  // What another tab's "Delete forever" leaves, in the moment before it is announced.
  await page.evaluate(
    (key) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('kembar');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction('notes', 'readwrite');
          tx.objectStore('notes').delete(key);
          tx.oncomplete = () => {
            open.result.close();
            resolve();
          };
        };
      }),
    id,
  );
  await card(page, 'Gone').getByTestId('pin').dispatchEvent('click');
  await expect(card(page, 'Gone')).toHaveAttribute('data-pinned', 'true');
  await saved(page);
  expect(await stored(page, 'Gone')).toBeUndefined();
});
