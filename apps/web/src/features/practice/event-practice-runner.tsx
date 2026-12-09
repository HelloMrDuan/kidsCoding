'use client'

import dynamic from 'next/dynamic'
import { useCallback, useEffect, useMemo, useState } from 'react'

import { toEventScripts, type EventScriptsSpec } from '@/content/curriculum/g0-u2-event-lessons'
import type { ProgramBlock } from '@/features/lessons/blockly/program-tree'
import {
  checkEventGoal,
  type EventActorId,
  type EventScripts,
} from '@/features/lessons/event/event-engine'
import { EventStage, useEventPlayback } from '@/features/lessons/event/event-stage'

import { resolveEventPracticeGoal, type EventPracticeExercise } from './practice-model'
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

function specBlocks(spec: EventScriptsSpec | undefined, id: EventActorId): ProgramBlock[] {
  return toEventScripts({ [id]: spec?.[id] ?? [] })[id] ?? []
}

function initialScripts(exercise: EventPracticeExercise): Record<string, ProgramBlock[]> {
  const out: Record<string, ProgramBlock[]> = {}
  for (const id of exercise.editable) out[id] = specBlocks(exercise.starterScripts, id)
  return out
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
  mode?: 'exercise' | 'project'
}) {
  const [hydrated, setHydrated] = useState(false)
  const [scripts, setScripts] = useState<Record<string, ProgramBlock[]>>(() => initialScripts(exercise))
  const [actor, setActor] = useState<EventActorId>(exercise.editable[0])
  const [saved, setSaved] = useState<PracticeDraft | null>(null)
  const [target, setTarget] = useState<string | undefined>(exercise.choices?.[0]?.target)
  const [check, setCheck] = useState<ReturnType<typeof checkEventGoal> | null>(null)
  const [hintCount, setHintCount] = useState(0)
  const [status, setStatus] = useState('还没有运行。给角色拼好事件和动作，再点“运行检查”。')
  const [saveState, setSaveState] = useState<'unsaved' | 'saved' | 'failed' | 'unreadable'>('unsaved')
  const [workTitle, setWorkTitle] = useState('')
  const [editorRevision, setEditorRevision] = useState(0)

  const goal = useMemo(() => resolveEventPracticeGoal(exercise, target), [exercise, target])
  const { visible, done } = useEventPlayback(check?.run.effects ?? null, 450, exercise.level.parallel)
  const actorName = (id: string) => exercise.level.actors.find((item) => item.id === id)?.name ?? id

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
        if (draft.scripts && Object.keys(draft.scripts).length > 0) setScripts(draft.scripts)
        else if (draft.blocks.length > 0) setScripts({ ...initialScripts(exercise), [exercise.editable[0]]: draft.blocks })
        setWorkTitle(draft.workTitle ?? '')
        setStatus(draft.passed ? '上次已真实运行通过，程序已恢复。' : '已恢复上次保存的程序，还没有通过。')
        setSaveState('saved')
      }
      setHydrated(true)
    }, 0)
    return () => window.clearTimeout(timer)
  }, [exercise, owner])

  const persist = useCallback(
    (passed: boolean, nextScripts = scripts) => {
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
          scripts: nextScripts,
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
    [exercise, mode, onSaved, owner, scripts, workTitle],
  )

  function handleSnapshot(next: ProgramBlock[]) {
    if (!hydrated) return
    setScripts((current) => ({ ...current, [actor]: next }))
    setSaveState('unsaved')
  }

  function allScripts(): EventScripts {
    const out: EventScripts = {}
    for (const [id, blocks] of Object.entries(exercise.starterScripts ?? {})) {
      if (!exercise.editable.includes(id as EventActorId)) {
        out[id as EventActorId] = toEventScripts({ [id as EventActorId]: blocks ?? [] })[id as EventActorId] ?? []
      }
    }
    for (const [id, blocks] of Object.entries(scripts)) {
      out[id as EventActorId] = blocks.map((block) => ({ ...block }))
    }
    return out
  }

  function handleRun() {
    const next = checkEventGoal(exercise.level, allScripts(), goal.expectations, goal.probes)
    setCheck(next)
    setHintCount(0)
    if (next.passed) {
      setStatus('通过：舞台上的角色真的按你的程序动了。')
      persist(true)
    } else {
      const failure = next.failure ?? 'nothing_happened'
      const who = next.actor ? `（看看${actorName(next.actor)}的积木）` : ''
      setStatus(`还没通过：${exercise.diagnoses?.[failure] ?? defaultDiagnosis(failure)}${who}`)
    }
  }

  function handleReset() {
    const fresh = initialScripts(exercise)
    setScripts(fresh)
    setCheck(null)
    setEditorRevision((value) => value + 1)
    setStatus('已恢复到练习初始状态，没有删除已保存在本机的作品。')
    persist(false, fresh)
  }

  function chooseTarget(next: string) {
    setTarget(next)
    setCheck(null)
    setStatus('目标角色已更换。重新运行一次才算通过。')
    setSaveState('unsaved')
  }

  const passed = !!saved?.passed
  const failure = check && !check.passed ? check.failure ?? 'nothing_happened' : null
  const passNow = !!check?.passed && done
  const starter = specBlocks(exercise.starterScripts, actor)

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(280px,0.85fr)]" data-testid={`practice-runner-${exercise.kind}`}>
      <section className="kc-panel min-w-0 p-4" aria-label={`${KIND_LABEL[exercise.kind]}练习：${exercise.title}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold tracking-wide text-emerald-800">课后练习 · {KIND_LABEL[exercise.kind]} · {exercise.minutes[0]}–{exercise.minutes[1]} 分钟</p>
            <h2 className="mt-1 text-2xl font-black">{exercise.title}</h2>
          </div>
          <span className={`rounded-full px-3 py-1 text-xs font-bold ${passed ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'}`} data-testid="practice-status">
            {passed ? '本机：已完成' : '本机：继续练习'}
          </span>
        </div>
        <p className="mt-3 leading-7 text-slate-700">{exercise.scenario}</p>
        <p className="mt-2 rounded-2xl bg-amber-50 p-3 font-bold leading-6 text-amber-950" data-testid="practice-goal">目标：{exercise.goal}</p>
        {exercise.choices ? (
          <div className="mt-3" data-testid="practice-goal-choices">
            <p className="text-sm font-bold text-slate-700">先选一位角色：</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {exercise.choices.map((choice) => {
                const active = target === choice.target
                return (
                  <button
                    key={choice.target}
                    type="button"
                    aria-pressed={active}
                    onClick={() => chooseTarget(choice.target)}
                    className={`min-h-11 rounded-full border px-4 text-sm font-bold ${active ? 'border-emerald-700 bg-emerald-700 text-white' : 'border-slate-300 bg-white text-slate-700'}`}
                  >
                    {choice.label}
                  </button>
                )
              })}
            </div>
          </div>
        ) : null}

        <div className="mt-4" data-testid="practice-actor-tabs">
          <p className="text-sm font-bold text-slate-700">现在是哪位角色的积木？</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {exercise.editable.map((id) => {
              const active = actor === id
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setActor(id)}
                  className={`min-h-11 rounded-full border px-4 text-sm font-bold ${active ? 'border-emerald-700 bg-emerald-50 text-emerald-900' : 'border-slate-300 bg-white text-slate-700'}`}
                  data-testid={`practice-actor-${id}`}
                >
                  {actorName(id)}
                </button>
              )
            })}
          </div>
        </div>
        <div className="mt-3 overflow-hidden rounded-3xl border-2 border-emerald-100 bg-[#f8fff2]" data-testid="practice-blockly">
          <BlocklyWorkspace
            key={`${exercise.id}-${actor}-${editorRevision}`}
            allowedBlocks={exercise.allowedBlocks}
            blocks={scripts[actor] ?? starter}
            onSnapshotChange={handleSnapshot}
            snapStartOnTop
            enableProgramTools
          />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={handleRun} className="kc-button-3d min-h-11 rounded-full bg-emerald-800 px-5 font-bold text-white" data-testid="practice-run">运行检查</button>
          <button type="button" onClick={() => { setCheck(null); setStatus('已停止播放，程序没有改变。') }} className="kc-button-3d min-h-11 rounded-full border border-slate-300 bg-white px-4 font-bold text-slate-700" data-testid="practice-stop">停止</button>
          <button type="button" onClick={handleReset} className="kc-button-3d min-h-11 rounded-full border border-slate-300 bg-white px-4 font-bold text-slate-700" data-testid="practice-reset">恢复初始</button>
          <button type="button" onClick={() => persist(!!saved?.passed)} className="kc-button-3d min-h-11 rounded-full border border-emerald-700 bg-white px-4 font-bold text-emerald-800" data-testid="practice-save">保存作品</button>
        </div>
      </section>

      <section className="kc-panel min-w-0 p-4" aria-label="练习舞台与提示">
        <EventStage level={exercise.level} effects={visible} label={`${exercise.title}练习舞台`} />
        <p className="mt-3 rounded-2xl bg-slate-50 p-3 text-sm font-bold leading-6" role="status" data-testid="practice-run-status" data-failure={failure ?? ''}>
          {status}
        </p>
        {passNow ? <p className="mt-2 rounded-2xl bg-emerald-100 p-3 font-bold text-emerald-900" data-testid="practice-pass">真实运行通过，练习完成（不计入正式课程完成）。</p> : null}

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
              placeholder="例如：森林小剧场"
              className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3"
              data-testid="practice-work-title"
            />
          </label>
        ) : null}
        <p className="mt-2 text-xs text-slate-500" data-testid="practice-save-state" data-state={saveState}>
          {saveState === 'saved' ? '已保存到这台设备，可重新打开继续改。' : saveState === 'unreadable' ? PRACTICE_UNREADABLE_MESSAGE : saveState === 'failed' ? '本机保存失败：浏览器可能禁用了存储。' : '程序有改动，尚未保存。'}
        </p>
        <p className="mt-1 break-all font-mono text-[10px] text-slate-400">练习草稿键：{practiceDraftKey(owner, exercise.id) ?? '身份未确认，暂不能保存到本机'}</p>
      </section>
    </div>
  )
}

