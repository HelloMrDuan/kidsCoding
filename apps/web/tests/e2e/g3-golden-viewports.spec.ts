import { mkdir } from 'node:fs/promises'
import { expect, test } from '@playwright/test'

const lessons = [
  { id: 'L01', failure: '还差一点' },
  { id: 'L03', failure: '背包还没有达到本步要求' },
  { id: 'L04', failure: '状态还没有完全驱动' },
  { id: 'L05', failure: '编队还有问题' },
  { id: 'L06', failure: '开火还没有完成' },
]
const viewports = [
  { name: '1440x900', width: 1440, height: 900 },
  { name: '1366x768', width: 1366, height: 768 },
  { name: '768x1024', width: 768, height: 1024 },
  { name: '375x812', width: 375, height: 812 },
]

test.describe('G3-U1 四断点布局与真实判定', () => {
  test.skip(!process.env.G3_GOLDEN_E2E, '需要真实 Scratch GUI：设置 G3_GOLDEN_E2E=1 与 SCRATCH_CREATE_GUI_URL')

  for (const lesson of lessons) {
    test(`${lesson.id} 在四种屏幕宽度下加载编辑器并真实判定`, async ({ page }) => {
      test.setTimeout(240_000)
      for (const viewport of viewports) {
        await page.setViewportSize({ width: viewport.width, height: viewport.height })
        await page.goto(`/learn/scratch-lab/G3-U1-${lesson.id}/golden`)
        const check = page.getByRole('button', { name: '检查任务' })
        await expect(check).toBeEnabled({ timeout: 45_000 })
        await expect(page.frameLocator('iframe[title="Scratch 完整课程编辑器"]').locator('svg.blocklySvg').first()).toBeVisible({ timeout: 45_000 })

        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
        expect(overflow, `${lesson.id} ${viewport.name} 不应横向溢出`).toBeLessThanOrEqual(1)

        await check.click()
        await expect(page.getByRole('status')).toContainText(lesson.failure, { timeout: 45_000 })

        if (process.env.GOLDEN_EVIDENCE_DIR) {
          await mkdir(process.env.GOLDEN_EVIDENCE_DIR, { recursive: true })
          await page.screenshot({ path: `${process.env.GOLDEN_EVIDENCE_DIR}/${lesson.id}-${viewport.name}.png`, fullPage: true })
        }
      }
    })
  }
})
