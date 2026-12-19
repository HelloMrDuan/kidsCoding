import { describe, expect, it } from 'vitest'

import { launchLessons } from '@/content/curriculum/launch-lessons'

import { buildParentOverview } from './build-parent-overview'

describe('buildParentOverview', () => {
  it('surfaces graduation progress as a complete two-character story', () => {
    const summary = buildParentOverview({
      profile: {
        display_name: '小小创作者',
        recommended_start_level: 'starter',
      },
      progressRecords: launchLessons.map((lesson) => ({
        lesson_id: lesson.id,
        status: 'completed',
        stars: 3,
      })),
      cardRecords: [
        { card_definition_id: 'growth-first-project' },
        { card_definition_id: 'commemorative-foundation-graduate' },
      ],
      badgeRecords: [{ badge_type: 'foundation-graduate' }],
      projectSnapshots: [
        {
          lesson_id: 'lesson-12-graduation-show',
          updated_at: '2026-03-31T10:00:00.000Z',
        },
      ],
      lessonCatalog: launchLessons,
      hasLaunchPack: false,
    })

    expect(summary.completedLessonCount).toBe(12)
    expect(summary.recentProjectCount).toBe(1)
    expect(summary.earnedStarCount).toBe(36)
    expect(summary.nextAction).toContain('启蒙毕业作品')
    expect(summary.nextAction).toContain('两个角色一起完成的完整故事')
    expect(summary.nextAction).toContain('高阶创作阶段')
  })

  it('builds recent projects with lesson titles, result summaries, and playback links', () => {
    const summary = buildParentOverview({
      profile: {
        display_name: '小小创作者',
        recommended_start_level: 'starter',
      },
      progressRecords: [
        { lesson_id: 'lesson-03-forest-story', status: 'completed', stars: 3 },
        { lesson_id: 'lesson-02-forest-greeting', status: 'completed', stars: 3 },
      ],
      cardRecords: [],
      badgeRecords: [],
      projectSnapshots: [
        {
          lesson_id: 'lesson-02-forest-greeting',
          updated_at: '2026-03-31T09:00:00.000Z',
        },
        {
          lesson_id: 'lesson-03-forest-story',
          updated_at: '2026-03-31T10:00:00.000Z',
        },
      ],
      lessonCatalog: launchLessons,
      hasLaunchPack: true,
    })

    expect(summary.recentProjects).toEqual([
      {
        lessonId: 'lesson-03-forest-story',
        lessonTitle: '森林里的第一次见面',
        lessonSummary: '小狐狸已经会走到小兔子身边，再打招呼了。',
        href: '/parent/projects/lesson-03-forest-story',
        updatedAt: '2026-03-31T10:00:00.000Z',
      },
      {
        lessonId: 'lesson-02-forest-greeting',
        lessonTitle: '小狐狸打招呼',
        lessonSummary: '现在，小狐狸已经会先出场、再打招呼了。',
        href: '/parent/projects/lesson-02-forest-greeting',
        updatedAt: '2026-03-31T09:00:00.000Z',
      },
    ])
  })

  it('suggests the second unit after the first complete project', () => {
    const summary = buildParentOverview({
      profile: {
        display_name: '小小创作者',
        recommended_start_level: 'starter',
      },
      progressRecords: [
        { lesson_id: 'lesson-01-forest-hello', status: 'completed', stars: 3 },
        { lesson_id: 'lesson-02-forest-greeting', status: 'completed', stars: 3 },
        { lesson_id: 'lesson-03-forest-story', status: 'completed', stars: 3 },
      ],
      cardRecords: [{ card_definition_id: 'growth-first-project' }],
      badgeRecords: [{ badge_type: 'lesson-lesson-03-forest-story' }],
      projectSnapshots: [
        {
          lesson_id: 'lesson-03-forest-story',
          updated_at: '2026-03-31T10:00:00.000Z',
        },
      ],
      lessonCatalog: launchLessons,
      hasLaunchPack: false,
    })

    expect(summary.earnedStarCount).toBe(9)
    expect(summary.nextAction).toContain('第一个完整作品')
    expect(summary.nextAction).toContain('第二单元')
    expect(summary.nextAction).toContain('另一个画面')
  })

  it('suggests the third unit after the second complete project', () => {
    const summary = buildParentOverview({
      profile: {
        display_name: '小小创作者',
        recommended_start_level: 'starter',
      },
      progressRecords: [
        { lesson_id: 'lesson-01-forest-hello', status: 'completed', stars: 3 },
        { lesson_id: 'lesson-02-forest-greeting', status: 'completed', stars: 3 },
        { lesson_id: 'lesson-03-forest-story', status: 'completed', stars: 3 },
        { lesson_id: 'lesson-04-meadow-scene', status: 'completed', stars: 3 },
        { lesson_id: 'lesson-05-meadow-order', status: 'completed', stars: 3 },
        { lesson_id: 'lesson-06-meadow-story', status: 'completed', stars: 3 },
      ],
      cardRecords: [{ card_definition_id: 'theme-meadow-story' }],
      badgeRecords: [{ badge_type: 'lesson-lesson-06-meadow-story' }],
      projectSnapshots: [
        {
          lesson_id: 'lesson-06-meadow-story',
          updated_at: '2026-03-31T12:00:00.000Z',
        },
      ],
      lessonCatalog: launchLessons,
      hasLaunchPack: false,
    })

    expect(summary.earnedStarCount).toBe(18)
    expect(summary.nextAction).toContain('第二个完整作品')
    expect(summary.nextAction).toContain('第三单元')
    expect(summary.nextAction).toContain('回应点击')
  })

  it('suggests the fourth unit after the interactive project', () => {
    const summary = buildParentOverview({
      profile: {
        display_name: '小小创作者',
        recommended_start_level: 'starter',
      },
      progressRecords: [
        { lesson_id: 'lesson-01-forest-hello', status: 'completed', stars: 3 },
        { lesson_id: 'lesson-02-forest-greeting', status: 'completed', stars: 3 },
        { lesson_id: 'lesson-03-forest-story', status: 'completed', stars: 3 },
        { lesson_id: 'lesson-04-meadow-scene', status: 'completed', stars: 3 },
        { lesson_id: 'lesson-05-meadow-order', status: 'completed', stars: 3 },
        { lesson_id: 'lesson-06-meadow-story', status: 'completed', stars: 3 },
        { lesson_id: 'lesson-07-garden-click', status: 'completed', stars: 3 },
        { lesson_id: 'lesson-08-garden-dialogue', status: 'completed', stars: 3 },
        { lesson_id: 'lesson-09-garden-story', status: 'completed', stars: 3 },
      ],
      cardRecords: [{ card_definition_id: 'theme-garden-story' }],
      badgeRecords: [{ badge_type: 'lesson-lesson-09-garden-story' }],
      projectSnapshots: [
        {
          lesson_id: 'lesson-09-garden-story',
          updated_at: '2026-03-31T14:00:00.000Z',
        },
      ],
      lessonCatalog: launchLessons,
      hasLaunchPack: false,
    })

    expect(summary.earnedStarCount).toBe(27)
    expect(summary.nextAction).toContain('会回应点击的互动故事')
    expect(summary.nextAction).toContain('第四单元')
    expect(summary.nextAction).toContain('启蒙毕业作品')
  })

  it('sums per-lesson stars instead of taking the maximum', () => {
    const summary = buildParentOverview({
      profile: {
        display_name: '小小创作者',
        recommended_start_level: 'starter',
      },
      progressRecords: [
        { lesson_id: 'lesson-01-forest-hello', status: 'completed', stars: 3 },
        { lesson_id: 'lesson-02-forest-greeting', status: 'completed', stars: 3 },
      ],
      cardRecords: [],
      badgeRecords: [],
      projectSnapshots: [],
      lessonCatalog: launchLessons,
      hasLaunchPack: false,
    })

    expect(summary.earnedStarCount).toBe(6)
    expect(summary.completedLessonCount).toBe(2)
  })
})

