/**
 * OPS-072 核心链路测试：真实 .sb3 生成 → 真实 Scratch VM 运行 →
 * 本课既有 judge.ts 三层判定。与本课沙箱 E2E（tests/e2e/
 * g2-u3-l03-vm.spec.ts）的实测一一对应，期望值来自真实 VM：
 * - 参考程序：三层全 PASS，10 次真实“取随机数”都在循环内，
 *   10 次放置与取到的值逐个一致；
 * - 演示关：固定种子序列与 seeded-random.ts 独立算出的一致，
 *   10 次里 3 次跑出范围、礼物跑到舞台之外，三层全 FAIL；
 * - 毛病程序（上下界过宽）：知识证据 FAIL（只看上下界，不靠运气）；
 * - 写死一个数：位置全相同，任务/知识 FAIL；
 * - 未连接积木：真实执行 0 次取值，任务/知识 FAIL；
 * - 无循环（只取一次）：舞台/任务 FAIL、知识 PASS。
 */

import { describe, expect, it } from 'vitest'

import { judgeRun, predictionOutcome } from '../judge'
import { L03_LEVELS, L03_PARAMS, type LevelId } from '../params'
import type { Program } from '../program'
import { seededSequence } from '../seeded-random'
import {
  buildStarterSb3,
  L03_BUGGY_PROGRAM,
  L03_DEMO_PROGRAM,
  L03_REFERENCE_PROGRAM,
} from './build-starter'
import { runProjectTrace } from './run-trace'

async function judgeProgram(program: Program, levelId: LevelId = 'solve') {
  const level = L03_LEVELS[levelId]
  const sb3 = await buildStarterSb3(program, level)
  const trace = await runProjectTrace(sb3, {
    levelId,
    runId: 1,
    fingerprint: 'test',
  })
  return { trace, judgment: judgeRun(trace, level) }
}

