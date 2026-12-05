import { expect, test } from '@playwright/test'
import { gui, openLesson } from './_fixtures/scratch-golden-edit'

/**
 * OPS-060：宿主键盘转发到 GUI 舞台（真实浏览器 + 真实 Scratch GUI）。
 *
 * 事故：焦点落在宿主文档时（例如刚点过页面其它按钮），空格到不了跨域
 * iframe 里的舞台，按键脚本不触发。检查器自身的模拟按键直接调 VM，
 * 不走这条路，所以检查器复现时正常。
 *
 * 验证：打开 G3-U4-L01（空格抽点子），焦点留在宿主文档（点页面标题，
 * 不点进编辑器），按空格后舞台应出现说词气泡。说词画在舞台 canvas 上，
 * DOM 读不到，所以只截舞台 canvas（480×360）前后对比：按空格前无气泡、
 * 按空格后有“我的点子：…”气泡，像素必然变化；按键到不了舞台时两图
 * 完全相同。先取两次基线确认舞台静止（排除渲染未稳造成的假阳性）。
 * 本 spec 不进 CI 显式 spec 列表（不改 workflow），本地用真实 GUI 跑。
 */
const url = '/learn/scratch-lab/G3-U4-L01/golden'

test.describe('OPS-060 宿主键盘转发到 GUI 舞台', () => {
  test.skip(!process.env.G3_GOLDEN_E2E, '需要真实 Scratch GUI：设置 G3_GOLDEN_E2E=1 与 SCRATCH_CREATE_GUI_URL')

  test('焦点在宿主文档时按空格，舞台脚本照常触发', async ({ page }) => {
    test.setTimeout(300_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await openLesson(page, url)
    const frame = gui(page)
    await expect(frame.locator('svg.blocklySvg').first()).toBeVisible()

    // 舞台 canvas 是 frame 里的第一个 canvas（480×360）；另两个是 0×0 的
    // 拖拽覆盖层与 Blockly 计算用 canvas，不参与对比。
    const stage = frame.locator('canvas').first()
    await expect(stage).toBeVisible()
    const box = await stage.boundingBox()
    expect(box?.width).toBe(480)
    expect(box?.height).toBe(360)

    // 基线稳定性：两次截图必须相同，否则舞台还在变化，比较不可信。
    const baseline1 = await stage.screenshot()
    await page.waitForTimeout(1500)
    const baseline2 = await stage.screenshot()
    expect(baseline2.equals(baseline1), '舞台基线不稳定，无法判断按键效果').toBe(true)

    // 把焦点留在宿主文档：点页面标题（宿主元素），不点进编辑器。
    await page.getByRole('heading', { name: '提出自己的游戏点子' }).click()
    const activeTag = await page.evaluate(() => document.activeElement?.tagName ?? '')
    expect(activeTag).not.toBe('IFRAME')

    await page.keyboard.press('Space')
    // 等气泡出现：轮询截图，直到与按空格前不同（最多 15 秒）。
    await expect
      .poll(async () => (await stage.screenshot()).equals(baseline2), { timeout: 15_000 })
      .toBe(false)
  })
})
