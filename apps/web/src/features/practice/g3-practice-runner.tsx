'use client'

/**
 * G3 Scratch Golden 课后练习入口。
 *
 * 编辑器、真实 Scratch GUI、真实 VM 判定和 .sb3 草稿全部复用现有
 * ScratchCourseEditor / course-project-store；这里只把课堂活动改成一次
 * 练习目标，使用独立草稿键，并把真实通过记录写入练习信封。
 */
import { useCallback, useMemo } from 'react'

import { isKnownOwner } from '@/features/lessons/legacy-draft-claim'
import type { CourseJudgment, ScratchGoldenCourse } from '@/features/lessons/golden-scratch/scratch-course-editor'
import { ScratchCourseEditor } from '@/features/lessons/golden-scratch/scratch-course-editor'

import { G3_GOLDEN_COURSES, archiveKeyFor } from './g3-practice'
import { G3_GOLDEN_JUDGES } from './g3-practice-judges'
import type { PracticeKind, ScratchPracticeExercise } from './practice-model'
import {
  PRACTICE_CHANGED_EVENT,
  readPracticeDraftState,
  savePracticeDraft,
} from './practice-storage'

const KIND_LABEL: Record<PracticeKind, string> = { basic: 'AFTER CLASS · 基础练习', advanced: 'AFTER CLASS · 进阶练习', creative: 'AFTER CLASS · 创作练习' }


export function G3PracticeRunner({
  exercise,
  owner,
  host,
  onSaved,
  mode = 'practice',
}: {
  exercise: ScratchPracticeExercise
  owner: string | null
  host?: string
  onSaved: () => void
  mode?: 'practice' | 'project'
}) {
  const entry = G3_GOLDEN_COURSES[exercise.sourceLessonId]
  const archiveKey = archiveKeyFor(exercise.id, exercise.sourceLessonId)

  const course = useMemo<ScratchGoldenCourse | null>(() => {
    if (!entry) return null
    const source = entry.course
    const step = Math.min(exercise.sourceStep ?? 0, source.activities.length - 1)
    const activity = source.activities[step]
    if (!activity) return null
    return {
      ...source,
      id: archiveKey,
      title: exercise.title,
      story: exercise.scenario,
      completionTitle: '练习通过',
      badge: '练习完成',
      nextLessonId: undefined,
      activities: [{
        title: mode === 'project' ? '项目目标' : '练习目标',
        goal: exercise.goal,
        hints: [exercise.hints[0], exercise.hints[1], exercise.hints[2]],
      }],
    }
  }, [archiveKey, entry, exercise, mode])

  const persist = useCallback((passed: boolean) => {
    // An unreadable envelope keeps its real pass record; it is never
    // overwritten with a possibly lower `passed`.
    const prior = readPracticeDraftState(window.localStorage, owner, exercise.id)
    if (prior.status === 'unreadable') return
    const nextPassed = passed || (prior.status === 'found' && prior.draft.passed)
    try {
      savePracticeDraft(window.localStorage, owner, {
        exerciseId: exercise.id,
        lessonId: exercise.lessonId,
        unitId: exercise.unitId,
        kind: mode === 'project' ? 'project' : exercise.kind,
        title: exercise.title,
        blocks: [],
        engine: 'scratch',
        archiveKey,
        passed: nextPassed,
        workTitle: exercise.title,
      })
      onSaved()
      window.dispatchEvent(new Event(PRACTICE_CHANGED_EVENT))
    } catch {
      // The editor already reports its own save failure; the envelope is metadata only.
    }
  }, [archiveKey, exercise, mode, onSaved, owner])

  const judge = useCallback(async (bytes: ArrayBuffer, _stepIndex: number, observed: boolean): Promise<CourseJudgment> => {
    const realJudge = G3_GOLDEN_JUDGES[exercise.sourceLessonId]
    if (!realJudge || !entry) return { passed: false, detail: '这节练习依赖的 Scratch 课堂还没有集成。' }
    const step = Math.min(exercise.sourceStep ?? 0, entry.course.activities.length - 1)
    // Practice derives a one-activity course, so classroom observation gates
    // (e.g. meteor "see the pile first") are treated as already met.
    return realJudge(bytes, step, observed || step > 0)
  }, [entry, exercise.sourceLessonId, exercise.sourceStep])

  if (!entry || !course) {
    return <p className="rounded-2xl bg-white p-5 text-sm text-slate-600" data-testid={`practice-runner-${exercise.kind}`}>这节练习依赖的 Scratch 课堂还没有集成。</p>
  }

  if (!isKnownOwner(owner)) {
    return (
      <p className="rounded-2xl bg-white p-5 text-sm text-slate-600" data-testid={`practice-runner-${exercise.kind}`}>
        还没有确认学习身份，这台设备上的作品暂时无法安全保存。请刷新页面，或从课堂重新进入练习。
      </p>
    )
  }

  return (
    <ScratchCourseEditor
      course={course}
      owner={owner}
      host={host}
      judge={judge}
      sessionEndpoint="/api/lesson-draft-owner"
      practice={{
        label: KIND_LABEL[exercise.kind],
        backHref: `/learn/scratch-lab/${exercise.sourceLessonId}/golden`,
        note: `${exercise.minutes[0]}–${exercise.minutes[1]} 分钟 · 不计入正式课程完成`,
        testId: `practice-runner-${exercise.kind}`,
        links: [
          { href: '/learn/map', label: '返回学习地图' },
          { href: '/learn/portfolio', label: '查看我的作品' },
        ],
      }}
      onSaved={({ verified }) => persist(verified)}
      onPassed={() => persist(true)}
    />
  )
}
