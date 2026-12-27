// The small controls inside a card: what a finger reaches, and what only a
// mouse does. A finger has no hover, so nothing it cannot see may take its tap.
import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../alat/gerbang/fixture.ts';
import seed from '../src/data/seed.json' with { type: 'json' };
import ui from '../src/data/ui.json' with { type: 'json' };
import { card, putRawNote, rawNote, ready, reloadSaved, saved, settled } from './support/app.ts';

const NAME = seed.labels[1]!;
const NOTE = 'Small controls';
const cross = (note: Locator) => note.getByRole('button', { name: ui.card.removeLabel.replace('{name}', NAME) });

/** Labels the stored note has: read from the database, not from the page. */
const storedLabels = (page: Page) =>
  page.evaluate(
    (id) =>
      new Promise<string[]>((resolve, reject) => {
        const open = indexedDB.open('kembar');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const get = open.result.transaction('notes').objectStore('notes').get(id);
          get.onerror = () => reject(get.error);
          get.onsuccess = () => {
            open.result.close();
            resolve((get.result as { labelIds: string[] }).labelIds);
          };
        };
      }),
    NOTE,
  );

/** One pinned note with a label and four items, one of them on two lines or more. */
async function open(page: Page) {
  await ready(page);
  const items = ['Milk', 'Bread', 'Something long enough to need a second line on a narrow card', 'Eggs'];
  await putRawNote(
    page,
    rawNote(NOTE, {
      pinned: true,
      labelIds: ['label-2'],
      body: { kind: 'list', items: items.map((text, i) => ({ id: `i${i}`, text, checked: false, indent: 0 })) },
    }),
  );
  await reloadSaved(page);
  const note = card(page, NOTE);
  await expect(note.getByTestId('label-chip')).toHaveText(NAME);
  await note.scrollIntoViewIfNeeded();
  return note;
}

test.describe('with a finger', () => {
  test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true });

  test('a tap on the right end of a label opens the label and does not remove it', async ({ page }) => {
    const note = await open(page);
    const chip = note.getByTestId('label-chip');
    const box = (await chip.boundingBox())!;
    await chip.tap({ position: { x: box.width - 8, y: box.height / 2 } });
    await expect(page).toHaveURL(new RegExp(`/label/${encodeURIComponent(NAME)}$`));
    await settled(page);
    await saved(page);
    expect(await storedLabels(page)).toEqual(['label-2']);
  });

  test('every tick box on a card is at least 24 px to a finger, and two boxes never overlap', async ({ page }) => {
    const note = await open(page);
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 664 });
      await settled(page);
      await note.scrollIntoViewIfNeeded();
      const ticks = await note.getByRole('checkbox').evaluateAll((els) =>
        els.map((el) => {
          const { left, right, top, bottom } = el.getBoundingClientRect();
          const icon = el.querySelector('svg')!.getBoundingClientRect();
          const list = el.closest('ul')!.getBoundingClientRect();
          // Just inside each corner, the tap lands on this box and on nothing else.
          const corners = [
            [left + 1, top + 1],
            [right - 1, top + 1],
            [left + 1, bottom - 1],
            [right - 1, bottom - 1],
          ].every(([x, y]) => el.contains(document.elementFromPoint(x!, y!)));
          return { width: right - left, height: bottom - top, top, bottom, corners, icon: icon.width, shift: icon.left - list.left };
        }),
      );
      expect(ticks).toHaveLength(4);
      for (const [i, t] of ticks.entries()) {
        expect(t.width).toBeGreaterThanOrEqual(24);
        expect(t.height).toBeGreaterThanOrEqual(24);
        expect(t.corners, `item ${i} at ${width} px`).toBe(true);
        // The drawing did not grow or move.
        expect(t.icon).toBe(18);
        expect(Math.abs(t.shift)).toBeLessThan(0.5);
        if (i > 0) expect(t.top).toBeGreaterThanOrEqual(ticks[i - 1]!.bottom - 0.01);
      }
    }
  });
});

test.describe('with a mouse', () => {
  test.skip(({ isMobile }) => isMobile, 'a phone has no hover');

  test('the cross on a label shows on hover and removes the label', async ({ page }) => {
    const note = await open(page);
    await expect(cross(note)).toHaveCSS('opacity', '0');
    await note.getByTestId('label-chip').hover();
    await expect(cross(note)).toHaveCSS('opacity', '1');
    await cross(note).click();
    await expect(note.getByTestId('label-chip')).toHaveCount(0);
    await saved(page);
    expect(await storedLabels(page)).toEqual([]);
  });
});
