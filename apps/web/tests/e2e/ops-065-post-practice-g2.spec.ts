import { expect, test, type Page } from '@playwright/test'

import { expectClassroomLinkMatchesRegistry } from './_fixtures/practice-classroom'

/**
 * OPS-065 G2 课后练习验收（旧 scratch-g2 实验台部分）。
 * 真实 Chrome + 真实 Scratch VM（scratch-vm 5.0.300，iframe 内运行）：
 * 基础/进阶/创作都复用课堂已有的真实任务与判定，练习只提供独立草稿键。
 *
 * OPS-088 起，G2-U1-L01…L06、G2-U2-L01/L03…L06、G2-U3-L01 与 G2-U1 / G2-U2
 * 单元项目的练习迁到 golden 工作台，原来这里依赖旧实验台界面的覆盖逐条移到
 * ops-088-g2-golden-practice.spec.ts（L03）和
 * ops-088-g2-golden-legacy-practice.spec.ts（其余课节）。
 * 只有课堂尚未迁移的 G2-U2-L02（OPS-090）仍走旧实验台，旧实验台契约留在这里。
 */
const BASE = process.env.PRACTICE_E2E_BASE ?? 'http://127.0.0.1:3502'

test.use({ baseURL: BASE })

async function waitVm(page: Page) {
  await expect(page.getByTestId('g2-vm-status')).toContainText(/已加载项目|已从本机草稿恢复|已恢复/, { timeout: 90_000 })
  await expect(page.getByTestId('g2-green-flag')).toBeEnabled({ timeout: 30_000 })
}

const OLD_LAB_LESSON = 'G2-U2-L02'
/** Classroom task each G2-U2-L02 practice reuses (g2-u2-practice.ts). */
const TASK_BY_KIND = { basic: 'practiceA', advanced: 'debug', creative: 'create' } as const

for (const kind of ['basic', 'advanced', 'creative'] as const) {
  test(`OPS-065 ${OLD_LAB_LESSON} ${kind}：旧实验台真实任务未预置答案且 VM 可运行`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'desktop functional pass')
    test.setTimeout(180_000)
    await page.goto(`/learn/practice/${OLD_LAB_LESSON}?exercise=${encodeURIComponent(`${OLD_LAB_LESSON}/${kind}`)}`)
    await expect(page.getByTestId(`practice-runner-${kind}`)).toBeVisible({ timeout: 30_000 })
    await expect(page.getByTestId('practice-goal')).not.toBeEmpty()
    await waitVm(page)
    await expect(page.getByTestId(`g2-task-${TASK_BY_KIND[kind]}`)).toHaveAttribute('data-done', 'false', { timeout: 30_000 })
    await expect(page.getByTestId('practice-pass')).toHaveCount(0)
    await expect(page.getByTestId('g2-hint-1')).toHaveCount(0)
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow).toBeLessThanOrEqual(1)
  })
}

test('OPS-084 G2 练习回课堂等于成熟度登记表的路由', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'desktop functional pass')
  test.setTimeout(120_000)
  const lesson = 'G2-U1-L01'
  await page.goto(`/learn/practice/${lesson}`)
  const runner = page.getByTestId('practice-runner-basic')
  await expect(runner).toBeVisible({ timeout: 30_000 })

  const { trialRoute, href } = await expectClassroomLinkMatchesRegistry(page, lesson)
  expect(trialRoute).toBe(`/learn/scratch-lab/${lesson}/golden`)
  expect(href).toBe(`/learn/scratch-lab/${lesson}/golden`)
  // The migrated golden workbench repeats the same classroom link in its toolbar.
  await expect(runner.getByRole('link', { name: '回课堂', exact: true })).toHaveAttribute('href', href)
})
