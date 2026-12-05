import { expect, test } from '@playwright/test'
import {
  checkButton, editNumber, gui, openLesson, saveAndReload, screenshotIfRequested, selectPrediction,
  selectSprite, status, workspace,
} from './_fixtures/scratch-golden-edit'

const url = '/learn/scratch-lab/G3-U4-L01/golden'

test.describe('G3-U4-L01 提出自己的游戏点子', () => {
  test.skip(!process.env.G3_GOLDEN_E2E, '需要真实 Scratch GUI：设置 G3_GOLDEN_E2E=1 与 SCRATCH_CREATE_GUI_URL')

  test('把随机上界从 3 改成 4，判定、保存与刷新', async ({ page }) => {
    test.setTimeout(300_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await openLesson(page, url)
    await expect(page.getByText(/第 1 \/ 3 关/)).toBeVisible()
    await selectPrediction(page, /点子库有 4 个点子/, '1 到 4')

    await checkButton(page).click()
    await expect(status(page)).toContainText('点子转盘还没转全', { timeout: 30_000 })
    await expect(status(page)).toContainText('✗ 任务·四个点子都能抽到', { timeout: 30_000 })
    await page.getByRole('button', { name: '收起指引' }).click()

    const frame = gui(page)
    const script = workspace(frame)
    await selectSprite(frame, '点子灯')
    const randomBlock = script.locator('.operator_random').last()
    await expect(randomBlock).toBeVisible()
    await editNumber(page, randomBlock, '3', '4')

    await checkButton(page).click()
    await expect(status(page)).toContainText('✓ 任务·四个点子都能抽到', { timeout: 30_000 })
    await expect(page.getByText(/第 2 \/ 3 关/)).toBeVisible()

    await saveAndReload(page, url)
    await selectSprite(gui(page), '点子灯')
    await expect(workspace(gui(page)).locator('.operator_random').last().getByText('4', { exact: true })).toBeVisible()
    await screenshotIfRequested(page, 'l01-edited')
  })
})
