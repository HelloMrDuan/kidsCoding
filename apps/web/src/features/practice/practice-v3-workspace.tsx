'use client'

/**
 * OPS-088：G0 课后练习 / 单元项目的 V3 工作台装配（网格 + 事件两套，共用一个外框）。
 *
 * 工作台本体与课堂完全同一套：StudioShell + LessonWorkspace（chrome="studio"，
 * studioLayout="blockly-v3"）+ Grid/Event 编辑插槽与舞台插槽 + 真实 RunAdapter。
 * session.practice 只让插槽不渲染课堂关卡流程；运行、判定、反馈、三层提示与
 * 创意选择全部是课堂已验收的实现。
 *
 * 外框（工作台外层，沿用旧练习运行器的样式类）只放练习自己的东西：
 * 本机完成状态、可选作品名、练习草稿键说明。草稿经 practice-v3 的 draftStore
 * 写原练习信封；不写课程草稿键，也不写正式课程进度。
 */
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react'

import { isKnownOwner } from '@/features/lessons/legacy-draft-claim'
import { LessonDraftBoundary } from '@/features/lessons/lesson-draft-boundary'
import { EventAdapter, EventRunAdapter } from '@/features/lessons/event-v3/event-v3-run-adapter'
import { createEventSessionStore, EventSessionContext } from '@/features/lessons/event-v3/event-v3-session'
import { EventEditorSlot } from '@/features/lessons/event-v3/event-v3-slot'
import { EventStageSlot } from '@/features/lessons/event-v3/event-v3-stage'
import { GridAdapter, GridRunAdapter } from '@/features/lessons/grid-v3/grid-v3-run-adapter'
import { createGridSessionStore, GridSessionContext } from '@/features/lessons/grid-v3/grid-v3-session'
import { GridEditorSlot } from '@/features/lessons/grid-v3/grid-v3-slot'
import { GridStageSlot } from '@/features/lessons/grid-v3/grid-v3-stage'
import { StoryAdapter } from '@/features/lessons/story/g1-u1-l01-run-adapter'
import { TurnTakingLessonContext } from '@/features/lessons/story/g1-u1-l02-lesson-context'
import { TurnTakingAdapter, TurnTakingRunAdapter } from '@/features/lessons/story/g1-u1-l02-run-adapter'
import { TurnTakingEditorSlot } from '@/features/lessons/story/g1-u1-l02-slot'
import { TurnTakingStageSlot } from '@/features/lessons/story/g1-u1-l02-stage'
import { StoryLessonOverrideContext } from '@/features/lessons/story/story-lesson-context'
import { StoryLessonEditorSlot } from '@/features/lessons/story/story-lesson-slot'
import { StoryLessonStage } from '@/features/lessons/story/story-lesson-stage'
import { StoryLessonRunAdapter } from '@/features/lessons/story/story-run-adapter'
import { StudioShell } from '@/features/lessons/studio/studio-shell'
import { toLessonContract } from '@/features/lessons/studio/studio-lesson'
import { LessonWorkspace, type WorkspaceDraftStore } from '@/features/lessons/workspace/lesson-workspace'
import { PracticeHintCoachContext } from '@/features/lessons/workspace/practice-hint-coach'
import type { SlotRunAdapter } from '@/features/lessons/workspace/workspace-adapters'
import type { EditorSlotProps, JudgmentResult, SaveState, ShellControl } from '@/features/lessons/workspace/workspace-slots'

