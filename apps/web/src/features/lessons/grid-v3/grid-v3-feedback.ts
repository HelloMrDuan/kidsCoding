/**
 * OPS-095：G0 grid 舞台“运行结束”后的教学反馈文案（纯函数，无 React）。
 *
 * 原样从 GridStageSlot 的 teachingFeedback useMemo 最后一段搬出：猜一猜说明 +
 * 错误实验未观察提醒 / 通过 / 错误实验预想与实际 / 诊断 + 出错积木定位。
 * 舞台组件与 OPS-059 静态音频计划（ops-059-audio-source-ops095.ts）都调用这里，
 * 运行时朗读的文本与计划录音的文本由此出自同一段代码。
 * 只负责拼文案，不运行、不判定：run 必须是 GridRunAdapter / runGridProgram 的真实结果。
 */
import type { GridLesson, GridLessonStep } from '@/content/curriculum/g0-u1-grid-lessons'
import type { ProgramBlock } from '@/features/lessons/blockly/program-tree'

import type { GridRun } from '../grid/grid-engine'
import { failingBlockNote } from '../grid/grid-lab'
import { withGridActorName } from './grid-v3-actor'

export type GridRunFeedback = { tone: 'success' | 'error' | 'warning'; text: string }

export type GridTeachingFeedbackInput = {
  diagnoses: GridLesson['diagnoses']
  step: GridLessonStep
  /** 已播放完的真实运行结果。 */
  run: GridRun
  /** 本次运行的积木（出错积木定位用）。 */
  blocks: ProgramBlock[]
  /** 预测选项下标（会话内），未猜为 null。 */
  guess: number | null
  /** 错误实验关是否已按原样运行观察过；非错误实验关恒为 true。 */
  observedHere: boolean
  actor: GridLessonStep['level']['actor']
}

export function gridTeachingFeedback({
  diagnoses,
  step,
  run,
  blocks,
  guess,
  observedHere,
  actor,
}: GridTeachingFeedbackInput): GridRunFeedback {
  const outcome = run.passed ? 'pass' : run.failure
  const picked = guess === null ? null : step.predictChoices?.[guess]
  const guessNote = picked
    ? picked.when === outcome
      ? `你猜“${picked.text}”，猜对了！`
      : `你猜“${picked.text}”，实际不一样，猜错也没关系，看看发生了什么。`
    : ''
  if (run.passed && !observedHere) {
    return {
      tone: 'warning',
      text: '程序成功了！不过这是错误实验：先按原样运行一次，看看错在哪，再来修。',
    }
  }
  const runMessage = withGridActorName(run.message, { actor })
  if (run.passed) return { tone: 'success', text: `🎉 ${guessNote}${runMessage}` }
  if (step.errorLab && run.failure === step.errorLab.expect) {
    return {
      tone: 'error',
      text: `${guessNote}预想：${step.errorLab.expected} 实际：${step.errorLab.actual} 现在把它修好吧。`,
    }
  }
  const diagnosis = run.failure ? diagnoses[run.failure] : undefined
  const pointer = failingBlockNote(run, blocks)
  const text = run.failure === 'not_at_goal' && diagnosis ? `${diagnosis}（${runMessage}）` : diagnosis ?? runMessage
  return { tone: 'error', text: `${guessNote}${text}${pointer ?? ''}` }
}

/**
 * 舞台反馈朗读按钮的角色：只有 success / error 渲染朗读按钮（success→xiaoyi，
 * error→xiaoxiao），与 grid-v3-stage.tsx 的 ReadAloudButton speaker 表达式一致；
 * category 是静态音频计划的韵律类别（completion / error）。warning 不朗读，返回 null。
 */
export function gridFeedbackVoice(
  tone: string,
): { speaker: 'xiaoyi' | 'xiaoxiao'; category: 'completion' | 'error' } | null {
  if (tone === 'success') return { speaker: 'xiaoyi', category: 'completion' }
  if (tone === 'error') return { speaker: 'xiaoxiao', category: 'error' }
  return null
}
