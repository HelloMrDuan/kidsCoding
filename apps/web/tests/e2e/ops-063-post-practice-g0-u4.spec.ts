import { expect, test, type Page } from '@playwright/test'

/**
 * OPS-063 扩展验收：G0-U4 条件与小游戏课后练习。
 *
 * 只通过孩子可点的现有积木按钮拼程序，运行由同一套 runGridProgram 判定；
 * 不注入判定结果，不用截图或接口响应代替真实运行。
 *
 * OPS-088：练习页迁入 V3 工作台。断言语义不变，只换成 V3 节点：运行
 * ws-run-toggle；通过 / 失败码读外框 practice-status 的 data-run /
 * data-failure；保存状态 studio-save-chip；刷新恢复 studio-save-message。
 */
const BASE = process.env.PRACTICE_E2E_BASE ?? 'http://localhost:3500'

test.use({ baseURL: BASE })
test.describe.configure({ timeout: 180_000 })

async function waitWorkspace(page: Page) {
  await expect(page.getByTestId('lesson-blockly-workspace').locator('svg.blocklySvg')).toBeVisible({ timeout: 60_000 })
}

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

async function run(page: Page) {
  await page.getByTestId('ws-run-toggle').click()
}

function status(page: Page) {
  return page.getByTestId('practice-status')
}

/** 手机断点下 V3 分栏只显示一栏：/learn/practice/* 用页内分栏切换按钮。 */
async function showPane(page: Page, pane: 'task' | 'code' | 'stage') {
  const tabs = page.getByTestId('v3-mobiletabs')
  if (await tabs.isVisible()) await page.getByTestId(`v3-pane-${pane}`).click()
}

test('OPS-063 G0-U4 基础：过桥真实失败后修复、保存刷新恢复、独立存储', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'desktop functional pass')
  await page.goto('/learn/practice/G0-U4-L01')
  await expect(page.getByTestId('practice-runner-basic')).toBeVisible({ timeout: 30_000 })
  await waitWorkspace(page)

  // Starter walks one cell and stops: the real engine reports not_at_goal.
  await run(page)
  await expect(status(page)).toHaveAttribute('data-failure', 'not_at_goal', { timeout: 15_000 })
  await expect(status(page)).toHaveAttribute('data-run', 'failed')

  await build(page, [
    'when_start', 'move_forward', 'pull_lever',
    'move_forward', 'move_forward', 'move_forward', 'move_forward',
  ])
  await run(page)
  await expect(status(page)).toHaveAttribute('data-run', 'passed', { timeout: 15_000 })
  await expect(status(page)).toContainText('已完成')
  await expect(page.getByTestId('studio-save-chip')).toHaveAttribute('data-state', 'saved')
  await page.screenshot({ path: testInfo.outputPath('G0-U4-L01-basic-desktop-passed.png'), fullPage: true })

  await page.reload()
  await waitWorkspace(page)
  await expect(page.getByTestId('studio-save-message')).toContainText('已恢复', { timeout: 10_000 })
  await run(page)
  await expect(status(page)).toHaveAttribute('data-run', 'passed', { timeout: 15_000 })

  const keys = await page.evaluate(() => Object.keys(window.localStorage))
  expect(keys.some((key) => key.startsWith('kids-post-practice-v1:'))).toBe(true)
  expect(keys.some((key) => key.includes('kidscoding-draft:'))).toBe(false)
})

test('OPS-063 G0-U4 进阶：拿钥匙开门，真实失败后修复', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'desktop functional pass')
  await page.goto('/learn/practice/G0-U4-L05?exercise=G0-U4-L05%2Fadvanced')
  await expect(page.getByTestId('practice-runner-advanced')).toBeVisible({ timeout: 30_000 })
  await waitWorkspace(page)

  // Starter has the key but no door opening; it stops short of the bird.
  await run(page)
  await expect(status(page)).toHaveAttribute('data-failure', 'not_at_goal', { timeout: 15_000 })
  await expect(status(page)).toHaveAttribute('data-run', 'failed')

  await build(page, [
    'when_start', 'move_forward', 'pick_key', 'move_forward', 'open_door',
    'move_forward', 'move_forward', 'move_forward',
  ])
  await run(page)
  await expect(status(page)).toHaveAttribute('data-run', 'passed', { timeout: 15_000 })
  await expect(status(page)).toHaveAttribute('data-failure', '')
  await page.screenshot({ path: testInfo.outputPath('G0-U4-L05-advanced-desktop-passed.png'), fullPage: true })
})

