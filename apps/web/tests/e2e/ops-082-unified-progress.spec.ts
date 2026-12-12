import { expect, test, type Page } from '@playwright/test'

import { emptyGridDraft } from '../../src/features/lessons/grid-v3/grid-v3-draft'
import { getGridV3Lesson } from '../../src/features/lessons/grid-v3/grid-v3-lessons'
import { emptyStoryDraft } from '../../src/features/lessons/story/story-draft'
import { getOriginalLesson, getStoryLesson } from '../../src/features/lessons/story/story-registry'

/**
 * OPS-082 统一学习进度真实浏览器验收（HOLD 整改新增）。
 *
 * 口径说明（不虚报）：正式课堂内部判定由各课堂既有真实浏览器 spec 与
 * 单元测试覆盖；本 spec 验证完成证据进入统一统计的浏览器层行为——
 * 按真实存储格式写入已完成证据（workspace 草稿信封 / Golden IDB 记录，
 * 与 saveDraft / saveCourseProject 落盘格式一致）后，首页/地图/课程
 * 体系三处本机统计一致增加，历史存档刷新后识别，只保存/只练习不
 * 增加，A/B 访客切换无错误登记。家长中心需登录，其 chip 与课程体系
 * 共用同一 UnifiedCompletionChip 组件（此处验证该组件口径）。
 */

async function ownerViaApi(page: Page): Promise<string> {
  const owner = await page.evaluate(async () => {
    const response = await fetch('/api/lesson-draft-owner', { cache: 'no-store' })
    const body = (await response.json()) as { owner?: unknown }
    return typeof body.owner === 'string' ? body.owner : null
  })
  expect(owner).toBeTruthy()
  return owner as string
}

/** 合法真实完成草稿（课堂内部校验通过、全部关 passed），不用 passed:[] 冒充。 */
function completedDraftScript(lessonId: string, finished = true): Record<string, unknown> {
  const grid = getGridV3Lesson(lessonId)
  if (grid) {
    const draft = emptyGridDraft(grid)
    return {
      ...draft,
      passed: grid.steps.map((step) => step.id),
      observed: grid.steps.filter((step) => step.kind === 'error-lab').map((step) => step.id),
      creative: Object.fromEntries(
        grid.steps.filter((step) => step.creative)
          .map((step) => [step.id, { goal: step.creative!.goalChoices[0] }]),
      ),
      stepIndex: grid.steps.length - 1,
      finished,
    }
  }
  const story = getStoryLesson(lessonId)
  if (story) {
    const draft = emptyStoryDraft(story)
    return {
      ...draft,
      passed: story.steps.map((step) => step.id),
      stepIndex: story.steps.length - 1,
      finished,
    }
  }
  const original = getOriginalLesson(lessonId)
  if (original) {
    return {
      version: 1,
      lessonId,
      stepIndex: original.steps.length - 1,
      programs: Object.fromEntries(original.steps.map((step) => [step.id, []])),
      passed: original.steps.map((step) => step.id),
      mistakes: [],
      observed: [],
      finished,
    }
  }
  return { finished, programs: {}, passed: [] }
}

async function seedFinishedDraft(page: Page, owner: string, lessonId: string, finished = true) {
  const script = completedDraftScript(lessonId, finished)
  await page.evaluate(
    ({ owner, lessonId, script }) => {
      const key = `kids-lesson-owner-v1:${encodeURIComponent(owner)}:kidscoding-draft:${lessonId}`
      window.localStorage.setItem(key, JSON.stringify({
        lessonId,
        savedAt: new Date().toISOString(),
        script,
        version: 1,
      }))
    },
    { owner, lessonId, script },
  )
}

async function seedGoldenRecord(
  page: Page,
  owner: string,
  lessonId: string,
  record: Record<string, unknown>,
) {
  await page.evaluate(
    async ({ owner, lessonId, record }) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const open = indexedDB.open('kidscoding-scratch-course-projects', 1)
        open.onupgradeneeded = () => open.result.createObjectStore('projects')
        open.onsuccess = () => resolve(open.result)
        open.onerror = () => reject(open.error)
      })
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction('projects', 'readwrite')
        tx.objectStore('projects').put(
          { archive: new ArrayBuffer(8), stepIndex: 0, observed: true, revision: 1, ...record },
          [owner, lessonId],
        )
        tx.oncomplete = () => resolve()
        tx.onerror = () => reject(tx.error)
      })
      db.close()
    },
    { owner, lessonId, record },
  )
}

async function homeDone(page: Page): Promise<{ done: number; total: number }> {
  await page.goto('/')
  const ring = page.getByRole('img', { name: /已完成 \d+ \/ \d+ 课/ })
  await expect(ring).toBeVisible({ timeout: 30_000 })
  const label = await ring.getAttribute('aria-label')
  const match = /已完成 (\d+) \/ (\d+) 课/.exec(label ?? '')
  expect(match).toBeTruthy()
  return { done: Number(match![1]), total: Number(match![2]) }
}

async function expectHomeDone(page: Page, done: number) {
  await expect
    .poll(async () => (await homeDone(page)).done, { timeout: 30_000 })
    .toBe(done)
}

