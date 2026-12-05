import { expect, test } from '@playwright/test'
import {
  checkButton, editNumber, gui, openLesson, saveAndReload, screenshotIfRequested, selectPrediction,
  selectSprite, status, workspace,
} from './_fixtures/scratch-golden-edit'

const url = '/learn/scratch-lab/G3-U3-L04/golden'

test.describe('G3-U3-L04 小球反弹物理', () => {
  test.skip(!process.env.G3_GOLDEN_E2E, '需要真实 Scratch GUI：设置 G3_GOLDEN_E2E=1 与 SCRATCH_CREATE_GUI_URL')

  test('把下边界速度改成正数，判定、保存与刷新', async ({ page }) => {
    test.setTimeout(300_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await openLesson(page, url)
    await expect(page.getByText(/第 1 \/ 3 关/)).toBeVisible()
    await selectPrediction(page, /小球碰到下边界后/, '正数，向上弹回')

    await checkButton(page).click()
    await expect(status(page)).toContainText('小球还没有弹起来', { timeout: 30_000 })
    await expect(status(page)).toContainText('✗ 任务·小球来回弹跳', { timeout: 30_000 })
    await page.getByRole('button', { name: '收起指引' }).click()

    const frame = gui(page)
    const script = workspace(frame)
    await selectSprite(frame, '小球')
    const bottom = script.locator('.data_setvariableto').filter({ hasText: '速度y' }).filter({ hasText: '-2' }).last()
    await expect(bottom).toBeVisible()
    await editNumber(page, bottom, '-2', '2')

    await checkButton(page).click()
    await expect(status(page)).toContainText('✓ 任务·小球来回弹跳', { timeout: 30_000 })
    await expect(page.getByText(/第 2 \/ 3 关/)).toBeVisible()

    await saveAndReload(page, url)
    await selectSprite(gui(page), '小球')
    await expect(workspace(gui(page)).getByText('-2', { exact: true })).toHaveCount(0)
    await screenshotIfRequested(page, 'l04-edited')
  })
})
