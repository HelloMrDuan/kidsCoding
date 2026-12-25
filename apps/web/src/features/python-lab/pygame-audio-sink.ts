/** OPS-112: main-window WebAudio consumer for admitted Pygame PCM.
 * Call beginRunFromGesture synchronously in the trusted Run click, BEFORE
 * awaiting runtime assets. Audio is optional: no promise or error from this
 * class may gate game execution, assessment or STOP.
 */
import {
  PYGAME_AUDIO_BYTES, PYGAME_AUDIO_CHANNELS, PYGAME_AUDIO_FRAMES,
  PYGAME_AUDIO_RATE, type PygameMedia,
} from './pygame-runtime-protocol'

type Pcm = Extract<PygameMedia, { kind: 'PCM' }>
type ContextFactory = () => AudioContext | null

const browserContext: ContextFactory = () => {
  if (typeof window === 'undefined') return null
  const w = window as typeof window & { webkitAudioContext?: typeof AudioContext }
  const Ctor = w.AudioContext ?? w.webkitAudioContext
  return Ctor ? new Ctor() : null
}

const MAX_SOURCES = 8
const MAX_AHEAD = 0.12
const LEAD = 0.015
const BLOCK_SECONDS = PYGAME_AUDIO_FRAMES / PYGAME_AUDIO_RATE

type Run = {
  id: number
  gain: GainNode | null
  nodes: Set<AudioBufferSourceNode>
  next: number
}

export class PygameAudioSink {
  private context: AudioContext | null = null
  private run: Run | null = null
  private muted = false
  private disposed = false

  constructor(private readonly factory: ContextFactory = browserContext) {}

  /** User gesture only; deliberately synchronous, no awaited resume. */
  beginRunFromGesture(id: number): void {
    if (this.disposed || !Number.isSafeInteger(id) || id <= 0) return
    this.retireRun()
    this.run = { id, gain: null, nodes: new Set(), next: 0 }
    this.enableFromGesture()
  }

  /** Optional explicit Enable Audio click for the current run. Never queues old PCM. */
  enableFromGesture(): void {
    if (this.disposed || !this.run || this.muted) return
    try {
      if (!this.context || this.context.state === 'closed') {
        this.clearNodes(this.run)
        this.context = this.factory()
        if (this.context) this.context.onstatechange = this.onStateChange
      }
      const ctx = this.context
      if (ctx && ctx.state !== 'running' && ctx.state !== 'closed') {
        this.clearNodes(this.run)
        void ctx.resume().catch(() => undefined)
      }
    } catch {
      // Unsupported WebAudio, blocked autoplay or device error: play silently.
    }
  }

  private onStateChange = () => {
    if (this.run && this.context?.state !== 'running') this.clearNodes(this.run)
  }

  /** Muting retires scheduled blocks. Unmuting never replays or resumes by itself. */
  setMuted(muted: boolean): void {
    this.muted = muted
    if (muted && this.run) this.clearNodes(this.run)
  }

  get liveNodes(): number { return this.run?.nodes.size ?? 0 }
  get audible(): boolean {
    return !this.disposed && !this.muted && !!this.run && this.context?.state === 'running'
  }

  /** A valid message may still be intentionally dropped. The caller must ACK
   * all admitted PCM irrespective of playback success to keep the worker live.
   */
  play(pcm: Pcm): boolean {
    const run = this.run
    const ctx = this.context
    if (!run || run.id !== pcm.id || !ctx) return false
    if (!this.audible) {
      this.clearNodes(run)
      return false
    }
    if (pcm.rate !== PYGAME_AUDIO_RATE || pcm.channels !== PYGAME_AUDIO_CHANNELS ||
      pcm.frames !== PYGAME_AUDIO_FRAMES || !(pcm.buffer instanceof ArrayBuffer) ||
      pcm.buffer.byteLength !== PYGAME_AUDIO_BYTES) return false

    const when = Math.max(ctx.currentTime + LEAD, run.next)
    if (run.nodes.size >= MAX_SOURCES || when + BLOCK_SECONDS - ctx.currentTime > MAX_AHEAD) return false

    let node: AudioBufferSourceNode | undefined
    try {
      if (!run.gain) {
        const gain = ctx.createGain()
        run.gain = gain
        gain.gain.value = 0.7
        gain.connect(ctx.destination)
      }
      // SDL sample rate is 44100 even when the hardware context is 48000.
      // WebAudio performs resampling; DataView decodes explicitly little endian.
      const buffer = ctx.createBuffer(PYGAME_AUDIO_CHANNELS, PYGAME_AUDIO_FRAMES, PYGAME_AUDIO_RATE)
      const pcmView = new DataView(pcm.buffer)
      for (let channel = 0; channel < PYGAME_AUDIO_CHANNELS; channel++) {
        const samples = buffer.getChannelData(channel)
        for (let i = 0; i < PYGAME_AUDIO_FRAMES; i++) {
          samples[i] = pcmView.getInt16((i * PYGAME_AUDIO_CHANNELS + channel) * 2, true) / 32768
        }
      }
      const source = ctx.createBufferSource()
      node = source
      source.buffer = buffer
      source.connect(run.gain)
      source.onended = () => this.release(run, source)
      run.nodes.add(source)
      source.start(when)
      run.next = when + BLOCK_SECONDS
      return true
    } catch {
      if (node) this.stopSource(run, node)
      this.clearNodes(run)
      return false
    }
  }

  /** STOP/terminal event for the matching run only. Old events cannot mute a new run. */
  stopRun(id: number): void {
    if (this.run?.id === id) this.retireRun()
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    this.retireRun()
    const ctx = this.context
    this.context = null
    if (ctx) {
      ctx.onstatechange = null
      try { void ctx.close().catch(() => undefined) } catch { /* optional device */ }
    }
  }

  private retireRun(): void {
    const run = this.run
    this.run = null
    if (run) this.clearNodes(run)
  }

  private clearNodes(run: Run): void {
    // Disconnect and zero the run gain before stopping individual sources.
    // Never share gain nodes across runs.
    const gain = run.gain
    run.gain = null
    if (gain) {
      try { gain.gain.value = 0 } catch { /* optional device */ }
      try { gain.disconnect() } catch { /* already disconnected */ }
    }
    for (const node of [...run.nodes]) this.stopSource(run, node)
    run.next = 0
  }

  private stopSource(run: Run, node: AudioBufferSourceNode): void {
    try { node.stop() } catch { /* already ended or never started */ }
    this.release(run, node)
  }

  private release(run: Run, node: AudioBufferSourceNode): void {
    run.nodes.delete(node)
    node.onended = null
    try { node.disconnect() } catch { /* already disconnected */ }
  }
}
