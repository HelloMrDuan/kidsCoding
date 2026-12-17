/**
 * G1-U1-L02 编辑器插槽（TurnTakingEditorSlot）：课程自有 EditorSlot。
 *
 * 照抄 G1-U1-L01 的 StoryEditorSlot 结构，只改 L02 语义：
 * - 内嵌真实 BlocklyWorkspace（单实例：切关不重建工作区，只按新关的程序
 *   数据重建画布上的积木，见 g1-u1-l02-blockly-ops.rebuildStoryProgram；
 *   key 不再按关重建）。7 关流程（逐关标题/指导/预测/复盘/完成门控）与
 *   运行日志全部在插槽内；任务简报、方法步骤、三级提示、反馈三行、文件
 *   菜单由外壳渲染。
 * - 本课无移动：积木箱只有开始事件、对白、切换角色；正确程序是四块
 *   （开始 → 狐狸说“你好” → 切换角色 → 兔子说“很高兴见到你”）。
 * - 错误实验的失败码是 reversed_order（兔子先说、狐狸后说），不是 L01
 *   的 move_only：观察条件按本关 errorLab.expect 取，不硬编码失败码。
 *
 * 数据流（只经 onChange 交外壳，不得直接读写草稿键；运行/保存用
 * shell.*，不自建运行/保存状态机）：
 * - 编辑（快照变化）→ persist → onChange → 外壳防抖自动保存 + 旧判定失效。
 * - 运行由外壳经 TurnTakingRunAdapter 完成；插槽观测 shell.judgment 的变化，
 *   对运行开始时那一关应用通过/失败副作用（passed / mistakes /
 *   observed），判定本身由适配器同步算出，插槽只复算同一程序取失败码。
 * - 提示揭示跟外壳抽屉走（ws-hint-reveal-{1,2,3}）；TIERED_HINTS 原文
 *   进契约不变；failures 计数不持久化，mistakes 仍记入草稿。
 *
 * 双台词（Q4/§5）：全局“选一句对白”按钮会改写全部 say_line（共享组件
 * 既有行为，保留原样），插槽内写明这一点；逐块配句走每块自己的下拉框——
 * 画布上该块的 LINE 字段，或下面逐块列表里的选句（经 Blockly 公共 API
 * 只改该块的 LINE 字段，不另造全局态）。两句对白分属两个角色：第一句
 * 属于狐狸、第二句属于兔子，中间必须切换角色。新加的 say_line 默认取
 * 上次所选行。数字改参不适用：本课无数字参数，不得造假参数。
 * ✕ 删除复用 BlocklyWorkspace 自带删除（选中 + 删除按钮、拖到垃圾桶）。
 */
'use client'

