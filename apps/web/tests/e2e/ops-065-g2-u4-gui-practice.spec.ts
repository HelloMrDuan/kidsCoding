// G2-U4-L01～L06 课后练习（官方 Scratch GUI + 真实 Scratch VM）浏览器测试。
//
// 练习页复用课堂自己的 ScratchCoursePage / 官方 Scratch GUI / .sb3 草稿库，
// 只换成练习的一关规格和独立草稿键。这里验证：练习目标真的来自练习规格、
// 真实 judge 通过后写入练习信封与独立草稿行、课堂草稿行不被写入、重开恢复，
// 以及单元项目复用 L06 的真实判定。
//
// 运行前需：
//   node apps/scratch-host/serve.mjs   （SCRATCH_PARENT_ORIGIN=http://localhost:3502）
//   SCRATCH_CREATE_GUI_URL=http://127.0.0.1:8610/host.html next dev --port 3502
import { expect, test, type Page, type TestInfo } from '@playwright/test'

import { L01 } from '../../src/features/lessons/g2-u4/lessons/l01'
import { L02 } from '../../src/features/lessons/g2-u4/lessons/l02'
import { L04 } from '../../src/features/lessons/g2-u4/lessons/l04'
import { L06 } from '../../src/features/lessons/g2-u4/lessons/l06'
import { RULE_LINES } from '../../src/features/lessons/g2-u4/shared/games'
import {
  and,
  broadcast,
  buildSb3,
  eq,
  flag,
  forever,
  gt,
  ifThen,
  mouseDown,
  say,
  setVar,
  touching,
  varOf,
  waitUntil,
} from '../../src/features/lessons/g2-u4/shared/project'
import type { BlockNode, ProjectSpec, SpriteSpec } from '../../src/features/lessons/g2-u4/shared/project'

const BASE = process.env.PRACTICE_E2E_BASE ?? 'http://localhost:3502'

function practiceUrl(lessonId: string, kind = 'basic') {
  return `${BASE}/learn/practice/${lessonId}?exercise=${encodeURIComponent(`${lessonId}/${kind}`)}`
}

const VIEWPORTS = [
  { name: 'desktop', viewport: { width: 1440, height: 900 }, hasTouch: false, isMobile: false },
  { name: 'tablet', viewport: { width: 834, height: 1112 }, hasTouch: true, isMobile: false },
  { name: 'phone', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
] as const
type ViewportName = (typeof VIEWPORTS)[number]['name']
const vpOf = (info: TestInfo): ViewportName => {
  const hit = VIEWPORTS.find((v) => info.titlePath.some((t) => t === `[${v.name}]`))
  if (!hit) throw new Error('用例不在任何视口分组里')
  return hit.name
}

const checkButton = (page: Page) => page.getByTestId('u4-check-button')

async function open(page: Page, url: string) {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('ops065-u4-seeded')) return
    sessionStorage.setItem('ops065-u4-seeded', '1')
    for (const key of Object.keys(localStorage)) {
      if (key.includes(':kidscoding-draft:') || key.startsWith('kidscoding-draft:') || key.startsWith('kids-post-practice-v1:')) localStorage.removeItem(key)
    }
  })
  await page.goto(url)
  await expect(page.getByTestId('u4-gui-iframe')).toBeVisible({ timeout: 30_000 })
  await expect(checkButton(page)).toBeEnabled({ timeout: 90_000 })
  await expect(page.getByTestId('u4-panel')).toBeVisible()
}

async function check(page: Page) {
  await checkButton(page).click()
  await expect(checkButton(page)).toBeDisabled({ timeout: 10_000 })
  await expect(checkButton(page)).toBeEnabled({ timeout: 120_000 })
  await expect(page.getByTestId('u4-result')).toBeVisible({ timeout: 120_000 })
}

async function importSolved(page: Page, project: ProjectSpec) {
  const buffer = Buffer.from(await buildSb3(project))
  await page.getByTestId('u4-file-input').setInputFiles({ name: 'solution.sb3', mimeType: 'application/octet-stream', buffer })
  await expect(page.getByTestId('u4-notice')).toContainText('已导入', { timeout: 60_000 })
  await expect(checkButton(page)).toBeEnabled({ timeout: 60_000 })
}

