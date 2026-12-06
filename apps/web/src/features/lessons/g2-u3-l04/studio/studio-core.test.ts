/**
 * OPS-073 核心链路测试：真实 .sb3 生成 → 真实 Scratch VM 运行 →
 * 本课既有的 judge.ts 三层判定。
 *
 * Node 边界（与 L06 的 judge.vm.test.ts 同款，如实记录）：
 * Node 没有 WebGL 渲染器，sensing_touchingobject 恒为 false，
 * 所以这里的“标准做法”在 Node 里得 0 分、三层全 FAIL——这不是
 * 程序错了，是 Node 看不见碰撞。标准做法真正通过的证据在浏览器
 * E2E（tests/e2e/g2-u3-l04-vm.spec.ts：重复 40 次标准做法得 1 分，
 * 三层全过）。Node 里只断言不依赖碰撞的真实行为：无条件加分、
 * 空程序、散积木、隐藏、轨迹结构与确定性。
 *
 * 期望值来自本文件同款 run-trace 在 Node 真实 VM 上的两次实测
 * （两次运行逐字一致），不是估算：
 * - 毛病程序（没有“如果”）：41 帧结束，最终得分 80，红球 40 次、
 *   蓝球 40 次，检查 0 次；
 * - 标准做法 / 演示程序：41 帧结束，检查 80 次（每球 40 次，每帧
 *   各 1 次）且全为 false，得分 0 次；
 * - 空程序 / 只加一次：32 帧结束（下落脚本 31 次 + 1 帧收尾）。
 */

import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'

import { judgeRun } from '../judge'
import { L04_LEVELS } from '../params'
import { EMPTY_PROGRAM, type Program } from '../program'
import {
  buildStarterSb3,
  L04_BUGGY_PROGRAM,
  L04_DEMO_PROGRAM,
  L04_REFERENCE_PROGRAM,
} from './build-starter'
import { runProjectTrace } from './run-trace'

const solve = L04_LEVELS.solve

async function judgeProgram(
  program: Program,
  levelId: 'explore' | 'solve' = 'solve',
) {
  const level = L04_LEVELS[levelId]
  const sb3 = await buildStarterSb3(program, level)
  const trace = await runProjectTrace(sb3, {
    levelId,
    runId: 1,
    fingerprint: 'test',
  })
  return { trace, judgment: judgeRun(trace, level) }
}

