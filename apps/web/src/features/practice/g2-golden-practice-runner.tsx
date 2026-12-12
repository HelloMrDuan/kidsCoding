'use client'

/**
 * G2 已迁移 golden 课堂的课后练习入口。
 *
 * 与正式课堂使用同一个 ScratchCourseEditor / 真实 Scratch GUI / 真实 VM
 * 判定；这里只把课堂活动改成一次练习目标，使用独立 .sb3 草稿键，并把真实
 * 通过记录写入练习信封。旧 scratch-g2 实验台的同键草稿在首次打开时只会
 * 复制到统一作品库：仅限已确认的访客、只增不覆盖，旧档案保留不删除。
 *
 * 判定：G2-U1-L03 用独立的 golden 练习判定；OPS-088 迁移的其余课节用
 * `createG2LegacyPracticeSession`，一次页面载入对应一个真实 VM 判定会话。
 */
import { useCallback, useEffect, useMemo, useState } from 'react'

import { isKnownOwner } from '@/features/lessons/legacy-draft-claim'
import { loadCourseProject, saveCourseProject } from '@/features/lessons/golden-scratch/course-project-store'
import type { CourseJudgment, ScratchGoldenCourse } from '@/features/lessons/golden-scratch/scratch-course-editor'
import { ScratchCourseEditor } from '@/features/lessons/golden-scratch/scratch-course-editor'
import { readG2Draft } from '@/features/scratch-g2/scratch-g2-draft'

import { createG2LegacyPracticeSession } from './g2-golden-legacy-practice'
import { G2_GOLDEN_PRACTICE_JUDGES, g2GoldenArchiveKeyFor, g2GoldenEntryFor } from './g2-golden-practice'
import { adoptLegacyPracticeArchive } from './g2-legacy-practice-migration'
import type { PracticeKind, ScratchPracticeExercise } from './practice-model'
import {
  PRACTICE_CHANGED_EVENT,
  readPracticeDraftState,
  savePracticeDraft,
} from './practice-storage'

const KIND_LABEL: Record<PracticeKind, string> = {
  basic: 'AFTER CLASS · 基础练习',
  advanced: 'AFTER CLASS · 进阶练习',
  creative: 'AFTER CLASS · 创作练习',
}

const NOT_INTEGRATED = '这节练习依赖的 Scratch 课堂还没有集成。'

type G2GoldenPracticeRunnerProps = {
  exercise: ScratchPracticeExercise
  owner: string | null
  host?: string
  onSaved: () => void
  mode?: 'practice' | 'project'
}

export function G2GoldenPracticeRunner(props: G2GoldenPracticeRunnerProps) {
  const { owner, exercise, mode = 'practice' } = props
  // An owner change retires the editor, its archive and its pending preparation.
  const key = JSON.stringify([owner, exercise.sourceLessonId, exercise.id, mode])
  return <G2GoldenPracticeWorkspace key={key} {...props} mode={mode} />
}

function G2GoldenPracticeWorkspace({
  exercise,
  owner,
  host,
  onSaved,
  mode,
}: G2GoldenPracticeRunnerProps & { mode: 'practice' | 'project' }) {
  const entry = useMemo(() => g2GoldenEntryFor(exercise.sourceLessonId), [exercise.sourceLessonId])
  const archiveKey = g2GoldenArchiveKeyFor(exercise.id, exercise.sourceLessonId)

  // One real-VM judging session per learner and loaded work (OPS-088): checks on
  // the same loaded work accumulate like the old lab. The keyed workspace
  // isolates owners, and the editor resets history whenever it loads a work.
  const legacySession = useMemo(() => createG2LegacyPracticeSession({
    exerciseId: exercise.id,
    lessonId: exercise.sourceLessonId,
    goal: exercise.goal,
    project: mode === 'project',
  }), [exercise.goal, exercise.id, exercise.sourceLessonId, mode])
  const resetJudgingSession = useCallback(() => legacySession?.reset(), [legacySession])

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

  // One-time adoption of the old scratch-g2 lab draft: the golden editor reads
  // the unified course-project store, so an already-saved practice work must be
  // copied there before the editor mounts. Guest-only, claim-gated, additive;
  // the old archive is left in place. A failed read is never treated as "no
  // old work": the editor would open the classroom sample as if nothing had
  // been saved, so a failure stops here with an explicit message instead.
  const [migration, setMigration] = useState<'pending' | 'ready' | 'failed'>('pending')
  useEffect(() => {
    let active = true
    void (async () => {
      const result = await adoptLegacyPracticeArchive(owner, archiveKey, {
        storage: window.localStorage,
        loadProject: loadCourseProject,
        saveProject: saveCourseProject,
        readLegacyArchive: (key) => readG2Draft(owner, key),
      })
      if (active) setMigration(result === 'failed' ? 'failed' : 'ready')
    })()
    return () => { active = false }
  }, [archiveKey, owner])

  const persist = useCallback((passed: boolean) => {
    // The envelope carries the real pass record; an unreadable one is left
    // as it is rather than overwritten with a possibly lower `passed`.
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
      // The editor reports its own save failure; the envelope is metadata only.
    }
  }, [archiveKey, exercise, mode, onSaved, owner])

  const judge = useCallback(async (bytes: ArrayBuffer, _stepIndex: number, observed: boolean): Promise<CourseJudgment> => {
    if (!entry) return { passed: false, detail: NOT_INTEGRATED }
    const ownJudge = G2_GOLDEN_PRACTICE_JUDGES[exercise.sourceLessonId]
    if (ownJudge) return ownJudge(exercise.kind, bytes, observed)
    if (legacySession) return legacySession.judge(bytes)
    return { passed: false, detail: NOT_INTEGRATED }
  }, [entry, exercise.kind, exercise.sourceLessonId, legacySession])

  if (!entry || !course) {
    return <p className="rounded-2xl bg-white p-5 text-sm text-slate-600" data-testid={`practice-runner-${exercise.kind}`}>{NOT_INTEGRATED}</p>
  }

  if (!isKnownOwner(owner)) {
    return (
      <p className="rounded-2xl bg-white p-5 text-sm text-slate-600" data-testid={`practice-runner-${exercise.kind}`}>
        还没有确认学习身份，这台设备上的作品暂时无法安全保存。请刷新页面，或从课堂重新进入练习。
      </p>
    )
  }

  if (migration === 'pending') {
    return <p className="rounded-2xl bg-white p-5 text-sm text-slate-600" data-testid={`practice-runner-${exercise.kind}`}>正在准备练习作品…</p>
  }

  if (migration === 'failed') {
    return (
      <p className="rounded-2xl bg-white p-5 text-sm text-slate-600" data-testid={`practice-runner-${exercise.kind}`} data-practice-storage="unreadable">
        这台设备上保存的练习作品暂时读不出来。为了不让它被课堂示例替换，这次先不打开练习；请刷新页面重试，或请家长、老师帮忙查看。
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
      onWorkLoaded={resetJudgingSession}
    />
  )
}
