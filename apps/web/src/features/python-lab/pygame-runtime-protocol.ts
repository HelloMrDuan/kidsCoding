/** OPS-112: trusted parent-side boundary for the opaque Pygame runtime.
 * No course registration, runtime byte fetch, DOM execution or audio playback.
 * A fresh boundary object belongs to one run and its exact iframe Window.
 * Only admitted media reaches renderer/audio consumers. All values are data.
 */
export const PYGAME_FRAME_WIDTH = 640
export const PYGAME_FRAME_HEIGHT = 360
export const PYGAME_FRAME_BYTES = PYGAME_FRAME_WIDTH * PYGAME_FRAME_HEIGHT * 4
export const PYGAME_AUDIO_RATE = 44100
export const PYGAME_AUDIO_CHANNELS = 2
export const PYGAME_AUDIO_FRAMES = 512
export const PYGAME_AUDIO_BYTES = PYGAME_AUDIO_CHANNELS * PYGAME_AUDIO_FRAMES * 2
export const PYGAME_AUDIO_CREDITS = 3
const MAX_STDOUT_CHARS = 16_384
const MAX_STDOUT_MESSAGES = 256
const MAX_ERROR_CHARS = 2_048
const MAX_SOURCE_CHARS = 5_000

export type PygameMedia =
  | { kind: 'FRAME'; id: number; seq: number; width: 640; height: 360; buffer: ArrayBuffer }
  | { kind: 'PCM'; id: number; seq: number; rate: 44100; channels: 2; frames: 512; buffer: ArrayBuffer }
export type PygameMessage =
  | PygameMedia
  | { kind: 'LOADED' | 'DONE' | 'STOPPED'; id: number }
  | { kind: 'STDOUT'; id: number; text: string }
  | { kind: 'ERROR'; id: number; text: string; reason?: 'transport' }
export type PygameCredit = { kind: 'FRAME_ACK' | 'PCM_ACK'; id: number; seq: number }
type Envelope = Pick<MessageEvent, 'origin' | 'source' | 'data'>
type RunPhase = 'loading' | 'running' | 'stopping' | 'finished'

export function isPygameSource(source: unknown): source is string {
  return typeof source === 'string' && source.length <= MAX_SOURCE_CHARS
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}
function isSequence(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0
}
function exactBytes(value: unknown, bytes: number): value is ArrayBuffer {
  return value instanceof ArrayBuffer && value.byteLength === bytes
}

/**
 * Validate identity and shape before mutating credit or sequence state.
 * The worker must not send the next frame until a renderer acknowledges the
 * previous one; audio permits three in-flight blocks. A stopped run admits
 * only its matching STOPPED terminal event. No ACK can resurrect old media.
 */
export function createPygameRunBoundary(target: Window, id: number) {
  if (!isSequence(id)) throw new Error('Invalid run ID')
  let phase: RunPhase = 'loading'
  let frameSeq = 0
  let pcmSeq = 0
  let framePending: number | undefined
  const pcmPending = new Set<number>()
  let outputChars = 0
  let outputMessages = 0

  function closeMedia() {
    framePending = undefined
    pcmPending.clear()
  }
  function requestStop(): { kind: 'STOP'; id: number } | undefined {
    if (phase === 'stopping' || phase === 'finished') return
    phase = 'stopping'
    closeMedia()
    return { kind: 'STOP', id }
  }
  function receive(event: Envelope): PygameMessage | undefined {
    if (event.origin !== 'null' || event.source !== target || !isRecord(event.data)) return
    const m = event.data
    if (m.id !== id || phase === 'finished') return
    if (phase === 'stopping') {
      if (m.kind !== 'STOPPED') return
      phase = 'finished'
      return { kind: 'STOPPED', id }
    }
    switch (m.kind) {
      case 'LOADED':
        if (phase !== 'loading') return
        phase = 'running'
        return { kind: 'LOADED', id }
      case 'ERROR':
        if (typeof m.text !== 'string' || m.text.length > MAX_ERROR_CHARS ||
          (m.reason !== undefined && m.reason !== 'transport')) return
        phase = 'finished'
        closeMedia()
        return { kind: 'ERROR', id, text: m.text, ...(m.reason === 'transport' ? { reason: 'transport' as const } : {}) }
      case 'DONE':
        // A successful terminal event must not abandon unacknowledged pixels.
        if (phase !== 'running' || framePending !== undefined) return
        phase = 'finished'
        closeMedia()
        return { kind: 'DONE', id }
      case 'STDOUT':
        if (phase !== 'running' || typeof m.text !== 'string' || m.text.length + outputChars > MAX_STDOUT_CHARS || outputMessages >= MAX_STDOUT_MESSAGES) return
        outputChars += m.text.length
        outputMessages++
        return { kind: 'STDOUT', id, text: m.text }
      case 'FRAME':
        if (phase !== 'running' || framePending !== undefined || !isSequence(m.seq) || m.seq !== frameSeq + 1 ||
          m.width !== PYGAME_FRAME_WIDTH || m.height !== PYGAME_FRAME_HEIGHT || !exactBytes(m.buffer, PYGAME_FRAME_BYTES)) return
        frameSeq = m.seq
        framePending = m.seq
        return { kind: 'FRAME', id, seq: m.seq, width: PYGAME_FRAME_WIDTH, height: PYGAME_FRAME_HEIGHT, buffer: m.buffer }
      case 'PCM':
        if (phase !== 'running' || pcmPending.size >= PYGAME_AUDIO_CREDITS || !isSequence(m.seq) || m.seq !== pcmSeq + 1 ||
          m.rate !== PYGAME_AUDIO_RATE || m.channels !== PYGAME_AUDIO_CHANNELS || m.frames !== PYGAME_AUDIO_FRAMES ||
          !exactBytes(m.buffer, PYGAME_AUDIO_BYTES)) return
        pcmSeq = m.seq
        pcmPending.add(m.seq)
        return { kind: 'PCM', id, seq: m.seq, rate: PYGAME_AUDIO_RATE, channels: PYGAME_AUDIO_CHANNELS, frames: PYGAME_AUDIO_FRAMES, buffer: m.buffer }
      default: return
    }
  }

  function acknowledge(kind: PygameMedia['kind'], seq: number): PygameCredit | undefined {
    if (phase !== 'running' || !isSequence(seq)) return
    if (kind === 'FRAME') {
      if (seq !== framePending) return
      framePending = undefined
      return { kind: 'FRAME_ACK', id, seq }
    }
    if (kind === 'PCM' && pcmPending.delete(seq)) return { kind: 'PCM_ACK', id, seq }
  }

  return { receive, requestStop, acknowledge, phase: () => phase }
}
