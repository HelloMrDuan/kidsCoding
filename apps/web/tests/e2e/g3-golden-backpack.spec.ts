import { mkdir, readFile } from 'node:fs/promises'
import { expect, test, type FrameLocator, type Locator, type Page } from '@playwright/test'
import JSZip from 'jszip'
import { drag, pickBlock } from './_fixtures/scratch-block-drag'
import { expectUnifiedCompletion } from './_fixtures/unified-completion'

const url = '/learn/scratch-lab/G3-U1-L03/golden'
const gui = (page: Page) => page.frameLocator('iframe[title="Scratch 完整课程编辑器"]')
const workspace = (frame: FrameLocator) => frame.locator('svg.blocklySvg .blocklyBlockCanvas').first()
const check = (page: Page) => page.getByRole('button', { name: '检查任务' })
const collapse = (page: Page) => page.getByRole('button', { name: '收起指引' }).click()

test.describe('G3-U1-L03 列表管理背包', () => {
  test.skip(!process.env.G3_GOLDEN_E2E, '需要真实 Scratch GUI：设置 G3_GOLDEN_E2E=1 与 SCRATCH_CREATE_GUI_URL')

  test('真实拖积木整理背包，判定、保存、刷新与恢复', async ({ page }) => {
    test.setTimeout(240_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(url)
    await expect(check(page)).toBeEnabled({ timeout: 45_000 })
    await expect(gui(page).getByRole('button', { name: '管理员', exact: true })).toBeVisible({ timeout: 30_000 })
    await expect(page.getByText(/第 1 \/ 3 关/)).toBeVisible()

    await check(page).click()
    await expect(page.getByRole('status')).toContainText('背包还没有达到本步要求', { timeout: 30_000 })
    await collapse(page)

    const frame = gui(page)
    const script = workspace(frame)

    // 0. 把写错的“绳子”改成“绳索”。
    await editField(page, script.locator('[data-id="g3t3"]').locator('.blocklyEditableField').first(), '绳索')

    // 1. 从变量分类拖入“将……加入背包”，把空槽填成钥匙。
    const add = await pickBlock(frame, /变量|Variables?/, /将.*加入/)
    await below(page, add, script.locator('[data-id="g3t3"]'))
    const added = script.locator('.data_addtolist').last()
    await expect(added).toBeVisible()
    await editField(page, added.locator('.blocklyEditableField').first(), '钥匙')
    await expect(script.getByText('钥匙', { exact: true })).toBeVisible()

    await check(page).click()
    await expect(page.getByRole('status')).toContainText('背包顺序正确', { timeout: 30_000 })
    await expect(page.getByText(/第 2 \/ 3 关/)).toBeVisible()
    await page.getByLabel('删除第 2 项以后，钥匙会排在第几项？').selectOption('第 2 项')
    await collapse(page)

    // 2. 拖入“删除第几项”，取走第 2 项绳索。
    const remove = await pickBlock(frame, /变量|Variables?/, /删除.*第/)
    await below(page, remove, script.locator('[data-id="g3t3"]'))
    const removal = script.locator('.data_deleteoflist').last()
    await expect(removal).toBeVisible()
    await editField(page, removal.locator('.blocklyEditableField').first(), '2')
    await check(page).click()
    await expect(page.getByRole('status')).toContainText('按位置取出', { timeout: 30_000 })
    await expect(page.getByText(/第 3 \/ 3 关/)).toBeVisible()
    await collapse(page)

    // 3. 在绿旗下面先清空背包，再连续运行。
    const clear = await pickBlock(frame, /变量|Variables?/, /全部项目/)
    await above(page, clear, script.locator('[data-id="g3t2"]'))
    await check(page).click()
    await expect(page.getByRole('status')).toContainText('重复运行也不会乱', { timeout: 30_000 })
    await expect(page.getByText('背包整理完成')).toBeVisible()
    // OPS-082: G3 Golden 发布阶段已登记统一进度。
    await expectUnifiedCompletion(page, 'G3-U1-L03')

    const archived = await exportBytes(page)
    const projectBlocks = await blocks(page)
    expect(Object.values(projectBlocks).some(block => block.opcode === 'data_deletealloflist'
      || (block.opcode === 'data_deleteoflist' && block.inputs?.INDEX?.[1]?.[1] === 'all'))).toBe(true)

    // 4. 保存后刷新重开，作品与完成状态都在。
    await page.getByRole('button', { name: '保存', exact: true }).click()
    await expect(page.getByRole('status')).toContainText('作品已保存到本机')
    await page.reload()
    await expect(check(page)).toBeEnabled({ timeout: 45_000 })
    await expect(page.getByText('背包整理完成')).toBeVisible()
    await expect(page.getByText(/第 3 \/ 3 关/)).toBeVisible()

    // 5. 改坏删除位置后必须重新检查；再改回来恢复完成。
    await collapse(page)
    await frame.getByRole('button', { name: '管理员', exact: true }).click()
    const deleteId = await findBlockId(page, block => block.opcode === 'data_deleteoflist' && block.inputs?.INDEX?.[1]?.[1] === '2')
    await editNumber(page, deleteId, '2', '1')
    await expect(page.getByText(/当前作品待重新检查/)).toBeVisible()
    await check(page).click()
    await expect(page.getByRole('status')).toContainText('背包还没有达到本步要求', { timeout: 30_000 })
    await page.getByRole('button', { name: '保存', exact: true }).click()
    // 保存是异步的（身份核验发布门 + IndexedDB 落盘）：必须等保存完成
    // 状态再刷新，否则刷新会中止在途保存，旧的完成记录被恢复。
    await expect(page.getByRole('status')).toContainText('作品已保存到本机')
    await page.reload()
    await expect(check(page)).toBeEnabled({ timeout: 45_000 })
    await expect(page.getByText('背包整理完成')).toHaveCount(0)
    await expect(page.getByText(/当前作品待重新检查/)).toBeVisible()
    await collapse(page)
    await frame.getByRole('button', { name: '管理员', exact: true }).click()
    await editNumber(page, deleteId, '1', '2')
    await check(page).click()
    await expect(page.getByRole('status')).toContainText('重复运行也不会乱', { timeout: 30_000 })
    await expect(page.getByText('背包整理完成')).toBeVisible()

    // 6. 导入已完成的作品：编辑器从第一关重新验证，三关都能重新通过并恢复完成状态。
    await page.locator('input[accept=".sb3"]').setInputFiles({ name: 'backpack.sb3', buffer: archived, mimeType: 'application/octet-stream' })
    await expect(page.getByRole('status')).toContainText('作品已导入')
    await expect(page.getByText(/第 1 \/ 3 关/)).toBeVisible()
    await check(page).click()
    await expect(page.getByRole('status')).toContainText('背包顺序正确', { timeout: 30_000 })
    await expect(page.getByText(/第 2 \/ 3 关/)).toBeVisible()
    await page.getByLabel('删除第 2 项以后，钥匙会排在第几项？').selectOption('第 2 项')
    await check(page).click()
    await expect(page.getByRole('status')).toContainText('按位置取出', { timeout: 30_000 })
    await expect(page.getByText(/第 3 \/ 3 关/)).toBeVisible()
    await check(page).click()
    await expect(page.getByRole('status')).toContainText('重复运行也不会乱', { timeout: 30_000 })
    await expect(page.getByText('背包整理完成')).toBeVisible()

    if (process.env.GOLDEN_EVIDENCE_DIR) {
      await mkdir(process.env.GOLDEN_EVIDENCE_DIR, { recursive: true })
      await page.screenshot({ path: `${process.env.GOLDEN_EVIDENCE_DIR}/l03-completed.png`, fullPage: true })
    }
  })
})

async function editField(page: Page, field: Locator, value: string) {
  await field.click()
  const input = page.frameLocator('iframe[title="Scratch 完整课程编辑器"]').locator('input.blocklyHtmlInput')
  await input.fill(value)
  await input.press('Enter')
}

async function editNumber(page: Page, blockId: string, from: string, to: string) {
  const block = workspace(gui(page)).locator('[data-id="' + blockId + '"]')
  await block.getByText(from, { exact: true }).first().click()
  const input = gui(page).locator('input.blocklyHtmlInput')
  await input.fill(to)
  await input.press('Enter')
  await expect(block.getByText(to, { exact: true }).first()).toBeVisible()
}

async function below(page: Page, source: Locator, anchor: Locator) {
  const outline = anchor.locator(':scope > path.blocklyPath').first()
  await outline.evaluate(element => element.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' }))
  const target = (await outline.boundingBox())!
  const grip = (await source.boundingBox())!
  await drag(page, source, target.x, target.y + target.height + grip.height / 2 - 4)
}

// 把积木接到 anchor 顶部连接口的上方：积木底部的缺口落到 anchor 顶边上。
async function above(page: Page, source: Locator, anchor: Locator) {
  const outline = anchor.locator(':scope > path.blocklyPath').first()
  await outline.evaluate(element => element.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' }))
  const target = (await outline.boundingBox())!
  const grip = (await source.boundingBox())!
  await drag(page, source, target.x, target.y - grip.height / 2 + 8)
}

type ScratchBlock = { opcode: string; next: string | null; inputs?: Record<string, unknown[]> }

async function exportBytes(page: Page) {
  const received = page.waitForEvent('download')
  await page.getByRole('button', { name: '导出 .sb3' }).click()
  return readFile((await (await received).path())!)
}

async function blocks(page: Page) {
  const archive = await JSZip.loadAsync(await exportBytes(page))
  const project = JSON.parse(await archive.file('project.json')!.async('string'))
  return project.targets.find((target: { name: string }) => target.name === '管理员').blocks as Record<string, ScratchBlock>
}

async function findBlockId(page: Page, predicate: (block: ScratchBlock) => boolean) {
  const entries = Object.entries(await blocks(page))
  return entries.find(([, block]) => predicate(block))![0]
}
