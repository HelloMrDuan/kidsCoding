import { expect, test } from '@playwright/test'
import {
  checkButton, editNumber, gui, openLesson, saveAndReload, screenshotIfRequested, selectPrediction,
  selectSprite, status, workspace,
} from './_fixtures/scratch-golden-edit'

const url = '/learn/scratch-lab/G3-U3-L05/golden'

test.describe('G3-U3-L05 生态食物链模拟', () => {
  test.skip(!process.env.G3_GOLDEN_E2E, '需要真实 Scratch GUI：设置 G3_GOLDEN_E2E=1 与 SCRATCH_CREATE_GUI_URL')

  test('把狐狸繁殖门槛 30 改成 3，判定、保存与刷新', async ({ page }) => {
    test.setTimeout(300_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await openLesson(page, url)
    await expect(page.getByText(/第 1 \/ 3 关/)).toBeVisible()
    await selectPrediction(page, /狐狸繁殖的门槛/, '3 只')

    await checkButton(page).click()
    await expect(status(page)).toContainText('食物链还没有稳定', { timeout: 30_000 })
    await expect(status(page)).toContainText('✗ 任务·狐狸只在兔子多时繁殖', { timeout: 30_000 })
    await page.getByRole('button', { name: '收起指引' }).click()

    const frame = gui(page)
    const script = workspace(frame)
    await selectSprite(frame, '兔子')
    const threshold = script.locator('.operator_gt').filter({ hasText: '30' }).last()
    await expect(threshold).toBeVisible()
    await editNumber(page, threshold, '30', '3')

    await checkButton(page).click()
    await expect(status(page)).toContainText('✓ 任务·狐狸只在兔子多时繁殖', { timeout: 30_000 })
    await expect(page.getByText(/第 2 \/ 3 关/)).toBeVisible()

    await saveAndReload(page, url)
    await selectSprite(gui(page), '兔子')
    await expect(workspace(gui(page)).locator('.operator_gt').filter({ hasText: '30' })).toHaveCount(0)
    await screenshotIfRequested(page, 'l05-edited')
  })
})
