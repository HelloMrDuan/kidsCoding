import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import {
  checkButton, editField, gui, pickDropdown, screenshotIfRequested, selectPrediction,
  selectSprite, selectStage, status, workspace,
} from './_fixtures/scratch-golden-edit'
import { openG2Lab, selectTarget } from './scratch-g2-helpers'
import { expectUnifiedCompletion } from './_fixtures/unified-completion'

const lessonId = 'G2-U1-L02'
const legacyUrl = `/learn/scratch-lab/${lessonId}`
const courseUrl = `${legacyUrl}/golden`
const cat = '小橘猫'
const bird = '小鸟'
const prediction = /小橘猫现在是“站立”造型/
const completion = (page: Page) => page.getByRole('heading', { name: '角色换造型完成', exact: true })
const costumeBlock = (page: Page) => workspace(gui(page)).locator('.looks_switchcostumeto')
const catRepeat = (page: Page, times: string) =>
  workspace(gui(page)).locator('.control_repeat').getByText(times, { exact: true })

async function waitForCourse(page: Page) {
  await expect(checkButton(page)).toBeEnabled({ timeout: 45_000 })
  await expect(gui(page).getByRole('button', { name: 'Start project' })).toBeVisible()
}

async function enterFromCatalog(page: Page) {
  await page.goto(`/learn/catalog/${lessonId}`)
  await page.getByTestId('scratch-trial-entry').click()
  await expect(page).toHaveURL(new RegExp(`${courseUrl}$`))
  await waitForCourse(page)
}

async function checkStep(page: Page, feedback: string, step: number) {
  await checkButton(page).click()
  await expect(status(page)).toContainText(feedback, { timeout: 25_000 })
  await expect(page.getByText(`第 ${step} / 5 关`)).toBeVisible()
}

async function closeGuide(page: Page) {
  const close = page.getByRole('button', { name: '收起指引' })
  if (await close.isVisible()) await close.click()
}

async function editCostume(page: Page, sprite: string, costume: string) {
  await closeGuide(page)
  await selectSprite(gui(page), sprite)
  await pickDropdown(gui(page), costumeBlock(page), costume)
  await expect(page.getByText(/有改动未保存/)).toBeVisible()
}

async function editCatRepeat(page: Page, from: string, to: string) {
  await closeGuide(page)
  await selectSprite(gui(page), cat)
  await editField(page, catRepeat(page, from), to)
  await expect(catRepeat(page, to)).toBeVisible()
  await expect(page.getByText(/有改动未保存/)).toBeVisible()
}

async function saveAndReload(page: Page) {
  await page.getByRole('button', { name: '保存', exact: true }).click()
  await expect(status(page)).toContainText('作品已保存到本机')
  await page.reload()
  await waitForCourse(page)
}

async function openLegacyArchive(page: Page, times: string) {
  const link = page.getByRole('link', { name: '旧课堂作品' })
  await expect(link).toHaveAttribute('href', legacyUrl)
  await link.click()
  await expect(page).toHaveURL(new RegExp(`${legacyUrl}$`))
  await expect(page.getByTestId('g2-local-save-status')).toContainText('已恢复本机保存的真实 Scratch .sb3', { timeout: 120_000 })
  await selectTarget(page, cat)
  await expect(page.getByTestId('g2-edit-times')).toHaveValue(times)
}

for (const [width, height] of [[1440, 900], [1366, 768], [768, 1024], [375, 812]]) {
  test(`G2 Cat costumes opens native Scratch and runs at ${width}×${height}`, async ({ browser }) => {
    const touch = width <= 768
    const context = await browser.newContext({
      viewport: { width, height }, deviceScaleFactor: 1, hasTouch: touch, isMobile: width === 375,
    })
    try {
      const page = await context.newPage()
      await enterFromCatalog(page)
      await selectPrediction(page, prediction, '变成挥手')
      await checkStep(page, '从“站立”换成了“挥手”', 2)
      await checkStep(page, '绿旗后小橘猫是“站立”', 2)
      await closeGuide(page)

      const frame = gui(page)
      const start = frame.getByRole('button', { name: 'Start project' })
      if (touch) await start.tap()
      else await start.click()
      await expect(frame.getByRole('button', { name: 'Stop project' })).toBeVisible()
      await expect(frame.getByRole('region', { name: 'Stage', exact: true })).toBeVisible()
      const host = await frame.locator('html').evaluate(node => ({ width: node.scrollWidth, viewport: node.clientWidth }))
      expect(host.width).toBeLessThanOrEqual(host.viewport)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
      await screenshotIfRequested(page, `g2-u1-l02-${width}x${height}`)
    } finally {
      await context.close()
    }
  })
}

