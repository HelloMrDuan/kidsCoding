import { afterEach, describe, expect, it, vi } from 'vitest'
import { PygameRunController, openPygameOpaquePort, type PygameAssets, type PygameRunPort } from './pygame-run-controller'
import { PYGAME_AUDIO_BYTES, PYGAME_FRAME_BYTES } from './pygame-runtime-protocol'

const assets = (): PygameAssets => ({
  js: new ArrayBuffer(4), wasm: new ArrayBuffer(5), stdlib: new ArrayBuffer(6), pygame: new ArrayBuffer(7),
})
const deferred = <T,>() => {
  let resolve!: (value: T) => void, reject!: (reason: unknown) => void
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej })
  return { promise, resolve, reject }
}
const flush = async () => { await Promise.resolve(); await Promise.resolve() }
const frame = (id: number, seq = 1) => ({ kind: 'FRAME', id, seq, width: 640, height: 360, buffer: new ArrayBuffer(PYGAME_FRAME_BYTES) })
const pcm = (id: number, seq = 1) => ({ kind: 'PCM', id, seq, rate: 44100, channels: 2, frames: 512, buffer: new ArrayBuffer(PYGAME_AUDIO_BYTES) })

function setup() {
  const ports: Array<PygameRunPort & { send: ReturnType<typeof vi.fn>; destroy: ReturnType<typeof vi.fn> }> = []
  const loads: Array<ReturnType<typeof deferred<PygameAssets>> & { signal: AbortSignal }> = []
  const order: string[] = []
  const onFrame = vi.fn(), onState = vi.fn(), onStdout = vi.fn()
  const audio = {
    beginRunFromGesture: vi.fn(() => { order.push('audio') }), enableFromGesture: vi.fn(), play: vi.fn(() => false),
    stopRun: vi.fn(), dispose: vi.fn(), setMuted: vi.fn(),
  }
  const ctrl = new PygameRunController({
    audio, onFrame, onState, onStdout, loadTimeoutMs: 100, runTimeoutMs: 200, stopTimeoutMs: 25,
    openPort: () => {
      order.push('port')
      const port = { target: {} as Window, send: vi.fn(), destroy: vi.fn() }
      ports.push(port); return port
    },
    loadAssets: signal => {
      order.push('assets')
      const d = deferred<PygameAssets>()
      loads.push({ ...d, signal }); return d.promise
    },
  })
  const receive = (data: unknown, port = ports.at(-1)!, origin = 'null') => ctrl.receive({ data, source: port.target, origin })
  async function running() {
    const id = ctrl.runFromGesture('print(1)')!
    receive({ kind: 'READY' })
    loads.at(-1)!.resolve(assets())
    await flush()
    expect(receive({ kind: 'LOADED', id })).toBe(true)
    return id
  }
  return { ctrl, ports, loads, order, onFrame, onState, onStdout, audio, receive, running }
}

afterEach(() => vi.useRealTimers())