import type { EventPracticeExercise, GridPracticeExercise, StoryPracticeExercise } from './practice-model'
import {
  eventPracticeDraftStore,
  eventPracticeInitial,
  eventPracticeLesson,
  gridPracticeDraftStore,
  gridPracticeInitial,
  gridPracticeLesson,
  practiceHintCoachFor,
  practiceLabel,
  practiceStudioLesson,
  type PracticeRunnerMode,
} from './practice-v3'
import {
  dialoguePracticeDraftStore,
  dialoguePracticeInitial,
  dialoguePracticeLesson,
  dialoguePracticeRunAdapter,
  dialoguePracticeSource,
} from './practice-v3-dialogue'
import {
  storyPracticeDraftStore,
  storyPracticeInitial,
  storyPracticeLesson,
  storyPracticeRunAdapter,
} from './practice-v3-story'
import {
  PRACTICE_CHANGED_EVENT,
  PRACTICE_UNREADABLE_MESSAGE,
  practiceDraftKey,
  readPracticeDraftState,
  savePracticeDraft,
} from './practice-storage'

type Practice = GridPracticeExercise | EventPracticeExercise | StoryPracticeExercise

type RunReport = { passed: boolean; failure: string | null }

/**
 * 只读观测外壳拿到的真实判定（不改判定、不改执行）：判定对象变化时上报一次，
 * 供外框显示精确失败码。通过记录本身由编辑插槽按课堂规则写入草稿。
 * 开始运行、停止、重来时清掉“本次运行”结果（与外壳清判定同步），
 * 停止后不再显示上一轮的通过 / 失败码；本机通过记录（信封）不受影响。
 */
function observeJudgment(
  inner: SlotRunAdapter,
  onJudged: (judgment: JudgmentResult) => void,
  onCleared: () => void,
): SlotRunAdapter {
  let last: JudgmentResult | null = null
  const clear = () => {
    last = null
    queueMicrotask(onCleared)
  }
  return {
    runProgram: (program, onEvent) => {
      clear()
      return inner.runProgram(program, onEvent)
    },
    stop: () => {
      clear()
      inner.stop()
    },
    reset: () => {
      clear()
      inner.reset?.()
    },
    getState: () => inner.getState(),
    validateDraft: inner.validateDraft,
    getStageState: () => inner.getStageState?.() ?? {},
    getLastRunError: () => inner.getLastRunError?.() ?? null,
    getJudgmentResult: () => {
      const judgment = inner.getJudgmentResult?.() ?? null
      if (judgment && judgment !== last) {
        last = judgment
        // 外壳可能在渲染中读取判定；上报推迟到微任务，避免渲染期写状态。
        queueMicrotask(() => onJudged(judgment))
      }
      return judgment
    },
  }
}

/** 闭包小容器：draftStore 在保存时读取最新作品名 / 回调，不在渲染期读写 ref。 */
function createBox<T>(initial: T) {
  let value = initial
  return { get: () => value, set: (next: T) => { value = next } }
}

type Box<T> = { get: () => T; set: (next: T) => void }

type EnvelopeState = 'missing' | 'saved' | 'passed' | 'unreadable'

function subscribePractice(callback: () => void) {
  window.addEventListener('storage', callback)
  window.addEventListener(PRACTICE_CHANGED_EVENT, callback)
  return () => {
    window.removeEventListener('storage', callback)
    window.removeEventListener(PRACTICE_CHANGED_EVENT, callback)
  }
}

/**
 * 本机练习信封的当前状态与已存作品名（服务端渲染一律 missing）。
 * 快照是一个字符串（状态 + 换行 + 作品名），保证 useSyncExternalStore 的引用稳定。
 */
function usePracticeEnvelope(owner: string | null, exerciseId: string): { state: EnvelopeState; title: string } {
  const snapshot = useSyncExternalStore(
    subscribePractice,
    () => {
      const read = readPracticeDraftState(window.localStorage, owner, exerciseId)
      if (read.status === 'unreadable') return 'unreadable\n'
      if (read.status !== 'found') return 'missing\n'
      return `${read.draft.passed ? 'passed' : 'saved'}\n${read.draft.workTitle ?? ''}`
    },
    () => 'missing\n',
  )
  const cut = snapshot.indexOf('\n')
  return { state: snapshot.slice(0, cut) as EnvelopeState, title: snapshot.slice(cut + 1) }
}

