import { mkdir } from 'node:fs/promises'
import { expect, test, type FrameLocator, type Locator, type Page } from '@playwright/test'
import { drag, pickBlock } from './_fixtures/scratch-block-drag'

const url = '/learn/scratch-lab/G3-U1-L06/golden'
const gui = (page: Page) => page.frameLocator('iframe[title="Scratch 完整课程编辑器"]')
const workspace = (frame: FrameLocator) => frame.locator('svg.blocklySvg .blocklyBlockCanvas').first()
const check = (page: Page) => page.getByRole('button', { name: '检查任务' })
const collapse = (page: Page) => page.getByRole('button', { name: '收起指引' }).click()

test.describe('G3-U1-L06 星际防御小游戏', () => {
  test.skip(!process.env.G3_GOLDEN_E2E, '需要真实 Scratch GUI：设置 G3_GOLDEN_E2E=1 与 SCRATCH_CREATE_GUI_URL')

  test('拖入克隆光弹并修正克隆对象，开火判定、保存、刷新与恢复', async ({ page }) => {
    test.setTimeout(300_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(url)
    await expect(check(page)).toBeEnabled({ timeout: 45_000 })
    await expect(gui(page).getByRole('button', { name: '飞船', exact: true })).toBeVisible({ timeout: 30_000 })
    await expect(page.getByText(/第 1 \/ 4 关/)).toBeVisible()

    await check(page).click()
    await expect(page.getByRole('status')).toContainText('开火还没有完成', { timeout: 30_000 })
    await expect(page.getByRole('status')).toContainText('✗ 任务·空格真的生成光弹', { timeout: 30_000 })
    await collapse(page)

    const frame = gui(page)
    const script = workspace(frame)

    // 0. 把“克隆 自己”拖进开火判断的开头；先按默认“自己”运行，再改成光弹。
    const shot = await pickBlock(frame, /控制|Control/, /自己克隆/)
    await revealFlyoutBlock(page, shot)
    await above(page, shot, script.locator('[data-id="g3t37"]'))
    const clone = script.locator('.control_create_clone_of').first()
    await expect(clone).toBeVisible()

    await check(page).click()
    await expect(page.getByRole('status')).toContainText('开火还没有完成', { timeout: 30_000 })
    await expect(page.getByRole('status')).toContainText('✗ 任务·空格真的生成光弹', { timeout: 30_000 })
    await collapse(page)

    await pickDropdown(frame, clone, '光弹')
    await check(page).click()
    await expect(page.getByRole('status')).toContainText('开火链路打通', { timeout: 60_000 })
    await expect(page.getByRole('status')).toContainText('✓ 任务·空格真的生成光弹', { timeout: 30_000 })
    await expect(page.getByRole('status')).toContainText('✓ 任务·命中后得分增加', { timeout: 30_000 })
    await expect(page.getByText(/第 2 \/ 4 关/)).toBeVisible()

    // 1. 保存后刷新重开，克隆积木和进度都在。
    await page.getByRole('button', { name: '保存', exact: true }).click()
    await expect(page.getByRole('status')).toContainText('作品已保存到本机')
    await page.reload()
    await expect(check(page)).toBeEnabled({ timeout: 45_000 })
    await expect(page.getByText(/第 2 \/ 4 关/)).toBeVisible()
    await frame.getByRole('button', { name: '飞船', exact: true }).click()
    await expect(workspace(gui(page)).locator('.control_create_clone_of').first()).toBeVisible()
    await expect(workspace(gui(page)).getByText('光弹', { exact: true })).toBeVisible()

    if (process.env.GOLDEN_EVIDENCE_DIR) {
      await mkdir(process.env.GOLDEN_EVIDENCE_DIR, { recursive: true })
      await page.screenshot({ path: `${process.env.GOLDEN_EVIDENCE_DIR}/l06-edited.png`, fullPage: true })
    }
  })
})

async function pickDropdown(frame: FrameLocator, block: Locator, value: string) {
  await block.locator('.blocklyEditableField').first().click()
  const menu = frame.locator('.blocklyDropDownDiv .blocklyMenuItem').filter({ hasText: value })
  await expect(menu).toBeVisible()
  await menu.click()
  await expect(block.getByText(value, { exact: true })).toBeVisible()
}

async function revealFlyoutBlock(page: Page, block: Locator) {
  const scrollbar = gui(page).locator('.blocklyFlyoutScrollbar')
  const handle = scrollbar.locator('.blocklyScrollbarHandle')
  const track = (await scrollbar.boundingBox())!
  const grip = (await handle.boundingBox())!
  const origin = (await block.boundingBox())!
  if (origin.y >= track.y && origin.y + origin.height <= track.y + track.height) return
  const distance = (origin.y - track.y - track.height * 0.62) * (grip.height / track.height)
  const start = { x: grip.x + grip.width / 2, y: grip.y + grip.height / 2 }
  const end = { x: start.x, y: Math.max(track.y + 4, Math.min(track.y + track.height - 4, start.y + distance)) }
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move(end.x, end.y, { steps: 10 })
  await page.mouse.up()
}

async function above(page: Page, source: Locator, anchor: Locator) {
  const outline = anchor.locator(':scope > path.blocklyPath').first()
  await outline.evaluate(element => element.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' }))
  const target = (await outline.boundingBox())!
  const grip = (await source.boundingBox())!
  await drag(page, source, target.x, target.y - grip.height / 2 + 8)
}
