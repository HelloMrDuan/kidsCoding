'use client'

import Link from 'next/link'

import type { EventPracticeExercise, GridPracticeExercise, ScratchPracticeExercise, U4PracticeExercise, UnitPracticeProject, WorkspacePracticeExercise } from './practice-model'
import { EventPracticeRunner } from './event-practice-runner'
import { G3PracticeRunner } from './g3-practice-runner'
import { SharedStoryPracticeRunner } from './g1-story-practice-runner'
import { GridPracticeRunner } from './grid-practice-runner'
import { ScratchPracticeRunner } from './scratch-practice-runner'
import { U4PracticeRunner } from './u4-practice-runner'
import { WorkspacePracticeRunner } from './workspace-practice-runner'
import { getUnitPracticeProject } from './practice-registry'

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
    transfer: project.platform === 'g3-golden'
      ? '单元综合项目：把本单元知识组合成自己的作品，自动检查只覆盖真实 VM 能客观确认的部分。'
      : '单元综合项目：把本单元的舞台、角色、造型、声音、广播和顺序组合成一场自己的演出。',
    sourceLessonId: project.sourceLessonId ?? '',
    taskId: project.sourceTaskId ?? 'create',
    sourceStep: project.sourceStep ?? 0,
    platform: project.platform,
    requiredCapabilities: project.objectiveAcceptance,
    openEnded: true,
  }
}

function projectAsWorkspaceExercise(project: UnitPracticeProject): WorkspacePracticeExercise {
  if (!project.sourceLessonId || !project.workspaceLevelId || !project.workspaceEvaluate) {
    throw new Error(`${project.id} 缺少 LessonWorkspace 项目依赖`)
  }
  return {
    id: project.id,
    lessonId: project.unitId,
    unitId: project.unitId,
    track: project.track,
    kind: 'creative',
    engine: 'workspace',
    title: project.title,
    scenario: project.theme,
    goal: project.goals.join('；'),
    minutes: [20, 40],
    hints: project.suggestions,
    allowedBlocks: project.allowedBlocks,
    starterBlocks: project.starterBlocks,
    transfer: '单元综合项目：把本单元的随机、循环、判断与结束条件组合成一局完整的接力赛。',
    sourceLessonId: project.sourceLessonId,
    initialLevel: project.workspaceLevelId,
    draftId: project.id.replace(/[^A-Za-z0-9-]+/g, '-'),
    evaluate: project.workspaceEvaluate,
    openEnded: true,
  }
}

function projectAsU4Exercise(project: UnitPracticeProject): U4PracticeExercise {
  if (!project.sourceLessonId || !project.u4LevelId) {
    throw new Error(`${project.id} 缺少 Scratch GUI 项目依赖`)
  }
  return {
    id: project.id,
    lessonId: project.unitId,
    unitId: project.unitId,
    track: project.track,
    kind: 'creative',
    engine: 'u4',
    title: project.title,
    scenario: project.theme,
    goal: project.goals.join('；'),
    minutes: [20, 40],
    hints: project.suggestions,
    allowedBlocks: [],
    starterBlocks: [],
    transfer: '单元综合项目：把操作、规则、得分、胜负和重开组合成一个能完整玩两轮的作品。',
    sourceLessonId: project.sourceLessonId,
    sourceLevelId: project.u4LevelId,
    step: project.u4Step ?? '先按验收清单检查一次，再逐项补上缺的部分。',
    objectiveCapabilities: project.objectiveAcceptance,
    draftId: project.id.replace(/[^A-Za-z0-9-]+/g, '-'),
    openEnded: true,
  }
}

export function UnitPracticeClient({ unitId, owner, host }: { unitId: string; owner: string | null; host?: string }) {
  const project = getUnitPracticeProject(unitId)
  if (!project) {
    return (
      <main className="min-h-screen bg-[linear-gradient(150deg,#eaf7f0_0%,#f7faff_65%,#fff9ea_100%)] px-4 py-6 md:px-8">
        <p className="mx-auto max-w-6xl rounded-2xl bg-white p-5 text-sm text-slate-600">这个单元还没有登记真实综合项目。</p>
      </main>
    )
  }
  const exercise = project.engine === 'event'
    ? projectAsEventExercise(project)
    : project.engine === 'scratch'
      ? projectAsScratchExercise(project)
      : project.engine === 'workspace'
        ? projectAsWorkspaceExercise(project)
        : project.engine === 'u4'
          ? projectAsU4Exercise(project)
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

        {project.engine === 'story' && project.storyExercise ? (
          <SharedStoryPracticeRunner key={project.id} exercise={project.storyExercise} owner={owner} onSaved={() => undefined} mode="project" />
        ) : exercise.engine === 'event' ? (
          <EventPracticeRunner key={project.id} exercise={exercise} owner={owner} onSaved={() => undefined} mode="project" />
        ) : exercise.engine === 'scratch' && exercise.platform === 'g3-golden' ? (
          <G3PracticeRunner key={project.id} exercise={exercise} owner={owner} host={host} onSaved={() => undefined} mode="project" />
        ) : exercise.engine === 'scratch' ? (
          <ScratchPracticeRunner key={project.id} exercise={exercise} owner={owner} onSaved={() => undefined} mode="project" />
        ) : exercise.engine === 'workspace' ? (
          <WorkspacePracticeRunner key={project.id} exercise={exercise} owner={owner} onSaved={() => undefined} mode="project" />
        ) : exercise.engine === 'u4' ? (
          <U4PracticeRunner key={project.id} exercise={exercise} owner={owner} host={host} onSaved={() => undefined} mode="project" />
        ) : (
          <GridPracticeRunner key={project.id} exercise={exercise} owner={owner} onSaved={() => undefined} mode="project" />
        )}
      </div>
    </main>
  )
}
