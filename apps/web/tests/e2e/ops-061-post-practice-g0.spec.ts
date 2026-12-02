import { expect, test, type Page } from '@playwright/test'

/**
 * OPS-061 G0-U1 课后练习真实浏览器验收。
 *
 * 运行按钮调用现有 GridRunAdapter 背后的同一套 runGridProgram；这里不注入
 * 判定结果，只通过孩子可点的现有积木按钮拼程序，再读真实舞台与状态。
 */
const BASE = process.env.PRACTICE_E2E_BASE ?? 'http://127.0.0.1:3500'

test.use({ baseURL: BASE })

async function ready(page: Page) {
  await page.goto('/learn/practice/G0-U1-L01')
  await expect(page.getByTestId('practice-runner-basic')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByTestId('lesson-blockly-workspace').locator('svg.blocklySvg')).toBeVisible({ timeout: 60_000 })
  await expect(page.getByTestId('practice-run')).toBeVisible()
}

async function build(page: Page, types: string[]) {
  await page.getByTestId('lesson-clear-program').click()
  for (const type of types) {
    await page.getByTestId(`lesson-add-${type}`).click()
  }
}

test('OPS-061 基础练习：真实运行通过、三层提示、保存后刷新恢复', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'desktop functional pass')
  await ready(page)

  // Hints stay collapsed and reveal exactly one tier per click.
  await expect(page.getByTestId('practice-hints')).toHaveCount(0)
  await page.getByTestId('practice-hint').click()
  await expect(page.getByTestId('practice-hints').locator('li')).toHaveCount(1)
  await page.getByTestId('practice-hint').click()
  await expect(page.getByTestId('practice-hints').locator('li')).toHaveCount(2)
  await page.getByTestId('practice-hint').click()
  await expect(page.getByTestId('practice-hints').locator('li')).toHaveCount(3)

  await build(page, ['when_start', 'move_right_cell', 'move_right_cell'])
  await page.getByTestId('practice-run').click()
  await expect(page.getByTestId('practice-run-status')).toContainText('通过', { timeout: 15_000 })
  await expect(page.getByTestId('practice-pass')).toBeVisible()
  await expect(page.getByTestId('practice-status')).toContainText('已完成')
  await expect(page.getByTestId('practice-save-state')).toHaveAttribute('data-state', 'saved')
  await page.screenshot({ path: testInfo.outputPath('G0-U1-L01-basic-desktop-passed.png'), fullPage: true })

  // Refresh restores the saved program and the local completion from the separate practice key.
  await page.reload()
  await expect(page.getByTestId('lesson-blockly-workspace').locator('svg.blocklySvg')).toBeVisible({ timeout: 60_000 })
  await expect(page.getByTestId('practice-run-status')).toContainText('已恢复', { timeout: 10_000 })
  await page.getByTestId('practice-run').click()
  await expect(page.getByTestId('practice-pass')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByTestId('practice-status')).toContainText('已完成')

  // The practice key is separate from both the classroom draft and course progress.
  const keys = await page.evaluate(() => Object.keys(window.localStorage))
  expect(keys.some((key) => key.startsWith('kids-post-practice-v1:'))).toBe(true)
  expect(keys.some((key) => key.includes('kidscoding-draft:'))).toBe(false)
})

test('OPS-061 进阶练习：初始错误真实失败，修复后通过', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'desktop functional pass')
  await page.goto('/learn/practice/G0-U1-L01?exercise=G0-U1-L01%2Fadvanced')
  await expect(page.getByTestId('practice-runner-advanced')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByTestId('lesson-blockly-workspace').locator('svg.blocklySvg')).toBeVisible({ timeout: 60_000 })

  // The starter is the real buggy route: step right into the puddle.
  await page.getByTestId('practice-run').click()
  await expect(page.getByTestId('practice-run-status')).toHaveAttribute('data-failure', 'fell_in_water', { timeout: 15_000 })
  await expect(page.getByTestId('practice-run-status')).toContainText('水洼')
  await expect(page.getByTestId('practice-pass')).toHaveCount(0)

  await build(page, ['when_start', 'move_up', 'move_right_cell', 'move_right_cell'])
  await page.getByTestId('practice-run').click()
  await expect(page.getByTestId('practice-pass')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByTestId('practice-run-status')).toContainText('通过')
  await page.screenshot({ path: testInfo.outputPath('G0-U1-L01-advanced-desktop-passed.png'), fullPage: true })
})

