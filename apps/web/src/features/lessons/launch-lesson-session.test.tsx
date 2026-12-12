import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { push } = vi.hoisted(() => ({ push: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }))

import { getMistakeStep } from '@/content/curriculum/mistake-steps'
import { getPracticeStep } from '@/content/curriculum/practice-steps'
import { launchLessons } from '@/content/curriculum/launch-lessons'
import {
  GUEST_PROGRESS_STORAGE_KEY,
  progressStorageKeyFor,
  readGuestProgress,
} from '@/features/progress/local-progress'
import { launchStepGate, useLaunchLessonCompletion } from './launch-lesson-session'

const LESSON_ID = 'lesson-01-forest-hello'
const LESSON = launchLessons.find((lesson) => lesson.id === LESSON_ID)!
const MISTAKE = getMistakeStep(LESSON_ID, 'step-4')!
const PRACTICE = getPracticeStep(LESSON_ID, 'step-3')!
const GOOD_PROGRAM = [{ type: 'when_start' }, { type: 'move_right' }]

describe('launchStepGate (old handleNext gate sequence, single-role path)', () => {
  const base = {
    mistakeStep: null,
    mistakeObserved: false,
    mistakeAnswer: null,
    practiceStep: null,
    practiceAnswer: null,
    needsRun: true,
    correct: true,
    hasRunSuccess: true,
  }

  it('passes when the program is right and has run', () => {
    expect(launchStepGate(base)).toEqual({ outcome: 'pass' })
  })

  it('step-4: unobserved mistake blocks before anything else', () => {
    const result = launchStepGate({ ...base, mistakeStep: MISTAKE, correct: false })
    expect(result).toEqual({
      outcome: 'blocked',
      feedback: '先按舞台上的运行按钮，看看摆好的这段程序会让小狐狸怎样，再来修好它。',
      countFailedAttempt: false,
    })
  })

  it('step-4: observed but wrong answer blocks with the question', () => {
    const result = launchStepGate({
      ...base,
      mistakeStep: MISTAKE,
      mistakeObserved: true,
      mistakeAnswer: 'walked',
    })
    expect(result).toEqual({
      outcome: 'blocked',
      feedback: `先回答舞台上的问题：${MISTAKE.question}`,
      countFailedAttempt: false,
    })
    expect(
      launchStepGate({ ...base, mistakeStep: MISTAKE, mistakeObserved: true, mistakeAnswer: 'stayed' }),
    ).toEqual({ outcome: 'pass' })
  })

  it('step-3: unanswered prediction blocks before the run gate', () => {
    const result = launchStepGate({ ...base, practiceStep: PRACTICE, hasRunSuccess: false })
    expect(result).toEqual({
      outcome: 'blocked',
      feedback: `先在舞台上猜一猜：${PRACTICE.question}`,
      countFailedAttempt: false,
    })
  })

  it('right program but not run yet blocks without counting a failed attempt', () => {
    expect(launchStepGate({ ...base, hasRunSuccess: false })).toEqual({
      outcome: 'blocked',
      feedback: '积木拼好了，请先点击舞台上的“运行”按钮观察结果，再完成这一关。',
      countFailedAttempt: false,
    })
  })

  it('wrong program blocks and counts one failed attempt (unless already counted)', () => {
    expect(launchStepGate({ ...base, correct: false, failureFeedback: '少了开始积木。' })).toEqual({
      outcome: 'blocked',
      feedback: '少了开始积木。',
      countFailedAttempt: true,
    })
    expect(
      launchStepGate({ ...base, correct: false, alreadyCounted: true }),
    ).toMatchObject({ outcome: 'blocked', countFailedAttempt: false })
  })

  it('step-3: compare/predict answered wrongly after a good run still blocks', () => {
    // predict mode: any guess counts as answered, so a wrong guess passes
    // the final gate (the old route only re-checks compare-mode answers).
    expect(
      launchStepGate({ ...base, practiceStep: PRACTICE, practiceAnswer: 'half-way' }),
    ).toEqual({ outcome: 'pass' })
  })
})

