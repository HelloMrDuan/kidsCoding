import { expect, test, type Page } from '@playwright/test'

import { expectClassroomLinkMatchesRegistry } from './_fixtures/practice-classroom'

/**
 * OPS-064 G1-U1-L01 课后练习验收。
 * 真实 Chrome 下用 L01 故事判定、Blockly V3 工作区与 L01 舞台；
 * 练习只用独立草稿键，不写课程草稿/进度。
 */
const BASE = process.env.PRACTICE_E2E_BASE ?? 'http://127.0.0.1:3501'

test.use({ baseURL: BASE })

async function clearProgram(page: Page) {
  await page.getByTestId('lesson-clear-program').click()
}

async function build(page: Page, types: string[]) {
  await clearProgram(page)
  for (const type of types) await page.getByTestId(`lesson-add-${type}`).click()
}

async function add(page: Page, type: string) {
  await page.getByTestId(`lesson-add-${type}`).click()
}

async function waitWorkspace(page: Page) {
  await expect(page.getByTestId('lesson-blockly-workspace').locator('svg.blocklySvg')).toBeVisible({ timeout: 60_000 })
}

test('OPS-064 基础：开场后走两步，真实失败后修复并保存恢复', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'desktop functional pass')
  await page.goto('/learn/practice/G1-U1-L01')
  await expect(page.getByTestId('practice-runner-basic')).toBeVisible({ timeout: 30_000 })
  await waitWorkspace(page)

  // Starter only has the start hat: run it to see a real judge failure.
  await page.getByTestId('practice-run').click()
  await expect(page.getByTestId('practice-run-status')).toHaveAttribute('data-failure', 'move_only', { timeout: 10_000 })
  await expect(page.getByTestId('practice-pass')).toHaveCount(0)

  // One move is not enough for this practice's longer walk.
  await build(page, ['when_start', 'say_line', 'move_right'])
  await page.getByTestId('practice-run').click()
  await expect(page.getByTestId('practice-run-status')).toHaveAttribute('data-failure', 'fox_not_far_enough', { timeout: 10_000 })

  await add(page, 'move_right')
  await page.getByTestId('practice-run').click()
  await expect(page.getByTestId('practice-pass')).toBeVisible({ timeout: 20_000 })
  await expect(page.getByTestId('practice-save-state')).toHaveAttribute('data-state', 'saved')
  await page.screenshot({ path: testInfo.outputPath('G1-U1-L01-basic-desktop-passed.png'), fullPage: true })

  // Hints are hidden by default and reveal one layer at a time.
  await expect(page.getByTestId('practice-hints')).toHaveCount(0)
  await page.getByTestId('practice-hint').click()
  await expect(page.getByTestId('practice-hints').locator('li')).toHaveCount(1)
  await page.getByTestId('practice-hint').click()
  await page.getByTestId('practice-hint').click()
  await expect(page.getByTestId('practice-hints').locator('li')).toHaveCount(3)

  // Reload restores the practice-only draft, not the classroom draft.
  await page.reload()
  await waitWorkspace(page)
  await expect(page.getByTestId('practice-run-status')).toContainText('已恢复', { timeout: 10_000 })
  await page.getByTestId('practice-run').click()
  await expect(page.getByTestId('practice-pass')).toBeVisible({ timeout: 20_000 })

  const keys = await page.evaluate(() => Object.keys(window.localStorage))
  expect(keys.some((key) => key.startsWith('kids-post-practice-v1:'))).toBe(true)
  expect(keys.some((key) => key.startsWith('kidscoding-draft:'))).toBe(false)
})

