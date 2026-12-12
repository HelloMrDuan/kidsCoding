import { expect, test, type Page } from '@playwright/test'

import { clickLessonControl, isLaunchV3, showLessonPane } from './lesson-pane-helpers'

/**
 * OPS-056: lesson-10 now runs in the V3 launch studio
 * (/studio/blockly/launch/<id>; the old /learn/lesson/<id> entry 308-redirects).
 * Everything up to /project/<id>/complete asserts the V3 DOM; the completion
 * page keeps its own DuoProject workbench and its original assertions.
 * DOM mapping (same strength): data-position -> data-steps,
 * stage-character-partner -> stage-character-friend, duo-result failure copy ->
 * stage-run-reason, duo-result 运行成功 -> run toggle back to 运行 + stage 运行成功,
 * lesson-task-card 第 N 关 -> launch-v3-step-progress 第 N /,
 * duo-active-actor at 第 3 关 -> lesson-playable-stage[data-active-actor].
 */
const LESSON = 'lesson-10-second-friend'

async function add(page: Page, ...types: string[]) {
  for (const type of types) await clickLessonControl(page, `lesson-add-${type}`)
}
async function stageClick(page: Page, testId: string) {
  await showLessonPane(page, 'stage')
  await page.getByTestId(testId).click()
}
async function positions(page: Page, fox: number, bear: number) {
  await showLessonPane(page, 'stage')
  if (isLaunchV3(page)) {
    await expect(page.getByTestId('stage-character-main')).toHaveAttribute('data-steps', String(fox))
    await expect(page.getByTestId('stage-character-friend')).toHaveAttribute('data-steps', String(bear))
    return
  }
  await expect(page.getByTestId('stage-character-main')).toHaveAttribute('data-position', String(fox))
  await expect(page.getByTestId('stage-character-partner')).toHaveAttribute('data-position', String(bear))
}
async function pressRun(page: Page) {
  await clickLessonControl(page, 'run-code-button')
}
async function expectFailure(page: Page, text: string) {
  if (isLaunchV3(page)) {
    await expect(page.getByTestId('stage-run-reason')).toContainText(text, { timeout: 15000 })
    return
  }
  await expect(page.getByTestId('duo-result')).toContainText(text)
}
async function run(page: Page, fox: number, bear: number) {
  await pressRun(page)
  if (isLaunchV3(page)) {
    await expect(page.getByTestId('ws-run-toggle')).not.toHaveText(/停止/, { timeout: 15000 })
    await expect(page.getByTestId('lesson-playable-stage')).toContainText('运行成功', { timeout: 15000 })
  } else {
    await expect(page.getByTestId('duo-result')).toContainText('运行成功', { timeout: 15000 })
  }
  await positions(page, fox, bear)
}
async function expectStep(page: Page, step: number) {
  await showLessonPane(page, 'task')
  await expect(page.getByTestId('launch-v3-step-progress')).toContainText(`第 ${step} /`)
}
async function next(page: Page, step: number) {
  await clickLessonControl(page, 'lesson-complete-step')
  await expectStep(page, step)
}
async function start(page: Page) {
  await page.goto(`/learn/lesson/${LESSON}`)
  await page.waitForURL(`**/studio/blockly/launch/${LESSON}`)
  await showLessonPane(page, 'stage')
  await expect(page.getByTestId('lesson-playable-stage')).toBeVisible()
  await positions(page, 0, 0)
  // V3: the run toggle is never disabled; the predict gate lives on 完成这一关.
  await clickLessonControl(page, 'lesson-complete-step')
  await expect(page.getByTestId('launch-v3-notice')).toContainText('先在舞台下方猜一猜')
  await expectStep(page, 1)
  await stageClick(page, 'duo-predict-both')
  await add(page, 'when_start')
  // Shell autosave is debounced (1000ms): reload only once the real draft
  // envelope in localStorage holds the new block.
  await expect.poll(() => page.evaluate((id) => localStorage.getItem(Object.keys(localStorage).find((k) => k.startsWith('kids-lesson-owner-v1:') && k.endsWith(`:kidscoding-draft:${id}`)) ?? '') ?? '', LESSON), { timeout: 10_000 }).toContain('when_start')
  await page.reload()
  await showLessonPane(page, 'code')
  await expect(page.getByTestId('lesson-blockly-workspace').locator('.blocklySvg')).toBeVisible()
  await stageClick(page, 'duo-predict-both')
  await clickLessonControl(page, 'lesson-complete-step')
  await expectStep(page, 1)
  await run(page, 0, 0)
  await next(page, 2)
  // V3 keeps a program per 关: 第 2 关 opens on its own canvas, so lay the
  // 第 1 关 block again before the new one (same program as the old carry-over).
  await add(page, 'when_start', 'move_right')
  await run(page, 100, 0)
  await next(page, 3)
}

