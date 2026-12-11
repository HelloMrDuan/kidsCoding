import { expect, test, type Page } from '@playwright/test'

import { expectClassroomLinkMatchesRegistry } from './_fixtures/practice-classroom'

/**
 * OPS-065 G2-U1 课后练习验收。
 * 真实 Chrome + 真实 Scratch VM（scratch-vm 5.0.300，iframe 内运行）：
 * 基础/进阶/创作都复用课堂已有的真实任务与判定，练习只提供独立草稿键。
 */
const BASE = process.env.PRACTICE_E2E_BASE ?? 'http://127.0.0.1:3502'
const L01 = 'G2-U1-L01'

test.use({ baseURL: BASE })

async function waitVm(page: Page) {
  await expect(page.getByTestId('g2-vm-status')).toContainText(/已加载项目|已从本机草稿恢复|已恢复/, { timeout: 90_000 })
  await expect(page.getByTestId('g2-green-flag')).toBeEnabled({ timeout: 30_000 })
}

async function selectTarget(page: Page, name: string) {
  await page.locator(`[data-testid="g2-select-target"][data-name="${name}"]`).click()
  await expect(page.locator(`[data-testid="g2-target-card"][data-name="${name}"]`)).toContainText('当前选中')
}

test('OPS-065 基础：小鸟回窝由真实 VM 判定，保存后刷新恢复', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'desktop functional pass')
  test.setTimeout(180_000)
  await page.goto(`/learn/practice/${L01}`)
  await expect(page.getByTestId('practice-runner-basic')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByTestId('practice-goal')).toContainText('鸟窝')
  await waitVm(page)

  // Practice goal needs both beats: bird in the nest AND the cat clicked.
  await expect(page.getByTestId('g2-task-practiceB')).toHaveAttribute('data-done', 'false')
  await page.locator('[data-testid="g2-stage-sprite"][data-name="小橘猫"]').click()
  await expect(page.locator('[data-testid="g2-bubble"][data-name="小橘猫"]')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByTestId('g2-task-practiceB')).toHaveAttribute('data-done', 'false')

  await selectTarget(page, '小鸟')
  await page.getByTestId('g2-edit-x').fill('110')
  await page.getByTestId('g2-edit-y').fill('60')
  await page.getByTestId('g2-apply-blocks').click()
  await expect(page.getByTestId('g2-vm-status')).toContainText('积木已写入真实 Scratch VM', { timeout: 20_000 })
  await page.getByTestId('g2-green-flag').click()
  await expect(page.locator('[data-testid="g2-sprite-state"][data-name="小鸟"]')).toContainText('x 110 · y 60', { timeout: 15_000 })
  await expect(page.getByTestId('g2-task-practiceB')).toHaveAttribute('data-done', 'true', { timeout: 15_000 })
  await expect(page.getByTestId('practice-pass')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByTestId('practice-save-state')).toHaveAttribute('data-state', 'saved')
  await page.screenshot({ path: testInfo.outputPath('G2-U1-L01-basic-desktop-passed.png'), fullPage: true })

  // Hints are hidden by default and reveal one layer at a time.
  await page.getByTestId('g2-next-hint').click()
  await expect(page.getByTestId('g2-hint-1')).toBeVisible()
  await expect(page.getByTestId('g2-hint-2')).toHaveCount(0)
  await page.getByTestId('g2-next-hint').click()
  await page.getByTestId('g2-next-hint').click()
  await expect(page.getByTestId('g2-hint-3')).toBeVisible()
  await expect(page.getByTestId('g2-next-hint')).toHaveCount(0)

  await page.reload()
  await expect(page.getByTestId('practice-runner-basic')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByTestId('practice-pass')).toBeVisible({ timeout: 20_000 })
  await waitVm(page)
  await page.getByTestId('g2-green-flag').click()
  await expect(page.locator('[data-testid="g2-sprite-state"][data-name="小鸟"]')).toContainText('x 110 · y 60', { timeout: 15_000 })
  // VM observations are not persisted: the child repeats the click beat after reload.
  await expect(page.getByTestId('g2-task-practiceB')).toHaveAttribute('data-done', 'false')
  await page.locator('[data-testid="g2-stage-sprite"][data-name="小橘猫"]').click()
  await expect(page.getByTestId('g2-task-practiceB')).toHaveAttribute('data-done', 'true', { timeout: 20_000 })

  const keys = await page.evaluate(() => Object.keys(window.localStorage))
  expect(keys.some((key) => key.startsWith('kids-post-practice-v1:'))).toBe(true)
  expect(keys.some((key) => key.startsWith('kidscoding-draft:'))).toBe(false)
})

