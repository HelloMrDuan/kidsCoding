'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { sendPythonLabRun } from './python-runtime-assets'
import type { UnitInputs } from './p0-u2-unit-model'

export type BranchStep = { kind: 'if' | 'elif' | 'else'; line: number; condition: string; value: boolean }
export type PythonStep = { line: number; state: Record<string, number | boolean | string | string[] | Record<string, number | boolean | string>> }
export type TemperatureResult = { output: string; error: string | null; trace: BranchStep[]; states?: PythonStep[] }

type LabInputs = { kind: 'RUN_TEMPERATURES'; temperatures: readonly number[] } |
  { kind: 'RUN_UNIT_CASES'; fixtures: readonly UnitInputs[]; moduleSource?: string }

type Pending = {
  id: number
  target: Window
  controller: AbortController
  timer: ReturnType<typeof setTimeout>
  resolve: (cases: TemperatureResult[]) => void
  reject: (error: Error) => void
}

function isResult(value: unknown): value is TemperatureResult {
  if (!value || typeof value !== 'object') return false
  const row = value as Partial<TemperatureResult>
  return typeof row.output === 'string' && (row.error === null || typeof row.error === 'string') &&
    Array.isArray(row.trace) && row.trace.length <= 12 && row.trace.every(s => s &&
      ['if', 'elif', 'else'].includes(s.kind) && Number.isSafeInteger(s.line) && s.line > 0 &&
      typeof s.condition === 'string' && typeof s.value === 'boolean')
}

export function usePythonLabCases() {
  const frame = useRef<HTMLIFrameElement>(null)
  const pending = useRef<Pending | null>(null)
  const request = useRef(0)
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)

  const stop = useCallback((message = '已停止。代码保留，可以修改后重试。') => {
    const run = pending.current
    if (!run) return
    pending.current = null
    clearTimeout(run.timer)
    run.controller.abort()
    run.target.postMessage({ kind: 'STOP', id: run.id }, '*')
    run.reject(new Error(message))
  }, [])

  useEffect(() => {
    const probe = window.setInterval(() => frame.current?.contentWindow?.postMessage({ kind: 'PING' }, '*'), 150)
    const listener = (event: MessageEvent) => {
      if (event.origin !== 'null' || event.source !== frame.current?.contentWindow || !event.data) return
      if (event.data.kind === 'FRAME_READY') { clearInterval(probe); setReady(true); return }
      const run = pending.current
      if (!run || run.id !== event.data.id) return
      if (event.data.kind === 'LOADED') {
        clearTimeout(run.timer)
        run.timer = setTimeout(() => stop('运行超时，已停止。检查有没有停不下来的循环。'), 6000)
      }
      if (event.data.kind !== 'RESULT') return
      pending.current = null
      clearTimeout(run.timer)
      if (typeof event.data.error === 'string') run.reject(new Error(event.data.error))
      else if (Array.isArray(event.data.cases) && event.data.cases.every(isResult)) run.resolve(event.data.cases)
      else run.reject(new Error('返回结果不完整，请重新运行。'))
    }
    window.addEventListener('message', listener)
    return () => { clearInterval(probe); window.removeEventListener('message', listener); stop() }
  }, [stop])

  async function run(source: string, inputs: LabInputs) {
    const target = frame.current?.contentWindow
    if (!target || !ready || pending.current) throw new Error('Python 尚未就绪，请稍后重试。')
    if (source.length > 5000) throw new Error('代码最多 5000 字符。')
    const id = ++request.current
    setBusy(true)
    try {
      const rows = await new Promise<TemperatureResult[]>((resolve, reject) => {
        const controller = new AbortController()
        const timer = setTimeout(() => stop('Python 引擎加载超时，请重试。'), 35000)
        pending.current = { id, target, controller, timer, resolve, reject }
        void sendPythonLabRun(target, { id, source, ...inputs }, controller.signal)
          .catch((error: unknown) => {
            if (pending.current?.id === id) stop(error instanceof Error ? error.message : 'Python 引擎加载失败。')
          })
      })
      const count = inputs.kind === 'RUN_TEMPERATURES' ? inputs.temperatures.length : inputs.fixtures.length
      if (rows.length !== count) throw new Error('有输入未执行，请重新运行。')
      return rows
    } finally {
      setBusy(false)
    }
  }

  return { frame, ready, busy, run, stop }
}

export function useTemperaturePython() {
  const engine = usePythonLabCases()
  return { ...engine, run: (source: string, temperatures: readonly number[]) =>
    engine.run(source, { kind: 'RUN_TEMPERATURES', temperatures }) }
}
