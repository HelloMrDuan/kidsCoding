// G2-U3-L02～L06 课后练习（LessonWorkspace 练习模式）真实浏览器测试。
//
// 练习页复用的是课堂自己的 LessonWorkspace、真实 Scratch VM 和三个槽位；
// 这里验证：初始练习关卡真的生效、课堂判定叠加练习附加条件、练习通过写入
// 独立练习信封与独立草稿键、课堂草稿与课程进度不被写入、三端都可操作。
//
// 运行前先在 apps/web 启动 `next dev --webpack`，默认 http://localhost:3501，
// 可用 PRACTICE_E2E_BASE 覆盖（必须用 localhost，127.0.0.1 会让动态工作区不注水）。
import {expect, test, type Locator, type Page, type TestInfo} from '@playwright/test'

const BASE = process.env.PRACTICE_E2E_BASE ?? 'http://localhost:3501'

function practiceUrl(lessonId: string, kind = 'basic') {
  return `${BASE}/learn/practice/${lessonId}?exercise=${encodeURIComponent(`${lessonId}/${kind}`)}`
}

const VIEWPORTS = [
  {name: 'desktop', viewport: {width: 1440, height: 900}, hasTouch: false, isMobile: false},
  {name: 'tablet', viewport: {width: 768, height: 1024}, hasTouch: true, isMobile: false},
  {name: 'phone', viewport: {width: 375, height: 812}, hasTouch: true, isMobile: true},
] as const
type ViewportName = (typeof VIEWPORTS)[number]['name']
const vpOf = (info: TestInfo): ViewportName => {
  const hit = VIEWPORTS.find(v => info.titlePath.some(t => t === `[${v.name}]`))
  if (!hit) throw new Error('用例不在任何视口分组里')
  return hit.name
}
const isPhone = (info: TestInfo) => vpOf(info) === 'phone'

async function open(page: Page, url: string, engine: 'l2' | 'l3' | 'l4' | 'l5' | 'l6') {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('ops065-seeded')) return
    sessionStorage.setItem('ops065-seeded', '1')
    for (const key of Object.keys(localStorage)) {
      if (key.includes(':kidscoding-draft:') || key.startsWith('kidscoding-draft:') || key.startsWith('kids-post-practice-v1:')) localStorage.removeItem(key)
    }
  })
  await page.goto(url)
  await expect(page.getByTestId(`${engine}-engine-status`)).toHaveText('Scratch VM 已就绪', {timeout: 60_000})
}

function runButton(page: Page, info: TestInfo, where: 'stage' | 'script' = 'script'): Locator {
  return page.getByTestId(where === 'script' && isPhone(info) ? 'ws-sticky-run' : 'ws-run-toggle')
}

async function runAndWait(page: Page, info: TestInfo, engine: 'l2' | 'l3' | 'l4' | 'l5' | 'l6', timeout = 60_000) {
  await runButton(page, info).click()
  await expect(page.getByTestId('ws-feedback-conclusion').or(page.getByTestId(`${engine}-not-judged`))).toBeVisible({timeout})
}

/* ------------------------------------------------------------ L02 helper */

type L02Block = 'flag' | 'move' | 'repeat'
async function l02Add(page: Page, type: L02Block) {
  if (!(await page.getByTestId('l2-palette').isVisible())) await page.getByTestId('l2-add-block').click()
  await page.getByTestId(`l2-add-${type}`).click()
}
async function l02Number(page: Page, value: number) {
  const box = page.getByTestId('l2-number')
  await expect(box).toBeEnabled()
  await box.fill(String(value))
}
/** 绿旗 → 重复 times 次 → 里面一块“将 x 坐标增加 dx”。 */
async function l02BuildLoop(page: Page, times: number, dx: number) {
  await l02Add(page, 'flag')
  await l02Add(page, 'repeat')
  await l02Number(page, times)
  await l02Add(page, 'move')
  await l02Number(page, dx)
}

/* ------------------------------------------------------------ L03 helper */

