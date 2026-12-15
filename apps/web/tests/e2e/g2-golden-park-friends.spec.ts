import { mkdir, readFile } from 'node:fs/promises'
import { expect, test, type FrameLocator, type Locator, type Page } from '@playwright/test'
import JSZip from 'jszip'
import { cancelCreateLeave } from './_fixtures/cancel-create-leave'

const courseUrl = '/learn/scratch-lab/G2-U1-L01/golden'
const legacyCourseUrl = '/learn/scratch-lab/G2-U1-L01'
const LEGACY_DATABASE = 'kidscoding-scratch-g2-v1'
const LEGACY_STORE = 'projects'
const OLD_MARKER = '旧课堂存档里的旧作品'
const gui = (page: Page) => page.frameLocator('iframe[title="Scratch 完整课程编辑器"]')
const script = (frame: FrameLocator) => frame.locator('svg.blocklySvg .blocklyBlockCanvas').first()
const check = (page: Page) => page.getByRole('button', { name: '检查任务' })

async function openCourse(page: Page) {
  await page.goto(courseUrl)
  await expect(check(page)).toBeEnabled({ timeout: 45_000 })
  await expect(gui(page).getByRole('button', { name: 'Start project' })).toBeVisible()
}

async function editText(workspace: Locator, original: string, updated: string) {
  await workspace.getByText(original, { exact: true }).click()
  const input = gui(workspace.page()).locator('input.blocklyHtmlInput')
  await input.fill(updated)
  await input.press('Enter')
  await expect(workspace.getByText(updated, { exact: true })).toBeVisible()
}

async function exportProject(page: Page) {
  const received = page.waitForEvent('download')
  await page.getByRole('button', { name: '导出 .sb3' }).click()
  const download = await received
  return readFile((await download.path())!)
}

/** Counts the legacy old-classroom archives still stored in this browser. */
const legacyArchiveCount = (page: Page) =>
  page.evaluate(async ({ name, store }) => {
    const open = indexedDB.open(name, 1)
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      open.onsuccess = () => resolve(open.result)
      open.onerror = () => reject(open.error)
    })
    try {
      return await new Promise<number>((resolve, reject) => {
        const count = db.transaction(store, 'readonly').objectStore(store).count()
        count.onsuccess = () => resolve(count.result)
        count.onerror = () => reject(count.error)
      })
    } finally {
      db.close()
    }
  }, { name: LEGACY_DATABASE, store: LEGACY_STORE })

/** Seeds the old G2 classroom's real archive store, exactly as the retired lab left it. */
async function seedLegacyArchive(page: Page, lessonId: string, base64: string) {
  await page.evaluate(async ({ name, store, key, encoded }) => {
    const binary = atob(encoded)
    const bytes = new Uint8Array(binary.length)
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
    const open = indexedDB.open(name, 1)
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      open.onupgradeneeded = () => {
        if (!open.result.objectStoreNames.contains(store)) open.result.createObjectStore(store)
      }
      open.onsuccess = () => resolve(open.result)
      open.onerror = () => reject(open.error)
    })
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(store, 'readwrite')
        tx.objectStore(store).put({ archive: bytes.buffer, savedAt: '2026-01-01T00:00:00.000Z' }, key)
        tx.oncomplete = () => resolve()
        tx.onerror = () => reject(tx.error)
        tx.onabort = () => reject(tx.error)
      })
    } finally {
      db.close()
    }
  }, { name: LEGACY_DATABASE, store: LEGACY_STORE, key: lessonId, encoded: base64 })
}

async function advance(page: Page, feedback: string) {
  await check(page).click()
  await expect(page.getByRole('status')).toContainText(feedback, { timeout: 25_000 })
}

/** The guide (with the prediction control) starts closed; open it only when needed. */
async function openGuide(page: Page) {
  const prediction = page.getByLabel('在舞台上点一下小鸟，会是谁说话？')
  if (!(await prediction.isVisible())) {
    await page.getByRole('button', { name: '任务指引' }).click()
  }
}

async function closeGuide(page: Page) {
  const button = page.getByRole('button', { name: '收起指引' })
  if (await button.isVisible()) await button.click()
}

/** Activity 1 of this course asks the learner to predict, then check. */
async function predictAndCheck(page: Page) {
  await openGuide(page)
  await page.getByLabel('在舞台上点一下小鸟，会是谁说话？').selectOption('小鸟说话')
  await advance(page, '点小鸟，它说“叽叽！我想回到鸟窝。”')
}

/** Moves the bird into the nest (x 110, y 60) through the exported project's own blocks. */
async function moveBirdIntoNest(page: Page) {
  const frame = gui(page)
  await closeGuide(page)
  await frame.getByRole('button', { name: '小鸟', exact: true }).click()
  const workspace = script(frame)
  await editText(workspace, '110', '60')
  await editText(workspace, '-150', '110')
  await closeGuide(page)
}

