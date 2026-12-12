import { expect, test, type Page } from '@playwright/test'

/**
 * OPS-085: all 24 G1 story lessons now open the accepted V3 golden classroom
 * (`/learn/story-lab/<id>/golden`). L01 keeps its own static route and its own
 * spec; this family spec covers L02 plus the 22 data-driven lessons.
 *
 * The suite is intentionally about the MIGRATION: every route must mount the
 * same V3 frame with real Blockly, the V3 step bar and mission card must hold
 * at the four acceptance breakpoints, and the guided/practice steps must still
 * judge a real run, block an unrun completion, restore a starter and persist
 * a save across reload.
 */

const route = (id: string) => `/learn/story-lab/${id}/golden`

const GENERIC_LESSONS = [
  'G1-U1-L03', 'G1-U1-L04', 'G1-U1-L05', 'G1-U1-L06',
  'G1-U2-L01', 'G1-U2-L02', 'G1-U2-L03', 'G1-U2-L04', 'G1-U2-L05', 'G1-U2-L06',
  'G1-U3-L01', 'G1-U3-L02', 'G1-U3-L03', 'G1-U3-L04', 'G1-U3-L05', 'G1-U3-L06',
  'G1-U4-L01', 'G1-U4-L02', 'G1-U4-L03', 'G1-U4-L04', 'G1-U4-L05', 'G1-U4-L06',
]

const ALL_MIGRATED = ['G1-U1-L02', ...GENERIC_LESSONS]

const BREAKPOINTS = [[1440, 900], [1366, 768], [768, 1024], [375, 812]] as const

/** OPS-091: the draft key's owner segment is guest%3A<uuid> (or user%3A<id>);
 * locate the saved draft by suffix instead of a hard-coded bare-guest key. */
async function draftStepIndex(page: Page, lessonId: string) {
  return page.evaluate((suffix) => {
    const key = Object.keys(window.localStorage).find(
      (item) => item.startsWith('kids-lesson-owner-v1:') && item.endsWith(suffix),
    )
    const raw = key ? window.localStorage.getItem(key) : null
    if (!raw) return null
    const draft = JSON.parse(raw)
    return draft.script?.stepIndex ?? draft.stepIndex ?? null
  }, `:kidscoding-draft:${lessonId}`)
}

async function expectV3Shell(page: Page, id: string) {
  const lesson = page.getByTestId('golden-story')
  await expect(lesson).toBeVisible()
  await expect(lesson).toHaveAttribute('data-lesson', id)
  await expect(page.locator('svg.blocklySvg')).toBeVisible()
  await expect(page.locator('.kc-v3-stepbar-pills')).toBeVisible()
  // Mission content lives in the task pane below 1040px, so only attachment is
  // guaranteed at every width; callers assert visibility where the pane shows.
  await expect(page.locator('.kc-v3-task')).toHaveCount(1)
}

async function openTuner(page: Page) {
  const tuner = page.getByTestId('story-block-tuner')
  if (!(await tuner.evaluate(el => (el as HTMLDetailsElement).open))) {
    await page.getByTestId('story-tuner-toggle').click()
  }
}

async function addBlock(page: Page, type: string) {
  const tools = page.getByTestId('golden-block-tools')
  if (!(await tools.evaluate(el => el.parentElement?.hasAttribute('open')))) await tools.click()
  await page.getByTestId('lesson-add-' + type).click()
}

/** Same V3 guide fold as g1-golden-story.spec.ts: below 1040px it lives in the
 *  code pane, which is hidden while the task pane is active. */
async function openEditorGuide(page: Page) {
  const details = page.locator('details.kc-v3-editor-details')
  if ((await details.count()) === 0) return
  const summary = details.locator('summary').first()
  const codeTab = page.getByTestId('golden-story-pane-code')
  if (!(await summary.isVisible()) && (await codeTab.isVisible())) await codeTab.click()
  if (!(await details.evaluate(el => (el as HTMLDetailsElement).open))) await summary.click()
}

test('OPS-085 G1 story family: all 23 migrated lessons open the V3 golden shell', async ({ browser }) => {
  test.setTimeout(240_000)
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  try {
    const page = await context.newPage()
    for (const id of ALL_MIGRATED) {
      await page.goto(route(id))
      await expectV3Shell(page, id)
      await expect(page.locator('.kc-v3-task')).toBeVisible()
      const pills = page.locator('.kc-v3-stepbar-pills .kc-v3-step-pill')
      expect(await pills.count()).toBeGreaterThanOrEqual(3)
      // The old gray story page must never mount behind the golden shell.
      await expect(page.getByTestId('story-lab-title-row')).toHaveCount(0)
    }
  } finally {
    await context.close()
  }
})

test('OPS-085 G1 story family: L02 and G1-U1-L03 keep V3 at four breakpoints', async ({ browser }) => {
  test.setTimeout(240_000)
  for (const id of ['G1-U1-L02', 'G1-U1-L03']) {
    for (const [width, height] of BREAKPOINTS) {
      const context = await browser.newContext({ viewport: { width, height }, hasTouch: width <= 768 })
      try {
        const page = await context.newPage()
        await page.goto(route(id))
        await expectV3Shell(page, id)
        if (width <= 768) {
          // The mission card is the task pane at tablet/phone widths.
          await page.getByTestId('golden-story-pane-task').tap()
          await expect(page.locator('.kc-v3-task')).toBeVisible()
          await page.getByTestId('golden-story-pane-code').tap()
          await expect(page.locator('svg.blocklySvg')).toBeVisible()
        }
        if (process.env.KC_STORY_GOLDEN_EVIDENCE_DIR) {
          await page.screenshot({ path: `${process.env.KC_STORY_GOLDEN_EVIDENCE_DIR}/ops085-${id}-${width}x${height}.png` })
        }
      } finally {
        await context.close()
      }
    }
  }
})

