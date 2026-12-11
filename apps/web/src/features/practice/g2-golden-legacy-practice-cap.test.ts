import { beforeEach, describe, expect, it, vi } from 'vitest'

import { emptyG2Observations, type G2Observations } from '@/content/curriculum/g2-u1-scratch-lessons'

import type { CourseJudgment } from '@/features/lessons/golden-scratch/scratch-course-editor'

import { createG2LegacyPracticeSession, G2_PRACTICE_INCOMPLETE_RUN } from './g2-golden-legacy-practice'

/** What the editor does when it formally accepts a judgment (#650 commit point passed). */
function accept(result: CourseJudgment) {
  result.commit?.()
  return result
}

/** A G2-U2-L06 run that recorded one film; `stop` is the ending's stop block, if it ran. */
function filmRun({ stop }: { stop: { option: string; t: number } | null }) {
  const obs = emptyG2Observations()
  obs.filmRuns.push({ broadcasts: [], frames: [], sounds: [], lines: [], stop, ended: false })
  return obs
}

const { observeLegacyG2 } = vi.hoisted(() => ({ observeLegacyG2: vi.fn() }))
vi.mock('@/features/lessons/golden-scratch/legacy-g2-runtime', () => ({ observeLegacyG2 }))

const bytes = new ArrayBuffer(0)

function run(observations: G2Observations, reachedFrameCap: boolean) {
  return { observations, reachedFrameCap }
}

/** A windmill click run that turned 90 degrees (part of G2-U1-L04 basic). */
function windmill90() {
  const obs = emptyG2Observations()
  obs.clickTurns['风车'] = [90]
  return obs
}

/** A finished green-flag run that left the cat inside L04_FISH_ZONE (x 100–170, y -90–-50). */
function catAtFish() {
  const obs = emptyG2Observations()
  obs.flagRuns.push({ backdrop: '', stagePlays: 0, positions: { 小橘猫: { x: 130, y: -70 } } })
  return obs
}

describe('OPS-088 G2 golden practice session: runs that hit the frame cap', () => {
  beforeEach(() => observeLegacyG2.mockReset())

  it('reports the run-time limit, does not count the run, and drops its observations', async () => {
    const session = createG2LegacyPracticeSession({ exerciseId: 'G2-U1-L04/basic', lessonId: 'G2-U1-L04', goal: '目标', project: false })!

    observeLegacyG2.mockResolvedValueOnce(run(windmill90(), true))
    // A capped run has nothing to commit, even if the editor were to accept the check.
    expect(accept(await session.judge(bytes))).toEqual({ passed: false, detail: G2_PRACTICE_INCOMPLETE_RUN })
    expect(session.runs()).toBe(0)

    // The capped run's 90-degree turn must not be accumulated into later checks.
    observeLegacyG2.mockResolvedValueOnce(run(catAtFish(), false))
    const after = accept(await session.judge(bytes))
    expect(after.passed).toBe(false)
    expect(session.runs()).toBe(1)
  })

  it('control: the same two runs pass when neither hits the cap', async () => {
    const session = createG2LegacyPracticeSession({ exerciseId: 'G2-U1-L04/basic', lessonId: 'G2-U1-L04', goal: '目标', project: false })!
    observeLegacyG2.mockResolvedValueOnce(run(windmill90(), false))
    expect(accept(await session.judge(bytes)).passed).toBe(false)
    observeLegacyG2.mockResolvedValueOnce(run(catAtFish(), false))
    expect(accept(await session.judge(bytes)).passed).toBe(true)
    expect(session.runs()).toBe(2)
  })

  it('film lesson: only a completed ending observation window can excuse a capped run', async () => {
    const session = createG2LegacyPracticeSession({ exerciseId: 'G2-U2-L06/basic', lessonId: 'G2-U2-L06', goal: '目标', project: false })!
    const capped = run(filmRun({ stop: { option: 'this script', t: 31_000 } }), true)
    observeLegacyG2.mockResolvedValueOnce(capped)
    expect(accept(await session.judge(bytes))).toEqual({ passed: false, detail: G2_PRACTICE_INCOMPLETE_RUN })
    expect(session.runs()).toBe(0)

    observeLegacyG2.mockResolvedValueOnce({ ...capped, filmTailTruncated: true })
    expect(accept(await session.judge(bytes)).detail).toContain('已累计 1 次真实运行')
    expect(session.runs()).toBe(1)
  })

  it('film lesson: reaching the cap without a real ending is a run-time limit, not counted', async () => {
    const session = createG2LegacyPracticeSession({ exerciseId: 'G2-U2-L06/basic', lessonId: 'G2-U2-L06', goal: '目标', project: false })!
    // No film was recorded at all.
    observeLegacyG2.mockResolvedValueOnce(run(emptyG2Observations(), true))
    expect(accept(await session.judge(bytes))).toEqual({ passed: false, detail: G2_PRACTICE_INCOMPLETE_RUN })
    // The film started but its ending stop block never ran before the cap.
    observeLegacyG2.mockResolvedValueOnce(run(filmRun({ stop: null }), true))
    expect(accept(await session.judge(bytes))).toEqual({ passed: false, detail: G2_PRACTICE_INCOMPLETE_RUN })
    expect(session.runs()).toBe(0)
  })

  it('film lesson: an earlier ending does not excuse a later capped run without one', async () => {
    const session = createG2LegacyPracticeSession({ exerciseId: 'G2-U2-L06/basic', lessonId: 'G2-U2-L06', goal: '目标', project: false })!
    observeLegacyG2.mockResolvedValueOnce(run(filmRun({ stop: { option: 'all', t: 31_000 } }), false))
    accept(await session.judge(bytes))
    expect(session.runs()).toBe(1)
    // The evidence must come from this run, not from the accumulated history.
    observeLegacyG2.mockResolvedValueOnce(run(filmRun({ stop: null }), true))
    expect(accept(await session.judge(bytes))).toEqual({ passed: false, detail: G2_PRACTICE_INCOMPLETE_RUN })
    expect(session.runs()).toBe(1)
  })
})
