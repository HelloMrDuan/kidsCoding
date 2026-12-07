import { expect, test, type Page } from '@playwright/test'

/**
 * OPS-083: one shared course-detail template for every stage.
 *
 * The four approved samples (G0/G1/G2/G3 U1 L01) must all render the same
 * structure — back entry, hero with a stage-appropriate classroom scene,
 * learning goals, challenge route, practice/unit-project cards — while every
 * other lesson keeps the legacy detail page. The main CTA must stay truthful:
 * first visit → 开始学习, saved draft → 继续学习, completed → 再学一次, and it
 * always links into the real classroom.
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
    const cta = page.getByTestId('course-detail-start')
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
    await expect(page.getByTestId('course-detail-start')).toHaveAttribute(
      'data-entry-state',
      'continue',
    )
    await expect(page.getByTestId('course-detail-start')).toContainText('继续学习')

    // A completed lesson with no draft is a replay, not a first visit.
    await clearLessonStorage(page)
    await seedProgress(page, owner, item.lessonId)
    await page.reload()
    await expect(page.getByTestId('course-detail-start')).toHaveAttribute(
      'data-entry-state',
      'replay',
    )
    await expect(page.getByTestId('course-detail-start')).toContainText('再学一次')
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

test('OPS-083: non-sample lessons keep the legacy detail page; unknown lessons 404', async ({
  page,
}) => {
  await page.goto('/learn/catalog/G0-U1-L02')
  await expect(page.getByTestId('course-detail')).toHaveCount(0)
  await expect(page.getByTestId('grid-trial-entry')).toBeVisible()

  const missing = await page.goto('/learn/catalog/G0-NOT-A-LESSON')
  expect(missing?.status()).toBe(404)
})
