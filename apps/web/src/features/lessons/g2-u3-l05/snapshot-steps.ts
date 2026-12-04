// SYS-105 schema gate：G2-U3-L05《倒计时游戏结束》的正反例。
//
// 写法与 A0-U1-L01 的 a0u1L01SnapshotSteps 完全一致：正例取自本课自己的
// 数据，反例取自本课自己写明的毛病程序——都不是现编的例子。
// - 正例：reference.ts alternatives 枚举的写法（每个都由真实 VM
//   验证通过三层判定，见 reference.ts 头注与 g2-u3-l05.test.ts）；
// - 反例：studio-core.test.ts 判定用例的原话（固定重复 15 次、
//   未连接积木、先减后等、第一关演示程序），以及 judge.ts 按本关
//   起点判定的直接推论（迁移关起点没改成 6 秒）。
// 新试玩课不能进历史欠账名单（名单只能减少），所以必须在这里给出
// 真实的正反例，否则 lesson-schema.test.ts 的“the real repository
// passes”会报 missing_examples。

import {
  L05_LEVELS,
  L05_LEVEL_ORDER,
  type LevelId,
  type LevelParams,
} from './params'
import { alternatives, describeProgram } from './reference'

export type G2U3SnapshotStep = {
  id: string
  /** 本课自己的正确做法：真实 VM 验证通过的写法。 */
  positiveExamples: string[]
  /** 本课自己写明的错误做法：判定用例的原话。 */
  negativeExamples: string[]
}

/** 一关的正例：alternatives 枚举的写法，各写成一段真实程序。 */
function positiveExamples(level: LevelParams): string[] {
  return alternatives(level).map(
    (alt) => `${alt.title}\n${describeProgram(alt.program)}`,
  )
}

const UNCONNECTED =
  '未连接积木：广播 0 次，三层 FAIL（studio-core.test.ts 原话）'
const FIXED_REPEAT_15 =
  '固定重复 15 次：timeLeft 变成 -5，舞台、任务、知识证据都不通过（studio-core.test.ts 原话）'
const DECREASE_FIRST =
  '先减后等：舞台 PASS、任务 FAIL（没从 10 秒开始）、知识 PASS（studio-core.test.ts 原话）'

function stepFor(levelId: LevelId): G2U3SnapshotStep {
  const level = L05_LEVELS[levelId]
  const negatives: Record<LevelId, string[]> = {
    explore: [
      '第一关演示程序在 explore 关运行：timeLeft 最低 -5，舞台 FAIL、知识 FAIL（studio-core.test.ts 原话）',
      UNCONNECTED,
    ],
    solve: [FIXED_REPEAT_15, UNCONNECTED, DECREASE_FIRST],
    transferShort: [
      `起点还是 ${L05_LEVELS.solve.startSeconds} 秒、没有改成 ${level.startSeconds} 秒：任务 FAIL——倒计时没有从本关起点开始（judge.ts 按本关起点判定；studio-core.test.ts“迁移关”用例只登记了改成 ${level.startSeconds} 秒通过）`,
      UNCONNECTED,
      FIXED_REPEAT_15,
    ],
  }
  return {
    id: levelId,
    positiveExamples: positiveExamples(level),
    negativeExamples: negatives[levelId],
  }
}

export const g2u3L05SnapshotSteps: G2U3SnapshotStep[] =
  L05_LEVEL_ORDER.map(stepFor)
