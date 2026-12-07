// 判定矩阵：每个程序都在**真实 scratch-vm** 里跑，判定读真实运行轨迹。
// 不 mock VM。Node 边界与 L06 的 judge.vm.test.ts 相同：Node 没有
// 渲染器，sensing_touchingobject 恒为 false，所以这里**不测碰撞记分**——
// 只测不依赖碰撞的真实行为：无条件加分、空程序、散积木、隐藏、
// 检查与得分的按球配对。碰撞记分的真实证据在浏览器 E2E
// （tests/e2e/g2-u3-l04-vm.spec.ts，真实 Chrome + 真实渲染器）。
// 数字取自本课 studio/run-trace.ts 在 Node 真实 VM 上的实测（两次运行逐字一致）。
import { describe, expect, it } from 'vitest'

import { judgeRun, type RunTrace } from './judge'
import { L04_LEVELS, type LevelId } from './params'
import type { Block, Program } from './program'
import { buildStarterSb3 } from './studio/build-starter'
import { runProjectTrace } from './studio/run-trace'

const flag = (...body: Block[]): Program => ({ scripts: [{ hat: 'flag', body }] })
const score = (by: number): Block => ({ t: 'score', by })
const hide: Block = { t: 'hide' }
const iftouch = (...body: Array<Block & { t: 'score' | 'hide' }>): Block => ({ t: 'iftouch', body })
const repeat = (times: number, ...body: Block[]): Block => ({ t: 'repeat', times, body: body as never })
/** 标准做法：重复 times 次 { 如果〈碰到 篮子？〉那么 { 将 得分 增加 by；隐藏 } } */
const standard = (times: number, by = 1): Program => flag(repeat(times, iftouch(score(by) as never, hide as never)))

async function judged(program: Program, levelId: LevelId = 'solve') {
  const sb3 = await buildStarterSb3(program, L04_LEVELS[levelId])
  const trace = await runProjectTrace(sb3, { levelId, runId: 1, fingerprint: 'test' })
  const j = judgeRun(trace, L04_LEVELS[levelId])
  if (j.status !== 'judged') throw new Error('expected judged, got ' + j.reason)
  return { trace, j }
}

describe('真实 VM 轨迹：毛病程序（Node 即可复现）', () => {
  it('没有“如果”：重复 40 次 { 得分+1 } → 两个球都被加了分，最终得分 80，三层全不通过', async () => {
    const { trace, j } = await judged(flag(repeat(40, score(1))))
    expect(trace.finalScore).toBe(80)
    expect(trace.scores.filter((s) => s.ball === '红球')).toHaveLength(40)
    expect(trace.scores.filter((s) => s.ball === '蓝球')).toHaveLength(40)
    expect(j.stage.passed).toBe(false)
    expect(j.task.passed).toBe(false)
    expect(j.task.line).toContain('蓝球也被加了')
    expect(j.knowledge.passed).toBe(false)
    expect(j.knowledge.line).toContain('没有用到判断')
    expect(j.passed).toBe(false)
  })

  it('没有“如果”，只加一次（不在重复里）：红蓝各加 1 分，最终得分 2', async () => {
    const { trace, j } = await judged(flag(score(1)))
    expect(trace.finalScore).toBe(2)
    expect(j.stage.passed).toBe(false)
    expect(j.task.line).toContain('蓝球也被加了 1 次')
    expect(j.knowledge.line).toContain('没有用到判断')
    expect(j.passed).toBe(false)
  })

  it('有检查但得分在条件外：重复 40 次 { 如果{隐藏}；得分+1 } → 80 次加分在 Node 里全都没被条件挡住', async () => {
    // 浏览器里是 79 次（有 1 次加分落在检查为真的同一帧）；Node 里检查恒为 false，所以是 80 次。
    const { trace, j } = await judged(flag(repeat(40, iftouch(hide as never), score(1))))
    expect(trace.finalScore).toBe(80)
    expect(trace.scores).toHaveLength(80)
    expect(j.knowledge.passed).toBe(false)
    expect(j.knowledge.line).toContain('共 80 次加分没有被条件挡住')
    expect(j.passed).toBe(false)
  })

  it('隐藏写在“如果”外面：两个球第 1 帧就被隐藏，什么都碰不到，得 0 分', async () => {
    const { trace, j } = await judged(flag(repeat(40, iftouch(score(1) as never), hide)))
    expect(trace.hides).toHaveLength(80)
    expect(trace.visible).toEqual({ 红球: false, 蓝球: false })
    expect(trace.finalScore).toBe(0)
    expect(j.knowledge.line).toContain('检查的次数可能不够')
    expect(j.passed).toBe(false)
  })
})