function PracticeV3Frame({
  exercise,
  owner,
  mode,
  titleBox,
  report,
  children,
}: {
  exercise: Practice
  owner: string | null
  mode: PracticeRunnerMode
  titleBox: Box<string>
  report: RunReport | null
  children: ReactNode
}) {
  const { state: envelope, title: savedTitle } = usePracticeEnvelope(owner, exercise.id)
  // null = 还没在这次打开里改过作品名，输入框显示本机已存的作品名。
  const [edited, setEdited] = useState<string | null>(null)
  const [titleNote, setTitleNote] = useState<string | null>(null)
  const showTitle = mode === 'project' || exercise.kind === 'creative' || exercise.kind === 'advanced'
  const workTitle = edited ?? savedTitle

  const changeTitle = useCallback((value: string) => {
    const next = value.slice(0, 40)
    setEdited(next)
    titleBox.set(next)
    // 已有信封：只更新作品名，程序与通过记录原样保留；信封读不出时不写。
    const read = readPracticeDraftState(window.localStorage, owner, exercise.id)
    if (read.status === 'unreadable') {
      setTitleNote(PRACTICE_UNREADABLE_MESSAGE)
      return
    }
    if (read.status !== 'found') {
      setTitleNote('作品名会在第一次保存程序时一起保存。')
      return
    }
    try {
      savePracticeDraft(window.localStorage, owner, {
        ...read.draft,
        savedAt: new Date().toISOString(),
        workTitle: next.trim() || undefined,
      })
      setTitleNote(null)
    } catch {
      setTitleNote('本机保存失败：浏览器可能禁用了存储。')
    }
  }, [exercise.id, owner, titleBox])

  const passed = envelope === 'passed'
  return (
    <div className="space-y-3" data-testid={`practice-runner-${exercise.kind}`} data-workbench="blockly-v3">
      <section className="kc-panel flex flex-wrap items-center justify-between gap-3 p-4" aria-label={`${exercise.title} · 练习记录`}>
        <div className="min-w-0">
          <p className="text-xs font-bold tracking-wide text-emerald-800">{practiceLabel(exercise, mode)}</p>
          <h2 className="mt-1 text-xl font-black">{exercise.title}</h2>
          <p className="mt-1 text-sm leading-6 text-slate-600" data-testid="practice-goal">目标：{exercise.goal}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {showTitle ? (
            <label className="text-sm font-bold text-slate-700">
              作品名（可选）
              <input
                value={workTitle}
                onChange={(event) => changeTitle(event.target.value)}
                placeholder="给作品起个名字"
                className="ml-2 min-h-11 w-48 max-w-full rounded-xl border border-slate-300 bg-white px-3"
                data-testid="practice-work-title"
              />
            </label>
          ) : null}
          <span
            className={`rounded-full px-3 py-1 text-xs font-bold ${passed ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'}`}
            data-testid="practice-status"
            data-envelope={envelope}
            data-run={report ? (report.passed ? 'passed' : 'failed') : 'none'}
            data-failure={report?.failure ?? ''}
          >
            {passed ? '本机：已完成' : envelope === 'unreadable' ? '本机：记录读不出' : '本机：继续练习'}
          </span>
        </div>
        {envelope === 'unreadable' || titleNote ? (
          <p className="w-full text-sm text-amber-900" role="status" data-testid="practice-save-note">
            {envelope === 'unreadable' ? PRACTICE_UNREADABLE_MESSAGE : titleNote}
          </p>
        ) : null}
        <p className="w-full break-all font-mono text-[10px] text-slate-400">练习草稿键：{practiceDraftKey(owner, exercise.id) ?? '身份未确认，暂不能保存到本机'}</p>
      </section>
      {children}
    </div>
  )
}

