// The small controls inside a card: what a finger reaches, and what only a
// mouse does. A finger has no hover, so nothing it cannot see may take its tap.
import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../alat/gerbang/fixture.ts';
import seed from '../src/data/seed.json' with { type: 'json' };
import ui from '../src/data/ui.json' with { type: 'json' };
import { card, putRawNote, rawNote, ready, reloadSaved, saved, settled, shot } from './support/app.ts';

const NAME = seed.labels[1]!;
const NOTE = 'Small controls';
/** A window as narrow as a phone's, with a mouse: the most empty space below a card's content, and the least a button may measure. */
const NARROW = { widths: [360, 320], height: 740, maxGapPx: 24, minButtonPx: 24 };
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

test.describe('with a mouse in a narrow window', () => {
  test.use({ viewport: { width: NARROW.widths[0]!, height: NARROW.height }, isMobile: false, hasTouch: false });

  /** What a card shows, without its floating row: the text and chips that must stay readable. */
  const content = (note: Locator) =>
    note.evaluate((el) =>
      [...el.children]
        .filter((c) => c.getAttribute('data-testid') !== 'card-tools' && getComputedStyle(c).position !== 'absolute')
        .map((c) => {
          const { top, bottom } = c.getBoundingClientRect();
          return { top, bottom };
        }),
    );

  test('the hidden tools leave no empty space, and the shown ones cover no text', async ({ page }, info) => {
    await ready(page);
    expect(await page.evaluate(() => matchMedia('(hover: hover)').matches)).toBe(true);
    for (const width of NARROW.widths) {
      await page.setViewportSize({ width, height: NARROW.height });
      await page.mouse.move(1, 1);
      await settled(page);
      const cards = page.getByTestId('note-card');
      const count = await cards.count();
      expect(count).toBeGreaterThan(3);
      for (let i = 0; i < count; i++) {
        const box = (await cards.nth(i).boundingBox())!;
        const last = Math.max(...(await content(cards.nth(i))).map((c) => c.bottom));
        expect(box.y + box.height - last, `card ${i} at ${width} px`).toBeLessThanOrEqual(NARROW.maxGapPx);
      }
      // One card with another right below it.
      const upper = card(page, 'Trip to Penang');
      const lower = card(page, 'Birthday');
      const tools = upper.getByTestId('card-tools');
      await expect(tools).toHaveCSS('opacity', '0');
      const seam = (await lower.boundingBox())!;
      /** The title of the card under a point in the middle of the column, or null. */
      const over = (y: number) =>
        page.evaluate(
          ([px, py]) => document.elementFromPoint(px, py)?.closest('[data-testid="note-card"]')?.getAttribute('aria-label') ?? null,
          [seam.x + seam.width / 2, y] as const,
        );
      expect(await over(seam.y + 4), 'a hidden row is not above the next card').toBe('Birthday');
      expect(await over(seam.y + seam.height + 4), 'nor does it take the pointer below the last card').toBe(null);
      await upper.hover();
      await expect(tools).toHaveCSS('opacity', '1');
      expect(await over(seam.y + 4), 'the shown row is above the next card').toBe('Trip to Penang');
      const row = (await tools.boundingBox())!;
      for (const c of [...(await content(upper)), ...(await content(lower))]) expect(c.bottom <= row.y + 0.5 || c.top >= row.y + row.height - 0.5).toBe(true);
      const buttons = await tools.getByRole('button').evaluateAll((els) =>
        els.map((el) => {
          const r = el.getBoundingClientRect();
          return { w: r.width, h: r.height, right: r.right, hit: el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)) };
        }),
      );
      expect(buttons).toHaveLength(5);
      for (const b of buttons) {
        expect(Math.min(b.w, b.h)).toBeGreaterThanOrEqual(NARROW.minButtonPx);
        expect(b.right).toBeLessThanOrEqual(row.x + row.width);
        expect(b.hit).toBe(true);
      }
      await shot(page, info, `narrow-mouse-${width}`);
    }
  });

  test('the floating row works with the mouse and shows for the keyboard', async ({ page }) => {
    await ready(page);
    const note = card(page, 'Trip to Penang');
    const tools = note.getByTestId('card-tools');
    await note.focus();
    await expect(tools).toHaveCSS('opacity', '1');
    await note.hover();
    await tools.getByTestId('color-trigger').click();
    await expect(page.getByTestId('color-panel')).toBeVisible();
    await page.keyboard.press('Escape');
    await tools.getByRole('button', { name: ui.card.archive, exact: true }).click();
    await expect(note).toHaveCount(0);
  });
});
