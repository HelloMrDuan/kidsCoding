import { expect, test } from '@playwright/test'
import {
  checkButton, editNumber, gui, openLesson, saveAndReload, screenshotIfRequested, selectPrediction,
  selectSprite, status, workspace,
} from './_fixtures/scratch-golden-edit'

const url = '/learn/scratch-lab/G3-U4-L05/golden'

test.describe('G3-U4-L05 优化玩法与表现', () => {
  test.skip(!process.env.G3_GOLDEN_E2E, '需要真实 Scratch GUI：设置 G3_GOLDEN_E2E=1 与 SCRATCH_CREATE_GUI_URL')

  test('把速度乘数从 0 改成 1，判定、保存与刷新', async ({ page }) => {
    test.setTimeout(300_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await openLesson(page, url)
    await expect(page.getByText(/第 1 \/ 3 关/)).toBeVisible()
    await selectPrediction(page, /分数增加后速度一直停在 1/, '速度没有乘上分数')

    await checkButton(page).click()
    await expect(status(page)).toContainText('难度曲线还没做出来', { timeout: 45_000 })
    await expect(status(page)).toContainText('✗ 任务·速度会随分数变快', { timeout: 45_000 })
    await page.getByRole('button', { name: '收起指引' }).click()

    const frame = gui(page)
    const script = workspace(frame)
    await selectSprite(frame, '陨石')
    const factor = script.locator('.operator_multiply').filter({ hasText: '分数' }).last()
    await expect(factor).toBeVisible()
    await editNumber(page, factor, '0', '1')

    await checkButton(page).click()
    await expect(status(page)).toContainText('✓ 任务·速度会随分数变快', { timeout: 45_000 })
    await expect(page.getByText(/第 2 \/ 3 关/)).toBeVisible()

    await saveAndReload(page, url)
    await selectSprite(gui(page), '陨石')
    const saved = workspace(gui(page)).locator('.operator_multiply').filter({ hasText: '分数' }).last()
    await expect(saved.getByText('1', { exact: true })).toBeVisible()
    await screenshotIfRequested(page, 'l05-edited')
  })
})
