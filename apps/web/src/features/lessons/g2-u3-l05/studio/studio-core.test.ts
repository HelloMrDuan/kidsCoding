/**
 * OPS-074 核心链路测试：真实 .sb3 生成 → 真实 Scratch VM 运行 →
 * 本课既有的 judge.ts 三层判定。与 judge.vm.test.ts（真实 VM +
 * node-vm-runner）同一期望值，不另编数字：
 * - 参考程序：三层全 PASS，广播在第 300–320 帧，得分 19；
 * - 毛病程序（固定重复 15 次）：timeLeft 最低 -5，三层全 FAIL；
 * - 固定重复 10 次：行为和标准做法完全一样，舞台与任务通过，
 *   只有知识证据能看出区别；
 * - 未连接积木：真实执行 0 次广播，三层 FAIL；
 * - 先减后等：第一帧读到的 timeLeft 已经是 9，任务 FAIL（没从
 *   10 秒开始），知识 PASS。
 */

import { describe, expect, it } from 'vitest'

import { judgeRun } from '../judge'
import { L05_LEVELS, type LevelId } from '../params'
import type { Block, Program } from '../program'
import {
  buildStarterSb3,
  L05_BUGGY_PROGRAM,
  L05_REFERENCE_PROGRAM,
} from './build-starter'
import { runProjectTrace } from './run-trace'

const flag = (...body: Block[]): Program => ({
  scripts: [{ hat: 'flag', body }],
})
const set = (value: number): Block => ({ t: 'setTime', value })
const wait = (secs = 1): Block => ({ t: 'wait', secs })
const dec = (by = 1): Block => ({ t: 'decrease', by })
const over: Block = { t: 'broadcast' }
const until = (...body: Block[]): Block => ({
  t: 'untilZero',
  body: body as never,
})
const rep = (times: number, ...body: Block[]): Block => ({
  t: 'repeat',
  times,
  body: body as never,
})

async function judgeProgram(program: Program, levelId: LevelId = 'solve') {
  const sb3 = await buildStarterSb3(program)
  const trace = await runProjectTrace(sb3, {
    levelId,
    runId: 1,
    fingerprint: 'test',
  })
  return { trace, judgment: judgeRun(trace, L05_LEVELS[levelId]) }
}

describe('OPS-074 run-trace + judge（真实 VM）', () => {
  it('参考程序：三层全过，广播在 300–320 帧，归零时得分 19，判断真实求值过', async () => {
    const { trace, judgment } = await judgeProgram(L05_REFERENCE_PROGRAM)
    expect(trace.endedBy).toBe('finished')
    expect(Math.max(...trace.frames.map((f) => f.timeLeft))).toBe(10)
    expect(Math.min(...trace.frames.map((f) => f.timeLeft))).toBe(0)
    expect(trace.frames[trace.frames.length - 1].timeLeft).toBe(0)
    expect(trace.broadcasts).toHaveLength(1)
    expect(trace.broadcasts[0]).toBeGreaterThanOrEqual(300)
    expect(trace.broadcasts[0]).toBeLessThanOrEqual(320)
    const scoreAtOver = trace.frames.find(
      (f) => f.frame === trace.broadcasts[0],
    )!.score
    expect(scoreAtOver).toBe(19)
    expect(
      trace.frames
        .filter((f) => f.frame > trace.broadcasts[0])
        .every((f) => f.score === scoreAtOver),
    ).toBe(true)
    expect(trace.checks.length).toBeGreaterThan(0)
    expect(trace.checks[trace.checks.length - 1].result).toBe(true)
    expect(judgment.status).toBe('judged')
    if (judgment.status !== 'judged') return
    expect(judgment.stage.passed).toBe(true)
    expect(judgment.task.passed).toBe(true)
    expect(judgment.knowledge.passed).toBe(true)
    expect(judgment.passed).toBe(true)
  })

  it('毛病程序（固定重复 15 次）：timeLeft 变成 -5；舞台、任务、知识证据都不通过', async () => {
    const { trace, judgment } = await judgeProgram(L05_BUGGY_PROGRAM)
    expect(Math.min(...trace.frames.map((f) => f.timeLeft))).toBe(-5)
    expect(judgment.status).toBe('judged')
    if (judgment.status !== 'judged') return
    expect(judgment.stage.passed).toBe(false)
    expect(judgment.stage.line).toContain('-5')
    expect(judgment.task.passed).toBe(false)
    expect(judgment.task.line).toContain('负数')
    expect(judgment.knowledge.passed).toBe(false)
    expect(judgment.passed).toBe(false)
  })

  it('未连接积木：广播 0 次，三层 FAIL', async () => {
    const unconnected: Program = {
      scripts: [
        {
          hat: null,
          body: [set(10), until(wait(), dec()), over],
        },
      ],
    }
    const { trace, judgment } = await judgeProgram(unconnected)
    expect(trace.broadcasts).toHaveLength(0)
    expect(judgment.status).toBe('judged')
    if (judgment.status !== 'judged') return
    expect(judgment.stage.passed).toBe(false)
    expect(judgment.task.passed).toBe(false)
    expect(judgment.knowledge.passed).toBe(false)
    expect(judgment.passed).toBe(false)
  })

  it('固定重复 10 次，起点也是 10：行为和标准做法完全一样，舞台与任务通过，只有知识证据能看出区别', async () => {
    const { judgment } = await judgeProgram(
      flag(set(10), rep(10, wait(), dec()), over),
    )
    expect(judgment.status).toBe('judged')
    if (judgment.status !== 'judged') return
    expect(judgment.stage.passed).toBe(true)
    expect(judgment.task.passed).toBe(true)
    expect(judgment.knowledge.passed).toBe(false)
    expect(judgment.passed).toBe(false)
  })

  it('先减后等：舞台 PASS、任务 FAIL（没从 10 秒开始）、知识 PASS', async () => {
    const { trace, judgment } = await judgeProgram(
      flag(set(10), until(dec(), wait()), over),
    )
    expect(Math.max(...trace.frames.map((f) => f.timeLeft))).toBe(9)
    expect(judgment.status).toBe('judged')
    if (judgment.status !== 'judged') return
    expect(judgment.stage.passed).toBe(true)
    expect(judgment.task.passed).toBe(false)
    expect(judgment.task.line).toContain('10 秒')
    expect(judgment.knowledge.passed).toBe(true)
    expect(judgment.passed).toBe(false)
  })

  it('第一关演示程序在 explore 关运行：timeLeft 最低 -5，舞台 FAIL、知识 FAIL', async () => {
    const demo: Program = {
      scripts: [
        {
          hat: 'flag',
          body: [set(10), rep(15, wait(), dec()), over],
        },
      ],
    }
    const { trace, judgment } = await judgeProgram(demo, 'explore')
    expect(Math.min(...trace.frames.map((f) => f.timeLeft))).toBe(-5)
    expect(judgment.status).toBe('judged')
    if (judgment.status !== 'judged') return
    expect(judgment.stage.passed).toBe(false)
    expect(judgment.knowledge.passed).toBe(false)
  })

  it('迁移关：改成 6 秒三层通过（参考程序换起点）', async () => {
    const six: Program = {
      scripts: [
        {
          hat: 'flag',
          body: [set(6), until(wait(), dec()), over],
        },
      ],
    }
    const { trace, judgment } = await judgeProgram(six, 'transferShort')
    expect(Math.max(...trace.frames.map((f) => f.timeLeft))).toBe(6)
    expect(judgment.status).toBe('judged')
    if (judgment.status !== 'judged') return
    expect(judgment.passed).toBe(true)
  })
})
