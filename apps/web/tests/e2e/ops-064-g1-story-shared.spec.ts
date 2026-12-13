import { expect, test, type Page } from '@playwright/test'

import { G1_STORY_PRACTICE, G1_STORY_PROJECTS } from '../../src/features/practice/g1-story-practice'
import { practiceDraftKey, type PracticeDraft } from '../../src/features/practice/practice-storage'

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
 *
 * OPS-088：故事练习与项目迁入 V3 故事工作台（StudioShell + LessonWorkspace + 课堂
 * StoryLessonEditorSlot / StoryLessonStage / StoryLessonRunAdapter）。断言语义不变，
 * 只换 V3 节点：运行 / 停止 story-run-current；通过与失败码读外框 practice-status 的
 * data-run / data-failure；刷新恢复读 studio-save-message；保存状态读 studio-save-chip；
 * 舞台 story-generic-stage；台词下拉在“本关指引”折叠区的积木调整里（story-tuner-<序号>-LINE）。
 * L02 对白练习挂课堂同一套轮流说话插槽（TurnTakingEditorSlot / TurnTakingStageSlot /
 * TurnTakingRunAdapter）：运行 / 停止 g1-u1-l02-run，台词下拉在“本关指引与积木顺序”
 * 折叠区（g1-u1-l02-block-line-<序号>），分层提示在任务卡的练习提示入口
 * （practice-step-coach，复用课堂 StepCoachCard，默认折叠、逐层展开）。
 */
// OPS-088 起截图写入独立目录，重复运行不再覆盖 OPS-064 历史证据。
const EVIDENCE = '../../docs/roadmap/OPS-088-evidence'

async function waitWorkspace(page: Page) {
  await expect(page.getByTestId('lesson-blockly-workspace').locator('svg.blocklySvg')).toBeVisible({ timeout: 60_000 })
}

/** L02 对白：逐块台词下拉在“本关指引与积木顺序”折叠区里，孩子先展开再选（同课堂 V3）。 */
async function openDialogueGuide(page: Page) {
  const details = page.locator('details.kc-v3-editor-details')
  if (!(await details.evaluate((el) => (el as HTMLDetailsElement).open))) await details.locator('summary').first().click()
}

function dialogueRun(page: Page) {
  return page.getByTestId('g1-u1-l02-run')
}

/** V3 把点按添加 / 清空收在积木工具折叠区里，孩子先展开再用（同 g1-story-golden-family）。 */
async function openBlockTools(page: Page) {
  const tools = page.getByTestId('golden-block-tools')
  if (!(await tools.evaluate((el) => el.parentElement?.hasAttribute('open')))) await tools.click()
}

async function v3Build(page: Page, types: string[]) {
  await openBlockTools(page)
  await page.getByTestId('lesson-clear-program').click()
  for (const type of types) await page.getByTestId(`lesson-add-${type}`).click()
}

async function v3Add(page: Page, type: string) {
  await openBlockTools(page)
  await page.getByTestId(`lesson-add-${type}`).click()
}

/** 台词下拉：展开“本关指引、积木顺序与调整”与积木调整区（同 g1-story-golden-family）。 */
async function openTuner(page: Page) {
  const details = page.getByTestId('story-editor-details')
  if (!(await details.evaluate((el) => (el as HTMLDetailsElement).open))) await details.locator('summary').first().click()
  const tuner = page.getByTestId('story-block-tuner')
  if (!(await tuner.evaluate((el) => (el as HTMLDetailsElement).open))) await page.getByTestId('story-tuner-toggle').click()
}

function status(page: Page) {
  return page.getByTestId('practice-status')
}

async function v3Run(page: Page) {
  await page.getByTestId('story-run-current').click()
}

/** 手机断点下 V3 分栏只显示一栏：/learn/practice/* 用页内分栏切换按钮（同 G0 spec）。 */
async function showPane(page: Page, pane: 'task' | 'code' | 'stage') {
  const tabs = page.getByTestId('v3-mobiletabs')
  if (await tabs.isVisible()) await page.getByTestId(`v3-pane-${pane}`).click()
}

