import { expect, test, type Locator, type Page } from '@playwright/test'

import { G2_LEGACY_GOLDEN_PRACTICE_LESSONS } from '../../src/features/practice/g2-golden-lessons'
import { checkButton, editField, gui, selectSprite, status, workspace } from './_fixtures/scratch-golden-edit'

/**
 * OPS-088：G2 旧 scratch-g2 实验台练习迁移到 golden 工作台（G2-U1-L03 见
 * ops-088-g2-golden-practice.spec.ts，G2-U2-L02 等 OPS-090 仍走旧实验台）。
 *
 * 逐条接替 ops-065-post-practice-g2.spec.ts 里依赖旧实验台界面的覆盖：
 * - L01 基础 / 进阶 / 创作：真实 GUI 改积木 → 真实 VM 判定正反例 → 刷新恢复，
 *   创作再从作品中心重开；
 * - G2-U1 单元项目页；L01 三断点无横向溢出；
 * - 11 节 × 3 道：真实任务未预置答案（课堂示例检查不通过）且 VM 可运行；
 * - G2-U2-L01 基础：一次运行里走完整圈并看清每一帧。
 */
const PASSED = '真实 Scratch VM 的运行结果达到了这道练习的目标。'
const NOT_YET = '还没有达到目标'
const L01 = 'G2-U1-L01'

const url = (lessonId: string, kind: string) => `/learn/practice/${lessonId}?exercise=${encodeURIComponent(`${lessonId}/${kind}`)}`
const runner = (page: Page, kind: string) => page.locator(`[data-testid="practice-runner-${kind}"][data-practice="true"]`)

async function openPractice(page: Page, lessonId: string, kind: string) {
  await page.goto(url(lessonId, kind))
  await expect(runner(page, kind)).toBeVisible({ timeout: 45_000 })
  await expect(checkButton(page)).toBeEnabled({ timeout: 60_000 })
  await expect(gui(page).getByRole('button', { name: 'Start project' })).toBeVisible()
}

async function closeGuide(page: Page) {
  const collapse = page.getByRole('button', { name: '收起指引' })
  if (await collapse.isVisible().catch(() => false)) await collapse.click()
}

/** Same retry contract as ops-088-g2-golden-practice.spec.ts: a GUI change can land mid-check. */
async function checkAfterEdit(page: Page, expected: string) {
  const raced = page.getByRole('alert').filter({ hasText: '检查期间发现积木又改了' })
  for (let attempt = 1; ; attempt++) {
    await expect(checkButton(page)).toBeEnabled({ timeout: 60_000 })
    await checkButton(page).click()
    await expect(status(page).filter({ hasText: expected }).or(raced)).toBeVisible({ timeout: 45_000 })
    if (!(await raced.isVisible()) || attempt === 3) break
  }
  await expect(status(page)).toContainText(expected)
}

async function editText(page: Page, original: string, updated: string) {
  const canvas = workspace(gui(page))
  await editField(page, canvas.getByText(original, { exact: true }).first(), updated)
  await expect(canvas.getByText(updated, { exact: true }).first()).toBeVisible()
}

function blockValue(page: Page, blockId: string, value: string): Locator {
  return workspace(gui(page)).locator(`[data-id="${blockId}"]`).getByText(value, { exact: true }).first()
}

async function editBlock(page: Page, blockId: string, from: string, to: string) {
  await editField(page, blockValue(page, blockId, from), to)
  await expect(blockValue(page, blockId, to)).toBeVisible()
}

/** The park-friends starter puts the bird at x -150, y 110; the nest is around x 110, y 60. */
async function moveBirdIntoNest(page: Page) {
  await closeGuide(page)
  await selectSprite(gui(page), '小鸟')
  await editText(page, '110', '60')
  await editText(page, '-150', '110')
}

async function expectNoOverflow(page: Page) {
  const host = await gui(page).locator('html').evaluate(node => node.scrollWidth - node.clientWidth)
  expect(host).toBeLessThanOrEqual(1)
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow).toBeLessThanOrEqual(1)
}

