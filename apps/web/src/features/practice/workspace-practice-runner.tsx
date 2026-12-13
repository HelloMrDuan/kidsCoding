'use client'

/**
 * G2-U3 LessonWorkspace 课后练习入口。
 *
 * 每节课的练习页就是该课自己的 LessonWorkspace：同一个真实 Scratch VM、
 * 同一套编辑器 / 舞台 / 角色槽位。练习只替换契约、起始关卡、判定与草稿键，
 * 通过率记录写进课后练习信封，不写课程进度、不写课堂草稿。
 */
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'

import { LessonDraftBoundary } from '@/features/lessons/lesson-draft-boundary'
import type { LessonContract } from '@/features/lessons/workspace/lesson-contract'
import { L02_CONTRACT } from '@/features/lessons/g2-u3-l02/contract'
import { PracticePage as L02PracticePage } from '@/features/lessons/g2-u3-l02/ui/lesson-page'
import { L03_CONTRACT } from '@/features/lessons/g2-u3-l03/contract'
import { PracticePage as L03PracticePage } from '@/features/lessons/g2-u3-l03/ui/lesson-page'
import { L04_CONTRACT } from '@/features/lessons/g2-u3-l04/contract'
import { PracticePage as L04PracticePage } from '@/features/lessons/g2-u3-l04/ui/lesson-page'
import { L05_CONTRACT } from '@/features/lessons/g2-u3-l05/contract'
import { PracticePage as L05PracticePage } from '@/features/lessons/g2-u3-l05/ui/lesson-page'
import { L06_CONTRACT } from '@/features/lessons/g2-u3-l06/contract'
import { PracticePage as L06PracticePage } from '@/features/lessons/g2-u3-l06/ui/lesson-page'

import type { WorkspacePracticeExercise } from './practice-model'
import { PracticeWorkbenchContext } from './practice-workbench'
import { PRACTICE_UNREADABLE_MESSAGE, readPracticeDraftState, savePracticeDraft } from './practice-storage'
import {
  practiceContract,
  practiceLessonId,
  type WorkspacePracticeConfig,
} from './workspace-practice'

const PAGES: Record<string, (props: { practice: WorkspacePracticeConfig }) => React.ReactElement> = {
  'G2-U3-L02': L02PracticePage,
  'G2-U3-L03': L03PracticePage,
  'G2-U3-L04': L04PracticePage,
  'G2-U3-L05': L05PracticePage,
  'G2-U3-L06': L06PracticePage,
}

const CONTRACTS: Record<string, LessonContract> = {
  'G2-U3-L02': L02_CONTRACT,
  'G2-U3-L03': L03_CONTRACT,
  'G2-U3-L04': L04_CONTRACT,
  'G2-U3-L05': L05_CONTRACT,
  'G2-U3-L06': L06_CONTRACT,
}

/** Children see the practice title and goal, never the classroom's task list. */
function contractFor(exercise: WorkspacePracticeExercise, practiceId: string): LessonContract {
  const base = CONTRACTS[exercise.sourceLessonId]
  if (!base) throw new Error(`${exercise.sourceLessonId} 没有可复用的课堂契约`)
  return practiceContract(base, {
    lessonId: exercise.sourceLessonId,
    title: exercise.title,
    scenario: exercise.scenario,
    goal: exercise.goal,
    hints: exercise.hints,
    kind: exercise.kind,
  }, practiceId)
}

