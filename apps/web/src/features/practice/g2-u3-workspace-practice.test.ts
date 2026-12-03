/**
 * G2-U3 LessonWorkspace 课后练习数据与判定组合的单元测试。
 *
 * 这些测试直接构造课堂 judgeRun 所消费的 RunTrace，用来核对“练习判定 = 课堂
 * 真实判定 + 练习附加条件”的组合逻辑；真实浏览器里的运行证据在
 * tests/e2e/ops-063-g2-u3-workspace-practice.spec.ts。
 */
import { describe, expect, it } from 'vitest'

import { validateLessonContract } from '@/features/lessons/workspace/lesson-contract'

import { G2_U3_L02_PRACTICE, G2_U3_L03_PRACTICE, G2_U3_L04_PRACTICE, G2_U3_L05_PRACTICE, G2_U3_L06_PRACTICE, G2_U3_PROJECT, G2_U3_WORKSPACE_PRACTICE } from './g2-u3-workspace-practice'
import { practiceContract, practiceLessonId } from './workspace-practice'

const lessons = [G2_U3_L02_PRACTICE, G2_U3_L03_PRACTICE, G2_U3_L04_PRACTICE, G2_U3_L05_PRACTICE, G2_U3_L06_PRACTICE]

describe('G2-U3 workspace practice data', () => {
  it('covers five lessons with three exercises each and unique ids / draft keys', () => {
    expect(Object.keys(G2_U3_WORKSPACE_PRACTICE)).toEqual(['G2-U3-L02', 'G2-U3-L03', 'G2-U3-L04', 'G2-U3-L05', 'G2-U3-L06'])
    const ids = new Set<string>()
    const keys = new Set<string>()
    for (const level of lessons) {
      expect(level.exercises.map((item) => item.kind)).toEqual(['basic', 'advanced', 'creative'])
      for (const exercise of level.exercises) {
        expect(exercise.engine).toBe('workspace')
        expect(exercise.unitId).toBe('G2-U3')
        expect(exercise.lessonId).toBe(level.lessonId)
        expect(exercise.sourceLessonId).toBe(level.lessonId)
        expect(ids.has(exercise.id)).toBe(false)
        ids.add(exercise.id)
        const key = practiceLessonId(exercise.sourceLessonId, exercise.kind)
        expect(keys.has(key)).toBe(false)
        keys.add(key)
      }
    }
    expect(ids.size).toBe(15)
    expect(keys.size).toBe(15)
  })

  it('builds a valid independent contract per exercise, with a draft key different from the classroom', () => {
    for (const level of lessons) {
      for (const exercise of level.exercises) {
        const contract = practiceContract({
          lessonId: level.lessonId,
          title: '课堂',
          goal5: ['a', 'b', 'c', 'd', 'e'],
          brief: 'brief',
          step: 'step',
          hints: ['1', '2', '3'],
          engine: 'scratch-vm',
          judging: { stageRule: 's', taskRule: 't', knowledgeRule: 'k', scopeLabel: '教学定向' },
          draftKey: `kidscoding-draft:${level.lessonId}`,
        }, {
          lessonId: level.lessonId,
          title: exercise.title,
          scenario: exercise.scenario,
          goal: exercise.goal,
          hints: exercise.hints,
          kind: exercise.kind,
        })
        expect(validateLessonContract(contract)).toEqual([])
        expect(contract.lessonId).toBe(practiceLessonId(level.lessonId, exercise.kind))
        expect(contract.draftKey).not.toBe(`kidscoding-draft:${level.lessonId}`)
        expect(contract.title).toBe(exercise.title)
        expect(contract.judging.scopeLabel).toBe(exercise.kind === 'creative' ? '开放创作' : '教学定向')
      }
    }
  })

  it('does not start the child inside a classroom answer and keeps practice out of lesson progress', () => {
    for (const level of lessons) {
      for (const exercise of level.exercises) {
        expect(exercise.starterBlocks).toEqual([])
        expect(exercise.id.endsWith(`/${exercise.kind}`)).toBe(true)
      }
    }
  })

  it('registers the U3 unit project on the real L06 relay rules', () => {
    expect(G2_U3_PROJECT.engine).toBe('workspace')
    expect(G2_U3_PROJECT.sourceLessonId).toBe('G2-U3-L06')
    expect(G2_U3_PROJECT.workspaceLevelId).toBe('solve')
    expect(typeof G2_U3_PROJECT.workspaceEvaluate).toBe('function')
  })
})

