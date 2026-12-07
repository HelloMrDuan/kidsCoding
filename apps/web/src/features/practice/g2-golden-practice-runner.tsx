'use client'

/**
 * G2 已迁移 golden 课堂的课后练习入口。
 *
 * 与正式课堂使用同一个 ScratchCourseEditor / 真实 Scratch GUI / 真实 VM
 * 判定；这里只把课堂活动改成一次练习目标，使用独立 .sb3 草稿键，并把真实
 * 通过记录写入练习信封。旧 scratch-g2 实验台的同键草稿会在首次打开时迁移
 * 到统一作品库，避免孩子换练习后丢失已保存的作品。
 */
import { useCallback, useEffect, useMemo, useState } from 'react'

import { loadCourseProject, saveCourseProject } from '@/features/lessons/golden-scratch/course-project-store'
import type { CourseJudgment, ScratchGoldenCourse } from '@/features/lessons/golden-scratch/scratch-course-editor'
import { ScratchCourseEditor } from '@/features/lessons/golden-scratch/scratch-course-editor'
import { readG2Draft, removeG2Draft } from '@/features/scratch-g2/scratch-g2-draft'

import { G2_GOLDEN_COURSES, G2_GOLDEN_PRACTICE_JUDGES, g2GoldenArchiveKeyFor } from './g2-golden-practice'
import type { PracticeKind, ScratchPracticeExercise } from './practice-model'
import {
  PRACTICE_CHANGED_EVENT,
  readPracticeDraft,
  savePracticeDraft,
} from './practice-storage'

const KIND_LABEL: Record<PracticeKind, string> = {
  basic: 'AFTER CLASS · 基础练习',
  advanced: 'AFTER CLASS · 进阶练习',
  creative: 'AFTER CLASS · 创作练习',
}

export function G2GoldenPracticeRunner({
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
  const entry = G2_GOLDEN_COURSES[exercise.sourceLessonId]
  const archiveKey = g2GoldenArchiveKeyFor(exercise.id, exercise.sourceLessonId)
  const ownerId = owner ?? 'guest'

  const course = useMemo<ScratchGoldenCourse | null>(() => {
    if (!entry) return null
    const source = entry.course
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

  // One-time migration from the old scratch-g2 lab draft: the golden editor
  // reads the unified course-project store, so an already-saved practice work
  // must move there before the editor mounts. Best effort; never block.
  const [migrated, setMigrated] = useState(false)
  useEffect(() => {
    let active = true
    void (async () => {
      try {
        const existing = await loadCourseProject(ownerId, archiveKey)
        if (!existing) {
          const legacy = await readG2Draft(archiveKey)
          if (legacy) {
            await saveCourseProject(ownerId, archiveKey, {
              archive: legacy,
              stepIndex: 0,
              observed: false,
              achievementEarned: false,
              verified: false,
              revision: 0,
            })
            await removeG2Draft(archiveKey).catch(() => {})
          }
        }
      } catch {
        // Keep the editor usable with the lesson sample when storage is blocked.
      }
      if (active) setMigrated(true)
    })()
    return () => { active = false }
  }, [archiveKey, ownerId])

  const persist = useCallback((passed: boolean) => {
    const prior = readPracticeDraft(window.localStorage, owner, exercise.id)
    const nextPassed = passed || prior?.passed === true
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
      // The editor reports its own save failure; the envelope is metadata only.
    }
  }, [archiveKey, exercise, mode, onSaved, owner])

  const judge = useCallback(async (bytes: ArrayBuffer, _stepIndex: number, observed: boolean): Promise<CourseJudgment> => {
    const realJudge = G2_GOLDEN_PRACTICE_JUDGES[exercise.sourceLessonId]
    if (!realJudge || !entry) return { passed: false, detail: '这节练习依赖的 Scratch 课堂还没有集成。' }
    return realJudge(exercise.kind, bytes, observed)
  }, [entry, exercise.kind, exercise.sourceLessonId])

  if (!entry || !course) {
    return <p className="rounded-2xl bg-white p-5 text-sm text-slate-600" data-testid={`practice-runner-${exercise.kind}`}>这节练习依赖的 Scratch 课堂还没有集成。</p>
  }

  if (!migrated) {
    return <p className="rounded-2xl bg-white p-5 text-sm text-slate-600" data-testid={`practice-runner-${exercise.kind}`}>正在准备练习作品…</p>
  }

  return (
    <ScratchCourseEditor
      course={course}
      owner={ownerId}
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
