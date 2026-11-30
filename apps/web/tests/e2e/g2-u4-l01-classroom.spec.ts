// G2-U4-L01《游戏规则说明书》正式课堂页：共享 LessonWorkspace + 本课适配器/槽位，真实 Chrome 三视口。
// 页面里是真实 scratch-vm@5.0.300 + 真实 scratch-render；规则顺序、点击、变量复位全部读真实 VM 轨迹。
// 本文件覆盖：首屏五要素与调色板、探索关预测门禁与对照、自己搭关真实点击后三层判定、找毛病关任务失败、
// 运行中停止不判定、草稿保存/恢复/损坏重开、StepCoach 三级提示，以及手机几何。
import {readFileSync} from 'node:fs'
import {expect, test, type Page, type TestInfo} from '@playwright/test'

const URL = '/learn/g2-u4-l01'
const DRAFT_KEY = 'kidscoding-draft:G2-U4-L01'

async function injectCjkFont(page: Page) {
  const file = process.env.L02_CJK_FONT_FILE
  if (!file) return
  const font = readFileSync(file)
  await page.route('**/__cjk-font.woff2', route => route.fulfill({body: font, contentType: 'font/woff2'}))
  await page.addInitScript(() => {
    const style = document.createElement('style')
    style.textContent = "@font-face{font-family:KcCjk;src:url(/__cjk-font.woff2) format('woff2')} body,body *,svg text{font-family:KcCjk,sans-serif !important}"
    document.addEventListener('DOMContentLoaded', () => document.head.appendChild(style))
  })
}

async function open(page: Page, opts: {fresh?: boolean; keep?: boolean} = {}) {
  await injectCjkFont(page)
  if (opts.fresh !== false) {
    await page.addInitScript(() => {
      if (!sessionStorage.getItem('l1-keep')) localStorage.removeItem('kidscoding-draft:G2-U4-L01')
    })
  }
  await page.goto(URL)
  await expect(page.getByTestId('l1-engine-status')).toHaveText('Scratch VM 已就绪', {timeout: 60_000})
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

async function openTask(page: Page, info: TestInfo) {
  if (isPhone(info) && !(await page.getByTestId('l1-task-fold-body').isVisible())) await page.getByTestId('l1-task-toggle').click()
  await expect(page.getByTestId('l1-task-content')).toBeVisible()
}

async function openRoles(page: Page, info: TestInfo) {
  if (isPhone(info) && !(await page.getByTestId('l1-role-fruit').locator('img').isVisible().catch(() => false))) {
    await page.getByTestId('ws-roles-toggle').click()
  }
  await expect(page.getByTestId('l1-role-fruit').locator('img')).toBeVisible()
}

function runButton(page: Page, info: TestInfo) {
  return page.getByTestId(isPhone(info) ? 'ws-sticky-run' : 'ws-run-toggle')
}

async function ensurePalette(page: Page) {
  if (!(await page.getByTestId('l1-add-flag').isVisible().catch(() => false))) await page.getByTestId('l1-add-block').click()
  await expect(page.getByTestId('l1-add-flag')).toBeVisible()
}

const add = async (page: Page, kind: string) => { await page.getByTestId(`l1-add-${kind}`).click(); await page.waitForTimeout(120) }

/** 自己搭关的参考开局脚本：绿旗 → 四句规则（按说明书顺序）→ 等待点击 → 开始=1。 */
async function buildReference(page: Page) {
  await ensurePalette(page)
  await add(page, 'flag')
  for (const line of [0, 1, 2, 3]) {
    await add(page, 'say')
    if (line > 0) await page.getByTestId('l1-rule').selectOption(String(line))
  }
  await add(page, 'waitclick')
  await add(page, 'start')
}

async function fillPredictions(page: Page, info: TestInfo) {
  await openTask(page, info)
  await page.getByTestId('l1-pred-points').fill('0')
  await page.getByTestId('l1-pred-order-rules').click()
}

/** 在真实舞台上按住至少 250ms 再松开：VM 每帧 30ms，必须让它看到 isDown=true 的一帧。 */
async function clickStage(page: Page) {
  const stage = page.getByTestId('l1-stage')
  await stage.scrollIntoViewIfNeeded()
  const canvas = page.frameLocator('[data-testid="l1-stage"] iframe').locator('canvas')
  await expect(canvas).toBeVisible({timeout: 30_000})
  const box = await canvas.boundingBox()
  if (!box) throw new Error('舞台画布没有尺寸')
  await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.8)
  await page.mouse.down()
  await page.waitForTimeout(300)
  await page.mouse.up()
}

