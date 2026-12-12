import { mkdir } from 'node:fs/promises'
import { expect, test, type FrameLocator, type Locator, type Page } from '@playwright/test'

import { checkOnce, editAndLand, trackProjectChanges } from './_fixtures/scratch-edit-landed'

/**
 * OPS-088：G2-U1-L03 课后练习迁移到已认可的 golden 工作台。
 *
 * 与正式课堂同一个 ScratchCourseEditor / 真实 Scratch GUI / 真实 VM 判定，
 * 只换成一节练习目标并使用独立作品键。这里用真实 Chrome 验证：
 * 真实运行的正反例与恢复、两阶段进阶判定、创作台词、旧实验台草稿迁移、
 * 刷新恢复以及四个断点无横向溢出。
 */
const LESSON = 'G2-U1-L03'
const GOLDEN = `/learn/scratch-lab/${LESSON}/golden`
const OLD_DB = 'kidscoding-scratch-g2-v1'
const NEW_DB = 'kidscoding-scratch-course-projects'

const url = (kind: string) => `/learn/practice/${LESSON}?exercise=${encodeURIComponent(`${LESSON}/${kind}`)}`
const gui = (page: Page) => page.frameLocator('iframe[title="Scratch 完整课程编辑器"]')
const script = (frame: FrameLocator) => frame.locator('svg.blocklySvg .blocklyBlockCanvas').first()
const check = (page: Page) => page.getByRole('button', { name: '检查任务' })
const status = (page: Page) => page.getByRole('status')

async function openPractice(page: Page, kind: string) {
  await page.goto(url(kind))
  await expect(page.locator(`[data-testid="practice-runner-${kind}"][data-practice="true"]`)).toBeVisible({ timeout: 45_000 })
  await expect(check(page)).toBeEnabled({ timeout: 60_000 })
  await expect(gui(page).getByRole('button', { name: 'Start project' })).toBeVisible()
}

async function revealWorkspace(page: Page) {
  const collapse = page.getByRole('button', { name: '收起指引' })
  if (await collapse.isVisible().catch(() => false)) await collapse.click()
}

// Every check after an edit waits until that edit's `project-changed` has reached
// the editor, then checks once; the editor's mid-check refusal fails the test.
test.beforeEach(async ({ page }) => { await trackProjectChanges(page) })

async function checkAfterEdit(page: Page, expected: string, timeout = 30_000) {
  await checkOnce(page, expected, timeout)
}

async function editText(page: Page, workspace: Locator, original: string, updated: string) {
  await editAndLand(page, async () => {
    await workspace.getByText(original, { exact: true }).click()
    const input = gui(page).locator('input.blocklyHtmlInput')
    await input.fill(updated)
    await input.press('Enter')
    await expect(workspace.getByText(updated, { exact: true })).toBeVisible()
  })
}

async function selectMenu(page: Page, workspace: Locator, original: string, updated: string) {
  await editAndLand(page, async () => {
    await workspace.getByText(original, { exact: true }).click()
    await gui(page).getByRole('option', { name: updated, exact: true }).click()
    await expect(workspace.getByText(updated, { exact: true })).toBeVisible()
  })
}

async function selectStage(page: Page) {
  await gui(page).getByLabel('Target pane').getByText('舞台', { exact: true }).click()
}

async function addChirp(page: Page) {
  await gui(page).getByRole('button', { name: '小鸟', exact: true }).click()
  await selectMenu(page, script(gui(page)), '叽叽', '啾啾')
}

async function ringOnce(page: Page) {
  await selectStage(page)
  await selectMenu(page, script(gui(page)), '夜晚森林', '绿色草地')
  await editText(page, script(gui(page)), '3', '1')
}