async function finishParkFriends(page: Page) {
  await predictAndCheck(page)
  await moveBirdIntoNest(page)
  await advance(page, '真的落进了鸟窝')
  await advance(page, '舞台没有 x、y')
  await closeGuide(page)
  await gui(page).getByRole('button', { name: '小橘猫', exact: true }).click()
  await editText(script(gui(page)), '你好！我是小橘猫。', '快看，小鸟回到了树上的鸟窝！')
  await advance(page, '这是你自己写的开场白')
  await expect(page.getByText('公园新朋友完成')).toBeVisible()
}

for (const [width, height] of [[1440, 900], [1366, 768], [768, 1024], [375, 812]]) {
  test(`G2 Park friends displays native Scratch and judges the starter at ${width}×${height}`, async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width, height }, hasTouch: width <= 768, deviceScaleFactor: 1,
      ...(width === 375 ? { isMobile: true } : {}),
    })
    try {
      const page = await context.newPage()
      await openCourse(page)
      await predictAndCheck(page)
      await advance(page, '还不在这棵树的鸟窝里')
      await closeGuide(page)
      const start = gui(page).getByRole('button', { name: 'Start project' })
      if (width <= 768) await start.tap()
      else await start.click()
      await expect(gui(page).getByRole('button', { name: 'Stop project' })).toBeVisible()
      await expect(gui(page).getByRole('region', { name: 'Stage', exact: true })).toBeVisible()
      const hostSize = await gui(page).locator('html').evaluate(node => ({ width: node.scrollWidth, viewport: node.clientWidth }))
      expect(hostSize.width).toBeLessThanOrEqual(hostSize.viewport)
      if (process.env.GOLDEN_EVIDENCE_DIR) {
        await mkdir(process.env.GOLDEN_EVIDENCE_DIR, { recursive: true })
        await page.screenshot({ path: `${process.env.GOLDEN_EVIDENCE_DIR}/${width}x${height}.png` })
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    } finally {
      await context.close()
    }
  })
}