test('OPS-061 创作练习：自选目标、保存作品、作品中心重新打开', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'desktop functional pass')
  await page.goto('/learn/practice/G0-U1-L01?exercise=G0-U1-L01%2Fcreative')
  await expect(page.getByTestId('practice-runner-creative')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByTestId('lesson-blockly-workspace').locator('svg.blocklySvg')).toBeVisible({ timeout: 60_000 })

  await page.getByRole('button', { name: '小松鼠 · 水洼后' }).click()
  await build(page, ['when_start', 'move_right_cell', 'move_right_cell', 'move_down', 'move_right_cell', 'move_right_cell', 'move_up'])
  await page.getByTestId('practice-work-title').fill('我的邮差路线')
  await page.getByTestId('practice-save').click()
  await page.getByTestId('practice-run').click()
  await expect(page.getByTestId('practice-pass')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByTestId('practice-status')).toContainText('已完成')
  await page.screenshot({ path: testInfo.outputPath('G0-U1-L01-creative-desktop-passed.png'), fullPage: true })

  await page.goto('/learn/portfolio')
  await expect(page.getByText('我的邮差路线').first()).toBeVisible({ timeout: 30_000 })
  const reopen = page.getByRole('link', { name: '继续编辑作品 →' }).first()
  await expect(reopen).toHaveAttribute('href', /\/learn\/practice\/G0-U1-L01\?exercise=/)
  await reopen.click()
  await expect(page.getByTestId('practice-tab-creative')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('lesson-blockly-workspace').locator('svg.blocklySvg')).toBeVisible({ timeout: 60_000 })
  await expect(page.getByTestId('practice-run-status')).toContainText('已恢复', { timeout: 10_000 })
})

test('OPS-061 单元项目：真实失败与真实通过，保存为独立项目', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'desktop functional pass')
  await page.goto('/learn/practice/unit/G0-U1')
  await expect(page.getByTestId('practice-runner-creative')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByRole('heading', { level: 1, name: '森林邮局大冒险' })).toBeVisible()
  await expect(page.getByText('先拿钥匙再开门')).toBeVisible()
  await expect(page.getByTestId('lesson-blockly-workspace').locator('svg.blocklySvg')).toBeVisible({ timeout: 60_000 })

  // The one-block starter cannot finish the project.
  await page.getByTestId('practice-run').click()
  await expect(page.getByTestId('practice-run-status')).toHaveAttribute('data-failure', /./, { timeout: 15_000 })
  await expect(page.getByTestId('practice-pass')).toHaveCount(0)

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
  await page.getByTestId('practice-run').click()
  await expect(page.getByTestId('practice-pass')).toBeVisible({ timeout: 20_000 })
  await page.screenshot({ path: testInfo.outputPath('G0-U1-project-desktop-passed.png'), fullPage: true })
})

for (const viewport of [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'phone', width: 375, height: 812 },
]) {
  test(`OPS-061 三断点可用且无横向溢出 @ ${viewport.name}`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height })
    await page.goto('/learn/practice/G0-U1-L01?exercise=G0-U1-L01%2Fcreative')
    await expect(page.getByTestId('practice-runner-creative')).toBeVisible({ timeout: 30_000 })
    await expect(page.getByTestId('practice-tab-basic')).toBeVisible()
    await expect(page.getByTestId('practice-run')).toBeVisible()
    await expect(page.getByTestId('practice-goal-choices')).toBeVisible()
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow).toBeLessThanOrEqual(1)
    await page.screenshot({ path: testInfo.outputPath(`G0-U1-L01-${viewport.name}.png`), fullPage: true })
  })
}
