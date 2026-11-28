import { expect, test } from '@playwright/test'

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
