import { L08_LONG_PHASE_MS } from '@/content/curriculum/g2-u2-scratch-lessons'

/**
 * G2-U2-L02 练习 A 的 live 证据：宿主在学生按红色停止按钮的瞬间，
 * 从现场运行里同步快照下来的背景切换时间戳（v2.1 修订，见
 * l02-v2.1-revision.md §1）。
 *
 * 为什么不用 v2 的 `headlessOK && stopAccepted`：无头重跑证明作品“能”
 * 满足判据，按停止证明学生“按过”停止——两者可以来自不同的运行
 * （绿旗后 1 秒就按停止，无头重跑照样算出 longPhases），拼接后会错误
 * 通过。这里的两个合取项来自同一次按压事件、同一份快照，拼接在构造上
 * 不可能。
 */
export type LiveStopEvidence = {
  /** 宿主页面加载时生成的随机标识（宿主重挂载即换新，防计数器重合）。 */
  sessionId: string
  /** 按压时宿主的运行计数（PROJECT_RUN_START 时 +1）。 */
  runId: number
  /** 按压时本轮运行启动时固定的作品版本计数（绿旗瞬间记录）。 */
  editSeq: number
  /** 本次运行里舞台换背景的时间戳（单调时钟毫秒），按压瞬间同步快照。 */
  switches: number[]
  /** 按压瞬间的时间戳（与 switches 同一时钟）。 */
  pressedAt: number
  /**
   * OPS-090 HOLD 整改 1：本轮运行是否已失效——运行期间发生编辑、载入
   * 或导入时宿主置 true。失效的快照不得通过（失败态 run-invalidated），
   * 即使 switches 已满足判据；必须重新点绿旗才能取得有效证据。
   */
  invalidated: boolean
}

/** 检查时从宿主新鲜取回的计数器（get-project 回复）。 */
export type FreshHostCounters = {
  sessionId?: string
  runId?: number
  editSeq?: number
}

export type LiveStopFailureReason =
  | 'not-pressed'
  | 'old-host'
  | 'stale-session'
  | 'stale-run'
  | 'stale-work'
  | 'run-invalidated'
  | 'too-early'

export type LiveStopVerdict =
  | { passed: true; switches: number; avgMs: number | null }
  | { passed: false; reason: LiveStopFailureReason; switches: number; avgMs: number | null }

/**
 * 现场快照是否满足 longPhases：与 `longPhases`
 * （g2-u2-scratch-lessons.ts）同一公式、同一阈值，只换数据源
 * （现场观测的切换时间戳，取代无头重跑的 cycleRuns）。
 * avgMs 是相邻两次切换的平均间隔，不含运行开始到第一次切换。
 */
export function liveSwitchesSatisfyLongPhases(switches: readonly number[]): {
  ok: boolean
  avgMs: number | null
} {
  const avgMs =
    switches.length >= 2
      ? (switches[switches.length - 1] - switches[0]) / (switches.length - 1)
      : null
  return {
    ok: switches.length >= 2 && avgMs !== null && avgMs >= L08_LONG_PHASE_MS,
    avgMs,
  }
}

/**
 * 判定一份按停止证据是否对“现在这个宿主会话、这次运行、当前作品”有效。
 * 顺序是故意的：先验会话（重挂载换标识），再验运行（绿旗重启），
 * 再验作品（编辑 / 载入 / 导入），最后验切换与时长。
 * 任一不符都 fail-closed，不通过。
 */
export function evaluateLiveStop(
  evidence: LiveStopEvidence | null,
  fresh: FreshHostCounters,
): LiveStopVerdict {
  if (!evidence) {
    return { passed: false, reason: 'not-pressed', switches: 0, avgMs: null }
  }
  const switches = evidence.switches.length
  if (
    fresh.sessionId === undefined ||
    fresh.runId === undefined ||
    fresh.editSeq === undefined
  ) {
    return { passed: false, reason: 'old-host', switches, avgMs: null }
  }
  if (evidence.sessionId !== fresh.sessionId) {
    return { passed: false, reason: 'stale-session', switches, avgMs: null }
  }
  if (evidence.runId !== fresh.runId) {
    return { passed: false, reason: 'stale-run', switches, avgMs: null }
  }
  // OPS-090 HOLD 整改 1：本轮运行期间发生编辑、载入或导入，宿主已把
  // 快照标为失效——即使 switches 已满足判据、editSeq 表面仍对得上，
  // 也必须拒绝（须重新点绿旗）。放在 stale-work 之前：失效是直接原因，
  // stale-work 只是它的后果之一。
  if (evidence.invalidated) {
    return { passed: false, reason: 'run-invalidated', switches, avgMs: null }
  }
  if (evidence.editSeq !== fresh.editSeq) {
    return { passed: false, reason: 'stale-work', switches, avgMs: null }
  }
  // 一致性守卫：快照在按压瞬间同步记录，按压不可能早于最后一次切换。
  // 若证据自相矛盾（宿主版本错配或消息被篡改），fail-closed。
  if (switches > 0 && evidence.pressedAt < evidence.switches[switches - 1]) {
    return { passed: false, reason: 'too-early', switches, avgMs: null }
  }
  const { ok, avgMs } = liveSwitchesSatisfyLongPhases(evidence.switches)
  if (!ok) {
    return { passed: false, reason: 'too-early', switches, avgMs }
  }
  return { passed: true, switches, avgMs }
}
