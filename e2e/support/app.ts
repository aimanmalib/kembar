// Shared e2e helpers for the workflow specs.
import type { Page, TestInfo } from '@playwright/test';
import { toolScreenshot } from '../../alat/gerbang/console.ts';
import { expect } from '../../alat/gerbang/fixture.ts';

const VIEW: Record<string, string> = { 'webkit-iphone13': 'mobile', 'firefox-1440': 'firefox' };

/** Capture of OUR clone, never of the target: laporan/kita/<name>-<desktop|mobile|firefox>.png; the first two are named in latihan.json bukti.kita. */
export async function shot(page: Page, info: TestInfo, name: string) {
  await toolScreenshot(page, `laporan/kita/${name}-${VIEW[info.project.name] ?? 'desktop'}.png`);
}

export async function ready(page: Page, path = '/') {
  await page.goto(path);
  await settled(page);
}

export async function settled(page: Page) {
  await expect(page.getByTestId('app-shell')).toHaveAttribute('data-status', /ready|memory/);
  await expect(page.getByTestId('notes-page')).toBeVisible();
  await gridsLaidOut(page);
  await still(page);
}

/**
 * Every grid on the page has been laid out. The grids are queried again on each
 * poll: right after a route change the old view's grids are still listed, and a
 * locator taken from that list would wait for an element that is gone.
 */
export async function gridsLaidOut(page: Page) {
  await expect
    .poll(() => page.locator('[data-laid-out]').evaluateAll((els) => els.every((e) => e.getAttribute('data-laid-out') === 'true')))
    .toBe(true);
}

/** Opens the app without the first demo note: it is tall and pinned, so on a phone new notes would start near the bottom edge. */
export async function readyWithoutTour(page: Page) {
  await ready(page);
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('kembar');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction('notes', 'readwrite');
          tx.objectStore('notes').delete('note-1');
          tx.oncomplete = () => {
            open.result.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
  );
  await reloadSaved(page);
  await expect(page.locator('[data-note-id="note-1"]')).toHaveCount(0);
}

/** Waits until nothing is moving: cards gliding or fading in (M05), a dialog growing (M01), the drawer. */
export async function still(page: Page) {
  // A layout change starts its transitions on the next frame.
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.playState === 'running' && Number.isFinite(Number(a.effect?.getComputedTiming().endTime)))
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

/** The names of the databases, everything in the visitor's own one, and every key kept beside it. */
export const kept = (page: Page) =>
  page.evaluate(async () => {
    const names = (await indexedDB.databases()).map((d) => d.name).sort();
    const rows = names.includes('kembar')
      ? await new Promise<string>((resolve, reject) => {
          const request = indexedDB.open('kembar');
          request.onerror = () => reject(request.error);
          request.onsuccess = () => {
            const db = request.result;
            const stores = [...db.objectStoreNames];
            const tx = db.transaction(stores, 'readonly');
            const all = stores.map((s) => tx.objectStore(s).getAll());
            tx.oncomplete = () => {
              db.close();
              resolve(JSON.stringify(all.map((r) => r.result)));
            };
          };
        })
      : '';
    return JSON.stringify({ names, rows, local: { ...localStorage } });
  });
