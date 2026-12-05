import { mkdir } from 'node:fs/promises'
import { expect, test, type FrameLocator, type Locator, type Page } from '@playwright/test'
import { drag } from './_fixtures/scratch-block-drag'

const url = '/learn/scratch-lab/G3-U1-L01/golden'
const gui = (page: Page) => page.frameLocator('iframe[title="Scratch 完整课程编辑器"]')
const workspace = (frame: FrameLocator) => frame.locator('svg.blocklySvg .blocklyBlockCanvas').first()
const check = (page: Page) => page.getByRole('button', { name: '检查任务' })
const collapse = (page: Page) => page.getByRole('button', { name: '收起指引' }).click()

test.describe('G3-U1-L01 用自制积木画图', () => {
  test.skip(!process.env.G3_GOLDEN_E2E, '需要真实 Scratch GUI：设置 G3_GOLDEN_E2E=1 与 SCRATCH_CREATE_GUI_URL')

  test('把尺寸参数拖进移动积木，改尺寸序列，判定、保存、刷新与恢复', async ({ page }) => {
    test.setTimeout(240_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(url)
    await expect(check(page)).toBeEnabled({ timeout: 45_000 })
    await expect(gui(page).getByRole('button', { name: '画笔', exact: true })).toBeVisible({ timeout: 30_000 })
    await expect(page.getByText(/第 1 \/ 3 关/)).toBeVisible()

    // 正：起手就是错误示范，六颗星一样大。
    await check(page).click()
    await expect(page.getByRole('status')).toContainText('还差一点', { timeout: 30_000 })
    await collapse(page)

    const frame = gui(page)
    const script = workspace(frame)

    // 0. 把定义旁的 size 参数积木拖进“移动 20 步”的数字槽，替换写死的 20。
    const move = script.locator('[data-id="move_star"]')
    const sizeArg = script.locator('[data-id="arg_size"]')
    await expect(sizeArg).toBeVisible()
    await dragOver(page, sizeArg, move.getByText('20', { exact: true }))
    // 落点偶发未命中数字槽：替换未发生时重拖一次（重测落点坐标），
    // 再由原断言判定，不放宽、不删断言。
    if ((await move.getByText('20', { exact: true }).count()) > 0) {
      await page.waitForTimeout(500)
      if ((await move.getByText('20', { exact: true }).count()) > 0) {
        await dragOver(page, sizeArg, move.getByText('20', { exact: true }))
      }
    }
    await expect(move.getByText('20', { exact: true })).toHaveCount(0)
    await expect(move.getByText('size', { exact: true })).toBeVisible()

    await check(page).click()
    await expect(page.getByRole('status')).toContainText('六面旗各调用一次', { timeout: 30_000 })
    await expect(page.getByRole('status')).toContainText('移动步数跟着尺寸参数走', { timeout: 30_000 })
    await expect(page.getByText(/第 2 \/ 3 关/)).toBeVisible()
    await page.getByLabel('改变起始尺寸和每次的增量以后，星星会怎样？').selectOption('每颗星的线条长度跟着新尺寸变化')
    await collapse(page)

    // 1. 改尺寸序列：从 30 开始、每次加 10。
    await scrollWorkspaceTop(page)
    await editNumber(page, 'set_size', '20', '30')
    await editNumber(page, 'change_size', '20', '10')
    await check(page).click()
    await expect(page.getByRole('status')).toContainText('尺寸序列已重新设计', { timeout: 30_000 })
    await expect(page.getByRole('status')).toContainText('30 → 40 → 50 → 60 → 70 → 80', { timeout: 30_000 })
    await expect(page.getByText(/第 3 \/ 3 关/)).toBeVisible()

    // 2. 保存后刷新重开，改好的尺寸和新进度都在。
    await page.getByRole('button', { name: '保存', exact: true }).click()
    await expect(page.getByRole('status')).toContainText('作品已保存到本机')
    await page.reload()
    await expect(check(page)).toBeEnabled({ timeout: 45_000 })
    await expect(page.getByText(/第 3 \/ 3 关/)).toBeVisible()
    await expect(workspace(gui(page)).locator('[data-id="set_size"]').getByText('30', { exact: true })).toBeVisible()
    await expect(workspace(gui(page)).locator('[data-id="move_star"]').locator('[data-id="arg_size"]')).toHaveCount(1)

    // 3. 第三关还缺颜色参数：把尺寸改坏会失败，改回保存后作品仍是同一份。
    await frame.getByRole('button', { name: '画笔', exact: true }).click()
    await editNumber(page, 'set_size', '30', '20')
    await check(page).click()
    await expect(page.getByRole('status')).toContainText('还差一点', { timeout: 30_000 })
    await expect(page.getByRole('status')).toContainText('自制积木多了一个颜色参数', { timeout: 30_000 })
    await editNumber(page, 'set_size', '20', '30')
    await page.getByRole('button', { name: '保存', exact: true }).click()
    await expect(page.getByRole('status')).toContainText('作品已保存到本机')
    await page.reload()
    await expect(check(page)).toBeEnabled({ timeout: 45_000 })
    await expect(page.getByText(/第 3 \/ 3 关/)).toBeVisible()
    await expect(workspace(gui(page)).locator('[data-id="set_size"]').getByText('30', { exact: true })).toBeVisible()

    if (process.env.GOLDEN_EVIDENCE_DIR) {
      await mkdir(process.env.GOLDEN_EVIDENCE_DIR, { recursive: true })
      await page.screenshot({ path: `${process.env.GOLDEN_EVIDENCE_DIR}/l01-edited.png`, fullPage: true })
    }
  })
})

async function editNumber(page: Page, blockId: string, from: string, to: string) {
  const block = workspace(gui(page)).locator('[data-id="' + blockId + '"]')
  await block.locator(':scope > g.math_number').first().getByText(from, { exact: true }).click()
  const input = gui(page).locator('input.blocklyHtmlInput')
  await input.fill(to)
  await input.press('Enter')
  await expect(block.locator(':scope > g.math_number').first().getByText(to, { exact: true })).toBeVisible()
}

async function dragOver(page: Page, source: Locator, target: Locator) {
  const box = (await target.boundingBox())!
  await drag(page, source, box.x + box.width / 2, box.y + box.height / 2)
}

async function scrollWorkspaceTop(page: Page) {
  const box = (await workspace(gui(page)).boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.wheel(0, -3000)
}
