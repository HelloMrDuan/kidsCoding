'use client'

/**
 * G2 Scratch 课后练习入口。
 *
 * 编辑器、真实 Scratch VM、判定与 .sb3 保存全部复用现有的 scratch-g2
 * 实验台；这里只提供练习的目标、提示、独立草稿键和作品记录。基础/进阶
 * 用课堂已有的真实任务判定，创作只检查 VM 能客观确认的结果。
 */
import Link from 'next/link'
import { useCallback, useEffect, useMemo, useState } from 'react'

import { getG2ScratchLesson, type G2Lesson, type G2Task } from '@/content/curriculum/g2-u1-scratch-lessons'
import { ScratchG2Lab } from '@/features/scratch-g2/scratch-g2-lab'

import { practiceCheckFor } from './g2-practice-checks'
import type { ScratchPracticeExercise } from './practice-model'
import {
  PRACTICE_CHANGED_EVENT,
  PRACTICE_UNREADABLE_MESSAGE,
  readPracticeDraftState,
  savePracticeDraft,
} from './practice-storage'

const HEADER = {
  practice: { eyebrow: 'AFTER CLASS · 课后练习', back: '回课堂' },
  project: { eyebrow: 'UNIT PROJECT · 单元综合项目', back: '回单元' },
} as const

function lessonFor(exercise: ScratchPracticeExercise) {
  return getG2ScratchLesson(exercise.sourceLessonId)
}

/** A practice view of the real lesson: one goal, the child's own hints, no classroom prediction. */
function practiceLesson(base: G2Lesson, exercise: ScratchPracticeExercise, taskId: G2Task['id']): G2Lesson {
  const task = base.tasks.find((item) => item.id === taskId)
  if (!task) throw new Error(`${base.id} 缺少真实任务 ${taskId}`)
  return {
    ...base,
    title: exercise.title,
    concept: exercise.title,
    story: exercise.scenario,
    conceptExplain: [`目标：${exercise.goal}`, exercise.transfer],
    tasks: [{
      ...task,
      id: taskId,
      title: exercise.kind === 'creative' ? '创作目标' : '练习目标',
      goal: exercise.goal,
      how: '先自己动手；卡住再一层层打开提示，最后一层也不直接给答案。',
    }],
    hints: [...exercise.hints],
    reflection: ['完成后想一想：还有哪一组参数或做法也能通过？'],
  }
}

export function archiveKeyFor(exerciseId: string, sourceLessonId?: string): string {
  const safe = exerciseId.replace(/[^A-Za-z0-9-]+/g, '-').replace(/-+/g, '-')
  if (/^G2-U\d-L\d{2}-(?:basic|advanced|creative|project)$/.test(safe)) return safe
  const lesson = sourceLessonId?.match(/^G2-U\d-L\d{2}$/)?.[0]
  return lesson ? `${lesson}-${exerciseId.endsWith('project') ? 'project' : 'creative'}` : safe
}

