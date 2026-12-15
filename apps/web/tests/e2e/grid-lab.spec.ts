import * as fs from 'node:fs'
import * as path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { showLessonPane } from './lesson-pane-helpers'
import { expectUnifiedCompletion } from './_fixtures/unified-completion'

/**
 * Select the classroom zone that owns the control under test.
 * Golden arrivals (G0-U3-L05) use their own shell; every other grid/event
 * lesson uses the three-zone GuidedLessonShell. On desktops both helpers are
 * a no-op because all zones stay visible.
 */
async function lessonPane(page: Page, pane: 'task' | 'code' | 'stage') {
  if (await page.getByTestId('golden-lesson').count()) {
    await fencePane(page, pane)
    return
  }
  await showLessonPane(page, pane)
}

async function codeClick(page: Page, testId: string) {
  await lessonPane(page, 'code')
  // OPS-052: the V3 studio keeps the palette in a collapsed <details>; the
  // legacy classroom shows it inline, where this helper is a no-op.
  await openFenceTools(page)
  await page.getByTestId(testId).click()
}

async function stageClick(page: Page, testId: string) {
  await lessonPane(page, 'stage')
  await page.getByTestId(testId).click()
}

/**
 * Prediction and goal choices live in the stage column of the three-zone
 * shell but inside the collapsible task panel of the golden arrival shell.
 */
async function taskToolsClick(page: Page, testId: string) {
  await lessonPane(page, (await page.getByTestId('golden-lesson').count()) ? 'task' : 'stage')
  await page.getByTestId(testId).click()
}

async function add(page: Page, type: string, times = 1) {
  await lessonPane(page, 'code')
  await openFenceTools(page)
  for (let i = 0; i < times; i += 1) await page.getByTestId(`lesson-add-${type}`).click()
}

/**
 * OPS-078: "清空积木重拼" now keeps the event hats (clearWorkspaceKeepHat), so
 * a rebuild that switches hats would anchor its blocks under the kept hat.
 * These G0-U2 lessons were written for "clear = empty canvas": drop the kept
 * hats too, so the rebuild below starts from the empty canvas the lesson
 * expects. (At most three hat types exist, so four remove-last clicks cover
 * every kept hat with one spare; removing from an empty canvas is a no-op.)
 */
async function clearAll(page: Page) {
  await codeClick(page, 'lesson-clear-program')
  for (let i = 0; i < 4; i += 1) await codeClick(page, 'lesson-remove-last')
  await expect
    .poll(
      () =>
        page
          .getByTestId('lesson-blockly-workspace')
          .first()
          .locator('svg.blocklySvg .blocklyBlockCanvas .blocklyDraggable')
          .count(),
      { timeout: 10_000 },
    )
    .toBe(0)
}

async function openFenceTools(page: Page) {
  // The V3 studio mounts Blockly after the shell; waiting for the workspace
  // first avoids deciding “panel is not visible yet” against a half-mounted
  // editor. Legacy classrooms render the palette inline (no details at all).
  await page.getByTestId('lesson-blockly-workspace').first().waitFor({ state: 'attached', timeout: 30_000 })
  const tools = page.getByTestId('golden-block-tools')
  if ((await tools.count()) === 0) return
  if (!(await tools.evaluate(el => el.parentElement?.hasAttribute('open')))) await tools.click()
}
/**
 * OPS-052: the migrated G0-U1 lessons run on the V3 studio, where the shell —
 * not the slot — owns the run button. On a phone the stage run bar is only on
 * screen while the stage pane is shown, so fall back to the sticky run button
 * the shell renders when the stage is hidden. Legacy classrooms keep grid-run.
 */
async function gridRun(page: Page) {
  await lessonPane(page, 'stage')
  const toggle = page.getByTestId('ws-run-toggle')
  if (await toggle.isVisible()) {
    await toggle.click()
    return
  }
  const sticky = page.getByTestId('ws-sticky-run')
  if (await sticky.isVisible()) {
    await sticky.click()
    return
  }
  await page.getByTestId('grid-run').click()
}

async function runAndExpect(page: Page, tone: 'success' | 'error' | 'warning', text?: string) {
  await gridRun(page)
  const feedback = page.getByTestId('grid-feedback')
  await expect(feedback).toHaveAttribute('data-tone', tone, { timeout: 15_000 })
  if (text) await expect(feedback).toContainText(text)
}
async function next(page: Page) {
  // V3 keeps the per-step button in the task card; legacy shells keep theirs.
  const v3 = page.getByTestId('grid-complete-step')
  if (await v3.count()) {
    await lessonPane(page, 'task')
    await v3.click()
    return
  }
  await page.getByTestId('lesson-complete-step').click()
}

/** OPS-052: the studio autosaves; wait for the shell's own chip before reloading. */
async function waitForSaved(page: Page) {
  await expect(page.getByTestId('studio-save-chip')).toContainText('已保存到本机', { timeout: 10_000 })
}

const fenceId = 'G0-U3-L05'
/** OPS-054: the formal entry is the V3 studio; the old classroom URL 308s there. */
const fenceUrl = '/studio/blockly/grid/' + fenceId
// OPS-057：作品中心的网格作品进入独立作品模式，不再写课程草稿。
const fenceWorkUrl = '/studio/blockly/project/grid/' + fenceId
const oldFenceKey = 'kids-grid-lesson-v1:' + fenceId
/** V3 draft key suffix (OPS-091): owner segment is guest%3A<uuid>, so the
 * real key is located by suffix at runtime. */
const fenceKeySuffix = ':kidscoding-draft:' + fenceId
async function fenceKey(page: Page): Promise<string> {
  const key = await page.evaluate((suffix) =>
    Object.keys(localStorage).find(
      (item) => item.startsWith('kids-lesson-owner-v1:') && item.endsWith(suffix),
    ) ?? null, fenceKeySuffix)
  expect(key, 'owner-scoped fence draft key').not.toBeNull()
  return key!
}

/** The V3 studio's own 学习任务 / 积木编程 / 作品舞台 tabs (a no-op on desktop). */
const fencePane = showLessonPane

function readFenceProgram(page: Page, stepId: string) {
  return page.evaluate(({ key: suffix, stepId }) => {
    const key = Object.keys(localStorage).find(
      (item) => item.startsWith('kids-lesson-owner-v1:') && item.endsWith(suffix),
    )
    const draft = JSON.parse((key ? localStorage.getItem(key) : null) ?? '{}')
    const programs = draft.script?.programs ?? {}
    return programs[stepId]?.map((item: { type: string }) => item.type)
  }, { key: fenceKeySuffix, stepId })
}

async function openFence(page: Page) {
  await page.goto('/learn/catalog/' + fenceId)
  await expect(page.getByTestId('catalog-lesson-maturity')).toHaveAttribute('data-level', '3')
  await expect(page.getByTestId('grid-trial-entry')).toContainText('开始画围栏')
  await page.getByTestId('grid-trial-entry').click()
  await expect(page).toHaveURL(new RegExp(fenceUrl + '$'), { timeout: 30_000 })
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  await expect(page.locator('svg.blocklySvg')).toBeVisible()
  await expect(page.getByTestId('lesson-cloud-privacy-note')).toHaveCount(0)
}

async function enterFenceCorner(page: Page) {
  await fencePane(page, 'task')
  await taskToolsClick(page, 'grid-predict-choice-1')
  await fencePane(page, 'stage')
  await runAndExpect(page, 'error', '左边还留着一个缺口')
  await fencePane(page, 'code')
  await openFenceTools(page)
  await codeClick(page, 'lesson-repeat-times-4')
  await fencePane(page, 'stage')
  await runAndExpect(page, 'success')
  await next(page)
  await expect(page.getByTestId('grid-step-title')).toContainText('先走一边，再转弯')
}

async function dragFenceTurn(page: Page, touch: boolean) {
  const editor = page.locator('svg.blocklySvg')
  const turn = editor.locator('.blocklyBlockCanvas .blocklyDraggable.turn_right').first()
  const lastForward = page.locator('.blocklyBlockCanvas .blocklyDraggable.move_forward').last().locator(':scope > .blocklyPath')
  const centerEditor = () => editor.evaluate(el => el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' }))
  await centerEditor()
  const path = turn.locator(':scope > .blocklyPath:not(.blocklyPathSelected)').first()
  const box = await path.boundingBox()
  expect(box).toBeTruthy()
  const start = { x: box!.x + 22, y: box!.y + box!.height / 2 }
  const tailBefore = (await lastForward.boundingBox())!
  const end = { x: start.x + 48, y: start.y + 35 }
  const client = touch ? await page.context().newCDPSession(page) : null
  const drag = async (from: typeof start, to: typeof end) => {
    expect(await page.evaluate(({ x, y }) => !!document.elementFromPoint(x, y)?.closest('.blocklyDraggable.turn_right'), from)).toBe(true)
    if (client) {
      await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] })
      for (let i = 1; i <= 10; i++) {
        const point = { x: from.x + (to.x - from.x) * i / 10, y: from.y + (to.y - from.y) * i / 10 }
        await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point] })
      }
      await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    } else {
      await page.mouse.move(from.x, from.y)
      await page.mouse.down()
      await page.mouse.move(to.x, to.y, { steps: 12 })
      await page.mouse.up()
    }
  }
  const canvas = page.locator('svg.blocklySvg .blocklyBlockCanvas')
  await drag(start, end)
  await expect(canvas.locator(':scope > g.blocklyDraggable')).toHaveCount(2)
  await fencePane(page, 'stage')
  await runAndExpect(page, 'error', '掉队')
  await fencePane(page, 'code')
  await centerEditor()
  const dropped = (await path.boundingBox())!
  const tailAfter = (await lastForward.boundingBox())!
  const from = { x: dropped.x + 22, y: dropped.y + dropped.height / 2 }
  await drag(from, { x: tailAfter.x + start.x - tailBefore.x, y: tailAfter.y + start.y - tailBefore.y })
  await expect(canvas.locator(':scope > g.blocklyDraggable')).toHaveCount(1)
  // The V3 studio autosaves into an owner-scoped envelope; read the per-step program it stored.
  await expect.poll(() => readFenceProgram(page, 'one-corner')).toEqual(['when_start', 'move_forward', 'move_forward', 'turn_right'])
  await client?.detach()
}

async function dragFenceTurnFromToolbox(page: Page) {
  const editor = page.locator('svg.blocklySvg')
  const tail = editor.locator('.blocklyBlockCanvas .blocklyDraggable.move_forward').last().locator(':scope > .blocklyPath')
  await editor.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }))
  // V3 docked Blockly: the category row is the studio's own 积木分类 rail.
  await page.getByTestId('v3-categories').getByRole('button', { name: '移动' }).click()
  const flyout = page.locator('svg.blocklyFlyout .blocklyDraggable.turn_right > .blocklyPath')
  await expect(flyout).toBeVisible()
  const from = (await flyout.boundingBox())!
  const last = (await tail.boundingBox())!
  const surface = (await editor.boundingBox())!
  await page.mouse.move(from.x + 22, from.y + from.height / 2)
  await page.mouse.down()
  await page.mouse.move(surface.x + surface.width * 0.75, from.y + from.height / 2 + 14, { steps: 10 })
  await page.mouse.move(last.x + 22, last.y + last.height - 7 + from.height / 2, { steps: 14 })
  await page.mouse.up()
  await expect.poll(() => readFenceProgram(page, 'one-corner')).toEqual(['when_start', 'move_forward', 'move_forward', 'turn_right'])
}

test('G0-U3-L05 fence: five steps, three hints, failed storage retry, portfolio and continued editing', async ({ page }) => {
  test.setTimeout(200_000)
  await openFence(page)
  await next(page)
  await fencePane(page, 'code')
  await expect(page.getByTestId('grid-notice')).toContainText('错误实验')
  await enterFenceCorner(page)

  await runAndExpect(page, 'error', '箭头')
  // OPS-058: hints no longer pop up on the stage; the current-step card owns them.
  await fencePane(page, 'task')
  await expect(page.getByTestId('lesson-hint')).toHaveCount(0)
  await page.getByTestId('grid-step-coach-show').click()
  await expect(page.getByTestId('grid-step-coach-hint-1')).toContainText('不会移动')
  await expect(page.getByTestId('grid-step-coach-hint-2')).toHaveCount(0)
  await page.getByTestId('grid-step-coach-more').click()
  await expect(page.getByTestId('grid-step-coach-hint-2')).toContainText('走到角上')
  await page.getByTestId('grid-step-coach-more').click()
  await expect(page.getByTestId('grid-step-coach-hint-3')).toContainText('开始时 →')
  await fencePane(page, 'code')
  await dragFenceTurnFromToolbox(page)
  await dragFenceTurn(page, false)

  // The shell's own 文件 menu exports the current work and imports it back,
  // validating it with this lesson's data owner before anything changes.
  await page.getByTestId('studio-file-menu-button').click()
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByTestId('studio-file-export').click()])
  const downloaded = await file.path()
  expect(downloaded).toBeTruthy()
  await fencePane(page, 'code')
  await openFenceTools(page)
  await codeClick(page, 'lesson-clear-program')
  await page.getByTestId('ws-file-input').setInputFiles(downloaded!)
  await fencePane(page, 'stage')
  await expect(page.getByTestId('ws-notice')).toContainText('已导入作品数据')
  await page.getByTestId('ws-file-input').setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{}') })
  await expect(page.getByTestId('ws-notice')).toContainText('原作品未变')
  await runAndExpect(page, 'success')
  await expect(page.getByTestId('grid-stage')).toHaveAttribute('data-fox-facing', 'down')
  await next(page)

  // A hand-written payload in the old classroom's file shape is not this
  // lesson's data: it is refused with a real reason and the work is kept.
  await page.getByTestId('ws-file-input').setInputFiles({
    name: 'previous-nested-program.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({
      schema: 1, lessonId: fenceId, stepId: 'nested-square',
      blocks: [{ type: 'when_start' }, { type: 'repeat_times', times: 4, body: [
        { type: 'repeat_times', times: 2, body: [{ type: 'move_forward' }] }, { type: 'turn_right' },
      ] }],
    })),
  })
  await expect(page.getByTestId('ws-notice')).toContainText('原作品未变')

  // Two layers of repeat are a real engine limit: build one with the palette
  // and the run says so, then rebuild the one-layer square and pass.
  await fencePane(page, 'code')
  await openFenceTools(page)
  await codeClick(page, 'lesson-clear-program')
  await add(page, 'when_start')
  await add(page, 'repeat_times')
  await add(page, 'repeat_times')
  await add(page, 'move_forward')
  await runAndExpect(page, 'error', '只用一层重复')
  await codeClick(page, 'lesson-clear-program')
  await add(page, 'when_start')
  await add(page, 'repeat_times')
  await add(page, 'move_forward', 2)
  await add(page, 'turn_right')
  await codeClick(page, 'lesson-repeat-times-4')
  await runAndExpect(page, 'success')
  await next(page)

  await runAndExpect(page, 'error', '箭头')
  await add(page, 'turn_right')
  await runAndExpect(page, 'success')
  await next(page)

  await gridRun(page)
  await expect(page.getByTestId('grid-feedback')).toContainText('先选围栏的边长')
  await taskToolsClick(page, 'grid-goal-choice-1')
  await add(page, 'when_start')
  await add(page, 'repeat_times')
  await add(page, 'move_forward', 3)
  await add(page, 'turn_right')
  // OPS-054: the same failed-storage drill against the V3 draft key. The shell
  // reports the real write failure; the child retries from 文件 → 保存作品.
  await page.evaluate(key => {
    const saved = Storage.prototype.setItem
    Storage.prototype.setItem = function (name, value) {
      if (name === key) throw new DOMException('Course storage test', 'QuotaExceededError')
      saved.call(this, name, value)
    }
    window.addEventListener('restore-course-storage', () => { Storage.prototype.setItem = saved }, { once: true })
  }, await fenceKey(page))
  await codeClick(page, 'lesson-repeat-times-4')
  await expect(page.getByTestId('studio-save-chip')).toHaveAttribute('data-state', 'failed')
  await expect(page.getByTestId('studio-save-message')).toContainText('未能保存')
  await page.evaluate(() => window.dispatchEvent(new Event('restore-course-storage')))
  await page.getByTestId('studio-file-menu-button').click()
  await page.getByTestId('studio-file-save').click()
  await expect(page.getByTestId('studio-save-chip')).toHaveAttribute('data-state', 'saved')
  await expect(page.getByTestId('studio-save-chip')).toContainText('已保存到本机')
  await page.reload()
  await fencePane(page, 'stage')
  await expect(page.getByTestId('grid-goal-choice-1')).toHaveAttribute('aria-pressed', 'true')
  await fencePane(page, 'code')
  await openFenceTools(page)
  await expect(page.getByTestId('lesson-repeat-times-4')).toHaveAttribute('aria-pressed', 'true')
  await fencePane(page, 'stage')
  await runAndExpect(page, 'success')
  await expect(page.getByTestId('grid-stage')).toHaveAttribute('data-fox-cell', '1,0')
  await expect(page.getByTestId('grid-stage')).toHaveAttribute('data-fox-facing', 'right')
  await next(page)
  await fencePane(page, 'stage')
  await expect(page.getByTestId('grid-lesson-finished')).toBeVisible()
  await expect(page.getByTestId('grid-completion-badge')).toHaveText('本机成就 · 围栏工程师')
  await page.getByTestId('grid-reflection-option-0').click()
  await expect(page.getByTestId('grid-reflection-result')).toHaveAttribute('data-correct', 'true')
  await page.getByRole('link', { name: '查看作品中心' }).click()
  const work = page.getByTestId('portfolio-work-' + fenceId)
  await expect(work).toContainText('我的花圃围栏')
  await work.locator('a[href="' + fenceWorkUrl + '"]').click()
  // OPS-057：作品中心进入独立作品模式；课程完成态与作品卡仍由同一舞台提供。
  await expect(page).toHaveURL(new RegExp(fenceWorkUrl + '$'), { timeout: 30_000 })
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  await fencePane(page, 'stage')
  // 作品模式不是课堂完成页：没有关卡进度、完成按钮、课堂预测或“本课完成”卡片。
  await expect(page.getByTestId('grid-work-mode')).toBeVisible()
  await expect(page.getByTestId('grid-step-progress')).toHaveCount(0)
  await expect(page.getByTestId('grid-stepbar')).toHaveCount(0)
  await expect(page.getByTestId('grid-complete-step')).toHaveCount(0)
  await expect(page.getByTestId('grid-predict')).toHaveCount(0)
  await expect(page.getByTestId('grid-completion-badge')).toHaveCount(0)
  await expect(page.getByTestId('grid-lesson-finished')).toHaveCount(0)
  await expect(page.getByTestId('grid-goal-choice-1')).toHaveAttribute('aria-pressed', 'true')
  // 同一个网格引擎真实播放，但只报告执行结果，不做课堂通过/未通过判定。
  await page.getByTestId('ws-run-toggle').click()
  await expect(page.getByTestId('grid-feedback')).toHaveAttribute('data-work-mode', 'true')
  await expect(page.getByTestId('grid-feedback')).toContainText('播放结束', { timeout: 30_000 })
  await expect(page.getByTestId('ws-feedback-conclusion')).toHaveCount(0)

  // The draft is owner-scoped: another account never reads the guest's work.
  // OPS-091: switch to a different valid guest id; restoring the original
  // cookie (not clearing it — clearing mints a brand-new guest) brings the
  // original identity back.
  const originalGuest = (await page.context().cookies()).find((c) => c.name === 'kc_guest_id')!.value
  await page.evaluate(({ scoped, legacy }) => localStorage.setItem(legacy, localStorage.getItem(scoped)!), { scoped: await fenceKey(page), legacy: oldFenceKey })
  await page.context().addCookies([{ name: 'kc_guest_id', value: '33333333-3333-4333-8333-333333333333', url: new URL(page.url()).origin }])
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(page.getByText(/当前账号无法确认，课堂草稿已锁定/)).toBeVisible()
  await page.reload()
  // OPS-057：作品模式按 owner 读独立信封；另一个账号既读不到作品，也不会自动造一件。
  await expect(page.getByTestId('grid-project-missing')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByTestId('studio-shell')).toHaveCount(0)
  await page.goto('/learn/portfolio')
  await expect(page.getByTestId('portfolio-work-' + fenceId)).toHaveCount(0)
  await page.context().addCookies([{ name: 'kc_guest_id', value: originalGuest, url: new URL(page.url()).origin }])
  await page.goto('/learn/portfolio')
  await expect(page.getByTestId('portfolio-work-' + fenceId)).toBeVisible()
})

test('G0-U3-L05 V3 desktop frees editor space, keeps the workspace and stops without progress', async ({ page }) => {
  test.setTimeout(90_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await openFence(page)
  const editor = page.locator('svg.blocklySvg')
  const scene = page.getByTestId('grid-stage')
  const shell = page.getByTestId('studio-shell')
  const blocks = page.locator('svg.blocklySvg .blocklyBlockCanvas .blocklyDraggable')
  // The V3 shell is the fullscreen classroom itself: the viewport is the page.
  const shellBox = (await shell.boundingBox())!
  expect(Math.round(shellBox.height)).toBe(900)
  expect(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight + 1)).toBe(true)
  await expect(page.getByTestId('v3-mobiletabs')).toBeHidden()
  const mount = await editor.elementHandle()
  const initialSize = (await editor.boundingBox())!
  const blockCount = await blocks.count()
  expect(blockCount).toBeGreaterThan(0)
  // OPS-091: a fresh open writes no draft (autosave fires on edit only), so
  // establish a real saved draft first — otherwise the collapse/expand
  // comparisons below would compare null with null and prove nothing.
  await page.getByTestId('studio-file-menu-button').click()
  await page.getByTestId('studio-file-save').click()
  await waitForSaved(page)
  const draftBefore = await readKey(page, await fenceKey(page))
  expect(draftBefore).not.toBeNull()
  await expect(page.getByTestId('lesson-add-turn_right')).toBeHidden()

  // OPS-054 ruling: the grid V3 studio reuses the layout's own 收起任务
  // (missionCollapsed / onMissionToggle), with the original golden bar of
  // more than 190px of extra editor width.
  const toggle = page.getByTestId('v3-mission-toggle')
  await expect(toggle).toHaveText('收起任务')
  await expect(toggle).toHaveAttribute('aria-expanded', 'true')
  await toggle.click()
  await expect(page.getByTestId('ws-grid')).toHaveClass(/is-mission-collapsed/)
  await expect(toggle).toHaveText('展开任务')
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await expect(page.getByTestId('grid-step-title')).toBeHidden()
  await expect.poll(async () => (await editor.boundingBox())!.width).toBeGreaterThan(initialSize.width + 190)
  const collapsedSize = (await editor.boundingBox())!
  await expect(scene).toBeVisible()
  await test.info().attach('editor geometry', { contentType: 'application/json', body: JSON.stringify({ expanded: initialSize, collapsed: collapsedSize }) })
  if (process.env.KC_FENCE_EVIDENCE_DIR) {
    await page.screenshot({ path: `${process.env.KC_FENCE_EVIDENCE_DIR}/1440x900-task-collapsed.png` })
  }
  // Same Blockly node, same blocks, same draft: collapsing rebuilds nothing.
  expect(await editor.evaluate((current, prior) => current.isSameNode(prior), mount)).toBe(true)
  await expect(blocks).toHaveCount(blockCount)
  expect(await readKey(page, await fenceKey(page))).toBe(draftBefore)

  // Expanding gives the task panel back at its original size, still the same editor.
  await toggle.click()
  await expect(page.getByTestId('ws-grid')).not.toHaveClass(/is-mission-collapsed/)
  await expect(page.getByTestId('grid-step-title')).toBeVisible()
  await expect.poll(async () => Math.abs((await editor.boundingBox())!.width - initialSize.width)).toBeLessThan(2)
  expect(await editor.evaluate((current, prior) => current.isSameNode(prior), mount)).toBe(true)
  await expect(blocks).toHaveCount(blockCount)
  expect(await readKey(page, await fenceKey(page))).toBe(draftBefore)

  // Collapsed again the run still works: run, then stop with the same shell control before it finishes: no pass.
  await toggle.click()
  await expect(page.getByTestId('ws-grid')).toHaveClass(/is-mission-collapsed/)
  await gridRun(page)
  await page.getByTestId('ws-run-toggle').click()
  await expect(page.getByTestId('grid-feedback')).toContainText('已停止')
  await expect(scene).toHaveAttribute('data-fox-cell', '0,0')
  await toggle.click()
  await next(page)
  await expect(page.getByTestId('grid-notice')).toContainText('先按原样运行')
  await page.getByTestId('studio-file-menu-button').click()
  await page.getByTestId('studio-file-save').click()
  await expect(page.getByTestId('studio-save-chip')).toContainText('已保存到本机')
})

