'use client'

/**
 * G2-U4 官方 Scratch GUI 课后练习入口。
 *
 * 编辑器、真实 Scratch GUI、真实 VM 判定和 .sb3 草稿全部复用 G2-U4 课堂页
 * （ScratchCoursePage / course-project-store）；这里只把课堂关卡改成一关
 * 练习规格，使用独立草稿键，并把真实通过记录写入练习信封。
 */
import { useCallback, useMemo } from 'react'

import { isKnownOwner } from '@/features/lessons/legacy-draft-claim'
import type { U4PracticePageConfig } from '@/features/lessons/g2-u4/shared/scratch-course-page'
import { ScratchCoursePage } from '@/features/lessons/g2-u4/shared/scratch-course-page'

import { u4PracticeLesson } from './g2-u4-practice'
import type { U4PracticeExercise } from './practice-model'
import { readPracticeDraftState, savePracticeDraft } from './practice-storage'

const KIND_LABEL = {
  basic: 'AFTER CLASS · 基础练习',
  advanced: 'AFTER CLASS · 进阶练习',
  creative: 'AFTER CLASS · 创作练习',
} as const

export function U4PracticeRunner({
  exercise,
  owner,
  host,
  onSaved,
  mode = 'practice',
}: {
  exercise: U4PracticeExercise
  owner: string | null
  host?: string
  onSaved: () => void
  mode?: 'practice' | 'project'
}) {
  const label = mode === 'project' ? 'UNIT PROJECT · 单元项目' : KIND_LABEL[exercise.kind]

  const persist = useCallback(
    (passed: boolean) => {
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
          archiveKey: exercise.draftId,
          passed: nextPassed,
          workTitle: exercise.title,
        })
        onSaved()
      } catch {
        // The editor reports its own save failure; the envelope is metadata only.
      }
    },
    [exercise.draftId, exercise.id, exercise.kind, exercise.lessonId, exercise.title, exercise.unitId, mode, onSaved, owner],
  )

  const practice = useMemo<U4PracticePageConfig>(
    () => ({
      lesson: u4PracticeLesson(exercise),
      draftKey: exercise.draftId,
      label,
      testId: `practice-runner-${mode === 'project' ? 'creative' : exercise.kind}`,
      onSaved: persist,
      onPassed: () => persist(true),
    }),
    [exercise, label, mode, persist],
  )

  if (!isKnownOwner(owner)) {
    return (
      <p className="rounded-2xl bg-white p-5 text-sm text-slate-600" data-testid={`practice-runner-${exercise.kind}`}>
        还没有确认学习身份，这台设备上的作品暂时无法安全保存。请刷新页面，或从课堂重新进入练习。
      </p>
    )
  }

  return <ScratchCoursePage practice={practice} owner={owner} host={host} />
}
