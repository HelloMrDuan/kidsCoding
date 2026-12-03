import { expect, test, type Page } from '@playwright/test'

import { G1_STORY_PRACTICE, G1_STORY_PROJECTS } from '../../src/features/practice/g1-story-practice'
import type { PracticeDraft } from '../../src/features/practice/practice-storage'

/**
 * OPS-064 G1 共享故事练习真实验收（G1-U1-L02 起 + 单元综合项目）。
 *
 * 共享运行器不复制课堂：判定仍走 judgeStory / judgeTurnTakingProgram，
 * 舞台仍是课程舞台，点击类练习必须真实点舞台道具才判定。这里覆盖：
 * - L02 对白练习：初始失败 → 用真实积木面板修复 → 通过 → 停止/重跑；
 * - U3 点击练习：真实点击宝箱后才判定，补字幕和开箱后通过；
 * - U2 坐标练习：初始程序走错路线 → 恢复本机草稿（含下拉字段）→ 通过；
 * - U1 单元项目：项目页真实运行通过、保存后出现在作品中心；
 * - 桌面/平板/手机三断点无横向溢出与截图。
 */
const EVIDENCE = '../../docs/roadmap/OPS-064-evidence'

async function waitWorkspace(page: Page) {
  await expect(page.getByTestId('lesson-blockly-workspace').locator('svg.blocklySvg')).toBeVisible({ timeout: 60_000 })
}

async function build(page: Page, types: string[]) {
  await page.getByTestId('lesson-clear-program').click()
  for (const type of types) await page.getByTestId(`lesson-add-${type}`).click()
}

async function add(page: Page, type: string) {
  await page.getByTestId(`lesson-add-${type}`).click()
}

async function draftKey(page: Page): Promise<string> {
  const text = await page.getByTestId('practice-draft-key').textContent()
  const key = (text ?? '').replace('练习草稿键：', '').trim()
  expect(key).toMatch(/^kids-post-practice-v1:/)
  return key
}

/** Seeds a draft the same way the editor saves one, then reloads to restore it. */
async function seedDraft(page: Page, draft: Omit<PracticeDraft, 'version' | 'savedAt'>) {
  const key = await draftKey(page)
  const value: PracticeDraft = { ...draft, version: 1, savedAt: new Date().toISOString() }
  await page.evaluate(
    ({ key: storageKey, raw }) => window.localStorage.setItem(storageKey, raw),
    { key, raw: JSON.stringify(value) },
  )
  await page.reload()
  await expect(page.getByTestId('practice-run-status')).toContainText('已恢复', { timeout: 20_000 })
  await waitWorkspace(page)
}

function exercise(lessonId: string, kind: 'basic' | 'advanced' | 'creative') {
  const level = G1_STORY_PRACTICE[lessonId]
  const found = level?.exercises.find((item) => item.kind === kind)
  expect(found, `${lessonId}/${kind} 必须已登记`).toBeTruthy()
  return found!
}

test('OPS-064 L02 对白：初始缺台词真实失败，重拼后通过并可停止重跑、恢复', async ({ page }) => {
  await page.goto('/learn/practice/G1-U1-L02')
  await expect(page.getByTestId('practice-runner-basic')).toBeVisible({ timeout: 30_000 })
  await waitWorkspace(page)

  // Starter only has the start hat: the real dialogue judge reports a missing line.
  await page.getByTestId('practice-run').click()
  await expect(page.getByTestId('practice-run-status')).toHaveAttribute('data-failure', 'missing_line', { timeout: 10_000 })
  await expect(page.getByTestId('practice-pass')).toHaveCount(0)

  // Rabbit greets first: switch, say 你好, switch back, fox answers.
  await build(page, ['when_start', 'switch_character', 'say_line', 'switch_character', 'say_line'])
  await page.getByTestId('practice-say-line-2').selectOption('hello')
  await page.getByTestId('practice-say-line-4').selectOption('glad')
  await page.getByTestId('practice-run').click()
  await expect(page.getByTestId('practice-pass')).toBeVisible({ timeout: 20_000 })
  await page.screenshot({ path: `${EVIDENCE}/G1-U1-L02-basic-desktop-passed.png`, fullPage: true })

  // Stop clears the pass banner without touching the program; rerun passes again.
  await page.getByTestId('practice-stop').click()
  await expect(page.getByTestId('practice-pass')).toHaveCount(0)
  await page.getByTestId('practice-run').click()
  await expect(page.getByTestId('practice-pass')).toBeVisible({ timeout: 20_000 })

  // Hints reveal one layer at a time, never the whole answer.
  await expect(page.getByTestId('practice-hints')).toHaveCount(0)
  await page.getByTestId('practice-hint').click()
  await expect(page.getByTestId('practice-hints').locator('li')).toHaveCount(1)

  // Reload restores only the practice key, never a classroom draft.
  await page.reload()
  await waitWorkspace(page)
  await expect(page.getByTestId('practice-run-status')).toContainText('已恢复', { timeout: 10_000 })
  await page.getByTestId('practice-run').click()
  await expect(page.getByTestId('practice-pass')).toBeVisible({ timeout: 20_000 })
  await expect(page.getByTestId('practice-save-state')).toHaveAttribute('data-state', 'saved')

  const keys = await page.evaluate(() => Object.keys(window.localStorage))
  expect(keys.some((key) => key.startsWith('kids-post-practice-v1:'))).toBe(true)
  expect(keys.some((key) => key.startsWith('kidscoding-draft:'))).toBe(false)
})

