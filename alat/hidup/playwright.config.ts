// Runs the browser tests that matter after a deploy against the deployed site,
// in both engines (ADR 0045):  npm run hidup            the live site
//                              HIDUP_URL=… npm run hidup  another host on the list
import { defineConfig } from '@playwright/test';
import base from '../../playwright.config.ts';
import { gate } from '../gerbang/settings.ts';
import { siteUrl } from './address.ts';
import settings from './config.json' with { type: 'json' };

export default defineConfig({
  testDir: '../..',
  testMatch: settings.specs.map((s) => `**/${s}`),
  testIgnore: ['**/node_modules/**', '**/dalaman/**'],
  grepInvert: new RegExp(settings.leaveOut),
  outputDir: '../../test-results/hidup',
  forbidOnly: true,
  fullyParallel: true,
  retries: 0,
  workers: settings.workers,
  timeout: settings.testTimeoutMs,
  expect: { timeout: settings.expectTimeoutMs },
  reporter: 'list',
  use: { ...base.use, baseURL: siteUrl(process.env.HIDUP_URL, settings) },
  // The smoke project has a list of its own, which would replace the one above.
  projects: base.projects?.filter((p) => gate.report.projects.includes(p.name ?? '')),
});
