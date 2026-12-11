import { describe, expect, it } from 'vitest'

import { getLessonMaturity } from '@/features/curriculum/lesson-maturity'

import { fallbackClassroomHref, practiceClassroomHref } from './practice-classroom-href'
import type { PracticeEngine, PracticeExercise, PracticeLevel } from './practice-model'
import { listPracticeLessons } from './practice-registry'

function exercise(engine: PracticeEngine, platform?: 'g2-lab' | 'g3-golden'): PracticeExercise {
  return {
    id: 'X-U1-L01/basic',
    lessonId: 'X-U1-L01',
    unitId: 'X-U1',
    track: 'G2',
    kind: 'basic',
    engine,
    title: '测试练习',
    scenario: '场景',
    goal: '目标',
    minutes: [5, 8],
    hints: ['一', '二', '三'],
    allowedBlocks: [],
    starterBlocks: [],
    transfer: '迁移',
    sourceLessonId: engine === 'scratch' ? 'X-U1-L01' : undefined,
    ...(engine === 'scratch' ? { platform, requiredCapabilities: [], openEnded: false } : {}),
  } as unknown as PracticeExercise
}

function level(lessonId: string, engine: PracticeEngine, platform?: 'g2-lab' | 'g3-golden'): PracticeLevel {
  const one = exercise(engine, platform)
  return { lessonId, unitId: 'X-U1', track: 'G2', exercises: [one, one, one] }
}

describe('OPS-084 practice classroom routing', () => {
  it('reads the migrated golden class route from the one maturity registry', () => {
    for (const lessonId of ['G1-U1-L01', 'G2-U1-L03', 'G3-U1-L01']) {
      const maturity = getLessonMaturity(lessonId)
      // Guard the sample: these lessons are registered trials, else this test proves nothing.
      expect(maturity?.trialRoute).toBeTruthy()
      expect(practiceClassroomHref(level(lessonId, 'scratch'))).toBe(maturity!.trialRoute)
      expect(practiceClassroomHref(level(lessonId, 'scratch'))).toContain('/golden')
    }
  })

  it('follows a registered non-golden trial route instead of inventing one', () => {
    // G2-U1-L02 was the original sample (2026-12-07), but #644 migrated it to
    // the golden workbench afterwards, so its trialRoute is now golden. G2-U3-L03
    // keeps a registered non-golden Studio route, and it differs from the scratch
    // fallback ('/learn/scratch-lab/G2-U3-L03'), so this still proves the
    // registry is followed instead of inventing a route.
    const maturity = getLessonMaturity('G2-U3-L03')
    expect(maturity?.trialRoute).toBe('/studio/scratch/g2-u3-l03')
    expect(practiceClassroomHref(level('G2-U3-L03', 'scratch'))).toBe('/studio/scratch/g2-u3-l03')
  })

  it('falls back to the engine classroom only when no trial route is registered', () => {
    expect(practiceClassroomHref(level('G9-U1-L01', 'story'))).toBe('/learn/story-lab/G9-U1-L01')
    expect(practiceClassroomHref(level('G9-U1-L01', 'grid'))).toBe('/studio/blockly/grid/G9-U1-L01')
    expect(practiceClassroomHref(level('G9-U1-L01', 'event'))).toBe('/studio/blockly/event/G9-U1-L01')
    expect(practiceClassroomHref(level('G9-U1-L01', 'scratch'))).toBe('/learn/scratch-lab/G9-U1-L01')
    expect(practiceClassroomHref(level('G9-U1-L01', 'workspace'))).toBe('/learn/g9-u1-l01')
    expect(practiceClassroomHref(level('G9-U1-L01', 'u4'))).toBe('/learn/g9-u1-l01')
  })

  it('keeps the historical G3 golden fallback for scratch projects', () => {
    expect(fallbackClassroomHref('G3-U1', exercise('scratch', 'g3-golden'))).toBe('/learn/scratch-lab/X-U1-L01/golden')
  })

  it('gives every registered practice lesson exactly the classroom its maturity entry names', () => {
    const levels = listPracticeLessons()
    expect(levels.length).toBeGreaterThan(50)
    for (const level of levels) {
      const href = practiceClassroomHref(level)
      const trialRoute = getLessonMaturity(level.lessonId)?.trialRoute
      if (trialRoute) {
        expect(href, level.lessonId).toBe(trialRoute)
      } else {
        expect(href, level.lessonId).toBe(fallbackClassroomHref(level.lessonId, level.exercises[0]))
      }
    }
  })

  it('never sends a practice back to the old story classroom once a golden route is registered', () => {
    const story = listPracticeLessons().filter((level) => level.exercises[0].engine === 'story')
    // The registry must actually contain the migrated G1 story practice, else this proves nothing.
    expect(story.length).toBeGreaterThan(0)
    const golden = story.filter((level) => getLessonMaturity(level.lessonId)?.trialRoute?.endsWith('/golden'))
    expect(golden.length).toBeGreaterThan(0)
    for (const level of golden) {
      expect(practiceClassroomHref(level), level.lessonId).toBe(getLessonMaturity(level.lessonId)!.trialRoute)
      expect(practiceClassroomHref(level), level.lessonId).not.toBe(`/learn/story-lab/${level.lessonId}`)
    }
  })
})
