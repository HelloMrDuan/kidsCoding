import { expect, test, type Page } from '@playwright/test'

import { getPracticeExerciseById, getUnitPracticeProject } from '../../src/features/practice/practice-registry'
import { projectAsPracticeExercise } from '../../src/features/practice/unit-project-exercise'

/**
 * OPS-088 迁移缺失整改：V3 练习工作台任务栏三级提示，真实 Chrome 代表性验收。
 *
 * 入口是课堂已验收的 StepCoachCard：Grid / Event 插槽本来就渲染（grid-step-coach /
 * event-step-coach），故事 / 对白 / 故事单元项目由练习工作台提供同一张卡
 * （practice-step-coach）。三层原文来自 practiceHints(exercise)（全量数据契约见
 * practice-hints-contract.test.ts）。这里验证：
 * - 默认折叠，按需逐层展开，后面的层不提前出现，看完不再给更多；
 * - 先用真实积木改程序并真实运行，再展开三层：积木、舞台、运行状态、判定与本机草稿都不变；
 * - 1440×900 / 1366×768 / 768×1024 / 375×812 四种视口可展开且无横向溢出；
 * - 正式故事课堂不出现练习提示卡。
 * 不为 288 道练习逐题复制同一条 e2e。
 */
const VIEWPORTS = [
  { name: '1440x900', width: 1440, height: 900 },
  { name: '1366x768', width: 1366, height: 768 },
  { name: '768x1024', width: 768, height: 1024 },
  { name: '375x812', width: 375, height: 812 },
] as const

type Surface = {
  name: string
  url: string
  runner: string
  /** 提示卡 testid 前缀：Grid/Event 用插槽原有卡，故事/对白/项目用练习提示卡。 */
  coach: string
  run: string
  hints: readonly string[]
}

function exerciseHints(id: string) {
  const exercise = getPracticeExerciseById(id)
  expect(exercise, `${id} 必须已登记`).toBeTruthy()
  return exercise!.hints.slice(0, 3)
}

function projectHints(unitId: string) {
  const project = getUnitPracticeProject(unitId)
  expect(project, `${unitId} 单元项目必须已登记`).toBeTruthy()
  return projectAsPracticeExercise(project!).hints.slice(0, 3)
}

const practiceUrl = (id: string) => `/learn/practice/${id.split('/')[0]}?exercise=${encodeURIComponent(id)}`

const SURFACES: Surface[] = [
  { name: 'grid', url: practiceUrl('G0-U1-L01/basic'), runner: 'practice-runner-basic', coach: 'grid-step-coach', run: 'ws-run-toggle', hints: exerciseHints('G0-U1-L01/basic') },
  { name: 'event', url: practiceUrl('G0-U2-L01/basic'), runner: 'practice-runner-basic', coach: 'event-step-coach', run: 'ws-run-toggle', hints: exerciseHints('G0-U2-L01/basic') },
  { name: 'story', url: practiceUrl('G1-U1-L03/basic'), runner: 'practice-runner-basic', coach: 'practice-step-coach', run: 'story-run-current', hints: exerciseHints('G1-U1-L03/basic') },
  { name: 'dialogue', url: practiceUrl('G1-U1-L02/basic'), runner: 'practice-runner-basic', coach: 'practice-step-coach', run: 'g1-u1-l02-run', hints: exerciseHints('G1-U1-L02/basic') },
  { name: 'project', url: '/learn/practice/unit/G1-U1', runner: 'practice-runner-creative', coach: 'practice-step-coach', run: 'story-run-current', hints: projectHints('G1-U1') },
]

const surface = (name: string) => SURFACES.find((item) => item.name === name)!

async function waitWorkspace(page: Page) {
  await expect(page.getByTestId('lesson-blockly-workspace').locator('svg.blocklySvg')).toBeVisible({ timeout: 60_000 })
}

async function open(page: Page, item: Surface) {
  await page.goto(item.url)
  await expect(page.getByTestId(item.runner)).toBeVisible({ timeout: 30_000 })
  await expect(page.getByTestId(item.runner)).toHaveAttribute('data-workbench', 'blockly-v3')
  await waitWorkspace(page)
}