describe('buildParentOverview enlightenment isolation (OPS-103 F-03)', () => {
  const base = {
    profile: { display_name: '小小创作者', recommended_start_level: 'starter' },
    cardRecords: [],
    badgeRecords: [],
    projectSnapshots: [],
    lessonCatalog: launchLessons,
    hasLaunchPack: false,
  }

  it('other-route completions never count toward enlightenment graduation', () => {
    const summary = buildParentOverview({
      ...base,
      progressRecords: [
        // 12+ completions, but none of them are launch lessons.
        ...Array.from({ length: 12 }, (_, index) => ({
          lesson_id: `G0-U1-L${String(index + 1).padStart(2, '0')}`,
          status: 'completed',
          stars: 3,
        })),
        { lesson_id: 'G1-U1-L01', status: 'completed', stars: 3 },
        { lesson_id: 'P0-U1-L01', status: 'completed', stars: 3 },
      ],
    })
    expect(summary.completedLessonCount).toBe(0)
    expect(summary.nextAction).not.toContain('已经完成启蒙毕业作品')
  })

  it('mixed progress counts only the real launch ids, once each', () => {
    const summary = buildParentOverview({
      ...base,
      progressRecords: [
        { lesson_id: 'lesson-01-forest-hello', status: 'completed', stars: 3 },
        { lesson_id: 'lesson-01-forest-hello', status: 'completed', stars: 3 },
        { lesson_id: 'lesson-02-forest-greeting', status: 'completed', stars: 2 },
        { lesson_id: 'lesson-03-forest-story', status: 'in_progress', stars: 1 },
        { lesson_id: 'G0-U1-L01', status: 'completed', stars: 3 },
        { lesson_id: 'G3-U1-L01', status: 'completed', stars: 3 },
        { lesson_id: 'G2-U2-L02', status: 'completed', stars: 0 },
      ],
    })
    expect(summary.completedLessonCount).toBe(2)
    expect(summary.nextAction).not.toContain('已经完成启蒙毕业作品')
  })

  it('11 launch + many other-route completions still has not graduated', () => {
    const summary = buildParentOverview({
      ...base,
      progressRecords: [
        ...launchLessons.slice(0, 11).map((lesson) => ({
          lesson_id: lesson.id,
          status: 'completed',
          stars: 3,
        })),
        { lesson_id: 'G0-U1-L01', status: 'completed', stars: 3 },
        { lesson_id: 'G1-U1-L01', status: 'completed', stars: 3 },
        { lesson_id: 'G2-U1-L01', status: 'completed', stars: 3 },
      ],
    })
    expect(summary.completedLessonCount).toBe(11)
    expect(summary.nextAction).not.toContain('已经完成启蒙毕业作品')
  })
})
