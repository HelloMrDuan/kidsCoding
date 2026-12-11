import { expect, test, type Page } from '@playwright/test'

/**
 * OPS-063 G0-U1 课后练习真实浏览器验收。
 *
 * 运行按钮调用现有 GridRunAdapter 背后的同一套 runGridProgram；这里不注入
 * 判定结果，只通过孩子可点的现有积木按钮拼程序，再读真实舞台与状态。
 *
 * OPS-088：练习页迁入 V3 工作台（StudioShell + LessonWorkspace blockly-v3）。
 * 断言语义不变，只换成 V3 节点：运行 ws-run-toggle；通过 / 失败码读外框
 * practice-status 的 data-run / data-failure（真实判定写入）；三层提示走
 * 教练卡逐层展开；保存状态读 studio-save-chip；刷新恢复读 studio-save-message。
 */
const BASE = process.env.PRACTICE_E2E_BASE ?? 'http://127.0.0.1:3500'

test.use({ baseURL: BASE })

async function waitWorkspace(page: Page) {
  await expect(page.getByTestId('lesson-blockly-workspace').locator('svg.blocklySvg')).toBeVisible({ timeout: 60_000 })
}

async function ready(page: Page) {
  await page.goto('/learn/practice/G0-U1-L01')
  await expect(page.getByTestId('practice-runner-basic')).toBeVisible({ timeout: 30_000 })
  await waitWorkspace(page)
  await expect(page.getByTestId('ws-run-toggle')).toBeVisible()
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
  for (const type of types) {
    await page.getByTestId(`lesson-add-${type}`).click()
  }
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

test('OPS-063 基础练习：真实运行通过、三层提示、保存后刷新恢复', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'desktop functional pass')
  await ready(page)

  // Hints stay collapsed and reveal exactly one tier per click.
  await expect(page.getByTestId('grid-step-coach-hint-1')).toHaveCount(0)
  await page.getByTestId('grid-step-coach-show').click()
  await expect(page.getByTestId('grid-step-coach-hint-1')).toBeVisible()
  await expect(page.getByTestId('grid-step-coach-hint-2')).toHaveCount(0)
  await page.getByTestId('grid-step-coach-more').click()
  await expect(page.getByTestId('grid-step-coach-hint-2')).toBeVisible()
  await expect(page.getByTestId('grid-step-coach-hint-3')).toHaveCount(0)
  await page.getByTestId('grid-step-coach-more').click()
  await expect(page.getByTestId('grid-step-coach-hint-3')).toBeVisible()
  await expect(page.getByTestId('grid-step-coach-more')).toHaveCount(0)

  await build(page, ['when_start', 'move_right_cell', 'move_right_cell'])
  await run(page)
  await expect(status(page)).toHaveAttribute('data-run', 'passed', { timeout: 15_000 })
  await expect(status(page)).toContainText('已完成')
  await expect(page.getByTestId('studio-save-chip')).toHaveAttribute('data-state', 'saved')
  await page.screenshot({ path: testInfo.outputPath('G0-U1-L01-basic-desktop-passed.png'), fullPage: true })

  // Refresh restores the saved program and the local completion from the separate practice key.
  await page.reload()
  await waitWorkspace(page)
  await expect(page.getByTestId('studio-save-message')).toContainText('已恢复', { timeout: 10_000 })
  await run(page)
  await expect(status(page)).toHaveAttribute('data-run', 'passed', { timeout: 15_000 })
  await expect(status(page)).toContainText('已完成')

  // The practice key is separate from both the classroom draft and course progress.
  const keys = await page.evaluate(() => Object.keys(window.localStorage))
  expect(keys.some((key) => key.startsWith('kids-post-practice-v1:'))).toBe(true)
  expect(keys.some((key) => key.includes('kidscoding-draft:'))).toBe(false)
})

test('OPS-063 进阶练习：初始错误真实失败，修复后通过', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'desktop functional pass')
  await page.goto('/learn/practice/G0-U1-L01?exercise=G0-U1-L01%2Fadvanced')
  await expect(page.getByTestId('practice-runner-advanced')).toBeVisible({ timeout: 30_000 })
  await waitWorkspace(page)

  // The starter is the real buggy route: step right into the puddle.
  await run(page)
  await expect(status(page)).toHaveAttribute('data-failure', 'fell_in_water', { timeout: 15_000 })
  await expect(status(page)).toHaveAttribute('data-run', 'failed')
  await expect(
    page.locator('[data-testid="grid-feedback"], [data-testid="ws-feedback"]').filter({ hasText: '水洼' }).first(),
  ).toBeVisible()

  await build(page, ['when_start', 'move_up', 'move_right_cell', 'move_right_cell'])
  await run(page)
  await expect(status(page)).toHaveAttribute('data-run', 'passed', { timeout: 15_000 })
  await expect(status(page)).toHaveAttribute('data-failure', '')
  await page.screenshot({ path: testInfo.outputPath('G0-U1-L01-advanced-desktop-passed.png'), fullPage: true })
})