test('OPS-054 event V3 studio (G0-U3-L04) collapses the task panel without rebuilding Blockly; phone keeps the tabs', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'explicit viewports run once, on desktop')
  test.setTimeout(90_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/studio/blockly/event/G0-U3-L04')
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  const editor = page.locator('svg.blocklySvg')
  await expect(editor).toBeVisible()
  const mount = await editor.elementHandle()
  const blocks = page.locator('svg.blocklySvg .blocklyBlockCanvas .blocklyDraggable')
  const blockCount = await blocks.count()
  const initialSize = (await editor.boundingBox())!
  const toggle = page.getByTestId('v3-mission-toggle')
  await toggle.click()
  await expect(page.getByTestId('ws-grid')).toHaveClass(/is-mission-collapsed/)
  await expect.poll(async () => (await editor.boundingBox())!.width).toBeGreaterThan(initialSize.width + 190)
  await expect(page.getByTestId('event-slot')).toBeAttached()
  expect(await editor.evaluate((current, prior) => current.isSameNode(prior), mount)).toBe(true)
  await expect(blocks).toHaveCount(blockCount)
  await page.screenshot({ path: `${OPS054_EVIDENCE}/ops-054-desktop-1440x900-L04-task-collapsed.png` })
  await toggle.click()
  await expect(page.getByTestId('ws-grid')).not.toHaveClass(/is-mission-collapsed/)
  await expect.poll(async () => Math.abs((await editor.boundingBox())!.width - initialSize.width)).toBeLessThan(2)
  expect(await editor.evaluate((current, prior) => current.isSameNode(prior), mount)).toBe(true)

  // Phone keeps the V3 tab layout: a collapse carried over from desktop never empties the 任务 tab.
  await toggle.click()
  await page.setViewportSize({ width: 375, height: 812 })
  await expect(page.getByTestId('v3-mobiletabs')).toBeVisible()
  await page.getByTestId('v3-pane-task').click()
  await expect(page.getByTestId('grid-step-title')).toBeVisible()
  await page.getByTestId('v3-pane-code').click()
  await expect(editor).toBeVisible()
  expect(await editor.evaluate((current, prior) => current.isSameNode(prior), mount)).toBe(true)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
})

for (const [width, height] of [[1440, 900], [1366, 768], [768, 1024], [375, 812]]) {
  test(`G0-U3-L05 viewport ${width}x${height} edits and runs connected Blockly`, async ({ browser }) => {
    test.setTimeout(90_000)
    const touch = width <= 768
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: width === 375 })
    try {
      const page = await context.newPage()
      await page.goto(fenceUrl)
      await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
      await enterFenceCorner(page)
      await fencePane(page, 'code')
      const svg = page.locator('svg.blocklySvg')
      await expect(svg).toBeVisible()
      const original = await svg.elementHandle()
      if (touch) {
        await openFenceTools(page)
        await page.getByTestId('lesson-add-turn_right').tap()
      }
      else await add(page, 'turn_right')
      await dragFenceTurn(page, touch)
      if (width === 375) {
        // V3 phone: the 作品舞台 tab carries the one run control; the old
        // sticky row is not rendered while the stage pane exists (no second run).
        await expect(page.getByTestId('v3-mobiletabs')).toBeVisible()
        await fencePane(page, 'code')
        await expect(page.getByTestId('ws-sticky-run')).toHaveCount(0)
        await fencePane(page, 'stage')
        await expect(page.getByTestId('ws-run-toggle')).toBeVisible()
      }
      await fencePane(page, 'stage')
      await runAndExpect(page, 'success')
      await expect(page.getByTestId('grid-stage')).toHaveAttribute('data-fox-facing', 'down')
      expect(await svg.evaluate((current, prior) => current.isSameNode(prior), original)).toBe(true)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
      if (process.env.KC_FENCE_EVIDENCE_DIR) {
        await page.getByTestId('studio-title').scrollIntoViewIfNeeded()
        await page.screenshot({ path: `${process.env.KC_FENCE_EVIDENCE_DIR}/${width}x${height}.png` })
        if (width === 375) {
          await fencePane(page, 'code')
          await page.getByTestId('studio-title').scrollIntoViewIfNeeded()
          await page.screenshot({ path: `${process.env.KC_FENCE_EVIDENCE_DIR}/375x812-blockly.png` })
        }
      }
    } finally {
      await context.close()
    }
  })
}

test('G0-U1-L01 formal course: error lab, two practices, creative remake, review, saved and reopened', async ({ page }) => {
  test.setTimeout(150_000)
  await page.goto('/learn/catalog/G0-U1-L01')
  await expect(page.getByTestId('catalog-lesson-maturity')).toHaveAttribute('data-level', '3')
  await page.getByTestId('grid-trial-entry').click()
  await lessonPane(page, 'code')
  await expect(page.getByTestId('lesson-blockly-workspace')).toBeVisible()
  // Original story scenery: the fox leaves a real illustrated treehouse, not a placeholder.
  await lessonPane(page, 'stage')
  await expect(page.locator('[data-grid-item="treehouse"]')).toBeVisible()
  // OPS-052: the V3 studio has one reset control for every migrated lesson
  // (“↺ 重来”); the old classroom's grid-reset markup no longer exists there.
  const reset = page.getByTestId('v3-reset-stage')
  await expect(reset).toBeVisible()
  await expect(reset).toHaveText('↺ 重来')

  // Step 1 — error lab. Can't skip, and fixing before seeing the mistake doesn't count.
  await next(page)
  await lessonPane(page, 'code')
  await expect(page.getByTestId('grid-notice')).toContainText('错误实验')
  await add(page, 'when_start')
  await gridRun(page)
  await expect(page.getByTestId('grid-feedback')).toHaveAttribute('data-tone', 'warning', { timeout: 15_000 })
  await next(page)
  await lessonPane(page, 'task')
  await expect(page.getByTestId('grid-step-progress')).toContainText('第 1 /')
  await lessonPane(page, 'code')
  await expect(page.getByTestId('grid-notice')).toContainText('先按原样运行一次')
  // Recover the planned mistake, predict (wrongly — never blocks), run, compare expected vs actual.
  await stageClick(page, 'grid-restore-starter')
  await stageClick(page, 'grid-predict-choice-0')
  await runAndExpect(page, 'error', '预想')
  await expect(page.getByTestId('grid-feedback')).toContainText('猜错也没关系')
  await expect(page.getByTestId('grid-feedback')).toContainText('一动不动')
  await lessonPane(page, 'task')
  await expect(page.getByTestId('lesson-hint')).toHaveCount(0)
  await page.getByTestId('grid-step-coach-show').click()
  await expect(page.getByTestId('grid-step-coach-hint-1')).toContainText('第 1 层')
  await page.getByTestId('grid-step-coach-more').click()
  await expect(page.getByTestId('grid-step-coach-hint-2')).toContainText('第 2 层')
  await add(page, 'when_start')
  await runAndExpect(page, 'success')
  await next(page)

  // Step 2: either arrow type works; one short is a specific failure.
  await lessonPane(page, 'stage')
  const stepTwoStart = await page.getByTestId('grid-stage').getAttribute('data-fox-cell')
  await add(page, 'when_start')
  await add(page, 'move_forward', 2)
  await runAndExpect(page, 'error', '还没到蘑菇屋')
  // OPS-052: “重来” really returns the fox to the start and clears this run's verdict.
  await stageClick(page, 'v3-reset-stage')
  await expect(page.getByTestId('grid-stage')).toHaveAttribute('data-fox-cell', stepTwoStart!)
  await expect(page.getByTestId('grid-feedback')).toHaveAttribute('data-tone', 'idle')
  await add(page, 'move_forward')
  await runAndExpect(page, 'success')
  await next(page)

  // Practice A: overshooting falls into the river.
  await add(page, 'when_start')
  await add(page, 'move_right_cell', 3)
  await runAndExpect(page, 'error', '小河')
  await codeClick(page, 'lesson-remove-last')
  await runAndExpect(page, 'success')
  await next(page)

  // Practice B: a loose block from the starter program is reported, then fixed.
  await runAndExpect(page, 'error', '掉队')
  await codeClick(page, 'lesson-clear-program')
  await add(page, 'when_start')
  await add(page, 'move_right_cell', 3)
  await runAndExpect(page, 'success')
  await next(page)

  // Creative remake: must place the house first; then the child's own route to the child's own map.
  await lessonPane(page, 'stage')
  await expect(page.getByTestId('grid-creative')).toBeVisible()
  await gridRun(page)
  await expect(page.getByTestId('grid-feedback')).toContainText('先选一格')
  await stageClick(page, 'grid-goal-choice-2') // 第 5 格 → 4 arrows
  await expect(page.getByTestId('grid-stage')).toBeVisible()
  await add(page, 'when_start')
  await add(page, 'move_right_cell', 3)
  await runAndExpect(page, 'error', '还没到蘑菇屋')
  await add(page, 'move_forward')
  await runAndExpect(page, 'success')
  await next(page)
  await lessonPane(page, 'stage')
  await expect(page.getByTestId('grid-lesson-finished')).toBeVisible()

  // 复盘 lists the mistakes this child really met; what-if answer on demand.
  await expect(page.getByTestId('grid-review-mistakes')).toContainText('忘了“开始时”')
  await expect(page.getByTestId('grid-review-mistakes')).toContainText('掉进小河')
  await page.getByTestId('grid-review-reveal').click()
  await expect(page.getByTestId('grid-review-answer')).toContainText('再接一块箭头')
  await expect(page.getByTestId('grid-project-status')).toHaveText('真实运行能走到蘑菇屋')
  await expect(page.getByTestId('grid-project-steps').locator('li')).toHaveCount(5)

  // EDU-105: one-tap reflection is judged and saved with the lesson.
  await page.getByTestId('grid-reflection-option-1').click()
  await expect(page.getByTestId('grid-reflection-result')).toHaveAttribute('data-correct', 'false')
  await page.getByTestId('grid-reflection-option-0').click()
  await expect(page.getByTestId('grid-reflection-result')).toHaveAttribute('data-correct', 'true')

  // Close and reopen: the work, its map, the review and the reflection all come back.
  await waitForSaved(page)
  await page.reload()
  await lessonPane(page, 'stage')
  await expect(page.getByTestId('grid-lesson-finished')).toBeVisible()
  // OPS-082: 正式课堂真实完成已登记统一进度。
  await expectUnifiedCompletion(page, 'G0-U1-L01')
  await expect(page.getByTestId('grid-reflection-option-0')).toHaveAttribute('data-chosen', 'true')
  await expect(page.getByTestId('grid-review-mistakes')).toContainText('掉进小河')
  await expect(page.getByTestId('grid-project-status')).toHaveText('真实运行能走到蘑菇屋')
  await page.getByTestId('grid-project-play').click()
  await expect(page.getByTestId('grid-project-card').getByTestId('grid-stage')).toHaveAttribute('data-fox-cell', '4,0', { timeout: 15_000 })

  // Modify after reopening: move the house; the old route no longer counts until re-run.
  await page.getByTestId('grid-replay-my-start-card').click()
  await expect(page.getByTestId('grid-goal-choice-2')).toHaveAttribute('data-chosen', 'true')
  await stageClick(page, 'grid-goal-choice-1') // 第 4 格
  await runAndExpect(page, 'error')
  await codeClick(page, 'lesson-remove-last')
  await runAndExpect(page, 'success')
  await waitForSaved(page)
})

test('G0-U1-L02 formal course: wrong-way error lab, two practices, pick a friend, review, saved and reopened', async ({ page }) => {
  test.setTimeout(150_000)
  await page.goto('/learn/grid-lab/G0-U1-L02')
  await lessonPane(page, 'code')
  await expect(page.getByTestId('lesson-blockly-workspace')).toBeVisible()
  // Original story scenery: the forest post office with its four-way signpost.
  await lessonPane(page, 'stage')
  await expect(page.locator('[data-grid-item="signpost"]')).toBeVisible()

  // Step 1 — error lab: the starter walks DOWN although the house is UP. Predict (wrongly), run as-is, compare.
  await next(page)
  await lessonPane(page, 'code')
  await expect(page.getByTestId('grid-notice')).toContainText('错误实验')
  await stageClick(page, 'grid-predict-choice-0')
  await expect(page.getByTestId('grid-predict-choice-0')).toHaveAttribute('aria-pressed', 'true')
  await runAndExpect(page, 'error', '预想')
  await expect(page.getByTestId('grid-feedback')).toContainText('猜错也没关系')
  await expect(page.getByTestId('grid-feedback')).toContainText('走出了地图')
  await lessonPane(page, 'task')
  await expect(page.getByTestId('lesson-hint')).toHaveCount(0)
  await page.getByTestId('grid-step-coach-show').click()
  await expect(page.getByTestId('grid-step-coach-hint-1')).toContainText('第 1 层')
  await codeClick(page, 'lesson-clear-program')
  await add(page, 'when_start')
  await add(page, 'move_up', 2)
  await runAndExpect(page, 'success')
  await next(page)

  // Guided: one cell too far is a specific failure, then the corner route passes.
  await add(page, 'when_start')
  await add(page, 'move_right_cell', 3)
  await add(page, 'move_up', 2)
  await runAndExpect(page, 'error', '还没到')
  await codeClick(page, 'lesson-clear-program')
  await add(page, 'when_start')
  await add(page, 'move_up', 2)
  await add(page, 'move_right_cell', 2)
  await runAndExpect(page, 'success')
  await next(page)

  // Practice A: cutting through the river fails; the dry route passes.
  await add(page, 'when_start')
  await add(page, 'move_up')
  await add(page, 'move_right_cell')
  await runAndExpect(page, 'error', '小河')
  await codeClick(page, 'lesson-clear-program')
  await add(page, 'when_start')
  await add(page, 'move_up', 3)
  await add(page, 'move_right_cell', 4)
  await runAndExpect(page, 'success')
  await next(page)

  // Practice B: the friend's route crashes into the river; rebuild it.
  await runAndExpect(page, 'error', '小河')
  await codeClick(page, 'lesson-clear-program')
  await add(page, 'when_start')
  await add(page, 'move_right_cell', 3)
  await add(page, 'move_up', 2)
  await runAndExpect(page, 'success')
  await next(page)

  // Creative remake: pick who gets the letter first; a route for one friend doesn't reach another.
  await lessonPane(page, 'stage')
  await expect(page.getByTestId('grid-creative')).toContainText('这封信送给谁')
  await gridRun(page)
  await expect(page.getByTestId('grid-feedback')).toContainText('先选一格')
  await stageClick(page, 'grid-goal-choice-0') // 小熊 · 右上角
  await expect(page.getByTestId('grid-goal-choice-0')).toHaveAttribute('aria-pressed', 'true')
  await add(page, 'when_start')
  await add(page, 'move_up', 2)
  await runAndExpect(page, 'error', '还没到')
  await stageClick(page, 'grid-goal-choice-1') // 小兔 · 正上方
  await runAndExpect(page, 'success')
  await next(page)
  await lessonPane(page, 'stage')
  await expect(page.getByTestId('grid-lesson-finished')).toBeVisible()

  // 复盘: the mistakes this child really met, plus the what-if answer.
  await expect(page.getByTestId('grid-review-mistakes')).toContainText('走出了地图')
  await expect(page.getByTestId('grid-review-mistakes')).toContainText('掉进小河')
  await page.getByTestId('grid-review-reveal').click()
  await expect(page.getByTestId('grid-review-answer')).toContainText('向左走一格')
  await expect(page.getByTestId('grid-project-status')).toHaveText('真实运行能走到蘑菇屋')
  await expect(page.getByTestId('grid-project-steps').locator('li')).toHaveCount(3)
  await page.getByTestId('grid-reflection-option-0').click()
  await expect(page.getByTestId('grid-reflection-result')).toHaveAttribute('data-correct', 'true')

  // Close and reopen: the work and its chosen friend come back and replay for real.
  await waitForSaved(page)
  await page.reload()
  await lessonPane(page, 'stage')
  await expect(page.getByTestId('grid-lesson-finished')).toBeVisible()
  await expect(page.getByTestId('grid-review-mistakes')).toContainText('走出了地图')
  await page.getByTestId('grid-project-play').click()
  await expect(page.getByTestId('grid-project-card').getByTestId('grid-stage')).toHaveAttribute('data-fox-cell', '0,0', { timeout: 15_000 })

  // Modify after reopening: send to 小熊 instead; the old route no longer counts until rebuilt.
  await page.getByTestId('grid-replay-my-route-card').click()
  await expect(page.getByTestId('grid-goal-choice-1')).toHaveAttribute('data-chosen', 'true')
  await stageClick(page, 'grid-goal-choice-0')
  await runAndExpect(page, 'error')
  await add(page, 'move_right_cell', 3)
  await runAndExpect(page, 'success')
  await waitForSaved(page)
})

test('G0-U1-L03 formal course: one-short error lab, two practices, place the house either side, review, saved and reopened', async ({ page }) => {
  test.setTimeout(150_000)
  await page.goto('/learn/grid-lab/G0-U1-L03')
  await lessonPane(page, 'code')
  await expect(page.getByTestId('lesson-blockly-workspace')).toBeVisible()
  // Original story scenery: the squirrel's counting board with three acorns.
  await lessonPane(page, 'stage')
  await expect(page.locator('[data-grid-item="counting"]')).toBeVisible()

  // Step 1 — error lab: two blocks for a three-cell walk. Predict, run as-is, compare, add the missing block.
  await next(page)
  await lessonPane(page, 'code')
  await expect(page.getByTestId('grid-notice')).toContainText('错误实验')
  await stageClick(page, 'grid-predict-choice-0')
  await runAndExpect(page, 'error', '预想')
  await expect(page.getByTestId('grid-feedback')).toContainText('猜错也没关系')
  await expect(page.getByTestId('grid-feedback')).toContainText('前面一格')
  await add(page, 'move_right_cell')
  await runAndExpect(page, 'success')
  await next(page)

  // Guided: five cells; one short is diagnosed, then fixed.
  await add(page, 'when_start')
  await add(page, 'move_right_cell', 4)
  await runAndExpect(page, 'error', '位置不对')
  await add(page, 'move_forward')
  await runAndExpect(page, 'success')
  await next(page)

  // Practice A: facing left, “向右” walks off the map; “向前” follows the face.
  await add(page, 'when_start')
  await add(page, 'move_right_cell')
  await runAndExpect(page, 'error', '出了地图')
  await codeClick(page, 'lesson-clear-program')
  await add(page, 'when_start')
  await add(page, 'move_forward', 2)
  await runAndExpect(page, 'success')
  await next(page)

  // Practice B: one step too far; undo the last block.
  await runAndExpect(page, 'error', '位置不对')
  await codeClick(page, 'lesson-remove-last')
  await runAndExpect(page, 'success')
  await next(page)

  // Creative remake: put the house on the LEFT; counting to the right lands on the wrong cell, counting left passes.
  await gridRun(page)
  await expect(page.getByTestId('grid-feedback')).toContainText('先选一格')
  await stageClick(page, 'grid-goal-choice-1') // 第 1 格（左边 3 格）
  await expect(page.getByTestId('grid-goal-choice-1')).toHaveAttribute('aria-pressed', 'true')
  await add(page, 'when_start')
  await add(page, 'move_right_cell', 3)
  await runAndExpect(page, 'error', '位置不对')
  await codeClick(page, 'lesson-clear-program')
  await add(page, 'when_start')
  await add(page, 'move_left', 3)
  await runAndExpect(page, 'success')
  await next(page)
  await lessonPane(page, 'stage')
  await expect(page.getByTestId('grid-lesson-finished')).toBeVisible()

  // 复盘: the mistakes this child really met.
  await expect(page.getByTestId('grid-review-mistakes')).toContainText('没走到目标')
  await expect(page.getByTestId('grid-review-mistakes')).toContainText('走出了地图')
  await page.getByTestId('grid-review-reveal').click()
  await expect(page.getByTestId('grid-review-answer')).toContainText('撤回最后一块')
  await expect(page.getByTestId('grid-project-status')).toHaveText('真实运行能走到蘑菇屋')
  await expect(page.getByTestId('grid-project-steps').locator('li')).toHaveCount(4)
  await page.getByTestId('grid-reflection-option-0').click()
  await expect(page.getByTestId('grid-reflection-result')).toHaveAttribute('data-correct', 'true')

  // Close and reopen: the card replays for real to the child's own house.
  await waitForSaved(page)
  await page.reload()
  await lessonPane(page, 'stage')
  await expect(page.getByTestId('grid-lesson-finished')).toBeVisible()
  await page.getByTestId('grid-project-play').click()
  await expect(page.getByTestId('grid-project-card').getByTestId('grid-stage')).toHaveAttribute('data-fox-cell', '0,0', { timeout: 15_000 })

  // Modify after reopening: move the house one cell closer; the old count is one too many.
  await page.getByTestId('grid-replay-my-count-card').click()
  await expect(page.getByTestId('grid-goal-choice-1')).toHaveAttribute('data-chosen', 'true')
  await stageClick(page, 'grid-goal-choice-3') // 第 2 格（左边 2 格）
  await runAndExpect(page, 'error')
  await codeClick(page, 'lesson-remove-last')
  await runAndExpect(page, 'success')
  await waitForSaved(page)
})

