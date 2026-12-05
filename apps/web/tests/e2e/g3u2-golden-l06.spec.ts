import { expect, test } from '@playwright/test'
import {
  checkButton, editNumber, gui, openLesson, selectPrediction, saveAndReload, screenshotIfRequested,
  selectSprite, status, workspace,
} from './_fixtures/scratch-golden-edit'

const url = '/learn/scratch-lab/G3-U2-L06/golden'

test.describe('G3-U2-L06 奇幻城堡冒险', () => {
  test.skip(!process.env.G3_GOLDEN_E2E, '需要真实 Scratch GUI：设置 G3_GOLDEN_E2E=1 与 SCRATCH_CREATE_GUI_URL')

  test('把开门条件改成三把钥匙，判定、保存与刷新', async ({ page }) => {
    test.setTimeout(300_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await openLesson(page, url)
    await expect(page.getByText(/第 1 \/ 3 关/)).toBeVisible()
    await selectPrediction(page, /两把钥匙时门应该打开吗/, '不应该，必须集齐三把')

    await checkButton(page).click()
    await expect(status(page)).toContainText('城堡冒险还没有完成', { timeout: 30_000 })
    await expect(status(page)).toContainText('✗ 知识·集齐三把钥匙才开门', { timeout: 30_000 })
    await page.getByRole('button', { name: '收起指引' }).click()

    const frame = gui(page)
    const script = workspace(frame)
    await selectSprite(frame, '门')
    const condition = script.locator('[data-id="g3t107"]')
    await expect(condition).toBeVisible()
    await editNumber(page, condition, '2', '3')

    await checkButton(page).click()
    await expect(status(page)).toContainText('✓ 知识·集齐三把钥匙才开门', { timeout: 30_000 })
    await expect(page.getByText(/第 2 \/ 3 关/)).toBeVisible()

    await saveAndReload(page, url)
    await selectSprite(gui(page), '门')
    await expect(workspace(gui(page)).getByText('3', { exact: true }).last()).toBeVisible()
    await screenshotIfRequested(page, 'l06-edited')
  })
})