/** Seeds a draft for the confirmed browser guest, then reloads to restore it (V3). */
async function seedDraft(page: Page, draft: Omit<PracticeDraft, 'version' | 'savedAt'>) {
  await expect(page.getByText(/^练习草稿键：/)).toHaveCount(0)
  const guest = (await page.context().cookies()).find((cookie) => cookie.name === 'kc_guest_id')
  expect(guest, 'the browser has a confirmed guest identity').toBeTruthy()
  const key = practiceDraftKey(`guest:${guest!.value}`, draft.exerciseId)
  expect(key).toMatch(/^kids-post-practice-v1:/)
  const value: PracticeDraft = { ...draft, version: 1, savedAt: new Date().toISOString() }
  await page.evaluate(
    ({ key: storageKey, raw }) => window.localStorage.setItem(storageKey, raw),
    { key: key!, raw: JSON.stringify(value) },
  )
  await page.reload()
  await waitWorkspace(page)
  await expect(page.getByTestId('studio-save-message')).toContainText('已恢复', { timeout: 20_000 })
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
  await expect(page.getByTestId('practice-runner-basic')).toHaveAttribute('data-workbench', 'blockly-v3')
  await expect(page.getByTestId('g1-u1-l02-slot')).toBeVisible()
  await waitWorkspace(page)
  const run = dialogueRun(page)

  // Starter only has the start hat: the real dialogue judge reports a missing line.
  await run.click()
  await expect(status(page)).toHaveAttribute('data-failure', 'missing_line', { timeout: 10_000 })
  await expect(status(page)).toHaveAttribute('data-run', 'failed')

  // Rabbit greets first: switch, say 你好, switch back, fox answers.
  await v3Build(page, ['when_start', 'switch_character', 'say_line', 'switch_character', 'say_line'])
  await openDialogueGuide(page)
  await page.getByTestId('g1-u1-l02-block-line-2').selectOption('hello')
  await page.getByTestId('g1-u1-l02-block-line-4').selectOption('glad')
  await run.click()
  await expect(status(page)).toHaveAttribute('data-run', 'passed', { timeout: 20_000 })
  await expect(status(page)).toHaveAttribute('data-failure', '')
  await page.screenshot({ path: `${EVIDENCE}/G1-U1-L02-basic-desktop-passed.png`, fullPage: true })

  // Stop while playing clears the judgment without touching the program; rerun passes again.
  await run.click()
  await expect(run).toHaveAttribute('data-running', 'true', { timeout: 10_000 })
  await run.click()
  await expect(run).toHaveAttribute('data-running', 'false', { timeout: 10_000 })
  await expect(status(page)).toHaveAttribute('data-run', 'none')
  await run.click()
  await expect(status(page)).toHaveAttribute('data-run', 'passed', { timeout: 20_000 })

  // Hints reveal one layer at a time, never the whole answer.
  // 与 main 原断言同强度：点之前 0 层、点一次恰好 1 层，后面的层不提前出现。
  const hints = exercise('G1-U1-L02', 'basic').hints
  const coach = page.getByTestId('practice-step-coach')
  const shownTiers = coach.locator('[data-testid^="practice-step-coach-hint-"]')
  await expect(shownTiers).toHaveCount(0)
  for (const hint of hints.slice(0, 3)) await expect(coach).not.toContainText(hint)
  await page.getByTestId('practice-step-coach-show').click()
  await expect(shownTiers).toHaveCount(1)
  await expect(page.getByTestId('practice-step-coach-hint-1')).toContainText(hints[0])
  await expect(coach).not.toContainText(hints[1])
  await expect(coach).not.toContainText(hints[2])
  // 展开提示不动判定。
  await expect(status(page)).toHaveAttribute('data-run', 'passed')

  // Reload restores only the practice key, never a classroom draft.
  await expect(page.getByTestId('studio-save-chip')).toHaveAttribute('data-state', 'saved', { timeout: 10_000 })
  await page.reload()
  await waitWorkspace(page)
  await expect(page.getByTestId('studio-save-message')).toContainText('已恢复', { timeout: 20_000 })
  await dialogueRun(page).click()
  await expect(status(page)).toHaveAttribute('data-run', 'passed', { timeout: 20_000 })

  const keys = await page.evaluate(() => Object.keys(window.localStorage))
  expect(keys.some((key) => key.startsWith('kids-post-practice-v1:'))).toBe(true)
  expect(keys.some((key) => key.startsWith('kidscoding-draft:'))).toBe(false)
})

