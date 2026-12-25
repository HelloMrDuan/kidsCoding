/** OPS-112: trusted parent run lifecycle. No lesson registration, no runtime
 * asset URL discovery and no student-source execution in the parent.
 * The port must own a fresh opaque iframe (sandbox="allow-scripts") and
 * destroy it, including its dedicated Worker, even when it never replies.
 */
import { copyPygameInputs, type PygameInputs } from './pygame-runtime-inputs'
import { PygameAudioSink } from './pygame-audio-sink'
import { createPygameRunBoundary, isPygameSource, type PygameMedia, PYGAME_FRAME_WIDTH, PYGAME_FRAME_HEIGHT } from './pygame-runtime-protocol'

const MiB = 1024 * 1024
const ASSET_LIMITS = { js: 2 * MiB, wasm: 32 * MiB, stdlib: 8 * MiB, pygame: 2 * MiB } as const
type AssetName = keyof typeof ASSET_LIMITS
export type PygameAssets = Record<AssetName, ArrayBuffer> & { hit?: ArrayBuffer; miss?: ArrayBuffer }
type PygameInit = { kind: 'INIT'; id: number; source: string; inputs: PygameInputs } & PygameAssets
type Outbound = PygameInit | { kind: 'STOP'; id: number } |
  { kind: 'FRAME_ACK' | 'PCM_ACK'; id: number; seq: number } |
  { kind: 'FOCUS'; id: number; focus: boolean } |
  { kind: 'KEY'; id: number; code: number; down: boolean } |
  { kind: 'POINTER_DOWN'; id: number; x: number; y: number }

export type PygameRunPort = {
  target: Window
  send(message: Outbound, transfer?: ArrayBuffer[]): void
  destroy(): void
}

/** Own a single new opaque iframe. Only a trusted application-owned URL may
 * be passed here, never user code or a URL from a Worker message.
 */
export function openPygameOpaquePort(host: HTMLElement, framePath: string): PygameRunPort {
  const doc = host.ownerDocument
  const url = new URL(framePath, doc.location.href)
  if (url.origin !== doc.location.origin || !['http:', 'https:'].includes(url.protocol) ||
      url.username || url.password || url.search || url.hash) throw new Error('Invalid Pygame frame URL')
  const iframe = doc.createElement('iframe')
  iframe.setAttribute('sandbox', 'allow-scripts')
  iframe.referrerPolicy = 'no-referrer'
  iframe.hidden = true
  iframe.tabIndex = -1
  iframe.title = 'Pygame runtime'
  iframe.src = url.href
  host.appendChild(iframe)
  const target = iframe.contentWindow
  if (!target) { iframe.remove(); throw new Error('Missing runtime window') }
  let destroyed = false
  return {
    target,
    send(message, transfer = []) {
      if (destroyed) throw new Error('Runtime frame already destroyed')
      target.postMessage(message, '*', transfer)
    },
    destroy() {
      if (destroyed) return
      destroyed = true
      iframe.remove()
    },
  }
}

type Phase = 'loading' | 'running' | 'stopping' | 'stopped' | 'done' | 'error'
export type PygameRunState = { id: number; phase: Phase; reason?: 'cancelled' | 'ack' | 'forced' | 'replaced' | 'disposed' | 'timeout' | 'runtime' | 'assets' | 'transport' | 'renderer'; text?: string }
type Frame = Extract<PygameMedia, { kind: 'FRAME' }>
type Envelope = Pick<MessageEvent, 'origin' | 'source' | 'data'>
type Audio = Pick<PygameAudioSink, 'beginRunFromGesture' | 'enableFromGesture' | 'play' | 'stopRun' | 'dispose' | 'setMuted'>

export type PygameControllerOptions = {
  /** Synchronous fresh port; the frame sends READY only after its receiver exists. */
  openPort: (id: number) => PygameRunPort
  /** Trusted same-origin assets only; cache ownership remains with this loader. */
  loadAssets: (signal: AbortSignal) => Promise<PygameAssets>
  /** Draw synchronously; the controller returns frame credit only after drawing. */
  onFrame: (frame: Frame) => void
  onState: (state: PygameRunState) => void
  onStdout?: (text: string, id: number) => void
  audio?: Audio
  /** Injectable shorten-only budgets for deterministic tests. */
  loadTimeoutMs?: number
  runTimeoutMs?: number
  stopTimeoutMs?: number
}

