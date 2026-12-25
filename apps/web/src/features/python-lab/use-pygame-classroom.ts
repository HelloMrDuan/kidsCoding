'use client'

import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { PygameClassroomSession, type PygameBatchResult, type PygameCaseObservation } from './pygame-classroom-session'
import { createPygameAssetLoader, type PygameAssetManifest } from './pygame-runtime-assets'
import { openPygameOpaquePort, type PygameRunState } from './pygame-run-controller'
import { PYGAME_FRAME_BYTES, PYGAME_FRAME_HEIGHT, PYGAME_FRAME_WIDTH } from './pygame-runtime-protocol'

const FRAME_PATH = '/pygame-classroom-runtime/v1/frame.html'
type Status = { state: PygameRunState; caseIndex: number }
type Handle = { session: PygameClassroomSession; scope: string; request: number }

function paint(canvas: HTMLCanvasElement, buffer: ArrayBuffer) {
  if (buffer.byteLength !== PYGAME_FRAME_BYTES) throw new Error('Invalid Pygame frame')
  const ctx = canvas.getContext('2d')
  if (!ctx || canvas.width !== PYGAME_FRAME_WIDTH || canvas.height !== PYGAME_FRAME_HEIGHT) throw new Error('Missing Pygame canvas')
  ctx.putImageData(new ImageData(new Uint8ClampedArray(buffer), PYGAME_FRAME_WIDTH, PYGAME_FRAME_HEIGHT), 0, 0)
}

function clear(canvas: HTMLCanvasElement | null) {
  canvas?.getContext('2d')?.clearRect(0, 0, PYGAME_FRAME_WIDTH, PYGAME_FRAME_HEIGHT)
}

/** Bind to the existing V2 stage without changing its layout. Both refs must
 * remain mounted, including when a responsive tab is hidden with CSS.
 * scope is the settled local owner + lesson identity; neither the scope nor
 * expected answers are sent to the runtime. A null trusted manifest is closed.
 * Keep the manifest reference stable for the mounted classroom.
 */
export function usePygameClassroom(scope: string, manifest: PygameAssetManifest | null) {
  const hostRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const handle = useRef<Handle | null>(null)
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<Status | null>(null)
  const [problem, setProblem] = useState('')

  useLayoutEffect(() => {
    setReady(false); setBusy(false); setStatus(null); setProblem('')
    const host = hostRef.current, canvas = canvasRef.current
    if (!manifest || !scope || !host || !canvas) return
    clear(canvas)
    let loadAssets
    try { loadAssets = createPygameAssetLoader(manifest) }
    catch { setProblem('游戏资源清单无效。'); return }
    const scopeHandle: Handle = {
      scope, request: 0, session: new PygameClassroomSession({
        openPort: () => openPygameOpaquePort(host, FRAME_PATH),
        loadAssets,
        onFrame: frame => {
          if (handle.current !== scopeHandle) return
          paint(canvas, frame.buffer)
        },
        onCaseState: (state, caseIndex) => {
          if (handle.current !== scopeHandle) return
          if (state.phase === 'loading') clear(canvas)
          setStatus({ state, caseIndex })
        },
      }),
    }
    handle.current = scopeHandle
    const win = host.ownerDocument.defaultView
    const receive = (event: MessageEvent) => scopeHandle.session.receive(event)
    const blur = () => scopeHandle.session.setFocus(false)
    const visibility = () => { if (host.ownerDocument.hidden) blur() }
    win?.addEventListener('message', receive)
    win?.addEventListener('blur', blur)
    host.ownerDocument.addEventListener('visibilitychange', visibility)
    setReady(true)
    return () => {
      // Layout-effect cleanup retires old owner/lesson at commit, before
      // the newly committed classroom can receive a frame or input.
      handle.current = null
      win?.removeEventListener('message', receive)
      win?.removeEventListener('blur', blur)
      host.ownerDocument.removeEventListener('visibilitychange', visibility)
      scopeHandle.session.dispose()
      clear(canvas)
    }
  }, [scope, manifest])

  function runFromGesture(source: unknown, fixtures: readonly unknown[], mode: 'interactive' | 'check'): Promise<PygameBatchResult> {
    const current = handle.current
    if (!current || current.scope !== scope || current.session.busy) return Promise.resolve({ kind: 'error', text: '游戏课堂未就绪。' })
    const request = ++current.request
    setBusy(true); setProblem(''); setStatus(null)
    // No await before the actual engine's trusted audio gesture.
    const result = current.session.runFromGesture(source, fixtures, mode)
    if (canvasRef.current === canvasRef.current?.ownerDocument.activeElement) current.session.setFocus(true)
    return result.then(value => {
      if (handle.current !== current || current.request !== request) return { kind: 'stopped' }
      setBusy(false)
      if (value.kind === 'error') setProblem(value.text)
      return value
    })
  }

  function showCase(observation: PygameCaseObservation) {
    if (!handle.current || handle.current.scope !== scope || handle.current.session.busy || !canvasRef.current) return false
    try {
      if (observation.lastFrame) paint(canvasRef.current, observation.lastFrame)
      else clear(canvasRef.current)
      return true
    } catch { setProblem('游戏画面显示失败，请重试。'); return false }
  }

  const sessionForScope = () => handle.current?.scope === scope ? handle.current.session : undefined

  function key(event: KeyboardEvent<HTMLCanvasElement>, down: boolean) {
    if (event.target !== event.currentTarget) return
    if (sessionForScope()?.key(event.code, down, event.repeat)) event.preventDefault()
  }

  function pointer(event: PointerEvent<HTMLCanvasElement>) {
    if (!event.isPrimary || event.button !== 0) return
    const canvas = event.currentTarget
    canvas.focus({ preventScroll: true })
    const session = sessionForScope()
    session?.setFocus(true)
    // The canvas is the actual image rectangle, not its figure or panel.
    if (session?.pointer(event.clientX, event.clientY, canvas.getBoundingClientRect(), event.isPrimary, event.button)) event.preventDefault()
  }

  return {
    hostRef, canvasRef, ready, busy, status, problem, runFromGesture, showCase,
    stop: () => sessionForScope()?.stop(),
    onFocus: () => sessionForScope()?.setFocus(true),
    onBlur: () => sessionForScope()?.setFocus(false),
    onKeyDown: (event: KeyboardEvent<HTMLCanvasElement>) => key(event, true),
    onKeyUp: (event: KeyboardEvent<HTMLCanvasElement>) => key(event, false),
    onPointerDown: pointer,
  }
}