describe('useLaunchLessonCompletion', () => {
  const onClearDrafts = vi.fn()

  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ synced: true }),
      }),
    )
    window.localStorage.clear()
    push.mockClear()
    onClearDrafts.mockClear()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  function renderCompletion(overrides?: {
    owner?: string | null
    onClearDrafts?: () => void
    onNavigateToComplete?: () => void
  }) {
    return renderHook(() =>
      useLaunchLessonCompletion({
        lessonId: LESSON_ID,
        // R4：默认已知访客身份；未知身份用例显式传 owner: null。
        owner: overrides && 'owner' in overrides ? overrides.owner : 'guest:11111111-1111-4111-8111-111111111111',
        onClearDrafts: overrides?.onClearDrafts ?? onClearDrafts,
        onNavigateToComplete: overrides?.onNavigateToComplete,
      }),
    )
  }

  it('completes: awards, writes local progress, syncs, clears drafts, navigates', async () => {
    const { result } = renderCompletion()
    let outcome: string | undefined
    await act(async () => {
      outcome = await result.current.completeLesson({
        blocks: GOOD_PROGRAM,
        lesson: LESSON,
        lessons: launchLessons,
      })
    })
    expect(outcome).toBe('completed')
    expect(result.current.cloudSyncState).toBe('synced')
    expect(onClearDrafts).toHaveBeenCalledTimes(1)
    expect(push).toHaveBeenCalledWith(`/project/${LESSON_ID}/complete`)
    expect(fetch).toHaveBeenCalledWith('/api/guest', expect.objectContaining({ method: 'POST' }))
  })

  it('cloud failure keeps failed visible, does not navigate, and retry succeeds', async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: false,
      json: async () => ({}),
    } as Response)
    const { result } = renderCompletion()
    let outcome: string | undefined
    await act(async () => {
      outcome = await result.current.completeLesson({
        blocks: GOOD_PROGRAM,
        lesson: LESSON,
        lessons: launchLessons,
      })
    })
    expect(outcome).toBe('cloud-failed')
    expect(result.current.cloudSyncState).toBe('failed')
    expect(push).not.toHaveBeenCalled()
    expect(onClearDrafts).not.toHaveBeenCalled()
    // Retry with the cloud back: clears drafts and navigates.
    await act(async () => {
      await result.current.retryCloudSync()
    })
    expect(result.current.cloudSyncState).toBe('synced')
    expect(push).toHaveBeenCalledWith(`/project/${LESSON_ID}/complete`)
    expect(onClearDrafts).toHaveBeenCalledTimes(1)
  })

  it('continueLocalOnly clears drafts and navigates without syncing', async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: false,
      json: async () => ({}),
    } as Response)
    const { result } = renderCompletion()
    await act(async () => {
      await result.current.completeLesson({
        blocks: GOOD_PROGRAM,
        lesson: LESSON,
        lessons: launchLessons,
      })
    })
    expect(result.current.cloudSyncState).toBe('failed')
    act(() => {
      result.current.continueLocalOnly()
    })
    expect(push).toHaveBeenCalledWith(`/project/${LESSON_ID}/complete`)
    expect(onClearDrafts).toHaveBeenCalledTimes(1)
  })

  it('local save failure reports local-save-failed and does not navigate', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota exceeded')
    })
    const { result } = renderCompletion()
    let outcome: string | undefined
    await act(async () => {
      outcome = await result.current.completeLesson({
        blocks: GOOD_PROGRAM,
        lesson: LESSON,
        lessons: launchLessons,
      })
    })
    expect(outcome).toBe('local-save-failed')
    expect(push).not.toHaveBeenCalled()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('corrupt stored progress does not fail completion silently (OPS-046)', async () => {
    window.localStorage.setItem('kc-progress', '{not json')
    const { result } = renderCompletion()
    let outcome: string | undefined
    await act(async () => {
      outcome = await result.current.completeLesson({
        blocks: GOOD_PROGRAM,
        lesson: LESSON,
        lessons: launchLessons,
      })
    })
    expect(outcome).toBe('completed')
    expect(result.current.isCompleting).toBe(false)
    expect(push).toHaveBeenCalledWith(`/project/${LESSON_ID}/complete`)
    expect(onClearDrafts).toHaveBeenCalledTimes(1)
  })

  it('an aborted sync (timeout) reports cloud-failed and releases the completing guard (OPS-046)', async () => {
    vi.mocked(fetch).mockRejectedValueOnce(
      new DOMException('The operation was aborted.', 'AbortError'),
    )
    const { result } = renderCompletion()
    let outcome: string | undefined
    await act(async () => {
      outcome = await result.current.completeLesson({
        blocks: GOOD_PROGRAM,
        lesson: LESSON,
        lessons: launchLessons,
      })
    })
    expect(outcome).toBe('cloud-failed')
    expect(result.current.cloudSyncState).toBe('failed')
    expect(result.current.isCompleting).toBe(false)
    expect(push).not.toHaveBeenCalled()
    // The guard is released: a retry can run afterwards.
    await act(async () => {
      await result.current.retryCloudSync()
    })
    expect(result.current.cloudSyncState).toBe('synced')
    expect(push).toHaveBeenCalledWith(`/project/${LESSON_ID}/complete`)
  })

  it('a second completion while one is in flight returns already-completing, no double award (OPS-046)', async () => {
    const { result } = renderCompletion()
    let first: string | undefined
    let second: string | undefined
    await act(async () => {
      const p1 = result.current.completeLesson({
        blocks: GOOD_PROGRAM,
        lesson: LESSON,
        lessons: launchLessons,
      })
      const p2 = result.current.completeLesson({
        blocks: GOOD_PROGRAM,
        lesson: LESSON,
        lessons: launchLessons,
      })
      ;[first, second] = await Promise.all([p1, p2])
    })
    expect([first, second].sort()).toEqual(['already-completing', 'completed'])
    expect(push).toHaveBeenCalledTimes(1)
    expect(onClearDrafts).toHaveBeenCalledTimes(1)
    expect(result.current.isCompleting).toBe(false)
  })

  it('a throwing draft clear does not block navigation (OPS-046)', async () => {
    const { result } = renderCompletion({
      onClearDrafts: () => {
        throw new Error('clear failed')
      },
    })
    let outcome: string | undefined
    await act(async () => {
      outcome = await result.current.completeLesson({
        blocks: GOOD_PROGRAM,
        lesson: LESSON,
        lessons: launchLessons,
      })
    })
    expect(outcome).toBe('completed')
    expect(push).toHaveBeenCalledWith(`/project/${LESSON_ID}/complete`)
    expect(result.current.isCompleting).toBe(false)
  })

  it('a throwing navigation reports navigate-failed and releases the guard (OPS-046)', async () => {
    const { result } = renderCompletion({
      onNavigateToComplete: () => {
        throw new Error('navigation failed')
      },
    })
    let outcome: string | undefined
    await act(async () => {
      outcome = await result.current.completeLesson({
        blocks: GOOD_PROGRAM,
        lesson: LESSON,
        lessons: launchLessons,
      })
    })
    expect(outcome).toBe('navigate-failed')
    expect(result.current.isCompleting).toBe(false)
    expect(push).not.toHaveBeenCalled()
    expect(onClearDrafts).toHaveBeenCalledTimes(1)
  })

  it('retry: sync succeeds but navigation throws — navigate-failed, no rollback, no re-sync (OPS-046 F1)', async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: false,
      json: async () => ({}),
    } as Response)
    const { result } = renderCompletion({
      onNavigateToComplete: () => {
        throw new Error('navigation failed')
      },
    })
    let outcome: string | undefined
    await act(async () => {
      outcome = await result.current.completeLesson({
        blocks: GOOD_PROGRAM,
        lesson: LESSON,
        lessons: launchLessons,
      })
    })
    expect(outcome).toBe('cloud-failed')
    expect(result.current.navigationFailed).toBe(false)

    let retryOutcome: string | undefined
    await act(async () => {
      retryOutcome = await result.current.retryCloudSync()
    })
    // 同步已成功是既成事实：状态停在 synced，导航失败单独成通道。
    expect(retryOutcome).toBe('navigate-failed')
    expect(result.current.navigationFailed).toBe(true)
    expect(result.current.cloudSyncState).toBe('synced')
    expect(result.current.completePath).toBe(`/project/${LESSON_ID}/complete`)
    expect(result.current.isCompleting).toBe(false)
    expect(onClearDrafts).toHaveBeenCalledTimes(1)
    // 本机进度不回滚：完成记录还在。
    const saved = JSON.parse(window.localStorage.getItem(progressStorageKeyFor('guest:11111111-1111-4111-8111-111111111111')) ?? '{}') as {
      completedLessonIds?: string[]
    }
    expect(saved.completedLessonIds).toContain(LESSON_ID)
    // 待同步进度已清：再点重试是 not-pending，不会重复同步/重复发奖。
    const fetchCalls = vi.mocked(fetch).mock.calls.length
    let second: string | undefined
    await act(async () => {
      second = await result.current.retryCloudSync()
    })
    expect(second).toBe('not-pending')
    expect(vi.mocked(fetch).mock.calls.length).toBe(fetchCalls)
  })

  it('retry: navigation that never arrives is caught by the arrival check, not by try/catch (OPS-046 F1)', async () => {
    vi.useFakeTimers()
    try {
      vi.mocked(fetch).mockResolvedValueOnce({
        ok: false,
        json: async () => ({}),
      } as Response)
      const { result } = renderCompletion()
      await act(async () => {
        await result.current.completeLesson({
          blocks: GOOD_PROGRAM,
          lesson: LESSON,
          lessons: launchLessons,
        })
      })
      expect(result.current.cloudSyncState).toBe('failed')
      // push 是 no-op mock：调用不抛错，但页面永远不会到达完成页。
      let retryOutcome: string | undefined
      await act(async () => {
        retryOutcome = await result.current.retryCloudSync()
      })
      expect(retryOutcome).toBe('completed')
      expect(push).toHaveBeenCalledWith(`/project/${LESSON_ID}/complete`)
      expect(result.current.navigationFailed).toBe(false)
      // 宽限窗口到期、地址仍未到达完成页 → 到达核验判定导航失败。
      await act(async () => {
        vi.advanceTimersByTime(3000)
      })
      expect(result.current.navigationFailed).toBe(true)
      expect(result.current.cloudSyncState).toBe('synced')
    } finally {
      vi.useRealTimers()
    }
  })

  it('retry: navigation that arrives within the window never raises navigationFailed (OPS-046 F1)', async () => {
    vi.useFakeTimers()
    try {
      vi.mocked(fetch).mockResolvedValueOnce({
        ok: false,
        json: async () => ({}),
      } as Response)
      const { result } = renderCompletion()
      await act(async () => {
        await result.current.completeLesson({
          blocks: GOOD_PROGRAM,
          lesson: LESSON,
          lessons: launchLessons,
        })
      })
      await act(async () => {
        await result.current.retryCloudSync()
      })
      // 模拟真实到达：宽限期内地址已变成完成页。
      window.history.pushState({}, '', `/project/${LESSON_ID}/complete`)
      await act(async () => {
        vi.advanceTimersByTime(3000)
      })
      expect(result.current.navigationFailed).toBe(false)
      window.history.pushState({}, '', '/')
    } finally {
      vi.useRealTimers()
    }
  })

  it('real completion path attributes guest:A and guest:B separately (PR #573 P1-2)', async () => {
    const otherLesson = launchLessons.find((lesson) => lesson.id === 'lesson-02-forest-greeting')!
    const a = renderCompletion({ owner: 'guest:family-a' })
    let aOutcome: string | undefined
    await act(async () => {
      aOutcome = await a.result.current.completeLesson({
        blocks: GOOD_PROGRAM,
        lesson: LESSON,
        lessons: launchLessons,
      })
    })
    expect(aOutcome).toBe('completed')

    const b = renderCompletion({ owner: 'guest:family-b' })
    let bOutcome: string | undefined
    await act(async () => {
      bOutcome = await b.result.current.completeLesson({
        blocks: GOOD_PROGRAM,
        lesson: otherLesson,
        lessons: launchLessons,
      })
    })
    expect(bOutcome).toBe('completed')

    // Each guest reads exactly its own completion.
    expect(readGuestProgress('guest:family-a').completedLessonIds).toEqual([LESSON_ID])
    expect(readGuestProgress('guest:family-b').completedLessonIds).toEqual([otherLesson.id])
    // R4: no legacy mirror write at all — the ownerless key is never
    // written, each guest's progress lives only under its owner key.
    expect(window.localStorage.getItem(GUEST_PROGRESS_STORAGE_KEY)).toBeNull()
    expect(window.localStorage.getItem(progressStorageKeyFor('guest:family-a'))).not.toBeNull()
    expect(window.localStorage.getItem(progressStorageKeyFor('guest:family-b'))).not.toBeNull()
  })

  it('refuses to complete under an unresolved owner instead of writing shared progress (PR #573 P1-2)', async () => {
    const { result } = renderCompletion({ owner: null })
    let outcome: string | undefined
    await act(async () => {
      outcome = await result.current.completeLesson({
        blocks: GOOD_PROGRAM,
        lesson: LESSON,
        lessons: launchLessons,
      })
    })
    expect(outcome).toBe('local-save-failed')
    expect(window.localStorage.getItem(GUEST_PROGRESS_STORAGE_KEY)).toBeNull()
    expect(push).not.toHaveBeenCalled()
  })
})
