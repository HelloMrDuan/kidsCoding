import { expect, test } from '@playwright/test'
import {
  checkButton, gui, openLesson, pickDropdown, saveAndReload, screenshotIfRequested, selectPrediction,
  selectSprite, selectStage, status, workspace,
} from './_fixtures/scratch-golden-edit'

const url = '/learn/scratch-lab/G3-U4-L02/golden'

test.describe('G3-U4-L02 制作角色与世界观', () => {
  test.skip(!process.env.G3_GOLDEN_E2E, '需要真实 Scratch GUI：设置 G3_GOLDEN_E2E=1 与 SCRATCH_CREATE_GUI_URL')

  test('把太空基地和机器人换成森林营地和探险小猫，判定、保存与刷新', async ({ page }) => {
    test.setTimeout(300_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await openLesson(page, url)
    await expect(page.getByText(/第 1 \/ 3 关/)).toBeVisible()
    await selectPrediction(page, /森林营地里的主角/, '探险小猫')

    await checkButton(page).click()
    await expect(status(page)).toContainText('角色和世界还没搭好', { timeout: 30_000 })
    await expect(status(page)).toContainText('✗ 任务·森林舞台搭好了', { timeout: 30_000 })
    await page.getByRole('button', { name: '收起指引' }).click()

    const frame = gui(page)
    await selectStage(frame)
    const stageScript = workspace(frame)
    const backdrop = stageScript.locator('.looks_switchbackdropto').last()
    await expect(backdrop).toBeVisible()
    await pickDropdown(frame, backdrop, '森林营地')

    await selectSprite(frame, '主角')
    const costume = workspace(frame).locator('.looks_switchcostumeto').last()
    await expect(costume).toBeVisible()
    await pickDropdown(frame, costume, '探险小猫')

    await checkButton(page).click()
    await expect(status(page)).toContainText('✓ 任务·森林舞台搭好了', { timeout: 30_000 })
    await expect(page.getByText(/第 2 \/ 3 关/)).toBeVisible()

    await saveAndReload(page, url)
    await selectStage(gui(page))
    await expect(workspace(gui(page)).locator('.looks_switchbackdropto').last()).toContainText('森林营地')
    await selectSprite(gui(page), '主角')
    await expect(workspace(gui(page)).locator('.looks_switchcostumeto').last()).toContainText('探险小猫')
    await screenshotIfRequested(page, 'l02-edited')
  })
})
