import { describe, expect, it } from 'vitest'
import { L08_LONG_PHASE_MS, longPhases } from '@/content/curriculum/g2-u2-scratch-lessons'
import {
  evaluateLiveStop,
  liveSwitchesSatisfyLongPhases,
  type LiveStopEvidence,
} from './live-stop-evidence'

/** 一份“现场运行满足判据后按停止”的有效证据（按压在第 2 次切换之后）。 */
function validEvidence(overrides: Partial<LiveStopEvidence> = {}): LiveStopEvidence {
  return {
    sessionId: 'session-a',
    runId: 1,
    editSeq: 2,
    switches: [1000, 4000],
    pressedAt: 4500,
    invalidated: false,
    ...overrides,
  }
}

function freshCounters(overrides: Record<string, unknown> = {}) {
  return { sessionId: 'session-a', runId: 1, editSeq: 2, ...overrides }
}

describe('liveSwitchesSatisfyLongPhases（与 longPhases 同一公式）', () => {
  it('2 次切换、平均 3 秒通过；1 次切换或平均不足 2.9 秒不通过', () => {
    expect(liveSwitchesSatisfyLongPhases([1000, 4000])).toEqual({ ok: true, avgMs: 3000 })
    expect(liveSwitchesSatisfyLongPhases([1000, 4000, 7000])).toEqual({ ok: true, avgMs: 3000 })
    expect(liveSwitchesSatisfyLongPhases([1000])).toEqual({ ok: false, avgMs: null })
    expect(liveSwitchesSatisfyLongPhases([])).toEqual({ ok: false, avgMs: null })
    expect(liveSwitchesSatisfyLongPhases([1000, 2000]).ok).toBe(false) // 平均 1 秒
    expect(liveSwitchesSatisfyLongPhases([1000, 3900]).ok).toBe(true) // 平均 2.9 秒整
    expect(liveSwitchesSatisfyLongPhases([1000, 3899]).ok).toBe(false) // 平均 2.899 秒
  })

  it('漂移防护：与 longPhases 在等价输入上一致', () => {
    const cases: number[][] = [
      [],
      [1000],
      [1000, 2000],
      [1000, 4000],
      [1000, 3900],
      [1000, 4000, 7000],
      [0, 2900, 5800],
    ]
    for (const switches of cases) {
      const avgMs =
        switches.length >= 2
          ? (switches[switches.length - 1] - switches[0]) / (switches.length - 1)
          : null
      expect(liveSwitchesSatisfyLongPhases(switches).ok).toBe(
        longPhases({ switches: switches.length, avgMs } as Parameters<typeof longPhases>[0]),
      )
    }
    expect(L08_LONG_PHASE_MS).toBe(2900)
  })
})

describe('evaluateLiveStop（按停止证据的绑定判定）', () => {
  it('同次运行满足判据后按停止：通过', () => {
    expect(evaluateLiveStop(validEvidence(), freshCounters())).toEqual({
      passed: true,
      switches: 2,
      avgMs: 3000,
    })
  })

  it('没按过停止：not-pressed', () => {
    expect(evaluateLiveStop(null, freshCounters())).toMatchObject({
      passed: false,
      reason: 'not-pressed',
    })
  })

  it('旧宿主（get-project 没带计数器）：old-host', () => {
    expect(evaluateLiveStop(validEvidence(), {})).toMatchObject({
      passed: false,
      reason: 'old-host',
    })
  })

  it('宿主重挂载（sessionId 变了）：stale-session', () => {
    expect(
      evaluateLiveStop(validEvidence(), freshCounters({ sessionId: 'session-b' })),
    ).toMatchObject({ passed: false, reason: 'stale-session' })
  })

  it('连续绿旗重启（runId 变了）：stale-run', () => {
    expect(evaluateLiveStop(validEvidence(), freshCounters({ runId: 2 }))).toMatchObject({
      passed: false,
      reason: 'stale-run',
    })
  })

  it('OPS-090 运行中连续点绿旗（第 1 轮未停就重启）：第 1 轮快照在新 runId 下判 stale-run', () => {
    // 与上一用例同一条 stale-run 代码路径，但按裁定第 4 项的场景单独钉住：
    // 第 1 轮已满足判据并按过停止的快照（runId 1），随后运行未停就点了绿旗，
    // 新运行的 runId 是 2——旧快照的 switches 再满足判据也不得复用。
    // 防泄漏本身在宿主层（host.settle.test.mjs：PROJECT_RUN_START 时
    // runSwitches 清空）；谓词层只认 runId 绑定。
    expect(evaluateLiveStop(validEvidence(), freshCounters({ runId: 2 }))).toMatchObject({
      passed: false,
      reason: 'stale-run',
    })
  })

  it('作品改过或载入过（editSeq 变了）：stale-work', () => {
    expect(
      evaluateLiveStop(validEvidence(), freshCounters({ editSeq: 3 })),
    ).toMatchObject({ passed: false, reason: 'stale-work' })
  })

  it('OPS-090 HOLD 整改 1：运行中编辑/载入使本轮失效：run-invalidated', () => {
    // 快照的 switches 已满足判据（2 次切换、平均 3 秒），但本轮运行期间
    // 改了作品，宿主已把快照标为失效——必须拒绝，不得通过。
    const invalidated = validEvidence({ invalidated: true })
    expect(evaluateLiveStop(invalidated, freshCounters())).toMatchObject({
      passed: false,
      reason: 'run-invalidated',
    })
  })

  it('OPS-090 HOLD 整改 1：失效优先于 stale-work 与 too-early', () => {
    // 失效是直接原因：即使 editSeq 表面也对不上、switches 也不够，
    // 也报 run-invalidated（而不是 stale-work / too-early）。
    const invalidatedStaleWork = validEvidence({ invalidated: true })
    expect(
      evaluateLiveStop(invalidatedStaleWork, freshCounters({ editSeq: 3 })),
    ).toMatchObject({ passed: false, reason: 'run-invalidated' })
    const invalidatedTooEarly = validEvidence({
      invalidated: true,
      switches: [],
      pressedAt: 1000,
    })
    expect(evaluateLiveStop(invalidatedTooEarly, freshCounters())).toMatchObject({
      passed: false,
      reason: 'run-invalidated',
    })
  })

  it('立即按停止（只换 0 次背景）：too-early', () => {
    const early = validEvidence({ switches: [], pressedAt: 1000 })
    expect(evaluateLiveStop(early, freshCounters())).toMatchObject({
      passed: false,
      reason: 'too-early',
      switches: 0,
    })
  })

  it('按停止时每段只有 1 秒（等待未改大）：too-early，并带出平均值', () => {
    const short = validEvidence({ switches: [1000, 2000], pressedAt: 2500 })
    expect(evaluateLiveStop(short, freshCounters())).toEqual({
      passed: false,
      reason: 'too-early',
      switches: 2,
      avgMs: 1000,
    })
  })

  it('自相矛盾的证据（按压早于最后一次切换）：fail-closed', () => {
    const bad = validEvidence({ pressedAt: 500 })
    expect(evaluateLiveStop(bad, freshCounters())).toMatchObject({
      passed: false,
      reason: 'too-early',
    })
  })
})

