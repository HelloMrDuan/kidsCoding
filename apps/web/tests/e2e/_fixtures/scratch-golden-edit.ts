import { expect, type FrameLocator, type Locator, type Page } from '@playwright/test'
import { drag } from './scratch-block-drag'

export const gui = (page: Page) => page.frameLocator('iframe[title="Scratch 完整课程编辑器"]')
export const workspace = (frame: FrameLocator) => frame.locator('svg.blocklySvg .blocklyBlockCanvas').first()
export const checkButton = (page: Page) => page.getByRole('button', { name: '检查任务' })
export const status = (page: Page) => page.getByRole('status')

export async function openLesson(page: Page, path: string) {
  await page.goto(path)
  await expect(checkButton(page)).toBeEnabled({ timeout: 45_000 })
  await expect(gui(page).locator('svg.blocklySvg').first()).toBeVisible({ timeout: 45_000 })
}

export async function selectSprite(frame: FrameLocator, name: string) {
  await frame.getByRole('button', { name, exact: true }).click()
}

export async function selectStage(frame: FrameLocator) {
  await frame.locator('[class*="stage-selector_stage-selector"]').first().click()
}

export async function editField(page: Page, field: Locator, value: string) {
  await revealInWorkspace(page, field)
  await field.click()
  const input = gui(page).locator('input.blocklyHtmlInput')
  await input.fill(value)
  await input.press('Enter')
}

export async function revealInWorkspace(page: Page, target: Locator) {
  const viewport = await gui(page).locator('svg.blocklySvg').first().boundingBox()
  if (!viewport) return
  const center = { x: viewport.x + viewport.width / 2, y: viewport.y + viewport.height / 2 }
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const box = await target.boundingBox()
    if (box && box.y >= viewport.y + 30 && box.y + Math.min(box.height, 80) <= viewport.y + viewport.height - 20) return
    const delta = box ? box.y - (viewport.y + viewport.height * 0.3) : 240
    await page.mouse.move(center.x, center.y)
    await page.mouse.wheel(0, Math.max(-480, Math.min(480, delta)))
    await page.waitForTimeout(120)
  }
}

export async function editNumber(page: Page, block: Locator, from: string, to: string) {
  await revealInWorkspace(page, block)
  const element = await block.elementHandle()
  await block.getByText(from, { exact: true }).first().click()
  const input = gui(page).locator('input.blocklyHtmlInput')
  await input.fill(to)
  await input.press('Enter')
  if (element) {
    await expect.poll(async () => (await element.textContent()) ?? '').toContain(to)
    await element.dispose()
  }
}

export async function pickDropdown(frame: FrameLocator, block: Locator, value: string) {
  await block.locator('.blocklyEditableField').first().click()
  const menu = frame.locator('.blocklyDropDownDiv .blocklyMenuItem').filter({ hasText: value })
  await expect(menu).toBeVisible()
  // OPS-096 布局下下拉菜单打开时有位置动画，菜单项未稳定时普通点击会脱离 DOM；
  // 等菜单项位置连续两次一致（动画结束）后再用正常用户点击，不用 force 绕过。
  await expect.poll(async () => {
    const first = await menu.boundingBox()
    if (!first) return false
    const second = await menu.boundingBox()
    return !!second && Math.abs(first.x - second.x) < 1 && Math.abs(first.y - second.y) < 1
  }).toBe(true)
  await menu.click()
  await expect(block.getByText(value, { exact: true })).toBeVisible()
}

export async function revealFlyoutBlock(page: Page, block: Locator) {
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

export async function below(page: Page, source: Locator, anchor: Locator) {
  const outline = anchor.locator(':scope > path.blocklyPath').first()
  await outline.evaluate((element) => element.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' }))
  const target = (await outline.boundingBox())!
  const grip = (await source.boundingBox())!
  await drag(page, source, target.x, target.y + target.height + grip.height / 2 - 4)
}

export async function above(page: Page, source: Locator, anchor: Locator) {
  const outline = anchor.locator(':scope > path.blocklyPath').first()
  await outline.evaluate((element) => element.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' }))
  const target = (await outline.boundingBox())!
  const grip = (await source.boundingBox())!
  await drag(page, source, target.x, target.y - grip.height / 2 + 8)
}

export async function selectPrediction(page: Page, label: RegExp, option: string) {
  const select = page.getByLabel(label)
  if (!(await select.isVisible().catch(() => false))) {
    await page.getByRole('button', { name: '任务指引' }).click()
  }
  await expect(select).toBeVisible({ timeout: 15_000 })
  await select.selectOption({ label: option })
}

export async function saveAndReload(page: Page, path: string) {
  await page.getByRole('button', { name: '保存', exact: true }).click()
  await expect(status(page)).toContainText('作品已保存到本机')
  await page.goto(path)
  await expect(checkButton(page)).toBeEnabled({ timeout: 45_000 })
}

export async function screenshotIfRequested(page: Page, name: string) {
  const dir = process.env.GOLDEN_EVIDENCE_DIR
  if (!dir) return
  const { mkdir } = await import('node:fs/promises')
  await mkdir(dir, { recursive: true })
  await page.screenshot({ path: `${dir}/${name}.png`, fullPage: true })
}