test('OPS-085 G1 story family: guided run, blocked completion, starter recovery and save/reload', async ({ page }) => {
  test.setTimeout(120_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(route('G1-U1-L03'))
  const lesson = page.getByTestId('golden-story')
  const slot = page.getByTestId('story-lesson-slot')
  const verdict = page.getByTestId('ws-feedback-conclusion')
  await expect(page.locator('svg.blocklySvg')).toBeVisible()

  // Guided step: starter is Start → 森林 → 移动. Completion is blocked until a
  // real run passes; then append 夜晚森林 and tune it.
  await page.getByTestId('story-step-scene-guided').click()
  await expect(slot).toHaveAttribute('data-step', 'scene-guided')
  await page.getByTestId('story-complete-step').click()
  await expect(page.getByTestId('story-slot-notice')).toContainText('先点“运行这一关”')

  await addBlock(page, 'story_switch_scene')
  await openEditorGuide(page)
  await expect(page.locator('[data-testid="story-program-list"] li')).toHaveCount(4)
  await openTuner(page)
  await page.getByTestId('story-tuner-3-SCENE').selectOption('night_forest')
  await page.getByTestId('story-run-current').click()
  await expect(verdict).toContainText('通过：', { timeout: 30_000 })
  await page.getByTestId('story-complete-step').click()
  await expect(slot).toHaveAttribute('data-step', 'scene-practice')
  // OPS-085: the practice level opens on the snow mountain although the
  // lesson default is the forest; the step-switch reset must show the level's
  // own start scene, the same one the run seeds on its first frame.
  const stage = page.getByTestId('story-generic-stage')
  await expect(stage).toHaveAttribute('data-scene', 'snow_mountain')

  // Practice: completion is blocked again, starter recovery removes the extra
  // block, then 雪山 → 移动 → 森林 passes for real.
  await page.getByTestId('story-complete-step').click()
  await expect(page.getByTestId('story-slot-notice')).toContainText('先点“运行这一关”')
  await page.getByTestId('story-restore-starter').click()
  await openEditorGuide(page)
  await expect(page.locator('[data-testid="story-program-list"] li')).toHaveCount(3)
  await addBlock(page, 'story_switch_scene')
  await openEditorGuide(page)
  await expect(page.locator('[data-testid="story-program-list"] li')).toHaveCount(4)
  await page.getByTestId('story-run-current').click()
  await expect(verdict).toContainText('通过：', { timeout: 30_000 })
  await page.getByTestId('story-complete-step').click()
  await expect(slot).toHaveAttribute('data-step', 'scene-creative')

  // Save → reload keeps the learner on the same step with the same draft.
  await lesson.getByRole('button', { name: '保存', exact: true }).click()
  await expect(lesson.getByRole('status').first()).toHaveText('已保存到本机')
  await expect.poll(() => draftStepIndex(page, 'G1-U1-L03')).toBe(3)
  await page.reload()
  await expectV3Shell(page, 'G1-U1-L03')
  await expect(page.getByTestId('story-lesson-slot')).toHaveAttribute('data-step', 'scene-creative')
  await expect(stage).toHaveAttribute('data-scene', 'forest')

  // Back on the snow practice level, the step switch must show the same scene
  // the run seeds. Then 文件 → 恢复初始 remounts the slot: that remount has no
  // saved step, so it must land on level 1's own forest stage (not keep the
  // practice level's mountain), and a full refresh back on level 3 must
  // restore the mountain again.
  await page.getByTestId('story-step-scene-practice').click()
  await expect(slot).toHaveAttribute('data-step', 'scene-practice')
  await expect(stage).toHaveAttribute('data-scene', 'snow_mountain')
  await page.getByTestId('studio-file-menu-button').click()
  await page.getByTestId('studio-file-reset').click()
  await expect(slot).toHaveAttribute('data-step', 'scene-error')
  await expect(stage).toHaveAttribute('data-scene', 'forest')
  await page.getByTestId('story-step-scene-practice').click()
  await expect(slot).toHaveAttribute('data-step', 'scene-practice')
  await expect(stage).toHaveAttribute('data-scene', 'snow_mountain')
  await expect.poll(() => draftStepIndex(page, 'G1-U1-L03')).toBe(2)
  await page.reload()
  await expectV3Shell(page, 'G1-U1-L03')
  await expect(page.getByTestId('story-lesson-slot')).toHaveAttribute('data-step', 'scene-practice')
  await expect(stage).toHaveAttribute('data-scene', 'snow_mountain')

  // The course detail page's trial CTA resolves to this same golden route for
  // a data-driven lesson (registration is what makes it reachable).
  await page.goto('/learn/catalog/G1-U1-L04')
  await page.getByTestId('story-trial-entry').click()
  await expect(page).toHaveURL(new RegExp(route('G1-U1-L04') + '$'))
  await expectV3Shell(page, 'G1-U1-L04')
})
