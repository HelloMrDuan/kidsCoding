import { expect, test, type FrameLocator, type Locator, type Page } from '@playwright/test'

import { expectClassroomLinkMatchesRegistry } from './_fixtures/practice-classroom'
import { selectSprite } from './_fixtures/scratch-golden-edit'

/**
 * OPS-066 G3 课后练习验收。
 * 真实 Chrome + 真实 Scratch GUI（8610）+ 课堂同一 judge（真实 scratch-vm 运行导出的 .sb3）。
 * 练习只换场景/目标/提示和草稿键，不复制课程、编辑器或判定。
 */
const BASE = process.env.G3_PRACTICE_E2E_BASE ?? 'http://127.0.0.1:3503'
const RAIN = 'G3-U3-L02'
const BOUNCE = 'G3-U3-L04'

test.use({ baseURL: BASE })

const gui = (page: Page) => page.frameLocator('iframe[title="Scratch 完整课程编辑器"]')
const workspace = (frame: FrameLocator) => frame.locator('svg.blocklySvg .blocklyBlockCanvas').first()
const check = (page: Page) => page.getByRole('button', { name: '检查任务' })
const status = (page: Page) => page.getByRole('status')
const collapse = (page: Page) => page.getByRole('button', { name: '收起指引' }).click()

async function openPractice(page: Page, path: string) {
  await page.goto(path)
  await expect(check(page)).toBeEnabled({ timeout: 45_000 })
  await expect(gui(page).locator('svg.blocklySvg').first()).toBeVisible({ timeout: 45_000 })
}

async function practiceKeys(page: Page) {
  return page.evaluate(() => Object.keys(window.localStorage).filter((key) => key.startsWith('kids-post-practice-v1:')))
}

async function classroomDraftKeys(page: Page) {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('kidscoding-scratch-course-projects', 1)
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    try {
      return await new Promise<string[]>((resolve, reject) => {
        const request = db.transaction('projects').objectStore('projects').getAllKeys()
        request.onsuccess = () => resolve(request.result.map((key) => String((key as unknown[])[1])))
        request.onerror = () => reject(request.error)
      })
    } finally {
      db.close()
    }
  })
}

/** Scroll the real Blockly workspace (not the page) until the block is visible. */
async function revealBlock(page: Page, block: Locator) {
  const svg = gui(page).locator('svg.blocklySvg').first()
  await svg.scrollIntoViewIfNeeded()
  const viewport = await svg.boundingBox()
  if (!viewport) throw new Error('Scratch workspace is not visible')
  const center = { x: viewport.x + viewport.width / 2, y: viewport.y + viewport.height / 2 }
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const box = await block.boundingBox()
    if (box && box.y >= viewport.y + 30 && box.y + Math.min(box.height, 80) <= viewport.y + viewport.height - 24) return
    const delta = box ? box.y - (viewport.y + viewport.height * 0.3) : 240
    await page.mouse.move(center.x, center.y)
    await page.mouse.wheel(0, Math.max(-480, Math.min(480, delta)))
    await page.waitForTimeout(140)
  }
}

/**
 * Blockly re-parents blocks in the SVG after a field commit, so a filtered
 * locator can resolve to a different node afterwards. Always address a block
 * by its stable `data-id` and scroll the real workspace before clicking.
 */
async function editNumber(page: Page, block: Locator, from: string, to: string) {
  await revealBlock(page, block)
  await block.getByText(from, { exact: true }).first().click()
  const input = gui(page).locator('input.blocklyHtmlInput').last()
  await input.fill(to)
  await input.press('Enter')
}

