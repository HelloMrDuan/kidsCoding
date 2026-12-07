'use client'

/**
 * G1 金色课堂（/learn/story-lab/<lessonId>/golden）。
 *
 * V3 整改（2026-11-22）：课堂外壳改用与 G0 相同的 StudioShell +
 * LessonWorkspace(chrome="studio", studioLayout="blockly-v3")，让课程体系
 * 与编程课堂进入同一节课时看到同一套工作台、存档与学习进度。课程语义
 * 全部保留：
 * - 课程自有 EditorSlot / StageSlot / SlotRunAdapter 原样挂载（真实
 *   Blockly、关卡流程、判定、草稿键都不动）；
 * - 根节点仍为 `golden-story`，`data-pane` 与 `golden-story-pane-*`
 *   测试 id 不变，手机端点“运行”仍切到舞台；
 * - 顶栏“返回 / 保存 / 全屏”与桌面“收起任务”继续可用，分别交给
 *   StudioShell 的返回链接、ShellTopbarAction 与任务列折叠；
 * - 保存失败时的 beforeunload 提醒保留。
 *
 * OPS-085（2026-12-07）：同一外壳现在服务全部 24 节 G1 故事课——
 * L01/L02 保留各自已验收的插槽与判定，其余课节由 story-model 数据驱动
 * 通用插槽；外壳、存档、V3 布局只有这一份实现。迁移不重做 L01 已验收
 * 课堂，也不复制外壳：每节课只提供自己的契约、插槽与草稿。
 */

import { useEffect, useMemo, useRef, useState, type ComponentType } from 'react'
import type { LessonContract } from '@/features/lessons/workspace/lesson-contract'
import type { EngineAdapter, SlotRunAdapter } from '@/features/lessons/workspace/workspace-adapters'
import { LessonWorkspace } from '@/features/lessons/workspace/lesson-workspace'
import type {
  EditorSlotComponent,
  EditorSlotProps,
  SaveState,
  ShellControl,
  ShellTopbarAction,
  StageSlotComponent,
} from '@/features/lessons/workspace/workspace-slots'
import { StudioShell } from '@/features/lessons/studio/studio-shell'
import type { StudioLesson } from '@/features/lessons/studio/studio-lesson'
import { G1_WORKSPACE_CONTRACT, G1_WORKSPACE_CONTRACT_FIELDS } from './g1-u1-l01-contract'
import { emptyStoryDraft } from './g1-u1-l01-draft'
import { StoryAdapter, StoryRunAdapter } from './g1-u1-l01-run-adapter'
import { StoryEditorSlot } from './g1-u1-l01-slot'
import { StoryStageSlot } from './g1-u1-l01-stage'
import {
  G1_WORKSPACE_CONTRACT as L02_WORKSPACE_CONTRACT,
  G1_WORKSPACE_CONTRACT_FIELDS as L02_WORKSPACE_CONTRACT_FIELDS,
} from './g1-u1-l02-contract'
import { emptyStoryDraft as emptyL02StoryDraft } from './g1-u1-l02-draft'
import { TurnTakingAdapter, TurnTakingRunAdapter } from './g1-u1-l02-run-adapter'
import { TurnTakingEditorSlot } from './g1-u1-l02-slot'
import { TurnTakingStageSlot } from './g1-u1-l02-stage'
import { emptyStoryDraft as emptyGenericDraft } from './story-draft'
import { storyContractFor } from './story-contract'
import { StoryLessonEditorSlot } from './story-lesson-slot'
import { StoryLessonStage } from './story-lesson-stage'
import { StoryLessonRunAdapter } from './story-run-adapter'
import { getStoryLesson } from './story-registry'
import type { StoryLesson } from './story-model'
import '../golden/golden-lesson-layout.css'

type V3EditorSlot = ComponentType<EditorSlotProps & {
  goldenLayout?: boolean
  v3?: boolean
  onRunRequest?: () => void
}>