function defaultDiagnosis(failure: string): string {
  const labels: Record<string, string> = {
    no_hat: '这段积木上面没有事件，它不知道什么时候开始。',
    hat_not_on_top: '事件积木要放在最上面，下面的积木才会跟着运行。',
    disconnected: '有一块积木掉队了，没接在事件下面，它不会运行。',
    cannot_do: '这个角色做不了这块积木的动作。',
    too_early: '还没触发，角色就先动了：检查事件选得对不对。',
    nothing_happened: '触发了，可是什么都没发生：看看事件和角色有没有拼对。',
    wrong_actor: '动的不是目标角色：看看积木拼在了谁的名下。',
    wrong_order: '动作顺序反了：按目标一步一步检查。',
    missing_effect: '还少一个动作：再看看目标要求。',
    extra_effect: '多了不该有的动作：别的角色应该保持不动。',
    wrong_trigger: '点了别的角色也有反应：积木拼错角色了。',
    empty_repeat: '“重复”积木里面是空的，放进行动再运行。',
    out_of_sync: '有角色没跟上同一拍：看看重复次数和动作顺序。',
    left_glowing: '表演结束了，灯还亮着：最后要记得关灯。',
    loop: '铃铛一直响个不停：铃铛事件里不要再摇铃。',
  }
  return labels[failure] ?? '舞台和目标不一样，再对照目标检查一次。'
}