describe('OPS-112 PygameRunController', () => {
  it('synchronously unlocks before assets and only INITs after trusted READY and resolved assets', async () => {
    const s = setup()
    const id = s.ctrl.runFromGesture('print(1)')!
    expect(s.order).toEqual(['audio', 'port', 'assets'])
    const port = s.ports[0]
    const bytes = assets()
    s.loads[0].resolve(bytes); await flush()
    expect(port.send).not.toHaveBeenCalled()
    expect(s.receive({ kind: 'READY' }, port, 'https://wrong')).toBe(false)
    expect(s.receive({ kind: 'LOADED', id })).toBe(false)
    expect(s.receive({ kind: 'READY' })).toBe(true)
    expect(s.receive({ kind: 'READY' })).toBe(false)
    const [init, transferred] = port.send.mock.calls[0]
    expect(init).toMatchObject({ kind: 'INIT', id, source: 'print(1)' })
    expect(transferred).toHaveLength(4)
    expect(init.js).not.toBe(bytes.js)
    expect(bytes.js.byteLength).toBe(4)
    expect(s.receive({ kind: 'LOADED', id })).toBe(true)
    expect(s.onState).toHaveBeenLastCalledWith({ id, phase: 'running' })
    s.ctrl.dispose()
  })

  it('passes bounded input data separately from unchanged source and snapshots it before await', async () => {
    const s = setup()
    const inputs = {frames: 10, keys: ['right-down', 'none']}
    const source = 'x'.repeat(5000)
    const id = s.ctrl.runFromGesture(source, inputs)!
    expect(id).toBe(1)
    inputs.frames = 3
    inputs.keys.push('right-up')
    s.receive({kind: 'READY'}); s.loads[0].resolve(assets()); await flush()
    expect(s.ports[0].send.mock.calls[0][0]).toMatchObject({kind:'INIT',id,source,inputs:{frames:10,keys:['right-down','none']}})
    expect(s.ctrl.runFromGesture('valid', {expected:'answer'})).toBeUndefined()
    expect(s.ports).toHaveLength(1)
    expect(s.ports[0].destroy).not.toHaveBeenCalled()
    s.ctrl.dispose()
  })

  it('cancels cold assets immediately and does not INIT when a loader ignores abort and resolves later', async () => {
    const s = setup(); const id = s.ctrl.runFromGesture('x')!
    s.receive({ kind: 'READY' })
    s.ctrl.stop()
    expect(s.loads[0].signal.aborted).toBe(true)
    expect(s.ports[0].destroy).toHaveBeenCalledOnce()
    expect(s.onState).toHaveBeenLastCalledWith({ id, phase: 'stopped', reason: 'cancelled' })
    s.loads[0].resolve(assets()); await flush()
    expect(s.ports[0].send).not.toHaveBeenCalled()
    expect(s.receive({ kind: 'READY' })).toBe(false)
    s.ctrl.dispose()
  })

  it('replaces old cold run, ignores old failure, old window and old ID', async () => {
    const s = setup(); const old = s.ctrl.runFromGesture('old')!
    const oldPort = s.ports[0]
    const id = s.ctrl.runFromGesture('new')!
    expect(id).toBeGreaterThan(old)
    expect(oldPort.destroy).toHaveBeenCalledOnce()
    s.loads[0].reject(new Error('late')); await flush()
    expect(s.receive({ kind: 'READY' }, oldPort)).toBe(false)
    s.receive({ kind: 'READY' }); s.loads[1].resolve(assets()); await flush()
    expect(s.receive({ kind: 'LOADED', id: old })).toBe(false)
    expect(s.receive({ kind: 'LOADED', id })).toBe(true)
    expect(s.receive(frame(old), oldPort)).toBe(false)
    expect(s.receive(frame(id), oldPort)).toBe(false)
    expect(s.receive(frame(id))).toBe(true)
    expect(s.onFrame).toHaveBeenCalledOnce()
    expect(s.onState).toHaveBeenLastCalledWith({ id, phase: 'running' })
    s.ctrl.dispose()
  })

  it('renders admitted frames before ACK; always ACKs admitted silent PCM and rejects malformed/duplicate data', async () => {
    const s = setup(), id = await s.running()
    const send = s.ports[0].send
    send.mockClear()
    s.onFrame.mockImplementation(() => expect(send).not.toHaveBeenCalled())
    expect(s.receive({ ...frame(id), width: 32 })).toBe(false)
    expect(s.receive(frame(id))).toBe(true)
    expect(send).toHaveBeenLastCalledWith({ kind: 'FRAME_ACK', id, seq: 1 })
    expect(s.receive(frame(id))).toBe(false)
    s.audio.play.mockImplementationOnce(() => { throw Error('device') })
    expect(s.receive(pcm(id))).toBe(true)
    expect(send).toHaveBeenLastCalledWith({ kind: 'PCM_ACK', id, seq: 1 })
    expect(s.receive(pcm(id, 2))).toBe(true)
    expect(send).toHaveBeenLastCalledWith({ kind: 'PCM_ACK', id, seq: 2 })
    expect(s.receive({ kind: 'STDOUT', id, text: 'ok' })).toBe(true)
    expect(s.onStdout).toHaveBeenCalledWith('ok', id)
    s.ctrl.dispose()
  })

  it('STOP closes media before acknowledgement, destroys only on matching ACK, then clean restart', async () => {
    const s = setup(), id = await s.running()
    const port = s.ports[0]
    expect(s.receive(pcm(id))).toBe(true)
    s.ctrl.stop()
    expect(s.audio.stopRun).toHaveBeenCalledWith(id)
    expect(port.send).toHaveBeenLastCalledWith({ kind: 'STOP', id })
    expect(port.destroy).not.toHaveBeenCalled()
    expect(s.receive(pcm(id, 2))).toBe(false)
    expect(s.receive(frame(id))).toBe(false)
    expect(s.receive({ kind: 'STOPPED', id: id + 1 })).toBe(false)
    expect(s.receive({ kind: 'STOPPED', id })).toBe(true)
    expect(port.destroy).toHaveBeenCalledOnce()
    expect(s.onState).toHaveBeenLastCalledWith({ id, phase: 'stopped', reason: 'ack' })
    const next = await s.running()
    expect(s.receive({ kind: 'STOPPED', id }, port)).toBe(false)
    expect(s.receive(frame(next))).toBe(true)
    s.ctrl.dispose()
  })

  it('force destroys when STOP gets no ACK; handles stop during Worker boot', async () => {
    vi.useFakeTimers()
    const s = setup(), id = s.ctrl.runFromGesture('x')!
    s.receive({ kind: 'READY' }); s.loads[0].resolve(assets()); await flush()
    s.ctrl.stop()
    expect(s.receive({ kind: 'LOADED', id })).toBe(false)
    vi.advanceTimersByTime(24); expect(s.ports[0].destroy).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1); expect(s.ports[0].destroy).toHaveBeenCalledOnce()
    expect(s.onState).toHaveBeenLastCalledWith({ id, phase: 'stopped', reason: 'forced' })
    s.ctrl.dispose()
  })

  it('enforces loading and running deadlines and ignores delayed old messages', async () => {
    vi.useFakeTimers()
    const s = setup(), first = s.ctrl.runFromGesture('x')!
    vi.advanceTimersByTime(100)
    expect(s.onState).toHaveBeenLastCalledWith(expect.objectContaining({ id: first, phase: 'error', reason: 'timeout' }))
    const id = await s.running()
    vi.advanceTimersByTime(200)
    expect(s.onState).toHaveBeenLastCalledWith(expect.objectContaining({ id, phase: 'error', reason: 'timeout' }))
    expect(s.receive(frame(id))).toBe(false)
    expect(s.ports.every(p => p.destroy.mock.calls.length === 1)).toBe(true)
    s.ctrl.dispose()
  })

  it('bounded source and assets, load failure and retry leave no orphan', async () => {
    const s = setup()
    expect(s.ctrl.runFromGesture('x'.repeat(5001))).toBeUndefined()
    expect(s.ports).toHaveLength(0)
    let id = s.ctrl.runFromGesture('x')!
    s.receive({ kind: 'READY' }); s.loads[0].resolve({ ...assets(), wasm: new ArrayBuffer(0) }); await flush()
    expect(s.onState).toHaveBeenLastCalledWith(expect.objectContaining({ id, phase: 'error', reason: 'assets' }))
    expect(s.ports[0].send).not.toHaveBeenCalled()
    id = s.ctrl.runFromGesture('x')!; s.loads[1].reject(Error('network')); await flush()
    expect(s.onState).toHaveBeenLastCalledWith(expect.objectContaining({ id, phase: 'error', reason: 'assets' }))
    expect(await s.running()).toBeGreaterThan(id)
    s.ctrl.dispose()
  })

  it('focus and exact allowlisted keys only; blur clears held, repeat after refocus cannot resurrect', async () => {
    const s = setup(), id = await s.running()
    const send = s.ports[0].send
    expect(s.ctrl.key('ArrowRight', true)).toBe(false)
    s.ctrl.setFocus(true)
    expect(s.ctrl.key('ArrowRight', true)).toBe(true)
    expect(send).toHaveBeenLastCalledWith({ kind: 'KEY', id, code: 79, down: true })
    expect(s.ctrl.key('ArrowRight', true, true)).toBe(false)
    expect(s.ctrl.key('KeyD', true)).toBe(true)
    expect(send).toHaveBeenLastCalledWith({ kind: 'KEY', id, code: 7, down: true })
    expect(s.ctrl.key('KeyD', true, true)).toBe(false)
    expect(s.ctrl.key('KeyD', false)).toBe(true)
    expect(send).toHaveBeenLastCalledWith({ kind: 'KEY', id, code: 7, down: false })
    expect(s.ctrl.key('KeyZ', true)).toBe(false)
    expect(s.ctrl.key('__proto__', true)).toBe(false)
    s.ctrl.setFocus(false); expect(send).toHaveBeenLastCalledWith({ kind: 'FOCUS', id, focus: false })
    s.ctrl.setFocus(true)
    expect(s.ctrl.key('ArrowRight', true, true)).toBe(false)
    expect(s.ctrl.key('ArrowRight', false)).toBe(false)
    expect(s.ctrl.key('ArrowLeft', true)).toBe(true)
    expect(s.ctrl.key('ArrowLeft', false)).toBe(true)
    expect(send).toHaveBeenLastCalledWith({ kind: 'KEY', id, code: 80, down: false })
    s.ctrl.dispose()
  })

  it('maps only primary stage presses to bounded logical image coordinates, not an R key', async () => {
    const s = setup(), id = await s.running()
    const send = s.ports[0].send
    const rect = { left: 100, top: 50, width: 320, height: 180 }
    expect(s.ctrl.primaryPointerDown(260, 177.5, rect, true, 0)).toBe(false)
    s.ctrl.setFocus(true)
    send.mockClear()
    expect(s.ctrl.primaryPointerDown(260, 177.5, rect, true, 0)).toBe(true)
    expect(send).toHaveBeenLastCalledWith({ kind: 'POINTER_DOWN', id, x: 320, y: 255 })
    for (const [x, y] of [[99, 100], [420, 100], [200, 230], [200, 49], [Infinity, 55], [NaN, 55]]) {
      expect(s.ctrl.primaryPointerDown(x, y, rect, true, 0)).toBe(false)
    }
    expect(s.ctrl.primaryPointerDown(260, 177.5, rect, false, 0)).toBe(false)
    expect(s.ctrl.primaryPointerDown(260, 177.5, rect, true, 2)).toBe(false)
    expect(s.ctrl.primaryPointerDown(260, 177.5, { ...rect, width: 0 }, true, 0)).toBe(false)
    expect(send).toHaveBeenCalledOnce()
    expect(s.ctrl.primaryPointerDown(419.999, 229.999, rect, true, 0)).toBe(true)
    expect(send).toHaveBeenLastCalledWith({ kind: 'POINTER_DOWN', id, x: 639, y: 359 })
    s.ctrl.setFocus(false)
    expect(s.ctrl.primaryPointerDown(260, 177.5, rect, true, 0)).toBe(false)
    s.ctrl.stop()
    expect(s.ctrl.primaryPointerDown(260, 177.5, rect, true, 0)).toBe(false)
    s.ctrl.dispose()
  })

  it('terminal, renderer failure, transport failure, and disposal retire the owned frame', async () => {
    const s = setup(); let id = await s.running()
    s.onFrame.mockImplementationOnce(() => { throw Error('canvas') })
    s.receive(frame(id))
    expect(s.onState).toHaveBeenLastCalledWith(expect.objectContaining({ id, phase: 'error', reason: 'renderer' }))
    id = await s.running()
    s.ports.at(-1)!.send.mockImplementationOnce(() => { throw Error('channel') })
    s.receive(pcm(id))
    expect(s.onState).toHaveBeenLastCalledWith(expect.objectContaining({ id, phase: 'error', reason: 'transport' }))
    id = await s.running(); s.receive({ kind: 'DONE', id })
    expect(s.onState).toHaveBeenLastCalledWith({ id, phase: 'done' })
    id = await s.running(); s.receive({ kind: 'ERROR', id, text: 'safe text' })
    expect(s.onState).toHaveBeenLastCalledWith({ id, phase: 'error', reason: 'runtime', text: 'safe text' })
    id = await s.running(); s.receive({ kind: 'ERROR', id, text: 'final ACK missing', reason: 'transport' })
    expect(s.onState).toHaveBeenLastCalledWith({ id, phase: 'error', reason: 'transport', text: 'final ACK missing' })
    id = await s.running(); s.ctrl.dispose(); s.ctrl.dispose()
    expect(s.onState).toHaveBeenLastCalledWith({ id, phase: 'stopped', reason: 'disposed' })
    expect(s.ports.every(p => p.destroy.mock.calls.length === 1)).toBe(true)
    expect(s.audio.dispose).toHaveBeenCalledOnce()
    expect(s.ctrl.runFromGesture('x')).toBeUndefined()
  })

  it('does not return credit if the synchronous draw observer stops the same run', async () => {
    const s = setup(), id = await s.running()
    s.onFrame.mockImplementationOnce(() => s.ctrl.stop())
    s.ports[0].send.mockClear()
    s.receive(frame(id))
    expect(s.ports[0].send.mock.calls).toEqual([[{ kind: 'STOP', id }]])
    s.ctrl.dispose()
  })

  it('opens a fresh hidden opaque iframe and destroys it idempotently (no cross-origin URL)', () => {
    const host = document.createElement('div'); document.body.append(host)
    try {
      const path = new URL('/pygame-classroom-sandbox.html', document.location.href).href
      const a = openPygameOpaquePort(host, path), b = openPygameOpaquePort(host, path)
      expect(a.target).not.toBe(b.target)
      const frames = host.querySelectorAll('iframe')
      expect(frames).toHaveLength(2)
      expect(frames[0].getAttribute('sandbox')).toBe('allow-scripts')
      expect(frames[0].hidden).toBe(true)
      expect(() => openPygameOpaquePort(host, 'https://other.example/frame')).toThrow()
      a.destroy(); a.destroy()
      expect(host.querySelectorAll('iframe')).toHaveLength(1)
      expect(() => a.send({ kind: 'STOP', id: 1 })).toThrow()
      b.destroy()
      expect(host.querySelectorAll('iframe')).toHaveLength(0)
    } finally { host.remove() }
  })
})
