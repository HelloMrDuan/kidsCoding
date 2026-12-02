import { expect, test } from '@playwright/test'
import {
  checkButton, editField, gui, openLesson, saveAndReload, screenshotIfRequested, selectPrediction,
  selectSprite, status, workspace,
} from './_fixtures/scratch-golden-edit'

const url = '/learn/scratch-lab/G3-U4-L04/golden'

test.describe('G3-U4-L04 三轮用户反馈', () => {
  test.skip(!process.env.G3_GOLDEN_E2E, '需要真实 Scratch GUI：设置 G3_GOLDEN_E2E=1 与 SCRATCH_CREATE_GUI_URL')

  test('把第三位测试员的编号从 2 改成 3，判定、保存与刷新', async ({ page }) => {
    test.setTimeout(300_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await openLesson(page, url)
    await expect(page.getByText(/第 1 \/ 3 关/)).toBeVisible()
    await selectPrediction(page, /第三位测试员复制了第二位的话/, '两条一样的反馈')

    await checkButton(page).click()
    await expect(status(page)).toContainText('反馈墙还没收齐', { timeout: 30_000 })
    await expect(status(page)).toContainText('✗ 任务·三条反馈都收齐了', { timeout: 30_000 })
    await page.getByRole('button', { name: '收起指引' }).click()

    const frame = gui(page)
    const script = workspace(frame)
    await selectSprite(frame, '测试员')
    const third = script.locator('.data_addtolist').filter({ hasText: '希望有存档' }).last()
    await expect(third).toBeVisible()
    await editField(page, third.getByText('第2位：希望有存档', { exact: true }), '第3位：希望有存档')

    await checkButton(page).click()
    await expect(status(page)).toContainText('✓ 任务·三条反馈都收齐了', { timeout: 30_000 })
    await expect(page.getByText(/第 2 \/ 3 关/)).toBeVisible()

    await saveAndReload(page, url)
    await selectSprite(gui(page), '测试员')
    await expect(workspace(gui(page)).getByText('第3位：希望有存档', { exact: true })).toBeVisible()
    await screenshotIfRequested(page, 'l04-edited')
  })
})