function useStudioState(onSaved: () => void) {
  const [saveState, setSaveState] = useState<SaveState | undefined>(undefined)
  const [saveMessage, setSaveMessage] = useState<string | null>(null)
  const [shellControl, setShellControl] = useState<ShellControl | null>(null)
  const [missionCollapsed, setMissionCollapsed] = useState(false)
  const [savedBox] = useState(() => createBox(onSaved))
  useEffect(() => savedBox.set(onSaved), [savedBox, onSaved])
  const handleSaveStateChange = useCallback((state: SaveState, message: string | null) => {
    setSaveState(state)
    setSaveMessage(message)
    if (state === 'saved') savedBox.get()()
  }, [savedBox])
  const handleShellControl = useCallback((control: ShellControl) => setShellControl(control), [])
  const handleMissionToggle = useCallback(() => setMissionCollapsed((collapsed) => !collapsed), [])
  return { saveState, saveMessage, shellControl, missionCollapsed, handleSaveStateChange, handleShellControl, handleMissionToggle }
}

function UnknownOwner({ exercise }: { exercise: Practice }) {
  return (
    <p className="rounded-2xl bg-white p-5 text-sm text-slate-600" data-testid={`practice-runner-${exercise.kind}`}>
      还没有确认学习身份，这台设备上的作品暂时无法安全保存。请刷新页面，或从课堂重新进入练习。
    </p>
  )
}

export function GridPracticeRunner({
  exercise,
  owner,
  onSaved,
  mode = 'exercise',
}: {
  exercise: GridPracticeExercise
  owner: string | null
  onSaved: () => void
  mode?: PracticeRunnerMode
}) {
  const lesson = useMemo(() => gridPracticeLesson(exercise), [exercise])
  const store = useMemo(() => createGridSessionStore(lesson), [lesson])
  const runAdapter = useMemo(() => new GridRunAdapter(lesson), [lesson])
  const adapter = useMemo(() => new GridAdapter(lesson), [lesson])
  const label = practiceLabel(exercise, mode)
  const sessionValue = useMemo(() => ({ lesson, store, runAdapter, practice: { label } }), [lesson, store, runAdapter, label])
  const initialScript = useMemo(() => gridPracticeInitial(lesson), [lesson])
  const studioLesson = useMemo(() => practiceStudioLesson(exercise, lesson.id, mode), [exercise, lesson.id, mode])
  const [titleBox] = useState(() => createBox(''))
  const draftStore = useMemo<WorkspaceDraftStore>(
    () => gridPracticeDraftStore(exercise, lesson, mode, titleBox.get),
    [exercise, lesson, mode, titleBox],
  )
  const [report, setReport] = useState<RunReport | null>(null)
  const shellRunAdapter = useMemo(
    () => observeJudgment(
      runAdapter,
      (judgment) => setReport({
        passed: judgment.passed,
        failure: judgment.passed ? null : runAdapter.getExecutionSnapshot().run?.failure ?? null,
      }),
      () => setReport(null),
    ),
    [runAdapter],
  )
  const studio = useStudioState(onSaved)

  if (!isKnownOwner(owner)) return <UnknownOwner exercise={exercise} />
  return (
    <PracticeV3Frame exercise={exercise} owner={owner} mode={mode} titleBox={titleBox} report={report}>
      <LessonDraftBoundary owner={owner}>
        <StudioShell lesson={studioLesson} saveState={studio.saveState} saveMessage={studio.saveMessage} shellControl={studio.shellControl} layout="blockly-v3">
          <GridSessionContext.Provider value={sessionValue}>
            <LessonWorkspace
              contract={toLessonContract(studioLesson)}
              adapter={adapter}
              editorSlot={GridEditorSlot}
              stageSlot={GridStageSlot}
              runAdapter={shellRunAdapter}
              draftStore={draftStore}
              initialScript={initialScript}
              chrome="studio"
              studioLayout="blockly-v3"
              onSaveStateChange={studio.handleSaveStateChange}
              onShellControl={studio.handleShellControl}
              missionCollapsed={studio.missionCollapsed}
              onMissionToggle={studio.handleMissionToggle}
            />
          </GridSessionContext.Provider>
        </StudioShell>
      </LessonDraftBoundary>
    </PracticeV3Frame>
  )
}