type GoldenClassroomFrameProps = {
  studioLesson: StudioLesson
  contract: LessonContract
  adapter: EngineAdapter
  runAdapter: SlotRunAdapter
  initial: unknown
  editorSlot: V3EditorSlot
  stageSlot: StageSlotComponent
}

/**
 * One V3 classroom frame for every G1 story lesson. The frame never owns
 * course content: the selected lesson supplies contract, slots and draft.
 */
function GoldenClassroomFrame({
  studioLesson,
  contract,
  adapter,
  runAdapter,
  initial,
  editorSlot,
  stageSlot,
}: GoldenClassroomFrameProps) {
  const root = useRef<HTMLElement>(null)
  const [controls, setControls] = useState<ShellControl>()
  const [saveState, setSaveState] = useState<SaveState>()
  const [saveMessage, setSaveMessage] = useState<string | null>(null)
  const [pane, setPane] = useState<'code' | 'task' | 'stage'>('code')
  const [missionCollapsed, setMissionCollapsed] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const [focus, setFocus] = useState(false)

  useEffect(() => {
    const update = () => setFullscreen(document.fullscreenElement === root.current)
    document.addEventListener('fullscreenchange', update)
    return () => document.removeEventListener('fullscreenchange', update)
  }, [])

  useEffect(() => {
    if (!focus) return
    const exit = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setFocus(false)
    }
    window.addEventListener('keydown', exit)
    return () => window.removeEventListener('keydown', exit)
  }, [focus])

  useEffect(() => {
    if (saveState !== 'failed') return
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [saveState])

  async function toggleFullscreen() {
    if (focus) setFocus(false)
    else if (fullscreen) await document.exitFullscreen()
    else {
      try {
        if (!root.current?.requestFullscreen) throw new Error('Fullscreen unavailable')
        await root.current.requestFullscreen()
      } catch {
        setFocus(true)
      }
    }
  }

  const controlsRef = useRef<ShellControl | undefined>(undefined)
  controlsRef.current = controls
  /** 手机端：点运行先切到舞台再运行（旧课堂行为，测试依赖 data-pane）。 */
  function run() {
    setPane('stage')
    controlsRef.current?.run()
  }
  const runRef = useRef(run)
  runRef.current = run
  const [controlsReady, setControlsReady] = useState(false)
  useEffect(() => {
    setControlsReady(Boolean(controls))
  }, [controls])

  /** Stable slot identity: V3 docked Blockly + mission/stepbar portals. */
  const wrappedEditorSlot = useMemo<EditorSlotComponent>(() => {
    function GoldenStoryEditor(props: EditorSlotProps) {
      const Slot = editorSlot
      return (
        <Slot
          {...props}
          goldenLayout
          v3
          onRunRequest={() => runRef.current()}
        />
      )
    }
    return GoldenStoryEditor
  }, [editorSlot])

  const fullscreenRef = useRef<() => void>(() => {})
  fullscreenRef.current = () => void toggleFullscreen()
  const fullscreenLabel = fullscreen || focus ? '退出全屏' : '全屏'
  // Stays identity-stable across shellControl updates (controls appear in
  // deps only through the stable ready flag); otherwise the shellControl →
  // onShellControl → setControls effect would re-create itself forever.
  const topbarActions = useMemo<ShellTopbarAction[]>(
    () => [
      {
        label: '保存',
        onClick: () => controlsRef.current?.save(),
        disabled: !controlsReady,
        testId: 'golden-story-save',
      },
      {
        label: fullscreenLabel,
        onClick: () => fullscreenRef.current(),
        testId: 'golden-story-fullscreen',
      },
    ],
    [controlsReady, fullscreenLabel],
  )

  return (
    <main
      ref={root}
      data-testid="golden-story"
      data-lesson={contract.lessonId}
      data-pane={pane}
      data-mission-collapsed={missionCollapsed}
      data-focus-mode={focus}
      style={{ position: 'fixed', inset: 0, zIndex: 100, height: '100dvh', overflow: 'hidden' }}
    >
      <StudioShell
        lesson={studioLesson}
        layout="blockly-v3"
        saveState={saveState}
        saveMessage={saveMessage}
        shellControl={controls}
      >
        <LessonWorkspace
          contract={contract}
          adapter={adapter}
          runAdapter={runAdapter}
          stageSlot={stageSlot}
          editorSlot={wrappedEditorSlot}
          initialScript={initial}
          chrome="studio"
          studioLayout="blockly-v3"
          studioPane={pane}
          onStudioPaneChange={setPane}
          paneTestIdPrefix="golden-story-pane"
          missionCollapsed={missionCollapsed}
          onMissionToggle={() => setMissionCollapsed((open) => !open)}
          topbarActions={topbarActions}
          onSaveStateChange={(state, message) => {
            setSaveState(state)
            setSaveMessage(message)
          }}
          onShellControl={setControls}
        />
      </StudioShell>
    </main>
  )
}

