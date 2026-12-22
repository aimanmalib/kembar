// A drag at the browser's own frame rate: one pointermove per frame, the finger
// resting on the target while the other cards are still gliding, and no wait
// before the release. Dispatched in the page, so both engines and both pointer
// types take the same path and no frame is lost to the test connection.
import type { Page } from '@playwright/test';

export type LiveDrag = { fromTitle: string; ontoTitle: string; pointerType: 'mouse' | 'touch'; holdMs: number };

/** Returns every order of the grid's first cards seen during the drag, without repeats in a row. */
export async function liveDrag(page: Page, drag: LiveDrag): Promise<string[][]> {
  return page.evaluate(async ({ fromTitle, ontoTitle, pointerType, holdMs }) => {
    const GRID = '[data-testid="others-grid"]';
    const cards = () => [...document.querySelectorAll<HTMLElement>(`${GRID} [data-testid="note-card"]`)];
    const order = () => cards().slice(0, 3).map((c) => c.getAttribute('aria-label') ?? '');
    const middle = (title: string) => {
      const r = cards().find((c) => c.getAttribute('aria-label') === title)!.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height * 0.45 };
    };
    const frame = () => new Promise((done) => requestAnimationFrame(done));
    const fire = (type: string, x: number, y: number) =>
      (document.elementFromPoint(x, y) ?? document.body).dispatchEvent(
        new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 9, pointerType, isPrimary: true, button: 0 }),
      );
    const seen = [order()];
    const note = () => {
      const now = order();
      if (now.join() !== seen.at(-1)!.join()) seen.push(now);
    };
    const a = middle(fromTitle);
    const b = middle(ontoTitle);
    fire('pointerdown', a.x, a.y);
    if (holdMs) await new Promise((done) => setTimeout(done, holdMs));
    const step = async (x: number, y: number) => {
      fire('pointermove', x, y);
      await frame();
      note();
    };
    for (let i = 1; i <= 8; i++) await step(a.x + ((b.x - a.x) * i) / 8, a.y + ((b.y - a.y) * i) / 8);
    // Rest on the target for longer than the glide: a finger is never perfectly still.
    for (let i = 0; i < 20; i++) await step(b.x + (i % 2 ? 1 : -1), b.y);
    fire('pointerup', b.x, b.y);
    await frame();
    await frame();
    note();
    return seen;
  }, drag);
}
