// Runs the browser tests that matter after a deploy against the deployed site,
// in both engines (ADR 0045):  npm run hidup            the live site
//                              HIDUP_URL=… npm run hidup  another host on the list
import { defineConfig } from '@playwright/test';
import base from '../../playwright.config.ts';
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
  projects: base.projects,
});