/** 手机 / 平板 V3 分栏只显示一栏：练习页用页内分栏切换按钮（同 G0/G1 spec）。 */
async function showPane(page: Page, pane: 'task' | 'code' | 'stage') {
  const tabs = page.getByTestId('v3-mobiletabs')
  if (await tabs.isVisible()) await page.getByTestId(`v3-pane-${pane}`).click()
}

function status(page: Page) {
  return page.getByTestId('practice-status')
}

/** 默认折叠 → 逐层展开到第 3 层；每一步都确认后面的层还没出现。 */
async function revealTiers(page: Page, item: Surface) {
  const card = page.getByTestId(item.coach)
  const shown = card.locator(`[data-testid^="${item.coach}-hint-"]`)
  await expect(card).toBeVisible()
  await expect(shown).toHaveCount(0)
  for (const hint of item.hints) await expect(card).not.toContainText(hint)

  await page.getByTestId(`${item.coach}-show`).click()
  for (let tier = 1; tier <= 3; tier += 1) {
    if (tier > 1) await page.getByTestId(`${item.coach}-more`).click()
    await expect(shown).toHaveCount(1)
    await expect(page.getByTestId(`${item.coach}-hint-${tier}`)).toContainText(item.hints[tier - 1])
    for (const later of item.hints.slice(tier)) await expect(card).not.toContainText(later)
  }
  await expect(page.getByTestId(`${item.coach}-more`)).toHaveCount(0)
  await expect(card).toContainText('提示看完了，先自己试一试。')
}

async function savedDraftKey(page: Page): Promise<string> {
  const keys = await page.evaluate(() =>
    Object.keys(window.localStorage).filter((key) => key.startsWith('kids-post-practice-v1:')),
  )
  expect(keys).toHaveLength(1)
  return keys[0]!
}

/** 积木、舞台、运行状态、判定与本机草稿的可比较快照。 */
async function workbenchState(page: Page, item: Surface, key: string) {
  const canvas = page.getByTestId('lesson-blockly-workspace').locator('svg.blocklySvg > g.blocklyWorkspace > g.blocklyBlockCanvas')
  const blocks = canvas.locator('g.blocklyDraggable')
  return {
    blockCount: await blocks.count(),
    blockText: (await canvas.textContent())?.replace(/\s+/g, ' ').trim() ?? '',
    stage: await page.getByTestId('v3-stage-region').evaluate((el) => el.innerHTML),
    running: await page.getByTestId(item.run).getAttribute('data-running'),
    run: await status(page).getAttribute('data-run'),
    failure: await status(page).getAttribute('data-failure'),
    saveState: await page.getByTestId('studio-save-chip').getAttribute('data-state'),
    draft: await page.evaluate((storageKey) => window.localStorage.getItem(storageKey), key),
  }
}

async function addFirstBlock(page: Page) {
  const tools = page.getByTestId('golden-block-tools')
  if (!(await tools.evaluate((el) => (el.parentElement as HTMLDetailsElement).open))) await tools.click()
  // “开始时”类帽子积木一节课只允许一块，选第一块非帽子积木才会真的多一块。
  await page.locator('[data-testid^="lesson-add-"]:not([data-testid^="lesson-add-when_"])').first().click()
}

