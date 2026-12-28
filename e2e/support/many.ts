// A large collection, written straight into the database, and the time one more note takes to show.
import type { Page } from '@playwright/test';
import seed from '../../src/data/seed.json' with { type: 'json' };
import { expect } from '../../alat/gerbang/fixture.ts';
import { rawNote, ready, saved, settled } from './app.ts';

const COLORS = ['default', 'default', 'default', ...new Set(seed.notes.map((n) => n.color ?? 'default'))];
const WORDS = 'Call the shop about the parts, then write down what they said and when they open again. ';

/** Notes of the kinds a real collection has: short and long texts, lists, colours, labels. */
function made(i: number) {
  const at = new Date(Date.UTC(2026, 0, 1) + i * 60_000).toISOString();
  const body =
    i % 4 === 3
      ? { kind: 'list', items: Array.from({ length: 2 + (i % 5) }, (_, k) => ({ id: `many-${i}-${k}`, text: `Item ${k + 1}`, checked: k === 0 })) }
      : { kind: 'text', text: WORDS.repeat(1 + (i % 6)).trim() };
  return rawNote(`many-${i}`, {
    title: i % 7 === 0 ? '' : `Note ${i}`,
    body,
    color: COLORS[i % COLORS.length],
    labelIds: i % 3 === 0 ? ['label-1'] : [],
    order: Date.parse(at),
    createdAt: at,
    updatedAt: at,
  });
}

/** Opens the app with exactly `count` notes, none of them the demo's. */
export async function readyWithNotes(page: Page, count: number) {
  await ready(page);
  await page.evaluate(
    (notes) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('kembar');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction('notes', 'readwrite');
          tx.objectStore('notes').clear();
          for (const n of notes) tx.objectStore('notes').put(n);
          tx.oncomplete = () => {
            open.result.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    Array.from({ length: count }, (_, i) => made(i)),
  );
  await saved(page);
  await page.reload();
  // The first drawing of a large grid takes longer than the usual wait on a busy machine.
  await expect(page.getByTestId('app-shell')).toHaveAttribute('data-status', 'ready', { timeout: 60_000 });
  await settled(page);
}

export type NewNote = { ms: number; read: number; redrawn: number; hidden: boolean };

/**
 * Writes a note and closes the composer. Returns the milliseconds from the key
 * press that closes it until the frame that shows its card has been drawn, how
 * many cards had their height read for it, how many of the cards already there
 * drew their content again, and whether the cards were hidden meanwhile. Timed inside the page, so the
 * test runner's own delay is not in it.
 */
export async function timeNewNote(page: Page, title: string): Promise<NewNote> {
  await page.getByTestId('composer-open').click();
  await page.getByPlaceholder('Title', { exact: true }).fill(title);
  await page.evaluate((text) => {
    const w = window as unknown as { shown: Promise<NewNote> };
    const read = new Set<Element>();
    const height = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight')!;
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
      configurable: true,
      get(this: HTMLElement) {
        if (this.dataset.testid === 'note-card') read.add(this);
        return height.get!.call(this) as number;
      },
    });
    // React gives an element new props each time its component runs, so the same object means it did not.
    const drawing = (card: Element) => {
      const inside = card.querySelector('[data-testid="select"]') as unknown as Record<string, unknown>;
      const key = Object.keys(inside).find((k) => k.startsWith('__reactProps'));
      if (!key) throw new Error('React keeps its props under another name');
      return inside[key];
    };
    const drawn = [...document.querySelectorAll('[data-testid="note-card"]')].map((card) => ({ card, by: drawing(card) }));
    let hidden = false;
    const styles = new MutationObserver((changes) => {
      hidden ||= changes.some((c) => c.oldValue?.includes('hidden'));
    });
    for (const grid of document.querySelectorAll('[data-laid-out]')) {
      styles.observe(grid.firstElementChild!, { attributeFilter: ['style'], attributeOldValue: true });
    }
    w.shown = new Promise((resolve) => {
      const start = () => {
        const from = performance.now();
        const look = () => {
          const card = [...document.querySelectorAll('[data-testid="note-card"] h3')].find((h) => h.textContent === text);
          if (!card?.closest('[data-laid-out="true"]')) return void requestAnimationFrame(look);
          // The task after this frame's callbacks: the frame has been laid out and drawn.
          const after = new MessageChannel();
          after.port1.onmessage = () => {
            const ms = performance.now() - from;
            Object.defineProperty(HTMLElement.prototype, 'offsetHeight', height);
            styles.disconnect();
            resolve({ ms, read: read.size, redrawn: drawn.filter((d) => drawing(d.card) !== d.by).length, hidden });
          };
          after.port2.postMessage(null);
        };
        requestAnimationFrame(look);
      };
      window.addEventListener('keydown', start, { capture: true, once: true });
    });
  }, title);
  await page.keyboard.press('Escape');
  return page.evaluate(() => (window as unknown as { shown: Promise<NewNote> }).shown);
}