export function EventPracticeRunner({
  exercise,
  owner,
  onSaved,
  mode = 'exercise',
}: {
  exercise: EventPracticeExercise
  owner: string | null
  onSaved: () => void
  mode?: PracticeRunnerMode
}) {
  const lesson = useMemo(() => eventPracticeLesson(exercise), [exercise])
  const store = useMemo(() => createEventSessionStore(lesson), [lesson])
  const runAdapter = useMemo(() => new EventRunAdapter(lesson), [lesson])
  // 与课堂路由一致：离开页面时停止播放并释放鼓声节点。
  useEffect(() => () => runAdapter.dispose(), [runAdapter])
  const adapter = useMemo(() => new EventAdapter(lesson), [lesson])
  const label = practiceLabel(exercise, mode)
  const sessionValue = useMemo(() => ({ lesson, store, runAdapter, practice: { label } }), [lesson, store, runAdapter, label])
  const initialScript = useMemo(() => eventPracticeInitial(lesson), [lesson])
  const studioLesson = useMemo(() => practiceStudioLesson(exercise, lesson.id, mode), [exercise, lesson.id, mode])
  const [titleBox] = useState(() => createBox(''))
  const draftStore = useMemo<WorkspaceDraftStore>(
    () => eventPracticeDraftStore(exercise, lesson, mode, titleBox.get),
    [exercise, lesson, mode, titleBox],
  )
  const [report, setReport] = useState<RunReport | null>(null)
  const shellRunAdapter = useMemo(
    () => observeJudgment(
      runAdapter,
      (judgment) => setReport({
        passed: judgment.passed,
        failure: judgment.passed ? null : runAdapter.getExecutionSnapshot().check?.failure ?? null,
      }),
      () => setReport(null),
    ),
    [runAdapter],
  )
  const studio = useStudioState(onSaved)

  if (!isKnownOwner(owner)) return <UnknownOwner exercise={exercise} />
  return (
    <PracticeV3Frame exercise={exercise} owner={owner} mode={mode} titleBox={titleBox} report={report}>
      <LessonDraftBoundary owner={owner}>
        <StudioShell lesson={studioLesson} saveState={studio.saveState} saveMessage={studio.saveMessage} shellControl={studio.shellControl} layout="blockly-v3">
          <EventSessionContext.Provider value={sessionValue}>
            <LessonWorkspace
              contract={toLessonContract(studioLesson)}
              adapter={adapter}
              editorSlot={EventEditorSlot}
              stageSlot={EventStageSlot}
              runAdapter={shellRunAdapter}
              draftStore={draftStore}
              initialScript={initialScript}
              chrome="studio"
              studioLayout="blockly-v3"
              onSaveStateChange={studio.handleSaveStateChange}
              onShellControl={studio.handleShellControl}
              missionCollapsed={studio.missionCollapsed}
              onMissionToggle={studio.handleMissionToggle}
            />
          </EventSessionContext.Provider>
        </StudioShell>
      </LessonDraftBoundary>
    </PracticeV3Frame>
  )
}

/**
 * G1 故事练习的编辑插槽：课堂同一个 StoryLessonEditorSlot，只打开 V3 布局
 * （任务卡进任务面板、关卡条进步骤栏、Blockly 停靠积木栏），与故事金课外框的包装一致。
 * 模块级定义，插槽组件身份稳定。V3 布局下插槽不渲染“完成本课”，
 * 练习关固定 guided，也不会出现复盘题。
 */
function StoryPracticeEditorSlot(props: EditorSlotProps) {
  return <StoryLessonEditorSlot {...props} v3 />
}

