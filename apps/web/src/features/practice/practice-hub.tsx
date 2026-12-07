'use client'

import Link from 'next/link'
import { useCallback, useState, useSyncExternalStore } from 'react'

import type { PracticeKind, PracticeLevel } from './practice-model'
import { getPracticeLevel, getUnitPracticeProject, unitPracticeRoute } from './practice-registry'
import { PRACTICE_CHANGED_EVENT, readPracticeDraft } from './practice-storage'
import { EventPracticeRunner } from './event-practice-runner'
import { G2GoldenPracticeRunner } from './g2-golden-practice-runner'
import { G3PracticeRunner } from './g3-practice-runner'
import { GridPracticeRunner } from './grid-practice-runner'
import { SharedStoryPracticeRunner } from './g1-story-practice-runner'
import { StoryPracticeRunner } from './story-practice-runner'
import { ScratchPracticeRunner } from './scratch-practice-runner'
import { U4PracticeRunner } from './u4-practice-runner'
import { WorkspacePracticeRunner } from './workspace-practice-runner'

const KINDS: Array<{ kind: PracticeKind; label: string; hint: string }> = [
  { kind: 'basic', label: '基础', hint: '同一概念，换一个场景独立完成' },
  { kind: 'advanced', label: '进阶', hint: '改变条件或修一条错误路线' },
  { kind: 'creative', label: '创作', hint: '目标与做法由你决定' },
]

function subscribePractice(callback: () => void) {
  window.addEventListener('storage', callback)
  window.addEventListener(PRACTICE_CHANGED_EVENT, callback)
  return () => {
    window.removeEventListener('storage', callback)
    window.removeEventListener(PRACTICE_CHANGED_EVENT, callback)
  }
}

/** Server renders every tab uncompleted; the client snapshot reads the separate practice key. */
function usePracticePassed(owner: string | null, exerciseId: string): boolean {
  const subscribe = useCallback((callback: () => void) => {
    if (typeof window === 'undefined') return () => {}
    return subscribePractice(callback)
  }, [])
  return useSyncExternalStore(
    subscribe,
    () => readPracticeDraft(window.localStorage, owner, exerciseId)?.passed === true,
    () => false,
  )
}

/**
 * Server pages pass the lesson id only: story/grid/event exercise data carries
 * judging functions, so the client resolves the registered level itself.
 */
export function PracticeHub({
  lessonId,
  owner,
  initialExercise,
  host,
}: {
  lessonId: string
  owner: string | null
  initialExercise?: string
  host?: string
}) {
  const level = getPracticeLevel(lessonId)
  if (!level) {
    return (
      <main className="min-h-screen bg-[linear-gradient(150deg,#eaf7f0_0%,#f7faff_65%,#fff9ea_100%)] px-4 py-6 md:px-8">
        <p className="mx-auto max-w-6xl rounded-2xl bg-white p-5 text-sm text-slate-600">这节课还没有登记真实课后练习。</p>
      </main>
    )
  }
  return <PracticeHubBody level={level} owner={owner} initialExercise={initialExercise} host={host} />
}