export function ScratchPracticeRunner({
  exercise,
  owner,
  onSaved,
  mode = 'practice',
  classroomHref,
}: {
  exercise: ScratchPracticeExercise
  owner: string | null
  onSaved: () => void
  mode?: 'practice' | 'project'
  /** OPS-084：内层“回课堂”与练习 chrome 共用服务端解析的同一入口。 */
  classroomHref?: string
}) {
  const base = useMemo(() => lessonFor(exercise), [exercise])
  const taskId = (exercise.taskId ?? (exercise.kind === 'basic' ? 'practiceB' : exercise.kind === 'advanced' ? 'debug' : 'create')) as G2Task['id']
  const archiveKey = archiveKeyFor(exercise.id, exercise.sourceLessonId)
  const [restored, setRestored] = useState(false)
  const [passed, setPassed] = useState(false)
  const [savedAt, setSavedAt] = useState<string | null>(null)
  const [saveState, setSaveState] = useState<'unsaved' | 'saved' | 'failed' | 'unreadable'>('unsaved')
  const [workTitle, setWorkTitle] = useState('')

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const read = readPracticeDraftState(window.localStorage, owner, exercise.id)
      if (read.status === 'unreadable') { setSaveState('unreadable'); return }
      if (read.status !== 'found') return
      const draft = read.draft
      setRestored(true)
      setPassed(draft.passed)
      setSavedAt(draft.savedAt)
      setWorkTitle(draft.workTitle ?? '')
      setSaveState('saved')
    }, 0)
    return () => window.clearTimeout(timer)
  }, [exercise.id, owner])

  const persist = useCallback((nextPassed: boolean) => {
    if (readPracticeDraftState(window.localStorage, owner, exercise.id).status === 'unreadable') {
      setSaveState('unreadable')
      return
    }
    try {
      const draft = savePracticeDraft(window.localStorage, owner, {
        exerciseId: exercise.id,
        lessonId: exercise.lessonId,
        unitId: exercise.unitId,
        kind: mode === 'project' ? 'project' : exercise.kind,
        title: exercise.title,
        blocks: [],
        engine: 'scratch',
        archiveKey,
        passed: nextPassed,
        ...(workTitle.trim() ? { workTitle: workTitle.trim() } : {}),
      })
      setPassed(draft.passed)
      setSavedAt(draft.savedAt)
      setSaveState('saved')
      onSaved()
      window.dispatchEvent(new Event(PRACTICE_CHANGED_EVENT))
    } catch {
      setSaveState('failed')
    }
  }, [archiveKey, exercise, mode, onSaved, owner, workTitle])

  const handlePassed = useCallback(() => {
    setPassed(true)
    persist(true)
  }, [persist])

  if (!base) {
    return <p className="rounded-2xl bg-white p-5 text-sm text-slate-600">这节练习依赖的 Scratch 课程还没有集成。</p>
  }

  const shown = practiceLesson(base, exercise, taskId)
  const copy = HEADER[mode]

  return (
    <div className="space-y-4" data-testid={`practice-runner-${exercise.kind}`} data-engine="scratch">
      <header className="rounded-[2rem] bg-white p-5 shadow-sm md:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold tracking-[0.18em] text-indigo-700">{copy.eyebrow}</p>
            <h1 className="mt-2 text-2xl font-black md:text-3xl">{exercise.title}</h1>
            <p className="mt-2 text-sm leading-7 text-slate-600">{exercise.scenario}</p>
            <p className="mt-2 rounded-2xl bg-amber-50 p-3 font-bold leading-6 text-amber-950" data-testid="practice-goal">
              目标：{exercise.goal}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href={classroomHref ?? `/learn/scratch-lab/${exercise.sourceLessonId}`} data-testid="practice-classroom-link-inner" className="kc-button-3d rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700">{copy.back}</Link>
            <Link href="/learn/map" className="kc-button-3d rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700">返回学习地图</Link>
            <Link href="/learn/portfolio" className="kc-button-3d rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700">查看我的作品</Link>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
          <span className={`rounded-full px-3 py-1 font-bold ${passed ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'}`} data-testid="practice-status">
            {passed ? '本机：已完成' : '本机：继续练习'}
          </span>
          <span className="text-slate-500">{exercise.minutes[0]}–{exercise.minutes[1]} 分钟 · 真实 Scratch VM 判定 · 不计入正式课程完成</span>
          {restored ? <span className="text-emerald-700">已恢复本机练习记录。</span> : null}
        </div>
        {passed ? (
          <p className="mt-3 rounded-2xl bg-emerald-100 p-3 font-bold text-emerald-900" data-testid="practice-pass">
            真实运行通过，练习完成（不计入正式课程完成）。
          </p>
        ) : null}
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <label className="text-sm font-bold text-slate-700">
            作品名（可选）
            <input
              value={workTitle}
              onChange={(event) => { setWorkTitle(event.target.value.slice(0, 40)); setSaveState('unsaved') }}
              placeholder="例如：我的第一场小剧场"
              className="mt-1 min-h-11 w-full min-w-56 rounded-xl border border-slate-300 bg-white px-3"
              data-testid="practice-work-title"
            />
          </label>
          <button type="button" onClick={() => persist(passed)} className="kc-button-3d min-h-11 rounded-full border border-emerald-700 bg-white px-4 font-bold text-emerald-800" data-testid="practice-save">保存作品</button>
          <span className="text-xs text-slate-500" data-testid="practice-save-state" data-state={saveState}>
            {saveState === 'saved' ? `已保存到这台设备${savedAt ? `（${new Date(savedAt).toLocaleString('zh-CN')}）` : ''}，可重新打开继续改。` : saveState === 'unreadable' ? PRACTICE_UNREADABLE_MESSAGE : saveState === 'failed' ? '本机保存失败：浏览器可能禁用了存储。' : '作品有改动，尚未保存。'}
          </span>
        </div>
        <p className="mt-1 break-all font-mono text-[10px] text-slate-400">练习 .sb3 草稿键：{archiveKey} · 与课堂草稿分开</p>
      </header>

      <ScratchG2Lab
        lesson={shown}
        practice={{ draftKey: archiveKey, taskId, evaluate: practiceCheckFor(exercise.id), onPassed: handlePassed }}
      />
    </div>
  )
}
