import path from 'node:path'

import { expect, test } from '@playwright/test'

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
