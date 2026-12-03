import { expect, test, type Page } from '@playwright/test'

/**
 * OPS-063 扩展验收：G0-U2 / G0-U3 课后练习。
 * 事件页通过角色切换编辑真实脚本，运行由 checkEventGoal 判定；
 * 网格循环页通过现有“重复”工具按钮拼程序，运行由 runGridProgram 判定。
 */
const BASE = process.env.PRACTICE_E2E_BASE ?? 'http://127.0.0.1:3500'

test.use({ baseURL: BASE })

async function build(page: Page, types: string[]) {
  await page.getByTestId('lesson-clear-program').click()
  for (const type of types) await page.getByTestId(`lesson-add-${type}`).click()
}

async function buildRepeat(page: Page, times: number, types: string[]) {
  await page.getByTestId('lesson-clear-program').click()
  await page.getByTestId('lesson-add-when_start').click()
  await page.getByTestId('lesson-add-repeat_times').click()
  await page.getByTestId(`lesson-repeat-times-${times}`).click()
  for (const type of types) await page.getByTestId(`lesson-add-${type}`).click()
}

async function waitWorkspace(page: Page) {
  await expect(page.getByTestId('lesson-blockly-workspace').locator('svg.blocklySvg')).toBeVisible({ timeout: 60_000 })
}

test('OPS-063 事件基础：点角色唤醒，真实失败后修复', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'desktop functional pass')
  await page.goto('/learn/practice/G0-U2-L01')
  await expect(page.getByTestId('practice-runner-basic')).toBeVisible({ timeout: 30_000 })
  await waitWorkspace(page)
  await expect(page.getByTestId('practice-actor-fox')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('event-stage')).toBeVisible()

  // Empty starter: clicking the fox is checked and nothing happens.
  await page.getByTestId('practice-run').click()
  await expect(page.getByTestId('practice-run-status')).toHaveAttribute('data-failure', 'nothing_happened', { timeout: 10_000 })
  await expect(page.getByTestId('practice-pass')).toHaveCount(0)

  await build(page, ['when_clicked', 'wake_up', 'say_hello'])
  await page.getByTestId('practice-run').click()
  await expect(page.getByTestId('practice-pass')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByTestId('practice-save-state')).toHaveAttribute('data-state', 'saved')
  await page.screenshot({ path: testInfo.outputPath('G0-U2-L01-basic-desktop-passed.png'), fullPage: true })

  // Reload restores the per-character scripts from the practice-only key.
  await page.reload()
  await waitWorkspace(page)
  await expect(page.getByTestId('practice-run-status')).toContainText('已恢复', { timeout: 10_000 })
  await expect(page.getByTestId('practice-actor-fox')).toHaveAttribute('aria-pressed', 'true')
  await page.getByTestId('practice-run').click()
  await expect(page.getByTestId('practice-pass')).toBeVisible({ timeout: 15_000 })

  // Switching actor keeps the fox script and gives the rabbit an empty workspace.
  await page.getByTestId('practice-actor-rabbit').click()
  await expect(page.getByTestId('practice-actor-rabbit')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('lesson-add-when_clicked')).toBeVisible()
})

test('OPS-063 事件创作：选嘉宾、铃声接力、作品中心重开', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'desktop functional pass')
  await page.goto('/learn/practice/G0-U2-L06?exercise=G0-U2-L06%2Fcreative')
  await expect(page.getByTestId('practice-runner-creative')).toBeVisible({ timeout: 30_000 })
  await waitWorkspace(page)

  await page.getByTestId('practice-goal-choices').getByRole('button', { name: '小青蛙' }).click()
  await expect(page.getByTestId('practice-actor-bird')).toBeVisible()
  // The rabbit's bell setup is fixed by the exercise; the child only writes the guest script.
  await page.getByTestId('practice-actor-frog').click()
  await build(page, ['when_bell', 'enter_stage', 'say_hello'])
  await page.getByTestId('practice-work-title').fill('青蛙嘉宾见面会')
  await page.getByTestId('practice-run').click()
  await expect(page.getByTestId('practice-pass')).toBeVisible({ timeout: 15_000 })
  await page.getByTestId('practice-save').click()
  await expect(page.getByTestId('practice-save-state')).toHaveAttribute('data-state', 'saved')
  await page.screenshot({ path: testInfo.outputPath('G0-U2-L06-creative-desktop-passed.png'), fullPage: true })

  await page.goto('/learn/portfolio')
  await expect(page.getByText('青蛙嘉宾见面会').first()).toBeVisible({ timeout: 30_000 })
  await page.getByRole('link', { name: '继续编辑作品 →' }).first().click()
  await expect(page.getByTestId('practice-tab-creative')).toHaveAttribute('aria-pressed', 'true')
  await waitWorkspace(page)
  await expect(page.getByTestId('practice-run-status')).toContainText('已恢复', { timeout: 10_000 })
})