const L01_STUDIO_LESSON: StudioLesson = {
  ...G1_WORKSPACE_CONTRACT_FIELDS,
  engine: 'slot',
  demo: true,
  backHref: '/learn/catalog/G1-U1-L01',
}

function L01GoldenClassroom() {
  const adapter = useMemo(() => new StoryAdapter(), [])
  const runAdapter = useMemo(() => new StoryRunAdapter(true), [])
  const initial = useMemo(() => emptyStoryDraft(), [])

  return (
    <GoldenClassroomFrame
      studioLesson={L01_STUDIO_LESSON}
      contract={G1_WORKSPACE_CONTRACT}
      adapter={adapter}
      runAdapter={runAdapter}
      initial={initial}
      editorSlot={StoryEditorSlot as V3EditorSlot}
      stageSlot={StoryStageSlot}
    />
  )
}

const L02_STUDIO_LESSON: StudioLesson = {
  ...L02_WORKSPACE_CONTRACT_FIELDS,
  engine: 'slot',
  demo: true,
  backHref: '/learn/catalog/G1-U1-L02',
}

function L02GoldenClassroom() {
  const adapter = useMemo(() => new TurnTakingAdapter(), [])
  const runAdapter = useMemo(() => new TurnTakingRunAdapter(), [])
  const initial = useMemo(() => emptyL02StoryDraft(), [])

  return (
    <GoldenClassroomFrame
      studioLesson={L02_STUDIO_LESSON}
      contract={L02_WORKSPACE_CONTRACT}
      adapter={adapter}
      runAdapter={runAdapter}
      initial={initial}
      editorSlot={TurnTakingEditorSlot as V3EditorSlot}
      stageSlot={TurnTakingStageSlot}
    />
  )
}

function GenericGoldenClassroom({ lesson }: { lesson: StoryLesson }) {
  const adapter = useMemo(() => new StoryAdapter(), [])
  const runAdapter = useMemo(() => new StoryLessonRunAdapter(lesson), [lesson])
  const contract = useMemo(() => storyContractFor(lesson), [lesson])
  const initial = useMemo(() => emptyGenericDraft(lesson), [lesson])
  const studioLesson = useMemo<StudioLesson>(
    () => ({
      ...contract,
      engine: 'slot',
      demo: true,
      backHref: `/learn/catalog/${lesson.id}`,
    }),
    [contract, lesson.id],
  )

  return (
    <GoldenClassroomFrame
      studioLesson={studioLesson}
      contract={contract}
      adapter={adapter}
      runAdapter={runAdapter}
      initial={initial}
      editorSlot={StoryLessonEditorSlot as V3EditorSlot}
      stageSlot={StoryLessonStage}
    />
  )
}

/**
 * Entry for every G1 golden route. The route calls notFound for unknown ids
 * before mounting the classroom; returning null keeps the frame safe anyway.
 */
export function StoryGoldenClassroom({ lessonId = 'G1-U1-L01' }: { lessonId?: string }) {
  if (lessonId === 'G1-U1-L01') return <L01GoldenClassroom />
  if (lessonId === 'G1-U1-L02') return <L02GoldenClassroom />
  const lesson = getStoryLesson(lessonId)
  if (!lesson) return null
  return <GenericGoldenClassroom lesson={lesson} />
}
