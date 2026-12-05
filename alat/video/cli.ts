#!/usr/bin/env node
// Records the 55–60 s walkthrough of OUR clone (PRD K17) and writes captions.
// Usage: node alat/video/cli.ts [base-url] [--out laporan/video] [--config alat/video/config.json] [--rancang]
//   --rancang  plan only: validate, write captions + pakej drafts, no browser.
// Output: <phase>.webm per phase (desktop first, then mobile), sari.srt, sari.vtt,
// skrip-draf.json + filem-draf.json (input for `pakej video`). Our clone only (K6).

import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, devices, webkit } from '@playwright/test';
import type { Browser } from '@playwright/test';
import { assertAllowed } from '../tangkap/plan.ts';
import type { CaptureConfig } from '../tangkap/plan.ts';
import { blockForeignHosts, runStep } from '../tangkap/steps.ts';
import { timeline, validateVideo } from './plan.ts';
import type { TimedScene, VideoConfig } from './plan.ts';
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

async function record(config: VideoConfig, capture: CaptureConfig, scenes: TimedScene[], outDir: string): Promise<string[]> {
  const browsers: Partial<Record<'chromium' | 'webkit', Browser>> = {};
  const files: string[] = [];
  try {
    for (const [name, phase] of Object.entries(config.phases)) {
      const own = scenes.filter((s) => s.phase === name);
      if (own.length === 0) continue;
      const browser = (browsers[phase.engine] ??= await (phase.engine === 'webkit' ? webkit : chromium).launch());
      const base = phase.device ? { ...devices[phase.device] } : {};
      const context = await browser.newContext({
        ...base,
        viewport: phase.viewport,
        ...(phase.deviceScaleFactor ? { deviceScaleFactor: phase.deviceScaleFactor } : {}),
        recordVideo: { dir: outDir, size: phase.viewport },
      });
      await blockForeignHosts(context, capture);
      const page = await context.newPage();
      let current = '';
      for (const scene of own) {
        const began = Date.now();
        if (scene.url !== current) await page.goto(scene.url, { waitUntil: 'networkidle' });
        current = scene.url;
        for (const step of scene.steps) await runStep(page, step);
        await page.waitForTimeout(Math.max(0, scene.seconds * 1000 - (Date.now() - began)));
      }
      const video = page.video();
      await context.close();
      if (video) {
        const target = join(outDir, `${name}.webm`);
        renameSync(await video.path(), target);
        files.push(target);
      }
    }
  } finally {
    for (const b of Object.values(browsers)) await b?.close();
  }
  return files;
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
  const files = await record(config, capture, scenes, outDir);
  console.log(`video: recorded ${files.length} phase file(s), ${scenes.at(-1)?.end ?? 0} s -> ${outDir}`);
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