function spriteOf(spec: ProjectSpec, name: string): SpriteSpec {
  const sprite = spec.sprites.find((item) => item.name === name)
  if (!sprite) throw new Error(`缺角色 ${name}`)
  return sprite
}

function withSprite(spec: ProjectSpec, name: string, sprite: SpriteSpec): ProjectSpec {
  return { ...spec, sprites: spec.sprites.map((item) => (item.name === name ? sprite : item)) }
}

function l01Solution(): ProjectSpec {
  const base = L01.levels[1].starter
  const student = spriteOf(base, '说明书')
  const blocks: BlockNode[] = [
    flag(),
    setVar('得分', 0),
    setVar('时间', 8),
    setVar('生命', 3),
    setVar('开始', 0),
    ...RULE_LINES.map((line) => say(line)),
    waitUntil(mouseDown()),
    setVar('开始', 1),
  ]
  return withSprite(base, '说明书', { ...student, scripts: [{ x: 0, y: 0, blocks }] })
}

function l02Solution(): ProjectSpec {
  const base = L02.levels[1].starter
  const branch = (who: string, guard: string, message: string) =>
    ifThen(and(eq(varOf(guard), 0), touching(who)), [setVar(guard, 1), broadcast(message)])
  const detection: BlockNode[] = [
    flag(),
    forever([
      branch('石头', '石头已碰', '碰到石头'),
      branch('小鸟', '小鸟已碰', '碰到小鸟'),
      branch('火堆', '火已碰', '碰到火堆'),
    ]),
  ]
  const cat = spriteOf(base, '猫咪')
  return withSprite(base, '猫咪', { ...cat, scripts: [...cat.scripts, { x: 0, y: 220, blocks: detection }] })
}

function l04Solution(): ProjectSpec {
  const base = L04.levels[0].starter
  const manager = spriteOf(base, '关卡管理员')
  return withSprite(base, '关卡管理员', {
    ...manager,
    scripts: [
      {
        x: 0,
        y: 0,
        blocks: [
          flag(),
          setVar('关卡', 1),
          setVar('速度', 6),
          forever([
            ifThen(and(gt(varOf('得分'), 2), eq(varOf('关卡'), 1)), [
              setVar('关卡', 2),
              setVar('速度', 12),
              broadcast('第二关'),
            ]),
          ]),
        ],
      },
    ],
  })
}

function l06Solution(): ProjectSpec {
  const base = L06.levels[1].starter
  const publisher = spriteOf(base, '发布员')
  return withSprite(base, '发布员', {
    ...publisher,
    scripts: [
      {
        x: 0,
        y: 0,
        blocks: [
          flag(),
          setVar('得分', 0),
          setVar('生命', 3),
          setVar('状态', 0),
          setVar('开始', 0),
          ...RULE_LINES.map((line) => say(line)),
          waitUntil(mouseDown()),
          setVar('开始', 1),
          forever([
            ifThen(and(gt(varOf('得分'), 4), eq(varOf('状态'), 0)), [setVar('状态', 1), broadcast('胜利')]),
            ifThen(and(eq(varOf('生命'), 0), eq(varOf('状态'), 0)), [setVar('状态', 2), broadcast('失败')]),
          ]),
        ],
      },
    ],
  })
}

/** Read the independent U4 IndexedDB rows (second key part = draft key). */
async function draftRows(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    return new Promise<string[]>((resolve) => {
      const open = indexedDB.open('kidscoding-g2-u4-course', 1)
      open.onupgradeneeded = () => {
        if (!open.result.objectStoreNames.contains('courses')) open.result.createObjectStore('courses')
      }
      open.onsuccess = () => {
        const db = open.result
        if (!db.objectStoreNames.contains('courses')) {
          db.close()
          resolve([])
          return
        }
        const request = db.transaction('courses').objectStore('courses').getAllKeys()
        request.onsuccess = () => {
          resolve((request.result as unknown[][]).map((key) => String(key[1])))
          db.close()
        }
        request.onerror = () => {
          resolve([])
          db.close()
        }
      }
      open.onerror = () => resolve([])
    })
  })
}

function readEnvelope(page: Page, exerciseId: string) {
  // OPS-091: practice key carries guest:<uuid>; locate by exercise suffix.
  const suffix = `:${exerciseId.replace(/[^A-Za-z0-9_-]+/g, '_')}`
  return page.evaluate((s) => {
    const k = Object.keys(localStorage).find((key) => key.startsWith('kids-post-practice-v1:guest:') && key.endsWith(s))
    return k ? localStorage.getItem(k) : null
  }, suffix)
}

