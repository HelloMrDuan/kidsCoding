import { expect, test, type Page } from '@playwright/test'

import { showLessonPane } from './lesson-pane-helpers'

/**
 * OPS-058 browser evidence: the current-step card on all three Blockly V3
 * engines, at the three classroom widths. No whole-lesson method list, one
 * hint tier per click, no horizontal overflow. Screenshots are written to the
 * Playwright output directory for the PR evidence.
 */
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'phone', width: 375, height: 812 },
] as const

const CASES = [
  {
    name: 'grid',
    path: '/studio/blockly/grid/G0-U1-L01',
    slot: 'grid-slot',
    coach: 'grid-step-coach',
    kind: '找一找',
    thirdHint: /开始时/,
  },
  {
    name: 'event',
    path: '/studio/blockly/event/G0-U2-L01',
    slot: 'event-slot',
    coach: 'event-step-coach',
    kind: '找一找',
    thirdHint: /开始时|被点击时/,
  },
  {
    name: 'launch',
    path: '/studio/blockly/launch/lesson-02-forest-greeting',
    slot: 'launch-v3-slot',
    coach: 'launch-step-coach',
    kind: '学一学',
    thirdHint: /开始时/,
  },
] as const

for (const viewport of VIEWPORTS) {
  for (const item of CASES) {
    test(`OPS-058 ${item.name} current-step card @ ${viewport.name}`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height })
      await page.goto(item.path)
      await expect(page.getByTestId(item.slot)).toBeAttached({ timeout: 30_000 })
      // Desktop/tablet show the editor beside the task card: capture it after the
      // real Blockly SVG mounted, not the empty loading region.
      if (viewport.name !== 'phone') {
        await expect(
          page.getByTestId('lesson-blockly-workspace').locator('svg.blocklySvg'),
        ).toBeVisible({ timeout: 60_000 })
      }
      await showLessonPane(page, 'task')

      // The generic lesson body (brief + every step + every hint) is gone.
      await expect(page.getByTestId('v3-mission-body')).toHaveCount(0)
      await expect(page.getByTestId('ws-task-panel')).toHaveCount(0)
      await expect(page.locator('.kc-v3-mission')).toHaveClass(/is-slot-only/)
      await expect(page.locator('.kc-v3-mission-portal')).not.toContainText(/走完 \d+ 关/)
      await expect(page.getByTestId('lesson-hint')).toHaveCount(0)

      const coach = page.getByTestId(item.coach)
      await expect(coach).toBeVisible()
      await expect(page.getByTestId(`${item.coach}-kind`)).toHaveText(item.kind)
      await expect(page.getByTestId(`${item.coach}-hint-1`)).toHaveCount(0)
      await page.screenshot({ path: testInfo.outputPath(`${item.name}-${viewport.name}-collapsed.png`) })

      // One tier per click; the next tier never auto-opens.
      await page.getByTestId(`${item.coach}-show`).click()
      await expect(page.getByTestId(`${item.coach}-hint-1`)).toBeVisible()
      await expect(page.getByTestId(`${item.coach}-hint-2`)).toHaveCount(0)
      await page.getByTestId(`${item.coach}-more`).click()
      await expect(page.getByTestId(`${item.coach}-hint-2`)).toBeVisible()
      await expect(page.getByTestId(`${item.coach}-hint-3`)).toHaveCount(0)
      await page.getByTestId(`${item.coach}-more`).click()
      await expect(page.getByTestId(`${item.coach}-hint-3`)).toContainText(item.thirdHint)
      await expect(page.getByText('提示看完了，先自己试一试。')).toBeVisible()
      await page.screenshot({ path: testInfo.outputPath(`${item.name}-${viewport.name}-revealed.png`) })

      // The whole page stays inside the viewport at this width.
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(overflow).toBeLessThanOrEqual(1)
    })
  }
}

// OPS-091: owner segment is guest%3A<uuid>; seeds resolve the real owner,
// reads locate the draft by suffix.
const DRAFT_KEY_SUFFIX = (lessonId: string) => `:kidscoding-draft:${lessonId}`

/** Seed a real owner-scoped draft envelope before opening the studio route. */
async function seedDraft(
  page: Page,
  lessonId: string,
  script: Record<string, unknown>,
) {
  await page.goto('/')
  await page.evaluate(
    async ({ lessonId, value }) => {
      const owner = (await (await fetch('/api/lesson-draft-owner', { cache: 'no-store' })).json()).owner as string
      window.localStorage.setItem(
        `kids-lesson-owner-v1:${encodeURIComponent(owner)}:kidscoding-draft:${lessonId}`,
        value,
      )
    },
    {
      lessonId,
      value: JSON.stringify({
        lessonId,
        savedAt: '2026-11-29T00:00:00.000Z',
        script,
      }),
    },
  )
}