async function expectBackToGolden(page: Page) {
  const links = page.getByRole('link', { name: '回课堂' })
  await expect(links.first()).toBeVisible()
  const hrefs = await links.evaluateAll(nodes => nodes.map(node => node.getAttribute('href')))
  expect(hrefs.length).toBeGreaterThan(0)
  for (const href of hrefs) expect(href).toBe(GOLDEN)
}

type StoredProject = { archiveByteLength: number | null; revision: number; stepIndex: number }

/** Read one archive store as plain JSON so no ArrayBuffer crosses the CDP boundary. */
async function dumpStore(page: Page, database: string) {
  return page.evaluate(async (dbName) => {
    return new Promise<{ keys: string[]; values: StoredProject[] }>((resolve, reject) => {
      const open = indexedDB.open(dbName, 1)
      open.onupgradeneeded = () => { if (!open.result.objectStoreNames.contains('projects')) open.result.createObjectStore('projects') }
      open.onsuccess = () => {
        const db = open.result
        const tx = db.transaction('projects', 'readonly')
        const store = tx.objectStore('projects')
        const keys = store.getAllKeys()
        const values = store.getAll()
        tx.oncomplete = () => {
          db.close()
          resolve({
            keys: keys.result.map(key => JSON.stringify(key)),
            values: values.result.map(value => ({
              archiveByteLength: value.archive instanceof ArrayBuffer ? value.archive.byteLength : null,
              revision: typeof value.revision === 'number' ? value.revision : -1,
              stepIndex: typeof value.stepIndex === 'number' ? value.stepIndex : -1,
            })),
          })
        }
        tx.onerror = () => { db.close(); reject(tx.error) }
      }
      open.onerror = () => reject(open.error)
    })
  }, database)
}

for (const [width, height] of [[1440, 900], [1366, 768], [768, 1024], [375, 812]]) {
  test(`OPS-088 G2 golden practice keeps the accepted workbench at ${width}×${height}`, async ({ browser }, testInfo) => {
    const context = await browser.newContext({
      viewport: { width, height }, hasTouch: width <= 768, deviceScaleFactor: 1,
      ...(width === 375 ? { isMobile: true } : {}),
    })
    try {
      const page = await context.newPage()
      await openPractice(page, 'basic')
      await expect(page.getByTestId('practice-goal')).toContainText('绿色草地')
      await expect(page.getByTestId('practice-goal')).toContainText('啾啾')
      await expect(page.locator('[data-testid="practice-runner-basic"][data-practice="true"]')).toBeVisible()
      await expect(page.getByText('AFTER CLASS · 基础练习').first()).toBeVisible()
      await expectBackToGolden(page)
      const host = await gui(page).locator('html').evaluate(node => node.scrollWidth - node.clientWidth)
      expect(host).toBeLessThanOrEqual(1)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(overflow).toBeLessThanOrEqual(1)
      if (process.env.PRACTICE_EVIDENCE_DIR) {
        await mkdir(process.env.PRACTICE_EVIDENCE_DIR, { recursive: true })
        await page.screenshot({ path: `${process.env.PRACTICE_EVIDENCE_DIR}/ops-088-g2-practice-${width}x${height}.png`, fullPage: true })
      }
      await testInfo.attach(`G2-U1-L03-practice-${width}x${height}`, {
        body: await page.screenshot({ fullPage: true }),
        contentType: 'image/png',
      })
    } finally {
      await context.close()
    }
  })
}

