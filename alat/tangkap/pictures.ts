#!/usr/bin/env node
// Takes the still pictures that others see (README, link preview, deck) from the
// deployed site. The list is pictures.json; nothing is drawn or edited (ADR 0048).
// Usage: npm run pictures [-- base-url] [--out folder] [--only start-of-file-name]
// It refuses a page where the event label or the logo cannot be seen in full,
// or where the label or the window's edge cuts a card. An entry with a `url` is
// another live project of ours, for the proof slide (ADR 0053): it must show its
// `ready` text and must not be a sign-in page.

import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, devices, webkit } from '@playwright/test';
import type { Page } from '@playwright/test';
import { assertAllowed, siteBase } from './plan.ts';
import type { CaptureConfig } from './plan.ts';
import { blockForeignHosts } from './steps.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..', '..');

export interface Picture {
  file: string;
  url?: string;
  ready?: string;
  engine: 'chromium' | 'webkit';
  device?: string;
  viewport?: { width: number; height: number };
  scale?: number;
  quality?: number;
  maxBytes?: number;
  /** Name → selector of an element whose place goes into a JSON file beside the picture. */
  marks?: Record<string, string>;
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

/** Whether the page asks for a password, so a visitor would not see the project. */
export async function asksToSignIn(page: Page): Promise<boolean> {
  return page.locator('input[type="password"]').first().isVisible();
}

/** Where each marked element is in the window, in CSS pixels. */
export async function measure(page: Page, marks: Record<string, string>): Promise<Record<string, unknown>> {
  const found = await Promise.all(
    Object.entries(marks).map(async ([name, selector]) => {
      const at = page.locator(selector);
      const n = await at.count();
      const place = n === 1 ? await at.boundingBox() : null;
      if (!place) throw new Error(`pictures: ${name} must be one visible element, found ${n}`);
      return [name, place] as const;
    }),
  );
  return Object.fromEntries(found);
}

async function checkClone(page: Page, file: string, card: string): Promise<void> {
  const missing = await hidden(page, ['logo', 'event-label']);
  if (missing.length > 0) throw new Error(`${file}: cannot see ${missing.join(', ')}`);
  const cut = await cutOff(page, card);
  if (cut.length > 0) throw new Error(`${file}: the window is too short for ${cut.join(', ')}`);
}

/** The address to open, and the hosts the browser may reach from there. */
export function target(picture: Picture, base: string, capture: CaptureConfig): { url: string; allowed: CaptureConfig } {
  if (!picture.url) return { url: base, allowed: capture };
  if (!picture.ready) throw new Error(`${picture.file}: an entry with a url needs its ready text`);
  const allowed = { ...capture, allowedHosts: capture.proofHosts };
  return { url: assertAllowed(picture.url, allowed).href, allowed };
}

async function take(picture: Picture, base: string, config: PictureConfig, capture: CaptureConfig, out: string): Promise<void> {
  const { url, allowed } = target(picture, base, capture);
  const browser = await (picture.engine === 'webkit' ? webkit : chromium).launch();
  try {
    const context = await browser.newContext({
      ...(picture.device ? devices[picture.device] : {}),
      ...(picture.viewport ? { viewport: picture.viewport } : {}),
      ...(picture.scale ? { deviceScaleFactor: picture.scale } : {}),
    });
    await blockForeignHosts(context, allowed);
    const page = await context.newPage();
    await page.goto(url, { waitUntil: 'networkidle' });
    await (picture.ready ? page.getByText(picture.ready) : page.locator(config.card)).first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(config.settleMs);
    if (!picture.url) await checkClone(page, picture.file, config.card);
    else if (await asksToSignIn(page)) throw new Error(`${picture.file}: ${page.url()} asks to sign in`);
    const path = resolve(out, picture.file);
    mkdirSync(dirname(path), { recursive: true });
    await page.screenshot({ path, ...(picture.quality ? { type: 'jpeg', quality: picture.quality } : {}) });
    if (picture.marks) {
      const measured = { width: page.viewportSize()?.width, marks: await measure(page, picture.marks) };
      writeFileSync(path.replace(/\.\w+$/, '.json'), `${JSON.stringify(measured, null, 2)}\n`);
    }
    const { size } = statSync(path);
    if (picture.maxBytes && size > picture.maxBytes) throw new Error(`${picture.file}: ${size} bytes, limit ${picture.maxBytes}`);
    console.log(`pictures: ${picture.file} ${size} bytes`);
  } finally {
    await browser.close();
  }
}

async function main(argv: string[]): Promise<void> {
  const args = [...argv];
  const flag = (name: string, otherwise: string) => {
    const at = args.indexOf(name);
    return at === -1 ? otherwise : (args.splice(at, 2)[1] ?? otherwise);
  };
  const out = resolve(ROOT, flag('--out', '.'));
  const only = flag('--only', '');
  const config = read('pictures.json') as PictureConfig;
  const capture = read('config.json') as CaptureConfig;
  const base = assertAllowed(args[0] ?? siteBase(capture), capture).href;
  const chosen = config.pictures.filter((p) => p.file.startsWith(only));
  if (chosen.length === 0) throw new Error(`pictures: no entry starts with ${only}`);
  await Promise.all(chosen.map((p) => take(p, base, config, capture, out)));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((error: unknown) => {
    console.error((error as Error).message);
    process.exitCode = 1;
  });
}
