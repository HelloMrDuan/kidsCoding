// G2-U3 课后练习的共享练习桥：课堂 LessonWorkspace、真实 VM 与三个槽位原样复用，
// 只给适配器加一层练习语义（初始关卡、练习目标、练习判定、独立草稿、完成回调）。
//
// 这层不模拟运行结果：evaluate 读的是课堂适配器真实 VM 产生的 RunTrace，
// 判定通过也只写练习信封与作品中心，不写课堂草稿、不写课程进度。

import type { EngineAdapter, RunEvent } from '@/features/lessons/workspace/workspace-adapters'
import type { LessonContract } from '@/features/lessons/workspace/lesson-contract'
import { draftKeyFor } from '@/features/lessons/workspace/lesson-contract'
import type { JudgmentResult } from '@/features/lessons/workspace/workspace-slots'
import {
  loadDraftFromLocal,
  saveDraftToLocal,
  type LoadResult,
  type SaveResult,
} from '@/features/lessons/workspace/workspace-draft'
import type { WorkspaceDraftStore } from '@/features/lessons/workspace/lesson-workspace'

export type PracticeVerdict = {
  passed: boolean
  /** Child-facing one-line result from the practice evaluation. */
  detail: string
}

export type WorkspacePracticeConfig = {
  /** Practice-only lesson id. It is also the independent draft key suffix. */
  lessonId: string
  /** Existing classroom level the child starts on, with that level's real parameters. */
  initialLevel: string
  /** Practice goal, shown in the shell contract instead of the classroom task. */
  goal: string
  /** Full contract the shell renders; built from the classroom contract. */
  contract: LessonContract
  /** Real VM trace -> practice verdict. Never called with a fabricated trace. */
  evaluate: (trace: unknown, levelId: string) => PracticeVerdict
  /** Called once per passing trace, so the practice envelope can record completion. */
  onPassed?: () => void
  /** Called when the shell's independent practice draft save succeeds. */
  onSaved?: () => void
}

type PracticeSession = {
  switchLevel: (levelId: never) => void
  getSnapshot: () => { trace: unknown; state: { levelId: string } }
}

type PracticeAdapter = EngineAdapter & { session: PracticeSession }

/**
 * Wrap one classroom adapter with practice semantics. All unrelated methods
 * (mount, stop, stage state, change listeners, file capabilities, ...) stay the
 * classroom implementation; the shell sees one EngineAdapter either way.
 */
export function withWorkspacePractice(inner: PracticeAdapter, config: WorkspacePracticeConfig): EngineAdapter {
  inner.session.switchLevel(config.initialLevel as never)
  let verdict: PracticeVerdict | null = null
  let passedKey: string | null = null

  return new Proxy(inner as unknown as Record<PropertyKey, unknown>, {
    get(target, property) {
      if (property === 'run') {
        return (onEvent: (event: RunEvent) => void) => {
          verdict = null
          ;(target.run as (cb: (event: RunEvent) => void) => void).call(target, (event) => {
            if (event.kind === 'finished') {
              const snapshot = inner.session.getSnapshot()
              const trace = snapshot.trace
              const levelId = snapshot.state.levelId
              const next = trace && levelId === config.initialLevel
                ? config.evaluate(trace, levelId)
                : { passed: false, detail: '这一次没有完整运行到练习关卡，不判定。' }
              verdict = next
              if (next.passed) {
                const key = `${levelId}:${config.lessonId}`
                if (passedKey !== key) {
                  passedKey = key
                  config.onPassed?.()
                }
              }
            } else if (event.kind === 'stopped') {
              // 停止 / 出错 / 结果过期都不是练习失败，也不是通过：不判定。
              verdict = null
            }
            onEvent(event)
          })
        }
      }
      if (property === 'getJudgmentResult') {
        return (): JudgmentResult | null => verdict
          ? {
              layers: [{ id: 'task', label: '练习结果', passed: verdict.passed, detail: verdict.detail }],
              passed: verdict.passed,
              conclusion: verdict.detail,
            }
          : null
      }
      const value = target[property as string]
      return typeof value === 'function' ? value.bind(target) : value
    },
  }) as unknown as EngineAdapter
}

/** Build a practice contract from the classroom contract: only learner-facing copy changes. */
export function practiceContract(
  base: LessonContract,
  exercise: { lessonId: string; title: string; scenario: string; goal: string; hints: readonly [string, string, string]; kind: 'basic' | 'advanced' | 'creative' },
  practiceId?: string,
): LessonContract {
  const lessonId = practiceId ?? practiceLessonId(exercise.lessonId, exercise.kind)
  return {
    ...base,
    lessonId,
    title: exercise.title,
    goal5: [
      `练习目标：${exercise.goal}`,
      exercise.scenario,
      '只有真实运行到练习目标才算完成；练习完成不计入正式课程进度。',
      base.goal5[3],
      '先自己拼程序并运行；卡住时再一层层打开提示。',
    ],
    brief: exercise.scenario,
    step: '拼好程序后点“运行作品”，由真实 Scratch VM 判定。',
    hints: [...exercise.hints] as [string, string, string],
    judging: {
      ...base.judging,
      scopeLabel: exercise.kind === 'creative' ? '开放创作' : '教学定向',
    },
    draftKey: draftKeyFor(lessonId),
  }
}

export function practiceLessonId(exerciseId: string, kind: 'basic' | 'advanced' | 'creative'): string {
  return `${exerciseId}-practice-${kind}`
}

export function practiceDraftStore(onSaved: () => void): WorkspaceDraftStore {
  return {
    load: (lessonId, owner): LoadResult => loadDraftFromLocal(lessonId, owner ?? undefined),
    save: (lessonId, script, owner): SaveResult => {
      const result = saveDraftToLocal(lessonId, script, owner ?? undefined)
      if (result.ok) onSaved()
      return result
    },
  }
}

export function practiceExerciseId(sourceLessonId: string, kind: 'basic' | 'advanced' | 'creative'): string {
  return `${sourceLessonId}/${kind}`
}