test('G2 Park friends judges native Scratch edits, saves and reopens the archive', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/learn/catalog/G2-U1-L01')
  await page.getByTestId('scratch-trial-entry').click()
  await expect(page).toHaveURL(new RegExp(courseUrl + '$'))
  await expect(check(page)).toBeEnabled({ timeout: 45_000 })
  await expect(gui(page).getByRole('button', { name: 'Start project' })).toBeVisible()

  await advance(page, '先选择你的预测')
  await finishParkFriends(page)
  const file = await exportProject(page)
  const archive = await JSZip.loadAsync(file)
  const project = JSON.parse(await archive.file('project.json')!.async('string'))
  const bird = project.targets.find((target: { name: string }) => target.name === '小鸟')
  expect(bird.blocks.bird_goto.inputs.X[1][1]).toBe('110')
  expect(bird.blocks.bird_goto.inputs.Y[1][1]).toBe('60')
  expect(await archive.file('project.json')!.async('string')).toContain('快看，小鸟回到了树上的鸟窝！')
  expect(project.targets.find((target: { isStage: boolean }) => target.isStage)).not.toHaveProperty('x')

  await page.getByRole('button', { name: '保存', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('作品已保存到本机')
  await page.reload()
  await expect(check(page)).toBeEnabled({ timeout: 45_000 })
  await expect(page.getByText('公园新朋友完成')).toBeVisible()
  await page.getByRole('link', { name: '返回' }).click()
  await openCourse(page)
  await expect(page.getByText('公园新朋友完成')).toBeVisible()

  await closeGuide(page)
  await gui(page).getByRole('button', { name: '小橘猫', exact: true }).click()
  await editText(script(gui(page)), '快看，小鸟回到了树上的鸟窝！', '你好！我是小橘猫。')
  await expect(page.getByText(/当前作品待重新检查/)).toBeVisible()
  await page.getByRole('button', { name: '保存', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('作品已保存到本机')
  await page.reload()
  await expect(check(page)).toBeEnabled({ timeout: 45_000 })
  await expect(page.getByText(/历史成就/)).toBeVisible()
  await expect(page.getByText('公园新朋友完成')).toHaveCount(0)

  await advance(page, '把“说”的文字改成你自己的开场白')
  await closeGuide(page)
  await gui(page).getByRole('button', { name: '小橘猫', exact: true }).click()
  await editText(script(gui(page)), '你好！我是小橘猫。', '快看，小鸟回到了树上的鸟窝！')
  await advance(page, '这是你自己写的开场白')
  await expect(page.getByText('公园新朋友完成')).toBeVisible()
  await page.locator('input[accept=".sb3"]').setInputFiles({ name: 'saved.sb3', mimeType: 'application/octet-stream', buffer: file })
  await expect(page.getByRole('status')).toContainText('作品已导入')
  await openGuide(page)
  await page.getByLabel('在舞台上点一下小鸟，会是谁说话？').selectOption('小鸟说话')
  await advance(page, '点小鸟，它说')
})

test('G2 old classroom archives still restore, export and import into the golden workbench', async ({ page }) => {
  test.setTimeout(300_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await openCourse(page)

  // A real .sb3 from this workbench's own starter, carrying a unique old-work
  // marker so every later export proves it is this archive and not the sample.
  const starter = await exportProject(page)
  const archive = await JSZip.loadAsync(starter)
  const projectJson = await archive.file('project.json')!.async('string')
  const marked = projectJson.replaceAll('你好！我是小橘猫。', OLD_MARKER)
  expect(marked).not.toBe(projectJson)
  archive.file('project.json', marked)
  const legacyBytes = await archive.generateAsync({ type: 'nodebuffer' })

  await seedLegacyArchive(page, 'G2-U1-L01', legacyBytes.toString('base64'))
  expect(await legacyArchiveCount(page)).toBe(1)

  // The retired lab route still restores and exports that historical archive.
  await page.goto(legacyCourseUrl)
  await expect(page.getByText('已恢复本机保存的真实 Scratch .sb3 作品，可以继续编辑。')).toBeVisible({ timeout: 120_000 })
  const oldExport = page.getByTestId('g2-export-sb3')
  await expect(oldExport).toBeEnabled({ timeout: 120_000 })
  const oldDownload = page.waitForEvent('download')
  await oldExport.click()
  const oldFile = await readFile((await (await oldDownload).path())!)
  const oldZip = await JSZip.loadAsync(oldFile)
  expect(await oldZip.file('project.json')!.async('string')).toContain(OLD_MARKER)
  // Reading and exporting must never delete or rewrite the legacy archive.
  expect(await legacyArchiveCount(page)).toBe(1)

  // The migrated workbench links to that old classroom so the archive stays discoverable.
  await page.goto(courseUrl)
  await expect(check(page)).toBeEnabled({ timeout: 45_000 })
  const legacyLink = page.getByRole('link', { name: '旧课堂作品' })
  await expect(legacyLink).toHaveAttribute('href', legacyCourseUrl)
  await page.getByRole('button', { name: '任务指引' }).click()
  await expect(page.getByTestId('legacy-lab-note')).toContainText('旧课堂')
  await legacyLink.click()
  await expect(page).toHaveURL(new RegExp(legacyCourseUrl + '$'))
  await page.goBack()
  await expect(check(page)).toBeEnabled({ timeout: 45_000 })

  // Importing the old export into the golden workbench really loads it.
  await page.locator('input[accept=".sb3"]').setInputFiles({
    name: 'old-classroom.sb3', mimeType: 'application/octet-stream', buffer: oldFile,
  })
  await expect(page.getByRole('status')).toContainText('作品已导入')
  const reExported = await exportProject(page)
  expect(await (await JSZip.loadAsync(reExported)).file('project.json')!.async('string')).toContain(OLD_MARKER)
  expect(await legacyArchiveCount(page)).toBe(1)
})

test('G2 Park friends reports a blocked local write and saves when retried', async ({ page }) => {
  await openCourse(page)
  await page.evaluate(() => {
    const original = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (...args: Parameters<typeof original>) {
      if (this.transaction.db.name === 'kidscoding-scratch-course-projects') {
        IDBObjectStore.prototype.put = original
        this.transaction.abort()
        return {} as ReturnType<typeof original>
      }
      return original.apply(this, args)
    }
  })
  const save = page.getByRole('button', { name: '保存', exact: true })
  await save.click()
  await expect(page.locator('.kc-scratch-course-status[role="alert"]')).toContainText('操作失败')
  await save.click()
  await expect(page.getByRole('status')).toContainText('作品已保存到本机')
  await page.reload()
  await expect(check(page)).toBeEnabled({ timeout: 45_000 })
  await advance(page, '先选择你的预测')
})

test('G2 Park friends protects an unsaved edit on Back, site navigation and reload', async ({ page }) => {
  await page.goto('/learn/catalog/G2-U1-L01')
  await page.getByTestId('scratch-trial-entry').click()
  await expect(check(page)).toBeEnabled({ timeout: 45_000 })
  const address = page.url()
  await closeGuide(page)
  await gui(page).getByRole('button', { name: '小橘猫', exact: true }).click()
  await editText(script(gui(page)), '你好！我是小橘猫。', '我改了一句还没保存的话。')
  await expect(page.getByText(/有改动未保存/)).toBeVisible()
  await cancelCreateLeave(page, () => page.evaluate(() => { setTimeout(() => history.back(), 0) }))
  await expect(page.getByTestId('kc-app-shell')).toHaveCount(0)
  await cancelCreateLeave(page, () => page.getByRole('link', { name: '返回', exact: true }).click())
  await cancelCreateLeave(page, () => page.evaluate(() => { setTimeout(() => location.reload(), 0) }))
  await expect(page).toHaveURL(address)
  await expect(script(gui(page)).getByText('我改了一句还没保存的话。', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: '保存', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('作品已保存到本机')
  await page.goBack()
  await expect(page).toHaveURL(/\/learn\/catalog\/G2-U1-L01$/)
  await page.goForward()
  await expect(check(page)).toBeEnabled({ timeout: 45_000 })
  await advance(page, '先选择你的预测')
})