test('G0-U1-L04 formal course: turn-in-place error lab, two practices, detour to a friend, review, saved and reopened', async ({ page }) => {
  test.setTimeout(170_000)
  await page.goto('/learn/catalog/G0-U1-L04')
  await page.getByTestId('grid-trial-entry').click()
  await lessonPane(page, 'code')
  await expect(page.getByTestId('lesson-blockly-workspace')).toBeVisible()
  // Original story scenery: the crossroads turn sign beside a small rock.
  await lessonPane(page, 'stage')
  await expect(page.locator('[data-grid-item="turnsign"]')).toBeVisible()

  // Step 1 — error lab: a lone “向左转” turns the fox but it never walks.
  await next(page)
  await lessonPane(page, 'code')
  await expect(page.getByTestId('grid-notice')).toContainText('错误实验')
  await stageClick(page, 'grid-predict-choice-0')
  await runAndExpect(page, 'error', '预想')
  await expect(page.getByTestId('grid-feedback')).toContainText('猜错也没关系')
  await expect(page.getByTestId('grid-feedback')).toContainText('站在原地')
  await expect(page.getByTestId('grid-stage')).toHaveAttribute('data-fox-facing', 'up')
  await add(page, 'move_forward')
  await runAndExpect(page, 'success')
  await next(page)

  // Guided: straight ahead hits the rock; the detour passes.
  await add(page, 'when_start')
  await add(page, 'move_forward', 2)
  await runAndExpect(page, 'error', '撞到石头')
  await codeClick(page, 'lesson-clear-program')
  await add(page, 'when_start'); await add(page, 'move_forward'); await add(page, 'turn_left'); await add(page, 'move_forward'); await add(page, 'turn_right'); await add(page, 'move_forward', 3)
  await runAndExpect(page, 'success')
  await next(page)

  // Practice A: only the middle row has a bridge.
  await add(page, 'when_start')
  await add(page, 'move_forward', 2)
  await runAndExpect(page, 'error', '小河')
  await codeClick(page, 'lesson-clear-program')
  await add(page, 'when_start'); await add(page, 'turn_left'); await add(page, 'move_forward'); await add(page, 'turn_right'); await add(page, 'move_forward', 4); await add(page, 'turn_left'); await add(page, 'move_forward')
  await runAndExpect(page, 'success')
  await next(page)

  // Practice B: the friend's turns are swapped; rebuild with the right turns.
  await runAndExpect(page, 'error', '撞到石头')
  await codeClick(page, 'lesson-clear-program')
  await add(page, 'when_start'); await add(page, 'move_forward'); await add(page, 'turn_left'); await add(page, 'move_forward'); await add(page, 'turn_right'); await add(page, 'move_forward', 3)
  await runAndExpect(page, 'success')
  await next(page)

  // Creative remake: pick the friend behind the rock; straight hits the rock, the detour passes.
  await gridRun(page)
  await expect(page.getByTestId('grid-feedback')).toContainText('先选一格')
  await stageClick(page, 'grid-goal-choice-0') // 小熊 · 石头后面
  await add(page, 'when_start')
  await add(page, 'move_forward', 2)
  await runAndExpect(page, 'error', '撞到石头')
  await codeClick(page, 'lesson-clear-program')
  await add(page, 'when_start'); await add(page, 'move_forward'); await add(page, 'turn_left'); await add(page, 'move_forward'); await add(page, 'turn_right'); await add(page, 'move_forward', 2); await add(page, 'turn_right'); await add(page, 'move_forward')
  await runAndExpect(page, 'success')
  await next(page)
  await lessonPane(page, 'stage')
  await expect(page.getByTestId('grid-lesson-finished')).toBeVisible()

  // 复盘: the mistakes this child really met.
  await expect(page.getByTestId('grid-review-mistakes')).toContainText('撞到石头')
  await expect(page.getByTestId('grid-review-mistakes')).toContainText('掉进小河')
  await expect(page.getByTestId('grid-review-mistakes')).toContainText('没走到目标')
  await page.getByTestId('grid-review-reveal').click()
  await expect(page.getByTestId('grid-review-answer')).toContainText('向右转')
  await expect(page.getByTestId('grid-project-steps').locator('li')).toHaveCount(9)
  await page.getByTestId('grid-reflection-option-0').click()
  await expect(page.getByTestId('grid-reflection-result')).toHaveAttribute('data-correct', 'true')

  // Close and reopen: the card replays for real behind the rock.
  await waitForSaved(page)
  await page.reload()
  await lessonPane(page, 'stage')
  await expect(page.getByTestId('grid-lesson-finished')).toBeVisible()
  await page.getByTestId('grid-project-play').click()
  await expect(page.getByTestId('grid-project-card').getByTestId('grid-stage')).toHaveAttribute('data-fox-cell', '3,2', { timeout: 20_000 })

  // Modify after reopening: visit 小兔 instead; the old route no longer counts until rebuilt.
  await page.getByTestId('grid-replay-my-turn-card').click()
  await expect(page.getByTestId('grid-goal-choice-0')).toHaveAttribute('data-chosen', 'true')
  await stageClick(page, 'grid-goal-choice-1') // 小兔 · 上排第二格
  await runAndExpect(page, 'error')
  await codeClick(page, 'lesson-clear-program')
  await add(page, 'when_start'); await add(page, 'turn_left'); await add(page, 'move_forward', 2); await add(page, 'turn_right'); await add(page, 'move_forward')
  await runAndExpect(page, 'success')
  await waitForSaved(page)
})

test('G0-U1-L05 formal course: locked-door error lab, two practices, a friend behind the door, review, saved and reopened', async ({ page }) => {
  test.setTimeout(180_000)
  await page.goto('/learn/grid-lab/G0-U1-L05')
  await lessonPane(page, 'code')
  await expect(page.getByTestId('lesson-blockly-workspace')).toBeVisible()
  // Original story scenery: the key hook board (key → lock).
  await lessonPane(page, 'stage')
  await expect(page.locator('[data-grid-item="keyhook"]')).toBeVisible()

  // Step 1 — error lab: walking straight into the locked door.
  await next(page)
  await lessonPane(page, 'code')
  await expect(page.getByTestId('grid-notice')).toContainText('错误实验')
  await stageClick(page, 'grid-predict-choice-0')
  await runAndExpect(page, 'error', '预想')
  await expect(page.getByTestId('grid-feedback')).toContainText('猜错也没关系')
  await expect(page.getByTestId('grid-feedback')).toContainText('锁着的门')
  await codeClick(page, 'lesson-clear-program')
  await add(page, 'when_start'); await add(page, 'move_right_cell'); await add(page, 'move_right_cell'); await add(page, 'pick_key'); await add(page, 'move_right_cell'); await add(page, 'open_door'); await add(page, 'move_right_cell'); await add(page, 'move_right_cell')
  await runAndExpect(page, 'success')
  await next(page)

  // Guided: picking up where there is no key is diagnosed; the detour for the key passes.
  await add(page, 'when_start'); await add(page, 'move_right_cell'); await add(page, 'pick_key')
  await runAndExpect(page, 'error', '这里没有钥匙')
  await codeClick(page, 'lesson-clear-program')
  await add(page, 'when_start'); await add(page, 'move_right_cell'); await add(page, 'move_up'); await add(page, 'pick_key'); await add(page, 'move_down'); await add(page, 'move_right_cell'); await add(page, 'move_right_cell'); await add(page, 'open_door'); await add(page, 'move_right_cell'); await add(page, 'move_right_cell')
  await runAndExpect(page, 'success')
  await next(page)

  // Practice A: opening without the key fails; the long way round passes.
  await add(page, 'when_start'); await add(page, 'move_right_cell'); await add(page, 'move_right_cell'); await add(page, 'open_door')
  await runAndExpect(page, 'error', '没有钥匙')
  await codeClick(page, 'lesson-clear-program')
  await add(page, 'when_start'); await add(page, 'move_down'); await add(page, 'move_down'); await add(page, 'move_right_cell'); await add(page, 'pick_key'); await add(page, 'move_up'); await add(page, 'move_up'); await add(page, 'move_right_cell'); await add(page, 'open_door'); await add(page, 'move_right_cell'); await add(page, 'move_right_cell'); await add(page, 'move_right_cell')
  await runAndExpect(page, 'success')
  await next(page)

  // Practice B: the friend walked past the key; put “捡起钥匙” in the right place.
  await runAndExpect(page, 'error', '没有钥匙')
  await codeClick(page, 'lesson-clear-program')
  await add(page, 'when_start'); await add(page, 'move_right_cell'); await add(page, 'move_right_cell'); await add(page, 'pick_key'); await add(page, 'move_right_cell'); await add(page, 'open_door'); await add(page, 'move_right_cell'); await add(page, 'move_right_cell')
  await runAndExpect(page, 'success')
  await next(page)

  // Creative remake: a friend behind the door; rushing at the door fails, key → open → walk passes.
  await gridRun(page)
  await expect(page.getByTestId('grid-feedback')).toContainText('先选一格')
  await stageClick(page, 'grid-goal-choice-0') // 小熊 · 门正对面
  // Story-named choices wrap two per row and never clip their label.
  for (let i = 0; i < 4; i += 1) {
    const clipped = await page.getByTestId(`grid-goal-choice-${i}`).evaluate(el => el.scrollWidth > el.clientWidth + 1)
    expect(clipped, `choice ${i}`).toBe(false)
  }
  await add(page, 'when_start'); await add(page, 'move_right_cell'); await add(page, 'move_right_cell'); await add(page, 'move_right_cell')
  await runAndExpect(page, 'error', '门还锁着')
  await codeClick(page, 'lesson-clear-program')
  await add(page, 'when_start'); await add(page, 'move_right_cell'); await add(page, 'move_up'); await add(page, 'pick_key'); await add(page, 'move_down'); await add(page, 'move_right_cell'); await add(page, 'open_door'); await add(page, 'move_right_cell'); await add(page, 'move_right_cell'); await add(page, 'move_right_cell')
  await runAndExpect(page, 'success')
  await next(page)
  await lessonPane(page, 'stage')
  await expect(page.getByTestId('grid-lesson-finished')).toBeVisible()

  // 复盘: the mistakes this child really met.
  await expect(page.getByTestId('grid-review-mistakes')).toContainText('门还锁着')
  await expect(page.getByTestId('grid-review-mistakes')).toContainText('这里没有钥匙')
  await expect(page.getByTestId('grid-review-mistakes')).toContainText('没拿钥匙就开门')
  await page.getByTestId('grid-review-reveal').click()
  await expect(page.getByTestId('grid-review-answer')).toContainText('先捡钥匙')
  await expect(page.getByTestId('grid-project-steps').locator('li')).toHaveCount(10)
  await page.getByTestId('grid-reflection-option-0').click()
  await expect(page.getByTestId('grid-reflection-result')).toHaveAttribute('data-correct', 'true')

  // Close and reopen: the card replays for real through the opened door.
  await waitForSaved(page)
  await page.reload()
  await lessonPane(page, 'stage')
  await expect(page.getByTestId('grid-lesson-finished')).toBeVisible()
  await page.getByTestId('grid-project-play').click()
  await expect(page.getByTestId('grid-project-card').getByTestId('grid-stage')).toHaveAttribute('data-fox-cell', '5,1', { timeout: 25_000 })

  // Modify after reopening: visit 小兔 instead; the old route stops one cell short until extended.
  await page.getByTestId('grid-replay-my-key-card').click()
  await expect(page.getByTestId('grid-goal-choice-0')).toHaveAttribute('data-chosen', 'true')
  await stageClick(page, 'grid-goal-choice-1') // 小兔 · 右上角
  await runAndExpect(page, 'error')
  await add(page, 'move_up')
  await runAndExpect(page, 'success')
  await waitForSaved(page)
})

test('G0-U1-L06 unit project formal course: wrong-order error lab, two practices, own forest card for a new friend, review, saved and reopened', async ({ page }) => {
  test.setTimeout(200_000)
  await page.goto('/learn/grid-lab/G0-U1-L06')
  await lessonPane(page, 'code')
  await expect(page.getByTestId('lesson-blockly-workspace')).toBeVisible()
  // Original story scenery: the forest guide's hand-drawn map.
  await lessonPane(page, 'stage')
  await expect(page.locator('[data-grid-item="guidemap"]')).toBeVisible()

  // Step 1 — error lab: the right blocks in the wrong order (“向上” before “捡起钥匙”).
  await next(page)
  await lessonPane(page, 'code')
  await expect(page.getByTestId('grid-notice')).toContainText('错误实验')
  await stageClick(page, 'grid-predict-choice-0')
  await runAndExpect(page, 'error', '预想')
  await expect(page.getByTestId('grid-feedback')).toContainText('猜错也没关系')
  await expect(page.getByTestId('grid-feedback')).toContainText('顺序错一块')
  await codeClick(page, 'lesson-clear-program')
  await add(page, 'when_start'); await add(page, 'move_right_cell'); await add(page, 'move_right_cell'); await add(page, 'pick_key'); await add(page, 'move_up'); await add(page, 'open_door'); await add(page, 'move_right_cell'); await add(page, 'move_right_cell')
  await runAndExpect(page, 'success')
  await next(page)

  // Guided: rock on top, river below — the middle row is the way.
  await add(page, 'when_start'); await add(page, 'move_right_cell'); await add(page, 'move_right_cell')
  await runAndExpect(page, 'error', '石头')
  await codeClick(page, 'lesson-clear-program')
  await add(page, 'when_start'); await add(page, 'move_down'); await add(page, 'move_right_cell'); await add(page, 'move_right_cell'); await add(page, 'move_right_cell'); await add(page, 'move_right_cell'); await add(page, 'move_up')
  await runAndExpect(page, 'success')
  await next(page)

  // Practice A: the big map — forgetting the key is diagnosed, then the full route passes.
  await add(page, 'when_start'); await add(page, 'move_right_cell'); await add(page, 'move_up'); await add(page, 'move_up'); await add(page, 'move_up'); await add(page, 'move_right_cell'); await add(page, 'move_right_cell'); await add(page, 'open_door')
  await runAndExpect(page, 'error', '捡起钥匙')
  await codeClick(page, 'lesson-clear-program')
  await add(page, 'when_start'); await add(page, 'move_right_cell'); await add(page, 'move_up'); await add(page, 'move_up'); await add(page, 'move_up'); await add(page, 'pick_key'); await add(page, 'move_right_cell'); await add(page, 'move_right_cell'); await add(page, 'open_door'); await add(page, 'move_right_cell'); await add(page, 'move_right_cell')
  await runAndExpect(page, 'success')
  await next(page)

  // Practice B: fix the friend's card (missing key).
  await runAndExpect(page, 'error', '捡起钥匙')
  await codeClick(page, 'lesson-clear-program')
  await add(page, 'when_start'); await add(page, 'move_up'); await add(page, 'move_up'); await add(page, 'move_up'); await add(page, 'move_right_cell'); await add(page, 'pick_key'); await add(page, 'move_right_cell'); await add(page, 'move_right_cell'); await add(page, 'open_door'); await add(page, 'move_right_cell'); await add(page, 'move_right_cell')
  await runAndExpect(page, 'success')
  await next(page)

  // Unit work: a card for 小刺猬 at the bottom behind the door — the top-row card stops short, three more steps down pass.
  await gridRun(page)
  await expect(page.getByTestId('grid-feedback')).toContainText('先选一格')
  await stageClick(page, 'grid-goal-choice-3') // 小刺猬 · 门后最下面
  await add(page, 'when_start'); await add(page, 'move_up'); await add(page, 'move_up'); await add(page, 'move_up'); await add(page, 'move_right_cell'); await add(page, 'pick_key'); await add(page, 'move_right_cell'); await add(page, 'move_right_cell'); await add(page, 'open_door'); await add(page, 'move_right_cell'); await add(page, 'move_right_cell')
  await runAndExpect(page, 'error', '还没到蘑菇屋')
  await add(page, 'move_down', 3)
  await runAndExpect(page, 'success')
  await next(page)
  await lessonPane(page, 'stage')
  await expect(page.getByTestId('grid-lesson-finished')).toBeVisible()

  // 复盘: the mistakes this child really met.
  await expect(page.getByTestId('grid-review-mistakes')).toContainText('这里没有钥匙')
  await expect(page.getByTestId('grid-review-mistakes')).toContainText('撞到石头')
  await expect(page.getByTestId('grid-review-mistakes')).toContainText('没拿钥匙就开门')
  await page.getByTestId('grid-review-reveal').click()
  await expect(page.getByTestId('grid-review-answer')).toContainText('向下')
  const card = page.getByTestId('grid-project-card')
  await expect(card).toBeVisible()
  await expect(page.getByTestId('grid-project-status')).toContainText('真实运行能走到')
  await expect(page.getByTestId('grid-project-steps').locator('li')).toHaveCount(14)

  // Close and reopen: the unit work is still there and replays for real to 小刺猬's house.
  await waitForSaved(page)
  await page.reload()
  await lessonPane(page, 'stage')
  await expect(card).toBeVisible()
  await page.getByTestId('grid-project-play').click()
  await expect(card.getByTestId('grid-stage')).toHaveAttribute('data-fox-cell', '5,3', { timeout: 30_000 })
  await expect(page.getByTestId('grid-project-play')).toHaveText('▶ 播放我的森林寻路卡', { timeout: 15_000 })

  // Modify after reopening: give the card to 小熊 on the top row instead; drop the three “向下”.
  await page.getByTestId('grid-replay-my-forest-card').click()
  await expect(page.getByTestId('grid-goal-choice-3')).toHaveAttribute('data-chosen', 'true')
  await stageClick(page, 'grid-goal-choice-0')
  await runAndExpect(page, 'error')
  for (let i = 0; i < 3; i += 1) await codeClick(page, 'lesson-remove-last')
  await runAndExpect(page, 'success')
  await waitForSaved(page)
})

// OPS-053: G0-U2 event lessons run on the shared V3 studio (/studio/blockly/event); old /learn/event-lab URLs 308 there. Their E2E lives here because this spec is in CI.
test('G0-U2-L01 formal course on the event stage: hat-below error lab, order, click-only wake, debug the woken rabbit, pick a friend, saved and reopened', async ({ page }) => {
  test.setTimeout(200_000)
  const q = async (...types: string[]) => { for (const t of types) await add(page, t) }
  await page.goto('/learn/catalog/G0-U2-L01')
  await expect(page.getByTestId('catalog-lesson-maturity')).toHaveAttribute('data-level', '3')
  await page.getByTestId('event-trial-entry').click()
  await lessonPane(page, 'code')
  await expect(page.getByTestId('lesson-blockly-workspace')).toBeVisible()
  await lessonPane(page, 'stage')
  await expect(page.locator('[data-grid-item="morning-glade"]')).toBeVisible()
  const fox = page.getByTestId('event-actor-fox')
  await expect(fox).toHaveAttribute('data-awake', 'false')
  // Characters stand inside the stage, never spilling onto the buttons below it.
  const stageBox = (await page.getByTestId('event-stage').first().boundingBox())!
  for (const id of ['fox', 'rabbit']) {
    const box = (await page.getByTestId(`event-actor-${id}`).first().boundingBox())!
    expect(box.y + box.height).toBeLessThanOrEqual(stageBox.y + stageBox.height + 1)
  }

  // Step 1 — error lab: “开始时” sits below the actions, so the start flag never reaches them.
  // OPS-053: the V3 slot shows the error-lab reminder as its own notice in the code pane.
  await next(page)
  await lessonPane(page, 'code')
  await expect(page.getByTestId('grid-notice')).toContainText('错误实验')
  await stageClick(page, 'grid-predict-choice-0')
  await runAndExpect(page, 'error', '预想')
  await expect(page.getByTestId('grid-feedback')).toContainText('猜错也没关系')
  await expect(page.getByTestId('grid-feedback')).toContainText('还在睡')
  await expect(fox).toHaveAttribute('data-awake', 'false')
  await clearAll(page)
  await q('when_start', 'wake_up', 'say_hello')
  await runAndExpect(page, 'success')
  await expect(fox).toHaveAttribute('data-awake', 'true')
  await expect(fox).toHaveAttribute('data-said', 'true')
  await next(page)

  // Guided: speaking before waking is the wrong order.
  await q('when_start', 'say_hello', 'wake_up')
  await runAndExpect(page, 'error', '顺序反了')
  await clearAll(page)
  await q('when_start', 'wake_up', 'say_hello')
  await runAndExpect(page, 'success')
  await next(page)

  // Practice A: only a click wakes the fox; with “开始时” it wakes too early.
  await q('when_start', 'wake_up', 'say_hello')
  await runAndExpect(page, 'error', '还没点')
  await clearAll(page)
  await q('when_clicked', 'wake_up', 'say_hello')
  // Free play before checking: the start flag does nothing, tapping the fox wakes it.
  await stageClick(page, 'event-flag')
  await expect(fox).toHaveAttribute('data-awake', 'false')
  await lessonPane(page, 'stage')
  await fox.click()
  await expect(fox).toHaveAttribute('data-awake', 'true')
  await runAndExpect(page, 'success')
  await next(page)

  // Practice B: the rabbit's own script wakes it at the start flag; clear the rabbit's script.
  await runAndExpect(page, 'error', '多了不该有的动作')
  await expect(page.getByTestId('grid-feedback')).toContainText('小兔子')
  await codeClick(page, 'event-edit-rabbit')
  await clearAll(page)
  await runAndExpect(page, 'success')
  await next(page)

  // Creative remake: pick the bird; blocks on the fox do nothing for the bird; blocks on the bird pass.
  await gridRun(page)
  await expect(page.getByTestId('grid-feedback')).toContainText('先在上面选好')
  await stageClick(page, 'grid-goal-choice-2') // 小鸟
  await codeClick(page, 'event-edit-fox')
  await q('when_clicked', 'wake_up', 'say_hello')
  await runAndExpect(page, 'error', '什么都没发生')
  await clearAll(page)
  await codeClick(page, 'event-edit-bird')
  await q('when_clicked', 'wake_up', 'say_hello')
  await runAndExpect(page, 'success')
  await next(page)
  await lessonPane(page, 'stage')
  await expect(page.getByTestId('grid-lesson-finished')).toBeVisible()

  // 复盘: the mistakes this child really met, and the what-if.
  const mistakes = page.getByTestId('grid-review-mistakes')
  for (const m of ['事件没放在最上面', '动作顺序反了', '还没触发就先动了', '多了不该有的动作', '触发了却没反应']) await expect(mistakes).toContainText(m)
  await page.getByTestId('grid-review-reveal').click()
  await expect(page.getByTestId('grid-review-answer')).toContainText('开始旗')
  await expect(page.getByTestId('grid-project-status')).toContainText('点小鸟才会醒')
  await page.getByTestId('grid-reflection-option-0').click()
  await expect(page.getByTestId('grid-reflection-result')).toHaveAttribute('data-correct', 'true')

  // Close and reopen: the card replays for real — only the bird wakes.
  await waitForSaved(page)
  await page.reload()
  await lessonPane(page, 'stage')
  await expect(page.getByTestId('grid-lesson-finished')).toBeVisible()
  await page.getByTestId('grid-project-play').click()
  const card = page.getByTestId('grid-project-card')
  await expect(card.getByTestId('event-actor-bird')).toHaveAttribute('data-awake', 'true', { timeout: 15_000 })
  await expect(card.getByTestId('event-actor-fox')).toHaveAttribute('data-awake', 'false')

  // Modify after reopening: pick the rabbit instead; the bird card no longer counts until rebuilt.
  await page.getByTestId('grid-replay-my-wake-card').click()
  await expect(page.getByTestId('grid-goal-choice-2')).toHaveAttribute('data-chosen', 'true')
  await stageClick(page, 'grid-goal-choice-1') // 小兔子
  await runAndExpect(page, 'error')
  await codeClick(page, 'event-edit-bird')
  await clearAll(page)
  await codeClick(page, 'event-edit-rabbit')
  await q('when_clicked', 'wake_up', 'say_hello')
  await runAndExpect(page, 'success')
  await waitForSaved(page)
})

