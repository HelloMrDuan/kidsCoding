import { expect, test } from '@playwright/test'

// 三视口（桌面 1440 / 平板 834 / 手机 390）真实 Chrome 截图与可用性检查。
// 每个视口都打开六节课的真实课堂页，确认：
// - 真实 Scratch GUI iframe 能加载；
// - 任务面板与当前步骤引导可见；
// - 页面没有横向溢出，面板不超出视口；
// - “检查我的作品”按钮可用。
const LESSONS = ['l01', 'l02', 'l03', 'l04', 'l05', 'l06']

for (const id of LESSONS) {
  test(`G2-U4 ${id} 三视口可用性`, async ({ page }, testInfo) => {
    test.setTimeout(180_000)
    await page.goto(`/learn/g2-u4-${id}`)
    await expect(page.getByTestId('u4-gui-iframe')).toBeVisible({ timeout: 30_000 })
    await expect(page.getByTestId('u4-check-button')).toBeEnabled({ timeout: 90_000 })
    await page.getByTestId('u4-levels-toggle').click()
    await expect(page.getByTestId('u4-panel')).toBeVisible()
    await expect(page.getByTestId('u4-coach')).toBeVisible()
    await expect(page.getByTestId('u4-check-button')).toBeVisible()

    const layout = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      panel: (() => {
        const el = document.querySelector('[data-testid="u4-panel"]')
        if (!el) return null
        const box = el.getBoundingClientRect()
        return { left: box.left, right: box.right, width: box.width }
      })(),
    }))
    expect(layout.scrollWidth, '页面不应横向溢出').toBeLessThanOrEqual(layout.innerWidth + 1)
    expect(layout.panel, '任务面板应存在').not.toBeNull()
    expect(layout.panel!.left).toBeGreaterThanOrEqual(-1)
    expect(layout.panel!.right).toBeLessThanOrEqual(layout.innerWidth + 1)

    await page.screenshot({ path: testInfo.outputPath(`g2-u4-${id}.png`), fullPage: false })

    await page.getByTestId('u4-levels-toggle').click()
    await expect(page.getByTestId('u4-panel')).toHaveCount(0)
    await page.screenshot({ path: testInfo.outputPath(`g2-u4-${id}-editor.png`), fullPage: false })
  })
}