for (const vp of VIEWPORTS) {
  test.describe(`[${vp.name}]`, () => {
    test.use({viewport: vp.viewport, hasTouch: vp.hasTouch, isMobile: vp.isMobile})

    test('打开：首屏五要素、真实舞台、角色图与四种积木都在，没有横向溢出', async ({page}, info) => {
      await open(page)
      await openTask(page, info)
      const stageFrame = page.frameLocator('[data-testid="l1-stage"] iframe')
      await expect(stageFrame.locator('canvas')).toBeVisible({timeout: 30_000})
      await expect(page.getByTestId('l1-stage-hud')).toBeVisible()
      await expect(page.getByTestId('l1-hud-score')).toContainText('得分')
      await expect(page.getByTestId('l1-hud-time')).toContainText('时间')
      await expect(page.getByTestId('l1-hud-lives')).toContainText('生命')
      await openRoles(page, info)
      for (const role of ['fruit', 'basket', 'backdrop']) {
        const img = page.getByTestId(`l1-role-${role}`).locator('img')
        await expect(img).toBeVisible()
        expect(await img.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0)
      }
      await page.getByTestId('l1-level-solve').click()
      await ensurePalette(page)
      for (const kind of ['flag', 'say', 'waitclick', 'start']) await expect(page.getByTestId(`l1-add-${kind}`)).toBeVisible()
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(overflow).toBeLessThanOrEqual(1)
      await page.screenshot({path: info.outputPath(`l1-${vp.name}-open.png`), fullPage: true})
    })

    test('探索关：没写预测不能运行；写了预测运行、真实点击后出现判定与预测对照', async ({page}, info) => {
      test.setTimeout(300_000)
      await open(page)
      await runButton(page, info).click()
      await expect(page.getByTestId('ws-run-error')).toContainText('预测')
      await fillPredictions(page, info)
      await runButton(page, info).click()
      await page.waitForTimeout(1200)
      await clickStage(page)
      await expect(page.getByTestId('ws-feedback-conclusion')).toBeVisible({timeout: 120_000})
      await expect(page.getByTestId('ws-feedback-conclusion')).toContainText('这一关是观察')
      await expect(page.getByTestId('ws-feedback-knowledge')).toContainText('复位')
      await openTask(page, info)
      await expect(page.getByTestId('l1-pred-compare')).toBeVisible()
      await expect(page.getByTestId('l1-pred-compare')).toContainText('真实运行')
      await page.screenshot({path: info.outputPath(`l1-${vp.name}-explore.png`), fullPage: true})
    })

    test('自己搭：点按搭出参考开局脚本，真实点击后三层判定通过；再改一块旧判定作废', async ({page}, info) => {
      test.setTimeout(300_000)
      await open(page)
      await page.getByTestId('l1-level-solve').click()
      await buildReference(page)
      await runButton(page, info).click()
      await page.waitForTimeout(1200)
      await clickStage(page)
      await expect(page.getByTestId('ws-feedback-conclusion')).toBeVisible({timeout: 120_000})
      await expect(page.getByTestId('ws-feedback-conclusion')).toContainText('达标')
      await expect(page.getByTestId('ws-feedback-task')).toContainText('四条规则按顺序说完')
      await expect(page.getByTestId('ws-feedback-knowledge')).toContainText('复位')
      await page.screenshot({path: info.outputPath(`l1-${vp.name}-solve-pass.png`), fullPage: true})
      await add(page, 'say')
      await expect(page.getByTestId('ws-judgment-stale')).toBeVisible()
      await expect(page.getByTestId('ws-feedback-conclusion')).toHaveCount(0)
    })

    test('找毛病关：预置坏脚本运行后任务层明确失败（开局早于点击）', async ({page}, info) => {
      test.setTimeout(300_000)
      await open(page)
      await page.getByTestId('l1-level-transferFix').click()
      await runButton(page, info).click()
      await page.waitForTimeout(1200)
      await clickStage(page)
      await expect(page.getByTestId('ws-feedback-conclusion')).toBeVisible({timeout: 120_000})
      await expect(page.getByTestId('ws-feedback-task')).toContainText('未达标')
      await expect(page.getByTestId('ws-feedback-task')).toContainText('点击之前')
      await expect(page.getByTestId('ws-feedback-conclusion')).not.toContainText('达标')
      await page.screenshot({path: info.outputPath(`l1-${vp.name}-transfer-fail.png`), fullPage: true})
    })

    test('运行中停止：如实显示“没有判定”，不冒充通过', async ({page}, info) => {
      test.setTimeout(180_000)
      await open(page)
      await fillPredictions(page, info)
      await runButton(page, info).click()
      await page.waitForTimeout(1500)
      await runButton(page, info).click()
      await expect(page.getByTestId('l1-not-judged')).toContainText('停止', {timeout: 60_000})
      await expect(page.getByTestId('ws-feedback-conclusion')).toHaveCount(0)
    })

    test('草稿：保存后刷新能恢复；草稿损坏时干净重开不崩溃', async ({page}) => {
      await open(page)
      await page.getByTestId('l1-level-solve').click()
      await ensurePalette(page)
      for (const kind of ['flag', 'say', 'waitclick', 'start']) await add(page, kind)
      const fp = await page.getByTestId('l1-script-host').getAttribute('data-program')
      expect(fp).toBeTruthy()
      await expect(page.getByTestId('ws-save-chip')).toContainText('已保存', {timeout: 15_000})
      await page.evaluate(() => sessionStorage.setItem('l1-keep', '1'))
      await page.reload()
      await expect(page.getByTestId('l1-engine-status')).toHaveText('Scratch VM 已就绪', {timeout: 60_000})
      await page.getByTestId('l1-level-solve').click()
      await expect(page.getByTestId('l1-script-host')).toHaveAttribute('data-program', fp!)
      await page.evaluate(key => localStorage.setItem(key, '{"levelId":"solve","program":{"scripts":"垃圾"}}'), DRAFT_KEY)
      await page.reload()
      await expect(page.getByTestId('l1-engine-status')).toHaveText('Scratch VM 已就绪', {timeout: 60_000})
      await expect(page.getByTestId('l1-stage-hud')).toBeVisible()
      await expect(page.getByTestId('l1-level-solve')).toBeVisible()
    })

    test('三级提示：StepCoach 逐步展开，第三级是调试提示', async ({page}, info) => {
      await open(page)
      await openTask(page, info)
      await expect(page.getByTestId('l1-step-coach')).toBeVisible()
      await expect(page.getByTestId('l1-step-coach-kind')).toContainText('学')
      await expect(page.getByTestId('l1-step-coach-hint-1')).toHaveCount(0)
      await page.getByTestId('l1-step-coach-show').click()
      await expect(page.getByTestId('l1-step-coach-hint-1')).toBeVisible()
      await page.getByTestId('l1-step-coach-more').click()
      await page.getByTestId('l1-step-coach-more').click()
      await expect(page.getByTestId('l1-step-coach-hint-3')).toBeVisible()
    })
  })
}

