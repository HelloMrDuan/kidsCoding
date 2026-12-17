/**
 * RELEASE-105 G1 configurable story editor slot.
 *
 * One slot for every new G1 story lesson: the selected lesson supplies steps,
 * allowed blocks, starter programs and preset lines. Drafts flow through
 * onChange to the shell's save/restore; run/judgment flow through the shell's
 * SlotRunAdapter. No per-lesson classroom copy and no preset answer playback.
 */
'use client'

import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useCallback, useContext, useEffect, useRef, useState } from 'react'

import { getKidsBlockLabel } from '@/features/lessons/blockly/block-labels'
import type { ProgramBlock } from '@/features/lessons/blockly/program-tree'
import { ReadAloudButton } from '@/features/lessons/voice/read-aloud'
import { BlocklyStudioMission, BlocklyStudioSteps } from '@/features/lessons/workspace/blockly-studio-layout'
import { PracticeHintCoachCard, PracticeHintCoachContext } from '@/features/lessons/workspace/practice-hint-coach'
import { LessonDraftOwnerContext } from '@/features/lessons/lesson-draft-boundary'
import { hasRecordedCompletion, recordCourseCompletion } from '@/features/progress/course-completion'
import type { EditorSlotProps, JudgmentResult } from '@/features/lessons/workspace/workspace-slots'

import { coerceStoryDraft, emptyStoryDraft, programForStep, type StoryDraft } from './story-draft'
import { STORY_FIELD_SPECS, storyFieldValue } from './story-field-specs'
import { useStoryLesson } from './story-lesson-context'
import { storyCompletionText, type StoryStep } from './story-model'
import { listStoryLessons } from './story-registry'

const BlocklyWorkspace = dynamic(
  () => import('@/features/lessons/blockly/blockly-workspace').then((module) => module.BlocklyWorkspace),
  { ssr: false },
)

function lineLabel(choiceId: string | undefined, step: StoryStep) {
  return step.sayChoices.find((choice) => choice.id === choiceId)?.text ?? '未选台词'
}

/** Blocks whose LINE dropdown picks a preset line for this level. */
const LINE_BLOCKS = new Set(['say_line', 'story_subtitle', 'story_narrate', 'story_announce'])

type TuneStep = { key: 'root' | 'body' | 'elseBody' | 'bodyB'; index: number }
type TunePath = TuneStep[]
type TuneEntry = { block: ProgramBlock; path: TunePath }

/**
 * RELEASE-105 G1-U2: the program list must reach inside “同时开始” lanes and
 * if/else mouths, otherwise a child cannot retune the speed of one racer.
 */
/** OPS-078: exported so the tuner count (nested blocks included) is unit-testable. */
export function flattenProgram(blocks: ProgramBlock[]): TuneEntry[] {
  const entries: TuneEntry[] = []
  const visit = (list: ProgramBlock[], prefix: TunePath, key: TuneStep['key']) => {
    list.forEach((block, index) => {
      const path = [...prefix, { key, index }]
      entries.push({ block, path })
      if (block.body?.length) visit(block.body, path, 'body')
      if (block.elseBody?.length) visit(block.elseBody, path, 'elseBody')
      if (block.bodyB?.length) visit(block.bodyB, path, 'bodyB')
    })
  }
  visit(blocks, [], 'root')
  return entries
}

/** The sibling list that holds the block named by `path`. */
function listAt(blocks: ProgramBlock[], path: TunePath): ProgramBlock[] {
  let list = blocks
  for (let i = 0; i < path.length - 1; i += 1) {
    const block = list[path[i].index]
    const childKey = path[i + 1].key
    if (childKey === 'root') break
    list = (block?.[childKey] as ProgramBlock[] | undefined) ?? []
  }
  return list
}

/** Immutably replace the sibling list named by `path` and return the program. */
function replaceListAt(blocks: ProgramBlock[], path: TunePath, next: ProgramBlock[]): ProgramBlock[] {
  const update = (list: ProgramBlock[], depth: number): ProgramBlock[] => {
    if (depth === path.length - 1) return next
    const childKey = path[depth + 1].key
    if (childKey === 'root') return next
    const childIndex = path[depth].index
    return list.map((block, index) =>
      index === childIndex
        ? { ...block, [childKey]: update((block[childKey] as ProgramBlock[] | undefined) ?? [], depth + 1) }
        : block)
  }
  return update(blocks, 0)
}