describe('OPS-072 run-trace + judge（真实 VM）', () => {
  it('参考程序：三层全过，10 次真实取值都在循环内，10 次放置与取值逐个一致', async () => {
    const { trace, judgment } = await judgeProgram(L03_REFERENCE_PROGRAM)
    expect(trace.endedBy).toBe('finished')
    expect(trace.seeded).toBe(false)
    expect(trace.draws).toHaveLength(10)
    expect(trace.placements).toHaveLength(10)
    for (const d of trace.draws) {
      expect(d).toMatchObject({ from: -180, to: 180, inLoop: true })
      expect(d.value).toBeGreaterThanOrEqual(-180)
      expect(d.value).toBeLessThanOrEqual(180)
      expect(Number.isInteger(d.value)).toBe(true)
    }
    expect(trace.placements.map((p) => p.x)).toEqual(
      trace.draws.map((d) => d.value),
    )
    expect(new Set(trace.placements.map((p) => p.x)).size).toBeGreaterThanOrEqual(
      L03_PARAMS.minDistinctPositions,
    )
    expect(judgment.status).toBe('judged')
    if (judgment.status !== 'judged') return
    expect(judgment.stage.passed).toBe(true)
    expect(judgment.task.passed).toBe(true)
    expect(judgment.knowledge.passed).toBe(true)
    expect(judgment.passed).toBe(true)
  })

  it('演示关：固定种子序列与独立算出的一致，3 次跑出范围、跑到舞台之外，三层全 FAIL', async () => {
    const { trace, judgment } = await judgeProgram(
      L03_DEMO_PROGRAM,
      'explore',
    )
    expect(trace.endedBy).toBe('finished')
    expect(trace.seeded).toBe(true)
    const expected = seededSequence(L03_PARAMS.demoSeed, -300, 300, 10)
    expect(expected).toEqual([-293, -263, 287, 120, 13, -57, -20, -156, 32, 138])
    expect(trace.draws.map((d) => d.value)).toEqual(expected)
    expect(trace.placements.map((p) => p.x)).toEqual(expected)
    expect(predictionOutcome(trace, L03_LEVELS.explore)).toEqual({
      total: 10,
      outside: 3,
      beyondStage: true,
    })
    expect(judgment.status).toBe('judged')
    if (judgment.status !== 'judged') return
    expect(judgment.stage.passed).toBe(false)
    expect(judgment.task.passed).toBe(false)
    expect(judgment.knowledge.passed).toBe(false)
    expect(judgment.passed).toBe(false)
  })

  it('毛病程序（上下界 -200～200 超出要求）：知识证据 FAIL——只看上下界，不靠这一次的运气', async () => {
    const { trace, judgment } = await judgeProgram(L03_BUGGY_PROGRAM)
    expect(trace.draws).toHaveLength(10)
    expect(trace.draws.every((d) => d.from === -200 && d.to === 200)).toBe(true)
    expect(judgment.status).toBe('judged')
    if (judgment.status !== 'judged') return
    expect(judgment.knowledge.passed).toBe(false)
    expect(judgment.knowledge.line).toContain('-200～200')
    expect(judgment.passed).toBe(false)
  })

  it('写死一个数（上下界都是 0）：舞台 PASS、任务/知识 FAIL', async () => {
    const fixed: Program = {
      scripts: [
        {
          hat: 'flag',
          body: [
            { t: 'repeat', times: 10, body: [{ t: 'randomx', from: 0, to: 0 }] },
          ],
        },
      ],
    }
    const { trace, judgment } = await judgeProgram(fixed)
    expect(trace.placements.map((p) => p.x)).toEqual(Array(10).fill(0))
    expect(judgment.status).toBe('judged')
    if (judgment.status !== 'judged') return
    expect(judgment.stage.passed).toBe(true)
    expect(judgment.task.passed).toBe(false)
    expect(judgment.task.line).toContain('1 个不同的位置')
    expect(judgment.knowledge.passed).toBe(false)
    expect(judgment.passed).toBe(false)
  })

  it('上下界颠倒（180～-180）：Scratch 会对调，知识证据 PASS、三层全过', async () => {
    const swapped: Program = {
      scripts: [
        {
          hat: 'flag',
          body: [
            { t: 'repeat', times: 10, body: [{ t: 'randomx', from: 180, to: -180 }] },
          ],
        },
      ],
    }
    const { trace, judgment } = await judgeProgram(swapped)
    expect(trace.draws.every((d) => d.value >= -180 && d.value <= 180)).toBe(true)
    expect(judgment.status).toBe('judged')
    if (judgment.status !== 'judged') return
    expect(judgment.knowledge.passed).toBe(true)
    expect(judgment.passed).toBe(true)
  })

  it('未连接积木：真实执行 0 次取值，任务/知识 FAIL', async () => {
    const unconnected: Program = {
      scripts: [
        { hat: null, body: [{ t: 'repeat', times: 10, body: [{ t: 'randomx', from: -180, to: 180 }] }] },
      ],
    }
    const { trace, judgment } = await judgeProgram(unconnected)
    expect(trace.draws.length).toBe(0)
    expect(trace.placements.length).toBe(0)
    expect(judgment.status).toBe('judged')
    if (judgment.status !== 'judged') return
    expect(judgment.task.passed).toBe(false)
    expect(judgment.knowledge.passed).toBe(false)
    expect(judgment.passed).toBe(false)
  })

  it('无循环（只取一次）：舞台/任务 FAIL、知识 PASS', async () => {
    const noLoop: Program = {
      scripts: [
        {
          hat: 'flag',
          body: [{ t: 'randomx', from: -180, to: 180 }],
        },
      ],
    }
    const { trace, judgment } = await judgeProgram(noLoop)
    expect(trace.draws).toHaveLength(1)
    expect(trace.draws[0].inLoop).toBe(false)
    expect(trace.placements).toHaveLength(1)
    expect(judgment.status).toBe('judged')
    if (judgment.status !== 'judged') return
    expect(judgment.stage.passed).toBe(false)
    expect(judgment.task.passed).toBe(false)
    expect(judgment.knowledge.passed).toBe(true)
    expect(judgment.passed).toBe(false)
  })

  it('迁移关 transferRight：照抄上一关 -180～180 不通过，改成 0～180 通过', async () => {
    const copied = await judgeProgram(L03_REFERENCE_PROGRAM, 'transferRight')
    expect(copied.judgment.status).toBe('judged')
    if (copied.judgment.status !== 'judged') return
    expect(copied.judgment.knowledge.passed).toBe(false)
    expect(copied.judgment.passed).toBe(false)

    const fixed: Program = {
      scripts: [
        {
          hat: 'flag',
          body: [
            { t: 'repeat', times: 10, body: [{ t: 'randomx', from: 0, to: 180 }] },
          ],
        },
      ],
    }
    const { judgment } = await judgeProgram(fixed, 'transferRight')
    expect(judgment.status).toBe('judged')
    if (judgment.status !== 'judged') return
    expect(judgment.passed).toBe(true)
  })
})
