/**
 * RELEASE-105 G1-U2: real-browser acceptance for the coordinate/motion lessons
 * (L01–L06) on the shared configurable story classroom.
 *
 * Each lesson runs its shipped starter unchanged, must fail with that lesson's
 * own diagnosis, is fixed through the real palette / program tuner, then the
 * real stage state is asserted. L01 additionally saves, reloads and restores
 * and is rechecked at tablet and phone widths.
 */
import { expect, test, type Page } from '@playwright/test'

const BASE = process.env.G1_E2E_BASE ?? 'http://127.0.0.1:3300'

async function openLesson(page: Page, lessonId: string) {
  await page.goto(`${BASE}/learn/story-lab/${lessonId}`)
  const slot = page.getByTestId('story-lesson-slot')
  await expect(slot).toBeVisible({ timeout: 90_000 })
  await expect(slot).toHaveAttribute('data-lesson', lessonId)
  return slot
}

async function showPane(page: Page, pane: 'code' | 'stage' | 'task') {
  const tab = page.getByTestId(`v3-pane-${pane}`)
  if (await tab.isVisible()) await tab.click()
}

async function runBlocked(page: Page) {
  await page.getByTestId('story-run-current').click()
}

async function expectConclusion(page: Page, text: string) {
  const conclusion = page.getByTestId('ws-feedback-conclusion')
  await expect(conclusion).toBeVisible({ timeout: 30_000 })
  await expect(conclusion).toContainText(text)
}

async function openTuner(page: Page) {
  const tuner = page.getByTestId('story-block-tuner')
  if (!await tuner.evaluate((el) => (el as HTMLDetailsElement).open)) {
    await page.getByTestId('story-tuner-toggle').click()
  }
  return tuner
}

async function addBlock(page: Page, type: string) {
  const tools = page.getByTestId('golden-block-tools')
  const details = tools.locator('xpath=ancestor::details[1]')
  if (await details.count()) {
    if (!await details.evaluate((el) => (el as HTMLDetailsElement).open)) await tools.click()
  }
  await page.getByTestId(`lesson-add-${type}`).click()
}