async function l03Add(page: Page, type: 'flag' | 'randomx' | 'repeat') {
  if (!(await page.getByTestId('l3-palette').isVisible())) await page.getByTestId('l3-add-block').click()
  await page.getByTestId(`l3-add-${type}`).click()
}
async function l03BuildRandom(page: Page, times: number, from: number, to: number) {
  await l03Add(page, 'flag')
  await l03Add(page, 'repeat')
  await expect(page.getByTestId('l3-number')).toBeEnabled()
  await page.getByTestId('l3-number').fill(String(times))
  await l03Add(page, 'randomx')
  await expect(page.getByTestId('l3-number')).toBeEnabled()
  await page.getByTestId('l3-number').fill(String(from))
  await expect(page.getByTestId('l3-number-to')).toBeEnabled()
  await page.getByTestId('l3-number-to').fill(String(to))
}

/* ------------------------------------------------------------ L04 helper */

async function l04Add(page: Page, type: 'flag' | 'repeat' | 'iftouch' | 'score' | 'hide') {
  if (!(await page.getByTestId('l4-palette').isVisible())) await page.getByTestId('l4-add-block').click()
  await page.getByTestId(`l4-add-${type}`).click()
}
async function l04Number(page: Page, value: number) {
  const box = page.getByTestId('l4-number')
  await expect(box).toBeEnabled()
  await box.fill(String(value))
}
/** 绿旗 → 重复 times 次 → 如果〈碰到篮子？〉→ 得分 +by → 隐藏。 */
async function l04Build(page: Page, times: number, by = 1) {
  await l04Add(page, 'flag')
  await l04Add(page, 'repeat')
  await l04Number(page, times)
  await l04Add(page, 'iftouch')
  await l04Add(page, 'score')
  await l04Number(page, by)
  await l04Add(page, 'hide')
}

/* ------------------------------------------------------------ L05 helper */

async function l05Add(page: Page, type: 'flag' | 'set' | 'until' | 'wait' | 'dec' | 'cast') {
  if (!(await page.getByTestId('l5-palette').isVisible())) await page.getByTestId('l5-add-block').click()
  await page.getByTestId(`l5-add-${type}`).click()
}
/** 绿旗 → 将 timeLeft 设为 10 → 重复直到 timeLeft < 1 { 等待 1 秒; 减少 1 } → 广播“游戏结束”。 */
async function l05BuildStandard(page: Page) {
  await l05Add(page, 'flag')
  await l05Add(page, 'set')
  await l05Add(page, 'until')
  await l05Add(page, 'wait')
  await l05Add(page, 'dec')
  await l05Add(page, 'cast')
}

/* ------------------------------------------------------------ L06 helper */

async function l06Palette(page: Page) {
  if (!(await page.getByTestId('l6-add-flag').isVisible().catch(() => false))) await page.getByTestId('l6-add-block').click()
  await expect(page.getByTestId('l6-add-flag')).toBeVisible()
}
async function l06Add(page: Page, kind: string) {
  await page.getByTestId(`l6-add-${kind}`).click()
  await page.waitForTimeout(120)
}
/** 与课堂 E2E 相同的参考做法：绿旗→一直重复→出生→重复→下落→如果→记分→隐藏→（选一直重复）→隐藏。 */
async function l06BuildReference(page: Page) {
  await l06Palette(page)
  for (const kind of ['flag', 'forever', 'spawn', 'repeat', 'fall', 'iftouch', 'score', 'hide']) await l06Add(page, kind)
  const forever = page.locator('[data-testid="l6-blockly"] g.blocklyDraggable', {hasText: '一直重复'}).first()
  await forever.click()
  await page.waitForTimeout(150)
  await l06Add(page, 'hide')
}

/* --------------------------------------------------------------- shared */

async function noHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow, '练习页不应出现横向溢出').toBeLessThanOrEqual(1)
}

function readEnvelope(page: Page, exerciseId: string) {
  // OPS-091: practice key carries guest:<uuid>; locate by exercise suffix.
  const suffix = `:${exerciseId.replace(/[^A-Za-z0-9_-]+/g, '_')}`
  return page.evaluate((s) => {
    const k = Object.keys(localStorage).find((key) => key.startsWith('kids-post-practice-v1:guest:') && key.endsWith(s))
    return k ? localStorage.getItem(k) : null
  }, suffix)
}

