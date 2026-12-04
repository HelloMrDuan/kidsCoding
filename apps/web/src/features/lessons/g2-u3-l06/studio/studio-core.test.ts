/**
 * OPS-075 核心链路测试：真实 .sb3 生成 → 真实 Scratch VM 运行 →
 * 本课既有 judge.ts 三层判定。期望值来自本课已验证的
 * judge.vm.test.ts（testing/node-vm-runner，同一轨迹采集做法），
 * 不是静态数积木：
 * - 参考做法：Node 下无渲染器，检查恒为 false、不得分，倒计时
 *   结束收尾——舞台/任务/知识三层全 PASS（任务层是“没有违反
 *   任何规则”，不是“接住了”）；
 * - 毛病程序（记分在“如果”外）：得分很快冲到获胜线，但每一次
 *   记分都查无实据，任务 FAIL；
 * - 未连接积木：真实执行 0 次出生，知识 FAIL；
 * - 只出生一颗：舞台/任务 PASS、知识 FAIL（出生太少，看不出
 *   随机每次都不一样）；
 * - 探索关演示程序：一局出生多颗、多个不同位置，倒计时结束。
 *
 * 边界与 judge.vm.test.ts 相同：Node 没有渲染器，碰撞记分的
 * 真实行为由浏览器 E2E 验证，这里不测碰撞。
 */

import { describe, expect, it } from 'vitest'

import { judgeRun, predictionOutcome } from '../judge'
import { L06_LEVELS, type LevelId } from '../params'
import type { Program } from '../program'
import { buggyProgram, referenceProgram } from '../reference'
import {
  buildStarterSb3,
  L06_BUGGY_PROGRAM,
  L06_REFERENCE_PROGRAM,
} from './build-starter'
import { runProjectTrace } from './run-trace'

const TIMEOUT = 60000

async function judgeProgram(program: Program, levelId: LevelId = 'solve') {
  const level = L06_LEVELS[levelId]
  const sb3 = await buildStarterSb3(program, level)
  const trace = await runProjectTrace(sb3, {
    levelId,
    runId: 1,
    fingerprint: 'test',
  })
  return { trace, judgment: judgeRun(trace, level) }
}

describe('OPS-075 run-trace + judge（真实 VM）', () => {
  it('参考做法：三层全过，倒计时结束收尾，出生都来自真实随机求值', async () => {
    const { trace, judgment } = await judgeProgram(L06_REFERENCE_PROGRAM)
    expect(trace.endedBy).toBe('finished')
    expect(trace.endReason).toBe('timeup')
    expect(trace.finalTimeLeft).toBeLessThan(1)
    expect(trace.spawns.length).toBeGreaterThanOrEqual(5)
    expect(trace.randoms.length).toBe(trace.spawns.length)
    for (const sp of trace.spawns) {
      expect(
        trace.randoms.some((r) => r.frame === sp.frame && r.value === sp.x),
      ).toBe(true)
    }
    expect(new Set(trace.spawns.map((s) => s.x)).size).toBeGreaterThanOrEqual(3)
    expect(judgment.status).toBe('judged')
    if (judgment.status !== 'judged') return
    expect(judgment.stage.passed).toBe(true)
    expect(judgment.task.passed).toBe(true)
    expect(judgment.knowledge.passed).toBe(true)
    expect(judgment.passed).toBe(true)
  }, TIMEOUT)

  it('毛病程序（记分在“如果”外）：得分冲到获胜线，任务 FAIL、总 FAIL', async () => {
    const { trace, judgment } = await judgeProgram(
      buggyProgram(L06_LEVELS.transferFix),
      'transferFix',
    )
    expect(trace.endReason).toBe('win')
    expect(trace.scores.length).toBeGreaterThanOrEqual(5)
    expect(trace.checks.every((c) => !c.result)).toBe(true)
    expect(judgment.status).toBe('judged')
    if (judgment.status !== 'judged') return
    expect(judgment.task.passed).toBe(false)
    expect(judgment.passed).toBe(false)
  }, TIMEOUT)

  it('未连接积木：真实执行 0 次出生，知识 FAIL', async () => {
    const unconnected: Program = {
      scripts: [
        {
          hat: null,
          body: [
            {
              t: 'forever',
              body: [
                { t: 'spawn' },
                { t: 'repeat', times: 33, body: [{ t: 'fall' }] },
              ],
            },
          ],
        },
      ],
    }
    const { trace, judgment } = await judgeProgram(unconnected)
    expect(trace.spawns.length).toBe(0)
    expect(judgment.status).toBe('judged')
    if (judgment.status !== 'judged') return
    expect(judgment.knowledge.passed).toBe(false)
    expect(judgment.passed).toBe(false)
  }, TIMEOUT)

  it('只出生一颗：舞台/任务 PASS、知识 FAIL（出生太少看不出随机）', async () => {
    const oneFruit: Program = {
      scripts: [
        {
          hat: 'flag',
          body: [
            { t: 'spawn' },
            {
              t: 'repeat',
              times: 33,
              body: [
                { t: 'fall' },
                { t: 'iftouch', body: [{ t: 'score', by: 1 }, { t: 'hide' }] },
              ],
            },
            { t: 'hide' },
          ],
        },
      ],
    }
    const { trace, judgment } = await judgeProgram(oneFruit)
    expect(trace.spawns.length).toBe(1)
    expect(judgment.status).toBe('judged')
    if (judgment.status !== 'judged') return
    expect(judgment.stage.passed).toBe(true)
    expect(judgment.task.passed).toBe(true)
    expect(judgment.knowledge.passed).toBe(false)
    expect(judgment.passed).toBe(false)
  }, TIMEOUT)

  it('第一关演示程序在 explore 关运行：多颗出生、多个不同位置，倒计时结束', async () => {
    const explore = L06_LEVELS.explore
    const sb3 = await buildStarterSb3(referenceProgram(explore), explore)
    const trace = await runProjectTrace(sb3, {
      levelId: 'explore',
      runId: 1,
      fingerprint: 'test',
    })
    const judgment = judgeRun(trace, explore)
    expect(trace.endReason).toBe('timeup')
    const outcome = predictionOutcome(trace)
    expect(outcome.spawns).toBeGreaterThanOrEqual(5)
    expect(outcome.distinctX).toBeGreaterThanOrEqual(3)
    expect(judgment.status).toBe('judged')
    if (judgment.status !== 'judged') return
    expect(judgment.knowledge.passed).toBe(true)
  }, TIMEOUT)

  it('同一程序两次运行的出生序列逐字一致（带种子可复现）', async () => {
    const a = await judgeProgram(L06_REFERENCE_PROGRAM)
    const b = await judgeProgram(L06_REFERENCE_PROGRAM)
    expect(b.trace.spawns).toEqual(a.trace.spawns)
    expect(b.trace.framesRun).toBe(a.trace.framesRun)
  }, TIMEOUT)

  it('第三关 A 初始作品就是毛病程序：buildLevelStarter 的判定与毛病程序一致', async () => {
    const sb3 = await buildStarterSb3(
      L06_BUGGY_PROGRAM,
      L06_LEVELS.transferFix,
    )
    const trace = await runProjectTrace(sb3, {
      levelId: 'transferFix',
      runId: 1,
      fingerprint: 'test',
    })
    const judgment = judgeRun(trace, L06_LEVELS.transferFix)
    expect(trace.endReason).toBe('win')
    expect(judgment.status).toBe('judged')
    if (judgment.status !== 'judged') return
    expect(judgment.task.passed).toBe(false)
  }, TIMEOUT)
})
