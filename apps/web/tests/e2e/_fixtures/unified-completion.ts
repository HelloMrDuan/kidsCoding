import { expect, type Page } from '@playwright/test'

/**
 * OPS-082 HOLD 收口 3：统一完成登记断言。正式课堂真实通过后，
 * 当前确认 owner 的进度信封 completedCourseIds 必须含该课节——
 * 先经 /api/lesson-draft-owner 确认当前 owner，再只读该 owner 的
 * 精确进度键（写入口证据），不扫描其他 owner 的信封、不经首页
 * 历史扫描兜底。
 */
export async function expectUnifiedCompletion(page: Page, lessonId: string) {
  await expect
    .poll(
      () =>
        page.evaluate(async (id) => {
          let owner: unknown
          try {
            const response = await fetch('/api/lesson-draft-owner', { cache: 'no-store' })
            if (!response.ok) return false
            owner = ((await response.json()) as { owner?: unknown }).owner
          } catch {
            return false
          }
          if (typeof owner !== 'string' || !/^(guest|user):.+/.test(owner)) return false
          const key = `kids-progress-owner-v1:${encodeURIComponent(owner)}:kc-progress`
          try {
            const progress = JSON.parse(window.localStorage.getItem(key) ?? '{}') as {
              completedCourseIds?: unknown
            }
            return Array.isArray(progress.completedCourseIds) && progress.completedCourseIds.includes(id)
          } catch {
            return false
          }
        }, lessonId),
      { timeout: 30_000 },
    )
    .toBe(true)
}