test('OPS-064 U3 点击：真实点击宝箱后才判定，补字幕与开箱后通过', async ({ page }) => {
  await page.goto('/learn/practice/G1-U3-L01')
  await expect(page.getByTestId('practice-runner-basic')).toBeVisible({ timeout: 30_000 })
  await waitWorkspace(page)
  const run = page.getByTestId('story-run-current')
  const chest = page.getByTestId('story-prop-chest-main')

  // Starter reacts to a click but its handler has no visible result yet.
  // The run waits for a real stage click: no judgment until the chest is clicked.
  await v3Run(page)
  await expect(run).toHaveAttribute('data-running', 'true', { timeout: 10_000 })
  await expect(status(page)).toHaveAttribute('data-run', 'none')
  await chest.click()
  await expect(status(page)).toHaveAttribute('data-failure', 'no_run', { timeout: 10_000 })
  await expect(status(page)).toHaveAttribute('data-run', 'failed')

  // Opening before the caption is a real ordering failure.
  await v3Add(page, 'story_open_chest')
  await v3Run(page)
  await expect(run).toHaveAttribute('data-running', 'true', { timeout: 10_000 })
  await expect(status(page)).toHaveAttribute('data-run', 'none')
  await chest.click()
  await expect(status(page)).toHaveAttribute('data-failure', 'wrong_click_order', { timeout: 10_000 })

  // Repair through the real palette: caption first, then open the chest once.
  await v3Build(page, ['when_clicked', 'story_subtitle', 'story_open_chest'])
  await openTuner(page)
  await page.getByTestId('story-tuner-1-LINE').selectOption('sub-reward')

  // Stop while the run waits for the click: no judgment, the program is untouched.
  await v3Run(page)
  await expect(run).toHaveAttribute('data-running', 'true', { timeout: 10_000 })
  await run.click()
  await expect(run).toHaveAttribute('data-running', 'false', { timeout: 10_000 })
  await expect(status(page)).toHaveAttribute('data-run', 'none')

  // Rerun and really click: passes.
  await v3Run(page)
  await expect(run).toHaveAttribute('data-running', 'true', { timeout: 10_000 })
  await chest.click()
  await expect(status(page)).toHaveAttribute('data-run', 'passed', { timeout: 20_000 })
  await expect(status(page)).toHaveAttribute('data-failure', '')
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
  await v3Run(page)
  await expect(status(page)).toHaveAttribute('data-failure', 'wrong_path', { timeout: 20_000 })
  await expect(status(page)).toHaveAttribute('data-run', 'failed')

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
  await v3Run(page)
  await expect(status(page)).toHaveAttribute('data-run', 'passed', { timeout: 20_000 })
  await expect(status(page)).toHaveAttribute('data-envelope', 'passed', { timeout: 10_000 })
  await page.screenshot({ path: `${EVIDENCE}/G1-U2-L03-basic-desktop-passed.png`, fullPage: true })

  // Restoring again keeps the repair (fields survived the save path).
  await page.reload()
  await waitWorkspace(page)
  await expect(page.getByTestId('studio-save-message')).toContainText('已恢复', { timeout: 20_000 })
  await v3Run(page)
  await expect(status(page)).toHaveAttribute('data-run', 'passed', { timeout: 20_000 })

  // Practice writes only its own envelope, never a classroom draft key.
  const keys = await page.evaluate(() => Object.keys(window.localStorage))
  expect(keys.some((key) => key.startsWith('kids-post-practice-v1:'))).toBe(true)
  expect(keys.some((key) => key.includes('kidscoding-draft:'))).toBe(false)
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
  await v3Run(page)
  await expect(status(page)).toHaveAttribute('data-run', 'passed', { timeout: 20_000 })
  await expect(page.getByTestId('studio-save-chip')).toHaveAttribute('data-state', 'saved', { timeout: 10_000 })
  await expect(status(page)).toHaveAttribute('data-envelope', 'passed')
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
    await expect(page.getByTestId('practice-runner-basic')).toHaveAttribute('data-workbench', 'blockly-v3')
    await waitWorkspace(page)
    await showPane(page, 'stage')
    await expect(page.getByTestId('story-generic-stage')).toBeVisible()
    let overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow).toBeLessThanOrEqual(1)
    await page.screenshot({ path: `${EVIDENCE}/G1-U4-L01-${viewport.name}.png`, fullPage: true })

    await page.goto('/learn/practice/unit/G1-U1')
    await expect(page.getByTestId('practice-runner-creative')).toBeVisible({ timeout: 30_000 })
    await expect(page.getByTestId('practice-runner-creative')).toHaveAttribute('data-workbench', 'blockly-v3')
    await waitWorkspace(page)
    await showPane(page, 'stage')
    await expect(page.getByTestId('story-generic-stage')).toBeVisible()
    overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow).toBeLessThanOrEqual(1)
    await page.screenshot({ path: `${EVIDENCE}/G1-U1-project-${viewport.name}.png`, fullPage: true })
  })
}
