// Shared e2e helpers for the workflow specs (P1c).
import type { Page } from '@playwright/test';
import { expect } from '../../alat/gerbang/fixture.ts';

export async function ready(page: Page, path = '/') {
  await page.goto(path);
  await settled(page);
}

export async function settled(page: Page) {
  await expect(page.getByTestId('app-shell')).toHaveAttribute('data-status', /ready|memory/);
  await expect(page.getByTestId('notes-page')).toBeVisible();
  for (const grid of await page.locator('[data-laid-out]').all()) await expect(grid).toHaveAttribute('data-laid-out', 'true');
  await still(page);
}

/** Waits until no card is gliding to a new place (M05 reflow) or fading in. */
export async function still(page: Page) {
  // A layout change starts its transitions on the next frame.
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => (a.effect as KeyframeEffect | null)?.target instanceof Element && a.playState === 'running')
        .filter((a) => ((a.effect as KeyframeEffect).target as Element).closest('[data-testid="note-card"]'))
        .map((a) => a.finished.catch(() => undefined)),
    ),
  );
}

/** Waits until every queued write has reached IndexedDB (call before a reload). */
export async function saved(page: Page) {
  await expect(page.getByTestId('app-shell')).toHaveAttribute('data-saving', 'false');
}

/** Reloads once the writes are stored, then waits for the app. */
export async function reloadSaved(page: Page) {
  await saved(page);
  await page.reload();
  await settled(page);
}

export const card = (page: Page, text: string) => page.getByTestId('note-card').filter({ hasText: text });

export const noteCount = async (page: Page) => Number(await page.getByTestId('app-shell').getAttribute('data-note-count'));

/** Creates a text note through the composer and returns its card. */
export async function addNote(page: Page, title: string, body = '') {
  await page.getByTestId('composer-open').click();
  await page.getByRole('textbox', { name: 'Title' }).fill(title);
  if (body) await page.getByTestId('composer').getByRole('textbox', { name: 'Take a note…' }).fill(body);
  await page.getByTestId('composer-close').click();
  await expect(card(page, title)).toHaveCount(1);
  return card(page, title);
}

/** Puts one raw note record straight into IndexedDB (test setup only). */
export async function putRawNote(page: Page, note: Record<string, unknown>) {
  await page.evaluate(
    (n) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('kembar');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction('notes', 'readwrite');
          tx.objectStore('notes').put(n);
          tx.oncomplete = () => {
            open.result.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    note,
  );
}

export function rawNote(id: string, over: Record<string, unknown> = {}) {
  const at = new Date().toISOString();
  return {
    id,
    title: id,
    body: { kind: 'text', text: '' },
    pinned: false,
    archived: false,
    trashedAt: null,
    color: 'default',
    labelIds: [],
    reminder: null,
    createdAt: at,
    updatedAt: at,
    ...over,
  };
}