// SDL2 scancodes of the actual P1 U3/U4 course keys. Browser event.code is
// used instead of text/keyCode; no arbitrary input is forwarded.
const SCANCODES: Readonly<Record<string, number>> = Object.freeze({
  ArrowLeft: 80, ArrowRight: 79, Enter: 40, Escape: 41, Space: 44,
  Digit0: 39, Digit1: 30, Digit2: 31, Digit3: 32, Digit4: 33, Digit5: 34,
  KeyB: 5, KeyC: 6, KeyD: 7, KeyE: 8, KeyL: 15, KeyN: 17, KeyP: 19, KeyR: 21, KeyS: 22,
})

const deadline = (value: number | undefined, cap: number) =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.min(value, cap) : cap

function copyAssets(assets: PygameAssets): PygameAssets {
  // Check all sizes before copying any bytes; transfer copies, never detach cache.
  for (const name of Object.keys(ASSET_LIMITS) as AssetName[]) {
    const bytes = assets[name]
    if (!(bytes instanceof ArrayBuffer) || bytes.byteLength === 0 || bytes.byteLength > ASSET_LIMITS[name]) throw new Error('Invalid runtime assets')
  }
  for (const name of ['hit', 'miss'] as const) {
    const bytes = assets[name]
    if (bytes !== undefined && (!(bytes instanceof ArrayBuffer) || bytes.byteLength === 0 || bytes.byteLength > 256 * 1024)) throw new Error('Invalid runtime effects')
  }
  return {
    js: assets.js.slice(0), wasm: assets.wasm.slice(0), stdlib: assets.stdlib.slice(0), pygame: assets.pygame.slice(0),
    ...(assets.hit ? { hit: assets.hit.slice(0) } : {}),
    ...(assets.miss ? { miss: assets.miss.slice(0) } : {}),
  }
}

type Active = {
  id: number
  source: string
  inputs: PygameInputs
  port: PygameRunPort
  boundary: ReturnType<typeof createPygameRunBoundary>
  abort: AbortController
  phase: 'loading' | 'running' | 'stopping'
  ready: boolean
  sent: boolean
  assets?: PygameAssets
  focused: boolean
  held: Set<number>
  timer?: ReturnType<typeof setTimeout>
}

export class PygameRunController {
  private active: Active | null = null
  private lastId = 0
  private disposed = false
  private readonly audio: Audio

  constructor(private readonly options: PygameControllerOptions) {
    this.audio = options.audio ?? new PygameAudioSink()
  }

  /** Call from the trusted Run click. Returns synchronously; no awaited audio. */
  runFromGesture(source: unknown, inputData?: unknown): number | undefined {
    return this.start(source, inputData, true)
  }

  /** Automated bounded classroom fixtures never unlock or resume audio. */
  runSilently(source: unknown, inputData?: unknown): number | undefined {
    return this.start(source, inputData, false)
  }

  private start(source: unknown, inputData: unknown, fromGesture: boolean): number | undefined {
    if (this.disposed || !isPygameSource(source) || this.lastId >= Number.MAX_SAFE_INTEGER) return
    const inputs = copyPygameInputs(inputData)
    if (!inputs) return
    const previousId = this.lastId
    if (this.active) this.retire(this.active, 'stopped', 'replaced')
    // A synchronous state observer may already have started a newer run.
    if (this.disposed || this.lastId !== previousId) return
    const id = ++this.lastId
    if (fromGesture) try { this.audio.beginRunFromGesture(id) } catch { /* optional audio */ }
    let port: PygameRunPort
    try { port = this.options.openPort(id) } catch {
      this.stopAudio(id)
      this.notify({ id, phase: 'error', reason: 'transport', text: '游戏运行器启动失败，请重试。' })
      return id
    }
    const run: Active = {
      id, source, inputs, port, boundary: createPygameRunBoundary(port.target, id), abort: new AbortController(),
      phase: 'loading', ready: false, sent: false, focused: false, held: new Set(),
    }
    this.active = run
    this.timer(run, deadline(this.options.loadTimeoutMs, 30_000), () => this.retire(run, 'error', 'timeout', '游戏引擎加载超时，请重试。'))
    this.notify({ id, phase: 'loading' })
    // Audio unlock above is synchronous even if opening the port or assets is slow.
    if (this.active === run && run.phase === 'loading') void this.load(run)
    return id
  }

