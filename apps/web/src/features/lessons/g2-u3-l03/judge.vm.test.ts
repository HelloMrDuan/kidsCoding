// 判定矩阵：每个程序都在**真实 scratch-vm**里跑，判定读真实运行轨迹。
// 不 mock VM。边界行只断言与运气无关的结论（知识证据由真实
// “取随机数”收到的上下界决定；位置的范围由 VM 保证）。
import { describe, expect, it } from 'vitest'

import { judgeRun, predictionOutcome, type RunTrace } from './judge'
import { L03_LEVELS, type LevelId } from './params'
import type { Block, Program } from './program'
import { buildStarterSb3 } from './studio/build-starter'
import { runProjectTrace } from './studio/run-trace'

const flag = (...body: Block[]): Program => ({
  scripts: [{ hat: 'flag', body }],
})
const draw10 = (from: number, to: number): Program =>
  flag({ t: 'repeat', times: 10, body: [{ t: 'randomx', from, to }] })

async function judged(program: Program, levelId: LevelId = 'solve') {
  const level = L03_LEVELS[levelId]
  const sb3 = await buildStarterSb3(program, level)
  const trace = await runProjectTrace(sb3, {
    levelId,
    runId: 1,
    fingerprint: 'test',
  })
  const j = judgeRun(trace, level)
  if (j.status !== 'judged') throw new Error('expected judged, got ' + j.reason)
  return { trace, j }
}

describe('真实 VM 轨迹：知识证据边界矩阵（只看上下界，与运气无关）', () => {
  it('solve 上下界恰好等于要求范围 -180～180：三层全过', async () => {
    const { trace, j } = await judged(draw10(-180, 180))
    expect(trace.draws).toHaveLength(10)
    expect(trace.draws.every((d) => d.from === -180 && d.to === 180)).toBe(true)
    expect(j.stage.passed).toBe(true)
    expect(j.task.passed).toBe(true)
    expect(j.knowledge.passed).toBe(true)
    expect(j.passed).toBe(true)
  })

  it('solve 上下界各宽 1（-181～181）：知识证据不通过，写明超出的上下界', async () => {
    const { j } = await judged(draw10(-181, 181))
    expect(j.knowledge.passed).toBe(false)
    expect(j.knowledge.line).toContain('-181～181')
    expect(j.passed).toBe(false)
  })

  it('solve 宽度恰好等于要求范围的一半（-90～90，宽 180）：知识证据通过', async () => {
    const { j } = await judged(draw10(-90, 90))
    expect(j.knowledge.passed).toBe(true)
    expect(j.passed).toBe(true)
  })

  it('solve 宽度比一半少 1（-89～89，宽 178）：知识证据不通过，写明太窄', async () => {
    const { j } = await judged(draw10(-89, 89))
    expect(j.knowledge.passed).toBe(false)
    expect(j.knowledge.line).toContain('太窄')
    expect(j.passed).toBe(false)
  })

  it('transferMiddle 宽度恰好等于一半（-30～30，宽 60）：知识证据通过', async () => {
    const { j } = await judged(draw10(-30, 30), 'transferMiddle')
    expect(j.knowledge.passed).toBe(true)
    expect(j.passed).toBe(true)
  })

  it('transferMiddle 宽度比一半少 1（0～59，宽 59）：知识证据不通过', async () => {
    const { j } = await judged(draw10(0, 59), 'transferMiddle')
    expect(j.knowledge.passed).toBe(false)
    expect(j.passed).toBe(false)
  })

  it('transferRight 照抄上一关 -180～180：知识证据不通过；改成 0～180 通过', async () => {
    const copied = await judged(draw10(-180, 180), 'transferRight')
    expect(copied.j.knowledge.passed).toBe(false)
    expect(copied.j.passed).toBe(false)
    const fixed = await judged(draw10(0, 180), 'transferRight')
    expect(fixed.j.passed).toBe(true)
  })
})

describe('真实 VM 轨迹：预测对照只描述这一次的放置', () => {
  it('演示关：10 次里 3 次跑出范围，礼物跑到了舞台之外', async () => {
    const demo = draw10(-300, 300)
    const level = L03_LEVELS.explore
    const sb3 = await buildStarterSb3(demo, level)
    const trace = await runProjectTrace(sb3, {
      levelId: 'explore',
      runId: 1,
      fingerprint: 'test',
    })
    expect(trace.seeded).toBe(true)
    expect(predictionOutcome(trace, level)).toEqual({
      total: 10,
      outside: 3,
      beyondStage: true,
    })
  })
})

describe('未判定的情形', () => {
  function baseTrace(over: Partial<RunTrace>): RunTrace {
    return {
      levelId: 'solve',
      runId: 1,
      fingerprint: 'test',
      endedBy: 'finished',
      framesRun: 11,
      seeded: false,
      draws: [],
      placements: [],
      ...over,
    }
  }

  it('运行被停止：不判定', () => {
    const j = judgeRun(
      baseTrace({ endedBy: 'stopped' }),
      L03_LEVELS.solve,
    )
    expect(j.status).toBe('not-judged')
    if (j.status === 'not-judged') expect(j.reason).toContain('停止')
  })

  it('超过帧上限：不判定，不静默通过也不静默失败', () => {
    const j = judgeRun(
      baseTrace({ endedBy: 'frameCap', framesRun: 150 }),
      L03_LEVELS.solve,
    )
    expect(j.status).toBe('not-judged')
    if (j.status === 'not-judged') expect(j.reason).toContain('太久')
  })

  it('出错的运行：不判定，写明原因', () => {
    const j = judgeRun(
      baseTrace({ endedBy: 'error', error: '角色丢失' }),
      L03_LEVELS.solve,
    )
    expect(j.status).toBe('not-judged')
    if (j.status === 'not-judged') expect(j.reason).toContain('角色丢失')
  })
})
