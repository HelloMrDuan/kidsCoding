import { expect, test, type Page } from '@playwright/test'
import { expectUnifiedCompletion } from './_fixtures/unified-completion'

const route = '/learn/story-lab/G1-U1-L01/golden'
// OPS-091: owner segment is guest%3A<uuid>; locate the draft by suffix.
const draftKeySuffix = ':kidscoding-draft:G1-U1-L01'

async function moveStoryBlock(page: Page, touch: boolean) {
  const editor = page.locator('svg.blocklySvg')
  const path = editor.locator('.blocklyBlockCanvas .blocklyDraggable.move_right > .blocklyPath').first()
  const before = editor.locator('.blocklyBlockCanvas .blocklyDraggable.say_line > .blocklyPath').first()
  const scroll = () => editor.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }))
  await scroll()
  const from = (await path.boundingBox())!
  const previous = (await before.boundingBox())!
  const offset = { x: from.x - previous.x, y: from.y - previous.y }
  const point = (box: { x: number; y: number }) => ({ x: box.x + 22, y: box.y + 22 })
  const client = touch ? await page.context().newCDPSession(page) : undefined
  const drag = async (start: ReturnType<typeof point>, end: ReturnType<typeof point>) => {
    if (!client) {
      await page.mouse.move(start.x, start.y)
      await page.mouse.down()
      await page.mouse.move(end.x, end.y, { steps: 12 })
      await page.mouse.up()
      return
    }
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] })
    for (let step = 1; step <= 12; step++) {
      const xy = { x: start.x + (end.x - start.x) * step / 12, y: start.y + (end.y - start.y) * step / 12 }
      await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [xy] })
    }
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  }
  const stacks = editor.locator('.blocklyBlockCanvas > g.blocklyDraggable')
  await drag(point(from), point({ x: from.x + 40, y: from.y + 25 }))
  await expect(stacks).toHaveCount(2)
  await scroll()
  const tail = (await before.boundingBox())!
  await drag(point((await path.boundingBox())!), point({ x: tail.x + offset.x, y: tail.y + offset.y }))
  await expect(stacks).toHaveCount(1)
  await client?.detach()
}

async function addStoryBlock(page: Page, type: string) {
  const tools = page.getByTestId('golden-block-tools')
  if (!await tools.evaluate(el => el.parentElement?.hasAttribute('open'))) await tools.click()
  await page.getByTestId('lesson-add-' + type).click()
}

/** V3 G1 folds the guide, block list and reflection into the G0-style
 *  auxiliary collapse; open it before touching those controls. */
// Below 1040px the <details> lives in the code pane, which is display:none
// while the task pane is active: switch to the code pane to open it, and the
// caller switches back after touching the controls inside — instead of
// clicking a hidden <summary> (70s timeout on tablet/mobile). Returns
// whether the pane was switched, so the caller knows to switch back. At
// desktop widths the summary is visible and this is a no-op.
async function openEditorGuide(page: Page): Promise<boolean> {
  const details = page.locator('details.kc-v3-editor-details')
  if ((await details.count()) === 0) return false
  const summary = details.locator('summary')
  const codeTab = page.getByTestId('golden-story-pane-code')
  const switched = !(await summary.isVisible()) && (await codeTab.isVisible())
  if (switched) await codeTab.click()
  if (!await details.evaluate(el => (el as HTMLDetailsElement).open)) {
    await summary.click()
  }
  return switched
}

// OPS-078: completing a step that asks the child to predict is gated on a
// picked prediction — open the V3 editor guide first (the choices live
// inside its closed <details>), then pick the first choice when the step
// shows one. The program assertions themselves are unchanged.
async function pickPredictionIfShown(page: Page) {
  const switched = await openEditorGuide(page)
  const choice = page.getByTestId('g1-u1-l01-predict-choice-0')
  if (await choice.isVisible()) await choice.click()
  if (switched) await page.getByTestId('golden-story-pane-task').click()
}