function StoryPracticeWorkbench({
  exercise,
  lesson,
  owner,
  onSaved,
  mode,
}: {
  exercise: StoryPracticeExercise
  lesson: NonNullable<ReturnType<typeof storyPracticeLesson>>
  owner: string | null
  onSaved: () => void
  mode: PracticeRunnerMode
}) {
  const runAdapter = useMemo(() => new StoryLessonRunAdapter(lesson), [lesson])
  // 离开页面时停止播放并移除舞台点击监听。
  useEffect(() => () => runAdapter.stop(), [runAdapter])
  const adapter = useMemo(() => new StoryAdapter(), [])
  const initialScript = useMemo(() => storyPracticeInitial(lesson), [lesson])
  const studioLesson = useMemo(() => practiceStudioLesson(exercise, lesson.id, mode), [exercise, lesson.id, mode])
  const [titleBox] = useState(() => createBox(''))
  const draftStore = useMemo<WorkspaceDraftStore>(
    () => storyPracticeDraftStore(exercise, lesson, mode, titleBox.get),
    [exercise, lesson, mode, titleBox],
  )
  const [report, setReport] = useState<RunReport | null>(null)
  const shellRunAdapter = useMemo(
    () => storyPracticeRunAdapter(runAdapter, exercise, setReport, () => setReport(null)),
    [runAdapter, exercise],
  )
  const hintCoach = useMemo(() => practiceHintCoachFor(exercise), [exercise])
  const studio = useStudioState(onSaved)

  if (!isKnownOwner(owner)) return <UnknownOwner exercise={exercise} />
  return (
    <PracticeV3Frame exercise={exercise} owner={owner} mode={mode} titleBox={titleBox} report={report}>
      <LessonDraftBoundary owner={owner}>
        <StudioShell lesson={studioLesson} saveState={studio.saveState} saveMessage={studio.saveMessage} shellControl={studio.shellControl} layout="blockly-v3">
          <StoryLessonOverrideContext.Provider value={lesson}>
            <PracticeHintCoachContext.Provider value={hintCoach}>
            <LessonWorkspace
              contract={toLessonContract(studioLesson)}
              adapter={adapter}
              editorSlot={StoryPracticeEditorSlot}
              stageSlot={StoryLessonStage}
              runAdapter={shellRunAdapter}
              draftStore={draftStore}
              initialScript={initialScript}
              chrome="studio"
              studioLayout="blockly-v3"
              onSaveStateChange={studio.handleSaveStateChange}
              onShellControl={studio.handleShellControl}
              missionCollapsed={studio.missionCollapsed}
              onMissionToggle={studio.handleMissionToggle}
            />
            </PracticeHintCoachContext.Provider>
          </StoryLessonOverrideContext.Provider>
        </StudioShell>
      </LessonDraftBoundary>
    </PracticeV3Frame>
  )
}

/**
 * G1-U1-L02 对白练习的编辑插槽：课堂同一个 TurnTakingEditorSlot，只打开 V3 布局
 * （与课堂金课外框的包装一致）。插槽经 TurnTakingLessonContext 拿到这节练习课与练习判定。
 */
function DialoguePracticeEditorSlot(props: EditorSlotProps) {
  return <TurnTakingEditorSlot {...props} v3 />
}

