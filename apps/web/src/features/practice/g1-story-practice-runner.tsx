'use client'

/**
 * G1 共享故事引擎练习运行器（G1-U1-L02 起、四个单元项目共用）。
 *
 * 不复制课堂运行时：普通练习把练习目标替换进真实 StoryStep，用
 * judgeStory 在源课程的 simulateStory 上判定；L02 继续使用原课堂
 * 的 judgeTurnTakingProgram。舞台复用课程舞台组件，点击类关卡监听
 * 舞台真实点击事件后才开始判定。草稿仍写入独立的课后练习键。
 */
import dynamic from 'next/dynamic'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import type { ProgramBlock } from '@/features/lessons/blockly/program-tree'
import { TurnTakingStageSlot } from '@/features/lessons/story/g1-u1-l02-stage'
import { StoryLessonStage } from '@/features/lessons/story/story-lesson-stage'
import type { StoryState } from '@/features/lessons/story/story-model'
import { emptyStoryState } from '@/features/lessons/story/story-model'
import { storyStageState } from '@/features/lessons/story/story-run-adapter'
import { programNeedsClick } from '@/features/lessons/story/story-runtime'

import {
  evaluateG1StoryPractice,
  sourceStepFor,
  type G1StoryPracticeCheck,
} from './g1-story-practice'
import type { StoryPracticeExercise } from './practice-model'
import {
  practiceDraftKey,
  PRACTICE_UNREADABLE_MESSAGE,
  readPracticeDraftState,
  savePracticeDraft,
  type PracticeDraft,
} from './practice-storage'

const CLICK_EVENT = 'kc-story-click'

const BlocklyWorkspace = dynamic(
  () => import('@/features/lessons/blockly/blockly-workspace').then((module) => module.BlocklyWorkspace),
  { ssr: false },
)

const KIND_LABEL = { basic: '基础', advanced: '进阶', creative: '创作' } as const

const LINE_BLOCKS = new Set(['say_line', 'story_subtitle', 'story_narrate', 'story_announce'])

/** Tuner label per line block, so a child can tell a “播报结果” line from a “说一句话” line. */
const LINE_BLOCK_LABEL: Record<string, string> = {
  say_line: '说一句话',
  story_subtitle: '显示字幕',
  story_narrate: '说旁白',
  story_announce: '播报结果',
}