async function expectPracticePassed(page: Page, exerciseId: string) {
  await expect(page.getByTestId('practice-pass')).toBeVisible({timeout: 30_000})
  await expect.poll(async () => {
    const raw = await readEnvelope(page, exerciseId)
    if (!raw) return null
    return JSON.parse(raw).passed
  }).toBe(true)
}

async function expectNoClassroomDraft(page: Page, lessonId: string) {
  // No classroom draft for this lesson under any owner (scoped or legacy).
  const keys = await page.evaluate((id) => Object.keys(localStorage).filter((key) => key.endsWith(`:kidscoding-draft:${id}`) || key === `kidscoding-draft:${id}`), lessonId)
  expect(keys).toEqual([])
}

test.describe.configure({timeout: 360_000})

for (const vp of VIEWPORTS) {
  test.describe(`[${vp.name}]`, () => {
    test.use({viewport: {...vp.viewport}, hasTouch: vp.hasTouch, isMobile: vp.isMobile})

    test('L02 基础：左边落果，循环接住；练习信封独立记录，课堂草稿不被写入', async ({page}, info) => {
      await open(page, practiceUrl('G2-U3-L02', 'basic'), 'l2')
      await expect(page.getByTestId('practice-goal')).toContainText('向左')
      await expect(page.getByTestId('practice-status')).toContainText('继续练习')
      await l02BuildLoop(page, 2, -50)
      await runAndWait(page, info, 'l2')
      await expect(page.getByTestId('ws-feedback-conclusion')).toContainText('任务达标', {timeout: 30_000})
      await expectPracticePassed(page, 'G2-U3-L02/basic')
      await page.screenshot({path: info.outputPath(`G2-U3-L02-basic-${vpOf(info)}-passed.png`), fullPage: true})
      await expectNoClassroomDraft(page, 'G2-U3-L02')
      const practiceDraft = await page.evaluate(() => Object.keys(localStorage).filter((key) => key.endsWith(':kidscoding-draft:G2-U3-L02-practice-basic')))
      expect(practiceDraft).toHaveLength(1)
      expect(practiceDraft[0]).toMatch(/^kids-lesson-owner-v1:guest%3A[^:]+:kidscoding-draft:G2-U3-L02-practice-basic$/)
      await noHorizontalOverflow(page)

      await page.reload()
      await expect(page.getByTestId('l2-engine-status')).toHaveText('Scratch VM 已就绪', {timeout: 60_000})
      await expect(page.getByTestId('practice-pass')).toBeVisible({timeout: 30_000})
      await expect(page.getByTestId('practice-status')).toContainText('已完成')
      await expect(page.getByTestId('l2-script-host')).toHaveAttribute('data-program', /repeat/)
    })

    test('L02 进阶：课堂判定之上再加“全部位移来自循环且至少 3 次”的练习条件', async ({page}, info) => {
      await open(page, practiceUrl('G2-U3-L02', 'advanced'), 'l2')
      // 2 次 × 75 能接住（课堂判定会通过），但不满足练习的“至少 3 次循环移动”。
      await l02BuildLoop(page, 2, 75)
      await runAndWait(page, info, 'l2')
      await expect(page.getByTestId('ws-feedback-conclusion')).toContainText('至少执行 3 次', {timeout: 30_000})
      await expect(page.getByTestId('practice-pass')).toHaveCount(0)
    })

    test('L02 进阶通过：3 次 × 50 全部由循环完成，练习判定通过', async ({page}, info) => {
      await open(page, practiceUrl('G2-U3-L02', 'advanced'), 'l2')
      await l02BuildLoop(page, 3, 50)
      await runAndWait(page, info, 'l2')
      await expect(page.getByTestId('ws-feedback-conclusion')).toContainText('任务达标', {timeout: 30_000})
      await expectPracticePassed(page, 'G2-U3-L02/advanced')
    })

    test('L03 基础：练习改成右半边 0～180，真实随机 10 次通过', async ({page}, info) => {
      await open(page, practiceUrl('G2-U3-L03', 'basic'), 'l3')
      await expect(page.getByTestId('practice-goal')).toContainText('0 和 180')
      await l03BuildRandom(page, 10, 0, 180)
      await runAndWait(page, info, 'l3')
      await expect(page.getByTestId('ws-feedback-conclusion')).toContainText('任务达标', {timeout: 30_000})
      await expectPracticePassed(page, 'G2-U3-L03/basic')
      await page.screenshot({path: info.outputPath('G2-U3-L03-basic-desktop-passed.png'), fullPage: true})
      await expectNoClassroomDraft(page, 'G2-U3-L03')
    })

    test('L04 基础：慢球重新数时序，红球只加 1 分、蓝球不加分', async ({page}, info) => {
      await open(page, practiceUrl('G2-U3-L04', 'basic'), 'l4')
      await l04Build(page, 50)
      await runAndWait(page, info, 'l4')
      await expect(page.getByTestId('ws-feedback-conclusion')).toContainText('任务达标', {timeout: 30_000})
      await expectPracticePassed(page, 'G2-U3-L04/basic')
      await page.screenshot({path: info.outputPath('G2-U3-L04-basic-desktop-passed.png'), fullPage: true})
    })

    test('L05 基础：从 10 秒数到 0 并广播一次，真实虚拟时钟判定', async ({page}, info) => {
      await open(page, practiceUrl('G2-U3-L05', 'basic'), 'l5')
      await l05BuildStandard(page)
      await runAndWait(page, info, 'l5')
      await expect(page.getByTestId('ws-feedback-conclusion')).toContainText('任务达标', {timeout: 30_000})
      await expectPracticePassed(page, 'G2-U3-L05/basic')
      await page.screenshot({path: info.outputPath('G2-U3-L05-basic-desktop-passed.png'), fullPage: true})
    })

    test('L06 基础：完整接力程序真实运行一局并按结束条件判定', async ({page}, info) => {
      await open(page, practiceUrl('G2-U3-L06', 'basic'), 'l6')
      await l06BuildReference(page)
      await runAndWait(page, info, 'l6', 300_000)
      await expect(page.getByTestId('ws-feedback-conclusion')).toBeVisible({timeout: 300_000})
      await expect(page.getByTestId('ws-feedback-conclusion')).toContainText('规则与随机都达标')
      await expectPracticePassed(page, 'G2-U3-L06/basic')
      await page.screenshot({path: info.outputPath('G2-U3-L06-basic-desktop-passed.png'), fullPage: true})
    })
  })
}

