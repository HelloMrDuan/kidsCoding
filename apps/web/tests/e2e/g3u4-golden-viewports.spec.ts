import { expect, test } from '@playwright/test'
import { checkButton, gui, openLesson, selectPrediction, screenshotIfRequested, status } from './_fixtures/scratch-golden-edit'

const lessons = [
  { id: 'L01', failure: '点子转盘还没转全', label: /点子库有 4 个点子/, option: '1 到 4' },
  { id: 'L02', failure: '角色和世界还没搭好', label: /森林营地里的主角/, option: '探险小猫' },
  { id: 'L03', failure: '试玩版还没通关', label: /通关判断写成“分数 = 0”/, option: '开局就宣布成功' },
  { id: 'L04', failure: '反馈墙还没收齐', label: /第三位测试员复制了第二位的话/, option: '两条一样的反馈' },
  { id: 'L05', failure: '难度曲线还没做出来', label: /分数增加后速度一直停在 1/, option: '速度没有乘上分数' },
  { id: 'L06', failure: '发布会还没准备好', label: /开场白说“我的游戏：未命名”/, option: '设置游戏名的那块文字' },
]
const viewports = [
  { name: '1440x900', width: 1440, height: 900 },
  { name: '1366x768', width: 1366, height: 768 },
  { name: '768x1024', width: 768, height: 1024 },
  { name: '375x812', width: 375, height: 812 },
]

test.describe('G3-U4 四断点布局与真实判定', () => {
  test.skip(!process.env.G3_GOLDEN_E2E, '需要真实 Scratch GUI：设置 G3_GOLDEN_E2E=1 与 SCRATCH_CREATE_GUI_URL')

  for (const lesson of lessons) {
    test(`${lesson.id} 在四种屏幕宽度下加载编辑器并真实判定`, async ({ page }) => {
      test.setTimeout(300_000)
      for (const viewport of viewports) {
        await page.setViewportSize({ width: viewport.width, height: viewport.height })
        await openLesson(page, `/learn/scratch-lab/G3-U4-${lesson.id}/golden`)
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
