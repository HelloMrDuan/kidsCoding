import { describe, expect, it } from 'vitest'

import { emptyG2Observations, type G2Observations } from '@/content/curriculum/g2-u1-scratch-lessons'
import { g2u3ScratchLessons } from '@/content/curriculum/g2-u3-scratch-lessons'

import { practiceCheckFor } from './g2-practice-checks'
import { G2_U3_PRACTICE } from './g2-u3-practice'

function obs(overrides: Partial<G2Observations>): G2Observations {
  return { ...emptyG2Observations(), ...overrides }
}

describe('G2-U3 post-lesson practice', () => {
  it('registers G2-U3-L01 with three exercises and a practice-specific check', () => {
    const level = G2_U3_PRACTICE['G2-U3-L01']
    expect(level.exercises.map((exercise) => exercise.kind)).toEqual(['basic', 'advanced', 'creative'])
    const lesson = g2u3ScratchLessons['G2-U3-L01']
    for (const exercise of level.exercises) {
      const task = lesson.tasks.find((item) => item.id === exercise.taskId)
      expect(task, exercise.id).toBeTruthy()
      expect(exercise.goal).not.toBe(task!.goal)
      expect(practiceCheckFor(exercise.id), exercise.id).toBeTypeOf('function')
    }
  })

  it('basic: three rights then one left, ending at x 20', () => {
    const check = practiceCheckFor('G2-U3-L01/basic')!
    const presses = [
      { key: 'right arrow', x: 0 },
      { key: 'right arrow', x: 10 },
      { key: 'right arrow', x: 20 },
      { key: 'left arrow', x: 30 },
    ]
    expect(check(obs({ keyPresses: presses }), 20)).toBe(true)
    expect(check(obs({ keyPresses: presses }), 40)).toBe(false)
  })

  it('advanced: two rights then two lefts back to x 0', () => {
    const check = practiceCheckFor('G2-U3-L01/advanced')!
    const presses = [
      { key: 'right arrow', x: 0 },
      { key: 'right arrow', x: 10 },
      { key: 'left arrow', x: 20 },
      { key: 'left arrow', x: 10 },
    ]
    expect(check(obs({ keyPresses: presses }), 0)).toBe(true)
    expect(check(obs({ keyPresses: presses }), 5)).toBe(false)
  })

  it('creative: non-default steps on both keys still return to x 0', () => {
    const check = practiceCheckFor('G2-U3-L01/creative')!
    const custom = [
      { key: 'right arrow', x: 0 },
      { key: 'right arrow', x: 15 },
      { key: 'left arrow', x: 30 },
      { key: 'left arrow', x: 15 },
    ]
    const defaults = [
      { key: 'right arrow', x: 0 },
      { key: 'right arrow', x: 10 },
      { key: 'left arrow', x: 20 },
      { key: 'left arrow', x: 10 },
    ]
    expect(check(obs({ keyPresses: custom }), 0)).toBe(true)
    expect(check(obs({ keyPresses: defaults }), 0)).toBe(false)
  })
})
