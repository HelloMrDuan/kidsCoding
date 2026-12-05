import { expect, test } from '@playwright/test'
import { drag, pickBlock } from './_fixtures/scratch-block-drag'
import {
  below, checkButton, gui, openLesson, selectPrediction, pickDropdown, revealFlyoutBlock, saveAndReload,
  screenshotIfRequested, selectSprite, status, workspace,
} from './_fixtures/scratch-golden-edit'

const url = '/learn/scratch-lab/G3-U2-L01/golden'

test.describe('G3-U2-L01 设计关卡入口', () => {
  test.skip(!process.env.G3_GOLDEN_E2E, '需要真实 Scratch GUI：设置 G3_GOLDEN_E2E=1 与 SCRATCH_CREATE_GUI_URL')

  test('给空格接上切背景与广播，判定、保存与刷新', async ({ page }) => {
    test.setTimeout(300_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await openLesson(page, url)
    await expect(page.getByText(/第 1 \/ 3 关/)).toBeVisible()
    await selectPrediction(page, /按下空格后/, '应该同时变化，才叫入口打通')

    await checkButton(page).click()
    await expect(status(page)).toContainText('入口还没有打通', { timeout: 30_000 })
    await expect(status(page)).toContainText('✗ 任务·空格启动入口', { timeout: 30_000 })
    await page.getByRole('button', { name: '收起指引' }).click()

    const frame = gui(page)
    const script = workspace(frame)
    await selectSprite(frame, '路牌')
    const anchor = script.locator('[data-id="g3t10"]')
    await expect(anchor).toBeVisible()

    const backdropBlock = await pickBlock(frame, /外观|Looks/, /换成.*背景/)
    await revealFlyoutBlock(page, backdropBlock)
    await below(page, backdropBlock, anchor)
    const backdrop = script.locator('.looks_switchbackdropto').last()
    await pickDropdown(frame, backdrop, '塔楼')

    const broadcastBlock = await pickBlock(frame, /事件|Events?/, /广播/)
    await revealFlyoutBlock(page, broadcastBlock)
    const grip = (await broadcastBlock.boundingBox())!
    const outline = (await backdrop.locator(':scope > path.blocklyPath').first().boundingBox())!
    await drag(page, broadcastBlock, outline.x, outline.y + outline.height + grip.height / 2 - 4)
    const broadcast = script.locator('.event_broadcast').last()
    await pickDropdown(frame, broadcast, '出发')

    await checkButton(page).click()
    await expect(status(page)).toContainText('✓ 任务·空格启动入口', { timeout: 30_000 })
    await expect(page.getByText(/第 2 \/ 3 关/)).toBeVisible()

    await saveAndReload(page, url)
    await selectSprite(gui(page), '路牌')
    await expect(workspace(gui(page)).getByText('塔楼', { exact: true })).toBeVisible()
    await expect(workspace(gui(page)).locator('.event_broadcast')).toHaveCount(1)
    await expect(workspace(gui(page)).locator('.event_broadcast').filter({ hasText: '出发' })).toHaveCount(1)
    await screenshotIfRequested(page, 'l01-edited')
  })
})