/* ------------------------------------------------------------- fixtures */

const stoppedTrace = { endedBy: 'stopped' as const }

function l02Trace(levelId: string, loopSteps: number[], fruitX: number, landingFrame: number) {
  return {
    levelId,
    runId: 1,
    fingerprint: 'fp',
    endedBy: 'landed' as const,
    framesRun: landingFrame + 2,
    start: { basketX: 0, fruitX },
    landing: { frame: landingFrame, basketX: loopSteps.reduce((a, b) => a + b, 0), fruitX, fruitY: -130 },
    basketMoves: loopSteps.map((dx, index) => ({ frame: index + 1, dx, inLoop: true })),
  }
}

function l03Trace(levelId: string, from: number, to: number, values: number[]) {
  return {
    levelId,
    runId: 1,
    fingerprint: 'fp',
    endedBy: 'finished' as const,
    framesRun: values.length + 1,
    seeded: false,
    draws: values.map((value, index) => ({ frame: index + 1, from, to, value, inLoop: true })),
    placements: values.map((x, index) => ({ frame: index + 1, x })),
  }
}

function l04Trace(levelId: string, by: number, options: { hideRed?: boolean; blueScore?: number; redScores?: number } = {}) {
  const redScores = options.redScores ?? 1
  const scores: Array<{ frame: number; ball: '红球' | '蓝球'; by: number }> =
    Array.from({ length: redScores }, (_, index) => ({ frame: 10 + index, ball: '红球' as const, by }))
  if (options.blueScore) scores.push({ frame: 12, ball: '蓝球' as const, by: options.blueScore })
  return {
    levelId,
    runId: 1,
    fingerprint: 'fp',
    endedBy: 'finished' as const,
    framesRun: 40,
    checks: [
      ...scores.filter((score) => score.ball === '红球').map((score) => ({ frame: score.frame, ball: '红球' as const, result: true })),
      ...scores.filter((score) => score.ball === '蓝球').map((score) => ({ frame: score.frame, ball: '蓝球' as const, result: false })),
    ],
    scores,
    hides: options.hideRed ? [{ frame: 11, ball: '红球' as const }] : [],
    finalScore: scores.reduce((sum, score) => sum + score.by, 0),
    visible: { 红球: !options.hideRed, 蓝球: true },
  }
}

function l05Trace(levelId: string, start: number) {
  const frames = Array.from({ length: start + 1 }, (_, index) => ({
    frame: index + 1,
    timeLeft: start - index,
    score: index + 1,
  }))
  const last = frames[frames.length - 1]
  return {
    levelId,
    runId: 1,
    fingerprint: 'fp',
    endedBy: 'finished' as const,
    frames,
    broadcasts: [last.frame],
    checks: [{ frame: last.frame, value: last.timeLeft, result: true }],
  }
}

function l06Trace(levelId: string) {
  return {
    levelId,
    runId: 1,
    fingerprint: 'fp',
    endedBy: 'finished' as const,
    framesRun: 30,
    endReason: 'timeup' as const,
    winFrame: null,
    timeupFrame: 20,
    randoms: [
      { frame: 1, value: -100 },
      { frame: 5, value: 0 },
      { frame: 9, value: 100 },
    ],
    spawns: [
      { frame: 1, x: -100 },
      { frame: 5, x: 0 },
      { frame: 9, x: 100 },
    ],
    checks: [{ frame: 3, result: true }],
    scores: [{ frame: 3, by: 1 }],
    hides: [{ frame: 3 }],
    finalScore: 1,
    finalTimeLeft: 0,
    fruitVisible: false,
    basketX: -100,
  }
}

/* --------------------------------------------------------- evaluations */