for (const [width, height] of [[1440, 900], [1366, 768], [768, 1024], [375, 812]]) {
  test(`G1-U1-L01 Golden keeps one editor at ${width}×${height}`, async ({ browser }) => {
    test.setTimeout(70_000)
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: width <= 768 })
    try {
      const page = await context.newPage()
      await page.goto(route)
      const stage = page.getByTestId('g1-u1-l01-stage')
      const editor = page.locator('svg.blocklySvg')
      await expect(editor).toBeVisible()
      const mounted = await editor.elementHandle()
      const before = (await editor.boundingBox())!
      if (width >= 1200) {
        await expect(stage).toBeVisible()
        await page.getByRole('button', { name: '收起任务' }).click()
        await expect.poll(async () => (await editor.boundingBox())!.width).toBeGreaterThan(before.width + 180)
        // The step card lives in the mission column, so restore it before
        // the lesson flow continues.
        await page.getByRole('button', { name: '展开任务' }).click()
      } else if (width === 375) {
        await page.getByTestId('golden-story-pane-stage').tap()
        await expect(stage).toBeVisible()
        await expect(editor).toBeHidden()
        await page.getByTestId('golden-story-pane-code').tap()
      }
      expect(await editor.evaluate((current, original) => current.isSameNode(original), mounted)).toBe(true)
      // V3 pane mode: the step card (and its 完成这一关 button) lives in the
      // 任务 pane below 1040px, so open it first and come back to 编程.
      if (width <= 768) await page.getByTestId('golden-story-pane-task').tap()
      await pickPredictionIfShown(page)
      await page.getByTestId('g1-u1-l01-complete-step').click()
      await pickPredictionIfShown(page)
      await page.getByTestId('g1-u1-l01-complete-step').click()
      if (width <= 768) await page.getByTestId('golden-story-pane-code').tap()
      await addStoryBlock(page, 'say_line')
      await addStoryBlock(page, 'move_right')
      await moveStoryBlock(page, width <= 768)
      const lesson = page.getByTestId('golden-story')
      const save = lesson.getByRole('button', { name: '保存', exact: true })
      await expect.poll(() => page.evaluate(suffix => {
        const key = Object.keys(localStorage).find(item => item.startsWith('kids-lesson-owner-v1:') && item.endsWith(suffix))
        const program = JSON.parse((key ? localStorage.getItem(key) : null) ?? '{}').script?.programs?.['build-opening']
        return program?.filter((block: { disconnected?: boolean }) => !block.disconnected)
          .map((block: { type: string }) => block.type) ?? []
      }, draftKeySuffix)).toEqual(['when_start', 'say_line', 'move_right'])
      if (width <= 768) {
        // V3 pane mode: the stage pane (and its ws-run-toggle) is hidden
        // while 编程 is selected, so the slot's own 运行 button is the
        // reachable entry; it runs through the same shell and reveals the
        // stage pane (data-pane="stage").
        await lesson.getByRole('button', { name: '运行', exact: true }).tap()
        await expect(lesson).toHaveAttribute('data-pane', 'stage')
      } else {
        await page.getByTestId('ws-run-toggle').click()
      }
      await expect(page.getByTestId('g1-u1-l01-fox')).toHaveAttribute('data-position', '100')
      await expect(page.getByTestId('g1-u1-l01-rabbit')).toHaveAttribute('data-position', '0')
      await expect(page.getByTestId('ws-feedback-conclusion')).toContainText('结论：已完成')
      await save.click()
      await expect(lesson.getByRole('status').first()).toHaveText('已保存到本机')
      await page.reload()
      await expect(page.getByTestId('g1-u1-l01-step-title')).toContainText('第 3 关')
      await expect(editor.locator('.blocklyBlockCanvas .blocklyDraggable.say_line')).toHaveCount(1)
      if (process.env.KC_STORY_GOLDEN_EVIDENCE_DIR) {
        await page.screenshot({ path: `${process.env.KC_STORY_GOLDEN_EVIDENCE_DIR}/${width}x${height}.png` })
      }
    } finally {
      await context.close()
    }
  })
}