async function expectEnvelopePassed(page: Page, exerciseId: string, draftId: string) {
  const conclusion = page.getByTestId('u4-conclusion')
  await expect(conclusion).toBeVisible({ timeout: 120_000 })
  await expect.poll(async () => {
    const raw = await readEnvelope(page, exerciseId)
    if (!raw) return null
    return JSON.parse(raw).passed
  }).toBe(true)
  const raw = await readEnvelope(page, exerciseId)
  expect(JSON.parse(raw!)).toMatchObject({ engine: 'scratch', archiveKey: draftId, passed: true })
}

test.describe.configure({ timeout: 480_000 })

for (const vp of VIEWPORTS) {
  test.describe(`[${vp.name}]`, () => {
    test.use({ viewport: { ...vp.viewport }, hasTouch: vp.hasTouch, isMobile: vp.isMobile })

    test('L01 基础：练习目标来自练习规格，三端都能打开真实 GUI 与面板', async ({ page }, info) => {
      await open(page, practiceUrl('G2-U4-L01', 'basic'))
      await expect(page.getByTestId('practice-mode-label')).toContainText('基础练习')
      await expect(page.getByTestId('u4-studio-main')).toHaveAttribute('data-engine', 'u4')
      await expect(page.getByTestId('u4-studio-main')).toHaveAttribute('data-practice-testid', 'practice-runner-basic')
      await expect(page.getByTestId('u4-level-title')).toHaveText('借给隔壁班的开局')
      await expect(page.locator('[data-testid="u4-panel"]')).toContainText('补上得分 0、时间 8')
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(overflow, '练习页不应出现横向溢出').toBeLessThanOrEqual(1)
      await page.screenshot({ path: info.outputPath(`G2-U4-L01-basic-${vpOf(info)}.png`), fullPage: true })
    })
  })
}

