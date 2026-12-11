import { expect, type Page } from '@playwright/test'

/**
 * OPS-084：课后练习的“回课堂”只有一个路由来源——成熟度登记表。
 * 这里用公开 catalog API 读出同一份 trialRoute，再和页面上的真实链接比对：
 * 课堂一旦迁移到 golden，练习返回必须自动跟随，不能落回旧版 full chrome 页面。
 */
export async function expectClassroomLinkMatchesRegistry(page: Page, lessonId: string) {
  const response = await page.request.get(`/api/curriculum/catalog?lessonId=${encodeURIComponent(lessonId)}`)
  expect(response.ok(), `catalog API for ${lessonId}`).toBe(true)
  const { trialRoute } = await response.json() as { trialRoute: string | null }

  const chrome = page.getByTestId('practice-classroom-link')
  await expect(chrome, `${lessonId} practice chrome back link`).toBeVisible()
  const href = await chrome.getAttribute('href')
  expect(href, `${lessonId} practice classroom href`).toBeTruthy()
  if (trialRoute) expect(href, `${lessonId} practice classroom`).toBe(trialRoute)

  // The runner header, when it renders its own back link, must agree with the chrome.
  const inner = page.getByTestId('practice-classroom-link-inner')
  if (await inner.count()) {
    for (const innerHref of await inner.evaluateAll((nodes) => nodes.map((node) => node.getAttribute('href')))) {
      expect(innerHref, `${lessonId} runner back link`).toBe(href)
    }
  }

  return { trialRoute, href: href as string }
}
