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
    // 先把遮挡源 g3t39 绿旗堆栈移开（第 3 轮换方向，不再同坐标重拖，见 moveFlagStackDown）。
    await moveFlagStackDown(page, frame)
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
    // 拖放会顶开 g3t23 堆栈，字段落点随之浮动；若移开绿旗后仍被遮挡（移动
    // 不到位或其他遮挡源），把装着新积木的 g3t23 堆栈整体右移，带字段离开
    // 遮挡区——不再重拖新积木：同坐标重拖改变不了吸附后的落点（第 2 轮已证实）。
    for (let nudge = 0; nudge < 2; nudge++) {
      if (await isFieldClickable(state1Switch)) break
      await nudgeStackRight(page, frame, 'g3t23', 200)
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

/** 工作区画布的缩放倍数（工作区单位 → 视口 px）。 */
async function workspaceScale(frame: FrameLocator): Promise<number> {
  const transform = (await frame.locator('svg.blocklySvg .blocklyBlockCanvas').first().getAttribute('transform')) ?? ''
  return Number(/scale\(([\d.]+)\)/.exec(transform)?.[1] ?? 1)
}

/** g3t39 堆栈顶在工作区坐标中的 y（量移动是否到位的依据，与滚动无关）。 */
async function flagStackWorkspaceY(frame: FrameLocator): Promise<number> {
  const transform = (await frame.locator('svg.blocklySvg .blocklyBlockCanvas').first().locator('[data-id="g3t39"]').getAttribute('transform')) ?? ''
  return Number(/translate\([^,]+,\s*([^)]+)\)/.exec(transform)?.[1] ?? NaN)
}

/**
 * 把 g3t39 绿旗堆栈整体下移 400 工作区单位（抓帽积木路径拖动，堆栈不断开）。
 *
 * 遮挡几何（CI run 46873489888 日志 + 本地真实 Chrome 实测）：
 * - 被点的下拉框属于新拖入的造型积木，它已正确吸附进 g3t30 子槽（本地实测
 *   祖先链 g3t30 → g3t25 → g3t24 → g3t23），字段中心工作区坐标约 (490, 575)。
 * - 拦截者是 g3t39 绿旗帽积木的实心路径，工作区矩形 x 30..472、y 400..464。
 *   本地字段落在该矩形右下方（x 差约 15、y 差约 110），但拖放会顶开 g3t23
 *   堆栈（本地实测 +65..+73 x、-12..-15 y），顶开量随 runner 时序变化；
 *   CI 失败反推顶开量约 (-18+, -111+)，正好把字段顶进该矩形内，之后 447 次
 *   点击重试全部被同一路径拦截、单测 240 秒超时。失败的是点击目标本身被
 *   遮挡，不是拖放落点被遮挡——落点仍在槽位附近。
 * - 第 2 轮的同坐标重拖无效：吸附后落点由槽位决定，重拖落回同一位置。
 * 因此换方向：先把遮挡源整个移开再拖新积木。下移 400 单位后帽路径落在
 * y 800..864，字段标称 y 575、顶开量以拖入积木尺寸计不过约 150，仍有
 * 75 单位以上净空。抓帽积木路径而非堆栈根：根的中部抓点落在嵌套积木
 * （重复执行）上、拖动语义不明确；抓顶积木本地实测两次均分毫不差
 * （+100 视口 px = +148.15 工作区单位）。
 * 判定器只读程序语义（造型时间线、状态变量、移动记录），不读积木位置，
 * 移堆栈不影响判定；保存/刷新只核对造型文字，同样不受影响。
 */
async function moveFlagStackDown(page: Page, frame: FrameLocator) {
  const script = workspace(frame)
  const hat = script.locator('[data-id="g3t39"] > path.blocklyPath').first()
  await hat.evaluate((element) => element.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' }))
  const before = await flagStackWorkspaceY(frame)
  const scale = await workspaceScale(frame)
  for (let attempt = 0; attempt < 2; attempt++) {
    const moved = (await flagStackWorkspaceY(frame)) - before
    if (moved >= 250) break
    const box = (await hat.boundingBox())!
    // 鼠标终点须留在 900 高视口内（留 40px 裕量）：超出 iframe 的鼠标事件
    // 到不了工作区，拖动会失控。一次没移够再补一次；仍不够由后续 hit-test
    // + 右移兜底，不在此处抛错掩盖原测试。
    const gripY = box.y + box.height / 2
    const remainingWs = 400 - Math.max(0, moved)
    const deltaVp = Math.max(0, Math.min(remainingWs * scale, 860 - gripY))
    if (deltaVp <= 0) break
    await drag(page, hat, box.x, box.y + deltaVp + box.height / 2)
  }
}

/** 把指定堆栈整体右移（抓帽积木路径，堆栈不断开），带其中的字段离开遮挡区。 */
async function nudgeStackRight(page: Page, frame: FrameLocator, blockId: string, viewportDelta: number) {
  const script = workspace(frame)
  const hat = script.locator(`[data-id="${blockId}"] > path.blocklyPath`).first()
  await hat.evaluate((element) => element.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' }))
  const box = (await hat.boundingBox())!
  await drag(page, hat, box.x + viewportDelta, box.y + box.height / 2)
}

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
