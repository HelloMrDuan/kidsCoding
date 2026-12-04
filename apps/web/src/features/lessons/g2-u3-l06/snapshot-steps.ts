// SYS-105 schema gate：G2-U3-L06《水果接力挑战》的正反例。
//
// 写法与 A0-U1-L01 的 a0u1L01SnapshotSteps 完全一致：正例取自本课自己的
// 数据，反例取自本课自己写明的毛病程序——都不是现编的例子。
// - 正例：reference.ts alternatives 枚举的写法（每个都由真实 VM
//   验证通过三层判定，见 reference.ts 头注与 tests/e2e/g2-u3-l06-vm.spec.ts）；
// - 反例：reference.ts buggyProgram（迁移关 A 的毛病程序，源码里
//   就有）与 studio-core.test.ts 判定用例的原话（未连接积木、
//   只出生一颗、第三关 A 初始作品就是毛病程序）。
// 新试玩课不能进历史欠账名单（名单只能减少），所以必须在这里给出
// 真实的正反例，否则 lesson-schema.test.ts 的“the real repository
// passes”会报 missing_examples。

import {
  L06_LEVELS,
  L06_LEVEL_ORDER,
  type LevelId,
  type LevelParams,
} from './params'
import { alternatives, buggyProgram, describeProgram } from './reference'

export type G2U3SnapshotStep = {
  id: string
  /** 本课自己的正确做法：真实 VM 验证通过的写法。 */
  positiveExamples: string[]
  /** 本课自己写明的错误做法：源码里的毛病程序与判定用例的原话。 */
  negativeExamples: string[]
}

/** 一关的正例：alternatives 枚举的写法，各写成一段真实程序。 */
function positiveExamples(level: LevelParams): string[] {
  return alternatives(level).map(
    (alt) => `${alt.title}\n${describeProgram(alt.program)}`,
  )
}

const UNCONNECTED =
  '未连接积木：真实执行 0 次出生，知识 FAIL（studio-core.test.ts 原话）'
const ONE_SPAWN =
  '只出生一颗：舞台/任务 PASS、知识 FAIL（出生太少看不出随机）（studio-core.test.ts 原话）'

/** 毛病程序：记分在“如果”外，得分冲到获胜线（reference.ts buggyProgram）。 */
function buggyText(level: LevelParams): string {
  return `${describeProgram(buggyProgram(level))}：记分在“如果”外，得分冲到获胜线，任务 FAIL、总 FAIL（reference.ts buggyProgram 原话；studio-core.test.ts“毛病程序”用例）`
}

function stepFor(levelId: LevelId): G2U3SnapshotStep {
  const level = L06_LEVELS[levelId]
  const negatives: Record<LevelId, string[]> = {
    explore: [ONE_SPAWN, UNCONNECTED],
    solve: [buggyText(level), UNCONNECTED, ONE_SPAWN],
    transferFix: [
      `${buggyText(level)}；第三关 A 初始作品就是这个毛病程序（studio-core.test.ts“第三关 A 初始作品就是毛病程序”用例原话）`,
      UNCONNECTED,
    ],
    transferFast: [buggyText(level), UNCONNECTED, ONE_SPAWN],
  }
  return {
    id: levelId,
    positiveExamples: positiveExamples(level),
    negativeExamples: negatives[levelId],
  }
}

export const g2u3L06SnapshotSteps: G2U3SnapshotStep[] =
  L06_LEVEL_ORDER.map(stepFor)