test.describe('G3 Scratch 课后练习', () => {
  test.skip(!process.env.G3_GOLDEN_E2E, '需要真实 Scratch GUI：设置 G3_GOLDEN_E2E=1 与 SCRATCH_CREATE_GUI_URL')

  test('OPS-084 G3 练习回课堂等于成熟度登记表的 golden 课堂', async ({ page }) => {
    test.setTimeout(120_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(`/learn/practice/${RAIN}`)
    await expect(page.getByTestId('practice-runner-basic')).toBeVisible({ timeout: 45_000 })

    const { trialRoute, href } = await expectClassroomLinkMatchesRegistry(page, RAIN)
    expect(trialRoute).toBe(`/learn/scratch-lab/${RAIN}/golden`)
    expect(href).toBe(trialRoute)
  })

  test('基础：独立修好雨滴下落，真实判定通过，保存、刷新、作品中心重开', async ({ page }, testInfo) => {
    test.setTimeout(300_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await openPractice(page, `/learn/practice/${RAIN}`)

    await expect(page.getByTestId('practice-runner-basic')).toBeVisible()
    await expect(page.getByTestId('practice-goal')).toContainText('让雨滴落到地面')
    await expect(page.getByTestId('practice-tab-basic')).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByText('提示 1 ·', { exact: false })).toHaveCount(0)

    // Negative: the starter really fails the classroom judge.
    await check(page).click()
    await expect(status(page)).toContainText('雨滴还没有落到地面', { timeout: 30_000 })
    await expect(status(page)).toContainText('✗ 任务·雨滴落向地面', { timeout: 30_000 })
    await collapse(page)

    // Positive: the child's own fix is judged by the real VM.
    const frame = gui(page)
    await selectSprite(frame, '雨滴')
    const fall = workspace(frame).locator('.motion_changeyby').last()
    await expect(fall).toBeVisible()
    await editNumber(page, fall, '8', '-8')
    await check(page).click()
    await expect(status(page)).toContainText('✓ 任务·雨滴落向地面', { timeout: 30_000 })
    await expect(page.getByTestId('practice-runner-basic')).toContainText('当前作品已通过检查', { timeout: 30_000 })
    await expect(page.getByTestId('practice-tab-basic')).toContainText('已完成')

    const envelope = await page.evaluate((id) => {
      const suffix = ':' + id.replace(/[^A-Za-z0-9_-]+/g, '_')
      const key = Object.keys(window.localStorage).find((k) => k.startsWith('kids-post-practice-v1:guest:') && k.endsWith(suffix))
      const raw = key ? window.localStorage.getItem(key) : null
      return raw ? JSON.parse(raw) as { passed: boolean; engine: string; archiveKey: string } : null
    }, `${RAIN}/basic`)
    expect(envelope).toMatchObject({ passed: true, engine: 'scratch', archiveKey: `${RAIN}-basic` })

    // Practice archive is separate from the classroom draft key.
    expect(await classroomDraftKeys(page)).toEqual([`${RAIN}-basic`])
    {
      const keys = await practiceKeys(page)
      expect(keys).toHaveLength(1)
      expect(keys[0]).toMatch(new RegExp(`^kids-post-practice-v1:guest:[^:]+:${RAIN}_basic$`))
    }
    await page.screenshot({ path: testInfo.outputPath('G3-U3-L02-basic-desktop-passed.png'), fullPage: true })

    // Save + reload restores the real archive and the pass record.
    await page.getByRole('button', { name: '保存', exact: true }).click()
    await expect(status(page)).toContainText('作品已保存到本机')
    await page.reload()
    await expect(check(page)).toBeEnabled({ timeout: 45_000 })
    await expect(page.getByTestId('practice-runner-basic')).toContainText('当前作品已通过检查', { timeout: 30_000 })
    await selectSprite(gui(page), '雨滴')
    await expect(workspace(gui(page)).locator('.motion_changeyby').last()).toContainText('-8')

    // Portfolio reopens the same exercise and restored archive.
    await page.goto('/learn/portfolio')
    await expect(page.getByText('让雨滴往下落').first()).toBeVisible({ timeout: 30_000 })
    await page.getByRole('link', { name: '继续编辑作品 →' }).first().click()
    await expect(page.getByTestId('practice-tab-basic')).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByTestId('practice-runner-basic')).toContainText('当前作品已通过检查', { timeout: 30_000 })
    await expect(gui(page).locator('svg.blocklySvg').first()).toBeVisible({ timeout: 45_000 })
  })

  test('OPS-068：访客带 kc_guest_id 时改作品、保存、检查、切标签页均不锁编辑器', async ({ page, context }) => {
    test.setTimeout(300_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    // 真实验收用的长期浏览器 profile 里早有 kc_guest_id；全新 E2E 上下文里没有，
    // 所以练习 owner 是 guest:<id>、默认校验端点却只返回 guest，焦点一切换就误锁。
    // 先把 cookie 种上，复现验收条件。
    await context.addCookies([{
      name: 'kc_guest_id',
      value: '00000000-0000-4000-8000-000000000022',
      domain: new URL(BASE).hostname,
      path: '/',
      httpOnly: true,
    }])
    await openPractice(page, `/learn/practice/${RAIN}`)

    const frame = gui(page)
    await selectSprite(frame, '雨滴')
    const fall = workspace(frame).locator('.motion_changeyby').last()
    await expect(fall).toBeVisible()
    await editNumber(page, fall, '8', '-8')

    // 改完作品后点保存与检查：修前 focus 校验翻锁，按钮变灰、状态区报
    // “当前账号无法确认，课堂作品已锁定”，且标不了已完成。
    await page.getByRole('button', { name: '保存', exact: true }).click()
    await expect(status(page)).toContainText('作品已保存到本机')
    await check(page).click()
    await expect(status(page)).toContainText('✓ 任务·雨滴落向地面', { timeout: 30_000 })
    await expect(page.getByTestId('practice-runner-basic')).toContainText('当前作品已通过检查', { timeout: 30_000 })
    await expect(page.getByText('当前账号无法确认')).toHaveCount(0)

    // 切到另一标签页再回来，强制触发一次 focus 校验，仍不锁。
    const other = await context.newPage()
    await other.goto('about:blank')
    await page.bringToFront()
    await page.waitForTimeout(1_500)
    await expect(page.getByText('当前账号无法确认')).toHaveCount(0)
    await expect(check(page)).toBeEnabled()
    await other.close()
  })

  test('进阶：叠加下边界修复与反弹加速，真实判定通过', async ({ page }, testInfo) => {
    test.setTimeout(300_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await openPractice(page, `/learn/practice/${BOUNCE}?exercise=${encodeURIComponent(`${BOUNCE}/advanced`)}`)
    await expect(page.getByTestId('practice-runner-advanced')).toBeVisible()
    await expect(page.getByTestId('practice-goal')).toContainText('速度 = 速度 × −1.25')
    await expect(page.getByTestId('practice-tab-advanced')).toHaveAttribute('aria-pressed', 'true')

    await check(page).click()
    await expect(status(page)).toContainText('小球还没有弹起来', { timeout: 30_000 })
    await collapse(page)

    const frame = gui(page)
    await selectSprite(frame, '小球')
    const bottom = workspace(frame).locator('.data_setvariableto').filter({ hasText: '速度y' }).filter({ hasText: '-2' }).last()
    await expect(bottom).toBeVisible()
    const bottomId = await bottom.getAttribute('data-id')
    if (!bottomId) throw new Error('下边界速度块缺少 data-id')
    await editNumber(page, workspace(frame).locator(`[data-id="${bottomId}"]`), '-2', '2')

    const bounces = workspace(frame).locator('.operator_multiply').filter({ hasText: '-1' })
    const bounceIds = await bounces.evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-id')))
    expect(bounceIds.length).toBeGreaterThanOrEqual(3)
    for (const id of bounceIds) {
      if (!id) continue
      const multiplier = workspace(frame).locator(`.operator_multiply[data-id="${id}"]`)
      await editNumber(page, multiplier, '-1', '-1.25')
      await expect.poll(() => multiplier.textContent(), { timeout: 15_000 }).toContain('-1.25')
    }

    await check(page).click()
    await expect(status(page)).toContainText('反弹后速度变快', { timeout: 30_000 })
    await expect(page.getByTestId('practice-runner-advanced')).toContainText('当前作品已通过检查', { timeout: 30_000 })
    await page.screenshot({ path: testInfo.outputPath('G3-U3-L04-advanced-desktop-passed.png'), fullPage: true })
  })

  test('创作：真实 GUI 可编辑、初始不通过、保存为独立作品并恢复', async ({ page }, testInfo) => {
    test.setTimeout(300_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await openPractice(page, `/learn/practice/${RAIN}?exercise=${encodeURIComponent(`${RAIN}/creative`)}`)
    await expect(page.getByTestId('practice-runner-creative')).toBeVisible()
    await expect(page.getByTestId('practice-goal')).toContainText('每落 5 滴说一次')
    await expect(page.getByText(/15–30 分钟/).first()).toBeVisible()
    await expect(page.getByText('提示 1 ·', { exact: false })).toHaveCount(0)

    await check(page).click()
    await expect(status(page)).toContainText('雨滴还没有落到地面', { timeout: 30_000 })
    await collapse(page)

    await page.getByRole('button', { name: '保存', exact: true }).click()
    await expect(status(page)).toContainText('作品已保存到本机')
    expect(await classroomDraftKeys(page)).toEqual([`${RAIN}-creative`])
    await page.screenshot({ path: testInfo.outputPath('G3-U3-L02-creative-desktop.png'), fullPage: true })

    await page.goto('/learn/portfolio')
    await expect(page.getByText('Scratch 课后练习 · 创作').first()).toBeVisible({ timeout: 30_000 })
    await page.getByRole('link', { name: '继续编辑作品 →' }).first().click()
    await expect(page.getByTestId('practice-tab-creative')).toHaveAttribute('aria-pressed', 'true')
    await expect(check(page)).toBeEnabled({ timeout: 45_000 })
    await expect(gui(page).locator('svg.blocklySvg').first()).toBeVisible({ timeout: 45_000 })
  })

  test('单元项目：G3-U1 项目页与真实 GUI，不预置练习作品', async ({ page }) => {
    test.setTimeout(300_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/learn/practice/unit/G3-U1')
    await expect(page.getByRole('heading', { name: '我的星际防御作品' }).first()).toBeVisible({ timeout: 30_000 })
    await expect(page.getByText('知识清单')).toBeVisible()
    await expect(page.getByText('客观验收与开放部分')).toBeVisible()
    await expect(page.getByTestId('practice-runner-creative')).toBeVisible()
    await expect(page.getByTestId('practice-goal')).toContainText('飞船能开火')
    expect(await practiceKeys(page)).toEqual([])
    await expect(check(page)).toBeEnabled({ timeout: 45_000 })
    await expect(gui(page).locator('svg.blocklySvg').first()).toBeVisible({ timeout: 45_000 })
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow).toBeLessThanOrEqual(1)
  })

  test('新增课程 G3-U1-L02：修好流星发生器，保存刷新恢复并重开作品', async ({ page }, testInfo) => {
    test.setTimeout(300_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await openPractice(page, '/learn/practice/G3-U1-L02')
    await expect(page.getByTestId('practice-runner-basic')).toBeVisible()
    await expect(page.getByTestId('practice-goal')).toContainText('生成十颗')

    await check(page).click()
    await expect(status(page)).toContainText('颗分身', { timeout: 30_000 })
    await collapse(page)

    const frame = gui(page)
    await selectSprite(frame, '流星')
    const spawn = workspace(frame).locator('.control_repeat').filter({ hasText: '6' }).first()
    await expect(spawn).toBeVisible()
    await editNumber(page, spawn, '6', '10')
    await check(page).click()
    await expect(status(page)).toContainText('发生器', { timeout: 30_000 })
    await expect(page.getByTestId('practice-runner-basic')).toContainText('当前作品已通过检查', { timeout: 30_000 })
    await page.screenshot({ path: testInfo.outputPath('G3-U1-L02-basic-desktop-passed.png'), fullPage: true })

    await page.getByRole('button', { name: '保存', exact: true }).click()
    await expect(status(page)).toContainText('作品已保存到本机')
    await page.reload()
    await expect(check(page)).toBeEnabled({ timeout: 45_000 })
    await expect(page.getByTestId('practice-runner-basic')).toContainText('当前作品已通过检查', { timeout: 30_000 })
    await selectSprite(gui(page), '流星')
    await expect(workspace(gui(page)).locator('.control_repeat').filter({ hasText: '10' }).first()).toContainText('10')

    await page.goto('/learn/portfolio')
    await expect(page.getByText('校准发生器').first()).toBeVisible({ timeout: 30_000 })
    await page.getByRole('link', { name: '继续编辑作品 →' }).first().click()
    await expect(page.getByTestId('practice-tab-basic')).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByTestId('practice-runner-basic')).toContainText('当前作品已通过检查', { timeout: 30_000 })
  })

  test('新增课程 G3-U4-L01：让第四个点子出现，真实判定通过', async ({ page }, testInfo) => {
    test.setTimeout(300_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await openPractice(page, '/learn/practice/G3-U4-L01')
    await expect(page.getByTestId('practice-runner-basic')).toBeVisible()
    await expect(page.getByTestId('practice-goal')).toContainText('随机上界')

    await check(page).click()
    await expect(status(page)).toContainText('点子转盘还没转全', { timeout: 30_000 })
    await collapse(page)

    const frame = gui(page)
    await selectSprite(frame, '点子灯')
    const random = workspace(frame).locator('.operator_random').first()
    await expect(random).toBeVisible()
    await editNumber(page, random, '3', '4')
    await check(page).click()
    await expect(status(page)).toContainText('四个点子', { timeout: 30_000 })
    await expect(page.getByTestId('practice-runner-basic')).toContainText('当前作品已通过检查', { timeout: 30_000 })
    await page.screenshot({ path: testInfo.outputPath('G3-U4-L01-basic-desktop-passed.png'), fullPage: true })
  })

  test('单元项目：G3-U4 项目页与真实 GUI，不预置练习作品', async ({ page }) => {
    test.setTimeout(300_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/learn/practice/unit/G3-U4')
    await expect(page.getByRole('heading', { name: '我的游戏发布会' }).first()).toBeVisible({ timeout: 30_000 })
    await expect(page.getByText('知识清单')).toBeVisible()
    await expect(page.getByTestId('practice-runner-creative')).toBeVisible()
    await expect(page.getByTestId('practice-goal')).toContainText('游戏名')
    expect(await practiceKeys(page)).toEqual([])
    await expect(check(page)).toBeEnabled({ timeout: 45_000 })
    await expect(gui(page).locator('svg.blocklySvg').first()).toBeVisible({ timeout: 45_000 })
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow).toBeLessThanOrEqual(1)
  })

  for (const lesson of ['G3-U2-L01', 'G3-U1-L01']) {
    test(`真实课程登记：${lesson} 练习页加载真实 GUI 且初始不通过`, async ({ page }) => {
      test.setTimeout(300_000)
      await page.setViewportSize({ width: 1440, height: 900 })
      await openPractice(page, `/learn/practice/${lesson}`)
      await expect(page.getByTestId('practice-runner-basic')).toBeVisible()
      await expect(page.getByTestId('practice-goal')).not.toBeEmpty()
      await expect(page.getByTestId('practice-tab-basic')).toHaveAttribute('aria-pressed', 'true')
      await expect(page.getByText('提示 1 ·', { exact: false })).toHaveCount(0)
      await expect(check(page)).toBeEnabled({ timeout: 45_000 })
    })
  }

  for (const viewport of [
    { name: 'desktop', width: 1440, height: 900 },
    { name: 'tablet', width: 768, height: 1024 },
    { name: 'phone', width: 375, height: 812 },
  ]) {
    test(`G3 练习三断点无横向溢出 @ ${viewport.name}`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height })
      await page.goto(`/learn/practice/${RAIN}`)
      await expect(page.getByTestId('practice-runner-basic')).toBeVisible({ timeout: 30_000 })
      await expect(page.getByTestId('practice-goal')).toBeVisible()
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(overflow).toBeLessThanOrEqual(1)
      await page.screenshot({ path: testInfo.outputPath(`G3-U3-L02-${viewport.name}.png`), fullPage: true })
    })
  }
})