test('OPS-058 switching steps replaces guidance and resets expanded tiers; refresh keeps the current step', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'current-step semantics run once, on desktop')
  test.setTimeout(120_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await seedDraft(page, 'G0-U1-L01', {
    version: 1,
    lessonId: 'G0-U1-L01',
    stepIndex: 0,
    programs: {},
    passed: ['leave-treehouse'],
    observed: ['leave-treehouse'],
    failures: 0,
  })
  await page.goto('/studio/blockly/grid/G0-U1-L01')
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  await showLessonPane(page, 'task')

  const title = page.getByTestId('grid-step-title')
  const instruction = page.getByTestId('grid-instruction')
  await expect(page.getByTestId('grid-step-progress')).toContainText('第 1 /')
  // The first step is the start-event error lab: the default text asks for an
  // observation only, not the missing "开始时" or how to add it.
  await expect(instruction).toContainText('先不要改积木')
  await expect(instruction).not.toContainText('开始时')
  await expect(instruction).not.toContainText('添上')
  await expect(page.getByTestId('grid-step-coach-question')).not.toContainText('开始时')
  const firstTitle = (await title.innerText()).trim()
  const firstInstruction = (await instruction.innerText()).trim()

  // Expand all three tiers on step 1, then complete the already-passed step.
  await page.getByTestId('grid-step-coach-show').click()
  await page.getByTestId('grid-step-coach-more').click()
  await page.getByTestId('grid-step-coach-more').click()
  await expect(page.getByTestId('grid-step-coach-hint-3')).toContainText('添上')
  await page.getByTestId('grid-complete-step').click()

  // Step 2 is a different real step, and the previous step's expanded tiers do
  // not survive the switch.
  await expect(page.getByTestId('grid-step-progress')).toContainText('第 2 /')
  await expect(title).not.toHaveText(firstTitle)
  await expect(instruction).not.toHaveText(firstInstruction)
  await expect(page.getByTestId('grid-step-coach-hint-1')).toHaveCount(0)
  await expect(page.getByTestId('grid-step-coach-hint-3')).toHaveCount(0)
  const secondTitle = (await title.innerText()).trim().replace(/\s+/g, '')
  const secondInstruction = (await instruction.innerText()).trim().replace(/\s+/g, '')

  // Refresh: the draft's current step is restored, with its own collapsed card.
  // Wait for the session's debounced draft save before reloading.
  await expect
    .poll(() =>
      page.evaluate((suffix) => {
        const key = Object.keys(window.localStorage).find(
          (item) => item.startsWith('kids-lesson-owner-v1:') && item.endsWith(suffix),
        )
        const raw = key ? window.localStorage.getItem(key) : null
        return raw ? (JSON.parse(raw) as { script?: { stepIndex?: number } }).script?.stepIndex : -1
      }, DRAFT_KEY_SUFFIX('G0-U1-L01')),
    )
    .toBe(1)
  await page.reload()
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  await showLessonPane(page, 'task')
  await expect(page.getByTestId('grid-step-progress')).toContainText('第 2 /')
  expect((await page.getByTestId('grid-step-title').innerText()).replace(/\s+/g, '')).toBe(secondTitle)
  expect((await page.getByTestId('grid-instruction').innerText()).replace(/\s+/g, '')).toBe(secondInstruction)
  await expect(page.getByTestId('grid-step-coach-hint-1')).toHaveCount(0)
})

test('OPS-058 event error labs hide the answer and message/rhythm practice hints avoid movement copy', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'knowledge-domain semantics run once, on desktop')
  test.setTimeout(180_000)
  await page.setViewportSize({ width: 1440, height: 900 })

  const openStep = async (lessonId: string, stepIndex: number) => {
    await seedDraft(page, lessonId, {
      version: 1,
      lessonId,
      stepIndex,
      programs: {},
      passed: [],
      failures: 0,
    })
    await page.goto(`/studio/blockly/event/${lessonId}`)
    await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
    await showLessonPane(page, 'task')
  }

  // G0-U2-L03 error lab: no default statement of the swapped sender/receiver.
  await openStep('G0-U2-L03', 0)
  await expect(page.getByTestId('grid-instruction')).toContainText('先不要改积木')
  await expect(page.getByTestId('grid-instruction')).not.toContainText('铃铛')
  await expect(page.getByTestId('grid-instruction')).not.toContainText(/换回来|弄反/)
  await expect(page.getByTestId('event-step-coach-question')).not.toContainText('铃铛')

  // G0-U2-L03 practice A: a message-domain tier 3, not "where did it stop".
  await openStep('G0-U2-L03', 2)
  await page.getByTestId('event-step-coach-show').click()
  await page.getByTestId('event-step-coach-more').click()
  await page.getByTestId('event-step-coach-more').click()
  const messageTier = page.getByTestId('event-step-coach-hint-3')
  await expect(messageTier).toContainText('消息')
  await expect(messageTier).not.toContainText(/停在哪里|差几步/)

  // G0-U2-L03 practice B is also a repair lab: its default must hide the fix.
  await openStep('G0-U2-L03', 3)
  await expect(page.getByTestId('grid-instruction')).toContainText('先不要改积木')
  await expect(page.getByTestId('grid-instruction')).not.toContainText('铃铛')
  await expect(page.getByTestId('grid-instruction')).not.toContainText(/换成|只留|再改好/)
  await expect(page.getByTestId('event-step-coach-question')).not.toContainText('铃铛')

  // G0-U3-L06 error lab: no default beat/loop answer.
  await openStep('G0-U3-L06', 0)
  await expect(page.getByTestId('grid-instruction')).toContainText('先不要改积木')
  await expect(page.getByTestId('grid-instruction')).not.toContainText('敲鼓、敲鼓、跳一下')
  await expect(page.getByTestId('grid-instruction')).not.toContainText('放进重复')
  await expect(page.getByTestId('event-step-coach-question')).not.toContainText('空的')

  // G0-U3-L06 practice A: a rhythm-domain tier 3, not movement distance.
  await openStep('G0-U3-L06', 2)
  await page.getByTestId('event-step-coach-show').click()
  await page.getByTestId('event-step-coach-more').click()
  await page.getByTestId('event-step-coach-more').click()
  const rhythmTier = page.getByTestId('event-step-coach-hint-3')
  await expect(rhythmTier).toContainText(/鼓点|节拍|同步/)
  await expect(rhythmTier).not.toContainText(/停在哪里|差几步/)
})

