import { expect, test } from '@playwright/test'
import {
  checkButton, editField, gui, openLesson, saveAndReload, screenshotIfRequested, selectPrediction,
  selectSprite, status, workspace,
} from './_fixtures/scratch-golden-edit'

const url = '/learn/scratch-lab/G3-U4-L06/golden'

test.describe('G3-U4-L06 个人创作发布会', () => {
  test.skip(!process.env.G3_GOLDEN_E2E, '需要真实 Scratch GUI：设置 G3_GOLDEN_E2E=1 与 SCRATCH_CREATE_GUI_URL')

  test('把游戏名从“未命名”改成“星星大冒险”，判定、保存与刷新', async ({ page }) => {
    test.setTimeout(300_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await openLesson(page, url)
    await expect(page.getByText(/第 1 \/ 3 关/)).toBeVisible()
    await selectPrediction(page, /开场白说“我的游戏：未命名”/, '设置游戏名的那块文字')

    await checkButton(page).click()
    await expect(status(page)).toContainText('发布会还没准备好', { timeout: 30_000 })
    await expect(status(page)).toContainText('✗ 任务·给游戏起好了名字', { timeout: 30_000 })
    await page.getByRole('button', { name: '收起指引' }).click()

    const frame = gui(page)
    const script = workspace(frame)
    await selectSprite(frame, '主持人')
    const nameField = script.getByText('未命名', { exact: true })
    await expect(nameField).toHaveCount(1)
    await editField(page, nameField, '星星大冒险')

    await checkButton(page).click()
    await expect(status(page)).toContainText('✓ 任务·给游戏起好了名字', { timeout: 30_000 })
    await expect(page.getByText(/第 2 \/ 3 关/)).toBeVisible()

    await saveAndReload(page, url)
    await selectSprite(gui(page), '主持人')
    await expect(workspace(gui(page)).getByText('星星大冒险', { exact: true })).toBeVisible()
    await screenshotIfRequested(page, 'l06-edited')
  })
})
