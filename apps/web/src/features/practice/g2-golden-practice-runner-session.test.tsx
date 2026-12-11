/**
 * OPS-088 / #656 复审 P1-02：练习运行器的累计判定会话生命周期。
 *
 * - 不同学习身份（#655 语义：`guest:<id>` / `user:<id>`）不共享累计观测：
 *   owner 变化时运行器重建判定会话。
 * - 编辑器报告作品重新装进 GUI（onWorkLoaded）时，旧观测失效。
 * - 对照：同一身份、同一份作品的合法连续运行仍然累计并通过。
 *
 * 编辑器替换为只记录属性的桩，运行器把真实的 judge / onWorkLoaded 交给它；
 * 课堂观测器桩出两次运行（风车右转 90 度、小橘猫停在小鱼区），合起来正好
 * 满足 G2-U1-L04 基础练习，单独任何一次都不满足。
 */
import { act, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { emptyG2Observations } from '@/content/curriculum/g2-u1-scratch-lessons'
import type { CourseJudgment } from '@/features/lessons/golden-scratch/scratch-course-editor'

import { G2GoldenPracticeRunner } from './g2-golden-practice-runner'
import { adoptLegacyPracticeArchive } from './g2-legacy-practice-migration'
import { getPracticeExerciseById } from './practice-registry'
import type { ScratchPracticeExercise } from './practice-model'

type EditorProps = {
  owner: string
  judge: (bytes: ArrayBuffer, stepIndex: number, observed: boolean) => Promise<CourseJudgment>
  onWorkLoaded?: () => void
}

const harness = vi.hoisted(() => ({ editors: [] as EditorProps[], observeLegacyG2: vi.fn() }))

vi.mock('@/features/lessons/golden-scratch/scratch-course-editor', () => ({
  ScratchCourseEditor: (props: EditorProps) => {
    harness.editors.push(props)
    return <output data-testid="mounted-owner">{props.owner}</output>
  },
}))
vi.mock('@/features/lessons/golden-scratch/legacy-g2-runtime', () => ({ observeLegacyG2: harness.observeLegacyG2 }))
vi.mock('./g2-legacy-practice-migration', () => ({ adoptLegacyPracticeArchive: vi.fn(async () => 'skipped-no-legacy' as const) }))

const bytes = new ArrayBuffer(0)
const exercise = getPracticeExerciseById('G2-U1-L04/basic') as ScratchPracticeExercise

function windmill90() {
  const obs = emptyG2Observations()
  obs.clickTurns['风车'] = [90]
  return { observations: obs, reachedFrameCap: false }
}

function catAtFish() {
  const obs = emptyG2Observations()
  obs.flagRuns.push({ backdrop: '', stagePlays: 0, positions: { 小橘猫: { x: 130, y: -70 } } })
  return { observations: obs, reachedFrameCap: false }
}

const latestEditor = () => harness.editors[harness.editors.length - 1]

/** Judge through the editor's own props and accept like the editor does on its commit point. */
async function acceptedCheck(run: ReturnType<typeof windmill90>) {
  harness.observeLegacyG2.mockResolvedValueOnce(run)
  const result = await latestEditor().judge(bytes, 0, false)
  result.commit?.()
  return result
}

function renderRunner(owner: string) {
  return render(<G2GoldenPracticeRunner exercise={exercise} owner={owner} onSaved={() => undefined} />)
}

describe('OPS-088 #656 P1-02 practice runner judging session lifecycle', () => {
  beforeEach(() => {
    harness.editors.length = 0
    harness.observeLegacyG2.mockReset()
    window.localStorage.clear()
  })

  it('control: the same learner and work accumulate two legal runs and pass', async () => {
    renderRunner('guest:aaa')
    await waitFor(() => expect(latestEditor()?.owner).toBe('guest:aaa'))
    expect((await acceptedCheck(windmill90())).passed).toBe(false)
    expect((await acceptedCheck(catAtFish())).passed).toBe(true)
  })

  it('switching from learner A to learner B starts a new session: A’s runs do not count for B', async () => {
    const view = renderRunner('guest:aaa')
    await waitFor(() => expect(latestEditor()?.owner).toBe('guest:aaa'))
    expect((await acceptedCheck(windmill90())).passed).toBe(false) // A’s legal first half

    view.rerender(<G2GoldenPracticeRunner exercise={exercise} owner="user:bbb" onSaved={() => undefined} />)
    await waitFor(() => expect(latestEditor()?.owner).toBe('user:bbb'))
    const forB = await acceptedCheck(catAtFish())
    expect(forB.passed).toBe(false)
    expect(forB.detail).toContain('已累计 1 次真实运行')
  })

  it('unmounts A’s editor and waits for B’s archive preparation before mounting B', async () => {
    const view = renderRunner('guest:aaa')
    expect(await screen.findByTestId('mounted-owner')).toHaveTextContent('guest:aaa')
    let finishPreparation!: () => void
    vi.mocked(adoptLegacyPracticeArchive).mockReturnValueOnce(new Promise(resolve => {
      finishPreparation = () => resolve('skipped-account-owner')
    }))

    view.rerender(<G2GoldenPracticeRunner exercise={exercise} owner="user:bbb" onSaved={() => undefined} />)
    expect(screen.queryByTestId('mounted-owner')).not.toBeInTheDocument()
    expect(screen.getByText('正在准备练习作品…')).toBeVisible()
    await act(async () => finishPreparation('nothing-to-adopt'))
    expect(await screen.findByTestId('mounted-owner')).toHaveTextContent('user:bbb')
  })

  it('switching back to A does not bring B’s runs along either', async () => {
    const view = renderRunner('user:bbb')
    await waitFor(() => expect(latestEditor()?.owner).toBe('user:bbb'))
    await acceptedCheck(windmill90())
    view.rerender(<G2GoldenPracticeRunner exercise={exercise} owner="guest:aaa" onSaved={() => undefined} />)
    await waitFor(() => expect(latestEditor()?.owner).toBe('guest:aaa'))
    expect((await acceptedCheck(catAtFish())).passed).toBe(false)
  })

  it('a judgment started for A and accepted after the switch to B is not written into B’s session', async () => {
    const view = renderRunner('guest:aaa')
    await waitFor(() => expect(latestEditor()?.owner).toBe('guest:aaa'))
    harness.observeLegacyG2.mockResolvedValueOnce(windmill90())
    const judgeForA = latestEditor().judge
    const pendingForA = judgeForA(bytes, 0, false)
    view.rerender(<G2GoldenPracticeRunner exercise={exercise} owner="user:bbb" onSaved={() => undefined} />)
    await waitFor(() => expect(latestEditor()?.owner).toBe('user:bbb'))
    ;(await pendingForA).commit?.() // belongs to A’s (discarded) session
    expect((await acceptedCheck(catAtFish())).passed).toBe(false)
  })

  it('the editor loading a work into the GUI drops the earlier observations', async () => {
    renderRunner('guest:aaa')
    await waitFor(() => expect(latestEditor()?.owner).toBe('guest:aaa'))
    await acceptedCheck(windmill90())
    latestEditor().onWorkLoaded?.() // import / reload / host remount
    const afterReload = await acceptedCheck(catAtFish())
    expect(afterReload.passed).toBe(false)
    expect(afterReload.detail).toContain('已累计 1 次真实运行')
  })
})