for (const viewport of [{ name: 'desktop', width: 1440, height: 900 }, { name: 'tablet', width: 768, height: 1024 }, { name: 'phone', width: 375, height: 812 }]) {
  test(`real Blockly duo lesson completes, debugs and recovers on ${viewport.name}`, async ({ page }, testInfo) => {
    test.setTimeout(180000)
    await page.setViewportSize(viewport)
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    await start(page)
    await clickLessonControl(page, 'lesson-clear-program')
    await add(page, 'when_start', 'switch_character', 'move_right')
    await pressRun(page)
    await expectFailure(page, '先让小狐狸走')
    await positions(page, 0, 0)
    await clickLessonControl(page, 'lesson-clear-program')
    await add(page, 'when_start', 'move_right', 'switch_character', 'move_right')
    await pressRun(page)
    await expect(page.getByTestId('stage-character-main')).toHaveAttribute('data-steps', '100')
    await clickLessonControl(page, 'reset-code-button')
    await positions(page, 0, 0)
    await run(page, 100, 100)
    // 第 3 关 is independent mode: the duo panel is not rendered there, the
    // stage itself carries who is being operated.
    await expect(page.getByTestId('lesson-playable-stage')).toHaveAttribute('data-active-actor', 'partner')
    await run(page, 100, 100)
    await clickLessonControl(page, 'reset-code-button')
    await positions(page, 0, 0)
    await expect(page.getByTestId('lesson-playable-stage')).toHaveAttribute('data-active-actor', 'main')
    await run(page, 100, 100)
    await next(page, 4)
    // 第 4 关 opens on its own canvas: lay the 第 3 关 program for the baseline run.
    await add(page, 'when_start', 'move_right', 'switch_character', 'move_right')
    await run(page, 100, 100)
    await clickLessonControl(page, 'lesson-complete-step')
    await expectStep(page, 4)
    await clickLessonControl(page, 'lesson-clear-program')
    await add(page, 'when_start', 'move_right', 'move_right')
    await pressRun(page)
    await expectFailure(page, '小熊还没动')
    await positions(page, 200, 0)
    await page.getByTestId('lesson-playable-stage').screenshot({ path: testInfo.outputPath(`${viewport.name}-error.png`) })
    // TQ-015: the designed mistake above is the experiment. Two more real
    // failed runs stay failures; OPS-058 keeps the tiers manual on the step card.
    await pressRun(page)
    await expectFailure(page, '小熊还没动')
    await pressRun(page)
    await expectFailure(page, '小熊还没动')
    await showLessonPane(page, 'task')
    await clickLessonControl(page, 'launch-step-coach-show')
    await clickLessonControl(page, 'launch-step-coach-more')
    await expect(page.getByTestId('launch-step-coach-hint-2')).toContainText('移动积木只交给当前操作的朋友')
    await clickLessonControl(page, 'lesson-remove-last')
    await add(page, 'switch_character', 'move_right')
    await run(page, 100, 100)
    await next(page, 5)
    await clickLessonControl(page, 'lesson-clear-program')
    await add(page, 'when_start', 'move_right', 'say_line', 'switch_character', 'move_right')
    await run(page, 100, 100)
    await expect(page.getByTestId('stage-character-main')).toContainText('你好！')
    await stageClick(page, 'duo-reflect-together')
    await clickLessonControl(page, 'lesson-complete-step')
    await expectStep(page, 5)
    await stageClick(page, 'duo-reflect-own')
    await expect(page.getByTestId('duo-reflection')).toContainText('各有自己的位置')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await page.screenshot({ path: testInfo.outputPath(`${viewport.name}-after.png`), fullPage: true })
    await clickLessonControl(page, 'lesson-complete-step')
    await page.waitForURL(`**/project/${LESSON}/complete`)
    await expect(page.getByTestId('project-complete-heading')).toBeVisible()
    // OPS-057: the completion page only replays the saved work; editing lives in V3.
    await expect(page.getByTestId('project-work-replay')).toBeVisible()
    await expect(page.getByTestId('duo-saved-project')).toHaveCount(0)
    await expect(page.getByTestId('duo-save-project')).toHaveCount(0)
    await expect(page.getByTestId('project-open-v3')).toHaveAttribute('href', `/studio/blockly/project/${LESSON}`)
    await expect(page.getByRole('status').filter({ hasText: '回放完成' })).toBeVisible({ timeout: 25_000 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await page.screenshot({ path: testInfo.outputPath(`${viewport.name}-after.png`), fullPage: true })
    const progress = await page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.startsWith('kids-progress-owner-v1:') && k.endsWith(':kc-progress')) ?? '') ?? '{}'))
    expect(progress.completedLessonIds).toContain(LESSON)
    expect(progress.projectSnapshots.find((p: { lessonId: string }) => p.lessonId === LESSON).blocks.map((b: { type: string }) => b.type)).toEqual(['when_start', 'move_right', 'say_line', 'switch_character', 'move_right'])
    expect(errors).toEqual([])
  })
}

