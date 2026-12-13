'use client'

import dynamic from 'next/dynamic'
import { useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { StudioShell } from '@/features/lessons/studio/studio-shell'
import { PracticeWorkbenchBar, PracticeWorkbenchContext } from './practice-workbench'
import { practiceStudioLesson } from './practice-v3'

import { STORY_SAY_CHOICES } from '@/content/curriculum/g1-u1-story-lessons'
import type { ProgramBlock } from '@/features/lessons/blockly/program-tree'
import { StoryStageSlot } from '@/features/lessons/story/g1-u1-l01-stage'

import { evaluateStoryPractice } from './g1-u1-practice'
import type { StoryPracticeExercise, StoryPracticeFailure } from './practice-model'
import {
  practiceDraftKey,
  PRACTICE_UNREADABLE_MESSAGE,
  readPracticeDraftState,
  savePracticeDraft,
  type PracticeDraft,
} from './practice-storage'

const BlocklyWorkspace = dynamic(
  () => import('@/features/lessons/blockly/blockly-workspace').then((module) => module.BlocklyWorkspace),
  { ssr: false },
)

const KIND_LABEL = { basic: '基础', advanced: '进阶', creative: '创作' } as const

export function StoryPracticeRunner({
  exercise,
  owner,
  onSaved,
}: {
  exercise: StoryPracticeExercise
  owner: string | null
  onSaved: () => void
}) {
  const [hydrated, setHydrated] = useState(false)
  const [sticks, setSticks] = useState<ProgramBlock[]>(exercise.starterBlocks)
  const [saved, setSaved] = useState<PracticeDraft | null>(null)
  const [goalId, setGoalId] = useState(exercise.goals![0].id)
  const [check, setCheck] = useState<ReturnType<typeof evaluateStoryPractice> | null>(null)
  const [frameIndex, setFrameIndex] = useState(0)
  const [hintCount, setHintCount] = useState(0)
  const [status, setStatus] = useState('还没有运行。拼好程序后点“真实运行”。')
  const [saveState, setSaveState] = useState<'unsaved' | 'saved' | 'failed' | 'unreadable'>('unsaved')
  const [workTitle, setWorkTitle] = useState('')
  const [editorRevision, setEditorRevision] = useState(0)

  const frames = check?.result.frames ?? []
  const goal = exercise.goals!.find((item) => item.id === goalId) ?? exercise.goals![0]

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
        if (draft.goalId && exercise.goals!.some((item) => item.id === draft.goalId)) setGoalId(draft.goalId)
        setStatus(draft.passed ? '上次已真实运行通过，程序已恢复。' : '已恢复上次保存的程序，还没有通过。')
        setSaveState('saved')
      }
      setHydrated(true)
    }, 0)
    return () => window.clearTimeout(timer)
  }, [exercise, owner])

  useEffect(() => {
    if (!check) return
    const list = check.result.frames
    if (list.length <= 1) return
    const last = list.length - 1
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
  }, [check])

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
          kind: exercise.kind,
          title: exercise.title,
          blocks: nextBlocks,
          goalId,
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
    [exercise, goalId, onSaved, owner, sticks, workTitle],
  )

  function handleSnapshot(next: ProgramBlock[]) {
    if (!hydrated) return
    setSticks(next)
    setSaveState('unsaved')
  }

  function handleRun() {
    const next = evaluateStoryPractice(exercise, sticks, goalId)
    setFrameIndex(0)
    setCheck(next)
    setHintCount(0)
    if (next.passed) {
      setStatus('通过：程序真的按你的目标跑完了。')
      persist(true, sticks)
    } else {
      const diagnosis = exercise.diagnoses?.[next.failure as StoryPracticeFailure]
        ?? next.result.message
        ?? '还没有达到这个练习的目标。'
      setStatus(`还没通过：${diagnosis}`)
    }
  }

  function handleStop() {
    setCheck(null)
    setFrameIndex(0)
    setStatus('已停止播放，程序没有改变。')
  }

  function handleReset() {
    setSticks(exercise.starterBlocks)
    setCheck(null)
    setFrameIndex(0)
    setEditorRevision((value) => value + 1)
    setStatus('已恢复到练习初始状态，没有删除已保存在本机的作品。')
    persist(false, exercise.starterBlocks)
  }

  function chooseGoal(nextId: string) {
    setGoalId(nextId)
    setCheck(null)
    setFrameIndex(0)
    setStatus('目标已更换。重新拼好的程序要再真实运行一次才算通过。')
    setSaveState('unsaved')
  }

  function setSayLine(blockIndex: number, line: string) {
    const next = sticks.map((block, index) => (index === blockIndex ? { ...block, line } : block))
    setSticks(next)
    setCheck(null)
    setFrameIndex(0)
    setEditorRevision((value) => value + 1)
    setSaveState('unsaved')
  }

  const visible = frames.slice(0, frameIndex + 1)
  const lastSay = [...visible].reverse().find((frame) => frame.kind === 'say')
  const currentFrame = frames[frameIndex]
  const stageState = useMemo<Record<string, number | string | boolean>>(() => ({
    foxX: currentFrame?.foxPosition ?? 0,
    audienceX: currentFrame?.audiencePosition ?? 0,
    speaker: lastSay?.actor ?? '',
    bubble: lastSay?.text ?? '',
    frameIndex,
  }), [currentFrame, frameIndex, lastSay])

  const playing = !!check && frames.length > 1 && frameIndex < frames.length - 1
  const done = !check || frames.length === 0 || !playing
  const passed = !!saved?.passed
  const failure = check && !check.passed ? check.failure : null
  const passNow = !!check?.passed && done
  const workbench = useContext(PracticeWorkbenchContext)

  const panels = (
    <div className={`grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(280px,0.85fr)]${workbench ? ' kc-practice-story-panels' : ''}`} data-testid={`practice-runner-${exercise.kind}`}>
      <section className="kc-panel min-w-0 p-4" aria-label={`${KIND_LABEL[exercise.kind]}练习：${exercise.title}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold tracking-wide text-emerald-800">课后练习 · {KIND_LABEL[exercise.kind]} · {exercise.minutes[0]}–{exercise.minutes[1]} 分钟</p>
            {!workbench && <h2 className="mt-1 text-2xl font-black">{exercise.title}</h2>}
          </div>
          <span className={`rounded-full px-3 py-1 text-xs font-bold ${passed ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'}`} data-testid="practice-status">
            {passed ? '本机：已完成' : '本机：继续练习'}
          </span>
        </div>
        <p className="mt-3 leading-7 text-slate-700">{exercise.scenario}</p>
        <p className="mt-2 rounded-2xl bg-amber-50 p-3 font-bold leading-6 text-amber-950" data-testid="practice-goal">目标：{exercise.goal}</p>
        {exercise.goals!.length > 1 ? (
          <div className="mt-3" data-testid="practice-goal-choices">
            <p className="text-sm font-bold text-slate-700">先选一个版本：</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {exercise.goals!.map((item) => {
                const active = item.id === goalId
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => chooseGoal(item.id)}
                    className={`min-h-11 rounded-full border px-4 text-sm font-bold ${active ? 'border-emerald-700 bg-emerald-700 text-white' : 'border-slate-300 bg-white text-slate-700'}`}
                    data-testid={`practice-goal-${item.id}`}
                  >
                    {item.label}
                  </button>
                )
              })}
            </div>
          </div>
        ) : null}

        <div className="mt-4 overflow-hidden rounded-3xl border-2 border-emerald-100 bg-[#f8fff2]" data-testid="practice-blockly">
          <BlocklyWorkspace
            key={`${exercise.id}-${editorRevision}`}
            allowedBlocks={exercise.allowedBlocks}
            blocks={sticks}
            onSnapshotChange={handleSnapshot}
            sayLineChoices={STORY_SAY_CHOICES}
            snapStartOnTop
            enableProgramTools
          />
        </div>
        {sticks.some((block) => block.type === 'say_line') ? (
          <div className="mt-3 space-y-2" data-testid="practice-say-lines">
            <p className="text-sm font-bold text-slate-700">逐句检查对白（也可以直接点画面里的下拉框）：</p>
            {sticks.map((block, index) => block.type === 'say_line' ? (
              <label key={`${index}-${block.line ?? ''}`} className="flex items-center gap-2 text-sm">
                <span className="w-16 shrink-0 font-bold text-slate-600">第 {index + 1} 块</span>
                <select
                  value={block.line ?? STORY_SAY_CHOICES[0].id}
                  onChange={(event) => setSayLine(index, event.target.value)}
                  className="min-h-11 min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-2"
                  data-testid={`practice-say-line-${index}`}
                >
                  {STORY_SAY_CHOICES.map((choice) => (
                    <option key={choice.id} value={choice.id}>{choice.text}</option>
                  ))}
                </select>
              </label>
            ) : null)}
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
        <div data-testid="practice-story-stage" data-frame-index={frameIndex} data-frame-total={frames.length} data-playing={playing ? 'true' : 'false'}>
          <StoryStageSlot
            lessonId={exercise.sourceLessonId}
            state={{ x: Number(stageState.foxX ?? 0), score: 0, running: playing, frames: frameIndex }}
            running={playing}
            stageState={stageState}
          />
        </div>
        <p className="mt-3 rounded-2xl bg-slate-50 p-3 text-sm font-bold leading-6" role="status" data-testid="practice-run-status" data-failure={failure ?? ''}>
          {status}
        </p>
        {passNow ? <p className="mt-2 rounded-2xl bg-emerald-100 p-3 font-bold text-emerald-900" data-testid="practice-pass">真实运行通过，练习完成（不计入正式课程完成）。</p> : null}
        <p className="mt-2 text-xs text-slate-500" data-testid="practice-goal-active">当前目标：{goal.label}</p>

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

        {(exercise.kind === 'creative' || exercise.kind === 'advanced') ? (
          <label className="mt-4 block text-sm font-bold text-slate-700">
            作品名（可选）
            <input
              value={workTitle}
              onChange={(event) => { setWorkTitle(event.target.value.slice(0, 40)); setSaveState('unsaved') }}
              placeholder="例如：森林剧场谢幕"
              className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3"
              data-testid="practice-work-title"
            />
          </label>
        ) : null}
        <p className="mt-2 text-xs text-slate-500" data-testid="practice-save-state" data-state={saveState}>
          {saveState === 'saved' ? '已保存到这台设备，可重新打开继续改。' : saveState === 'unreadable' ? PRACTICE_UNREADABLE_MESSAGE : saveState === 'failed' ? '本机保存失败：浏览器可能禁用了存储。' : '程序有改动，尚未保存。'}
        </p>
        {!workbench && <p className="mt-1 break-all font-mono text-[10px] text-slate-400">练习草稿键：{practiceDraftKey(owner, exercise.id) ?? '身份未确认，暂不能保存到本机'}</p>}
      </section>
    </div>
  )

  if (!workbench) return panels
  const lesson = practiceStudioLesson(exercise, exercise.lessonId, 'exercise')
  return (
    <StudioShell
      lesson={{ ...lesson, backHref: workbench.backHref }}
      layout="blockly-v3"
      backLabel="回课堂"
      backTestId="practice-classroom-link"
      toolbar={<PracticeWorkbenchBar />}
    >
      {panels}
    </StudioShell>
  )
}