async function expectBackToGolden(page: Page, lessonId: string) {
  const hrefs = await page.getByRole('link', { name: '回课堂' }).evaluateAll(nodes => nodes.map(node => node.getAttribute('href')))
  expect(hrefs.length).toBeGreaterThan(0)
  for (const href of hrefs) expect(href).toBe(`/learn/scratch-lab/${lessonId}/golden`)
}

test('OPS-088 G2-U1-L01 基础：小鸟回窝由真实 VM 判定，刷新后恢复', async ({ page }) => {
  test.setTimeout(240_000)
  await openPractice(page, L01, 'basic')
  await expect(page.getByTestId('practice-goal')).toContainText('鸟窝')
  await expect(page.getByTestId('practice-tab-basic')).toContainText('未完成')
  await expectBackToGolden(page, L01)

  // Negative: the starter bird is not in the nest.
  await checkButton(page).click()
  await expect(status(page)).toContainText(NOT_YET, { timeout: 45_000 })

  // Positive: real GUI edit; the VM observer also clicks the cat, so both beats come from one run.
  await moveBirdIntoNest(page)
  await checkAfterEdit(page, PASSED)
  await expect(page.getByText(/当前作品已通过检查/)).toBeVisible()
  await expect(page.getByTestId('practice-tab-basic')).toContainText('已完成')

  await page.reload()
  await expect(checkButton(page)).toBeEnabled({ timeout: 60_000 })
  await expect(page.getByText(/当前作品已通过检查/)).toBeVisible()
  await expect(page.getByTestId('practice-tab-basic')).toContainText('已完成')

  const keys = await page.evaluate(() => Object.keys(window.localStorage))
  expect(keys.some(key => key.startsWith('kids-post-practice-v1:') && key.endsWith(':G2-U1-L01_basic'))).toBe(true)
  expect(keys.some(key => key.startsWith('kidscoding-draft:'))).toBe(false)
})

test('OPS-088 G2-U1-L01 进阶：舞台没有坐标由 VM 确认，修好小鸟后通过', async ({ page }) => {
  test.setTimeout(240_000)
  await openPractice(page, L01, 'advanced')
  await checkButton(page).click()
  await expect(status(page)).toContainText(NOT_YET, { timeout: 45_000 })

  await moveBirdIntoNest(page)
  await checkAfterEdit(page, PASSED)
  await expect(page.getByTestId('practice-tab-advanced')).toContainText('已完成')
})

test('OPS-088 G2-U1-L01 创作：自己的台词与回窝的小鸟，作品中心重开', async ({ page }) => {
  test.setTimeout(300_000)
  await openPractice(page, L01, 'creative')

  // Negative: moving the bird alone keeps the lesson's own greeting.
  await moveBirdIntoNest(page)
  await checkAfterEdit(page, NOT_YET)

  await closeGuide(page)
  await selectSprite(gui(page), '小橘猫')
  await editText(page, '你好！我是小橘猫。', '今晚一起看星星吧')
  await checkAfterEdit(page, PASSED)
  await expect(page.getByTestId('practice-tab-creative')).toContainText('已完成')

  await page.goto('/learn/portfolio')
  await page.getByRole('link', { name: '继续编辑作品 →' }).first().click()
  await expect(page.getByTestId('practice-tab-creative')).toHaveAttribute('aria-pressed', 'true', { timeout: 30_000 })
  await expect(runner(page, 'creative')).toBeVisible({ timeout: 45_000 })
  await expect(checkButton(page)).toBeEnabled({ timeout: 60_000 })
  await expect(page.getByText(/当前作品已通过检查/)).toBeVisible()
  await expect(workspace(gui(page)).getByText('今晚一起看星星吧', { exact: true }).first()).toBeAttached()
})

