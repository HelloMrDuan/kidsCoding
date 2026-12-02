import { expect, test } from '@playwright/test'
import {
  checkButton, editNumber, gui, openLesson, saveAndReload, screenshotIfRequested, selectPrediction,
  selectSprite, status, workspace,
} from './_fixtures/scratch-golden-edit'

const url = '/learn/scratch-lab/G3-U3-L02/golden'

test.describe('G3-U3-L02 雨滴落下规律', () => {
  test.skip(!process.env.G3_GOLDEN_E2E, '需要真实 Scratch GUI：设置 G3_GOLDEN_E2E=1 与 SCRATCH_CREATE_GUI_URL')

  test('把雨滴下落改成 −8，判定、保存与刷新', async ({ page }) => {
    test.setTimeout(300_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await openLesson(page, url)
    await expect(page.getByText(/第 1 \/ 3 关/)).toBeVisible()
    await selectPrediction(page, /雨滴从 y=160 出生/, '每帧减少 8')

    await checkButton(page).click()
    await expect(status(page)).toContainText('雨滴还没有落到地面', { timeout: 30_000 })
    await expect(status(page)).toContainText('✗ 任务·雨滴落向地面', { timeout: 30_000 })
    await page.getByRole('button', { name: '收起指引' }).click()

    const frame = gui(page)
    const script = workspace(frame)
    await selectSprite(frame, '雨滴')
    const fall = script.locator('.motion_changeyby').last()
    await expect(fall).toBeVisible()
    await editNumber(page, fall, '8', '-8')

    await checkButton(page).click()
    await expect(status(page)).toContainText('✓ 任务·雨滴落向地面', { timeout: 30_000 })
    await expect(page.getByText(/第 2 \/ 3 关/)).toBeVisible()

    await saveAndReload(page, url)
    await selectSprite(gui(page), '雨滴')
    await expect(workspace(gui(page)).locator('.motion_changeyby').last()).toContainText('-8')
    await screenshotIfRequested(page, 'l02-edited')
  })
})