import dynamic from 'next/dynamic'
import Link from 'next/link'
import { Fragment, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'

import { L02_SAY_CHOICES } from '@/content/curriculum/g1-u1-story-lessons'
import { getKidsBlockLabel } from '@/features/lessons/blockly/block-labels'
import type { ProgramBlock } from '@/features/lessons/blockly/program-tree'
import { ReadAloudButton } from '@/features/lessons/voice/read-aloud'
import { BlocklyStudioMission, BlocklyStudioSteps } from '@/features/lessons/workspace/blockly-studio-layout'
import { PracticeHintCoachCard, PracticeHintCoachContext } from '@/features/lessons/workspace/practice-hint-coach'
import type { EditorSlotProps, JudgmentResult } from '@/features/lessons/workspace/workspace-slots'
import { LessonDraftOwnerContext } from '@/features/lessons/lesson-draft-boundary'
import { hasRecordedCompletion, recordCourseCompletion } from '@/features/progress/course-completion'

import {
  findStoryWorkspace,
  mainStoryStack,
  moveStoryBlock,
  rebuildStoryProgram,
  storySnapshot,
} from './g1-u1-l02-blockly-ops'
import { coerceStoryDraft, emptyStoryDraft, type StorySlotData } from './g1-u1-l02-draft'
import { buildTurnTakingJudgment } from './g1-u1-l02-judging'
import { useTurnTakingLesson } from './g1-u1-l02-lesson-context'

/**
 * 会话内最近一次好草稿（模块级，仅本页会话内有效）：外壳把外来课节的
 * 导入载荷交给插槽时（OPS-028 例外：壳不代判他课数据），插槽拒绝该载荷
 * 并把当前作品回显给外壳，避免外来数据被自动保存进本课键（L01 同款）。
 * 全新加载时 initial 只会是本课草稿或空草稿，lastGood 为空时回显空草稿。
 */
let lastGoodTurnTakingDraft: StorySlotData | null = null

const BlocklyWorkspace = dynamic(
  () => import('@/features/lessons/blockly/blockly-workspace').then((m) => m.BlocklyWorkspace),
  { ssr: false },
)

function resolveTurnTakingSayText(line: string | undefined): string | null {
  if (!line) return null
  const byId = L02_SAY_CHOICES.find((choice) => choice.id === line)
  if (byId) return byId.text
  if (L02_SAY_CHOICES.some((choice) => choice.text === line)) return line
  return line
}

function blockLabel(block: ProgramBlock): string {
  const base = getKidsBlockLabel(block.type)
  if (block.type === 'say_line') {
    return `${base}：${resolveTurnTakingSayText(block.line) ?? '未选对白'}`
  }
  return base
}

type TurnTakingEditorProps = EditorSlotProps & {
  goldenLayout?: boolean
  v3?: boolean
  onRunRequest?: () => void
}

export function TurnTakingEditorSlot({
  initial,
  onChange,
  editable,
  shell,
  onJudgment,
  v3 = false,
  onRunRequest,
}: TurnTakingEditorProps) {
  // OPS-088: classroom gets G1_U1_L02_STORY_LESSON + the default judge; a dialogue
  // practice injects its one-step lesson and practice judge (same judgeTurnTakingProgram).
  const { lesson, judge } = useTurnTakingLesson()
  const isPractice = useContext(PracticeHintCoachContext) !== null
  const draftOwner = useContext(LessonDraftOwnerContext)
  const [draft, setDraft] = useState<StorySlotData>(() => coerceStoryDraft(initial, lesson))
  const draftRef = useRef(draft)
  draftRef.current = draft
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange
  const onJudgmentRef = useRef(onJudgment)
  onJudgmentRef.current = onJudgment
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [guess, setGuess] = useState<number | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  /** 最近一次运行所属的关（供运行日志展示用，与副作用同一定位）。 */
  const [lastRunStep, setLastRunStep] = useState<number>(draft.stepIndex)
  /** 运行开始时所在的关：判定副作用必须应用到那一关，而非切关后的关。 */
  const runStepRef = useRef<number>(draft.stepIndex)
  /** 该次运行是否经过 running=true 的异步播放（空帧运行同步结束，无此阶段）。 */
  const runAsyncRef = useRef(false)
  /** 已应用过副作用的那个判定对象（同一对象只应用一次）。 */
  const appliedJudgmentRef = useRef<JudgmentResult | null>(null)

  const step = lesson.steps[Math.min(draft.stepIndex, lesson.steps.length - 1)]
  const blocks: ProgramBlock[] = draft.programs[step.id] ?? step.starterBlocks ?? []
  const passedHere = draft.passed.includes(step.id)
  const observedHere = !step.errorLab || draft.observed.includes(step.id)
  const running = shell?.running ?? false
  const judgment = shell?.judgment ?? null
  const firstLoose = blocks.findIndex((block) => block.disconnected)
  const chainLength = firstLoose === -1 ? blocks.length : firstLoose

  const persist = useCallback((next: StorySlotData) => {
    draftRef.current = next
    lastGoodTurnTakingDraft = next
    setDraft(next)
    onChangeRef.current(next)
  }, [])

  /**
   * 挂载时一次性处理外来课节导入：initial 的 lessonId 不是本课时，拒绝该
   * 载荷并回显会话内最近的好草稿（或空草稿），绝不把外来数据存进本课键。
   * 正常挂载（本课草稿 / 空草稿）不触发。
   */
  useEffect(() => {
    const raw = initial as { lessonId?: unknown } | null
    if (raw && typeof raw === 'object' && raw.lessonId !== undefined && raw.lessonId !== 'G1-U1-L02') {
      setNotice('导入文件属于其他课节，已拒绝，原作品未变。')
      const fallback = lastGoodTurnTakingDraft ?? emptyStoryDraft(lesson)
      draftRef.current = fallback
      lastGoodTurnTakingDraft = fallback
      setDraft(fallback)
      onChangeRef.current(fallback)
      // 回显的作品可能与画布上以外来数据挂载的程序不一致：按回显数据重建画布。
      const workspace = findStoryWorkspace(containerRef.current)
      if (workspace) {
        const fallbackStep = lesson.steps[Math.min(fallback.stepIndex, lesson.steps.length - 1)]
        rebuildStoryProgram(workspace, fallback.programs[fallbackStep.id] ?? [], L02_SAY_CHOICES)
      }
    }
    // 仅挂载时执行一次；initial 在插槽生命周期内只由外壳在挂载/重置时给。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /** 快照变化即 persist（与旧课堂 handleSnapshot 同语义，含去重）。 */
  const handleSnapshot = useCallback(
    (next: ProgramBlock[]) => {
      const current = draftRef.current
      const stepNow = lesson.steps[Math.min(current.stepIndex, lesson.steps.length - 1)]
      const key = stepNow.id
      // OPS-078: entering a step must not flip the save state to “未保存”.
      // When the step has no saved program yet and the snapshot is exactly
      // its starter, the workspace only rebuilt the starter — the child
      // changed nothing, so there is nothing to persist.
      if (current.programs[key] === undefined && JSON.stringify(next) === JSON.stringify(stepNow.starterBlocks ?? [])) return
      if (JSON.stringify(current.programs[key] ?? null) === JSON.stringify(next)) return
      persist({ ...current, programs: { ...current.programs, [key]: next } })
    },
    [lesson, persist],
  )

  /** 切关：画布按新关程序重建积木，工作区实例不重建（快照一致时跳过）。 */
  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const workspace = findStoryWorkspace(container)
    if (!workspace) return
    const target = draftRef.current.programs[step.id] ?? step.starterBlocks ?? []
    if (JSON.stringify(storySnapshot(workspace)) === JSON.stringify(target)) return
    rebuildStoryProgram(workspace, target, L02_SAY_CHOICES)
  }, [step.id, step.starterBlocks])

  /** 运行开始时记下关号（shell.judgment 到达时可能已切关）。 */
  useEffect(() => {
    if (running) {
      runStepRef.current = draftRef.current.stepIndex
      runAsyncRef.current = true
    }
  }, [running])

  /** 判定到达：对运行开始时那一关应用通过/失败副作用（只应用一次）。
   *
   *  竞态（E1 实测）：副作用经 persist → onChange 交给外壳时，外壳的
   *  handleEditorSlotChange 会把当前正显示的判定当作“编辑后失效”清掉
   *  （setJudgment(null) + stale），导致运行结论刚出现就消失。所以每次
   *  persist 之后必须经 OPS-025 的 onJudgment 把同一个判定对象原样
   *  再上报一次，外壳重新显示它；appliedJudgmentRef 保证同一对象不
   *  会被重复应用，不会循环。未 persist 的分支（错误实验先观察、
   *  已通过重跑）不触发清除，也无需再上报。 */
  useEffect(() => {
    if (!judgment) return
    // 同步结束的空帧运行没有 running 阶段：判定即属当前关；异步运行用
    // 运行开始时记下的关号。
    const runStepIndex = runAsyncRef.current ? runStepRef.current : draftRef.current.stepIndex
    runAsyncRef.current = false
    setLastRunStep(runStepIndex)
    if (appliedJudgmentRef.current === judgment) return
    appliedJudgmentRef.current = judgment
    const current = draftRef.current
    const runStep = lesson.steps[runStepIndex]
    if (!runStep) return
    const result = judge(current.programs[runStep.id] ?? [])
    if (result.passed) {
      if (runStep.errorLab && !current.observed.includes(runStep.id)) {
        if (current.stepIndex === runStepIndex) {
          setNotice('程序成功了！不过这是错误实验：先按原样运行一次，看看错在哪，再来修。')
        }
        return
      }
      if (!current.passed.includes(runStep.id)) {
        persist({ ...current, passed: [...current.passed, runStep.id] })
        onJudgmentRef.current?.(judgment)
      }
    } else if (result.failure) {
      const seen = runStep.errorLab && result.failure === runStep.errorLab.expect && !current.observed.includes(runStep.id)
      const mistakes = current.mistakes.includes(result.failure)
        ? current.mistakes
        : [...current.mistakes, result.failure]
      persist({
        ...current,
        mistakes,
        ...(seen ? { observed: [...current.observed, runStep.id] } : {}),
      })
      onJudgmentRef.current?.(judgment)
    }
  }, [judge, judgment, lesson, persist])

  /** 最近一次运行的日志（仅当判定仍有效且仍在运行那一关时展示）。 */
  const lastRun = useMemo(() => {
    if (!judgment) return null
    if (draft.stepIndex !== lastRunStep) return null
    return judge(draft.programs[step.id] ?? [])
  }, [judge, judgment, draft, step.id, lastRunStep])

  function goToStep(index: number) {
    const current = draftRef.current
    setGuess(null)
    setNotice(null)
    // OPS-078: clear the previous step's leftover bubbles and run state
    // before the new step renders.
    shell?.resetStage?.()
    persist({ ...current, stepIndex: index, finished: false })
  }

  function restoreStarter() {
    const current = draftRef.current
    const starter = step.starterBlocks ?? []
    const workspace = findStoryWorkspace(containerRef.current)
    if (workspace) rebuildStoryProgram(workspace, starter, L02_SAY_CHOICES)
    setNotice(null)
    persist({ ...current, programs: { ...current.programs, [step.id]: starter } })
  }

  function handleComplete() {
    const current = draftRef.current
    // OPS-078: a step that asks the child to predict must not complete
    // un-guessed — the old code advanced from step 1 on an empty program
    // with no prediction picked at all.
    if (step.predictChoices && guess === null) {
      setNotice('先选一个预测，再完成这一关。')
      return
    }
    if (step.kind === 'guided' || step.kind === 'design' || step.kind === 'review') {
      // OPS-078: the review step must not auto-advance either — the child
      // has to pick the explanation that is actually right first.
      if (step.kind === 'review' && (current.reflection === undefined || !lesson.reflection.options[current.reflection]?.correct)) {
        setNotice('请选择能解释这次轮流说话为什么成功的答案。')
        return
      }
      if (current.stepIndex < lesson.steps.length - 1) goToStep(current.stepIndex + 1)
      else {
        persist({ ...current, finished: true, everFinished: true })
        // OPS-082 P1-01: G1-U1-L02 专用 slot 正式完成登记统一进度。
        recordCourseCompletion(draftOwner, 'G1-U1-L02')
      }
      return
    }
    if (step.errorLab && !observedHere) {
      setNotice('这是错误实验：先按原样运行一次，亲眼看看错在哪，再修好它。')
      return
    }
    if (!passedHere) {
      setNotice('先按“运行”，让狐狸和兔子真的按顺序轮流说话，才能完成这一关。')
      return
    }
    if (current.stepIndex < lesson.steps.length - 1) goToStep(current.stepIndex + 1)
    else {
      persist({ ...current, finished: true, everFinished: true })
      recordCourseCompletion(draftOwner, 'G1-U1-L02')
    }
  }

  function moveBlock(index: number, direction: -1 | 1) {
    const workspace = findStoryWorkspace(containerRef.current)
    if (!workspace) {
      setNotice('工作区还没准备好，稍后再试。')
      return
    }
    if (!moveStoryBlock(workspace, index, direction)) {
      setNotice('这块积木不能再往这个方向移了。')
    }
  }

  function setBlockLine(index: number, lineId: string) {
    const workspace = findStoryWorkspace(containerRef.current)
    if (!workspace) return
    const block = mainStoryStack(workspace)[index]
    block?.getField('LINE')?.setValue(lineId)
  }

  if (!editable) {
    return (
      <div data-testid="g1-u1-l02-slot-readonly">
        <p>本课为只读预览：{lesson.title}，共 {lesson.steps.length} 关。</p>
        <p>当前是第 {draft.stepIndex + 1} 关：{step.title}</p>
      </div>
    )
  }

  if (draft.finished) {
    const completion = `🎉 ${lesson.title}：${lesson.steps.length} 关全部真的跑通了！`
    // 参照 L01：V3 完成态补齐任务卡与关卡条 portal，中栏为完成面板，
    // 避免左栏/顶栏全空、中栏大面积空白。
    return (
      <div
        className={v3 ? 'kc-v3-slot-editor kc-v3-slot-editor--guide' : undefined}
        style={v3 ? { height: '100%', overflowY: 'auto', padding: 14 } : undefined}
      >
        {v3 && (
          <>
            <BlocklyStudioMission>
              <section className="kc-v3-task" data-testid="g1-u1-l02-finished-mission">
                <p className="kc-v3-step-index">
                  第 {lesson.steps.length} / {lesson.steps.length} 关 ✓
                </p>
                <div className="kc-v3-task-copy">
                  <h3>本课已完成</h3>
                  <p>{lesson.title}的每一关都真的跑通了。可以从中栏再玩任意一关，或去下一课。</p>
                </div>
              </section>
            </BlocklyStudioMission>
            <BlocklyStudioSteps>
              <div className="kc-v3-stepbar-pills" role="group" aria-label="课程关卡">
                {lesson.steps.map((s, i) => (
                  <button
                    key={s.id}
                    type="button"
                    data-testid={`g1-u1-l02-finished-step-${s.id}`}
                    className="kc-v3-step-pill is-complete"
                    aria-label={`第 ${i + 1} 关：${s.title}`}
                    title={s.title}
                    onClick={() => goToStep(i)}
                  >
                    <span className="kc-v3-step-dot" aria-hidden="true">✓</span>
                    <span className="kc-v3-step-label">{s.title.split(/[：:]/)[0]?.trim() || s.title}</span>
                  </button>
                ))}
              </div>
              <span className="kc-v3-step-note">全部 {lesson.steps.length} 关已完成</span>
            </BlocklyStudioSteps>
          </>
        )}
      <section
        data-testid="g1-u1-l02-finished"
        style={{
          background: '#e7f7ec',
          border: '1px solid #b7e2c4',
          borderRadius: 12,
          padding: '16px 18px',
        }}
      >
        <p style={{ margin: 0, fontWeight: 800, color: '#1f7a3d' }}>{completion}</p>
        {!isPractice && (
          <ReadAloudButton
            text={completion}
            testId="g1-u1-l02-read-completion"
            label="听完成回顾"
            speaker="xiaoyi"
            audioKey={`${lesson.id}/completion`}
            className="kc-read-aloud-sm"
          />
        )}
        <p>给家长：{lesson.parentQuestion}</p>
        <p>这是实验课，成绩只保存在本机，不是正式课程成绩。</p>
        <div>
          {lesson.steps.map((s, i) => (
            <button
              key={s.id}
              type="button"
              data-testid={`g1-u1-l02-replay-${s.id}`}
              onClick={() => goToStep(i)}
            >
              再玩：{s.title}
            </button>
          ))}
          <Link data-testid="g1-u1-l02-next-lesson" className="kc-action-surface kc-btn-dark" href="/learn/catalog/G1-U1-L03">
            下一课 →
          </Link>
          <Link className="kc-action-surface kc-btn-outline" href={`/learn/catalog/${lesson.id}`}>回到课程介绍</Link>
        </div>
      </section>
      </div>
    )
  }

  const guessPicked = guess === null ? null : step.predictChoices?.[guess]
  /**
   * OPS-078: did the child's prediction match the last run? `when` is
   * 'pass' or the exact failure code the judge returns, so the guess is
   * right exactly when the run matches it. Null until the child has both
   * picked a prediction and run the program.
   */
  const predictCorrect =
    guessPicked && lastRun
      ? guessPicked.when === 'pass'
        ? lastRun.passed
        : lastRun.failure === guessPicked.when
      : null

  /** V3 step pills reuse the approved G0 bar; classic keeps its button row. */
  const stepNav = (
    <div data-testid="g1-u1-l02-step-nav" className={v3 ? 'kc-v3-stepbar-pills' : undefined}>
      {lesson.steps.map((s, i) => {
        const complete = draft.passed.includes(s.id) && i !== draft.stepIndex
        const shortTitle = s.title.split(/[：:]/)[0]?.trim() || s.title
        return (
          <Fragment key={s.id}>
            {v3 && i > 0 ? <span className="kc-v3-step-line" aria-hidden="true" /> : null}
            <button
              type="button"
              data-testid={`g1-u1-l02-goto-${s.id}`}
              className={v3
                ? `kc-v3-step-pill${complete ? ' is-complete' : i === draft.stepIndex ? ' is-active' : ''}`
                : undefined}
              aria-current={v3 ? (i === draft.stepIndex ? 'step' : undefined) : i === draft.stepIndex}
              aria-label={v3 ? `第 ${i + 1} 关：${s.title}` : undefined}
              title={v3 ? s.title : undefined}
              onClick={() => goToStep(i)}
            >
              {v3 ? (
                <>
                  <span className="kc-v3-step-dot" aria-hidden="true">{complete ? '✓' : i + 1}</span>
                  <span className="kc-v3-step-label">{shortTitle}</span>
                </>
              ) : (
                <>第 {i + 1} 关{complete ? ' ✓' : ''}</>
              )}
            </button>
          </Fragment>
        )
      })}
    </div>
  )

  const readAloud = (
    <ReadAloudButton
      text={step.instruction}
      testId="g1-u1-l02-read-task"
      audioKey={`${lesson.id}/${step.id}/task`}
      label="听任务"
    />
  )

  const predictBlock = (
    <div data-testid="g1-u1-l02-predict">
      <p>🤔 {step.predict}</p>
      {!isPractice && (
        <ReadAloudButton
          text={step.predict}
          testId="g1-u1-l02-read-predict"
          label="听预测"
          speaker="xiaoyi"
          audioKey={`${lesson.id}/${step.id}/predict`}
          className="kc-read-aloud-sm"
        />
      )}
      {step.predictChoices ? (
        <div data-testid="g1-u1-l02-predict-choices">
          {step.predictChoices.map((choice, i) => (
            <button
              key={choice.text}
              type="button"
              data-testid={`g1-u1-l02-predict-choice-${i}`}
              data-chosen={guess === i ? 'true' : 'false'}
              aria-pressed={guess === i}
              onClick={() => setGuess(i)}
            >
              {choice.text}
            </button>
          ))}
        </div>
      ) : null}
      {guessPicked ? <p>你猜“{guessPicked.text}”。运行后对照一下，猜错也没关系。</p> : null}
      {/* OPS-078: the old text promised a comparison after running but
          nothing ever compared the guess with the run outcome. `when`
          is 'pass' or the exact failure code the judge returns, so the
          guess is right exactly when the run matches it. */}
      {guessPicked && lastRun && predictCorrect !== null ? (
        <p
          data-testid="g1-u1-l02-predict-result"
          data-correct={String(predictCorrect)}
        >
          {predictCorrect ? '✅ 猜对了！运行结果和你猜的一样。' : '❌ 猜错了，再看看运行结果，想一想为什么。'}
        </p>
      ) : null}
    </div>
  )

  const creativeBlock = step.creative ? (
    <div data-testid="g1-u1-l02-creative">
      <p>🎤 {step.creative.prompt}</p>
      <ReadAloudButton
        text={step.creative.prompt}
        testId="g1-u1-l02-read-creative"
        label="听创作提示"
        speaker="xiaoyi"
        audioKey={`${lesson.id}/${step.id}/creative-prompt`}
        className="kc-read-aloud-sm"
      />
    </div>
  ) : null

  const lineNote = (
    <p data-testid="g1-u1-l02-line-note">
      提醒：“选一句对白”按钮会改写全部“说一句话”积木；要给两块各配一句，用每块积木自己的
      下拉框（点积木上的对白小箭头），或下面列表里每块后面的选句。第一句属于狐狸、第二句属于
      兔子，中间要切换角色，不然两句都是同一个人说的。
    </p>
  )

  const blockList = (
    <ol data-testid="g1-u1-l02-block-list">
      {blocks.map((block, index) => (
        <li key={`${block.type}-${index}`} data-testid={`g1-u1-l02-block-${index}`}>
          <span>
            {index + 1}. {blockLabel(block)}
            {block.disconnected ? '（散块，不计入运行）' : ''}
          </span>{' '}
          <button
            type="button"
            data-testid={`g1-u1-l02-block-up-${index}`}
            disabled={index <= 1 || index >= chainLength}
            onClick={() => moveBlock(index, -1)}
            aria-label={`第 ${index + 1} 块上移`}
          >
            ↑
          </button>{' '}
          <button
            type="button"
            data-testid={`g1-u1-l02-block-down-${index}`}
            disabled={index < 1 || index >= chainLength - 1}
            onClick={() => moveBlock(index, 1)}
            aria-label={`第 ${index + 1} 块下移`}
          >
            ↓
          </button>
          {block.type === 'say_line' && index < chainLength ? (
            <label>
              选句
              <select
                data-testid={`g1-u1-l02-block-line-${index}`}
                value={block.line ?? 'hello'}
                onChange={(event) => setBlockLine(index, event.target.value)}
              >
                {L02_SAY_CHOICES.map((choice) => (
                  <option key={choice.id} value={choice.id}>
                    {choice.text}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </li>
      ))}
    </ol>
  )

  const actionRow = (
    <div className={v3 ? 'kc-v3-run-row' : undefined}>
      <button
        type="button"
        data-testid="g1-u1-l02-run"
        data-running={v3 ? (running ? 'true' : 'false') : undefined}
        aria-pressed={v3 ? running : undefined}
        className={v3 ? 'kc-v3-run-primary' : undefined}
        disabled={!shell}
        onClick={() => (v3
          ? (running ? shell?.stop() : (onRunRequest ?? shell?.run)?.())
          : shell?.run())}
      >
        {v3 ? (
          <>
            <span aria-hidden="true">{running ? '■' : '▶'}</span>
            {running ? '停止' : '运行'}
          </>
        ) : running ? (
          '停止'
        ) : (
          '▶ 运行'
        )}
      </button>{' '}
      <button
        type="button"
        data-testid="g1-u1-l02-save"
        data-save-state={v3 ? (shell?.saveState ?? 'unsaved') : undefined}
        className={v3 ? 'kc-v3-run-secondary' : undefined}
        disabled={!shell}
        onClick={() => shell?.save()}
      >
        {v3
          ? shell?.saveState === 'saved' ? '✓ 已保存' : shell?.saveState === 'failed' ? '⚠ 保存失败' : '保存作品'
          : '保存作品'}
      </button>{' '}
      {step.errorLab && !observedHere && JSON.stringify(blocks) !== JSON.stringify(step.starterBlocks ?? []) ? (
        <button type="button" data-testid="g1-u1-l02-restore-starter" onClick={restoreStarter}>
          换回原来的错误程序
        </button>
      ) : null}
    </div>
  )

  const reflectionBlock = step.kind === 'review' ? (
    <div data-testid="g1-u1-l02-reflection">
      <p>💭 想一想：{lesson.reflection.question}</p>
      <ReadAloudButton
        text={lesson.reflection.question}
        testId="g1-u1-l02-read-reflection"
        label="听问题"
        speaker="xiaoyi"
        audioKey={`${lesson.id}/${step.id}/question`}
        className="kc-read-aloud-sm"
      />
      <div>
        {lesson.reflection.options.map((option, i) => (
          <button
            key={option.text}
            type="button"
            data-testid={`g1-u1-l02-reflection-option-${i}`}
            data-chosen={draft.reflection === i ? 'true' : 'false'}
            data-correct={option.correct ? 'true' : 'false'}
            onClick={() => persist({ ...draftRef.current, reflection: i })}
          >
            {option.text}
          </button>
        ))}
      </div>
      {draft.reflection !== undefined ? (
        <p data-testid="g1-u1-l02-reflection-result" data-correct={lesson.reflection.options[draft.reflection].correct ? 'true' : 'false'}>
          {/* OPS-078: the answer used to render with no right/wrong signal
              at all — only the data-correct attribute said so. */}
          {lesson.reflection.options[draft.reflection].correct ? '✅ 答对了！' : '❌ 还不对，再想想：'}
          {lesson.reflection.why}
        </p>
      ) : null}
      <p>给家长：{lesson.parentQuestion}</p>
    </div>
  ) : null

  const runLogBlock = lastRun ? (
    <ol data-testid="g1-u1-l02-run-log">
      {lastRun.log.map((line, i) => (
        <li key={i}>{line}</li>
      ))}
    </ol>
  ) : null

  // 画布 Gate 1（平板 ≥300px、手机 ≥220px，有效可视高度 = 视口 ∩ 画布）：
  // 画布上方只留一行紧凑步骤行（进度 + 标题 + 完成按钮）；指导、预测、
  // 创意、关间导航移到画布下方（仍在同一插槽内，testid 不变），否则
  // 768×1024 与 375×812 首屏画布均不足。外壳顶栏、目标条、舞台、运行条
  // 为共享布局，本课不动；本课只压缩自己的画布上方内容。任务简报与三级
  // 提示仍在外壳任务抽屉内，无需滚动可达。
  // 通过标记只写 ✓ 不写“（已通过）”，否则步骤行换行、画布顶再下沉。
  // OPS-085：V3 工作台下任务卡进 mission 位、关卡行进 stepbar 位，
  // 画布用 V3 docked 模式；旧课堂 DOM 与 testid 原样保留。
  return (
    <div
      ref={containerRef}
      data-testid="g1-u1-l02-slot"
      className={v3 ? 'kc-v3-slot-editor kc-v3-slot-editor--guide' : undefined}
      style={v3 ? { height: '100%', overflowY: 'auto' } : undefined}
    >
      {v3 ? (
        <>
          <BlocklyStudioMission>
            <div data-testid="g1-u1-l02-step-header" className="kc-v3-task">
              <p data-testid="g1-u1-l02-step-progress" className="kc-v3-step-index">
                第 {draft.stepIndex + 1} / {lesson.steps.length} 关{passedHere ? ' ✓' : ''}
              </p>
              <div className="kc-v3-task-copy">
                <h3 data-testid="g1-u1-l02-step-title">
                  第 {draft.stepIndex + 1} 关：{step.title}
                </h3>
                <p data-testid="g1-u1-l02-instruction">{step.instruction}</p>
                {readAloud}
              </div>
              <PracticeHintCoachCard />
              <button type="button" data-testid="g1-u1-l02-complete-step" onClick={handleComplete}>
                {draft.stepIndex === lesson.steps.length - 1 ? '完成本课' : '完成这一关'}
              </button>
            </div>
          </BlocklyStudioMission>
      {(draft.everFinished || hasRecordedCompletion(draftOwner, 'G1-U1-L02')) && !draft.finished ? (
        <section data-testid="g1-u1-l02-replay-banner" style={{ background: '#e7f7ec', border: '1px solid #b7e2c4', borderRadius: 12, padding: '10px 14px', marginBottom: 10 }}>
          <strong style={{ color: '#1f7a3d' }}>本课已完成，正在重玩</strong>
          <span style={{ marginLeft: 8 }}>完成记录保留，不用重新完成。</span>
          <Link data-testid="g1-u1-l02-replay-next-lesson" className="kc-action-surface kc-btn-dark" style={{ marginLeft: 12 }} href="/learn/catalog/G1-U1-L03">下一课 →</Link>
        </section>
      ) : null}
          <BlocklyStudioSteps>
            {stepNav}
            <span className="kc-v3-step-note">
              第 {draft.stepIndex + 1} / {lesson.steps.length} 关 · {step.title}
            </span>
          </BlocklyStudioSteps>
        </>
      ) : (
        <div
          data-testid="g1-u1-l02-step-header"
          style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: '4px 6px' }}
        >
          <p data-testid="g1-u1-l02-step-progress">
            第 {draft.stepIndex + 1} / {lesson.steps.length} 关{passedHere ? ' ✓' : ''}
          </p>
          <h3 data-testid="g1-u1-l02-step-title">
            第 {draft.stepIndex + 1} 关：{step.title}
          </h3>
          <button type="button" data-testid="g1-u1-l02-complete-step" onClick={handleComplete}>
            {draft.stepIndex === lesson.steps.length - 1 ? '完成本课' : '完成这一关'}
          </button>
        </div>
      )}

      <BlocklyWorkspace
        allowedBlocks={step.allowedBlocks}
        blocks={blocks}
        layoutMode={v3 ? 'legacy' : undefined}
        docked={v3 ? { stepKey: step.id, preferredBlock: step.allowedBlocks.find((type) => type !== 'when_start') } : undefined}
        enableProgramTools
        snapStartOnTop
        sayLineChoices={L02_SAY_CHOICES}
        onSnapshotChange={handleSnapshot}
      />

      {v3 ? (
        <>
          {actionRow}
          {notice && <p data-testid="g1-u1-l02-notice">{notice}</p>}
          <details className="kc-v3-editor-details">
            <summary>本关指引与积木顺序</summary>
            <div data-testid="g1-u1-l02-step-guide">
              {predictBlock}
              {creativeBlock}
            </div>
            {lineNote}
            {blockList}
            {reflectionBlock}
            {runLogBlock}
          </details>
        </>
      ) : (
        <>
          <div data-testid="g1-u1-l02-step-guide">
            <p data-testid="g1-u1-l02-instruction">{step.instruction}</p>
            {/* OPS-080: this lesson had no read-aloud wiring at all. The task
                reads through the shared voice chain; there is no static clip
                for L01/L02 in the manifest (option A: no new audio), so it uses
                the browser-voice fallback and reports its failures. */}
            {readAloud}
            {predictBlock}
            {creativeBlock}
            {stepNav}
          </div>

          {lineNote}
          {blockList}
          {actionRow}
          {notice && <p data-testid="g1-u1-l02-notice">{notice}</p>}
          {reflectionBlock}
          {runLogBlock}
        </>
      )}
    </div>
  )
}
