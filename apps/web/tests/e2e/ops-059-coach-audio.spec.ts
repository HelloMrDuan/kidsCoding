import path from 'node:path'

import { expect, test, type Page } from '@playwright/test'

import { showLessonPane } from './lesson-pane-helpers'

/**
 * OPS-059 browser evidence: a real click plays the pre-generated static MP3 on
 * all three V3 engines at the three classroom widths, the button exposes the
 * static source, a second click stops it, and a hidden hint has no audio button
 * until its tier is revealed. This does not replace human listening.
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
    opening: 'grid-read-opening',
    task: 'grid-read-task',
    coach: 'grid-step-coach',
  },
  {
    name: 'event',
    path: '/studio/blockly/event/G0-U2-L01',
    slot: 'event-slot',
    opening: 'event-read-opening',
    task: 'event-read-task',
    coach: 'event-step-coach',
  },
  {
    name: 'launch',
    path: '/studio/blockly/launch/lesson-02-forest-greeting',
    slot: 'launch-v3-slot',
    opening: 'launch-read-opening',
    task: 'launch-read-task',
    coach: 'launch-step-coach',
  },
] as const

const EVIDENCE_DIR = path.resolve(__dirname, '../../../../docs/roadmap/OPS-059-evidence')

// OPS-091: seeds resolve the real guest:<uuid> owner key at runtime.

async function seedPassedFirstStep(page: Page, lessonId: string, stepId: string) {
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
        script: {
          version: 1,
          lessonId,
          stepIndex: 0,
          programs: {},
          passed: [stepId],
          observed: [stepId],
          failures: 0,
        },
      }),
    },
  )
}

for (const viewport of VIEWPORTS) {
  for (const item of CASES) {
    test(`OPS-059 ${item.name} static coach audio @ ${viewport.name}`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height })
      await page.goto(item.path)
      await expect(page.getByTestId(item.slot)).toBeAttached({ timeout: 30_000 })
      if (viewport.name !== 'phone') {
        await expect(page.getByTestId('lesson-blockly-workspace').locator('svg.blocklySvg')).toBeVisible({
          timeout: 60_000,
        })
      }
      await showLessonPane(page, 'task')

      const opening = page.getByTestId(item.opening)
      await expect(opening).toBeVisible({ timeout: 15_000 })
      await opening.click()
      await expect(opening).toHaveAttribute('data-audio-source', 'static')
      await expect(opening).toHaveAttribute('data-speaking', 'true')
      await opening.click()
      await expect(opening).toHaveAttribute('data-speaking', 'false')

      // A real media request must succeed; speech fallback would not be static.
      const media = page.waitForResponse(
        (response) => response.url().includes('/audio/coach/v1/') && response.request().resourceType() === 'media',
        { timeout: 15_000 },
      )
      const task = page.getByTestId(item.task)
      await expect(task).toBeVisible()
      await task.click()
      expect((await media).ok()).toBe(true)
      await expect(task).toHaveAttribute('data-audio-source', 'static')
      await expect(task).toHaveAttribute('data-speaking', 'true')
      await task.click()
      await expect(task).toHaveAttribute('data-speaking', 'false')

      // A hidden tier has no button; revealing a tier exposes exactly that tier.
      await expect(page.getByTestId(`${item.coach}-read-hint-1`)).toHaveCount(0)
      await page.getByTestId(`${item.coach}-show`).click()
      const hint = page.getByTestId(`${item.coach}-read-hint-1`)
      await expect(hint).toBeVisible({ timeout: 15_000 })
      await expect(page.getByTestId(`${item.coach}-read-hint-2`)).toHaveCount(0)
      await hint.click()
      await expect(hint).toHaveAttribute('data-audio-source', 'static')
      await expect(hint).toHaveAttribute('data-speaking', 'true')
      await hint.click()
      await expect(hint).toHaveAttribute('data-speaking', 'false')

      // OPS-059 UX consolidation: status/notice copy is text-only. Every
      // remaining read-aloud button belongs to a teaching entry, and the same
      // question is not offered twice in the task and stage areas.
      const statusButtons = page.getByRole('button', { name: /听(提醒|通知|保存|状态|切换)/ })
      await expect(statusButtons).toHaveCount(0)
      await expect(page.locator('.kc-read-aloud').first()).toBeVisible()
      if (item.name === 'launch') {
        await page.getByTestId('launch-v3-complete-step').click()
        await expect(page.getByTestId('launch-v3-notice')).toBeVisible()
        await expect(page.getByTestId('launch-read-notice')).toHaveCount(0)
        await expect(statusButtons).toHaveCount(0)
      } else {
        await expect(page.getByTestId('grid-read-instruction')).toHaveCount(0)
        await expect(page.getByTestId(`${item.coach}-read-question`)).toBeVisible()
      }

      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(overflow).toBeLessThanOrEqual(1)
      await page.screenshot({ path: path.join(EVIDENCE_DIR, `${item.name}-${viewport.name}-audio.png`) })
      await testInfo.attach('audio-screenshot', {
        path: path.join(EVIDENCE_DIR, `${item.name}-${viewport.name}-audio.png`),
        contentType: 'image/png',
      })
    })
  }
}

test('OPS-059 falls back to the browser voice when the MP3 is blocked', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  // The CI runner has no speech voices installed, so a real
  // SpeechSynthesis utterance ends the instant it starts and the speech
  // state is never observable. Stub speak to report actual playback start
  // (onstart) and then hold the utterance: OPS-093 only reports speaking
  // from onstart, never from the speak() call itself, so the stub must
  // fire it exactly like a real voice starting. The assertions (speech
  // source + actually speaking) are unchanged in strength.
  await page.addInitScript(() => {
    window.speechSynthesis.speak = (utterance) => {
      setTimeout(() => utterance.onstart?.(new Event('start') as SpeechSynthesisEvent), 0)
    }
  })
  await page.route('**/audio/coach/v1/**', (route) => route.abort())
  await page.goto('/studio/blockly/grid/G0-U1-L01')
  await showLessonPane(page, 'task')
  const opening = page.getByTestId('grid-read-opening')
  await expect(opening).toBeVisible({ timeout: 30_000 })
  await opening.click()
  await expect(opening).toHaveAttribute('data-audio-source', 'speech')
  await expect(opening).toHaveAttribute('data-speaking', 'true')
  await expect(opening).toHaveAttribute('data-readaloud-state', 'playing')
  // The teaching copy is still on screen; fallback must never block the lesson.
  await expect(page.getByTestId('grid-step-coach-question')).toBeVisible()
  await page.screenshot({ path: path.join(EVIDENCE_DIR, 'grid-desktop-fallback.png') })
})

test('OPS-059 switching steps stops the clip and resets the button', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await seedPassedFirstStep(page, 'G0-U1-L01', 'leave-treehouse')
  await page.goto('/studio/blockly/grid/G0-U1-L01')
  await showLessonPane(page, 'task')
  const task = page.getByTestId('grid-read-task')
  await expect(task).toBeVisible({ timeout: 30_000 })
  await task.click()
  await expect(task).toHaveAttribute('data-speaking', 'true')
  await page.getByTestId('grid-complete-step').click()
  await expect(page.getByTestId('grid-step-progress')).toContainText('第 2 /')
  await expect(task).toHaveAttribute('data-speaking', 'false')
  await expect(task).not.toHaveText(/停一停/)
  await task.click()
  await expect(task).toHaveAttribute('data-audio-source', 'static')
  await expect(task).toHaveAttribute('data-speaking', 'true')
})

test('OPS-059 lesson-03 progression notice is text-only', async ({ page }) => {
  test.setTimeout(120_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/studio/blockly/launch/lesson-03-forest-story')
  await expect(page.getByTestId('launch-v3-slot')).toBeAttached({ timeout: 30_000 })

  await showLessonPane(page, 'code')
  const tools = page.getByTestId('golden-block-tools')
  if (await tools.count()) {
    const details = tools.locator('xpath=..')
    if (!(await details.evaluate((el) => (el as HTMLDetailsElement).open))) await tools.click()
  }
  for (const type of ['when_start', 'move_right', 'move_right']) {
    await page.getByTestId(`lesson-add-${type}`).click()
  }

  await showLessonPane(page, 'stage')
  await page.getByTestId('ws-run-toggle').click()
  await expect(page.getByTestId('lesson-playable-stage')).toContainText('运行成功', { timeout: 20_000 })

  await showLessonPane(page, 'task')
  await page.getByTestId('launch-v3-complete-step').click()
  await expect(page.getByTestId('launch-v3-notice')).toContainText('第 1 关已完成', { timeout: 10_000 })
  // The reported “听提醒” button must be gone while the notice text stays.
  await expect(page.getByTestId('launch-read-notice')).toHaveCount(0)
  await expect(page.getByRole('button', { name: /听提醒/ })).toHaveCount(0)
  await page.getByTestId('launch-v3-notice').scrollIntoViewIfNeeded()
  await page.getByTestId('launch-v3-notice').screenshot({ path: path.join(EVIDENCE_DIR, 'launch-notice-no-read-button.png') })
})
