'use client'

/**
 * G1 故事课堂路由。
 *
 * - G1-U1-L01 保留已验收的原课堂（StoryEditorSlot / StoryRunAdapter / 草稿键）。
 * - G1-U1-L02 保留原课堂轮流说话（TurnTakingEditorSlot / TurnTakingRunAdapter / 草稿键）。
 * - G1-U1-L03 起使用同一套通用故事模型：课程数据选择舞台、角色、积木、
 *   关卡与判定；编辑器/舞台/运行适配器各只有一份实现，不为每节课复制。
 *
 * 三条路线都挂载同一个外壳 LessonWorkspace（engine='slot'），保存、恢复、
 * 文件菜单、三级提示与反馈由外壳提供。
 */

import Link from 'next/link'
import { notFound } from 'next/navigation'
import { use, useEffect, useMemo } from 'react'

import {
  getStoryLesson as getOriginalStoryLesson,
  type StoryLesson as OriginalStoryLesson,
} from '@/content/curriculum/g1-u1-story-lessons'
import { emptyStoryDraft } from '@/features/lessons/story/g1-u1-l01-draft'
import { G1_WORKSPACE_CONTRACT } from '@/features/lessons/story/g1-u1-l01-contract'
import { StoryAdapter, StoryRunAdapter } from '@/features/lessons/story/g1-u1-l01-run-adapter'
import { StoryEditorSlot } from '@/features/lessons/story/g1-u1-l01-slot'
import { StoryStageSlot } from '@/features/lessons/story/g1-u1-l01-stage'
import { emptyStoryDraft as emptyL02StoryDraft } from '@/features/lessons/story/g1-u1-l02-draft'
import { G1_WORKSPACE_CONTRACT as L02_WORKSPACE_CONTRACT } from '@/features/lessons/story/g1-u1-l02-contract'
import { TurnTakingAdapter, TurnTakingRunAdapter } from '@/features/lessons/story/g1-u1-l02-run-adapter'
import { TurnTakingEditorSlot } from '@/features/lessons/story/g1-u1-l02-slot'
import { TurnTakingStageSlot } from '@/features/lessons/story/g1-u1-l02-stage'
import { emptyStoryDraft as emptyGenericDraft } from '@/features/lessons/story/story-draft'
import { storyContractFor } from '@/features/lessons/story/story-contract'
import { StoryLessonEditorSlot } from '@/features/lessons/story/story-lesson-slot'
import { StoryLessonStage } from '@/features/lessons/story/story-lesson-stage'
import { StoryLessonRunAdapter } from '@/features/lessons/story/story-run-adapter'
import { getStoryLesson as getNewStoryLesson } from '@/features/lessons/story/story-registry'
import type { StoryLesson } from '@/features/lessons/story/story-model'
import { ClientDraftBoundary } from '@/features/lessons/client-draft-boundary'
import { LessonWorkspace } from '@/features/lessons/workspace/lesson-workspace'

export default function StoryLabPage({ params }: { params: Promise<{ lessonId: string }> }) {
  // OPS-091: resolve the lesson before the identity boundary. The boundary
  // renders its lock (not children) until the owner is confirmed, so a
  // notFound() inside it would only fire client-side after hydration and
  // unknown lessonIds would answer HTTP 200. Same order as the
  // ai-python-lab / workspace / studio-demo routes.
  const { lessonId } = use(params)
  if (!getNewStoryLesson(lessonId) && !getOriginalStoryLesson(lessonId)) notFound()
  // R4: identity gate for every story route variant below.
  return (
    <ClientDraftBoundary>
      <StoryLabPageInner params={params} />
    </ClientDraftBoundary>
  )
}

