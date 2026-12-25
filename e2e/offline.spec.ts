// The app opens and saves without a connection after the first visit, a new
// build replaces the old one, and the worker can be switched off (ADR 0042).
import { copyFile, cp, mkdtemp, readdir, rm, utimes } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { build, preview, type Plugin, type PreviewServer } from 'vite';
import { readHeaders } from '../alat/headers/headers.ts';
import { offline } from '../alat/offline/plugin.ts';
import { expect, test } from '../alat/gerbang/fixture.ts';
import { addNote, card, ready, reloadSaved, saved, settled } from './support/app.ts';

/** The worker of this build runs the page, so its copy is complete. */
async function copied(page: Page) {
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller?.state)).toBe('activated');
}

const copies = (page: Page) => page.evaluate(() => caches.keys());

test('without a connection the app reloads, keeps its notes and saves new ones', async ({ page, context }) => {
  test.slow();
  await ready(page);
  await copied(page);
  await addNote(page, 'Written online');
  await saved(page);

  await context.setOffline(true);
  expect(await page.evaluate(() => navigator.onLine)).toBe(false);
  await reloadSaved(page);
  await expect(card(page, 'Written online')).toHaveCount(1);
  expect(await page.evaluate(() => [...document.fonts].map((f) => f.status))).toEqual(['loaded', 'loaded']);

  await card(page, 'Written online').click();
  const editor = page.locator('dialog[open]');
  await editor.getByRole('textbox', { name: 'Title' }).fill('Edited offline');
  await page.keyboard.press('Escape');
  await expect(editor).toHaveCount(0);
  await reloadSaved(page);
  await expect(card(page, 'Edited offline')).toHaveCount(1);

  // Any address of the app opens, under the same policy as online.
  const res = await page.goto('/archive');
  await settled(page);
  expect(res?.fromServiceWorker()).toBe(true);
  expect(res?.headers()['content-security-policy']).toMatch(/^default-src 'self'/);

  await context.setOffline(false);
  await ready(page);
  await expect(card(page, 'Edited offline')).toHaveCount(1);
});

test.describe('from one build to the next', () => {
  let dir: string;
  let port: number;
  let server: PreviewServer | undefined;

  /** A real build whose page says which one it is; the mark changes the hashed file names too. */
  async function make(name: string, enabled = true) {
    const mark: Plugin = {
      name: 'mark',
      transform: (code, id) => (id.endsWith('/src/main.tsx') ? `${code}\ndocument.documentElement.dataset.build = '${name}';` : undefined),
    };
    await build({ configFile: false, logLevel: 'error', plugins: [mark, offline({ enabled })], build: { outDir: join(dir, name), emptyOutDir: true, minify: false, reportCompressedSize: false } });
  }

  /**
   * Dates every file of a build. The preview server's ETag is size and time, and
   * these builds have files of equal size: two written in the same millisecond
   * would be answered 304, and the browser would keep the worker of the old one.
   */
  async function date(name: string, at: Date) {
    for (const entry of await readdir(join(dir, name), { recursive: true })) await utimes(join(dir, name, entry), at, at);
  }

  async function stop() {
    await server?.close();
    server = undefined;
  }

  async function serve(name: string) {
    await stop();
    server = await preview({
      configFile: false,
      logLevel: 'error',
      build: { outDir: join(dir, name) },
      preview: { host: '127.0.0.1', port, strictPort: true, headers: readHeaders('deploy/headers.conf') },
    });
  }

  test.beforeAll(async () => {
    test.setTimeout(120_000); // three builds, on a shared host
    dir = await mkdtemp(join(tmpdir(), 'kembar-offline-'));
    port = await new Promise((done) => {
      const probe = createServer().listen(0, '127.0.0.1', () => {
        const at = probe.address();
        probe.close(() => done(at && typeof at === 'object' ? at.port : 0));
      });
    });
    await Promise.all([make('old'), make('new'), make('off', false)]);
    // One minute apart, as builds of different deploys are.
    await Promise.all(['old', 'new', 'off'].map((name, i) => date(name, new Date(Date.UTC(2026, 0, 1, 0, i)))));
  });

  test.beforeEach(() => test.slow());
  test.afterEach(stop);
  test.afterAll(() => rm(dir, { recursive: true, force: true }));

  test('the first load online shows the new build, and only its copy is kept', async ({ page }) => {
    const shown = page.locator('html');
    await serve('old');
    await ready(page, `http://127.0.0.1:${port}/`);
    await copied(page);
    const before = await copies(page);
    expect(before).toHaveLength(1);
    await addNote(page, 'Kept across builds');
    await saved(page);

    // The server is gone: the old build answers from its copy.
    await stop();
    await reloadSaved(page);
    await expect(shown).toHaveAttribute('data-build', 'old');

    await serve('new');
    await page.reload();
    await settled(page);
    await expect(shown).toHaveAttribute('data-build', 'new');
    await expect.poll(async () => (await copies(page)).filter((name) => !before.includes(name)).length).toBe(1);
    await expect.poll(async () => (await copies(page)).length).toBe(1);

    await stop();
    await reloadSaved(page);
    await expect(shown).toHaveAttribute('data-build', 'new');
    await expect(card(page, 'Kept across builds')).toHaveCount(1);
  });

  test('a build with the worker switched off removes it and its copies', async ({ page }) => {
    await serve('old');
    await ready(page, `http://127.0.0.1:${port}/`);
    await copied(page);
    expect(await copies(page)).toHaveLength(1);

    await serve('off');
    await page.reload();
    await settled(page);
    await expect(page.locator('html')).toHaveAttribute('data-build', 'off');
    await expect.poll(() => copies(page)).toEqual([]);
    await expect.poll(() => page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length)).toBe(0);
  });

  test('a worker that meets the page of another build does not install', async ({ page }) => {
    await cp(join(dir, 'old'), join(dir, 'mixed'), { recursive: true });
    await copyFile(join(dir, 'new', 'sw.js'), join(dir, 'mixed', 'sw.js'));
    await serve('mixed');
    await ready(page, `http://127.0.0.1:${port}/`);
    const end = await page.evaluate(async () => {
      const found = await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' });
      const worker = found.installing ?? found.waiting ?? found.active;
      while (worker && worker.state !== 'redundant' && worker.state !== 'activated') {
        await new Promise((done) => worker.addEventListener('statechange', done, { once: true }));
      }
      return worker?.state;
    });
    expect(end).toBe('redundant');
    expect(await copies(page)).toEqual([]);
  });
});
