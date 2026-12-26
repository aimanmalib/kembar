#!/usr/bin/env node
// Takes the still pictures that others see (README, link preview, deck) from the
// deployed site. The list is pictures.json; nothing is drawn or edited (ADR 0048).
// Usage: npm run pictures [-- base-url] [--out folder]
// It refuses a page where the event label or the logo cannot be seen in full,
// or where the label or the window's edge cuts a card.

import { mkdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, devices, webkit } from '@playwright/test';
import type { Page } from '@playwright/test';
import { assertAllowed } from './plan.ts';
import type { CaptureConfig } from './plan.ts';
import { blockForeignHosts } from './steps.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..', '..');

export interface Picture {
  file: string;
  engine: 'chromium' | 'webkit';
  device?: string;
  viewport?: { width: number; height: number };
  scale?: number;
  quality?: number;
  maxBytes?: number;
}

export interface PictureConfig {
  card: string;
  settleMs: number;
  pictures: Picture[];
}

const read = (name: string): unknown => JSON.parse(readFileSync(join(HERE, name), 'utf8'));

/** Which of these is missing, cut off or covered in the window. */
export async function hidden(page: Page, testIds: string[]): Promise<string[]> {
  return page.evaluate(
    (ids) =>
      ids.filter((id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        if (!el) return true;
        const r = el.getBoundingClientRect();
        const inside = r.width > 0 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight;
        const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return !inside || !top || !el.contains(top);
      }),
    testIds,
  );
}

/** Titles of the cards that reach below the top of the event label. */
export async function cutOff(page: Page, card: string): Promise<string[]> {
  return page.evaluate((selector) => {
    const end = document.querySelector('[data-testid="event-label"]')!.getBoundingClientRect().top;
    const cards = [...document.querySelectorAll<HTMLElement>(selector)];
    return cards.filter((c) => c.getBoundingClientRect().bottom > end).map((c) => c.innerText.split('\n')[0] ?? '');
  }, card);
}

async function take(picture: Picture, base: string, config: PictureConfig, capture: CaptureConfig, out: string): Promise<void> {
  const browser = await (picture.engine === 'webkit' ? webkit : chromium).launch();
  try {
    const context = await browser.newContext({
      ...(picture.device ? devices[picture.device] : {}),
      ...(picture.viewport ? { viewport: picture.viewport } : {}),
      ...(picture.scale ? { deviceScaleFactor: picture.scale } : {}),
    });
    await blockForeignHosts(context, capture);
    const page = await context.newPage();
    await page.goto(base, { waitUntil: 'networkidle' });
    await page.locator(config.card).first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(config.settleMs);
    const missing = await hidden(page, ['logo', 'event-label']);
    if (missing.length > 0) throw new Error(`${picture.file}: cannot see ${missing.join(', ')}`);
    const cut = await cutOff(page, config.card);
    if (cut.length > 0) throw new Error(`${picture.file}: the window is too short for ${cut.join(', ')}`);
    const path = resolve(out, picture.file);
    mkdirSync(dirname(path), { recursive: true });
    await page.screenshot({ path, ...(picture.quality ? { type: 'jpeg', quality: picture.quality } : {}) });
    const { size } = statSync(path);
    if (picture.maxBytes && size > picture.maxBytes) throw new Error(`${picture.file}: ${size} bytes, limit ${picture.maxBytes}`);
    console.log(`pictures: ${picture.file} ${size} bytes`);
  } finally {
    await browser.close();
  }
}

/** The deployed site: the one host on the allowlist that is not this machine. */
export function siteBase(capture: CaptureConfig): string {
  const [host, ...more] = capture.allowedHosts.filter((h) => h !== 'localhost' && h !== '127.0.0.1');
  if (!host || more.length > 0) throw new Error('pictures: the allowlist must name one deployed site');
  return `https://${host}`;
}

async function main(argv: string[]): Promise<void> {
  const args = [...argv];
  const at = args.indexOf('--out');
  const out = resolve(ROOT, at === -1 ? '.' : (args.splice(at, 2)[1] ?? '.'));
  const config = read('pictures.json') as PictureConfig;
  const capture = read('config.json') as CaptureConfig;
  const base = assertAllowed(args[0] ?? siteBase(capture), capture).href;
  await Promise.all(config.pictures.map((p) => take(p, base, config, capture, out)));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((error: unknown) => {
    console.error((error as Error).message);
    process.exitCode = 1;
  });
}