test('OPS-065 进阶：舞台移动是真实 no-op，修复判定来自 VM 坐标', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'desktop functional pass')
  test.setTimeout(180_000)
  await page.goto(`/learn/practice/${L01}?exercise=${encodeURIComponent(`${L01}/advanced`)}`)
  await expect(page.getByTestId('practice-runner-advanced')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByTestId('g2-task-debug')).toHaveAttribute('data-done', 'false', { timeout: 90_000 })
  await waitVm(page)

  await selectTarget(page, 'Stage')
  await page.getByTestId('g2-stage-attach-extra').click()
  await page.getByTestId('g2-edit-x').fill('120')
  await page.getByTestId('g2-edit-y').fill('40')
  await page.getByTestId('g2-apply-blocks').click()
  await expect(page.getByTestId('g2-move-result')).toContainText('舞台没有移动', { timeout: 20_000 })
  // The practice goal also requires the repaired bird to reach the nest.
  await expect(page.getByTestId('g2-task-debug')).toHaveAttribute('data-done', 'false')
  await selectTarget(page, '小鸟')
  await page.getByTestId('g2-edit-x').fill('110')
  await page.getByTestId('g2-edit-y').fill('60')
  await page.getByTestId('g2-apply-blocks').click()
  await page.getByTestId('g2-green-flag').click()
  await expect(page.locator('[data-testid="g2-sprite-state"][data-name="小鸟"]')).toContainText('x 110 · y 60', { timeout: 15_000 })
  await expect(page.getByTestId('g2-task-debug')).toHaveAttribute('data-done', 'true', { timeout: 15_000 })
  await expect(page.getByTestId('practice-pass')).toBeVisible({ timeout: 15_000 })
  await page.screenshot({ path: testInfo.outputPath('G2-U1-L01-advanced-desktop-passed.png'), fullPage: true })
})

