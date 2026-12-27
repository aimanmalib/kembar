// W11 / M09 by touch (ADR 0026): hold a note to select it, hold and move to
// drag it, move at once to scroll. Chromium gets real touch input through the
// DevTools protocol, so the browser's own scrolling and long press take part;
// WebKit has no such input in Playwright, so its pointer events are dispatched.
import type { Locator, Page } from '@playwright/test';
import { checkA11y, expect, test } from '../alat/gerbang/fixture.ts';
import ui from '../src/data/ui.json' with { type: 'json' };
import { addNote, card, ready, readyWithoutTour, reloadSaved, shot, still } from './support/app.ts';
import { liveDrag } from './support/drag.ts';
import { finger, HOLD, middle, type Finger } from './support/finger.ts';

test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true });

async function hold(page: Page, f: Finger, note: Locator) {
  await f.down(await middle(note));
  await page.waitForTimeout(HOLD);
}

const countText = (n: number) => ui.selection.count.replace('{n}', String(n));

test('W11 touch: hold a note to select it, tap another, archive both, one Undo', async ({ page }, info) => {
  test.slow();
  await ready(page);
  const a = await addNote(page, 'Hold A');
  const b = await addNote(page, 'Hold B');
  await still(page);
  const f = await finger(page);
  const bar = page.getByTestId('selection-bar');

  await hold(page, f, a);
  // Selected while the finger is still down, so the hold is answered at once.
  await expect(a).toHaveAttribute('data-selected', 'true');
  await f.up();
  await expect(page.getByTestId('selection-count')).toHaveText(countText(1));
  await expect(page.getByTestId('note-editor')).toHaveCount(0);

  await b.tap({ position: { x: 60, y: 16 } });
  await expect(page.getByTestId('selection-count')).toHaveText(countText(2));
  await expect(page.getByTestId('note-editor')).toHaveCount(0);
  await expect(a.getByTestId('select')).toHaveCSS('opacity', '1');
  await expect(page.locator('[data-selected="false"]').first().getByTestId('select')).toHaveCSS('opacity', '0');
  await still(page);
  await checkA11y(page, info, 'selection by touch');
  if (info.project.name.startsWith('webkit')) await shot(page, info, 'W11-hold');

  // The whole bar fits, down to 320 px: count readable, every tool on screen, no sideways scroll.
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 664 });
    const fit = () =>
      bar.evaluate((el) => {
        const count = el.querySelector<HTMLElement>('[data-testid="selection-number"]')!.parentElement!;
        const number = count.firstElementChild!.getBoundingClientRect();
        const room = document.documentElement.clientWidth;
        return {
          toolsOff: [...el.querySelectorAll('button')].filter((t) => {
            const r = t.getBoundingClientRect();
            return r.left < 0 || r.right > room;
          }).length,
          numberShown: number.width > 0 && number.right <= count.getBoundingClientRect().right,
          pageTooWide: document.documentElement.scrollWidth - room,
        };
      });
    // The grid re-places its cards a frame or two after the window changes size.
    await expect.poll(fit, `selection bar at ${width} px`).toEqual({ toolsOff: 0, numberShown: true, pageTooWide: 0 });
  }
  await page.setViewportSize({ width: 390, height: 664 });

  await bar.getByTestId('selection-archive').tap();
  await expect(bar).toHaveCount(0);
  await expect(a).toHaveCount(0);
  await page.getByTestId('toast').getByRole('button', { name: ui.toast.undo }).tap();
  await expect(a).toHaveCount(1);
  await expect(b).toHaveCount(1);

  // With nothing selected a tap opens the note again.
  await still(page);
  await a.tap({ position: { x: 60, y: 16 } });
  await expect(page.getByTestId('note-editor')).toBeVisible();
});

test('W11 touch: a tap right after a hold is not lost', async ({ page }) => {
  await ready(page);
  const a = await addNote(page, 'Hold then tap');
  await still(page);
  const f = await finger(page);
  await hold(page, f, a);
  await f.up();
  await expect(a).toHaveAttribute('data-selected', 'true');
  // The check is one of the card's own controls: its tap must reach it.
  await a.getByTestId('select').tap();
  await expect(a).toHaveAttribute('data-selected', 'false');
  await expect(page.getByTestId('selection-bar')).toHaveCount(0);
});