test('OPS-064 U3 点击：真实点击宝箱后才判定，补字幕与开箱后通过', async ({ page }) => {
  await page.goto('/learn/practice/G1-U3-L01')
  await expect(page.getByTestId('practice-runner-basic')).toBeVisible({ timeout: 30_000 })
  await waitWorkspace(page)

  // Starter reacts to a click but its handler has no visible result yet.
  await page.getByTestId('practice-run').click()
  await expect(page.getByTestId('practice-click-hint')).toBeVisible({ timeout: 10_000 })
  await expect(page.getByTestId('practice-story-stage')).toHaveAttribute('data-awaiting-click', 'true')
  await page.getByTestId('story-prop-chest-main').click()
  await expect(page.getByTestId('practice-run-status')).toHaveAttribute('data-failure', 'no_run', { timeout: 10_000 })

  // Opening before the caption is a real ordering failure.
  await add(page, 'story_open_chest')
  await page.getByTestId('practice-run').click()
  await expect(page.getByTestId('practice-click-hint')).toBeVisible()
  await page.getByTestId('story-prop-chest-main').click()
  await expect(page.getByTestId('practice-run-status')).toHaveAttribute('data-failure', 'wrong_click_order', { timeout: 10_000 })

  // Repair through the real palette: caption first, then open the chest once.
  await build(page, ['when_clicked', 'story_subtitle', 'story_open_chest'])
  await page.getByTestId('practice-say-line-1').selectOption('sub-reward')
  await page.getByTestId('practice-run').click()
  await expect(page.getByTestId('practice-click-hint')).toBeVisible()
  await page.getByTestId('story-prop-chest-main').click()
  await expect(page.getByTestId('practice-pass')).toBeVisible({ timeout: 20_000 })
  await page.screenshot({ path: `${EVIDENCE}/G1-U3-L01-basic-desktop-passed.png`, fullPage: true })
})

test('OPS-064 坐标练习：初始路线走错，恢复含下拉字段的草稿后通过', async ({ page }) => {
  const target = exercise('G1-U2-L03', 'basic')
  const solution = target.solutions?.[0]
  expect(solution, 'G1-U2-L03/basic 必须有参考解').toBeTruthy()
  await page.goto('/learn/practice/G1-U2-L03')
  await expect(page.getByTestId('practice-runner-basic')).toBeVisible({ timeout: 30_000 })
  await waitWorkspace(page)

  // Starter is 40 right + 20 right; the judge needs the middle 40 up.
  await page.getByTestId('practice-run').click()
  await expect(page.getByTestId('practice-run-status')).toHaveAttribute('data-failure', 'wrong_path', { timeout: 10_000 })

  // Blocks carry dropdown fields (DX/DY); storage must round-trip them.
  await seedDraft(page, {
    exerciseId: target.id,
    lessonId: target.lessonId,
    unitId: target.unitId,
    kind: target.kind,
    title: target.title,
    blocks: structuredClone(solution!),
    passed: false,
  })
  await page.getByTestId('practice-run').click()
  await expect(page.getByTestId('practice-pass')).toBeVisible({ timeout: 20_000 })
  await page.screenshot({ path: `${EVIDENCE}/G1-U2-L03-basic-desktop-passed.png`, fullPage: true })

  // Restoring again keeps the repair (fields survived the save path).
  await page.reload()
  await waitWorkspace(page)
  await page.getByTestId('practice-run').click()
  await expect(page.getByTestId('practice-pass')).toBeVisible({ timeout: 20_000 })
})

test('OPS-064 单元项目：U1 项目真实运行通过并出现在作品中心', async ({ page }) => {
  const project = G1_STORY_PROJECTS['G1-U1']
  expect(project?.storyExercise, 'G1-U1 项目必须已登记并带故事练习').toBeTruthy()
  const story = project!.storyExercise!
  const projectSolution = story.solutions?.[0]
  expect(projectSolution, 'G1-U1 项目必须有参考解').toBeTruthy()

  await page.goto('/learn/practice/unit/G1-U1')
  await expect(page.getByTestId('practice-runner-creative')).toBeVisible({ timeout: 30_000 })
  await waitWorkspace(page)

  await seedDraft(page, {
    exerciseId: story.id,
    lessonId: story.lessonId,
    unitId: story.unitId,
    kind: 'project',
    title: story.title,
    blocks: structuredClone(projectSolution!),
    passed: false,
    workTitle: '森林邮差第二版',
  })
  await page.getByTestId('practice-run').click()
  await expect(page.getByTestId('practice-pass')).toBeVisible({ timeout: 20_000 })
  await expect(page.getByTestId('practice-save-state')).toHaveAttribute('data-state', 'saved')
  await page.screenshot({ path: `${EVIDENCE}/G1-U1-project-desktop-passed.png`, fullPage: true })

  await page.goto('/learn/portfolio')
  await expect(page.getByText('森林邮差第二版').first()).toBeVisible({ timeout: 30_000 })
})

for (const viewport of [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'phone', width: 375, height: 812 },
]) {
  test(`OPS-064 共享练习与单元项目三断点无横向溢出 @ ${viewport.name}`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height })

    await page.goto('/learn/practice/G1-U4-L01')
    await expect(page.getByTestId('practice-runner-basic')).toBeVisible({ timeout: 30_000 })
    await expect(page.getByTestId('practice-story-stage')).toBeVisible()
    let overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow).toBeLessThanOrEqual(1)
    await page.screenshot({ path: `${EVIDENCE}/G1-U4-L01-${viewport.name}.png`, fullPage: true })

    await page.goto('/learn/practice/unit/G1-U1')
    await expect(page.getByTestId('practice-runner-creative')).toBeVisible({ timeout: 30_000 })
    await expect(page.getByTestId('practice-story-stage')).toBeVisible()
    overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow).toBeLessThanOrEqual(1)
    await page.screenshot({ path: `${EVIDENCE}/G1-U1-project-${viewport.name}.png`, fullPage: true })
  })
}
