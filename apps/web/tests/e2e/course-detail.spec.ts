import { expect, test, type Page } from '@playwright/test'

/**
 * OPS-083: one shared course-detail template for every stage.
 *
 * The four approved samples (G0/G1/G2/G3 U1 L01) must all render the same
 * structure — back entry, hero with a stage-appropriate classroom scene,
 * learning goals, challenge route, practice/unit-project cards. OPS-083 then
 * rolls that template out to all 96 G0–G3 core lessons; the other catalog
 * tracks keep the legacy detail page until their stage is reviewed. The main
 * CTA must stay truthful: first visit → 开始学习, saved draft → 继续学习,
 * completed → 再学一次, and it always links into the real classroom.
 */

const SAMPLES = [
  {
    id: 'G0-U1-L01',
    track: 'G0',
    variant: 'grid',
    actors: 2,
    cta: '/studio/blockly/grid/G0-U1-L01',
  },
  {
    id: 'G1-U1-L01',
    track: 'G1',
    variant: 'theatre',
    actors: 2,
    cta: '/learn/story-lab/G1-U1-L01/golden',
  },
  {
    id: 'G2-U1-L01',
    track: 'G2',
    variant: 'scratch',
    actors: 1,
    cta: '/learn/scratch-lab/G2-U1-L01',
  },
  {
    id: 'G3-U1-L01',
    track: 'G3',
    variant: 'flags',
    actors: 1,
    cta: '/learn/scratch-lab/G3-U1-L01/golden',
  },
] as const

const seedDraft = (page: Page, key: string) =>
  page.evaluate((storageKey) => {
    localStorage.setItem(storageKey, JSON.stringify({ stepIndex: 0 }))
  }, key)

const seedProgress = (page: Page, owner: string, lessonId: string) =>
  page.evaluate(
    ([progressKey, id]) => {
      localStorage.setItem(
        progressKey,
        JSON.stringify({
          currentLessonId: null,
          completedLessonIds: [id],
          completedProjectIds: [],
          projectSnapshots: [],
        }),
      )
    },
    [`kids-progress-owner-v1:${owner}:kc-progress`, lessonId] as const,
  )

const clearLessonStorage = (page: Page) =>
  page.evaluate(() => {
    for (const key of Object.keys(localStorage)) {
      if (
        key.includes('kids-grid-lesson-v1') ||
        key.includes('kidscoding-draft:') ||
        key.includes('kc-progress')
      ) {
        localStorage.removeItem(key)
      }
    }
  })

for (const sample of SAMPLES) {
  test(`OPS-083: ${sample.id} uses the shared course-detail template`, async ({ page }) => {
    await page.goto(`/learn/catalog/${sample.id}`)

    await expect(page.getByTestId('course-detail')).toBeVisible()
    await expect(page.getByTestId('course-detail-hero')).toBeVisible()
    await expect(page.getByRole('heading', { level: 1 })).not.toBeEmpty()

    // Back entry keeps the stage track.
    await expect(page.locator('a.kc-v2h-sub-action')).toHaveAttribute(
      'href',
      `/learn/catalog?track=${sample.track}`,
    )

    // The scene is stage-appropriate, not a reused G0 illustration.
    const scene = page.getByTestId('course-detail-scene')
    await expect(scene).toHaveAttribute('data-variant', sample.variant)
    await expect(scene.locator('[data-slot]')).toHaveCount(sample.actors)
    // The command strip makes the scene teach, not decorate.
    await expect(scene.locator('[class*="commandChip"]').first()).toBeVisible()

    await expect(page.getByTestId('course-detail-goals')).toBeVisible()
    await expect(page.getByTestId('course-detail-route')).toBeVisible()

    // Practice and unit project cards carry real per-course thumbnails.
    const practice = page.getByTestId('course-detail-practice')
    await expect(practice).toBeVisible()
    await expect(practice.locator('[class*="thumbArt"]').first()).toBeVisible()
    await expect(
      page.getByTestId('course-detail-unit-project').locator('[class*="thumbArt"]'),
    ).toBeVisible()

    // The CTA links into the real classroom and starts honest.
    const cta = page.locator('[data-course-detail-cta]')
    await expect(cta).toHaveAttribute('href', sample.cta)
    await expect(cta).toHaveAttribute('data-entry-state', 'start')
    await expect(cta).toContainText('开始学习')
  })
}

test('OPS-083: CTA reflects a saved draft and a completed lesson without inventing state', async ({
  page,
}) => {
  // G0 (grid classroom) and G1 (story envelope) both store drafts in
  // localStorage under owner-scoped keys; the owner is `guest` without a
  // session cookie.
  const owner = 'guest'
  const cases = [
    {
      lessonId: 'G0-U1-L01',
      draftKey: `kids-lesson-owner-v1:${owner}:kids-grid-lesson-v1:G0-U1-L01`,
    },
    {
      lessonId: 'G1-U1-L01',
      draftKey: `kids-lesson-owner-v1:${owner}:kidscoding-draft:G1-U1-L01`,
    },
  ]

  for (const item of cases) {
    await page.goto(`/learn/catalog/${item.lessonId}`)
    await clearLessonStorage(page)
    await seedDraft(page, item.draftKey)
    await page.reload()
    await expect(page.locator('[data-course-detail-cta]')).toHaveAttribute(
      'data-entry-state',
      'continue',
    )
    await expect(page.locator('[data-course-detail-cta]')).toContainText('继续学习')

    // A completed lesson with no draft is a replay, not a first visit.
    await clearLessonStorage(page)
    await seedProgress(page, owner, item.lessonId)
    await page.reload()
    await expect(page.locator('[data-course-detail-cta]')).toHaveAttribute(
      'data-entry-state',
      'replay',
    )
    await expect(page.locator('[data-course-detail-cta]')).toContainText('再学一次')
  }
})

