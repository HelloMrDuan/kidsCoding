import { defineConfig } from '@playwright/test'

// OPS-064 共享故事练习：真实 Chrome + 已启动的 G1 工作区 dev server。
// 先启动 apps/web 的 next dev（默认 3503），CI 接线由仓库统一流程处理。
// PRACTICE_E2E_BASE 可指向其他同构环境。
export default defineConfig({
  testDir: './tests/e2e',
  testMatch: ['ops-064-post-practice-g1.spec.ts', 'ops-064-g1-story-shared.spec.ts'],
  timeout: 240_000,
  expect: { timeout: 20_000 },
  workers: 1,
  fullyParallel: false,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'test-results/practice-g1-report' }]],
  outputDir: 'test-results/practice-g1',
  use: {
    baseURL: process.env.PRACTICE_E2E_BASE ?? 'http://127.0.0.1:3503',
    channel: 'chrome',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'desktop',
      use: { viewport: { width: 1440, height: 900 }, channel: 'chrome' },
    },
  ],
})
