import { expect, test, type Page } from '@playwright/test'

/**
 * OPS-063 扩展验收：G0-U2 / G0-U3 课后练习。
 * 事件页通过角色切换编辑真实脚本，运行由 checkEventGoal 判定；
 * 网格循环页通过现有“重复”工具按钮拼程序，运行由 runGridProgram 判定。
 *
 * OPS-088：练习页迁入 V3 工作台。断言语义不变，只换成 V3 节点：
 * “给谁拼”选择 event-edit-*（aria-selected），舞台角色 event-actor-*；
 * 运行 / 停止 ws-run-toggle；通过 / 失败码读外框 practice-status 的
 * data-run / data-failure；保存状态 studio-save-chip；恢复 studio-save-message。
 */
const BASE = process.env.PRACTICE_E2E_BASE ?? 'http://127.0.0.1:3500'

test.use({ baseURL: BASE })

/** V3 把点按添加工具收在折叠区里，孩子先展开再用（同 grid-lab / g1-golden-story）。 */
async function openBlockTools(page: Page) {
  const tools = page.getByTestId('golden-block-tools')
  if (!(await tools.evaluate((el) => (el.parentElement as HTMLDetailsElement).open))) await tools.click()
}

/** V3 的“保存作品”收在“积木清单与保存”折叠区里：先展开，再点保存。 */
async function saveWork(page: Page) {
  const details = page.locator('details:has([data-testid="grid-save"])')
  if (!(await details.evaluate((el) => (el as HTMLDetailsElement).open))) await details.locator('summary').first().click()
  await page.getByTestId('grid-save').click()
}

async function build(page: Page, types: string[]) {
  await openBlockTools(page)
  await page.getByTestId('lesson-clear-program').click()
  for (const type of types) await page.getByTestId(`lesson-add-${type}`).click()
}

async function buildRepeat(page: Page, times: number, types: string[]) {
  await openBlockTools(page)
  await page.getByTestId('lesson-clear-program').click()
  await page.getByTestId('lesson-add-when_start').click()
  await page.getByTestId('lesson-add-repeat_times').click()
  await page.getByTestId(`lesson-repeat-times-${times}`).click()
  for (const type of types) await page.getByTestId(`lesson-add-${type}`).click()
}

async function waitWorkspace(page: Page) {
  await expect(page.getByTestId('lesson-blockly-workspace').locator('svg.blocklySvg')).toBeVisible({ timeout: 60_000 })
}

async function run(page: Page) {
  await page.getByTestId('ws-run-toggle').click()
}

function status(page: Page) {
  return page.getByTestId('practice-status')
}

async function editActor(page: Page, actor: string) {
  await page.getByTestId(`event-edit-${actor}`).click()
  await expect(page.getByTestId(`event-edit-${actor}`)).toHaveAttribute('aria-selected', 'true')
}

/** 手机断点下 V3 分栏只显示一栏：/learn/practice/* 用页内分栏切换按钮。 */
async function showPane(page: Page, pane: 'task' | 'code' | 'stage') {
  const tabs = page.getByTestId('v3-mobiletabs')
  if (await tabs.isVisible()) await page.getByTestId(`v3-pane-${pane}`).click()
}

test('OPS-063 事件基础：点角色唤醒，真实失败后修复', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'desktop functional pass')
  await page.goto('/learn/practice/G0-U2-L01')
  await expect(page.getByTestId('practice-runner-basic')).toBeVisible({ timeout: 30_000 })
  await waitWorkspace(page)
  await expect(page.getByTestId('event-edit-fox')).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByTestId('event-stage')).toBeVisible()

  // Empty starter: clicking the fox is checked and nothing happens.
  await run(page)
  await expect(status(page)).toHaveAttribute('data-failure', 'nothing_happened', { timeout: 10_000 })
  await expect(status(page)).toHaveAttribute('data-run', 'failed')

  await build(page, ['when_clicked', 'wake_up', 'say_hello'])
  await run(page)
  await expect(status(page)).toHaveAttribute('data-run', 'passed', { timeout: 15_000 })
  await expect(page.getByTestId('studio-save-chip')).toHaveAttribute('data-state', 'saved')
  await page.screenshot({ path: testInfo.outputPath('G0-U2-L01-basic-desktop-passed.png'), fullPage: true })

  // Reload restores the per-character scripts from the practice-only key.
  await page.reload()
  await waitWorkspace(page)
  await expect(page.getByTestId('studio-save-message')).toContainText('已恢复', { timeout: 10_000 })
  await expect(page.getByTestId('event-edit-fox')).toHaveAttribute('aria-selected', 'true')
  await run(page)
  await expect(status(page)).toHaveAttribute('data-run', 'passed', { timeout: 15_000 })

  // Switching actor keeps the fox script and gives the rabbit an empty workspace.
  await editActor(page, 'rabbit')
  await openBlockTools(page)
  await expect(page.getByTestId('lesson-add-when_clicked')).toBeVisible()
})

