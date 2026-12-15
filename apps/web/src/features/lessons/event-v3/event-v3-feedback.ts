/**
 * OPS-095：G0 事件舞台“运行检查结束”后的教学反馈文案（纯函数，无 React）。
 *
 * 原样从 EventStageSlot 的 feedback useMemo 最后一段搬出：猜一猜说明 +
 * 错误实验未观察提醒 / 检查通过 / 错误实验预想与实际 / 诊断 + 看看谁的积木。
 * 舞台组件与 OPS-059 静态音频计划（ops-059-audio-source-ops095.ts）都调用这里，
 * 运行时朗读的文本与计划录音的文本由此出自同一段代码。
 * 只负责拼文案，不运行、不判定：check 必须是 EventRunAdapter / checkEventGoal 的真实结果。
 */
import type { EventLesson, EventLessonStep } from '@/content/curriculum/g0-u2-event-lessons'

import type { EventCheck } from '../event/event-engine'
import { eventActorName, eventDiagnosis } from './event-v3-run-adapter'

export type EventRunFeedback = { tone: 'success' | 'error' | 'warning'; text: string }

export type EventTeachingFeedbackInput = {
  lesson: EventLesson
  step: EventLessonStep
  /** 已逐步揭示完的真实检查结果。 */
  check: EventCheck
  /** 本次检查的交互计划描述（describeEventInteractions）。 */
  checkPlan: string
  /** 预测选项下标（会话内），未猜为 null。 */
  guess: number | null
  /** 错误实验关是否已按原样运行检查观察过；非错误实验关恒为 true。 */
  observedHere: boolean
}

export function eventTeachingFeedback({
  lesson,
  step,
  check,
  checkPlan,
  guess,
  observedHere,
}: EventTeachingFeedbackInput): EventRunFeedback {
  const outcome = check.passed ? 'pass' : check.failure
  const picked = guess === null ? null : step.predictChoices?.[guess]
  const guessNote = picked
    ? picked.when === outcome
      ? `你猜“${picked.text}”，猜对了！`
      : `你猜“${picked.text}”，实际不一样，猜错也没关系，看看发生了什么。`
    : ''
  if (check.passed && !observedHere) {
    return { tone: 'warning', text: '程序成功了！不过这是错误实验：先按原样运行检查一次，看看错在哪，再来修。' }
  }
  if (check.passed) return { tone: 'success', text: `🎉 ${guessNote}检查通过：${checkPlan}，每一步都和目标一样。` }
  if (step.errorLab && check.failure === step.errorLab.expect) {
    return {
      tone: 'error',
      text: `${guessNote}预想：${step.errorLab.expected} 实际：${step.errorLab.actual} 现在把它修好吧。`,
    }
  }
  const diagnosis = check.failure ? eventDiagnosis(lesson, check.failure) : ''
  const who = check.actor ? `（看看${eventActorName(step, check.actor)}的积木）` : ''
  return { tone: 'error', text: `${guessNote}${diagnosis}${who}` }
}

/**
 * 舞台反馈朗读按钮的角色：只有 success / error 渲染朗读按钮（success→xiaoyi，
 * error→xiaoxiao），与 event-v3-stage.tsx 的 ReadAloudButton speaker 表达式一致；
 * category 是静态音频计划的韵律类别（completion / error）。warning 不朗读，返回 null。
 */
export function eventFeedbackVoice(
  tone: string,
): { speaker: 'xiaoyi' | 'xiaoxiao'; category: 'completion' | 'error' } | null {
  if (tone === 'success') return { speaker: 'xiaoyi', category: 'completion' }
  if (tone === 'error') return { speaker: 'xiaoxiao', category: 'error' }
  return null
}