test.describe('G2-U4 练习真实判定', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('L01 基础：初始未通过 → 导入完整开局后真实通过，信封与草稿独立，重开恢复', async ({ page }, testInfo) => {
    await open(page, practiceUrl('G2-U4-L01', 'basic'))
    await check(page)
    await expect(page.getByTestId('u4-conclusion')).toContainText('还没通过')

    await importSolved(page, l01Solution())
    await check(page)
    await expect(page.getByTestId('u4-conclusion')).toContainText('说明书完成')
    await expectEnvelopePassed(page, 'G2-U4-L01/basic', 'G2-U4-L01-basic')

    const rows = await draftRows(page)
    expect(rows).toContain('G2-U4-L01-basic')
    expect(rows).not.toContain('G2-U4-L01')

    await page.reload()
    await expect(page.getByTestId('u4-gui-iframe')).toBeVisible({ timeout: 30_000 })
    await expect(checkButton(page)).toBeEnabled({ timeout: 90_000 })
    await expect(page.getByTestId('u4-notice')).toContainText('已恢复', { timeout: 30_000 })
    await expect(page.getByTestId('u4-level-title')).toHaveText('借给隔壁班的开局')
    await page.screenshot({ path: testInfo.outputPath('G2-U4-L01-basic-passed.png'), fullPage: true })
  })

  test('L02 进阶：三种障碍的练习目标，真实碰撞判定通过', async ({ page }) => {
    await open(page, practiceUrl('G2-U4-L02', 'advanced'))
    await expect(page.getByTestId('practice-mode-label')).toContainText('进阶练习')
    await expect(page.getByTestId('u4-level-title')).toHaveText('由你设计三条侦测')
    await check(page)
    await expect(page.getByTestId('u4-conclusion')).toContainText('还没通过')

    await importSolved(page, l02Solution())
    await check(page)
    await expect(page.getByTestId('u4-conclusion')).toContainText('三种障碍')
    await expect(page.getByTestId('u4-check-three-broadcasts')).toHaveAttribute('data-pass', 'true')
    await expectEnvelopePassed(page, 'G2-U4-L02/advanced', 'G2-U4-L02-advanced')
  })

  test('L04 基础：速度升级练习，水果真实变快后通过', async ({ page }) => {
    await open(page, practiceUrl('G2-U4-L04', 'basic'))
    await check(page)
    await expect(page.getByTestId('u4-conclusion')).toContainText('还没通过')
    await expect(page.getByTestId('u4-check-real-fast')).toHaveAttribute('data-pass', 'false')

    await importSolved(page, l04Solution())
    await check(page)
    await expect(page.getByTestId('u4-conclusion')).toContainText('第二关真的更快了')
    await expect(page.getByTestId('u4-check-real-fast')).toHaveAttribute('data-pass', 'true')
    await expectEnvelopePassed(page, 'G2-U4-L04/basic', 'G2-U4-L04-basic')
  })

  test('L05 基础：试玩记录门禁与真实复现判定', async ({ page }) => {
    await open(page, practiceUrl('G2-U4-L05', 'basic'))
    await checkButton(page).click()
    await expect(page.getByTestId('u4-notice')).toContainText('先补全记录表')
    await expect(page.getByTestId('u4-result')).toHaveCount(0)

    await page.getByTestId('u4-form-repro').fill('先玩一轮拿到分数，再点绿旗重新开始。')
    await page.getByTestId('u4-form-expected').fill('分数和时间回到初始值。')
    await page.getByTestId('u4-form-actual').fill('分数还是上一轮的 4，时间还是 0。')
    await check(page)
    await expect(page.getByTestId('u4-check-bug-reproduced')).toHaveAttribute('data-pass', 'true')
    const rows = await draftRows(page)
    expect(rows).toContain('G2-U4-L05-basic')
    expect(rows).not.toContain('G2-U4-L05')
  })

  test('L06 进阶：修好重开并写发布信息，真实两轮验收通过', async ({ page }) => {
    await open(page, practiceUrl('G2-U4-L06', 'advanced'))
    await expect(page.getByTestId('u4-level-title')).toHaveText('修好重开并写发布信息')
    await page.getByTestId('u4-form-name').fill('接水果大冒险')
    await page.getByTestId('u4-form-controls').fill('移动鼠标控制篮子接住水果。')
    await page.getByTestId('u4-form-win').fill('得到 5 分就胜利。')
    await page.getByTestId('u4-form-lose').fill('生命用完就失败。')
    await check(page)
    await expect(page.getByTestId('u4-conclusion')).toContainText('还没通过')

    await importSolved(page, l06Solution())
    await check(page)
    await expect(page.getByTestId('u4-conclusion')).toContainText('可以发布')
    await expect(page.getByTestId('u4-check-win-once-each-round')).toHaveAttribute('data-pass', 'true')
    await expectEnvelopePassed(page, 'G2-U4-L06/advanced', 'G2-U4-L06-advanced')
  })

  test('G2-U4 单元项目：复用 L06 真实判定与独立项目草稿，不写课堂草稿', async ({ page }, testInfo) => {
    await open(page, `${BASE}/learn/practice/unit/G2-U4`)
    await expect(page.getByRole('heading', { name: '我的第一款可重玩游戏' }).first()).toBeVisible()
    await expect(page.getByTestId('practice-mode-label')).toContainText('单元项目')
    await expect(page.getByTestId('u4-studio-main')).toHaveAttribute('data-practice-testid', 'practice-runner-creative')

    await checkButton(page).click()
    await expect(page.getByTestId('u4-notice')).toContainText('先补全记录表')
    await page.getByTestId('u4-form-name').fill('我的第一款可重玩游戏')
    await page.getByTestId('u4-form-controls').fill('移动鼠标控制篮子接住水果，点击开始。')
    await page.getByTestId('u4-form-win').fill('得到 5 分胜利。')
    await page.getByTestId('u4-form-lose').fill('生命用完失败。')
    await check(page)
    await expect(page.getByTestId('u4-result')).toBeVisible({ timeout: 120_000 })

    const raw = await readEnvelope(page, 'G2-U4/project')
    expect(raw).not.toBeNull()
    expect(JSON.parse(raw!)).toMatchObject({ engine: 'scratch', archiveKey: 'G2-U4-project' })
    const rows = await draftRows(page)
    expect(rows).toContain('G2-U4-project')
    expect(rows).not.toContain('G2-U4-L06')
    await page.screenshot({ path: testInfo.outputPath('G2-U4-project-desktop.png'), fullPage: true })
  })
})