test('OPS-063 G0-U4 创作：自选树屋距离、保存作品、作品中心重开', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'desktop functional pass')
  await page.goto('/learn/practice/G0-U4-L01?exercise=G0-U4-L01%2Fcreative')
  await expect(page.getByTestId('practice-runner-creative')).toBeVisible({ timeout: 30_000 })
  await waitWorkspace(page)

  await page.getByRole('button', { name: '桥后第 2 格' }).click()
  await build(page, [
    'when_start', 'move_forward', 'pull_lever',
    'move_forward', 'move_forward', 'move_forward', 'move_forward',
  ])
  await page.getByTestId('practice-work-title').fill('两段桥上的树屋')
  await saveWork(page)
  await run(page)
  await expect(status(page)).toHaveAttribute('data-run', 'passed', { timeout: 15_000 })
  await expect(status(page)).toContainText('已完成')
  await page.screenshot({ path: testInfo.outputPath('G0-U4-L01-creative-desktop-passed.png'), fullPage: true })

  await page.goto('/learn/portfolio')
  await expect(page.getByText('两段桥上的树屋').first()).toBeVisible({ timeout: 30_000 })
  const reopen = page.getByRole('link', { name: '继续编辑作品 →' }).first()
  await expect(reopen).toHaveAttribute('href', /\/learn\/practice\/G0-U4-L01\?exercise=/)
  await reopen.click()
  await expect(page.getByTestId('practice-tab-creative')).toHaveAttribute('aria-pressed', 'true')
  await waitWorkspace(page)
  await expect(page.getByTestId('studio-save-message')).toContainText('已恢复', { timeout: 10_000 })
})

test('OPS-063 G0-U4 单元项目：重复三次收集松果，真实失败后通过', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'desktop functional pass')
  await page.goto('/learn/practice/unit/G0-U4')
  await expect(page.getByTestId('practice-runner-creative')).toBeVisible({ timeout: 30_000 })
  // V3 顶栏另有“单元项目：…”；这里精确匹配外框的项目标题。
  await expect(page.getByRole('heading', { level: 1, name: '我的森林毕业冒险', exact: true })).toBeVisible()
  await waitWorkspace(page)

  await run(page)
  await expect(status(page)).toHaveAttribute('data-failure', /./, { timeout: 15_000 })
  await expect(status(page)).toHaveAttribute('data-run', 'failed')

  // Real repeat body: forward, pick, forward twice — four rounds reach the
  // twelfth cell with all four pinecones.
  await buildRepeat(page, 4, ['move_forward', 'pick_pinecone', 'move_forward', 'move_forward'])
  await run(page)
  await expect(status(page)).toHaveAttribute('data-run', 'passed', { timeout: 20_000 })
  await page.screenshot({ path: testInfo.outputPath('G0-U4-project-desktop-passed.png'), fullPage: true })
})

for (const viewport of [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'phone', width: 375, height: 812 },
]) {
  test(`OPS-063 G0-U4 三断点无横向溢出 @ ${viewport.name}`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height })
    await page.goto('/learn/practice/G0-U4-L01?exercise=G0-U4-L01%2Fcreative')
    await expect(page.getByTestId('practice-runner-creative')).toBeVisible({ timeout: 30_000 })
    await expect(page.getByTestId('practice-tab-basic')).toBeVisible()
    await waitWorkspace(page)
    await showPane(page, 'stage')
    await expect(page.getByTestId('ws-run-toggle')).toBeVisible()
    await expect(page.getByTestId('grid-goal-choices')).toBeVisible()
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow).toBeLessThanOrEqual(1)
    await page.screenshot({ path: testInfo.outputPath(`G0-U4-L01-${viewport.name}.png`), fullPage: true })
  })
}