test('OPS-064 进阶：观众只说话不移动真实失败，补移动后通过并可停止重跑', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'desktop functional pass')
  await page.goto('/learn/practice/G1-U1-L01?exercise=G1-U1-L01%2Fadvanced')
  await expect(page.getByTestId('practice-runner-advanced')).toBeVisible({ timeout: 30_000 })
  await waitWorkspace(page)

  // Starter: fox opening + move, but no audience response.
  await page.getByTestId('practice-run').click()
  await expect(page.getByTestId('practice-run-status')).toHaveAttribute('data-failure', 'missing_extension', { timeout: 10_000 })

  await add(page, 'switch_character')
  await add(page, 'say_line')
  await add(page, 'move_right')
  // The second say block is the audience line: choose the question.
  await page.getByTestId('practice-say-lines').locator('select').nth(1).selectOption('ready')
  await page.getByTestId('practice-run').click()
  await expect(page.getByTestId('practice-pass')).toBeVisible({ timeout: 20_000 })
  await page.screenshot({ path: testInfo.outputPath('G1-U1-L01-advanced-desktop-passed.png'), fullPage: true })

  await page.getByTestId('practice-stop').click()
  await expect(page.getByTestId('practice-pass')).toHaveCount(0)
  await page.getByTestId('practice-run').click()
  await expect(page.getByTestId('practice-pass')).toBeVisible({ timeout: 20_000 })
})

test('OPS-064 创作：选观众互动版、保存作品、作品中心重开', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'desktop functional pass')
  await page.goto('/learn/practice/G1-U1-L01?exercise=G1-U1-L01%2Fcreative')
  await expect(page.getByTestId('practice-runner-creative')).toBeVisible({ timeout: 30_000 })
  await waitWorkspace(page)

  await page.getByTestId('practice-goal-audience-duet').click()
  await expect(page.getByTestId('practice-goal-active')).toContainText('观众互动版')
  await build(page, ['when_start', 'say_line', 'move_right', 'switch_character', 'say_line', 'move_right'])
  await page.getByTestId('practice-say-lines').locator('select').nth(1).selectOption('ready')
  await page.getByTestId('practice-work-title').fill('森林剧场互动谢幕')
  await page.getByTestId('practice-run').click()
  await expect(page.getByTestId('practice-pass')).toBeVisible({ timeout: 20_000 })
  await page.getByTestId('practice-save').click()
  await expect(page.getByTestId('practice-save-state')).toHaveAttribute('data-state', 'saved')
  await page.screenshot({ path: testInfo.outputPath('G1-U1-L01-creative-desktop-passed.png'), fullPage: true })

  await page.goto('/learn/portfolio')
  await expect(page.getByText('森林剧场互动谢幕').first()).toBeVisible({ timeout: 30_000 })
  await page.getByRole('link', { name: '继续编辑作品 →' }).first().click()
  await expect(page.getByTestId('practice-tab-creative')).toHaveAttribute('aria-pressed', 'true')
  await waitWorkspace(page)
  await expect(page.getByTestId('practice-run-status')).toContainText('已恢复', { timeout: 10_000 })
  await expect(page.getByTestId('practice-goal-audience-duet')).toHaveAttribute('aria-pressed', 'true')
})

test('OPS-084 G1 练习回课堂跟随成熟度登记表，不再进入旧版 full chrome 故事课堂', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'desktop functional pass')
  await page.goto('/learn/practice/G1-U1-L01')
  await expect(page.getByTestId('practice-runner-basic')).toBeVisible({ timeout: 30_000 })

  const { trialRoute, href } = await expectClassroomLinkMatchesRegistry(page, 'G1-U1-L01')
  expect(trialRoute).toBe('/learn/story-lab/G1-U1-L01/golden')
  expect(href).toBe(trialRoute)

  await page.getByTestId('practice-classroom-link').click()
  await expect(page).toHaveURL(/\/learn\/story-lab\/G1-U1-L01\/golden$/)
})

for (const viewport of [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'phone', width: 375, height: 812 },
]) {
  test(`OPS-064 故事练习三断点无横向溢出 @ ${viewport.name}`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height })
    await page.goto('/learn/practice/G1-U1-L01?exercise=G1-U1-L01%2Fcreative')
    await expect(page.getByTestId('practice-runner-creative')).toBeVisible({ timeout: 30_000 })
    await expect(page.getByTestId('practice-story-stage')).toBeVisible()
    await expect(page.getByTestId('practice-run')).toBeVisible()
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow).toBeLessThanOrEqual(1)
    await page.screenshot({ path: testInfo.outputPath(`G1-U1-L01-${viewport.name}.png`), fullPage: true })
  })
}