describe('真实 VM 轨迹：标准做法的 Node 边界', () => {
  it('标准做法在 Node 里得 0 分：检查 80 次全为 false——不是程序错，是 Node 看不见碰撞；浏览器 E2E 里这一程序三层全过', async () => {
    const { trace, j } = await judged(standard(40))
    expect(trace.checks).toHaveLength(80)
    expect(trace.checks.every((c) => !c.result)).toBe(true)
    expect(trace.scores).toHaveLength(0)
    expect(trace.finalScore).toBe(0)
    expect(j.stage.passed).toBe(false)
    expect(j.task.line).toContain('一次分都没有加')
    expect(j.knowledge.line).toContain('检查的次数可能不够')
    expect(j.passed).toBe(false)
  })

  it('迁移 A：标准做法加 2 分，在 Node 里同样得 0 分（本关要求 2 分）', async () => {
    const { trace, j } = await judged(standard(40, 2), 'transferPoints')
    expect(trace.finalScore).toBe(0)
    expect(j.stage.line).toContain('本关要求是 2 分')
    expect(j.passed).toBe(false)
  })

  it('迁移 B：标准做法重复 40 次，在 Node 里检查 80 次全为 false，得 0 分', async () => {
    const { trace, j } = await judged(standard(40), 'transferSlow')
    expect(trace.checks).toHaveLength(80)
    expect(trace.finalScore).toBe(0)
    expect(j.passed).toBe(false)
  })
})

describe('真实 VM 轨迹：空程序与散积木', () => {
  it('空程序：没有检查、没有得分，三层都不通过', async () => {
    const { trace, j } = await judged({ scripts: [] })
    expect(trace.checks).toHaveLength(0)
    expect(trace.scores).toHaveLength(0)
    expect(j.stage.passed).toBe(false)
    expect(j.task.passed).toBe(false)
    expect(j.knowledge.passed).toBe(false)
    expect(j.knowledge.line).toContain('没有用到判断')
  })

  it('只有绿旗：和空程序一样', async () => {
    const { j } = await judged(flag())
    expect(j.passed).toBe(false)
    expect(j.knowledge.passed).toBe(false)
  })

  it('散积木不会运行：没接绿旗的重复加分一次都不执行，和空程序一样', async () => {
    const { trace, j } = await judged({
      scripts: [{ hat: null, body: [repeat(40, score(1))] }],
    })
    expect(trace.scores).toHaveLength(0)
    expect(trace.finalScore).toBe(0)
    expect(j.passed).toBe(false)
  })
})

describe('未判定的情形', () => {
  it('运行中被停止：不判定', () => {
    const t: RunTrace = {
      levelId: 'solve', runId: 1, fingerprint: '', endedBy: 'stopped',
      framesRun: 10, checks: [], scores: [], hides: [], finalScore: 0,
      visible: { 红球: true, 蓝球: true },
    }
    const j = judgeRun(t, L04_LEVELS.solve)
    expect(j.status).toBe('not-judged')
    if (j.status === 'not-judged') expect(j.reason).toContain('被停止')
  })

  it('超过帧上限：不判定，不静默通过也不静默失败', () => {
    const t: RunTrace = {
      levelId: 'solve', runId: 1, fingerprint: '', endedBy: 'frameCap',
      framesRun: 150, checks: [], scores: [], hides: [], finalScore: 0,
      visible: { 红球: true, 蓝球: true },
    }
    const j = judgeRun(t, L04_LEVELS.solve)
    expect(j.status).toBe('not-judged')
    if (j.status === 'not-judged') expect(j.reason).toContain('太久')
  })

  it('出错的运行：不判定，写明原因', () => {
    const t: RunTrace = {
      levelId: 'solve', runId: 1, fingerprint: '', endedBy: 'error',
      error: '造型没有就绪', framesRun: 0, checks: [], scores: [], hides: [],
      finalScore: 0, visible: { 红球: true, 蓝球: true },
    }
    const j = judgeRun(t, L04_LEVELS.solve)
    expect(j.status).toBe('not-judged')
    if (j.status === 'not-judged') expect(j.reason).toContain('造型没有就绪')
  })
})
