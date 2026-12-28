#!/usr/bin/env node
// Photographs a page for the visual drill (ADR 0050): two stills and one movement,
// as PNG files only. The same command takes the reference and the rebuild, so both
// sides are drawn by the same browser with the same fonts.
// Usage: node alat/latihan-visual/rakam.ts <out-folder> [--origin URL] [--profile DIR] [--raw DIR]
// It clicks by position and never asks the page for its structure or its styles.

import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import type { BrowserContext } from '@playwright/test';
import { PNG } from 'pngjs';
import { measureMotion } from '../sebelah/measure.ts';
import type { MeasureConfig } from '../sebelah/measure.ts';
import { assertLocal, atFullSpeed, joinFrames, middleTake, resample } from './bingkai.ts';
import type { StripNote, TimedFrame } from './bingkai.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const LIMITS = (JSON.parse(readFileSync(join(HERE, '../sebelah/config.json'), 'utf8')) as { measure: MeasureConfig }).measure;

interface Still { file: string; width: number; height: number }
interface Motion {
  folder: string; strip: string; width: number; height: number;
  click: { x: number; y: number };
  beforeMs: number; afterMs: number; framesPerSecond: number; slowdown: number; minPaintedFrames: number; takes: number;
}
interface DrillConfig { origin: string; locale: string; settleMs: number; stills: Still[]; motion: Motion }

async function still(context: BrowserContext, url: string, shot: Still, config: DrillConfig, out: string): Promise<void> {
  const page = await context.newPage();
  await page.setViewportSize({ width: shot.width, height: shot.height });
  await page.goto(url);
  await page.waitForTimeout(config.settleMs);
  await page.screenshot({ path: join(out, shot.file) });
  await page.close();
}

/**
 * Screen frames as the browser paints them, each with the moment it was painted.
 * Saving a PNG takes longer than a frame lasts, so the browser plays every animation
 * slower (as its own animation panel can) and the moments are scaled back.
 */
async function record(context: BrowserContext, url: string, motion: Motion, config: DrillConfig): Promise<{ frames: TimedFrame[]; clicked: number }> {
  const page = await context.newPage();
  await page.setViewportSize({ width: motion.width, height: motion.height });
  await page.goto(url);
  await page.waitForTimeout(config.settleMs);
  const cdp = await context.newCDPSession(page);
  const frames: TimedFrame[] = [];
  cdp.on('Page.screencastFrame', (event) => {
    frames.push({ at: (event.metadata.timestamp ?? 0) * 1000, png: Buffer.from(event.data, 'base64') });
    void cdp.send('Page.screencastFrameAck', { sessionId: event.sessionId });
  });
  await cdp.send('Animation.enable');
  await cdp.send('Animation.setPlaybackRate', { playbackRate: 1 / motion.slowdown });
  await cdp.send('Page.startScreencast', { format: 'png', everyNthFrame: 1 });
  await page.waitForTimeout(motion.beforeMs * 5);
  const clicked = Date.now();
  await page.mouse.click(motion.click.x, motion.click.y);
  await page.waitForTimeout(motion.afterMs * motion.slowdown);
  await cdp.send('Page.stopScreencast');
  await page.close();
  return { frames: atFullSpeed(frames, clicked, motion.slowdown), clicked };
}

/** Records the movement once and times it with the limits of the side-by-side tool. */
async function take(context: BrowserContext, url: string, config: DrillConfig, n: number, raw?: string): Promise<{ n: number; milliseconds: number; even: PNG[] }> {
  const { motion } = config;
  const { frames, clicked } = await record(context, url, motion, config);
  const start = clicked - motion.beforeMs;
  if (raw) {
    const folder = join(raw, String(n));
    mkdirSync(folder, { recursive: true });
    frames.forEach((f, i) => writeFileSync(join(folder, `${String(i).padStart(3, '0')}-${Math.round(f.at - start)}ms.png`), f.png));
  }
  const painted = frames.filter((f) => f.at > clicked).length;
  if (painted < motion.minPaintedFrames) {
    throw new Error(`rakam: take ${n} painted ${painted} frames and ${motion.minPaintedFrames} are needed; run it again on a quieter machine`);
  }
  const even = resample(frames, start, motion.beforeMs + motion.afterMs, motion.framesPerSecond).map((png) => PNG.sync.read(png));
  const { milliseconds, cutOff } = measureMotion(even, motion.framesPerSecond, LIMITS, `take ${n}`);
  console.log(`rakam: take ${n}, ${painted} frames painted, ${milliseconds} ms${cutOff ? ' (cut off)' : ''}`);
  if (cutOff) throw new Error(`rakam: take ${n} starts or ends inside the movement`);
  return { n, milliseconds, even };
}

function flag(args: string[], name: string): string | undefined {
  const at = args.indexOf(name);
  return at === -1 ? undefined : args.splice(at, 2)[1];
}

export async function main(argv: string[]): Promise<number> {
  const args = [...argv];
  const config = JSON.parse(readFileSync(join(HERE, 'config.json'), 'utf8')) as DrillConfig;
  const origin = flag(args, '--origin') ?? config.origin;
  const profile = flag(args, '--profile') ?? '';
  const raw = flag(args, '--raw');
  if (!args[0]) {
    console.error('usage: node alat/latihan-visual/rakam.ts <out-folder> [--origin URL] [--profile DIR] [--raw DIR]');
    return 2;
  }
  assertLocal(origin);
  const out = resolve(args[0]);
  const { motion } = config;
  const moving = join(out, motion.folder);
  mkdirSync(moving, { recursive: true });
  const context = await chromium.launchPersistentContext(profile, { locale: config.locale });
  try {
    await Promise.all(config.stills.map((s) => still(context, origin, s, config, out)));
    const takes = [];
    // One at a time: another page drawing at the same moment would drop frames.
    for (let n = 1; n <= motion.takes; n++) takes.push(await take(context, origin, config, n, raw));
    const kept = middleTake(takes);
    console.log(`rakam: kept take ${kept.n}`);
    for (const old of readdirSync(moving)) if (/^\d+\.png$/.test(old)) rmSync(join(moving, old));
    const { strip, shownFor } = joinFrames(kept.even);
    const picture = new PNG({ width: strip.width, height: strip.height });
    picture.data = Buffer.from(strip.data);
    writeFileSync(join(moving, motion.strip), PNG.sync.write(picture, { colorType: 2 }));
    const note: StripNote = { framesPerSecond: motion.framesPerSecond, shownFor };
    writeFileSync(join(moving, 'frames.json'), `${JSON.stringify(note)}\n`);
    return 0;
  } finally {
    await context.close();
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).then((code) => { process.exitCode = code; }, (error: Error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
