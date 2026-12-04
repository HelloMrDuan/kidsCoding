// SYS-105 schema gate：G2-U3-L03《随机出现的礼物》的正反例。
//
// 写法与 A0-U1-L01 的 a0u1L01SnapshotSteps 完全一致：正例取自本课自己的
// 数据，反例取自本课自己写明的毛病程序——都不是现编的例子。
// - 正例：reference.ts alternativeBounds 枚举的合法上下界（真实 VM
//   判定“知识证据”只认上下界），写成重复 10 次取随机数的真实程序；
// - 反例：build-starter.ts 的演示/毛病程序与 studio-core.test.ts
//   判定用例的原话（演示关固定程序、上下界过宽、写死一个数、
//   未连接积木、无循环、迁移关照抄上一关）。
// 新试玩课不能进历史欠账名单（名单只能减少），所以必须在这里给出
// 真实的正反例，否则 lesson-schema.test.ts 的“the real repository
// passes”会报 missing_examples。

import { L03_DEMO_FROM, L03_DEMO_REPEAT, L03_DEMO_TO } from './contract'
import {
  L03_LEVELS,
  L03_LEVEL_ORDER,
  L03_PARAMS,
  type LevelId,
  type LevelParams,
} from './params'
import { alternativeBounds, describeProgram } from './reference'
import type { Program } from './program'

export type G2U3SnapshotStep = {
  id: string
  /** 本课自己的正确做法：合法上下界写成的真实程序。 */
  positiveExamples: string[]
  /** 本课自己写明的错误做法：演示/毛病程序与判定用例的原话。 */
  negativeExamples: string[]
}

/** 合法上下界写成的程序：重复 10 次，每次取该范围内的随机数。 */
function legalProgram(from: number, to: number): Program {
  return {
    scripts: [
      {
        hat: 'flag',
        body: [
          {
            t: 'repeat',
            times: L03_PARAMS.requiredDraws,
            body: [{ t: 'randomx', from, to }],
          },
        ],
      },
    ],
  }
}

/** 一关的正例：alternativeBounds 枚举的全部合法上下界，各写成一段真实程序。 */
function positiveExamples(level: LevelParams): string[] {
  return alternativeBounds(level).map(
    ({ from, to }) =>
      `${describeProgram(legalProgram(from, to))}\n上下界 ${from}～${to} 在要求范围 ${level.allowedMin}～${level.allowedMax} 内（reference.ts alternativeBounds 枚举的合法上下界）`,
  )
}

/** 演示关固定程序（contract.ts 的演示上下界）：故意过宽，真实运行跑出范围。 */
function demoProgramText(): string {
  return describeProgram({
    scripts: [
      {
        hat: 'flag',
        body: [
          {
            t: 'repeat',
            times: L03_DEMO_REPEAT,
            body: [{ t: 'randomx', from: L03_DEMO_FROM, to: L03_DEMO_TO }],
          },
        ],
      },
    ],
  })
}

const FIXED_NUMBER =
  '写死一个数（上下界都是 0）：10 次位置全相同，任务/知识 FAIL（studio-core.test.ts 原话）'
const UNCONNECTED =
  '未连接积木：真实执行 0 次取值，任务/知识 FAIL（studio-core.test.ts 原话）'
const NO_LOOP =
  '无循环（只取一次）：舞台/任务 FAIL、知识 PASS（studio-core.test.ts 原话）'

function stepFor(levelId: LevelId): G2U3SnapshotStep {
  const level = L03_LEVELS[levelId]
  const negatives: Record<LevelId, string[]> = {
    explore: [
      `${demoProgramText()}：上下界 ${L03_DEMO_FROM}～${L03_DEMO_TO} 超出要求范围 ${level.allowedMin}～${level.allowedMax}，固定种子运行 10 次里 3 次跑出范围、跑到舞台之外，三层全 FAIL（studio-core.test.ts“演示关”用例原话）`,
      FIXED_NUMBER,
      UNCONNECTED,
    ],
    solve: [
      '毛病程序（上下界 -200～200 超出要求）：知识证据 FAIL——只看上下界，不靠这一次的运气（build-starter.ts L03_BUGGY_PROGRAM；studio-core.test.ts 原话）',
      FIXED_NUMBER,
      UNCONNECTED,
      NO_LOOP,
    ],
    transferRight: [
      `照抄上一关 ${L03_LEVELS.solve.allowedMin}～${L03_LEVELS.solve.allowedMax} 不通过（本关要求 ${level.allowedMin}～${level.allowedMax}，下界超出范围）：知识证据 FAIL（studio-core.test.ts“迁移关 transferRight”用例原话）`,
      FIXED_NUMBER,
      UNCONNECTED,
    ],
    transferMiddle: [
      `照抄上一关 ${L03_LEVELS.solve.allowedMin}～${L03_LEVELS.solve.allowedMax} 不通过（本关要求 ${level.allowedMin}～${level.allowedMax}，上下界都超出范围）：知识证据 FAIL（judge.ts 只看上下界；contract.ts“范围窄了很多”）`,
      FIXED_NUMBER,
      UNCONNECTED,
    ],
  }
  return {
    id: levelId,
    positiveExamples: positiveExamples(level),
    negativeExamples: negatives[levelId],
  }
}

export const g2u3L03SnapshotSteps: G2U3SnapshotStep[] =
  L03_LEVEL_ORDER.map(stepFor)
