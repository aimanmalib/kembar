// A finger on the page. Chromium gets real touch input through the DevTools
// protocol; WebKit has none in Playwright, so its pointer events are dispatched.
import type { Locator, Page } from '@playwright/test';
import layout from '../../src/data/layout.json' with { type: 'json' };

export type Point = { x: number; y: number };
export type Finger = {
  down(p: Point): Promise<void>;
  move(p: Point): Promise<void>;
  up(): Promise<void>;
  /** The browser takes the touch away, as it does for a system gesture. */
  cancel(): Promise<void>;
  /** A second finger lands at `p` while the first stays at `at`. */
  second(at: Point, p: Point): Promise<void>;
};

/** Long enough for a press to count as a hold. */
export const HOLD = layout.hold.ms + 150;

export async function finger(page: Page): Promise<Finger> {
  if (page.context().browser()?.browserType().name() === 'chromium') {
    const cdp = await page.context().newCDPSession(page);
    const send = (type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel', touchPoints: (Point & { id?: number })[]) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints }).then(() => undefined);
    return {
      down: (p) => send('touchStart', [p]),
      move: (p) => send('touchMove', [p]),
      up: () => send('touchEnd', []),
      cancel: () => send('touchCancel', []),
      second: (at, p) =>
        send('touchStart', [
          { ...at, id: 0 },
          { ...p, id: 1 },
        ]),
    };
  }
  let at: Point = { x: 0, y: 0 };
  const fire = (type: string, p: Point, pointerId = 7) =>
    page.evaluate(
      ([t, x, y, id]) => {
        const init = { bubbles: true, cancelable: true, clientX: x, clientY: y, detail: 1 };
        const target = document.elementFromPoint(x, y) ?? document.body;
        if (t === 'click') target.dispatchEvent(new MouseEvent(t, init));
        else target.dispatchEvent(new PointerEvent(t, { ...init, pointerId: id, pointerType: 'touch', isPrimary: id === 7, button: 0 }));
      },
      [type, p.x, p.y, pointerId] as const,
    );
  return {
    down: (p) => fire('pointerdown', (at = p)),
    move: (p) => fire('pointermove', (at = p)),
    // The browser may send a click after a hold; the app has to swallow it.
    up: async () => {
      await fire('pointerup', at);
      await fire('click', at);
    },
    cancel: () => fire('pointercancel', at),
    second: (_at, p) => fire('pointerdown', p, 8),
  };
}

export async function middle(note: Locator): Promise<Point> {
  await note.scrollIntoViewIfNeeded();
  const b = (await note.boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height * 0.45 };
}