  private async load(run: Active): Promise<void> {
    try {
      const assets = await this.options.loadAssets(run.abort.signal)
      if (this.active !== run || run.phase !== 'loading' || run.abort.signal.aborted) return
      run.assets = assets
      this.maybeInit(run)
    } catch {
      if (this.active === run && run.phase === 'loading') this.retire(run, 'error', 'assets', '游戏资源加载失败，请重试。')
    }
  }

  private maybeInit(run: Active): void {
    if (this.active !== run || run.phase !== 'loading' || !run.ready || !run.assets || run.sent) return
    try {
      const assets = copyAssets(run.assets)
      run.assets = undefined
      run.sent = true
      run.port.send({ kind: 'INIT', id: run.id, source: run.source, inputs: run.inputs, ...assets }, Object.values(assets))
    } catch {
      this.retire(run, 'error', 'assets', '游戏资源无效或无法传输，请重试。')
    }
  }

  /** Call from the owning trusted parent window's single message listener. */
  receive(event: Envelope): boolean {
    const run = this.active
    if (!run || event.origin !== 'null' || event.source !== run.port.target) return false
    const data = event.data
    // READY is only the fresh frame receiver handshake, not Worker LOADED.
    if (data && typeof data === 'object' && data.kind === 'READY') {
      if (run.phase !== 'loading' || run.ready || run.sent) return false
      run.ready = true
      this.maybeInit(run)
      return true
    }
    if (!run.sent) return false
    const m = run.boundary.receive(event)
    if (!m) return false
    switch (m.kind) {
      case 'LOADED':
        run.phase = 'running'
        this.timer(run, deadline(this.options.runTimeoutMs, 120_000), () => this.retire(run, 'error', 'timeout', '本次游戏运行时间已到。'))
        if (run.focused) this.send(run, { kind: 'FOCUS', id: run.id, focus: true })
        if (this.active === run) this.notify({ id: run.id, phase: 'running' })
        break
      case 'FRAME':
        try { this.options.onFrame(m) } catch {
          this.retire(run, 'error', 'renderer', '游戏画面显示失败，请重试。')
          break
        }
        this.ack(run, m)
        break
      case 'PCM':
        // Failure or unavailable audio must not block gameplay. ACK every
        // admitted block, but never ACK a retired run.
        try { this.audio.play(m) } catch { /* optional audio */ }
        this.ack(run, m)
        break
      case 'STDOUT':
        try { this.options.onStdout?.(m.text, m.id) } catch { /* observer */ }
        break
      case 'DONE': this.retire(run, 'done'); break
      case 'ERROR': this.retire(run, 'error', m.reason ?? 'runtime', m.text); break
      case 'STOPPED': this.retire(run, 'stopped', 'ack'); break
    }
    return true
  }

  private ack(run: Active, m: PygameMedia): void {
    if (this.active !== run || run.phase !== 'running') return
    const credit = run.boundary.acknowledge(m.kind, m.seq)
    if (credit) this.send(run, credit)
  }

  /** Trusted stage focus events only; a blur invalidates all held keys. */
  setFocus(focus: boolean): void {
    const run = this.active
    if (!run || run.phase === 'stopping' || run.focused === focus) return
    run.focused = focus
    if (!focus) run.held.clear()
    if (run.phase === 'running') this.send(run, { kind: 'FOCUS', id: run.id, focus })
  }

  /** Browser KeyboardEvent.code, down/up, repeat. Host decides focus ownership. */
  key(code: string, down: boolean, repeat = false): boolean {
    const run = this.active
    if (!run || run.phase !== 'running' || !run.focused || !Object.hasOwn(SCANCODES, code)) return false
    const scan = SCANCODES[code]
    if (down) {
      if (repeat || run.held.has(scan)) return false
      run.held.add(scan)
    } else if (!run.held.delete(scan)) return false
    return this.send(run, { kind: 'KEY', id: run.id, code: scan, down })
  }