describe('负向对照：v2 的拼接公式会在这些场景下错误通过', () => {
  /**
   * v2 原公式（已废弃）：practiceA = headlessOK && stopAccepted。
   * headlessOK 是对当前作品的无头重跑是否满足 longPhases，
   * stopAccepted 是“某次按过停止”。这里按 v2 的语义原样复现，
   * 只为证明新谓词能区分、旧公式不能。
   */
  const v2PracticeA = (headlessOk: boolean, stopAccepted: boolean) =>
    headlessOk && stopAccepted

  it('n6 立即按停止：旧公式通过，新谓词不通过', () => {
    // 作品本身等待 3 秒，无头重跑满足 longPhases；学生绿旗后 1 秒就按停止。
    const headlessOk = true
    const stopAccepted = true
    expect(v2PracticeA(headlessOk, stopAccepted)).toBe(true)
    const earlyPress = validEvidence({ switches: [], pressedAt: 1000 })
    expect(evaluateLiveStop(earlyPress, freshCounters()).passed).toBe(false)
  })

  it('n9 连续绿旗重启：第二轮本身满足判据但没按停止，旧公式通过，新谓词不通过', () => {
    // 旧公式只认“按过停止”这个历史事实，不认它属于哪次运行。
    const headlessOk = true
    const stopAccepted = true
    expect(v2PracticeA(headlessOk, stopAccepted)).toBe(true)
    // 旧证据属于 runId 1，当前运行是 runId 2（且第二轮也换了 2 次背景）。
    const oldPress = validEvidence({ runId: 1 })
    expect(evaluateLiveStop(oldPress, freshCounters({ runId: 2 })).passed).toBe(false)
  })

  it('n8 跨宿主会话：计数器偶然重合时，无 sessionId 的绑定会错误通过', () => {
    // 新会话的计数器从 0 重启：运行 1 次、改 2 次后，与旧证据的 runId/editSeq 重合。
    const oldPress = validEvidence({ sessionId: 'session-a' })
    const freshCoincidence = { sessionId: 'session-b', runId: 1, editSeq: 2 }
    // 去掉 sessionId 比较的 v2 版绑定（只比 runId/editSeq）会错误通过。
    const v2Binding = (evidence: LiveStopEvidence, fresh: typeof freshCoincidence) =>
      evidence.runId === fresh.runId && evidence.editSeq === fresh.editSeq
    expect(v2Binding(oldPress, freshCoincidence)).toBe(true)
    expect(evaluateLiveStop(oldPress, freshCoincidence).passed).toBe(false)
    expect(evaluateLiveStop(oldPress, freshCoincidence)).toMatchObject({
      reason: 'stale-session',
    })
  })

  it('n7 跨作品：载入不 bump editSeq 时，旧证据会在新作品上错误通过', () => {
    // 作品 A 按停止后载入作品 B；若载入不递增 editSeq，B 的计数器与旧证据相同。
    const oldPress = validEvidence({ editSeq: 2 })
    const freshAfterLoadWithoutBump = freshCounters({ editSeq: 2 })
    const v2BindingNoLoadBump = (evidence: LiveStopEvidence, fresh: typeof freshAfterLoadWithoutBump) =>
      evidence.sessionId === fresh.sessionId &&
      evidence.runId === fresh.runId &&
      evidence.editSeq === fresh.editSeq
    expect(v2BindingNoLoadBump(oldPress, freshAfterLoadWithoutBump)).toBe(true)
    // v2.1 的载入使 editSeq + 1：B 的新鲜值是 3，旧证据失效。
    expect(evaluateLiveStop(oldPress, freshCounters({ editSeq: 3 })).passed).toBe(false)
  })
})