test('OPS-063 网格循环：重复 4 次印蓝红脚印', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'desktop functional pass')
  await page.goto('/learn/practice/G0-U3-L01')
  await expect(page.getByTestId('practice-runner-basic')).toBeVisible({ timeout: 30_000 })
  await waitWorkspace(page)

  await buildRepeat(page, 4, ['stamp_blue', 'move_forward', 'stamp_red', 'move_forward'])
  await page.getByTestId('practice-run').click()
  await expect(page.getByTestId('practice-run-status')).toContainText('通过', { timeout: 15_000 })
  await expect(page.getByTestId('practice-pass')).toBeVisible({ timeout: 20_000 })
  await page.screenshot({ path: testInfo.outputPath('G0-U3-L01-basic-desktop-passed.png'), fullPage: true })
})

test('OPS-063 事件循环：两只萤火虫同步闪两下', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'desktop functional pass')
  await page.goto('/learn/practice/G0-U3-L04?exercise=G0-U3-L04%2Fcreative')
  await expect(page.getByTestId('practice-runner-creative')).toBeVisible({ timeout: 30_000 })
  await waitWorkspace(page)

  await page.getByTestId('practice-actor-firefly_a').click()
  await buildRepeat(page, 2, ['glow_on', 'glow_off'])
  await page.getByTestId('practice-actor-firefly_b').click()
  await buildRepeat(page, 2, ['glow_on', 'glow_off'])
  await page.getByTestId('practice-run').click()
  await expect(page.getByTestId('practice-pass')).toBeVisible({ timeout: 20_000 })
  await page.screenshot({ path: testInfo.outputPath('G0-U3-L04-creative-desktop-passed.png'), fullPage: true })
})

test('OPS-063 单元项目：G0-U2 见面会与 G0-U3 花园循环真实通过', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'desktop functional pass')

  await page.goto('/learn/practice/unit/G0-U2')
  await expect(page.getByTestId('practice-runner-creative')).toBeVisible({ timeout: 30_000 })
  await waitWorkspace(page)
  await page.getByTestId('practice-actor-fox').click()
  await build(page, ['when_start', 'enter_stage', 'say_hello'])
  await page.getByTestId('practice-actor-rabbit').click()
  await build(page, ['when_clicked', 'send_bell'])
  await page.getByTestId('practice-actor-bird').click()
  await build(page, ['when_bell', 'enter_stage', 'say_hello'])
  await page.getByTestId('practice-actor-frog').click()
  await build(page, ['when_bell', 'enter_stage', 'say_hello'])
  await page.getByTestId('practice-run').click()
  await expect(page.getByTestId('practice-pass')).toBeVisible({ timeout: 20_000 })
  await page.screenshot({ path: testInfo.outputPath('G0-U2-project-desktop-passed.png'), fullPage: true })

  await page.goto('/learn/practice/unit/G0-U3')
  await expect(page.getByTestId('practice-runner-creative')).toBeVisible({ timeout: 30_000 })
  await waitWorkspace(page)
  await buildRepeat(page, 4, ['jump_forward', 'water_plant'])
  await page.getByTestId('practice-run').click()
  await expect(page.getByTestId('practice-pass')).toBeVisible({ timeout: 20_000 })
  await page.screenshot({ path: testInfo.outputPath('G0-U3-project-desktop-passed.png'), fullPage: true })
})

test('OPS-063 围栏边界：次数不足真实失败，改对后通过，停止后可重跑', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'desktop functional pass')
  await page.goto('/learn/practice/G0-U3-L05?exercise=G0-U3-L05%2Fadvanced')
  await expect(page.getByTestId('practice-runner-advanced')).toBeVisible({ timeout: 30_000 })
  await waitWorkspace(page)

  // Starter repeats only three sides: the fence keeps a gap.
  await page.getByTestId('practice-run').click()
  await expect(page.getByTestId('practice-run-status')).toHaveAttribute('data-failure', 'wrong_route', { timeout: 10_000 })
  await expect(page.getByTestId('practice-pass')).toHaveCount(0)

  await buildRepeat(page, 4, ['move_forward', 'move_forward', 'move_forward', 'turn_right'])
  await page.getByTestId('practice-run').click()
  await expect(page.getByTestId('practice-pass')).toBeVisible({ timeout: 20_000 })
  await page.getByTestId('practice-stop').click()
  await expect(page.getByTestId('practice-pass')).toHaveCount(0)
  await page.getByTestId('practice-run').click()
  await expect(page.getByTestId('practice-pass')).toBeVisible({ timeout: 20_000 })
  await page.screenshot({ path: testInfo.outputPath('G0-U3-L05-advanced-desktop-passed.png'), fullPage: true })
})

for (const viewport of [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'phone', width: 375, height: 812 },
]) {
  test(`OPS-063 事件页三断点无横向溢出 @ ${viewport.name}`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height })
    await page.goto('/learn/practice/G0-U2-L06?exercise=G0-U2-L06%2Fcreative')
    await expect(page.getByTestId('practice-runner-creative')).toBeVisible({ timeout: 30_000 })
    await expect(page.getByTestId('practice-actor-bird')).toBeVisible()
    await expect(page.getByTestId('practice-run')).toBeVisible()
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow).toBeLessThanOrEqual(1)
    await page.screenshot({ path: testInfo.outputPath(`G0-U2-L06-${viewport.name}.png`), fullPage: true })
  })
}