describe('practice verdicts are the classroom judge plus objective practice extras', () => {
  it('L02: left-side catch passes; a stopped run is never judged as passed', () => {
    const basic = G2_U3_L02_PRACTICE.exercises[0].evaluate
    expect(basic(l02Trace('transferLeft', [-50, -50], -100, 28), 'transferLeft').passed).toBe(true)
    expect(basic(stoppedTrace, 'transferLeft').passed).toBe(false)

    const advanced = G2_U3_L02_PRACTICE.exercises[1].evaluate
    expect(advanced(l02Trace('transferFast', [50, 50, 50], 150, 10), 'transferFast').passed).toBe(true)
    // Only two loop moves: the classroom judge may pass, but the practice extra requires at least 3.
    expect(advanced(l02Trace('transferFast', [75, 75], 150, 10), 'transferFast').passed).toBe(false)
  })

  it('L03: practice ranges are narrower than the classroom and must still be random-looking', () => {
    const basic = G2_U3_L03_PRACTICE.exercises[0].evaluate
    const values = [10, 180, 50, 90, 120, 30, 160, 20, 140, 70]
    expect(basic(l03Trace('transferRight', 0, 180, values), 'transferRight').passed).toBe(true)
    // A classroom full-stage random range is too wide for this practice.
    expect(basic(l03Trace('transferRight', -200, 200, values.map((v) => v - 100)), 'transferRight').passed).toBe(false)

    const creative = G2_U3_L03_PRACTICE.exercises[2].evaluate
    expect(creative(l03Trace('solve', -200, 200, values.map((v) => v - 100)), 'solve').passed).toBe(true)
  })

  it('L04: points and the hide extra are enforced, while creative allows its own score', () => {
    const basic = G2_U3_L04_PRACTICE.exercises[0].evaluate
    expect(basic(l04Trace('transferSlow', 1), 'transferSlow').passed).toBe(true)
    expect(basic(l04Trace('transferSlow', 2), 'transferSlow').passed).toBe(false)

    const advanced = G2_U3_L04_PRACTICE.exercises[1].evaluate
    expect(advanced(l04Trace('transferPoints', 2, { hideRed: true }), 'transferPoints').passed).toBe(true)
    expect(advanced(l04Trace('transferPoints', 2), 'transferPoints').passed).toBe(false)

    const creative = G2_U3_L04_PRACTICE.exercises[2].evaluate
    expect(creative(l04Trace('solve', 3), 'solve').passed).toBe(true)
    expect(creative(l04Trace('solve', 3, { blueScore: 3 }), 'solve').passed).toBe(false)
    expect(creative(l04Trace('solve', 3, { redScores: 2 }), 'solve').passed).toBe(false)
  })

  it('L05: start seconds must match the practice level; creative accepts its own countdown', () => {
    const basic = G2_U3_L05_PRACTICE.exercises[0].evaluate
    expect(basic(l05Trace('solve', 10), 'solve').passed).toBe(true)
    // A 6-second countdown does not satisfy the classroom 10-second level.
    expect(basic(l05Trace('solve', 6), 'solve').passed).toBe(false)

    const advanced = G2_U3_L05_PRACTICE.exercises[1].evaluate
    expect(advanced(l05Trace('transferShort', 6), 'transferShort').passed).toBe(true)

    const creative = G2_U3_L05_PRACTICE.exercises[2].evaluate
    expect(creative(l05Trace('solve', 8), 'solve').passed).toBe(true)
  })

  it('L06: relay rules are checked from the real trace; creative only requires a real ending', () => {
    const basic = G2_U3_L06_PRACTICE.exercises[0].evaluate
    expect(basic(l06Trace('solve'), 'solve').passed).toBe(true)
    const late = l06Trace('solve')
    late.scores.push({ frame: 25, by: 1 })
    late.finalScore = 2
    expect(basic(late, 'solve').passed).toBe(false)

    const creative = G2_U3_L06_PRACTICE.exercises[2].evaluate
    const broken = { ...l06Trace('solve'), endReason: null as null, timeupFrame: null as null }
    expect(creative(broken, 'solve').passed).toBe(false)
    expect(creative(l06Trace('solve'), 'solve').passed).toBe(true)
  })
})
