import { expect, test } from '@playwright/test'
import { checkButton, gui, openLesson, selectPrediction, screenshotIfRequested, status } from './_fixtures/scratch-golden-edit'

const lessons = [
  { id: 'L01', failure: '昼夜温度还没有模拟出来', label: /时间从 0 变到 24 后归零/, option: '永远不成立，太阳不落山' },
  { id: 'L02', failure: '雨滴还没有落到地面', label: /雨滴从 y=160 出生/, option: '每帧减少 8' },
  { id: 'L03', failure: '概率实验还没完成', label: /骰子有六面/, option: '1 到 6' },
  { id: 'L04', failure: '小球还没有弹起来', label: /小球碰到下边界后/, option: '正数，向上弹回' },
  { id: 'L05', failure: '食物链还没有稳定', label: /狐狸繁殖的门槛/, option: '3 只' },
  { id: 'L06', failure: '互动展板还没讲对', label: /按 3 时，当前展区/, option: '骰子' },
]
const viewports = [
  { name: '1440x900', width: 1440, height: 900 },
  { name: '1366x768', width: 1366, height: 768 },
  { name: '768x1024', width: 768, height: 1024 },
  { name: '375x812', width: 375, height: 812 },
]

test.describe('G3-U3 四断点布局与真实判定', () => {
  test.skip(!process.env.G3_GOLDEN_E2E, '需要真实 Scratch GUI：设置 G3_GOLDEN_E2E=1 与 SCRATCH_CREATE_GUI_URL')

  for (const lesson of lessons) {
    test(`${lesson.id} 在四种屏幕宽度下加载编辑器并真实判定`, async ({ page }) => {
      test.setTimeout(300_000)
      for (const viewport of viewports) {
        await page.setViewportSize({ width: viewport.width, height: viewport.height })
        await openLesson(page, `/learn/scratch-lab/G3-U3-${lesson.id}/golden`)
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
        expect(overflow, `${lesson.id} ${viewport.name} 不应横向溢出`).toBeLessThanOrEqual(1)

        await selectPrediction(page, lesson.label, lesson.option)
        await checkButton(page).click()
        await expect(status(page)).toContainText(lesson.failure, { timeout: 45_000 })
        await expect(gui(page).locator('svg.blocklySvg').first()).toBeVisible({ timeout: 45_000 })
        await screenshotIfRequested(page, `${lesson.id}-${viewport.name}`)
      }
    })
  }
})