test('OPS-065 创作：自己的台词、作品名与作品中心重开', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'desktop functional pass')
  test.setTimeout(180_000)
  await page.goto(`/learn/practice/${L01}?exercise=${encodeURIComponent(`${L01}/creative`)}`)
  await expect(page.getByTestId('practice-runner-creative')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByTestId('g2-task-create')).toHaveAttribute('data-done', 'false', { timeout: 90_000 })
  await waitVm(page)

  await selectTarget(page, '小橘猫')
  await page.getByTestId('g2-edit-say').fill('今晚一起看星星吧')
  await page.getByTestId('g2-apply-blocks').click()
  await expect(page.getByTestId('g2-vm-status')).toContainText('积木已写入真实 Scratch VM', { timeout: 20_000 })
  // The practice goal also needs the bird in the nest during a real green-flag run.
  await selectTarget(page, '小鸟')
  await page.getByTestId('g2-edit-x').fill('110')
  await page.getByTestId('g2-edit-y').fill('60')
  await page.getByTestId('g2-apply-blocks').click()
  await page.getByTestId('g2-green-flag').click()
  await expect(page.locator('[data-testid="g2-sprite-state"][data-name="小鸟"]')).toContainText('x 110 · y 60', { timeout: 15_000 })
  await expect(page.getByTestId('g2-task-create')).toHaveAttribute('data-done', 'false')
  await page.locator('[data-testid="g2-stage-sprite"][data-name="小橘猫"]').click()
  await expect(page.locator('[data-testid="g2-bubble"][data-name="小橘猫"]')).toHaveText('今晚一起看星星吧', { timeout: 15_000 })
  await expect(page.getByTestId('g2-task-create')).toHaveAttribute('data-done', 'true', { timeout: 15_000 })
  await expect(page.getByTestId('practice-pass')).toBeVisible({ timeout: 15_000 })

  await page.getByTestId('practice-work-title').fill('我的公园夜话')
  await page.getByTestId('practice-save').click()
  await expect(page.getByTestId('practice-save-state')).toHaveAttribute('data-state', 'saved')
  await page.screenshot({ path: testInfo.outputPath('G2-U1-L01-creative-desktop-passed.png'), fullPage: true })

  await page.goto('/learn/portfolio')
  await expect(page.getByText('我的公园夜话').first()).toBeVisible({ timeout: 30_000 })
  await page.getByRole('link', { name: '继续编辑作品 →' }).first().click()
  await expect(page.getByTestId('practice-tab-creative')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('practice-runner-creative')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByTestId('practice-pass')).toBeVisible({ timeout: 20_000 })
  await expect(page.getByTestId('practice-work-title')).toHaveValue('我的公园夜话')
  await waitVm(page)
  await page.getByTestId('g2-green-flag').click()
  await expect(page.locator('[data-testid="g2-sprite-state"][data-name="小鸟"]')).toContainText('x 110 · y 60', { timeout: 15_000 })
  await page.locator('[data-testid="g2-stage-sprite"][data-name="小橘猫"]').click()
  await expect(page.locator('[data-testid="g2-bubble"][data-name="小橘猫"]')).toHaveText('今晚一起看星星吧', { timeout: 15_000 })
  await expect(page.getByTestId('g2-task-create')).toHaveAttribute('data-done', 'true', { timeout: 20_000 })
})

test('OPS-065 单元项目：G2-U1 真实 VM 项目页与独立草稿', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'desktop functional pass')
  test.setTimeout(180_000)
  await page.goto('/learn/practice/unit/G2-U1')
  await expect(page.getByRole('heading', { name: '我的第一场 Scratch 小剧场' }).first()).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText('知识清单')).toBeVisible()
  await expect(page.getByText('客观验收与开放部分')).toBeVisible()
  await expect(page.getByTestId('practice-runner-creative')).toBeVisible()
  await expect(page.getByTestId('g2-task-create')).toHaveAttribute('data-done', 'false', { timeout: 90_000 })
  await waitVm(page)
  const key = await page.evaluate(() => Object.keys(window.localStorage).filter((item) => item.startsWith('kids-post-practice-v1:')))
  expect(key).toEqual([])
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow).toBeLessThanOrEqual(1)
})

for (const viewport of [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'phone', width: 375, height: 812 },
]) {
  test(`OPS-065 Scratch 练习三断点无横向溢出 @ ${viewport.name}`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height })
    await page.goto(`/learn/practice/${L01}?exercise=${encodeURIComponent(`${L01}/creative`)}`)
    await expect(page.getByTestId('practice-runner-creative')).toBeVisible({ timeout: 30_000 })
    await expect(page.getByTestId('practice-goal')).toBeVisible()
    await expect(page.getByTestId('g2-tasks')).toBeVisible()
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow).toBeLessThanOrEqual(1)
    await page.screenshot({ path: testInfo.outputPath(`G2-U1-L01-${viewport.name}.png`), fullPage: true })
  })
}

const TASK_BY_KIND = { basic: 'practiceB', advanced: 'debug', creative: 'create' } as const

