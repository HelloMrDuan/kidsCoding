/**
 * RELEASE-105 G1-U4: real-browser acceptance for story creation (L01–L06) on
 * the shared configurable story classroom.
 *
 * Every lesson runs its shipped starter unchanged, fails with its own
 * diagnosis, is fixed through the real palette/program tuner, and passes only
 * after the program really produces scenes, lines and events. L01 additionally
 * saves, reloads and restores; L04 is rechecked at tablet and phone widths.
 */
import { expect, test, type Page } from '@playwright/test'

const BASE = process.env.G1_E2E_BASE ?? 'http://127.0.0.1:3400'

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
  const tuner = page.locator('[data-testid="story-block-tuner"]:visible').first()
  if (!await tuner.evaluate((el) => (el as HTMLDetailsElement).open)) {
    await page.locator('[data-testid="story-tuner-toggle"]:visible').first().click()
  }
  return tuner
}

async function openBlockTools(page: Page) {
  const tools = page.getByTestId('golden-block-tools')
  const details = tools.locator('xpath=ancestor::details[1]')
  if (await details.count()) {
    if (!await details.evaluate((el) => (el as HTMLDetailsElement).open)) await tools.click()
  }
}

async function addBlock(page: Page, type: string) {
  await openBlockTools(page)
  await page.getByTestId(`lesson-add-${type}`).click()
}

test.describe('G1-U4 story creation', () => {
  test('L01 desktop: incomplete acts fail, added third act passes, save restores', async ({ page }) => {
    test.setTimeout(240_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    const slot = await openLesson(page, 'G1-U4-L01')
    await expect(slot).toHaveAttribute('data-step', 'acts-error')
    await expect(page.locator('[data-testid="story-read-task"]:visible').first()).toBeVisible()

    await runBlocked(page)
    await expectConclusion(page, '三幕要按')

    await addBlock(page, 'story_switch_scene')
    await addBlock(page, 'say_line')
    await openTuner(page)
    await page.getByTestId('story-tuner-6-SCENE').selectOption('forest')
    await page.getByTestId('story-tuner-7-LINE').selectOption('act3-line')
    await runBlocked(page)
    await expectConclusion(page, '通过：')
    await expect(page.getByTestId('story-generic-stage')).toHaveAttribute('data-scene', 'forest')
    await page.screenshot({ path: '../../docs/product/g1-u4-story/evidence/L01-desktop.png', fullPage: true })

    // Guided level: add the closing line, then save and restore.
    await page.getByTestId('story-complete-step').click()
    await expect(slot).toHaveAttribute('data-step', 'acts-guided')
    await addBlock(page, 'say_line')
    await openTuner(page)
    await page.getByTestId('story-tuner-7-LINE').selectOption('act3-line')
    await runBlocked(page)
    await expectConclusion(page, '通过：')

    await page.getByTestId('ws-file-menu-button').click()
    await page.getByTestId('ws-file-save').click()
    await expect(page.getByTestId('ws-save-chip')).toContainText('已保存到本机')
    await page.reload()
    await expect(page.getByTestId('story-lesson-slot')).toHaveAttribute('data-step', 'acts-guided', { timeout: 90_000 })
    await openTuner(page)
    await expect(page.getByTestId('story-tuner-block-7')).toBeVisible()
  })

  test('L02 desktop: wrong backdrop fails, tuning to the treehouse passes', async ({ page }) => {
    test.setTimeout(150_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await openLesson(page, 'G1-U4-L02')
    await runBlocked(page)
    await expectConclusion(page, 'forest → treehouse → riverbank')

    await openTuner(page)
    await page.getByTestId('story-tuner-4-SCENE').selectOption('treehouse')
    await runBlocked(page)
    await expectConclusion(page, '通过：')
    await expect(page.getByTestId('story-generic-stage')).toHaveAttribute('data-scene', 'riverbank')
    await page.screenshot({ path: '../../docs/product/g1-u4-story/evidence/L02-desktop.png', fullPage: true })
  })

  test('L03 desktop: all-fox lines fail, real switches assign rabbit and bird', async ({ page }) => {
    test.setTimeout(180_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await openLesson(page, 'G1-U4-L03')
    await runBlocked(page)
    await expectConclusion(page, '真的由兔子说出')

    await addBlock(page, 'switch_character')
    await addBlock(page, 'switch_character')
    await openTuner(page)
    await page.getByTestId('story-tuner-up-4').click()
    await page.getByTestId('story-tuner-up-3').click()
    await page.getByTestId('story-tuner-up-5').click()
    await runBlocked(page)
    await expectConclusion(page, '通过：')
    await page.screenshot({ path: '../../docs/product/g1-u4-story/evidence/L03-desktop.png', fullPage: true })
  })

  test('L04 desktop: speaking before entering fails, moving the entrance up passes', async ({ page }) => {
    test.setTimeout(150_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await openLesson(page, 'G1-U4-L04')
    await runBlocked(page)
    await expectConclusion(page, '先从舞台边上场')

    await openTuner(page)
    await page.getByTestId('story-tuner-up-3').click()
    await runBlocked(page)
    await expectConclusion(page, '通过：')
    await page.screenshot({ path: '../../docs/product/g1-u4-story/evidence/L04-desktop.png', fullPage: true })
  })

  test('L05 desktop: result announced too early fails, moving it after the run passes', async ({ page }) => {
    test.setTimeout(150_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await openLesson(page, 'G1-U4-L05')
    await runBlocked(page)
    await expectConclusion(page, '要等角色真的到达终点')

    await openTuner(page)
    await page.getByTestId('story-tuner-down-1').click()
    await runBlocked(page)
    await expectConclusion(page, '通过：')
    await expect(page.getByTestId('story-actor-rabbit')).toHaveAttribute('data-x', '40')
    await page.screenshot({ path: '../../docs/product/g1-u4-story/evidence/L05-desktop.png', fullPage: true })
  })

  test('L06 desktop: missing riverbank act fails, third act and finale pass', async ({ page }) => {
    test.setTimeout(150_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await openLesson(page, 'G1-U4-L06')
    await runBlocked(page)
    await expectConclusion(page, '三幕要按')

    await addBlock(page, 'story_switch_scene')
    await addBlock(page, 'story_announce')
    await openTuner(page)
    await page.getByTestId('story-tuner-7-SCENE').selectOption('riverbank')
    await page.getByTestId('story-tuner-8-LINE').selectOption('premiere-final')
    await runBlocked(page)
    await expectConclusion(page, '通过：')
    await expect(page.getByTestId('story-generic-stage')).toHaveAttribute('data-scene', 'riverbank')
    await page.screenshot({ path: '../../docs/product/g1-u4-story/evidence/L06-desktop.png', fullPage: true })
  })

  for (const [width, height, label] of [[768, 1024, 'tablet'], [375, 812, 'phone']] as const) {
    test(`L04 ${label}: tuner reorder in one real pane`, async ({ page }) => {
      test.setTimeout(180_000)
      await page.setViewportSize({ width, height })
      await openLesson(page, 'G1-U4-L04')
      await showPane(page, 'code')
      await runBlocked(page)
      await showPane(page, 'stage')
      await expectConclusion(page, '先从舞台边上场')
      await showPane(page, 'code')
      await openTuner(page)
      await page.locator('[data-testid="story-tuner-up-3"]:visible').first().click()
      await runBlocked(page)
      await showPane(page, 'stage')
      await expectConclusion(page, '通过：')
      await page.screenshot({ path: `../../docs/product/g1-u4-story/evidence/L04-${width}x${height}.png`, fullPage: true })
    })
  }
})
