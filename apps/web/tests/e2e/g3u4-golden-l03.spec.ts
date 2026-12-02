import { expect, test } from '@playwright/test'
import {
  checkButton, editNumber, gui, openLesson, saveAndReload, screenshotIfRequested, selectPrediction,
  selectSprite, status, workspace,
} from './_fixtures/scratch-golden-edit'

const url = '/learn/scratch-lab/G3-U4-L03/golden'

test.describe('G3-U4-L03 完成试玩版本', () => {
  test.skip(!process.env.G3_GOLDEN_E2E, '需要真实 Scratch GUI：设置 G3_GOLDEN_E2E=1 与 SCRATCH_CREATE_GUI_URL')

  test('把通关判断的 0 改成 5，判定、保存与刷新', async ({ page }) => {
    test.setTimeout(300_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await openLesson(page, url)
    await expect(page.getByText(/第 1 \/ 3 关/)).toBeVisible()
    await selectPrediction(page, /通关判断写成“分数 = 0”/, '开局就宣布成功')

    await checkButton(page).click()
    await expect(status(page)).toContainText('试玩版还没通关', { timeout: 30_000 })
    await expect(status(page)).toContainText('✗ 任务·集满 5 颗星才通关', { timeout: 30_000 })
    await page.getByRole('button', { name: '收起指引' }).click()

    const frame = gui(page)
    const script = workspace(frame)
    await selectSprite(frame, '星星')
    const win = script.locator('.operator_equals').last()
    await expect(win).toBeVisible()
    await editNumber(page, win, '0', '5')

    await checkButton(page).click()
    await expect(status(page)).toContainText('✓ 任务·集满 5 颗星才通关', { timeout: 30_000 })
    await expect(page.getByText(/第 2 \/ 3 关/)).toBeVisible()

    await saveAndReload(page, url)
    await selectSprite(gui(page), '星星')
    await expect(workspace(gui(page)).locator('.operator_equals').last().getByText('5', { exact: true })).toBeVisible()
    await screenshotIfRequested(page, 'l03-edited')
  })
})
