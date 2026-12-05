import { describe, expect, it } from 'vitest'

import { emptyG2Observations, type G2Observations } from '@/content/curriculum/g2-u1-scratch-lessons'
import { g2u2ScratchLessons } from '@/content/curriculum/g2-u2-scratch-lessons'

import { G2_U2_PRACTICE, G2_U2_PROJECT } from './g2-u2-practice'
import { G2_PRACTICE_CHECKS, practiceCheckFor } from './g2-practice-checks'

const levels = Object.values(G2_U2_PRACTICE)
const allChecks = Object.values(G2_PRACTICE_CHECKS)

function obs(overrides: Partial<G2Observations>): G2Observations {
  return { ...emptyG2Observations(), ...overrides }
}

describe('G2-U2 post-lesson practice', () => {
  it('covers all six G2-U2 lessons with basic / advanced / creative', () => {
    expect(levels.map((level) => level.lessonId)).toEqual([
      'G2-U2-L01', 'G2-U2-L02', 'G2-U2-L03', 'G2-U2-L04', 'G2-U2-L05', 'G2-U2-L06',
    ])
    for (const level of levels) {
      expect(level.track).toBe('G2')
      expect(level.unitId).toBe('G2-U2')
      expect(level.exercises.map((exercise) => exercise.kind)).toEqual(['basic', 'advanced', 'creative'])
      for (const exercise of level.exercises) {
        expect(exercise.engine).toBe('scratch')
        expect(exercise.starterBlocks).toEqual([])
        expect(exercise.hints).toHaveLength(3)
        expect(practiceCheckFor(exercise.id), `${exercise.id} check`).toBeTypeOf('function')
      }
    }
  })

  it('uses the real lesson task blocks but a different practice goal and evaluator', () => {
    for (const level of levels) {
      const lesson = g2u2ScratchLessons[level.lessonId]
      for (const exercise of level.exercises) {
        const task = lesson.tasks.find((item) => item.id === exercise.taskId)
        expect(task, `${exercise.id} task`).toBeTruthy()
        expect(exercise.goal).not.toBe(task!.goal)
        expect(exercise.goal.length).toBeGreaterThan(10)
        expect(exercise.requiredCapabilities).toEqual([task!.skill])
      }
    }
  })

  it('exposes a check for every registered G2 exercise and fails on empty observations', () => {
    const empty = emptyG2Observations()
    expect(allChecks.length).toBe(39)
    for (const check of allChecks) expect(check(empty, null)).toBe(false)
  })

  it('U2-L01 basic needs a full, visible cycle in one run', () => {
    const check = practiceCheckFor('G2-U2-L01/basic')!
    const run = (avgMs: number): G2Observations => obs({
      frameRuns: [{ frames: { 小橘猫: { count: 4, avgMs, end: '走路1' } }, positions: { 小橘猫: { x: 0, y: 0 } } }],
    })
    expect(check(run(200), null)).toBe(true)
    expect(check(run(40), null)).toBe(false)
  })

  it('U2-L02 basic needs long phases, an owl that only hoots at night, and a stop', () => {
    const check = practiceCheckFor('G2-U2-L02/basic')!
    const run = (speech: Array<{ target: string; backdrop: string }>, stopped: boolean): G2Observations => obs({
      cycleRuns: [{ switches: 3, avgMs: 3200, speech, finished: false, stopped }],
    })
    expect(check(run([{ target: '猫头鹰', backdrop: '夜晚' }], true), null)).toBe(true)
    expect(check(run([{ target: '猫头鹰', backdrop: '白天' }], true), null)).toBe(false)
    expect(check(run([{ target: '猫头鹰', backdrop: '夜晚' }], false), null)).toBe(false)
  })

  it('U2-L03 basic needs exactly four bars played steadily', () => {
    const check = practiceCheckFor('G2-U2-L03/basic')!
    const hits = Array.from({ length: 16 }, (_, i) => ({
      target: '小鼓',
      sound: i % 4 === 3 ? '嗒' : '咚',
      ms: i * 500,
    }))
    expect(check(obs({ beatRuns: [{ hits, finished: true }] }), null)).toBe(true)
    expect(check(obs({ beatRuns: [{ hits: hits.slice(0, 8), finished: true }] }), null)).toBe(false)
  })

  it('U2-L04 basic needs a closed loop and at least 10 costume frames', () => {
    const check = practiceCheckFor('G2-U2-L04/basic')!
    const flight = (turns: number, frames: number, x: number): G2Observations => obs({
      frameRuns: [{
        frames: { 蝴蝶: { count: frames, avgMs: 100, end: '扇动2' } },
        positions: { 蝴蝶: { x, y: 60 } },
        turns: { 蝴蝶: turns },
      }],
    })
    expect(check(flight(360, 12, -60), null)).toBe(true)
    expect(check(flight(360, 6, -60), null)).toBe(false)
  })

  it('U2-L05 basic needs both performers on time with new lines', () => {
    const check = practiceCheckFor('G2-U2-L05/basic')!
    const performance = (saidAt: Record<string, number>): G2Observations => obs({
      broadcastRuns: [{
        message: '开演', speakers: ['小狐狸', '小白兔'], backdrop: '舞台', positions: {},
        saidAt,
      }],
      lastSaid: { 小狐狸: '我是小闪电！', 小白兔: '我是跳跳！' },
    })
    expect(check(performance({ 小狐狸: 1000, 小白兔: 1040 }), null)).toBe(true)
    expect(check(performance({ 小狐狸: 1000, 小白兔: 1600 }), null)).toBe(false)
  })

  it('U2-L06 basic needs synced frames, all scenes and 30–60 seconds', () => {
    const check = practiceCheckFor('G2-U2-L06/basic')!
    const frames = Array.from({ length: 10 }, (_, i) => 5000 + i * 500)
    const film = (end: number): G2Observations => obs({
      filmRuns: [{
        broadcasts: [{ message: '开头', t: 0 }, { message: '中段', t: 5000 }, { message: '结尾', t: end }],
        frames,
        sounds: [...frames],
        lines: [],
        stop: { option: 'all', t: end },
        ended: true,
      }],
    })
    expect(check(film(35000), null)).toBe(true)
    expect(check(film(15000), null)).toBe(false)
  })

  it('maps the unit project onto the real L06 creative task', () => {
    expect(G2_U2_PROJECT.engine).toBe('scratch')
    expect(G2_U2_PROJECT.sourceLessonId).toBe('G2-U2-L06')
    expect(G2_U2_PROJECT.sourceTaskId).toBe('create')
    expect(G2_U2_PROJECT.suggestions).toHaveLength(3)
    expect(G2_U2_PROJECT.objectiveAcceptance.length).toBeGreaterThanOrEqual(3)
    expect(G2_U2_PROJECT.starterBlocks).toEqual([])
  })
})