test.describe('G2-U3 单元项目', () => {
  test.use({viewport: {width: 1440, height: 900}})

  test('单元项目复用 L06 的真实 VM 与独立项目草稿键', async ({page}, testInfo) => {
    await open(page, `${BASE}/learn/practice/unit/G2-U3`, 'l6')
    await expect(page.getByRole('heading', {name: '水果接力挑战赛'}).first()).toBeVisible()
    await expect(page.getByTestId('practice-runner-creative')).toHaveAttribute('data-engine', 'workspace')
    await expect(page.getByTestId('practice-goal')).toContainText('倒计时结束')
    await l06Palette(page)
    await l06Add(page, 'flag')
    await expect(page.getByTestId('ws-save-chip')).toContainText('已保存', {timeout: 20_000})
    const raw = await readEnvelope(page, 'G2-U3/project')
    expect(raw).not.toBeNull()
    expect(JSON.parse(raw!)).toMatchObject({engine: 'workspace', archiveKey: 'G2-U3-project', passed: false})
    const draftKeys = await page.evaluate(() => Object.keys(localStorage).filter((key) => key.endsWith(':kidscoding-draft:G2-U3-project')))
    expect(draftKeys).toHaveLength(1)
    expect(draftKeys[0]).toMatch(/^kids-lesson-owner-v1:guest%3A[^:]+:kidscoding-draft:G2-U3-project$/)
    await page.screenshot({path: testInfo.outputPath('G2-U3-project-desktop.png'), fullPage: true})
  })
})
