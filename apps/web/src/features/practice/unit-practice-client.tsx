'use client'

import Link from 'next/link'

import type { EventPracticeExercise, GridPracticeExercise, ScratchPracticeExercise, UnitPracticeProject } from './practice-model'
import { EventPracticeRunner } from './event-practice-runner'
import { G3PracticeRunner } from './g3-practice-runner'
import { GridPracticeRunner } from './grid-practice-runner'

function projectAsExercise(project: UnitPracticeProject): GridPracticeExercise {
  return {
    id: project.id,
    lessonId: project.unitId,
    unitId: project.unitId,
    track: project.track,
    kind: 'creative',
    engine: 'grid',
    title: project.title,
    scenario: project.theme,
    goal: project.goals.join('；'),
    minutes: [20, 40],
    hints: project.suggestions,
    allowedBlocks: project.allowedBlocks,
    starterBlocks: project.starterBlocks,
    transfer: '单元综合项目：把本单元知识组合使用，允许不同路线与不同讲述。',
    level: project.level!,
    solutions: project.solutions ?? [],
    counterExamples: project.counterExamples ?? [],
  }
}

function projectAsEventExercise(project: UnitPracticeProject): EventPracticeExercise {
  return {
    id: project.id,
    lessonId: project.unitId,
    unitId: project.unitId,
    track: project.track,
    kind: 'creative',
    engine: 'event',
    title: project.title,
    scenario: project.theme,
    goal: project.goals.join('；'),
    minutes: [20, 40],
    hints: project.suggestions,
    allowedBlocks: project.allowedBlocks,
    starterBlocks: [],
    starterScripts: project.eventStarterScripts,
    transfer: '单元综合项目：把本单元的事件、角色与铃声组合成一场演出。',
    level: project.eventLevel!,
    editable: project.editable ?? [],
    goalSpec: project.goalSpec!,
    solutions: project.eventSolutions ?? [],
    counterExamples: [],
    choices: project.choices,
  }
}

function projectAsScratchExercise(project: UnitPracticeProject): ScratchPracticeExercise {
  return {
    id: project.id,
    lessonId: project.unitId,
    unitId: project.unitId,
    track: project.track,
    kind: 'creative',
    engine: 'scratch',
    title: project.title,
    scenario: project.theme,
    goal: project.goals.join('；'),
    minutes: [20, 40],
    hints: project.suggestions,
    allowedBlocks: [],
    starterBlocks: [],
    transfer: '单元综合项目：把本单元知识组合成自己的作品，自动检查只覆盖真实 VM 能客观确认的部分。',
    sourceLessonId: project.sourceLessonId!,
    sourceStep: project.sourceStep ?? 0,
    platform: 'g3-golden',
    requiredCapabilities: project.objectiveAcceptance,
    openEnded: true,
  }
}

export function UnitPracticeClient({ project, owner, host }: { project: UnitPracticeProject; owner: string | null; host?: string }) {
  const exercise = project.engine === 'event'
    ? projectAsEventExercise(project)
    : project.engine === 'scratch'
      ? projectAsScratchExercise(project)
      : projectAsExercise(project)
  return (
    <main className="min-h-screen bg-[linear-gradient(150deg,#eaf7f0_0%,#f7faff_65%,#fff9ea_100%)] px-4 py-6 md:px-8">
      <div className="mx-auto max-w-6xl space-y-4">
        <header className="rounded-[2rem] bg-white p-5 shadow-sm md:p-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold tracking-[0.18em] text-amber-700">UNIT PROJECT · 单元综合项目</p>
              <h1 className="mt-2 text-2xl font-black md:text-3xl">{project.title}</h1>
              <p className="mt-2 text-sm leading-7 text-slate-600">{project.theme}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href="/learn/map" className="kc-button-3d rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700">返回学习地图</Link>
              <Link href="/learn/portfolio" className="kc-button-3d rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700">查看我的作品</Link>
            </div>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            <section className="rounded-2xl bg-emerald-50 p-4">
              <h2 className="font-black text-emerald-950">知识清单</h2>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-6 text-emerald-950">
                {project.knowledge.map((item) => <li key={item}>{item}</li>)}
              </ul>
            </section>
            <section className="rounded-2xl bg-sky-50 p-4">
              <h2 className="font-black text-sky-950">项目目标</h2>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-6 text-sky-950">
                {project.goals.map((item) => <li key={item}>{item}</li>)}
              </ul>
            </section>
            <section className="rounded-2xl bg-amber-50 p-4">
              <h2 className="font-black text-amber-950">客观验收与开放部分</h2>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-6 text-amber-950">
                {project.objectiveAcceptance.map((item) => <li key={item}>{item}</li>)}
              </ul>
              <p className="mt-2 text-xs leading-5 text-amber-900">作品名、路线风格和讲述由你决定，机器不会假装评价好看或同伴意见。</p>
            </section>
          </div>
          <details className="mt-3 rounded-2xl bg-slate-50 p-4">
            <summary className="cursor-pointer font-bold">分阶段建议（不是答案）</summary>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm leading-6 text-slate-700">
              {project.suggestions.map((item) => <li key={item}>{item}</li>)}
            </ol>
            <p className="mt-2 text-sm leading-6 text-slate-600">创意延伸：{project.creativeExtensions.join('；')}。</p>
            <p className="mt-1 text-sm leading-6 text-slate-600">展示：{project.showcase}</p>
          </details>
        </header>

        {exercise.engine === 'event' ? (
          <EventPracticeRunner key={project.id} exercise={exercise} owner={owner} onSaved={() => undefined} mode="project" />
        ) : exercise.engine === 'scratch' ? (
          <G3PracticeRunner key={project.id} exercise={exercise} owner={owner} host={host} onSaved={() => undefined} mode="project" />
        ) : (
          <GridPracticeRunner key={project.id} exercise={exercise} owner={owner} onSaved={() => undefined} mode="project" />
        )}
      </div>
    </main>
  )
}