type StoryLessonEditorProps = EditorSlotProps & {
  /**
   * V3 golden classroom (OPS-085): the task card portals into the mission
   * panel, the step pills into the step bar, and Blockly renders the docked
   * palette. Without it the classic all-inline slot renders unchanged.
   */
  v3?: boolean
  onRunRequest?: () => void
}

export function StoryLessonEditorSlot({
  lessonId,
  initial,
  onChange,
  editable,
  shell,
  onJudgment,
  v3 = false,
  onRunRequest,
}: StoryLessonEditorProps) {
  const lesson = useStoryLesson(lessonId)
  const isPractice = useContext(PracticeHintCoachContext) !== null
  const draftOwner = useContext(LessonDraftOwnerContext)
  const [draft, setDraft] = useState<StoryDraft | null>(() => {
    if (!lesson) return null
    return coerceStoryDraft(initial, lesson) ?? emptyStoryDraft(lesson)
  })
  const draftRef = useRef(draft)
  draftRef.current = draft
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange
  const onJudgmentRef = useRef(onJudgment)
  onJudgmentRef.current = onJudgment
  const [notice, setNotice] = useState<string | null>(null)
  const appliedRef = useRef<JudgmentResult | null>(null)
  // Retuning a dropdown/order from the program list must rebuild the canvas so
  // Blockly shows exactly what will run. The revision key does only that.
  const [tuneRevision, setTuneRevision] = useState(0)

  const persist = useCallback((next: StoryDraft) => {
    draftRef.current = next
    setDraft(next)
    onChangeRef.current(next)
  }, [])

  const step = draft && lesson ? lesson.steps[Math.min(draft.stepIndex, lesson.steps.length - 1)] : null
  const blocks: ProgramBlock[] = draft && step ? programForStep(draft, step) : []
  const tuneEntries = flattenProgram(blocks)
  const judgment = shell?.judgment ?? null
  const running = shell?.running ?? false
  const passedHere = Boolean(draft && step && draft.passed.includes(step.id))
  const observedHere = Boolean(draft && step && (!step.kind.startsWith('error') || draft.observed.includes(step.id)))

  useEffect(() => {
    const current = draftRef.current
    if (!current || !lesson) return
    const raw = initial as { lessonId?: unknown } | null
    if (raw && typeof raw === 'object' && raw.lessonId !== undefined && raw.lessonId !== lesson.id) {
      const fallback = emptyStoryDraft(lesson)
      persist(fallback)
      setNotice('导入文件属于其他课节，已拒绝，原作品未变。')
    }
    // Initial is only supplied on mount/reset by the shell.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // OPS-085: the run adapter's pre-run stage must use the restored level's
  // own start scene (a refresh can restore a later level, e.g. the snow
  // practice). Sync once per mounted slot after the shell is available.
  const syncedStepLessonRef = useRef<string | null>(null)
  useEffect(() => {
    if (!shell || !lesson) return
    if (syncedStepLessonRef.current === lesson.id) return
    syncedStepLessonRef.current = lesson.id
    shell.syncStep?.(draftRef.current?.stepIndex ?? 0)
  }, [shell, lesson])

  /** A real run judgment arrived: record what happened on this step. */
  useEffect(() => {
    if (!judgment || !lesson) return
    const current = draftRef.current
    if (!current) return
    if (appliedRef.current === judgment) return
    appliedRef.current = judgment
    const stepNow = lesson.steps[current.stepIndex]
    if (!stepNow) return
    const wasObserved = current.observed.includes(stepNow.id)
    const isError = stepNow.kind === 'error'
    const next: StoryDraft = {
      ...current,
      observed: isError && !wasObserved ? [...current.observed, stepNow.id] : current.observed,
      passed:
        judgment.passed && (!isError || wasObserved) && !current.passed.includes(stepNow.id)
          ? [...current.passed, stepNow.id]
          : current.passed,
      mistakes: (() => {
        if (judgment.passed) return current.mistakes
        const failure = judgment.layers.find((layer) => !layer.passed)?.id ?? 'goal'
        return current.mistakes.includes(failure) ? current.mistakes : [...current.mistakes, failure]
      })(),
    }
    if (isError && !wasObserved && judgment.passed) {
      setNotice('程序成功了！不过这是错误实验：先看清原来的错误，再用这套正确顺序完成这一关。')
    }
    if (next !== current) {
      persist(next)
      // Prevent the shell's edit-invalidates-judgment rule from hiding the
      // result that just arrived (same OPS-025 pattern as L01).
      onJudgmentRef.current?.(judgment)
    }
  }, [judgment, lesson, persist])

  function goToStep(index: number) {
    const current = draftRef.current
    if (!current || !lesson) return
    const nextIndex = Math.max(0, Math.min(lesson.steps.length - 1, index))
    setNotice(null)
    appliedRef.current = null
    // OPS-078: clear the previous step's leftover bubbles and run state
    // before the new step renders; the shell's own reset does the same
    // steps as its manual “重来” button. OPS-085: report the new level
    // first so a level with its own start scene resets to that scene.
    shell?.syncStep?.(nextIndex)
    shell?.resetStage?.()
    persist({ ...current, stepIndex: nextIndex, finished: false })
  }

  function handleSnapshot(next: ProgramBlock[]) {
    const current = draftRef.current
    if (!current || !lesson) return
    const stepNow = lesson.steps[current.stepIndex]
    if (!stepNow) return
    // OPS-078: entering a step must not flip the save state to “未保存”.
    // When the step has no saved program yet and the snapshot is exactly
    // its starter, there is nothing to persist — the workspace just
    // rebuilt the starter, the child changed nothing.
    if (
      current.programs[stepNow.id] === undefined &&
      JSON.stringify(next) === JSON.stringify(stepNow.starterBlocks)
    ) {
      return
    }
    if (JSON.stringify(current.programs[stepNow.id] ?? null) === JSON.stringify(next)) return
    persist({
      ...current,
      programs: { ...current.programs, [stepNow.id]: next },
      passed: current.passed.filter((id) => id !== stepNow.id),
    })
  }

  function restoreStarter() {
    const current = draftRef.current
    if (!current || !step) return
    setNotice(null)
    persist({ ...current, programs: { ...current.programs, [step.id]: step.starterBlocks } })
    setTuneRevision((value) => value + 1)
  }

  /** Replace the current step's program with `next` (explicit, not a starter fallback). */
  function persistProgram(next: ProgramBlock[]) {
    const current = draftRef.current
    if (!current || !step) return
    persist({
      ...current,
      programs: { ...current.programs, [step.id]: next },
      passed: current.passed.filter((id) => id !== step.id),
    })
    setTuneRevision((value) => value + 1)
  }

  function tuneField(entry: TuneEntry, name: string, value: string) {
    const list = listAt(blocks, entry.path)
    const target = entry.path[entry.path.length - 1].index
    const next = list.map((block, i) =>
      i === target ? { ...block, fields: { ...(block.fields ?? {}), [name]: value } } : block)
    persistProgram(replaceListAt(blocks, entry.path, next))
  }

  function tuneLine(entry: TuneEntry, line: string) {
    const list = listAt(blocks, entry.path)
    const target = entry.path[entry.path.length - 1].index
    const next = list.map((block, i) => (i === target ? { ...block, line } : block))
    persistProgram(replaceListAt(blocks, entry.path, next))
  }

  function moveBlock(entry: TuneEntry, delta: number) {
    const list = listAt(blocks, entry.path)
    const from = entry.path[entry.path.length - 1].index
    const to = from + delta
    if (to < 0 || to >= list.length) return
    const next = [...list]
    const [item] = next.splice(from, 1)
    next.splice(to, 0, item)
    persistProgram(replaceListAt(blocks, entry.path, next))
  }

  function complete() {
    const current = draftRef.current
    if (!current || !lesson || !step) return
    if (step.kind === 'review') {
      const choice = current.reflection ? step.reflection?.options[current.reflection] : undefined
      if (!choice?.correct) {
        setNotice('先选一个能解释程序为什么成功的答案。')
        return
      }
      const passed = current.passed.includes(step.id) ? current.passed : [...current.passed, step.id]
      persist({ ...current, passed, finished: true, everFinished: true })
      // OPS-082 P1-01: 正式课堂真实完成登记统一进度（练习 id 非开放
      // 范围，recordCourseCompletion 拒绝，不计正式完成）。
      recordCourseCompletion(draftOwner, lesson.id)
      setNotice(null)
      return
    }
    if (step.kind === 'error' && !observedHere) {
      setNotice('这是错误实验：先按原样运行一次，看清楚错在哪，再修好它。')
      return
    }
    if (!passedHere) {
      setNotice('先点“运行这一关”，让程序在舞台上真的达到目标。')
      return
    }
    if (current.stepIndex < lesson.steps.length - 1) {
      goToStep(current.stepIndex + 1)
      return
    }
    persist({ ...current, finished: true, everFinished: true })
    recordCourseCompletion(draftOwner, lesson.id)
  }

  if (!lesson) return null
  if (!draft || !step) {
    return <div data-testid="story-lesson-slot-readonly">本课暂无可编辑内容。</div>
  }
  if (!editable) {
    return (
      <div data-testid="story-lesson-slot-readonly">
        <p>只读预览：{lesson.title}，共 {lesson.steps.length} 关。</p>
        <p>当前第 {draft.stepIndex + 1} 关：{step.title}</p>
      </div>
    )
  }

  const stepPills = (
    <div
      data-testid={v3 ? 'story-step-nav' : undefined}
      role="group"
      aria-label="课程关卡"
      className={v3 ? 'kc-v3-stepbar-pills' : undefined}
      style={v3 ? undefined : { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}
    >
      {lesson.steps.map((item, index) => {
        const complete = draft.passed.includes(item.id) && index !== draft.stepIndex
        const shortTitle = item.title.split(/[：:]/)[0]?.trim() || item.title
        return (
          <button
            key={item.id}
            type="button"
            data-testid={`story-step-${item.id}`}
            aria-pressed={v3 ? undefined : index === draft.stepIndex}
            aria-current={v3 && index === draft.stepIndex ? 'step' : undefined}
            aria-label={v3 ? `第 ${index + 1} 关：${item.title}` : undefined}
            title={v3 ? item.title : undefined}
            className={v3
              ? `kc-v3-step-pill${complete ? ' is-complete' : index === draft.stepIndex ? ' is-active' : ''}`
              : undefined}
            onClick={() => goToStep(index)}
            style={v3 ? undefined : {
              border: index === draft.stepIndex ? '2px solid #3f7bd9' : '1px solid #c7d3e3',
              background: draft.passed.includes(item.id) ? '#e7f7ec' : '#fff',
              borderRadius: 999,
              padding: '5px 11px',
              fontSize: 13,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            {v3 ? (
              <>
                <span className="kc-v3-step-dot" aria-hidden="true">{complete ? '✓' : index + 1}</span>
                <span className="kc-v3-step-label">{shortTitle}</span>
              </>
            ) : (
              <>{index + 1}. {item.title}{draft.passed.includes(item.id) ? ' ✓' : ''}</>
            )}
          </button>
        )
      })}
    </div>
  )

  const completeButton = (
    <button
      type="button"
      data-testid="story-complete-step"
      onClick={complete}
    >
      {draft.stepIndex === lesson.steps.length - 1 ? '完成本课' : '完成这一关'}
    </button>
  )

  const taskCardBody = (
    <>
      <p style={{ margin: 0, fontWeight: 800 }}>{step.title}</p>
      <p style={{ margin: '4px 0' }}>{step.instruction}</p>
      <ReadAloudButton
        text={step.instruction}
        testId="story-read-task"
        audioKey={`${lesson.id}/${step.id}/task`}
        label="听任务"
      />
      <p style={{ margin: 0, color: '#31527a' }}>关卡目标：{step.goalText}</p>
    </>
  )

  const taskCard = (
    <section
      data-testid="story-task-card"
      className={v3 ? 'kc-v3-task' : undefined}
      style={v3 ? undefined : { background: '#f4f8ff', border: '1px solid #d6e2f2', borderRadius: 12, padding: '10px 12px', marginBottom: 10 }}
    >
      {v3 ? (
        <>
          <p data-testid="story-step-progress" className="kc-v3-step-index">
            第 {draft.stepIndex + 1} / {lesson.steps.length} 关{passedHere ? ' ✓' : ''}
          </p>
          <div className="kc-v3-task-copy">
            <h3>{step.title}</h3>
            <p>{step.instruction}</p>
            <ReadAloudButton
              text={step.instruction}
              testId="story-read-task"
              audioKey={`${lesson.id}/${step.id}/task`}
              label="听任务"
            />
            {step.goalText !== step.instruction && <p>关卡目标：{step.goalText}</p>}
          </div>
          <PracticeHintCoachCard />
          {completeButton}
        </>
      ) : (
        taskCardBody
      )}
    </section>
  )

  const tuner = (
    <details data-testid="story-block-tuner" style={{ marginTop: 12 }}>
      <summary data-testid="story-tuner-toggle" style={{ cursor: 'pointer', fontWeight: 700 }}>
        {/* OPS-078: count the tuner rows (flattened, nested blocks included),
            not the top-level blocks — “（3 块）” for a 7-block program lied. */}
        调整积木顺序和选项（{tuneEntries.length} 块）
      </summary>
      {blocks.length === 0 ? (
        <p style={{ color: '#5b6b82' }}>画布还是空的，先用上面的积木按钮添加。</p>
      ) : (
        <ol data-testid="story-tuner-list" style={{ paddingLeft: 20 }}>
          {tuneEntries.map((entry, index) => {
            const specs = STORY_FIELD_SPECS[entry.block.type] ?? []
            const siblings = listAt(blocks, entry.path)
            const position = entry.path[entry.path.length - 1].index
            const line = entry.block.line
              ? step.sayChoices.find((choice) => choice.id === entry.block.line)?.text
              : undefined
            return (
              <li key={`${entry.block.type}-${index}`} data-testid={`story-tuner-block-${index}`} style={{ margin: '8px 0' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                  <b>{index + 1}. {getKidsBlockLabel(entry.block.type)}</b>
                  {line ? <span style={{ color: '#31527a' }}>：{line}</span> : null}
                  <button type="button" data-testid={`story-tuner-up-${index}`} disabled={position === 0}
                    onClick={() => moveBlock(entry, -1)} aria-label={`上移第 ${index + 1} 块`}>↑</button>
                  <button type="button" data-testid={`story-tuner-down-${index}`} disabled={position === siblings.length - 1}
                    onClick={() => moveBlock(entry, 1)} aria-label={`下移第 ${index + 1} 块`}>↓</button>
                </div>
                {LINE_BLOCKS.has(entry.block.type) && step.sayChoices.length > 0 ? (
                  <label style={{ display: 'inline-flex', gap: 4, alignItems: 'center', margin: '4px 12px 0 0' }}>
                    台词
                    <select
                      data-testid={`story-tuner-${index}-LINE`}
                      value={entry.block.line ?? step.sayChoices[0].id}
                      onChange={(event) => tuneLine(entry, event.target.value)}
                    >
                      {step.sayChoices.map((choice) => (
                        <option key={choice.id} value={choice.id}>{choice.text}</option>
                      ))}
                    </select>
                  </label>
                ) : null}
                {specs.map((spec) => (
                  <label key={spec.name} style={{ display: 'inline-flex', gap: 4, alignItems: 'center', margin: '4px 12px 0 0' }}>
                    {spec.label}
                    <select
                      data-testid={`story-tuner-${index}-${spec.name}`}
                      value={storyFieldValue(entry.block.type, entry.block.fields, spec)}
                      onChange={(event) => tuneField(entry, spec.name, event.target.value)}
                    >
                      {spec.options.map((option) => (
                        <option key={option.value} value={option.value}>{option.label}</option>
                      ))}
                    </select>
                  </label>
                ))}
              </li>
            )
          })}
        </ol>
      )}
    </details>
  )

  const reflection = step.kind === 'review' ? (
    <fieldset data-testid="story-reflection" style={{ marginTop: 12, border: '1px solid #d6e2f2', borderRadius: 12, padding: 10 }}>
      <legend style={{ fontWeight: 800 }}>{step.reflection?.question ?? '想一想'}</legend>
      {step.reflection && (
        <ReadAloudButton
          text={step.reflection.question}
          testId="story-read-reflection"
          label="听问题"
          speaker="xiaoyi"
          audioKey={`${lesson.id}/${step.id}/question`}
          className="kc-read-aloud-sm"
        />
      )}
      {Object.entries(step.reflection?.options ?? {}).map(([key, option]) => (
        <label key={key} style={{ display: 'block', margin: '6px 0' }}>
          <input
            type="radio"
            name="story-reflection"
            value={key}
            checked={draft.reflection === key}
            onChange={() => {
              const current = draftRef.current
              if (current) persist({ ...current, reflection: key })
            }}
          />{' '}
          {option.text}
        </label>
      ))}
      {/* OPS-078: choosing an answer must say right/wrong at once — the
          old UI only gated “完成这一关” on the right answer and never
          told the child which pick was wrong. */}
      {draft.reflection ? (
        <p
          data-testid="story-reflection-result"
          data-correct={String(step.reflection?.options[draft.reflection]?.correct ?? false)}
          style={{ fontWeight: 700 }}
        >
          {step.reflection?.options[draft.reflection]?.correct ? '✅ 答对了！' : '❌ 还不对，再想想。'}
        </p>
      ) : null}
    </fieldset>
  ) : null

  const guideContent = (
    <>
      {!isPractice && (
        <ol>
          {step.hints.map((hint, index) => (
            <li key={index}>
              {hint}
              <ReadAloudButton
                text={hint}
                testId={`story-read-hint-${index + 1}`}
                label={`听第 ${index + 1} 层提示`}
                speaker="xiaoxiao"
                audioKey={`${lesson.id}/${step.id}/hint-${index + 1}`}
                className="kc-read-aloud-sm"
              />
            </li>
          ))}
        </ol>
      )}
      <ul>
        {step.allowedBlocks.map((type) => (
          <li key={type}>{getKidsBlockLabel(type)}</li>
        ))}
      </ul>
      {blocks.length > 0 ? (
        <ol data-testid="story-program-list">
          {blocks.map((block, index) => (
            <li key={index}>
              {getKidsBlockLabel(block.type)}
              {block.line ? `：${lineLabel(block.line, step)}` : ''}
            </li>
          ))}
        </ol>
      ) : (
        <p data-testid="story-program-empty">画布还是空的，从积木栏拖入或点选积木开始搭建。</p>
      )}
    </>
  )

  const completion = storyCompletionText(lesson)
  // 完成态必须在中栏画布上方直接可见：旧实现把完成文案追加在编辑区
  // 底部（指引折叠区之后），孩子完成时中栏看不到反馈、也没有后续操作。
  // 再玩走既有 goToStep（清 finished、重置舞台），下一课按注册表顺序
  // 直达课程详情；练习注入的合成课不在注册表里，不给下一课/课程介绍。
  const registered = listStoryLessons()
  const registeredIndex = registered.findIndex((entry) => entry.id === lesson.id)
  const nextLesson = !isPractice && registeredIndex >= 0 ? registered[registeredIndex + 1] : undefined
  const finishedPanel = draft.finished || draft.everFinished || hasRecordedCompletion(draftOwner, lesson.id) ? (
    <section
      data-testid="story-finished-panel"
      style={{
        flex: 'none',
        background: '#e7f7ec',
        border: '1px solid #b7e2c4',
        borderRadius: 12,
        padding: '12px 14px',
        marginBottom: 10,
      }}
    >
      <p data-testid="story-finished" style={{ margin: 0, fontWeight: 800, color: '#1f7a3d' }}>{completion}</p>
      <p style={{ margin: '4px 0 0', color: '#31527a' }}>
        你的程序还留在下面的画布上，可以再运行看看，也可以选一条路继续。
      </p>
      {!isPractice && (
        <ReadAloudButton
          text={completion}
          testId="story-read-completion"
          label="听完成回顾"
          speaker="xiaoyi"
          audioKey={`${lesson.id}/completion`}
          className="kc-read-aloud-sm"
        />
      )}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10, alignItems: 'center' }}>
        <button type="button" data-testid="story-replay-lesson" onClick={() => goToStep(0)}>
          从第一关再玩
        </button>
        <button type="button" data-testid="story-replay-step" onClick={() => goToStep(draft.stepIndex)}>
          再玩这一关
        </button>
        {nextLesson ? (
          <Link data-testid="story-next-lesson" className="kc-action-surface kc-btn-dark" href={`/learn/catalog/${nextLesson.id}`}>
            下一课：{nextLesson.title} →
          </Link>
        ) : null}
        {!isPractice && (
          <Link data-testid="story-back-to-catalog" className="kc-action-surface kc-btn-outline" href={`/learn/catalog/${lesson.id}`}>
            回到课程介绍
          </Link>
        )}
      </div>
    </section>
  ) : null

  return (
    <div
      data-testid="story-lesson-slot"
      data-lesson={lesson.id}
      data-step={step.id}
      data-step-index={draft.stepIndex}
      className={v3 ? 'kc-v3-slot-editor kc-v3-slot-editor--guide' : undefined}
      style={v3 ? { height: '100%', overflowY: 'auto' } : undefined}
    >
      {v3 ? (
        <>
          <BlocklyStudioMission>{taskCard}</BlocklyStudioMission>
          <BlocklyStudioSteps>
            {stepPills}
            <span className="kc-v3-step-note">
              第 {draft.stepIndex + 1} / {lesson.steps.length} 关 · {step.title}
            </span>
          </BlocklyStudioSteps>
        </>
      ) : (
        <>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginBottom: 10 }}>
            <strong>{lesson.title}</strong>
            <span style={{ color: '#5b6b82' }}>第 {draft.stepIndex + 1} / {lesson.steps.length} 关</span>
          </div>
          {stepPills}
          {taskCard}
        </>
      )}

      {finishedPanel}

      <BlocklyWorkspace
        key={`${step.id}:${tuneRevision}`}
        allowedBlocks={step.allowedBlocks}
        blocks={blocks}
        layoutMode={v3 ? 'legacy' : 'golden'}
        docked={v3 ? { stepKey: step.id, preferredBlock: step.allowedBlocks.find((type) => type !== 'when_start') } : undefined}
        enableProgramTools
        snapStartOnTop
        sayLineChoices={step.sayChoices}
        onSnapshotChange={handleSnapshot}
      />

      {v3 ? (
        <>
          <div className="kc-v3-run-row">
            <button
              type="button"
              data-testid="story-run-current"
              data-running={running ? 'true' : 'false'}
              aria-pressed={running}
              className="kc-v3-run-primary"
              onClick={() => (running ? shell?.stop() : (onRunRequest ?? shell?.run)?.())}
              disabled={!shell}
            >
              <span aria-hidden="true">{running ? '■' : '▶'}</span>
              {running ? '停止' : '运行'}
            </button>
            <button
              type="button"
              data-testid="story-restore-starter"
              className="kc-v3-run-secondary"
              onClick={restoreStarter}
            >
              恢复初始程序
            </button>
          </div>
          {notice ? <p data-testid="story-slot-notice" style={{ color: '#a15c00', fontWeight: 700 }}>{notice}</p> : null}
          <details className="kc-v3-editor-details" data-testid="story-editor-details">
            <summary>本关指引、积木顺序与调整</summary>
            {tuner}
            {reflection}
            <div data-testid="story-step-guide" style={{ marginTop: 12 }}>{guideContent}</div>
          </details>
        </>
      ) : (
        <>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
            <button type="button" data-testid="story-run-current" onClick={() => shell?.run()} disabled={shell?.running}>
              {shell?.running ? '运行中…' : '运行这一关'}
            </button>
            <button type="button" data-testid="story-stop-current" onClick={() => shell?.stop()} disabled={!shell?.running}>
              停止
            </button>
            <button type="button" data-testid="story-restore-starter" onClick={restoreStarter}>
              恢复初始程序
            </button>
            {completeButton}
          </div>

          {notice ? <p data-testid="story-slot-notice" style={{ color: '#a15c00', fontWeight: 700 }}>{notice}</p> : null}

          {tuner}
          {reflection}

          <details data-testid="story-step-guide" style={{ marginTop: 12 }}>
            <summary style={{ cursor: 'pointer', fontWeight: 700 }}>本关指引、三级提示与积木清单</summary>
            {guideContent}
          </details>
        </>
      )}
    </div>
  )
}
