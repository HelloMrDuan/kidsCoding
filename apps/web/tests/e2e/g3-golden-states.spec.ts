import { mkdir } from 'node:fs/promises'
import { expect, test, type FrameLocator, type Page } from '@playwright/test'
import { drag, pickBlock } from './_fixtures/scratch-block-drag'

const url = '/learn/scratch-lab/G3-U1-L04/golden'
const gui = (page: Page) => page.frameLocator('iframe[title="Scratch 完整课程编辑器"]')
const workspace = (frame: FrameLocator) => frame.locator('svg.blocklySvg .blocklyBlockCanvas').first()
const check = (page: Page) => page.getByRole('button', { name: '检查任务' })
const collapse = (page: Page) => page.getByRole('button', { name: '收起指引' }).click()

test.describe('G3-U1-L04 角色状态切换', () => {
  test.skip(!process.env.G3_GOLDEN_E2E, '需要真实 Scratch GUI：设置 G3_GOLDEN_E2E=1 与 SCRATCH_CREATE_GUI_URL')

  test('拖入奔跑造型、修好受伤造型，判定、保存、刷新与恢复', async ({ page }) => {
    test.setTimeout(240_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(url)
    await expect(check(page)).toBeEnabled({ timeout: 45_000 })
    await expect(gui(page).getByRole('button', { name: '主角', exact: true })).toBeVisible({ timeout: 30_000 })
    await expect(page.getByText(/第 1 \/ 3 关/)).toBeVisible()

    await check(page).click()
    await expect(page.getByRole('status')).toContainText('状态还没有完全驱动', { timeout: 30_000 })
    await expect(page.getByRole('status')).toContainText('✗ 任务·三种造型都出现', { timeout: 30_000 })
    await collapse(page)

    const frame = gui(page)
    const script = workspace(frame)

    // 0. 把“换成奔跑造型”拖进状态 1 的空槽，再用下拉框选中奔跑。
    const state1 = script.locator('[data-id="g3t30"] > path.blocklyPath').first()
    await state1.evaluate(element => element.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' }))
    const slot = (await state1.boundingBox())!
    const fresh = await pickBlock(frame, /外观|Looks/, /换成.*造型/)
    const freshBox = (await fresh.boundingBox())!
    await drag(page, fresh, slot.x + 8, slot.y + 40 + freshBox.height / 2)
    const switches = script.locator('.looks_switchcostumeto')
    const ids = await switches.evaluateAll(nodes => nodes.map(node => node.getAttribute('data-id')))
    const index = ids.findIndex(id => id && !['g3t5', 'g3t28', 'g3t36'].includes(id))
    expect(index, `积木 id：${ids.join(',')}`).toBeGreaterThan(-1)
    const state1Switch = switches.nth(index)
    const state1Id = (await state1Switch.getAttribute('data-id'))!
    // 拖放落点受工作台滚动/吸附时序影响：新积木偶发落在绿旗积木堆叠下方，
    // 此时下拉框被遮挡、点击永远无法成功（#604/#606 日志：441 次重试仍被
    // g3t39 拦截，单测 240 秒超时）。落点校验 + 有界重拖，不放宽断言、
    // 不重试断言本身；重拖后仍被遮挡则由原 pickCostume 点击如实失败。
    for (let attempt = 0; attempt < 3; attempt++) {
      if (await isFieldClickable(state1Switch)) break
      const retrySlot = (await state1.boundingBox())!
      const retryBox = (await state1Switch.boundingBox())!
      await drag(page, state1Switch, retrySlot.x + 8, retrySlot.y + 40 + retryBox.height / 2)
    }
    await pickCostume(frame, state1Switch, '奔跑')

    // 1. 状态 2 的下拉框从待机改成受伤。
    await pickCostume(frame, script.locator('[data-id="g3t36"]'), '受伤')

    await check(page).click()
    await expect(page.getByRole('status')).toContainText('✓ 知识·状态在 1 和 2 之间切换', { timeout: 30_000 })
    await expect(page.getByRole('status')).toContainText('✓ 任务·三种造型都出现', { timeout: 30_000 })
    await expect(page.getByText(/第 2 \/ 3 关/)).toBeVisible()

    // 2. 保存后刷新重开，两块造型积木都还在。
    await page.getByRole('button', { name: '保存', exact: true }).click()
    await expect(page.getByRole('status')).toContainText('作品已保存到本机')
    await page.reload()
    await expect(check(page)).toBeEnabled({ timeout: 45_000 })
    await expect(page.getByText(/第 2 \/ 3 关/)).toBeVisible()
    await frame.getByRole('button', { name: '主角', exact: true }).click()
    await expect(workspace(gui(page)).getByText('奔跑', { exact: true })).toBeVisible()
    await expect(workspace(gui(page)).getByText('受伤', { exact: true })).toBeVisible()

    // 3. 把奔跑改回待机必须重新检查失败，改回来又能看到造型通过。
    await pickCostume(frame, script.locator('[data-id="' + state1Id + '"]'), '待机')
    await check(page).click()
    await expect(page.getByRole('status')).toContainText('先选择你的预测')
    await page.getByLabel('受伤时按右方向键，主角应该移动吗？').selectOption('不应该移动')
    await check(page).click()
    await expect(page.getByRole('status')).toContainText('✗ 任务·三种造型都出现', { timeout: 30_000 })
    await collapse(page)
    await pickCostume(frame, script.locator('[data-id="' + state1Id + '"]'), '奔跑')
    await check(page).click()
    await expect(page.getByRole('status')).toContainText('✓ 任务·三种造型都出现', { timeout: 30_000 })
    await expect(page.getByRole('status')).toContainText('受伤时不再向右移动', { timeout: 30_000 })

    if (process.env.GOLDEN_EVIDENCE_DIR) {
      await mkdir(process.env.GOLDEN_EVIDENCE_DIR, { recursive: true })
      await page.screenshot({ path: `${process.env.GOLDEN_EVIDENCE_DIR}/l04-edited.png`, fullPage: true })
    }
  })
})

/** 下拉框中心点是否真实落在该积木自身上（未被别的积木遮挡）。 */
async function isFieldClickable(block: import('@playwright/test').Locator) {
  const field = block.locator('.blocklyEditableField').first()
  return field.evaluate((element) => {
    const rect = element.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return false
    const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)
    return Boolean(hit && element.contains(hit))
  })
}

async function pickCostume(frame: FrameLocator, block: import('@playwright/test').Locator, costume: string) {
  await block.locator('.blocklyEditableField').first().click()
  const menu = frame.locator('.blocklyDropDownDiv .blocklyMenuItem').filter({ hasText: costume })
  await expect(menu).toBeVisible()
  await menu.click()
  await expect(block.getByText(costume, { exact: true })).toBeVisible()
}