export function WorkspacePracticeRunner({
  exercise,
  owner,
  onSaved,
  mode = 'practice',
}: {
  exercise: WorkspacePracticeExercise
  owner: string | null
  onSaved: () => void
  mode?: 'practice' | 'project'
}) {
  const workbench = useContext(PracticeWorkbenchContext)
  const archiveKey = exercise.draftId ?? practiceLessonId(exercise.sourceLessonId, exercise.kind)
  const [restored, setRestored] = useState(false)
  const [passed, setPassed] = useState(false)
  const [savedAt, setSavedAt] = useState<string | null>(null)
  const [saveState, setSaveState] = useState<'unsaved' | 'saved' | 'failed' | 'unreadable'>('unsaved')
  const [workTitle, setWorkTitle] = useState('')
  const passedRef = useRef(false)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const read = readPracticeDraftState(window.localStorage, owner, exercise.id)
      if (read.status === 'unreadable') { setSaveState('unreadable'); return }
      if (read.status !== 'found') return
      const draft = read.draft
      setRestored(true)
      passedRef.current = draft.passed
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
        engine: 'workspace',
        archiveKey,
        passed: nextPassed,
        ...(workTitle.trim() ? { workTitle: workTitle.trim() } : {}),
      })
      passedRef.current = draft.passed
      setPassed(draft.passed)
      setSavedAt(draft.savedAt)
      setSaveState('saved')
      onSaved()
    } catch {
      setSaveState('failed')
    }
  }, [archiveKey, exercise, mode, onSaved, owner, workTitle])

  const handlePassed = useCallback(() => {
    persist(true)
  }, [persist])

  const handleWorkspaceSaved = useCallback(() => {
    persist(passedRef.current)
  }, [persist])

  const config = useMemo<WorkspacePracticeConfig>(() => ({
    lessonId: archiveKey,
    initialLevel: exercise.initialLevel,
    goal: exercise.goal,
    contract: contractFor(exercise, archiveKey),
    evaluate: exercise.evaluate,
    onPassed: handlePassed,
    onSaved: handleWorkspaceSaved,
  }), [archiveKey, exercise, handlePassed, handleWorkspaceSaved])

  const Page = PAGES[exercise.sourceLessonId]
  if (!Page) {
    return <p className="rounded-2xl bg-white p-5 text-sm text-slate-600">这节练习依赖的课堂课程还没有集成。</p>
  }

  const workspaceRecord = (
    <>
      <span className={`rounded-full px-3 py-1 font-bold ${passed ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'}`} data-testid="practice-status">
        {passed ? '本机：已完成' : '本机：继续练习'}
      </span>
      {restored && <span className="text-emerald-700">已恢复本机练习记录。</span>}
      {passed && (
        <p className="font-bold text-emerald-900" data-testid="practice-pass">
          真实运行通过，练习完成（不计入正式课程完成）。
        </p>
      )}
      <label className="kc-practice-work-title font-bold text-slate-700">
        作品名（可选）
        <input
          value={workTitle}
          onChange={(event) => { setWorkTitle(event.target.value.slice(0, 40)); setSaveState('unsaved') }}
          placeholder="例如：我的水果接力赛"
          className="rounded-lg border border-slate-300 bg-white px-2"
          data-testid="practice-work-title"
        />
      </label>
      <button type="button" onClick={() => persist(passed)} className="kc-action-surface kc-btn-outline kc-btn-sm" data-testid="practice-save">保存作品</button>
      <span className="text-slate-600" data-testid="practice-save-state" data-state={saveState}>
        {saveState === 'saved' ? `已保存到这台设备${savedAt ? `（${new Date(savedAt).toLocaleString('zh-CN')}）` : ''}，可重新打开继续改。` : saveState === 'unreadable' ? PRACTICE_UNREADABLE_MESSAGE : saveState === 'failed' ? '本机保存失败：浏览器可能禁用了存储。' : '作品有改动，尚未保存。'}
      </span>
    </>
  )
  return (
    <div className="kc-practice-workspace" data-testid={`practice-runner-${exercise.kind}`} data-engine="workspace">
      <PracticeWorkbenchContext.Provider value={{ backHref: `/learn/${exercise.sourceLessonId.toLowerCase()}`, ...workbench, workspaceRecord }}>
        {/* OPS-091: LessonWorkspace reads the draft owner from context only. */}
        <LessonDraftBoundary key={owner} owner={owner}>
          <Page key={exercise.id} practice={config} />
        </LessonDraftBoundary>
      </PracticeWorkbenchContext.Provider>
    </div>
  )
}
