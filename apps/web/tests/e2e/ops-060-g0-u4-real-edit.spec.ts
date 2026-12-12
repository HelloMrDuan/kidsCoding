import { expect, test, type Page } from '@playwright/test'
import { showLessonPane } from './lesson-pane-helpers'

/**
 * OPS-060 / RELEASE-105 G0-U4 acceptance.
 *
 * Every lesson is opened through the real V3 studio and played as the child
 * sees it: the preset error program really fails, the child rebuilds it with
 * the palette (or edits the repeat parameter), the grid engine judges the new
 * program, the work is saved, the page is reloaded and the rebuilt program is
 * run again. No answer program is seeded through storage, and no screenshot
 * or HTTP response stands in for a run.
 */

const route = (id: string) => '/studio/blockly/grid/' + id
const draftKeySuffix = (id: string) => ':kidscoding-draft:' + id
const evidence = process.env.KC_G0U4_EVIDENCE_DIR

async function open(page: Page, id: string) {
  await page.goto(route(id))
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  await showLessonPane(page, 'task')
  await expect(page.getByTestId('grid-step-title')).toBeVisible()
}

async function openTools(page: Page) {
  await showLessonPane(page, 'code')
  await page.getByTestId('lesson-blockly-workspace').first().waitFor({ state: 'attached', timeout: 30_000 })
  const tools = page.getByTestId('golden-block-tools')
  if ((await tools.count()) === 0) return
  if (!(await tools.evaluate(el => el.parentElement?.hasAttribute('open')))) await tools.click()
}

async function closeTools(page: Page) {
  const tools = page.getByTestId('golden-block-tools')
  if ((await tools.count()) === 0) return
  if (await tools.evaluate(el => el.parentElement?.hasAttribute('open'))) await tools.click()
}

async function add(page: Page, type: string, times = 1) {
  await openTools(page)
  for (let i = 0; i < times; i += 1) await page.getByTestId(`lesson-add-${type}`).click()
}

async function clear(page: Page) {
  await openTools(page)
  await page.getByTestId('lesson-clear-program').click()
}