test('OPS-088 G2 basic practice fails without grass, recovers with the real chirp, and returns to the golden classroom', async ({ page }) => {
  test.setTimeout(240_000)
  await openPractice(page, 'basic')
  await expect(page.getByTestId('practice-tab-basic')).toContainText('未完成')

  // Negative: the starter still uses the night backdrop.
  await check(page).click()
  await expect(status(page)).toContainText('夜晚森林', { timeout: 30_000 })

  // Recovery: switch the real backdrop in the Scratch VM, still without the chirp.
  await revealWorkspace(page)
  await selectStage(page)
  await selectMenu(page, script(gui(page)), '夜晚森林', '绿色草地')
  await checkAfterEdit(page, '还没有听到小鸟的啾啾')

  // Positive: the bird now really chirps; both practice goals are met.
  await revealWorkspace(page)
  await addChirp(page)
  await checkAfterEdit(page, '绿色草地出现，小鸟也唱出了啾啾。')
  await expect(page.getByText(/当前作品已通过检查/)).toBeVisible()
  await expect(page.getByTestId('practice-tab-basic')).toContainText('已完成')

  // Reload keeps the verified work and the separate practice envelope.
  await page.reload()
  await expect(check(page)).toBeEnabled({ timeout: 60_000 })
  await expect(page.getByText(/当前作品已通过检查/)).toBeVisible()
  await expect(page.getByTestId('practice-tab-basic')).toContainText('已完成')
  await expect(page.getByTestId('practice-goal')).toContainText('绿色草地')

  // The practice chrome routes back to the migrated golden classroom, not the old lab.
  await page.getByRole('link', { name: '回课堂' }).first().click()
  await expect(page).toHaveURL(new RegExp(`${GOLDEN}$`))
  await expect(check(page)).toBeEnabled({ timeout: 60_000 })
  await expect(page.getByText(/第 1 \/ 5 关/)).toBeVisible()
})

test('OPS-088 G2 advanced practice records the repeated bell first and passes after the real fix', async ({ page }) => {
  test.setTimeout(240_000)
  await openPractice(page, 'advanced')

  // Phase one: observe the real starter, no editing yet.
  await check(page).click()
  await expect(status(page)).toContainText('记录到开幕铃响了 3 次', { timeout: 30_000 })

  // The observation is persisted: after reload the same starter is judged as phase two.
  await page.reload()
  await expect(check(page)).toBeEnabled({ timeout: 60_000 })
  await check(page).click()
  await expect(status(page)).toContainText('让绿旗换上绿色草地，并只响一声开幕铃', { timeout: 30_000 })

  // Positive: real backdrop switch plus repeat 3 -> 1.
  await revealWorkspace(page)
  await ringOnce(page)
  await checkAfterEdit(page, '绿色草地出现，开幕铃只响了一声。')
  await expect(page.getByTestId('practice-tab-advanced')).toContainText('已完成')

  await page.reload()
  await expect(check(page)).toBeEnabled({ timeout: 60_000 })
  await expect(page.getByText(/当前作品已通过检查/)).toBeVisible()
})

test('OPS-088 G2 creative practice really runs a self-written host line with the other goals', async ({ page }) => {
  test.setTimeout(240_000)
  await openPractice(page, 'creative')
  await expect(page.getByTestId('practice-goal')).toContainText('主持词')

  // Negative: the starter line is still the lesson's line.
  await check(page).click()
  await expect(status(page)).toContainText('你自己写的主持词', { timeout: 30_000 })

  await revealWorkspace(page)
  await ringOnce(page)
  await gui(page).getByRole('button', { name: '小鸟', exact: true }).click()
  await selectMenu(page, script(gui(page)), '叽叽', '啾啾')
  await gui(page).getByRole('button', { name: '小橘猫', exact: true }).click()
  await editText(page, script(gui(page)), '欢迎来到森林音乐会！', '森林里的朋友们，音乐会开始啦！')

  // 创意判定要跑完整 VM 三阶段并经两次身份核验发布，CI 单 worker 高负载下
  // 30s 预算曾不够（status 停在初始提示、无错误）；文案断言不变，只给足时限。
  await checkAfterEdit(page, '绿色草地、只响一次的开幕铃、小鸟的啾啾和你写的开场词都出现了。', 90_000)
  await expect(page.getByText(/当前作品已通过检查/)).toBeVisible()
  await expect(page.getByTestId('practice-tab-creative')).toContainText('已完成')

  await page.reload()
  await expect(check(page)).toBeEnabled({ timeout: 60_000 })
  await expect(page.getByText(/当前作品已通过检查/)).toBeVisible()
  await expect(page.getByTestId('practice-tab-creative')).toContainText('已完成')
})