export function SharedStoryPracticeRunner({
  exercise,
  owner,
  onSaved,
  mode = 'exercise',
}: {
  exercise: StoryPracticeExercise
  owner: string | null
  onSaved: () => void
  mode?: 'exercise' | 'project'
}) {
  const resolved = useMemo(() => sourceStepFor(exercise), [exercise])
  const requiredClicks = exercise.requiredClicks ?? resolved?.step.requiredClicks ?? 1

  const [hydrated, setHydrated] = useState(false)
  const [sticks, setSticks] = useState<ProgramBlock[]>(exercise.starterBlocks)
  const [saved, setSaved] = useState<PracticeDraft | null>(null)
  const [check, setCheck] = useState<G1StoryPracticeCheck | null>(null)
  const [frameIndex, setFrameIndex] = useState(0)
  const [awaitingClick, setAwaitingClick] = useState(false)
  const [clickCount, setClickCount] = useState(0)
  const [hintCount, setHintCount] = useState(0)
  const [status, setStatus] = useState('还没有运行。拼好程序后点“真实运行”。')
  const [saveState, setSaveState] = useState<'unsaved' | 'saved' | 'failed' | 'unreadable'>('unsaved')
  const [workTitle, setWorkTitle] = useState('')
  const [editorRevision, setEditorRevision] = useState(0)
  const clicksRef = useRef<string[]>([])

  const storyFrames = useMemo(() => check?.judgment?.sim.frames ?? [], [check])
  const dialogueFrames = useMemo(() => check?.dialogue?.frames ?? [], [check])
  const frames = exercise.dialogueExpected ? dialogueFrames : storyFrames

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const read = readPracticeDraftState(window.localStorage, owner, exercise.id)
      if (read.status === 'unreadable') {
        setStatus(PRACTICE_UNREADABLE_MESSAGE)
        setSaveState('unreadable')
      }
      const draft = read.status === 'found' ? read.draft : null
      if (draft) {
        setSaved(draft)
        setSticks(draft.blocks.length > 0 ? draft.blocks : exercise.starterBlocks)
        setWorkTitle(draft.workTitle ?? '')
        setStatus(draft.passed ? '上次已真实运行通过，程序已恢复。' : '已恢复上次保存的程序，还没有通过。')
        setSaveState('saved')
      }
      setHydrated(true)
    }, 0)
    return () => window.clearTimeout(timer)
  }, [exercise, owner])

  useEffect(() => {
    if (!check) return
    if (frames.length <= 1) return
    const last = frames.length - 1
    const timer = window.setInterval(() => {
      setFrameIndex((index) => {
        if (index >= last) {
          window.clearInterval(timer)
          return index
        }
        return index + 1
      })
    }, 450)
    return () => window.clearInterval(timer)
  }, [check, frames.length])

  const persist = useCallback(
    (passed: boolean, nextBlocks = sticks) => {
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
          blocks: nextBlocks,
          passed,
          ...(workTitle.trim() ? { workTitle: workTitle.trim() } : {}),
        })
        setSaved(draft)
        setSaveState('saved')
        onSaved()
      } catch {
        setSaveState('failed')
      }
    },
    [exercise, mode, onSaved, owner, sticks, workTitle],
  )

  const runJudge = useCallback(
    (clicks: string[]) => {
      const next = evaluateG1StoryPractice(exercise, sticks, clicks)
      setFrameIndex(0)
      setCheck(next)
      setHintCount(0)
      if (next.passed) {
        setStatus(`通过：${exercise.successText}`)
        persist(true, sticks)
      } else {
        const diagnosis = (next.failure && exercise.diagnoses?.[next.failure]) ?? next.message
        setStatus(`还没通过：${diagnosis}`)
      }
    },
    [exercise, persist, sticks],
  )

  useEffect(() => {
    if (!awaitingClick) return
    const onClick = (event: Event) => {
      const id = (event as CustomEvent<{ id?: string }>).detail?.id
      if (!id) return
      const next = [...clicksRef.current, id]
      clicksRef.current = next
      setClickCount(next.length)
      if (next.length < requiredClicks) {
        setStatus(`已真实点击 ${next.length}/${requiredClicks} 次，再点击 ${requiredClicks - next.length} 次。`)
        return
      }
      setAwaitingClick(false)
      runJudge(next)
    }
    window.addEventListener(CLICK_EVENT, onClick)
    return () => window.removeEventListener(CLICK_EVENT, onClick)
  }, [awaitingClick, requiredClicks, runJudge])

  function handleSnapshot(next: ProgramBlock[]) {
    if (!hydrated) return
    setSticks(next)
    setSaveState('unsaved')
  }

  function handleRun() {
    clicksRef.current = []
    setClickCount(0)
    if (!exercise.dialogueExpected && !resolved) {
      setStatus('还没通过：这道练习依赖的课堂关卡还没有集成。')
      return
    }
    if (programNeedsClick(sticks)) {
      setCheck(null)
      setFrameIndex(0)
      setAwaitingClick(true)
      setStatus(`请真实点击舞台上的宝箱/按钮 ${requiredClicks} 次，程序才会运行并判定。`)
      return
    }
    runJudge([])
  }

  function handleStop() {
    setAwaitingClick(false)
    clicksRef.current = []
    setClickCount(0)
    setCheck(null)
    setFrameIndex(0)
    setStatus('已停止播放，程序没有改变。')
  }

  function handleReset() {
    setAwaitingClick(false)
    clicksRef.current = []
    setClickCount(0)
    setSticks(exercise.starterBlocks)
    setCheck(null)
    setFrameIndex(0)
    setEditorRevision((value) => value + 1)
    setStatus('已恢复到练习初始状态，没有删除已保存在本机的作品。')
    persist(false, exercise.starterBlocks)
  }

  function setBlockLine(blockIndex: number, line: string) {
    const next = sticks.map((block, index) => (index === blockIndex ? { ...block, line } : block))
    setSticks(next)
    setCheck(null)
    setFrameIndex(0)
    setEditorRevision((value) => value + 1)
    setSaveState('unsaved')
  }

  const lesson = resolved?.lesson
  const playing = !!check && frames.length > 1 && frameIndex < frames.length - 1
  const passed = !!saved?.passed
  const failure = check && !check.passed ? check.failure : null
  const passNow = !!check?.passed && !playing

  const stageState = useMemo<Record<string, number | string | boolean>>(() => {
    if (exercise.dialogueExpected) {
      const visible = dialogueFrames.slice(0, frameIndex + 1)
      const lastSay = [...visible].reverse().find((frame) => frame.kind === 'say')
      return {
        foxX: 0,
        rabbitX: 0,
        speaker: lastSay?.actor ?? '',
        bubble: lastSay?.text ?? '',
        frameIndex,
      }
    }
    if (!lesson) return { frameIndex }
    const frame = storyFrames[frameIndex]
    const state: StoryState = frame?.state ?? emptyStoryState(lesson)
    return storyStageState(lesson, state, frame?.state ? frameIndex : 0, frame?.t ?? 0)
  }, [dialogueFrames, exercise.dialogueExpected, frameIndex, lesson, storyFrames])

  const lineBlocks = sticks
    .map((block, index) => ({ block, index }))
    .filter(({ block }) => LINE_BLOCKS.has(block.type))

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(280px,0.85fr)]" data-testid={`practice-runner-${exercise.kind}`}>
      <section className="kc-panel min-w-0 p-4" aria-label={`${KIND_LABEL[exercise.kind]}练习：${exercise.title}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold tracking-wide text-emerald-800">
              {mode === 'project' ? '单元综合项目' : `课后练习 · ${KIND_LABEL[exercise.kind]}`} · {exercise.minutes[0]}–{exercise.minutes[1]} 分钟
            </p>
            <h2 className="mt-1 text-2xl font-black">{exercise.title}</h2>
          </div>
          <span className={`rounded-full px-3 py-1 text-xs font-bold ${passed ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'}`} data-testid="practice-status">
            {passed ? '本机：已完成' : '本机：继续练习'}
          </span>
        </div>
        <p className="mt-3 leading-7 text-slate-700">{exercise.scenario}</p>
        <p className="mt-2 rounded-2xl bg-amber-50 p-3 font-bold leading-6 text-amber-950" data-testid="practice-goal">目标：{exercise.goal}</p>

        <div className="mt-4 overflow-hidden rounded-3xl border-2 border-emerald-100 bg-[#f8fff2]" data-testid="practice-blockly">
          <BlocklyWorkspace
            key={`${exercise.id}-${editorRevision}`}
            allowedBlocks={exercise.allowedBlocks}
            blocks={sticks}
            onSnapshotChange={handleSnapshot}
            sayLineChoices={exercise.sayChoices ?? resolved?.step.sayChoices ?? []}
            snapStartOnTop
            enableProgramTools
          />
        </div>
        {lineBlocks.length > 0 ? (
          <div className="mt-3 space-y-2" data-testid="practice-say-lines">
            <p className="text-sm font-bold text-slate-700">逐句检查台词 / 字幕（也可以直接点画面里的下拉框）：</p>
            {lineBlocks.map(({ block, index }) => (
              <label key={`${index}-${block.line ?? ''}`} className="flex items-center gap-2 text-sm">
                <span className="w-28 shrink-0 font-bold text-slate-600">第 {index + 1} 块 · {LINE_BLOCK_LABEL[block.type] ?? '台词'}</span>
                <select
                  value={block.line ?? exercise.sayChoices?.[0]?.id ?? ''}
                  onChange={(event) => setBlockLine(index, event.target.value)}
                  className="min-h-11 min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-2"
                  data-testid={`practice-say-line-${index}`}
                >
                  {(exercise.sayChoices ?? []).map((choice) => (
                    <option key={choice.id} value={choice.id}>{choice.text}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        ) : null}
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={handleRun} className="kc-button-3d min-h-11 rounded-full bg-emerald-800 px-5 font-bold text-white" data-testid="practice-run">真实运行</button>
          <button type="button" onClick={handleStop} className="kc-button-3d min-h-11 rounded-full border border-slate-300 bg-white px-4 font-bold text-slate-700" data-testid="practice-stop">停止</button>
          <button type="button" onClick={handleReset} className="kc-button-3d min-h-11 rounded-full border border-slate-300 bg-white px-4 font-bold text-slate-700" data-testid="practice-reset">恢复初始</button>
          <button type="button" onClick={() => persist(!!saved?.passed)} className="kc-button-3d min-h-11 rounded-full border border-emerald-700 bg-white px-4 font-bold text-emerald-800" data-testid="practice-save">保存作品</button>
        </div>
      </section>

      <section className="kc-panel min-w-0 p-4" aria-label="练习舞台与提示">
        <div data-testid="practice-story-stage" data-frame-index={frameIndex} data-frame-total={frames.length} data-playing={playing ? 'true' : 'false'} data-awaiting-click={awaitingClick ? 'true' : 'false'}>
          {exercise.dialogueExpected ? (
            <TurnTakingStageSlot
              lessonId={exercise.sourceLessonId}
              state={{ x: 0, score: 0, running: playing, frames: frameIndex }}
              running={playing}
              stageState={stageState}
            />
          ) : lesson ? (
            <StoryLessonStage
              lessonId={lesson.id}
              state={{ x: Number(stageState.foxX ?? 0), score: 0, running: playing, frames: frameIndex }}
              running={playing}
              stageState={stageState}
            />
          ) : (
            <p className="rounded-2xl bg-slate-100 p-4 text-sm text-slate-600">舞台依赖还没有集成。</p>
          )}
        </div>
        <p className="mt-3 rounded-2xl bg-slate-50 p-3 text-sm font-bold leading-6" role="status" data-testid="practice-run-status" data-failure={failure ?? ''}>
          {status}
        </p>
        {passNow ? <p className="mt-2 rounded-2xl bg-emerald-100 p-3 font-bold text-emerald-900" data-testid="practice-pass">真实运行通过，练习完成（不计入正式课程完成）。</p> : null}
        {awaitingClick ? (
          <p className="mt-2 rounded-2xl bg-sky-50 p-3 text-sm font-bold text-sky-900" data-testid="practice-click-hint">
            等待真实点击舞台上的宝箱/按钮：还需要 {Math.max(0, requiredClicks - clickCount)} 次。
          </p>
        ) : null}

        <div className="mt-4">
          <button
            type="button"
            onClick={() => setHintCount((value) => Math.min(3, value + 1))}
            className="kc-button-3d min-h-11 rounded-full border border-amber-300 bg-amber-50 px-4 font-bold text-amber-950"
            data-testid="practice-hint"
            aria-expanded={hintCount > 0}
          >
            卡住了？看提示 {hintCount > 0 ? `（${hintCount}/3）` : ''}
          </button>
          {hintCount > 0 ? (
            <ol className="mt-2 space-y-2" data-testid="practice-hints">
              {exercise.hints.slice(0, hintCount).map((hint, index) => (
                <li key={hint} className="rounded-2xl bg-white p-3 text-sm leading-6 text-slate-700 shadow-sm">
                  <b>提示 {index + 1}：</b>{hint}
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-2 text-sm text-slate-500">提示默认收起，一次只揭示一层。</p>
          )}
        </div>

        {(mode === 'project' || exercise.kind === 'creative' || exercise.kind === 'advanced') ? (
          <label className="mt-4 block text-sm font-bold text-slate-700">
            作品名（可选）
            <input
              value={workTitle}
              onChange={(event) => { setWorkTitle(event.target.value.slice(0, 40)); setSaveState('unsaved') }}
              placeholder={mode === 'project' ? '例如：森林邮差第二版' : '例如：森林剧场谢幕'}
              className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3"
              data-testid="practice-work-title"
            />
          </label>
        ) : null}
        <p className="mt-2 text-xs text-slate-500" data-testid="practice-save-state" data-state={saveState}>
          {saveState === 'saved' ? '已保存到这台设备，可重新打开继续改。' : saveState === 'unreadable' ? PRACTICE_UNREADABLE_MESSAGE : saveState === 'failed' ? '本机保存失败：浏览器可能禁用了存储。' : '程序有改动，尚未保存。'}
        </p>
        <p className="mt-1 break-all font-mono text-[10px] text-slate-400" data-testid="practice-draft-key">练习草稿键：{practiceDraftKey(owner, exercise.id) ?? '身份未确认，暂不能保存到本机'}</p>
      </section>
    </div>
  )
}
