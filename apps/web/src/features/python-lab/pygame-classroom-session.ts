/** OPS-112: classroom-side orchestration only. No routing, enrollment, storage or
 * grade writes. Each case gets a fresh opaque runtime via PygameRunController.
 * Call runFromGesture synchronously from the real classroom Run button.
 */
import { PygameRunController, type PygameControllerOptions, type PygameRunState } from './pygame-run-controller'
import { copyPygameInputs, type PygameInputs } from './pygame-runtime-inputs'
import { isPygameSource, type PygameMedia } from './pygame-runtime-protocol'

type Frame = Extract<PygameMedia, { kind: 'FRAME' }>
export type PygameCaseObservation = {
  inputs: PygameInputs
  output: string
  lastFrame?: ArrayBuffer
  error?: string
}
export type PygameBatchResult =
  | { kind: 'done'; cases: PygameCaseObservation[] }
  | { kind: 'stopped' }
  | { kind: 'error'; text: string }
type BatchMode = 'interactive' | 'check'
type Options = Omit<PygameControllerOptions, 'onState' | 'onStdout' | 'onFrame' | 'audio'> & {
  /** A fresh audio sink per batch, including for test injection. */
  createAudio?: () => NonNullable<PygameControllerOptions['audio']>
  onFrame: (frame: Frame, index: number) => void
  onCaseState?: (state: PygameRunState, index: number) => void
}

type Batch = {
  mode: BatchMode
  source: string
  fixtures: PygameInputs[]
  cases: PygameCaseObservation[]
  index: number
  observation: PygameCaseObservation
  currentId?: number
  loaded: boolean
  cancelled: boolean
  resolve: (result: PygameBatchResult) => void
  controller: PygameRunController
}
const MAX_CASES = 12

export class PygameClassroomSession {
  private batch: Batch | null = null
  private disposed = false
  constructor(private readonly options: Options) {}

  get busy(): boolean { return this.batch !== null }

  runFromGesture(source: unknown, fixtures: readonly unknown[], mode: BatchMode): Promise<PygameBatchResult> {
    if (this.disposed || this.busy || !isPygameSource(source) ||
        !Array.isArray(fixtures) || fixtures.length === 0 || fixtures.length > MAX_CASES ||
        (mode !== 'interactive' && mode !== 'check') || (mode === 'interactive' && fixtures.length !== 1)) {
      return Promise.resolve({ kind: 'error', text: '本次运行无法开始，请检查实验输入。' })
    }
    const snapshots: PygameInputs[] = []
    for (const fixture of fixtures) {
      const copied = fixture === undefined ? undefined : copyPygameInputs(fixture)
      if (!copied) return Promise.resolve({ kind: 'error', text: '实验输入无效。' })
      snapshots.push(copied)
    }
    return new Promise(resolve => {
      const batch: Batch = {
        mode, source, fixtures: snapshots, cases: [], index: 0,
        observation: { inputs: snapshots[0], output: '' }, loaded: false, cancelled: false, resolve,
        controller: new PygameRunController({
          ...this.options,
          audio: this.options.createAudio?.(),
          onState: state => this.onState(batch, state),
          onStdout: (text, id) => {
            if (this.isCurrent(batch, id)) batch.observation.output += text
          },
          onFrame: frame => {
            if (!this.isCurrent(batch, frame.id)) return
            // Keep only the final admitted RGBA frame per case, independent of
            // the renderer. Never derive pixels from textual student output.
            batch.observation.lastFrame = frame.buffer.slice(0)
            this.options.onFrame(frame, batch.index)
          },
        }),
      }
      this.batch = batch
      this.startCase(batch, true)
    })
  }

  private isCurrent(batch: Batch, id: number): boolean {
    return this.batch === batch && !batch.cancelled && batch.currentId === id
  }

  private startCase(batch: Batch, first: boolean): void {
    if (this.batch !== batch || batch.cancelled) return
    batch.currentId = undefined
    batch.loaded = false
    batch.observation = { inputs: batch.fixtures[batch.index], output: '' }
    const id = first && batch.mode === 'interactive'
      ? batch.controller.runFromGesture(batch.source, batch.observation.inputs)
      : batch.controller.runSilently(batch.source, batch.observation.inputs)
    if (this.batch !== batch || batch.cancelled) return
    if (id === undefined) this.finish(batch, { kind: 'error', text: '游戏运行器无法开始。' })
    // onState can fire synchronously (including openPort failure).
  }