test('M09 touch: hold and move drags the note to a new place and leaves nothing selected', async ({ page }) => {
  test.slow();
  await readyWithoutTour(page);
  for (const t of ['Touch A', 'Touch B', 'Touch C']) await addNote(page, t);
  await still(page);
  const order = () =>
    page
      .getByTestId('others-grid')
      .getByTestId('note-card')
      .evaluateAll((els) => els.slice(0, 3).map((e) => e.getAttribute('aria-label')));
  expect(await order()).toEqual(['Touch C', 'Touch B', 'Touch A']);
  const f = await finger(page);
  const c = card(page, 'Touch C');
  const from = await middle(c);
  const to = await middle(card(page, 'Touch A'));
  const start = await middle(c);
  expect(start).toEqual(from); // all three are on screen: nothing scrolled between the two reads
  const scroll = await page.evaluate(() => window.scrollY);
  await f.down(from);
  await page.waitForTimeout(HOLD);
  for (let i = 1; i <= 10; i++) await f.move({ x: from.x + ((to.x - from.x) * i) / 10, y: from.y + ((to.y - from.y) * i) / 10 });
  await expect(c).toHaveAttribute('data-dragging', 'true');
  await expect(page.getByTestId('selection-bar')).toHaveCount(0);
  // More moves while the other cards are still making room: a finger is never perfectly still.
  for (let i = 0; i < 6; i++) await f.move({ x: to.x + (i % 2 ? 2 : -2), y: to.y });
  await f.up();
  await still(page);
  expect(await order()).toEqual(['Touch B', 'Touch A', 'Touch C']);
  expect(await page.evaluate(() => window.scrollY)).toBe(scroll);
  await expect(page.getByTestId('note-editor')).toHaveCount(0);
});

/** Holds Touch C and drags it over Touch A; returns where the finger is. */
async function dragOverA(page: Page, f: Finger) {
  await readyWithoutTour(page);
  for (const t of ['Touch A', 'Touch B', 'Touch C']) await addNote(page, t);
  await still(page);
  const from = await middle(card(page, 'Touch C'));
  const to = await middle(card(page, 'Touch A'));
  await f.down(from);
  await page.waitForTimeout(HOLD);
  for (let i = 1; i <= 6; i++) await f.move({ x: from.x + ((to.x - from.x) * i) / 6, y: from.y + ((to.y - from.y) * i) / 6 });
  await expect(card(page, 'Touch C')).toHaveAttribute('data-dragging', 'true');
  await expect.poll(() => firstThree(page)).toEqual(['Touch B', 'Touch A', 'Touch C']);
  return to;
}

const firstThree = (page: Page) =>
  page
    .getByTestId('others-grid')
    .getByTestId('note-card')
    .evaluateAll((els) => els.slice(0, 3).map((e) => e.getAttribute('aria-label')));

/** Every card is back, now and after a reload. */
async function nothingMoved(page: Page) {
  await expect(page.locator('[data-dragging]')).toHaveCount(0);
  expect(await firstThree(page)).toEqual(['Touch C', 'Touch B', 'Touch A']);
}

test('M09 touch: the browser cancels the touch during a drag and every card goes back', async ({ page }) => {
  test.slow();
  const f = await finger(page);
  await dragOverA(page, f);
  await f.cancel();
  await nothingMoved(page);
  await reloadSaved(page);
  await nothingMoved(page);
});

test('M09 touch: a second finger lands during a drag and every card goes back', async ({ page }) => {
  test.slow();
  const f = await finger(page);
  const at = await dragOverA(page, f);
  await f.second(at, await middle(card(page, 'Touch B')));
  await nothingMoved(page);
  await f.up();
  await nothingMoved(page);
  await expect(page.getByTestId('note-editor')).toHaveCount(0);
  await reloadSaved(page);
  await nothingMoved(page);
});

test('M09 touch: the order changes once and stays, while the cards are still gliding', async ({ page }) => {
  test.slow(); // a reload and two drags in real time
  await readyWithoutTour(page);
  await addNote(page, 'Live A');
  await addNote(page, 'Live B', 'A much taller neighbour.\nTwo\nThree\nFour\nFive\nSix');
  await addNote(page, 'Live C');
  await still(page);
  const seen = await liveDrag(page, { fromTitle: 'Live C', ontoTitle: 'Live B', pointerType: 'touch', holdMs: HOLD });
  expect(seen).toEqual([
    ['Live C', 'Live B', 'Live A'],
    ['Live B', 'Live C', 'Live A'],
  ]);
  await still(page);
  const back = await liveDrag(page, { fromTitle: 'Live B', ontoTitle: 'Live C', pointerType: 'touch', holdMs: HOLD });
  expect(back.at(-1)).toEqual(['Live C', 'Live B', 'Live A']);
  expect(back).toHaveLength(2);
});

test('W11 touch: a finger that moves at once scrolls and selects nothing', async ({ page }, info) => {
  await ready(page);
  const f = await finger(page);
  const first = page.getByTestId('note-card').first();
  const p = await middle(first);
  await f.down(p);
  for (let i = 1; i <= 8; i++) await f.move({ x: p.x, y: p.y - i * 15 });
  await page.waitForTimeout(HOLD);
  await expect(page.getByTestId('selection-bar')).toHaveCount(0);
  // Only real touch input scrolls; dispatched events cannot.
  if (!info.project.name.startsWith('webkit')) expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(40);
  await f.up();
  await expect(page.locator('[data-dragging]')).toHaveCount(0);
});