test.describe('[phone] 几何专查', () => {
  test.use({viewport: {width: 375, height: 812}, hasTouch: true, isMobile: true})

  test('手机首屏：舞台框与粘性运行按钮完整落在视口内，中心点命中按钮，底部导航不遮挡', async ({page}) => {
    await open(page)
    const stage = await page.getByTestId('l1-stage').boundingBox()
    expect(stage).not.toBeNull()
    expect(stage!.x).toBeGreaterThanOrEqual(0)
    expect(stage!.x + stage!.width).toBeLessThanOrEqual(375)
    expect(stage!.y + stage!.height).toBeLessThanOrEqual(812)
    const btn = page.getByTestId('ws-sticky-run')
    await expect(btn).toBeVisible()
    const box = await btn.boundingBox()
    expect(box).not.toBeNull()
    expect(box!.y + box!.height).toBeLessThanOrEqual(812)
    const hit = await page.evaluate(({cx, cy}) => {
      const el = document.elementFromPoint(cx, cy)
      return el ? (el.closest('[data-testid="ws-sticky-run"]') ? 'run' : el.tagName) : 'none'
    }, {cx: box!.x + box!.width / 2, cy: box!.y + box!.height / 2})
    expect(hit).toBe('run')
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(overflow).toBeLessThanOrEqual(1)
  })
})
