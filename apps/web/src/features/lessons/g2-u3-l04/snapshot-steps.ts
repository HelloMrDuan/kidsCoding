// SYS-105 schema gate：G2-U3-L04《判断碰撞得分》的正反例。
//
// 写法与 A0-U1-L01 的 a0u1L01SnapshotSteps 完全一致：正例取自本课自己的
// 数据，反例取自本课自己写明的毛病程序——都不是现编的例子。
// - 正例：reference.ts alternatives 枚举的写法（每个都由真实 VM
//   验证通过三层判定，见 reference.ts 头注与 tests/e2e/g2-u3-l04-vm.spec.ts）；
// - 反例：build-starter.ts 的演示/毛病程序与 studio-core.test.ts
//   判定用例的原话（毛病程序、演示程序、散积木、空程序、只加一次），
//   以及 contract.ts 迁移关任务的直接推论（第三关 A 照抄“得分+1”
//   不够 2 分；第三关 B 照抄“重复 40 次”不够球速 5 的第 41 帧）。
// 新试玩课不能进历史欠账名单（名单只能减少），所以必须在这里给出
// 真实的正反例，否则 lesson-schema.test.ts 的“the real repository
// passes”会报 missing_examples。

import {
  L04_LEVELS,
  L04_LEVEL_ORDER,
  type LevelId,
  type LevelParams,
} from './params'
import { alternatives, describeProgram } from './reference'
import { L04_BUGGY_PROGRAM, L04_DEMO_PROGRAM } from './studio/build-starter'

export type G2U3SnapshotStep = {
  id: string
  /** 本课自己的正确做法：真实 VM 验证通过的写法。 */
  positiveExamples: string[]
  /** 本课自己写明的错误做法：毛病程序与判定用例的原话。 */
  negativeExamples: string[]
}

/** 一关的正例：alternatives 枚举的写法，各写成一段真实程序。 */
function positiveExamples(level: LevelParams): string[] {
  return alternatives(level).map(
    (alt) => `${alt.title}\n${describeProgram(alt.program)}`,
  )
}

/** 毛病程序：没有“如果”，重复 40 次得分（build-starter.ts L04_BUGGY_PROGRAM）。 */
function buggyText(): string {
  return `${describeProgram(L04_BUGGY_PROGRAM)}：毛病程序（没有“如果”）：41 帧，最终得分 80，红球 40 次、蓝球 40 次，三层全 FAIL——蓝球也被加了分、没有用到判断（studio-core.test.ts“毛病程序”用例原话）`
}

/** 第一关演示程序：故意没有“隐藏”（build-starter.ts L04_DEMO_PROGRAM）。 */
function demoText(): string {
  return `${describeProgram(L04_DEMO_PROGRAM)}：第一关演示程序（没有“隐藏”）：重复检查 40 次，每次“如果碰到篮子，就把得分加 1”——红球落在篮子上会被连续加分（build-starter.ts L04_DEMO_PROGRAM 注释原话）；Node 里检查 80 次全为 false、得 0 分，浏览器里是 8 分（studio-core.test.ts“第一关演示程序”用例原话）`
}

const UNCONNECTED =
  '散积木（没接绿旗）不会运行：和空程序一样，得分 0（studio-core.test.ts 原话）'
const EMPTY =
  '空程序：32 帧结束，无检查、无得分、无隐藏，两球可见（studio-core.test.ts 原话）'
const SINGLE =
  '只加一次（不在重复里）：第 1 帧红蓝各加 1 分，最终得分 2——蓝球也被加了 1 次、没有用到判断（studio-core.test.ts 原话）'

function stepFor(levelId: LevelId): G2U3SnapshotStep {
  const level = L04_LEVELS[levelId]
  const negatives: Record<LevelId, string[]> = {
    explore: [demoText(), UNCONNECTED, EMPTY],
    solve: [buggyText(), UNCONNECTED, SINGLE],
    transferPoints: [
      `照抄上一关“得分+1”：每碰一次只加 1 分，本关要求碰一次加 ${level.points} 分，任务 FAIL——落在地上的蓝球还是不能得分（contract.ts 第三关 A 任务原话：上一关每个球加 1 分，这一关要加 2 分）`,
      buggyText(),
      UNCONNECTED,
    ],
    transferSlow: [
      `照抄上一关“重复 40 次”：球速 ${level.ballSpeed} 时红球第 41 帧才碰到篮子，40 次检查不够，检查结束时球还没落到篮子上，红球 0 分（reference.ts FIRST_TOUCH_FRAME 实测：速度 5 → 第 41 帧；contract.ts 第三关 B 提示原话）`,
      buggyText(),
      UNCONNECTED,
    ],
  }
  return {
    id: levelId,
    positiveExamples: positiveExamples(level),
    negativeExamples: negatives[levelId],
  }
}

export const g2u3L04SnapshotSteps: G2U3SnapshotStep[] =
  L04_LEVEL_ORDER.map(stepFor)
