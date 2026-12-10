import { beforeEach, describe, expect, it, vi } from 'vitest'

import { emptyG2Observations, type G2Observations } from '@/content/curriculum/g2-u1-scratch-lessons'

import { createG2LegacyPracticeSession, G2_PRACTICE_INCOMPLETE_RUN } from './g2-golden-legacy-practice'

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
    expect(await session.judge(bytes)).toEqual({ passed: false, detail: G2_PRACTICE_INCOMPLETE_RUN })
    expect(session.runs()).toBe(0)

    // The capped run's 90-degree turn must not be accumulated into later checks.
    observeLegacyG2.mockResolvedValueOnce(run(catAtFish(), false))
    const after = await session.judge(bytes)
    expect(after.passed).toBe(false)
    expect(session.runs()).toBe(1)
  })

  it('control: the same two runs pass when neither hits the cap', async () => {
    const session = createG2LegacyPracticeSession({ exerciseId: 'G2-U1-L04/basic', lessonId: 'G2-U1-L04', goal: '目标', project: false })!
    observeLegacyG2.mockResolvedValueOnce(run(windmill90(), false))
    expect((await session.judge(bytes)).passed).toBe(false)
    observeLegacyG2.mockResolvedValueOnce(run(catAtFish(), false))
    expect((await session.judge(bytes)).passed).toBe(true)
    expect(session.runs()).toBe(2)
  })

  it('still judges the film lesson when it reaches the cap after its ending', async () => {
    const session = createG2LegacyPracticeSession({ exerciseId: 'G2-U2-L06/basic', lessonId: 'G2-U2-L06', goal: '目标', project: false })!
    observeLegacyG2.mockResolvedValueOnce(run(emptyG2Observations(), true))
    const result = await session.judge(bytes)
    expect(result.detail).not.toBe(G2_PRACTICE_INCOMPLETE_RUN)
    expect(session.runs()).toBe(1)
  })
})