test('OPS-058 launch click wording follows the current step, not another click step', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'current-step semantics run once, on desktop')
  test.setTimeout(120_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  const lessonId = 'lesson-08-garden-dialogue'
  await seedDraft(page, lessonId, {
    version: 1,
    lessonId,
    stepIndex: 2,
    programs: {},
    passed: [],
    failures: 0,
  })
  await page.goto(`/studio/blockly/launch/${lessonId}`)
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  await showLessonPane(page, 'task')
  await expect(page.getByTestId('launch-step-coach')).toBeVisible()
  // Step 3 is the "when the flag rises" practice: it must not be labelled as
  // a click step just because step 1 of the same lesson uses "when clicked".
  await expect(page.getByTestId('launch-step-coach-question')).not.toContainText('等你点击')
  await expect(page.getByTestId('launch-step-coach-kind')).toHaveText('自己做')
  await page.getByTestId('launch-step-coach-show').click()
  await page.getByTestId('launch-step-coach-more').click()
  await page.getByTestId('launch-step-coach-more').click()
  await expect(page.getByTestId('launch-step-coach-hint-3')).toBeVisible()
  await expect(page.getByTestId('launch-step-coach-hint-3')).not.toContainText('等你点击')

  // lesson-12 step 1 is an observation/prediction step, not the full graduation build.
  const graduation = 'lesson-12-graduation-show'
  await seedDraft(page, graduation, {
    version: 1,
    lessonId: graduation,
    stepIndex: 0,
    programs: {},
    passed: [],
    failures: 0,
  })
  await page.goto(`/studio/blockly/launch/${graduation}`)
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  await showLessonPane(page, 'task')
  await expect(page.getByTestId('launch-v3-instruction')).toContainText('只观察起点')
  await expect(page.getByTestId('launch-v3-instruction')).toContainText('不用拼完整毕业节目')
  await expect(page.getByTestId('launch-v3-instruction')).not.toContainText('小熊去 200 步找礼物')
})

test('OPS-058 work mode shows no classroom coach card or teaching judgment', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'work-mode semantics run once, on desktop')
  test.setTimeout(120_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  const GRID = 'G0-U3-L05'
  await page.goto('/')
  await page.evaluate(
    async ({ lessonId, value }) => {
      const owner = (await (await fetch('/api/lesson-draft-owner', { cache: 'no-store' })).json()).owner as string
      window.localStorage.setItem(
        `kids-lesson-owner-v1:${encodeURIComponent(owner)}:kidscoding-draft:${lessonId}`,
        value,
      )
    },
    {
      lessonId: GRID,
      value: JSON.stringify({
        lessonId: GRID,
        savedAt: '2026-11-01T00:00:00.000Z',
        version: 1,
        script: {
          version: 1,
          lessonId: GRID,
          stepIndex: 4,
          programs: {
            'my-fence': [
              { type: 'when_start' },
              {
                type: 'repeat_times',
                times: 4,
                body: [{ type: 'move_forward' }, { type: 'move_forward' }, { type: 'turn_right' }],
              },
            ],
          },
          passed: ['my-fence'],
          failures: 0,
          creative: { 'my-fence': { goal: { x: 0, y: 0 } } },
          finished: false,
        },
      }),
    },
  )
  await page.goto(`/studio/blockly/project/grid/${GRID}`)
  await expect(page.getByTestId('grid-work-mode')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByTestId('grid-step-title')).toContainText('为花圃选一个围栏')
  await showLessonPane(page, 'task')
  await expect(page.getByTestId('grid-work-note')).toBeVisible()
  await expect(page.getByTestId('grid-step-coach')).toHaveCount(0)
  await expect(page.getByTestId('grid-instruction')).toHaveCount(0)
  await expect(page.getByTestId('grid-predict')).toHaveCount(0)
  await expect(page.getByTestId('grid-complete-step')).toHaveCount(0)
})
