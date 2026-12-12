'use client'

/**
 * OPS-088：V3 课后练习 / 单元项目任务栏里的三级提示入口（迁移缺失整改）。
 *
 * 不是新组件：直接复用课堂已验收的 StepCoachCard（默认折叠、每点一次只揭示
 * 下一层、看完不出答案），提示原文来自练习数据 practiceHints(exercise)。
 * Grid / Event 练习的插槽本来就用同一张卡渲染这三层（buildGridCoach /
 * buildEventCoach 对单关 guided 练习原样搬运 step.hints）；故事与对白插槽
 * 没有课堂提示卡，于是由练习工作台经这个 context 提供，插槽在 V3 任务卡里
 * 放 <PracticeHintCoachCard />。
 *
 * 正式课堂不提供这个 context：卡片返回 null，课堂零变化。
 * 提示揭示状态只在卡片内部，不经 onChange，不碰积木、舞台、运行、判定与草稿。
 */
import { createContext, useContext } from 'react'

import { type StepCoach } from './step-coach'
import { StepCoachCard } from './step-coach-card'

export type PracticeHintCoach = {
  /** 练习 id：换练习即重新折叠。 */
  key: string
  /** 练习标题：与 Grid/Event 教练卡同一条种类规则。 */
  title: string
  hints: readonly [string, string, string]
}

export const PracticeHintCoachContext = createContext<PracticeHintCoach | null>(null)

/**
 * 与 Grid/Event 对单关 guided 练习得到的教练模型一致：第 1 关为“学一学”
 * （标题含“回顾”为“想一想”），三层提示原样、不改写、不追加。
 */
export function practiceHintStepCoach(value: Pick<PracticeHintCoach, 'title' | 'hints'>): StepCoach {
  return {
    kind: value.title.includes('回顾') ? 'review' : 'learn',
    hints: [...value.hints],
  }
}

export function PracticeHintCoachCard({ testId = 'practice-step-coach' }: { testId?: string }) {
  const value = useContext(PracticeHintCoachContext)
  if (!value) return null
  return <StepCoachCard key={value.key} coach={practiceHintStepCoach(value)} testId={testId} />
}