// G2-U1-L03 is migrated to the golden workbench; ops-088-g2-golden-practice.spec.ts
// covers its practice end to end, so the old-lab contract stays only for L02/L04–L06.
for (const lessonId of ['G2-U1-L02', 'G2-U1-L04', 'G2-U1-L05', 'G2-U1-L06']) {
  for (const kind of ['basic', 'advanced', 'creative'] as const) {
    test(`OPS-065 ${lessonId} ${kind}：真实任务未预置答案且 VM 可运行`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== 'desktop', 'desktop functional pass')
      test.setTimeout(180_000)
      await page.goto(`/learn/practice/${lessonId}?exercise=${encodeURIComponent(`${lessonId}/${kind}`)}`)
      await expect(page.getByTestId(`practice-runner-${kind}`)).toBeVisible({ timeout: 30_000 })
      await expect(page.getByTestId('practice-goal')).not.toBeEmpty()
      await waitVm(page)
      await expect(page.getByTestId(`g2-task-${TASK_BY_KIND[kind]}`)).toHaveAttribute('data-done', 'false', { timeout: 30_000 })
      await expect(page.getByTestId('practice-pass')).toHaveCount(0)
      await expect(page.getByTestId('g2-hint-1')).toHaveCount(0)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(overflow).toBeLessThanOrEqual(1)
    })
  }
}

test('OPS-065 G2-U2-L01 基础：一次运行里走完整圈并看清每一帧', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'desktop functional pass')
  test.setTimeout(180_000)
  const lesson = 'G2-U2-L01'
  await page.goto(`/learn/practice/${lesson}`)
  await expect(page.getByTestId('practice-runner-basic')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByTestId('practice-goal')).toContainText('4 帧')
  await waitVm(page)

  // The starter loop is too fast and not a whole multiple of four frames.
  await expect(page.getByTestId('g2-task-practiceA')).toHaveAttribute('data-done', 'false', { timeout: 30_000 })

  await selectTarget(page, '小橘猫')
  await page.getByTestId('g2-edit-times').fill('8')
  await page.getByTestId('g2-edit-wait').fill('0.3')
  await page.getByTestId('g2-apply-blocks').click()
  await expect(page.getByTestId('g2-vm-status')).toContainText('积木已写入真实 Scratch VM', { timeout: 20_000 })
  await page.getByTestId('g2-green-flag').click()
  await expect(page.getByTestId('g2-task-practiceA')).toHaveAttribute('data-done', 'true', { timeout: 30_000 })
  await expect(page.getByTestId('practice-pass')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByTestId('practice-save-state')).toHaveAttribute('data-state', 'saved')
  await page.screenshot({ path: testInfo.outputPath('G2-U2-L01-basic-desktop-passed.png'), fullPage: true })

  await page.reload()
  await expect(page.getByTestId('practice-pass')).toBeVisible({ timeout: 20_000 })
  await waitVm(page)
  await page.getByTestId('g2-green-flag').click()
  await expect(page.getByTestId('g2-task-practiceA')).toHaveAttribute('data-done', 'true', { timeout: 30_000 })

  const keys = await page.evaluate(() => Object.keys(window.localStorage))
  expect(keys.some((key) => /^kids-post-practice-v1:guest:[^:]+:G2-U2-L01_basic$/.test(key))).toBe(true)
  expect(keys.some((key) => key.startsWith('kidscoding-draft:'))).toBe(false)
})

test('OPS-084 G2 练习回课堂等于成熟度登记表的路由', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'desktop functional pass')
  test.setTimeout(120_000)
  await page.goto(`/learn/practice/${L01}`)
  await expect(page.getByTestId('practice-runner-basic')).toBeVisible({ timeout: 30_000 })

  const { trialRoute, href } = await expectClassroomLinkMatchesRegistry(page, L01)
  // G2-U1-L01 was migrated to the golden workbench by #644 after this test was
  // written (2026-12-07), so the registered route is now the golden one.
  expect(trialRoute).toBe(`/learn/scratch-lab/${L01}/golden`)
  expect(href).toBe(`/learn/scratch-lab/${L01}/golden`)
  // The runner header repeats the same classroom target, not the old hardcoded lab path.
  await expect(page.getByTestId('practice-classroom-link-inner')).toHaveAttribute('href', href)
})
