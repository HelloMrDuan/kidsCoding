import { expect, type Page } from '@playwright/test'

/**
 * OPS-082 HOLD 收口 3：统一完成登记断言。正式课堂真实通过后，
 * 当前 owner 的进度信封 completedCourseIds 必须含该课节——直接读
 * 登记表（写入口证据），不经首页历史扫描兜底。
 */
export async function expectUnifiedCompletion(page: Page, lessonId: string) {
  await expect
    .poll(
      () =>
        page.evaluate((id) => {
          for (const key of Object.keys(window.localStorage)) {
            if (!key.startsWith('kids-progress-owner-v1:') || !key.endsWith(':kc-progress')) continue
            try {
              const progress = JSON.parse(window.localStorage.getItem(key) ?? '{}') as {
                completedCourseIds?: unknown
              }
              if (Array.isArray(progress.completedCourseIds) && progress.completedCourseIds.includes(id)) {
                return true
              }
            } catch { /* 损坏信封不算登记 */ }
          }
          return false
        }, lessonId),
      { timeout: 30_000 },
    )
    .toBe(true)
}