test('G2 Cat costumes verifies native cat and bird edits, restores progress, and rechecks an invalidated work', async ({ page }) => {
  test.setTimeout(180_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await enterFromCatalog(page)

  await checkStep(page, '先选择你的预测', 1)
  await selectPrediction(page, prediction, '保持站立')
  await checkStep(page, '从“站立”换成了“挥手”', 2)
  await expect(status(page)).toContainText('你的预测：保持站立')

  await checkStep(page, '绿旗后小橘猫是“站立”', 2)
  await editCostume(page, cat, '挥手')
  await checkStep(page, '绿旗后小橘猫是“挥手”', 3)
  await checkStep(page, '点一次小橘猫，造型换了 1 次', 3)
  await editCatRepeat(page, '1', '3')
  await checkStep(page, '造型换了 3 次', 4)

  await closeGuide(page)
  await selectStage(gui(page))
  await checkStep(page, '舞台只有背景', 5)
  await checkStep(page, '绿旗后小鸟是“收翅”', 5)
  await expect(completion(page)).toHaveCount(0)
  await editCostume(page, bird, '展翅')
  await checkStep(page, '绿旗后小鸟是“展翅”', 5)
  await expect(completion(page)).toBeVisible()
  // OPS-082: G2 Golden 发布阶段已登记统一进度。
  await expectUnifiedCompletion(page, 'G2-U1-L02')
  await screenshotIfRequested(page, 'g2-u1-l02-completed')

  await saveAndReload(page)
  await expect(completion(page)).toBeVisible()
  await closeGuide(page)
  await selectSprite(gui(page), bird)
  await expect(costumeBlock(page).getByText('展翅', { exact: true })).toBeVisible()

  // The final check must still require the cat's dance when the bird spreads its wings.
  await editCatRepeat(page, '3', '1')
  await expect(page.getByText(/当前作品待重新检查/)).toBeVisible()
  await checkStep(page, '绿旗后小鸟是“展翅”', 5)
  await expect(completion(page)).toHaveCount(0)
  await saveAndReload(page)
  await expect(page.getByText(/历史成就/)).toBeVisible()
  await expect(completion(page)).toHaveCount(0)

  await editCatRepeat(page, '1', '3')
  await checkStep(page, '绿旗后小鸟是“展翅”', 5)
  await expect(completion(page)).toBeVisible()
})

test('G2 Cat costumes restores, exports, and explicitly imports the same lesson’s legacy archive', async ({ page }) => {
  test.setTimeout(300_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  const legacyTimes = '5'

  // Save a distinctive project through the old classroom's own IndexedDB flow.
  await openG2Lab(page, lessonId)
  await selectTarget(page, cat)
  await page.getByTestId('g2-edit-times').fill(legacyTimes)
  await page.getByTestId('g2-apply-blocks').click()
  await expect(page.getByTestId('g2-local-save-status')).toContainText('已在本机自动保存真实 Scratch .sb3', { timeout: 30_000 })

  await enterFromCatalog(page)
  await selectSprite(gui(page), cat)
  await expect(catRepeat(page, '1')).toBeVisible()
  await page.getByRole('button', { name: '任务指引' }).click()
  await expect(page.getByTestId('legacy-lab-note')).toContainText('旧课堂')
  await openLegacyArchive(page, legacyTimes)

  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 60_000 }),
    page.getByTestId('g2-export-sb3').click(),
  ])
  await expect(page.getByTestId('g2-export-status')).toContainText(`小橘猫 TIMES=${legacyTimes}`)
  const file = await readFile(await download.path())

  await page.goBack()
  await expect(page).toHaveURL(new RegExp(`${courseUrl}$`))
  await waitForCourse(page)
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    page.getByRole('button', { name: '导入 .sb3' }).click(),
  ])
  await chooser.setFiles({ name: download.suggestedFilename(), mimeType: 'application/octet-stream', buffer: file })
  await expect(status(page)).toContainText('作品已导入', { timeout: 45_000 })

  await editCatRepeat(page, legacyTimes, '3')
  await saveAndReload(page)
  await selectSprite(gui(page), cat)
  await expect(catRepeat(page, '3')).toBeVisible()
  await openLegacyArchive(page, legacyTimes)
})
