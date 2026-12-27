// M09 (ADR 0027): a drag held at the top or bottom edge scrolls the page, so a
// note can move further than one screen. After the pointer reaches the edge it
// sends nothing more: whatever moves from then on is the app's own doing.
import type { Page } from '@playwright/test';
import { expect, test } from '../alat/gerbang/fixture.ts';
import layout from '../src/data/layout.json' with { type: 'json' };
import { card, putRawNote, rawNote, ready, reloadSaved, still } from './support/app.ts';
import { finger, HOLD, middle } from './support/finger.ts';

const MANY = 16;
/** Longest a scroll through the test page is watched; a page that never stops fails on where it got to. */
const WATCH_MS = 20_000;
const TALL = { kind: 'text', text: 'One\nTwo\nThree\nFour\nFive' };
const cards = (page: Page) => page.getByTestId('others-grid').getByTestId('note-card');
const place = (page: Page, title: string) =>
  cards(page).evaluateAll((els, t) => els.findIndex((e) => e.getAttribute('aria-label') === t), title);

/** Enough notes for several screens. */
async function manyNotes(page: Page) {
  await ready(page);
  for (let i = 0; i < MANY; i++) await putRawNote(page, rawNote(`Edge ${i}`, { body: TALL }));
  await reloadSaved(page);
  await still(page);
}

const view = (page: Page) =>
  page.evaluate(() => {
    const d = document.documentElement;
    return { y: window.scrollY, max: d.scrollHeight - d.clientHeight, height: d.clientHeight, header: document.querySelector('header')!.getBoundingClientRect().bottom };
  });

/** Samples whole frames until the page has not scrolled for a while; the largest slip of the card from the pointer. */
const watchScroll = (page: Page) =>
  page.evaluate(async (limitMs) => {
    const until = performance.now() + limitMs;
    const top = () => document.querySelector('[data-testid="note-card"][data-dragging="true"]')?.getBoundingClientRect().top ?? NaN;
    // The last move is drawn a moment after it is sent; until then the card is not at the pointer yet.
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    const first = top();
    let slip = 0;
    let last = -1;
    for (let quiet = 0; quiet < 20 && performance.now() < until; ) {
      await new Promise((done) => requestAnimationFrame(done));
      slip = Math.max(slip, Math.abs(top() - first));
      quiet = window.scrollY === last ? quiet + 1 : 0;
      last = window.scrollY;
    }
    return { y: last, slip };
  }, WATCH_MS);

test.describe('touch', () => {
  test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true });

  test('M09 touch: a note held at the bottom edge travels to the end, and back to the top', async ({ page }) => {
    test.slow();
    await manyNotes(page);
    const f = await finger(page);
    const title = (await cards(page).first().getAttribute('aria-label'))!;
    const note = card(page, title).first();
    const from = await middle(note);
    const before = await view(page);
    expect(before.max).toBeGreaterThan(before.height); // more than one further screen

    await f.down(from);
    await page.waitForTimeout(HOLD);
    await f.move({ x: from.x, y: from.y + 30 });
    await f.move({ x: from.x, y: before.height - 8 });
    await expect(note).toHaveAttribute('data-dragging', 'true');
    const down = await watchScroll(page);
    // To the end of the page as it was, not on and on after the hanging card.
    expect(Math.abs(down.y - before.max)).toBeLessThanOrEqual(1);
    expect(down.slip).toBeLessThanOrEqual(1);
    await f.up();
    await still(page);
    const count = await cards(page).count();
    expect(await place(page, title)).toBeGreaterThanOrEqual(count - 3);
    await expect(page.getByTestId('note-editor')).toHaveCount(0);
    await expect(page.getByTestId('selection-bar')).toHaveCount(0);
    await reloadSaved(page);
    expect(await place(page, title)).toBeGreaterThanOrEqual(count - 3);

    const back = await middle(note);
    const { header } = await view(page);
    await f.down(back);
    await page.waitForTimeout(HOLD);
    await f.move({ x: back.x, y: back.y - 30 });
    await f.move({ x: back.x, y: header + 8 });
    const up = await watchScroll(page);
    expect(up.y).toBe(0);
    expect(up.slip).toBeLessThanOrEqual(1);
    await f.up();
    await still(page);
    expect(await place(page, title)).toBeLessThan(count / 2);
  });
});

test.describe('mouse', () => {
  test.skip(({ isMobile }) => isMobile, 'mouse drag; the touch test above covers phones');

  for (const mode of ['grid', 'list'] as const) {
    test(`M09 mouse, ${mode}: the edge scrolls, a wheel keeps the card under the pointer, Escape stops it`, async ({ page }) => {
      test.slow();
      await manyNotes(page);
      if (mode === 'list') {
        await page.getByTestId('layout-toggle').click();
        await expect(page.getByTestId('others-grid')).toHaveAttribute('data-mode', 'list');
        await still(page);
      }
      const title = (await cards(page).first().getAttribute('aria-label'))!;
      const note = card(page, title).first();
      const from = await middle(note);
      const start = await view(page);
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move(from.x, start.height / 2, { steps: 4 });
      await expect(note).toHaveAttribute('data-dragging', 'true');

      // Away from the edges only the wheel scrolls, and the card stays put on screen.
      const top = async () => Math.round((await note.boundingBox())!.y);
      const held = await top();
      await page.mouse.wheel(0, 200);
      await expect.poll(async () => (await view(page)).y).toBeGreaterThan(start.y + 100);
      await expect.poll(async () => Math.abs((await top()) - held)).toBeLessThanOrEqual(1);

      const wheeled = (await view(page)).y;
      await page.mouse.move(from.x, start.height - 8);
      await expect.poll(async () => (await view(page)).y).toBeGreaterThan(wheeled + 100);
      await page.keyboard.press('Escape');
      await still(page);
      const stopped = (await view(page)).y;
      await page.waitForTimeout(300);
      expect((await view(page)).y).toBe(stopped);
      await page.mouse.up();
      expect(await place(page, title)).toBe(0);
    });
  }

  test('M09 mouse: a note picked up inside the edge zone does not start scrolling', async ({ page }) => {
    await manyNotes(page);
    const { height, y } = await view(page);
    const label = (await page.getByTestId('event-label').boundingBox())!.height;
    const inZone = height - label - layout.drag.edge.zonePx / 2;
    const x = await cards(page).evaluateAll((els, at) => {
      const hit = els.map((e) => e.getBoundingClientRect()).find((r) => r.top < at - 20 && r.bottom > at + 45);
      return hit ? hit.left + hit.width / 2 : null;
    }, inZone);
    expect(x, 'a card lies across the bottom zone').not.toBeNull();
    await page.mouse.move(x!, inZone);
    await page.mouse.down();
    await page.mouse.move(x! + 40, inZone, { steps: 4 });
    await expect(page.locator('[data-testid="note-card"][data-dragging="true"]')).toHaveCount(1);
    await page.waitForTimeout(300);
    expect((await view(page)).y).toBe(y);
    await page.keyboard.press('Escape');
    await page.mouse.up();
  });
});
