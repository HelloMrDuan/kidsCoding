import { defineConfig } from '@playwright/test'

// G2-U4 六节课专用：真实 Chrome + 已准备好的 Scratch GUI 宿主。
// 服务器需先启动（CI 接线由主 Muse 统一处理）：
//   node apps/scratch-host/serve.mjs        # SCRATCH_PARENT_ORIGIN=http://127.0.0.1:3120
//   npm run start -- --hostname 127.0.0.1 --port 3120
// 环境变量 KC_G2_U4_ORIGIN 可指向其他同构环境。
const desktop = { viewport: { width: 1440, height: 900 }, channel: 'chrome' as const }
const tablet = { viewport: { width: 834, height: 1112 }, channel: 'chrome' as const }
const mobile = { viewport: { width: 390, height: 844 }, channel: 'chrome' as const }

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 300_000,
  expect: { timeout: 20_000 },
  workers: 1,
  fullyParallel: false,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'test-results/g2-u4-report' }]],
  outputDir: 'test-results/g2-u4',
  use: {
    baseURL: process.env.KC_G2_U4_ORIGIN ?? 'http://127.0.0.1:3120',
    channel: 'chrome',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'desktop',
      use: desktop,
      testMatch: ['g2-u4-course.spec.ts', 'g2-u4-viewport.spec.ts'],
    },
    {
      name: 'tablet',
      use: tablet,
      testMatch: ['g2-u4-viewport.spec.ts'],
    },
    {
      name: 'mobile',
      use: mobile,
      testMatch: ['g2-u4-viewport.spec.ts'],
    },
  ],
})
