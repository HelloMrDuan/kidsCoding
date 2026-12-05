import { expect, test } from '@playwright/test'
import { pickBlock } from './_fixtures/scratch-block-drag'
import {
  above, below, checkButton, editField, gui, openLesson, selectPrediction, revealFlyoutBlock, saveAndReload,
  screenshotIfRequested, selectSprite, status, workspace,
} from './_fixtures/scratch-golden-edit'

const url = '/learn/scratch-lab/G3-U2-L03/golden'

test.describe('G3-U2-L03 收集与解锁道具', () => {
  test.skip(!process.env.G3_GOLDEN_E2E, '需要真实 Scratch GUI：设置 G3_GOLDEN_E2E=1 与 SCRATCH_CREATE_GUI_URL')

  test('把第三把钥匙放进背包并隐藏，判定、保存与刷新', async ({ page }) => {
    test.setTimeout(300_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await openLesson(page, url)
    await expect(page.getByText(/第 1 \/ 3 关/)).toBeVisible()
    await selectPrediction(page, /背包列表应该有哪几项/, '钥匙1、钥匙2、钥匙3')

    await checkButton(page).click()
    await expect(status(page)).toContainText('背包还没有达到本步要求', { timeout: 30_000 })
    await expect(status(page)).toContainText('✗ 知识·三把钥匙按顺序进背包', { timeout: 30_000 })
    await page.getByRole('button', { name: '收起指引' }).click()

    const frame = gui(page)
    const script = workspace(frame)
    await selectSprite(frame, '钥匙3')
    const say = script.locator('[data-id="g3358"]')
    await expect(say).toBeVisible()

    const add = await pickBlock(frame, /变量|Variables?/, /将.*加入/)
    await revealFlyoutBlock(page, add)
    await above(page, add, say)
    const added = script.locator('.data_addtolist').last()
    await expect(added).toBeVisible()
    await editField(page, added.locator('.blocklyEditableField').first(), '钥匙3')

    const hide = await pickBlock(frame, /外观|Looks/, /^隐藏$/)
    await revealFlyoutBlock(page, hide)
    await below(page, hide, added)
    await expect(script.locator('.looks_hide').last()).toBeVisible()

    await checkButton(page).click()
    await expect(status(page)).toContainText('✓ 知识·三把钥匙按顺序进背包', { timeout: 30_000 })
    await expect(page.getByText(/第 2 \/ 3 关/)).toBeVisible()

    await saveAndReload(page, url)
    await selectSprite(gui(page), '钥匙3')
    await expect(workspace(gui(page)).getByText('钥匙3', { exact: true }).first()).toBeVisible()
    await screenshotIfRequested(page, 'l03-edited')
  })
})
