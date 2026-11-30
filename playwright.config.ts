import { defineConfig, devices } from '@playwright/test';
import dotenv from 'dotenv';

// Local convenience only: load an uncommitted .env if present. Evaluator-supplied
// environment variables always win because dotenv never overrides existing values.
dotenv.config({ quiet: true } as dotenv.DotenvConfigOptions);

const baseURL = process.env.UI_BASE_URL || process.env.BASE_URL || 'http://127.0.0.1:5173';

export default defineConfig({
  testDir: './e2e',
  // Tests share one warehouse database, so run them serially for deterministic state.
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  forbidOnly: Boolean(process.env.CI),
  reporter: [
    ['list'],
    ['json', { outputFile: process.env.PLAYWRIGHT_JSON_OUTPUT_FILE || 'reports/playwright-results.json' }],
    ['html', { open: 'never', outputFolder: 'reports/html' }],
  ],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  // No webServer: the evaluator (or you) starts the UI and API before running tests.
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] }, grepInvert: /@mobile/ },
    { name: 'mobile-chromium', use: { ...devices['Pixel 7'] }, grep: /@mobile/ },
  ],
});