test('OPS-063 事件创作：选嘉宾、铃声接力、作品中心重开', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'desktop functional pass')
  await page.goto('/learn/practice/G0-U2-L06?exercise=G0-U2-L06%2Fcreative')
  await expect(page.getByTestId('practice-runner-creative')).toBeVisible({ timeout: 30_000 })
  await waitWorkspace(page)

  await page.getByTestId('grid-goal-choices').getByRole('button', { name: '小青蛙' }).click()
  await expect(page.getByTestId('event-actor-bird')).toBeVisible()
  // The rabbit's bell setup is fixed by the exercise; the child only writes the guest script.
  await editActor(page, 'frog')
  await build(page, ['when_bell', 'enter_stage', 'say_hello'])
  await page.getByTestId('practice-work-title').fill('青蛙嘉宾见面会')
  await run(page)
  await expect(status(page)).toHaveAttribute('data-run', 'passed', { timeout: 15_000 })
  await saveWork(page)
  await expect(page.getByTestId('studio-save-chip')).toHaveAttribute('data-state', 'saved')
  await page.screenshot({ path: testInfo.outputPath('G0-U2-L06-creative-desktop-passed.png'), fullPage: true })

  await page.goto('/learn/portfolio')
  await expect(page.getByText('青蛙嘉宾见面会').first()).toBeVisible({ timeout: 30_000 })
  await page.getByRole('link', { name: '继续编辑作品 →' }).first().click()
  await expect(page.getByTestId('practice-tab-creative')).toHaveAttribute('aria-pressed', 'true')
  await waitWorkspace(page)
  await expect(page.getByTestId('studio-save-message')).toContainText('已恢复', { timeout: 10_000 })
})

test('OPS-063 网格循环：重复 4 次印蓝红脚印', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'desktop functional pass')
  await page.goto('/learn/practice/G0-U3-L01')
  await expect(page.getByTestId('practice-runner-basic')).toBeVisible({ timeout: 30_000 })
  await waitWorkspace(page)

  await buildRepeat(page, 4, ['stamp_blue', 'move_forward', 'stamp_red', 'move_forward'])
  await run(page)
  await expect(status(page)).toHaveAttribute('data-run', 'passed', { timeout: 20_000 })
  await page.screenshot({ path: testInfo.outputPath('G0-U3-L01-basic-desktop-passed.png'), fullPage: true })
})

test('OPS-063 事件循环：两只萤火虫同步闪两下', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'desktop functional pass')
  await page.goto('/learn/practice/G0-U3-L04?exercise=G0-U3-L04%2Fcreative')
  await expect(page.getByTestId('practice-runner-creative')).toBeVisible({ timeout: 30_000 })
  await waitWorkspace(page)

  await editActor(page, 'firefly_a')
  await buildRepeat(page, 2, ['glow_on', 'glow_off'])
  await editActor(page, 'firefly_b')
  await buildRepeat(page, 2, ['glow_on', 'glow_off'])
  await run(page)
  await expect(status(page)).toHaveAttribute('data-run', 'passed', { timeout: 20_000 })
  await page.screenshot({ path: testInfo.outputPath('G0-U3-L04-creative-desktop-passed.png'), fullPage: true })
})

test('OPS-063 单元项目：G0-U2 见面会与 G0-U3 花园循环真实通过', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'desktop functional pass')

  await page.goto('/learn/practice/unit/G0-U2')
  await expect(page.getByTestId('practice-runner-creative')).toBeVisible({ timeout: 30_000 })
  await waitWorkspace(page)
  await editActor(page, 'fox')
  await build(page, ['when_start', 'enter_stage', 'say_hello'])
  await editActor(page, 'rabbit')
  await build(page, ['when_clicked', 'send_bell'])
  await editActor(page, 'bird')
  await build(page, ['when_bell', 'enter_stage', 'say_hello'])
  await editActor(page, 'frog')
  await build(page, ['when_bell', 'enter_stage', 'say_hello'])
  await run(page)
  await expect(status(page)).toHaveAttribute('data-run', 'passed', { timeout: 20_000 })
  await page.screenshot({ path: testInfo.outputPath('G0-U2-project-desktop-passed.png'), fullPage: true })

  await page.goto('/learn/practice/unit/G0-U3')
  await expect(page.getByTestId('practice-runner-creative')).toBeVisible({ timeout: 30_000 })
  await waitWorkspace(page)
  await buildRepeat(page, 4, ['jump_forward', 'water_plant'])
  await run(page)
  await expect(status(page)).toHaveAttribute('data-run', 'passed', { timeout: 20_000 })
  await page.screenshot({ path: testInfo.outputPath('G0-U3-project-desktop-passed.png'), fullPage: true })
})

test('OPS-063 围栏边界：次数不足真实失败，改对后通过，停止后可重跑', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'desktop functional pass')
  await page.goto('/learn/practice/G0-U3-L05?exercise=G0-U3-L05%2Fadvanced')
  await expect(page.getByTestId('practice-runner-advanced')).toBeVisible({ timeout: 30_000 })
  await waitWorkspace(page)

  // Starter repeats only three sides: the fence keeps a gap.
  await run(page)
  await expect(status(page)).toHaveAttribute('data-failure', 'wrong_route', { timeout: 10_000 })
  await expect(status(page)).toHaveAttribute('data-run', 'failed')

  await buildRepeat(page, 4, ['move_forward', 'move_forward', 'move_forward', 'turn_right'])
  await run(page)
  await expect(status(page)).toHaveAttribute('data-run', 'passed', { timeout: 20_000 })

  // V3 只在播放中提供“停止”：重跑时按停止，本次结果清空、不显示通过。
  const toggle = page.getByTestId('ws-run-toggle')
  await run(page)
  await expect(toggle).toHaveText('停止')
  await toggle.click()
  await expect(toggle).toHaveText('运行')
  await expect(status(page)).toHaveAttribute('data-run', 'none')
  await expect(page.getByTestId('ws-feedback-conclusion')).toHaveCount(0)

  await run(page)
  await expect(status(page)).toHaveAttribute('data-run', 'passed', { timeout: 20_000 })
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
    await waitWorkspace(page)
    await showPane(page, 'stage')
    await expect(page.getByTestId('event-actor-bird')).toBeVisible()
    await expect(page.getByTestId('ws-run-toggle')).toBeVisible()
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow).toBeLessThanOrEqual(1)
    await page.screenshot({ path: testInfo.outputPath(`G0-U2-L06-${viewport.name}.png`), fullPage: true })
  })
}