  /** Trusted primary pointerdown from the displayed game image only.
   * The caller passes its actual content rectangle (no CSS border/letterbox),
   * not an enclosing stage wrapper. Touch/pen/mouse share this primary press.
   * The Worker must deliver a real SDL left-button down/up pair; never map to R.
   */
  primaryPointerDown(
    clientX: number, clientY: number,
    imageRect: { left: number; top: number; width: number; height: number },
    isPrimary: boolean, button: number,
  ): boolean {
    const run = this.active
    if (!run || run.phase !== 'running' || !run.focused || isPrimary !== true || button !== 0) return false
    const { left, top, width, height } = imageRect
    if (![clientX, clientY, left, top, width, height].every(Number.isFinite) || width <= 0 || height <= 0) return false
    const dx = clientX - left, dy = clientY - top
    if (dx < 0 || dy < 0 || dx >= width || dy >= height) return false
    const x = Math.min(PYGAME_FRAME_WIDTH - 1, Math.floor(dx / width * PYGAME_FRAME_WIDTH))
    const y = Math.min(PYGAME_FRAME_HEIGHT - 1, Math.floor(dy / height * PYGAME_FRAME_HEIGHT))
    return this.send(run, { kind: 'POINTER_DOWN', id: run.id, x, y })
  }

  setMuted(muted: boolean): void { try { this.audio.setMuted(muted) } catch { /* optional audio */ } }
  enableAudioFromGesture(): void {
    if (this.active && this.active.phase !== 'stopping') {
      try { this.audio.enableFromGesture() } catch { /* optional audio */ }
    }
  }

  stop(): void {
    const run = this.active
    if (!run || run.phase === 'stopping') return
    if (!run.sent) {
      this.retire(run, 'stopped', 'cancelled')
      return
    }
    run.phase = 'stopping'
    run.abort.abort()
    run.held.clear()
    this.stopAudio(run.id)
    const stop = run.boundary.requestStop()
    this.timer(run, deadline(this.options.stopTimeoutMs, 250), () => this.retire(run, 'stopped', 'forced'))
    this.notify({ id: run.id, phase: 'stopping' })
    if (this.active === run && stop) this.send(run, stop)
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    if (this.active) this.retire(this.active, 'stopped', 'disposed')
    try { this.audio.dispose() } catch { /* optional audio */ }
  }

  private send(run: Active, message: Exclude<Outbound, PygameInit>): boolean {
    if (this.active !== run) return false
    try { run.port.send(message); return true } catch {
      // STOP cannot wait for an acknowledgement from a failed transport.
      if (run.phase === 'stopping') this.retire(run, 'stopped', 'forced')
      else this.retire(run, 'error', 'transport', '游戏运行连接中断，请重试。')
      return false
    }
  }

  private timer(run: Active, ms: number, action: () => void): void {
    clearTimeout(run.timer)
    run.timer = setTimeout(() => { if (this.active === run) action() }, ms)
  }

  private retire(run: Active, phase: 'stopped' | 'done' | 'error', reason?: PygameRunState['reason'], text?: string): void {
    if (this.active !== run) return
    this.active = null // Retire identity BEFORE callbacks, aborts or frame destruction.
    clearTimeout(run.timer)
    run.abort.abort()
    run.assets = undefined
    run.held.clear()
    run.boundary.requestStop()
    this.stopAudio(run.id)
    try { run.port.destroy() } catch {
      this.notify({ id: run.id, phase: 'error', reason: 'transport', text: '游戏运行器清理失败，请重新打开课堂。' })
      return
    }
    this.notify({ id: run.id, phase, ...(reason ? { reason } : {}), ...(text !== undefined ? { text } : {}) })
  }

  private stopAudio(id: number): void {
    try { this.audio.stopRun(id) } catch { /* optional audio */ }
  }

  private notify(state: PygameRunState): void {
    try { this.options.onState(state) } catch { /* observer must not prevent cleanup */ }
  }
}
