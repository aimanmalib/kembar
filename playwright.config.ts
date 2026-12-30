import { defineConfig, devices } from '@playwright/test';
import { gate } from './alat/gerbang/settings.ts';

const port = Number(process.env.E2E_PORT ?? 4173);

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: true,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['dot'], ['json', { outputFile: 'test-results/e2e.json' }]] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium-1440',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
    },
    {
      name: 'webkit-iphone13',
      use: { ...devices['iPhone 13'] },
    },
    {
      // A part of the suite only, counted apart (ADR 0072). The list is in alat/gerbang/config.json.
      name: gate.report.smoke.project,
      testMatch: gate.report.smoke.specs.map((file) => `**/${file}`),
      use: { ...devices['Desktop Firefox'], viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
    },
  ],
  webServer: {
    command: `npx vite preview --host 127.0.0.1 --port ${port} --strictPort`,
    url: `http://127.0.0.1:${port}`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
