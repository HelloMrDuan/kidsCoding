import type { U4Broadcast, U4Say, U4Trace, U4VarSet } from './runner'
import type { U4Check, U4CheckLayer, U4Judgment } from './types'

export function check(
  id: string,
  layer: U4CheckLayer,
  label: string,
  pass: boolean,
  detail: string,
): U4Check {
  return { id, layer, label, pass, detail }
}

export function toJudgment(checks: U4Check[], observation: string, passLine: string, failLine: string): U4Judgment {
  const passed = checks.length > 0 && checks.every((c) => c.pass)
  return {
    passed,
    conclusion: passed ? passLine : failLine,
    checks,
    observation,
  }
}

export function fmt(value: unknown): string {
  if (typeof value === 'number') return Number.isInteger(value) ? String(value) : value.toFixed(1)
  return String(value)
}

/** 某个角色（按真实执行目标名）对某个变量的“设为”记录。 */
export function setsBy(trace: U4Trace, target: string, name: string): U4VarSet[] {
  return trace.varSets.filter((s) => s.target === target && s.varName === name)
}

export function allSetsBy(trace: U4Trace, target: string): U4VarSet[] {
  return trace.varSets.filter((s) => s.target === target)
}

export function saysFrom(trace: U4Trace, target: string): U4Say[] {
  return trace.says.filter((s) => s.target === target)
}

export function broadcastsFrom(trace: U4Trace, target: string): U4Broadcast[] {
  return trace.broadcasts.filter((b) => b.target === target)
}

export function inWindow<T extends { frame: number }>(items: T[], start: number, end: number): T[] {
  return items.filter((item) => item.frame >= start && item.frame < end)
}

export type Round = { index: number; start: number; end: number }

/** 由真实执行的绿旗记录切分多轮：每次点绿旗开始新一轮，最后一轮到运行结束。 */
export function roundsOf(trace: U4Trace): Round[] {
  const flags = trace.flags.map((f) => f.frame).sort((a, b) => a - b)
  if (flags.length === 0) return [{ index: 1, start: 0, end: trace.framesRun + 1 }]
  return flags.map((frame, i) => ({
    index: i + 1,
    start: frame,
    end: i + 1 < flags.length ? flags[i + 1] : trace.framesRun + 1,
  }))
}

/**
 * 某一轮里学生脚本的变量复位是否完整：每个变量在该轮内、第一次把“开始”
 * 设为 1 之前，都被这个角色真实“设为”了期望值。
 */
export function resetComplete(
  trace: U4Trace,
  target: string,
  round: Round,
  expected: Record<string, number>,
): { ok: boolean; missing: string[]; detail: string } {
  const sets = allSetsBy(trace, target).filter((s) => s.frame >= round.start && s.frame < round.end)
  const firstStart = sets.find((s) => s.varName === '开始' && Number(s.value) === 1)
  const limit = firstStart ? firstStart.frame : round.end
  const missing: string[] = []
  const parts: string[] = []
  for (const [name, want] of Object.entries(expected)) {
    const found = sets.find(
      (s) => s.varName === name && s.frame >= round.start && s.frame < limit && Number(s.value) === want,
    )
    if (!found) missing.push(`${name}=${want}`)
    else parts.push(`${name}=${fmt(found.value)}@${found.frame}`)
  }
  return {
    ok: missing.length === 0,
    missing,
    detail: missing.length === 0 ? `第 ${round.index} 轮复位：${parts.join('、')}` : `第 ${round.index} 轮缺少：${missing.join('、')}`,
  }
}

export function finalVar(trace: U4Trace, name: string): number | string | undefined {
  return trace.finalVars[name]
}

export function numVar(trace: U4Trace, name: string): number {
  const value = trace.finalVars[name]
  return Number(value)
}

export function varChanged(trace: U4Trace, name: string): boolean {
  return trace.varChanges.some((c) => c.varName === name) || trace.varSets.some((s) => s.varName === name)
}

export function distinct(values: string[]): string[] {
  return [...new Set(values)]
}

export function quoteList(values: string[]): string {
  return values.length === 0 ? '（没有）' : values.map((v) => `「${v}」`).join('、')
}

export function frameList(items: { frame: number }[]): string {
  return items.length === 0 ? '（没有）' : items.map((i) => i.frame).join('、')
}

export function observationOf(trace: U4Trace, extra: string[] = []): string {
  const parts = [
    `真实运行 ${trace.framesRun} 帧，结束方式：${trace.endReason === 'error' ? `出错（${trace.error ?? ''}）` : trace.endReason}`,
  ]
  const vars = Object.entries(trace.finalVars)
  if (vars.length > 0) parts.push(`结束时的变量：${vars.map(([k, v]) => `${k}=${fmt(v)}`).join('、')}`)
  parts.push(...extra)
  return parts.join('；')
}