function StoryLabPageInner({ params }: { params: Promise<{ lessonId: string }> }) {
  const { lessonId } = use(params)
  const newLesson = getNewStoryLesson(lessonId)
  const original = getOriginalStoryLesson(lessonId)

  // L01's existing route keeps its own adapters. These hooks are unconditional;
  // the generic branch renders a child component with its own adapter instances.
  const adapter = useMemo(() => new StoryAdapter(), [])
  const runAdapter = useMemo(() => new StoryRunAdapter(), [])

  if (!newLesson && !original) notFound()
  if (newLesson) return <GenericStoryLab lesson={newLesson} />
  if (lessonId === 'G1-U1-L02' && original) return <L02StoryLab lesson={original} />

  return (
    <main className="min-h-screen bg-[var(--kc-canvas)]">
      <section className="kc-page-main">
        <header className="kc-title-row" data-testid="story-lab-title-row">
          <div className="min-w-0">
            <div className="kc-eyebrow hidden md:block">G1 会说话的故事 · 实验课</div>
            <h1>编程课堂 · {original!.title}</h1>
            <p className="kc-subtitle hidden md:block">{original!.story}</p>
          </div>
          <Link className="kc-action-surface kc-btn-outline kc-btn-sm shrink-0" href={`/learn/catalog/${original!.id}`} aria-label="回到课程介绍">
            <span aria-hidden="true">↖</span>
            <span className="hidden md:inline">回到课程介绍</span>
          </Link>
        </header>
        <LessonWorkspace
          contract={G1_WORKSPACE_CONTRACT}
          adapter={adapter}
          editorSlot={StoryEditorSlot}
          stageSlot={StoryStageSlot}
          runAdapter={runAdapter}
          initialScript={emptyStoryDraft()}
        />
      </section>
    </main>
  )
}

function L02StoryLab({ lesson }: { lesson: OriginalStoryLesson }) {
  const adapter = useMemo(() => new TurnTakingAdapter(), [])
  const runAdapter = useMemo(() => new TurnTakingRunAdapter(), [])

  return (
    <main className="min-h-screen bg-[var(--kc-canvas)]">
      <section className="kc-page-main">
        <header className="kc-title-row" data-testid="story-lab-title-row">
          <div className="min-w-0">
            <div className="kc-eyebrow hidden md:block">G1 会说话的故事 · 实验课</div>
            <h1>编程课堂 · {lesson.title}</h1>
            <p className="kc-subtitle hidden md:block">{lesson.story}</p>
          </div>
          <Link className="kc-action-surface kc-btn-outline kc-btn-sm shrink-0" href={`/learn/catalog/${lesson.id}`} aria-label="回到课程介绍">
            <span aria-hidden="true">↖</span>
            <span className="hidden md:inline">回到课程介绍</span>
          </Link>
        </header>
        <LessonWorkspace
          contract={L02_WORKSPACE_CONTRACT}
          adapter={adapter}
          editorSlot={TurnTakingEditorSlot}
          stageSlot={TurnTakingStageSlot}
          runAdapter={runAdapter}
          initialScript={emptyL02StoryDraft()}
        />
      </section>
    </main>
  )
}

function GenericStoryLab({ lesson }: { lesson: StoryLesson }) {
  const adapter = useMemo(() => new StoryAdapter(), [])
  const runAdapter = useMemo(() => new StoryLessonRunAdapter(lesson), [lesson])
  const contract = useMemo(() => storyContractFor(lesson), [lesson])
  const initial = useMemo(() => emptyGenericDraft(lesson), [lesson])

  useEffect(() => {
    runAdapter.setLesson(lesson)
  }, [runAdapter, lesson])

  return (
    <main className="min-h-screen bg-[var(--kc-canvas)]">
      <section className="kc-page-main">
        <header className="kc-title-row" data-testid="story-lab-title-row">
          <div className="min-w-0">
            <div className="kc-eyebrow hidden md:block">G1 会说话的故事 · 实验课</div>
            <h1>编程课堂 · {lesson.title}</h1>
            <p className="kc-subtitle hidden md:block">{lesson.story}</p>
          </div>
          <Link className="kc-action-surface kc-btn-outline kc-btn-sm shrink-0" href={`/learn/catalog/${lesson.id}`} aria-label="回到课程介绍">
            <span aria-hidden="true">↖</span>
            <span className="hidden md:inline">回到课程介绍</span>
          </Link>
        </header>
        <LessonWorkspace
          contract={contract}
          adapter={adapter}
          editorSlot={StoryLessonEditorSlot}
          stageSlot={StoryLessonStage}
          runAdapter={runAdapter}
          initialScript={initial}
        />
      </section>
    </main>
  )
}
