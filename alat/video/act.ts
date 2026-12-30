// Performs video steps the way a person would: the pointer travels to its
// target, typing has a rhythm, and a drawn cursor shows where the mouse is
// (a headless browser records none). Used by the recorder only.

import type { BrowserContext, Page } from '@playwright/test';
import type { ActConfig, VideoStep } from './plan.ts';

/** Draws the pointer (mouse) or a touch dot (phone) over the page, never catching events. */
export async function showPointer(context: BrowserContext, touch: boolean, colour: string): Promise<void> {
  await context.addInitScript(
    ([isTouch, fill]) => {
      const mount = () => {
        const size = isTouch ? 36 : 22;
        const dot = document.createElement('div');
        dot.setAttribute('aria-hidden', 'true');
        Object.assign(dot.style, {
          position: 'fixed',
          left: '0',
          top: '0',
          width: `${size}px`,
          height: `${size}px`,
          zIndex: '2147483647',
          pointerEvents: 'none',
          opacity: '0',
        });
        if (isTouch) Object.assign(dot.style, { borderRadius: '50%', background: fill, transition: 'opacity 250ms linear' });
        else {
          const ns = 'http://www.w3.org/2000/svg';
          const svg = document.createElementNS(ns, 'svg');
          svg.setAttribute('viewBox', '0 0 22 22');
          const arrow = document.createElementNS(ns, 'path');
          arrow.setAttribute('d', 'M2 1v17l4.6-4.3 3 6.6 3-1.4-3-6.4H16z');
          arrow.setAttribute('fill', '#000');
          arrow.setAttribute('stroke', '#fff');
          arrow.setAttribute('stroke-width', '1.4');
          svg.append(arrow);
          dot.append(svg);
        }
        document.documentElement.append(dot);
        const at = (e: MouseEvent) => {
          const shift = isTouch ? size / 2 : 0;
          dot.style.transform = `translate(${e.clientX - shift}px, ${e.clientY - shift}px)`;
        };
        if (isTouch) {
          addEventListener('pointerdown', (e) => {
            at(e);
            dot.style.opacity = '0.45';
            setTimeout(() => (dot.style.opacity = '0'), 350);
          }, true);
          return;
        }
        // A native drag fires dragover instead of mousemove.
        for (const type of ['mousemove', 'dragover'] as const) {
          addEventListener(type, (e) => {
            at(e);
            dot.style.opacity = '1';
          }, true);
        }
      };
      if (document.documentElement && document.readyState !== 'loading') mount();
      else addEventListener('DOMContentLoaded', mount);
    },
    [touch, colour] as const,
  );
}

/** `Control+z` as it is written on the keyboard and in the shortcut list. */
export const keyName = (key: string): string =>
  key
    .split('+')
    .map((k) => (k === 'Control' ? 'Ctrl' : k.length === 1 ? k.toUpperCase() : k))
    .join(' + ');

/** Names the pressed key at the foot of the recording: a viewer cannot see a keyboard. */
async function showKey(page: Page, key: string, ms: number): Promise<void> {
  await page.evaluate(
    ([text, time]) => {
      const badge = document.createElement('div');
      badge.setAttribute('aria-hidden', 'true');
      badge.textContent = text;
      Object.assign(badge.style, {
        position: 'fixed',
        left: '72px', // over the empty foot of the drawer, clear of the notes
        bottom: '120px', // above the message at the foot of the page
        padding: '10px 20px',
        borderRadius: '8px',
        background: '#202124',
        color: '#fff',
        font: '500 20px/1.2 system-ui, sans-serif',
        zIndex: '2147483646',
        pointerEvents: 'none',
      });
      document.documentElement.append(badge);
      setTimeout(() => badge.remove(), time);
    },
    [keyName(key), ms] as const,
  );
}

async function centre(page: Page, selector: string): Promise<{ x: number; y: number }> {
  const target = page.locator(selector).first();
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  if (!box) throw new Error(`video: ${selector} is not on screen`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Moves the pointer over `ms`, or as fast as the browser takes the points when no time is given. */
async function glide(page: Page, from: { x: number; y: number }, to: { x: number; y: number }, steps: number, ms?: number): Promise<void> {
  if (!ms) return page.mouse.move(to.x, to.y, { steps });
  const began = Date.now();
  for (let n = 1; n <= steps; n += 1) {
    const part = n / steps;
    await page.mouse.move(from.x + (to.x - from.x) * part, from.y + (to.y - from.y) * part);
    await page.waitForTimeout(Math.max(0, began + ms * part - Date.now()));
  }
}

/** Where the pointer was left, per page. */
const pointer = new WeakMap<Page, { x: number; y: number }>();

export async function act(page: Page, step: VideoStep, cfg: ActConfig, touch: boolean): Promise<void> {
  if ('jeda' in step) return page.waitForTimeout(step.jeda);
  if ('tunggu' in step) return void (await page.waitForSelector(step.tunggu));
  if ('tekan' in step) {
    if (cfg.keyMs) await showKey(page, step.tekan, cfg.keyMs);
    return page.keyboard.press(step.tekan);
  }
  if ('taip' in step) return page.keyboard.type(step.taip, { delay: cfg.typeMs });
  if ('muat' in step) return void (await page.reload({ waitUntil: 'networkidle' }));
  if (touch && 'klik' in step) return page.locator(step.klik).first().tap();
  if (touch) throw new Error('video: a phone scene has no hover or mouse drag');
  const to = await centre(page, 'klik' in step ? step.klik : 'arah' in step ? step.arah : step.seret);
  await glide(page, pointer.get(page) ?? to, to, cfg.moveSteps, cfg.moveMs);
  pointer.set(page, to);
  if ('klik' in step) await page.mouse.click(to.x, to.y);
  if ('seret' in step) {
    await page.mouse.down();
    const end = 'ke' in step ? await centre(page, step.ke) : { x: to.x + step.dx, y: to.y };
    const ms = ('ms' in step ? step.ms : undefined) ?? cfg.moveMs;
    await glide(page, to, end, cfg.moveSteps, ms);
    if ('balik' in step) {
      await page.waitForTimeout(cfg.dropMs);
      await glide(page, end, to, cfg.moveSteps, ms);
    } else pointer.set(page, end);
    await page.waitForTimeout(cfg.dropMs);
    await page.mouse.up();
  }
}