function DialoguePracticeWorkbench({
  exercise,
  lesson,
  owner,
  onSaved,
  mode,
}: {
  exercise: StoryPracticeExercise
  lesson: NonNullable<ReturnType<typeof dialoguePracticeLesson>>
  owner: string | null
  onSaved: () => void
  mode: PracticeRunnerMode
}) {
  const source = useMemo(() => dialoguePracticeSource(exercise, lesson), [exercise, lesson])
  const runAdapter = useMemo(() => new TurnTakingRunAdapter({ lesson: source.lesson, judge: source.judge }), [source])
  // 离开页面时停止播放。
  useEffect(() => () => runAdapter.stop(), [runAdapter])
  const adapter = useMemo(() => new TurnTakingAdapter(), [])
  const initialScript = useMemo(() => dialoguePracticeInitial(lesson), [lesson])
  const studioLesson = useMemo(() => practiceStudioLesson(exercise, lesson.id, mode), [exercise, lesson.id, mode])
  const [titleBox] = useState(() => createBox(''))
  const draftStore = useMemo<WorkspaceDraftStore>(
    () => dialoguePracticeDraftStore(exercise, lesson, mode, titleBox.get),
    [exercise, lesson, mode, titleBox],
  )
  const [report, setReport] = useState<RunReport | null>(null)
  const shellRunAdapter = useMemo(
    () => dialoguePracticeRunAdapter(runAdapter, exercise, lesson, setReport, () => setReport(null)),
    [runAdapter, exercise, lesson],
  )
  const hintCoach = useMemo(() => practiceHintCoachFor(exercise), [exercise])
  const studio = useStudioState(onSaved)

  if (!isKnownOwner(owner)) return <UnknownOwner exercise={exercise} />
  return (
    <PracticeV3Frame exercise={exercise} owner={owner} mode={mode} titleBox={titleBox} report={report}>
      <LessonDraftBoundary owner={owner}>
        <StudioShell lesson={studioLesson} saveState={studio.saveState} saveMessage={studio.saveMessage} shellControl={studio.shellControl} layout="blockly-v3">
          <TurnTakingLessonContext.Provider value={source}>
            <PracticeHintCoachContext.Provider value={hintCoach}>
            <LessonWorkspace
              contract={toLessonContract(studioLesson)}
              adapter={adapter}
              editorSlot={DialoguePracticeEditorSlot}
              stageSlot={TurnTakingStageSlot}
              runAdapter={shellRunAdapter}
              draftStore={draftStore}
              initialScript={initialScript}
              chrome="studio"
              studioLayout="blockly-v3"
              onSaveStateChange={studio.handleSaveStateChange}
              onShellControl={studio.handleShellControl}
              missionCollapsed={studio.missionCollapsed}
              onMissionToggle={studio.handleMissionToggle}
            />
            </PracticeHintCoachContext.Provider>
          </TurnTakingLessonContext.Provider>
        </StudioShell>
      </LessonDraftBoundary>
    </PracticeV3Frame>
  )
}

/**
 * G1 故事课后练习 / 单元项目（OPS-088）：派生单关故事课，挂课堂同一套故事插槽、
 * 舞台与 StoryLessonRunAdapter。对话类（G1-U1-L02）派生单关轮流说话课，挂课堂
 * 同一套 TurnTakingEditorSlot / TurnTakingStageSlot / TurnTakingRunAdapter。
 * 命名带 V3：G1-U1-L01 黄金课的练习运行器已占用 StoryPracticeRunner。
 */
export function StoryV3PracticeRunner({
  exercise,
  owner,
  onSaved,
  mode = 'exercise',
}: {
  exercise: StoryPracticeExercise
  owner: string | null
  onSaved: () => void
  mode?: PracticeRunnerMode
}) {
  const lesson = useMemo(() => storyPracticeLesson(exercise), [exercise])
  const dialogue = useMemo(() => dialoguePracticeLesson(exercise), [exercise])
  if (dialogue) {
    return <DialoguePracticeWorkbench exercise={exercise} lesson={dialogue} owner={owner} onSaved={onSaved} mode={mode} />
  }
  if (!lesson) {
    return (
      <p className="rounded-2xl bg-white p-5 text-sm text-slate-600" data-testid={`practice-runner-${exercise.kind}`}>
        这道练习依赖的课堂关卡还没有集成。
      </p>
    )
  }
  return <StoryPracticeWorkbench exercise={exercise} lesson={lesson} owner={owner} onSaved={onSaved} mode={mode} />
}
