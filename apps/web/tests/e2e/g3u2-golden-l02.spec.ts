import { expect, test } from '@playwright/test'
import {
  checkButton, gui, openLesson, selectPrediction, pickDropdown, saveAndReload, screenshotIfRequested,
  selectStage, status, workspace,
} from './_fixtures/scratch-golden-edit'

const url = '/learn/scratch-lab/G3-U2-L02/golden'

test.describe('G3-U2-L02 多背景切换', () => {
  test.skip(!process.env.G3_GOLDEN_E2E, '需要真实 Scratch GUI：设置 G3_GOLDEN_E2E=1 与 SCRATCH_CREATE_GUI_URL')

  test('修正三个接收广播的背景，判定、保存与刷新', async ({ page }) => {
    test.setTimeout(300_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await openLesson(page, url)
    await expect(page.getByText(/第 1 \/ 3 关/)).toBeVisible()
    await selectPrediction(page, /出发.*广播应该把舞台切到哪张背景/, '塔楼')

    await checkButton(page).click()
    await expect(status(page)).toContainText('场景还没有对上', { timeout: 30_000 })
    await expect(status(page)).toContainText('✗ 任务·三个广播切对背景', { timeout: 30_000 })
    await page.getByRole('button', { name: '收起指引' }).click()

    const frame = gui(page)
    const script = workspace(frame)
    await selectStage(frame)
    await expect(script.locator('[data-id="g3stag5"]')).toBeVisible()

    await pickDropdown(frame, script.locator('[data-id="g3stag5"]'), '塔楼')
    await pickDropdown(frame, script.locator('[data-id="g3stag8"]'), '地牢')
    await pickDropdown(frame, script.locator('[data-id="g3stag11"]'), '胜利庭院')

    await checkButton(page).click()
    await expect(status(page)).toContainText('✓ 任务·三个广播切对背景', { timeout: 30_000 })
    await expect(page.getByText(/第 2 \/ 3 关/)).toBeVisible()

    await saveAndReload(page, url)
    await selectStage(gui(page))
    await expect(workspace(gui(page)).getByText('塔楼', { exact: true })).toBeVisible()
    await expect(workspace(gui(page)).getByText('地牢', { exact: true })).toBeVisible()
    await expect(workspace(gui(page)).getByText('胜利庭院', { exact: true })).toBeVisible()
    await screenshotIfRequested(page, 'l02-edited')
  })
})
