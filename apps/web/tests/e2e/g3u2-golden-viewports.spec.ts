import { expect, test } from '@playwright/test'
import { checkButton, gui, openLesson, selectPrediction, screenshotIfRequested, status } from './_fixtures/scratch-golden-edit'

const lessons = [
  { id: 'L01', failure: '入口还没有打通', label: /按下空格后/, option: '应该同时变化，才叫入口打通' },
  { id: 'L02', failure: '场景还没有对上', label: /出发.*广播应该把舞台切到哪张背景/, option: '塔楼' },
  { id: 'L03', failure: '背包还没有达到本步要求', label: /背包列表应该有哪几项/, option: '钥匙1、钥匙2、钥匙3' },
  { id: 'L04', failure: '平台还没有巡逻', label: /石台走到右边以后/, option: '变成负数，往回走' },
  { id: 'L05', failure: '受伤还没有冷却', label: /如果不给冷却赋值/, option: '每帧都扣血，很快归零' },
  { id: 'L06', failure: '城堡冒险还没有完成', label: /两把钥匙时门应该打开吗/, option: '不应该，必须集齐三把' },
]
const viewports = [
  { name: '1440x900', width: 1440, height: 900 },
  { name: '1366x768', width: 1366, height: 768 },
  { name: '768x1024', width: 768, height: 1024 },
  { name: '375x812', width: 375, height: 812 },
]

test.describe('G3-U2 四断点布局与真实判定', () => {
  test.skip(!process.env.G3_GOLDEN_E2E, '需要真实 Scratch GUI：设置 G3_GOLDEN_E2E=1 与 SCRATCH_CREATE_GUI_URL')

  for (const lesson of lessons) {
    test(`${lesson.id} 在四种屏幕宽度下加载编辑器并真实判定`, async ({ page }) => {
      test.setTimeout(300_000)
      for (const viewport of viewports) {
        await page.setViewportSize({ width: viewport.width, height: viewport.height })
        await openLesson(page, `/learn/scratch-lab/G3-U2-${lesson.id}/golden`)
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
