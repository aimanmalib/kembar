// A finger on the page. Chromium gets real touch input through the DevTools
// protocol; WebKit has none in Playwright, so its pointer events are dispatched.
import type { Locator, Page } from '@playwright/test';
import layout from '../../src/data/layout.json' with { type: 'json' };

export type Point = { x: number; y: number };
export type Finger = { down(p: Point): Promise<void>; move(p: Point): Promise<void>; up(): Promise<void> };

/** Long enough for a press to count as a hold. */
export const HOLD = layout.hold.ms + 150;

export async function finger(page: Page): Promise<Finger> {
  if (page.context().browser()?.browserType().name() === 'chromium') {
    const cdp = await page.context().newCDPSession(page);
    const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: Point[]) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints }).then(() => undefined);
    return { down: (p) => send('touchStart', [p]), move: (p) => send('touchMove', [p]), up: () => send('touchEnd', []) };
  }
  let at: Point = { x: 0, y: 0 };
  const fire = (type: string, p: Point) =>
    page.evaluate(
      ([t, x, y]) => {
        const init = { bubbles: true, cancelable: true, clientX: x, clientY: y, detail: 1 };
        const target = document.elementFromPoint(x, y) ?? document.body;
        if (t === 'click') target.dispatchEvent(new MouseEvent(t, init));
        else target.dispatchEvent(new PointerEvent(t, { ...init, pointerId: 7, pointerType: 'touch', isPrimary: true, button: 0 }));
      },
      [type, p.x, p.y] as const,
    );
  return {
    down: (p) => fire('pointerdown', (at = p)),
    move: (p) => fire('pointermove', (at = p)),
    // The browser may send a click after a hold; the app has to swallow it.
    up: async () => {
      await fire('pointerup', at);
      await fire('click', at);
    },
  };
}

export async function middle(note: Locator): Promise<Point> {
  await note.scrollIntoViewIfNeeded();
  const b = (await note.boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height * 0.45 };
}