test('OPS-088 G2 practice copies an existing old-lab draft without deleting it', async ({ page }) => {
  test.setTimeout(240_000)
  // A confirmed guest, so the adoption is scoped to this guest only.
  const guestId = crypto.randomUUID()
  await page.context().addCookies([{ name: 'kc_guest_id', value: guestId, url: 'http://localhost:3100' }])
  await page.goto('/learn/map')
  const seededBytes = await page.evaluate(async () => {
    const response = await fetch('/scratch-samples/g2-u1-l03-forest-concert.sb3.b64')
    const text = await response.text()
    const binary = atob(text.replace(/\s+/g, ''))
    const bytes = new Uint8Array(binary.length)
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
    const archive = bytes.buffer
    await new Promise<void>((resolve, reject) => {
      const open = indexedDB.open('kidscoding-scratch-g2-v1', 1)
      open.onupgradeneeded = () => { if (!open.result.objectStoreNames.contains('projects')) open.result.createObjectStore('projects') }
      open.onsuccess = () => {
        const db = open.result
        const tx = db.transaction('projects', 'readwrite')
        tx.objectStore('projects').put({ archive, savedAt: new Date().toISOString() }, 'G2-U1-L03-basic')
        tx.oncomplete = () => { db.close(); resolve() }
        tx.onerror = () => { db.close(); reject(tx.error) }
      }
      open.onerror = () => reject(open.error)
    })
    return archive.byteLength
  })
  expect(seededBytes).toBeGreaterThan(300)

  await openPractice(page, 'basic')

  // The old lab archive is copied, never moved or deleted.
  const oldStore = await dumpStore(page, OLD_DB)
  const oldKeyIndex = oldStore.keys.indexOf(JSON.stringify('G2-U1-L03-basic'))
  expect(oldKeyIndex).toBeGreaterThanOrEqual(0)
  expect(oldStore.values[oldKeyIndex].archiveByteLength).toBe(seededBytes)

  // The copy belongs to the confirmed guest and claims the browser by stamp.
  const newStore = await dumpStore(page, NEW_DB)
  const keyIndex = newStore.keys.indexOf(JSON.stringify([`guest:${guestId}`, 'G2-U1-L03-basic']))
  expect(keyIndex).toBeGreaterThanOrEqual(0)
  const migrated = newStore.values[keyIndex]
  expect(migrated.archiveByteLength).toBe(seededBytes)
  expect(migrated.stepIndex).toBe(0)
  expect(migrated.revision).toBe(1)
  const stamp = await page.evaluate(() => window.localStorage.getItem('kc-practice-draft-owner-v1'))
  expect(stamp).toBe(`guest:${guestId}`)

  // The migrated archive is a working project: the real VM still runs the lesson starter.
  await test.step('migrated archive still passes the real starter check', async () => {
    await check(page).click()
    await expect(status(page)).toContainText('夜晚森林', { timeout: 30_000 })
  })
})

/** A confirmed guest on the configured origin (the server resolves `guest:<id>` from this cookie). */
async function confirmGuest(page: Page) {
  const guestId = crypto.randomUUID()
  const base = test.info().project.use.baseURL ?? 'http://127.0.0.1:3502'
  await page.context().addCookies([{ name: 'kc_guest_id', value: guestId, url: base }])
  await page.goto('/learn/map')
  return `guest:${guestId}`
}