test('G1-U1-L01 Golden verifies wrong program, an independently edited encore and recovery', async ({ page }) => {
  test.setTimeout(120_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/learn/catalog/G1-U1-L01')
  await page.getByTestId('story-trial-entry').click()
  await expect(page).toHaveURL(new RegExp(route + '$'))
  const run = () => page.getByTestId('ws-run-toggle').click()
  const verdict = page.getByTestId('ws-feedback-conclusion')
  const goTo = (id: string) => page.getByTestId('g1-u1-l01-goto-' + id).click()
  await goTo('review')
  await page.getByTestId('g1-u1-l01-complete-step').click()
  await expect(page.getByTestId('g1-u1-l01-notice')).toContainText('还要完成')

  await goTo('error-lab')
  await run()
  await expect(verdict).toContainText('只有移动没有对白')
  const taskPanel = page.getByTestId('ws-task-panel')
  for (const stage of [1, 2, 3]) await taskPanel.getByTestId('ws-hint-reveal-' + stage).click()
  await expect(taskPanel).toContainText('检查对白积木是否接在事件之后')

  for (const step of ['build-opening', 'run-verify', 'error-lab']) {
    await goTo(step)
    const tools = page.getByTestId('golden-block-tools')
    if (!await tools.evaluate(el => el.parentElement?.hasAttribute('open'))) await tools.click()
    await page.getByTestId('lesson-clear-program').click()
    for (const block of ['when_start', 'say_line', 'move_right']) await addStoryBlock(page, block)
    await run()
    await expect(verdict).toContainText('结论：已完成')
  }

  await goTo('creative-encore')
  await run()
  await expect(verdict).toContainText('请在狐狸移动之后')
  await addStoryBlock(page, 'switch_character')
  await addStoryBlock(page, 'say_line')
  await openEditorGuide(page)
  await page.getByTestId('g1-u1-l01-block-line-4').selectOption('ready')
  await run()
  await expect(verdict).toContainText('拓展也做到了')
  await expect(page.getByTestId('g1-u1-l01-rabbit')).toHaveAttribute('data-speaking', 'true')
  await goTo('review')
  await openEditorGuide(page)
  await page.getByTestId('g1-u1-l01-reflection-option-0').click()
  await page.getByTestId('g1-u1-l01-complete-step').click()
  await expect(page.getByTestId('golden-story-badge')).toBeVisible()
  // OPS-082: G1 Story 正式完成已登记统一进度。
  await expectUnifiedCompletion(page, 'G1-U1-L01')
  await page.getByTestId('golden-story').getByRole('button', { name: '保存', exact: true }).click()
  await expect.poll(() => page.evaluate(suffix => { const key = Object.keys(localStorage).find(item => item.startsWith('kids-lesson-owner-v1:') && item.endsWith(suffix)); return JSON.parse((key ? localStorage.getItem(key) : null) ?? '{}').script?.finished ?? false }, draftKeySuffix)).toBe(true)
  await page.reload()
  await expect(page.getByTestId('golden-story-badge')).toBeVisible()
  // The classic and Golden routes share the same owned story, even on one device.
  await page.goto('/learn/story-lab/G1-U1-L01')
  await expect(page.getByText(/给狐狸一个开场：7 关全部真的跑通了/)).toBeVisible()
  // OPS-091: copy the owned draft into the legacy key AND stamp it as
  // claimed by this guest (the state a real first claimant leaves), then
  // switch to a different valid guest identity. The new guest must neither
  // read the scoped draft nor adopt the claimed legacy copy.
  const firstOwner = await page.evaluate(async (suffix) => {
    const key = Object.keys(localStorage).find(item => item.startsWith('kids-lesson-owner-v1:') && item.endsWith(suffix))!
    localStorage.setItem('kidscoding-draft:G1-U1-L01', localStorage.getItem(key)!)
    const owner = (await (await fetch('/api/lesson-draft-owner', { cache: 'no-store' })).json()).owner as string
    localStorage.setItem('kc-lesson-draft-owner-v1', owner)
    return owner
  }, draftKeySuffix)
  expect(firstOwner).toMatch(/^guest:/)
  const origin = new URL(page.url()).origin
  await page.context().addCookies([{ name: 'kc_guest_id', value: '22222222-2222-4222-8222-222222222222', url: origin }])
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(page.getByText(/当前账号无法确认，课堂草稿已锁定/)).toBeVisible()
  await expect(page.locator('svg.blocklySvg')).toHaveCount(0)
  await page.reload()
  await expect(page.getByTestId('g1-u1-l01-step-title')).toContainText('第 1 关')
  await page.goto(route)
  await expect(page.getByTestId('g1-u1-l01-step-title')).toContainText('第 1 关')
  await expect(page.getByTestId('golden-story-badge')).toHaveCount(0)
  // Back to the first guest: restore its cookie (clearing would mint a
  // brand-new guest who must not see the claimed draft).
  await page.context().addCookies([{ name: 'kc_guest_id', value: firstOwner.slice('guest:'.length), url: origin }])
  await page.reload()
  await expect(page.getByTestId('golden-story-badge')).toBeVisible()

})