for (const name of ['grid', 'event', 'story', 'dialogue', 'project']) {
  test(`OPS-088 练习提示 ${name}：真实编辑并运行后逐层展开，积木/舞台/运行/判定/草稿都不变`, async ({ page }) => {
    test.setTimeout(180_000)
    const item = surface(name)
    await page.setViewportSize({ width: 1440, height: 900 })
    await open(page, item)
    await expect(page.getByText(/^练习草稿键：/)).toHaveCount(0)

    // 真实积木改一次程序，再真实运行到出判定。
    const before = await page.getByTestId('lesson-blockly-workspace').locator('svg.blocklySvg > g.blocklyWorkspace > g.blocklyBlockCanvas g.blocklyDraggable').count()
    await addFirstBlock(page)
    await expect(page.getByTestId('lesson-blockly-workspace').locator('svg.blocklySvg > g.blocklyWorkspace > g.blocklyBlockCanvas g.blocklyDraggable')).toHaveCount(before + 1)
    await page.getByTestId(item.run).click()
    await expect(status(page)).toHaveAttribute('data-run', /^(passed|failed)$/, { timeout: 30_000 })
    await expect(page.getByTestId('studio-save-chip')).toHaveAttribute('data-state', 'saved', { timeout: 15_000 })
    const key = await savedDraftKey(page)
    const settled = await workbenchState(page, item, key)
    expect(settled.blockCount).toBe(before + 1)
    expect(settled.draft).not.toBeNull()

    await revealTiers(page, item)

    // 等过外壳的自动保存防抖窗口，再逐项比较。
    await page.waitForTimeout(1_500)
    expect(await workbenchState(page, item, key)).toEqual(settled)
  })
}

for (const viewport of VIEWPORTS) {
  test(`OPS-088 练习提示四视口：故事 / 对白 / 单元项目可逐层展开且无横向溢出 @ ${viewport.name}`, async ({ page }, testInfo) => {
    test.setTimeout(240_000)
    await page.setViewportSize({ width: viewport.width, height: viewport.height })
    for (const name of ['story', 'dialogue', 'project']) {
      const item = surface(name)
      await open(page, item)
      await showPane(page, 'task')
      await revealTiers(page, item)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(overflow, `${name} @ ${viewport.name}`).toBeLessThanOrEqual(1)
      await page.screenshot({ path: testInfo.outputPath(`practice-hints-${name}-${viewport.name}.png`), fullPage: true })
    }
  })
}

test('故事创作练习只显示一次任务目标，编辑指引不提前揭示提示', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const item = {
    ...surface('story'),
    url: practiceUrl('G1-U1-L03/creative'),
    runner: 'practice-runner-creative',
    hints: exerciseHints('G1-U1-L03/creative'),
  }
  await open(page, item)
  const task = page.getByTestId('story-task-card')
  await expect(task.getByText('森林开场，经过河边，最后到山洞；至少移动两次，并有一句字幕。', { exact: true })).toHaveCount(1)
  await expect(task.getByText(/^关卡目标：/)).toHaveCount(0)
  const details = page.getByTestId('story-editor-details')
  await details.getByText('本关指引、积木顺序与调整', { exact: true }).click()
  const guide = page.getByTestId('story-step-guide')
  await expect(guide).toBeVisible()
  for (const hint of item.hints) await expect(guide).not.toContainText(hint)
  await revealTiers(page, item)
})

test('手机切换故事练习面板后停止正在朗读的提示', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  const item = surface('story')
  await open(page, item)
  await showPane(page, 'task')
  await page.getByTestId(`${item.coach}-show`).click()
  const read = page.getByTestId(`${item.coach}-read-hint-1`)
  await read.click()
  await expect(read).toHaveAttribute('aria-pressed', 'true')
  await showPane(page, 'code')
  await expect(read).toBeHidden()
  await expect(read).toHaveAttribute('data-readaloud-state', 'stopped')
  await expect(read).not.toHaveAttribute('data-audio-source')
  await showPane(page, 'task')
  await expect(read).toBeVisible()
  await expect(read).toHaveAttribute('aria-pressed', 'false')
})

test('OPS-088 正式故事课堂（V3 金课，同一插槽）不出现练习提示卡', async ({ page }) => {
  test.setTimeout(180_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  // 提示卡只会插在这两个插槽的 V3 任务卡里：等到任务卡出现，再确认课堂没有它。
  for (const [lessonId, taskCard] of [['G1-U1-L03', 'story-task-card'], ['G1-U1-L02', 'g1-u1-l02-step-header']] as const) {
    await page.goto(`/learn/story-lab/${lessonId}/golden`)
    await expect(page.locator('.kc-v3-task')).toBeVisible({ timeout: 60_000 })
    await expect(page.getByTestId(taskCard)).toBeVisible({ timeout: 60_000 })
    await expect(page.getByTestId('practice-step-coach')).toHaveCount(0)
  }
})
