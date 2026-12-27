// Storage: W13 layout and theme persist, W14 reload + two-tab sync, C05
// loading skeleton and memory mode, the IndexedDB v1 -> v2 migration, and the
// phone editor (V14 full-screen sheet).
import { checkA11y, expect, expectSyncedAcrossTabs, openSecondTab, test } from '../alat/gerbang/fixture.ts';
import seed from '../src/data/seed.json' with { type: 'json' };
import ui from '../src/data/ui.json' with { type: 'json' };
import { addNote, card, noteCount, ready, reloadSaved, settled, shot, still } from './support/app.ts';

test.describe('desktop', () => {
  test.skip(({ isMobile }) => isMobile, 'desktop header has the layout toggle');

  test('W13: grid/list layout and the dark theme persist after a reload', async ({ page }, info) => {
    await ready(page);
    await page.getByTestId('layout-toggle').click();
    await expect(page.getByTestId('others-grid')).toHaveAttribute('data-mode', 'list');
    await page.getByTestId('settings-trigger').click();
    await page.getByTestId('theme-toggle').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await reloadSaved(page);
    await expect(page.getByTestId('others-grid')).toHaveAttribute('data-mode', 'list');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await still(page);
    await shot(page, info, 'W13-list-dark-reloaded');
    await page.getByTestId('settings-trigger').click();
    await expect(page.getByTestId('theme-toggle')).toHaveText(ui.settings.darkOff);
  });
});

test('W14: notes persist after a reload and sync to a second tab', async ({ page }, info) => {
  await ready(page);
  const second = await openSecondTab(page);
  await settled(second);
  const has = async (p: import('@playwright/test').Page) => card(p, 'Synced note').count();
  await expectSyncedAcrossTabs(page, second, async (p) => void (await addNote(p, 'Synced note')), has, 1);
  await shot(second, info, 'W14-second-tab');
  await reloadSaved(page);
  expect(await has(page)).toBe(1);
  await second.close();
});

test('C05: memory mode shows a banner and still works when IndexedDB is unavailable', async ({ page }, info) => {
  await page.addInitScript(() => {
    Object.defineProperty(window.IDBFactory.prototype, 'open', {
      value() {
        throw new DOMException('IndexedDB blocked for this test', 'SecurityError');
      },
    });
  });
  await page.goto('/');
  await expect(page.getByTestId('app-shell')).toHaveAttribute('data-status', 'memory');
  await expect(page.getByTestId('memory-banner')).toHaveText(ui.status.memory);
  expect(await noteCount(page)).toBe(seed.notes.length);
  await checkA11y(page, info, 'memory mode');
  await addNote(page, 'Memory note');
});

test('C05: a loading skeleton shows while the database is still opening', async ({ page }) => {
  // An older connection that never closes keeps the app's upgrade blocked.
  await page.addInitScript(() => {
    const app = indexedDB.open('kembar', 1);
    app.onsuccess = () => {
      (window as unknown as { held: IDBDatabase }).held = app.result;
    };
  });
  await page.goto('/');
  await expect(page.getByTestId('loading-skeleton')).toBeVisible();
  await expect(page.getByTestId('app-shell')).toHaveAttribute('data-status', 'loading');
  await expect(page.getByTestId('app-shell')).toHaveAttribute('aria-busy', 'true');
});

test('IndexedDB v1 data survives the upgrade to v2 and is not reseeded', async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('v1-made')) return;
    sessionStorage.setItem('v1-made', '1');
    const req = indexedDB.open('kembar', 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      db.createObjectStore('notes', { keyPath: 'id' });
      db.createObjectStore('labels', { keyPath: 'id' });
      const at = new Date().toISOString();
      req.transaction?.objectStore('notes').put({
        id: 'v1-note',
        title: 'Written by v1',
        body: { kind: 'text', text: 'kept' },
        pinned: false,
        archived: false,
        trashedAt: null,
        color: 'default',
        labelIds: [],
        reminder: null,
        createdAt: at,
        updatedAt: at,
      });
    };
    req.onsuccess = () => req.result.close();
  });
  await ready(page);
  expect(await noteCount(page)).toBe(1);
  await expect(card(page, 'Written by v1')).toHaveCount(1);
  await addNote(page, 'Logged in v2');
  const logged = await page.evaluate(
    () =>
      new Promise<number>((resolve, reject) => {
        const open = indexedDB.open('kembar');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const count = db.transaction('ops').objectStore('ops').count();
          count.onsuccess = () => {
            resolve(count.result);
            db.close();
          };
        };
      }),
  );
  expect(logged).toBe(1);
});

test.describe('phone', () => {
  test.skip(({ isMobile }) => !isMobile, 'iPhone 13 project');

  test('the editor opens full screen from a tap and saves on Close', async ({ page }, info) => {
    await ready(page);
    const first = page.getByTestId('note-card').first();
    await first.click();
    const editor = page.getByTestId('note-editor');
    await expect(editor).toBeVisible();
    await still(page);
    const box = await editor.boundingBox();
    const vp = page.viewportSize();
    expect(box?.width).toBeCloseTo(vp?.width ?? 0, 0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    await checkA11y(page, info, 'phone editor');
    await editor.getByRole('textbox', { name: ui.composer.title }).fill('Phone edit');
    await page.getByTestId('editor-close').click();
    await expect(card(page, 'Phone edit')).toHaveCount(1);
  });

  test('chip icons keep their size in narrow cards at 320 px', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await ready(page);
    const icons = page.getByTestId('chips').locator('svg:visible'); // on a phone the cross on a label is not shown
    expect(await icons.count()).toBeGreaterThan(0);
    for (const w of await icons.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().width))) expect(w).toBeGreaterThanOrEqual(15);
  });
});
