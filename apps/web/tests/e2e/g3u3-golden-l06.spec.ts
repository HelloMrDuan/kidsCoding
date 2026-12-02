import { expect, test } from '@playwright/test'
import {
  checkButton, editField, gui, openLesson, saveAndReload, screenshotIfRequested, selectPrediction,
  selectSprite, status, workspace,
} from './_fixtures/scratch-golden-edit'

const url = '/learn/scratch-lab/G3-U3-L06/golden'

test.describe('G3-U3-L06 科学互动展板', () => {
  test.skip(!process.env.G3_GOLDEN_E2E, '需要真实 Scratch GUI：设置 G3_GOLDEN_E2E=1 与 SCRATCH_CREATE_GUI_URL')

  test('把骰子展板的雨滴改成骰子，判定、保存与刷新', async ({ page }) => {
    test.setTimeout(300_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await openLesson(page, url)
    await expect(page.getByText(/第 1 \/ 3 关/)).toBeVisible()
    await selectPrediction(page, /按 3 时，当前展区/, '骰子')

    await checkButton(page).click()
    await expect(status(page)).toContainText('互动展板还没讲对', { timeout: 30_000 })
    await expect(status(page)).toContainText('✗ 任务·骰子展板报对名字', { timeout: 30_000 })
    await page.getByRole('button', { name: '收起指引' }).click()

    const frame = gui(page)
    const script = workspace(frame)
    await selectSprite(frame, '骰子展板')
    const rainFields = script.getByText('雨滴', { exact: true })
    await expect(rainFields).toHaveCount(2)
    for (let index = 0; index < 2; index += 1) {
      await editField(page, rainFields.first(), '骰子')
      await expect(rainFields).toHaveCount(1 - index)
    }

    await checkButton(page).click()
    await expect(status(page)).toContainText('✓ 任务·骰子展板报对名字', { timeout: 30_000 })
    await expect(page.getByText(/第 2 \/ 3 关/)).toBeVisible()

    await saveAndReload(page, url)
    await selectSprite(gui(page), '骰子展板')
    await expect(workspace(gui(page)).locator('.data_setvariableto').filter({ hasText: '当前展区' })).toContainText('骰子')
    await expect(workspace(gui(page)).locator('.data_addtolist').filter({ hasText: '已参观' })).toContainText('骰子')
    await screenshotIfRequested(page, 'l06-edited')
  })
})