test('OPS-088 G2-U1 单元项目：golden 项目页与独立草稿', async ({ page }) => {
  test.setTimeout(180_000)
  await page.goto('/learn/practice/unit/G2-U1')
  await expect(page.getByRole('heading', { name: '我的第一场 Scratch 小剧场' }).first()).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText('知识清单')).toBeVisible()
  await expect(page.getByText('客观验收与开放部分')).toBeVisible()
  await expect(runner(page, 'creative')).toBeVisible({ timeout: 45_000 })
  await expect(checkButton(page)).toBeEnabled({ timeout: 60_000 })
  // Opening the project writes no practice envelope; only a save or a pass does.
  const keys = await page.evaluate(() => Object.keys(window.localStorage).filter(item => item.startsWith('kids-post-practice-v1:')))
  expect(keys).toEqual([])
  await checkButton(page).click()
  await expect(status(page)).toContainText(NOT_YET, { timeout: 45_000 })
  await expectNoOverflow(page)
})

for (const [name, width, height] of [['desktop', 1440, 900], ['tablet', 768, 1024], ['phone', 375, 812]] as const) {
  test(`OPS-088 G2 golden 练习三断点无横向溢出 @ ${name}`, async ({ browser }, testInfo) => {
    const context = await browser.newContext({
      viewport: { width, height }, hasTouch: width <= 768, deviceScaleFactor: 1,
      ...(width === 375 ? { isMobile: true } : {}),
    })
    try {
      const page = await context.newPage()
      await openPractice(page, L01, 'creative')
      await expect(page.getByTestId('practice-goal')).toBeVisible()
      await expect(page.getByText('AFTER CLASS · 创作练习').first()).toBeVisible()
      await expectNoOverflow(page)
      await testInfo.attach(`G2-U1-L01-creative-${name}`, { body: await page.screenshot({ fullPage: true }), contentType: 'image/png' })
    } finally {
      await context.close()
    }
  })
}

for (const lessonId of G2_LEGACY_GOLDEN_PRACTICE_LESSONS) {
  for (const kind of ['basic', 'advanced', 'creative'] as const) {
    test(`OPS-088 ${lessonId} ${kind}：golden 真实任务未预置答案且 VM 可运行`, async ({ page }) => {
      test.setTimeout(180_000)
      await openPractice(page, lessonId, kind)
      await expect(page.getByTestId('practice-goal')).not.toBeEmpty()
      await expect(page.getByTestId(`practice-tab-${kind}`)).toContainText('未完成')
      await expectBackToGolden(page, lessonId)
      await checkButton(page).click()
      await expect(status(page)).toContainText(NOT_YET, { timeout: 60_000 })
      await expect(page.getByText(/当前作品已通过检查/)).toHaveCount(0)
      await expectNoOverflow(page)
    })
  }
}

test('OPS-088 G2-U2-L01 基础：一次运行里走完整圈并看清每一帧', async ({ page }) => {
  test.setTimeout(240_000)
  const lesson = 'G2-U2-L01'
  await openPractice(page, lesson, 'basic')
  await expect(page.getByTestId('practice-goal')).toContainText('4 帧')

  // Negative: the starter loop is too fast and not a whole multiple of four frames.
  await checkButton(page).click()
  await expect(status(page)).toContainText(NOT_YET, { timeout: 45_000 })

  await closeGuide(page)
  await selectSprite(gui(page), '小橘猫')
  await editBlock(page, 'cat_repeat', '6', '8')
  await editBlock(page, 'cat_wait', '0', '0.3')
  await checkAfterEdit(page, PASSED)
  await expect(page.getByTestId('practice-tab-basic')).toContainText('已完成')

  await page.reload()
  await expect(checkButton(page)).toBeEnabled({ timeout: 60_000 })
  await expect(page.getByText(/当前作品已通过检查/)).toBeVisible()
  const keys = await page.evaluate(() => Object.keys(window.localStorage))
  expect(keys.some(key => key.startsWith('kids-post-practice-v1:') && key.endsWith(':G2-U2-L01_basic'))).toBe(true)
  expect(keys.some(key => key.startsWith('kidscoding-draft:'))).toBe(false)
})
