#!/usr/bin/env node
// Records the 55–60 s walkthrough of OUR clone (PRD K17) and writes captions.
// Usage: node alat/video/cli.ts [base-url] [--out laporan/video] [--config alat/video/config.json] [--rancang]
//   --rancang  plan only: validate, write captions + pakej drafts, no browser.
// Output: <phase>.webm per recorded phase, marks.json (where each scene starts in
// it), gif.sh when the config has a "gif" block, sari.srt, sari.vtt, skrip-draf.json + filem-draf.json (input for `pakej video`). Our clone only (K6).

import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, devices, webkit } from '@playwright/test';
import { assertAllowed } from '../tangkap/plan.ts';
import type { CaptureConfig } from '../tangkap/plan.ts';
import { blockForeignHosts } from '../tangkap/steps.ts';
import { act, showPointer } from './act.ts';
import type { Mark } from './film.ts';
import { gifCommand } from './gif.ts';
import { timeline, validateVideo } from './plan.ts';
import type { PhaseConfig, TimedScene, VideoConfig } from './plan.ts';
import { toPakejDraft, toSrt, toVtt } from './sari.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..', '..');

function flag(args: string[], name: string): string | undefined {
  const at = args.indexOf(name);
  if (at === -1) return undefined;
  const [, value] = args.splice(at, 2);
  return value;
}

const json = (v: unknown) => `${JSON.stringify(v, null, 2)}\n`;

export function writeCaptions(outDir: string, scenes: TimedScene[]): void {
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'sari.srt'), toSrt(scenes));
  writeFileSync(join(outDir, 'sari.vtt'), toVtt(scenes));
  const draft = toPakejDraft(scenes);
  writeFileSync(join(outDir, 'skrip-draf.json'), json(draft.skrip));
  writeFileSync(join(outDir, 'filem-draf.json'), json(draft.filem));
}

async function recordPhase(name: string, phase: PhaseConfig, config: VideoConfig, capture: CaptureConfig, own: TimedScene[], outDir: string): Promise<Mark[]> {
  const browser = await (phase.engine === 'webkit' ? webkit : chromium).launch();
  try {
    const touch = phase.device !== undefined;
    const context = await browser.newContext({
      ...(phase.device ? devices[phase.device] : {}),
      viewport: phase.viewport,
      ...(phase.deviceScaleFactor ? { deviceScaleFactor: phase.deviceScaleFactor } : {}),
      recordVideo: { dir: outDir, size: phase.size ?? phase.viewport },
    });
    await blockForeignHosts(context, capture);
    await showPointer(context, touch, config.act.touchColour);
    const page = await context.newPage();
    const zero = Date.now();
    const file = `${name}.webm`;
    const marks: Mark[] = [];
    const late: string[] = []; // every overrun is reported, not only the first
    let current = '';
    for (const scene of own) {
      if (scene.url !== current) await page.goto(scene.url, { waitUntil: 'networkidle' });
      current = scene.url;
      const began = Date.now();
      for (const [n, step] of scene.steps.entries()) {
        await act(page, step, config.act, touch).catch((e: unknown) => {
          throw new Error(`video: scene ${scene.id}, step ${n + 1} (${JSON.stringify(step)}): ${(e as Error).message}`);
        });
      }
      const left = scene.seconds * 1000 - (Date.now() - began);
      console.log(`video: ${scene.id} has ${(left / 1000).toFixed(1)} s to spare`);
      await page.waitForTimeout(Math.max(0, left));
      if (left < 0) late.push(`${scene.id} ran ${(-left / 1000).toFixed(1)} s over its ${scene.seconds} s`);
      marks.push({ id: scene.id, file, start: (began - zero) / 1000, seconds: scene.seconds });
    }
    const video = page.video();
    await context.close();
    if (video) renameSync(await video.path(), join(outDir, file));
    if (late.length > 0) throw new Error(`video: ${late.join('; ')}`);
    return marks;
  } finally {
    await browser.close();
  }
}

/** Phases do not depend on each other, so they are recorded side by side. */
async function record(config: VideoConfig, capture: CaptureConfig, scenes: TimedScene[], outDir: string): Promise<Mark[]> {
  const jobs = Object.entries(config.phases)
    .filter(([name, p]) => p.engine !== 'none' && scenes.some((s) => s.phase === name))
    .map(([name, p]) => recordPhase(name, p, config, capture, scenes.filter((s) => s.phase === name), outDir));
  return (await Promise.all(jobs)).flat();
}

async function main(argv: string[]): Promise<number> {
  const args = [...argv];
  const planOnly = args.includes('--rancang');
  if (planOnly) args.splice(args.indexOf('--rancang'), 1);
  const config = JSON.parse(readFileSync(resolve(ROOT, flag(args, '--config') ?? join(HERE, 'config.json')), 'utf8')) as VideoConfig;
  const capture = JSON.parse(readFileSync(join(ROOT, 'alat/tangkap/config.json'), 'utf8')) as CaptureConfig;
  const outDir = resolve(ROOT, flag(args, '--out') ?? config.outDir);
  const base = args[0] ?? capture.defaultBase;
  const errors = validateVideo(config);
  if (errors.length > 0) {
    for (const e of errors) console.error(`video: ${e}`);
    return 1;
  }
  let scenes: TimedScene[];
  try {
    assertAllowed(base, capture);
    scenes = timeline(config, base, capture);
  } catch (error) {
    console.error((error as Error).message);
    return 2;
  }
  writeCaptions(outDir, scenes);
  if (planOnly) {
    console.log(`video: plan ok, ${scenes.length} scenes, ${scenes.at(-1)?.end ?? 0} s -> captions in ${outDir}`);
    return 0;
  }
  const marks = await record(config, capture, scenes, outDir);
  writeFileSync(join(outDir, 'marks.json'), json(marks));
  if (config.gif) writeFileSync(join(outDir, 'gif.sh'), `#!/bin/sh\n${gifCommand(config.gif, marks)}\n`);
  console.log(`video: recorded ${marks.length} scene(s) of ${scenes.length}, film ${scenes.at(-1)?.end ?? 0} s -> ${outDir}`);
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).then(
    (code) => {
      process.exitCode = code;
    },
    (error: unknown) => {
      console.error(error);
      process.exitCode = 1;
    },
  );
}