test('G0-U2-L02 formal course on the opening stage: flag-first error lab, start-flag opening, invite the bird, two start hats, pick a host, saved and reopened', async ({ page }) => {
  test.setTimeout(200_000)
  const q = async (...types: string[]) => { for (const t of types) await add(page, t) }
  const flag = () => page.locator('[data-grid-item="stage-flags"]').first()
  await page.goto('/learn/catalog/G0-U2-L02')
  await expect(page.getByTestId('catalog-lesson-maturity')).toHaveAttribute('data-level', '3')
  await page.getByTestId('event-trial-entry').click()
  await lessonPane(page, 'code')
  await expect(page.getByTestId('lesson-blockly-workspace')).toBeVisible()
  await lessonPane(page, 'stage')
  await expect(flag()).toHaveAttribute('data-flag-up', 'false')
  const fox = page.getByTestId('event-actor-fox')

  // Step 1 — error lab: “升起彩旗” sits above the opening words, so the flag goes up first.
  await next(page)
  await lessonPane(page, 'code')
  await expect(page.getByTestId('grid-notice')).toContainText('错误实验')
  await stageClick(page, 'grid-predict-choice-0')
  await runAndExpect(page, 'error', '预想')
  await expect(page.getByTestId('grid-feedback')).toContainText('彩旗先升起')
  await clearAll(page)
  await q('when_start', 'say_hello', 'raise_flag')
  await runAndExpect(page, 'success')
  await expect(flag()).toHaveAttribute('data-flag-up', 'true')
  await expect(fox).toHaveAttribute('data-said', 'true')
  await next(page)

  // Guided: a click-hat opening never starts on the start flag.
  await expect(flag()).toHaveAttribute('data-flag-up', 'false')
  await q('when_clicked', 'say_hello', 'raise_flag')
  await runAndExpect(page, 'error', '什么都没发生')
  await clearAll(page)
  await q('when_start', 'say_hello', 'raise_flag')
  // Free play: tapping the host changes nothing; the start flag runs the opening.
  await lessonPane(page, 'stage')
  await fox.click()
  await expect(flag()).toHaveAttribute('data-flag-up', 'false')
  await stageClick(page, 'event-flag')
  await expect(flag()).toHaveAttribute('data-flag-up', 'true', { timeout: 10_000 })
  await runAndExpect(page, 'success')
  await next(page)

  // Practice A: the host opens on the start flag; the bird only comes on when tapped.
  await q('when_start', 'say_hello', 'raise_flag')
  await codeClick(page, 'event-edit-bird')
  await q('when_start', 'enter_stage', 'say_hello')
  await runAndExpect(page, 'error', '还没到时候')
  await clearAll(page)
  await q('when_clicked', 'enter_stage', 'say_hello')
  await runAndExpect(page, 'success')
  await expect(page.getByTestId('event-actor-bird')).toHaveAttribute('data-said', 'true')
  await next(page)

  // Practice B: the rabbit's own start hat raises the flag before the host speaks; clear the rabbit.
  await runAndExpect(page, 'error', '互相抢')
  await expect(page.getByTestId('grid-feedback')).toContainText('小兔子')
  await codeClick(page, 'event-edit-rabbit')
  await clearAll(page)
  await runAndExpect(page, 'success')
  await next(page)

  // Creative remake: the rabbit hosts; an opening on the fox does not count for the rabbit.
  await stageClick(page, 'grid-goal-choice-1') // 小兔子
  await codeClick(page, 'event-edit-fox')
  await q('when_start', 'say_hello', 'raise_flag')
  await runAndExpect(page, 'error')
  await clearAll(page)
  await codeClick(page, 'event-edit-rabbit')
  await q('when_start', 'say_hello', 'raise_flag')
  await runAndExpect(page, 'success')
  await next(page)
  await lessonPane(page, 'stage')
  await expect(page.getByTestId('grid-lesson-finished')).toBeVisible()

  const mistakes = page.getByTestId('grid-review-mistakes')
  for (const m of ['动作顺序反了', '触发了却没反应', '还没触发就先动了', '多了不该有的动作']) await expect(mistakes).toContainText(m)
  await page.getByTestId('grid-review-reveal').click()
  await expect(page.getByTestId('grid-review-answer')).toContainText('开始时')
  await expect(page.getByTestId('grid-project-status')).toContainText('小兔子主持')
  await page.getByTestId('grid-reflection-option-0').click()
  await expect(page.getByTestId('grid-reflection-result')).toHaveAttribute('data-correct', 'true')

  // Close and reopen: the programme replays for real — the rabbit speaks, then the flag goes up.
  await waitForSaved(page)
  await page.reload()
  await lessonPane(page, 'stage')
  await expect(page.getByTestId('grid-lesson-finished')).toBeVisible()
  const card = page.getByTestId('grid-project-card')
  await expect(card.locator('[data-grid-item="stage-flags"]')).toHaveAttribute('data-flag-up', 'false')
  await page.getByTestId('grid-project-play').click()
  await expect(card.locator('[data-grid-item="stage-flags"]')).toHaveAttribute('data-flag-up', 'true', { timeout: 15_000 })
  await expect(card.getByTestId('event-actor-rabbit')).toHaveAttribute('data-said', 'true')
  await expect(card.getByTestId('event-actor-fox')).toHaveAttribute('data-said', 'false')
})

test('G0-U2-L03 formal course at the bell tree: swapped sender/receiver error lab, ring for the rabbit, one bell two friends, surprise too early, pick a listener, saved and reopened', async ({ page }) => {
  test.setTimeout(200_000)
  const q = async (...types: string[]) => { for (const t of types) await add(page, t) }
  const bell = () => page.locator('[data-grid-item="bell-tree"]').first()
  await page.goto('/learn/catalog/G0-U2-L03')
  await expect(page.getByTestId('catalog-lesson-maturity')).toHaveAttribute('data-level', '3')
  await page.getByTestId('event-trial-entry').click()
  await lessonPane(page, 'code')
  await expect(page.getByTestId('lesson-blockly-workspace')).toBeVisible()
  await lessonPane(page, 'stage')
  await expect(bell()).toHaveAttribute('data-bell-rung', 'false')
  const squirrel = page.getByTestId('event-actor-squirrel')
  const rabbit = page.getByTestId('event-actor-rabbit')

  // Step 1 — error lab: the squirrel waits for the bell and the rabbit waits for a tap, so nobody rings.
  await next(page)
  await lessonPane(page, 'code')
  await expect(page.getByTestId('grid-notice')).toContainText('错误实验')
  await stageClick(page, 'grid-predict-choice-0')
  await runAndExpect(page, 'error', '预想')
  await expect(page.getByTestId('grid-feedback')).toContainText('没有人先摇铃')
  await expect(bell()).toHaveAttribute('data-bell-rung', 'false')
  await clearAll(page)
  await q('when_clicked', 'send_bell')
  await codeClick(page, 'event-edit-rabbit')
  await clearAll(page)
  await q('when_bell', 'show_surprise')
  await runAndExpect(page, 'success')
  await expect(bell()).toHaveAttribute('data-bell-rung', 'true')
  await expect(rabbit).toHaveAttribute('data-surprised', 'true')
  await next(page)

  // Guided: a start-hat rabbit is surprised before any bell.
  await q('when_clicked', 'send_bell')
  await codeClick(page, 'event-edit-rabbit')
  await q('when_start', 'show_surprise')
  await runAndExpect(page, 'error', '还没摇铃')
  await clearAll(page)
  await q('when_bell', 'show_surprise')
  // Free play: tapping the rabbit does nothing; tapping the squirrel rings and the rabbit answers.
  await lessonPane(page, 'stage')
  await rabbit.click()
  await expect(rabbit).toHaveAttribute('data-surprised', 'false')
  await lessonPane(page, 'stage')
  await squirrel.click()
  await expect(rabbit).toHaveAttribute('data-surprised', 'true', { timeout: 10_000 })
  await expect(squirrel).toHaveAttribute('data-rang', 'true')
  await runAndExpect(page, 'success')
  await next(page)

  // Practice A: one bell, two listeners; the fox on a click hat misses the bell.
  await q('when_clicked', 'send_bell')
  await codeClick(page, 'event-edit-rabbit')
  await q('when_bell', 'show_surprise')
  await codeClick(page, 'event-edit-fox')
  await q('when_clicked', 'wake_up', 'say_hello')
  await runAndExpect(page, 'error', '还有朋友没回应')
  await clearAll(page)
  await q('when_bell', 'wake_up', 'say_hello')
  await runAndExpect(page, 'success')
  await expect(page.getByTestId('event-actor-fox')).toHaveAttribute('data-awake', 'true')
  await next(page)

  // Practice B: the rabbit is surprised at the start flag; give it the bell hat.
  await runAndExpect(page, 'error', '还没摇铃')
  await codeClick(page, 'event-edit-rabbit')
  await clearAll(page)
  await q('when_bell', 'show_surprise')
  await runAndExpect(page, 'success')
  await next(page)

  // Creative remake: the fox listens; a second listener (the rabbit) is one too many.
  await stageClick(page, 'grid-goal-choice-1') // 小狐狸
  await codeClick(page, 'event-edit-squirrel')
  await q('when_clicked', 'send_bell')
  await codeClick(page, 'event-edit-fox')
  await q('when_bell', 'show_surprise')
  await codeClick(page, 'event-edit-rabbit')
  await q('when_bell', 'show_surprise')
  await runAndExpect(page, 'error', '多了不该有的动作')
  await clearAll(page)
  await runAndExpect(page, 'success')
  await next(page)
  await lessonPane(page, 'stage')
  await expect(page.getByTestId('grid-lesson-finished')).toBeVisible()

  const mistakes = page.getByTestId('grid-review-mistakes')
  for (const m of ['触发了却没反应', '还没触发就先动了', '少了一个动作', '多了不该有的动作']) await expect(mistakes).toContainText(m)
  await page.getByTestId('grid-review-reveal').click()
  await expect(page.getByTestId('grid-review-answer')).toContainText('听到铃铛时')
  await expect(page.getByTestId('grid-project-status')).toContainText('小狐狸听到才惊喜')
  await page.getByTestId('grid-reflection-option-0').click()
  await expect(page.getByTestId('grid-reflection-result')).toHaveAttribute('data-correct', 'true')

  // Close and reopen: the card replays for real — the bell rings and only the fox is surprised.
  await waitForSaved(page)
  await page.reload()
  await lessonPane(page, 'stage')
  await expect(page.getByTestId('grid-lesson-finished')).toBeVisible()
  const card = page.getByTestId('grid-project-card')
  await page.getByTestId('grid-project-play').click()
  await expect(card.getByTestId('event-actor-fox')).toHaveAttribute('data-surprised', 'true', { timeout: 15_000 })
  await expect(card.locator('[data-grid-item="bell-tree"]')).toHaveAttribute('data-bell-rung', 'true')
  await expect(card.getByTestId('event-actor-rabbit')).toHaveAttribute('data-surprised', 'false')
})

test('G0-U2-L04 formal course in the forest theatre: script on the wrong friend, fox first, two turns, nobody came, pick the second act, saved and reopened', async ({ page }) => {
  test.setTimeout(200_000)
  const q = async (...types: string[]) => { for (const t of types) await add(page, t) }
  await page.goto('/learn/catalog/G0-U2-L04')
  await expect(page.getByTestId('catalog-lesson-maturity')).toHaveAttribute('data-level', '3')
  await page.getByTestId('event-trial-entry').click()
  await lessonPane(page, 'code')
  await expect(page.getByTestId('lesson-blockly-workspace')).toBeVisible()
  await lessonPane(page, 'stage')
  await expect(page.locator('[data-grid-item="two-doors"]').first()).toBeVisible()
  const fox = page.getByTestId('event-actor-fox')
  const bird = page.getByTestId('event-actor-bird')
  await expect(fox).toHaveAttribute('data-onstage', 'false')

  // Step 1 — error lab: the fox's opening was built under the bird, so the bird rushes on first.
  await next(page)
  await lessonPane(page, 'code')
  await expect(page.getByTestId('grid-notice')).toContainText('错误实验')
  await stageClick(page, 'grid-predict-choice-0')
  await runAndExpect(page, 'error', '预想')
  await expect(page.getByTestId('grid-feedback')).toContainText('小鸟抢先上台')
  await expect(bird).toHaveAttribute('data-onstage', 'true')
  await expect(fox).toHaveAttribute('data-onstage', 'false')
  await q('when_start', 'enter_stage', 'say_hello') // on the fox (selected first)
  await codeClick(page, 'event-edit-bird')
  await clearAll(page)
  await q('when_clicked', 'enter_stage', 'say_hello')
  await runAndExpect(page, 'success')
  await next(page)

  // Guided: built under the bird, the wrong friend comes on.
  await codeClick(page, 'event-edit-bird')
  await q('when_start', 'enter_stage', 'say_hello')
  await runAndExpect(page, 'error', '上台的不是该上台的那位')
  await clearAll(page)
  await codeClick(page, 'event-edit-fox')
  await q('when_start', 'enter_stage', 'say_hello')
  await runAndExpect(page, 'success')
  await expect(fox).toHaveAttribute('data-onstage', 'true')
  await expect(bird).toHaveAttribute('data-onstage', 'false')
  await next(page)

  // Practice A: two turns; a start-hat bird collides with the fox.
  await q('when_start', 'enter_stage', 'say_hello')
  await codeClick(page, 'event-edit-bird')
  await q('when_start', 'enter_stage', 'say_hello')
  await runAndExpect(page, 'error', '小鸟抢在小狐狸前面')
  await clearAll(page)
  await q('when_clicked', 'enter_stage', 'say_hello')
  // Free play: the start flag brings only the fox; tapping the bird brings it on next.
  await stageClick(page, 'event-flag')
  await expect(fox).toHaveAttribute('data-onstage', 'true', { timeout: 10_000 })
  await expect(bird).toHaveAttribute('data-onstage', 'false')
  await lessonPane(page, 'stage')
  await bird.click()
  await expect(bird).toHaveAttribute('data-onstage', 'true', { timeout: 10_000 })
  await runAndExpect(page, 'success')
  await next(page)

  // Practice B: the fox has no hat and the bird waits for a bell nobody rings — both need fixing.
  await runAndExpect(page, 'error', '没有事件')
  await clearAll(page)
  await q('when_start', 'enter_stage', 'say_hello')
  await runAndExpect(page, 'error', '没人上台')
  await codeClick(page, 'event-edit-bird')
  await clearAll(page)
  await q('when_clicked', 'enter_stage', 'say_hello')
  await runAndExpect(page, 'success')
  await next(page)

  // Creative remake: the frog is the second act; the frog's blocks under the rabbit do nothing.
  await stageClick(page, 'grid-goal-choice-2') // 小青蛙 (picking a friend switches the editor to it)
  await expect(page.getByTestId('event-edit-frog')).toHaveAttribute('aria-selected', 'true')
  await codeClick(page, 'event-edit-fox')
  await q('when_start', 'enter_stage', 'say_hello')
  await codeClick(page, 'event-edit-rabbit')
  await q('when_clicked', 'enter_stage', 'say_hello')
  await runAndExpect(page, 'error')
  await clearAll(page)
  await codeClick(page, 'event-edit-frog')
  await q('when_clicked', 'enter_stage', 'say_hello')
  await runAndExpect(page, 'success')
  await next(page)
  await lessonPane(page, 'stage')
  await expect(page.getByTestId('grid-lesson-finished')).toBeVisible()

  const mistakes = page.getByTestId('grid-review-mistakes')
  for (const m of ['还没触发就先动了', '动的不是要动的角色', '忘了事件积木', '触发了却没反应']) await expect(mistakes).toContainText(m)
  await page.getByTestId('grid-review-reveal').click()
  await expect(page.getByTestId('grid-review-answer')).toContainText('两个不同的事件')
  await expect(page.getByTestId('grid-project-status')).toContainText('点小青蛙它再上台')
  await page.getByTestId('grid-reflection-option-0').click()
  await expect(page.getByTestId('grid-reflection-result')).toHaveAttribute('data-correct', 'true')

  // Close and reopen: the programme replays — the fox, then the frog; the bird and rabbit stay backstage.
  await waitForSaved(page)
  await page.reload()
  await lessonPane(page, 'stage')
  await expect(page.getByTestId('grid-lesson-finished')).toBeVisible()
  const card = page.getByTestId('grid-project-card')
  await page.getByTestId('grid-project-play').click()
  await expect(card.getByTestId('event-actor-frog')).toHaveAttribute('data-onstage', 'true', { timeout: 15_000 })
  await expect(card.getByTestId('event-actor-fox')).toHaveAttribute('data-onstage', 'true')
  await expect(card.getByTestId('event-actor-bird')).toHaveAttribute('data-onstage', 'false')
  await expect(card.getByTestId('event-actor-rabbit')).toHaveAttribute('data-onstage', 'false')
})

test('G0-U2-L05 formal course in the apple orchard: event on the tree, only the apple, apple tells the rabbit, wrong spot drops, pick who is surprised, saved and reopened', async ({ page }) => {
  test.setTimeout(200_000)
  const q = async (...types: string[]) => { for (const t of types) await add(page, t) }
  await page.goto('/learn/catalog/G0-U2-L05')
  await expect(page.getByTestId('catalog-lesson-maturity')).toHaveAttribute('data-level', '3')
  await page.getByTestId('event-trial-entry').click()
  await lessonPane(page, 'code')
  await expect(page.getByTestId('lesson-blockly-workspace')).toBeVisible()
  await lessonPane(page, 'stage')
  await expect(page.locator('[data-grid-item="apple-tree"]').first()).toBeVisible()
  const apple = page.getByTestId('event-actor-apple')
  const tree = page.getByTestId('event-actor-tree')
  const fox = page.getByTestId('event-actor-fox')
  await expect(apple).toHaveAttribute('data-fallen', 'false')

  // Step 1 — error lab: the click event sits on the tree, so tapping the apple does nothing.
  await next(page)
  await lessonPane(page, 'code')
  await expect(page.getByTestId('grid-notice')).toContainText('错误实验')
  await stageClick(page, 'grid-predict-choice-0')
  await runAndExpect(page, 'error', '预想')
  await expect(page.getByTestId('grid-feedback')).toContainText('苹果一动不动')
  await expect(apple).toHaveAttribute('data-fallen', 'false')
  await clearAll(page) // the tree's blocks
  await codeClick(page, 'event-edit-apple')
  await q('when_clicked', 'fall_down')
  await runAndExpect(page, 'success')
  await expect(apple).toHaveAttribute('data-fallen', 'true')
  await next(page)

  // Guided: a start-hat apple falls by itself.
  await codeClick(page, 'event-edit-apple')
  await q('when_start', 'fall_down')
  await runAndExpect(page, 'error', '苹果就自己掉下来了')
  await clearAll(page)
  await q('when_clicked', 'fall_down')
  // Free play: tapping the tree or the fox leaves the apple hanging; tapping the apple drops it.
  await lessonPane(page, 'stage')
  await tree.click({ position: { x: 20, y: 60 } })
  await lessonPane(page, 'stage')
  await fox.click()
  await expect(apple).toHaveAttribute('data-fallen', 'false')
  await lessonPane(page, 'stage')
  await apple.click()
  await expect(apple).toHaveAttribute('data-fallen', 'true', { timeout: 10_000 })
  await runAndExpect(page, 'success')
  await next(page)

  // Practice A: the apple falls and rings; the rabbit answers the bell (a click hat misses it).
  await q('when_clicked', 'fall_down', 'send_bell')
  await codeClick(page, 'event-edit-rabbit')
  await q('when_clicked', 'show_surprise')
  await runAndExpect(page, 'error', '还少一步')
  await clearAll(page)
  await q('when_bell', 'show_surprise')
  await runAndExpect(page, 'success')
  await expect(page.getByTestId('event-actor-rabbit')).toHaveAttribute('data-surprised', 'true')
  await next(page)

  // Practice B: the apple waits for a bell the fox rings — fix the apple, then the fox.
  await runAndExpect(page, 'error', '没有落下')
  await codeClick(page, 'event-edit-apple')
  await clearAll(page)
  await q('when_clicked', 'fall_down')
  await runAndExpect(page, 'error', '点了别的地方也有反应')
  await codeClick(page, 'event-edit-fox')
  await clearAll(page)
  await runAndExpect(page, 'success')
  await next(page)

  // Creative remake: the bird is surprised; a second surprised friend is one too many.
  await stageClick(page, 'grid-goal-choice-2') // 小鸟
  await codeClick(page, 'event-edit-apple')
  await q('when_clicked', 'fall_down', 'send_bell')
  await codeClick(page, 'event-edit-bird')
  await q('when_bell', 'show_surprise')
  await codeClick(page, 'event-edit-fox')
  await q('when_bell', 'show_surprise')
  await runAndExpect(page, 'error', '多了不该有的动作')
  await clearAll(page)
  await runAndExpect(page, 'success')
  await next(page)
  await lessonPane(page, 'stage')
  await expect(page.getByTestId('grid-lesson-finished')).toBeVisible()

  const mistakes = page.getByTestId('grid-review-mistakes')
  for (const m of ['触发了却没反应', '还没触发就先动了', '少了一个动作', '点错角色也有反应', '多了不该有的动作']) await expect(mistakes).toContainText(m)
  await page.getByTestId('grid-review-reveal').click()
  await expect(page.getByTestId('grid-review-answer')).toContainText('拼在谁名下')
  await expect(page.getByTestId('grid-project-status')).toContainText('小鸟听到铃铛惊喜')
  await page.getByTestId('grid-reflection-option-0').click()
  await expect(page.getByTestId('grid-reflection-result')).toHaveAttribute('data-correct', 'true')

  // Close and reopen: the card replays — the apple falls and only the bird is surprised.
  await waitForSaved(page)
  await page.reload()
  await lessonPane(page, 'stage')
  await expect(page.getByTestId('grid-lesson-finished')).toBeVisible()
  const card = page.getByTestId('grid-project-card')
  await page.getByTestId('grid-project-play').click()
  await expect(card.getByTestId('event-actor-bird')).toHaveAttribute('data-surprised', 'true', { timeout: 15_000 })
  await expect(card.getByTestId('event-actor-apple')).toHaveAttribute('data-fallen', 'true')
  await expect(card.getByTestId('event-actor-fox')).toHaveAttribute('data-surprised', 'false')
})

test('G0-U2-L06 unit project at the meet-and-greet: everyone on start, open and call, bell brings the guest, only tested start, pick a guest, saved and reopened', async ({ page }) => {
  test.setTimeout(240_000)
  const q = async (...types: string[]) => { for (const t of types) await add(page, t) }
  const edit = async (id: string) => { await lessonPane(page, 'code'); await page.getByTestId(`event-edit-${id}`).click() }
  const clear = async () => { await clearAll(page) }
  await page.goto('/learn/catalog/G0-U2-L06')
  await expect(page.getByTestId('catalog-lesson-maturity')).toHaveAttribute('data-level', '3')
  await page.getByTestId('event-trial-entry').click()
  await lessonPane(page, 'code')
  await expect(page.getByTestId('lesson-blockly-workspace')).toBeVisible()
  await lessonPane(page, 'stage')
  await expect(page.locator('[data-grid-item="meeting-stage"]').first()).toBeVisible()
  const fox = page.getByTestId('event-actor-fox')
  const rabbit = page.getByTestId('event-actor-rabbit')
  const bird = page.getByTestId('event-actor-bird')

  // Step 1 — error lab: all three listen to the start flag, so everyone moves at once.
  await next(page)
  await lessonPane(page, 'code')
  await expect(page.getByTestId('grid-notice')).toContainText('错误实验')
  await stageClick(page, 'grid-predict-choice-0')
  await runAndExpect(page, 'error', '预想')
  await expect(page.getByTestId('grid-feedback')).toContainText('三位一起动起来了')
  await expect(bird).toHaveAttribute('data-onstage', 'true')
  await edit('rabbit'); await clear(); await q('when_clicked', 'show_surprise', 'send_bell')
  await edit('bird'); await clear(); await q('when_bell', 'enter_stage', 'say_hello')
  await runAndExpect(page, 'success')
  await next(page)

  // Guided: open on the start flag, the audience taps the rabbit.
  await edit('fox'); await q('when_start', 'enter_stage', 'say_hello')
  await edit('rabbit'); await q('when_start', 'show_surprise')
  await runAndExpect(page, 'error', '还没轮到就先动了')
  await clear(); await q('when_clicked', 'show_surprise')
  await runAndExpect(page, 'success')
  await next(page)

  // Practice A: the full meeting; a click-hat bird never hears the bell.
  await edit('fox'); await q('when_start', 'enter_stage', 'say_hello')
  await edit('rabbit'); await q('when_clicked', 'show_surprise', 'send_bell')
  await edit('bird'); await q('when_clicked', 'enter_stage', 'say_hello')
  await runAndExpect(page, 'error', '有一段没演出来')
  await clear(); await q('when_bell', 'enter_stage', 'say_hello')
  // Free play: start flag opens; tapping the rabbit rings and the bird comes on.
  await stageClick(page, 'event-flag')
  await expect(fox).toHaveAttribute('data-onstage', 'true', { timeout: 10_000 })
  await expect(bird).toHaveAttribute('data-onstage', 'false')
  await lessonPane(page, 'stage')
  await rabbit.click()
  await expect(bird).toHaveAttribute('data-onstage', 'true', { timeout: 10_000 })
  await runAndExpect(page, 'success')
  await next(page)

  // Practice B: only the start flag was tested; the rabbit never rings.
  await runAndExpect(page, 'error', '有一段没演出来')
  await edit('rabbit'); await q('send_bell')
  await runAndExpect(page, 'success')
  await next(page)

  // Unit project: the squirrel is the guest; inviting the frog too is one guest too many.
  await stageClick(page, 'grid-goal-choice-2') // 松鼠
  await edit('fox'); await q('when_start', 'enter_stage', 'say_hello')
  await edit('rabbit'); await q('when_clicked', 'show_surprise', 'send_bell')
  await edit('squirrel'); await q('when_bell', 'enter_stage', 'say_hello')
  await edit('frog'); await q('when_bell', 'enter_stage', 'say_hello')
  await runAndExpect(page, 'error', '多了不该有的表演')
  await clear()
  await runAndExpect(page, 'success')
  await next(page)
  await lessonPane(page, 'stage')
  await expect(page.getByTestId('grid-lesson-finished')).toBeVisible()

  const mistakes = page.getByTestId('grid-review-mistakes')
  for (const m of ['还没触发就先动了', '少了一个动作', '多了不该有的动作']) await expect(mistakes).toContainText(m)
  await page.getByTestId('grid-review-reveal').click()
  await expect(page.getByTestId('grid-review-answer')).toContainText('每种触发都要亲手测一遍')
  await expect(page.getByTestId('grid-project-status')).toContainText('松鼠上台问好')
  await page.getByTestId('grid-reflection-option-0').click()
  await expect(page.getByTestId('grid-reflection-result')).toHaveAttribute('data-correct', 'true')

  // Close and reopen: the meeting replays — fox opens, rabbit rings, only the squirrel comes on.
  await waitForSaved(page)
  await page.reload()
  await lessonPane(page, 'stage')
  await expect(page.getByTestId('grid-lesson-finished')).toBeVisible()
  const card = page.getByTestId('grid-project-card')
  await page.getByTestId('grid-project-play').click()
  await expect(card.getByTestId('event-actor-squirrel')).toHaveAttribute('data-onstage', 'true', { timeout: 20_000 })
  await expect(card.getByTestId('event-actor-fox')).toHaveAttribute('data-onstage', 'true')
  await expect(card.getByTestId('event-actor-frog')).toHaveAttribute('data-onstage', 'false')
  await expect(card.getByTestId('event-actor-bird')).toHaveAttribute('data-onstage', 'false')
})