test('OPS-083: practice anchor lands below the sticky topbar', async ({ page }) => {
  await page.goto('/learn/catalog/G1-U1-L01')
  await page.getByRole('link', { name: '看看课后练习' }).click()
  await expect(page.locator('#practice')).toBeInViewport()

  const geometry = await page.evaluate(() => {
    const panel = document.querySelector('#practice')?.getBoundingClientRect()
    const topbar = document.querySelector('.kc-topbar')?.getBoundingClientRect()
    return { panelTop: panel?.top ?? null, topbarBottom: topbar?.bottom ?? null }
  })
  expect(geometry.panelTop).not.toBeNull()
  expect(geometry.topbarBottom).not.toBeNull()
  expect(geometry.panelTop!).toBeGreaterThanOrEqual(geometry.topbarBottom! - 1)
})

test('OPS-083: every core stage renders the shared template beyond the approved sample', async ({
  page,
}) => {
  // One lesson from a later unit per stage, so the rollout is proven beyond the
  // four U1-L01 samples that were reviewed individually.
  for (const lessonId of ['G0-U2-L01', 'G1-U3-L06', 'G2-U2-L03', 'G3-U4-L06']) {
    await page.goto(`/learn/catalog/${lessonId}`)
    await expect(page.getByTestId('course-detail')).toBeVisible()
    await expect(page.getByTestId('course-detail')).toHaveAttribute('data-lesson-id', lessonId)
    await expect(page.getByRole('heading', { level: 1 })).not.toBeEmpty()
    await expect(page.getByTestId('course-detail-goals')).toBeVisible()
  }
})

const CORE_LESSON_IDS = ['G0', 'G1', 'G2', 'G3'].flatMap((track) =>
  [1, 2, 3, 4].flatMap((unit) =>
    [1, 2, 3, 4, 5, 6].map((lesson) => `${track}-U${unit}-L0${lesson}`),
  ),
)

const BREAKPOINTS = [
  { name: '1440x900', width: 1440, height: 900 },
  { name: '1366x768', width: 1366, height: 768 },
  { name: '768x1024', width: 768, height: 1024 },
  { name: '375x812', width: 375, height: 812 },
] as const

test('OPS-083: all 96 core lessons render the unified detail page in real Chrome', async ({
  page,
}) => {
  test.setTimeout(300_000)
  expect(CORE_LESSON_IDS).toHaveLength(96)
  await page.setViewportSize({ width: 1366, height: 768 })

  for (const lessonId of CORE_LESSON_IDS) {
    await page.goto(`/learn/catalog/${lessonId}`)
    await expect(page.getByTestId('course-detail')).toHaveAttribute('data-lesson-id', lessonId)
    await expect(page.getByRole('heading', { level: 1 })).not.toBeEmpty()
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow, lessonId).toBeLessThanOrEqual(1)
  }
})

for (const breakpoint of BREAKPOINTS) {
  test(`OPS-083: unified detail layout holds at ${breakpoint.name}`, async ({ page }, testInfo) => {
    // The breakpoint matrix is set explicitly, so run it once on the real
    // Chrome desktop profile instead of repeating it under the phone project.
    test.skip(testInfo.project.name !== 'desktop', 'breakpoint matrix runs at explicit sizes')
    test.setTimeout(180_000)

    for (const lessonId of ['G0-U2-L01', 'G1-U3-L06', 'G2-U2-L03', 'G3-U4-L06']) {
      await page.setViewportSize({ width: breakpoint.width, height: breakpoint.height })
      await page.goto(`/learn/catalog/${lessonId}`)

      await expect(page.getByTestId('course-detail')).toBeVisible()
      await expect(page.getByTestId('course-detail-hero')).toBeVisible()
      await expect(page.getByTestId('course-detail-goals')).toBeVisible()
      // Every lesson shows exactly one truthful entry state: a real classroom
      // CTA when the lesson is playable, or the disabled “课堂准备中” note.
      await expect(
        page.locator('[data-course-detail-cta]').or(page.getByText('课堂准备中', { exact: true })),
      ).toBeVisible()

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(overflow, `${lessonId}@${breakpoint.name}`).toBeLessThanOrEqual(1)

      await page.screenshot({
        path: testInfo.outputPath(`${lessonId}-${breakpoint.name}.png`),
        fullPage: true,
      })
    }
  })
}

test('OPS-083: non-core tracks keep the legacy detail page; unknown lessons 404', async ({
  page,
}) => {
  await page.goto('/learn/catalog/P0-U1-L01')
  await expect(page.getByTestId('course-detail')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: '这一课将学会什么？' })).toBeVisible()

  const missing = await page.goto('/learn/catalog/G0-NOT-A-LESSON')
  expect(missing?.status()).toBe(404)
})
