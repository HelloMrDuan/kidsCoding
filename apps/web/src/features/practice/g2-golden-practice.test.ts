import { describe, expect, it } from 'vitest'

import type { ConcertObservation } from '@/features/lessons/golden-scratch/concert-runtime'
import { FOREST_CONCERT_STARTER_LINE } from '@/features/lessons/golden-scratch/forest-concert-course.course'

import { G2_GOLDEN_COURSES, G2_GOLDEN_PRACTICE_JUDGES, g2GoldenArchiveKeyFor } from './g2-golden-practice'
import { judgeForestConcertPractice } from './g2-golden-practice-checks'
import { G2_U1_PRACTICE } from './g2-u1-practice'
import { parsePracticeDraft, savePracticeDraft } from './practice-storage'

const L03 = G2_U1_PRACTICE['G2-U1-L03']

function observation(partial: Partial<ConcertObservation> = {}): ConcertObservation {
  return {
    backdrop: '绿色草地',
    backdropSwitched: true,
    bellCount: 1,
    birdSounds: ['啾啾'],
    catLine: '森林的新朋友，欢迎你！',
    reachedFrameCap: false,
    ...partial,
  }
}

describe('G2-U1-L03 golden practice wiring', () => {
  it('routes every L03 exercise to the golden workbench', () => {
    expect(L03.lessonId).toBe('G2-U1-L03')
    expect(L03.exercises.map((exercise) => exercise.kind)).toEqual(['basic', 'advanced', 'creative'])
    for (const exercise of L03.exercises) {
      expect(exercise.engine).toBe('scratch')
      expect(exercise.platform).toBe('g2-golden')
      expect(exercise.sourceLessonId).toBe('G2-U1-L03')
      expect(exercise.id).toBe(`G2-U1-L03/${exercise.kind}`)
    }
    expect(G2_GOLDEN_COURSES['G2-U1-L03']).toBeTruthy()
    expect(G2_GOLDEN_PRACTICE_JUDGES['G2-U1-L03']).toBeTruthy()
    expect(G2_GOLDEN_COURSES['G2-U1-L03'].course.sample).toContain('g2-u1-l03-forest-concert')
  })

  it('keeps practice goals different from the classroom steps', () => {
    const classroomGoals = G2_GOLDEN_COURSES['G2-U1-L03'].course.activities.map((activity) => activity.goal)
    for (const exercise of L03.exercises) {
      expect(classroomGoals).not.toContain(exercise.goal)
      expect(exercise.hints).toHaveLength(3)
    }
    expect(L03.exercises[0].goal).toContain('绿色草地')
    expect(L03.exercises[0].goal).toContain('啾啾')
    expect(L03.exercises[1].goal).toContain('只响一次')
    expect(L03.exercises[2].goal).toContain('主持词')
  })

  it('uses a separate practice archive key accepted by the envelope', () => {
    expect(g2GoldenArchiveKeyFor('G2-U1-L03/basic', 'G2-U1-L03')).toBe('G2-U1-L03-basic')
    expect(g2GoldenArchiveKeyFor('G2-U1-L03/advanced', 'G2-U1-L03')).toBe('G2-U1-L03-advanced')
    expect(g2GoldenArchiveKeyFor('G2-U1-L03/creative', 'G2-U1-L03')).toBe('G2-U1-L03-creative')
    const store = {
      value: '',
      getItem() { return this.value || null },
      setItem(_key: string, value: string) { this.value = value },
    }
    savePracticeDraft(store as unknown as Storage, 'guest:kid-a', {
      exerciseId: 'G2-U1-L03/basic',
      lessonId: 'G2-U1-L03',
      unitId: 'G2-U1',
      kind: 'basic',
      title: '小鸟唱新歌',
      blocks: [],
      engine: 'scratch',
      archiveKey: 'G2-U1-L03-basic',
      passed: false,
    })
    const parsed = parsePracticeDraft(store.value)
    expect(parsed?.engine).toBe('scratch')
    expect(parsed?.archiveKey).toBe('G2-U1-L03-basic')
  })
})

describe('G2-U1-L03 practice judging', () => {
  it('basic requires grass and the bird chirp, and fails with one missing', () => {
    expect(judgeForestConcertPractice('basic', observation(), false).passed).toBe(true)
    const noBird = judgeForestConcertPractice('basic', observation({ birdSounds: ['叽叽'] }), false)
    expect(noBird.passed).toBe(false)
    expect(noBird.detail).toContain('啾啾')
    const noGrass = judgeForestConcertPractice('basic', observation({ backdrop: '夜晚森林' }), false)
    expect(noGrass.passed).toBe(false)
    expect(noGrass.detail).toContain('夜晚森林')
  })

  it('advanced records the repeated bell first and only passes after a one-ring fix', () => {
    const recorded = judgeForestConcertPractice('advanced', observation({ bellCount: 3 }), false)
    expect(recorded.passed).toBe(false)
    expect(recorded.observed).toBe(true)
    expect(recorded.detail).toContain('响了 3 次')

    const tooEarly = judgeForestConcertPractice('advanced', observation({ bellCount: 1 }), false)
    expect(tooEarly.passed).toBe(false)
    expect(tooEarly.observed).toBeUndefined()
    expect(tooEarly.detail).toContain('先保留原来的重复脚本')

    expect(judgeForestConcertPractice('advanced', observation({ bellCount: 1 }), true).passed).toBe(true)

    const stillRepeating = judgeForestConcertPractice('advanced', observation({ bellCount: 3 }), true)
    expect(stillRepeating.passed).toBe(false)
    expect(stillRepeating.detail).toContain('重复次数')

    const wrongBackdrop = judgeForestConcertPractice('advanced', observation({ backdrop: '夜晚森林' }), true)
    expect(wrongBackdrop.passed).toBe(false)
    expect(wrongBackdrop.detail).toContain('夜晚森林')
  })

  it('creative requires grass, one ring, the bird chirp and a self-written host line', () => {
    expect(judgeForestConcertPractice('creative', observation(), false).passed).toBe(true)
    expect(judgeForestConcertPractice('creative', observation({ catLine: FOREST_CONCERT_STARTER_LINE }), false).passed).toBe(false)
    expect(judgeForestConcertPractice('creative', observation({ birdSounds: [] }), false).passed).toBe(false)
    expect(judgeForestConcertPractice('creative', observation({ bellCount: 2 }), false).passed).toBe(false)
    expect(judgeForestConcertPractice('creative', observation({ backdrop: '夜晚森林' }), false).passed).toBe(false)
  })

  it('rejects a script that never stops', () => {
    const result = judgeForestConcertPractice('basic', observation({ reachedFrameCap: true }), false)
    expect(result.passed).toBe(false)
    expect(result.detail).toContain('还在继续')
  })
})
