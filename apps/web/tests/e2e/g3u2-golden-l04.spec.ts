import { expect, test } from '@playwright/test'
import {
  checkButton, editNumber, gui, openLesson, selectPrediction, saveAndReload, screenshotIfRequested,
  selectSprite, status, workspace,
} from './_fixtures/scratch-golden-edit'

const url = '/learn/scratch-lab/G3-U2-L04/golden'

test.describe('G3-U2-L04 制作移动平台', () => {
  test.skip(!process.env.G3_GOLDEN_E2E, '需要真实 Scratch GUI：设置 G3_GOLDEN_E2E=1 与 SCRATCH_CREATE_GUI_URL')

  test('把右边界速度改成负数，判定、保存与刷新', async ({ page }) => {
    test.setTimeout(300_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await openLesson(page, url)
    await expect(page.getByText(/第 1 \/ 3 关/)).toBeVisible()
    await selectPrediction(page, /石台走到右边以后/, '变成负数，往回走')

    await checkButton(page).click()
    await expect(status(page)).toContainText('平台还没有巡逻', { timeout: 30_000 })
    await expect(status(page)).toContainText('✗ 任务·石台左右巡逻', { timeout: 30_000 })
    await page.getByRole('button', { name: '收起指引' }).click()

    const frame = gui(page)
    const script = workspace(frame)
    await selectSprite(frame, '平台')
    const boundary = script.locator('[data-id="g3t12"]')
    await expect(boundary).toBeVisible()
    await editNumber(page, boundary, '2', '-2')

    await checkButton(page).click()
    await expect(status(page)).toContainText('✓ 任务·石台左右巡逻', { timeout: 30_000 })
    await expect(page.getByText(/第 2 \/ 3 关/)).toBeVisible()

    await saveAndReload(page, url)
    await selectSprite(gui(page), '平台')
    await expect(workspace(gui(page)).getByText('-2', { exact: true })).toBeVisible()
    await screenshotIfRequested(page, 'l04-edited')
  })
})
