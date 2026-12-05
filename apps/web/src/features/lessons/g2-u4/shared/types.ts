import type { StepCoachKind } from '@/features/lessons/workspace/step-coach'

import type { ProjectSpec } from './project'
import type { U4RunEvent, U4Trace } from './runner'

export type U4CheckLayer = 'stage' | 'task' | 'knowledge'

export type U4Check = {
  id: string
  layer: U4CheckLayer
  label: string
  pass: boolean
  detail: string
}

export type U4Judgment = {
  passed: boolean
  conclusion: string
  checks: U4Check[]
  /** 真实运行观察到的关键事实，不做对错推断。 */
  observation: string
}

export type U4JudgeContext = {
  /** 本关记录表内容（没有记录表时为空对象）。 */
  form: Record<string, string>
}

export type U4LevelSpec = {
  id: string
  title: string
  kind: StepCoachKind
  /** 卡片上的当前关任务（两句以内）。 */
  task: string
  /** 学生要照做的简短步骤。 */
  step: string
  /** 运行前的思考问题。 */
  question: string
  /** 三层提示，最后一条也不直接给答案。 */
  hints: [string, string, string]
  starter: ProjectSpec
  /** 检查时注入的真实输入（鼠标、再次点绿旗）。 */
  events?: U4RunEvent[]
  maxFrames: number
  seed?: number
  /** 可选的记录表（L05 试玩记录 / L06 发布信息）。 */
  form?: 'testRecord' | 'publish'
  judge: (trace: U4Trace, context: U4JudgeContext) => U4Judgment
}

export type U4LessonSpec = {
  id: string
  slug: string
  title: string
  subtitle: string
  intro: string
  goals: string[]
  brief: string
  backHref: string
  guide: { title: string; body: string[] }
  levels: U4LevelSpec[]
}
