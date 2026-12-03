/**
 * RELEASE-105 G1-U1: real-browser acceptance for the configurable story
 * classroom (L03–L06).
 *
 * Each lesson opens from its own route, the shipped starter is run unchanged
 * and must fail with the lesson's own diagnosis, then the child fixes the
 * program through the palette / program tuner, runs it again and the real
 * stage state is asserted. L03 additionally saves, reloads and restores.
 *
 * The dev server is addressed explicitly so this spec can run against the G1
 * worktree on port 3200 without changing the shared Playwright config.
 */
import { expect, test, type Page } from '@playwright/test'

const BASE = process.env.G1_E2E_BASE ?? 'http://127.0.0.1:3200'

async function openLesson(page: Page, lessonId: string) {
  await page.goto(`${BASE}/learn/story-lab/${lessonId}`)
  const slot = page.getByTestId('story-lesson-slot')
  await expect(slot).toBeVisible({ timeout: 60_000 })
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

test.describe('G1-U1 configurable story classroom', () => {
  test('L03 desktop: reversed scene starter fails, rebuild passes, save restores', async ({ page }) => {
    test.setTimeout(120_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    const slot = await openLesson(page, 'G1-U1-L03')
    await expect(slot).toHaveAttribute('data-step', 'scene-error')

    await runBlocked(page)
    await expectConclusion(page, '开场背景应为“forest”')

    // Rebuild: add the after-walk night scene, then retune the opening scene.
    await addBlock(page, 'story_switch_scene')
    const tuner = await openTuner(page)
    await expect(tuner.getByTestId('story-tuner-block-3')).toBeVisible()
    await page.getByTestId('story-tuner-1-SCENE').selectOption('forest')
    await page.getByTestId('story-tuner-3-SCENE').selectOption('night_forest')

    await runBlocked(page)
    await expectConclusion(page, '通过：')

    // Real stop: the stage must stop advancing, then the same program re-runs.
    await runBlocked(page)
    await expect(page.getByTestId('story-run-current')).toHaveText('运行中…')
    await page.getByTestId('story-stop-current').click()
    await expect(page.getByTestId('story-stop-current')).toBeDisabled()
    await expect(page.getByTestId('story-generic-stage')).toHaveAttribute('data-running', 'false')
    await runBlocked(page)
    await expect(page.getByTestId('story-run-current')).toHaveText('运行这一关', { timeout: 30_000 })
    await expectConclusion(page, '通过：')
    await showPane(page, 'stage')
    const stage = page.getByTestId('story-generic-stage')
    await expect(stage).toHaveAttribute('data-scene', 'night_forest')
    await expect(stage).toHaveAttribute('data-running', 'false')
    await expect(page.getByTestId('story-actor-fox')).toBeVisible()

    await page.getByTestId('story-complete-step').click()
    await expect(slot).toHaveAttribute('data-step', 'scene-guided')

    // Real local save + reload: the shell must restore this step's program.
    await page.getByTestId('ws-file-menu-button').click()
    await page.getByTestId('ws-file-save').click()
    await expect(page.getByTestId('ws-save-chip')).toContainText('已保存到本机')
    await page.reload()
    await expect(page.getByTestId('story-lesson-slot')).toHaveAttribute('data-step', 'scene-guided', { timeout: 60_000 })
    await openTuner(page)
    await expect(page.getByTestId('story-tuner-block-2')).toBeVisible()
    await expect(page.getByTestId('story-tuner-block-3')).toHaveCount(0)

    await page.screenshot({ path: '../../docs/product/g1-u1-story/evidence/L03-desktop.png', fullPage: true })
  })

  test('L04 desktop: say-before-enter starter fails, reorder passes, exit hides actor', async ({ page }) => {
    test.setTimeout(120_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    const slot = await openLesson(page, 'G1-U1-L04')
    await expect(slot).toHaveAttribute('data-step', 'enter-error')

    await runBlocked(page)
    await expectConclusion(page, '正确顺序是：先从舞台边上场')

    // [start, say, enter, exit] → move "enter" above "say".
    await openTuner(page)
    await page.getByTestId('story-tuner-up-2').click()
    await runBlocked(page)
    await expectConclusion(page, '通过：')
    await showPane(page, 'stage')
    await expect(page.getByTestId('story-actor-fox')).toHaveCount(0)
    await page.screenshot({ path: '../../docs/product/g1-u1-story/evidence/L04-desktop.png', fullPage: true })
  })

  test('L05 desktop: subtitle-after-dialogue fails, moving subtitle up passes', async ({ page }) => {
    test.setTimeout(120_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    const slot = await openLesson(page, 'G1-U1-L05')
    await expect(slot).toHaveAttribute('data-step', 'text-error')

    await runBlocked(page)
    await expectConclusion(page, '片头字幕要先出现')

    await openTuner(page)
    await page.getByTestId('story-tuner-up-2').click()
    await runBlocked(page)
    await expectConclusion(page, '通过：')
    await page.screenshot({ path: '../../docs/product/g1-u1-story/evidence/L05-desktop.png', fullPage: true })
  })

  test('L06 desktop: incomplete four-part story fails, adding meeting/conflict/ending passes', async ({ page }) => {
    test.setTimeout(150_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    const slot = await openLesson(page, 'G1-U1-L06')
    await expect(slot).toHaveAttribute('data-step', 'story-error')

    await runBlocked(page)
    await expectConclusion(page, '故事要完整')

    // Start from the guided program: add rabbit meeting, night conflict,
    // ending announcement in the order the story needs.
    await page.getByTestId('story-step-story-guided').click()
    await expect(slot).toHaveAttribute('data-step', 'story-guided')
    await addBlock(page, 'switch_character')
    await page.getByTestId('lesson-say-line-rabbit-meet').click()
    await addBlock(page, 'say_line')
    await page.getByTestId('lesson-say-line-end-happy').click()
    await addBlock(page, 'story_switch_scene')
    await addBlock(page, 'story_announce')

    await openTuner(page)
    await page.getByTestId('story-tuner-5-SCENE').selectOption('night_forest')
    await runBlocked(page)
    await expectConclusion(page, '通过：')
    await page.screenshot({ path: '../../docs/product/g1-u1-story/evidence/L06-desktop.png', fullPage: true })
  })

  for (const [width, height, label] of [[768, 1024, 'tablet'], [375, 812, 'phone']] as const) {
    test(`L03 ${label}: edit, run and save in one real pane`, async ({ page }) => {
      test.setTimeout(150_000)
      await page.setViewportSize({ width, height })
      await openLesson(page, 'G1-U1-L03')
      await showPane(page, 'code')

      await runBlocked(page)
      await expectConclusion(page, '开场背景应为“forest”')

      await addBlock(page, 'story_switch_scene')
      await openTuner(page)
      await page.getByTestId('story-tuner-1-SCENE').selectOption('forest')
      await page.getByTestId('story-tuner-3-SCENE').selectOption('night_forest')
      await runBlocked(page)
      await expectConclusion(page, '通过：')

      await showPane(page, 'stage')
      await expect(page.getByTestId('story-generic-stage')).toHaveAttribute('data-scene', 'night_forest')
      await page.screenshot({ path: `../../docs/product/g1-u1-story/evidence/L03-${width}x${height}.png`, fullPage: true })

      await showPane(page, 'code')
      await page.getByTestId('ws-file-menu-button').click()
      await page.getByTestId('ws-file-save').click()
      await expect(page.getByTestId('ws-save-chip')).toContainText('已保存到本机')
      await page.reload()
      await expect(page.getByTestId('story-lesson-slot')).toHaveAttribute('data-step', 'scene-error', { timeout: 60_000 })
      await openTuner(page)
      await expect(page.getByTestId('story-tuner-block-3')).toBeVisible()
    })
  }
})
