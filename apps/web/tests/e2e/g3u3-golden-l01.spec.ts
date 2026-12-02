import { expect, test } from '@playwright/test'
import {
  checkButton, editNumber, gui, openLesson, saveAndReload, screenshotIfRequested, selectPrediction,
  selectSprite, status, workspace,
} from './_fixtures/scratch-golden-edit'

const url = '/learn/scratch-lab/G3-U3-L01/golden'

test.describe('G3-U3-L01 模拟昼夜温度', () => {
  test.skip(!process.env.G3_GOLDEN_E2E, '需要真实 Scratch GUI：设置 G3_GOLDEN_E2E=1 与 SCRATCH_CREATE_GUI_URL')

  test('把日落门槛改成 17.9，判定、保存与刷新', async ({ page }) => {
    test.setTimeout(300_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await openLesson(page, url)
    await expect(page.getByText(/第 1 \/ 3 关/)).toBeVisible()
    await selectPrediction(page, /时间从 0 变到 24 后归零/, '永远不成立，太阳不落山')

    await checkButton(page).click()
    await expect(status(page)).toContainText('昼夜温度还没有模拟出来', { timeout: 30_000 })
    await expect(status(page)).toContainText('✗ 任务·太阳按时落山', { timeout: 30_000 })
    await page.getByRole('button', { name: '收起指引' }).click()

    const frame = gui(page)
    const script = workspace(frame)
    await selectSprite(frame, '太阳')
    const condition = script.locator('.operator_gt').filter({ hasText: '24' }).last()
    await expect(condition).toBeVisible()
    await editNumber(page, condition, '24', '17.9')

    await checkButton(page).click()
    await expect(status(page)).toContainText('✓ 任务·太阳按时落山', { timeout: 30_000 })
    await expect(page.getByText(/第 2 \/ 3 关/)).toBeVisible()

    await saveAndReload(page, url)
    await selectSprite(gui(page), '太阳')
    await expect(workspace(gui(page)).locator('.operator_gt').filter({ hasText: '17.9' })).toHaveCount(1)
    await screenshotIfRequested(page, 'l01-edited')
  })
})
