#!/usr/bin/env node
// Capture OUR clone for every parity item / viewport / state (ADR 0004).
// Usage: node alat/tangkap/cli.ts [base-url] [--only V01,V02] [--out laporan/kita] [--doc alat/pariti/latihan.json] [--steps FILE]
//        … --repo <folder> --doc <checklist> captures another clone of ours: the one named in its deploy/site.env (ADR 0055).
// --steps = JSON with the routes and state steps per item, in the shape of config.json "items".
// Desktop = Chromium at the parity desktop viewport; mobile = WebKit iPhone 13.
// Requests to any host outside the allowlist are aborted inside the browser too.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, devices, webkit } from '@playwright/test';
import type { Browser, BrowserContext } from '@playwright/test';
import { loadConfig, loadDoc } from '../pariti/io.ts';
import { takeDoc, takeFlag, takeRepo } from '../repo.ts';
import { assertAllowed, captureFor, planShots } from './plan.ts';
import type { CaptureConfig, Shot } from './plan.ts';
import { blockForeignHosts, runStep } from './steps.ts';


async function main(argv: string[]): Promise<number> {
  const args = [...argv];
  const only = takeFlag(args, '--only')?.split(',');
  let config: CaptureConfig;
  let outDir: string;
  let docPath: string;
  let base: string;
  try {
    const root = takeRepo(args);
    config = captureFor(root);
    const steps = takeFlag(args, '--steps');
    if (steps) config.items = JSON.parse(readFileSync(resolve(root, steps), 'utf8')) as CaptureConfig['items'];
    outDir = resolve(root, takeFlag(args, '--out') ?? config.outDir);
    docPath = takeDoc(args, root);
    base = args[0] ?? config.defaultBase;
    assertAllowed(base, config);
  } catch (error) {
    console.error((error as Error).message);
    return 2;
  }
  const parity = loadConfig();
  const { doc, errors } = loadDoc(docPath, parity);
  if (!doc) {
    for (const e of errors) console.error(e);
    return 1;
  }
  const shots = planShots(doc, parity, config, base).filter((s) => !only || only.includes(s.id));
  mkdirSync(outDir, { recursive: true });

  const browsers: Record<string, Browser> = {};
  const done: Shot[] = [];
  try {
    for (const viewport of new Set(shots.map((s) => s.viewport))) {
      const spec = config.browsers[viewport];
      const size = parity.viewports[viewport];
      if (!spec || !size) throw new Error(`tangkap: no browser/viewport for ${viewport}`);
      const browser = (browsers[spec.engine] ??= await (spec.engine === 'webkit' ? webkit : chromium).launch());
      const options = spec.device
        ? { ...devices[spec.device] }
        : { viewport: { width: size.width, height: size.height }, deviceScaleFactor: size.dpr };
      const context: BrowserContext = await browser.newContext(options);
      await blockForeignHosts(context, config);
      for (const shot of shots.filter((s) => s.viewport === viewport)) {
        if (shot.skip) continue;
        const page = await context.newPage();
        await page.goto(shot.url, { waitUntil: 'networkidle' });
        for (const step of shot.steps) await runStep(page, step);
        await page.waitForTimeout(config.settleMs);
        await page.screenshot({ path: join(outDir, shot.file), fullPage: false });
        await page.close();
        done.push(shot);
      }
      await context.close();
    }
  } finally {
    for (const browser of Object.values(browsers)) await browser.close();
  }

  const skipped = shots.filter((s) => s.skip);
  writeFileSync(
    join(outDir, 'index.json'),
    `${JSON.stringify({ base, dijana: new Date().toISOString(), shots: done.map((s) => s.file), skipped }, null, 2)}\n`,
  );
  console.log(`tangkap: ${done.length} captured, ${skipped.length} skipped (no steps yet) -> ${outDir}`);
  return 0;
}

main(process.argv.slice(2)).then(
  (code) => {
    process.exitCode = code;
  },
  (error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  },
);
