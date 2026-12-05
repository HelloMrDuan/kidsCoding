import { expect, test } from '@playwright/test'
import {
  checkButton, editNumber, gui, openLesson, selectPrediction, saveAndReload, screenshotIfRequested,
  selectSprite, status, workspace,
} from './_fixtures/scratch-golden-edit'

const url = '/learn/scratch-lab/G3-U2-L05/golden'

test.describe('G3-U2-L05 失败后重新挑战', () => {
  test.skip(!process.env.G3_GOLDEN_E2E, '需要真实 Scratch GUI：设置 G3_GOLDEN_E2E=1 与 SCRATCH_CREATE_GUI_URL')

  test('给受伤补上冷却赋值，判定、保存与刷新', async ({ page }) => {
    test.setTimeout(300_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await openLesson(page, url)
    await expect(page.getByText(/第 1 \/ 3 关/)).toBeVisible()
    await selectPrediction(page, /如果不给冷却赋值/, '每帧都扣血，很快归零')

    await checkButton(page).click()
    await expect(status(page)).toContainText('受伤还没有冷却', { timeout: 30_000 })
    await expect(status(page)).toContainText('✗ 知识·一次碰撞只扣一条命', { timeout: 30_000 })
    await page.getByRole('button', { name: '收起指引' }).click()

    const frame = gui(page)
    const script = workspace(frame)
    await selectSprite(frame, '勇者')
    const cooldown = script.locator('.data_setvariableto').filter({ hasText: '受伤冷却' }).last()
    await expect(cooldown).toBeVisible()
    await editNumber(page, cooldown, '0', '8')

    await checkButton(page).click()
    await expect(status(page)).toContainText('✓ 知识·一次碰撞只扣一条命', { timeout: 30_000 })
    await expect(page.getByText(/第 2 \/ 3 关/)).toBeVisible()

    await saveAndReload(page, url)
    await selectSprite(gui(page), '勇者')
    await expect(workspace(gui(page)).locator('.data_setvariableto').filter({ hasText: '受伤冷却' }).last()).toContainText('8')
    await screenshotIfRequested(page, 'l05-edited')
  })
})