describe('OPS-073 run-trace + judge（真实 VM，Node 无渲染器）', () => {
  it('毛病程序（没有“如果”）：41 帧，最终得分 80，红球 40 次、蓝球 40 次，三层全 FAIL', async () => {
    const { trace, judgment } = await judgeProgram(L04_BUGGY_PROGRAM)
    expect(trace.endedBy).toBe('finished')
    expect(trace.framesRun).toBe(41)
    expect(trace.finalScore).toBe(80)
    expect(trace.scores.filter((s) => s.ball === '红球')).toHaveLength(40)
    expect(trace.scores.filter((s) => s.ball === '蓝球')).toHaveLength(40)
    expect(trace.checks).toHaveLength(0)
    expect(judgment.status).toBe('judged')
    if (judgment.status !== 'judged') return
    expect(judgment.stage.passed).toBe(false)
    expect(judgment.task.passed).toBe(false)
    expect(judgment.task.line).toContain('蓝球也被加了')
    expect(judgment.knowledge.passed).toBe(false)
    expect(judgment.knowledge.line).toContain('没有用到判断')
    expect(judgment.passed).toBe(false)
  })

  it('参考程序（标准做法）在 Node 里得 0 分：检查 80 次全为 false——碰撞证据只在浏览器 E2E', async () => {
    const { trace, judgment } = await judgeProgram(L04_REFERENCE_PROGRAM)
    expect(trace.endedBy).toBe('finished')
    expect(trace.framesRun).toBe(41)
    expect(trace.checks).toHaveLength(80)
    expect(trace.checks.every((c) => c.result === false)).toBe(true)
    // 每帧每球各检查 1 次（第 1～40 帧），与浏览器沙箱同一节奏。
    expect([...new Set(trace.checks.map((c) => c.frame))]).toEqual(
      Array.from({ length: 40 }, (_, i) => i + 1),
    )
    expect(trace.scores).toHaveLength(0)
    expect(trace.hides).toHaveLength(0)
    expect(trace.finalScore).toBe(0)
    expect(judgment.status).toBe('judged')
    if (judgment.status !== 'judged') return
    expect(judgment.stage.passed).toBe(false)
    expect(judgment.task.passed).toBe(false)
    expect(judgment.knowledge.passed).toBe(false)
    expect(judgment.knowledge.line).toContain('检查的次数可能不够')
    expect(judgment.passed).toBe(false)
  })

  it('第一关演示程序在 explore 关运行：检查 80 次全为 false，得 0 分（浏览器里是 8 分，见 E2E）', async () => {
    const { trace, judgment } = await judgeProgram(L04_DEMO_PROGRAM, 'explore')
    expect(trace.endedBy).toBe('finished')
    expect(trace.checks).toHaveLength(80)
    expect(trace.checks.every((c) => c.result === false)).toBe(true)
    expect(trace.scores).toHaveLength(0)
    expect(trace.finalScore).toBe(0)
    expect(judgment.status).toBe('judged')
    if (judgment.status !== 'judged') return
    expect(judgment.stage.passed).toBe(false)
    expect(judgment.knowledge.line).toContain('检查的次数可能不够')
  })

  it('空程序：32 帧结束，无检查、无得分、无隐藏，两球可见', async () => {
    const { trace, judgment } = await judgeProgram(EMPTY_PROGRAM)
    expect(trace.endedBy).toBe('finished')
    expect(trace.framesRun).toBe(32)
    expect(trace.checks).toHaveLength(0)
    expect(trace.scores).toHaveLength(0)
    expect(trace.hides).toHaveLength(0)
    expect(trace.finalScore).toBe(0)
    expect(trace.visible).toEqual({ 红球: true, 蓝球: true })
    expect(judgment.status).toBe('judged')
    if (judgment.status !== 'judged') return
    expect(judgment.knowledge.line).toContain('没有用到判断')
    expect(judgment.passed).toBe(false)
  })

  it('只加一次（不在重复里）：第 1 帧红蓝各加 1 分，最终得分 2', async () => {
    const single: Program = {
      scripts: [{ hat: 'flag', body: [{ t: 'score', by: 1 }] }],
    }
    const { trace, judgment } = await judgeProgram(single)
    expect(trace.endedBy).toBe('finished')
    expect(trace.framesRun).toBe(32)
    expect(trace.finalScore).toBe(2)
    expect(trace.scores).toHaveLength(2)
    expect(trace.scores.map((s) => s.frame)).toEqual([1, 1])
    expect(judgment.status).toBe('judged')
    if (judgment.status !== 'judged') return
    expect(judgment.task.line).toContain('蓝球也被加了 1 次')
    expect(judgment.knowledge.line).toContain('没有用到判断')
    expect(judgment.passed).toBe(false)
  })

  it('隐藏写在“如果”外面：两球第 1 帧起就被隐藏，80 次隐藏、得分 0、结束时都不可见', async () => {
    const hideOutside: Program = {
      scripts: [
        {
          hat: 'flag',
          body: [
            {
              t: 'repeat',
              times: 40,
              body: [
                { t: 'iftouch', body: [{ t: 'score', by: 1 }] },
                { t: 'hide' },
              ],
            },
          ],
        },
      ],
    }
    const { trace, judgment } = await judgeProgram(hideOutside)
    expect(trace.endedBy).toBe('finished')
    expect(trace.hides).toHaveLength(80)
    expect(trace.visible).toEqual({ 红球: false, 蓝球: false })
    expect(trace.scores).toHaveLength(0)
    expect(trace.finalScore).toBe(0)
    expect(judgment.status).toBe('judged')
    if (judgment.status !== 'judged') return
    expect(judgment.knowledge.line).toContain('检查的次数可能不够')
    expect(judgment.passed).toBe(false)
  })

  it('散积木（没接绿旗）不会运行：和空程序一样，得分 0', async () => {
    const unconnected: Program = {
      scripts: [
        {
          hat: null,
          body: [{ t: 'repeat', times: 40, body: [{ t: 'score', by: 1 }] }],
        },
      ],
    }
    const { trace, judgment } = await judgeProgram(unconnected)
    expect(trace.scores).toHaveLength(0)
    expect(trace.finalScore).toBe(0)
    expect(judgment.status).toBe('judged')
    if (judgment.status !== 'judged') return
    expect(judgment.passed).toBe(false)
  })

  it('同一程序跑两遍：轨迹完全相同（没有随机）', async () => {
    const a = await judgeProgram(L04_BUGGY_PROGRAM)
    const b = await judgeProgram(L04_BUGGY_PROGRAM)
    expect(b.trace).toEqual(a.trace)
  })

  it('角色改名：run-trace 抛错，不静默判定', async () => {
    const sb3 = await buildStarterSb3(L04_REFERENCE_PROGRAM, solve)
    const zip = await JSZip.loadAsync(sb3)
    const project = JSON.parse(await zip.file('project.json')!.async('string'))
    project.targets[2].name = '红球2'
    zip.file('project.json', JSON.stringify(project))
    const renamed = await zip.generateAsync({ type: 'arraybuffer' })
    await expect(
      runProjectTrace(renamed, {
        levelId: 'solve',
        runId: 1,
        fingerprint: 'test',
      }),
    ).rejects.toThrow('找不到')
  })

  it('OPS-073 收口 2：角色改名抛错后，下一次正常判定照常跑——失败的运行已释放 VM、不污染下一次', async () => {
    const sb3 = await buildStarterSb3(L04_REFERENCE_PROGRAM, solve)
    const zip = await JSZip.loadAsync(sb3)
    const project = JSON.parse(await zip.file('project.json')!.async('string'))
    project.targets[2].name = '红球2'
    zip.file('project.json', JSON.stringify(project))
    const renamed = await zip.generateAsync({ type: 'arraybuffer' })
    // 找角色这一步在 VM 建好、工程载入之后抛错：finally 必须已经
    // 释放了这次的 VM，否则共享引擎会被污染。
    await expect(
      runProjectTrace(renamed, {
        levelId: 'solve',
        runId: 1,
        fingerprint: 'test',
      }),
    ).rejects.toThrow('找不到')
    const { trace } = await judgeProgram(L04_REFERENCE_PROGRAM)
    expect(trace.framesRun).toBe(41)
    expect(trace.checks).toHaveLength(80)
    expect(trace.finalScore).toBe(0)
  })

  it('OPS-073 收口 2：工程 JSON 损坏时 run-trace 抛错，且不影响下一次正常判定', async () => {
    const sb3 = await buildStarterSb3(L04_REFERENCE_PROGRAM, solve)
    const zip = await JSZip.loadAsync(sb3)
    zip.file('project.json', '{ 不是合法的 JSON')
    const broken = await zip.generateAsync({ type: 'arraybuffer' })
    await expect(
      runProjectTrace(broken, {
        levelId: 'solve',
        runId: 1,
        fingerprint: 'test',
      }),
    ).rejects.toThrow()
    const { trace } = await judgeProgram(L04_REFERENCE_PROGRAM)
    expect(trace.framesRun).toBe(41)
    expect(trace.checks).toHaveLength(80)
    expect(trace.finalScore).toBe(0)
  })
})