async function run(page: Page) {
  await showLessonPane(page, 'stage')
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

async function runAndExpect(page: Page, tone: 'success' | 'error', text?: string) {
  await run(page)
  const feedback = page.getByTestId('grid-feedback')
  await expect(feedback).toHaveAttribute('data-tone', tone, { timeout: 25_000 })
  // The step's real diagnosis is the shell's learning-feedback region; the
  // stage card at the error lab shows the expected/actual comparison.
  if (text) await expect(page.getByTestId('ws-feedback')).toContainText(text, { timeout: 15_000 })
}

async function next(page: Page) {
  await showLessonPane(page, 'task')
  await page.getByTestId('grid-complete-step').click()
}

async function waitForDraft(page: Page) {
  await expect(page.getByTestId('studio-save-chip')).toContainText('已保存到本机', { timeout: 15_000 })
}

async function readProgram(page: Page, id: string, stepId: string) {
  return page.evaluate(({ key: suffix, stepId }) => {
    const key = Object.keys(localStorage).find(
      (item) => item.startsWith('kids-lesson-owner-v1:') && item.endsWith(suffix),
    )
    const draft = JSON.parse((key ? localStorage.getItem(key) : null) ?? '{}')
    return draft.script?.programs?.[stepId]?.map((item: { type: string }) => item.type)
  }, { key: draftKeySuffix(id), stepId })
}

async function flyoutDrag(page: Page, type: string, target: { x: number; y: number }) {
  const block = page.locator(`svg.blocklyFlyout .blocklyDraggable.${type} > .blocklyPath`).first()
  await expect(block).toBeVisible()
  const box = (await block.boundingBox())!
  await page.mouse.move(box.x + 22, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(target.x, target.y, { steps: 14 })
  await page.mouse.move(target.x + 1, target.y + 1, { steps: 3 })
  await page.waitForTimeout(200)
  await page.mouse.up()
  await page.waitForTimeout(300)
}

/** L04's real condition lesson: drag both actions into the C-shaped branches. */
async function buildGapRoute(page: Page) {
  await clear(page)
  await add(page, 'when_start')
  await add(page, 'if_else')
  const ifBlock = page.locator('.blocklyDraggable.if_else').first()
  const ifBox = (await ifBlock.boundingBox())!
  const labelBox = async (text: string) => {
    const box = await ifBlock.locator('.blocklyLabelField text', { hasText: text }).first().boundingBox()
    return box!
  }
  await page.getByTestId('v3-categories').getByRole('button', { name: '移动' }).click()
  const then = await labelBox('就')
  // Drop point is the dragged block's tab, not the branch area: the mouse
  // ends where the block's previous connection meets the branch input's
  // notch. (ifBox.x + 100, label.y + 34) drops the block free on top of
  // the if block (then/else stay empty, the stray block fails the run as
  // disconnected); (ifBox.x + 60, label.y + 20) really connects.
  await flyoutDrag(page, 'move_forward', { x: ifBox.x + 60, y: then.y + 20 })
  const otherwise = await labelBox('否则')
  await flyoutDrag(page, 'jump_forward', { x: ifBox.x + 60, y: otherwise.y + 20 })
  await add(page, 'move_forward')
}

const stage = (page: Page) => page.getByTestId('grid-stage')

/** The main workspace's current zoom scale (the flyout has no scale transform). */
async function workspaceScale(page: Page) {
  return page.evaluate(() => {
    const canvas = document.querySelector('svg.blocklySvg .blocklyBlockCanvas')
    const m = (canvas?.getAttribute('transform') || '').match(/scale\(([0-9.]+)\)/)
    return m ? Number(m[1]) : -1
  })
}

/** True once the workspace scale exceeds `before` within `timeoutMs`. */
async function scaleGrew(page: Page, before: number, timeoutMs: number) {
  const started = Date.now()
  while (Date.now() - started < timeoutMs) {
    if ((await workspaceScale(page)) > before) return true
    await page.waitForTimeout(100)
  }
  return false
}

/**
 * Click Blockly's zoom-in button and confirm the scale really moved.
 * The click point is computed from the zoom sprite's live geometry, but the
 * toolbox expansion resizes the workspace and under CI load the control can
 * still be settling when the first point is read, so a click at a stale
 * point lands on bare canvas and silently does nothing (CI: L02/L05 stayed
 * at 0.9 for the whole 5s poll). Wait for the point to stop moving, then
 * retry the click with a freshly computed point (bounded, 3 attempts).
 * The assertion itself is unchanged: the scale must really increase, and a
 * genuinely broken zoom still fails after all attempts.
 */
async function clickZoomIn(page: Page, before: number) {
  for (let stable = 0; stable < 5; stable++) {
    const a = await zoomButtonPoint(page, 'blocklyZoomIn')
    await page.waitForTimeout(200)
    const b = await zoomButtonPoint(page, 'blocklyZoomIn')
    if (a && b && Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1) break
  }
  for (let attempt = 0; attempt < 3; attempt++) {
    const point = await zoomButtonPoint(page, 'blocklyZoomIn')
    expect(point).toBeTruthy()
    await page.mouse.click(point!.x, point!.y)
    if (await scaleGrew(page, before, 2000)) return
  }
}

/** Screen center of a zoom widget button's visible 32x32 sprite cell. */
async function zoomButtonPoint(page: Page, cls: string) {
  return page.evaluate((clsName) => {
    const g = document.querySelector(`.blocklyZoom.${clsName}`) as SVGGraphicsElement | null
    const img = g?.querySelector('image')
    const clipAttr = img?.getAttribute('clip-path')
    const clipId = clipAttr ? (clipAttr.match(/#([^)]+)/) || [])[1] : null
    const rect = clipId ? document.getElementById(clipId)?.querySelector('rect') : null
    const ctm = g?.getScreenCTM()
    if (!rect || !ctm) return null
    const x = Number(rect.getAttribute('x') || 0)
    const y = Number(rect.getAttribute('y') || 0)
    const w = Number(rect.getAttribute('width'))
    const h = Number(rect.getAttribute('height'))
    return {
      x: ctm.a * (x + w / 2) + ctm.c * (y + h / 2) + ctm.e,
      y: ctm.b * (x + w / 2) + ctm.d * (y + h / 2) + ctm.f,
    }
  }, cls)
}

async function workspaceBlockCount(page: Page) {
  return page.locator('svg.blocklySvg .blocklyBlockCanvas .blocklyDraggable').count()
}

async function expectStage(page: Page, attrs: Record<string, string>) {
  for (const [name, value] of Object.entries(attrs)) {
    await expect(stage(page)).toHaveAttribute('data-' + name, value)
  }
}

type Lesson = {
  id: string
  title: string
  errorText: string
  guidedTitle: string
  guidedStepId: string
  rebuild: (page: Page) => Promise<void>
  guidedBuild: (page: Page) => Promise<void>
  assertPassed: (page: Page) => Promise<void>
  assertGuided: (page: Page) => Promise<void>
}

const pineconeRebuild = async (page: Page) => {
  await clear(page)
  await add(page, 'when_start')
  await add(page, 'move_forward')
  await add(page, 'pick_pinecone')
  await add(page, 'move_forward', 2)
  await add(page, 'pick_pinecone')
  await add(page, 'move_forward', 2)
  await add(page, 'pick_pinecone')
  await add(page, 'move_forward')
}

const lessons: Lesson[] = [
  {
    id: 'G0-U4-L01',
    title: '遇到河流怎么办',
    errorText: '木桥还立着',
    guidedTitle: '先拉开关，再过桥',
    guidedStepId: 'pull-and-cross',
    rebuild: async (page) => {
      await clear(page)
      await add(page, 'when_start')
      await add(page, 'move_forward')
      await add(page, 'pull_lever')
      await add(page, 'move_forward', 3)
    },
    guidedBuild: async (page) => {
      await add(page, 'when_start')
      await add(page, 'move_forward')
      await add(page, 'pull_lever')
      await add(page, 'move_forward', 2)
    },
    assertPassed: async (page) => expectStage(page, { 'fox-cell': '4,0', 'bridge-open': 'true' }),
    assertGuided: async (page) => expectStage(page, { 'fox-cell': '3,0', 'bridge-open': 'true' }),
  },
  {
    id: 'G0-U4-L02',
    title: '收集三颗松果',
    errorText: '松果还没捡够',
    guidedTitle: '先学捡一颗',
    guidedStepId: 'one-pinecone',
    rebuild: pineconeRebuild,
    guidedBuild: async (page) => {
      await add(page, 'when_start')
      await add(page, 'move_forward')
      await add(page, 'pick_pinecone')
      await add(page, 'move_forward')
    },
    assertPassed: async (page) => expectStage(page, { 'fox-cell': '6,0', pinecones: '3' }),
    assertGuided: async (page) => expectStage(page, { 'fox-cell': '2,0', pinecones: '1' }),
  },
  {
    id: 'G0-U4-L03',
    title: '红绿灯过马路',
    errorText: '红灯亮着',
    guidedTitle: '先按按钮，等绿灯',
    guidedStepId: 'press-and-cross',
    rebuild: async (page) => {
      await clear(page)
      await add(page, 'when_start')
      await add(page, 'move_forward')
      await add(page, 'press_signal')
      await add(page, 'move_forward', 3)
    },
    guidedBuild: async (page) => {
      await add(page, 'when_start')
      await add(page, 'move_forward')
      await add(page, 'press_signal')
      await add(page, 'move_forward', 2)
    },
    assertPassed: async (page) => expectStage(page, { 'fox-cell': '4,0', signal: 'green' }),
    assertGuided: async (page) => expectStage(page, { 'fox-cell': '3,0', signal: 'green' }),
  },
  {
    id: 'G0-U4-L04',
    title: '迷宫找错路线',
    errorText: '水坑',
    guidedTitle: '先看，再走或跳',
    guidedStepId: 'choose-walk-or-jump',
    rebuild: buildGapRoute,
    guidedBuild: buildGapRoute,
    assertPassed: async (page) => expectStage(page, { 'fox-cell': '3,0' }),
    assertGuided: async (page) => expectStage(page, { 'fox-cell': '3,0' }),
  },
  {
    id: 'G0-U4-L05',
    title: '救援落单小鸟',
    errorText: '门还关着',
    guidedTitle: '先拿钥匙，再开门',
    guidedStepId: 'key-then-door',
    rebuild: async (page) => {
      await clear(page)
      await add(page, 'when_start')
      await add(page, 'move_forward')
      await add(page, 'pick_key')
      await add(page, 'move_forward')
      await add(page, 'open_door')
      await add(page, 'move_forward', 2)
    },
    guidedBuild: async (page) => {
      await add(page, 'when_start')
      await add(page, 'move_forward')
      await add(page, 'pick_key')
      await add(page, 'move_forward')
      await add(page, 'open_door')
      await add(page, 'move_forward', 2)
    },
    assertPassed: async (page) => expectStage(page, { 'fox-cell': '4,0' }),
    assertGuided: async (page) => {
      await expectStage(page, { 'fox-cell': '4,0' })
      await expect(page.locator('[data-grid-item="door"]')).toHaveAttribute('data-open', 'true')
    },
  },
  {
    id: 'G0-U4-L06',
    title: '制作森林毕业冒险',
    errorText: '松果没捡够',
    guidedTitle: '重复三次走完冒险',
    guidedStepId: 'repeat-three',
    rebuild: async (page) => {
      await openTools(page)
      await page.getByTestId('lesson-repeat-times-3').click()
    },
    guidedBuild: async (page) => {
      await add(page, 'when_start')
      await add(page, 'repeat_times')
      await add(page, 'move_forward')
      await add(page, 'pick_pinecone')
      await add(page, 'move_forward', 2)
      await openTools(page)
      await page.getByTestId('lesson-repeat-times-3').click()
    },
    assertPassed: async (page) => expectStage(page, { 'fox-cell': '9,0', pinecones: '3' }),
    assertGuided: async (page) => expectStage(page, { 'fox-cell': '9,0', pinecones: '3' }),
  },
]

for (const lesson of lessons) {
  test(`${lesson.id} ${lesson.title}: real failure, real rebuild, real judgment, saved and reopened`, async ({ page }) => {
    test.setTimeout(180_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await open(page, lesson.id)
    await expect(page.getByTestId('grid-step-title')).toContainText('错误实验')

    // 1. The preset wrong program runs in the real engine and fails for its own reason.
    await runAndExpect(page, 'error', lesson.errorText)

    // 2. The child rebuilds the program from the palette, or corrects the real
    //    repeat count (L06). The program is never seeded through storage.
    await lesson.rebuild(page)
    await runAndExpect(page, 'success')
    await lesson.assertPassed(page)
    await waitForDraft(page)
    await next(page)

    // 3. Second, differently shaped hands-on level: an empty canvas, a new
    //    program, a real run, then a save/reload that restores the work.
    await expect(page.getByTestId('grid-step-title')).toContainText(lesson.guidedTitle)
    await clear(page)
    await lesson.guidedBuild(page)
    await runAndExpect(page, 'success')
    await lesson.assertGuided(page)
    await waitForDraft(page)
    if (evidence) await page.screenshot({ path: `${evidence}/${lesson.id}-desktop.png` })
    await page.reload()
    await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
    await expect(page.getByTestId('grid-step-title')).toContainText(lesson.guidedTitle)
    await runAndExpect(page, 'success')
    await lesson.assertGuided(page)
    const program = await readProgram(page, lesson.id, lesson.guidedStepId)
    expect(program?.[0]).toBe('when_start')
    expect(program?.length ?? 0).toBeGreaterThan(1)
  })
}

for (const lesson of lessons) {
  test(`${lesson.id} workspace chrome: real zoom, trash can and self-hosted Blockly media`, async ({ page }) => {
    test.setTimeout(90_000)
    const externalBlocklyMedia: string[] = []
    page.on('request', (req) => {
      if (req.url().includes('blockly-demo.appspot.com')) externalBlocklyMedia.push(req.url())
    })
    await page.setViewportSize({ width: 1440, height: 900 })
    await open(page, lesson.id)
    await openTools(page)

    // Zoom really changes the workspace, not just a painted button.
    await expect(page.locator('.blocklyZoomIn')).toBeVisible()
    await expect(page.locator('.blocklyZoomOut')).toBeVisible()
    await expect(page.locator('.blocklyZoomReset')).toBeVisible()
    const before = await workspaceScale(page)
    expect(before).toBeGreaterThan(0)
    await clickZoomIn(page, before)
    await expect.poll(() => workspaceScale(page)).toBeGreaterThan(before)

    // Trash can is real chrome with the self-hosted sprite, not a CDN image.
    await expect(page.locator('.blocklyTrash')).toBeVisible()
    const trashSprite = await page.locator('.blocklyTrash image').first().evaluate(
      (img) => img.getAttribute('href') ?? img.getAttributeNS('http://www.w3.org/1999/xlink', 'href'),
    )
    expect(trashSprite).toMatch(/\/blockly-media\/sprites\.png$/)
    const sprite = await page.request.get('/blockly-media/sprites.png')
    expect(sprite.ok()).toBe(true)
    expect(sprite.headers()['content-type']).toContain('image/png')
    const sound = await page.request.get('/blockly-media/delete.mp3')
    expect(sound.ok()).toBe(true)
    expect(externalBlocklyMedia).toEqual([])
  })
}

test('G0-U4-L01 dragging a block into the trash can really deletes it', async ({ page }) => {
  test.setTimeout(90_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, 'G0-U4-L01')
  await clear(page)
  await add(page, 'when_start')
  await expect.poll(() => workspaceBlockCount(page)).toBe(1)
  await page.locator('.blocklyTrash').first().scrollIntoViewIfNeeded()
  const trash = (await page.locator('.blocklyTrash').first().boundingBox())!
  const source = page.locator('svg.blocklySvg .blocklyBlockCanvas .blocklyDraggable.when_start')
  const box = (await source.boundingBox())!
  await page.mouse.move(box.x + 8, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(trash.x + trash.width / 2, trash.y + trash.height / 2, { steps: 16 })
  await page.mouse.up()
  await expect.poll(() => workspaceBlockCount(page)).toBe(0)
})

test('G0-U4-L02 stop and repeat run: the shell stops playback and the same program passes again', async ({ page }) => {
  test.setTimeout(90_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, 'G0-U4-L02')
  await runAndExpect(page, 'error', '松果还没捡够')
  await pineconeRebuild(page)
  await waitForDraft(page)
  // Start a run and stop it with the shell's own control before it finishes.
  await run(page)
  await page.getByTestId('ws-run-toggle').click()
  await expect(page.getByTestId('grid-feedback')).toContainText('已停止')
  await expect(page.getByTestId('grid-stage')).toHaveAttribute('data-fox-cell', '0,0')
  // The same edited program runs to a real pass afterwards.
  await runAndExpect(page, 'success')
  await expectStage(page, { 'fox-cell': '6,0', pinecones: '3' })
})

for (const [width, height] of [[768, 1024], [375, 812]] as const) {
  test(`G0-U4-L01 ${width}x${height}: the same real edit and run on ${width === 375 ? 'phone' : 'tablet'}`, async ({ browser }) => {
    test.setTimeout(120_000)
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: width === 375 })
    try {
      const page = await context.newPage()
      await open(page, 'G0-U4-L01')
      await runAndExpect(page, 'error', '木桥还立着')
      await clear(page)
      await add(page, 'when_start')
      await add(page, 'move_forward')
      await add(page, 'pull_lever')
      await add(page, 'move_forward', 3)
      await runAndExpect(page, 'success')
      await expectStage(page, { 'fox-cell': '4,0', 'bridge-open': 'true' })
      await waitForDraft(page)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
      // Workspace chrome at this breakpoint: the phone gets the approved 44px
      // touch zoom bar (Blockly's own widget hidden), the tablet the widget.
      // The bar is deliberately hidden while the block palette is expanded.
      await showLessonPane(page, 'code')
      await closeTools(page)
      if (width === 375) {
        const bar = page.getByRole('group', { name: '脚本缩放' })
        await expect(page.locator('.blocklyZoomIn')).toBeHidden()
        await expect(bar.getByRole('button', { name: '放大脚本' })).toBeVisible()
        const start = await workspaceScale(page)
        expect(start).toBeGreaterThan(0)
        await bar.getByRole('button', { name: '放大脚本' }).click()
        await expect.poll(() => workspaceScale(page)).toBeGreaterThan(start)
      } else {
        await expect(page.locator('.blocklyZoomIn')).toBeVisible()
      }
      await expect(page.locator('.blocklyTrash')).toBeVisible()
      const trashSprite = await page.locator('.blocklyTrash image').first().evaluate(
        (img) => img.getAttribute('href') ?? img.getAttributeNS('http://www.w3.org/1999/xlink', 'href'),
      )
      expect(trashSprite).toMatch(/\/blockly-media\/sprites\.png$/)
      if (evidence) {
        await showLessonPane(page, 'stage')
        await page.screenshot({ path: `${evidence}/${width}x${height}.png` })
      }
      await page.reload()
      await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
      await runAndExpect(page, 'success')
      await expectStage(page, { 'fox-cell': '4,0', 'bridge-open': 'true' })
    } finally {
      await context.close()
    }
  })
}