test('EDU-105: instructions and diagnoses are read aloud in Chinese and point at the failing block', async ({ page }) => {
  test.setTimeout(60_000)
  // Exercise two exact static clips that must fall back when blocked. The
  // live diagnosis has no complete recording and must go straight to speech.
  const blockedAudio: string[] = []
  const spoken = () => page.evaluate(() => (window as unknown as { __spoken: string[] }).__spoken)
  await page.route('**/audio/coach/v1/**', (route) => {
    blockedAudio.push(route.request().url())
    return route.abort()
  })
  await page.addInitScript(() => {
    const spoken: string[] = []
    ;(window as unknown as { __spoken: string[] }).__spoken = spoken
    class Utterance { lang = ''; rate = 1; pitch = 1; voice = null; onstart: (() => void) | null = null; onend: (() => void) | null = null; onerror = null; constructor(public text: string) {} }
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: Utterance, configurable: true })
    // OPS-093: speaking is only reported from onstart (actual playback),
    // and a natural finish is 'ended', not the old catch-all 'idle'. Fire
    // both events like a real voice so the state assertions stay exact.
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { cancel() {}, getVoices: () => [], speak(u: Utterance) { spoken.push(u.lang + '|' + u.text); setTimeout(() => u.onstart?.(), 0); setTimeout(() => u.onend?.(), 50) } } })
  })
  // Error labs show “expected vs actual” instead, so this uses L05 step 2 (error lab already done in a saved draft).
  // OPS-052: the lesson now runs on the V3 studio. The old classroom key is
  // read-only compatibility, so the old draft comes in through the V3
  // one-click import banner instead of being read directly by the page.
  await page.goto('/learn/grid-lab/G0-U1-L05')
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  const oldDraft = JSON.stringify({ stepIndex: 1, passed: ['locked-door'], observed: ['locked-door'], programs: {}, savedAt: null })
  await page.evaluate((raw) => localStorage.setItem('kids-grid-lesson-v1:G0-U1-L05', raw), oldDraft)
  // Strict ownership (review #7149447993): the old draft is only importable
  // with a matching claim stamp. OPS-091: the proxy minted kc_guest_id on
  // first visit, so stamp the actual guest:<uuid> owner.
  await page.evaluate(async () => {
    const owner = (await (await fetch('/api/lesson-draft-owner', { cache: 'no-store' })).json()).owner as string
    localStorage.setItem('kc-lesson-draft-owner-v1', owner)
  })
  await page.reload()
  await codeClick(page, 'grid-import-legacy')
  await expect(page.getByTestId('grid-notice')).toContainText('已导入旧课堂的草稿')
  await lessonPane(page, 'task')
  await expect(page.getByTestId('grid-step-progress')).toContainText('第 2 /')
  // The import is genuinely read-only: the old classroom's key survives untouched.
  expect(await page.evaluate(() => localStorage.getItem('kids-grid-lesson-v1:G0-U1-L05'))).toBe(oldDraft)
  // OPS-059's stage question button now reads the current coaching question.
  // The task itself is read by the task-card button, so assert that copy here;
  // the speech fallback remains forced by the blocked MP3 requests above.
  await page.getByTestId('grid-read-task').click()
  // The audio element starts loading on the next task, so wait for the route
  // to see the request rather than sampling the array immediately.
  await expect.poll(() => blockedAudio.length, { timeout: 5000 }).toBeGreaterThan(0)
  await expect.poll(spoken).toEqual([expect.stringMatching(/^zh-CN\|这次钥匙在上面一排/)])
  await expect(page.getByTestId('grid-read-task')).toHaveAttribute('data-readaloud-state', 'ended')
  await add(page, 'when_start')
  await add(page, 'move_right_cell')
  await add(page, 'move_up')
  await add(page, 'move_right_cell')
  await add(page, 'pick_key')
  await runAndExpect(page, 'error', '问题出在第 4 块')
  const diagnosis = await page.getByTestId('grid-feedback').locator('span.flex-1').innerText()
  const requestsBeforeDiagnosis = blockedAudio.length
  await stageClick(page, 'grid-read-feedback')
  await expect.poll(async () => (await spoken()).length).toBeGreaterThanOrEqual(2)
  const messages = await spoken()
  expect(messages[0]).toMatch(/^zh-CN\|这次钥匙在上面一排/)
  expect(messages[1]).toMatch(/^zh-CN\|.*问题出在第 4 块/)
  expect(messages[1]).toBe(`zh-CN|${diagnosis.replace(/\s+/g, ' ').trim()}`)
  await expect(page.getByTestId('grid-read-feedback')).toHaveAttribute('data-readaloud-state', 'ended')
  // OPS-097: diagnosis now has a static clip; blocked static attempt falls back to TTS.
  expect(blockedAudio).toHaveLength(requestsBeforeDiagnosis + 1)

  await lessonPane(page, 'task')
  const question = page.getByTestId('grid-step-coach-read-question')
  const questionText = await page.getByTestId('grid-step-coach-question').innerText()
  await question.click()
  await expect.poll(() => blockedAudio.length, { timeout: 5000 }).toBeGreaterThanOrEqual(2)
  await expect.poll(() => blockedAudio.length).toBeGreaterThan(requestsBeforeDiagnosis)
  await expect.poll(async () => (await spoken())[2]).toBe(`zh-CN|${questionText}`)
  await expect(question).toHaveAttribute('data-readaloud-state', 'ended')
})

test('G0-U3-L01 mushroom path pattern: only two pairs, find the unit, repeat four pairs, swapped colours, my rhythm path saved and reopened', async ({ page }) => {
  test.setTimeout(200_000)
  const stage = page.getByTestId('grid-stage').first()
  // OPS-054: the formal entry is the V3 studio; the old grid-lab URL 308s there (entry matrix below).
  await page.goto('/studio/blockly/grid/G0-U3-L01')
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  await lessonPane(page, 'code')
  await expect(page.getByTestId('lesson-blockly-workspace')).toBeVisible()
  await lessonPane(page, 'stage')
  // Original story scenery (the bear's mushroom signpost) and the faded footprints to copy.
  await expect(page.locator('[data-grid-item="mushroompath"]')).toBeVisible()
  await expect(page.locator('[data-grid-item="ghost-paw"]')).toHaveCount(8)

  // Step 1 — error lab: “repeat 2 times” only stamps two pairs. Predict, run as-is, compare, then change only the count.
  // OPS-054: the V3 slot shows the error-lab reminder as its own notice in the code pane.
  await next(page)
  await lessonPane(page, 'code')
  await expect(page.getByTestId('grid-notice')).toContainText('错误实验')
  await stageClick(page, 'grid-predict-choice-0')
  await runAndExpect(page, 'error', '预想')
  await expect(page.getByTestId('grid-feedback')).toContainText('只印了 4 个脚印')
  await expect(stage).toHaveAttribute('data-stamps', 'rbrb', { timeout: 15_000 })
  await expect(page.getByTestId('lesson-repeat-times-2')).toHaveAttribute('aria-pressed', 'true')
  await codeClick(page, 'lesson-repeat-times-4')
  await runAndExpect(page, 'success')
  await expect(stage).toHaveAttribute('data-stamps', 'rbrbrbrb', { timeout: 15_000 })
  await next(page)

  // Guided: one unit. Blue first is a pattern mistake; red, forward, blue, forward is right.
  await add(page, 'when_start')
  await add(page, 'stamp_blue')
  await add(page, 'move_forward')
  await add(page, 'stamp_red')
  await add(page, 'move_forward')
  await runAndExpect(page, 'error', '颜色顺序乱了')
  await codeClick(page, 'lesson-clear-program')
  await add(page, 'when_start')
  await add(page, 'stamp_red')
  await add(page, 'move_forward')
  await add(page, 'stamp_blue')
  await add(page, 'move_forward')
  await runAndExpect(page, 'success')
  await next(page)

  // Practice A: tap blocks into the repeat's mouth, then try counts until the path is full.
  await add(page, 'when_start')
  await add(page, 'repeat_times')
  await expect(page.getByTestId('lesson-repeat-target-inside')).toHaveAttribute('aria-pressed', 'true')
  await add(page, 'stamp_red')
  await add(page, 'move_forward')
  await add(page, 'stamp_blue')
  await add(page, 'move_forward')
  await runAndExpect(page, 'error', '脚印还不够')
  await codeClick(page, 'lesson-repeat-times-3')
  await runAndExpect(page, 'error', '脚印还不够')
  await codeClick(page, 'lesson-repeat-times-4')
  await runAndExpect(page, 'success')
  await expect(stage).toHaveAttribute('data-stamps', 'rbrbrbrb', { timeout: 15_000 })
  await next(page)

  // Practice B: the given loop stamps blue first; rebuild the loop red-first, count unchanged at 4.
  await runAndExpect(page, 'error', '颜色顺序乱了')
  await codeClick(page, 'lesson-clear-program')
  await add(page, 'when_start')
  await add(page, 'repeat_times')
  await add(page, 'stamp_red')
  await add(page, 'move_forward')
  await add(page, 'stamp_blue')
  await add(page, 'move_forward')
  await codeClick(page, 'lesson-repeat-times-4')
  await runAndExpect(page, 'success')
  await next(page)

  // Creative remake: pick the red-red-blue rhythm; the red-blue loop no longer fits, red-red-blue × 2 does.
  // OPS-054: the V3 shell owns the run button for every migrated lesson.
  await gridRun(page)
  await expect(page.getByTestId('grid-feedback')).toContainText('先选一种脚印节奏')
  await stageClick(page, 'grid-goal-choice-1')
  await expect(page.locator('[data-grid-item="ghost-paw"]')).toHaveCount(6)
  await add(page, 'when_start')
  await add(page, 'repeat_times')
  await add(page, 'stamp_red')
  await add(page, 'move_forward')
  await add(page, 'stamp_blue')
  await add(page, 'move_forward')
  await runAndExpect(page, 'error')
  await codeClick(page, 'lesson-clear-program')
  await add(page, 'when_start')
  await add(page, 'repeat_times')
  await add(page, 'stamp_red')
  await add(page, 'move_forward')
  await add(page, 'stamp_red')
  await add(page, 'move_forward')
  await add(page, 'stamp_blue')
  await add(page, 'move_forward')
  await runAndExpect(page, 'success')
  await expect(stage).toHaveAttribute('data-stamps', 'rrbrrb', { timeout: 15_000 })
  await next(page)
  await lessonPane(page, 'stage')
  await expect(page.getByTestId('grid-lesson-finished')).toBeVisible()

  // 复盘: the mistakes this child really met, the what-if, the one-tap check.
  await expect(page.getByTestId('grid-review-mistakes')).toContainText('脚印放得不够')
  await expect(page.getByTestId('grid-review-mistakes')).toContainText('脚印规律乱了')
  await page.getByTestId('grid-review-reveal').click()
  await expect(page.getByTestId('grid-review-answer')).toContainText('次数')
  await expect(page.getByTestId('grid-project-status')).toHaveText('真实运行能走到蘑菇屋')
  await expect(page.getByTestId('grid-project-steps')).toContainText('重复 2 次')
  await page.getByTestId('grid-reflection-option-0').click()
  await expect(page.getByTestId('grid-reflection-result')).toHaveAttribute('data-correct', 'true')

  // Close and reopen: the rhythm path (repeat body included) replays for real.
  // OPS-054: the studio autosaves; wait for the shell's chip before reopening.
  await waitForSaved(page)
  await page.reload()
  await lessonPane(page, 'stage')
  await expect(page.getByTestId('grid-lesson-finished')).toBeVisible()
  await page.getByTestId('grid-project-play').click()
  await expect(page.getByTestId('grid-project-card').getByTestId('grid-stage')).toHaveAttribute('data-stamps', 'rrbrrb', { timeout: 15_000 })
})

test('G0-U3-L02 puddle hops: only one hop, one hop, repeat two hops, hop then step, my puddle road saved and reopened', async ({ page }) => {
  test.setTimeout(200_000)
  const stage = page.getByTestId('grid-stage').first()
  // OPS-054: the formal entry is the V3 studio; the old grid-lab URL 308s there (entry matrix below).
  await page.goto('/studio/blockly/grid/G0-U3-L02')
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  await lessonPane(page, 'code')
  await expect(page.getByTestId('lesson-blockly-workspace')).toBeVisible()
  await lessonPane(page, 'stage')
  await expect(page.locator('[data-grid-item="puddlesign"]')).toBeVisible()
  await expect(page.locator('[data-character-art="rabbit"]').first()).toBeVisible()

  // Step 1 — error lab: one hop stops between the puddles; repeat the hop 2 times.
  // OPS-054: the V3 slot shows the error-lab reminder as its own notice in the code pane.
  await next(page)
  await lessonPane(page, 'code')
  await expect(page.getByTestId('grid-notice')).toContainText('错误实验')
  await stageClick(page, 'grid-predict-choice-0')
  await runAndExpect(page, 'error', '预想')
  await expect(stage).toHaveAttribute('data-fox-cell', '2,1', { timeout: 15_000 })
  await codeClick(page, 'lesson-clear-program')
  await add(page, 'when_start')
  await add(page, 'repeat_times')
  await add(page, 'jump_forward')
  await runAndExpect(page, 'success')
  await expect(stage).toHaveAttribute('data-fox-cell', '4,1', { timeout: 15_000 })
  await next(page)

  // Guided: walking lands in the puddle; one hop is right.
  await add(page, 'when_start')
  await add(page, 'move_forward')
  await runAndExpect(page, 'error', '掉进水坑')
  await codeClick(page, 'lesson-clear-program')
  await add(page, 'when_start')
  await add(page, 'jump_forward')
  await runAndExpect(page, 'success')
  await next(page)

  // Practice A: count the puddles; 3 is too many, 2 is right.
  await add(page, 'when_start')
  await add(page, 'repeat_times')
  await add(page, 'jump_forward')
  await codeClick(page, 'lesson-repeat-times-3')
  await runAndExpect(page, 'error', '跳过头')
  await codeClick(page, 'lesson-repeat-times-2')
  await runAndExpect(page, 'success')
  await next(page)

  // Practice B: walk-then-hop falls in at the door; rebuild hop-then-walk.
  await runAndExpect(page, 'error', '掉进水坑')
  await codeClick(page, 'lesson-clear-program')
  await add(page, 'when_start')
  await add(page, 'repeat_times')
  await add(page, 'jump_forward')
  await add(page, 'move_forward')
  await runAndExpect(page, 'success')
  await expect(stage).toHaveAttribute('data-fox-cell', '6,1', { timeout: 15_000 })
  await next(page)

  // Creative remake: 3 puddles; 2 hops stop short, 3 hops get home.
  // OPS-054: the V3 shell owns the run button for every migrated lesson.
  await gridRun(page)
  await expect(page.getByTestId('grid-feedback')).toContainText('先选有几个水坑')
  await stageClick(page, 'grid-goal-choice-1')
  await expect(page.locator('[data-grid-item="water"]')).toHaveCount(3)
  await add(page, 'when_start')
  await add(page, 'repeat_times')
  await add(page, 'jump_forward')
  await runAndExpect(page, 'error', '还没到家')
  await codeClick(page, 'lesson-repeat-times-3')
  await runAndExpect(page, 'success')
  await next(page)
  await lessonPane(page, 'stage')
  await expect(page.getByTestId('grid-lesson-finished')).toBeVisible()

  await expect(page.getByTestId('grid-review-mistakes')).toContainText('掉进小河')
  await expect(page.getByTestId('grid-review-mistakes')).toContainText('没走到目标')
  await page.getByTestId('grid-review-reveal').click()
  await expect(page.getByTestId('grid-review-answer')).toContainText('次数')
  await expect(page.getByTestId('grid-project-steps')).toContainText('重复 3 次')
  await page.getByTestId('grid-reflection-option-0').click()
  await expect(page.getByTestId('grid-reflection-result')).toHaveAttribute('data-correct', 'true')

  // OPS-054: the studio autosaves; wait for the shell's chip before reopening.
  await waitForSaved(page)
  await page.reload()
  await lessonPane(page, 'stage')
  await expect(page.getByTestId('grid-lesson-finished')).toBeVisible()
  await page.getByTestId('grid-project-play').click()
  await expect(page.getByTestId('grid-project-card').getByTestId('grid-stage')).toHaveAttribute('data-fox-cell', '6,1', { timeout: 15_000 })
})

test('G0-U3-L03 garden watering: three rounds, one pot, four pots, spaced pots, my garden saved and reopened', async ({ page }) => {
  test.setTimeout(200_000)
  const stage = page.getByTestId('grid-stage').first()
  // OPS-054: the formal entry is the V3 studio; the old grid-lab URL 308s there (entry matrix below).
  await page.goto('/studio/blockly/grid/G0-U3-L03')
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  await lessonPane(page, 'code')
  await expect(page.getByTestId('lesson-blockly-workspace')).toBeVisible()
  await lessonPane(page, 'stage')
  await expect(page.locator('[data-grid-item="wateringplan"]')).toBeVisible()
  await expect(page.locator('[data-character-art="robot"]').first()).toBeVisible()

  // Step 1 — error lab: repeat 3 times leaves the last pot dry; change only the count to 4.
  // OPS-054: the V3 slot shows the error-lab reminder as its own notice in the code pane.
  await next(page)
  await lessonPane(page, 'code')
  await expect(page.getByTestId('grid-notice')).toContainText('错误实验')
  await stageClick(page, 'grid-predict-choice-0')
  await runAndExpect(page, 'error', '预想')
  await expect(stage).toHaveAttribute('data-watered', '3', { timeout: 15_000 })
  await codeClick(page, 'lesson-repeat-times-4')
  await runAndExpect(page, 'success')
  await expect(stage).toHaveAttribute('data-watered', '4', { timeout: 15_000 })
  await next(page)

  // Guided: water before walking spills on the ground; walk then water.
  await add(page, 'when_start')
  await add(page, 'water_plant')
  await add(page, 'move_forward')
  await runAndExpect(page, 'error', '洒在了没有花盆')
  await codeClick(page, 'lesson-clear-program')
  await add(page, 'when_start')
  await add(page, 'move_forward')
  await add(page, 'water_plant')
  await runAndExpect(page, 'success')
  await next(page)

  // Practice A: only walking in the loop misses the pots; walk + water x4.
  await add(page, 'when_start')
  await add(page, 'repeat_times')
  await add(page, 'move_forward')
  await codeClick(page, 'lesson-repeat-times-4')
  await runAndExpect(page, 'error', '没喝到水')
  await add(page, 'water_plant')
  await runAndExpect(page, 'success')
  await next(page)

  // Practice B: the copied loop waters bare ground; walk two cells per round.
  await runAndExpect(page, 'error', '洒在了没有花盆')
  await codeClick(page, 'lesson-clear-program')
  await add(page, 'when_start')
  await add(page, 'repeat_times')
  await add(page, 'move_forward')
  await add(page, 'move_forward')
  await add(page, 'water_plant')
  await codeClick(page, 'lesson-repeat-times-4')
  await runAndExpect(page, 'success')
  await expect(stage).toHaveAttribute('data-fox-cell', '8,1', { timeout: 15_000 })
  await next(page)

  // Creative remake: 5 pots in a row; 4 rounds miss one, 5 rounds water all.
  // OPS-054: the V3 shell owns the run button for every migrated lesson.
  await gridRun(page)
  await expect(page.getByTestId('grid-feedback')).toContainText('先选要浇哪一种花园')
  await stageClick(page, 'grid-goal-choice-1')
  await expect(page.locator('[data-grid-item="pot"]')).toHaveCount(5)
  await add(page, 'when_start')
  await add(page, 'repeat_times')
  await add(page, 'move_forward')
  await add(page, 'water_plant')
  await codeClick(page, 'lesson-repeat-times-4')
  await runAndExpect(page, 'error', '没喝到水')
  await codeClick(page, 'lesson-repeat-times-5')
  await runAndExpect(page, 'success')
  await next(page)
  await lessonPane(page, 'stage')
  await expect(page.getByTestId('grid-lesson-finished')).toBeVisible()

  await expect(page.getByTestId('grid-review-mistakes')).toContainText('有花盆漏浇了')
  await expect(page.getByTestId('grid-review-mistakes')).toContainText('在没有花盆的地方浇水')
  await page.getByTestId('grid-review-reveal').click()
  await expect(page.getByTestId('grid-review-answer')).toContainText('次数改成 6')
  await expect(page.getByTestId('grid-project-steps')).toContainText('重复 5 次')
  await page.getByTestId('grid-reflection-option-0').click()
  await expect(page.getByTestId('grid-reflection-result')).toHaveAttribute('data-correct', 'true')

  // OPS-054: the studio autosaves; wait for the shell's chip before reopening.
  await waitForSaved(page)
  await page.reload()
  await lessonPane(page, 'stage')
  await expect(page.getByTestId('grid-lesson-finished')).toBeVisible()
  await page.getByTestId('grid-project-play').click()
  await expect(page.getByTestId('grid-project-card').getByTestId('grid-stage')).toHaveAttribute('data-watered', '5', { timeout: 15_000 })
})

