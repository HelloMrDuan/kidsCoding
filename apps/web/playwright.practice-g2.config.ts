import { defineConfig } from '@playwright/test'

/** OPS-065 G2 课后练习：真实 Chrome + 真实 Scratch VM，跑在已启动的 3502 dev server 上。 */
export default defineConfig({
  testDir: './tests/e2e',
  testMatch: [
    'ops-065-post-practice-g2.spec.ts',
    'ops-065-g2-u3-workspace-practice.spec.ts',
    'ops-065-g2-u4-gui-practice.spec.ts',
    'ops-088-g2-golden-practice.spec.ts',
    'ops-088-g2-golden-commit-boundary.spec.ts',
    'ops-088-g2-golden-legacy-practice.spec.ts',
  ],
  outputDir: 'test-results/ops-065',
  fullyParallel: false,
  workers: 1,
  timeout: 240_000,
  use: {
    baseURL: process.env.PRACTICE_E2E_BASE ?? 'http://127.0.0.1:3502',
    channel: 'chrome',
    headless: true,
  },
  projects: [{ name: 'desktop', use: { viewport: { width: 1440, height: 900 } } }],
})