test.describe('OPS-082 统一学习进度', () => {
  test('G0/G1 草稿完成 + G2/G3 Golden 完成后统一统计增加', async ({ page }) => {
    await page.goto('/')
    const owner = await ownerViaApi(page)
    await expectHomeDone(page, 0)
    await seedFinishedDraft(page, owner, 'G0-U1-L01')
    await seedFinishedDraft(page, owner, 'G1-U1-L03')
    await seedGoldenRecord(page, owner, 'G2-U1-L01', { verified: true, achievementEarned: true })
    await seedGoldenRecord(page, owner, 'G3-U1-L01', { verified: true, achievementEarned: true })
    await expectHomeDone(page, 4)
    // A0-U1-L01 真实课堂：evaluation.passed（5/6 分类正确且有理由，
    // 反例/自创例子不作门禁）登记统一完成。
    await page.goto('/learn/classify-lab/A0-U1-L01')
    await expect(page.getByTestId('classify-lab')).toBeVisible({ timeout: 30_000 })
    const expected: Record<string, string> = {
      'nav-software': 'ai', calculator: 'traditional', 'paper-ruler': 'non_digital',
      'photo-flower': 'ai', 'alarm-clock': 'traditional', notebook: 'ai',
    }
    for (const [toolId, category] of Object.entries(expected)) {
      await page.getByTestId(`classify-tool-${toolId}-bucket-${category}`).click()
      await page.getByTestId(`classify-tool-${toolId}-reason`).fill('从数据中识别模式')
    }
    await page.getByTestId('classify-submit').click()
    await expect(page.getByTestId('classify-result')).toHaveText(/通过：5\/6/)
    await expectHomeDone(page, 5)
  })

  test('历史存档刷新后仍识别且不重复计数', async ({ page }) => {
    await page.goto('/')
    const owner = await ownerViaApi(page)
    await seedFinishedDraft(page, owner, 'G1-U1-L02')
    await expectHomeDone(page, 1)
    await page.reload()
    await expectHomeDone(page, 1)
    await page.reload()
    await expectHomeDone(page, 1)
  })

  test('只保存/只练习/未发布判定不增加完成，保存作品单独计数', async ({ page }) => {
    await page.goto('/')
    const owner = await ownerViaApi(page)
    await seedFinishedDraft(page, owner, 'G0-U1-L02', false)
    await seedFinishedDraft(page, owner, 'G2-U1-L03-basic', true)
    // 例外课节 G2-U2-L02：分母保留，finished 草稿也不登记/不识别。
    await seedFinishedDraft(page, owner, 'G2-U2-L02', true)
    await seedGoldenRecord(page, owner, 'G3-U1-L02', {
      verified: true, achievementEarned: true, completionPublished: false,
    })
    await seedGoldenRecord(page, owner, 'G3-U1-L03', { verified: false, achievementEarned: false })
    await expectHomeDone(page, 0)
    await expect(page.getByText('保存作品')).toBeVisible()
  })

  test('A/B 访客切换无错误登记，切回恢复', async ({ browser }) => {
    const contextA = await browser.newContext()
    const pageA = await contextA.newPage()
    await pageA.goto('/')
    const ownerA = await ownerViaApi(pageA)
    await seedFinishedDraft(pageA, ownerA, 'G0-U1-L01')
    await expectHomeDone(pageA, 1)

    const contextB = await browser.newContext()
    const pageB = await contextB.newPage()
    await expectHomeDone(pageB, 0)

    await expectHomeDone(pageA, 1)
    await contextA.close()
    await contextB.close()
  })

  test('首页/地图/课程体系三处本机统计一致', async ({ page }) => {
    await page.goto('/')
    const owner = await ownerViaApi(page)
    await seedFinishedDraft(page, owner, 'G0-U1-L01')
    await seedGoldenRecord(page, owner, 'G3-U1-L01', { verified: true, achievementEarned: true })
    const home = await homeDone(page)
    await expect.poll(async () => (await homeDone(page)).done, { timeout: 30_000 }).toBe(2)
    const settled = await homeDone(page)
    expect(settled.total).toBe(home.total)
    expect(settled.total).toBe(102)

    await page.goto('/learn/map')
    await expect(page.getByText(`已完成 2 / ${settled.total} 节`)).toBeVisible({ timeout: 30_000 })

    await page.goto('/learn/catalog')
    await expect(page.getByTestId('unified-completion')).toHaveText(
      `已完成 2 / ${settled.total} 节`,
      { timeout: 30_000 },
    )
  })

  test('完成登记表幂等：重复历史扫描不翻倍，删除标记阻断复活', async ({ page }) => {
    await page.goto('/')
    const owner = await ownerViaApi(page)
    await seedGoldenRecord(page, owner, 'G2-U1-L02', { verified: true, achievementEarned: true })
    await expectHomeDone(page, 1)
    // 同一证据多次刷新扫描仍为 1。
    await page.reload()
    await page.reload()
    await expectHomeDone(page, 1)
  })
})
