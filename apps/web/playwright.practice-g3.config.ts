import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests/e2e',
  testMatch: ['ops-066-post-practice-g3.spec.ts'],
  timeout: 300_000,
  expect: { timeout: 15_000 },
  workers: 1,
  fullyParallel: false,
  reporter: [['list']],
  outputDir: 'test-results/ops-066',
  use: {
    baseURL: process.env.G3_PRACTICE_E2E_BASE ?? 'http://127.0.0.1:3503',
    channel: 'chrome',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
})