test('OPS-088 G2 practice refuses to open the classroom sample when the old-lab archive cannot be read', async ({ page }) => {
  test.setTimeout(180_000)
  const owner = await confirmGuest(page)
  // A real browser failure, not a mock: the old lab database already exists at
  // version 2, so readG2Draft's open(…, 1) rejects with a VersionError.
  await page.evaluate(async (name) => {
    await new Promise<void>((resolve, reject) => {
      const open = indexedDB.open(name, 2)
      open.onupgradeneeded = () => { if (!open.result.objectStoreNames.contains('projects')) open.result.createObjectStore('projects') }
      open.onsuccess = () => { open.result.close(); resolve() }
      open.onerror = () => reject(open.error)
    })
  }, OLD_DB)

  await page.goto(url('basic'))
  const blocked = page.locator('[data-testid="practice-runner-basic"][data-practice-storage="unreadable"]')
  await expect(blocked).toBeVisible({ timeout: 45_000 })
  await expect(blocked).toContainText('暂时读不出来')
  // The editor never mounts, so the classroom sample cannot pass for "no saved work".
  await expect(page.locator('iframe[title="Scratch 完整课程编辑器"]')).toHaveCount(0)
  await expect(check(page)).toHaveCount(0)

  // Nothing was migrated: the old database is untouched and no copy was made.
  // No practice claim stamp either: pre-claim only stamps a domain with
  // an actual historical archive, and the unreadable archive is never
  // released, copied, or claimed.
  const after = await page.evaluate(async (name) => {
    const list = await indexedDB.databases()
    return {
      version: list.find(entry => entry.name === name)?.version ?? null,
      stamp: window.localStorage.getItem('kc-practice-draft-owner-v1'),
    }
  }, OLD_DB)
  expect(after).toEqual({ version: 2, stamp: null })
  const newStore = await dumpStore(page, NEW_DB)
  expect(newStore.keys).not.toContain(JSON.stringify([owner, 'G2-U1-L03-basic']))
})

test('OPS-088 Blockly practice never restores a corrupt envelope as the starter or overwrites it', async ({ page }) => {
  test.setTimeout(180_000)
  const owner = await confirmGuest(page)
  const key = `kids-post-practice-v1:${owner}:G0-U1-L01_basic`
  const corrupt = '{"version":1,"exerciseId":"G0-U1-L01/basic","blocks":'
  await page.evaluate(([k, v]) => window.localStorage.setItem(k, v), [key, corrupt] as const)

  await page.goto('/learn/practice/G0-U1-L01')
  await expect(page.getByTestId('practice-runner-basic')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByTestId('lesson-blockly-workspace').locator('svg.blocklySvg')).toBeVisible({ timeout: 60_000 })
  // OPS-088 G0 runs on the V3 workbench: the unreadable notice lives in the practice frame.
  const status = page.getByTestId('practice-status')
  await expect(status).toHaveAttribute('data-envelope', 'unreadable')
  await expect(page.getByTestId('practice-save-note')).toContainText('暂时读不出来')

  // A real run and an explicit save still leave the stored envelope exactly as it was.
  await page.getByTestId('ws-run-toggle').click()
  await expect(status).toHaveAttribute('data-run', /^(passed|failed)$/, { timeout: 30_000 })
  const saveDetails = page.locator('details:has([data-testid="grid-save"])')
  if (!(await saveDetails.evaluate((el) => (el as HTMLDetailsElement).open))) await saveDetails.locator('summary').first().click()
  await page.getByTestId('grid-save').click()
  await expect(page.getByTestId('studio-save-chip')).not.toHaveAttribute('data-state', 'saved')
  await expect(page.getByTestId('practice-save-note')).toContainText('暂时读不出来')
  expect(await page.evaluate((k) => window.localStorage.getItem(k), key)).toBe(corrupt)

  // Reload: still reported as unreadable, never as an empty practice.
  await page.reload()
  await expect(page.getByTestId('practice-save-note')).toContainText('暂时读不出来', { timeout: 30_000 })
  await expect(page.getByTestId('practice-status')).toHaveAttribute('data-envelope', 'unreadable')
  expect(await page.evaluate((k) => window.localStorage.getItem(k), key)).toBe(corrupt)
})
