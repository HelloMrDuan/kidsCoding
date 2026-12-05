import { mkdir } from 'node:fs/promises'
import { expect, test, type FrameLocator, type Locator, type Page } from '@playwright/test'
import { drag, pickBlock } from './_fixtures/scratch-block-drag'

const url = '/learn/scratch-lab/G3-U1-L05/golden'
const gui = (page: Page) => page.frameLocator('iframe[title="Scratch 完整课程编辑器"]')
const workspace = (frame: FrameLocator) => frame.locator('svg.blocklySvg .blocklyBlockCanvas').first()
const check = (page: Page) => page.getByRole('button', { name: '检查任务' })
const collapse = (page: Page) => page.getByRole('button', { name: '收起指引' }).click()

test.describe('G3-U1-L05 批量生成敌人', () => {
  test.skip(!process.env.G3_GOLDEN_E2E, '需要真实 Scratch GUI：设置 G3_GOLDEN_E2E=1 与 SCRATCH_CREATE_GUI_URL')

  test('拼出 3 + 关卡、删掉敌人0、补上克隆体删除，判定、保存与刷新', async ({ page }) => {
    test.setTimeout(300_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(url)
    await expect(check(page)).toBeEnabled({ timeout: 45_000 })
    await expect(gui(page).getByRole('button', { name: '敌机', exact: true })).toBeVisible({ timeout: 30_000 })
    await expect(page.getByText(/第 1 \/ 3 关/)).toBeVisible()

    await check(page).click()
    await expect(page.getByRole('status')).toContainText('编队还有问题', { timeout: 30_000 })
    await expect(page.getByRole('status')).toContainText('第 2 关生成 3 架', { timeout: 30_000 })
    await collapse(page)

    const frame = gui(page)
    const script = workspace(frame)

    // 0. 把“+”拖到重复次数上，填成 3 + 关卡。
    const repeat = script.locator('[data-id="g3t6"]')
    const operator = await pickBlock(frame, /运算|Operators?/, /^\s*\+\s*$/)
    const three = repeat.getByText('3', { exact: true })
    const threeBox = (await three.boundingBox())!
    await drag(page, operator, threeBox.x + threeBox.width / 2, threeBox.y + threeBox.height / 2)
    const add = script.locator('.operator_add').filter({ hasText: /^\s*\+\s*$/ }).first()
    await add.locator('g.math_number').first().locator('path.blocklyPath').first().click()
    const input = frame.locator('input.blocklyHtmlInput')
    await input.fill('3')
    await input.press('Enter')
    const filled = script.locator('.operator_add').filter({ hasText: /^\s*3\s*\+/ }).first()
    const second = filled.locator('g.math_number').nth(1)
    const level = await pickBlock(frame, /变量|Variables?/, /^关卡$/)
    const secondBox = (await second.boundingBox())!
    await drag(page, level, secondBox.x + secondBox.width / 2, secondBox.y + secondBox.height / 2)
    await expect(repeat.getByText('关卡', { exact: true })).toBeVisible()

    await check(page).click()
    await expect(page.getByRole('status')).toContainText('✓ 任务·第 2 关生成 5 架', { timeout: 30_000 })
    await expect(page.getByRole('status')).toContainText('✓ 知识·生成数量跟着关卡变', { timeout: 30_000 })
    await expect(page.getByText(/第 2 \/ 3 关/)).toBeVisible()
    await collapse(page)

    // 1. 删掉名单开头多出来的“敌人0”，再把“删除此克隆体”接在克隆体脚本末尾。
    await ensureVisible(page, script.locator('[data-id="g3t5"]'))
    await script.locator('[data-id="g3t5"] > path.blocklyPath').first().click({ button: 'right', position: { x: 6, y: 6 } })
    const removeItem = frame.locator('.blocklyContextMenu .blocklyMenuItem').filter({ hasText: '删除' })
    await expect(removeItem).toBeVisible()
    await removeItem.click()
    await expect(script.locator('[data-id="g3t5"]')).toHaveCount(0, { timeout: 10_000 })
    await expect(script.locator('[data-id="g3t6"]')).toHaveCount(1)
    const remove = await pickBlock(frame, /控制|Control/, /删除此克隆体/)
    await revealFlyoutBlock(page, remove)
    await ensureVisible(page, script.locator('[data-id="g3t28"]'))
    await below(page, remove, script.locator('[data-id="g3t28"]'))
    await expect(script.locator('.control_delete_this_clone')).toHaveCount(1)

    await check(page).click()
    await expect(page.getByRole('status')).toContainText('✓ 任务·每架敌机恰好退场一次', { timeout: 30_000 })
    await expect(page.getByRole('status')).toContainText('✓ 任务·名单记录五架敌机', { timeout: 30_000 })
    await expect(page.getByText(/第 3 \/ 3 关/)).toBeVisible()
    await collapse(page)

    // 2. 在绿旗开头清空名单，连续两次运行都只留敌人1到敌人5。
    const clear = await pickBlock(frame, /变量|Variables?/, /删除敌人名单的全部项目/)
    await ensureVisible(page, script.locator('[data-id="g3t2"]'))
    await above(page, clear, script.locator('[data-id="g3t2"]'))
    await check(page).click()
    await expect(page.getByRole('status')).toContainText('敌机数量、跑道、名单与退场计数全部一致', { timeout: 30_000 })
    await expect(page.getByRole('status')).toContainText('✓ 知识·每次开始先清空名单', { timeout: 30_000 })
    await expect(page.getByText('敌机编队完成')).toBeVisible()

    await page.getByRole('button', { name: '保存', exact: true }).click()
    await expect(page.getByRole('status')).toContainText('作品已保存到本机')
    await page.reload()
    await expect(check(page)).toBeEnabled({ timeout: 45_000 })
    await expect(page.getByText('敌机编队完成')).toBeVisible()
    await expect(page.getByText(/第 3 \/ 3 关/)).toBeVisible()

    if (process.env.GOLDEN_EVIDENCE_DIR) {
      await mkdir(process.env.GOLDEN_EVIDENCE_DIR, { recursive: true })
      await page.screenshot({ path: `${process.env.GOLDEN_EVIDENCE_DIR}/l05-completed.png`, fullPage: true })
    }
  })
})

async function ensureVisible(page: Page, block: Locator) {
  const canvas = (await gui(page).locator('svg.blocklySvg').first().boundingBox())!
  const outline = block.locator(':scope > path.blocklyPath').first()
  for (let attempt = 0; attempt < 40; attempt++) {
    const box = await outline.boundingBox()
    if (box && box.y >= canvas.y + 10 && box.y + box.height + 70 <= canvas.y + canvas.height) return
    const delta = !box || box.y < canvas.y ? -200 : 200
    await page.mouse.move(canvas.x + canvas.width / 2, canvas.y + canvas.height / 2)
    await page.mouse.wheel(0, delta)
    await page.waitForTimeout(60)
  }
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

async function below(page: Page, source: Locator, anchor: Locator) {
  const outline = anchor.locator(':scope > path.blocklyPath').first()
  await outline.evaluate(element => element.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' }))
  const target = (await outline.boundingBox())!
  const grip = (await source.boundingBox())!
  await drag(page, source, target.x, target.y + target.height + grip.height / 2 - 4)
}

async function above(page: Page, source: Locator, anchor: Locator) {
  const outline = anchor.locator(':scope > path.blocklyPath').first()
  await outline.evaluate(element => element.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' }))
  const target = (await outline.boundingBox())!
  const grip = (await source.boundingBox())!
  await drag(page, source, target.x, target.y - grip.height / 2 + 8)
}