test('OPS-063 创作练习：自选目标、保存作品、作品中心重新打开', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'desktop functional pass')
  await page.goto('/learn/practice/G0-U1-L01?exercise=G0-U1-L01%2Fcreative')
  await expect(page.getByTestId('practice-runner-creative')).toBeVisible({ timeout: 30_000 })
  await waitWorkspace(page)

  await page.getByRole('button', { name: '小松鼠 · 水洼后' }).click()
  await build(page, ['when_start', 'move_right_cell', 'move_right_cell', 'move_down', 'move_right_cell', 'move_right_cell', 'move_up'])
  await page.getByTestId('practice-work-title').fill('我的邮差路线')
  await saveWork(page)
  await run(page)
  await expect(status(page)).toHaveAttribute('data-run', 'passed', { timeout: 15_000 })
  await expect(status(page)).toContainText('已完成')
  await page.screenshot({ path: testInfo.outputPath('G0-U1-L01-creative-desktop-passed.png'), fullPage: true })

  await page.goto('/learn/portfolio')
  await expect(page.getByText('我的邮差路线').first()).toBeVisible({ timeout: 30_000 })
  const reopen = page.getByRole('link', { name: '继续编辑作品 →' }).first()
  await expect(reopen).toHaveAttribute('href', /\/learn\/practice\/G0-U1-L01\?exercise=/)
  await reopen.click()
  await expect(page.getByTestId('practice-tab-creative')).toHaveAttribute('aria-pressed', 'true')
  await waitWorkspace(page)
  await expect(page.getByTestId('studio-save-message')).toContainText('已恢复', { timeout: 10_000 })
})

test('OPS-063 单元项目：真实失败与真实通过，保存为独立项目', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'desktop functional pass')
  await page.goto('/learn/practice/unit/G0-U1')
  await expect(page.getByTestId('practice-runner-creative')).toBeVisible({ timeout: 30_000 })
  // V3 顶栏另有“单元项目：森林邮局大冒险”；这里精确匹配外框的项目标题。
  await expect(page.getByRole('heading', { level: 1, name: '森林邮局大冒险', exact: true })).toBeVisible()
  await expect(page.getByText('先拿钥匙再开门')).toBeVisible()
  await waitWorkspace(page)

  // The one-block starter cannot finish the project.
  await run(page)
  await expect(status(page)).toHaveAttribute('data-failure', /./, { timeout: 15_000 })
  await expect(status(page)).toHaveAttribute('data-run', 'failed')

  await build(page, [
    'when_start',
    'move_right_cell',
    'pick_key',
    'move_up',
    'move_up',
    'move_right_cell',
    'move_right_cell',
    'open_door',
    'move_down',
    'move_right_cell',
    'move_right_cell',
    'move_up',
  ])
  await page.getByTestId('practice-work-title').fill('森林邮局大冒险')
  await run(page)
  await expect(status(page)).toHaveAttribute('data-run', 'passed', { timeout: 20_000 })
  await page.screenshot({ path: testInfo.outputPath('G0-U1-project-desktop-passed.png'), fullPage: true })
})

for (const viewport of [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'phone', width: 375, height: 812 },
]) {
  test(`OPS-063 三断点可用且无横向溢出 @ ${viewport.name}`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height })
    await page.goto('/learn/practice/G0-U1-L01?exercise=G0-U1-L01%2Fcreative')
    await expect(page.getByTestId('practice-runner-creative')).toBeVisible({ timeout: 30_000 })
    await expect(page.getByTestId('practice-tab-basic')).toBeVisible()
    await waitWorkspace(page)
    await showPane(page, 'stage')
    await expect(page.getByTestId('ws-run-toggle')).toBeVisible()
    await expect(page.getByTestId('grid-goal-choices')).toBeVisible()
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow).toBeLessThanOrEqual(1)
    await page.screenshot({ path: testInfo.outputPath(`G0-U1-L01-${viewport.name}.png`), fullPage: true })
  })
}
