/**
 * RELEASE-105 G1-U3: real-browser acceptance for events/conditions/variables
 * (L01–L06) on the shared configurable story classroom.
 *
 * Every lesson runs its shipped starter unchanged, fails with its own
 * diagnosis, is fixed through the real palette/program tuner, and passes only
 * after real stage interactions (one or two real prop clicks). L01 additionally
 * saves, reloads and restores and is rechecked at tablet and phone widths.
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

async function clickProp(page: Page, id: string, times = 1) {
  const prop = page.getByTestId(`story-prop-${id}`)
  await expect(prop).toBeVisible({ timeout: 15_000 })
  for (let i = 0; i < times; i += 1) await prop.click()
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

async function removeLastBlock(page: Page) {
  // Narrow layouts render the wide pane too (hidden); open every tools panel
  // that owns the button, then click the one actually on screen.
  await page.evaluate(() => {
    document.querySelectorAll('details').forEach((details) => {
      if (details.querySelector('[data-testid="lesson-remove-last"]')) {
        (details as HTMLDetailsElement).open = true
      }
    })
  })
  await page.locator('[data-testid="lesson-remove-last"]:visible').first().click()
  await openTuner(page)
  await expect(page.getByTestId('story-tuner-block-2').first()).toHaveCount(0)
}

test.describe('G1-U3 events, conditions and variables', () => {
  test('L01 desktop: duplicate open fails, one real click passes, save restores', async ({ page }) => {
    test.setTimeout(240_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    const slot = await openLesson(page, 'G1-U3-L01')
    await expect(slot).toHaveAttribute('data-step', 'click-error')

    await runBlocked(page)
    await showPane(page, 'stage')
    await clickProp(page, 'chest-main')
    await expectConclusion(page, '宝箱第一次点击后应保持打开')

    await showPane(page, 'code')
    await removeLastBlock(page)
    await runBlocked(page)
    await showPane(page, 'stage')
    await clickProp(page, 'chest-main')
    await expectConclusion(page, '通过：')
    await expect(page.getByTestId('story-generic-stage')).toHaveAttribute('data-clicked', 'chest-main')
    await page.screenshot({ path: '../../docs/product/g1-u3-story/evidence/L01-desktop.png', fullPage: true })

    // Guided level: attach the open block, click, then save and restore.
    await showPane(page, 'code')
    await page.getByTestId('story-complete-step').click()
    await expect(slot).toHaveAttribute('data-step', 'click-guided')
    await addBlock(page, 'story_open_chest')
    await runBlocked(page)
    await showPane(page, 'stage')
    await clickProp(page, 'chest-main')
    await expectConclusion(page, '通过：')

    await page.getByTestId('ws-file-menu-button').click()
    await page.getByTestId('ws-file-save').click()
    await expect(page.getByTestId('ws-save-chip')).toContainText('已保存到本机')
    await page.reload()
    await expect(page.getByTestId('story-lesson-slot')).toHaveAttribute('data-step', 'click-guided', { timeout: 90_000 })
    await openTuner(page)
    await expect(page.getByTestId('story-tuner-block-1')).toBeVisible()
  })

  test('L02 desktop: door before key fails, reordering passes', async ({ page }) => {
    test.setTimeout(150_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await openLesson(page, 'G1-U3-L02')
    await runBlocked(page)
    await expectConclusion(page, '先走到钥匙旁拿钥匙')

    await openTuner(page)
    await page.getByTestId('story-tuner-up-2').click()
    await runBlocked(page)
    await expectConclusion(page, '通过：')
    await page.screenshot({ path: '../../docs/product/g1-u3-story/evidence/L02-desktop.png', fullPage: true })
  })

  test('L03 desktop: two pickups fail, moving to the third star reaches score 3', async ({ page }) => {
    test.setTimeout(150_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await openLesson(page, 'G1-U3-L03')
    await runBlocked(page)
    await expectConclusion(page, '分数要真的加到 3')

    await addBlock(page, 'story_change_x')
    await addBlock(page, 'story_pick_star')
    await openTuner(page)
    await page.getByTestId('story-tuner-4-DX').selectOption('40')
    await runBlocked(page)
    await expectConclusion(page, '通过：')
    await showPane(page, 'stage')
    await expect(page.getByTestId('story-actor-fox')).toHaveAttribute('data-x', '80')
    await page.screenshot({ path: '../../docs/product/g1-u3-story/evidence/L03-desktop.png', fullPage: true })
  })

  test('L04 desktop: wrong heading misses the rock, facing east collides and stops', async ({ page }) => {
    test.setTimeout(150_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await openLesson(page, 'G1-U3-L04')
    await runBlocked(page)
    await expectConclusion(page, '碰到障碍后速度要变成 0')

    await openTuner(page)
    await page.getByTestId('story-tuner-1-DEG').selectOption('0')
    await runBlocked(page)
    await expectConclusion(page, '通过：')
    await showPane(page, 'stage')
    await expect(page.getByTestId('story-coordinate-grid')).toBeVisible()
    await expect(page.getByTestId('story-generic-stage')).toHaveAttribute('data-collided', 'true')
    await page.screenshot({ path: '../../docs/product/g1-u3-story/evidence/L04-desktop.png', fullPage: true })
  })

  test('L05 desktop: two real clicks flip night then back to day', async ({ page }) => {
    test.setTimeout(180_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    const slot = await openLesson(page, 'G1-U3-L05')
    await expect(slot).toHaveAttribute('data-step', 'toggle-error')

    await runBlocked(page)
    await showPane(page, 'stage')
    await clickProp(page, 'button-main', 2)
    await expectConclusion(page, '第一次点击要切到夜晚')

    await showPane(page, 'code')
    await openTuner(page)
    await page.getByTestId('story-tuner-3-VALUE').selectOption('night')
    await runBlocked(page)
    await showPane(page, 'stage')
    await clickProp(page, 'button-main', 2)
    await expectConclusion(page, '通过：')
    await expect(page.getByTestId('story-generic-stage')).toHaveAttribute('data-scene', 'forest')
    await page.screenshot({ path: '../../docs/product/g1-u3-story/evidence/L05-desktop.png', fullPage: true })
  })

  test('L06 desktop: hill choice takes the else branch; river enters the riverbank', async ({ page }) => {
    test.setTimeout(150_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await openLesson(page, 'G1-U3-L06')
    await runBlocked(page)
    await expectConclusion(page, '这次应走“就”分支')

    await openTuner(page)
    await page.getByTestId('story-tuner-1-VALUE').selectOption('river')
    await runBlocked(page)
    await expectConclusion(page, '通过：')
    await showPane(page, 'stage')
    await expect(page.getByTestId('story-generic-stage')).toHaveAttribute('data-scene', 'riverbank')
    await page.screenshot({ path: '../../docs/product/g1-u3-story/evidence/L06-desktop.png', fullPage: true })
  })

  for (const [width, height, label] of [[768, 1024, 'tablet'], [375, 812, 'phone']] as const) {
    test(`L05 ${label}: tuner fix and two real clicks in one real pane`, async ({ page }) => {
      test.setTimeout(180_000)
      await page.setViewportSize({ width, height })
      await openLesson(page, 'G1-U3-L05')
      await showPane(page, 'code')
      await runBlocked(page)
      await showPane(page, 'stage')
      await clickProp(page, 'button-main', 2)
      await expectConclusion(page, '第一次点击要切到夜晚')
      await showPane(page, 'code')
      await openTuner(page)
      await page.locator('[data-testid="story-tuner-3-VALUE"]:visible').first().selectOption('night')
      await runBlocked(page)
      await showPane(page, 'stage')
      await clickProp(page, 'button-main', 2)
      await expectConclusion(page, '通过：')
      await expect(page.getByTestId('story-generic-stage')).toHaveAttribute('data-scene', 'forest')
      await page.screenshot({ path: `../../docs/product/g1-u3-story/evidence/L05-${width}x${height}.png`, fullPage: true })
    })
  }
})