function PracticeHubBody({
  level,
  owner,
  initialExercise,
  host,
}: {
  level: PracticeLevel
  owner: string | null
  initialExercise?: string
  host?: string
}) {
  const initialKind = KINDS.find((item) => initialExercise === `${level.lessonId}/${item.kind}`)?.kind ?? 'basic'
  const [kind, setKind] = useState<PracticeKind>(initialKind)
  const exercise = level.exercises.find((item) => item.kind === kind) ?? level.exercises[0]
  const project = getUnitPracticeProject(level.unitId)
  const basicDone = usePracticePassed(owner, level.exercises[0].id)
  const advancedDone = usePracticePassed(owner, level.exercises[1].id)
  const creativeDone = usePracticePassed(owner, level.exercises[2].id)
  const states: Record<PracticeKind, boolean> = {
    basic: basicDone,
    advanced: advancedDone,
    creative: creativeDone,
  }

  return (
    <main className="min-h-screen bg-[linear-gradient(150deg,#eaf7f0_0%,#f7faff_65%,#fff9ea_100%)] px-4 py-6 md:px-8">
      <div className="mx-auto max-w-6xl space-y-4">
        <header className="rounded-[2rem] bg-white p-5 shadow-sm md:p-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold tracking-[0.18em] text-emerald-700">AFTER CLASS · 课后练习</p>
              <h1 className="mt-2 text-2xl font-black md:text-3xl">{level.lessonId} 课后练习</h1>
              <p className="mt-2 text-sm leading-7 text-slate-600">这里不是课堂的重播：基础换场景、进阶改条件、创作由你决定。只有真实运行通过才算练习完成，并且单独记录，不影响正式课程进度。</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href={exercise.engine === 'scratch' && (exercise.platform === 'g3-golden' || exercise.platform === 'g2-golden') ? `/learn/scratch-lab/${exercise.sourceLessonId}/golden` : exercise.engine === 'story' ? `/learn/story-lab/${level.lessonId}` : exercise.engine === 'event' ? `/studio/blockly/event/${level.lessonId}` : exercise.engine === 'scratch' ? `/learn/scratch-lab/${level.lessonId}` : exercise.engine === 'workspace' || exercise.engine === 'u4' ? `/learn/${level.lessonId.toLowerCase()}` : `/studio/blockly/grid/${level.lessonId}`} className="kc-button-3d rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700">回课堂</Link>
              <Link href="/learn/map" className="kc-button-3d rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700">返回学习地图</Link>
              <Link href="/learn/portfolio" className="kc-button-3d rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700">查看我的作品</Link>
            </div>
          </div>
          <nav className="mt-5 grid gap-2 sm:grid-cols-3" aria-label="选择练习类型">
            {KINDS.map((item) => {
              const active = item.kind === kind
              const done = states[item.kind]
              return (
                <button
                  key={item.kind}
                  type="button"
                  onClick={() => setKind(item.kind)}
                  aria-pressed={active}
                  className={`rounded-2xl border-2 p-3 text-left ${active ? 'border-emerald-700 bg-emerald-50' : 'border-slate-200 bg-white'}`}
                  data-testid={`practice-tab-${item.kind}`}
                >
                  <span className="flex items-center justify-between font-black">
                    {item.label}
                    <span className={`rounded-full px-2 py-0.5 text-xs ${done ? 'bg-emerald-700 text-white' : 'bg-slate-100 text-slate-600'}`}>{done ? '已完成' : '未完成'}</span>
                  </span>
                  <span className="mt-1 block text-xs leading-5 text-slate-600">{item.hint}</span>
                </button>
              )
            })}
          </nav>
        </header>

        {exercise.engine === 'story' && exercise.lessonId === 'G1-U1-L01' ? (
          <StoryPracticeRunner key={exercise.id} exercise={exercise} owner={owner} onSaved={() => {}} />
        ) : exercise.engine === 'story' ? (
          <SharedStoryPracticeRunner key={exercise.id} exercise={exercise} owner={owner} onSaved={() => {}} />
        ) : exercise.engine === 'event' ? (
          <EventPracticeRunner key={exercise.id} exercise={exercise} owner={owner} onSaved={() => {}} />
        ) : exercise.engine === 'grid' ? (
          <GridPracticeRunner key={exercise.id} exercise={exercise} owner={owner} onSaved={() => {}} />
        ) : exercise.engine === 'scratch' && exercise.platform === 'g3-golden' ? (
          <G3PracticeRunner key={exercise.id} exercise={exercise} owner={owner} host={host} onSaved={() => {}} />
        ) : exercise.engine === 'scratch' && exercise.platform === 'g2-golden' ? (
          <G2GoldenPracticeRunner key={exercise.id} exercise={exercise} owner={owner} host={host} onSaved={() => {}} />
        ) : exercise.engine === 'scratch' ? (
          <ScratchPracticeRunner key={exercise.id} exercise={exercise} owner={owner} onSaved={() => {}} />
        ) : exercise.engine === 'workspace' ? (
          <WorkspacePracticeRunner key={exercise.id} exercise={exercise} owner={owner} onSaved={() => {}} />
        ) : exercise.engine === 'u4' ? (
          <U4PracticeRunner key={exercise.id} exercise={exercise} owner={owner} host={host} onSaved={() => {}} />
        ) : (
          <p className="rounded-2xl bg-white p-5 text-sm text-slate-600">这类练习暂时只在单元的正式课堂中使用。</p>
        )}

        {project ? (
          <section className="rounded-[2rem] border-2 border-amber-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-bold tracking-wide text-amber-800">单元综合项目 · {project.unitId}</p>
            <h2 className="mt-1 text-xl font-black">{project.title}</h2>
            <p className="mt-2 text-sm leading-7 text-slate-600">{project.theme}</p>
            <Link href={unitPracticeRoute(project.unitId)} className="kc-button-3d mt-3 inline-flex min-h-11 items-center rounded-full bg-amber-500 px-5 font-bold text-white" data-testid="practice-unit-project-link">
              打开单元项目 →
            </Link>
          </section>
        ) : null}
      </div>
    </main>
  )
}
