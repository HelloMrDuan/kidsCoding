import { expect, test } from '@playwright/test'
import {
  checkButton, editNumber, gui, openLesson, saveAndReload, screenshotIfRequested, selectPrediction,
  selectSprite, status, workspace,
} from './_fixtures/scratch-golden-edit'

const url = '/learn/scratch-lab/G3-U3-L03/golden'

test.describe('G3-U3-L03 掷骰子概率实验', () => {
  test.skip(!process.env.G3_GOLDEN_E2E, '需要真实 Scratch GUI：设置 G3_GOLDEN_E2E=1 与 SCRATCH_CREATE_GUI_URL')

  test('把随机范围改成 1 到 6，判定、保存与刷新', async ({ page }) => {
    test.setTimeout(300_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await openLesson(page, url)
    await expect(page.getByText(/第 1 \/ 3 关/)).toBeVisible()
    await selectPrediction(page, /骰子有六面/, '1 到 6')

    await checkButton(page).click()
    await expect(status(page)).toContainText('概率实验还没完成', { timeout: 30_000 })
    await expect(status(page)).toContainText('✗ 任务·六面都有机会', { timeout: 30_000 })
    await page.getByRole('button', { name: '收起指引' }).click()

    const frame = gui(page)
    const script = workspace(frame)
    await selectSprite(frame, '骰子')
    const randomBlock = script.locator('.operator_random').last()
    await expect(randomBlock).toBeVisible()
    await editNumber(page, randomBlock, '5', '6')

    await checkButton(page).click()
    await expect(status(page)).toContainText('✓ 任务·六面都有机会', { timeout: 30_000 })
    await expect(page.getByText(/第 2 \/ 3 关/)).toBeVisible()

    await saveAndReload(page, url)
    await selectSprite(gui(page), '骰子')
    await expect(workspace(gui(page)).locator('.operator_random').last()).not.toContainText('5')
    await screenshotIfRequested(page, 'l03-edited')
  })
})