test('G0-U3-L04 firefly show: only on, one flash, three rounds, catch the beat, my firefly show saved and reopened', async ({ page }) => {
  test.setTimeout(240_000)
  const q = async (...types: string[]) => { for (const t of types) await add(page, t) }
  const edit = async (id: string) => { await lessonPane(page, 'code'); await page.getByTestId(`event-edit-${id}`).click() }
  const clear = async () => { await codeClick(page, 'lesson-clear-program') }
  await page.goto('/learn/catalog/G0-U3-L04')
  await expect(page.getByTestId('catalog-lesson-maturity')).toHaveAttribute('data-level', '3')
  // OPS-054: the catalog card now opens the V3 event studio.
  await page.getByTestId('event-trial-entry').click()
  await expect(page).toHaveURL(/\/studio\/blockly\/event\/G0-U3-L04$/, { timeout: 30_000 })
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  await lessonPane(page, 'code')
  await expect(page.getByTestId('lesson-blockly-workspace')).toBeVisible()
  await lessonPane(page, 'stage')
  await expect(page.locator('[data-grid-item="firefly-night"]').first()).toBeVisible()
  const a = page.getByTestId('event-actor-firefly_a')
  const b = page.getByTestId('event-actor-firefly_b')
  const c = page.getByTestId('event-actor-firefly_c')

  // Step 1 — error lab: repeat 3 × light up never goes dark; add “熄灭” inside the repeat.
  // OPS-054: the V3 slot shows the error-lab reminder as its own notice in the code pane.
  await next(page)
  await lessonPane(page, 'code')
  await expect(page.getByTestId('grid-notice')).toContainText('错误实验')
  await stageClick(page, 'grid-predict-choice-0')
  await runAndExpect(page, 'error', '预想')
  await expect(a).toHaveAttribute('data-glow-log', '111', { timeout: 15_000 })
  await expect(a).toHaveAttribute('data-glowing', 'true')
  await q('glow_off')
  await runAndExpect(page, 'success')
  await expect(a).toHaveAttribute('data-glow-log', '101010', { timeout: 15_000 })
  await expect(a).toHaveAttribute('data-glowing', 'false')
  await next(page)

  // Guided: light only stays lit; light then dark is one flash.
  await q('when_start', 'glow_on')
  await runAndExpect(page, 'error', '灯还亮着')
  await q('glow_off')
  await runAndExpect(page, 'success')
  await next(page)

  // Practice A: 闪闪 with 2 rounds misses one; 3 rounds keeps in step with 亮亮.
  await q('when_start', 'repeat_times', 'glow_on', 'glow_off')
  await runAndExpect(page, 'error', '少闪了一轮')
  await codeClick(page, 'lesson-repeat-times-3')
  await runAndExpect(page, 'success')
  await expect(b).toHaveAttribute('data-glow-log', '101010', { timeout: 15_000 })
  await next(page)

  // Practice B: 点点 is a beat behind; rebuild its loop body light-then-dark.
  await runAndExpect(page, 'error', '没跟上节拍')
  await expect(c).toHaveAttribute('data-glow-log', '010101', { timeout: 15_000 })
  await clear()
  await q('when_start', 'repeat_times', 'glow_on', 'glow_off')
  await codeClick(page, 'lesson-repeat-times-3')
  await runAndExpect(page, 'success')
  await expect(c).toHaveAttribute('data-glow-log', '101010', { timeout: 15_000 })
  await next(page)

  // Creative remake: 5 rounds; changing only one firefly misses rounds, changing both passes.
  await stageClick(page, 'grid-goal-choice-2')
  await edit('firefly_a'); await codeClick(page, 'lesson-repeat-times-5')
  await runAndExpect(page, 'error', '少闪了一轮')
  await edit('firefly_b'); await codeClick(page, 'lesson-repeat-times-5')
  await runAndExpect(page, 'success')
  await expect(b).toHaveAttribute('data-glow-log', '1010101010', { timeout: 15_000 })
  await next(page)
  await lessonPane(page, 'stage')
  await expect(page.getByTestId('grid-lesson-finished')).toBeVisible()
  await expect(page.getByTestId('grid-review-mistakes')).toContainText('表演完灯还亮着')
  await expect(page.getByTestId('grid-review-mistakes')).toContainText('有角色没跟上节奏')
  await page.getByTestId('grid-review-reveal').click()
  await expect(page.getByTestId('grid-review-answer')).toContainText('改成 6')
  await page.getByTestId('grid-reflection-option-0').click()
  await expect(page.getByTestId('grid-reflection-result')).toHaveAttribute('data-correct', 'true')

  // OPS-054: the studio autosaves; wait for the shell's chip before reopening.
  await waitForSaved(page)
  await page.reload()
  await lessonPane(page, 'stage')
  await expect(page.getByTestId('grid-lesson-finished')).toBeVisible()
  await expect(page.getByTestId('grid-project-card')).toContainText('闪 5 轮')
})

/**
 * OPS-055 (G0-U3-L06 森林节奏演出): the five steps on the one V3 event studio with a
 * real Web Audio drum. The judge is the real event engine; the drum counters on the
 * stage slot come from EventDrumKit itself (data-drum-hits = drums hit this run,
 * data-drum-live = voices still sounding, data-audio-supported), so no mock stands in.
 * Runs on both projects: desktop Chrome and the Pixel 7 (touch) mobile project.
 */
const OPS055_EVIDENCE = path.resolve(__dirname, '../../test-results/ops-055-evidence')
fs.mkdirSync(OPS055_EVIDENCE, { recursive: true })
const L06_MAIN = 'ddj'.repeat(4)