test('duplicate switch cannot pass and can be repaired', async ({ page }) => {
  test.setTimeout(90000)
  await start(page)
  // 第 3 关 opens on its own canvas: lay the fox's move, then the duplicate switch.
  await add(page, 'when_start', 'move_right', 'switch_character', 'switch_character', 'move_right')
  await pressRun(page)
  await expectFailure(page, '重复切换')
  await positions(page, 100, 0)
  await clickLessonControl(page, 'lesson-complete-step')
  await expectStep(page, 3)
  await clickLessonControl(page, 'lesson-clear-program')
  await add(page, 'when_start', 'move_right', 'switch_character', 'move_right')
  await run(page, 100, 100)
})

test('TQ-015 (V3): duo lesson failed runs keep manual hint levels; the character-switch remedial opens and returns to the V3 lesson', async ({ page }) => {
  test.setTimeout(120000)
  await start(page)
  // At 第 3 关, build the classic mistake: two fox moves and no switch.
  await clickLessonControl(page, 'lesson-clear-program')
  await add(page, 'when_start', 'move_right', 'move_right')
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await pressRun(page)
    await expectFailure(page, '还没切换角色')
  }
  // OPS-058: the workspace's old auto hint card is gone; the current-step card
  // keeps the same three tiers behind manual clicks, one tier per click.
  await showLessonPane(page, 'task')
  await expect(page.getByTestId('lesson-hint')).toHaveCount(0)
  await expect(page.getByTestId('launch-step-coach')).toBeVisible()
  await clickLessonControl(page, 'launch-step-coach-show')
  await expect(page.getByTestId('launch-step-coach-hint-1')).toBeVisible()
  await clickLessonControl(page, 'launch-step-coach-more')
  await clickLessonControl(page, 'launch-step-coach-more')
  await expect(page.getByTestId('launch-step-coach-hint-3')).toContainText('切换到另一位朋友')
  // 复审 HOLD P1 (restored): three real failures reach tier 3, and the in-lesson remedial link
  // opens the character-switch practice (same URL the old classroom pushed).
  await expect(page.getByTestId('lesson-hint')).toHaveCount(0)
  const remedialLink = page.getByTestId('lesson-remedial-link')
  await expect(remedialLink).toHaveAttribute('data-remedial-id', 'remedial-switch-character')
  await remedialLink.click()
  await page.waitForURL(
    (url) => url.pathname === '/learn/remedial/remedial-switch-character' && url.searchParams.get('from') === LESSON,
  )
  await expect(page.getByRole('heading', { name: '先学会切换角色' })).toBeVisible()
  // The switch practice: move the fox, switch, then move the bear.
  await page.getByTestId('remedial-card-move_right').click()
  await expect(page.getByTestId('remedial-fox-steps')).toContainText('已走 100 步')
  await page.getByTestId('remedial-card-switch_character').click()
  await expect(page.getByTestId('remedial-active-actor')).toContainText('小熊')
  await page.getByTestId('remedial-card-move_right').click()
  await expect(page.getByTestId('remedial-success')).toContainText('切换之后')
  await page.getByRole('link', { name: '回到刚才的课程' }).click()
  await page.waitForURL(`**/studio/blockly/launch/${LESSON}`)
})

test('OPS-057: duo completion replays the saved work read-only and sends edits to V3', async ({ page }) => {
  test.setTimeout(90_000)
  await page.goto(`/project/${LESSON}/complete`)
  await page.evaluate((id) => {
    localStorage.setItem('kc-progress', JSON.stringify({
      completedLessonIds: [id], currentLessonId: id, stars: 3, badgeIds: [], cardIds: [], streakDays: 1,
      completedProjectIds: [],
      projectSnapshots: [{
        lessonId: id,
        updatedAt: '2026-10-01T00:00:00.000Z',
        blocks: [{ type: 'when_start' }, { type: 'move_right' }, { type: 'say_line' }, { type: 'switch_character' }, { type: 'move_right' }],
      }],
    }))
  }, LESSON)
  await page.reload()
  await expect(page.getByTestId('project-work-replay')).toBeVisible()
  // 旧完成页编辑器、提示与保存入口全部下线。
  await expect(page.getByTestId('duo-saved-project')).toHaveCount(0)
  await expect(page.getByTestId('duo-save-project')).toHaveCount(0)
  await expect(page.getByTestId('duo-project-hint')).toHaveCount(0)
  await expect(page.getByTestId('project-open-v3')).toHaveAttribute('href', `/studio/blockly/project/${LESSON}`)
  await expect(page.getByRole('status').filter({ hasText: '回放完成' })).toBeVisible({ timeout: 25_000 })
})
