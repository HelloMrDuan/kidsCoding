import { expect, type Page } from '@playwright/test'

/**
 * OPS-088：GUI 编辑与“检查任务”之间的确定性时序（取代重试）。
 *
 * 链路：Blockly 改动 → scratch-vm 更新工程 → 宿主 host.js 在 PROJECT_CHANGED
 * 时向父页面发 `project-changed`（requestId `editor`），ScratchCourseEditor
 * 收到后编辑计数 +1。积木文字在画布上变化之后，这条消息还要晚几毫秒才到；
 * 在它之前点检查，取到的可能是尚未包含本次编辑的作品，编辑器会按设计拒收
 * （“检查期间发现积木又改了”）。这是测试操作过快，不是产品判定错误。
 *
 * 因此：每次编辑后等到这次编辑对应的 `project-changed` 真正到达页面，再只
 * 点一次检查；拒收提示一旦出现即判失败，不重试、不吞掉。
 */
type Counter = { __ops088ProjectChanged?: number }

/** 在页面加载前安装计数器（与编辑器监听同一 window 上的同一条消息）。须在 goto 之前调用。 */
export async function trackProjectChanges(page: Page) {
  await page.addInitScript(() => {
    const target = window as unknown as Counter
    target.__ops088ProjectChanged = 0
    window.addEventListener('message', event => {
      const data = event.data as { type?: unknown; requestId?: unknown } | null
      if (data?.type === 'project-changed' && data.requestId === 'editor') {
        target.__ops088ProjectChanged = (target.__ops088ProjectChanged ?? 0) + 1
      }
    })
  })
}

const projectChanges = (page: Page) =>
  page.evaluate(() => (window as unknown as Counter).__ops088ProjectChanged ?? 0)

/** 执行一次 GUI 编辑，并等到该编辑的 `project-changed` 已送达编辑器。 */
export async function editAndLand(page: Page, edit: () => Promise<void>) {
  const before = await projectChanges(page)
  await edit()
  await page.waitForFunction(
    count => ((window as unknown as Counter).__ops088ProjectChanged ?? 0) > count,
    before,
    { timeout: 15_000, polling: 50 },
  )
}

/** 只点一次检查；期望文案必须出现，且拒收提示从未出现。 */
export async function checkOnce(page: Page, expected: string, timeout = 45_000) {
  const check = page.getByRole('button', { name: '检查任务' })
  await expect(check).toBeEnabled({ timeout: 60_000 })
  await check.click()
  await expect(page.getByRole('status')).toContainText(expected, { timeout })
  await expect(page.getByRole('alert').filter({ hasText: /检查期间(?:发现积木又改了|运行或作品又变了)/ })).toHaveCount(0)
}