test('G0-U3-L06 rhythm show: empty repeat, one unit, rabbit enters, off-beat fix, chorus; real drum hits, stop and rerun release sound, saved, reopened and owner-isolated', async ({ page }) => {
  test.setTimeout(300_000)
  const q = async (...types: string[]) => { for (const t of types) await add(page, t) }
  const edit = async (id: string) => { await lessonPane(page, 'code'); await page.getByTestId(`event-edit-${id}`).click() }
  const clear = async () => { await codeClick(page, 'lesson-clear-program') }
  const slot = page.getByTestId('event-stage-slot')
  const hits = async () => Number(await slot.getAttribute('data-drum-hits'))
  await page.goto('/learn/catalog/G0-U3-L06')
  await expect(page.getByTestId('catalog-lesson-maturity')).toHaveAttribute('data-level', '3')
  await page.getByTestId('event-trial-entry').click()
  await expect(page).toHaveURL(/\/studio\/blockly\/event\/G0-U3-L06$/, { timeout: 30_000 })
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  await lessonPane(page, 'code')
  await expect(page.getByTestId('lesson-blockly-workspace')).toBeVisible()
  const fox = page.getByTestId('event-actor-fox')
  const rabbit = page.getByTestId('event-actor-rabbit')

  // Step 1 — error lab: repeat 4 with an empty mouth: not one drum, the fox stands still.
  // The step cannot be skipped before the starter has really been run.
  await next(page)
  await lessonPane(page, 'code')
  await expect(page.getByTestId('grid-notice')).toContainText('错误实验')
  await expect(page.getByTestId('grid-step-progress')).toContainText('第 1 /')
  await stageClick(page, 'grid-predict-choice-1')
  await runAndExpect(page, 'error', '预想')
  await expect(slot).toHaveAttribute('data-drum-hits', '0')
  await expect(fox).toHaveAttribute('data-rhythm', '')
  await q('drum_beat', 'drum_beat', 'jump')
  await runAndExpect(page, 'success')
  // The browser really created the audio context inside the run tap.
  await expect(slot).toHaveAttribute('data-audio-supported', 'true')
  await expect(fox).toHaveAttribute('data-rhythm', L06_MAIN)
  await expect(slot).toHaveAttribute('data-drum-hits', '8')
  await expect(slot).toHaveAttribute('data-drum-live', '0', { timeout: 5_000 })
  await lessonPane(page, 'stage')
  await page.screenshot({ path: `${OPS055_EVIDENCE}/ops-055-${test.info().project.name}-L06-run-check.png` })

  // Stop mid-show: sound and motion stop together, no voice keeps ringing or beating.
  await gridRun(page)
  await expect.poll(hits, { timeout: 15_000 }).toBeGreaterThanOrEqual(2)
  await gridRun(page) // while playing the shell's run button is 停止
  await expect(page.getByTestId('grid-feedback')).toContainText('已停止')
  await expect(slot).toHaveAttribute('data-drum-live', '0')
  const stoppedAt = await hits()
  expect(stoppedAt).toBeLessThan(8)
  await page.waitForTimeout(1_500)
  expect(await hits()).toBe(stoppedAt)
  await expect(slot).toHaveAttribute('data-drum-live', '0')
  // Rerun: this run counts from zero again, old voices never pile up.
  await runAndExpect(page, 'success')
  await expect(slot).toHaveAttribute('data-drum-hits', '8')
  await expect(slot).toHaveAttribute('data-drum-live', '0', { timeout: 5_000 })

  // Free play (start flag): the same real script, sound and motion beat by beat, never all
  // drums at once; it judges nothing and adds no progress.
  await stageClick(page, 'event-flag')
  await expect(page.getByTestId('grid-feedback')).toContainText('自由试一试')
  await expect.poll(hits, { timeout: 10_000 }).toBeGreaterThanOrEqual(2)
  expect(await hits()).toBeLessThan(8)
  await expect(slot).toHaveAttribute('data-drum-hits', '8', { timeout: 15_000 })
  await expect(fox).toHaveAttribute('data-rhythm', L06_MAIN)
  await expect(slot).toHaveAttribute('data-drum-live', '0', { timeout: 5_000 })
  await expect(page.getByTestId('grid-feedback')).toHaveAttribute('data-tone', 'idle')
  await expect(page.getByTestId('grid-step-progress')).toContainText('第 1 /')
  await lessonPane(page, 'stage')
  await page.screenshot({ path: `${OPS055_EVIDENCE}/ops-055-${test.info().project.name}-L06-free-play.png` })
  // A run check takes over mid free play: the free-play beat is cleared, only the check's 8 drums sound.
  await stageClick(page, 'event-flag')
  await expect.poll(hits, { timeout: 10_000 }).toBeGreaterThanOrEqual(2)
  await runAndExpect(page, 'success')
  await expect(slot).toHaveAttribute('data-drum-hits', '8')
  await expect(slot).toHaveAttribute('data-drum-live', '0', { timeout: 5_000 })
  // Changing step mid free play: timer and voices are released, nothing keeps beating.
  await stageClick(page, 'event-flag')
  await expect.poll(hits, { timeout: 10_000 }).toBeGreaterThanOrEqual(2)
  await next(page)
  await expect(slot).toHaveAttribute('data-drum-hits', '0')
  await expect(slot).toHaveAttribute('data-drum-live', '0')
  await page.waitForTimeout(1_500)
  await expect(slot).toHaveAttribute('data-drum-hits', '0')
  await expect(slot).toHaveAttribute('data-drum-live', '0')

  // Step 2 — one unit: two drums alone miss the jump.
  await q('when_start', 'drum_beat', 'drum_beat')
  await runAndExpect(page, 'error', '少演了')
  await q('jump')
  await runAndExpect(page, 'success')
  await expect(fox).toHaveAttribute('data-rhythm', 'ddj')
  await expect(slot).toHaveAttribute('data-drum-hits', '2')
  await next(page)

  // Practice A — the rabbit plays without walking on: off the beat; enter first, then repeat 4.
  await q('when_start', 'repeat_times', 'drum_beat', 'drum_beat', 'jump')
  await codeClick(page, 'lesson-repeat-times-4')
  await runAndExpect(page, 'error', '没跟上节拍')
  await clear()
  await q('when_start', 'enter_stage', 'repeat_times', 'drum_beat', 'drum_beat', 'jump')
  await codeClick(page, 'lesson-repeat-times-4')
  await runAndExpect(page, 'success')
  await expect(rabbit).toHaveAttribute('data-onstage', 'true')
  await expect(rabbit).toHaveAttribute('data-rhythm', L06_MAIN)
  await expect(fox).toHaveAttribute('data-rhythm', L06_MAIN)
  await expect(slot).toHaveAttribute('data-drum-hits', '16')
  await next(page)

  // Practice B — right count, wrong order (drum, jump, drum): off the beat; rebuild drum, drum, jump.
  await runAndExpect(page, 'error', '没跟上节拍')
  await expect(rabbit).toHaveAttribute('data-rhythm', 'djd'.repeat(4))
  await clear()
  await q('when_start', 'enter_stage', 'repeat_times', 'drum_beat', 'drum_beat', 'jump')
  await codeClick(page, 'lesson-repeat-times-4')
  await runAndExpect(page, 'success')
  await expect(rabbit).toHaveAttribute('data-rhythm', L06_MAIN)
  await next(page)

  // Creative — chorus 跳、跳、咚 twice after the verse; only the fox changed misses, both pass.
  const chorus = async (id: string) => {
    await edit(id)
    await codeClick(page, 'lesson-repeat-target-after')
    await q('repeat_times', 'jump', 'jump', 'drum_beat')
    await codeClick(page, 'lesson-repeat-times-2')
  }
  await stageClick(page, 'grid-goal-choice-0')
  await chorus('fox')
  await runAndExpect(page, 'error', '少演了')
  await chorus('rabbit')
  await runAndExpect(page, 'success')
  const song = L06_MAIN + 'jjd'.repeat(2)
  await expect(fox).toHaveAttribute('data-rhythm', song)
  await expect(rabbit).toHaveAttribute('data-rhythm', song)
  await expect(slot).toHaveAttribute('data-drum-hits', '20')
  await next(page)

  await lessonPane(page, 'stage')
  await expect(page.getByTestId('grid-lesson-finished')).toBeVisible()
  await page.getByTestId('grid-review-reveal').click()
  await expect(page.getByTestId('grid-review-answer')).toContainText('改成 6')
  await page.getByTestId('grid-reflection-option-0').click()
  await expect(page.getByTestId('grid-reflection-result')).toHaveAttribute('data-correct', 'true')
  await expect(page.getByTestId('grid-project-status')).toContainText('副歌：跳、跳、咚')
  // The project card replays the show with the same real drum.
  await page.getByTestId('grid-project-play').click()
  await expect(page.getByTestId('grid-project-card')).toHaveAttribute('data-drum-hits', '20', { timeout: 30_000 })
  await page.getByTestId('grid-project-card').scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${OPS055_EVIDENCE}/ops-055-${test.info().project.name}-L06-project-replay.png` })

  // Saved and reopened.
  await waitForSaved(page)
  await page.reload()
  await lessonPane(page, 'stage')
  await expect(page.getByTestId('grid-lesson-finished')).toBeVisible()
  await expect(page.getByTestId('grid-project-status')).toContainText('副歌：跳、跳、咚')
  const guestA = await currentGuest(page)
  const keyA = v3DraftKey('G0-U3-L06', guestA.owner)
  const savedA = await readKey(page, keyA)
  expect(savedA).not.toBeNull()

  // Owner isolation: guest B on the same browser starts fresh and never sees A's show; back to A restores it.
  await page.context().addCookies([{ name: 'kc_guest_id', value: '00000000-0000-4000-8000-000000000003', url: new URL(page.url()).origin }])
  await page.reload()
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByTestId('grid-lesson-finished')).toHaveCount(0)
  expect(await readKey(page, v3DraftKey('G0-U3-L06', 'guest:00000000-0000-4000-8000-000000000003'))).toBeNull()
  expect(await readKey(page, keyA)).toBe(savedA)
  await page.context().addCookies([{ name: 'kc_guest_id', value: guestA.id, url: new URL(page.url()).origin }])
  await page.reload()
  await lessonPane(page, 'stage')
  await expect(page.getByTestId('grid-lesson-finished')).toBeVisible()
  expect(await readKey(page, keyA)).toBe(savedA)
})

test('G0-U3-L06 three breakpoints: the rhythm-show studio fits and really runs at 1440×900, 768×1024 and 375×812', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'explicit viewports run once, on desktop')
  test.setTimeout(180_000)
  for (const [name, width, height] of [['desktop-1440x900', 1440, 900], ['tablet-768x1024', 768, 1024], ['phone-375x812', 375, 812]] as const) {
    await page.setViewportSize({ width, height })
    await page.goto('/studio/blockly/event/G0-U3-L06')
    await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
    await runAndExpect(page, 'error', '预想')
    expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1), name).toBe(false)
    await page.screenshot({ path: `${OPS055_EVIDENCE}/ops-055-${name}-L06-error-lab.png` })
  }
})

/**
 * OPS-052 batch 1 (G0-U1): the six formal grid lessons all run on the one V3
 * studio shell. The per-lesson tests above prove each lesson's pedagogy; these
 * four prove the shared migration contract the task calls for: one entry
 * system, real Blockly editing, owner-scoped save/restore with A→B→A
 * isolation, and the three required breakpoints.
 */
const G0_U1_GRID_IDS = ['G0-U1-L01', 'G0-U1-L02', 'G0-U1-L03', 'G0-U1-L04', 'G0-U1-L05', 'G0-U1-L06']
const OPS052_EVIDENCE = path.resolve(__dirname, '../../test-results/ops-052-evidence')
fs.mkdirSync(OPS052_EVIDENCE, { recursive: true })

async function currentGuest(page: Page): Promise<{ id: string; owner: string }> {
  // OPS-091: the first document GET mints kc_guest_id; the draft owner is
  // guest:<uuid>, never the bare pre-R4 guest. Clearing the cookie mints a
  // brand-new guest, so returning to guest A means restoring A's cookie.
  const cookie = (await page.context().cookies()).find((c) => c.name === 'kc_guest_id')
  expect(cookie, 'kc_guest_id cookie minted by proxy').toBeTruthy()
  return { id: cookie!.value, owner: `guest:${cookie!.value}` }
}

function v3DraftKey(lessonId: string, owner: string) {
  // src/features/lessons/scoped-draft-key.ts encodes the owner, so
  // `guest:00000000-0000-4000-8000-000000000004` is stored as `guest%3A00000000-0000-4000-8000-000000000004`.
  return `kids-lesson-owner-v1:${encodeURIComponent(owner)}:kidscoding-draft:${lessonId}`
}

/** Program length as actually persisted in the owner-scoped draft envelope. */
async function v3DraftProgramLength(page: Page, lessonId: string, stepId: string, owner?: string) {
  owner ??= (await currentGuest(page)).owner
  return page.evaluate(
    ({ key, stepId: id }) => {
      const raw = window.localStorage.getItem(key)
      if (!raw) return -1
      const parsed = JSON.parse(raw) as { script?: { programs?: Record<string, unknown[]> } }
      return parsed.script?.programs?.[id]?.length ?? -1
    },
    { key: v3DraftKey(lessonId, owner), stepId },
  )
}

test('OPS-052 entry matrix: all six G0-U1 lessons open the one V3 workspace; other lessons keep their own page', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'entry matrix runs once, on desktop')
  test.setTimeout(180_000)
  await page.setViewportSize({ width: 1440, height: 900 })

  // Old formal URLs still work, and each one lands on the same V3 shell.
  for (const id of G0_U1_GRID_IDS) {
    const response = await page.goto(`/learn/grid-lab/${id}`)
    expect(response?.status(), id).toBe(200)
    await expect(page).toHaveURL(new RegExp(`/studio/blockly/grid/${id}$`))
    await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
    await expect(page.getByTestId('grid-step-progress')).toContainText('第 1 /')
    await expect(page.getByTestId('lesson-blockly-workspace')).toBeVisible()
    // The old classroom is not stacked under the new one: one page system only.
    await expect(page.getByTestId('grid-lab-title-row')).toHaveCount(0)
  }

  // The catalog trial entry resolves to the same workspace (client navigation).
  await page.goto('/learn/catalog/G0-U1-L05')
  await expect(page.getByTestId('grid-trial-entry')).toBeVisible({ timeout: 15_000 })
  await page.getByTestId('grid-trial-entry').click()
  await expect(page).toHaveURL(/\/studio\/blockly\/grid\/G0-U1-L05$/)
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByTestId('grid-step-progress')).toContainText('第 1 /')

  // The studio route is fail-closed: unregistered lessons are not served there
  // (G0-U3-L04 and, since OPS-055, G0-U3-L06 are event lessons on event-v3)…
  for (const foreign of ['G0-U3-L04', 'G0-U3-L06', 'G0-U2-L01']) {
    const res = await page.goto(`/studio/blockly/grid/${foreign}`)
    expect(res?.status(), foreign).toBe(404)
  }
  // …and OPS-054: the G0-U3 grid lessons now open the same V3 studio; the old entry 308-redirects.
  const legacy = await page.goto('/learn/grid-lab/G0-U3-L01')
  expect(legacy?.status()).toBe(200)
  await expect(page).toHaveURL(/\/studio\/blockly\/grid\/G0-U3-L01$/)
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByTestId('grid-lab-title-row')).toHaveCount(0)
  await expect(page.getByTestId('grid-stage')).toBeVisible()
})

test('OPS-052 real Blockly editing on the V3 studio: connect, drag, delete, run and advance', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'real mouse drag runs once, on desktop')
  test.setTimeout(240_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/studio/blockly/grid/G0-U1-L01')
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByTestId('grid-step-progress')).toContainText('第 1 /')

  const canvasBlocks = page.locator('svg.blocklySvg .blocklyBlockCanvas .blocklyDraggable')
  const topStacks = page.locator('svg.blocklySvg .blocklyBlockCanvas > g')

  // Step 1 is the error lab: its starter is one loose move block, no start.
  await expect(canvasBlocks).toHaveCount(1)
  await expect(page.getByTestId('grid-block-0')).toContainText('向右走一格')

  // Run the starter as-is: the real engine judges the designed failure.
  await runAndExpect(page, 'error', '预想')

  // Adding "开始时" snaps it onto the headless stack: a real connection.
  await add(page, 'when_start')
  await expect(canvasBlocks).toHaveCount(2)
  await expect(topStacks).toHaveCount(1)
  await expect(page.getByTestId('grid-block-0')).toContainText('开始时')
  await expect(page.getByTestId('grid-block-1')).toContainText('向右走一格')
  await expect(page.getByTestId('grid-block-list')).not.toContainText('散块')

  // Real in-canvas drag of the whole stack: nothing is lost, still one stack.
  const stack = page.locator('svg.blocklySvg .blocklyBlockCanvas .blocklyDraggable.when_start')
  await stack.scrollIntoViewIfNeeded()
  const stackBox = await stack.boundingBox()
  expect(stackBox).not.toBeNull()
  await page.mouse.move(stackBox!.x + stackBox!.width / 2, stackBox!.y + 12)
  await page.mouse.down()
  await page.mouse.move(stackBox!.x + stackBox!.width / 2 + 60, stackBox!.y + 12 + 40, { steps: 10 })
  await page.mouse.up()
  await expect.poll(() => v3DraftProgramLength(page, 'G0-U1-L01', 'leave-treehouse')).toBe(2)
  await expect(topStacks).toHaveCount(1)

  // Real disconnect: pull the move block out of the stack.
  const moveBlock = page.locator('svg.blocklySvg .blocklyBlockCanvas .blocklyDraggable.move_right_cell')
  await moveBlock.scrollIntoViewIfNeeded()
  const moveBox = await moveBlock.boundingBox()
  expect(moveBox).not.toBeNull()
  await page.mouse.move(moveBox!.x + moveBox!.width / 2, moveBox!.y + moveBox!.height / 2)
  await page.mouse.down()
  await page.mouse.move(moveBox!.x + moveBox!.width / 2 + 140, moveBox!.y + moveBox!.height / 2 + 120, { steps: 12 })
  await page.mouse.up()
  await expect(topStacks).toHaveCount(2)
  await expect(page.getByTestId('grid-block-1')).toContainText('散块')
  await runAndExpect(page, 'error', '掉队')

  // Real delete: the loose block is selected on the canvas and deleted.
  await moveBlock.click()
  await codeClick(page, 'lesson-delete-selected')
  await expect(canvasBlocks).toHaveCount(1)
  await expect(page.getByTestId('grid-block-1')).toHaveCount(0)

  // Rebuild the fix and let the judge confirm it for real.
  await add(page, 'move_right_cell')
  await expect(topStacks).toHaveCount(1)
  await runAndExpect(page, 'success', '🎉')
  await next(page)
  await expect(page.getByTestId('grid-step-progress')).toContainText('第 2 /')
})

test('OPS-052 save, refresh and restore are owner-scoped: guest A’s draft never leaks to guest B', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'owner isolation runs once, on desktop')
  test.setTimeout(180_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  const KEY_B = v3DraftKey('G0-U1-L01', 'guest:00000000-0000-4000-8000-000000000004')
  const canvasBlocks = page.locator('svg.blocklySvg .blocklyBlockCanvas .blocklyDraggable')

  await page.goto('/studio/blockly/grid/G0-U1-L01')
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  const guestA = await currentGuest(page)
  const KEY_A = v3DraftKey('G0-U1-L01', guestA.owner)
  // Opening a lesson does not by itself write a draft.
  expect(await page.evaluate((key) => localStorage.getItem(key), KEY_A)).toBeNull()

  // Guest A really runs the error lab as-is, then fixes it, then the shell autosaves.
  // (The fix already passes; the V3 stage withholds “success” until the child has
  // seen the starter's real failure, so the starter run must come first.)
  await runAndExpect(page, 'error', '预想')
  await add(page, 'when_start')
  await waitForSaved(page)
  const savedA = await page.evaluate((key) => localStorage.getItem(key), KEY_A)
  expect(savedA).not.toBeNull()
  expect(await v3DraftProgramLength(page, 'G0-U1-L01', 'leave-treehouse')).toBe(2)

  // Refresh: the child's own work comes back, not the starter.
  await page.reload()
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  await expect(canvasBlocks).toHaveCount(2, { timeout: 30_000 })
  await expect(page.getByTestId('grid-block-1')).toContainText('向右走一格')

  // Guest B on the same browser: a fresh, empty classroom; A's key untouched.
  await page.context().addCookies([{ name: 'kc_guest_id', value: '00000000-0000-4000-8000-000000000004', url: new URL(page.url()).origin }])
  await page.reload()
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  await expect(canvasBlocks).toHaveCount(1, { timeout: 30_000 })
  await expect(page.getByTestId('grid-block-1')).toHaveCount(0)
  expect(await page.evaluate((key) => localStorage.getItem(key), KEY_B)).toBeNull()
  expect(await page.evaluate((key) => localStorage.getItem(key), KEY_A)).toBe(savedA)

  // B's own work writes only B's key.
  await runAndExpect(page, 'error', '预想')
  await waitForSaved(page)
  expect(await v3DraftProgramLength(page, 'G0-U1-L01', 'leave-treehouse', 'guest:00000000-0000-4000-8000-000000000004')).toBe(1)
  expect(await page.evaluate((key) => localStorage.getItem(key), KEY_A)).toBe(savedA)

  // Back to guest A (restore A's cookie; clearing would mint a new guest):
  // the original draft is still there.
  await page.context().addCookies([{ name: 'kc_guest_id', value: guestA.id, url: new URL(page.url()).origin }])
  await page.reload()
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  await expect(canvasBlocks).toHaveCount(2, { timeout: 30_000 })
  await expect(page.getByTestId('grid-step-progress')).toContainText('第 1 /')
})

test('OPS-052 three breakpoints: the six entries and a real L05 run work at 1440×900, 768×1024 and 375×812', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'explicit viewports run once, on desktop')
  test.setTimeout(300_000)
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)
  const viewports = [
    { name: 'desktop-1440x900', width: 1440, height: 900 },
    { name: 'tablet-768x1024', width: 768, height: 1024 },
    { name: 'phone-375x812', width: 375, height: 812 },
  ]

  for (const viewport of viewports) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height })

    // Every G0-U1 entry resolves to the same V3 workspace at this breakpoint.
    for (const id of G0_U1_GRID_IDS) {
      await page.goto(`/learn/grid-lab/${id}`)
      await expect(page).toHaveURL(new RegExp(`/studio/blockly/grid/${id}$`))
      await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
      await expect(page.getByTestId('grid-lab-title-row')).toHaveCount(0)
      await expect.poll(overflow, { timeout: 10_000 }).toBe(false)
    }

    // 《先开门再前进》 runs for real at this breakpoint (error lab judged).
    await page.goto('/learn/grid-lab/G0-U1-L05')
    await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
    await expect(page.getByTestId('grid-step-progress')).toContainText('第 1 /')

    const tabs = page.getByTestId('v3-mobiletabs')
    if (viewport.width < 1040) {
      await expect(tabs).toBeVisible()
      for (const pane of ['task', 'code', 'stage'] as const) {
        await page.getByTestId(`v3-pane-${pane}`).click()
        await expect(page.getByTestId(`v3-pane-${pane}`)).toHaveAttribute('aria-selected', 'true')
        await expect(page.getByTestId('ws-grid')).toHaveAttribute('data-pane', pane)
      }
    } else {
      // Desktop shows all three columns; the tab strip stays out of the way.
      await expect(tabs).toBeHidden()
      await expect(page.getByTestId('v3-mission')).toBeVisible()
      await expect(page.getByTestId('lesson-blockly-workspace')).toBeVisible()
      await expect(page.getByTestId('grid-stage')).toBeVisible()
    }
    await runAndExpect(page, 'error', '预想')
    await expect(page.getByTestId('grid-feedback')).toBeVisible()
    await expect.poll(overflow, { timeout: 10_000 }).toBe(false)
    await page.screenshot({ path: `${OPS052_EVIDENCE}/ops-052-${viewport.name}.png` })
  }
})

/**
 * OPS-052 review #7126618285: the old G0-U1 classroom wrote ownerless drafts
 * (`kids-grid-lesson-v1:<id>`). These tests seed that real legacy key and
 * prove the V3 import only reaches the owner whose claim is confirmed, keeps
 * the old key untouched, restores finished lessons, and never overwrites an
 * existing V3 draft.
 */
const LEGACY_L01_KEY = 'kids-grid-lesson-v1:G0-U1-L01'
const LEGACY_CLAIM_KEY = 'kc-lesson-draft-owner-v1'

async function switchGuestCookie(page: Page, guestId: string) {
  if (!page.url().startsWith('http')) await page.goto('/')
  await page.context().clearCookies()
  await page.context().addCookies([{ name: 'kc_guest_id', value: guestId, url: new URL(page.url()).origin }])
}

async function seedLegacy(page: Page, raw: string) {
  await page.evaluate(({ key, value }) => localStorage.setItem(key, value), { key: LEGACY_L01_KEY, value: raw })
}

const readKey = (page: Page, key: string) => page.evaluate((k) => localStorage.getItem(k), key)

test('OPS-052 legacy grid draft is owner-isolated: the first confirmed guest claims exclusively; the other guest gets nothing', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'legacy isolation runs once, on desktop')
  test.setTimeout(180_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  const A = 'guest:00000000-0000-4000-8000-000000000005'
  const B = 'guest:00000000-0000-4000-8000-000000000006'
  const canvasBlocks = page.locator('svg.blocklySvg .blocklyBlockCanvas .blocklyDraggable')
  const legacy = JSON.stringify({
    stepIndex: 1,
    passed: ['leave-treehouse'],
    observed: ['leave-treehouse'],
    programs: {
      'leave-treehouse': [{ type: 'when_start' }, { type: 'move_right_cell' }],
      'mushroom-house': [{ type: 'when_start' }, { type: 'move_right_cell' }],
    },
    savedAt: null,
  })
  const expectNothingOfA = async (owner: string) => {
    await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
    await expect(page.getByTestId('grid-notice')).toContainText('原草稿已原样保留', { timeout: 15_000 })
    await expect(page.getByTestId('grid-legacy-import')).toHaveCount(0)
    await expect(page.getByTestId('grid-step-progress')).toContainText('第 1 /')
    await expect(canvasBlocks).toHaveCount(1)
    expect(await readKey(page, v3DraftKey('G0-U1-L01', owner))).toBeNull()
    expect(await readKey(page, LEGACY_L01_KEY)).toBe(legacy)
  }

  // OPS-091 exclusive first claim: B is the first confirmed guest on a
  // browser holding an unclaimed old draft, so the async pre-claim stamps
  // B as the sole claimer and B is offered the import. Nothing is
  // auto-imported and the legacy key stays byte-identical.
  await switchGuestCookie(page, '00000000-0000-4000-8000-000000000006')
  await page.goto('/studio/blockly/grid/G0-U1-L01')
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  await seedLegacy(page, legacy)
  await page.reload()
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByTestId('grid-legacy-import')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByTestId('grid-step-progress')).toContainText('第 1 /')
  await expect(canvasBlocks).toHaveCount(1)
  expect(await readKey(page, LEGACY_CLAIM_KEY)).toBe(B)
  expect(await readKey(page, v3DraftKey('G0-U1-L01', B))).toBeNull()
  expect(await readKey(page, LEGACY_L01_KEY)).toBe(legacy)

  // A is not the claimer: only the "kept as-is" notice, no import, and
  // the stamp still names B.
  await switchGuestCookie(page, '00000000-0000-4000-8000-000000000005')
  await page.reload()
  await expectNothingOfA(A)
  expect(await readKey(page, LEGACY_CLAIM_KEY)).toBe(B)

  // The claimer imports; the other guest's namespace stays empty.
  await switchGuestCookie(page, '00000000-0000-4000-8000-000000000006')
  await page.reload()
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByTestId('grid-legacy-import')).toBeVisible({ timeout: 15_000 })
  await codeClick(page, 'grid-import-legacy')
  await expect(page.getByTestId('grid-notice')).toContainText('已导入旧课堂的草稿')
  await expect(page.getByTestId('grid-step-progress')).toContainText('第 2 /')
  await waitForSaved(page)
  expect(await readKey(page, v3DraftKey('G0-U1-L01', B))).not.toBeNull()
  expect(await readKey(page, v3DraftKey('G0-U1-L01', A))).toBeNull()
  expect(await readKey(page, LEGACY_L01_KEY)).toBe(legacy)
  expect(await readKey(page, LEGACY_CLAIM_KEY)).toBe(B)
})

test('OPS-052 a finished legacy lesson restores as finished, autosaves and stays finished after refresh', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'finished restore runs once, on desktop')
  test.setTimeout(180_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  const owner = 'guest:00000000-0000-4000-8000-000000000007'
  const program = [{ type: 'when_start' }, { type: 'move_right_cell' }, { type: 'move_right_cell' }]
  const legacy = JSON.stringify({
    stepIndex: 4,
    passed: ['leave-treehouse', 'mushroom-house', 'stop-before-river', 'fix-loose-block', 'my-start-card'],
    observed: ['leave-treehouse'],
    creative: { 'my-start-card': { goal: { x: 2, y: 0 } } },
    reflection: 0,
    programs: {
      'leave-treehouse': [{ type: 'when_start' }, { type: 'move_right_cell' }],
      'mushroom-house': [{ type: 'when_start' }, { type: 'move_right_cell' }, { type: 'move_right_cell' }, { type: 'move_right_cell' }],
      'stop-before-river': program,
      'fix-loose-block': [{ type: 'when_start' }, { type: 'move_right_cell' }, { type: 'move_right_cell' }, { type: 'move_right_cell' }],
      'my-start-card': program,
    },
    savedAt: null,
  })

  await switchGuestCookie(page, '00000000-0000-4000-8000-000000000007')
  await page.goto('/studio/blockly/grid/G0-U1-L01')
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  await seedLegacy(page, legacy)
  // Strict policy: a legitimate restore needs trusted, matching ownership
  // evidence (the old classroom's claim stamp for this very guest).
  await page.evaluate(({ key, value }) => localStorage.setItem(key, value), { key: LEGACY_CLAIM_KEY, value: owner })
  await page.reload()
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByTestId('grid-legacy-import-finished')).toBeVisible({ timeout: 15_000 })

  await codeClick(page, 'grid-import-legacy')
  await expect(page.getByTestId('grid-notice')).toContainText('已恢复旧课堂里完成的这节课')
  await expect(page.getByTestId('grid-lesson-finished')).toBeVisible()
  await expect(page.getByTestId('grid-reflection-option-0')).toHaveAttribute('data-chosen', 'true')
  await waitForSaved(page)
  const saved = await readKey(page, v3DraftKey('G0-U1-L01', owner))
  expect(saved).not.toBeNull()

  // Refresh: the restored lesson is still finished, with its reflection, and
  // no second import is offered because the V3 draft is no longer empty.
  await page.reload()
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByTestId('grid-lesson-finished')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByTestId('grid-reflection-option-0')).toHaveAttribute('data-chosen', 'true')
  await expect(page.getByTestId('grid-legacy-import')).toHaveCount(0)
  expect(await readKey(page, LEGACY_L01_KEY)).toBe(legacy)
})

test('OPS-052 an existing V3 draft is never overwritten or prompted over by a legacy draft', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'no-overwrite runs once, on desktop')
  test.setTimeout(180_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  const owner = 'guest:00000000-0000-4000-8000-000000000008'
  const canvasBlocks = page.locator('svg.blocklySvg .blocklyBlockCanvas .blocklyDraggable')

  await switchGuestCookie(page, '00000000-0000-4000-8000-000000000008')
  await page.goto('/studio/blockly/grid/G0-U1-L01')
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  await runAndExpect(page, 'error', '预想')
  await add(page, 'when_start')
  await waitForSaved(page)
  const savedV3 = await readKey(page, v3DraftKey('G0-U1-L01', owner))
  expect(savedV3).not.toBeNull()

  const legacy = JSON.stringify({
    stepIndex: 2,
    passed: ['leave-treehouse', 'mushroom-house'],
    observed: ['leave-treehouse'],
    programs: { 'stop-before-river': [{ type: 'when_start' }] },
    savedAt: null,
  })
  await seedLegacy(page, legacy)
  await page.reload()
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  await expect(canvasBlocks).toHaveCount(2)
  await expect(page.getByTestId('grid-step-progress')).toContainText('第 1 /')
  await expect(page.getByTestId('grid-legacy-import')).toHaveCount(0)
  await expect(page.getByTestId('grid-notice')).toHaveCount(0)
  expect(await readKey(page, v3DraftKey('G0-U1-L01', owner))).toBe(savedV3)
  expect(await readKey(page, LEGACY_L01_KEY)).toBe(legacy)
})

test('OPS-052 editing after the import prompt revokes it: the stale legacy draft never overwrites the new work, even after refresh', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'revoke-on-edit runs once, on desktop')
  test.setTimeout(180_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  const owner = 'guest:00000000-0000-4000-8000-000000000009'
  const canvasBlocks = page.locator('svg.blocklySvg .blocklyBlockCanvas .blocklyDraggable')
  const legacy = JSON.stringify({
    stepIndex: 2,
    passed: ['leave-treehouse', 'mushroom-house'],
    observed: ['leave-treehouse'],
    programs: { 'stop-before-river': [{ type: 'when_start' }] },
    savedAt: null,
  })

  await switchGuestCookie(page, '00000000-0000-4000-8000-000000000009')
  await page.goto('/studio/blockly/grid/G0-U1-L01')
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  await seedLegacy(page, legacy)
  await page.evaluate(({ key, value }) => localStorage.setItem(key, value), { key: LEGACY_CLAIM_KEY, value: owner })
  await page.reload()
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })

  // 1. The prompt is really shown first.
  await expect(page.getByTestId('grid-legacy-import')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByTestId('grid-import-legacy')).toBeVisible()

  // 2. A real edit on the canvas, autosaved.
  await add(page, 'when_start')
  await expect(canvasBlocks).toHaveCount(2)
  await waitForSaved(page)
  const savedV3 = await readKey(page, v3DraftKey('G0-U1-L01', owner))
  expect(savedV3).not.toBeNull()

  // 3. Trying to import now: the qualification was revoked by the edit, the
  //    button is gone and nothing can replay the cached old data.
  await expect(page.getByTestId('grid-legacy-import')).toHaveCount(0)
  await expect(page.getByTestId('grid-import-legacy')).toHaveCount(0)
  await expect(page.getByTestId('grid-step-progress')).toContainText('第 1 /')
  expect(await readKey(page, v3DraftKey('G0-U1-L01', owner))).toBe(savedV3)

  // 4. Refresh: still the new draft (2 blocks, step 1), no second prompt.
  await page.reload()
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  await expect(canvasBlocks).toHaveCount(2, { timeout: 15_000 })
  await expect(page.getByTestId('grid-step-progress')).toContainText('第 1 /')
  await expect(page.getByTestId('grid-legacy-import')).toHaveCount(0)
  expect(await readKey(page, v3DraftKey('G0-U1-L01', owner))).toBe(savedV3)
  expect(await readKey(page, LEGACY_L01_KEY)).toBe(legacy)
  expect(await readKey(page, LEGACY_CLAIM_KEY)).toBe(owner)
})

/**
 * OPS-053 batch 2 (G0-U2): the six event lessons run on the same V3 studio
 * under /studio/blockly/event/<id>. The per-lesson tests above prove each
 * lesson's pedagogy on the real multi-character engine; these prove the shared
 * migration contract: one entry system (old URLs 308 here, G0-U3 untouched),
 * real Blockly editing, owner-scoped save/restore, the three breakpoints and
 * the owner-isolated, read-only legacy event-draft import.
 */
const G0_U2_EVENT_IDS = ['G0-U2-L01', 'G0-U2-L02', 'G0-U2-L03', 'G0-U2-L04', 'G0-U2-L05', 'G0-U2-L06']
const OPS053_EVIDENCE = path.resolve(__dirname, '../../test-results/ops-053-evidence')
fs.mkdirSync(OPS053_EVIDENCE, { recursive: true })
const LEGACY_EVENT_L01_KEY = 'kids-event-lesson-v1:G0-U2-L01'

/** One character's program in one step, as persisted in the owner-scoped V3 envelope. */
async function v3EventProgramLength(page: Page, lessonId: string, stepId: string, actor: string, owner?: string) {
  owner ??= (await currentGuest(page)).owner
  return page.evaluate(
    ({ key, stepId: id, actor: who }) => {
      const raw = window.localStorage.getItem(key)
      if (!raw) return -1
      const parsed = JSON.parse(raw) as { script?: { programs?: Record<string, Record<string, unknown[]>> } }
      return parsed.script?.programs?.[id]?.[who]?.length ?? -1
    },
    { key: v3DraftKey(lessonId, owner), stepId, actor },
  )
}

async function seedLegacyEvent(page: Page, raw: string, claim?: string) {
  await page.evaluate(
    ({ key, value, claimKey, claimValue }) => {
      localStorage.setItem(key, value)
      if (claimValue) localStorage.setItem(claimKey, claimValue)
    },
    { key: LEGACY_EVENT_L01_KEY, value: raw, claimKey: LEGACY_CLAIM_KEY, claimValue: claim ?? '' },
  )
}

/** Watch the designed error of L01 step 1 for real (predict, then run the starter as-is). */
async function observeEventErrorLab(page: Page) {
  await stageClick(page, 'grid-predict-choice-0')
  await runAndExpect(page, 'error', '预想')
}

test('OPS-053 entry matrix: all six G0-U2 lessons open the one V3 workspace; old event-lab URLs 308 there; G0-U3-L04 opens the V3 event studio', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'entry matrix runs once, on desktop')
  test.setTimeout(180_000)
  await page.setViewportSize({ width: 1440, height: 900 })

  for (const id of G0_U2_EVENT_IDS) {
    // The old formal URL is a permanent redirect, not a second classroom.
    const response = await page.goto(`/learn/event-lab/${id}`)
    expect(response?.status(), id).toBe(200)
    expect(response?.request().redirectedFrom()?.url(), id).toMatch(new RegExp(`/learn/event-lab/${id}$`))
    await expect(page).toHaveURL(new RegExp(`/studio/blockly/event/${id}$`))
    await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
    await expect(page.getByTestId('event-slot')).toBeAttached()
    await expect(page.getByTestId('grid-step-progress')).toContainText('第 1 /')
    await expect(page.getByTestId('lesson-blockly-workspace')).toBeVisible()
    await expect(page.getByTestId('event-stage').first()).toBeVisible()
  }

  // The catalog trial entry resolves to the same workspace (client navigation).
  await page.goto('/learn/catalog/G0-U2-L03')
  await expect(page.getByTestId('event-trial-entry')).toBeVisible({ timeout: 15_000 })
  await page.getByTestId('event-trial-entry').click()
  await expect(page).toHaveURL(/\/studio\/blockly\/event\/G0-U2-L03$/)
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })

  // Fail-closed: unregistered lessons are not served on the event studio…
  for (const foreign of ['G0-U3-L01', 'G0-U1-L01']) {
    const res = await page.goto(`/studio/blockly/event/${foreign}`)
    expect(res?.status(), foreign).toBe(404)
  }
  // …and OPS-054: the G0-U3-L04 event+loop lesson now opens the V3 event studio (old entry 308s).
  const legacy = await page.goto('/learn/event-lab/G0-U3-L04')
  expect(legacy?.status()).toBe(200)
  await expect(page).toHaveURL(/\/studio\/blockly\/event\/G0-U3-L04$/)
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  await expect(page.locator('[data-grid-item="firefly-night"]').first()).toBeVisible()
})

test('OPS-053 real Blockly editing on the V3 event studio: build, drag, disconnect, delete, run and advance', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'real mouse drag runs once, on desktop')
  test.setTimeout(240_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/studio/blockly/event/G0-U2-L01')
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByTestId('grid-step-progress')).toContainText('第 1 /')

  const canvasBlocks = page.locator('svg.blocklySvg .blocklyBlockCanvas .blocklyDraggable')
  const topStacks = page.locator('svg.blocklySvg .blocklyBlockCanvas > g')

  // Step 1 is the error lab: the starter puts “开始时” under the actions.
  await expect(page.getByTestId('grid-block-0')).toContainText('睁开眼睛')
  await observeEventErrorLab(page)

  // Rebuild from an empty canvas with the real palette: a real connected stack.
  await clearAll(page)
  await expect(canvasBlocks).toHaveCount(0)
  await add(page, 'when_start')
  await add(page, 'wake_up')
  await add(page, 'say_hello')
  await expect(canvasBlocks).toHaveCount(3)
  await expect(topStacks).toHaveCount(1)
  await expect(page.getByTestId('grid-block-0')).toContainText('开始时')

  // Real in-canvas drag of the whole stack: nothing is lost, still one stack.
  const stack = page.locator('svg.blocklySvg .blocklyBlockCanvas .blocklyDraggable.when_start')
  await stack.scrollIntoViewIfNeeded()
  const stackBox = (await stack.boundingBox())!
  await page.mouse.move(stackBox.x + 30, stackBox.y + 12)
  await page.mouse.down()
  await page.mouse.move(stackBox.x + 90, stackBox.y + 52, { steps: 10 })
  await page.mouse.up()
  await expect.poll(() => v3EventProgramLength(page, 'G0-U2-L01', 'hello-above-start', 'fox')).toBe(3)
  await expect(topStacks).toHaveCount(1)

  // Real disconnect: pull “说早上好” out of the stack; the real engine judges it.
  const hello = page.locator('svg.blocklySvg .blocklyBlockCanvas .blocklyDraggable.say_hello')
  await hello.scrollIntoViewIfNeeded()
  const helloBox = (await hello.boundingBox())!
  await page.mouse.move(helloBox.x + 20, helloBox.y + helloBox.height / 2)
  await page.mouse.down()
  await page.mouse.move(helloBox.x + 180, helloBox.y + 140, { steps: 12 })
  await page.mouse.up()
  await expect(topStacks).toHaveCount(2)
  await runAndExpect(page, 'error')

  // Real delete of the selected loose block, then rebuild and pass for real.
  await hello.click()
  await codeClick(page, 'lesson-delete-selected')
  await expect(canvasBlocks).toHaveCount(2)
  await add(page, 'say_hello')
  await expect(topStacks).toHaveCount(1)
  await runAndExpect(page, 'success')
  await next(page)
  await expect(page.getByTestId('grid-step-progress')).toContainText('第 2 /')
})

test('OPS-053 save, refresh and restore are owner-scoped: guest A’s event draft never leaks to guest B', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'owner isolation runs once, on desktop')
  test.setTimeout(180_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  const KEY_B = v3DraftKey('G0-U2-L01', 'guest:00000000-0000-4000-8000-000000000010')

  await page.goto('/studio/blockly/event/G0-U2-L01')
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  const guestA = await currentGuest(page)
  const KEY_A = v3DraftKey('G0-U2-L01', guestA.owner)
  expect(await readKey(page, KEY_A)).toBeNull()

  await observeEventErrorLab(page)
  await clearAll(page)
  await add(page, 'when_start')
  await add(page, 'wake_up')
  await waitForSaved(page)
  const savedA = await readKey(page, KEY_A)
  expect(savedA).not.toBeNull()
  expect(await v3EventProgramLength(page, 'G0-U2-L01', 'hello-above-start', 'fox')).toBe(2)

  // Refresh: the child's own program comes back, not the starter.
  await page.reload()
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByTestId('grid-block-0')).toContainText('开始时', { timeout: 15_000 })
  await expect(page.getByTestId('grid-block-2')).toHaveCount(0)

  // Guest B on the same browser: the starter, no key of its own, A untouched.
  await page.context().addCookies([{ name: 'kc_guest_id', value: '00000000-0000-4000-8000-000000000010', url: new URL(page.url()).origin }])
  await page.reload()
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByTestId('grid-block-0')).toContainText('睁开眼睛', { timeout: 15_000 })
  expect(await readKey(page, KEY_B)).toBeNull()
  expect(await readKey(page, KEY_A)).toBe(savedA)

  // B's own work writes only B's key.
  await observeEventErrorLab(page)
  await waitForSaved(page)
  expect(await v3EventProgramLength(page, 'G0-U2-L01', 'hello-above-start', 'fox', 'guest:00000000-0000-4000-8000-000000000010')).toBe(3)
  expect(await readKey(page, KEY_A)).toBe(savedA)

  // Back to A (restore A's cookie; clearing would mint a new guest):
  // A's own program is still there.
  await page.context().addCookies([{ name: 'kc_guest_id', value: guestA.id, url: new URL(page.url()).origin }])
  await page.reload()
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByTestId('grid-block-0')).toContainText('开始时', { timeout: 15_000 })
  await expect(page.getByTestId('grid-block-2')).toHaveCount(0)
})

test('OPS-053 three breakpoints: the six entries and a real L01 run work at 1440×900, 768×1024 and 375×812', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'explicit viewports run once, on desktop')
  test.setTimeout(300_000)
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)
  const viewports = [
    { name: 'desktop-1440x900', width: 1440, height: 900 },
    { name: 'tablet-768x1024', width: 768, height: 1024 },
    { name: 'phone-375x812', width: 375, height: 812 },
  ]

  for (const viewport of viewports) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height })
    for (const id of G0_U2_EVENT_IDS) {
      await page.goto(`/learn/event-lab/${id}`)
      await expect(page).toHaveURL(new RegExp(`/studio/blockly/event/${id}$`))
      await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
      await expect.poll(overflow, { timeout: 10_000 }).toBe(false)
    }

    await page.goto('/studio/blockly/event/G0-U2-L01')
    await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
    await expect(page.getByTestId('grid-step-progress')).toContainText('第 1 /')
    const tabs = page.getByTestId('v3-mobiletabs')
    if (viewport.width < 1040) {
      await expect(tabs).toBeVisible()
      for (const pane of ['task', 'code', 'stage'] as const) {
        await page.getByTestId(`v3-pane-${pane}`).click()
        await expect(page.getByTestId(`v3-pane-${pane}`)).toHaveAttribute('aria-selected', 'true')
        await expect(page.getByTestId('ws-grid')).toHaveAttribute('data-pane', pane)
      }
    } else {
      await expect(tabs).toBeHidden()
      await expect(page.getByTestId('v3-mission')).toBeVisible()
      await expect(page.getByTestId('lesson-blockly-workspace')).toBeVisible()
      await expect(page.getByTestId('event-stage').first()).toBeVisible()
    }
    await observeEventErrorLab(page)
    await expect(page.getByTestId('grid-feedback')).toBeVisible()
    // Characters stay inside the stage at every breakpoint.
    const stageBox = (await page.getByTestId('event-stage').first().boundingBox())!
    for (const id of ['fox', 'rabbit']) {
      const box = (await page.getByTestId(`event-actor-${id}`).first().boundingBox())!
      expect(box.y + box.height, `${viewport.name} ${id}`).toBeLessThanOrEqual(stageBox.y + stageBox.height + 1)
    }
    await expect.poll(overflow, { timeout: 10_000 }).toBe(false)
    await page.screenshot({ path: `${OPS053_EVIDENCE}/ops-053-${viewport.name}.png` })
  }
})

/**
 * OPS-053: the old G0-U2 event classroom wrote ownerless drafts
 * (`kids-event-lesson-v1:<id>`). Since OPS-091 the first confirmed guest
 * claims exclusively (async pre-claim); the V3 import reaches only that
 * claimer, never changes the old key, restores a
 * finished lesson, never overwrites existing V3 work, and re-checks on click.
 */
const legacyEventDraft = JSON.stringify({
  stepIndex: 2,
  programs: {
    'wake-then-hello': { fox: [{ type: 'when_start' }, { type: 'wake_up' }, { type: 'say_hello' }] },
    'click-to-wake': { fox: [{ type: 'when_clicked' }, { type: 'wake_up' }, { type: 'say_hello' }] },
  },
  passed: ['wake-then-hello', 'click-to-wake'],
  observed: ['hello-above-start'],
  savedAt: null,
})

test('OPS-053 legacy event draft is owner-isolated: the first confirmed guest claims exclusively; the other guest gets nothing', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'legacy isolation runs once, on desktop')
  test.setTimeout(180_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  const A = 'guest:00000000-0000-4000-8000-000000000011'
  const B = 'guest:00000000-0000-4000-8000-000000000012'
  const expectNothing = async (owner: string) => {
    await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
    await expect(page.getByTestId('grid-notice')).toContainText('原草稿已原样保留', { timeout: 15_000 })
    await expect(page.getByTestId('grid-legacy-import')).toHaveCount(0)
    await expect(page.getByTestId('grid-step-progress')).toContainText('第 1 /')
    expect(await readKey(page, v3DraftKey('G0-U2-L01', owner))).toBeNull()
    expect(await readKey(page, LEGACY_EVENT_L01_KEY)).toBe(legacyEventDraft)
  }

  // OPS-091 exclusive first claim: B opens first on a browser holding an
  // unclaimed old draft, so the async pre-claim stamps B as sole claimer
  // and B is offered the import; nothing is auto-imported.
  await switchGuestCookie(page, '00000000-0000-4000-8000-000000000012')
  await page.goto('/studio/blockly/event/G0-U2-L01')
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  await seedLegacyEvent(page, legacyEventDraft)
  await page.reload()
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByTestId('grid-legacy-import')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByTestId('grid-step-progress')).toContainText('第 1 /')
  expect(await readKey(page, LEGACY_CLAIM_KEY)).toBe(B)
  expect(await readKey(page, v3DraftKey('G0-U2-L01', B))).toBeNull()
  expect(await readKey(page, LEGACY_EVENT_L01_KEY)).toBe(legacyEventDraft)

  // A is not the claimer: only the "kept as-is" notice, stamp still B.
  await switchGuestCookie(page, '00000000-0000-4000-8000-000000000011')
  await page.reload()
  await expectNothing(A)
  expect(await readKey(page, LEGACY_CLAIM_KEY)).toBe(B)

  // The claimer imports; the other guest's namespace stays empty.
  await switchGuestCookie(page, '00000000-0000-4000-8000-000000000012')
  await page.reload()
  await expect(page.getByTestId('grid-legacy-import')).toBeVisible({ timeout: 15_000 })
  await codeClick(page, 'grid-import-legacy')
  await expect(page.getByTestId('grid-notice')).toContainText('已导入旧课堂的草稿')
  await expect(page.getByTestId('grid-step-progress')).toContainText('第 3 /')
  await waitForSaved(page)
  expect(await v3EventProgramLength(page, 'G0-U2-L01', 'click-to-wake', 'fox', B)).toBe(3)
  expect(await readKey(page, v3DraftKey('G0-U2-L01', A))).toBeNull()
  expect(await readKey(page, LEGACY_EVENT_L01_KEY)).toBe(legacyEventDraft)
  expect(await readKey(page, LEGACY_CLAIM_KEY)).toBe(B)
})

test('OPS-053 the import click re-checks ownership: a claim that changed after the prompt imports nothing', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'click-time recheck runs once, on desktop')
  test.setTimeout(180_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  const owner = 'guest:00000000-0000-4000-8000-000000000013'
  await switchGuestCookie(page, '00000000-0000-4000-8000-000000000013')
  await page.goto('/studio/blockly/event/G0-U2-L01')
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  await seedLegacyEvent(page, legacyEventDraft, owner)
  await page.reload()
  await expect(page.getByTestId('grid-legacy-import')).toBeVisible({ timeout: 15_000 })

  // The device's claim moves to someone else while the prompt is on screen.
  await page.evaluate(({ key }) => localStorage.setItem(key, 'guest:someone-else'), { key: LEGACY_CLAIM_KEY })
  await codeClick(page, 'grid-import-legacy')
  await expect(page.getByTestId('grid-notice')).toContainText('无法再确认旧草稿属于当前账号')
  await expect(page.getByTestId('grid-legacy-import')).toHaveCount(0)
  await expect(page.getByTestId('grid-step-progress')).toContainText('第 1 /')
  expect(await readKey(page, v3DraftKey('G0-U2-L01', owner))).toBeNull()
  expect(await readKey(page, LEGACY_EVENT_L01_KEY)).toBe(legacyEventDraft)
})

test('OPS-053 a finished legacy event lesson restores as finished, keeps the creative pick, and stays finished after refresh', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'finished restore runs once, on desktop')
  test.setTimeout(180_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  const owner = 'guest:00000000-0000-4000-8000-000000000014'
  const card = [{ type: 'when_clicked' }, { type: 'wake_up' }, { type: 'say_hello' }]
  const legacy = JSON.stringify({
    stepIndex: 4,
    programs: {
      'hello-above-start': { fox: [{ type: 'when_start' }, { type: 'wake_up' }, { type: 'say_hello' }] },
      'wake-then-hello': { fox: [{ type: 'when_start' }, { type: 'wake_up' }, { type: 'say_hello' }] },
      'click-to-wake': { fox: card },
      'woke-too-early': { fox: card, rabbit: [] },
      'my-wake-card': { bird: card },
    },
    passed: ['hello-above-start', 'wake-then-hello', 'click-to-wake', 'woke-too-early', 'my-wake-card'],
    observed: ['hello-above-start'],
    creative: { 'my-wake-card': { target: 'bird' } },
    reflection: 0,
    savedAt: null,
  })

  await switchGuestCookie(page, '00000000-0000-4000-8000-000000000014')
  await page.goto('/studio/blockly/event/G0-U2-L01')
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  await seedLegacyEvent(page, legacy, owner)
  await page.reload()
  await expect(page.getByTestId('grid-legacy-import-finished')).toBeVisible({ timeout: 15_000 })
  await codeClick(page, 'grid-import-legacy')
  await expect(page.getByTestId('grid-notice')).toContainText('已恢复旧课堂里完成的这节课')
  await expect(page.getByTestId('grid-lesson-finished')).toBeVisible()
  await expect(page.getByTestId('grid-project-status')).toContainText('点小鸟才会醒')
  await waitForSaved(page)
  expect(await readKey(page, v3DraftKey('G0-U2-L01', owner))).not.toBeNull()

  // Refresh: still finished, the card replays for real (only the bird wakes), no second prompt.
  await page.reload()
  await expect(page.getByTestId('grid-lesson-finished')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByTestId('grid-legacy-import')).toHaveCount(0)
  await page.getByTestId('grid-project-play').click()
  const projectCard = page.getByTestId('grid-project-card')
  await expect(projectCard.getByTestId('event-actor-bird')).toHaveAttribute('data-awake', 'true', { timeout: 15_000 })
  await expect(projectCard.getByTestId('event-actor-fox')).toHaveAttribute('data-awake', 'false')
  expect(await readKey(page, LEGACY_EVENT_L01_KEY)).toBe(legacy)
})

test('OPS-053 an existing V3 event draft is never overwritten or prompted over by a legacy draft', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'no-overwrite runs once, on desktop')
  test.setTimeout(180_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  const owner = 'guest:00000000-0000-4000-8000-000000000015'
  await switchGuestCookie(page, '00000000-0000-4000-8000-000000000015')
  await page.goto('/studio/blockly/event/G0-U2-L01')
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  await observeEventErrorLab(page)
  await codeClick(page, 'lesson-clear-program')
  await add(page, 'when_start')
  await waitForSaved(page)
  const savedV3 = await readKey(page, v3DraftKey('G0-U2-L01', owner))
  expect(savedV3).not.toBeNull()

  await seedLegacyEvent(page, legacyEventDraft, owner)
  await page.reload()
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByTestId('grid-block-0')).toContainText('开始时', { timeout: 15_000 })
  await expect(page.getByTestId('grid-step-progress')).toContainText('第 1 /')
  await expect(page.getByTestId('grid-legacy-import')).toHaveCount(0)
  await expect(page.getByTestId('grid-notice')).toHaveCount(0)
  expect(await readKey(page, v3DraftKey('G0-U2-L01', owner))).toBe(savedV3)
  expect(await readKey(page, LEGACY_EVENT_L01_KEY)).toBe(legacyEventDraft)
})

test('OPS-053 editing after the import prompt revokes it: the stale legacy event draft never overwrites the new work', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'revoke-on-edit runs once, on desktop')
  test.setTimeout(180_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  const owner = 'guest:00000000-0000-4000-8000-000000000016'
  await switchGuestCookie(page, '00000000-0000-4000-8000-000000000016')
  await page.goto('/studio/blockly/event/G0-U2-L01')
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  await seedLegacyEvent(page, legacyEventDraft, owner)
  await page.reload()
  await expect(page.getByTestId('grid-legacy-import')).toBeVisible({ timeout: 15_000 })

  // A real edit on the canvas, autosaved: the import qualification is gone.
  await codeClick(page, 'lesson-clear-program')
  await add(page, 'when_start')
  await waitForSaved(page)
  const savedV3 = await readKey(page, v3DraftKey('G0-U2-L01', owner))
  expect(savedV3).not.toBeNull()
  await expect(page.getByTestId('grid-legacy-import')).toHaveCount(0)
  await expect(page.getByTestId('grid-import-legacy')).toHaveCount(0)
  await expect(page.getByTestId('grid-step-progress')).toContainText('第 1 /')

  await page.reload()
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByTestId('grid-block-0')).toContainText('开始时', { timeout: 15_000 })
  await expect(page.getByTestId('grid-legacy-import')).toHaveCount(0)
  expect(await readKey(page, v3DraftKey('G0-U2-L01', owner))).toBe(savedV3)
  expect(await readKey(page, LEGACY_EVENT_L01_KEY)).toBe(legacyEventDraft)
  expect(await readKey(page, LEGACY_CLAIM_KEY)).toBe(owner)
})

/**
 * OPS-054: the G0-U3 loop unit. L01/L02/L03/L05 run on the grid V3 studio,
 * L04 (event + loop) on the event V3 studio; every old entry 308s there.
 * OPS-055: L06 (rhythm show with a real Web Audio drum) is an event lesson too:
 * only the event studio serves it, its old event-lab entry 308s there, and both
 * grid entries stay 404.
 */
const G0_U3_GRID_IDS = ['G0-U3-L01', 'G0-U3-L02', 'G0-U3-L03', 'G0-U3-L05']
const OPS054_EVIDENCE = path.resolve(__dirname, '../../test-results/ops-054-evidence')
fs.mkdirSync(OPS054_EVIDENCE, { recursive: true })

test('OPS-054 entry matrix: G0-U3 grid lessons and L04 open the one V3 studio; old URLs 308 there; L06 only on the event studio', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'entry matrix runs once, on desktop')
  test.setTimeout(180_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  for (const id of G0_U3_GRID_IDS) {
    const response = await page.goto(`/learn/grid-lab/${id}`)
    expect(response?.status(), id).toBe(200)
    expect(response?.request().redirectedFrom()?.url(), id).toMatch(new RegExp(`/learn/grid-lab/${id}$`))
    await expect(page).toHaveURL(new RegExp(`/studio/blockly/grid/${id}$`))
    await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
    await expect(page.getByTestId('grid-step-progress')).toContainText('第 1 /')
    await expect(page.getByTestId('lesson-blockly-workspace')).toBeVisible()
    await expect(page.getByTestId('grid-stage')).toBeVisible()
    await expect(page.getByTestId('grid-lab-title-row')).toHaveCount(0)
  }
  const event = await page.goto('/learn/event-lab/G0-U3-L04')
  expect(event?.status()).toBe(200)
  await expect(page).toHaveURL(/\/studio\/blockly\/event\/G0-U3-L04$/)
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByTestId('event-slot')).toBeAttached()
  // OPS-055: the old L06 entry 308s to the event V3 studio as well.
  const l06 = await page.goto('/learn/event-lab/G0-U3-L06')
  expect(l06?.status()).toBe(200)
  expect(l06?.request().redirectedFrom()?.url()).toMatch(/\/learn\/event-lab\/G0-U3-L06$/)
  await expect(page).toHaveURL(/\/studio\/blockly\/event\/G0-U3-L06$/)
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByTestId('event-slot')).toBeAttached()

  // Fail-closed: each lesson is served by its own engine's studio only (L06 never by the grid one).
  for (const url of ['/studio/blockly/grid/G0-U3-L04', '/studio/blockly/event/G0-U3-L05', '/studio/blockly/grid/G0-U3-L06', '/learn/grid-lab/G0-U3-L06']) {
    const res = await page.goto(url)
    expect(res?.status(), url).toBe(404)
  }
  await page.goto('/learn/catalog/G0-U3-L06')
  await expect(page.getByTestId('catalog-lesson-maturity')).toHaveAttribute('data-level', '3')
})

test('OPS-054 three breakpoints: the G0-U3 entries and a real L01 run work at 1440×900, 768×1024 and 375×812', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'explicit viewports run once, on desktop')
  test.setTimeout(300_000)
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)
  const viewports = [
    { name: 'desktop-1440x900', width: 1440, height: 900 },
    { name: 'tablet-768x1024', width: 768, height: 1024 },
    { name: 'phone-375x812', width: 375, height: 812 },
  ]
  for (const viewport of viewports) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height })
    for (const url of [...G0_U3_GRID_IDS.map(id => `/studio/blockly/grid/${id}`), '/studio/blockly/event/G0-U3-L04']) {
      await page.goto(url)
      await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
      await expect.poll(overflow, { timeout: 10_000 }).toBe(false)
      if (url.endsWith('G0-U3-L04')) {
        await page.screenshot({ path: `${OPS054_EVIDENCE}/ops-054-${viewport.name}-L04.png` })
      }
    }

    await page.goto('/studio/blockly/grid/G0-U3-L01')
    await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
    const tabs = page.getByTestId('v3-mobiletabs')
    if (viewport.width < 1040) {
      await expect(tabs).toBeVisible()
      for (const pane of ['task', 'code', 'stage'] as const) {
        await page.getByTestId(`v3-pane-${pane}`).click()
        await expect(page.getByTestId('ws-grid')).toHaveAttribute('data-pane', pane)
      }
    } else {
      await expect(tabs).toBeHidden()
      await expect(page.getByTestId('v3-mission')).toBeVisible()
      await expect(page.getByTestId('lesson-blockly-workspace')).toBeVisible()
      await expect(page.getByTestId('grid-stage')).toBeVisible()
    }
    // The error-lab starter (only two pairs) runs on the real grid engine.
    await runAndExpect(page, 'error', '预想')
    await expect.poll(overflow, { timeout: 10_000 }).toBe(false)
    await page.screenshot({ path: `${OPS054_EVIDENCE}/ops-054-${viewport.name}-L01.png` })
  }
})

/**
 * OPS-054: the G0-U3 grid classroom also wrote ownerless drafts
 * (`kids-grid-lesson-v1:<id>`). Since OPS-091 the first confirmed guest
 * claims exclusively and is offered the import; the old key is never
 * changed; the other guest never sees the claimer's work.
 */
test('OPS-054 legacy G0-U3 grid draft is owner-isolated: the first confirmed guest claims exclusively and imports it', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'legacy isolation runs once, on desktop')
  test.setTimeout(180_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  const id = 'G0-U3-L01'
  const legacyKey = 'kids-grid-lesson-v1:' + id
  const A = 'guest:00000000-0000-4000-8000-000000000023'
  const B = 'guest:00000000-0000-4000-8000-000000000024'
  const legacy = JSON.stringify({
    stepIndex: 1,
    passed: ['two-pairs-only'],
    observed: ['two-pairs-only'],
    programs: { 'two-pairs-only': [{ type: 'when_start' }] },
    savedAt: null,
  })
  const expectNothing = async (owner: string) => {
    await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
    await expect(page.getByTestId('grid-notice')).toContainText('原草稿已原样保留', { timeout: 15_000 })
    await expect(page.getByTestId('grid-legacy-import')).toHaveCount(0)
    await expect(page.getByTestId('grid-step-progress')).toContainText('第 1 /')
    expect(await readKey(page, v3DraftKey(id, owner))).toBeNull()
    expect(await readKey(page, legacyKey)).toBe(legacy)
  }

  // OPS-091 exclusive first claim: B opens first, the async pre-claim
  // stamps B as sole claimer and B is offered the import; nothing is
  // auto-imported and the legacy key stays byte-identical.
  await switchGuestCookie(page, '00000000-0000-4000-8000-000000000024')
  await page.goto('/studio/blockly/grid/' + id)
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  await page.evaluate(({ key, value }) => localStorage.setItem(key, value), { key: legacyKey, value: legacy })
  await page.reload()
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByTestId('grid-legacy-import')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByTestId('grid-step-progress')).toContainText('第 1 /')
  expect(await readKey(page, LEGACY_CLAIM_KEY)).toBe(B)
  expect(await readKey(page, v3DraftKey(id, B))).toBeNull()
  expect(await readKey(page, legacyKey)).toBe(legacy)

  // A is not the claimer: only the "kept as-is" notice, stamp still B.
  await switchGuestCookie(page, '00000000-0000-4000-8000-000000000023')
  await page.reload()
  await expectNothing(A)
  expect(await readKey(page, LEGACY_CLAIM_KEY)).toBe(B)

  // The claimer imports; the other guest's namespace stays empty.
  await switchGuestCookie(page, '00000000-0000-4000-8000-000000000024')
  await page.reload()
  await expect(page.getByTestId('grid-legacy-import')).toBeVisible({ timeout: 15_000 })
  await codeClick(page, 'grid-import-legacy')
  await expect(page.getByTestId('grid-notice')).toContainText('已导入旧课堂的草稿')
  await expect(page.getByTestId('grid-step-progress')).toContainText('第 2 /')
  await waitForSaved(page)
  expect(await readKey(page, v3DraftKey(id, B))).not.toBeNull()
  expect(await readKey(page, v3DraftKey(id, A))).toBeNull()
  expect(await readKey(page, legacyKey)).toBe(legacy)
  expect(await readKey(page, LEGACY_CLAIM_KEY)).toBe(B)

  // Refresh restores B's imported progress from the V3 draft, not the legacy key.
  await page.reload()
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByTestId('grid-step-progress')).toContainText('第 2 /')
  await expect(page.getByTestId('grid-legacy-import')).toHaveCount(0)
})