test.describe('G1-U2 coordinate and motion lessons', () => {
  test('L01 desktop: up-before-right fails, reorder passes, save restores', async ({ page }) => {
    test.setTimeout(180_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    const slot = await openLesson(page, 'G1-U2-L01')
    await expect(slot).toHaveAttribute('data-step', 'coordinate-error')

    await runBlocked(page)
    await expectConclusion(page, '先向右走到 (60, 0)')

    await openTuner(page)
    await page.getByTestId('story-tuner-up-2').click()
    await runBlocked(page)
    await expectConclusion(page, '通过：')

    await showPane(page, 'stage')
    await expect(page.getByTestId('story-coordinate-grid')).toBeVisible()
    const fox = page.getByTestId('story-actor-fox')
    await expect(fox).toHaveAttribute('data-x', '60')
    await expect(fox).toHaveAttribute('data-y', '40')
    await page.screenshot({ path: '../../docs/product/g1-u2-story/evidence/L01-desktop.png', fullPage: true })

    // Guided level: add the two target-coordinate blocks, then save/reload.
    await showPane(page, 'code')
    await page.getByTestId('story-complete-step').click()
    await expect(slot).toHaveAttribute('data-step', 'coordinate-guided')
    await addBlock(page, 'story_set_x')
    await addBlock(page, 'story_set_y')
    await openTuner(page)
    await page.getByTestId('story-tuner-3-X').selectOption('60')
    await page.getByTestId('story-tuner-4-Y').selectOption('40')
    await runBlocked(page)
    await expectConclusion(page, '通过：')

    await page.getByTestId('ws-file-menu-button').click()
    await page.getByTestId('ws-file-save').click()
    await expect(page.getByTestId('ws-save-chip')).toContainText('已保存到本机')
    await page.reload()
    await expect(page.getByTestId('story-lesson-slot')).toHaveAttribute('data-step', 'coordinate-guided', { timeout: 90_000 })
    await openTuner(page)
    await expect(page.getByTestId('story-tuner-block-4')).toBeVisible()
  })

  test('L02 desktop: positive x misses the left treasure; -80 passes', async ({ page }) => {
    test.setTimeout(150_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await openLesson(page, 'G1-U2-L02')
    await runBlocked(page)
    await expectConclusion(page, '(-80, 20)')

    await openTuner(page)
    await page.getByTestId('story-tuner-1-X').selectOption('-80')
    await runBlocked(page)
    await expectConclusion(page, '通过：')
    await showPane(page, 'stage')
    await expect(page.getByTestId('story-actor-rabbit')).toHaveAttribute('data-x', '-80')
    await page.screenshot({ path: '../../docs/product/g1-u2-story/evidence/L02-desktop.png', fullPage: true })
  })

  test('L03 desktop: wrong relative order fails; right/up/right passes', async ({ page }) => {
    test.setTimeout(150_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await openLesson(page, 'G1-U2-L03')
    await runBlocked(page)
    await expectConclusion(page, '按顺序经过')
    await openTuner(page)
    await page.getByTestId('story-tuner-up-3').click()
    await runBlocked(page)
    await expectConclusion(page, '通过：')
    await showPane(page, 'stage')
    await expect(page.getByTestId('story-actor-fox')).toHaveAttribute('data-x', '100')
    await expect(page.getByTestId('story-actor-fox')).toHaveAttribute('data-y', '40')
    await page.screenshot({ path: '../../docs/product/g1-u2-story/evidence/L03-desktop.png', fullPage: true })
  })

  test('L04 desktop: equal speeds fail; fox speed 4 passes the same-time check', async ({ page }) => {
    test.setTimeout(150_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await openLesson(page, 'G1-U2-L04')
    await runBlocked(page)
    await expectConclusion(page, '给两位角色设置不同速度')
    await openTuner(page)
    await page.getByTestId('story-tuner-2-SPEED').selectOption('4')
    await runBlocked(page)
    await expectConclusion(page, '通过：')
    await showPane(page, 'stage')
    await expect(page.getByTestId('story-clock')).toBeVisible()
    await page.screenshot({ path: '../../docs/product/g1-u2-story/evidence/L04-desktop.png', fullPage: true })
  })

  test('L05 desktop: three turns leave the wrong heading; the fourth returns east', async ({ page }) => {
    test.setTimeout(150_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await openLesson(page, 'G1-U2-L05')
    await runBlocked(page)
    await expectConclusion(page, '依次转向')
    await addBlock(page, 'story_turn')
    await runBlocked(page)
    await expectConclusion(page, '通过：')
    await showPane(page, 'stage')
    await expect(page.getByTestId('story-actor-rabbit')).toHaveAttribute('data-rotation', '0')
    await page.screenshot({ path: '../../docs/product/g1-u2-story/evidence/L05-desktop.png', fullPage: true })
  })

  test('L06 desktop: result announced before finishing fails; reorder passes', async ({ page }) => {
    test.setTimeout(150_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await openLesson(page, 'G1-U2-L06')
    await runBlocked(page)
    await expectConclusion(page, '到达终点')
    await openTuner(page)
    await page.getByTestId('story-tuner-down-3').click()
    await page.getByTestId('story-tuner-down-4').click()
    await runBlocked(page)
    await expectConclusion(page, '通过：')
    await showPane(page, 'stage')
    await expect(page.getByTestId('story-clock')).toBeVisible()
    await expect(page.getByTestId('story-actor-rabbit')).toHaveAttribute('data-x', '80')
    await page.screenshot({ path: '../../docs/product/g1-u2-story/evidence/L06-desktop.png', fullPage: true })
  })

  for (const [width, height, label] of [[768, 1024, 'tablet'], [375, 812, 'phone']] as const) {
    test(`L01 ${label}: grid reorder and run in one real pane`, async ({ page }) => {
      test.setTimeout(180_000)
      await page.setViewportSize({ width, height })
      await openLesson(page, 'G1-U2-L01')
      await showPane(page, 'code')
      await runBlocked(page)
      await expectConclusion(page, '先向右走到 (60, 0)')
      await openTuner(page)
      await page.getByTestId('story-tuner-up-2').click()
      await runBlocked(page)
      await expectConclusion(page, '通过：')
      await showPane(page, 'stage')
      await expect(page.getByTestId('story-coordinate-grid')).toBeVisible()
      await expect(page.getByTestId('story-actor-fox')).toHaveAttribute('data-x', '60')
      await page.screenshot({ path: `../../docs/product/g1-u2-story/evidence/L01-${width}x${height}.png`, fullPage: true })
    })
  }
})