  private onState(batch: Batch, state: PygameRunState): void {
    if (this.batch !== batch) return
    if (batch.currentId === undefined) batch.currentId = state.id
    if (batch.currentId !== state.id) return
    if (state.phase === 'running') batch.loaded = true
    try { this.options.onCaseState?.(state, batch.index) } catch { /* observer */ }
    if (this.batch !== batch) return
    if (state.phase === 'stopped') {
      this.finish(batch, { kind: 'stopped' })
      return
    }
    if (state.phase !== 'done' && state.phase !== 'error') return
    if (batch.cancelled) {
      this.finish(batch, { kind: 'stopped' })
      return
    }
    // Learner errors remain case observations; infrastructure failures abort
    // the batch and cannot be counted as a failed educational fixture.
    if (state.phase === 'error') {
      const text = state.text || '游戏运行失败。'
      if (state.reason !== 'runtime' || !batch.loaded) {
        this.finish(batch, { kind: 'error', text })
        return
      }
      batch.observation.error = text
    }
    batch.cases.push(batch.observation)
    if (++batch.index === batch.fixtures.length) {
      this.finish(batch, { kind: 'done', cases: batch.cases })
      return
    }
    batch.currentId = undefined
    // The retired frame's terminal observer finishes before the next case.
    queueMicrotask(() => this.startCase(batch, false))
  }

  receive(event: Pick<MessageEvent, 'origin' | 'source' | 'data'>): boolean {
    return this.batch?.controller.receive(event) ?? false
  }
  setFocus(focus: boolean): void {
    const batch = this.batch
    if (batch?.mode === 'interactive' && !batch.cancelled) batch.controller.setFocus(focus)
  }
  key(code: string, down: boolean, repeat = false): boolean {
    const batch = this.batch
    return batch?.mode === 'interactive' && !batch.cancelled
      ? batch.controller.key(code, down, repeat) : false
  }
  pointer(x: number, y: number, rect: { left: number; top: number; width: number; height: number }, primary: boolean, button: number): boolean {
    const batch = this.batch
    return batch?.mode === 'interactive' && !batch.cancelled
      ? batch.controller.primaryPointerDown(x, y, rect, primary, button) : false
  }
  stop(): void {
    const batch = this.batch
    if (!batch || batch.cancelled) return
    batch.cancelled = true
    // Between two cases there is no active port to acknowledge STOP.
    if (batch.currentId === undefined) this.finish(batch, { kind: 'stopped' })
    else batch.controller.stop()
  }
  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    if (this.batch) this.finish(this.batch, { kind: 'stopped' })
  }
  private finish(batch: Batch, result: PygameBatchResult): void {
    if (this.batch !== batch) return
    this.batch = null
    batch.controller.dispose()
    batch.resolve(result)
  }
}

/** Compare bounded, completed observations from the same trusted fixture.
 * A failed or stopped starter is not evidence that the student's rule changed.
 */
export function pygameObservationChanged(starter: PygameCaseObservation, student: PygameCaseObservation): boolean {
  if (starter.error || student.error || !sameInputs(starter.inputs, student.inputs)) return false
  if (starter.output.trimEnd() !== student.output.trimEnd()) return true
  return pygameFrameChanged(starter, student)
}

function sameInputs(a: PygameInputs, b: PygameInputs): boolean {
  const ak = Object.keys(a), bk = Object.keys(b)
  return ak.length === bk.length && ak.every(key => Object.hasOwn(b, key) &&
    JSON.stringify(a[key as keyof PygameInputs]) === JSON.stringify(b[key as keyof PygameInputs]))
}

/** Visual-only exercises must prove actual rendered pixel changes. */
export function pygameFrameChanged(starter: PygameCaseObservation, student: PygameCaseObservation): boolean {
  if (starter.error || student.error || !sameInputs(starter.inputs, student.inputs) || !starter.lastFrame || !student.lastFrame) return false
  const a = new Uint8Array(starter.lastFrame), b = new Uint8Array(student.lastFrame)
  return a.length === b.length && a.some((value, index) => value !== b[index])
}
